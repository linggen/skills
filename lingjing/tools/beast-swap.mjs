#!/usr/bin/env node
// tools/beast-swap.mjs — put another beast in a 塔防 level's waves (守墙关 · 撒豆布阵), its balance kept by the bot.
//
//   node tools/beast-swap.mjs <shouqiang|sadoushou> <level> <from> <to> [--exchange] [--write]
//
// Each wave unit of `from` becomes `to`, its count rescaled by strength (守墙关: hp; 撒豆布阵: power); with --exchange,
// `to`'s units become `from` too, so the second beast takes the lead. Then the count of every changed unit is scaled by
// one factor, found by halving, so the human hand's mean wall left over 20 seeds matches the level as it was (and it still
// wins ≥ 18 of 20); idle play must still lose. Prints the fit; --write writes the level's waves back in the file's style.
// Pick `to` of the same `style` (creatures.json `_style`) where the book has shown one: the fit then barely moves.
// Rule it serves: tests/beast-variety.test.mjs (no beast leads three cards running). Hanli 2026-12-15.
import fs from 'node:fs';
import path from 'node:path';
import { withRoots } from '../scripts/games/kit/roots.js';
import * as SQ from '../scripts/games/shouqiang/core.js';
import * as SD from '../scripts/games/sadoushou/core.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const [game, id, from, to] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const exchange = process.argv.includes('--exchange'), write = process.argv.includes('--write');
if (!['shouqiang', 'sadoushou'].includes(game) || !id || !from || !to) {
  console.error('usage: node tools/beast-swap.mjs <shouqiang|sadoushou> <level> <from> <to> [--exchange] [--write]');
  process.exit(2);
}
const FILE = path.join(ROOT, `worlds/jiuding/levels/${game}.json`);
const creatures = JSON.parse(fs.readFileSync(path.join(ROOT, 'worlds/jiuding/creatures.json'), 'utf8')).creatures;
let text = fs.readFileSync(FILE, 'utf8');
const kit = JSON.parse(text), level = kit.levels.find((l) => l.id === id);
if (!level) throw new Error(`${game}: no level ${id}`);
for (const b of [from, to]) if (!kit.beasts[b]) throw new Error(`${game}: no beast ${b}`);

const SQ_GAME = game === 'shouqiang';
const unitsOf = (w) => (SQ_GAME ? w : w.beasts);
const strength = (b) => (SQ_GAME ? kit.beasts[b].hp : kit.beasts[b].power ?? 1);
const r3 = (x) => Math.round(x * 1000) / 1000;

/** One unit as `b`, `n` of them (守墙关 keeps the wave's spacing over the same time). */
function unitAs(u, b, n) {
  if (!SQ_GAME) return [b, n];
  const [, n0, every, at, ...rest] = u;
  return [b, n, r3((every * n0) / n), at, ...rest];
}
/** The waves with the swap made and every changed unit's count × k. */
function swapped(k) {
  const into = exchange ? { [from]: to, [to]: from } : { [from]: to };
  return level.waves.map((w) => {
    const units = unitsOf(w).map((u) => {
      const b = into[u[0]];
      return b ? unitAs(u, b, Math.max(1, Math.round(u[1] * (strength(u[0]) / strength(b)) * k))) : u;
    });
    return SQ_GAME ? units : { ...w, beasts: merged(units) };
  });
}
/** 撒豆布阵 holds one row per kind in a wave. */
function merged(units) {
  const m = new Map();
  for (const [b, n] of units) m.set(b, (m.get(b) ?? 0) + n);
  return [...m];
}
function measure(waves) {
  const lv = { ...level, waves }, play = withRoots({ ...kit, levels: kit.levels.map((l) => (l.id === id ? lv : l)) }, creatures);
  let won = 0, left = 0, idle = 0;
  for (let i = 0; i < 20; i += 1) {
    const seed = `lock|${i}`;
    const r = SQ_GAME ? SQ.sim(play, lv, SQ.BOTS.human, { seed }) : SD.sim(play, lv, SD.humanBot(seed), { seed });
    won += r.won ? 1 : 0;
    left += SQ_GAME ? r.wallLeft : r.wall / lv.wall;
  }
  for (let i = 0; i < 3; i += 1) {
    const seed = `lock|${i}`;
    idle += (SQ_GAME ? SQ.sim(play, lv, SQ.BOTS.lazy, { seed }) : SD.sim(play, lv, SD.BOTS.idle, { seed })).won ? 1 : 0;
  }
  return { won, left: left / 20, idle };
}

const base = measure(level.waves);
let lo = 0.2, hi = 1.6, best = null;
for (let i = 0; i < 10; i += 1) {
  const k = (lo + hi) / 2, waves = swapped(k), m = measure(waves);
  if (m.left > base.left) lo = k; else hi = k;
  const near = (x) => Math.abs(x.m.left - base.left);
  if (m.won >= 18 && m.idle === 0 && (!best || near({ m }) < near(best))) best = { k, m, waves };
}
const f = (m) => `${m.won}/20 won, wall left ${m.left.toFixed(2)}`;
if (!best) {
  console.log(`${game} ${id}: no fit (was ${f(base)}) — try another beast`);
  process.exit(1);
}
console.log(`${game} ${id}: ${from} → ${to}${exchange ? ' (exchanged)' : ''}, ×${best.k.toFixed(3)}: was ${f(base)}; now ${f(best.m)}`);
if (write) {
  const at = text.indexOf(`"id": "${id}"`), ws = text.indexOf('"waves": [', at), open = ws + '"waves": '.length;
  let end = open, depth = 0;
  for (; ; end += 1) { if (text[end] === '[') depth += 1; else if (text[end] === ']' && --depth === 0) break; }
  const ind = text.slice(text.lastIndexOf('\n', ws) + 1, ws);
  const fresh = SQ_GAME
    ? `[\n${best.waves.map((w) => `${ind} [${w.map((u) => `[${u.map((v) => JSON.stringify(v)).join(', ')}]`).join(', ')}]`).join(',\n')}\n${ind}]`
    : JSON.stringify(best.waves, null, 1).split('\n').map((s, j) => (j ? ind + s : s)).join('\n');
  text = text.slice(0, open) + fresh + text.slice(end + 1);
  fs.writeFileSync(FILE, text);
  console.log(`written: ${path.relative(ROOT, FILE)} — then node tools/levels-table.mjs --write`);
}
