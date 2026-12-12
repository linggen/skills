// tests/phone-board.test.mjs — the board kit the phone app ships (tools/phone-board.mjs, tools/phone/board-kit.json):
// exactly what each of 第一回's boards needs to play in a local webview, closed over its imports, nothing of the rest of
// the skill; split into packs (one common, one per board) with every file in exactly one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOARDS_JSON, boardFiles, boardsTable, importsOf, inRulesBundle, kitGames, kitPacks, laterArt, leaveOut, packOf } from '../tools/phone-board.mjs';
import { played, playedScene } from './played.mjs';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KIT = JSON.parse(fs.readFileSync(path.join(SKILL, 'tools/phone/board-kit.json'), 'utf8'));
const files = boardFiles('shouqiang');
const set = new Set(files);
const jsOf = (fs_) => fs_.filter((f) => /\.m?js$/.test(f) && !f.endsWith('phaser.min.mjs') && !f.includes('/vendor/'));
const js = jsOf(files);
const WORLD = path.join(SKILL, 'worlds/jiuding');
const scene = (id) => JSON.parse(fs.readFileSync(path.join(WORLD, 'chapters/00-prologue/scenes', `${id}.json`), 'utf8'));

test('the kit holds the host page, the game, its level and the shared sound kit', () => {
  for (const f of ['scripts/games/phone/index.html', 'scripts/games/phone/host.js', 'scripts/games/shouqiang.js', 'scripts/games/shouqiang/shouqiang.min.mjs',
    'scripts/games/shouqiang/core.js', 'scripts/games/shouqiang/art/baicai-bg.webp', 'scripts/vendor/phaser.min.mjs', 'worlds/jiuding/levels/shouqiang.json',
    'scripts/games/kit/sound.js', 'scripts/games/kit/audio/sounds.json', 'scripts/games/kit/audio/sfx.m4a']) assert.ok(set.has(f), `${f} is in the kit`);
});

// 卷一: every chapter whose `juan` is 1 (蒙山 · 外门 · 筑基 · 冀州), 古 and 今 alike (doc/lingjing-phone.md step 2).
const CHAPTERS = path.join(WORLD, 'chapters');
const juan1 = fs.readdirSync(CHAPTERS).filter((c) => JSON.parse(fs.readFileSync(path.join(CHAPTERS, c, 'chapter.json'), 'utf8')).juan === 1);
// As played: a scene's boards and a task's game are placed from levels.json (tests/played.mjs).
const scenes1 = juan1.flatMap((c) => fs.readdirSync(path.join(CHAPTERS, c, 'scenes')).filter((f) => f.endsWith('.json'))
  .map((f) => playedScene(JSON.parse(fs.readFileSync(path.join(CHAPTERS, c, 'scenes', f), 'utf8')).id)));
const TASKS = played().tasks.tasks;
const taskOf = (id) => TASKS.find((t) => t.id === id);

test('every board 卷一 stands is in the kit (a board missing here is a 「在 Mac 上玩」 on the phone: add it to tools/phone/board-kit.json)', () => {
  const boards = scenes1.flatMap((s) => (s.show ?? []).filter((c) => c.card === 'board').map((c) => [s.id, c.id, taskOf(c.id)?.game]));
  assert.ok(boards.length >= 60, "卷一's boards");
  for (const [scene, id, g] of boards) assert.ok(g && kitGames().includes(g), `${scene} · ${id}: ${g} is in the kit`);
  assert.ok(scenes1.some((s) => (s.exits ?? []).some((e) => e.game?.kind === 'duel')) && kitGames().includes('kapai'), 'the fight room');
});

test("the day's boards (兽潮 · 本王考考你 …), the 秘境's and the 奇遇's are in the kit (the camera 结印 is the Mac's)", () => {
  const live = new Set(JSON.parse(fs.readFileSync(path.join(WORLD, 'games.json'), 'utf8')).games.filter((g) => g.group !== 'old').map((g) => g.id));
  const day = TASKS.filter((t) => t.kind === 'board' && t.period && live.has(t.game) && !['lianliankan', 'jieyin'].includes(t.game));
  assert.ok(day.some((t) => t.id === 'shouchao') && day.some((t) => t.id === 'benwang-kao'), 'the tide and the 考');
  for (const t of day) assert.ok(kitGames().includes(t.game), `${t.id}: ${t.game} is in the kit`);
  for (const g of ['shoulu', 'sadou', 'huarong', 'wuziqi', 'luoshu', 'pintu', 'kailu']) assert.ok(kitGames().includes(g), `${g} is in the kit`);
});

for (const game of kitGames()) {
  const mine = boardFiles(game), have = new Set(mine), dynamic = new Set(KIT.games[game].dynamic ?? []);
  test(`${game}: every static import of every shipped script is shipped (the closure holds)`, () => {
    for (const f of jsOf(mine)) for (const dep of importsOf(path.join(SKILL, f))) assert.ok(have.has(path.relative(SKILL, dep).split(path.sep).join('/')), `${f} imports ${path.relative(SKILL, dep)}`);
  });
  test(`${game}: every file a shipped script names by URL is shipped, except what the kit lists as loaded on demand`, () => {
    for (const f of jsOf(mine)) {
      const text = fs.readFileSync(path.join(SKILL, f), 'utf8');
      for (const [, rel] of text.matchAll(/new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g)) {
        if (rel.endsWith('/') || rel.startsWith('./boards.json')) continue; // a folder: its files are named by the data inside; the table is written
        const target = path.relative(SKILL, path.resolve(path.dirname(path.join(SKILL, f)), rel)).split(path.sep).join('/');
        // A module the shipped scripts name but this board never loads (the rest of a shared file's reach) is let be
        // only when it is another board of the kit; anything else must be here.
        if (/^scripts\/games\/[a-z]+\.js$/.test(target) && kitGames().includes(path.basename(target, '.js'))) continue;
        assert.ok(have.has(target) || dynamic.has(target), `${f} names ${target}`);
      }
    }
  });
}

test('every 大场面 卷一 lays under a beat ({景=id}) is in the kit as piece-<id>, played by the host page', () => {
  const pieces = new Set([...scenes1, ...TASKS].flatMap((s) => [...JSON.stringify(s).matchAll(/\{景=([a-z]+)\}/g)].map((m) => m[1])));
  assert.ok(pieces.size >= 8, "卷一's pieces");
  for (const id of pieces) {
    assert.equal(KIT.games[`piece-${id}`]?.piece, id, `${id} is in the kit`);
    assert.equal(boardsTable().games[`piece-${id}`].piece, id, `${id} is in the host's table`);
    const def = fs.readFileSync(path.join(SKILL, `scripts/setpieces/${id}.js`), 'utf8');
    const art = [...def.matchAll(/'(art\/[^']+\.webp)'/g)].map((m) => `worlds/jiuding/${m[1]}`);
    const have = new Set(boardFiles(`piece-${id}`));
    for (const f of [...art, 'scripts/setpiece.js', `scripts/setpieces/${id}.js`]) assert.ok(have.has(f), `${id} ships ${f}`);
  }
});

test("卷一's fights: every card a foe deals, and the foe, have their art in the kapai pack; so has every card", () => {
  const cards = JSON.parse(fs.readFileSync(path.join(WORLD, 'cards.json'), 'utf8')).cards;
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
  const creatures = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(WORLD, 'creatures.json'), 'utf8')).creatures.map((c) => [c.id, c]));
  const kapai = new Set(boardFiles('kapai'));
  const fights = scenes1.flatMap((s) => (s.exits ?? []).filter((e) => e.game?.kind === 'duel').map((e) => e.game));
  assert.ok(fights.length >= 5, "卷一's fights"); // the 大比's three rounds, 邹青松, 九层师兄 and 老井 are 格斗 boards since 2026-10-31
  for (const f of fights) {
    for (const id of [...(f.foe?.deck ?? []), ...(f.foe?.extra ?? [])]) if (byId[id]?.art) assert.ok(kapai.has(`worlds/jiuding/${byId[id].art}`), `${f.id}: ${id}'s art`);
    const c = creatures[f.creature];
    if (c?.art) assert.ok(kapai.has(`worlds/jiuding/${c.art}`), `${f.id}: the foe's art`);
  }
  // The 丹囊's pills are named from the fight table (games/kapai.js ctxOf `pillNames`), never their ids.
  assert.ok(kapai.has('worlds/jiuding/levels/kapai.json'), "the fight table (the pills' names)");
  // A hand grows across the story (the 书 · 游戏 cards of doc/cards.md): every card with art ships.
  for (const c of cards) if (c.art && fs.existsSync(path.join(WORLD, c.art))) assert.ok(kapai.has(`worlds/jiuding/${c.art}`) || boardFiles('kapai').length === 0, `${c.id}'s art`);
});

// The two seams the URL test cannot read (10-28: 成语接龙's dictionary, 对对子's tones, the 古七/古八 拼图's places and
// 华容道's 扣子/瓦砾 sets were all missing from the phone): a module's fetch of a world file by a folder URL
// (`fetch(new URL('chengyu.json', WORLD))`), and the art a board is DEALT (a task's `deal`, a games.json row's data).
// What a board has on the phone: its packs, a later chapter's art (fetched after install: tools/phone-assets.mjs) and the
// world JSON the app answers from the rules' bundle.
let packsOnce = null;
const shipped = (id) => { const { common, games, fetched, world } = (packsOnce ??= kitPacks()); return new Set([...common, ...(games[id] ?? []), ...fetched.map((f) => f.path), ...world]); };
test('every world file a kit module fetches by a folder URL is in its packs', () => {
  for (const id of kitGames()) {
    const have = shipped(id), mod = KIT.games[id].module;
    for (const f of [mod, ...(KIT.games[id].modules ?? [])]) {
      const text = fs.readFileSync(path.join(SKILL, f), 'utf8');
      const world = /const WORLD = new URL\('([^']+)', import\.meta\.url\)/.exec(text)?.[1];
      if (!world) continue;
      const dir = path.posix.normalize(path.posix.join(path.posix.dirname(f), world));
      for (const m of text.matchAll(/fetch\(new URL\('([^']+)', WORLD\)\)/g)) assert.ok(have.has(`${dir}/${m[1]}`.replace(/\/+/g, '/')), `${id}: ${dir}/${m[1]}`);
    }
  }
});

test("the art every kit board is dealt (its tasks' deals, its games.json rows) is in its packs", () => {
  const rows = [...TASKS.filter((t) => t.game && !t.cut).map((t) => [t.game, t.deal]),
    ...JSON.parse(fs.readFileSync(path.join(WORLD, 'games.json'), 'utf8')).games.filter((g) => !g.replaced).map((g) => [g.id, { d: g.data, l: g.levels, a: g.art }])];
  for (const [id, deal] of rows) {
    if (!KIT.games[id]) continue;
    const have = shipped(id), text = JSON.stringify(deal ?? {});
    const named = [...text.matchAll(/"(worlds\/[^"]+\.(?:webp|png|jpg))"/g)].map((m) => m[1]).concat([...text.matchAll(/"(art\/[^"]+\.webp)"/g)].map((m) => `worlds/jiuding/${m[1]}`));
    for (const f of named) if (fs.existsSync(path.join(SKILL, f))) assert.ok(have.has(f), `${id}: ${f}`);
  }
});

test("a board's own name (its meta.name) travels in the table, for the phone's 游戏厅", () => {
  const t = boardsTable().games;
  assert.deepEqual(t.fuqin.name, { zh: '抚琴', en: 'The qin' });
  assert.equal(t.sadou.name.zh, '撒豆冲关');
  assert.equal(t.zhazhai.name.zh, '砸寨');
  // one step to another's meta: a 割绳子 beat's (ropebeats.js), 华容道's table (MIJING)
  assert.equal(t.rentrope.name.zh, '算账 · 肉上秤');
  assert.equal(t.luoborope.name.zh, '喂饭桶 · 一根萝卜');
  assert.deepEqual(t.huarong.name, { zh: '华容道', en: 'Huarong Pass' });
  assert.deepEqual(Object.keys(t).filter((id) => !id.startsWith('piece-') && !t[id].name), [], 'every board tile has its name');
  assert.ok(Object.entries(t).every(([id, g]) => !id.startsWith('piece-') || !g.name), 'a 大场面 is no tile');
});

test('packs: every file in exactly one, the host page and the table in the common one, within a budget', () => {
  const { common, games, fetched, world } = kitPacks();
  const seen = new Map();
  for (const [name, list] of [['common', common], ...Object.entries(games), ['fetched', fetched.map((f) => f.path)], ['world', world]]) for (const f of list) {
    assert.ok(!seen.has(f), `${f} in ${seen.get(f)} and ${name}`);
    seen.set(f, name);
  }
  for (const id of kitGames()) for (const f of boardFiles(id)) assert.ok(['common', id, 'fetched', 'world'].includes(seen.get(f)), `${id} needs ${f}`);
  assert.ok(common.includes('scripts/games/phone/host.js') && common.includes('scripts/games/kit/sound.js'));
  assert.deepEqual(Object.keys(boardsTable().games).sort(), kitGames().sort());
  assert.equal(BOARDS_JSON, 'scripts/games/phone/boards.json');
  const bytes = [...seen.keys()].reduce((n, f) => n + fs.statSync(path.join(SKILL, f)).size, 0);
  // 卷一's boards (24 games), the fight with every card and creature, and eight 大场面 (10-26 step 2: ~44 MB; step 1's
  // 第一回 alone was ~17.8 MB). The phone keeps them bundled until ~100 MB (doc/lingjing-phone.md, decided 10-26).
  // 10-27: + the camera 结印's pack (the hand model, ~19 MB).
  // 10-31: + 邹青松's, 九层师兄's and 老井's fighter sheets (~1.3 MB with their faces).
  // 12-12: + 拼图's own place pictures (games.json pintu `pics`): 藏经阁 · 柴房 · 饭堂 in its pack, 涿鹿 · 江州 · 岐山 · 琅琊台 ·
  // 淮水渡口 · 广陵 fetched (~4.4 MB; 81 MiB in all).
  assert.ok(bytes < 84 * 1024 * 1024, `all packs ${bytes} B`);
});

test('nothing outside the kit: no other game, no art of another board, within a budget', () => {
  assert.ok(files.every((f) => !f.startsWith('scripts/games/zhazhai/') && !f.startsWith('scripts/games/sadou') && !f.startsWith('worlds/jiuding/chapters/')));
  // The camera 结印 (10-27): its own pack, loaded on demand — never in a board's pack or the common one.
  for (const id of kitGames().filter((g) => g !== 'jieyin')) assert.ok(!boardFiles(id).includes('scripts/games/jieyin/helper.js'), `${id} carries the 结印 helper`);
  assert.ok(!set.has('scripts/games/jieyin/helper.js'), 'the 守墙关 kit carries the 结印 helper');
  const { common, games } = kitPacks();
  assert.ok(games.jieyin.includes('scripts/games/jieyin/helper.js') && games.jieyin.includes('scripts/vendor/mediapipe/hand_landmarker.task'), 'the 结印 pack holds the helper and the hand model');
  assert.ok(!common.some((f) => f.startsWith('scripts/vendor/mediapipe/')), 'the hand model stays out of the common pack');
  const bytes = files.reduce((n, f) => n + fs.statSync(path.join(SKILL, f)).size, 0);
  // 守墙关 with the shared kit: since step 2 every bed of the sound kit is shared (4.2 MB of it).
  assert.ok(bytes < 10 * 1024 * 1024, `kit is ${bytes} B`);
});

test('the pack holds every file byte for byte', () => {
  const { pack, manifest } = packOf(files);
  const head = pack.readUInt32BE(0);
  assert.deepEqual(JSON.parse(pack.subarray(4, 4 + head).toString('utf8')), manifest);
  for (const f of files) {
    const [at, len] = manifest[`/${f}`];
    assert.ok(pack.subarray(4 + head + at, 4 + head + at + len).equals(fs.readFileSync(path.join(SKILL, f))), f);
  }
});

// The phone's shelf and pouch draw a thing's picture from the common pack (the story screen's, never a board's): every
// thing any shop sells — a place's own shop (`has.shop.goods`) or a visiting one — has its art there (Hanli 10-28:
// 「有的物品有图片有的没有, mac上都有图片」 — 回气丹 · 铁蒺藜 · 散火诀 · 草人 wear their card's art under art/cards).
test('every thing a shop sells has its picture in the common pack', () => {
  const { common } = kitPacks(), have = new Set(common);
  const items = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(WORLD, 'items.json'), 'utf8')).items.map((i) => [i.id, i]));
  const sold = new Set();
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    // A place's own shop and a visiting one (`goods`), and a visit's odd one (rules/visiting.mjs visitorGoods `odd`).
    for (const k of ['goods', 'odd']) if (Array.isArray(v[k])) for (const g of v[k]) if (typeof g === 'string') sold.add(g);
    Object.values(v).forEach(walk);
  };
  for (const f of fs.readdirSync(path.join(WORLD, 'places'))) if (f.endsWith('.json')) walk(JSON.parse(fs.readFileSync(path.join(WORLD, 'places', f), 'utf8')));
  for (const f of ['world.json', 'rewards.json']) walk(JSON.parse(fs.readFileSync(path.join(WORLD, f), 'utf8')));
  for (const id of ['mend-pill', 'huiqi-pill', 'tieji-bao', 'sanhuo-jian', 'caoren-zha', 'bamboo-sword']) assert.ok(sold.has(id), `${id} is sold (外门库房)`);
  for (const id of sold) {
    const art = items[id]?.art;
    if (art && fs.existsSync(path.join(WORLD, art))) assert.ok(have.has(`worlds/jiuding/${art}`), `${id}: ${art} in the common pack`);
  }
});

// A board's sound on the phone (Hanli 10-28: 「兽潮游戏在手机上没有声音」): the shell plays every board's sounds from one
// bank (games/kit/audio: sounds.json, bank.json, the sprite and each kit's bed, ogg or m4a by what the webview plays).
// Every file the bank names for a sound a kit board can make is in the common pack — as m4a: the phone's WebKit cannot
// decode ogg, so the packs leave out an ogg that has its m4a (leaveOut), and the sound kit asks m4a when the ogg is not there.
test('every sound a kit board names is in the phone bundle (the bank, the sprite, its kit\'s bed as m4a; no ogg beside an m4a)', () => {
  const have = new Set(kitPacks().common);
  const AUDIO = 'scripts/games/kit/audio';
  const maps = JSON.parse(fs.readFileSync(path.join(SKILL, AUDIO, 'sounds.json'), 'utf8'));
  const bank = JSON.parse(fs.readFileSync(path.join(SKILL, AUDIO, 'bank.json'), 'utf8'));
  for (const f of ['sounds.json', 'bank.json', bank.sprite.m4a]) assert.ok(have.has(`${AUDIO}/${f}`), f);
  assert.ok(!have.has(`${AUDIO}/${bank.sprite.ogg}`), 'the sprite\'s ogg is left out (its m4a is there)');
  for (const id of kitGames()) {
    const kit = maps.games?.[id]?.kit ?? 'board', bed = maps.kits?.[kit]?.music;
    if (!bed) continue;
    assert.ok(have.has(`${AUDIO}/${bank.music[bed].m4a}`), `${id}: its ${kit} bed (${bank.music[bed].m4a})`);
    assert.ok(!have.has(`${AUDIO}/${bank.music[bed].ogg}`), `${id}: its ${kit} bed's ogg is left out`);
  }
  // Every sound id a rule names is in the bank: a slice of the sprite or a ZzFX recipe.
  const named = [maps.base, ...Object.values(maps.kits ?? {}).map((k) => k.events), ...Object.values(maps.games ?? {}).map((g) => g.events)]
    .flatMap((r) => Object.values(r ?? {}).flatMap((v) => (v == null ? [] : typeof v === 'string' || Array.isArray(v) ? [v].flat() : [v.sound].flat())))
    .filter(Boolean);
  for (const s of new Set(named)) {
    const def = maps.sounds?.[s];
    assert.ok(def, `${s} is a sound`);
    if (!def.zzfx) for (const slice of [def.slice ?? def.sprite ?? []].flat()) if (typeof slice === 'string') assert.ok(bank.sprite.map[slice], `${s}: ${slice} in the sprite`);
  }
});

test('the phone\'s 拼图 carries every 秘境 重\'s painting (a 机关 拼图 room deals its 重\'s backdrop: rules/mijing.mjs mijingRow)', () => {
  const tiers = JSON.parse(fs.readFileSync(path.join(SKILL, 'worlds/jiuding/mijing.json'), 'utf8')).tiers;
  const have = new Set(boardFiles('pintu'));
  for (const t of tiers) assert.ok(have.has(`worlds/jiuding/${t.backdrop}`), `${t.id}: ${t.backdrop}`);
});

// What the phone's packs leave out (leaveOut): a paint source, and an ogg that has its m4a — by rule, on a tiny fixture.
test('leaveOut: an ogg with an m4a twin goes, an ogg without one stays, a paint source goes, finished pictures stay', () => {
  const fixture = [
    'scripts/games/kit/audio/sfx.m4a', 'scripts/games/kit/audio/sfx.ogg', // twins: the ogg goes
    'scripts/games/kit/audio/music/lone.ogg', // no m4a beside it: stays
    'scripts/games/kit/audio/music/other.m4a', // an m4a alone: stays
    'worlds/jiuding/art/items-comic/herb.webp', 'worlds/jiuding/art/items-comic/src/herb.webp', // finished stays, paint source goes
    'worlds/jiuding/art/people/src-hero.webp', 'worlds/jiuding/art/people/baba.webp', // a name that merely starts with src stays
    'scripts/games/shouqiang/art/units.webp', 'scripts/games/shouqiang/art/src/units-layers.webp',
    'scripts/src/not-art.js', // a src folder outside art is code, not a paint source
  ];
  const kept = leaveOut(fixture);
  assert.deepEqual(kept, [
    'scripts/games/kit/audio/sfx.m4a', 'scripts/games/kit/audio/music/lone.ogg', 'scripts/games/kit/audio/music/other.m4a',
    'worlds/jiuding/art/items-comic/herb.webp', 'worlds/jiuding/art/people/src-hero.webp', 'worlds/jiuding/art/people/baba.webp',
    'scripts/games/shouqiang/art/units.webp', 'scripts/src/not-art.js',
  ]);
  // …and a pack built from the kept files carries exactly those, byte for byte.
  const bodies = Object.fromEntries(fixture.map((f) => [f, `body of ${f}`]));
  const { pack, manifest } = packOf(kept, bodies);
  assert.deepEqual(Object.keys(manifest), kept.map((f) => `/${f}`));
  const head = pack.readUInt32BE(0), at = (f) => { const [o, n] = manifest[`/${f}`]; return pack.subarray(4 + head + o, 4 + head + o + n).toString(); };
  for (const f of kept) assert.equal(at(f), bodies[f]);
  // An ogg whose m4a is not in the list (it is on disk, but not shipped) stays: nothing else would play.
  assert.deepEqual(leaveOut(['a/x.ogg']), ['a/x.ogg']);
});

test('the real packs: no paint source, no ogg beside an m4a, every other ogg is listed', () => {
  const { common, games } = kitPacks();
  const all = [...common, ...Object.values(games).flat()];
  assert.ok(all.length > 500, 'the packs hold the kit');
  assert.deepEqual(all.filter((f) => /(^|\/)art\/(.+\/)?src\//.test(f)), []);
  const have = new Set(all);
  assert.deepEqual(all.filter((f) => f.endsWith('.ogg') && have.has(f.replace(/\.ogg$/, '.m4a'))), []);
  assert.ok(all.some((f) => f.startsWith('worlds/jiuding/art/items-comic/') && !f.includes('/src/')), 'the finished comic icons stay');
});

// The phone ships the first chapter's art and the whole game's; a later chapter's art is fetched after install, by content
// hash (doc/asset-pack-spec.md § The phone), and the world JSON the rules' bundle holds is answered from there.
test('packs leave out a later chapter\'s art and the world JSON the rules hold; never code, never the first chapter\'s', () => {
  const { common, games, fetched, world } = kitPacks();
  const packed = [...common, ...Object.values(games).flat()];
  const later = laterArt();
  assert.ok(fetched.length > 50, 'a later chapter\'s art is fetched');
  for (const f of fetched) {
    assert.ok(f.pack.startsWith('ch-') && f.order > 0, `${f.path}: ${f.pack}`);
    assert.ok(!/\.(?:m?js|wasm|html?|css)$/.test(f.path), `code is never fetched: ${f.path}`);
  }
  assert.deepEqual(packed.filter((f) => later.has(f) || inRulesBundle(f)), [], 'no pack holds what is fetched or answered from the rules');
  assert.ok(world.includes('worlds/jiuding/games.json') && world.every((f) => !f.includes('/art/')), 'the world JSON outside art');
  assert.ok(packed.includes('worlds/jiuding/art/games/fighter/xiaoman.json'), 'a sheet table beside the art stays');
  assert.ok(packed.includes('scripts/vendor/mediapipe/hand_landmarker.task') && packed.includes('scripts/games/jieyin/helper.js'), '结印 stays');
  // The first chapter's people stay (the story screen's faces).
  for (const f of KIT.story) assert.ok(packed.includes(f) || later.has(f), f);
  assert.ok(packed.includes('worlds/jiuding/art/people/baba.webp'));
  // Nothing in the rules' bundle is missing from it: the app has every left-out JSON to answer with.
  for (const f of world) assert.ok(fs.existsSync(path.join(SKILL, f)), f);
});

// Hanli 2026-12-09: a 游戏厅 board never touches the player's save, on either device. The Mac's arcade.js mounts a board with its deal
// alone; the phone host deals the rules seams (roll · begin · sealBook · sealed · wake) to a STORY board (`task`) only. The app's
// LingjingBoard.rulesOpenFor holds the same line a second time (linggen-mobile test/lingjing_arcade_test.dart).
test('the phone host deals no rules seam to a 游戏厅 board: every one comes after `if (!task) return d;`', () => {
  const src = fs.readFileSync(path.join(SKILL, 'scripts/games/phone/host.js'), 'utf8');
  const body = src.slice(src.indexOf('async function dealOf('), src.indexOf('let go = null'));
  const gate = body.indexOf('if (!task) return d;');
  assert.ok(gate > 0, 'a board with no task returns its deal as it is');
  const before = body.slice(0, gate);
  assert.ok(!/rules\(/.test(before) && !/\bd\.(roll|begin|sealBook|sealed|wake|rest|marks)\b/.test(before), 'nothing before the gate reaches the rules');
  for (const seam of ['d.roll =', 'd.begin =', 'd.sealBook =', 'd.sealed =', 'd.wake =']) assert.ok(body.indexOf(seam) > gate, `${seam} only for a story board`);
});
