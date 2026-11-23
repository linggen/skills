import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coreFiles, readText, stripComments, stripStrings, NODE_ONLY_OR_NONPORTABLE } from './support.mjs';

const code = file => stripStrings(stripComments(readText('../' + file)));

const PORTABLE = ['records.mjs', 'scales.mjs', 'view.mjs', 'analysis.mjs', 'weaknesses.mjs', 'say.mjs'];

test('the core has exactly the files of the design', () => {
  assert.deepEqual(coreFiles(), ['analysis.mjs', 'index.mjs', 'records.mjs', 'say.mjs', 'scales.mjs', 'view.mjs', 'weaknesses.mjs']);
});

// ---- lock 2: only records.mjs builds a log record ---------------------------------------------
const BUILDS_A_RECORD = [
  /(^|[^.\w$])kind\s*[:,}]/m, // { kind: ... } or { kind, ... }
  /['"`]kind['"`]\s*:/, // { 'kind': ... }
  /\.kind\s*=(?!=)/, // x.kind = ...
  /\[\s*['"`]kind['"`]\s*\]\s*=(?!=)/, // x['kind'] = ...
];

test('lock 2: no file but records.mjs builds an object with a kind field', () => {
  for (const file of coreFiles().filter(f => f !== 'records.mjs')) {
    const source = stripComments(readText('../' + file));
    for (const pattern of BUILDS_A_RECORD) assert.ok(!pattern.test(source), file + ' builds a record by hand: ' + pattern);
  }
});

test('lock 2 sees what it should: records.mjs itself does build records', () => {
  const source = stripComments(readText('../records.mjs'));
  assert.ok(BUILDS_A_RECORD.some(p => p.test(source)));
});

// ---- lock 3: the portable files run in JavaScriptCore -----------------------------------------
test('lock 3: portable files import only each other, never node: or a package', () => {
  for (const file of PORTABLE.concat('index.mjs')) {
    const source = stripComments(readText('../' + file));
    const specifiers = Array.from(source.matchAll(/(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]/g)).map(m => m[1]);
    for (const s of specifiers) assert.match(s, /^\.\/[a-z]+\.mjs$/, file + ' imports ' + s);
    assert.ok(!/\bimport\s*\(/.test(source), file + ' imports dynamically');
    assert.ok(!/\bimport\s*['"]/.test(source), file + ' has a bare import');
  }
});


test('lock 3: portable files use no Node-only global, no clock, no random source', () => {
  for (const file of PORTABLE) {
    const source = code(file);
    for (const [pattern, name] of NODE_ONLY_OR_NONPORTABLE) assert.ok(!pattern.test(source), file + ' uses ' + name);
  }
});

test('lock 3 sees what it should: the same scan finds these in a bad snippet', () => {
  const bad = stripStrings(stripComments("import fs from 'node:fs'; const t = Date.now(); const r = Math.random(); // fine"));
  const found = NODE_ONLY_OR_NONPORTABLE.filter(([pattern]) => pattern.test(bad)).map(([, name]) => name);
  assert.equal(found.length, 3);
});

// ---- the views build no sentence and keep no streak ---------------------------------------------
test('view.mjs holds no string with a space in it: it builds facts, not sentences', () => {
  // An error message for the developer (`throw new TypeError('...')`) is not a sentence for the student.
  const source = stripComments(readText('../view.mjs')).replace(/throw new \w+\('(?:[^'\\\n]|\\.)*'\);/g, 'throw;');
  const strings = Array.from(source.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)).map(m => m[1]);
  assert.ok(strings.length > 5);
  assert.deepEqual(strings.filter(s => s.includes(' ')), []);
});

test('no streak and no counter of missed days anywhere in the core', () => {
  for (const file of coreFiles()) {
    assert.ok(!/streak|missed|lapse|overdue|skipped/i.test(stripComments(readText('../' + file))), file);
  }
});

// ---- the nature of a weak point is decided in one place ---------------------------------------
// A key is a `mistake` or a `habit` (weaknesses.mjs); how many quotes it needs and how its trend is
// counted follow from that. Only weaknesses.mjs spells the two words; analysis.mjs and view.mjs ask it.
// And no file knows a "grade": whether a sentence is a mistake or only less standard is the position
// in the answer (weaknesses or tips), not a field.
test('natures: only weaknesses.mjs names them, so one file decides what a weak point needs and how its trend counts', () => {
  const declared = stripComments(readText('../weaknesses.mjs'));
  assert.ok(/'mistake'/.test(declared) && /'habit'/.test(declared), 'weaknesses.mjs no longer names the natures: the lock looks at the wrong thing');
  for (const file of coreFiles().filter(f => f !== 'weaknesses.mjs')) {
    assert.ok(!/['"`](mistake|habit)['"`]/.test(stripComments(readText('../' + file))), file + ' names a nature');
  }
});

test('natures: every declared key has one, and the numbers come from the one table', () => {
  const source = stripComments(readText('../weaknesses.mjs'));
  assert.ok(!/\bentry\(/.test(source), 'a key is declared with mistake(...) or habit(...), never without a nature');
  assert.ok(/QUOTES_NEEDED/.test(source));
  // Whether a weak point has enough quotes is asked of weaknesses.mjs (quotesNeeded), not compared with a number elsewhere.
  assert.ok(!/quotes\.length\s*>=\s*(MIN_QUOTES|[0-9])/.test(stripComments(readText('../analysis.mjs'))), 'analysis.mjs compares a quote count with a number itself');
  assert.ok(/quotesNeeded\(/.test(stripComments(readText('../analysis.mjs'))), 'analysis.mjs no longer asks quotesNeeded: the lock looks at the wrong thing');
});

test('no grade: no core file names the old field or its refusal codes', () => {
  for (const file of coreFiles()) {
    const code = stripComments(readText('../' + file));
    assert.ok(!/grade|no_grade|weakness_only_natural/i.test(code), file + ' still speaks of a grade');
  }
});

// ---- evidence is judged where a finding is read, by the gate's own test ----------------------------
// A quote is real when a student's line holds it (`holds`, analysis.mjs). view.mjs asks analysis.mjs's proofOf; no
// other file spells that test, and merge (records.mjs) judges no evidence, so the log is the same on every device.
test('proof: one test of a quote, in analysis.mjs; view.mjs asks it, records.mjs knows nothing of it', () => {
  const analysis = stripComments(readText('../analysis.mjs'));
  assert.ok(/const holds = /.test(analysis) && /proofOf\(/.test(analysis), 'analysis.mjs no longer has the test: the lock looks at the wrong thing');
  for (const file of coreFiles().filter(f => f !== 'analysis.mjs')) {
    assert.ok(!/function sentencesOf\b/.test(stripComments(readText('../' + file))), file + ' has its own way to find a quote in a line');
  }
  const view = stripComments(readText('../view.mjs'));
  assert.ok(/import \{[^}]*\bproofOf\b[^}]*\} from '\.\/analysis\.mjs'/.test(view), 'view.mjs does not ask proofOf');
  assert.ok(!/sentencesOf|\.lines\[/.test(view), 'view.mjs reads a talk\'s lines to judge a quote itself');
  assert.ok(!/proof|proven|analysis\.mjs/.test(stripComments(readText('../records.mjs'))), 'merge judges evidence');
});

// ---- where a line's words came from ------------------------------------------------------------------
// The closed set of sources is records.mjs's (LINE_SOURCES, sourceOf, isVerbatim); which claim a line may carry is
// analysis.mjs's `verbatimFault`, asked by the gate (locateQuote) and by the re-check at read (quoteIsReal). No other
// core file names a source or the refusal, so a second rule cannot grow beside the first.
test('line source: one closed set in records.mjs, one rule in analysis.mjs, asked by the gate and by the proof', () => {
  const records = code('records.mjs');
  assert.ok(/LINE_SOURCES = Object\.freeze/.test(records) && /export const isVerbatim/.test(stripComments(readText('../records.mjs'))), 'records.mjs no longer holds the set: the lock looks at the wrong thing');
  const analysis = stripComments(readText('../analysis.mjs'));
  assert.equal((analysis.match(/'spoken_not_verbatim'/g) || []).length, 1, 'the refusal code is written once');
  assert.equal((analysis.match(/\bisVerbatim\(/g) || []).length, 2, 'isVerbatim is asked by the rule and by the request\'s mark only');
  const fn = name => analysis.slice(analysis.indexOf('function ' + name), analysis.indexOf('\n}\n', analysis.indexOf('function ' + name)));
  assert.ok(/verbatimFault\(/.test(fn('locateQuote')), 'the gate does not ask the rule');
  assert.ok(/verbatimFault\(/.test(fn('quoteIsReal')), 'the proof at read does not ask the rule');
  for (const file of coreFiles().filter(f => !['records.mjs', 'analysis.mjs', 'index.mjs'].includes(f))) {
    const source = stripComments(readText('../' + file));
    assert.ok(!/spoken_not_verbatim|\bsrc\b|'vendor'|isVerbatim/.test(source), file + ' decides about a line\'s source');
  }
});
