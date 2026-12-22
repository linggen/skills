// games/fighter/kits.js — THE ONE TABLE of what each foe of 格斗 does beside their blows: their specials, the number and the
// kinds of one Street Fighter character's (Hanli 2026-12-21: 「其他格斗的对手, 都按照街霸任务设计技能. 不必完全一样, 差不多就行.
// 数量, 种类一样」), named and drawn in the book's terms. doc/games.md § 格斗 has the same table in words;
// tests/fighter-foes.test.mjs holds the two together, and every level to a kit.
//
// Data only. A level names its foe's kit (`foe.kit`); core.js `rulesOf` lays FOE → the kit → the level's own `foe.rules`. A
// special: `k` its move, `sp` its kind, `name`, `look` (a clip the sheets already have, or frames of theirs), and what differs
// from its kind's row (KINDS). Harm is a share (`by`) of the level's own thrust, so a rung made heavier has them heavier too.
// The odds a level wants of its own: `foe.rules.ai.sp: { <k>: odds }`.

/* The kinds. How each is met is `answer` (the pause list says it). Numbers as core.js's moves: ms, units, and
     when      the moments her mind looks at it: free (nothing else due) · air (his jump at her) · punish (his whiff) · fire
               (his shot coming); `from` … `to` how far apart; `odds` a look; `cd` before it comes again
     hits/gap  blows one after another · speed: how fast it carries her in · top: how high he must be to be over it
     el        the colour of its light (draw.js EL_RGB; none: her own qi's)
     duck      passes over a man crouching (a `spin`: over his shot too) · low: stood off crouching only · grab: no guard stops it · commit: her whole
               strength (入隙) · by: its harm as a share of her thrust's (each hit) */
export const KINDS = {
  // two of core's own moves: her shot (`ice`: a level's `kind` says what it looks like) and 火遁 (`dun`)
  shot: {}, // its answer is the level's shot's own (`shotAnswer`)
  blink: { answer: { zh: '退开，或趁蓄力时打断', en: 'back off, or hit the wind-up' } },
  rise: { startup: 400, active: 200, recover: 640, reach: 170, top: 260, by: 0.8, push: 90, stun: 400, down: 800, when: ['air', 'punish', 'free'], from: 0, to: 165, odds: 0.22, cd: 3800,
    answer: { zh: '别跳；挡住再还手', en: 'stay down; guard, then hit back' } },
  spin: { startup: 440, active: 420, recover: 480, reach: 120, top: 110, speed: 520, by: 0.9, push: 110, stun: 420, down: 800, duck: true, commit: true, when: ['free', 'fire'], from: 150, to: 330, odds: 0.16, cd: 5200,
    answer: { zh: '蹲下，或站着挡', en: 'crouch, or guard' } },
  rush: { startup: 440, active: 240, recover: 520, reach: 130, top: 110, speed: 760, by: 0.9, push: 110, stun: 420, commit: true, when: ['free', 'punish'], from: 160, to: 330, odds: 0.18, cd: 4400,
    answer: { zh: '挡；收势时还手', en: 'guard, hit back as it ends' } },
  rapid: { startup: 460, active: 520, recover: 520, reach: 200, top: 110, hits: 4, gap: 130, by: 0.34, push: 12, stun: 260, gp: 6, when: ['free'], from: 0, to: 205, odds: 0.16, cd: 5200,
    answer: { zh: '一直挡到停', en: 'guard till it stops' } },
  burst: { startup: 460, active: 560, recover: 460, reach: 140, top: 150, hits: 3, gap: 190, by: 0.45, push: 60, stun: 280, gp: 8, when: ['free', 'air'], from: 0, to: 150, odds: 0.2, cd: 5200,
    answer: { zh: '退开，等它停', en: 'back off till it stops' } },
  grab: { startup: 520, active: 60, recover: 640, reach: 128, by: 1.3, push: 50, stun: 400, down: 900, grab: true, when: ['free'], from: 0, to: 130, odds: 0.2, cd: 6000,
    answer: { zh: '挡不住，退开或跳开', en: 'no guard: step back or jump' } },
  turn: { startup: 60, active: 620, recover: 220, reach: 0, by: 0.7, push: 60, stun: 360, when: ['fire'], from: 0, to: 2000, odds: 0.5, cd: 3200,
    answer: { zh: '别朝它发掌心火', en: 'throw no palm-fire at it' } },
};

/** How a shot is met, by its numbers (core.js `ice`): a `low` one is never ducked, a `pierce` one never guarded. */
export const shotAnswer = ({ low, pierce }) => ({
  zh: `${low ? '' : '蹲下、'}跳开${pierce ? '，挡不住' : '，或挡'}`,
  en: `${low ? 'jump' : 'duck or jump'}${pierce ? '; no guard stops it' : ', or guard'}`,
});

/* Frames of the sheets, laid for a kind (draw.js): `hit` the frame that strikes; `beat` the frames it goes round while it strikes.
   The robed sheets have no kick, spin or grab of their own (games.md § 格斗, art wanted). */
const LOOK = {
  rise: 'aa',
  raised: { frames: ['poke1', 'jianqi1', 'poke3'], hit: 1 }, // the sheets whose 剑气 begins with the hand held high
  knee: { frames: ['hold1', 'thrust4', 'poke3'], hit: 1 },
  spin: { frames: ['hold1', 'jianqi2', 'hold1'], hit: 1, whirl: true },
  rush: 'thrust',
  low: { frames: ['hold1', 'jianqi2', 'thrust4'], hit: 1 },
  rapid: { frames: ['poke1', 'poke3', 'poke2'], hit: 1, beat: ['poke3', 'thrust3', 'poke2'] },
  burst: { frames: ['zhen1', 'zhen2', 'zhen3'], hit: 1, beat: ['zhen2', 'zhen3'] },
  shove: { frames: ['hold1', 'strike1', 'strike2'], hit: 1 },
  flail: { frames: ['strike1', 'strike2', 'strike1'], hit: 1, beat: ['strike1', 'strike2'], whirl: true },
};

/** The foes: `model` the character each is built on. */
export const KITS = {
  qinyan: { model: 'Chun-Li', ai: { iceAt: 240 }, specials: [
    { k: 'ice', sp: 'shot', name: { zh: '冰锥', en: 'Ice spikes' } },
    { k: 'liuyun', sp: 'rapid', name: { zh: '流云连剑', en: 'Flowing clouds' }, look: LOOK.rapid },
    { k: 'xuanyun', sp: 'spin', name: { zh: '旋云', en: 'Whirling cloud' }, look: LOOK.spin, when: ['free', 'punish'], from: 0, to: 190 },
  ] },
  heqi: { model: 'Balrog', specials: [
    { k: 'dangxiong', sp: 'rush', name: { zh: '当胸拳', en: 'Chest punch' }, look: LOOK.rush },
    { k: 'zhuanshen', sp: 'rush', name: { zh: '转身拳', en: 'Turn-about punch' }, look: LOOK.shove, startup: 620, speed: 900, by: 1.3, recover: 700, from: 190, to: 380, odds: 0.12, cd: 7000, when: ['free'] },
    { k: 'liaoquan', sp: 'rise', name: { zh: '撩拳', en: 'Upward punch' }, look: LOOK.rise },
  ] },
  lufang: { model: 'Sagat', ai: { iceAt: 240 }, specials: [
    { k: 'ice', sp: 'shot', name: { zh: '金刃', en: 'Metal blade' } },
    { k: 'goujiao', sp: 'rush', name: { zh: '勾脚', en: 'Hooking foot' }, look: 'sweep', low: true, top: 40, by: 0.7, speed: 620, answer: { zh: '蹲挡，或跳开', en: 'low guard, or jump' } },
    { k: 'tuozhang', sp: 'rise', name: { zh: '托掌', en: 'Lifting palm' }, look: LOOK.rise },
  ] },
  maxiaobao: { model: 'Dan', specials: [
    { k: 'ice', sp: 'shot', name: { zh: '镜光', en: 'Mirror beam' } },
    { k: 'jujing', sp: 'rise', name: { zh: '举镜', en: 'Mirror up' }, look: { frames: ['ice1', 'jianqi1', 'poke3'], hit: 1 }, el: 'mirror', by: 0.5, recover: 760 },
    { k: 'luanzhuan', sp: 'spin', name: { zh: '乱转', en: 'Dizzy spin' }, look: LOOK.spin, el: 'mirror', by: 0.5, recover: 760 },
  ] },
  // 古二: no mirror yet, only his hands and his weight
  maxiaobaoyoung: { model: 'Zangief', specials: [
    { k: 'jiu', sp: 'grab', name: { zh: '揪围脖', en: 'Scarf grab' }, look: LOOK.shove, el: 'bare' },
    { k: 'lun', sp: 'burst', name: { zh: '抡胳膊', en: 'Arm whirl' }, look: LOOK.flail, el: 'bare' },
  ] },
  // never a step back, a jump, or a run: both on his own two feet
  qichangsong: { model: 'Guile', specials: [
    { k: 'ice', sp: 'shot', name: { zh: '震地', en: 'Ground stamp' } },
    { k: 'tuoshan', sp: 'rise', name: { zh: '托山掌', en: 'Mountain-lifting palm' }, look: { frames: ['poke1', 'ice1', 'poke3'], hit: 1 }, ground: true },
  ] },
  zouqingsong: { model: 'Dhalsim', specials: [
    { k: 'ice', sp: 'shot', name: { zh: '火蛇', en: 'Fire snake' } },
    { k: 'penhuo', sp: 'burst', name: { zh: '葫芦喷火', en: 'Gourd flame' }, look: { frames: ['ice1', 'jianqi2', 'poke3'], hit: 1, beat: ['jianqi2', 'thrust3'] }, el: 'fire', reach: 170, to: 175 },
    { k: 'dun', sp: 'blink', name: { zh: '火遁', en: 'Fire step' } },
  ] },
  beifeng: { model: 'Guile', specials: [
    { k: 'ice', sp: 'shot', name: { zh: '火弹', en: 'Fire shot' } },
    { k: 'liaotian', sp: 'rise', name: { zh: '燎天', en: 'Sky-scorcher' }, look: LOOK.raised, el: 'fire' },
  ] },
  jiuceng: { model: 'Ken', specials: [
    { k: 'ice', sp: 'shot', name: { zh: '金刃', en: 'Metal blade' } },
    { k: 'tiaoren', sp: 'rise', name: { zh: '挑刃', en: 'Rising blade' }, look: LOOK.raised },
    { k: 'xuanren', sp: 'spin', name: { zh: '旋刃', en: 'Whirling blade' }, look: LOOK.spin },
  ] },
  laojing: { model: 'Rose', specials: [
    { k: 'ice', sp: 'shot', name: { zh: '镜光', en: 'Mirror beam' } },
    { k: 'fanjing', sp: 'turn', name: { zh: '翻镜', en: 'Mirror turned' }, look: { frames: ['ice1', 'jianqi2', 'ice2'], hit: 1 } },
    { k: 'tuijing', sp: 'rush', name: { zh: '推镜', en: 'Mirror thrust' }, look: LOOK.rush },
    { k: 'pingzhang', sp: 'grab', name: { zh: '平掌', en: 'Level palm' }, look: { frames: ['hold1', 'thrust3', 'strike2'], hit: 1 }, air: true, answer: { zh: '挡不住、跳不过，退开', en: 'no guard, no jump: step back' } },
  ] },
  zhengchuan: { model: 'Cammy', specials: [
    { k: 'tiedi', sp: 'rush', name: { zh: '贴地脚', en: 'Skimming kick' }, look: LOOK.low, low: true, top: 40, by: 0.7, speed: 700, answer: { zh: '蹲挡，或跳开', en: 'low guard, or jump' } },
    { k: 'dengtian', sp: 'rise', name: { zh: '蹬天脚', en: 'Sky kick' }, look: LOOK.knee },
    { k: 'zhuanjiao', sp: 'spin', name: { zh: '转身脚', en: 'Turning kick' }, look: { ...LOOK.knee, whirl: true } },
  ] },
  // he fights by the count: one two three, four up, five round
  fangshouzhuo: { model: 'Fei Long', specials: [
    { k: 'yiersan', sp: 'rapid', name: { zh: '一二三', en: 'One-two-three' }, look: LOOK.rapid, hits: 3, gap: 240, active: 720, by: 0.45, speed: 130 },
    { k: 'siqi', sp: 'rise', name: { zh: '四起', en: 'Four, up' }, look: LOOK.rise },
    { k: 'wuzhuan', sp: 'spin', name: { zh: '五转', en: 'Five, round' }, look: LOOK.spin },
  ] },
  lvhuan: { model: 'Blanka', specials: [
    { k: 'jihuo', sp: 'burst', name: { zh: '急火', en: 'Hot temper' }, look: LOOK.burst, el: 'fire' },
    { k: 'jichong', sp: 'rush', name: { zh: '急冲', en: 'Rash charge' }, look: LOOK.rush },
    { k: 'jicuan', sp: 'rise', name: { zh: '急蹿', en: 'Rash leap' }, look: LOOK.rise },
  ] },
  // his own shadow: his own three, each learned at a rung (`ai.ice`, `ai.sp`)
  xinmo: { model: 'Ryu', specials: [
    { k: 'ice', sp: 'shot', name: { zh: '掌心火', en: 'Palm-fire' } },
    { k: 'rise', sp: 'rise', name: { zh: '升龙', en: 'Rising dragon' }, look: { frames: ['rise1', 'rise2', 'rise1'], hit: 1 }, odds: 0, startup: 280 },
    { k: 'spin', sp: 'spin', name: { zh: '旋风腿', en: 'Whirlwind kick' }, look: { frames: ['spin1', 'spin2', 'spin4'], hit: 1, beat: ['spin2', 'spin3'] }, odds: 0, startup: 280, by: 1.2, recover: 360 },
  ] },
};
