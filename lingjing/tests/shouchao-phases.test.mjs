// 兽潮 climbs by his realm phase (Hanli 2026-12-06: 「难度递进, 花样递进」 · 「按境界算吧」 · 「确保玩家筑基中, 不至于抽到练气初的
// 游戏, 太简单」): tasks/world.json `shouchao.phases`, one rung a phase, read in one place (rules/shouchao.mjs tideRung). The
// locks, the way tests/series.test.mjs locks the series:
//   (a) the rungs stand in the scale's order, each a tier above the one below, each bringing every kit something;
//   (b) every phase of the scale stands on a rung, never a lower one than the phase below;
//   (c) every night tonight() deals — a hand-made row, a stored level, a made night — lies in his rung's band, and carries
//       what the rung brings its kit; at 筑基中成 never a 练气 night;
//   (d) measured: each kit's nights at a rung never ease back (its load, tools/td-story.mjs loadOf, against the rungs
//       below asked no easier a share — or the share it is asked falls), what each rung brings shows on its nights, the human-like hand wins 6–9 of 10 of them, or its rung's own lower share (撒豆冲关 from 筑基; aimed at
//       `phases.fair`; Hanli 2026-12-06 「太简单」: winnable, never a sure thing) and a player who never moves loses them;
//       every hand-made row is at least as heavy as the nights of each rung it may be dealt on;
//   (e) the stored levels of levels/tide.json are made on the rungs (tools/tide-levels.mjs), their load never easing back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { playTo } from '../scripts/rules.mjs';
import { rungAsk, rungFair, tideRows, tideRung, tonight, wallKit } from '../scripts/rules/shouchao.mjs';
import { kitOf } from '../scripts/rules/reveal.mjs';
import { TIDES } from '../scripts/games/tide.js';
import { LOW, shareBand } from '../scripts/games/tide-fair.js';
import { loadOf, tideLevelOf } from '../tools/td-story.mjs';
import * as wall from '../scripts/games/shouqiang/core.js';
import * as furnace from '../scripts/games/shoulu/core.js';
import * as gate from '../scripts/games/sadoushou/core.js';
import * as run from '../scripts/games/sadou/core.js';
import { slowTest } from './_slow.mjs';

const content = loadContent();
const T = content.tasks.tasks.find((t) => t.shouchao), C = T.shouchao, RUNGS = C.phases.rungs;
const scale = phaseScale(content), idx = (id) => scale.findIndex((p) => p.id === id);
const KITS = Object.keys(TIDES);
const LV = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/tide.json', import.meta.url), 'utf8'));
const tableOf = (g) => kitOf(content, g) ?? (content.games?.games ?? []).find((x) => x.id === g && Array.isArray(x.levels));
const START = new Date(2026, 9, 20, 9, 0);

/* A save at the 古八 (every beast of the tide met), standing at phase P (its first step), the tide's errand done. */
let base = null;
function saveAt(P, seed = `phase-${P}`) {
  if (!base) {
    process.env.LINGJING_STAMINA_LIMIT = '0';
    try { base = playTo(content, newState(content, 'zh', START), '09-qulao', { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  }
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0;
  while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...structuredClone(base), tier: tier.id, step, seed, shouchao: {}, quests: { ...(base.quests ?? {}), 'guan-shouchao': { done_at: START.toISOString() } } };
}
const bandOf = (P) => tideRung(content, C, saveAt(P));
const inBand = (b, tier) => tier >= b.lo && (b.last ? tier <= b.hi : tier < b.hi);

/* The level a night plays, as its kit's engine reads it (the one reading, tools/td-story.mjs). */
const LEVEL = Object.fromEntries(KITS.map((g) => [g, (t, d) => tideLevelOf(g, t, d)]));
/* One play by the human-like hand (no 结印) and by a player who never moves: won? */
const PLAY = {
  shouqiang: (t, l, s, human) => wall.sim(t, l, human ? wall.BOTS.human : wall.BOTS.lazy, { seed: s }).won,
  shoulu: (t, l, s, human) => furnace.sim({ globalDifficulty: t.difficulty ?? 1, ...l }, human ? 'human' : 'none', { seed: s }).result === 'win',
  sadoushou: (t, l, s, human) => gate.sim(t, l, human ? gate.humanBot(`ph|${s}`) : gate.BOTS.idle, { seed: `ph|${s}`, casts: false }).won,
  sadou: (t, l, s, human) => run.sim(t, l, human ? run.humanBot(`ph|${s}`) : run.BOTS.idle, { seed: `ph|${s}` }).won,
};
/* What a rung brings a kit, read off the level it dealt (the wiring: the rung's ask reached the maker). */
const SLAMS = [['half'], ['half', 'edges'], ['half', 'middle'], ['half', 'edges', 'half', 'middle']]; // games/sadou/tide.js, in the order the rungs open them
const families = (l) => [...new Set((l.cards ?? []).map((c) => c.id.split('-')[0]))].sort();
const BRINGS = {
  shouqiang: (ph, l) => {
    assert.deepEqual(families(l), [...ph.cards, 'yy'].sort(), 'its talisman lines');
    if (l.tide && l.place) assert.ok(!ph.places || ph.places.includes(l.place) || l.place === 'shanmen', `its place ${l.place}`);
    if (ph.rangeY != null) assert.equal(l.rangeY, ph.rangeY, 'its range line');
  },
  shoulu: (ph, l) => {
    const fly = l.waves.flat().some(([k]) => k === 'qique');
    if (ph.lei === 0 && !fly) assert.ok(!l.towers.includes('lei'), 'no 雷符 yet');
    if (ph.lei > 0) assert.ok(l.towers.includes('lei'), '雷符');
    if (ph.lei > 1 && !fly) assert.equal(l.unlock?.lei, ph.lei, `雷符 from wave ${ph.lei}`);
    if (ph.spots != null) assert.ok(l.spots.length <= ph.spots, 'its posts');
    if (ph.gap != null) assert.equal(l.gap, ph.gap, 'its waves\' gap');
  },
  sadoushou: (ph, l) => {
    const POWERS = { huo: 1, bing: 1, lian: 3, lei: 5, chuan: 7, fen: 10, huan: 13 };
    const powers = l.belt.lines.flatMap((ln) => (ln.cards ?? []).filter((c) => c.fx).map((c) => c.fx));
    assert.ok(powers.every((f) => POWERS[f] <= ph.level), `powers ${powers} at level ${ph.level}`);
  },
  sadou: (ph, l) => {
    if (ph.flips === false) assert.ok(!l.track.some((t) => t.flip), 'no gate flips yet');
    if (ph.lanes === false) assert.ok(!l.track.some((t) => t.span), 'no lane horde yet');
    if (ph.rocks === false) assert.ok(!l.track.some((t) => t.type === 'rocks'), 'no falling rock yet');
    assert.ok(SLAMS.slice(0, ph.slams).some((m) => JSON.stringify(m) === JSON.stringify(l.boss.moves)), `slams ${l.boss.moves} of the first ${ph.slams}`);
    assert.equal(l.track.filter((t) => t.type === 'maw').length, ph.split ? 1 : 0, 'one 拦路头目 where the rung brings it, none before');
    assert.equal(l.cast, ph.seal, 'its 结印');
    assert.equal(Boolean(l.jieyin), Boolean(ph.seal), '结印 offered only where the rung brings it');
  },
};

test('(a) the rungs: one a realm phase in the scale\'s order, each a tier above the one below, each bringing every kit something new', () => {
  assert.ok(RUNGS.length >= 5, 'a rung a phase from 练气 to 筑基');
  assert.equal(RUNGS[0].tier, 0);
  for (const [i, r] of RUNGS.entries()) {
    assert.ok(idx(r.phase) >= 0, `${r.phase}: a phase of the scale`);
    assert.ok(r.tier >= 0 && r.tier < 1, `${r.phase}: tier ${r.tier}`);
    for (const k of KITS) assert.ok(r[k], `${r.phase}: what it brings ${k}`);
    const fair = rungFair(C.phases, r), was = i ? rungFair(C.phases, RUNGS[i - 1]) : fair;
    for (const k of KITS) {
      assert.ok(fair[k] >= 0.5 && fair[k] < 0.9, `${r.phase} ${k}: its share of first plays ${fair[k]}, never a sure thing`);
      assert.ok(fair[k] <= was[k], `${r.phase} ${k}: its share ${fair[k]} above the rung below's ${was[k]} — an easier night`);
    }
    if (!i) continue;
    const below = RUNGS[i - 1];
    assert.ok(idx(r.phase) > idx(below.phase), `${r.phase} after ${below.phase}`);
    assert.ok(r.tier > below.tier, `${r.phase}: tier ${r.tier} not above ${below.phase}'s ${below.tier} — a phase would deal nights no harder than the phase below`);
    for (const k of KITS) {
      const was = below[k], now = r[k];
      const changed = Object.keys({ ...was, ...now }).filter((f) => JSON.stringify(was[f]) !== JSON.stringify(now[f]));
      assert.ok(changed.length, `${r.phase} brings ${k} nothing new over ${below.phase}`);
      for (const f of Object.keys(was)) {
        assert.ok(f in now, `${r.phase} ${k}: ${f} taken back`);
        if (Array.isArray(was[f])) assert.ok(was[f].every((x) => now[f].includes(x)), `${r.phase} ${k}: ${f} shrinks`);
        if (was[f] === true) assert.equal(now[f], true, `${r.phase} ${k}: ${f} taken back`);
      }
    }
  }
});

test('(b) every phase of the scale stands on a rung — below the first, the first; past the last, the last — never a lower one than the phase below', () => {
  let was = null;
  for (let P = 0; P < scale.length; P += 1) {
    const b = bandOf(P);
    assert.equal(b.phase, P);
    if (P <= idx(RUNGS[0].phase)) assert.equal(b.rung, RUNGS[0].phase);
    if (P >= idx(RUNGS.at(-1).phase)) assert.equal(b.rung, RUNGS.at(-1).phase);
    if (was) assert.ok(b.at >= was.at && b.lo >= was.lo, `${scale[P].id} on ${b.rung}, below ${scale[P - 1].id}'s ${was.rung}`);
    was = b;
  }
  assert.ok(bandOf(idx('foundation-zhong')).lo > bandOf(idx('qi-da')).hi - 1e-9, '筑基中成 never a 练气 night');
});

test('(c) every night tonight() deals lies in his rung\'s band and carries what the rung brings its kit — rows, stored levels and made nights alike', () => {
  const rowOf = (id) => wallKit(content).levels.find((l) => l.id === id);
  const phases = [0, ...RUNGS.map((r) => idx(r.phase)), idx(RUNGS.at(-1).phase) + 2];
  for (const P of phases) {
    const band = bandOf(P), dealt = [];
    let s = saveAt(P);
    for (let i = 0; i < 14; i += 1) {
      const night = tonight(content, s);
      assert.ok(night, `${scale[P].id}: night ${i + 1} dealt`);
      if (night.row) {
        assert.ok(!night.row.upto || P <= idx(night.row.upto), `${scale[P].id}: the row ${night.row.id} is for ${night.row.upto} and below`);
      } else {
        assert.ok(inBand(band, night.tier), `${scale[P].id} (${band.rung} ${band.lo}–${band.hi}): ${night.game} night ${night.n} at tier ${night.tier}${night.level ? ` (stored level ${night.level})` : ''}`);
        const t = tableOf(night.game);
        BRINGS[night.game](band.kits[night.game], LEVEL[night.game](t, night.deal));
      }
      dealt.push(night.row ? night.row.id : `${night.game}${night.level ? `#${night.level}` : ''}`);
      const held = s.shouchao;
      s = { ...s, shouchao: { ...held, n: night.n, told: true, ...(night.row ? { won: [...(held.won ?? []), night.row.id] } : {}), seen: [...(held.seen ?? []), night.sig], kits: { ...(held.kits ?? {}), [night.game]: (held.kits?.[night.game] ?? 0) + 1 }, last: night.game } };
    }
    // the hand-made rows' 守墙关 nights carry the rung's talisman lines too
    const row = tideRows(wallKit(content)).find((l) => !l.upto || P <= idx(l.upto));
    assert.ok(dealt.includes(row.id), `${scale[P].id}: the first row it may have, ${row.id}, comes first (${dealt.join(' ')})`);
    if (P > idx(rowOf('shouchao-1').upto)) assert.ok(!dealt.includes('shouchao-1'), `${scale[P].id}: never 练气小成's first night`);
  }
});

/* Each kit's made nights at each rung: N seeds at tiers across the band, with the rung's ask and the kit's share
   (`phases.fair`), every beast met; each played PLAYS times by the human-like hand (a share of 10 nights alone swings by
   two either way), once by a player who never moves. */
const N = 10, PLAYS = 3, PLAYS_LOW = 10; // (a rung asked under LOW is held to its own share, so it is played more)
const sample = new Map();
const playsAt = (game, j) => (shareAt(game, j) < LOW ? PLAYS_LOW : PLAYS);
function nightsAt(game, j) {
  const key = `${game}|${j}`;
  if (sample.has(key)) return sample.get(key);
  const t = tableOf(game), lo = RUNGS[j].tier, hi = RUNGS[j + 1]?.tier ?? 1, out = [], tries = playsAt(game, j);
  for (let i = 0; i < N; i += 1) {
    const tier = Math.round((lo + ((hi - lo) * i) / N) * 1000) / 1000;
    const n = TIDES[game].night(t, { seed: `phases|${i}`, tier, boss: false, leader: C.leader, open: () => true, phase: rungAsk(RUNGS[j], game), fair: rungFair(C.phases, RUNGS[j])[game] });
    assert.ok(n, `${game} ${RUNGS[j].phase} #${i}: a night`);
    const level = LEVEL[game](t, n.deal);
    const human = Array.from({ length: tries }, (_, p) => PLAY[game](t, level, `h${i}${p ? `|${p}` : ''}`, true)).filter(Boolean).length;
    out.push({ level, load: loadOf(game, t, level), human, idle: PLAY[game](t, level, `h${i}`, false) });
  }
  sample.set(key, out);
  return out;
}
// the middle (of an even count, the mean of the two middle: a rung holds two plain levels, and the larger alone would ratchet the floor)
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
/* What a rung's new field looks like on a dealt level — the thing SEEN, not the table's word: (field, its value at the
   rung, the level) → shows? A field missing here fails (d): a new field gets its observer. */
const POWER_AT = { huo: 1, bing: 1, lian: 3, lei: 5, chuan: 7, fen: 10, huan: 13 };
const SEEN = {
  shouqiang: {
    cards: (v, l, was) => v.filter((f) => !was.includes(f)).every((f) => families(l).includes(f)),
    places: (v, l, was) => v.filter((p) => !was.includes(p)).includes(l.place),
    groups: (v, l) => l.waves.some((w) => w.length >= v),
    rangeY: (v, l) => l.rangeY === v,
  },
  shoulu: {
    lei: (v, l) => l.towers.includes('lei') && (v > 1 ? l.unlock?.lei === v : !l.unlock?.lei),
    spots: (v, l) => l.spots.length <= v,
    gap: (v, l) => l.gap === v,
    money: (v, l, was, below) => (v > 1 ? l.money > median(below.map((x) => x.level.money)) : l.money < median(below.map((x) => x.level.money))),
  },
  sadoushou: {
    level: (v, l, was) => l.belt.lines.some((ln) => (ln.cards ?? []).some((c) => c.fx && POWER_AT[c.fx] > was && POWER_AT[c.fx] <= v)),
    theme: (v, l) => new Set(l.waves.flatMap((w) => w.beasts.map(([k]) => k))).size >= v,
  },
  sadou: {
    flips: (v, l) => l.track.some((t) => t.flip),
    lanes: (v, l) => l.track.some((t) => t.span),
    rocks: (v, l) => l.track.some((t) => t.type === 'rocks'),
    split: (v, l) => l.track.some((t) => t.type === 'maw'),
    seal: (v, l) => l.cast === v && Boolean(l.jieyin),
    slams: (v, l) => JSON.stringify(l.boss.moves) === JSON.stringify(SLAMS[v - 1]),
  },
};
const TOL = 0.1; // as the story's boards (tests/td-story-climb.test.mjs): a rung's typical night at least 0.9 of the heaviest below
/* A rung's nights never ease back: their typical load at least (1 − TOL) × the heaviest of the rungs below asked no easier
   a share — a rung asked a lower share (rungFair) is harder by that, its aimed beasts free to weigh less (撒豆冲关: one
   `difficulty` turned to the share, so its load would weigh alike at every rung). As tools/tide-levels.mjs keeps its levels.
   (rung j, its load m, the loads below [{ j, m }]) → the heaviest it must reach, and whose. */
const shareAt = (game, j) => rungFair(C.phases, RUNGS[j])[game];
const floorOf = (game, j, below) => below.filter((b) => shareAt(game, b.j) <= shareAt(game, j)).reduce((f, b) => (b.m > f.m ? b : f), { m: 0, j: null });

slowTest(`(d) measured, ${N} nights a kit a rung: the load never eases back, the human-like hand wins 6–9 in 10, standing still loses`, () => {
  const report = [];
  for (const game of KITS) {
    const first = median(nightsAt(game, 0).map((x) => x.load)), below = [];
    for (let j = 0; j < RUNGS.length; j += 1) {
      const nights = nightsAt(game, j), m = median(nights.map((x) => x.load));
      const floor = floorOf(game, j, below), by = floor.j == null ? null : RUNGS[floor.j].phase, top = floor.m;
      const human = nights.reduce((a, x) => a + x.human, 0), idle = nights.filter((x) => x.idle).length, plays = N * playsAt(game, j);
      const [least, most] = shareBand(shareAt(game, j), 0.1);
      report.push(`${game} ${RUNGS[j].phase}: load ${Math.round(m)} · human ${human}/${plays} · idle ${idle}/${N}`);
      assert.ok(m >= (1 - TOL) * top, `${game} ${RUNGS[j].phase}: its typical night ${Math.round(m)} eases back under ${1 - TOL} × ${by}'s ${Math.round(top)}`);
      assert.ok(human >= plays * least - 1e-9, `${game} ${RUNGS[j].phase}: the human-like hand won ${human}/${plays} — too hard`);
      assert.ok(human <= plays * most + 1e-9, `${game} ${RUNGS[j].phase}: the human-like hand won ${human}/${plays} — a sure thing, too easy (Hanli 2026-12-06 「太简单」)`);
      assert.equal(idle, 0, `${game} ${RUNGS[j].phase}: a player who never moves won ${idle}/${N}`);
      below.push({ j, m });
      // what the rung brings over the one below, seen on at least one of the nights it deals — the sample's or its stored
      // levels (a field wired wrong never shows)
      if (!j) continue;
      const now = RUNGS[j][game], was = RUNGS[j - 1][game], t = tableOf(game);
      const dealt = [...nights.map((x) => x.level), ...LV[game].levels.filter((l) => l.phase === RUNGS[j].phase).map((l) => LEVEL[game](t, l.deal))];
      for (const f of Object.keys(now).filter((k) => JSON.stringify(now[k]) !== JSON.stringify(was[k]))) {
        assert.ok(SEEN[game][f], `${game}: ${f} has no observer here`);
        const shows = dealt.some((l) => SEEN[game][f](now[f], l, was[f] ?? (Array.isArray(now[f]) ? [] : 0), nightsAt(game, j - 1)));
        assert.ok(shows, `${game} ${RUNGS[j].phase}: its new ${f} (${JSON.stringify(now[f])}) shows on none of the ${dealt.length} nights it deals here`);
      }
    }
    // the last rung well above the first: by its load, or by the share it is asked (a tenth fewer first plays won)
    const heaviest = Math.max(...below.map((b) => b.m)), fall = shareAt(game, 0) - shareAt(game, RUNGS.length - 1);
    assert.ok(heaviest >= 1.3 * first || fall >= 0.1 - 1e-9, `${game}: the top rung's nights ${Math.round(heaviest)} well above the first's ${Math.round(first)}, or asked a share a tenth lower (${fall.toFixed(2)})`);
  }
  console.log(report.join('\n'));
});

slowTest('(d) every hand-made row is at least as heavy as the typical night of each rung it may be dealt on (else it carries an `upto`)', () => {
  const kit = wallKit(content);
  // the errand's own night (the first row, retried until won: quests guan-shouchao) is the tide's first ever and kept as
  // written — the old count dealt it first too; it is dealt at the first rung only
  const [errand, ...rows] = tideRows(kit);
  assert.equal(errand.upto, RUNGS[0].phase, 'the errand\'s night: the first rung only');
  for (const row of rows) {
    const load = loadOf('shouqiang', kit, row);
    RUNGS.forEach((r, j) => {
      if (row.upto && idx(r.phase) > idx(row.upto)) return;
      const m = median(nightsAt('shouqiang', j).map((x) => x.load));
      assert.ok(load >= m, `${row.id} (${Math.round(load)}) is dealt at ${r.phase}, whose typical night is ${Math.round(m)}: give it an upto`);
    });
  }
});

test('(e) the stored levels are made on the rungs: each in its rung\'s band, the rungs in order', () => {
  for (const game of KITS) {
    let was = -1;
    for (const l of LV[game].levels) {
      const j = RUNGS.findIndex((r) => r.phase === l.phase);
      assert.ok(j >= 0, `${game} ${l.i}: on a rung (tools/tide-levels.mjs)`);
      const b = { lo: RUNGS[j].tier, hi: RUNGS[j + 1]?.tier ?? 1, last: j === RUNGS.length - 1 };
      assert.ok(inBand(b, l.tier), `${game} ${l.i}: tier ${l.tier} in ${l.phase}'s band`);
      assert.ok(j >= was, `${game} ${l.i}: the rungs in order`);
      was = j;
    }
    assert.deepEqual([...new Set(LV[game].levels.map((l) => l.phase))], RUNGS.map((r) => r.phase), `${game}: levels on every rung`);
    // their load never eases back rung over rung (the plain ones: a 大妖's night sends fewer waves) — the tool's floor
    const t = tableOf(game), below = [];
    for (const [j, r] of RUNGS.entries()) {
      const loads = LV[game].levels.filter((l) => l.phase === r.phase && !l.boss).map((l) => loadOf(game, t, LEVEL[game](t, l.deal)));
      const m = median(loads), floor = floorOf(game, j, below);
      assert.ok(m >= (1 - TOL) * floor.m, `${game} ${r.phase}: its stored levels' typical load ${Math.round(m)} eases back under ${1 - TOL} × ${floor.j == null ? '-' : RUNGS[floor.j].phase}'s ${Math.round(floor.m)}`);
      below.push({ j, m });
    }
  }
});
