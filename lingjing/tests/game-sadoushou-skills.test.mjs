// 撒豆布阵's beasts by realm (the realm pass, stage two, 2026-12-10; Hanli: 「你过一遍小游戏吧, 按照境界, 妖, 和技能等都对上.
// 小游戏提高一点花样, 和可玩性」). A story or ladder level (graded: its `realmPhase`) opens each beast's skills not above its realm
// (games/beast-skills.js, the one table): the old ones turn their road role on (犰狳 吐 from 小, 鬿雀 漂 from 大, 蠪侄 炸), the
// new ones play their hooks — and what each hook's event means on this road is core.js BEAST_DOES, held here skill by skill:
// 眠 lies a pack down · 合围 sends packs down both side columns · 大穰 mends the pack beside it · 俯击 stills the squad under its
// column · 食人 carries a file of the squad off until struck · 双龙 pulls a fallen head back up. A 兽潮 night and a 今 board play
// as they did. Then the story: each realm phase brings a skill the one before had not, and every story board still holds a
// first-timer (the human-like hand) while the idle one loses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEAST_DOES, BOTS, aim, beastsOf, bossRows, colMid, colOf, gradedOf, humanBot, newGame, sim, step, waveCount } from '../scripts/games/sadoushou/core.js';
import { DOES, SKILLS, skillsAt } from '../scripts/games/beast-skills.js';
import { storyBoards } from '../tools/td-story.mjs';

const kit = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/sadoushou.json', import.meta.url), 'utf8'));
// the shell these were written on (古五's 息壤 board, zl-xirang-yinshen, a branch slot since the 撒豆 rebuild 2026-12-11): the 石室's
// rung, its shell the same but for its own tuning (`dps`, `difficulty`), set back here
const base = { ...kit.levels.find((l) => l.id === 'bz-shishi-bing'), dps: 0.25, difficulty: 0.85 };
const P = (id) => SKILLS[id].params;
/** A level of `realm` that sends only `waves` (no cards: the belt quiet) and maybe `boss`. */
const lay = (realm, waves, boss = null) => ({ ...base, realmPhase: realm, waves, boss, belt: { ...base.belt, lines: [] } });
const run = (g, sec, x = 0, hold = true) => { for (let t = 0; t < sec; t += 1 / 30) { aim(g, x, hold); step(g, 1 / 30); } return g; };
const events = (g, sec, x = 0, hold = true) => { const out = []; for (let t = 0; t < sec; t += 1 / 30) { aim(g, x, hold); step(g, 1 / 30); out.push(...g.events); g.events.length = 0; } return out; };

test('the dispatch is the table\'s: BEAST_DOES says what every event a hook may return means here, and nothing else', () => {
  assert.deepEqual(Object.keys(BEAST_DOES).sort(), [...DOES].sort());
});

test('skills open by the level\'s realm: 犰狳 spits and lies down from 小, 鬿雀 drift and snatch from 大; a 兽潮 night and a 今 board play as they did', () => {
  const at = (realm) => beastsOf(kit, { ...base, realmPhase: realm });
  assert.ok(!at('qi-zero').qiuyu.spit && at('qi-zero').qiuyu.open.length === 0, '零: a 犰狳 only walks');
  assert.deepEqual(at('qi-xiao').qiuyu.open, ['tu', 'mian']);
  assert.deepEqual(at('qi-xiao').qiuyu.spit, kit.beasts.qiuyu.walker.spit, '吐 open: its walker\'s spit is on');
  assert.ok(!at('qi-zhong').qique.drift && at('qi-zhong').qique.open.length === 0, '中: a 鬿雀 has nothing of 大');
  assert.deepEqual(at('qi-da').qique.open, ['fei', 'piao', 'shiren']);
  assert.deepEqual(at('foundation-xiao').shuanglong.open, ['shuanglong']);
  assert.ok(gradedOf({ realmPhase: 'qi-da' }) && !gradedOf({ realmPhase: 'xinsheng-xiao' }) && !gradedOf({ realmPhase: 'qi-da', roles: {} }));
  assert.equal(beastsOf(kit, { ...base, realmPhase: 'xinsheng-zhong' }), kit.beasts, '今: the kit as it is, no roles');
  const night = { ...base, realmPhase: undefined, roles: { qiuyu: kit.beasts.qiuyu.walker } };
  assert.ok(!('open' in beastsOf(kit, night).qiuyu), 'a night lays its own roles and opens nothing new');
  for (const id of ['mian', 'weihe', 'darang', 'fuji', 'shiren', 'shuanglong']) assert.ok(SKILLS[id].in.includes('sadoushou'), id);
  assert.deepEqual(skillsAt(kit.beasts.chai, 'qi-xiao'), [], 'a 豺 met below 中 has nothing open');
});

test('眠: a 犰狳 pack struck the first time lies down `for` s (it stands, it takes less), then walks on quicker', () => {
  const g = newGame(kit, lay('qi-xiao', [{ t: 0, beasts: [['qiuyu', 30]], speed: 5 }]), { seed: 'mian' });
  run(g, 4, colMid('L'));                                   // it walks on, not struck
  const w = g.live[0], before = w.front;
  assert.ok(w.front < 100 && !w.paused);
  const evs = [];
  for (let t = 0; t < 3 && !evs.some((e) => e.t === 'sleep'); t += 1 / 30) evs.push(...events(g, 1 / 30, 0)); // the stream meets it
  assert.ok(evs.some((e) => e.t === 'sleep' && e.kind === 'qiuyu' && e.sec === P('mian').for), 'it lies down');
  assert.ok(evs.some((e) => e.t === 'skill' && e.skill === 'mian'));
  assert.ok(w.paused, 'asleep');
  const z = w.front;
  run(g, P('mian').for * 0.8, colMid('L'));
  assert.equal(w.front, z, 'it stands while asleep');
  run(g, P('mian').for * 0.4, colMid('L'));
  assert.ok(w.front < z && w.front < before, 'awake, it walks on');
});

test('合围: a 豺 pack come near sends packs down BOTH side columns, each `share` of it — the squad must turn to the sides', () => {
  const g = newGame(kit, lay('qi-zhong', [{ t: 0, beasts: [['chai', 40]], speed: 6 }]), { seed: 'weihe' });
  const evs = events(g, 12, colMid('L'), false);
  const fl = evs.filter((e) => e.t === 'flank');
  assert.deepEqual(fl.map((e) => e.col).sort(), ['L', 'R']);
  for (const e of fl) assert.ok(e.n > 0 && e.n <= Math.round(40 * P('weihe').share), `${e.n}: share of what is left of it`);
  const packs = g.live.filter((w) => w.called);
  assert.ok(packs.every((w) => colOf((w.span[0] + w.span[1]) / 2) !== 'M'), 'down the side columns');
  // the packs called up call no more (one flank a pack)
  assert.equal(fl.length, P('weihe').n);
  assert.ok(g.live.length === 3 || g.wall.hp < g.wall.max, 'three packs on the road');
});

test('大穰: 当康 beside a hurt pack mend it; shot down first, nothing mends', () => {
  const lv = lay('qi-zhong', [{ t: 0, beasts: [['yezhu', 200]], speed: 2 }, { t: 0, beasts: [['dangkang', 10]], speed: 2, span: [0.38, 0.92] }]);
  const g = newGame(kit, lv, { seed: 'darang' });
  run(g, 9, colMid('L'), false);                             // both near (in reach of each other), the boars hurt by nothing yet
  const boars = g.live.find((w) => w.kind == null);
  boars.hp -= 60;                                            // a hurt pack
  const hp = boars.hp, evs = events(g, 2, colMid('L'), false);
  assert.ok(boars.hp > hp, `mended ${hp} → ${boars.hp}`);
  assert.ok(evs.some((e) => e.t === 'heal' && e.hp > 0) && evs.some((e) => e.t === 'skill' && e.skill === 'darang'));
  const h = newGame(kit, lv, { seed: 'darang' });
  run(h, 9, colMid('L'), false);
  h.live.find((w) => w.kind === 'dangkang').hp = 0;          // the 当康 down first
  run(h, 1 / 30, colMid('L'), false);
  const b2 = h.live.find((w) => w.kind == null);
  b2.hp -= 60;
  const hp2 = b2.hp;
  run(h, 2, colMid('L'), false);
  assert.equal(b2.hp, hp2, 'nothing mends');
});

test('俯击: 苍鹰 come near hang in the air over their column, then stoop — the squad under it stands still (no stream) `still` s; stepped aside, nothing', () => {
  const lv = lay('qi-zhong', [{ t: 0, beasts: [['cangying', 30]], speed: 6 }]);
  const under = newGame(kit, lv, { seed: 'fuji' });
  let hovered = false;
  for (let t = 0; t < 20 && !under.stats.stilled; t += 1 / 30) { aim(under, 0, false); step(under, 1 / 30); hovered ||= under.live[0]?.aloft > 0; under.events.length = 0; }
  assert.ok(hovered, 'it hung in the air first');
  assert.equal(under.stats.stilled, 1);
  assert.ok(under.stillT > 0);
  const thrown = under.stats.thrown;
  run(under, P('fuji').still * 0.9, 0, true);
  assert.equal(under.stats.thrown, thrown, 'stilled: no 豆兵 thrown');
  run(under, P('fuji').still * 0.3, 0, true);
  assert.ok(under.stats.thrown > thrown, 'then the stream again');
  const aside = newGame(kit, lv, { seed: 'fuji' });
  const evs = events(aside, 20, colMid('R'), false);
  assert.ok(evs.some((e) => e.t === 'still' && !e.hit), 'it stooped on an empty column');
  assert.equal(aside.stats.stilled, 0);
});

test('银月 calls the stoop: a 苍鹰 up over the squad\'s column, half the time she says where to step — a column under no beast aloft; obeyed, never stilled; at 小 no hawk, no call', () => {
  const lv = lay('qi-zhong', [{ t: 0, beasts: [['cangying', 30]], speed: 6 }]);
  let calls = 0, ups = 0, called = null;
  for (let i = 0; i < 40; i += 1) {
    const g = newGame(kit, lv, { seed: `call${i}` });
    let up = false, call = null;
    for (let t = 0; t < 20 && !g.stats.stilled && !call; t += 1 / 30) {
      aim(g, 0, false); step(g, 1 / 30);
      up ||= g.live[0]?.aloft > 0;
      call = g.events.find((e) => e.t === 'call') ?? null; g.events.length = 0;
    }
    if (!up) continue;
    ups += 1;
    if (!call) continue;
    calls += 1; called ??= `call${i}`;
    assert.equal(call.from, 'M', 'over his column');
    assert.ok(g.live.filter((w) => w.aloft > 0).every((w) => colOf((w.span[0] + w.span[1]) / 2) !== call.col), 'not a column a beast hangs over');
    run(g, 4, colMid(call.col), true); // he does as she says
    assert.equal(g.stats.stilled, 0, `obeyed, never stilled (seed ${i})`);
  }
  assert.ok(ups >= 30 && calls >= ups * 0.3 && calls <= ups * 0.7, `half the time: ${calls} calls of ${ups} stoops`);
  // the coin is her own: the game's dice fall as they did, call or not
  const a = newGame(kit, lv, { seed: called }), b = newGame(kit, lv, { seed: called });
  b.callRand = () => 0.99; // she never calls
  const ca = events(a, 20, 0, false).filter((e) => e.t === 'call').length, cb = events(b, 20, 0, false).filter((e) => e.t === 'call').length;
  assert.deepEqual([ca > 0, cb], [true, 0], 'one called, one did not');
  assert.equal(a.rand(), b.rand(), 'and every other die fell the same');
  // a 大妖 charging down a column: she never sends him into it
  const both = newGame(kit, lv, { seed: called });
  let sent = null;
  for (let t = 0; t < 20 && !sent; t += 1 / 30) {
    aim(both, 0, false); step(both, 1 / 30);
    if (!both.call && both.live[0] && !(both.live[0].aloft > 0)) both.bosses = [{ hp: 1, mode: 'warn', col: 'L' }, { hp: 1, mode: 'rush', col: 'R' }];
    sent = both.events.find((e) => e.t === 'call') ?? null; both.events.length = 0;
  }
  assert.ok(!sent, 'both sides charged, the middle hung over: nowhere right to send him, so she says nothing');
  const low = newGame(kit, lay('qi-xiao', [{ t: 0, beasts: [['cangying', 30]], speed: 6 }]), { seed: 'call0' });
  assert.ok(!events(low, 20, 0, false).some((e) => e.t === 'call'), '小: 苍鹰 has no 俯击 yet, she has nothing to call');
  for (const c of ['L', 'M', 'R']) {
    assert.ok(kit.call[c].length >= 1, c);
    for (const l of kit.call[c]) assert.ok(l.zh && l.en && [...l.zh].length <= 20 && l.en.split(' ').length <= 20, `${c}: ${l.zh}`);
  }
});

test('食人: 鬿雀 come down the squad\'s column carry a file of it off; struck hard enough, or down, they let it go', () => {
  const lv = lay('qi-da', [{ t: 0, beasts: [['qique', 40]], speed: 6, span: [-0.3, 0.3] }]);
  const g = newGame(kit, { ...lv, waves: [{ t: 0, beasts: [['qique', 40]], speed: 6, span: [-0.3, 0.3] }] }, { seed: 'shiren' });
  g.squad = 100;
  let took = null;
  for (let t = 0; t < 30 && !took; t += 1 / 30) { aim(g, 0, false); step(g, 1 / 30); took = g.events.find((e) => e.t === 'snatch'); g.events.length = 0; }
  assert.ok(took, 'it took some');
  assert.equal(took.n, 15, 'a file: TAKE of the squad');
  assert.equal(g.squad, 85);
  let back = null;
  for (let t = 0; t < 10 && !back; t += 1 / 30) { aim(g, 0, true); step(g, 1 / 30); back = g.events.find((e) => e.t === 'drop'); g.events.length = 0; }
  assert.ok(back && back.n === 15, 'struck (or down), it lets go');
  assert.ok(g.squad >= 85 + 15 - 1);
});

test('双龙: the two heads a board lays are a pair — one down, the other standing `within` s pulls it back at `back` of its life; both down, the board is won', () => {
  const head = (at, kind) => ({ beast: 'shuanglong', hp: 400, speed: 3, stand: 60, at, half: 0.22, crush: 8, charge: { kind, first: 99, every: 99, warn: 1.8, speed: 80, to: 4, kill: 0.2 } });
  const lv = lay('foundation-xiao', [{ t: 0, beasts: [['yezhu', 1]], speed: 30 }], [head(-0.17, 'roll'), head(0.17, 'slam')]);
  const g = newGame(kit, lv, { seed: 'twin' });
  run(g, 5, colMid('L'), false);
  assert.equal(g.bosses.length, 2);
  const [a, b] = g.bosses;
  a.hp = 0;
  const evs = events(g, P('shuanglong').within + 0.5, colMid('L'), false);
  const rev = evs.find((e) => e.t === 'revive');
  assert.ok(rev && rev.boss === 0 && rev.by === 1, 'pulled back by its twin');
  assert.equal(a.hp, Math.round(a.max * P('shuanglong').back));
  assert.ok(a.on && g.phase === 'boss');
  a.hp = 0; b.hp = 0;
  run(g, 0.2, colMid('L'), false);
  assert.equal(g.phase, 'won', 'both down together: won');
  // a lone 大妖 of another kind is no pair
  const one = newGame(kit, lay('foundation-xiao', [{ t: 0, beasts: [['yezhu', 1]], speed: 30 }], { ...head(0, 'roll'), beast: 'heyu' }), { seed: 'one' });
  run(one, 5, colMid('L'), false);
  assert.ok(!one.bosses[0].sk);
});

/* ── the story: 花样递进 and still won ── */

const boards = storyBoards().filter((b) => b.game === 'sadoushou');
/** The skills that act on a board: the open ones of every beast it sends (its waves, its 大妖). */
function skillsOn(b) {
  const rows = beastsOf(b.kit, b.level), kinds = new Set([...b.level.waves.flatMap((w) => w.beasts.map(([k]) => k)), ...bossRows(b.level).map((x) => x.beast)]);
  const out = new Set([...kinds].flatMap((k) => rows[k]?.open ?? []));
  if (bossRows(b.level).length) out.add('chong');            // a 大妖 charges (冲, the kit's own)
  return out;
}

test('花样递进: each realm phase brings a beast skill the phases before had not (零 冲 · 炸, 小 吐 · 眠, 中 合围 · 大穰 · 俯击, 大 漂 · 食人, 筑 双龙)', () => {
  // the story's two boards, then the side paths' ladder by its grades (the 撒豆 rebuild, 2026-12-11: the long stretches are branch
  // slots it deals, tests/sadoushou-branch.test.mjs)
  const PH = { 'qi-zero': '零', 'qi-xiao': '小', 'qi-zhong': '中', 'qi-da': '大', 'foundation-xiao': '筑', 'foundation-zhong': '筑', 'foundation-da': '筑' };
  const ladder = kit.levels.filter((l) => l.realm === 'branch').map((level) => ({ kit, level, phase: PH[level.realmPhase] }));
  const seen = new Set(), byPhase = new Map();
  for (const b of [...boards, ...ladder]) for (const s of skillsOn(b)) { if (!seen.has(s)) (byPhase.get(b.phase) ?? byPhase.set(b.phase, []).get(b.phase)).push(s); seen.add(s); }
  for (const phase of ['零', '小', '中', '大', '筑']) assert.ok(byPhase.get(phase)?.length, `${phase}: nothing new (${[...seen]})`);
  for (const s of ['zha', 'tu', 'mian', 'weihe', 'darang', 'fuji', 'piao', 'shiren', 'shuanglong']) assert.ok(seen.has(s), `${s} plays in the story`);
});

test('every story board holds a first-timer (the human-like hand ≥ 34 of 40) and the idle hand loses', () => {
  const low = [];
  for (const b of boards) {
    let won = 0;
    for (let i = 0; i < 40; i += 1) if (sim(b.kit, b.level, humanBot(`h${i}`), { seed: `h${i}` }).won) won += 1;
    if (won < 34) low.push(`${b.lv} ${won}/40`);
    assert.ok(!sim(b.kit, b.level, BOTS.idle, { seed: 'idle' }).won, `${b.lv}: idle wins`);
  }
  assert.deepEqual(low, []);
  assert.deepEqual(boards.map((b) => b.lv), ['zaotai', 'zl-halfyear-huoba'], 'the book\'s two: the rest are branch slots');
  assert.ok(waveCount);
});
