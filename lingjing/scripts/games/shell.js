// shell.js — the one outer shell every small game wears (Hanli 2026-10-20: 「确保所有小游戏一套外壳」; doc/game-kit.md
// layer 2). Two parts, shared by the three places a game plays — the story's board card (cards.js), the 游戏厅
// (tupu-page.js) and the try page (try-game.html):
//
//   frame       one HTML string around whatever the game draws in: the bar (title, type, pause), the how-to
//               line, the stage the game lives on (its own `[data-game]` / `[data-mount]` / slot node, kept
//               as is), a layer over the stage (pause, the result, a speech bubble) and the result line.
//   controller  what the shell does, held in a store keyed by the board's id, never in the DOM — the story
//               lays its card again on every Look, so the frame is drawn FROM the store each time: pause
//               (`isPaused`, composed with the page's own 回看 pause), the lead card before a game, the
//               result (stars, 再来 / 下一关 off the story; the story's own pay and 得牌 follow its win as
//               ever), and `say(id, who, text)`, a bubble over the stage (台词预取's lines land there).
//
// A game hears the shell through its mount options: `shell: { paused(), onPause(fn), say(who, text), lead(text, o), sound(event, o), note(lines) }`.
// Sound (Hanli 10-22: 「开吧. 统一做进外壳」): the shell owns it (games/kit/sound.js). A game only names what happened
// (`sound('hit')`); data says what it sounds like. The shell sounds its own moments — a button, the 3-2-1, the result —
// plays its kit's bed while the board is up (quiet under the pause veil, gone at the result); its one control is the
// bar's 🔊, one setting for every game (the volume is the system's).
// mountPure (games/mount.js) stops a pure board's clock and hands while paused; a kit that runs its own loop
// (Phaser) reads `paused()` or listens with `onPause`. Nothing here knows a game.

import { SPEEDS, paceOf, sentencesOf } from '../lines.js';
import { onSoundReload, sound, unlockOn } from './kit/sound.js';
import { nudgeRow, nudgeShown, nudgeTouched } from './nudge.js';
import { mountLossCard } from './kit/lost.js';

const W = {
  zh: { pause: '暂停', resume: '继续', paused: '暂停中', won: '成', lost: '未成', again: '再来', next: '下一关', start: '开始', mute: '静音', unmute: '取消静音', restart: '重来', ask: '问询', keep: '留着以后玩', close: '不玩了', away: '收起来了' },
  en: { pause: 'Pause', resume: 'Resume', paused: 'Paused', won: 'Done', lost: 'Not yet', again: 'Again', next: 'Next', start: 'Start', mute: 'Mute', unmute: 'Unmute', restart: 'Start over', ask: 'Ask', keep: 'Keep for later', close: 'Put it away', away: 'Put away' },
};
const words = (lang) => W[lang === 'en' ? 'en' : 'zh'];
const plain = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ── The store: what the shell holds for a board, by its id ── */
const store = new Map(); // id → { paused (own or held), own, held, result, bubble }
const listeners = new Set();
const entry = (id) => { if (!store.has(id)) store.set(id, { paused: false, result: null, bubble: null }); return store.get(id); };
const changed = (id) => { for (const fn of [...listeners]) try { fn(id, entry(id)); } catch (e) { console.warn('[shell]', e); } };

export const isPaused = (id) => Boolean(store.get(id)?.paused);
/** Any board paused by his own hand — the story page's clock (live-games.js) stops for it, as it does for 回看. Not the
    page's holds: a board held off the page must not stop the one he plays (the page's cover, lingjing.js stageCovered,
    stops that clock itself, and a pure board off the page never ticks). */
export const anyPaused = () => [...store.values()].some((s) => s.own);
/* A board's `paused` is what every game hears (`paused()`, `onPause`, the veil): his own pause (`own`, the bar's Ⅱ) or
   any hold the page has on it (`held`, setHeld) — composed here, so no game keeps a second copy of either. */
function repause(id) {
  const s = entry(id);
  const now = Boolean(s.own || s.held?.size);
  if (s.paused === now) return;
  s.paused = now;
  if (!s.paused) s.nudge = nudgeTouched(s.nudge, Date.now()); // the pause is not a quiet stretch
  sound.duck(id, s.paused);
  changed(id);
  paint(id);
}
/** His own pause (the bar's Ⅱ, a fight quit): a hold never takes it off, and letting a hold go never lifts it. */
export function setPaused(id, on) { entry(id).own = Boolean(on); repause(id); }
/** The page's hold on a board while he cannot see it (the story page's one rule, lingjing.js holdUnseen): `why` names the
    hold, so two holds never let each other go. Held, the board's clock and hands stop as under his pause. */
export function setHeld(id, why, on) {
  if (!on && !store.get(id)?.held?.has(why)) return;
  const s = entry(id);
  s.held ??= new Set();
  if (on) s.held.add(why); else s.held.delete(why);
  repause(id);
}
/** Listen for a board's shell changing (pause, result, bubble); answers the function that stops it. */
export function onShell(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** A board left or dealt again: its shell forgets it (a fresh deal is never born paused). */
export function forget(id) { store.delete(id); sound.stop(id); }
/** The game a board plays (shellFor's `game`): its sounds and its kit's bed are looked up by it. */
const gameOf = (id) => store.get(id)?.game;

/* ── The nudge: 「点 ? 看下一步」 (games/nudge.js says what it is; this is the one place that answers whether it is on) ── */
const nudgedIds = () => [...store].filter(([, s]) => s.nudge).map(([id]) => id);
/** The line the board's ? is pointed at with, or null: asked by the Mac's frame (drawn from it) and by the phone's host
    (carried on its `tools` message). `now` is handed in by a test; a page asks with the real time. */
export function nudgeOf(id, now = Date.now()) { const s = store.get(id); return nudgeShown(s?.nudge, now, Boolean(s?.paused || s?.lead)); }
/** The board has a ? with this line (frameHtml's `nudge` says it on the Mac; the phone's host says it as it mounts). */
export function setNudge(id, line, now = Date.now()) {
  if (!line && !store.get(id)?.nudge) return;
  const s = entry(id);
  s.nudge = nudgeRow(s.nudge, line, now);
}
/** A hand on the board `id` — every board when none is named: its quiet stretch starts over, and a nudge showing goes at once. */
export function moved(id = null, now = Date.now(), doc = globalThis.document) {
  for (const k of id == null ? nudgedIds() : [id]) {
    const s = store.get(k);
    if (!s?.nudge) continue;
    const showing = nudgeOf(k, now) != null;
    s.nudge = nudgeTouched(s.nudge, now);
    if (showing) paintNudge(k, doc);
  }
}
/** The nudge as the store has it, laid into every frame of `id` (only where the page changed: the DOM is touched once). */
function paintNudge(id, doc = globalThis.document) {
  if (!doc?.querySelectorAll) return;
  const line = nudgeOf(id) ?? '';
  for (const f of doc.querySelectorAll(`.gshell[data-shell="${cssId(id)}"]`)) {
    f.classList.toggle('is-nudged', Boolean(line));
    const el = f.querySelector(':scope > .gshell-bar > .gshell-nudge');
    if (el && el.textContent !== line) el.textContent = line;
  }
}
/** Time passing: every board with a ? shows or loses its nudge as its quiet stretch says. */
export function tickNudges(doc = globalThis.document) { for (const id of nudgedIds()) paintNudge(id, doc); }

/** The player's hands: a tap, a click or a key on a board. `idsOf(event)` names the boards it touched (null: all of them,
    a key goes to whichever board plays by keys); the Mac's frames say it by where the hand landed (`handsOnFrame`), the phone's
    page is one board. Answers the function that stops listening. Bots' moves are real events, and are hands too. */
export function watchHands(doc, idsOf) {
  const hear = (e) => { const ids = idsOf(e); if (ids == null) moved(null, Date.now(), doc); else for (const id of ids) moved(id, Date.now(), doc); };
  const types = ['pointerdown', 'click', 'keydown'];
  for (const t of types) doc.addEventListener(t, hear, true);
  return () => { for (const t of types) doc.removeEventListener(t, hear, true); };
}
const TEXT_FIELD = 'input, textarea, select, [contenteditable]';
function handsOnFrame(e) {
  if (e.type === 'keydown') return e.metaKey || e.ctrlKey || e.altKey || e.target?.closest?.(TEXT_FIELD) ? [] : null;
  const id = e.target?.closest?.('.gshell-stage, .gshell-ask, .gshell-restart')?.closest?.('.gshell')?.dataset?.shell;
  return id ? [id] : [];
}

/* ── The frame ── */

/** A game the shell can pause: one that runs in time (`tick`), or that says its own loop reads the pause (`meta.pause`) — or,
    where only some of its boards run in time (五子棋: a deal's `clock`), its `meta.timed(of)` asked of the board (its state, or
    the deal a host is about to mount). */
export const timedOf = (mod, of) => Boolean(!of?.won && !['won', 'lost', 'draw'].includes(of?.outcome)
  && (typeof mod?.meta?.timed === 'function' ? mod.meta.timed(of) : mod?.meta?.pause ?? mod?.tick));

/** A game whose field is taller than wide says so (`meta.tall`): on a Mac its bar stands beside it (shell.css) —
    the same on the story's card and in the 游戏厅. */
export const tallOf = (mod) => Boolean(mod?.meta?.tall);
/** …and how wide its card wants to be on the story's stage (shell.css): the field's `aspect` (width : height) at the
    stage's height, plus what the game sets `beside` its field. Empty for a game that does not play tall. */
export const tallStyle = (mod) => (tallOf(mod) ? `--ar:${Number(mod.meta.aspect) || 9 / 16};--beside:${Number(mod.meta.beside) || 0}px` : '');

/** The bar's two words as icons (Hanli 10-27: 「收手按钮改成右上的关闭icon button吧」「问询改成右上的icon button也, 全局统一改」):
    `kind` 'ask' (?) or 'close' (✕), its word as title and aria-label, and `attrs` — the host's own route on it
    (the story's `data-board-leave`, `data-ask` …), so the page hears the tap as it heard the text button. */
export const TOOL_GLYPH = { ask: '?', restart: '↺', keep: '留', close: '✕' };
/** The two ways out of every board, side by side at the bar's right from the first moment (Hanli 11-03: 「跳过, 我们统一改成右上角
    的关闭按钮了. 不需要卡住」 · 「还是加一个按钮好一些, 可能用户想丢掉, 可能想以后玩」): 留 (keep it for later) then ✕ (put it
    away). `keep` and `close` are the host's own routes on them. ✕ is always 「不玩了」 and never a pay (2026-11-04). */
export const outHtml = (lang, keep, close) =>
  toolHtml('keep', words(lang).keep, keep) + toolHtml('close', words(lang).close, close);
export const toolHtml = (kind, label, attrs = '') =>
  `<button type="button" class="gshell-btn gshell-${kind}" title="${plain(label)}" aria-label="${plain(label)}" ${attrs}>${TOOL_GLYPH[kind]}</button>`;

/** 重来 (Hanli 10-27, 华容道: 「能否加一个重来的按钮」): a board that can start over says so (`meta.restart(state)`, true
    once there is something to undo); its ↺ sits after ? and is the board's own tap (`data-g="restart"` for the board
    `id`, as 华容道's ? is) — the story's page routes it by `data-gfor`, mountPure by the frame it shares. */
export const restartOf = (mod) => typeof mod?.meta?.restart === 'function';
/** 问询 a board answers itself (`meta.ask(state)`: the tap's `data-g`, null when there is nothing to ask — 华容道 · 拼图): where
    no page of the story hosts it (the 游戏厅, try-game), its ? is the board's own tap by `data-gfor`, as ↺ is; mountPure keeps its
    `data-g` and `disabled` in step with the state. The story's page lays its own (cards.js `boardAsk`), the phone its native one. */
export const askOf = (mod) => typeof mod?.meta?.ask === 'function';
export const askHtml = (id, lang) => toolHtml('ask', words(lang).ask, `data-g="hint" data-gfor="${plain(id)}"`);
export const restartHtml = (id, lang, on = true) =>
  toolHtml('restart', words(lang).restart, `data-g="restart" data-gfor="${plain(id)}"${on ? '' : ' disabled'}`);

/** A title of parts joined by ' · ' (「切磋 · 祁长松 · 运气」): each part is held with the separator that follows it (a no-break
 *  space before the 「·」), so a line may end with 「·」 and never starts with one (games/shell.css `.gshell-title span` keeps a part
 *  whole). A title with no ' · ' is plain text. */
function titleHtml(title) {
  const parts = String(title).split(' · ');
  if (parts.length === 1) return plain(title);
  return parts.map((part, i) => `<span>${plain(part)}${i < parts.length - 1 ? '\u00a0·' : ''}</span>`).join(' ');
}

/** The side (Hanli 10-28: 「结手印的框调整一下位置, 不要挡住游戏画面」): a slot the shell keeps OUTSIDE the stage for what a
    helper docks beside a game (结印's camera box, its ready card — games/jieyin/helper.js finds it by `data-shell-side`).
    On a Mac a tall board's column holds it under the title; elsewhere (a phone, a narrow stage, a landscape field) it is
    a strip under the stage, and a board sized by the window's height leaves room for it (`--jy-strip`, shell.css).
    The story lays its frame again on every Look: the slot comes back empty and the helper puts its parts back in it. */
/** The shell around a game's body. `body` is the game's own node as HTML (its [data-game] / [data-mount]
    host or a slot) and stays exactly as given. `timed`: the game runs in time, so it can be paused.
    `ask` and `close`: the host's own buttons for the bar (toolHtml, or a slot that fills with one), laid in the one
    order every board keeps — ? · ↺ · 🔊 · Ⅱ · ✕, the way out last at the far right (`restart`: restartHtml).
    `nudge`: the line that points at the ? after a quiet stretch (games/nudge.js nudgeLineOf) — given only where the bar has a ?. */
export function frameHtml({ id, title = '', kind = '', how = '', body = '', timed = false, lang = 'zh', tall = false, ask = '', restart = '', close = '', out = '', nudge = '' } = {}) {
  const w = words(lang), s = store.get(id);
  setNudge(id, nudge); // a frame drawn again keeps its quiet clock; a frame with no ? has no nudge
  const nudged = nudgeOf(id);
  const pause = timed ? `<button type="button" class="gshell-btn gshell-pause" data-shell-pause="${plain(id)}" aria-pressed="${s?.paused ? 'true' : 'false'}" aria-label="${plain(s?.paused ? w.resume : w.pause)}">${s?.paused ? '▶' : 'Ⅱ'}</button>` : '';
  return `<section class="gshell${tall ? ' is-tall' : ''}${s?.paused ? ' is-paused' : ''}${nudged ? ' is-nudged' : ''}" data-shell="${plain(id)}">`
    + `<header class="gshell-bar"><div class="gshell-name"><b class="gshell-title">${titleHtml(title)}</b>${kind ? `<em class="gshell-kind">${plain(kind)}</em>` : ''}</div>`
    + `<div class="gshell-tools">${ask}${restart}${muteHtml(lang)}${pause}${out || close}</div>${nudge ? `<span class="gshell-nudge" role="status">${plain(nudged ?? '')}</span>` : ''}${how ? `<p class="gshell-how" title="${plain(how)}">${plain(how)}</p>` : ''}</header>`
    + `<div class="gshell-stage">${body}<div class="gshell-layer">${layerHtml(id, lang)}</div></div>`
    + `<div class="gshell-side" data-shell-side></div>`
    + `<footer class="gshell-foot">${footHtml(id, lang)}</footer></section>`;
}

function layerHtml(id, lang) {
  const s = store.get(id), w = words(lang);
  const bubble = s?.bubble ? `<div class="gshell-bubble" data-who="${plain(s.bubble.who)}">${plain(s.bubble.text)}</div>` : '';
  // A game's own note under the pause (its move list: 格斗), lines as it gave them.
  const note = s?.note?.length ? `<div class="gshell-note">${s.note.map((l) => `<p>${plain(l)}</p>`).join('')}</div>` : '';
  const pause = s?.paused ? `<div class="gshell-veil"><b>${plain(w.paused)}</b><button type="button" class="gshell-btn is-main" data-shell-pause="${plain(id)}">${plain(w.resume)}</button>${note}</div>` : '';
  const lead = s?.lead ? `<div class="gshell-veil gshell-lead">${s.lead.compact ? `<b class="gshell-lead-title">${plain(s.lead.title)}</b><details class="gshell-lead-details"><summary>${lang === 'en' ? 'Details' : '详情'}</summary>${leadParas(s.lead.text)}</details>` : leadParas(s.lead.text)}${s.lead.count != null ? `<b class="gshell-count">${s.lead.count || plain(w.start)}</b>` : `<button type="button" class="gshell-btn is-main" data-shell-go="${plain(id)}">${plain(w.start)}</button>`}</div>` : '';
  return lead + pause + bubble;
}

/** The bar's one mute (Hanli 10-22: 「加了声效和音乐, 添加一个静音按钮吧」): every game, Mac and phone, effects and music at
    once — the only sound control there is (11-04: the veil's 音效 · 音乐 rows are gone). */
/** The button as the page sounds (sound.silent()): silent shows 🔇 「取消静音」,
    sounding shows 🔊 「静音」 — the tooltip names what a click does. */
export function muteFace(lang, quiet = sound.silent()) {
  const w = words(lang);
  return { pressed: String(quiet), icon: quiet ? '🔇' : '🔊', label: quiet ? w.unmute : w.mute };
}
const muteHtml = (lang) => {
  const f = muteFace(lang);
  return `<button type="button" class="gshell-btn gshell-mute" data-shell-mute aria-pressed="${f.pressed}" aria-label="${plain(f.label)}" title="${plain(f.label)}">${f.icon}</button>`;
};
/** Every frame's mute button, after the setting changed (another game's frame on the page hears it too). */
function paintMute(doc = globalThis.document) {
  const quiet = sound.silent();
  for (const b of doc?.querySelectorAll?.('[data-shell-mute]') ?? []) {
    const f = muteFace(b.closest('.gshell')?.dataset.lang === 'en' || b.closest('[lang]')?.getAttribute('lang') === 'en' ? 'en' : 'zh', quiet);
    b.setAttribute('aria-pressed', f.pressed); b.textContent = f.icon;
    b.setAttribute('aria-label', f.label); b.title = f.label;
  }
}

function footHtml(id, lang) {
  const r = store.get(id)?.result, w = words(lang);
  if (!r) return '';
  const stars = r.stars != null ? `<span class="gshell-stars" aria-label="${r.stars}/3">${'★'.repeat(r.stars)}${'☆'.repeat(Math.max(0, 3 - r.stars))}</span>` : '';
  const grade = r.grade ? `<span class="gshell-grade">${plain(r.grade)}</span>` : '';
  const acts = (r.acts ?? []).map((a) => `<button type="button" class="gshell-btn${a.main ? ' is-main' : ''}" data-shell-act="${plain(a.id)}">${plain(w[a.id] ?? a.label ?? a.id)}</button>`).join('');
  return `<span class="gshell-won${r.won ? '' : ' is-lost'}" id="won">${plain(r.won ? w.won : r.away ? w.away : w.lost)}</span>${stars}${grade}${acts}`;
}

/* What the bubble stands under, where a board names it (`data-shell-bubble-under`: a fight's head — the beast's row and its
   装睡 / 杀招 / 蓄力 under it, battle-card.js `.bomen`): its bottom, measured, is the bubble's top on a narrow room
   (shell.css `--gshell-bubble-top`). A guessed 112 px stood on the 杀招's own words once the omen grew under the row (the
   playbot, 11-06 at 375: 犰狳's line over 「装睡 —— 寻常一击只擦过…」). Measured again while the bubble shows, as the board
   redraws under it (a turn's omen comes and goes). */
const bubbleWatch = new WeakMap(); // frame → its MutationObserver while a bubble shows
function placeBubble(f) {
  const stage = f.querySelector(':scope > .gshell-stage'), layer = stage?.querySelector(':scope > .gshell-layer');
  const under = stage?.querySelector('[data-shell-bubble-under]');
  if (!layer) return;
  if (!under?.getClientRects().length) { layer.style.removeProperty('--gshell-bubble-top'); return; }
  const top = Math.round(under.getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 6);
  if (layer.style.getPropertyValue('--gshell-bubble-top') !== `${top}px`) layer.style.setProperty('--gshell-bubble-top', `${top}px`);
}
function keepBubbleUnder(f, on) {
  const was = bubbleWatch.get(f);
  if (!on) { was?.disconnect(); bubbleWatch.delete(f); return; }
  placeBubble(f);
  const stage = f.querySelector(':scope > .gshell-stage');
  if (was || !stage || typeof MutationObserver !== 'function') return;
  const mo = new MutationObserver(() => placeBubble(f));
  mo.observe(stage, { childList: true, subtree: true });
  bubbleWatch.set(f, mo);
}

/** Lay the store's state into every frame of `id` on the page (the story may have drawn it twice). */
function paint(id, doc = globalThis.document) {
  if (!doc?.querySelectorAll) return;
  for (const f of doc.querySelectorAll(`.gshell[data-shell="${cssId(id)}"]`)) {
    const lang = f.closest('[lang]')?.getAttribute('lang') === 'en' || f.dataset.lang === 'en' ? 'en' : 'zh';
    const s = store.get(id);
    f.classList.toggle('is-paused', Boolean(s?.paused));
    const btn = f.querySelector('.gshell-tools [data-shell-pause]');
    if (btn) { btn.setAttribute('aria-pressed', String(Boolean(s?.paused))); btn.textContent = s?.paused ? '▶' : 'Ⅱ'; btn.setAttribute('aria-label', s?.paused ? words(lang).resume : words(lang).pause); }
    const layer = f.querySelector(':scope > .gshell-stage > .gshell-layer');
    if (layer) layer.innerHTML = layerHtml(id, lang);
    keepBubbleUnder(f, Boolean(s?.bubble));
    const foot = f.querySelector(':scope > .gshell-foot');
    if (foot) foot.innerHTML = footHtml(id, lang);
  }
  paintNudge(id, doc);
}
const cssId = (id) => (globalThis.CSS?.escape ? CSS.escape(id) : String(id).replace(/["\\]/g, '\\$&'));

/* ── The controller ── */

/** A bubble over the stage: who says it, and it fades after `ms` (a new line replaces the last). */
export function say(id, who, text, ms = 3200) {
  const s = entry(id);
  s.bubble = text ? { who, text, at: Date.now() } : null;
  paint(id);
  if (!text) return;
  const at = s.bubble.at;
  setTimeout(() => { if (store.get(id)?.bubble?.at === at) { store.get(id).bubble = null; paint(id); } }, ms);
}

/** The result in the frame's foot: { won, stars?, grade?, acts: [{ id: 'again' | 'next', main? }] }. */
export function showResult(id, result) { settle(id, result); entry(id).result = result; paint(id); }

/** A board's play is over (its result off the story, or the story's settle): it sounds (won and its stars, or not
    yet) and its bed stops. Once a deal; a board that was left (`left`) only goes quiet. */
export function settle(id, r) {
  const s = entry(id);
  sound.stop(id);
  if (!r || r.left || s.settled) return;
  s.settled = true;
  const game = gameOf(id);
  // Its own names (`result.*`), so a kit that silences its scene's own win / lose (sounds.json) never silences these.
  sound.play(game, r.won ? 'result.win' : 'result.lose');
  for (let i = 0; r.won && i < (Number(r.stars) || 0); i += 1) setTimeout(() => sound.play(game, 'result.star'), 520 + i * 180);
}

/* How long a lead card stays before it goes on by itself (Hanli 2026-10-21: 「好的」 — one pace for every game,
   the story's own): read as the story's 自动 reads it, sentence by sentence, never under 3 s nor over 8 s;
   开始 goes at once. Reduced motion reads at the same pace — it is reading, not motion. */
export const LEAD_MS = { min: 3000, max: 8000 };
export function leadMs(text, lang = 'zh') {
  const parts = sentencesOf(text);
  const ms = parts.reduce((t, x, i) => t + paceOf(x, { f: SPEEDS.mid, last: i === parts.length - 1, lang }), 0);
  return Math.min(LEAD_MS.max, Math.max(LEAD_MS.min, ms));
}

/** The lead card before a game: its line, then a 3-2-1 for a game in time (`count`), else a 开始 tap — which
    `auto` also gives on its own once the line has been read (`'read'`: by leadMs in `lang`; a number: those ms).
    Resolves when the game may start. */
/* A lead card's words: the story's first, then any hint after a blank line (结印's camera line), smaller. */
const leadParas = (text) => String(text).split(/\n\n+/).map((p, i) => `<p${i ? ' class="gshell-hint"' : ''}>${plain(p)}</p>`).join('');

export function lead(id, text, { count = false, auto = 0, lang = 'zh', reducedMotion = false, compact = false, title = '' } = {}) {
  if (auto === 'read') auto = leadMs(text, lang);
  const s = entry(id);
  return new Promise((resolve) => {
    if (!text) { resolve(); return; }
    let over = false;
    const done = () => { if (over) return; over = true; s.lead = null; s.nudge = nudgeTouched(s.nudge, Date.now()); paint(id); resolve(); };
    if (!count) { s.lead = { text, go: done, compact, title }; paint(id); if (auto) setTimeout(done, auto); return; }
    let n = 3;
    s.lead = { text, count: n };
    sound.play(gameOf(id), 'tick');
    paint(id);
    const step = reducedMotion ? 400 : 800;
    const t = setInterval(() => {
      n -= 1;
      if (n < 0) { clearInterval(t); done(); return; }
      s.lead = { text, count: n };
      sound.play(gameOf(id), n ? 'tick' : 'go');
      paint(id);
    }, step);
  });
}

/** What a game's mount options carry from the shell. `game` (its registry id) names its sounds and its kit's bed,
    which starts now and loops until the board settles or is forgotten. */
export function shellFor(id, game) {
  if (game) { entry(id).game = game; sound.music(id, game); }
  return {
    sound: (event, o) => sound.play(gameOf(id), event, o),
    paused: () => isPaused(id),
    say: (who, text, ms) => say(id, who, text, ms),
    lead: (text, o) => lead(id, text, o),
    onPause: (fn) => onShell((k, s) => { if (k === id) fn(s.paused); }),
    // lines the pause veil shows for this game (its move list); none clears them
    note: (lines) => { entry(id).note = lines?.length ? [...lines] : null; paint(id); },
    loss: (container, options) => mountLossCard(container, { ...options, leave: () => container.closest('.gshell')?.querySelector('.gshell-close')?.click() }),
  };
}

/** The page's one listener for every frame's buttons (pause, resume, start, 再来 …). `onAct(id, act)` hears
    the result's buttons. Answers the function that stops listening. */
/** The bar's speaker, one click: silent → sounding (sound.mute(false)), with
    the context woken inside this click (Chrome resumes a suspended AudioContext only in a gesture) and the toggle
    played once the bank is in — so the click itself is heard; sounding → muted. Answers silent after. */
export function toggleMute(id, snd = sound) {
  if (!snd.silent()) { snd.mute(true); return true; }
  snd.mute(false);
  const woke = snd.wake();
  Promise.resolve(woke).then((ok) => { if (ok !== false) snd.play(gameOf(id), 'toggle'); });
  return snd.silent();
}

const everySecond = (fn) => { const t = setInterval(fn, 1000); t.unref?.(); return () => clearInterval(t); };
export function wireShell(doc = globalThis.document, { onAct = () => {}, every = everySecond } = {}) {
  unlockOn(doc); // the page's first touch wakes the one AudioContext (iOS)
  onSoundReload(() => paintMute(doc)); // another tab toggled: this page's bar follows
  // The nudge's two inputs: the hands on a frame, and time (`every`: a test hands in its own clock). Heard before the click below.
  const offHands = watchHands(doc, handsOnFrame), offTime = every(() => tickNudges(doc));
  const click = (e) => {
    const m = e.target.closest?.('[data-shell-mute]');
    if (m) {
      e.preventDefault();
      toggleMute(m.closest('.gshell')?.dataset.shell);
      paintMute(doc);
      return;
    }
    const p = e.target.closest?.('[data-shell-pause]');
    if (p) { e.preventDefault(); const id = p.dataset.shellPause, on = !isPaused(id); sound.play(gameOf(id), on ? 'pause' : 'resume'); setPaused(id, on); return; }
    const go = e.target.closest?.('[data-shell-go]');
    if (go) { e.preventDefault(); sound.play(gameOf(go.dataset.shellGo), 'button'); store.get(go.dataset.shellGo)?.lead?.go?.(); return; }
    const a = e.target.closest?.('[data-shell-act]');
    if (a) { e.preventDefault(); const id = a.closest('.gshell')?.dataset.shell; sound.play(gameOf(id), 'button'); onAct(id, a.dataset.shellAct); }
  };
  doc.addEventListener('click', click);
  return () => { doc.removeEventListener('click', click); offHands(); offTime(); };
}

/* ── Off the story: one game alone in its shell (游戏厅, the try page) ── */

/** Play `mount` in a shell inside `root`; 再来 deals it again. A won game that names its next level (`r.next`, a
    level id or number) gets 下一关, which `next(r.next)` opens. `prefetch({ signal })`, when given (a dev page's
    `?prefetch=1`), is asked once a deal for the mount's 台词预取 options (`{ lines }`, games/prefetch.js). */
const outTools = (id, lang) => ({ out: outHtml(lang, `data-shell-act="keep" data-shell-for="${plain(id)}"`, `data-shell-act="close" data-shell-for="${plain(id)}"`) });
export function playAlone(root, mount, { id, game, title, kind, how, timed, tall, lang = 'zh', opts = {}, leadLine = '', next = null, prefetch = null, restart = false, ask = false, onKeep = null } = {}) {
  // Its ✕ puts it away; its 留 keeps it (`onKeep`, the 游戏厅's list) and puts it away — both from the first moment. Put away,
  // the play stops and only 再来 deals it again (Hanli 11-08: 「点右上角关闭, 关闭后会马上再出来」 — ✕ dealt it afresh at once).
  root.innerHTML = frameHtml({ id, title, kind, how, timed, tall, lang, ask: ask ? askHtml(id, lang) : '', restart: restart ? restartHtml(id, lang, false) : '', body: '<div class="gshell-slot" id="slot"></div>',
    ...outTools(id, lang) });
  root.querySelector('.gshell').dataset.lang = lang;
  let stop = null, n = 0, last = null;
  const deal = async () => {
    stop?.abort();
    const mine = (stop = new AbortController());
    forget(id);
    if (game) entry(id).game = game;
    paint(id);
    const slot = root.querySelector('#slot');
    await lead(id, leadLine, { count: timed, reducedMotion: opts.reducedMotion });
    if (stop !== mine) return; // put away (or dealt again) while its lead card read
    const seed = n++ ? `${opts.seed ?? id}|${n}` : opts.seed; // 再来 deals a fresh one
    const her = prefetch?.({ signal: mine.signal }) ?? null;
    const r = await mount(slot, { ...opts, ...(her ?? {}), seed, lang, signal: mine.signal, shell: shellFor(id, game) });
    if (stop !== mine) return; // put away meanwhile: its foot is the put-away one
    if (r?.left) { settle(id, r); return; }
    const on = Boolean(next && r?.won && r?.next != null);
    last = r;
    showResult(id, { ...r, acts: [{ id: 'again', main: !on }, ...(on ? [{ id: 'next', main: true }] : [])] });
  };
  const away = () => {
    stop?.abort();
    stop = null;
    root.querySelector('#slot')?.replaceChildren();
    showResult(id, { won: false, left: true, away: true, acts: [{ id: 'again', main: true }] });
  };
  const off = wireShell(root.ownerDocument, { onAct: (k, act) => {
    if (k !== id) return;
    if (act === 'again') deal();
    else if (act === 'close') away();
    else if (act === 'keep') { onKeep?.(); away(); } else if (act === 'next') next?.(last?.next);
  } });
  deal();
  return () => { off(); stop?.abort(); forget(id); };
}
