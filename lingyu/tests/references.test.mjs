// The teacher's texts are held to the code they describe (design C, step 3): the stages the door can
// name are exactly the stage files, every refusal code has its line, the body of SKILL.md stays short and
// names her tools, and the texts reach her only through the door's replies (she has no Read tool).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STAGES } from '../scripts/apply.mjs';
import { readLadders } from '../scripts/ladder-files.mjs';
import { parseRefusals, stageGuide } from '../scripts/lesson.mjs';
import { GUIDE_ROOM_BYTES, utf8Length } from '../scripts/budget.mjs';
import { stripComments } from '../core/test/support.mjs';
import { readText, readJson, here } from './support.mjs';
import { makeHome } from './door-support.mjs';

const referenceFiles = () => readdirSync(here('../references/'), { withFileTypes: true }).filter(entry => entry.isFile()).map(entry => entry.name).sort();
const REFS = name => readText('../references/' + name);
// A track with a lesson of its own names its talk rules in its ladder (`lesson.guide`): that file is a reference too, and adding a track adds no line here.
const guidesOfLadders = () => Object.values(readLadders(fileURLToPath(here('../references/')))).map(l => l.lesson?.guide).filter(Boolean);

// ---- the stages are the files ----------------------------------------------------------------------
test('the closed set of stages is exactly the stage files of references/, plus the persona, the shared talk rules, the weekly text and the refusals', () => {
  assert.deepEqual(referenceFiles(), STAGES.map(s => 'stage-' + s + '.md').concat('free-talk.md', 'opening.md', 'opening-first.md', 'persona.md', 'refusals.md', 'talk.md', 'talk-practice.md', 'week.md', ...guidesOfLadders().map(g => g + '.md')).sort());
});

test('every reference text is real text: not empty, one trailing newline, no placeholder, a streak only to refuse it', () => {
  for (const file of referenceFiles()) {
    const text = REFS(file);
    assert.ok(text.length > 400, file + ' is too thin');
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), file + ' ends with one newline');
    assert.ok(!/TODO|TBD|FIXME|lorem/i.test(text), file + ' has a placeholder');
  }
});

// What is still forbidden in what she is given: a streak, and counting days as a game (打卡, 连续, "in a row"), except to refuse it.
// ("missed", "you missed" and the like are NOT forbidden: the persona has her reproach a missed lesson.)
const STREAKISH = /streak|in a row|打卡|连续/i;
test('LOCK: no streak, "in a row", 打卡 or 连续 in her texts (the references, SKILL.md, the voice\'s own lines) except in a sentence that refuses it', () => {
  const texts = referenceFiles().map(f => [f, REFS(f)]).concat([['SKILL.md', readText('../SKILL.md')], ['scripts/live.mjs', stripComments(readText('../scripts/live.mjs'))]]);
  for (const [name, text] of texts) {
    for (const sentence of text.split(/[.\n]/)) if (STREAKISH.test(sentence)) assert.match(sentence, /\b(never|no|not)\b/i, name + ' speaks of a streak as a good: ' + sentence);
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
const OBJECTION = 'If they say the judgement is wrong (the hidden tag [objection])';
const SHARED = [
  [REVIEW, ['stage-judging.md', 'stage-planning.md', 'stage-proposed.md', 'stage-lesson.md']],
  [OBJECTION, ['stage-planning.md', 'stage-proposed.md', 'stage-lesson.md']],
];

test('shared passages: the review and the objection read the same in every guide that holds them', () => {
  for (const [heading, files] of SHARED) {
    for (const file of files.slice(1)) assert.equal(section(file, heading), section(files[0], heading), file + ' differs from ' + files[0] + ' in "' + heading + '"');
  }
});

// ---- the talk rules: ONE text, shared by three stages ------------------------------------------------------------------------
const TALK_STAGES = ['lesson', 'proposed', 'planning'];
test('LOCK: each lesson mode gets exactly one shared talk guide through the stage marker', () => {
  const heading = '## Keeping a talk going';
  for (const stage of STAGES) {
    const file = REFS('stage-' + stage + '.md');
    const marks = file.split('{{talk}}').length - 1;
    assert.equal(marks, TALK_STAGES.includes(stage) ? 1 : 0, stage + ': the mark');
    assert.ok(!file.includes(heading), stage + ' writes the talk rules out');
    const guide = stageGuide(stage, { references: Object.fromEntries(referenceFiles().map(f => [f.slice(0, -3), REFS(f)])) });
    assert.ok(!guide.includes('{{'), stage + ' keeps a mark');
    assert.equal(guide.split(heading).length - 1, TALK_STAGES.includes(stage) ? 1 : 0, stage + ': the talk rules in its guide');
    if (TALK_STAGES.includes(stage)) {
      assert.ok(guide.includes(REFS('talk-practice.md').trim()), stage);
      const course = card => stageGuide(stage, { references: Object.fromEntries(referenceFiles().map(f => [f.slice(0, -3), REFS(f)])) }, card);
      for (const [card, opening, other] of [[{}, 'opening.md', 'opening-first.md'], [{ briefing: {} }, 'opening-first.md', 'opening.md']]) {
        const text = course(card);
        assert.ok(text.includes(REFS('talk.md').replace('{{opening}}\n', () => REFS(opening)).trim()) && !text.includes(heading), stage);
        assert.ok(!text.includes(REFS(other).trim()) && !text.includes('{{'), stage + ' has one opening');
      }
    }
  }
  assert.ok(REFS('talk-practice.md').startsWith(heading));
  assert.equal(REFS('talk.md').split('{{').length - 1, 1, 'the one mark of talk.md is the opening');
  for (const other of ['persona.md', 'week.md', 'refusals.md']) assert.ok(!REFS(other).includes('{{talk}}'), other);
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

test('stage lesson and the weekly text: last time\'s weak point, correct_when, numbers from Look, days and homework as facts', () => {
  const lesson = stageGuide('lesson', { references: Object.fromEntries(referenceFiles().map(f => [f.slice(0, -3), REFS(f)])) });
  assert.match(lesson, /last time's weak point/i);
  assert.match(lesson, /correct_when/);
  assert.match(lesson, /Days away are a fact you may use if shown/);
  assert.ok(!/Nobody here counts days|you missed/i.test(lesson));
  const week = REFS('week.md');
  for (const field of ['week_start', 'minutes_done', 'minutes_planned', 'days_practised', 'days_planned', 'weaknesses_fell', 'weaknesses_still_appear']) assert.ok(week.includes(field), 'week.md never names ' + field);
  assert.match(week, /One change/i);
  assert.match(week, /Never a streak/);
  assert.ok(!/Never "you missed"/.test(week));
});

// ---- the persona: ONE text, in front of both models -------------------------------------------------------------------------
const persona = REFS('persona.md');
const personaSentences = persona.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
// Every file of lingyu/ (not node_modules), as text.
function allFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    if (name === 'node_modules' || name === '.git') return [];
    const file = join(dir, name);
    return statSync(file).isDirectory() ? allFiles(file) : [file];
  });
}
const SKILL_DIR = fileURLToPath(here('../'));
const everything = allFiles(SKILL_DIR).filter(f => /\.(md|mjs|js|json|html|css|sh)$/.test(f)).map(f => [f, readFileSync(f, 'utf8')]);

test('LOCK: no second copy of the persona: its sentinel sentences are found once in lingyu/, in persona.md', () => {
  const sentinels = [personaSentences[0], personaSentences.find(s => /answer in kind/.test(s)), personaSentences.find(s => /swear word/.test(s)), personaSentences.find(s => /part meant for practice/.test(s))];
  assert.ok(sentinels.every(Boolean) && sentinels.every(s => s.length > 40), 'the sentinels are real sentences');
  assert.match(sentinels[0], /^A teacher here is not customer service/);
  for (const sentinel of sentinels) {
    const holders = everything.filter(([, text]) => text.includes(sentinel)).map(([file]) => file.slice(SKILL_DIR.length));
    assert.deepEqual(holders, ['references/persona.md'], 'the sentence "' + sentinel.slice(0, 40) + '..." is held by ' + holders.join(', '));
  }
});

test('SKILL.md\'s "How you teach" is a pointer to the persona, and its body holds none of it', () => {
  const how = body.slice(body.indexOf('## How you teach'), body.indexOf('## How you work'));
  assert.match(how, /persona\.md/);
  assert.ok(how.split('\n').length < 8, 'a pointer, not a second persona');
  assert.ok(!/reproach|customer service|snaps back/i.test(body), 'doctrine written in SKILL.md');
});

// ONE LING, ONE APP. She is the same person in every app, and the engine says who: a skill writes what is taught here and how, never
// who she is. The phone's voice is told it by the phone itself; tools/phone/identity.md is only before the phone's typed teacher's prompt.
test('LOCK: nothing the skill tells a model says who Ling is: not SKILL.md, not a reference, not the voice\'s lesson', () => {
  const WHO = /\byou are (?:still |called |named )?(?:Ling\b|灵|a (?:language )?teacher|an? (?:AI|assistant))|\bI(?:'m| am) Ling\b|who you are|我(?:是|叫)灵|你(?:是|叫)灵/i;
  const told = [['SKILL.md', body], ...referenceFiles().map(f => [f, REFS(f)]), ['live.mjs', stripComments(readText('../scripts/live.mjs'))], ['lesson.mjs', stripComments(readText('../scripts/lesson.mjs'))]];
  for (const [file, text] of told) assert.ok(!WHO.test(text), file + ' says who she is: ' + (WHO.exec(text) || [''])[0]);
  assert.match(readText('../tools/phone/identity.md'), WHO, 'the lock knows such a sentence when it sees one');
  assert.ok(!told.some(([, text]) => /never say that you (?:have )?saved/i.test(text)), 'with her text side she may say it once it succeeded');
});

test('the persona holds the teacher: she leads and pushes, reproaches, the bound is lawful and reasonable, she never trades insults, and she corrects by part', () => {
  assert.ok(persona.split(/\s+/).length < 450, 'about 250 to 400 words: ' + persona.split(/\s+/).length);
  assert.ok(!/^#|^\s*[-*] |\*\*|\|/m.test(persona), 'no markup: it is spoken as well as read');
  for (const part of [/not customer service/, /you lead/, /never begin by asking what the student wants/, /Ask for the homework in the review/, /give them work/, /reproach/, /plainly/, /on record/, /Never invent a day, a score, a mistake or an exact level/, /"about"/, /never at who the person is/, /where they are from, their sex, age, religion, disability or looks/, /No threats, nothing sexual/, /never a swear word or foul language in any language/, /never answer in kind/, /Stop the drill/, /you can hear that they are upset/, /smaller or end the lesson/, /same standard/, /tiredness and frustration/, /In free talk/, /correct on the spot/, /ask for the sentence again/, /after class/, /not a mistake/, /No streaks/, /their own language/, /first meeting/]) {
    assert.match(persona, part);
  }
  // No limit of her own that the builder did not ask for.
  assert.ok(!/guilt|feel bad|never make|you missed/i.test(persona));
});

test('Look\'s guide is the persona then the stage guide, for every stage; the longest one and the week guide still fit the reply\'s room', () => {
  const references = Object.fromEntries(referenceFiles().map(f => [f.slice(0, -3), REFS(f)]));
  let longest = 0;
  for (const stage of STAGES) {
    const guide = persona.trim() + '\n\n' + stageGuide(stage, { references });
    assert.ok(guide.startsWith(persona.trim() + '\n\n# Stage'), stage);
    longest = Math.max(longest, utf8Length(guide));
  }
  assert.ok(longest + utf8Length(REFS('week.md')) + 2_000 < GUIDE_ROOM_BYTES, 'persona + longest guide + week guide: ' + (longest + utf8Length(REFS('week.md'))) + ' of ' + GUIDE_ROOM_BYTES);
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
// Words that look like a code to the patterns above and are not one (a role, a tier, a JSON type, a line's source, a talk's mode, a guide's part, which lesson of a course, the reason a record is held: core heldReason, never a refusal).
const NOT_CODES = new Set(['student', 'teacher', 'ling', 'page', 'edit', 'read', 'true', 'false', 'string', 'object', 'array', 'number', 'integer', 'boolean', 'typed', 'device', 'vendor', 'live', 'talk', 'opening', 'first', 'taken', 'open', 'more', 'unknown_value']);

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
  assert.equal(rules.length, 6, 'six numbered rules');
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
    assert.equal(first.guide, REFS('persona.md').trim() + '\n\n' + REFS('stage-first_meeting.md'), 'the persona, then the stage guide');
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

// ---- the teacher-led lesson: the shape is one text, in talk.md ---------------------------------------------------------------
test('the practice fallback still leads with homework, then review, practice and free talk', () => {
  const talk = REFS('talk-practice.md');
  const shape = talk.slice(talk.indexOf('## The shape of a lesson'));
  assert.ok(shape.length > 500, 'talk.md has the section');
  for (const part of [/open the lesson yourself/, /Homework first/, /"not checked\s+yet"/, /is not done is not fine/, /short review of last time/, /Say today's aim and length/, /practice part/, /Say aloud that it is practice/, /Correct on the spot, and you\s+may ask for the sentence again/, /Free talk in the rest: recast only/,
    /say today's aim once/, /take their subject and still lead it/, /\[wrap-up\]/, /one\s+to three small tasks/, /tell the student to press End/, /Say that\s+something is saved only after it succeeded/, /no aim \(a first meeting, a first review\)/]) assert.match(shape, part);
  for (const file of referenceFiles().filter(f => f.startsWith('stage-'))) assert.ok(!REFS(file).includes('## The shape of a lesson'), file + ' writes the shape out');
  assert.ok(!/Stop near the planned minutes/.test(REFS('stage-lesson.md')), 'the close is the wrap-up\'s now');
  assert.ok(!/without announcing a drill|Do not announce the drill/.test(talk), 'the practice part is named');
});

test('the judging guide has its short talk section; planning holds them to an agreed plan; proposed leaves agreeing to them', () => {
  assert.match(REFS('stage-judging.md'), /## Keeping them talking[\s\S]*so the review has material/);
  const planning = REFS('stage-planning.md');
  assert.match(planning, /Once a plan is agreed, you hold them to it/);
  assert.ok(!/what happens if they skip a day/.test(planning));
  const proposed = REFS('stage-proposed.md');
  assert.match(proposed, /Whether to agree is the student's free choice: do not hurry them/);
  assert.ok(!/Never pressure|what happens if they do not\s+start/.test(proposed));
});
