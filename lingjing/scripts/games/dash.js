// 夺路 · the dash runner (Hanli 10-27: 「调息的不太好玩, 能换成geometry dash那种蹦着躲避障碍的吗」 · 「经典小游戏都可以用,
// 但别凭空编造」 · 「先找开源实现」). The classic one-button auto-runner (Geometry Dash's cube): the runner goes on by itself;
// a press jumps, and holding jumps again each time it lands; a press while touching an orb jumps again in the air; a pad
// throws it high. Spikes, blocks, pits and low ceilings; a touch of anything but a block's top ends the attempt and the
// run starts over (practice: from the last checkpoint passed, the win then a ★1). An attempt counter and a progress bar.
//
// The cube's physics are famidash's (github.com/tfdsoft/famidash, MIT © 2023-2024 TFDSoft: SAUCE/defines/
// physics_table_defines.txt — CUBE_SPEED, JUMP_VEL, CUBE_GRAVITY, CUBE_MAX_FALLSPEED, the yellow pad and orb heights,
// a 15/16-tile cube; SAUCE/gamemodes/gamemode_cube.h — hold buffers the jump on landing, a press on an orb), its px/s
// scaled from a 16 px tile to our 20-unit TILE. Its level format, collision and drawing are ours; none of its art or music.
//
// The beat is the music (the kit has no bed: a looped file could never stay in step through restarts): each level has
// its `bpm`, every thing is laid so the press that clears it falls ON a beat, and the board sounds a kick on each beat
// and a light tick on each off-beat from the same clock the runner moves by — mute silences it with everything else.
//
// A level (games.json rows with id `dash`, one level a row; every text {zh, en}):
//   id, title, book (the line under the title card), say (before the first press), end (the won line), grades {1,2,3}
//   speed   'slow' | 'half' | 'normal' | 'double' | 'triple' (famidash's) or u/s, the first stretch's      bpm   beats a minute
//   len     beats to the end          cps   practice checkpoints, in beats (default: each quarter)
//   things  [[beat, kind, n?], …]: the press for it falls on `beat` —
//     s · ss · sss   one, two or three spikes in a row          b · bb   a block one or two tall to clear
//     pit (n tiles)  a gap in the ground                         ceil (n tiles)  a low roof: stay down (no press) under it
//     pad            a pad on the ground at the beat that throws the runner over a wide pit (no press)
//     orb (n tiles)  a jump, then a press on the orb at its height over a pit n tiles wide
//     gate (speed)   a speed gate (the classic's speed portal): from it on the runner goes at `speed` — a SPEEDS name or u/s — until
//                    the next gate; drawn as a pink arch of chevrons (»» faster, « slower). The beat clock is the music's, so a beat
//                    is the SAME TIME at any speed and only its length in distance changes: `layout` is the one place that maps
//                    beats to distance (stretches, `xAt` / `beatAt` / `speedAt`), every thing is laid by the speed where it
//                    stands, and a checkpoint (an x) knows its speed from there. Keep a gate clear of the things around it.
//     flip ('up' | 'down')  a gravity gate (the classic's gravity portal): 'up' turns gravity over — the runner falls to a roof
//                    that runs from the gate on, runs on it head-up, a press jumps downward, and everything laid there hangs
//                    from the roof (spikes, blocks, pits are gaps in it; no `ceil`) — until a 'down' gate turns it back. The
//                    cube under flipped gravity is famidash's (gamemode_cube.h: the jump, the gravity and the fall cap take their
//                    sign from `currplayer_gravity`; the portal leaves the cube's velocity in the world): here the runner's own
//                    frame stays (h up from the floor it stands on) and the gate mirrors h and vy once; the drawing turns the stretch.
//     rise (n)       a spike that rises out of its vent and sinks again, a cycle of two beats, up for the beat it is laid on
//                    (n 1, default: up when the runner passes, the press falls on its beat as for `s`) or down on it (n 0: run
//                    on through; it was up a beat before and comes up a beat after). Its height is a function of the beat
//                    where the runner stands, so it is where the beat says at each beat — no clock of its own, no randomness.
//     pink           a light orb (famidash's pink): a jump, then a press at its top for a SMALLER jump on, over a pit the
//                    jump alone falls in (drawn pink)
//     blue           a flip orb (famidash's blue): a jump, then a press at its top turns gravity over there — the runner is
//                    thrown to the roof (things after it hang from the roof, as after a 'up' gate) — over a pit a miss falls in.
//                    From a roof, the same turns it back. Gravity is still a function of where the runner is (`roofAt`):
//                    the press is the only way past the pit, so the side it stands on there is the orb's.
//     ship · ufo · wave · cube   a MODE gate (the classic's gamemode portals), drawn as a jade arch with the mode's sign: from
//                    it on the runner moves by that mode (MODES, below) until the next mode gate; 'cube' turns it back:
//                    御叶 ship (a leaf: the book flies a sword only after 筑基) — hold rises, let go sinks; the floor and a roof bound the stretch; touch a side and it ends
//                    踏云 ufo  — each press is a small hop in the air; floor and roof bound it as for the ship
//                    游丝 wave — hold goes up on a diagonal, let go down; a touch of floor, roof, block or spike ends it
//                    In a mode stretch the press is the mode's, not the beat's: its things stand where the runner's middle is
//                    on their beat — spikes `s · ss · sss` on the floor, `col` (n tiles) a column up from the floor, `hang`
//                    (n tiles) one down from the roof (both at one beat: a door). Its gravity flips and speeds as the cube's.
//     mini · big     a SIZE gate (the classic's mini portal): from 'mini' on, the runner is small and moves by the mode's mini
//                    numbers (the cube jumps lower and falls harder, the wave climbs twice as steep) until 'big'.
//   What may stand where is one table (FITS: the cube, the mini cube, a mode stretch); `problems` reads it, and refuses a mode
//   stretch whose doors no runner of that mode can thread.
//   land  the sky's palette (dawn · dusk · jade · mist · moon · star · cave: dash.css), or  backdrop  a picture under worlds/jiuding/art/
//   form  'run' (default) · 'climb': the same run turned on its end — up a cliff face (上崖, 2026-10-31). The rules, the bots and
//         the things are the run's, untouched; only the look turns: the ground is the face on the left, the runner goes up it
//         by itself, a press pushes off the face and the pull brings it back; a spike is a loose rock, a block a ledge to climb
//         over, a pit a stretch of bare rock with no 荆条 to hold; wind and falling grit drift by, drawn only.
// Pure model (newGame / act / tick: the bots and tests); the page is `mount` (its own frame loop, pointer and Space).
import { forInput } from './kit/device.js';
import { dealtNothing, refuseNothing } from './mount.js';

export const TILE = 28; // a cube a little over a tenth of the view: the things read at a glance (10-27 live: 20 was too small)
const K = TILE / 16; // famidash's 16 px tile → ours
export const SPEEDS = { slow: 85.78125 * K, half: 133.8912134 * K, normal: 166.0181582 * K, double: 206.4516129 * K, triple: 249.5126706 * K };
export const JUMP = 333.75 * K; //      JUMP_VEL (u/s, up)
export const GRAV = 1504.6875 * K; //   CUBE_GRAVITY
export const MAXFALL = 360 * K; //      CUBE_MAX_FALLSPEED
export const PAD = 465 * K; //          the yellow pad's height row (sprite_gamemode_adjust_heights, cube)
export const ORB = 333.75 * K; //       the yellow orb's
export const SIZE = 15 * K; //          CUBE_WIDTH / CUBE_HEIGHT 0x0F
export const STEP_MS = 1000 / 60;
const DEAD_MS = 700, READY_MS = 900;
const CEIL_H = 1.25 * TILE; //          a low roof's underside over the ground (the cube passes under; a jump hits it)
export const ROOF = 4.75 * TILE; //            a flipped stretch's corridor: the runner's floor (the roof) to the ground it falls away from
const SPIKE_BOX = { w: 0.36 * TILE, h: 0.55 * TILE }; // a spike's hitbox, centred low (a cube grazes its tip)
export const BLOCK_ON = 0.8 * TILE; //  a block's face past the jump's middle: measured, the on-beat press mid-window at slow … triple (layout)
export const BLUE = 217.5 * K; //       PAD_HEIGHT_BLUE: a flip orb's push, set after the turn — toward the new floor (sprite_loading.h)

/* ── The modes and the mini gate: famidash's, one table ──────────────────────────────────────────────────────────────────────
   github.com/tfdsoft/famidash (MIT): SAUCE/defines/physics_table_defines.txt gives the numbers — two where its `m` flag gives a
   big and a mini one, here [big, mini] — and SAUCE/gamemodes/gamemode_<mode>.h the move; px/s scaled by K as the cube's. Each
   mode's `move` runs once a step (step); `w` · `h` the runner's box (CUBE_WIDTH/HEIGHT 0x0F · 0x08 × 0x07 for every mode
   but the wave's WAVE_WIDTH/HEIGHT 0x08). */
const two = (big, mini = big) => [big * K, mini * K];
const BOX = { w: two(15, 8), h: two(15, 7) };
export const MODES = {
  // gamemode_cube.h: hold jumps on landing (JUMP_VEL, CUBE_GRAVITY, CUBE_MAX_FALLSPEED); a press on an orb jumps again — the
  // light orb's push is the `pink_orb` row of sprite_gamemode_adjust_heights
  cube: { ...BOX, jump: two(333.75, 288.75), grav: two(1504.6875, 1560.9375), fall: two(360), pink: two(228.75, 198.75) },
  // gamemode_ship.h ship_movement: held, the push up is SHIP_GRAVITY_BASE (SHIP_GRAVITY_HOLD_FALL while still falling); let go,
  // the pull down is SHIP_GRAVITY_AFTER_HOLD while still rising, else SHIP_GRAVITY. The speed is held under
  // SHIP_MAX_FALLSPEED_HOLD rising and SHIP_MAX_FALLSPEED falling: the move clamps by two per-frame constants (0x0443, 0x0369)
  // that equal those two at 50 fps — the table's px/s are kept, as for every other number here. ufo_ship_eject: the floor and
  // the roof stop it (no hit).
  ship: { ...BOX, up: two(590.59, 693.55), upFalling: two(738.237, 866.93), down: two(472.472, 554.84), downRising: two(708.708, 832.26), rise: two(213, 250.58), fall: two(170.5, 200.5) },
  // gamemode_ufo.h ufo_movement: UFO_GRAVITY, falling past UFO_MAX_FALLSPEED the pull turns over (common_gravity_routine), a
  // press sets UFO_JUMP_VEL; ufo_ship_eject as the ship's
  ufo: { ...BOX, grav: two(703.125), jump: two(191.25, 168.75), fall: two(187.5, 198.75) },
  // gamemode_wave.h wave_movement: no gravity — up or down at the run's own speed (twice it mini), held up; wave_eject: a
  // touch of floor or roof ends it (no D block here)
  wave: { w: two(8), h: two(8) },
};
export const FLYING = ['ship', 'ufo', 'wave'];
export const isFlying = (mode) => FLYING.includes(mode);
/** The runner's box: its mode's, big or mini. */
export const boxOf = (mode = 'cube', mini = false) => ({ w: MODES[mode].w[mini ? 1 : 0], h: MODES[mode].h[mini ? 1 : 0] });
/* What may stand where (the one table; problems reads it): the cube's things, the mini cube's (its jump is lower — no two-tall
   block, no two spikes or three, no pad or orb: the hand's window over two was a tenth of a second), a mode stretch's. Gates stand anywhere. */
const GATE_KINDS = ['gate', 'flip', 'cube', 'ship', 'ufo', 'wave', 'mini', 'big'];
export const FITS = {
  cube: ['s', 'ss', 'sss', 'b', 'bb', 'pit', 'ceil', 'pad', 'orb', 'rise', 'pink', 'blue'],
  mini: ['s', 'b', 'pit', 'ceil', 'rise'],
  flying: ['s', 'ss', 'sss', 'col', 'hang'],
};
const fitsOf = (mode, mini) => (isFlying(mode) ? FITS.flying : mini ? FITS.mini : FITS.cube);

export const W = 360;
export const H = 200;
export const GROUND = 160; //            the ground's top on the screen
export const ROOFY = GROUND - ROOF; //   a flipped stretch's roof, its underside on the screen
export const RX = 96; //                 where the runner stands on the screen; the world scrolls under it
// The climb (form 'climb'): a standing board; the face's line at FACE from the left, the runner's foot at RY from the top.
export const CW = 220, CH = 360, FACE = 70, RY = 296;
export const isClimb = (L) => L?.form === 'climb';

export const meta = {
  pause: true,
  id: 'dash',
  beat: 'mount',
  sounds: ['start', 'jump', 'die', 'beat', 'off', 'pad', 'orb', 'cp'],
  name: { zh: '夺路', en: 'Breakaway' },
  how: { zh: '冲到底。点一下就跳，按住落地再跳；碰到刺、撞到墙、掉进坑，从头再来。', en: 'Reach the end. Tap to jump; hold to jump again on landing. Touch a spike, a wall or a pit and it starts over.' },
  restart: (s) => Boolean(s && !s.won && (s.attempt > 1 || s.x > 0)),
};

export const T = {
  zh: { attempt: '第 {n} 次', practice: '练习', practiceOn: '练习中', go: '点一下，冲', won: '到了。', dead: '碰上了——再来。', hint: { desk: '点 / 空格 跳 · 按住连跳', touch: '点一下跳 · 按住连跳' }, restart: '从头',
    modes: { ship: { desk: '御叶：按住上升 · 松开下沉', touch: '御叶：按住上升 · 松开下沉' }, ufo: { desk: '踏云：点一下，轻轻一跃', touch: '踏云：点一下，轻轻一跃' }, wave: { desk: '游丝：按住斜上 · 松开斜下', touch: '游丝：按住斜上 · 松开斜下' } } },
  en: { attempt: 'Attempt {n}', practice: 'Practice', practiceOn: 'Practising', go: 'Tap to go', won: 'Through.', dead: 'Hit — again.', hint: { desk: 'Click / Space to jump · hold to keep jumping', touch: 'Tap to jump · hold to keep jumping' }, restart: 'Restart',
    modes: { ship: { desk: 'Sword: hold to rise · let go to sink', touch: 'Sword: hold to rise · let go to sink' }, ufo: { desk: 'Cloud: each press, a small hop', touch: 'Cloud: each tap, a small hop' }, wave: { desk: 'Thread: hold to climb · let go to dive', touch: 'Thread: hold to climb · let go to dive' } } },
};

/* ── The level, laid out once ─────────────────────────────────────────────────────────────── */

const speedOf = (L) => (typeof L.speed === 'number' ? L.speed : SPEEDS[L.speed] ?? SPEEDS.normal);
export const airtime = (v = JUMP, g = GRAV) => (2 * v) / g;

/** The beat clock (the one place that maps beats to distance): the level's stretches, each from a speed gate to the next. A beat
    is the same time at any speed (the music's), so a stretch's beat is `v·60/bpm` long in distance. */
function stretchesOf(L, v0, bpm) {
  const gates = (L.things ?? []).filter(([, k]) => k === 'gate').map(([b, , n]) => ({ b, v: speedOf({ speed: n }) })).sort((a, c) => a.b - c.b);
  const out = [{ b: 0, x: 0, v: v0, bu: (v0 * 60) / bpm }];
  for (const g of gates) { const p = out[out.length - 1]; out.push({ b: g.b, x: p.x + (g.b - p.b) * p.bu, v: g.v, bu: (g.v * 60) / bpm }); }
  return out;
}

/** The level as things in the world: x in units from the start; spikes, blocks, pits, roofs, pads, orbs, risers, gates; its end.
    Each carries `roof` (laid on a flipped stretch's roof). `spans` is for `problems`: where each thing and gate stands. */
export function layout(L) {
  const v0 = speedOf(L), bpm = L.bpm ?? 120, st = stretchesOf(L, v0, bpm);
  const at = (arr, k, key) => { let i = 0; while (i + 1 < arr.length && arr[i + 1][key] <= k) i++; return arr[i]; };
  const xAt = (b) => { const t = at(st, b, 'b'); return t.x + (b - t.b) * t.bu; };
  const beatAt = (x) => { const t = at(st, x, 'x'); return t.b + (x - t.x) / t.bu; };
  const speedAt = (x) => at(st, x, 'x').v;
  const out = { v: v0, xAt, beatAt, speedAt, spikes: [], blocks: [], pits: [], ceils: [], pads: [], orbs: [], risers: [], gates: [], turns: [], roofs: [], spans: [], modes: [], sizes: [], flights: [], gravity: [] };
  const sorted = [...(L.things ?? [])].sort((a, c) => a[0] - c[0]);
  // the mode and size gates first: the stretch a thing stands in decides how it is laid (modeAt · miniAt)
  for (const [b, kind] of sorted) {
    const x = xAt(b), i = out.sizes.at(-1)?.mini ? 1 : 0, C = MODES.cube;
    // into the wave from the cube, the gate stands at the top of the jump pressed on its beat: the wave may touch no floor
    if (MODES[kind]) out.modes.push({ x: kind === 'wave' && (out.modes.at(-1)?.to ?? 'cube') === 'cube' ? x + speedAt(x) * (C.jump[i] / C.grav[i]) : x, to: kind });
    else if (kind === 'mini' || kind === 'big') out.sizes.push({ x, mini: kind === 'mini' });
  }
  const modeAt = (x) => out.modes.filter((g) => g.x <= x).at(-1)?.to ?? 'cube';
  const miniAt = (x) => out.sizes.filter((g) => g.x <= x).at(-1)?.mini ?? false;
  Object.assign(out, { modeAt, miniAt });
  // a mode stretch's corridor: from its gate to the next mode gate (drawn with a roof; problems reads its doors)
  out.modes.forEach((g, i) => { if (isFlying(g.to)) out.flights.push({ x0: g.x, x1: out.modes[i + 1]?.x ?? Infinity, mode: g.to }); });
  // then gravity: the gravity gates and the flip orbs, in order — which stretch is on the roof decides each thing's `roof`. A
  // flip orb turns it where it hangs (the top of the jump laid on its beat), the press being the only way on (its pit).
  for (const [b, kind, n = 'up'] of sorted) {
    if (kind === 'flip') out.gravity.push({ x: xAt(b), gate: true, to: n !== 'down' });
    else if (kind === 'blue') out.gravity.push({ x: xAt(b) + speedAt(xAt(b)) * (JUMP / GRAV), gate: false });
  }
  out.gravity.sort((a, c) => a.x - c.x);
  let from = null;
  for (const t of out.gravity) {
    if (!t.gate) t.to = from === null; // a flip orb turns whichever way it finds
    if (t.gate) out.turns.push(t);
    if (t.to && from === null) from = t.x; else if (!t.to && from !== null) { out.roofs.push({ x0: from, x1: t.x }); from = null; }
  }
  if (from !== null) out.roofs.push({ x0: from, x1: Infinity });
  const roofAt = (x) => out.roofs.some((r) => x >= r.x0 && x < r.x1);
  out.roofAt = roofAt;
  for (const [b, kind, n = 1] of L.things ?? []) {
    const x0 = xAt(b), v = speedAt(x0), roof = roofAt(x0), mode = modeAt(x0), mini = miniAt(x0), P = MODES.cube, i = mini ? 1 : 0;
    // the press at x0: the runner's left edge leaves there; the jump's middle is half its run further on (the mini cube's own jump)
    const box = boxOf(mode, mini), D = v * (mini ? airtime(P.jump[1], P.grav[1]) : airtime()), m = x0 + box.w / 2 + D / 2;
    const put = (list, o) => list.push({ ...o, roof });
    const span = (a, z) => out.spans.push({ kind, b, a, z, roof });
    if (!GATE_KINDS.includes(kind) && !Object.values(FITS).some((k) => k.includes(kind))) throw new Error(`dash: unknown thing ${kind}`);
    if (!GATE_KINDS.includes(kind) && !fitsOf(mode, mini).includes(kind)) continue; // nothing laid where it cannot stand (problems names it)
    if (isFlying(mode) && !GATE_KINDS.includes(kind)) { layFlying(out, { kind, n, b, roof, c: x0 + box.w / 2, w: box.w }); continue; }
    if (/^s+$/.test(kind)) { const k = kind.length; for (let j = 0; j < k; j++) put(out.spikes, { x: m - (k * TILE) / 2 + j * TILE }); span(x0, m + D / 2 + (k * TILE) / 2); }
    // a block is met face first: the cube must be at its top when its leading edge reaches the face, so the block stands
    // BLOCK_ON past the jump's middle — the on-beat press then sits mid-window (a two-tall block's is ~130 ms; laid at the
    // middle, the on-beat press hit its face at every speed under triple: realm pass stage two, 2026-12-11)
    else if (kind === 'b' || kind === 'bb') { put(out.blocks, { x: m - TILE / 2 + BLOCK_ON, w: TILE, h: kind === 'bb' ? 2 * TILE : TILE }); span(x0, m + D / 2 + TILE + BLOCK_ON); }
    else if (kind === 'pit') { put(out.pits, { x: m - (n * TILE) / 2, w: n * TILE }); span(x0, m + D / 2 + (n * TILE) / 2); }
    else if (kind === 'ceil') { put(out.ceils, { x: x0, w: n * TILE }); span(x0, x0 + n * TILE); }
    else if (kind === 'rise') { put(out.risers, { x: m - TILE / 2, b, phase: n === 0 ? 1 : 0 }); span(x0, m + D / 2 + TILE); }
    else if (kind === 'pad') { const Dp = v * airtime(PAD), w = Math.max(TILE, Math.floor(Dp / TILE - 1.5) * TILE); put(out.pads, { x: x0 + SIZE / 2 - TILE / 2, w: TILE }); put(out.pits, { x: x0 + SIZE + Dp / 2 - w / 2, w }); span(x0, x0 + SIZE + Dp / 2 + w / 2 + Dp / 2); }
    else if (kind === 'orb' || kind === 'pink') {
      // the jump at x0, the orb at its top (a press there jumps again: a yellow orb as high as a jump, a pink one lower), a pit
      // under both arcs
      const push = kind === 'orb' ? ORB : P.pink[0];
      const apexX = x0 + v * (JUMP / GRAV), apexH = (JUMP * JUMP) / (2 * GRAV);
      put(out.orbs, { x: apexX + SIZE / 2, h: apexH + SIZE / 2, kind: kind === 'orb' ? 'yellow' : 'pink' });
      // the second arc, from the orb's height: it lands well past where one jump would
      const t2 = (push + Math.sqrt(push * push + 2 * GRAV * apexH)) / GRAV, landX = apexX + v * t2;
      // the pit runs to where that arc lands, short of it by half a tile (a yellow orb's) or, the light orb's being short, past it
      // by half the runner (a pit is fallen into only when all the runner is over it: ending sooner, the jump alone fell short
      // of a death — measured, it reached the far edge still above the pit's bottom)
      const from = x0 + SIZE + TILE * 0.5, to = kind === 'orb' ? landX - TILE * 0.5 : landX + SIZE / 2;
      put(out.pits, { x: from, w: Math.max(TILE, to - from) });
      span(x0, landX + D / 2);
    }
    else if (kind === 'blue') {
      // the jump at x0, the orb at its top: a press there turns gravity (out.gravity above); under it a pit a jump alone lands in
      const apexX = x0 + v * (JUMP / GRAV), apexH = (JUMP * JUMP) / (2 * GRAV), from = x0 + SIZE + TILE * 0.5;
      put(out.orbs, { x: apexX + SIZE / 2, h: apexH + SIZE / 2, kind: 'blue' });
      put(out.pits, { x: from, w: x0 + D + SIZE + 1.5 * TILE - from });
      span(x0, x0 + D + SIZE + 1.5 * TILE);
    }
    else if (kind === 'gate') out.gates.push({ x: x0, v, up: v > speedAt(x0 - 1) });
    // flip · mode · size gates: laid above
  }
  out.end = xAt(L.len ?? 32);
  out.cps = (L.cps ?? [0.25, 0.5, 0.75].map((k) => Math.round(k * (L.len ?? 32)))).map(xAt);
  return out;
}

/** A mode stretch's thing (layout): it stands where the runner's middle is on its beat (`c`) — spikes on the floor, a column up
    from it (`col`), a column down from the roof (`hang`: it hangs from the side the floor is not). */
function layFlying(out, { kind, n, b, roof, c, w }) {
  const k = /^s+$/.test(kind) ? kind.length : 1, half = (k * TILE) / 2;
  if (/^s+$/.test(kind)) for (let j = 0; j < k; j++) out.spikes.push({ x: c - half + j * TILE, roof });
  else out.blocks.push({ x: c - TILE / 2, w: TILE, h: n * TILE, roof: kind === 'hang' ? !roof : roof });
  out.spans.push({ kind, b, a: c - half - w, z: c + half, roof });
}

/** What is wrong with a level's laying (empty: nothing): a gate (speed, gravity, mode or size) sits in the clear — nothing laid
    within a jump of it, more after a gravity, mode or size gate (the runner settles first); a flipped stretch holds no `ceil`,
    is on no climb, and ends turned back; every flip turns something; a riser overlaps no other thing's press and landing; each
    thing stands where FITS lets it; a mode or size gate is on no climb, and the level ends as the cube; a mode stretch's doors
    can be threaded (doorProblems). Read by the tests, so a level that breaks them fails by name. */
export function problems(L) {
  const lay = layout(L), bad = [], at = (x) => Math.round(lay.beatAt(x) * 100) / 100;
  const gates = [...lay.gates.map((g) => ({ ...g, what: 'speed' })), ...lay.turns.map((g) => ({ ...g, v: lay.speedAt(g.x), what: 'flip' })),
    ...lay.modes.map((g) => ({ ...g, v: lay.speedAt(g.x), what: 'mode' })), ...lay.sizes.map((g) => ({ ...g, v: lay.speedAt(g.x), what: 'size' }))];
  // a thing after a gate wants a moment to settle (a flip: the fall to the roof); a thing before it, its landing and a breath
  const tooNear = (g, sp) => (g.x < sp.a ? sp.a - g.x < g.v * (g.what === 'speed' ? 0.6 : 1.1) : g.x < sp.z + lay.speedAt(g.x - 1) * 0.25);
  for (const g of gates) for (const sp of lay.spans) if (tooNear(g, sp)) bad.push(`${g.what} gate at ${at(g.x)} is too near ${sp.kind} at ${sp.b}`);
  // a riser is read alone: nothing laid across the press that clears it and its landing
  for (const r of lay.spans.filter((x) => x.kind === 'rise')) for (const o of lay.spans) if (o !== r && o.a < r.z && r.a < o.z) bad.push(`rise at ${r.b} overlaps ${o.kind} at ${o.b}`);
  for (const c of lay.ceils) if (c.roof) bad.push(`ceil at ${at(c.x)} on a flipped stretch`);
  if (lay.roofs.some((r) => r.x1 === Infinity)) bad.push('the level ends on its roof');
  if (isClimb(L) && lay.gravity.length) bad.push('a flip on a climb');
  if (isClimb(L) && (lay.modes.length || lay.sizes.length)) bad.push('a mode or size gate on a climb');
  if (lay.modeAt(lay.end) !== 'cube') bad.push(`the level ends as the ${lay.modeAt(lay.end)}`);
  let on = false;
  for (const t of lay.gravity) { if (t.to === on) bad.push(`a flip that turns nothing at ${at(t.x)}`); on = t.to; }
  for (const [b, kind] of L.things ?? []) {
    const x = lay.xAt(b), mode = lay.modeAt(x), mini = lay.miniAt(x);
    if (!GATE_KINDS.includes(kind) && !fitsOf(mode, mini).includes(kind)) bad.push(`${kind} at ${b} in a ${mini ? 'mini ' : ''}${mode} stretch`);
  }
  return [...bad, ...doorProblems(lay)];
}

/** A mode stretch no runner of its mode can thread (problems): each door — the room left between what stands up from the floor
    and what hangs from the roof where something stands — must hold the runner with a little to spare (the wave touches
    nothing, so it wants more), and the runner must be able to climb or drop from one door to the next at its mode's fastest
    (the ship's caps, half a ufo hop a second up and its fall cap down, the wave's diagonal). Read from the floor of each
    door's own side (gravity may turn inside a stretch). */
const SPARE = { ship: 0.2 * TILE, ufo: 0.35 * TILE, wave: 0.5 * TILE };
function doorProblems(lay) {
  const bad = [];
  for (const f of lay.flights) {
    let from = null;
    for (const d of doorsOf(lay, f)) {
      const mini = lay.miniAt(d.x0), box = boxOf(f.mode, mini), i = mini ? 1 : 0, beat = Math.round(lay.beatAt(d.x0) * 100) / 100;
      const room = d.hi - d.lo - box.h;
      if (room < SPARE[f.mode]) { bad.push(`${f.mode} door at ${beat}: ${Math.round(room)} units of room`); from = null; continue; }
      if (from) {
        const sec = (d.x0 - from.x1) / lay.speedAt(d.x0), v = lay.speedAt(d.x0) * (mini ? 2 : 1), M = MODES[f.mode];
        const up = f.mode === 'ship' ? M.rise[i] : f.mode === 'ufo' ? M.jump[i] / 2 : v, down = f.mode === 'ship' || f.mode === 'ufo' ? M.fall[i] : v;
        const reach = [from.lo - down * sec, from.hi - box.h + up * sec];
        if (reach[1] < d.lo || reach[0] > d.hi - box.h) bad.push(`${f.mode} door at ${beat}: out of reach of the one before`);
      }
      from = d;
    }
  }
  return bad;
}
/** A mode stretch's doors, in order: where something stands up from its floor or hangs from its roof, the band [lo, hi] left
    for the runner's box between them (things that overlap along the run are one door: the room all of them leave). Read by
    doorProblems and by the bot (it steers for the middle of the next one). */
export function doorsOf(lay, f) {
  const doors = [], near = (x) => x >= f.x0 && x < f.x1;
  for (const k of lay.spikes) if (near(k.x)) doors.push({ x0: k.x, x1: k.x + TILE, ...sideBand(lay, k, SPIKE_BOX.h) });
  for (const b of lay.blocks) if (near(b.x)) doors.push({ x0: b.x, x1: b.x + b.w, ...sideBand(lay, b, b.h) });
  doors.sort((a, c) => a.x0 - c.x0);
  const merged = [];
  for (const d of doors) {
    const p = merged.at(-1);
    if (p && d.x0 < p.x1) Object.assign(p, { x1: Math.max(p.x1, d.x1), lo: Math.max(p.lo, d.lo), hi: Math.min(p.hi, d.hi) });
    else merged.push({ ...d });
  }
  return merged;
}
/** The band [lo, hi] a runner's box may take beside a thing of height `h` (in the frame of the floor where it stands: up
    from the floor if it stands there, down from the roof if it hangs). */
function sideBand(lay, thing, h) {
  const own = thing.roof === lay.roofAt(thing.x);
  return own ? { lo: h, hi: ROOF } : { lo: 0, hi: ROOF - h };
}

/* ── The game ─────────────────────────────────────────────────────────────────────────────── */

export function newGame(seed, _level = 1, deal = {}) {
  const level = deal?.levels?.[0] ?? deal?.level ?? null;
  if (!level?.things) return { seed: String(seed), live: false, won: false, phase: 'empty', level: null };
  return {
    seed: String(seed), level, lay: layout(level), live: true, won: false, grade: null, stars: 0,
    phase: 'ready', first: true, t: 0, clock: 0, acc: 0, x: 0, h: 0, vy: 0, grounded: true, holding: false, pressed: false,
    attempt: 1, deaths: 0, practice: false, cp: 0, cpAt: 0, best: 0, spin: 0, jumps: 0, pads: 0, orbs: 0, beat: 0, off: 0, deadAt: null,
    flip: false, gates: 0, flips: 0, // flip: gravity turned over (h is then up from the roof the runner stands on)
    // the mode and size where it is (flat scalars: the bot's search copies a state shallowly); the orb last pressed (famidash's
    // `activesprites_activated`: an orb answers once a pass); the height a mode stretch's checkpoint was passed at
    mode: 'cube', mini: false, orbUsed: -1, cpH: 0,
  };
}

function restartAt(s, x, h = 0) {
  // where it stands tells its speed, gravity, mode and size (the layout's stretches, roofs, mode and size gates), so a
  // checkpoint restores them all — in a mode stretch at the height it passed the checkpoint at (a wave on the floor would end)
  const mode = s.lay.modeAt(x), fly = isFlying(mode);
  Object.assign(s, { phase: 'ready', t: 0, x, h: fly ? h : 0, vy: 0, grounded: !fly, pressed: false, spin: 0, flip: s.lay.roofAt(x), beat: Math.floor(s.lay.beatAt(x)), off: Math.floor(s.lay.beatAt(x)),
    mode, mini: s.lay.miniAt(x), orbUsed: -1 });
  return s;
}

const VERBS = {
  hold(s) {
    if (s.phase === 'ready') { s.phase = 'play'; s.t = 0; s.first = false; s.holding = true; return s; } // the first tap starts the run
    if (s.phase !== 'play') return s.holding ? null : (s.holding = true, s);
    if (s.holding) return null;
    s.holding = true; s.pressed = true;
    return s;
  },
  release(s) { if (!s.holding) return null; s.holding = false; return s; },
  restart(s) { if (s.won) return null; s.attempt += 1; s.practice = false; s.cpAt = 0; return restartAt(s, 0); },
  practice(s) { if (s.won) return null; s.practice = !s.practice; s.cpAt = 0; s.attempt += 1; return restartAt(s, 0); },
};

/** An act: { g: 'hold' | 'release' | 'restart' | 'practice' }. */
export function act(state, data = {}) {
  if (!state?.live || state.won) return { state, won: false, refused: true };
  const next = VERBS[data.g]?.(state, data);
  if (!next) return { state, won: false, refused: data.g !== 'release' };
  return { state: next, won: false };
}

const overlap = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;
const overPit = (s, x) => s.lay.pits.some((p) => p.roof === s.flip && x >= p.x && x + boxOf('cube', s.mini).w <= p.x + p.w);

/** A riser's height, 0 sunk … 1 up, at beat u: a two-beat cycle, up on the beat it is laid on (phase 0) or down on it (phase 1). */
export function risen(u, b, phase = 0) {
  const f = (((u - b - phase) % 2) + 2) % 2, d = Math.min(Math.abs(f - 0.5), 2 - Math.abs(f - 0.5)), k = Math.max(0, Math.min(1, (0.75 - d) / 0.5));
  return k * k * (3 - 2 * k);
}

/** A gravity gate: the runner keeps its place on the screen and its velocity in the world, and falls the other way (the frame mirrors). */
function turn(s, to) {
  s.h = ROOF - boxOf(s.mode, s.mini).h - s.h; s.vy = -s.vy; s.flip = to; s.grounded = false; s.flips += 1;
}
/** A mode gate (famidash sprite_loading.h spcl_shipufo · spcl_cube): into the ship or the ufo from another mode the speed up or
    down halves; into the cube from the wave it stops. */
function enter(s, to) {
  if (to === s.mode) return;
  if (to === 'ship' || to === 'ufo') s.vy /= 2;
  if (to === 'cube' && s.mode === 'wave') s.vy = 0;
  s.mode = to; s.grounded = false; s.spin = 0; s.gates += 1;
}

function die(s) {
  s.phase = 'dead'; s.t = 0; s.deaths += 1; s.deadAt = { x: s.x, h: s.h }; s.holding = s.holding && true; s.pressed = false;
  s.best = Math.max(s.best, s.x / s.lay.end);
}

/* The moves, one a mode (MODES has their numbers): each sets the speed up or down for this step from the press and the hold. */
const MOVES = {
  // a pad under the cube throws it; holding (or a press) on the ground jumps; a press on an orb jumps again (a flip orb turns
  // gravity and throws it toward the new floor); in the air it falls, spinning
  cube(s, L, dt) {
    const i = s.mini ? 1 : 0, M = MODES.cube, box = boxOf('cube', s.mini);
    const orb = !s.grounded && s.pressed ? L.orbs.findIndex((o, j) => j !== s.orbUsed && o.roof === s.flip && Math.abs(s.x + box.w / 2 - o.x) < TILE * 0.9 && Math.abs(s.h + box.h / 2 - o.h) < TILE * 0.9) : -1;
    if (s.grounded && L.pads.some((p) => overlap(s.x, s.x + box.w, p.x, p.x + p.w))) { s.vy = PAD; s.grounded = false; s.pads += 1; }
    else if (s.grounded && (s.holding || s.pressed)) { s.vy = M.jump[i]; s.grounded = false; s.jumps += 1; }
    else if (orb >= 0) {
      const o = L.orbs[orb];
      s.orbUsed = orb; s.orbs += 1;
      if (o.kind === 'blue') { turn(s, !s.flip); s.vy = -BLUE; } else s.vy = o.kind === 'pink' ? M.pink[i] : ORB;
    }
    s.pressed = false;
    if (!s.grounded) { s.vy = Math.max(-M.fall[i], s.vy - M.grav[i] * dt); s.spin += 330 * dt; }
  },
  ship(s, L, dt) {
    const i = s.mini ? 1 : 0, M = MODES.ship, falling = s.vy < 0;
    const a = s.holding ? (falling ? M.upFalling[i] : M.up[i]) : -(falling ? M.down[i] : M.downRising[i]);
    s.vy = Math.max(-M.fall[i], Math.min(M.rise[i], s.vy + a * dt));
    s.pressed = false;
  },
  ufo(s, L, dt) {
    const i = s.mini ? 1 : 0, M = MODES.ufo;
    s.vy += (s.vy < -M.fall[i] ? 1 : -1) * M.grav[i] * dt;
    if (s.pressed) { s.vy = M.jump[i]; s.jumps += 1; }
    s.pressed = false;
  },
  wave(s, L) {
    s.vy = (s.holding ? 1 : -1) * L.speedAt(s.x) * (s.mini ? 2 : 1);
    s.pressed = false;
  },
};

/** The cube's floor (the ground, none over a pit, and the blocks' tops, landed on from above) and what ends its attempt — a
    block's side, a spike, a riser, a low roof, the pit's bottom. True when it ended. */
function cubeBounds(s, L, h0, u) {
  const box = boxOf('cube', s.mini);
  let floor = overPit(s, s.x) ? -Infinity : 0;
  for (const b of L.blocks) if (b.roof === s.flip && overlap(s.x, s.x + box.w, b.x, b.x + b.w) && h0 >= b.h - 1) floor = Math.max(floor, b.h);
  if (s.h <= floor && s.vy <= 0) { s.h = floor; s.vy = 0; if (!s.grounded) s.spin = Math.round(s.spin / 90) * 90; s.grounded = true; }
  else if (s.h > floor) s.grounded = false;
  const spikeX = (k) => overlap(s.x, s.x + box.w, k.x + (TILE - SPIKE_BOX.w) / 2, k.x + (TILE + SPIKE_BOX.w) / 2);
  for (const b of L.blocks) if (b.roof === s.flip && overlap(s.x, s.x + box.w, b.x, b.x + b.w) && s.h < b.h - 1) return true;
  for (const k of L.spikes) if (k.roof === s.flip && spikeX(k) && s.h < SPIKE_BOX.h) return true;
  for (const k of L.risers) if (k.roof === s.flip && spikeX(k) && s.h < SPIKE_BOX.h * risen(u, k.b, k.phase)) return true;
  for (const c of L.ceils) if (c.roof === s.flip && overlap(s.x, s.x + box.w, c.x, c.x + c.w) && s.h + box.h > CEIL_H) return true;
  return s.h < -TILE * 2;
}
/** A mode stretch's floor and roof, and what ends its attempt. The ship and the ufo stand on the floor and a column's top and
    stop under the roof and a hanging column (ufo_ship_eject); their sides, and spikes, end it. The wave touches nothing:
    floor, roof, a column or a spike ends it (wave_eject). Each thing in the runner's own frame: up from the floor it stands on,
    or down from the roof if it hangs from the other side. True when it ended. */
function flyBounds(s, L, h0) {
  const box = boxOf(s.mode, s.mini), wave = s.mode === 'wave', top0 = h0 + box.h, x1 = s.x + box.w;
  const band = (thing, h) => (thing.roof === s.flip ? [0, h] : [ROOF - h, ROOF]);
  let floor = 0, roof = ROOF;
  for (const b of L.blocks) {
    if (!overlap(s.x, x1, b.x, b.x + b.w)) continue;
    const [lo, hi] = band(b, b.h);
    if (lo === 0 && h0 >= hi - 1) floor = Math.max(floor, hi);
    else if (hi === ROOF && top0 <= lo + 1) roof = Math.min(roof, lo);
  }
  if (wave) { if (s.h < 0 || s.h + box.h > ROOF) return true; }
  else if (s.h <= floor && s.vy <= 0) { s.h = floor; s.vy = 0; s.grounded = true; }
  else if (s.h + box.h >= roof && s.vy >= 0) { s.h = roof - box.h; s.vy = 0; s.grounded = false; }
  else s.grounded = false;
  const top = s.h + box.h, slack = wave ? 0 : 1; // the ship and ufo may rest on a column's top, or under a hanging one
  for (const b of L.blocks) if (overlap(s.x, x1, b.x, b.x + b.w)) { const [lo, hi] = band(b, b.h); if (overlap(s.h + slack, top - slack, lo, hi)) return true; }
  for (const k of L.spikes) if (overlap(s.x, x1, k.x + (TILE - SPIKE_BOX.w) / 2, k.x + (TILE + SPIKE_BOX.w) / 2)) { const [lo, hi] = band(k, SPIKE_BOX.h); if (overlap(s.h, top, lo, hi)) return true; }
  return false;
}

function step(s) {
  const dt = STEP_MS / 1000, L = s.lay;
  s.clock += STEP_MS; s.t += STEP_MS;
  if (s.phase === 'dead') {
    if (s.t >= DEAD_MS) {
      if (s.practice) { s.attempt += 1; restartAt(s, s.cpAt, s.cpH); s.phase = 'play'; }
      else s.phase = 'lost';
    }
    return;
  }
  if (s.phase === 'ready') { if (!s.first && s.t >= READY_MS) s.phase = 'play'; return; }
  if (s.phase !== 'play') return;
  const x0 = s.x;
  MOVES[s.mode](s, L, dt);
  let h0 = s.h; // after the move: a flip orb has turned the frame
  s.x += L.speedAt(x0) * dt;
  s.h += s.vy * dt;
  const crossed = (g) => x0 < g.x && s.x >= g.x;
  for (const g of L.gates) if (crossed(g)) s.gates += 1;
  for (const g of L.turns) if (crossed(g) && g.to !== s.flip) { turn(s, g.to); h0 = s.h; }
  for (const g of L.modes) if (crossed(g)) enter(s, g.to);
  for (const g of L.sizes) if (crossed(g) && g.mini !== s.mini) { s.mini = g.mini; s.gates += 1; }
  const u = L.beatAt(s.x);
  if (isFlying(s.mode) ? flyBounds(s, L, h0) : cubeBounds(s, L, h0, u)) return die(s);
  // the beat: a kick on each, a tick on each off-beat, by where the runner is (so a restart keeps the step)
  const b = Math.floor(u), o = Math.floor(u + 0.5);
  if (b > s.beat) s.beat = b;
  if (o > s.off) s.off = o;
  // a checkpoint is passed standing (the cube) or anywhere in a mode stretch, at the height it was passed
  if (s.practice) for (const c of L.cps) if (crossed({ x: c }) && (s.grounded || isFlying(s.mode))) { s.cpAt = c; s.cpH = isFlying(s.mode) ? s.h : 0; }
  s.best = Math.max(s.best, s.x / L.end);
  if (s.x >= L.end) {
    s.x = L.end; s.phase = 'won'; s.won = true; s.live = false; s.holding = false; s.best = 1;
    s.stars = s.practice ? 1 : s.attempt <= 3 ? 3 : s.attempt <= 8 ? 2 : 1;
    s.grade = s.level.grades?.[s.stars] ?? (s.stars === 3 ? 'clean' : 'through');
  }
}

/** Run the world on by `ms` (any clock: a fixed 1/60 s step inside). */
export function tick(state, ms) {
  if (!state?.live || state.won) return state;
  state.acc += ms;
  while (state.acc >= STEP_MS && !state.won) { state.acc -= STEP_MS; step(state); }
  return state;
}

/** Tried and tried: the page may offer its 「算了，往下走」 (stuck.js). */
export const stuck = (s) => (s?.attempt ?? 0) >= 8;
export const progress = (s) => Math.max(0, Math.min(1, s.x / s.lay.end));

/** What a stretch of play sounded (games/kit/heard.js), read off its counts. */
export const soundSnap = (s) => ({ live: s.phase === 'play', jumps: s.jumps, deaths: s.deaths, beat: s.beat, off: s.off, pads: s.pads, orbs: s.orbs, gates: s.gates, flips: s.flips, cpAt: s.cpAt, attempt: s.attempt });
export function sounds(b, a) {
  if (!b || !a) return [];
  const out = [];
  if (!b.live && a.live && a.attempt === 1) out.push('start');
  if (a.deaths > b.deaths) return [...out, 'die'];
  if (a.jumps > b.jumps) out.push('jump');
  if (a.pads > b.pads) out.push('pad');
  if (a.orbs > b.orbs) out.push('orb');
  if (a.gates > b.gates) out.push('pad'); //   a speed gate whooshes (the pad's sound) · a gravity gate chimes (the orb's)
  if (a.flips > b.flips) out.push('orb');
  if (a.beat > b.beat && a.live) out.push('beat');
  else if (a.off > b.off && a.live) out.push('off');
  if (a.cpAt > b.cpAt) out.push('cp');
  return out;
}

/* ── The page ─────────────────────────────────────────────────────────────────────────────── */

const fmt = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0);
const esc = (v) => String(v ?? '').replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);
const tr = (o, lang) => (o ? o[lang] ?? o.zh ?? '' : '');
const world = (path) => new URL(`../../worlds/jiuding/art/${path}`, import.meta.url).href;
export const LANDS = ['dawn', 'dusk', 'jade', 'mist', 'moon', 'star', 'cave'];
const landOf = (L) => (LANDS.includes(L?.land) ? L.land : 'dusk');

/* ── The look: flat comic shapes drawn here (Hanli 10-28: 「做成漫画风格就行. 背景简单一些. 现在障碍物看不清」) ──────────────
   One calm sky per land (dash.css's [data-land] palette) and one faint far ridge; the things in bold black outlines and
   flat cel shades: what kills is always the one red (spikes, a roof's underside), what carries is solid ground (blocks
   in the ground's colours), the pad yellow, the orb cyan, the runner a white 灵珠. Every shape covers its hitbox:
   a spike's triangle holds SPIKE_BOX, a block is its square, a pad its tile, an orb's ring its reach. */
const SPIKE = { half: 0.46 * TILE, tall: 0.94 * TILE }; // the drawn triangle: SPIKE_BOX's corners lie inside it
export const spikeHolds = () => SPIKE.half * (1 - SPIKE_BOX.h / SPIKE.tall) >= SPIKE_BOX.w / 2;
const ORB_R = 0.42 * TILE, ORB_REACH = 0.9 * TILE, TRAIL = 5;

function spikeSvg(k) {
  const c = k.x + TILE / 2, l = c - SPIKE.half, r = c + SPIKE.half, top = GROUND - SPIKE.tall;
  return `<g class="g-dash-spike"><path class="g-dash-spike-lit" d="M${fmt(l)} ${GROUND}L${fmt(c)} ${fmt(top)}L${fmt(r)} ${GROUND}Z"/>`
    + `<path class="g-dash-spike-shade" d="M${fmt(c)} ${fmt(top)}L${fmt(r)} ${GROUND}L${fmt(c + 1)} ${GROUND}Z"/>`
    + `<path class="g-dash-spike-glint" d="M${fmt(c - 2.2)} ${fmt(top + 7)}L${fmt(l + 6)} ${GROUND - 4}"/>`
    + `<path class="g-dash-ink" d="M${fmt(l)} ${GROUND}L${fmt(c)} ${fmt(top)}L${fmt(r)} ${GROUND}Z"/></g>`;
}
function blockSvg(b) {
  const n = Math.round(b.h / TILE);
  return Array.from({ length: n }, (_, i) => {
    const y0 = GROUND - (i + 1) * TILE;
    return `<g class="g-dash-block"><rect class="g-dash-block-face" x="${fmt(b.x)}" y="${fmt(y0)}" width="${TILE}" height="${TILE}"/>`
      + `<rect class="g-dash-block-shade" x="${fmt(b.x)}" y="${fmt(y0 + TILE * 0.72)}" width="${TILE}" height="${fmt(TILE * 0.28)}"/>`
      + (i === n - 1 ? `<rect class="g-dash-lip" x="${fmt(b.x)}" y="${fmt(y0)}" width="${TILE}" height="4"/>` : '')
      + `<rect class="g-dash-block-inset" x="${fmt(b.x + 6)}" y="${fmt(y0 + 7)}" width="${TILE - 12}" height="${TILE - 13}" rx="2"/>`
      + `<rect class="g-dash-ink" x="${fmt(b.x)}" y="${fmt(y0)}" width="${TILE}" height="${TILE}" rx="1.5"/></g>`;
  }).join('');
}
function padSvg(p) {
  const l = p.x, r = p.x + TILE, c = p.x + TILE / 2, hy = GROUND - TILE * 0.3;
  return `<g class="g-dash-pad"><g class="g-dash-pulse"><path class="g-dash-pad-ray" d="M${fmt(c - 7)} ${fmt(hy - 5)}l7 -7l7 7M${fmt(c - 7)} ${fmt(hy - 13)}l7 -7l7 7"/></g>`
    + `<path class="g-dash-pad-face" d="M${fmt(l)} ${GROUND}Q${fmt(l)} ${fmt(hy)} ${fmt(c)} ${fmt(hy)}Q${fmt(r)} ${fmt(hy)} ${fmt(r)} ${GROUND}Z"/>`
    + `<path class="g-dash-pad-glint" d="M${fmt(l + 6)} ${GROUND - 3}Q${fmt(l + 7)} ${fmt(hy + 3)} ${fmt(c - 2)} ${fmt(hy + 2.5)}"/>`
    + `<path class="g-dash-ink" d="M${fmt(l)} ${GROUND}Q${fmt(l)} ${fmt(hy)} ${fmt(c)} ${fmt(hy)}Q${fmt(r)} ${fmt(hy)} ${fmt(r)} ${GROUND}Z"/></g>`;
}
function orbSvg(o) {
  const cx = fmt(o.x), cy = fmt(GROUND - o.h);
  return `<g class="g-dash-orb${o.kind === 'pink' || o.kind === 'blue' ? ` g-dash-orb-${o.kind}` : ''}"><g class="g-dash-pulse"><circle class="g-dash-orb-reach" cx="${cx}" cy="${cy}" r="${fmt(ORB_REACH)}"/></g>`
    + `<circle class="g-dash-orb-face" cx="${cx}" cy="${cy}" r="${fmt(ORB_R)}"/><circle class="g-dash-orb-core" cx="${cx}" cy="${cy}" r="${fmt(ORB_R * 0.45)}"/>`
    + `<circle class="g-dash-orb-glint" cx="${fmt(o.x - ORB_R * 0.4)}" cy="${fmt(GROUND - o.h - ORB_R * 0.4)}" r="2.2"/>`
    + `<circle class="g-dash-ink" cx="${cx}" cy="${cy}" r="${fmt(ORB_R)}"/></g>`;
}

/** A riser: its vent in the ground (always drawn: a spike lives here) and the spike, scaled about the ground by its height now. */
const riseAt = (L, s, k) => risen(L.beatAt(s.x), k.b, k.phase);
const riseTransform = (p) => `matrix(1 0 0 ${fmt(p)} 0 ${fmt(GROUND * (1 - p))})`;
function riserSvg(k, p, i) {
  const c = k.x + TILE / 2, l = c - SPIKE.half, r = c + SPIKE.half, top = GROUND - SPIKE.tall;
  return `<g class="g-dash-rise" data-i="${i}"><path class="g-dash-ghost" d="M${fmt(l)} ${GROUND}L${fmt(c)} ${fmt(top)}L${fmt(r)} ${GROUND}Z"/>`
    + `<g class="g-dash-rise-spike" transform="${riseTransform(p)}">${spikeSvg(k)}</g>`
    + `<path class="g-dash-vent" d="M${fmt(l - 2)} ${GROUND + 1}v-2h${fmt(2 * SPIKE.half + 4)}v2z"/><path class="g-dash-ink" d="M${fmt(l - 2)} ${GROUND + 1}v-2h${fmt(2 * SPIKE.half + 4)}v2"/></g>`;
}

/** A gate: a tall arch over the play field (nothing else is this tall and this pink or violet) with chevrons that drift the
    way it sends the runner — a speed gate's point on (»» faster, « slower), a gravity gate's up or down (to the roof / back). */
const GATE_W = 26, GATE_TOP = 10;
function chevrons(cx, dir, n, y0, y1) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const y = y0 + ((y1 - y0) * (i + 0.5)) / n, d = dir[0] === 'x' ? `M${fmt(cx - 4 * dir[1])} ${fmt(y - 8)}l${8 * dir[1]} 8l${-8 * dir[1]} 8` : `M${fmt(cx - 8)} ${fmt(y - 4 * dir[1])}l8 ${8 * dir[1]}l8 ${-8 * dir[1]}`;
    out.push(`<path class="g-dash-chev-ink" d="${d}"/><path class="g-dash-chev" d="${d}"/>`);
  }
  return out.join('');
}
function archSvg(x, kind, mark) {
  const l = x, r = x + GATE_W, cx = x + GATE_W / 2, bottom = GROUND;
  return `<g class="g-dash-gate g-dash-gate-${kind}"><rect class="g-dash-gate-band" x="${fmt(l)}" y="${GATE_TOP}" width="${GATE_W}" height="${bottom - GATE_TOP}"/>`
    + `<path class="g-dash-gate-post" d="M${fmt(l)} ${bottom}V${GATE_TOP}M${fmt(r)} ${bottom}V${GATE_TOP}"/><path class="g-dash-ink" d="M${fmt(l - 1.2)} ${bottom}V${GATE_TOP - 1.2}H${fmt(r + 1.2)}V${bottom}"/>`
    + `<g class="g-dash-gate-drift">${mark(cx)}</g></g>`;
}
const speedGateSvg = (g) => archSvg(g.x, 'speed', (cx) => chevrons(cx, ['x', g.up ? 1 : -1], g.up ? 3 : 2, GATE_TOP + 8, GROUND - 8));
const turnGateSvg = (g) => archSvg(g.x, 'turn', (cx) => chevrons(cx, ['y', g.to ? -1 : 1], 3, GATE_TOP + 8, GROUND - 8));
/* A mode gate: a jade arch with the mode's sign in the middle, the sign the runner then wears (runnerSvg: 剑 · 云 · 丝 · the
   bare 灵珠); a size gate an orange one, its chevrons pointing in (small) or out (big). */
const MODE_SIGNS = {
  ship: (cx, cy) => `<path class="g-dash-sign-blade" d="M${fmt(cx - 13)} ${fmt(cy + 4)}L${fmt(cx + 13)} ${fmt(cy - 4)}L${fmt(cx + 9)} ${fmt(cy + 1)}Z"/><path class="g-dash-ink" d="M${fmt(cx - 13)} ${fmt(cy + 4)}L${fmt(cx + 13)} ${fmt(cy - 4)}M${fmt(cx - 8)} ${fmt(cy - 1)}l3 7"/>`,
  ufo: (cx, cy) => `<path class="g-dash-sign-cloud" d="M${fmt(cx - 11)} ${fmt(cy + 5)}a5 5 0 0 1 3 -9a6 6 0 0 1 11 -1a5 5 0 0 1 7 6a4 4 0 0 1 -2 4Z"/><path class="g-dash-ink" d="M${fmt(cx - 11)} ${fmt(cy + 5)}a5 5 0 0 1 3 -9a6 6 0 0 1 11 -1a5 5 0 0 1 7 6a4 4 0 0 1 -2 4Z"/>`,
  wave: (cx, cy) => `<path class="g-dash-ink" d="M${fmt(cx - 11)} ${fmt(cy + 6)}l6 -10l6 10l6 -10l5 8"/><path class="g-dash-sign-thread" d="M${fmt(cx - 11)} ${fmt(cy + 6)}l6 -10l6 10l6 -10l5 8"/>`,
  cube: (cx, cy) => `<circle class="g-dash-pearl" cx="${fmt(cx)}" cy="${fmt(cy)}" r="8"/><circle class="g-dash-ink" cx="${fmt(cx)}" cy="${fmt(cy)}" r="8"/>`,
};
const modeGateSvg = (g) => archSvg(g.x, 'mode', (cx) => MODE_SIGNS[g.to](cx, (GATE_TOP + GROUND) / 2));
const sizeGateSvg = (g) => archSvg(g.x, 'size', (cx) => chevrons(cx, ['y', g.mini ? 1 : -1], 1, GATE_TOP + 8, GATE_TOP + 40)
  + chevrons(cx, ['y', g.mini ? -1 : 1], 1, GROUND - 40, GROUND - 8));

/** The ground as a flat band from the top line `GROUND` down to `B`, from `a` to `z`, cut where `pits` are (each cut shaded), pieces outlined. */
function floorSvg(a0, z0, pits, B) {
  const cuts = pits.filter((p) => p.x + p.w > a0 && p.x < z0).sort((a, b) => a.x - b.x);
  let from = a0;
  const pieces = [];
  for (const p of cuts) { if (p.x > from) pieces.push([from, p.x]); from = Math.max(from, p.x + p.w); }
  if (from < z0) pieces.push([from, z0]); // a pit running past the end leaves no ground after it
  return pieces.map(([a, b]) => `<rect class="g-dash-ground" x="${fmt(a)}" y="${GROUND}" width="${fmt(b - a)}" height="${B - GROUND}"/>`
    + `<rect class="g-dash-ground-low" x="${fmt(a)}" y="${GROUND + 16}" width="${fmt(b - a)}" height="${B - GROUND - 16}"/>`
    + `<rect class="g-dash-lip" x="${fmt(a)}" y="${GROUND}" width="${fmt(b - a)}" height="4"/>`
    + `<path class="g-dash-ink" d="M${fmt(a)} ${B}V${GROUND}H${fmt(b)}V${B}"/>`).join('')
    + cuts.map((p) => `<rect class="g-dash-pit" x="${fmt(p.x)}" y="${GROUND + 6}" width="${fmt(p.w)}" height="${B - GROUND - 6}"/>`).join('');
}

/** What stands on one side of the play field: pads, blocks, spikes, orbs, risers (`roof`: the ones hanging from a roof). */
const standSvg = (L, s, roof) => [
  L.pads.filter((p) => p.roof === roof).map(padSvg), L.blocks.filter((b) => b.roof === roof).map(blockSvg), L.spikes.filter((k) => k.roof === roof).map(spikeSvg),
  L.risers.map((k, i) => (k.roof === roof ? riserSvg(k, riseAt(L, s, k), i) : '')).filter(Boolean), L.orbs.filter((o) => o.roof === roof).map(orbSvg),
].flat().join('');
/** A flipped stretch is the same drawing turned over about the middle of the corridor (its ground the roof, its spikes hanging). */
const flipped = (inner) => `<g class="g-dash-roofed" transform="matrix(1 0 0 -1 0 ${GROUND + ROOFY})">${inner}</g>`;

/** The world, in world units (y down from the screen's top; the ground's top at GROUND), scrolled by one transform. */
function worldSvg(s) {
  const climb = isClimb(s.level), L = s.lay, y = (h) => GROUND - h, X0 = climb ? -(CH - RY) - 40 : -RX - 40, X1 = L.end + (climb ? CH : W), B = climb ? GROUND + FACE + 20 : H + 20;
  // the ground: a flat band from GROUND down, cut where the pits are, each piece outlined (its top the jump line); a roof turns it over
  const groundSvg = floorSvg(X0, X1, L.pits.filter((p) => !p.roof), B);
  const roofPits = L.pits.filter((p) => p.roof);
  // a mode stretch has a roof too (the corridor it flies in), unbroken: nothing in it is a pit
  const flights = L.flights.map((f) => floorSvg(Math.max(f.x0, X0), Math.min(f.x1, X1), [], B)).join('');
  const roofSvg = L.roofs.length || L.flights.length ? flipped(L.roofs.map((r) => floorSvg(Math.max(r.x0, X0), Math.min(r.x1, X1), roofPits, B)).join('') + flights + standSvg(L, s, true)) : '';
  const ceils = L.ceils.map((c) => `<g class="g-dash-ceil"><rect class="g-dash-block-face" x="${fmt(c.x)}" y="-20" width="${fmt(c.w)}" height="${fmt(y(CEIL_H) + 20)}"/>`
    + `<rect class="g-dash-danger" x="${fmt(c.x)}" y="${fmt(y(CEIL_H) - 5)}" width="${fmt(c.w)}" height="5"/>`
    + `<path class="g-dash-ink" d="M${fmt(c.x)} -20V${fmt(y(CEIL_H))}H${fmt(c.x + c.w)}V-20"/></g>`).join('');
  const cps = s.practice ? L.cps.map((c) => `<path class="g-dash-cp" d="M${fmt(c)} ${GROUND}v-30l12 6l-12 6"/>`).join('') : '';
  const gx = L.end, goal = `<g class="g-dash-goal"><path class="g-dash-goal-flag" d="M${fmt(gx)} ${GROUND - 64}h26l-7 9l7 9h-26z"/>`
    + `<path class="g-dash-ink" d="M${fmt(gx)} ${GROUND}V${GROUND - 66}"/><path class="g-dash-ink" d="M${fmt(gx)} ${GROUND - 64}h26l-7 9l7 9h-26z"/></g>`;
  const face = climb ? climbSvg(L, X0, X1) : '';
  const gates = L.gates.map(speedGateSvg).join('') + L.turns.map(turnGateSvg).join('') + L.modes.map(modeGateSvg).join('') + L.sizes.map(sizeGateSvg).join('');
  return `${ceils}${groundSvg}${roofSvg}${face}${standSvg(L, s, false)}${cps}${goal}${gates}`;
}

/** The climb's face, drawn in the run's own frame (the world group turns it up): a 荆条 every so often out of the rock
   (none over a pit: bare rock), and a streak of grit above each loose rock (it is coming down). Drawn only. */
function climbSvg(L, X0, X1) {
  const out = [];
  for (let x = Math.ceil(X0 / 23) * 23; x < X1; x += 23) {
    if (L.pits.some((p) => x > p.x - 6 && x < p.x + p.w + 6) || L.blocks.some((b) => x > b.x - 4 && x < b.x + b.w + 4)) continue;
    const k = (Math.abs(Math.round(x / 23)) % 3) - 1;
    out.push(`<path class="g-dash-stem" d="M${fmt(x)} ${GROUND + 2}q${fmt(5 + k * 2)} -7 ${fmt(11 + k * 3)} -${fmt(14 + k * 3)}"/>`);
  }
  for (const k of L.spikes) out.push(`<path class="g-dash-grit" d="M${fmt(k.x + TILE * 0.3)} ${fmt(GROUND - 6)}h${fmt(TILE * 1.6)}M${fmt(k.x + TILE * 0.55)} ${fmt(GROUND - 13)}h${fmt(TILE * 1.1)}"/>`);
  return out.join('');
}

/* Where things stand on the screen: the run (x along, the ground at GROUND) or the climb (the run turned: x up the
   screen from RY, h out from the face at FACE). The world group's transform, the runner's, a trail point's. */
const worldAt = (s) => (isClimb(s.level) ? `matrix(0 -1 -1 0 ${FACE + GROUND} ${fmt(RY + s.x)})` : `translate(${fmt(RX - s.x)} 0)`);
const farAt = (s) => (isClimb(s.level) ? `matrix(0 -1 -1 0 ${FACE + GROUND} ${fmt(RY + s.x * FAR_K)})` : `translate(${fmt(-s.x * FAR_K)} 0)`);
const runnerAt = (s) => {
  const b = boxOf(s.mode, s.mini);
  return isClimb(s.level) ? `translate(${fmt(FACE + s.h)} ${fmt(RY - b.h)})` : `translate(${RX} ${fmt(s.flip ? ROOFY + s.h : GROUND - s.h - b.h)})`;
};
/** How the runner leans: the cube spins (the model's), the ship and the wave point along their course, the ufo sits level. */
export const leanOf = (s) => {
  if (s.mode === 'ship' || s.mode === 'wave') return (-Math.atan2(s.vy, s.lay.speedAt(s.x)) * 180) / Math.PI * (s.flip ? -1 : 1);
  return s.mode === 'ufo' ? 0 : s.spin;
};
const trailAt = (s, p) => {
  const r = boxOf(s.mode, s.mini).h / 2;
  return isClimb(s.level) ? [FACE + p.h + r, RY + s.x - p.x - r] : [RX + r + p.x - s.x, p.flip ? ROOFY + p.h + r : GROUND - p.h - r];
};

/** The climb's wind: a few streaks across the board, drifting (still under reduced motion: dash.css). */
function windSvg() {
  return `<g class="g-dash-wind">${[46, 118, 205, 262].map((y, i) => `<path class="g-dash-gust" style="animation-delay:${-i * 0.7}s" d="M-40 ${y}q30 -6 60 0t60 0"/>`).join('')}</g>`;
}

/** One faint ridge far back, scrolled at a tenth of the pace (the only thing behind the play line). */
export const FAR_K = 0.1;
function farSvg(L) {
  const x1 = (L.end + CH) * FAR_K + W + 40, pts = [];
  for (let x = -20; x <= x1; x += 10) pts.push(`${x} ${fmt(GROUND - 22 - 13 * Math.sin(x / 47) - 7 * Math.sin(x / 19 + 1.3))}`);
  return `<path class="g-dash-far" d="M-20 ${GROUND + 2}L${pts.join('L')}L${fmt(x1)} ${GROUND + 2}Z"/>`;
}

/** The runner: a white 灵珠, outlined, a gold fleck that turns as it spins, a short trail behind. In a mode it rides what the
    mode's gate showed (MODE_SIGNS): a leaf under it (御叶), a cloud (踏云), or it is a small dart of light (游丝), the whole
    turned by leanOf; mini, all of it is drawn to the mini box. */
const RIDES = {
  ship: (r) => `<path class="g-dash-sign-blade" d="M${fmt(-r * 0.7)} ${fmt(r * 2.05)}L${fmt(r * 2.9)} ${fmt(r * 1.75)}L${fmt(r * 2.4)} ${fmt(r * 2.15)}Z"/>`
    + `<path class="g-dash-ink" d="M${fmt(-r * 0.7)} ${fmt(r * 2.05)}L${fmt(r * 2.9)} ${fmt(r * 1.75)}M${fmt(r * 0.05)} ${fmt(r * 1.75)}l${fmt(r * 0.2)} ${fmt(r * 0.6)}"/>`,
  ufo: (r) => `<path class="g-dash-sign-cloud" d="M${fmt(-r * 0.5)} ${fmt(r * 2.1)}a${fmt(r * 0.55)} ${fmt(r * 0.5)} 0 0 1 ${fmt(r * 0.5)} ${fmt(-r * 0.75)}h${fmt(r * 2)}a${fmt(r * 0.55)} ${fmt(r * 0.5)} 0 0 1 ${fmt(r * 0.5)} ${fmt(r * 0.75)}Z"/>`
    + `<path class="g-dash-ink" d="M${fmt(-r * 0.5)} ${fmt(r * 2.1)}a${fmt(r * 0.55)} ${fmt(r * 0.5)} 0 0 1 ${fmt(r * 0.5)} ${fmt(-r * 0.75)}h${fmt(r * 2)}a${fmt(r * 0.55)} ${fmt(r * 0.5)} 0 0 1 ${fmt(r * 0.5)} ${fmt(r * 0.75)}Z"/>`,
};
function runnerSvg(s) {
  if (s.mode === 'wave') return waveSvg(s);
  const r = boxOf(s.mode, s.mini).h / 2, [cx, cy] = trailAt(s, s), ride = RIDES[s.mode];
  const trail = Array.from({ length: TRAIL }, (_, i) => `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r * (0.78 - i * 0.12))}" style="opacity:0"/>`).join('');
  // riding, the 灵珠 sits up on its mount: the box's bottom is the mount's, the pearl a little smaller above it
  const k = ride ? 0.72 : 1, pr = r * k, py = ride ? r * 0.55 : r;
  const pearl = `<circle class="g-dash-pearl" cx="${fmt(r)}" cy="${fmt(py)}" r="${fmt(pr)}"/>`
    + `<circle class="g-dash-pearl-glint" cx="${fmt(r - pr * 0.38)}" cy="${fmt(py - pr * 0.4)}" r="${fmt(pr * 0.2)}"/><circle class="g-dash-ink" cx="${fmt(r)}" cy="${fmt(py)}" r="${fmt(pr)}"/>`;
  if (ride) return `<g class="g-dash-trail">${trail}</g><g class="g-dash-runner g-dash-runner-${s.mode}" transform="${runnerAt(s)}">`
    + `<g class="g-dash-spin" transform="rotate(${fmt(leanOf(s))} ${fmt(r)} ${fmt(r)})"><g transform="translate(0 ${fmt(-r * 0.5)})">${ride(r)}${pearl}</g></g></g>`;
  return `<g class="g-dash-trail">${trail}</g><g class="g-dash-runner" transform="${runnerAt(s)}">`
    + `<circle class="g-dash-pearl" cx="${fmt(r)}" cy="${fmt(r)}" r="${fmt(r)}"/>`
    + `<path class="g-dash-pearl-shade" d="M${fmt(r * 0.25)} ${fmt(r * 1.55)}A${fmt(r)} ${fmt(r)} 0 0 0 ${fmt(r * 1.9)} ${fmt(r * 0.7)}A${fmt(r * 1.1)} ${fmt(r * 1.1)} 0 0 1 ${fmt(r * 0.25)} ${fmt(r * 1.55)}Z"/>`
    + `<g class="g-dash-spin" transform="rotate(${fmt(s.spin)} ${fmt(r)} ${fmt(r)})"><circle class="g-dash-seam" cx="${fmt(r * 1.42)}" cy="${fmt(r * 1.2)}" r="${fmt(r * 0.2)}"/></g>`
    + `<circle class="g-dash-pearl-glint" cx="${fmt(r * 0.62)}" cy="${fmt(r * 0.6)}" r="${fmt(r * 0.2)}"/>`
    + `<circle class="g-dash-ink" cx="${fmt(r)}" cy="${fmt(r)}" r="${fmt(r)}"/></g>`;
}

/** 游丝: a dart of light pointing along its course (leanOf), a thin thread behind it (the trail's points). */
function waveSvg(s) {
  const b = boxOf(s.mode, s.mini), r = b.h / 2, [cx, cy] = trailAt(s, s);
  const trail = Array.from({ length: TRAIL }, (_, i) => `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r * (0.7 - i * 0.1))}" style="opacity:0"/>`).join('');
  const d = `M${fmt(-r * 0.9)} ${fmt(-r * 0.2)}L${fmt(r * 3)} ${fmt(r)}L${fmt(-r * 0.9)} ${fmt(r * 2.2)}L${fmt(r * 0.1)} ${fmt(r)}Z`;
  return `<g class="g-dash-trail g-dash-thread">${trail}</g><g class="g-dash-runner g-dash-runner-wave" transform="${runnerAt(s)}">`
    + `<g class="g-dash-spin" transform="rotate(${fmt(leanOf(s))} ${fmt(r)} ${fmt(r)})"><path class="g-dash-pearl" d="${d}"/><path class="g-dash-ink" d="${d}"/></g></g>`;
}

/** Behind it all: the land's calm sky (dash.css), or the scene's own picture, quietened. */
function backHtml(L) {
  if (L.backdrop) return `<div class="g-dash-back is-picture" style="background-image:url(${world(L.backdrop)})"></div>`;
  return `<div class="g-dash-back"></div>`;
}

function headHtml(s, t) {
  return `<span class="g-dash-attempt">${t.attempt.replace('{n}', s.attempt)}</span>`
    + `<span class="g-dash-bar"><i style="width:${Math.round(progress(s) * 100)}%"></i></span><b class="g-dash-pct">${Math.round(progress(s) * 100)}%</b>`;
}
function sayOf(s, t, lang) {
  if (s.won) return tr(s.level.end, lang) || t.won;
  if (s.phase === 'dead') return t.dead;
  if (s.phase === 'ready' && s.first) return tr(s.level.say, lang) || t.go;
  return tr(s.level.book, lang);
}

/** The board's whole markup for a state (the page lays it once, then moves it each frame). */
export function html(s, lang = 'zh') {
  const t = T[lang] || T.zh;
  if (!s.level) return `<div class="g-dash g-ink"><p class="g-line-say">—</p></div>`;
  const climb = isClimb(s.level);
  const card = `<div class="g-qm-card g-dash-card"><b>${esc(tr(s.level.title, lang))}</b><span>${esc(tr(s.level.book, lang))}</span></div>`;
  return `<div class="g-dash g-ink${s.won ? ' is-won' : ''}${s.phase === 'ready' && s.first ? ' is-titled' : ''}${s.practice ? ' is-practice' : ''}" data-level="${esc(s.level.id ?? '')}">`
    + `<div class="g-head g-dash-head">${headHtml(s, t)}</div>`
    + `<div class="g-dash-board g-hold${climb ? ' is-climb' : ''}" data-g-hold="" data-land="${landOf(s.level)}">${backHtml(s.level)}`
    + `<svg class="g-scene g-dash-scene" viewBox="0 0 ${climb ? CW : W} ${climb ? CH : H}" role="img" aria-label="${esc(tr(s.level.title ?? meta.name, lang))}" focusable="false">`
    + `${s.level.backdrop ? '' : `<g class="g-dash-far-g" transform="${farAt(s)}">${farSvg(s.lay)}</g>`}${climb ? windSvg() : ''}`
    + `<g class="g-dash-world" transform="${worldAt(s)}">${worldSvg(s)}</g>${runnerSvg(s)}<g class="g-dash-fx"></g></svg>${card}</div>`
    + `<p class="g-line-say">${esc(sayOf(s, t, lang))}</p>`
    + `<div class="g-qm-row"><span class="g-qm-hint">${forInput(t.modes[s.mode] ?? t.hint)}</span><span class="g-dash-tools"><button type="button" class="g-btn g-btn-quiet g-dash-practice" data-g="practice">${s.practice ? t.practiceOn : t.practice}</button></span></div>`
    + `</div>`;
}

/* ── Levels ───────────────────────────────────────────────────────────────────────────────── */

/** Every level of the kit's rows, each carrying its row's name. */
export function ladderOf(registry) {
  return (registry?.games ?? []).filter((g) => g.id === meta.id && !g.replaced).flatMap((g) => (g.levels ?? []).map((l) => ({ name: g.name, ...l })));
}
export async function levelFor(opts = {}) {
  // the deal's own levels (a story row's one; a place's, the level the series dealt, `lv`); a deal of nothing (the series
  // has no level for his realm here, mount.js dealtNothing) is no level — never the ladder's first instead
  if (dealtNothing(opts.data)) return null;
  const pick = (all, id) => all.find((l) => l.id === id) ?? all[0] ?? null;
  if (opts.data?.levels?.length) return pick(opts.data.levels, opts.data.lv ?? opts.data.level);
  const res = await fetch(new URL('../../worlds/jiuding/games.json', import.meta.url));
  return pick(ladderOf(await res.json()), opts.data?.lv ?? opts.data?.level);
}

function ensureCss(doc) {
  if (doc.getElementById('g-dash-css')) return;
  for (const [id, name] of [['g-qimai-css', 'qimai'], ['g-dash-css', 'dash']]) {
    if (doc.getElementById(id)) continue;
    const l = doc.createElement('link');
    l.id = id; l.rel = 'stylesheet'; l.href = new URL(`./${name}.css`, import.meta.url).href;
    doc.head.appendChild(l);
  }
}

/* ── Standalone: the mount contract (games/mount.js) — its own frame loop, pointer and Space ─── */

export async function mount(container, opts = {}) {
  const { lang = 'zh', seed = String(Date.now()), signal, winHold = 1600, shell } = opts;
  const paused = () => Boolean(shell?.paused?.());
  const doc = container.ownerDocument, win = doc.defaultView;
  const level = await levelFor(opts);
  if (!level) return refuseNothing(container, lang);
  ensureCss(doc);
  let s = newGame(seed, 1, { levels: [level] });
  opts.peek?.(() => s);
  const host = doc.createElement('div');
  host.className = 'game g-mounted';
  container.replaceChildren(host);
  const lay = () => { host.innerHTML = html(s, lang); bind(); };
  let board, worldG, farG, runner, spin, head, say, root, trail = [], risers = [];
  const bind = () => {
    const $ = (q) => host.querySelector(q);
    board = $('.g-dash-board'); worldG = $('.g-dash-world'); farG = $('.g-dash-far-g'); runner = $('.g-dash-runner'); spin = $('.g-dash-spin');
    head = $('.g-dash-head'); say = $('.g-line-say'); root = $('.g-dash');
    trail = [...host.querySelectorAll('.g-dash-trail circle')];
    risers = [...host.querySelectorAll('.g-dash-rise-spike')];
  };
  const swapRider = () => {
    const old = host.querySelector('.g-dash-trail');
    old.insertAdjacentHTML('beforebegin', runnerSvg(s));
    old.remove(); runner.remove();
    host.querySelector('.g-qm-hint').innerHTML = forInput((T[lang] || T.zh).modes[s.mode] ?? (T[lang] || T.zh).hint);
    runner = host.querySelector('.g-dash-runner'); spin = host.querySelector('.g-dash-spin');
    trail = [...host.querySelectorAll('.g-dash-trail circle')];
  };
  lay();
  if (!s.live) return { won: false, left: true };
  const t = T[lang] || T.zh;
  let last = { head: '', say: '', practice: s.practice, rider: `${s.mode}${s.mini}` }, heard = soundSnap(s), past = [];
  // the trail: where the runner was a few frames back, drawn behind it (gone on a restart or a hit)
  const paintTrail = () => {
    if (s.phase !== 'play' || (past.length && s.x < past[past.length - 1].x)) past = [];
    if (s.phase === 'play') { past.push({ x: s.x, h: s.h, flip: s.flip }); if (past.length > TRAIL * 3 + 1) past.shift(); }
    trail.forEach((c, i) => {
      const p = past[past.length - 1 - (i + 1) * 3];
      if (!p) { c.style.opacity = '0'; return; }
      const [cx, cy] = trailAt(s, p);
      c.setAttribute('cx', fmt(cx)); c.setAttribute('cy', fmt(cy)); c.style.opacity = '';
    });
  };
  const paint = () => {
    const now = soundSnap(s);
    for (const e of sounds(heard, now)) shell?.sound?.(e);
    heard = now;
    if (s.practice !== last.practice) { last = { head: '', say: '', practice: s.practice, rider: last.rider }; lay(); }
    // the runner's look and the hint are the mode's: a mode or size gate swaps those two alone — the board (and the pointer
    // held on it, through the gate) stays
    const rider = `${s.mode}${s.mini}`;
    if (rider !== last.rider) { last.rider = rider; swapRider(); }
    worldG.setAttribute('transform', worldAt(s));
    runner.setAttribute('transform', runnerAt(s));
    const r = boxOf(s.mode, s.mini).h / 2;
    spin.setAttribute('transform', `rotate(${fmt(leanOf(s))} ${fmt(r)} ${fmt(r)})`);
    farG?.setAttribute('transform', farAt(s));
    risers.forEach((g) => g.setAttribute('transform', riseTransform(riseAt(s.lay, s, s.lay.risers[Number(g.parentNode.dataset.i)]))));
    paintTrail();
    const h = headHtml(s, t);
    if (h !== last.head) { head.innerHTML = h; last.head = h; }
    const line = sayOf(s, t, lang);
    if (line !== last.say) { say.textContent = line; last.say = line; }
    root.classList.toggle('is-dead', s.phase === 'dead');
    root.classList.toggle('is-titled', s.phase === 'ready' && s.first);
    const re = host.closest('.gshell')?.querySelector(':scope > .gshell-bar [data-g="restart"]');
    if (re) re.disabled = !meta.restart(s);
  };

  return new Promise((resolve) => {
    let done = false, raf = 0, prev = win.performance.now(), keyDown = false, pointerDown = false;
    const off = [];
    const on = (el, type, fn, o) => { el.addEventListener(type, fn, o); off.push(() => el.removeEventListener(type, fn, o)); };
    const finish = (r) => { if (done) return; done = true; win.cancelAnimationFrame(raf); off.forEach((f) => f()); resolve(r); };
    const settle = () => {
      root.classList.add('is-won'); paint();
      done = true; win.cancelAnimationFrame(raf); off.forEach((f) => f());
      win.setTimeout(() => resolve({ won: true, stars: s.stars, grade: s.grade }), winHold);
    };
    const apply = (g) => { act(s, { g }); paint(); };
    const press = () => { if (!s.holding) apply('hold'); };
    const lift = () => { if (!keyDown && !pointerDown) apply('release'); };
    let clearLoss = null;
    const frame = (now) => {
      if (done) return;
      const dt = Math.min(100, now - prev);
      prev = now;
      if (doc.visibilityState === 'visible' && !paused()) { s = tick(s, dt); paint(); }
      if (s.won) return settle();
      if (s.phase === 'lost' && !clearLoss && shell?.loss) {
        clearLoss = shell.loss(container, { lang, stuck: stuck(s), again: () => { clearLoss?.(); clearLoss = null; apply('restart'); } });
      }
      raf = win.requestAnimationFrame(frame);
    };
    on(host, 'pointerdown', (e) => {
      if (e.button !== 0 || paused() || !e.target.closest?.('.g-dash-board')) return;
      e.preventDefault();
      pointerDown = true;
      try { board.setPointerCapture(e.pointerId); } catch { /* the document still hears it */ }
      press();
    });
    const up = () => { if (!pointerDown) return; pointerDown = false; lift(); };
    on(doc, 'pointerup', up);
    on(doc, 'pointercancel', up);
    on(host, 'contextmenu', (e) => { if (e.target.closest?.('.g-dash-board')) e.preventDefault(); });
    on(host, 'click', (e) => { if (e.target.closest?.('[data-g="practice"]')) apply('practice'); });
    // the shell's ↺ (games/shell.js restartHtml) in the frame's bar: this board's
    on(doc, 'click', (e) => {
      const b = e.target.closest?.('[data-g="restart"]');
      if (b && b.closest('.gshell') && b.closest('.gshell') === host.closest('.gshell')) apply('restart');
    });
    const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '') || e.target?.isContentEditable;
    on(doc, 'keydown', (e) => {
      if ((e.code !== 'Space' && e.code !== 'ArrowUp') || typing(e) || !host.isConnected || paused()) return;
      e.preventDefault();
      if (e.repeat || keyDown) return;
      keyDown = true;
      press();
    });
    on(doc, 'keyup', (e) => { if ((e.code !== 'Space' && e.code !== 'ArrowUp') || !keyDown) return; e.preventDefault(); keyDown = false; lift(); });
    on(win, 'blur', () => { keyDown = false; pointerDown = false; lift(); });
    if (signal) {
      if (signal.aborted) return finish({ won: false, left: true });
      signal.addEventListener('abort', () => finish({ won: false, left: true }), { once: true });
    }
    paint();
    raf = win.requestAnimationFrame(frame);
  });
}
