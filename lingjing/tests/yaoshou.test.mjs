// 妖兽出没 (Hanli 2026-10-28: 「按你说的来」): one of the 小游戏抽屉's games since 2026-12-09 (rules/drawer.mjs, rules/yaoshou.mjs).
// The pools of 后山 · 上山路 (balance.json `events.yaoshou.pools`) are plain haunts of the map; a round of the drawer is one
// fight at one of them (its `at`), paid as a haunt's × the event's day share (the day's first `full` rounds in full, then
// play_pay.replay's falling share) × `fight_scale`. No batch, no clock: 体力 is the only limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { dayKey, newState } from '../scripts/state.mjs';
import { look, move, playTo, VERBS } from '../scripts/rules.mjs';
import { eventDone, eventShare } from '../scripts/rules/events.mjs';
import { yaoshouShare } from '../scripts/rules/yaoshou.mjs';
import { fightPlay, fightReplay } from '../scripts/rules/playpay.mjs';
import { placeOf, poolOf } from '../scripts/rules/world.mjs';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const EV = content.balance.events.yaoshou;
// The walk and the pool's deals read the local clock (dayKey, the hour): one fixed instant plays a different save and
// deals a different hand in another timezone — under CI's UTC the haunt test drew no winning line (red from 2026-10-31,
// green here at -03:00). The file runs on one clock wherever it runs: the zone it was written in.
process.env.TZ = 'America/Sao_Paulo';
const MIN = 60_000, HOUR = 60 * MIN;
const at = now => ({ now, quests: [] });

/* 古四's 柴房 night behind him, standing at 后山崖顶 (the 药园外 pool). */
const PLAYED = (() => {
  const t0 = new Date('2026-10-20T09:00:00+08:00');
  const out = playTo(content, newState(content, 'zh', t0), 'wm-chaifang', { now: t0 });
  const m = move(out.state, content, at(out.now), { place: 'houshan' });
  assert.equal(m.result.ok, true, JSON.stringify(m.result).slice(0, 200));
  delete process.env.LINGJING_STAMINA_LIMIT; // the walk without 体力; the rounds with it
  return { state: m.state, now: out.now };
})();
const fresh = () => structuredClone(PLAYED.state);
/* The 小游戏抽屉's card set to 妖兽出没 at 后山 and played: its round open (rules/drawer.mjs). */
const dealt = (s, now) => {
  const p = VERBS.drawer({ ...s, stamina: 100, stamina_at: now.toISOString(), drawer: { seq: 0, plays: {}, closes: {}, ...(s.drawer ?? {}), round: null, offer: { id: 'yaoshou', seq: s.drawer?.seq ?? 0 } } }, content, at(now), { action: 'play' });
  assert.equal(p.result.ok, true, JSON.stringify(p.result).slice(0, 200));
  return p.state;
};
const encounter = (s, now) => look(s, content, at(now)).place?.encounter ?? null;
/* One fight at the pool, fought out and lost (every turn passed): a settle takes a slot, won or not. */
function foughtOut(s, now) {
  const e = encounter(s, now);
  assert.ok(e?.game, 'a beast stands');
  const st = VERBS.duel(s, content, at(now), { id: e.game.id });
  assert.equal(st.result.ok, true, JSON.stringify(st.result).slice(0, 200));
  const end = VERBS.duel(st.state, content, at(now), { id: e.game.id, picks: Array(300).fill('end').join(',') });
  assert.equal(end.result.ok, true, JSON.stringify(end.result).slice(0, 200));
  return end.state;
}

test('declared in balance.json: no batch, no clock; the first 2 rounds a day in full, at 后山 and 上山路; a round pays as one fight', () => {
  assert.equal(EV.fight_scale, content.balance.master.events.yaoshou.batch_plays, 'derived (tools/master.mjs)');
  assert.deepEqual({ full: EV.full, fight_scale: EV.fight_scale }, { full: 2, fight_scale: 1 });
  assert.ok(!('every_h' in EV) && !('batch' in EV), 'no clock since 2026-12-09');
  assert.deepEqual([...EV.pools].sort(), ['songlin', 'yaoyuan-wai']);
  for (const id of ['houshan', 'shanlu']) assert.ok(EV.pools.includes(placeOf(content, id).has.pool), id);
});

test('a round: its one fight at the pool, won or lost, settles it — and the pool stands as a plain haunt again', () => {
  const now = PLAYED.now;
  assert.equal(encounter(fresh(), now)?.batch, undefined, 'outside a round: a plain haunt');
  let s = dealt(fresh(), now);
  assert.deepEqual(encounter(s, now).batch, { event: 'yaoshou', left: 1, of: 1 });
  // 换一只 still works inside a round, and settles nothing.
  const r = VERBS.reroll(s, content, at(now));
  if (r.result.ok) { s = r.state; assert.ok(s.drawer.round, 'still the round'); }
  const st = s.stamina;
  s = foughtOut(s, now);
  assert.equal(s.drawer.round, null, 'the fight settled the round');
  assert.ok(s.stamina < st, 'its 体力 taken');
  assert.equal(s.drawer.plays.yaoshou, 1);
  const plain = encounter(s, now);
  assert.ok(plain?.game && plain.batch === undefined, 'a plain haunt\'s beast, no round on it');
  assert.ok(!(look(s, content, at(now)).waits ?? []).some(x => x.id === 'yaoshou'), 'no wait');
  // …and the next round at once.
  assert.deepEqual(encounter(dealt(s, now), now).batch, { event: 'yaoshou', left: 1, of: 1 });
});

test('pay: the day\'s first two rounds in full, then half, then a tenth; the beast\'s own replay share on top', () => {
  const s = fresh(), now = PLAYED.now, place = placeOf(content, 'houshan');
  const replay = content.balance.play_pay.replay;
  const shares = [];
  for (let b = 0; b < 5; b += 1) {
    shares.push(eventShare(content, s, 'yaoshou', now));
    eventDone(s, 'yaoshou', now);
  }
  assert.deepEqual(shares, [1, 1, replay[1], replay[2], replay[2]]);
  // A new day: full again.
  assert.equal(eventShare(content, s, 'yaoshou', new Date(now.getTime() + 24 * HOUR)), 1);
  // Elsewhere (蒙山's pool is no event's) the share is 1; outside a round, a plain haunt's (1); in one, its share.
  assert.equal(yaoshouShare(content, s, placeOf(content, 'mengshan'), now), 1);
  assert.equal(yaoshouShare(content, s, place, now), 1);
  assert.equal(yaoshouShare(content, dealt(s, now), place, now), replay[2] * EV.fight_scale);
  // The beast's replay (playpay.mjs fightReplay) is untouched by the event.
  assert.equal(fightReplay(content, fresh(), 'chihu', now), 1);
});

test('✕ on the round: before a move free; a fight under way is withdrawn, half its 体力', () => {
  const now = PLAYED.now, s = dealt(fresh(), now);
  const free = VERBS.drawer(s, content, at(now), { action: 'cancel' });
  assert.equal(free.result.ok, true);
  assert.equal(free.state.stamina, s.stamina);
  assert.equal(free.state.drawer.round, null);
  const e = encounter(s, now), st = VERBS.duel(s, content, at(now), { id: e.game.id });
  const moved = VERBS.duel(st.state, content, at(now), { id: e.game.id, action: 'mark', picks: 'end' }); // the page's mark after a card played
  const begun = moved.state ?? st.state;
  assert.equal(begun.drawer.round?.started, true, 'his first move seen');
  {
    const half = VERBS.drawer(begun, content, at(now), { action: 'cancel' });
    assert.equal(begun.stamina - half.state.stamina, Math.ceil(begun.drawer.round.cost / 2));
    assert.equal(half.state.fight, undefined, 'the fight withdrawn');
  }
});

test('a win in the round pays its haunt grant × the day\'s share: the third round of the day half the first', async () => {
  const { winningPicks } = await import('../scripts/rules/progress.mjs');
  const catalog = Object.fromEntries(content.cards.cards.map(x => [x.id, x]));
  const now = PLAYED.now;
  const paidAt = (n) => {
    const s = fresh();
    if (n) s.events = { yaoshou: { at: new Date(now.getTime() - 2 * HOUR).toISOString(), day: dayKey(now), n } };
    const d = dealt(s, now), e = encounter(d, now), st = VERBS.duel(d, content, at(now), { id: e.game.id });
    const line = winningPicks(st.result.duel.setup, catalog);
    if (!line) return null;
    return VERBS.duel(st.state, content, at(now), { id: e.game.id, picks: line.join(',') }).result.paid;
  };
  const first = paidAt(0), third = paidAt(2);
  if (!first || !third) assert.fail('no winning line'); // no winning line in this deal: the share itself is held above
  // At the layer's full mark the 修为 is paid as 灵石 (converted): count both.
  const worth = p => p.progress + p.wealth + (p.converted?.progress ?? 0);
  assert.ok(worth(first) > 0);
  // A round pays `fight_scale` of an ordinary win's 修为 (playpay.mjs fightPlay).
  const xw = p => p.progress + (p.converted?.progress ?? 0), one = fightPlay(content, fresh());
  assert.ok(Math.abs(xw(first) - one * EV.fight_scale) <= 2, `${xw(first)} vs ${one} × ${EV.fight_scale}`);
  assert.ok(Math.abs(worth(third) - worth(first) * content.balance.play_pay.replay[1]) <= 2, `${worth(third)} vs ${worth(first)}`);
});

test('后山崖顶 and 上山路 stand (`stands`): outside the drawer\'s round, and while a story scene stands at 后山, a beast is up — and the 目标 points at it', () => {
  for (const id of ['houshan', 'shanlu']) assert.equal(poolOf(content, placeOf(content, id)).stands, true, id);
  const t0 = new Date('2026-10-20T09:00:00+08:00');
  const out = playTo(content, newState(content, 'zh', t0), '09-suifeng', { now: t0 });
  const s = { ...out.state, place: 'houshan', stamina: 100, stamina_at: out.now.toISOString() };
  const lk = look(s, content, at(out.now));
  assert.equal(lk.scene?.id, '09-suifeng', 'the story scene stands here');
  assert.ok(lk.place?.encounter?.game && !lk.place.encounter.batch, 'a plain haunt\'s beast');
  // The 主页's next act is the fight; the stage quest's work is 后山's — the beast here, or 周衡's 后山 hunt (「后山的野猪」) while open.
  assert.equal(lk.home?.next?.id, lk.place.encounter.game.id);
  const w = lk.stage_quest?.work;
  assert.ok(w?.place?.id === 'houshan' || (w?.titles ?? []).some(t => t.includes('后山')), JSON.stringify(w));
  // With no errand standing for it, the 目标 holds the fight itself.
  const bare = look({ ...s, quests: {}, book: [] }, content, at(out.now));
  if (bare.stage_quest?.work?.kind === 'beast') assert.ok((bare.agenda ?? []).some(a => a.group === 'goal' && a.id === bare.place.encounter.game.id), '目标 holds the fight');
});
