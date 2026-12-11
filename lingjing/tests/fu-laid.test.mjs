// The three bought 伏符, laid by him (design.md § 牌的种类, batch one · § 耗材): 护身符 · 定身符 · 惊雷符, sold at 钱掌柜's, in his
// hand at the door like any 符 in the bag (rules/cards.mjs gearFight), laid face down for their cost, gone off once on the
// beast's own act by the beasts' one 伏 resolution (battle.js triggerLaid) — and taken from the bag only when they went off
// (rules/cards.mjs spentCharms, the one place both settles call).
import test from 'node:test';
import assert from 'node:assert/strict';
import { act, begin, foeStep, view } from '../scripts/battle.js';
import { careful } from '../scripts/fightline.js';
import { spentCharms } from '../scripts/rules/cards.mjs';
import { content, FIGHTS, setupOf, THREE_FU } from '../tools/story-fights.mjs';

const catalog = Object.fromEntries(content.cards.cards.map(c => [c.id, c]));
const items = Object.fromEntries(content.items.items.map(i => [i.id, i]));
const extra = { body: { id: 'body', name: 'body', kind: 'minion', cost: 0, atk: 2, hp: 5 }, bolt: { id: 'bolt', name: 'bolt', kind: 'spell', cost: 0, effect: { damage: 1 } } };
const cards = { ...catalog, ...extra };
const opened = () => begin({ mode: 'pvp', seed: 'fu', you: { tier: 'qi', deck: [], fatigue: false, extra: [...THREE_FU] }, foe: { tier: 'qi', deck: [], fatigue: false } }, cards);
const lay = (st, id) => act(st, { kind: 'play', index: st.you.hand.indexOf(id) });
const foePlays = (st, id) => { st.foe.hand = [id]; st.foe.mana = 9; return act(st, { kind: 'play', index: 0 }, 'foe'); };

test('the three are 符 of the shop: a card that lays, an item that is a charm, on 钱掌柜\'s goods, at a price', () => {
  // 钱掌柜's stall (places/xu.json): the shelf that sells the 五雷符.
  const goods = JSON.stringify(content.places).match(/"goods":\[[^\]]*"wulei-fu"[^\]]*\]/)?.[0];
  for (const id of THREE_FU) {
    const c = catalog[id];
    assert.ok(c?.charm && c._token && c.lay, `${id}: a charm card that lays`);
    assert.equal(c.element, null);
    assert.equal(items[id]?.effect?.charm, true);
    assert.ok((items[id]?.buy ?? content.balance.prices[id]?.buy) > 1, `${id} has a derived price`);
    assert.ok(String(goods).includes(id), `${id} is on 钱掌柜's goods`);
  }
  assert.deepEqual(THREE_FU.map(id => catalog[id].lay.when), ['struck', 'enters', 'casts']);
});

test('at the door one of each held is in his hand', () => {
  const s = setupOf(FIGHTS.find(x => x.id === 'yezhu' && x.pool === 'mengshan'), { fu: true });
  for (const id of THREE_FU) assert.ok(s.you.extra.includes(id), id);
});

test('two lie at most, never two of a kind; the beast sees a count, he sees names', () => {
  const st = opened(); st.you.mana = 9;
  assert.equal(lay(st, 'hushen-fu').ok, true);
  st.you.hand.push('hushen-fu');
  assert.equal(lay(st, 'hushen-fu').why, 'laid-same');
  assert.equal(lay(st, 'dingshen-fu').ok, true);
  assert.equal(lay(st, 'jinglei-fu').why, 'laid-full');
  const v = view(st);
  assert.deepEqual(v.you.laid.map(x => x.name.zh), ['护身符', '定身符']);
  assert.equal(st.log.filter(t => t.act === 'laid').every(t => t.id == null), true, 'the log does not name a 符 laid');
});

test('each goes off on the beast\'s own act, once', () => {
  // 护身符: the next blow at his lead lands on the 符.
  const a = opened(); a.you.mana = 9; lay(a, 'hushen-fu'); act(a, { kind: 'end' });
  const hp = a.you.hp; foePlays(a, 'bolt'); assert.equal(a.you.hp, hp); foePlays(a, 'bolt'); assert.equal(a.you.hp, hp - 1);
  // 定身符: the next body it sends in does not strike on its first turn.
  const b = opened(); b.you.mana = 9; lay(b, 'dingshen-fu'); act(b, { kind: 'end' });
  foePlays(b, 'body'); act(b, { kind: 'end' }, 'foe'); act(b, { kind: 'end' });
  assert.equal(b.foe.board[0].held, true);
  // 惊雷符: the next 功法 it casts costs its lead 2.
  const c = opened(); c.you.mana = 9; lay(c, 'jinglei-fu'); act(c, { kind: 'end' });
  const fh = c.foe.hp; foePlays(c, 'bolt'); assert.equal(c.foe.hp, fh - 2);
  foePlays(c, 'bolt'); assert.equal(c.foe.hp, fh - 2);
  assert.equal(c.log.filter(t => t.act === 'laid-off' && t.who === 'you').length, 1);
});

test('the settle takes a 伏符 from the bag only once it went off; a thrown 符 once played', () => {
  const setup = { you: { extra: [...THREE_FU, 'talisman'] } };
  const log = [
    { act: 'played', who: 'you', id: 'hushen-fu' }, { act: 'laid', who: 'you' },
    { act: 'played', who: 'you', id: 'jinglei-fu' }, { act: 'laid', who: 'you' }, { act: 'laid-off', who: 'you', id: 'jinglei-fu' },
    { act: 'played', who: 'you', id: 'talisman' },
    { act: 'laid-off', who: 'foe', id: 'dingshen-fu' },
  ];
  assert.deepEqual(spentCharms(content, setup, { log }).sort(), ['jinglei-fu', 'talisman']);
});

test('the careful line lays a 伏符 when nothing is worth more', () => {
  const st = opened(); st.you.mana = 1; st.you.hand = ['hushen-fu'];
  const o = careful(st);
  assert.equal(o?.action.kind, 'play');
  act(st, o.action);
  assert.equal(st.you.laid.length, 1);
  assert.equal(foeStep(st), null, 'still his turn');
});
