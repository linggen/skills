// 斗法 on a phone: the hand a row of cards about a field card's size (Hanli 2026-12-17, on a duel in the store shot: 「手里的牌和桌面上的
// 大小可以一样吗, 不要差这么多」 — it had been a turning wheel since 2026-11-05, its centre card ~45% of the room, three times a field card;
// the 11-05 lesson stands: a two-row hand of small cards was unreadable on his iPhone, so ONE row, and name, cost and 攻/血 never under
// 12 px). In the phone's room (battle.css @container scene ≤ 640px) each card is as wide as the row gives it — 80 px (a field card's
// --mw) at most, 54 at least — in one line; past what the row holds at 54 px it scrolls sideways. A small card shows no rule text;
// a tap raises it (battle-card.js peekHtml, kapai.js onTap) big, with its words and 出牌, and 出牌 is the desk's tap on that card.
// Checked headless (touch, DPR 3) at 430×932 and 375×812 with hands of 5 · 6 · 7 · 10 (tools/card-fit.mjs measures every card's face).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { battleHtml, WORDS } from '../scripts/battle-card.js';
import { begin, offers, view } from '../scripts/battle.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('../scripts/battle.css');
const phone = css.slice(css.indexOf('@container scene (max-width: 640px) {'), css.indexOf('/* Motion is decoration'));
const hand = read('../scripts/battle-hand.js');
const card = read('../scripts/battle-card.js');
const kapai = read('../scripts/games/kapai.js');

const CARDS = {
  cub: { id: 'cub', kind: 'minion', name: '小妖', cost: 1, element: 'wood', atk: 1, hp: 2 },
  ember: { id: 'ember', kind: 'spell', name: '火星', cost: 1, element: 'fire', effect: { draw: 1 } },
  boulder: { id: 'boulder', kind: 'minion', name: '巨石', cost: 9, element: 'earth', atk: 5, hp: 5 },
};
const SETUP = {
  mode: 'pve', seed: 'peek|1',
  you: { tier: 'qi', step: 0, root: 'wood', deck: ['cub', 'ember', 'boulder', 'cub', 'ember', 'cub', 'cub', 'ember', 'cub', 'cub'] },
  foe: { tier: 'qi', root: 'earth', deck: Array(12).fill('cub') },
};
const roomOf = (handIds, peek = null, picked = null) => {
  const st = begin(SETUP, CARDS);
  st.you.hand = [...handIds]; st.you.mana = 3; st.you.manaMax = 3;
  const ctx = { lang: 'zh', words: WORDS.zh, catalog: CARDS, board: st.mode.board, pins: {}, artBase: '' };
  return battleHtml(view(st), offers(st), ctx, picked, false, null, false, peek);
};

test('the phone\'s hand is one row of cards a field card\'s size; the room\'s CSS says so, the desk keeps its fan', () => {
  assert.match(phone, /\.battle \.bdock > \.bhand \{\s*--small-hand: 1; display: flex; flex: none; align-items: flex-start;[^}]*overflow-x: auto;/, 'one line, sideways when it must');
  assert.doesNotMatch(phone.match(/\.battle \.bdock > \.bhand \{[^}]*\}/)[0], /flex-wrap: wrap/, 'never two rows (11-05)');
  assert.match(phone, /\.battle \.bhand > \.bcard \{ flex: 1 1 0; min-width: 54px; max-width: var\(--mw\); height: auto; aspect-ratio: 1 \/ 1\.45;/, 'as wide as the row gives, 54 to a field card\'s 80');
  assert.doesNotMatch(css.slice(0, css.indexOf('@container scene (max-width: 640px) {')), /--small-hand/, 'never on the desk');
  assert.doesNotMatch(phone, /scale\(var\(--ws/, 'no scale() on a row card: scaled words are how 10 px slipped through before');
  assert.match(phone, /\.battle \.bhand > \.bcard :is\(\.btext, \.bwhy\) \{ display: none; \}/, 'its words are on the raised card');
  assert.match(phone, /\.battle \.bhand > \.bcard \.bname \{ font-size: 12\.5px;/, 'name, cost and 攻/血 at a field card\'s sizes');
  assert.match(phone, /\.bleaf \.bcost \{ width: 22px; height: 24px; font-size: 13px;/);
  assert.match(phone, /\.bleaf \.batk, \.bleaf \.bhp \{ --gem: 20px;/);
  assert.match(phone, /\.battle \.bhand > \.bcard:first-child \{ margin-left: auto; \}\s*\.battle \.bhand > \.bcard:last-child \{ margin-right: auto; \}/, 'a hand that fits is centred, one that does not starts at its left edge');
  assert.doesNotMatch(css, /--wheel|bwheeldots|data-wheel/, 'the wheel is gone');
});

test('a card of the hand has its whole face in the markup (the CSS hides its words on the phone); the raised card is the same face, with 出牌', () => {
  const small = roomOf(['ember', 'cub']);
  assert.match(small, /data-spot="hand" data-index="0" data-id="ember"[^>]*>[\s\S]*?<small class="btext">抽 1 张<\/small>/);
  assert.doesNotMatch(small, /bpeek/, 'nothing raised until a tap');
  const up = roomOf(['ember', 'cub'], 0);
  assert.match(up, /<div class="bpeek" data-spot="peek-bg"><div class="bpeekbox">\s*<div class="bcard el-fire" data-spot="peek-keep" data-id="ember">[\s\S]*?<small class="btext">抽 1 张<\/small>/, 'the same words from the same reader');
  assert.match(up, /<button class="bact bpeekgo" data-spot="peek-play">出牌<\/button><button class="bact" data-spot="peek-close">合上<\/button>/);
  assert.match(roomOf(['ember'], 0), /data-spot="peek-play">/);
  // a card he cannot pay for: raised, its why on its face, 出牌 greyed (a disabled button takes no tap)
  const dear = roomOf(['boulder', 'ember'], 0);
  assert.match(dear, /class="bcard el-earth dim" data-spot="peek-keep"/);
  assert.match(dear, /<button class="bact bpeekgo" data-spot="peek-play" disabled>出牌<\/button>/);
  assert.match(dear, /class="bwhy"/, 'it says why on the raised face');
  // a card that has left the hand raises nothing
  assert.doesNotMatch(roomOf(['ember'], 3), /bpeek/);
  assert.match(card, /function handCardOf\(st, ctx, picked, index\)/, 'one reader of a card\'s face for the row and the raised card');
  assert.equal((card.match(/faceWords\(st\.you/g) ?? []).length, 1, 'the face\'s words are read in one place');
});

test('a tap on the phone\'s hand raises the card; 出牌 plays it as the desk\'s tap does; 合上 or a tap beside puts it back', async () => {
  globalThis.fetch = async (url) => ({ ok: false, status: 404, json: async () => ({}) });
  globalThis.document ??= { addEventListener() {}, removeEventListener() {} };
  const { mount } = await import('../scripts/games/kapai.js');
  const el = () => ({ className: '', innerHTML: '', listeners: {}, addEventListener(t, f) { this.listeners[t] = f; }, removeEventListener(t) { delete this.listeners[t]; }, querySelector: () => null, contains: () => true });
  const container = { ownerDocument: { createElement: el }, kids: [], replaceChildren(h) { this.kids = [h]; } };
  const st = begin(SETUP, CARDS);
  st.you.hand = ['ember', 'cub', 'boulder']; st.you.mana = 3; st.you.manaMax = 3; st.you.hp = 10;
  mount(container, { data: { setup: SETUP, brief: { creature: { name: '试妖' }, says: {} }, st, catalog: CARDS }, lang: 'zh', shell: { paused: () => false, say() {}, onPause: () => () => {} }, story: { holdMs: () => 0 } });
  let host = null;
  for (let i = 0; i < 50 && !host?.kapai; i++) { await new Promise((r) => setTimeout(r, 5)); host = container.kids[0]; }
  assert.ok(host?.kapai, 'the room is up');
  const k = host.kapai, settled = async () => { for (let i = 0; i < 200 && (k.busy() || k.room().queue.length); i++) await new Promise((r) => setTimeout(r, 2)); };
  // a desk: the tap plays at once (unchanged)
  assert.equal(k.hand.compact(), false);
  // the phone: the same room, its CSS flag on
  k.hand.compact = () => true;
  k.tap({ kind: 'hand', index: 1 });
  assert.equal(k.room().peek, 1, 'raised, not played');
  assert.deepEqual(st.you.hand, ['ember', 'cub', 'boulder'], 'nothing left the hand');
  k.tap({ kind: 'peek-keep' });
  assert.equal(k.room().peek, 1, 'the card itself is no button');
  k.tap({ kind: 'hand', index: 0 });
  assert.equal(k.room().peek, 0, 'another card swaps in');
  k.tap({ kind: 'peek-bg' });
  assert.equal(k.room().peek, null, 'a tap beside puts it back');
  k.tap({ kind: 'hand', index: 0 }); k.tap({ kind: 'peek-close' });
  assert.equal(k.room().peek, null);
  k.tap({ kind: 'hand', index: 1 }); k.tap({ kind: 'peek-play' }); await settled();
  assert.equal(k.room().peek, null);
  assert.deepEqual(st.you.hand, ['ember', 'boulder'], '出牌 played the card he had raised');
  // one he cannot pay for: 出牌 on it is the rules' refusal, said on the seam, the card kept
  k.tap({ kind: 'hand', index: 1 }); k.tap({ kind: 'peek-play' }); await settled();
  assert.deepEqual(st.you.hand, ['ember', 'boulder']);
  assert.ok(k.room().note, 'and the room says why');
  // a first tap never plays: even a card that asks nothing is raised first
  k.tap({ kind: 'hand', index: 0 });
  assert.deepEqual(st.you.hand, ['ember', 'boulder']);
  assert.equal(k.room().peek, 0);
  assert.match(kapai, /if \(done \|\| room\.busy \|\| room\.picked \|\| room\.peek != null \|\| room\.help/, 'a turn never ends itself under a raised card');
});

test('the 丹囊 in the action row, folding to 「丹 ×N」; the party\'s chips slim; his row in order', () => {
  assert.match(card, /<div class="bacts">\s*\$\{pouchRowHtml\(st, ctx, picked\)\}/, 'left of 主灵根一击 and 结束回合');
  assert.match(card, /<div class="bpouch"><button type="button" class="dn-fold"[^`]*×\$\{\(st\.you\.pouch \?\? \[\]\)\.length\}/);
  assert.match(phone, /\.battle \.bdock > \.dn-tray \{ display: none; \}/, 'one tray on a phone');
  assert.match(phone, /\.bacts\.fold > \.bpouch > \.dn-tray \{ display: none; \}/);
  assert.match(phone, /\.bacts\.fold > \.bpouch\.open > \.dn-tray \{ display: flex; position: absolute;/, 'the chip opens the whole tray');
  assert.match(hand, /if \(acts\.scrollWidth > acts\.clientWidth \+ 1 \|\| \(tray && tray\.scrollWidth > pouch\.clientWidth \+ 1\)\) acts\.classList\.add\('fold'\);/, 'folds only when the row cannot hold it');
  assert.match(phone, /\.battle \.bally \{ grid-template-columns: 20px auto auto; grid-template-rows: auto;/, 'one line: face, name and 嘲讽, the 气血 bar');
  assert.match(phone, /\.bside\.you > \.bparty \{ order: 2;[^}]*\}\s*\.bside\.you > \.bacts \{ order: 3;/);
});


// The playbot at 375×812 on the Mac page (11-05): the footer's 物品 chip stood over the hand's dots and cards (199 taps
// met it). The footer stays hidden in a narrow fight.
test('a narrow fight hides the footer', () => {
  const phoneCss = read('../scripts/phone.css');
  assert.match(phoneCss, /body\.fighting \.slotfoot:not\(:has\(\.askbar:not\(\[hidden\]\)\)\) \{ display: none; \}/);
});
