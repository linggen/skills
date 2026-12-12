// levels-dump.ts — run by build.mjs under node: the forts as plain data (games/zhazhai/levels.json), for the host
// and the tests (which cannot load Phaser). Imports no Phaser.
import { LEVELS, LEVEL_WORDS } from "../data/levels";
import { BIRD_ASSET_MAP } from "../config/PhysicsConfig";

export const dump = () =>
  LEVELS.map((l) => ({
    id: l.levelId,
    theme: l.theme,
    shots: l.birds.map((b) => b.type),
    weasels: l.pigs.map((p) => p.size),
    blocks: l.structures.length,
    materials: [...new Set(l.structures.map((s) => s.material))],
    // What the basket holds beyond the plain stone (the card law: the series grades a level no lower than the story's
    // first throw of each; games.json series.zhazhai `elements`).
    ammo: [...new Set(l.birds.map((b) => b.type).filter((t) => t !== "red"))],
    stars: l.starThresholds,
    words: LEVEL_WORDS[l.levelId],
    // 砸寨: a story throw's name, place, target and paintings (data/throws.ts).
    ...(l.key ? {
      key: l.key,
      place: l.place ?? null,
      target: l.target?.kind ?? "weasel",
      art: [...new Set([...(l.place ? [`place-${l.place}`] : []), ...(l.target?.kind === "still" ? [l.target.art] : []),
        ...l.birds.flatMap((b) => (BIRD_ASSET_MAP[b.type].startsWith("zz:") ? [BIRD_ASSET_MAP[b.type].slice(3)] : [])),
        ...l.structures.flatMap((s) => (s.skin ? [s.skin.replace(/^zz:/, "")] : [])), ...(l.decor ?? []).map((d) => d.art)])],
    } : {}),
  }));
