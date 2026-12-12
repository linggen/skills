// 五行 roots for a kit's beasts — the element each beast IS (creatures.json `root`, data, one place), stamped on a kit's rows for
// 五行相克 (scripts/wuxing.js clash). The 撒豆 kits read it (the 撒豆 rebuild, phase 2: 撒豆冲关's 水来土掩 at its 双龙, 撒豆布阵's
// 五行卡 against its 大妖). A kit beast with no creature row of its own takes the root of the row whose 图谱 entry draws it
// (`tupu.beasts`: foe-shuanglong is the 阵法 kits' 双龙 — rules/reveal.mjs rowOf reads the 回 the same way).
// The page stamps the kit it fetched (sadou.js, sadoushou.js) and the tests stamp theirs: the bots must play the page's game.
// 守墙关 stamps its own the same way (shouqiang/core.js withRoots, by id only); the two read one field of one file.

/** The creatures.json row a kit beast is drawn from: its own, else the one whose 图谱 entry names it. */
export const creatureRow = (creatures, kind) => creatures.find((c) => c.id === kind) ?? creatures.find((c) => c.tupu?.beasts?.includes(kind)) ?? null;

/** The kit with each beast's `root` (a row's own `root` kept). */
export function withRoots(kit, creatures = []) {
  const beasts = Object.fromEntries(Object.entries(kit.beasts ?? {}).map(([id, b]) => [id, b && typeof b === 'object' && !id.startsWith('_') ? { ...b, root: b.root ?? creatureRow(creatures, id)?.root ?? null } : b]));
  return { ...kit, beasts };
}
