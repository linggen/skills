import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { newState, migrate } from '../scripts/state.mjs';
import { lingtian } from '../scripts/rules/lingtian.mjs';
import { offerRipe } from '../scripts/ripe-herbs.mjs';

const content = loadContent();
const now = new Date(2026, 11, 17, 12);
function fixture(t, planted = new Date(2026, 10, 1, 12)) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ripe-field-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const state = newState(content, 'zh', now);
  state.done_scenes = [content.lingtian.after];
  state.lingtian = { patches: [{ soil: '金', herb: 'luobo', planted_at: planted.toISOString() }], seeds: {}, basket: {}, mastery: {} };
  const file = path.join(dir, 'state.json');
  const write = s => fs.writeFileSync(file, JSON.stringify(s));
  const read = () => JSON.parse(fs.readFileSync(file));
  write(state);
  const posts = [];
  const run = (options = {}) => offerRipe({ dir, now, post: body => { posts.push(body); return true; }, ...options });
  return { dir, file, run, posts, read, write };
}

test('check CLI gates by local time and untold ripeness without writing or posting', t => {
  const f = fixture(t);
  const script = fileURLToPath(new URL('../scripts/ripe-herbs.mjs', import.meta.url));
  const check = tz => spawnSync(process.execPath, [script, '--check'], {
    encoding: 'utf8', env: { ...process.env, LINGJING_DATA: f.dir, LINGGEN_APP_DATA: '', TZ: tz },
  });
  // POSIX TZ offsets pin the actual current clock to noon or midnight, independent of the host.
  const utcHour = new Date().getUTCHours();
  const zone = target => `UTC${utcHour - target >= 0 ? '+' : '-'}${Math.abs(utcHour - target)}`;
  const before = fs.readFileSync(f.file, 'utf8');
  assert.equal(check(zone(0)).status, 1);
  assert.equal(check(zone(12)).status, 0);
  assert.equal(fs.readFileSync(f.file, 'utf8'), before);
  assert.deepEqual(fs.readdirSync(f.dir), ['state.json']);
  const unripe = f.read();
  unripe.lingtian.patches[0].planted_at = new Date(Date.now() + 86400000).toISOString();
  f.write(unripe);
  const unripeText = fs.readFileSync(f.file, 'utf8');
  assert.equal(check(zone(12)).status, 1);
  assert.equal(fs.readFileSync(f.file, 'utf8'), unripeText);
  f.write(JSON.parse(before));
  const state = f.read();
  state.lingtian.told_ripe = { 0: state.lingtian.patches[0].planted_at };
  f.write(state);
  const told = fs.readFileSync(f.file, 'utf8');
  assert.equal(check(zone(12)).status, 1);
  assert.equal(fs.readFileSync(f.file, 'utf8'), told);
});

test('offer writes canonical state format', t => {
  const f = fixture(t);
  const state = f.read();
  state.lang = 'zh';
  state.lang_set = true;
  f.write(state);
  assert.equal(f.run().status, 'offered');
  const text = fs.readFileSync(f.file, 'utf8');
  assert.equal(text, JSON.stringify(JSON.parse(text)));
  assert.equal('lang' in f.read(), false);
  assert.equal('lang_set' in f.read(), false);
});

test('nothing ripe posts nothing', t => {
  const f = fixture(t, now);
  assert.equal(f.run().status, 'nothing');
  assert.equal(f.posts.length, 0);
});
test('ripe is offered once and survives a field move and migration', t => {
  const f = fixture(t);
  assert.equal(f.run().status, 'offered');
  assert.equal(f.posts.length, 1);
  assert.equal(f.posts[0].app, 'lingjing');
  // Posted at noon while he may be away: it keeps until 22:00, not 15 minutes.
  assert.equal(f.posts[0].keep, 10 * 3600);
  assert.equal(f.posts[0].news, true);
  const state = f.read();
  assert.equal(state.lingtian.told_ripe[0], state.lingtian.patches[0].planted_at);
  assert.deepEqual(migrate(state).lingtian.told_ripe, state.lingtian.told_ripe);
  const moved = lingtian(state, content, { now, quests: [] }, { action: 'harvest', patch: 0 });
  assert.deepEqual(moved.state.lingtian.told_ripe, state.lingtian.told_ripe);
  assert.equal(f.run().status, 'nothing');
  assert.equal(f.posts.length, 1);
});
test('failed offer leaves the save untouched', t => {
  const f = fixture(t), before = f.read();
  assert.equal(f.run({ post: () => false }).status, 'post-failed');
  assert.deepEqual(f.read(), before);
});
test('replanting the same patch offers it again', t => {
  const f = fixture(t);
  f.run();
  const state = f.read();
  state.lingtian.patches[0].planted_at = new Date(2026, 10, 2, 12).toISOString();
  f.write(state);
  assert.equal(f.run().status, 'offered');
  assert.equal(f.posts.length, 2);
});
test('quiet hours include 22:00 through 07:59, but not 08:00', t => {
  const f = fixture(t);
  for (const hour of [0, 7, 22, 23]) assert.equal(f.run({ now: new Date(2026, 11, 17, hour) }).status, 'night');
  assert.equal(f.posts.length, 0);
  assert.equal(f.run({ now: new Date(2026, 11, 17, 8) }).status, 'offered');
});
