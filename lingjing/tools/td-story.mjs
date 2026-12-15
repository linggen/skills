// td-story.mjs — the story boards of the three 塔防 kits (守墙关 · 守家 · 撒豆布阵) in book order, and each kit's own
// measure of a level's load. One place reads them, for the lock (tests/td-story-climb.test.mjs) and the report
// (tools/td-story-load.mjs).
//
// A story board: a cell of the levels table (scripts/story-cell.mjs) at a 古 回 (h01…h10) for one of the kits, read in the
// order the book plays it (levels/rhythm.json). A hosted practice board (a task with `hosted`) is listed apart.
// Its phase is the realm the 回 stands in (ladder.json caps): 零 before 入门 (h01 · h02 · h04), 小 练气一至三层 (h05 · h07),
// 中 四至六层 (h08 · h11), 大 七至九层 (h09), 筑 筑基 (h10).
import { readFileSync, readdirSync } from 'node:fs';
import { BEASTS, ELITE, countAt, layLevel } from '../scripts/games/shoulu/core.js';
import { dealtOf as gateDealt } from '../scripts/games/sadoushou/tide.js';
import { dealtBySeries, storyCellOf } from '../scripts/story-cell.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
export const KITS = ['shouqiang', 'shoulu', 'sadoushou'];
const PHASE = { h01: '零', h02: '零', h04: '零', h05: '小', h07: '小', h08: '中', h11: '中', h09: '大', h10: '筑' };
export const PHASES = ['零', '小', '中', '大', '筑'];
export const phaseOf = (hui) => PHASE[hui] ?? '?';

export function kitTable(game, reg = read('worlds/jiuding/games.json')) {
  return game === 'shoulu' ? reg.games.find((g) => g.id === 'shoulu' && g.levels) : read(`worlds/jiuding/levels/${game}.json`);
}

/* A level's mode: what it plays as. A load is compared only within a mode (lane mode's beasts are another scale). */
export function modeOf(game, level) {
  if (game === 'shouqiang') return level.grid ? 'lane' : 'wall';
  return 'road';
}

/* The load the kit's engine sends: 守墙关 and 守家 the beasts' hp as spawned (count and hp at the level's difficulty, each
   wave's growth, an elite's ×, a 大妖's own); 撒豆布阵 the horde's power at its difficulty (Σ power × count; a 大妖 —
   守灶台's two, people with their own charges — is a fight of another kind and not counted); 撒豆冲关 (a 兽潮 run, no
   story board: tests/shouchao-phases.test.mjs) its hordes' power at its difficulty and its end beast's hp (the soldiers
   spend on both). */
/* The level a 兽潮 night's deal plays, as its kit's engine reads it (a made night, a stored level of levels/tide.json):
   tools/tide-levels.mjs and tests/shouchao-phases.test.mjs weigh it with loadOf. */
export function tideLevelOf(game, kit, deal) {
  if (game === 'shoulu') return deal.levels.find((l) => l.id === deal.lv) ?? deal.levels[0];
  if (game === 'sadoushou') return gateDealt(kit, deal);
  return { ...kit.levels.find((l) => l.id === deal.lv), ...deal.over };
}

export function loadOf(game, kit, level) {
  // 撒豆冲关: the hordes' power, what its 门闩墙 take to break (phase 2: their number × `cost`), and the end beast's hp — a
  // `hold` boss (冰夷双龙) the soldiers it takes to stand its blows at the least: each blow's wait at its least stream
  // (games/sadou/core.js runItems, bossFight)
  if (game === 'sadou') return level.track.filter((t) => t.type === 'horde').reduce((s, h) => s + h.beasts.reduce((a, [b, n]) => a + n * kit.beasts[b].power, 0), 0) * (level.difficulty ?? 1)
    + level.track.filter((t) => t.type === 'wall').reduce((s, w) => s + w.n * (w.cost ?? 0.5), 0)
    + (level.boss?.hold ? level.boss.hold * level.boss.slamEvery * (level.boss.feedMin ?? 10) : level.boss?.hp ?? 0);
  if (game === 'shouqiang') {
    const k = level.difficulty ?? 1, beasts = level.grid ? { ...kit.beasts, ...Object.fromEntries(Object.entries(kit.laneBeasts ?? {}).filter(([b]) => !b.startsWith('_')).map(([b, v]) => [b, { ...kit.beasts[b], ...v }])) } : kit.beasts;
    let sum = 0;
    level.waves.forEach((w, i) => {
      const mul = (level.hpMul ?? 1) * (1 + (level.growth ?? 0) * i) * k;
      for (const [kind, n] of w) {
        const b = beasts[kind];
        if (!b) continue;
        sum += b.boss ? n * b.hp * (level.hpMul ?? 1) * k * (level.bossHp ?? 1) : Math.max(1, Math.round(n * k)) * b.hp * mul;
      }
    });
    return sum;
  }
  if (game === 'shoulu') {
    const L = layLevel({ ...level, globalDifficulty: kit.difficulty ?? 1 });
    let sum = 0;
    L.waves.forEach((w, i) => {
      for (const [type, n, , , o] of w) {
        const B = BEASTS[type], count = countAt(type, n, L.diff), elite = Math.min(o?.elite ?? 0, count);
        const one = B.hp * L.hpMul * L.diff * (B.boss ? 1 : 1 + L.hpScale * i);
        const share = o?.share != null ? (o.share * BEASTS.heyu.hp) / (B.hp * (1 + L.hpScale * i)) : null; // core.js eliteOfShare
        sum += one * (count - elite) + one * elite * (share ?? o?.hp ?? ELITE.hp);
      }
    });
    return sum;
  }
  const k = level.difficulty ?? 1;
  return level.waves.reduce((s, w) => s + (w.beasts ?? w).reduce((a, [b, n]) => a + Math.max(1, Math.round(n * k)) * kit.beasts[b].power, 0), 0);
}

/* The story boards of every kit, in book order: { game, task, lv, hui, phase, mode, kit, level }. */
export function storyBoards() {
  const reg = read('worlds/jiuding/games.json'), rhythm = read('worlds/jiuding/levels/rhythm.json'), levels = { levels: read('worlds/jiuding/levels.json') };
  const tables = Object.fromEntries(KITS.map((k) => [k, kitTable(k, reg)]));
  const out = [];
  for (const c of rhythm.chapters) for (const h of c.huis) for (const it of h.items) {
    if (it.kind !== 'board' || !KITS.includes(it.game)) continue;
    const cell = storyCellOf(levels, it.id), hui = cell?.story.hui;
    // a branch slot plays the series' level for his realm, no board's own (守家's ladder, tests/shoulu-branch.test.mjs); a slot
    // that plays one fixed ladder level (`lv` another level's, tools/story-ladder.mjs) is the ladder's, held by its own tests
    if (!cell || cell.story.cut || cell.game !== it.game || !PHASE[hui] || dealtBySeries(cell) || cell.lv !== cell.level) continue;
    const level = tables[it.game].levels.find((l) => l.id === cell.lv);
    out.push({ game: it.game, task: it.id, lv: cell.lv, hui, phase: phaseOf(hui), mode: modeOf(it.game, level), kit: tables[it.game], level });
  }
  return out;
}

/* The hosted practice boards of the kits (a task with `hosted`, its level dealt by its games.json row). */
export function hostedBoards() {
  const reg = read('worlds/jiuding/games.json'), tasks = [];
  for (const f of readdirSync(new URL('../worlds/jiuding/tasks/', import.meta.url))) tasks.push(...read(`worlds/jiuding/tasks/${f}`).tasks);
  // (a board its game's series deals names no level of its own — the 石室's 撒豆布阵 practice since the 撒豆 rebuild, 2026-12-11)
  return tasks.filter((t) => t.hosted && KITS.includes(t.game)).map((t) => {
    const row = reg.games.find((g) => g.task === t.id && g.id === t.game && !g.replaced);
    const lv = t.deal?.lv ?? row?.data?.lv;
    return lv == null ? null : { game: t.game, task: t.id, lv, level: kitTable(t.game, reg).levels.find((l) => l.id === lv) };
  }).filter(Boolean);
}
