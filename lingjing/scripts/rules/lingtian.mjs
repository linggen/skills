// rules/lingtian.mjs — 灵田: his own corner of the 药园, his from the night he tamed the 狰 with a 萝卜 (第四回,
// wm-yaoyuan; Hanli 2026-12-14 「剧情里, 灵田那一段之后, 打开灵田」). Part of the rules engine; rules.mjs is its one door,
// and this module is the only writer of `state.lingtian` (tests/lingtian.test.mjs holds that).
//
// Everything is the world's table (worlds/<id>/lingtian.json): from when (`after`, a scene done — `lingtianOpen`, the
// one place that decides "open"), what he is given (`first`: the patches' soils and the seeds in hand), the 年份 names
// (`ages`). What a herb is — its 五行, the 层 it may be planted from, its grow time — is items.json's `field` block.
//
// The record, `state.lingtian` (design.md § Player state), written only by a move in the field:
//   { patches: [{ soil, herb, age, planted_at, wet_at, cleared_at, bonus }], seeds: { "<id>:<age>": n },
//     basket: { "<id>:<age>": n }, mastery: { <id>: n } }
// An empty patch is { soil, herb: null }. `age` indexes `ages` (0 = 当年). Absent means no move yet: every read takes
// the starting record from `first` (fieldOf), so a save from before the field gets it on its first open with no
// migration, and a read never writes. What changes with the clock — ripe, and later water, 相生 and bugs — is worked out
// from what the moves wrote and `ctx.now`, on every read, never stored.
// Moves (plant · water · harvest, build step 2b) are not here yet: the only action is `look`.
import { itemName } from '../state.mjs';
import { refuse } from './core.mjs';

const HOUR = 3_600_000;
const tableOf = content => content.lingtian ?? null;
const wordsOf = (t, lang) => t.words?.[lang] ?? t.words?.zh ?? {};
const itemOf = (content, id) => (id ? content.items.items.find(i => i.id === id) ?? null : null);

/* Open: the scene that gives him the field is done. The one place that decides it — the verb, the record and any
   view ask here. */
export const lingtianOpen = (content, state) => {
  const t = tableOf(content);
  return Boolean(t && t.on !== false && (!t.after || (state.done_scenes ?? []).includes(t.after)));
};

/* A seed's or a harvested herb's key in the record: the kind and its 年份. */
export const seedKey = (id, age = 0) => `${id}:${age}`;
const fromKey = key => {
  const at = key.lastIndexOf(':');
  return { id: key.slice(0, at), age: Number(key.slice(at + 1)) || 0 };
};

/* The starting record (lingtian.json `first`): the patches he is given, empty, and the seeds in hand. */
export function firstField(t) {
  return {
    patches: (t.first?.patches ?? []).map(soil => ({ soil, herb: null })),
    seeds: Object.fromEntries((t.first?.seeds ?? []).map(s => [seedKey(s.id, s.age ?? 0), s.n ?? 1])),
    basket: {},
    mastery: {},
  };
}

/* His field as it stands: the save's record, or — until his first move in the field writes one — the starting
   record. null before it opens. A read: it never writes the save. */
export const fieldOf = (content, state) => (lingtianOpen(content, state) ? state.lingtian ?? firstField(tableOf(content)) : null);

/* When a planted herb is ripe, or null for an empty patch — the one place growth is decided. Now: its grow time
   (items.json `field.hours`) from `planted_at`; step 2b adds water, 相生 neighbours and bugs here. */
export function ripeAt(content, patch) {
  const hours = itemOf(content, patch?.herb)?.field?.hours;
  const at = Date.parse(patch?.planted_at ?? '');
  return patch?.herb && hours > 0 && Number.isFinite(at) ? new Date(at + hours * HOUR) : null;
}

function herbBrief(content, state, t, id, age) {
  const item = itemOf(content, id), lang = state.lang;
  const names = t.ages?.[lang] ?? t.ages?.zh ?? [];
  return {
    id, name: itemName(item, state, lang) ?? id, age, age_name: names[age] ?? null,
    wx: item?.field?.wx ?? null, ceng: item?.field?.ceng ?? null, art: item?.art ?? null,
  };
}

function patchBrief(content, state, t, patch, i, now) {
  if (!patch.herb) return { i, soil: patch.soil, herb: null };
  const at = ripeAt(content, patch), left = at ? Math.max(0, at.getTime() - now.getTime()) : null;
  return {
    i, soil: patch.soil, herb: herbBrief(content, state, t, patch.herb, patch.age ?? 0),
    planted_at: patch.planted_at ?? null, ripe_at: at?.toISOString() ?? null, ripe: left === 0,
    ...(left ? { left_min: Math.ceil(left / 60_000) } : {}),
  };
}

/* The record's seeds or basket as a list: each kind at its 年份, how many. */
const heldList = (content, state, t, held = {}) => Object.entries(held)
  .filter(([key, n]) => n > 0 && itemOf(content, fromKey(key).id))
  .map(([key, n]) => ({ ...herbBrief(content, state, t, fromKey(key).id, fromKey(key).age), n }));

/* The field's facts, by the clock passed in: each patch (its soil, what grows, ripe or not), the seeds in hand,
   the basket. null before it opens. */
export function lingtianBrief(content, state, now) {
  const field = fieldOf(content, state);
  if (!field) return null;
  const t = tableOf(content), w = wordsOf(t, state.lang);
  return {
    name: w.name ?? null, line: w.line ?? null,
    patches: (field.patches ?? []).map((p, i) => patchBrief(content, state, t, p, i, now)),
    seeds: heldList(content, state, t, field.seeds),
    basket: heldList(content, state, t, field.basket),
  };
}

const ACTIONS = { look };

/* Lingtian — `look` (plant · water · harvest come with step 2b). Refused `not-yet`, with the table's line, before
   the field is his. */
export function lingtian(state, content, ctx, args = {}) {
  const t = tableOf(content);
  if (!t) return refuse('no-lingtian', null);
  if (t.on === false) return refuse('off', null);
  const action = String(args.action ?? 'look');
  if (!ACTIONS[action]) return refuse('unknown-action', null, { actions: Object.keys(ACTIONS) });
  if (!lingtianOpen(content, state)) return refuse('not-yet', wordsOf(t, state.lang).not_yet ?? null);
  return ACTIONS[action](state, content, ctx);
}

function look(state, content, ctx) {
  return { state: null, result: { ok: true, lingtian: lingtianBrief(content, state, ctx.now ?? new Date()) } };
}
