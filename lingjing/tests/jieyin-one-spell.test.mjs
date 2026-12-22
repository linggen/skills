// One spell, one place (Hanli 2026-12-06: 「每个手印会出相应的法术, 打到靶子有法术特效和破坏力. 这个特效和破坏力要和塔防里应用时的
// 一致」 · 「可以，按守墙关的比例统一」): what a 结印 spell does and how it looks is decided in games/jieyin/spellbook.js alone.
// Every 塔防 host (守墙关 · 守家 · 撒豆布阵 · 撒豆冲关), the trial (法术试炼) and 师父传印's dummy keep only a unit (what one power is
// worth on their board) and their own pacing. This lock fails when a host's data or code holds a spell's numbers or look
// again — the second copy that drifted before (four damage tables, one per host).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { REFERENCE_UNIT, SPELLS, lookOf, spellIds, spellOf, spellOn } from '../scripts/games/jieyin/spellbook.js';
import { hitOf } from '../scripts/games/jieyin/lesson-range.js';
import { strike } from '../scripts/games/jieyin/duel.js';
import { castJieyin, newGame, pick, reachY, setFocus, spellMul, step, withRoots } from '../scripts/games/shouqiang/core.js';
import { jieyinCast, levelsFrom, newGame as shouluGame, spawnAt, step as shouluStep } from '../scripts/games/shoulu/core.js';
import { jieyinCfg } from '../scripts/games/shoulu.js';
import { aim as sdAim, castJieyin as sdCast, colMid, dpsOf, jieyinState as sdState, newGame as sdGame, step as sdStep, TOP } from '../scripts/games/sadoushou/core.js';
import { ladderOf } from '../scripts/games/sadoushou.js';
import { withEngine } from './shoulu-levels.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const json = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
const text = (p) => fs.readFileSync(at(p), 'utf8');
const jieyin = json('worlds/jiuding/levels/jieyin.json');
const shouqiang = json('worlds/jiuding/levels/shouqiang.json');
const sadoushou = json('worlds/jiuding/levels/sadoushou.json');
const chuanyin = json('worlds/jiuding/chuanyin.json');

// What a spell does or looks like: never a host's to say.
const SPELL_KEYS = ['dmg', 'power', 'shape', 'root', 'slow', 'push', 'secs', 'radius', 'splash', 'fly', 'width', 'for', 'around', 'wuxing', 'element', 'counter', 'beats', 'tint', 'look', 'burst', 'stay'];
const hostRows = () => [
  ...jieyin.hosts.shoulu.moves.map((m) => ['守家 hosts.shoulu.moves', m]),
  ...shouqiang.jieyin.moves.map((m) => ['守墙关 jieyin.moves', m]),
  ...Object.entries(sadoushou.jieyinSets).filter(([k]) => !k.startsWith('_')).flatMap(([set, rows]) => (Array.isArray(rows) ? rows : rows.moves ?? []).map((m) => [`撒豆布阵 jieyinSets.${set}`, m])),
];
const moveOf = (m) => m.jieyin ?? m.id;

test('the host rows hold no spell: no damage, shape, hold, flight or look — only which move, its gate and the host\'s own pacing', () => {
  const rows = hostRows();
  assert.ok(rows.length >= 3 + 9, 'every host\'s rows are read');
  for (const [where, m] of rows) for (const k of SPELL_KEYS) assert.ok(!(k in m), `${where} ${m.id}: \`${k}\` is spellbook.js's (games/jieyin/spellbook.js)`);
  // the trial's field: only geometry (lane, near, push share, wall) and the status's name — never its damage or seconds
  for (const [id, fx] of Object.entries(jieyin.doufa.effects)) {
    for (const k of ['dmg', 'power', 'root', 'slow', 'for', 'element']) assert.ok(!(k in fx), `doufa.effects.${id}: \`${k}\` is spellbook.js's`);
    assert.ok(fx.status == null || typeof fx.status === 'string', `doufa.effects.${id}: the status's seconds are the spell's root/for`);
  }
  for (const k of ['elements', 'counter']) assert.ok(!(k in jieyin.doufa), `doufa.${k}: 五行 is spellbook.js's`);
  assert.ok(Number.isFinite(jieyin.hosts.shoulu.unit) && Number.isFinite(jieyin.doufa.unit), 'a host says what one power is worth, nothing more');
});

test('every move a host, the trial or the master offers is a spell of the book, with a look', () => {
  const offered = new Set([
    ...hostRows().map(([, m]) => moveOf(m)),
    ...Object.keys(jieyin.doufa.xiao), ...jieyin.doufa.fa, ...Object.keys(jieyin.doufa.da),
    ...chuanyin.book.flatMap((r) => r.move ?? []),
  ]);
  for (const id of offered) {
    assert.ok(spellOf(id), `${id}: a row of SPELLS`);
    assert.ok(lookOf(id)?.art, `${id}: a look`);
    assert.ok(fs.existsSync(at(`scripts/games/jieyin/art/${lookOf(id).art}.webp`)), `${id}: its picture`);
  }
  assert.ok(Object.isFrozen(SPELLS) && Object.isFrozen(SPELLS.feijian), 'the table is read, never written');
});

// The resolvers and painters: they read the spellbook and name no move (a move's name is data; a table keyed by move names
// in code is a second spellbook).
const CODE = [
  'scripts/games/shouqiang/core.js', 'scripts/games/shouqiang.js', 'tools/shouqiang/src/play.js',
  'scripts/games/shoulu/core.js', 'scripts/games/shoulu/draw.js',
  'scripts/games/sadoushou/core.js', 'tools/sadoushou/src/play.js', 'scripts/games/sadou/core.js', 'tools/sadou/src/play.js',
  'scripts/games/jieyin/duel.js', 'scripts/games/doufa/field.js', 'scripts/games/doufa.js',
  'scripts/games/jieyin/lesson.js', 'scripts/games/jieyin/lesson-range.js', 'scripts/games/jieyin/fx-canvas.js', 'scripts/games/jieyin/flight.js',
];
// the one name allowed, and why: 守墙关's first cast line is the 飞剑's (the story's first seal), a gate, not a number
const ALLOWED = { 'scripts/games/shouqiang.js': ['feijian'] };
const READS = {
  'scripts/games/shouqiang/core.js': /spellOn\(/, 'scripts/games/shoulu/core.js': /spellOn\(/, 'scripts/games/sadoushou/core.js': /spellDoes\(/,
  'scripts/games/jieyin/duel.js': /spellOf\(/, 'scripts/games/jieyin/lesson-range.js': /spellOn\(/,
  'scripts/games/shoulu/draw.js': /drawSpell\(/, 'scripts/games/jieyin/fx-canvas.js': /lookOf\(/,
  'tools/shouqiang/src/play.js': /lookOf\(/, 'tools/sadoushou/src/play.js': /lookOf\(/,
  'scripts/games/sadou/core.js': /spellDoes\(/, 'tools/sadou/src/play.js': /lookOf\(/,
};
test('the resolvers and painters read the spellbook and name no move; no tint or damage table of their own', () => {
  const names = spellIds().join('|');
  // a quoted name ('huodan', /^huodan/) or a table keyed by one ({ huodan: 160 })
  const literal = new RegExp(`(?:['"\`/^]|[{,]\\s*)(${names})(?:['"\`/]|\\s*:)`, 'g');
  for (const f of CODE) {
    const src = text(f).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const hits = [...src.matchAll(literal)].map((m) => m[1]).filter((n) => !(ALLOWED[f] ?? []).includes(n));
    assert.deepEqual(hits, [], `${f} names moves: their numbers and looks are spellbook.js's`);
    assert.ok(!/\b(?:WUXING|SPRITE)\b/.test(src), `${f}: a table of looks of its own (by element or by move)`);
    if (READS[f]) assert.match(src, READS[f], `${f} reads the spellbook`);
  }
});

/* ── parity: the same spell does the same on every board, in its unit ── */
test('the dummy: its number is the spell\'s power at the reference unit (守墙关\'s), × his mastery; holds as the book says', () => {
  for (const id of spellIds()) {
    const s = spellOf(id), h = hitOf(id);
    assert.equal(h.n, Math.round(s.power * REFERENCE_UNIT), id);
    assert.equal(h.root, s.root ?? 0, `${id}: root`);
    assert.equal(h.push, s.push ?? 0, `${id}: push`);
    assert.equal(hitOf(id, { K: 1.2 }).n, Math.round(s.power * REFERENCE_UNIT * 1.2), `${id}: mastery`);
  }
});

test('守墙关: a cast on a plain beast does power × the reference unit (× its 相克 only)', () => {
  const kit = withRoots(shouqiang, json('worlds/jiuding/creatures.json').creatures);
  const level = { ...kit.levels[0], jieyinWhen: 'always' };
  for (const m of kit.jieyin.moves.filter((r) => spellOf(r.id).power > 0)) {
    const g = newGame(kit, level, { seed: `lock-${m.id}` });
    for (let t = 0; t < level.leadSec + 0.3; t += 0.1) step(g, 0.1);
    pick(g, 'open-jian');
    for (let i = 0; i < 400 && !g.beasts.some((b) => b.y >= reachY(g) && b.hp > 0); i += 1) step(g, 0.1);
    g.cool.sword = g.cool.fox = 999;
    g.marks = new Set([...(g.marks ?? []), ...kit.jieyin.moves.map((r) => r.from).filter(Boolean)]);
    const b = g.beasts.find((x) => x.y >= reachY(g) && x.hp > 0);
    Object.assign(b, { hp: 1e6, max: 1e6 });
    setFocus(g, b.id);
    g.cool.jieyin = 0;
    if (!castJieyin(g, m.id)) continue; // gated on this board's marks: the data test above still holds it
    const hits = [];
    for (let t = 0; t < 2; t += 1 / 60) { step(g, 1 / 60); hits.push(...g.events.filter((e) => e.t === 'hit' && e.kind === 'spell' && e.id === b.id)); g.events.length = 0; }
    assert.ok(hits.length, `${m.id}: it lands`);
    const mul = spellMul(g, { ...spellOf(m.id), id: m.id }, b);
    assert.equal(hits[0].dmg, spellOn(m.id, { unit: REFERENCE_UNIT, mul }).dmg, `${m.id}: power × 320 × 相克`);
  }
});

test('守家: a cast on its target does power × the host\'s unit — the same ratio as 守墙关 and the dummy', () => {
  const reg = json('worlds/jiuding/games.json'), host = jieyin.hosts.shoulu;
  const lv = levelsFrom(withEngine(reg.games.find((g) => g.id === 'shoulu' && g.levels))).find((l) => l.pace === 'intense'); // 后山, the engine's fixed board (tests/shoulu-levels.mjs)
  for (const m of host.moves) {
    const g = shouluGame(lv, { seed: `lock-${m.id}`, headless: true }), cfg = jieyinCfg(host, lv);
    const b = spawnAt(g, 'yezhu', 300);
    b.hp = b.max = 1e6;
    assert.equal(jieyinCast(g, m.id, cfg), true, m.id);
    for (let i = 0; i < 120 && b.hp === 1e6; i += 1) shouluStep(g, 1 / 30);
    assert.equal(1e6 - b.hp, spellOn(moveOf(m), { unit: host.unit }).dmg, `${m.id}: power × ${host.unit}`);
  }
});

test('撒豆布阵: a cast on the 大妖 does power × the set\'s unit (s of the squad\'s attack) × bossMul; the holds as the book says', () => {
  for (const base of [...ladderOf(sadoushou), sadoushou.levels.find((l) => l.story && l.jieyin)].filter(Boolean)) {
    const level = { ...base, waves: [], belt: { ...base.belt, lines: [] } }; // the 大妖 alone, out at once
    const g = sdGame(sadoushou, level, { seed: 'lock' }), c = g.jieyin;
    for (let i = 0; i < 900 && !(sdState(g).ready && g.boss?.z < TOP); i += 1) { sdAim(g, colMid('M')); sdStep(g, 1 / 30); }
    assert.ok(sdState(g).ready && g.boss.z < TOP, `${base.id}: the 大妖 is out, on the road`);
    for (const m of c.moves) {
      g.boss.hp = g.boss.hpMax = 1e9; g.boss.holdT = 0; g.spellCool = 0; g.events.length = 0;
      assert.equal(sdCast(g, m.id, 'middle'), true, `${base.id} ${m.id}`);
      const e = g.events.find((x) => x.t === 'spell'), d = spellOn(m.id, { unit: c.unit, mul: c.bossMul ?? 1 });
      assert.equal(e.dmg, Math.round(dpsOf(g) * d.dmg), `${base.id} ${m.id}: dps × power × ${c.unit} s × bossMul`);
      assert.equal(e.root, d.root, `${base.id} ${m.id}: root`);
      if (d.root) assert.equal(g.boss.holdT, d.root, `${base.id} ${m.id}: the 大妖 stands`);
    }
  }
});

test('the trial: a hit is power × the trial\'s unit, a hold lasts the spell\'s seconds', () => {
  const kit = jieyin;
  for (const id of spellIds()) {
    const s = spellOf(id), r = strike({ move: id }, { status: {} }, kit, 0);
    assert.equal(r.dmg, s.power * kit.doufa.unit, id);
    const name = kit.doufa.effects[id]?.status;
    if (name && (s.root ?? s.for)) assert.deepEqual(r.status, { [name]: (s.root ?? s.for) * 1000 }, `${id}: its hold`);
  }
});

/* ── the ladder of strength (Hanli 2026-12-10: 「手印越复杂, 法术越强大」) ── */
test('more seals, a stronger spell: within a family (spellbook `family`) a spell at more seals is stronger and lands no smaller; the strongest at each count rises; 灵力 by seals', async () => {
  const { sequenceFor } = await import('../scripts/games/jieyin/sets.js');
  const { costOf } = await import('../scripts/games/jieyin/duel.js');
  const D = jieyin.doufa;
  // a move's seals: a 小招 or 法术 one (its shape, its 文); a 大招 its sequence — the same count on a phone and a Mac
  const sealsOf = (id) => {
    if (!D.da[id]) return 1;
    const [phone, desk] = ['phone', 'desk'].map((set) => sequenceFor(jieyin, D.da[id].move, set).length);
    assert.equal(phone, desk, `${id}: as many seals with one hand as with two`);
    return phone;
  };
  // strength: the harm, or — for a spell that does none (木藤, 掌风) — the seconds it holds
  const strength = (s) => (s.power > 0 ? s.power : s.root ?? 0);
  const SHAPE = ['one', 'spear', 'row', 'ring'];
  const reach = (s) => SHAPE.indexOf(s.shape) * 1000 + (s.radius ?? s.width ?? 0);
  const ids = [...Object.keys(D.xiao), ...D.fa, ...Object.keys(D.da)];
  for (const id of Object.keys(D.da)) assert.ok([2, 3].includes(sealsOf(id)), `${id}: two or three seals (「最多3个」)`);
  const families = Map.groupBy(ids.filter((id) => spellOf(id).family), (id) => spellOf(id).family);
  assert.ok(families.get('huo')?.length === 3, 'the 火 family at one, two and three seals: 火弹 → 两印 · 火蛋 → 三印 · 火蛋');
  for (const [fam, rows] of families) {
    const by = rows.sort((a, b) => sealsOf(a) - sealsOf(b));
    for (let i = 1; i < by.length; i += 1) {
      const [lo, hi] = [spellOf(by[i - 1]), spellOf(by[i])];
      assert.ok(sealsOf(by[i]) > sealsOf(by[i - 1]), `${fam}: one spell per count`);
      assert.ok(strength(hi) > strength(lo), `${fam}: ${by[i]} (${strength(hi)}) stronger than ${by[i - 1]} (${strength(lo)})`);
      assert.ok(reach(hi) >= reach(lo), `${fam}: ${by[i]} lands no smaller than ${by[i - 1]}`);
    }
  }
  const best = (n) => Math.max(...ids.filter((id) => sealsOf(id) === n).map((id) => spellOf(id).power));
  assert.ok(best(1) < best(2) && best(2) < best(3), `the strongest at 1 · 2 · 3 seals: ${best(1)} · ${best(2)} · ${best(3)}`);
  assert.ok(costOf(jieyin, 'fa') < costOf(jieyin, 'da', 2) && costOf(jieyin, 'da', 2) < costOf(jieyin, 'da', 3), '灵力: 25 · 40 · 60');
  assert.equal(jieyin.moves.huodan.bonus.on, false, 'strong by its seals, not by one hand or two (the bonus stays off)');
});
