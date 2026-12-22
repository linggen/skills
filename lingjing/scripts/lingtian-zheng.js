// lingtian-zheng.js — the 狰 living on the field (design.md § 狰 · 在田里): painted frames (art/lingtian/zheng/<name>.webp) swapped per
// pose and moved across the scene by position only — a picture is never squashed or wobbled (Hanli 2026-12-14: 「别用一张来回晃」).
// `setPose` is the one place that places it and picks its frames; the day's walk, 银月's bubble and a tap all go through it.
// The figure is one node the controller lays back into the scene after every repaint (`attach`), so a walk survives a redraw.
// Asleep is the rules' fact (Look's `zheng.asleep`, handed in by `rest` on every read): while it holds, it lies in the sleep pose and
// nothing walks it off — not its day, a tap or 银月's word. The verbs' motions (修行, 散步, 喂食, 睡觉) play once and then settle into it.
import { ZHENG_FRAMES } from './lingtian.js';
import { HOLD_MARK, PACE, drillSteps } from './lingtian-drill.js';

const depth = (y) => 0.42 + 0.58 * (y / 100);
/* Where it goes, % of the scene (its feet). The path points follow the painted footpath of the ground art. */
const AT = {
  home: { x: 80, y: 97 }, path1: { x: 46, y: 88 }, path2: { x: 49, y: 66 }, path3: { x: 53, y: 48 },
  stoneSide: { x: 88, y: 62 }, behindStone: { x: 95, y: 55 }, spring: { x: 64, y: 97 },
};
const FLY = [{ x: 40, y: 72 }, { x: 30, y: 62 }, { x: 42, y: 52 }, { x: 34, y: 44 }];
/* The frames each pose plays, and how fast (ms a frame). The frames face right; --f flips them. */
const FRAMES = {
  idle: { f: ['sit1', 'sit2'], ms: 420 }, walk: { f: ['walk1', 'walk2', 'walk3', 'walk4'], ms: 150 }, hop: { f: ['walk1', 'walk2', 'walk3', 'walk4'], ms: 110 },
  crouch: { f: ['eat'] }, // its day: it stoops by a ripe herb
  meal: { f: ['eat1', 'eat2', 'eat3', 'eat2', 'eat3', 'eat4'], ms: 300 }, // 喂食: sees the 萝卜, bites, chews, licks its lips (2026-12-21)
  roll: { f: ['roll'] }, sleep: { f: ['sleep'] }, bristle: { f: ['bristle'] }, hide: { f: ['sit1'] }, rub: { f: ['sit1', 'sit2'], ms: 260 },
  ready: { f: ['walk1'] }, dash: { f: ['walk1', 'walk2', 'walk3', 'walk4'], ms: 90 }, heed: { f: ['sit1'] }, lick: { f: ['walk2', 'eat4'], ms: 250 }, // 训练 (lingtian-drill.js); 舔伤's tongue is the meal's last frame
  cultivate: { f: ['sit1'] }, // 修行: it sits still by the 灵泉; the breathing glow is lingtian.css's (`.pose-cultivate`)
};
/* The breakthrough's light on it (design-lingchong § 5): a pillar for a new realm or stage, a short glow for a new 层 — ms it stands. */
const FX_MS = { rise: 3200, layer: 1500 };
/* 修行's sitting before it lies down to sleep (ms). */
const CULTIVATE_MS = 6000;
/* Its glad roll after its 性格's liked verb (the rules' `liked`, design-lingchong § 10) — ms it rolls. */
const GLAD_MS = 1100;

/* `src(name)` → the frame's url; `flySrc`: the butterfly it chases; `ripe()` → { x, y, face, herb } where a ripe herb waits (or null); `still`: no walking (reduced motion). */
export function createZheng({ src, flySrc, ripe, still = false, doc = document }) {
  const el = doc.createElement('div');
  el.className = 'lt-z pose-idle';
  el.innerHTML = '<div class="lt-zthink" hidden><img alt=""></div><div class="lt-zface"><img class="lt-zimg" alt=""></div><img class="lt-fly" alt="" hidden><span class="lt-zz"><i>z</i><i>z</i><i>Z</i></span>';
  const zface = el.querySelector('.lt-zface'), img = el.querySelector('.lt-zimg'), think = el.querySelector('.lt-zthink'), fly = el.querySelector('.lt-fly');
  // `on`: its day runs (the panel is open); `asleep`: the rules' fact; `held`: lying asleep now; `seq`: a verb's motion is playing;
  // `owed`: a verb laid it down (睡觉, or its last 精力 spent) and no read has said asleep yet; `drill`: { cue, marked } while a 训练 is seen — the class
  // the sheet steps down for and her light goes by (lingtian.css `.is-drill` · `.is-cue`), kept through every pose of it.
  const L = { gen: 0, pos: { ...AT.home }, pose: 'idle', face: 1, resumeT: 0, frameT: 0, on: false, asleep: false, held: false, seq: false, owed: false, drill: null };
  const lights = new Set(); // the lights standing on it now (`light`), each { node, t0 }
  for (const n of ZHENG_FRAMES) { const p = new Image(); p.src = src(n); }

  const playFrames = (pose) => {
    clearInterval(L.frameT);
    const { f, ms } = FRAMES[pose];
    let k = 0;
    L.first = src(f[0]);
    img.src = L.first;
    if (f.length > 1 && !still) L.frameT = setInterval(() => { k = (k + 1) % f.length; img.src = src(f[k]); }, ms);
  };
  /* The frames' set can change under it (a new stage, lingtian.js zhengArt): lay in the pose's frames again from the new set, once, and
     warm it. A pose whose first frame is the same url is left playing. */
  function refresh() {
    if (src(FRAMES[L.pose].f[0]) === L.first) return;
    for (const n of ZHENG_FRAMES) { const p = new Image(); p.src = src(n); }
    playFrames(L.pose);
  }
  /* Place it: where, which way it faces, what it is doing, how long the move takes. */
  function setPose(pose, at, { ms = 0, face } = {}) {
    const pos = at || L.pos, f = face ?? (pos.x < L.pos.x - 0.5 ? -1 : pos.x > L.pos.x + 0.5 ? 1 : L.face || 1);
    el.style.setProperty('--t', `${ms}ms`);
    el.style.left = `${pos.x}%`; el.style.setProperty('--x', `${-pos.x}%`); el.style.top = `${pos.y}%`;
    el.style.setProperty('--d', depth(pos.y).toFixed(3)); el.style.setProperty('--f', f);
    el.className = `lt-z pose-${pose}${L.drill ? ' is-drill' : ''}${L.drill?.cue ? ' is-cue' : ''}`;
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
  /* Its day is mostly rest: a long sit at home, one outing, a long sit by the stone. The butterfly chase is every
     other outing (Hanli 2026-12-16: 「狰在灵田里移动太频繁, 让它别太频繁做动作」 — it had rested 5 s and slept 8 s). The rest by the
     stone is a sit, not the sleep pose: the sleep pose says the rules' asleep (Hanli 2026-12-16 灵宠: asleep, then awake). */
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
      setPose('idle', AT.stoneSide, { face: 1 }); await wait(REST.sleep, gen);
    }
  }
  const halt = () => { L.gen += 1; clearTimeout(L.resumeT); const over = L.drill?.over; L.drill = null; over?.(); };
  /* It lies down where it stands and stays (the rules say asleep). */
  function lieDown() {
    halt();
    Object.assign(L, { held: true, seq: false });
    setPose('sleep', L.pos, { face: L.face });
  }
  /* Its day goes on — unless the rules say it sleeps: then it lies down instead (THE gate every resume passes: a tap, her quiet, a verb's end). */
  function start(delay = 0) {
    L.on = true;
    if (L.asleep) return lieDown();
    const gen = ++L.gen;
    clearTimeout(L.resumeT);
    if (L.held || L.seq) setPose('idle', L.pos); // up from its sleep, or a verb's motion done: it sits where it is until its day moves it
    L.held = false; L.seq = false;
    if (still) return;
    L.resumeT = setTimeout(() => dayPlan(gen).catch(() => { /* stopped by a newer plan */ }), delay);
  }
  /* A verb's motion: played once over whatever it was doing, then it settles — asleep or on with its day. `liked`: the verb its 性格
     likes (the rules said so) — a glad roll follows its motion, THE one pose a nature adds. */
  function play(steps, { sleepsAfter = false, liked = false } = {}) {
    halt();
    const gen = L.gen;
    Object.assign(L, { seq: true, held: false });
    if (sleepsAfter) Object.assign(L, { asleep: true, owed: true });
    const glad = async () => { if (!liked) return; setPose('roll'); await wait(still ? 0 : GLAD_MS, gen); };
    steps(gen).then(glad).then(() => { if (gen === L.gen) start(); }).catch(() => { /* stopped by a newer motion */ });
  }
  /* 银月 spoke: it bristles, then hides behind the big stone until she is quiet. Asleep, it sleeps on. */
  function bristle(quietMs) {
    if (L.held || L.drill) return; // a drill is not broken off by a word
    halt();
    const gen = L.gen;
    setPose('bristle');
    if (still) return;
    wait(1300, gen).then(() => { setPose('walk', AT.behindStone, { ms: 1100 }); return wait(1100, gen); })
      .then(() => { setPose('hide', AT.behindStone, { face: -1 }); start(quietMs); }).catch(() => { /* stopped */ });
  }
  /* A stroke the rules took (抚触): it turns and rubs, then goes on with its day. */
  function rub(liked = false) {
    if (L.held) return;
    play(async (gen) => { setPose('rub', L.pos, { face: -(L.face || 1) }); await wait(still ? 0 : 7000, gen); }, { liked });
  }
  /* 喂食: it eats — the meal's frames once through — then sits again, or lies down when that meal was its last 精力. */
  function eat(sleepsAfter = false, liked = false) {
    play(async (gen) => { setPose('meal'); await wait(still ? 900 : FRAMES.meal.f.length * FRAMES.meal.ms, gen); }, { sleepsAfter, liked });
  }
  /* 散步: a short turn of the path and home again. */
  function stroll(sleepsAfter = false, liked = false) {
    play(async (gen) => {
      await walk(AT.path1, 2400, gen); await walk(AT.path2, 2600, gen);
      await walk(AT.path1, 2200, gen); await walk(AT.home, 2400, gen);
    }, { sleepsAfter, liked });
  }
  /* 训练, played off its one table (lingtian-drill.js): `trained` is the rules' answer, `tag` the words that stand over it at the end.
     `shown()` runs as they come up and `over()` once the drill is done or broken off by another motion — each once, `shown` always first,
     so nothing that waits for the drill waits for ever. It ends on its way home, or lying down when that drill was its last 精力. */
  function drill(trained, { tag = '', sleepsAfter = false, liked = false, shown = () => {}, over = () => {} } = {}) {
    let told = false, done = false;
    const lit = []; // the drill's lights go with it, broken off or not
    const tell = () => { if (!told) { told = true; shown(); } }, end = () => { if (!done) { done = true; lit.forEach((out) => out()); tell(); over(); } };
    play(async (gen) => {
      const mine = { cue: false, marked: false, over: end };
      L.drill = mine;
      let base = { ...L.pos };
      for (const st of drillSteps(trained.does, trained.taught)) {
        if (st.after) { L.drill = null; end(); if (sleepsAfter) return; }
        else mine.cue = Boolean(st.cue);
        if (st.at) base = { ...st.at };
        const face = st.face === 0 ? (base.x > 50 ? -1 : 1) : st.face ?? L.face, to = st.at ?? { x: base.x + (st.dx ?? 0) * face, y: base.y };
        const ms = still ? 0 : st.walk ? Math.round(Math.hypot(to.x - L.pos.x, to.y - L.pos.y) * PACE) : st.move ?? 0;
        setPose(st.pose, to, { ms, ...(st.walk ? {} : { face }) });
        const hold = st.walk ? ms : st.mark && trained.mark ? HOLD_MARK : st.hold;
        if (st.fx) lit.push(light(`is-${st.fx}`, st.hold, zface));
        if (st.mark) {
          lit.push(light(`lt-ztag${trained.mark && trained.mark !== 'first' ? ' is-up' : ''}`, hold, el, tag));
          if (trained.mark && trained.mark !== 'first') lit.push(light('lt-zfx is-layer', FX_MS.layer));
          mine.marked = true;
          tell();
        }
        await wait(hold, gen);
      }
    }, { sleepsAfter, liked });
  }
  /* 修行: it goes to the 灵泉 and sits with a breathing glow, then lies down there (修行 spends all its 精力; it always sleeps after). */
  function cultivate() {
    play(async (gen) => {
      await walk(AT.spring, 2000, gen);
      setPose('cultivate', AT.spring, { face: -1 }); await wait(CULTIVATE_MS, gen);
    }, { sleepsAfter: true });
  }
  /* 睡觉: it lies down now — after its glad roll when sleep is what its 性格 likes (懒). */
  function sleep(liked = false) {
    if (liked) return play(async () => {}, { sleepsAfter: true, liked });
    Object.assign(L, { asleep: true, owed: true }); lieDown();
  }
  /* The rules' read, on every Look: asleep lays it down (unless a verb's motion is playing — that settles into it), awake gets it up. */
  function rest(asleep) {
    // A verb that lays it down is ahead of the reads: the page repaints with the read from before the move (lingtian-page.js run), and
    // that awake must not get it up again, nor cut short a 修行 that ends asleep. The first asleep read settles it (`owed` cleared).
    if (asleep) L.owed = false;
    else if (L.owed) return;
    L.asleep = Boolean(asleep);
    if (!L.on || L.seq) return;
    if (L.asleep && !L.held) lieDown();
    else if (!L.asleep && L.held) start();
  }
  /* A light on it for `ms`, in `host` (its face, which turns with it, or itself). A repaint lays the figure in again, which restarts a CSS
     animation — `attach` sets each standing light's delay back by the time it has stood, so it plays on from where it was. */
  function light(cls, ms, host = el, text = '') {
    const node = doc.createElement('i');
    node.className = cls.startsWith('is-') ? `lt-zdo ${cls}` : cls;
    if (text) node.textContent = text;
    host.appendChild(node);
    const it = { node, t0: Date.now() };
    lights.add(it);
    const gone = () => { node.remove(); lights.delete(it); };
    setTimeout(gone, ms);
    return gone;
  }
  /* The breakthrough's light on it, once: `rise` a pillar, `layer` a short glow. A new one takes the last one's place. */
  let risen = null;
  function flash(kind) { risen?.(); risen = light(`lt-zfx is-${kind}`, FX_MS[kind] ?? FX_MS.layer); }
  /* The panel closed: its day stops (it starts again with the next open). */
  function stop() { halt(); Object.assign(L, { on: false, seq: false, held: false, owed: false }); }
  setPose('idle', AT.home, { face: 1 });
  return { el, setPose, start, stop, bristle, rub, eat, stroll, drill, cultivate, sleep, rest, flash, refresh, pose: () => L.pose, drilling: () => Boolean(L.drill), marked: () => Boolean(L.drill?.marked),
    /* Lay the figure into the scene's slot (a repaint made a new one): its place, frames and light are kept. */
    attach(slot) {
      if (!slot || el.parentNode === slot) return;
      slot.appendChild(el);
      for (const { node, t0 } of lights) node.style.animationDelay = `${-(Date.now() - t0)}ms`;
    } };
}
