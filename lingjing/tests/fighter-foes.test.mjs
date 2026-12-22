// Every foe of 格斗 has a Street Fighter character's specials — the same number, the same kinds (2026-12-21, Hanli: 「其他格斗的对手,
// 都按照街霸任务设计技能. 不必完全一样, 差不多就行. 数量, 种类一样」). games/fighter/kits.js is the one table; held here: it is the models'
// in number and kind, doc/games.md says the same, every level names a kit and one person has one kit, each special is thrown
// against a hand that plays, has a picture on her own sheet, and is met the way the pause list says.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../scripts/games/fighter.js';
import { rulesOf } from '../scripts/games/fighter/core.js';
import { KINDS, KITS } from '../scripts/games/fighter/kits.js';
import { lookClip } from '../scripts/games/fighter/draw.js';
import { bot } from '../scripts/games/bots/fighter.js';
import { playOnce } from '../tools/board-bots.mjs';
import { loadContent } from '../scripts/content.mjs';

const { games, history } = loadContent().games;
const LEVELS = [...games, ...(history ?? [])].filter((g) => g.mechanic === '格斗').flatMap((g) => g.levels ?? []);
const level = (id) => LEVELS.find((l) => l.id === id);
const DOC = fs.readFileSync(new URL('../doc/games.md', import.meta.url), 'utf8');

/* The models' own specials, by kind, as Street Fighter II has them (Dan and Rose: Alpha). */
const MODELS = {
  'Chun-Li': ['rapid', 'shot', 'spin'], //          百裂脚 · 气功拳 · 回旋鹤脚
  Balrog: ['rise', 'rush', 'rush'], //              Dash Uppercut · Dash Straight · Turn Punch
  Sagat: ['rise', 'rush', 'shot'], //               Tiger Uppercut · Tiger Knee · Tiger Shot
  Dan: ['rise', 'shot', 'spin'],
  Zangief: ['burst', 'grab'], //                    Lariat · Spinning Piledriver
  Guile: ['rise', 'shot'],
  Dhalsim: ['blink', 'burst', 'shot'], //           Yoga Teleport · Flame · Fire
  Ken: ['rise', 'shot', 'spin'],
  Rose: ['grab', 'rush', 'shot', 'turn'], //        Soul Throw · Spiral · Spark · Reflect
  Cammy: ['rise', 'rush', 'spin'], //               Cannon Spike · Spiral Arrow · Spin Knuckle
  'Fei Long': ['rapid', 'rise', 'spin'], //         Rekka-ken · Shienkyaku · Rekku-kyaku
  Blanka: ['burst', 'rise', 'rush'], //             Electric Thunder · Vertical · Rolling Attack
  Ryu: ['rise', 'shot', 'spin'],
};

test('each kit is its model\'s in number and kind; doc/games.md\'s table says the same', () => {
  for (const [id, kit] of Object.entries(KITS)) {
    assert.deepEqual(kit.specials.map((x) => x.sp).sort(), MODELS[kit.model], `${id} · ${kit.model}`);
    for (const x of kit.specials) {
      assert.ok(KINDS[x.sp] && x.name.zh && x.name.en, `${id}.${x.k}`);
      assert.ok(DOC.includes(x.name.zh) && DOC.split('\n').some((l) => l.startsWith('|') && l.includes(kit.model) && l.includes(`${x.name.zh} \`${x.sp}\``)), `${id}: 「${x.name.zh}」 \`${x.sp}\` in ${kit.model}'s row of games.md`);
    }
  }
});

test('every 格斗 level names a kit, and one person has one kit (马小宝 two: 古二, before his mirror, and 古六)', () => {
  const of = {};
  for (const l of LEVELS) {
    assert.ok(KITS[l.foe.kit], `${l.id}: a kit`);
    (of[l.foe.name.zh] ??= new Set()).add(l.foe.kit);
  }
  for (const [who, kits] of Object.entries(of)) assert.equal(kits.size, who === '马小宝' ? 2 : 1, `${who}: ${[...kits]}`);
  assert.deepEqual(Object.keys(KITS).filter((k) => !LEVELS.some((l) => l.foe.kit === k)), [], 'no kit nobody has');
});

test('each special has a picture on her own sheet, never her standing still', () => {
  for (const l of LEVELS) {
    const meta = JSON.parse(fs.readFileSync(new URL(`../worlds/jiuding/${l.foe.look.sheet}.json`, import.meta.url), 'utf8'));
    for (const x of KITS[l.foe.kit].specials.filter((y) => y.look)) {
      const [name, clip] = lookClip(meta, x.k, x.look, l.foe.look.clips);
      assert.notEqual(clip, meta.clips.idle, `${l.id}: ${x.k} → ${name}`);
      for (const f of [...clip.frames, ...(clip.beat ?? [])]) assert.ok(meta.frames[f], `${l.id}: ${x.k}: ${f}`);
    }
  }
});

test('every special she has at a level is thrown: against the hand that plays, or the one that stands off and casts', () => {
  const caster = (s) => (s.end || (s.me.cdPf ?? 0) > 0 ? null : { g: 'light', motion: ['d', 'df', 'f'] });
  for (const l of LEVELS) {
    const said = F.foeLines(l, 'zh').join(), want = new Set(KITS[l.foe.kit].specials.filter((x) => said.includes(x.name.zh)).map((x) => x.k)); // what the pause list says she has
    for (let i = 1; i <= 24 && want.size; i += 1) for (const hand of [bot, caster]) {
      let last = null;
      playOnce({ ...F, tick: (s, ms) => (last = F.tick(s, ms)) }, hand, { seed: `kit-${i}`, deal: { levels: [l] }, limit: 120000 });
      for (const k of [...want]) if (last.tally[`sp:${k}`]) want.delete(k);
    }
    assert.deepEqual([...want], [], `${l.id}: never thrown`);
  }
});

/* He at 400, she `d` off, her mind asleep, her special `k` under way. */
function thrown(id, k, d, hand = (s) => s) {
  let s = F.newGame('foes', 1, { levels: [level(id)] });
  s.me.x = 400; s.foe.x = 400 + d; s.foe.think = 1e9; s.foe.moves = 99; s.t = 2000;
  const m = s.R.foe.moves[k];
  s = hand(s);
  s.foe.act = { k, sp: m.sp, at: s.t, m: { startup: 50, active: m.active, recover: m.recover }, hit: false, shot: 0 };
  return F.tick(s, 50 + m.active);
}
const guard = (crouch) => (s) => F.act(s, { g: 'block', on: true, crouch }).state;
const crouch = (s) => F.act(s, { g: 'crouch', on: true }).state;
const up = (s) => { s.me.y = 130; s.me.air = true; s.me.vy = 600; return s; };

test('the kinds, each met as the pause list says', () => {
  const taken = (s) => 100 - s.me.hp, hurt = (s) => (s.snd.hurt ?? 0) + (s.snd.throw ?? 0) > 0;
  // rise: a jumper is caught, a guard stands it off
  assert.ok(hurt(thrown('fushi-lufang', 'tuozhang', 120, up))); assert.ok(!hurt(thrown('fushi-lufang', 'tuozhang', 120, guard(false))));
  // spin: over a man crouching; it carries her in and puts him down
  const spun = thrown('laba-jiuceng', 'xuanren', 250);
  assert.ok(spun.me.down > spun.t - 800 && hurt(spun)); assert.equal(taken(thrown('laba-jiuceng', 'xuanren', 250, crouch)), 0);
  // rush: in from afar; a low one beats the standing guard
  assert.ok(hurt(thrown('heqi', 'dangxiong', 250)) && !hurt(thrown('heqi', 'dangxiong', 250, guard(false))));
  assert.ok(hurt(thrown('qiecuo-laba-jiao', 'tiedi', 200, guard(false))) && !hurt(thrown('qiecuo-laba-jiao', 'tiedi', 200, guard(true))));
  // rapid, burst: blow after blow
  assert.ok(thrown('qinyan', 'liuyun', 100).snd.hurt >= 3); assert.ok(thrown('qiecuo-laba-ji', 'jihuo', 100).snd.hurt >= 2);
  // grab: through the guard; a jump is out of it — but not out of 老井's palm
  assert.ok(hurt(thrown('weibo-ma', 'jiu', 90, guard(false)))); assert.ok(!hurt(thrown('weibo-ma', 'jiu', 90, up)));
  assert.ok(hurt(thrown('laojing-hetan', 'pingzhang', 90, up)));
});

test('turn: his 掌心火 comes back at him; a spin goes over it', () => {
  const cast = (id, k) => thrown(id, k, 300, (s) => { s.n += 1; s.shots.push({ who: 'me', kind: 'palmfire', mv: 'palmfire', el: 'fire', x: s.foe.x - 80, y: 100, vx: 500, id: s.n }); return s; });
  const s = cast('laojing-hetan', 'fanjing');
  assert.equal(s.foe.bal, s.R.foe.bal, 'nothing on her');
  assert.ok(s.tally['hit:fanjing'] === 1 && (s.me.hp < 100 || s.shots.some((x) => x.who === 'foe' && x.vx < 0)));
  assert.equal(cast('laba-jiuceng', 'xuanren').foe.bal, level('laba-jiuceng').foe.rules.bal ?? 100, 'over it');
});

test('祁长松 keeps the boards and his ground: no special of his lifts him or carries him, back or forth', () => {
  const at = rulesOf(level('qiecuo-qichangsong')).foe;
  for (const k of at.kit) assert.ok(!at.moves[k].speed || at.moves[k].sp === 'shot', k);
  assert.equal(at.moves.tuoshan.ground, true);
});

test('the mechanism has no branch by person: core names no special of a kit but the two moves it had', () => {
  const src = fs.readFileSync(new URL('../scripts/games/fighter/core.js', import.meta.url), 'utf8');
  const own = new Set(['ice', 'dun', 'rise', 'spin']); // `rise` · `spin` in core are his
  for (const kit of Object.values(KITS)) for (const x of kit.specials) if (!own.has(x.k)) assert.ok(!new RegExp(`'${x.k}'|\\.${x.k}\\b`).test(src), x.k);
});
