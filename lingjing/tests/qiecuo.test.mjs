// 切磋 · 演武场 — the daily bout of 格斗 after the 大比 (Hanli 2026-10-28: 「宗门大比的剧情过后, 可以弄一个每天一次的日常比武切磋,
// 让用户玩格斗…」). Since 2026-12-09 a bout is a round of the 小游戏抽屉 (rules/drawer.mjs): no cooldown, 体力 the only limit.
// The gate, a bout's end (won, lost or put down), the opponents and styles in turn, the climb by his realm, the pay and its
// falling share (rules/qiecuo.mjs); and the board's sparring rules (fighter/core.js: her 稳 emptied, she yields; the incense
// out, a judge).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, staminaCost } from '../scripts/state.mjs';
import { look, playTo, VERBS } from '../scripts/rules.mjs';
import { drawerEntries } from '../scripts/rules/drawer.mjs';
import { boutOf, boutShare, climbOf, levelOf, qiecuoHere, qiecuoRow } from '../scripts/rules/qiecuo.mjs';
import * as F from '../scripts/games/fighter.js';
import { rulesOf } from '../scripts/games/fighter/core.js';
import { bot } from '../scripts/games/bots/fighter.js';

const content = loadContent();
const T = content.tasks.tasks.find((t) => t.qiecuo);
const C = T.qiecuo;
const T0 = new Date(2026, 9, 28, 9, 0);
const at = (h, m = 0, d = 28) => new Date(2026, 9, d, h, m);
const ctx = (now) => ({ now, quests: [] });
const row = (s, now) => (look(s, content, ctx(now)).tasks ?? []).find((t) => t.id === T.id) ?? null;

const cache = new Map();
function save(target) {
  if (!cache.has(target)) {
    process.env.LINGJING_STAMINA_LIMIT = '0';
    try { cache.set(target, playTo(content, newState(content, 'zh', T0), target, { now: T0 }).state); } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  }
  return { ...structuredClone(cache.get(target)), place: 'yanwu', stamina: 100, stamina_at: T0.toISOString() };
}
/* The 小游戏抽屉's card set to 切磋 and played: its round open (rules/drawer.mjs). */
function dealt(s, now) {
  const p = VERBS.drawer({ ...s, drawer: { seq: 0, plays: {}, closes: {}, ...(s.drawer ?? {}), round: null, offer: { id: 'qiecuo', seq: s.drawer?.seq ?? 0 } } }, content, ctx(now), { action: 'play' });
  assert.equal(p.result.ok, true, JSON.stringify(p.result));
  return p.state;
}
const task = (s, c, cx, args) => VERBS.task(dealt(s, cx.now), c, cx, args);
/* A bout won with its stars, then counted, in its round. */
function won(s, now, stars = 3) {
  const w = VERBS.win(dealt(s, now), content, ctx(now), { id: T.id, stars });
  assert.ok(w.result.ok, `win: ${JSON.stringify(w.result)}`);
  const d = VERBS.task(w.state, content, ctx(now), { action: 'done', id: T.id });
  assert.ok(d.result.ok, `done: ${JSON.stringify(d.result)}`);
  return d;
}
const AFTER = 'wm-baishi'; // the first scene past the 大比 beat (wm-jiaxin) where he stands free

test('the row: a 格斗 board, the 小游戏抽屉\'s, opened by the 大比, its opponents 格斗 levels', () => {
  assert.equal(T.game, 'fighter');
  assert.ok(!('every_h' in content.balance.events.qiecuo), 'no cooldown since 2026-12-09');
  assert.equal(C.after, 'wm-jiaxin');
  assert.ok(content.chapters['00-waimen'].beats.find((b) => b.id === 'dabi').scenes.includes('wm-jiaxin'), 'the 大比 beat\'s');
  for (const o of C.opponents) {
    const l = levelOf(content, o.level);
    assert.ok(l, o.level);
    assert.equal(l.stage.win, 'yield', `${o.id}: a sparring stage`);
    assert.ok(C.lines.some((x) => x.who === o.id), `${o.id}: a frame line`);
  }
  assert.ok(C.styles.length >= 3);
});

test('unlock: never before the 大比 is over; dealt by the drawer after it, offered in its round', () => {
  const has = (st) => drawerEntries(content, st, T0).some((e) => e.id === 'qiecuo');
  for (const before of ['wm-qianye', 'wm-dabi', 'wm-juesai', 'wm-jiaxin']) assert.equal(has(save(before)), false, `${before}: not yet`);
  const s = save(AFTER);
  assert.ok(has(s), 'dealt after the 大比');
  assert.equal(row(s, T0), null, 'never outside its round');
  const r = row(dealt(s, T0), T0);
  assert.ok(r, 'offered in its round');
  assert.equal(r.status, 'offered');
  assert.equal(r.leave, true, '收手 is his');
  assert.equal(r.deal.once, true, 'a loss ends the bout');
  assert.equal(r.deal.levels.length, 1);
});

test('no cooldown: bout after bout the same hour, each the drawer\'s round, the next bout each time', () => {
  let s = save(AFTER);
  const first = row(dealt(s, at(9)), at(9));
  s = won(s, at(9)).state;
  assert.equal(s.drawer.round, null, 'won: the round settled');
  const again = row(dealt(s, at(9, 1)), at(9, 1));
  assert.equal(again.status, 'offered', 'at once, no wait');
  assert.equal(again.bout, first.bout + 1);
});

test('a bout lost is over, unpaid, its 体力 taken; put down before a move (收手) is free and deals the same bout again', () => {
  const s0 = save(AFTER);
  const lost = task(s0, content, ctx(at(9)), { action: 'lost', id: T.id });
  assert.ok(lost.result.ok);
  assert.equal(lost.result.outcome, 'lost');
  assert.equal(lost.state.progress, s0.progress, 'a loss pays nothing');
  assert.ok(lost.state.stamina < s0.stamina, 'its 体力 taken');
  assert.equal(lost.state.drawer.round, null);
  const left = task(s0, content, ctx(at(9)), { action: 'leave', id: T.id });
  assert.ok(left.result.ok);
  assert.equal(left.state.stamina, s0.stamina, 'before a move: free');
  assert.equal(left.result.drawer?.cancelled, 'qiecuo');
  // the bout dealt is the save's and n's alone: asked twice, the same
  assert.deepEqual(boutOf(content, s0), boutOf(content, structuredClone(s0)));
});

test('rotation: the style never repeats bout to bout; the opponent met least comes, never the last when another is open', () => {
  let s = save(AFTER), now = at(9);
  const seen = [];
  for (let i = 0; i < 8; i += 1) {
    const b = boutOf(content, s);
    seen.push(b);
    s = task(s, content, ctx(now), { action: 'lost', id: T.id }).state;
    now = new Date(now.getTime() + 3.1 * 3600_000);
  }
  for (let i = 1; i < seen.length; i += 1) assert.notEqual(seen[i].style.id, seen[i - 1].style.id, `bout ${i + 1}: a new style`);
  assert.ok(new Set(seen.map((b) => b.style.id)).size >= 3, 'the styles come round');
  // with more opponents open (as each is painted and added), never the same one twice running, the least met first
  const wide = { ...content, tasks: { ...content.tasks, tasks: content.tasks.tasks.map((t) => (t.qiecuo ? { ...t, qiecuo: { ...t.qiecuo, opponents: [
    { id: 'qinyan', level: 'qiecuo-qinyan' }, { id: 'lufang', level: 'qiecuo-lufang' }, { id: 'qichangsong', level: 'qiecuo-qichangsong' }] } } : t)) } };
  let w = save(AFTER), wn = at(9);
  const foes = [];
  for (let i = 0; i < 9; i += 1) {
    foes.push(boutOf(wide, w).foe.id);
    w = task(w, wide, ctx(wn), { action: 'lost', id: T.id }).state;
    wn = new Date(wn.getTime() + 3.1 * 3600_000);
  }
  for (let i = 1; i < foes.length; i += 1) assert.notEqual(foes[i], foes[i - 1], 'never the same opponent twice running');
  for (const id of ['qinyan', 'lufang', 'qichangsong']) assert.equal(foes.filter((f) => f === id).length, 3, `${id}: met in turn`);
});

test('the climb: with his realm her blows weigh more, her reads come quicker, her footing firms', () => {
  const s = save(AFTER);
  const low = boutOf(content, s), high = boutOf(content, { ...s, tier: 'qi', step: 9 });
  assert.equal(climbOf(content, { tier: 'qi', step: 4 }, C.climb), 0);
  assert.ok(climbOf(content, { tier: 'foundation', step: 3 }, C.climb) > climbOf(content, { tier: 'qi', step: 9 }, C.climb));
  const lv = (b, st) => rulesOf(qiecuoRow(content, st, at(9)).deal.levels[0]).foe;
  const a = lv(low, s), b = lv(high, { ...s, tier: 'qi', step: 9 });
  assert.ok(b.moves.thrust.dmg > a.moves.thrust.dmg, 'heavier');
  assert.ok(b.ai.think < a.ai.think, 'quicker');
  assert.ok(b.bal > a.bal, 'firmer');
});

test('pay: its 体力 × R × ★, the day\'s first two in full, then the replay\'s falling share', () => {
  const pp = content.balance.play_pay;
  // At the bottom of his layer: since 2026-10-31 he leaves the 大比 at 四层圆满 (古五's 石室), where a bout's 修为 turns to 灵石.
  let s = { ...save(AFTER), progress: 0 }, now = at(8);
  const got = [];
  for (let i = 0; i < 5; i += 1) {
    const before = s.progress, need = s.tier === 'qi' ? content.ladder.tiers[0].thresholds[s.step] : null;
    const d = won(s, now);
    got.push({ paid: d.result.paid.progress, share: boutShare(content, s, now), need, step: s.step });
    s = d.state;
    assert.ok(s.progress >= before);
    now = new Date(now.getTime() + 3.05 * 3600_000);
  }
  assert.deepEqual(got.map((g) => g.share), [1, 1, pp.replay[1], pp.replay[2], pp.replay[2]]);
  assert.ok(got[0].paid > 0);
  // A fixed number (2026-11-02): the bout's 体力 × R at his layer (play_pay.xiuwei), not a share of it.
  const X = pp.xiuwei, R = X.rate.base * X.rate.growth ** (got[0].step - 1), units = staminaCost(content, T.qiecuo.cost);
  assert.ok(Math.abs(got[0].paid - R * units * X.board) <= 1, `${got[0].paid} ≈ ${units} 体力 × R ${R}`);
  assert.ok(got[2].paid < got[1].paid && got[3].paid < got[2].paid, 'falling');
  // the next day, in full again
  const next = boutShare(content, s, at(9, 0, 30));
  assert.equal(next, 1);
});

test('the board: a sparring bout ends when her 稳 is gone (she yields) or the incense is out (a judge); a hand wins every style', () => {
  for (const o of ['qiecuo-qinyan', 'qiecuo-lufang', 'qiecuo-qichangsong']) {
    const L = levelOf(content, o);
    // best of three (2026-11-10, `rounds: { wins: 2 }`): a round is hers to yield, the match his at the second
    assert.deepEqual(L.rounds, { wins: 2 }, `${o}: best of three`);
    const round = (s0) => {
      let s = s0;
      s.foe.bal = 0.5; s.foe.think = 1e9;
      s = F.act(s, { g: 'walk', dir: 1 }).state;
      for (let t = 0; t < 8000 && !s.end; t += 10) { s = F.tick(s, 10); if (Math.abs(s.foe.x - s.me.x) < 100) s = F.act(s, { g: 'light' }).state; }
      assert.equal(s.end?.kind, 'yield', `${o}: she yields`);
      return F.tick(s, 3000);
    };
    let s = round(F.newGame('y', 1, { levels: [L] }));
    assert.deepEqual([s.won, s.live, s.round.n, s.round.me], [false, true, 2, 1], `${o}: one round his, the second called`);
    s = round(s);
    assert.equal(s.won, true);
    assert.equal(s.stars, 3, `${o}: two rounds straight`);
    let j = F.newGame('j', 1, { levels: [{ ...L, rounds: { wins: 1 } }] });
    j.t = L.time - 20; j.foe.bal = 10; j.foe.think = 1e9;
    j = F.tick(j, 2500);
    assert.equal(j.won, true, `${o}: judged his way when she stands looser`);
  }
  // the human-like hand, against each style at the bottom of the climb, wins within a few tries
  const s = save(AFTER);
  for (const st of C.styles) {
    const b = { ...boutOf(content, s), style: st };
    const L = qiecuoRow(content, s, at(9)).deal.levels[0];
    const lv = { ...L, foe: { ...L.foe, rules: { ...levelOf(content, b.foe.level).foe.rules, ...st.foe } } };
    let wins = 0;
    for (let k = 0; k < 6; k += 1) {
      let g = F.newGame(`bot|${st.id}|${k}`, 1, { levels: [lv] });
      for (let t = 0; t < 200000 && g.live; t += 50) { const a = bot(g, { lead: 180 }); if (a) g = F.act(g, a).state; g = F.tick(g, 50); }
      if (g.won) wins += 1;
    }
    assert.ok(wins >= 1, `${st.id}: the hand wins some (${wins}/6)`);
  }
});

test('a bout won may drop a 秘境令 (rules/mijing.mjs keyDrop, source `qiecuo`): its chance, the day\'s shared cap; a loss never', async () => {
  const { keyDrop } = await import('../scripts/rules/mijing.mjs');
  assert.match(JSON.stringify(content.balance), /"drops":\{[^}]*"qiecuo":0\.\d/, 'a 切磋 chance declared beside 兽潮\'s');
  let s = save(AFTER), now = at(8), keys = 0;
  for (let i = 0; i < 6; i += 1) {
    const d = won(s, now);
    if (d.result.key) keys += 1;
    s = d.state;
    now = new Date(now.getTime() + 3.05 * 3600_000);
  }
  assert.ok(keys <= 2, `the shared day cap (${keys})`);
  const lost = task(save(AFTER), content, ctx(at(9)), { action: 'lost', id: T.id });
  assert.equal(lost.result.ok, true);
  assert.equal(lost.result.key, undefined);
  assert.equal(typeof keyDrop, 'function');
});
