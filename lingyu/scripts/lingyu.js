// lingyu.js — the page of Lingyu: the lesson on the left (Today, After class, Her view, Plan, Words), the
// chat with Ling beside it (stacked below it on a narrow window).
//
// The page shows facts from the door's View and fixed labels from strings.js (screens.mjs draws them); it
// never writes a sentence for the student. Every read and write goes through door.js; the chat comes
// from the engine's chat bridge. What the page decides itself is only what the buttons do and when to look
// again: after its own calls, when Ling's tools write, and when a turn ends.
import '/shared/chat-bridge.js'; // sets window.LinggenUI
import { listSkillSessions, boundTo, pickResumable } from '/shared/api.js';
import * as door from './door.js';
import { renderPane, TABS, LEARN_LANGUAGES, SCENE_CHIPS, FIRST_MEETING_SCENE } from './screens.mjs';
import { t, has, loadLanguage, applyI18n, language, intlLocale } from './strings.js';
import { loadPrefs, savePrefs } from './prefs.js';
import { reviewPhase } from './phase.mjs';
import { createMic } from './mic.js';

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

const prefs = loadPrefs();
const state = {
  view: null, // the door's View, or null before the first one
  tab: TABS.includes(prefs.tab) ? prefs.tab : 'today',
  pick: {
    language: LEARN_LANGUAGES.includes(prefs.language) ? prefs.language : LEARN_LANGUAGES[0],
    scene: SCENE_CHIPS.includes(prefs.scene) ? prefs.scene : SCENE_CHIPS[0],
  },
  phase: 'idle', // idle | starting | ending | reviewing
  notice: null, // a code kept after an answer (strings.js `state.<code>`)
  menu: null,
  expanded: [],
  filter: 'all',
  changeHint: false,
  elapsed: 0,
  sound: null, // mic.js's view: the microphone button and the read-aloud switch
};
let chat = null;
let streaming = false;
let turnEnded = false; // her turn has ended and no activity has come since: a review still owed is over
let refreshTimer = null;
let reviewTimer = null;
let closing = false;

const pane = document.getElementById('lesson-pane');
const clock = { date: iso => new Intl.DateTimeFormat(intlLocale(), { month: 'short', day: 'numeric' }).format(new Date(iso)) };
const ctx = () => ({ t, has, date: clock.date });
const codeOf = reply => (reply && reply.refused && reply.refused[0] && reply.refused[0].why) || 'other';

function render() {
  state.sound = mic.view();
  pane.innerHTML = renderPane(state, ctx());
}

// ---- sound (mic.js owns the microphone, the reader of her replies and what the engine says of both) ----------
// A talk is open from Begin until End is accepted: the page clears it the moment End succeeds, so a reply that comes
// before the next look (the after-class review) is not read aloud.
const talkIsOpen = () => Boolean(state.view && state.view.open_talk);
const mic = createMic({ send: text => door.sayHeard(chat, text), talkOpen: talkIsOpen, changed: () => render() });
mic.attach();
let askedFor = null; // the talk the engine was last asked about, for hearing and her voice (reads only)

// ---- looking again -----------------------------------------------------------------------------
const minutesSince = iso => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));

async function refresh() {
  const reply = await door.view();
  if (!reply.ok) {
    if (!state.view) state.notice = codeOf(reply);
    state.phase = reviewPhase({ phase: state.phase, owed: state.view ? state.view.unanalysed.length : 0, turnEnded });
    render();
    return;
  }
  const wasReviewing = state.phase === 'reviewing';
  state.view = reply;
  state.elapsed = reply.open_talk ? minutesSince(reply.open_talk.started) : 0;
  const talkId = reply.open_talk ? reply.open_talk.id : null;
  if (talkId !== askedFor) { askedFor = talkId; if (talkId) mic.ask(); }
  state.phase = reviewPhase({ phase: state.phase, owed: reply.unanalysed.length, turnEnded });
  if (wasReviewing && state.phase !== 'reviewing') {
    clearTimeout(reviewTimer);
    if (reply.unanalysed.length === 0) state.tab = 'after';
  }
  render();
  await endIfQuiet();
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
  turnEnded = false;
  door.tell(chat, tag);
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
async function startTalk() {
  const sessionId = chat.getSessionId();
  state.phase = 'starting';
  state.notice = null;
  render();
  const scene = state.view.stage === 'first_meeting' ? FIRST_MEETING_SCENE : state.pick.scene;
  const began = await door.begin({ language: state.pick.language, scene, talkSession: sessionId });
  state.phase = 'idle';
  if (!began.ok) {
    state.notice = codeOf(began);
    await refresh();
    return;
  }
  state.tab = 'today';
  await refresh();
  door.tell(chat, 'start');
}

async function endTalk() {
  const talk = state.view && state.view.open_talk;
  if (!talk) return;
  state.phase = 'ending';
  render();
  await waitWhile(() => mic.busy(), END_WAIT_MS); // a line still being heard is the student's last: it goes in first
  await quietChat(END_WAIT_MS); // never end in the middle of her reply
  const ended = await door.end({ talk: talk.id });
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
  await refresh();
  if (sent.ok) door.tell(chat, 'objection');
}

const actions = {
  tab: el => { state.tab = el.dataset.tab; state.menu = null; savePrefs({ tab: state.tab }); },
  'pick-language': el => { state.pick.language = el.dataset.value; savePrefs({ language: state.pick.language }); },
  'pick-scene': el => { state.pick.scene = el.dataset.value; savePrefs({ scene: state.pick.scene }); },
  start: () => { mic.primeIfOn(); return startTalk(); },
  end: () => endTalk(),
  retry: () => { state.notice = null; startReview('retry'); },
  week: () => door.tell(chat, 'week'),
  agree: el => agreeTo(el.dataset.id),
  object: el => objectTo(el.dataset.finding, el.dataset.what),
  change: () => { state.changeHint = true; const frame = document.querySelector('#chat-panel iframe'); if (frame) frame.focus(); },
  menu: el => { state.menu = state.menu === el.dataset.id ? null : el.dataset.id; },
  more: el => { const id = el.dataset.id; state.expanded = state.expanded.includes(id) ? state.expanded.filter(x => x !== id) : state.expanded.concat(id); },
  filter: el => { state.filter = el.dataset.value; },
  'mic-start': () => { mic.start(); },
  'mic-recheck': () => { mic.ask(); },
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
const heard = () => { door.noteActivity(); streaming = true; turnEnded = false; };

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
    onStreamToken: heard,
    onActivity: heard,
    onContentBlock: payload => {
      heard();
      if (payload && door.WRITERS.includes(payload.tool)) refreshSoon();
    },
    onStreamEnd: (text, info) => {
      mic.heardReply(text, info);
      streaming = false;
      turnEnded = true;
      refreshSoon();
    },
  });
}

// ---- start ---------------------------------------------------------------------------------------
async function boot() {
  loadLanguage();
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
