// 格斗 · his hand, one new move a 回 (step 2 of the series, 2026-12-11; the review's § 4.2; core.js v8 header). Each move
// works from its 回 and does nothing before it (fighter-arts.test.mjs holds the table against the book), and 相克 reads
// the one table (wuxing.js): two shots meeting, his 掌心火 into a root the book names. His 法 (冰锥 · 金刃 · 土墙), 进退 and
// the 绝 are gone (2026-12-21, classic Street Fighter: Ryu's three by motion — fighter-arts.test.mjs locks it).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../scripts/games/fighter.js';
import { QI, gapOpen, meGap, meet, rulesOf } from '../scripts/games/fighter/core.js';
import { loadContent } from '../scripts/content.mjs';
import { playModule, playOnce } from '../tools/board-bots.mjs';

const LEVELS = new Map(loadContent().games.games.filter((g) => g.mechanic === '格斗' && !g.replaced).flatMap((g) => g.levels ?? []).map((l) => [l.id, l]));
const level = (id, book) => { const l = structuredClone(LEVELS.get(id)); if (book !== undefined) l.me.book = book; return l; };
/** A bout past its call, her hands still (she never thinks, never shoots), a stock of 气 in his. */
const bout = (book, id = 'heqi') => {
  const s = F.newGame('hand', 1, { levels: [level(id, book)] });
  s.me.qi = 3 * QI; s.foe.think = 1e9; s.foe.cd.ice = 1e9; s.foe.cd.feijian = 1e9;
  return run(s, 1400);
};
const run = (s, ms) => { for (let t = 0; t < ms; t += 10) s = F.tick(s, 10); return s; };
const press = (s, d) => F.act(s, d).state;
const mine = (s, mv) => s.shots.find((x) => x.who === 'me' && x.mv === mv);
const FIRE = { g: 'light', motion: ['d', 'df', 'f'] }; // ↓↘→ + 拳: the 掌心火
/** Her committed thrust (入隙's `commit`), begun `ago` ms back, from where she stands. */
const thrust = (s, ago = 0) => { s.foe.act = { k: 'thrust', at: s.t - ago, m: { ...s.R.foe.moves.thrust }, hit: false, shot: 0 }; return s; };

test('法 and its three are gone: H, the 冰锥 · 金刃 · 土墙 by name, and their old motions (↓← 拳, ↓→ 腿) make nothing of theirs', () => {
  for (const book of ['g5', 'g6', 'g9']) {
    for (const g of ['fa', 'bingzhui', 'jinren', 'tuqiang']) { const s = run(press(bout(book), { g }), 300); assert.ok(!s.shots.some((x) => x.who === 'me') && !s.me.act && !s.earth, `${book}: ${g} by name does nothing`); }
    const motion = (g, dir) => press(press(press(press(bout(book), { g: 'crouch', on: true }), { g: 'walk', dir }), { g: 'crouch', on: false }), { g });
    assert.equal(run(motion('light', -1), 20).me.act?.k, 'light', `${book}: ↓← + 拳 is a 拳`);
    assert.ok(!run(motion('lkick', 1), 300).shots.some((x) => x.who === 'me'), `${book}: ↓→ + 腿 throws nothing`);
  }
});

test('相克: two shots meeting, what is overcome goes, what overcomes flies on; same element both; unrelated ones and a light pass', () => {
  const m = (el) => ({ el }), h = (el) => ({ el });
  assert.deepEqual(meet(m('water'), h('fire')), { hers: true }, '冰锥 puts out the 火弹 (书: 冰锥灭火弹)');
  assert.deepEqual(meet(m('fire'), h('metal')), { hers: true }, '火 curls the 金刃 (金得火而缺)');
  assert.deepEqual(meet(m('fire'), h('water')), { mine: true }, '火 is put out by 秦雁\'s 冰锥: 火灭一切 is gone');
  assert.deepEqual(meet(m('metal'), h('wood')), { hers: true });
  assert.deepEqual(meet(m('fire'), h('fire')), { mine: true, hers: true });
  assert.equal(meet(m('fire'), h('earth')), null, '火 and 祁长松\'s stamp do not touch');
  assert.equal(meet(m('fire'), h(null)), null, '马小宝\'s mirror is a light, no element');
  // in the field: his 掌心火 meets her 火 — fire on fire, both go (北风's smoke, fighter-ground.test.mjs)
  const s = bout('g6');
  s.shots.push({ who: 'foe', kind: 'fire', mv: 'ice', el: 'fire', from: s.foe.x, x: s.me.x + 260, y: 104, vx: -300, id: 9e6 });
  const after = run(press(s, FIRE), 400);
  assert.ok(!after.shots.some((x) => x.id === 9e6) && !mine(after, 'palmfire'), 'both gone');
  // …and her 金刃 it curls and flies on (金得火而缺)
  const b = bout('g6');
  b.shots.push({ who: 'foe', kind: 'blade', mv: 'ice', el: 'metal', from: b.foe.x, x: b.me.x + 260, y: 104, vx: -300, id: 9e7 });
  const on = run(press(b, FIRE), 400);
  assert.ok(!on.shots.some((x) => x.id === 9e7) && mine(on, 'palmfire'), 'her 金刃 gone, his fire on');
});

test('相克 into a root the book names: 祁长松 is 土行 (06:153) — his 掌心火 (fire) neither overcomes it nor is overcome; a water root takes it × UNDER', () => {
  for (const id of ['fengtou', 'qiecuo-qichangsong']) assert.equal(rulesOf(LEVELS.get(id)).foe.root, 'earth', id);
  assert.equal(rulesOf(LEVELS.get('heqi')).foe.root, null, 'no root where the book names none');
  const lost = (root) => {
    const l = level('fengtou', 'g6'); l.foe.root = root;
    let s = F.newGame('root', 1, { levels: [l] });
    s.foe.think = 1e9; s.foe.cd.ice = 1e9; s.foe.cd.feijian = 1e9;
    s = run(s, 1400);
    s.foe.x = s.me.x + 300;
    const bal = s.foe.bal;
    s = run(press(s, FIRE), 900);
    return bal - s.foe.bal;
  };
  const plain = lost(null);
  assert.ok(plain > 0, 'the 掌心火 lands');
  assert.equal(lost('earth'), plain, '土行: whole');
  assert.ok(Math.abs(lost('water') / plain - 0.75) < 0.1, `水: ×0.75`);
});

test('随风 (古七): a fresh step toward her as her blade lands leads it aside — nothing taken, she staggers, the 隙 opens; not in 古六', () => {
  const led = (book) => {
    let s = bout(book);
    s.foe.x = s.me.x + 200;
    s = run(thrust(s), s.R.foe.moves.thrust.startup - 80);
    const hp = s.me.hp;
    s = press(s, { g: 'walk', dir: 1 });
    s = run(s, 100);
    return { s, hp };
  };
  const { s, hp } = led('g7');
  assert.equal(s.parried, 1, 'led aside');
  assert.equal(s.me.hp, hp, 'nothing taken');
  assert.ok(s.foe.stun > s.t && !s.foe.act, 'she staggers');
  assert.ok(gapOpen(s), 'her whole strength led aside: the 隙');
  const g6 = led('g6');
  assert.equal(g6.s.parried, 0, '古六: no 随风');
  assert.ok(g6.s.me.hp < g6.hp, '古六: the thrust lands');
});

test('入隙 (古七): while her whole strength is out (or led aside) a blow lands × 3; before it lands it is the counter; not in 古六', () => {
  const open = (book, ago) => gapOpen(thrust(bout(book), ago));
  const T = rulesOf(level('heqi')).foe.moves.thrust;
  assert.equal(open('g7', T.startup + 20), true, 'her thrust out');
  assert.equal(open('g7', T.startup - 50), false, 'still winding up: no 隙');
  assert.equal(open('g7', T.startup + T.active + 20), false, 'gone by: no 隙');
  assert.equal(open('g6', T.startup + 20), false, '古六: no 入隙');
  // a 拳 into the 隙 (after 随风) against a 拳 on her standing
  const hit = (s) => { const bal = s.foe.bal; s = run(press(s, { g: 'light' }), 300); return { d: bal - s.foe.bal, s }; };
  let s = bout('g7'); s.foe.x = s.me.x + 120; s.foe.thin = s.t + 400; s.foe.stun = s.t + 400;
  const into = hit(s);
  let p = bout('g6'); p.foe.x = p.me.x + 120; p.foe.stun = p.t + 400;
  const plain = hit(p);
  assert.ok(plain.d > 0 && Math.abs(into.d / plain.d - 3) < 0.4, `× 3: ${into.d} against ${plain.d}`);
  assert.equal(into.s.ruxi, 1, 'counted');
});

test('禹步 (古七): the back-step is untouchable its first part, nine prints behind; 古六\'s is the plain hop', () => {
  const back = (book) => { let s = bout(book); for (const dir of [-1, 0, -1]) s = press(s, { g: 'walk', dir }); return run(s, 30); };
  const s = back('g7');
  assert.equal(s.me.act?.k, 'backstep');
  assert.ok(s.me.act.yubu && s.fx.some((f) => f.kind === 'yubu'), '禹步');
  const p = back('g6');
  assert.equal(p.me.act?.k, 'backstep');
  assert.ok(!p.me.act.yubu, '古六: the plain hop');
});

test('轻身 (古八): W again in the air is one more step on it, once; not in 古七', () => {
  const twice = (book) => { let s = run(press(bout(book), { g: 'jump' }), 200); const vy = s.me.vy; s = run(press(s, { g: 'jump' }), 20); return { s, vy }; };
  const { s, vy } = twice('g8');
  assert.ok(s.me.airStep && s.me.vy > vy, 'up again');
  assert.ok(!twice('g7').s.me.airStep, '古七: no step on the air');
  const again = run(press(s, { g: 'jump' }), 20);
  assert.ok(again.me.vy < s.me.vy, 'once a jump');
});

test('眼睛 (古九): a blow into her last 340 ms of wind-up is a counter (160 before) — nothing to press', () => {
  const into = (book) => {
    let s = bout(book);
    s.foe.x = s.me.x + 120;
    const T = s.R.foe.moves.thrust, L = s.R.me.light;
    s = thrust(s, T.startup - 260 - L.startup); // his 拳 lands with 260 ms of her wind-up left
    return run(press(s, { g: 'light' }), L.startup + 30).fx.some((f) => f.kind === 'counter');
  };
  assert.equal(into('g9'), true, '古九: seen');
  assert.equal(into('g8'), false, '古八: too early to be a counter');
});

/* The new keys are not a way round the bout: a hand that only presses 法, and one that only flicks toward her (随风 has no
   lockout of its own), lose every level that gives them — as the masher, the wall and the idle hand do (fighter-reach). At
   cd 1300 the 法 masher stood through 秦雁's moves (fights since 2026-12-21) (流云, 复天, 论二) and 老井: 冰锥 put out every 冰锥 of hers. On 接镜 (jiejing-ma) it
   won 18 of 20: each 冰锥 broke 马小宝's beam before it was thrown — now 冰锥 is thin (「只是细」) and never breaks a move.
   Before this step, a 符 masher there won 5 of 20 (a 火 masher 4, a forward flick 20: an older hole, not this test's). */
test('a hand that only flicks toward her loses every level with 随风', () => {
  const toward = (x) => Math.sign(x.foe.x - x.me.x) || 1;
  const flick = (x) => (x.end ? null : { g: 'walk', dir: (x.t / 100 | 0) % 2 ? toward(x) : 0 });
  for (const L of LEVELS.values()) {
    const arts = rulesOf(L).arts;
    for (const [name, hand, on] of [['flick', flick, arts.suifeng]]) {
      if (!on) continue;
      assert.ok(!playModule(F, hand, { tries: 3, deal: { levels: [L] }, limit: 180000 }).won, `${L.id}: the ${name} won`);
    }
  }
});

/* Her bouts became fights on 2026-12-21, and a hand that only stood and threw 掌心火 won half of them: it does her half the
   harm now (`armor`, as 祁长松's light), and her how line says so. */
test('秦雁\'s bouts are not won by 掌心火 thrown from afar', () => {
  for (const id of ['liuyun', 'futian', 'lun2-qinyan']) {
    const L = LEVELS.get(id);
    let won = 0;
    for (let i = 1; i <= 20; i++) if (playOnce(F, (x) => (x.end || (x.me.cdPf ?? 0) > 0 ? null : FIRE), { seed: `bot-${i}`, deal: { levels: [L] }, limit: 180000 }).won) won += 1;
    assert.ok(won <= 5, `${id}: 掌心火 alone won ${won} of 20`);
    assert.match(L.how.zh.desk, /掌心火伤她不多/, id);
  }
});

/* 接镜's old hole (step 3, 2026-12-11): a hand that only flicked toward 马小宝 won 20 of 20 — walked into his mirror, he only
   poked, and six pokes were the bout's six. Then the bout counted his beams alone; since 2026-12-21 it is a normal fight, won
   by knocking him down (Hanli: 「格斗游戏就是要打的」), and the mirror lifted is still held through a blow (`steady`): a 符
   masher had won 5 by breaking each beam before it was thrown, a 火 masher 9. */
test('接镜 is won by knocking him down, and the lazy hands lose there — a forward flick, a 掌心火 masher', () => {
  const jj = LEVELS.get('jiejing-ma');
  assert.equal(jj.stage.win, 'yield', 'no count of beams: his footing emptied, he yields');
  const toward = (x) => Math.sign(x.foe.x - x.me.x) || 1;
  const hands = { flick: (x) => (x.end ? null : { g: 'walk', dir: (x.t / 100 | 0) % 2 ? toward(x) : 0 }), 火: (x) => (x.end ? null : FIRE) };
  for (const [name, hand] of Object.entries(hands)) {
    let won = 0;
    for (let i = 1; i <= 20; i++) if (playOnce(F, hand, { seed: `bot-${i}`, deal: { levels: [jj] }, limit: 180000 }).won) won += 1;
    assert.ok(won <= 2, `接镜: the ${name} hand won ${won} of 20`);
  }
});

/* The shadows learn his two (step 3; core.js v9): 六重 his 随风, 七重 his 入隙 — each with its tell and its answer. */
const shadow = (id) => { const s = F.newGame('shadow', 1, { levels: [level(id)] }); s.me.qi = 0; s.foe.think = 1e9; s.foe.cd.ice = 1e9; s.foe.cd.feijian = 1e9; return run(s, 1400); };
test('her 随风 (六重 on): a step in toward his blow, called; a blow that lands in it is led aside and he staggers — a low goes under it', () => {
  const into = (g, crouch) => {
    let s = shadow('xinmo-6');
    s.foe.x = s.me.x + 130;
    s = press(s, { g, crouch });
    s.foe.act = { k: 'sui', at: s.t, m: { startup: 0, active: s.R.foe.moves.sui.window, recover: 60 }, hit: false, shot: 0 };
    const bal = s.foe.bal;
    s = run(s, 160);
    return { s, lost: bal - s.foe.bal };
  };
  const mid = into('light', false);
  assert.equal(mid.lost, 0, 'led aside: nothing taken');
  assert.ok(mid.s.me.stun > mid.s.t, 'he staggers');
  const low = into('lkick', true);
  assert.ok(low.lost > 0, 'the low 腿 goes under her step');
  assert.equal(rulesOf(level('xinmo')).foe.ai.suifeng, 0, '五重 has none');
});

test('her 入隙 (七重): his whole strength out (a 上步 heavy) shows a 隙 on him, and her blade into it lands × 2; a light shows none', () => {
  const s0 = shadow('xinmo-7');
  let s = press(s0, { g: 'heavy' });
  s = run(s, s.R.me.heavy.startup + 20);
  assert.ok(meGap(s), 'his heavy out: the 隙');
  let l = run(press(shadow('xinmo-7'), { g: 'light' }), 80);
  assert.ok(!meGap(l), 'a light commits nothing');
  assert.equal(meGap(run(press(shadow('xinmo-6'), { g: 'heavy' }), 220)), false, '六重 has no 入隙');
  // her poke into the 隙 against her poke into him standing
  const take = (xi) => { let x = shadow('xinmo-7'); x.foe.x = x.me.x + 120; x.foe.moves = 20; x.foe.act = { k: 'poke', at: x.t, m: { ...x.R.foe.moves.poke }, hit: false, shot: 0, xi }; const hp = x.me.hp; x = run(x, x.R.foe.moves.poke.startup + 20); return hp - x.me.hp; };
  assert.equal(take(true), 2 * take(false), '× 2');
});

/* 阿禾 from hiding (step 3, core.js allyStep — 第五回's 青藤 on 邹青松, 第九回's 树根 on 老井, 「就扯了那么一霎」): one mechanism, the
   level's `ally`: at its time she pins the foe a beat and the light on him thins (a 隙 his 入隙 takes, where he has it). */
test('阿禾\'s vine and roots: 邹青松 pinned three times, 老井 once — his hands stopped, a 隙 on him; never while he is aloft', () => {
  for (const [id, times] of [['zou-chase', 3], ['laojing-hetan', 1]]) {
    const L = level(id);
    assert.equal(L.ally.times, times, id);
    assert.ok(L.lines.ally?.zh && L.lines.ally?.en, `${id}: her line`);
    let s = F.newGame('ally', 1, { levels: [L] });
    s.foe.think = 1e9; s.allyAt = s.t + 20;
    s = run(s, 60);
    assert.equal(s.tally.ally, 1, `${id}: pinned`);
    assert.ok(s.foe.stun > s.t && s.foe.thin > s.t, `${id}: held, and thin`);
    let air = F.newGame('ally', 1, { levels: [L] });
    air.foe.think = 1e9; air.allyAt = air.t; air.foe.air = true; air.foe.y = 80; air.foe.vy = 0;
    air = F.tick(air, 10);
    assert.equal(air.tally.ally ?? 0, 0, `${id}: not while aloft`);
  }
});
