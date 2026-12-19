// lingyu.js — the page of Lingyu: one window (a navigation, a top bar, Today, After class, Her view, Plan, Words).
//
// The page shows facts from the door's View and fixed labels from strings.js (screens.mjs draws them); it
// never writes a sentence for the student. Every read and write goes through door.js; the chat comes
// from the engine's chat bridge and is NEVER shown: it stays mounted out of sight and does the work, the page's own
// input sends through the bridge and Ling's words come from its streaming callbacks (convo.mjs holds them). What the
// page decides itself is only what the buttons do and when to look again: after its own calls, when Ling's tools
// write, and when a turn ends. It never moves the student to another screen by itself: a dot says what is new.
import '/shared/chat-bridge.js'; // sets window.LinggenUI
import { listSkillSessions, boundTo, pickResumable } from '/shared/api.js';
import * as door from './door.js';
import { renderPane, TABS, LEARN_LANGUAGES, SCENE_CHIPS, FIRST_MEETING_SCENE, FREE_TALK_SCENE, lessonMode } from './screens.mjs';
import { t, has, named, loadLanguage, applyI18n, language, intlLocale } from './strings.js';
import { loadPrefs, savePrefs, CONSENT } from './prefs.js';
import { reviewPhase, createTurnWatch } from './phase.mjs';
import * as convoRules from './convo.mjs';
import * as setupRules from './setup.mjs';
import * as cards from './cards.mjs';
import { createMic } from './mic.js';
import { createLiveTalk, liveOffer } from './live.js';
import { pageAccount } from './page-account.js';

// `?save=<name>` binds the chat (and so every tool it runs) to a scratch data folder, never the student's own.
const scratch = (() => {
  const name = new URLSearchParams(globalThis.location.search).get('save');
  return name && /^[a-z0-9][a-z0-9_-]{0,31}$/.test(name) ? name : null;
})();

// `?model=<id>` asks the chat for one model (the chat bridge's `modelId`); without it the chat uses the
// person's default. Until the app has its own setting, this is how a lesson is put on a chosen model.
const askedModel = (() => {
  const id = new URLSearchParams(globalThis.location.search).get('model');
  return id && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(id) ? id : null;
})();

const REFRESH_MS = 400; // Ling's writers come in bursts: look again once, shortly after
const REVIEW_LIMIT_MS = 120000; // a review still unfinished after this is shown as failed, with Retry
const END_WAIT_MS = 60000; // End waits for the reply in progress, at most this long
const TICK_MS = 20000; // the talk's minutes
const LONG_PRESS_MS = 500;
const QUIET_MS = 60000; // a turn asked and no sign of life from Ling for this long is shown as unanswered, with Retry
const WATCH_MS = 5000;

const prefs = loadPrefs();
const state = {
  view: null, // the door's View, or null before the first one
  tab: TABS.includes(prefs.tab) ? prefs.tab : 'today',
  pick: {
    language: LEARN_LANGUAGES.includes(prefs.language) ? prefs.language : LEARN_LANGUAGES[0],
    scene: SCENE_CHIPS.includes(prefs.scene) ? prefs.scene : SCENE_CHIPS[0],
  },
  phase: 'idle', // idle | starting | ending | reviewing
  setup: setupRules.fresh(), // what the student changed in her suggestion before a lesson (setup.mjs)
  limit: setupRules.limitOf(prefs.maxMinutes), // the live limit of a lesson: the last one a grant named (prefs), else the first-time one
  notice: null, // a code kept after an answer (strings.js `state.<code>`)
  menu: null,
  expanded: [],
  filter: 'all',
  captions: prefs.captions === true, // what is said in a spoken lesson shows as text (folded until the student opens it)
  typing: false, // the typing line of a spoken lesson is open
  round: null, // a round of word cards that is up (cards.mjs), or null
  changeHint: false,
  elapsed: 0,
  sound: null, // mic.js's view: the microphone button and the read-aloud switch
  convo: convoRules.fresh(), // Ling's sentence now, the student's last line, a few earlier ones, a turn that went wrong
  draft: '', // what is typed in the input bar and not yet sent
  dock: false, // the small place to talk with Ling outside a lesson (after class, an objection, a change to the plan)
  seen: undefined, // the finding the student has had on screen: a newer one marks "After class" with a dot
  focusInput: false,
  // A spoken lesson (screens.mjs `live`): whether one can be offered, the student's agreement to the consent text as it stands
  // (prefs.js CONSENT, kept with the other preferences), the consent label, why a spoken start did not begin, and
  // live.js's view of the running talk.
  live: { offer: null, consent: prefs.consent === CONSENT, asking: false, code: null, talk: null, picking: false, mics: [] },
};
// The running spoken talk (live.js): the only owner of its socket, microphone and player. The page tells it start /
// pause / resume / end (and, once its voice is gone, the lines typed after) and draws what it reports.
let liveTalk = null;
let chat = null;
const turns = createTurnWatch(); // which of the chat's turns are the voice's
let streaming = false;
let turnEnded = false; // her turn has ended and no activity has come since: a review still owed is over
let refreshTimer = null;
let reviewTimer = null;
let closing = false;
let lastLife = Date.now(); // the last sign of life from Ling's turn

const pane = document.getElementById('lesson-pane');
const clock = {
  date: iso => new Intl.DateTimeFormat(intlLocale(), { month: 'short', day: 'numeric' }).format(new Date(iso)),
  // Today as the top bar names it, and its ISO weekday (1 Monday .. 7 Sunday) for the week's outlined cell.
  today: () => ({ label: new Intl.DateTimeFormat(intlLocale(), { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()), day: ((new Date().getDay() + 6) % 7) + 1, hour: new Date().getHours() }),
};
const ctx = () => ({ t, has, named, date: clock.date, today: clock.today() });
const codeOf = reply => (reply && reply.refused && reply.refused[0] && reply.refused[0].why) || 'other';

// Drawing replaces the markup: what the student is doing in it (typing, a scrolled list) is put back.
const SCROLLERS = ['.body', '.captions', '.dock-say'];
// The text boxes whose focus and caret survive a redraw: the line to Ling, and the subject of the lesson to come.
const TYPED_INTO = ['.say-input', '.setup-subject-input'];
// The chat is folded at the right edge at every width, in a lesson and out of it, as in 灵境: the student opens it to see Ling's
// typed side at work (its tool calls), and it opens by itself when a question of this page waits there for a yes.
let drawerOpen = false;
let chatAsks = false; // a question of this page waits in the chat (the chat's `asking`): a card, or hers
const waitsForYes = () => chatAsks || Boolean(state.live.talk && state.live.talk.asks);
function render() {
  state.sound = mic.view();
  const chatPane = document.getElementById('chat-pane');
  chatPane.inert = !drawerOpen;
  chatPane.setAttribute('aria-hidden', String(!drawerOpen));
  paintToggle();
  document.getElementById('app').classList.toggle('drawer-open', drawerOpen);
  const active = document.activeElement;
  const typingIn = TYPED_INTO.find(sel => active && active.matches && active.matches(sel)) || null;
  const typing = Boolean(typingIn);
  const caret = typing ? [active.selectionStart, active.selectionEnd] : null;
  const scrolled = SCROLLERS.map(sel => { const el = pane.querySelector(sel); return el ? el.scrollTop : 0; });
  draw(renderPane(state, ctx()));
  SCROLLERS.forEach((sel, i) => { const el = pane.querySelector(sel); if (el) el.scrollTop = scrolled[i]; });
  if (!typing && !state.focusInput) return;
  const input = pane.querySelector(typingIn || '.say-input');
  state.focusInput = false;
  if (!input) return;
  input.focus();
  if (caret) input.setSelectionRange(caret[0], caret[1]);
}

// Put the new markup in. The page is redrawn many times a second while she speaks, so what did not change and would be seen to
// start again stays as it is: the classroom (its picture, the chalk being written), and a word card's coming in.
function draw(html) {
  const fresh = document.createElement('template');
  fresh.innerHTML = html;
  const pictures = root => [...root.querySelectorAll('.picture')].map(p => p.outerHTML).join('');
  const card = pane.querySelector('[data-card]');
  const main = pane.querySelector('.main');
  if (main && pane.querySelector('.room') && pictures(pane) && pictures(pane) === pictures(fresh.content)) {
    const next = fresh.content.querySelector('.main');
    pane.querySelector('.side').replaceWith(fresh.content.querySelector('.side'));
    pane.querySelector('.room-foot').replaceWith(next.querySelector('.room-foot'));
    for (const el of [...main.children]) if (!el.classList.contains('body')) el.remove();
    main.prepend(...[...next.children].filter(el => !el.classList.contains('body')));
    return;
  }
  const nextCard = fresh.content.querySelector('[data-card]');
  if (card && nextCard && card.dataset.card === nextCard.dataset.card) nextCard.classList.add('still');
  pane.replaceChildren(fresh.content);
}

// The drawer's one handle, on its edge (灵境's .chattoggle): ‹ opens it, › shuts it.
function paintToggle() {
  const btn = document.getElementById('chat-toggle');
  const say = t(drawerOpen ? 'chat.close' : 'chat.open');
  btn.textContent = drawerOpen ? '›' : '‹';
  btn.title = say;
  btn.setAttribute('aria-label', say);
  btn.setAttribute('aria-expanded', String(drawerOpen));
}
document.getElementById('chat-toggle').addEventListener('click', () => { drawerOpen = !drawerOpen; render(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && drawerOpen) { drawerOpen = false; render(); document.getElementById('chat-toggle').focus(); } });

// ---- Ling's turns, as the student sees them (convo.mjs) ------------------------------------------------------
function setConvo(next) { state.convo = next; render(); }

// Something is asked of Ling: a line the student typed or said, or a hidden tag. The visible line goes through door.typed
// or door.sayHeard, the tag through door.tell.
function askLine(text, heard) {
  lastLife = Date.now();
  if (liveTalk) liveTalk.typed('student', text); // a spoken talk whose voice is gone goes on typed (live.js keeps the line)
  state.convo = convoRules.begin(state.convo, { line: text, heard: Boolean(heard) });
  render();
  if (heard) door.sayHeard(chat, text); else door.typed(chat, text);
}
function tellLing(name) {
  lastLife = Date.now();
  state.convo = convoRules.begin(state.convo, { tag: name });
  render();
  door.tell(chat, name);
}
// Retry: the same thing again.
function retryTurn() {
  const pending = state.convo.pending;
  state.convo = convoRules.retried(state.convo);
  lastLife = Date.now();
  render();
  if (!pending) return;
  if (pending.line) { if (pending.heard) door.sayHeard(chat, pending.line); else door.typed(chat, pending.line); } else door.tell(chat, pending.tag);
}
// With the chat out of sight there is nothing else to show a turn that never answers (a model that failed, a permission
// that waits): no sign of life for QUIET_MS is the page's own "Ling did not answer".
setInterval(() => {
  if (convoRules.watchable(state.convo) && Date.now() - lastLife > QUIET_MS) setConvo(convoRules.failed(state.convo, 'turn_silent'));
}, WATCH_MS);

// ---- sound (mic.js owns the microphone, the reader of her replies and what the engine says of both) ----------
// A talk is open from Begin until End is accepted: the page clears it the moment End succeeds, so a reply that comes
// before the next look (the after-class review) is not read aloud. A spoken talk has its own microphone (live.js): the
// hold-to-talk control is for a typed one only.
const talkIsOpen = () => Boolean(state.view && state.view.open_talk) && lessonMode(state.view.open_talk) === 'typed';
const mic = createMic({ send: text => askLine(text, true), talkOpen: talkIsOpen, changed: () => render() });
mic.attach();
let askedFor = null; // the talk the engine was last asked about, for hearing and her voice (reads only)

// ---- looking again -----------------------------------------------------------------------------
const minutesSince = iso => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));

async function refresh() {
  const reply = await door.view({ maxMinutes: state.limit });
  if (!reply.ok) {
    if (!state.view) state.notice = codeOf(reply);
    state.phase = reviewPhase({ phase: state.phase, owed: state.view ? state.view.unanalysed.length : 0, turnEnded });
    render();
    return;
  }
  const wasReviewing = state.phase === 'reviewing';
  state.view = reply;
  noteSeen();
  state.elapsed = reply.open_talk ? minutesSince(reply.open_talk.started) : 0;
  const talkId = reply.open_talk ? reply.open_talk.id : null;
  if (talkId !== askedFor) { askedFor = talkId; if (talkId) mic.ask(); }
  state.phase = reviewPhase({ phase: state.phase, owed: reply.unanalysed.length, turnEnded });
  if (wasReviewing && state.phase !== 'reviewing') clearTimeout(reviewTimer); // the page does not move the student: a dot says it is ready
  render();
  await endIfQuiet();
}

// The finding on screen counts as seen; one that arrives while the student is elsewhere is marked by a dot.
function noteSeen() {
  const f = state.view && state.view.last_finding;
  if (state.seen === undefined || state.tab === 'after') state.seen = f ? f.id : null;
}

function refreshSoon() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, REFRESH_MS);
}

// A talk that went quiet is ended by the page (the door believes `abandoned` only when it is true),
// and its review then runs like any other.
async function endIfQuiet() {
  const talk = state.view && state.view.open_talk;
  if (!talk || !talk.idle || closing) return;
  closing = true;
  try {
    const ended = await door.end({ talk: talk.id, abandoned: true });
    if (ended.ok) { state.view.open_talk = null; startReview('afterClass'); }
    else state.notice = codeOf(ended);
  } finally {
    closing = false;
  }
  await refresh();
}

// ---- a review of the talk just ended ----------------------------------------------------------
function startReview(tag) {
  state.phase = 'reviewing';
  state.dock = true; // where she says what she found, and where the student can answer
  turnEnded = false;
  tellLing(tag);
  clearTimeout(reviewTimer);
  reviewTimer = setTimeout(() => { if (state.phase === 'reviewing') { turnEnded = true; refresh(); } }, REVIEW_LIMIT_MS);
}

const waitWhile = (busy, limit) => new Promise(resolve => {
  const until = Date.now() + limit;
  const look = () => (!busy() || Date.now() > until ? resolve() : setTimeout(look, 300));
  look();
});
const quietChat = limit => waitWhile(() => streaming, limit);

// ---- what the buttons do -----------------------------------------------------------------------
// What Begin is given besides the language and the scene: the live limit, and only what the student changed in her
// suggestion (setup.mjs). The one place both kinds of lesson ask; the door's Begin decides the aim and may refuse.
const lessonTerms = () => setupRules.beginTerms(state.setup, setupRules.suggestion(state.view, state.pick.language), state.limit);

// What a talk is held about: the first meeting while it is due, a free talk when the student asked for one, else the scene they picked.
const sceneOf = free => (state.view.stage === 'first_meeting' ? FIRST_MEETING_SCENE : free ? FREE_TALK_SCENE : state.pick.scene);
async function startTalk(free = false) {
  const sessionId = chat.getSessionId();
  state.phase = 'starting';
  state.notice = null;
  render();
  const scene = sceneOf(free);
  const began = await door.begin({ language: state.pick.language, scene, talkSession: sessionId, ...lessonTerms() });
  state.phase = 'idle';
  if (!began.ok) {
    state.notice = codeOf(began);
    await refresh();
    return;
  }
  state.tab = 'today';
  state.dock = false;
  state.setup = setupRules.fresh();
  state.convo = convoRules.fresh();
  await refresh();
  tellLing('start');
}

// Show another chat of the student's (once for each: the talk tells its chat with every look).
let showing = null;
function showChat(id) {
  if (showing === id) return;
  showing = id;
  void chat.setSession(id);
}

// The live limit a grant named (live.js `maxMinutes`): kept for the next look and the next Begin, which are made before any grant.
function noteLimit(minutes) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes === state.limit) return;
  state.limit = minutes;
  savePrefs({ maxMinutes: minutes });
  refreshSoon();
}

// A spoken lesson. Called inside the student's click (the page lets sound start only from a gesture): live.js asks the
// engine, opens the microphone, begins the talk at the door in live mode and connects; the page only draws its view.
async function startLive(free = false) {
  if (liveTalk || !chat) return;
  const scene = sceneOf(free);
  const talk = createLiveTalk({ language: state.pick.language, scene, talkSession: chat.getSessionId(), microphoneId: prefs.liveMic || null, verbatim: state.live.consent, settled: lessonTerms() });
  liveTalk = talk;
  // The microphone's level bar: moved, not redrawn, ten times a second while this talk is the page's.
  const meter = setInterval(() => {
    if (liveTalk !== talk) return clearInterval(meter);
    const bar = document.querySelector('.live-meter i');
    if (bar) bar.style.width = Math.round(Math.min(1, Math.sqrt(talk.level()) * 1.4) * 100) + '%';
  }, 100);
  let lines = 0;
  let part = null;
  talk.subscribe(view => {
    if (liveTalk !== talk) return;
    if (view.asks && !waitsForYes()) drawerOpen = true; // her question is in the chat: the student sees it, and may close it again
    state.live.talk = view;
    turns.spoken(view.voice);
    if (view.session !== chat.getSessionId()) showChat(view.session); // the day has turned: she talks in the new day's chat
    noteLimit(view.maxMinutes);
    if (view.notice === 'time_up' && state.phase !== 'ending') void endTalk(); // the lesson's cap (live.js's clock): the page's own End, so the review starts
    if (view.talk && (!state.view || !state.view.open_talk)) refreshSoon(); // the talk was begun: show the lesson
    if (view.part !== part) { part = view.part; refreshSoon(); } // the talk turned into the lesson, or back
    if (view.lines !== lines) { lines = view.lines; refreshSoon(); } // a line reached the door: the counts move
    render();
  });
  state.phase = 'starting';
  state.notice = null;
  state.live.code = null;
  state.tab = 'today';
  state.dock = false;
  state.convo = convoRules.fresh();
  render();
  const view = await talk.start();
  state.phase = 'idle';
  if (view.state === 'idle') { // no talk was begun: why, and typing as before (what the student settled stays, to try again)
    liveTalk = null;
    state.live.talk = null;
    state.live.code = view.code;
    turns.spoken(false);
  } else state.setup = setupRules.fresh();
  await refresh();
}

function askToTalk(free = false) {
  state.live.free = free;
  if (state.live.consent) return startLive(free);
  state.live.asking = true; // the fixed label first; Agree is the student's own click, so sound may start from it
}

function agreeToTalk() {
  state.live.consent = true;
  state.live.asking = false;
  savePrefs({ consent: CONSENT }); // every line of the label
  return startLive(state.live.free);
}

// The running spoken talk of the open talk, or null (a typed talk, or a spoken one this page did not start).
const runningLive = talk => (liveTalk && state.live.talk && state.live.talk.talk === talk.id ? liveTalk : null);

async function endTalk() {
  const talk = state.view && state.view.open_talk;
  if (!talk) return;
  state.phase = 'ending';
  render();
  await waitWhile(() => mic.busy(), END_WAIT_MS); // a line still being heard is the student's last: it goes in first
  await quietChat(END_WAIT_MS); // never end in the middle of her typed reply
  // A spoken talk is ended by live.js (socket and microphone closed, the lines still being heard written, then End);
  // a typed one, or a spoken one whose page was reloaded, by the door directly.
  const live = runningLive(talk);
  const ended = (live && (await live.end()).ended) || (await door.end({ talk: talk.id }));
  if (live) { liveTalk = null; state.live.talk = null; turns.spoken(false); } // its socket and microphone are closed for good either way
  door.bindSession(chat.getSessionId());
  state.phase = 'idle';
  if (!ended.ok) {
    state.notice = codeOf(ended);
    await refresh();
    return;
  }
  state.view.open_talk = null; // no longer open: the review that follows is not read aloud
  state.tab = 'after';
  startReview('afterClass');
  await refresh();
}

// From a free talk to today's lesson, by the student's button (a voice can also be asked: live.js).
async function toLesson() {
  const talk = state.view && state.view.open_talk;
  if (!talk) return;
  if (runningLive(talk)) return liveTalk.turnTo('lesson');
  const turned = await door.part({ talk: talk.id, to: 'lesson', maxMinutes: state.limit });
  if (!turned.ok) state.notice = codeOf(turned);
  await refresh();
  if (turned.ok) tellLing('start');
}

// The student picks a track of the course: the door keeps it as a fact and the next lesson follows it. What was set up for the old
// track's offer is dropped with it.
async function pickTrack(track) {
  const chosen = await door.track(state.pick.language, track);
  if (!chosen.ok) state.notice = codeOf(chosen);
  else state.setup = setupRules.fresh();
  await refresh();
}

async function agreeTo(planId) {
  const agreed = await door.agree(planId);
  if (!agreed.ok) state.notice = codeOf(agreed);
  else state.tab = 'today';
  await refresh();
}

async function objectTo(findingId, what) {
  state.menu = null;
  const sent = await door.object(findingId, what);
  state.notice = sent.ok ? 'objection' : codeOf(sent);
  if (sent.ok) { state.dock = true; state.focusInput = true; }
  await refresh();
  if (sent.ok) tellLing('objection');
}

// The input bar of the room and of the dock: a typed line goes to Ling as the student's own.
function sayTyped(form) {
  const input = form.querySelector('.say-input');
  const text = input ? input.value.trim() : '';
  if (!text || state.convo.busy || state.phase === 'ending') return;
  // While a voice holds the talk the line is the voice's: she answers it aloud. One it cannot take just now (it is coming back) stays in
  // the box; sent to the chat it would be answered there, in writing, beside the talk.
  const voice = Boolean(liveTalk && state.live.talk && state.live.talk.voice);
  state.focusInput = true;
  if (voice && !liveTalk.typeIn(text)) return;
  state.draft = '';
  if (!voice) askLine(text, false);
}

// The stepper of the step before a lesson: one move of the length, within what setup.mjs allows.
function stepLength(direction) {
  const offer = setupRules.suggestion(state.view, state.pick.language);
  if (offer) state.setup = setupRules.stepped(state.setup, offer, state.limit, direction);
}

// ---- a round of word cards (cards.mjs) -----------------------------------------------------------
// The answers go to the door as they are given; what was answered stands when the round is closed early.
let telling = Promise.resolve();
function tellDoor(send) {
  if (!send) return;
  telling = telling.then(async () => {
    const reply = await door.word(send);
    // `not_due`: the word was answered on another device today. Anything else ends the round, and the page says why.
    if (!reply.ok && codeOf(reply) !== 'not_due') { state.notice = codeOf(reply); state.round = null; render(); }
  });
}
// A card comes up: its word is said when the student has reading aloud on (the speaker button says it any time).
function sayCard() {
  const up = state.round && cards.current(state.round);
  if (up && mic.view().speak.on) void mic.sayNow([up.card.text]);
}
function startCards() {
  state.round = cards.begun(state.view && state.view.round ? state.view.round.cards : [], state.tab);
  mic.ask(); // may the engine read aloud: asked here, since no talk is open
  sayCard();
}
function answerCard(given) {
  const up = state.round && cards.current(state.round);
  if (!up || cards.answered(state.round)) return;
  const { round, send } = cards.answer(state.round, given);
  state.round = round;
  tellDoor(send);
  void mic.sayNow([up.card.text, up.card.sentence || '']);
}
function nextCard() {
  state.round = cards.next(state.round);
  sayCard();
}
function strikeCard() {
  const { round, send } = cards.struck(state.round);
  state.round = round;
  tellDoor(send);
  mic.hush();
  sayCard();
}
async function closeCards() {
  if (state.round) state.tab = state.round.from;
  state.round = null;
  mic.hush();
  await telling;
  await refresh();
}
// 1–4 pick, Enter or Space goes on, Esc closes; a focused button keeps its own keys.
document.addEventListener('keydown', event => {
  if (!state.round || event.metaKey || event.ctrlKey || event.altKey) return;
  const up = cards.current(state.round);
  const onButton = event.target.closest && event.target.closest('button');
  if (event.key === 'Escape') closeCards();
  else if (up && up.card.choices && /^[1-4]$/.test(event.key)) answerCard(up.card.choices[Number(event.key) - 1]);
  else if ((event.key === 'Enter' || event.key === ' ') && !onButton && (!up || cards.answered(state.round))) { if (up) nextCard(); else closeCards(); }
  else return;
  event.preventDefault();
  render();
});

const actions = {
  'cards-start': () => startCards(),
  'cards-pick': el => answerCard(cards.current(state.round).card.choices[Number(el.dataset.n)]),
  'cards-open': () => { state.round = cards.opened(state.round); },
  'cards-knew': () => answerCard(true),
  'cards-forgot': () => answerCard(false),
  'cards-next': () => nextCard(),
  'cards-strike': () => strikeCard(),
  'cards-hear': () => { const up = cards.current(state.round); if (up) void mic.sayNow([up.card.text]); },
  'cards-close': () => { closeCards(); },
  tab: el => { if (state.round) { state.round.from = el.dataset.tab; closeCards(); } state.tab = el.dataset.tab; state.menu = null; savePrefs({ tab: state.tab }); noteSeen(); },
  'pick-language': el => { state.pick.language = el.dataset.value; savePrefs({ language: state.pick.language }); },
  'pick-track': el => pickTrack(el.dataset.value),
  'pick-scene': el => { state.pick.scene = el.dataset.value; savePrefs({ scene: state.pick.scene }); },
  'setup-focus': el => { state.setup = setupRules.picked(state.setup, el.dataset.key, el.dataset.label || ''); },
  'setup-less': () => stepLength(-1),
  'setup-more': () => stepLength(1),
  start: () => { mic.primeIfOn(); return startTalk(); },
  'start-chat': () => { mic.primeIfOn(); return startTalk(true); },
  'live-chat': () => askToTalk(true),
  'to-lesson': () => toLesson(),
  'live-start': () => askToTalk(),
  'live-agree': () => agreeToTalk(),
  'live-decline': () => { state.live.asking = false; },
  captions: () => { state.captions = !state.captions; savePrefs({ captions: state.captions }); },
  typing: () => { state.typing = !state.typing; state.focusInput = state.typing; },
  'live-pause': () => { if (liveTalk) liveTalk.pause(); },
  // The microphone's name opens the list of this browser's microphones; a pick listens with that one from now on,
  // and is kept for the next lesson.
  'live-mic': () => {
    state.live.picking = !state.live.picking;
    if (state.live.picking && liveTalk) void liveTalk.microphones().then(list => { state.live.mics = list; render(); });
  },
  'live-mic-pick': el => {
    state.live.picking = false;
    prefs.liveMic = el.dataset.id;
    savePrefs({ liveMic: el.dataset.id });
    if (liveTalk) void liveTalk.useMicrophone(el.dataset.id);
  },
  'live-resume': () => { if (liveTalk) liveTalk.resume(); },
  'listen-play': () => { if (liveTalk) liveTalk.playRecording(); },
  'listen-stop': () => { if (liveTalk) liveTalk.stopRecording(); },
  'live-again': () => { if (liveTalk) void liveTalk.again(); },
  end: () => endTalk(),
  retry: () => { state.notice = null; startReview('retry'); },
  'retry-turn': () => retryTurn(),
  models: () => chat.openModels(),
  'dock-close': () => { state.dock = false; },
  week: () => { state.dock = true; state.focusInput = true; tellLing('week'); },
  agree: el => agreeTo(el.dataset.id),
  object: el => objectTo(el.dataset.finding, el.dataset.what),
  change: () => { state.changeHint = true; state.dock = true; state.focusInput = true; },
  menu: el => { state.menu = state.menu === el.dataset.id ? null : el.dataset.id; },
  more: el => { const id = el.dataset.id; state.expanded = state.expanded.includes(id) ? state.expanded.filter(x => x !== id) : state.expanded.concat(id); },
  filter: el => { state.filter = el.dataset.value; },
  'mic-start': () => { mic.start(); },
  'mic-recheck': () => { mic.ask(); },
  'mic-settings': () => { void mic.openSettings(); },
  'speak-toggle': () => { mic.toggleSpeak(); },
  dismiss: () => { state.notice = null; },
  reload: () => { state.notice = null; refresh(); },
};

document.addEventListener('click', event => {
  const el = event.target.closest('[data-act]');
  if (!el || !pane.contains(el)) {
    if (state.menu) { state.menu = null; render(); }
    return;
  }
  const action = actions[el.dataset.act];
  if (!action) return;
  if (el.dataset.act !== 'menu') state.menu = null;
  action(el);
  render();
});

pane.addEventListener('submit', event => {
  const form = event.target.closest('[data-form="say"]');
  if (!form) return;
  event.preventDefault();
  sayTyped(form);
});
pane.addEventListener('input', event => {
  if (!event.target.classList) return;
  if (event.target.classList.contains('say-input')) state.draft = event.target.value;
  if (event.target.classList.contains('setup-subject-input')) state.setup = { ...state.setup, subject: event.target.value };
});

// A long press on a weak point opens its menu, as the ⋯ button does.
let pressTimer = null;
pane.addEventListener('pointerdown', event => {
  const item = event.target.closest('.weak');
  const more = item && item.querySelector('[data-act="menu"]');
  if (!more) return;
  pressTimer = setTimeout(() => { state.menu = more.dataset.id; render(); }, LONG_PRESS_MS);
});
for (const type of ['pointerup', 'pointerleave', 'pointercancel']) pane.addEventListener(type, () => clearTimeout(pressTimer));

// ---- the chat ----------------------------------------------------------------------------------
const heard = kind => { if (!turns.begins(kind)) return; door.noteActivity(); streaming = true; turnEnded = false; lastLife = Date.now(); };

async function mountChat() {
  const params = scratch ? { save: scratch } : undefined;
  const sessions = await listSkillSessions('lingyu').catch(() => []);
  const resume = pickResumable(boundTo(sessions, params || {}));
  chat = await window.LinggenUI.mount(document.getElementById('chat-panel'), {
    skillName: 'lingyu',
    agentId: 'ling',
    title: t('ui.docTitle'),
    sessionId: resume || undefined,
    params,
    modelId: askedModel || undefined,
    language: language(),
    onStreamToken: text => { heard('turn_start'); setConvo(convoRules.token(state.convo, text)); },
    onActivity: payload => heard(payload && payload.kind),
    onContentBlock: payload => {
      heard();
      if (payload && door.WRITERS.includes(payload.tool)) refreshSoon();
    },
    onStreamEnd: (text, info) => {
      if (!turns.ends()) return refreshSoon();
      mic.heardReply(text, info);
      if (liveTalk && state.convo.busy === 'speaking') liveTalk.typed('ling', text); // her typed reply, after the voice went
      streaming = false;
      turnEnded = true;
      setConvo(convoRules.ended(state.convo, text));
      refreshSoon();
    },
    // With the chat out of sight these are the only ways to learn that it went wrong: each is a fixed label and Retry.
    onSendFailed: () => setConvo(convoRules.failed(state.convo, 'send_failed')),
    onConnectionChange: status => setConvo(status === 'connected' ? convoRules.reconnected(state.convo) : status === 'disconnected' ? convoRules.failed(state.convo, 'chat_down') : state.convo),
    onSkillEvent: (event, payload) => {
      if (event === 'allowance_spent') setConvo(convoRules.failed(state.convo, 'allowance'));
      // A question waits in the chat, typed turn or spoken: the chat comes into sight with it, for its answer is given there
      // (a card in a closed column holds her turn, and the review after class with it). The student may close it again.
      if (event === 'asking') { const now = Boolean(payload && payload.waiting); if (now && !chatAsks) drawerOpen = true; chatAsks = now; render(); }
    },
  });
}

// ---- start ---------------------------------------------------------------------------------------
async function boot() {
  await pageAccount('lingyu').settled(); // whose browser storage and whose lessons this page shows
  loadLanguage(await door.userLanguage()); // Linggen's own language setting; `?lang=` still wins
  document.title = t('ui.docTitle');
  applyI18n();
  render();
  try {
    await mountChat();
  } catch (e) {
    console.error('[lingyu] chat mount failed', e);
  }
  if (!chat) { state.notice = 'offline'; render(); return; }
  door.bindSession(chat.getSessionId());
  await refresh();
  state.live.offer = await liveOffer(); // a read only: whether "Talk" is offered, or why not
  render();
  // A talk is bound to its own chat session: when it is not the one mounted, go to it.
  const talk = state.view && state.view.open_talk;
  if (talk && talk.chat_session !== chat.getSessionId()) {
    await chat.setSession(talk.chat_session);
    door.bindSession(chat.getSessionId());
  }
}

setInterval(() => {
  if (!state.view || !state.view.open_talk) return;
  state.elapsed = minutesSince(state.view.open_talk.started);
  if (!state.menu) render();
}, TICK_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden && chat) refresh(); });

boot();
