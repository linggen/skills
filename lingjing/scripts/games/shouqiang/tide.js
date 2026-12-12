// shouqiang/tide.js — 守墙关's 兽潮 nights past the hand-made rows (rules/shouchao.mjs; Hanli 2026-10-28: 「后面新兽潮是否会到下一关,
// 还是同一关反复, 最好不要反复」 · 「关卡要多, 最起码1个月不重复」 · 「主力塔防放进兽潮」). Pure and seeded: one ask → one night.
//
//   tide.night(kit, { seed, tier, boss, leader, open, fair }) → { deal, sig, boss, kinds } | null
//   tide.withLeader(kit, deal, leader, { open, tier }) → deal   (the 头目 laid on a row or a stored level; sig untouched)
//
// `kit`: levels/shouqiang.json. `seed`: the night's own (the rules make it from the save and the night). `tier` 0…1: the
// climb, from about the last hand-made night (shouchao-4) to the ceiling. `boss`: bring one 大妖 of his 回 (`open`) — the
// last wave, small on the first nights (`bossHp`), so 结印 has its moment and is never needed. `open(kind)`: a beast of
// his 回 or before (rules/reveal.mjs). `leader` { hp, threat }: no 大妖 tonight, so a 头目 closes the last wave (the task row's shares of the
// 大妖's, rules/shouchao.mjs finaleOf — never decided here; core.js leaderRow draws it). A night is the 山门's wall mode, in one of three places of 沉鼎观 (the 山道 under the
// 山门; the 后山 溪口 with its two trails; the 药园's low wall with the alleys between the beds — the painted art each
// level type already has, `paths` the painted ways): waves of 1–3 groups, their kinds, counts, gaps and delays drawn
// from the seed. The deal lays the whole night over a base row the phone already ships (`over`), so a night is data.
// `sig` names the layout (place, waves) without the knobs, for the rules' never-twice. Bot-proven: tests/tide-shouqiang.
// `fair` (a 秘境 room's, rules/mijing.mjs fairAt): the night's hpMul turned until the human-like hand wins that share of
// the time (games/tide-fair.js; its idle loses) — absent, the night is dealt as made.
export const SCENES = {
  shanmen: { art: null, paths: null, wall: 1200, zh: '山门', en: 'the gate' },
  xikou: { art: { bg: 'tailu-bg', wall: 'wall' }, wall: 1200, zh: '后山溪口', en: 'the stream below the back hill',
    paths: [[[232, -70], [222, 200], [200, 420], [179, 489], [166, 580], [138, 670], [124, 760]], [[322, -70], [340, 200], [356, 426], [370, 489], [375, 580], [396, 670], [412, 760]]] },
  yaoyuan: { art: { bg: 'yaoyuan-bg', wall: 'yaoyuan-wall' }, wall: 1100, zh: '药园外墙', en: 'the herb garden wall', paths: [107, 215, 323, 431] },
};
import { BOTS, LEADER, sim, withRoots } from './core.js';
import { aimAt } from '../tide-fair.js';
import { RUNG, fliesWith, skillsAt } from '../beast-skills.js';

const BASE = 'shouchao-1';
// Each kind's weight in the count (its hp and pace against 小满's hand, and what its skill adds: a 豺 calls two up, a 当康
// mends the rest, a 苍鹰 stills a defender), and its place in the book (the latest met last: 古1 · 古4 · 古4's 狼 · 熊 (their 嚎 ·
// 皮厚: what a 中成 night at 古四 sends, its 野猪 and 狰 gone) · 古5 · 古6 · 古7 · 古7 · 古8 · 古九's 天马 · 领胡 · 人鱼, the 筑基 rungs').
// A night sends only the kinds his 回 has met (`open`), and plays at his rung's realm (`ask.phase.realm`), so their skills open by it.
const WEIGHT = { yezhu: 1, zheng: 1, lang: 1.1, xiong: 2.8, qiuyu: 1.9, cangying: 1.8, chai: 2, dangkang: 3, qique: 1.1, tianma: 1.6, linghu: 3.4, renyu: 2.6 };
const RANK = ['yezhu', 'zheng', 'lang', 'xiong', 'qiuyu', 'cangying', 'chai', 'dangkang', 'qique', 'tianma', 'linghu', 'renyu'];
// The realms a kind comes at, [from, until] (the 守墙关 rebuild, 2026-12-11): 野猪 are the 零 · 小 nights' (as the branch ladder,
// tests/shouqiang-branch.test.mjs), 狰 is 银月's own after 古四 — no enemy above 小成 — and 古九's three are the 筑基 rungs'.
// No rung realm (a night made with none): only `open` decides.
const SPAN = { yezhu: [null, 'qi-xiao'], zheng: [null, 'qi-xiao'], tianma: ['foundation-xiao', null], linghu: ['foundation-xiao', null], renyu: ['foundation-xiao', null] };
const STEP = new Map(RUNG.map((id, i) => [id, i])), FAR = RUNG.length;
const stepOf = (realm) => (STEP.has(realm) ? STEP.get(realm) : realm?.startsWith('foundation') ? FAR : null);
const comesAt = (kind, realm) => {
  const at = stepOf(realm), [from, until] = SPAN[kind] ?? [null, null];
  return at == null || ((from == null || at >= STEP.get(from)) && (until == null || at <= STEP.get(until)));
};
const SKILLED = ['cangying', 'chai', 'dangkang'], OWN_SHARE = 0.5;

function rng(seed) {
  let a = 2166136261 >>> 0;
  for (const ch of String(seed)) a = Math.imul(a ^ ch.codePointAt(0), 16777619) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, k) => a + (b - a) * k;
const r2 = (x) => Math.round(x * 100) / 100;

/** The night's waves: `n` waves, each 1–`most` groups of open kinds; the count of a wave grows to the last. */
function wavesOf(r, kinds, n, tier, most = 3) {
  const newest = kinds.at(-1);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const k = n > 1 ? i / (n - 1) : 1;
    const total = lerp(11, 40, k) * lerp(1, 1.12, tier) * (0.88 + r() * 0.24);
    const groups = i === 0 ? 1 : 1 + Math.floor(r() * Math.min(most, kinds.length + 1));
    // The first wave is the oldest kind; the newest kind shows from the third wave on, at least once.
    const pool = i === 0 ? kinds.slice(0, 1) : i < 2 ? kinds.filter((x) => x !== newest || kinds.length === 1) : kinds;
    const picked = [];
    for (let j = 0; j < groups; j += 1) {
      const kind = (i === Math.max(2, Math.floor(n / 2)) && j === 0) ? newest : pool[Math.floor(r() * pool.length)];
      if (!picked.includes(kind)) picked.push(kind);
    }
    const share = picked.map(() => 0.6 + r());
    const sum = share.reduce((a, b) => a + b, 0);
    let delay = 0;
    out.push(picked.map((kind, j) => {
      const count = Math.max(3, Math.round(total * share[j] / sum / WEIGHT[kind]));
      const span = lerp(5, 9, r()) * (WEIGHT[kind] > 1.5 ? 1.4 : 1); // the slow heavy kinds (犰狳 · 当康) come spread out
      const g = [kind, count, r2(Math.max(0.2, span / count)), j === 0 ? 0 : delay];
      delay += Math.round(2 + r() * 5);
      return g;
    }));
  }
  return out;
}

/** The 大妖's own size on a night: about a third of the hand-made 山门's on the first nights, a little more at the ceiling.
    A 头目 comes at the same size, its row (kit.leader) taking the task row's shares of it. */
const bossHpAt = (t) => r2(lerp(0.3, 0.38, t));

/** Tonight's 大妖 (Hanli 2026-12-10 「境界, 妖, 和技能等都对上」): one of the kit's 大妖 his 回 has met (`open`), drawn by the night's own
    stream (`rBoss`, so the layout's `r` and every `sig` stay as they were) among those whose every skill is open at the rung's
    realm (beast-skills.js skillsAt — so 冰夷双龙 comes from 基·小 on, its 双龙's realm, beside 合窳); none fits, or no rung: the
    first, as before. */
function bossOf(kit, open, realm, rBoss) {
  const bosses = Object.keys(kit.beasts ?? {}).filter((k) => !k.startsWith('_') && kit.beasts[k]?.boss && open(k));
  const fit = realm ? bosses.filter((k) => skillsAt(kit.beasts[k], realm).length === (kit.beasts[k].skills ?? []).length) : [];
  const pool = fit.length ? fit : bosses.slice(0, 1);
  return pool.length > 1 ? pool[Math.floor(rBoss() * pool.length)] : pool[0] ?? null;
}

/** 银月's line when the 大妖 comes: the kit's first hand-made level that brings it says it (its `moments.boss`), else none. */
const bossLine = (kit, kind) => kit.levels.find((l) => l.moments?.boss && l.waves?.some((w) => w.some((g) => g[0] === kind)))?.moments.boss ?? null;

/** What the last wave ends on: the 大妖 (a `boss` kit beast), a 头目 (LEADER), or nothing. */
function endOf(kit, row) {
  const last = row.waves?.at(-1) ?? [];
  if (last.some((g) => kit.beasts?.[g[0]]?.boss)) return 'boss';
  return last.some((g) => g[0] === LEADER) ? 'leader' : null;
}

/** The 头目's art: the 大妖's own when his 回 has met one (`kit.leader.like`), else the newest ground beast of the night. */
function leaderKind(kit, kinds, open) {
  const like = kit.leader.like;
  return open(like) ? like : RANK.filter((k) => kinds.includes(k) && !kit.beasts[k]?.fly && !fliesWith(kit.beasts[k]?.skills ?? [])).at(-1) ?? RANK[0];
}

/** `lead` with the 头目's line laid before its closing big lines (the last one). */
function leadWith(lead, line) {
  const at = lead.findLastIndex((l) => l.big);
  return at < 0 ? [...lead, line] : [...lead.slice(0, at), line, ...lead.slice(at)];
}

// The search's start (× the night's hpMul: measured 2026-12-06, a 秘境 room's night lands at ×1.3–1.8 at every 重) and
// its panel — sixteen, not tide-fair.js's twenty: a play here is ~25 ms, ten times the other kits', and a night is made
// as he walks into the room (twelve measured a wider spread: a night asked 95% now and then played at 75%).
const FAIR_FROM = 1.5;
const FAIR_PLAYS = 16;

/** The night's `over` with its beasts' hp (`hpMul`) at the hardest step the human-like hand still wins `fair` of the
    time (games/tide-fair.js aimAt), where the heroes alone still lose. */
function aimedOver(kit, deal, fair, seed) {
  const row = kit.levels.find((l) => l.id === deal.lv), base = deal.over.hpMul;
  const { level } = aimAt(fair, {
    at: (m) => ({ ...row, ...deal.over, hpMul: r2(base * m) }),
    wins: (lv, i) => sim(kit, lv, BOTS.human, { seed: `fair|${seed}|${i}` }).won,
    idle: (lv) => sim(kit, lv, BOTS.lazy, { seed: `fair|${seed}|idle` }).won,
    from: FAIR_FROM,
    plays: FAIR_PLAYS,
  });
  return { ...deal.over, hpMul: level.hpMul };
}

/** What his realm phase's rung brings 守墙关 (rules/shouchao.mjs tideRung: `ask.phase`, never decided here), as level fields
    laid on a night — a made one or a hand-made row: `cards`, the talisman lines offered (their families; 银月's always, as
    on the story's wall boards: tests/td-story-climb.test.mjs), and `rangeY`, the range line (a lower one: the beasts are
    seen longer before they can be hit). The rung's `places` and `groups` shape the layout itself (night). */
function withPhase(kit, phase) {
  if (!phase) return {};
  const fams = phase.cards ? new Set([...phase.cards, 'yy']) : null;
  return {
    ...(fams ? { cards: kit.cards.filter((c) => fams.has(c.family)).map((c) => ({ id: c.id })) } : {}),
    ...(phase.rangeY != null ? { rangeY: phase.rangeY } : {}),
  };
}

export const tide = {
  game: 'shouqiang',
  boss: true,
  withPhase,
  /** The 头目 laid on a deal that has none (a hand-made row of the table, a stored level of levels/tide.json — their
      `sig` stays as it was: the layout is the same, the finale is laid at dealing time, rules/shouchao.mjs). `leader`:
      the task row's { hp, threat } shares; `ctx`: { open(kind), tier }. A deal that already ends on a 大妖 or a 头目 is returned as it is. */
  withLeader(kit, deal, leader, { open = () => true, tier = 0 } = {}) {
    const row = { ...kit.levels.find((l) => l.id === deal.lv), ...deal.over };
    if (!leader || endOf(kit, row)) return deal;
    const kind = leaderKind(kit, [...new Set(row.waves.flat().map((g) => g[0]))], open);
    const waves = row.waves.map((w, i) => (i === row.waves.length - 1 ? [...w, [LEADER, 1, 1, 5]] : w));
    const over = { ...deal.over, waves, leader: { kind, hp: leader.hp, threat: leader.threat }, bossHp: row.bossHp ?? bossHpAt(Math.max(0, Math.min(1, tier))), tideSeal: true, lead: leadWith(row.lead ?? [], kit.leader.line) };
    return { ...deal, over };
  },
  /** What a dealt night ends on: 'boss' · 'leader' · null. */
  finaleOf(kit, deal) { return endOf(kit, { ...kit.levels.find((l) => l.id === deal.lv), ...deal.over }); },
  night(kit, { seed, tier = 0, boss = false, leader = null, open = () => true, fair = null, phase = null }) {
    const beasts = kit?.beasts ?? {};
    const met = RANK.filter((k) => beasts[k] && open(k) && comesAt(k, phase?.realm));
    if (!met.length || !kit.levels?.some((l) => l.id === BASE)) return null;
    // of the beasts that bring a skill of their own (古六 · 古七's 苍鹰 · 豺 · 当康), ONE on about half the nights — tonight's: the
    // night is about it (its 俯击, 合围 or 大穰), and the old kinds fill the rest (each is a heavier night than its hp says, so
    // the nights about the old kinds keep the stored ones' climb: tools/tide-levels.mjs FLOOR)
    const own = met.filter((k) => SKILLED.includes(k)), rOwn = rng(`shouqiang|tide|${seed}|own`);
    const pick = own.length && rOwn() < OWN_SHARE ? own[Math.floor(rOwn() * own.length)] : null;
    const kinds = met.filter((k) => !SKILLED.includes(k) || k === pick);
    const bossKind = boss ? bossOf(kit, open, phase?.realm, rng(`shouqiang|tide|${seed}|boss`)) : null;
    const said = bossKind ? bossLine(kit, bossKind) : null;
    const r = rng(`shouqiang|tide|${seed}`);
    // the rung's places (`ask.phase.places`: the 山门 first, the 溪口's two trails, the 药园's four alleys), else any
    const names = Object.keys(SCENES).filter((k) => !phase?.places || phase.places.includes(k)), place = names[Math.floor(r() * names.length)], sc = SCENES[place];
    const t = Math.max(0, Math.min(1, tier));
    const n = 6 + Math.floor(r() * 2) + Math.round(t * 2);
    const waves = wavesOf(r, kinds, n, t, phase?.groups ?? 3);
    if (bossKind) waves.at(-1).push([bossKind, 1, 1, Math.round(3 + r() * 6)]);
    const used = [...new Set(waves.flat().map((g) => g[0]))];
    const over = {
      place: place === 'shanmen' ? 'shanmen' : place,
      wall: sc.wall,
      hpMul: r2(lerp(1.9, 2.05, t)),
      growth: r2(lerp(0.36, 0.42, t)),
      difficulty: 1,
      // the realm the night plays at: his rung's (rules/shouchao.mjs rungAsk) — its beasts' skills open by it (beast-skills.js skillsAt)
      ...(phase?.realm ? { realmPhase: phase.realm } : {}),
      // the 大妖's own size: about a third of the hand-made 山门's on the first nights, a little more at the ceiling
      ...(bossKind ? { bossHp: bossHpAt(t), tideSeal: true } : {}),
      ...(said ? { moments: { ...(kit.levels.find((l) => l.id === BASE).moments ?? {}), boss: said } } : {}),
      ...(sc.art ? { art: sc.art } : {}),
      ...(sc.paths ? { paths: sc.paths } : {}),
      waves,
      ...withPhase(kit, phase),
      lead: [
        { zh: `兽潮扑向${sc.zh}！`, en: `The tide breaks on ${sc.en}!`, big: true },
        ...(bossKind ? [{ zh: '后头跟着个大的。', en: 'Something big comes behind them.' }] : []),
        { zh: '守住！', en: 'Hold!', big: true },
      ],
    };
    const sig = `shouqiang|${place}|${waves.map((w) => w.map((g) => g.slice(0, 4).join(':')).join('+')).join('/')}`;
    const deal = { lv: BASE, over, tide: true };
    // no 大妖 tonight: a 头目 closes it (the sig is the layout's, before it: a layout seen with or without one is seen)
    const crowned = bossKind || !leader ? deal : tide.withLeader(kit, deal, leader, { open, tier: t });
    // a 秘境 room's night (`fair`: the share the first-time human wins, games/tide-fair.js): its beasts' hp turned to it
    if (fair != null) crowned.over = aimedOver(kit, crowned, fair, seed);
    return { deal: crowned, sig, boss: Boolean(bossKind), kinds: crowned.over.leader ? [...new Set([...used, crowned.over.leader.kind])] : used };
  },
  /** The night played once headless by the human-like hand, no 结印 (tools/tide-prove.mjs): won? `creatures` for 五行. */
  prove(kit, deal, seed, creatures = []) {
    const k = withRoots(kit, creatures), row = k.levels.find((l) => l.id === deal.lv) ?? k.levels[0];
    return sim(k, deal.over ? { ...row, ...deal.over } : row, BOTS.human, { seed }).won;
  },
};
