// The rules engine — the only writer of a player's state. Ling proposes by
// calling a verb; the rules check it against the state and the content and
// either apply it or refuse with a reason Ling can narrate.
//
//   node rules.mjs <verb> [--key value …]
//   verbs: init look progress story resolve judge task win duel tame refine summarize move trade lang make enter leave
//          build worlds travel amend art go saves save load forget seclude undo seed shift tell (the page's)
//   --save=<name> on any verb plays a scratch save in data/saves/<name>/ (files.mjs);
//   `seed --save=<name> --from=fresh|real|<fixture>` begins it (never touching data/state.json);
//   `seed --save=<name> --at=<scene|回|古五|今二|秘境>` begins it fresh and plays it there (rules/progress.mjs);
//   `shift --save=<name> --days=N` sets its clock N days ahead (the 大比's real day, in a check).
//
// Every verb prints one JSON object. A refusal is {ok:false, refused, say}
// and never changes state. The save says which world it plays; `init` begins
// it again — or another with `--world` — and logs the save it replaces. `build` and
// `travel` switch worlds: the save in play is parked under data/saves/ and
// the other world's is restored, or begun.
// Env: LINGJING_DATA, LINGJING_QUESTS, LINGJING_NOW; LINGGEN_USER_TURNS, LINGGEN_USER_WORDS and
// LINGGEN_LANGUAGE (the game's language — Linggen's own, rules/language.mjs) from the engine.
//
// The verbs live in rules/, one file per part of the game (world, errands,
// cards, travel …); this file is their one door — every export Ling's tools,
// the page and the tests use comes through here — and the command line.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { allWorlds, DEFAULT_WORLD, knownWorld, loadWorld } from './content.mjs';
import { awayFit, migrate, sealsAllowed } from './state.mjs';
import { newerHeld, newerRefusal } from './rules/newer.mjs';
import { askOf, tapThen, THEN_RECAP, THEN_STAGED, withAsk } from './rules/ask.mjs';
import { guard, onLook, unconfirmed } from './rules/confirm.mjs';
import { markSeen, notePage, READS_PAGE, unseen } from './rules/did.mjs';
import { chooseLang, inPlay, langNow, stateText } from './rules/language.mjs';
import { pageNames, pageThrows } from './rules/core.mjs';
import { appendLog, trimLog } from './rules/log.mjs';
import { carryCleared } from './rules/tongguan.mjs';
import { clock, dataDir, freshState, withRun, shiftDays, shiftFile, homeDir, parseArgs, readQuests, SAVE_NAME, savedFile, savedFor, scratchName, skillDir, userTurn, userWords, withLock, writeAtomic } from './rules/files.mjs';
import { look, stageAt } from './rules/look.mjs';
import { kaifuFit } from './rules/chores.mjs';
import { standFit } from './rules/match.mjs';
import { oddsOn, strongFit } from './rules/strengthen.mjs';
import { closeStaleFight, fightHold } from './rules/tasks.mjs';
import { seclusionHold } from './rules/seclusion.mjs';
import { aroundWorld, tellActivity } from './rules/worldline.mjs';
import { mijingHold } from './rules/mijing.mjs';
import { pinOffer } from './rules/drawer.mjs';
import { lapseWall } from './rules/rotation.mjs';
import { VERBS } from './rules/verbs.mjs';
import { canjuMatesWon } from './rules/canju.mjs';
import { owesRecap, withHerBeat } from './rules/story.mjs';
import { recapFacts } from './rules/recap.mjs';
import { guideVerb, withGuides } from './rules/guide.mjs';
import { atScene } from './rules/world.mjs';
import { settleStages } from './rules/gates.mjs';
import { settleHeld } from './rules/cap.mjs';
import { markBeen } from './rules/inkmap.mjs';
import { owesTell, playOf, stagedOf, tellOf } from './rules/tell.mjs';
import { BUILDING_WAITS, keepDay, keepSave, paintList, readSave } from './rules/worlds.mjs';
import { changes } from './rules/changes.mjs';
import { playTo, summaryOf, toldUpTo } from './rules/progress.mjs';
import { fightStamp } from './rules/engine.mjs';
import { pageReading, readingHold, readingNow, THEN_READING } from './rules/reading.mjs';
import { huiLabel } from './rules/hui.mjs';
import { appendLines, batchSeen, isOff, linesOf, markBatch, payEvent, putLines, readLines, setOff, standing } from './rules/analytics.mjs';
import { report as statsReport } from './stats.mjs';

export { refine, TREASURE_TOP } from './rules/arms.mjs';
export { askOf, tapThen, thenFor } from './rules/ask.mjs';
export { deck, deckFor, fightSetup, hpMaxOf, ownedCards } from './rules/cards.mjs';
export { hasCompanion } from './rules/companion.mjs';
export { lostFight, shopsInReach, strengthen, strongFit, weighOdds } from './rules/strengthen.mjs';
export { fightsNear } from './rules/fights.mjs';
export { pickStand, reroll, standFit, MATCH } from './rules/match.mjs';
export { yaoshou, YAOSHOU } from './rules/yaoshou.mjs';
export { drawer, drawerLook, weightOf, drawOne } from './rules/drawer.mjs';
export { panglu, pangluBrief, pangluOpen } from './rules/panglu.mjs';
import { lingtianOpen } from './rules/lingtian.mjs';
export { lingtian, lingtianBrief, lingtianOpen, zhengAt, zhengNow, zhengTired } from './rules/lingtian.mjs';
import { fitPresence } from './rules/companion.mjs';
import { fitHeld, fitPouch } from './rules/pouch.mjs';
import { pageHerGame } from './rules/hergame.mjs';
import { pageWordBoard } from './rules/wordboard.mjs';
export { judge, pageNames, pageThrows, resolve, riddleOf } from './rules/core.mjs';
export { heardOf, openPromises, remember, settlePromise, writeLedger } from './rules/ledger.mjs';
export { xinshi, xinshiDue, xinshiLook } from './rules/xinshi.mjs';
export { oddsOf, rollOf } from './rules/breakthrough.mjs';
export { greet } from './rules/daily.mjs';
export { advance, BOOK_MAX } from './rules/errands.mjs';
export { meet } from './rules/road.mjs';
export { parseArgs } from './rules/files.mjs';
export { castThrows, divinationBrief, divine, fate, fateBrief, fateOf, isOfKind, qianBook, qianLook, qianOf, qianPayOf, qianSpeedOf, signOf, yiToday } from './rules/fortune.mjs';
export { almanacOf, pillarsOfDay } from './rules/almanac.mjs';
export { look } from './rules/look.mjs';
export { SHOP_KINDS, shopKind, shopsNear } from './rules/shops.mjs';
export { closeStaleFight, duel, fightHold, lundao, task, win } from './rules/tasks.mjs';
export { animalsKnown } from './rules/aigames.mjs';
export { go, lang, move, summarize, trade } from './rules/travel.mjs';
export { chooseLang, inPlay, langNow, langOfTag, stateText, writeGlobalLang } from './rules/language.mjs';
export { chapterLook, owesRecap, recapLook, story, storyNode } from './rules/story.mjs';
export { seclude, seclusionBrief, seclusionHold } from './rules/seclusion.mjs';
export { endRun as mijingEnd, keyDrop, mapOf as mijingMap, mapReaches, mijing, mijingBrief, nextRooms, rowsOf, tierOpen } from './rules/mijing.mjs';
export { quest, show, VERBS } from './rules/verbs.mjs';
export { PAGE_KEEP, progress } from './rules/did.mjs';
export { playTo, summaryOf, targetOf } from './rules/progress.mjs';
export { amend, art, atlas, build, BUILDING_WAITS, enter, forget, leave, load, make, paintList, ring, save, saves, tame, travel, wake, worlds } from './rules/worlds.mjs';

/* A birthday (the 生辰 card, the 命格 form, 替人求签) is read and let go: never in the log. Nor a friend's 称呼
   (问签 v2 替人求签): kept in the save only when he keeps the friend, never in the log either way. */
const logged = ({ birth, name, ...rest }, verb) => (verb === 'divine' || name === undefined ? rest : { ...rest, name });

/* Answers handed over as they are — no question, no stage: Progress is for
   a pet that only wants to know how the game stands; Story is a book to read. */
const PLAIN = new Set(['progress', 'story']);
/* The verbs that are story when they land: a scene step, something met on the road, a made scene entered. */
const STORY_VERBS = new Set(['resolve', 'meet', 'enter']);
/* The verbs whose answer to Ling says what the stage is playing (rules/tell.mjs `staged`). */
const TELLS = new Set(['look', 'resolve', 'go']);

/* One call, start to end, under the save's lock (files.mjs withLock): the
   read, the verb and every write it makes — Look's `asked_at` too, and a
   reader's place in what the page did. `reader` is who asked (`--for`):
   none is the page, whose every change is written down (rules/did.mjs). */
function run(verb, args, reader = null) {
  if (verb === 'guide') return guideVerb(args);
  // 「只看改动」 (rules/changes.mjs): the book reader's own state, never the save.
  if (verb === 'changes') return changes(args);
  // 数据埋点 (rules/analytics.mjs): the page's play log and its report — never under the save's lock, never in its
  // log or `page_did`, never Ling's or 银月's to call.
  const stateFile = path.join(dataDir(), 'state.json');
  // A save from newer rules (rules/newer.mjs) is never written, never migrated: every verb is refused — before the lock
  // and again under it (a sync may put one in place between the two), so nothing below ever reads it. A seed from the
  // player's own save reads that one too.
  const newer = () => newerHeld(stateFile, verb === 'seed' && String(args.from ?? '') === 'real' ? path.join(homeDir(), 'state.json') : null);
  const early = newer();
  if (early) return early;
  if (verb === 'track' || verb === 'stats') return reader ? { ok: false, refused: 'page-only', say: null } : verb === 'track' ? track(args) : stats(args);
  if (verb === 'tupu') return reader ? { ok: false, refused: 'page-only', say: null } : tupuRead(stateFile);
  if (verb === 'seed') return withLock(stateFile, () => newer() ?? seed(args, stateFile), () => ({ ok: false, refused: 'busy', say: null }));
  if (verb === 'shift') return withLock(stateFile, () => newer() ?? shift(args), () => ({ ok: false, refused: 'busy', say: null }));
  return withLock(stateFile, () => newer() ?? aroundWorld(verb, stateFile, () => guided(verb, args, reader, stateFile, runLocked(verb, args, stateFile, reader))), () => ({ ok: false, refused: 'busy', say: null }));
}

/* The 图谱's one read of the save (tupu-page.js wonEntries): what it has won of a ladder the 图谱 names — 残局's patterns
   (rules/canju.mjs canjuMatesWon; Hanli 2026-12-13: a pattern lights once won) and whether 灵田 is open (`lingtian_open`). The 游戏厅 writes nothing: never under the lock,
   no stand fitted, no time away counted, and a missing save is none made — it has won nothing. */
function tupuRead(stateFile) {
  if (!fs.existsSync(stateFile)) return { ok: true, canju_mates: [], lingtian_open: false, sealsAllowed: false };
  const st = migrate(JSON.parse(fs.readFileSync(stateFile, 'utf8')));
  const content = loadWorld(knownWorld(st.world) ? st.world : DEFAULT_WORLD);
  // 灵田: the 图谱 offers the way into the field once the story has opened it (lingtianOpen, the one test).
  return { ok: true, canju_mates: canjuMatesWon(content, st), lingtian_open: Boolean(lingtianOpen(content, st)), sealsAllowed: sealsAllowed(content, st) };
}

/* Ling's answer carries the rules of what just became live (rules/guide.mjs):
   once per session per part, remembered on the save and never logged. */
function guided(verb, args, reader, stateFile, result) {
  if (reader !== 'ling' || !fs.existsSync(stateFile)) return result;
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const out = withGuides({ verb, said: args.said, result, state, session: process.env.LINGGEN_SESSION_ID });
  if (out.guided) writeAtomic(stateFile, stateText({ ...state, guided: out.guided }));
  return out.result;
}

/* The save as it stands and its world, read without the lock (an atomic rename: a whole save or the one before). */
function standingNow() {
  try {
    const st = JSON.parse(fs.readFileSync(path.join(dataDir(), 'state.json'), 'utf8'));
    return { state: st, content: knownWorld(st.world) ? loadWorld(st.world) : null };
  } catch { return { state: null, content: null }; }
}
const saveName = () => scratchName() ?? 'main';

/* `track`: the page's batch kept (`--events`), or the switch (`--action=status|off|on`). */
function track(args) {
  const dir = dataDir();
  const action = String(args.action ?? '');
  if (action === 'off' || action === 'on') return { ok: true, off: setOff(dir, action === 'off') };
  if (action === 'status') return { ok: true, off: isOff(dir), save: saveName() };
  // The phone's own log, carried over (linggen-mobile LingjingTrack): lines already stamped there, kept once a batch.
  if (action === 'put') {
    let lines;
    try { lines = JSON.parse(String(args.lines ?? '[]')); } catch { return { ok: false, refused: 'bad-lines', say: null }; }
    const batch = /^[a-z0-9-]{4,64}$/i.test(String(args.batch ?? '')) ? String(args.batch) : null;
    return { ok: true, ...putLines(dir, lines, { batch, dev: 'phone', now: clock() }) };
  }
  if (isOff(dir)) return { ok: true, off: true, kept: 0 };
  let events;
  try { events = JSON.parse(String(args.events ?? '[]')); } catch { return { ok: false, refused: 'bad-events', say: null }; }
  const batch = /^[a-z0-9-]{4,64}$/i.test(String(args.batch ?? '')) ? String(args.batch) : null;
  if (batchSeen(dir, batch)) return { ok: true, off: false, kept: 0, again: true };
  const now = clock();
  const { state, content } = standingNow();
  const lines = linesOf(events, { now, save: saveName(), stamp: standing(content, state), dev: String(args.dev ?? 'mac') === 'phone' ? 'phone' : 'mac' });
  const kept = appendLines(dir, lines, now);
  markBatch(dir, batch);
  return { ok: true, off: false, kept };
}

/* `stats`: the report over this save's log (scripts/stats.mjs), the world's model beside it. */
function stats() {
  const { content } = standingNow();
  const world = content ?? loadWorld(DEFAULT_WORLD);
  const report = statsReport(readLines(dataDir()), world, { now: clock() });
  return { ok: true, save: saveName(), off: isOff(dataDir()), report, names: namesOf(world, report) };
}

/* The report's ids in the book's words (zh): 回, beasts, boards — for the dev page only. */
function namesOf(content, report) {
  const zh = (v) => (typeof v === 'string' ? v : v?.zh ?? v?.en ?? null);
  const hui = Object.fromEntries((report.time?.hui ?? []).map((h) => [h.hui, h.hui ? huiLabel(content, h.hui, 'zh', 'short') ?? h.hui : null]));
  const beasts = Object.fromEntries((report.fights ?? []).map((f) => [f.beast, zh(content.creatures?.creatures?.find((c) => c.id === f.beast)?.name) ?? f.beast]));
  const games = Object.fromEntries((report.boards ?? []).map((b) => [b.game, zh((content.games?.games ?? []).find((g) => g.id === b.game)?.name)
    ?? zh((content.tasks?.tasks ?? []).find((t) => t.game === b.game || t.id === b.game)?.title) ?? b.game]));
  const tiers = Object.fromEntries((content.ladder?.tiers ?? []).map((t) => [t.id, zh(t.name) ?? t.id]));
  return { hui, beasts, games, tiers };
}

/* What a verb that changed the save paid, kept as a `pay` line — Ling's calls too. Never fails the verb. */
function trackPay(verb, args, result, before, after, content, now) {
  try {
    const e = payEvent({ verb, args, result, before, after });
    if (e) appendLines(dataDir(), linesOf([e], { now, save: saveName(), stamp: standing(content, after) }), now);
  } catch { /* the log is never the game's problem */ }
}

const PAGE_ACTIONS = { task: ['skip'], quest: ['menu', 'share'], seals: ['learn', 'cast'], drawer: ['move'] };
export const pageOnly = (verb, args = {}) => Boolean(PAGE_ACTIONS[verb]?.includes(String(args.action ?? '')));
function runLocked(verb, args, stateFile, reader) {
  const logFile = path.join(dataDir(), 'log.jsonl');
  trimLog(logFile); // an oversized log cut to its newest lines (rules/log.mjs), here under the lock; never fails the call
  const now = clock();
  // The language is Linggen's (rules/language.mjs): the save's own `lang` is let go on read.
  const raw = fs.existsSync(stateFile) ? inPlay(migrate(JSON.parse(fs.readFileSync(stateFile, 'utf8')))) : null;

  // A board left or offered again is the player's own tap on the page (rules/skips.mjs) — never Ling's to make.
  if ((reader && verb === 'xinshi') || (reader === 'ling' && pageOnly(verb, args))) return { ok: false, refused: 'page-only', say: null };
  // Ling's Restart / Undo / Load / Forget only after the one question was
  // asked (rules/confirm.mjs); the page's own calls are never gated.
  if (verb === 'undo') {
    const held = reader === 'ling' ? guard('undo', args, raw, null, now) : null;
    return held ? held.result : undo(stateFile, logFile);
  }
  // `init` begins the world in play again (or the one named), in
  // Linggen's language; the save it replaces is logged so `undo` brings it back.
  const worldId = verb === 'init' ? args.world ?? raw?.world ?? DEFAULT_WORLD : raw?.world ?? DEFAULT_WORLD;
  if (!knownWorld(worldId)) return { ok: false, refused: 'unknown-world', world: worldId, worlds: allWorlds() };
  const content = loadWorld(worldId);
  const unasked = verb === 'init' && reader === 'ling' ? guard('init', args, raw, content, now) : null;
  if (unasked) {
    if (unasked.keep) writeAtomic(stateFile, stateText(unasked.keep));
    return unasked.result;
  }
  // Fitted to its world (ids renamed since), and a fight left open on an
  // earlier day closed — both written with whatever this call writes.
  // Her presence fitted to the scene (companion.mjs fitPresence) — the flag the engine reads.
  // A stage quest behind him never handed in is paid once, here (rules/gates.mjs settleStages).
  // …and a pool's beast matched to him where he stands (rules/match.mjs standFit), chosen again when it no longer holds.
  // …and the odds a way to grow stronger changes against the fight he lost (rules/strengthen.mjs strongFit), weighed again
  // only when they no longer hold — read as the stand is: written, never logged.
  // …and a full layer whose door has opened since steps up (rules/cap.mjs settleHeld).
  // …and a wall's tag of an earlier day gone with its day (rules/rotation.mjs lapseWall).
  // …and what waited at the 洞府 (待取, retired 11-02) into the pouch, or to the door's 「储物袋满了」 (rules/pouch.mjs fitHeld).
  // …and a save from before 11-04 with several 储物袋 put to use: the biggest worn, the rest back in the bag (rules/pouch.mjs fitPouch).
  const fitted = raw && raw.world === worldId ? fitPouch(content, fitHeld(content, settleHeld(content, settleStages(content, fitPresence(content, lapseWall(closeStaleFight(migrate(raw, content), now), now), now), now)))) : raw;
  // …and the day's 开府 hint revealed (rules/chores.mjs kaifuFit: one more undone row a day), written like the stand.
  // …and time away counted as 闭关 for 体力 (state.mjs awayFit) — the player's own calls only (the page's, Ling's).
  const player = !reader || reader === 'ling';
  const stood = fitted && raw?.world === worldId ? kaifuFit(content, strongFit(content, standFit(content, fitted, now), now), readQuests(), now) : fitted;
  const saved = stood && player && raw?.world === worldId && verb !== 'init' ? awayFit(content, stood, now) : stood;
  // Only the stand moved (a read): written, never logged — Undo takes back moves, not a beast chosen.
  const standOnly = Boolean(raw) && fitted === raw && saved !== raw;
  // A Restart (the page's 重玩一遍 too) keeps what the player cleared before: the 游戏厅 stays his (rules/tongguan.mjs).
  const state = verb === 'init' || !saved ? carryCleared(content, saved, freshState(content, langNow(), now, saved)) : saved;
  // 前情提要 owed as a sitting opens (story.mjs): a chat session of Ling's seen
  // first on her Look, or a while away. Marked in place, and kept below
  // without a log line — Undo takes back moves, not the clock.
  const session = reader === 'ling' ? process.env.LINGGEN_SESSION_ID || null : null;
  const owed = verb !== 'init' && saved === state && owesRecap(state, now, verb === 'look' ? session : null);
  if (verb === 'init' || !saved) writeAtomic(stateFile, stateText(state));
  if (verb === 'init') {
    if (saved) appendLog(logFile, { at: now.toISOString(), verb, args, before: unconfirmed(saved) });
    return { ...look(state, content, { now, quests: readQuests() }), restarted: !!saved };
  }

  // The passages owed, drawn by the page to play on the stage (rules/tell.mjs)
  // and marked told — the page's alone: Ling never retells them.
  if (verb === 'tell' && !reader) return pageTell(content, state, stateFile);
  // A passage on the stage holds Ling's world-changing calls until it ends (rules/reading.mjs) — the
  // page's verb says when; never logged: Undo takes back moves, not what was read.
  if (verb === 'reading' && !reader) {
    const r = pageReading(state, args, now);
    if (r.keep) writeAtomic(stateFile, stateText(r.keep));
    return r.result;
  }
  // 银月 out of the 木牌 for a small game that needs her, while its round holds (rules/hergame.mjs) —
  // her presence written with it, for the engine reads the file; never logged.
  if (verb === 'hergame' && !reader) {
    const r = pageHerGame(content, state, args, now);
    const keep = r.keep ? fitPresence(content, r.keep, now) : raw && state !== raw ? state : null;
    if (keep) writeAtomic(stateFile, stateText(keep));
    const c = (keep ?? state).companion;
    return { ...r.result, awake: Boolean(c?.awake), asleep: Boolean(c?.asleep && !c?.awake) };
  }
  // A 对话 board's word game while it is open (rules/wordboard.mjs): the page's record of it — its face, the hints
  // shown, the answer kept from Ling until Reveal; `peek` is the page's watch for a told board. Never logged.
  if (verb === 'wordboard' && !reader) {
    const r = pageWordBoard(content, state, args, now);
    const keep = r.keep ?? (raw && state !== raw ? state : null);
    if (keep) writeAtomic(stateFile, stateText(keep));
    return r.result;
  }
  const fn = VERBS[verb];
  if (!fn) return { ok: false, refused: 'unknown-verb', verbs: ['init', ...Object.keys(VERBS), 'undo'] };
  if (BUILDING_WAITS.has(verb)) {
    const paint = paintList(content);
    if (paint.length) return { ok: false, refused: 'still-building', say: null, paint };
  }
  // While a fight is open, what would change the world waits (tasks.mjs fightHold).
  // While in 闭关, likewise: 出关 first (rules/seclusion.mjs seclusionHold).
  const held = fightHold(state, verb, args, content) ?? seclusionHold(state, verb, args) ?? mijingHold(state, verb, args);
  if (held) return held.result;
  const reads = reader === 'ling' ? readingHold(state, verb, args, now) : null;
  if (reads) {
    if (reads.keep) writeAtomic(stateFile, stateText(reads.keep));
    return reads.result;
  }
  if (raw) keepDay(raw, now);
  const asked = reader === 'ling' ? guard(verb, args, state, content, now) : null;
  if (asked) {
    if (asked.keep) writeAtomic(stateFile, stateText(asked.keep));
    return asked.result;
  }
  // A value exit (the 名字) is the page card's to name, never Ling's (core.mjs pageNames).
  // A breakthrough is thrown on the page's card, where its odds stand (core.mjs pageThrows).
  const theirs = reader === 'ling' && verb === 'resolve' ? pageNames(content, state, args) ?? pageThrows(content, state, { ...args, now }) : null;
  if (theirs) return theirs;
  // The player's typed words reach only Ling's calls: a quote from the page is never trusted (rules/ledger.mjs).
  const out = fn(state, content, { now, quests: readQuests(), turn: userTurn(), said: args.said, words: reader === 'ling' ? userWords() : null, reader }, args);
  // The page's Look and duel answers carry the fight engine's stamp (rules/engine.mjs): a page older than the rules reloads.
  if (!reader && STAMPED.has(verb) && out.result) out.result.engine = fightStamp(content);
  if (out.result?.load) return loadSave(out.result.load, state, { stateFile, logFile, now });
  // Forget answered: the asking is used up (Load's is, with the save it replaces).
  if (verb === 'forget' && out.result?.ok && state.confirm) writeAtomic(stateFile, stateText(unconfirmed(state)));
  // A save fitted or a stale fight closed is a change too.
  const changed = out.state ?? (raw && state !== raw ? state : null);
  // What the page did, written down with it, so Ling and Yinyue can read it.
  const noted = (!reader && notePage(verb, args, out.result, changed, content, now)) || changed;
  // Into a 今 interlude or out of it: her presence follows the scene it is written with.
  const next = noted && fitPresence(content, noted, now);
  // A fight lost with a way forward: the odds its first step changes against that fight are weighed now, kept with the
  // loss, and handed on the result for 银月's word (rules/strengthen.mjs) — at this door, so a run of the rules alone
  // (rules/progress.mjs, the sims) never pays for them.
  if (verb === 'duel' && next && out.result?.way?.length) {
    // The fight is this one: a pool's beast (its `haunt:` id) at the place he fought it.
    const id = String(out.result.game ?? ''), game = id.startsWith('haunt:') ? { id, creature: id.slice(6), hunt: next.place } : null;
    const weighed = strongFit(content, next, now, { game });
    if (weighed.strong_odds) next.strong_odds = weighed.strong_odds; else delete next.strong_odds;
    oddsOn(content, next, out.result.way, now, game);
  }
  // Something of the story happened: `story_at`, the later-story tie-break the cloud sync's `further` rule reads (SKILL.md).
  if (next && out.result?.ok && STORY_VERBS.has(verb)) next.story_at = now.toISOString();
  if (next) {
    // 小游戏抽屉 (rules/drawer.mjs pinOffer): the offer Look shows is pinned on the save, so a write never redraws it.
    pinOffer(content, next, now);
    // The province stood in, kept for the map (rules/inkmap.mjs: mist → wash).
    markBeen(content, next);
    next.updated = now.toISOString();
    // The last player verb (state.mjs awayFit reads the gap from it).
    if (player) next.last_seen = now.toISOString();
    writeAtomic(stateFile, stateText(next));
    // 师父传印's writes (rules/seals.mjs) are the page's bookkeeping, like `hergame` and `reading`: written, never logged — Undo takes back moves.
    if (!(standOnly && !out.state) && verb !== 'seals' && verb !== 'xinshi' && !(verb === 'look' && next.xinshi?.day !== state.xinshi?.day)) appendLog(logFile, { at: now.toISOString(), verb, args: logged(args, verb), before: unconfirmed(raw ?? state) });
    trackPay(verb, args, out.result, raw ?? state, next, content, now);
  }
  // …a read or a refusal is the player here too: stamped, never logged.
  // The save as the verb left it on disk (Forget's asking used up, a refusal's own keep), with the stamp alone added.
  if (!next && player && raw && state) {
    state.last_seen = now.toISOString();
    try { const cur = JSON.parse(fs.readFileSync(stateFile, 'utf8')); writeAtomic(stateFile, stateText({ ...cur, last_seen: state.last_seen })); } catch { /* no save on disk: nothing to stamp */ }
  }
  if (out.result?.travel) return travelTo(out.result.travel, next ?? state, { stateFile, logFile, now, verb });
  const asking = next ?? state;
  const told = pageTold(verb, reader, asking, stateFile);
  // A refusal with her word in it (Move's `too-hard`) writes nothing, but her
  // beat is kept on the save as a node for the page to raise — never logged,
  // so Undo still takes back the last real move (story.mjs refusalBeat).
  if ((!next || (standOnly && !out.state)) && out.result?.ok === false && out.result.her_beat) {
    asking.node = withHerBeat(null, out.result.her_beat, now);
    writeAtomic(stateFile, stateText(asking));
  }
  // A festival's opening line is Ling's once a day (rules/festival.mjs): told
  // the moment her Look carries it — never logged.
  if (reader === 'ling' && verb === 'look' && out.result?.today?.festival?.line) {
    asking.festival_told = out.result.today.date;
    writeAtomic(stateFile, stateText(asking));
  }
  // The weather is said once when it changes (rules/weather.mjs): her Look
  // keeps what she was last handed — never logged. A scene's own sky
  // (`source: "story"`) is the book's, not news: it is never handed as told.
  const wx = out.result?.weather;
  const sky = reader === 'ling' && verb === 'look' && wx?.source !== 'story' ? wx?.kind : null;
  if (sky && asking.weather_told !== sky) {
    asking.weather_told = sky;
    writeAtomic(stateFile, stateText(asking));
  }
  // 前情提要 is handed to Ling once: told the moment her Look carries it —
  // finished text she reads as written (rules/recap.mjs: the book's own
  // lines, the riddle, 目前任务); no summary is kept to read back. `scenes`
  // marks how far the story had come, so nothing lived since owes it again.
  const recapped = reader === 'ling' && verb === 'look' && out.result?.recap_due
    ? { ...out.result, recap: recapFacts(content, asking, { now, quests: readQuests() }), then: THEN_RECAP + (out.result.then ?? '') } : out.result;
  if (recapped !== out.result) {
    asking.recap = { told: now.toISOString(), scenes: (asking.done_scenes ?? []).length, ...(session ? { session } : {}) };
    writeAtomic(stateFile, stateText(asking));
  } else if (owed && !next) writeAtomic(stateFile, stateText(asking));
  // Time away told once: the page's Look carries it, and it leaves the save (a reload, the phone never tell it again).
  if (!reader && verb === 'look' && asking.away) { delete asking.away; writeAtomic(stateFile, stateText(asking)); }
  const withDid = told ? { ...recapped, page_did: told } : recapped;
  // A passage still playing on the stage: her Look says so, and words only (rules/reading.mjs).
  const paged = reader === 'ling' && verb === 'look' && readingNow(asking, now) ? { ...withDid, reading: 'playing', then: THEN_READING + (withDid.then ?? '') } : withDid;
  // The stage plays the book's passages itself (rules/tell.mjs); Ling is told
  // only what it is playing — the beats by label and recap, never the prose —
  // so she knows the story and never retells it. Nothing is marked told here.
  const staged = reader === 'ling' && TELLS.has(verb) && out.result?.ok !== false ? stagedOf(content, asking) : null;
  const result = staged ? { ...paged, staged } : paged;
  if (PLAIN.has(verb) || (['divine', 'reveal'].includes(verb) && reader === 'yinyue')) return result;
  const answer = withAsk(result, content, asking, { now, quests: readQuests(), said: args.said, verb });
  // Written down, so the next bare Look does not ask it again. Cleared by
  // walking somewhere, because `asked_at` is the place it was asked at.
  const here = stageAt(content, asking);
  if (answer.ask && !atScene(content, asking) && asking.asked_at !== here) {
    asking.asked_at = here;
    writeAtomic(stateFile, stateText(asking));
  }
  // A tapped label is matched against the question whether or not it was
  // asked: the roads are on the map card even when the chat holds its tongue,
  // and a tap on one must still become a Move.
  // 重来 / 悔棋 in his words: the one question, over the scene's own; its
  // answer tapped back: the tool it names (rules/confirm.mjs). Never logged.
  const steer = reader === 'ling' && verb === 'look' ? onLook(args.said, asking, content, now) : null;
  if (steer?.keep) writeAtomic(stateFile, stateText(steer.keep));
  if (steer?.tap) return tellFirst({ ...answer, then: tapThen(steer.tap, args.said) });
  if (steer?.ask) return tellFirst({ ...answer, ask: steer.ask, then: steer.then });
  const tapCtx = { now, quests: readQuests(), said: args.said };
  const tap = verb === 'look' && tapThen(answer.ask ?? askOf(content, next ?? state, tapCtx, {}, true), args.said);
  return tellFirst(tap ? { ...answer, then: tap } : answer);
}

const STAMPED = new Set(['look', 'duel']);

/* Seed — a scratch save only (`--save=<name>`): begin it again from the
   start (`--from=fresh`, the default), from a copy of the player's own save
   (`--from=real`, read and never written), or from a fixture
   (tests/fixtures/saves/<name>.json, a bare state or {state}). Its log goes:
   Undo in a scratch save never reaches back past the seed, and its clock
   is the real one again (`shift`). */
function seed(args, stateFile) {
  if (!scratchName()) return { ok: false, refused: 'not-scratch', say: null };
  const from = String(args.from ?? 'fresh');
  const logFile = path.join(dataDir(), 'log.jsonl');
  const source = from === 'real' ? path.join(homeDir(), 'state.json')
    : from === 'fresh' ? null
      : SAVE_NAME.test(from) ? path.join(skillDir(), 'tests', 'fixtures', 'saves', `${from}.json`) : '';
  if (source === '' || (source && !fs.existsSync(source))) return { ok: false, refused: 'no-seed', from };
  const doc = source ? JSON.parse(fs.readFileSync(source, 'utf8')) : null;
  const state = doc?.state ?? doc;
  fs.rmSync(logFile, { force: true });
  fs.rmSync(shiftFile(), { force: true }); // a seed begins on the real day
  if (args.at != null) return seedAt(args, state, stateFile, from);
  if (state) writeAtomic(stateFile, stateText(withRun(state, 'seed')));
  else fs.rmSync(stateFile, { force: true });
  return { ok: true, seeded: from, save: scratchName() };
}

/* Seed `--at=<target>` (rules/progress.mjs): the save begun (fresh, or `--from`)
   and played forward by the rules alone until it stands there — every board
   won (`--policy=skip` / `--grades=skip`: left), every fight won, the 今 played,
   a real day waited where the story asks one (the clock shifted, as `shift`).
   `--route=exit,exit` takes those ways first. Refused with the scene it stuck at. */
function seedAt(args, base, stateFile, from) {
  const now = clock();
  const begun = base ? migrate(base) : null;
  const content = loadWorld(begun?.world ?? DEFAULT_WORLD);
  const start = begun ? migrate(begun, content) : freshState(content, langNow(), now, null, 'seed');
  const policy = args.policy === 'skip' || args.grades === 'skip' ? 'skip' : 'win';
  const route = args.route ? String(args.route).split(',').map(x => x.trim()).filter(Boolean) : [];
  let out;
  try {
    out = playTo(content, start, String(args.at), { now, policy, route });
  } catch (err) {
    fs.rmSync(stateFile, { force: true });
    return { ok: false, refused: 'cannot-advance', at: String(args.at), scene: err.scene ?? null, why: err.why ?? String(err?.message ?? err), say: null };
  }
  if (out.days) writeAtomic(shiftFile(), JSON.stringify({ days: out.days }) + '\n');
  const state = { ...withRun(toldUpTo(content, out.state), 'seed'), updated: out.now.toISOString() };
  writeAtomic(stateFile, stateText(state));
  return { ok: true, seeded: from, at: String(args.at), save: scratchName(), ...summaryOf(content, state), days: out.days, steps: out.steps.length };
}

/* Shift — a scratch save only: its clock runs `--days` whole days ahead of
   the real one (files.mjs clock), every verb after reading the moved day;
   `--days=0` puts it back. The player's own save has no such thing. */
function shift(args) {
  if (!scratchName()) return { ok: false, refused: 'not-scratch', say: null };
  const days = Number(args.days ?? 0);
  if (!Number.isInteger(days) || days < 0 || days > 30) return { ok: false, refused: 'bad-days', say: null };
  if (days) writeAtomic(shiftFile(), JSON.stringify({ days }) + '\n');
  else fs.rmSync(shiftFile(), { force: true });
  return { ok: true, days: shiftDays(), now: clock().toISOString(), save: scratchName() };
}

/* Tell — the page's own: the passages owed, each with the beats the
   dialogue box plays (rules/tell.mjs beatsOf), and the save with them marked
   told. Never logged: Undo takes back moves, not what was played. */
function pageTell(content, state, stateFile) {
  const telling = tellOf(content, state);
  if (!telling) return { ok: true, tell: [] };
  writeAtomic(stateFile, stateText({ ...state, tell_owed: telling.keep.tell_owed, told_scenes: telling.keep.told_scenes }));
  // Both languages' beats: a switch of language mid-passage plays on in the other (dialogue.js).
  return { ok: true, tell: playOf(content, state, telling.tell) };
}

/* While the stage plays a passage, Ling's answer says so before anything
   else it asks: she never retells it (rules/ask.mjs THEN_STAGED). */
function tellFirst(r) {
  if (!r?.staged?.length || String(r.then ?? '').startsWith(THEN_STAGED)) return r;
  return { ...r, then: THEN_STAGED + (r.then ?? '') };
}

/* What the page did since this reader last read, when this verb is one of
   theirs; their place moves to the newest. Never logged: the reader's place
   is not a move Undo takes back — a Look before Undo would eat it. */
function pageTold(verb, reader, state, stateFile) {
  const reads = READS_PAGE[verb];
  if (!reader || !reads?.who(reader)) return null;
  const told = unseen(state, reader, reads.keep);
  if (markSeen(state, reader)) writeAtomic(stateFile, stateText(state));
  return verb === 'look' && !told.length ? null : told;
}

/* Park the save in play under its world and take up the other world's —
   restored where it stood, or begun. The answer is the new world's Look,
   with `travelled` saying where from and whether the save is fresh. */
function travelTo(id, current, { stateFile, logFile, now, verb }) {
  // The other world's kept save from newer rules (rules/newer.mjs): never travelled into, and the game in play not parked.
  const kept = savedFor(id) ? readSave(savedFile(id)) : null;
  if (kept?.newer != null) return newerRefusal(kept.newer);
  const parkedBefore = parkedFiles([current.world, id]);
  keepSave('world', current.world, current, now.toISOString());
  const content = loadWorld(id);
  const parked = savedFor(id) ? readSave(savedFile(id)).state : null;
  if (parked) fs.rmSync(savedFile(id), { force: true }); // in play now, not kept
  const state = withRun(unconfirmed(parked), 'travel') ?? freshState(content, langNow(), now, current, 'travel');
  state.updated = now.toISOString();
  writeAtomic(stateFile, stateText(state));
  appendLog(logFile, { at: now.toISOString(), verb: 'travel', args: { world: id, by: verb }, before: unconfirmed(current), parked: parkedBefore });
  return { ...look(state, content, { now, quests: readQuests() }), travelled: { from: current.world, to: id, fresh: !parked } };
}

/* The kept save becomes the game in play. Another world's: the game in play
   is parked under its world first, and that world's parked copy — now in
   play — is let go. The answer is its Look, with `loaded` saying which. */
function loadSave(found, current, { stateFile, logFile, now }) {
  const parkedBefore = parkedFiles([current.world, ...(found.kind === 'world' ? [found.id] : [])]);
  const state = withRun(migrate(unconfirmed(found.state), loadWorld(found.state.world)), 'load');
  if (state.world !== current.world) keepSave('world', current.world, current, now.toISOString());
  if (found.kind === 'world') fs.rmSync(savedFile(found.id), { force: true });
  state.updated = now.toISOString();
  writeAtomic(stateFile, stateText(state));
  appendLog(logFile, { at: now.toISOString(), verb: 'load', args: { id: found.id }, before: unconfirmed(current), parked: parkedBefore });
  const content = loadWorld(state.world);
  return { ...look(state, content, { now, quests: readQuests() }), loaded: { id: found.id, kind: found.kind, title: found.title, at: found.at } };
}

/* The parked saves a Travel or a Load is about to touch, as they were —
   the text of each, or null for none — so Undo puts them back too. Travel
   let the other world's parked save go, and Undo restored only the save in
   play: that world began again from nothing (review, 2026-09-24). */
function parkedFiles(ids) {
  return Object.fromEntries([...new Set(ids)].map(id => [id, savedFor(id) ? fs.readFileSync(savedFile(id), 'utf8') : null]));
}

function undo(stateFile, logFile) {
  const lines = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean) : [];
  if (!lines.length) return { ok: false, refused: 'nothing-to-undo' };
  const last = JSON.parse(lines.pop());
  for (const [id, text] of Object.entries(last.parked ?? {})) {
    if (text == null) fs.rmSync(savedFile(id), { force: true });
    else writeAtomic(savedFile(id), text);
  }
  // A daily question and its answer are not moves: undo must not ask it again or erase the answer.
  const current = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;
  const restored = unconfirmed(last.before);
  if (current?.xinshi) {
    restored.xinshi = current.xinshi;
    restored.ledger = [...(restored.ledger ?? []).filter(e => e.kind !== '心'), ...(current.ledger ?? []).filter(e => e.kind === '心')];
  }
  // The play put back is another play to the page (files.mjs newRun): its own run.
  writeAtomic(stateFile, stateText(withRun(restored, 'undo')));
  writeAtomic(logFile, lines.length ? lines.join('\n') + '\n' : '');
  return { ok: true, undid: last.verb, at: last.at };
}

/* What Ling is handed is not what the page draws (his, 2026-09-18: 「don't
   blow ling's context up」). Ling's tools ask with --for=ling (SKILL.md) and
   get the result with the page's own drawing data taken out; the page, and
   anything else, gets it all (an open page on old code never loses its map): every place of the province for the map, and a
   shelf's pictures. The rest of the shelf she keeps — what a thing is
   (`kind`, `about`), what it does (`effect`, its root), both prices, how
   many are held and whether one is worn: SKILL.md has her tell a thing from
   its `about` and `effect` and speak prices only as the shelf gives them.
   Measured 2026-09-23 on his save at 彭城: Look 10.3k chars, 4.2k of them
   places, pictures and blurbs. The rules never read it back, so it cannot
   change a decision. */
const shelfForLing = i => {
  if (!i || typeof i !== 'object') return i;
  const { art, ...kept } = i; // the picture is the page's; the words and prices are hers
  return kept;
};

export function forLing(value) {
  if (Array.isArray(value)) return value.map(forLing);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k === 'places' && Array.isArray(v) && 'roads' in value) continue;
    // No summary is kept for Ling (his, 2026-09-25): an old save's `story`
    // text drifted from the game and was read back as truth; `summarize` is
    // the rules' own mark of a scene entered (ask.mjs), no longer a request.
    if ((k === 'story' && typeof v === 'string') || k === 'summarize') continue;
    // The guides handed over are text for her, as they are — the `story` guide
    // was dropped by the line above until 2026-09-28 (a string named story).
    if (k === 'guide' && v && typeof v === 'object') { out.guide = v; continue; }
    if (k === 'story_node') continue; // the page's moment; Ling has the node on the move's own result
    if (k === 'jiuding') continue; // the map's moment is the page's (rules/inkmap.mjs)
    // 恩仇簿: the page draws it all; Ling holds only the people present and the open 诺 (Look's `here`).
    if (k === 'ledger' && Array.isArray(v) && v.some(r => r && 'here' in r)) {
      const here = v.filter(r => r.here).map(({ here: _, who, day, by, ...r }) => r);
      if (here.length) out.ledger = here;
      continue;
    }
    // The scene card and the dialogue box are the page's: she never retells the book.
    if (k === 'panel' || k === 'tell_owed') continue;
    // Her beat is hers: Ling learns only that she speaks here and what happened —
    // never her line or her memory, which she says herself (Hanli, 2026-09-24).
    if (k === 'her_beat' && v && typeof v === 'object') { out.her_beat = { id: v.id, facts: { happened: v.facts?.happened ?? null } }; continue; }
    // Her unease is hers to say: Ling gets only the one sentence of what she does.
    if (k === 'unease' && v && typeof v === 'object') { out.unease = { ling: v.ling ?? null }; continue; }
    // Where a beast stands (rules/fights.mjs): the place, the roads and the beast are hers; the door's setup the page's (its 斗 grade).
    if (k === 'fights' && Array.isArray(v)) { out.fights = v.map(({ setup, ...f }) => f); continue; }
    if (k === 'shelf' && Array.isArray(v)) { out.shelf = v.map(shelfForLing); continue; }
    // A scene's people: their names, roles and voices are hers; the portraits the page's.
    if (k === 'people' && Array.isArray(v)) { out.people = v.map(shelfForLing); continue; }
    // A value exit's offered names are the page card's to show — never hers to pick from (2026-09-28).
    if (k === 'value' && v && typeof v === 'object' && Array.isArray(v.offers)) { const { offers, ...kept } = v; out.value = kept; continue; }
    out[k] = forLing(v);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [verb, ...rest] = process.argv.slice(2);
  try {
    const { for: reader, save, ...args } = parseArgs(rest);
    // A scratch save (files.mjs): every read and write below goes to data/saves/<name>/.
    // An empty `--save=` is the main save: a chat bound to no save renders SKILL.md's
    // `--save={{session.save}}` as `--save=''`, and parseArgs drops an empty value (and an
    // unrendered `{{…}}`) before it gets here — never `bad-save` (tests/session-save.test.mjs).
    if (save != null && !SAVE_NAME.test(String(save))) {
      console.log(JSON.stringify({ ok: false, refused: 'bad-save', say: null }));
      process.exit(0);
    }
    if (save != null) process.env.LINGJING_SAVE = String(save);
    // 体力 limits play again (Hanli 2026-11-02: 「你把体力也打开加回来吧」); LINGJING_STAMINA_LIMIT=0 still turns it off
    // for a test run (state.mjs staminaLimited).
    // Lang writes Linggen's language before the verb runs (rules/language.mjs),
    // so its answer is already in the new one.
    const chose = verb === 'lang' ? await chooseLang(String(args.lang ?? '')) : null;
    const result = chose?.ok === false ? chose : run(verb ?? 'look', args, reader ?? null);
    console.log(JSON.stringify(reader === 'ling' ? forLing(result) : result));
    // 闭关 or a chapter just done reaches the activity log (rules/worldline.mjs): after the answer, outside the save's lock.
    await tellActivity();
    // A seed that could not reach its target fails loudly (rules/progress.mjs): the scene and why are in the answer.
    if (verb === 'seed' && result?.refused === 'cannot-advance') process.exitCode = 1;
  } catch (err) {
    if (err?.name === 'NewerSave') {
      console.log(JSON.stringify(newerRefusal(err.version)));
      process.exit(0);
    }
    console.log(JSON.stringify({ ok: false, refused: 'error', error: String(err?.message ?? err) }));
    process.exit(1);
  }
}
