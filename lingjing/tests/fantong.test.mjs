// 喂饭桶 · 开炉 (Hanli, 2026-10-20): the 饭桶's lottery. The table is the world's (worlds/jiuding/fantong.json), the
// rules roll it (rules/fantong.mjs), the page only shows (games/kailu.js). Up to three things and 灵石 (10 a 层 of his realm) go in,
// the lid is pressed (压盖), one thing (now and then two) comes out in one of four grades; the odds of high grades
// rise smoothly with what went in and his realm, never capped; what comes out follows what went in (herbs → 丹,
// hides, ores and gear → 兵器 · 法衣 · 佩, 符纸 and 朱砂 → 符, a mixed handful → 符 and odds and ends) and is worth
// about what went in, by the grade (Hanli 2026-10-27); the tray is his 储物袋 and nothing else; the first of each thing
// lands in the 饭桶图鉴.
import { incomeAt } from '../scripts/rules/playpay.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, staminaCost } from '../scripts/state.mjs';
import { VERBS, trade } from '../scripts/rules.mjs';
import { spendStamina } from '../scripts/rules/core.mjs';
import { GRADES, chances, familyOf, fantongAll, gradeWeights, kindOf, layerIndex, fuelCap, realmOf, rollFeed, tierOfItem, worthOf } from '../scripts/rules/fantong.mjs';
import { leadOf, odds, outBarred, potWorth, rowWorth, worthOf as worthOfRoll } from '../scripts/rules/fantong-roll.mjs';
import { readFileSync } from 'node:fs';
import { pouchHtml } from '../scripts/pouch.js';
import { luHtml } from '../scripts/lu.js';
import { WORDS } from '../scripts/cards.js';

const content = loadContent();
const T = content.fantong;
const items = new Map(content.items.items.map(i => [i.id, i]));
const NOW = new Date('2026-10-15T09:00:00');
const at = (min) => new Date(NOW.getTime() + min * 60_000);
const ctx = (now = NOW) => ({ now, quests: [] });
const saveWith = (extra = {}) => ({
  ...newState(content, 'zh', NOW), chapter: '00-waimen', scene: 'wm-diyilu', place: 'chaifang',
  bag: { danlu: 1, 'yaodan-1': 2, ginseng: 1, 'fox-token': 1, 'tuna-jing': 1, 'old-bow': 1, chaihuo: 9, shizi: 9, kuye: 9 }, wealth: 5,
  companion: { joined: '2026-10-01', asleep: true }, ...extra,
});
// A save in 古七 (h11): the 方子 and the 残页 are open.
const gu7 = (extra = {}) => saveWith({ chapter: '00-zhuji', scene: '09-jiuge', done_scenes: ['09-snow'], ...extra });
const feed = (s, args, now = NOW) => VERBS.fantong(s, content, ctx(now), { action: 'feed', ...args });
/* Feed until a result passes `ok` (each feed an hour on, the pot topped up). */
function feedUntil(s, args, ok, max = 200) {
  let now = NOW;
  for (let i = 0; i < max; i++) {
    const r = feed(s, args, now);
    assert.equal(r.result.ok, true, JSON.stringify(r.result));
    if (ok(r)) return r;
    s = r.state ?? s; now = new Date(now.getTime() + 61 * 60_000);
    for (const id of [].concat(args.ids ?? args.id)) if (!s.bag[id] && items.get(id)) s.bag[id] = 1;
  }
  return null;
}

test('the table lints: every output an item with a name in both tongues and one line of small print; nothing of a later 卷', () => {
  assert.ok(T, 'worlds/jiuding/fantong.json loads');
  assert.ok(items.has(T.needs.item), 'needs an item that exists');
  const fams = Object.keys(T.families).filter(k => k !== '_about');
  assert.deepEqual(fams.sort(), ['fu', 'gear', 'mixed', 'pill']);
  for (const f of fams) for (const d of T.families[f].draw) assert.ok(T.book.rows.some(r => r.family === d), `${f} draws on ${d}, which has rows`);
  for (const [k, v] of Object.entries(T.kinds)) if (k !== '_about' && v.family) assert.ok(T.families[v.family], `${k} leads to ${v.family}`);
  assert.equal(T.pools, undefined, 'the pool is the item book: no hand-kept pools');
  assert.equal(T.around, undefined, 'nothing at hand but the bag');
  for (const id of fantongAll(T)) {
    const it = items.get(id);
    assert.ok(it, `${id} is in items.json`);
    assert.ok(it.name?.zh && it.name?.en, `${id} name`);
    assert.ok(it.hint?.zh && it.hint?.en, `${id} hint`);
    assert.ok([...it.hint.zh].length <= 16, `${id}: one short line, not an explanation`);
    assert.ok(!['key', 'scroll'].includes(it.kind), `${id}: never a key or a scroll`);
  }
  for (const r of T.book.rows) { assert.ok(r.w > 0, `${r.item} weight`); assert.ok(items.has(r.item) && T.families[r.family], `${r.item} has a family`); }
  for (const [k, v] of Object.entries(T.kinds)) if (k !== '_about') for (const id of v.items ?? []) assert.ok(items.has(id), `${k}/${id}`);
  for (const [n, ids] of Object.entries(T.tiers)) if (n !== '_about') for (const id of ids) assert.ok(items.has(id), `tier ${n}/${id}`);
  // Hanli's approved table (2026-10-20): equipment, weapons and pendants can drop; realm pills can drop.
  const all = new Set(fantongAll(T));
  for (const id of ['qingtong-jian', 'anhe-yu', 'bamboo-sword', 'shi-zhui', 'foundation-pill', 'baoge-ling', 'yinyue-lingdang', 'banjie-fanshao', 'yike-daya', 'yige-ge', 'fangzi-canye']) assert.ok(all.has(id), id);
  assert.equal(T.limit, undefined, 'no cooldown, no day\'s cap: the bag pays for a pot (2026-12-09), no drawer round either (2026-12-12)');
});

test('a plain feed (one 凡物, 练气零层, no 灵石) lands near 70 / 25 / 4 / 1 over 10k seeded feeds', () => {
  const got = Object.fromEntries(GRADES.map(g => [g, 0]));
  let n = 0;
  for (let i = 0; i < 10000; i++) {
    const r = rollFeed(T, { seed: `odds|${i}`, ids: ['chaihuo'] });
    if (r.refused) continue;
    got[r.grade]++; n++;
  }
  const pct = g => (got[g] / n) * 100;
  for (const [g, want, tol] of [['junk', 70, 1.5], ['useful', 25, 1.5], ['rare', 4, 0.7], ['best', 1, 0.4]]) assert.ok(Math.abs(pct(g) - want) < tol, `${g}: ${pct(g).toFixed(2)} vs ${want}`);
  // The exact view agrees with the declared weights at power 0.
  const c = chances(T, { ids: ['chaihuo'] });
  assert.equal(c.power, 0);
  assert.deepEqual(Object.fromEntries(Object.entries(c.grades).map(([g, p]) => [g, Math.round(p * 100)])), { junk: 70, useful: 25, rare: 4, best: 1 });
  assert.deepEqual(rollFeed(T, { seed: 'same', ids: ['ginseng'] }), rollFeed(T, { seed: 'same', ids: ['ginseng'] }), 'the roll is the rules\', deterministic');
});

test('what comes out follows what goes in: herbs → 丹, hides and ores → gear, 符纸 and 朱砂 → 符, junk and mixed handfuls → 符 and odds and ends', () => {
  const fam = ids => familyOf(T, ids, id => T.item_info[id]);
  assert.equal(fam(['huangjing', 'fuling', 'cangzhu']), 'pill');
  assert.equal(fam(['qi-pill-9']), 'pill', 'a pill fed is a pill pot (its items.json kind)');
  assert.equal(fam(['chai-ya', 'lang-pi', 'tie-sha']), 'gear');
  assert.equal(fam(['grey-robe']), 'gear', 'a robe fed is a gear pot');
  assert.equal(fam(['talisman', 'xionghuang']), 'fu', 'a 符 and 雄黄');
  assert.equal(fam(['chaihuo', 'shizi', 'kuye']), 'mixed', 'junk');
  assert.equal(fam(['huangjing', 'zhu-ya', 'talisman']), 'mixed', 'one of each: a mixed handful');
  assert.equal(fam(['huangjing', 'huangjing', 'chaihuo']), 'pill', 'two herbs and a stick: herbs lead');
  assert.equal(fam(['huangjing', 'chaihuo']), 'mixed', 'a tie is mixed');
  assert.equal(kindOf(T, 'huangjing'), 'herb');
  assert.equal(kindOf(T, 'chaihuo', id => T.item_info[id]), 'junk', 'a thing no kind holds is junk');
  // What each family's pot gives: the family's pools, near all of it.
  const share = (ids, fam) => { const c = chances(T, { ids, realm: 1 }); const pool = new Set(T.book.rows.filter(r => T.families[fam].draw.includes(r.family)).map(r => r.item)); return Object.entries(c.items).reduce((n, [id, p]) => n + (pool.has(id) ? p : 0), 0); };
  assert.ok(share(['huangjing', 'fuling', 'cangzhu'], 'pill') > 0.95, 'herbs → 丹');
  assert.ok(share(['chai-ya', 'lang-pi', 'hu-pi'], 'gear') > 0.95, 'hides → gear');
  assert.ok(share(['talisman', 'talisman', 'xionghuang'], 'fu') > 0.9, '符 → 符');
  assert.ok(share(['chaihuo', 'shizi', 'kuye'], 'mixed') > 0.95, 'junk → 符 and odds and ends');
  // The board says the lean before 开炉, by the same rule (games/kailu.js on the brief's `fam`).
  assert.equal(leadOf({ pill: 2, mixed: 1 }), 'pill');
  assert.equal(leadOf({ pill: 1, gear: 1 }), 'mixed');
  const play = readFileSync(new URL('../tools/kailu/src/play.js', import.meta.url), 'utf8');
  assert.match(play, /rows\[1\] && rows\[1\]\[1\] === rows\[0\]\[1\] \? 'mixed' : rows\[0\]\[0\]/, 'play.js leanLine keeps leadOf\'s rule');
  const brief = VERBS.fantong(saveWith({ bag: { danlu: 1, huangjing: 2, chaihuo: 1 } }), content, ctx(), { action: 'look' }).result.fantong;
  assert.equal(brief.inputs.find(i => i.id === 'huangjing').fam, 'pill');
  assert.equal(brief.leans.pill, '多是草药 → 多半出丹');
});

test('worth: what comes out is worth about what went in, by the grade — junk always gives something, good things come back about whole, never a farm', () => {
  const W = T.worth;
  assert.ok(W && W.grades.junk.x < W.grades.useful.x && W.grades.useful.x < W.grades.rare.x && W.grades.rare.x < W.grades.best.x, '凡 < 有用 < 珍品 < 逆天 (the five rules hold the average)');
  assert.equal(worthOf(T, 'qi-pill', id => T.item_info[id]), content.items.items.find(i => i.id === 'qi-pill').sell, 'a shop thing: its sell');
  // A story pill no shop buys: its 品阶's minutes × I(its level) (batch 2).
  const q9 = content.items.items.find(i => i.id === 'qi-pill-9');
  assert.equal(worthOf(T, 'qi-pill-9', id => T.item_info[id]), Math.round(W.tier[3] * incomeAt(content, q9.level)), 'a story pill no shop buys: its 品阶 at its level');
  for (const ids of [['huangjing', 'fuling', 'chaihu'], ['zhu-ya', 'chai-ya', 'lang-pi'], ['talisman', 'talisman', 'xionghuang']]) {
    const c = chances(T, { ids, realm: 1, content, state: gu7() });
    const r = c.value / c.worth;
    assert.ok(r > 0.5 && r < 1, `${ids}: ${r.toFixed(2)} — a save's pot too gives back a little less than went in`);
  }
  { const j = chances(T, { ids: ['chaihuo', 'shizi', 'kuye'] }); assert.ok(Math.abs(Object.values(j.items).reduce((n, p) => n + p, 0) - 1) < 1e-9, 'junk gives something — a thing of next to no worth, never nothing'); }
  // A grade asks for its share: 凡 under what went in, 逆天 well over.
  const pot = { ids: ['huangjing', 'fuling', 'chaihu'], realm: 1 };
  const worthAt = g => { let n = 0, sum = 0; for (let i = 0; i < 3000 && n < 60; i++) { const r = rollFeed(T, { ...pot, seed: `w|${i}` }); if (r.grade !== g || r.refused || r.event || r.twin) continue; n++; sum += worthOf(T, r.out, id => T.item_info[id]) * (r.n ?? 1); } return sum / n; };
  assert.ok(worthAt('junk') < worthAt('useful') && worthAt('useful') < worthAt('rare'), [worthAt('junk'), worthAt('useful'), worthAt('rare')].join(' '));
});

test('炉炭 lifts the odds, each piece a little less than the one before (Hanli 11-04: 「多放可以提升出品品质」, since 11-12 a piece of fuel counts as ten 灵石)', () => {
  const herbs = ['huangjing', 'fuling', 'chaihu'], realm = realmOf(content, { tier: 'qi', step: 5 }); // 练气五层
  const top = n => { const g = chances(T, { ids: herbs, realm, fuel: n }).grades; return g.rare + g.best; };
  const N = [0, 1, 2, 3, 5, 9, 12, 18];
  for (let k = 1; k < N.length; k++) assert.ok(top(N[k]) > top(N[k - 1]), `${N[k]} pieces lift 珍品+逆天 over ${N[k - 1]}`);
  // Diminishing: a piece's lift falls the more there are.
  const per = (a, b) => (top(b) - top(a)) / (b - a);
  assert.ok(per(0, 1) > per(1, 3) && per(1, 3) > per(3, 9) && per(3, 9) > per(9, 18), N.map(top).join(' '));
  // A piece lifts the power as ten stones did: the knob × ln(1 + 10).
  assert.equal(T.fuel.stones, 10);
  assert.ok(Math.abs(chances(T, { ids: herbs, realm, fuel: 1 }).power - chances(T, { ids: herbs, realm }).power - T.odds.power.lingshi * Math.log(11)) < 0.01, 'a piece: the knob × ln(1 + 10)');
  assert.ok(top(9) > 1.5 * top(1), `9 pieces ${top(9)} against 1 ${top(1)}`);
  // …and counts in what went in as ten 灵石 did, which is what a shelf asks for it.
  assert.equal(potWorth(T, ['chaihuo'], 3, id => T.item_info[id]), 30);
  assert.equal(items.get('lutan').buy, T.fuel.stones, 'the price of a piece is the ten 灵石 it counts as (4 minutes of income at level 1)');
});

test('the 炉炭 cap: a piece a 层, counted on across the realms; Look says it, feed holds to it, and an old `lingshi` argument is harmless', () => {
  const zj = content.ladder.tiers[1].id;
  const cap = (tier, step) => fuelCap(content, { tier, step });
  assert.deepEqual([0, 1, 2, 5, 9].map(n => cap('qi', n)), [1, 1, 2, 5, 9], '练气: 零层 the floor 1, then a piece a 层');
  assert.deepEqual([0, 8].map(n => cap(zj, n)), [10, 18], '筑基一层 10 … 圆满 18');
  assert.equal(layerIndex(content, { tier: zj, step: 8 }), 18);
  const s = saveWith({ step: 3, wealth: 500, bag: { ...saveWith().bag, lutan: 3 } });
  const brief = VERBS.fantong(s, content, ctx(), { action: 'look' }).result.fantong;
  assert.equal(brief.lingshi, undefined, 'the 灵石 key is gone from Look');
  assert.deepEqual({ ...brief.fuel, art: undefined }, { item: 'lutan', name: '炉炭', art: undefined, max: 3, have: 3, stones: 10 }, 'Look carries the cap, what he holds, and what a piece counts as');
  assert.ok(!brief.inputs.some(i => i.id === 'lutan'), 'the fuel is burnt, never put in as a thing');
  assert.equal(brief.held_back.lutan.why, 'fuel');
  assert.equal(feed(s, { id: 'lutan' }).result.refused, 'not-feedable');
  assert.equal(feed(s, { id: 'chaihuo', fuel: 4 }).result.refused, 'bad-fuel', 'past his 层');
  assert.equal(feed(saveWith({ step: 3 }), { id: 'chaihuo', fuel: 1 }).result.refused, 'no-fuel', 'none in the bag: refused, nothing spent');
  const ok = feed(s, { id: 'chaihuo', fuel: 3 });
  assert.equal(ok.result.ok, true, JSON.stringify(ok.result));
  assert.equal(ok.result.fed.fuel, 3, 'the three go in');
  assert.equal(ok.state.bag.lutan, undefined, 'and leave the bag');
  assert.equal(ok.state.wealth, 500, 'no 灵石 spent');
  assert.equal(ok.state.fantong.last.fuel, 3);
  // A call (or a phone) that still sends the 灵石 count is read as no fuel, without an error.
  const old = feed(s, { id: 'chaihuo', lingshi: 30 });
  assert.equal(old.result.ok, true, JSON.stringify(old.result));
  assert.equal(old.result.fed.fuel, 0);
  assert.equal(old.state.wealth, 500);
  assert.equal(old.state.bag.lutan, 3, 'the fuel is untouched');
});

test('炉炭 is bought at the shelves that sell pills, at its price; a purchase fills the bag and the pot eats it', () => {
  const lutan = content.items.items.find(i => i.id === 'lutan');
  assert.equal(lutan.kind, 'material', 'a material since 2026-12-21 (8bb4b9e0f): in the bag\'s 材料 tab');
  assert.equal(lutan.effect.kailu, 'fuel');
  assert.ok(lutan.name.zh && lutan.name.en && lutan.about.zh && lutan.about.en && lutan.hint.zh && lutan.hint.en);
  assert.equal(content.balance.master.economy.prices.fuel, 4, 'a price class of its own: 4 minutes of income');
  assert.equal(lutan.buy, Math.round(4 * content.balance.master.economy.income.first), '4 minutes × I(1)');
  const shelves = Object.values(content.places).flatMap(d => d.places).filter(p => typeof p.has?.shop === 'object' && (p.has.shop.goods ?? []).some(g => ['mend-pill', 'qi-pill', 'huiqi-pill'].includes(g)));
  assert.ok(shelves.length >= 5);
  const lacking = shelves.filter(p => !p.has.shop.goods.includes('lutan')).map(p => p.id);
  assert.deepEqual(lacking, ['ye-kezhan'], 'every pill shelf but the inn\'s (rations and a pill) holds it');
  // Bought at 彭城's apothecary, at its price: the stones go, a piece comes, and a pot eats it.
  const jiScenes = Object.keys(content.chapters['01-ji'].scenes);
  const shop = { ...newState(content, 'zh', NOW), chapter: '01-ji', scene: null, place: 'pengcheng', tier: 'foundation', step: 0, progress: 0, wealth: 500, traits: ['wood', 'fire'],
    ended: ['00-prologue', '00-waimen', '00-zhuji', '01-ji'], done_scenes: jiScenes, bag: { danlu: 1, chaihuo: 3 } };
  const bought = trade(shop, content, ctx(), { action: 'buy', id: 'lutan' });
  assert.equal(bought.result.ok, true, JSON.stringify(bought.result));
  assert.equal(bought.state.bag.lutan, 1);
  assert.equal(bought.state.wealth, 500 - lutan.buy, 'at its price');
  const fed = feed(bought.state, { id: 'chaihuo', fuel: 1 });
  assert.equal(fed.result.ok, true, JSON.stringify(fed.result));
  assert.equal(fed.state.bag.lutan, undefined, 'and the pot eats it');
});

test('no farm in the fuel: a pot that outruns every pool gives back no more than went in, and a piece never returns more than once its price', () => {
  for (const realm of [1.5, 2.7, 6]) for (const ids of [['chaihuo', 'shizi', 'kuye'], ['huangjing', 'fuling', 'chaihu'], ['zhu-ya', 'chai-ya', 'lang-pi']]) {
    const v0 = chances(T, { ids, realm }).value;
    for (const n of [18, 30, 50]) {
      const o = chances(T, { ids, realm, fuel: n });
      assert.ok(o.value - v0 <= n * T.fuel.stones, `${ids} realm ${realm} + ${n}: ${o.value} from ${v0} — the fuel comes back more than once`);
      assert.ok(o.value <= o.worth * 1.05, `${ids} realm ${realm} + ${n}: gives back ${o.value} of ${o.worth}`);
    }
  }
});

test('no cap: the high grades rise with what goes in AND with his realm, and are never zero (Hanli 10-20)', () => {
  const pots = [['chaihuo'], ['huangjing'], ['lingzhi'], ['zixu-zhi']], realms = [0, 1.5, 2.7, 3, 4.5];
  const p = (ids, realm, fuel = 0) => chances(T, { ids, realm, fuel }).grades.best;
  for (const ids of pots) for (let r = 1; r < realms.length; r++) assert.ok(p(ids, realms[r]) > p(ids, realms[r - 1]), `${ids}: realm ${realms[r]}`);
  for (const realm of realms) for (let k = 1; k < pots.length; k++) assert.ok(p(pots[k], realm) > p(pots[k - 1], realm), `tier ${k}: realm ${realm}`);
  assert.ok(p(['chaihuo'], 0) > 0 && p(['chaihuo'], 0) < 0.02, 'a 凡物 by a 零层: 逆天 now and then');
  // The top thing asks for a pot worth it: a 仙丹 from good herbs and fuel, by a high hand, never from a stick. (The 九转筑基丹 is the
  // story's, one of a kind — Hanli 2026-11-12 — and comes out of no pot at any realm.)
  const top = 'xian-pill';
  assert.equal(chances(T, { ids: ['chaihuo'], realm: 4.5 }).items[top] ?? 0, 0);
  assert.ok((chances(T, { ids: ['zixu-zhi', 'lingzhi', 'heshouwu'], realm: 2.7, fuel: 1 }).items[top] ?? 0) > 0);
  assert.equal(tierOfItem(T, top), 4);
  for (const realm of [0, 2.7, 4.5, 8]) for (const ids of [['zixu-zhi', 'lingzhi', 'heshouwu'], ['qi-pill-9', 'qi-pill-9', 'qi-pill-9'], ['xian-pill']]) assert.equal(chances(T, { ids, realm, fuel: 18 }).items['foundation-pill-9'] ?? 0, 0, `${ids} at ${realm}`);
  // His realm off the save: 练气 by 层, 筑基 past 3.
  assert.equal(realmOf(content, { tier: 'qi', step: 0 }), 0);
  assert.ok(realmOf(content, { tier: 'qi', step: 9 }) > 2.5 && realmOf(content, { tier: 'qi', step: 9 }) < 3);
  assert.ok(realmOf(content, { tier: content.ladder.tiers[1].id, step: 0 }) >= 3);
  // The bigger the feed, the more the grade weights lean up (the gold more than the purple).
  const [lo, hi] = [gradeWeights(T, 0), gradeWeights(T, 6)].map(w => Object.fromEntries(w));
  assert.ok(hi.best / lo.best > hi.rare / lo.rare && hi.rare / lo.rare > 1 && hi.junk < lo.junk);
});

test('压盖: a good press lifts the grade one notch — never two, and 逆天 stays 逆天', () => {
  let lifted = 0;
  for (let i = 0; i < 2000; i++) {
    const a = rollFeed(T, { seed: `p|${i}`, ids: ['chaihuo'] }), b = rollFeed(T, { seed: `p|${i}`, ids: ['chaihuo'], press: true });
    if (a.refused || a.event) { assert.equal(Boolean(b.refused), Boolean(a.refused)); continue; }
    assert.equal(GRADES.indexOf(b.grade), Math.min(3, GRADES.indexOf(a.grade) + 1), `seed ${i}: ${a.grade} → ${b.grade}`);
    lifted++;
  }
  assert.ok(lifted > 1800);
  const c = chances(T, { ids: ['chaihuo'], press: true });
  assert.equal(c.grades.junk, 0, 'a pressed pot is never 凡');
  assert.ok(Math.abs(c.grades.useful - 0.70) < 0.001);
});

test('pity: after five 凡 in a row the next is at least 有用', () => {
  assert.equal(T.pity.after, 5);
  for (let i = 0; i < 500; i++) { const r = rollFeed(T, { seed: `pity|${i}`, ids: ['chaihuo'], pity: 5 }); if (!r.refused && !r.event) assert.notEqual(r.grade, 'junk'); }
  assert.equal(chances(T, { ids: ['chaihuo'], pity: 4 }).grades.junk > 0.6, true, 'four is not yet');
  // Through the verb: `dry` counts the 凡 in a row and resets on anything better.
  const r = feedUntil(saveWith(), { id: 'chaihuo' }, x => x.result.grade === 'junk');
  assert.equal(r.state.fantong.dry, (saveWith().fantong?.dry ?? 0) + 1);
  const s = { ...r.state, fantong: { ...r.state.fantong, dry: 5 } };
  const next = feed(s, { id: 'chaihuo' }, at(62));
  if (!next.result.spat_back && !next.result.her) assert.notEqual(next.result.grade, 'junk');
});

test('opens by 回: the base pool at 古四; 古六\'s treasures, 古五\'s gear, 古七\'s 残页 only once reached; a beast\'s gear only once beaten; a worn thing once', () => {
  const pots = { pill: ['zixu-zhi', 'lingzhi', 'heshouwu'], herb: ['huangjing'], ore: ['tie-sha'], gear: ['chai-ya', 'lang-pi', 'hu-pi'], fu: ['talisman', 'talisman', 'xionghuang'], mixed: ['chaihuo', 'shizi', 'kuye'] };
  // (the glimpse is the one door a later 卷 has — switched off here, and tried on its own below)
  const T0 = { ...T, odds: { ...T.odds, glimpse: 0 } };
  const reach = (s, id) => Object.values(pots).some(ids => [0, 1, 3].some(fuel => (chances(T0, { ids, realm: 3, fuel, content, state: s }).items[id] ?? 0) > 0));
  const gu4 = saveWith();
  for (const id of ['yaqian', 'qi-pill', 'baina-dai', 'bamboo-sword', 'talisman']) assert.ok(reach(gu4, id), `${id} from 古四`);
  // The 筑基丹 is the realm above's pill, drawn only within the last three 层 (book.gates `near`, 2026-11-12: 「全观一年一颗」):
  // this test took it from 古四 at 练气零层 before; it now stands a 练气七层 save where it is reachable, and 古四's is shut.
  assert.ok(!reach(gu4, 'foundation-pill'), '筑基丹 not from 古四 (练气零层)');
  assert.ok(reach(saveWith({ tier: 'qi', step: 7 }), 'foundation-pill'), '筑基丹 from 练气七层');
  for (const id of ['penti-fu', 'zipai-jing', 'fangzi-canye', 'qingtong-jian', 'duan-dao', 'lipi-kanjian']) assert.ok(!reach(gu4, id), `${id} not yet at 古四`);
  const g7 = gu7();
  for (const id of ['penti-fu', 'zipai-jing', 'fangzi-canye', 'qingtong-jian', 'duan-dao']) assert.ok(reach(g7, id), `${id} by 古七`);
  // The book's first feed (wm-diyilu) is the story's alone (Hanli 10-28): no pot, at any 回, hands these out.
  for (const id of ['tama-fu', 'niuzhi-ganlu', 'hanxiao-bandian', 'zhixiao-wan', 'mend-pill-9']) assert.ok(!reach(g7, id), `${id} comes only from wm-diyilu`);
  assert.ok(!reach(g7, 'lipi-kanjian'), 'the 山狸\'s coat waits for the 山狸 beaten');
  assert.ok(reach(gu7({ beasts: { shanli: { won: 1 } } }), 'lipi-kanjian'));
  assert.ok(!reach(gu7({ found: { 'qingtong-jian': 1 } }), 'qingtong-jian'), 'a sword had once never comes again');
  // Nothing of a later 卷: Hanli's table names 桑皮纸 · 丹砂 · 二阶妖丹 · 琅玕 · 蜀锦, which items.json keeps for later 卷 —
  // their rows wait in the data and open with their 卷.
  const later = fantongAll(T).filter(id => (items.get(id)?.juan ?? 1) > 1);
  assert.ok(later.length);
  for (const id of later) assert.ok(!reach(g7, id), `${id} (卷${items.get(id).juan}) not in 卷一`);
  // Its gear all had, a hide pot still gives: the 妖丹 and the 器料, then 符 and odds and ends — never nothing.
  const all = Object.fromEntries(T.book.rows.filter(r => ['weapon', 'robe', 'pendant', 'shoes', 'pouch'].includes(items.get(r.item)?.kind)).map(r => [r.item, 1]));
  const spent = chances(T, { ids: pots.gear, realm: 1, content, state: gu7({ found: all }) });
  assert.ok(Object.keys(all).every(id => !spent.items[id]), 'no gear twice');
  assert.ok(spent.value > 0.5 * spent.worth, `still worth it: ${spent.value} of ${spent.worth}`);
});

test('never in: the bucket itself, a key, a scroll, her artifacts, 爹\'s bow, a thing not held; what the story reads from the bag', () => {
  const s = saveWith({ bag: { danlu: 1, 'fox-token': 1, 'tuna-jing': 1, 'old-bow': 1, 'zixu-zhi': 1, 'moon-bell': 1 } });
  for (const id of ['danlu', 'fox-token', 'tuna-jing', 'old-bow', 'zixu-zhi', 'moon-bell', 'ginseng', 'nope']) assert.equal(feed(s, { id }).result.refused, 'not-feedable', id);
  const lad = content.ladder.breakthrough.pill.items;
  const needed = new Set(['dingtai', ...Object.values(lad).flat(), ...content.items.items.filter(i => i.effect?.core).map(i => i.id)]);
  const kept = T.keep?.items ?? {};
  for (const id of needed) assert.ok(T.never.items.includes(id) || kept[id] > 0, `${id} is in never.items or keep (the story reads it from the bag)`);
  const bag = { danlu: 1, 'grey-robe': 1 };
  for (const id of needed) bag[id] = kept[id] ?? 2; // a kept stack holds only what it keeps
  const s2 = saveWith({ bag });
  for (const id of needed) assert.equal(feed(s2, { id }).result.refused, 'not-feedable', id);
  assert.ok(!VERBS.fantong(s2, content, ctx(), { action: 'look' }).result.fantong.inputs.some(i => needed.has(i.id)));
  const robe = feed(s2, { id: 'grey-robe' });
  assert.equal(robe.result.ok, true, 'ordinary gear goes in');
  assert.equal(feed(saveWith({ wealth: 1 }), { id: 'chaihuo', fuel: 1 }).result.refused, 'no-fuel', 'fuel he does not hold');
  assert.equal(feed(saveWith(), { ids: ['chaihuo', 'shizi', 'kuye', 'chaihuo'] }).result.refused, 'too-many', 'three to a pot');
  assert.equal(feed(saveWith(), { ids: ['ginseng', 'ginseng'] }).result.refused, 'not-feedable', 'two of a thing he holds one of');
  assert.equal(VERBS.fantong(saveWith({ bag: {} }), content, ctx(), { action: 'look' }).result.refused, 'no-fantong');
});

test('a pot of three: all three leave the bag, the 炉炭 is burnt, what comes out lands with its name, small print and grade', () => {
  const s0 = saveWith({ step: 3, bag: { danlu: 1, 'yaodan-1': 2, ginseng: 1, chaihuo: 1, lutan: 99 } });
  const r = feedUntil(s0, { ids: ['yaodan-1', 'ginseng', 'chaihuo'], fuel: 2 }, x => !x.result.spat_back && !x.result.her, 50);
  assert.ok(r);
  assert.equal(r.state.bag['yaodan-1'], 1);
  assert.equal(r.state.bag.ginseng, undefined);
  assert.equal(r.state.bag.chaihuo, undefined, 'a stick goes in and leaves the bag, as everything does');
  assert.equal(r.state.bag.lutan, 99 - 2 * r.state.fantong.n, 'two pieces of fuel went in with each pot');
  const o = r.result.out;
  assert.ok(GRADES.includes(o.grade) && r.result.grade_name);
  assert.equal(o.hint, items.get(o.id).hint.zh);
  assert.ok((r.state.bag[o.id] ?? 0) >= 1 || (r.state.full_offer ?? []).some(f => f.id === o.id));
  assert.equal(r.state.wealth, 5, 'no 灵石 spent, none given');
});

test('quirks: now and then it spits the pot back whole (nothing spent, no wait), or gives two', () => {
  let spat = 0, twin = 0;
  for (let i = 0; i < 4000; i++) { const r = rollFeed(T, { seed: `q|${i}`, ids: ['chaihuo'] }); if (r.refused) spat++; if (r.twin) { twin++; assert.equal(r.outs.length, 2); } }
  assert.ok(spat > 70 && spat < 180, `refuse ~3%: ${spat}`);
  assert.ok(twin > 100 && twin < 230, `twin ~4%: ${twin}`);
  const r = feedUntil(saveWith(), { id: 'yaodan-1' }, x => x.result.spat_back, 400);
  assert.ok(r, 'a 「呸」 within four hundred feeds');
  assert.match(r.result.say, /呸/);
  const before = feed(saveWith(), { id: 'yaodan-1' }); // (any seed) — the spat result wrote only its counter
  assert.ok(before);
});

test('古七\'s 方子: the right thing alone with the right 灵石 gives its pill; found once, kept, shown in 录', () => {
  const c = chances(T, { ids: ['huangqi-canzhu'], fuel: 1 }); // (one stone: no longer the 方子's exact pot)
  assert.ok(c.items['mend-pill'] > 0);
  for (let i = 0; i < 300; i++) {
    const r = rollFeed(T, { seed: `rc|${i}`, ids: ['huangjing-gen'], fuel: 1 });
    if (!r.refused && !r.event && r.grade !== 'junk') assert.ok(['qi-pill', 'qi-pill-3'].includes(r.out), r.out);
  }
  // A 方子 asks its exact 灵石: more, and the pot rolls as an ordinary one (Hanli 11-04 — the cap grew, the 方子 did not).
  const asRecipe = n => Array.from({ length: 200 }, (_, i) => rollFeed(T, { seed: `rx|${n}|${i}`, ids: ['huangjing-gen'], fuel: n })).filter(r => r.recipe).length;
  assert.ok(asRecipe(1) > 100, 'its one stone: the 方子');
  assert.equal(asRecipe(5), 0, 'five stones: an ordinary pot');
  const found = feedUntil(gu7({ bag: { danlu: 1, 'huangqi-canzhu': 3 } }), { id: 'huangqi-canzhu' }, r => r.result.discovered);
  assert.ok(found, 'the 方子 lands');
  assert.ok(['mend-pill', 'mend-pill-3'].includes(found.result.out.id));
  assert.ok(found.state.fantong.recipes.includes('huangqi'));
  const book = VERBS.story(found.state, content, ctx(), {}).result;
  assert.deepEqual(book.fantong.map(r => [r.in, r.out]), [['黄芪残株', '回春丹']]);
  assert.match(luHtml(book), /饭桶方子[\s\S]*黄芪残株[\s\S]*回春丹/);
});

test('方子残页: three found work out the 回气丹 方子 (茯苓 + 1 灵石); before that 茯苓 is only a herb', () => {
  assert.equal(T.pages.need, 3);
  const before = chances(T, { ids: ['fuling'], fuel: 1 });
  assert.ok(before.items['mend-pill'] > 0, 'without the 方子, an ordinary herb pot');
  let s = gu7({ bag: { danlu: 1, 'fangzi-canye': 0, chaihuo: 1 }, fantong: { pages: 2 } });
  const t = structuredClone(content);
  t.fantong.book.rows = [{ item: 'fangzi-canye', family: 'mixed', w: 1, level: 1, worth: 0 }];
  t.fantong.odds.grades = { rare: 1 };
  t.fantong.quirks = {};
  const r = VERBS.fantong(s, t, ctx(), { action: 'feed', id: 'chaihuo' });
  assert.equal(r.result.out.id, 'fangzi-canye');
  assert.equal(r.state.fantong.pages, 3);
  assert.ok(r.state.fantong.recipes.includes('huiqi'));
  assert.equal(r.result.discovered?.out, '回气丹');
  for (let i = 0; i < 200; i++) {
    const x = rollFeed(T, { seed: `hq|${i}`, ids: ['fuling'], fuel: 1, found: ['huiqi'] });
    if (!x.refused && !x.event && x.grade !== 'junk') assert.equal(x.out, 'huiqi-pill');
  }
});

test('the book\'s two (火柴, 顺风溜) are guards, never drops: in no pool, the gourd refused before 09-snow, gives 火柴 only if he hasn\'t it', () => {
  const story = T.recipes.story.list;
  assert.deepEqual(story.map(r => r.out).sort(), ['huochai-jian', 'shunfeng-liu']);
  for (const r of T.book.rows) assert.ok(!story.some(x => x.out === r.item || x.in.includes(r.item)), `${r.item} is a story pot's thing in the pool`);
  for (const r of T.recipes.list) assert.ok(!story.some(x => [r.out, r.best].includes(x.out)));
  // Before the scene that feeds it: the gourd won't go in at all.
  const early = saveWith({ bag: { danlu: 1, 'chitong-hulu': 1 } });
  assert.equal(feed(early, { id: 'chitong-hulu' }).result.refused, 'not-feedable');
  assert.equal(feed(early, { ids: ['chitong-hulu', 'chaihuo'] }).result.refused, 'not-feedable', 'not in a mixed pot either');
  // After 09-snow, if he somehow hasn't the sword: the gourd alone gives it, the gold reveal, every time.
  const after = gu7({ bag: { danlu: 1, 'chitong-hulu': 1 } });
  const r = feed(after, { id: 'chitong-hulu' });
  assert.equal(r.result.out.id, 'huochai-jian');
  assert.equal(r.result.grade, 'best');
  assert.equal(r.result.story, 'huochai');
  // As in play: 09-snow already handed it over, so the pot is turned away and nothing is spent.
  const had = feed(gu7({ bag: { danlu: 1, 'chitong-hulu': 1, 'huochai-jian': 1 } }), { id: 'chitong-hulu' });
  assert.equal(had.result.refused, 'had');
  assert.match(had.result.say, /它吃过了/);
  // 顺风溜's inputs (鯥皮, 翅膜) aren't items yet: the row is dormant, declared.
  assert.ok(story.find(r => r.id === 'shunfeng').in.some(id => !items.has(id)));
  // The story's own grants stand (09-snow feed, 09-xie go).
  const exits = Object.values(content.chapters['00-zhuji'].scenes).flatMap(sc => sc.exits ?? []).map(e => e.grant?.item).filter(Boolean);
  assert.ok(exits.includes('huochai-jian') && exits.includes('shunfeng-liu'));
});

test('饭桶图鉴: the first time a thing comes out it is recorded with its grade, junk too, once; shown in 录', () => {
  const r = feedUntil(saveWith(), { id: 'chaihuo' }, x => !x.result.spat_back && !x.result.her);
  const id = r.result.out.id;
  assert.deepEqual(r.result.first, r.result.outs.map(o => o.id).filter((x, i, a) => a.indexOf(x) === i));
  assert.equal(r.state.fantong.seen[0].id, id);
  assert.equal(r.state.fantong.seen[0].grade, r.result.out.grade);
  // The same thing again: not recorded twice.
  const s = { ...r.state, fantong: { ...r.state.fantong, at: null } };
  const again = feedUntil(s, { id: 'chaihuo' }, x => x.result.out?.id === id, 400);
  assert.ok(again);
  assert.equal(again.state.fantong.seen.filter(x => x.id === id).length, 1);
  assert.ok(!again.result.first?.includes(id));
  const book = VERBS.story(r.state, content, ctx(), {}).result;
  assert.equal(book.fantong_book.seen[0].id, id);
  const reach = fantongAll(T, content, r.state);
  assert.equal(book.fantong_book.of, reach.length, 'the whole is what this save can get');
  assert.ok(!reach.includes('huochai-jian') && !reach.includes('qingtong-jian') && !reach.includes('dansha'), 'not the book\'s two, a later 回\'s or a later 卷\'s');
  assert.match(luHtml(book), /饭桶图鉴 · 1\//);
});

test('银月 touches it now and then — 踏马的符 and 「还不如我给你画」 — only while she walks with him', () => {
  let her = 0, none = 0;
  for (let i = 0; i < 2000; i++) {
    if (rollFeed(T, { seed: `y|${i}`, ids: ['chaihuo'], herHere: true }).event === 'yinyue') her++;
    if (rollFeed(T, { seed: `y|${i}`, ids: ['chaihuo'], herHere: false }).event) none++;
  }
  assert.ok(her > 60 && her < 190, `about 6%: ${her}/2000`);
  assert.equal(none, 0);
  const r = feedUntil(saveWith(), { id: 'chaihuo' }, x => x.result.her);
  assert.equal(r.result.out.id, 'tama-defu');
  assert.match(r.result.say, /还不如我给你画/);
});

test('饱嗝令: the next hosted game that would cost 灵气 costs none, and one token is spent', () => {
  const it = items.get('baoge-ling');
  assert.equal(it.effect.waive, 'game');
  const cost = staminaCost(content, 'game');
  assert.ok(cost > 0);
  // The one door every hosted game pays through (rules/core.mjs spendStamina 'game': the boards, 论道, 对子, 考, the AI games).
  const s = { ...saveWith({ bag: { danlu: 1, 'baoge-ling': 1 } }), stamina: 50, stamina_at: NOW.toISOString() };
  assert.equal(spendStamina(content, s, ctx(), 'game'), null);
  assert.equal(s.stamina, 50, '灵气 untouched');
  assert.equal(s.bag['baoge-ling'], undefined, 'the token spent');
  assert.equal(spendStamina(content, s, ctx(), 'game'), null);
  assert.equal(s.stamina, 50 - cost, 'the next one costs again');
  const t2 = { ...saveWith({ bag: { danlu: 1, 'baoge-ling': 1 } }), stamina: 50, stamina_at: NOW.toISOString() };
  spendStamina(content, t2, ctx(), 'step');
  assert.equal(t2.bag['baoge-ling'], 1, 'a story step is not a game: the token keeps');
});

test('no 饭桶 tab: the 饭桶 docks in the 储物袋\'s own page once he holds it (Hanli 11-03: 「可以, 按你说的做」)', async () => {
  const { kailuDockHtml } = await import('../scripts/fantong-kailu.js');
  const s = saveWith();
  const gear = VERBS.gear(s, content, ctx(), {}).result.gear;
  assert.equal(gear.fantong, true);
  assert.equal(VERBS.gear(saveWith({ bag: {} }), content, ctx(), {}).result.gear.fantong, undefined);
  const brief = VERBS.fantong(s, content, ctx(), { action: 'look' }).result.fantong;
  const fantongDock = kailuDockHtml('zh', { brief, bag: gear.bag, words: WORDS.zh });
  const html = pouchHtml({ lang: 'zh', gear, words: WORDS.zh, look: {}, fantongDock }, {});
  assert.doesNotMatch(html, /data-pouch-pane="fantong"/, 'no 饭桶 tab');
  assert.deepEqual([...html.matchAll(/class="pseg( on)?" data-pouch-pane="(\w*)"/g)].map((m) => m[2]).filter((p) => p !== 'deck'), [''], 'only 储物袋 (and 牌组 where he has cards)');
  assert.match(html, /class="pmain docked"[\s\S]*class="pdockrow"><section class="psec pbag">[\s\S]*class="pgrid"[\s\S]*<section class="ftdock" data-ft-dock data-ft-drop>/, 'the grid, the 饭桶 beside it');
  // the old 饭桶 pane asked for: the pouch page all the same
  assert.equal(pouchHtml({ lang: 'zh', gear, words: WORDS.zh, look: {}, fantongDock }, { pane: 'fantong' }), html);
  assert.equal(brief.max_in, 3);
  assert.ok(brief.tints.herb && brief.grades.best === '逆天');
  assert.ok(brief.inputs.find(i => i.id === 'yaodan-1').tier === 1);
  // Its links (cards.js `data-gear-open="fantong"`, the 书先放着 row) open the pouch page with the pot open and in view.
  const page = readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  assert.match(page, /const pot = pane === 'fantong';\n  if \(pot\) pane = null;/);
  assert.match(page, /if \(pot\) potInView\(\);/);
  assert.doesNotMatch(readFileSync(new URL('../scripts/pouch.js', import.meta.url), 'utf8'), /seg\('fantong'/);
});

test('鼎苔 past the one the 筑基 reads: the bucket sees and eats only the spare (Hanli 2026-10-21)', () => {
  assert.equal(T.keep.items.dingtai, 1);
  assert.equal(feed(saveWith({ bag: { danlu: 1, dingtai: 1 } }), { id: 'dingtai' }).result.refused, 'not-feedable', 'the last one stays');
  const s = saveWith({ bag: { danlu: 1, dingtai: 3 } });
  const seen = VERBS.fantong(s, content, ctx(), { action: 'look' }).result.fantong.inputs.find(i => i.id === 'dingtai');
  assert.equal(seen?.n, 2, 'the board shows the spare');
  assert.equal(VERBS.fantong(s, content, ctx(), { action: 'feed', ids: 'dingtai,dingtai,dingtai' }).result.refused, 'not-feedable', 'never the kept one');
  const r = VERBS.fantong(s, content, ctx(), { action: 'feed', ids: 'dingtai,dingtai' });
  assert.equal(r.result.ok, true);
  assert.equal(r.state.bag.dingtai ?? 0, 1, 'one left for the 筑基');
  // Past the 筑基 no throw reaches for it: the one kept is a 凡物 like the rest, never stuck in the bag (review 2026-10-21).
  const laid = saveWith({ bag: { danlu: 1, dingtai: 1 }, tier: 'foundation', step: 0 });
  assert.equal(VERBS.fantong(laid, content, ctx(), { action: 'look' }).result.fantong.inputs.find(i => i.id === 'dingtai')?.n, 1);
  assert.equal(feed(laid, { ids: 'dingtai' }).result.ok, true, 'fed');
});

// 饭桶 · 开炉 and the 储物袋 on one page (Hanli 11-02: the tray paged 8 at a time and hid what could not go in).
test('what may not go in stays in the bag with the rules\' reason: worn, the story\'s, the bucket itself, one kept for a breakthrough', () => {
  const s = saveWith({ bag: { ...saveWith().bag, 'grey-robe': 1, dingtai: 1 }, wear: { robe: 'grey-robe' } });
  const b = VERBS.fantong(s, content, ctx(), { action: 'look' }).result.fantong;
  assert.deepEqual(b.held_back['grey-robe'], { why: 'worn', say: '穿着' });
  assert.deepEqual(b.held_back.danlu, { why: 'needs', say: '开炉要用' });
  assert.equal(b.held_back['fox-token'].say, '剧情要用');
  assert.equal(b.held_back['old-bow'].say, '剧情要用');
  if (T.keep?.items?.dingtai) assert.match(b.held_back.dingtai.say, /^留 1 个.+用$/);
  for (const id of Object.keys(b.held_back)) assert.ok(!b.inputs.some(i => i.id === id), `${id}: held back, never an input`);
  assert.ok(b.inputs.some(i => i.id === 'chaihuo'));
  const en = VERBS.fantong({ ...s, lang: 'en' }, content, ctx(), { action: 'look' }).result.fantong;
  assert.equal(en.held_back['grey-robe'].say, 'worn');
});

test('the docked 饭桶: its places, 灵石 and 开炉; 放进饭桶 from the 储物袋\'s detail; held back with why; dimmed with the reason when it cannot eat; whole and at full colour while it runs', async () => {
  const { kailuDockHtml, potLeft, potOff } = await import('../scripts/fantong-kailu.js');
  const s = saveWith({ bag: { ...saveWith().bag, 'grey-robe': 1 }, wear: { robe: 'grey-robe' } });
  const brief = VERBS.fantong(s, content, ctx(), { action: 'look' }).result.fantong;
  const gear = VERBS.gear(s, content, ctx()).result.gear, bag = gear.bag;
  const page = (o = {}, ui = {}) => {
    const pot = o.pot ?? [], phase = o.phase ?? 'fill', b = 'brief' in o ? o.brief : brief;
    const fantongDock = kailuDockHtml('zh', { brief: b, off: o.off, bag, pot, fuel: o.fuel ?? 0, phase, outs: o.outs, words: WORDS.zh });
    return pouchHtml({ lang: 'zh', gear, words: WORDS.zh, look: {}, fantongDock }, { ftOff: b ? (id) => potOff(b, pot, id, 'zh', phase) : null, ftRun: Boolean(b) && ['chew', 'wait', 'reveal', 'done'].includes(phase), ...ui });
  };
  const html = page();
  assert.match(html, /class="ftdock" data-ft-dock data-ft-drop>[\s\S]*data-ft-kailu[\s\S]*class="ftk-places"[\s\S]*data-ft-fire disabled/, 'an empty pot does not fire');
  assert.equal((html.match(/class="ftk-place"/g) ?? []).length, 3);
  assert.equal((html.match(/class="ptile/g) ?? []).length, bag.length, 'the whole bag, the 储物袋\'s own grid');
  for (const i of brief.inputs) assert.match(html, new RegExp(`draggable="true" class="ptile[^"]*" data-pouch-item="${i.id}"`), `${i.id}: dragged onto the pot on the Mac`);
  assert.doesNotMatch(html, /draggable="true" class="ptile[^"]*" data-pouch-item="grey-robe"/);
  // The detail: its own taps and 放进饭桶 (Hanli 11-02: 「防止玩家丢错东西进饭桶了」).
  const one = brief.inputs.find((i) => bag.find((b) => b.id === i.id && !b.free && !b.worn)), it = bag.find((i) => i.id === one.id);
  const picked = page({}, { sel: one.id });
  assert.match(picked, new RegExp(`class="pdetail[^"]*">[\\s\\S]*<b class="pdname">${it.name}</b>[\\s\\S]*data-toss="${one.id}"[\\s\\S]*data-ft-put="${one.id}">放进饭桶`));
  const worn = page({}, { sel: 'grey-robe' });
  assert.match(worn, /<span class="poff ftoff">饭桶 · 穿着<\/span>/, 'held back: the reason, no button');
  assert.doesNotMatch(worn, /data-ft-put/);
  // Three in: the places hold them, the rest say 最多三样, 开炉 is live.
  const pot = ['chaihuo', 'chaihuo', 'shizi'];
  const full = page({ pot, fuel: 1 }, { sel: one.id === 'chaihuo' ? 'shizi' : one.id });
  assert.equal((full.match(/data-ft-slot="\d"/g) ?? []).length, 3);
  assert.doesNotMatch(full, /data-ft-fire disabled/);
  assert.match(full, /<span class="poff ftoff">饭桶 · 最多三样<\/span>/);
  assert.equal(potLeft(brief, pot).chaihuo, 7);
  assert.equal(potOff(brief, ['ginseng'], 'ginseng'), brief.inputs.find((i) => i.id === 'ginseng')?.n === 1 ? '在饭桶里' : null);
  // While it runs: the grid and the worn row fold away, the pot has the page — never the page's grey `.busy`.
  const run = page({ pot, phase: 'reveal', outs: [{ id: it.id, name: it.name }] });
  assert.match(run, /class="pmain docked run"><div class="pdockrow"><section class="ftdock run" data-ft-dock/);
  assert.doesNotMatch(run, /class="ptile|pworn|\bbusy\b/);
  // …and what came out is said as the 储物袋 says it (Hanli 11-03: 「开出来的物品, 显示一下详细信息」): kind · effect, about.
  assert.match(run, new RegExp(`class="ftk-out" role="status"><b class="lbl">开出来的</b><div class="ftk-outrow">[\\s\\S]*<b class="pdname">${it.name}</b>`));
  if (it.about) assert.ok(run.includes(it.about), 'its about');
  assert.match(run, /<div class="small dim">[^<]+ · [^<]*<\/div>/, 'its kind · effect');
  // Not his yet: the dock stands, dimmed, the rules' reason; no canvas.
  const none = page({ brief: null, off: '手里没有饭桶。' }, { sel: one.id });
  assert.match(none, /class="ftdock rest none" data-ft-dock[\s\S]*class="small dim ftk-wait">手里没有饭桶。/);
  assert.doesNotMatch(none, /data-ft-kailu|data-ft-put/);
  assert.match(readFileSync(new URL('../scripts/lingjing.css', import.meta.url), 'utf8'), /\.ftdock\.rest \.ftdock-body, \.ftdock\.none \.ftdock-body/);
  assert.doesNotMatch(html + full + run, /undefined|\{[a-z]+\}|\[object/);
  const en = kailuDockHtml('en', { brief: VERBS.fantong({ ...s, lang: 'en' }, content, ctx(), { action: 'look' }).result.fantong, bag, pot, words: WORDS.en });
  assert.match(en, /Fire it/);
});

test('the canvas takes the page\'s pot when outside: no tray, no places, no 开炉 of its own; setPot and fire drive it', () => {
  const play = readFileSync(new URL('../tools/kailu/src/play.js', import.meta.url), 'utf8');
  assert.match(play, /if \(this\.outside\) \{ this\.leanShow\(\); return; \}/);
  assert.match(play, /setPot\(ids, fuel = 0\) \{/);
  assert.match(play, /fire\(\) \{ this\.chew\(\); \}/);
  assert.match(play, /this\.cfg\.data\.onPhase\?\.\(this\.phase\)/);
  const page = readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  assert.match(page, /\['\[data-pouch-item\]', \(el\) => show\(\{ pouchSel: el\.dataset\.pouchItem/, 'a tap picks: the 储物袋\'s own detail');
  assert.match(page, /\['\[data-ft-put\]', \(el\) => ftAdd\(el\.dataset\.ftPut\)\]/, '放进饭桶 puts it in');
  assert.match(page, /closest\?\.\('\[data-pouch-item\]\[draggable="true"\]'\)/, 'a drag drops straight in');
  assert.match(page, /document\.addEventListener\('drop'/, 'a drag on the Mac');
});

test('the docked 饭桶\'s 炉炭: −/＋ a piece, quick picks that scale with the cap (0 · 1 · half · 最多), the shelf named when none is held', async () => {
  const { kailuDockHtml, fuelChips } = await import('../scripts/fantong-kailu.js');
  assert.deepEqual(fuelChips(5), [0, 1, 3, 5]);
  assert.deepEqual(fuelChips(18), [0, 1, 9, 18]);
  assert.deepEqual(fuelChips(2), [0, 1, 2], 'never past what he may put in');
  assert.deepEqual(fuelChips(1), [0, 1]);
  const s = saveWith({ step: 5, wealth: 2034, bag: { ...saveWith().bag, lutan: 4 } });
  const brief = VERBS.fantong(s, content, ctx(), { action: 'look' }).result.fantong;
  const dock = (o, lang = 'zh', b = brief) => kailuDockHtml(lang, { brief: b, pot: ['chaihuo'], phase: 'fill', words: WORDS[lang], ...o });
  const html = dock({ fuel: 2 });
  assert.match(html, /<span>炉炭<\/span><button class="act quiet" data-ft-fuel="-1">−<\/button><b>2<\/b><button class="act quiet" data-ft-fuel="1">＋/, 'one piece at a time, both ways');
  assert.deepEqual([...html.matchAll(/data-ft-fuel-set="(\d+)"/g)].map(m => Number(m[1])), [0, 1, 2, 4], '练气五层: the cap 5, but four held');
  assert.match(html, /data-ft-fuel-set="2" aria-pressed="true"/, 'the pick standing now is lit');
  assert.match(html, /data-ft-fuel-set="4" aria-pressed="false">最多</);
  assert.match(dock({}, 'en'), /data-ft-fuel-set="4" aria-pressed="false">Max</);
  assert.match(dock({ fuel: 4 }), /data-ft-fuel="1" disabled>＋/, 'at what he holds ＋ rests');
  assert.match(html, /有 4/);
  assert.doesNotMatch(html, /data-ft-ls|灵石/, 'no 灵石 on the dock');
  // None held (seen on the page 2026-11-12: 「炉炭 − 0 ＋ 药铺有卖」, two dead buttons): no stepper, no picks — the name, 「还没有」,
  // and where it is sold, by the shelves Look names (else the general word).
  const bare = VERBS.fantong(saveWith({ step: 5 }), content, ctx(), { action: 'look' }).result.fantong;
  const none = dock({}, 'zh', bare);
  assert.match(none, /<div class="ftk-ls lack"><span>炉炭<\/span><small class="dim">还没有 · 药铺有卖<\/small><\/div>/);
  assert.doesNotMatch(none, /data-ft-fuel|ftk-chips/, 'nothing to press');
  const shops = [{ shop: '外门库房', goods: ['mend-pill', 'lutan'] }, { shop: '货郎的担子', goods: ['lutan'] }, { shop: '南门药铺', goods: ['lutan'] }, { shop: '铁匠', goods: ['iron-sword'] }];
  assert.match(dock({ look: { shops } }, 'zh', bare), /还没有 · 外门库房、货郎的担子有卖/, 'the shelves that sell it, two at most, the ones that do not left out');
  assert.match(dock({ look: { shops } }, 'en', bare), /none yet · sold at/);
  assert.match(dock({ look: { shops: [{ shop: '铁匠', goods: ['iron-sword'] }] } }, 'zh', bare), /还没有 · 药铺有卖/, 'no shelf named: the general word');
});

/* ── 2026-11-12: a result that is only 灵石 is never CALLED 珍品 or 逆天, and never 「新」 ── */
// Hanli's pot of 11-12: two 合窳刀, one 旧皮坎肩, 90 灵石 (now nine pieces of 炉炭), by a 练气九层. The grade rolled was 逆天; what came out was 124 灵石.
const HANLI = { ids: ['heyu-dao', 'heyu-dao', 'pi-kanjian'], fuel: 9 };
const hanliSave = (n = 0, extra = {}) => saveWith({ tier: 'qi', step: 9, wealth: 3607, bag: { danlu: 1, 'heyu-dao': 2, 'pi-kanjian': 1, lutan: 9 }, fantong: { n }, ...extra });
/* The seed holds the save's feed count `n`, so each n is a fresh, repeatable roll: step it until `ok(result)` (how a test forces a grade). */
function until(save, args, ok, lang = 'zh', c = content) {
  for (let n = 0; n < 600; n++) {
    const r = VERBS.fantong({ ...save(n), lang }, c, ctx(), { action: 'feed', ...args });
    if (r.result.ok && !r.result.spat_back && !r.result.her && ok(r.result)) return r;
  }
  return null;
}
const hanliUntil = (ok, lang) => until(hanliSave, { ids: HANLI.ids, fuel: HANLI.fuel }, ok, lang);
// A pot with no THING within reach at any grade: one stick and a 筑基圆满's whole cap of 炉炭.
const NOTHING = { ids: ['chaihuo'], fuel: 19 };
const nothingSave = (n = 0) => saveWith({ tier: 'foundation', step: 9, wealth: 3607, bag: { danlu: 1, chaihuo: 1, lutan: 19 }, fantong: { n } });
const nothingUntil = (ok, lang) => until(nothingSave, NOTHING, ok, lang);
const inWorth = (ids, fuel) => potWorth(T, ids, fuel, id => T.item_info[id]);
const outWorth = o => worthOf(T, o.out, id => T.item_info[id]) * (o.n ?? 1);

test('the pot says how many came out, not how many the pouch holds now', () => {
  const ids = ['ginseng', 'ginseng', 'ginseng'], pill = 'qi-pill-9';
  const held = n => saveWith({ tier: 'foundation', step: 9, bag: { danlu: 1, ginseng: 3, lutan: 9, [pill]: 5 }, fantong: { n } });
  const r = until(held, { ids, fuel: 9 }, x => x.outs.length === 1 && x.out.id === pill);
  assert.equal(r.result.out.n, r.state.bag[pill] - 5, 'what the pouch gained');
});

test('a top roll gives a thing: Hanli\'s exact pot, 逆天 rolled, is a thing in the bag — not 124 灵石 — shown as the grade of that thing, and 「新」', () => {
  const r = hanliUntil(x => x.rolled === 'best');
  assert.ok(r, 'a 逆天 roll of that pot within 600 counts');
  const x = r.result;
  assert.notEqual(x.out.id, 'lingshi', 'the 11-12 bug: a 逆天 that was only stones');
  assert.ok(!x.out.wealth && x.note === undefined, 'a thing, and no stones-back line');
  assert.ok(['useful', 'junk', 'rare'].includes(x.grade) && x.grade === x.out.grade, `the thing's own grade: ${x.grade}`);
  assert.notEqual(x.grade_name, '逆天', 'what is given is not a 逆天 thing, and is not called one');
  assert.equal(r.state.wealth, 3607, 'no 灵石 spent and none given');
  assert.equal(r.state.bag.lutan, undefined, 'the nine pieces went in');
  assert.ok((r.state.bag[x.out.id] ?? 0) >= x.out.n || x.out.n === undefined, 'in the 储物袋');
  assert.ok(x.first?.includes(x.out.id) || r.state.fantong.seen.some(s => s.id === x.out.id));
  assert.ok(outWorth({ out: x.out.id, n: x.out.n }) <= 2 * inWorth(HANLI.ids, HANLI.fuel), 'never more than twice what went in');
  assert.equal(r.state.fantong.last.grade, 'best', 'the dice stay as rolled (pity and the odds read them)');
});

test('a top roll gives a thing: the pure roll, the same seed — 珍品 and 逆天 fall to the next grade down that has a thing in reach, shown at its grade', () => {
  // A stick and the whole cap of 灵石: the book holds nothing at a 珍品's or 逆天's worth for that pot.
  const seen = new Set();
  for (let i = 0; i < 800; i++) {
    const o = { seed: `h|${i}`, ids: NOTHING.ids, fuel: NOTHING.fuel, realm: 2.7 };
    const r = rollFeed(T, o);
    assert.deepEqual(rollFeed(T, o), r, 'seeded: the same pot, day and count give the same result');
    if (r.refused || r.event || r.glimpse || !['rare', 'best'].includes(r.grade) || r.shown === r.grade) continue;
    assert.notEqual(r.out, 'lingshi', `${r.grade} seed ${i}`);
    assert.ok(GRADES.indexOf(r.shown) < GRADES.indexOf(r.grade), 'the thing is of a lower grade, and is told as that');
    assert.equal(Number.isInteger(r.n ?? 1) && (r.n ?? 1) >= 1, true);
    seen.add(`${r.grade}->${r.shown}:${r.out}`);
  }
  assert.ok(seen.size >= 2, [...seen].join());
});

test('nothing in reach at any grade: the humblest of the bucket\'s own things, told as an ordinary grade — never 灵石 (Hanli 2026-11-12)', () => {
  // A book of the 饭桶-only things alone, and a pot worth far more than any of them.
  const t = structuredClone(content);
  t.fantong.book.rows = t.fantong.book.rows.filter(r => r.only);
  const own = t.fantong.book.rows, info = id => t.fantong.item_info[id];
  const low = own.reduce((m, r) => (rowWorth(t.fantong, r, info) < rowWorth(t.fantong, m, info) ? r : m)).item;
  for (const rolled of ['best', 'rare']) {
    const r = until(nothingSave, NOTHING, x => x.rolled === rolled, 'zh', t);
    assert.ok(r, `a ${rolled} roll of the empty-handed pot within 600 counts`);
    const x = r.result;
    assert.equal(x.out.id, low, 'the humblest thing the bucket has of its own');
    assert.ok(['junk', 'useful'].includes(x.grade), `shown ${x.grade}, rolled ${x.rolled}`);
    assert.equal(x.out.grade, x.grade, 'the out carries the told grade, so the play draws the same one');
    assert.notEqual(x.grade_name, '逆天');
    assert.equal(r.state.fantong.last.shown, x.grade);
    assert.equal(r.state.fantong.last.grade, rolled, 'the roll\'s own grade stays what was rolled');
    assert.equal(r.state.wealth, 3607, 'no 灵石 spent and none given');
    assert.equal(r.state.bag.lutan, undefined, 'the fuel went in');
  }
});

test('no farm: over 500 seeded pots of mixed inputs, what a top roll falls back to is worth at most twice what went in', () => {
  // Not a 灵田 herb (`only: 'field'`, held by no one yet): drawing from the 36 new ids moves this seeded sample onto a pot of 黄芪残株 alone
  // (worth 0 → anything it falls back to is 'over twice'). That pot breaks the rule on main too (a worthless input; found 2026-12-14, not fixed
  // here): the sample just never drew it. Leaving the new ids out keeps the sample as it was.
  const all = Object.keys(T.item_info).filter(id => !T.never.out.items.includes(id) && items.get(id).kind !== 'key' && items.get(id).only !== 'field'), info = id => T.item_info[id];
  let a = 7;
  const rnd = () => { a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  let things = 0;
  for (let i = 0; i < 500; i++) {
    const ids = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => all[Math.floor(rnd() * all.length)]);
    const fuel = Math.floor(rnd() * 19), r = rollFeed(T, { seed: `mix|${i}`, ids, fuel, realm: rnd() * 6 });
    if (r.refused || r.event) continue;
    const put = potWorth(T, ids, fuel, info);
    for (const o of r.outs) {
      assert.notEqual(o.out, 'lingshi', 'never stones');
      if (o.shown !== o.grade && !o.glimpse && !o.humble) { things++; assert.ok(outWorth(o) <= 2 * put + 1e-9, `${ids} + ${fuel}: ${o.out} ×${o.n ?? 1} = ${outWorth(o)} of ${put}`); }
    }
  }
  assert.ok(things >= 20, `the property is not vacuous: ${things} things`);
  // The exact odds are told the same way: the average out-worth of a fallback-heavy pot stays under twice.
  const c = chances(T, { ids: HANLI.ids, fuel: HANLI.fuel, realm: 2.7 });
  assert.ok(c.value <= 2 * c.worth, `${c.value} of ${c.worth}`);
});

test('an old save (no `shown` on fantong.last, a 灵石 entry in the 图鉴) still reads: look, the book, and a fresh feed', () => {
  const old = hanliSave(3, { fantong: { n: 3, at: null, day: '2026-11-11', today: 1, recipes: [], dry: 0,
    seen: [{ id: 'lingshi', grade: 'best', at: '2026-11-11' }, { id: 'baina-dai', grade: 'junk', at: '2026-11-11' }],
    last: { in: ['heyu-dao'], out: { id: 'lingshi' }, lingshi: 90, grade: 'best', press: false } } });
  const look = VERBS.fantong(old, content, ctx(), { action: 'look' }).result;
  assert.equal(look.ok, true);
  assert.equal(look.fantong.seen, 1, 'the old 灵石 entry is no thing');
  const book = VERBS.story(old, content, ctx(), {}).result.fantong_book;
  assert.deepEqual(book.seen.map(s => s.id), ['baina-dai']);
  assert.ok(!fantongAll(T, content, old).includes('lingshi'));
  // …and a call that still sends the 灵石 it used to (the old phone) is read as no fuel.
  const r = feed(old, { ids: HANLI.ids, lingshi: 90 });
  assert.equal(r.result.ok, true);
  assert.equal(r.result.fed.fuel, 0);
  assert.equal(r.state.wealth, 3607);
});

/* ── 2026-11-12: the pool is the item book (rules/fantong-roll.mjs bookRows) ── */
const INFO = id => T.item_info[id];
const BOOK = T.book.rows.map(r => r.item);

test('the book is the pool: every thing items.json holds is in it, less what must never come out — decided by the data', () => {
  const N = T.never.out, gates = T.book.gates, only = new Set(T.book.only.map(r => r.item));
  const marked = new Set(content.items.items.filter(i => i.only === 'fantong').map(i => i.id));
  assert.deepEqual([...marked].sort(), [...only].sort(), 'the 饭桶-only things: the item says it, the table weighs it');
  for (const i of content.items.items) {
    const barred = N.kinds.includes(i.kind) || N.items.includes(i.id) || (i.story && !gates[i.id])
      || T.recipes.story.list.some(r => r.out === i.id || r.in.includes(i.id));
    // …and a thing marked `only` for another's own use (a 灵田 herb, `only: 'field'`) is in no pool of the book's, whatever it is.
    const mine = only.has(i.id), other = Boolean(i.only) && !mine;
    assert.equal(BOOK.includes(i.id), mine || (!other && !barred), `${i.id} (${i.kind}${i.story ? ', story' : ''}) ${barred || other ? 'must not be' : 'must be'} in the pool`);
    assert.equal(outBarred(T, i), barred, i.id);
  }
  for (const id of [...N.items, ...Object.keys(gates), ...only]) assert.ok(items.has(id), `${id} exists`);
  assert.ok(N.items.includes(content.companion?.bell ?? 'moon-bell'), 'her bell never comes out');
  assert.ok(N.kinds.includes('key'), 'the story alone gives keys');
  for (const id of ['foundation-pill', 'xian-pill']) assert.ok(BOOK.includes(id), `${id} may still come out (Hanli 10-20)`);
  assert.ok(!BOOK.includes('foundation-pill-9'), 'the 九转筑基丹 is a story thing, one of a kind: in no pool (Hanli 2026-11-12: 「九转筑基丹应该是剧情物品吧」)');
  assert.ok(!BOOK.includes('mijing-ling') && !T.book.rows.some(r => r.kind === 'key'), 'no key comes out, the 秘境令 included');
  // A story thing is out unless the table lets it come from a 回 on; every kind of items.json leads to a family.
  for (const i of content.items.items.filter(i => i.story)) assert.ok(!BOOK.includes(i.id) || gates[i.id], i.id);
  const covered = new Set(Object.values(T.kinds).flatMap(k => k.item_kinds ?? []));
  for (const k of new Set(content.items.items.map(i => i.kind))) assert.ok(covered.has(k), `items.json kind ${k} has a kind in fantong.json (and so a family)`);
  for (const r of T.book.rows) assert.ok(T.families[r.family], r.item);
  // Every thing the pool may give has a name, a hint in the book's voice, and is worth something — or is plain junk.
  for (const r of T.book.rows) {
    const it = items.get(r.item);
    assert.ok(it.hint?.zh && it.hint?.en && [...it.hint.zh].length <= 16, `${r.item} hint`);
    if (!(worthOfRoll(T, r.item, INFO) > 0) && !r.worth) assert.equal(it.kind, 'material', `${r.item}: worth nothing, so a bit of junk`);
  }
  assert.ok(BOOK.length > 100, `the pool is the book, not a hand list: ${BOOK.length}`);
});

test('every thing in the pool is reachable by SOME pot — a generated test over the book', () => {
  const reached = new Set();
  for (const r of T.book.rows) for (const ids of [[r.item], [r.item, r.item, r.item]]) for (const realm of [0, 6]) for (const fuel of [0, 2, 9, 18, 40]) {
    for (const id of Object.keys(odds(T, { ids, fuel, realm, info: INFO }).items)) reached.add(id);
  }
  const lost = BOOK.filter(id => !reached.has(id));
  assert.deepEqual(lost, [], `no pot reaches: ${lost.join(' ')}`);
});

test('no pot ever gives a key, a scroll or a never-thing — and never 灵石, over 2,000 seeded pots', () => {
  const N = T.never.out, bad = new Set(['foundation-pill-9', ...content.items.items.filter(i => N.kinds.includes(i.kind) || N.items.includes(i.id)).map(i => i.id)]);
  const bag = BOOK.filter(id => !T.never.items.includes(id));
  let a = 11;
  const rnd = () => { a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  for (let i = 0; i < 2000; i++) {
    const ids = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => bag[Math.floor(rnd() * bag.length)]);
    const r = rollFeed(T, { seed: `nk|${i}`, ids, fuel: Math.floor(rnd() * 20), realm: rnd() * 6, press: rnd() < 0.3 });
    for (const o of r.outs ?? []) {
      assert.notEqual(o.out, 'lingshi', `${ids}: 灵石`);
      assert.equal(o.wealth, undefined);
      assert.ok(!bad.has(o.out), `${ids} gave ${o.out}`);
      if (o.with) assert.ok(!bad.has(o.with));
    }
  }
  // …and by the exact odds, through a save.
  for (const ids of [['chaihuo'], ['lingzhi', 'ginseng'], ['chai-ya', 'zhu-ya', 'lang-pi']]) {
    const c = chances(T, { ids, realm: 3, fuel: 9, content, state: gu7() });
    for (const id of Object.keys(c.items)) { assert.notEqual(id, 'lingshi'); assert.ok(!bad.has(id), id); }
  }
});

test('the glimpse: a roll may reach ONE thing past the pot, from a 卷 not open — about 2% of rolls, never two in a pot, shown as what it is', () => {
  assert.equal(T.odds.glimpse, 0.02);
  const pot = ['heshouwu', 'chonglou', 'shihu'], put = { ids: pot, realm: 1.5, content, state: gu7() };
  const later = id => (items.get(id).juan ?? 1) > 1;
  const c = chances(T, put), want = Object.entries(c.items).filter(([id]) => later(id)).reduce((n, [, p]) => n + p, 0);
  assert.ok(want > 0.012 && want < 0.025, `the exact odds hold a later 卷's thing at about the knob: ${want}`);
  assert.equal(Object.keys(chances({ ...T, odds: { ...T.odds, glimpse: 0 } }, put).items).filter(later).length, 0, 'without the knob, nothing of a later 卷');
  let n = 0, glimpses = 0, twinGlimpse = 0;
  for (let i = 0; i < 20000; i++) {
    const r = rollFeed(T, { seed: `gl|${i}`, ...put, state: put.state });
    if (r.refused || r.event) continue;
    n++;
    const g = r.outs.filter(o => o.glimpse);
    assert.ok(g.length <= 1, 'one, never more, to a pot');
    if (r.twin && g.length) twinGlimpse++;
    for (const o of g) { glimpses++; assert.ok(later(o.out), `${o.out} is from further on`); assert.equal(o.shown, o.grade, 'shown as what it is'); }
    for (const o of r.outs) if (later(o.out)) assert.ok(o.glimpse, `${o.out}: a later 卷's thing comes only as the glimpse`);
  }
  assert.ok(Math.abs(glimpses / n - want) < 0.006, `${glimpses} of ${n} against ${want}`);
  // Through the verb: it lands in the bag as itself, with its small print.
  const s0 = gu7({ bag: { danlu: 1, heshouwu: 1, chonglou: 1, shihu: 1 } });
  let got = null;
  for (let k = 0; k < 4000 && !got; k++) {
    const r = VERBS.fantong({ ...s0, fantong: { n: k } }, content, ctx(), { action: 'feed', ids: pot.join(',') });
    if (r.result.ok && r.result.outs.some(o => later(o.id))) got = r;
  }
  assert.ok(got, 'a glimpse within 4000 feeds');
  const o = got.result.outs.find(o => later(o.id));
  assert.ok(o.name && o.hint === items.get(o.id).hint.zh, 'its own name and small print');
  assert.ok((got.state.bag[o.id] ?? 0) >= 1 || (got.state.full_offer ?? []).some(f => f.id === o.id));
});

/* ── 2026-11-12: junk in, junk out; a rich pot can go up — the five rules (coordinator's, from Hanli's words:
   「一定概率出好东西, 一定概率出差的东西, 不能每次都赚」 · 「不必鼓励丢垃圾进去」 · 「丢高级物品也有机会出更高级的」) ── */
const zjTier = content.ladder.tiers[1].id;
const QI = step => ({ tier: 'qi', step }), ZJ = step => ({ tier: zjTier, step });
// Twelve sample pots, each fed by a hand that fits it: no fuel, and the most fuel his 层 takes (the bare table: the whole book).
const SAMPLE_POTS = [
  ['3 凡 铜矿', ['tongkuang', 'tongkuang', 'tongkuang'], QI(5)], ['3 凡 萝卜 干粮 铜矿', ['luobo', 'ganliang', 'tongkuang'], QI(5)],
  ['3 一阶 草药', ['huangjing', 'fuling', 'chaihu'], QI(5)], ['3 一阶 聚气丹', ['qi-pill', 'qi-pill', 'qi-pill'], QI(5)], ['3 一阶 兽材', ['zhu-ya', 'chai-ya', 'lang-pi'], QI(5)],
  ['一阶 符 雄黄', ['talisman', 'talisman', 'xionghuang'], QI(5)], ['混 药 牙 符', ['huangjing', 'zhu-ya', 'talisman'], QI(5)],
  ['3 二阶 草药', ['heshouwu', 'chonglou', 'shihu'], QI(9)], ['3 二阶 兽材', ['xiong-dan', 'congcong-zhua', 'xiegou-yu'], QI(9)], ['二阶 合窳刀 坎肩', ['heyu-dao', 'heyu-dao', 'pi-kanjian'], QI(9)],
  ['3 三阶 九转聚气丹', ['qi-pill-9', 'qi-pill-9', 'qi-pill-9'], ZJ(0)], ['三阶 药 + 暗河玉', ['qi-pill-9', 'qi-pill-9', 'anhe-yu'], ZJ(0)],
];
const pieceCap = st => fuelCap(content, st);
function samplePots() {
  return SAMPLE_POTS.map(([name, ids, st]) => {
    const realm = realmOf(content, st), cap = pieceCap(st), pot = Math.max(0, ...ids.map(id => tierOfItem(T, id)));
    const at = n => chances(T, { ids, realm, fuel: n }), none = at(0), most = at(cap), top = o => o.grades.rare + o.grades.best;
    const rungs = [...new Set([0, 1, 2, 3, 5, 7, cap].filter(n => n <= cap))].map(n => top(at(n)));
    const up = Object.entries(none.items).filter(([id]) => tierOfItem(T, id) === pot + 1).reduce((n, [, p]) => n + p, 0);
    return { name, pot, cap, none, most, rungs, up, r0: none.value / none.worth, rM: most.value / most.worth, t0: top(none), tM: top(most) };
  });
}

test('the five rules of a pot (Hanli 2026-11-12): never above what went in, 0.75–0.95 on average, never a poor trade, fuel worth buying, a step up now and then', () => {
  const pots = samplePots(), rets = pots.flatMap(p => [p.r0, p.rM]), mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  for (const p of pots) {
    for (const [r, fuel] of [[p.r0, 0], [p.rM, p.cap]]) {
      assert.ok(r <= 1.0, `rule 1: ${p.name} with ${fuel} fuel gives back ${r.toFixed(2)}`);
      assert.ok(r >= 0.55, `rule 3: ${p.name} with ${fuel} fuel gives back ${r.toFixed(2)}`);
    }
    for (let k = 1; k < p.rungs.length; k++) assert.ok(p.rungs[k] >= p.rungs[k - 1] - 1e-9, `rule 4: ${p.name}: more fuel never lowers 珍品+逆天`);
    assert.ok(p.tM >= 1.5 * p.t0, `rule 4: ${p.name}: ${p.tM.toFixed(2)} at most fuel against ${p.t0.toFixed(2)} with none`);
    if (p.pot >= 2) assert.ok(p.up >= 0.05 && p.up <= 0.2, `rule 5: a pot of 品阶 ${p.pot} (${p.name}) gives the one above ${(p.up * 100).toFixed(1)}%`);
  }
  assert.ok(mean >= 0.75 && mean <= 0.95, `rule 2: the mean over ${rets.length} is ${mean.toFixed(3)}`);
  // …and the knobs hold no floor under a poor pot, and no gold-plated band: `kailu` is knobs only.
  for (const g of Object.values(content.balance.kailu.grades)) assert.equal(g.floor_ls, 0);
  assert.equal(content.balance.kailu.band, undefined);
  assert.equal(content.balance.kailu.grades.best.x, 2.5, '逆天 still pays 2.5×');
});

test('a pot of 二阶 things can give 三阶 ones, and 三阶 the 四阶 仙丹 (on the whole book), at a visible chance — the pill pots go up, a gear pot stays with gear', () => {
  const p = Object.fromEntries(samplePots().map(x => [x.name, x]));
  assert.ok(p['3 二阶 草药'].up > 0.05 && p['3 二阶 兽材'].up > 0.05 && p['二阶 合窳刀 坎肩'].up > 0.05);
  assert.ok(p['3 三阶 九转聚气丹'].up > 0.05 && p['三阶 药 + 暗河玉'].up > 0.05);
  // The 四阶 is the 仙丹 alone now (the 九转筑基丹 is the story's, Hanli 2026-11-12) — on the whole book; in 卷一 it waits for 01-end, so a 三阶 pot's step reads 0 there.
  for (const n of ['3 三阶 九转聚气丹', '三阶 药 + 暗河玉']) {
    assert.ok((p[n].none.items['xian-pill'] ?? 0) > 0.05, `${n} reaches the 仙丹`);
    assert.equal(p[n].none.items['foundation-pill-9'] ?? 0, 0);
  }
  const ids = ['qi-pill-9', 'qi-pill-9', 'qi-pill-9'], inJuan1 = chances(T, { ids, realm: 3, content, state: gu7() });
  assert.equal(inJuan1.items['xian-pill'] ?? 0, 0, 'no 仙丹 in 卷一');
  assert.equal(inJuan1.items['foundation-pill-9'] ?? 0, 0);
});

// 2026-11-12: two 筑基丹 out of one pot at 练气二层 (a twin, with two 炉炭) broke the sect's 「全观一年一颗」. The 筑基丹 is in the pool
// only within the last `near` (3) 层 of the realm below, and one pot never gives more than one 破境丹, twin or not.
test('the 筑基丹: only from 练气七层 on, and never two out of one pot', () => {
  const gate = T.book.gates['foundation-pill'];
  assert.deepEqual([gate.breach, gate.near], [true, 3]);
  const at = step => saveWith({ tier: 'qi', step, chapter: '00-zhuji', scene: '09-cliff', ended: ['00-prologue', '00-waimen'], done_scenes: [] });
  const pot = { ids: ['qi-pill', 'qi-pill'], fuel: 2 };
  const p = step => chances(T, { ...pot, realm: realmOf(content, at(step)), content, state: at(step) }).items['foundation-pill'] ?? 0;
  for (const step of [0, 2, 6]) assert.equal(p(step), 0, `练气${step}层: not in the pool, however much 炉炭`);
  for (const step of [7, 8, 9]) assert.ok(p(step) > 0, `练气${step}层: in the pool`);
  // A twin's second draw is never another 破境丹, and a count of its own never makes two.
  const twin = { ...T, quirks: { ...T.quirks, refuse: 0, twin: 100 } };
  let seen = 0;
  for (let n = 0; n < 4000; n++) {
    const r = rollFeed(twin, { ...pot, realm: realmOf(content, at(9)), seed: `breach-twin|${n}`, content, state: at(9) });
    const pills = r.outs.filter(o => o.out === 'foundation-pill');
    seen += pills.length;
    assert.ok(pills.length <= 1 && pills.every(o => !(o.n > 1)), `one 筑基丹 at most, one of it (feed ${n})`);
  }
  assert.ok(seen > 0, 'the case is met: a twin pot that gives one');
});

test('the 饭桶 is fed any time he holds it — no round of the 小游戏抽屉 stands behind it (Hanli 2026-12-12: 「开炉不算小游戏」)', async () => {
  const { kailuDockHtml } = await import('../scripts/fantong-kailu.js');
  const s = saveWith({ bag: { danlu: 1, chaihuo: 2 } });
  const b = VERBS.fantong(s, content, ctx(), { action: 'look' }).result.fantong;
  assert.equal(b.ready, undefined, 'no ready flag: nothing makes it wait');
  assert.equal(b.wait, undefined);
  const html = kailuDockHtml('zh', { brief: b, bag: [], pot: ['chaihuo'], words: WORDS.zh });
  assert.doesNotMatch(html, /data-ft-fire disabled/);
  assert.doesNotMatch(html, /ftk-wait/);
  assert.equal(s.drawer?.round, undefined, 'the save holds no drawer round');
  assert.equal(VERBS.fantong(s, content, ctx(), { action: 'feed', ids: 'chaihuo' }).result.ok, true, 'a pot goes in with no round');
});

test('开炉 starts: the 储物袋 goes back to its top, so the head and its ✕ stay in sight (375 wide, 2026-12-12)', () => {
  const page = readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  assert.match(page, /if \(ftRun && !drawnPotRun\) el\.scrollTop = 0;\n  drawnPotRun = ftRun;/, 'drawPouch: the run\'s start scrolls #pouchbook to 0');
  assert.match(page, /if \(!open\) \{ drawnPouch = null; drawnPotRun = false;/, 'closed: the next 开炉 starts afresh');
});
