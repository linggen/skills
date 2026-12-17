// A roaming beast met again stands by its solved growth (Hanli 2026-12-10: 「重逢的妖要变强」 · 「越往后, 花样越多, 难度越高」;
// balance.json `remeet`, rules/cards.mjs beastAtRealm · remeetFactor). The locks: it is decided in one place; no first meeting
// moves (every fight of tools/story-fights.mjs FIGHTS deals the same setup with the growth as without it); a story fight, a 试,
// a deck read without his level and a 秘境 room without its own table never grow; it is never worth less than at its first
// meeting; and every pool beast of 卷一 met at each hand the road has from its first meeting on (tools/remeet.mjs REMEET.hands:
// h08 练气四层 alone, h11 五层 with 火柴 and 阿禾 · 孙二狗, h09 七层 and h10 筑基一层 with 阿禾) is neither a walkover nor a wall
// there — with the road's party AND alone (stage two, 2026-12-11: a companion's worth hangs on the beast — 熊 at 五层 was won 10%
// alone and 30% with both, 猕猴 at 筑基 88% alone and 35% with 阿禾 — so each cell is solved for its own party).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { content, FIGHTS, keyOf, rateOf, setupOf, TWO_PILLS } from '../tools/story-fights.mjs';
import { ownRealm, partyKey, remeetFactor } from '../scripts/rules/cards.mjs';
import { phaseScale } from '../scripts/state.mjs';
import { cellsOf, firstHand, minOf, powerAt, REMEET, remeetRows } from '../tools/remeet.mjs';
import { slowTest } from './_slow.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const scale = phaseScale(content).map(p => p.id);
const beasts = content.creatures.creatures;
const beast = id => beasts.find(c => c.id === id);
const k = content.balance.remeet;
// The band: the pools' (tests/fight-band-pools.test.mjs, bare 25–68%, solved to 45%), held here at 40 deals with room for their
// noise; with two pills never under the solve's floor (25%: pills buy nothing against 犰狳).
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

test('every pool beast has its own realm, and its growth is only solved cells at the road\'s hands, from its first meeting on', () => {
  for (const f of remeetRows()) assert.ok(ownRealm(content, beast(f.id)) >= 0, `${f.id}: no 图谱 realm`);
  assert.equal(ownRealm(content, beast('geju')), scale.indexOf('qi-da'), '猲狙 reads 鬿雀\'s entry');
  for (const [id, by] of Object.entries(k.grow ?? {})) {
    assert.ok(beast(id), `${id}: no beast`);
    const first = firstHand(id), cells = cellsOf(first, id);
    assert.ok(first, `${id}: grows, yet no pool deals it`);
    for (const [L, row] of Object.entries(by)) for (const [key, g] of Object.entries(row)) {
      const cell = cells.find(c => c.L === Number(L) && c.key === key);
      assert.ok(cell, `${id}: a cell at level ${L} for ${key}, no hand the road has after its first meeting (${first})`);
      if (cell.pinned) assert.equal(g, 1, `${id}: its first meeting (${first}, ${key}) moved`);
      assert.ok(g >= minOf(first, cell.hand) && g <= REMEET.cap, `${id} at level ${L} ${key}: ×${g}, worth less than at its first meeting or over the cap`);
    }
  }
});

test('the party names its cell; a party the row does not name reads its `alone`; under the first row none', () => {
  const [id, by] = Object.entries(k.grow).find(([, v]) => Object.values(v).some(row => Object.keys(row).length > 1));
  const b = beast(id), L = Number(Object.keys(by).find(x => Object.keys(by[x]).length > 1)), row = by[L];
  const named = Object.keys(row).find(x => x !== 'alone');
  assert.equal(remeetFactor(content, b, L, named.split('+')), row[named], `${id} at ${L} with ${named}`);
  assert.equal(remeetFactor(content, b, L, []), row.alone, `${id} at ${L} alone`);
  assert.equal(remeetFactor(content, b, L, ['nobody-here']), row.alone, `${id} at ${L} with a party the row does not name`);
  assert.equal(partyKey([{ id: 'sun' }, { id: 'ahe' }]), 'ahe+sun', 'a party\'s key is its members sorted');
  assert.equal(remeetFactor(content, b, Math.min(...Object.keys(by).map(Number)) - 1, []), 1, `${id} under its first row`);
});

test('it never stands under what it was: a cell under the one before it (carried to its level) only where that one walled', () => {
  for (const [id] of Object.entries(k.grow)) {
    const first = firstHand(id), rows = remeetRows().filter(f => f.id === id), was = {};
    for (const c of cellsOf(first, id)) {
      const g = remeetFactor(content, beast(id), c.L, c.party), worth = g * powerAt(c.hand);
      assert.ok(worth >= powerAt(first) * 0.99, // minOf rounds to the hundredth
         `${id} at ${c.hand} ${c.key}: worth ${worth.toFixed(1)}, under its first meeting's ${powerAt(first).toFixed(1)}`);
      const before = was[c.key];
      if (before && worth < Math.max(before.worth, powerAt(c.hand)) - 0.5) {
        // It gave way: where it would have stood (the one before carried, never under his level), it walls.
        const at = Math.max(1, (before.worth / powerAt(c.hand)));
        const saved = k.grow[id];
        k.grow[id] = { ...saved, [c.L]: { ...saved[c.L], [c.key]: Math.round(at * 100) / 100 } };
        try {
          const w = rows.reduce((t, f) => t + rateOf({ ...f, at: c.hand }, 20, 0, 'lookahead', { party: c.party }).win, 0) / rows.length;
          assert.ok(w < REMEET.floor + 0.1, `${id} at ${c.hand} ${c.key}: stands under the hand before (×${g}), yet ×${at.toFixed(2)} won ${pct(w)} — no wall to give way to`);
        } finally { k.grow[id] = saved; }
      }
      was[c.key] = { worth };
    }
    const alone = remeetFactor(content, beast(id), 10, []);
    if (alone > 1) assert.ok(remeetFactor(content, beast(id), 20, []) >= alone, `${id}: past 筑基一层 the line is drawn on`);
  }
});

test('never for a story fight, a 试, a read without his level, or a 秘境 room without its own table', () => {
  const [id] = Object.keys(k.grow);
  assert.ok(id, 'some beast grows');
  const b = beast(id);
  assert.ok(remeetFactor(content, b, 20, []) !== 1, `${id} grows at level 20`);
  assert.equal(remeetFactor(content, { ...b, level: 5 }, 20, []), 1, 'a story fight stands where the story weighed it');
  assert.equal(remeetFactor(content, { ...b, trial: { survive: 4 } }, 20, []), 1, 'a 试 is outlasted, never grown');
  assert.equal(remeetFactor(content, b, null, []), 1, 'a deck read without his level does not grow');
  assert.equal(remeetFactor(content, { ...b, grow: {} }, 20, []), 1, 'a 秘境 room grows by its own table only (rules/mijing.mjs)');
  assert.equal(remeetFactor(content, { ...b, grow: { 10: { alone: 1.3 } } }, 10, []), 1.3, 'a 秘境 room\'s own table stands over its beast\'s');
});

test('no first meeting moves: every fight of 卷一 deals the same setup with the growth as without it', () => {
  for (const f of FIGHTS) {
    const now = setupOf(f), bare = without(() => setupOf(f));
    assert.deepEqual(now, bare, `${keyOf(f)} (${f.at}) moved`);
  }
});

for (const f of remeetRows()) for (const c of cellsOf(firstHand(f.id), f.id).filter(x => !x.pinned || x.hand !== f.at)) {
  const g = remeetFactor(content, beast(f.id), c.L, c.party), who = c.party.length ? `with ${c.key}` : 'alone';
  slowTest(`${f.name} at ${c.hand} (level ${c.L}) ${who}: ×${g} — neither a walkover nor a wall${g !== 1 ? ', bare and with two pills' : ''}`, () => {
    const at = { ...f, at: c.hand }, opts = { party: c.party };
    if (g === 1) assert.deepEqual(setupOf(at, opts), without(() => setupOf(at, opts)), `${keyOf(f)}: ×1, yet its setup moved`);
    const bare = rateOf(at, SEEDS, 0, 'lookahead', opts);
    assert.ok(bare.win <= BARE[1], `${keyOf(f)} at ${c.hand} ${who} bare wins ${pct(bare.win)} — a walkover (lost ${pct(bare.lost)})`);
    assert.ok(bare.win >= BARE[0], `${keyOf(f)} at ${c.hand} ${who} bare wins ${pct(bare.win)} — a wall (lost ${pct(bare.lost)}, ran dry ${pct(bare.withdrew)})`);
    if (g === 1) return;
    const pilled = rateOf(at, SEEDS, 0, 'lookahead', { ...opts, pills: TWO_PILLS });
    assert.ok(pilled.win >= PILLED[0] && pilled.win <= PILLED[1], `${keyOf(f)} at ${c.hand} ${who} with two pills wins ${pct(pilled.win)}`);
  });
}
