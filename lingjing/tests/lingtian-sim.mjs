// lingtian-sim.mjs — 灵田's numbers, played: a player works the field through the real verb for N days and the day-by-day record comes back
// (build step 9, task pYp56K29Ir; the build plan § P9: 「a sim, in tests, not a tool」 — the walk is here so `node tests/lingtian-sim.mjs hourly twice mac`
// prints it while the numbers are tuned and tests/lingtian-sim.test.mjs holds what it must show). It plays by the rules, nothing is read off the table:
// every move is a `lingtian` verb at a clock, a visit is the player's, 体力 is spent by the rules and counted off the pool.
//
// The player is a profile: when he visits (hours of the local day), what the day's chores are (the spring), how fast his 层 climbs. He is the
// attentive kind — every visit does all the work there is (clear the bugs with a tap, harvest, water while the 灵泉 holds water, plant the
// oldest seed he has, open the next patch when he can pay) and tends the 狰 (灵宠, design-lingchong § 3: strokes it while it lets him, feeds it
// the herbs of its 灵根 while its 层 can still grow, then lets it 修行 with the 精力 left; sells the rest) — so what the sim measures is the
// field's own numbers, never a lazy hand's. He also buys: one more kind for every three patches (the first a herb of the 狰's root — it eats
// nothing else — then the highest 层 his own reaches, one seed, never so dear that the next patch's price is out of reach) — so the field grows
// more than the 萝卜 (build step 9b).
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { play, playersOf } from '../tools/balance.mjs';

const HOUR = 3_600_000;
const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
export const START = new Date(2026, 9, 25, 8, 0); // local: a day starts at 8

/* The profiles: the hours of the local day he visits at, whether the phone stamps his body and rest chores (`app`) and how many other chores
   a day he does (`other`). */
export const PROFILES = {
  hourly: { visits: Array.from({ length: 16 }, (_, k) => 8 + k), app: true, other: 2 },
  twice: { visits: [8, 20], app: true, other: 2 },
  mac: { visits: [8, 20], app: false, other: 1 },
};

const levelState = (s, level) => (level <= 9 ? { ...s, tier: 'qi', step: level } : { ...s, tier: 'foundation', step: level - 10 });

/* The typical player's own pace (tools/balance.mjs play, the model's `typical`): from the day the field opens (the end of the 回 that holds
   wm-yaoyuan) his 层 by day and the 灵石 his play earned each day — never a pace made up here. */
export function paceOf(content, who = 'typical') {
  const r = play(content, playersOf(content)[who]), open = Math.floor(r.rows.find(x => x.hui === 'h05').end);
  const level = d => { const at = r.ledger[Math.min(d, r.ledger.length - 1)].at, t = content.ladder.tiers.findIndex(x => x.id === at.tier); return t * 9 + (content.ladder.tiers[t].zero ? at.step : at.step + 1); };
  const days = r.ledger.length - open;
  return { who, open, days, level: Array.from({ length: days }, (_, k) => level(open + k)),
    income: Array.from({ length: days }, (_, k) => Math.max(0, r.ledger[open + k].earned - (k || open ? r.ledger[open + k - 1].earned : 0))) };
}

/* The save a player has when the field opens: the story played to wm-chaifang. */
export function pastYaoyuan(content) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}

/* The chores the day brought, as the quests list the rules read (rules/lingtian.mjs springNow: `done_at` after the last banking, `kind`): the
   chores of visit number `i` of `n`, spread over the day the way a life's are — the body's first thing, the rest's last, the others between. */
function choresOf(P, now, i, n) {
  const at = new Date(now.getTime() - 60_000).toISOString(), slot = k => Math.round((n - 1) * k);
  const day = [...(P.app ? [{ id: 'body', kind: 'body', slot: slot(0) }, { id: 'rest', kind: 'rest', slot: slot(1) }] : []),
    ...Array.from({ length: P.other }, (_, k) => ({ id: `o${k}`, kind: 'greet', slot: slot((k + 1) / (P.other + 1)) }))];
  return day.filter(c => c.slot === i).map(({ slot: _, ...c }) => ({ ...c, done_at: at }));
}

export function simulate(content, profile = 'hourly', { days = 30, pace = paceOf(content), start = null } = {}) {
  const P = typeof profile === 'string' ? PROFILES[profile] : profile;
  let s = start ?? pastYaoyuan(content);
  const rows = [], log = { moves: 0, watered: 0, visits: 0, visitsWork: 0, stamina: 0, sold: 0, earned: 0, bought: 0, spent: 0, seedAt: [], kinds: {}, firstAge: {}, patchAt: [], zheng: [], bugsCleared: 0, fed: 0, ripened: 0, pets: 0, cult: 0, cultivations: 0, herbExp: 0, trained: 0 };
  let now = START, quests = [];
  const call = args => {
    const out = VERBS.lingtian(s, content, { now, quests }, args);
    if (out.state) s = out.state;
    return out.result;
  };
  const look = () => call({ action: 'look' }).lingtian;
  for (let d = 0; d < days; d++) {
    const level = pace.level[d];
    s = levelState(s, level);
    // the day's play pays 灵石 (a share of it goes to the field's land: `land_share`, the rest he spends elsewhere)
    s.wealth = (s.wealth ?? 0) + pace.income[d] * (P.land_share ?? 0.5);
    const row = { day: d, level, moves: 0, visits: 0, work: 0, stamina: 0, harvested: 0, sold: 0, earned: 0, bought: 0, spent: 0, fed: 0, exp: 0, cult: 0, patches: 0, watered: 0, trained: 0 };
    for (const [vi, hour] of P.visits.entries()) {
      now = new Date(START.getTime() + d * 24 * HOUR + (hour - 8) * HOUR);
      quests = choresOf(P, now, vi, P.visits.length);
      s.stamina = 100; s.stamina_at = now.toISOString(); delete s.resting;
      let moves = 0;
      const doit = args => { const r = call(args); if (r.ok) moves += 1; return r; };
      // 1. bugs: one tap each (Hanli 2026-12-15: 「灵田里捉虫, 不要小游戏」)
      for (let guard = 0; guard < 20; guard++) {
        const b = look().patches.find(p => p.bugs);
        if (!b) break;
        const r = call({ action: 'bugs', patch: b.i });
        if (r.ok) { moves += 1; log.bugsCleared += 1; } else break;
      }
      // 2. harvest what is ripe
      for (const p of look().patches.filter(p => p.ripe)) {
        const r = doit({ action: 'harvest', patch: p.i });
        if (r.ok) { row.harvested += 1; log.ripened += 1; log.kinds[r.harvested.id] ??= d + (hour - 8) / 24; const k = `${r.harvested.id}:${r.harvested.age}`; log.firstAge[k] ??= d + (hour - 8) / 24; if (r.mastery?.lifted) log.firstAge[`${r.harvested.id}:${r.harvested.age + 1}`] ??= d + (hour - 8) / 24; }
      }
      // 3. the 狰: stroke it while it lets him; while its 层 can still grow, feed it the herbs of its root and let it 修行 with the 精力 left;
      // sell the rest: what it does not eat (its root's herbs wait in the basket while it sleeps), and all of it once it cannot grow
      for (let k = 0; k < 5 && call({ action: 'pet' }).ok; k++) log.pets += 1;
      const grows = () => { const z = look().zheng; return z.next && !z.next.blocked && !z.asleep; };
      for (const h of look().basket.filter(b => b.eats && !b.treat)) {
        if (!grows()) break;
        const r = call({ action: 'feed', id: h.id, age: h.age, n: 'all' });
        if (r.ok) { row.fed += r.fed.n; row.exp += r.fed.exp; log.fed += r.fed.n; log.herbExp += r.fed.exp; }
      }
      // 训练 (灵宠 P2): the drills a day the master's hourly hand is derived at (balance.json master.lingtian.skill.train.per_day — his
      // habit, not a number the rules read), before 修行 takes what is left: its least-trained carried skill
      const perDay = content.balance?.master?.lingtian?.skill?.train?.per_day ?? 0;
      if (row.trained < perDay && !look().zheng.asleep) {
        const z = look().zheng, s1 = z.skills.filter(x => x.carried && x.lv < x.max).sort((a, b) => a.pts - b.pts)[0];
        const r = s1 ? call({ action: 'train', skill: s1.id }) : null;
        if (r?.ok) { row.trained += 1; log.trained += 1; }
      }
      if (grows()) { const r = call({ action: 'cultivate' }); if (r.ok) { row.cult += r.cultivated.exp; log.cult += r.cultivated.exp; log.cultivations += 1; } }
      const stuck = (() => { const z = look().zheng; return !z.next || z.next.blocked; })();
      for (const h of look().basket.filter(b => stuck || !b.eats || b.treat)) {
        const r = call({ action: 'sell', id: h.id, age: h.age, n: 'all' });
        if (r.ok) { row.sold += h.n; row.earned += r.paid.wealth; }
      }
      // 4. water what grows dry
      for (const p of look().patches.filter(p => p.herb && !p.ripe && !p.wet && !p.bugs)) if (look().spring.fill >= 1 && doit({ action: 'water', patch: p.i }).ok) { row.watered += 1; log.watered += 1; }
      // 4b. seeds: his 萝卜 stay (the 狰's treat), the 狰's root has its share of the patches (a fifth, rounded up — the share the climb is
      // derived at: it eats nothing else), and one more kind for every three patches — the highest 层 his own reaches, bought at 当年 when a
      // patch is empty and the next patch's price is still in reach (land comes first)
      const l0 = look(), root = l0.zheng.root?.wx, isRoot = h => h.wx === root;
      const has = new Set([...l0.seeds.map(x => x.id), ...l0.patches.filter(p => p.herb).map(p => p.herb.id)]);
      const reserve = l0.next_patch && level >= l0.next_patch.ceng ? l0.next_patch.price : 0;
      const rootWant = Math.ceil(l0.patches.length / 5);
      const rootHeld = sum(l0.seeds.filter(isRoot), x => x.n) + l0.patches.filter(p => p.herb && isRoot(p.herb)).length;
      const buy = r => { if ((s.wealth ?? 0) - r.price < reserve || !call({ action: 'buy', id: r.id }).ok) return false; row.bought += 1; row.spent += r.price; log.bought += 1; log.spent += r.price; log.seedAt.push({ day: d, id: r.id, ceng: r.ceng, price: r.price, level }); return true; };
      const rootSeed = [...l0.shelf].reverse().find(isRoot);
      for (let k = rootHeld; rootSeed && k < rootWant; k++) if (!buy(rootSeed)) break;
      let room = Math.min(Math.floor(l0.patches.length / 3) + 1 - has.size, l0.patches.filter(p => !p.herb).length);
      for (const r of [...l0.shelf].reverse().filter(x => !has.has(x.id) && !isRoot(x))) if (room > 0 && buy(r)) room -= 1;
      // 5. plant empty patches: the root's share first, then the oldest seed
      for (const p of look().patches.filter(p => !p.herb)) {
        const l = look(), short = l.patches.filter(q => q.herb && isRoot(q.herb)).length < rootWant;
        const held = l.seeds.filter(x => x.ceng <= level).sort((a, b) => b.age - a.age || b.ceng - a.ceng);
        const seed = (short && held.find(isRoot)) || held[0];
        if (seed) doit({ action: 'plant', patch: p.i, id: seed.id, age: seed.age });
      }
      // 6. land
      const next = look().next_patch;
      if (next && level >= next.ceng && (s.wealth ?? 0) >= next.price) { const r = call({ action: 'expand' }); if (r.ok) log.patchAt.push({ day: d, soil: next.soil, price: next.price, level }); }
      const spent = 100 - s.stamina;
      row.visits += 1; row.moves += moves; row.stamina += spent;
      log.visits += 1; log.moves += moves; log.stamina += spent;
      if (moves > 0) { log.visitsWork += 1; row.work += 1; }
    }
    const l = look();
    Object.assign(row, { skills: Object.fromEntries(l.zheng.skills.filter(x => x.learned).map(x => [x.id, x.lv])), patches: l.patches.length, zheng: l.zheng.L, cap: l.zheng.cap.L, exp: l.zheng.exp, wealth: Math.round(s.wealth ?? 0), spring: l.spring.fill,
      ages: Object.fromEntries(l.seeds.map(x => [x.age_name, x.n])), bitten: l.patches.filter(p => p.bitten).length });
    log.sold += row.sold; log.earned += row.earned; log.zheng.push(l.zheng.L);
    rows.push(row);
  }
  return { rows, log, state: s };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const content = loadContent();
  for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PROFILES)) {
    const r = simulate(content, name);
    console.log(`狰: fed ${r.log.fed} root herbs (${r.log.herbExp} exp), 修行 ${r.log.cultivations}× for ${r.log.cult} exp, ${r.log.pets} strokes, 训练 ${r.log.trained}×; 层 9 on day ${r.rows.findIndex(x => x.zheng >= 9)}`);
    console.log(`── ${name}: ${r.log.visits} visits, ${r.log.visitsWork} with work, ${r.log.moves} moves, 体力 ${r.log.stamina} (${(r.log.stamina / Math.max(1, r.log.visitsWork)).toFixed(2)} a visit with work), earned ${Math.round(r.log.earned)}, bought ${r.log.bought} seeds for ${r.log.spent}, bugs won ${r.log.bugsCleared}`);
    console.log('kinds grown (first harvest day):', JSON.stringify(r.log.kinds));
    console.log(`waters ${r.log.watered}`, 'first of an 年份:', JSON.stringify(r.log.firstAge), '\npatches opened:', JSON.stringify(r.log.patchAt));
    for (const row of r.rows.filter((_, i) => i % 3 === 0 || i === r.rows.length - 1)) console.log(JSON.stringify(row));
  }
}
