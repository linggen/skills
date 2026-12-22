// The ground (core.js v10; the 格斗 series' step 4, 2026-12-12 — review fighter-doufa.md § 4.3, Hanli: 「主线跟原著一样，分支可以
// 加」): three main-line bouts the book wins by the place, each a key of the level's `stage`, off unless written there.
//   - 北风 (腊八's 头一场, 第八回 ¶79): his 掌心火 meets her fire (his 土墙 until 2026-12-21, gone with the classic Street Fighter
//     hand), the smoke goes down the wind into her eyes, she coughs a half step back each time, and doubled over at the edge he
//     walks in and pushes her off — the clean way, the only one;
//   - 潭 (邹青松, 第五回): her 火遁 lands beside him and gathers its fire — down in the pond, a low 拳 puts it out;
//   - 九宫 (老井, 第九回): his finger no guard stops — 禹步 back through it, and it breaks the willow behind him.
// Locked here: each is the book's (its data and its words), each is played its way by the human-like hand and not by a lazy
// one, and a level without the keys never meets any of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../scripts/games/fighter.js';
import { bot } from '../scripts/games/bots/fighter.js';
import { playOnce } from '../tools/board-bots.mjs';
import { loadContent } from '../scripts/content.mjs';

const content = loadContent();
const level = (id) => content.games.games.flatMap((g) => g.levels ?? []).find((l) => l.id === id);
const taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);
/** One bout by `hand`, its last state kept (tools/board-bots.mjs plays it; the spy keeps what tick made). */
function bout(id, hand = bot, seed = 'ground-1', reaction = 200) {
  let last = null;
  const spy = { ...F, tick: (s, ms) => (last = F.tick(s, ms)), act: (s, d) => { const r = F.act(s, d); last = r.state ?? last; return r; } };
  const run = playOnce(spy, hand, { seed, deal: { levels: [level(id)] }, reaction, limit: 240000 });
  return { run, s: last };
}
const toward = (x) => Math.sign(x.foe.x - x.me.x) || 1;
const LAZY = {
  mash: (x) => (x.end ? null : { g: (x.t / 150 | 0) % 2 ? 'light' : 'heavy' }),
  wall: (x) => (x.in.block ? null : { g: 'block', on: true }),
  idle: () => null,
  flick: (x) => (x.end ? null : { g: 'walk', dir: (x.t / 100 | 0) % 2 ? toward(x) : 0 }),
  fire: (x) => (x.end ? null : { g: 'light', motion: ['d', 'df', 'f'] }), // the 掌心火 and nothing else: smoke, but no walk to the edge
};

test('北风: the 腊八 first bout is the book\'s — before the final at 09-laba, the wind south, won by the push alone', () => {
  const sc = Object.values(content.chapters).map((c) => c.scenes['09-laba']).find(Boolean);
  assert.deepEqual(sc.show.filter((c) => c.card === 'board').map((c) => c.id), ['dabi-beifeng', 'dabi-final']);
  const L = level('laba-beifeng'), t = taskOf('dabi-beifeng');
  assert.deepEqual([t.game, t.kind, t.grant.units], ['fighter', 'board', 2.5]);
  assert.equal(L.me.book, 'g8');
  assert.deepEqual([L.stage.win, L.stage.wind.dir, L.foe.rules.moves.ice.kind, L.foe.rules.ai.hold], ['push', 1, 'fire', true]);
  assert.match(L.lines.cough.zh, /咳一声，退半步/);
  assert.match(L.lines.out.zh, /伸手一推/);
  assert.match(L.ready.zh, /旗往南扯/);
});

test('北风: the hand plays it as the book does — his fire meets hers, she coughs back to the edge, he pushes; lazy hands never', () => {
  for (const seed of ['ground-1', 'ground-2', 'ground-3']) {
    const { run, s } = bout('laba-beifeng', bot, seed);
    assert.ok(run.won, `${seed}: won`);
    assert.equal(s.end.kind, 'out', `${seed}: by the push`);
    assert.equal(s.stars, 3);
    // the book's seventh cough came of the 土墙 swallowing every fire; his 掌心火 (2026-12-21) meets one in two (its cooldown
    // against hers) and the ones that reach her push her too — so fewer coughs before the edge: 4 · 7 · 4 on these seeds (2 to 6
    // on bot-1..20). Her fire's cooldown (600–900), its speed, the wind's step back (12–30), the edge and 护体 were tried on her
    // side: none brought every seed to six — what gets through pushes her to the edge first.
    assert.ok(s.tally.cough >= 4, `${seed}: ${s.tally.cough} coughs before the edge`);
  }
  // won any other way (her footing emptied): clumsy, never the book's three
  const s0 = F.newGame('x', 1, { levels: [level('laba-beifeng')] });
  const yielded = F.tick({ ...s0, foe: { ...s0.foe, bal: 0 } }, 3000);
  assert.ok(yielded.won && yielded.end.kind === 'yield' && yielded.stars < 3, `yield: ${yielded.stars}`);
  for (const [name, hand] of Object.entries(LAZY)) assert.equal(bout('laba-beifeng', hand).run.won, false, `${name} must not win`);
});

test('潭: 邹青松\'s 火遁 — a red streak to him, no guard stops it; down in the pond a low 拳 puts it out (the bot does, a stander takes it)', () => {
  const L = level('zou-chase'), dun = L.foe.rules.moves.dun;
  assert.ok(L.stage.pond.from < L.stage.pond.to && L.stage.pond.to < 300, 'the pond at his end');
  assert.deepEqual([dun.pierce, dun.steady, L.foe.rules.ai.dun > 0], [true, true, true]);
  assert.match(L.lines.splash.zh, /一捧潭水/);
  let splashes = 0;
  for (const seed of ['ground-1', 'ground-2', 'ground-3']) {
    const { run, s } = bout('zou-chase', bot, seed);
    assert.ok(run.won, `${seed}: stood through`);
    splashes += s.tally.splash ?? 0;
  }
  assert.ok(splashes >= 3, `${splashes} splashes in three bouts`);
  // a hand that stands where it starts and guards: the 火遁 comes through the guard
  const { s } = bout('zou-chase', LAZY.wall);
  assert.ok((s.tally.dun ?? 0) > 0 && !s.tally.splash, 'the stander is never in the water');
  for (const [name, hand] of Object.entries(LAZY)) assert.equal(bout('zou-chase', hand).run.won, false, `${name} must not stand through`);
});

test('九宫: 老井\'s finger no guard stops; 禹步 through it breaks the willow behind him — the bot does it', () => {
  const L = level('laojing-hetan');
  assert.equal(L.foe.rules.moves.poke.pierce, true);
  assert.ok(L.stage.jiugong.open > 0);
  assert.match(L.lines.willow.zh, /柳树/);
  let willows = 0;
  for (const seed of ['ground-1', 'ground-2', 'ground-3']) {
    const { run, s } = bout('laojing-hetan', bot, seed);
    assert.ok(run.won, `${seed}: stood through`);
    willows += s.tally.willow ?? 0;
  }
  assert.ok(willows >= 2, `${willows}: the finger gone by through 禹步`);
  // a guard held through it: the finger lands
  const s0 = F.newGame('x', 1, { levels: [level('laojing-hetan')] });
  let s = F.act({ ...s0, t: 2000, intro: 0, foe: { ...s0.foe, x: s0.me.x + 150, think: 1e9 } }, { g: 'block', on: true }).state;
  s = { ...s, foe: { ...s.foe, act: { k: 'poke', at: s.t, m: { startup: 10, active: 120, recover: 400 }, hit: false } } };
  const hp = s.me.hp;
  s = F.tick(s, 200);
  assert.ok(s.me.hp < hp, `guarded, the finger still lands (${hp} → ${s.me.hp})`);
});

test('a level without the ground meets none of it: no smoke, no 火遁, no willow', () => {
  for (const id of ['laba-jiuceng', 'futian', 'xinmo-3']) {
    const { s } = bout(id, bot, 'ground-1');
    assert.equal(s.smoke, undefined, id);
    for (const k of ['cough', 'coughMe', 'push', 'dun', 'splash', 'willow']) assert.equal(s.tally[k], undefined, `${id}: ${k}`);
  }
});
