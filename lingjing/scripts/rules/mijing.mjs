// rules/mijing.mjs — 秘境探险: a roguelite map run in the classic shape (Slay the Spire's act, Hades' boons; Hanli
// 2026-10-28, option A 秘境令 · 「每个秘境给个名字? 和故事对应上?」). Part of the rules engine; rules.mjs is its one door.
//
// Everything it knows is worlds/jiuding/mijing.json (the nine 重, their rooms, beasts, boons, 奇遇) and balance.json
// `mijing` (derived from `master.mijing`: the key's drops and the day's cap, the hurt a board costs, the pay). Nothing
// here names a 重, a beast or a room.
//
// THE RUN. At a door (`doors`: the stone door) he spends one 秘境令 (`key`) on a 重 open to him: its `after` scene
// passed (the story has reached that place) and the 重 before it cleared. The run is a map drawn from its own seed
// (mapOf: `layers` rows of rooms with branches, every room reached from the first row and reaching the 大妖); he
// picks a room of the next row (`go`), plays it, and walks on. 气血 is the card fight's own (cards.mjs hpMaxOf) and
// carries room to room: a fight hands it to the door as `wounds` and reads it back from the replay; a board costs it by
// its stars; a 奇遇 or a 灵泉 moves it. Run-only boons (秘境加持) lie on what each game already reads. The 大妖 won
// clears the 重 and pays it all; 气血 gone in a fight, or leaving, ends it with part of the loot by the depth reached.
//
// Rooms: a fight room's beast stands at the door as the place's encounter (world.mjs encounterOf → mijingEncounter),
// fought by the page's own 斗法 room through `duel` (tasks.mjs → mijingDuel: no 灵气, no haunt pay, no day's lock —
// the 令 paid for the run); a board room's task is hosted while he stands in it (look.mjs tasksBrief → mijingHosted,
// mijingRow; tasks.mjs win/done → mijingBoardHere, mijingBoardDone); a pick room is answered on the run's own card.
import { boardCost, dayKey, lockedOf, pick, seedOf, settleStamina, staminaLimited, staminaMax } from '../state.mjs';
import { clone, pay, refuse, spendStamina, staminaRefusal } from './core.mjs';
import { battle, POUCH_MAX, REALMS, shown, shownSide } from '../battle.js';
import { cardCatalog, deckFor, fightPill, fightSetup, hpMaxOf, recordDuelOutcome, spentCharms, winCard } from './cards.mjs';
import { hashOf } from './travel.mjs';
import { stow, fullLine } from './pouch.mjs';
import { creatureOf, foeOf, meetBeast, passed, placeName, placeOf } from './world.mjs';
import { boardPlay, incomeAt, liveRowOf, stoneLevel } from './playpay.mjs';
import { duelBrief } from './look.mjs';
import { beastOpen, kitOf } from './reveal.mjs';
import { hostOf } from './chores.mjs';
import { TIDES } from '../games/tide.js';
import { dealerOf, knobDeal, levelFor, seriesShut, tierFloor } from './series.mjs';
import { zhengTired } from './lingtian.mjs';

const tableOf = content => content.mijing ?? null;
const knobs = content => content.balance?.mijing ?? {};
const tierRow = (content, n) => (tableOf(content)?.tiers ?? []).find(t => t.n === Number(n)) ?? null;
const kindRow = (content, kind) => tableOf(content)?.kinds?.[kind] ?? null;
/* A room's kind by name, for what it holds: a fight room whose foe is a person (creatures.json `person`, or a `gender`)
   takes its kind's `person` name — the 凶兽 room holding 老井 is a 强敌's. */
const isPerson = c => Boolean(c?.person || c?.gender);
const kindName = (content, kind, cid, lang) => pick((isPerson(creatureOf(content, cid)) ? kindRow(content, kind)?.person : null) ?? kindRow(content, kind)?.name, lang);
const boonRow = (content, id) => (tableOf(content)?.boons ?? []).find(b => b.id === id) ?? null;
const runOf = state => state?.mijing?.run ?? null;
const FIGHT = 'mijing:';
export const mijingFightId = room => `${FIGHT}${room}`;
const isFightId = id => String(id ?? '').startsWith(FIGHT);

/* ── Seeded draws ── */
/* A number in [0, 1) for a key: mixed, so neighbouring keys do not walk together. */
export function draw(key) {
  const h = hashOf(key), x = Math.imul(h ^ (h >>> 16), 0x45d9f3b), y = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((y ^ (y >>> 16)) >>> 0) / 4294967296;
}
const u = key => draw(key);
const byWeight = (list, x) => {
  const all = list.reduce((t, i) => t + (i.weight ?? 1), 0);
  let at = x * all;
  return list.find(i => (at -= i.weight ?? 1) < 0) ?? list.at(-1);
};
const between = (range, x) => { const [lo, hi] = Array.isArray(range) ? range : [range, range]; return lo + Math.floor(x * (hi - lo + 1)); };
/* `n` distinct of `list` by a seed (Fisher–Yates on the draws). */
function drawN(list, n, key) {
  const pool = [...list];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(u(`${key}|${i}`) * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n);
}

/* ── The map ── */

/* How many rooms each row holds: `rooms` spread over `layers`, the middle rows first. */
export function rowsOf(layers, rooms) {
  const base = Math.floor(rooms / layers), extra = rooms % layers, rows = Array(layers).fill(base);
  const order = [...rows.keys()].sort((a, b) => Math.abs(a - (layers - 1) / 2) - Math.abs(b - (layers - 1) / 2));
  for (let i = 0; i < extra; i++) rows[order[i]] += 1;
  return rows.map(n => Math.max(1, n));
}

/* A 重's map from a seed: rows of rooms, each with its kind and its name, the ways from each to the next row, and the
   大妖 past the last. Every room reaches the next row and every room of a row past the first is reached from the one
   before (each room links to the nearest of the next row, every room of the next row takes a link from its nearest, and
   a second link now and then is the branch), so every room is on a way from the first row to the 大妖. The kinds, in
   two steps: a room has something to play (`deals.weight`) or is a pick (奇遇 · 灵泉 · 宝箱, by their `weight`) — the
   first row all play, a 灵泉 always in the last row before the 大妖, one 奇遇 past the first; then each play room is
   dealt its game (dealRooms) and takes that game's flavour as its kind. `host` 'phone': no game the phone cannot host. */
export function mapOf(content, tier, seed, { host = 'mac', keep = null } = {}) {
  const kinds = tableOf(content)?.kinds ?? {}, rows = rowsOf(tier.layers, tier.rooms), key = `${seed}|map`;
  const names = tier.rooms_named ?? [];
  const layers = rows.map((n, li) => {
    const named = drawN(names, Math.min(n, names.length), `${key}|${li}|names`);
    return Array.from({ length: n }, (_, i) => ({ id: `${li + 1}${String.fromCharCode(97 + i)}`, row: li, at: n === 1 ? 0.5 : i / (n - 1), name: named[i % Math.max(1, named.length)] ?? null }));
  });
  // The kinds: play, or a pick kind.
  const drawable = [{ k: PLAY, weight: dealsOf(content)?.weight ?? 0 }, ...Object.entries(kinds).filter(([, r]) => r.play === 'pick' && (r.weight ?? 0) > 0).map(([k, r]) => ({ k, weight: r.weight }))];
  for (const [li, row] of layers.entries()) for (const room of row) room.kind = li === 0 ? PLAY : byWeight(drawable, u(`${key}|${room.id}|kind`)).k;
  const last = layers.at(-1);
  if (!last.some(r => r.kind === 'quan')) last[Math.floor(u(`${key}|quan`) * last.length)].kind = 'quan';
  // What every map holds (a 奇遇 past the first row): laid on a room no other need holds.
  const needs = [['qiyu', layers.slice(1).map((_, i) => i + 1)]], held = new Set();
  for (const [kind, at] of needs) {
    if (!kinds[kind] || layers.length < 2) continue;
    const have = at.flatMap(li => layers[li]).find(r => r.kind === kind && !held.has(r));
    if (have) { held.add(have); continue; }
    const spots = at.flatMap(li => layers[li]).filter(r => !held.has(r) && !(r.kind === 'quan' && r.row === layers.length - 1 && layers[r.row].filter(x => x.kind === 'quan').length === 1));
    if (!spots.length) continue;
    const spot = spots[Math.floor(u(`${key}|${kind}`) * spots.length)];
    spot.kind = kind; held.add(spot);
  }
  // The ways.
  const ways = {};
  const nearest = (x, row) => row.reduce((best, r) => (Math.abs(r.at - x) < Math.abs(best.at - x) ? r : best), row[0]);
  for (let li = 0; li < layers.length - 1; li++) {
    const here = layers[li], next = layers[li + 1];
    for (const r of here) {
      const to = new Set([nearest(r.at, next).id]);
      if (next.length > 1 && u(`${key}|${r.id}|branch`) < 0.5) {
        const others = next.filter(n => !to.has(n.id)).sort((a, b) => Math.abs(a.at - r.at) - Math.abs(b.at - r.at));
        if (others[0]) to.add(others[0].id); // the nearest other: a fork
      }
      ways[r.id] = [...to];
    }
    for (const n of next) if (!here.some(r => ways[r.id].includes(n.id))) ways[nearest(n.at, here).id].push(n.id);
    // A row that leads only straight up is no choice: one of its rooms forks (drawn), whenever the next row has two.
    if (next.length > 1 && here.every(r => ways[r.id].length < 2)) {
      const r = here[Math.floor(u(`${key}|${li}|fork`) * here.length)];
      const other = next.filter(n => !ways[r.id].includes(n.id)).sort((a, b) => Math.abs(a.at - r.at) - Math.abs(b.at - r.at))[0];
      if (other) ways[r.id].push(other.id);
    }
  }
  for (const r of last) ways[r.id] = ['boss'];
  dealRooms(content, layers, ways, key, host, keep);
  const boss = { id: 'boss', row: layers.length, at: 0.5, kind: 'boss', name: null };
  return { layers: layers.map(row => row.map(({ id, row: r, at, kind, name, deal }) => ({ id, row: r, at, kind, name, ...(deal ? { deal } : {}) }))), boss, ways };
}
/* ── What a play room plays (mijing.json `deals`; Hanli 2026-11-10: 「秘境里面每一步随机游戏类型吧, 每次都玩不同的游戏」) ── */
const PLAY = 'play';
const dealsOf = content => tableOf(content)?.deals ?? null;
export const dealRow = (content, id) => (dealsOf(content)?.pool ?? []).find(d => d.id === id) ?? null;
/* The deals a run may draw: weighed in, and on the phone only what it hosts (`phone: false` is the Mac's alone). */
export const dealPool = (content, host = 'mac') => (dealsOf(content)?.pool ?? []).filter(d => (d.weight ?? 1) > 0 && !(host === 'phone' && d.phone === false));
/* A deal's cell at a 重: nine cells, 一重 first (a scalar: every 重); a list in a cell is drawn by `key`. */
export function atTier(v, n, key) {
  const cell = Array.isArray(v) ? v[Math.min(v.length, Math.max(1, Number(n) || 1)) - 1] : v;
  return Array.isArray(cell) ? cell[Math.floor(u(key) * cell.length)] ?? null : cell ?? null;
}
/* A deal's `lv` · `level` · `ai` for a room at 重 `n`, drawn by `key` — the one door to a deal's cells (tests/pool-draws.mjs holds it).
   `lv` is the level of its game and lives in a pool (pools.json, the row's `lv_pool`: nine cells of `game.level` ids; a row with none —
   a game with a series, which deals by his realm — has no `lv`); `level` and `ai` are the row's own cells. */
export function dealCell(content, row, field, n, key) {
  if (field !== 'lv') return atTier(row[field], n, key);
  const own = id => id.slice(id.indexOf('.') + 1);
  const cells = (content.pools?.[row.lv_pool] ?? []).map(cell => (Array.isArray(cell) ? cell.map(own) : own(cell)));
  return atTier(cells.length ? cells : null, n, key);
}
/* The play rooms dealt their games, row by row: the pool in a seeded weighted order (Efraimidis–Spirakis), each game
   once; a map with more play rooms than the pool draws it again, never the game of a room that leads into this one. A
   card duel past the first row is a 凶兽's now and then (`elite`). Mutates the rooms. */
function dealRooms(content, layers, ways, key, host, keep) {
  // `keep`: the deals this save may draw (enterRun: a game's series with no level for him sits out, rules/series.mjs).
  const d = dealsOf(content), pool = dealPool(content, host).filter(x => !keep || keep(x));
  const rooms = layers.flat().filter(r => r.kind === PLAY);
  if (!pool.length) { for (const r of rooms) r.kind = 'yao'; return; }
  const orderOf = round => pool.map(x => ({ x, k: u(`${key}|deal|${round}|${x.id}`) ** (1 / (x.weight ?? 1)) })).sort((a, b) => b.k - a.k || a.x.id.localeCompare(b.x.id)).map(e => e.x);
  let round = 0, order = orderOf(0), used = new Set();
  for (const room of rooms) {
    const before = new Set(layers.flat().filter(r => (ways[r.id] ?? []).includes(room.id)).map(r => r.deal).filter(Boolean));
    let next = order.find(x => !used.has(x.id) && !before.has(x.id));
    if (!next) { round += 1; order = orderOf(round); used = new Set(); next = order.find(x => !before.has(x.id)) ?? order[0]; }
    used.add(next.id);
    room.deal = next.id;
    room.kind = next.room === 'yao' && room.row > 0 && u(`${key}|${room.id}|elite`) < (d?.elite ?? 0) ? 'xiong' : next.room;
  }
}
const roomOf = (map, id) => (id === 'boss' ? map.boss : map.layers.flat().find(r => r.id === id) ?? null);
/* The rooms he may walk to next: the first row before any, else the ways from where he stands. */
export const nextRooms = run => (!run.at ? run.map.layers[0].map(r => r.id) : run.map.ways[run.at] ?? []);
/* Every way from the first row reaches the 大妖 (the map's own check; tests/mijing.test.mjs). */
export function mapReaches(map) {
  const seen = new Set(map.layers[0].map(r => r.id)), queue = [...seen];
  while (queue.length) for (const n of map.ways[queue.shift()] ?? []) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  return { boss: seen.has('boss'), all: map.layers.flat().every(r => seen.has(r.id)) };
}

/* ── Which 重 he may enter ── */

/* A 重 open to him: its place reached in the story (`after` passed) and the 重 before it cleared. */
export function tierOpen(content, state, n) {
  const t = tierRow(content, n);
  if (!t) return false;
  if (t.after && !passed(content, state, t.after)) return false;
  return t.n === 1 || (state.mijing?.cleared ?? []).includes(t.n - 1);
}
/* Why not, in the world's words: the story has not got there, or the 重 before is not yet cleared. */
const shutWhy = (content, state, t) => (t.after && !passed(content, state, t.after) ? 'story' : !tierOpen(content, state, t.n) ? 'before' : null);
const atDoor = (content, state) => (tableOf(content)?.doors ?? []).includes(state.place);
/* The 秘境令 asked at the door (balance.json `mijing.key_on`, master.mijing.key.on): off (design.md § 耗材, 2026-11-12:
   「秘境令去掉可以」), none is asked or dropped, and one still in a bag is ignored — counted as none. */
export const keyOn = content => knobs(content).key_on !== false;
const keysHeld = (content, state) => (keyOn(content) ? state.bag?.[tableOf(content)?.key] ?? 0 : 0);
/* The 体力 a run costs once at the door (`mijing.door`; 0: the rooms cost their own minutes inside, as before). */
export const doorFee = content => Math.max(0, Number(knobs(content).door) || 0);
/* Runs begun today (`mijing.day`, kept with the key off): `cap_day` of them a day, as the keys' drops rationed them. */
const runsToday = (state, now) => (state.mijing?.day?.day === dayKey(now) ? state.mijing.day.n ?? 0 : 0);
export const runsLeft = (content, state, now) => Math.max(0, (knobs(content).cap_day ?? 1) - runsToday(state, now));
/* May he go in today: with the key, a 秘境令 held; without it, a run left of the day's. */
const mayEnter = (content, state, now) => (keyOn(content) ? keysHeld(content, state) > 0 : runsLeft(content, state, now) > 0);
/* The doors whose road stands open now (world.mjs leaveOf): a run on, or a 重 open to him and a run he may begin (a 秘境令
   in the bag, or with the key off one of the day's runs left). */
export const mijingDoors = (content, state, now = new Date()) => (tableOf(content) && (runOf(state) || (mayEnter(content, state, now) && tierOpen(content, state, 1))) ? tableOf(content).doors ?? [] : []);
/* A run paid at the door (`door`, stamped when it began): its rooms cost no 体力. A run begun before the door fee keeps
   paying its rooms. */
const paidAtDoor = run => (run?.door ?? 0) > 0;

/* ── 秘境令: the key, dropped by a win in a cooldown event ── */

/* A win in `source` (balance.json `mijing.drops`: 兽潮 `shouchao`, 比武切磋 `qiecuo`, 妖兽出没 `yaoshou`) may drop a
   秘境令: its chance, under the day's cap (`cap_day`), once the first 重 is open to him. Seeded by the day, the save and
   the tries, so the same win replayed drops the same. Written on `s`; returns what was stowed, or null. */
export function keyDrop(content, s, ctx, source) {
  const k = knobs(content), chance = k.drops?.[source], key = tableOf(content)?.key;
  if (!keyOn(content) || !chance || !key || !tierOpen(content, s, 1)) return null;
  const day = dayKey(ctx.now), n = s.mijing?.drops?.day === day ? s.mijing.drops.n : 0;
  if (n >= (k.cap_day ?? 1)) return null;
  // Drawn by the moment of the win (the same win replayed draws the same), and nothing written on a miss: a save that
  // drew nothing is the save it was.
  if (u(`${ctx.now.toISOString()}|${seedOf(s)}|${source}|${n}|key`) >= chance) return null;
  s.mijing = { ...s.mijing, drops: { day, n: n + 1 } };
  return stow(content, s, key, 1, 'mijing');
}

/* ── The run's numbers ── */

const boonsOf = (content, run) => (run?.boons ?? []).map(id => boonRow(content, id)).filter(Boolean);
const sum = (list, f) => list.reduce((t, x) => t + (f(x) ?? 0), 0);
/* The run's 气血 cap: the fight's own (battle.js sideOf, to the point), a share more by its boons (固本: `hpScale`). */
// His 气血 at full (cards.mjs hpMaxOf: P of his level, batch 3) — the run's, as the page shows it.
const hpCap = (content, state, boons) => Math.max(1, Math.round(hpMaxOf(state, content) * (1 + sum(boons, b => b.hp_max))));
const hurtOf = (content, run, stars) => {
  const k = knobs(content), share = (k.hurt?.[String(stars)] ?? k.hurt?.['1'] ?? 0.2) * boonsOf(content, run).reduce((m, b) => m * (b.hurt ?? 1), 1);
  return Math.round(run.hp_max * share);
};

/* ── Rooms: what each holds, drawn as he walks in ── */

/* The beast a fight room deals: the 重's `beasts` (妖兽), `xiong` (凶兽, its harder deck), `boss` (大妖), on the mode's
   share grown by the 重's depth (balance.json `mijing.foe_step` a 重 past the first). */
function foeFor(content, run, tier, room) {
  const list = room.kind === 'boss' ? [tier.boss] : room.kind === 'xiong' ? tier.xiong : tier.beasts;
  const pickd = byWeight(list, u(`${run.seed}|${room.id}|foe`));
  const c = creatureOf(content, pickd.creature);
  const deep = 1 + (knobs(content).foe_step ?? 0) * (tier.n - 1) + (room.kind === 'boss' ? knobs(content).boss_more ?? 0 : 0);
  const hp = Math.round((pickd.hp ?? c?.hp ?? 1) * deep * 100) / 100;
  return { creature: pickd.creature, hp, ...(pickd.deck ? { deck: pickd.deck } : {}), grow: pickd.grow ?? {} };
}
/* A board room's board: the task of the deal the map gave the room, at the 重's level (`lv` · `level` · `ai`, the deal's
   cell for this 重). A room of a map drawn before the deals (no `deal`: a run begun before 2026-11-10) takes a deal of its
   kind's flavour. A 塔防 kit's board is a level of its own, made by the kit's tide maker (games/<kit>/tide.js — as the
   story's 主力 boards and 兽潮's nights are) from the run's seed and the room, its tier the 重's depth, of the beasts he
   has met; the deal is kept on the room (a maker proves its layout by playing it, so Look never makes it again). The
   deal's `lv` stays the fallback when the maker has nothing to make. */
function boardFor(content, state, run, tier, room) {
  const flavour = dealPool(content).filter(d => d.task && d.room === room.kind);
  const row = (room.deal ? dealRow(content, room.deal) : null) ?? (flavour.length ? flavour[Math.floor(u(`${run.seed}|${room.id}|board`) * flavour.length)] : null);
  if (!row?.task || !content.tasks.tasks.some(t => t.id === row.task)) return null;
  const b = { task: row.task };
  for (const f of ['lv', 'level', 'ai']) { const v = dealCell(content, row, f, tier.n, `${run.seed}|${room.id}|${f}`); if (v != null) b[f] = v; }
  // A kit whose series deals the room (撒豆's two, rules/series.mjs dealerOf 'mijing'): the series' level is what is played and
  // recorded (withSeries · seriesWon), so no night is made — one dealer, never a made night under a series' `lv`.
  const made = dealerOf(content, content.tasks.tasks.find(t => t.id === b.task)) === 'mijing' ? null : madeBoard(content, state, run, tier, room, b.task);
  return made ? { ...b, lv: made.deal.lv ?? b.lv, made: made.deal, sig: made.sig } : b;
}
/* The tide maker's level for a 塔防 room (null: not a 塔防 kit, or nothing fits). `tier` 0 at the first 重, 1 at the last. */
function madeBoard(content, state, run, tier, room, taskId) {
  const game = content.tasks.tasks.find(x => x.id === taskId)?.game, maker = TIDES[game];
  if (!maker) return null;
  const table = kitOf(content, game) ?? (content.games?.games ?? []).find(g => g.id === game && Array.isArray(g.levels)) ?? null;
  if (!table) return null;
  const last = Math.max(1, ...(tableOf(content)?.tiers ?? []).map(t => t.n)) - 1;
  const depth = last ? Math.round(Math.min(1, (tier.n - 1) / last) * 1000) / 1000 : 0;
  return maker.night(table, { seed: `${run.seed}|${room.id}|td`, tier: depth, boss: false, open: kind => beastOpen(content, state, kind), fair: fairAt(content, depth) }) ?? null;
}
/* The share of plays a first-time human wins a 塔防 room's level at `depth` (0 the first 重, 1 the last): mijing.json
   `deals.guan_fair`, `first` falling evenly to `last` (Hanli 2026-12-06: 「九重新手赢六成」). The one place it is decided;
   the kit's maker turns its night to it (games/tide-fair.js). */
export function fairAt(content, depth) {
  const f = dealsOf(content)?.guan_fair;
  if (!f) return null;
  return Math.round((f.first + (f.last - f.first) * depth) * 1000) / 1000;
}
/* A 奇遇 room's situation: one of the 重's `qiyu` not yet met this run. */
function qiyuFor(content, run, tier, room) {
  const met = new Set(run.met ?? []), list = (tier.qiyu ?? []).filter(id => tableOf(content)?.qiyu?.[id] && !met.has(id));
  const from = list.length ? list : (tier.qiyu ?? []).filter(id => tableOf(content)?.qiyu?.[id]);
  return from.length ? from[Math.floor(u(`${run.seed}|${room.id}|qiyu`) * from.length)] : null;
}
/* Three boons he does not hold, for a reward (the Spire's pick of three). */
function boonOffer(content, run, key) {
  const held = new Set(run.boons ?? []);
  return drawN((tableOf(content)?.boons ?? []).filter(b => !held.has(b.id)).map(b => b.id), knobs(content).offer ?? 3, `${run.seed}|${key}|boons`);
}
/* The 功法 a 灵泉 may temper: up to `quan.offer` of the spells in his ten, not yet tempered this run. */
function temperable(content, state, run) {
  const catalog = cardCatalog(content), deck = deckFor(content, state) ?? [];
  const spells = [...new Set(deck)].filter(id => catalog[id]?.kind === 'spell' && (catalog[id]?.cost ?? 0) > 0 && !(run.stars ?? {})[id]);
  return drawN(spells, tableOf(content)?.quan?.offer ?? 3, `${run.seed}|${run.at}|temper`);
}

/* ── Loot: the 重's drop table (rewards.json drop_tables), rolled into the run's pack ── */
function rollLoot(content, run, tier, key, { elite = false, times = 1 } = {}) {
  const table = content.rewards?.drop_tables?.[tier.drops], got = [];
  for (let t = 0; t < times; t++) (table?.rolls ?? []).forEach((roll, k) => {
    const at = `${run.seed}|${key}|${t}|${k}`, chance = elite ? roll.elite_chance ?? roll.chance : roll.chance;
    if (u(at) >= chance) return;
    if (roll.gear) {
      const weights = elite ? table.elite_rarity ?? table.rarity : table.rarity;
      const rarity = byWeight(Object.entries(weights ?? {}).map(([id, weight]) => ({ id, weight })), u(`${at}|rarity`))?.id;
      const arms = (table.gear ?? []).filter(id => content.items.items.find(i => i.id === id)?.rarity === rarity);
      if (arms.length) got.push({ id: arms[Math.floor(u(`${at}|arm`) * arms.length)], n: 1 });
      return;
    }
    const it = byWeight(roll.items ?? [], u(`${at}|item`));
    if (it) got.push({ id: it.item, n: between(it.n, u(`${at}|n`)) });
  });
  for (const g of got) run.loot.items[g.id] = (run.loot.items[g.id] ?? 0) + g.n;
  return got;
}
const addWealth = (run, n) => { run.loot.wealth += n > 0 ? Math.max(1, Math.round(n)) : 0; return n; };

/* ── In ── */

function enterRun(state, content, ctx, args) {
  if (runOf(state)) return refuse('in-a-run', null);
  if (state.fight) return refuse('in-a-fight', null, { game: state.fight.game });
  if (!atDoor(content, state)) return refuse('not-here', null);
  const n = Number(args.tier ?? 1), t = tierRow(content, n);
  if (!t) return refuse('no-such-tier', null);
  if (!tierOpen(content, state, n)) return refuse('not-open', null, { why: shutWhy(content, state, t) });
  const key = tableOf(content).key;
  if (keyOn(content) && keysHeld(content, state) < 1) return refuse('no-key', pick({ zh: '没有秘境令，石门不开。', en: 'Without a realm token the stone door will not open.' }, state.lang));
  if (!keyOn(content) && runsLeft(content, state, ctx.now) < 1) return refuse('no-runs-left', pick({ zh: '今日的秘境已探够了，明日再来。', en: 'Enough of the realm for today. Come back tomorrow.' }, state.lang), { cap_day: knobs(content).cap_day ?? 1 });
  const s = clone(state);
  // Paid once at the door (design.md § 耗材: 「进门一次付清」): all of it or none — never the last point's grace, so he is
  // never stranded in a run; refused with the pool's own words.
  const fee = doorFee(content), paid = fee > 0 ? payDoor(content, s, ctx, fee) : null;
  if (paid?.refused) return paid.refused;
  if (keyOn(content)) {
    s.bag[key] -= 1;
    if (!s.bag[key]) delete s.bag[key];
  }
  const runs = (s.mijing?.runs ?? 0) + 1, seed = `${seedOf(s)}|mijing|${n}|${runs}|${args.seed ?? ''}`;
  const hp = hpCap(content, s, []);
  // The map is drawn for the device the run begins on (rules/chores.mjs hostOf: the phone's bundle says 'phone'): a run
  // begun on the phone deals no game it cannot host. One resumed on the other device keeps its map (撤 is the way past).
  const keep = d => !d.task || !seriesShut(content, state, content.tasks.tasks.find(x => x.id === d.task), { now: ctx.now, floor: tierFloor(content, t) });
  s.mijing = { ...s.mijing, runs, run: { tier: n, seed, map: mapOf(content, t, seed, { host: hostOf(), keep }), at: null, done: [], hp, hp_max: hp, boons: [], stars: {}, loot: { items: {}, wealth: 0 }, inc: incomeAt(content, stoneLevel(content, s)), minutes: 0, met: [], room: null, started: ctx.now.toISOString(), ...(paid?.door ? { door: paid.door } : {}) } };
  if (!keyOn(content)) s.mijing.day = { day: dayKey(ctx.now), n: runsToday(state, ctx.now) + 1 };
  delete s.mijing.last;
  return { state: s, result: { ok: true, entered: n, name: pick(t.name, s.lang), say: pick(t.say, s.lang) } };
}

/* The door's fee, on `s`: the whole of it from the pool, or the pool's own refusal (core.mjs staminaRefusal). With 体力 off
   (staminaLimited) nothing is taken and the run is not marked paid. */
function payDoor(content, s, ctx, fee) {
  settleStamina(content, s, ctx.now);
  if (!staminaLimited(content)) return null;
  if (!((s.stamina ?? 0) >= fee)) return { refused: staminaRefusal(content, s, ctx, fee, staminaMax(content, s)) };
  s.stamina -= fee;
  if (s.stamina === 0) s.resting = true;
  return { door: fee };
}

/* Into a room of the next row: what it holds is drawn now. */
function goRoom(state, content, ctx, args) {
  const run = runOf(state);
  if (!run) return refuse('not-in-a-run', null);
  if (state.fight) return refuse('in-a-fight', null, { game: state.fight.game });
  if (run.room && run.room.phase !== 'done') return refuse('room-open', null, { room: run.room.id });
  const id = String(args.room ?? '');
  if (!nextRooms(run).includes(id)) return refuse('not-next', null, { next: nextRooms(run) });
  const s = clone(state), r = s.mijing.run, t = tierRow(content, r.tier), room = roomOf(r.map, id);
  r.at = id;
  const play = kindRow(content, room.kind)?.play;
  const here = { id, kind: room.kind, phase: play === 'fight' ? 'fight' : play === 'board' ? 'board' : 'pick' };
  if (play === 'fight') here.foe = foeFor(content, r, t, room);
  if (room.kind === 'boss') here.entry_hp = r.hp;
  if (play === 'board') { here.board = withSeries(content, s, r, t, room, boardFor(content, s, r, t, room)); if (!here.board) here.phase = 'done'; }
  // A board of a beast's flavour (`beast`: 守关's wave) names who is met: the 重's 妖兽, drawn as a fight room's is.
  if (play === 'board' && kindRow(content, room.kind)?.beast && t.beasts?.length) here.beast = byWeight(t.beasts, u(`${r.seed}|${id}|foe`)).creature;
  if (room.kind === 'qiyu') { here.qiyu = qiyuFor(content, r, t, room); if (here.qiyu) r.met = [...(r.met ?? []), here.qiyu]; else here.phase = 'done'; }
  if (room.kind === 'quan') here.temper = temperable(content, s, r);
  if (room.kind === 'bao') {
    // A chest: its loot now, and a boon of three to pick (or none).
    here.got = rollLoot(content, r, t, `${id}|chest`, { elite: true, times: knobs(content).chest_rolls ?? 2 });
    here.wealth = addWealth(r, between(knobs(content).wealth?.chest ?? [6, 10], u(`${r.seed}|${id}|chest|wealth`)) * wealthScale(content, t, r));
    here.offer = boonOffer(content, r, id);
    here.phase = 'reward';
    roomCleared(content, r, room.kind);
  }
  r.room = here;
  return { state: s, result: { ok: true, room: id, kind: room.kind } };
}
// 灵石 in minutes of income (balance.json mijing.wealth, batch 2): × the run's I (`inc`: where he stood when he went in,
// rules/playpay.mjs incomeAt) — a run started before 2026-11-10 carries none and reads 练气一层's.
const wealthScale = (content, t, run) => (1 + (knobs(content).wealth?.step ?? 0) * (t.n - 1)) * (run?.inc ?? incomeAt(content, 1)) * (content.balance?.economy?.earn ?? 1);
/* A room behind him: counted (its minutes toward the run's 修为, the depth he reached). */
function roomCleared(content, run, kind) {
  if (run.done.includes(run.at)) return;
  run.done.push(run.at);
  run.minutes += kindRow(content, kind)?.minutes ?? 0;
}

/* A 奇遇's way, a 灵泉's rest or temper: the rules decide from the data. */
function choose(state, content, ctx, args) {
  const run = runOf(state), room = run?.room;
  if (!room || room.phase !== 'pick') return refuse('nothing-to-choose', null);
  const s = clone(state), r = s.mijing.run, here = r.room, t = tierRow(content, r.tier);
  if (here.kind === 'quan') {
    const way = String(args.way ?? 'heal');
    if (way === 'card') {
      const card = String(args.card ?? '');
      if (!(here.temper ?? []).includes(card)) return refuse('not-offered', null, { cards: here.temper ?? [] });
      r.stars = { ...r.stars, [card]: (r.stars?.[card] ?? 0) + 1 };
      here.outcome = { way: 'card', card };
    } else {
      const heal = Math.round(r.hp_max * (tableOf(content)?.quan?.heal ?? 0.3)), was = r.hp;
      r.hp = Math.min(r.hp_max, r.hp + heal);
      here.outcome = { way: 'heal', hp: r.hp - was };
    }
    here.phase = 'done';
    roomCleared(content, r, here.kind);
    return { state: s, result: { ok: true, room: here.id, ...here.outcome, hp: r.hp, hp_max: r.hp_max } };
  }
  if (here.kind !== 'qiyu') return refuse('nothing-to-choose', null);
  const q = tableOf(content).qiyu[here.qiyu], i = Number(args.way), way = q?.ways?.[i];
  if (!way) return refuse('no-such-way', null, { ways: (q?.ways ?? []).length });
  const won = way.chance == null || u(`${r.seed}|${here.id}|way|${i}`) < way.chance;
  const side = won ? way.win : way.miss ?? {};
  const fx = applySide(content, r, t, here, side);
  here.outcome = { way: i, won, line: pick(side.line, s.lang) ?? null, ...fx };
  here.phase = fx.offer ? 'reward' : 'done';
  if (fx.offer) here.offer = fx.offer;
  roomCleared(content, r, here.kind);
  // 气血 gone on a way taken: the run is over (a 奇遇 may hurt).
  if (r.hp <= 0) return endRun(s, content, ctx, 'dead', { room: here.id, ...here.outcome });
  return { state: s, result: { ok: true, room: here.id, ...here.outcome, hp: r.hp, hp_max: r.hp_max } };
}
/* What one side of a 奇遇's way does to the run: 气血 by a share, loot rolls, 灵石, a thing, a boon to pick. */
function applySide(content, run, tier, room, side) {
  const out = {};
  if (side.hp) { const was = run.hp; run.hp = Math.max(0, Math.min(run.hp_max, run.hp + Math.round(run.hp_max * side.hp))); out.hp = run.hp - was; }
  if (side.loot) out.got = rollLoot(content, run, tier, `${room.id}|qiyu`, { times: side.loot });
  if (side.ls) out.wealth = addWealth(run, side.ls * wealthScale(content, tier, run));
  if (side.item) { run.loot.items[side.item.id] = (run.loot.items[side.item.id] ?? 0) + (side.item.n ?? 1); out.got = [...(out.got ?? []), { id: side.item.id, n: side.item.n ?? 1 }]; }
  if (side.boon) out.offer = side.boon === 'any' ? boonOffer(content, run, room.id) : [side.boon];
  return out;
}

/* A reward's boon picked (or none: `skip`). */
function takeBoon(state, content, ctx, args) {
  const room = runOf(state)?.room;
  if (!room || room.phase !== 'reward') return refuse('nothing-to-pick', null);
  const s = clone(state), r = s.mijing.run, here = r.room;
  const id = args.skip ? null : String(args.id ?? '');
  if (id && !(here.offer ?? []).includes(id)) return refuse('not-offered', null, { offer: here.offer });
  if (id) {
    r.boons = [...r.boons, id];
    // 固本: the cap grows, and the 气血 with it.
    const cap = hpCap(content, s, boonsOf(content, r));
    r.hp += cap - r.hp_max; r.hp_max = cap;
  }
  here.picked = id;
  here.phase = 'done';
  return { state: s, result: { ok: true, boon: id, boons: r.boons } };
}

/* A board room left unplayed (撤): it costs its share of 气血 (`yield`), and he walks on — never stuck behind a board. */
function yieldRoom(state, content, ctx) {
  const room = runOf(state)?.room;
  if (!room || room.phase !== 'board') return refuse('nothing-to-yield', null);
  const s = clone(state), r = s.mijing.run;
  const hurt = Math.round(r.hp_max * (knobs(content).yield ?? 0.25));
  r.hp = Math.max(0, r.hp - hurt);
  r.room.phase = 'done'; r.room.yielded = true; r.last_board = r.room.board?.task ?? null;
  if (r.done.includes(r.at) === false) r.done.push(r.at);
  if (r.hp <= 0) return endRun(s, content, ctx, 'dead', { room: r.room.id, hp: -hurt });
  return { state: s, result: { ok: true, yielded: r.room.id, hp: -hurt } };
}

/* ── Out: the payout ── */

/* The run over — cleared (the 大妖 won), dead (气血 gone) or left: what it found lands, all of it on a clear, a share by
   the depth reached otherwise (`keep` at least); its minutes of play paid as 修为 at the games' rate (balance.json
   `mijing.pay`), and a clear's own pay — 灵石, pills, an arm, the 大妖's card. The 重 cleared opens the next. */
export function endRun(s, content, ctx, how, extra = {}) {
  const r = s.mijing.run, t = tierRow(content, r.tier), k = knobs(content);
  const reached = r.done.length, of = r.map.layers.length + 1;
  const keep = how === 'clear' ? 1 : Math.max(k.keep_min ?? 0.25, reached / of);
  const items = Object.entries(r.loot.items).map(([id, n]) => ({ id, n: how === 'clear' ? n : Math.floor(n * keep) })).filter(i => i.n > 0);
  let wealth = Math.round(r.loot.wealth * keep);
  if (how === 'clear') {
    const clearWealth = (k.wealth?.clear ?? 0) * wealthScale(content, t, r);
    wealth += clearWealth > 0 ? Math.max(1, Math.round(clearWealth)) : 0;
    for (const p of k.clear?.items ?? []) if ((p.from ?? 1) <= t.n && (p.to ?? 99) >= t.n) items.push({ id: p.item, n: between(p.n, u(`${r.seed}|clear|${p.item}`)) });
    const arm = rollLoot(content, r, t, 'clear', { elite: true, times: 1 }).find(g => content.items.items.find(i => i.id === g.id)?.rarity);
    if (arm && !items.some(i => i.id === arm.id)) items.push(arm);
  }
  const share = (how === 'clear' ? 1 : k.pay?.short ?? 0.5) * (k.pay?.rate ?? 1);
  const progress = Math.round((boardPlay(content, s, r.minutes) ?? 0) * share);
  const shut = lockedOf(content, s);
  const paid = pay(content, s, ctx, { table: 'play', progress, wealth: shut.includes('wealth') ? 0 : wealth });
  const stowed = items.map(i => stow(content, s, i.id, i.n, 'mijing'));
  // A card on a clear: the 大妖's own gift, else the first a beast of this 重 gives that he does not yet hold (cards.json
  // `from: {kind: 'beast'}` — never a card at random; none when he holds them all).
  const card = how === 'clear' ? [t.boss, ...(t.xiong ?? []), ...(t.beasts ?? [])].map(b => creatureOf(content, b.creature)).filter(Boolean)
    .reduce((got, c) => got ?? winCard(content, s, c, ctx.now), null) : null;
  // The save keeps ids only: the 重, the items and the card are named as Look is drawn, in the language then (lastLook) —
  // a name cached here stayed in the language of the win (Hanli 11-02: the spoils card in English under 中).
  const kept = stowed.map((g, i) => ({ id: items[i].id, n: items[i].n, ...(g.offered ? { offered: true } : {}) }));
  const last = { tier: t.n, how, reached, of, minutes: r.minutes, paid: { progress: paid.progress, wealth: paid.wealth }, items: kept, ...(card ? { card: { id: card.id, card: true } } : {}), at: ctx.now.toISOString() };
  const cleared = how === 'clear' ? [...new Set([...(s.mijing.cleared ?? []), t.n])].sort((a, b) => a - b) : s.mijing.cleared ?? [];
  s.mijing = { ...s.mijing, cleared, last };
  delete s.mijing.run;
  const full = fullLine(s, stowed);
  return { state: s, result: { ok: true, ended: how, ...extra, last: lastLook(content, last, s.lang), ...(full ? { pouch_full: full } : {}) } };
}
function leaveRun(state, content, ctx) {
  if (!runOf(state)) return refuse('not-in-a-run', null);
  if (state.fight) return refuse('in-a-fight', null, { game: state.fight.game });
  return endRun(clone(state), content, ctx, 'left');
}

/* The verb: `mijing --action=info|enter|go|choose|boon|yield|leave|close`. The page's own (never one of Ling's tools). */
export function mijing(state, content, ctx, args = {}) {
  if (!tableOf(content)) return refuse('no-mijing', null);
  const action = String(args.action ?? 'info');
  if (action === 'info') return { state: null, result: { ok: true, mijing: mijingBrief(content, state, ctx.now) } };
  if (action === 'enter') return enterRun(state, content, ctx, args);
  if (action === 'go') return goRoom(state, content, ctx, args);
  if (action === 'choose') return choose(state, content, ctx, args);
  if (action === 'boon') return takeBoon(state, content, ctx, args);
  if (action === 'yield') return yieldRoom(state, content, ctx);
  if (action === 'leave') return leaveRun(state, content, ctx);
  if (action === 'close') {
    if (!state.mijing?.last) return { state: null, result: { ok: true } };
    const s = clone(state); delete s.mijing.last;
    return { state: s, result: { ok: true, closed: true } };
  }
  return refuse('unknown-action', null, { actions: ['info', 'enter', 'go', 'choose', 'boon', 'yield', 'leave', 'close'] });
}

/* While a run is on, the world outside waits (as a sealed instance holds it): no walking off, no story, no other instance. */
const HOLDS = new Set(['move', 'go', 'travel', 'enter', 'leave', 'seclude', 'meet', 'tame', 'build', 'load', 'make', 'resolve', 'trade']);
export function mijingHold(state, verb) {
  if (!runOf(state) || !HOLDS.has(verb)) return null;
  return refuse('in-mijing', pick({ zh: '人在秘境里，外头的事出去再说。', en: 'You are inside the realm. What waits outside waits.' }, state.lang));
}

/* ── The fight rooms: the page's 斗法 room, the run's door ── */

/* The game a fight room is fought as: the room's beast, weighed by the run (world.mjs foeOf reads `foe`). */
function gameOf(run, content) {
  const room = run?.room;
  if (!room?.foe) return null;
  // A 重 is a place: its beasts meet him at his level held in its band (mijing.json `levels`, batch 3).
  const band = tierRow(content, run.tier)?.levels ?? null;
  return { id: mijingFightId(room.id), kind: 'duel', creature: room.foe.creature, deal: `${run.seed}|${room.id}`, foe: { hp: room.foe.hp, ...(room.foe.deck ? { deck: room.foe.deck } : {}), grow: room.foe.grow ?? {} }, ...(band ? { levels: band } : {}), mijing: true };
}
/* The fight's setup: the door's own (cards.mjs fightSetup), his 气血 the run's (`wounds`, `hpScale` for 固本), the
   boons on what a fight reads, the 灵泉's ★ on its 功法. */
export function mijingSetup(content, state, game, now) {
  if (state.fight?.game === game.id && state.fight.setup) return state.fight.setup;
  const run = runOf(state), base = fightSetup(content, state, foeOf(content, game), now, game.id, game.deal);
  const boons = boonsOf(content, run), f = b => b.fight ?? {};
  const scale = 1 + sum(boons, b => b.hp_max);
  const you = { ...base.you };
  you.extra = [...(you.extra ?? []), ...boons.flatMap(b => f(b).extra ?? [])];
  if (sum(boons, b => f(b).power)) you.power = (you.power ?? 0) + sum(boons, b => f(b).power);
  if (sum(boons, b => f(b).armor)) you.armor = (you.armor ?? 0) + sum(boons, b => f(b).armor);
  if (boons.some(b => f(b).insight)) you.insight = Math.max(you.insight ?? 0, ...boons.map(b => f(b).insight ?? 0));
  if (Object.keys(run.stars ?? {}).length) { you.stars = { ...(you.stars ?? {}) }; for (const [id, n] of Object.entries(run.stars)) you.stars[id] = (you.stars[id] ?? 0) + n; }
  if (scale !== 1) you.hpScale = scale;
  // The fight's own cap (battle.js sideOf), less the share the run has lost — by share, in the fight's units (battle.js § unitOf;
  // a run kept from before batch 3 holds its 气血 on the old numbers: its share carries over).
  const full = Math.max(1, Math.round((base.anchor ?? hpCap(content, state, [])) * scale)), wounds = full - Math.round((full * run.hp) / Math.max(1, run.hp_max));
  if (wounds > 0) you.wounds = wounds;
  return { ...base, you };
}
/* The beast up in the room he stands in, as the place's encounter (world.mjs encounterOf): undefined outside a run
   (the place's own reading goes on), null when the room holds no fight to open. */
export function mijingEncounter(content, state, now) {
  const run = runOf(state);
  if (!run) return undefined;
  if (run.room?.phase !== 'fight' || !(tableOf(content)?.doors ?? []).includes(state.place)) return null;
  const game = gameOf(run, content), creature = creatureOf(content, game.creature);
  if (!creature) return null;
  // Kept open (its door's own `resuming`: the run's fight is the save's): the card says 回到这一战 (look.mjs duelBrief `kept`),
  // and offers no 丹囊 pick — the door ignores `pills` when resuming.
  const kept = state.fight?.game === game.id;
  const { pouch, ...brief } = duelBrief(content, state, game, now);
  return {
    creature: { id: creature.id, name: pick(creature.name, state.lang) }, game,
    mijing: { kind: run.room.kind, name: kindName(content, run.room.kind, game.creature, state.lang) },
    ...(run.room.kind === 'xiong' ? { elite: true } : {}),
    duel: { ...brief, setup: mijingSetup(content, state, game, now), today: null, stake: pick(tierRow(content, run.tier)?.name, state.lang), ...(kept ? { kept: { moves: state.fight.picks?.length ?? 0 } } : { ...(pouch ? { pouch } : {}) }) },
    won: false, withdrawn: false, tamed: false, beaten: false, likes: null,
  };
}

/* `duel` on a run's fight (tasks.mjs duel hands it here): the door, and the settle the rules replay. A card fight's 体力 at
   the door (the coordinator for Hanli, 2026-11-04: a run costs its rooms' minutes — the 令 stays its gate), no haunt pay,
   no day's lock: the run pays at its end. */
export function mijingDuel(state, content, ctx, args) {
  const id = String(args.id ?? ''), run = runOf(state), game = gameOf(run, content);
  if (!run || !game || game.id !== id || run.room.phase !== 'fight') return refuse('not-here', null);
  const creature = creatureOf(content, game.creature);
  // 落子记下 (as tasks.mjs duel `mark`): the moves so far kept with the open fight; nothing is settled here.
  if (args.action === 'mark') {
    if (state.fight?.game !== id) return refuse('not-started', null, { game: id });
    const s = clone(state);
    s.fight = { ...s.fight, picks: String(args.picks ?? '').split(',').map(t => t.trim()).filter(Boolean).slice(0, 400) };
    return { state: s, result: { ok: true, marked: s.fight.picks.length } };
  }
  if (!args.picks) {
    if (state.fight && state.fight.game !== id) return refuse('in-a-fight', null, { game: state.fight.game });
    const s = clone(state), resuming = s.fight?.game === id;
    if (!resuming && !paidAtDoor(run)) {
      const empty = spendStamina(content, s, ctx, 'duel');
      if (empty) return empty;
    }
    if (args.pills != null && !resuming) s.pill_pick = String(args.pills).split(',').map(x => x.trim()).filter(p => fightPill(content, p)).slice(0, POUCH_MAX);
    if (!resuming) s.fight = { game: id, creature: creature.id, at: ctx.now.toISOString(), mijing: true, setup: mijingSetup(content, s, game, ctx.now) };
    return { state: s, result: { ok: true, started: id, ...(resuming ? { resumed: true } : {}), duel: { ...duelBrief(content, s, game, ctx.now, { door: true }), today: null, stake: pick(tierRow(content, run.tier)?.name, s.lang) } } };
  }
  if (state.fight?.game !== id) return refuse('not-started', null, { game: id });
  const s = clone(state), setup = s.fight.setup;
  const played = battle(String(args.picks).split(',').map(x => x.trim()).filter(Boolean), setup, cardCatalog(content));
  if (played.refused) return refuse(played.refused.why, null, { action: played.refused.action });
  if (played.outcome === 'open') return refuse('unfinished', null, { turn: played.turn });
  delete s.fight;
  const won = played.outcome === 'won';
  recordDuelOutcome(s, creature.id, played.outcome, args.lesson);
  if (played.outcome === 'lost') zhengTired(content, s, ctx.now, setup); // the 狰 sits out a day (rules/lingtian.mjs; tasks.mjs the other place)
  const firsts = creature.person ? {} : meetBeast(s, creature.id, won, ctx.now);
  // What the fight spent of his own: the pills taken and the 符 spent (rules/cards.mjs spentCharms), win or lose.
  const used = [...played.log.filter(e => e.act === 'pill' && e.who === 'you').map(e => e.id), ...spentCharms(content, setup, played)];
  for (const p of used) { s.bag[p] = Math.max(0, (s.bag[p] ?? 0) - 1); if (!s.bag[p]) delete s.bag[p]; }
  const playedIds = new Set(played.log.filter(e => e.act === 'played' && e.who === 'you').map(e => e.id));
  if (s.cards_new) { const left = s.cards_new.filter(c => !playedIds.has(c)); if (left.length) s.cards_new = left; else delete s.cards_new; }
  const r = s.mijing.run, here = r.room, t = tierRow(content, r.tier);
  // Back from the fight's units onto the run's: as the room showed it (battle.js shown; 0 stays 0).
  const entryHp = here.entry_hp ?? r.hp;
  r.hp = played.you.hp <= 0 ? 0 : Math.max(1, Math.min(r.hp_max, shown(played, played.you.hp)));
  const base = { ok: true, outcome: played.outcome, game: id, you: shownSide(played, played.you), foe: shownSide(played, played.foe), turns: played.turn, ...(firsts.first_met ? { first_met: true } : {}), ...(firsts.first_win ? { first_win: true } : {}) };
  if (played.outcome === 'lost' || r.hp <= 0) {
    if (played.outcome === 'lost' && here.kind === 'boss' && (r.rematch ?? 0) < (knobs(content).rematch ?? 0)) {
      r.rematch = (r.rematch ?? 0) + 1;
      here.entry_hp = entryHp;
      r.hp = Math.max(1, Math.min(r.hp_max, entryHp));
      return { state: s, result: { ...base, room: here.id, rematch: true } };
    }
    return endRun(s, content, ctx, 'dead', { ...base, room: here.id });
  }
  roomCleared(content, r, here.kind);
  if (!won) { here.phase = 'done'; here.outcome = { withdrew: true }; return { state: s, result: { ...base, mijing: { room: here.id, hp: r.hp } } }; }
  // 灵泉余润: a share of 气血 back after each fight won.
  const heal = Math.round(r.hp_max * sum(boonsOf(content, r), b => b.heal));
  if (heal) r.hp = Math.min(r.hp_max, r.hp + heal);
  if (here.kind === 'boss') return endRun(s, content, ctx, 'clear', { ...base, room: here.id });
  here.got = rollLoot(content, r, t, here.id, { elite: here.kind === 'xiong' });
  here.wealth = addWealth(r, between(knobs(content).wealth?.room ?? [2, 4], u(`${r.seed}|${here.id}|wealth`)) * wealthScale(content, t, r) * (here.kind === 'xiong' ? 2 : 1));
  if (here.kind === 'xiong') { here.offer = boonOffer(content, r, here.id); here.phase = 'reward'; } else here.phase = 'done';
  return { state: s, result: { ...base, mijing: { room: here.id, hp: r.hp, ...(heal ? { healed: heal } : {}) } } };
}
export const isMijingFight = isFightId;

/* ── The board rooms ── */

/* The board the room he stands in deals (its task id), while it is up. */
const roomBoard = state => { const room = runOf(state)?.room; return room?.phase === 'board' ? room.board?.task ?? null : null; };
export const mijingBoardHere = (content, state, id) => Boolean(id) && roomBoard(state) === id && (tableOf(content)?.doors ?? []).includes(state.place);
/* The room's board of a run paid at the door: lost, it costs nothing more (tasks.mjs boardLost). */
export const mijingBoardFree = (content, state, id) => mijingBoardHere(content, state, id) && paidAtDoor(runOf(state));
/* Look's task list: the room's board, offered. */
export function mijingHosted(content, state) {
  const id = roomBoard(state);
  return id && mijingBoardHere(content, state, id) ? { [id]: { status: 'offered' } } : {};
}
/* …and its row: the room's title, the level the run deals and the knobs it lays on (the 重's depth on the TD level's
   difficulty, the boons' `td` fields by kit; a 拼图 of the 重's own painting). */
export function mijingRow(content, state, id) {
  if (!mijingBoardHere(content, state, id)) return {};
  const run = runOf(state), room = run.room, b = room.board, t = tierRow(content, run.tier), task = content.tasks.tasks.find(x => x.id === id);
  // `door_paid`: the run was paid at the door, so the room's board is dealt on an empty pool (cards.js boardShut).
  const paid = paidAtDoor(run) ? { door_paid: true } : {};
  if (b.made) return { mijing: true, ...paid, title: roomTitle(content, state, run, room, task, t), deal: madeDeal(content, run, task, t, b.made) };
  const kit = task?.game ? kitOf(content, task.game) : null, row = kit?.levels?.find(l => l.id === b.lv) ?? null;
  const over = {};
  const step = 1 + (knobs(content).td_step ?? 0) * (t.n - 1);
  if (row?.difficulty != null && step !== 1) over.difficulty = +(row.difficulty * step).toFixed(3);
  for (const boon of boonsOf(content, run)) for (const [field, v] of Object.entries(boon.td?.[task?.game] ?? {})) {
    const was = over[field] ?? row?.[field];
    if (typeof was === 'number') over[field] = field === 'wall' ? Math.round(was * v) : was + v;
  }
  const name = roomOf(run.map, room.id)?.name;
  const title = roomTitle(content, state, run, room, task, t);
  const both = { zh: `${pick(t.name, 'zh')} · ${pick(name, 'zh') ?? ''}`, en: `${pick(t.name, 'en')} · ${pick(name, 'en') ?? ''}` };
  if (row) over.title = both;
  // The room's own seed (the page deals a board by it, lingjing.js dealtBoard): each run's 洛书 its own, never the day's.
  const deal = { ...(b.lv != null ? { lv: b.lv } : {}), ...(b.ai != null ? { ai: b.ai } : {}), ...(b.knob ?? {}), ...(Object.keys(over).length ? { over } : {}),
    ...(task?.game === 'pintu' && t.backdrop ? { pics: [{ src: `worlds/jiuding/${t.backdrop}`, a: 1.5 }] } : {}),
    ...(kit ? {} : levelsDeal(content, task, b.lv, both)), seed: `${run.seed}|${room.id}` };
  // `level`: the module's own (洛书's givens, 残局's ladder), over Look's realm level.
  return { mijing: true, ...paid, title, ...(b.level != null ? { level: b.level } : {}), deal };
}
/* The level a board without a kit plays (Look's dealOf hands a game's first games.json row when the task has none of its
   own — a story row's level, 华容道's 刻痕): the deal's `lv` where a games.json row of the game holds it, else none
   (`levels: null` — the module's own, by `lv`). A level a story or practice row owns (`task`) reads as the room: its
   title and name the room's, its `book` the task's how, no `say` or `end` (the story's lines); a ladder row's (no `task`:
   太鼓 · 抚琴's tunes) is dealt as it stands. A row of this very task (格斗's 心魔) is the task's own: the level dealt, in its
   own words (none dealt: left to dealOf, which hands the row's levels). */
function levelsDeal(content, task, lv, both) {
  const rows = (content.games?.games ?? []).filter(g => g.id === task?.game && !g.cut && Array.isArray(g.levels));
  const mine = rows.find(g => g.task === task.id)?.levels.find(l => l.id === lv);
  if (mine) return { levels: [mine] };
  if (rows.some(g => g.task === task.id)) return {};
  const src = lv == null ? null : rows.find(g => g.levels.some(l => l.id === lv)), level = src?.levels.find(l => l.id === lv);
  if (!level) return { levels: null };
  if (!src.task) return { levels: [level] };
  const { say, end, ...rest } = level;
  return { levels: [{ ...rest, ...('title' in level ? { title: both } : {}), ...('name' in level ? { name: both } : {}), ...('book' in level ? { book: task.how ?? null } : {}) }] };
}
const roomTitle = (content, state, run, room, task, t) => {
  const name = roomOf(run.map, room.id)?.name;
  return `${pick(kindRow(content, room.kind)?.name, state.lang)} · ${pick(name, state.lang) ?? pick(task?.title, state.lang)}`;
};
/* A made level's deal: the boons' `td` fields laid on the layout it carries (`over`, or the level row itself where the kit's
   deal holds the whole level), and the room's own words over the maker's 兽潮 ones — the 重 and the room as its title
   (`title`, and `name` where the row is the whole level), its lead the title and the task's `how`, then the maker's
   tips (the lines after its first big one: which talisman for which beast). The 重's depth is already the maker's tier. */
function madeDeal(content, run, task, t, made) {
  const deal = structuredClone(made), name = roomOf(run.map, run.room.id)?.name;
  const target = deal.over ?? deal.levels?.find(l => l.id === deal.lv) ?? null;
  const title = { zh: `${pick(t.name, 'zh')} · ${pick(name, 'zh') ?? ''}`, en: `${pick(t.name, 'en')} · ${pick(name, 'en') ?? ''}` };
  if (target) {
    for (const boon of boonsOf(content, run)) for (const [field, v] of Object.entries(boon.td?.[task?.game] ?? {})) {
      if (typeof target[field] === 'number') target[field] = field === 'wall' ? Math.round(target[field] * v) : target[field] + v;
    }
    const lead = Array.isArray(target.lead) ? target.lead : [], big = lead.findIndex(l => l?.big);
    const tips = big < 0 ? [] : lead.slice(big + 1).filter(l => !l?.big);
    target.lead = [{ ...title, big: true }, ...(task?.how ? [{ zh: pick(task.how, 'zh'), en: pick(task.how, 'en') }] : []), ...tips];
    if (deal.over) target.title = title; else target.name = title;
  }
  return { ...deal, title };
}
/* Its win handed in (tasks.mjs taskDone): the 气血 it cost by its stars, a little loot, the room behind him. */
export function mijingBoardDone(state, content, ctx, id) {
  if (!state.wins?.[id]) return refuse('not-won', null);
  const s = clone(state), r = s.mijing.run, here = r.room, t = tierRow(content, r.tier);
  // The room's board costs its minutes (state.mjs boardCost, 2026-11-04): the run is play time.
  const empty = paidAtDoor(r) ? null : spendStamina(content, s, ctx, 'game', 1, boardCost(content, 'game', liveRowOf(content, id)));
  if (empty) return empty;
  delete s.wins[id];
  const stars = Math.max(1, Math.min(3, Number(s.play_stars?.[id] ?? s.stars?.[id] ?? 1) || 1));
  if (s.stars) delete s.stars[id]; // the room's, not a best ever
  if (s.play_stars) delete s.play_stars[id];
  // A board never kills: it leaves him at 1 at the worst (a loss is played again in place, never counted).
  const hurt = Math.min(hurtOf(content, r, stars), Math.max(0, r.hp - 1));
  r.hp -= hurt;
  here.got = rollLoot(content, r, t, here.id, {});
  here.wealth = addWealth(r, between(knobs(content).wealth?.room ?? [2, 4], u(`${r.seed}|${here.id}|wealth`)) * wealthScale(content, t, r));
  here.outcome = { stars, hp: -hurt };
  here.phase = 'done';
  r.last_board = here.board.task;
  roomCleared(content, r, here.kind);
  return { state: s, result: { ok: true, done: id, stars, hp: -hurt, hp_now: r.hp, mijing: { room: here.id } } };
}

/* A board of a game with a series (夺路, 五子棋, 华容道…; its deal has no cells): the level the series deals him
   (rules/series.mjs levelFor), the 重 raising the floor to where it opens — the run's seed and room as the place and its
   start as the day, so a rotation is the room's and a reload deals the same; a knob series' level with its knob (`knob`,
   rules/series.mjs knobDeal), which mijingRow lays on the deal. Other boards as they are. */
function withSeries(content, state, run, tier, room, b) {
  const task = b ? content.tasks.tasks.find(x => x.id === b.task) : null;
  if (dealerOf(content, task) !== 'mijing') return b;
  const level = levelFor(content, state, task.game, { place: `mijing|${run.seed}|${room.id}`, now: new Date(run.started ?? 0), floor: tierFloor(content, tier), lane: task.id });
  const knob = knobDeal(content, task.game, level);
  return { ...b, lv: level?.id ?? null, ...(Object.keys(knob).length ? { knob } : {}) };
}

/* ── Look ── */

const nameOf = (content, id, lang) => pick(content.items.items.find(i => i.id === id)?.name, lang) ?? id;
const boonBrief = (content, id, lang) => { const b = boonRow(content, id); return b ? { id, name: pick(b.name, lang), does: pick(b.does, lang) } : null; };
function roomBrief(content, state, run) {
  const room = run.room, lang = state.lang;
  if (!room) return null;
  const out = { id: room.id, kind: room.kind, phase: room.phase, name: pick(roomOf(run.map, room.id)?.name, lang) ?? null, kind_name: kindName(content, room.kind, room.foe?.creature, lang) };
  if (room.foe) out.foe = { creature: room.foe.creature, name: pick(creatureOf(content, room.foe.creature)?.name, lang), id: mijingFightId(room.id) };
  if (room.board) out.board = room.board.task;
  if (room.beast) out.beast = { creature: room.beast, name: pick(creatureOf(content, room.beast)?.name, lang) ?? null };
  if (room.kind === 'qiyu' && room.qiyu) {
    const q = tableOf(content).qiyu[room.qiyu];
    out.qiyu = { id: room.qiyu, frame: pick(q.frame, lang), ways: q.ways.map((w, i) => ({ i, label: pick(w.label, lang), ...(w.chance != null ? { chance: w.chance } : {}) })) };
  }
  if (room.kind === 'quan') out.quan = { heal: Math.round(run.hp_max * (tableOf(content)?.quan?.heal ?? 0.3)), cards: (room.temper ?? []).map(id => ({ id, name: pick(cardCatalog(content)[id]?.name, lang) ?? id })) };
  if (room.offer && room.phase === 'reward') out.offer = room.offer.map(id => boonBrief(content, id, lang)).filter(Boolean);
  if (room.got?.length || room.wealth) out.got = { items: (room.got ?? []).map(g => ({ id: g.id, name: nameOf(content, g.id, lang), n: g.n })), wealth: room.wealth ?? 0 };
  if (room.outcome) out.outcome = { ...room.outcome, ...(room.outcome.card ? { card_name: pick(cardCatalog(content)[room.outcome.card]?.name, lang) } : {}) };
  if (room.yielded) out.yielded = true;
  return out;
}
/* The last run as Look draws it: every name from its id, in the language now (a save from before 11-02 kept names —
   they are drawn again from the ids it also kept). */
function lastLook(content, last, lang) {
  const row = tierRow(content, last.tier), card = last.card?.id ? cardCatalog(content)[last.card.id] : null;
  return { ...last, name: pick(row?.name, lang) ?? last.name ?? '', items: (last.items ?? []).map(i => ({ ...i, name: nameOf(content, i.id, lang) })),
    ...(last.card ? { card: { ...last.card, name: pick(card?.name, lang) ?? last.card.name ?? last.card.id } } : {}) };
}
/* Look's `mijing`: inside a run, the map as it stands (what is behind, where he is, where he may go), his 气血, boons,
   pack and the room's business; at a door, the 重 and which are open, and his 秘境令; after a run, what it paid. */
export function mijingBrief(content, state, now) {
  const tab = tableOf(content);
  if (!tab) return null;
  const lang = state.lang, run = runOf(state), last = state.mijing?.last ?? null;
  if (run) {
    const t = tierRow(content, run.tier), next = new Set(run.room && run.room.phase !== 'done' ? [] : nextRooms(run)), done = new Set(run.done);
    const mark = r => ({ id: r.id, kind: r.kind, mark: kindRow(content, r.kind)?.mark ?? '', name: pick(r.name, lang) ?? null, at: r.at, row: r.row,
      state: r.id === run.at ? 'here' : done.has(r.id) ? 'done' : next.has(r.id) ? 'next' : 'far' });
    return {
      inside: true, tier: { n: t.n, name: pick(t.name, lang), say: pick(t.say, lang), backdrop: t.backdrop ?? null },
      hp: run.hp, hp_max: run.hp_max, boons: run.boons.map(id => boonBrief(content, id, lang)).filter(Boolean),
      stars: Object.entries(run.stars ?? {}).map(([id, n]) => ({ id, n, name: pick(cardCatalog(content)[id]?.name, lang) ?? id })),
      loot: { items: Object.entries(run.loot.items).map(([id, n]) => ({ id, name: nameOf(content, id, lang), n })), wealth: run.loot.wealth },
      map: { layers: run.map.layers.map(row => row.map(mark)), boss: mark(run.map.boss), ways: run.map.ways },
      at: run.at, next: [...next], room: roomBrief(content, state, run), depth: run.done.length, of: run.map.layers.length + 1,
      ...(run.room?.kind === 'boss' ? { rematch_left: Math.max(0, (knobs(content).rematch ?? 0) - (run.rematch ?? 0)) } : {}),
      walked: [...run.done, ...(run.at && !done.has(run.at) ? [run.at] : [])], yield: knobs(content).yield ?? 0.25,
      // Paid at the door: nothing inside costs 体力, so an empty pool shuts nothing here (stage.mjs keeps the run first).
      ...(paidAtDoor(run) ? { door_paid: run.door } : {}),
    };
  }
  const door = atDoor(content, state);
  if (!tierOpen(content, state, 1) && !last) return null;
  // Away from the door: the key held, or the day's runs when no key is needed, and where to find the door.
  if (!door && !last) {
    const at = tab.doors?.[0], keys = keysHeld(content, state);
    if (!at) return null;
    const door = placeName(content, state, placeOf(content, at));
    return keyOn(content) ? (keys > 0 ? { away: true, keys, key_name: nameOf(content, tab.key, lang), door } : null)
      : { away: true, door, runs_left: runsLeft(content, state, now), cap_day: knobs(content).cap_day ?? 1, door_cost: doorFee(content) };
  }
  const tiers = (tab.tiers ?? []).map(t => ({ n: t.n, name: pick(t.name, lang), open: tierOpen(content, state, t.n), cleared: (state.mijing?.cleared ?? []).includes(t.n), ...(tierOpen(content, state, t.n) ? {} : { why: shutWhy(content, state, t) }) }));
  // The way in: a 秘境令 (`keys`, `key_name`) with the key on; with it off, the runs left today (`runs_left` of `cap_day`).
  // `door_cost`: the 体力 the run costs at the door (0: its rooms' minutes inside).
  const way = keyOn(content) ? { keys: keysHeld(content, state), key_name: nameOf(content, tab.key, lang) } : { runs_left: runsLeft(content, state, now), cap_day: knobs(content).cap_day ?? 1 };
  return { door, ...way, door_cost: doorFee(content), tiers, ...(last ? { last: lastLook(content, last, lang) } : {}),
    ...(door ? { place: placeName(content, state, placeOf(content, state.place)) } : {}) };
}
