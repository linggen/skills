// 兽潮's finale (Hanli 2026-12-01, at the seventh wave of 第24潮: 「这个兽潮 最后没有结印打大妖的环节」): every night ends on a
// leader — the 大妖 on the task row's `boss` nights, a 头目 (a smaller 大妖 of his 回, `shouchao.leader`) on the others, 结印
// offered against it where the kit has 结印 — and what a night ends with is decided once, in rules/shouchao.mjs `finaleOf`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { bossNight, finaleOf, shouchaoRow, tonight, markOf } from '../scripts/rules/shouchao.mjs';
import { kitOf } from '../scripts/rules/reveal.mjs';
import { huiOrder } from '../scripts/rules/hui.mjs';
import { TIDES } from '../scripts/games/tide.js';
import * as wall from '../scripts/games/shouqiang/core.js';
import * as furnace from '../scripts/games/shoulu/core.js';
import * as gate from '../scripts/games/sadoushou/core.js';
import { callLine, levelDealt as wallLevel } from '../scripts/games/shouqiang.js';
import { dealtOf as gateLevel } from '../scripts/games/sadoushou/tide.js';
import { jieyinCfg } from '../scripts/games/shoulu.js';
import { slowTest } from './_slow.mjs';
import { soonLine } from '../scripts/games/jieyin/helper.js';

const content = loadContent();
const T = content.tasks.tasks.find((t) => t.shouchao);
const C = T.shouchao, L = C.leader;
const creatures = content.creatures?.creatures ?? [];
const LV = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/tide.json', import.meta.url), 'utf8'));
const tableOf = (g) => kitOf(content, g) ?? (content.games?.games ?? []).find((x) => x.id === g && Array.isArray(x.levels));
const START = new Date(2026, 9, 20, 9, 0);
const ctx = (now) => ({ now, quests: [] });
const HOUR = 3600_000;
const SAVES = ['wm-qingshi', '09-snow', '09-qulao']; // 古四 (no 大妖 of his kit met: 狰 and 蠪侄 only), 古五 (合窳), 古八 (every beast open)

const cache = new Map();
function at(target) {
  if (!cache.has(target)) {
    process.env.LINGJING_STAMINA_LIMIT = '0';
    try { cache.set(target, playTo(content, newState(content, 'zh', START), target, { now: START }).state); } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  }
  const s = structuredClone(cache.get(target));
  return { ...s, quests: { ...(s.quests ?? {}), 'guan-shouchao': { done_at: START.toISOString() } }, place: 'waimen', stamina: 100, ...(s.scene ? { scene: null } : {}) };
}
/* A night is a round of the 小游戏抽屉 (rules/drawer.mjs, 2026-12-09): the drawer's card set to 兽潮 and played. */
function dealt(s, now) {
  const p = VERBS.drawer({ ...s, drawer: { seq: 0, plays: {}, closes: {}, ...(s.drawer ?? {}), round: null, offer: { id: 'shouchao', seq: s.drawer?.seq ?? 0 } } }, content, ctx(now), { action: 'play' });
  assert.ok(p.state, `the drawer: ${JSON.stringify(p.result)}`);
  return p.state;
}
function night(s, now, stars = 3) {
  const w = VERBS.win(dealt(s, now), content, ctx(now), { id: T.id, stars });
  assert.ok(w.result.ok, `win: ${JSON.stringify(w.result)}`);
  const r = VERBS.task(w.state, content, ctx(now), { action: 'done', id: T.id });
  assert.ok(r.result.ok, `done: ${JSON.stringify(r.result)}`);
  return r;
}
/* `count` nights, an hour apart, from a save, each won: the night as dealt (tonight, and the row's deal), in order. */
function run(s, count) {
  const out = [];
  let now = new Date(2026, 10, 1, 0, 5);
  for (let i = 0; i < count; i += 1) {
    const t = tonight(content, s), row = shouchaoRow(content, s, now);
    out.push({ t, row });
    s = night({ ...s, stamina: 100 }, now).state;
    now = new Date(now.getTime() + HOUR);
  }
  return { nights: out, state: s };
}

test('the one place: finaleOf(task row, n) — the 大妖 on the boss nights, else the row\'s 头目; a row without `leader` asks for none', () => {
  assert.deepEqual(L, { hp: 0.4, threat: 0.5 }, 'the 头目\'s numbers are the task row\'s, set once');
  for (let n = 1; n <= 40; n += 1) assert.deepEqual(finaleOf(C, n), { boss: bossNight(C, n), leader: L }, `night ${n}`);
  assert.deepEqual(finaleOf({ ...C, leader: undefined }, 5), { boss: false, leader: null });
  // no kit decides it on its own: the makers do not read the boss rhythm
  for (const g of Object.keys(TIDES)) {
    const src = readFileSync(new URL(`../scripts/games/${g}/tide.js`, import.meta.url), 'utf8');
    assert.ok(!/bossNight|shouchao\.boss/.test(src), `${g}: the maker never reads the task row's rhythm`);
  }
  for (const [g, maker] of Object.entries(TIDES)) for (const f of ['night', 'prove', 'withLeader', 'finaleOf']) assert.equal(typeof maker[f], 'function', `${g}.${f}`);
});

slowTest('every night 1–40 on three saves ends on a 头目, or on the 大妖 on a boss night where a kit can bring one — and is won by the human-like hand with no 结印', () => {
  let won = 0, plays = 0;
  for (const save of SAVES) {
    const { nights } = run(at(save), 40);
    const heyuOpen = save !== 'wm-qingshi';
    assert.equal(nights.length, 40);
    for (const { t, row } of nights) {
      const table = tableOf(t.game), kind = TIDES[t.game].finaleOf(table, row.deal);
      const label = `${save} night ${t.n} (${t.game})`;
      assert.equal(row.finale, t.finale, `${label}: the page is told what it ends with`);
      assert.notEqual(t.finale, 'none', label);
      assert.equal(kind, t.finale, `${label}: the deal ends on what the rules decided`);
      if (t.game === 'sadou') assert.equal(t.finale, 'end', `${label}: its run ends on its end beast every night, full size, no 结印`);
      else assert.equal(t.finale === 'boss', Boolean(t.boss), `${label}: a 大妖 only where the night is one`);
      if (bossNight(C, t.n) && heyuOpen && !t.row) assert.equal(t.finale, 'boss', `${label}: a boss night`);
      if (!bossNight(C, t.n) && !t.row && t.game !== 'sadou') assert.equal(t.finale, 'leader', `${label}: any other made night`);
      if (t.row && !t.boss) assert.equal(t.finale, 'leader', `${label}: the hand-made first nights end on one too`);
      // the night as dealt (a hand-made row, a stored level, a made night — its 头目 on it), played three times by the
      // kit's own hand: aimed at 7–8 of 10 (shouchao.phases.fair), so the share over the nights is what holds
      won += ['n0', 'n1', 'n2'].filter((x) => TIDES[t.game].prove(table, row.deal, x, creatures)).length;
      plays += 3;
    }
  }
  assert.ok(won / plays >= 0.55, `${won}/${plays}`);
});

test('a night without `leader` in the task row ends on nothing but what it always had (no kit adds one on its own)', () => {
  const s = { ...at('09-qulao'), shouchao: { n: 5, won: ['shouchao-1', 'shouchao-2', 'shouchao-3', 'shouchao-4', 'shanmen'], told: true } };
  const saved = C.leader;
  try {
    delete C.leader;
    const t = tonight(content, s);
    assert.ok(['none', 'end'].includes(t.finale), 'nothing laid on: its own end beast at most');
    assert.notEqual(TIDES[t.game].finaleOf(tableOf(t.game), t.deal), 'leader');
    for (const g of ['shouqiang', 'sadoushou']) {
      const n = TIDES[g].night(tableOf(g), { seed: 'none', tier: 0.3, boss: false, leader: null, open: () => true });
      assert.equal(TIDES[g].finaleOf(tableOf(g), n.deal), null, g);
    }
    const f = TIDES.shoulu.night(tableOf('shoulu'), { seed: 'none', tier: 0.3, boss: false, leader: null, open: (k) => ['yezhu', 'zheng'].includes(k) });
    assert.equal(TIDES.shoulu.finaleOf(tableOf('shoulu'), f.deal), null);
  } finally { C.leader = saved; }
});

test('the 头目 by kit: 守墙 and 撒豆布阵 lay one made of the 大妖\'s numbers × the row\'s shares; 守家 its elite; 撒豆冲关 its end beast', () => {
  const open = (k) => k !== 'qique';
  // 守墙: the 大妖 row's health × hp, its bite × threat; named 头目; a boss for 结印's sake
  const kit = tableOf('shouqiang'), wk = wall.withRoots(kit, creatures);
  const a = TIDES.shouqiang.night(kit, { seed: 'k1', tier: 0.4, boss: false, leader: L, open });
  const b = TIDES.shouqiang.night(kit, { seed: 'k1', tier: 0.4, boss: true, leader: L, open });
  assert.equal(a.boss, false);
  assert.equal(TIDES.shouqiang.finaleOf(kit, a.deal), 'leader');
  assert.equal(TIDES.shouqiang.finaleOf(kit, b.deal), 'boss');
  const g = wall.newGame(wk, wallLevel(wk, a.deal, ''));
  const row = g.beastKit[wall.LEADER];
  assert.deepEqual([row.boss, row.leader, row.name.zh, row.name.en], [true, true, '头目', 'Pack leader']);
  assert.equal(row.hp, Math.round(wk.beasts.heyu.hp * L.hp));
  assert.equal(row.bite, Math.round(wk.beasts.heyu.bite * L.threat));
  assert.ok(row.hp < wk.beasts.heyu.hp && row.bite < wk.beasts.heyu.bite && row.size < wk.beasts.heyu.size);
  assert.equal(row.wail, undefined, 'no wail: the 大妖\'s own trick');
  assert.equal(wk.beasts[wall.LEADER], undefined, 'the kit\'s table is not touched');
  // 撒豆布阵: the 大妖 row of the same night, its hp and its charge's toll × the shares
  const gk = tableOf('sadoushou');
  const gl = TIDES.sadoushou.night(gk, { seed: 'k2', tier: 0.4, boss: false, leader: L, open });
  const gb = TIDES.sadoushou.night(gk, { seed: 'k2', tier: 0.4, boss: true, leader: L, open });
  const [lb, bb] = [gateLevel(gk, gl.deal).boss, gateLevel(gk, gb.deal).boss];
  assert.deepEqual([lb.leader, bb.leader], [true, undefined]);
  assert.equal(lb.hp, Math.round(bb.hp * L.hp));
  assert.equal(lb.crush, bb.crush * L.threat);
  assert.ok(Math.abs(lb.charge.kill - bb.charge.kill * L.threat) < 0.001);
  assert.equal(TIDES.sadoushou.finaleOf(gk, gl.deal), 'leader');
  // 守家: its elite — gold-ringed, `when: boss|elite`
  const fk = tableOf('shoulu');
  const fl = TIDES.shoulu.night(fk, { seed: 'k3', tier: 0.4, boss: false, leader: L, open: (k) => ['yezhu', 'zheng', 'qiuyu'].includes(k) });
  assert.equal(TIDES.shoulu.finaleOf(fk, fl.deal), 'leader');
  assert.equal(TIDES.shoulu.finaleOf(fk, TIDES.shoulu.night(fk, { seed: 'k3', tier: 0.4, boss: true, leader: L, open: (k) => k !== 'qique' }).deal), 'boss');
  // 撒豆冲关: no 结印 here, and the run ends on its end beast whatever is asked
  const dk = tableOf('sadou');
  assert.equal(TIDES.sadou.boss, false);
  const dn = TIDES.sadou.night(dk, { seed: 'k4', tier: 0.3, boss: false, leader: L, open });
  assert.equal(TIDES.sadou.finaleOf(dk, dn.deal), 'end');
  assert.equal(TIDES.sadou.withLeader(dk, dn.deal, L, {}), dn.deal, 'nothing laid on it');
});

/* A made night with a 头目 played until it is out; 结印's state then. */
test('结印 is offered against the 头目 where the kit has it (lit while it is on the field), with its own cue; never before it', () => {
  // 守墙
  const kit = tableOf('shouqiang'), wk = wall.withRoots(kit, creatures);
  const wn = TIDES.shouqiang.night(kit, { seed: 'o1', tier: 0, boss: false, leader: L, open: (k) => ['yezhu', 'zheng'].includes(k) });
  const g = wall.newGame(wk, wallLevel(wk, wn.deal, '')), seen = { before: false, on: null, soon: false };
  for (let t = 0; t < 900 && !['won', 'lost'].includes(g.phase); t += 0.1) {
    if (g.phase === 'pick') wall.pick(g, wall.BOTS.greedy(g));
    wall.step(g, 0.1);
    const out = g.beasts.some((b) => b.boss && b.hp > 0);
    if (wall.jieyinState(g).soon === 'leader') seen.soon = true;
    if (!out && wall.jieyinState(g).on) seen.before = true;
    if (out) { seen.on = wall.jieyinState(g); break; }
  }
  assert.equal(seen.before, false, '守墙: not lit before it');
  assert.ok(seen.on?.on && seen.on.leader, '守墙: lit, and it is a 头目');
  assert.ok(seen.soon, '守墙: the ready card before its wave knows it is a 头目\'s');
  const helper = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/jieyin.json', import.meta.url), 'utf8')).helper;
  assert.match(soonLine({ helper, seals: {} }, 'jian', 'zh', true), /^头目要来了/);
  assert.match(soonLine({ helper, seals: {} }, 'jian', 'en', true), /pack leader/i);
  assert.match(soonLine({ helper, seals: {} }, 'jian', 'zh'), /^大妖要来了/);
  assert.ok(wk.jieyin.sayLeader.zh.includes('头目') && wk.jieyin.sayLeader.en.toLowerCase().includes('pack leader'), 'its cue, beside the 大妖\'s');
  assert.ok(wk.jieyin.sayLeader.zh.length <= 20 && wk.jieyin.sayLeader.en.split(' ').length <= 20);
  assert.equal(callLine(wk.jieyin, null, [], 'zh', true), wk.jieyin.sayLeader.zh);
  assert.equal(callLine(wk.jieyin, null, [], 'zh', false), wk.jieyin.say.zh);
  // 撒豆布阵
  const gk = tableOf('sadoushou');
  const gn = TIDES.sadoushou.night(gk, { seed: 'o2', tier: 0.5, boss: false, leader: L, open: () => true });
  const lv = gateLevel(gk, gn.deal), jy = gate.jieyinOf(gk, lv);
  assert.equal(jy.when, 'boss');
  assert.equal(jy.sayLeader.zh, gk.leader.say.zh);
  let offered = null, soonSeen = false;
  for (let k = 0; k < 6 && !offered; k += 1) {
    const gg = gate.newGame(gk, { ...lv, jieyin: jy }, { seed: `o${k}` }), bot = gate.humanBot(`o${k}`);
    for (let t = 0; t < 300 && gg.phase !== 'won' && gg.phase !== 'lost'; t += 1 / 30) {
      gate.aim(gg, bot(gg)); gate.step(gg, 1 / 30); gg.events.length = 0;
      assert.ok(!(gg.phase === 'waves' && gate.jieyinState(gg).on), '撒豆布阵: never on the waves');
      if (gate.jieyinState(gg).soon === 'leader') soonSeen = true;
      if (gg.phase === 'boss' && gg.bosses.some((b) => b.hp > 0) && gate.jieyinState(gg).on) { offered = gate.jieyinState(gg); break; }
    }
  }
  assert.ok(offered?.leader, '撒豆布阵: offered while the 头目 stands');
  assert.ok(soonSeen, '撒豆布阵: the ready card before it knows it is a 头目\'s');
  assert.equal(gate.kitFor(gk, lv).beasts[lv.boss.beast].name.zh, '头目', 'named in the banner');
  assert.notEqual(gk.beasts[lv.boss.beast].name.zh, '头目', 'the table itself keeps the beast\'s name');
  // 守家
  const fk = tableOf('shoulu'), fn = TIDES.shoulu.night(fk, { seed: 'o3', tier: 0, boss: false, leader: L, open: (k) => ['yezhu', 'zheng'].includes(k) });
  const row = fn.deal.levels.find((l) => l.id === fn.deal.lv), host = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/jieyin.json', import.meta.url), 'utf8')).hosts.shoulu;
  const cfg = jieyinCfg(host, row), f = furnace.newGame(row, { seed: 'o3', headless: true });
  let lit = false;
  f.wave = row.waves.length - 1; // the last wave, called now
  furnace.callWave(f);
  for (let t = 0; t < 120 && !f.over && !lit; t += 1 / 30) {
    furnace.step(f, 1 / 30);
    if (f.beasts.some((b) => !b.dead && b.elite)) lit = furnace.jieyinState(f, cfg).on;
  }
  assert.ok(lit, '守家: lit while the elite is on the field');
  assert.match(host.sayElite.zh, /头目/);
  // 撒豆冲关: no 头目 to seal against — its 结印 is at the run's end, from 筑基 (tests/sadou-foundation.test.mjs)
  const dk = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/sadou.json', import.meta.url), 'utf8'));
  assert.equal(dk.jieyin.sayLeader, undefined);
  assert.ok(dk.levels.every((l) => !l.jieyin), 'none on a story level');
});

test('the pay: a night with a 头目 pays an ordinary night\'s, star for star (修为 never rises faster than before)', () => {
  const base = { ...at('09-qulao'), shouchao: { n: 5, won: ['shouchao-1', 'shouchao-2', 'shouchao-3', 'shouchao-4', 'shanmen'], told: true } };
  const now = new Date(2026, 10, 3, 9, 5);
  for (const stars of [1, 2, 3]) {
    const t = tonight(content, base);
    assert.ok(['leader', 'end'].includes(t.finale), 'an ordinary night: a 头目 (or the kit\'s end beast)');
    assert.equal(t.boss, false);
    const withLeader = night({ ...base }, now, stars).result;
    assert.equal(withLeader.boss, undefined, 'not paid as a 大妖\'s night');
    const saved = C.leader;
    let without;
    try { delete C.leader; without = night({ ...base }, now, stars).result; } finally { C.leader = saved; }
    assert.deepEqual(withLeader.paid, without.paid, `${stars}★: the same pay`);
    assert.equal(withLeader.stars, without.stars);
  }
  // …and a boss night is still a boss night's (night 7 of the plan: boss pays as it did).
  const boss = { ...base, shouchao: { ...base.shouchao, n: 6 } };
  assert.equal(tonight(content, boss).finale, 'boss');
  assert.equal(night({ ...boss }, now, 3).result.boss, true);
});

slowTest('each kit\'s `prove` wins made nights that end on a 头目, with no 结印; nothing done loses (守墙)', () => {
  const sets = { h05: ['yezhu', 'zheng', 'longzhi'], h07: ['yezhu', 'zheng', 'longzhi', 'qiuyu', 'heyu'], h09: ['yezhu', 'zheng', 'longzhi', 'qiuyu', 'heyu', 'qique'] };
  for (const [game, maker] of Object.entries(TIDES)) {
    const table = tableOf(game);
    let won = 0, all = 0;
    for (const [set, kinds] of Object.entries(sets)) for (const tier of [0, 0.6, 1]) {
      const n = maker.night(table, { seed: `fin|${set}|${tier}`, tier, boss: false, leader: L, open: (k) => kinds.includes(k) });
      assert.ok(n, `${game} ${set} ${tier}: a night`);
      assert.ok(maker.finaleOf(table, n.deal), `${game} ${set} ${tier}: it ends on something`);
      const w = ['f0', 'f1', 'f2'].filter((s) => maker.prove(table, n.deal, s, creatures)).length;
      assert.ok(w >= 1, `${game} ${set} tier ${tier}: lost all three plays`);
      won += w; all += 3;
    }
    assert.ok(won / all >= 0.75, `${game}: ${won}/${all}`);
  }
});

slowTest('the stored twenty (levels/tide.json) are dealt with a 头目 laid on at dealing time: same sig, same stored deal, still won without 结印', () => {
  const huiOf = (l) => l.hui;
  for (const game of Object.keys(TIDES)) {
    const table = tableOf(game), maker = TIDES[game];
    let won = 0, all = 0;
    for (const l of LV[game].levels) {
      const before = JSON.stringify(l.deal);
      const open = (k) => Boolean(creatures.find((c) => c.id === k)?.hui) && huiOrder(content, creatures.find((c) => c.id === k).hui) <= huiOrder(content, huiOf(l));
      const dealt = l.boss ? l.deal : maker.withLeader(table, l.deal, L, { open, tier: l.tier, seed: `s${l.i}` });
      assert.equal(JSON.stringify(l.deal), before, `${game} ${l.i}: the stored deal is not touched`);
      assert.ok(maker.finaleOf(table, dealt), `${game} ${l.i}: ends on something`);
      if (!l.boss && game !== 'sadou') assert.equal(maker.finaleOf(table, dealt), 'leader', `${game} ${l.i}`);
      if (!l.boss && game !== 'sadou' && game !== 'shoulu') assert.equal(maker.finaleOf(table, l.deal), null, `${game} ${l.i}: nothing stored`);
      if (game === 'shoulu' && !l.boss) assert.ok(dealt.levels[0].waves.at(-1).some((g) => g[4]?.share === L.hp), `${game} ${l.i}: its elite is the row's share of the 大妖's life`);
      won += ['g0', 'g1'].filter((s) => maker.prove(table, dealt, s, creatures)).length; // aimed at 7–8 of 10: the share holds
      all += 2;
    }
    assert.ok(won / all >= 0.5, `${game}: ${won}/${all}`);
  }
});

test('a save in the middle of the tides keeps its sequence: what it has `seen` stays seen, a night lost comes back the same', () => {
  const { nights, state } = run(at('09-qulao'), 14);
  const plain = nights.filter(({ t }) => !t.row);
  // the stored levels' sigs are the file's, whatever is laid on the deal
  const stored = new Set(Object.entries(LV).filter(([g]) => !g.startsWith('_')).flatMap(([, v]) => v.levels.map((l) => l.sig)));
  const fromFile = plain.filter(({ t }) => stored.has(t.sig));
  assert.ok(fromFile.length >= 5, 'the tides deal the stored levels first');
  // saved and loaded again (JSON), the save deals the same next night, twice
  const loaded = JSON.parse(JSON.stringify(state));
  const a = tonight(content, loaded), b = tonight(content, loaded);
  assert.equal(a.n, 15);
  assert.deepEqual([a.sig, a.finale, a.game], [b.sig, b.finale, b.game]);
  assert.ok(!loaded.shouchao.seen.includes(a.sig), 'a new layout');
  assert.ok(nights.every(({ t }) => loaded.shouchao.seen.includes(markOf(t.sig)) || t.row), 'every night held is seen (by its mark)');
  // a save that has `seen` a stored level never gets it again; one that has not, gets it as it is
  const next = nights.find(({ t }) => stored.has(t.sig)).t;
  const fresh = { ...at('09-qulao'), shouchao: { n: next.n - 1, won: ['shouchao-1', 'shouchao-2', 'shouchao-3', 'shouchao-4', 'shanmen'], told: true, seen: [], kits: {} } };
  assert.ok(tonight(content, fresh), 'dealt');
  const seenAll = { ...fresh, shouchao: { ...fresh.shouchao, seen: [...stored] } };
  assert.ok(!stored.has(tonight(content, seenAll).sig), 'a night seen is never dealt again');
  // a night put down and dealt again is the same night, 头目 and all
  const p1 = shouchaoRow(content, state, new Date(2026, 11, 9, 9, 0)), p2 = shouchaoRow(content, state, new Date(2026, 11, 12, 22, 0));
  assert.deepEqual(p1.deal, p2.deal);
  assert.equal(p1.finale, p2.finale);
});
