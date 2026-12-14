// 抚琴 (games/fuqin.js): Piano Tiles on osu!mania's rules. The windows are osu!'s, a tune reads from 简谱, every level is
// won clean by a steady hand and lost by one that never plays or mashes every lane, and every note it plays sounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { act, barsOf, chartOf, clockOf, gradeOf, ladderOf, meta, newGame, readTune, tick, windowsOf, windsOf, LANES } from '../scripts/games/fuqin.js';
import crypto from 'node:crypto';
import { resolve } from '../scripts/games/kit/sound.js';
import { bot } from '../scripts/games/bots/fuqin.js';
import { playOnce } from '../tools/board-bots.mjs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const REG = read('../worlds/jiuding/games.json');
const SOUNDS = read('../scripts/games/kit/audio/sounds.json');
const LEVELS = ladderOf(REG);
// the story's own levels (a row with a `task`): off the ladder, held to the same hands
const STORY = REG.games.filter((g) => g.id === 'fuqin' && g.task).flatMap((g) => g.levels);

/* A player: presses (and releases) in time order, the run stepped 8 ms a frame between them, as a page's frames go. */
function play(level, inputs) {
  const s = newGame('', 1, { levels: [level] });
  const queue = [...inputs].sort((a, b) => a.at - b.at);
  let q = 0;
  while (s.phase === 'play') {
    tick(s, 8);
    while (q < queue.length && queue[q].at <= s.clock && s.phase === 'play') act(s, queue[q++]);
    if (s.clock > s.endAt + 5000) break;
  }
  return s;
}
const rand = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
/* A steady hand: each key within ±`spread` ms of its note; a long tile held to its end. */
function hand(level, spread, seed = 7) {
  const r = rand(seed), out = [];
  for (const n of chartOf(level)) {
    const at = n.t + (r() * 2 - 1) * spread;
    out.push({ g: 'press', lane: n.lane, at });
    out.push({ g: 'release', lane: n.lane, at: n.hold ? n.end + 20 : at + 60 });
  }
  return out;
}

test('the windows are osu!mania\'s (ManiaHitWindows): OD 0 · 5 · 10, floored + 0.5; ease widens them', () => {
  assert.deepEqual(windowsOf({ od: 0 }), { good: 64.5, ok: 151.5, miss: 188.5 });
  assert.deepEqual(windowsOf({ od: 5 }), { good: 49.5, ok: 136.5, miss: 173.5 });
  assert.deepEqual(windowsOf({ od: 10 }), { good: 34.5, ok: 121.5, miss: 158.5 });
  assert.ok(windowsOf({ od: 0, ease: 1.3 }).good > 80, 'the first level is wide');
  const w = windowsOf({ od: 5 });
  assert.equal(gradeOf(w, 40), 'good');
  assert.equal(gradeOf(w, -100), 'ok');
  assert.equal(gradeOf(w, 160), 'miss');
  assert.equal(gradeOf(w, -300), null, 'a press long before a note is not for it');
});

test('a tune reads from 简谱: octaves, beams, dots, holds and rests', () => {
  const n = readTune("1 2_3_ 5' 6,. 7_ - 0 1", 60);
  assert.deepEqual(n.map((x) => x.midi), [60, 62, 64, 79, 57, 71, 60]);
  assert.deepEqual(n.map((x) => x.len), [1, 0.5, 0.5, 1, 1.5, 1.5, 1]);
  assert.deepEqual(n.map((x) => x.beat), [0, 1, 1.5, 2, 3, 4.5, 7]);
  assert.throws(() => readTune('8'), /cannot read/);
});

test('the ladder: level 1 is slow, taps only and wide; holds and tempo climb after', () => {
  assert.ok(LEVELS.length >= 3);
  const [one, ...rest] = LEVELS;
  assert.equal(one.holds, false);
  assert.ok(one.bpm <= 64 && one.fall >= 2400);
  assert.ok(rest.some((l) => l.holds), 'long tiles come later');
  for (let k = 1; k < LEVELS.length; k += 1) assert.ok(LEVELS[k].fall <= LEVELS[k - 1].fall, `${LEVELS[k].id} falls no slower than the one before`);
  for (const l of LEVELS) {
    const c = chartOf(l);
    assert.ok(c.length >= 20, l.id);
    // a long tile's lane is not struck again while it is held
    for (const h of c.filter((n) => n.hold)) assert.ok(!c.some((n) => n !== h && n.lane === h.lane && n.t > h.t - 1 && n.t < h.end + 100), `${l.id}: lane ${h.lane} is free while held`);
    assert.ok(new Set(c.map((n) => n.lane)).size === LANES, `${l.id}: all four lanes play`);
  }
});

for (const level of [...LEVELS, ...STORY]) {
  test(`${level.id}: a steady hand wins it clean (3★); a loose one still wins; one that never plays or mashes loses`, () => {
    const clean = play(level, hand(level, 25));
    assert.equal(clean.phase, 'won', `${level.id}: clean ${JSON.stringify(clean.counts)}`);
    assert.equal(clean.stars, 3, JSON.stringify(clean.counts));
    assert.equal(clean.counts.miss + clean.counts.wrong, 0);
    const loose = play(level, hand(level, 110, 3));
    assert.equal(loose.phase, 'won', `${level.id}: loose ${JSON.stringify(loose.counts)} hp ${loose.hp}`);
    assert.ok(loose.stars < 3);
    assert.equal(play(level, []).phase, 'failed', 'never pressing loses');
    const mash = [];
    for (let at = 0; at < chartOf(level).at(-1).end; at += 70) for (let lane = 0; lane < LANES; lane += 1) mash.push({ g: 'press', lane, at }, { g: 'release', lane, at: at + 30 });
    assert.equal(play(level, mash).phase, 'failed', 'mashing every lane loses (a wrong note costs)');
  });
}

test('a long tile: let go early and it breaks; held to its end it finishes', () => {
  const level = LEVELS.find((l) => l.holds);
  const c = chartOf(level), h = c.find((n) => n.hold);
  const s = newGame('', 1, { levels: [level] });
  const early = c.filter((n) => n.t < h.t);
  for (const n of early) { while (s.clock < n.t) tick(s, 4); act(s, { g: 'press', lane: n.lane, at: n.t }); act(s, { g: 'release', lane: n.lane, at: n.t + 40 }); }
  while (s.clock < h.t) tick(s, 4);
  act(s, { g: 'press', lane: h.lane, at: h.t });
  tick(s, 100);
  act(s, { g: 'release', lane: h.lane, at: s.clock });
  assert.equal(s.res[h.i].head, 'good');
  assert.equal(s.res[h.i].tail, 'miss', 'let go long before its end');
});

test('every note any level plays sounds its own pitch, and the drone too', () => {
  assert.equal(meta.id, 'fuqin');
  for (const l of [...LEVELS, ...STORY]) {
    for (const n of chartOf(l)) {
      const r = resolve(SOUNDS, 'fuqin', 'note', String(n.midi));
      assert.equal(r?.sounds[0], `qin.${n.midi}`, `${l.id}: note ${n.midi}`);
      assert.equal(r.min, 0, 'a note is never dropped for coming close after another');
    }
    if (l.drone != null) assert.equal(resolve(SOUNDS, 'fuqin', 'drone', String(l.drone))?.sounds[0], `qin.${l.drone}`);
  }
});

test('a story level: off the 游戏厅\'s ladder, the human-like bot (board-bots.mjs) wins each 17 times in 20 or more, and one who never presses loses', () => {
  for (const l of STORY) {
    assert.ok(!LEVELS.some((x) => x.id === l.id), `${l.id} is not on the ladder`);
    const won = Array.from({ length: 20 }, (_, n) => playOnce({ newGame, act, tick }, bot, { seed: `story-${n}`, deal: { levels: [l] } }).won).filter(Boolean).length;
    assert.ok(won >= 17, `${l.id}: ${won}/20`);
    assert.equal(play(l, []).phase, 'failed', `${l.id}: idle`);
  }
});

/* The 古 line's two boards never step back (rhythm p1, 2026-12-12; review fuqin.md § 3.2): 一片叶子 (第七回) brings the story's
   first holds, 纸雀儿 (第八回) is a tune of its own (2026-12-13; 竹影 in three-four on 12-12, 送别 before) — quicker, judged
   tighter, with holds, its leaps crossing the lanes; and every level says what it brings (`new`, both languages). The grades themselves are tools/series-grade.mjs's. */
test('the story\'s qin climbs: 一片叶子 brings holds, 纸雀儿 is harder still and no ladder tune\'s replay; each level says what it brings', () => {
  const byId = Object.fromEntries(STORY.map((l) => [l.id, l]));
  const [leaf, sparrow] = [byId['yezi-qin'], byId['zhique-qin']];
  assert.ok(leaf.holds && chartOf(leaf).some((n) => n.hold), '一片叶子 has held tiles');
  assert.ok(sparrow.holds && chartOf(sparrow).some((n) => n.hold), '纸雀儿 has held tiles');
  assert.ok(sparrow.bpm > leaf.bpm && sparrow.od > leaf.od, '纸雀儿 is quicker and tighter than 一片叶子');
  assert.ok(sparrow.score > leaf.score, `纸雀儿 ${sparrow.score} over 一片叶子 ${leaf.score}`);
  // 2026-12-13 (Hanli 「都按你建议」, row 614XRqwZkK): a score of its own — no ladder level plays its tune, and it climbs past
  // the 竹影 replay it played on 12-12 (score 1.701, od 3)
  for (const l of LEVELS) assert.notEqual(sparrow.tune, l.tune, `纸雀儿 plays no ladder tune (${l.id})`);
  assert.ok(sparrow.score > 1.701 && sparrow.od > 3, `纸雀儿 harder than the 竹影 it played: ${sparrow.score}, od ${sparrow.od}`);
  assert.equal(sparrow.grade, 'qi-da', '纸雀儿 stays 练气大成, its scene\'s');
  const lanes = chartOf(sparrow).map((n) => n.lane), leaps = lanes.filter((x, k) => k && Math.abs(x - lanes[k - 1]) >= 2).length;
  assert.ok(leaps >= lanes.length / 6, `纸雀儿 leaps across the lanes, east to west: ${leaps} of ${lanes.length}`);
  for (const l of [...LEVELS, ...STORY]) assert.ok(l.new?.zh && l.new?.en, `${l.id}: its new thing, both languages`);
  for (let k = 1; k < LEVELS.length; k += 1) assert.notEqual(LEVELS[k].new.zh, LEVELS[k - 1].new.zh, `${LEVELS[k].id}: a new thing of its own`);
});

/* 2026-11-03 (Hanli: 「这个弹琴游戏好像有bug, 后面弹就对不上了, 无法成功」): a key was drawn up from its note, 124 px tall, so it lay
   on the bridge ~540 ms while only ~200 of them counted — struck as it lay there (Piano Tiles' way), a run broke at ~20%.
   Now what lies on the bridge is what may be struck: hands aimed at the key as drawn win, wherever on it they aim. */
import { tileSpan, LINE_Y } from '../scripts/games/fuqin.js';

const ALL = REG.games.filter((g) => g.id === 'fuqin').flatMap((g) => g.levels);
const gapIn = (chart, n) => { const a = chart.find((m) => m.lane === n.lane && m.t > n.t); return a ? a.t - n.t : 1e9; };

test('a perfect hand gets every note 良 on every level, the ladder\'s and the story\'s, to the end of the tune', () => {
  for (const lv of ALL) {
    const s = play(lv, hand(lv, 0));
    assert.equal(s.phase, 'won', lv.id);
    assert.equal(s.counts.good, s.judged, `${lv.id}: ${JSON.stringify(s.counts)}`);
  }
});

test('a tap key lies on the bridge only while it may be struck: from the near edge of 良 to the far edge of 可', () => {
  for (const lv of ALL) {
    const w = windowsOf(lv), v = LINE_Y / (lv.fall || 2000), chart = chartOf(lv);
    for (const n of chart.filter((x) => !x.hold)) {
      const sp = tileSpan(w, n, gapIn(chart, n), v);
      assert.ok(sp.below <= w.good + 1e-9 && sp.above <= w.ok + 1e-9, `${lv.id} #${n.i}: ${JSON.stringify(sp)}`);
      assert.ok((sp.below + sp.above) * v >= 45, `${lv.id} #${n.i}: still a key to see`);
    }
  }
});

test('hands aimed at the key as drawn win: at its first touch of the bridge, at its middle, or anywhere on it (±60 ms)', () => {
  for (const lv of ALL.filter((l) => !l.holds)) {
    const w = windowsOf(lv), v = LINE_Y / (lv.fall || 2000), chart = chartOf(lv), r = rand(11);
    const aims = { first: (sp) => -sp.below, middle: (sp) => (sp.above - sp.below) / 2, anywhere: (sp) => -sp.below + r() * (sp.below + sp.above) };
    for (const [name, aim] of Object.entries(aims)) {
      const inputs = chart.flatMap((n) => {
        const at = n.t + aim(tileSpan(w, n, gapIn(chart, n), v)) + (r() * 2 - 1) * 60;
        return [{ g: 'press', lane: n.lane, at }, { g: 'release', lane: n.lane, at: at + 60 }];
      });
      const s = play(lv, inputs);
      assert.equal(s.phase, 'won', `${lv.id}, aimed at the key's ${name}: ${JSON.stringify(s.counts)}`);
    }
  }
});

/* 瞿老's 「不知道往哪边刮」 (2026-12-14; Hanli 2026-12-13 「都按你建议」, row 614XRqwZkK): a level's `tempo` turns its speed at given
   beats, through one clock (clockOf). A tune at one speed plays exactly as before the clock came: the twelve levels that were
   there then are pinned — their charts and their drones, to the ms (captured from the code before clockOf). */
const PINNED = {
  'xishan-1': '4541c1f63862be08', 'moli-1': 'cf8d99279104e491', songbie: '27eca22844163892', zhuying: '8550be3b9cc3b52a',
  xishan: '96b6a42a14005148', 'moli-2': 'b3da7dd8ce844b02', 'zhuying-kuai': 'd720aace2548d665', 'xishan-kuai': '27521fd1d4c799c7',
  'moli-kuai': 'c70c6ffd23d49551', 'jin-zhizhen-qin': '02dc3d4a0574a313', 'yezi-qin': '0fa6eccb746a0769', 'zhique-qin': '47f2a6d4c266b757',
};
test('a tune at one speed plays as it did before `tempo` came: the twelve levels\' charts and drones are pinned', () => {
  for (const [id, hash] of Object.entries(PINNED)) {
    const l = ALL.find((x) => x.id === id);
    assert.ok(l, `${id} is still a level`);
    assert.equal(l.tempo, undefined, `${id} keeps one speed`);
    const c = chartOf(l);
    assert.equal(crypto.createHash('sha256').update(JSON.stringify([c, barsOf(l, c)])).digest('hex').slice(0, 16), hash, `${id}: its chart or drone moved`);
    assert.deepEqual(windsOf(l), [], `${id}: no wind line`);
  }
  // an empty `tempo`, or one that names the speed it already has, changes no note's time
  const z = ALL.find((x) => x.id === 'zhique-qin'), times = (l) => chartOf(l).map((n) => [n.t, n.end]);
  assert.deepEqual(times({ ...z, tempo: [] }), times(z));
  assert.deepEqual(times({ ...z, tempo: [{ at: 16, bpm: z.bpm }] }), times(z));
});

test('the clock: one speed is beats × 60000 / bpm; a `tempo` turns it at its beats, and back again; a bad one throws', () => {
  const one = clockOf({ bpm: 120 });
  assert.equal(one.ms(8), 4000);
  assert.equal(one.beat(4000), 8);
  assert.deepEqual(one.turns, []);
  const c = clockOf({ bpm: 120, tempo: [{ at: 8, bpm: 60 }, { at: 4, bpm: 240 }] }); // read in beat order
  assert.deepEqual([c.ms(4), c.ms(6), c.ms(8), c.ms(10)], [2000, 2500, 3000, 5000]);
  for (const b of [0, 3, 4, 7.5, 8, 11]) assert.ok(Math.abs(c.beat(c.ms(b)) - b) < 1e-9, `beat ${b} there and back`);
  assert.deepEqual(c.turns.map((x) => [x.at, x.ms, x.bpm, x.was]), [[4, 2000, 240, 120], [8, 3000, 60, 240]]);
  assert.throws(() => clockOf({ bpm: 100, tempo: [{ at: 0, bpm: 90 }] }), /fuqin tempo/);
  assert.throws(() => clockOf({ bpm: 100, tempo: [{ at: 4, bpm: 0 }] }), /fuqin tempo/);
});

test('不知道往哪边刮: its one new thing is the wind turning — more than once, each way, on a bar line, a line seen before it', () => {
  const lv = STORY.find((l) => l.id === 'fengxiang-qin'), sparrow = STORY.find((l) => l.id === 'zhique-qin');
  assert.ok(lv, 'the board\'s level');
  assert.match(lv.new.zh, /风向变/);
  // only the change of speed is new: every other field is one the qin already plays (no field the 纸雀儿 lacks but `tempo`)
  assert.deepEqual(Object.keys(lv).filter((k) => !(k in sparrow)), ['tempo']);
  const turns = clockOf(lv).turns;
  assert.ok(turns.length >= 3, `the wind turns ${turns.length} times`);
  assert.ok(turns.some((x) => x.bpm > x.was) && turns.some((x) => x.bpm < x.was), 'it turns both ways');
  const gaps = [0, ...turns.map((x) => x.at)].map((a, k, all) => (all[k + 1] ?? Infinity) - a);
  assert.ok(new Set(gaps.slice(0, -1)).size > 1, 'not every stretch the same length: no turn on a fixed count');
  const bars = readTune(lv.tune, lv.key).bars;
  for (const x of turns) {
    assert.ok(bars.includes(x.at), `a turn at beat ${x.at} stands on a bar line`);
    assert.ok(Math.abs(x.bpm - x.was) >= 12, `a turn you can feel: ${x.was} → ${x.bpm}`);
  }
  // each turn falls as a line, from the top of the lanes, `fall` ms before its beat reaches the bridge; the drone marks its bar
  const s = newGame('', 1, { levels: [lv] }), c = chartOf(lv);
  assert.equal(s.winds.length, turns.length);
  for (const w of s.winds) {
    assert.ok(w.t - lv.fall > 0, 'the line is on the screen before the bar it turns');
    assert.ok(s.bars.includes(w.t), 'the drone sounds on the turn');
    assert.ok(c.some((n) => n.t >= w.t), 'notes follow the turn');
  }
  // harder than 纸雀儿 by score, the window and its opening speed (arcade-rhythm's CLIMB reads the opening `bpm`), its scene's realm
  assert.ok(lv.score > sparrow.score && lv.od > sparrow.od && lv.bpm >= sparrow.bpm, `${lv.score} od ${lv.od} bpm ${lv.bpm}`);
  assert.equal(lv.grade, 'qi-da', '练气大成, 09-qulao\'s');
});
