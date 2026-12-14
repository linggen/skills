// 灵田 (Hanli 2026-12-14: 「剧情里, 灵田那一段之后, 打开灵田」; task aFmhim6rv2, build step 2a): his corner of the 药园,
// his from wm-yaoyuan (第四回, the 狰 tamed with a 萝卜). rules/lingtian.mjs decides "open" in one place
// (lingtianOpen); before it the verb refuses `not-yet` with a reason; after it Look gives the field's facts — the
// starting record (lingtian.json `first`) until his first move writes `state.lingtian` — and a read never writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadContent, lint } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { readSave } from '../scripts/rules/worlds.mjs';
import { firstField, lingtianOpen, ripeAt, seedKey } from '../scripts/rules/lingtian.mjs';
import { readIgnore } from '../tools/further.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian;
const START = new Date(2026, 9, 25, 9, 0);
const hours = n => new Date(START.getTime() + n * 3_600_000);
const ctx = (now = START) => ({ now, quests: [] });
const field = (s, now = START, args = {}) => VERBS.lingtian(s, content, ctx(now), args);

/* The story played to a scene, as a player would (rules/progress.mjs playTo). */
function playedTo(scene, from = newState(content, 'zh', START)) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, from, scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const atYaoyuan = playedTo('wm-yaoyuan');
const pastYaoyuan = playedTo('wm-chaifang', atYaoyuan);

test('the table: opens after a scene of the book; its first seeds are field herbs; soils are 五行; nine 年份 names; placeholders named', () => {
  assert.ok(T, 'worlds/jiuding/lingtian.json loads');
  assert.deepEqual(lint(content), []);
  assert.equal(T.after, 'wm-yaoyuan');
  assert.ok(content.chapters['00-waimen'].scenes[T.after], 'the opening scene is in the book');
  assert.equal(T.first.patches.length, 3);
  for (const soil of T.first.patches) assert.ok(['金', '木', '水', '火', '土'].includes(soil), soil);
  const items = new Map(content.items.items.map(i => [i.id, i]));
  for (const s of T.first.seeds) assert.ok(items.get(s.id)?.field, `${s.id} is a field herb`);
  assert.deepEqual(T.first.seeds.map(s => [s.id, s.age]), [['luobo', 0]], 'the first seed is the 萝卜 that tamed the 狰, 当年');
  for (const lang of ['zh', 'en']) assert.equal(T.ages[lang].length, 9, `${lang}: 当年 … 万年`);
  // Every guessed number is findable by the balance step: each `_placeholder` path names a number in the table.
  for (const p of T._placeholder) {
    const vals = p.split('.').reduce((at, key) => at.flatMap(v => (key.endsWith('[]') ? v?.[key.slice(0, -2)] ?? [] : [v?.[key]])), [T]);
    assert.ok(vals.length && vals.every(Number.isFinite), `${p} names numbers`);
  }
});

test('the open point is the end of wm-yaoyuan: in the scene the verb refuses with a reason; after it, the starting record', () => {
  assert.equal(atYaoyuan.scene, 'wm-yaoyuan');
  assert.equal(lingtianOpen(content, atYaoyuan), false);
  const before = field(atYaoyuan);
  assert.equal(before.result.ok, false);
  assert.equal(before.result.refused, 'not-yet');
  assert.equal(before.result.say, T.words.zh.not_yet, 'the refusal says why');
  assert.equal(before.state, null);
  assert.equal(field({ ...atYaoyuan, lang: 'en' }).result.say, T.words.en.not_yet);

  assert.ok(pastYaoyuan.done_scenes.includes('wm-yaoyuan'));
  assert.equal(lingtianOpen(content, pastYaoyuan), true);
  const out = field(pastYaoyuan);
  assert.equal(out.result.ok, true);
  const l = out.result.lingtian;
  assert.deepEqual(l.patches, [{ i: 0, soil: '木', herb: null }, { i: 1, soil: '火', herb: null }, { i: 2, soil: '土', herb: null }]);
  assert.deepEqual(l.seeds.map(s => [s.id, s.age, s.age_name, s.n, s.wx]), [['luobo', 0, '当年', 3, '金']]);
  assert.deepEqual(l.basket, []);
  assert.equal(l.name, '灵田');
  assert.equal(pastYaoyuan.lingtian, undefined, 'no move yet: the save holds no field, the read gave the starting record');
  // Unknown actions and a world without the table are refused, nothing written.
  assert.equal(field(pastYaoyuan, START, { action: 'plant' }).result.refused, 'unknown-action');
  assert.equal(VERBS.lingtian(pastYaoyuan, { ...content, lingtian: null }, ctx(), {}).result.refused, 'no-lingtian');
});

test('the record\'s shape: the starting record is the documented shape; a stored record is read as it is', () => {
  const first = firstField(T);
  assert.deepEqual(Object.keys(first).sort(), ['basket', 'mastery', 'patches', 'seeds']);
  assert.deepEqual(first.patches, [{ soil: '木', herb: null }, { soil: '火', herb: null }, { soil: '土', herb: null }]);
  assert.deepEqual(first.seeds, { [seedKey('luobo', 0)]: 3 });
  assert.equal(seedKey('huangjing', 1), 'huangjing:1');
  // A record a move wrote (step 2b's shape): it wins over `first`, kinds by their 年份.
  const own = {
    patches: [{ soil: '木', herb: 'luobo', age: 0, planted_at: START.toISOString(), wet_at: null, cleared_at: null, bonus: 0 }, { soil: '火', herb: null }, { soil: '土', herb: null }],
    seeds: { 'luobo:0': 2, 'huangjing:1': 1 }, basket: { 'luobo:0': 4 }, mastery: { luobo: 1 },
  };
  const l = field({ ...pastYaoyuan, lingtian: own }).result.lingtian;
  assert.deepEqual(l.seeds.map(s => [s.id, s.age_name, s.n]), [['luobo', '当年', 2], ['huangjing', '十年', 1]]);
  assert.deepEqual(l.basket.map(s => [s.id, s.n]), [['luobo', 4]]);
  assert.equal(l.patches[0].herb.id, 'luobo');
});

test('ripe or not, by the clock passed in — the 萝卜 grows its items.json hours', () => {
  const h = content.items.items.find(i => i.id === 'luobo').field.hours;
  const planted = { soil: '木', herb: 'luobo', age: 0, planted_at: START.toISOString() };
  const s = { ...pastYaoyuan, lingtian: { ...firstField(T), patches: [planted, { soil: '火', herb: null }, { soil: '土', herb: null }] } };
  assert.equal(ripeAt(content, planted).getTime(), hours(h).getTime());
  assert.equal(ripeAt(content, { soil: '火', herb: null }), null);
  const early = field(s, hours(h - 1)).result.lingtian.patches[0];
  assert.equal(early.ripe, false);
  assert.equal(early.left_min, 60);
  assert.equal(early.ripe_at, hours(h).toISOString());
  const ripe = field(s, hours(h)).result.lingtian.patches[0];
  assert.equal(ripe.ripe, true);
  assert.equal(ripe.left_min, undefined);
  assert.equal(field(s, hours(h + 100)).result.lingtian.patches[0].ripe, true, 'it waits; nothing wilts');
});

test('a read writes nothing: the verb hands back no state and leaves the save as it was', () => {
  for (const s of [atYaoyuan, pastYaoyuan]) {
    const kept = structuredClone(s);
    for (const now of [START, hours(5), hours(30)]) assert.equal(field(s, now).state, null);
    assert.deepEqual(s, kept);
  }
});

test('an older save — past wm-yaoyuan, with no field — loads and gets the field on open; a save with one keeps it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lingtian-save-'));
  try {
    const file = path.join(dir, 'old.json');
    fs.writeFileSync(file, JSON.stringify({ id: 'old', kind: 'named', state: pastYaoyuan }));
    const loaded = readSave(file).state;
    assert.equal(loaded.lingtian, undefined);
    assert.equal(field(loaded).result.lingtian.seeds[0].id, 'luobo');
    const own = { ...firstField(T), seeds: { 'luobo:0': 1 } };
    fs.writeFileSync(file, JSON.stringify({ id: 'old', kind: 'named', state: { ...pastYaoyuan, lingtian: own } }));
    assert.deepEqual(readSave(file).state.lingtian, own);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('through the rules\' door, on a scratch data folder: `lingtian` hours apart writes no key a move would (cloud.ignore only)', () => {
  const IGNORE = JSON.parse(readIgnore(fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8')));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingtian-data-'));
  try {
    fs.writeFileSync(path.join(data, 'state.json'), JSON.stringify(pastYaoyuan));
    const cli = (now, ...args) => spawnSync(process.execPath, ['scripts/rules.mjs', ...args], { cwd: ROOT, encoding: 'utf8',
      env: { ...process.env, LINGJING_STAMINA_LIMIT: '1', LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'none'), LINGJING_NOW: now.toISOString() } });
    const saved = () => JSON.parse(fs.readFileSync(path.join(data, 'state.json'), 'utf8'));
    cli(START, 'look'); // a hand-made save is fitted to the world once; that is the save's, not a read's
    const prev = saved();
    for (const n of [1, 7, 30]) {
      const out = cli(hours(n), 'lingtian', '--action=look');
      assert.equal(out.status, 0, out.stderr);
      assert.equal(JSON.parse(out.stdout).lingtian.seeds[0].id, 'luobo');
    }
    const cur = saved();
    const moved = [...new Set([...Object.keys(prev), ...Object.keys(cur)])].filter(k => JSON.stringify(prev[k]) !== JSON.stringify(cur[k]) && !IGNORE.includes(k));
    assert.deepEqual(moved, []);
    assert.equal(cur.lingtian, undefined, 'the field is never written by a read');
  } finally { fs.rmSync(data, { recursive: true, force: true }); }
});

test('one writer: no rules or page file but rules/lingtian.mjs assigns `state.lingtian`', () => {
  const scripts = path.join(ROOT, 'scripts');
  const files = fs.readdirSync(scripts, { recursive: true }).filter(f => /\.m?js$/.test(f)).map(f => path.join(scripts, f));
  const writes = /\.lingtian\s*=(?!=)|\[\s*['"]lingtian['"]\s*\]\s*=(?!=)/;
  const offenders = files.filter(f => !f.endsWith(path.join('rules', 'lingtian.mjs')))
    .filter(f => writes.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(offenders.map(f => path.relative(ROOT, f)), []);
});
