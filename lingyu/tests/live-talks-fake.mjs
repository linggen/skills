// live-talks-fake.mjs — the engine's five routes of a live talk, spoken as the engine speaks them (linggen src/server/live_talk/): the same
// case file runs against both (live-engine-cases.json; tests/live-seat.test.mjs here). Used in node (live-node.mjs, with time a test
// moves) and behind a browser page (live-fakes.mjs).
//
//   const talks = createFakeTalks({ setTimer });
//   await talks.answer(pathname, method, bodyText)   { status, body } for one of the routes, else null
//   talks.state    opens, calls, rows, ends: what the page asked; thread: the rows kept in the chat opened last, [{ id, who, text }]
//     .run(call)     a test's: what a call of hers gives in time, { end, text, sound? }; null: it goes on running (then `answers`)
//     .refuse        { error, session_id? } or a list of them, one for each open: open is refused; `noRoute`: an engine without the routes
//     .away          nothing answers (the engine restarts)
//     .tools, .instructionOf(lesson)   what open gives
//   talks.answers(id, { end, text, sound? })   a call that ran is over
//   talks.asks()       the call that runs has a question on the screen
//   talks.ends(why)    the engine ends the talk
//   talks.tells(items) the view's new items, `[{ id, section, weight, text }]`, as one `state` event (the engine's own: talk_view.rs);
//                      a question item is a card shown to her
//   talks.showsCard(id) a card shown to her with no event; talks.closesCard(id) it closed (tapped, answered): `card_closed`, once
//   talks.answersCardUnasked(id) her text side's answer to a card she never asked aloud was refused: `card_unasked`, for a card still open
//   talks.sends(event) any event as it is, to the page
//   talks.typed(text)  the person typed in the chat beside the talk
import { readFileSync } from 'node:fs';

export const CASES = JSON.parse(readFileSync(new URL('./live-engine-cases.json', import.meta.url), 'utf8'));
const ROUTE = /^\/api\/live\/(open|call|rows|next|end)$/;
const nothing = { type: 'object', properties: {}, required: [] };
export const ENGINE_TOOLS = CASES.in_hand.map(name => ({ name, description: 'What ' + name + ' does.', parameters: nothing }));

export function createFakeTalks({ setTimer = (fn, ms) => setTimeout(fn, ms), callWait = 1500, nextWait = 20000 } = {}) {
  const state = { opens: [], calls: [], rows: [], ends: [], nexts: 0, thread: [], run: () => null, refuse: null, noRoute: false, away: false, tools: ENGINE_TOOLS, instructionOf: lesson => 'YOU ARE LING, SAYS THE ENGINE.\n\n' + lesson };
  const talks = new Map();
  let current = null;
  let seq = 0;

  const changed = talk => { const waiting = talk.waiting; talk.waiting = []; for (const go of waiting) go(); };
  // Until `ready()` gives something, or `ms` are over (then null).
  function until(talk, ms, ready) {
    return new Promise(done => {
      let over = false;
      const look = () => {
        if (over) return;
        const got = ready();
        if (got) { over = true; done(got); } else talk.waiting.push(look);
      };
      look();
      if (!over) setTimer(() => { if (!over) { over = true; done(null); } }, ms);
    });
  }
  const refusal = (error, more = {}) => ({ status: CASES.refusals[error], body: { error, ...more } });
  const ended = talk => ({ status: 200, body: { state: 'ended', reason: talk ? talk.ended : 'engine_restart' } });
  function end(talk, why) {
    if (!talk || talk.ended) return;
    talk.ended = why;
    changed(talk);
  }
  function keep(lines) {
    for (const line of lines) if (line.text.trim() && !state.thread.some(l => l.id === line.id)) state.thread.push({ ...line });
    return lines.map(l => l.id);
  }
  const bad = lines => !Array.isArray(lines) || lines.some(l => !/^[A-Za-z0-9_-]{1,64}$/.test(l.id) || !['person', 'ling'].includes(l.who) || typeof l.text !== 'string' || [...l.text].length > CASES.limits.line_chars || (l.asks !== undefined && typeof l.asks !== 'string'));
  const toldOf = answer => ({ state: answer.end, result: answer.text, ...(answer.sound ? { sound: true } : {}) });

  function open(body) {
    state.opens.push(body);
    const refuse = Array.isArray(state.refuse) ? state.refuse.shift() : state.refuse;
    if (refuse) return refusal(refuse.error, refuse.session_id ? { session_id: refuse.session_id } : {});
    if (bad(body.rows || [])) return refusal('bad_request');
    if ([...(body.place_text || '')].length > CASES.limits.place_chars) return refusal('place_too_long');
    if (current && current.session !== body.session_id) state.thread = []; // another chat
    end(current, 'opened_again');
    current = { id: 'live-' + ++seq, session: body.session_id, ended: null, calls: new Map(), events: [], waiting: [], cards: new Map() };
    talks.set(current.id, current);
    keep(body.rows || []);
    const rows = state.thread.slice(-40).map(({ who, text }) => ({ who, text }));
    return { status: 200, body: { talk: current.id, instruction: state.instructionOf(body.place_text), tools: state.tools, rows } };
  }
  async function call(talk, body) {
    if (!body.id || !body.name) return refusal('bad_request');
    let asked = talk.calls.get(body.id);
    if (!asked && !talk.ended) {
      asked = { id: body.id, answer: null, card: false, told: false };
      talk.calls.set(body.id, asked);
      state.calls.push({ id: body.id, name: body.name, args: body.args });
      const gave = state.run({ id: body.id, name: body.name, args: body.args });
      if (gave) asked.answer = gave;
    }
    if (asked && asked.answer) return { status: 200, body: toldOf(asked.answer) };
    await until(talk, callWait, () => talk.ended || (asked && (asked.answer || asked.card)));
    if (asked && asked.answer) return { status: 200, body: toldOf(asked.answer) };
    if (talk.ended) return ended(talk);
    asked.told = true;
    return { status: 200, body: { state: asked.card ? 'waiting_for_yes' : 'working' } };
  }
  async function next(talk, body) {
    state.nexts++;
    if (!talk) return { status: 200, body: { events: [], ended: 'engine_restart' } };
    const fresh = () => talk.events.filter(e => e.n > body.after);
    await until(talk, nextWait, () => talk.ended || fresh().length > 0);
    return { status: 200, body: { events: fresh(), ...(talk.ended ? { ended: talk.ended } : {}) } };
  }

  async function answer(pathname, method, bodyText) {
    const route = ROUTE.exec(pathname);
    if (!route || method !== 'POST') return null;
    if (state.away) return null;
    if (state.noRoute) return { status: 405, body: null };
    const body = JSON.parse(bodyText);
    if (route[1] === 'open') return open(body);
    const talk = talks.get(body.talk) || null;
    if (route[1] === 'next') return next(talk, body);
    if (!talk) return ended(null);
    if (route[1] === 'call') return call(talk, body);
    if (route[1] === 'end') { state.ends.push(talk.id); end(talk, 'ended'); return ended(talk); }
    state.rows.push(body.rows);
    if (bad(body.rows)) return refusal('bad_request');
    if (talk.ended) return ended(talk);
    return { status: 200, body: { kept: keep(body.rows) } };
  }

  const tell = (talk, event) => { talk.events.push({ n: talk.events.length + 1, ...event }); changed(talk); };
  const runs = talk => [...talk.calls.values()].find(c => !c.answer);
  return {
    state,
    answer,
    answers(id, gave) {
      const asked = current.calls.get(id);
      asked.answer = gave;
      if (asked.told || asked.card) tell(current, { kind: 'call', call_id: id, ...toldOf(gave) }); else changed(current);
    },
    asks() {
      const asked = runs(current);
      asked.card = true;
      tell(current, { kind: 'card_open', call_id: asked.id });
    },
    tells(items) {
      for (const item of items) if (item.section === 'question' && !current.cards.has(item.id)) current.cards.set(item.id, false);
      tell(current, { kind: 'state', items });
    },
    showsCard: id => { if (!current.cards.has(id)) current.cards.set(id, false); },
    closesCard(id) {
      if (current.cards.get(id) !== false) return;
      current.cards.set(id, true);
      tell(current, { kind: 'card_closed', id });
    },
    answersCardUnasked(id) {
      if (current.cards.get(id) !== false) return;
      tell(current, { kind: 'card_unasked', id });
    },
    sends: event => tell(current, event), // a raw event, for a page-side test of one the engine would not send
    typed: text => tell(current, { kind: 'typed', text }),
    ends: why => end(current, why),
    forget() { talks.clear(); current = null; }, // the engine restarted: it knows no talk
    open: () => current !== null && !current.ended,
  };
}
