// rules/fantong-field.mjs — the 饭桶's field door (build step 7): `fantong feed --from=field --herbs=<id>:<年份>,…` puts up to three herbs of the 灵田's
// basket into the pot. Part of the rules engine; rules/fantong.mjs `feed` is the one place that rolls it — this module only says WHAT the pot is.
//
// The book's rule holds (balance.json `_kailu`: 「扔草药出丹」): herbs give pills only. So a field pot is a roll on a table of its own, derived
// from the world's (`fieldTable`), never a pool with a way out: a CLOSED row set — the pill lines the herbs lean to, each at the 转 the 年份
// allows, and the 催生丹 — no 方子, no story pot, no 银月's hair (her gag is a 符), no glimpse; the humblest thing it can give is its humblest pill.
// What the herbs are:
//   五行  each herb leans its line of pills (`field.tilt`: 金火 聚气丹, 木水 回春丹, 土 回气丹); a line's weight is 1 + `lean` × the herbs leaning to it
//   年份  the pot's mean 年份 (rounded) picks the 转 the pot may give (`field.zhuan`; beyond the list the last row holds): 当年–十年 一转, 五十年 二转,
//         百年 三转 — a pill of more 转 than that is not in the table; and each herb is worth what its 年份 says (`field.age_worth`), each pill what
//         its 转 says (`field.pill_worth`), so the roll's own worth rules (balance.json `kailu`) price it like any other pot
//   层    a herb's 品阶 by its 层 (fantong-roll.mjs withFieldHerbs) lifts the pot's power as any thing's does
// The table is `fantong.json` `field`; every number there that is a guess is named in its `_placeholder`.
import { potWorth } from './fantong-roll.mjs';

const fieldTable = t => t.field ?? null;
const lastOf = (list, i) => list[Math.min(Math.max(0, i), list.length - 1)];

/* `--herbs=luobo:0,huangjing:3` (or an array of those) as [{ id, age }] — `id` alone is 当年. null when it is not a list of whole 年份. */
export function herbsOf(raw) {
  const parts = (Array.isArray(raw) ? raw : String(raw ?? '').split(',')).map(x => String(x).trim()).filter(Boolean);
  const herbs = parts.map(p => {
    const at = p.lastIndexOf(':'), age = at < 0 ? 0 : Number(p.slice(at + 1));
    return { id: at < 0 ? p : p.slice(0, at), age };
  });
  return herbs.every(h => h.id && Number.isInteger(h.age) && h.age >= 0) ? herbs : null;
}

/* The 转 a pot of these herbs may give: its mean 年份, rounded, through `field.zhuan`. */
export function zhuanOf(t, herbs) {
  const mean = herbs.reduce((n, h) => n + h.age, 0) / Math.max(1, herbs.length);
  return lastOf(fieldTable(t).zhuan, Math.round(mean));
}

/* The pill line each herb leans to (`field.tilt` of its 五行), and how many lean to each. */
export function leanOf(t, items, herbs) {
  const lean = {};
  for (const h of herbs) {
    const line = fieldTable(t).tilt[items.get(h.id)?.field?.wx];
    if (line) lean[line] = (lean[line] ?? 0) + 1;
  }
  return lean;
}

/* A pot is worth no less than a trio of its mean 年份 (`field.pot_least`, derived: the pill of the 转 it allows, over `ret`). The pills are whole and a
   pot makes at least one, so a pot of one or two herbs priced at their own worth alone gave back a third more than went in (the play bot 2026-12-15,
   rules 1 and 2); short of that worth each herb counts for its share of it. */
function leastWorth(F, herbs, worths) {
  const sum = worths.reduce((n, w) => n + w, 0), least = lastOf(F.pot_least, Math.round(herbs.reduce((n, h) => n + h.age, 0) / Math.max(1, herbs.length)));
  return sum > 0 && sum < least ? worths.map(w => w * least / sum) : worths;
}

/* The pot a set of basket herbs makes, for the roll: the table to roll on, what each herb is worth (`worths`), the 转 it may give.
   A field pill is worth what its 转 says (`field.pill_worth`), not its shop price, so the lines differ by 五行 alone and a 年份 by 转 alone. */
export function fieldPot(t, items, herbs) {
  const F = fieldTable(t), zhuan = zhuanOf(t, herbs), lean = leanOf(t, items, herbs);
  const worths = leastWorth(F, herbs, herbs.map(h => lastOf(F.age_worth, h.age)));
  const lines = new Set(Object.values(F.tilt));
  const pills = [...items.values()].filter(i => i.kind === 'pill' && lines.has(i.of) && i.zhuan <= zhuan);
  const rows = pills.map(i => ({ item: i.id, kind: 'pill', family: 'pill', level: i.level ?? 1, w: 1 + F.lean * (lean[i.of] ?? 0), worth: lastOf(F.pill_worth, i.zhuan - 1) }));
  // A pot richer than its pills (炉炭 piled in a pot of young herbs) falls to its humblest: the 一转 pill of the line most of the herbs lean to.
  const top = Object.entries(lean).sort((a, b) => b[1] - a[1])[0]?.[0] ?? Object.values(F.tilt)[0];
  const humble = rows.find(r => items.get(r.item).of === top && items.get(r.item).zhuan === 1);
  if (humble) humble.only = true;
  const table = fieldTableOf(t, rows);
  // The 催生丹: now and then, whatever the line; worth what a common grade asks of this pot, so it stands within reach of the grades that are common.
  const cs = F.cuisheng, ids = herbs.map(h => h.id);
  if (cs && items.get(cs.item)) table.book.rows.push({ item: cs.item, kind: 'pill', family: 'pill', level: 1, w: cs.w, worth: potWorth(t, ids, 0, null, worths) * (t.worth?.grades?.useful?.x ?? 1) });
  return { table, ids, worths, zhuan, lean };
}

/* The world's table with a pot's own rows, the only ones it can draw (so no glimpse and no mixed handful to fall to), and no way out of
   pills: no 方子, no story pot, no event (银月's hair is a 符). A piece of 炉炭 counts for `field.fuel_stones` 灵石 here, not ten: a field pill is worth little. */
const fieldTableOf = (t, rows) => ({
  ...t, book: { ...t.book, rows }, events: [], recipes: { list: [], story: { list: [] } }, fuel: { ...t.fuel, stones: fieldTable(t).fuel_stones },
});

const BY_ID = new WeakMap();
const itemsById = content => {
  if (!BY_ID.has(content.items)) BY_ID.set(content.items, new Map(content.items.items.map(i => [i.id, i])));
  return BY_ID.get(content.items);
};

/* `feed --from=field --herbs=…` as fantong.mjs `feed` takes it: the herbs asked for, the pot they make (`fieldPot`) and the least 炉炭 it takes, or
   null when it is not a list of field herbs (an id that is not one, or a bad 年份: `not-feedable`); that the basket holds them is `takeHerbs`'. */
export function fieldIn(content, t, args) {
  const F = fieldTable(t), items = itemsById(content), herbs = herbsOf(args.herbs);
  if (!F || !herbs?.length || !herbs.every(h => items.get(h.id)?.field)) return null;
  const pot = fieldPot(t, items, herbs);
  return { ...pot, herbs, keys: herbs.map(h => `${h.id}:${h.age}`), fuelMin: F.fuel_min ?? 0 };
}
