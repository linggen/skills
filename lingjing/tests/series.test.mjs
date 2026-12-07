// A small game's SERIES (rules/series.mjs, games.json `series`; Hanli 2026-12-06: 「越往后, 花样越多, 难度越高」 ·
// 「给小游戏每个关卡也加一个境界」 · 「确保玩家筑基中, 不至于抽到练气初的游戏, 太简单」): every level graded on the realm phases
// from the story, one decider dealing it at every place. The locks, generic over the registry — a series declared next is
// checked here by its row alone:
//   (a) every dealer × every phase × a fresh and a seasoned save: the level dealt is graded inside his window
//       (his phase or the one below; a 秘境 重 only raises the floor) and holds nothing the story has not shown him — or,
//       where that window is empty, nothing is dealt (`lv: null`, never an easier level);
//   (b) no task, happening or 秘境 deal of a series game carries its own level table (`lv` · `climb` · `daily_levels`,
//       a knob of its own), a story board's own level excepted;
//   (c) the story's anchors rise phase by phase (each phase's lowest score above the one below's) — or, for a series the
//       story meets too seldom, its declared `bands` rise, and every story board of the game grades at or below its scene;
//   (d) every level's `grade` and `score` are tools/series-grade.mjs's, recomputed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { fitWorld, newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { look, playTo } from '../scripts/rules.mjs';
import { timelineOf } from '../scripts/rhythm.mjs';
import { VERBS } from '../scripts/rules/verbs.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { dealable, happeningsOf } from '../scripts/rules/happenings.mjs';
import { dealerOf, elementsOf, levelFor, scenePhase, seriesLevels, seriesOf, seriesShut, seriesWon, storyBoards, taughtAt, tierFloor, windowOf } from '../scripts/rules/series.mjs';
import { gradesOf } from '../tools/series-grade.mjs';

const content = loadContent();
const NOW = new Date(2026, 11, 6, 10);
const GAMES = Object.keys(content.games.series ?? {});
const scale = phaseScale(content);
const phaseIdx = id => scale.findIndex(p => p.id === id);
const taskOf = id => content.tasks.tasks.find(t => t.id === id);
const order = Object.values(content.chapters).flatMap(c => Object.keys(c.scenes ?? {}));
const spine = (() => {
  const all = [];
  for (const c of Object.values(content.chapters)) for (const id of Object.keys(c.scenes ?? {})) if (scenePhase(content, id) >= 0) all.push({ id, chapter: c.id, phase: scenePhase(content, id) });
  return all;
})();
/* The first step of a phase (its tier and step). */
function stepOf(P) {
  const tier = content.ladder.tiers.find(t => t.id === scale[P].tier);
  for (let step = 0; step < tier.thresholds.length; step++) if (phaseAt(content, tier.id, step) === P) return { tier: tier.id, step };
  return null;
}
/* A save standing at the last scene of the book that stands in phase P, every scene before it behind him: fresh (no
   level of the series played but the story's he won on the way) or seasoned (every level of the window played). */
function saveAt(P, seasoned = false) {
  const i = spine.map(s => s.phase).lastIndexOf(P), at = spine[i];
  const done = spine.slice(0, i).map(s => s.id);
  const s = { ...newState(content, 'zh', NOW), ...stepOf(P), chapter: at.chapter, scene: at.id, done_scenes: done, seed: `series-${P}` };
  s.tasks = {};
  for (const g of GAMES) for (const b of storyBoards(content, g)) if (done.includes(b.scene)) s.tasks[b.task] = { status: 'done', period: 'once' };
  if (seasoned) s.series = Object.fromEntries(GAMES.map(g => [g, { seen: seriesLevels(content, g).map(x => x.level.id) }]));
  return s;
}
const reached = [...new Set(spine.map(s => s.phase))].sort((a, b) => a - b);

/* ── 气走经脉 (Hanli 2026-12-06, on it: 「可以，放进时辰小游戏」) ── */
test('气走经脉 has a level graded at every phase the book reaches; its story boards keep their own; its cut boards are dealt nowhere', () => {
  assert.ok(seriesOf(content, 'qimai'), '气走经脉 is a series');
  const graded = seriesLevels(content, 'qimai').map(({ level }) => phaseIdx(level.grade));
  for (const P of reached) assert.ok(graded.includes(P), `气走经脉: no level graded ${scale[P].id}`);
  assert.deepEqual(storyBoards(content, 'qimai').map(b => [b.task, b.level.id]), [['sleep-xisui', 'xisui'], ['shijie-tiandan', 'tiandan']]);
  for (const id of ['sleep-xisui', 'shijie-tiandan']) assert.equal(dealerOf(content, taskOf(id)), 'story', id);
  for (const id of ['halfyear-mirror', 'yaban-maizhen']) assert.equal(dealerOf(content, taskOf(id)), null, `${id}: cut, no scene row — no place deals it`);
  assert.equal(dealerOf(content, taskOf('waimen-tiaoxi')), 'place');
});

/* 外门晚课 (happenings.json waimen-wanke) at the 外门, 戌时, over a fortnight: the 时辰 its happening is lit and the game it
   deals there (Look's tray, as the page reads it). A save at the 外门 on his first day there (wm-ahe, the row's `after`: 洗髓
   comes in 石坳村, before 入门), 洗髓 behind him — and the same save with 洗髓 not behind him: nothing else differs, the same
   place, the same 时辰, the 观 open. */
const READING = (() => {
  const out = [], seen = new Set();
  for (const ch of Object.values(content.chapters)) for (const it of timelineOf(ch)) if (it.scene && !seen.has(it.scene)) { seen.add(it.scene); out.push({ chapter: ch.id, scene: it.scene }); }
  return out;
})();
function nearXisui(past) {
  const i = READING.findIndex(x => x.scene === 'wm-ahe') + 1, at = READING[i];
  // between scenes (`scene: null`), so Look leaves him where he stands, not at the next scene's place
  const s = { ...newState(content, 'zh', NOW), chapter: at.chapter, scene: null, place: 'waimen', seed: 'qimai-wanke', stamina: 100, stamina_at: NOW.toISOString() };
  s.done_scenes = READING.slice(0, i).map(x => x.scene).filter(id => past || id !== '00-sleep');
  s.tasks = past ? { 'sleep-xisui': { status: 'done', period: 'once' } } : {};
  return s;
}
function wanke(s) {
  const out = [];
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try {
    for (let d = 0; d < 14; d++) {
      const now = new Date(2026, 11, 6 + d, 20, 10), seen = look(structuredClone(s), content, { now, quests: [] });
      const lit = (seen.tray ?? []).find(e => e.happening === 'waimen-wanke');
      if (lit) out.push({ now, lit, deal: seen.tasks?.find(t => t.id === lit.task)?.deal ?? null });
    }
  } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  return out;
}
test('the 时辰\'s happenings: a save past 洗髓 is dealt 气走经脉 at the 外门\'s 晚课 — a level of its series, in his window', () => {
  const s = nearXisui(true), lit = wanke(s);
  assert.ok(lit.length, '外门晚课 is lit some evening in a fortnight');
  for (const { lit: e, deal } of lit) {
    assert.equal(e.task, 'waimen-tiaoxi');
    assert.equal(e.game, 'qimai');
    const L = seriesLevels(content, 'qimai').find(x => x.level.id === deal?.lv)?.level;
    assert.ok(L, `the deal is a level of the series: ${JSON.stringify(deal?.lv)}`);
    assert.ok(windowOf(content, s, 'qimai').levels.includes(L), `${L.id} (${L.grade}) is in his window`);
    assert.notEqual(L.id, 'xisui', 'not the story board he has just won');
  }
});
test('…and the same save with 洗髓 not yet behind him is never dealt it: 外门晚课 is not lit, nothing else differs', () => {
  assert.deepEqual(wanke(nearXisui(false)).map(x => x.lit.task), []);
});
test('won at 外门晚课: accepted, paid by its minutes, the level played — the next evening deals another', () => {
  // at 练气一层 (零层 pays nothing: no board does there — 巡山送信 neither)
  const s = { ...nearXisui(true), ...stepOf(phaseIdx('qi-xiao')) }, [first] = wanke(s), ctx = { now: first.now, quests: [] };
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try {
    const won = VERBS.win(s, content, ctx, { id: 'waimen-tiaoxi', stars: 3 });
    assert.equal(won.result.ok, true, JSON.stringify(won.result));
    const done = VERBS.task(won.state, content, ctx, { action: 'done', id: 'waimen-tiaoxi' });
    assert.equal(done.result.ok, true, JSON.stringify(done.result));
    assert.ok(done.result.paid?.progress > 0, 'paid, as any board');
    assert.ok(done.state.series?.qimai?.seen?.includes(first.deal.lv), `${first.deal.lv} played`);
    assert.equal(done.state.happen?.at?.['waimen-wanke'], first.now.toISOString(), 'the happening gone to');
    const next = wanke(done.state).find(x => x.now > first.now);
    assert.ok(next, 'lit again within the fortnight');
    assert.notEqual(next.deal.lv, first.deal.lv, 'another level');
  } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
});

test('气走经脉 as a place deals it: the level, in the place\'s own words, renders and is cleared by the bot at 10 ms and 50 ms', async () => {
  const qm = await import('../scripts/games/qimai.js');
  const { bot } = await import('../scripts/games/bots/qimai.js');
  const t = taskOf('waimen-tiaoxi');
  assert.equal(await qm.levelFor({ data: { lv: null, levels: [] } }), null, 'a deal of nothing is no level, never the ladder\'s first');
  for (const P of reached) for (const seasoned of [false, true]) {
    const deal = dealOf(content, t, saveAt(P, seasoned), NOW).deal, L = deal.levels?.[0];
    if (!L) continue;
    assert.equal(L.title, t.title, `${L.id}: the place's title`);
    assert.equal(L.say, undefined, `${L.id}: no story lines`);
    const clean = (st, lang) => { const h = qm.html(st, lang, 'q'); assert.doesNotMatch(h, /undefined|null|\[object Object\]/, `${L.id} ${lang}: ${st.phase}`); return h; };
    for (const lang of ['zh', 'en']) assert.match(clean(qm.newGame('t', 1, deal), lang), /g-qm-card/);
    for (const step of [10, 50]) {
      let s = qm.newGame('t', 1, deal);
      for (let ms = 0; ms < 120000 && !s.won; ms += step) {
        const a = bot(s, { lead: 0 }), want = a?.hold ? true : a?.release ? false : null;
        if (want != null && want !== s.holding && (s.phase === 'play' || (s.phase === 'ready' && want))) s = qm.act(s, { g: want ? 'hold' : 'release' }).state;
        s = qm.tick(s, step);
      }
      assert.ok(s.won && s.chas === 0, `${L.id} dealt at ${scale[P].id} at ${step} ms`);
      for (const lang of ['zh', 'en']) clean(s, lang);
    }
  }
});

test('(d) every level of a series carries the grade and score tools/series-grade.mjs gives it (run it when this fails)', () => {
  assert.ok(GAMES.includes('dash'), '几何冲刺 is a series');
  for (const g of GAMES) for (const l of gradesOf(content, g).levels) {
    assert.deepEqual(l.untaught, [], `${g} ${l.id}: elements the story never shows`);
    assert.equal(l.was.grade, l.grade, `${g} ${l.id}: grade stale — node tools/series-grade.mjs`);
    assert.equal(l.was.score, l.score, `${g} ${l.id}: score stale — node tools/series-grade.mjs`);
  }
});

test('(c) the story\'s anchors rise phase by phase (or the declared bands do, under every story board), and the story teaches the elements in the registry\'s order', () => {
  for (const g of GAMES) {
    const { anchors, story } = gradesOf(content, g), spec = seriesOf(content, g);
    assert.ok(anchors.length >= 2, g);
    for (let i = 1; i < anchors.length; i++) assert.ok(anchors[i].score > anchors[i - 1].score, `${g}: ${scale[anchors[i].phase].id} ${anchors[i].score} not above ${scale[anchors[i - 1].phase].id} ${anchors[i - 1].score}`);
    if (spec.bands) {
      assert.ok(anchors.every(a => a.phase >= 0), `${g}: every band a phase of the scale`);
      for (const b of story.filter(x => x.graded != null)) assert.ok(b.graded <= b.phase, `${g}: the story's ${b.task} (${b.score}) grades ${scale[b.graded].id}, above its scene's ${scale[b.phase].id}`);
    }
    if (!spec.elements) continue;
    const taught = [...taughtAt(content, g).keys()];
    assert.deepEqual(taught, spec.order.filter(k => taught.includes(k)), `${g}: taught in order`);
    for (const { level } of seriesLevels(content, g)) for (const k of elementsOf(spec, level)) assert.ok(spec.order.includes(k), `${g} ${level.id}: ${k} is declared`);
  }
});

test('every phase the book reaches deals at every series\' places — 几何冲刺 (graded by the story) three levels or more of the phase itself', () => {
  for (const g of GAMES) {
    const graded = seriesLevels(content, g).map(({ level }) => phaseIdx(level.grade));
    for (const P of reached) {
      assert.ok(graded.some(x => x >= Math.max(0, P - 1) && x <= P), `${g}: nothing to deal at ${scale[P].id}`);
      if (!seriesOf(content, g).bands) assert.ok(graded.filter(x => x === P).length >= 3, `${g}: ${scale[P].id} has ${graded.filter(x => x === P).length}`);
    }
  }
});

test('(b) no task, happening or 秘境 deal of a series game carries its own levels — a story board\'s own excepted', () => {
  for (const g of GAMES) {
    // the boards the series deals (a place, a 秘境 room); a board of the game outside its `rows` plays its own (格斗's 切磋)
    const tasks = content.tasks.tasks.filter(t => t.game === g && ['place', 'mijing'].includes(dealerOf(content, t)));
    assert.ok(tasks.length, g);
    for (const t of tasks) {
      for (const k of ['climb', 'climb_top', 'daily_levels']) assert.equal(t[k], undefined, `${t.id}: ${k}`);
      for (const k of ['lv', 'level', 'levels', 'depths', ...(seriesOf(content, g).knob ?? [])]) assert.equal(t.deal?.[k], undefined, `${t.id}: deal.${k}`);
      assert.equal(t.varies, true, `${t.id}: it varies by the series (pool.mjs boardVaries)`);
    }
    const ids = new Set(tasks.map(t => t.id));
    for (const h of happeningsOf(content)) for (const d of h.deals ?? []) if (ids.has(d.task)) for (const k of ['lv', 'level', 'levels']) assert.equal(d[k], undefined, `${h.id}: ${k}`);
    for (const d of content.mijing.deals.pool) if (ids.has(d.task)) for (const k of ['lv', 'level', 'ai', ...(seriesOf(content, g).knob ?? [])]) assert.equal(d[k], undefined, `秘境 ${d.id}: ${k}`);
    // A place's row names no level. Any other row may keep `data.level` only as the 游戏厅's anchor for one of ITS OWN
    // levels — the page reads the row's `data` there (arcade-board.js arcadeDeal: 心魔's chips, games/fighter.js pickLevel;
    // each 气走经脉 tile, games/qimai.js levelFor) — never a deal: a place's level is the series' (rules/look.mjs dealOf →
    // seriesDeal), a 秘境 room's too (rules/mijing.mjs mijingRow).
    const placed = new Set(tasks.filter(t => dealerOf(content, t) === 'place').map(t => t.id));
    const dealt = new Set(tasks.map(t => t.id)); // a row of a board the series does not deal (格斗's 切磋, 山门's 秦雁) plays its own
    for (const row of content.games.games.filter(r => r.id === g && !r.scene && (!r.task || dealt.has(r.task)))) {
      const named = row.data?.level ?? row.data?.lv;
      if (placed.has(row.task)) assert.equal(named, undefined, `${row.task}: a place's row names no level`);
      else if (named != null) assert.ok((row.levels ?? []).some(l => l.id === named), `${row.task ?? row.group}: its \`data.level\` ${named} is none of its own levels`);
      if (!row.task || placed.has(row.task)) for (const l of row.levels ?? []) assert.equal(l.after, undefined, `${l.id}: no gate of its own`);
    }
  }
});

/* The 秘境: one save in a run (as tests/mijing-deals.test.mjs), walked into a room dealt `deal` at 重 `n`. */
let RUN = null;
function roomLevel(base, deal, n) {
  if (!RUN) {
    process.env.LINGJING_STAMINA_LIMIT = '0';
    try { RUN = playTo(content, newState(content, 'zh', NOW), 'wm-yaban', { now: NOW }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  }
  const s = structuredClone(RUN);
  Object.assign(s, { tier: base.tier, step: base.step, done_scenes: base.done_scenes, tasks: { ...s.tasks, ...base.tasks }, series: base.series, seed: base.seed });
  s.place = 'shimen'; s.bag[content.mijing.key] = 3;
  const ctx = { now: NOW, quests: [] };
  const entered = VERBS.mijing(s, content, ctx, { action: 'enter', tier: 1, seed: `series-${n}` });
  assert.ok(entered.state, `the 秘境's door: ${JSON.stringify(entered.result)}`);
  let st = entered.state;
  const r = st.mijing.run;
  r.tier = n; r.at = '1a'; r.room = { id: '1a', kind: 'yao', phase: 'done' }; r.done = ['1a'];
  r.map.layers[1][0] = { ...r.map.layers[1][0], id: '2a', kind: deal.room, deal: deal.id };
  r.map.ways['1a'] = ['2a'];
  st = VERBS.mijing(st, content, ctx, { action: 'go', room: '2a' }).state;
  return st.mijing.run.room.board?.lv ?? null;
}

test('(a) every dealer × every phase × a fresh and a seasoned save: the level dealt is in his window and taught, or nothing where it is empty', () => {
  for (const g of GAMES) {
    const spec = seriesOf(content, g);
    const places = content.tasks.tasks.filter(t => t.game === g && dealerOf(content, t) === 'place');
    const rooms = content.mijing.deals.pool.filter(d => d.task && taskOf(d.task)?.game === g);
    assert.ok(places.length + rooms.length >= 1, `${g}: a place or a 秘境 room deals it`);
    const lvOf = id => seriesLevels(content, g).find(x => x.level.id === id)?.level;
    const inWindow = (s, id, floor, where, deal = null) => {
      if (!windowOf(content, s, g, floor).levels.length) { assert.equal(id ?? null, null, `${where}: an empty window deals nothing`); return 0; }
      const L = lvOf(id), P = phaseAt(content, s.tier, s.step), lo = Math.min(P, Math.max(0, P - 1, floor)), at = phaseIdx(L?.grade);
      assert.ok(L, `${where}: ${id} is a level of the series`);
      assert.ok(at >= lo && at <= P, `${where}: ${id} is ${L.grade}, his window ${scale[lo].id}…${scale[P].id}`);
      for (const k of elementsOf(spec, L)) assert.ok(s.done_scenes.includes(taughtAt(content, g).get(k)), `${where}: ${id}'s ${k} not yet shown him`);
      // a knob series' level reaches the page as its knob (rules/series.mjs knobDeal)
      if (deal) for (const k of spec.knob ?? []) assert.equal(deal[k], L[k], `${where}: ${id}'s ${k} on the deal`);
      return 1;
    };
    let dealt = 0, rooms_dealt = 0;
    for (const P of reached) for (const seasoned of [false, true]) {
      const s = saveAt(P, seasoned), where = n => `${g} ${scale[P].id} ${seasoned ? 'seasoned' : 'fresh'} ${n}`;
      for (const t of places) {
        const deal = dealOf(content, t, s, NOW).deal;
        if (!spec.levels) assert.equal(deal.levels.length, deal.lv == null ? 0 : 1, where(t.id));
        dealt += inWindow(s, deal.lv, -1, where(t.id), deal);
      }
      // The 秘境 from its door on (wm-hetan, 古五): every phase but 零层 (入门's 小周天 lifts him to 一层 before it opens) —
      // the save past the 重's door at his own realm, every 重.
      if (P === 0) continue;
      for (const d of rooms) for (const tier of content.mijing.tiers) {
        const idx = id => spine.findIndex(x => x.id === id), door = Math.max(idx(content.mijing.tiers[0].after), idx(tier.after)), here = idx(s.scene);
        const past = door > here ? { ...s, done_scenes: spine.slice(0, door + 1).map(x => x.id) } : s;
        const id = roomLevel(past, d, tier.n);
        rooms_dealt += inWindow(past, id, tierFloor(content, tier), where(`秘境 ${tier.n}重`));
      }
    }
    assert.ok(dealt >= reached.length * places.length, `${g}: every place deals at every phase the book reaches (${dealt})`);
    if (rooms.length) assert.ok(rooms_dealt > (reached.length - 1) * rooms.length, `${g}: the 秘境's rooms deal (${rooms_dealt})`);
  }
});

test('the deal: the unplayed first — his own phase, then the lowest score — the same one until it is won; then one a day, never twice running', () => {
  const g = 'dash', t = taskOf('shanmen-qingshen'), s = saveAt(phaseIdx('qi-da'));
  const { levels, P } = windowOf(content, s, g);
  const seen = new Set();
  let n = 0;
  for (;;) {
    const L = levelFor(content, s, g, { place: t.id, now: NOW });
    const fresh = levels.filter(l => !seen.has(l.id) && !storyBoards(content, g).some(b => b.level.id === l.id && s.tasks[b.task]));
    if (!fresh.length) break;
    assert.equal(levelFor(content, s, g, { place: t.id, now: new Date(2026, 11, 9) }).id, L.id, 'the same until won, whatever the day');
    const own = fresh.filter(l => phaseIdx(l.grade) === P), want = (own.length ? own : fresh).sort((a, b) => a.score - b.score || a.id.localeCompare(b.id))[0];
    assert.equal(L.id, want.id);
    const was = structuredClone(s);
    seriesWon(s, content, was, t, NOW);
    assert.ok(s.series.dash.seen.includes(L.id));
    seen.add(L.id);
    assert.ok(++n < 50);
  }
  assert.ok(n >= 2, 'a 大成 save has unplayed levels at 山门');
  let prev = null;
  const met = new Set();
  for (let d = 0; d < 30; d++) {
    const L = levelFor(content, s, g, { place: t.id, now: new Date(2026, 11, 10 + d) });
    assert.notEqual(L.id, prev, `day ${d}`); prev = L.id; met.add(L.id);
  }
  assert.equal(met.size, levels.length, 'every one of the window comes round');
});

test('never a thing before the story shows it: no wind gate before 09-jiuge though 中成 opens in 古五; the 重 raises the floor, never past his phase', () => {
  const s = saveAt(phaseIdx('qi-zhong'));
  s.done_scenes = s.done_scenes.slice(0, s.done_scenes.indexOf('09-jiuge'));
  s.done_scenes = s.done_scenes.filter(id => order.indexOf(id) >= 0);
  const gate = taughtAt(content, 'dash').get('gate');
  assert.equal(gate, '09-jiuge');
  for (const l of windowOf(content, s, 'dash').levels) assert.ok(!elementsOf(seriesOf(content, 'dash'), l).includes('gate'), l.id);
  // a deep 重 at a low phase: his phase only, never above
  const low = saveAt(phaseIdx('qi-xiao')), deep = [...content.mijing.tiers].sort((a, b) => tierFloor(content, b) - tierFloor(content, a))[0];
  assert.ok(tierFloor(content, deep) > phaseIdx('qi-xiao'));
  const w = windowOf(content, low, 'dash', tierFloor(content, deep));
  assert.equal(w.lo, w.P);
  assert.ok(w.levels.length && w.levels.every(l => l.grade === 'qi-xiao'));
});

test('an empty window: the place sits out of the draw (happenings, the 山门\'s hosting, the 秘境\'s map) and Look deals it no level', () => {
  const s = saveAt(phaseIdx('foundation-xiao'));
  const high = { ...s, ...stepOf(phaseIdx('foundation-da')) };
  assert.equal(levelFor(content, high, 'dash', { place: 'shanmen-qingshen', now: NOW }), null);
  for (const id of ['shanmen-qingshen', 'xunshan-songxin', 'mijing-xian-dash']) assert.equal(seriesShut(content, high, taskOf(id), { now: NOW }), true, id);
  const h = happeningsOf(content).find(x => (x.deals ?? []).some(d => d.task === 'xunshan-songxin'));
  assert.ok(!dealable(content, high, h, 'mac', undefined, null, NOW).some(d => d.task === 'xunshan-songxin'));
  assert.ok(dealable(content, s, h, 'mac', undefined, null, NOW).some(d => d.task === 'xunshan-songxin'), 'at 筑基小成 it deals');
  assert.deepEqual(dealOf(content, taskOf('xunshan-songxin'), high, NOW).deal.levels, []);
});

test('a save from before the series: its 山门 climb (`climb.dash`) is those layouts played; the story boards he won count as played', () => {
  const s = { ...saveAt(phaseIdx('qi-da')), climb: { dash: 3, chaifang: 2 } };
  const fit = fitWorld(s, content);
  assert.deepEqual(fit.series.dash.seen, ['shanmen-1', 'shanmen-2', 'shanmen-3']);
  assert.deepEqual(fit.climb, { chaifang: 2 }, 'another game\'s climb untouched');
  assert.deepEqual(fitWorld(fit, content).series, fit.series, 'once');
  const won = storyBoards(content, 'dash').filter(b => s.tasks[b.task]).map(b => b.level.id);
  assert.ok(won.length > 5);
  const first = levelFor(content, { ...s, series: {} }, 'dash', { place: 'x', now: NOW });
  assert.ok(first && !won.includes(first.id), `${first?.id}: a story level he won is not dealt as new`);
});

test('a series whose levels live in a kit\'s bundle (`from`: 砸寨\'s 柴房) copies their numbers as the build has them', async () => {
  const fs = await import('node:fs');
  for (const g of GAMES.filter(x => seriesOf(content, x).from)) {
    const built = new Map(JSON.parse(fs.readFileSync(new URL(`../${seriesOf(content, g).from}`, import.meta.url), 'utf8')).levels.filter(l => l.key).map(l => [l.key, l]));
    for (const { level } of seriesLevels(content, g)) {
      const b = built.get(level.id);
      assert.ok(b, `${g} ${level.id}: a level of the build`);
      assert.deepEqual([level.weasels, level.blocks, level.shots], [b.weasels.length, b.blocks, b.shots.length], `${g} ${level.id}: as built (cd tools/zhazhai && npm run build, then copy)`);
    }
  }
});

test('every series that replaced a practice climb carries an old save\'s rungs as played (`climb_were`), once', () => {
  for (const g of GAMES.filter(x => seriesOf(content, x).climb_were)) {
    const were = seriesOf(content, g).climb_were, ids = new Set(seriesLevels(content, g).map(x => x.level.id));
    for (const id of were) assert.ok(ids.has(id), `${g}: ${id} is a level of the series`);
    const fit = fitWorld({ ...saveAt(phaseIdx('qi-da')), climb: { [g]: 2 } }, content);
    assert.deepEqual(fit.series[g].seen, were.slice(0, 2), g);
    assert.equal(fit.climb[g], undefined, `${g}: the old count gone`);
  }
});

test('a board dealt nothing refuses to open (games/mount.js dealtNothing — asked by the story page, the phone, and dash\'s own mount), never the first level instead', async () => {
  const { dealtNothing, nothingBoard, refuseNothing } = await import('../scripts/games/mount.js');
  const dash = await import('../scripts/games/dash.js');
  assert.equal(dealtNothing({ lv: null, levels: [] }), true);
  assert.equal(dealtNothing({ lv: null }), true, 'a knob series\' deal of nothing');
  assert.equal(dealtNothing({}), false, 'a deal naming no level is the page\'s own (the 游戏厅, a story board)');
  assert.equal(dealtNothing({ lv: 'wuziqi-ai2', ai: 2 }), false);
  assert.equal(dealtNothing(undefined), false);
  // what Look hands a place with an empty window is exactly that
  const high = { ...saveAt(phaseIdx('foundation-xiao')), ...stepOf(phaseIdx('foundation-da')) };
  assert.equal(dealtNothing(dealOf(content, taskOf('shanmen-qingshen'), high, NOW).deal), true);
  assert.equal(await dash.levelFor({ data: { lv: null, levels: [] } }), null, 'dash never falls back to its ladder\'s first');
  const kids = [], doc = { createElement: () => ({}) }, box = { ownerDocument: doc, replaceChildren: (...c) => kids.splice(0, kids.length, ...c) };
  assert.deepEqual(await refuseNothing(box, 'zh'), { won: false, left: true });
  assert.ok(kids[0].textContent.length <= 20, 'one short line');
  assert.deepEqual(await dash.mount(box, { data: { lv: null, levels: [] }, lang: 'en' }), { won: false, left: true });
  assert.equal(nothingBoard(dash).meta.beat, 'mount', 'a refusal is hosted as a mount-only board (beat-host.js mountOnly)');
});

test('a market\'s notice never asks for a board that sits out for him (rules/errands.mjs noticeTargets): at 结丹, past every 五子棋 rival, no notice names it', async () => {
  const { noticeAt } = await import('../scripts/rules/errands.mjs');
  const markets = Object.values(content.places).flatMap(doc => doc.places).filter(p => p.has?.shop);
  let boards = 0;
  for (const tier of ['foundation', 'core']) for (const m of markets) for (let d = 0; d < 20; d += 1) {
    const now = new Date(NOW.getTime() + d * 86400000), s = { ...newState(content, 'zh', now), scene: null, seed: `notice-${d}`, tier, step: 0, place: m.id, quests: {} };
    const n = noticeAt(content, s, now), need = n?.need?.[0];
    if (need?.kind !== 'board') continue;
    boards += 1;
    assert.ok(!seriesShut(content, s, content.tasks.tasks.find(t => t.id === need.task), { now }), `${tier} ${m.id} day ${d}: ${need.task} sits out for him, yet asked`);
  }
  assert.ok(boards > 0, 'some board notices were posted');
});

test('every host that deals a board asks dealtNothing first: the story page\'s place boards and 传闻 steps, the phone', async () => {
  const fs = await import('node:fs');
  const body = (file, head) => { const src = fs.readFileSync(new URL(`../scripts/${file}`, import.meta.url), 'utf8'), i = src.indexOf(head); assert.ok(i >= 0, `${file}: ${head}`); return src.slice(i, src.indexOf('\n}\n', i)); };
  for (const [file, head] of [['lingjing.js', 'function dealtBoard('], ['lingjing.js', 'function taleBoard('], ['games/phone/host.js', 'async function mountBoard(']]) {
    assert.match(body(file, head), /dealtNothing\(/, `${file} ${head}: refuses a deal of nothing (games/mount.js)`);
  }
});

test('心魔 (格斗, met only in its 秘境 room): every phase it declares holds a level of its own; fresh saves at different phases, each at its 重\'s door, are dealt different shadows; 切磋 and 山门\'s 秦雁 stay their own bouts', () => {
  const g = 'fighter', spec = seriesOf(content, g), room = content.mijing.deals.pool.find(d => d.task === 'mijing-xinmo');
  assert.equal(room.lv, undefined, 'the 秘境 deal names no level: the series deals it');
  for (const id of ['qiecuo', 'shanmen-qinyan']) assert.equal(dealerOf(content, taskOf(id)), null, `${id}: not a 心魔 place`);
  assert.equal(dealerOf(content, taskOf('mijing-xinmo')), 'mijing');
  assert.deepEqual(storyBoards(content, g), [], 'the story\'s bouts are other foes: none anchors it (`story: false`)');
  // a level graded at every phase it declares (练气零层 … 筑基大成), every reached phase among them
  const graded = seriesLevels(content, g).map(({ level }) => phaseIdx(level.grade));
  const declared = Object.keys(spec.bands).map(phaseIdx);
  for (const P of [...new Set([...declared, ...reached])]) assert.ok(graded.includes(P), `心魔: no level graded ${scale[P].id}`);
  // each phase the 秘境 is met at (as (a): 一层 on), a fresh save past the door: the shadow dealt is of his own phase,
  // and no two phases are dealt the same one — in the first 重 and in the deepest 重 on the book
  const met = reached.filter(P => P >= 1), byPhase = new Map();
  const ends = [content.mijing.tiers[0], content.mijing.tiers.filter(t => tierFloor(content, t) >= 0).at(-1)];
  for (const P of met) {
    const s = saveAt(P), idx = id => spine.findIndex(x => x.id === id), here = idx(s.scene);
    for (const tier of ends) {
      const door = Math.max(idx(content.mijing.tiers[0].after), idx(tier.after));
      const past = door > here ? { ...s, done_scenes: spine.slice(0, door + 1).map(x => x.id) } : s;
      const lv = roomLevel(past, room, tier.n), L = seriesLevels(content, g).find(x => x.level.id === lv)?.level;
      assert.equal(phaseIdx(L?.grade), P, `${scale[P].id} 重${tier.n}: ${lv} is ${L?.grade}, not his own phase`);
      if (tier === ends[0]) byPhase.set(P, lv);
    }
  }
  assert.equal(new Set(byPhase.values()).size, met.length, `one shadow dealt at several phases: ${JSON.stringify([...byPhase])}`);
  // each 重's door, a save standing at its own phase: the doors at different phases deal different shadows
  const doors = new Map();
  for (const tier of content.mijing.tiers) {
    const f = tierFloor(content, tier);
    if (f < 1 || doors.has(f)) continue;
    doors.set(f, roomLevel(saveAt(f), room, tier.n));
  }
  assert.ok(doors.size >= 2, 'the 重 open at more than one phase');
  assert.equal(new Set(doors.values()).size, doors.size, `two 重 doors deal the same shadow: ${JSON.stringify([...doors])}`);
});

test('a series never plays one level twice: no two of its levels are the same but for their words (太鼓\'s 四击头 · 庙会鼓 · 急急风 once copied the story\'s strips)', () => {
  const WORDS = new Set(['id', 'grade', 'score', 'title', 'name', 'say', 'end', 'book', 'story', 'ready', 'won', 'lines', 'how', 'hint']);
  const plays = l => JSON.stringify(Object.fromEntries(Object.entries(l).filter(([k]) => !WORDS.has(k)).sort(([a], [b]) => a.localeCompare(b))));
  // (a kit's levels kept in its bundle — 砸寨's — are copied here as counts only, their yards the bundle's)
  for (const g of GAMES.filter(x => !seriesOf(content, x).from)) {
    const seen = new Map();
    for (const { level } of seriesLevels(content, g)) {
      const key = plays(level);
      assert.ok(!seen.has(key), `${g}: ${level.id} plays as ${seen.get(key)} does`);
      seen.set(key, level.id);
    }
  }
  const charts = seriesLevels(content, 'taiko').map(x => x.level.chart);
  assert.equal(new Set(charts).size, charts.length, '太鼓: no chart twice');
});
