// 按店进货 (Hanli, 2026-10-05): a shelf is a shop's, declared on its place — its name, its
// keeper, its goods — and the people and goods are the book's: 钱掌柜's stall at the 坊市,
// 彭城's 南门药铺 (济世堂 is the county town's, the book's — not on the map), the 货郎 at 石坳村, 邺城's tofu shop, tailor's, incense shop and inn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, trade } from '../scripts/rules.mjs';
import { VERBS } from '../scripts/rules.mjs';
import { placeOf } from '../scripts/rules/world.mjs';
import { shelfOf } from '../scripts/rules/look.mjs';

process.env.LINGJING_STAMINA_LIMIT ??= '1';
const content = loadContent();
const NOW = new Date('2026-10-05T10:00:00+08:00');
const ctx = { now: NOW, quests: [] };
const jiScenes = Object.keys(content.chapters['01-ji'].scenes);
const at = (place, extra = {}) => ({
  ...newState(content, 'zh', NOW), chapter: '01-ji', scene: null, place, tier: 'foundation', step: 0, progress: 0, wealth: 500,
  traits: ['wood', 'fire'], ended: ['00-prologue', '00-waimen', '00-zhuji', '01-ji'], done_scenes: jiScenes, ...extra,
});
const ids = s => look(s, content, ctx).place.shelf.map(i => i.id);

test('each shop sells its own goods, under its own name', () => {
  assert.deepEqual(ids(at('fangshi')), content.places['徐'].places.find(p => p.id === 'fangshi').has.shop.goods);
  assert.ok(ids(at('fangshi')).includes('qi-pill'), '钱掌柜: 聚气丹, one ring');
  assert.deepEqual(ids(at('pengcheng')).sort(), ['ginseng', 'huiqi-pill', 'lingzhi', 'lutan', 'mend-pill'], '彭城\'s apothecary: 回气丹 beside 回春丹 (2026-10-16), and 炉炭 (2026-11-12)');
  assert.notDeepEqual(ids(at('fangshi')), ids(at('pengcheng')), 'two shops of 徐, two shelves');
  const l = look(at('pengcheng'), content, ctx);
  assert.equal(l.place.shop.name, '南门药铺');
  assert.ok(!JSON.stringify(placeOf(content, 'pengcheng')).includes('济世堂'), '济世堂 is the county town\'s (古二–古四), never 彭城\'s');
  assert.equal(look(at('fangshi'), content, ctx).place.shop.name, '钱掌柜的摊子');
  for (const id of ['ye-caifeng', 'ye-xiangzhu', 'ye-kezhan', 'ye']) assert.ok(ids(at(id)).length, id);
  // Bought only where it is sold.
  const r = trade(at('pengcheng'), content, ctx, { action: 'buy', id: 'bamboo-sword' });
  assert.equal(r.result.refused, 'not-for-sale-here');
  assert.equal(trade(at('fangshi'), content, ctx, { action: 'buy', id: 'bamboo-sword' }).result.ok, true);
});

test('邺城\'s tofu shop is shut until the 漳水 is behind him, and says so', () => {
  const before = at('ye-doufu', { ended: ['00-prologue', '00-waimen', '00-zhuji'], done_scenes: [], scene: '01-ye' });
  const shut = look(before, content, ctx).place;
  assert.deepEqual(shut.shelf, []);
  assert.equal(shut.shop.open, false);
  assert.match(shut.shop.shut, /河伯定了/);
  assert.equal(trade(before, content, ctx, { action: 'buy', id: 'ganliang' }).result.refused, 'not-for-sale-here');
  assert.deepEqual(ids(at('ye-doufu')), ['ganliang']);
});

test('older data: `shop: true` is still the province\'s shelf by `sold`', () => {
  const p = { ...placeOf(content, 'fangshi'), has: { shop: true } };
  assert.deepEqual(shelfOf(content, p, at('fangshi'), NOW).map(i => i.id), shelfOf(content, '徐', at('fangshi'), NOW).map(i => i.id));
  assert.ok(shelfOf(content, '徐', at('fangshi'), NOW).some(i => i.id === 'jade-fish'));
});

test('before the 灵石 (the prologue\'s lock), a shop shows nothing to buy', () => {
  const s = { ...newState(content, 'zh', NOW), place: 'shiao' };
  const l = look(s, content, ctx);
  assert.deepEqual(l.place?.shelf ?? [], []);
  assert.deepEqual(ids(at('shiao')).sort(), ['duan-dao', 'ganliang', 'straw-cloak'], 'the pedlar, once he has stones');
});

test('冀\'s errands keep the story\'s time: the city before the 漳水, the city after', () => {
  const before = (place) => at(place, { ended: ['00-prologue', '00-waimen', '00-zhuji'], done_scenes: ['01-arrive', '01-ye'], scene: '01-altar' });
  const offered = s => (look(s, content, ctx).offers ?? []).map(o => o.id);
  assert.ok(offered(before('ye-kezhan')).includes('ji-kezhan-hebo'));
  assert.ok(!offered(at('ye-kezhan')).includes('ji-kezhan-hebo'), 'not after');
  // 第二十六只船 (D-3): 刘船匠's new boat, at 漳水南岸 — after the 漳水 only.
  assert.ok(!offered(before('zhangnan')).includes('ji-doufu-liuwan'), 'not before');
  assert.ok(offered(at('zhangnan')).includes('ji-doufu-liuwan'));
});

test('story time reads a chapter ended as every scene of it behind him', () => {
  // An older save ended 01-ji without 01-rise in its record: the city is the city after the 漳水.
  const s = at('ye-kezhan', { done_scenes: ['01-arrive', '01-ye', '01-altar', '01-deep', '01-cauldron', '01-end'] });
  assert.ok(!(look(s, content, ctx).offers ?? []).some(o => o.id === 'ji-kezhan-hebo'));
  assert.deepEqual(look({ ...s, place: 'ye-doufu' }, content, ctx).place.shelf.map(i => i.id), ['ganliang']);
});

// A sell-back of 0 is no price (seen on the page 2026-11-12: 炉炭's row read 「卖 0」, and the 九转筑基丹 had sold for 0 灵石):
// one rule for every item — the brief carries no `sell`, and the verb refuses with a plain line; a positive price is unchanged.
test('a thing that sells back for 0 has no sell action in the bag brief and the sell verb refuses it', () => {
  const s = at('pengcheng', { bag: { lutan: 2, 'qi-pill': 1 } });
  assert.equal(content.balance.prices.lutan.sell, 0, 'the case: 炉炭 pays nothing back');
  const bag = VERBS.gear(s, content, ctx).result.gear.bag;
  assert.equal(bag.find(b => b.id === 'lutan').sell ?? null, null, 'no price to show');
  const shelf = look(s, content, ctx).place.shelf;
  assert.equal(shelf.find(i => i.id === 'lutan').sell ?? null, null, 'nor on the shelf');
  const r = trade(s, content, ctx, { action: 'sell', id: 'lutan' }).result;
  assert.equal(r.ok, false);
  assert.equal(r.refused, 'not-for-sale');
  assert.match(r.say, /没有市价/);
  assert.equal(s.wealth, 500, 'nothing was paid');
  // A positive sell-back is as it was.
  const qi = content.balance.prices['qi-pill'].sell;
  assert.ok(qi > 0);
  assert.equal(bag.find(b => b.id === 'qi-pill').sell, qi);
  const sold = trade(s, content, ctx, { action: 'sell', id: 'qi-pill' });
  assert.equal(sold.result.ok, true);
  assert.equal(sold.state.wealth, 500 + qi);
});
