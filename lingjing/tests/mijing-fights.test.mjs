// The 秘境's card fights (realm pass, stage two, 2026-12-11; tools/mijing-fights.mjs): every room of a 重 with a hand
// is won about its kind's share at the 重's opening hand (妖兽 65% · 凶兽 50% · 大妖 40%, a notch harder when a 重 opens on
// the hand of the one before), so each 重 is a step, never a walkover nor a wall; and met again at 基·小 (h10) — with 阿禾 as
// the road has him, and alone where the 重 opened on a hand alone — it is no wall and no walkover: it stands by its own growth
// (mijing.json `grow`, solved per party to its kind's share by tools/mijing-fights.mjs; stage two, 2026-12-11: 四 · 五重,
// weighed at 五层 with 阿禾 and 孙二狗, were walls with 阿禾 alone at 筑基 — 苍鹰 3%, 蠪侄 12%).
import test from 'node:test';
import assert from 'node:assert/strict';
import { aimOf, isTrial, OPEN, rateRoom, roomsOf, targetOf } from '../tools/mijing-fights.mjs';
import { BAND_OVER, roadParty } from '../tools/remeet.mjs';
import { slowTest } from './_slow.mjs';

const SEEDS = 60; // the deals the tool solves on (tools/mijing-fights.mjs SEEDS): a room on a cliff reads as the tool left it
const SLACK = 0.15 + 1e-9; // a room on a cliff (a 气血 that lets it live one blow more) is solved to the side nearer its target
const pct = x => `${Math.round(x * 100)}%`;
const rooms = roomsOf().filter(r => !isTrial(r));
test('every 重 with a hand has its three kinds of room, and no 重 repeats the one before it', () => {
  const tiers = [...new Set(rooms.map(r => r.n))].sort((a, b) => a - b);
  assert.ok(tiers.length >= 6, `${tiers.length} 重 weighed`);
  const shape = n => rooms.filter(r => r.n === n).map(r => `${r.kind}:${r.entry.creature}`).sort().join(' ');
  for (const n of tiers) {
    assert.ok(['yao', 'xiong', 'boss'].every(k => rooms.some(r => r.n === n && r.kind === k)) || roomsOf().some(r => r.n === n && isTrial(r)), `重${n}`);
    if (tiers.includes(n - 1)) assert.notEqual(shape(n), shape(n - 1), `重${n} deals what 重${n - 1} dealt`);
  }
});

for (const r of rooms) {
  const name = `重${r.n} ${r.tier.id} ${r.kind} ${r.entry.creature}`;
  slowTest(`${name}: won about ${pct(targetOf(r.n, r.kind))} at its opening hand (${OPEN[r.n]})`, () => {
    const at = rateRoom(r, { seeds: SEEDS }), want = targetOf(r.n, r.kind);
    assert.ok(Math.abs(at.win - want) <= SLACK, `${name} at ${OPEN[r.n]} won ${pct(at.win)} (lost ${pct(at.lost)}, ran dry ${pct(at.withdrew)}), wants ${pct(want)}`);
  });
  if (OPEN[r.n] === 'h10' || OPEN[r.n] === 'h10b') continue;
  // Alone too where the road has him alone when the 重 opens (一 · 二 · 三重, 古五): he may come back before a companion stands with
  // him. 四重 on open in 古七 and after, where the 回 always has one (party.json by_hui).
  const alone = roadParty(OPEN[r.n]).length ? [] : [['alone', []]];
  for (const [who, party] of [['with 阿禾', null], ...alone]) slowTest(`${name}: met again at 基·小 (h10) ${who}, neither a wall nor a walkover`, () => {
    const later = rateRoom(r, { seeds: SEEDS, at: 'h10', party });
    const { target } = aimOf(r);
    assert.ok(later.win >= 0.2 && later.win <= Math.min(0.95, target + BAND_OVER), `${name} at h10 ${who} won ${pct(later.win)} (lost ${pct(later.lost)}, ran dry ${pct(later.withdrew)}), solved to ${pct(target)}`);
  });
}
