// 狰's card: 护主 (Hanli 2026-12-16 「抽一张牌不太好, 设计一个新的技能, 能战斗时用的. 比如每轮给小满回1点血」). It replaced
// 入阵 抽 1 on the four stage rows; the wild 狰 an enemy plays keeps its own. The verb is decided in battle.js alone
// (EFFECTS.guardMaster, guardMasters at startTurn); this file holds what it does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { act, begin, EFFECTS, effectOf, endTurn, kindsOf, shownEffect, shownEntry } from '../scripts/battle.js';
import { sayEffect } from '../scripts/battle-card.js';
import { loadContent } from '../scripts/content.mjs';

const content = loadContent();
const ROW = Object.fromEntries(content.cards.cards.map(c => [c.id, c]));
const HEAL = { zheng: 1, 'zheng-cheng': 1, 'zheng-lingshou': 2, 'zheng-guang': 2 };
const CARDS = { cub: { id: 'cub', kind: 'minion', name: '小妖', cost: 1, element: null, atk: 1, hp: 2 }, ...Object.fromEntries(Object.keys(HEAL).map(id => [id, ROW[id]])) };

/* His side holds the 狰 in hand with 灵力 to play it; the foe's turn is passed unplayed, so nothing strikes the lead between his turns. */
function opened(id) {
  const st = begin({ mode: 'pve', seed: 'guard', you: { tier: 'qi', root: null, deck: Array(10).fill('cub') }, foe: { tier: 'qi', root: null, deck: [], fatigue: false } }, CARDS);
  st.you.hand = [id];
  st.you.mana = st.you.manaMax = 10;
  return st;
}
/* The rest of this turn, the foe's turn passed unplayed (nothing strikes the lead), and the start of his next. */
const round = st => { endTurn(st); endTurn(st); };
const healed = st => st.log.filter(t => t.act === 'heal' && t.who === 'you' && t.from === 'guard');

test('the four 狰 rows carry 护主 by stage, no 入阵 and no draw; the wild 狰 is exactly as it was', () => {
  for (const [id, n] of Object.entries(HEAL)) {
    assert.deepEqual(ROW[id].effect, { guardMaster: n }, id);
    assert.ok(!(ROW[id].keywords ?? []).includes('battlecry'), `${id} has no 入阵`);
    assert.ok(kindsOf(ROW[id]).includes('guardMaster') && !kindsOf(ROW[id]).includes('draw'), id);
  }
  assert.ok('guardMaster' in EFFECTS);
  assert.ok(content.cards.skill_realms.guardMaster, 'the realm table names the new kind');
  const wild = ROW['zheng-wild'];
  assert.deepEqual([wild.keywords, wild.effect, wild.cost, wild.atk, wild.hp], [['battlecry'], { draw: 1 }, 2, 2, 2]);
});

test('护主: the lead heals at the start of each of his turns while the 狰 stands, never past his 血, not the turn it is played', () => {
  for (const [id, n] of Object.entries(HEAL)) {
    const st = opened(id);
    st.you.hp = st.you.hpMax - 4;
    assert.equal(act(st, { kind: 'play', index: 0 }).ok, true, id);
    assert.equal(st.you.hp, st.you.hpMax - 4, `${id}: nothing on arrival`);
    assert.equal(st.you.hand.length, 0, `${id}: it draws nothing`);
    round(st);
    assert.equal(st.you.hp, st.you.hpMax - 4 + n, `${id}: +${n} at his turn's start`);
    assert.deepEqual(healed(st).map(t => [t.amount, t.hp]), [[n, st.you.hp]]);
    round(st);
    assert.equal(st.you.hp, st.you.hpMax - 4 + 2 * n, `${id}: and again the next turn`);
  }
});

test('护主 stops at his full 血 (a 2 on 1 short heals 1, on full heals nothing and says nothing), and stops once the 狰 is gone', () => {
  const st = opened('zheng-lingshou');
  st.you.hp = st.you.hpMax - 1;
  act(st, { kind: 'play', index: 0 });
  round(st);
  assert.equal(st.you.hp, st.you.hpMax, 'never past max');
  assert.deepEqual(healed(st).map(t => t.amount), [1]);
  round(st);
  assert.equal(st.you.hp, st.you.hpMax);
  assert.equal(healed(st).length, 1, 'full: no heal line');
  st.you.hp -= 5;
  st.you.board.length = 0; // the 狰 falls
  round(st);
  assert.equal(st.you.hp, st.you.hpMax - 5, 'nothing stands: nothing heals');
});

test('the card says it, zh and en', () => {
  assert.equal(sayEffect(ROW.zheng, { lang: 'zh' }), '舔伤：每轮回 1 血');
  assert.equal(sayEffect(ROW['zheng-guang'], { lang: 'zh' }), '舔伤：每轮回 2 血');
  assert.equal(sayEffect(ROW.zheng, { lang: 'en' }), 'Licks wounds: +1 HP each turn');
  assert.equal(sayEffect(ROW['zheng-wild'], { lang: 'zh' }), '入阵：抽 1 张');
});

test('at his level the number on the card is the number that lands (the page scales both by the unit)', () => {
  for (const unit of [1.5, 2.3]) for (const id of ['zheng', 'zheng-guang']) {
    const st = opened(id);
    st.unit = unit;
    st.you.hp = st.you.hpMax - 6;
    const said = shownEffect(st, st.you, effectOf(st.you, ROW[id])).guardMaster;
    act(st, { kind: 'play', index: 0 });
    round(st);
    assert.equal(shownEntry(healed(st)[0], unit).amount, said, `${id} at ×${unit}`);
  }
});
