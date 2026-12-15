// door.js — the page's ONE way out: the buttons of the page that write (Begin, End, Agree, Track, Object),
// the one that reads (View), the hidden tags the page sends to Ling, and a line the student spoke. lingyu.js calls nothing else:
// a test holds every fetch and every `sendHidden` of the page to this file.
//
// A tool runs through the engine's page door, the same script a model's own call runs
// (scripts/door.mjs). It answers ONE JSON line: `{ok: true, ...facts}` or
// `{ok: false, refused: [{path, why}]}` with `why` a CODE, never a sentence. A refusal is returned,
// not thrown; the page maps the code to a label (strings.js `state.<code>`) and never shows the code.


// The hidden tags: a trigger only, carrying no id, no language and no sentence (Ling reads those from Look).
// SKILL.md's body holds the same table, and a test holds the two together.
export const TAGS = Object.freeze({
  start: '[start]',
  afterClass: '[after-class]',
  retry: '[retry]',
  week: '[week]',
  objection: '[objection]',
});

// The tools whose start or finish changes what the page shows: Ling's own writers (SKILL.md, tier edit).
export const WRITERS = Object.freeze(['Fact', 'Finding', 'Plan']);

// The chat session the page's tools run as: its `save` (a scratch data folder) is bound to the session.
let bound = '';
export function bindSession(id) {
  bound = typeof id === 'string' ? id : '';
}

const failed = why => ({ ok: false, refused: [{ path: '', why }] });

async function run(tool, args) {
  const query = bound ? `?session=${encodeURIComponent(bound)}` : '';
  try {
    const res = await fetch(`/api/skills/lingyu/tools/${tool}${query}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {}),
    });
    if (!res.ok) return failed('offline');
    const out = await res.json();
    const line = String(out.stdout || '').trim().split('\n').pop();
    const reply = JSON.parse(line);
    return reply && typeof reply === 'object' ? reply : failed('error');
  } catch {
    return failed('offline');
  }
}

/// The whole picture of the lesson (the View tool). `maxMinutes`: the live voice's lesson limit when the page knows it (its
/// `offer` is never longer); absent: none said.
export const view = ({ maxMinutes } = {}) => run('View', Number.isInteger(maxMinutes) && maxMinutes >= 1 ? { max_minutes: String(maxMinutes) } : {});
/// Begin a talk in the chat session `talkSession`. `mode`: 'typed' (the default) or 'live' (a spoken talk whose lines
/// the page hands over with `heard`). A live Begin also answers `instruction`: the voice model's words, made by the door.
/// The lesson's aim, as the student settled it (all optional; absent: the offer stands): `focus` weak-point keys joined by
/// commas, `other` (the label of the weak point under the free key, when `focus` names it), `minutes`, `subject` (their own),
/// `maxMinutes` (the live grant's limit, when known).
const SETTLED = Object.freeze({ focus: 'focus', other: 'other', minutes: 'minutes', subject: 'subject', maxMinutes: 'max_minutes' });
export const begin = ({ language, scene, talkSession, mode, ...settled }) => {
  bindSession(talkSession); // the door takes a talk only in the chat that makes the call (door.mjs vouched)
  return run('Begin', {
    language, scene, talk_session: talkSession,
    ...(mode ? { mode } : {}),
    ...Object.fromEntries(Object.entries(SETTLED).filter(([name]) => settled[name] !== undefined && settled[name] !== '').map(([name, arg]) => [arg, String(settled[name])])),
  });
};
/// One finished line of the open live talk `talk`, as a recogniser produced it: `who` student or ling, and for a
/// student line `src`, where its words came from (cloud_verbatim: Linggen Cloud wrote the sound down word for word; device: this Mac's recogniser heard it; vendor: the voice service's transcript; the last two may not show a mistake).
export const heard = ({ talk, who, text, src }) => run('Heard', src ? { talk, who, text, src } : { talk, who, text });
/// The open live talk `talk` goes on over a connection that remembers nothing: the voice's instruction again, with the
/// talk so far in it (made by the door; the page composes nothing). `{ ok, talk, instruction }`.
export const resume = ({ talk }) => run('Resume', { talk });
/// The open talk `talk` goes on as `to`: lesson or free_talk. A live talk's answer carries the voice's new `instruction` and `tools`.
export const part = ({ talk, to, maxMinutes }) => run('Part', { talk, to, ...(maxMinutes ? { max_minutes: String(maxMinutes) } : {}) });
/// End the talk `talk` (the id Begin gave): any other talk is left as it is. `abandoned` only when it went quiet.
/// The lines come from the chat itself. `usage`: a live talk's sum of what the voice service counted (an object of
/// numbers and the model's name; the door checks its shape and keeps it in the talk's record, nothing reads it).
export const end = ({ talk, abandoned, usage }) => run('End', { talk, ...(abandoned ? { abandoned: 'true' } : {}), ...(usage ? { usage: JSON.stringify(usage) } : {}) });
/// Agree to the proposed plan `planId`.
export const agree = planId => run('Agree', { plan: planId });
/// The student chooses the course track `track` (a ladder's track id) for `language`; the next Begin follows it.
export const track = (language, trackId) => run('Track', { language, track: trackId });
/// The student's answer to a word's card: `answer` is knew, forgot or done (never ask again).
export const word = ({ word: id, answer }) => run('Word', { word: id, answer });
/// Say that part of a finding is wrong: `what` is level, words or weakness:<key>.
export const object = (findingId, what) => run('Object', { finding: findingId, what });

/// A line the student SPOKE, from mic.js's hold-to-talk: in the chat as a typed one is, the student's own, with the
/// `heard` mark the engine keeps on the row. With `typed`, the only visible lines the page ever sends; a test holds that.
export function sayHeard(chat, text) {
  chat.send(text, { heard: true });
}

/// A line the student TYPED in the page's own input bar (the engine's chat column is out of sight): the student's own words, as typed.
export function typed(chat, text) {
  chat.send(text);
}

/// The language Linggen is set to (`en`, `zh-Hans`, …), or '' when the engine does not say. The one read of the
/// engine's own settings the page makes; strings.js turns it into the page's language (`?lang=` still wins there).
export async function userLanguage() {
  try {
    const res = await fetch('/api/user/language', { cache: 'no-store' });
    const out = res.ok ? await res.json() : null;
    return out && typeof out.language === 'string' ? out.language : '';
  } catch {
    return '';
  }
}

// ---- the hidden tags ---------------------------------------------------------------------------
// The embed needs its listener up before it takes a posted message, and a send right after a mount can
// be lost: send after a grace delay, then once more if the chat showed no sign of life (as cfo does).
const GRACE_MS = 1500;
const RETRY_MS = 8000;
let alive = false;

/// The page calls this for every event the chat shows (a token, a tool block, a turn start).
export function noteActivity() {
  alive = true;
}

/// Send the hidden tag `name` (a key of TAGS) to Ling through `chat`.
export function tell(chat, name) {
  const text = TAGS[name];
  if (!text) throw new TypeError('unknown tag ' + name);
  alive = false;
  const send = () => { try { chat.sendHidden(text); } catch { /* the chat is not up; a retry or the button tries again */ } };
  setTimeout(send, GRACE_MS);
  setTimeout(() => { if (!alive) send(); }, RETRY_MS);
}
