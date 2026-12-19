// A spoken (live) lesson on the page: the lesson screen's second mode. live.js runs the talk; the screen draws its view.
// These tests hold the screen to live.js: every state and failure CODE live.js can report has a label in every language
// the page has; the screen writes no sentence of its own; the mode is chosen in one place; no provider is named.
// (live.js imports the engine's /shared/ files, so node reads its source here; tests/live-flow.mjs runs it in a browser.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PICTURES, pictureFile, isNight } from '../scripts/classroom.mjs';
import { readdirSync } from 'node:fs';
import { renderPane, lessonMode, LESSON_MODES } from '../scripts/screens.mjs';
import { TABLES, has } from '../scripts/strings.js';
import { providerNames, cloudOf, HEARING_CLOUD, GRANT_REFUSALS, TRIAL_LIMITS } from '../scripts/live.mjs';
import { stripComments } from '../core/test/support.mjs';
import { readText, readJson, here } from './support.mjs';

const live = stripComments(readText('../scripts/live.js'));
const listOf = name => JSON.parse(new RegExp('export const ' + name + ' = Object\\.freeze\\((\\[[^\\]]*\\])\\)').exec(live)[1].replace(/'/g, '"'));
const STATES = listOf('STATES');
const CODES = listOf('CODES');

// Every code live.js itself puts in `code` or `notice`: what it becomes, fails a start with, breaks with, throws, notes.
function codesInSource() {
  const found = new Set();
  for (const re of [/failedStart\('([a-z_]+)'\)/g, /goBroken\('([a-z_]+)'\)/g, /new Error\('([a-z_]+)'\)/g, /notice = '([a-z_]+)'/g, /return '([a-z_]+)'/g, /settle\('([a-z_]+)'\)/g, /code: why \|\| '([a-z_]+)'/g, /\? '([a-z_]+)' : '([a-z_]+)'\);/g, /: '([a-z_]+)'\)\)/g, /\.ok \? '([a-z_]+)'/g, /\? '([a-z]+_[a-z_]+)' : '([a-z_]+)';/g, /then: '[a-z]+', code: '([a-z_]+)'/g, /pause\('([a-z_]+)'\)/g, /state === 'paused' \? code : '([a-z_]+)'/g]) {
    for (const m of live.matchAll(re)) for (const c of m.slice(1)) if (c) found.add(c);
  }
  return found;
}

test('LOCK: CODES is every failure code live.js reports (its own, the engine\'s two, and the generic one)', () => {
  const found = codesInSource();
  for (const c of ['no_mic', 'mic_blocked', 'no_connection', 'setup_refused', 'reconnect_failed', 'service_refused', 'no_provider', 'error', 'time_warning', 'time_up']) assert.ok(found.has(c), 'the scan no longer sees ' + c + ': it looks at the wrong thing');
  for (const c of found) assert.ok(CODES.includes(c), 'live.js reports ' + c + ', which CODES does not list');
  for (const c of ['no_key', 'not_owner']) assert.ok(CODES.includes(c), 'the engine\'s ' + c);
  // The grant's own: live.mjs grantOf says which (grant_failed, or one of GRANT_REFUSALS); live.js passes the code on.
  for (const c of ['grant_failed', ...GRANT_REFUSALS, ...Object.values(TRIAL_LIMITS)]) assert.ok(CODES.includes(c), 'live.mjs grantOf answers ' + c + ', which CODES does not list');
});

test('every state and every failure code of live.js has a label in every language the page has', () => {
  assert.deepEqual(STATES, ['idle', 'starting', 'live', 'paused', 'reconnecting', 'broken', 'ending', 'ended']);
  for (const [lang, table] of Object.entries(TABLES)) {
    for (const s of STATES) assert.ok(('live.state.' + s) in table, lang + ': live.state.' + s);
    for (const c of CODES) assert.ok(('live.code.' + c) in table, lang + ': live.code.' + c);
  }
  const labelled = Object.keys(TABLES.en).filter(k => k.startsWith('live.code.')).map(k => k.slice('live.code.'.length));
  assert.deepEqual(labelled.sort(), CODES.slice().sort(), 'a label for a code live.js does not report');
});

// ---- the screen -----------------------------------------------------------------------------------------------
const recorded = readJson('./page-fixtures/recorded-views.json');
const base = JSON.parse(JSON.stringify(recorded.find(r => r.label === 'en: after Agree').view));
const ctx = { t: key => '«' + key + '»', has, named: names => names.en, date: () => '11/22' };
const MODEL = { tab: 'today', notice: null, phase: 'idle', pick: { language: 'en', scene: 'work' }, elapsed: 3, menu: null, expanded: [], filter: 'all', changeHint: false, draft: '', dock: false, seen: undefined };
const TALK = { id: 's-mac-live-1', language: 'en', scene: 'work', started: '2026-11-22T10:00:00.000Z', chat_session: 'chat1', student_lines: 2, idle_minutes: 0, idle: false, gone: false, mode: 'live' };
// The facts she heard are the View's text (page.test.mjs marks them); here the talk's own words are what is looked at.
const viewWith = open => ({ ...base, facts: {}, open_talk: open, unanalysed: [] });
const talkView = more => ({ state: 'live', code: null, notice: null, talk: TALK.id, captions: { ling: '⟦What did you do yesterday?⟧', student: '⟦I take the train.⟧' }, speaking: false, hearing: 'device', lines: 4, waiting: 0, lost: 0, reconnects: 0, ended: null, ...more });
const liveModel = (talk, more = {}) => ({ ...MODEL, view: viewWith(TALK), live: { offer: { ok: true }, consent: true, asking: false, code: null, talk }, ...more });
const residue = html => html.replace(/⟦[\s\S]*?⟧/g, '').replace(/«[^»]*»/g, '').replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/gi, '').replace(/[^\p{L}]/gu, '');

test('NO SENTENCE IN CODE: the spoken lesson, in every state and with every code, shows only labels and the captions', () => {
  let n = 0;
  for (const state of STATES) {
    for (const code of [null, ...CODES, 'a_code_nobody_knows']) {
      for (const extra of [{}, { hearing: 'vendor', lost: 2, notice: 'service_refused' }, { speaking: true }]) {
        const html = renderPane(liveModel(talkView({ state, code, ...extra })), ctx);
        assert.equal(residue(html), '', state + ' / ' + code + ': ' + residue(html).slice(0, 80));
        assert.ok(!html.includes('a_code_nobody_knows'));
        n++;
      }
    }
  }
  assert.ok(n > 300);
});

test('Today offers "Talk" beside Start only when the engine says a voice can be used; else the reason, and Start as before', () => {
  const closed = { ...MODEL, view: viewWith(null) };
  const offered = renderPane({ ...closed, live: { offer: { ok: true }, consent: false, asking: false, code: null, talk: null } }, ctx);
  assert.ok(offered.includes('data-act="live-start"') && !offered.includes('data-act="start"'), 'typing is in the spoken lesson');
  const failed = renderPane({ ...closed, live: { offer: { ok: true }, consent: true, asking: false, code: 'no_connection', talk: null } }, ctx);
  assert.ok(failed.includes('data-act="live-start"') && failed.includes('data-act="start"'), 'a spoken start that did not begin offers the typed lesson');
  for (const code of ['no_key', 'not_owner', 'no_provider']) {
    const html = renderPane({ ...closed, live: { offer: { ok: false, code }, consent: true, asking: false, code: null, talk: null } }, ctx);
    assert.ok(!html.includes('data-act="live-start"') && html.includes('«live.code.' + code + '»') && html.includes('data-act="start"'), code);
  }
  const unknown = renderPane({ ...closed }, ctx);
  assert.ok(!unknown.includes('live-start') && unknown.includes('data-act="start"'), 'before the engine answered: typing only');
  const first = renderPane({ ...MODEL, view: { ...viewWith(null), stage: 'first_meeting' }, live: { offer: { ok: true }, consent: false, asking: false, code: null, talk: null } }, ctx);
  assert.ok(first.includes('data-act="live-start"'), 'the first meeting can be spoken too');
});

// Linggen Cloud's terms (live.js reports them; live.mjs grantOf reads them): the Mac names where to subscribe after a
// no-subscription line and after the trial's two. Nothing says how many lessons are left: no count is kept or shown.
test('a refused start says why in plain words; a missing subscription, or a spent trial, also says where to subscribe (the Mac\'s line, not the phone\'s)', () => {
  const subscribe = ['not_subscribed', 'no_key', 'trial_used', 'trial_lesson_used'];
  for (const code of ['not_subscribed', 'trial_used', 'trial_lesson_used', 'lessons_used', 'daily_cap', 'slow_down', 'no_key']) {
    const view = renderPane({ ...MODEL, view: viewWith(null), live: { offer: { ok: true }, consent: true, asking: false, code, talk: null } }, ctx);
    assert.ok(view.includes('«live.code.' + code + '»'), code);
    assert.equal(view.includes('«live.billing»'), subscribe.includes(code), code + ': the billing line is for a missing subscription or a spent trial only');
    assert.ok(!view.includes('grant_failed') && !view.includes('state.other'), code);
  }
  for (const [lang, table] of Object.entries(TABLES)) assert.ok(!/linggen\.dev/.test(Object.entries(table).filter(([k]) => k.startsWith('live.code.')).map(([, v]) => v).join(' ')), lang + ': the address is in live.billing alone, which only the Mac\'s page shows');
});

// GET /api/live says why no provider is ready: its word, and for a spent trial the limit beside it (the engine's `limit`).
// live.js cannot be loaded here (it imports the engine's shared/ files), so the lock reads its source: the offer's code and
// the grant's code are made by one function, live.mjs refusalCode (its cases are in tests/live.test.mjs).
test('LOCK: the offer and the grant read a refusal word and its limit through refusalCode alone', () => {
  assert.equal((live.match(/refusalCode\(/g) || []).length, 1, 'live.js reads the engine\'s `why` and `limit` in one place, through refusalCode');
  const chooser = /function providerFrom[\s\S]*?\n}\n/.exec(live)[0];
  assert.ok(chooser.includes('refusalCode(refused.why, refused.limit)'), 'the offer pairs a `why` with its own `limit`');
  const mjs = stripComments(readText('../scripts/live.mjs'));
  assert.equal((mjs.match(/\bTRIAL_LIMITS\b/g) || []).length, 4, 'the trial\'s two codes are declared once, mapped by refusalCode, and included in the refusal path');
  assert.ok(!/trial_used|trial_lesson_used/.test(live.replace(/export const CODES[^\n]*/, '')), 'live.js names the trial\'s codes only in CODES');
});

test('Today shows no count of spoken lessons, whatever an old page state still holds', () => {
  const today = left => renderPane({ ...MODEL, view: viewWith(null), live: { offer: { ok: true }, consent: true, asking: false, code: null, talk: null, left } }, ctx);
  for (const left of [null, undefined, 7, 1, 0]) assert.ok(!today(left).includes('live-left') && !today(left).includes('«live.left»'), 'left ' + left);
  for (const [lang, table] of Object.entries(TABLES)) assert.ok(!('live.left' in table), lang + ': no label for a count of lessons');
});

test('the consent label before the first spoken lesson: agree once, or not now', () => {
  const offer = { ok: true, voice: cloudOf('alibaba'), hearing: HEARING_CLOUD };
  const html = renderPane({ ...MODEL, view: viewWith(null), live: { offer, consent: false, asking: true, code: null, talk: null } }, ctx);
  assert.ok(html.includes('«live.consent»') && html.includes('data-act="live-agree"') && html.includes('data-act="live-decline"') && !html.includes('data-act="live-start"'));
  const why = renderPane({ ...MODEL, view: viewWith(null), live: { offer: { ok: true }, consent: true, asking: false, code: 'mic_blocked', talk: null } }, ctx);
  assert.ok(why.includes('«live.code.mic_blocked»') && why.includes('data-act="live-start"'), 'a start that began no talk says why, and Talk stays');
  const off = renderPane({ ...MODEL, view: viewWith(null), live: { offer: { ok: true }, consent: true, asking: false, code: 'mic_off_in_system', talk: null } }, ctx);
  assert.ok(off.includes('«live.code.mic_off_in_system»') && off.includes('data-act="mic-settings"') && off.includes('data-act="live-start"'), 'macOS has the microphone off: says so, offers System Settings, and Talk stays');
  assert.ok(!why.includes('mic-settings'), 'a page refusal offers no System Settings');
});

test('a spoken lesson: the live mark and the microphone always, the orb speaking or listening; the captions and the typing folded until they are opened', () => {
  const html = renderPane(liveModel(talkView()), ctx);
  assert.ok(html.includes('data-mode="live"') && html.includes('«live.state.live»') && html.includes('class="live-meter"') && !html.includes('«live.mic.on»'));
  assert.ok(html.includes('class="orb listening"') && renderPane(liveModel(talkView({ speaking: true })), ctx).includes('class="orb speaking"'));
  assert.ok(!html.includes('What did you do yesterday?') && !html.includes('class="captions"'), 'a lesson is listened to');
  const open = renderPane({ ...liveModel(talkView()), captions: true, typing: true }, ctx);
  assert.ok(open.includes('<p class="say" aria-live="polite">⟦What did you do yesterday?⟧</p>') && open.includes('⟦I take the train.⟧'));
  assert.ok(open.includes('class="inbar typing" data-form="say"') && open.includes('say-input'));
  assert.ok(!renderPane({ ...liveModel(talkView({ state: 'paused' })), typing: true }, ctx).includes('say-input'), 'nothing is typed into a pause');
  assert.ok(html.includes('data-act="live-pause"') && html.includes('data-act="end"'));
  assert.ok(!html.includes('say-input') && !html.includes('data-hold="mic"') && !html.includes('speak-toggle'), 'no typing, no hold-to-talk, no read-aloud while the voice runs');
  const paused = renderPane(liveModel(talkView({ state: 'paused' })), ctx);
  assert.ok(paused.includes('data-act="live-resume"') && paused.includes('«live.mic.paused»') && paused.includes('«live.state.paused»'));
  assert.ok(renderPane(liveModel(talkView({ state: 'reconnecting' })), ctx).includes('«live.state.reconnecting»'));
});

// The voice service's model is DATA from the engine's grant (live.js `view().model`): the page names no model, it shows
// the string it was given, small, one item, only while a talk is on.
test('the live bar shows the model the engine named, as given, once; nothing when none is given', () => {
  for (const name of ['gemini-3.8-live', 'qwen-audio-3.1-realtime-flash', 'some <odd> "model" & id']) {
    const html = renderPane(liveModel(talkView({ model: name })), ctx);
    const escaped = name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    assert.equal((html.match(/class="live-model"/g) || []).length, 1, 'one item');
    assert.ok(html.includes('<span class="live-model" title="' + escaped + '">' + escaped + '</span>'), 'the string as given, escaped: ' + name);
    const at = html.indexOf('class="live-model"');
    assert.ok(at > html.indexOf('inbar live-bar') && at < html.indexOf('data-act="live-pause"'), 'it is in the live bar, before Pause');
  }
  for (const state of ['live', 'paused', 'reconnecting']) assert.ok(renderPane(liveModel(talkView({ state, model: 'm-1' })), ctx).includes('>m-1</span>'), state);
  for (const model of [undefined, null, '', 7]) assert.ok(!renderPane(liveModel(talkView({ model })), ctx).includes('live-model'), 'no model, nothing shown: ' + String(model));
  assert.ok(!renderPane(liveModel(null), ctx).includes('live-model'), 'a talk this page does not hold shows none');
  assert.ok(!renderPane({ ...MODEL, view: viewWith(null), live: { offer: { ok: true }, consent: true, asking: false, code: null, talk: null } }, ctx).includes('live-model'), 'before a talk: none');
});

test('the model on the live bar is quiet and never wraps: small, muted, one line cut with an ellipsis, and it gives way first', () => {
  const css = readText('../scripts/lingyu.css');
  const rule = /\.live-model \{([^}]*)\}/.exec(css);
  assert.ok(rule, 'a .live-model rule');
  assert.match(rule[1], /white-space:\s*nowrap/);
  assert.match(rule[1], /text-overflow:\s*ellipsis/);
  assert.match(rule[1], /overflow:\s*hidden/);
  assert.match(rule[1], /color:\s*var\(--dim\)/);
  assert.match(rule[1], /font-size:\s*1[01]px/);
  assert.match(rule[1], /flex:\s*0\s+\d{3,}\s+auto/, 'it shrinks much faster than the rest of the bar');
});

test('the classroom: the picture of the hour in both shapes, the unit on the board until she writes, then her chalk, newest last', () => {
  const course = { next: { band: 'B2', number: 2, total: 12, unit: { id: 'b2-02', can_do: 'I can.', point: { name: 'Second <conditional>' } } } };
  const unitTalk = { ...TALK, aim: { unit: 'b2-02', focus: [], minutes: 10 } };
  const model = board => { const m = liveModel(talkView({ board })); return { ...m, view: { ...m.view, course, open_talk: { ...m.view.open_talk, ...unitTalk } } }; };
  const empty = renderPane(model([]), ctx);
  assert.equal((empty.match(/class="chalk-head"><b>«setup\.unit»<\/b><span>Second &lt;conditional&gt;<\/span>/g) || []).length, 2);
  assert.ok(empty.includes('in-room') && empty.includes('classroom-wide-day.webp') && empty.includes('classroom-tall-day.webp'));
  assert.ok(renderPane(model([]), { ...ctx, today: { ...ctx.today, hour: 21 } }).includes('classroom-tall-night.webp'));
  const html = renderPane(model([{ kind: 'pattern', text: 'If + past' }, { kind: 'correction', text: 'I enjoy cooking', wrong: 'I enjoy <to> cook' }]), ctx);
  assert.ok(html.includes('<li class="pattern"><span>If + past</span></li><li class="correction"><s>I enjoy &lt;to&gt; cook</s><span>I enjoy cooking</span></li>'));
  for (const shape of Object.keys(PICTURES)) for (const night of [true, false]) assert.ok(existsSync(here('../scripts/' + pictureFile(shape, night))), shape);
  assert.deepEqual([6, 7, 17, 18].map(isNight), [true, false, false, true]);
});

test('a free talk: offered beside the lesson to a student with one, its own heading and end, and the way to the lesson while there is one', () => {
  const lv = { offer: { ok: true }, consent: true, asking: false, code: null, talk: null };
  const withOffer = { ...viewWith(null), offer: { language: 'en', focus: [], minutes: 10, homework: [] } };
  assert.ok(renderPane({ ...MODEL, view: withOffer, live: lv }, ctx).includes('data-act="live-chat"'));
  assert.ok(renderPane({ ...MODEL, view: withOffer, live: { ...lv, offer: { ok: false, code: 'no_key' } } }, ctx).includes('data-act="start-chat"'));
  assert.ok(!renderPane({ ...MODEL, view: { ...withOffer, offer: null }, live: lv }, ctx).includes('-chat"'), 'not before she knows them');
  const free = lesson => { const m = liveModel(talkView({ board: [], turns: true })); return { ...m, view: { ...m.view, free_talk: { lesson }, open_talk: { ...m.view.open_talk, free: true, scene: 'free_talk' } } }; };
  const open = renderPane(free('open'), ctx);
  assert.ok(open.includes('<div class="chalk-head"><b>«scene.free_talk»</b></div>') && open.includes('data-act="to-lesson"') && open.includes('«free.end»') && !open.includes('«talk.end»'));
  assert.ok(!renderPane(free('taken'), ctx).includes('to-lesson'));
  const turned = free('open');
  delete turned.view.open_talk.free;
  delete turned.view.free_talk;
  const lesson = renderPane(turned, ctx);
  const cannot = free('open');
  cannot.live.talk.turns = false;
  assert.ok(!renderPane(cannot, ctx).includes('to-lesson'), 'a voice service that cannot be given other words: the lesson is begun from Today');
  turned.live.talk.onTo = { band: 'B2', number: 3, total: 12, point: 'The next point' };
  assert.ok(renderPane(turned, ctx).includes('<span>The next point</span>'), 'she went on to the next unit: the board is headed by it');
  delete turned.live.talk.onTo;
  assert.ok(lesson.includes('«kind.lesson»') && !lesson.includes('«scene.free_talk»'), 'turned into the lesson, it is called one');
});

test('the voice gone: its label, the microphone off, and typing offered beside End; the quiet lines say what the record lacks', () => {
  const html = renderPane(liveModel(talkView({ state: 'broken', code: 'reconnect_failed' })), ctx);
  assert.ok(html.includes('«live.code.reconnect_failed»') && html.includes('say-input') && html.includes('data-act="end"') && !html.includes('data-act="live-pause"'));
  const notes = renderPane(liveModel(talkView({ hearing: 'vendor', lost: 1 })), ctx);
  assert.ok(notes.includes('«live.vendor»') && notes.includes('«live.lost»'));
  assert.ok(!renderPane(liveModel(talkView()), ctx).includes('«live.vendor»'), 'a Mac that hears says nothing of it');
});

test('paused by something else: why, and the one tap; her question waits: the line says where; the voice gone: a button asks for it again, but not when the talk is another page\'s', () => {
  for (const code of ['stopped_in_chat', 'sound_here', 'was_away', 'talk_busy']) {
    const html = renderPane(liveModel(talkView({ state: 'paused', code })), ctx);
    assert.ok(html.includes('«live.code.' + code + '»') && html.includes('data-act="live-resume"'), code);
  }
  const own = renderPane(liveModel(talkView({ state: 'paused' })), ctx);
  assert.ok(!own.includes('live.code.') && own.includes('data-act="live-resume"'), 'the student\'s own pause needs no reason');
  assert.ok(renderPane(liveModel(talkView({ asks: true })), ctx).includes('«live.asks»'));
  assert.ok(!renderPane(liveModel(talkView({})), ctx).includes('live.asks'));
  // She is busy and silent (live.js busyNow): the orb breathes, and a call of hers that runs has its quiet line; nothing when she is not.
  const working = renderPane(liveModel(talkView({ busy: 'working' })), ctx);
  assert.ok(working.includes('class="orb thinking"') && working.includes('role="status">«live.busy»'), 'a call runs');
  const thinking = renderPane(liveModel(talkView({ busy: 'thinking' })), ctx);
  assert.ok(thinking.includes('class="orb thinking"') && !thinking.includes('live.busy'), 'her reply is awaited: the orb alone');
  const idle = renderPane(liveModel(talkView({ busy: null })), ctx);
  assert.ok(idle.includes('class="orb listening"') && !idle.includes('live.busy'));
  for (const code of ['talk_failed', 'engine_away', 'reconnect_failed', 'engine_old']) {
    const html = renderPane(liveModel(talkView({ state: 'broken', code })), ctx);
    assert.ok(html.includes('«live.code.' + code + '»') && html.includes('data-act="live-again"'), code);
  }
  const elsewhere = renderPane(liveModel(talkView({ state: 'broken', code: 'opened_elsewhere' })), ctx);
  assert.ok(elsewhere.includes('«live.code.opened_elsewhere»') && !elsewhere.includes('live-again'));
});

test('the chat opens by itself while her question waits there; what the chat tells of a voice\'s turn is no reply', async () => {
  const { createTurnWatch } = await import('../scripts/phase.mjs');
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.ok(/if \(view\.asks && !waitsForYes\(\)\) drawerOpen = true;/.test(page), 'it opens by itself, once for a question');
  assert.ok(/if \(voice && !liveTalk\.typeIn\(text\)\) return;/.test(page) && /if \(!voice\) askLine\(text, false\);/.test(page), 'a line typed while a voice holds the talk is the voice\'s, never the chat\'s');
  const turns = createTurnWatch();
  assert.ok(turns.begins('turn_start') && turns.ends(), 'a typed turn');
  turns.spoken(true);
  assert.ok(!turns.begins('turn_start') && !turns.begins('tool'));
  turns.spoken(false);
  assert.ok(!turns.ends(), 'the end of the voice\'s turn, told after it was let go');
  assert.ok(turns.begins('turn_start') && turns.ends(), 'and the next one is typed');
  turns.spoken(true);
  turns.spoken(false); // an engine that restarted tells no end
  assert.ok(!turns.begins('tool') && turns.begins('turn_start') && turns.ends());
});

test('a spoken talk this page did not start (a reload): a fixed label and End, nothing else', () => {
  const html = renderPane(liveModel(null), ctx);
  assert.ok(html.includes('«live.orphan»') && html.includes('data-act="end"') && !html.includes('say-input') && !html.includes('live-pause'));
  assert.ok(renderPane(liveModel(talkView({ talk: 's-another-talk' })), ctx).includes('«live.orphan»'), 'live.js\'s view of another talk is not this one');
});

test('a typed lesson is drawn exactly as before: same screen, typed mode', () => {
  const typed = { ...TALK, mode: undefined };
  const html = renderPane({ ...MODEL, view: viewWith(typed), live: { offer: { ok: true }, consent: true, asking: false, code: null, talk: null } }, ctx);
  assert.ok(html.includes('data-mode="typed"') && html.includes('say-input') && !html.includes('live-'));
});

// ---- the locks --------------------------------------------------------------------------------------------------
test('ONE MODE CHOICE: lessonMode alone reads a talk\'s mode; lingyu.js and screens.mjs ask it', () => {
  assert.deepEqual(LESSON_MODES, ['typed', 'live']);
  assert.equal(lessonMode(null), 'typed');
  assert.equal(lessonMode({ mode: 'live' }), 'live');
  assert.equal(lessonMode({}), 'typed');
  for (const file of ['screens.mjs', 'lingyu.js']) {
    const code = stripComments(readText('../scripts/' + file));
    const reads = code.match(/\.mode\b/g) || [];
    assert.equal(reads.length, file === 'screens.mjs' ? 1 : 0, file + ' reads a talk\'s mode outside lessonMode');
  }
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.ok(/lessonMode\(/.test(page), 'lingyu.js asks lessonMode');
});

test('ONE OWNER: the socket, the microphone and the player of a spoken talk are live.js\'s; the page only tells it what to do', () => {
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.ok(!/WebSocket|getUserMedia|AudioContext|\/api\/live/.test(page), 'lingyu.js reaches past live.js');
  const used = [...new Set([...page.matchAll(/(?:liveTalk|live|talk)\.(start|pause|resume|end|typed|subscribe|view)\(/g)].map(m => m[1]))].sort();
  assert.deepEqual(used, ['end', 'pause', 'resume', 'start', 'subscribe', 'typed']);
  assert.equal((page.match(/createLiveTalk\(/g) || []).length, 1, 'one place makes a spoken talk');
  const screens = stripComments(readText('../scripts/screens.mjs'));
  assert.ok(!/live\.js|createLiveTalk/.test(screens), 'screens.mjs draws a view, it runs nothing');
});

test('NO PROVIDER on the page: no provider\'s name in any page file but live.mjs, the one that knows the wire', () => {
  const files = readdirSync(here('../scripts/')).filter(f => /\.(js|mjs|html|css)$/.test(f) && f !== 'live.mjs');
  assert.ok(files.includes('strings.js') && files.includes('screens.mjs') && files.includes('lingyu.js'));
  for (const file of files) {
    const text = readText('../scripts/' + file);
    for (const name of providerNames()) assert.ok(!new RegExp('\\b' + name + '\\b', 'i').test(text), file + ' names ' + name);
    // live.js reads the engine's grant (its address) and nothing of it besides; tests/live.test.mjs holds that.
    if (file !== 'live.js') assert.ok(!/gemini|qwen|dashscope|ws_url|\bgrant\.|access_token|api_key/i.test(stripComments(text)), file + ' names a provider\'s model or a grant field');
  }
});

// D11: a student's sound goes to Linggen Cloud to be written down only after they agreed to the consent line, and the
// source a line then carries is the core's one word.
test('VERBATIM: only the page\'s agreement turns it on, all lines of the label are shown, and the source word is the core\'s', async () => {
  const { LINE_SOURCES } = await import('../core/index.mjs');
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.ok(/createLiveTalk\(\{[^}]*verbatim: state\.live\.consent, settled: lessonTerms\(\) \}/.test(page), 'the talk is made with the agreement and what the student settled, nothing else');
  assert.ok(/consent: prefs\.consent === CONSENT/.test(page) && /savePrefs\(\{ consent: CONSENT \}\)/.test(page), 'an agreement to another text is asked again');
  assert.ok(!/liveConsent|hearConsent/.test(page), 'the agreements of before do not count');
  const live = stripComments(readText('../scripts/live.js'));
  assert.ok(new RegExp("const VERBATIM = '" + LINE_SOURCES.cloud_verbatim + "';").test(live), 'live.js says the core\'s source word');
  assert.equal((live.match(/verbatim: true/g) || []).length, 1, 'one request asks for the exact record');
  assert.ok(/let verbatimOn = verbatim;/.test(live) && !/verbatimOn = true/.test(live), 'nothing but the agreement turns it on');
  for (const [lang, table] of Object.entries(TABLES)) assert.ok(table['live.consent'] && table['live.consent.about'] && table['live.consent.knows'] && table['live.consent.verbatim'] && table['live.consent.kept'], lang + ' has all lines of the consent label');
  assert.equal(TABLES.en['live.consent.verbatim'], 'Each turn can go via Linggen Cloud to {hearing} to be written down exactly.');
  assert.equal(TABLES.en['live.consent.kept'], 'Your chat keeps the words. Linggen keeps no copy of your voice.');
  assert.equal(TABLES['zh-Hans']['live.consent.verbatim'], '每一轮说话的声音可能经 Linggen Cloud 发给 {hearing}，原样记下你说的话。');
  assert.equal(TABLES['zh-Hans']['live.consent.kept'], '说过的话留在你的聊天里。Linggen 不保留声音。');
  // What the engine gives the voice and what her tools find go there too: the label says so, and a number that rises asks everybody again.
  for (const word of ['looks up', 'memories', 'health', 'spending']) assert.ok(TABLES.en['live.consent.about'].includes(word), word);
  for (const word of ['查到', '记忆', '健康', '花费']) assert.ok(TABLES['zh-Hans']['live.consent.about'].includes(word), word);
  assert.ok(TABLES.en['live.consent.knows'].includes("today's chat") && TABLES['zh-Hans']['live.consent.knows'].includes('今天的聊天'));
  assert.match(readText('../scripts/prefs.js'), /export const CONSENT = 2;/);
  const screens = stripComments(readText('../scripts/screens.mjs'));
  assert.ok(screens.includes("K.L('live.consent', who) + '</p><p>' + K.L('live.consent.about') + '</p><p>' + K.L('live.consent.knows') + '</p><p>' + K.L('live.consent.verbatim', who) + '</p><p>' + K.L('live.consent.kept')"), 'the label shows all its lines before the first spoken lesson');
});

// WHO GETS THE SOUND, as the label tells it (2026-11-30: the Mac page said "an online service"). Each fact below is the
// code's: the voice goes from the page straight to the service the engine chose (live.js openSocket(grant.wsUrl); the
// engine lists only Linggen Cloud's provider, Qwen, to pages: live.rs `offered_to_pages`); each turn's clip goes engine ->
// linggen.dev /api/hear -> Qwen (stt.rs verbatim_answer, cloud_voice.rs hear, cloudHear.ts); the lesson's words for the
// voice (who she is, the student's facts, level, plan, quoted mistakes) are the instruction the page sends the service
// (live.mjs instructionFor). The name is the owner's (2026-11-30): "Qwen Cloud (Singapore)", never the company, never 通义.
test('CONSENT NAMES WHO GETS THE SOUND: the service in use, in each language, slotted from the offer; the written record names Qwen Cloud (Singapore)', () => {
  for (const name of providerNames()) {
    const cloud = cloudOf(name);
    assert.ok(cloud.en && cloud.zh, name + ' is named in both languages');
    assert.ok(!/alibaba|阿里|通义|tongyi/i.test(cloud.en + cloud.zh), name + ' is named by its own service, never the company behind it');
  }
  assert.deepEqual(cloudOf('alibaba'), { en: 'Qwen Cloud (Singapore)', zh: 'Qwen Cloud（新加坡）' });
  assert.deepEqual(HEARING_CLOUD, cloudOf('alibaba'), 'the site writes each turn down with Qwen: the same name');
  for (const [lang, table] of Object.entries(TABLES)) {
    assert.ok(table['live.consent'].includes('{provider}') && table['live.consent.verbatim'].includes('{hearing}'), lang + ': the names are slots, filled from the offer');
    assert.ok(table['live.consent.about'] && !/online service|在线服务|alibaba|阿里|通义/i.test(table['live.consent'] + table['live.consent.about'] + table['live.consent.verbatim']), lang);
  }
  // The offer carries the names of the provider the engine chose (live.js liveOffer): the chooser is asked once, in providerFrom.
  assert.ok(/chosen\.provider \? \{ ok: true, voice: cloudOf\(chosen\.provider\), hearing: HEARING_CLOUD \}/.test(live), 'the offer names the chosen provider');
});

test('the consent label is shown with the name of the chosen service and of the written record, in the page\'s language', async () => {
  const { setLanguage, t, named } = await import('../scripts/strings.js');
  const offer = { ok: true, voice: cloudOf('alibaba'), hearing: HEARING_CLOUD };
  const model = { ...MODEL, view: viewWith(null), live: { offer, consent: false, asking: true, code: null, talk: null } };
  try {
    for (const [tag, qwen] of [['en', 'Qwen Cloud (Singapore)'], ['zh-Hans', 'Qwen Cloud（新加坡）']]) {
      setLanguage(tag);
      const html = renderPane(model, { ...ctx, t, named });
      assert.equal(html.split(qwen).length - 1 >= 2, true, tag + ': the voice service and the written record both name ' + qwen);
      assert.ok(!html.includes('{provider}') && !html.includes('{hearing}'), tag + ': no slot left empty');
    }
    // A service the engine chose that is not Qwen is named as itself: the label never says Qwen for a Gemini lesson.
    setLanguage('en');
    const other = renderPane({ ...model, live: { ...model.live, offer: { ...offer, voice: cloudOf('google') } } }, { ...ctx, t, named });
    assert.ok(other.includes('Google Gemini') && other.includes('Qwen Cloud (Singapore)'), 'the voice names its own service; the written record still names Qwen');
  } finally {
    setLanguage('en');
  }
});

// The lesson's settled length (what Begin answered, not the offer the page saw) is what arms the wrap-up; the live limit the
// grant names goes back to the page, which keeps it for the next look and Begin.
test('LOCK: the wrap-up is armed from the aim Begin settled, the grant\'s limit is reported to the page, and what the student settled goes to Begin as given', () => {
  assert.ok(/agreedMinutes = begun\.talk\.aim \? begun\.talk\.aim\.minutes : null/.test(live), 'the settled minutes, from Begin\'s own reply');
  assert.ok(/wrapUpAfterMs\(agreedMinutes, terms\.maxMinutes\)/.test(live));
  // A moment that falls in a pause or a reconnect is owed and paid when the talk is live again, once (the phone's live_talk.dart does the same).
  assert.ok(/wrapOwed = true; if \(state === 'live'\) payWrapUp\(\)/.test(live) && /if \(next === 'live'\) payWrapUp\(\)/.test(live) && /if \(!wrapOwed \|\| !socket\) return;\s+wrapOwed = false;/.test(live), 'the wrap-up is owed, then paid once');
  assert.ok(/maxMinutes: terms\.maxMinutes \}/.test(live), 'view() carries the newest grant\'s limit');
  assert.ok(/door\.begin\(\{ \.\.\.settled, language, scene, talkSession, mode: 'live' \}\)/.test(live));
  assert.equal((live.match(/door\.begin\(/g) || []).length, 1);
});

// The listening step (live.js view().listening): while the recording plays its title and its credit are shown, always, with Stop; Play
// only when the browser would not start it alone.
test('a recording that plays shows its title and its VOA credit, with Stop; Play only when the browser refused to start it', () => {
  const listening = { title: 'Lesson 11: The Big Snow', credit: 'Audio: Voice of America, Lesson 11: The Big Snow. Public domain.', blocked: false };
  const html = renderPane(liveModel(talkView({ state: 'paused', code: 'listening', listening })), ctx);
  assert.ok(html.includes('listen-card') && html.includes(listening.title) && html.includes(listening.credit), 'the credit is shown');
  assert.ok(html.includes('data-act="listen-stop"') && !html.includes('data-act="listen-play"'));
  const blocked = renderPane(liveModel(talkView({ state: 'paused', code: 'listening', listening: { ...listening, blocked: true } })), ctx);
  assert.ok(blocked.includes('data-act="listen-play"'));
  assert.ok(!renderPane(liveModel(talkView({})), ctx).includes('listen-card'), 'no recording, no card');
});
