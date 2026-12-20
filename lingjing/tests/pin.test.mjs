// 品 · 框 (design.md § 斗法 v4 · 品 · 框 · the 卡册): a card's grade is read off where it is found (rules/pin.mjs), never
// typed on the card; and every place a card is drawn wears its grade's frame — a plain (凡) card exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadWorld } from '../scripts/content.mjs';
import { PINS, pinOf, pinsOf } from '../scripts/rules/pin.mjs';
import { act, begin, offers, view } from '../scripts/battle.js';
import { WORDS as BW, battleHtml, cardFaceHtml, spoilsHtml } from '../scripts/battle-card.js';
import { WORDS, deckHtml } from '../scripts/cards.js';
import { revealHtml } from '../scripts/card-reveal.js';

const content = loadWorld('jiuding');
const card = id => content.cards.cards.find(c => c.id === id);
const byPin = () => {
  const out = Object.fromEntries([...PINS, 'none'].map(p => [p, []]));
  for (const c of content.cards.cards) out[pinOf(content, c) ?? 'none'].push(c.id);
  return out;
};

// 2026-12-10: the beasts' skill cards (22, design.md § 牌的种类 batches one and two) are their beasts' own — 金, or 宝石 where
// the beast ends a 重; 冰夷双龙's 双龙 is a person's (foe-*) and its three called bodies tokens: 78 → 100 collected.
// Stage two (2026-12-11): seven beasts' skill cards (金) and 苍鹰 九格崖's 大妖 (its 俯冲 金 → 宝石); 天马, 收服 by the Si (钻石).
// 2026-12-12: 当康, 收服 outside the herb garden (钻石) — the first 收服, at 气·中; 豆腐西施 (护人's body, a token) not collected.
// 2026-12-19 (D-5): 秦雁's two fork cards (回雁 · 先看风, an errand's 出处 — one of a choice's two sides) are 银: 113 collected.
test('today\'s data gives the design\'s split: 凡 23 · 银 29 · 金 28 · 宝石 16 · 钻石 20 = 113 collected + the 狰\'s three later stage rows + the wild 狰\'s frame, 37 not', () => {
  const g = byPin(), want = { fan: 23, yin: 29, jin: 28, baoshi: 16, zuanshi: 21, none: 37 };
  for (const [pin, n] of Object.entries(want)) assert.equal(g[pin].length, n, `${pin}: ${g[pin].join(' ')}`);
  assert.equal(Object.keys(pinsOf(content)).length, 117); // 113 collected + the 狰's three later stage rows (a frame by stage, rules/pin.mjs STAGE_PINS) + the wild 狰's old frame (WILD_PINS)
});

test('no card carries its grade: cards.json holds no pin or rarity key on any card', () => {
  const raw = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/cards.json', import.meta.url), 'utf8'));
  for (const c of raw.cards) for (const k of ['pin', 'rarity', 'grade', 'pin_grade']) assert.ok(!(k in c), `${c.id} carries ${k}`);
});

test('each source kind sets its grade: story · beat · shop 凡, beast 银, a beast\'s own card 金, tame · summon 钻石', () => {
  assert.equal(pinOf(content, card('mucao')), 'fan', 'story');
  assert.equal(pinOf(content, card('yijian')), 'fan', 'beat');
  assert.equal(pinOf(content, card('feijian')), 'fan', 'shop');
  assert.equal(pinOf(content, card('talisman')), 'fan', 'a 符 sold is collected though it is a token');
  assert.equal(pinOf(content, card('xiongzai')), 'yin', 'beast');
  assert.equal(pinOf(content, card('luying')), 'yin', 'what a person leaves the first time is 银 too');
  assert.equal(pinOf(content, card('huilang')), 'jin', 'the wolf\'s own');
  assert.equal(pinOf(content, card('jingwei')), 'zuanshi', 'tame');
  assert.equal(pinOf(content, card('gui')), 'zuanshi', 'summon');
  assert.equal(pinOf(content, card('huiyan')), 'yin', 'errand: a fork path\'s card (D-5)');
});

test('a 大妖\'s own card is 宝石: its beast ends a 重 (mijing.json); the same kind of card from a beast that ends none is 金', () => {
  const bosses = new Set(content.mijing.tiers.map(t => t.boss?.creature));
  for (const id of ['longzhi', 'jiushou', 'huoya']) {
    assert.ok(bosses.has(card(id).from[0].creature));
    assert.equal(pinOf(content, card(id)), 'baoshi', id);
  }
  assert.ok(!bosses.has('lang'));
  assert.equal(pinOf(content, card('elang')), 'jin');
  const moved = { ...content, mijing: { tiers: [] } };
  assert.equal(pinOf(moved, card('longzhi')), 'jin', 'read off where the beast stands, never off the card');
});

test('a card with several sources takes the commonest way it can be had', () => {
  const two = { id: 'x', from: [{ kind: 'tame', creature: 'zheng' }, { kind: 'beast', creature: 'xiong' }, { kind: 'foe', creature: 'lang' }] };
  assert.equal(pinOf(content, two), 'yin');
  assert.equal(pinOf(content, { id: 'y', from: [{ kind: 'foe', creature: 'longzhi' }, { kind: 'shop', item: 'x' }] }), 'fan');
  assert.equal(pinOf(content, { id: 'z', from: [{ kind: 'foe', creature: 'foe-zou' }, { kind: 'tame', creature: 'zheng' }] }), 'zuanshi', 'a person\'s row is no way; the other is');
  assert.equal(pinOf(content, card('huiqi')), 'fan', '回气丹: a scene');
});

test('not collected: a companion\'s card, a person\'s art, tokens and blows', () => {
  for (const id of ['qingteng', 'shangen', 'tiegu', 'yinyue', 'linmu']) assert.equal(pinOf(content, card(id)), null, `${id} is a companion's`);
  for (const id of ['shanjing', 'tuou', 'wulei', 'fenghuo', 'jinsuo', 'jianying']) assert.equal(pinOf(content, card(id)), null, `${id} is a person's art`);
  for (const id of ['tengmiao_token', 'shewei', 'niaohui', 'yigun', 'shizi', 'huochai']) assert.equal(pinOf(content, card(id)), null, `${id} has no source`);
  for (const c of content.cards.cards.filter(c => c.lent)) assert.equal(pinOf(content, c), null, `${c.id} is lent`);
  assert.equal(pinOf(content, null), null);
});

/* ── The frame on the markup, in every place a card is drawn ── */
const catalog = Object.fromEntries(content.cards.cards.map(x => [x.id, { ...x, name: x.name.zh }]));
const pins = pinsOf(content);
const FRAMED = { yin: 'xiongzai', jin: 'huilang', baoshi: 'jiushou', zuanshi: 'jingwei' }; // a 随从 of each grade
const ctxOf = (extra = {}) => ({ lang: 'zh', words: BW.zh, catalog, board: 5, artBase: '', ...extra });

/* The plain card's markup, rendered exactly as tests/fixtures/pin-fan-main.json was from main before the frames — from
   the four cards the fixture froze with it (its `catalog`), so a later change to their numbers is not read as a frame's. */
const MAIN = JSON.parse(fs.readFileSync(new URL('./fixtures/pin-fan-main.json', import.meta.url), 'utf8'));
function plainRender(extra = {}) {
  const catalog = Object.fromEntries(MAIN.catalog.map(x => [x.id, { ...x, name: x.name.zh }]));
  const ctxOf = (more = {}) => ({ lang: 'zh', words: BW.zh, catalog, board: 5, artBase: '', ...more });
  const deck = ['mucao', 'huodan', 'mucao', 'huodan', 'tuqiang', 'mucao', 'huodan', 'tuqiang', 'mucao', 'jinren'];
  const st = begin({ mode: 'pve', seed: 'fan-snap', you: { tier: 'qi', root: 'fire', deck }, foe: { tier: 'qi', root: 'wood', deck } }, catalog);
  act(st, { kind: 'play', index: st.you.hand.indexOf('tuqiang') });
  st.whose = 'foe'; st.foe.mana = 6; st.foe.powerUsed = false;
  const fi = st.foe.hand.findIndex(id => catalog[id].kind === 'minion');
  if (fi >= 0) act(st, { kind: 'play', index: fi }, 'foe');
  st.whose = 'you';
  const ctx = () => ctxOf(extra);
  const fight = battleHtml(view(st), offers(st), ctx());
  const face = cardFaceHtml('mucao', ctx());
  const spoils = spoilsHtml({ cards: [{ id: 'huodan' }], items: [] }, { ...ctx(), words: { ...BW.zh, ...WORDS.zh } });
  const g = { cards: [{ id: 'mucao', name: '木草泥马', cost: 1, kind: 'minion', element: 'wood', deck: true }, { id: 'huodan', name: '火弹术', cost: 2, kind: 'spell', element: 'fire' }] };
  const deckView = deckHtml(g, { lang: 'zh', words: WORDS.zh, catalog, look: {}, artBase: '', ...extra });
  const reveal = revealHtml(MAIN.catalog.find(c => c.id === 'mucao'), { lang: 'zh', line: '得自饭桶', artBase: '' });
  const foeFace = cardFaceHtml('mucao', ctx(), st);
  return { catalog: MAIN.catalog, foeFace, mineBoard: st.you.board.length, foeBoard: st.foe.board.length, fight, face, spoils, deck: deckView, reveal };
}

test('a 凡 card is drawn byte for byte as on main, frames or none: the hand, the rank, the beast\'s side, 牌组, 所得, 得牌', () => {
  const main = MAIN;
  assert.deepEqual(plainRender(), main, 'no pins handed');
  assert.deepEqual(plainRender({ pins }), main, 'with every pin handed: plain cards wear nothing');
  assert.equal(main.mineBoard, 1); assert.equal(main.foeBoard, 1);
});

test('a framed card wears its grade on the leaf in the hand, the 牌组, the spoils and the beast\'s shown card', () => {
  for (const [pin, id] of Object.entries(FRAMED)) {
    assert.equal(pins[id], pin);
    const st = begin({ mode: 'pve', seed: `pin-${id}`, you: { tier: 'qi', root: 'fire', deck: Array(10).fill(id) }, foe: { tier: 'qi', root: 'wood', deck: Array(10).fill(id) } }, catalog);
    const hand = battleHtml(view(st), offers(st), ctxOf({ pins }));
    assert.match(hand, new RegExp(`<button class="bcard[^"]*"[^>]*data-id="${id}"[^>]*>\\s*<span class="bleaf pin-${pin}"><i class="bpin" aria-hidden="true"></i>`), `${pin} in the hand`);
    assert.match(cardFaceHtml(id, ctxOf({ pins }), st), new RegExp(`class="bleaf pin-${pin}"`), `${pin} on the beast's shown card`);
    const deck = deckHtml({ cards: [{ id, name: catalog[id].name, cost: catalog[id].cost, kind: catalog[id].kind, element: catalog[id].element, deck: true }] }, { lang: 'zh', words: WORDS.zh, catalog, pins, look: {}, artBase: '' });
    assert.match(deck, new RegExp(`class="bleaf pin-${pin}"`), `${pin} in the 牌组`);
    assert.match(spoilsHtml({ cards: [{ id }], items: [] }, { ...ctxOf({ pins }), words: { ...BW.zh, ...WORDS.zh } }), new RegExp(`class="bleaf pin-${pin}"`), `${pin} in 所得`);
    assert.match(revealHtml({ ...content.cards.cards.find(c => c.id === id), pin }, { lang: 'zh' }), new RegExp(`class="rv-card pin-${pin}"[^>]*>\\s*<div class="rv-paper"><i class="rv-frame"`), `${pin} on 得牌`);
  }
});

test('a body on the rank wears its frame on either side — a beast\'s card on the beast\'s side too', () => {
  const st = begin({ mode: 'pve', seed: 'pin-rank', you: { tier: 'qi', root: 'fire', deck: Array(10).fill('jingwei') }, foe: { tier: 'qi', root: 'wood', deck: Array(10).fill('jiushou') } }, catalog);
  st.you.mana = 6; act(st, { kind: 'play', index: 0 });
  st.whose = 'foe'; st.foe.mana = 6; st.foe.powerUsed = false; act(st, { kind: 'play', index: 0 }, 'foe'); st.whose = 'you';
  const html = battleHtml(view(st), offers(st), ctxOf({ pins }));
  assert.match(html, /<button class="bminion mine el-[a-z]+ pin-zuanshi[^"]*"[^>]*>\s*<i class="bpin" aria-hidden="true"><\/i><span class="bface-wrap">/);
  assert.match(html, /<button class="bminion theirs el-[a-z]+ pin-baoshi[^"]*"[^>]*>\s*<i class="bpin"/);
});

test('a card\'s numbers read the same in every frame: the frame adds a mark, never changes cost, 攻 or 血', () => {
  const strip = html => html.replace(/ pin-[a-z]+/g, '').replace(/<i class="bpin" aria-hidden="true"><\/i>/g, '');
  for (const id of Object.values(FRAMED)) assert.equal(strip(cardFaceHtml(id, ctxOf({ pins }))), cardFaceHtml(id, ctxOf()));
});

test('framed card stats stand above the frame and its corner ornaments', () => {
  const battle = fs.readFileSync(new URL('../scripts/battle.css', import.meta.url), 'utf8');
  const reveal = fs.readFileSync(new URL('../scripts/card-reveal.css', import.meta.url), 'utf8');
  for (const sheet of [battle, reveal]) assert.match(sheet, /:is\(\.bpin, \.rv-frame\)\s*\{[^}]*z-index:\s*3\s*;/);
  assert.match(battle, /:is\(\.bleaf, \.bminion\):is\(\.pin-yin, \.pin-jin, \.pin-baoshi, \.pin-zuanshi\)\s*>\s*:is\(\.batk, \.bhp\)\s*\{\s*z-index:\s*4\s*;/);
  assert.match(reveal, /\.rv-card:is\(\.pin-yin, \.pin-jin, \.pin-baoshi, \.pin-zuanshi\)\s+:is\(\.rv-atk, \.rv-hp\)\s*\{\s*z-index:\s*4\s*;/);
});

test('a framed card\'s cost and 五行 seal stand above the frame, and in from its corners on the phone hand', () => {
  const battle = fs.readFileSync(new URL('../scripts/battle.css', import.meta.url), 'utf8');
  const reveal = fs.readFileSync(new URL('../scripts/card-reveal.css', import.meta.url), 'utf8');
  assert.match(battle, /\.bleaf:is\(\.pin-yin, \.pin-jin, \.pin-baoshi, \.pin-zuanshi\)\s*>\s*:is\(\.bcost, \.belem\)\s*\{\s*z-index:\s*4\s*;/);
  assert.match(reveal, /\.rv-card:is\(\.pin-yin, \.pin-jin, \.pin-baoshi, \.pin-zuanshi\)\s+\.rv-cost\s*\{\s*z-index:\s*4\s*;/);
  // the phone hand's fixed 4px inset is overridden by the band's own width (6cqw) on a framed card (the row's and the raised card's)
  assert.match(battle, /\.battle :is\(\.bhand, \.bpeekbox\) > \.bcard \.bleaf:is\(\.pin-yin, \.pin-jin, \.pin-baoshi, \.pin-zuanshi\) > \.bcost \{ top: max\(4px, 6cqw\); left: max\(4px, 6cqw\); \}/);
});

test('a framed board card\'s status stands above the frame, in from its corner by the band', () => {
  const battle = fs.readFileSync(new URL('../scripts/battle.css', import.meta.url), 'utf8');
  assert.match(battle, /\.bminion:is\(\.pin-yin, \.pin-jin, \.pin-baoshi, \.pin-zuanshi\) > small \{ z-index: 4; left: max\(4px, calc\(6cqw \+ 1px\)\); top: max\(4px, calc\(6cqw \+ 1px\)\);/);
});

test('a framed board card\'s 五行 seal is never clipped by its short picture row, and 新 stays clear of the seal', () => {
  const battle = fs.readFileSync(new URL('../scripts/battle.css', import.meta.url), 'utf8');
  assert.match(battle, /\.bminion:is\(\.pin-yin, \.pin-jin, \.pin-baoshi, \.pin-zuanshi\) > \.bface-wrap \{ overflow: visible; \}/);
  assert.match(battle, /\.bminion:is\(\.pin-yin, \.pin-jin, \.pin-baoshi, \.pin-zuanshi\) > \.bface-wrap > \.bglyph \{ z-index: 4;/);
  // The seal hangs out of the short row and is raised by itself: raising the whole picture row hid the status line under it.
  assert.match(battle, /@media \(min-width: 701px\)\s*\{\s*\.bminion > \.bface-wrap \{ overflow: visible; \}\s*\.bminion > \.bface-wrap > \.bglyph \{ top: 0; z-index: 4; \}/);
  assert.doesNotMatch(battle, /\.deckfaces \.bcard:has\(\.bpin\) \.deckfresh \{[^}]*top:/, 'the 新 chip keeps its corner on a framed card');
});

test('a body\'s foot keeps the room its 攻 and 血 rise into; 新 and 借 keep off the cost and the seal (tools/card-fit.mjs)', () => {
  const battle = fs.readFileSync(new URL('../scripts/battle.css', import.meta.url), 'utf8');
  assert.match(battle, /\.bleaf:has\(> \.batk\), \.battle \.bhand > \.bcard \.bleaf:has\(> \.batk\) \{ padding-bottom: 20px; \}/);
  assert.match(battle, /\.battle \.bpeekbox > \.bcard \.bleaf:has\(> \.batk\) \{ padding-bottom: 23px; \}/);
  assert.match(battle, /\.bcard > \.bfresh, \.deckfaces \.bcard \.deckfresh \{ left: 50%;/);
  assert.match(battle, /\.bcard\.lent > \.blent-mark \{ top: auto; right: auto; left: 50%; bottom: -\.5em;/);
});

test('v2 frames use snapped SVG patterns, phone colours and motion-safe small marks', () => {
  const css = fs.readFileSync(new URL('../scripts/battle.css', import.meta.url), 'utf8');
  const rv = fs.readFileSync(new URL('../scripts/card-reveal.css', import.meta.url), 'utf8');
  for (const sheet of [css, rv]) {
    for (const pin of ['yin', 'jin', 'baoshi', 'zuanshi']) assert.match(sheet, new RegExp(`pin-${pin}`));
    for (const color of ['#A9B2BC', '#BE9A3C', '#DCCB92', '#8E2323', '#8DB8D0']) assert.ok(sheet.includes(color) || sheet.includes(color.replace('#', '%23')), color);
    assert.match(sheet, /border-image:[^;]*round/);
    assert.match(sheet, /@container \(max-width: 76px\)/);
    assert.match(sheet, /prefers-reduced-motion: reduce[\s\S]*?animation: none/);
    assert.match(sheet, /5\.6s/);
  }
});

test("a framed card on the board pads by its own width, never by a percent of the rank", async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync(new URL('../scripts/battle.css', import.meta.url), 'utf8');
  const rule = css.match(/^\.bminion:is\(\.pin-yin[^{]*\{([^}]*)\}/m);
  assert.ok(rule, 'the framed board card has its padding rule');
  assert.ok(!/%/.test(rule[1]), `no percent in "${rule[1].trim()}": it resolves against the rank's width`);
  assert.match(rule[1], /var\(--mw\)/);
});
