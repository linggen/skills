// spellbook.js — what every 结印 move DOES and how it LOOKS, the one place (Hanli 2026-12-06: 「结印课堂, 最好能有个靶子打一下 …
// 打到靶子有法术特效和破坏力. 这个特效和破坏力要和塔防里应用时的一致」 → 「可以，按守墙关的比例统一」).
//
// A move's row: its tier (xiao · fa · da), the `family` it rises in (one element's spell at one, two, three seals), its strength (`power`, in 飞剑s — 守墙关's ratios, 飞剑 320 = 1), where it lands (`shape`: one · spear ·
// row · ring, with `width` / `radius` in 守墙关's px and `splash` the share the others take), what it holds (`root` s,
// `slow` × for `for` s, `push` px back up the road), its element (`element`: huo · shui · jin · mu · tu — 五行相克 below),
// and its look (`look`: the painted sprite `art` (games/jieyin/art/<art>.webp), the flight `kind` (jieyin/flight.js), its
// colour `tint`, `size`, seconds in the air `fly`, the particles of its landing `burst` (a board without that emitter
// uses its spark), and `stay` — the picture that
// stays on the beast a beat: the sword in it, the vine round it, the wall before it).
//
// Every reader takes it from here: 守墙关 (shouqiang/core.js), 守家 (shoulu/core.js), 撒豆布阵 (sadoushou/core.js),
// 法术试炼 (jieyin/duel.js strike), 师父传印's straw dummy (jieyin/lesson.js) and every painter (flight.js lookOf; the Phaser
// plays, shoulu/draw.js and the lesson through jieyin/fx-canvas.js). A host says only what one power is in its game
// (`unit`: hp — 守墙关's is REFERENCE_UNIT; 撒豆布阵's seconds of the squad's attack) and its pacing (when, cool, bossMul …),
// never a move's own number: tests/jieyin-one-spell.test.mjs fails on a host row that carries one.

import { BEATS, OVER, PINYIN, elementOf as wuxingOf, overcomes as beats } from '../../wuxing.js';

/** One power in 守墙关 — the reference the ratios are its: a 飞剑 takes 320 hp off a beast there. The lesson's dummy shows
    its numbers in it. */
export const REFERENCE_UNIT = 320;

export const SPELLS = deepFreeze({
  // 小招 — a shape and a thrust (doc/games.md § 手势斗法)
  feijian: { tier: 'xiao', power: 1, shape: 'one',
    look: { kind: 'loop', art: 'feijian', tint: 0x8fd4ff, size: 150, fly: 0.95, burst: 'hitStreak', stay: 'sword' } },
  dianxue: { tier: 'xiao', power: 0.1875, shape: 'one', root: 3,
    look: { kind: 'volley', n: 1, art: 'dianxue', tint: 0xc6ecff, size: 72, fly: 0.3, burst: 'hitStreak' } },
  zhangfeng: { tier: 'xiao', power: 0, shape: 'row', width: 70, push: 110,
    look: { kind: 'volley', n: 1, art: 'zhangfeng', tint: 0xe8f4ff, size: 120, fly: 0.3, burst: 'dust' } },
  quanjin: { tier: 'xiao', power: 0.4375, shape: 'ring', radius: 90, splash: 1, root: 1.5,
    look: { kind: 'volley', n: 1, art: 'quanjin', tint: 0xffcf6a, size: 110, fly: 0.3, burst: 'debris' } },
  // 法术 — 文 → 扣 → 推, the book's five (06-第六回: 火是矛，冰是针，金是镰, 木 绳, 土 墙)
  huodan: { tier: 'fa', family: 'huo', element: 'huo', power: 1.3125, shape: 'spear', width: 34, splash: 0.5,
    look: { kind: 'arc', art: 'huodan', tint: 0xffa040, size: 112, fly: 0.7, burst: 'fire' } },
  bingzhui: { tier: 'fa', element: 'shui', power: 1.1875, shape: 'one', slow: 0.4, for: 3,
    look: { kind: 'volley', n: 3, art: 'bingzhui', tint: 0x9fe0ff, size: 86, fly: 0.7, burst: 'frost' } },
  jinren: { tier: 'fa', element: 'jin', power: 0.625, shape: 'row', width: 60, slow: 0.5, for: 3,
    look: { kind: 'loop', spin: true, art: 'jinren', tint: 0xfff2c0, size: 112, fly: 0.95, burst: 'hitStreak' } },
  muteng: { tier: 'fa', element: 'mu', power: 0, shape: 'ring', radius: 110, root: 3,
    look: { kind: 'arc', art: 'muteng', tint: 0x8fe07a, size: 104, fly: 0.5, burst: 'spark', stay: 'vine' } },
  tuqiang: { tier: 'fa', element: 'tu', power: 0.25, shape: 'ring', radius: 100, push: 120,
    look: { kind: 'arc', art: 'tuqiang', tint: 0xd9a35a, size: 124, fly: 0.5, burst: 'debris', stay: 'wall' } },
  // 大招 — two or three seals in a row fire it (jieyin.json `moves`: the seals; doufa.da: its name). Hanli 2026-12-10:
  // 「手印越复杂, 法术越强大」 — the strength rises with the seals: one 火 is 火弹 1.3125 on a line, 两印 · 火蛋 1.75 in a ring
  // of 110, 三印 · 火蛋 2.1875 in a ring of 130 (tests/jieyin-ladder.test.mjs holds a family's rise; `family` names it).
  huodan2: { tier: 'da', family: 'huo', element: 'huo', power: 1.75, shape: 'ring', radius: 110, splash: 0.5,
    look: { kind: 'arc', art: 'huodan', tint: 0xff8a3a, size: 132, fly: 0.75, burst: 'fire' } },
  // 缚斩 (卯 → 酉, 「木藤不伤人，缠人，缠住了，才轮得到别的」): it binds its one beast `root` s, then cuts — and a beast
  // already held when it lands (rooted, frozen, stunned) takes × `held` (spellOn's `held`, each host says whether).
  fuzhan: { tier: 'da', element: 'jin', power: 1.5, shape: 'one', root: 2, held: 1.5,
    look: { kind: 'loop', spin: true, art: 'jinren', tint: 0xd8f0a0, size: 124, fly: 0.85, burst: 'hitStreak', stay: 'vine' } },
  // 既济 (子 → 午, 坎上离下: ice into fire, steam over a wide ring): less on one, the same on every beast in it, and a slow.
  jiji: { tier: 'da', element: 'shui', power: 1, shape: 'ring', radius: 140, splash: 1, slow: 0.5, for: 3,
    look: { kind: 'arc', art: 'bingzhui', tint: 0xdff4ff, size: 140, fly: 0.7, burst: 'frost' } },
  // 三印 · 火蛋 (剑 → 申 → 午). The id keeps its old 4: ids once used are never renamed (it was the four-seal 火蛋 before
  // 2026-12-10, 掌 → 剑 → 申 → 午; the same numbers).
  huodan4: { tier: 'da', family: 'huo', element: 'huo', power: 2.1875, shape: 'ring', radius: 130, splash: 0.6,
    look: { kind: 'arc', art: 'huodan', tint: 0xff7a3a, size: 150, fly: 0.8, burst: 'fire' } },
});

/** 五行相克 (素问: 木得金而伐，火得水而灭，土得木而达，金得火而缺，水得土而绝): a move whose element overcomes the beast's
    root strikes it × `mult`. The ring and the × are wuxing.js's (the one table: 斗法 and 格斗 read it too); 结印 takes only
    its 克 (OVER), never its 被克 — a spell into a root that overcomes it lands whole, as it always has here. The beasts'
    roots are creatures.json's English spelling; either is read. */
export const COUNTER = deepFreeze({ mult: OVER, beats: Object.fromEntries(Object.entries(BEATS).map(([a, b]) => [PINYIN[a], PINYIN[b]])) });
/** A root in the spellbook's spelling (huo · shui · jin · mu · tu), from either. */
export const elementOf = (root) => (wuxingOf(root) ? PINYIN[wuxingOf(root)] : root ?? null);
/** Does `id` overcome a beast of root `root`? */
export const overcomes = (id, root) => Boolean(SPELLS[id]?.element && root && beats(SPELLS[id].element, root));

/** A move's row (null: no such move). */
export const spellOf = (id) => SPELLS[id] ?? null;
export const spellIds = () => Object.keys(SPELLS);

/** What `id` does to ONE beast it takes, in a host's units: { dmg, root, slow, slowFor, push }.
    unit: one power in the host (hp; 撒豆布阵: seconds of its squad's attack) · K: the 印谱's mastery (1 + power) · share: of
    the main hit the shape gives this beast (struck) · mul: the host's own on this beast (its bossMul, the counter) ·
    held: the beast stood held (rooted, frozen, stunned) as it landed — a move with `held` (缚斩) strikes it × that. */
export function spellOn(id, { unit = REFERENCE_UNIT, K = 1, share = 1, mul = 1, held = false } = {}) {
  const s = SPELLS[id];
  if (!s) return null;
  return { dmg: s.power * unit * share * mul * K * (held && s.held ? s.held : 1), root: (s.root ?? 0) * K, slow: s.slow ?? 0, slowFor: s.slow ? (s.for ?? 2) * K : 0, push: (s.push ?? 0) * K };
}

/** Who a move takes, by its shape: [beast, share]. `beasts` the live ones ({ x, y, r, fly }), `t` the one aimed at, `at`
    where it landed ({ x, y }), `from` the hand it left ({ x, y }: a spear's line runs from it through `at` and on).
    one: `t` alone · spear: `t` and every beast near the line (`width` + half its size), each `splash` · row: every
    ground beast within `width` of the landing's height, whole · ring: every beast within `radius` (+ half its size),
    `t` whole and the rest `splash`. A row or a ring takes what stands there when it lands — the aimed one too, if
    it is still there. */
export function struck(id, { beasts, t = null, at = t, from = null }) {
  const s = SPELLS[id];
  if (!s || !at) return t ? [[t, 1]] : [];
  const r = (b) => b.r ?? 0;
  if (s.shape === 'spear' && from) {
    const dx = at.x - from.x, dy = at.y - from.y, n = Math.hypot(dx, dy) || 1;
    const off = (b) => {
      const along = ((b.x - from.x) * dx + (b.y - from.y) * dy) / n;
      return along < 0 ? Infinity : Math.abs((b.x - from.x) * dy - (b.y - from.y) * dx) / n;
    };
    return beasts.filter((b) => b === t || off(b) < (s.width ?? 30) + r(b) * 0.5).map((b) => [b, b === t ? 1 : s.splash ?? 0.5]);
  }
  if (s.shape === 'row') return beasts.filter((b) => !b.fly && Math.abs(b.y - at.y) <= (s.width ?? 50)).map((b) => [b, 1]);
  if (s.shape === 'ring') return beasts.filter((b) => Math.hypot(b.x - at.x, b.y - at.y) <= (s.radius ?? 90) + r(b) * 0.5).map((b) => [b, b === t ? 1 : s.splash ?? 1]);
  return t ? [[t, 1]] : [];
}

/** The painted look of a move (null: none) with its colour as `rgb` 'r,g,b' for a canvas, and the shape it lands in. */
export function lookOf(id) {
  const s = SPELLS[id];
  if (!s?.look) return null;
  const t = s.look.tint;
  return { ...s.look, shape: s.shape, radius: s.radius ?? null, width: s.width ?? null, rgb: `${(t >> 16) & 255},${(t >> 8) & 255},${t & 255}` };
}

function deepFreeze(o) {
  for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v);
  return Object.freeze(o);
}
