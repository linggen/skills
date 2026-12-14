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
//     gap · wall · gorge (n tiles) · genban · wolf · boar · qiuyu · bird · hawk   a chase level's (`chaser`, below): the press
//                    (a slide's too) falls on the beat as for the rest; a gorge's log runs `GORGE_LOG` beats up to its gap
//   land the sky's palette (dawn · dusk · jade · mist · moon · star · cave: dash.css), or  backdrop  a picture under worlds/jiuding/art/
//   form  'run' (default) · 'climb': the same run turned on its end — up a cliff face (上崖, 2026-10-31). The rules, the bots and
//         the things are the run's, untouched; only the look turns: the ground is the face on the left, the runner goes up it
//         by itself, a press pushes off the face and the pull brings it back; a spike is a loose rock, a block a ledge to climb
//         over, a pit a stretch of bare rock with no 荆条 to hold; wind and falling grit drift by, drawn only.
//   chaser  'lantern' (马小宝's 灯笼, the main line) · 'boar' (the 兽潮's 野猪, the branch): the CHASE rules (夺路, 2026-12-14,
//         Hanli: 「提高2D游戏的乐趣, 比3D重要」 — the three.js prototype 夺路而逃's play carried into this board). Only a level that names
//         a chaser plays them; every other level plays as it always has. Under them:
//         - a hit is a STUMBLE, not a restart: the chaser closes in and fades over CHASE_MS; a second hit while it is close is
//           CAUGHT — the attempt ends (the old restart, with the chaser's line); a pit drops the runner out on its far bank,
//           a stumble too. Each stumble grants INVULN_MS to run on through what it hit.
//         - two more moves: SLIDE (↓ / S, the slide button) — low under a 豁口 or a diving bird, a slide pressed while one is
//           warned holds until it has passed — and the DOUBLE JUMP (a press in the air, once a jump).
//         - movers (MOVERS, the one table of who they are): overtakers from behind, a charger from ahead, birds diving; each is
//           a pure function of where the runner is (moverAt), as a riser is of the beat, and each is WARNED — a 「!」 at the edge
//           it comes from, with how to dodge it (hintOf) — at least WARN_MIN before it can touch (problems holds it).
//         The prototype's three lanes become the side view (the press still falls on the beat):
//           thorns in any lanes → s · ss          logs / rock (change lane) → b · bb, jumped     豁口 wall → gap (slide)
//           院墙 vault → wall (double jump)        山涧 log + leap → gorge (a log over the void, a gap at its end to jump)
//           跟班 · 狼 from behind → genban · wolf (jump as it passes)   野猪王 → boar (double jump)   犰狳 → qiuyu (jump)
//           鸟 · 鹰 diving → bird · hawk (slide)  banners 起承转合 · hints → marks (the say line)   灵石, 狐火, 啸: not carried
//   marks [[beat, {zh, en}], …]: lines the say line shows from that beat on (a chase level's 起 · 承 · 合 and its hints)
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
const ROOF = 4.75 * TILE; //            a flipped stretch's corridor: the runner's floor (the roof) to the ground it falls away from
const SPIKE_BOX = { w: 0.36 * TILE, h: 0.55 * TILE }; // a spike's hitbox, centred low (a cube grazes its tip)
export const BLOCK_ON = 0.8 * TILE; //  a block's face past the jump's middle: measured, the on-beat press mid-window at slow … triple (layout)

export const W = 360;
export const H = 200;
export const GROUND = 160; //            the ground's top on the screen
export const ROOFY = GROUND - ROOF; //   a flipped stretch's roof, its underside on the screen
export const RX = 96; //                 where the runner stands on the screen; the world scrolls under it
// The climb (form 'climb'): a standing board; the face's line at FACE from the left, the runner's foot at RY from the top.
export const CW = 220, CH = 360, FACE = 70, RY = 296;
export const isClimb = (L) => L?.form === 'climb';

/* ── The chase (夺路): its numbers and its one table of movers ── */
export const isChase = (L) => Boolean(CHASERS[L?.chaser]);
export const DJ = 0.9 * JUMP; //           the double jump's push (a jump's apex 2.3 tiles; the two together ~4.2)
export const SLIDE_MS = 600, SLIDE_MAX = 2500; // a slide; held for a warned diver or a 豁口 until it has passed, never past SLIDE_MAX
export const SLIDE_H = 0.5 * SIZE; //     the runner's height in a slide
export const GAP_H = 0.72 * TILE; //      a 豁口's opening: over a slide, under the runner standing
export const WALL_H = 2.4 * TILE; //      the 院墙: a little over one jump's apex (2.3 tiles), well under two
export const CHASE_MS = 8000, INVULN_MS = 1400; // the chaser close after a stumble, fading; a stumble's grace (the prototype's)
export const WARN_MS = 1200, WARN_MIN = 600; //   a mover's 「!」 before it can touch; never less than WARN_MIN (problems)
export const SLIDE_AT = 0.2; //           a slide's thing meets the runner this many seconds after its on-beat press
export const GORGE_LOG = 3; //            beats of log before a gorge's gap
/* Who is behind (the level's `chaser`): its stumble line, the line when it has you. From 第四回 (the main line, 马小宝 on
   patrol with his 灯笼, l.186) and the invented 兽潮 (the branch). */
export const CHASERS = {
  lantern: {
    stumble: { zh: '灯笼照过来了——再撞一次就被看见', en: 'The lantern swings this way — once more and you are seen' },
    caught: { zh: '被马小宝看见了。', en: 'Ma Xiaobao saw you.' },
  },
  boar: {
    stumble: { zh: '它追上来了——再撞一次就被追上', en: 'It is right behind — once more and it has you' },
    caught: { zh: '被兽潮卷走了。', en: 'The beast tide swept you away.' },
  },
};
/* THE one table of movers. `w` · `h` its box (tiles), `low` the box's floor when it strikes (tiles; a diver's sweeps at the
   head), `pace` its speed in the world as a share of the runner's (more than 1: from behind, overtaking; below 0: toward her),
   `stand` the seconds before contact it stands crying before it runs (a charger), `how` the dodge its 「!」 shows, `from` the
   edge the 「!」 is on. */
export const MOVERS = {
  genban: { w: 0.8, h: 0.9, low: 0, pace: 2, how: 'jump', from: 'behind' }, //  马小宝's 跟班 (第四回 l.186)
  wolf: { w: 1.1, h: 0.8, low: 0, pace: 2.1, how: 'jump', from: 'behind' }, // 狼
  boar: { w: 1.5, h: 1.6, low: 0, pace: 1.9, how: 'double', from: 'behind' }, // 野猪王
  qiuyu: { w: 1, h: 0.8, low: 0, pace: -0.8, stand: 0.8, how: 'jump', from: 'ahead' }, // 犰狳, charging
  // a diver sweeps from the head up past a jump's top, wings raised: only a slide goes under it (the prototype's, y 0.72–2.3 m)
  bird: { w: 1, h: 2.7, low: 0.62, pace: -0.6, how: 'slide', from: 'ahead' }, //  a diving bird
  hawk: { w: 1.3, h: 2.7, low: 0.62, pace: -1.1, how: 'slide', from: 'ahead' }, // 苍鹰, faster
};
/** The time (s) from a mover's or slide-thing's on-beat press to its contact: a jump meets it at the jump's middle, a slide SLIDE_AT
    on; a double a tenth of a second past the middle — the jump starts early and the second press holds it up while the 野猪王
    passes under (pressed at the middle, a late hand met its shoulder: measured 2026-12-14). */
const pressLead = (how) => (how === 'slide' ? SLIDE_AT : how === 'double' ? airtime() / 2 + 0.1 : airtime() / 2);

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
    slide: '↓ 滑', chaseHint: { desk: '空格跳 · 空中再按二段跳 · ↓ 滑', touch: '点一下跳 · 空中再点二段跳 · 按「滑」' } },
  en: { attempt: 'Attempt {n}', practice: 'Practice', practiceOn: 'Practising', go: 'Tap to go', won: 'Through.', dead: 'Hit — again.', hint: { desk: 'Click / Space to jump · hold to keep jumping', touch: 'Tap to jump · hold to keep jumping' }, restart: 'Restart',
    slide: '↓ Slide', chaseHint: { desk: 'Space to jump · again in the air for a double · ↓ to slide', touch: 'Tap to jump · again in the air for a double · Slide to slide' } },
};

/* ── The level, laid out once ─────────────────────────────────────────────────────────────── */

const speedOf = (L) => (typeof L.speed === 'number' ? L.speed : SPEEDS[L.speed] ?? SPEEDS.normal);
export const airtime = (v = JUMP) => (2 * v) / GRAV;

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
  const out = { v: v0, xAt, beatAt, speedAt, spikes: [], blocks: [], pits: [], ceils: [], pads: [], orbs: [], risers: [], gates: [], turns: [], roofs: [], spans: [], gaps: [], logs: [], movers: [] };
  // the gravity gates first: which stretch is on the roof decides each thing's `roof`
  for (const [b, kind, n = 'up'] of [...(L.things ?? [])].sort((a, c) => a[0] - c[0])) if (kind === 'flip') out.turns.push({ x: xAt(b), to: n !== 'down' });
  let from = null;
  for (const t of out.turns) { if (t.to && from === null) from = t.x; else if (!t.to && from !== null) { out.roofs.push({ x0: from, x1: t.x }); from = null; } }
  if (from !== null) out.roofs.push({ x0: from, x1: Infinity });
  const roofAt = (x) => out.roofs.some((r) => x >= r.x0 && x < r.x1);
  out.roofAt = roofAt;
  for (const [b, kind, n = 1] of L.things ?? []) {
    const x0 = xAt(b), v = speedAt(x0), D = v * airtime(), m = x0 + SIZE / 2 + D / 2, roof = roofAt(x0); // the press at x0: the runner's left edge leaves there; the jump's middle is half its run further on
    const put = (list, o) => list.push({ ...o, roof });
    const span = (a, z) => out.spans.push({ kind, b, a, z, roof });
    if (/^s+$/.test(kind)) { const k = kind.length; for (let i = 0; i < k; i++) put(out.spikes, { x: m - (k * TILE) / 2 + i * TILE }); span(x0, m + D / 2 + (k * TILE) / 2); }
    // a block is met face first: the cube must be at its top when its leading edge reaches the face, so the block stands
    // BLOCK_ON past the jump's middle — the on-beat press then sits mid-window (a two-tall block's is ~130 ms; laid at the
    // middle, the on-beat press hit its face at every speed under triple: realm pass stage two, 2026-12-11)
    else if (kind === 'b' || kind === 'bb') { put(out.blocks, { x: m - TILE / 2 + BLOCK_ON, w: TILE, h: kind === 'bb' ? 2 * TILE : TILE }); span(x0, m + D / 2 + TILE + BLOCK_ON); }
    else if (kind === 'pit') { put(out.pits, { x: m - (n * TILE) / 2, w: n * TILE }); span(x0, m + D / 2 + (n * TILE) / 2); }
    else if (kind === 'ceil') { put(out.ceils, { x: x0, w: n * TILE }); span(x0, x0 + n * TILE); }
    else if (kind === 'rise') { put(out.risers, { x: m - TILE / 2, b, phase: n === 0 ? 1 : 0 }); span(x0, m + D / 2 + TILE); }
    else if (kind === 'pad') { const Dp = v * airtime(PAD), w = Math.max(TILE, Math.floor(Dp / TILE - 1.5) * TILE); put(out.pads, { x: x0 + SIZE / 2 - TILE / 2, w: TILE }); put(out.pits, { x: x0 + SIZE + Dp / 2 - w / 2, w }); span(x0, x0 + SIZE + Dp / 2 + w / 2 + Dp / 2); }
    else if (kind === 'orb') {
      // the jump at x0, the orb at its top (a press there jumps again), a pit under both arcs
      const apexX = x0 + v * (JUMP / GRAV), apexH = (JUMP * JUMP) / (2 * GRAV);
      put(out.orbs, { x: apexX + SIZE / 2, h: apexH + SIZE / 2 });
      // the second arc, from the orb's height: it lands well past where one jump would
      const t2 = (ORB + Math.sqrt(ORB * ORB + 2 * GRAV * apexH)) / GRAV, landX = apexX + v * t2;
      const from = x0 + SIZE + TILE * 0.5;
      put(out.pits, { x: from, w: Math.max(TILE, landX - TILE * 0.5 - from) });
      span(x0, landX + D / 2);
    }
    // the chase's things (夺路): a 豁口 met SLIDE_AT after the press; the 院墙 where a jump and a second at its top clear it
    // (bottom over WALL_H from 0.264 s to 0.579 s after the press, at any speed: its middle there); a gorge's gap as a pit, its log before
    else if (kind === 'gap') { const c = x0 + SIZE / 2 + SLIDE_AT * v; put(out.gaps, { x: c - 0.4 * TILE, w: 0.8 * TILE }); span(x0, c + 0.4 * TILE + 0.3 * v); }
    else if (kind === 'wall') { const c = x0 + SIZE / 2 + 0.5 * v, w = 0.6 * TILE; put(out.blocks, { x: c - w / 2, w, h: WALL_H, wall: true }); span(x0, x0 + v * airtime(DJ) * 2.2); }
    else if (kind === 'gorge') { const p = { x: m - (n * TILE) / 2, w: n * TILE }; put(out.pits, p); out.logs.push({ x0: xAt(b - GORGE_LOG), x1: p.x }); span(x0, m + D / 2 + (n * TILE) / 2); }
    else if (MOVERS[kind]) {
      const o = MOVERS[kind], c = x0 + SIZE / 2 + pressLead(o.how) * v;
      out.movers.push({ kind, b, c, v, how: o.how, from: o.from, pace: o.pace, stand: o.stand ?? null, w: o.w * TILE, h: o.h * TILE, low: o.low * TILE });
      span(x0, c + v * 0.5);
    }
    else if (kind === 'gate') out.gates.push({ x: x0, v, up: v > speedAt(x0 - 1) });
    else if (kind === 'flip') continue;
    else throw new Error(`dash: unknown thing ${kind}`);
  }
  out.end = xAt(L.len ?? 32);
  out.cps = (L.cps ?? [0.25, 0.5, 0.75].map((k) => Math.round(k * (L.len ?? 32)))).map(xAt);
  return out;
}

/** What is wrong with a level's laying (empty: nothing): a gate (speed or gravity) sits in the clear — nothing laid within a jump
    of it, more after a gravity gate (the runner falls to the roof first); a flipped stretch holds no `ceil`, is on no climb, and
    ends turned back; every flip turns something; a riser overlaps no other thing's press and landing. Read by the tests, so a level that breaks them fails by name. */
export function problems(L) {
  const lay = layout(L), bad = [], gates = [...lay.gates.map((g) => ({ ...g, what: 'speed' })), ...lay.turns.map((g) => ({ ...g, v: lay.speedAt(g.x), what: 'flip' }))];
  // a thing after a gate wants a moment to settle (a flip: the fall to the roof); a thing before it, its landing and a breath
  const tooNear = (g, sp) => (g.x < sp.a ? sp.a - g.x < g.v * (g.what === 'flip' ? 1.1 : 0.6) : g.x < sp.z + lay.speedAt(g.x - 1) * 0.25);
  for (const g of gates) for (const sp of lay.spans) if (tooNear(g, sp)) bad.push(`${g.what} gate at ${Math.round(lay.beatAt(g.x) * 100) / 100} is too near ${sp.kind} at ${sp.b}`);
  // a riser is read alone: nothing laid across the press that clears it and its landing
  for (const r of lay.spans.filter((x) => x.kind === 'rise')) for (const o of lay.spans) if (o !== r && o.a < r.z && r.a < o.z) bad.push(`rise at ${r.b} overlaps ${o.kind} at ${o.b}`);
  for (const c of lay.ceils) if (c.roof) bad.push(`ceil at ${Math.round(lay.beatAt(c.x) * 100) / 100} on a flipped stretch`);
  if (lay.roofs.some((r) => r.x1 === Infinity)) bad.push('the level ends on its roof');
  if (isClimb(L) && lay.turns.length) bad.push('a flip on a climb');
  let on = false;
  for (const t of lay.turns) { if (t.to === on) bad.push(`a flip that turns nothing at ${Math.round(lay.beatAt(t.x) * 100) / 100}`); on = t.to; }
  // the chase's: its things only under a chaser, no flip there; every mover's 「!」 shows at least WARN_MIN before it can touch —
  // from the start, and (the 「!」 shows one at a time, the nearest) after the mover before it has met her
  const chaseKinds = (L.things ?? []).filter(([, k]) => MOVERS[k] || ['gap', 'wall', 'gorge'].includes(k));
  if (!isChase(L) && chaseKinds.length) bad.push(`${chaseKinds[0][1]} at ${chaseKinds[0][0]} wants a chaser`);
  if (isChase(L) && lay.turns.length) bad.push('a flip on a chase');
  const secAt = (x) => (lay.beatAt(x) * 60) / (L.bpm ?? 120);
  let prev = 0;
  for (const o of [...lay.movers].sort((a, c) => a.c - c.c)) {
    const t = secAt(o.c - SIZE / 2), lead = Math.min(WARN_MS / 1000, t - prev);
    if (lead < WARN_MIN / 1000) bad.push(`${o.kind} at ${o.b}: its 「!」 shows ${Math.round(lead * 1000)} ms before it meets her`);
    prev = t;
  }
  return bad;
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
    // the chase's (flat scalars: the bot's search copies a state shallowly): the chaser's nearness 1 → 0, the grace left,
    // the slide left (ms) and a slide asked in the air, the double jump spent, stumbles and catches (counts, for sounds and tests)
    chase: 0, grace: 0, slideT: 0, slideBuf: false, dj: false, stumbles: 0, caught: 0, slides: 0, caughtNow: false,
  };
}

function restartAt(s, x) {
  // where it stands tells its speed and its gravity (the layout's stretches and roofs), so a checkpoint restores both
  Object.assign(s, { phase: 'ready', t: 0, x, h: 0, vy: 0, grounded: true, pressed: false, spin: 0, flip: s.lay.roofAt(x), beat: Math.floor(s.lay.beatAt(x)), off: Math.floor(s.lay.beatAt(x)),
    chase: 0, grace: 0, slideT: 0, slideBuf: false, dj: false, caughtNow: false });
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
  // a chase level's slide: on the ground at once, held while a warned diver or a 豁口 is still to pass (slideFor); in the air,
  // a drop to the ground and the slide there. It lets go of a held jump (a held press would jump it again on landing).
  slide(s) {
    if (!isChase(s.level) || s.phase !== 'play') return null;
    s.holding = false; s.pressed = false; s.slides += 1;
    if (s.grounded) { s.slideT = slideFor(s); return s; }
    s.vy = Math.min(s.vy, -MAXFALL); s.slideBuf = true;
    return s;
  },
  restart(s) { if (s.won) return null; s.attempt += 1; s.practice = false; s.cpAt = 0; return restartAt(s, 0); },
  practice(s) { if (s.won) return null; s.practice = !s.practice; s.cpAt = 0; s.attempt += 1; return restartAt(s, 0); },
};

/** An act: { g: 'hold' | 'release' | 'slide' | 'restart' | 'practice' }. */
export function act(state, data = {}) {
  if (!state?.live || state.won) return { state, won: false, refused: true };
  const next = VERBS[data.g]?.(state, data);
  if (!next) return { state, won: false, refused: data.g !== 'release' };
  return { state: next, won: false };
}

const overlap = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;
const overPit = (s, x) => s.lay.pits.some((p) => p.roof === s.flip && x >= p.x && x + SIZE <= p.x + p.w);

/** A riser's height, 0 sunk … 1 up, at beat u: a two-beat cycle, up on the beat it is laid on (phase 0) or down on it (phase 1). */
export function risen(u, b, phase = 0) {
  const f = (((u - b - phase) % 2) + 2) % 2, d = Math.min(Math.abs(f - 0.5), 2 - Math.abs(f - 0.5)), k = Math.max(0, Math.min(1, (0.75 - d) / 0.5));
  return k * k * (3 - 2 * k);
}

/** A gravity gate: the runner keeps its place on the screen and its velocity in the world, and falls the other way (the frame mirrors). */
function turn(s, to) {
  s.h = ROOF - SIZE - s.h; s.vy = -s.vy; s.flip = to; s.grounded = false; s.flips += 1;
}

function die(s) {
  s.phase = 'dead'; s.t = 0; s.deaths += 1; s.deadAt = { x: s.x, h: s.h }; s.holding = s.holding && true; s.pressed = false;
  s.best = Math.max(s.best, s.x / s.lay.end);
}

/* ── The chase's movers and hits ── */
/** Seconds until a mover (or any thing met at `c`) meets the runner's middle: negative once past. */
export const tauOf = (s, o) => (o.c - (s.x + SIZE / 2)) / o.v;
/** Where a mover is now, a pure function of where the runner is (so a restart, a checkpoint and the bot's look-ahead all agree):
    its middle `pace` times the runner's speed through the world, at `c` at contact; a charger stands until `stand` before it;
    a diver high until it swoops to `low` for the strike. { x (left), y (floor up from the ground), w, h }. */
export function moverAt(s, o) {
  const tau = tauOf(s, o), run = o.stand == null ? tau : Math.min(tau, o.stand), mid = o.c - o.pace * o.v * run;
  const up = o.low > 0 ? 2.6 * TILE * smooth((tau - 0.3) / 0.8) : 0;
  return { x: mid - o.w / 2, y: o.low + up, w: o.w, h: o.h };
}
const smooth = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
/** The 「!」 (the prototype's dodge badge): the nearest mover still to meet her, once it is WARN_MS off — what it is, how to
    dodge it (jump · double · slide), the edge it comes from, its seconds to contact and when the press falls (`at`, seconds
    before contact: the ring the page draws closes then). Null: nothing warned. The page draws it and the badge-only bot plays by it. */
export function hintOf(s) {
  let best = null;
  for (const [i, o] of (s.lay?.movers ?? []).entries()) {
    const tau = tauOf(s, o);
    if (tau > 0 && tau <= WARN_MS / 1000 && (!best || tau < best.tau)) best = { i, kind: o.kind, how: o.how, from: o.from, tau, at: pressLead(o.how) };
  }
  return best;
}
/** A slide's length (ms) pressed now: SLIDE_MS, or until the warned divers and the 豁口 just ahead have passed. */
function slideFor(s) {
  let ms = SLIDE_MS;
  const pass = (c, w, v, pace = 0) => ((c - (s.x + SIZE / 2)) / v + (w + SIZE) / 2 / (v * Math.abs(1 - pace)) + 0.1) * 1000;
  for (const o of s.lay.movers) { const tau = tauOf(s, o); if (o.how === 'slide' && tau > 0 && tau <= WARN_MS / 1000) ms = Math.max(ms, pass(o.c, o.w, o.v, o.pace)); }
  for (const g of s.lay.gaps) { const c = g.x + g.w / 2, v = s.lay.speedAt(c); if (c > s.x && (c - s.x) / v < 1) ms = Math.max(ms, pass(c, g.w, v)); }
  return Math.min(SLIDE_MAX, ms);
}
/** A hit. Off the chase: the attempt ends. On it: a stumble (the chaser close, a grace to run on through), or — the chaser still
    close — caught, and the attempt ends. True when it ended. */
function hurt(s) {
  if (!isChase(s.level)) { die(s); return true; }
  if (s.grace > 0) return false;
  if (s.chase > 0) { s.caught += 1; s.caughtNow = true; s.chase = 1; die(s); return true; }
  s.chase = 1; s.grace = INVULN_MS; s.stumbles += 1; s.slideT = 0; s.slideBuf = false;
  if (s.vy < 0) s.vy = 0;
  return false;
}

/** What the runner touches now that ends an attempt or stumbles it (null: nothing): a block's side, a spike, a riser, a roof,
    a 豁口's wall, a mover. */
function struck(s, u) {
  const L = s.lay, top = s.h + (s.slideT > 0 ? SLIDE_H : SIZE);
  const spikeX = (k) => overlap(s.x, s.x + SIZE, k.x + (TILE - SPIKE_BOX.w) / 2, k.x + (TILE + SPIKE_BOX.w) / 2);
  for (const b of L.blocks) if (b.roof === s.flip && overlap(s.x, s.x + SIZE, b.x, b.x + b.w) && s.h < b.h - 1) return b;
  for (const k of L.spikes) if (k.roof === s.flip && spikeX(k) && s.h < SPIKE_BOX.h) return k;
  for (const k of L.risers) if (k.roof === s.flip && spikeX(k) && s.h < SPIKE_BOX.h * risen(u, k.b, k.phase)) return k;
  for (const c of L.ceils) if (c.roof === s.flip && overlap(s.x, s.x + SIZE, c.x, c.x + c.w) && top > CEIL_H) return c;
  for (const g of L.gaps) if (overlap(s.x, s.x + SIZE, g.x, g.x + g.w) && top > GAP_H) return g;
  for (const o of L.movers) {
    if (Math.abs(tauOf(s, o)) > 1) continue;
    const m = moverAt(s, o);
    if (overlap(s.x, s.x + SIZE, m.x, m.x + m.w) && overlap(s.h, top, m.y, m.y + m.h)) return o;
  }
  return null;
}

/** Down a pit on the chase: out on its far bank (a stumble — or caught). */
function climbOut(s) {
  const p = s.lay.pits.find((q) => q.roof === s.flip && s.x + SIZE > q.x && s.x < q.x + q.w);
  if (hurt(s)) return true;
  Object.assign(s, { x: p ? p.x + p.w : s.x, h: 0, vy: 0, grounded: true });
  return false;
}

function step(s) {
  const dt = STEP_MS / 1000, L = s.lay, chase = isChase(s.level);
  s.clock += STEP_MS; s.t += STEP_MS;
  if (s.phase === 'dead') {
    if (s.t >= DEAD_MS) { s.attempt += 1; restartAt(s, s.practice ? s.cpAt : 0); s.phase = 'play'; }
    return;
  }
  if (s.phase === 'ready') { if (!s.first && s.t >= READY_MS) s.phase = 'play'; return; }
  if (s.phase !== 'play') return;
  const x0 = s.x;
  let h0 = s.h;
  // a pad under the cube throws it; holding (or a press) on the ground jumps; a press on an orb jumps again; on the chase, a
  // press in the air with no orb at hand is the double jump (once a jump)
  const atOrb = () => L.orbs.some((o) => Math.abs(s.x + SIZE / 2 - o.x) < TILE * 0.9 && Math.abs(s.h + SIZE / 2 - o.h) < TILE * 0.9);
  if (s.grounded && L.pads.some((p) => overlap(s.x, s.x + SIZE, p.x, p.x + p.w))) { s.vy = PAD; s.grounded = false; s.pads += 1; }
  else if (s.grounded && (s.holding || s.pressed)) { s.vy = JUMP; s.grounded = false; s.jumps += 1; s.slideT = 0; }
  else if (!s.grounded && s.pressed && atOrb()) { s.vy = ORB; s.orbs += 1; }
  else if (!s.grounded && s.pressed && chase && !s.dj) { s.vy = DJ; s.dj = true; s.jumps += 1; s.slideBuf = false; }
  s.pressed = false;
  if (!s.grounded) { s.vy = Math.max(-MAXFALL, s.vy - GRAV * dt); s.spin += 330 * dt; }
  s.x += L.speedAt(x0) * dt;
  s.h += s.vy * dt;
  for (const g of L.gates) if (x0 < g.x && s.x >= g.x) s.gates += 1;
  for (const g of L.turns) if (x0 < g.x && s.x >= g.x) { turn(s, g.to); h0 = s.h; }
  // the floor: the ground (none over a pit) and the blocks' tops, landed on from above
  // on the chase a cube already down a pit when it reaches the far bank meets the bank's side, not its top: it does not pop
  // back up (a level with no chaser keeps the classic's pop-back, its levels laid and measured with it)
  const inPit = chase && h0 < -1;
  let floor = overPit(s, s.x) || inPit ? -Infinity : 0;
  for (const b of L.blocks) if (b.roof === s.flip && overlap(s.x, s.x + SIZE, b.x, b.x + b.w) && h0 >= b.h - 1) floor = Math.max(floor, b.h);
  if (s.h <= floor && s.vy <= 0) {
    s.h = floor; s.vy = 0;
    if (!s.grounded) { s.spin = Math.round(s.spin / 90) * 90; s.dj = false; if (s.slideBuf) { s.slideBuf = false; s.slideT = slideFor(s); } }
    s.grounded = true;
  }
  else if (s.h > floor) s.grounded = false;
  if (chase) { s.chase = Math.max(0, s.chase - STEP_MS / CHASE_MS); s.grace = Math.max(0, s.grace - STEP_MS); if (s.grounded) s.slideT = Math.max(0, s.slideT - STEP_MS); }
  // what ends the attempt (off the chase) or stumbles it: a thing struck, the pit's bottom
  const u = L.beatAt(s.x);
  if (struck(s, u) && hurt(s)) return;
  if ((s.h < -TILE * 2 || (inPit && !overPit(s, s.x))) && (chase ? climbOut(s) : (die(s), true))) return;
  // the beat: a kick on each, a tick on each off-beat, by where the runner is (so a restart keeps the step)
  const b = Math.floor(u), o = Math.floor(u + 0.5);
  if (b > s.beat) s.beat = b;
  if (o > s.off) s.off = o;
  if (s.practice) for (const c of L.cps) if (x0 < c && s.x >= c && s.grounded) s.cpAt = c;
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
export const soundSnap = (s) => ({ live: s.phase === 'play', jumps: s.jumps, deaths: s.deaths, beat: s.beat, off: s.off, pads: s.pads, orbs: s.orbs, gates: s.gates, flips: s.flips, cpAt: s.cpAt, attempt: s.attempt, stumbles: s.stumbles, slides: s.slides });
export function sounds(b, a) {
  if (!b || !a) return [];
  const out = [];
  if (!b.live && a.live && a.attempt === 1) out.push('start');
  if (a.deaths > b.deaths || a.stumbles > b.stumbles) return [...out, 'die']; // a stumble thuds as a hit does (the chase)
  if (a.jumps > b.jumps) out.push('jump');
  if (a.pads > b.pads) out.push('pad');
  if (a.orbs > b.orbs) out.push('orb');
  if (a.gates > b.gates) out.push('pad'); //   a speed gate whooshes (the pad's sound) · a gravity gate chimes (the orb's)
  if (a.flips > b.flips) out.push('orb');
  if (a.slides > b.slides) out.push('pad'); //   a slide whooshes too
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
  return `<g class="g-dash-orb"><g class="g-dash-pulse"><circle class="g-dash-orb-reach" cx="${cx}" cy="${cy}" r="${fmt(ORB_REACH)}"/></g>`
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

/** The ground as a flat band from the top line `GROUND` down to `B`, from `a` to `z`, cut where `pits` are (each cut shaded), pieces outlined. */
function floorSvg(a0, z0, pits, B) {
  const cuts = pits.filter((p) => p.x + p.w > a0 && p.x < z0).sort((a, b) => a.x - b.x);
  let from = a0;
  const pieces = [];
  for (const p of cuts) { if (p.x > from) pieces.push([from, p.x]); from = Math.max(from, p.x + p.w); }
  pieces.push([from, z0]);
  return pieces.map(([a, b]) => `<rect class="g-dash-ground" x="${fmt(a)}" y="${GROUND}" width="${fmt(b - a)}" height="${B - GROUND}"/>`
    + `<rect class="g-dash-ground-low" x="${fmt(a)}" y="${GROUND + 16}" width="${fmt(b - a)}" height="${B - GROUND - 16}"/>`
    + `<rect class="g-dash-lip" x="${fmt(a)}" y="${GROUND}" width="${fmt(b - a)}" height="4"/>`
    + `<path class="g-dash-ink" d="M${fmt(a)} ${B}V${GROUND}H${fmt(b)}V${B}"/>`).join('')
    + cuts.map((p) => `<rect class="g-dash-pit" x="${fmt(p.x)}" y="${GROUND + 6}" width="${fmt(p.w)}" height="${B - GROUND - 6}"/>`).join('');
}

/** What stands on one side of the play field: pads, blocks, spikes, orbs, risers (`roof`: the ones hanging from a roof). */
const standSvg = (L, s, roof) => [
  L.pads.filter((p) => p.roof === roof).map(padSvg), L.blocks.filter((b) => b.roof === roof).map((b) => (b.wall ? wallSvg(b) : blockSvg(b))), L.spikes.filter((k) => k.roof === roof).map(spikeSvg),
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
  const roofSvg = L.roofs.length ? flipped(L.roofs.map((r) => floorSvg(Math.max(r.x0, X0), Math.min(r.x1, X1), roofPits, B)).join('') + standSvg(L, s, true)) : '';
  const ceils = L.ceils.map((c) => `<g class="g-dash-ceil"><rect class="g-dash-block-face" x="${fmt(c.x)}" y="-20" width="${fmt(c.w)}" height="${fmt(y(CEIL_H) + 20)}"/>`
    + `<rect class="g-dash-danger" x="${fmt(c.x)}" y="${fmt(y(CEIL_H) - 5)}" width="${fmt(c.w)}" height="5"/>`
    + `<path class="g-dash-ink" d="M${fmt(c.x)} -20V${fmt(y(CEIL_H))}H${fmt(c.x + c.w)}V-20"/></g>`).join('');
  const cps = s.practice ? L.cps.map((c) => `<path class="g-dash-cp" d="M${fmt(c)} ${GROUND}v-30l12 6l-12 6"/>`).join('') : '';
  const gx = L.end, goal = `<g class="g-dash-goal"><path class="g-dash-goal-flag" d="M${fmt(gx)} ${GROUND - 64}h26l-7 9l7 9h-26z"/>`
    + `<path class="g-dash-ink" d="M${fmt(gx)} ${GROUND}V${GROUND - 66}"/><path class="g-dash-ink" d="M${fmt(gx)} ${GROUND - 64}h26l-7 9l7 9h-26z"/></g>`;
  const face = climb ? climbSvg(L, X0, X1) : '';
  const gates = L.gates.map(speedGateSvg).join('') + L.turns.map(turnGateSvg).join('');
  const chase = isChase(s.level) ? L.logs.map(logSvg).join('') + L.gaps.map(gapSvg).join('') : '';
  const movers = L.movers.length ? `<g class="g-dash-movers">${L.movers.map((o, i) => moverSvg(o, i, moverAt(s, o))).join('')}</g>` : '';
  return `${ceils}${groundSvg}${roofSvg}${face}${chase}${standSvg(L, s, false)}${cps}${goal}${gates}${movers}`;
}

/* ── The chase's look (夺路): the same flat comic shapes, outlined, drawn in code — the 院墙 and its 豁口 in the ground's colours
   (what carries is solid), the gorge's log, the movers in their own colours, the chaser at the left edge, the 「!」 ── */
const WALL_TOP = 6; // the 豁口 wall runs up out of the board
function wallSvg(b) {
  const x = fmt(b.x), w = fmt(b.w), y0 = fmt(GROUND - b.h);
  return `<g class="g-dash-wall"><rect class="g-dash-block-face" x="${x}" y="${y0}" width="${w}" height="${fmt(b.h)}"/>`
    + `<rect class="g-dash-lip" x="${x}" y="${y0}" width="${w}" height="4"/>`
    + [1, 2].map((k) => `<path class="g-dash-course" d="M${x} ${fmt(GROUND - k * TILE)}h${w}"/>`).join('')
    + `<rect class="g-dash-ink" x="${x}" y="${y0}" width="${w}" height="${fmt(b.h)}" rx="1.5"/></g>`;
}
function gapSvg(g) {
  const x = fmt(g.x), w = fmt(g.w), y1 = fmt(GROUND - GAP_H);
  return `<g class="g-dash-gap"><rect class="g-dash-block-face" x="${x}" y="${-WALL_TOP}" width="${w}" height="${fmt(GROUND - GAP_H + WALL_TOP)}"/>`
    + `<rect class="g-dash-danger" x="${x}" y="${fmt(GROUND - GAP_H - 4)}" width="${w}" height="4"/>`
    + `<path class="g-dash-hole" d="M${x} ${y1}h${w}v${fmt(GAP_H)}h-${w}z"/>`
    + `<path class="g-dash-ink" d="M${x} ${-WALL_TOP}V${y1}H${fmt(g.x + g.w)}V${-WALL_TOP}"/></g>`;
}
function logSvg(l) {
  const x = fmt(l.x0), w = fmt(l.x1 - l.x0);
  return `<g class="g-dash-log"><rect class="g-dash-void" x="${x}" y="${GROUND + 5}" width="${w}" height="${H}"/>`
    + `<rect class="g-dash-log-face" x="${x}" y="${GROUND}" width="${w}" height="7" rx="3.5"/>`
    + `<rect class="g-dash-ink" x="${x}" y="${GROUND}" width="${w}" height="7" rx="3.5"/></g>`;
}
/* Each mover in its box (x 0 … w, y −h … 0, the ground at 0), facing the way it runs: right from behind, left from ahead. */
const SHAPES = {
  genban: (w, h) => `<path class="g-dash-m-stick" d="M${fmt(w * 0.62)} ${fmt(-h * 0.55)}L${fmt(w * 1.05)} ${fmt(-h * 1.05)}"/>`
    + `<path class="g-dash-m-leg" d="M${fmt(w * 0.4)} ${fmt(-h * 0.3)}L${fmt(w * 0.18)} 0M${fmt(w * 0.58)} ${fmt(-h * 0.3)}L${fmt(w * 0.86)} -1"/>`
    + `<rect class="g-dash-m-coat" x="${fmt(w * 0.26)}" y="${fmt(-h * 0.68)}" width="${fmt(w * 0.48)}" height="${fmt(h * 0.42)}" rx="3"/>`
    + `<circle class="g-dash-m-skin" cx="${fmt(w * 0.52)}" cy="${fmt(-h * 0.8)}" r="${fmt(h * 0.17)}"/>`
    + `<rect class="g-dash-ink" x="${fmt(w * 0.26)}" y="${fmt(-h * 0.68)}" width="${fmt(w * 0.48)}" height="${fmt(h * 0.42)}" rx="3"/><circle class="g-dash-ink" cx="${fmt(w * 0.52)}" cy="${fmt(-h * 0.8)}" r="${fmt(h * 0.17)}"/>`,
  wolf: (w, h) => `<path class="g-dash-m-leg" d="M${fmt(w * 0.22)} ${fmt(-h * 0.4)}L${fmt(w * 0.12)} 0M${fmt(w * 0.66)} ${fmt(-h * 0.4)}L${fmt(w * 0.78)} 0"/>`
    + `<path class="g-dash-m-fur" d="M${fmt(w * 0.04)} ${fmt(-h * 0.78)}Q${fmt(-w * 0.1)} ${fmt(-h * 0.6)} ${fmt(w * 0.1)} ${fmt(-h * 0.5)}L${fmt(w * 0.1)} ${fmt(-h * 0.62)}Q${fmt(w * 0.4)} ${fmt(-h * 0.85)} ${fmt(w * 0.72)} ${fmt(-h * 0.66)}L${fmt(w * 0.82)} ${fmt(-h * 1.02)}L${fmt(w * 0.9)} ${fmt(-h * 0.74)}L${fmt(w * 1.04)} ${fmt(-h * 0.6)}L${fmt(w * 0.86)} ${fmt(-h * 0.5)}Q${fmt(w * 0.5)} ${fmt(-h * 0.22)} ${fmt(w * 0.12)} ${fmt(-h * 0.38)}Z"/>`
    + `<circle class="g-dash-m-eye" cx="${fmt(w * 0.86)}" cy="${fmt(-h * 0.68)}" r="1.4"/>`
    + `<path class="g-dash-ink" d="M${fmt(w * 0.04)} ${fmt(-h * 0.78)}Q${fmt(-w * 0.1)} ${fmt(-h * 0.6)} ${fmt(w * 0.1)} ${fmt(-h * 0.5)}L${fmt(w * 0.1)} ${fmt(-h * 0.62)}Q${fmt(w * 0.4)} ${fmt(-h * 0.85)} ${fmt(w * 0.72)} ${fmt(-h * 0.66)}L${fmt(w * 0.82)} ${fmt(-h * 1.02)}L${fmt(w * 0.9)} ${fmt(-h * 0.74)}L${fmt(w * 1.04)} ${fmt(-h * 0.6)}L${fmt(w * 0.86)} ${fmt(-h * 0.5)}Q${fmt(w * 0.5)} ${fmt(-h * 0.22)} ${fmt(w * 0.12)} ${fmt(-h * 0.38)}Z"/>`,
  boar: (w, h) => `<path class="g-dash-m-leg" d="M${fmt(w * 0.24)} ${fmt(-h * 0.3)}L${fmt(w * 0.2)} 0M${fmt(w * 0.62)} ${fmt(-h * 0.3)}L${fmt(w * 0.68)} 0"/>`
    + `<ellipse class="g-dash-m-hide" cx="${fmt(w * 0.46)}" cy="${fmt(-h * 0.52)}" rx="${fmt(w * 0.42)}" ry="${fmt(h * 0.3)}"/>`
    + `<path class="g-dash-m-bristle" d="M${fmt(w * 0.14)} ${fmt(-h * 0.7)}l5 -8l3 7l5 -9l3 8l5 -9l3 8l5 -8l3 8"/>`
    + `<ellipse class="g-dash-m-hide" cx="${fmt(w * 0.86)}" cy="${fmt(-h * 0.48)}" rx="${fmt(w * 0.15)}" ry="${fmt(h * 0.2)}"/>`
    + `<path class="g-dash-m-tusk" d="M${fmt(w * 0.94)} ${fmt(-h * 0.4)}q6 -2 5 -11"/><circle class="g-dash-m-eye is-red" cx="${fmt(w * 0.86)}" cy="${fmt(-h * 0.56)}" r="2"/>`
    + `<ellipse class="g-dash-ink" cx="${fmt(w * 0.46)}" cy="${fmt(-h * 0.52)}" rx="${fmt(w * 0.42)}" ry="${fmt(h * 0.3)}"/><ellipse class="g-dash-ink" cx="${fmt(w * 0.86)}" cy="${fmt(-h * 0.48)}" rx="${fmt(w * 0.15)}" ry="${fmt(h * 0.2)}"/>`,
  qiuyu: (w, h) => `<path class="g-dash-m-shell" d="M${fmt(w * 0.12)} ${fmt(-h * 0.12)}Q${fmt(w * 0.2)} ${fmt(-h * 1.02)} ${fmt(w * 0.96)} ${fmt(-h * 0.12)}Z"/>`
    + [0.38, 0.54, 0.7].map((k) => `<path class="g-dash-m-band" d="M${fmt(w * k)} ${fmt(-h * 0.14)}Q${fmt(w * (k - 0.05))} ${fmt(-h * 0.5)} ${fmt(w * (k - 0.1))} ${fmt(-h * 0.66)}"/>`).join('')
    + `<path class="g-dash-m-ear" d="M${fmt(w * 0.16)} ${fmt(-h * 0.5)}l-3 -12l7 9z"/><circle class="g-dash-m-eye is-gold" cx="${fmt(w * 0.14)}" cy="${fmt(-h * 0.3)}" r="2.2"/>`
    + `<path class="g-dash-ink" d="M${fmt(w * 0.12)} ${fmt(-h * 0.12)}Q${fmt(w * 0.2)} ${fmt(-h * 1.02)} ${fmt(w * 0.96)} ${fmt(-h * 0.12)}Z"/>`,
  bird: (w, h) => `<path class="g-dash-m-wing" d="M${fmt(w * 0.5)} ${fmt(-h * 0.5)}L${fmt(w * 0.95)} ${fmt(-h * 1.1)}L${fmt(w * 0.72)} ${fmt(-h * 0.45)}ZM${fmt(w * 0.5)} ${fmt(-h * 0.5)}L${fmt(w * 0.82)} ${fmt(-h * 0.02)}L${fmt(w * 0.66)} ${fmt(-h * 0.5)}Z"/>`
    + `<ellipse class="g-dash-m-body" cx="${fmt(w * 0.48)}" cy="${fmt(-h * 0.5)}" rx="${fmt(w * 0.3)}" ry="${fmt(h * 0.18)}"/><path class="g-dash-m-beak" d="M${fmt(w * 0.2)} ${fmt(-h * 0.56)}l-7 3l7 3z"/>`
    + `<circle class="g-dash-m-eye" cx="${fmt(w * 0.27)}" cy="${fmt(-h * 0.56)}" r="1.3"/><ellipse class="g-dash-ink" cx="${fmt(w * 0.48)}" cy="${fmt(-h * 0.5)}" rx="${fmt(w * 0.3)}" ry="${fmt(h * 0.18)}"/>`,
};
SHAPES.hawk = SHAPES.bird;
/** A mover: its box at `at` (moverAt), mirrored for one coming from ahead. */
function moverSvg(o, i, at) {
  const flip = o.pace < 0 ? `matrix(-1 0 0 1 ${fmt(o.w)} 0)` : '';
  return `<g class="g-dash-mover g-dash-m-${o.kind}" data-i="${i}" transform="${moverTransform(at)}"><g${flip ? ` transform="${flip}"` : ''}>${SHAPES[o.kind](o.w, o.h)}</g></g>`;
}
const moverTransform = (m) => `translate(${fmt(m.x)} ${fmt(GROUND - m.y)})`;
/** The chaser at the left edge of the screen, nearer the closer it is (`chase`, 1 just after a stumble); always a glimpse. */
const chaserX = (s) => -16 + (RX - 44) * s.chase;
function chaserSvg(s) {
  const k = s.level.chaser;
  const shape = k === 'boar' ? `<g transform="translate(-42 ${GROUND}) scale(1.15)">${SHAPES.boar(42, 40)}</g>`
    : `<path class="g-dash-lamp-beam" d="M6 ${GROUND - 34}L80 ${GROUND - 4}L80 ${GROUND - 64}Z"/><circle class="g-dash-lamp-glow" cx="0" cy="${GROUND - 34}" r="26"/>`
      + `<path class="g-dash-m-stick" d="M0 ${GROUND - 46}L-12 ${GROUND - 70}"/><ellipse class="g-dash-lamp" cx="0" cy="${GROUND - 34}" rx="9" ry="11"/>`
      + `<path class="g-dash-lamp-band" d="M-6 ${GROUND - 44}h12M-6 ${GROUND - 24}h12"/><path class="g-dash-m-stick" d="M0 ${GROUND - 23}v7"/>`
      + `<ellipse class="g-dash-ink" cx="0" cy="${GROUND - 34}" rx="9" ry="11"/>`;
  return `<g class="g-dash-chaser g-dash-chaser-${k}" transform="${chaserAt(s)}">${shape}</g>`;
}
const chaserAt = (s) => `translate(${fmt(chaserX(s))} ${fmt(Math.sin(s.clock / 140) * 1.5)})`;
/** The 「!」: at the edge the mover comes from (behind: the left; ahead: over it, held on the board), how to dodge it, and a ring
    that closes when the press falls (hintOf's `at`). */
const HOW = { jump: '↑', double: '↑↑', slide: '↓' };
const HINT_IN = 28; // the 「!」's middle, this far in from the frame's edge
export function hintSvg(s) {
  const h = isChase(s.level) && s.phase === 'play' ? hintOf(s) : null;
  if (!h) return '';
  const o = s.lay.movers[h.i], m = moverAt(s, o), sx = RX + (m.x + m.w / 2) - s.x;
  // inside the frame with its ring at its widest (r 26); from behind, above the chaser's 灯笼 (it tops at GROUND − 70)
  const x = h.from === 'behind' ? HINT_IN : Math.min(W - HINT_IN, Math.max(HINT_IN, sx)), y = h.from === 'behind' ? GROUND - 92 : Math.max(HINT_IN, Math.min(GROUND - 44, GROUND - m.y - m.h - 18));
  const k = Math.max(0, Math.min(1, (h.tau - h.at) / (WARN_MS / 1000 - h.at)));
  return `<g class="g-dash-hint is-${h.how}${h.from === 'behind' ? ' is-behind' : ''}" transform="translate(${fmt(x)} ${fmt(y)})">`
    + `<circle class="g-dash-hint-ring" r="${fmt(11 + 15 * k)}"/><circle class="g-dash-hint-face" r="11"/><circle class="g-dash-ink" r="11"/>`
    + `<text class="g-dash-hint-bang" y="4.5">!</text><text class="g-dash-hint-how" y="25">${HOW[h.how]}</text></g>`;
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
  if (isClimb(s.level)) return `translate(${fmt(FACE + s.h)} ${fmt(RY - SIZE)})`;
  if (s.slideT > 0 && s.grounded) return `translate(${RX - 3} ${fmt(GROUND - s.h - SLIDE_H)}) scale(1.25 0.5)`; // the chase's slide: low and long
  return `translate(${RX} ${fmt(s.flip ? ROOFY + s.h : GROUND - s.h - SIZE)})`;
};
const trailAt = (s, p) => {
  const r = SIZE / 2;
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

/** The runner: a white 灵珠, outlined, a gold fleck that turns as it spins, a short trail behind. */
function runnerSvg(s) {
  const r = SIZE / 2, [cx, cy] = trailAt(s, s);
  const trail = Array.from({ length: TRAIL }, (_, i) => `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r * (0.78 - i * 0.12))}" style="opacity:0"/>`).join('');
  return `<g class="g-dash-trail">${trail}</g><g class="g-dash-runner" transform="${runnerAt(s)}">`
    + `<circle class="g-dash-pearl" cx="${fmt(r)}" cy="${fmt(r)}" r="${fmt(r)}"/>`
    + `<path class="g-dash-pearl-shade" d="M${fmt(r * 0.25)} ${fmt(r * 1.55)}A${fmt(r)} ${fmt(r)} 0 0 0 ${fmt(r * 1.9)} ${fmt(r * 0.7)}A${fmt(r * 1.1)} ${fmt(r * 1.1)} 0 0 1 ${fmt(r * 0.25)} ${fmt(r * 1.55)}Z"/>`
    + `<g class="g-dash-spin" transform="rotate(${fmt(s.spin)} ${fmt(r)} ${fmt(r)})"><circle class="g-dash-seam" cx="${fmt(r * 1.42)}" cy="${fmt(r * 1.2)}" r="${fmt(r * 0.2)}"/></g>`
    + `<circle class="g-dash-pearl-glint" cx="${fmt(r * 0.62)}" cy="${fmt(r * 0.6)}" r="${fmt(r * 0.2)}"/>`
    + `<circle class="g-dash-ink" cx="${fmt(r)}" cy="${fmt(r)}" r="${fmt(r)}"/></g>`;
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
  const C = CHASERS[s.level.chaser];
  if (s.won) return tr(s.level.end, lang) || t.won;
  if (s.phase === 'dead') return C && s.caughtNow ? tr(C.caught, lang) : t.dead;
  if (s.phase === 'ready' && s.first) return tr(s.level.say, lang) || t.go;
  if (C && s.grace > 0) return tr(C.stumble, lang);
  return tr(markAt(s), lang) || tr(s.level.book, lang);
}
/** The level's mark (its 起 · 承 · 合, a hint) the runner is within MARK_BEATS of, else none. */
const MARK_BEATS = 6;
function markAt(s) {
  const u = s.lay.beatAt(s.x);
  return (s.level.marks ?? []).filter(([b]) => b <= u && u - b < MARK_BEATS).at(-1)?.[1] ?? null;
}

/** The board's whole markup for a state (the page lays it once, then moves it each frame). */
export function html(s, lang = 'zh') {
  const t = T[lang] || T.zh;
  if (!s.level) return `<div class="g-dash g-ink"><p class="g-line-say">—</p></div>`;
  const climb = isClimb(s.level), chase = isChase(s.level);
  const card = `<div class="g-qm-card g-dash-card"><b>${esc(tr(s.level.title, lang))}</b><span>${esc(tr(s.level.book, lang))}</span></div>`;
  return `<div class="g-dash g-ink${chase ? ' is-chase' : ''}${s.won ? ' is-won' : ''}${s.phase === 'ready' && s.first ? ' is-titled' : ''}${s.practice ? ' is-practice' : ''}" data-level="${esc(s.level.id ?? '')}">`
    + `<div class="g-head g-dash-head">${headHtml(s, t)}</div>`
    + `<div class="g-dash-board g-hold${climb ? ' is-climb' : ''}" data-g-hold="" data-land="${landOf(s.level)}">${backHtml(s.level)}`
    + `<svg class="g-scene g-dash-scene" viewBox="0 0 ${climb ? CW : W} ${climb ? CH : H}" role="img" aria-label="${esc(tr(s.level.title ?? meta.name, lang))}" focusable="false">`
    + `${s.level.backdrop ? '' : `<g class="g-dash-far-g" transform="${farAt(s)}">${farSvg(s.lay)}</g>`}${climb ? windSvg() : ''}`
    + `<g class="g-dash-world" transform="${worldAt(s)}">${worldSvg(s)}</g>${chase ? chaserSvg(s) : ''}${runnerSvg(s)}<g class="g-dash-fx"></g>`
    + `${chase ? `<g class="g-dash-hints">${hintSvg(s)}</g>` : ''}</svg>${card}</div>`
    + `<p class="g-line-say">${esc(sayOf(s, t, lang))}</p>`
    + `<div class="g-qm-row"><span class="g-qm-hint">${forInput(chase ? t.chaseHint : t.hint)}</span><span class="g-dash-tools">`
    + `${chase ? `<button type="button" class="g-btn g-dash-slide" data-g="slide">${t.slide}</button>` : ''}`
    + `<button type="button" class="g-btn g-btn-quiet g-dash-practice" data-g="practice">${s.practice ? t.practiceOn : t.practice}</button></span></div>`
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
  let board, worldG, farG, runner, spin, head, say, root, trail = [], risers = [], movers = [], chaser, hints, hintKey = '';
  const bind = () => {
    const $ = (q) => host.querySelector(q);
    board = $('.g-dash-board'); worldG = $('.g-dash-world'); farG = $('.g-dash-far-g'); runner = $('.g-dash-runner'); spin = $('.g-dash-spin');
    head = $('.g-dash-head'); say = $('.g-line-say'); root = $('.g-dash');
    trail = [...host.querySelectorAll('.g-dash-trail circle')];
    risers = [...host.querySelectorAll('.g-dash-rise-spike')];
    movers = [...host.querySelectorAll('.g-dash-mover')]; chaser = $('.g-dash-chaser'); hints = $('.g-dash-hints'); hintKey = '';
  };
  lay();
  if (!s.live) return { won: false, left: true };
  const t = T[lang] || T.zh;
  let last = { head: '', say: '', practice: s.practice }, heard = soundSnap(s), past = [];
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
  // the chase: each mover where the runner's place puts it (shown only near the board), the chaser by its nearness, the 「!」
  const paintChase = () => {
    if (!chaser) return;
    movers.forEach((g) => {
      const o = s.lay.movers[Number(g.dataset.i)], near = Math.abs(tauOf(s, o)) < 3;
      g.style.display = near ? '' : 'none';
      if (near) g.setAttribute('transform', moverTransform(moverAt(s, o)));
    });
    chaser.setAttribute('transform', chaserAt(s));
    const svg = hintSvg(s);
    if (svg !== hintKey) { hints.innerHTML = svg; hintKey = svg; }
  };
  const paint = () => {
    const now = soundSnap(s);
    for (const e of sounds(heard, now)) shell?.sound?.(e);
    heard = now;
    if (s.practice !== last.practice) { last = { head: '', say: '', practice: s.practice }; lay(); }
    worldG.setAttribute('transform', worldAt(s));
    runner.setAttribute('transform', runnerAt(s));
    spin.setAttribute('transform', `rotate(${fmt(s.spin)} ${fmt(SIZE / 2)} ${fmt(SIZE / 2)})`);
    farG?.setAttribute('transform', farAt(s));
    risers.forEach((g) => g.setAttribute('transform', riseTransform(riseAt(s.lay, s, s.lay.risers[Number(g.parentNode.dataset.i)]))));
    paintTrail();
    paintChase();
    const h = headHtml(s, t);
    if (h !== last.head) { head.innerHTML = h; last.head = h; }
    const line = sayOf(s, t, lang);
    if (line !== last.say) { say.textContent = line; last.say = line; }
    root.classList.toggle('is-dead', s.phase === 'dead');
    root.classList.toggle('is-grace', s.grace > 0 && s.phase === 'play');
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
    const frame = (now) => {
      if (done) return;
      const dt = Math.min(100, now - prev);
      prev = now;
      if (doc.visibilityState === 'visible' && !paused()) { s = tick(s, dt); paint(); }
      if (s.won) return settle();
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
    // the chase's slide: the button at once on touch (no click's wait), ↓ or S on a keyboard
    on(host, 'pointerdown', (e) => { if (e.button === 0 && !paused() && e.target.closest?.('[data-g="slide"]')) { e.preventDefault(); apply('slide'); } });
    // the shell's ↺ (games/shell.js restartHtml) in the frame's bar: this board's
    on(doc, 'click', (e) => {
      const b = e.target.closest?.('[data-g="restart"]');
      if (b && b.closest('.gshell') && b.closest('.gshell') === host.closest('.gshell')) apply('restart');
    });
    const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '') || e.target?.isContentEditable;
    on(doc, 'keydown', (e) => {
      if ((e.code === 'ArrowDown' || e.code === 'KeyS') && isChase(s.level) && !typing(e) && host.isConnected && !paused()) { e.preventDefault(); if (!e.repeat) apply('slide'); return; }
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
