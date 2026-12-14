// tests/pool-draws.mjs — what the pools deal, as a table of facts a test can hold still (worlds/jiuding/pools.json; lingjing/doc/design.md
// § The 图谱 · pools). Drawn through the rules' own doors only — mapOf · dealPool and the 秘境 `go` verb (a room's board, its level at each
// 重), drawerEntries · drawOne — so it reads the same before and after the pools moved out of mijing.json and the places. The fixture
// (tests/fixtures/pool-draws.json.gz) was captured from main 071606b5c's data and rules before any pool moved, with two pass-through seams
// added first (mijing.mjs dealCell, drawer-games.mjs practicePairs: the same code, named) — the saved draws were proved equal to the first
// capture, taken without them. tests/pool-draws.test.mjs compares. The order of the drawer's entries is not held: drawOne is a function of
// the set (its ties break on the id), and a board's place list is no longer a place-by-place walk.
// Recaptured 2026-12-10 at the stretches' merge (25 new story boards in the drawer): 6 `all` digests moved, no draw, no pair, no 秘境 deal.
// Recaptured 2026-12-11 at 守墙关 phase 1 (12 slot boards became side-path deals, 凶崖's 火蛇 board added): 17 places' `all` digests
// moved (51 with the days), no draw, no pair, no 秘境 deal.
// Recaptured 2026-12-11 at the 守家 rebuild (shoulu/tide.js: a 狰 group capped at two thieves, the rest boars): 6 秘境 tide-night ids
// moved with their waves; no other draw, pair or deal.
// Recaptured 2026-12-11 at 五子棋's ladder (series.wuziqi: the rivals ai1–4 became the book's people): the 秘境's 阵 room deals
// wuziqi-maxiaobao-2 where it dealt wuziqi-ai3 (30 fields of that one room); no other draw, pair or deal.
// Recaptured 2026-12-11 at 华容道 phase 1 (series.huarong's knob is `grid` · look · `par` where it was `rung` · `layout`): the 秘境's
// 机关 room deals the same huarong-r2b, its knob now that layout's grid and par (3 room fields); no other draw, pair or deal.
// Recaptured 2026-12-12 at 拼图 phase 1 (series.pintu's knob is `n` · `swaps` · `turned` · `peek` · `par` where it was `rung`; 16
// levels where there were 5): the 秘境's 机关 拼图 room deals pintu-r2b (4×4, six pairs, its par) where it dealt pintu-r2 (3 room
// fields, at 重 1 · 4 · 9); no other draw, pair or deal.
// Recaptured 2026-12-12 at 残局 phase 1 (series.xiangqi's knob is `puzzles` · `name` where it was `depth`): the 秘境's 阵 · 残局 room
// deals canju-shuangma where it dealt canju-mate3 (24 fields of that one room); no other draw, pair or deal.
// Recaptured 2026-12-12 at 华容道 phase 2 (one rule a phase: 石坎 · 一人宽, 31 moves and a pinned 祁长松, is 中成's lowest now): the
// 秘境's 机关 华容道 room deals huarong-shikan where it dealt huarong-r2b (7 knob fields of that one room, at 重 1 · 4 · 9, 42 in all);
// no other draw, pair or deal.
// Recaptured 2026-12-12 at 五子棋 phase 2 (series.wuziqi graded by the hands' measure, 22 levels, knob + `rules` · `clock` ·
// `puzzles`): the 秘境's 阵 room deals wuziqi-qinyan-3 (一炷香, a clock) where it dealt wuziqi-maxiaobao-2 (6 draws of that one
// room); no other draw, pair or deal.
// Recaptured 2026-12-13 for the story replay realm floor: 51 drawer snapshots changed; practice boards, pairs and 秘境 stayed.
// Recaptured 2026-12-12 at 洛书 phase 1 (水底九宫锁, a new story board at 01-deep): the drawer's `all` digest at 01-laojing moved
// (3 fields, one a day) with the board in its set; no draw, pair or 秘境 deal.
// Recaptured 2026-12-13 at 拼图 phase 2 (石室四壁, a new story board at wm-shishi; 五色碎布 and 锔 rungs in series.pintu): the
// drawer's `all` digest moved at the ten saves from wm-shishi on and at the two stage saves played past it (arcade-haggle,
// arcade-duizi: 36 fields, one a day) with the board in its set; no draw, pair or 秘境 deal.
// Recaptured 2026-12-13 at 君臣佐使 (第八回's fixed 开炉 pot, a new story board at 09-dabi): the drawer's `all` digest moved at the
// five places past it (09-cliff, 01-arrive, 01-ye, 01-laojing, j09-noise; 15 fields with the days) with its story replay entry in the
// set, as the three older story pots stand there; no draw, pair or 秘境 deal.
// Recaptured 2026-12-13 at 残局 phase 2 (象棋 branch-only, its places the 「谁会下棋」 list: 荆山 lost its board, 后山崖顶 gained one;
// the ladder's 16th level 守和 · 七星聚会): one pair moved, xiangqi@jingshan → xiangqi@houshan; no draw, no 秘境 deal.
// The 拼图 phase 2 capture and the 君臣佐使 / 讲堂 · 草人 / 残局 phase 2 captures were made apart and joined at their merge by a
// fresh capture (2026-12-13).
// Recaptured 2026-12-13 at 守墙关 phase 3 (09-heisong, the book's 黑松岭 as a scene, with two story boards): the saves along the
// story are every fifth scene, so the new scene moved seven of them one scene on (21 keys, with the days); 09-cliff's `all` digest
// moved (3 fields) with the two boards in its set; no draw, pair or 秘境 deal.
// Recaptured 2026-12-13 at 守家 phase 2 (灵草谷 · 田埂上一夜, a new story board at 09-lingcao), first on its own branch: 3 places'
// `all` digests moved (09-cliff · 09-nianyao · 09-suifeng, 9 with the days: the played board joins the drawer's set), no draw,
// no pair, no 秘境 deal. Joined onto 守墙关 phase 3 (rebased, recaptured again): 2 places' `all` digests moved (09-cliff ·
// 09-yishui, 6 with the days, the saves standing one scene on since 09-heisong); no draw, pair or 秘境 deal.
// Recaptured 2026-12-14 at 巽四 · 不知道往哪边刮 (抚琴 `qulao-fengxiang`, a new story board at 09-qulao): the drawer's `all` digest moved
// at the five places past it (09-cliff, 01-tower, 01-jingtai, 01-altar, j09-final; 15 fields with the days) with the board in its
// set; no draw, pair or 秘境 deal.
// Recaptured 2026-12-14 at 砍价's cut: its stage save (fixture arcade-haggle) went, so its three drawer keys left; nothing else moved.
// Recaptured 2026-12-14 at 对对子's cut (the drawer lost a kind, and the stage save arcade-duizi with it): the drawer's `all` digest
// moved at 11 places and 3 fixture saves (each on three days: 42 keys), and the DRAWS moved too, at two fixtures (ji-altar, zhuji-cliff:
// 6 keys: one fewer game in the draw's weights); the three arcade-duizi keys left; no pair or 秘境 deal moved.
//   node tests/pool-draws.mjs --write     capture (only ever before a pool's data moves — a change that must move a draw retires the fixture)
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { loadContent } from '../scripts/content.mjs';
import { newState, seedOf } from '../scripts/state.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { VERBS } from '../scripts/rules/verbs.mjs';
import { dealCell, dealPool, mapOf } from '../scripts/rules/mijing.mjs';
import { drawOne, drawerEntries } from '../scripts/rules/drawer.mjs';
import { practicePairs } from '../scripts/rules/drawer-games.mjs';

export const FIXTURE = new URL('./fixtures/pool-draws.json.gz', import.meta.url);
const T0 = new Date(2026, 9, 20, 9, 0);
// The saves' seed pinned to the one the fixture was captured with: newState seeds a save with T0's instant, and a wall-clock T0 is
// another instant in each time zone (this one is T0 where these expectations were made). tests/day-one-place.test.mjs says why.
const SEED = '2026-10-20T12:00:00.000Z';
const fresh = (content) => ({ ...newState(content, 'zh', T0), seed: SEED });
const DAYS = [new Date(2026, 9, 20, 15, 0), new Date(2026, 10, 10, 10, 0), new Date(2026, 11, 9, 21, 30)];
const digest = (x) => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);
const quietly = (f) => { process.env.LINGJING_STAMINA_LIMIT = '0'; try { return f(); } finally { delete process.env.LINGJING_STAMINA_LIMIT; } };

/* ── 秘境: the maps, and the board each deal gives a room at each 重 ── */
function mijingDraws(content) {
  const M = content.mijing, out = { pool: {}, maps: {}, cells: {}, rooms: {} };
  for (const host of ['mac', 'phone']) out.pool[host] = dealPool(content, host).map((d) => d.id);
  for (const t of M.tiers) for (const host of ['mac', 'phone']) {
    out.maps[`${t.n}.${host}`] = Array.from({ length: 60 }, (_, k) => digest(mapOf(content, t, `pool-${t.n}-${k}`, { host })));
  }
  // A map where one deal sits out (enterRun's `keep`: a series with no level for him).
  out.maps.keep = M.deals.pool.map((d) => digest(M.tiers.map((t) => mapOf(content, t, `keep-${t.n}`, { keep: (x) => x.id !== d.id }))));
  // The cells themselves — what a room is dealt by the table, before a kit's tide maker may make its own level over it.
  for (const d of M.deals.pool) for (const t of M.tiers) {
    out.cells[`${d.id}.${t.n}`] = ['lv', 'level', 'ai'].map((f) => Array.from({ length: 12 }, (_, k) => dealCell(content, d, f, t.n, `cell-${d.id}-${k}`)));
  }
  const base = quietly(() => playTo(content, fresh(content), 'wm-yaban', { now: T0 }).state);
  const call = (s, args) => VERBS.mijing(s, content, { now: T0, quests: [] }, args);
  for (const d of M.deals.pool) for (const t of M.tiers.filter((x) => [1, 4, 9].includes(x.n))) {
    out.rooms[`${d.id}.${t.n}`] = Array.from({ length: 2 }, (_, k) => {
      const s = structuredClone(base);
      s.place = 'shimen'; s.bag[M.key] = 3;
      const run = call(s, { action: 'enter', tier: 1, seed: `pool-${d.id}-${k}` }).state;
      run.mijing.run.tier = t.n;
      const r = run.mijing.run;
      r.at = '1a'; r.room = { id: '1a', kind: 'yao', phase: 'done' }; r.done = ['1a'];
      r.map.layers[1][0] = { ...r.map.layers[1][0], id: '2a', kind: d.room, deal: d.id };
      r.map.ways['1a'] = ['2a'];
      const go = call(run, { action: 'go', room: '2a' });
      const b = go.state.mijing?.run?.room?.board ?? null;
      return b ? { task: b.task, lv: b.lv ?? null, level: b.level ?? null, ai: b.ai ?? null, knob: b.knob ?? null, made: Boolean(b.made) } : { ok: go.result?.ok ?? null };
    });
  }
  return out;
}

/* ── the drawer: its entries and what it draws, for saves along the story and fixture saves, on three days ── */
function drawerDraws(content) {
  const saves = {};
  const scenes = Object.values(content.chapters).flatMap((c) => Object.keys(c.scenes)).filter((_, i) => i % 5 === 0);
  for (const sc of scenes) {
    try { saves[`at:${sc}`] = quietly(() => playTo(content, fresh(content), sc, { now: T0 }).state); } catch { /* a scene the walk cannot reach */ }
  }
  const dir = new URL('./fixtures/saves/', import.meta.url);
  for (const f of fs.readdirSync(dir).sort()) {
    const j = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
    saves[`fixture:${f}`] = j.state ?? j;
  }
  // Which places may open which practice board, as a set: independent of any save, so a board at a place no save reaches is held too.
  const out = { pairs: practicePairs(content).map(([task, place]) => `${task}@${place}`).sort() };
  for (const [name, s] of Object.entries(saves)) for (const [i, now] of DAYS.entries()) {
    const entries = drawerEntries(content, s, now);
    const boards = entries.filter((e) => e.kind === 'board').map((e) => e.id).sort();
    const draws = [{}, { plays: Object.fromEntries(boards.slice(0, 3).map((id) => [id, 2])), closes: Object.fromEntries(boards.slice(2, 4).map((id) => [id, 1])) }]
      .map((rec) => Array.from({ length: 6 }, (_, seq) => drawOne(entries, { seq, ...rec }, seedOf(s))?.id ?? null));
    out[`${name}|${i}`] = { boards, all: digest(entries.map((e) => e.id).sort()), draws };
  }
  return out;
}

export { mijingDraws, drawerDraws };
export const captureDraws = (content = loadContent()) => JSON.parse(JSON.stringify({ mijing: mijingDraws(content), drawer: drawerDraws(content) }));

if (process.argv[2] === '--write') {
  process.env.LINGJING_CLOUD = '0';
  fs.writeFileSync(FIXTURE, zlib.gzipSync(JSON.stringify(captureDraws(), null, 0) + '\n', { level: 9 }));
  console.log('wrote', FIXTURE.pathname);
}
