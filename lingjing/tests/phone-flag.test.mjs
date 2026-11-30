import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { buildPhoneBundle, esbuildOf } from '../tools/phone-bundle.mjs';

/* `Lingjing.flag(file, path)` (tools/phone/entry.mjs): the phone's one read of "does this key of the player's own save
   hold a value", answered inside the engine's isolate so the host never decodes a dump. It answers JSON text, `null`
   for anything absent. Whether the value counts as set is the host's rule, so the cases here are values, not verdicts. */

async function bundle(t) {
  if (!(await esbuildOf())) return t.skip('esbuild is not installed (npm ci in lingjing/tools/phone)');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-flag-'));
  const out = await buildPhoneBundle({ out: path.join(tmp, 'bundle') });
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(out.rules, 'utf8'), ctx);
  return { phone: ctx.Lingjing, out, tmp };
}

const SAVE = '/data/state.json';
const hold = (phone, state) => phone.restore(JSON.stringify({ [SAVE]: JSON.stringify(state) }));
const flag = (phone, file, at) => JSON.parse(phone.flag(file, at));

test('flag answers the value at a dotted path of the open real save, null for anything absent', async (t) => {
  const b = await bundle(t);
  if (!b) return;
  const { phone, tmp } = b;
  assert.equal(phone.flag('data/state.json', 'companion.joined'), 'null', 'no save open: nothing');
  hold(phone, { version: 1, companion: { joined: '2026-11-05', asleep: true }, empty: {}, none: null, zero: 0, no: false, text: '', list: [1], deep: { a: { b: 7 } } });
  assert.equal(flag(phone, 'data/state.json', 'companion.joined'), '2026-11-05');
  assert.equal(flag(phone, 'data/state.json', 'companion.asleep'), true);
  assert.deepEqual(flag(phone, 'data/state.json', 'companion'), { joined: '2026-11-05', asleep: true });
  assert.equal(flag(phone, 'data/state.json', 'deep.a.b'), 7);
  // The values the host's "is set" rule judges come back as they are, not judged here.
  assert.deepEqual(flag(phone, 'data/state.json', 'empty'), {});
  assert.equal(flag(phone, 'data/state.json', 'zero'), 0);
  assert.equal(flag(phone, 'data/state.json', 'no'), false);
  assert.equal(flag(phone, 'data/state.json', 'text'), '');
  assert.deepEqual(flag(phone, 'data/state.json', 'list'), [1]);
  // Absent: a missing key, a key through a non-object, an array's index (the engine's value_at walks objects only).
  for (const at of ['companion.nope', 'nope', 'zero.x', 'text.length', 'list.0', 'companion.joined.x', 'none.x']) {
    assert.equal(phone.flag('data/state.json', at), 'null', at);
  }
  assert.equal(phone.flag('data/nothing.json', 'a'), 'null', 'a file that is not there');
  assert.equal(phone.flag('data', 'a'), 'null', 'a folder is not a file');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('flag reads nothing outside the player\'s own save: not a scratch save, not the world, not a path out', async (t) => {
  const b = await bundle(t);
  if (!b) return;
  const { phone, out, tmp } = b;
  phone.load(fs.readFileSync(out.world, 'utf8'));
  // A scratch save the call door keeps (`save`): its state sits under data/saves/<name>/, joined or not.
  const joined = { version: 1, companion: { joined: '2026-11-05' } };
  phone.restore(JSON.stringify({ '/data/saves/play/state.json': JSON.stringify(joined), '/data/saves/state.json': JSON.stringify(joined) }));
  assert.equal(phone.flag('data/saves/play/state.json', 'companion.joined'), 'null', 'a scratch save is refused');
  assert.equal(phone.flag('data/saves/state.json', 'companion.joined'), 'null');
  assert.equal(phone.flag('data/saves', 'companion'), 'null');
  assert.equal(phone.flag('data/./saves/play/state.json', 'companion.joined'), 'null');
  assert.equal(phone.flag('data/x/../saves/play/state.json', 'companion.joined'), 'null');
  assert.equal(phone.flag('/data/state.json', 'companion'), 'null', 'only the declared form: no leading slash');
  assert.equal(phone.flag('lj/worlds/jiuding/world.json', 'id'), 'null', 'a world file is not the player\'s');
  assert.equal(phone.flag('data/../lj/worlds/jiuding/world.json', 'id'), 'null');
  assert.equal(phone.flag(undefined, 'a'), 'null');
  // A scratch play (`seed` into a save) leaves the real save's key absent: it does not become the flag.
  hold(phone, { version: 1 });
  phone.call('seed', { from: 'fresh', at: '00-baicai' }, { save: 'play' });
  assert.equal(phone.flag('data/state.json', 'companion.joined'), 'null');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('flag writes nothing and opens nothing: the player\'s files are the same before and after', async (t) => {
  const b = await bundle(t);
  if (!b) return;
  const { phone, tmp } = b;
  hold(phone, { version: 1, companion: { joined: '2026-11-05' } });
  const before = phone.dump(), statsBefore = JSON.stringify(phone.stats());
  for (const [f, at] of [['data/state.json', 'companion.joined'], ['data/state.json', 'x'], ['data/saves/a/state.json', 'x'], ['data/none.json', 'x']]) phone.flag(f, at);
  assert.equal(phone.dump(), before);
  assert.equal(JSON.stringify(phone.stats()), statsBefore, 'no file made or changed, no lock taken');
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('flag follows the real play: absent on a fresh save, set once she has joined (the baseline save)', async (t) => {
  const b = await bundle(t);
  if (!b) return;
  const { phone, out, tmp } = b;
  phone.load(fs.readFileSync(out.world, 'utf8'));
  phone.call('init', {});
  assert.equal(phone.flag('data/state.json', 'companion.joined'), 'null', 'a fresh game has not met her');
  const baseline = JSON.parse(fs.readFileSync(new URL('../tools/playbot/fixtures/baseline-save.json', import.meta.url), 'utf8'));
  assert.equal(baseline.companion.joined, '2026-11-05', 'the fixture the flag is shaped on');
  hold(phone, baseline);
  assert.equal(flag(phone, 'data/state.json', 'companion.joined'), '2026-11-05');
  fs.rmSync(tmp, { recursive: true, force: true });
});
