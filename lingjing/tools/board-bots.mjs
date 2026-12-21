// tools/board-bots.mjs — a human-like player for each board module (Layer 3 of the game's
// tests, its node half; Hanli 2026-10-15: today's 黑地十一步 could not be won by hand).
//
//   node tools/board-bots.mjs [module …] [--tries=3] [--verbose]
//
// A module (scripts/games/<id>.js: newGame / html / act / tick) is played by its bot
// (scripts/games/bots/<id>.js, `bot(state, see)`), the way a person plays it:
//   - the bot looks at the board as it stands and decides; the hand lands REACTION ms later
//     (200 ms ± a jitter, gaussian, sd 40 ms, never under 120), while the clock runs on;
//   - knowing the hand is slow, the bot may aim ahead: `see.lead` is the mean delay, so a
//     swinging mark is pressed where it WILL be — a person learns a rhythm the same way;
//     the jitter is the error no one escapes;
//   - after a press the eye needs a moment (REFRACTORY ms) before the next decision;
//   - a drag's strokes (`move`) flow without a fresh decision each, as a finger slides.
// A bot returns null (wait), { g, ...data } (a tap on [data-g]), { hold: {...data} }
// (press on [data-g-hold] / [data-g-drag]), { release: true }, or { move: d } (pixels).
// A module wins when its state says `won`. Three tries (fresh seeds), each up to LIMIT_MS
// of game time. A module its bot cannot win fails BY NAME — the game is too hard for a
// person, or the bot is wrong; either way somebody looks.
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

export const REACTION = 200;
export const JITTER = 40;
export const REFRACTORY = 120;
export const STEP = 10;
/** A press that is a motion first (格斗's ↓↘→ + 拳: `a.motion`, the stick's ways before the button) costs the hand this much
    a stroke more before it lands — a practised thumb rolls a quarter circle in about 150 ms (2026-12-21, classic SF controls). */
export const STROKE_MS = 50;
const strokes = a => (Array.isArray(a?.motion) ? a.motion.length : 0) * STROKE_MS;
export const LIMIT_MS = 240000;
const GAMES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/games');

/* A seeded random source (mulberry32), so a failure replays. */
export function rng(seed) {
  let a = 0;
  for (const ch of String(seed)) a = Math.imul(a ^ ch.codePointAt(0), 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = r => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

/* What an action sends to the module's act, as live-games.js would. */
const dataOf = a => (a.hold ? { ...a.hold, g: 'hold' } : a.release ? { g: 'release' } : a.move != null ? { g: 'move', d: a.move } : a);

/* One try: the module played by the bot until won or LIMIT_MS of game time, the clock in `step`s (the page's is 50 ms).
   A bot that sets `bot.hand = { pipeline: true }` is played by playPiped (below); every other bot as here. */
export function playOnce(mod, bot, opts = {}) {
  return bot?.hand?.pipeline ? playPiped(mod, bot, opts) : playSerial(mod, bot, opts);
}
function playSerial(mod, bot, { seed = 'bot-1', level = 1, deal, reaction = REACTION, jitter = JITTER, limit = LIMIT_MS, step = STEP } = {}) {
  const r = rng(seed);
  let state = mod.newGame(seed, level, deal), t = 0, pending = null, nextLook = 0, acts = 0;
  const tick = ms => { if (mod.tick && state.live && !state.won) state = mod.tick(state, ms); };
  const apply = a => { state = mod.act(state, dataOf(a)).state ?? state; acts++; };
  while (t < limit) {
    if (state.won) return { won: true, ms: t, grade: state.grade ?? null, acts };
    if (state.phase === 'lost' && mod.meta?.id === 'qimai') { pending = null; apply({ g: 'restart' }); nextLook = t; }
    if (pending && t >= pending.at) { apply(pending.a); pending = null; nextLook = t + REFRACTORY; continue; }
    if (!pending && t >= nextLook) {
      const a = bot(state, { lead: reaction, t });
      if (a && a.move != null) apply(a); // a stroke flows on
      else if (a) pending = { a, at: t + Math.max(120, reaction + gauss(r) * jitter) + strokes(a) };
      nextLook = Math.max(nextLook, t + step);
    }
    tick(step);
    t += step;
  }
  return { won: Boolean(state.won), ms: t, grade: state.grade ?? null, acts, stuck: Boolean(mod.stuck?.(state)) };
}

/* The pipelined hand (opt-in, `bot.hand = { pipeline: true }`; realm pass stage two, 2026-12-11). playSerial's hand holds ONE
   press in flight and looks again only REFRACTORY after it lands — about three presses a second, a release counted as a
   press. That is no person's limit on a rhythm: a drummer strikes six to eight a second, a runner presses an orb at the top of
   the jump it just made (a quarter second on). Measured: 夺路's bot died at every orb still holding the jump's press, and
   太鼓's 气球 · 抚琴's fast tunes failed exactly where the marks come faster than three a second. So here the delay is the
   same (REACTION ± JITTER), but the eye looks again REFRACTORY after it DECIDED, not after the hand landed: presses are in
   flight together, landing in the order decided (never closer than TAP_GAP). The bot sees them (`see.pending`: [{ a, in }],
   `in` the ms until it lands) so it never strikes one mark twice. */
const TAP_GAP = 40;
function playPiped(mod, bot, { seed = 'bot-1', level = 1, deal, reaction = REACTION, jitter = JITTER, limit = LIMIT_MS, step = STEP } = {}) {
  const r = rng(seed);
  let state = mod.newGame(seed, level, deal), t = 0, nextLook = 0, acts = 0, last = -Infinity;
  const queue = [];
  const tick = ms => { if (mod.tick && state.live && !state.won) state = mod.tick(state, ms); };
  const apply = a => { state = mod.act(state, dataOf(a)).state ?? state; acts++; };
  const send = (a, at) => { last = Math.max(at, last + TAP_GAP); queue.push({ a, at: last }); };
  while (t < limit) {
    if (state.won) return { won: true, ms: t, grade: state.grade ?? null, acts };
    // The runner's loss card is a player action, not an automatic respawn.
    if (state.phase === 'lost' && ['dash', 'qimai'].includes(mod.meta?.id)) {
      queue.length = 0;
      apply({ g: 'restart' });
      nextLook = t;
    }
    while (queue.length && t >= queue[0].at) apply(queue.shift().a);
    if (t >= nextLook) {
      const a = bot(state, { lead: reaction, t, pending: queue.map(q => ({ a: q.a, in: q.at - t })) });
      if (a && a.move != null) apply(a);
      else if (a) {
        const at = t + Math.max(120, reaction + gauss(r) * jitter) + strokes(a);
        send(a, at);
        nextLook = t + REFRACTORY;
      }
      nextLook = Math.max(nextLook, t + step);
    }
    tick(step);
    t += step;
  }
  return { won: Boolean(state.won), ms: t, grade: state.grade ?? null, acts, stuck: Boolean(mod.stuck?.(state)) };
}

/* Up to `tries` fresh games: the first win, else the last loss. */
export function playModule(mod, bot, { tries = 3, ...opts } = {}) {
  const runs = [];
  for (let i = 1; i <= tries; i++) {
    const run = playOnce(mod, bot, { ...opts, seed: `bot-${i}` });
    runs.push(run);
    if (run.won) return { won: true, tries: i, runs };
  }
  return { won: false, tries, runs };
}

export async function loadPair(id) {
  const mod = await import(path.join(GAMES, `${id}.js`));
  const file = path.join(GAMES, 'bots', `${id}.js`);
  const bot = fs.existsSync(file) ? (await import(file)).bot : null;
  return { mod, bot, deal: await dealOf(id) };
}

/* The deal the world gives the module (a task's `deal`, as the page hands it to newGame): a
   small game's levels are the registry's (worlds/jiuding/games.json, 喂饼's) — as Look deals them
   (rules/look.mjs dealOf): the row that names a story task first, and of a row that marks some levels
   `story`, only those (射鹿's 静 · 风; its eight forts are the 游戏厅's since 10-19, never a story deal). */
async function dealOf(id) {
  const { loadContent } = await import('../scripts/content.mjs');
  const { storyCellOf, cellLevelOf, historyRows } = await import('../scripts/story-cell.mjs');
  const content = loadContent(), live = content.games?.games ?? [];
  // a game only history keeps (a board the story cut, played in the 游戏厅's 旧版): its rows there
  const games = live.some(g => g.id === id) ? live : historyRows(content.games);
  // A story board's game and row are its cell's (story-cell.mjs: the row holding its level, none for a kit's level); a place's
  // board, the row naming it.
  const cellOf = t => { const c = storyCellOf(content, t.id); return c && !c.story.cut ? c : null; };
  const plays = t => (cellOf(t) ? cellOf(t).game === id : games.some(g => g.id === id && g.task === t.id));
  const task = content.tasks.tasks.find(t => t.game === id && !t.cut && plays(t)) ?? content.tasks.tasks.find(t => t.game === id && t.deal);
  const cell = task ? cellOf(task) : null;
  const row = cell ? cellLevelOf(content, cell)?.row ?? null : games.find(g => g.id === id && task && g.task === task.id) ?? games.find(g => g.id === id);
  const levels = row?.levels?.some(l => l.story) ? row.levels.filter(l => l.story) : row?.levels;
  const deal = task?.deal ?? content.tasks.tasks.find(t => t.game === id && t.deal)?.deal;
  return levels ? { ...(deal ?? {}), levels } : deal;
}

/* The modules 卷一's story boards are played on (tasks.json `game`), from the content. */
export async function juanOneModules() {
  const { loadContent } = await import('../scripts/content.mjs');
  const content = loadContent();
  const ids = new Set();
  for (const ch of ['00-prologue', '00-waimen', '00-zhuji']) for (const sc of Object.values(content.chapters[ch].scenes)) {
    for (const c of sc.show ?? []) if (c.card === 'board') ids.add(c.id);
    for (const id of sc.offers?.tasks ?? []) ids.add(id);
    for (const e of sc.exits) if (e.needs?.task) ids.add(e.needs.task);
  }
  // A sealed instance's rooms (秘境): their boards are the story's too.
  for (const d of Object.values(content.places)) for (const p of d.places) for (const v of Object.values(p.has ?? {})) for (const x of [v].flat()) if (x?.task?.id) ids.add(x.task.id);
  const games = new Map();
  for (const id of ids) {
    const g = content.tasks.tasks.find(t => t.id === id)?.game;
    if (g && fs.existsSync(path.join(GAMES, `${g}.js`))) games.set(g, [...(games.get(g) ?? []), id]);
  }
  return games;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), flags = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')).map(([k, v]) => [k, v ?? true]));
  const named = args.filter(a => !a.startsWith('--'));
  const ids = named.length ? named : [...(await juanOneModules()).keys()].sort();
  let failed = 0;
  for (const id of ids) {
    const { mod, bot, deal } = await loadPair(id);
    if (!bot) { console.log(`${id.padEnd(12)} NO BOT`); failed++; continue; }
    const r = playModule(mod, bot, { tries: Number(flags.tries ?? 3), deal });
    const last = r.runs.at(-1);
    console.log(`${id.padEnd(12)} ${r.won ? `won on try ${r.tries} in ${(last.ms / 1000).toFixed(1)} s (${last.acts} presses${last.grade ? `, ${last.grade}` : ''})` : `LOST all ${r.tries}${last.stuck ? ' (the module says stuck)' : ''}`}`);
    if (!r.won) failed++;
  }
  process.exitCode = failed ? 1 : 0;
}
