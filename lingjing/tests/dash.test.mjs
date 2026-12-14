// 几何冲刺 (games/dash.js; Hanli 10-27: 「调息的不太好玩, 能换成geometry dash那种蹦着躲避障碍的吗」): the classic one-button
// auto-runner on famidash's cube physics (MIT), its levels games.json's `dash` rows — each proved by its bot at a 10 ms and a
// 50 ms clock, by a human-like hand (tools/board-bots.mjs's 200 ms reaction), and never by doing nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as d from '../scripts/games/dash.js';
import { bot } from '../scripts/games/bots/dash.js';
import { playModule } from '../tools/board-bots.mjs';
import { loadContent } from '../scripts/content.mjs';
import { cellLevelOf, storyCells } from '../scripts/story-cell.mjs';

const reg = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8'));
const ladder = d.ladderOf(reg);
const content = loadContent();

function play(L, policy, { step = 10, limit = 200000 } = {}) {
  let s = d.newGame('t', 1, { levels: [L] }), t = 0;
  while (t < limit && !s.won) {
    const a = policy(s);
    if (a?.hold) s = d.act(s, { g: 'hold' }).state; else if (a?.release) s = d.act(s, { g: 'release' }).state;
    else if (a?.g) s = d.act(s, a).state; // the chase's slide
    s = d.tick(s, step); t += step;
  }
  return s;
}
const perfect = (s) => bot(s, { lead: 0 });
const flat = (things, extra = {}) => ({ id: 't', speed: 'normal', bpm: 120, len: 24, things, ...extra });

test('famidash\'s cube, on our 20-unit tile: its speeds, jump, gravity, fall cap, pad and orb, a 15/16-tile cube', () => {
  const k = d.TILE / 16;
  assert.equal(d.SPEEDS.normal, 166.0181582 * k);
  assert.equal(d.JUMP, 333.75 * k);
  assert.equal(d.GRAV, 1504.6875 * k);
  assert.equal(d.MAXFALL, 360 * k);
  assert.equal(d.SIZE, 15 * k);
  assert.ok(d.PAD > d.JUMP && d.ORB === d.JUMP);
  // a jump clears one spike, not a wall of four
  assert.ok(d.SPEEDS.normal * d.airtime() > 3 * d.TILE && d.SPEEDS.normal * d.airtime() < 5 * d.TILE);
});

test('a spike ends the attempt: the run starts over, the attempt counted; a press on the beat clears it', () => {
  const L = flat([[4, 's']]);
  let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'hold' }).state;
  s = d.act(s, { g: 'release' }).state;
  while (s.deaths === 0 && s.clock < 20000) s = d.tick(s, 10);
  assert.equal(s.deaths, 1, 'never pressed: it runs into the spike');
  s = d.tick(s, 800);
  assert.equal(s.attempt, 2);
  assert.ok(s.x < d.TILE, 'from the start again');
  // the press that clears it falls on beat 4
  const won = play(L, perfect);
  assert.equal(won.won, true);
  assert.equal(won.attempt, 1);
  assert.equal(won.stars, 3);
});

test('a block\'s press falls on its beat (the kit\'s law): on-beat clears b and bb at every speed and clock, with 40 ms either side', () => {
  // Realm pass stage two (2026-12-11): a two-tall block was laid at the jump's middle, its ~130 ms window all before the beat —
  // the on-beat press hit its face at slow, half and normal (layout BLOCK_ON).
  const press = (L, at, step) => {
    let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'hold' }).state, t = 0, down = false;
    s = d.act(s, { g: 'release' }).state;
    while (!s.won && s.deaths === 0 && t < 20000) {
      if (!down && t >= at) { s = d.act(s, { g: 'hold' }).state; down = true; } else if (down && s.holding && t >= at + 60) s = d.act(s, { g: 'release' }).state;
      s = d.tick(s, step); t += step;
    }
    return s.won;
  };
  for (const kind of ['b', 'bb']) for (const speed of ['slow', 'half', 'normal', 'double', 'triple']) {
    const L = flat([[8, kind]], { speed, bpm: 136, len: 16 }), beat = (8 * 60000) / 136;
    for (const step of [10, 50]) assert.ok(press(L, beat, step), `${kind} at ${speed}, a ${step} ms clock: on the beat`);
    for (const off of [-40, 40]) assert.ok(press(L, beat + off, 1), `${kind} at ${speed}: ${off} ms off the beat`);
  }
});

test('holding jumps again on each landing (the cube\'s rule); a low roof wants no press under it', () => {
  let s = d.act(d.newGame('t', 1, { levels: [flat([])] }), { g: 'hold' }).state;
  s = d.tick(s, 3000);
  assert.ok(s.jumps >= 5, `held: ${s.jumps} jumps`);
  const roof = flat([[6, 'ceil', 6]]);
  let r = d.act(d.newGame('t', 1, { levels: [roof] }), { g: 'hold' }).state;
  while (r.deaths === 0 && r.clock < 20000) r = d.tick(r, 10);
  assert.equal(r.deaths, 1, 'holding under the roof: it hits it');
  assert.equal(play(roof, perfect).won, true);
});

test('a pad throws it over a wide pit; an orb pressed in the air carries it over one a jump can\'t', () => {
  const padded = flat([[6, 'pad']]);
  const p = play(padded, perfect);
  assert.equal(p.won, true); assert.ok(p.pads >= 1);
  const orbed = flat([[6, 'orb', 6]]);
  const o = play(orbed, perfect);
  assert.equal(o.won, true); assert.ok(o.orbs >= 1, 'the orb was taken');
  // one jump alone falls in
  const lay = d.layout(orbed), pit = lay.pits[0];
  assert.ok(pit.w > d.SPEEDS.normal * d.airtime() - d.SIZE, 'wider than a jump');
});

test('practice: back to the last checkpoint passed after a hit; a practice win is a ★1', () => {
  const L = flat([[4, 's'], [14, 's'], [20, 's']], { len: 28, cps: [10] });
  let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'practice' }).state;
  assert.equal(s.practice, true);
  // play it right to beat 12, then let go into the spike at 14
  s = d.act(s, { g: 'hold' }).state; s = d.act(s, { g: 'release' }).state;
  const cp = d.layout(L).cps[0];
  while (s.x < cp + d.TILE && s.clock < 20000) { const a = perfect(s); if (a?.hold) d.act(s, { g: 'hold' }); else if (a?.release) d.act(s, { g: 'release' }); s = d.tick(s, 10); }
  assert.equal(s.cpAt, cp);
  if (s.holding) d.act(s, { g: 'release' });
  while (s.deaths === 0 && s.clock < 40000) s = d.tick(s, 10);
  s = d.tick(s, 800);
  assert.ok(Math.abs(s.x - cp) < d.TILE, 'from the checkpoint');
  while (!s.won && s.clock < 80000) { const a = perfect(s); if (a?.hold) d.act(s, { g: 'hold' }); else if (a?.release) d.act(s, { g: 'release' }); s = d.tick(s, 10); }
  assert.equal(s.won, true);
  assert.equal(s.stars, 1);
});

test('the beat is the music: a kick each beat and a tick each off-beat, by where the runner is', () => {
  const L = flat([], { len: 8 });
  let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'hold' }).state;
  s = d.act(s, { g: 'release' }).state;
  const heard = [];
  while (!s.won) { const b = d.soundSnap(s); s = d.tick(s, 10); heard.push(...d.sounds(b, d.soundSnap(s))); }
  assert.equal(heard.filter((e) => e === 'beat').length, 7);
  assert.ok(heard.filter((e) => e === 'off').length >= 7);
  for (const e of heard) assert.ok(d.meta.sounds.includes(e), e);
});

for (const L of ladder) {
  test(`${L.id}: its bot clears it at a 10 ms and a 50 ms clock alike, first try; doing nothing never does`, () => {
    for (const step of [10, 50]) {
      const s = play(L, perfect, { step });
      assert.ok(s.won, `${L.id} at ${step} ms: ${Math.round(s.x)} of ${Math.round(s.lay.end)}`);
      assert.equal(s.attempt, 1, `${L.id} at ${step} ms`);
    }
    const idle = play(L, () => null, { limit: 40000 });
    assert.equal(idle.won, false);
  });
}

test('a human-like hand (200 ms reaction, tools/board-bots.mjs) clears every level within five tries', () => {
  for (const L of ladder) {
    const r = playModule(d, bot, { tries: 5, deal: { levels: [L] }, limit: 200000 });
    assert.ok(r.won, `${L.id}: ${JSON.stringify(r.runs.map((x) => x.ms))}`);
  }
});

test('the story\'s boards: each task plays its own row\'s level, its how first in the row and on the task, the pay as any board\'s', () => {
  // A board the story cut (旧版) plays no more; a place's practice row (2026-11-10, 山门) plays a story row's level by its id (`data.level`), no level of its own.
  const rows = reg.games.filter((g) => g.id === 'dash' && g.task && !g.replaced && g.levels?.length && g.group !== 'daily');
  assert.ok(rows.length >= 1);
  const ids = new Set();
  for (const r of rows) {
    const t = content.tasks.tasks.find((x) => x.id === r.task);
    assert.equal(t.game, 'dash', r.task);
    assert.equal(r.mechanic, '躲避障碍', 'one type with 调息 (Hanli 2026-12-09)');
    assert.deepEqual(t.how, r.how, `${r.task}: one how-line`);
    assert.equal(r.data.level, r.levels[0].id);
    assert.ok(!ids.has(r.levels[0].id)); ids.add(r.levels[0].id);
    if (t.marks) for (const k of [1, 2, 3]) assert.ok(Object.hasOwn(t.marks, r.levels[0].grades?.[k]), `${r.task}: ★${k}`);
  }
  const pp = content.balance.play_pay;
  // Its own minutes since 2026-11-04 (measured 3.1, tests/fixtures/play-minutes.json) — the 躲避障碍 type's, since 调息 joined it (2026-12-09).
  assert.ok(pp.minutes['躲避障碍'] >= 1);
  assert.equal(pp.wealth['躲避障碍'], 0);
  // the first one met is the easiest: slow, single spikes and low blocks, far apart
  const first = ladder[0];
  assert.equal(first.speed, 'slow');
  assert.ok(first.things.every(([, k]) => k === 's' || k === 'b'));
});

test('comic and clear (Hanli 10-28: 「做成漫画风格就行. 背景简单一些. 现在障碍物看不清」): every thing drawn in code, outlined, over a calm sky', () => {
  const L = flat([[2, 's'], [6, 'b'], [10, 'pad'], [16, 'orb', 6], [22, 'ceil', 3]], { len: 30, land: 'moon' });
  const h = d.html(d.newGame('t', 1, { levels: [L] }), 'zh');
  for (const k of ['spike', 'block', 'pad', 'orb', 'ceil']) assert.match(h, new RegExp(`class="g-dash-${k}">[^]*?class="g-dash-ink"`), `${k}: outlined`);
  assert.match(h, /class="g-dash-runner"[^]*class="g-dash-ink"/, 'the runner: outlined');
  assert.equal((h.match(/class="g-dash-trail"[^]*?<\/g>/)[0].match(/<circle/g) ?? []).length, 5, 'the runner: a short trail');
  assert.ok(!/<image/.test(h), 'no painted pictures: the things are shapes');
  assert.match(h, /data-land="moon"/);
  assert.equal((h.match(/class="g-dash-far"/g) ?? []).length, 1, 'one faint ridge behind, nothing else');
  // what's drawn covers what kills: SPIKE_BOX inside the triangle
  assert.ok(d.spikeHolds(), 'the spike\'s hitbox lies inside its drawn triangle');
  // a palette for every land, and the pulses still under reduced motion
  const css = fs.readFileSync(new URL('../scripts/games/dash.css', import.meta.url), 'utf8');
  for (const land of d.LANDS.filter((x) => x !== 'dusk')) assert.match(css, new RegExp(`data-land="${land}"\\] \\{ --dash-sky-top`), land);
  assert.match(css, /prefers-reduced-motion[^]*g-dash-pulse[^]*animation: none/);
  assert.match(h, /第 1 次/);
  assert.match(d.html(d.newGame('t', 1, { levels: [L] }), 'en'), /Attempt 1/);
});

test('the story\'s runs climb: their kinds come in one by one in reading order, each where its speed can clear it', () => {
  // …and since 2026-12 one new thing a 回 (Hanli: 「每次都加点新的」): the wind gate in 第七回, the rising spike in 第八回, the gravity flip in 第九回
  const ORDER = ['s', 'b', 'pit', 'bb', 'ss', 'pad', 'ceil', 'sss', 'orb', 'gate', 'rise', 'flip'];
  // A board the story cut (旧版) plays no more; the 山门 daily's ladder (group daily) is no story board.
  const rows = reg.games.filter((g) => g.id === 'dash' && g.task && !g.replaced && g.levels?.length && g.group !== 'daily');
  const TABLE = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/levels/rhythm.json', import.meta.url), 'utf8'));
  const order = TABLE.chapters.flatMap((c) => c.huis.flatMap((h) => h.items)).filter((x) => x.kind === 'board' && x.game === 'dash').map((x) => x.id);
  assert.equal(order.length, rows.length);
  const met = [];
  for (const id of order) {
    const L = rows.find((r) => r.task === id).levels[0];
    for (const [, k] of L.things) if (!met.includes(k)) met.push(k);
    const lay = d.layout(L); // a thing is cleared at the speed where it stands (a gate may have changed it)
    for (const [b, k] of L.things) if (/^s+$/.test(k)) assert.ok(lay.speedAt(lay.xAt(b)) * d.airtime() - d.SIZE > k.length * d.TILE * 0.9, `${id}: ${k} at beat ${b}`);
  }
  assert.deepEqual(met, ORDER.filter((k) => met.includes(k)), `new kinds in order: ${met.join(' ')}`);
});

test('the climb (form `climb`, 上崖 2026-10-31): the run turned up a cliff face — the same rules and bots, a standing board', () => {
  const rows = reg.games.filter((g) => g.id === 'dash' && g.task && !g.replaced && g.levels?.[0]?.form === 'climb');
  assert.ok(rows.some((r) => r.task === 'cliff-shangya'), '上崖 climbs');
  for (const r of rows) {
    const L = r.levels[0];
    for (const step of [10, 50]) { const s = play(L, perfect, { step }); assert.ok(s.won && s.attempt === 1, `${L.id} perfect at ${step} ms`); }
    assert.equal(play(L, () => null, { limit: 40000 }).won, false, `${L.id}: idle never`);
    const h = playModule(d, bot, { tries: 3, deal: { levels: [L] }, limit: 200000 });
    assert.ok(h.won, `${L.id}: a human-like hand within three tries`);
  }
  const L = { ...rows[0].levels[0] };
  let s = d.newGame('t', 1, { levels: [L] });
  const h = d.html(s, 'zh');
  assert.match(h, new RegExp(`viewBox="0 0 ${d.CW} ${d.CH}"`), 'a standing board');
  assert.match(h, /g-dash-board g-hold is-climb/);
  assert.match(h, /class="g-dash-world" transform="matrix\(0 -1 -1 0 /, 'the run turned on its end');
  assert.match(h, /class="g-dash-stem"/, '荆条 on the face');
  assert.match(h, /class="g-dash-gust"/, 'the wind drawn');
  assert.match(h, new RegExp(`class="g-dash-runner" transform="translate\\(${d.FACE} `), 'the runner against the face');
  // a run's board stays as it was
  assert.match(d.html(d.newGame('t', 1, { levels: [flat([[2, 's']])] }), 'zh'), new RegExp(`viewBox="0 0 ${d.W} ${d.H}"[^]*class="g-dash-world" transform="translate\\(`));
});

test('巡山送信\'s four routes: three stretches each denser, a checkpoint at each, every one cleared by its bots', () => {
  // Since 2026-12-06 the series deals them (rules/series.mjs; tests/series.test.mjs): by his realm, never a thing before
  // the story has shown it — no `after` of their own, no rotation of their own.
  const row = reg.games.find(g => g.task === 'xunshan-songxin');
  assert.equal(row.levels.length, 4);
  for (const L of row.levels) {
    assert.deepEqual(d.problems(L), [], L.id);
    assert.equal(L.after, undefined, `${L.id}: no gate of its own`);
    for (const step of [10, 50]) { const s = play(L, perfect, { step }); assert.ok(s.won && s.attempt === 1, `${L.id} at ${step}`); }
    assert.equal(play(L, () => null, { limit: 200000 }).won, false);
    assert.ok(playModule(d, bot, { tries: 3, deal: { levels: [L] }, limit: 200000 }).won, L.id);
    assert.deepEqual(L.cps, [1, 33, 65]);
    const counts = [0, 1, 2].map(i => L.things.filter(([beat, kind]) => beat >= i * 32 && beat < (i + 1) * 32 && kind !== 'gate').length);
    assert.ok(counts[0] < counts[1] && counts[1] < counts[2], `${L.id}: ${counts}`);
    if (L.things.some(([, kind]) => kind === 'gate')) assert.deepEqual(L.things.filter(([, kind]) => kind === 'gate').map(([, , speed]) => speed), ['normal', 'double']);
  }
  assert.equal(new Set(row.levels.map(l => JSON.stringify(l.things))).size, row.levels.length);
});

test('the series\' own levels (山径, 2026-12-06): each cleared first try by the bot at a 10 and a 50 ms clock, by the human-like hand in three tries, never idle', () => {
  const row = reg.games.find(g => g.id === 'dash' && !g.task && g.levels?.length);
  assert.equal(row.levels.length, 5);
  for (const L of row.levels) {
    assert.deepEqual(d.problems(L), [], L.id);
    for (const step of [10, 50]) { const s = play(L, perfect, { step }); assert.ok(s.won && s.attempt === 1, `${L.id} at ${step}`); }
    assert.equal(play(L, () => null, { limit: 40000 }).won, false, `${L.id}: idle never`);
    assert.ok(playModule(d, bot, { tries: 3, deal: { levels: [L] }, limit: 200000 }).won, `${L.id}: a human-like hand within three tries`);
    for (const lang of ['zh', 'en']) assert.ok(L.title?.[lang] && L.book?.[lang], `${L.id}: its words`);
  }
});

/* ── The three new things (2026-12, Hanli: 「每次都加点新的」): a speed gate, a gravity flip, a rising spike ── */

// Press on `at` (a beat) and let go; any other presses are the caller's: the clock in 10 ms steps until `until` (beat) or a death.
function runTo(L, until, presses = []) {
  let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'hold' }).state;
  s = d.act(s, { g: 'release' }).state;
  const todo = presses.map((b) => d.layout(L).xAt(b)).sort((a, b) => a - b);
  while (!s.won && s.deaths === 0 && s.lay.beatAt(s.x) < until) {
    if (todo.length && s.x >= todo[0]) { todo.shift(); d.act(s, { g: 'hold' }); d.tick(s, 10); d.act(s, { g: 'release' }); continue; }
    s = d.tick(s, 10);
  }
  return s;
}

test('a speed gate changes the speed for the rest of the level or until the next gate, and the beat stays the music\'s', () => {
  const L = flat([[10, 'gate', 'double'], [20, 'gate', 'half']], { len: 30 });
  const lay = d.layout(L);
  assert.equal(lay.speedAt(lay.xAt(9.9)), d.SPEEDS.normal);
  assert.equal(lay.speedAt(lay.xAt(10)), d.SPEEDS.double);
  assert.equal(lay.speedAt(lay.xAt(19.9)), d.SPEEDS.double);
  assert.equal(lay.speedAt(lay.xAt(25)), d.SPEEDS.half);
  // the one place beats become distance: a beat is longer where the runner is faster, and the inverse agrees
  const bu = (v) => (v * 60) / 120;
  assert.ok(Math.abs(lay.xAt(11) - lay.xAt(10) - bu(d.SPEEDS.double)) < 1e-9);
  assert.ok(Math.abs(lay.xAt(21) - lay.xAt(20) - bu(d.SPEEDS.half)) < 1e-9);
  for (const b of [0, 3.5, 10, 14.25, 20, 27.75, 30]) assert.ok(Math.abs(lay.beatAt(lay.xAt(b)) - b) < 1e-9, `beat ${b}`);
  // run it: the beat sounded each 500 ms (120 bpm) whatever the speed, the whole level through
  let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'hold' }).state;
  s = d.act(s, { g: 'release' }).state;
  const kicks = [];
  while (!s.won) { const b = d.soundSnap(s); s = d.tick(s, 10); if (d.sounds(b, d.soundSnap(s)).includes('beat')) kicks.push(Math.round(s.t)); }
  assert.equal(s.gates, 2);
  assert.equal(kicks.length, 29);
  kicks.forEach((t, i) => assert.ok(Math.abs(t - 500 * (i + 1)) <= 20, `kick ${i + 1} at ${t} ms`));
  // a thing after a gate is laid by the speed where it stands: the same press-on-the-beat clears it at double and at half
  for (const sp of ['double', 'half']) {
    const W = flat([[6, 'gate', sp], [12, 's'], [16, 'pit', 1]], { len: 22 });
    assert.deepEqual(d.problems(W), []);
    const won = play(W, perfect);
    assert.ok(won.won && won.attempt === 1, `${sp}: cleared first try`);
  }
});

test('a gravity flip turns the jump over and a second gate returns it: the runner runs on a roof, things hang from it', () => {
  const L = flat([[8, 'flip', 'up'], [14, 's'], [22, 'flip', 'down'], [28, 's']], { len: 34 });
  assert.deepEqual(d.problems(L), []);
  const lay = d.layout(L);
  assert.equal(lay.roofAt(lay.xAt(7)), false);
  assert.equal(lay.roofAt(lay.xAt(15)), true);
  assert.equal(lay.roofAt(lay.xAt(25)), false);
  assert.deepEqual(lay.spikes.map((k) => k.roof), [true, false], 'the first spike hangs from the roof, the second stands on the ground');
  let s = runTo(L, 12);
  assert.equal(s.flip, true, 'through the gate');
  assert.equal(s.grounded, true, 'fallen to the roof and standing on it');
  assert.ok(s.h < 1);
  // a press there jumps AWAY from the roof, and gravity brings it back
  d.act(s, { g: 'hold' }); d.tick(s, 100);
  assert.ok(s.h > 5 && s.vy !== 0 && s.flip, `up in its own frame: h ${s.h}`);
  d.act(s, { g: 'release' });
  while (!s.grounded) d.tick(s, 10);
  assert.equal(s.flip, true);
  // the screen sees it turned over: the runner drawn hanging from the roof (flipped), standing on the ground (not)
  const at = (st) => d.html(st, 'zh').match(/class="g-dash-runner" transform="translate\(([\d.]+) ([\d.-]+)\)"/).slice(1).map(Number);
  assert.deepEqual(at(s), [d.RX, Math.round((d.ROOFY + s.h) * 10) / 10], 'under the roof');
  assert.deepEqual(at({ ...s, flip: false, h: 0 }), [d.RX, Math.round((d.GROUND - d.SIZE) * 10) / 10], 'on the ground');
  // the playing: a press at 14 clears the hanging spike, doing nothing dies on it, and the level is won with the gravity back
  assert.ok(play(L, perfect).won);
  const idle = runTo(L, 20);
  assert.equal(idle.deaths, 1, 'run into the hanging spike');
  const back = runTo(L, 26, [14]);
  assert.equal(back.flip, false, 'turned back by the second gate');
  assert.equal(back.deaths, 0);
  // what stands on the ground in a flipped stretch is not there (and the hanging thing is not on the ground)
  const ground = d.newGame('t', 1, { levels: [flat([[8, 'flip', 'up'], [14, 's'], [22, 'flip', 'down']], { len: 30 })] });
  assert.equal(ground.lay.spikes[0].roof, true);
});

test('a rising spike is where the beat says at each beat: up on its beat, down a beat on, deterministic', () => {
  // the height is a function of the beat alone: a two-beat cycle, up when laid on the beat, down (phase 1) the beat after
  assert.equal(d.risen(8.5, 8, 0), 1);
  assert.equal(d.risen(9.5, 8, 0), 0);
  assert.equal(d.risen(10.5, 8, 0), 1);
  assert.equal(d.risen(8.5, 8, 1), 0);
  assert.equal(d.risen(9.5, 8, 1), 1);
  for (let u = 0; u < 12; u += 0.125) { const p = d.risen(u, 3, 0); assert.ok(p >= 0 && p <= 1); assert.equal(d.risen(u, 3, 0), d.risen(u + 2, 3, 0), `a cycle of two beats at ${u}`); }
  // in the model: on its beat it kills a runner on the ground, a decoy (phase 1) lets it run through
  const up = flat([[10, 'rise']], { len: 16 }), down = flat([[10, 'rise', 0]], { len: 16 });
  assert.equal(runTo(up, 14).deaths, 1, 'run into a risen spike');
  assert.equal(runTo(down, 14).deaths, 0, 'run through a sunk one');
  assert.ok(play(up, perfect).won && play(up, perfect).attempt === 1, 'the press on its beat clears it');
  assert.ok(play(down, perfect).won);
  // the same level plays the same twice, at any clock (no randomness: replay-safe)
  const L = flat([[6, 'rise'], [9, 'rise', 0], [11, 'rise'], [14, 's']], { len: 20 });
  const a = play(L, perfect, { step: 10 }), b = play(L, perfect, { step: 10 }), c = play(L, perfect, { step: 50 });
  assert.deepEqual([a.x, a.attempt, a.jumps], [b.x, b.attempt, b.jumps]);
  assert.ok(c.won && c.attempt === 1);
  // drawn at the height it has: scaled about the ground from the start, a vent always there
  const h0 = d.html(d.newGame('t', 1, { levels: [L] }), 'zh');
  assert.match(h0, /class="g-dash-rise"[^]*class="g-dash-vent"[^]*class="g-dash-rise-spike" transform="matrix\(1 0 0 [\d.]+ 0 [\d.]+\)"[^]*class="g-dash-spike"[^]*class="g-dash-ink"/);
});

test('a practice checkpoint after a gate restores the speed and the gravity that hold there', () => {
  const L = flat([[6, 'gate', 'double'], [10, 'flip', 'up'], [16, 's'], [22, 'flip', 'down'], [26, 'gate', 'half'], [32, 's'], [40, 's']], { len: 46, cps: [8, 20, 35] });
  assert.deepEqual(d.problems(L), []);
  const lay = d.layout(L);
  // play it right (the bot) as far as checkpoint k, then let go into the next spike, and look where it starts again
  const dieAfter = (k) => {
    let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'practice' }).state;
    s = d.act(s, { g: 'hold' }).state; s = d.act(s, { g: 'release' }).state;
    while (s.cpAt < lay.cps[k] && s.deaths === 0 && s.clock < 60000) { const a = perfect(s); if (a?.hold) d.act(s, { g: 'hold' }); else if (a?.release) d.act(s, { g: 'release' }); s = d.tick(s, 10); }
    assert.equal(s.cpAt, lay.cps[k], `checkpoint ${k} passed`);
    if (s.holding) d.act(s, { g: 'release' });
    while (s.deaths === 0 && s.clock < 90000) s = d.tick(s, 10);
    assert.equal(s.deaths, 1, 'let go into the spike');
    return d.tick(s, 720); // the hit's 700 ms, then the run starts again
  };
  // beat 20: on the roof (gravity turned) and at double speed
  let s = dieAfter(1);
  assert.ok(Math.abs(s.x - lay.cps[1]) < d.TILE, 'from the checkpoint');
  assert.equal(s.flip, true, 'the gravity that holds there');
  assert.equal(lay.speedAt(s.x), d.SPEEDS.double, 'the speed that holds there');
  const x1 = s.x; d.tick(s, 100);
  assert.ok(Math.abs(s.x - x1 - d.SPEEDS.double * 0.1) < 1.5, 'and it runs at it');
  // beat 35: after the flip turned back and the second gate: upright, at half
  s = dieAfter(2);
  assert.equal(s.flip, false, 'upright again');
  assert.equal(lay.speedAt(s.x), d.SPEEDS.half);
  const x2 = s.x; d.tick(s, 100);
  assert.ok(Math.abs(s.x - x2 - d.SPEEDS.half * 0.1) < 1.5);
  // the whole level in practice still wins, a ★1
  let w = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'practice' }).state;
  w = d.act(w, { g: 'hold' }).state; w = d.act(w, { g: 'release' }).state;
  while (!w.won && w.clock < 90000) { const a = perfect(w); if (a?.hold) d.act(w, { g: 'hold' }); else if (a?.release) d.act(w, { g: 'release' }); w = d.tick(w, 10); }
  assert.ok(w.won && w.stars === 1);
});

test('the new things are in the story where the curve puts them, each taught alone first, and the bot clears them all', () => {
  const lv = (id) => ladder.find((l) => l.id === id);
  const kinds = (id) => new Set(lv(id).things.map(([, k]) => k));
  const NEW = ['gate', 'flip', 'rise'];
  const news = (id) => NEW.filter((k) => kinds(id).has(k));
  // 第七回: the gate, first alone (禹步 is the first of the 回's runs), then with the other things
  assert.deepEqual(news('yubu-dash'), ['gate']);
  assert.ok(lv('yubu-dash').things.filter(([, k]) => k === 'gate').length >= 1);
  assert.deepEqual(news('suifeng-dash'), ['gate']);
  assert.deepEqual(news('futian-dash'), ['gate']);
  // 第八回 and the 今 beside it: the rising spike, alone first
  assert.deepEqual(news('qingshen-dash'), ['rise']);
  for (const id of ['songzhi-dash', 'shouhuan-dash', 'lastshot-dash']) assert.deepEqual(news(id), ['rise'], id);
  // 第九回: the flip, alone before it is combined with the gate in the same level's second half
  const q = lv('qianshui-dash');
  assert.deepEqual(news('qianshui-dash').sort(), ['flip', 'gate']);
  assert.ok(Math.min(...q.things.filter(([, k]) => k === 'flip').map(([b]) => b)) < Math.min(...q.things.filter(([, k]) => k === 'gate').map(([b]) => b)), 'a flip before any gate');
  // none of the earlier levels changed their kinds
  // (a story board's level; the series' own — 山门's, 送信's, 山径 — are graded by what they hold, tests/series.test.mjs)
  const placed = loadContent(), storyIds = new Set(storyCells(placed).filter((c) => c.game === 'dash').map((c) => cellLevelOf(placed, c)?.level.id)); // the levels the story's cells play
  for (const L of ladder) if (storyIds.has(L.id) && !['yubu-dash', 'suifeng-dash', 'futian-dash', 'qingshen-dash', 'songzhi-dash', 'shouhuan-dash', 'lastshot-dash', 'qianshui-dash'].includes(L.id)) assert.deepEqual(news(L.id), [], `${L.id} stays as it was`);
  // every level is laid cleanly: gates in the clear, no ceil on a roof, no riser across another thing
  for (const L of ladder) assert.deepEqual(d.problems(L), [], L.id);
  // a say line names the new thing, ≤ 20 words / 40 chars, in both tongues
  for (const id of ['yubu-dash', 'suifeng-dash', 'futian-dash', 'qingshen-dash', 'songzhi-dash', 'shouhuan-dash', 'lastshot-dash', 'qianshui-dash']) {
    const say = lv(id).say;
    assert.ok(say?.zh && say?.en, `${id}: a say line`);
    assert.ok(say.en.split(/\s+/).length <= 20, `${id}: ${say.en}`);
    assert.ok([...say.zh].length <= 40, `${id}: ${say.zh}`);
  }
});

test('山门\'s ten layouts meet all three new things, each alone first, then together; the series deals them, no climb of its own', async () => {
  const row = reg.games.find((g) => g.id === 'dash' && g.task === 'shanmen-qingshen' && !g.replaced);
  const t = content.tasks.tasks.find((x) => x.id === 'shanmen-qingshen');
  assert.equal(row.group, 'daily');
  assert.equal(t.climb, undefined); assert.equal(t.climb_top, undefined);
  assert.equal(t.varies, true, 'it varies by the series (rules/pool.mjs boardVaries)');
  assert.equal(row.levels.length, 10);
  const kinds = (L) => new Set(L.things.map(([, k]) => k));
  const alone = row.levels.slice(0, 3).map((L) => ['gate', 'flip', 'rise'].filter((k) => kinds(L).has(k)));
  assert.deepEqual(alone, [['gate'], ['rise'], ['flip']]);
  assert.equal(['gate', 'flip', 'rise'].filter((k) => kinds(row.levels[5]).has(k)).length, 3);
  // the page plays what Look deals it: one level of the series, its `lv`
  const state = { seed: 'x', tier: 'qi', step: 9, done_scenes: Object.values(content.chapters).flatMap((c) => Object.keys(c.scenes ?? {})) };
  const all = new Set(d.ladderOf(reg).map((l) => l.id));
  const dealt = (await import('../scripts/rules/look.mjs')).dealOf(content, t, state, new Date(2026, 11, 3)).deal;
  assert.equal(dealt.levels.length, 1);
  assert.equal(dealt.levels[0].id, dealt.lv);
  assert.ok(all.has(dealt.lv));
  // nothing taught yet: nothing dealt (never an easier level instead)
  assert.deepEqual((await import('../scripts/rules/look.mjs')).dealOf(content, t, { ...state, done_scenes: [] }, new Date(2026, 11, 3)).deal.levels, []);
});

test('the new things are drawn: a gate is a tall arch of chevrons, a flipped stretch a roof, and the narrow board keeps them readable', () => {
  const L = flat([[6, 'gate', 'double'], [12, 'gate', 'half'], [18, 'flip', 'up'], [24, 'b'], [28, 'pit', 2], [34, 'flip', 'down'], [38, 'rise']], { len: 44 });
  const h = d.html(d.newGame('t', 1, { levels: [L] }), 'zh');
  assert.equal((h.match(/class="g-dash-gate g-dash-gate-speed"/g) ?? []).length, 2);
  assert.equal((h.match(/class="g-dash-gate g-dash-gate-turn"/g) ?? []).length, 2);
  assert.match(h, /g-dash-gate-speed"[^]*?g-dash-chev-ink[^]*?g-dash-chev"/, 'chevrons outlined like everything else');
  assert.equal((h.match(/class="g-dash-roofed"/g) ?? []).length, 1, 'one turned-over stretch: its ground the roof, its block hanging');
  assert.match(h, /g-dash-roofed" transform="matrix\(1 0 0 -1 0 [\d.]+\)"[^]*g-dash-block/);
  // a speed gate points the way it sends you: more chevrons for faster
  const chev = (re) => (h.match(re)?.[0].match(/g-dash-chev"/g) ?? []).length;
  assert.equal(chev(/g-dash-gate-speed"[^]*?<\/g><\/g>/), 3, 'faster: three');
  const css = fs.readFileSync(new URL('../scripts/games/dash.css', import.meta.url), 'utf8');
  for (const c of ['g-dash-gate-band', 'g-dash-chev', 'g-dash-vent', '--dash-wind', '--dash-turn']) assert.ok(css.includes(c), c);
  assert.match(css, /prefers-reduced-motion[^]*g-dash-gate-drift[^]*animation: none/);
  // the board is one viewBox scaled to the width (the phone's narrow portrait too): the roof's underside leaves the corridor room to jump
  assert.ok(d.ROOFY > 0 && d.GROUND - d.ROOFY > d.SIZE + 2 * d.TILE, 'a corridor a jump fits in');
  assert.match(d.html(d.newGame('t', 1, { levels: [L] }), 'zh'), new RegExp(`viewBox="0 0 ${d.W} ${d.H}"`));
});

test('the kit\'s sounds: a speed gate whooshes, a gravity gate chimes, nothing new to record', () => {
  const b = { live: true, jumps: 0, deaths: 0, beat: 1, off: 1, pads: 0, orbs: 0, gates: 0, flips: 0, cpAt: 0, attempt: 1 };
  assert.deepEqual(d.sounds(b, { ...b, gates: 1 }), ['pad']);
  assert.deepEqual(d.sounds(b, { ...b, flips: 1 }), ['orb']);
  for (const e of ['pad', 'orb']) assert.ok(d.meta.sounds.includes(e));
});

/* ── 夺路: the chase (2026-12-14, Hanli: 「提高2D游戏的乐趣, 比3D重要」 — the three.js prototype 夺路而逃 carried into this board) ── */

const HANDS = (await import('../scripts/games/bots/dash.js')).HANDS;
const chaseRow = () => reg.games.find((g) => g.id === 'dash' && g.levels?.some((l) => l.chaser));
const start = (s) => (s.first ? { hold: {} } : s.holding ? { release: true } : null); // the first tap, then nothing
const chase = (things, extra = {}) => flat(things, { chaser: 'lantern', len: 40, ...extra });
// the runner pressed on each beat of `presses` ({ b, g }: hold · slide · double), the clock in 10 ms steps, to the end or `until`
function chaseRun(L, presses = [], until = Infinity) {
  let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'hold' }).state;
  s = d.act(s, { g: 'release' }).state;
  const lay = d.layout(L), todo = presses.map((p) => ({ ...p, x: lay.xAt(p.b) })).sort((a, b) => a.x - b.x);
  let dj = null;
  while (!s.won && s.caught === 0 && s.lay.beatAt(s.x) < until) {
    if (todo.length && s.x >= todo[0].x) {
      const p = todo.shift();
      if (p.g === 'slide') d.act(s, { g: 'slide' }); else { d.act(s, { g: 'hold' }); d.tick(s, 10); d.act(s, { g: 'release' }); }
      if (p.g === 'double') dj = s.clock + 200;
      continue;
    }
    if (dj !== null && s.clock >= dj) { dj = null; d.act(s, { g: 'hold' }); d.tick(s, 10); d.act(s, { g: 'release' }); continue; }
    s = d.tick(s, 10);
  }
  return s;
}

test('夺路\'s eight levels: 第四回\'s main line behind 马小宝\'s 灯笼, the 兽潮 branch behind its 野猪 — each one or two new things, in both tongues', () => {
  const row = chaseRow();
  assert.equal(row.group, 'daily'); assert.equal(row.task, undefined, 'the series\' own: no place\'s');
  assert.deepEqual(row.levels.map((l) => l.id), ['duolu-chaiduo', 'duolu-huokou', 'duolu-yuanqiang', 'duolu-shijie', 'duolu-shanjian', 'duolu-yaoyuan', 'duolu-shouchao', 'duolu-yakou']);
  assert.deepEqual(row.levels.map((l) => l.chaser), [...Array(5).fill('lantern'), ...Array(3).fill('boar')]);
  // after 山径 (the series' first own row, which another test reads first)
  const rows = reg.games.filter((g) => g.id === 'dash' && !g.task && g.levels?.length);
  assert.ok(rows.indexOf(row) > 0);
  // the new things, level by level (the prototype's levels/*.js `New:` lines)
  const NEW = ['duolu-chaiduo', ['s', 'b', 'ss', 'bb'], 'duolu-huokou', ['gap'], 'duolu-yuanqiang', ['wall'], 'duolu-shijie', ['genban'], 'duolu-shanjian', ['gorge'],
    'duolu-yaoyuan', ['qiuyu'], 'duolu-shouchao', ['bird', 'wolf', 'hawk'], 'duolu-yakou', ['boar']];
  const seen = new Set();
  for (let i = 0; i < NEW.length; i += 2) {
    const L = row.levels.find((l) => l.id === NEW[i]), kinds = [...new Set(L.things.map(([, k]) => k))];
    assert.deepEqual(kinds.filter((k) => !seen.has(k)).sort(), [...NEW[i + 1]].sort(), `${L.id}: its new things`);
    kinds.forEach((k) => seen.add(k));
  }
  for (const L of row.levels) {
    assert.deepEqual(d.problems(L), [], L.id);
    for (const k of ['title', 'book', 'say', 'end']) for (const lang of ['zh', 'en']) assert.ok(L[k]?.[lang], `${L.id}: ${k}.${lang}`);
    assert.ok([...L.say.zh].length <= 40 && L.say.en.split(/\s+/).length <= 20, `${L.id}: a short say line`);
    assert.ok(L.marks.length >= 3 && L.marks.every(([b, t]) => b < L.len && t.zh && t.en), `${L.id}: its 起 · 承 · 合`);
  }
  // graded up the ladder as the prototype ran them: each main-line level no easier than the one before
  const main = row.levels.slice(0, 5).map((l) => l.score);
  assert.deepEqual(main, [...main].sort((a, b) => a - b));
});

test('夺路\'s three hands (the prototype\'s): the clean hand and the badge-only hand win, the hand that gives up is caught, and doing nothing never wins', () => {
  for (const L of chaseRow().levels) {
    for (const step of [10, 50]) { const s = play(L, perfect, { step }); assert.ok(s.won && s.attempt === 1 && s.stumbles === 0, `${L.id} clean at ${step} ms`); }
    const idle = play(L, start, { limit: 40000 });
    assert.ok(!idle.won && idle.caught >= 1, `${L.id}: idle is caught`);
    for (const hand of ['clean', 'badge']) assert.ok(playModule(d, HANDS[hand], { tries: 3, deal: { levels: [L] }, limit: 200000 }).won, `${L.id}: the ${hand} hand (200 ms)`);
    const lost = playModule(d, HANDS.caught, { tries: 1, deal: { levels: [L] }, limit: 60000 });
    assert.equal(lost.won, false, `${L.id}: the hand that gives up`);
  }
  const L = chaseRow().levels[0], given = play(L, (s) => HANDS.caught(s, { lead: 0 }), { limit: 30000 });
  assert.ok(given.caught >= 1 && given.attempt > 1, 'caught: the attempt ends and starts over');
});

test('the chase\'s rules: a hit stumbles, a second while the chaser is close is caught; a pit drops her out on its far bank', () => {
  // two spikes four beats apart (2 s at 120): the second hit comes while the chaser is still close
  let s = chaseRun(chase([[4, 's'], [8, 's']]), [], 12);
  assert.equal(s.stumbles, 1); assert.equal(s.caught, 1); assert.equal(s.phase, 'dead');
  assert.equal(d.html(s, 'zh').includes('被马小宝看见了'), true, 'the caught line');
  // far apart (more than CHASE_MS): two stumbles, never caught
  const far = 4 + Math.ceil((d.CHASE_MS / 1000) * 2) + 2;
  s = chaseRun(chase([[4, 's'], [far, 's']], { len: far + 8 }));
  assert.ok(s.won); assert.equal(s.stumbles, 2); assert.equal(s.caught, 0);
  // the stumble line while the grace lasts
  s = chaseRun(chase([[4, 's']]), [], 4.8);
  assert.ok(s.grace > 0); assert.match(d.html(s, 'zh'), /灯笼照过来了——再撞一次就被看见/);
  assert.match(d.html({ ...s, level: { ...s.level, chaser: 'boar' } }, 'en'), /It is right behind/);
  // a pit: out on its far bank, a stumble
  s = chaseRun(chase([[4, 'pit', 3]]), [], 7);
  const pit = s.lay.pits[0];
  assert.equal(s.stumbles, 1); assert.ok(s.x >= pit.x + pit.w && s.h >= 0, 'on the far bank');
  // off the chase nothing changed: a hit ends the attempt
  s = runTo(flat([[4, 's']]), 6);
  assert.equal(s.deaths, 1); assert.equal(s.stumbles, 0);
});

test('slide and double jump (the chase\'s two moves): under a 豁口 only sliding, over the 院墙 only with a second press; off the chase neither', () => {
  assert.equal(chaseRun(chase([[4, 'gap']]), [], 6).stumbles, 1, 'standing: the 豁口 hits');
  assert.equal(chaseRun(chase([[4, 'gap']]), [{ b: 4, g: 'slide' }], 6).stumbles, 0, 'sliding on the beat: under it');
  assert.equal(chaseRun(chase([[4, 'gap']]), [{ b: 4 }], 6).stumbles, 1, 'a jump hits its wall');
  assert.equal(chaseRun(chase([[4, 'wall']]), [{ b: 4 }], 6).stumbles, 1, 'one jump: the 院墙 is higher');
  assert.equal(chaseRun(chase([[4, 'wall']]), [{ b: 4, g: 'double' }], 6).stumbles, 0, 'two: over it');
  assert.ok(d.WALL_H > (d.JUMP * d.JUMP) / (2 * d.GRAV), 'the wall over one jump\'s apex');
  // the double jump is once a jump
  let s = d.act(d.newGame('t', 1, { levels: [chase([])] }), { g: 'hold' }).state; d.act(s, { g: 'release' });
  d.tick(s, 1000); d.act(s, { g: 'hold' }); d.tick(s, 20); d.act(s, { g: 'release' }); d.tick(s, 100);
  assert.equal(s.jumps, 1);
  d.act(s, { g: 'hold' }); d.tick(s, 20); d.act(s, { g: 'release' }); assert.equal(s.dj, true); assert.equal(s.jumps, 2);
  d.act(s, { g: 'hold' }); d.tick(s, 20); d.act(s, { g: 'release' }); assert.equal(s.jumps, 2, 'no third');
  // a slide in the air drops to the ground and slides there
  s = d.act(d.newGame('t', 1, { levels: [chase([])] }), { g: 'hold' }).state; d.act(s, { g: 'release' }); d.tick(s, 1000);
  d.act(s, { g: 'hold' }); d.tick(s, 60); d.act(s, { g: 'release' }); d.act(s, { g: 'slide' }); d.tick(s, 200);
  assert.ok(s.grounded && s.slideT > 0);
  // off the chase: no slide, and a press in the air does nothing
  const g = d.act(d.newGame('t', 1, { levels: [flat([])] }), { g: 'hold' }).state; d.act(g, { g: 'release' }); d.tick(g, 1000);
  assert.equal(d.act(g, { g: 'slide' }).refused, true);
  d.act(g, { g: 'hold' }); d.tick(g, 60); d.act(g, { g: 'release' }); d.act(g, { g: 'hold' }); d.tick(g, 20);
  assert.equal(g.jumps, 1);
});

test('the movers and their 「!」: each where the runner\'s place puts it, warned at least WARN_MIN before it can touch, with how to dodge it', () => {
  const L = chase([[6, 'genban'], [10, 'qiuyu'], [14, 'bird'], [18, 'boar']], { len: 24 });
  const lay = d.layout(L);
  for (const o of lay.movers) {
    // contact at `c`: the mover's middle is there when the runner's is
    const at = { x: o.c - d.SIZE / 2, lay };
    const m = d.moverAt(at, o);
    assert.ok(Math.abs(m.x + m.w / 2 - o.c) < 1e-6, o.kind);
    // from behind it starts behind her; from ahead, ahead
    const early = d.moverAt({ x: o.c - d.SIZE / 2 - o.v, lay }, o);
    if (o.from === 'behind') assert.ok(early.x + early.w < o.c - d.SIZE / 2 - o.v, `${o.kind}: behind her`); else assert.ok(early.x > o.c - o.v, `${o.kind}: ahead of her`);
  }
  // the 「!」: shown WARN_MS before contact, the nearest only, saying how
  let s = d.act(d.newGame('t', 1, { levels: [L] }), { g: 'hold' }).state; d.act(s, { g: 'release' });
  const shown = [];
  while (s.lay.beatAt(s.x) < 20) { const h = d.hintOf(s); if (h && !shown.some((x) => x.i === h.i)) shown.push({ ...h }); d.tick(s, 10); s.grace = 1e9; } // run through all
  assert.deepEqual(shown.map((h) => [h.kind, h.how, h.from]), [['genban', 'jump', 'behind'], ['qiuyu', 'jump', 'ahead'], ['bird', 'slide', 'ahead'], ['boar', 'double', 'behind']]);
  for (const h of shown) assert.ok(h.tau >= d.WARN_MIN / 1000 && h.tau <= d.WARN_MS / 1000 + 0.02, `${h.kind}: shown ${h.tau} s ahead`);
  // laid too near the mover before it (or the start), the level fails by name
  assert.match(d.problems(chase([[6, 'wolf'], [6.5, 'wolf']])).join(), /wolf at 6.5: its 「!」 shows \d+ ms/);
  assert.match(d.problems(chase([[0.25, 'bird']])).join(), /bird at 0.25/);
  assert.match(d.problems(flat([[4, 'gap']])).join(), /gap at 4 wants a chaser/);
  // a jump the 「!」 calls for on its beat clears each; standing still stumbles
  for (const [k, g] of [['genban', 'hold'], ['wolf', 'hold'], ['qiuyu', 'hold'], ['bird', 'slide'], ['hawk', 'slide'], ['boar', 'double']]) {
    assert.equal(chaseRun(chase([[6, k]]), [{ b: 6, g }], 9).stumbles, 0, `${k}: dodged by ${g}`);
    assert.equal(chaseRun(chase([[6, k]]), [], 9).stumbles, 1, `${k}: standing still, struck`);
  }
});

test('the chase is drawn as the rest is — in code, outlined — with a slide button, the chaser at the left edge and the 「!」', () => {
  const L = chase([[4, 'gap'], [8, 'wall'], [12, 'gorge', 3], [16, 'genban'], [20, 'wolf'], [24, 'boar'], [28, 'qiuyu'], [32, 'bird'], [36, 'hawk']], { len: 40 });
  let s = d.newGame('t', 1, { levels: [L] });
  const h = d.html(s, 'zh');
  for (const k of ['gap', 'wall', 'log']) assert.match(h, new RegExp(`class="g-dash-${k}">[^]*?class="g-dash-ink"`), `${k}: outlined`);
  for (const k of ['genban', 'wolf', 'boar', 'qiuyu', 'bird', 'hawk']) assert.match(h, new RegExp(`g-dash-mover g-dash-m-${k}`), k);
  assert.ok(!/<image/.test(h), 'no painted pictures');
  assert.match(h, /class="g-dash-chaser g-dash-chaser-lantern"/);
  assert.match(h, /data-g="slide">↓ 滑</);
  assert.match(h, /空中再/);
  assert.match(d.html(d.newGame('t', 1, { levels: [{ ...L, chaser: 'boar' }] }), 'en'), /g-dash-chaser-boar[^]*↓ Slide/);
  assert.ok(!/g-dash-chaser|data-g="slide"/.test(d.html(d.newGame('t', 1, { levels: [flat([[4, 's']])] }), 'zh')), 'off the chase: as before');
  // the 「!」 at the edge it comes from
  s = d.act(s, { g: 'hold' }).state; d.act(s, { g: 'release' });
  while (!d.hintOf(s)) { d.tick(s, 10); s.grace = 1e9; } // through the still things untouched
  assert.match(d.hintSvg(s), /g-dash-hint is-jump is-behind" transform="translate\(28 /);
  const css = fs.readFileSync(new URL('../scripts/games/dash.css', import.meta.url), 'utf8');
  for (const c of ['g-dash-hint-ring', 'g-dash-lamp', 'g-dash-slide', 'is-grace']) assert.ok(css.includes(c), c);
  // the sounds are the kit's: a stumble thuds as a hit, a slide whooshes as a pad
  const b = { live: true, jumps: 0, deaths: 0, beat: 1, off: 1, pads: 0, orbs: 0, gates: 0, flips: 0, cpAt: 0, attempt: 1, stumbles: 0, slides: 0 };
  assert.deepEqual(d.sounds(b, { ...b, stumbles: 1 }), ['die']);
  assert.deepEqual(d.sounds(b, { ...b, slides: 1 }), ['pad']);
});
