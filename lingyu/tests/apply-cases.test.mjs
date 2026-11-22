// apply-cases.json: the verbs through lesson.mjs, run in node, in JavaScriptCore (the modules), and against the phone bundle
// (in a bare node context and in JavaScriptCore), so every runtime is held to the same cases. Then a view on a log of 2000 records, timed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { runCases, moduleApi, bundleApi } from './apply-runner.mjs';
import { buildCases, casesText } from './apply-cases-build.mjs';
import { bigLog } from './big-log.mjs';
import { buildPhoneBundle, esbuildOf, lessonFiles } from '../tools/phone-bundle.mjs';
import { VERBS } from '../scripts/apply.mjs';
import { stripComments, stripStrings, NODE_ONLY_OR_NONPORTABLE } from '../core/test/support.mjs';
import { readText, readJson } from './support.mjs';

const JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc';
const script = fileURLToPath(new URL('./jsc-apply-run.sh', import.meta.url));
const file = readJson('./apply-cases.json');
const stepCount = file.scenarios.reduce((n, s) => n + s.steps.length, 0);
const noJsc = existsSync(JSC) ? false : 'no jsc on this machine';
const built = await esbuildOf();
const noBundle = !built ? 'no esbuild on disk (tools/phone/node_modules)' : noJsc;

test('the case file is what the fixtures make: it cannot drift from core/fixtures', () => {
  assert.equal(readText('./apply-cases.json'), casesText(), 'run: node lingyu/tests/apply-cases-build.mjs --write');
  assert.deepEqual(file, buildCases());
});

test('the cases hold every verb of the door, the five of the teacher and the page\'s alike, and both languages', () => {
  const used = new Set(file.scenarios.flatMap(s => s.steps.map(x => x.verb)));
  assert.deepEqual([...used].sort(), Object.keys(VERBS).sort());
  assert.equal(file.scenarios.length, 2);
  assert.ok(stepCount >= 50);
  for (const step of file.scenarios.flatMap(s => s.steps)) assert.ok(Object.keys(step.expect).length >= 1, step.name + ' expects nothing');
});

test('LOCK: the runner runs in JavaScriptCore too (no node: import, no clock, nothing node-only); the harness, which times, imports only the runner', () => {
  for (const [name, imports] of [['apply-runner.mjs', /^\.\.\/scripts\/lesson\.mjs$/], ['jsc-apply-harness.mjs', /^\.\/apply-runner\.mjs$/]]) {
    const source = stripComments(readText('./' + name));
    for (const m of source.matchAll(/(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]/g)) assert.match(m[1], imports, name + ' imports ' + m[1]);
    if (name !== 'apply-runner.mjs') continue;
    const code = stripStrings(source);
    for (const [pattern, what] of NODE_ONLY_OR_NONPORTABLE) assert.ok(!pattern.test(code), name + ' uses ' + what);
  }
});

const modules = moduleApi({ ...lessonFiles() });
test('node, through the modules: every step passes', () => {
  const results = runCases(file, modules);
  assert.equal(results.length, stepCount);
  assert.deepEqual(results.filter(r => !r.ok), []);
});

test('the runner fails what is wrong: a changed expectation is a failed step, a throw is a failed step', () => {
  const wrong = JSON.parse(JSON.stringify(file));
  wrong.scenarios[0].steps[0].expect['reply.stage'] = 'lesson';
  wrong.scenarios[0].steps[1].verb = 'look\u0000';
  const failed = runCases(wrong, moduleApi(lessonFiles())).filter(r => !r.ok);
  assert.ok(failed.some(r => /reply\.stage: expected "lesson", got "first_meeting"/.test(r.why)));
  assert.ok(failed.length >= 1);
});

test('JavaScriptCore, through the modules: every step passes', { skip: noJsc }, () => {
  const run = spawnSync('/bin/sh', [script, 'modules'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.ok(run.stdout.includes('jsc modules: ' + stepCount + ' of ' + stepCount + ' steps pass'), run.stdout);
});

// ---- the bundle ----------------------------------------------------------------------------------------------------
const out = built ? mkdtempSync(join(tmpdir(), 'lingyu-cases-')) : null;
const bundle = built ? await buildPhoneBundle({ out }) : null;

test('the phone bundle, in a bare node context: every step passes', { skip: built ? false : noBundle }, () => {
  const context = vm.createContext({});
  vm.runInContext(readFileSync(bundle.rules, 'utf8'), context);
  const results = runCases(file, bundleApi(context.Lingyu));
  assert.deepEqual(results.filter(r => !r.ok), []);
  assert.equal(results.length, stepCount);
});

test('the phone bundle, in JavaScriptCore: every step passes', { skip: noBundle }, () => {
  const run = spawnSync('/bin/sh', [script, 'bundle', bundle.rules], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.ok(run.stdout.includes('jsc bundle: ' + stepCount + ' of ' + stepCount + ' steps pass'), run.stdout);
});

// ---- 2000 records ---------------------------------------------------------------------------------------------------
const big = bigLog(2000);

test('a log of 2000 records: its view is whole and proven, in node', () => {
  const api = moduleApi(lessonFiles());
  api.open({ log: big.text });
  const reply = api.call('view', { for: 'page' }, { now: '2026-11-09T00:00:00.000Z', device: 'phone-time', utcOffsetMinutes: 0, language: 'en', salt: 'ab', chats: {} }).reply;
  assert.equal(reply.ok, true);
  assert.equal(big.records.length, 2000);
  assert.deepEqual(reply.unproven, []);
  assert.equal(reply.stage, 'planning');
});

test('JavaScriptCore: open and a view on a log of 2000 records, timed (the numbers are printed)', { skip: noBundle }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'lingyu-big-'));
  try {
    const log = join(dir, 'log.jsonl');
    writeFileSync(log, big.text);
    const lines = [];
    for (const args of [['time-bundle', bundle.rules, log], ['time-modules', log]]) {
      const run = spawnSync('/bin/sh', [script, ...args], { encoding: 'utf8' });
      assert.equal(run.status, 0, run.stdout + run.stderr);
      const hit = /open (\d+) ms, view (\d+) ms, total (\d+) ms, (\d+) log lines, (\d+) characters, stage (\w+)/.exec(run.stdout);
      assert.ok(hit, run.stdout);
      assert.equal(hit[6], 'planning');
      assert.ok(Number(hit[3]) < 20000, 'a phone has to answer in seconds: ' + run.stdout);
      lines.push(run.stdout.trim());
    }
    console.log(lines.join('\n'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test.after(() => { if (out) rmSync(out, { recursive: true, force: true }); });
