// 斗法: the beasts' skills (design.md § The realm pass, step 9; § 牌的种类 batch one's cards and batch two; the realm
// draft's § 3 — Hanli 2026-12-10: 「卡牌和阵法里都让妖出技能」 · 「越往后, 花样越多, 难度越高」 · 「让妖和技能符合境界」).
// The locks: every skill a beast carries is a word of battle.js and decided there alone; a beast's deck never holds a card
// above the fight's realm; each realm opens at least one new kind of skill. Then each new mechanic, on its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { act, actionOf, begin, EFFECTS, endTurn, foeStep, KEYWORDS, kindsOf, legal, offers, SKILL_KINDS, tokenOf, view } from '../scripts/battle.js';
import { beastAtRealm, cardRealm, fightRealm } from '../scripts/rules/cards.mjs';
import { phaseScale } from '../scripts/state.mjs';
import { careful } from '../scripts/fightline.js';
import { FIGHTS, keyOf, roadState, setupOf } from '../tools/story-fights.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const content = loadContent();
const catalog = Object.fromEntries(content.cards.cards.map(c => [c.id, c]));
const scale = phaseScale(content).map(p => p.id);
const beasts = content.creatures.creatures;
const skilled = beasts.filter(c => c.skills?.length);

/* ── the locks ── */

test('every beast skill card is a row, and every skill it carries is a word of battle.js (EFFECTS, KEYWORDS, 伏, 殒)', () => {
  assert.ok(skilled.length >= 15, 'the beasts of the draft § 3.2 carry their skills');
  for (const b of skilled) for (const id of b.skills) {
    const c = catalog[id];
    assert.ok(c, `${b.id}: no card row ${id}`);
    for (const e of [c.effect, c.fall, c.lay?.effect]) for (const k of Object.keys(e ?? {})) assert.ok(k in EFFECTS, `${id}: ${k} is no verb of EFFECTS`);
    for (const k of c.keywords ?? []) assert.ok(KEYWORDS.includes(k), `${id}: ${k} is no keyword`);
    for (const k of kindsOf(c, catalog)) assert.ok(SKILL_KINDS.includes(k), `${id}: ${k}`);
  }
  for (const b of beasts) for (const k of Object.keys(b.signature?.effect ?? {})) assert.ok(k in EFFECTS, `${b.id}'s 杀招: ${k} is no verb`);
});

test('the realm table names every kind of skill once, each at a phase of the ladder — and nothing else', () => {
  const t = content.cards.skill_realms;
  assert.deepEqual(Object.keys(t).sort(), [...SKILL_KINDS].sort());
  for (const [k, r] of Object.entries(t)) assert.ok(scale.includes(r), `${k}: ${r} is no phase`);
});

test('a new skill is decided in battle.js alone: no other reader of the fight names one (battle-card.js only words it)', () => {
  const NEW = /\b(?:effect|e|fall|lay)\??\.(?:holdAll|blight|cleanse|strip|discover|shield)\b|\b(?:c|card|m)\??\.fall\b|['"]rush['"]/;
  const dirs = ['../scripts', '../scripts/rules'];
  const hits = [];
  for (const d of dirs) for (const f of fs.readdirSync(path.join(here, d))) {
    if (!/\.(m?js)$/.test(f) || ['battle.js', 'battle-card.js'].includes(f)) continue;
    if (NEW.test(fs.readFileSync(path.join(here, d, f), 'utf8'))) hits.push(`${d}/${f}`);
  }
  // The 游戏厅's 斗法 hosts the same fight on the page (the other games keep their own words: sadoushou's boss 'rush').
  if (NEW.test(fs.readFileSync(path.join(here, '../scripts/games/kapai.js'), 'utf8'))) hits.push('../scripts/games/kapai.js');
  assert.deepEqual(hits, [], 'a second place decides a beast skill: read it through battle.js (kindsOf, resolve)');
});

test('a beast\'s deck never holds a card above the fight\'s realm, nor its 杀招 a verb above it — at every phase', () => {
  const kindRank = k => scale.indexOf(content.cards.skill_realms[k]);
  for (const b of beasts.filter(x => x.deck?.length)) {
    for (let r = 0; r < scale.length; r += 1) {
      const at = beastAtRealm(content, b, r);
      assert.equal(at.deck.length, b.deck.length, `${b.id}: the deck keeps its size`);
      for (const id of at.deck) assert.ok(cardRealm(content, catalog[id]) <= r, `${b.id} at ${scale[r]} holds ${id} (${scale[cardRealm(content, catalog[id])]})`);
      for (const k of Object.keys(at.signature?.effect ?? {})) assert.ok(kindRank(k) <= r, `${b.id}'s 杀招 at ${scale[r]} lets go ${k}`);
    }
  }
  // …and as the road deals every fight of 卷一 (fightSetup reads the one function).
  // At its first meeting, and met again at 基·小 (h10: the even fight's ten, beastTen, deals from the same deck).
  for (const f0 of FIGHTS) for (const f of [f0, { ...f0, at: 'h10' }]) {
    const r = fightRealm(content, roadState(f)), s = setupOf(f);
    for (const id of s.foe.deck) assert.ok(cardRealm(content, catalog[id]) <= r, `${keyOf(f)} at ${scale[r]} holds ${id}`);
  }
});

test('each realm opens at least one new kind of skill, carried by some beast — and the same beast does more later', () => {
  const opened = new Map();
  for (const b of beasts) for (const id of [...(b.skills ?? [])]) for (const k of kindsOf(catalog[id], catalog)) {
    const r = content.cards.skill_realms[k];
    if (!opened.has(r)) opened.set(r, new Set());
    opened.get(r).add(k);
  }
  for (const r of ['qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao']) assert.ok(opened.get(r)?.size, `${r}: no beast carries a skill that opens there`);
  // 狰 at 气·小 only leaps; met again at 气·大 it brings 一角 (突袭) — the draft's own example.
  const zheng = beasts.find(b => b.id === 'zheng');
  assert.ok(!beastAtRealm(content, zheng, scale.indexOf('qi-xiao')).deck.includes('yijiao'));
  assert.ok(beastAtRealm(content, zheng, scale.indexOf('qi-da')).deck.includes('yijiao'));
});

test('a skill card in a beast\'s deck takes the place of a repeated card nearest its cost; the rest stand', () => {
  const qique = beasts.find(b => b.id === 'qique');
  const at = beastAtRealm(content, qique, scale.indexOf('qi-da'));
  const out = [...qique.deck], into = [...at.deck];
  for (const id of into) { const i = out.indexOf(id); if (i >= 0) out.splice(i, 1); }
  assert.deepEqual(into.filter(id => qique.skills.includes(id)).sort(), [...qique.skills].sort());
  assert.equal(out.length, qique.skills.length, 'one card out for each come in');
  for (const id of out) assert.ok(qique.deck.filter(x => x === id).length > 1, `${id} was repeated`);
});

/* ── the mechanics ── */

const cards = {
  body: { id: 'body', kind: 'minion', cost: 0, atk: 1, hp: 6 },
  big: { id: 'big', kind: 'minion', cost: 0, atk: 3, hp: 3, keywords: ['taunt'] },
  rush: { id: 'rush', kind: 'minion', cost: 0, atk: 3, hp: 1, keywords: ['rush'] },
  pack: { id: 'pack', kind: 'minion', cost: 0, atk: 1, hp: 1, fall: { summon: { id: 'pup', n: 2 } } },
  pup: { id: 'pup', kind: 'minion', cost: 0, atk: 1, hp: 1, _token: true },
  harvest: { id: 'harvest', kind: 'minion', cost: 0, atk: 1, hp: 1, fall: { heal: 4 } },
  plague: { id: 'plague', kind: 'minion', cost: 0, atk: 1, hp: 1, fall: { blight: 1 } },
  sweep: { id: 'sweep', kind: 'spell', cost: 0, effect: { sweep: 5 } },
  swallow: { id: 'swallow', kind: 'spell', cost: 0, effect: { swallow: 5 } },
  strip: { id: 'strip', kind: 'spell', cost: 0, effect: { strip: 1 } },
  glow: { id: 'glow', kind: 'spell', cost: 0, effect: { shield: 1 } },
  flood: { id: 'flood', kind: 'spell', cost: 0, effect: { holdAll: 1 } },
  snake: { id: 'snake', kind: 'spell', cost: 0, effect: { heal: 1, cleanse: 1 } },
  blight: { id: 'blight', kind: 'spell', cost: 0, effect: { blight: 2 } },
  rat: { id: 'rat', kind: 'minion', cost: 0, atk: 1, hp: 2, keywords: ['battlecry'], effect: { poison: 1 } },
  grass: { id: 'grass', kind: 'spell', cost: 0, lay: { when: 'enters', effect: { poison: 2 } } },
  cry: { id: 'cry', kind: 'spell', cost: 0, lay: { when: 'enters', effect: { hold: 1 } } },
  fireproof: { id: 'fireproof', kind: 'spell', cost: 0, lay: { when: 'casts', element: 'fire', spend: true, effect: {} } },
  fire: { id: 'fire', kind: 'spell', cost: 0, element: 'fire', effect: { damage: 3 } },
  water: { id: 'water', kind: 'spell', cost: 0, element: 'water', effect: { damage: 3 } },
  ape: { id: 'ape', kind: 'spell', cost: 0, effect: { discover: 'foe' } },
  dear: { id: 'dear', kind: 'spell', cost: 5, effect: { damage: 6 } },
  cheap: { id: 'cheap', kind: 'spell', cost: 1, effect: { damage: 1 } },
  mid: { id: 'mid', kind: 'spell', cost: 3, effect: { damage: 3 } },
};
const setup = (you = [], foe = []) => ({ mode: 'pvp', seed: 'beasts', you: { tier: 'qi', deck: you, fatigue: false }, foe: { tier: 'qi', deck: foe, fatigue: false } });
const opened = (you, foe) => begin(setup(you, foe), cards);
function play(st, who, id, target) { st[who].hand = [id]; st[who].mana = 10; const r = act(st, { kind: 'play', index: 0, target }, who); assert.equal(r.ok, true, `${id}: ${r.why}`); }
const end = (st, who) => assert.equal(act(st, { kind: 'end' }, who).ok, true);
const enemy = i => ({ kind: 'minion', index: i });
const mine = i => ({ kind: 'minion', index: i, side: 'mine' });

test('突袭: a body strikes a body the turn it comes — never the lead; the beast uses it', () => {
  const st = opened();
  end(st, 'you'); play(st, 'foe', 'body'); end(st, 'foe');
  play(st, 'you', 'rush');
  assert.equal(legal(st, { kind: 'attack', index: 0 }), 'just-arrived', 'not the lead');
  assert.equal(view(st).you.board[0].ready, true, 'the page lights it');
  assert.ok(offers(st).some(o => o.ok && o.action.kind === 'attack' && o.action.target?.kind === 'minion'));
  assert.equal(act(st, { kind: 'attack', index: 0, target: enemy(0) }).ok, true);
  assert.equal(st.foe.board[0].hp, 3);
  // The beast: a 突袭 body come in goes at a body of his.
  const s2 = opened();
  play(s2, 'you', 'body'); end(s2, 'you'); play(s2, 'foe', 'rush');
  s2.foe.intent = null;
  let did = foeStep(s2);
  for (let g = 0; g < 6 && did.kind !== 'attack' && did.kind !== 'end'; g += 1) did = foeStep(s2);
  assert.equal(did.kind, 'attack'); assert.equal(did.target?.kind, 'minion');
  assert.equal(s2.you.board[0].hp, 3);
});

test('殒: a body that falls leaves its card\'s word for its own side — the side on turn first; swallowed, it leaves nothing', () => {
  const st = opened();
  end(st, 'you'); play(st, 'foe', 'pack'); play(st, 'foe', 'harvest'); st.foe.hp -= 6; end(st, 'foe');
  play(st, 'you', 'sweep');
  assert.deepEqual(st.foe.board.map(m => m.id), ['pup', 'pup'], 'the pack calls two');
  assert.equal(st.foe.hp, st.foe.hpMax - 2, 'the harvest heals its lead');
  assert.deepEqual(st.log.filter(e => e.act === 'fell').map(e => e.id), ['pack', 'harvest']);
  // the side whose turn it is lets go first
  const s2 = opened();
  play(s2, 'you', 'plague'); end(s2, 'you'); play(s2, 'foe', 'plague'); play(s2, 'foe', 'body'); end(s2, 'foe');
  assert.equal(act(s2, { kind: 'attack', index: 0, target: enemy(0) }).ok, true);
  const fell = s2.log.filter(e => e.act === 'fell').map(e => e.who);
  assert.deepEqual(fell, ['you', 'foe']);
  // swallowed: no fall
  const s3 = opened();
  play(s3, 'you', 'pack'); end(s3, 'you'); play(s3, 'foe', 'swallow', enemy(0));
  assert.equal(s3.you.board.length, 0); assert.ok(!s3.log.some(e => e.act === 'fell'));
});

test('破法: a body stands at its card\'s own numbers carrying nothing, its wounds kept; with no aim the oldest 伏符 is gone', () => {
  const st = opened();
  play(st, 'you', 'big'); st.you.board[0].atk = 5; st.you.board[0].shield = true; st.you.board[0].poison = 2; st.you.board[0].hp = 2;
  play(st, 'you', 'grass'); play(st, 'you', 'cry');
  end(st, 'you');
  play(st, 'foe', 'strip', enemy(0));
  const m = st.you.board[0];
  assert.deepEqual([m.atk, m.hp, m.taunt, m.shield, m.poison], [3, 2, false, false, 0]);
  play(st, 'foe', 'strip');
  assert.deepEqual(st.you.laid.map(x => x.id), ['cry'], 'the oldest turned up');
  assert.ok(st.log.some(e => e.act === 'unlaid' && e.id === 'grass'));
  st.you.laid = [];
  st.foe.hand = ['strip']; st.foe.mana = 5;
  assert.equal(legal(st, { kind: 'play', index: 0 }, 'foe'), 'aim-one', 'no 符 lying: it must be aimed');
  assert.equal(legal(st, { kind: 'play', index: 0, target: mine(5) }, 'foe'), 'no-target');
});

test('悟: three of the other side\'s own cards; the beast keeps the dearest it can pay for; he picks (pick:n), or end keeps the first', () => {
  const st = opened(['dear', 'cheap', 'mid', 'body', 'cheap'], []);
  end(st, 'you');
  play(st, 'foe', 'ape');
  const e = st.log.find(x => x.act === 'discovered');
  assert.equal(e.options.length, 3); assert.equal(new Set(e.options).size, 3);
  const cost = id => cards[id].cost ?? 0, fitsCap = e.options.filter(id => cost(id) <= st.foe.manaCap);
  assert.equal(e.id, [...fitsCap].sort((a, b) => cost(b) - cost(a))[0]);
  assert.ok(st.foe.hand.includes(e.id));
  // the same seed shows the same three
  const again = opened(['dear', 'cheap', 'mid', 'body', 'cheap'], []); end(again, 'you'); play(again, 'foe', 'ape');
  assert.deepEqual(again.log.find(x => x.act === 'discovered').options, e.options);
  // his: a choice that holds the turn
  end(st, 'foe');
  const s2 = opened([], ['dear', 'cheap', 'mid']);
  play(s2, 'you', 'ape');
  assert.equal(view(s2).choice.length, 3);
  assert.equal(legal(s2, { kind: 'play', index: 0 }), 'choose-one');
  assert.deepEqual(offers(s2).map(o => o.action.kind), ['pick', 'pick', 'pick', 'end']);
  assert.equal(tokenOf({ kind: 'pick', index: 2 }), 'pick:2'); assert.deepEqual(actionOf('pick:2'), { kind: 'pick', index: 2 });
  const want = view(s2).choice[2];
  assert.equal(act(s2, actionOf('pick:2')).ok, true);
  assert.ok(s2.you.hand.includes(want)); assert.equal(view(s2).choice, undefined);
  // none to show: one drawn instead
  const s3 = opened([], []); end(s3, 'you'); play(s3, 'foe', 'ape');
  assert.ok(!s3.log.some(x => x.act === 'discovered'));
});

test('灵光 · 定 on all · 毒 on all · 解毒 · 入阵 毒 with nobody to aim at', () => {
  const st = opened();
  play(st, 'you', 'body'); play(st, 'you', 'body'); play(st, 'you', 'glow', enemy(1));
  assert.equal(st.you.board[1].shield, true);
  end(st, 'you');
  play(st, 'foe', 'blight'); play(st, 'foe', 'flood');
  assert.ok(st.you.board.every(m => m.poison === 2 && m.chain === 1));
  end(st, 'foe');
  assert.ok(st.you.board.every(m => m.held), 'held this turn');
  play(st, 'you', 'snake');
  assert.ok(st.you.board.every(m => !m.poison), 'cleansed');
  // 鼠足 comes in on an empty rank; with one standing it must be aimed
  const s2 = opened();
  play(s2, 'you', 'rat');
  play(s2, 'you', 'body'); end(s2, 'you');
  s2.foe.hand = ['rat']; s2.foe.mana = 5;
  assert.equal(legal(s2, { kind: 'play', index: 0 }, 'foe'), 'aim-one');
  play(s2, 'foe', 'rat', enemy(0));
  assert.equal(s2.you.board[0].poison, 1);
});

test('伏: 伏草 poisons the next body to come, 婴声 holds it; 御火 spends the next fire 功法 for nothing, not a water one', () => {
  const st = opened();
  play(st, 'you', 'grass'); end(st, 'you'); play(st, 'foe', 'body');
  assert.equal(st.foe.board[0].poison, 2);
  end(st, 'foe'); play(st, 'you', 'cry'); end(st, 'you'); play(st, 'foe', 'body');
  assert.equal(st.foe.board[1].chain, 1);
  end(st, 'foe'); play(st, 'you', 'fireproof'); end(st, 'you');
  const hp = st.you.hp;
  play(st, 'foe', 'water'); assert.ok(st.you.hp < hp, 'water goes in'); assert.equal(st.you.laid.length, 1);
  const hp2 = st.you.hp;
  play(st, 'foe', 'fire'); assert.equal(st.you.hp, hp2, 'fire lands on nothing'); assert.equal(st.you.laid.length, 0);
  assert.ok(st.log.some(e => e.act === 'spent' && e.id === 'fire'));
});

test('杀招 verbs that take a body land on one (蝮蛇 · 苍鹰 · 猲狙); 獙獙\'s 旱 parches two of its turns', () => {
  const sig = effect => ({ ...setup(), mode: 'pve', foe: { tier: 'qi', deck: [], fatigue: false, signature: { id: 's', name: 's', effect } } });
  const st = begin(sig({ damage: 2, poison: 2, hold: 1 }), cards);
  play(st, 'you', 'body'); play(st, 'you', 'big'); st.you.board[1].taunt = false;
  st.foe.charge = { phase: 'ready' }; endTurn(st);
  assert.equal(st.you.board[1].poison, 2, 'the hardest hitter'); assert.equal(st.you.board[1].chain, 1);
  const s2 = begin(sig({ damage: 1, drought: 1 }), cards);
  play(s2, 'you', 'body'); s2.foe.charge = { phase: 'ready' }; endTurn(s2);
  assert.equal(s2.foe.parching.left, 2);
  const hp = s2.you.board[0].hp;
  endTurn(s2); assert.equal(s2.you.board[0].hp, hp - 1);
  endTurn(s2); endTurn(s2); assert.equal(s2.you.board[0].hp, hp - 2); assert.equal(s2.foe.parching, null);
});

test('the careful line plays a fight where the beast brings every new kind, start to end', () => {
  // A 基·小 鬿雀 (灵光 · 毒 · 突袭) and the 猕猴's 学人 · 豺's 殒 dealt in: the line never stalls.
  for (const f of FIGHTS.filter(x => ['qique', 'chai', 'mihou', 'renyu'].includes(x.id))) {
    const s = setupOf({ ...f, at: 'h10' });
    const st = begin({ ...s, seed: 'beasts|1' }, catalog);
    for (let g = 0; g < 400 && st.outcome === 'open'; g += 1) {
      if (st.whose === 'foe') { while (st.whose === 'foe' && st.outcome === 'open') foeStep(st); continue; }
      const o = careful(st);
      assert.equal(act(st, o ? o.action : { kind: 'end' }).ok, true);
    }
    assert.notEqual(st.outcome, 'open', `${keyOf(f)} ends`);
  }
});

// The realm pass, stage two (2026-12-11; Hanli 2026-12-10: 「小游戏提高一点花样, 和可玩性」): the beasts that carried no skill
// card get one from the book's own line, of a kind that opens past their first meeting — so no first meeting moves, and a beast
// met again plays unlike the others of its realm. Each does its word on the table, with the cards as written.
const STAGE_TWO = { lang: 'anchu', congcong: 'zixiao', lingling: 'huwen', shanli: 'touji', yuanhu: 'yumu', bibi: 'jiaogen', jingjing: 'mawei' };
test('stage two: seven beasts carry a card of their own, of a kind past their own realm (their first meetings stand)', () => {
  for (const [id, card] of Object.entries(STAGE_TWO)) {
    const b = beasts.find(c => c.id === id), own = scale.indexOf(b.tupu.realm);
    assert.ok(b.skills.includes(card), `${id} carries ${card}`);
    assert.ok(cardRealm(content, catalog[card]) > own, `${card} opens past ${b.tupu.realm}`);
    assert.ok(!beastAtRealm(content, b, own).deck.includes(card), `${id} at its own realm leaves ${card} out`);
    assert.ok(beastAtRealm(content, b, scale.indexOf('foundation-xiao')).deck.includes(card), `${id} met again at 基·小 brings ${card}`);
    assert.deepEqual(catalog[card].from.map(f => f.creature), [id], `${card} is ${id}'s`);
  }
});
test('stage two: each card does its word — 暗处 locks a body, 自詨 strikes at once, 虎文 turns one blow, 偷鸡 takes a small body, 鱼目 · 焦根 · 马尾 leave theirs (draw · 灵力 short · 护体)', () => {
  const real = (you = [], foe = []) => begin(setup(you, foe), catalog);
  const st = real();
  play(st, 'you', 'luying'); end(st, 'you');
  play(st, 'foe', 'anchu', enemy(0));
  assert.equal(st.you.board[0].chain, 1, '暗处: the body it comes on sits out');
  const s2 = real();
  play(s2, 'you', 'luying'); end(s2, 'you'); play(s2, 'foe', 'zixiao');
  assert.equal(s2.foe.board[0].rush, true, '自詨 comes in ready');
  const s3 = real();
  end(s3, 'you'); play(s3, 'foe', 'huwen'); end(s3, 'foe');
  const hp = s3.foe.hp;
  play(s3, 'you', 'huodan', { kind: 'hero' });
  assert.equal(s3.foe.hp, hp, '虎文 turns the first blow at its lead');
  play(s3, 'you', 'huodan', { kind: 'hero' });
  assert.ok(s3.foe.hp < hp, 'and only the first');
  const s4 = real();
  play(s4, 'you', 'xianshi'); play(s4, 'you', 'luying'); end(s4, 'you');
  const small = s4.you.board.findIndex(m => m.atk <= 1);
  play(s4, 'foe', 'touji', enemy(small));
  assert.equal(s4.you.board.length, 1, '偷鸡 takes a body of 攻 ≤ 1');
  const s5 = real([], Array(10).fill('luying'));
  end(s5, 'you'); play(s5, 'foe', 'yumu'); play(s5, 'foe', 'jiaogen'); play(s5, 'foe', 'mawei'); end(s5, 'foe');
  assert.equal(s5.foe.board[0].taunt, true, '鱼目 guards');
  const hand = s5.foe.hand.length, armor = s5.foe.armor ?? 0;
  s5.you.mana = 10; s5.you.hand = ['tingbo', 'tingbo'];
  assert.equal(act(s5, { kind: 'play', index: 0 }).ok, true); assert.equal(act(s5, { kind: 'play', index: 0 }).ok, true);
  assert.deepEqual(s5.log.filter(e => e.act === 'fell').map(e => e.id).sort(), ['jiaogen', 'mawei', 'yumu']);
  assert.equal(s5.foe.hand.length, hand + 2, '鱼目 falls: two drawn');
  assert.equal(s5.foe.armor, armor + 3, '马尾 falls: its lead gains 3 护体');
  assert.equal(s5.you.drain, 1, '焦根 falls: his next turn\'s 灵力 one short');
});
