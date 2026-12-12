// 收服之试 — a beast won by sparing it (Hanli 2026-12-11 「1. 做」, doufa-proposals.md § 3; design.md § 斗法). Held at or under a
// quarter of its 气血 for two of its turns, no blow of his at it, it is 收服: the fight is won, it walks beside him in that pool
// and its 钻石 card is his. Decided in one place, battle.js `spared`; what follows in one, world.mjs `spareAt`. This holds it:
//   · the rule, played: two clean rounds take it, a blow at it starts the count over, a heal back over its quarter does too, the
//     blow that brings it under counts against that round, and a cowering beast plays nothing (its rank still strikes);
//   · a fight with no `spare` carries none of it;
//   · one place: only battle.js writes the `spared` act, only world.mjs writes `state.spared`;
//   · the data: a pool entry with `spare` is a beast the book never meets, its pool keeps two beasts or more without it, and a
//     钻石 card (cards.json `from` kind `tame`) names it and that pool;
//   · the settle: a spared win at 泗水 records it by the pool, hands the card, and the pool no longer deals it — 太行 still does.
// Each check is a function, and a seeded break of each proves it bites.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as BATTLE from '../scripts/battle.js';
import { duel, standFit } from '../scripts/rules.mjs';
import { encounterOf, poolUp, placeOf } from '../scripts/rules/world.mjs';
import { fightSetup } from '../scripts/rules/cards.mjs';
import { pinOf } from '../scripts/rules/pin.mjs';
import { content, FIGHTS, keyOf, NOW, setupOf, stateAt } from '../tools/story-fights.mjs';
import { spareLine } from '../tools/shoufu.mjs';
import { spareWords } from '../scripts/battle-card.js';
import { cuesOf, FALLBACK } from '../scripts/fightsay.js';

process.env.LINGJING_STAMINA_LIMIT ??= '1';
const ROOT = new URL('..', import.meta.url).pathname;
const catalog = Object.fromEntries(content.cards.cards.map(c => [c.id, c]));
const SISHUI = FIGHTS.find(f => keyOf(f) === 'tianma@sishui');
const TAIHANG = FIGHTS.find(f => keyOf(f) === 'tianma@taihang');

/** The rule, played on an engine (battle.js, or a broken copy of it): [problem]. */
export function ruleProblems(B) {
  const out = [];
  const setup = setupOf(SISHUI);
  if (!setup.foe.spare) return ['the 泗水 天马 door carries no `spare`'];
  // A fight brought to its quarter at the start of his turn, its count clean (as if the blow that did it was a round ago).
  const fresh = (seed = 'r') => {
    const st = B.begin({ ...setup, seed }, catalog);
    st.foe.hp = Math.floor(st.foe.hpMax * st.foe.spare.under);
    st.foe.struck = false; st.foe.held = 0; st.foe.charge = { phase: 'spent' };
    return st;
  };
  const round = (st, mine = []) => { for (const a of mine) B.act(st, a, 'you'); B.act(st, { kind: 'end' }, 'you'); B.foeTurn(st); };
  const spared = st => st.outcome === 'won' && st.log.some(e => e.act === 'spared');
  // Two clean rounds.
  let st = fresh();
  if (!B.cowed(st.foe)) out.push('a beast at exactly its quarter is not cowed');
  round(st);
  if (st.outcome !== 'open' || st.foe.held !== 1) out.push(`one clean round: outcome ${st.outcome}, held ${st.foe.held} (want open, 1)`);
  if (st.outcome === 'open') { st.you.hp = st.you.hpMax; round(st); }
  if (!spared(st)) out.push(`two clean rounds do not take it: ${st.outcome}`);
  // A blow at it in the second round starts the count over (his root strike at its lead).
  st = fresh('s'); st.foe.hp = Math.max(st.foe.hp, 12); st.foe.hpMax = Math.max(st.foe.hpMax, Math.ceil(st.foe.hp / st.foe.spare.under) + 8);
  round(st);
  st.you.hp = st.you.hpMax; st.you.mana = st.you.manaMax = 9;
  const hp0 = st.foe.hp;
  round(st, [{ kind: 'power' }]);
  if (st.foe.hp >= hp0) out.push('the root strike did not land (the test fight is not what it thinks)');
  if (spared(st)) out.push('a blow at it in the second round still let it be 收服');
  if (st.outcome === 'open' && st.foe.held !== 0) out.push(`struck, the count stands at ${st.foe.held} (want 0)`);
  // A heal back over its quarter starts it over.
  st = fresh('h');
  round(st);
  st.foe.hp = Math.floor(st.foe.hpMax * st.foe.spare.under) + 1;
  st.you.hp = st.you.hpMax;
  round(st);
  if (spared(st)) out.push('over its quarter at the end of its turn, it was still 收服');
  // Cowering, it plays nothing and strikes with nothing of its own.
  st = fresh('c');
  B.act(st, { kind: 'end' }, 'you');
  const from = st.log.length;
  B.foeTurn(st);
  if (st.log.slice(from).some(e => e.who === 'foe' && ['played', 'power', 'skill'].includes(e.act))) out.push('a cowering beast still played or struck with its own hand');
  // …and holds its 杀招, ready, until he strikes it.
  if (st.foe.signature) {
    st = fresh('k'); st.foe.charge = { phase: 'ready' };
    const at = st.log.length; // its turn begins inside his end
    B.act(st, { kind: 'end' }, 'you');
    B.foeTurn(st);
    if (st.log.slice(at).some(e => e.act === 'unleash')) out.push('a cowering beast let go its 杀招');
  } else out.push('the 泗水 天马 has no 杀招 to hold (test fight)');
  // The blow that brings it under counts against that round.
  st = B.begin({ ...setup, seed: 'u' }, catalog);
  st.foe.hp = Math.floor(st.foe.hpMax * st.foe.spare.under) + 2; st.foe.charge = { phase: 'spent' };
  st.you.mana = st.you.manaMax = 9; st.you.hp = st.you.hpMax;
  round(st, [{ kind: 'power' }]);
  if (!B.cowed(st.foe) && st.foe.hp > 0) out.push('the root strike did not bring it under (test fight)');
  else if (st.foe.held !== 0 && st.outcome === 'open') out.push(`the blow that brought it under counted as a clean round (held ${st.foe.held})`);
  return out;
}

test('the rule: two clean rounds at its quarter take it; a blow, or a heal back over, starts it over; cowering it holds still', () => {
  assert.deepEqual(ruleProblems(BATTLE), []);
});

test('the rule lock bites: a battle.js counting one round, or blind to his blows, is named', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/battle.js'), 'utf8');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shoufu-'));
  fs.copyFileSync(path.join(ROOT, 'scripts/wuxing.js'), path.join(dir, 'wuxing.js')); // battle.js reads 相克 from its neighbour
  const broken = async (name, from, to) => {
    assert.ok(src.includes(from), `the seeded break's anchor is gone: ${from}`);
    const file = path.join(dir, `${name}.js`);
    fs.writeFileSync(file, src.replace(from, to));
    return ruleProblems(await import(file));
  };
  try {
    assert.ok((await broken('one-round', 'if (side.held < side.spare.turns) return;', 'if (side.held < 1) return;')).length, 'one round');
    assert.ok((await broken('blind', 'if (side.spare && why.from) side.struck = true;', '')).length, 'blind to blows');
    assert.ok((await broken('no-cower', "const gathering = side.charge?.phase === 'gathering' || cowers(side);", "const gathering = side.charge?.phase === 'gathering';")).length, 'never cowers');
    assert.ok((await broken('unleash', "if (side.charge?.phase === 'ready' && !cowers(side)) unleash(st, side);", "if (side.charge?.phase === 'ready') unleash(st, side);")).length, 'lets go cowering');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a fight with no `spare` carries none of it: no count, no flag, nothing in the view, and the same beast at 太行', () => {
  const setup = setupOf(TAIHANG);
  assert.equal(setup.foe.spare, undefined, '太行 天马 is no 收服之试');
  const st = BATTLE.begin({ ...setup, seed: 'n' }, catalog);
  for (const k of ['spare', 'held', 'struck']) assert.ok(!(k in st.foe), `a plain beast carries ${k}`);
  assert.equal(BATTLE.view(st).foe.spare, undefined);
  assert.equal(BATTLE.cowed(st.foe), false);
  // The page's chip: nothing for a plain beast, ≤ 20 字 for one that may be spared, in each state.
  assert.equal(spareWords(BATTLE.view(st)), '');
  const v = BATTLE.view(BATTLE.begin({ ...setupOf(SISHUI), seed: 'n' }, catalog));
  assert.ok(v.foe.spare);
  for (const sp of [{}, { cowed: true }, { cowed: true, cowers: true, held: 1 }]) {
    for (const lang of ['zh', 'en']) {
      const t = spareWords({ ...v, foe: { ...v.foe, spare: { ...v.foe.spare, ...sp } } }, lang);
      assert.ok(t && (lang === 'en' || [...t].length <= 20), `${lang} ${JSON.stringify(sp)}: ${t}`);
    }
  }
});

/** Only battle.js writes the `spared` act; only world.mjs writes `state.spared`: [problem]. */
export function placeProblems(files) {
  const out = [];
  for (const [file, text] of Object.entries(files)) {
    if (/act:\s*'spared'/.test(text) && file !== 'scripts/battle.js') out.push(`${file} writes the spared act`);
    if (/\b(?:s|state)\.spared\s*=/.test(text) && file !== 'scripts/rules/world.mjs') out.push(`${file} writes state.spared`);
  }
  return out;
}
const sources = () => {
  const files = {};
  const walk = dir => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (/\.(m?js)$/.test(e.name)) files[rel] = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    }
  };
  walk('scripts');
  return files;
};

test('one place: only battle.js ends a fight as spared, only world.mjs keeps who was spared', () => {
  const files = sources();
  assert.ok(/act:\s*'spared'/.test(files['scripts/battle.js']) && /state\.spared\s*=/.test(files['scripts/rules/world.mjs']), 'the two places are where they say');
  assert.deepEqual(placeProblems(files), []);
  // Seeded break: a second writer of each.
  assert.equal(placeProblems({ ...files, 'scripts/rules/tasks.mjs': `${files['scripts/rules/tasks.mjs']}\ns.spared = {};` }).length, 1);
  assert.equal(placeProblems({ ...files, 'scripts/battle-card.js': `${files['scripts/battle-card.js']}\nst.log.push({ act: 'spared' });` }).length, 1);
});

/** Every pool entry with `spare`: [problem]. */
export function dataProblems(c) {
  const out = [], cards = c.cards.cards;
  for (const [, doc] of Object.entries(c.places)) {
    for (const [pid, pool] of Object.entries(doc.pools ?? {})) {
      for (const b of pool.beasts.filter(x => x.spare)) {
        const k = `${b.creature}@${pid}`, cr = c.creatures.creatures.find(x => x.id === b.creature);
        // In line with the book: a beast the book meets is the book's to tame or to kill (狰's radish, the 犰狳 of 灵草谷).
        if (cr?.tupu?.book?.length) out.push(`${k}: the book meets it (${cr.tupu.book.join(' ')}) — its fate is the book's`);
        const left = new Set(pool.beasts.filter(x => (x.weight ?? 1) > 0 && x.creature !== b.creature).map(x => x.creature)).size;
        if (left < 2) out.push(`${k}: once it walks beside him the pool holds ${left} beast`);
        const card = cards.find(x => x.id === b.creature);
        const tame = card?.from?.find(f => f.kind === 'tame' && f.creature === b.creature);
        if (!tame) out.push(`${k}: no card of its own given by taming it`);
        else if (tame.pool !== pid) out.push(`${k}: its card names ${tame.pool ?? 'no pool'}`);
        else if (pinOf(c, card) !== 'zuanshi') out.push(`${k}: its card is ${pinOf(c, card)}, not 钻石`);
      }
    }
  }
  return out;
}

test('the data: 当康 outside the herb garden and the 天马 by the Si, each a beast the book never meets, its pool kept full, its 钻石 card naming the pool', () => {
  assert.deepEqual(dataProblems(content), []);
  const spare = Object.entries(content.places).flatMap(([, d]) => Object.entries(d.pools ?? {}).flatMap(([pid, p]) => p.beasts.filter(b => b.spare).map(b => `${b.creature}@${pid}`)));
  assert.deepEqual(spare, ['dangkang@yaoyuan-wai', 'tianma@sishui']);
  // Seeded breaks: the 犰狳 (the book kills it; its pool would be empty), the 太行's 天马 (领胡 alone), a card graded else.
  const withSpare = (pid, cid) => ({ ...content, places: Object.fromEntries(Object.entries(content.places).map(([k, d]) => [k, { ...d, pools: Object.fromEntries(Object.entries(d.pools ?? {}).map(([p, v]) => [p, p === pid ? { ...v, beasts: v.beasts.map(b => (b.creature === cid ? { ...b, spare: true } : b)) } : v])) }])) });
  assert.ok(dataProblems(withSpare('mijing-ya', 'qiuyu')).some(p => /book meets it/.test(p)), '犰狳');
  assert.ok(dataProblems(withSpare('mijing-ya', 'qiuyu')).some(p => /holds 0 beast/.test(p)), '犰狳 alone');
  assert.ok(dataProblems(withSpare('taihang', 'tianma')).some(p => /names sishui/.test(p) || /holds 1 beast/.test(p)), '太行');
  const regraded = { ...content, cards: { ...content.cards, cards: content.cards.cards.map(x => (x.id === 'tianma' ? { ...x, from: [...x.from, { kind: 'beast', creature: 'tianma' }] } : x)) } };
  assert.ok(dataProblems(regraded).some(p => /not 钻石/.test(p)), 'a grade below 钻石');
});

/* A fight where he stands, played by `line`, settled by the rules. */
function fightHere(s, now, line) {
  const fitted = standFit(content, s, now);
  const e = encounterOf(content, fitted, now);
  const started = duel(fitted, content, { now }, { id: e.game.id });
  assert.equal(started.result.ok, true, JSON.stringify(started.result));
  const g = BATTLE.begin(started.result.duel.setup, catalog), picks = [];
  for (let i = 0; i < 400 && g.outcome === 'open'; i += 1) {
    if (g.whose === 'foe') { BATTLE.foeTurn(g); continue; }
    const p = line(g);
    BATTLE.act(g, p, 'you');
    picks.push(p.kind === 'end' ? 'end' : BATTLE.tokenOf(p));
  }
  const settled = duel(started.state, content, { now }, { id: e.game.id, picks: picks.join(',') });
  assert.equal(settled.result.ok, true, JSON.stringify(settled.result));
  return { cid: e.creature.id, setup: started.result.duel.setup, result: settled.result, state: { ...settled.state, stamina: 150, stamina_at: now.toISOString() } };
}

test('the settle: spared by the Si, the 天马 walks beside him there, its 钻石 card is his — and 太行 still deals it', () => {
  let s = { ...stateAt('h10'), place: 'sibei', scene: null, stamina: 150, stamina_at: NOW.toISOString() };
  delete s.fight;
  let got = null;
  for (let i = 0; i < 40 && !got; i += 1) {
    // A quarter of an hour apart: past the pool's rest after a run of wins (balance.json cooldowns).
    const now = new Date(NOW.getTime() + i * 15 * 60_000);
    const r = fightHere(s, now, spareLine);
    if (r.cid === 'tianma') assert.ok(r.setup.foe.spare, 'the door carries `spare` by the Si');
    else assert.equal(r.setup.foe.spare, undefined, `${r.cid} by the Si is a plain fight`);
    if (r.result.spared) got = r;
    s = r.state;
  }
  assert.ok(got, 'a careful player trying for it gets it in forty fights by the Si');
  assert.equal(got.result.outcome, 'won');
  assert.deepEqual(got.result.spared.creature.id, 'tianma');
  assert.equal(got.result.spared.pool.id, 'sishui');
  assert.ok(got.result.dropped.some(d => d.id === 'tianma' && d.card), 'its card is handed');
  assert.ok(got.state.cards.includes('tianma'));
  assert.deepEqual(got.state.spared, { sishui: ['tianma'] });
  assert.ok(!(got.state.cast ?? []).includes('tianma'), 'not his 小队 everywhere: it walks beside him by the Si');
  const up = place => poolUp(content, got.state, placeOf(content, place), NOW).map(b => b.creature);
  assert.ok(!up('sibei').includes('tianma') && !up('sishui').includes('tianma'), 'the Si no longer deals it');
  assert.ok(up('taihang').includes('tianma'), '太行 still does');
  assert.ok(fightSetup(content, got.state, { ...content.creatures.creatures.find(c => c.id === 'tianma') }, NOW).foe.spare === undefined, 'a creature row alone carries no spare');
});

test('银月 is cued once, on the turn it begins to cower — not the next, never in a fight with no `spare`, and only until one is kept', () => {
  const st = BATTLE.begin({ ...setupOf(SISHUI), seed: 'q' }, catalog);
  const before = BATTLE.view(st), teach = { teach: true };
  st.foe.hp = Math.floor(st.foe.hpMax * st.foe.spare.under); st.foe.struck = false;
  const after = BATTLE.view(st);
  assert.ok(cuesOf(before, after, [], teach).includes('spare'), 'no cue as it begins to cower');
  assert.ok(!cuesOf(after, BATTLE.view(st), [], teach).includes('spare'), 'cued again while it still cowers');
  assert.ok(!cuesOf(before, after, []).includes('spare'), 'taught again after the first beast kept');
  const plain = BATTLE.begin({ ...setupOf(TAIHANG), seed: 'q' }, catalog);
  const p0 = BATTLE.view(plain); plain.foe.hp = Math.floor(plain.foe.hpMax / 4);
  assert.ok(!cuesOf(p0, BATTLE.view(plain), [], teach).includes('spare'), 'cued in a fight with no `spare`');
  assert.ok(FALLBACK.zh?.spare ?? FALLBACK.spare, 'her fallback line for the cue is missing');
});
