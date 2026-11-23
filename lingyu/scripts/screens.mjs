// screens.mjs — the screens of the page, as pure functions: (model, ctx) -> HTML text.
//
// The page shows FACTS from the door's View (a sentence the student said, a word, a count, a level, a
// date) and FIXED SHORT LABELS from strings.js. It never builds a sentence for the student, and a
// refusal code never reaches the screen as text: a code is mapped to a label (`state.<code>`).
// Everything the teacher wrote (her paragraph, a plan's label, a word's meaning) is shown as she
// wrote it, escaped.
//
//   model  { view, tab, notice, phase, pick, elapsed, menu, expanded, filter, changeHint, sound }  (lingyu.js owns it;
//          `sound` is mic.js's view: the microphone button and the read-aloud switch, absent where there is no sound)
//   ctx    { t(key, params), has(key), date(iso) }   strings.js and the clock's formatting, passed in so
//          a test can render every screen with its own `t` and see which text is not a label.
//
// No DOM, no fetch, no storage here: lingyu.js draws the text and listens for the `data-act` clicks.

export const TABS = Object.freeze(['today', 'after', 'view', 'plan', 'words']);
// The languages a student can learn: scales.mjs's keys (a test holds the two together).
export const LEARN_LANGUAGES = Object.freeze(['en', 'zh']);
// The scenes offered as chips: scenes.json's `chip: true` ones (a test holds the two together). The first
// meeting is chosen by the stage, not by a chip.
export const SCENE_CHIPS = Object.freeze(['daily_life', 'work', 'study']);
export const FIRST_MEETING_SCENE = 'first_meeting';
// What she asks and keeps, in the order the page shows it (first-meeting.json's keys; a test holds them).
export const FACT_KEYS = Object.freeze(['studied_for', 'job', 'goal', 'hardest_place', 'exam', 'native_language', 'exam_date', 'correct_when']);
// How many quotes a weak point shows before "show all".
export const QUOTES_SHOWN = 3;
// How many things the after-class card names: three, not a report card.
export const CARD_ITEMS = 3;
const BOXES = 5; // a word's Leitner boxes (view.mjs LEITNER_DAYS); drawn as dots

// ---- small helpers ----------------------------------------------------------------------------
const e = value => String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const list = x => (Array.isArray(x) ? x : []);
const first = items => (items.length ? items[0] : null);
// How many of a thing there are: the list the View carries and the ones it left out (View's `omitted`, when a
// long log made it cut a list to its newest). A count shown on the page is always this, never the length alone.
const omittedOf = (v, key) => (v && v.omitted && Number.isInteger(v.omitted[key]) ? v.omitted[key] : 0);
const dueCount = v => v.today.words_due.length + omittedOf(v, 'words_due');

// Her paragraphs, as she wrote them: split at blank lines, a single newline kept as a line break.
const paragraphs = text => String(text || '').split(/\n{2,}/).filter(p => p.trim()).map(p => '<p>' + e(p.trim()).replace(/\n/g, '<br>') + '</p>').join('');

function kit(ctx) {
  const L = (key, params) => e(ctx.t(key, params));
  const attrs = data => Object.entries(data || {}).map(([k, v]) => ' data-' + k + '="' + e(v) + '"').join('');
  const button = (act, label, { cls = '', data, disabled = false, title = '' } = {}) =>
    '<button type="button" class="btn ' + cls + '" data-act="' + act + '"' + attrs(data) + (disabled ? ' disabled' : '') + (title ? ' title="' + e(title) + '"' : '') + '>' + label + '</button>';
  const chip = (act, label, on, data) => '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="' + act + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + attrs(data) + '>' + label + '</button>';
  const card = (cls, inner) => '<section class="card ' + cls + '">' + inner + '</section>';
  const heading = (label, extra) => '<h2>' + label + (extra || '') + '</h2>';
  const pill = (cls, label) => '<span class="pill ' + cls + '">' + label + '</span>';
  return { L, attrs, button, chip, card, heading, pill };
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
  return '<span class="menu-wrap"><button type="button" class="more" data-act="menu"' + attrs({ id }) + ' aria-label="' + e(ctx.t('menu.open')) + '">⋯</button></span>' + items;
}


// ---- sound: the microphone button and the read-aloud switch -------------------------------------
// What the button shows is voice.mjs's `kind`; every label is fixed (strings.js `mic.*`). The only sentences here
// that the page did not write are the engine's own (the size of a download, its progress, why this Mac cannot
// hear), shown as it said them, escaped.
const MIC_LABEL = Object.freeze({ ready: 'mic.hold', listening: 'mic.listening', hearing: 'mic.hearing', checking: 'mic.checking' });

function micButton(model, ctx) {
  const K = kit(ctx);
  const { mic } = model.sound;
  const label = MIC_LABEL[mic.kind];
  if (label) {
    const note = mic.note ? '<span class="mic-note">' + (mic.note.code ? K.L('mic.note.' + mic.note.code) : e(mic.note.text)) + '</span>' : '';
    return '<button type="button" class="btn mic ' + (mic.kind === 'listening' ? 'primary' : '') + '" data-hold="mic"' + (mic.kind === 'checking' ? ' disabled' : '') +
      ' title="' + e(ctx.t('mic.hold.title')) + '">' + K.L(label) + '</button>' + note;
  }
  const said = '<span class="mic-note">' + K.L('mic.' + mic.kind) + '</span>' + (mic.reason ? '<span class="mic-reason">' + e(mic.reason) + '</span>' : '');
  if (mic.kind === 'ask') return said + K.button('mic-start', K.L('mic.ask.go'), { cls: 'primary' });
  if (mic.kind === 'turnon') return said + K.button('mic-start', K.L('mic.turnon'));
  if (mic.kind === 'again') return said + K.button('mic-recheck', K.L('mic.again'));
  return said; // working, never
}

function speakSwitch(model, ctx) {
  const K = kit(ctx);
  const { speak } = model.sound;
  return K.chip('speak-toggle', K.L('speak.label'), speak.on, {}) +
    (speak.on && speak.plain ? K.pill('', K.L('speak.plain')) : '') +
    (speak.cannot ? '<span class="mic-note">' + K.L('speak.no') + '</span>' + (speak.reason ? '<span class="mic-reason">' + e(speak.reason) + '</span>' : '') : '') +
    (speak.failed ? '<span class="mic-note">' + K.L('speak.failed') + '</span>' : '');
}

const soundOf = (model, ctx, part) => (model.sound ? part(model, ctx) : '');

// ---- the tab bar, the talk strip, the banner ----------------------------------------------------
export function tabBar(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const dues = v ? dueCount(v) : 0;
  const badge = {
    plan: v && v.proposal ? '<i class="dot" aria-hidden="true"></i>' : '',
    words: dues ? '<b class="count">' + dues + '</b>' : '',
  };
  return '<nav class="tabs" role="tablist">' + TABS.map(tab =>
    '<button type="button" role="tab" class="tab' + (model.tab === tab ? ' on' : '') + '" aria-selected="' + (model.tab === tab ? 'true' : 'false') + '" data-act="tab" data-tab="' + tab + '">' + K.L('tab.' + tab) + (badge[tab] || '') + '</button>').join('') + '</nav>';
}

function talkStrip(model, ctx) {
  const K = kit(ctx);
  const talk = model.view.open_talk;
  if (!talk) return '';
  const ending = model.phase === 'ending';
  return '<div class="talk-strip" role="status"><i class="live" aria-hidden="true"></i><b>' + K.L('talk.live') + '</b>' +
    '<span>' + labelOf(ctx, 'scene.', talk.scene) + '</span><span>' + labelOf(ctx, 'lang.', talk.language) + '</span>' +
    '<span>' + K.L('talk.minutes', { n: model.elapsed }) + '</span><span>' + K.L('talk.lines', { n: talk.student_lines }) + '</span>' +
    soundOf(model, ctx, micButton) + soundOf(model, ctx, speakSwitch) + '<span class="spacer"></span>' + K.button('end', K.L(ending ? 'talk.ending' : 'talk.end'), { cls: 'primary', disabled: ending }) + '</div>';
}

// The one line under the tabs: what the page is doing or what is owed. `notice` is a code the page keeps
// after an answer (`state.<code>`), never shown raw.
function banner(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const owed = v && v.unanalysed.length > 0;
  if (model.phase === 'starting') return '<div class="banner busy" role="status">' + K.L('state.starting') + '</div>';
  if (model.phase === 'ending') return '<div class="banner busy" role="status">' + K.L('state.ending') + '</div>';
  if (owed && model.phase === 'reviewing') return '<div class="banner busy" role="status"><i class="spin" aria-hidden="true"></i>' + K.L('state.reviewing') + '</div>';
  if (owed) return '<div class="banner warn" role="status"><span>' + K.L('state.review_failed') + '</span>' + K.button('retry', K.L('state.retry')) + '</div>';
  if (model.notice) return '<div class="banner" role="status"><span>' + (ctx.has('state.' + model.notice) ? K.L('state.' + model.notice) : K.L('state.other')) + '</span>' + K.button('dismiss', K.L('state.dismiss'), { cls: 'quiet' }) + '</div>';
  return '';
}

// ---- Today (1) and the first meeting (9) ------------------------------------------------------
function startCard(model, ctx, first) {
  const K = kit(ctx);
  const { pick } = model;
  const busy = model.phase === 'starting' || model.phase === 'ending' || model.phase === 'reviewing';
  const languages = LEARN_LANGUAGES.map(code => K.chip('pick-language', labelOf(ctx, 'lang.', code), pick.language === code, { value: code })).join('');
  const scenes = first ? '' : '<div class="row"><span class="tag">' + K.L('start.scene') + '</span>' + SCENE_CHIPS.map(id => K.chip('pick-scene', labelOf(ctx, 'scene.', id), pick.scene === id, { value: id })).join('') + '</div>';
  return K.card('start', K.heading(K.L(first ? 'first.title' : 'start.title')) +
    (first ? '<p class="lead">' + K.L('first.lead') + '</p>' : '') +
    '<div class="row"><span class="tag">' + K.L('start.language') + '</span>' + languages + '</div>' + scenes +
    (model.sound ? '<div class="row">' + speakSwitch(model, ctx) + '</div>' : '') +
    '<div class="row">' + K.button('start', K.L(first ? 'first.start' : 'start.go'), { cls: 'primary big', disabled: busy }) + '</div>');
}

// "What she heard": one chip per fact she asks and keeps; a question she has not asked yet is an empty chip.
function heardCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const chips = FACT_KEYS.map(key => {
    const known = Object.prototype.hasOwnProperty.call(v.facts, key);
    if (!known && !v.missing_facts.includes(key)) return '';
    return '<li class="fact' + (known ? '' : ' empty') + '"><span class="tag">' + labelOf(ctx, 'fact.', key) + '</span>' + (known ? '<span class="value">' + e(v.facts[key]) + '</span>' : '<span class="value">' + K.L('heard.pending') + '</span>') + '</li>';
  }).join('');
  return K.card('heard', K.heading(K.L('heard.title')) + '<ul class="facts">' + chips + '</ul>');
}

function planCard(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  if (!v.plan) return K.card('today-plan', K.heading(K.L('today.title')) + '<p class="muted">' + K.L(v.proposal ? 'today.proposed' : 'today.noplan') + '</p>' + (v.proposal ? K.button('tab', K.L('today.see'), { data: { tab: 'plan' } }) : ''));
  // A rest day is a fact from the core (today.rest_day): a fixed label, no meter of "0 of 20 min".
  if (v.today.rest_day) return K.card('today-plan', K.heading(K.L('today.title')) + '<p class="muted">' + K.L('today.rest') + '</p>');
  const target = v.plan.minutes_per_day;
  const done = v.today.minutes_done;
  const pct = Math.max(0, Math.min(100, Math.round((done / target) * 100)));
  const items = v.today.items.map(i => '<li><span class="what">' + e(i.label) + '</span><span class="mins">' + K.L('unit.minutes', { n: i.minutes }) + '</span></li>').join('');
  return K.card('today-plan', K.heading(K.L('today.title')) +
    '<div class="meter" role="img" aria-label="' + e(ctx.t('today.progress', { done, target })) + '"><i style="width:' + pct + '%"></i></div>' +
    '<p class="meter-note">' + K.L('today.progress', { done, target }) + '</p>' +
    '<ul class="items">' + items + '</ul>');
}

function factsRow(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const wk = v.week;
  const weeks = wk.minutes_planned === null ? K.L('unit.minutes', { n: wk.minutes_done }) : K.L('today.week.of', { done: wk.minutes_done, planned: wk.minutes_planned });
  const top = first(list(v.weaknesses));
  const watch = top
    ? '<b class="big">' + weaknessName(ctx, top.language, top.key, top.label) + '</b><span class="muted">' + K.L('count.times', { n: top.count }) + (top.trend.direction ? ' · ' + K.L('trend.' + top.trend.direction) : '') + '</span>'
    : '<span class="muted">' + K.L('today.watch.none') + '</span>';
  return '<div class="stats">' +
    K.card('stat', '<h3>' + K.L('today.week') + '</h3><b class="big">' + weeks + '</b>') +
    K.card('stat', '<h3>' + K.L('today.due') + '</h3><b class="big">' + dueCount(v) + '</b>' + (dueCount(v) ? K.button('tab', K.L('today.due.go'), { cls: 'quiet', data: { tab: 'words' } }) : '')) +
    K.card('stat wide', '<h3>' + K.L('today.watch') + '</h3>' + watch) + '</div>';
}

function todayScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  if (v.stage === 'first_meeting') {
    return v.open_talk ? heardCard(model, ctx) : '<div class="grid two">' + startCard(model, ctx, true) + heardCard(model, ctx) + '</div>';
  }
  return planCard(model, ctx) + factsRow(model, ctx) + (v.open_talk ? '' : startCard(model, ctx, false)) +
    (v.plan ? '<p class="quiet-row">' + K.button('week', K.L('today.weekly'), { cls: 'quiet' }) + '</p>' : '');
}

// ---- After class (5) --------------------------------------------------------------------------
const skeleton = ctx => '<section class="card skeleton" aria-busy="true"><i></i><i></i><i class="short"></i><i></i><span class="sr">' + e(ctx.t('state.reviewing')) + '</span></section>';

function afterScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const f = v.last_finding;
  if (v.unanalysed.length > 0 && model.phase === 'reviewing') return skeleton(ctx);
  if (!f) return K.card('empty', '<p class="muted">' + K.L('after.none') + '</p>');
  const language = f.language;
  const three = f.weaknesses.slice(0, CARD_ITEMS).map((w, n) => {
    const q = first(w.quotes);
    return '<li class="item is-' + e(w.nature) + '"><span class="num">' + (n + 1) + '</span><div><div class="name">' + weaknessName(ctx, language, w.key, w.label) + ' ' + K.pill('nature', labelOf(ctx, 'nature.', w.nature)) + '</div>' +
      (q ? '<ul class="quotes">' + quoteRows(K, w.nature, [q]) + '</ul>' : '') + '</div></li>';
  }).join('');
  const tips = list(f.tips).length ? K.card('tips', '<h3>' + K.L('tips.title') + '</h3><ul class="quotes light">' + quoteRows(K, 'tip', f.tips) + '</ul>') : '';
  const words = list(f.words).length
    ? K.card('new-words', K.heading(K.L('after.words'), menuFor(K, ctx, 'words', menuPopup(model, ctx, 'words', f.id, 'words'))) + '<ul class="word-chips">' + f.words.map(w => '<li><b>' + e(w.text) + '</b><span>' + e(w.meaning) + '</span></li>').join('') + '</ul><p class="muted small">' + K.L('after.words.added') + '</p>')
    : '';
  return '<div class="grid two">' +
    '<div>' + K.card('three', K.heading(K.L('after.title')) + '<ol class="three-list">' + three + '</ol>') + tips + '</div>' +
    '<div>' + (f.say ? K.card('says', '<h3>' + K.L('says.title') + '</h3>' + paragraphs(f.say)) : '') + words + '</div></div>';
}

// The one-item menu of a thing she may be wrong about; open when the page's `menu` is this id.
function menuPopup(model, ctx, id, findingId, what) {
  if (model.menu !== id) return '';
  const K = kit(ctx);
  return '<div class="popup" role="menu">' + K.button('object', K.L('object.wrong'), { cls: 'menu-item', data: { finding: findingId, what } }) + '</div>';
}

// ---- Her judgement (10) -----------------------------------------------------------------------
function levelBlock(model, ctx, language, level, f) {
  const K = kit(ctx);
  const doubted = model.view.open_objection && model.view.open_objection.what === 'level';
  return K.card('level', '<h3>' + K.L('judge.level') + '</h3><div class="level-line"><span class="about">' + K.L('judge.about') + '</span><b class="big">' + levelSpan(level) + '</b>' +
    (model.view.level && Object.keys(model.view.level).length > 1 ? '<span class="pill">' + labelOf(ctx, 'lang.', language) + '</span>' : '') + '</div>' +
    '<p class="muted">' + (level.calibrating ? K.pill('warm', K.L('judge.calibrating')) + ' ' : '') + K.L('judge.based', { n: level.findings }) +
    (level.confidence === 'lowered' ? ' ' + K.pill('warm', K.L('judge.lowered')) : doubted ? ' ' + K.pill('warm', K.L('judge.doubted')) : '') + '</p>' +
    (f ? '<p class="row">' + K.button('object', K.L('object.wrong'), { cls: 'quiet', data: { finding: f.id, what: 'level' } }) + '</p>' : ''));
}

function weakPoint(model, ctx, w) {
  const K = kit(ctx);
  const v = model.view;
  const f = v.last_finding;
  const id = w.language + ':' + w.key;
  const expanded = model.expanded.includes(id);
  const shown = expanded ? w.quotes : w.quotes.slice(0, QUOTES_SHOWN);
  const inLast = f && f.language === w.language && f.weaknesses.some(x => x.key === w.key);
  const doubted = v.open_objection && v.open_objection.what === 'weakness:' + w.key;
  const trend = w.trend.direction ? '<span class="trend t-' + e(w.trend.direction) + '">' + K.L('trend.' + w.trend.direction) + '</span>' : '';
  return '<li class="weak is-' + e(w.nature) + '" data-id="' + e(id) + '"><div class="weak-head"><div class="weak-title"><span class="name">' + weaknessName(ctx, w.language, w.key, w.label) + '</span>' +
    K.pill('nature', labelOf(ctx, 'nature.', w.nature)) + (doubted ? K.pill('warm', K.L('judge.doubted')) : '') + '</div><div class="weak-meta"><span class="count-note">' + K.L('count.times', { n: w.count }) + '</span>' + trend +
    (inLast ? menuFor(K, ctx, id, menuPopup(model, ctx, id, f.id, 'weakness:' + w.key)) : '') + '</div></div>' +
    (labelOf(ctx, 'nature.note.', w.nature) ? '<p class="note small">' + labelOf(ctx, 'nature.note.', w.nature) + '</p>' : '') +
    '<ul class="quotes">' + quoteRows(K, w.nature, shown) + '</ul>' +
    (w.quotes.length > QUOTES_SHOWN ? K.button('more', expanded ? K.L('quotes.fewer') : K.L('quotes.all', { n: Math.max(w.count || 0, w.quotes.length) }), { cls: 'quiet', data: { id } }) : '') +
    (w.first_seen ? '<p class="muted small">' + K.L('weak.since', { date: ctx.date(w.first_seen) }) + '</p>' : '') + '</li>';
}

function judgeScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const f = v.last_finding;
  const languages = Object.keys(v.level);
  if (!languages.length) return K.card('empty', '<p class="muted">' + K.L('judge.none') + '</p>');
  const strengths = f && list(f.strengths).length ? K.card('strengths', '<h3>' + K.L('judge.strengths') + '</h3><ul class="plain">' + f.strengths.map(s => '<li>' + e(s) + '</li>').join('') + '</ul>') : '';
  const weak = list(v.weaknesses).length ? K.card('weakpoints', K.heading(K.L('judge.weak')) + '<ol class="weaklist">' + v.weaknesses.map(w => weakPoint(model, ctx, w)).join('') + '</ol>') : '';
  const tips = list(v.tips).length ? K.card('tips', '<h3>' + K.L('tips.title') + '</h3><ul class="quotes light">' + quoteRows(K, 'tip', v.tips) + '</ul>') : '';
  const says = f && f.say ? K.card('says', '<h3>' + K.L('says.title') + '</h3>' + paragraphs(f.say)) : '';
  return '<div class="grid two"><div>' + languages.map(language => levelBlock(model, ctx, language, v.level[language], f)).join('') + strengths + says + '</div><div>' + weak + tips + '</div></div>';
}

// ---- The plan (11) ----------------------------------------------------------------------------
// A focus key is a weak point's key; its label is the page's, in the language the student's weak
// points of that key are in (the plan itself carries none).
function focusChips(model, ctx, keys) {
  const K = kit(ctx);
  const known = list(model.view.weaknesses);
  return keys.map(key => {
    const w = known.find(x => x.key === key);
    return w ? '<li class="chip static">' + weaknessName(ctx, w.language, w.key, w.label) + '</li>' : '';
  }).join('');
}

function weekTable(ctx, week) {
  const K = kit(ctx);
  const days = list(week).slice().sort((a, b) => a.day - b.day);
  return '<ol class="week">' + days.map(d => '<li class="day' + (d.items.length ? '' : ' rest') + '"><span class="dow">' + labelOf(ctx, 'day.', d.day) + '</span>' +
    (d.items.length ? '<ul>' + d.items.map(i => '<li><span class="what">' + e(i.label) + '</span> ' + K.pill('kind', labelOf(ctx, 'kind.', i.kind)) + '<span class="mins">' + K.L('unit.minutes', { n: i.minutes }) + '</span></li>').join('') + '</ul>' : '<span class="muted">' + K.L('plan.rest') + '</span>') + '</li>').join('') + '</ol>';
}

function onePlan(model, ctx, plan, proposed) {
  const K = kit(ctx);
  // The buttons sit in the heading, so Agree is never below the fold.
  const actions = '<span class="spacer"></span><span class="head-actions">' + (proposed ? K.button('agree', K.L('plan.agree'), { cls: 'primary', data: { id: plan.id } }) : '') + K.button('change', K.L('plan.change'), { cls: proposed ? '' : 'quiet' }) + '</span>';
  return K.card('plan' + (proposed ? ' proposed' : ''), K.heading(K.L(proposed ? 'plan.proposed' : 'plan.agreed'), actions) +
    '<div class="figures"><div><b class="big">' + plan.minutes_per_day + '</b><span>' + K.L('plan.perday') + '</span></div><div><b class="big">' + plan.days_per_week + '</b><span>' + K.L('plan.perweek') + '</span></div></div>' +
    (list(plan.focus).length ? '<h3>' + K.L('plan.focus') + '</h3><ul class="chips">' + focusChips(model, ctx, plan.focus) + '</ul>' : '') +
    '<h3>' + K.L('plan.week') + '</h3>' + weekTable(ctx, plan.week) +
    (plan.why ? '<div class="says"><h3>' + K.L('says.title') + '</h3>' + paragraphs(plan.why) + '</div>' : ''));
}

function planScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  if (!v.plan && !v.proposal) return K.card('empty', '<p class="muted">' + K.L('plan.none') + '</p>');
  const hint = model.changeHint ? '<div class="banner"><span>' + K.L('plan.changeHint') + '</span></div>' : '';
  return hint + (v.proposal ? onePlan(model, ctx, v.proposal, true) : '') + (v.plan ? onePlan(model, ctx, v.plan, false) : '');
}

// ---- Words (6) --------------------------------------------------------------------------------
function wordsScreen(model, ctx) {
  const K = kit(ctx);
  const v = model.view;
  const words = list(v.words);
  if (!words.length) return K.card('empty', '<p class="muted">' + K.L('words.none') + '</p>');
  const due = words.filter(w => w.due);
  const shown = (model.filter === 'due' ? due : words).slice().sort((a, b) => (b.due ? 1 : 0) - (a.due ? 1 : 0) || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0));
  const several = new Set(words.map(w => w.language)).size > 1;
  const rows = shown.map(w => '<li class="word' + (w.due ? ' due' : '') + '"><div class="word-head"><b>' + e(w.text) + '</b>' + (several ? K.pill('', labelOf(ctx, 'lang.', w.language)) : '') + (w.due ? K.pill('warm', K.L('words.due')) : '') +
    '<span class="spacer"></span><span class="boxes" role="img" aria-label="' + e(ctx.t('words.box', { n: w.box, max: BOXES })) + '">' + Array.from({ length: BOXES }, (_, i) => '<i class="' + (i < w.box ? 'on' : '') + '"></i>').join('') + '</span></div>' +
    '<p class="meaning">' + e(w.meaning) + '</p>' + (w.sentence ? '<p class="sentence"><q>' + e(w.sentence) + '</q></p>' : '') + '</li>').join('');
  return K.card('words', '<div class="row head">' + K.chip('filter', K.L('words.all', { n: words.length + omittedOf(v, 'words') }), model.filter !== 'due', { value: 'all' }) + K.chip('filter', K.L('words.duen', { n: dueCount(v) }), model.filter === 'due', { value: 'due' }) + '</div>' +
    (rows ? '<ul class="wordlist">' + rows + '</ul>' : '<p class="muted">' + K.L('words.nonedue') + '</p>'));
}

// ---- the whole lesson pane --------------------------------------------------------------------
const SCREENS = Object.freeze({ today: todayScreen, after: afterScreen, view: judgeScreen, plan: planScreen, words: wordsScreen });

export function renderPane(model, ctx) {
  const K = kit(ctx);
  if (!model.view) {
    const failed = model.notice;
    return '<header class="pane-head"><h1>' + K.L('ui.title') + '</h1></header>' +
      (failed ? '<div class="banner warn" role="status"><span>' + (ctx.has('state.' + failed) ? K.L('state.' + failed) : K.L('state.other')) + '</span>' + K.button('reload', K.L('state.retry')) + '</div>' : '<div class="banner busy" role="status"><i class="spin" aria-hidden="true"></i>' + K.L('state.loading') + '</div>');
  }
  const screen = SCREENS[model.tab] || todayScreen;
  return '<header class="pane-head"><h1>' + K.L('ui.title') + '</h1>' + tabBar(model, ctx) + '</header>' +
    talkStrip(model, ctx) + banner(model, ctx) + '<div class="screen screen-' + e(model.tab) + '">' + screen(model, ctx) + '</div>';
}
