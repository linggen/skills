// mount.js — the one contract a small game keeps (Hanli, 2026-10-16: each small game is built
// standalone, then embedded):
//
//   mount(container, { data, lang, reducedMotion, seed, level, signal, winHold, shell }) → Promise<{ won, grade?, stars?, left? }>
//
// A module may declare `meta.keys` — { key: action } — and a key press acts like the tap it names
// (华容道's WASD, Hanli 2026-10-20: 「点箭头有点远, 可以用wsad触发移动吗」). Keys are e.key,
// lower-cased for letters; a press inside a text field is never a game key.
//
// A game knows nothing of the story, the save or the pay: it draws itself into `container`, takes
// the player's hands there, and settles with how it went. What the result means — the story's way
// on, the pay, the 得牌 card — is the beat wrapper's (lingjing.js, beat-won.js), never the game's.
// `signal` (an AbortSignal) takes it down early: it settles { won: false, left: true }.
//
// `mountPure(mod)` gives that contract to any pure board module (games/<id>.js: meta · newGame ·
// act · html, and `tick` when it runs in time): it runs the module's clock, its taps (on pointerdown
// while it runs in time, as live-games.js does), its holds and its strokes — all scoped to the
// container, so a game on the 游戏厅 page and the same game on the story's stage play alike.
// `shell` (games/shell.js `shellFor`): while the shell is paused the clock stops and the board takes no hands; every act and
// tick sounds what it made through it (games/kit/heard.js: the module's own `sounds`, else a press's tap or nope).
// Nothing here knows a game.
import { answered, morph, sceneAt, tapGate, tapInk, tapNope } from '../live-games.js';
import { crosses, stroke } from './swipe.js';
import { sounded } from './kit/heard.js';
import { thinker } from '../think.js';
import { ownSkip } from '../stuck.js';

/* The rival's turn (a module that `think`s and `answer`s, as 象棋 does): thought off the page in the story's one
   Worker (think.js; inline where there is none), laid in by `answer` only if the board still waits on that ask — the
   same turn the story's page plays (lingjing.js rivalTurn), so a board answers alike in the 游戏厅, the try page and
   the phone. A board whose rival answers inside `act` (五子棋) needs nothing here. */
let rivalThink = null;
const thinkOf = () => (rivalThink ??= thinker(() => new Worker(new URL('../think-worker.js', import.meta.url), { type: 'module' })));

const STEP = 50;
const WIN_HOLD = 1600; // the won frame (its seal) stands this long before the game settles

/** Where a finger went down, as tapNope takes an element (its ring goes there, not the pad's middle). */
const atFinger = (e) => ({ getBoundingClientRect: () => ({ left: e.clientX, top: e.clientY, width: 0, height: 0 }) });
const live = (mod, s) => Boolean(mod.tick && s?.live && !s.won && !s.wait);
// A board's own 跳过 ends `skipped` (stuck.js ownSkip): said so, and graded `skipped`, so a host sends it as a skip, never a win.
const settled = (s, left = false) => (left ? { won: false, left: true } : ownSkip(s) ? { won: true, grade: 'skipped', skipped: true }
  : { won: true, ...(s.grade != null ? { grade: s.grade } : {}), ...(s.stars != null ? { stars: s.stars } : {}) });


/* A board DEALT NOTHING (rules/series.mjs: no level of the game's series fits his realm here — `lv: null`, `levels: []`):
   it never opens, and never falls back to an easier or a first level. The one test of it, asked by each host before it
   deals or mounts a board (lingjing.js dealtBoard for the story page, games/phone/host.js mountBoard for the phone) and by
   a mount that resolves its own level (dash.js). A deal that names no level at all (the 游戏厅's, a story board's own) is
   not this: the page plays its own. */
export const dealtNothing = (data) => Boolean(data) && ((Array.isArray(data.levels) && data.levels.length === 0) || (Object.hasOwn(data, 'lv') && data.lv === null));
const NOTHING = { zh: '这里眼下没有合你境界的一局。', en: 'Nothing here fits your realm yet.' };
/** The refusal in the board's place: one line, settled as left (no win, no loss, no 体力). */
export function refuseNothing(container, lang = 'zh') {
  const p = container.ownerDocument.createElement('p');
  p.className = 'g-line-say g-dealt-nothing';
  p.textContent = NOTHING[lang] ?? NOTHING.zh;
  container.replaceChildren(p);
  return Promise.resolve({ won: false, left: true });
}
/** A board module that only refuses (a mount-only one, beat-host.js mountOnly): what a host deals in a board's place. */
export const nothingBoard = (mod) => ({ meta: { ...(mod?.meta ?? {}), beat: 'mount' }, mount: (container, { lang } = {}) => refuseNothing(container, lang) });

/** The contract for a pure module: answers `mount(container, opts)`. */
export function mountPure(mod) {
  return (container, opts = {}) => run(mod, container, opts);
}

function run(mod, container, { data = {}, lang: dealt = 'zh', seed = String(Date.now()), level = 1, signal, winHold = WIN_HOLD, shell, peek, onLang } = {}) {
  // The host's language switch (beat-host.js relang, 2026-11-04): drawn again in the new tongue, the state as it is.
  let lang = dealt;
  const paused = () => Boolean(shell?.paused?.());
  const doc = container.ownerDocument;
  const host = doc.createElement('div');
  host.className = 'game g-mounted';
  container.replaceChildren(host);
  const g = { state: mod.newGame(seed, level, data), held: null };
  // `peek`: a host that keeps the stuck rule itself (the phone's, games/phone/host.js) is handed a look at the state.
  peek?.(() => g.state);
  // The frame's own bar may hold this board's taps (the shell's ↺, games/shell.js restartHtml): it follows the state.
  const frame = () => host.closest('.gshell');
  const paint = () => {
    morph(host, mod.html(g.state, lang));
    const re = mod.meta?.restart && frame()?.querySelector(':scope > .gshell-bar [data-g="restart"]');
    if (re) re.disabled = !mod.meta.restart(g.state);
    const ask = mod.meta?.ask && frame()?.querySelector(':scope > .gshell-bar .gshell-ask[data-gfor]'), to = ask && mod.meta.ask(g.state);
    if (ask) { ask.disabled = !to; if (to) ask.dataset.g = to; } // the shell's ? (shell.js askHtml)
  };
  onLang?.((to) => { lang = to; paint(); });
  return new Promise((resolve) => {
    let last = performance.now(), done = false;
    const gate = tapGate();
    const off = [];
    const on = (el, type, fn, o) => { el.addEventListener(type, fn, o); off.push(() => el.removeEventListener(type, fn, o)); };
    const finish = (result) => {
      if (done) return;
      done = true;
      clearInterval(clock);
      off.forEach((f) => f());
      clearLoss?.();
      resolve(result);
    };
    let clearLoss = null, losses = 0;
    const check = () => {
      if (g.state?.won && !done) { done = true; clearInterval(clock); off.forEach((f) => f()); clearLoss?.(); setTimeout(() => resolve(settled(g.state)), winHold); return; }
      if (!g.state?.lost || clearLoss || !shell?.loss) return;
      losses += 1;
      clearLoss = shell.loss(container, { lang, stuck: Boolean(mod.stuck?.({ ...g.state, floods: losses })),
        again: () => { clearLoss?.(); clearLoss = null; const fresh = { ...mod.newGame(seed, level, data), floods: losses }; g.state = mod.act(fresh, { g: 'start' }).state ?? fresh; paint(); },
        leave: () => shell.leave?.(container),
      });
    };
    // `refused`: a press on a drag pad the game turned down (it answered the same state) rings too —
    // a drag's press changes the board only later, so only a refusal is judged (射鹿 · 等风 mid-flight).
    const apply = (d, el = null, refused = null) => {
      const before = el ? mod.html(g.state, lang) : null, was = g.state;
      const r = mod.act(g.state, d);
      g.state = r.state ?? g.state;
      let press = el ? 'tap' : null;
      if (el && !answered(before, mod.html(g.state, lang), r)) { tapNope(doc, el); press = 'nope'; } // never a silent tap
      else if (refused && g.state === was) { tapNope(doc, refused); press = 'nope'; }
      sounded(shell, mod, was, g.state, press);
      paint();
      check();
      if (g.state?.wait && mod.think && mod.answer && g.state !== was) rival(g.state);
    };
    const rival = (asked) => {
      thinkOf()(mod, asked)
        .then((m) => {
          if (done || g.state !== asked) return; // left, or dealt again, while it thought
          g.state = mod.answer(asked, m);
          sounded(shell, mod, asked, g.state);
          paint();
          check();
        })
        .catch((e) => console.warn('[mount] rival', mod.meta?.id, e));
    };
    const clock = setInterval(() => {
      const now = performance.now(), dt = Math.min(250, now - last);
      last = now;
      if (!live(mod, g.state) || doc.visibilityState !== 'visible' || paused()) return;
      const was = g.state;
      g.state = mod.tick(g.state, dt);
      sounded(shell, mod, was, g.state);
      paint();
      check();
    }, STEP);
    on(host, 'pointerdown', (e) => {
      if (e.button !== 0 || paused()) return;
      const hold = e.target.closest?.('[data-g-hold],[data-g-drag]');
      const tap = e.target.closest?.('[data-g]');
      const el = hold ?? tap;
      if (!el || el.disabled || !host.contains(el)) return;
      tapInk(doc, e.clientX, e.clientY);
      if (hold) {
        e.preventDefault();
        g.held = { drag: hold.hasAttribute('data-g-drag'), x: e.clientX, y: e.clientY };
        if (g.held.drag) try { host.setPointerCapture(e.pointerId); } catch { /* the document still hears it */ }
        apply({ ...hold.dataset, g: 'hold', ...sceneAt(host, e) }, null, g.held.drag ? atFinger(e) : null);
        return;
      }
      if (!live(mod, g.state)) return; // a board not in time acts on its click, below
      gate.down('m');
      apply({ ...tap.dataset }, tap);
    });
    on(host, 'click', (e) => {
      const el = e.target.closest?.('[data-g]');
      if (!el || el.disabled || !host.contains(el) || paused()) return;
      if (gate.click('m') && e.detail !== 0) return; // already acted on as the finger went down
      apply({ ...el.dataset }, el);
    });
    // A tap on this board from its frame's bar (↺ 重来: `data-gfor`), outside the host.
    on(doc, 'click', (e) => {
      const el = e.target.closest?.('.gshell-bar [data-g][data-gfor]');
      if (!el || el.disabled || paused() || !frame() || el.closest('.gshell') !== frame()) return;
      apply({ ...el.dataset }, el);
    });
    // A pressed pointer drawn across a [data-g-swipe] control acts on it, once per control per
    // stroke (喂饼's vines, 2026-10-16: 割绳子's cut); the press itself went the tap's way.
    // What a stroke cuts is swipe.js's: a finger that moves, the first vine a quick flick crosses.
    let swipe = null;
    on(host, 'pointerdown', (e) => {
      swipe = e.button === 0 ? stroke(e.clientX, e.clientY, e.target.closest?.('[data-g-swipe]') ?? null) : null;
    }, true);
    on(doc, 'pointermove', (e) => {
      if (!swipe || !(e.buttons & 1) || !live(mod, g.state) || paused()) return;
      const el = doc.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-g-swipe]');
      if (crosses(swipe, e.clientX, e.clientY, el && host.contains(el) ? el : null)) apply({ ...el.dataset });
    });
    on(doc, 'pointerup', () => { swipe = null; });
    on(doc, 'pointermove', (e) => {
      if (!g.held?.drag) return;
      const d = Math.hypot(e.clientX - g.held.x, e.clientY - g.held.y);
      g.held.x = e.clientX;
      g.held.y = e.clientY;
      if (d) apply({ g: 'move', d, ...sceneAt(host, e) });
    });
    const up = () => { if (!g.held) return; g.held = null; apply({ g: 'release' }); };
    on(doc, 'pointerup', up);
    on(doc, 'pointercancel', up);
    const keys = mod.meta?.keys;
    if (keys) on(doc, 'keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
      const action = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!action || !host.isConnected || paused()) return;
      // `pass`: a key that would change nothing goes on to the page (华容道's Esc with nothing picked).
      if (action.pass && mod.act(g.state, action).state === g.state) return;
      e.preventDefault();
      apply({ ...action });
    });
    on(host, 'contextmenu', (e) => { if (e.target.closest?.('[data-g-hold],[data-g-drag]')) e.preventDefault(); });
    if (signal) {
      if (signal.aborted) return finish(settled(g.state, true));
      signal.addEventListener('abort', () => finish(settled(g.state, true)), { once: true });
    }
    paint();
  });
}
