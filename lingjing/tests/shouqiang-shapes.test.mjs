// 守墙关 phase 2 (the 守墙关 rebuild, 2026-12-12 — Hanli 12-11: 「越往后, 花样越多, 难度越高」): the 合成 cards and the wall's
// new shapes, each decided once in the engine (scripts/games/shouqiang/core.js) and drawn by the play:
//   - 合成: a card of two families (`combo`), offered only on a level that names it, once both families are at COMBO_AT, one a
//     game; its numbers are the spellbook's (`spell`), as a 五样 card's — 冰藤 (寒 + 木), 缚斩 (木 + 剑), 烟 (土 + 火);
//   - two sections (`sections: 2`, or `split: "boss"`): either half down, the wall is down;
//   - from behind (a wave group's lane `back`): up from below the heroes, bitten at the wall's back, shot from the hand he turns with;
//   - climbing from below (`view: "up"`): the play's alone — the engine plays the level the same;
//   - 孙二狗's plank (`plank`): a low wall from the start that slides back once, then holds;
//   - 鯥 (沂水): its 张翅 lays it open, and a 图谱-only beast plays its story board only;
//   - phase 3 (2026-12-13): 黑松岭's own board on the main line, the 土墙 that splits under the 合窳.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BACK, BOTS, COMBO_AT, H, W, backY, biteWall, comboWants, hurt, newGame, offerCards, open, pick, sim, step, wallDown, withRoots } from '../scripts/games/shouqiang/core.js';
import { takenBy } from '../scripts/games/beast-skills.js';
import { spellOf, spellOn } from '../scripts/games/jieyin/spellbook.js';
import { tide } from '../scripts/games/shouqiang/tide.js';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { beastOpen } from '../scripts/rules/reveal.mjs';
import { storyCells, dealtBySeries } from '../scripts/story-cell.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const KIT = read('worlds/jiuding/levels/shouqiang.json'), C = read('worlds/jiuding/creatures.json');
const PLAY = withRoots(KIT, C.creatures);
const lv = (id) => KIT.levels.find((l) => l.id === id);
const card = (id) => KIT.cards.find((c) => c.id === id);
const run = (g, s) => { for (let t = 0; t < s; t += 0.05) step(g, 0.05); };
/** A game in its first wave, the road cleared: the beasts a test puts there are the only ones. */
function fighting(level, seed = 't') {
  const g = newGame(PLAY, { ...level, opening: false, leadSec: 0, countIn: 0 }, { seed });
  for (let i = 0; i < 400 && g.phase !== 'wave'; i += 1) step(g, 0.05);
  g.spawns.length = 0; g.beasts.length = 0; g.events.length = 0;
  return g;
}
const put = (g, kind, x, y, extra = {}) => {
  const k = g.beastKit[kind];
  const b = { id: g.nextId++, kind, x, y, col: null, path: null, off: 0, hp: k.hp * 4, max: k.hp * 4, speed: k.speed, r: k.r, fly: Boolean(k.fly), boss: Boolean(k.boss),
    slow: 0, slowT: 0, freezeT: 0, stunT: 0, burnT: 0, burn: 0, wailT: 0, wailIn: 99, atWall: false, sway: 0, hitBy: new Set(), skills: [], sk: {}, called: false, ...extra };
  g.beasts.push(b);
  return b;
};

// ---- 合成 ----------------------------------------------------------------------------------------------------------

test('合成: three cards of two families each, no family of their own, max 1, their numbers the spellbook\'s', () => {
  const combos = KIT.cards.filter((c) => c.combo);
  assert.deepEqual(combos.map((c) => c.id).sort(), ['he-bind', 'he-icevine', 'he-smoke']);
  for (const c of combos) {
    assert.ok(!c.family && c.max === 1 && c.combo.length === 2, c.id);
    assert.ok(spellOf(c.spell), `${c.id}: its spell ${c.spell}`);
  }
  assert.equal(COMBO_AT, 2);
});

test('合成 offered: only on its rung, once both families are at level 2, first among the three; one a game; never where no card is named', () => {
  const rung = lv('sq-mijing-bingteng'), g = newGame(PLAY, rung, { seed: 'c' });
  const ids = () => open(g).map((c) => c.id);
  assert.ok(!ids().includes('he-icevine'), 'not yet: neither family');
  Object.assign(g.skills, { 'han-slow': 2, 'mu-teng': 1 });
  assert.ok(!ids().includes('he-icevine'), 'not yet: 木 at 1');
  g.skills['mu-teng'] = 2;
  assert.ok(ids().includes('he-icevine'), 'both at 2: it opens');
  for (let i = 0; i < 10; i += 1) assert.ok(offerCards(g).includes('he-icevine'), 'and is always among the three');
  g.skills['he-icevine'] = 1;
  assert.ok(!ids().includes('he-icevine'), 'taken: never again (max 1)');
  // a level naming no cards (the kit's all), a 兽潮 made night (by family): never a 合成
  const any = newGame(PLAY, { ...rung, cards: undefined }, { seed: 'c' });
  Object.assign(any.skills, { 'han-slow': 3, 'mu-teng': 3, 'jian-more': 3, 'tu-qiang': 3, 'huo-blast': 3 });
  assert.deepEqual(open(any).filter((c) => c.combo), [], 'no cards named: no 合成');
  const phase = { cards: ['jian', 'huo', 'han', 'lei', 'jin', 'mu', 'tu'] };
  assert.deepEqual(tide.withPhase(KIT, phase).cards.filter((c) => card(c.id).combo), [], 'a made night deals families only');
});

test('合成 taught on its rung: till it opens, each offer holds a card of a family it waits on; a person builds toward it', () => {
  const g = newGame(PLAY, lv('sq-heisong-erye'), { seed: 'w' });
  assert.deepEqual([...comboWants(g)].sort(), ['jian', 'mu']);
  for (let i = 0; i < 12; i += 1) assert.ok(offerCards(g).some((id) => ['jian', 'mu'].includes(card(id)?.family)), 'a 剑 or 木 card each time');
  Object.assign(g.skills, { 'jian-more': 2, 'mu-teng': 2 });
  assert.deepEqual([...comboWants(g)], [], 'both at 2: nothing more to wait on');
  // the human hand reaches each 合成 on its rung in a third of its games or more
  for (const id of ['sq-mijing-bingteng', 'sq-yanwu-yan', 'sq-heisong-erye']) {
    let made = 0;
    for (let i = 0; i < 20; i += 1) if (Object.keys(sim(PLAY, lv(id), BOTS.human, { seed: `combo|${i}` }).skills).some((k) => card(k)?.combo)) made += 1;
    assert.ok(made >= 6, `${id}: the human hand makes its 合成 ${made}/20`); // measured 2026-12-12: 冰藤 7 · 烟 and 缚斩 more
  }
});

test('缚斩: a held beast cut by the spellbook\'s 缚斩 at its held ×; nothing held, no cut', () => {
  const g = fighting(lv('sq-heisong-erye'));
  g.skills = { 'he-bind': 1 };
  const free = put(g, 'yuanhu', 200, 600);
  const before = free.hp;
  run(g, 0.3);
  assert.equal(free.hp, before, 'nothing held: no cut');
  const held = put(g, 'yuanhu', 300, 600, { rootT: 5, stunT: 5 });
  const h0 = held.hp;
  g.cool.bind = 0;
  run(g, 0.2);
  const want = spellOn('fuzhan', { unit: card('he-bind').unit, held: true }).dmg;
  assert.ok(h0 - held.hp >= want * 0.9, `cut ${h0 - held.hp}, the spellbook says ${want}`);
  assert.ok(want > spellOn('fuzhan', { unit: card('he-bind').unit }).dmg, 'held, it cuts deeper');
});

test('冰藤: what the vine binds is frozen for the hold, then slowed by the 冰锥\'s numbers', () => {
  const g = fighting(lv('sq-mijing-bingteng'));
  g.skills = { 'mu-teng': 2, 'he-icevine': 1 };
  const b = put(g, 'gui', 270, 500);
  g.cool.mu = 0;
  step(g, 0.05);
  const bz = spellOf('bingzhui');
  assert.ok(b.rootT > 0 && b.freezeT > 0, 'bound and frozen');
  assert.ok(b.slowT > b.freezeT && Math.abs(b.slow - bz.slow) < 1e-9, `slowed after (${b.slowT.toFixed(2)} s at ${b.slow})`);
  const g2 = fighting(lv('sq-mijing-bingteng'));
  g2.skills = { 'mu-teng': 2 };
  const c = put(g2, 'gui', 270, 500);
  g2.cool.mu = 0;
  step(g2, 0.05);
  assert.ok(c.rootT > 0 && !(c.freezeT > 0), 'without 冰藤: bound, not frozen');
});

test('烟: a 火符 bursting by the standing earth wall drives the ground beasts back and stands them lost; far from it, no smoke', () => {
  const smoke = (withSmoke, by) => {
    const g = fighting(lv('sq-yanwu-yan'));
    g.skills = { 'huo-blast': 1, ...(withSmoke ? { 'he-smoke': 1 } : {}) };
    g.mound = { y: g.level.wallY - 170, hp: 500, max: 500 };
    const y = by ? g.mound.y - 30 : 300, b = put(g, 'jingjing', 270, y, { hp: 9999, max: 9999 });
    g.cool.huo = 0;
    run(g, 1.2);
    return { g, b, y };
  };
  const on = smoke(true, true), off = smoke(false, true), far = smoke(true, false);
  const sp = spellOf('tuqiang');
  assert.ok(on.b.y < on.y - sp.push * 0.5, `smoked: driven back (${Math.round(on.y)} → ${Math.round(on.b.y)})`);
  assert.ok(on.b.stunT > 0 || on.b.y < on.y - sp.push * 0.5, 'and lost a while');
  assert.ok(off.b.y >= off.y - 5, 'no 烟 card: the 火符 only burns');
  assert.ok(far.b.y >= far.y - 5, 'far from the earth wall: no smoke');
});

// ---- the wall's shapes ---------------------------------------------------------------------------------------------

test('two sections: each half bitten where the beast stands; either half down, the wall is down — though the other stands', () => {
  const g = fighting(lv('sq-yaoyuan-liangduan'));
  assert.equal(g.sections.length, 2);
  assert.equal(g.sections[0].hp + g.sections[1].hp, g.wall);
  const left = put(g, 'jingjing', 100, 700), right = put(g, 'jingjing', 440, 700);
  biteWall(g, left, 50);
  assert.equal(g.sections[0].max - g.sections[0].hp, 50);
  assert.equal(g.sections[1].hp, g.sections[1].max, 'the other half untouched');
  biteWall(g, right, 10);
  assert.equal(g.wall, g.wallMax - 60, 'the whole wall counts every bite');
  biteWall(g, left, g.sections[0].hp);
  assert.ok(g.wall > 0 && wallDown(g), 'the left half down: the wall is down');
  step(g, 0.05);
  assert.equal(g.phase, 'lost');
});

test('split: the 大妖\'s first strike breaks the wall in two, each half the share of what stands', () => {
  const g = fighting(lv('sq-heisong-zhaipo'));
  assert.equal(g.sections, null, 'whole till it strikes');
  const small = put(g, 'jingjing', 100, 700);
  biteWall(g, small, 100);
  assert.equal(g.sections, null, 'a small beast never splits it');
  const boss = put(g, 'heyu', 400, 700);
  biteWall(g, boss, 60);
  assert.equal(g.sections.length, 2);
  assert.ok(g.events.some((e) => e.t === 'split'));
  assert.equal(g.sections[0].hp, (g.wallMax - 100) / 2, 'the left half: half of what stood');
  assert.equal(g.sections[1].hp, (g.wallMax - 100) / 2 - 60, 'the right half took the blow');
});

test('from behind: up from below the board, biting the wall\'s back, in reach once on the board, shot from the hand he turns with', () => {
  const L = { ...lv('sq-xiongya-beihou'), waves: [[['jingjing', 3, 0.4, 0, BACK]]] };
  const g = newGame(PLAY, { ...L, opening: false, leadSec: 0, countIn: 0 }, { seed: 'b' });
  g.skills = { 'jian-more': 1 };
  const seen = [];
  let shotFrom = null, bit = 0;
  for (let i = 0; i < 1200 && g.phase !== 'won' && g.phase !== 'lost'; i += 1) {
    step(g, 0.05);
    for (const b of g.beasts) if (b.back) seen.push(b.y);
    for (const s of g.shots) if (s.kind === 'sword' && !shotFrom) shotFrom = { x: s.x, y: s.y };
    for (const e of g.events) if (e.t === 'wall' && e.back) bit += 1;
    if (g.beasts.some((b) => b.back && b.hp > 0) && g.turned) seen.turned = true;
    g.events.length = 0;
  }
  assert.ok(Math.max(...seen) > H, 'they come up from below the board\'s foot');
  assert.ok(Math.min(...seen) >= backY(g), 'and stop at the heroes\' backs, never past them');
  assert.ok(shotFrom && shotFrom.y > g.at.hero.y && Math.abs(shotFrom.x - g.at.back.x) < 40, `his swords leave the hand he turns with (${JSON.stringify(shotFrom)})`);
  assert.ok(seen.turned, 'he turns round to them');
  assert.equal(g.phase, 'won', 'three, a sword hand: held');
  // idle, they bite the wall's back
  const idle = newGame(PLAY, { ...L, opening: false, leadSec: 0, countIn: 0, cards: [] }, { seed: 'b' });
  idle.skills = {};
  let backBites = 0;
  for (let i = 0; i < 400; i += 1) { step(idle, 0.05); for (const e of idle.events) if (e.t === 'wall' && e.back) backBites += 1; idle.events.length = 0; }
  assert.ok(backBites > 0, 'idle: bitten from behind');
  // 凶崖石台's fourth snake comes round behind him (第五回: 「一条绕过崖口那片黑，从他背后」)
  assert.ok(lv('xiongya-huoshe').waves.every((w) => w.some((grp) => grp[4] === BACK)), 'every wave of the 火蛇 sends one from behind');
});

test('climbing from below is the play\'s alone: the engine plays a turned board as it plays the level unturned', () => {
  const L = lv('sq-heisong-zhaipo');
  assert.equal(L.view, 'up');
  const { view, ...flat } = L;
  for (let i = 0; i < 3; i += 1) {
    const a = sim(PLAY, L, BOTS.human, { seed: `up|${i}` }), b = sim(PLAY, flat, BOTS.human, { seed: `up|${i}` });
    assert.deepEqual([a.won, a.walls, a.t], [b.won, b.walls, b.t]);
  }
  // the play turns it in one place: one Y, every engine y through it
  const play = readFileSync(new URL('../tools/shouqiang/src/play.js', import.meta.url), 'utf8');
  assert.equal((play.match(/H \+ UP_K - y/g) ?? []).length, 1, 'one turn, play.js Y');
});

test('窄坡: the 合窳 charges once it has roared (`bossSpeed`, a pace — its hp and the load unchanged) and splits the wall in a third of the human hand\'s games or more; a 土墙 that holds it is the rest', () => {
  const L = lv('sq-heisong-zhaipo');
  assert.equal(L.split, 'boss');
  const heyu = (over) => {
    const g = newGame(PLAY, { ...L, ...over, opening: false, leadSec: 0, countIn: 0, waves: [[['heyu', 1, 1, 0]]] }, { seed: 'z' });
    for (let i = 0; i < 2000 && !g.beasts.some((x) => x.kind === 'heyu'); i += 1) step(g, 0.05);
    return g.beasts.find((x) => x.kind === 'heyu');
  };
  const [b, s] = [heyu({}), heyu({ bossSpeed: 1 })];
  assert.equal(b.max, s.max, 'the same hp');
  assert.ok(Math.abs(b.speed / s.speed - L.bossSpeed) < 1e-9, 'its pace × bossSpeed');
  let split = 0, won = 0;
  for (let i = 0; i < 20; i += 1) { const r = sim(PLAY, L, BOTS.human, { seed: `lock|${i}` }); if (r.split) split += 1; if (r.won) won += 1; }
  assert.ok(split >= 7, `split in ${split}/20: a shape seen, not a footnote`);
  assert.ok(won >= 17, `the human hand ${won}/20`);
});

test('孙二狗\'s plank: standing from the start before the wall; the first blow drives it back once, then it holds till it breaks', () => {
  const L = lv('yishui-lu6'), g = fighting(L);
  assert.deepEqual([g.mound.y, g.mound.hp], [L.wallY - L.plank.ahead, L.plank.hp]);
  const b = put(g, 'jingjing', 270, g.mound.y - 20, { hp: 9999, max: 9999 });
  g.skills = {};
  const y0 = g.mound.y;
  let slid = 0;
  for (let i = 0; i < 80; i += 1) { step(g, 0.05); for (const e of g.events) if (e.t === 'mound' && e.slid) slid += 1; g.events.length = 0; }
  assert.equal(slid, 1, 'slid once');
  assert.equal(g.mound.y, y0 + L.plank.slide, 'three feet back, and there it stands');
  assert.ok(b.y <= g.mound.y, 'the beast stands at it, not past it');
});

// ---- 鯥 · 沂水 ------------------------------------------------------------------------------------------------------

test('鯥\'s 张翅: in reach, every few seconds it stands drawing breath and takes ×3 — the moment the human hand taps it', () => {
  const g = fighting(lv('yishui-lu6'));
  g.skills = {};
  const lu = put(g, 'lu6', 270, 400, { skills: ['zhangchi'], hp: 1e6, max: 1e6 });
  let open = 0, t = 0;
  for (let i = 0; i < 400; i += 1) { step(g, 0.05); t += 0.05; if (takenBy(lu) > 1) open += 0.05; }
  assert.ok(open > 2 && open < t / 2, `open ${open.toFixed(1)} s of ${t.toFixed(0)}`);
  const s = sim(PLAY, lv('yishui-lu6'), BOTS.human, { seed: 'lu' });
  assert.ok(s.won, 'the human hand holds the bank');
});

test('沂水东岸: a branch slot at 沂水, off the main line — the 西墙 red tag after 09-yishui asks it at 渡口; the book\'s 鯥 stays 砸寨\'s throw', () => {
  const content = loadContent(), tasks = content.tasks.tasks;
  // The main line is Hanli's (10-20): 芦苇里那一等 after ¶8 is 砸寨's, and no story cell places the wall board.
  const cells = storyCells(content);
  assert.ok(!cells.some((c) => c.level === 'yishui-lu6'), 'no story cell: not the main line');
  const reed = cells.find((c) => c.story?.task === 'yishui-reed');
  assert.deepEqual([reed?.game, reed?.story.scene, reed?.story.at], ['zhazhai', '09-yishui', 8], '砸寨\'s throw keeps ¶8');
  // One task deals it — the errand's board, never hosted (so never the drawer's), once.
  const dealers = tasks.filter((t) => t.deal?.lv === 'yishui-lu6');
  assert.deepEqual(dealers.map((t) => [t.id, t.game, t.period, Boolean(t.hosted)]), [['yishui-ban', 'shouqiang', 'once', false]]);
  const asks = content.quests.filter((q) => (q.need ?? []).some((n) => n.task === 'yishui-ban'));
  assert.deepEqual(asks.map((q) => [q.id, q.opens?.done, q.need[0].at]), [['xu-yishui-lu6', '09-yishui', 'dukou']], 'one red tag, after the scene, at 渡口');
  const L = lv('yishui-lu6');
  assert.ok(L.start['mu-teng'] && !L.cards.some((c) => c.id === 'mu-teng'), '阿禾\'s, not his to pick');
  assert.ok(L.waves.flat().some(([k]) => k === 'lu6') && KIT.beasts.lu6.boss);
  let won = 0;
  for (let i = 0; i < 20; i += 1) if (sim(PLAY, L, BOTS.human, { seed: `lock|${i}` }).won) won += 1;
  assert.ok(won >= 17, `the human hand ${won}/20`);
  for (let i = 0; i < 3; i += 1) assert.equal(sim(PLAY, { ...L, start: {} }, BOTS.lazy, { seed: `lock|${i}` }).won, false, 'no sword, no bramble: lost');
});

// 黑松岭 (phase 3, 2026-12-13, Hanli 「上面的都按你建议做」): the book's own board, on the main line.
test('黑松岭窄坡 · 一堵土墙: a story cell in 09-heisong after the 合窳\'s cry (¶12); climbing, split, 阿禾\'s vine — the human hand wins, an idle hand loses', () => {
  const content = loadContent();
  const cell = storyCells(content).find((c) => c.level === 'heisong-tuqiang');
  assert.deepEqual([cell?.game, cell?.story.scene, cell?.story.at, cell?.story.task], ['shouqiang', '09-heisong', 12, 'heisong-tuqiang']);
  const scene = content.chapters['00-zhuji'].scenes['09-heisong'];
  assert.match([].concat(scene.story_after)[0].zh, /哭了一声。$/, 'read up to the cry: the board is where the wall splits');
  const L = lv('heisong-tuqiang');
  assert.deepEqual([L.view, L.split, L.jieyin, L.opening], ['up', 'boss', false, false]);
  assert.ok(L.start['mu-teng'] && !L.cards.some((c) => c.id === 'mu-teng'), '阿禾\'s vine, not his to pick');
  assert.deepEqual([...new Set(L.waves.flat().map(([k]) => k))], ['qique', 'heyu']);
  let won = 0, split = 0;
  for (let i = 0; i < 20; i += 1) { const r = sim(PLAY, L, BOTS.human, { seed: `lock|${i}` }); if (r.won) won += 1; if (r.split) split += 1; }
  assert.ok(won >= 17, `the human hand ${won}/20`);
  assert.ok(split >= 7, `split in ${split}/20: the book's wall, seen`);
  for (let i = 0; i < 5; i += 1) assert.equal(sim(PLAY, L, BOTS.lazy, { seed: `lock|${i}` }).won, false, 'an idle hand loses');
});

test('a 图谱-only beast that plays a board (`beasts`) plays that board only: no 回, so no night, ladder or swapped board sends it', () => {
  const content = loadContent(), s = newState(content, 'zh', new Date(2026, 11, 12));
  Object.assign(s, { tier: content.ladder.tiers.at(-1).id, step: 99 });
  const boardOnly = (C.tupu_only ?? []).flatMap((c) => c.beasts ?? []);
  assert.deepEqual([...boardOnly].sort(), ['huoshe', 'lu6', 'luhuaji'], '守白菜\'s hens, 凶崖\'s 火蛇, 沂水\'s 鯥');
  const dealt = new Set(content.tasks.tasks.filter((t) => !t.hosted && t.deal?.lv).map((t) => t.deal.lv));
  for (const b of boardOnly) {
    assert.equal(beastOpen(content, s, b), false, `${b}: never open to the rules, even at the top`);
    const senders = KIT.levels.filter((l) => l.waves.flat().some(([k]) => k === b)).map((l) => l);
    assert.ok(senders.length >= 1, `${b}: some board sends it`);
    for (const l of senders) assert.ok(l.story && l.realm !== 'branch' && dealt.has(l.id), `${l.id}: only a board of its own task sends ${b}`);
  }
  const nights = read('worlds/jiuding/levels/tide.json').shouqiang.levels;
  for (const n of nights) assert.ok(!(n.kinds ?? []).some((k) => boardOnly.includes(k)) && !boardOnly.includes(n.boss), `night ${n.i}: never sends them`);
});

test('board size: a beast from behind is drawn on the board, never under it (H − 20 the reach, backY above the foot)', () => {
  const g = newGame(PLAY, lv('sq-xiongya-beihou'), { seed: 'z' });
  assert.ok(backY(g) < H - 40 && backY(g) > g.at.fox.y, `backY ${backY(g)}`);
  assert.ok(W === 540 && H === 960);
});
