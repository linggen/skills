// shoulu/beasts.js — 守家's beast rows (creatures.json ids), the kit's table as 守墙关's is levels/shouqiang.json `beasts`: stats,
// and the skills each NAMES (`skills`). What a skill does and the realm it opens at is beast-skills.js's (the one place); an old
// skill (built before that table) keeps its numbers here until this engine is next changed. core.js re-exports BEASTS.
//
// `fly`: off the road, straight for the furnace (鬿雀's 飞; 苍鹰 flies by its
// skill, 俯击, so only where that is open — beast-skills.js fliesWith). `leap`: too quick for 银月 to hold (狰 bounds past her),
// and clear of a 火符's blast (×`dodge`) unless 寒符 has it slowed (狰's 跃). `boss`: one, with a bar. `cry`: 合窳 wails like a
// baby every `every` s and stands for `for` s; its 护体灵光 takes `guard` of all harm, and while it wails, `mult` (合窳's 哭).
// 豺 · 当康 · 苍鹰 (古6 · 古7's road beasts, the realm pass's step 8; their art is 守墙关's, draw.js) at 守家's scale: a boar 55.
// The book's own beasts do what the book says they do (2026-12-11, the 守家 rebuild; each skill's lines in beast-skills.js): 野猪 顶,
// 狰 偷 (a thief, caught not killed), 犰狳 眠 · 金克木 (no shell: 剑 is its bane), 蛫 御火 (no shell: the sword killed it), 熊 绕后,
// 狼 嚎. The rest are not in the book and keep what they had.
// 冰夷双龙 (古九, 筑基's 大妖): two heads, each a `boss` as long as 0.6 of 合窳's life (守墙关's 1500 against its 2400); the second is
// drawn as `twinArt` (守墙关's other dragon), and `frames` are the frames its art has (no second walk step).
// The bestiary pass (2026-12-11): 卷一's other beasts at the same scale, so a level sends its own realm's — 古四's back hill
// (狼 熊 赤狐 山狸 猕猴 蝮蛇 从从 絜钩, 气·小), 古五's 秘境 (蛫 軨軨), 古六 · 古七's roads (精精 妴胡 獙獙, 气·中).
export const BEASTS = {
  yezhu: { hp: 55, speed: 42, reward: 5, r: 11, color: '#5b4635', bite: 6, skills: ['ding'] },
  zheng: { hp: 30, speed: 80, reward: 4, r: 9, color: '#8b3a2a', bite: 4, leap: true, dodge: 0.35, skills: ['yue', 'tou'] },
  qiuyu: { hp: 150, speed: 28, reward: 10, r: 12, color: '#6d7a5a', bite: 9, skills: ['mian', 'jinke'] },
  qique: { hp: 40, speed: 46, reward: 7, r: 10, color: '#2a2a31', fly: true, skills: ['fei', 'shiren'] },
  chai: { hp: 40, speed: 64, reward: 4, r: 9, color: '#9a6a3a', bite: 5, skills: ['weihe'] },
  dangkang: { hp: 95, speed: 30, reward: 9, r: 12, color: '#7b5a48', bite: 7, skills: ['darang'] },
  cangying: { hp: 36, speed: 56, reward: 6, r: 10, color: '#4a4038', skills: ['fuji'] },
  lang: { hp: 36, speed: 60, reward: 4, r: 9, color: '#6f6f72', bite: 5, skills: ['hao'] },
  xiong: { hp: 130, speed: 28, reward: 10, r: 13, color: '#1f1c1c', bite: 10, skills: ['raohou'] },
  chihu: { hp: 30, speed: 66, reward: 3, r: 8, color: '#c8531e', bite: 3 },
  shanli: { hp: 40, speed: 56, reward: 4, r: 9, color: '#7c7c80', bite: 4 },
  mihou: { hp: 46, speed: 48, reward: 4, r: 10, color: '#a2761e', bite: 4 },
  fushe: { hp: 30, speed: 40, reward: 4, r: 8, color: '#6b5636', bite: 4, skills: ['du'] },
  congcong: { hp: 32, speed: 80, reward: 3, r: 9, color: '#c9a66e', bite: 3 },
  xiegou: { hp: 40, speed: 46, reward: 4, r: 9, color: '#5a5a2a', bite: 4, skills: ['du'] },
  gui: { hp: 120, speed: 24, reward: 9, r: 12, color: '#e9e4dc', bite: 6, skills: ['yuhuo'] },
  lingling: { hp: 115, speed: 30, reward: 9, r: 12, color: '#d97a12', bite: 8, skills: ['houpi'] },
  jingjing: { hp: 60, speed: 44, reward: 5, r: 11, color: '#4a3a2c', bite: 6 },
  yuanhu: { hp: 55, speed: 40, reward: 5, r: 11, color: '#6c6c6c', bite: 6 },
  bibi: { hp: 40, speed: 56, reward: 6, r: 10, color: '#d98a2a', skills: ['fuji'] },
  heyu: { hp: 2400, speed: 19, reward: 80, r: 24, color: '#c49a3a', boss: true, dmg: 3, bite: 40, cry: { every: 9, for: 3, guard: 0.6, mult: 1.6 }, skills: ['ku'] },
  // 鯥 (第七回, 沂水东岸): 守墙关's (levels/shouqiang.json `lu6`, its art), at 守家's scale — not a 大妖 here but the 沂水 rung's
  // herd of them; 张翅 (the breath before the wings, struck then ×3) and 拖牛 (an ox dragged back to the river).
  lu6: { hp: 260, speed: 30, reward: 12, r: 16, color: '#2f4a52', bite: 12, frames: ['walk-1', 'walk-2', 'hit'], skills: ['zhangchi', 'tuoniu'] },
  // 古九's road (天马 领胡 人鱼, 基·小; 2026-12-14, 守家 phase 4 — Hanli: 「后面关卡没有更难, 还一直在打野猪」): 守墙关's (levels/shouqiang.json,
  // its art) at 守家's scale, ×2.2 of its life as a boar is. 天马 takes wing once it sees you (腾空); 领胡 is hide (皮厚); 人鱼 wails
  // like a child, and while it wails it takes more (哭, 合窳's at a small beast's size).
  tianma: { hp: 57, speed: 58, reward: 6, r: 11, color: '#d8d2c4', bite: 8, frames: ['walk-1', 'walk-2', 'hit'], skills: ['teng'] },
  linghu: { hp: 185, speed: 26, reward: 12, r: 14, color: '#7a3b2a', bite: 14, frames: ['walk-1', 'walk-2', 'hit'], skills: ['houpi'] },
  renyu: { hp: 105, speed: 30, reward: 9, r: 12, color: '#5a7a86', bite: 10, frames: ['walk-1', 'walk-2', 'hit'], cry: { every: 6, for: 1.6, guard: 0.7, mult: 1.6 }, skills: ['ku'] },
  shuanglong: { hp: 1440, speed: 21, reward: 50, r: 22, color: '#3d6a7a', boss: true, dmg: 2, bite: 30, frames: ['walk-1', 'hit'], twinArt: 'shuanglong2', skills: ['shuanglong'] },
};
