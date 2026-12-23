// 斗法 on a phone: the hand a row of cards about a field card's size (Hanli 2026-12-17, on a duel in the store shot: 「手里的牌和桌面上的
// 大小可以一样吗, 不要差这么多」 — it had been a turning wheel since 2026-11-05, its centre card ~45% of the room, three times a field card;
// the 11-05 lesson stands: a two-row hand of small cards was unreadable on his iPhone, so ONE row, and name, cost and 攻/血 never under
// 12 px). In the phone's room (battle.css @container scene ≤ 640px) each card is as wide as the row gives it — 80 px (a field card's
// --mw) at most, 54 at least — in one line; past what the row holds at 54 px it scrolls sideways. Each card carries its words on its
// face, and a tap on it does what the desk's does — plays it, or picks it for a target (Hanli 2026-12-21, on build 78: 「手机上还要再点一下
// 出牌, 麻烦, 把牌的效果显示在牌面, 点击直接出, 和mac一致」: the raised card with 出牌 / 合上 is gone).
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
  bolt: { id: 'bolt', kind: 'spell', name: '雷击', cost: 1, element: 'fire', effect: { damage: 2 } },
};
const SETUP = {
  mode: 'pve', seed: 'face|1',
  you: { tier: 'qi', step: 0, root: 'wood', deck: ['cub', 'ember', 'boulder', 'cub', 'ember', 'cub', 'cub', 'ember', 'cub', 'cub'] },
  foe: { tier: 'qi', root: 'earth', deck: Array(12).fill('cub') },
};
const roomOf = (handIds, picked = null) => {
  const st = begin(SETUP, CARDS);
  st.you.hand = [...handIds]; st.you.mana = 3; st.you.manaMax = 3;
  const ctx = { lang: 'zh', words: WORDS.zh, catalog: CARDS, board: st.mode.board, pins: {}, artBase: '' };
  return battleHtml(view(st), offers(st), ctx, picked);
};

test('the phone\'s hand is one row of cards a field card\'s size; the room\'s CSS says so, the desk keeps its fan', () => {
  assert.match(phone, /\.battle \.bdock > \.bhand \{\s*--small-hand: 1; display: flex; flex: none; align-items: stretch;[^}]*overflow-x: auto;/, 'one line, sideways when it must');
  assert.doesNotMatch(phone.match(/\.battle \.bdock > \.bhand \{[^}]*\}/)[0], /flex-wrap: wrap/, 'never two rows (11-05)');
  assert.match(phone, /\.battle \.bdock \{ min-width: 0;/, 'the row scrolls inside the room: eight cards pushed 结束回合 off the screen (2026-12-22)');
  assert.match(phone, /\.battle \.bhand > \.bcard \{ flex: 1 1 0; min-width: 54px; max-width: var\(--mw\); height: auto;/, 'as wide as the row gives, 54 to a field card\'s 80');
  assert.match(phone, /--dock-track: minmax\(var\(--handfloor\), auto\); --rmax: var\(--mh\); --rempty: var\(--mh\);[^}]*align-content: space-between; \}/, 'an empty rank keeps a card\'s height, and the rest is shared: no band above the hand, no jump when a card lands');
  assert.match(phone, /--mw: 80px; --mh: 140px;/, 'a card on the table grows to the hand\'s 80 × 140 where the room allows (2026-12-22: 「手牌和桌牌大小不一样」)');
  assert.match(phone, /\.battle \.bhand > \.bcard::before \{ content: ''; grid-area: 1 \/ 1; aspect-ratio: 1 \/ 1\.75; \}/, 'at least 1 : 1.75, taller when its words need it');
  assert.doesNotMatch(css.slice(0, css.indexOf('@container scene (max-width: 640px) {')), /--small-hand/, 'never on the desk');
  assert.doesNotMatch(phone, /scale\(var\(--ws/, 'no scale() on a row card: scaled words are how 10 px slipped through before');
  assert.doesNotMatch(phone, /\.bhand > \.bcard[^{]*:is\(\.btext, \.bwhy\)[^{]*\{[^}]*display: none/, 'its words and its why stay on the face');
  assert.match(phone, /\.battle \.bhand > \.bcard \.btext \{ font-size: 10\.5px;/, 'its words at a size a thumb-held phone reads');
  assert.match(phone, /\.battle \.bhand > \.bcard \.bname \{ font-size: 12\.5px;/, 'name, cost and 攻/血 at a field card\'s sizes');
  assert.match(phone, /\.bleaf \.bcost \{ width: 22px; height: 24px; font-size: 13px;/);
  assert.match(phone, /\.bleaf \.batk, \.bleaf \.bhp \{ --gem: 20px;/);
  assert.match(phone, /\.battle \.bhand > \.bcard:first-child \{ margin-left: auto; \}\s*\.battle \.bhand > \.bcard:last-child \{ margin-right: auto; \}/, 'a hand that fits is centred, one that does not starts at its left edge');
  assert.doesNotMatch(css, /--wheel|bwheeldots|data-wheel/, 'the wheel is gone');
});

test('a card of the hand carries its effect words on its face; one that cannot be played says why there; nothing is raised', () => {
  const room = roomOf(['ember', 'cub', 'boulder']);
  assert.match(room, /data-spot="hand" data-index="0" data-id="ember"[^>]*>[\s\S]*?<small class="btext">抽 1 张<\/small>/, 'the words are on the card of the row');
  // a card he cannot pay for: its why on its face, the card dim (a title too), still the same one button
  assert.match(room, /class="bcard el-earth dim" data-spot="hand" data-index="2" data-id="boulder"[^>]*title="灵力不够">[\s\S]*?<small class="bwhy">灵力不够<\/small>/);
  assert.match(phone, /\.battle \.bhand > \.bcard \.bwhy \{[^}]*position: relative;[^}]*grid-row: 1;/, 'the why lies at the foot of the picture, over neither name nor words');
  assert.doesNotMatch(room, /bpeek|peek-/, 'no raised card, no 出牌 / 合上 step');
  for (const src of [card, kapai, css]) assert.doesNotMatch(src, /peekHtml|bpeek|peek-play|peek-close|peekShut/, 'the raised card is gone from the page\'s code and CSS');
  assert.match(card, /function handCardOf\(st, ctx, picked, index\)/, 'one reader of a card\'s face');
  assert.equal((card.match(/faceWords\(st\.you/g) ?? []).length, 1, 'the face\'s words are read in one place');
});

test('a tap on a card of the phone\'s hand plays it (or picks it for a target) at once, as on the desk — no raised card between', async () => {
  globalThis.fetch = async (url) => ({ ok: false, status: 404, json: async () => ({}) });
  globalThis.document ??= { addEventListener() {}, removeEventListener() {} };
  const { mount } = await import('../scripts/games/kapai.js');
  const el = () => ({ className: '', innerHTML: '', listeners: {}, addEventListener(t, f) { this.listeners[t] = f; }, removeEventListener(t) { delete this.listeners[t]; }, querySelector: () => null, contains: () => true });
  const container = { ownerDocument: { createElement: el }, kids: [], replaceChildren(h) { this.kids = [h]; } };
  const st = begin(SETUP, CARDS);
  st.you.hand = ['ember', 'cub', 'boulder', 'bolt']; st.you.mana = 3; st.you.manaMax = 3; st.you.hp = 10;
  st.foe.board.push({ id: 'cub', uid: 91, hp: 2, hpMax: 2, atk: 1 }, { id: 'cub', uid: 92, hp: 2, hpMax: 2, atk: 1 }); // two bodies and the beast: a target to choose
  mount(container, { data: { setup: SETUP, brief: { creature: { name: '试妖' }, says: {} }, st, catalog: CARDS }, lang: 'zh', shell: { paused: () => false, say() {}, onPause: () => () => {} }, story: { holdMs: () => 0 } });
  let host = null;
  for (let i = 0; i < 50 && !host?.kapai; i++) { await new Promise((r) => setTimeout(r, 5)); host = container.kids[0]; }
  assert.ok(host?.kapai, 'the room is up');
  const k = host.kapai, settled = async () => { for (let i = 0; i < 200 && (k.busy() || k.room().queue.length); i++) await new Promise((r) => setTimeout(r, 2)); };
  assert.equal(k.hand.compact, undefined, 'the room does not ask whether it is a phone\'s: one tap for every room');
  assert.equal('peek' in k.room(), false, 'nothing is ever raised');
  const beastHp = st.foe.hp;
  // a card that asks nothing: the first tap plays it
  k.tap({ kind: 'hand', index: 1 }); await settled();
  assert.deepEqual(st.you.hand, ['ember', 'boulder', 'bolt'], 'the first tap played the minion');
  assert.equal(st.you.board.length, 1);
  // one that wants a target: the tap picks it (lifted), a tap on the beast plays it
  k.tap({ kind: 'hand', index: 2 }); await settled();
  assert.deepEqual(st.you.hand, ['ember', 'boulder', 'bolt'], 'a spell that wants a target is picked, not yet played');
  assert.deepEqual(k.picked(), { from: 'hand', index: 2 });
  k.tap({ kind: 'theirs', index: 0 }); await settled();
  assert.deepEqual(st.you.hand, ['ember', 'boulder'], 'the tap on its target played it');
  assert.deepEqual(st.foe.board.map((m) => m.uid), [92], 'the spell fell on the body he named (the first), not the beast');
  assert.equal(st.foe.hp, beastHp, 'the beast\'s own 气血 untouched');
  // one he cannot pay for: the rules' refusal, said on the seam, the card kept
  k.tap({ kind: 'hand', index: 1 }); await settled();
  assert.deepEqual(st.you.hand, ['ember', 'boulder']);
  assert.ok(k.room().note, 'and the room says why');
  // a card with no target: played by the first tap
  k.tap({ kind: 'hand', index: 0 }); await settled();
  assert.deepEqual(st.you.hand, ['boulder', 'ember'], '火星 played at the first tap and drew a card (a 火星 again)');
  assert.doesNotMatch(kapai, /room\.peek/, 'no raised card to wait under: a turn ends itself as it always did');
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

// Seen on iOS 26.5 (12-21): a picture at height 100 % took the whole card's height there and lay over the name and the words of every card.
test('a phone card\'s picture is stretched in its own row, never sized by the card', () => {
  const css = fs.readFileSync(new URL('../scripts/battle.css', import.meta.url), 'utf8');
  const rule = /\.battle \.bhand > \.bcard \.bpic \{([^}]*)\}/.exec(css)?.[1] ?? '';
  for (const part of [/grid-row: 1/, /height: auto/, /align-self: stretch/, /contain: size/]) assert.match(rule, part);
});

test('射鹿 on a phone on its side is held to the height of the page', () => {
  const page = fs.readFileSync(new URL('../scripts/games/phone/index.html', import.meta.url), 'utf8');
  assert.match(page, /html\[data-board=zhazhai\] #stage \.zhazhai-stage \{ width: min\(100%, calc\(\(100dvh - var\(--safe-b\)\) \* 16 \/ 9\)\)/);
});
