// 气走经脉 (games/qimai.js, Hanli 10-19): the breath kit — hold to rise, let go to sink, a 气 bead
// along a meridian channel. Its levels are games.json's `qimai` rows; each is proved here by its bot
// at a 10 ms and a 50 ms clock, by a human-like hand (tools/board-bots.mjs's 200 ms reaction), and
// never by doing nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as qm from '../scripts/games/qimai.js';
import { bot, simulate, HANDS } from '../scripts/games/bots/qimai.js';
import { playModule } from '../tools/board-bots.mjs';
import { loadContent } from '../scripts/content.mjs';
import { fitWorld, newState } from '../scripts/state.mjs';
import { look } from '../scripts/rules.mjs';
import { playedTasks } from './played.mjs';

const reg = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8'));
const rows = reg.games.filter((g) => g.id === 'qimai');
const ladder = qm.ladderOf(reg);
/* The story boards the kit keeps: task → level. Hanli 2026-12-09: 「先只保留2个把」 — the other 25 levels (and the three
   today boards the 今 line replaced) are deleted from the registry, the story's tasks and the 时辰's happenings. */
const STORY = {
  // 2026-10-27 (Hanli: 「调息的不太好玩, 能换成geometry dash那种蹦着躲避障碍的吗」 · 「现在的调息留2个就好」): two story boards keep the
  // breath — 洗髓 (00-sleep, the first night of the 吐纳经 and the pill) and 恬惔虚无 (09-shijie, the night before the
  // breakthrough on the cliff); every other 调息 board is 夺路 now (tests/dash.test.mjs), its level here in the 游戏厅 only.
  'sleep-xisui': 'xisui', 'shijie-tiandan': 'tiandan' };
const tasks = playedTasks(['world', 'h08', 'h11'].flatMap((f) => JSON.parse(fs.readFileSync(new URL(`../worlds/jiuding/tasks/${f}.json`, import.meta.url), 'utf8')).tasks));

/** Played to the end by `policy(state)` (true = hold), on a `step` ms clock. */
function play(level, policy, { step = 10, limit = 120000, seed = 't' } = {}) {
  let s = qm.newGame(seed, 1, { levels: [level] }), t = 0;
  while (t < limit && !s.won) {
    const want = policy(s, t);
    if (want != null && want !== s.holding && (s.phase === 'play' || (s.phase === 'ready' && want))) s = qm.act(s, { g: want ? 'hold' : 'release' }).state;
    s = qm.tick(s, step);
    t += step;
  }
  return s;
}
const perfect = (s) => { const a = bot(s, { lead: 0 }); return a?.hold ? true : a?.release ? false : null; };

test('the rows: two levels, one row each, the two the story plays, in the 躲避障碍 type with 夺路; the other 25 are gone', () => {
  assert.deepEqual(rows.map((r) => r.task), ['sleep-xisui', 'shijie-tiandan']);
  const ids = new Set();
  for (const r of rows) {
    assert.equal(r.mechanic, '躲避障碍');
    assert.equal(r.levels?.length, 1, `${r.data?.level}: one level a row`);
    assert.equal(r.data?.level, r.levels[0].id);
    assert.ok(r.name?.zh && r.name?.en, `${r.data.level}: a tile name`);
    assert.equal(STORY[r.task], r.data.level, `${r.task}: its level`);
    assert.ok(!ids.has(r.data.level)); ids.add(r.data.level);
    const L = r.levels[0];
    assert.ok(L.len >= 1500 && L.path?.length >= 2 && L.say?.zh && L.book?.zh && L.say?.en && L.book?.en, L.id);
    const secs = L.len / (L.speed ?? 90);
    assert.ok(secs >= 18 && secs <= 45, `${L.id}: ${secs.toFixed(0)} s a run`);
  }
  assert.equal(reg.games.find((g) => g.id === 'dash')?.mechanic, rows[0].mechanic, '调息 and 夺路 are one type');
  // the 25 levels of the arcade-only ladder, the story's three 今 boards the 今 line replaced, and the old ones: none left in any row
  const gone = ['renzi', 'feather', 'shuitong', 'yiquan', 'jingluo', 'sanbai', 'duanlei', 'tieshua', 'wotui', 'xisi', 'maizhen', 'danjiao', 'shouhuan', 'qianshui', 'sangzi', 'celing', 'zhoutian', 'xirang', 'cangxi', 'tama', 'shendun', 'qianmi', 'faqiu', 'dark', 'lastshot', 'chongmai', 'daimai', 'dazhoutian', 'mirrortongpu', 'leafsui', 'leafding', 'qiajue', 'wind'];
  for (const old of gone) assert.ok(!reg.games.some((g) => g.id === old || (g.id === 'qimai' && g.data?.level === old)), `${old}: deleted`);
  assert.ok(!reg.groups.some((g) => g.id === 'qimai'), 'no group of its own');
  assert.ok(!reg.series.qimai, 'no series: two boards the story plays, nothing dealt by realm');
  assert.equal(ladder.length, rows.length);
});

test('the story: each board the kit took keeps its task id, marks and pay; its row is the one that names it', () => {
  for (const [id, level] of Object.entries(STORY)) {
    const t = tasks.find((x) => x.id === id);
    assert.equal(t.game, 'qimai', id);
    const row = rows.find((r) => r.task === id);
    assert.equal(row?.data.level, level, `${id}: the row naming it`);
    const L = row.levels[0];
    // the level's stars name the task's grades, and only grades the task keeps
    if (t.marks) for (const k of [1, 2, 3]) assert.ok(Object.hasOwn(t.marks, L.grades?.[k]), `${id}: ★${k} → ${L.grades?.[k]}`);
    assert.ok(!reg.games.some((g) => g.id !== 'qimai' && g.task === id), `${id}: one row owns it`);
  }
  // no other task deals this game: every board that did is deleted with its level (a save holding one lets it go, state.mjs fitWorld)
  assert.deepEqual(tasks.filter((x) => x.game === 'qimai').map((x) => x.id).sort(), Object.keys(STORY).sort());
  // the page lays it on its own mount (its frame loop), not the 50 ms html redraw
  assert.equal(qm.meta.beat, 'mount');
});

test('every level its own: layout, signature element, look (tint · ink · trail · glyph) and title; the climb in `n` is the story order', () => {
  const looks = new Set(), glyphs = new Set(), shapes = new Set();
  for (const L of ladder) {
    assert.ok(L.title?.zh && L.title?.en, `${L.id}: a title card`);
    for (const k of ['tint', 'ink', 'trail']) assert.match(L.look?.[k] ?? '', /^#[0-9a-f]{6}$/i, `${L.id}: look.${k}`);
    looks.add(L.look.tint); glyphs.add(L.look.glyph); shapes.add(JSON.stringify(L.path));
    const html = qm.html(qm.newGame('t', 1, { levels: [L] }), 'zh', 'q');
    assert.match(html, /--qm-tint:#/);
    assert.match(html, /g-qm-card/);
  }
  assert.equal(looks.size, ladder.length, 'a tint each');
  assert.equal(glyphs.size, ladder.length, 'a glyph each');
  assert.equal(shapes.size, ladder.length, 'a channel each');
  assert.equal(new Set(ladder.map((l) => l.n)).size, ladder.length, 'a place in the climb each');
});

test('a turning wind (`flip`) and a heart that keeps no time (`jitter`) — both seeded, the same at 10 ms and 50 ms', () => {
  const L = { id: 'x', len: 2000, speed: 90, path: [[0, 110], [2000, 110]], width: [[0, 60]], currents: [{ from: 100, to: 1900, push: 120, flip: 700 }], heart: [{ from: 100, to: 1900, beat: 600, kick: 40, jitter: 0.4 }] };
  const s = qm.newGame('f', 1, { levels: [L] });
  s.startAt = 0; s.clock = 100; assert.equal(qm.flipOf(s, L.currents[0]), 1);
  s.clock = 800; assert.equal(qm.flipOf(s, L.currents[0]), -1);
  const breaths = (st, t) => Math.floor(t / 500) % 2 === 0;
  const a = play(L, breaths, { step: 10, limit: 12000 }), b = play(L, breaths, { step: 50, limit: 12000 });
  assert.ok(Math.abs(a.y - b.y) < 1e-6, `${a.y} vs ${b.y}`);
  const beats = (seed) => { let st = qm.newGame(seed, 1, { levels: [L] }), at = [], last = null; for (let t = 0; t < 12000 && !st.won; t += 10) { const w = perfect(st); if (w != null && w !== st.holding && (st.phase === 'play' || w)) st = qm.act(st, { g: w ? 'hold' : 'release' }).state; st = qm.tick(st, 10); if (st.beat && st.beat !== last) { last = st.beat; at.push(Math.round(st.beat.at)); } } return at; };
  const gaps = beats('j').filter((_, i) => i % 2 === 0).map((v, i, arr) => (i ? v - arr[i - 1] : null)).filter(Boolean);
  assert.ok(gaps.length >= 3 && new Set(gaps).size > 1, `beats come early or late: ${gaps}`);
});

test('every element a level declares is taught in it, once, with a ring and a line', () => {
  for (const L of ladder) {
    const s = qm.newGame('t', 1, { levels: [L] });
    const kinds = s.lessons.map((l) => l.kind);
    for (const [k, list] of [['gate', L.gates], ['current', L.currents], ['wave', L.waves], ['heart', L.heart], ['gold', L.gold], ['dark', L.dark], ['rock', L.rocks], ['orb', L.orbs], ['shield', L.shields], ['slow', L.slows]]) {
      if (list?.length) assert.ok(kinds.includes(k), `${L.id}: ${k} taught`);
    }
    assert.equal(new Set(kinds).size, kinds.length);
    for (const k of kinds) assert.ok(qm.ELEMENTS[k].teach.zh && qm.ELEMENTS[k].teach.en);
    const end = play(L, perfect);
    assert.deepEqual([...end.taught].sort(), [...kinds].sort(), `${L.id}: each lesson shown on the way`);
  }
});

for (const L of ladder) {
  test(`${L.id}: the bot clears it at a 10 ms and a 50 ms clock alike`, () => {
    for (const step of [10, 50]) {
      const s = play(L, perfect, { step });
      assert.ok(s.won, `${L.id} at ${step} ms: x ${Math.round(s.x)} of ${L.len}, ${s.chas} 岔气`);
      assert.equal(s.chas, 0, `${L.id} at ${step} ms: no 岔气`);
      assert.ok(s.stars >= 2, `${L.id} at ${step} ms: ★${s.stars}`);
    }
  });
}

test('a human-like hand (200 ms reaction, tools/board-bots.mjs) clears every level within five tries (the late ones take it a few)', () => {
  const mod = { meta: qm.meta, newGame: qm.newGame, act: qm.act, tick: qm.tick };
  for (const L of ladder) {
    const r = playModule(mod, bot, { tries: 5, deal: { levels: [L] }, limit: 150000 });
    assert.ok(r.won, `${L.id}: ${JSON.stringify(r.runs.map((x) => x.ms))}`);
  }
});

test('idle never wins: the bead sinks, three walls, and stays lost — at 10 ms and 50 ms', () => {
  for (const L of ladder) for (const step of [10, 50]) {
    const s = play(L, () => null, { step, limit: 60000 });
    assert.equal(s.won, false, L.id);
    assert.equal(s.chas, 1, `${L.id}: ${s.chas} 岔气`);
    assert.equal(s.phase, 'lost');
    assert.ok(s.x < L.len * 0.5, `${L.id}: got to ${Math.round(s.x)}`);
  }
});

test('the world steps at a fixed 1/60 s: the same breaths at a 10 ms and a 50 ms clock land the bead in the same place', () => {
  const L = ladder[0];
  const breaths = (s, t) => Math.floor(t / 600) % 2 === 0; // in 0.6 s, out 0.6 s
  const a = play(L, breaths, { step: 10, limit: 6000 }), b = play(L, breaths, { step: 50, limit: 6000 });
  assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6, `${a.x},${a.y} vs ${b.x},${b.y}`);
});

test('a wall costs one 气; the third is 岔气 — stays lost until a fresh retry', () => {
  const L = { id: 't-gate', len: 1800, speed: 90, path: [[0, 110], [1800, 110]], width: [[0, 46]], gates: [{ x: 700, gap: 34, name: { zh: '心口', en: 'The heart' } }, { x: 1300, gap: 34, name: { zh: '丹田', en: 'The field' } }] };
  const s = play(L, perfect, { limit: 1 });
  // carry the bead past the first 关 by hand, then let it fall
  let st = qm.newGame('w', 1, { levels: [L] });
  const gate = [...L.gates].sort((a, b) => a.x - b.x)[0];
  let t = 0;
  while (st.x < gate.x + qm.GATE_HALF + 20 && t < 120000) { const w = perfect(st); if (w != null && w !== st.holding && (st.phase === 'play' || w)) st = qm.act(st, { g: w ? 'hold' : 'release' }).state; st = qm.tick(st, 10); t += 10; }
  assert.ok(st.cps[st.cp].gate, 'the 关 is the checkpoint now');
  if (st.holding) st = qm.act(st, { g: 'release' }).state;
  const seen = [];
  for (let k = 0; k < 600 && st.phase !== 'cha'; k++) { st = qm.tick(st, 10); if (!seen.includes(st.qi)) seen.push(st.qi); }
  assert.equal(st.phase, 'cha');
  assert.deepEqual(seen, [3, 2, 1, 0]);
  assert.equal(qm.act(st, { g: 'hold' }).refused, true, 'a press while the breath is broken is refused (the page rings it)');
  for (let k = 0; k < 100 && st.phase === 'cha'; k++) st = qm.tick(st, 10);
  assert.equal(st.phase, 'lost');
  st = qm.act(st, { g: 'restart' }).state;
  assert.equal(st.phase, 'ready');
  assert.equal(st.x, 0);
  assert.equal(st.qi, qm.QI);
  assert.equal(st.touches, 0);
  assert.ok(s);
});

test('stars: through · no wall · the gold thread kept; a clean, even run is ★3; 从头 resets and is refused at the start', () => {
  const L = ladder[0];
  const s = play(L, perfect);
  assert.equal(s.won, true);
  assert.equal(s.touches, 0);
  assert.ok(qm.goldKept(s), `gold ${qm.goldShare(s)}`);
  assert.equal(s.stars, 3);
  assert.equal(s.grade, 'even');
  const fresh = qm.newGame('r', 1, { levels: [L] });
  assert.equal(qm.act(fresh, { g: 'restart' }).refused, true);
  let m = qm.act(fresh, { g: 'hold' }).state;
  m = qm.tick(m, 2000);
  assert.ok(m.x > 0);
  m = qm.act(m, { g: 'restart' }).state;
  assert.equal(m.x, 0);
  assert.equal(m.phase, 'ready');
});

test('the climb: 洗髓 is the first night — a casual hand mostly wins it but not clean; 恬惔虚无 is a practised hand\'s — by the hand fitted to the live casual one', () => {
  const runs = (L, hand, n) => Array.from({ length: n }, (_, i) => simulate(L, HANDS[hand], { seed: `c${i}`, limit: 90000 }));
  const by = Object.fromEntries(ladder.map((L) => [L.id, L]));
  const xisui = runs(by.xisui, 'live', 12);
  assert.ok(xisui.filter((r) => r.won).length >= 8, 'xisui: a casual hand wins it most times');
  assert.ok(xisui.some((r) => r.chas > 0), 'xisui: but not without a 岔气');
  assert.ok(xisui.every((r) => r.stars < 3), 'xisui: ★3 is not a casual hand\'s');
  for (const L of ladder) assert.ok(runs(L, 'practised', 4).every((r) => r.won), `${L.id}: practised`);
  const cost = (L) => runs(L, 'live', 8).reduce((a, r) => a + r.chas + (r.won ? 0 : 5), 0);
  assert.ok(cost(by.tiandan) > cost(by.xisui), `the later night costs more: ${cost(by.tiandan)} vs ${cost(by.xisui)}`);
});

test('the page: mount() on the contract, its own css, Space and a pointer both breathe', () => {
  const src = fs.readFileSync(new URL('../scripts/games/qimai.js', import.meta.url), 'utf8');
  assert.equal(typeof qm.mount, 'function');
  assert.match(src, /e\.code !== 'Space'/);
  assert.match(src, /'pointerdown'/);
  assert.match(src, /g-tapink is-no/, 'a refused press rings the shared refusal');
  assert.ok(fs.existsSync(new URL('../scripts/games/qimai.css', import.meta.url)));
  const html = qm.html(qm.newGame('h', 1, { levels: [ladder[0]] }), 'zh', 'qmx');
  assert.match(html, /data-g-hold/);
  assert.match(html, /class="g-qm-wall" data-side="top"/);
  assert.match(html, /data-g="restart"/);
  assert.doesNotMatch(html, /data-g="again"/, 'the idle hand of play-human taps "again"');
});

/* Things in the channel (Hanli 10-27: 「调息的游戏出现很多次, 每次都一样…增加障碍物, 道具, 增加趣味」). */
const straight = (extra = {}) => ({ id: 't-things', len: 1600, speed: 90, path: [[0, 110], [1600, 110]], width: [[0, 46], [1600, 46]], ...extra });
const hold = (s, on) => (on !== s.holding && (s.phase === 'play' || (s.phase === 'ready' && on)) ? qm.act(s, { g: on ? 'hold' : 'release' }).state : s);
/** Keep the bead level at `y` (a steady hand), on a 10 ms clock, until x passes `to`. */
function ride(s, y, to) { while (!s.won && s.x < to && s.clock < 120000) { s = hold(s, s.y + 0.3 * s.vy > y); s = qm.tick(s, 10); } return s; }

test('a stone costs a 气 as a wall does, and the bead is put back out on the side it came from; over or under it costs nothing', () => {
  const L = straight({ rocks: [{ x: 400, off: 0 }] });
  let s = ride(qm.newGame('t', 1, { levels: [L] }), 110, 500);
  assert.equal(s.touches, 1, 'straight into the stone');
  assert.equal(s.qi, qm.QI - 1);
  s = ride(qm.newGame('t', 1, { levels: [L] }), 110 - 24, 500);
  assert.equal(s.touches, 0, 'over it');
  assert.equal(s.lessons.find((l) => l.kind === 'rock')?.x, 400);
});

test('a pearl gives a 气 back (never past three); a guard takes the next knock whole; a calm slows the channel for its while', () => {
  const L = straight({ rocks: [{ x: 300, off: 0 }], orbs: [{ x: 600, off: 0 }], shields: [{ x: 800, off: 0 }], slows: [{ x: 1100, off: 0, ms: 2000 }], speed: 90 });
  let s = ride(qm.newGame('t', 1, { levels: [L] }), 110, 400);
  assert.equal(s.qi, qm.QI - 1);
  s = ride(s, 110, 650);
  assert.equal(s.qi, qm.QI, 'the pearl gave it back');
  assert.equal(s.picked.orbs, 1);
  s = ride(s, 110, 850);
  assert.equal(s.guard, true);
  while (s.guard && s.clock < 60000) s = qm.tick(hold(s, false), 10); // let it sink to the floor
  assert.equal(s.guard, false, 'the guard took the knock');
  assert.equal(s.qi, qm.QI, 'and nothing was lost');
  assert.equal(s.touches, 1, 'the one knock counted is the stone\'s');
  s = ride(s, 110, 1110);
  assert.ok(qm.speedNow(s) < 90 * 0.6, 'calm: slowed');
  const x0 = s.x;
  s = qm.tick(hold(s, false), 500);
  assert.ok(s.x - x0 < 90 * 0.5 * 0.6, 'half a second goes about half as far');
  s = qm.tick(s, 2500);
  assert.equal(qm.speedNow(s), 90, 'and it wears off');
});

test('retry after 岔气 restores pickups and removes the guard', () => {
  const L = straight({ orbs: [{ x: 300, off: 0 }], shields: [{ x: 350, off: 0 }] });
  let s = ride(qm.newGame('t', 1, { levels: [L] }), 110, 400);
  assert.equal(s.got.orbs[0], true);
  assert.equal(s.guard, true);
  while (s.chas === 0 && s.clock < 60000) s = qm.tick(hold(s, false), 10); // idle: walls till 岔气
  s = qm.tick(s, 1000);
  assert.equal(s.phase, 'lost');
  s = qm.act(s, { g: 'restart' }).state;
  assert.equal(s.got.orbs[0], false, 'the pearl is there again');
  assert.equal(s.guard, false);
});

test('a save that holds a deleted 调息 board — done, offered, kept, its 晚课 happening, its series — loads and looks without a throw', () => {
  const content = loadContent(), now = new Date(2026, 11, 9, 10);
  const s = { ...newState(content, 'zh', now), chapter: '00-waimen', scene: null, place: 'waimen' };
  s.tasks = { 'halfyear-mirror': { status: 'done', period: 'once' }, 'waimen-tiaoxi': { status: 'done', period: 'day' }, 'jin-qianmi': { status: 'offered' }, 'yaban-maizhen': { status: 'offered' } };
  s.happen = { at: { 'waimen-wanke': now.toISOString() } };
  s.series = { qimai: { seen: ['feather', 'xisui'] } };
  s.kept = [{ task: 'jin-faqiu', game: 'qimai' }];
  const fit = fitWorld(s, content);
  assert.ok(!Object.hasOwn(fit.tasks, 'jin-qianmi') && !Object.hasOwn(fit.tasks, 'yaban-maizhen'), 'an offered board that is gone is let go');
  assert.ok(look(structuredClone(fit), content, { now, quests: [] }));
});
