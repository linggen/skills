// The teacher's texts are held to the code they describe (design C, step 3): the stages the door can
// name are exactly the stage files, every refusal code has its line, the body of SKILL.md stays short and
// names her tools, and the texts reach her only through the door's replies (she has no Read tool).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { STAGES } from '../scripts/apply.mjs';
import { parseRefusals } from '../scripts/lesson.mjs';
import { stripComments } from '../core/test/support.mjs';
import { readText, readJson, here } from './support.mjs';
import { makeHome } from './door-support.mjs';

const referenceFiles = () => readdirSync(here('../references/')).sort();
const REFS = name => readText('../references/' + name);

// ---- the stages are the files ----------------------------------------------------------------------
test('the closed set of stages is exactly the stage files of references/, plus the weekly text and the refusals', () => {
  assert.deepEqual(referenceFiles(), STAGES.map(s => 'stage-' + s + '.md').concat('refusals.md', 'week.md').sort());
});

test('every reference text is real text: not empty, one trailing newline, no placeholder, a streak only to refuse it', () => {
  for (const file of referenceFiles()) {
    const text = REFS(file);
    assert.ok(text.length > 400, file + ' is too thin');
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), file + ' ends with one newline');
    assert.ok(!/TODO|TBD|FIXME|lorem/i.test(text), file + ' has a placeholder');
    for (const sentence of text.split(/[.\n]/)) if (/streak/i.test(sentence)) assert.match(sentence, /\b(never|no|not)\b/i, file + ' speaks of a streak as a good: ' + sentence);
  }
});

// ---- passages that must stand in more than one guide ---------------------------------------------------------
// She sees only the guide of the stage Look names, and a talk can be reviewed, kept going or doubted in more
// than one stage. So each such passage is written out in every guide that needs it, and held equal here:
// change one copy and this fails until all are changed (principle 6: a spread rule carries its lock).
const section = (file, heading) => {
  const text = REFS(file);
  const start = text.indexOf('## ' + heading);
  assert.ok(start >= 0, file + ' has no section "' + heading + '"');
  const end = text.indexOf('\n## ', start + 3);
  return text.slice(start, end < 0 ? undefined : end).trim();
};
const REVIEW = 'When a talk is waiting to be reviewed (the hidden tag [after-class] or [retry])';
const KEEP_GOING = 'Keeping a talk going (the hidden tag [start], and every turn of a talk)';
const OBJECTION = 'If they say the judgement is wrong (the hidden tag [objection])';
const SHARED = [
  [REVIEW, ['stage-judging.md', 'stage-planning.md', 'stage-proposed.md', 'stage-lesson.md']],
  [KEEP_GOING, ['stage-planning.md', 'stage-proposed.md', 'stage-lesson.md']],
  [OBJECTION, ['stage-planning.md', 'stage-proposed.md', 'stage-lesson.md']],
];

test('shared passages: the review, keeping a talk going and the objection read the same in every guide that holds them', () => {
  for (const [heading, files] of SHARED) {
    for (const file of files.slice(1)) assert.equal(section(file, heading), section(files[0], heading), file + ' differs from ' + files[0] + ' in "' + heading + '"');
  }
});

test('every stage that can see a talk end holds the review; the first meeting does not (it is judged in the next stage)', () => {
  for (const stage of STAGES.filter(s => s !== 'first_meeting')) assert.ok(REFS('stage-' + stage + '.md').includes('## ' + REVIEW), stage);
  assert.ok(!REFS('stage-first_meeting.md').includes('## ' + REVIEW));
});

// ---- the first meeting asks what the door can keep -------------------------------------------------------
test('stage first_meeting names every fact the door asks for, asks one question at a time, and explains in the native language', () => {
  const text = REFS('stage-first_meeting.md');
  const asked = readJson('../scripts/first-meeting.json').facts.filter(f => f.ask).map(f => f.key);
  assert.equal(asked.length, 6);
  for (const key of asked) assert.ok(text.includes(key), 'the first meeting never names ' + key);
  assert.ok(/one question at a time/i.test(text) && /never a list/i.test(text), 'one question at a time, never a form');
  assert.ok(/native language/i.test(text), 'she explains in the native language when they are lost');
});

test('stage judging says "about", the calibration until three talks, at most three things, their own sentence, and what is good first', () => {
  const text = REFS('stage-judging.md');
  assert.match(text, /"about"/);
  assert.match(text, /calibrat/);
  assert.match(text, /three talks/);
  assert.match(text, /At most three things/);
  assert.match(text, /own sentence/);
  assert.match(text, /What is already good, first/);
  assert.match(text, /tip/i);
});

test('stage planning names every field of a plan, and leaves the decision to the student', () => {
  const text = REFS('stage-planning.md');
  for (const field of ['minutes_per_day', 'days_per_week', 'focus', 'week', 'why']) assert.ok(text.includes(field) || text.includes(field.replace(/_/g, ' ')), 'planning never names ' + field);
  assert.match(text, /minutes a day/);
  assert.match(text, /cannot agree for them/);
  assert.match(text, /Agree/);
});

test('stage lesson and the weekly text: correct after the talk, recast during it, last time\'s weak point, numbers from Look, no guilt', () => {
  const lesson = REFS('stage-lesson.md');
  assert.match(lesson, /Correct AFTER the talk/);
  assert.match(lesson, /recasting/);
  assert.match(lesson, /last time's weak point/i);
  assert.match(lesson, /correct_when/);
  const week = REFS('week.md');
  for (const field of ['week_start', 'minutes_done', 'minutes_planned', 'days_practised', 'days_planned', 'weaknesses_fell', 'weaknesses_still_appear']) assert.ok(week.includes(field), 'week.md never names ' + field);
  assert.match(week, /One change/i);
  assert.match(week, /Never "you missed"/);
});

// ---- every refusal code has its line -----------------------------------------------------------------------
// The codes the core and the door can return, found in the sources: `why: 'x'`, `refused('path', 'x', ...)`,
// `stop('path', 'x')`, `{ code: 'x' }`, `return 'x'`, `? 'x' :`, `: 'x' }` and `|| 'x'` in the files that make them,
// the run-js.sh answer, and the three that are built as part + '_bad_shape' (written out here, since no grep sees them).
const BUILT_BY_CONCATENATION = ['strengths_bad_shape', 'weaknesses_bad_shape', 'words_bad_shape'];
const CODE_SITES = [
  /why:\s*'([a-z_]{3,})'/g,
  /refused\(\s*'[^']*'\s*,\s*'([a-z_]{3,})'/g,
  /stop\(\s*'[^']*'\s*,\s*'([a-z_]{3,})'\s*\)/g,
  /\bcode:\s*'([a-z_]{3,})'/g,
  /\breturn\s+'([a-z_]{3,})'/g,
  /\?\s*'([a-z_]{3,})'\s*:/g,
  /:\s*'([a-z_]{3,})'\s*[;)\]}]/g,
  /\|\|\s*'([a-z_]{3,})'/g,
  /"why":"([a-z_]{3,})"/g,
];
const SOURCES = ['../core/analysis.mjs', '../core/records.mjs', '../scripts/apply.mjs', '../scripts/lesson.mjs', '../scripts/door.mjs', '../scripts/run-js.sh'];
// Words that look like a code to the patterns above and are not one (a role, a tier, a JSON type, a line's source, a talk's mode).
const NOT_CODES = new Set(['student', 'teacher', 'ling', 'page', 'edit', 'read', 'true', 'false', 'string', 'object', 'array', 'number', 'integer', 'boolean', 'typed', 'device', 'vendor', 'live']);

function codesInSources() {
  const found = new Set(BUILT_BY_CONCATENATION);
  for (const file of SOURCES) {
    const source = file.endsWith('.sh') ? readText(file) : stripComments(readText(file));
    for (const pattern of CODE_SITES) for (const m of source.matchAll(pattern)) if (!NOT_CODES.has(m[1])) found.add(m[1]);
  }
  return found;
}

const lines = parseRefusals(REFS('refusals.md'));
// The stage names are strings the grep cannot tell from a code.
const NOT_REFUSALS = new Set(STAGES);

test('refusal codes: the grep sees the codes it must (a sample from the core, the door and run-js.sh)', () => {
  const found = codesInSources();
  for (const code of ['quote_not_said', 'quote_teacher_line', 'unknown_key', 'level_too_wide', 'plan_day_over_minutes', 'plan_too_many_days', 'tries_spent', 'transcript_gone', 'bad_save', 'busy', 'no_runtime', 'tips_bad_shape', 'not_json', 'unknown_fact_key', 'spoken_not_verbatim']) {
    assert.ok(found.has(code), 'the grep no longer finds ' + code + ': the lock looks at the wrong thing');
  }
});

test('refusal codes: every code the core and the door can return has a line in refusals.md', () => {
  const missing = [...codesInSources()].filter(c => !NOT_REFUSALS.has(c) && !lines[c]);
  assert.deepEqual(missing, [], 'refusals.md has no line for: ' + missing.join(', '));
});

test('refusal codes: no line of refusals.md is for a code that no source returns any more', () => {
  const sources = SOURCES.map(f => readText(f)).join('\n');
  const dead = Object.keys(lines).filter(c => !BUILT_BY_CONCATENATION.includes(c) && !sources.includes("'" + c + "'") && !sources.includes('"' + c + '"'));
  assert.deepEqual(dead, [], 'a line for a dead code: ' + dead.join(', '));
  for (const gone of ['no_grade', 'weakness_only_natural']) assert.ok(!(gone in lines), gone + ' is not a code any more');
});

test('refusal codes: each line is a plain instruction, and the file is one list', () => {
  for (const [code, line] of Object.entries(lines)) {
    assert.ok(line.length >= 12 && line.length <= 330, code + ': ' + line.length + ' characters');
    assert.match(code, /^[a-z]+(_[a-z]+)*$/);
  }
  const all = REFS('refusals.md').split('\n').filter(l => l.startsWith('- '));
  assert.equal(all.length, Object.keys(lines).length, 'a list line that is not "- code: text", or a code twice');
});

// ---- the body of SKILL.md ------------------------------------------------------------------------------------
const skill = readText('../SKILL.md');
const body = skill.slice(skill.indexOf('\n# Lingyu\n'));

test('SKILL.md: the body is short (under 150 lines), names her five tools, and none of the page\'s as hers', () => {
  assert.ok(body.split('\n').length < 150, 'the body has ' + body.split('\n').length + ' lines');
  for (const tool of ['Look', 'Fact', 'Analyse', 'Finding', 'Plan']) assert.ok(body.includes(tool), 'the body never names ' + tool);
  const rules = body.split('\n').filter(l => /^[1-9]\. /.test(l));
  assert.equal(rules.length, 9, 'nine numbered rules');
  assert.match(body, /PageUpdate/);
});

test('SKILL.md: the hidden-tag table names only her tools, and every tag of the page has a row', () => {
  const rows = body.split('\n').filter(l => /^\| \[[a-z-]+\] \|/.test(l));
  assert.deepEqual(rows.map(r => /^\| (\[[a-z-]+\])/.exec(r)[1]), ['[start]', '[after-class]', '[retry]', '[week]', '[objection]']);
  const pageTools = ['Begin', 'End', 'Agree', 'Object', 'View'];
  for (const row of rows) {
    assert.ok(/Look|\[after-class\]/.test(row), row + ' starts from Look');
    for (const t of pageTools) assert.ok(!new RegExp('\\b' + t + '\\b').test(row), row + ' sends her to the page\'s ' + t);
  }
  assert.match(rows.find(r => r.startsWith('| [after-class]')), /Analyse.*Finding/);
  assert.match(rows.find(r => r.startsWith('| [week]')), /week/);
});

test('SKILL.md: it speaks of mistakes, habits and tips, and no longer of grades', () => {
  assert.match(body, /habit/);
  assert.match(body, /tip/);
  assert.ok(!/grade/i.test(skill));
});

// ---- the texts reach her only through the door ---------------------------------------------------------------
test('Look returns the stage\'s text as `guide`, and with week the weekly text as `week_guide`', () => {
  const home = makeHome();
  try {
    const first = home.run('look', {}, { who: 'ling' }).reply;
    assert.equal(first.stage, 'first_meeting');
    assert.equal(first.guide, REFS('stage-first_meeting.md'));
    assert.equal(first.week_guide, undefined, 'no weekly text unless the week was asked for');
    const week = home.run('look', { week: 'true' }, { who: 'ling' }).reply;
    assert.equal(week.week_guide, REFS('week.md'));
  } finally { home.remove(); }
});

test('a refusal comes back to her with `next`, the line of refusals.md for each code, and not to the page', () => {
  const home = makeHome();
  try {
    const ling = home.run('analyse', { session: 'nowhere' }, { who: 'ling' }).reply;
    assert.deepEqual(ling.refused, [{ path: 'session', why: 'unknown_session' }]);
    assert.deepEqual(ling.next, [{ why: 'unknown_session', do: lines.unknown_session }]);
    const page = home.run('end', { talk: 'nowhere' }, { who: 'page' }).reply;
    assert.equal(page.refused[0].why, 'no_open_talk');
    assert.equal(page.next, undefined, 'the page is not the teacher');
    const bad = home.run('fact', { key: 'shoe_size', value: 'x' }, { who: 'ling' }).reply;
    assert.equal(bad.next[0].why, 'unknown_fact_key');
  } finally { home.remove(); }
});
