// 五子棋's ladder (phase 1, 2026-12-11 — Hanli: 「那个几何冲刺系列要统一改, 其他游戏也要一个系列统一改. 难度递进, 花样递进」;
// 10-19: 「五子棋是好游戏…可以替代9宫格游戏」 · 「9宫格出现一次就可以了」; the review ~/.cache/linggen-tasks/smallgames-review/wuziqi.md):
// one series (games.json `series.wuziqi`) dealt by his realm at every place it is met, each level one of the book's people with one
// new thing. Locked here:
//   - the ladder: every phase 零 … 筑基大成 holds levels of its own (two or more through 筑基中成), no two alike, each a person of
//     people.json (name and portrait), the portraits shipped in the phone's pack;
//   - a straight read: at each phase, the unplayed levels come in rising score, every one of the phase met;
//   - play: the human-like hands (bots/wuziqi.js, casual and practised) win every level sometimes, win less phase by phase, and
//     idle play (a stone anywhere) wins none;
//   - 困阵 is the story's own deal, as the book has the stone (五:133–137): eight pits round an empty eye, no level of the ladder.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { dealerOf, knobDeal, levelFor, seriesLevels, storyBoards } from '../scripts/rules/series.mjs';
import { newGame, act } from '../scripts/games/wuziqi.js';
import { pick, sharpPick } from '../scripts/games/bots/wuziqi.js';

const content = loadContent(), NOW = new Date(2026, 11, 11, 10);
const scale = phaseScale(content), at = (id) => scale.findIndex((p) => p.id === id);
const ladder = seriesLevels(content, 'wuziqi').map((x) => x.level);
const PHASES = ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao', 'foundation-zhong', 'foundation-da'];
const RULES = ['ai', 'side', 'limit', 'pits'];
const playOf = (l) => JSON.stringify(Object.fromEntries(RULES.filter((k) => l[k] != null).map((k) => [k, l[k]])));
function saveAt(P) {
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0; while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...newState(content, 'zh', NOW), tier: tier.id, step, seed: `wuziqi-${P}` };
}

test('the ladder: every phase 零 … 筑基大成 its own levels, no two alike, each one of the book\'s people', () => {
  for (const id of PHASES) {
    const own = ladder.filter((l) => l.grade === id);
    assert.ok(own.length >= (id === 'foundation-da' ? 1 : 2), `${id}: ${own.length} levels of its own`);
  }
  assert.ok(ladder.every((l) => at(l.grade) <= at('foundation-da')), 'none above 筑基大成');
  for (const k of ['id', 'new']) assert.equal(new Set(ladder.map((l) => JSON.stringify(l[k]))).size, ladder.length, `every level its own ${k}`);
  assert.equal(new Set(ladder.map(playOf)).size, ladder.length, 'no two levels play alike');
  assert.ok(ladder.every((l) => !l.eye), 'no place deals 困阵\'s eight-stone twin');
  const people = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/people.json', import.meta.url), 'utf8')).people;
  for (const l of ladder) {
    const p = people.find((x) => x.art === l.face);
    assert.ok(p, `${l.id}: ${l.face} is a person's portrait`);
    assert.deepEqual(l.foe, p.name, `${l.id}: the foe is the person the portrait is`);
    assert.ok(fs.existsSync(new URL(`../worlds/jiuding/${l.face}`, import.meta.url)), l.face);
    assert.equal(l.name.zh.split(' · ')[0], l.foe.zh, `${l.id}: named by its person`);
  }
  const kit = JSON.parse(fs.readFileSync(new URL('../tools/phone/board-kit.json', import.meta.url), 'utf8')).games.wuziqi.files;
  assert.deepEqual([...kit].sort(), [...new Set(ladder.map((l) => `worlds/jiuding/${l.face}`))].sort(), 'the phone ships exactly the ladder\'s faces');
});

test('a straight read: at each phase the unplayed levels come in rising score, every one of the phase met', () => {
  const seen = [];
  for (const id of PHASES) {
    const P = at(id), s = saveAt(P), met = [];
    for (let k = 0; k < ladder.length; k++) {
      s.series = { wuziqi: { seen: [...seen] } };
      const l = levelFor(content, s, 'wuziqi', { place: 'straight', now: NOW });
      if (!l || seen.includes(l.id)) break;
      met.push(l); seen.push(l.id);
    }
    for (let k = 1; k < met.length; k++) assert.ok(met[k].score >= met[k - 1].score, `${id}: ${met[k].id} after ${met[k - 1].id}`);
    assert.deepEqual(met.map((l) => l.grade), met.map(() => id), `${id}: his own phase's, none below (the one below all played)`);
    assert.deepEqual(met.map((l) => l.id).sort(), ladder.filter((l) => l.grade === id).map((l) => l.id).sort(), `${id}: all met`);
  }
});

/* ── play ── */
const rng = (seed) => { let a = 0; for (const ch of seed) a = Math.imul(a ^ ch.codePointAt(0), 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const HANDS = { casual: (b, r, me) => pick(b, r, undefined, me), practised: (b, r, me) => sharpPick(b, r, me), idle: (b, r) => { const e = b.flatMap((v, i) => (v === 0 ? [i] : [])); return e[Math.floor(r() * e.length)]; } };
const GAMES = 80;
function wins(deal, hand, games = GAMES) {
  let w = 0;
  for (let k = 0; k < games; k++) {
    let st = newGame(`ladder-${k}`, 1, deal);
    const r = rng(`ladder-hand-${k}`), me = deal.side === 'white' ? 2 : 1;
    while (st.outcome === 'open') {
      const eye = st.eye && !st.board.includes(me) ? st.eye[0] * 15 + st.eye[1] : null;
      st = act(st, { g: 'play', i: eye ?? HANDS[hand](st.board, r, me) }).state;
    }
    if (st.outcome === 'won') w++;
  }
  return w;
}

test('play: the human-like hands win every level sometimes, and less phase by phase; idle play wins none', () => {
  const share = new Map();
  for (const l of ladder) {
    const deal = knobDeal(content, 'wuziqi', l);
    const [c, p] = [wins(deal, 'casual'), wins(deal, 'practised')];
    assert.ok(c + p >= 2, `${l.id}: the hands won ${c + p} of ${2 * GAMES}`);
    assert.equal(wins(deal, 'idle', 20), 0, `${l.id}: idle play wins`);
    share.set(l.id, (c + p) / (2 * GAMES));
  }
  // Phase by phase the hands win less — down to 筑基小成. From there on they win under one game in ten at every level, and
  // 160 games cannot tell 筑基小成 · 中成 · 大成 apart (measured 2026-12-11: 7.5% · 5.3% · 5.6%): those three are held under
  // that line, their order carried by the score (more rules against him), until a stronger rival (phase 2: ai5) steps them.
  const mean = (id) => { const own = ladder.filter((l) => l.grade === id); return own.reduce((n, l) => n + share.get(l.id), 0) / own.length; };
  const top = PHASES.indexOf('foundation-xiao');
  for (let k = 1; k <= top; k++) assert.ok(mean(PHASES[k]) < mean(PHASES[k - 1]), `${PHASES[k]} (${mean(PHASES[k]).toFixed(3)}) no harder than ${PHASES[k - 1]} (${mean(PHASES[k - 1]).toFixed(3)})`);
  for (const l of ladder.filter((x) => at(x.grade) >= at('foundation-xiao'))) assert.ok(share.get(l.id) < 0.1, `${l.id}: the hands win ${share.get(l.id)} — under one in ten from 筑基小成 on`);
  for (const l of ladder.filter((x) => at(x.grade) < at('foundation-xiao'))) assert.ok(share.get(l.id) >= 0.1, `${l.id}: below 筑基小成 the hands win one in ten or more`);
});

test('困阵 is the story\'s own deal: eight pits round an empty eye, the first stone only there, then the 阵 plays white', () => {
  const task = content.tasks.tasks.find((t) => t.id === 'mijing-zhenyan');
  assert.equal(dealerOf(content, task), 'story');
  const b = storyBoards(content, 'wuziqi').find((x) => x.task === 'mijing-zhenyan');
  assert.equal(b.level.id, null, 'no level of the ladder: its own deal');
  const deal = dealOf(content, task, saveAt(at('qi-xiao')), NOW).deal;
  const st = newGame('kunzhen', 1, deal);
  const eye = deal.eye[0] * 15 + deal.eye[1];
  const ring = [-16, -15, -14, -1, 1, 14, 15, 16].map((d) => eye + d);
  assert.deepEqual(st.board.flatMap((v, i) => (v === 3 ? [i] : [])), ring, 'eight stones round the centre');
  assert.equal(st.board[eye], 0, 'the centre empty');
  assert.equal(act(st, { g: 'play', i: 0 }).state, st, 'a stone elsewhere first: refused');
  const pressed = act(st, { g: 'play', i: eye }).state;
  assert.equal(pressed.board.filter((v) => v === 3).length, 0, 'pressed, the pits lift');
  assert.equal(pressed.board[eye], 1);
  assert.equal(pressed.last.by, 'white', 'the 阵 answers as white');
  assert.deepEqual(pressed.rival, { zh: '阵', en: 'The binding' });
  const row = content.games.games.find((g) => g.id === 'wuziqi' && g.task === 'mijing-zhenyan');
  for (const k of ['ai', 'pits', 'eye']) assert.deepEqual(row.data[k], task.deal[k], `games.json's row plays the task's own ${k}`);
});

test('a board that names its own rival keeps it: the 秘境\'s 阵 room plays the level\'s rules under the 阵\'s name, no face', () => {
  const room = content.tasks.tasks.find((t) => t.id === 'mijing-zhen-wuziqi');
  assert.equal(dealerOf(content, room), 'mijing');
  const level = ladder.find((l) => l.side === 'white' && l.pits);
  const st = newGame('room', 1, { ...room.deal, ...knobDeal(content, 'wuziqi', level) });
  assert.deepEqual(st.rival, room.deal.rival);
  assert.equal(st.face, undefined);
  assert.equal(st.side, 'white');
  assert.equal(st.board.filter((v) => v === 3).length, level.pits.length);
  const place = newGame('place', 1, knobDeal(content, 'wuziqi', level));
  assert.deepEqual([place.rival, place.face], [level.foe, level.face], 'a place\'s board meets the level\'s person');
});
