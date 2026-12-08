// live-seat.mjs — Ling's seat in a live talk: the ONE file that speaks to the engine's five routes of it (linggen doc/session.md
// § A live talk). The engine holds the talk as one open turn of the chat: it says who she is, gives her her tools and runs them, and keeps
// what was said. The page's part is the voice (live.js) and the lesson, which it hands over as the text of its place.
//
//   const seat = createSeat({ ask, session, setTimer, onEvent, onEnded });
//   await seat.open(lesson)      { ok: true, instruction, tools, rows } or { ok: false, code } (OPEN_CODES). Opening again is how a talk goes
//                                on: the older one is let go first, so this page is never told that it was opened elsewhere by itself.
//   await seat.call({ id, name, args })   what a tool of hers gave: { state: done|refused|failed, result, sound? }, or that it is not over:
//                                { state: working|waiting_for_yes }. It never throws, and what could not be asked is a failure.
//   seat.say({ who, text, asks? })   a finished line, in the order spoken: kept by its id, sent until the engine has it. `asks`: her line
//                                asked that card aloud, heard (live-engine-cases.json asks_a_card)
//   await seat.end()             the page ends it: the lines first
//   seat.session()               the chat it stands in: the engine names another one when the day has turned
//
//   onEvent({ kind: 'call', call_id, state, result, sound? })   a result that came after `working` or `waiting_for_yes`
//   onEvent({ kind: 'card_open', call_id })                     a question is on the screen
//   onEvent({ kind: 'state', items: [{ id, section, weight, text }] })   what is new in the view her text side and she share (live.js)
//   onEvent({ kind: 'typed', text })                            the person typed in the chat beside the talk: the talk goes on
//   onEnded(reason, awayMs)      the engine ended it (its word); awayMs: how long it had not been heard of before that (a Mac that slept)
//
// What a page is told, step by step, is tests/live-engine-cases.json: the engine's own file, which its tests run too.

const ROUTE = '/api/live/';
const APP = 'lingyu';
export const LINE_CHARS = 8000; // the engine's longest line
const LINES_AT_ONCE = 20;
const RETRY_MS = 1500; // an engine that does not answer (it restarts, the channel is down) is asked again after this
const AWAY_MS = 60000; // and given up after this
const REFUSALS_ALLOWED = 3; // `next` refused this often in a row: the talk is not ours any more
const FLUSH_MS = 4000; // at the end the lines get this long to be kept

// Why a talk could not be opened. `engine_away` may be over in a moment; the others are not.
export const OPEN_CODES = Object.freeze(['engine_old', 'not_owner', 'talk_busy', 'engine_away', 'talk_failed']);
const CODE_OF = Object.freeze({ busy: 'talk_busy', restarting: 'engine_away', not_this_mac: 'not_owner', not_theirs: 'not_owner' });

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const isText = x => typeof x === 'string' && x.length > 0;
const good = reply => (reply && reply.status >= 200 && reply.status < 300 && isObject(reply.body) ? reply.body : null);
const errorOf = reply => (reply && isObject(reply.body) && isText(reply.body.error) ? reply.body.error : null);

// Lines said and not known to be kept, in order. They outlive a talk: what a dropped talk could not hand over goes with the next one opened.
const unkept = [];
let lines = 0;
const RUN = Date.now().toString(36) + Math.floor(Math.random() * 0x7fffffff).toString(36);

/** @param {{ ask: (method: string, route: string, body: object) => Promise<{status: number, body: object}|null>, session: string, setTimer: Function, wall?: () => number, onEvent: Function, onEnded: Function }} deps */
export function createSeat({ ask, session, setTimer, wall = () => Date.now(), onEvent, onEnded }) {
  let held = null; // the talk the engine holds for this page now: { id }, a new object for each open
  let sending = null;
  let lastHeard = wall();
  let silence = 0; // how long nothing was heard before the newest answer
  const asked = new Map(); // call id -> its answer, while it is on its way: what `next` tells of it waits for that
  const pause = ms => new Promise(done => setTimer(done, ms));

  async function tell(route, body) {
    const reply = await ask('POST', ROUTE + route, { session_id: session, ...body });
    if (reply) { silence = wall() - lastHeard; lastHeard = wall(); }
    return reply;
  }
  const keep = ids => { for (const id of ids) { const at = unkept.findIndex(l => l.id === id); if (at >= 0) unkept.splice(at, 1); } };

  function over(mine, reason, away = silence) {
    if (held !== mine) return;
    held = null;
    onEnded(reason, away);
  }

  // ---- opening ----------------------------------------------------------------------------------------------------
  async function sit(lesson) {
    held = null;
    const sent = unkept.slice();
    const asks = () => tell('open', { app: APP, place_text: lesson, rows: sent });
    let reply = await asks();
    if (errorOf(reply) === 'wrong_session' && isText(reply.body.session_id)) {
      session = reply.body.session_id; // the day has turned since the page was opened: the chat it talks in is the new one
      reply = await asks();
    }
    const body = good(reply);
    if (!body || !isText(body.talk) || !isText(body.instruction)) return { ok: false, code: whyNot(reply) };
    keep(sent.map(l => l.id));
    const mine = { id: body.talk };
    held = mine;
    void stand(mine);
    void passOn();
    return { ok: true, instruction: body.instruction, tools: Array.isArray(body.tools) ? body.tools : [], rows: Array.isArray(body.rows) ? body.rows : [] };
  }

  function whyNot(reply) {
    if (!reply) return 'engine_away';
    const error = errorOf(reply);
    if (error) return CODE_OF[error] || (reply.status === 403 ? 'not_owner' : 'talk_failed');
    // An engine without the route knows no word for it: its answer is the web app's page, or a bare "not found".
    return reply.status < 500 ? 'engine_old' : 'talk_failed';
  }

  // ---- what comes from the engine: one request stands at `next` for as long as the talk does ------------------------
  async function stand(mine) {
    let after = 0;
    let refused = 0;
    while (held === mine) {
      const reply = await tell('next', { talk: mine.id, after });
      if (held !== mine) return;
      const body = good(reply);
      if (!body) {
        refused = reply ? refused + 1 : 0;
        if (refused >= REFUSALS_ALLOWED) return over(mine, 'failed');
        if (wall() - lastHeard > AWAY_MS) return over(mine, 'engine_restart', wall() - lastHeard);
        await pause(RETRY_MS);
        continue;
      }
      refused = 0;
      for (const event of Array.isArray(body.events) ? body.events : []) {
        if (!isObject(event) || !(event.n > after)) continue;
        after = event.n;
        await asked.get(event.call_id);
        if (held !== mine) return;
        onEvent(event);
      }
      if (isText(body.ended)) return over(mine, body.ended);
    }
  }

  // ---- her tools --------------------------------------------------------------------------------------------------
  const failure = result => ({ state: 'failed', result });
  async function askFor(mine, { id, name, args }) {
    let given;
    try { given = JSON.parse(args || '{}'); } catch { return failure('The arguments are not valid JSON.'); }
    const body = { talk: mine.id, id, name, args: given };
    const reply = (await tell('call', body)) || (held === mine ? await tell('call', body) : null); // asked twice, the same id runs once
    const answer = good(reply);
    if (!answer || !isText(answer.state)) return failure(errorOf(reply) || 'Linggen did not answer.');
    if (answer.state !== 'ended') return answer;
    over(mine, answer.reason);
    return failure('The talk was over before it could run.');
  }
  function call(asks) {
    const mine = held;
    if (!mine) return Promise.resolve(failure('Linggen is not connected at this moment.'));
    const answer = askFor(mine, asks);
    asked.set(asks.id, answer);
    void answer.then(() => asked.delete(asks.id));
    return answer;
  }

  // ---- what was said ------------------------------------------------------------------------------------------------
  // One request at a time, in order. A line stays in hand until the engine names its id.
  function passOn() {
    if (!sending) sending = handOver().finally(() => { sending = null; if (held && unkept.length) void passOn(); });
    return sending;
  }
  async function handOver() {
    const mine = held;
    let most = LINES_AT_ONCE;
    while (mine && held === mine && unkept.length) {
      const batch = unkept.slice(0, most);
      const reply = await tell('rows', { talk: mine.id, rows: batch });
      const body = good(reply);
      if (body && Array.isArray(body.kept)) { keep(body.kept); continue; }
      if (body && body.state === 'ended') { over(mine, body.reason); return; }
      // A line the engine will never take must not hold up the rest: it is found by sending them singly, and let go.
      if (errorOf(reply) === 'bad_request') { if (most === 1) keep([batch[0].id]); most = 1; continue; }
      await pause(RETRY_MS);
    }
  }
  function say({ who, text, asks }) {
    const line = { id: 'ly-' + RUN + '-' + ++lines, who, text: [...text].slice(0, LINE_CHARS).join('') };
    unkept.push(who === 'ling' && isText(asks) ? { ...line, asks } : line);
    void passOn();
  }

  async function end() {
    const mine = held;
    if (!mine) return;
    if (unkept.length) await Promise.race([passOn(), pause(FLUSH_MS)]);
    if (held !== mine) return;
    held = null;
    await tell('end', { talk: mine.id });
  }

  return { open: sit, call, say, end, session: () => session, isOpen: () => held !== null };
}
