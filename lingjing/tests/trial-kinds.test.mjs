// 试 — the ways a story trial is passed (battle.js § 试, TRIALS; fighter-doufa review § 4.5, 2026-12-12: each main-line 斗法
// plays the book's own puzzle). This holds:
//   · one list: every `trial` in the data names only TRIALS' ways (and its `goal`), and battle.js reads each way it lists;
//   · 听真头 (00-longzhi, 古三): a ring of heads, the true one told by its cry alone; a blow at it passes, any other feeds the
//     beast a turn more, and feeding never changes what he hears next;
//   · 护人 (01-rise, 古九): 豆腐西施 on his rank, the dragons' blows at her, his 护主 in the way; she falls, he has lost; she
//     stands seven of their turns, he has passed;
//   · the lines: the band's player (fightline.js lookahead) finds the true head and keeps her; a player who hits heads at
//     random, or who plays 双龙 as a plain fight, loses where he should.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as B from '../scripts/battle.js';
import { lookahead } from '../scripts/fightline.js';
import { WORDS as BW, battleHtml } from '../scripts/battle-card.js';
import { content, FIGHTS, setupOf } from '../tools/story-fights.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const catalog = Object.fromEntries(content.cards.cards.map(c => [c.id, c]));
const LONGZHI = FIGHTS.find(f => f.id === 'longzhi' && f.scene), DRAGONS = FIGHTS.find(f => f.id === 'foe-shuanglong' && f.scene);
const HEADS = setupOf(LONGZHI), KEEP = setupOf(DRAGONS);

/** Every `trial` the data holds (creatures.json rows and every scene's game): [where, trial]. */
function trialsOf(c) {
  const out = c.creatures.creatures.filter(x => x.trial).map(x => [`creature ${x.id}`, x.trial]);
  for (const [chap, ch] of Object.entries(c.chapters ?? {})) {
    for (const [sid, sc] of Object.entries(ch.scenes ?? {})) {
      for (const e of sc.exits ?? []) if (e.game?.foe?.trial) out.push([`${chap}/${sid}/${e.id}`, e.game.foe.trial]);
    }
  }
  return out;
}
/** The one list: [problem]. */
export function listProblems(c, src) {
  const out = [];
  for (const [where, t] of trialsOf(c)) {
    const ways = Object.keys(t).filter(k => k !== 'goal' && !k.startsWith('_'));
    for (const k of ways.filter(k => !(k in B.TRIALS))) out.push(`${where}: \`${k}\` is no way a trial is passed (battle.js TRIALS)`);
    if (!ways.length) out.push(`${where}: a trial with no way to pass it`);
  }
  for (const k of Object.keys(B.TRIALS)) if (!new RegExp(`trial\\??\\.${k}\\b`).test(src)) out.push(`battle.js never reads trial.${k}`);
  return out;
}

test('one list: every trial in the data is passed one of TRIALS\' ways, and battle.js reads each', () => {
  const src = fs.readFileSync(`${ROOT}scripts/battle.js`, 'utf8');
  assert.deepEqual(listProblems(content, src), []);
  assert.ok(trialsOf(content).some(([w]) => /00-longzhi/.test(w)) && trialsOf(content).some(([w]) => /01-rise/.test(w)), 'the two scenes\' trials are read');
  // Seeded breaks: a way nobody decides, a way the list names that battle.js forgot.
  const bad = { ...content, creatures: { ...content.creatures, creatures: [...content.creatures.creatures, { id: 'x', trial: { flee: 3 } }] } };
  assert.ok(listProblems(bad, src).some(p => /`flee`/.test(p)));
  assert.ok(listProblems(content, src.replaceAll('trial?.keep', 'trial?.kept').replaceAll('trial.keep', 'trial.kept')).some(p => /trial\.keep/.test(p)));
});

/* ── 听真头 ── */
const truthShown = st => st.foe.board.some(m => m.head === st.foe.truth);
const at = (st, pred) => st.foe.board.findIndex(pred);
const shizi = st => st.you.hand.indexOf('shizi');

test('听真头: the ring on its rank, each head\'s cry in the view, the true one\'s the odd one; never shown before his first turn', () => {
  const th = HEADS.foe.trial.true_head;
  assert.ok(th && th.heads === 9 && th.shown === 4, '00-longzhi is 听真头: nine heads, four shown');
  assert.equal(HEADS.foe.trial.survive, undefined, 'the scene\'s trial is the whole of it (world.mjs weighed)');
  for (let k = 0; k < 40; k += 1) {
    const st = B.begin({ ...HEADS, seed: `h|${k}` }, catalog);
    assert.equal(st.foe.board.length, th.shown);
    assert.ok(!truthShown(st), `seed ${k}: the true head shown before he has heard anything`);
    const v = B.view(st);
    assert.ok(v.foe.board.every(m => m.cry?.zh === th.cry.empty.zh), 'every shadow cries the same');
    assert.equal(JSON.stringify(v).includes(`"truth"`), false, 'which head is true is never in the view');
  }
  // Somewhere in the first turns it shows, and its cry is the odd one (one character apart in zh).
  const st = B.begin({ ...HEADS, seed: 'h|1' }, catalog);
  for (let g = 0; g < 30 && !truthShown(st); g += 1) { B.act(st, { kind: 'end' }, 'you'); B.foeTurn(st); st.you.hp = st.you.hpMax; }
  assert.ok(truthShown(st), 'the true head comes round');
  const cries = B.view(st).foe.board.map(m => m.cry.zh);
  assert.equal(cries.filter(c => c === th.cry.true.zh).length, 1);
  assert.equal([...th.cry.true.zh].filter((ch, i) => ch !== [...th.cry.empty.zh][i]).length, 1, 'one character apart');
});

test('听真头: a blow at a shadow or its lead hurts nothing and feeds it a turn; a blow at the true head passes', () => {
  // A shadow, by 石子.
  let st = B.begin({ ...HEADS, seed: 'h|2' }, catalog);
  const hp0 = st.foe.hp, heads0 = st.foe.board.map(m => m.hp);
  assert.ok(B.act(st, { kind: 'play', index: shizi(st), target: { kind: 'minion', index: 0 } }, 'you').ok);
  assert.equal(st.foe.fed, 1);
  assert.deepEqual(st.foe.board.map(m => m.hp), heads0, 'a shadow is not hurt');
  assert.equal(st.foe.hp, hp0);
  // …and at its lead, by the root strike: fed again.
  st.you.mana = 9;
  assert.ok(B.act(st, { kind: 'power' }, 'you').ok);
  assert.equal(st.foe.fed, 2);
  assert.equal(st.foe.hp, hp0, 'its lead is not hurt either');
  // He ends: it takes three turns before his comes again.
  const from = st.log.length;
  B.act(st, { kind: 'end' }, 'you');
  while (st.whose === 'foe' && st.outcome === 'open') B.foeTurn(st);
  if (st.outcome === 'open') assert.equal(st.log.slice(from).filter(e => e.act === 'fed-turn').length, 2, 'two turns more');
  // The true head, by 石子: passed.
  st = B.begin({ ...HEADS, seed: 'h|1' }, catalog);
  for (let g = 0; g < 30 && !truthShown(st); g += 1) { B.act(st, { kind: 'end' }, 'you'); B.foeTurn(st); st.you.hp = st.you.hpMax; }
  st.you.hand.push('shizi'); st.you.mana = 9;
  B.act(st, { kind: 'play', index: st.you.hand.lastIndexOf('shizi'), target: { kind: 'minion', index: at(st, m => m.head === st.foe.truth) } }, 'you');
  assert.equal(st.outcome, 'won');
  assert.equal(st.log.find(e => e.act === 'trial-passed')?.how, 'true_head');
});

test('听真头: feeding buys nothing — the heads he meets on his next turn are the same however many turns it was fed', () => {
  const next = fed => {
    const st = B.begin({ ...HEADS, seed: 'h|3' }, catalog);
    st.you.hp = 999;
    st.you.mana = 9;
    for (let i = 0; i < fed; i += 1) { st.you.powerUsed = false; B.act(st, { kind: 'power' }, 'you'); }
    B.act(st, { kind: 'end' }, 'you');
    while (st.whose === 'foe' && st.outcome === 'open') B.foeTurn(st);
    return st.foe.board.map(m => m.head);
  };
  assert.deepEqual(next(1), next(0));
});

/* ── 护人 ── */
const her = st => st.you.board.find(m => m.kept);

test('护人: she stands on his rank at the door, no 攻 and no 护主; the dragons\' blows go at her, his 护主 first', () => {
  assert.deepEqual(KEEP.foe.trial.keep, { body: 'doufu-xishi', turns: 7 });
  assert.equal(KEEP.foe.trial.yield, undefined, 'no yield at 01-rise: driving them down passes nothing');
  assert.equal(KEEP.foe.trial.outlast, undefined);
  const st = B.begin({ ...KEEP, seed: 'k|1' }, catalog);
  const m = her(st);
  assert.ok(m && m.atk === 0 && !m.taunt, 'she is on his rank, kept');
  assert.equal(B.view(st).you.board.find(x => x.kept)?.id, 'doufu-xishi');
  assert.ok(B.offers(st).every(o => !(o.action.kind === 'attack' && st.you.board[o.action.index] === m && o.ok)), 'she never strikes');
  // The dragons' first turns (he passes, both kept whole): every blow lands on her.
  const from = st.log.length;
  for (let r = 0; r < 4 && st.outcome === 'open'; r += 1) {
    st.you.hp = 999; her(st).hp = 999;
    B.act(st, { kind: 'end' }, 'you');
    B.foeTurn(st);
  }
  const blows = st.log.slice(from).filter(e => e.who === 'you' && (e.act === 'hurt' || e.act === 'hurt-minion') && e.from !== 'return');
  assert.ok(blows.length, 'the dragons struck');
  assert.ok(blows.every(e => e.act === 'hurt-minion' && e.id === 'doufu-xishi'), `a blow went elsewhere: ${JSON.stringify(blows)}`);
  // His 护主 in the way: a body strike takes it first.
  const g = B.begin({ ...KEEP, seed: 'k|2' }, catalog);
  g.you.hp = 999; g.you.board.push({ id: 'tuqiang', name: catalog.tuqiang.name, element: 'earth', atk: 0, hp: 30, hpMax: 30, taunt: true, sick: false, struck: false, uid: 99 });
  g.foe.board.push({ id: 'luying', name: catalog.luying.name, element: 'water', atk: 3, hp: 2, hpMax: 2, taunt: false, sick: false, struck: false, uid: 98 });
  const f2 = g.log.length;
  B.act(g, { kind: 'end' }, 'you');
  B.foeTurn(g);
  const struck = g.log.slice(f2).filter(e => e.who === 'you' && e.from === 'attack');
  assert.ok(struck.length && struck.every(e => e.id === 'tuqiang'), `a strike went round his 护主: ${JSON.stringify(struck)}`);
});

test('护人: she is driven off, he has lost; she stands seven of their turns, he has passed', () => {
  let st = B.begin({ ...KEEP, seed: 'k|3' }, catalog);
  her(st).hp = 1; st.you.hp = 999;
  B.act(st, { kind: 'end' }, 'you');
  B.foeTurn(st);
  assert.equal(st.outcome, 'lost');
  assert.ok(st.log.some(e => e.act === 'kept-fell'));
  st = B.begin({ ...KEEP, seed: 'k|4' }, catalog);
  for (let g = 0; g < 40 && st.outcome === 'open'; g += 1) {
    if (st.whose === 'foe') { B.foeTurn(st); continue; }
    st.you.hp = 999; her(st).hp = 999;
    B.act(st, { kind: 'end' }, 'you');
  }
  assert.equal(st.outcome, 'won');
  assert.equal(st.log.find(e => e.act === 'trial-passed')?.how, 'keep');
  assert.equal(st.foe.endured, 7);
});

/* ── The lines ── */
/* The 1.5 of his level (`st.unit`): 3 off her 8 read 「−5」 while her card went 12 → 8 (the review's shot, 2026-12-12). The log's
   −n is the drop her card shows. */
test('护人: a lunge reads on her — the log\'s −n is what her card lost', () => {
  const st = B.begin({ ...KEEP, seed: 'kapai|arcade|1700000000003' }, catalog);
  st.unit = 1.5;
  const from = st.log.length;
  for (let r = 0; r < 4 && !st.log.slice(from).some(e => e.act === 'hurt-minion' && e.id === 'doufu-xishi'); r += 1) {
    st.you.hp = 999;
    B.act(st, { kind: 'end' }, 'you');
    B.foeTurn(st);
  }
  const hit = st.log.slice(from).find(e => e.act === 'hurt-minion' && e.id === 'doufu-xishi');
  assert.ok(hit && hit.hp > 0, 'a dragon struck her and she stands');
  const before = B.shown(st, hit.hp + hit.amount), after = B.shown(st, hit.hp);
  assert.equal(B.shownEntry(hit, st.unit).amount, before - after, `the log says −${B.shownEntry(hit, st.unit).amount}, her card ${before} → ${after}`);
  // Every blow that leaves its mark standing, at any unit: the −n is the card's drop.
  for (const unit of [1.25, 1.5, 1.75, 2.4]) for (let hp = 1; hp < 12; hp += 1) for (let amount = 1; amount < 6; amount += 1) {
    const t = B.shownEntry({ act: 'hurt-minion', amount, hp }, unit), S = n => Math.max(1, Math.round(n * unit));
    assert.equal(t.amount, Math.max(1, S(hp + amount) - S(hp)), `${amount} off ${hp + amount} at ×${unit}`);
  }
  // Her card reads what she has left, the same number the log's −n came off.
  const html = battleHtml(B.view(st), B.offers(st), { lang: 'zh', words: BW.zh, catalog, board: 5, artBase: '' });
  assert.match(html, new RegExp(`data-id="doufu-xishi"[\\s\\S]*?<span class="bhp">${after}</span>`));
});

const SEEDS = 60;
function rate(setup, line) {
  let won = 0;
  for (let k = 0; k < SEEDS; k += 1) {
    const st = B.begin({ ...setup, seed: `band|${k}` }, catalog);
    for (let g = 0; g < 400 && st.outcome === 'open'; g += 1) {
      if (st.whose === 'foe') { B.foeTurn(st); continue; }
      B.act(st, line(st, k), 'you');
    }
    if (st.outcome === 'won') won += 1;
  }
  return won / SEEDS;
}
/* A player who hits a head at random whenever he has a blow, else plays as the band's player does. */
const atRandom = (st, k) => {
  const os = B.offers(st).filter(o => o.ok && o.action.target?.kind === 'minion' && o.action.target.side !== 'mine'
    && (o.action.kind === 'power' || (o.action.kind === 'play' && o.card?.effect?.damage != null)));
  return os.length ? os[B.hashOf(`${k}|${st.turn}|${st.log.length}`) % os.length].action : lookahead(st);
};

test('the lines: the band\'s player finds the true head and keeps her; at random, or blind to her, he loses where he should', () => {
  const heads = rate(HEADS, st => lookahead(st)), random = rate(HEADS, atRandom);
  assert.ok(heads >= 0.6, `蠪侄: the band's player passes ${(heads * 100).toFixed(0)}%`);
  assert.ok(random <= 0.35 && random < heads - 0.3, `蠪侄: hitting heads at random passes ${(random * 100).toFixed(0)}% (the ear: ${(heads * 100).toFixed(0)}%)`);
  const kept = rate(KEEP, st => lookahead(st)), blind = rate(KEEP, st => lookahead(st, { goal: false }));
  assert.ok(kept >= 0.35, `双龙: the band's player keeps her ${(kept * 100).toFixed(0)}%`);
  assert.ok(blind <= 0.2 && blind < kept - 0.25, `双龙: a player blind to her passes ${(blind * 100).toFixed(0)}% (keeping her: ${(kept * 100).toFixed(0)}%)`);
});
