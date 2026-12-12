// 五子棋's ladder (phase 1 2026-12-11, phase 2 2026-12-12 — Hanli: 「那个几何冲刺系列要统一改, 其他游戏也要一个系列统一改. 难度递进, 花样递进」;
// 10-19: 「五子棋是好游戏…可以替代9宫格游戏」 · 「9宫格出现一次就可以了」; the review ~/.cache/linggen-tasks/smallgames-review/wuziqi.md):
// one series (games.json `series.wuziqi`) dealt by his realm at every place it is met, each level one of the book's people with one
// new thing. Locked here:
//   - the ladder: every phase 零 … 筑基大成 holds two levels of its own or more, no two alike, each a person of people.json (name
//     and portrait), the portraits shipped in the phone's pack;
//   - the rules (phase 2; Hanli 12-06: 「越往后, 花样越多, 难度越高」): a level's `rules` name what it plays, each rule first met at
//     a level that brings it alone, none graded below that one;
//   - a straight read: at each phase, the unplayed levels come in rising score, every one of the phase met;
//   - play: the grades are the human-like hands' measure (tools/wuziqi-sweep.json, read by tools/series-grade.mjs; a 习题 by its
//     depth); the table is the code's (a few games of each replayed here), every level and story board in it, the hands win
//     every level sometimes and the rivals less phase by phase, and idle play (a stone anywhere) wins none;
//   - 困阵 is the story's own deal, as the book has the stone (五:133–137): eight pits round an empty eye, no level of the ladder.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { dealerOf, knobDeal, levelFor, seriesLevels, storyBoards } from '../scripts/rules/series.mjs';
import { newGame, act, think, answer } from '../scripts/games/wuziqi.js';
import { PUZZLES } from '../scripts/games/wuziqi-puzzles.js';
import { HANDS } from '../scripts/games/bots/wuziqi.js';
import { dealKey, outcomesOf, readTable, shareOf } from '../tools/wuziqi-sweep.mjs';

const content = loadContent(), NOW = new Date(2026, 11, 11, 10);
const scale = phaseScale(content), at = (id) => scale.findIndex((p) => p.id === id);
const ladder = seriesLevels(content, 'wuziqi').map((x) => x.level);
const PHASES = ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao', 'foundation-zhong', 'foundation-da'];
const spec = content.games.series.wuziqi;
function saveAt(P) {
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0; while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...newState(content, 'zh', NOW), tier: tier.id, step, seed: `wuziqi-${P}` };
}

test('the ladder: every phase 零 … 筑基大成 its own levels, no two alike, each one of the book\'s people', () => {
  for (const id of PHASES) {
    const own = ladder.filter((l) => l.grade === id);
    assert.ok(own.length >= 2, `${id}: ${own.length} levels of its own`);
  }
  assert.ok(ladder.every((l) => at(l.grade) <= at('foundation-da')), 'none above 筑基大成');
  for (const k of ['id', 'new']) assert.equal(new Set(ladder.map((l) => JSON.stringify(l[k]))).size, ladder.length, `every level its own ${k}`);
  assert.equal(new Set(ladder.map((l) => dealKey(knobDeal(content, 'wuziqi', l)))).size, ladder.length, 'no two levels play alike');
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

test('the rules: a level\'s `rules` name what it plays; each first met alone, at a level none of its others is graded below', () => {
  for (const l of ladder) {
    const rules = l.rules ?? [];
    assert.deepEqual(rules, spec.order.filter((k) => rules.includes(k)), `${l.id}: its rules, each once, in the order`);
    assert.equal(rules.includes('clock'), Number(l.clock) > 0, `${l.id}: 'clock' ⇔ seconds a move`);
    const kinds = [...new Set((l.puzzles ?? []).map((id) => PUZZLES.find((p) => p.id === id)?.kind))];
    assert.ok(kinds.every(Boolean), `${l.id}: every puzzle in the table`);
    assert.deepEqual(rules.filter((k) => k === 'vcf' || k === 'vct'), kinds, `${l.id}: 'vcf' · 'vct' ⇔ its puzzles' kind`);
    if (l.puzzles) assert.equal(new Set(l.puzzles.map((id) => PUZZLES.find((p) => p.id === id).n)).size, 1, `${l.id}: its puzzles one depth`);
  }
  for (const k of spec.order) {
    const holders = ladder.filter((l) => l.rules?.includes(k));
    assert.ok(holders.length, `${k}: a level plays it`);
    const first = holders[0];
    assert.deepEqual(first.rules, [k], `${first.id} brings ${k} alone`);
    for (const l of holders) assert.ok(at(l.grade) >= at(first.grade), `${l.id} (${l.grade}) is graded below ${first.id}, which brings ${k}`);
  }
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
const table = readTable();
const rowOf = (deal) => table.rows[dealKey(deal)];
const REPLAY = 2; // games of each hand replayed against the code, a level

test('play: the measure is the code\'s — every level and story board in the table, its first games replayed move for move', () => {
  for (const l of ladder) assert.ok(rowOf(knobDeal(content, 'wuziqi', l)), `${l.id}: measured — node tools/wuziqi-sweep.mjs --write`);
  for (const b of storyBoards(content, 'wuziqi')) assert.ok(rowOf(b.level), `${b.task}: measured`);
  for (const l of ladder) {
    const deal = knobDeal(content, 'wuziqi', l), row = rowOf(deal);
    for (const h of HANDS) assert.equal(outcomesOf(deal, h, REPLAY), row.outcomes[h].slice(0, REPLAY), `${l.id} ${h}: the table was measured by other code — node tools/wuziqi-sweep.mjs --write`);
  }
});

test('play: the hands win every level sometimes, and less phase by phase; idle play wins none', () => {
  const share = new Map(ladder.map((l) => [l.id, shareOf(rowOf(knobDeal(content, 'wuziqi', l)))]));
  for (const l of ladder) assert.ok(share.get(l.id) > 0, `${l.id}: the hands never won`);
  // A 习题 is graded by its depth, not the hands (tools/series-grade.mjs PUZZLE_SCORE): a hand wins one all or never by how
  // deep it reads, so the phases are compared by the rivals.
  const mean = (id) => { const own = ladder.filter((l) => l.grade === id && !l.puzzles); return own.reduce((n, l) => n + share.get(l.id), 0) / own.length; };
  for (let k = 1; k < PHASES.length; k++) assert.ok(mean(PHASES[k]) < mean(PHASES[k - 1]), `${PHASES[k]} (${mean(PHASES[k]).toFixed(3)}) no harder than ${PHASES[k - 1]} (${mean(PHASES[k - 1]).toFixed(3)})`);
  // A stone anywhere (a 习题 takes threats only: proved there, tests/wuziqi-puzzles.test.mjs).
  for (const l of ladder.filter((x) => !x.puzzles)) {
    const deal = knobDeal(content, 'wuziqi', l);
    for (let k = 0; k < 6; k++) {
      let st = newGame(`ladder-${k}`, 1, deal);
      const r = rng(`ladder-idle-${k}`);
      for (let n = 0; st.outcome === 'open' && n < 240; n++) {
        const empty = st.board.flatMap((v, i) => (v === 0 ? [i] : []));
        const next = act(st, { g: 'play', i: empty[Math.floor(r() * empty.length)] }).state;
        st = next.wait ? answer(next, think(next)) : next; // a 禁手 tap: refused and marked, the next stone elsewhere
      }
      assert.notEqual(st.outcome, 'won', `${l.id}: idle play won`);
    }
  }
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
