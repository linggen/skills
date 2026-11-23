// The locks of the door (design F). Each one reads the sources, so a second copy of a decision, or a
// second way in, fails a test instead of waiting for someone to notice.
//   ONE DOOR            only apply.mjs reaches the core's `make`; only store.mjs writes a file.
//   LINES FROM MESSAGES a session record is made in one place, from linesOfTalk: the chat's own rows of a typed talk, or
//                       what the page's Heard kept of a live one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { stripComments, stripStrings } from '../core/test/support.mjs';
import { readText, here } from './support.mjs';

const scriptFiles = () => readdirSync(here('../scripts/')).filter(f => f.endsWith('.mjs')).sort();
const sourceOf = file => stripComments(readText('../scripts/' + file));

// What writes to disk, however it is spelled. store.mjs is the only file allowed any of these.
export const WRITE_CALLS = /\b(writeFile|writeFileSync|appendFile|appendFileSync|rename|renameSync|mkdir|mkdirSync|rm|rmSync|rmdir|rmdirSync|unlink|unlinkSync|copyFile|copyFileSync|cp|cpSync|openSync|open|createWriteStream|truncate|truncateSync|symlink|symlinkSync|link|linkSync|utimesSync|chmodSync)\s*\(/;
export const IMPORTS_THE_CORE = /from\s*['"][^'"]*\/core\/[^'"]*['"]/;
export const IMPORTS_MAKE = /import\s*\{[^}]*\bmake\b[^}]*\}\s*from/;

test('ONE DOOR: only apply.mjs imports the core, and so only apply.mjs can reach `make`', () => {
  for (const file of scriptFiles()) {
    const source = sourceOf(file);
    if (file === 'apply.mjs') {
      assert.ok(IMPORTS_THE_CORE.test(source) && IMPORTS_MAKE.test(source), 'apply.mjs no longer imports make: the lock looks at the wrong thing');
    } else {
      assert.ok(!IMPORTS_THE_CORE.test(source), file + ' imports the core');
      assert.ok(!/\bmake\s*\(/.test(stripStrings(source)), file + ' calls make');
    }
    assert.ok(!/import\s*\(/.test(source), file + ' imports dynamically');
  }
});

test('ONE DOOR: no file but store.mjs writes to disk, and none starts another program', () => {
  for (const file of scriptFiles().filter(f => f !== 'store.mjs')) {
    const code = stripStrings(sourceOf(file));
    assert.ok(!WRITE_CALLS.test(code), file + ' writes to disk: ' + WRITE_CALLS.exec(code));
    assert.ok(!/child_process|\bexecSync\s*\(|\bexecFile(Sync)?\s*\(|\bspawn(Sync)?\s*\(|\bfork\s*\(/.test(code), file + ' starts a program');
  }
});

test('ONE DOOR: store.mjs takes the core\'s validator through apply.mjs (never `make`), and judges every record before it writes', () => {
  const store = sourceOf('store.mjs');
  const fromApply = [...store.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/apply\.mjs'/g)].flatMap(m => m[1].split(',').map(x => x.trim()).filter(Boolean));
  assert.deepEqual(fromApply, ['recordProblem'], 'store.mjs takes nothing else from apply.mjs');
  const commit = store.slice(store.indexOf('export function commit'));
  assert.ok(commit.indexOf('recordProblem(') > 0 && commit.indexOf('recordProblem(') < commit.indexOf('appendRecords('), 'commit judges the records before the first write');
});

test('ONE DOOR: the scan sees what it should', () => {
  for (const bad of ['fs.writeFileSync(f, x)', 'await rename(a, b)', 'fs.openSync(f, "wx")', 'rmSync(f)', 'fs.promises.appendFile(f, x)']) {
    assert.ok(WRITE_CALLS.test(stripStrings(bad)), bad);
  }
  assert.ok(!WRITE_CALLS.test('readFileSync(f)'));
  assert.ok(IMPORTS_MAKE.test("import { view, make, merge } from '../core/index.mjs'"));
  assert.ok(!IMPORTS_MAKE.test("import { view } from '../core/index.mjs'"));
});

test('LINES FROM MESSAGES: a session record is made in one place, from the chat rows or the page\'s heard lines (linesOfTalk)', () => {
  const apply = sourceOf('apply.mjs');
  assert.equal(apply.match(/make\(\s*'session'/g).length, 1, "make('session' must appear exactly once");
  assert.ok(/closeTalk\(openTalk, chat \? chat\.rows : null/.test(apply), 'the one place that makes a session reads the chat rows');
  assert.ok(/lines: kept\.map/.test(apply), 'the lines come from the kept rows');
  for (const file of scriptFiles().filter(f => f !== 'apply.mjs')) assert.ok(!/'session'/.test(sourceOf(file)), file + ' names the session kind');
});

// One answer to "what are the lines of this talk": apply.mjs linesOfTalk, for a typed talk (the chat's rows) and a
// live one (what the page's Heard kept). End (closeTalk) and the open talk's state (talkState) ask it; Analyse and the
// say-quote check read the session record End made from it. No other function reads the rows of a talk or its heard lines.
test('ONE ANSWER TO THE LINES OF A TALK: linesOfTalk alone reads a talk\'s rows or its heard lines; End and the open talk ask it', () => {
  const apply = sourceOf('apply.mjs');
  const body = name => apply.slice(apply.indexOf('function ' + name), apply.indexOf('\n}\n', apply.indexOf('function ' + name)));
  const lines = body('linesOfTalk');
  assert.ok(/keptRows\(/.test(lines) && /rowsOfTalk\(/.test(lines) && /\.heard\b/.test(lines), 'linesOfTalk no longer reads both kinds of talk: the lock looks at the wrong thing');
  const rest = apply.replace(lines, '');
  assert.ok(!/\bkeptRows\(|\browsOfTalk\(/.test(rest), 'a talk\'s rows are read outside linesOfTalk');
  assert.ok(!/\.heard\b/.test(rest), 'a live talk\'s heard lines are read outside linesOfTalk');
  for (const caller of ['closeTalk', 'talkState']) assert.ok(/linesOfTalk\(/.test(body(caller)), caller + ' does not ask linesOfTalk');
  for (const file of scriptFiles().filter(f => !['apply.mjs', 'transcript.mjs'].includes(f))) {
    assert.ok(!/\bkeptRows\(|\browsOfTalk\(|\blinesOf\(/.test(sourceOf(file)), file + ' reads the lines of a talk itself');
  }
});

test('ONE CHOICE OF LAST FINDING: the door shows the view\'s last_finding and chooses none of its own; a grade or a nature is never named here', () => {
  const apply = sourceOf('apply.mjs');
  assert.ok(/v\.last_finding/.test(apply), 'apply.mjs no longer reads the view\'s last_finding: the lock looks at the wrong thing');
  assert.ok(!/last\(\s*findingsOf/.test(apply), 'apply.mjs picks the last finding by itself');
  for (const file of scriptFiles()) assert.ok(!/['"`](wrong|natural|mistake|habit)['"`]/.test(sourceOf(file)), file + ' names a grade or a nature; the core decides it');
});

// ---- one copy of the lesson ---------------------------------------------------------------------
// lesson.mjs is what the Mac's door and the phone both run. The door is only files, the lock and the
// process's arguments, so it reaches the lesson through lesson.mjs and the files through store.mjs, nothing else.
const importsOf = file => Array.from(sourceOf(file).matchAll(/(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]/g)).map(m => m[1]);

test('ONE LESSON: door.mjs imports only the lesson and the store (and no node: module but its own process)', () => {
  assert.deepEqual(importsOf('door.mjs').sort(), ['./lesson.mjs', './store.mjs']);
});

test('ONE LESSON: the stage guide and the `next` lines of a refusal are attached in lesson.mjs and nowhere else', () => {
  assert.ok(/guide_kept/.test(sourceOf('lesson.mjs')) && /\.next\s*=/.test(sourceOf('lesson.mjs')), 'lesson.mjs no longer attaches them: the lock looks at the wrong thing');
  for (const file of scriptFiles().filter(f => f !== 'lesson.mjs')) {
    assert.ok(!/guide_kept|week_guide|\.next\s*=(?!=)/.test(sourceOf(file)), file + ' attaches a guide or a next line');
  }
});

// ---- what a live talk used: one shape, kept and never read ---------------------------------------
// The shape of a session record's `usage` is decided in core/records.mjs (isUsage, USAGE_TOKENS) and nowhere else; the
// page's names for the same numbers (live.mjs USAGE_FIELDS) are held equal here, since live.mjs imports nothing.
// It is the page's word, so nothing may depend on it: no gate and no judgement of the core or the lesson reads it.
test('USAGE: the page\'s token names are the record\'s (one list, two files, held equal), and the split is a subset of them', async () => {
  const { USAGE_FIELDS, USAGE_SPLIT } = await import('../scripts/live.mjs');
  const { USAGE_TOKENS } = await import('../core/index.mjs');
  assert.deepEqual([...USAGE_FIELDS], [...USAGE_TOKENS]);
  assert.ok(USAGE_SPLIT.every(k => USAGE_TOKENS.includes(k)));
});

test('USAGE: only records.mjs decides the shape (isUsage), only apply.mjs passes it on, and no judgement, gate or view reads it', () => {
  const records = stripComments(readText('../core/records.mjs'));
  assert.ok(/export const isUsage/.test(records) && /USAGE_TOKENS/.test(records), 'records.mjs no longer declares the usage: the lock looks at the wrong thing');
  for (const file of readdirSync(here('../core/')).filter(f => f.endsWith('.mjs') && f !== 'records.mjs' && f !== 'index.mjs')) {
    assert.ok(!/usage/i.test(stripComments(readText('../core/' + file))), 'core/' + file + ' reads or names the usage');
  }
  assert.ok(/export \{[^}]*\bisUsage\b[^}]*\} from '\.\/records\.mjs'/.test(readText('../core/index.mjs')), 'the core\'s door gives isUsage');
  const readers = scriptFiles().filter(f => /\busage\b/.test(stripStrings(sourceOf(f))));
  assert.deepEqual(readers, ['apply.mjs', 'live.mjs'], 'a file reads the usage that should not');
  const apply = sourceOf('apply.mjs');
  assert.equal((apply.match(/isUsage\(/g) || []).length, 1, 'one call decides whether a usage is of the shape');
  // The only `.usage` it writes is the argument it is handed and the answer of usageOf: a pass-through, never a field read.
  assert.deepEqual(stripStrings(apply).match(/\b\w+\.usage\b/g), ['args.usage', 'used.usage'], 'apply.mjs reads a usage by field: nothing may depend on it');
  assert.ok(!/usage\.(replies|prompt|response|total|model)/.test(apply));
});
