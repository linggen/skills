// shoulu/beasts.js — 守家's beast rows (creatures.json ids), the kit's table as 守墙关's is levels/shouqiang.json `beasts`: stats,
// and the skills each NAMES (`skills`). What a skill does and the realm it opens at is beast-skills.js's (the one place); an old
// skill (built before that table) keeps its numbers here until this engine is next changed. core.js re-exports BEASTS.
//
// `armor`: 剑阵 does ARMOR of its harm (犰狳's 甲). `fly`: off the road, straight for the furnace (鬿雀's 飞; 苍鹰 flies by its
// skill, 俯击, so only where that is open — beast-skills.js fliesWith). `leap`: too quick for 银月 to hold (狰 bounds past her),
// and clear of a 火符's blast (×`dodge`) unless 寒符 has it slowed (狰's 跃). `boss`: one, with a bar. `cry`: 合窳 wails like a
// baby every `every` s and stands for `for` s; its 护体灵光 takes `guard` of all harm, and while it wails, `mult` (合窳's 哭).
// 豺 · 当康 · 苍鹰 (古6 · 古7's road beasts, the realm pass's step 8; their art is 守墙关's, draw.js) at 守家's scale: a boar 55.
// 冰夷双龙 (古九, 筑基's 大妖): two heads, each a `boss` as long as 0.6 of 合窳's life (守墙关's 1500 against its 2400); the second is
// drawn as `twinArt` (守墙关's other dragon), and `frames` are the frames its art has (no second walk step).
export const BEASTS = {
  yezhu: { hp: 55, speed: 42, reward: 5, r: 11, color: '#5b4635', bite: 6 },
  zheng: { hp: 30, speed: 80, reward: 4, r: 9, color: '#8b3a2a', bite: 4, leap: true, dodge: 0.35, skills: ['yue'] },
  qiuyu: { hp: 150, speed: 28, reward: 10, r: 12, color: '#6d7a5a', armor: true, bite: 9, skills: ['jia', 'mian'] },
  qique: { hp: 40, speed: 46, reward: 7, r: 10, color: '#2a2a31', fly: true, skills: ['fei', 'shiren'] },
  chai: { hp: 40, speed: 64, reward: 4, r: 9, color: '#9a6a3a', bite: 5, skills: ['weihe'] },
  dangkang: { hp: 95, speed: 30, reward: 9, r: 12, color: '#7b5a48', bite: 7, skills: ['darang'] },
  cangying: { hp: 36, speed: 56, reward: 6, r: 10, color: '#4a4038', skills: ['fuji'] },
  heyu: { hp: 2400, speed: 19, reward: 80, r: 24, color: '#c49a3a', boss: true, dmg: 3, bite: 40, cry: { every: 9, for: 3, guard: 0.6, mult: 1.6 }, skills: ['ku'] },
  shuanglong: { hp: 1440, speed: 21, reward: 50, r: 22, color: '#3d6a7a', boss: true, dmg: 2, bite: 30, frames: ['walk-1', 'hit'], twinArt: 'shuanglong2', skills: ['shuanglong'] },
};
