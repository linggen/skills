// screens.mjs — the window of the page, as pure functions: (model, ctx) -> HTML text.
//
// The page shows FACTS from the door's View (a sentence the student said, a word, a count, a level, a
// date) and FIXED SHORT LABELS from strings.js. It never builds a sentence for the student, and a
// refusal code never reaches the screen as text: a code is mapped to a label (`state.<code>`).
// Everything the teacher wrote (her paragraph, a plan's label, a word's meaning, the sentence she is saying now) is
// shown as she wrote it, escaped.
//
//   model  { view, tab, notice, phase, pick, elapsed, menu, expanded, filter, changeHint, sound, convo, draft, dock, seen, live }
//          (lingyu.js owns it). `sound` is mic.js's view: the microphone button and the read-aloud switch, absent where there
//          is no sound. `convo` is convo.mjs's value: what Ling is saying, the student's last line, a few earlier ones, and
//          whether a turn is being waited for or went wrong. `seen` is the finding the student has looked at (undefined: no dot).
//          `live` is a spoken lesson's part (liveOf below): whether one can be offered, the consent, live.js's view.
//          `setup` (setup.mjs `fresh()`) is what the student changed in her suggestion before a lesson, `limit` the live limit the page keeps.
//   ctx    { t(key, params), has(key), date(iso), today? }   strings.js and the clock's formatting, passed in so
//          a test can render every screen with its own `t` and see which text is not a label. `today` is `{label, day}`:
//          today's date as the clock formats it and its ISO weekday (1 Monday .. 7 Sunday); absent in a test.
//
// The window: a fixed navigation on the left (Today, After class, Her view, Plan, Words, a status line at its foot), a top bar,
// and one screen with one main action. During a lesson the conversation is the centre of Today.
// No DOM, no fetch, no storage here: lingyu.js draws the text and listens for the `data-act` clicks.

import { fresh as freshSetup, suggestion, shown as setupShown, FIRST_LIMIT, SUBJECT_MAX, OTHER_KEY } from './setup.mjs';
import { current, answered } from './cards.mjs';
import { PICTURES, pictureFile, isNight } from './classroom.mjs';

export const TABS = Object.freeze(['today', 'after', 'view', 'plan', 'words']);
// The languages a student can learn: scales.mjs's keys (a test holds the two together).
export const LEARN_LANGUAGES = Object.freeze(['en', 'zh']);
// The scenes offered as chips: scenes.json's `chip: true` ones (a test holds the two together). The first
// meeting is chosen by the stage, not by a chip.
export const SCENE_CHIPS = Object.freeze(['daily_life', 'work', 'study']);
export const FIRST_MEETING_SCENE = 'first_meeting';
export const FREE_TALK_SCENE = 'free_talk';
// What she asks and keeps, in the order the page shows it (first-meeting.json's keys; a test holds them).
export const FACT_KEYS = Object.freeze(['studied_for', 'job', 'goal', 'hardest_place', 'exam', 'native_language', 'exam_date', 'correct_when']);
// How many quotes a weak point shows before "show all".
export const QUOTES_SHOWN = 3;
// How many things the after-class card names: three, not a report card.
export const CARD_ITEMS = 3;
// How many earlier lines the lesson shows beside the conversation.
export const EARLIER_SHOWN = 4;
// How many weak points Today names (the view lists them most-seen first).
export const IMPROVE_SHOWN = 3;
// The homework state that means "given, not yet marked" (core view.mjs HOMEWORK_STATES.open; tests/page.test.mjs holds the two).
// Every other state is shown as the label `homework.state.<state>`, so the page decides none.
export const HOMEWORK_OPEN = 'open';
// How many focus names the Next card gives for the next lesson: a short line, not the whole plan.
export const NEXT_FOCUS_SHOWN = 2;
const BOXES = 5; // a word's Leitner boxes (view.mjs LEITNER_DAYS); drawn as dots

// ---- small helpers ----------------------------------------------------------------------------
const e = value => String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const list = x => (Array.isArray(x) ? x : []);
const first = items => (items.length ? items[0] : null);
// How many of a thing there are: the list the View carries and the ones it left out (View's `omitted`, when a
// long log made it cut a list to its newest). A count shown on the page is always this, never the length alone.
const omittedOf = (v, key) => (v && v.omitted && Number.isInteger(v.omitted[key]) ? v.omitted[key] : 0);
const dueCount = v => v.today.words_due.length + omittedOf(v, 'words_due');
const NO_TALK = Object.freeze({ say: '', you: '', earlier: [], busy: null, error: null, pending: null }); // convo.mjs `fresh()`
const convoOf = model => model.convo || NO_TALK;

// Her paragraphs, as she wrote them: split at blank lines, a single newline kept as a line break.
const paragraphs = text => String(text || '').split(/\n{2,}/).filter(p => p.trim()).map(p => '<p>' + e(p.trim()).replace(/\n/g, '<br>') + '</p>').join('');

function kit(ctx) {
  const L = (key, params) => e(ctx.t(key, params));
  const attrs = data => Object.entries(data || {}).map(([k, v]) => ' data-' + k + '="' + e(v) + '"').join('');
  const button = (act, label, { cls = '', data, disabled = false, title = '', aria = '' } = {}) =>
    '<button type="button" class="btn ' + cls + '" data-act="' + act + '"' + attrs(data) + (disabled ? ' disabled' : '') + (title ? ' title="' + e(title) + '"' : '') + (aria ? ' aria-label="' + e(aria) + '"' : '') + '>' + label + '</button>';
  // A choice drawn as the prototype's pill: the one chosen is filled.
  const chip = (act, label, on, data) => '<button type="button" class="pill pick' + (on ? ' on' : '') + '" data-act="' + act + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + attrs(data) + '>' + label + '</button>';
  const card = (cls, inner) => '<section class="card ' + cls + '">' + inner + '</section>';
  const heading = (label, extra) => '<h2>' + label + (extra || '') + '</h2>';
  const key = label => '<div class="k">' + label + '</div>';
  const pill = (cls, label) => '<span class="pill ' + cls + '">' + label + '</span>';
  const orb = cls => '<div class="orb s ' + cls + '" aria-hidden="true"></div>';
  return { L, attrs, button, chip, card, heading, key, pill, orb };
}

// A label for a code, or nothing when the table has none (the page never shows the bare code).
const labelOf = (ctx, prefix, code) => (code && ctx.has(prefix + code) ? e(ctx.t(prefix + code)) : '');

// The weak point's name in the page's language. A declared key has its own label for each taught language;
// the free key `other` (and any key the table does not know) shows the label the finding carries.
function weaknessName(ctx, language, key, label) {
  const k = 'weakness.' + language + '.' + key;
  return ctx.has(k) ? e(ctx.t(k)) : e(label);
}

const levelSpan = level => (level.low === level.high ? e(level.low) : e(level.low) + ' – ' + e(level.high));

// ---- the quotes of a weak point ---------------------------------------------------------------
// What the student said -> the better form. A habit's lines are fine on their own, so they are shown
// as said, with a fuller way to say it; a mistake's are shown as said and corrected. The nature picks the
// labels (`quote.better.<nature>`), never a branch spelling its name.
function quoteRows(K, nature, quotes) {
  const { L } = K;
  return quotes.map(q =>
    '<li class="quote"><div class="said"><span class="tag">' + L('quote.said') + '</span><q>' + e(q.text) + '</q></div>' +
    '<div class="better"><span class="tag">' + L('quote.better.' + nature) + '</span><q>' + e(q.better) + '</q></div></li>').join('');
}

function menuFor(K, ctx, id, items) {
  const { attrs } = K;
  return '<span class="menu-wrap"><button type="button" class="more" data-act="menu"' + attrs({ id }) + ' aria-label="' + e(ctx.t('menu.open')) + '">⋯</button>' + items + '</span>';
}

// The one-item menu of a thing she may be wrong about; open when the page's `menu` is this id.
function menuPopup(model, ctx, id, findingId, what) {
  if (model.menu !== id) return '';
  const K = kit(ctx);
  return '<div class="popup" role="menu">' + K.button('object', K.L('object.wrong'), { cls: 'menu-item', data: { finding: findingId, what } }) + '</div>';
}

// ---- sound: the microphone button and the read-aloud switch -------------------------------------
// What the button shows is voice.mjs's `kind`; every label is fixed (strings.js `mic.*`). The only sentences here
// that the page did not write are the engine's own (the size of a download, its progress, why this Mac cannot
// hear), shown as it said them, escaped.
const MIC_LABEL = Object.freeze({ ready: 'mic.hold', listening: 'mic.listening', hearing: 'mic.hearing', checking: 'mic.checking' });
const MIC_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const SEND_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// The round hold-to-speak button and the words that go with it, apart: the button sits in the bar, the words under it.
function micParts(model, ctx) {
  const K = kit(ctx);
  const { mic } = model.sound;
  const label = MIC_LABEL[mic.kind];
  if (label) {
    const words = { listening: K.L('mic.listening'), hearing: K.L('mic.hearing') }[mic.kind] || (mic.note ? (mic.note.code ? K.L('mic.note.' + mic.note.code) : e(mic.note.text)) : '');
    const button = '<button type="button" class="mic-btn' + (mic.kind === 'listening' ? ' live' : '') + '" data-hold="mic"' + (mic.kind === 'checking' ? ' disabled' : '') +
      ' title="' + e(ctx.t('mic.hold.title')) + '" aria-label="' + e(ctx.t(label)) + '">' + MIC_ICON + '</button>';
    // macOS has the microphone off (the desktop app said so): the way to the switch, beside the words.
    const action = mic.note && mic.note.code === 'system' ? K.button('mic-settings', K.L('mic.settings')) : '';
    return { button, words, action };
  }
  const words = K.L('mic.' + mic.kind) + (mic.reason ? ' <span class="mic-reason">' + e(mic.reason) + '</span>' : '');
  const action = mic.kind === 'ask' ? K.button('mic-start', K.L('mic.ask.go'), { cls: 'primary' })
    : mic.kind === 'turnon' ? K.button('mic-start', K.L('mic.turnon'))
      : mic.kind === 'again' ? K.button('mic-recheck', K.L('mic.again')) : '';
  return { button: '', words, action }; // working, never: the words alone
}

// The read-aloud switch, top right of a lesson.
function speakSwitch(model, ctx) {
  const K = kit(ctx);
  const { speak } = model.sound;
  return K.chip('speak-toggle', K.L('speak.label'), speak.on, {}) +
    (speak.on && speak.plain ? K.pill('', K.L('speak.plain')) : '') +
    (speak.cannot ? '<span class="mic-note">' + K.L('speak.no') + '</span>' + (speak.reason ? '<span class="mic-reason">' + e(speak.reason) + '</span>' : '') : '') +
    (speak.failed ? '<span class="mic-note">' + K.L('speak.failed') + '</span>' : '');
}

// ---- the conversation: Ling's sentence, the student's, the input bar -------------------------------
// The orb is Ling. It is still when she is, glows while words stream, breathes while she is waited for.
const orbClass = (c, error) => (error ? 'still' : c.busy === 'speaking' ? 'speaking' : c.busy === 'thinking' ? 'thinking' : '');

// What went wrong with the chat out of sight: a fixed label and a way on (Retry; for a spent allowance, the models).
function oops(model, ctx) {
  const K = kit(ctx);
  const code = convoOf(model).error;
  if (!code) return '';
  const label = ctx.has('state.' + code) ? K.L('state.' + code) : K.L('state.other');
  const way = code === 'allowance' ? K.button('models', K.L('state.models'), { cls: 'primary' }) : K.button('retry-turn', K.L('state.retry'), { cls: 'primary' });
  return '<div class="oops" role="alert"><span>' + label + '</span>' + way + '</div>';
}

// In a free talk: the way to today's lesson, while there is one to take; and what its end is called.
const toLesson = (model, ctx) => (model.view.free_talk && model.view.free_talk.lesson === 'open' && (lessonMode(model.view.open_talk) === 'typed' || (runningTalk(model) || {}).turns) ? kit(ctx).button('to-lesson', kit(ctx).L('free.lesson'), {}) : '');
const endKey = model => (model.view.open_talk && model.view.open_talk.free ? 'free.end' : 'talk.end');

// One input bar: type, or hold to speak. `withEnd` puts "End the lesson" on the bar (a lesson, not the dock).
function inputBar(model, ctx, withEnd) {
  const K = kit(ctx);
  const c = convoOf(model);
  const ending = model.phase === 'ending';
  // Only a lesson can be spoken into (mic.js records only while a talk is open): the dock outside one is typed.
  const parts = model.sound && withEnd ? micParts(model, ctx) : { button: '', words: '', action: '' };
  const holdReady = model.sound && withEnd && model.sound.mic.kind === 'ready';
  const waiting = c.busy !== null || ending;
  const placeholder = e(ctx.t(holdReady ? 'talk.placeholder' : 'talk.placeholder.type'));
  const bar = '<form class="inbar" data-form="say" autocomplete="off">' + parts.button +
    '<input class="say-input" name="say" type="text" value="' + e(model.draft) + '" placeholder="' + placeholder + '" aria-label="' + placeholder + '"' + (ending ? ' disabled' : '') + '>' +
    '<button type="submit" class="send" aria-label="' + e(ctx.t('talk.send')) + '"' + (waiting ? ' disabled' : '') + '>' + SEND_ICON + '</button>' +
    (withEnd ? toLesson(model, ctx) + K.button('end', K.L(ending ? 'talk.ending' : endKey(model)), { cls: 'end', disabled: ending }) : '') + '</form>';
  const words = parts.words;
  return bar + (words || parts.action ? '<div class="bar-note">' + (words ? '<span>' + words + '</span>' : '') + parts.action + '</div>' : '');
}

// "What she heard": one chip per fact she asks and keeps; a question she has not asked yet is an empty chip.
function heardCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const chips = FACT_KEYS.map(key => {
    const known = Object.prototype.hasOwnProperty.call(v.facts, key);
    if (!known && !v.missing_facts.includes(key)) return '';
    return '<li class="fact' + (known ? '' : ' empty') + '"><span class="tag">' + labelOf(ctx, 'fact.', key) + '</span>' + (known ? '<span class="value">' + e(v.facts[key]) + '</span>' : '') + '</li>';
  }).join('');
  return K.card('heard', K.key(K.L('heard.title')) + '<ul class="facts">' + chips + '</ul>');
}

// ---- a lesson's two modes: typed and live (spoken) -----------------------------------------------------------
// THE ONE PLACE the lesson screen's mode is chosen: the open talk's own `mode`, as the door wrote it at Begin (a typed
// talk carries none). lingyu.js asks this too, so the screen and the buttons never disagree.
export const LESSON_MODES = Object.freeze(['typed', 'live']);
export const lessonMode = talk => (talk && talk.mode === 'live' ? 'live' : 'typed');

// `model.live`: { offer, consent, asking, code, talk }   (lingyu.js owns it)
//   offer    null (not asked yet) | { ok: true, voice, hearing } | { ok: false, code }   live.js liveOffer(); `voice` and
//            `hearing` are `{ en, zh }` names of who gets the sound, which the consent label slots in (ctx.named)
//   consent  whether the student agreed to the consent label as it stands: what is said and what Ling looks up goes to the provider during
//            a spoken lesson, and each turn to Linggen Cloud to be written down exactly (one agreement; prefs.js CONSENT)
//   asking   the consent label is up (Talk was pressed before any agreement)
//   code     why the last spoken start did not begin a talk (live.js `code` of an `idle` view), or null
//   talk     live.js's view() of the running talk, or null: no talk object on this page (none started, or a reload)
const NO_LIVE = Object.freeze({ offer: null, consent: false, asking: false, code: null, talk: null });
const liveOf = model => model.live || NO_LIVE;
// live.js's view of THIS open talk, or null (a live talk this page did not start: it was reloaded, the voice is gone).
const runningTalk = model => {
  const talk = liveOf(model).talk;
  const open = model.view && model.view.open_talk;
  return talk && open && talk.talk === open.id ? talk : null;
};
// What the microphone says by live.js's state (a closed set, tests hold it): null while it listens (the device's name
// and the moving level bar say it), words once it is paused or off.
const LIVE_MIC = Object.freeze({ idle: 'live.mic.off', starting: null, live: null, paused: 'live.mic.paused', reconnecting: null, broken: 'live.mic.off', ending: 'live.mic.off', ended: 'live.mic.off' });
// The orb in a spoken lesson: she speaks, she is busy and silent (live.js `busy`), she listens, she is being reached, or the voice is still.
const liveOrb = lv => (lv.speaking ? 'speaking' : lv.busy ? 'thinking' : lv.state === 'live' ? 'listening' : lv.state === 'starting' || lv.state === 'reconnecting' ? 'thinking' : 'still');
// A code of live.js's own (`live.code.`), or one of the door's it passed on from Begin or End (`state.`), else the generic.
// The codes that mean "no subscription": on the Mac they also say where to subscribe (the phone's rule is its own, D9).
const SUBSCRIBE_CODES = Object.freeze(['no_key', 'not_subscribed', 'trial_used', 'trial_lesson_used']);
const liveCode = (ctx, code) => (labelOf(ctx, 'live.code.', code) || labelOf(ctx, 'state.', code) || e(ctx.t('state.other'))) + (SUBSCRIBE_CODES.includes(code) ? ' ' + e(ctx.t('live.billing')) : '')
  + (code === 'mic_off_in_system' ? ' ' + kit(ctx).button('mic-settings', kit(ctx).L('mic.settings')) : ''); // the way to macOS's switch

// The bar of a spoken lesson: the live mark and the microphone's state always, the two things that are folded (the captions, the
// typing), Pause or Resume, and End. After the voice is gone (`broken`) the typed bar comes back, so the student can go on by
// typing or end the lesson.
function liveBar(model, ctx, lv) {
  const K = kit(ctx);
  const ending = model.phase === 'ending' || lv.state === 'ending';
  // The voice is gone: why, and the button that asks for it again, unless the talk is another page's now.
  if (lv.state === 'broken') return '<p class="live-fail" role="alert">' + liveCode(ctx, lv.code) + (lv.code === 'opened_elsewhere' ? '' : ' ' + K.button('live-again', K.L('live.again'), { cls: 'primary', disabled: ending })) + '</p>' + inputBar({ ...model, sound: null }, ctx, true) + liveNotes(model, ctx, lv);
  const toggle = lv.state === 'paused' ? K.button('live-resume', K.L('live.resume'), { cls: 'primary' }) : K.button('live-pause', K.L('live.pause'), { disabled: lv.state !== 'live' });
  const mark = '<span class="live-mark s-' + e(lv.state) + '"><b aria-hidden="true">●</b> ' + K.L('live.state.' + lv.state) + '</span>';
  // One calm line, nothing wraps. While it listens: the microphone glyph with the browser's own name for the device (cut with
  // an ellipsis, the full name in its title; a button that opens the list of microphones) and the level bar right beside
  // it, which the page moves ten times a second (lingyu.js) and does not redraw. Paused or off: the glyph and the words.
  const words = LIVE_MIC[lv.state];
  const label = lv.mic && lv.mic.label ? lv.mic.label : '';
  const change = ctx.t('live.mic.change');
  const mic = words
    ? '<span class="live-mic off">' + MIC_ICON + '<span class="live-words" title="' + e(ctx.t(words)) + '">' + K.L(words) + '</span></span>'
    : '<span class="live-mic">' + K.button('live-mic', MIC_ICON + '<span class="live-name">' + e(label) + '</span>', { cls: 'quiet live-device', title: label ? label + ' · ' + change : change }) +
      (lv.state === 'live' ? '<span class="live-meter" aria-hidden="true"><i></i></span>' : '') + '</span>';
  const picking = liveOf(model).picking ? micChoice(model, ctx, lv) : '';
  // The voice service's model, as the engine named it for this talk (live.js `view().model`): data, shown small and muted,
  // one item that is cut with an ellipsis rather than wrapped. The page names no model of its own (tests/live-page.test.mjs).
  const voice = typeof lv.model === 'string' && lv.model ? '<span class="live-model" title="' + e(lv.model) + '">' + e(lv.model) + '</span>' : '';
  const fold = (act, icon, words, on) => '<button type="button" class="btn fold' + (on ? ' on' : '') + '" data-act="' + act + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + e(ctx.t(words)) + '" aria-label="' + e(ctx.t(words)) + '">' + icon + '</button>';
  const typing = model.typing && lv.state === 'live' ? '<form class="inbar typing" data-form="say" autocomplete="off"><input class="say-input" name="say" type="text" value="' + e(model.draft) + '" placeholder="' + e(ctx.t('talk.placeholder.type')) + '" aria-label="' + e(ctx.t('talk.placeholder.type')) + '">' +
    '<button type="submit" class="send" aria-label="' + e(ctx.t('talk.send')) + '">' + SEND_ICON + '</button></form>' : '';
  const lesson = toLesson(model, ctx);
  return typing + listenCard(ctx, lv) + '<div class="inbar live-bar">' + mark + mic + '<span class="spacer"></span>' + voice + fold('captions', CAPTIONS_ICON, 'room.captions', model.captions === true) + fold('typing', TYPE_ICON, 'room.typing', model.typing === true) + lesson + toggle +
    K.button('end', K.L(ending ? 'talk.ending' : endKey(model)), { cls: 'end', disabled: ending }) + '</div>' + picking + liveNotes(model, ctx, lv);
}

// The listening step: the recording that plays, its credit (VOA's, always shown), and Stop; Play when the browser would not start it alone.
function listenCard(ctx, lv) {
  const K = kit(ctx);
  const l = lv.listening;
  if (!l) return '';
  return '<div class="bar-note listen-card" role="group"><b>' + e(l.title) + '</b><span class="credit">' + e(l.credit) + '</span>' +
    (l.blocked ? K.button('listen-play', K.L('live.listen.play'), { cls: 'primary' }) : '') + K.button('listen-stop', K.L('live.listen.stop')) + '</div>';
}

// The microphones this browser offers, by its own names; the one listening is marked. Picking one switches at once.
function micChoice(model, ctx, lv) {
  const K = kit(ctx);
  const mics = liveOf(model).mics || [];
  if (!mics.length) return '';
  return '<div class="bar-note mic-choice" role="group" aria-label="' + e(ctx.t('live.mic.change')) + '">' +
    mics.map(m => K.chip('live-mic-pick', e(m.label), Boolean(lv.mic) && lv.mic.id === m.id, { id: m.id })).join('') + '</div>';
}

// The quiet lines under the bar: a call of hers that runs (so a silence does not look frozen), a question that waits for a yes, why it paused by itself, this Mac cannot hear (the captions stand in), a line that did not reach
// the record, a service that refused a frame.
function liveNotes(model, ctx, lv) {
  const K = kit(ctx);
  const notes = [
    lv.busy === 'working' ? '<span class="busy" role="status">' + K.L('live.busy') + '</span>' : '',
    lv.asks ? '<b class="warn" role="alert">' + K.L('live.asks') + '</b>' : '',
    lv.state === 'paused' && lv.code ? '<b class="paused-why" role="status">' + liveCode(ctx, lv.code) + '</b>' : '',
    lv.mic && lv.mic.silent && lv.state === 'live' ? '<b class="warn" role="alert">' + K.L('live.mic.silent') + '</b>' : '',
    lv.hearing === 'vendor' ? K.L('live.vendor') : '',
    lv.lost > 0 ? K.L('live.lost', { n: lv.lost }) : '',
    lv.notice ? '<span' + (lv.notice === 'time_warning' ? ' class="time-warning"' : '') + '>' + liveCode(ctx, lv.notice) + '</span>' : '',
  ].filter(Boolean);
  // Plain notes are wrapped here; the notice is already a span, because the one-minute warning is set apart (lingyu.css).
  return notes.length ? '<div class="bar-note live-notes">' + notes.map(n => n.startsWith('<span') ? n : '<span>' + n + '</span>').join('') + '</div>' : '';
}

// ---- the classroom ----------------------------------------------------------------------------------------------------------
// A lesson is held in a classroom: the picture, and on its blackboard what Ling writes (board.mjs) in chalk. Before she has written
// anything the board carries the lesson's own heading. The picture comes in two shapes; the page shows the one that fits (lingyu.css).
const CAPTIONS_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 14h6M15.5 14H17M7 10.5h2M11.5 10.5H17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const TYPE_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14.2h8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';

// What the open talk is called: a free talk, the lesson a free talk turned into, or its scene. (The phone's: lingyu_parts.dart talkName.)
const talkName = (ctx, talk) => (talk.free ? labelOf(ctx, 'scene.', FREE_TALK_SCENE) : talk.scene === FREE_TALK_SCENE ? kit(ctx).L('kind.lesson') : labelOf(ctx, 'scene.', talk.scene));

// The board's heading: the unit's point, or (with no unit) what the lesson practises, or the first meeting.
function boardHeading(model, ctx) {
  const K = kit(ctx);
  const { view } = model;
  const { aim } = view.open_talk;
  if (view.open_talk.free) return '<b>' + talkName(ctx, view.open_talk) + '</b>';
  const unit = aim && view.course && view.course.next && view.course.next.unit.id === aim.unit ? view.course.next : null;
  // A student who had the point already: she went on to the next unit (live.mjs nextUnit).
  const onTo = (runningTalk(model) || {}).onTo;
  if (onTo) return '<b>' + K.L('setup.unit', { n: onTo.number, total: onTo.total, band: onTo.band }) + '</b><span>' + e(onTo.point) + '</span>';
  if (unit) return '<b>' + K.L('setup.unit', { n: unit.number, total: unit.total, band: unit.band }) + '</b><span>' + e(unit.unit.point.name) + '</span>';
  const practised = aim ? focusNames(model, ctx, aim.focus, Infinity, aim.other) || (aim.note ? e(aim.note) : '') : '';
  return '<b>' + (practised || talkName(ctx, view.open_talk)) + '</b>';
}

function boardHtml(model, ctx, lines) {
  const rows = lines.map(l => '<li class="' + l.kind + '">' + (l.wrong ? '<s>' + e(l.wrong) + '</s>' : '') + '<span>' + e(l.text) + '</span></li>').join('');
  // In a first meeting the board is what she heard of the student: the facts, as she keeps them.
  const facts = !rows && model.view.stage === 'first_meeting' ? heardCard(model, ctx) : '';
  return '<div class="chalk-head">' + boardHeading(model, ctx) + '</div>' + (rows ? '<ul class="chalk-lines" aria-live="polite">' + rows + '</ul>' : facts);
}

// The lesson screen's frame, the same for both modes: the room, the board, Ling's orb at the desk, and at the foot what is said (when it
// is shown) and the bar. `said` null: the captions are folded.
function roomFrame(model, ctx, { orb, lines, said, bar }) {
  const night = isNight(ctx.today && Number.isInteger(ctx.today.hour) ? ctx.today.hour : 12);
  const board = boardHtml(model, ctx, lines);
  const picture = (shape, { ratio, board: [x, y, w, h] }) => '<div class="picture ' + shape + '" style="--ratio:' + ratio.toFixed(4) + ';background-image:url(' + pictureFile(shape, night) + ')">' +
    '<div class="chalkboard" style="left:' + x * 100 + '%;top:' + y * 100 + '%;width:' + w * 100 + '%;height:' + h * 100 + '%">' + board + '</div></div>';
  return '<div class="room' + (night ? ' night' : '') + '" data-mode="' + lessonMode(model.view.open_talk) + '">' + Object.entries(PICTURES).map(([shape, p]) => picture(shape, p)).join('') +
    '<div class="room-foot">' + orb + (said === null ? '' : '<div class="captions">' + said + '</div>') + '<div class="room-bar">' + bar + '</div></div></div>';
}

// What is said, as text: her sentence, the student's last line, and (a typed talk) the lines before.
function saidHtml(model, ctx, { say, you, dim = '', oopsHtml = '', earlier = false }) {
  const K = kit(ctx);
  const before = earlier ? convoOf(model).earlier.slice(-EARLIER_SHOWN).map(l => '<p class="line ' + (l.who === 'ling' ? 'ling' : 'you') + '"><b>' + K.L(l.who === 'ling' ? 'who.ling' : 'who.you') + '</b> ' + e(l.text) + '</p>').join('') : '';
  return before + (say ? '<p class="say" aria-live="polite">' + e(say) + '</p>' : dim ? '<p class="say dim">' + dim + '</p>' : '') + oopsHtml +
    (you ? '<p class="you"><span>' + K.L('talk.you') + '</span><q>' + e(you) + '</q></p>' : '');
}

// A spoken lesson. Its captions are the voice service's (shown, never the record) and folded until the student opens them: a lesson
// is listened to. Once the voice is gone and the student types on, the typed talk's own sentences show instead.
function liveRoom(model, ctx) {
  const K = kit(ctx);
  const lv = runningTalk(model);
  const c = convoOf(model);
  if (!lv) {
    // The page was reloaded (or another tab began it): this page holds no voice for it. End keeps what was said.
    const ending = model.phase === 'ending';
    return roomFrame(model, ctx, { orb: '<div class="orb still" aria-hidden="true"></div>', lines: [], said: '<p class="say dim">' + K.L('live.orphan') + '</p>',
      bar: '<div class="inbar live-bar"><span class="spacer"></span>' + K.button('end', K.L(ending ? 'talk.ending' : 'talk.end'), { cls: 'end', disabled: ending }) + '</div>' });
  }
  const gone = lv.state === 'broken';
  const typing = gone && (c.say || c.you || c.busy);
  const said = typing
    ? saidHtml(model, ctx, { say: c.say, you: c.you, dim: c.busy === 'thinking' ? K.L('talk.thinking') : '', oopsHtml: oops(model, ctx), earlier: true })
    : saidHtml(model, ctx, { say: lv.captions.ling, you: lv.captions.student });
  const orb = '<div class="orb ' + (typing ? orbClass(c, Boolean(c.error)) : liveOrb(lv)) + '" aria-hidden="true"></div>';
  return roomFrame(model, ctx, { orb, lines: lv.board || [], said: (gone || model.captions) && said ? said : null, bar: liveBar(model, ctx, lv) });
}

// A typed lesson (no voice to be had): the same room; what is said is read, so it shows, and the input bar is open.
function typedRoom(model, ctx) {
  const K = kit(ctx);
  const c = convoOf(model);
  return roomFrame(model, ctx, { orb: '<div class="orb ' + orbClass(c, Boolean(c.error)) + '" aria-hidden="true"></div>', lines: [],
    said: saidHtml(model, ctx, { say: c.say, you: c.you, dim: c.busy === 'thinking' ? K.L('talk.thinking') : '', oopsHtml: oops(model, ctx), earlier: true }), bar: inputBar(model, ctx, true) });
}

// A lesson: one screen, its mode chosen by lessonMode.
const ROOMS = Object.freeze({ typed: typedRoom, live: liveRoom });
const room = (model, ctx) => ROOMS[lessonMode(model.view.open_talk)](model, ctx);

// Beside the button that starts a typed lesson: "Talk" when a spoken one can be offered, else why not (a fixed label);
// the consent label before the first spoken lesson; why the last spoken start did not begin.
function liveChoice(model, ctx, busy) {
  const K = kit(ctx);
  const lv = liveOf(model);
  // `asking` is set only from the Talk button, which is drawn only for an ok offer; with no ok offer there is nothing to ask.
  if (lv.asking && lv.offer && lv.offer.ok) {
    // Who gets the sound is named from what the offer holds (the service the engine chose), never a fixed name here.
    const who = { provider: ctx.named(lv.offer.voice), hearing: ctx.named(lv.offer.hearing) };
    return '<div class="consent" role="dialog" aria-live="polite"><p>' + K.L('live.consent', who) + '</p><p>' + K.L('live.consent.about') + '</p><p>' + K.L('live.consent.knows') + '</p><p>' + K.L('live.consent.verbatim', who) + '</p><p>' + K.L('live.consent.kept') + '</p><div class="row">' +
      K.button('live-agree', K.L('live.consent.yes'), { cls: 'primary', disabled: busy }) + K.button('live-decline', K.L('live.consent.no'), { cls: 'quiet' }) + '</div></div>';
  }
  const why = lv.code ? '<p class="live-why" role="status">' + liveCode(ctx, lv.code) + '</p>' : '';
  if (!lv.offer) return why;
  if (!lv.offer.ok) return '<p class="live-why" role="status">' + liveCode(ctx, lv.offer.code) + '</p>';
  return why;
}

// The ways in: the lesson, the big button, and beside it a talk about anything (not in a first meeting). Both are spoken when a
// spoken one can be offered, and the student can type in it; when none can, both are typed and the reason is said beside them. The last
// spoken start that did not begin offers the typed lesson too.
function lessonStart(model, ctx, busy, typedKey) {
  const K = kit(ctx);
  const lv = liveOf(model);
  const chat = act => (typedKey === 'first.start' || !model.view.offer ? '' : K.button(act, K.L('today.chat'), { cls: 'big', disabled: busy }));
  if (lv.asking || !(lv.offer && lv.offer.ok)) return (lv.asking ? '' : K.button('start', K.L(typedKey), { cls: 'primary big', disabled: busy }) + chat('start-chat')) + liveChoice(model, ctx, busy);
  const why = lv.code ? '<p class="live-why" role="status">' + liveCode(ctx, lv.code) + '</p>' : '';
  return K.button('live-start', K.L(typedKey), { cls: 'primary big talk', disabled: busy }) + chat('live-chat') + (lv.code ? K.button('start', K.L('live.type_instead'), { cls: 'quiet', disabled: busy }) : '') + why;
}

// ---- the window: navigation, top bar, banner ----------------------------------------------------
export function navList(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const dues = v ? dueCount(v) : 0;
  const unseen = v && v.last_finding && model.seen !== undefined && model.seen !== v.last_finding.id;
  const mark = {
    today: v && v.open_talk ? '<b class="dot live" aria-hidden="true"></b>' : '',
    after: unseen ? '<b class="dot" aria-hidden="true"></b>' : '',
    plan: v && v.proposal ? '<b class="dot" aria-hidden="true"></b>' : '',
    words: dues ? '<i class="count">' + dues + '</i>' : '',
  };
  return '<nav class="nav-list" role="tablist" aria-orientation="vertical">' + TABS.map(tab =>
    '<button type="button" role="tab" class="nav' + (model.tab === tab ? ' on' : '') + '" aria-selected="' + (model.tab === tab ? 'true' : 'false') + '" data-act="tab" data-tab="' + tab + '"><span>' + K.L('tab.' + tab) + '</span>' + (mark[tab] || '') + '</button>').join('') + '</nav>';
}

// The status line at the navigation's foot: facts only (the language, a count, the lesson's minutes), joined by dots.
function statusLine(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  if (!v) return '';
  const talk = v.open_talk;
  if (talk) return [K.L('talk.live'), K.L('talk.minutes', { n: model.elapsed }), K.L('talk.lines', { n: talk.student_lines })].join(' · ');
  const language = Object.keys(v.level)[0] || model.pick.language;
  const level = v.level[language];
  const talks = (level ? level.findings : 0) + list(v.unanalysed).length; // the talks judged (the level's own count) and those waiting
  return [labelOf(ctx, 'lang.', language), talks ? '' : K.L('side.new'), level ? levelSpan(level) : '', talks ? K.L('side.talks', { n: talks }) : ''].filter(Boolean).join(' · ');
}

function side(model, ctx) {
  const K = kit(ctx);
  return '<aside class="side"><div class="brand">' + K.L('ui.title') + '<small>' + K.L('ui.tagline') + '</small></div>' + (model.view ? navList(model, ctx) : '<nav class="nav-list"></nav>') +
    '<div class="foot">' + statusLine(model, ctx) + '</div></aside>';
}

// What the top bar says for each screen: [left, right].
function topBar(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  if (!v) return '<header class="top"><span></span><span></span></header>';
  const talk = v.open_talk;
  let left = '';
  let right = '';
  if (model.tab === 'today' && talk) {
    left = '<b class="rec" aria-hidden="true">●</b> ' + talkName(ctx, talk) + ' · ' + K.L('talk.minutes', { n: model.elapsed });
    // Reading her typed replies aloud is for a typed lesson: in a spoken one she speaks herself.
    right = model.sound && lessonMode(talk) === 'typed' ? '<span class="pills">' + speakSwitch(model, ctx) + '</span>' : '';
  } else if (model.tab === 'today' && v.stage === 'first_meeting') {
    left = labelOf(ctx, 'scene.', FIRST_MEETING_SCENE);
    right = K.L('first.about');
  } else if (model.tab === 'today') {
    left = e(ctx.today ? ctx.today.label : '');
    const wk = v.week;
    right = wk && (wk.minutes_planned !== null || wk.minutes_done > 0) ? K.L('today.week') + ' ' + (wk.minutes_planned === null ? K.L('unit.minutes', { n: wk.minutes_done }) : K.L('today.week.of', { done: wk.minutes_done, planned: wk.minutes_planned })) : '';
  } else if (model.tab === 'after') {
    left = K.L('top.after');
  } else if (model.tab === 'view') {
    left = K.L('top.view');
    right = K.L('top.view.note');
  } else if (model.tab === 'plan') {
    left = K.L('tab.plan');
  } else {
    left = K.L('tab.words');
  }
  return '<header class="top"><span>' + left + '</span><span>' + right + '</span></header>';
}

// The one line above the screen: what the page is doing or what is owed. `notice` is a code the page keeps
// after an answer (`state.<code>`), never shown raw.
function banner(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const owed = v && v.unanalysed.length > 0;
  if (model.phase === 'starting') return '<div class="banner busy float" role="status">' + K.L('state.starting') + '</div>';
  if (model.phase === 'ending') return '<div class="banner busy float" role="status">' + K.L('state.ending') + '</div>';
  if (owed && model.phase === 'reviewing') return '<div class="banner busy" role="status"><i class="spin" aria-hidden="true"></i>' + K.L('state.reviewing') + '</div>';
  if (owed) return '<div class="banner warn" role="status"><span>' + K.L('state.review_failed') + '</span>' + K.button('retry', K.L('state.review_now')) + '</div>';
  if (model.notice) return '<div class="banner" role="status"><span>' + (ctx.has('state.' + model.notice) ? K.L('state.' + model.notice) : K.L('state.other')) + '</span>' + K.button('dismiss', K.L('state.dismiss'), { cls: 'quiet' }) + '</div>';
  return '';
}

// ---- Today (1) and the first meeting (9) ------------------------------------------------------
// What was settled for the lesson in progress, in one quiet line: its weak points (named as the plan names them), its
// ---- the step before a lesson (Today) ---------------------------------------------------------------------------------
// Her suggestion as facts with fixed labels (the offer's first weak point by the label it carries, and its length), the
// weak points she offers as choices, the length with a small stepper, and one box for the student's own subject. It decides
// nothing: setup.mjs says what is shown and what Begin is given. No offer (a first meeting, the judging stage, another
// language than the offer's): no step.
function setupStep(model, ctx) {
  const offer = suggestion(model.view, model.pick.language);
  if (!offer) return '';
  const K = kit(ctx);
  const setup = model.setup || freshSetup();
  const now = setupShown(setup, offer, model.limit || FIRST_LIMIT);
  const name = f => weaknessName(ctx, offer.language, f.key, f.label);
  const unit = model.view.course?.next;
  const course = offer.unit && unit?.unit?.id === offer.unit ? '<p class="setup-line">' + K.L('setup.unit', { n: unit.number, total: unit.total, band: unit.band }) + '</p><p>' + e(unit.unit.can_do) + '</p>' : '';
  const suggested = [offer.focus.length ? name(offer.focus[0]) : '', K.L('unit.minutes', { n: offer.minutes })].filter(Boolean).join(' · ');
  const chips = now.choices.length > 1
    ? '<div class="setup-focus" role="group" aria-label="' + e(ctx.t('setup.focus')) + '">' + now.choices.map(f => K.chip('setup-focus', name(f), f === now.on, { key: f.key, label: f.label })).join('') + '</div>'
    : '';
  const stepper = '<div class="setup-length"><span class="k">' + K.L('setup.length') + '</span>' +
    K.button('setup-less', '−', { cls: 'step', disabled: !now.canLess, aria: ctx.t('setup.shorter') }) + '<b>' + K.L('unit.minutes', { n: now.minutes }) + '</b>' +
    K.button('setup-more', '+', { cls: 'step', disabled: !now.canMore, aria: ctx.t('setup.longer') }) + '</div>';
  const subject = '<label class="setup-subject"><span class="k">' + K.L('setup.subject') + '</span><input class="setup-subject-input" name="subject" type="text" maxlength="' + SUBJECT_MAX + '" value="' + e(setup.subject) +
    '" placeholder="' + e(ctx.t('setup.subject.hint')) + '" autocomplete="off"></label>';
  return '<div class="setup">' + trackRow(model, ctx, K) + (course || '<p class="setup-line"><span class="k">' + K.L('setup.suggest') + '</span> ' + suggested + '</p>' + chips) + stepper + subject + '</div>';
}

// The tracks of the course, when the language has more than one (the door's `course_tracks`, which says which is chosen): one chip each,
// named by the track's own title (the ladder's, in the page's language when it gives one). A pick is the door's Track.
function trackRow(model, ctx, K) {
  const tracks = list(model.view.course_tracks);
  if (tracks.length < 2) return '';
  const title = t => e(ctx.lang === 'zh' && t.title_zh ? t.title_zh : t.title);
  return '<div class="setup-track" role="group" aria-label="' + e(ctx.t('setup.track')) + '"><span class="k">' + K.L('setup.track') + '</span>' +
    tracks.map(t => K.chip('pick-track', title(t), t.chosen, { value: t.track })).join('') + '</div>';
}

// The words that are due, offered before the lesson: the student is here already. Nothing when none is.
function warmUp(model, ctx) {
  const K = kit(ctx);
  const n = roundOf(model.view).length;
  return n ? '<div class="warm-up"><span>' + K.L('words.warmup', { n }) + '</span>' + K.button('cards-start', K.L('words.warmup.go'), { cls: 'quiet' }) + '</div>' : '';
}

// The choices and the one main button that starts a talk.
function startRow(model, ctx, first) {
  const K = kit(ctx);
  const { pick } = model;
  const busy = model.phase === 'starting' || model.phase === 'ending' || model.phase === 'reviewing';
  const languages = LEARN_LANGUAGES.map(code => K.chip('pick-language', labelOf(ctx, 'lang.', code), pick.language === code, { value: code })).join('');
  const scenes = first ? '' : '<span class="choices"><span class="k">' + K.L('start.scene') + '</span>' + SCENE_CHIPS.map(id => K.chip('pick-scene', labelOf(ctx, 'scene.', id), pick.scene === id, { value: id })).join('') + '</span>';
  return (first ? '' : warmUp(model, ctx) + setupStep(model, ctx)) + '<div class="start-row">' + lessonStart(model, ctx, busy, first ? 'first.start' : 'today.go') +
    '<span class="choices"><span class="k">' + K.L('start.language') + '</span>' + languages + '</span>' + scenes + '</div>';
}

// First open: Ling, a hello, one choice, one button.
function firstOpen(model, ctx) {
  const K = kit(ctx);
  const { pick } = model;
  const busy = model.phase === 'starting' || model.phase === 'ending' || model.phase === 'reviewing';
  const languages = LEARN_LANGUAGES.map(code => K.chip('pick-language', labelOf(ctx, 'lang.', code), pick.language === code, { value: code })).join('');
  return '<div class="hello"><div class="orb" aria-hidden="true"></div><h2 class="hi">' + K.L('first.hello') + '</h2><p class="lead">' + K.L('first.lead') + '</p>' +
    '<div class="choices"><span class="k">' + K.L('start.language') + '</span>' + languages + '</div>' +
    '<div class="start-pair">' + lessonStart(model, ctx, busy, 'first.start') + '</div><p class="hint">' + K.L('first.hint') + '</p></div>';
}

// Ling's own words about the plan, as the card "Ling suggests": her `why`, verbatim.
function lingCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const plan = v.proposal || v.plan;
  if (!plan || !plan.why) return '';
  return K.card('ling-says', K.orb('') + '<div class="grow">' + K.key(K.L('today.ling')) + '<div class="ling-text">' + paragraphs(plan.why) + '</div>' +
    (v.proposal ? '<div class="row">' + K.button('tab', K.L('today.see'), { data: { tab: 'plan' } }) + '</div>' : '') + '</div>');
}

// What a plan's item is called: the label Ling wrote, or for the default plan (its items carry none) the name of its kind.
const itemName = (ctx, i) => (i.label ? e(i.label) : labelOf(ctx, 'kind.', i.kind));

function planCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const start = startRow(model, ctx, false);
  if (!v.plan) return K.card('today-plan', K.key(K.L('today.title')) + '<p class="muted">' + K.L(v.proposal ? 'today.proposed' : 'today.noplan') + '</p>' + (v.proposal ? '<div class="row">' + K.button('tab', K.L('today.see'), { data: { tab: 'plan' } }) + '</div>' : '') + start);
  // A rest day is a fact from the core (today.rest_day): a fixed label, no meter of "0 of 20 min".
  if (v.today.rest_day) return K.card('today-plan', K.key(K.L('today.title')) + '<p class="muted">' + K.L('today.rest') + '</p>' + start);
  const target = v.plan.minutes_per_day;
  const done = v.today.minutes_done;
  const pct = Math.max(0, Math.min(100, Math.round((done / target) * 100)));
  const items = v.today.items.map(i => '<li><span class="what">' + itemName(ctx, i) + '</span><span class="mins">' + K.L('unit.minutes', { n: i.minutes }) + '</span></li>').join('');
  return K.card('today-plan', '<div class="split">' + K.key(K.L('today.title')) + '<span class="k">' + K.L('today.progress', { done, target }) + '</span></div>' +
    '<ul class="items">' + items + '</ul>' +
    '<div class="meter" role="img" aria-label="' + e(ctx.t('today.progress', { done, target })) + '"><i style="width:' + pct + '%"></i></div>' + start);
}

// The week as seven small days, today outlined, a rest day faded.
function weekCells(ctx, week, today) {
  const K = kit(ctx);
  const days = list(week).slice().sort((a, b) => a.day - b.day);
  return '<ol class="wk">' + days.map(d => '<li class="' + (today === d.day ? 't' : d.items.length ? '' : 'r') + '"><b>' + labelOf(ctx, 'day.', d.day) + '</b>' +
    (d.items.length ? d.items.map(i => '<span>' + itemName(ctx, i) + '</span>').join('') : '<span>' + K.L('plan.rest') + '</span>') + '</li>').join('') + '</ol>';
}

const weekCard = (model, ctx) => {
  const K = kit(ctx);
  const v = model.view;
  return v.plan ? K.card('week-card', K.key(K.L('plan.week')) + weekCells(ctx, v.plan.week, ctx.today ? ctx.today.day : 0)) : '';
};

// ---- what the student stands on and what is owed (Today) ------------------------------------------------
// The page states facts of the View with fixed labels. It decides no state, grades nothing and counts nothing the
// View did not count; a part with nothing to show is not drawn (a first-time student sees no empty card).

// A calendar day of the View (`2026-03-02`, the student's own) through the clock's formatter at noon, so a zone west
// of UTC does not show the day before.
const dayText = (ctx, day) => e(ctx.date(day + 'T12:00:00'));

// A weak-point key as the student reads it: from a weak point the View lists, else from the labels of the teachable
// languages (the language of the level first). An aim and a plan name keys only.
function focusName(model, ctx, key, other = '') {
  const v = model.view;
  if (key === OTHER_KEY) return e(other || (list(v.weaknesses).find(w => w.key === key) || { label: '' }).label); // the free key names nothing: the aim's own label (aim.other)
  const known = list(v.weaknesses).find(w => w.key === key);
  if (known) return weaknessName(ctx, known.language, known.key, known.label);
  const language = [...Object.keys(v.level), ...LEARN_LANGUAGES].find(l => ctx.has('weakness.' + l + '.' + key));
  return language ? weaknessName(ctx, language, key, '') : '';
}

const focusNames = (model, ctx, keys, limit = Infinity, other = '') => list(keys).map(key => focusName(model, ctx, key, other)).filter(Boolean).slice(0, limit).join(', ');

// Level and goal, then this week against the plan (minutes and days).
function standingCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const languages = Object.keys(v.level);
  const level = languages.length
    ? '<div class="stand-part">' + K.key(K.L('judge.level')) + languages.map(l => '<div class="level-line"><span class="about">' + K.L('judge.about') + '</span><b class="big">' + levelSpan(v.level[l]) + '</b>' +
      (languages.length > 1 ? K.pill('', labelOf(ctx, 'lang.', l)) : '') + '</div>').join('') + '</div>'
    : '';
  const goal = typeof v.facts.goal === 'string' && v.facts.goal.trim() ? '<div class="stand-part">' + K.key(labelOf(ctx, 'fact.', 'goal')) + '<p class="goal" title="' + e(v.facts.goal) + '">' + e(v.facts.goal) + '</p></div>' : '';
  const wk = v.week;
  const planned = wk && wk.minutes_planned !== null;
  const week = wk && (planned || wk.minutes_done > 0) ? weekPart(ctx, wk) : '';
  return level || goal || week ? K.card('standing', (level || goal ? '<div class="stand">' + level + goal + '</div>' : '') + week) : '';
}

function weekPart(ctx, wk) {
  const K = kit(ctx);
  const planned = wk.minutes_planned !== null;
  const minutes = planned ? K.L('today.week.of', { done: wk.minutes_done, planned: wk.minutes_planned }) : K.L('unit.minutes', { n: wk.minutes_done });
  const days = wk.days_planned !== null ? K.L('today.days.of', { done: wk.days_practised, planned: wk.days_planned, n: wk.days_planned }) : K.L('today.days', { n: wk.days_practised });
  const pct = planned && wk.minutes_planned > 0 ? Math.max(0, Math.min(100, Math.round((wk.minutes_done / wk.minutes_planned) * 100))) : 0;
  return '<div class="stand-week">' + K.key(K.L('today.week')) + '<div class="week-line"><span>' + minutes + '</span><span>' + days + '</span></div>' +
    (planned ? '<div class="week-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' : '') + '</div>';
}

// The aim of a lesson and how it went: the focus (names), its minutes, her note, and the result as the View's closed set
// of labels. Nothing when the lesson had no aim and no result (every save made before aims).
function aimBlock(model, ctx, aim, result) {
  const K = kit(ctx);
  if (!aim && !result) return '';
  const what = aim ? [focusNames(model, ctx, aim.focus, Infinity, aim.other), K.L('unit.minutes', { n: aim.minutes })].filter(Boolean).join(' · ') : '';
  const verdict = result ? K.pill('aim aim-' + e(result.result), labelOf(ctx, 'aim.result.', result.result)) : '';
  return '<div class="aim">' + K.key(K.L('aim.title')) + '<div class="aim-line">' + (what ? '<span>' + what + '</span>' : '') + verdict + '</div>' +
    (aim && aim.note ? '<p class="small muted">' + e(aim.note) + '</p>' : '') + '</div>';
}

// The lesson before this one: its day, how long ago, its aim and whether it was met.
function lastLessonCard(model, ctx) {
  const K = kit(ctx);
  const lesson = model.view.last_lesson;
  if (!lesson) return '';
  const ago = lesson.days_since === 0 ? K.L('today.last.same') : K.L('today.last.ago', { n: lesson.days_since });
  return K.card('last-lesson', '<div class="split">' + K.key(K.L('today.last')) + '<span class="k">' + ago + '</span></div>' +
    '<p class="when">' + dayText(ctx, lesson.date) + ' · ' + K.L('unit.minutes', { n: lesson.minutes }) + '</p>' + aimBlock(model, ctx, lesson.aim, lesson.aim_result));
}

// One homework item: her task as she gave it, and its state as a label (the View decided the state).
function homeworkRow(ctx, item) {
  const K = kit(ctx);
  return '<li class="hw"><span class="task">' + e(item.task) + '</span>' + K.pill('hw hw-' + e(item.state), labelOf(ctx, 'homework.state.', item.state)) + '</li>';
}

// Homework for Today: every open item, then the items the latest lesson marked (done, not done: said plainly).
// Which marks belong to the latest lesson is a choice by id (`mark.session` is the lesson); the state is the View's.
function homeworkCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const items = list(v.homework);
  const open = items.filter(h => h.state === HOMEWORK_OPEN);
  const marked = v.last_lesson ? items.filter(h => h.state !== HOMEWORK_OPEN && h.mark && h.mark.session === v.last_lesson.session) : [];
  if (!open.length && !marked.length) return '';
  return K.card('homework', K.key(K.L('today.homework')) + '<ul class="hw-list">' + open.concat(marked).map(h => homeworkRow(ctx, h)).join('') + '</ul>');
}

// Up to three weak points, each with the student's latest sentence and the better form.
function improveCard(model, ctx) {
  const K = kit(ctx);
  const shown = list(model.view.weaknesses).slice(0, IMPROVE_SHOWN);
  if (!shown.length) return '';
  const rows = shown.map(w => {
    const q = w.quotes.length ? w.quotes[w.quotes.length - 1] : null;
    return '<li class="imp is-' + e(w.nature) + '"><div class="watch">' + weaknessName(ctx, w.language, w.key, w.label) + '</div><div class="trend-line' + (w.trend.direction === 'down' ? ' good' : '') + '">' +
      K.L('count.times', { n: w.count }) + (w.trend.direction ? ' · ' + K.L('trend.' + w.trend.direction) : '') + '</div>' + (q ? '<ul class="quotes">' + quoteRows(K, w.nature, [q]) + '</ul>' : '') + '</li>';
  }).join('');
  return K.card('watch-card', K.key(K.L('today.watch')) + '<ul class="imp-list">' + rows + '</ul>');
}

// Words: kept, learned, due (the View's counts), the ones due, and the way to the list. Where the View gave no counts
// (a door that does not forward them) only the due ones are shown.
function wordsCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const counts = v.word_counts;
  const due = dueCount(v);
  if (!(counts && counts.all > 0) && !due) return '';
  const figures = (counts ? [['today.words.kept', counts.all], ['today.words.learned', counts.learned]] : []).concat([['today.words.due', counts ? counts.due : due]]);
  const chips = list(v.today.words_due).map(w => '<li class="chip f">' + e(w.text) + '</li>').join('');
  return K.card('due-card', K.key(K.L('tab.words')) + '<div class="figures">' + figures.map(([label, n]) => '<div><b class="big">' + n + '</b><span>' + K.L(label) + '</span></div>').join('') + '</div>' +
    (chips ? '<ul class="chips">' + chips + '</ul>' : '') + '<div class="row">' + K.button('tab', K.L('words.list'), { cls: 'quiet', data: { tab: 'words' } }) + '</div>');
}

function reviewCard(model, ctx) {
  const K = kit(ctx);
  return model.view.plan ? K.card('review-card', K.key(K.L('today.review')) + '<div class="row">' + K.button('week', K.L('today.weekly'), { cls: 'quiet' }) + '</div>') : '';
}

// Left: where the student stands, the Talk button, what was last done and what is owed. Right: what to improve, words, the week.
function todayScreen(model, ctx) {
  const v = model.view;
  if (v.open_talk) return room(model, ctx);
  if (v.stage === 'first_meeting') return firstOpen(model, ctx);
  return '<div class="cols today"><div class="col">' + lingCard(model, ctx) + standingCard(model, ctx) + planCard(model, ctx) + lastLessonCard(model, ctx) + homeworkCard(model, ctx) + '</div>' +
    '<div class="col">' + improveCard(model, ctx) + wordsCard(model, ctx) + weekCard(model, ctx) + reviewCard(model, ctx) + '</div></div>';
}

// ---- After class (5) --------------------------------------------------------------------------
const skeleton = (ctx, K) => '<section class="card skeleton" aria-busy="true">' + K.orb('thinking') + '<i></i><i></i><i class="short"></i><i></i><span class="sr">' + e(ctx.t('state.reviewing')) + '</span></section>';

// How many times the weak point has been seen (the View's own count), or nothing when it is not in the list.
function countNote(K, v, language, key) {
  const w = list(v.weaknesses).find(x => x.language === language && x.key === key);
  return w ? '<span class="count-note">' + K.L('count.times', { n: w.count }) + '</span>' : '';
}

// This lesson as the After screen opens: its aim and how it went, and the homework it gave. The lesson is found by id
// (the finding's talk) among the last lesson and this week's; a save made before aims has neither, and no card is drawn.
function lessonCard(model, ctx, f) {
  const K = kit(ctx);
  const v = model.view;
  const lesson = [v.last_lesson, ...list(v.week && v.week.lessons)].find(l => l && l.session === f.session);
  const aim = lesson ? aimBlock(model, ctx, lesson.aim, lesson.aim_result) : '';
  const given = list(v.homework).filter(h => h.session === f.session);
  if (!aim && !given.length) return '';
  return K.card('lesson-card', K.key(K.L('after.lesson')) + aim +
    (given.length ? '<div class="given">' + K.key(K.L('after.homework')) + '<ul class="hw-list">' + given.map(h => '<li class="hw"><span class="task">' + e(h.task) + '</span></li>').join('') + '</ul></div>' : ''));
}

// THE CRITERIA CARD of a lesson judged on criteria (a mock test): each criterion with its plain level word and the student's own sentence;
// one the words cannot show says so. The names are the page's own for the four public ones, else the label the finding carries.
function criteriaCard(ctx, f) {
  const K = kit(ctx);
  const rows = list(f.criteria).map(c => {
    const key = 'criterion.' + c.criterion; // one of strings.js `criterion.*`; built here, so the page-keys test reads the table, not this line
    const name = ctx.has(key) ? e(ctx.t(key)) : e(c.label);
    const evidence = c.text ? '<q>' + e(c.text) + '</q>' : '<span class="muted small">' + K.L('criteria.sound') + '</span>';
    return '<li class="criterion"><div class="aim-line"><span class="name">' + name + '</span>' + K.pill('level level-' + e(c.level), labelOf(ctx, 'criterion.level.', c.level)) + '</div>' + evidence + '</li>';
  }).join('');
  return rows ? K.card('criteria', K.key(K.L('criteria.title')) + '<ul class="criteria-list">' + rows + '</ul>') : '';
}

// "Next": what is next, in at most two short lines made of the View's facts: the homework still open, then a plan that
// waits (with the way to see it) or the plan's focus for the next lesson. With none of these there is no card.
function nextCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const owed = list(v.homework).filter(h => h.state === HOMEWORK_OPEN).length;
  const focus = v.proposal || !v.plan ? '' : focusNames(model, ctx, v.plan.focus, NEXT_FOCUS_SHOWN);
  const lines = [owed ? K.L('after.next.homework', { n: owed }) : '', v.proposal ? K.L('today.proposed') : '', focus ? K.L('after.next.focus') + ' ' + focus + '.' : ''].filter(Boolean);
  if (!lines.length) return '';
  return K.card('next', K.key(K.L('after.next')) + lines.map(l => '<p>' + l + '</p>').join('') +
    (v.proposal ? '<div class="row">' + K.button('tab', K.L('today.see'), { cls: 'primary', data: { tab: 'plan' } }) + '</div>' : ''));
}

// The quiet way to say the judgement is wrong, inside the findings card (or the next one that is drawn).
const appendToCard = (card, extra) => (card ? card.slice(0, -'</section>'.length) + extra + '</section>' : card);

function afterScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const f = v.last_finding;
  if (v.unanalysed.length > 0 && model.phase === 'reviewing') return skeleton(ctx, K);
  if (!f) return '<div class="hello">' + K.orb('') + '<p class="muted">' + K.L('after.none') + '</p></div>';
  const language = f.language;
  const three = f.weaknesses.slice(0, CARD_ITEMS).map((w, n) => {
    const q = first(w.quotes);
    return '<li class="item is-' + e(w.nature) + '"><span class="num">' + (n + 1) + '</span><div><div class="name">' + weaknessName(ctx, language, w.key, w.label) + ' ' + K.pill('nature', labelOf(ctx, 'nature.', w.nature)) + ' ' + countNote(K, v, language, w.key) + '</div>' +
      (q ? '<ul class="quotes">' + quoteRows(K, w.nature, [q]) + '</ul>' : '') + '</div></li>';
  }).join('');
  const tips = list(f.tips).length ? K.card('tips', K.key(K.L('tips.title')) + '<ul class="quotes light">' + quoteRows(K, 'tip', f.tips) + '</ul>') : '';
  const words = list(f.words).length
    ? K.card('new-words', '<div class="split">' + K.key(K.L('after.words')) + menuFor(K, ctx, 'words', menuPopup(model, ctx, 'words', f.id, 'words')) + '</div><ul class="word-chips">' + f.words.map(w => '<li class="chip f"><b>' + e(w.text) + '</b><span>' + e(w.meaning) + '</span></li>').join('') + '</ul><p class="muted small">' + K.L('after.words.added') + '</p>')
    : '';
  const says = f.say ? K.card('says', K.orb('') + '<div class="grow">' + K.key(K.L('says.title')) + paragraphs(f.say) + '</div>') : '';
  const threeCard = three ? K.card('three', K.key(K.L('after.title')) + '<ol class="three-list">' + three + '</ol>') : ''; // a spoken lesson may have only tips and words: no empty card
  const used = f.usage_display;
  const count = n => n == null ? '—' : n.toLocaleString(ctx.lang === 'zh' ? 'zh-CN' : 'en-US');
  const usageLine = used ? '<p class="muted small">' + K.L('after.usage', { replies: count(used.replies), input: count(used.input), output: count(used.output) }) + '</p>' : '';
  // "I think that is wrong" sits in the first card that holds findings (the three, else the tips, else the words); Her view has it too.
  const objection = '<div class="row">' + K.button('object', K.L('object.wrong'), { cls: 'quiet', data: { finding: f.id, what: 'level' } }) + '</div>';
  const host = threeCard ? 'three' : tips ? 'tips' : 'words';
  const place = (name, card) => (name === host ? appendToCard(card, objection) : card);
  return '<div class="cols after"><div class="col">' + usageLine + lessonCard(model, ctx, f) + says + criteriaCard(ctx, f) + place('three', threeCard) + '</div>' +
    '<div class="col">' + place('tips', tips) + place('words', words) + nextCard(model, ctx) + '</div></div>';
}

// ---- Her judgement (10) -----------------------------------------------------------------------
function levelBlock(model, ctx, language, level, f) {
  const K = kit(ctx);
  const doubted = model.view.open_objection && model.view.open_objection.what === 'level';
  return K.card('level', K.key(K.L('judge.level')) + '<div class="level-line"><b class="big">' + levelSpan(level) + '</b>' +
    '<span class="about">' + K.L('judge.about') + '</span>' + (model.view.level && Object.keys(model.view.level).length > 1 ? '<span class="pill">' + labelOf(ctx, 'lang.', language) + '</span>' : '') + '</div>' +
    '<p class="warn-line">' + (level.calibrating ? K.pill('warm', K.L('judge.calibrating')) + ' ' : '') + K.L('judge.based', { n: level.findings }) +
    (level.confidence === 'lowered' ? ' ' + K.pill('warm', K.L('judge.lowered')) : doubted ? ' ' + K.pill('warm', K.L('judge.doubted')) : '') + '</p>' +
    (f ? '<div class="row">' + K.button('object', K.L('object.wrong'), { cls: 'quiet', data: { finding: f.id, what: 'level' } }) + '</div>' : ''));
}

function weakPoint(model, ctx, w, n) {
  const K = kit(ctx);
  const v = model.view;
  const f = v.last_finding;
  const id = w.language + ':' + w.key;
  const expanded = model.expanded.includes(id);
  const shown = expanded ? w.quotes : w.quotes.slice(0, QUOTES_SHOWN);
  const inLast = f && f.language === w.language && f.weaknesses.some(x => x.key === w.key);
  const doubted = v.open_objection && v.open_objection.what === 'weakness:' + w.key;
  const trend = w.trend.direction ? '<span class="trend t-' + e(w.trend.direction) + '">' + K.L('trend.' + w.trend.direction) + '</span>' : '';
  return '<li class="weak is-' + e(w.nature) + '" data-id="' + e(id) + '"><div class="weak-head"><div class="weak-title"><span class="num">' + n + '</span><span class="name">' + weaknessName(ctx, w.language, w.key, w.label) + '</span>' +
    K.pill('nature', labelOf(ctx, 'nature.', w.nature)) + (doubted ? K.pill('warm', K.L('judge.doubted')) : '') + '</div><div class="weak-meta"><span class="count-note">' + K.L('count.times', { n: w.count }) + '</span>' + trend +
    (inLast ? menuFor(K, ctx, id, menuPopup(model, ctx, id, f.id, 'weakness:' + w.key)) : '') + '</div></div>' +
    (labelOf(ctx, 'nature.note.', w.nature) ? '<p class="note small">' + labelOf(ctx, 'nature.note.', w.nature) + '</p>' : '') +
    '<ul class="quotes">' + quoteRows(K, w.nature, shown) + '</ul>' +
    (w.quotes.length > QUOTES_SHOWN ? K.button('more', expanded ? K.L('quotes.fewer') : K.L('quotes.all', { n: Math.max(w.count || 0, w.quotes.length) }), { cls: 'quiet', data: { id } }) : '') +
    (w.first_seen ? '<p class="muted small">' + K.L('weak.since', { date: ctx.date(w.first_seen) }) + '</p>' : '') + '</li>';
}

// A plan seen from the judgement: the figures, her reason, and the two buttons.
function planBrief(model, ctx, plan) {
  const K = kit(ctx);
  return K.card('plan proposed brief', K.key(K.L('plan.proposed')) +
    '<div class="figures"><div><b class="big">' + plan.minutes_per_day + '</b><span>' + K.L('plan.perday') + '</span></div><div><b class="big">' + plan.days_per_week + '</b><span>' + K.L('plan.perweek') + '</span></div></div>' +
    (plan.why ? '<div class="says-text">' + paragraphs(plan.why) + '</div>' : '') +
    '<div class="row actions">' + K.button('agree', K.L('plan.agree'), { cls: 'primary', data: { id: plan.id } }) + K.button('change', K.L('plan.change')) + '</div>');
}

function judgeScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const f = v.last_finding;
  const languages = Object.keys(v.level);
  if (!languages.length) return '<div class="hello">' + K.orb('') + '<p class="muted">' + K.L('judge.none') + '</p></div>';
  const strengths = f && list(f.strengths).length ? K.card('strengths', K.key(K.L('judge.strengths')) + '<ul class="plain">' + f.strengths.map(s => '<li>' + e(s) + '</li>').join('') + '</ul>') : '';
  const knows = Object.keys(v.facts).length ? K.card('knows', K.key(K.L('judge.knows')) + '<ul class="chips">' + FACT_KEYS.filter(k => Object.prototype.hasOwnProperty.call(v.facts, k)).map(k => '<li class="chip f"><span class="tag">' + labelOf(ctx, 'fact.', k) + '</span>' + e(v.facts[k]) + '</li>').join('') + '</ul>') : '';
  const weak = list(v.weaknesses).length ? K.card('weakpoints', K.key(K.L('judge.weak')) + '<ol class="weaklist">' + v.weaknesses.map((w, n) => weakPoint(model, ctx, w, n + 1)).join('') + '</ol>') : '';
  const tips = list(v.tips).length ? K.card('tips', K.key(K.L('tips.title')) + '<ul class="quotes light">' + quoteRows(K, 'tip', v.tips) + '</ul>') : '';
  const says = f && f.say ? K.card('says', K.orb('') + '<div class="grow">' + K.key(K.L('says.title')) + paragraphs(f.say) + '</div>') : '';
  return '<div class="cols judge"><div class="col">' + says + languages.map(language => levelBlock(model, ctx, language, v.level[language], f)).join('') + strengths + knows + '</div>' +
    '<div class="col">' + weak + tips + (v.proposal ? planBrief(model, ctx, v.proposal) : '') + '</div></div>';
}

// ---- The plan (11) ----------------------------------------------------------------------------
// A focus key is a weak point's key; its label is the page's (focusName), in the language of the weak point it names.
const focusChips = (model, ctx, keys) => keys.map(key => focusName(model, ctx, key)).filter(Boolean).map(name => '<li class="chip f static">' + name + '</li>').join('');

function weekTable(ctx, week) {
  const K = kit(ctx);
  const days = list(week).slice().sort((a, b) => a.day - b.day);
  return '<ol class="week">' + days.map(d => '<li class="day' + (d.items.length ? '' : ' rest') + '"><span class="dow">' + labelOf(ctx, 'day.', d.day) + '</span>' +
    (d.items.length ? '<ul>' + d.items.map(i => '<li><span class="what">' + itemName(ctx, i) + '</span> ' + (i.label ? K.pill('kind', labelOf(ctx, 'kind.', i.kind)) : '') + '<span class="mins">' + K.L('unit.minutes', { n: i.minutes }) + '</span></li>').join('') + '</ul>' : '<span class="muted">' + K.L('plan.rest') + '</span>') + '</li>').join('') + '</ol>';
}

function onePlan(model, ctx, plan, proposed) {
  const K = kit(ctx);
  // The buttons sit at the head of the left column, so Agree is never below the fold.
  // While a change is proposed, its card alone has them.
  const actions = !proposed && model.view.proposal ? '' : '<div class="row actions">' + (proposed ? K.button('agree', K.L('plan.agree'), { cls: 'primary', data: { id: plan.id } }) : '') + K.button('change', K.L('plan.change'), { cls: proposed ? '' : 'quiet' }) + '</div>';
  return K.card('plan' + (proposed ? ' proposed' : ''), '<div class="plan-body"><div class="plan-left">' + K.key(K.L(proposed ? 'plan.proposed' : plan.default ? 'plan.default' : 'plan.agreed')) +
    '<div class="figures"><div><b class="big">' + plan.minutes_per_day + '</b><span>' + K.L('plan.perday') + '</span></div><div><b class="big">' + plan.days_per_week + '</b><span>' + K.L('plan.perweek') + '</span></div></div>' +
    (list(plan.focus).length ? K.key(K.L('plan.focus')) + '<ul class="chips">' + focusChips(model, ctx, plan.focus) + '</ul>' : '') +
    (plan.why ? '<div class="says-text">' + K.key(K.L('says.title')) + paragraphs(plan.why) + '</div>' : '') + actions + '</div>' +
    '<div class="plan-right">' + K.key(K.L('plan.week')) + weekTable(ctx, plan.week) + '</div></div>');
}

function planScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  if (!v.plan && !v.proposal) return '<div class="hello">' + K.orb('') + '<p class="muted">' + K.L('plan.none') + '</p></div>';
  const hint = model.changeHint ? '<div class="banner"><span>' + K.L('plan.changeHint') + '</span></div>' : '';
  return hint + (v.proposal ? onePlan(model, ctx, v.proposal, true) : '') + (v.plan ? onePlan(model, ctx, v.plan, false) : '');
}

// ---- a round of word cards ----------------------------------------------------------------------
// The word, where the student met it, and four meanings (or, with too few words yet, the card turned over). cards.mjs holds the round.
const roundOf = v => list(v && v.round && v.round.cards);
const SPEAKER_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

// The sentence with the word in it standing out.
function withWord(sentence, word) {
  const at = sentence.toLowerCase().indexOf(word.toLowerCase());
  return at < 0 ? e(sentence) : e(sentence.slice(0, at)) + '<mark>' + e(sentence.slice(at, at + word.length)) + '</mark>' + e(sentence.slice(at + word.length));
}

function cardsScreen(model, ctx) {
  const K = kit(ctx);
  const round = model.round;
  const up = current(round);
  if (!up) {
    return '<div class="hello cards-end">' + K.orb('') + '<p class="hi">' + (round.missed ? K.L('cards.end', { ok: round.ok, missed: round.missed }) : K.L('cards.end.all', { ok: round.ok })) + '</p>' +
      K.button('cards-close', K.L('cards.back'), { cls: 'primary big' }) + '</div>';
  }
  const { card } = up;
  const done = answered(round);
  const says = model.sound && model.sound.speak.can ? '<button type="button" class="hear" data-act="cards-hear" aria-label="' + e(ctx.t('cards.hear')) + '" title="' + e(ctx.t('cards.hear')) + '">' + SPEAKER_ICON + '</button>' : '';
  const mark = choice => (!done ? '' : choice === card.meaning ? ' right' : choice === round.picked ? ' wrong' : ' out');
  const grid = card.choices
    ? '<div class="choose">' + card.choices.map((choice, i) => '<button type="button" class="choice' + mark(choice) + '" data-act="cards-pick" data-n="' + i + '"' + (done ? ' disabled' : '') + '><kbd>' + (i + 1) + '</kbd><span>' + e(choice) + '</span></button>').join('') + '</div>'
    : !done && !round.open ? '<div class="row">' + K.button('cards-open', K.L('cards.show'), { cls: 'primary big' }) + '</div>'
      : '<p class="card-meaning">' + e(card.meaning) + '</p>' + (done ? '' : '<div class="row">' + K.button('cards-knew', K.L('cards.knew'), { cls: 'primary big' }) + K.button('cards-forgot', K.L('cards.forgot'), { cls: 'big' }) + '</div>');
  return '<div class="cards"><div class="cards-top"><span>' + K.L('cards.position', { n: round.at + 1, total: round.queue.length }) + '</span>' + (up.again ? K.pill('warm', K.L('cards.again')) : '') + '<span class="spacer"></span>' +
    K.button('cards-strike', K.L('cards.strike'), { cls: 'quiet', title: ctx.t('cards.strike.title') }) + K.button('cards-close', '✕', { cls: 'quiet', aria: ctx.t('cards.close') }) + '</div>' +
    '<section class="card word-card" data-card="' + round.at + '"><h2 class="the-word">' + e(card.text) + says + '</h2>' +
    (card.sentence ? '<p class="sentence"><span class="tag">' + K.L('words.from') + '</span><q>' + withWord(card.sentence, card.text) + '</q></p>' : '') + grid + '</section>' +
    '<div class="cards-foot">' + (done ? '<span class="muted">' + (says ? K.L('cards.along') : '') + '</span>' + K.button('cards-next', K.L('cards.next'), { cls: 'primary big' }) : '') + '</div></div>';
}

// ---- Words (6) --------------------------------------------------------------------------------
function wordsScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const words = list(v.words);
  if (!words.length) return '<div class="hello">' + K.orb('') + '<p class="muted">' + K.L('words.none') + '</p></div>';
  const due = words.filter(w => w.due);
  const shown = (model.filter === 'due' ? due : words).slice().sort((a, b) => (b.due ? 1 : 0) - (a.due ? 1 : 0) || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0));
  const several = new Set(words.map(w => w.language)).size > 1;
  const rows = shown.map(w => '<li class="word' + (w.due ? ' due' : '') + '"><div class="word-head"><b>' + e(w.text) + '</b>' + (several ? K.pill('', labelOf(ctx, 'lang.', w.language)) : '') + (w.due ? K.pill('warm', K.L('words.due')) : '') +
    '<span class="spacer"></span><span class="boxes" role="img" aria-label="' + e(ctx.t('words.box', { n: w.box, max: BOXES })) + '">' + Array.from({ length: BOXES }, (_, i) => '<i class="' + (i < w.box ? 'on' : '') + '"></i>').join('') + '</span></div>' +
    '<p class="meaning">' + e(w.meaning) + '</p>' + (w.sentence ? '<p class="sentence"><span class="tag">' + K.L('words.from') + '</span><q>' + e(w.sentence) + '</q></p>' : '') + '</li>').join('');
  const review = roundOf(v).length ? '<div class="review-row">' + K.button('cards-start', K.L('words.review', { n: roundOf(v).length }), { cls: 'primary big' }) + '</div>' : '';
  return '<div class="words">' + review + '<div class="filters">' + K.chip('filter', K.L('words.all', { n: words.length + omittedOf(v, 'words') }), model.filter !== 'due', { value: 'all' }) + K.chip('filter', K.L('words.duen', { n: dueCount(v) }), model.filter === 'due', { value: 'due' }) + '</div>' +
    (rows ? '<ul class="wordlist">' + rows + '</ul>' : '<p class="muted">' + K.L('words.nonedue') + '</p>') + '</div>';
}

// ---- the whole window -------------------------------------------------------------------------
const SCREENS = Object.freeze({ today: todayScreen, after: afterScreen, view: judgeScreen, plan: planScreen, words: wordsScreen });

// Before the first View (loading) or when the door cannot be reached (a fixed label and a way on).
function waiting(model, ctx) {
  const K = kit(ctx);
  const failed = model.notice;
  return '<div class="hello">' + K.orb(failed ? 'still' : 'thinking') + (failed
    ? '<div class="banner warn" role="status"><span>' + (ctx.has('state.' + failed) ? K.L('state.' + failed) : K.L('state.other')) + '</span>' + K.button('reload', K.L('state.retry')) + '</div>'
    : '<div class="banner busy" role="status"><i class="spin" aria-hidden="true"></i>' + K.L('state.loading') + '</div>') + '</div>';
}

export function renderPane(model, ctx) {
  const view = model.view;
  const screen = !view ? waiting(model, ctx) : model.round ? cardsScreen(model, ctx) : (SCREENS[model.tab] || todayScreen)(model, ctx);
  return '<div class="win">' + side(model, ctx) + '<div class="main">' + topBar(model, ctx) + (view ? banner(model, ctx) : '') +
    '<div class="body screen screen-' + e(view ? model.tab : 'wait') + (view && !model.round && model.tab === 'today' && view.open_talk ? ' in-room' : '') + '">' + screen + '</div></div></div>';
}
