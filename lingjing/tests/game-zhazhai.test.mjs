// 砸寨 (games/zhazhai.js) — the re-skin of Angry Aliens, the one throw kit. Phaser cannot run in node, so this checks
// what can be: the module's contract and words, its row in the 游戏厅, the vendored bundle and its licence, every asset
// the bundle asks for, the forts and the story's throws (games/zhazhai/levels.json, written by the build), the story
// beats that point at them, and that the bundle was rebuilt after the last change to its source (tools/zhazhai/hash.mjs).
// With playwright installed (cd tools && npm install), the levels are played in headless Chromium by the bot's hands
// (tools/zhazhai/bot.mjs): each story throw won by a sensible hand and not by a lazy one, each later one tighter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { meta, levelAsked, gradeOf, mount } from '../scripts/games/zhazhai.js';
import { sourceHash } from '../tools/zhazhai/hash.mjs';
import { fieldOf, playLevel, playwrightOrNull, serve, windowOf } from '../tools/zhazhai/bot.mjs';
import { playedTasks } from './played.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'scripts/games/zhazhai');
const forts = JSON.parse(readFileSync(join(out, 'levels.json'), 'utf8'));

test('meta: a name and a how-line in both languages', () => {
  assert.equal(meta.id, 'zhazhai');
  for (const k of ['name', 'how']) assert.ok(meta[k].zh && meta[k].en, k);
  assert.equal(typeof mount, 'function');
});

test('the level asked for: data.lv first, then the page’s ?lv=; a fort by number, a throw by key; else the title screen', () => {
  assert.equal(levelAsked({ lv: 3 }, '?lv=5'), 3);
  assert.equal(levelAsked({}, '?dev=1&game=zhazhai&lv=5'), 5);
  assert.equal(levelAsked({ lv: 'deer-wind' }, '?lv=2'), 'deer-wind');
  assert.equal(levelAsked({}, '?dev=1&game=zhazhai&lv=yishui-reed'), 'yishui-reed');
  assert.equal(levelAsked({}, '?dev=1'), 0);
  assert.equal(levelAsked({}, '?lv=Temple%20door!'), 0);
  assert.equal(levelAsked(undefined, ''), 0);
});

test('a won level’s grade for the story: the task’s `grades` maps stars to it', () => {
  const grades = { 3: 'still', 2: 'still', 1: 'hasty' };
  assert.equal(gradeOf(grades, 3), 'still');
  assert.equal(gradeOf(grades, 1), 'hasty');
  assert.equal(gradeOf(undefined, 3), undefined);
});

test('registered in the 游戏厅 as a throw (plays wide); the story’s throw beats play its levels by key', () => {
  const reg = JSON.parse(readFileSync(join(root, 'worlds/jiuding/games.json'), 'utf8'));
  const row = reg.games.find((g) => g.id === 'zhazhai');
  assert.ok(row, 'games.json row');
  assert.equal(row.mechanic, '投掷');
  assert.ok(reg.groups.some((g) => g.id === row.group), 'its group exists');
  for (const gone of ['deerarc', 'luwing', 'throwkit', 'caveecho', 'deerhunt', 'deer']) assert.ok(!reg.games.some((g) => g.id === gone && g.replaced !== 'cut'), `${gone}: retired, 砸寨 plays it`);
  assert.equal(reg.projectiles, undefined, 'the old board’s projectile table went with it');
  const tasks = playedTasks(['world', 'h08', 'h11'].flatMap((f) => JSON.parse(readFileSync(join(root, `worlds/jiuding/tasks/${f}.json`), 'utf8')).tasks));
  const keys = new Set(forts.levels.filter((l) => l.key).map((l) => l.key));
  const beats = Object.fromEntries(tasks.filter((t) => t.game === 'zhazhai' && t.deal?.lv).map((t) => [t.id, t.deal.lv]));
  // 暗河 (anhe-dark) went to 守家 2026-10-28 (the 主力 pass, doc/zhuli-placement-2026-10-28.md); its level stays in the build.
  // + the 调息 cut (2026-10-20): 讲堂试法 on 第六回's 讲堂 board, 投一个给我看看 on 今一's.
  assert.deepEqual(beats, { 'deer-wind': 'deer-wind', 'qianye-qiajue': 'jiangtang', 'yishui-reed': 'yishui-reed', 'jin-toulan': 'toulan', 'jin-whiteline': 'faqiu' });
  for (const lv of Object.values(beats)) assert.ok(keys.has(lv), `${lv}: a level of the build`);
  // The marks a beat reads come from its grades.
  const reed = tasks.find((t) => t.id === 'yishui-reed');
  for (const g of Object.values(reed.deal.grades)) assert.ok(Object.hasOwn(reed.marks, g), `grade ${g} is one of its marks`);
});

test('the story’s throws: the book’s place, target and the one thing 小满 has there (the card law)', () => {
  const byKey = Object.fromEntries(forts.levels.filter((l) => l.key).map((l) => [l.key, l]));
  // 第二回: grandfather's bow, before 三试 (no 石子 card yet), no flying sword (bought in 古七).
  assert.deepEqual(byKey['deer-wind'].shots, ['arrow', 'arrow', 'arrow']);
  assert.equal(byKey['deer-wind'].target, 'deer');
  assert.equal(byKey['deer-wind'].place, 'creek');
  // 第五回 暗河: the pebble off the floor, then the bow he carried in — a stone to draw the light, an arrow at it, twice.
  assert.deepEqual(byKey['anhe-dark'].shots, ['red', 'arrow', 'red', 'arrow']);
  assert.equal(byKey['anhe-dark'].target, 'gourd');
  assert.equal(byKey['anhe-dark'].place, 'anhe');
  // 古七: the short flying sword he bought from 钱掌柜 that winter.
  assert.deepEqual(byKey['yishui-reed'].shots, ['yellow', 'yellow', 'yellow']);
  assert.equal(byKey['yishui-reed'].target, 'lu');
  assert.equal(byKey['yishui-reed'].place, 'shoal');
  // 第六回 讲堂试法 (the 调息 cut): the spells 褚先生 taught, four throws for his 四层 — 「扔一回，丹田便空一截」.
  assert.deepEqual(byKey.jiangtang.shots, ['fire', 'ice', 'metal', 'fire']);
  assert.equal(byKey.jiangtang.target, 'still');
  assert.equal(byKey.jiangtang.place, 'jiangtang');
  // 今一 「你投一个给我看看」: 沈芒's, the ball, over the board onto 马小宝's 摇杯.
  assert.deepEqual(byKey.toulan.shots, ['ball', 'ball', 'ball']);
  assert.equal(byKey.toulan.target, 'still');
  assert.equal(byKey.toulan.place, 'campus');
  for (const a of ['dummy', 'proj-fire', 'proj-ice', 'proj-metal', 'prop-bench', 'shaker', 'proj-ball', 'prop-hoop', 'prop-table']) assert.ok([...byKey.jiangtang.art, ...byKey.toulan.art].includes(a), a);
  for (const l of Object.values(byKey)) {
    // Wood and stone by a stream or on a shoal — no tiles, iron or powder kegs (Hanli 10-19: no temple doors in a forest).
    for (const m of l.materials) assert.ok(['wood', 'stone'].includes(m), `${l.key}: ${m}`);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.key} ${lang} ${k}`);
    for (const a of l.art) assert.ok(existsSync(join(out, 'art', `${a}.webp`)), `${l.key}: art/${a}.webp`);
  }
});

test('the 柴房\'s practice rungs: six, made by a seeded generator at build time, climbing — more weasels, more wood, stone lids', () => {
  const rungs = forts.levels.filter((l) => /^chaifang-\d$/.test(l.key ?? ''));
  assert.deepEqual(rungs.map((l) => l.key), ['chaifang-1', 'chaifang-2', 'chaifang-3', 'chaifang-4', 'chaifang-5', 'chaifang-6']);
  const tasks = JSON.parse(readFileSync(join(root, 'worlds/jiuding/tasks/world.json'), 'utf8')).tasks;
  const t = tasks.find((x) => x.id === 'chaifang-huangshulang');
  assert.equal(t.game, 'zhazhai');
  assert.equal(t.climb, undefined, 'no climb of its own: the 砸寨 series deals its yard (games.json series.zhazhai)');
  const series = JSON.parse(readFileSync(join(root, 'worlds/jiuding/games.json'), 'utf8')).series.zhazhai;
  assert.deepEqual(series.levels.map((l) => l.id).slice(0, 6), rungs.map((l) => l.key), 'the series holds the rungs in order, none twice');
  const xu = JSON.parse(readFileSync(join(root, 'worlds/jiuding/places/xu.json'), 'utf8')).places.find((p) => p.id === 'chaifang');
  assert.ok(xu.has.games_pool.from.includes('chaifang-huangshulang'), 'in the 柴房\'s pool');
  rungs.forEach((l, i) => {
    assert.equal(l.place, 'chaifang');
    assert.ok(l.shots.every((s) => s === 'red'), `${l.key}: stones only`);
    for (const m of l.materials) assert.ok(['wood', 'stone'].includes(m), `${l.key}: ${m}`);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.key} ${lang} ${k}`);
    for (const a of l.art) assert.ok(existsSync(join(out, 'art', `${a}.webp`)), `${l.key}: art/${a}.webp`);
    if (i) {
      const p = rungs[i - 1];
      assert.ok(l.weasels.length >= p.weasels.length && l.blocks > p.blocks, `${l.key} stands more than ${p.key}`);
    }
  });
  assert.ok(rungs.at(-1).materials.includes('stone'), 'stone lids by the top');
  // The tops: five layouts of rung 6's size, each its own piles and words — the series' highest (筑基中成).
  const top = forts.levels.filter((l) => /^chaifang-top-\d$/.test(l.key ?? ''));
  assert.deepEqual(top.map((l) => l.key), series.levels.map((l) => l.id).slice(6));
  for (const l of top) {
    assert.equal(l.place, 'chaifang');
    assert.deepEqual([l.weasels.length, l.shots.length], [rungs.at(-1).weasels.length, rungs.at(-1).shots.length], `${l.key}: as hard as rung 6`);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.key} ${lang} ${k}`);
  }
  assert.equal(new Set([...rungs, ...top].map((l) => l.words.zh.description)).size, 11, 'each its own line');
  assert.equal(new Set(rungs.map((l) => l.words.zh.description)).size, 6, 'each its own line');
});

test('five forts, each winnable in kind: weasels to knock out, shots to do it with, words in both languages', () => {
  const levels = forts.levels.filter((l) => !l.key);
  assert.equal(levels.length, 5, `${levels.length} forts`);
  levels.forEach((l, i) => {
    assert.equal(l.id, i + 1, 'ids run 1…n');
    assert.equal(l.theme, 'forest', 'one world, the re-skinned one');
    assert.ok(l.weasels.length >= 1 && l.shots.length >= 1 && l.blocks >= 1);
    for (const s of l.shots) assert.ok(['red', 'yellow', 'blue', 'black', 'arrow'].includes(s), `shot ${s} has a 砸寨 skin`);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.id} ${lang} ${k}`);
    assert.ok(l.stars.oneStar < l.stars.twoStars && l.stars.twoStars < l.stars.threeStars);
  });
  assert.ok(levels.some((l) => l.weasels.includes('LARGE')), 'the chief sits in one fort');
});

test('the bundle is vendored whole: MIT licence, versions named, parses as a module', () => {
  const bundle = readFileSync(join(out, 'zhazhai.min.mjs'), 'utf8');
  assert.match(bundle.slice(0, 400), /Angry Aliens \(MIT/);
  assert.match(bundle.slice(0, 400), /Phaser 3\.90\.0/);
  assert.match(readFileSync(join(out, 'LICENSE.txt'), 'utf8'), /MIT License/);
  assert.match(readFileSync(join(root, 'tools/zhazhai/LICENSE'), 'utf8'), /MIT License/);
  const pkg = JSON.parse(readFileSync(join(root, 'tools/zhazhai/package.json'), 'utf8'));
  for (const [name, v] of Object.entries(pkg.devDependencies)) assert.match(v, /^\d+\.\d+\.\d+$/, `${name} pinned exactly`);
  for (const f of ['zhazhai.min.mjs', 'fragment-worker.min.mjs']) execFileSync(process.execPath, ['--check', join(out, f)]);
  assert.match(bundle, /fragment-worker\.min\.mjs/, 'the worker is loaded beside the bundle');
});

test('every asset the bundle loads is shipped beside it', () => {
  const bundle = readFileSync(join(out, 'zhazhai.min.mjs'), 'utf8');
  const paths = new Set([...bundle.matchAll(/"((?:atlases|audio|shaders|UI|art)\/[\w./-]+\.(?:png|json|frag|woff2?|ogg|webp))"/g)].map((m) => m[1]));
  assert.ok(paths.size >= 8, `found ${paths.size} asset paths`);
  for (const p of paths) assert.ok(existsSync(join(out, p)), p);
  for (const k of ['weasel-s', 'weasel-m', 'weasel-l', 'proj-stone', 'slingshot', 'proj-arrow', 'deer-graze', 'lu-shut', 'place-creek', 'place-shoal']) assert.ok(existsSync(join(out, 'art', `${k}.webp`)), k);
  // Its sounds are the shell's shared bank (games/kit/audio, Hanli 10-22): no sprite of its own, no Phaser audio.
  assert.equal(existsSync(join(out, 'audio')), false, 'no audio copy of its own');
  assert.doesNotMatch(bundle, /audio\/sprites\/sfx-master/);
  assert.match(bundle, /noAudio:\s*!0/);
});

test('the bundle was rebuilt after its source last changed (cd tools/zhazhai && npm run build)', () => {
  assert.equal(forts.source, sourceHash(join(root, 'tools/zhazhai')));
});

// The levels played: headless Chromium on the built bundle, under a fake clock (tools/zhazhai/bot.mjs). Skipped without
// playwright (CI installs none); run it before a push that touches tools/zhazhai.
const pw = playwrightOrNull();
const STORY = ['deer-wind', 'toulan', 'faqiu', 'anhe-dark', 'jiangtang', 'yishui-reed']; // story order: 第二回, 今一, 今二 (Hanli 10-22: 「改成玩」), 第五回, 第六回, 古七
// Off the tightening line: 今二's 投篮 is the easy one, six balls and a long aim arc (Hanli 10-22: 「游戏本身不用改, 可以想办法降低一下难度」).
const EASY = new Set(['faqiu']);
// One seed's game is not the same game twice (bot.mjs), so a level is asked for wins out of several games and never for
// one seed's result: the sensible hand plays seeds 1, 2, … until it has won `need`, `most` games at the longest; the
// lazy hand plays two and wins none. Measured 2026-11-15, 12 sensible games a level: the story's throws and rungs 1–3
// won 12 of 12 (SURE), rungs 4–6 and the top layouts 5 to 9 of 12 (HARD: a rung won 5 in 12 loses all 16 once in
// some 5000 runs); a lazy hand won none of 102. What this catches is a level nobody can win any more, or one a lazy
// hand can — not a level that got somewhat harder: read the games each one took in the test's diagnostics for that.
const SURE = { need: 2, most: 6 }, HARD = { need: 1, most: 16 };
const wonIn = (games) => games.filter((r) => r.won).length;
async function assertHands(t, browser, url, lv, { need, most }) {
  const sensible = [], lazy = [];
  while (sensible.length < most && wonIn(sensible) < need) sensible.push(await playLevel(browser, url, lv, 'sensible', sensible.length + 1));
  for (const seed of [1, 2]) lazy.push(await playLevel(browser, url, lv, 'lazy', seed));
  assert.ok(wonIn(sensible) >= need, `${lv}: sensible won ${wonIn(sensible)} of ${sensible.length}, ${need} wanted ${JSON.stringify(sensible)}`);
  assert.equal(wonIn(lazy), 0, `${lv}: lazy ${JSON.stringify(lazy)}`);
  for (const r of [...sensible, ...lazy]) assert.ok(!r.errors?.length && !r.failed, `${lv}: no page error ${JSON.stringify(r)}`);
  t.diagnostic(`${lv}: sensible won ${wonIn(sensible)} in ${sensible.length} game(s)`);
}

test('each story throw is won by a sensible hand and not by a lazy one, and each is tighter than the one before', { skip: !pw && 'playwright not installed (cd tools && npm install)', timeout: 900000 }, async (t) => {
  const srv = await serve();
  const browser = await pw.chromium.launch();
  try {
    let room = Infinity;
    for (const lv of STORY) {
      const field = await fieldOf(browser, srv.url, lv);
      assert.ok(field, `${lv}: the level starts`);
      const w = windowOf(field);
      assert.ok(w > 0 && (EASY.has(lv) || w < room), `${lv}: room for a first throw ${(w * 100).toFixed(2)}% (the one before: ${(room * 100).toFixed(2)}%)`);
      if (!EASY.has(lv)) room = w;
      await assertHands(t, browser, srv.url, lv, SURE);
    }
  } finally {
    await browser.close();
    srv.close();
  }
});

// The 柴房's rungs (data/chaifang.ts): the first three won as surely as the story's throws, the later ones and the top
// layouts won at all, none by a lazy hand. Some 45 games when all is well.
test('each 柴房 rung and top layout is won by a sensible hand and not by a lazy one', { skip: !pw && 'playwright not installed (cd tools && npm install)', timeout: 1800000 }, async (t) => {
  const srv = await serve();
  const browser = await pw.chromium.launch();
  try {
    // A first load warms the bundle and its atlases (a cold load right after a build can outrun the boot's wait).
    assert.ok(await fieldOf(browser, srv.url, 'chaifang-1'), 'the level starts');
    for (const lv of ['chaifang-1', 'chaifang-2', 'chaifang-3', 'chaifang-4', 'chaifang-5', 'chaifang-6', 'chaifang-top-1', 'chaifang-top-2', 'chaifang-top-3', 'chaifang-top-4', 'chaifang-top-5']) {
      const n = Number(lv.match(/^chaifang-(\d)$/)?.[1] ?? 9);
      await assertHands(t, browser, srv.url, lv, n <= 3 ? SURE : HARD);
    }
  } finally {
    await browser.close();
    srv.close();
  }
});

// Live 2026-10-21: `Texture "zz-proj-fire" has no frame` — Bird.ts asked a thing's own painting (texOf: no frame)
// for a frame by its skin key. What is its own picture is measured whole, as skin.ts sizeOf does.
test('a thing that is its own painting is never asked for a frame by its skin key', () => {
  const bird = readFileSync(join(root, 'tools/zhazhai/src/objects/Bird.ts'), 'utf8');
  assert.doesNotMatch(bird, /texture\.get\(assetKey\)/);
  assert.match(bird, /texFrame \? texture\.get\(texFrame\) : null/);
});
