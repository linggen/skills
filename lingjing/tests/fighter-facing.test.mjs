// 格斗's facing (Hanli 12-01, 「切磋 · 秦雁」: 「比武开始小满是背对着对手的, 过程中还是最后也会发生背对对手的情况」). Two facts, each
// decided in one place: how a frame was PAINTED (the sheet's `side` on every frame, tools/fighter-frames.py) and which way
// a fighter FACES (core.js faceEachOther) — draw.js mirrorOf turns the one into the other. The fault was 小满's win1 (the
// 抱拳 he stands in as the bout opens, and the win pose) painted turned left while every frame was laid on as if right, and
// a bout's end that froze whatever way each had last faced. Run: node --test tests/fighter-facing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../scripts/games/fighter/core.js';
import { mirrorOf } from '../scripts/games/fighter/draw.js';
import { bot } from '../scripts/games/bots/fighter.js';

const ART = new URL('../worlds/jiuding/art/games/fighter/', import.meta.url);
const SHEETS = Object.fromEntries(fs.readdirSync(ART).filter((f) => f.endsWith('.json')).map((f) => [f.replace(/\.json$/, ''), JSON.parse(fs.readFileSync(new URL(f, ART), 'utf8'))]));
const REG = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8'));
const LEVELS = REG.games.filter((g) => g.id === 'fighter').flatMap((g) => g.levels ?? []);
const SPAR = { stage: { win: 'yield', timeUp: true, oil: false }, time: 60000, rounds: { wins: 2 } };

/* ── The painted side: declared on every frame ── */

/* Painted facing LEFT, against the convention (looked at, sheet by sheet, 2026-12-01). A new entry here is a decision, not a slip. */
const PAINTED_LEFT = { xiaoman: ['win1'], lufang: ['cutin'] };

test('every frame of every sheet declares the side it was painted (1 right · -1 left); the left-painted are exactly the pinned list', () => {
  assert.equal(Object.keys(SHEETS).length, 9);
  for (const [who, m] of Object.entries(SHEETS)) {
    const left = [];
    for (const [name, fr] of Object.entries(m.frames)) {
      assert.ok(fr.side === 1 || fr.side === -1, `${who}.${name}: no painted side declared (tools/fighter-poses.json \`side\`, 1 or -1)`);
      if (fr.side === -1) left.push(name);
    }
    assert.deepEqual(left, PAINTED_LEFT[who] ?? [], `${who}: frames painted against the convention`);
  }
});

test('mirrorOf is the one turn: a right-painted frame follows the fighter, a left-painted one the other way', () => {
  assert.equal(mirrorOf({ side: 1 }, 1), 1);
  assert.equal(mirrorOf({ side: 1 }, -1), -1);
  assert.equal(mirrorOf({ side: -1 }, 1), -1);
  assert.equal(mirrorOf({ side: -1 }, -1), 1);
  const win = SHEETS.xiaoman.frames.win1;
  assert.equal(mirrorOf(win, 1), -1, '小满 facing right, on his left-painted 抱拳: the picture is mirrored');
});

test('draw.js flips no picture by hand: every sheet picture is laid on through mirrorOf', () => {
  const src = fs.readFileSync(new URL('../scripts/games/fighter/draw.js', import.meta.url), 'utf8');
  assert.equal([...src.matchAll(/drawImage\(sheet\.img/g)].length, 2, 'two places lay a sheet picture on (a frame, the cut-in bust)');
  assert.ok(!/scale\(face \*/.test(src), 'a frame scaled by the fighter\'s face alone');
  assert.ok(!/scale\(mine \?/.test(src), 'the cut-in bust flipped by hand');
  assert.ok((src.match(/mirrorOf\(/g) ?? []).length >= 3, 'a frame, its points, the cut-in bust');
});

/* ── The way a fighter faces: toward the other whenever it is free to ── */

const run = (s, ms) => { for (let t = 0; t < ms; t += 10) s = F.tick(s, 10); return s; };
const dirTo = (s, who) => Math.sign((who === 'me' ? s.foe.x - s.me.x : s.me.x - s.foe.x));
/** Every fighter free to turn faces the other; says who does not. */
const faultsOf = (s) => ['me', 'foe'].filter((w) => dirTo(s, w) !== 0 && F.freeToTurn(s, s[w]) && s[w].face !== dirTo(s, w));
const assertFacing = (s, where) => assert.deepEqual(faultsOf(s), [], `${where}: a free fighter has its back to the other (t ${s.t}, me ${Math.round(s.me.x)} face ${s.me.face}, foe ${Math.round(s.foe.x)} face ${s.foe.face})`);
const asleep = (s) => { s.foe.think = 1e9; s.foe.cd.ice = 1e9; return s; };
const cross = (s) => { [s.me.x, s.foe.x] = [s.foe.x, s.me.x]; s.order = -(s.order ?? 1); return s; };

test('the opening card and the call: both face each other, on every fighting level, before a step and through the 3-2-1', () => {
  for (const level of [...LEVELS, SPAR]) {
    let s = F.newGame('open', 1, { levels: [level] });
    assert.deepEqual([s.me.face, s.foe.face], [1, -1], `${level.id}: opens turned to each other`);
    s = F.withIntro(s);
    for (let t = 0; t < F.INTRO_MS + 200; t += 10) { s = F.tick(s, 10); assertFacing(s, `${level.id} call`); }
  }
});

test('a state taken up again with a fighter turned the wrong way is turned at its next step', () => {
  let s = F.withIntro(F.newGame('resume', 1, { levels: [SPAR] }));
  s = structuredClone(s); s.me.face = -1; s.foe.face = 1;
  assertFacing(F.tick(s, 10), 'resumed in the call');
  s = structuredClone(run(s, F.INTRO_MS + 100)); s.me.face = -1; s.foe.face = 1;
  assertFacing(F.tick(s, 10), 'resumed in play');
});

test('crossing sides: a roll through her turns her at once and him when it ends; a swap of places turns both', () => {
  let s = asleep(run(F.withIntro(F.newGame('cross', 1, { levels: [SPAR] })), F.INTRO_MS + 100));
  s.foe.x = s.me.x + 90;
  s = F.tick(F.act(s, { g: 'ying' }).state, 10); // the roll, forward: through her (the press waits a step in the buffer)
  assert.equal(s.me.act?.k, 'roll', 'the roll began');
  let crossed = false, keptWay = true;
  for (let t = 0; t < 900; t += 10) {
    s = F.tick(s, 10);
    assertFacing(s, 'rolling through');
    if (s.me.x > s.foe.x) { crossed = true; if (s.me.act?.k === 'roll') keptWay &&= s.me.face === 1; }
  }
  assert.ok(crossed, 'he got past her');
  assert.equal(s.me.act, null, 'the roll is over');
  assert.deepEqual([s.me.face, s.foe.face], [-1, 1], 'turned to each other on her far side');
  assert.ok(keptWay, 'a roll keeps its way until it ends (a committed move, on purpose)');
  const swapped = cross(asleep(run(F.withIntro(F.newGame('swap', 1, { levels: [SPAR] })), F.INTRO_MS + 100)));
  assertFacing(F.tick(swapped, 10), 'places swapped');
  assert.deepEqual([F.tick(swapped, 10).me.face, F.tick(swapped, 10).foe.face], [-1, 1]);
});

test('a knock-down and the get-up: the one lying faces the other, across a crossing too', () => {
  let s = asleep(run(F.withIntro(F.newGame('down', 1, { levels: [SPAR] })), F.INTRO_MS + 100));
  s.foe.down = s.t + 700; s.foe.stun = s.foe.down; s.foe.act = null;
  s = cross(s);
  for (let t = 0; t < 1200; t += 10) { s = F.tick(s, 10); assertFacing(s, 'down and up'); }
  assert.equal(s.foe.face, Math.sign(s.me.x - s.foe.x));
});

test('the win and lose poses: both face each other at the end, even from a committed move or a crossing', () => {
  for (const [name, mine] of [['his win', true], ['his loss', false]]) {
    let s = asleep(run(F.withIntro(F.newGame('end', 1, { levels: [SPAR] })), F.INTRO_MS + 100));
    s.me.act = { k: 'roll', at: s.t, m: { startup: 0, active: 600, recover: 80 }, dir: 1, through: true }; // mid-move when it ends
    s = cross(s);
    if (mine) s.foe.bal = 0; else s.me.hp = 0;
    s = run(s, 60);
    assert.ok(s.end, `${name}: the bout ended`);
    assertFacing(s, name);
    assert.deepEqual([s.me.face, s.foe.face], [Math.sign(s.foe.x - s.me.x), Math.sign(s.me.x - s.foe.x)], name);
  }
});

test('the next round: both reset turned to each other, even when they ended crossed', () => {
  let s = asleep(run(F.withIntro(F.newGame('rounds', 1, { levels: [SPAR] })), F.INTRO_MS + 100));
  s = cross(s); s.foe.bal = 0;
  const round = s.round.n;
  for (let t = 0; t < 8000 && s.round.n === round; t += 10) { s = F.tick(s, 10); assertFacing(s, 'a round ending'); }
  assert.equal(s.round.n, round + 1, 'the next round began');
  assert.deepEqual([s.me.face, s.foe.face], [1, -1]);
  for (let t = 0; t < F.ROUND_MS + 100; t += 10) { s = F.tick(s, 10); assertFacing(s, 'the next round\'s call'); }
});

test('whole bouts, a human-like hand against each level: no fighter free to turn ever has its back to the other', () => {
  for (const level of [...LEVELS.slice(0, 12), SPAR]) for (const seed of ['a', 'b']) {
    let s = F.withIntro(F.newGame(seed, 1, { levels: [level] }));
    for (let t = 0; t < 90000 && s.live; t += 10) {
      const hand = bot(s); if (hand) s = F.act(s, hand).state;
      s = F.tick(s, 10);
      assertFacing(s, `${level.id} ${seed}`);
    }
  }
});
