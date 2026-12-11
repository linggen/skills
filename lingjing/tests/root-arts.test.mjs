// 灵根术 (design.md § 牌的种类, batch one; Hanli 2026-11-12 「好, 卡牌按你说的做」): once a turn, for the same 2 灵力, a lead strikes
// (主灵根一击) or casts its main root's 术 — 火 燎 · 木 回春 · 土 垒 · 金 淬锋 · 水 冰封. One table (battle.js ROOT_ARTS), one
// sheet (him and a beast's lead alike), given at the door (rules/cards.mjs fightSetup). This holds it there:
//   · the table: five roots, each a verb of the vocabulary, each verb weighed by the beast's choice (ART_FIRST), its number
//     growing by realm as the strike's does;
//   · no second copy of the table anywhere in scripts/ or tools/;
//   · the door: both leads have theirs once he has a root, neither before; a fight kept open keeps the one it began with;
//   · a beast casts its 术 when it does more than the strike, never into nothing, and 望气 reads it in the plan;
//   · the lines weigh it: careful counts 护体 and a body held.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { act, ART_FIRST, artFirst, begin, EFFECTS, foeStep, offers, playerOffers, REALMS, ROOT_ARTS, rootArt, view } from '../scripts/battle.js';
import { careful } from '../scripts/fightline.js';
import { content, FIGHTS, setupOf } from '../tools/story-fights.mjs';

const ROOTS = ['fire', 'wood', 'earth', 'metal', 'water'];
const cards = {
  body: { id: 'body', name: 'body', kind: 'minion', cost: 0, atk: 2, hp: 5 },
  big: { id: 'big', name: 'big', kind: 'minion', cost: 0, atk: 3, hp: 6 },
  spell: { id: 'spell', name: 'spell', kind: 'spell', cost: 0, effect: { damage: 2 } },
};
const opened = (you, foe = {}) => begin({ mode: 'pvp', seed: 'art', you: { tier: 'qi', deck: [], fatigue: false, ...you }, foe: { tier: 'qi', deck: [], fatigue: false, ...foe } }, cards);
const put = (st, who, id) => { st[who].hand = [id]; st[who].mana = 10; const w = st.whose; st.whose = who; assert.equal(act(st, { kind: 'play', index: 0 }, who).ok, true); st.whose = w; };

test('the table: five roots, each a verb of the vocabulary that the beast weighs; the number grows as the strike does', () => {
  assert.deepEqual(Object.keys(ROOT_ARTS).sort(), [...ROOTS].sort());
  for (const root of ROOTS) {
    const a = ROOT_ARTS[root];
    assert.ok(EFFECTS[a.verb], `${root}'s 术 is not a verb of EFFECTS`);
    assert.ok(ART_FIRST[a.verb], `${root}'s 术 (${a.verb}) has no ART_FIRST row: a beast could not weigh it`);
    for (const tier of Object.keys(REALMS)) {
      const art = rootArt(root, tier);
      assert.equal(art.root, root);
      assert.equal(art.effect.element, undefined, `${root}'s 术 lands its face: no 相克 on it`);
      assert.equal(art.id, a.id);
      const n = { sweep: e => e.sweep, heal: e => e.heal, armor: e => e.armor, buff: e => e.buff.atk, hold: e => e.damage ?? 0 }[a.verb](art.effect);
      assert.equal(n, a.base + REALMS[tier].power - REALMS.qi.power, `${root} at ${tier}`);
    }
  }
  assert.equal(rootArt(null, 'qi'), null);
  assert.equal(rootArt('wind', 'qi'), null);
});

test('one table: no file in scripts/ or tools/ but battle.js names the five 术 together', () => {
  const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
  const hits = [];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!['node_modules', 'vendor'].includes(e.name)) walk(p); continue; }
      if (!/\.(m?js)$/.test(e.name)) continue;
      const s = fs.readFileSync(p, 'utf8');
      if (s.includes('淬锋') && s.includes('冰封')) hits.push(path.relative(root, p));
    }
  };
  walk(path.join(root, 'scripts'));
  walk(path.join(root, 'tools'));
  assert.deepEqual(hits, ['scripts/battle.js']);
});

test('the door: both leads have their root\'s 术 once he has a root; before the stone neither does', () => {
  const f = FIGHTS.find(x => x.id === 'yezhu' && x.pool === 'mengshan');
  const s = setupOf(f);
  assert.deepEqual(s.you.skill, rootArt('wood', s.you.tier));
  const foeRoot = s.foe.root;
  assert.ok(foeRoot, 'the boar has a root');
  assert.deepEqual(s.foe.skill, rootArt(foeRoot, s.foe.tier));
  for (const r of ROOTS) assert.equal(setupOf(f, { root: r }).you.skill.id, ROOT_ARTS[r].id);
  // 三试 (练气零层, before the root test): no 术 on either side.
  const trial = setupOf(FIGHTS.find(x => x.at === 'h04r'));
  assert.equal(trial.you.skill, undefined);
  assert.equal(trial.foe.skill, undefined);
  assert.ok(content.cards.cards.length > 0);
});

test('his 术 and his strike share the turn; each root\'s 术 lands as written', () => {
  // 燎: every foe body.
  const fire = opened({ skill: rootArt('fire', 'qi') });
  put(fire, 'foe', 'body'); put(fire, 'foe', 'body');
  assert.equal(act(fire, { kind: 'skill' }).ok, true);
  assert.deepEqual(fire.foe.board.map(m => m.hp), [4, 4]);
  assert.equal(act(fire, { kind: 'power' }).why, 'power-used');
  // 回春: the lead, or one of his bodies.
  const wood = opened({ skill: rootArt('wood', 'qi') }); wood.you.hp -= 5;
  assert.equal(act(wood, { kind: 'skill' }).ok, true); assert.equal(wood.you.hp, wood.you.hpMax - 3);
  // 土垒: 护体.
  const earth = opened({ skill: rootArt('earth', 'foundation') });
  assert.equal(act(earth, { kind: 'skill' }).ok, true); assert.equal(earth.you.armor, 3);
  // 淬锋: +1 攻, kept past the turn.
  const metal = opened({ skill: rootArt('metal', 'qi') }); put(metal, 'you', 'body');
  assert.equal(act(metal, { kind: 'skill', target: { kind: 'minion', index: 0, side: 'mine' } }).ok, true);
  act(metal, { kind: 'end' }); act(metal, { kind: 'end' }, 'foe'); assert.equal(metal.you.board[0].atk, 3);
  // 冰封: one foe body skips its next strike (and at 筑基 takes 1).
  const water = opened({ skill: rootArt('water', 'foundation') }); put(water, 'foe', 'big');
  assert.equal(act(water, { kind: 'skill', target: { kind: 'minion', index: 0 } }).ok, true);
  assert.equal(water.foe.board[0].hp, 5);
  act(water, { kind: 'end' });
  assert.equal(water.foe.board[0].held, true);
});

test('a beast casts its 术 when it does more than its strike, never into nothing; 望气 sees it planned', () => {
  // 燎 with two of his bodies standing: it sweeps; with none, it strikes.
  const st = opened({ insight: 1 }, { skill: rootArt('fire', 'qi'), root: 'fire' });
  assert.equal(artFirst(st, st.foe), false);
  put(st, 'you', 'body'); put(st, 'you', 'body');
  assert.equal(artFirst(st, st.foe), true);
  act(st, { kind: 'end' });
  st.foe.intent = null; // the plan was made before his bodies came (§ 意图): weigh the turn afresh
  assert.equal(foeStep(st).kind, 'skill');
  assert.deepEqual(st.you.board.map(m => m.hp), [4, 4]);
  // 回春 at full 气血 is never cast; wounded, it is.
  const w = opened({}, { skill: rootArt('wood', 'qi') });
  assert.equal(artFirst(w, w.foe), false);
  w.foe.hp -= 4; assert.equal(artFirst(w, w.foe), true);
  // The plan carries it and 望气 shows it: wounded, it heals on its turn, and the plan for the next says it will again.
  const p = opened({ insight: 1 }, { skill: rootArt('wood', 'qi') });
  p.foe.hp -= 4; act(p, { kind: 'end' }); p.foe.intent = null; // wounded after the plan was made
  assert.equal(foeStep(p).kind, 'skill');
  assert.equal(p.foe.hp, p.foe.hpMax - 2);
  for (let g = 0; g < 10 && p.whose === 'foe'; g += 1) foeStep(p);
  assert.equal(view(p).foe.intent.skill, true);
});

test('the careful line weighs 护体 and a body held: it casts 土垒 and 冰封 when nothing else is worth more', () => {
  // A 护主 stands in the strike's way: 2 护体 is worth more than a graze on the guard.
  const earth = opened({ skill: rootArt('earth', 'qi') });
  earth.catalog.guard = { id: 'guard', name: 'guard', kind: 'minion', cost: 0, atk: 1, hp: 9, keywords: ['taunt'] };
  put(earth, 'foe', 'guard');
  earth.you.mana = 2;
  assert.equal(careful(earth)?.action.kind, 'skill');
  const water = opened({ skill: rootArt('water', 'qi') }); put(water, 'foe', 'big');
  water.you.mana = 2;
  const o = careful(water);
  assert.equal(o?.action.kind, 'skill');
  assert.ok(offers(water).some(x => x.ok && x.action.kind === 'power'), 'the strike was there too');
});

test('the page greys his 术 where it would land on nothing, as it greys a spell (回春 at full 气血, 燎 on an empty rank)', () => {
  const why = (root, foe = {}) => { const st = opened({ root, skill: rootArt(root, 'qi') }, foe); st.you.mana = 6; return playerOffers(st).filter(o => o.action.kind === 'skill').map(o => (o.ok ? 'ok' : o.why)); };
  assert.deepEqual(why('wood'), ['hp-full']);
  assert.deepEqual(why('fire'), ['rank-empty']);
  assert.deepEqual(why('earth'), ['ok']);
  const hurt = opened({ root: 'wood', skill: rootArt('wood', 'qi') }); hurt.you.mana = 6; hurt.you.hp -= 3;
  assert.ok(playerOffers(hurt).some(o => o.action.kind === 'skill' && o.ok), '回春 goes once he is hurt');
});
