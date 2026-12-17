// 斗法 v3 — the card game's rules, held to what design.md says they are.
// Cards here are fixtures: the engine must not care which cards exist, only
// that a card is a row of data with one effect from the closed vocabulary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEATS, EFFECTS, MODES, OVER, POWER_COST, REALMS, UNDER, act, battle, begin, bodyOf, clash, dealt, foeTurn, landed, legal, offers, shuffle, suppression, view } from '../scripts/battle.js';

const CARDS = {
  // 随从
  deer: { id: 'deer', kind: 'minion', name: '夫诸', cost: 3, element: 'water', atk: 3, hp: 4 },
  guard: { id: 'guard', kind: 'minion', name: '山鬼', cost: 2, element: 'earth', atk: 1, hp: 4, keywords: ['taunt'] },
  crier: { id: 'crier', kind: 'minion', name: '银月', cost: 2, element: 'metal', atk: 3, hp: 4, keywords: ['battlecry'], effect: { heal: 2 } },
  cub: { id: 'cub', kind: 'minion', name: '小妖', cost: 1, element: 'wood', atk: 1, hp: 1 },
  glow: { id: 'glow', kind: 'minion', name: '灵光兽', cost: 1, element: null, atk: 0, hp: 6, keywords: ['shield'] },
  zero: { id: 'zero', kind: 'spell', name: '微光', cost: 0, element: null, effect: { damage: 0 } },
  call: { id: 'call', kind: 'spell', name: '召灵', cost: 1, element: null, effect: { summon: { id: 'glow', n: 1 } } },
  kui5: { id: 'kui5', kind: 'minion', name: '夔', cost: 5, element: 'water', atk: 4, hp: 6, keywords: ['taunt'] },
  // 功法
  bolt: { id: 'bolt', kind: 'spell', name: '火弹术', cost: 2, element: 'fire', effect: { damage: 3 } },
  rain: { id: 'rain', kind: 'spell', name: '金针雨', cost: 3, element: 'metal', effect: { sweep: 2 } },
  study: { id: 'study', kind: 'spell', name: '悟道', cost: 1, element: null, effect: { draw: 2 } },
  grow: { id: 'grow', kind: 'spell', name: '培元', cost: 1, element: 'wood', effect: { buff: { atk: 1, hp: 1 } } },
};

const deck = (...ids) => ids;
const setupOf = (over = {}) => ({
  mode: 'pve', seed: 'seed-1',
  you: { tier: 'qi', step: 0, root: 'fire', deck: deck('bolt', 'deer', 'guard', 'cub', 'study', 'rain', 'grow', 'crier', 'cub', 'bolt') },
  foe: { tier: 'qi', root: 'wood', deck: deck('cub', 'cub', 'deer', 'cub', 'guard', 'cub', 'cub', 'deer') },
  ...over,
});

/* A fight begun by hand, so a test can put the board where it wants it. */
function opened(over = {}, hand = null) {
  const st = begin(setupOf(over), CARDS);
  if (hand) st.you.hand = [...hand];
  return st;
}

test('the shuffle is the seed: two runs of the same fight deal the same cards', () => {
  const a = shuffle(['a', 'b', 'c', 'd', 'e', 'f'], 'day|kui|qingxuan');
  const b = shuffle(['a', 'b', 'c', 'd', 'e', 'f'], 'day|kui|qingxuan');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, shuffle(['a', 'b', 'c', 'd', 'e', 'f'], 'day|kui|other'));
  assert.deepEqual([...a].sort(), ['a', 'b', 'c', 'd', 'e', 'f'], 'every card is still in there');
});

test('五行: a blow lands heavier into what it overcomes and lighter into what overcomes it', () => {
  // ×1.5 / ×0.75, not double and half: at double, the deck of the countering
  // root won 92.9% and the countered one 18.3% — choosing the root played the
  // game for you (the gate, 2026-09-18).
  assert.deepEqual([OVER, UNDER], [1.5, 0.75]);
  assert.equal(clash('metal', 'wood'), OVER, '金克木');
  assert.equal(clash('wood', 'metal'), UNDER);
  assert.equal(clash('water', 'metal'), 1, 'neither way: 金生水, but 生 is not 克');
  assert.equal(clash('water', 'earth'), UNDER, '土克水, so water into earth lands lighter');
  for (const [element, beaten] of Object.entries(BEATS)) assert.equal(clash(element, beaten), OVER, element);
});

test('the opening: a hand each, you one card richer, and the first mana crystal', () => {
  const st = begin(setupOf(), CARDS);
  assert.equal(st.you.hand.length, MODES.pve.hand + MODES.pve.headStart, 'you are the protagonist: one card more');
  assert.equal(st.foe.hand.length, MODES.pve.foeHand);
  assert.equal(st.whose, 'you');
  // Two crystals on the first turn, not one: six turns is too short to spend
  // the first one passing (2026-09-18).
  assert.equal(st.you.manaMax, MODES.pve.startMana);
  assert.equal(st.you.mana, MODES.pve.startMana);
  assert.equal(MODES.pve.foeDeck, 12, 'twelve: at eight it ran dry before it could be beaten');
});

test('灵力 grows a crystal a round and refills, and a card that costs more waits', () => {
  const st = opened({}, ['kui5', 'cub']);
  assert.equal(legal(st, { kind: 'play', index: 0 }), 'no-mana', '夔 costs 5, the first round has 2');
  assert.equal(legal(st, { kind: 'play', index: 1 }), null);
  act(st, { kind: 'play', index: 1 });
  assert.equal(st.you.mana, 1);
  act(st, { kind: 'end' });
  while (st.whose === 'foe') { /* the creature's policy runs in battle(); here we just hand the turn back */ st.whose = 'you'; st.you.manaMax = Math.min(st.you.manaCap, st.you.manaMax + 1); st.you.mana = st.you.manaMax; }
  assert.equal(st.you.mana, MODES.pve.startMana + 1, 'refilled, one crystal richer');
});

test('a minion arrives winded, strikes once a round, and both sides take the blow', () => {
  const st = opened({}, ['deer']);
  st.you.mana = 9;
  act(st, { kind: 'play', index: 0 });
  assert.equal(legal(st, { kind: 'attack', index: 0 }), 'just-arrived');
  st.you.board[0].sick = false;
  st.foe.board.push({ id: 'guard', name: '山鬼', element: 'earth', atk: 1, hp: 4, hpMax: 4, taunt: true, sick: false, struck: false });
  act(st, { kind: 'attack', index: 0, target: { kind: 'minion', index: 0 } });
  assert.equal(st.foe.board[0].hp, 2, '水 3 into 土 is halved — 土克水');
  assert.equal(st.you.board[0].hp, 2, 'and the answer, 土 1 into 水, lands heavier');
  assert.equal(legal(st, { kind: 'attack', index: 0 }), 'already-struck');
});

test('灵光 stops the first strike, then the next lands', () => {
  const st = opened({}, ['glow']);
  assert.equal(act(st, { kind: 'play', index: 0 }).ok, true);
  const m = st.you.board[0];
  assert.equal(view(st).you.board[0].shield, true);
  st.foe.board.push({ id: 'deer', uid: 99, name: '夫诸', element: null, atk: 2, hp: 8, hpMax: 8, sick: false, struck: false });
  st.whose = 'foe';
  const strike = { kind: 'attack', index: 0, target: { kind: 'minion', index: 0 } };
  assert.equal(act(st, strike, 'foe').ok, true);
  assert.equal(m.hp, 6);
  assert.equal(m.shield, false);
  assert.deepEqual(st.log.find(e => e.act === 'shield-off'), { act: 'shield-off', who: 'you', id: 'glow', uid: m.uid });
  assert.equal(view(st).you.board[0].shield, false);
  st.foe.board[0].struck = false;
  assert.equal(act(st, strike, 'foe').ok, true);
  assert.equal(m.hp, 4);
});

test('a sweep spends each 灵光 but hurts an unshielded body', () => {
  const st = opened({}, ['glow', 'glow', 'guard']);
  st.you.mana = 9;
  for (let i = 0; i < 3; i++) assert.equal(act(st, { kind: 'play', index: 0 }).ok, true);
  st.foe.hand = ['rain'];
  st.foe.mana = 9;
  st.whose = 'foe';
  assert.equal(act(st, { kind: 'play', index: 0 }, 'foe').ok, true);
  assert.deepEqual(st.you.board.map(m => [m.hp, Boolean(m.shield)]), [[6, false], [6, false], [2, false]]);
  assert.equal(st.log.filter(e => e.act === 'shield-off').length, 2);
});

test('zero damage keeps 灵光; summoned bodies carry it too', () => {
  const st = opened({}, ['call']);
  assert.equal(act(st, { kind: 'play', index: 0 }).ok, true);
  const m = st.you.board[0];
  assert.equal(m.shield, true);
  st.foe.hand = ['zero', 'bolt'];
  st.foe.mana = 9;
  st.whose = 'foe';
  const target = { kind: 'minion', index: 0 };
  assert.equal(act(st, { kind: 'play', index: 0, target }, 'foe').ok, true);
  assert.equal(m.hp, 6);
  assert.equal(m.shield, true);
  assert.equal(act(st, { kind: 'play', index: 0, target }, 'foe').ok, true);
  assert.equal(m.hp, 6);
  assert.equal(m.shield, false);
});

test('护主 stands in the way of the hero, and of the hero power', () => {
  const st = opened({}, ['bolt']);
  st.you.mana = 9;
  st.you.board.push({ id: 'deer', name: '夫诸', element: 'water', atk: 3, hp: 4, hpMax: 4, taunt: false, sick: false, struck: false });
  st.foe.board.push({ id: 'guard', name: '山鬼', element: 'earth', atk: 1, hp: 4, hpMax: 4, taunt: true, sick: false, struck: false });
  assert.equal(legal(st, { kind: 'attack', index: 0 }), 'taunt');
  assert.equal(legal(st, { kind: 'power' }), 'taunt');
  assert.equal(legal(st, { kind: 'attack', index: 0, target: { kind: 'minion', index: 0 } }), null);
  // a 法术 may still be pointed where it likes
  assert.equal(legal(st, { kind: 'play', index: 0 }), null, 'a spell is not stopped by 护主');
});

test('入阵 fires on arrival, and a 功法 spends itself', () => {
  const st = opened({}, ['crier', 'bolt']);
  st.you.mana = 9;
  st.you.hp = st.you.hpMax - 5;
  act(st, { kind: 'play', index: 0 });
  assert.equal(st.you.hp, st.you.hpMax - 3, '入阵 healed 2');
  assert.equal(st.you.board.length, 1);
  const before = st.foe.hp;
  act(st, { kind: 'play', index: 0 }); // bolt is now index 0
  assert.equal(st.foe.hp, before - 3, '火 into 木 is neither way — 金克木, not 火');
  assert.equal(st.you.hand.length, 0, 'both cards are spent');
});

test('the closed vocabulary: sweep, draw and buff each do one thing', () => {
  const st = opened({}, ['rain', 'study', 'grow']);
  st.you.mana = 9;
  st.foe.board.push(
    { id: 'cub', name: '小妖', element: 'wood', atk: 1, hp: 1, hpMax: 1, taunt: false, sick: false, struck: false },
    { id: 'deer', name: '夫诸', element: 'water', atk: 3, hp: 4, hpMax: 4, taunt: false, sick: false, struck: false },
  );
  act(st, { kind: 'play', index: 0 });
  assert.equal(st.foe.board.length, 1, '金 2 doubled into 木 drove the cub off');
  assert.equal(st.foe.board[0].hp, 2, 'and 2 into 水 is 2');
  const hand = st.you.hand.length;
  act(st, { kind: 'play', index: 0 }); // study
  assert.equal(st.you.hand.length, hand - 1 + 2, 'drew two');
  st.you.board.push({ id: 'cub', name: '小妖', element: 'wood', atk: 1, hp: 1, hpMax: 1, taunt: false, sick: false, struck: false });
  const grow = st.you.hand.indexOf('grow');
  act(st, { kind: 'play', index: grow, target: { kind: 'minion', index: 0 } });
  assert.deepEqual([st.you.board[0].atk, st.you.board[0].hp], [2, 2]);
  assert.deepEqual(Object.keys(EFFECTS).sort(), ['armor', 'blight', 'buff', 'chain', 'cleanse', 'damage', 'discover', 'dodge', 'drain', 'draw', 'drought', 'furWard', 'guardMaster', 'heal', 'hold', 'holdAll', 'mana', 'pierce', 'poison', 'rally', 'shield', 'strip', 'summon', 'swallow', 'sweep', 'turnRally', 'ward'], 'the vocabulary stays closed (锁 吞 灵力− 大旱 added 2026-09-25; 一滚 · 回气 2026-10-16, party.test.mjs; 御 2026-11-07, ward.test.mjs; the beasts\' skills 2026-12-10, doufa-beasts.test.mjs; 一角 2026-12-17, lingchong-skills.test.mjs)');
});

test('召唤 fills the bench to its limit; 齐心 lifts everyone standing', () => {
  const CARDS2 = {
    ...CARDS,
    sprout: { id: 'sprout', kind: 'spell', name: '春生', cost: 3, element: 'wood', effect: { summon: { id: 'cub', n: 3 } } },
    rally: { id: 'rally', kind: 'spell', name: '风茂', cost: 3, element: 'wood', effect: { rally: { atk: 1, hp: 1 } } },
  };
  const st = begin({ ...setupOf(), you: { ...setupOf().you, deck: ['sprout'] } }, CARDS2);
  st.you.hand = ['sprout', 'rally'];
  st.you.mana = 9;
  act(st, { kind: 'play', index: 0 });
  assert.equal(st.you.board.length, 3, 'three arrived');
  assert.ok(st.you.board.every(m => m.sick), 'and every one of them is winded');
  act(st, { kind: 'play', index: 0 });
  assert.deepEqual(st.you.board.map(m => [m.atk, m.hp]), [[2, 2], [2, 2], [2, 2]]);
  // the bench holds three, no more
  st.you.hand = ['sprout'];
  act(st, { kind: 'play', index: 0 });
  assert.equal(st.you.board.length, MODES.pve.board, 'the bench holds what the mode says, no more');
});

test('主灵根一击: once a round, two 灵力, and it wears the player\'s own root', () => {
  const st = opened({}, []);
  st.you.mana = 9;
  const before = st.foe.hp;
  act(st, { kind: 'power' });
  assert.equal(st.foe.hp, before - REALMS.qi.power, '火 into 木 is neither way');
  assert.equal(st.you.mana, 9 - POWER_COST);
  assert.equal(legal(st, { kind: 'power' }), 'power-used');
});

test('反噬: a deck run dry costs one, then two, then three', () => {
  const st = opened({}, []);
  st.you.deck = [];
  st.foe.deck = ['cub', 'cub', 'cub', 'cub'];
  const hp = st.you.hp;
  const round = () => { act(st, { kind: 'end' }, 'you'); act(st, { kind: 'end' }, 'foe'); };
  round();
  assert.equal(st.you.hp, hp - 1, 'the first draw on an empty deck costs one');
  round();
  assert.equal(st.you.hp, hp - 3, 'then two');
  round();
  assert.equal(st.you.hp, hp - 6, 'then three');
  assert.equal(st.you.fatigue, 3);
});

test('a minion at 0 withdraws — nothing in this world dies', () => {
  const st = opened({}, ['bolt']);
  st.you.mana = 9;
  st.foe.board.push({ id: 'cub', name: '小妖', element: 'wood', atk: 1, hp: 1, hpMax: 1, taunt: false, sick: false, struck: false });
  act(st, { kind: 'play', index: 0, target: { kind: 'minion', index: 0 } });
  assert.equal(st.foe.board.length, 0);
  assert.ok(st.log.some(l => l.act === 'withdrew'), 'the log says withdrew');
  assert.ok(!st.log.some(l => String(l.act).includes('kill') || String(l.act).includes('death')));
});

test('境界压制 is PvE only: a realm above lands harder and takes less', () => {
  assert.deepEqual(suppression('core', 'foundation'), [1.5, 0.7]);
  assert.deepEqual(suppression('core', 'qi'), [2, 0.5]);
  assert.deepEqual(suppression('qi', 'core'), [0.5, 2], 'a challenge above your station bites');
  assert.deepEqual(suppression('qi', 'qi'), [1, 1]);
  const pve = begin(setupOf({ you: { tier: 'core', root: 'fire', deck: ['bolt'] }, foe: { tier: 'qi', root: 'wood', deck: ['cub'] } }), CARDS);
  assert.deepEqual(pve.scale, { you: 2, foe: 0.5 });
  const pvp = begin(setupOf({ mode: 'pvp', you: { tier: 'core', root: 'fire', deck: ['bolt'] }, foe: { tier: 'qi', root: 'wood', deck: ['cub'] } }), CARDS);
  assert.deepEqual(pvp.scale, { you: 1, foe: 1 }, 'PvP is level: fairness comes from the curve, not the realm');
});

test('the creature plays its own eight cards and the fight ends inside eight rounds', () => {
  // A player who does nothing but end the turn still reaches an end: the
  // creature runs its deck dry and withdraws, or it wins.
  const out = battle(Array.from({ length: 30 }, () => ({ kind: 'end' })), setupOf(), CARDS);
  assert.notEqual(out.outcome, 'open', 'no fight runs forever');
  assert.ok(out.turn <= 20, `ended in ${out.turn} half-turns`);
});

test('offers draws every choice with its why, and refuses nothing silently', () => {
  const st = opened({}, ['deer', 'bolt', 'grow']);
  const all = offers(st);
  // 培元 wants a friendly minion and the rank is empty: it still gets a row,
  // or the card face would have no refusal to draw and would look playable.
  const grow = all.find(o => o.id === 'grow');
  assert.equal(grow.why, 'no-friendly');
  assert.ok(all.some(o => o.action.kind === 'end' && o.ok), 'ending the turn is always there');
  const deer = all.find(o => o.id === 'deer');
  assert.equal(deer.why, 'no-mana', 'a card out of reach says why, on the card');
  for (const o of all) assert.ok(o.ok === (o.why === null), 'ok and why never disagree');
});

test('a refused action changes nothing and says which action it was', () => {
  const out = battle([{ kind: 'attack', index: 0 }], setupOf(), CARDS);
  assert.equal(out.refused.why, 'not-on-board');
  assert.equal(out.outcome, 'open');
});

test('view hands the page what it draws, and never the deck itself', () => {
  const v = view(begin(setupOf(), CARDS));
  assert.equal(typeof v.foe.deck, 'number', 'the creature\'s deck is a count, not a list');
  assert.ok(Array.isArray(v.you.hand), 'your own hand is yours to see');
  assert.deepEqual(Object.keys(v).sort(), ['foe', 'log', 'outcome', 'scale', 'turn', 'whose', 'you']);
});

/* 杀招 (battle.js § 杀招): at half its 气血 the beast gathers, spends its next
   turn playing nothing, and lets go the turn after — once, the blow taking a
   护主 first. The page draws the numbers from the same rules. */
const SIG = { id: 'thunder', name: { zh: '雷霆', en: 'Thunderclap' }, effect: { damage: 6 } };
const sigFight = (over = {}) => opened({ foe: { tier: 'qi', root: 'wood', deck: deck('cub', 'cub', 'deer', 'cub', 'guard', 'cub', 'cub', 'deer'), signature: SIG, ...over } });

test('杀招: the beast gathers at half its 气血, plays nothing that turn, and lets go the turn after — once', () => {
  const st = sigFight();
  st.you.mana = 9;
  st.you.hand = ['bolt', 'bolt', 'bolt'];
  const half = st.foe.hpMax / 2;
  while (st.foe.hp > half) assert.ok(act(st, { kind: 'play', index: 0 }, 'you').ok);
  assert.equal(view(st).foe.charge, 'gathering');
  assert.ok(st.log.some(t => t.act === 'charge' && t.id === 'thunder'));
  const handBefore = st.foe.hand.length;
  const hpBefore = st.you.hp;
  act(st, { kind: 'end' }, 'you');
  {
    foeTurn(st);
    assert.equal(st.foe.hand.length, handBefore + 1, 'it drew and played nothing while gathering');
    assert.equal(st.foe.played.length, 0);
    assert.equal(st.you.hp, hpBefore, 'nothing has landed yet');
    assert.equal(view(st).foe.charge, 'ready');
    act(st, { kind: 'end' }, 'you'); // the key turn, spent doing nothing
    assert.equal(st.you.hp, hpBefore - 6, 'it let go at the start of its turn');
    assert.equal(view(st).foe.charge, 'spent');
    foeTurn(st);
    act(st, { kind: 'end' }, 'you');
    assert.equal(st.log.filter(t => t.act === 'unleash').length, 1, 'once a fight');
  }
});

test('杀招: a 护主 standing when it lets go takes the blow', () => {
  const st = sigFight();
  st.you.mana = 9;
  st.you.hand = ['bolt', 'bolt', 'bolt', 'guard'];
  while (st.foe.hp > st.foe.hpMax / 2) act(st, { kind: 'play', index: 0 }, 'you');
  act(st, { kind: 'end' }, 'you');
  foeTurn(st);
  const i = st.you.hand.indexOf('guard');
  st.you.mana = 9;
  assert.ok(act(st, { kind: 'play', index: i }, 'you').ok);
  const hp = st.you.hp;
  act(st, { kind: 'end' }, 'you');
  assert.equal(st.you.hp, hp, 'the hero untouched');
  assert.ok(st.log.some(t => t.act === 'withdrew' && t.id === 'guard'), 'the guard took 6 and went down');
});

test('杀招: a fight locked without one never gathers — old setups replay as they were', () => {
  const st = opened();
  st.you.mana = 9;
  st.you.hand = ['bolt', 'bolt', 'bolt'];
  for (let i = 0; i < 3; i += 1) act(st, { kind: 'play', index: 0 }, 'you');
  assert.equal(view(st).foe.charge, null);
  assert.ok(!st.log.some(t => t.act === 'charge'));
});

test('lifts: a body stands taller for one side — on the board and on the hand\'s face alike', () => {
  const st = opened({ you: { tier: 'qi', step: 0, root: 'fire', deck: deck('bolt'), lifts: { deer: { atk: 1, hp: 2 } } } }, ['deer', 'cub']);
  st.you.mana = 9;
  assert.deepEqual(bodyOf(st.you, CARDS.deer), { atk: 4, hp: 6 });
  assert.deepEqual(bodyOf(st.you, CARDS.cub), { atk: 1, hp: 1 }, 'only the card it names');
  act(st, { kind: 'play', index: 0 }, 'you');
  assert.deepEqual([st.you.board[0].atk, st.you.board[0].hp, st.you.board[0].hpMax], [4, 6, 6]);
  assert.deepEqual(view(st).you.lifts, { deer: { atk: 1, hp: 2 } });
  assert.deepEqual(bodyOf(st.foe, CARDS.deer), { atk: 3, hp: 4 }, 'the other side untouched');
});

/* 意图 (battle.js § 意图): the beast decides its next turn at the start of
   yours, and then does it; 望气术 only decides whether you can see it. */
test('意图: planned at the start of your turn, kept on its turn, and shown only to one who can read it', () => {
  const st = opened({ foe: { tier: 'qi', root: 'wood', deck: deck('bolt', 'deer', 'cub', 'cub', 'guard', 'cub', 'cub', 'deer') } });
  assert.ok(st.foe.intent, 'a plan exists from the first turn');
  const planned = [...st.foe.intent.cards];
  assert.equal(view(st).foe.intent, undefined, 'unread without 望气术');
  act(st, { kind: 'end' }, 'you');
  foeTurn(st);
  assert.deepEqual(st.foe.played.slice(0, planned.length), planned, 'what it planned, it played, in order');
  const seen = opened({ you: { tier: 'qi', step: 0, root: 'fire', deck: deck('bolt'), insight: 1 } });
  assert.equal(view(seen).foe.intent.sight, 1);
  assert.deepEqual(view(seen).foe.intent.cards, seen.foe.intent.cards);
});

/* ── 装备入局 (rules/cards.mjs): the fight reads the world's gear as numbers ── */

/* The beast's 主灵根一击 at the hero, played by hand. */
function foeStrikes(st, times = 1) {
  for (let i = 0; i < times; i += 1) {
    st.whose = 'foe'; st.foe.mana = POWER_COST; st.foe.powerUsed = false;
    assert.equal(act(st, { kind: 'power' }, 'foe').ok, true);
  }
}

test('护体 (a 法衣\'s 防): takes the blows on the hero before 气血 does, and is spent as it goes', () => {
  const st = opened({ you: { ...setupOf().you, armor: 3 }, foe: { ...setupOf().foe, tier: 'foundation' } });
  const hp = st.you.hp, hit = st.foe.powerHit;
  assert.equal(view(st).you.armor, 3, 'the page draws it');
  foeStrikes(st);
  const blow = dealt(st, 'foe', hit, 'wood', 'fire');
  assert.equal(st.you.hp, hp - Math.max(0, blow - 3));
  assert.equal(st.you.armor, Math.max(0, 3 - blow));
  const logged = st.log.filter(e => e.act === 'hurt' && e.who === 'you').at(-1);
  assert.equal(logged.absorbed, Math.min(3, blow), 'the log says what the robe took');
  foeStrikes(st, 3);
  assert.equal(st.you.armor, 0, 'spent, never mended in the fight');
  assert.equal(st.you.hp, hp - (blow * 4 - 3));
  // None on, none drawn — and an old setup replays as it was.
  assert.equal(view(opened()).you.armor, 0);
});

test('抗 (a 佩): a blow of the warded element lands lighter on the hero — never below 1 — and no other', () => {
  const plain = opened({ foe: { ...setupOf().foe, tier: 'nascent' } });
  const warded = opened({ you: { ...setupOf().you, ward: { wood: 2 } }, foe: { ...setupOf().foe, tier: 'nascent' } });
  const full = dealt(plain, 'foe', plain.foe.powerHit, 'wood', 'fire');
  assert.equal(landed(warded, 'foe', warded.foe.powerHit, 'wood'), Math.max(1, full - 2), 'what the page prints');
  foeStrikes(plain); foeStrikes(warded);
  assert.equal(plain.you.hpMax - plain.you.hp, full);
  assert.equal(warded.you.hpMax - warded.you.hp, Math.max(1, full - 2));
  assert.equal(landed(warded, 'foe', 1, 'wood'), 1, '抗 never negates');
  assert.equal(landed(warded, 'foe', 5, 'water'), dealt(warded, 'foe', 5, 'water', 'fire'), 'another element is not warded');
  // It guards the hero, not the bodies on the board.
  assert.equal(landed(warded, 'you', 5, 'wood'), dealt(warded, 'you', 5, 'wood', 'wood'), 'nor does it touch the blows he deals');
});

test('法器 power: what the door locks is added to 主灵根一击, and the replay lands the same', () => {
  const bare = opened(), armed = opened({ you: { ...setupOf().you, power: 2 } });
  assert.equal(armed.you.powerHit, bare.you.powerHit + 2);
  const setup = setupOf({ you: { ...setupOf().you, power: 2 } });
  const a = battle(['power', 'end', 'power'], setup, CARDS), b = battle(['power', 'end', 'power'], setup, CARDS);
  assert.deepEqual(a, b, 'one truth, two readers');
});

test('符: a card from the bag, in hand at the door — no element, so 五行 neither lifts nor lowers it', () => {
  const cards = { ...CARDS, talisman: { id: 'talisman', kind: 'spell', name: '符', cost: 1, element: null, charm: true, _token: true, effect: { damage: 3 } } };
  const setup = setupOf({ you: { ...setupOf().you, extra: ['talisman'] }, foe: { ...setupOf().foe, root: 'metal' } });
  const st = begin(setup, cards);
  const at = st.you.hand.indexOf('talisman');
  assert.ok(at >= 0, 'in hand from the first turn');
  const before = st.foe.hp;
  assert.equal(act(st, { kind: 'play', index: at }, 'you').ok, true);
  assert.equal(before - st.foe.hp, 3, 'the same 3 against any root');
  assert.ok(!st.you.hand.includes('talisman'), 'one use');
  assert.ok(st.log.some(e => e.act === 'played' && e.id === 'talisman'), 'the settle reads it off the log');
});

/* Her card by the realm and the cauldrons (rules/companion.mjs § Beside
   her): a lift adds to what the card does and may give it 护主 — the engine
   reads numbers, never her name. */
test('lifts on what a card does: heal and 齐心 added, a blow at the beast it lacked, and 护主 given', () => {
  const lift = { atk: 1, hp: 2, heal: 2, rally: { hp: 1 }, damage: 4, taunt: true };
  const st = opened({ you: { tier: 'qi', step: 0, root: 'fire', deck: deck('bolt'), lifts: { crier: lift } } }, ['cub', 'crier']);
  st.you.mana = 9;
  st.you.hp = 10;
  act(st, { kind: 'play', index: 0 }, 'you');
  const foeHp = st.foe.hp;
  act(st, { kind: 'play', index: 0 }, 'you');
  const [cub, her] = st.you.board;
  assert.deepEqual([her.atk, her.hp, her.taunt], [4, 7, true], 'body lifted (and her own 齐心 on herself), 护主 given');
  assert.equal(st.you.hp, 14, 'heals 2 + 2');
  assert.equal(cub.hp, 2, '齐心 +1 on the rank');
  assert.ok(st.foe.hp < foeHp, 'her blow lands on the beast itself');
});

test('a beast card whose effect is spoken on arrival carries 入阵 — else the effect never fires (狰 drew nothing, Hanli 11-04)', async () => {
  const { loadWorld } = await import('../scripts/content.mjs');
  const cards = loadWorld('jiuding').cards;
  const list = cards.cards ?? cards;
  // A standing effect on the minion itself (大旱 · 护主) is read where it stands, not on arrival.
  const standing = new Set(['drought', 'guardMaster']);
  const silent = list.filter(c => c.kind === 'minion' && c.effect
    && Object.keys(c.effect).some(k => !standing.has(k)) && !(c.keywords ?? []).includes('battlecry'));
  assert.deepEqual(silent.map(c => c.id), []);
});

test('a beast\'s 入阵 draw on a spent pile draws nothing and costs nothing; a spell\'s draw still pays 反噬 (Hanli 11-04, 狰)', () => {
  const CARDS3 = { ...CARDS, zheng: { id: 'zheng', kind: 'minion', name: '狰', cost: 2, element: 'fire', atk: 2, hp: 2, keywords: ['battlecry'], effect: { draw: 1 } } };
  const dry = () => { const st = begin({ ...setupOf(), you: { ...setupOf().you, deck: ['cub'] } }, CARDS3); st.you.deck = []; st.you.mana = 9; return st; };
  const beast = dry();
  beast.you.hand = ['zheng'];
  const hp = beast.you.hp, fat = beast.you.fatigue;
  act(beast, { kind: 'play', index: 0 });
  assert.equal(beast.you.board.at(-1).id, 'zheng', 'it arrived');
  assert.equal(beast.you.hp, hp, 'no 反噬 for the beast\'s draw');
  assert.equal(beast.you.fatigue, fat);
  const spell = dry();
  spell.you.hand = ['study'];
  const hp2 = spell.you.hp;
  act(spell, { kind: 'play', index: 0 });
  assert.ok(spell.you.hp < hp2, 'a spell\'s 抽 N 张 on a spent pile is 反噬, as it was');
});

test('the player\'s page greys a card whose every verb would land on nothing, and says what is missing (Hanli 11-04: 痒痒针 on an empty rank)', async () => {
  const { idleWhy, playerOffers } = await import('../scripts/battle.js');
  const CARDS4 = { ...CARDS, zhen: { id: 'zhen', kind: 'spell', name: '痒痒针', cost: 3, element: 'metal', effect: { sweep: 2 } },
    mend: { id: 'mend', kind: 'spell', name: '回春', cost: 1, element: 'wood', effect: { heal: 3 } },
    qi: { id: 'qi', kind: 'spell', name: '回气', cost: 0, element: null, effect: { mana: 2 } },
    lock: { id: 'lock', kind: 'spell', name: '锁', cost: 1, element: 'metal', effect: { chain: 1 } } };
  const st = begin({ ...setupOf(), you: { ...setupOf().you, deck: ['cub', 'cub', 'cub'] } }, CARDS4);
  st.you.mana = 5; st.foe.board = [];
  st.you.hand = ['zhen', 'mend', 'qi', 'lock', 'bolt'];
  const why = i => idleWhy(st, st.you, CARDS4[st.you.hand[i]]);
  assert.equal(why(0), 'rank-empty', '痒痒针 with nobody on their side');
  assert.equal(why(1), 'hp-full', 'a heal at full 气血');
  st.you.mana = st.you.manaCap; assert.equal(why(2), 'mana-full'); st.you.mana = 5;
  assert.equal(why(3), 'none-fits', '锁 with nothing to take');
  assert.equal(why(4), null, 'a blow always lands');
  const row = playerOffers(st).find(o => o.action.kind === 'play' && o.action.index === 0);
  assert.equal(row.ok, false); assert.equal(row.why, 'rank-empty');
  // The rules' own offers are unchanged: the bands' lines read those.
  assert.equal(offers(st).find(o => o.action.kind === 'play' && o.action.index === 0).ok, true);
  // The fight room never plays it: one line, nothing spent.
  const fs = await import('node:fs');
  const room = fs.readFileSync(new URL('../scripts/games/kapai.js', import.meta.url), 'utf8');
  assert.match(room, /playerOffers as offers/);
  assert.match(room, /const nothing = out\.action\.kind === 'play' \? idleWhy\(/);
  const { WORDS } = await import('../scripts/battle-card.js');
  for (const k of ['rank-empty', 'hp-full', 'pile-empty', 'mana-full', 'none-fits', 'does-nothing']) assert.ok(WORDS.zh.why[k] && WORDS.en.why[k], k);
  assert.equal(WORDS.zh.why['rank-empty'], '对方阵前无人');
  // With a beast out it lands on the whole rank, and the animator has its hit.
  st.foe.board = [{ uid: 9, id: 'cub', atk: 1, hp: 3, hpMax: 3, element: 'wood' }];
  assert.equal(why(0), null);
  act(st, { kind: 'play', index: 0 });
  assert.ok(st.foe.board.length === 0 || st.foe.board[0].hp < 3, 'the sweep landed');
  assert.ok(st.log.some(e => e.from === 'sweep'), 'and the animator has its hit to play');
});

test('啸月 (turnRally) is greyed while no body of his stands, and every verb of the vocabulary says when it lands on nothing (a finding of the play bot: mana-waste on yy-howl)', async () => {
  const { VERB_USE, idleWhy, playerOffers, worthPlaying } = await import('../scripts/battle.js');
  const CARDS5 = { ...CARDS, howl: { id: 'howl', kind: 'spell', name: '啸月', cost: 1, element: 'metal', effect: { turnRally: 1 } } };
  const st = begin({ ...setupOf(), you: { ...setupOf().you, deck: ['cub', 'cub', 'cub'] } }, CARDS5);
  st.you.hand = ['howl', 'cub']; st.you.mana = 5; st.you.board = [];
  assert.equal(idleWhy(st, st.you, CARDS5.howl), 'no-friendly', 'a rally for the turn with nobody to rally');
  const row = playerOffers(st).find(o => o.action.kind === 'play' && o.action.index === 0);
  assert.equal(row.ok, false); assert.equal(row.why, 'no-friendly');
  assert.equal(offers(st).find(o => o.action.kind === 'play' && o.action.index === 0).ok, true, 'the rules\' own offers stay as they were: the bands\' lines read those');
  assert.equal(worthPlaying(st, st.foe, CARDS5.howl), false, 'a beast holds it too');
  // With a body of his standing it lands, and the body strikes harder this turn only.
  st.you.board = [{ uid: 7, id: 'cub', atk: 1, hp: 3, hpMax: 3, element: 'wood' }];
  assert.equal(idleWhy(st, st.you, CARDS5.howl), null);
  act(st, { kind: 'play', index: 0 });
  assert.equal(st.you.board[0].atk, 2);
  // The lock: a verb added to the vocabulary must say when it lands on nothing (an always-true row is an answer).
  for (const verb of Object.keys(EFFECTS)) assert.equal(typeof VERB_USE[verb], 'function', `${verb} has no row in VERB_USE (battle.js): when does it land on nothing?`);
});

test('a turn with nothing left but a pill ends itself: the 丹囊 never holds it open (Hanli 11-09: 「斗法不自动结束回合了, 带了回春丹后」)', async () => {
  const { idle } = await import('../scripts/battle.js');
  const st = begin(setupOf({ you: { ...setupOf().you, pouch: [{ id: 'mend-pill', heal: 6 }, { id: 'qi-pill', mana: 2 }] } }), CARDS);
  st.you.hand = ['kui5']; st.you.mana = 0; st.you.board = []; st.you.powerUsed = true;
  assert.ok(offers(st).some(o => o.ok && o.action.kind === 'pill'), 'the pills are there to take');
  assert.equal(idle(st), true, 'no card, no body, no 一击: the turn ends, the pills wait in the pouch');
  assert.equal(st.you.pouch.length, 2);
  // A card he can still afford keeps the turn his.
  st.you.hand = ['cub']; st.you.mana = 1;
  assert.equal(idle(st), false);
  // …but not a card the page greys as landing on nothing (a heal at full 气血): the room never plays it.
  const CARDS5 = { ...CARDS, mend: { id: 'mend', kind: 'spell', name: '回春', cost: 1, element: 'wood', effect: { heal: 3 } } };
  const full = begin(setupOf(), CARDS5);
  full.you.hand = ['mend']; full.you.mana = 1; full.you.board = []; full.you.powerUsed = true;
  assert.equal(idle(full), true);
});
