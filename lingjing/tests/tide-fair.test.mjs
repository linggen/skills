// A 秘境 守关 room's night at the share asked (games/tide-fair.js; rules/mijing.mjs fairAt asks it from mijing.json
// `deals.guan_fair`; Hanli 2026-12-06: 「九重新手赢六成」). Every maker in games/tide.js honours `ask.fair`: a night asked at
// 60% is played and lost by its first-time human clearly more often than one asked at 95% — a fifth maker added
// without it fails here. With no `fair` (兽潮) each maker proves its night its own way: tests/tide-*.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { TIDES } from '../scripts/games/tide.js';
import { aimAt, needOf } from '../scripts/games/tide-fair.js';
import { kitOf } from '../scripts/rules/reveal.mjs';
import { slowTest } from './_slow.mjs';

const content = loadContent();
const creatures = content.creatures.creatures;
const tableOf = game => kitOf(content, game) ?? content.games.games.find(g => g.id === game && Array.isArray(g.levels));
const PLAYS = 24; // fresh first-timers, none of the maker's own panel
const SEEDS = ['f1', 'f2', 'f3']; // a night lands near its share, not on it: three of them a share

test('the search: the hardest step the panel still wins at the share, the panel\'s own plays reused, standing still loses', () => {
  // a panel whose play i wins below the knob step i/10 + 1: the share falls a twentieth a tenth of the knob
  const at = m => ({ m }), wins = (lv, i) => lv.m < 1 + i / 10;
  const hit = aimAt(0.6, { at, wins });
  assert.ok(hit.held && hit.m > 1 && hit.m < 3);
  const won = Array.from({ length: 20 }, (_, i) => wins(hit.level, i)).filter(Boolean).length;
  assert.ok(Math.abs(won - needOf(0.6)) <= 1, `${won} of 20 at ×${hit.m.toFixed(2)}`);
  assert.ok(hit.plays < 60, `${hit.plays} plays`);
  // an idle player who wins below ×2: the night goes past it
  assert.ok(aimAt(0.95, { at, wins, idle: lv => lv.m < 2 }).m >= 2);
  // nothing holds even at the easiest: said so
  assert.equal(aimAt(0.9, { at, wins: () => false }).held, false);
  assert.equal(needOf(0.95), 20);
  assert.equal(needOf(0.6), 13);
});

slowTest('every kit\'s maker turns its night to `ask.fair`: asked 60%, its first-time human loses clearly more than asked 95%', () => {
  for (const [game, maker] of Object.entries(TIDES)) {
    const table = tableOf(game);
    const share = fair => {
      let won = 0;
      for (const seed of SEEDS) {
        // CPU time, not wall time: the maker is synchronous, so this is its own work, and a loaded machine
        // (check.sh beside other suites, load 25–100) no longer fails it (6.0–7.7 s wall for a 1.4–2.6 s night, 2026-12-11).
        const t0 = process.cpuUsage(), night = maker.night(table, { seed: `fair-test|${seed}`, tier: 0.5, boss: false, open: () => true, fair });
        const { user, system } = process.cpuUsage(t0), ms = Math.round((user + system) / 1000);
        assert.ok(night, `${game}: a night at ${fair}`);
        assert.ok(ms < 6000, `${game}: made in ${ms} ms of CPU`);
        for (let i = 0; i < PLAYS; i += 1) if (maker.prove(table, night.deal, `fresh${i}`, creatures)) won += 1;
      }
      return won / (SEEDS.length * PLAYS);
    };
    const easy = share(0.95), hard = share(0.6);
    assert.ok(easy >= 0.75, `${game}: asked 95%, won ${Math.round(easy * 100)}%`);
    assert.ok(hard <= 0.8 && hard >= 0.3, `${game}: asked 60%, won ${Math.round(hard * 100)}%`);
    assert.ok(easy - hard >= 0.15, `${game}: 95% → ${Math.round(easy * 100)}%, 60% → ${Math.round(hard * 100)}%`);
  }
});
