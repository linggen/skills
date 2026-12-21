// kaipian.js — 开篇: the ink title a new save opens on, once (rules/kaipian.mjs decides when; design.md § 开篇).
//
// Paper, then the mountain bleeding in like ink on 宣纸, the book's title brushed in, the 卷 under it, and the whole of
// it fading into the first page — KAIPIAN_MS.full in all, no sound. A tap, a click or any key ends it at once. Reduced
// motion: the finished title stands still for KAIPIAN_MS.still. It ends on its own clock (setTimeout), never on an
// animation's end: a hidden or headless tab parks animations, and the page under it must not wait for ever.
// The phone draws the same, in the same order and timing (linggen-mobile lingjing_kaipian.dart).
// Pure drawing and its clock: lingjing.js says when (Look's `kaipian`) and marks it seen; every word is esc()'d.
import { esc } from './esc.js';

/// The clock, ms from the start: the art bleeds in, the title is brushed, the 卷 comes, the whole fades out, the end.
/// The CSS (kaipian.css) runs on the same numbers; the phone's (linggen-mobile lingjing_kaipian.dart KaipianMs) too —
/// change them together.
export const KAIPIAN_MS = { art: 200, title: 1500, volume: 2900, fade: 4400, full: 5200, still: 1500 };

/// The one line it says, in the game's language alone (Hanli: 「不要中英混杂」). The phone says the same
/// (lingjing_kaipian.dart kaipianSkip) — change both together.
export const KAIPIAN_WORDS = { zh: { skip: '轻触跳过' }, en: { skip: 'Tap to skip' } };

/// The title as the book's language writes it: 《九鼎录》 in Chinese; the English as it stands.
export const titleOf = (title, lang) => (lang === 'zh' && title && !/^《/.test(title) ? `《${title}》` : title ?? '');

/// The overlay: `k` is Look's `kaipian` ({ title, volume?, art? }); `src` the art's URL (or null: paper alone).
export function kaipianHtml(k, { lang = 'zh', src = null, still = false } = {}) {
  const w = KAIPIAN_WORDS[lang] ?? KAIPIAN_WORDS.zh;
  return `<div class="kaipian${still ? ' still' : ''}${lang === 'en' ? ' en' : ''}" data-kaipian role="button" tabindex="0" aria-label="${esc(w.skip)}">`
    + (src ? `<div class="kpart" style="background-image:url('${esc(src)}')"></div>` : '')
    + `<div class="kpwords"><h1 class="kptitle">${esc(titleOf(k?.title, lang))}</h1>`
    + (k?.volume ? `<div class="kpvol">${esc(k.volume)}</div>` : '')
    + `</div><div class="kpskip">${esc(w.skip)}</div></div>`;
}

/// Put it up on `doc.body` and run its clock. Answers { el, end }: `end()` takes it away at once (idempotent). `onEnd`
/// runs once, however it ended — its own clock, a tap, a key, or `end()`.
export function playKaipian(doc, k, { lang = 'zh', src = null, still = false, onEnd = () => {}, timers = globalThis } = {}) {
  const box = doc.createElement('div');
  box.innerHTML = kaipianHtml(k, { lang, src, still });
  const el = box.firstElementChild;
  doc.body.appendChild(el);
  let over = false;
  const clocks = [];
  const view = doc.defaultView ?? null;
  const end = () => {
    if (over) return;
    over = true;
    for (const t of clocks) timers.clearTimeout(t);
    view?.removeEventListener?.('keydown', onKey, true);
    el.remove();
    onEnd();
  };
  // His tap ends it — and goes no further: the click lands on the overlay, never on the 继续 under it.
  const onTap = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); end(); };
  // Any key ends it, heard first (capture on the window) and kept from the page under it.
  function onKey(e) { e?.preventDefault?.(); e?.stopImmediatePropagation?.(); end(); }
  el.addEventListener('click', onTap);
  view?.addEventListener?.('keydown', onKey, true);
  if (!still) clocks.push(timers.setTimeout(() => el.classList.add('going'), KAIPIAN_MS.fade));
  clocks.push(timers.setTimeout(end, still ? KAIPIAN_MS.still : KAIPIAN_MS.full));
  return { el, end };
}
