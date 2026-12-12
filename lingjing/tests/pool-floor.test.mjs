// 斗法's realm floor (Hanli 2026-12-11: 「确保玩家筑基中, 不至于抽到练气初的游戏」; fighter-doufa review § 4.5). A pool deals a
// beast only while its own realm (its 图谱 entry, rules/cards.mjs ownRealm) is his phase or one under — decided in one place,
// rules/world.mjs overFloor, asked by poolUp. This holds it:
//   · at 筑基中 no beast of 古四 (练气零层 / 小成 by its own realm) is dealt at any pool, day or night, by the door itself
//     (encounterOf, the one every consumer — errands, the road, match, the page — reads); no 头目 brings one into a 斗法 pool;
//   · at every phase, every beast poolUp gives is at or over his floor;
//   · a pool the floor leaves one beast sits out, as an empty one does (Hanli 11-07 「打完换新的」);
//   · the floor is no ceiling: what a pool dealt under it still comes at the phase below (合窳 at 暗河, 人鱼 by the Si);
//   · tools/remeet.mjs sets a pool beast again only at hands its pools still deal it.
// A seeded break (a deal with no floor) proves the check bites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { encounterOf, overFloor, poolOf, poolUp, POOL_FLOOR } from '../scripts/rules/world.mjs';
import { allPlaces } from '../scripts/rules/world.mjs';
import { ownRealm } from '../scripts/rules/cards.mjs';
import { phaseAt } from '../scripts/state.mjs';
import { content, NOW, stateAt } from '../tools/story-fights.mjs';
import { cellsOf, firstHand, remeetRows } from '../tools/remeet.mjs';

const creature = id => content.creatures.creatures.find(c => c.id === id);
const pooled = () => allPlaces(content).filter(p => p.has?.pool && poolOf(content, p));
// Day and night (balance.json hunt.night): the pools' `when` beasts are each dealt in one of them.
const DAY = new Date('2026-09-29T11:00:00'), NIGHT = new Date('2026-09-29T23:30:00');
// The end of 卷一's road (every `from` 回 open), at a realm.
const at = (tier, step, place) => ({ ...stateAt('h10'), tier, step, place, scene: null, cast: [], spared: {} });

/** Beasts `deal(state, place, now)` gives under his floor, at each phase of 卷一's realms: [problem]. */
export function floorProblems(deal) {
  const out = [];
  for (const [tier, steps] of [['qi', [0, 1, 4, 7]], ['foundation', [0, 3, 6]]]) {
    for (const step of steps) {
      for (const place of pooled()) {
        for (const now of [DAY, NIGHT]) {
          const s = at(tier, step, place.id), P = phaseAt(content, tier, step);
          for (const b of deal(s, place, now)) {
            const own = ownRealm(content, creature(b.creature));
            if (own < P - POOL_FLOOR) out.push(`${place.id} deals ${b.creature} (realm ${own}) at ${tier} ${step} (phase ${P})`);
          }
        }
      }
    }
  }
  return out;
}

test('at every phase of 卷一, every beast a pool gives is at most one phase under him', () => {
  assert.deepEqual(floorProblems((s, place, now) => poolUp(content, s, place, now)), []);
  // Seeded break: a deal with no floor names 古四's beasts at 筑基.
  const raw = (s, place) => poolOf(content, place).beasts;
  assert.ok(floorProblems(raw).some(p => /mengshan deals yezhu .* at foundation 3/.test(p)), 'a floorless deal passes');
});

/** Pools the floor leaves a single beast, at each phase: [problem]. `deal(state, place, now)` is the floored deal; the same
    state at 练气零层 (phase 0: nothing under its floor) is the pool with no floor. */
function lonelyProblems(deal) {
  const out = [];
  for (const [tier, steps] of [['qi', [0, 1, 4, 7]], ['foundation', [0, 3, 6]]]) {
    for (const step of steps) {
      for (const place of pooled()) {
        for (const now of [DAY, NIGHT]) {
          const s = at(tier, step, place.id), kept = deal(s, place, now), all = poolUp(content, { ...s, tier: 'qi', step: 0 }, place, now);
          if (kept.length === 1 && all.length > 1) out.push(`${place.id} deals ${kept[0].creature} alone at ${tier} ${step}`);
        }
      }
    }
  }
  return out;
}

test('a pool the floor leaves one beast sits out: no pool deals the same beast fight after fight', () => {
  assert.deepEqual(lonelyProblems((s, place, now) => poolUp(content, s, place, now)), []);
  // Seeded break: the floor alone, with no sitting out, leaves 后山 by day one beast at 筑基小成.
  const floorOnly = (s, place, now) => poolUp(content, { ...s, tier: 'qi', step: 0 }, place, now).filter(b => overFloor(content, s, b.creature));
  assert.ok(lonelyProblems(floorOnly).some(p => /^houshan deals qique alone at foundation 0$/.test(p)), lonelyProblems(floorOnly).join(' | '));
});

test('at 筑基中 the door deals no beast of 古四, at any pool, day or night, fight after fight', () => {
  const gusi = new Set(content.creatures.creatures.filter(c => ownRealm(content, c) <= 1 && ownRealm(content, c) >= 0).map(c => c.id));
  assert.ok(['yezhu', 'lang', 'xiong', 'longzhi', 'zheng', 'chihu'].every(id => gusi.has(id)), '古四\'s beasts are read as 练气零层 / 小成');
  const dealt = new Set();
  for (const place of pooled()) {
    for (const now of [DAY, NIGHT]) {
      for (let n = 0; n < 24; n += 1) {
        const s = { ...at('foundation', 3, place.id), duels: { [`hunt:${place.id}`]: { day: now.toISOString().slice(0, 10), outcome: 'won', n } } };
        const e = encounterOf(content, s, now);
        if (e?.pool) dealt.add(e.creature.id);
      }
    }
  }
  assert.ok(dealt.size >= 1, 'something is still dealt at 筑基中');
  assert.deepEqual([...dealt].filter(id => gusi.has(id)), [], `dealt at 筑基中: ${[...dealt].join(' ')}`);
});

test('a floor, not a ceiling: a beast over his phase still comes where its pool and the book allow', () => {
  // By the pool's id: the place that has it (后山's is 药园外, 泗北's 泗水).
  const up = (tier, step, pid, now = DAY) => { const place = pooled().find(p => p.has.pool === pid); assert.ok(place, pid); return poolUp(content, at(tier, step, place.id), place, now).map(b => b.creature); };
  assert.ok(up('qi', 1, 'mijing-anhe').includes('heyu'), '合窳 (气·中) at 暗河 for 练气小成');
  assert.ok(up('qi', 4, 'sishui').includes('renyu'), '人鱼 (基·小) by the Si for 练气中成');
  assert.ok(up('qi', 4, 'yaoyuan-wai').includes('dangkang'), '当康 for 练气中成');
  assert.ok(!up('foundation', 0, 'yaoyuan-wai').includes('dangkang'), '当康 (气·中) no longer at 筑基小成');
  assert.equal(overFloor(content, { tier: 'foundation', step: 3 }, 'yezhu'), false);
  assert.equal(overFloor(content, { tier: 'qi', step: 1 }, 'yezhu'), true, '野猪 (气·零) at 练气小成, one phase under');
  assert.equal(overFloor(content, { tier: 'qi', step: 4 }, 'yezhu'), false, '野猪 (气·零) not at 练气中成, two under');
});

test('tools/remeet.mjs sets a pool beast again only at hands its pools still deal it', () => {
  for (const f of remeetRows()) {
    for (const c of cellsOf(firstHand(f.id), f.id)) {
      assert.ok(overFloor(content, stateAt(c.hand), f.id), `${f.id} set at ${c.hand}, under the floor there`);
    }
  }
});
