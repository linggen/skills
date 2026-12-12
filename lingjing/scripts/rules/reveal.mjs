// rules/reveal.mjs — the beasts the book has shown him (Hanli 2026-10-21, 「按你的建议来」: the 秘境's 撒豆冲关 plays the beasts
// of the 回 he has reached; 鬿雀 only from 古八, h09). Part of the rules engine; rules.mjs is its one door.
//
// A beast is open from the 回 the game first meets it (creatures.json `hui`, read in book order — h11 is 古七,
// h09 古八); one with no 回 is never sent (`beastOpen`, the one place). A series that declares `shown: "beasts"` (撒豆's two)
// deals only levels whose beasts are all open (rules/series.mjs shown) — since the 撒豆 rebuild (2026-12-11) no level is
// dealt with a beast stood aside (the old `revealedOver`, laid on 撒豆冲关's climb). Nothing here names a beast.
import fs from 'node:fs';
import path from 'node:path';
import { huiNow, huiOrder, sceneHui } from './hui.mjs';
import { creatureOf } from './world.mjs';

/* A game's level table (levels/<game>.json), read once per world; null for a game with none. */
const kits = new Map();
export function kitOf(content, game) {
  const dir = content?.dir;
  if (!dir || !game) return null;
  const key = `${dir}|${game}`;
  if (!kits.has(key)) {
    const file = path.join(dir, 'levels', `${game}.json`);
    kits.set(key, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
  }
  return kits.get(key);
}

/* The furthest 回 he has reached, as a place in the book (world.mjs reachedAt's reading); none: before the book. */
function reached(content, state) {
  const all = [huiNow(content, state), ...(state.done_scenes ?? []).map(id => sceneHui(content, id))].filter(Boolean);
  return all.length ? Math.max(...all.map(h => huiOrder(content, h))) : -Infinity;
}
/* A kit beast's creatures.json row: the one of its id, else the one whose 图谱 entry names it (`tupu.beasts`: 冰夷之试's
   foe-shuanglong is the 阵法 kits' 双龙) — a kit beast with no card row of its own takes its 回 from the row it is drawn from. */
const rowOf = (content, kind) => creatureOf(content, kind) ?? (content.creatures?.creatures ?? []).find(c => c.tupu?.beasts?.includes(kind));
const metAt = (content, kind) => huiOrder(content, rowOf(content, kind)?.hui);
/* A beast of his 回 or before (creatures.json `hui`); one with no 回 is never sent. */
export function beastOpen(content, state, kind) {
  return Boolean(rowOf(content, kind)?.hui) && metAt(content, kind) <= reached(content, state);
}
