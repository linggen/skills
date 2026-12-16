// lingtian-zheng.js — the 狰 living on the field (design.md § 狰 · 在田里): painted frames (art/lingtian/zheng/<name>.webp) swapped per
// pose and moved across the scene by position only — a picture is never squashed or wobbled (Hanli 2026-12-14: 「别用一张来回晃」).
// `setPose` is the one place that places it and picks its frames; the day's walk, 银月's bubble and a tap all go through it.
// The figure is one node the controller lays back into the scene after every repaint (`attach`), so a walk survives a redraw.
import { ZHENG_FRAMES } from './lingtian.js';

const depth = (y) => 0.42 + 0.58 * (y / 100);
/* Where it goes, % of the scene (its feet). The path points follow the painted footpath of the ground art. */
const AT = {
  home: { x: 80, y: 97 }, path1: { x: 46, y: 88 }, path2: { x: 49, y: 66 }, path3: { x: 53, y: 48 },
  stoneSide: { x: 88, y: 62 }, behindStone: { x: 95, y: 55 },
};
const FLY = [{ x: 40, y: 72 }, { x: 30, y: 62 }, { x: 42, y: 52 }, { x: 34, y: 44 }];
/* The frames each pose plays, and how fast (ms a frame). The frames face right; --f flips them. */
const FRAMES = {
  idle: { f: ['sit1', 'sit2'], ms: 420 }, walk: { f: ['walk1', 'walk2', 'walk3', 'walk4'], ms: 150 }, hop: { f: ['walk1', 'walk2', 'walk3', 'walk4'], ms: 110 },
  crouch: { f: ['eat'] }, roll: { f: ['roll'] }, sleep: { f: ['sleep'] }, bristle: { f: ['bristle'] }, hide: { f: ['sit1'] }, rub: { f: ['sit1', 'sit2'], ms: 260 },
};

/* `src(name)` → the frame's url; `flySrc`: the butterfly it chases; `ripe()` → { x, y, face, herb } where a ripe herb waits (or null); `still`: no walking (reduced motion). */
export function createZheng({ src, flySrc, ripe, still = false, doc = document }) {
  const el = doc.createElement('div');
  el.className = 'lt-z pose-idle';
  el.innerHTML = '<div class="lt-zthink" hidden><img alt=""></div><div class="lt-zface"><img class="lt-zimg" alt=""></div><img class="lt-fly" alt="" hidden><span class="lt-zz"><i>z</i><i>z</i><i>Z</i></span>';
  const img = el.querySelector('.lt-zimg'), think = el.querySelector('.lt-zthink'), fly = el.querySelector('.lt-fly');
  const L = { gen: 0, pos: { ...AT.home }, pose: 'idle', face: 1, resumeT: 0, frameT: 0 };
  for (const n of ZHENG_FRAMES) { const p = new Image(); p.src = src(n); }

  const playFrames = (pose) => {
    clearInterval(L.frameT);
    const { f, ms } = FRAMES[pose];
    let k = 0;
    img.src = src(f[0]);
    if (f.length > 1 && !still) L.frameT = setInterval(() => { k = (k + 1) % f.length; img.src = src(f[k]); }, ms);
  };
  /* Place it: where, which way it faces, what it is doing, how long the move takes. */
  function setPose(pose, at, { ms = 0, face } = {}) {
    const pos = at || L.pos, f = face ?? (pos.x < L.pos.x - 0.5 ? -1 : pos.x > L.pos.x + 0.5 ? 1 : L.face || 1);
    el.style.setProperty('--t', `${ms}ms`);
    el.style.left = `${pos.x}%`; el.style.top = `${pos.y}%`;
    el.style.setProperty('--d', depth(pos.y).toFixed(3)); el.style.setProperty('--f', f);
    el.className = `lt-z pose-${pose}`;
    playFrames(pose);
    Object.assign(L, { pos: { x: pos.x, y: pos.y }, pose, face: f });
    const r = ripe();
    think.hidden = !(r && (pose === 'crouch' || (pose === 'idle' && pos.x > 70)));
    if (r) think.querySelector('img').src = r.herbSrc ?? '';
    fly.hidden = pose !== 'hop';
  }
  // How long it rests between outings (ms): sitting at home, then asleep by the stone.
  const REST = { sit: 30000, sleep: 45000 };
  const wait = (ms, gen) => new Promise((ok, no) => setTimeout(() => (gen === L.gen ? ok() : no(new Error('stop'))), ms));
  async function walk(to, ms, gen) { setPose('walk', to, { ms }); await wait(ms, gen); }
  async function chase(gen) {
    fly.src = flySrc;
    for (const [k, p] of FLY.entries()) {
      fly.style.left = `${p.x}%`; fly.style.top = `${p.y}%`;
      await wait(k ? 250 : 50, gen);
      setPose('hop', { x: p.x + 7, y: p.y + 10 }, { ms: 950 });
      fly.hidden = false;
      await wait(1050, gen);
    }
    fly.hidden = true;
    await wait(600, gen);
  }
  /* Its day is mostly rest: a long sit at home, one outing, a long sleep by the stone. The butterfly chase is every
     other outing (Hanli 2026-12-16: 「狰在灵田里移动太频繁, 让它别太频繁做动作」 — it had rested 5 s and slept 8 s). */
  async function dayPlan(gen) {
    for (let round = 0; ; round += 1) {
      setPose('idle', AT.home, { ms: 2200 }); await wait(REST.sit, gen);
      await walk(AT.path1, 2400, gen);
      await walk(AT.path2, 2600, gen);
      const r = ripe();
      if (r) { await walk(r, 2200, gen); setPose('crouch', r, { face: r.face }); await wait(4800, gen); }
      await walk(AT.path2, 1800, gen);
      if (round % 2 === 1) { await chase(gen); setPose('roll'); await wait(1500, gen); }
      await walk(AT.path1, 2400, gen);
      await walk(AT.stoneSide, 2000, gen);
      setPose('sleep', AT.stoneSide, { face: 1 }); await wait(REST.sleep, gen);
    }
  }
  const stop = () => { L.gen += 1; clearTimeout(L.resumeT); };
  function start(delay = 0) {
    const gen = ++L.gen;
    clearTimeout(L.resumeT);
    if (still) return;
    L.resumeT = setTimeout(() => dayPlan(gen).catch(() => { /* stopped by a newer plan */ }), delay);
  }
  /* 银月 spoke: it bristles, then hides behind the big stone until she is quiet. */
  function bristle(quietMs) {
    stop();
    const gen = L.gen;
    setPose('bristle');
    if (still) return;
    wait(1300, gen).then(() => { setPose('walk', AT.behindStone, { ms: 1100 }); return wait(1100, gen); })
      .then(() => { setPose('hide', AT.behindStone, { face: -1 }); start(quietMs); }).catch(() => { /* stopped */ });
  }
  /* A tap: it turns and rubs, then goes on with its day. */
  function rub() {
    stop();
    setPose('rub', L.pos, { face: -(L.face || 1) });
    if (!still) L.resumeT = setTimeout(() => start(), 7000);
  }
  setPose('idle', AT.home, { face: 1 });
  return { el, setPose, start, stop, bristle, rub, pose: () => L.pose,
    /* Lay the figure into the scene's slot (a repaint made a new one): its place and frames are kept. */
    attach(slot) { if (slot && el.parentNode !== slot) slot.appendChild(el); } };
}
