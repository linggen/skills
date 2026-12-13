// beast-skills.js — what a 阵法 beast can DO, the one place (the realm pass, step 8; Hanli 2026-12-10: 「妖的技能也设计一下,
// 卡牌和针法里都让妖出技能」 · 「越往后, 花样越多, 难度越高」). The design: ~/.cache/linggen-tasks/lingjing-realm/design.md § 3;
// doc/design.md "The realm pass".
//
// A skill has its own realm. A beast's kit row names its skills by id (`skills: ["mian"]`, no numbers); a skill opens only on
// a level whose realm is not below the skill's (skillsAt), so a beast met again later does more. Each row here says:
//   realm    the phase it opens at (RUNG, the book's ladder — tests/beast-skills-one-place.test.mjs holds the order to it)
//   name     what the player is told (zh · en)
//   in       the engines that play it: their games' ids (a kit row naming a skill its engine does not play fails the lock)
//   keys     an old skill (built before this table, its numbers still on the kit rows): the row keys that turn it on, by game.
//            It is only registered here; its code is each engine's own until that engine is next changed (design § 3.3).
//   params   a new skill's numbers — never on a kit row
//   flies    the beast is in the air (over the talismans, out of the burning ground) while it has this skill
//   on       a new skill's hooks, pure: (ctx) → events. ctx = { b, beasts, towers, dt, p (params), rnd }. A hook keeps its own
//            state in `b.sk[id]` and reads nothing else of the engine; it returns what HAPPENS (DOES below) and the engine
//            says what that means where it is (a tower stopping: a hero standing idle on the wall, a talisman gone quiet).
//              spawn(ctx)  the beast came on (from the road, not called up by another skill)
//              tick(ctx)   every step it lives
//              hit(ctx)    it was hurt (ctx.dmg; ctx.el the blow's element, as `taken` reads it)
//              die(ctx)    it fell
//            ctx.reach: the beast is where the defenders can reach it; ctx.fallen: the fallen the engine still keeps (a twin).
//            A beast an engine sets on the field for another (a wail's call, a skill's) carries `called`: it starts no skill of its own.
//   taken    (b, p, el) → × on the damage it takes now; `el` the blow's element (五行: jin · huo · shui · mu · tu, jieyin/spellbook.js),
//            as the engine names its talismans' (守家: 剑 jin, 火 huo, 寒 shui), none for a blow of no element
//   pace     (b, p) → { hold, speed × (below 0: it walks back the way it came), z (px off the ground) } for its walk now
//   home     (b, p) → what it does on reaching what the defenders keep, instead of harming it: { take, skill } — it takes `take` of it
//            and turns back (its pace walks it home); null: it harms it as any beast. It may mark its own state in `b.sk[id]`.
//   caught   true: struck down, it is caught, not killed (drawn and told as a catch; what it took is back)
//   behind   true: it comes on behind the defenders, on the road past the first of them (not called up by another skill)
//   bites    (b, p) → × on its bite against the one that holds it
//
// A tower an engine hands a hook: { id, x, y, take } — `take`: it can be carried off (a talisman, a 豆兵; never 小满 or 银月 themselves).

import { COUNTER } from './jieyin/spellbook.js';

/** The phases a 阵法 skill may open at, low to high (the book's main line: tupu-catalog.js realmScale, locked by the test). */
export const RUNG = ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao'];
/** A level's realm the skills are graded at: a rung, or a 筑基 realm past the top (every skill open there — skillsAt; the same
    reading as shouqiang/tide.js stepOf's FAR). */
export const gradedRealm = (realm) => RUNG.includes(realm) || Boolean(realm?.startsWith('foundation'));

/** What a hook may say happened (the engine's dispatch is exhaustive over these). */
export const DOES = ['flank', 'heal', 'still', 'snatch', 'drop', 'twin', 'revive', 'sleep', 'say'];

const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const say = (b, id) => ({ do: 'say', id: b.id, skill: id, x: b.x, y: b.y });
/** 食人's carrier hurt or fallen: what it holds is let go — `rescued` (struck free; a let-go at its time is not: the 撒豆 kits'
    rescue levels tell the two apart). */
function letGo({ b }) {
  const s = b.sk?.shiren;
  if (s?.holding == null) return [];
  const tower = s.holding; s.holding = null;
  return [{ do: 'drop', id: b.id, tower, rescued: true }];
}
/** A skill named the first time a blow of its element lands (金克木's 剑, 御火's 火). */
/** A skill that weighs a blow by its element (金克木 · 御火): × `mult` (or `takes`) on a blow of element `by`, named the first
    time one lands. */
const weighs = (id) => ({ taken: (b, p, el) => (el === p.by ? p.mult ?? p.takes : 1), on: { hit: sayOnce(id) } });
function sayOnce(id) {
  return ({ b, el, p }) => {
    const s = (b.sk[id] ??= {});
    if (s.said || el !== p.by) return [];
    s.said = true;
    return [say(b, id)];
  };
}

export const SKILLS = deepFreeze({
  // ── 零 ──
  zou: { realm: 'qi-zero', name: { zh: '走', en: 'Walk' }, in: ['shoulu', 'shouqiang', 'sadoushou', 'sadou'], keys: {} },
  chong: { realm: 'qi-zero', name: { zh: '冲', en: 'Charge' }, in: ['sadoushou', 'sadou'], keys: { sadoushou: ['charge'], sadou: ['charge'] } },
  zha: { realm: 'qi-zero', name: { zh: '炸', en: 'Burst' }, in: ['sadoushou'], keys: { sadoushou: ['burst'] } },
  // 野猪 (第一回: 爹的左膝盖「年轻时给野猪顶过一回」): the one who stands in its way is gored — its bite on whoever holds it ×`bite`.
  ding: { realm: 'qi-zero', name: { zh: '顶', en: 'Gore' }, in: ['shoulu'], params: { bite: 1.5 }, bites: (b, p) => p.bite, on: {} },
  // ── 小 ──
  yue: { realm: 'qi-xiao', name: { zh: '跃', en: 'Leap' }, in: ['shoulu', 'shouqiang'], keys: { shoulu: ['leap', 'dodge'], shouqiang: ['leap'] } },
  jia: { realm: 'qi-xiao', name: { zh: '甲', en: 'Shell' }, in: ['shouqiang'], keys: { shouqiang: ['shell'] } },
  tu: { realm: 'qi-xiao', name: { zh: '吐', en: 'Spit' }, in: ['sadoushou'], keys: { sadoushou: ['spit'] } },
  // 犰狳 「见人则眠」(《东次二经》): the first blow lays it down; asleep it takes little, and it wakes quick.
  mian: { realm: 'qi-xiao', name: { zh: '眠', en: 'Plays dead' }, in: ['shouqiang', 'sadoushou', 'shoulu', 'sadou'], params: { for: 1.5, takes: 0.8, after: 1.1 },
    taken: (b, p) => (b.sk?.mian?.t > 0 ? p.takes : 1),
    pace: (b, p) => { const s = b.sk?.mian; return s?.t > 0 ? { hold: true } : s?.woke ? { speed: p.after } : {}; },
    on: {
      hit({ b, p }) {
        const s = (b.sk.mian ??= {});
        if (s.slept) return [];
        s.slept = true; s.t = p.for;
        return [say(b, 'mian'), { do: 'sleep', id: b.id, for: p.for }];
      },
      tick({ b, dt }) {
        const s = b.sk.mian;
        if (!(s?.t > 0)) return [];
        s.t -= dt;
        if (s.t <= 0) s.woke = true;
        return [];
      },
    } },
  // 狰 (第四回): a herb thief, never a raider — 「爪印是从西头的崖根底下来的，又回崖根底下去」 · 「吃了就走」. At what the defenders keep it
  // takes `take` and runs back the way it came, `run` × as quick; struck down on the way it is caught (the book's 萝卜), and what it
  // took is back; out at the road's head, it is gone with it.
  tou: { realm: 'qi-xiao', name: { zh: '偷', en: 'Thief' }, in: ['shoulu'], params: { take: 1, run: 1.2 }, caught: true,
    home: (b, p) => { const s = (b.sk.tou ??= {}); if (s.back) return null; s.back = true; return { take: p.take, skill: 'tou' }; },
    pace: (b, p) => (b.sk?.tou?.back ? { speed: -p.run } : {}),
    on: {} },
  // 犰狳 (第七回, 灵草谷): 阿禾 「六层，木的底子」, and 小满's sword through its neck — 「还好我的金能克它」. Metal (剑) overcomes wood:
  // its blows take ×COUNTER.mult (五行相克: wuxing.js is the one table, read through jieyin/spellbook.js COUNTER — 克 only).
  jinke: { realm: 'qi-xiao', name: { zh: '金克木', en: 'Metal fells wood' }, in: ['shoulu', 'shouqiang'], params: { by: 'jin', mult: COUNTER.mult },
    ...weighs('jinke') },
  // 蛫 (第五回, 秘境石室): 「是可以御火」 — 邹青松's fire snakes struck its shell and went out. Fire does it `takes` of its harm (none);
  // the sword in its neck killed it.
  yuhuo: { realm: 'qi-xiao', name: { zh: '御火', en: 'Wards off fire' }, in: ['shoulu', 'shouqiang'], params: { by: 'huo', takes: 0 },
    ...weighs('yuhuo') },
  // 熊 (第七回, 秦雁: 「熊没从前头来，是从他背后上的树」): it comes on behind the defenders, on the road past the first of them.
  raohou: { realm: 'qi-xiao', name: { zh: '绕后', en: 'From behind' }, in: ['shoulu'], params: {}, behind: true,
    on: { spawn({ b }) { return b.called ? [] : [say(b, 'raohou')]; } } },
  // 狼 (第三回: 「狼嚎是从胸口里出来的，是热的」): in the defenders' reach it howls once, and for `for` s runs `speed` × as quick.
  hao: { realm: 'qi-xiao', name: { zh: '嚎', en: 'Howl' }, in: ['shoulu', 'shouqiang'], params: { speed: 1.4, for: 2 },
    pace: (b, p) => (b.sk?.hao?.t > 0 ? { speed: p.speed } : {}),
    on: {
      tick({ b, p, dt, reach }) {
        const s = (b.sk.hao ??= {});
        if (s.t > 0) s.t -= dt;
        if (s.up || b.called || !reach) return [];
        s.up = true; s.t = p.for;
        return [say(b, 'hao')];
      },
    } },
  // 蝮蛇 「盘在石头上像一截烂绳，一动不动」 · 「一口」, and 絜钩 (「其国多疫」: under it the grass yellows): once in reach it bites the nearest
  // tower, which sickens and stands still a while — a talisman poisoned, a hero numb (the bestiary pass, 2026-12-11).
  du: { realm: 'qi-xiao', name: { zh: '毒', en: 'Venom' }, in: ['shouqiang', 'sadoushou', 'shoulu', 'sadou'], params: { for: 1.5 },
    on: {
      tick({ b, towers, p, reach }) {
        const s = (b.sk.du ??= {});
        if (s.done || b.called || !reach) return [];
        s.done = true;
        const t = towers.slice().sort((x, y) => near(x, b) - near(y, b))[0];
        return t ? [say(b, 'du'), { do: 'still', id: b.id, tower: t.id, for: p.for, x: t.x, y: t.y }] : [];
      },
    } },
  // 熊 (「人立起来比门框还高」), 軨軨, 领胡: a hide too thick to cut until it is torn — it takes `takes` of every blow while over `until`
  // of its life (the bestiary pass, 2026-12-11).
  houpi: { realm: 'qi-xiao', name: { zh: '皮厚', en: 'Thick hide' }, in: ['shouqiang', 'sadoushou', 'shoulu', 'sadou'], params: { takes: 0.6, until: 0.5 },
    taken: (b, p) => (b.hp > b.max * p.until ? p.takes : 1),
    on: {
      hit({ b }) {
        const s = (b.sk.houpi ??= {});
        if (s.said) return [];
        s.said = true;
        return [say(b, 'houpi')];
      },
    } },
  // ── 中 ──
  ku: { realm: 'qi-zhong', name: { zh: '哭', en: 'Wail' }, in: ['shoulu', 'shouqiang'], keys: { shoulu: ['cry'], shouqiang: ['wail'] } },
  // 豺 (蒙山猎户: 「一只在前头逗你，几只绕到后头掏你」): the one off the road, once in reach, calls two up behind the first tower.
  weihe: { realm: 'qi-zhong', name: { zh: '合围', en: 'Encircle' }, in: ['shouqiang', 'sadoushou', 'shoulu', 'sadou'], params: { n: 2, share: 0.6 },
    on: {
      tick({ b, p, reach }) {
        const s = (b.sk.weihe ??= {});
        if (s.done || b.called || !reach) return [];
        s.done = true;
        return [say(b, 'weihe'), { do: 'flank', id: b.id, kind: b.kind, n: p.n, share: p.share }];
      },
    } },
  // 当康 「见则天下大穰」(《东次四经》): the beasts round it mend; strike it first.
  darang: { realm: 'qi-zhong', name: { zh: '大穰', en: 'Harvest' }, in: ['shouqiang', 'sadoushou', 'shoulu'], params: { r: 150, share: 0.03, every: 0.5 },
    on: {
      tick({ b, beasts, dt, p }) {
        const s = (b.sk.darang ??= { in: p.every });
        if ((s.in -= dt) > 0) return [];
        s.in = p.every;
        const mend = beasts.filter((o) => o !== b && o.hp > 0 && o.hp < o.max && near(o, b) <= p.r);
        const out = mend.map((o) => ({ do: 'heal', id: o.id, hp: o.max * p.share * p.every, from: b.id }));
        if (out.length && !s.said) { s.said = true; out.unshift(say(b, 'darang')); }
        return out;
      },
    } },
  // 苍鹰 (蒙山猎户: 「天上一个黑点不动，那就是鹰」): in the air; once in reach it stands still up there, then stoops on the nearest
  // tower, which stops a beat.
  fuji: { realm: 'qi-zhong', name: { zh: '俯击', en: 'Stoop' }, in: ['shouqiang', 'sadoushou', 'shoulu', 'sadou'], flies: true, params: { hover: 1.2, still: 1.5, lift: 70 },
    pace: (b, p) => { const s = b.sk?.fuji; return s?.t > 0 ? { hold: true, z: p.lift } : {}; },
    on: {
      tick({ b, towers, dt, p, reach }) {
        const s = (b.sk.fuji ??= {});
        if (s.done) return [];
        if (s.t == null) { if (!reach) return []; s.t = p.hover; return [say(b, 'fuji')]; }
        if ((s.t -= dt) > 0) return [];
        s.done = true;
        const t = towers.slice().sort((x, y) => near(x, b) - near(y, b))[0];
        return t ? [{ do: 'still', id: b.id, tower: t.id, for: p.still, x: t.x, y: t.y }] : [];
      },
    } },
  // 鯥 (第七回, 沂水东岸): 「翅膀张开之前，它得吸一口气，吸气的时候，翅膀根上那块皮翻开来，翻开一霎，露出底下粉红的肉」 — in
  // the defenders' reach, every `every` s (the first after `first`) it stands `for` s drawing that breath, its wings half up, and
  // takes `takes` × every blow: the moment 小满 waited in the reeds for. 瞿老 (年七): 「再凶的东西，凶也凶不长」.
  zhangchi: { realm: 'qi-zhong', name: { zh: '张翅', en: 'Spreads its wings' }, in: ['shouqiang', 'shoulu'], params: { first: 4, every: 6, for: 1.4, takes: 3 },
    taken: (b, p) => (b.sk?.zhangchi?.t > 0 ? p.takes : 1),
    pace: (b) => (b.sk?.zhangchi?.t > 0 ? { hold: true } : {}),
    on: {
      tick({ b, dt, p, reach }) {
        const s = (b.sk.zhangchi ??= { in: p.first });
        if (s.t > 0) { s.t -= dt; return []; }
        if (!reach || (s.in -= dt) > 0) return [];
        s.in = p.every; s.t = p.for;
        return [say(b, 'zhangchi')];
      },
    } },
  // 鯥 (第七回, 沂水东岸): 「拖走耕牛三头」 · 「拖痕两尺宽，从牛圈一直拖进水里」 — at what the defenders keep it takes `take` of it (an
  // ox) and drags it back the way it came, `run` × as quick; struck down on the way, the ox is back (it is killed, not caught);
  // into the river with it, gone (守家's 沂水 rung, the 守家 rebuild phase 2, 2026-12-13).
  tuoniu: { realm: 'qi-zhong', name: { zh: '拖牛', en: 'Drags an ox off' }, in: ['shoulu'], params: { take: 1, run: 0.8 },
    home: (b, p) => { const s = (b.sk.tuoniu ??= {}); if (s.back) return null; s.back = true; return { take: p.take, skill: 'tuoniu' }; },
    pace: (b, p) => (b.sk?.tuoniu?.back ? { speed: -p.run } : {}),
    on: {} },
  // ── 大 ──
  fei: { realm: 'qi-da', name: { zh: '飞', en: 'Flight' }, in: ['shoulu', 'shouqiang', 'sadoushou', 'sadou'], keys: { shoulu: ['fly'], shouqiang: ['fly'], sadoushou: ['fly'], sadou: ['fly'] } },
  piao: { realm: 'qi-da', name: { zh: '漂', en: 'Drift' }, in: ['sadoushou'], keys: { sadoushou: ['drift'] } },
  // 鬿雀 「亦食人」(《东次四经》): once, it swoops on the nearest tower it can carry and takes it off for a while; struck hard enough, it lets go.
  shiren: { realm: 'qi-da', name: { zh: '食人', en: 'Snatch' }, in: ['shouqiang', 'sadoushou', 'shoulu', 'sadou'], params: { for: 4, reach: 120, drop: 0.2 },
    on: {
      tick({ b, towers, dt, p, reach }) {
        const s = (b.sk.shiren ??= {});
        if (s.holding != null) {
          if ((s.t -= dt) > 0) return [];
          const tower = s.holding; s.holding = null;
          return [{ do: 'drop', id: b.id, tower }];
        }
        if (s.done || !reach) return [];
        const t = towers.filter((x) => x.take && near(x, b) <= p.reach).sort((x, y) => near(x, b) - near(y, b))[0];
        if (!t) return [];
        s.done = true; s.holding = t.id; s.t = p.for; s.hurt = 0;
        return [say(b, 'shiren'), { do: 'snatch', id: b.id, tower: t.id, for: p.for }];
      },
      // struck hard enough (`drop` of its life since it took it), it lets go — a beast at the wall is struck all the time
      hit({ b, dmg, p }) {
        const s = b.sk.shiren;
        if (s?.holding == null || (s.hurt += dmg) < p.drop * b.max) return [];
        return letGo({ b });
      },
      die: letGo,
    } },
  // ── 基·小 ──
  // 天马 「见人则飞」(《北山经》): in the air, and once it sees the defenders it takes wing past them, quick (the bestiary pass, 2026-12-11).
  teng: { realm: 'foundation-xiao', name: { zh: '腾空', en: 'Takes wing' }, in: ['shouqiang', 'sadoushou', 'shoulu', 'sadou'], flies: true, params: { speed: 1.4 },
    pace: (b, p) => (b.sk?.teng?.up ? { speed: p.speed } : {}),
    on: {
      tick({ b, reach }) {
        const s = (b.sk.teng ??= {});
        if (s.up || !reach) return [];
        s.up = true;
        return [say(b, 'teng')];
      },
    } },
  // 冰夷双龙 (「冰夷人面，乘两龙」《海内北经》): two heads; one down, and the other standing `within` s later pulls it back up.
  shuanglong: { realm: 'foundation-xiao', name: { zh: '双龙', en: 'Twin dragons' }, in: ['shouqiang', 'sadoushou', 'shoulu'], params: { within: 6, back: 0.5, times: 2 },
    on: {
      spawn({ b }) { return [{ do: 'twin', id: b.id, kind: b.kind }]; },
      tick({ b, beasts, fallen, dt, p }) {
        const s = b.sk.shuanglong;
        if (s?.twin == null) return [];
        const other = beasts.find((o) => o.id === s.twin) ?? fallen?.find((o) => o.id === s.twin);
        if (!other || other.hp > 0) { s.down = null; return []; }
        if ((s.times ?? 0) >= p.times) return [];
        s.down = (s.down ?? 0) + dt;
        if (s.down < p.within) return [];
        s.down = null; s.times = (s.times ?? 0) + 1;
        return [say(b, 'shuanglong'), { do: 'revive', id: other.id, by: b.id, hp: other.max * p.back }];
      },
    } },
});

const RANK = new Map(RUNG.map((id, i) => [id, i]));

/** The skills a kit row has open on a level of `realm` (a phase id): its `skills`, each whose realm is not above the level's.
    No realm known (a level the levels table does not grade, a 兽潮 night) → every skill the row names: the row is the beast as
    its kit draws it. A realm off this ladder (今's) is no realm here. */
export function skillsAt(row, realm) {
  const ids = (row?.skills ?? []).filter((id) => SKILLS[id]);
  if (!RANK.has(realm)) return ids;
  return ids.filter((id) => RANK.get(SKILLS[id].realm) <= RANK.get(realm));
}

/** The games whose engine runs a new skill — so opens its beasts' skills by a level's realm (`realmPhase` on its kit's levels,
    written back from the levels table by tools/levels-table.mjs). */
export const realmGames = () => [...new Set(Object.values(SKILLS).filter((s) => s.on).flatMap((s) => s.in))];

/** The new skills (with hooks) among `ids`: what an engine runs each step. */
export const activeOf = (ids) => ids.filter((id) => SKILLS[id].on);

/** True when one of `ids` keeps the beast in the air. */
export const fliesWith = (ids) => ids.some((id) => SKILLS[id].flies);

/** Run hook `hook` of every open skill on beast `b` (its open ids on `b.skills`) → the events, in order. */
export function skillEvents(hook, b, ctx) {
  const out = [];
  for (const id of b.skills ?? []) {
    const fn = SKILLS[id].on?.[hook];
    if (fn) out.push(...fn({ ...ctx, b, p: SKILLS[id].params }));
  }
  return out;
}

/** × on the damage `b` takes now, from its open skills; `el` the blow's element (none: a blow of no element). */
export function takenBy(b, el = null) {
  let k = 1;
  for (const id of b.skills ?? []) if (SKILLS[id].taken) k *= SKILLS[id].taken(b, SKILLS[id].params, el);
  return k;
}

/** The element whose blows `ids` make it take more from (金克木: jin), or null — what a player answers it with. */
export const weakTo = (ids) => ids.map((id) => SKILLS[id]).find((s) => s.taken && s.params?.by && s.params.mult > 1)?.params.by ?? null;
/** The element `ids` make it shrug off (御火: huo), or null. */
export const wardsOff = (ids) => ids.map((id) => SKILLS[id]).find((s) => s.taken && s.params?.by && s.params.takes < 1)?.params.by ?? null;

/** It reached what the defenders keep: { take, skill } from its open skills (the first that answers), or null — it harms it. */
export function homeOf(b) {
  for (const id of b.skills ?? []) {
    const got = SKILLS[id].home?.(b, SKILLS[id].params);
    if (got) return got;
  }
  return null;
}
/** Struck down, `ids` make it caught, not killed. */
export const caughtWith = (ids) => ids.some((id) => SKILLS[id].caught);
/** `ids` bring it on behind the defenders. */
export const behindWith = (ids) => ids.some((id) => SKILLS[id].behind);
/** × on its bite against the one that holds it. */
export function biteBy(b) {
  let k = 1;
  for (const id of b.skills ?? []) if (SKILLS[id].bites) k *= SKILLS[id].bites(b, SKILLS[id].params);
  return k;
}

/** Its walk now: held (stands), speed ×, z (px up). */
export function paceOf(b) {
  const out = { hold: false, speed: 1, z: 0 };
  for (const id of b.skills ?? []) {
    const q = SKILLS[id].pace?.(b, SKILLS[id].params);
    if (!q) continue;
    if (q.hold) out.hold = true;
    if (q.speed) out.speed *= q.speed;
    if (q.z) out.z = Math.max(out.z, q.z);
  }
  return out;
}

/** The other head of a 双龙 pair (its id), or null: an engine keeps a head that falls while the other stands. */
export const twinOf = (b) => b?.sk?.shuanglong?.twin ?? null;
/** Two heads made one pair (an engine's `twin`: it has set the second beside the first). */
export function pair(a, b) { a.sk.shuanglong = { twin: b.id }; b.sk.shuanglong = { twin: a.id }; }

/** A skill's name, as the player is told it. */
export const skillName = (id, lang = 'zh') => SKILLS[id]?.name?.[lang] ?? SKILLS[id]?.name?.zh ?? id;

function deepFreeze(o) {
  for (const v of Object.values(o)) if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
  return Object.freeze(o);
}
