// tools/tupu.mjs — the builder's maintenance tool (design.md § The 图谱 — maintenance mode): `where` (a snapshot of 古7), `check` (fails on a
// seeded bad id), `save` (a save standing at a 回's first scene; --install backs the old save up, then writes — only ever against a temp
// folder here). Hanli 2026-12-09: 「比如我要一个古6存档测试, 你能给我生成一个」.
// The `where 古7` snapshot moves with the story: when a board is moved on purpose, regenerate it —
//   UPDATE_SNAPSHOT=1 node --test tests/tupu-tool.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadContent } from '../scripts/content.mjs';
import { mainExit } from '../scripts/rhythm.mjs';
import { look } from '../scripts/rules.mjs';
import { tupuHtml } from '../scripts/tupu.js';
import { gameTiles, huiTable, kitIdsOf } from '../scripts/arcade-catalog.js';
import { readThings, tablesOf, tupu, tupuContext } from '../scripts/tupu-catalog.js';

process.env.LINGJING_CLOUD = '0';
const ROOT = path.resolve(import.meta.dirname, '..');
const TOOL = path.join(ROOT, 'tools', 'tupu.mjs');
const tool = (args, { root = ROOT, env = {} } = {}) => spawnSync(process.execPath, [path.join(root, 'tools', 'tupu.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 1 << 26 });
const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tupu-tool-'));

test('where 古7: every scene numbered by paragraph, the boards at their `at`, the reads between nodes — a snapshot', () => {
  const r = tool(['where', '古7']);
  assert.equal(r.status, 0, r.stderr);
  const snap = path.join(ROOT, 'tests', 'fixtures', 'tupu-where-gu7.txt');
  if (process.env.UPDATE_SNAPSHOT) fs.writeFileSync(snap, r.stdout);
  assert.equal(r.stdout, fs.readFileSync(snap, 'utf8'), 'regenerate with UPDATE_SNAPSHOT=1 when the story was moved on purpose');
  assert.match(r.stdout, /▸ board after ¶12: jiuge-xunsi/);
  assert.match(r.stdout, /▸ board after ¶6: lingcao-shouye/);
  // 古七's one long read (灵草谷, 2,774) was cut by 守家's board there (2026-12-13): the flag is shown on 古八's
  assert.doesNotMatch(r.stdout, /!! over 2,200/);
  assert.match(tool(['where', '古8']).stdout, /!! over 2,200/);
});

test('where: a scene id works, an unknown name exits non-zero', () => {
  const r = tool(['where', '09-jiuge']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^scene 09-jiuge — 1 scene/);
  assert.notEqual(tool(['where', '古99']).status, 0);
});

test('check exits non-zero on a seeded bad id, at the first step (a copy of the skill; the real tree is not touched)', () => {
  const dir = scratch(), copy = path.join(dir, 'lingjing');
  try {
    fs.cpSync(ROOT, copy, { recursive: true, filter: (src) => !/[\\/]worlds[\\/]jiuding[\\/]art$/.test(src) && !src.endsWith(`${path.sep}node_modules`) });
    const file = path.join(copy, 'worlds', 'jiuding', 'levels.json');
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    doc.levels[0].uses = { ...doc.levels[0].uses, clues: ['no-such-clue'] };
    fs.writeFileSync(file, JSON.stringify(doc));
    const r = tool(['check'], { root: copy });
    assert.notEqual(r.status, 0);
    assert.match(r.stdout, /FAIL id references/);
    assert.match(r.stdout, /no-such-clue/);
    assert.ok(!/ok\s+content lint/.test(r.stdout), 'stops at the first failure');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('check lists a story level still on default words as 待写, before any step (a warning; a copy of the skill)', () => {
  const dir = scratch(), copy = path.join(dir, 'lingjing');
  try {
    fs.cpSync(ROOT, copy, { recursive: true, filter: (src) => !/[\\/]worlds[\\/]jiuding[\\/]art$/.test(src) && !src.endsWith(`${path.sep}node_modules`) });
    const file = path.join(copy, 'worlds', 'jiuding', 'levels.json');
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    doc.levels.find((r) => r.id === 'sadoushou.bz-yaoyuan-chai').story = { task: 'yishui-new', scene: '09-yishui', seq: 1 };
    fs.writeFileSync(file, JSON.stringify(doc));
    const r = tool(['check'], { root: copy });
    assert.match(r.stdout, /^1 level still on default words, 待写/);
    assert.match(r.stdout, /sadoushou\.bz-yaoyuan-chai — task yishui-new, scene 09-yishui/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

/* 古6's first scene as the main line reaches it. */
function firstSceneOf(content, hui) {
  for (const ch of Object.values(content.chapters)) {
    for (let id = ch.first_scene, seen = new Set(); id && ch.scenes[id] && !seen.has(id); id = mainExit(ch.scenes[id])?.next) {
      seen.add(id);
      if (ch.scenes[id].hui === hui) return id;
    }
  }
  return null;
}

test('save 古6 --out writes a save whose Look stands in 古6\'s first scene; with no flag it writes nothing', () => {
  const content = loadContent(), first = firstSceneOf(content, 'h08'), dir = scratch(), out = path.join(dir, 'gu6.json');
  try {
    const dry = tool(['save', '古6'], { env: { HOME: dir, LINGJING_INSTALL_DATA: path.join(dir, 'data') } });
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /would write: nothing yet/);
    assert.deepEqual(fs.readdirSync(dir), []);
    const r = tool(['save', '古6', '--out', out]);
    assert.equal(r.status, 0, r.stderr);
    const state = JSON.parse(fs.readFileSync(out, 'utf8'));
    assert.equal(state.scene, first);
    const view = look({ ...state, lang: 'zh' }, content, { now: new Date() });
    assert.equal(view.scene.id, first, 'Look stands in the first scene of 古6');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('save --install copies the old save to ~/.cache/lingjing-state-before-<ts>/ first, then writes (a temp HOME and data folder)', () => {
  const dir = scratch(), data = path.join(dir, 'data'), file = path.join(data, 'state.json');
  try {
    fs.mkdirSync(data);
    fs.writeFileSync(file, '{"old":"save"}\n');
    const r = tool(['save', '古6', '--install'], { env: { HOME: dir, LINGJING_INSTALL_DATA: data } });
    assert.equal(r.status, 0, r.stderr);
    const [backup] = fs.readdirSync(path.join(dir, '.cache')).filter((n) => n.startsWith('lingjing-state-before-'));
    assert.ok(backup, 'a backup folder');
    assert.equal(fs.readFileSync(path.join(dir, '.cache', backup, 'state.json'), 'utf8'), '{"old":"save"}\n');
    assert.match(r.stdout, new RegExp(`backed up the old save to ${path.join(dir, '.cache', backup).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).scene, firstSceneOf(loadContent(), 'h08'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('preview prints the install commands and runs none of them', () => {
  const r = tool(['preview']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /LINGGEN_SKILLS_DIR=\S+ LINGGEN_PORT=(?!9527\b|9528\b)\d+ scripts\/install-skill\.sh lingjing --ref HEAD/);
});

test('the 图谱 page shows a story card\'s level id, scene and `at` to the builder, never to the player', () => {
  const read = (p) => JSON.parse(fs.readFileSync(new URL(`../worlds/jiuding/${p}`, import.meta.url), 'utf8'));
  const reg = read('games.json'), book = JSON.parse(fs.readFileSync(new URL('../story/jiuding-lu/book.json', import.meta.url), 'utf8')), table = huiTable(book, read('levels/rhythm.json'));
  const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`levels/${id}.json`)]));
  const tasks = tablesOf(reg).taskFiles.flatMap((f) => read(`tasks/${f}.json`).tasks ?? []);
  const ctx = tupuContext({ reg, table, book, kits, tide: read('levels/tide.json'), rhythm: read('levels/rhythm.json'), things: readThings(reg, read), ladder: read('ladder.json'), tasks, levels: read('levels.json'), fights: read('levels/kapai.json') });
  const model = tupu(ctx, { table, kits });
  const o = { view: 'story', sel: null, lang: 'zh', names: new Map(), kindOf: (m) => m, hrefOf: () => null, cardName: (id) => id };
  const row = read('levels.json').levels.find((r) => r.story?.task === 'jiuge-xunsi');
  const dev = tupuHtml(model, ctx, { ...o, player: false }), player = tupuHtml(model, ctx, { ...o, player: true });
  assert.ok(dev.includes(`${row.id} · ${row.story.scene} · ¶${row.story.at}`), 'the builder\'s card line');
  assert.ok(!player.includes('tp-dev'));
});
