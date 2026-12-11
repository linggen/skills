// A beast met again past its own realm stands stronger (Hanli 2026-12-10: 「重逢的妖要变强」 · 「越往后, 花样越多, 难度越高」;
// balance.json `remeet`, rules/cards.mjs beastAtRealm · remeetFactor). The locks: it is decided in one place; no first meeting
// moves (every fight of tools/story-fights.mjs FIGHTS deals the same setup with the growth as without it); a story fight and a 试
// never grow; and every pool beast of 卷一 met again at 基·小 (h10, the one later-realm hand the road has) is no walkover — one
// that grows lands inside the re-meeting band below, bare and with two pills; one that does not grow deals as it did. (豺 at h10
// is under the band's floor without growing — 18% bare at these seeds, 28% at 120: met with 阿禾 alone where its first meeting
// had 孙二狗 too. Growth only adds, so the rule leaves it; tools/remeet.mjs reports it.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { content, FIGHTS, keyOf, rateOf, setupOf, TWO_PILLS } from '../tools/story-fights.mjs';
import { ownRealm, remeetFactor } from '../scripts/rules/cards.mjs';
import { phaseScale } from '../scripts/state.mjs';
import { remeetRows } from '../tools/remeet.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const scale = phaseScale(content).map(p => p.id);
const beasts = content.creatures.creatures;
const k = content.balance.remeet;
// The re-meeting band: the pools' (tests/fight-band-pools.test.mjs) — bare 25–68%; with two pills from 35% (the pools' 45%:
// 犰狳 in the 暗河, grown, is won 40% with pills, 2026-12-10).
const BARE = [0.25, 0.68];
const PILLED = [0.35, 0.88];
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

test('every grown beast and every pool beast has its own realm (its 图谱 entry), and grows only by a solved number', () => {
  for (const f of remeetRows()) assert.ok(ownRealm(content, beasts.find(c => c.id === f.id)) >= 0, `${f.id}: no 图谱 realm`);
  assert.equal(ownRealm(content, beasts.find(c => c.id === 'geju')), scale.indexOf('qi-da'), '猲狙 reads 鬿雀\'s entry');
  for (const [id, g] of Object.entries(k.grow ?? {})) {
    assert.ok(beasts.some(c => c.id === id), `${id}: no beast`);
    assert.ok(g > 0 && g < 1, `${id}: grow ${g}`);
  }
});

test('it grows with every phase past its own and `after`, and never for a story fight or a 试', () => {
  const [id] = Object.keys(k.grow);
  assert.ok(id, 'some beast grows');
  const b = beasts.find(c => c.id === id), own = ownRealm(content, b);
  assert.equal(remeetFactor(content, b, own + k.after), 1);
  let was = 1;
  for (let r = own + k.after + 1; r < scale.length; r += 1) {
    const g = remeetFactor(content, b, r);
    assert.ok(g > was, `${id} at ${scale[r]}: ×${g}`);
    was = g;
  }
  assert.equal(remeetFactor(content, { ...b, level: 5 }, scale.length - 1), 1, 'a story fight stands where the story weighed it');
  assert.equal(remeetFactor(content, { ...b, trial: { survive: 4 } }, scale.length - 1), 1, 'a 试 is outlasted, never grown');
});

test('no first meeting moves: every fight of 卷一 deals the same setup with the growth as without it', () => {
  for (const f of FIGHTS) {
    const now = setupOf(f), bare = without(() => setupOf(f));
    assert.deepEqual(now, bare, `${keyOf(f)} (${f.at}) moved`);
  }
});

for (const f of remeetRows()) {
  const grows = Boolean(k.grow?.[f.id]);
  test(`${f.name} met again at 基·小 (h10): ${grows ? 'grown, inside the re-meeting band, bare and with two pills' : 'not grown — deals as before, and no walkover'}`, () => {
    if (!grows) assert.deepEqual(setupOf(f), without(() => setupOf(f)), `${keyOf(f)}: not grown, yet its setup moved`);
    const bare = rateOf(f, SEEDS, 0, 'lookahead');
    assert.ok(bare.win <= BARE[1], `${keyOf(f)} bare wins ${pct(bare.win)} — a walkover (lost ${pct(bare.lost)})`);
    if (!grows) return;
    assert.ok(bare.win >= BARE[0], `${keyOf(f)} bare wins ${pct(bare.win)} — grown into a wall (lost ${pct(bare.lost)}, ran dry ${pct(bare.withdrew)})`);
    const pilled = rateOf(f, SEEDS, 0, 'lookahead', { pills: TWO_PILLS });
    assert.ok(pilled.win >= PILLED[0] && pilled.win <= PILLED[1], `${keyOf(f)} with two pills wins ${pct(pilled.win)}`);
  });
}

// Between: at 气·大 (h09, 古八's hand) a 气·小 beast is one phase past `after` — the line drawn from h10, not solved there. It
// eases the walkovers and never makes a wall.
test('met again at 气·大 (h09): a grown beast is never grown into a wall', () => {
  for (const f0 of remeetRows()) {
    const f = { ...f0, at: 'h09' };
    if (!k.grow?.[f.id] || without(() => setupOf(f)).foe.hp === setupOf(f).foe.hp) continue;
    const bare = rateOf(f, SEEDS, 0, 'lookahead');
    assert.ok(bare.win >= BARE[0], `${keyOf(f)} at h09 bare wins ${pct(bare.win)} — grown into a wall`);
  }
});
