// lingtian-golden.mjs — a save with only the 狰 played through every verb of the field and of the 狰, in both languages, with a night
// and the fight's deal: the saves and the results, step by step. tests/lingtian-bag.test.mjs holds what this makes now equal to
// tests/fixtures/lingtian-zheng-golden.json, made by the rules before the 灵兽袋 (灵宠 P3 part 3, task Udzbn5Lpae) — so a save with
// only the 狰 plays exactly as it did. Re-make the fixture only for a change meant to touch the 狰's play:
//   node lingjing/tests/lingtian-golden.mjs > lingjing/tests/fixtures/lingtian-zheng-golden.json
// (The fixture was made by origin/main's rules at cae6b604b — this script copied into that tree — so it is the 狰's play before the bag.
// Re-made 2026-12-21 when patches lost their 五行 (task 4m9FFhUyIp), as `withoutNew(golden())`: against the old one only the field moved —
// 52 `soil` gone from Looks and moves, 32 `speed` 1.1 → 1.01, the one herb's `ripe_at` / `left_min` / `frac` — nothing of the 狰's.
// Re-made again that day when another root's herb became a snack (task YTbU9OASxq): that step, once a refusal, moved to the end; against the
// old one only the basket's marks changed (`eats` → `own`, another root's `exp` null → 0) — every other step the same.
// The start still lays patches with an old save's `soil`, read past.)
// 装备 (灵宠 P3 part 4, design-lingchong § 12): `held` lays pieces in the bag that the steps never put on — the same play (the gear test).
// Since then a Look's beast read carries `stage.frames` and `gear` (its slots, the 饰 empty, the 法宝 shut) and, while he holds a piece, Look carries `pieces`:
// GOLDEN_NEW names them, the one list the comparison leaves out (tests/lingtian-bag.test.mjs, tests/lingtian-gear.test.mjs).
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { storySources, zhengDeal } from '../scripts/rules/lingtian.mjs';

const START = new Date(Date.UTC(2026, 9, 25, 9, 0)); // 9 in the run's zone (UTC): past the night's dawn
const HOUR = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR);

/* The steps, in order: [hours after START, args]. Each runs on the save the last one that was taken left. */
const STEPS = [
  [0, { action: 'look' }],
  [0, { action: 'plant', patch: 0, id: 'luobo', age: 0 }],
  [0, { action: 'water', patch: 0 }],
  [0, { action: 'feed', yaodan: 'true' }],
  [0, { action: 'feed', id: 'aicao', age: 0, n: 2 }],
  [0, { action: 'feed', id: 'luobo', age: 0, n: 1 }],
  [0, { action: 'pet' }],
  [0, { action: 'pet' }],
  [0, { action: 'walk' }],
  [0, { action: 'carry', skills: 'tianshang,huoxi' }],
  [0, { action: 'train', skill: 'jiaoci' }], // its last 精力: it lies down
  [0, { action: 'train', skill: 'tianshang' }], // asleep: refused
  [2, { action: 'pet' }], // asleep: refused
  [5, { action: 'look' }],
  [5, { action: 'cultivate' }],
  [10, { action: 'sleep' }], // awake and full: refused
  [10, { action: 'feed', id: 'luobo', age: 0, n: 3 }],
  [10, { action: 'sleep' }],
  [30, { action: 'look' }], // a night has passed
  [30, { action: 'told' }],
  [30, { action: 'harvest', patch: 0 }],
  [31, { action: 'feed', id: 'luobo', age: 0, n: 1 }],
  [31, { action: 'pet' }],
  [31, { action: 'look' }],
  [31, { action: 'feed', id: 'bohe', age: 0, n: 1 }], // not its root: a snack, no 修为 (last, so the steps above play as they did)
];

/* The keys a Look gained after the fixture was made, each where it stands: a beast read's `gear` (§ 12), Look's `pieces` (§ 12), the 狰's
   `stage.frames` (the field frames it shows — tests/lingtian-stage-frames.test.mjs), its `next.into` / `next.size` (the 修为 bar inside a 层,
   2026-12-21 — tests/lingtian-zheng.test.mjs); and a 训练's answer: what it is seen by (tests/lingtian-drill.test.mjs). */
export const GOLDEN_NEW = { beast: ['gear'], look: ['pieces'], stage: ['frames'], next: ['into', 'size'], trained: ['of', 'does', 'mark', 'taught'] };
/* The golden with GOLDEN_NEW taken out of every Look in it (the 狰's read, the bag's beasts) — what the fixture is compared with. */
export function withoutNew(g) {
  const drop = (o, keys) => (o ? Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))) : o);
  const beast = b => {
    const out = drop(b, GOLDEN_NEW.beast);
    if ('stage' in out) out.stage = drop(out.stage, GOLDEN_NEW.stage);
    if ('next' in out) out.next = drop(out.next, GOLDEN_NEW.next);
    return out;
  };
  const lookOf = l => {
    const out = Object.fromEntries(Object.entries(l).filter(([k]) => !GOLDEN_NEW.look.includes(k)));
    if (out.zheng) out.zheng = beast(out.zheng);
    if (out.bag) out.bag = { ...out.bag, beasts: out.bag.beasts.map(beast) };
    return out;
  };
  const result = r => ({ ...r, ...(r.lingtian ? { lingtian: lookOf(r.lingtian) } : {}), ...(r.trained ? { trained: drop(r.trained, GOLDEN_NEW.trained) } : {}) });
  const steps = s => s.map(x => (x.result ? { ...x, result: result(x.result) } : x));
  return Object.fromEntries(Object.entries(g).map(([lang, v]) => [lang, { ...v, steps: steps(v.steps) }]));
}

export function golden(content = loadContent(), { held = {} } = {}) {
  // One clock zone, whatever the machine's (check.sh runs in UTC): the night's dawn is local, so the same steps must read one zone.
  const zone = process.env.TZ;
  process.env.TZ = 'UTC';
  try { return played(content, held); } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
}
function played(content, held) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  let past;
  try { past = playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  const out = {};
  for (const lang of ['zh', 'en']) {
    let s = {
      ...past, lang, tier: content.ladder.tiers[0].id, step: 9, stamina: 50, stamina_at: START.toISOString(), bag: { ...past.bag, 'yaodan-1': 1, ...held },
      lingtian: { patches: [{ soil: '金', herb: null }, { soil: '火', herb: null }], seeds: { 'luobo:0': 2 }, basket: { 'luobo:0': 9, 'aicao:0': 6, 'bohe:0': 2 }, mastery: {},
        sown: storySources(content).map(r => r.herb), zheng: { exp: 2000, yaodan: 0, tired_until: null } },
    };
    const steps = [];
    for (const [h, args] of STEPS) {
      const r = VERBS.lingtian(s, content, { now: hours(h), quests: [] }, args);
      // The field's Look only where the step is a read (a move's result carries the same brief again).
      const { lingtian: _brief, ...rest } = r.result;
      steps.push({ h, args, result: args.action === 'look' ? r.result : rest, lingtian: r.state?.lingtian ?? null });
      if (r.state) s = r.state;
    }
    out[lang] = { steps, deal: zhengDeal(content, s, hours(31)), end: s.lingtian };
  }
  return JSON.parse(JSON.stringify(out));
}

if (import.meta.url === `file://${process.argv[1]}`) process.stdout.write(`${JSON.stringify(golden())}\n`);
