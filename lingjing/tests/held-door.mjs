/* 柴房后面 as it stood until 2026-12-10: nothing to do before its two gated ways (count / fist), the shape a stage gate is
   held at the way INTO (rules/gates.mjs entryGate, Hanli 10-27). Since then the scene holds a board (小争, the reading cap),
   so the real gate waits inside it, after the board — and no scene of the book is that shape. The tests of the held door
   (tests/stage-entry.test.mjs, tests/home.test.mjs) read this copy of the world, its one scene without its board. */
export function heldDoor(content) {
  const ch = content.chapters['00-waimen'], sc = ch.scenes['wm-chaifang'];
  const strip = ({ task: _t, ...needs }) => (Object.keys(needs).length ? needs : undefined);
  const scene = { ...sc, show: (sc.show ?? []).filter((c) => c.card !== 'board'), offers: { ...sc.offers, tasks: [] }, exits: sc.exits.map((e) => ({ ...e, needs: e.needs && strip(e.needs) })) };
  // …and its room hosts no board either (rules/gates.mjs roomWorks): 柴房 holds 赶黄鼠狼 since 华容道 · 拼图 left (2026-12-16).
  const places = Object.fromEntries(Object.entries(content.places).map(([k, doc]) => [k, { ...doc, places: doc.places.map(p => {
    if (p.id !== sc.at || !p.has) return p;
    const { games: _g, games_pool: _p, ...has } = p.has;
    return { ...p, has };
  }) }]));
  return { ...content, places, chapters: { ...content.chapters, '00-waimen': { ...ch, scenes: { ...ch.scenes, 'wm-chaifang': scene } } } };
}
