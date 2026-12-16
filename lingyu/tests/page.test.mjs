// The page (design F item 5 and the page's locks). No browser and no engine: screens.mjs is pure, so every
// screen is rendered here from the recorded Views of a real first lesson (page-fixtures/) and from one
// synthetic View that holds what a lesson seldom does at once (an open talk, a proposal, an objection, a
// free-key weak point, a word due, text with markup).
//
//   NO SENTENCE IN CODE   every string of a View is wrapped in markers; every label comes out of `t` as
//                         «key». What is left once both are taken out must hold no letter: the page wrote
//                         nothing of its own, and no code (a stage, a key, a refusal) reached the screen.
//   ONE DOOR              every fetch and every hidden tag the page sends is in door.js.
//   TAGS                  the tags door.js sends are the table in SKILL.md's body.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { readText, readJson, here, FIRST_MEETING } from './support.mjs';
import { renderPane, TABS, LEARN_LANGUAGES, SCENE_CHIPS, FIRST_MEETING_SCENE, FACT_KEYS, navList, HOMEWORK_OPEN, IMPROVE_SHOWN } from '../scripts/screens.mjs';
import { TABLES, has, t as realT, setLanguage } from '../scripts/strings.js';
import { TAGS, WRITERS, begin as doorBegin, view as doorView } from '../scripts/door.js';
import * as setupRules from '../scripts/setup.mjs';
import { reviewPhase, createTurnWatch } from '../scripts/phase.mjs';
import { weaknessKinds, natureOf, scales, AIM_RESULTS, HOMEWORK_STATES, OTHER_KEY, defaultPlan } from '../core/index.mjs';
import { stripComments } from '../core/test/support.mjs';
import { teachingView, plainView, emptyView, offeredView, OFFER_LIMIT } from './page-fixtures/teaching.mjs';

const recorded = readJson('./page-fixtures/recorded-views.json');
const scenes = readJson('../scripts/scenes.json').scenes;
const clone = x => JSON.parse(JSON.stringify(x));

// ---- the views ---------------------------------------------------------------------------------
// The recorded views were taken before the door added the finding's language and each weak point's
// nature; add them the way the door does.
function currentShape(view) {
  const v = clone(view);
  if (v.last_finding) {
    v.last_finding.language = Object.keys(v.level)[0];
    v.last_finding.weaknesses = v.last_finding.weaknesses.map(w => ({ ...w, nature: natureOf(v.last_finding.language, w.key) }));
  }
  return v;
}
const lessonView = currentShape(recorded.find(r => r.label === 'en: after Agree').view);

function fullView() {
  const v = clone(lessonView);
  v.proposal = { ...clone(v.plan), id: 'plan-proposed-1', minutes_per_day: 15 };
  v.proposal.week = v.proposal.week.map(d => ({ ...d, items: d.items.map(i => ({ ...i, minutes: Math.min(i.minutes, 15) })) }));
  v.open_objection = { finding: v.last_finding.id, session: v.last_finding.session, what: 'weakness:short_answers' };
  v.weaknesses.push({
    language: 'en', key: 'other', label: 'A free label the model wrote', nature: 'mistake', count: 2,
    quotes: [{ session: 'x', line: 1, text: 'one <b>bold</b> & "quoted"', better: 'two' }, { session: 'x', line: 2, text: 'three', better: 'four' }],
    first_seen: '2026-11-20T10:00:00.000Z', last_seen: '2026-11-21T10:00:00.000Z', trend: { last: 1, before: 2, direction: 'down' },
  });
  v.words[0].due = true;
  v.today.words_due = [v.words[0]];
  v.open_talk = { id: 's-x-1', language: 'en', scene: 'work', started: '2026-11-22T10:00:00.000Z', chat_session: 'chat1', student_lines: 4, idle_minutes: 2, idle: false, gone: false };
  v.unanalysed = ['s-other-1'];
  v.level.en.confidence = 'lowered';
  v.level.zh = { low: 'HSK 2', high: 'HSK 3', calibrating: false, confidence: 'normal', findings: 3 };
  v.last_finding.say = 'First paragraph <img src=x onerror=alert(1)>.\n\nSecond paragraph.';
  return v;
}
const afterAgree = recorded.find(r => r.label === 'en: after Agree').view;
const taught = () => teachingView(currentShape(afterAgree));
const views = [...recorded.map(r => ({ label: r.label, view: currentShape(r.view) })), { label: 'full', view: fullView() },
  { label: 'taught: aim, homework in three states, words', view: taught() }, { label: 'plain: a save with none of the teacher\'s fields', view: plainView(currentShape(afterAgree)) },
  { label: 'empty: begun, nothing yet', view: emptyView(currentShape(afterAgree)) },
  { label: 'offered: the door\'s offer for the next lesson', view: offeredView(currentShape(afterAgree)) }];

// ---- marking -----------------------------------------------------------------------------------
// A field that is a CODE (a stage, a key, an id, a time): the page may use it but never print it. Every
// other string of a View is text the student reads, and is wrapped.
const CODE_FIELDS = new Set(['id', 'kind', 'key', 'nature', 'stage', 'direction', 'language', 'scene', 'confidence', 'session', 'chat_session', 'finding', 'plan',
  'what', 'code', 'at', 'device', 'started', 'last', 'first_seen', 'last_seen', 'week_start', 'from_session', 'focus', 'missing_facts', 'unanalysed',
  'state', 'result', 'date', 'given_on', 'criterion', 'level', 'track']); // the teaching facts: a state and a result are closed sets (labels), a date is formatted by the clock
const wrap = text => String(text).split('\n').map(line => (line ? '⟦' + line + '⟧' : '')).join('\n');
function mark(value, field) {
  if (typeof value === 'string') return CODE_FIELDS.has(field) ? value : wrap(value);
  if (Array.isArray(value)) return value.map(x => mark(x, CODE_FIELDS.has(field) ? field : field));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mark(v, k)]));
  return value;
}
const ctx = { t: key => '«' + key + '»', has, date: () => '11/22' };
const MODEL = { tab: 'today', notice: null, phase: 'idle', pick: { language: 'en', scene: 'work' }, elapsed: 7, menu: null, expanded: [], filter: 'all', changeHint: false, draft: '', dock: false, seen: undefined };
// What the talk with Ling can hold (convo.mjs's value): Ling's sentence and the student's line are text the chat gave, so they are marked.
const talkOf = (say, you) => mark({ say, you, earlier: [{ who: 'you', text: 'an earlier line' }, { who: 'ling', text: 'her earlier line' }], busy: null, error: null, pending: null });

// What the screen says on its own: markers, labels, tags and entities taken out, only letters left.
const residue = html => html.replace(/⟦[\s\S]*?⟧/g, '').replace(/«[^»]*»/g, '').replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/gi, '').replace(/[^\p{L}]/gu, '');

test('the scan sees what it should: unmarked text is found, marked text and labels are not', () => {
  assert.equal(residue('<p class="x">⟦said⟧ «tab.today» <b>hello</b></p>'), 'hello');
  assert.equal(residue('<button data-id="⟦abc⟧" aria-label="«menu.open»">⋯</button> – 3 · 4 &middot;'), '');
});

const variants = [
  {},
  { phase: 'starting' }, { phase: 'ending' }, { phase: 'reviewing' },
  { notice: 'too_short' }, { notice: 'objection' }, { notice: 'a_code_nobody_knows' },
  { menu: 'en:short_answers' }, { menu: 'words' }, { expanded: ['en:past_tense_dropped', 'en:short_answers'], filter: 'due', changeHint: true },
];

test('NO SENTENCE IN CODE: every screen of every view, in every state, holds only View text and labels', () => {
  let rendered = 0;
  for (const { label, view } of views) {
    for (const tab of TABS) {
      for (const variant of variants) {
        const html = renderPane({ ...MODEL, tab, view: mark(view), ...variant }, ctx);
        assert.equal(residue(html), '', `${label} / ${tab} / ${JSON.stringify(variant)}: text the page wrote itself: ${residue(html).slice(0, 80)}`);
        rendered++;
      }
    }
  }
  assert.ok(rendered > 500);
  assert.equal(residue(renderPane({ ...MODEL, view: null, notice: null }, ctx)), '', 'before the first View');
  assert.equal(residue(renderPane({ ...MODEL, view: null, notice: 'offline' }, ctx)), '', 'when the door cannot be reached');
});

test('a refusal code never reaches the screen, even one the page has no label for', () => {
  const html = renderPane({ ...MODEL, view: mark(lessonView), notice: 'a_code_nobody_knows' }, ctx);
  assert.ok(!html.includes('a_code_nobody_knows'));
  assert.ok(html.includes('«state.other»'), 'an unknown code shows the generic label');
  const failedLoad = renderPane({ ...MODEL, view: null, notice: 'a_code_nobody_knows' }, ctx);
  assert.ok(!failedLoad.includes('a_code_nobody_knows') && failedLoad.includes('«state.other»'));
});

test('a View string is shown escaped, whatever it holds', () => {
  const view = fullView();
  for (const tab of TABS) {
    const html = renderPane({ ...MODEL, tab, view, expanded: ['en:other'] }, { ...ctx, t: realT });
    assert.ok(!/<img\b/.test(html) && !/<b>bold<\/b>/.test(html), tab + ' let markup of a View string through');
  }
  const says = renderPane({ ...MODEL, tab: 'after', view }, { ...ctx, t: realT });
  assert.ok(says.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

// ---- what each screen shows ----------------------------------------------------------------------
const show = (tab, view = fullView(), more = {}) => renderPane({ ...MODEL, tab, view: mark(view), ...more }, ctx);

test('a habit is shown as a habit, with a fuller way to say it; a mistake with the better form; tips apart', () => {
  const html = show('view');
  const habit = html.split('<li class="weak ').slice(1).filter(s => s.startsWith('is-habit'));
  const mistakes = html.split('<li class="weak ').slice(1).filter(s => s.startsWith('is-mistake'));
  assert.ok(habit.length && mistakes.length);
  for (const h of habit) { assert.ok(h.includes('«quote.better.habit»') && !h.includes('«quote.better.mistake»') && h.includes('«nature.note.habit»')); }
  for (const m of mistakes) { assert.ok(m.includes('«quote.better.mistake»') && !m.includes('«quote.better.habit»')); }
  assert.ok(/class="card tips"[\s\S]*«quote\.better\.tip»/.test(html), 'tips are their own card');
  assert.ok(!/class="weaklist"[\s\S]*«quote\.better\.tip»[\s\S]*<\/ol>/.test(html), 'a tip is not among the weak points');
  const after = show('after');
  assert.ok(after.includes('class="card tips"') && after.includes('is-habit'), 'the card keeps them apart too');
});

test('Her view: level, calibrating, the student\'s own sentences, and "I think that is wrong" for a part she may doubt', () => {
  const html = show('view');
  for (const label of ['«judge.level»', '«judge.about»', '«judge.calibrating»', '«judge.lowered»', '«judge.doubted»', '«judge.strengths»', '«says.title»']) assert.ok(html.includes(label), label);
  assert.ok(html.includes('data-act="object"') && html.includes('data-what="level"'));
  assert.ok(!html.includes('data-what="weakness:'), 'a weak point\'s menu is closed until it is opened');
  assert.ok(show('view', fullView(), { menu: 'en:short_answers' }).includes('data-what="weakness:short_answers"'));
  assert.ok(html.includes('⟦I come here two years ago for the job.⟧'), 'a quote is shown as the student said it');
  assert.ok(html.includes('data-act="menu"'), 'the weak points have a ⋯ menu');
  // A weak point that is not in the latest finding cannot be objected to (the door would refuse the target).
  const other = clone(fullView());
  other.last_finding.weaknesses = other.last_finding.weaknesses.filter(w => w.key !== 'short_answers');
  assert.ok(!renderPane({ ...MODEL, tab: 'view', view: mark(other), menu: 'en:short_answers' }, ctx).includes('data-what="weakness:short_answers"'));
  assert.equal(show('view', { ...clone(lessonView), level: {}, weaknesses: [], tips: [], last_finding: null }).includes('«judge.none»'), true);
});

test('the plan: a proposal has Agree and Change; one in force has Change only, and none while a change is proposed; neither says how many days were missed', () => {
  const html = show('plan');
  assert.ok(html.includes('data-act="agree" data-id="plan-proposed-1"'));
  assert.equal((html.match(/data-act="change"/g) || []).length, 1);
  assert.equal((html.match(/data-act="agree"/g) || []).length, 1);
  const alone = show('plan', { ...clone(lessonView) });
  assert.ok(!alone.includes('data-act="agree"') && alone.includes('data-act="change"'));
  assert.ok(show('plan', { ...clone(lessonView), plan: null, proposal: null }).includes('«plan.none»'));
  assert.ok(show('plan', fullView(), { changeHint: true }).includes('«plan.changeHint»'));
  for (const d of [1, 2, 3, 4, 5, 6, 7]) assert.ok(html.includes('«day.' + d + '»'));
});

test('the first meeting: Ling says hello and one button starts; in the lesson, what she heard on the blackboard as chips, a question she has not asked an empty chip', () => {
  const before = currentShape(recorded.find(r => r.label === 'en: before Begin').view);
  const html = show('today', before);
  assert.ok(html.includes('«first.hello»') && html.includes('«first.start»') && html.includes('data-act="start"') && html.includes('class="orb"'));
  const during = clone(before);
  during.facts = { job: 'Software developer', goal: 'Meetings' };
  during.missing_facts = FIRST_MEETING.facts.filter(f => f.ask && !(f.key in during.facts)).map(f => f.key);
  during.open_talk = fullView().open_talk;
  const talking = show('today', during);
  assert.ok(talking.includes('«heard.title»'));
  assert.equal((talking.match(/class="fact empty"/g) || []).length, 2 * during.missing_facts.length, 'on the blackboard of each shape of the picture');
  assert.ok(talking.includes('⟦Software developer⟧') && talking.includes('class="room"') && talking.includes('data-act="end"') && !talking.includes('data-act="start"'));
});

test('Today, the states and Retry: the talk strip, reviewing, a review that did not finish', () => {
  const idle = { ...clone(lessonView), unanalysed: [] };
  const today = show('today', idle);
  assert.ok(today.includes('«today.progress»') && today.includes('data-act="start"') && today.includes('data-act="week"') && !today.includes('data-act="retry"'));
  const failed = show('today', { ...idle, unanalysed: ['s-1'] });
  assert.ok(failed.includes('«state.review_failed»') && failed.includes('data-act="retry"'));
  const reviewing = show('after', { ...idle, unanalysed: ['s-1'] }, { phase: 'reviewing' });
  assert.ok(reviewing.includes('class="card skeleton"') && reviewing.includes('«state.reviewing»') && !reviewing.includes('data-act="retry"'));
  assert.ok(show('today', fullView(), { phase: 'ending' }).includes('«talk.ending»'));
});

test('Today on a rest day: one fixed label, no meter and no "0 of 20 min"', () => {
  const rest = clone(lessonView);
  rest.today = { ...rest.today, items: [], rest_day: true, minutes_done: 0 };
  const html = show('today', { ...rest, unanalysed: [] });
  assert.ok(html.includes('«today.rest»'));
  assert.ok(!html.includes('«today.progress»') && !html.includes('class="meter"'));
  const working = clone(lessonView);
  working.today = { ...working.today, rest_day: false };
  assert.ok(show('today', { ...working, unanalysed: [] }).includes('«today.progress»'));
});

test('Words: the sentence each word was heard in, due ones first, a filter', () => {
  const html = show('words');
  assert.ok(html.includes('⟦Yes, YouTube, tech talks. I watch with subtitles.⟧'));
  assert.ok(html.indexOf('class="word due"') < html.indexOf('class="word"'), 'due words come first');
  assert.ok(show('words', fullView(), { filter: 'due' }).split('<li class="word').length === 2);
  assert.ok(show('words', { ...clone(lessonView), words: [] }).includes('«words.none»'));
});

test('After class: three things at most, each with the student\'s sentence and the better one; her paragraph; new words', () => {
  const html = show('after', { ...fullView(), unanalysed: [] });
  assert.ok((html.match(/<li class="item /g) || []).length <= 3 && html.includes('class="num"'));
  for (const label of ['«says.title»', '«after.words»', '«after.words.added»', '«quote.said»']) assert.ok(html.includes(label), label);
  assert.ok(html.includes('First paragraph'));
  assert.ok(show('after', { ...clone(lessonView), last_finding: null, unanalysed: [] }).includes('«after.none»'));
});

test('After class: a lesson with only tips and words (a spoken one) has no empty "Remember these" card', () => {
  const view = { ...clone(lessonView), unanalysed: [] };
  view.last_finding.weaknesses = [];
  view.last_finding.tips = [{ session: 'x', line: 1, text: 'a tip', better: 'a better tip' }];
  const html = show('after', view);
  assert.ok(!html.includes('three-list') && !html.includes('«after.title»'), 'no card for nothing');
  assert.ok(html.includes('class="card tips"') && html.includes('«after.words»'), 'the tips and the words still show');
  assert.ok(show('after', { ...fullView(), unanalysed: [] }).includes('three-list'), 'with weak points the card is there');
});

test('The Starting and Ending banners float over the window (they never push the room down), and the talk button keeps the primary text colour', () => {
  for (const phase of ['starting', 'ending']) assert.ok(show('today', fullView(), { phase }).includes('class="banner busy float"'), phase);
  const css = readFileSync(new URL('../scripts/lingyu.css', import.meta.url), 'utf8');
  assert.ok(/\.banner\.float\s*\{[^}]*position:\s*absolute/.test(css));
  assert.ok(!/\.btn\.talk\s*\{[^}]*(?<![-\w])color:/.test(css), 'a bare .btn.talk colour would again beat .btn.primary');
});

test('After class shows the reported counts in every language, and nothing when absent', () => {
  const view = { ...clone(lessonView), unanalysed: [] };
  for (const language of Object.keys(TABLES)) {
    setLanguage(language);
    assert.ok(TABLES[language]['after.usage']);
    view.last_finding.usage_display = { replies: 78, input: 216000, output: 4460 };
    const html = renderPane({ ...MODEL, tab: 'after', view }, { ...ctx, t: realT });
    assert.ok(html.includes('78') && html.includes('216,000') && html.includes('4,460'));
    view.last_finding.usage_display = null;
    assert.ok(!renderPane({ ...MODEL, tab: 'after', view }, { ...ctx, t: realT }).includes('216,000'));
  }
  setLanguage('en');
});

test('a plan item\'s kind and a weak point name are labels in the page\'s language', () => {
  const html = renderPane({ ...MODEL, tab: 'view', view: fullView() }, { ...ctx, t: realT });
  assert.ok(html.includes('The same simple word again and again') || html.includes('Answers too short'));
  setLanguage('zh-Hans');
  const zh = renderPane({ ...MODEL, tab: 'view', view: fullView() }, { ...ctx, t: realT });
  setLanguage('en');
  assert.ok(zh.includes('回答太短，撑不起对话'));
  assert.ok(zh.includes('A free label the model wrote'), 'the free key shows the label the model wrote');
});

// ---- the labels ---------------------------------------------------------------------------------
test('strings: every declared weak-point key has a label in both languages', () => {
  for (const [language, kinds] of Object.entries(weaknessKinds)) {
    for (const { key } of kinds) for (const table of Object.values(TABLES)) assert.ok(`weakness.${language}.${key}` in table, `weakness.${language}.${key}`);
  }
  const names = Object.keys(TABLES.en).filter(k => k.startsWith('weakness.'));
  const declared = Object.entries(weaknessKinds).flatMap(([language, kinds]) => kinds.map(k => `weakness.${language}.${k.key}`));
  assert.deepEqual(names.sort(), declared.sort(), 'a label with no declared key');
});

test('strings: the closed sets the page names are all labelled', () => {
  const natures = new Set(Object.entries(weaknessKinds).flatMap(([language, kinds]) => kinds.map(k => natureOf(language, k.key))));
  assert.deepEqual([...natures].sort(), ['habit', 'mistake']);
  const need = [
    ...TABS.map(x => 'tab.' + x), ...LEARN_LANGUAGES.map(x => 'lang.' + x), ...scenes.map(s => 'scene.' + s.id),
    ...[1, 2, 3, 4, 5, 6, 7].map(d => 'day.' + d), ...FACT_KEYS.map(x => 'fact.' + x),
    ...[...natures].flatMap(n => ['nature.' + n, 'nature.note.' + n, 'quote.better.' + n]), 'quote.better.tip',
    ...['down', 'up', 'same'].map(x => 'trend.' + x), ...['talk', 'focus', 'words'].map(x => 'kind.' + x),
  ];
  for (const key of need) for (const [name, table] of Object.entries(TABLES)) assert.ok(key in table, `${name}: ${key}`);
});

test('strings: a key the code spells out exists, and a prefix it joins is complete', () => {
  const found = new Set();
  const prefixes = new Set();
  for (const file of ['screens.mjs', 'lingyu.js']) {
    const code = stripComments(readText('../scripts/' + file));
    for (const m of code.matchAll(/'([a-z]+(?:\.[a-z_0-9]+)*\.?)'/g)) {
      if (m[1].endsWith('.')) prefixes.add(m[1]);
      else if (/^(tab|today|start|first|heard|talk|after|judge|weak|object|plan|words|state|quote|quotes|says|tips|menu|unit|count|ui|nature|trend|aim|homework)\./.test(m[1])) found.add(m[1]);
    }
  }
  for (const key of found) assert.ok(key in TABLES.en, 'missing: ' + key);
  for (const p of prefixes) assert.ok(Object.keys(TABLES.en).some(k => k.startsWith(p)), 'no label under ' + p);
  assert.ok(found.size > 40);
});

test('strings: the labels of the scenes are the scenes.json labels, and the page offers exactly the chip scenes', () => {
  assert.deepEqual(SCENE_CHIPS.slice().sort(), scenes.filter(s => s.chip).map(s => s.id).sort());
  assert.ok(scenes.some(s => s.id === FIRST_MEETING_SCENE && !s.chip));
  for (const s of scenes) {
    assert.equal(TABLES.en['scene.' + s.id], s.label.en, s.id);
    assert.equal(TABLES['zh-Hans']['scene.' + s.id], s.label.zh, s.id);
  }
  assert.deepEqual(LEARN_LANGUAGES.slice().sort(), Object.keys(scales).sort());
  assert.deepEqual(FACT_KEYS.slice(), FIRST_MEETING.facts.map(f => f.key), 'the facts she keeps, in the order the page shows them');
});

test('strings: every refusal code the door can give has a label, or is one the page cannot reach', () => {
  const codes = new Set();
  for (const file of ['apply.mjs', 'lesson.mjs', 'door.mjs']) {
    const code = stripComments(readText('../scripts/' + file));
    for (const m of code.matchAll(/refused\(\s*'[^']*',\s*'([a-z_]+)'/g)) codes.add(m[1]);
    for (const m of code.matchAll(/why:\s*'([a-z_]+)'/g)) codes.add(m[1]);
    for (const m of code.matchAll(/\bcode:\s*'([a-z_]+)'/g)) codes.add(m[1]);
    for (const m of code.matchAll(/stop\(\s*'[^']*',\s*'([a-z_]+)'/g)) codes.add(m[1]);
  }
  for (const c of ['offline', 'no_runtime']) codes.add(c); // door.js's own, and run-js.sh's
  // Codes only a caller other than the page's buttons can cause (a wrong tool call, a stale id): the generic label.
  // (the codes of Ling's own verbs, Fact to Plan, come back to her with a `next` line instead; the page never sees them)
  const GENERIC = ['bad_for', 'bad_save', 'error', 'unknown_verb', 'page_only', 'missing', 'unknown_language', 'unknown_scene', 'unknown_track', 'unknown_plan', 'already_agreed', 'not_the_proposal', 'unknown_finding', 'unknown_target', 'talk_live',
    'unknown_fact_key', 'too_long', 'unknown_part', 'say_too_long', 'reply_too_large', 'bad_position', 'unknown_session', 'analyse_first', 'tries_spent', 'not_json', 'plan_bad_shape',
    // Heard and Begin's mode, End's usage: only a fault in the page's own live code can cause these
    'unknown_mode', 'talk_typed', 'unknown_who', 'unknown_source', 'line_too_long', 'bad_usage',
    // Word: a card's answer the page itself makes; `not_due` it skips in silence
    'unknown_word', 'unknown_answer', 'not_due',
    // Part, and a free talk begun too soon: the page offers neither where the door would refuse it
    'too_soon', 'unknown_part_of_talk', 'already_so', 'lesson_taken'];
  assert.ok(codes.has('too_short') && codes.has('busy') && codes.size > 15, 'the scan found the codes');
  for (const c of codes) assert.ok(has('state.' + c) || GENERIC.includes(c), c + ' has neither a label nor a place in the generic list');
  for (const c of GENERIC) assert.ok(!has('state.' + c), c + ' has a label, so it is not generic');
});

// A homework item not done, or an aim not reached, is a fact the page states; a streak, a count of days against the
// student, a hurry and a countdown are not (the teacher pushes in her own words, never the page's).
test('no streak, no countdown, no hurry anywhere in the words', () => {
  const bad = /streak|in a row|behind|hurry|countdown|打卡|连续|倒计时|赶紧/i;
  for (const [name, table] of Object.entries(TABLES)) for (const [key, value] of Object.entries(table)) {
    const text = typeof value === 'string' ? value : typeof value === 'object' ? Object.values(value).join(' ') : '';
    assert.ok(!bad.test(text), `${name} ${key}: ${text}`);
  }
});

// ---- the locks ----------------------------------------------------------------------------------
const scriptFiles = () => readdirSync(here('../scripts/')).filter(f => /\.(js|mjs|html)$/.test(f));

test('ONE DOOR: the page fetches only in door.js, sends hidden tags only there, and the tool names are the page tools of SKILL.md', () => {
  for (const file of scriptFiles()) {
    const code = stripComments(readText('../scripts/' + file));
    // door.js fetches the tools. mic.js hands the page's own `fetch` to the two shared files that speak to the engine
    // (hold-to-talk, speak-aloud) and calls it itself with nothing: the one call is the forwarding below, and tests/skill.test.mjs
    // holds every route name out of the page.
    // live.js, the live talk, asks the engine its three live addresses itself (tests/skill.test.mjs names them).
    // page-account.js asks only whether the data folder is still the one the page was opened for.
    assert.equal(/\bfetch\s*\(/.test(code), ['door.js', 'mic.js', 'live.js', 'page-account.js'].includes(file), file + ' and fetch');
    if (file === 'mic.js') assert.deepEqual(code.match(/\bfetch\s*\([^)]*\)/g), ['fetch(url, init)'], 'mic.js forwards the control\'s own request and builds none');
    if (file === 'live.js') assert.ok(!/\/api\/skills\//.test(code), 'live.js reaches the door only through door.js');
    assert.equal(/\bsendHidden\b/.test(code), file === 'door.js', file + ' and sendHidden');
    // mic.js names `send` only as the hook it is given (`send(text)`), never `chat.send`.
    assert.ok(!/\bchat\.send\s*\(/.test(code) || file === 'door.js', file + ' sends a visible line for the student');
    assert.ok(!/(?<![.\w])send\s*\(/.test(code.replace(/\bsetTimeout\(send/g, '')) || ['door.js', 'mic.js'].includes(file), file + ' sends a visible line for the student');
  }
  const md = readText('../SKILL.md');
  const declared = [...md.matchAll(/- name: (\w+)\n(?:(?!\n  - name:)[\s\S])*?/g)].map(m => m[1]);
  const pageOnly = declared.filter(name => new RegExp('- name: ' + name + '\\n(?:(?!\\n  - name:)[\\s\\S])*?page_only: true').test(md));
  const run = [...readText('../scripts/door.js').matchAll(/run\('(\w+)'/g)].map(m => m[1]);
  // Lines and Take are the page door's for ANOTHER device (the phone asks them through the engine's tool route);
  // this page never syncs, so it has no button for them.
  const forOtherDevices = ['Lines', 'Take'];
  assert.deepEqual([...new Set(run)].sort(), pageOnly.filter(n => !forOtherDevices.includes(n)).sort(), 'door.js runs exactly the page_only tools, but the two for other devices');
  const own = declared.filter(n => !pageOnly.includes(n));
  for (const w of WRITERS) assert.ok(own.includes(w), w + ' is one of Ling\'s own tools');
});

test('the page code calls only what door.js exports, and nothing builds a student sentence', () => {
  const code = stripComments(readText('../scripts/lingyu.js'));
  const names = [...readText('../scripts/door.js').matchAll(/export (?:async )?(?:function|const) (\w+)/g)].map(m => m[1]);
  for (const m of code.matchAll(/(?<!\/)\bdoor\.(\w+)/g)) assert.ok(names.includes(m[1]), 'door.' + m[1] + ' does not exist');
  // live.js hands a live talk's lines over with door.heard, begins and ends the talk through the door, and asks the
  // door for the instruction again when a dropped line gave no handle (door.resume, from one place); nothing else.
  const live = stripComments(readText('../scripts/live.js'));
  assert.deepEqual([...new Set([...live.matchAll(/(?<!\/)\bdoor\.(\w+)/g)].map(m => m[1]))].sort(), ['begin', 'end', 'heard', 'part', 'resume']);
  assert.equal((live.match(/\bdoor\.part\(/g) || []).length, 1, 'the talk turns into something else in one place');
  assert.equal((live.match(/\bdoor\.resume\(/g) || []).length, 1, 'Resume is called from one place');
  const back = /async function comeBack\(to\) \{([\s\S]*?)\n  \}/.exec(live);
  assert.ok(back && /if \(!handle\) \{[\s\S]*?await writing;[\s\S]*?oneTry\(\)/.test(back[1]), 'the one way back: with no handle, every line said so far is at the door first');
  assert.ok(/async function oneTry\(\) \{\s*if \(!handle\) \{\s*const resumed = await door\.resume\(\{ talk \}\);/.test(live), 'then Resume');
  assert.ok(!/\bchat\b|sendHidden|tell\(/.test(live), 'live.js reaches no chat: a live talk\'s lines never go through one');
  assert.ok(names.includes('view') && names.includes('begin') && names.includes('end') && names.includes('agree') && names.includes('object'));
  assert.ok(!/chat\.(send|sendHidden|addMessage)\s*\(/.test(code), 'lingyu.js talks to the chat only through door.tell and door.sayHeard');
  // The only visible lines the page sends are the student's own, typed in its input bar or SPOKEN (marked heard), in door.js.
  const door = stripComments(readText('../scripts/door.js'));
  assert.deepEqual(door.match(/chat\.send\([^)]*\)/g), ['chat.send(text, { heard: true })', 'chat.send(text)'], 'a spoken line and a typed one, both the student\'s own words');
});

test('TAGS: the hidden tags the page sends are the table in SKILL.md\'s body, and each one is wired to a button or a step', () => {
  const body = readText('../SKILL.md').split(/\n---\n/).slice(1).join('\n---\n');
  const rows = body.split('\n').filter(l => /^\| \[[a-z-]+\] \|/.test(l)).map(l => /^\| (\[[a-z-]+\])/.exec(l)[1]);
  assert.deepEqual(Object.values(TAGS).sort(), rows.sort());
  const code = stripComments(readText('../scripts/lingyu.js'));
  const used = new Set([...code.matchAll(/(?:startReview|tellLing)\('(\w+)'/g)].map(m => m[1]));
  assert.deepEqual([...used].sort(), Object.keys(TAGS).sort(), 'every tag is sent from somewhere, and only the ones that exist');
  // tellLing is the one place a tag is told (it also keeps the talk's state); a retry tells the tag it already told.
  assert.deepEqual([...code.matchAll(/door\.tell\(chat, ([\w.]+)\)/g)].map(m => m[1]).sort(), ['name', 'pending.tag'], 'door.tell is called in tellLing and in retryTurn only');
});

test('UI prefs: one key, in prefs.js, and the page reads only what its own lists allow', () => {
  const prefs = stripComments(readText('../scripts/prefs.js'));
  assert.deepEqual([...prefs.matchAll(/'([^']+)'/g)].map(m => m[1]).filter(s => s.includes(':')), ['lingyu:ui']);
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.ok(/TABS\.includes\(prefs\.tab\)/.test(page) && /LEARN_LANGUAGES\.includes\(prefs\.language\)/.test(page) && /SCENE_CHIPS\.includes\(prefs\.scene\)/.test(page));
});

test('screens.mjs is pure: no DOM, no fetch, no storage, and it imports only equally pure files', () => {
  const impure = /\b(document|window|localStorage|fetch|location|navigator|Date\.now|Math\.random)\b/;
  const code = stripComments(readText('../scripts/screens.mjs'));
  assert.ok(!impure.test(code));
  assert.deepEqual([...code.matchAll(/^\s*import\b[^;]*from '([^']+)'/gm)].map(m => m[1]), ['./setup.mjs', './cards.mjs', './classroom.mjs']);
  for (const file of ['setup.mjs', 'cards.mjs', 'classroom.mjs']) {
    const pure = stripComments(readText('../scripts/' + file));
    assert.ok(!impure.test(pure) && !/^\s*import\b/m.test(pure), file + ': no DOM, no storage, no import');
  }
});

test('the navigation: the plan carries a dot while a proposal waits, the words the number due, After class a dot for a finding not yet seen', () => {
  const html = navList({ ...MODEL, view: fullView() }, ctx);
  assert.ok(/data-tab="plan"[^>]*><span>«tab.plan»<\/span><b class="dot"/.test(html) && /data-tab="words"[^>]*><span>«tab.words»<\/span><i class="count">1<\/i>/.test(html));
  assert.ok(!/class="dot"/.test(navList({ ...MODEL, view: lessonView }, ctx)));
  // a finding the student has not had on screen: the dot is on After class, and the page itself never moves them there
  const unseen = navList({ ...MODEL, view: lessonView, seen: 'an-older-finding' }, ctx);
  assert.ok(/data-tab="after"[^>]*><span>«tab.after»<\/span><b class="dot"/.test(unseen));
  assert.ok(!/data-tab="after"[^>]*><span>«tab.after»<\/span><b class="dot"/.test(navList({ ...MODEL, view: lessonView, seen: lessonView.last_finding.id }, ctx)));
  assert.ok(!/data-tab="after"[^>]*><span>«tab.after»<\/span><b class="dot"/.test(navList({ ...MODEL, view: lessonView }, ctx)), 'no earlier look, no dot: the first View is not news');
});


// ---- sound: the microphone button and the read-aloud switch ------------------------------------------
// Every state of the button, with the engine's own sentence in `reason` / `note.text` (marked like View text: shown, never
// written by the page) and the codes of the control's fixed lines in `note.code` (mapped to labels, never shown).
const SOUNDS = [
  ...['checking', 'ready', 'listening', 'hearing'].map(kind => ({ mic: { kind, reason: null, note: null } })),
  { mic: { kind: 'ready', reason: null, note: { code: 'nothing' } } },
  { mic: { kind: 'ready', reason: null, note: { code: 'allowed' } } },
  { mic: { kind: 'ready', reason: null, note: { code: 'system' } } },
  { mic: { kind: 'ready', reason: null, note: { text: 'Hearing stopped for a moment. Try again.' } } },
  ...['ask', 'working', 'turnon', 'never'].map(kind => ({ mic: { kind, reason: 'The hearing model (1.6 GB) is not on this Mac yet.', note: null } })),
  { mic: { kind: 'again', reason: 'Couldn\'t reach her. Try again.', note: null } },
].flatMap(mic => [
  { ...mic, speak: { on: false, speaking: false, cannot: false, failed: false, reason: null, plain: false } },
  { ...mic, speak: { on: true, speaking: true, cannot: false, failed: false, reason: null, plain: true } },
  { ...mic, speak: { on: false, speaking: false, cannot: true, failed: false, reason: 'This Mac has no voice to read with.', plain: false } },
  { ...mic, speak: { on: false, speaking: false, cannot: false, failed: true, reason: null, plain: false } },
]);

test('NO SENTENCE IN CODE: the microphone button and the switch, in every state, show only labels and the engine\'s own words', () => {
  let rendered = 0;
  for (const { view } of views.filter(v => v.label === 'full' || v.view.stage === 'first_meeting')) {
    for (const sound of SOUNDS) {
      for (const tab of ['today']) {
        const html = renderPane({ ...MODEL, tab, view: mark(view), sound: mark(sound) }, ctx);
        assert.equal(residue(html), '', JSON.stringify(sound.mic) + ': ' + residue(html).slice(0, 80));
        rendered++;
      }
    }
  }
  assert.ok(rendered >= SOUNDS.length);
});

test('the microphone button is there only while a talk is open, and records only when ready', () => {
  const open = fullView();
  const closed = { ...clone(lessonView), open_talk: null };
  const ready = { mic: { kind: 'ready', reason: null, note: null }, speak: SOUNDS[0].speak };
  assert.ok(renderPane({ ...MODEL, view: mark(open), sound: ready }, ctx).includes('data-hold="mic"'));
  assert.ok(!renderPane({ ...MODEL, view: mark(closed), sound: ready }, ctx).includes('data-hold="mic"'), 'no talk, no microphone');
  for (const sound of SOUNDS.filter(s => s.mic.kind === 'ask' || s.mic.kind === 'never' || s.mic.kind === 'working' || s.mic.kind === 'turnon' || s.mic.kind === 'again')) {
    assert.ok(!renderPane({ ...MODEL, view: mark(open), sound }, ctx).includes('data-hold="mic"'), sound.mic.kind + ' shows a button that records');
  }
  const ask = renderPane({ ...MODEL, view: mark(open), sound: mark(SOUNDS.find(s => s.mic.kind === 'ask')) }, ctx);
  assert.ok(ask.includes('data-act="mic-start"') && ask.includes('«mic.ask.go»') && ask.includes('⟦The hearing model (1.6 GB)'), 'the ask: the engine\'s size and one explicit action');
  assert.ok(!renderPane({ ...MODEL, view: mark(open), sound: SOUNDS.find(s => s.mic.kind === 'never') }, ctx).includes('mic-start'), 'a Mac that cannot hear offers no download');
  assert.ok(!renderPane({ ...MODEL, view: mark(open) }, ctx).includes('mic'), 'a model with no sound draws none');
});

test('a microphone macOS has switched off: its words and the way to System Settings, and only then', () => {
  const open = fullView();
  const off = renderPane({ ...MODEL, view: mark(open), sound: { mic: { kind: 'ready', reason: null, note: { code: 'system' } }, speak: SOUNDS[0].speak } }, ctx);
  assert.ok(off.includes('«mic.note.system»') && off.includes('data-act="mic-settings"') && off.includes('«mic.settings»'));
  const blocked = renderPane({ ...MODEL, view: mark(open), sound: { mic: { kind: 'ready', reason: null, note: { code: 'blocked' } }, speak: SOUNDS[0].speak } }, ctx);
  assert.ok(blocked.includes('«mic.note.blocked»') && !blocked.includes('mic-settings'), 'a page refusal offers no System Settings');
  // The page acts on the button, and the words fit a glance in every language.
  assert.ok(/'mic-settings': \(\) => \{ void mic\.openSettings\(\); \}/.test(readText('../scripts/lingyu.js')));
  for (const [lang, table] of Object.entries(TABLES)) {
    for (const key of ['mic.note.system', 'mic.settings', 'live.code.mic_off_in_system']) {
      assert.ok(table[key] && table[key].split(/\s+/).length <= 20, lang + ' ' + key);
    }
  }
});

test('the chat is folded at every width, opened by its button or by a question; the page draws no dock of its own', () => {
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.ok(/chatPane\.inert = !drawerOpen;/.test(page) && /drawerOpen = !drawerOpen/.test(page), 'the edge handle alone opens and shuts it');
  const html = readText('../scripts/index.html');
  assert.ok(/id="chat-toggle" class="chattoggle"/.test(html) && !/chat-open|chat-close/.test(html), 'one handle on the edge, as in 灵境 (Hanli 2026-12-16)');
  assert.ok(!/with-chat|matchMedia/.test(page), 'no side-by-side mode, at any width');
  for (const phase of ['idle', 'starting', 'ending', 'reviewing']) {
    for (const tab of TABS) {
      const html = renderPane({ ...MODEL, phase, tab, view: { ...clone(lessonView), open_talk: null }, dock: true, convo: talkOf('newest answer', 'question') }, ctx);
      assert.ok(!html.includes('data-form="say"') && !html.includes('dock-say') && !html.includes('newest answer'), phase + ' ' + tab);
    }
  }
});

// ---- the review never spins for ever ------------------------------------------------------------------
test('reviewPhase: the spinner stays only while a review is owed and her turn has not ended; otherwise Retry shows', () => {
  const phase = (p, owed, turnEnded) => reviewPhase({ phase: p, owed, turnEnded });
  assert.equal(phase('reviewing', 1, false), 'reviewing', 'a review is owed and she is working');
  assert.equal(phase('reviewing', 2, true), 'idle', 'two talks owed, her turn ended after the first: Retry');
  assert.equal(phase('reviewing', 1, true), 'idle', 'a failed review that ended its turn: Retry');
  assert.equal(phase('reviewing', 0, false), 'idle', 'nothing owed: done');
  assert.equal(phase('reviewing', 0, true), 'idle');
  for (const other of ['idle', 'starting', 'ending']) for (const owed of [0, 1]) for (const ended of [false, true]) assert.equal(phase(other, owed, ended), other, other + ' is not this function\'s to change');
  // and what the screen then shows
  const idle = { ...clone(lessonView), unanalysed: ['s-1', 's-2'] };
  assert.ok(show('today', idle, { phase: phase('reviewing', 2, true) }).includes('data-act="retry"'));
  assert.ok(!show('today', idle, { phase: phase('reviewing', 2, false) }).includes('data-act="retry"'));
});

test('the page decides the end of a review in one place: lingyu.js asks reviewPhase, and no timer or refresh sets the phase on its own', () => {
  const code = stripComments(readText('../scripts/lingyu.js'));
  assert.ok(/import \{ reviewPhase, [^}]*\} from '\.\/phase\.mjs'/.test(code));
  const refresh = code.slice(code.indexOf('async function refresh()'), code.indexOf('function refreshSoon()'));
  assert.ok((refresh.match(/reviewPhase\(/g) || []).length >= 2, 'both ways out of refresh (a View, and no View) ask it');
  assert.ok(!/state\.phase = 'idle'/.test(refresh), 'refresh does not end a review by itself');
  const timer = code.slice(code.indexOf('reviewTimer = setTimeout'), code.indexOf('reviewTimer = setTimeout') + 200);
  assert.ok(!/state\.phase = 'idle'/.test(timer), 'the time limit does not set the phase by itself');
  assert.ok(/onStreamEnd:[\s\S]*?turnEnded = true/.test(code), 'her turn ending is what the page tells reviewPhase');
});

// ---- the page's fixed labels are labels ---------------------------------------------------------------------
// Words of a label: a run of letters or digits not Chinese is one word; Chinese counts two characters to a
// word (a Chinese word is about two characters), rounded up. A placeholder {n} is not a word.
const wordsOfLabel = text => {
  const plain = String(text).replace(/\{\w+\}/g, ' ');
  const han = (plain.match(/\p{Script=Han}/gu) || []).length;
  const others = plain.replace(/\p{Script=Han}/gu, ' ').match(/[\p{L}\p{N}]+/gu) || [];
  return others.length + Math.ceil(han / 2);
};
const labelTexts = () => Object.entries(TABLES).flatMap(([lang, table]) => Object.entries(table).flatMap(([key, value]) => {
  const texts = typeof value === 'string' ? [value] : typeof value === 'object' ? Object.values(value) : [];
  return texts.map(text => ({ id: lang + ' ' + key, text }));
}));
// The labels over twelve words that a person has read and kept. A new long label fails until it is read and added here.
// The consent line before the first spoken lesson is the D11 brief's wording (2026-11-28), kept as given; not yet read by the owner.
// Its 2026-11-30 form (it names who writes the words down, and that Linggen keeps no copy) is in both languages and also not yet read.
const READ_AND_KEPT = ['en live.consent.verbatim', 'zh-Hans live.consent.verbatim'];

test('labels: the word count of a label, in English and in Chinese', () => {
  assert.equal(wordsOfLabel('Look back at the week with Ling'), 7);
  assert.equal(wordsOfLabel('{done} of {target} min today'), 3);
  assert.equal(wordsOfLabel('和灵一起回顾这一周'), 5);
  assert.equal(wordsOfLabel('找不到这个聊天。'), 4);
  assert.equal(wordsOfLabel('Chat with 灵'), 3);
});

test('labels: none is over 20 words (the house rule), and one over 12 words is one a person has read', () => {
  const tooLong = labelTexts().filter(l => wordsOfLabel(l.text) > 20).map(l => l.id + ': ' + l.text);
  assert.deepEqual(tooLong, [], 'a label over 20 words');
  const long = labelTexts().filter(l => wordsOfLabel(l.text) > 12).map(l => l.id);
  assert.deepEqual(long, READ_AND_KEPT, 'a label over 12 words that nobody has read: ' + long.join(', '));
});

test('labels: a label says only what the page knows from the door\'s answer, never an outcome it cannot see', () => {
  // The door's refusal tells the page WHAT it refused (a code); what became of the lesson, the words or Ling's
  // reading is not in it. These words claimed an outcome ("nothing kept", "sent", "did not finish").
  const claims = /nothing kept|not kept|\bsent\b|did not finish|added to your|已发出|没有保存|没有完成|已放进/i;
  // (A consent line says what WILL happen to the voice, not what became of a request; the D11 brief's wording, kept as given.)
  const found = labelTexts().filter(l => !l.id.endsWith(' live.consent.verbatim') && claims.test(l.text)).map(l => l.id + ': ' + l.text);
  assert.deepEqual(found, []);
});

// ---- a count on the page is the whole count, even when the View left some out ---------------------------------
test('counts: the number of words, words due and quotes are the View\'s lists plus what it says it left out', () => {
  const view = clone(fullView());
  const due = view.today.words_due.length;
  view.omitted = { words: 900, words_due: 41 };
  const quote = view.weaknesses[0].quotes[0];
  view.weaknesses[0] = { ...view.weaknesses[0], count: 77, quotes: [quote, quote, quote, quote, quote] };
  const number = (key, params) => (params && 'n' in params ? key + '=' + params.n : '«' + key + '»');
  const words = renderPane({ ...MODEL, tab: 'words', view }, { ...ctx, t: number });
  assert.ok(words.includes('words.all=' + (view.words.length + 900)), 'all words');
  assert.ok(words.includes('words.duen=' + (due + 41)), 'words due');
  // (during a lesson Today is the conversation, so the due card is read on the same view with the talk closed)
  assert.ok(renderPane({ ...MODEL, tab: 'today', view: { ...view, open_talk: null } }, ctx).includes('<b class="big">' + (due + 41) + '</b>'), 'the due number on Today');
  assert.ok(navList({ ...MODEL, view }, ctx).includes('<i class="count">' + (due + 41) + '</i>'), 'the badge');
  assert.ok(renderPane({ ...MODEL, tab: 'view', view }, { ...ctx, t: number }).includes('quotes.all=77'), 'a weak point says how many quotes it has, not how many it was sent');
});

// ---- the teacher leads: Today and After class state where the student stands and what is owed ----------------------
const plain = () => plainView(currentShape(afterAgree));
const empty = () => emptyView(currentShape(afterAgree));
const at = (html, label) => html.indexOf(label);

test('Today, taught: level and goal, the week, the last lesson with its aim and result, homework, weak points, words, then Talk', () => {
  const html = show('today', taught());
  const order = ['class="card standing"', '«judge.level»', '«fact.goal»', '«today.week»', 'data-act="start"', 'class="card last-lesson"', 'class="card homework"'];
  order.reduce((from, label) => { const i = html.indexOf(label, from); assert.ok(i >= from, label + ' is missing or out of order'); return i; }, 0);
  for (const label of ['«aim.title»', '«aim.result.partly»', '«today.last.ago»', '«today.days.of»', '«today.week.of»', '«today.watch»', '«today.words.kept»', '«today.words.learned»', '«today.words.due»', '«words.list»']) assert.ok(html.includes(label), label);
  assert.ok(html.includes('⟦Speak more fluently in meetings, and get a promotion next year.⟧'), 'the goal, in her words');
  assert.ok(html.includes('⟦Ask for the sentence again.⟧'), 'the teacher\'s note on the aim');
  assert.ok(html.includes('data-act="tab" data-tab="words"'), 'the way into the word list');
});

test('Today, homework: every open item, then the items the last lesson marked, each state a label of the View\'s own state', () => {
  const html = show('today', taught());
  const card = html.slice(html.indexOf('class="card homework"'), html.indexOf('</section>', html.indexOf('class="card homework"')));
  const rows = card.split('<li class="hw">').slice(1);
  assert.equal(rows.length, 4);
  const states = rows.map(r => /«homework\.state\.(\w+)»/.exec(r)[1]);
  assert.deepEqual(states, ['open', 'open', 'done', 'not_done'], 'open ones first, then the last lesson\'s marks');
  assert.ok(card.includes('⟦Retell one event in the past tense.⟧') && card.includes('«homework.state.not_done»'), 'a missed item is shown as not done');
  // Marks of an older lesson than the last are not repeated: only the open ones remain.
  const later = taught();
  later.last_lesson = { ...later.last_lesson, session: 'a-later-lesson' };
  const shown = show('today', later);
  assert.ok(!shown.includes('«homework.state.done»') && !shown.includes('«homework.state.not_done»') && shown.includes('«homework.state.open»'));
});

test('Today shows at most three weak points, each with the student\'s own sentence and the better form', () => {
  const view = taught();
  assert.equal(IMPROVE_SHOWN, 3);
  view.weaknesses.push({ ...clone(view.weaknesses[0]), key: 'word_choice', label: 'A fourth one' });
  const html = show('today', view);
  const card = html.slice(html.indexOf('class="card watch-card"'));
  assert.equal(card.slice(0, card.indexOf('</section>')).split('<li class="imp ').length - 1, 3);
  assert.ok(card.includes('«quote.said»') && card.includes('«quote.better.mistake»'));
  assert.ok(!html.includes('A fourth one'));
});

test('Today with an empty record is clean: no card of the teacher\'s, only the plan card and Talk', () => {
  const html = show('today', empty());
  for (const card of ['standing', 'last-lesson', 'homework', 'watch-card', 'due-card', 'review-card', 'week-card']) assert.ok(!html.includes('class="card ' + card), card + ' has nothing to show');
  assert.ok(html.includes('«today.noplan»') && html.includes('data-act="start"'));
  assert.ok(!html.includes('«aim.title»') && !html.includes('«today.homework»') && !html.includes('«today.week»'), 'not even "this week 0 min"');
});

test('Today on a save made before aims and homework: what it has is shown, what it lacks is not drawn', () => {
  const html = show('today', plain());
  assert.ok(html.includes('class="card standing"') && html.includes('«judge.level»') && html.includes('«today.watch»') && html.includes('data-act="start"'));
  assert.ok(!html.includes('class="card last-lesson"') && !html.includes('class="card homework"') && !html.includes('«today.words.kept»'));
  const due = plain();
  due.words[0].due = true;
  due.today.words_due = [due.words[0]];
  const withDue = show('today', due);
  assert.ok(withDue.includes('class="card due-card"') && withDue.includes('«today.words.due»') && !withDue.includes('«today.words.kept»'), 'without counts the due words still show');
});

test('a lesson without an aim shows its day and length only; a day is shown through the clock at noon, so no zone moves it', () => {
  const view = taught();
  view.last_lesson = { ...view.last_lesson, aim: null, aim_result: null, days_since: 0 };
  const html = show('today', view);
  assert.ok(html.includes('class="card last-lesson"') && html.includes('«today.last.same»') && !html.includes('«aim.title»'));
  const seen = [];
  renderPane({ ...MODEL, tab: 'today', view: taught() }, { ...ctx, t: realT, date: iso => { seen.push(iso); return 'day'; } });
  assert.ok(seen.includes('2026-11-24T12:00:00'));
});

test('After class, taught: the aim and its result and the homework given come above the review cards', () => {
  const html = show('after', taught());
  const lesson = at(html, 'class="card lesson-card"');
  assert.ok(lesson >= 0 && lesson < at(html, 'class="card says"') && lesson < at(html, 'class="card three"'));
  for (const label of ['«after.lesson»', '«aim.title»', '«aim.result.partly»', '«after.homework»', '⟦Bring a photo of your weekend.⟧']) assert.ok(html.includes(label), label);
  assert.ok(!html.includes('Read page two aloud'), 'only the homework this lesson gave');
  const found = taught();
  found.last_lesson = null; // the aim is also found among this week\'s lessons
  assert.ok(show('after', found).includes('«aim.result.partly»'));
});

test('After class: Next says what is next from facts, in at most two lines, and is never an empty card', () => {
  const view = taught();
  const next = html => { const i = html.indexOf('class="card next"'); return i < 0 ? '' : html.slice(i, html.indexOf('</section>', i)); };
  const both = next(show('after', view));
  assert.ok(both.includes('«after.next.homework»') && both.includes('«after.next.focus»') && !both.includes('data-act="object"'));
  assert.ok((both.match(/<p>/g) || []).length <= 2);
  const waits = next(show('after', { ...view, proposal: clone(view.plan) }));
  assert.ok(waits.includes('«after.next.homework»') && waits.includes('«today.proposed»') && waits.includes('data-tab="plan"') && !waits.includes('«after.next.focus»'));
  const nothing = { ...plain(), plan: null, proposal: null };
  assert.equal(next(show('after', nothing)), '', 'no homework, no plan: no card');
  const focusOnly = next(show('after', plain()));
  assert.ok(focusOnly.includes('«after.next.focus»') && !focusOnly.includes('<button'));
});

test('After class: "I think that is wrong" is a quiet link in the findings card, and not in Next', () => {
  const view = taught();
  const html = show('after', view);
  const three = html.slice(html.indexOf('class="card three"'), html.indexOf('</section>', html.indexOf('class="card three"')));
  assert.ok(three.includes('data-act="object"') && three.includes('btn quiet') && three.includes('data-what="level"'));
  assert.equal((html.match(/data-act="object"/g) || []).length, 1);
  // Without the three, it goes to the next card that holds findings, and the card of three is still not drawn.
  const tipsOnly = clone(view);
  tipsOnly.last_finding.weaknesses = [];
  tipsOnly.last_finding.tips = [{ session: 'x', line: 1, text: 'a tip', better: 'a better tip' }];
  const spoken = show('after', tipsOnly);
  assert.ok(!spoken.includes('three-list') && /class="card tips"[\s\S]*data-act="object"[\s\S]*<\/section>/.test(spoken));
  assert.equal((spoken.match(/data-act="object"/g) || []).length, 1);
});

test('the page decides no teaching state: it names only the open state, and every other state and result is a label', () => {
  assert.equal(HOMEWORK_OPEN, HOMEWORK_STATES.open);
  const code = stripComments(readText('../scripts/screens.mjs'));
  for (const word of [...Object.keys(AIM_RESULTS), ...Object.keys(HOMEWORK_STATES).filter(s => s !== HOMEWORK_STATES.open)]) {
    assert.ok(!new RegExp("'" + word + "'").test(code), 'screens.mjs spells out ' + word + ': a state is a label, never a branch');
  }
});

test('strings: every aim result and homework state has a label in both languages, and the new labels are short', () => {
  const need = [...Object.keys(AIM_RESULTS).map(x => 'aim.result.' + x), ...Object.keys(HOMEWORK_STATES).map(x => 'homework.state.' + x)];
  for (const [name, table] of Object.entries(TABLES)) for (const key of need) assert.ok(key in table, `${name}: ${key}`);
  const mine = /^(today\.(last|days|homework|words|watch)|aim\.|homework\.|after\.(lesson|homework|next)|words\.list)/;
  for (const [name, table] of Object.entries(TABLES)) for (const [key, value] of Object.entries(table).filter(([k]) => mine.test(k))) {
    for (const text of typeof value === 'string' ? [value] : Object.values(value)) {
      const size = name === 'en' ? text.trim().split(/\s+/).length : [...text.replace(/\s/g, '')].length;
      assert.ok(size <= (name === 'en' ? 20 : 40), `${name} ${key} is longer than a short line: ${text}`);
    }
  }
});

test('the teaching View fixture takes its shape from the core: the same fields as core view() and week()', () => {
  const v = taught();
  assert.deepEqual(Object.keys(v.homework[0]).sort(), ['given_on', 'id', 'line', 'mark', 'session', 'state', 'task']);
  assert.deepEqual(Object.keys(v.last_lesson).sort(), ['aim', 'aim_result', 'date', 'days_since', 'minutes', 'session']);
  assert.deepEqual(Object.keys(v.word_counts).sort(), ['all', 'due', 'learned']);
  assert.deepEqual([...new Set(v.homework.map(h => h.state))].sort(), Object.keys(HOMEWORK_STATES).sort(), 'the fixture holds an item in every state');
  assert.ok(v.week.lessons.length > 0 && v.last_lesson.aim_result.result in AIM_RESULTS);
});

// ---- the step before a lesson (setup.mjs; the door's offer, the student's changes, Begin) ----------------------------
const offered = () => offeredView(currentShape(afterAgree));
const today = (view, more = {}) => renderPane({ ...MODEL, tab: 'today', view: mark(view), ...more }, ctx);

// What the page sends to the engine for a call to door.js, and what the engine says back.
async function sent(call, reply = { ok: true }) {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return { ok: true, json: async () => ({ stdout: JSON.stringify(reply) + '\n' }) }; };
  try { return { out: await call(), calls }; } finally { globalThis.fetch = real; }
}
const WHERE = { language: 'en', scene: 'work', talkSession: 'chat-1' };

test('a course offer and the default plan are shown in both page languages', () => {
  const v = offered();
  v.offer.unit = 'b2-01';
  v.course = { next: { band: 'B2', number: 1, total: 12, unit: { id: 'b2-01', can_do: 'I can explain a choice.' } } };
  v.plan = defaultPlan();
  for (const language of ['en', 'zh-Hans']) {
    setLanguage(language);
    const c = { ...ctx, t: realT };
    const html = renderPane({ ...MODEL, view: v }, c);
    assert.ok(html.includes(realT('setup.unit', { n: 1, total: 12, band: 'B2' })));
    assert.ok(html.includes('I can explain a choice.'));
    assert.ok(html.includes('data-act="setup-less"') && html.includes('setup-subject-input'));
    const plan = renderPane({ ...MODEL, tab: 'plan', view: v }, c);
    assert.ok(plan.includes(realT('plan.default')));
    assert.ok(!plan.includes('data-act="agree"'));
    assert.ok(plan.includes('<span class="what">' + realT('kind.lesson') + '</span>'), 'an item with no label is named by its kind');
    assert.ok(!(html + plan).includes('undefined'));
  }
  setLanguage('en');
});

test('the step: her suggestion in one line of facts, her first weak point on, up to three to choose, the length, a box of their own', () => {
  const v = offered();
  const html = today(v);
  assert.equal(residue(html), '', 'the page wrote nothing of its own');
  assert.equal((html.match(/class="setup"/g) || []).length, 1);
  const named = f => (has('weakness.en.' + f.key) ? '«weakness.en.' + f.key + '»' : '⟦' + f.label + '⟧'); // a declared key in the page's language, any other by the label it carries
  assert.ok(html.includes('«setup.suggest»') && html.includes(named(v.offer.focus[0]) + ' · «unit.minutes»'), 'the line: the first weak point, then the length');
  const chips = [...html.matchAll(/data-act="setup-focus" aria-pressed="(true|false)" data-key="([^"]+)"/g)].map(m => [m[2], m[1]]);
  assert.deepEqual(chips, v.offer.focus.slice(0, 3).map((f, n) => [f.key, n === 0 ? 'true' : 'false']), 'her first choice is on');
  assert.ok(html.includes('data-act="setup-less"') && html.includes('data-act="setup-more"') && html.includes('«unit.minutes»'));
  assert.ok(html.includes('«setup.subject»') && html.includes('maxlength="' + setupRules.SUBJECT_MAX + '"') && setupRules.SUBJECT_MAX === 160);
  assert.ok(html.indexOf('class="setup"') < html.indexOf('data-act="live-start"') || html.indexOf('class="setup"') < html.indexOf('data-act="start"'), 'before the Talk button');
  // the weak point with no declared key (`other`) is offered by the label it carries, never by a table of keys
  const other = clone(v);
  other.offer.focus = [{ key: 'other', label: 'A label the model wrote', from: 'weak_point' }, ...other.offer.focus.slice(0, 1)];
  assert.ok(today(other).includes('⟦A label the model wrote⟧'));
  assert.ok(today(other, { setup: { focus: other.offer.focus[1].key, minutes: null, subject: '' } }).includes('aria-pressed="true" data-key="' + other.offer.focus[1].key + '"'), 'another of the offered ones can be on');
});

test('the step shows at most three weak points, and one alone is the suggestion line only', () => {
  const many = offered();
  many.offer.focus = [...many.offer.focus, { key: 'a_fourth', label: 'A fourth one', from: 'weak_point' }];
  assert.equal((today(many).match(/data-act="setup-focus"/g) || []).length, setupRules.FOCUS_SHOWN);
  const one = offered();
  one.offer.focus = one.offer.focus.slice(0, 1);
  const html = today(one);
  assert.ok(html.includes('class="setup"') && !html.includes('setup-focus'), 'a choice of one is no choice');
  const none = offered();
  none.offer.focus = [];
  assert.ok(today(none).includes('«setup.suggest»'), 'no weak point to name: her length alone');
});

test('the step is not there with no offer: a first meeting, the judging stage, an offer for another language, a lesson in progress', () => {
  const v = offered();
  assert.ok(!today({ ...v, offer: null }).includes('class="setup"'), 'no offer (the door gives null in a first meeting and while she judges)');
  assert.ok(!today(taught()).includes('class="setup"'), 'a View without the field (an older door)');
  assert.ok(!today(v, { pick: { language: 'zh', scene: 'work' } }).includes('class="setup"'), 'an offer made for English is not a Chinese lesson\'s');
  assert.ok(!today({ ...v, stage: 'first_meeting', offer: null }).includes('class="setup"'));
  const open = { ...v, open_talk: { id: 's-x-1', language: 'en', scene: 'work', started: '2026-11-22T10:00:00.000Z', chat_session: 'chat1', student_lines: 4, idle_minutes: 0, idle: false, gone: false, aim: { focus: ['past_tense_dropped'], minutes: 12, note: 'my weekly report' } } };
  const room = today(open);
  assert.ok(!room.includes('class="setup"'));
  assert.match(room, /<div class="chalk-head"><b>[^<]+<\/b><\/div>/, 'what the lesson practises heads the blackboard');
  assert.ok(today({ ...open, open_talk: { ...open.open_talk, aim: undefined } }).includes('<div class="chalk-head"><b>«scene.work»</b></div>'), 'a lesson with no aim: its scene');
});

test('Talk with nothing touched sends nothing extra: the offer stands at the door, and only the live limit goes along', async () => {
  const v = offered();
  const terms = setupRules.beginTerms(setupRules.fresh(), setupRules.suggestion(v, 'en'), setupRules.limitOf(undefined));
  assert.deepEqual(terms, { maxMinutes: 20 });
  const { calls } = await sent(() => doorBegin({ ...WHERE, ...terms }));
  assert.equal(calls[0].url.split('?')[0], '/api/skills/lingyu/tools/Begin');
  assert.deepEqual(calls[0].body, { language: 'en', scene: 'work', talk_session: 'chat-1', max_minutes: '20' }, 'no focus, no minutes, no subject: the door takes the offer\'s');
  // where there is no step, the same: nothing but the limit
  assert.deepEqual(setupRules.beginTerms({ ...setupRules.fresh(), subject: 'typed into a step that is gone' }, null, 20), { maxMinutes: 20 });
});

test('weak points under the free key are told apart by label, and the chosen one\'s label reaches Begin as `other`', async () => {
  assert.equal(setupRules.OTHER_KEY, OTHER_KEY, 'LOCK: the page\'s word for the free key is core\'s');
  const v = offered();
  v.offer.focus = [{ key: OTHER_KEY, label: 'Word order in questions', from: 'weak_point' }, { key: OTHER_KEY, label: 'Too many fillers', from: 'weak_point' }, v.offer.focus[0]];
  const offer = setupRules.suggestion(v, 'en');
  // untouched: the first is on, and nothing is sent (the offer stands)
  assert.equal(setupRules.shown(setupRules.fresh(), offer, 20).on, offer.focus[0]);
  assert.deepEqual(setupRules.beginTerms(setupRules.fresh(), offer, 20), { maxMinutes: 20 });
  // the second free-key point picked: it alone is on, and Begin is given its label
  const setup = setupRules.picked(setupRules.fresh(), OTHER_KEY, 'Too many fillers');
  assert.equal(setupRules.shown(setup, offer, 20).on, offer.focus[1]);
  // drawn: each chip carries its key and its label, and picking by a chip's own data turns that chip on (the test's view marks its text)
  const drawn = [...today(v).matchAll(/data-act="setup-focus" aria-pressed="(?:true|false)" data-key="([^"]+)" data-label="([^"]*)"/g)].map(m => [m[1], m[2]]);
  assert.deepEqual(drawn.map(d => d[0]), [OTHER_KEY, OTHER_KEY, offer.focus[2].key]);
  const html = today(v, { setup: setupRules.picked(setupRules.fresh(), ...drawn[1]) });
  const pressed = [...html.matchAll(/data-act="setup-focus" aria-pressed="(true|false)"/g)].map(m => m[1]);
  assert.deepEqual(pressed, ['false', 'true', 'false'], 'one chip is on, not both that share the key');
  const terms = setupRules.beginTerms(setup, offer, 20);
  assert.deepEqual(terms, { maxMinutes: 20, focus: OTHER_KEY, other: 'Too many fillers' });
  const { calls } = await sent(() => doorBegin({ ...WHERE, ...terms }));
  assert.equal(calls[0].body.other, 'Too many fillers');
  // then a declared point: no label is sent with it (Begin refuses a label with no free key)
  const back = setupRules.picked(setup, offer.focus[2].key, offer.focus[2].label);
  assert.deepEqual(setupRules.beginTerms(back, offer, 20), { maxMinutes: 20, focus: offer.focus[2].key });
  // a label the offer no longer holds is the offer's again
  assert.deepEqual(setupRules.beginTerms(setupRules.picked(setupRules.fresh(), OTHER_KEY, 'gone'), offer, 20), { maxMinutes: 20 });
});

test('a changed weak point, length and subject reach Begin; a thing not changed does not', async () => {
  const v = offered();
  const offer = setupRules.suggestion(v, 'en');
  const second = offer.focus[1].key;
  let setup = { ...setupRules.fresh(), focus: second };
  setup = setupRules.stepped(setup, offer, 20, -1);
  setup = { ...setup, subject: '  my work: the weekly report ' };
  const terms = setupRules.beginTerms(setup, offer, 20);
  assert.deepEqual(terms, { maxMinutes: 20, focus: second, minutes: 10, subject: 'my work: the weekly report' });
  const { calls } = await sent(() => doorBegin({ ...WHERE, ...terms }));
  assert.deepEqual(calls[0].body, { language: 'en', scene: 'work', talk_session: 'chat-1', focus: second, minutes: '10', subject: 'my work: the weekly report', max_minutes: '20' });
  assert.deepEqual(setupRules.beginTerms({ ...setupRules.fresh(), minutes: 20 }, offer, 20), { maxMinutes: 20, minutes: 20 }, 'only the length');
  assert.deepEqual(setupRules.beginTerms({ ...setupRules.fresh(), focus: 'a_key_the_offer_no_longer_holds' }, offer, 20), { maxMinutes: 20 }, 'a stale choice is the offer\'s again');
  // the box and the stepper are shown as they stand
  const html = today(v, { setup });
  assert.ok(html.includes('value="  my work: the weekly report "'), 'their own words, as typed, survive a redraw');
  assert.ok(today(v, { setup: { ...setup, subject: '"><script>x</script>' } }).includes('value="&quot;&gt;&lt;script&gt;'), 'and are escaped');
});

test('the length stepper moves by five within the floor and the live limit', () => {
  const v = offered();
  const offer = setupRules.suggestion(v, 'en');
  assert.equal(offer.minutes, 15);
  const at = (setup, limit) => setupRules.shown(setup, offer, limit);
  assert.equal(setupRules.stepped(setupRules.fresh(), offer, 20, 1).minutes, 20);
  assert.equal(setupRules.stepped({ ...setupRules.fresh(), minutes: 20 }, offer, 20, 1).minutes, 20, 'not past the limit');
  assert.equal(setupRules.stepped({ ...setupRules.fresh(), minutes: 20 }, offer, 12, 1).minutes, 12, 'a smaller limit pulls it back');
  assert.equal(setupRules.stepped(setupRules.fresh(), offer, 20, -1).minutes, 10);
  assert.equal(setupRules.stepped({ ...setupRules.fresh(), minutes: 5 }, offer, 20, -1).minutes, 5, 'not below the floor');
  assert.deepEqual([at(setupRules.fresh(), 15).canMore, at(setupRules.fresh(), 20).canMore, at({ ...setupRules.fresh(), minutes: 5 }, 20).canLess], [false, true, false]);
  const html = today(v, { limit: 15 });
  assert.ok(/data-act="setup-more" disabled/.test(html), 'at the limit the plus is off');
  assert.ok(!/data-act="setup-less" disabled/.test(html));
});

test('the live limit: 20 the first time, then the last one a grant named (prefs); it goes to View and to Begin', async () => {
  assert.equal(setupRules.FIRST_LIMIT, OFFER_LIMIT);
  assert.deepEqual([undefined, null, 0, -3, 2.5, '30', 30, 8].map(setupRules.limitOf), [20, 20, 20, 20, 20, 20, 30, 8]);
  const { calls } = await sent(async () => { await doorView({ maxMinutes: 12 }); await doorView({}); await doorView(); await doorBegin({ ...WHERE, maxMinutes: 12 }); });
  assert.deepEqual(calls.map(c => c.body.max_minutes), ['12', undefined, undefined, '12']);
  assert.equal(calls[0].url.split('?')[0], '/api/skills/lingyu/tools/View');
});

test('a refusal of Begin is shown with the page\'s existing refusal line, whatever the code, never the code', async () => {
  for (const why of ['unknown_target', 'too_long']) {
    const refused = { ok: false, refused: [{ path: 'focus', why }] };
    const { out } = await sent(() => doorBegin({ ...WHERE, focus: 'nope' }), refused);
    assert.deepEqual(out, refused, 'door.js hands the refusal back');
    const html = today(offered(), { notice: out.refused[0].why });
    assert.ok(html.includes('«state.other»') && !html.includes(why) && html.includes('«state.dismiss»'), why);
    assert.ok(html.includes('class="setup"'), 'the step is still there to change and try again');
  }
});

test('LOCK: both kinds of lesson ask the door through one lessonTerms(), and the page spells out no focus, minutes or subject rule', () => {
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.equal((page.match(/door\.begin\(/g) || []).length, 1, 'the typed lesson\'s Begin; the spoken one is live.js\'s');
  assert.ok(/door\.begin\(\{[^}]*\.\.\.lessonTerms\(\)/.test(page));
  assert.ok(/createLiveTalk\(\{[^}]*settled: lessonTerms\(\)/.test(page));
  assert.equal((page.match(/\blessonTerms\b/g) || []).length, 3, 'its definition and its two uses');
  assert.ok(/door\.view\(\{ maxMinutes: state\.limit \}\)/.test(page));
  assert.ok(/savePrefs\(\{ maxMinutes: minutes \}\)/.test(page) && /limitOf\(prefs\.maxMinutes\)/.test(page));
  const live = stripComments(readText('../scripts/live.js'));
  assert.ok(/door\.begin\(\{ \.\.\.settled, language, scene, talkSession, mode: 'live' \}\)/.test(live), 'a spoken lesson passes what was settled on as it is');
  for (const file of ['lingyu.js', 'screens.mjs']) assert.ok(!/\b(DEFAULT_AIM_FOCUS|MAX_AIM_FOCUS|DEFAULT_LESSON_MINUTES)\b/.test(stripComments(readText('../scripts/' + file))), file + ' names a rule of the core');
});

test('strings: the step\'s labels are in both languages and short', () => {
  const keys = Object.keys(TABLES.en).filter(k => k.startsWith('setup.'));
  assert.ok(keys.length >= 8);
  for (const [name, table] of Object.entries(TABLES)) for (const key of keys) {
    assert.ok(key in table, name + ': ' + key);
    const size = name === 'en' ? table[key].trim().split(/\s+/).length : [...table[key].replace(/\s/g, '')].length;
    assert.ok(size <= (name === 'en' ? 20 : 40), name + ' ' + key);
  }
  assert.equal(TABLES.en['setup.subject'], 'Something of your own to talk about?');
  assert.equal(TABLES['zh-Hans']['setup.subject'], '想聊自己的事？');
});

// Long text (Ling's, either language, or one long word) must stay inside its box. The sweep that found these faults is a browser
// render of every screen at three widths; here the two rules it came down to are held in the stylesheet.
test('LONG TEXT: one window-wide rule breaks long words, and the week is tiles that wrap, never seven fixed columns', () => {
  const css = readFileSync(new URL('../scripts/lingyu.css', import.meta.url), 'utf8');
  assert.match(css, /\.win \{ overflow-wrap: anywhere; \}/);
  assert.match(css, /\.wk \{[^}]*repeat\(auto-fill, minmax\(min\(100%, 130px\), 1fr\)\)/);
  assert.ok(!/\.wk \{[^}]*repeat\(7/.test(css));
  // A container rule placed before the base rule it overrides loses (same weight, later wins): the narrow room's meter stays after the base.
  assert.ok(css.indexOf('@container (max-width: 760px)') > css.indexOf('.live-meter { display: inline-block'));
});

// ---- the second course track: the choice, and the criteria card of a mock test ---------------------------------------------
test('Today offers the course tracks as chips only when there is a choice, and a pick is the door\'s Track', () => {
  const offered = offeredView(currentShape(afterAgree));
  const tracks = [{ track: 'general', title: 'General spoken English', title_zh: '生活英语', chosen: true }, { track: 'ielts-g', title: 'IELTS General speaking', title_zh: '雅思G类口语', chosen: false }];
  const none = show('today', offered, { pick: { language: offered.offer.language, scene: 'work' } });
  assert.ok(!none.includes('data-act="pick-track"'), 'one track: no chips');
  const html = show('today', { ...offered, course_tracks: tracks }, { pick: { language: offered.offer.language, scene: 'work' } });
  assert.ok(html.includes('«setup.track»'));
  assert.equal((html.match(/data-act="pick-track"/g) || []).length, 2);
  assert.ok(/class="pill pick on" data-act="pick-track"[^>]*data-value="general"/.test(html) && /class="pill pick" data-act="pick-track"[^>]*data-value="ielts-g"/.test(html));
  const zh = renderPane({ ...MODEL, tab: 'today', view: mark({ ...offered, course_tracks: tracks }), pick: { language: offered.offer.language, scene: 'work' } }, { ...ctx, lang: 'zh' });
  assert.ok(zh.includes('雅思G类口语') && !zh.includes('IELTS General speaking'));
  const page = stripComments(readText('../scripts/lingyu.js'));
  assert.ok(/'pick-track': el => pickTrack\(el\.dataset\.value\)/.test(page) && /door\.track\(/.test(page));
});

test('After class: a mock test\'s criteria card shows each level word with the student\'s sentence, and says what the words cannot show', () => {
  const view = taught();
  view.last_finding.criteria = [
    { criterion: 'fluency', label: 'Fluency and coherence', level: 'secure', text: 'We walked for an hour because the bus broke down.', line: 2 },
    { criterion: 'pronunciation', label: 'Pronunciation', level: 'not_assessed' },
    { criterion: 'tone', label: 'A criterion the page has no name for', level: 'developing', text: 'It was fine.', line: 3 },
  ];
  const html = show('after', view);
  const card = html.slice(html.indexOf('class="card criteria"'), html.indexOf('</section>', html.indexOf('class="card criteria"')));
  assert.ok(card.includes('«criteria.title»') && card.includes('«criterion.fluency»') && card.includes('«criterion.level.secure»') && card.includes('<q>⟦We walked for an hour because the bus broke down.⟧</q>'));
  assert.ok(card.includes('«criterion.pronunciation»') && card.includes('«criterion.level.not_assessed»') && card.includes('«criteria.sound»'));
  assert.ok(card.includes('⟦A criterion the page has no name for⟧'), 'a track\'s own criterion shows the label it carries');
  assert.ok(!/\b(band|score)\b/i.test(card) && !/>\s*\d/.test(card.replace(/data-[^>]*/g, '')), 'no number');
  assert.ok(!show('after', taught()).includes('class="card criteria"'), 'no criteria, no card');
});
