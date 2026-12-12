// wuxing.js — 五行相克, THE one table (Hanli 2026-12-11, the 格斗 · 斗法 · 结印 series: 相克 was written twice — battle.js
// BEATS and jieyin/spellbook.js COUNTER — and 格斗 had none, only 「火灭一切」). Every game reads it from here:
//   斗法 (battle.js: clash, dealt), the beasts' 金克木 (games/beast-skills.js), 结印 and the 塔防 that cast it
//   (jieyin/spellbook.js COUNTER: 克 only, never 被克), 法术试炼 (jieyin/duel.js strike), 格斗 (fighter/core.js: his spells
//   on her root, and two shots meeting), 斗法's words (fightsay.js) and the old duel (duel.js, its own ×2).
//   FAMILY too: the element of each talisman and spell family (守家 · 守墙关 read it).
// tests/wuxing-one-table.test.mjs fails on a second copy of the ring anywhere in the code.
//
// The book's (06-第六回, 褚先生 from 《素问》): 木得金而伐，火得水而灭，土得木而达，金得火而缺，水得土而绝 —
// 木克土 · 土克水 · 水克火 · 火克金 · 金克木. 「一样吃一样，转一圈，谁也不是老大。」
// No imports: a leaf, so a page, a worker and the rules all take the same file (rules/engine.mjs stamps it with battle.js).

export const ELEMENTS = Object.freeze(['metal', 'wood', 'water', 'fire', 'earth']);
/** element → the one it overcomes (English spelling, creatures.json's `root`). */
export const BEATS = Object.freeze({ wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood' });
/* What a blow is worth into a root: ×1.5 when it overcomes it, ×0.75 when overcome. Not ×2 and ×0.5 — measured in 斗法
   (the gate, 2026-09-18): at double, a deck of the countering element won 92.9% where the countered one won 18.3%; the
   choice played the fight. A choice worth making is not a choice that plays the game for you. */
export const OVER = 1.5;
export const UNDER = 0.75;
/** 相生, the ring walked the other way (五回, the 石室's five doors: 「你推着它们走一圈」; 撒豆冲关's 五行门 and 撒豆布阵's 五行卡):
    each element feeds the one three steps round the 相克 ring — 木生火 · 火生土 · 土生金 · 金生水 · 水生木. Derived from BEATS
    here, never written out (tests/wuxing-one-table.test.mjs holds it to the classics). */
export const FEEDS = Object.freeze(Object.fromEntries(ELEMENTS.map((e) => [e, BEATS[BEATS[BEATS[e]]]])));
/** The 结印 spelling (spellbook.js rows: huo · shui · jin · mu · tu) of each element. */
export const PINYIN = Object.freeze({ metal: 'jin', wood: 'mu', water: 'shui', fire: 'huo', earth: 'tu' });
const ENGLISH = Object.freeze(Object.fromEntries(Object.entries(PINYIN).map(([en, py]) => [py, en])));
/** An element in either spelling, as the table's (English); null for none or an unknown word. */
export const elementOf = (e) => (e == null ? null : BEATS[e] ? e : ENGLISH[e] ?? null);
/** Does `a` overcome `b` (either spelling)? */
export const overcomes = (a, b) => { const x = elementOf(a), y = elementOf(b); return Boolean(x && y && BEATS[x] === y); };
/** × on a blow of `element` into `root`: OVER, UNDER or 1 (either missing: 1). */
export const clash = (element, root) => (overcomes(element, root) ? OVER : overcomes(root, element) ? UNDER : 1);
/** The element of each family of talisman and spell (pinyin, as the 塔防 and the spellbook write it): 剑 metal, 火 fire,
    寒 water, and the 五样 (金 · 木 · 土) their own. 守家's talismans (shoulu/core.js ELEMENT) and 守墙关's towers and cards
    (shouqiang/core.js ELEMENT) read it — what a beast's skill weighs a blow by (beast-skills.js `taken`). Once, here: the two
    games each wrote 剑 metal · 火 fire · 寒 water until 2026-12-11; tests/wuxing-one-table fails on such a line elsewhere. */
export const FAMILY = Object.freeze({ jian: PINYIN.metal, huo: PINYIN.fire, han: PINYIN.water, jin: PINYIN.metal, mu: PINYIN.wood, tu: PINYIN.earth });
