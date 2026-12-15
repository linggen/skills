// host.js — a board on the phone (Hanli 10-20, doc/game-kit.md § Mac and phone). The phone app (linggen-mobile) loads
// this page in a local webview and speaks the mount contract (games/mount.js) over its JS channel; everything around
// the play — the lead card, the pause, the result, the speech bubbles — is native Flutter. The game file is the same
// one the Mac plays: nothing here knows a game's rules, and the shell's web parts (games/shell.js frameHtml) are not used.
//
//   Flutter → page   LingjingHost.mount('{"game":"shouqiang","data":{"lv":"baicai"},"lang":"zh","seed":"…"}')
//                    LingjingHost.go()          the lead card's 开始 was tapped
//                    LingjingHost.pause(true)   the native pause button
//                    LingjingHost.leave()       the player walked away (settles { left: true })
//                    LingjingHost.mute(true)    the native 🔊 (the shell's one mute, kept in this webview: games/kit/sound.js)
//                    LingjingHost.heard(id, '{"reply":"…"}' | '{"error":"…"}')   the answer to an `ask`
//                    LingjingHost.tool('restart' | 'ask')   the native ↺ 重来 or ? 问询 of a board that declares it
//                                              (`meta.restart` · `meta.ask`): the board's own tap, as the Mac's shell bar sends it
//   page → Flutter   Linggen.postMessage(JSON) with { t: 'ready' | 'mounted' | 'lead' | 'say' | 'event' | 'ask' | 'stuck' | 'end' | 'error', … }
//                    mounted { game, muted }   the board's module is up (a lead card, if it has one, is asked for next); muted: the 🔊's state
//                    lead  { text }            the story lines the lead card reads; the game starts when go() answers it
//                    say   { who, text, ms }   a bubble over the field (台词预取's lines)
//                    event { f }               the game's facts (start · wave · wave_cleared · boss · low · end …)
//                    ask   { id, game, agent, text, png?, system? }   a model turn for a chat or a 画猜 look (jinchat · drawguess:
//                                              what the Mac sends to its chat, drawguess-ling.js askInChat): answered by heard()
//                    rules { id, verb, args }  a rules call the board makes itself (开炉's feed, 本王考考你's `kao open`, 银月
//                                              out of the 木牌 for a round): the app calls its rules, answers heard('{"result":…}')
//                    stuck {}                  the board says it may be left (its `stuck()`): the app offers 「算了，往下走」
//                    tools { restart, ask, nudge }   which of ↺ · ? the board declares, null when not, else whether it is on now;
//                                              nudge: the line that points at ? after a quiet stretch (games/nudge.js), else null —
//                                              the page decides and times it, the native bar only draws it (a pulse on ?, the line under)
//                    end   { won, stars, grade, left, next, stats, outcome, picks }
//
// Which boards there are, and the sheets each links, is boards.json (written by tools/phone-board.mjs from
// tools/phone/board-kit.json); a board's module is scripts/games/<id>.js, as on the Mac.
// 斗法 (kapai): the room keeps every move (its `onMove` story hook) and the end carries them as `picks` — the app hands
// them to the rules (`duel --picks`), which replay the fight and settle it, as the Mac's story does.
//
// The shell's sound controller IS used (games/kit/sound.js through shellFor): a game names what happened, data says
// what it sounds like, and the result chimes at the end. iOS wakes the AudioContext on the first touch in the page.
import { forget, moved, nudgeOf, setNudge, setPaused, settle, shellFor, watchHands } from '../shell.js';
import { nudgeLineOf } from '../nudge.js';
import { sound, unlockOn } from '../kit/sound.js';
import { enablePlayback } from './audio-session.js';
import { mountLossCard } from '../kit/lost.js';

// The native audio session does not set WebKit's own Web Audio category.
enablePlayback();
import { ownSkip } from '../../stuck.js';
import { dealtNothing, mountPure, refuseNothing } from '../mount.js';
import { installPictures } from './pictures.js';

const ID = 'board';
const SKILL = new URL('../../../', import.meta.url);
const table = fetch(new URL('./boards.json', import.meta.url)).then((r) => r.json());
let boardLang = 'zh'; // the language the app mounted the board in: Yinyue's line for a picture that is not there
installPictures({ root: SKILL, lang: () => boardLang }); // a missing picture shows her, small, with a line (missing-picture.js)

const post = (m) => {
  const bridge = globalThis.Linggen ?? globalThis.webkit?.messageHandlers?.Linggen;
  try { bridge?.postMessage(JSON.stringify(m)); } catch (e) { console.warn('[host] post', e); }
};

/* A board's sheets, linked once each before it mounts. */
async function sheets(files) {
  await Promise.all(files.map((f) => {
    const href = new URL(f, SKILL).href;
    if ([...document.querySelectorAll('link[rel=stylesheet]')].some((l) => l.href === href)) return null;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = href;
    const loaded = new Promise((ok) => { l.onload = ok; l.onerror = ok; });
    document.head.append(l);
    return loaded;
  }));
}

/* A tap's trail, for the app's trace file (spec.trace; 2026-10-26, 接雨's second basin): every touch, pointer and
   click on the board as it lands, and the spot's classes a beat later — so a refused tap says why. Once per page. */
let traced = false;
/* What the board's own state says of a tap (接雨: its note, the hand's busy-until, the clock), when it hands a look. */
const stateBrief = () => { const g = state(); return g ? { note: g.note ?? null, busy: g.busy ?? null, t: g.t ?? null } : {}; };
const soundBrief = () => { const st = sound.state(); return { webSession: globalThis.navigator?.audioSession?.type ?? null, ctx: st.ctx, loaded: st.loaded, played: st.played, dropped: st.dropped, muted: st.settings?.muted ?? null, sfx: st.settings?.sfx, music: st.settings?.music, bed: st.bed?.playing ?? null }; };
function traceTaps() {
  if (traced) return;
  traced = true;
  const t0 = performance.now();
  const at = () => Math.round(performance.now() - t0);
  const spot = (e) => e.target?.closest?.('[data-g]');
  for (const type of ['touchstart', 'pointerdown', 'click']) {
    document.addEventListener(type, (e) => {
      const el = spot(e);
      const touches = type === 'touchstart' ? e.touches?.length : undefined;
      // Phaser consumes touch/pointer events without necessarily emitting click. Record audio state on the real touch too.
      const snd = type === 'pointerdown' || type === 'click' ? soundBrief() : undefined;
      const line = { at: at(), type, g: el?.dataset?.g ?? null, i: el?.dataset?.i ?? null, primary: e.isPrimary, touches, snd };
      post({ t: 'trace', line });
      // Decode and context resume are asynchronous; capture the settled state even when the game consumes the tap.
      if (type === 'pointerdown') setTimeout(() => post({ t: 'trace', line: { at: at(), type: 'sound', snd: soundBrief() } }), 1000);
      if (type === 'pointerdown' && el) setTimeout(() => post({ t: 'trace', line: { at: at(), type: 'after', i: el.dataset?.i ?? null, cls: el.className?.baseVal ?? el.className, ...stateBrief() } }), 60);
    }, { capture: true, passive: true });
  }
}

/* The board's open calls to the app (a model turn, a rules call), by id. */
const talks = new Map();
let talkN = 0;

/* A model turn (jinchat · drawguess): the Mac's askInChat answer, { text } or { refused }; 'far' when no model answers. */
const ask = (game) => ({ agent = 'ling', text, png = null, system = null } = {}) => new Promise((resolve, reject) => {
  const id = `a${(talkN += 1)}`;
  talks.set(id, { resolve: (reply) => resolve({ text: reply }), refused: (why) => resolve({ refused: why }), reject });
  post({ t: 'ask', id, game, agent, text, ...(png ? { png } : {}), ...(system ? { system } : {}) });
});

/* A rules call the board makes (answered with the rules' JSON). */
const rules = (verb, args = {}) => new Promise((resolve, reject) => {
  const id = `r${(talkN += 1)}`;
  talks.set(id, { resolve, reject, raw: true });
  post({ t: 'rules', id, verb, args });
});

/* The 印谱 as the rules answer it, waited for at most BOOK_MS (a board's start never hangs on the app: mastery.js's 1.5 s): null if none. */
const BOOK_MS = 1500;
async function bookRead() {
  let timer = 0;
  try {
    const late = new Promise((done) => { timer = setTimeout(() => done(null), BOOK_MS); });
    const r = await Promise.race([rules('seals', { action: 'book' }), late]);
    return r?.ok ? r : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

/* What a board is dealt beyond its data: the seams to this host (the Mac's lingjing.js mountData does the same with its
   own chat and verbs). A chat or a 画猜 asks the app's model. Every other seam goes through the app's rules and writes the
   player's save — 开炉's feed, 印谱's book and its writes, a `begin` verb (本王考考你), 银月 woken for a round — so only a STORY
   board (`task`) gets them. A 游戏厅 board (no `task`) is dealt none, as the Mac's tupu-page.js mounts it (its deal alone: 开炉 plays
   its sample pot, kailu.js `sample`, with no `roll`): 不存档、不结算. The app holds the same line a second time, where it
   answers a rules call (linggen-mobile LingjingBoard.rulesOpenFor); change one, change the other. */
async function dealOf(game, data, task) {
  const d = { ...data };
  if (game === 'jinchat' || game === 'drawguess') d.ask = ask(game);
  if (!task) return d;
  if (game === 'kailu') d.roll = (ids, fuel, press) => rules('fantong', { action: 'feed', ids: ids.join(','), fuel: fuel || 0, press: press ? 1 : 0 });
  if (d.begin && typeof d.begin === 'object') {
    const { verb, ...args } = d.begin;
    d.begin = async () => {
      const r = await rules(verb, args).catch(() => null);
      return r?.ok ? { ok: true, word: r.word ?? null } : { ok: false, say: r?.say ?? null, done: r?.refused === 'cap' };
    };
  }
  // 师父传印 (rules/seals.mjs; games/jieyin/mastery.js · lesson.js): the book read and the page's writes through the app's own rules;
  // the lesson's card goes out through the app (its share sheet, then the day's 传音 by ShareReward), and its 「印谱」 opens the app's sheet.
  // What the save has learned, for a board whose moves are gated by it (the Mac's lingjing.js mountData: `deal.marks ??= look.marks`;
  // 守墙关 · 守家 · 撒豆布阵 `moves[].from`): a story board gets the story's marks, always an array (none yet → [], the gate shut).
  // The rules answer them with the 印谱 (rules/seals.mjs bookView `marks`: one read, the very `state.marks` Look hands the Mac),
  // so that read also serves the board's first `book` ask (games/jieyin/mastery.js) — never two. One that does not answer in
  // time leaves marks unset: every move open, as this host always dealt.
  const book = task.id ? await bookRead() : null;
  if (Array.isArray(book?.marks)) d.marks ??= [...book.marks];
  let first = book; // the read just made, kept for the board's own first look at the book
  d.sealBook = (args) => {
    if (first && (args?.action ?? 'book') === 'book') { const b = first; first = null; return Promise.resolve(b); }
    return rules('seals', args);
  };
  d.sealed = (args) => rules('seals', args);
  d.shareImage = (blob) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => { post({ t: 'sharePng', name: `lingjing-seal-${Date.now()}.png`, data: String(r.result) }); resolve(true); };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  d.openBook = () => { post({ t: 'sealBook' }); return true; };
  if (task.her && task.id) {
    d.wake = () => rules('hergame', { hold: 1, task: task.id });
    d.rest = () => rules('hergame', { hold: 0, task: task.id });
  }
  return d;
}

let go = null, abort = null, toolTimer = null;

/* ↺ 重来 and ? 问询 (games/shell.js restartHtml · cards.js boardAsk): every board hears them as a tap on its frame's bar
   (`.gshell > .gshell-bar [data-g][data-gfor]` — mount.js for a pure board, dash.js and fuqin.js on their own). The
   phone's bar is native, so the page keeps that bar hidden — the body is the frame — and the app's taps click it
   (Hanli 10-27: the phone's boards up to the Mac's). Which the board declares, and whether each is on now, go to the app. */
function toolBar(mod, look) {
  document.body.classList.add('gshell');
  document.querySelector('body > .gshell-bar')?.remove();
  clearInterval(toolTimer);
  const bar = document.createElement('div');
  bar.className = 'gshell-bar';
  bar.hidden = true;
  const has = { restart: typeof mod.meta?.restart === 'function', ask: typeof mod.meta?.ask === 'function' };
  setNudge(ID, has.ask ? nudgeLineOf(mod, boardLang) : null); // its quiet clock starts as the board does (`go` starts it over)
  const btn = (kind) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.g = kind === 'restart' ? 'restart' : 'hint';
    b.dataset.gfor = ID;
    b.dataset.tool = kind;
    return b;
  };
  for (const k of ['restart', 'ask']) if (has[k]) bar.append(btn(k));
  document.body.append(bar);
  let last = '';
  const read = () => {
    const s = look();
    const on = { restart: has.restart ? Boolean(s !== undefined && mod.meta.restart(s)) : null, ask: null, nudge: null };
    if (has.ask) {
      const g = s !== undefined ? mod.meta.ask(s) : null;
      on.ask = Boolean(g);
      on.nudge = g ? nudgeOf(ID) : null; // a won board has no ? to point at
      if (g) bar.querySelector('[data-tool=ask]').dataset.g = g;
    }
    for (const b of bar.children) b.disabled = !on[b.dataset.tool];
    const now = JSON.stringify(on);
    if (now !== last) { last = now; post({ t: 'tools', ...on }); }
  };
  if (has.restart || has.ask) toolTimer = setInterval(read, 250);
  read();
}
let state = () => undefined; // the board's state, when its mount hands a look at it (`peek`)

async function mountBoard(spec) {
  const { game, data = {}, lang = 'zh', seed, reducedMotion = false, lines, level = 1, task = null } = spec;
  boardLang = lang === 'en' ? 'en' : 'zh';
  if (spec.trace) traceTaps();
  const row = (await table).games?.[game];
  if (!row) { post({ t: 'error', error: `no board ${game}` }); return; }
  abort?.abort();
  abort = new AbortController();
  clearInterval(toolTimer);
  forget(ID);
  await sheets(row.css ?? []);
  document.documentElement.dataset.board = game;
  // A board drawn in the page (its own sheets) stands on the paper and scrolls; a Phaser board fills the stage itself.
  document.documentElement.classList.toggle('is-dom', Boolean(row.css?.length));
  if (row.piece) return playPiece(row.piece, lang);
  const mod = await import(new URL(`scripts/games/${game}.js`, SKILL).href);
  // A pure board (meta · newGame · act · html: 洛书, 五子棋 …) gets the contract from mount.js, as the 游戏厅 gives it.
  const mount = mod.mount ?? (mod.html ? mountPure(mod) : null);
  if (!mount) { post({ t: 'error', error: `${game} has no mount` }); return; }
  const shell = {
    ...shellFor(ID, game),
    // The native bar's _close must handle this request; abort alone only ends the page.
    loss: (container, options) => mountLossCard(container, { ...options, leave: () => post({ t: 'close' }) }),
    say: (who, text, ms) => post({ t: 'say', who, text, ms }),
    // The lead card is Flutter's: the page asks for it and the game waits for `go()`.
    lead: (text, o) => new Promise((resolve) => { go = resolve; post({ t: 'lead', text, auto: o?.auto ?? null }); }),
  };
  // 斗法: the moves the rules will replay.
  // Reopened mid-fight, the door's moves so far come with the brief (rules duel `picks`): the room replays them, and each move
  // after is kept with the open fight (rules duel `mark`, the app's rules) — a cold start stands where it stood (11-05).
  const fightId = data?.brief?.id ?? null;
  const picks = game === 'kapai' && Array.isArray(data?.brief?.picks) ? [...data.brief.picks] : [];
  const mark = () => { if (fightId) rules('duel', { id: fightId, action: 'mark', picks: picks.join(',') }).catch(() => null); };
  const story = game === 'kapai' ? { onMove: (token) => { picks.push(token); mark(); } } : undefined;
  const dealt = await dealOf(game, data, task);
  // Dealt nothing (mount.js dealtNothing: no level of its series fits his realm): the board refuses, one line, settled as left.
  if (dealtNothing(dealt)) {
    post({ t: 'mounted', game, muted: sound.silent() });
    const r = await refuseNothing(document.getElementById('stage'), lang);
    post({ t: 'end', won: false, stars: null, grade: null, left: true, skipped: false, next: null, stats: null, outcome: null, unable: null, instead: false });
    return r;
  }
  // The phone's first tap is often native (the lead card's 开始, the app's own buttons), never a touch in this page, so
  // the context is woken here: the app's webview plays audio with no gesture asked (mediaTypesRequiringUserAction: none).
  sound.wake();
  post({ t: 'mounted', game, muted: sound.silent() }); // the 🔊 as the page sounds (the mute, or both parts off)
  // The board's state for the bar's tools (a pure board's through mount.js `peek`).
  state = () => undefined;
  toolBar(mod, () => state());
  // No stuck wait any more (Hanli 11-03: 「不需要卡住, 直接就给这个关闭按钮」): the app's way out is offered from the first moment.
  post({ t: 'stuck' });
  const stage = document.getElementById('stage');
  const r = await mount(stage, {
    // A deal with its own seed (a 秘境 room's, rules/mijing.mjs mijingRow) mixed into the app's: each run's board its own.
    lang, data: dealt, seed: data?.seed ? `${seed ?? ''}|${data.seed}` : seed, level, reducedMotion, lines, signal: abort.signal, shell, story, onEvent: (f) => post({ t: 'event', f }),
    peek: (look) => { state = look; },
  });
  clearInterval(toolTimer);
  settle(ID, r);
  // The board's own 跳过 (stuck.js ownSkip): `skipped`, graded `skipped`, no stars — the app sends it as `task skip`; an app
  // that still sends it as `win` sends grade `skipped`, and the rules take that as the skip (rules/tasks.mjs win).
  const skip = ownSkip(r);
  post({
    t: 'end', won: Boolean(r?.won), stars: skip ? null : r?.stars ?? null, grade: skip ? 'skipped' : r?.grade ?? null, left: Boolean(r?.left), skipped: skip, next: r?.next ?? null,
    stats: r?.stats ?? null, outcome: r?.outcome ?? null, unable: r?.unable ?? null, instead: Boolean(r?.instead), ...(story ? { picks } : {}),
  });
}

/* A 大场面 (games.piece-<id>): setpieces/<id>.js through the story's own runner, beat after beat at its own pace;
   its book lines go to the app as `say` (the app lays them over the picture); a tap finishes the beat on screen,
   `leave()` (the app's skip) jumps to its last frame. Ends like a board: `end { won: true }`. */
let piece = null;
async function playPiece(id, lang) {
  const { playSetPiece } = await import(new URL('scripts/setpiece.js', SKILL).href);
  const stage = document.getElementById('stage');
  const box = document.createElement('div');
  box.className = 'phonepiece';
  stage.replaceChildren(box);
  document.documentElement.classList.add('is-piece');
  const done = new Promise((resolve) => {
    playSetPiece(box, id, {
      lang, auto: true, cover: true, hold: 900,
      onBeat: (i, beat) => post({ t: 'say', who: '', text: beat.text, ms: 0, piece: true }),
      onDone: () => resolve(),
    }).then((ctl) => {
      piece = ctl;
      abort.signal.addEventListener('abort', () => ctl.skip(), { once: true });
    }).catch((e) => { console.warn('[host] piece', id, e); resolve(); });
  });
  box.addEventListener('pointerdown', () => piece?.tap());
  post({ t: 'mounted', game: `piece-${id}` });
  await done;
  await new Promise((ok) => setTimeout(ok, 700));
  piece?.destroy?.();
  piece = null;
  post({ t: 'end', won: true, stars: null, grade: null, left: false, next: null, stats: null, outcome: null });
}

globalThis.LingjingHost = {
  mount: (specJson) => mountBoard(typeof specJson === 'string' ? JSON.parse(specJson) : specJson).catch((e) => post({ t: 'error', error: String(e?.stack ?? e) })),
  go: () => { enablePlayback(); sound.wake(); moved(ID); go?.(); go = null; }, // the lead card read: the quiet stretch starts now
  pause: (on) => setPaused(ID, Boolean(on)),
  leave: () => abort?.abort(),
  /// The native ↺ or ?: a click on the hidden bar's button (toolBar), which the board hears as its own.
  tool: (kind) => { const b = document.querySelector(`body > .gshell-bar [data-tool="${kind}"]`); if (b && !b.disabled) b.click(); return Boolean(b && !b.disabled); },
  /// The bar's 🔊 (Hanli 10-26: every board, Mac and phone): both parts at once, as the Mac's shell button.
  mute: (on) => { sound.mute(Boolean(on)); if (!on) sound.wake(); return sound.silent(); },
  /// The board's state as its mount shows it (the builder's drive and the stuck rule; undefined for a board that does not).
  state: () => state(),
  heard: (id, json) => {
    const t = talks.get(id);
    if (!t) return;
    talks.delete(id);
    const m = typeof json === 'string' ? JSON.parse(json) : json;
    if (t.raw) { if (m?.result !== undefined) t.resolve(m.result); else t.reject(new Error(m?.error ?? 'no answer')); return; }
    if (m?.refused && t.refused) { t.refused(String(m.refused)); return; } // `blind`: the model cannot see (画猜 says so)
    if (m?.reply != null) t.resolve(String(m.reply)); else t.reject(new Error(m?.error ?? 'no answer'));
  },
};
unlockOn(document);
watchHands(document, () => [ID]); // every touch in the page, the hidden bar's taps from the native ? · ↺ too: a hand on the board
// A phone: a game line with a desk face and a touch face (games/kit/device.js) reads its touch face here.
document.documentElement.dataset.input = 'touch';
window.addEventListener('error', (e) => post({ t: 'error', error: String(e.message ?? e) }));
post({ t: 'ready' });
