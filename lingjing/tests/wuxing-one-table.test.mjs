// 相克 is one table (the 格斗 · 斗法 · 结印 series, step 2, 2026-12-11): scripts/wuxing.js. 斗法 (battle.js) and 结印
// (jieyin/spellbook.js COUNTER) each wrote the ring once, and 法术试炼 gave its beasts elements of its own that disagreed with
// creatures.json (犰狳 金 there, 木 in the book). Locked here: the ring is the book's (06-第六回's 《素问》 line), no code file
// but wuxing.js writes it, every reader takes its numbers from it (斗法 ×1.5 / ×0.75 as measured; 结印 its 克 only), and the
// trial's beasts are creatures.json's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as W from '../scripts/wuxing.js';
import * as battle from '../scripts/battle.js';
import { COUNTER, elementOf, overcomes } from '../scripts/games/jieyin/spellbook.js';
import { strike } from '../scripts/games/jieyin/duel.js';
import { fieldStart, fieldTick, rootsOf } from '../scripts/games/doufa/field.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const at = (p) => path.join(here, '..', p);
const json = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
const ZH = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };

test('the ring is the book\'s: 褚先生\'s 《素问》 line, 「X得Y而…」 — Y overcomes X, five times, once each', () => {
  const text = fs.readFileSync(at('story/jiuding-lu/06-第六回.md'), 'utf8');
  const line = text.match(/『(木得金而伐[^』]+)』/)?.[1];
  assert.ok(line, 'the line is in 第六回');
  const pairs = [...line.matchAll(/([木火土金水])得([木火土金水])而/g)].map(([, x, y]) => [ZH[y], ZH[x]]);
  assert.equal(pairs.length, 5);
  assert.deepEqual(Object.fromEntries(pairs), { ...W.BEATS });
  assert.deepEqual([...W.ELEMENTS].sort(), Object.values(ZH).sort());
  assert.ok(Object.isFrozen(W.BEATS) && Object.isFrozen(W.ELEMENTS), 'read, never written');
});

test('相生 (五回 「你推着它们走一圈」) is derived from the ring, never written: 木生火 · 火生土 · 土生金 · 金生水 · 水生木, one lap through all five', () => {
  // the classics' 相生, written here in the test only (the code reads W.FEEDS)
  assert.deepEqual({ ...W.FEEDS }, { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' });
  assert.ok(Object.isFrozen(W.FEEDS));
  let e = 'water'; const lap = [];
  for (let i = 0; i < 5; i += 1) { lap.push(e); e = W.FEEDS[e]; }
  assert.equal(e, 'water');
  assert.equal(new Set(lap).size, 5);
  // the two 撒豆 kits take it from here (their 五行门 · 五行卡)
  for (const f of ['scripts/games/sadou/core.js', 'scripts/games/sadoushou/core.js']) assert.match(fs.readFileSync(at(f), 'utf8'), /FEEDS[^\n]*from '\.\.\/\.\.\/wuxing\.js'/, f);
});

/* THE LOCK: a pair of the ring written as a key and its value (either spelling) anywhere in the code but wuxing.js. */
const PAIR = new RegExp(Object.entries(W.BEATS).map(([a, b]) => `\\b(?:${a}|${W.PINYIN[a]})['"]?\\s*:\\s*['"](?:${b}|${W.PINYIN[b]})['"]`).join('|'));
const copiesIn = (files) => files.filter(([, src]) => PAIR.test(src.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))).map(([f]) => f);
function codeFiles(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) codeFiles(p, out);
    else if (/\.(m?js)$/.test(name) && !/\.min\.m?js$/.test(name)) out.push(p);
  }
  return out;
}
test('no second copy of the ring in the code: every reader imports wuxing.js', () => {
  const files = [...codeFiles(at('scripts')), ...codeFiles(at('tools'))].filter((f) => !f.endsWith(`${path.sep}scripts${path.sep}wuxing.js`)).map((f) => [path.relative(at(''), f), fs.readFileSync(f, 'utf8')]);
  assert.ok(files.length > 100);
  assert.deepEqual(copiesIn(files), [], 'a second copy of 相克: import BEATS (or clash, COUNTER) from scripts/wuxing.js');
  // …and the lock bites, in either spelling, a pair on its own
  assert.deepEqual(copiesIn([['a.js', "const B = { water: 'fire' };"], ['b.js', 'const C = { huo: "jin" }'], ['c.js', "x = { fire: 'earth' }"]]), ['a.js', 'b.js']);
  for (const [f, name] of [['scripts/battle.js', 'battle.js'], ['scripts/games/jieyin/spellbook.js', 'spellbook.js'], ['scripts/duel.js', 'duel.js'], ['scripts/games/fighter/core.js', 'fighter/core.js']]) {
    assert.match(fs.readFileSync(at(f), 'utf8'), /from '(?:\.\.\/)*(?:\.\/)?wuxing\.js'/, `${name} reads the table`);
  }
});

/* THE SECOND LOCK (2026-12-11, 守墙关 phase 1): the element of a talisman family — 剑 metal, 寒 water — written beside its name
   anywhere but wuxing.js FAMILY. 守家 and 守墙关 each wrote 剑 jin · 火 huo · 寒 shui (shoulu/core.js, shouqiang/core.js ELEMENT). */
const FAMILY_LINE = /\b(?:jian|han|sword|frost)['"]?\s*:\s*['"](?:jin|shui|metal|water)['"]/;
const familyCopiesIn = (files) => files.filter(([, src]) => FAMILY_LINE.test(src.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''))).map(([f]) => f);
test('no second table of a talisman\'s element: 守家 and 守墙关 read wuxing.js FAMILY, and give what they gave', async () => {
  const files = [...codeFiles(at('scripts')), ...codeFiles(at('tools'))].filter((f) => !f.endsWith(`${path.sep}scripts${path.sep}wuxing.js`)).map((f) => [path.relative(at(''), f), fs.readFileSync(f, 'utf8')]);
  assert.deepEqual(familyCopiesIn(files), [], 'a talisman\'s element written again: read FAMILY from scripts/wuxing.js');
  // …it bites on the lines the two games had
  assert.deepEqual(familyCopiesIn([['q.js', "export const ELEMENT = { sword: 'jin', fire: 'huo', ground: 'huo', frost: 'shui', jin: 'jin', mu: 'mu', tu: 'tu' };"], ['l.js', "export const ELEMENT = { jian: 'jin', huo: 'huo', han: 'shui' };"], ['ok.js', "const K = { jian: 'sword', han: 'frost' };"]]), ['q.js', 'l.js']);
  for (const f of ['scripts/games/shoulu/core.js', 'scripts/games/shouqiang/core.js']) assert.match(fs.readFileSync(at(f), 'utf8'), /import \{[^}]*\bFAMILY\b[^}]*\} from '(?:\.\.\/)+wuxing\.js'/, `${f} reads FAMILY`);
  const shoulu = await import('../scripts/games/shoulu/core.js'), shouqiang = await import('../scripts/games/shouqiang/core.js');
  assert.deepEqual({ ...shoulu.ELEMENT }, { jian: 'jin', huo: 'huo', han: 'shui', mu: 'mu' }); // + 木藤 (phase 2, 2026-12-13)
  assert.deepEqual({ ...shouqiang.ELEMENT }, { sword: 'jin', fire: 'huo', ground: 'huo', frost: 'shui', jin: 'jin', mu: 'mu', tu: 'tu' });
  for (const [fam, el] of Object.entries(W.FAMILY)) assert.ok(W.ELEMENTS.includes(W.elementOf(el)), `${fam}: ${el} is an element`);
});

test('斗法 keeps its numbers: ×1.5 into what its element overcomes, ×0.75 into what overcomes it, 1 else — the table\'s', () => {
  assert.equal(battle.OVER, 1.5);
  assert.equal(battle.UNDER, 0.75);
  assert.equal(battle.BEATS, W.BEATS);
  for (const a of W.ELEMENTS) for (const b of W.ELEMENTS) {
    const want = W.BEATS[a] === b ? 1.5 : W.BEATS[b] === a ? 0.75 : 1;
    assert.equal(battle.clash(a, b), want, `${a} into ${b}`);
  }
  assert.equal(battle.clash(null, 'fire'), 1);
  assert.equal(battle.clash('fire', undefined), 1);
});

test('结印 takes the table\'s 克 only: ×1.5 where its element overcomes the root, whole where the root overcomes it', () => {
  assert.equal(COUNTER.mult, W.OVER);
  assert.deepEqual(COUNTER.beats, Object.fromEntries(Object.entries(W.BEATS).map(([a, b]) => [W.PINYIN[a], W.PINYIN[b]])));
  assert.equal(elementOf('wood'), 'mu');
  assert.equal(elementOf('mu'), 'mu');
  assert.ok(overcomes('huodan', 'metal') && overcomes('huodan', 'jin'), '火克金, either spelling');
  assert.ok(!overcomes('huodan', 'water') && !overcomes('huodan', 'wood'));
  const kit = { doufa: { unit: 1, effects: {}, combos: [] } };
  const cast = { type: 'cast', tier: 'fa', move: 'huodan', element: 'huo' };
  const into = (root) => strike(cast, { element: root, status: {} }, kit, 0);
  assert.equal(into('metal').counter, true);
  assert.ok(Math.abs(into('metal').dmg / into('earth').dmg - W.OVER) < 1e-9, '克: ×OVER');
  assert.equal(into('water').dmg, into('earth').dmg, '被克: no UNDER in 结印');
});

test('法术试炼: its beasts\' elements are creatures.json\'s roots — the level holds none of its own', () => {
  const lv = json('worlds/jiuding/levels/doufa.json').levels;
  const creatures = json('worlds/jiuding/creatures.json').creatures;
  for (const l of lv) for (const k of [...l.foes, ...(l.boss ? [l.boss] : [])]) {
    assert.ok(!('element' in k), `${l.id} ${k.id}: its element is creatures.json's root`);
    assert.ok(W.elementOf(creatures.find((c) => c.id === k.id)?.root), `${k.id}: a root in creatures.json`);
  }
  const L = lv[0], roots = rootsOf(creatures);
  let f = fieldStart(L, 'roots', roots);
  for (let t = 0; t < (L.boss.at + 1) * 1000; t += 200) f = fieldTick(f, 200, L).field;
  assert.ok(f.beasts.length >= 2);
  for (const b of f.beasts) assert.equal(b.element, roots[b.kind], `${b.kind}`);
  assert.equal(roots.qiuyu, 'wood', '犰狳: 「木的底子」 (07-第七回), not 金');
});
