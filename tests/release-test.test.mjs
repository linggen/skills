// Every app brings its own release tests: an app folder with a SKILL.md has a release-test.json at its root, and so
// does this repo (its repo-wide tests). The engine's release test (linggen scripts/gate/parts.sh, `just
// release-test`) discovers every one and runs what it declares; a missing journey is declared with `run: null` and
// a `gap` saying why, so it shows as a GAP instead of passing unseen.
//
// The shape is decided by the engine's parts.sh (parts_shape_errors) — this checks the same rules here, so a bad
// declaration fails before it ships; change both together.
//
//   node --test tests/release-test.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPS = fs.readdirSync(ROOT).filter(d => fs.existsSync(path.join(ROOT, d, 'SKILL.md'))).sort();

const KINDS = ['logic', 'journey'];
const WHERE = ['host', 'vm', 'sim', 'pair'];
const LANES = ['host-checks', 'playbot', 'first-install', 'upgrade', 'phone'];

/** Every problem of one declaration, as text; [] when it is sound. */
export function shapeErrors(decl, part) {
  const errs = [];
  if (decl.part !== part) errs.push(`part is ${JSON.stringify(decl.part)}, not "${part}"`);
  if (!Array.isArray(decl.tests) || decl.tests.length === 0) return [...errs, 'tests is not a non-empty list'];
  const ids = decl.tests.map(t => t.id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) errs.push(`test id ${JSON.stringify(id)} twice`);
  decl.tests.forEach((t, i) => {
    const n = t.id ?? `#${i}`;
    const str = v => typeof v === 'string' && v.length > 0;
    if (!str(t.id) || !/^[a-z0-9][a-z0-9-]*$/.test(t.id)) errs.push(`test ${n}: id must be lower-case words joined by -`);
    if (!KINDS.includes(t.kind)) errs.push(`test ${n}: kind must be one of ${KINDS.join(' ')}`);
    if (!WHERE.includes(t.where)) errs.push(`test ${n}: where must be one of ${WHERE.join(' ')}`);
    if (!(typeof t.timeout_s === 'number' && t.timeout_s > 0)) errs.push(`test ${n}: timeout_s must be a positive number`);
    if (!(t.run == null || str(t.run))) errs.push(`test ${n}: run must be a command or null`);
    if (!(t.lane == null || LANES.includes(t.lane))) errs.push(`test ${n}: lane must be one of ${LANES.join(' ')}`);
    if (!(t.gate == null || typeof t.gate === 'boolean')) errs.push(`test ${n}: gate must be true or false`);
    if (t.run == null && !str(t.gap) && !str(t.lane)) errs.push(`test ${n}: run is null, so gap must say why`);
  });
  return errs;
}

function declaration(dir) {
  const f = path.join(ROOT, dir, 'release-test.json');
  assert.ok(fs.existsSync(f), `${dir || 'the repo'} has no release-test.json — every app declares its release tests (see this file's header)`);
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { assert.fail(`${f} is not JSON: ${e.message}`); }
}

test('there are apps to check', () => assert.ok(APPS.length >= 5, APPS.join(' ')));

for (const app of APPS) {
  test(`${app}: release-test.json is there and sound`, () => {
    assert.deepEqual(shapeErrors(declaration(app), app), []);
  });
}

test('the repo: release-test.json is there and sound', () => {
  assert.deepEqual(shapeErrors(declaration(''), 'skills'), []);
});

test('an app with a tests/ folder runs it as logic', () => {
  for (const app of APPS.filter(a => fs.existsSync(path.join(ROOT, a, 'tests')))) {
    const t = declaration(app).tests.find(x => x.kind === 'logic' && x.where === 'host' && x.run);
    assert.ok(t, `${app} has tests/ but declares no host logic test that runs them`);
  }
});

test('the shape check refuses what the runner refuses', () => {
  const good = { part: 'x', tests: [{ id: 'logic', kind: 'logic', run: 'true', where: 'host', timeout_s: 1 }] };
  assert.deepEqual(shapeErrors(good, 'x'), []);
  const bad = [
    [{ ...good, part: 'y' }, /part is/],
    [{ part: 'x', tests: [] }, /non-empty/],
    [{ part: 'x', tests: [{ ...good.tests[0], kind: 'unit' }] }, /kind/],
    [{ part: 'x', tests: [{ ...good.tests[0], where: 'cloud' }] }, /where/],
    [{ part: 'x', tests: [{ ...good.tests[0], run: null }] }, /gap must say why/],
    [{ part: 'x', tests: [{ ...good.tests[0], lane: 'nowhere' }] }, /lane/],
    [{ part: 'x', tests: [good.tests[0], good.tests[0]] }, /twice/],
    [{ part: 'x', tests: [{ ...good.tests[0], gate: 'no' }] }, /gate must be/],
  ];
  for (const [decl, why] of bad) assert.match(shapeErrors(decl, 'x').join('\n'), why);
});
