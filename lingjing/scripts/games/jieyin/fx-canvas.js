// fx-canvas.js — a 结印 spell drawn on a 2D canvas, flight and landing: 守家 (shoulu/draw.js) and 师父传印's straw dummy
// (jieyin/lesson.js) draw it with this one function, so a seal's spell looks the same in both (Hanli 2026-12-06: 「这个特效
// 和破坏力要和塔防里应用时的一致」). What it looks like is spellbook.js's (lookOf: the painted sprite, its flight, colour,
// size, the shape it lands in and what stays); the path math is flight.js's. The Phaser boards (守墙关 · 撒豆布阵) draw the
// same look in their own engine from the same row.
//
//   drawSpell(ctx, f, { W, H, pic, sc })
//     f    { id, x0, y0 (the hand), x, y (the beast), r (the landing's reach, px), fly (s in the air), life, max (s left
//            of / s in the whole effect), calm (reduced motion: no flight, it shows at the beast) }
//     pic  (art) → a loaded <img> or null (the caller's cache; nothing is drawn for a picture not loaded yet)
//     sc   the sprites' scale on this canvas (look.size × sc px)
//
// The light (trails, rings, the band, the spear's streak) is light over the painted sprites, never a drawn picture.
import { arcAt, fanAt, loopAt } from './flight.js';
import { lookOf } from './spellbook.js';

function place(f, look, k, i, W, H) {
  const a = { x: f.x0, y: f.y0 }, b = { x: f.x, y: f.y };
  if (look.kind === 'loop') return loopAt(a, b, k, { w: W, h: H });
  if (look.kind === 'volley') return fanAt(a, b, k, i, look.n ?? 3, 70);
  const rise = Math.min(130, H * 0.3); // a tall field's 130 px; a short one (the dummy's range) keeps the arc inside
  const q = arcAt(a, b, k, rise), r = arcAt(a, b, Math.min(1, k + 0.02), rise);
  return { ...q, rot: Math.atan2(r.y - q.y, r.x - q.x) };
}

const sized = (pic, w) => [w, (w * pic.naturalHeight) / pic.naturalWidth];

function flight(ctx, f, look, pic, e, { W, H, sc }) {
  const c = look.rgb, k = Math.min(1, e / f.fly);
  if (f.calm) {
    ctx.globalAlpha = Math.min(1, k * 2);
    if (pic) { const [w, h] = sized(pic, look.size * sc); ctx.drawImage(pic, f.x - w / 2, f.y - h / 2, w, h); }
    ctx.globalAlpha = 1;
    return;
  }
  const n = look.kind === 'volley' ? look.n ?? 3 : 1, back = look.kind === 'loop' ? 0.3 : 0.18, wide = look.kind === 'loop' ? 1.5 : 1;
  for (let i = 0; i < n; i += 1) {
    const pts = [];
    for (let j = 14; j >= 0; j -= 1) pts.push(place(f, look, Math.max(0, k - back * (j / 14)), i, W, H));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let j = 1; j < pts.length; j += 1) {
      const q = j / (pts.length - 1);
      ctx.strokeStyle = `rgba(${c},${0.55 * q})`; ctx.lineWidth = 15 * wide * q + 1; ctx.beginPath(); ctx.moveTo(pts[j - 1].x, pts[j - 1].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,250,${0.9 * q})`; ctx.lineWidth = 4.5 * wide * q; ctx.stroke();
    }
    ctx.lineCap = 'butt';
    const h = pts[pts.length - 1];
    ctx.fillStyle = `rgba(${c},0.45)`; ctx.beginPath(); ctx.arc(h.x, h.y, look.kind === 'loop' ? 30 : 20, 0, 6.28); ctx.fill();
    if (!pic) continue;
    const [w, ph] = sized(pic, look.size * sc * (n > 1 ? 0.8 : 1));
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.rotate(look.spin ? e * 14 : look.kind === 'arc' ? e * 8 : h.rot + Math.PI / 4);
    ctx.drawImage(pic, -w / 2, -ph / 2, w, ph); ctx.restore();
  }
}

/** The landing, by the move's shape: a ring (and a flash) round it; a row a band across the field at its height; a spear
    a streak from the hand through it and on. Then what stays: the sword in it, the vine round it, the wall before it. */
function landing(ctx, f, look, pic, e, { W, sc }) {
  const c = look.rgb, a = Math.max(0, f.life / (f.max - f.fly)), h = 1 - a, o = 1 - h, R = f.r * (0.5 + 1.4 * h);
  if (look.shape === 'row') {
    const half = (look.width ?? 50) * (0.6 + 0.6 * h);
    const g = ctx.createLinearGradient(0, f.y - half, 0, f.y + half);
    g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.5, `rgba(${c},${0.55 * o})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, f.y - half, W, half * 2);
  }
  if (look.shape === 'spear') {
    const dx = f.x - f.x0, dy = f.y - f.y0, n = Math.hypot(dx, dy) || 1, far = 520;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${c},${0.8 * o})`; ctx.lineWidth = 12 * o + 2;
    ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x + (dx / n) * far, f.y + (dy / n) * far); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,250,${0.9 * o})`; ctx.lineWidth = 4 * o + 1; ctx.stroke();
    ctx.lineCap = 'butt';
  }
  ctx.fillStyle = `rgba(255,250,235,${0.8 * o * o})`; ctx.beginPath(); ctx.arc(f.x, f.y, R * 0.55, 0, 6.28); ctx.fill();
  ctx.fillStyle = `rgba(${c},${0.38 * o})`; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, 6.28); ctx.fill();
  ctx.strokeStyle = `rgba(${c},${0.9 * o})`; ctx.lineWidth = 4 * o + 1; ctx.stroke();
  ctx.strokeStyle = `rgba(42,18,6,${0.5 * o})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(f.x, f.y, R + 3, 0, 6.28); ctx.stroke();
  if (!pic || !look.stay) return;
  const [w, ph] = sized(pic, look.size * sc);
  ctx.save();
  if (look.stay === 'sword') { // the sword stands in the beast a beat, then fades
    ctx.globalAlpha = Math.max(0, Math.min(1, (0.55 - h) * 3)); ctx.translate(f.x, f.y - 6 + 8 * h); ctx.rotate(Math.PI * 0.75);
  } else { // the vine round it, the wall rising before it: up at once, gone in the last third
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - h) * 3)); ctx.translate(f.x, f.y + (look.stay === 'wall' ? ph * 0.25 * (1 - Math.min(1, h * 4)) : 0));
  }
  ctx.drawImage(pic, -w / 2, -ph / 2, w, ph); ctx.restore();
}

/** One frame of the spell `f` (see the header). False when the move has no look. */
export function drawSpell(ctx, f, { W, H, pic = () => null, sc = 0.7 } = {}) {
  const look = lookOf(f.id);
  if (!look) return false;
  const e = f.max - f.life, img = pic(look.art);
  if (e < f.fly) flight(ctx, f, look, img, e, { W, H, sc });
  else landing(ctx, f, look, img, e, { W, H, sc });
  return true;
}
