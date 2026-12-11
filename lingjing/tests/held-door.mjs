/* 柴房后面 as it stood until 2026-12-10: nothing to do before its two gated ways (count / fist), the shape a stage gate is
   held at the way INTO (rules/gates.mjs entryGate, Hanli 10-27). Since then the scene holds a board (小争, the reading cap),
   so the real gate waits inside it, after the board — and no scene of the book is that shape. The tests of the held door
   (tests/stage-entry.test.mjs, tests/home.test.mjs) read this copy of the world, its one scene without its board. */
export function heldDoor(content) {
  const ch = content.chapters['00-waimen'], sc = ch.scenes['wm-chaifang'];
  const strip = ({ task: _t, ...needs }) => (Object.keys(needs).length ? needs : undefined);
  const scene = { ...sc, show: (sc.show ?? []).filter((c) => c.card !== 'board'), offers: { ...sc.offers, tasks: [] }, exits: sc.exits.map((e) => ({ ...e, needs: e.needs && strip(e.needs) })) };
  return { ...content, chapters: { ...content.chapters, '00-waimen': { ...ch, scenes: { ...ch.scenes, 'wm-chaifang': scene } } } };
}
