// 测试存档 — the scratch save for live checks (rules/files.mjs, rules.js
// SCRATCH, the page's ?save=test). A check plays data/saves/<name>/ and
// never touches the player's own state.json or log.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { flagsOf } from '../scripts/rules.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function sandbox() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lj-scratch-'));
  const env = { ...process.env, LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'q'), LINGJING_NOW: '2026-09-29T10:00:00Z' };
  delete env.LINGJING_SAVE;
  const cli = (...args) => JSON.parse(spawnSync(process.execPath, ['scripts/rules.mjs', ...args], { cwd: ROOT, env, encoding: 'utf8' }).stdout.trim().split('\n').pop());
  return { data, cli, done: () => fs.rmSync(data, { recursive: true, force: true }) };
}
const stamp = (file) => (fs.existsSync(file) ? { text: fs.readFileSync(file, 'utf8'), mtime: fs.statSync(file).mtimeMs } : null);

test('a scratch write never touches data/state.json or data/log.jsonl', () => {
  const { data, cli, done } = sandbox();
  try {
    cli('look'); // the player's own save, begun
    const real = stamp(path.join(data, 'state.json')), log = stamp(path.join(data, 'log.jsonl'));
    assert.ok(real, 'the real save exists');
    const r = cli('look', '--save=test');
    assert.notEqual(r.ok, false);
    assert.equal(cli('init', '--save=test').restarted, true);
    const scratch = JSON.parse(fs.readFileSync(path.join(data, 'saves', 'test', 'state.json'), 'utf8'));
    assert.equal(scratch.world, 'jiuding');
    assert.ok(fs.existsSync(path.join(data, 'saves', 'test', 'log.jsonl')), 'its own log');
    assert.deepEqual(stamp(path.join(data, 'state.json')), real, 'state.json untouched');
    assert.deepEqual(stamp(path.join(data, 'log.jsonl')), log, 'log.jsonl untouched');
    assert.equal(cli('undo', '--save=test').ok, true);
    assert.deepEqual(stamp(path.join(data, 'state.json')), real, 'undo in scratch stays in scratch');
  } finally {
    done();
  }
});

test('seed: fresh, a copy of the real save (read-only), or a fixture — only in a scratch save', () => {
  const { data, cli, done } = sandbox();
  try {
    cli('look');
    cli('summarize', '--text=青玄在泗水边醒来。');
    const real = stamp(path.join(data, 'state.json'));
    assert.equal(cli('seed', '--from=real').refused, 'not-scratch', 'never over the real save');
    const seeded = cli('seed', '--from=real', '--save=t2');
    assert.equal(seeded.ok, true);
    assert.equal(JSON.parse(fs.readFileSync(path.join(data, 'saves', 't2', 'state.json'), 'utf8')).story, '青玄在泗水边醒来。');
    cli('init', '--save=t2');
    assert.deepEqual(stamp(path.join(data, 'state.json')), real, 'the copy is read, never written back');
    assert.equal(cli('seed', '--from=fresh', '--save=t2').ok, true);
    assert.equal(fs.existsSync(path.join(data, 'saves', 't2', 'state.json')), false, 'fresh: begins from the start');
    assert.equal(cli('seed', '--from=../../x', '--save=t2').refused, 'no-seed');
    assert.equal(cli('seed', '--from=nope', '--save=t2').refused, 'no-seed');
  } finally {
    done();
  }
});

test('shift: a scratch save clock runs days ahead (the 大比 real day in a check); never the real save; a seed puts it back', () => {
  const { data, cli, done } = sandbox();
  try {
    cli('look');
    assert.equal(cli('shift', '--days=1').refused, 'not-scratch', 'the real save keeps the real day');
    assert.equal(fs.existsSync(path.join(data, 'clock.json')), false);
    cli('seed', '--from=waimen', '--save=t3');
    const r = cli('shift', '--days=1', '--save=t3');
    assert.equal(r.ok, true);
    assert.equal(r.now, '2026-09-30T10:00:00.000Z', 'one day on from LINGJING_NOW');
    assert.equal(cli('shift', '--days=-1', '--save=t3').refused, 'bad-days');
    assert.equal(cli('shift', '--days=x', '--save=t3').refused, 'bad-days');
    // the day a mark is made is the shifted day, and the real save's clock never moved
    const real = stamp(path.join(data, 'state.json'));
    // 阿禾's board first (wm-ahe's 守墙关, 2026-12-10)
    assert.equal(cli('win', '--id=ahe-fenkai', '--save=t3').ok, true);
    assert.equal(cli('task', '--action=done', '--id=ahe-fenkai', '--save=t3').ok, true);
    assert.equal(cli('resolve', '--exit=argue', '--save=t3').ok, true);
    const st = JSON.parse(fs.readFileSync(path.join(data, 'saves', 't3', 'state.json'), 'utf8'));
    assert.equal(st.mark_days['argued-lixi'], '2026-09-30', 'marked on the shifted day');
    assert.deepEqual(stamp(path.join(data, 'state.json')), real, 'the real save untouched');
    cli('seed', '--from=fresh', '--save=t3');
    assert.equal(fs.existsSync(path.join(data, 'saves', 't3', 'clock.json')), false, 'a seed begins on the real day');
    assert.equal(cli('shift', '--days=0', '--save=t3').now, '2026-09-29T10:00:00.000Z');
  } finally {
    done();
  }
});

test('a save name is one plain word: a path is refused before anything is read', () => {
  const { data, cli, done } = sandbox();
  try {
    assert.equal(cli('look', '--save=../x').refused, 'bad-save');
    assert.equal(cli('look', '--save=a/b').refused, 'bad-save');
    assert.equal(fs.existsSync(path.join(data, 'state.json')), false);
  } finally {
    done();
  }
});

test('the page: every verb carries --save; a test save has its chat bound to that save, and `&chat=off` (the crawlers) asks no one', () => {
  assert.deepEqual(flagsOf({ id: 'x' }, 'test'), ['--id=x', '--save=test']);
  assert.deepEqual(flagsOf({ id: 'x' }, null), ['--id=x']);
  const page = fs.readFileSync(path.join(ROOT, 'scripts', 'lingjing.js'), 'utf8');
  const body = (name) => page.slice(page.indexOf(`function ${name}(`), page.indexOf('\n}\n', page.indexOf(`function ${name}(`)));
  // Hanli 10-19: a test save plays like the real game — Ling and 银月 live, its chat bound to the save
  // (SKILL.md session-params; tests/session-save.test.mjs) — only `&chat=off` keeps the old quiet page.
  assert.match(body('mountChat'), /if \(CHATLESS\)[^\n]*return false;/, 'chat=off: no chat mounted, no opening, no recap');
  assert.doesNotMatch(body('mountChat'), /if \(SCRATCH\)/, 'a test save mounts its chat');
  assert.match(page, /post: \(id, fact, flags, opts\) => \(CHATLESS \? Promise\.resolve\(false\)/, 'chat=off: no 银月 events');
  assert.match(body('deliver'), /if \(CHATLESS\)/, 'chat=off: no message to Ling');
  // 古九's tester (2026-10-15): the scratch note read 「测试存档 · x · [scene] won gate-longzhi」 — code words on the stage.
  assert.match(body('deliver'), /if \(!hidden && !\/\^\\\[\[a-z\]\+\\\]\/\.test\(text\)\)/, 'a hidden report never shows on the stage');
  assert.match(body('readCloud'), /if \(SCRATCH\) return/, 'no cloud sync');
  assert.match(page, /测试存档/, 'the badge');
  // The way on after a scene's fight won is the page's for every save now (watchWayOn, tests/won-way-on.test.mjs):
  // a scratch save needs no stand-in for Ling's Resolve.
  assert.doesNotMatch(page, /scratchTakes/);
  const way = body('watchWayOn');
  assert.match(way, /wonWayOn\(look\)/, "only the scene's own won fight exit");
  assert.match(way, /panelTap\(e\.id, label\)/, 'taken the way a tap takes it');
  assert.doesNotMatch(way, /SCRATCH/, 'for every save, not only a scratch one');
  assert.match(body('footRowHtml'), /slots\.footer\.roads \|\| roadsFree\(\)/, 'no chat to ask 何去何从: the roads always stand');
  // …and for every save whose chat asks nothing (live, 2026-10-15: after 山门's 抉择 there was no way on).
  assert.match(page, /const roadsFree = \(\) => !view\.asked\?\.size && !look\?\.seclusion && !look\?\.director\?\.corridor;/, 'unless the chat asks; never in 闭关 or a corridor');
});
