// A beast met again past its own realm stands stronger (Hanli 2026-12-10: 「重逢的妖要变强」 · 「越往后, 花样越多, 难度越高」;
// balance.json `remeet`, rules/cards.mjs beastAtRealm · remeetFactor). The locks: it is decided in one place; no first meeting
// moves (every fight of tools/story-fights.mjs FIGHTS deals the same setup with the growth as without it); a story fight, a 试
// and a deck read without his level never grow; and every pool beast of 卷一 met again at each hand the road has past its own
// realm (tools/remeet.mjs REMEET.hands: h08 练气四层 alone, h11 五层 with 火柴 and two companions, h09 七层, h10 筑基一层) is
// neither a walkover nor a wall there — bare, and with two pills where it grows. (Stage two, 2026-12-11: one slope solved at
// 基·小 and drawn back had left 气·中 · 气·大 won 65–100%; one factor for 气·中's two hands made 四层 a wall and 五层 a
// walkover — so the factor is by his level; 豺 at 基·小 was under the floor because 阿禾 alone was charged a member's growth —
// places/xu.json 豺's `roaming`.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { content, FIGHTS, keyOf, rateOf, setupOf, TWO_PILLS } from '../tools/story-fights.mjs';
import { fightRealm, levelState, ownRealm, remeetFactor } from '../scripts/rules/cards.mjs';
import { phaseScale } from '../scripts/state.mjs';
import { handsOf, levelAt, powerAt, REMEET, remeetRows } from '../tools/remeet.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const scale = phaseScale(content).map(p => p.id);
const beasts = content.creatures.creatures;
const k = content.balance.remeet;
// The re-meeting band: the pools' (tests/fight-band-pools.test.mjs, bare 25–68%, solved to 45%), held here at 40 deals with
// room for their noise; with two pills never under the solve's floor (25%: pills buy nothing against 犰狳: 暗河's row at h11 is 39% bare and pilled at 80 deals).
const BARE = [0.2, 0.72];
const PILLED = [0.25, 0.9];
const SEEDS = 40;
const pct = x => `${(x * 100).toFixed(1)}%`;

/* With the solved growth taken away, for a moment (the content is shared: put back before any await). */
function without(fn) {
  const was = k.grow;
  k.grow = {};
  try { return fn(); } finally { k.grow = was; }
}

test('one place decides it: only rules/cards.mjs reads balance.json remeet', () => {
  const hits = [];
  for (const d of ['../scripts', '../scripts/rules', '../scripts/games']) for (const f of fs.readdirSync(path.join(here, d))) {
    if (!/\.(m?js)$/.test(f) || (d === '../scripts/rules' && f === 'cards.mjs')) continue;
    if (/\bremeet\b/.test(fs.readFileSync(path.join(here, d, f), 'utf8'))) hits.push(`${d}/${f}`);
  }
  assert.deepEqual(hits, [], 'a second reader of the re-meeting growth');
});

const factorAtLevel = (b, L) => { const s = levelState(content, L); return remeetFactor(content, b, fightRealm(content, s), L); };

test('every grown beast and every pool beast has its own realm (its 图谱 entry), and grows only by solved numbers at the road\'s levels', () => {
  for (const f of remeetRows()) assert.ok(ownRealm(content, beasts.find(c => c.id === f.id)) >= 0, `${f.id}: no 图谱 realm`);
  assert.equal(ownRealm(content, beasts.find(c => c.id === 'geju')), scale.indexOf('qi-da'), '猲狙 reads 鬿雀\'s entry');
  const levels = REMEET.hands.map(levelAt);
  for (const [id, by] of Object.entries(k.grow ?? {})) {
    const b = beasts.find(c => c.id === id);
    assert.ok(b, `${id}: no beast`);
    for (const [L, g] of Object.entries(by)) {
      assert.ok(levels.includes(Number(L)), `${id}: grows at level ${L}, no hand the road has`);
      assert.ok(fightRealm(content, levelState(content, Number(L))) > ownRealm(content, b), `${id}: grows at level ${L}, not past its own realm`);
      assert.ok(g >= 1 && g <= REMEET.cap, `${id} at level ${L}: ×${g}`);
    }
  }
});

test('it only grows: never at or under its own realm, never a weaker beast a hand on unless that one made a wall, never for a story fight, a 试 or a read without his level', () => {
  // It stands at his level (rules/cards.mjs foeLevel): what it is worth at a hand is its factor × P of that level.
  for (const [id] of Object.entries(k.grow)) {
    const b = beasts.find(c => c.id === id), own = ownRealm(content, b);
    for (let L = 0; L <= 40; L += 1) if (fightRealm(content, levelState(content, L)) <= own) assert.equal(factorAtLevel(b, L), 1, `${id} at level ${L}, its own realm or under`);
    let was = 0;
    for (const hand of handsOf(id)) {
      const g = factorAtLevel(b, levelAt(hand)), worth = g * powerAt(hand);
      if (worth < was - 0.5) assert.ok(rateOf({ ...remeetRows().find(f => f.id === id), at: hand }, 20, 0, 'lookahead').win >= REMEET.floor - 0.05, `${id} at ${hand}: worth ${worth.toFixed(1)} after ${was.toFixed(1)}, and no wall to give way to`);
      was = worth;
    }
    assert.ok(factorAtLevel(b, 20) >= factorAtLevel(b, 10), `${id}: past 筑基一层 the line is drawn on`);
  }
  const [id] = Object.keys(k.grow);
  assert.ok(id, 'some beast grows');
  const b = beasts.find(c => c.id === id), top = scale.length - 1;
  assert.equal(remeetFactor(content, { ...b, level: 5 }, top, 20), 1, 'a story fight stands where the story weighed it');
  assert.equal(remeetFactor(content, { ...b, trial: { survive: 4 } }, top, 20), 1, 'a 试 is outlasted, never grown');
  assert.equal(remeetFactor(content, b, top, null), 1, 'a deck read without his level does not grow');
});

test('a door weighed for a later realm grows from its first level only, never twice', () => {
  const [id, by] = Object.entries(k.grow).find(([, v]) => Object.keys(v).length >= 3);
  const b = beasts.find(c => c.id === id), [first] = Object.keys(by).map(Number).sort((x, y) => x - y);
  const door = { ...b, levels: [first, first + 1] };
  assert.equal(factorAtLevel(door, first), 1, `${id} at its door's first level`);
  assert.ok(factorAtLevel(door, 10) < factorAtLevel(b, 10), `${id} through a door at level ${first} grows less by 筑基一层 than one met in its own realm`);
});

test('no first meeting moves: every fight of 卷一 deals the same setup with the growth as without it', () => {
  for (const f of FIGHTS) {
    const now = setupOf(f), bare = without(() => setupOf(f));
    assert.deepEqual(now, bare, `${keyOf(f)} (${f.at}) moved`);
  }
});

for (const f of remeetRows()) for (const at of handsOf(f.id)) {
  const grows = factorAtLevel(beasts.find(c => c.id === f.id), levelAt(at)) > 1;
  test(`${f.name} met again at ${at} (level ${levelAt(at)}): ${grows ? 'grown' : 'not grown'} — neither a walkover nor a wall${grows ? ', bare and with two pills' : ''}`, () => {
    const g = { ...f, at };
    if (!grows) assert.deepEqual(setupOf(g), without(() => setupOf(g)), `${keyOf(f)}: not grown, yet its setup moved`);
    const bare = rateOf(g, SEEDS, 0, 'lookahead');
    assert.ok(bare.win <= BARE[1], `${keyOf(f)} at ${at} bare wins ${pct(bare.win)} — a walkover (lost ${pct(bare.lost)})`);
    assert.ok(bare.win >= BARE[0], `${keyOf(f)} at ${at} bare wins ${pct(bare.win)} — a wall (lost ${pct(bare.lost)}, ran dry ${pct(bare.withdrew)})`);
    if (!grows) return;
    const pilled = rateOf(g, SEEDS, 0, 'lookahead', { pills: TWO_PILLS });
    assert.ok(pilled.win >= PILLED[0] && pilled.win <= PILLED[1], `${keyOf(f)} at ${at} with two pills wins ${pct(pilled.win)}`);
  });
}
