// The beasts of 守墙关 and 撒豆布阵 vary (Hanli 2026-12-15: 「前18关都是打野猪 … 玩家会审美疲劳」 · 「撒豆布阵 也一样」 ·
// 「定了规则, 以后就不用大规模调整了」): taken in the 图谱's order (scripts/tupu-catalog.js byRealm), no beast leads three cards
// running — the lead is the beast with the most of a level's strength (守墙关: count × hp; 撒豆布阵: count × power), bosses,
// leaders, people and 阿禾's hens aside. 气·零 is free of it: the book has shown only 野猪 by then. Every beast in their waves names its
// `style` (creatures.json `_style`), so a swap (tools/beast-swap.mjs) can pick one of the same kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { huiTable, kitIdsOf } from '../scripts/arcade-catalog.js';
import { readThings, tablesOf, tupu, tupuContext } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), rhythm = read(`${W}levels/rhythm.json`);
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const table = huiTable(book, rhythm);
const ctx = tupuContext({ reg, table, book, kits, tide: read(`${W}levels/tide.json`), rhythm, things: readThings(reg, (f) => read(`${W}${f}`)),
  ladder: read(`${W}ladder.json`), tasks: tablesOf(reg).taskFiles.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []),
  levels: read(`${W}levels.json`), fights: read(`${W}levels/kapai.json`) });
const view = tupu(ctx, { table, kits });
const cardsOf = (game) => [...view.games.prime.flatMap((s) => s.games), ...view.games.other].find((g) => g.id === game).cards;
const creatures = new Map(read(`${W}creatures.json`).creatures.map((c) => [c.id, c]));
const GAMES = ['shouqiang', 'sadoushou'];
const FREE = new Set(['qi-zero']);

function counted(game) {
  const B = kits[game].beasts;
  return (b) => typeof b === 'string' && B[b] && !B[b].boss && !B[b].person && !B[b].shoo && b !== 'leader'; // shoo: 阿禾's hens, shooed, never fought
}
function leadOf(game, level) {
  const B = kits[game].beasts, ok = counted(game), share = new Map();
  for (const w of level?.waves ?? []) {
    for (const [b, n] of game === 'shouqiang' ? w : w.beasts) {
      if (!ok(b)) continue;
      share.set(b, (share.get(b) ?? 0) + n * (game === 'shouqiang' ? B[b].hp : B[b].power ?? 1));
    }
  }
  return [...share].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

test('no beast leads three 图谱 cards running in 守墙关 or 撒豆布阵 (气·零 aside: only 野猪 is shown by then)', () => {
  for (const game of GAMES) {
    let run = [];
    for (const card of cardsOf(game)) {
      const lead = leadOf(game, kits[game].levels.find((l) => l.id === card.lv));
      const free = !lead || FREE.has(card.realm?.id);
      run = free ? [] : run.length && run[0].lead === lead ? [...run, { lead, k: card.k }] : [{ lead, k: card.k }];
      assert.ok(run.length < 3, `${game}: ${lead} leads cards ${run.map((r) => r.k).join(', ')} — swap one (tools/beast-swap.mjs)`);
    }
  }
});

test('every creature in their waves names its style: plain · speed · power · skill (火蛇, 蛫\'s fire, is none)', () => {
  for (const game of GAMES) {
    const ok = counted(game);
    const used = new Set(kits[game].levels.flatMap((l) => (l.waves ?? []).flatMap((w) => (game === 'shouqiang' ? w : w.beasts).map((u) => u[0]))).filter(ok));
    for (const b of [...used].filter((x) => creatures.has(x))) assert.ok(['plain', 'speed', 'power', 'skill'].includes(creatures.get(b)?.style), `${game}: ${b} has no style in creatures.json`);
  }
});
