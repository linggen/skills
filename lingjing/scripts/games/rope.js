// rope.js — the 割绳子 world 喂饼 plays (2026-10-16). Pure physics on matter.js (physics.js), no drawing, no
// DOM: a level's data in, a world that steps at a fixed 1/60 s out, so the page and the bot play the same
// world whatever the clock's tick. The game keeps its own rules (what is a win, a miss, a star) and its own
// picture; this holds only what the level declares:
//   bread   [x, y]          the thing that hangs (the 饼); `r` its radius (19)
//   vines   [{at, slack?}]  hung from `at`
//   stones  [{x, y, w, h, a, bounce?, grip?}]  to bounce or roll on (a: degrees); `bounce` its
//                           restitution (0.3), `grip` its friction (0.02): a snag is bounce 0, grip 1
//   gust    {at, to, band?, power?}  a puff from `at` blowing `to` across a band of ±band px
// The old 割绳子 levels (拽爹上崖, 认路, 忍字, 算账, 牛骨头, 萝卜) and the elements only they used — 灵气泡, 荆棘, a
// vine that grows back, 弹竹, 双印, 乌鸦, 坠 — were deleted 2026-12-12 (Hanli: 「割绳子旧关删了吧」); git history has them.
// The world keeps the field names the game's frame painter reads: `bread` (the thing), `vines`, `wall`, `done`, `acc`.
import { Matter } from './physics.js';

const { Engine, Bodies, Body, Composite, Constraint } = Matter;

export const W = 360;
export const H = 440;
export const FLOOR = 422;
export const STEP_MS = 1000 / 60;
export const BREAD_R = 19;
const LINK = 18, GUST_MS = 700, GUST_ACC = 0.0009, GUST_BAND = 70, SETTLE_STEPS = 240;
const AIR_HUNG = 0.03;
const AIR_FREE = 0.01;
export { GUST_MS, GUST_BAND };
const NO_HIT = { group: -1, category: 0x0002, mask: 0 };
export const dist = (p, [x, y]) => Math.hypot(p.x - x, p.y - y);

/* ── Building ─────────────────────────────────────────────────────────────────────────────── */

function vineBodies(ax, ay, bread, len) {
  const { x: bx, y: by } = bread.position;
  const count = Math.max(4, Math.round(len / LINK)), seg = len / count;
  const links = Array.from({ length: count - 1 }, (_, k) => {
    const f = (k + 1) / count;
    return Bodies.circle(ax + (bx - ax) * f, ay + (by - ay) * f, 2.5, { collisionFilter: NO_HIT, density: 0.0008, frictionAir: 0.03 });
  });
  const joint = (opts) => Constraint.create({ length: seg, stiffness: 1, damping: 0.1, ...opts });
  const joints = [joint({ pointA: { x: ax, y: ay }, bodyB: links[0] })];
  for (let k = 0; k < links.length - 1; k++) joints.push(joint({ bodyA: links[k], bodyB: links[k + 1] }));
  joints.push(joint({ bodyA: links.at(-1), bodyB: bread }));
  return { links, joints };
}

function vineOf(v, bread) {
  const [ax, ay] = v.at;
  const len = dist(bread.position, v.at) * (1 + (v.slack ?? 0));
  return { at: [ax, ay], len, ...vineBodies(ax, ay, bread, len), cut: null };
}

const stoneOf = (s) => {
  const b = Bodies.rectangle(s.x, s.y, s.w, s.h, { isStatic: true, angle: ((s.a ?? 0) * Math.PI) / 180, label: 'stone' });
  // matter.js zeroes a static body's restitution (and sets friction 1) when it is made static: set them after.
  b.restitution = s.bounce ?? 0.3;
  b.friction = s.grip ?? 0.02;
  return b;
};

/** A level's world, hung and settled off-stage (the thing is shown at rest). */
export function buildWorld(level) {
  const engine = Engine.create({ positionIterations: 10, velocityIterations: 8, constraintIterations: 12 });
  const [bx, by] = level.bread;
  const bread = Bodies.circle(bx, by, level.r ?? BREAD_R, { restitution: 0.3, friction: 0.04, frictionAir: AIR_HUNG, density: 0.002, label: 'bread' });
  const vines = (level.vines ?? []).map((v) => vineOf(v, bread));
  const stones = (level.stones ?? []).map(stoneOf);
  const floor = Bodies.rectangle(W / 2, FLOOR + 40, W * 3, 80, { isStatic: true, label: 'floor' });
  Composite.add(engine.world, [bread, floor, ...stones, ...vines.flatMap((v) => [...v.links, ...v.joints])]);
  for (let i = 0; i < SETTLE_STEPS; i++) Engine.update(engine, STEP_MS);
  Body.setVelocity(bread, { x: 0, y: 0 });
  return { engine, bread, vines, acc: 0, rest: 0, gust: 0, clock: 0 };
}

/* ── What the hand does ───────────────────────────────────────────────────────────────────── */

/** Cut vine `v` at joint `k`; false when there is no such joint or it is cut already. */
export function cutVine(w, v, k) {
  const vine = w.vines[v];
  if (!vine || vine.cut != null || !(k >= 0 && k < vine.joints.length)) return false;
  Composite.remove(w.engine.world, vine.joints[k]);
  vine.cut = k;
  w.started = true;
  // On its vines the thing settles soon (a swing is to be watched, not chased); a free one flies true.
  if (w.vines.every((x) => x.cut != null)) w.bread.frictionAir = AIR_FREE;
  return true;
}

/** A puff from the level's gust; false while one is still blowing, or when there is none. */
export function blowGust(w, level) {
  if (!level.gust || w.gust > 0) return false;
  w.gust = GUST_MS;
  w.started = true;
  return true;
}

/* ── Time ─────────────────────────────────────────────────────────────────────────────────── */

function blow(w, level) {
  const g = level.gust;
  if (!g || w.gust <= 0) return;
  w.gust -= STEP_MS;
  const b = w.bread;
  if (Math.abs(b.position.y - g.at[1]) > (g.band ?? GUST_BAND)) return;
  const [dx, dy] = g.to ?? [1, 0], k = b.mass * GUST_ACC * (g.power ?? 1);
  Body.applyForce(b, b.position, { x: dx * k, y: dy * k });
}

/** One fixed step. */
export function stepWorld(w, level) {
  Engine.update(w.engine, STEP_MS);
  w.clock += STEP_MS;
  w.wall = globalThis.performance?.now() ?? 0;
  blow(w, level);
}

/** Off the board, or on the floor. */
export function outOf(w) {
  const p = w.bread.position, r = w.bread.circleRadius;
  return p.x < -40 || p.x > W + 40 || p.y > H + 40 || p.y < -60 || p.y + r >= FLOOR - 1;
}

/* ── What a step sounded (games/kit/heard.js; the rope kit's names in games/kit/audio/sounds.json) ── */
export const ROPE_SOUNDS = ['cut', 'gust', 'star', 'eat', 'miss', 'lay'];
/** A rope board's step, by its own counts and phase: a vine cut, a gust, a star (or the 饼's corner)
    caught, the thing eaten or missed, laid again. Used by 喂饼 (bread.js). */
export function ropeSounds(b, a) {
  if (!b || !a) return [];
  const out = [];
  if ((a.moves ?? 0) > (b.moves ?? 0) && ['cut', 'gust'].includes(a.note)) out.push(a.note);
  const stars = (s) => (s.caught ?? []).filter(Boolean).length + (s.piece ? 1 : 0);
  if (a.phase === b.phase && stars(a) > stars(b)) out.push('star');
  if (a.phase !== b.phase) {
    if (a.phase === 'eat') out.push('eat');
    else if (a.phase === 'miss') out.push('miss');
    else if (a.phase === 'play' && b.phase === 'miss') out.push('lay');
  }
  return out;
}
