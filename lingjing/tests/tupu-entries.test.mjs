// The 图谱's entries live in their own tables (doc/design.md § The 图谱: the game's data tables — 图谱 step 7, clues.json folded in;
// Hanli 2026-12-09: 「可以, 按分表来做」 · 「需求是每次调整时代价最小」): skills.json a row a 符 · 印 · 诀; an item, creature, person or place
// of the book carries its entry as `tupu`; a thing the book has and the game does not is a row of its file's `tupu_only` list.
// scripts/tupu-catalog.js entriesOf is the one reader. This holds the two things a convention would forget: the rules never see a
// `tupu_only` row, and a level's hand-written `story_uses` sits where it is read.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { beatOfRow, codexScene, entriesOf, entryFiles, readThings } from '../scripts/tupu-catalog.js';
import { beatKey } from '../scripts/tupu-refs.mjs';
import { realmOfLevel } from '../scripts/rules/income.mjs';

const W = new URL('../worlds/jiuding/', import.meta.url);
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, W), 'utf8'));
const reg = read('games.json'), things = readThings(reg, read), levels = read('levels.json');
const LISTS = { 'items.json': 'items', 'creatures.json': 'creatures', 'people.json': 'people' };
const listOf = (f) => LISTS[f] ?? (f.startsWith('places/') ? 'places' : 'skills');

test('the rules never see a tupu_only row: content.mjs leaves every file\'s list out, and no row of the game shares its id', () => {
  const content = loadContent();
  const ruled = { 'items.json': content.items, 'creatures.json': content.creatures, 'people.json': content.people };
  let n = 0;
  for (const f of entryFiles(reg)) {
    const only = things[f].tupu_only ?? [];
    n += only.length;
    if (f === 'codex.json') continue; // read for a scene only (codexScene)
    if (f === 'skills.json') { assert.equal(only.length, 0, 'skills.json is the 图谱\'s alone: no tupu_only list'); continue; }
    const doc = f.startsWith('places/') ? Object.values(content.places).find((p) => p.province === things[f].province) : ruled[f];
    assert.ok(doc, f);
    assert.ok(!('tupu_only' in doc), `${f}: the rules' copy holds no tupu_only list`);
    const ids = new Set(doc[listOf(f)].map((r) => r.id));
    for (const r of only) assert.ok(!ids.has(r.id), `${f}: ${r.id} is both a row of the game and tupu_only`);
  }
  assert.equal(n, 19, 'the book\'s things no game row holds: 9 物 · 丹, 3 兽, 4 人, 3 地');
});

test('only the 图谱\'s reader and the rules\' door name `tupu_only`', () => {
  const root = new URL('../scripts/', import.meta.url).pathname, hits = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'vendor') walk(p); return; }
    if (/\.m?js$/.test(e.name) && fs.readFileSync(p, 'utf8').includes('tupu_only')) hits.push(path.relative(root, p));
  });
  walk(root);
  assert.deepEqual(hits.sort(), ['content.mjs', 'tupu-catalog.js']);
});

test('an entry is in one place: a game row carries at most one, and every entry\'s id is the 图谱\'s own, once', () => {
  const entries = entriesOf(things, reg.tupu.order);
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  assert.deepEqual(entries.filter((e) => !reg.tupu.order.includes(e.id)).map((e) => e.id), [], 'games.json tupu.order lists every entry');
  for (const e of entries) for (const k of ['id', 'kind', 'name', 'first', 'realm', 'book']) assert.ok(e[k] != null, `${e.id}: ${k}`);
});

test('a level\'s story_uses sits on a live row with a beat; a beat_uses beat is one no row plays', () => {
  const rows = levels.levels.filter((r) => r.story_uses);
  assert.ok(rows.length >= 60);
  for (const r of rows) assert.ok(beatOfRow(r), `${r.id}: story_uses on a row with no story cell — nothing reads it there`);
  const played = new Set(levels.levels.map(beatOfRow).filter(Boolean));
  const beats = new Set((read('levels/rhythm.json').chapters ?? []).flatMap((c) => c.huis).flatMap((h) => h.items).map(beatKey));
  for (const b of Object.keys(levels.beat_uses ?? {})) {
    assert.ok(!played.has(b), `${b}: a level plays it — write story_uses on its row`);
    assert.ok(beats.has(b), `${b}: a beat of the story`);
  }
});

test('an item\'s written realm is in the realm its `level` falls in (the level decides power and price; the realm is for the reader)', () => {
  const tiers = read('ladder.json').tiers.map((t) => t.id);
  const items = read('items.json').items.filter((r) => r.tupu);
  assert.ok(items.length >= 14);
  for (const r of items) assert.equal(r.tupu.realm.split('-')[0], tiers[realmOfLevel(r.level)], `${r.id} (${r.tupu.id}): level ${r.level}, realm ${r.tupu.realm}`);
});

test('the scene a thing is first met in is decided once: its 图鉴 card\'s where the card writes one, else its entry\'s', () => {
  const codex = read('codex.json');
  let byCodex = 0;
  for (const f of ['items.json', 'creatures.json', 'people.json']) for (const r of things[f][LISTS[f]].filter((x) => x.tupu)) {
    if (!codexScene(codex, r.id)) continue;
    byCodex += 1;
    assert.ok(!('scene' in r.tupu), `${f} ${r.id} (${r.tupu.id}): its 图鉴 card writes ${codexScene(codex, r.id)} — the row writes no scene`);
  }
  assert.equal(byCodex, 7, '小铜炉 · 狐纹木牌 · 息壤 · 蠪侄 · 阿禾 · 瞿老 · 马小宝');
  const entries = new Map(entriesOf(things, reg.tupu.order).map((e) => [e.id, e]));
  assert.equal(entries.get('xirang').scene, 'wm-xirang', 'the card comes once he holds it (decided 2026-12-10)');
  assert.equal(entries.get('tuna').scene, '00-halfyear', 'the 诀: its first line read aloud; the scroll 《吐纳经》 is its own card (00-sleep)');
});
