// lesson-range.js — the straw dummy in the 讲堂 that a made seal strikes, in 师父传印's lesson, drill and errand step (Hanli
// 2026-12-06: 「结印课堂, 最好能有个靶子打一下, 现在只有手印. 每个手印会出相应的法术, 打到靶子有法术特效和破坏力. 这个特效和破坏
// 力要和塔防里应用时的一致」). The spell is the 塔防 boards' own: what it does is spellbook.js's (spellOn at the reference unit,
// 守墙关's, × his mastery), how it looks is fx-canvas.js's drawSpell — the very function 守炉 draws its spells with.
//
// It only shows: lesson.js calls it when the flow has made a seal (the end of 跟, the 考 passed, each seal of a drill's
// chain) and on a 走火 (a wrong tap; a wrong seal held in a timed step). Nothing here feeds flow.js; a failure here is
// caught by the caller and the steps go on.
//
//   hitOf(move, { K })  → { n, root, slow, slowFor, push }   pure: the number on the dummy and what it holds
//   mountRange(host, { words, target, reducedMotion }) → { cast(move, K), fizzle(), destroy() }
import { drawSpell } from './fx-canvas.js';
import { lookArts } from './flight.js';
import { REFERENCE_UNIT, lookOf, spellOn } from './spellbook.js';

const ART = {
  room: new URL('../zhazhai/art/place-jiangtang.webp', import.meta.url).href,
  dummy: new URL('../zhazhai/art/dummy.webp', import.meta.url).href,
  hit: new URL('./art/dummy-hit.webp', import.meta.url).href,
  down: new URL('./art/dummy-down.webp', import.meta.url).href,
  caster: new URL('../shouqiang/art/xiaoman-cast.webp', import.meta.url).href,
  fizzle: new URL('./art/fizzle.webp', import.meta.url).href,
};
const spellPic = (art) => new URL(`./art/${art}.webp`, import.meta.url).href;
const FIELD_W = 540; // the 塔防 boards' width: a look's sizes and reaches are in its pixels
const LAND_S = 0.6; // the landing's light, after the flight
const round1 = (x) => Math.round(x * 10) / 10;
const fill = (tpl, o) => String(tpl ?? '').replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

/** The dummy's number and holds for `move` at mastery `K`: spellbook.js's, at the reference unit. */
export function hitOf(move, { K = 1 } = {}) {
  const d = spellOn(move, { unit: REFERENCE_UNIT, K });
  return { n: Math.round(d.dmg), root: round1(d.root), slow: d.slow, slowFor: round1(d.slowFor), push: d.push };
}

export function mountRange(host, { words = {}, target = {}, reducedMotion = false } = {}) {
  const doc = host.ownerDocument, win = doc.defaultView ?? globalThis;
  const max = Math.max(1, target?.hp ?? 1000), standMs = target?.standMs ?? 1600;
  host.innerHTML = `<div class="jl-range" style="background-image:url('${ART.room}')" aria-hidden="true">`
    + `<img class="jl-caster" alt="" src="${ART.caster}">`
    + `<span class="jl-target"><img class="jl-dummy" alt="" src="${ART.dummy}"><i class="jl-hp"><b></b></i></span>`
    + `<canvas class="jl-fx"></canvas><span class="jl-pops"></span></div>`;
  const box = host.querySelector('.jl-range'), $ = (s) => box.querySelector(s);
  const canvas = $('.jl-fx'), ctx = canvas.getContext('2d');
  const pics = {};
  for (const a of lookArts()) { const im = new win.Image(); im.src = spellPic(a); pics[a] = im; }
  for (const k of ['hit', 'down']) { const im = new win.Image(); im.src = ART[k]; } // warm the frames
  const pic = (a) => (pics[a]?.complete && pics[a].naturalWidth ? pics[a] : null);
  let hp = max, down = false, frameT = 0, fxs = [], raf = 0, last = 0, gone = false;
  const timers = new Set();
  const later = (fn, ms) => { const t = win.setTimeout(() => { timers.delete(t); if (!gone) fn(); }, ms); timers.add(t); };

  const showHp = () => { $('.jl-hp b').style.width = `${Math.max(0, (hp / max) * 100)}%`; };
  const frame = (k) => { $('.jl-dummy').src = ART[k]; };
  const pop = (text, cls, at) => {
    const el = doc.createElement('span');
    el.className = `jl-pop ${cls}`;
    el.textContent = text;
    el.style.left = `${at.x}px`; el.style.top = `${at.y}px`;
    $('.jl-pops').append(el);
    later(() => el.remove(), reducedMotion ? 1200 : 1100);
  };
  const where = () => {
    const r = box.getBoundingClientRect(), c = $('.jl-caster').getBoundingClientRect(), t = $('.jl-target').getBoundingClientRect();
    return {
      W: r.width, H: r.height,
      hand: { x: c.left - r.left + c.width * 0.78, y: c.top - r.top + c.height * 0.22 },
      dummy: { x: t.left - r.left + t.width / 2, y: t.top - r.top + t.height * 0.42 },
    };
  };
  const fit = () => {
    const r = box.getBoundingClientRect(), dpr = win.devicePixelRatio || 1;
    if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) {
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return r;
  };

  /** The spell has reached the dummy: its number, its holds, its frame. */
  function land(f) {
    const h = f.hit, at = where().dummy;
    if (h.n > 0 && !down) {
      hp -= h.n;
      showHp();
      pop(`-${h.n}`, 'is-dmg', { x: at.x, y: at.y - 30 });
    }
    const holds = [h.root ? fill(words.rooted, { s: h.root }) : '', h.slow ? fill(words.slowed, { s: h.slowFor }) : '', h.push ? words.pushed ?? '' : ''].filter(Boolean);
    holds.forEach((t, i) => pop(t, 'is-hold', { x: at.x, y: at.y + 24 + i * 22 }));
    const target = $('.jl-target');
    if (h.push && !reducedMotion) { target.classList.remove('is-pushed'); void target.offsetWidth; target.classList.add('is-pushed'); }
    if (down) return;
    if (hp <= 0) {
      down = true;
      frame('down');
      pop(words.down ?? '', 'is-down', { x: at.x, y: at.y - 60 });
      later(() => { down = false; hp = max; showHp(); frame('dummy'); }, standMs);
      return;
    }
    frame('hit');
    frameT += 1;
    const mine = frameT;
    later(() => { if (!down && mine === frameT) frame('dummy'); }, 420);
  }

  function tick(now) {
    raf = 0;
    if (gone) return;
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    const r = fit();
    ctx.clearRect(0, 0, r.width, r.height);
    const sc = r.width / FIELD_W;
    for (const f of fxs) {
      f.life -= dt;
      if (!f.landed && f.max - f.life >= f.fly) { f.landed = true; land(f); }
      drawSpell(ctx, f, { W: r.width, H: r.height, pic, sc });
    }
    fxs = fxs.filter((f) => f.life > 0);
    if (fxs.length) raf = win.requestAnimationFrame(tick);
  }
  const run = () => { if (!raf) { last = win.performance.now(); raf = win.requestAnimationFrame(tick); } };

  return {
    /** A made seal's spell `move`, at mastery `K` (1 + its level's power). */
    cast(move, K = 1) {
      if (gone || !move) return;
      const p = where(), sc = p.W / FIELD_W, hit = hitOf(move, { K });
      const look = lookOf(move);
      if (!look) return;
      const fly = reducedMotion ? 0.15 : look.fly; // the look's own flight, as the boards fly it
      fxs.push({ id: move, x0: p.hand.x, y0: p.hand.y, x: p.dummy.x, y: p.dummy.y, hit, calm: reducedMotion,
        fly, max: fly + LAND_S, life: fly + LAND_S, r: Math.max(24, (look.radius ?? look.width ?? 40) * sc) });
      $('.jl-caster').classList.remove('is-casting'); void $('.jl-caster').offsetWidth; $('.jl-caster').classList.add('is-casting');
      run();
    },
    /** 走火: a puff at 小满's hand and the word; the dummy is not touched. */
    fizzle() {
      if (gone) return;
      const p = where();
      const el = doc.createElement('img');
      el.className = 'jl-fizzle'; el.alt = ''; el.src = ART.fizzle;
      el.style.left = `${p.hand.x}px`; el.style.top = `${p.hand.y}px`;
      $('.jl-pops').append(el);
      later(() => el.remove(), 900);
      pop(words.fizzle ?? '', 'is-fizzle', { x: p.hand.x, y: p.hand.y - 36 });
    },
    destroy() {
      gone = true;
      if (raf) win.cancelAnimationFrame(raf);
      for (const t of timers) win.clearTimeout(t);
      timers.clear();
    },
  };
}
