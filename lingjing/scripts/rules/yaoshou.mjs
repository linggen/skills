// rules/yaoshou.mjs — 妖兽出没: a beast of 后山 · 上山路's pools come for him — one of the 小游戏抽屉's games (rules/drawer.mjs,
// Hanli 2026-12-09: 「冷却等其他的都从一个抽屉里出」; the 斗法 主力 game at those pools). Part of the rules engine; rules.mjs is
// its one door.
//
// No batch clock since 2026-12-09: the pools the event names (balance.json `events.yaoshou.pools`) are plain haunts of the map,
// fought as any; the drawer's round on 妖兽出没 is one fight there (its `at`: `drawer play` walks him to it), in its form — the
// card duel, or its wave (rules/forms.mjs). Which beast stands is still matched to his hand (rules/match.mjs).
// Pay: a fight's own (tasks.mjs duel — the beast's replay share stays) × the event's day share × `fight_scale`: the day's first
// `full` rounds in full, then play_pay.replay's falling share. Its 体力 is the drawer's. Story fights are a scene's: untouched.
import { pick } from '../state.mjs';
import { refuse } from './core.mjs';
import { roundOf, roundPlace } from './drawer-round.mjs';
import { eventDone, eventOf, eventShare } from './events.mjs';
import { allPlaces, placeOpen } from './world.mjs';

export const YAOSHOU = 'yaoshou';
const ev = content => eventOf(content, YAOSHOU);

/* A place whose pool the event holds. */
export const yaoshouPlace = (content, place) => Boolean(ev(content)) && (ev(content).pools ?? []).includes(place?.has?.pool);
/* The drawer's round is on 妖兽出没 at this place: the pool's fight there is the round's. */
export const yaoshouHere = (content, state, place) => yaoshouPlace(content, place) && roundPlace(state, YAOSHOU) === place?.id;
/* The share a fight pays at the round's pool (1 elsewhere): the event's day share × `fight_scale` (one round pays as about
   one 兽潮 night; tools/master.mjs derives it from `master.events.yaoshou`). */
export const yaoshouShare = (content, state, place, now) => (yaoshouHere(content, state, place) ? eventShare(content, state, YAOSHOU, now) * (ev(content).fight_scale ?? 1) : 1);

/* The round's fight settled at its pool: the day's count moves on (its share). Mutates `state`. */
export function yaoshouFought(content, state, place, now) {
  if (!yaoshouHere(content, state, place)) return null;
  return { done: true, rec: eventDone(state, YAOSHOU, now) };
}

/* The places it is met at, open to him now. */
const placesOpen = (content, state, now) => allPlaces(content).filter(p => yaoshouPlace(content, p) && placeOpen(content, state, p, now));

/* The drawer's entry (rules/drawer-games.mjs): once one of its pools is open to him — met where he stands if he stands at
   one, else at the first. Out of a fight held open elsewhere. */
export function yaoshouEntry(content, state, now) {
  const e = ev(content);
  if (!e || (state.fight && !String(state.fight.game ?? '').startsWith('haunt:'))) return [];
  const at = placesOpen(content, state, now);
  if (!at.length) return [];
  const here = at.find(p => p.id === state.place) ?? at[0];
  return [{ id: YAOSHOU, title: pick(e.title, state.lang) ?? YAOSHOU, at: here.id }];
}
/* ✕ on the round: a fight of its pool left open is over, unpaid (a withdrawal, as closeStaleFight). Mutates `s`. */
export function yaoshouDrop(s, content, r) {
  const f = s.fight;
  if (!f || !String(f.game ?? '').startsWith('haunt:') || (r.at && f.setup?.hunt && f.setup.hunt !== r.at)) return;
  delete s.fight;
  for (const [key, rec] of Object.entries(s.duels ?? {})) if (rec?.outcome === 'open') s.duels[key] = { ...rec, outcome: 'withdrew' };
}

/* `yaoshou info`: the drawer's round on it, if one is open. */
export function yaoshou(state, content, ctx, args = {}) {
  const action = String(args.action ?? 'info');
  if (action !== 'info') return refuse('unknown-action', null, { actions: ['info'] });
  const r = roundOf(state);
  return { state: null, result: { ok: true, yaoshou: r?.kind === YAOSHOU ? { at: r.at ?? null } : null } };
}
