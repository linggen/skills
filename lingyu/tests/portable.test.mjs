// The pure files of the door run in JavaScriptCore on the phone as well as in node: they import only
// each other and the core, and use no clock, no random source and nothing node-only. The scan is the
// core's own (lingyu/core/test/support.mjs), so there is one list of what is not portable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripComments, stripStrings, NODE_ONLY_OR_NONPORTABLE } from '../core/test/support.mjs';
import { readText } from './support.mjs';

export const PURE = ['transcript.mjs', 'apply.mjs', 'budget.mjs', 'lesson.mjs', 'live.mjs'];
// live.mjs imports nothing at all: the page and the phone take it alone (tests/live.test.mjs holds that too).
const IMPORTS_NOTHING = ['live.mjs'];
const ALLOWED_IMPORT = /^(\.\/(transcript|apply|budget|lesson|live)\.mjs|\.\.\/core\/index\.mjs)$/;

for (const file of PURE) {
  test(file + ': no node: import, no clock, no random source, nothing node-only', () => {
    const source = stripComments(readText('../scripts/' + file));
    const specifiers = Array.from(source.matchAll(/(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]/g)).map(m => m[1]);
    for (const s of specifiers) assert.match(s, ALLOWED_IMPORT, file + ' imports ' + s);
    if (IMPORTS_NOTHING.includes(file)) assert.deepEqual(specifiers, [], file + ' imports');
    assert.ok(!/\bimport\s*\(/.test(source) && !/\bimport\s*['"]/.test(source), file + ' imports in a way the scan cannot see');
    const code = stripStrings(source);
    for (const [pattern, name] of NODE_ONLY_OR_NONPORTABLE) assert.ok(!pattern.test(code), file + ' uses ' + name);
  });
}

test('the portability scan sees what it should', () => {
  const bad = stripStrings(stripComments("import fs from 'node:fs'; const t = Date.now(); // fine"));
  assert.ok(NODE_ONLY_OR_NONPORTABLE.some(([p]) => p.test(bad)));
  assert.ok(!ALLOWED_IMPORT.test('node:fs'));
});

test('the pure list is closed: what a pure file imports is a pure file or the core, and lesson.mjs is on the list', () => {
  assert.ok(PURE.includes('lesson.mjs'));
  for (const file of PURE) {
    const source = stripComments(readText('../scripts/' + file));
    for (const m of source.matchAll(/(?:import|export)\s[^;]*?from\s*['"]\.\/([a-z]+\.mjs)['"]/g)) assert.ok(PURE.includes(m[1]), file + ' imports ' + m[1] + ', which is not on the list');
  }
});
