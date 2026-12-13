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
  for (const l of Object.values(byKey).filter((x) => !/^(chaifang|caoren)-/.test(x.key))) {
    // Wood and stone by a stream or on a shoal — no tiles, iron or powder kegs (Hanli 10-19: no temple doors in a forest).
    for (const m of l.materials) assert.ok(['wood', 'stone'].includes(m), `${l.key}: ${m}`);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.key} ${lang} ${k}`);
    for (const a of l.art) assert.ok(existsSync(join(out, 'art', `${a}.webp`)), `${l.key}: art/${a}.webp`);
  }
});

test('the 柴房\'s practice rungs: ten, made by a seeded generator at build time, each one new thing and tighter than the one before; the top one rung of five layouts', () => {
  const rungs = forts.levels.filter((l) => /^chaifang-\d+$/.test(l.key ?? ''));
  assert.deepEqual(rungs.map((l) => l.key), Array.from({ length: 10 }, (_, i) => `chaifang-${i + 1}`));
  const tasks = JSON.parse(readFileSync(join(root, 'worlds/jiuding/tasks/world.json'), 'utf8')).tasks;
  const t = tasks.find((x) => x.id === 'chaifang-huangshulang');
  assert.equal(t.game, 'zhazhai');
  assert.equal(t.climb, undefined, 'no climb of its own: the 砸寨 series deals its yard (games.json series.zhazhai)');
  const series = JSON.parse(readFileSync(join(root, 'worlds/jiuding/games.json'), 'utf8')).series.zhazhai;
  assert.deepEqual(series.levels.filter((l) => l.lane === 'chaifang').map((l) => l.id), [...rungs.map((l) => l.key), 'chaifang-top'], 'the 柴房 lane holds the rungs in order, then the top, none twice');
  assert.deepEqual(series.lanes['chaifang-huangshulang'], ['chaifang'], 'the 柴房 deals its own lane');
  const xu = JSON.parse(readFileSync(join(root, 'worlds/jiuding/places/xu.json'), 'utf8')).places.find((p) => p.id === 'chaifang');
  assert.ok(xu.has.games_pool.from.includes('chaifang-huangshulang'), 'in the 柴房\'s pool');
  // Each rung ONE new thing (Hanli's ladder rule): a material or a throw no rung before it had — or, with neither, the same
  // stones on a new yard (a second weasel, a weasel up on the pile).
  // (the 讲堂's three spells come to his hand together, in one throw of the story: one thing)
  const had = new Set(), thing = (k) => (['fire', 'ice', 'metal'].includes(k) ? 'spells' : k);
  rungs.forEach((l, i) => {
    assert.equal(l.place, 'chaifang');
    const fresh = [...new Set([...l.materials, ...l.ammo].filter((k) => !had.has(k)).map(thing))];
    assert.ok(i === 0 || fresh.length <= 1, `${l.key}: one new thing at most, not ${fresh.join(' ')}`);
    for (const k of [...l.materials, ...l.ammo]) had.add(k);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.key} ${lang} ${k}`);
    for (const a of l.art) assert.ok(existsSync(join(out, 'art', `${a}.webp`)), `${l.key}: art/${a}.webp`);
    assert.ok(l.room > 0, `${l.key}: room for a first throw`);
    if (i) assert.ok(l.room < rungs[i - 1].room, `${l.key}: room ${l.room} tighter than ${rungs[i - 1].key}'s ${rungs[i - 1].room}`);
  });
  for (const k of ['glass', 'stone', 'explosive', 'metal', 'arrow', 'fire', 'ice', 'yellow']) assert.ok(had.has(k), `the rungs teach ${k}`);
  // The top: one rung (`chaifang-top`, rules/series.mjs deals one of its `yards` a day), five layouts built, each its own
  // piles and words, every one tighter than rung 10.
  const top = forts.levels.filter((l) => /^chaifang-top-\d+$/.test(l.key ?? ''));
  assert.deepEqual(top.map((l) => l.key), series.levels.find((l) => l.id === 'chaifang-top').yards);
  for (const l of top) {
    assert.equal(l.place, 'chaifang');
    assert.ok(l.ammo.every((k) => had.has(k)) && l.materials.every((k) => had.has(k)), `${l.key}: nothing the rungs did not teach`);
    assert.ok(l.weasels.length >= rungs.at(-1).weasels.length, `${l.key}: as many weasels as rung 10`);
    assert.ok(l.room < rungs.at(-1).room, `${l.key}: room ${l.room} tighter than rung 10's ${rungs.at(-1).room}`);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.key} ${lang} ${k}`);
  }
  assert.equal(new Set([...rungs, ...top].map((l) => l.words.zh.description)).size, 15, 'each its own line');
});

test('the 讲堂\'s 草人 (Hanli 2026-12-13): eight rungs and a top of three halls, its own lane; stones, then 褚先生\'s five one a rung in the book\'s order, all five, the sword — one new throw a rung, each tighter than the one before', () => {
  const rungs = forts.levels.filter((l) => /^caoren-\d+$/.test(l.key ?? ''));
  assert.deepEqual(rungs.map((l) => l.key), Array.from({ length: 8 }, (_, i) => `caoren-${i + 1}`));
  const series = JSON.parse(readFileSync(join(root, 'worlds/jiuding/games.json'), 'utf8')).series.zhazhai;
  assert.deepEqual(series.levels.filter((l) => l.lane === 'jiangtang').map((l) => l.id), [...rungs.map((l) => l.key), 'caoren-top']);
  assert.deepEqual(series.lanes['jiangtang-shifa'], ['jiangtang'], 'the 讲堂早课 deals the 草人 lane');
  const task = JSON.parse(readFileSync(join(root, 'worlds/jiuding/tasks/happenings.json'), 'utf8')).tasks.find((t) => t.id === 'jiangtang-shifa');
  assert.equal(task.game, 'zhazhai');
  // The first rung is stones (before 古六 he has no spell); each next one adds one throw, the five in the book's order
  // (06-第六回: 火弹 · 冰锥 · 金刃 · 木藤 · 土墙), then all five, then the sword (古七).
  const had = new Set(), fresh = [];
  rungs.forEach((l, i) => {
    assert.equal(l.place, 'jiangtang');
    assert.equal(l.target, 'still');
    const added = l.ammo.filter((k) => !had.has(k));
    assert.ok(added.length <= 1, `${l.key}: one new throw at most, not ${added.join(' ')}`);
    fresh.push(added[0] ?? null);
    for (const k of l.ammo) had.add(k);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.key} ${lang} ${k}`);
    for (const a of l.art) assert.ok(existsSync(join(out, 'art', `${a}.webp`)), `${l.key}: art/${a}.webp`);
    assert.ok(l.room > 0, `${l.key}: room for a first throw`);
    if (i) assert.ok(l.room < rungs[i - 1].room, `${l.key}: room ${l.room} tighter than ${rungs[i - 1].key}'s ${rungs[i - 1].room}`);
  });
  assert.deepEqual(fresh, [null, 'fire', 'ice', 'metal', 'wood', 'earth', null, 'yellow']);
  assert.deepEqual(rungs[0].shots, ['red', 'red', 'red'], 'stones only on the first');
  assert.deepEqual(['fire', 'ice', 'metal', 'wood', 'earth'].filter((k) => rungs[6].ammo.includes(k)).length, 5, 'all five on the seventh');
  const top = forts.levels.filter((l) => /^caoren-top-\d+$/.test(l.key ?? ''));
  assert.deepEqual(top.map((l) => l.key), series.levels.find((l) => l.id === 'caoren-top').yards);
  for (const l of top) {
    assert.equal(l.place, 'jiangtang');
    assert.ok(l.ammo.every((k) => had.has(k)), `${l.key}: nothing the rungs did not teach`);
    assert.ok(l.room < rungs.at(-1).room, `${l.key}: room ${l.room} tighter than rung 8's ${rungs.at(-1).room}`);
    for (const lang of ['zh', 'en']) for (const k of ['name', 'description', 'teachingFocus']) assert.ok(l.words[lang][k], `${l.key} ${lang} ${k}`);
  }
  assert.equal(new Set([...rungs, ...top].map((l) => l.words.zh.description)).size, 11, 'each its own line');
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
// lazy hand plays two and wins none. Measured 2026-11-15, 12 sensible games a level: the story's throws won 12 of 12;
// the 柴房's yards (2026-12-12, 20 games each) at least 17 of 20 — two wins in six miss once in some 10000 runs. What this catches is a level nobody can win any more, or one a lazy
// hand can — not a level that got somewhat harder: read the games each one took in the test's diagnostics for that.
const SURE = { need: 2, most: 6 };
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
      // The room the build measured (games/zhazhai/levels.json, what the series grades by) is windowOf's on this field.
      const w = forts.levels.find((l) => l.key === lv).room;
      assert.ok(Math.abs(windowOf(field) - w) < 0.002, `${lv}: the built room ${w} is windowOf's ${windowOf(field)}`);
      assert.ok(w > 0 && (EASY.has(lv) || w < room), `${lv}: room for a first throw ${(w * 100).toFixed(2)}% (the one before: ${(room * 100).toFixed(2)}%)`);
      if (!EASY.has(lv)) room = w;
      await assertHands(t, browser, srv.url, lv, SURE);
    }
  } finally {
    await browser.close();
    srv.close();
  }
});

// The 柴房's rungs (data/chaifang.ts) and the top's five layouts, each won as surely as the story's throws, none by a lazy
// hand (20 games a level by tools/zhazhai/bot.mjs, 2026-12-12: the sensible hand won at least 17 of 20 on each, lazy
// none). Some 70 games when all is well.
test('each 柴房 rung and top layout is won by a sensible hand and not by a lazy one', { skip: !pw && 'playwright not installed (cd tools && npm install)', timeout: 1800000 }, async (t) => {
  const srv = await serve();
  const browser = await pw.chromium.launch();
  try {
    // A first load warms the bundle and its atlases (a cold load right after a build can outrun the boot's wait).
    assert.ok(await fieldOf(browser, srv.url, 'chaifang-1'), 'the level starts');
    for (const lv of forts.levels.map((l) => l.key).filter((k) => /^chaifang-/.test(k ?? ''))) await assertHands(t, browser, srv.url, lv, SURE);
  } finally {
    await browser.close();
    srv.close();
  }
});

// The 讲堂's 草人 rungs (data/caoren.ts) and the top's three halls, as the 柴房's (the sensible hand taps a 土墙 over its dummy).
test('each 草人 rung and top hall is won by a sensible hand and not by a lazy one', { skip: !pw && 'playwright not installed (cd tools && npm install)', timeout: 1800000 }, async (t) => {
  const srv = await serve();
  const browser = await pw.chromium.launch();
  try {
    assert.ok(await fieldOf(browser, srv.url, 'caoren-1'), 'the level starts');
    for (const lv of forts.levels.map((l) => l.key).filter((k) => /^caoren-/.test(k ?? ''))) await assertHands(t, browser, srv.url, lv, SURE);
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
