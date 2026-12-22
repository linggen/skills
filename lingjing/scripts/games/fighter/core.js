// fighter/core.js — 格斗: the side-view 1v1 (Hanli 10-26: 「街霸好做吗? 拳皇之类的」 → 「好, 先做秦雁那一场」; v2 10-27:
// 「基本的逻辑都有了, 需要美观和优化. 用wasd控制, ijkl等是招数 … 组合技什么的都加一下」). Pure and seeded: newGame · act ·
// tick · sounds, no DOM, no clock of its own — the mount (games/fighter.js) runs it on the page, the bot
// (games/bots/fighter.js) and the tests in node. Nothing here knows 秦雁: a bout is a level (games.json rows of
// `fighter`), and a later bout (祁长松, 斗法, a beast) adds a level, never code.
//
// The field is one line across a stage (x in units; y up from the boards). The player (`me`) and the foe (`foe`) never
// pass through each other but by one move (迎, below). Bars: his 血 (hp), her 稳 (footing, `bal`) — an eighth layer is
// never beaten by a count of hits: her bar only says how loose she stands, and a loose foe slides further when hit.
// She leaves the stage only over the slick (`stage.oil`, 那摊红油) with its edge at her back. Each has 气 (`qi`, 0…100):
// it fills on blows given and taken. Hers, full, pays for her 绝 (剑气三尺); his pays only a guard cancel (a stock, v7) —
// he has no super (2026-12-21).
//
// His hands — classic Street Fighter, the same from the first bout to the last (Hanli 2026-12-21: 「操作, 组合键技能, 要从
// 一致, 不是从筑基改. 我们参考街霸的吗? 简单一些」 · 「就按照经典街霸做吧」 · 「不要加超必杀」 · 「参考街霸的红人技能吧, 加一个升龙霸,
// 和旋风腿吧」; doc/games.md § 格斗). Four buttons; the mount maps keys, the phone buttons: light (轻拳, K) · lkick (轻腿, L) ·
// hpunch (重拳, O) · heavy (重腿, ; — 勾 at her rear foot) · walk { dir } · crouch { on } (蹲: ducks her ice; held away from her
// with it, a low guard) · block { on } (standing away from her guards too) · jump · jumpRelease (W let go soon: a short hop).
// Two at once: A+B a roll (迎 — in along her blade and out past her, untouchable a moment; held away, a roll back; in the
// edge's push it is the book's 迎), C+D a blowback. Double-tap toward her: a dash in; away: a back-step.
// His specials are Ryu's three, and ONLY by motion (MOTION_MS; `read` below is the one place): ↓↘→ + 拳 掌心火 (波动拳; 重拳
// a faster one), →↓↘ + 拳 升龙 (升龙拳: up through her, beats a jump, open long if stood off), ↓↙← + 腿 旋风腿 (龙卷旋风脚:
// travels in, passes over a low shot). No key, button or name presses one alone; no super (tests/fighter-arts.test.mjs).
// Combos: a 轻拳 or 轻腿 that lands (or is stood off) can be cut short into a heavy or a special (K O, L ; …; never a
// light into a light — 11-05, the frame table below); a 重 that lands into a special; a jump-in blow stuns long enough
// for a 拳 on landing. Blows into a foe still reeling count a chain (`combo`, 「2 连」…), each a little lighter on her 稳.
// Hits stop the clock a beat (`freeze`, hit-stop); her 绝 (剑气三尺) stops it for its cut-in.
// (Gone 2026-12-21: his 飞剑, 符文, the 五法, 进退, the 绝 「两样」 with 爆气 and 绝境, and the 技 · 法 · 符 · 剑 buttons.
// Her own moves of those names stay hers: a foe's 飞剑, 符, 雷符, 土墙.)
//
// Her moves (`foe.moves`) are data; two are tricks the book has (doc/games.md § 格斗):
//   edge   at the stage's edge, her point at his throat (Ahe's 底册: 「到了台边，往前送一寸」): a guard, then the push
//          (`tell`). A fresh press in the tell — 迎, forward, or any blow — takes him in along the flat of the blade (a cut
//          on the arm) and out on her far side, she where he stood. Too soon (`early`) and she waits again; nothing in
//          the tell and the inch comes.
//          It comes whenever he stands cornered (near the edge, or anywhere on the slick at it) past `after`: she
//          closes to a blade's length for it, and EDGE_LATE moves later nothing else comes first (2026-11-03, Hanli:
//          「好像卡住了」). K+L together too soon count as one early press. The cue 勾 (the phone's button) presses the 重腿.
//   palm   the green palm (左掌一翻，掌心里亮起一层青光): `glow` (she stands through any blow), `hold` — she holds back
//          three tenths (「她收了三分」), her weight on her rear foot — then `strike`, landing at that share and never the
//          last of him (大比不许伤人性命), and `after`, still loose. His 腿 in `hold` or `after` hooks her rear foot: over
//          the slick, she skids off the edge (the win); elsewhere she staggers and keeps her feet.
//   jianqi her 绝 when her 气 is full: 剑气三尺, a long low sweep of green that knocks him down.
// She never strikes a man who is down (「不踩人」), and the 雷符 in her sleeve is never drawn.
//
// The grade: `clean` when no palm landed on him, `clumsy` when one did (the level's `won` lines say which); stars 3
// clean, 2 clumsy, 1 clumsy with little left of him. Lost at hp 0.
//
// Every bout is a fight (2026-12-21, Hanli: 「格斗游戏就是要打的」): her 稳 emptied wins it, whatever the book has her do next
// (tests/fighter-arts.test.mjs). A stage with no slick (`stage.oil: false`) has no edge to leave by: she never goes off it.
//
// v7, KOF '97 brought in (Hanli 11-01: 「好多了. 都改一下吧, 尽量接近拳皇97」; doc/games.md § 格斗 v7):
//   feet    a double tap toward her runs (`ME.run`) while the way is held, and stops when it is let go; away, the
//           back-step; a quick tap up hops; A+B rolls.
//   high/low  a blow thrown crouching (↓ held) is low — `clight` · `clkick` · `chpunch` (an anti-air, `aa`) · `cheavy`
//           the 扫堂腿 (a sweep: `knock`s her down) — stood off only crouching; a jump-in blow (`high`) only standing.
//           Her guard has a height too (`foe.act.low`, read from his crouch by `ai.lowRead`); his guard crouching (↙)
//           stands off her sweep, standing her jump-in.
//   throws  ← or → with 重拳/重腿 within `ME.throw.reach`: a grab no guard stops (not in her stun, down or in the air);
//           hers (`FOE.moves.throw`) holds him `escape` ms, in which 重拳/重腿 breaks it (拆).
//   guard   each blow stood off fills the guard's meter (`gp`, refilling when left alone); full, the guard breaks (破防).
//           In a guard's stagger, A+B or C+D with a stock is a guard cancel (roll, blowback).
//   feel    a blow into her wind-up is a counter (反击: heavier, longer); a knocked-down foe lies `down` ms and rises
//           untouchable a beat; the bout opens with its call (`intro`, the mount's), the KO slows (the mount's SLOW).
//   her     she jumps in (`ai.jump`), runs in (`ai.run`), mixes her sweep with the poke (`ai.sweep`), throws a guard
//           (`ai.throw`), meets his jump (`ai.aa`), rolls through his fire or out of a corner (`ai.roll`), breaks
//           his throw (`ai.tech`) — each a level's knob, by the foe in the book.
//
// v8, his hand grows one 回 at a time (Mega Man; Hanli 2026-12-11 「难度递进, 花样递进」; the series review § 4.2). Each move is
// on from the 回 that teaches it (ART_FROM), drawn with what the kit has (phase 1: no new art). Since 2026-12-21 the keys
// never change by 回: only whether 掌心火 is his yet, and the book's arts below that are no button (a step, a back-step,
// a beat to strike in, a jump in the air, his eyes):
//   相克    wuxing.js, the one table: his 掌心火 (fire) into her `foe.root` × OVER / UNDER; two shots meeting, what is
//           overcome is gone and what overcomes flies on; one element against itself, both; two that do not touch (火 and
//           土), or a light that is no element (马小宝's mirror), pass each other.
//   随风 (古七): a fresh step toward her as her blade or blade-shot comes (`suifeng.window`): it is led aside — nothing
//           taken, she staggers, he slides back half a foot (「跟着它走半截，它的劲就卸了一半」).
//   禹步 (古七): the back-step (← ← away) becomes 禹步: untouchable its first part (`yubu.safe`), nine prints on the boards.
//   入隙 (古七, 年五秋): her whole strength sent into one move (`commit`: the thrust, the 绝) — 「别处就薄了」: while it is
//           out, or led aside by 随风, a 隙 shows on her, and a blow of his then lands × `ruxi.by`, through her 护体.
//   轻身 (古八): W again in the air — one more step on the air (`qingshen`).
//   眼睛 (古九, 筑了基): nothing to press — her wind-up shows from its start, a counter takes her whole last `yan.counter`
//           ms of it, and 随风 has a longer window (`suifeng.eyes`).
//
// v9, the shadows learn his two (the series' step 3, review § 4.4: 心魔六重 随风, 七重 入隙 — 「影子学的是他自己的本事」):
//   her 随风 (`ai.suifeng`, the odds she reads a blow of his coming): a step in toward it (`sui`, FOE.moves.sui — the step is
//           her tell, 「随风」 over her): a blow of his that lands in it, standing or in the air, is led aside — nothing
//           taken, he staggers. Not a low (蹲击, the sweep), a throw, or a spell: those are the answer.
//   her 入隙 (`ai.ruxi`): his whole strength in one blow (`commit`: the 上步 heavies, 旋风腿, 升龙) — while it is out and
//           on its way back, or through the stagger when her 随风 led it aside, a 隙 shows on HIM (meGap, drawn as hers),
//           and her blade goes in at once, × FOE.ruxi.by. The answer: the lights, and a heavy only off a light that landed.
//
// v9, the branch ladder's people (review § 4.4; games.json `series.fighter`, one new thing a rung):
//   her 符 (`ai.fu`, 何七's 喷嚏符 given back): a talisman laid at his feet that arms and binds him if he still stands on it —
//           step off it or be in the air. Her 雷符 (`ai.lei`, 秦雁's, 「扣在袖子里没掏的那张」): the same laying, and it strikes
//           where he stood, no guard stops it. Both are `runes` of hers (who: 'foe').
//   her 土墙 (`ai.wall`, 卢方's, 九层's: 「墙立在哪里，哪里便少一块地方」): heaved up before him, it shoves him back and stands
//           `ms` — neither body, blow nor shot passes it on the boards (over it, in the air, does); his blows break a face each.
//   筑基's 护体 (`foe.rules.ward`, 祁长松 筑了基): every blow of his lands at that share — but through the 隙, whole.
//   her count (`ai.beat`, 腊八's 「靠数」): she looks every `beat` ms exactly and strikes poke · poke · thrust, over and over.
//   her volley (`ai.volley`, 秦雁 on the 崖顶: 「冰锥三根连发」): her shot `volley` times, `volleyGap` ms apart, then the wait.
//   her temper (`ai.tilt`, 腊八's 「对面那人自己急了」): the longer he stands, and each blow he stands off, the hastier she
//           gets — quicker, guarding less, more mistakes, her guard easier to break.
//
// v10, the ground (step 4, 2026-12-12 — review § 4.3, Hanli: 「主线跟原著一样，分支可以加」): three places of the book that
// fight on their own side, each a key of the level's `stage`, off unless written there. The section "The ground" below holds
// all three; the rules hand each its one moment where it happens (a comment there points back):
//   北风 (`stage.wind`, 腊八's 头一场): her fire met by his 掌心火 (two fires, both gone — since 2026-12-21; it was his 土墙
//           that caught it) leaves smoke that drifts down the wind; smoke at a body
//           makes it cough a half step back; at the boards' end she doubles over, and he walks in and pushes her off (`out`).
//           A `win: 'push'` stage is won clean only that way.
//   潭 (`stage.pond`, 邹青松 in the 秘境): her 火遁 (`moves.dun`, `ai.dun`) — a red streak to him, then the fire she gathered —
//           is put out by a low 拳 or 腿 (↓ held: his hand in the water) thrown in the pond before it lands: steam, her eyes black.
//   九宫 (`stage.jiugong`, 老井 on the 河滩): her finger (`moves.poke.pierce`: no guard stops it, no 随风 leads it aside) gone
//           through 禹步's untouchable steps breaks the willow behind him, and she is open `open` ms more.

// v12, every foe their own specials (2026-12-21, Hanli: 「其他格斗的对手, 都按照街霸任务设计技能 … 数量, 种类一样」): kits.js is the one table —
// each foe a Street Fighter character's number and kinds, as data; here one mechanism plays them all (the section "Her
// specials"): `useSpecial` is when her mind takes one, `specialStep` what it does. No foe has a branch of their own.

import { BEATS, clash } from '../../wuxing.js';
import { KINDS, KITS } from './kits.js';

export const STEP_MS = 10; //   one physics step; tick(ms) runs as many as fit (the same ms → the same bout)
export const BUF_MS = 130; //   how long a press waits for his hands to be free: about eight frames (a link's next blow, a fast thumb)
export const MOTION_MS = 320; // a motion's directions, read back from the press that ends it
export const SLIDE_MS = 260; //  a thumb sliding from one key onto its pair (the phone: 拳 → 腿 a roll, 重拳 → 重腿 a blowback): the first key's blow is cut short this long after it began
export const PAIR_MS = 80; //   two keys at once (A+B a roll, C+D a blowback): as near together as KOF's
export const KO_HIT_MS = 150, KO_FALL_MS = 400, KO_SEAL_MS = 900;
export const koEnd = (e) => Boolean(e && (e.kind === 'down' || e.kind === 'yield' || e.kind === 'spent'));
export const koClip = (s, who) => koEnd(s.end) && (endWon(s.end) ? who === 'foe' : who === 'me') ? (s.t - s.end.at < KO_HIT_MS ? 'hit' : 'knock') : null;
export const END_MS = 1700; //  the last frame (her slide off the edge, his fall) before the bout is over
export const GRAVITY = 2600;
export const GAP = 58; //       the least distance between two bodies
export const QI = 100; //   one stock of 气 (her 绝 costs one; his guard cancel)
export const QI_MAX = 300; // three stocks
export const TAP_MS = 240; // a double tap (dash, back-step)
export const HOP_MS = 130; // W let go this soon: a short hop
export const INTRO_MS = 1300; // the bout's call before the hands are free (the mount sets it: `withIntro`)
export const ROUND_MS = 1500; // the beat between two rounds: the next round's call (`level.rounds`)
export const WAKE_MS = 160;
export const EDGE_LATE = 4; //  her moves past the edge's `after` with him cornered and no edge: she stops all else and comes in //  a foe rising from the boards is untouchable this long

/* The stage, in units: the boards from `left` to `right`, the slick at the left edge (the corner he chose). */
export const STAGE = { w: 960, left: 140, right: 930, oil: { from: 140, to: 250 } };
export const SPENT_STARS = 2; // her 稳 emptied in a bout the slick should end: a win, never the book's three
/* The longest chain a bout allows: past it she bursts out (burst) — 8 blows, a fighting game's sort. */
/* A chain's n-th blow stuns her this share of its own stun: whole for the first three, then shorter (never under half). */

/* His moves (frames in ms): startup · active · recover; reach in units (his feet to hers, where the blow lands); dmg to
   her 稳; push (units); stun on her; `lunge`: a 上步 — the step in during the startup, so the blow lands from further off
   (reach + lunge) — thrown walking toward her (KOF's → + a heavy), and only as far as she stands past the reach; `blocked`: what a guard adds to its recovery (a heavy
   stood off is unsafe, a light is not); `limb`: how far his arm or leg stays out past his body while it strikes and comes back (her blow lands
   on it: a whiffed heavy is punished). `cancel`: may be cut short into the next blow once it lands.
   2026-11-01 (Hanli: 「拳脚都很短, 很难打到对手」 · 「参考拳皇97」): KOF '97's roles — the lights short and quick (冲拳,
   弹腿), the heavies 上步 and long (上步冲拳, 上步侧踹 the longest poke); the lights reach where an unarmed foe stands to
   strike (her rest band, ~120–180), the heavies past it. Was light 108 · lkick 134 · hpunch 120 · heavy 134. */
/* The frame table's rules (2026-11-05, Hanli: 「连击数量设置上限是不对的…能提高一下战斗对手的策略吗」 — no cap on a chain;
   the blows themselves): `stun` is the hitstun on her, `bstun` her guard's stiffness when she stands it off. A light's
   hitstun is shorter than its own recovery and the next light's startup (wherever in its active frames it lands), so a
   light into a light is never a chain — she is free a beat between them; a light cuts short only into a heavy or a special (`cancelTo`), on hit or
   on guard, so links are made, not mashed. `blocked`: what a guard adds to the blow's recovery — a light stood off leaves
   him open a moment too. `knock`: down on the boards (the sweep; any heavy that lands as a counter), then up untouchable a
   beat (WAKE_MS), both of them. */
export const CANCEL_LIGHT = ['hpunch', 'heavy', 'chpunch', 'cheavy', 'palmfire', 'palmfireH', 'rise', 'spin'];
export const CANCEL_HEAVY = ['palmfire', 'palmfireH', 'rise', 'spin'];
/* Pushback: a blow that lands or is stood off pushes the one struck; with her back to the boards' end (no slick there
   to send her off), the striker takes it instead (`WALL_PUSH`: what share of it, how much harder) — a string of blows
   at a cornered foe drifts out of reach. */
export const WALL_PUSH = 1.6;
export const HITSTOP = { light: 50, heavy: 100 }; // the bout's clock held on a blow that lands: a light taps, a heavy thuds
export const COUNTER_KNOCK = 700; // a heavy that lands as a counter: down this long
export const ME = {
  hp: 100, speed: 250, jump: 880, hop: 420, run: 520, step: 480,
  light: { startup: 60, active: 90, recover: 150, reach: 150, limb: 24, dmg: 3, push: 30, stun: 200, bstun: 150, blocked: 70, cancelTo: CANCEL_LIGHT, qi: 4 },
  heavy: { startup: 200, active: 110, recover: 360, reach: 176, lunge: 40, limb: 60, blocked: 200, dmg: 7, push: 80, stun: 460, bstun: 260, hook: true, qi: 7, cancelTo: CANCEL_HEAVY, commit: true }, // `commit`: all of him in it (her 入隙, v9)
  lkick: { startup: 80, active: 100, recover: 180, reach: 166, limb: 34, dmg: 3, push: 30, stun: 250, bstun: 160, blocked: 70, cancelTo: CANCEL_LIGHT, qi: 4 },
  hpunch: { startup: 170, active: 110, recover: 320, reach: 160, lunge: 36, limb: 50, blocked: 160, dmg: 7, push: 70, stun: 460, bstun: 240, hook: true, qi: 7, cancelTo: CANCEL_HEAVY, commit: true },
  blow: { startup: 200, active: 110, recover: 360, reach: 152, lunge: 30, limb: 40, blocked: 200, dmg: 8, push: 230, stun: 620, bstun: 300, qi: 6 },
  air: { startup: 90, active: 260, recover: 120, reach: 150, dmg: 6, push: 40, stun: 560, bstun: 220, qi: 6, high: true },
  // 升龙 (升龙拳; the 升勾 made into it, 2026-12-21): →↓↘ + 拳 — up through her from the boards: it meets her in the air (`aa`),
  // and stood off he is open all the way down (`blocked`: the longest of his).
  rise: { startup: 110, active: 160, recover: 480, reach: 132, dmg: 11, push: 120, stun: 620, bstun: 260, blocked: 320, hook: true, qi: 9, lift: 520, aa: 260, commit: true },
  // 旋风腿 (龙卷旋风脚; the 旋踢 made into it, 2026-12-21): ↓↙← + 腿 — it travels in (`advance`: the 上步 with no way held),
  // turning over a low shot of hers while it spins (`overLow`), lands at the waist (no `hook`) and puts her down; stood off,
  // he is open a long beat.
  spin: { startup: 200, active: 130, recover: 420, reach: 168, lunge: 110, advance: true, overLow: true, blocked: 260, dmg: 10, push: 150, stun: 520, bstun: 280, knock: 800, qi: 8, commit: true },
  // crouching (↓ held as the button goes): the lows, stood off only low; `aa`: how high over him it still meets her
  clight: { startup: 50, active: 80, recover: 140, reach: 136, limb: 20, dmg: 2, push: 24, stun: 180, bstun: 140, blocked: 70, cancelTo: CANCEL_LIGHT, qi: 3, low: true },
  clkick: { startup: 80, active: 90, recover: 190, reach: 170, limb: 36, dmg: 3, push: 26, stun: 260, bstun: 160, blocked: 70, cancelTo: CANCEL_LIGHT, qi: 4, low: true },
  chpunch: { startup: 120, active: 130, recover: 300, reach: 140, limb: 30, blocked: 120, dmg: 6, push: 60, stun: 440, bstun: 240, aa: 230, hook: true, qi: 6, cancelTo: CANCEL_HEAVY },
  cheavy: { startup: 150, active: 120, recover: 440, reach: 186, limb: 64, blocked: 260, dmg: 6, push: 40, stun: 300, bstun: 240, low: true, knock: 900, hook: true, qi: 7 },
  throw: { reach: 96, startup: 40, active: 20, recover: 300, dmg: 9, push: 220, knock: 1000, qi: 8 },
  guard: { full: 100, rest: 700, refill: 40, broken: 900 }, // the guard's meter: full breaks it; `refill` a second after `rest`
  roll: { ms: 380, safe: 300, speed: 760 },
  // 掌心火 (波动拳): ↓↘→ + 拳 — his one shot. 轻拳 the slower, 重拳 the faster (`palmfireH`), the same weight; one cooldown
  // (`me.cdPf`) for both.
  palmfire: { kind: 'palmfire', element: 'fire', startup: 240, recover: 300, speed: 760, dmg: 8, push: 120, stun: 420, cd: 2200, at: 108, qi: 6 },
  palmfireH: { kind: 'palmfire', element: 'fire', startup: 240, recover: 300, speed: 1000, dmg: 8, push: 120, stun: 420, cd: 2200, at: 108, qi: 6 },
  suifeng: { window: 150, eyes: 230, stagger: 500, slide: 110, qi: 6 }, // a fresh step toward her this soon before her blow lands
  yubu: { safe: 260 }, // the back-step untouchable this long
  ruxi: { by: 3 }, // while the 隙 shows (gapOpen), his blow lands × `by`
  qingshen: { vy: 640, glide: 1.3 }, // the step on the air: up again, a little further across
  yan: { counter: 340 }, // 眼睛: a blow into her last this-many ms of wind-up is a counter (160 without)
};
/* The element of a foe's shot by how it looks (her `ice` move's `kind`), unless her level says (`moves.ice.element`):
   秦雁's 冰锥 water, 卢方's · 九层's 金刃 metal, 祁长松's stamp earth, 邹青松's 火蛇 and the 心魔's 掌心火 fire; 马小宝's
   mirror (`beam`) is a light, no element — 「只认躲和镜子」. */
const SHOT_ELEMENT = { ice: 'water', blade: 'metal', quake: 'earth', fire: 'fire', palmfire: 'fire', wave: 'fire', beam: null };

/* Her moves and her mind. `share` is what lands of a held-back palm. */
export const FOE = {
  bal: 100, speed: 150, back: 120, keep: 200,
  moves: {
    poke: { startup: 330, active: 120, recover: 400, reach: 236, dmg: 3, push: 46, stun: 300 },
    thrust: { startup: 540, active: 160, recover: 640, reach: 268, lunge: 70, dmg: 6, push: 96, stun: 420, commit: true }, // `commit`: her whole strength in it (入隙)
    ice: { startup: 460, recover: 420, count: 3, gap: 110, speed: 540, dmg: 3, push: 24, stun: 220, at: 104, cd: 4200 },
    edge: { guard: [1300, 1100, 1500], tell: 620, dmg: 14, cut: 6, cd: 6500, near: 80, after: 24 },
    palm: { glow: 900, hold: 560, strike: 120, after: 1150, reach: 104, dmg: 100, share: 0.3, push: 70, cd: 9000, under: 55 },
    jianqi: { commit: true, name: { zh: '剑气三尺', en: 'Three Feet of Sword-Qi' }, cut: 800, startup: 520, active: 200, recover: 700, reach: 380, dmg: 9, push: 140, down: 1100 },
    block: { hold: 460 },
    sui: { window: 260, stagger: 520 }, // her 随风 (v9): the step in, `window` ms; a blow led aside staggers him `stagger`
    fu: { startup: 360, recover: 420, arm: 700, r: 60, bind: 900, cd: 7500 }, //   her 符 at his feet (v9)
    lei: { startup: 420, recover: 520, arm: 900, r: 58, dmg: 12, push: 120, stun: 520, down: 900, cd: 8000 }, // her 雷符 (v9)
    wall: { startup: 300, recover: 360, ms: 2600, faces: 3, cd: 6500 }, // her 土墙 (v9)
    feijian: { startup: 420, recover: 520, fly: 950, dmg: 6, push: 90, stun: 380, cd: 7000 },
    // KOF '97's (v7): her sweep (low: stood off crouching; knocks him down), her jump-in (`air`: high — stood off
    // standing; `vy` up, at most `vx` across, never over him; the blow from `swing` units above the boards down), her
    // anti-air (`aa`: meets him in the air), her throw (no guard stops it; `escape` ms to break it), her roll and run.
    sweep: { startup: 420, active: 120, recover: 600, reach: 214, dmg: 4, push: 40, stun: 300, low: true, down: 900 },
    air: { vy: 900, vx: 420, swing: 170, reach: 150, dmg: 5, push: 50, stun: 480, high: true, land: 260 },
    aa: { startup: 150, active: 170, recover: 440, reach: 200, dmg: 5, push: 80, stun: 400, down: 800 },
    throw: { startup: 200, active: 40, recover: 420, reach: 100, dmg: 9, push: 60, down: 900, escape: 180 },
    roll: { ms: 420, safe: 320, speed: 720 },
    run: { speed: 440, ms: 900 },
  },
  ruxi: { by: 2 }, // her 入隙 (v9): her blade into his 隙 lands × `by`
  ward: 1, //        筑基's 护体 (v9): the share of his blow that lands (but through the 隙)
  // Her mind (decide below). A foe's level may lay its own on: how often she reads (`think`), blocks, how soft her first
  // `soft` moves are, when she drives (稳 under `drive`); the odds of each choice (`palm`, `qi`, `ice`, `back`, `thrust`,
  // `driveThrust`, `poke`); `chain`: a poke that lands runs on into a thrust; `qiGain` how fast her 气 fills, `qi0` what
  // she starts with; `edge` / `palmOn` false switch those tricks off (a foe with no blade at his throat).
  ai: { think: 300, block: 0.3, soft: 10, softBy: 0.5, drive: 40, palm: 0.45, qi: 0.6, ice: 0.5, back: 0.35, closePoke: 0.75,
    thrust: 0.3, driveThrust: 0.5, poke: 0.75, chain: 0, qiGain: 1, qi0: 0, edge: true, palmOn: true, chip: 0.25, feijian: 0, runeStep: 0.5, // chip: the share of a blow a guard still takes
    // v7's: the odds of each (秦雁's by default: fast and pressing); `guard`: her guard's meter fills this much slower
    jump: 0.12, run: 0.3, sweep: 0.3, throw: 0.5, aa: 0.5, roll: 0.12, lowRead: 0.6, tech: 0.3, wake: 0.3, guard: 1,
    // v9's: her 随风 and her 入隙 (none by default: the shadows' from 六重 and 七重)
    suifeng: 0, ruxi: 0, fu: 0, lei: 0, wall: 0, beat: 0, tilt: 0, volley: 0, volleyGap: 60 },
};

/* ── A seeded random source (mulberry32), kept in the state as one integer. ── */
const hash = (seed) => { let a = 1779033703; for (const ch of String(seed)) a = Math.imul(a ^ ch.codePointAt(0), 3432918353) >>> 0; return a >>> 0; };
function roll(s) {
  s.rng = (s.rng + 0x6D2B79F5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/* ── The level ── */
const merge = (a, b) => {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return b ?? a;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = a?.[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], v) : v;
  return out;
};
/* ── His hand against the book (the realm pass, stage two; Hanli 2026-12-10: 「剧情出现了的物品, 技能, 小游戏里也要出现」) ──
   THE ONE TABLE of what 小满 may do and the 回 whose book first gives it him (null: from the start). A level says how far the
   book has read for his hand (`me.book`, a tag of READING: g6 = 古6); this file answers every question of "is it on" from here —
   the input (read), the move list (armsAt), the bot. A level with no `me.book` has the whole
   hand (a test's, the preview's). tests/fighter-arts.test.mjs locks the table against the book and each level against it. */
export const ART_FROM = {
  // His three specials, Ryu's (2026-12-21: 「参考街霸的红人技能吧」), each by its motion only (read):
  fire: 'g6', //  掌心火 ↓↘→ + 拳 (the 火弹): the 讲堂's 掐诀 (第六回) hands the 火弹 over
  rise: null, //  升龙 →↓↘ + 拳: the 升勾 it was made from was his from the first bout
  spin: null, //  旋风腿 ↓↙← + 腿: so was the 旋踢
  // 第七回, 九格崖: 瞿老's 巽四 — 禹步 the first lesson, 随风 年四开春, 入隙 年五秋 (七层). No button: a back-step, a step, a beat.
  yubu: 'g7',
  suifeng: 'g7',
  ruxi: 'g7',
  // 第八回: 褚先生's 轻身 (七层往上) — W again in the air
  qingshen: 'g8',
  yan: 'g9', // 第九回, 河滩: 「筑了基，眼睛是新的」 — nothing to press
};
/** His specials: exactly these, each pressed only by its motion (read), each on by its ART_FROM row (tests/fighter-arts.test.mjs
    locks both). */
export const SPECIALS = { palmfire: 'fire', palmfireH: 'fire', rise: 'rise', spin: 'spin' };
/** The 回 as the book reads them, as ASCII tags (g1 g2 j1 g3 … = 古1 古2 今1 古3 …; a word of the book is never a string of the code); tests/fighter-arts.test.mjs holds this equal to the book's own order. */
export const READING = ['g1', 'g2', 'j1', 'g3', 'g4', 'j2', 'g5', 'g6', 'j3', 'g7', 'g8', 'j4', 'g9', 'w1'];
/** What the book has given his hand by `book`: { art: on }. No `book`: all on. An unknown tag: only what is there from the start. */
export function armsAt(book) {
  const at = READING.indexOf(book);
  return Object.fromEntries(Object.entries(ART_FROM).map(([art, first]) => [art, first == null || book == null || (at >= 0 && at >= READING.indexOf(first))]));
}
/* Her kit (kits.js) laid under the level's own numbers: each special a move of hers, its kind's row under it, its harm a share of
   her thrust's. `foe.kit`: their keys, in the table's order (none: a foe with no kit named). */
function withKit({ kit, rules } = {}) {
  const { specials = [], ai } = KITS[kit] ?? {}, foe = merge(merge(FOE, ai && { ai }), rules), moves = { ...foe.moves };
  for (const { k, ...own } of specials) {
    const m = { ...KINDS[own.sp], ...own };
    if (m.by) m.dmg = Math.round(moves.thrust.dmg * m.by * 10) / 10;
    moves[k] = { ...m, ...moves[k] };
  }
  return { ...foe, moves, kit: specials.map((x) => x.k) };
}
/** The numbers a level plays: the kit's, with the level's own laid on (`me.rules`, `foe.rules`, `stage`), and his hand (`arts`).
    `foe.root`: her 灵根 where the book names one (祁长松 土行) — what 相克 weighs his spells against (wuxing.js). */
export function rulesOf(level = {}) {
  return { me: merge(ME, level.me?.rules), foe: { ...withKit(level.foe), root: level.foe?.root ?? null }, stage: merge(STAGE, level.stage), arts: armsAt(level.me?.book) };
}
const dealt = (deal) => deal?.levels?.[0] ?? (deal?.level && typeof deal.level === 'object' ? deal.level : null) ?? {};

/** A fresh bout. `deal` as a board is dealt (sneeze's way): `levels[0]`, or a level object as `level`. */
export function newGame(seed = 'fighter', _n = 1, deal = {}) {
  const level = dealt(deal), R = rulesOf(level);
  const mid = (R.stage.left + R.stage.right) / 2;
  const s = {
    seed: String(seed), rng: hash(seed), t: 0, live: true, won: false, lost: false, grade: null, stars: null,
    level, R,
    me: { x: mid - 70, y: 0, vx: 0, vy: 0, face: 1, hp: R.me.hp, act: null, stun: 0, cdPf: 0, parryAt: -1e9, guard: false, air: false, crouch: false, down: 0, qi: 0, airHit: false,
      running: false, gp: 0, gpAt: -1e9 },
    foe: { x: mid + 150, y: 0, vy: 0, air: false, vx: 0, face: -1, bal: R.foe.bal, act: null, stun: 0, down: 0, wake: -1e9, run: 0, gp: 0, gpAt: -1e9, think: 900, cd: { ice: 2500, palm: 0, edge: 0, feijian: 3000, zhen: 0, fu: 2500, lei: 3500, wall: 2000, ...Object.fromEntries(R.foe.kit.filter((k) => R.foe.moves[k].when).map((k, i) => [k, 1500 + i * 900])) }, moves: 0, qi: R.foe.ai.qi0 ?? 0 },
    in: { dir: 0, block: false, crouch: false }, buf: [], hist: [], last: {}, order: 1,
    shots: [], runes: [], fx: [], n: 0, freeze: 0,
    edge: null, palm: null, end: null, cutin: null, foeWall: null, // cutin: her 绝's · foeWall: her 土墙 (v9)
    palmLanded: 0, hooked: false, early: 0, parried: 0, ruxi: 0, best: 0,
    combo: { n: 0, at: 0, who: 'me' },
    cue: null, line: null, grab: null, intro: 0,
    round: roundsOf(level) ? { n: 1, me: 0, foe: 0 } : null, t0: 0, // a match of rounds (`level.rounds`); t0: when this round began
    snd: {}, tally: {}, // tally: what she chose (her mind's options, counted — tests/fighter-kof)
  };
  faceEachOther(s); // the `face` literals above are only starting values
  return s;
}
/* ── Rounds (`level.rounds: { wins: 2 }` — best of three; 切磋's, never a book scene's) ──
   A level with the knob is a match: a round ends as a bout does (her 稳 gone, his fall, the incense out), and until one
   of them has `wins` rounds the next begins — both whole again and apart, the 气 each has earned kept, the incense new,
   its call (ROUND_MS) before the hands are free. The match is graded by its last round as a bout is; a round dropped on
   the way is never `clean` (two stars at most). A level without the knob plays exactly one bout, as ever. */
const roundsOf = (level) => Math.max(0, Math.floor(level?.rounds?.wins ?? 0));
/** The round now, for the picture: { n, me, foe, wins, last } (`last`: the round that decides it) — null in a single bout. */
export function roundNow(s) {
  const wins = roundsOf(s?.level), r = s?.round;
  if (!wins || !r) return null;
  return { ...r, wins, last: r.me === wins - 1 && r.foe === wins - 1 };
}
/* The round is over (its last frame shown): count it; another to play → both reset, and true. */
function nextRound(s) {
  const wins = roundsOf(s.level);
  if (!wins || !s.round) return false;
  const mine = endWon(s.end);
  s.round = { ...s.round, me: s.round.me + (mine ? 1 : 0), foe: s.round.foe + (mine ? 0 : 1) };
  if (s.round.me >= wins || s.round.foe >= wins) return false;
  const f = newGame(s.seed, 1, { levels: [s.level] });
  s.round = { ...s.round, n: s.round.n + 1 };
  s.me = { ...f.me, qi: s.me.qi };
  s.foe = { ...f.foe, qi: s.foe.qi, think: s.t + ROUND_MS + f.foe.think };
  for (const k of ['in', 'buf', 'hist', 'last', 'order', 'shots', 'runes', 'freeze', 'edge', 'palm', 'end', 'cutin', 'foeWall', 'combo', 'cue', 'grab']) s[k] = f[k];
  s.t0 = s.t;
  s.intro = s.t + ROUND_MS;
  return true;
}

/** The bout with its call (KOF's 「Ready · Go」): `ms` of it before the hands are free and she moves (the mount's). */
export function withIntro(state, ms = INTRO_MS) {
  const s = clone(state);
  s.intro = s.t + ms;
  s.foe.think += ms;
  return s;
}

/* ── Small helpers ── */
const clone = (s) => ({ ...s, me: { ...s.me }, foe: { ...s.foe, cd: { ...s.foe.cd } }, in: { ...s.in }, buf: [...s.buf], hist: [...s.hist], last: { ...s.last }, shots: s.shots.map((x) => ({ ...x })), runes: (s.runes ?? []).map((x) => ({ ...x })), fx: [...s.fx], snd: { ...s.snd }, combo: { ...s.combo }, tally: { ...s.tally } });
const tally = (s, k) => { s.tally[k] = (s.tally[k] ?? 0) + 1; };
const bump = (s, k) => { s.snd[k] = (s.snd[k] ?? 0) + 1; };
const say = (s, key) => { s.line = { key, at: s.t }; };
const say0 = (x, lang) => (x && typeof x === 'object' ? x[lang] ?? x.zh ?? '' : x ?? '');
const fx = (s, kind, x, y, extra = {}) => { s.n += 1; s.fx.push({ kind, x, y, at: s.t, id: s.n, ...extra }); if (s.fx.length > 28) s.fx.shift(); };
const side = (s) => s.order ?? (Math.sign(s.foe.x - s.me.x) || 1); // where she stands from him: kept, so a lunge never crosses him
const dist = (s) => Math.abs(s.foe.x - s.me.x);

/* ── Which way a fighter faces: decided HERE, nowhere else (tests/fighter-facing.test.mjs holds it) ──
   Each faces the other, by where the bodies stand (the picture's `face`; reach and blows go by `order`, not by this).
   The one exception, on purpose: a fighter in the middle of a committed move keeps the way it began it until the move
   ends — a strike or a roll that carries it past the other is not turned in mid-air. A landing, her guard and the
   迎's recovery commit nothing (TURNABLE). A bout that has ended turns both to each other, whatever they were doing: the win and lose poses
   look at the other. Called after every step (`tick`), so a bout's opening, a round's reset and a state taken up
   again all come out facing. */
const TURNABLE = ['land', 'block', 'ying'];
/** Is `who` free to turn (no committed move; a bout that has ended commits nobody)? The tests ask it, so they never copy the rule. */
export const freeToTurn = (s, who) => Boolean(s.end) || !who.act || TURNABLE.includes(who.act.k);
function faceEachOther(s) {
  const d = Math.sign(s.foe.x - s.me.x);
  if (!d) return;
  if (freeToTurn(s, s.me)) s.me.face = d;
  if (freeToTurn(s, s.foe)) s.foe.face = -d;
}
/* Her slide from his blow (`v`, signed away from him) — or his, when her back is at the boards' end and no slick there. */
function pushBack(s, v) {
  const foe = s.foe, R = s.R, sd = side(s), lo = R.stage.left + 12, hi = R.stage.right - 12;
  const wall = sd > 0 ? hi - foe.x : foe.x - lo;
  if (wall > 8 || onOil(s, foe.x) || foe.air) { foe.vx = v; return; }
  foe.vx = 0;
  s.me.vx = -v * WALL_PUSH;
}
const onOil = (s, x) => Boolean(s.R.stage.oil) && x >= s.R.stage.oil.from && x <= s.R.stage.oil.to; // a stage may have none (`oil: false`)
/** Did the bout end his way? (`end.won`; an old state's `out` was always his.) */
export const endWon = (e) => Boolean(e && (e.won ?? e.kind === 'out'));
const gainQi = (who, n) => { who.qi = Math.min(QI_MAX, (who.qi ?? 0) + n); };
/* Untouchable: the first part of a roll — and of 禹步 (the back-step, his from 古七). */
const safe = (s) => { const a = s.me.act; return (a?.k === 'roll' && s.t - a.at < s.R.me.roll.safe) || (Boolean(a?.yubu) && s.t - a.at < s.R.me.yubu.safe); };
/* His 旋风腿 while it spins (its startup and its kick, not the landing): a low shot of hers passes under it (`overLow`). */
const overLow = (s) => { const a = s.me.act; return Boolean(a && s.R.me[a.k]?.overLow) && phaseOf(a, s.t) !== 'recover'; };
/* Hers: her roll's first part, down on the boards, the beat she rises in (no blow lands on a fallen foe: KOF's). */
const foeSafe = (s) => { const f = s.foe; return f.down > s.t || s.t - f.wake < WAKE_MS || (f.act?.k === 'roll' && s.t - f.act.at < s.R.foe.moves.roll.safe); };
/** 入隙 (his from 古七): her whole strength in one move (`commit`) — while it is out (its active frames), and through the
    stagger when 随风 has led it aside (`foe.thin`: 腊八's 第十一道), she is thin elsewhere (「胸前光薄一霎」): a 隙 shows on her
    (draw.js), and his blow then lands × `ruxi.by`. Not before it lands: hitting into her wind-up is the counter (×1.2). */
export function gapOpen(s) {
  const a = s.foe.act, R = s.R;
  if (!R.arts.ruxi || s.end) return false;
  if (s.t < (s.foe.thin ?? 0)) return true;
  if (!a || !R.foe.moves[a.k]?.commit) return false;
  const e = s.t - a.at;
  return e >= a.m.startup && e < a.m.startup + (a.m.active ?? 0);
}
/** Her 入隙 (v9, `ai.ruxi`): his whole strength in one blow (`commit`), out or on its way back — or the stagger after her 随风
    led one aside (`me.thin`) — a 隙 shows on him, and her blade goes in × FOE.ruxi.by. False for a foe without it. */
export function meGap(s) {
  const a = s.me.act, R = s.R;
  if (!(R.foe.ai.ruxi > 0) || s.end) return false;
  if (s.t < (s.me.thin ?? 0)) return true;
  if (!a || !R.me[a.k]?.commit) return false;
  const e = s.t - a.at;
  return e >= a.m.startup && e < a.m.startup + (a.m.active ?? 0) + a.m.recover;
}
/* Her 随风 (v9): her step in, its window open — a blow of his (not a low, a throw or a spell) lands in it and is led aside. */
const suiOpen = (s) => s.foe.act?.k === 'sui' && s.t - s.foe.act.at < s.foe.act.m.active;
/* His blow led aside by her (「跟着它走半截」, turned on him): nothing taken; he staggers, and a blow of all of him leaves him thin. */
function foeParry(s, a) {
  const me = s.me, foe = s.foe, P = s.R.foe.moves.sui, sd = side(s);
  me.act = null; me.running = false;
  me.stun = s.t + P.stagger;
  if (s.R.me[a.k]?.commit) me.thin = me.stun;
  me.vx = -sd * 330;
  foe.act = null; foe.think = Math.min(foe.think, s.t + 60);
  s.combo = { n: 0, at: s.t, who: 'me' };
  tally(s, 'suifeng');
  hitstop(s, 90);
  fx(s, 'parry', foe.x - sd * 30, 116); // (her 「随风」 was called as she stepped in: startFoe)
  bump(s, 'tech');
}
/* 随风 (his from 古七): a fresh step toward her this soon before her blow lands, his hands free on the boards. */
const parrying = (s) => {
  const me = s.me, R = s.R;
  return Boolean(R.arts.suifeng) && s.t - (me.parryAt ?? -1e9) <= (R.arts.yan ? R.me.suifeng.eyes : R.me.suifeng.window) && !me.act && !me.air && !(me.down > s.t) && me.stun <= s.t;
};
/* Led aside (「跟着它走半截，它的劲就卸了一半；剩下的一半，才是你的」): nothing taken; the half kept ploughs him back a little;
   her blow gone by, she staggers (`stagger`; none for a shot). One step, one parry. */
function parry(s, hers) {
  const me = s.me, P = s.R.me.suifeng, sd = side(s);
  me.parryAt = -1e9;
  s.parried += 1;
  me.vx = -sd * P.slide * 3;
  // her whole strength led aside (a committed blow: 腊八's 第十一道) leaves her thin through the stagger — 入隙's moment
  if (hers) { const all = s.R.foe.moves[s.foe.act?.k]?.commit; s.foe.act = null; s.foe.run = 0; s.foe.stun = s.t + P.stagger; s.foe.streak = 0; if (all) s.foe.thin = s.foe.stun; }
  gainQi(me, P.qi);
  hitstop(s, 90);
  fx(s, 'parry', me.x + sd * 30, 116);
  fx(s, 'suifeng', me.x, 220, { who: 'me' });
  bump(s, 'tech');
}
/* How near a body stands to an earth wall's middle (hers): the wall's half (draw.js earthWall, ±34) and a little of the body. */
const EARTH_BODY = 44;
/* Her 土墙 (v9): up, and between the two of them (on the boards) — it stops bodies, blows and shots both ways. */
const d0 = (s) => dist(s);
const foeWallUp = (s) => Boolean(s.foeWall) && s.t < s.foeWall.until && s.foeWall.faces > 0;
const foeWallBetween = (s) => foeWallUp(s) && (s.foeWall.x - s.me.x) * side(s) > 0 && (s.foe.x - s.foeWall.x) * side(s) > 0;
/* A face of hers given to a blow or a shot of his. */
function foeWallTakes(s) {
  const w = s.foeWall;
  fx(s, 'spark', w.x, 100);
  bump(s, 'block');
  const faces = w.faces - 1;
  s.foeWall = faces ? { ...w, faces } : null;
  if (!faces) fx(s, 'dust', w.x, 0);
}
/* Thrown at close range: on the boards, free (not reeling, not down, not rolling). */
const throwable = (who, t) => !who.air && !(who.y > 0) && who.stun <= t && !(who.down > t);
const hitstop = (s, ms) => { s.freeze = Math.max(s.freeze, ms); };
/** Over the slick: where she stands. */
export const foeOnOil = (s) => onOil(s, s.foe.x);
/* The slick lies at one edge: the left one when it is nearer the left. Its edge is at her back when he stands on the
   other side of her from it. */
const oilBehind = (s) => {
  if (!s.R.stage.oil) return false; // no slick (the cliff): no edge to leave by
  const oilAtLeft = s.R.stage.oil.from - s.R.stage.left <= s.R.stage.right - s.R.stage.oil.to;
  return onOil(s, s.foe.x) && side(s) === (oilAtLeft ? -1 : 1);
};
/** Near an edge of the stage with his back to it: -1 the left edge, 1 the right, 0 neither. */
export function cornered(s, near = s.R.foe.moves.edge.near) {
  const back = -side(s), oil = s.R.stage.oil;
  if (back < 0 && (s.me.x - s.R.stage.left <= near || (oil && onOil(s, s.me.x) && oil.from - s.R.stage.left <= near))) return -1;
  if (back > 0 && (s.R.stage.right - s.me.x <= near || (oil && onOil(s, s.me.x) && s.R.stage.right - oil.to <= near))) return 1;
  return 0;
}
const phaseOf = (act, t) => {
  if (!act) return null;
  const e = t - act.at, m = act.m;
  if (e < m.startup) return 'startup';
  if (e < m.startup + (m.active ?? 0)) return 'active';
  if (e < m.startup + (m.active ?? 0) + m.recover) return 'recover';
  return 'done';
};
const busy = (who, t) => Boolean(who.act) || who.stun > t || who.down > t;
const NORMALS = new Set(['light', 'lkick', 'hpunch', 'heavy', 'blow', 'clight', 'clkick', 'chpunch', 'cheavy']);
const STRIKES = new Set([...NORMALS, 'air', 'rise', 'spin']); // his blows that land by reach
const HEAVIES = new Set(['heavy', 'rise', 'spin', 'hpunch', 'blow', 'chpunch', 'cheavy']);
const CROUCH = { light: 'clight', lkick: 'clkick', hpunch: 'chpunch', heavy: 'cheavy' }; // a button with ↓ held
/** How far his arm or leg is out past his body now (a blow's `limb`, while it strikes and comes back): her blow lands on
    it from that much further off — a whiffed heavy is punished (KOF's hurtbox on the limb). */
export function limbOut(s) {
  const a = s.me.act;
  if (!a || !NORMALS.has(a.k)) return 0;
  const ph = phaseOf(a, s.t);
  return ph === 'active' || ph === 'recover' ? (a.m.limb ?? 0) : 0;
}

/* ── His hands ── */
const PRESS = new Set(['jump', 'light', 'lkick', 'hpunch', 'heavy', 'ying', 'blow']); // the four buttons, and the two pairs by name
const PUNCH = new Set(['light', 'hpunch']);
const KICK = new Set(['lkick', 'heavy']);
const PAIRED = new Set(['roll', 'blow']); // a press that takes the place of the pair's first key
/* A double tap: the last two ways pressed are both this one, close together (a ↓ between them is a motion, not a tap). */
const tapped = (s, k) => { const [a, b] = s.hist.slice(-2); return Boolean(a && b) && a.k === k && b.k === k && s.t - a.at <= TAP_MS; };
/* A motion's stick, way by way (`motion` on a press, below): f toward her, b away, d down; 'df' · 'db' a diagonal. */
const STICK = { f: [1, false], b: [-1, false], d: [0, true], df: [1, true], db: [-1, true], n: [0, false] };
/** The player's hand: `walk` { dir: -1 | 0 | 1 } (screen left/right), `crouch` { on }, `block` { on }, and the presses
    jump · light · lkick · hpunch · heavy (and `ying` · `blow`, the two pairs by name). Answers { state } (the same state
    when nothing changed). A press or a guard may carry what is held with it, as one thumb on the dial holds it (`crouch`:
    ↓, `dir`: ← →): { g: 'heavy', crouch: true } is the sweep, { g: 'block', on: true, crouch: true } the low guard (↙),
    `run` a double tap toward her by name (the bot's). A press may carry a motion too — `motion: ['d', 'df', 'f']`, the
    stick way by way (STICK), then the press, then the stick let go — one thumb's roll, through the same walk and crouch
    as any hand (so `read` alone says what it makes); the bot's way to throw a special. */
export function act(state, d = {}) {
  if (!state || state.won || state.lost || state.end) return { state, won: false };
  if (Array.isArray(d.motion) && PRESS.has(d.g)) {
    let s0 = state;
    const sd = side(state);
    if (s0.in.dir) s0 = act(s0, { g: 'walk', dir: 0 }).state; // the roll starts from the stick at rest, so each way is fresh
    if (s0.in.crouch) s0 = act(s0, { g: 'crouch', on: false }).state;
    for (const w of d.motion) {
      const [dir, crouch] = STICK[w] ?? STICK.n;
      if (dir * sd !== s0.in.dir) s0 = act(s0, { g: 'walk', dir: dir * sd }).state;
      if (crouch !== s0.in.crouch) s0 = act(s0, { g: 'crouch', on: crouch }).state;
    }
    const { motion: _m, crouch: _c, dir: _d, ...rest } = d;
    s0 = act(s0, rest).state;
    if (s0.in.dir) s0 = act(s0, { g: 'walk', dir: 0 }).state;
    if (s0.in.crouch) s0 = act(s0, { g: 'crouch', on: false }).state;
    return { state: s0, won: false };
  }
  if ((d.crouch != null || d.dir != null) && d.g !== 'walk' && d.g !== 'crouch') {
    let s0 = state;
    if (d.dir != null && Math.sign(d.dir) !== s0.in.dir) s0 = act(s0, { g: 'walk', dir: d.dir }).state;
    if (d.crouch != null && Boolean(d.crouch) !== s0.in.crouch) s0 = act(s0, { g: 'crouch', on: Boolean(d.crouch) }).state;
    const { crouch: _c, dir: _d, ...rest } = d;
    return act(s0, rest);
  }
  const g = d.g;
  if (g === 'run') { // a double tap toward her, by name
    const s = clone(state);
    s.in.dir = side(s);
    if (!s.edge) s.buf = [...s.buf, { k: 'dash', at: s.t }].slice(-3);
    return { state: s, won: false };
  }
  if (g === 'backstep') { // a double tap away from her, by name (the bot's 禹步)
    if (state.edge) return { state, won: false };
    const s = clone(state);
    s.buf = [...s.buf, { k: 'backstep', at: s.t }].slice(-3);
    return { state: s, won: false };
  }
  if (g === 'walk') {
    const dir = Math.sign(Number(d.dir) || 0);
    if (dir === state.in.dir) return { state, won: false };
    const s = clone(state);
    s.in.dir = dir;
    if (dir) {
      const k = dir === side(s) ? 'f' : 'b';
      note(s, k);
      if (tapped(s, k) && !s.edge) s.buf = [...s.buf, { k: k === 'f' ? 'dash' : 'backstep', at: s.t }].slice(-3); // a double tap
    }
    // A fresh step toward her is a press too (迎 in the edge's tell) — and, his from 古七, 随风 as her blade comes.
    if (dir && dir === side(s)) { if (!pressed(s, 'forward') && s.R.arts.suifeng) s.me.parryAt = s.t; }
    return { state: s, won: false };
  }
  if (g === 'jumpRelease') {
    if (!state.me.air || state.me.hopCut || state.t - (state.me.jumpAt ?? -1e9) > HOP_MS) return { state, won: false };
    const s = clone(state);
    s.me.hopCut = true; // let go soon: a short hop
    s.me.vy = Math.min(s.me.vy, s.R.me.hop);
    return { state: s, won: false };
  }
  if (g === 'crouch' || g === 'block') {
    const on = Boolean(d.on);
    if (on === state.in[g]) return { state, won: false };
    const s = clone(state);
    s.in[g] = on;
    if (g === 'crouch' && on) note(s, 'd');
    return { state: s, won: false };
  }
  if (PRESS.has(g)) {
    if (state.t < (state.intro ?? 0)) return { state, won: false }; // the bout's call: hands not yet free
    // a slide (`cut`: the phone's one-thumb pair) while her point waits at his throat is no press at all: the first key spoke already
    if (d.cut && state.edge?.phase === 'guard') return { state, won: false };
    const s = clone(state);
    if (pressed(s, g)) return { state: s, won: false };
    // held in her throw: 重拳 or 重腿 breaks it (拆)
    if (s.grab && (g === 'hpunch' || g === 'heavy')) { tech(s); return { state: s, won: false }; }
    const k = read(s, g);
    s.last[g] = s.clock ?? 0;
    s.me.recent = [...(s.me.recent ?? []), s.in.crouch ? `c${g}` : g].slice(-5); // her read of one button pressed and pressed
    // a pair takes the place of its first key, if it still waits
    s.buf = [...s.buf.filter((b) => s.t - b.at <= BUF_MS && !(PAIRED.has(k) && ['light', 'lkick', 'hpunch', 'heavy'].includes(b.k))), { k, at: s.t, ...(d.cut ? { cut: true } : {}) }].slice(-3);
    return { state: s, won: false };
  }
  return { state, won: false };
}
/* A direction pressed, for the motions. */
function note(s, k) { s.hist = [...s.hist.filter((h) => s.t - h.at <= MOTION_MS * 2), { k, at: s.t }].slice(-6); }
const seq = (s, keys) => {
  // the directions pressed within MOTION_MS (per step), in order, ending with `keys`' last
  const h = s.hist.filter((x) => s.t - x.at <= MOTION_MS + (keys.length - 2) * 120).map((x) => x.k);
  let i = h.length - 1;
  for (let k = keys.length - 1; k >= 0; k -= 1) { while (i >= 0 && h[i] !== keys[k]) i -= 1; if (i < 0) return false; i -= 1; }
  return true;
};
/* What a press means — THE ONE PLACE a special of his comes from (2026-12-21, classic Street Fighter): Ryu's three, by motion
   only, each on by its ART_FROM row (SPECIALS); a motion for one the book has not given him reads as the plain button.
   A+B together the roll, C+D the blowback; else the button itself (startMe makes it crouching, a throw, a jump-in). */
function read(s, g) {
  const arts = s.R.arts;
  const pair = (a) => (s.clock ?? 0) - (s.last[a] ?? -1e9) <= PAIR_MS; // on the hands' clock: a hit-stop never joins two presses
  if (g === 'ying') return 'roll';
  if ((g === 'light' && pair('lkick')) || (g === 'lkick' && pair('light'))) return 'roll';
  if ((g === 'hpunch' && pair('heavy')) || (g === 'heavy' && pair('hpunch'))) return 'blow';
  if (PUNCH.has(g)) {
    if (arts.rise && seq(s, ['f', 'd', 'f'])) return 'rise'; //                                     →↓↘ + 拳: 升龙
    if (arts.fire && seq(s, ['d', 'f'])) return g === 'hpunch' ? 'palmfireH' : 'palmfire'; // ↓↘→ + 拳: 掌心火 (重拳 the faster)
  }
  if (KICK.has(g) && arts.spin && s.R.me.spin && !s.me.air && seq(s, ['d', 'b'])) return 'spin'; //  ↓↙← + 腿: 旋风腿
  return g;
}

/* A press while her point is at his throat answers the edge, and is spent there. */
function pressed(s, k) {
  const e = s.edge;
  if (!e || s.me.stun > s.t || s.me.down > s.t) return false;
  if (e.phase === 'guard') {
    if (s.t - (e.earlyAt ?? -1e9) <= PAIR_MS) return true; // K+L together: one press too soon, not two
    e.earlyAt = s.t;
    s.early += 1;
    e.early += 1;
    say(s, 'edgeEarly');
    bump(s, 'early');
    if (e.early >= 3) { edgeFail(s, 'edgeRead'); return true; }
    e.at = s.t; // she waits again
    e.guard = pickGuard(s);
    return true;
  }
  if (e.phase === 'tell') { ying(s); return true; }
  return false;
}
const pickGuard = (s) => { const g = [s.R.foe.moves.edge.guard].flat(); return g[Math.floor(roll(s) * g.length)]; };

/* 迎: in along the flat of her blade — the edge on his arm — and out on her far side; she stands where he stood. */
function ying(s) {
  const m = s.R.foe.moves.edge, sd = side(s), me = s.me, foe = s.foe;
  const at = me.x; // his heels at the edge
  me.hp = Math.max(1, me.hp - m.cut);
  foe.x = at + (-sd) * 6;
  me.x = foe.x + sd * (GAP + 8);
  s.order = -sd; // he is past her
  // (turned to each other at once — faceEachOther, after this very step: her palm comes before she could turn otherwise)
  me.act = { k: 'ying', at: s.t, m: { startup: 0, active: 0, recover: 260 } };
  me.vx = 0;
  foe.act = null;
  foe.vx = 0;
  s.edge = null;
  s.cue = null;
  s.buf = [];
  foe.cd.edge = m.cd;
  gainQi(me, 20);
  say(s, 'ying');
  bump(s, 'ying');
  hitstop(s, 120);
  fx(s, 'cut', (at + me.x) / 2, 120);
  // She lets the scabbard go and turns her left palm up: the palm comes at once (the book's order).
  startPalm(s, 'ying');
}

/* Nothing in the tell: the inch comes. */
function edgeFail(s, key = 'edgeFail') {
  const m = s.R.foe.moves.edge;
  hurtMe(s, m.dmg, 0, 620);
  say(s, key);
  s.edge = null;
  s.cue = null;
  s.foe.act = null;
  s.foe.cd.edge = m.cd;
  s.foe.x += side(s) * 70; // she steps back off him: 「再来。」
  s.foe.think = s.t + 700;
  bump(s, 'heavy');
}

/* ── Blows on him ── */
function hurtMe(s, dmg, push, stun, { lethal = true, down = 0 } = {}) {
  const me = s.me;
  // a blow into his wind-up: a counter (KOF's) — heavier, and he reels longer
  const counter = me.act && STRIKES.has(me.act.k) && phaseOf(me.act, s.t) === 'startup';
  if (counter) { dmg = Math.round(dmg * 1.2); stun += 120; fx(s, 'counter', me.x, 210, { who: 'me' }); bump(s, 'counter'); }
  me.hp = Math.max(lethal ? 0 : 1, me.hp - dmg);
  me.act = null;
  me.running = false;
  s.grab = null;
  me.stun = s.t + stun;
  if (down) { me.down = s.t + down; me.stun = me.down + 200; bump(s, 'knock'); }
  me.vx = -side(s) * push * 4;
  gainQi(me, 6);
  gainQi(s.foe, 4 * (s.R.foe.ai.qiGain ?? 1));
  s.combo = { n: 0, at: s.t, who: 'me' };
  s.foe.streak = 0;
  hitstop(s, down ? 110 : 70);
  fx(s, 'ink', me.x + side(s) * 18, me.y + (me.crouch ? 70 : 110));
  bump(s, 'hurt');
}
/* A blow he stands off: a chip of it, a step back, a moment's stiff arms (a wall of blocks wears down too). A low one
   (her sweep) is stood off only crouching, a high one (her jump-in) only standing. Each fills his guard's meter (`gp`);
   full, the guard breaks (破防) and he stands open. Answers whether he stood it off. */
function guarded(s, chip, push, { low = false, high = false, gp = 12 } = {}) {
  const me = s.me, G = s.R.me.guard;
  if (!me.guard) return false;
  if ((low && !me.crouch) || (high && me.crouch)) return false;
  me.hp = Math.max(0, me.hp - chip);
  me.stun = s.t + 140;
  me.gstun = me.stun; // a guard's stagger: a guard cancel may cut it (meStep)
  me.vx = -side(s) * push * 3;
  gainQi(me, 3);
  hitstop(s, 50);
  fx(s, 'spark', me.x + side(s) * 20, me.crouch ? 70 : 116);
  bump(s, 'block');
  me.gp = (me.gp ?? 0) + gp; me.gpAt = s.t;
  s.foe.vexed = (s.foe.vexed ?? 0) + 1; // stood off: her temper (v9 `ai.tilt`)
  if (G && me.gp >= G.full) { // 破防
    me.gp = 0; me.guard = false; me.gstun = 0;
    me.stun = s.t + G.broken; me.broken = me.stun;
    s.foe.think = Math.min(s.foe.think, s.t + (s.R.foe.ai.react ?? 250)); // she sees him open
    fx(s, 'crush', me.x, 230, { who: 'me' });
    bump(s, 'crush');
    hitstop(s, 120);
  }
  return true;
}

/* What a blow of his does to her: her 稳, her stagger, how far she slides (looser, further; on the slick, further still). */
function hurtFoe(s, m, o = {}) {
  const was = s.foe.bal;
  hurtFoeBy(s, m, o);
  const lost = Math.round(was - s.foe.bal);
  if (o.num && lost > 0) fx(s, 'num', s.foe.x, 200, { n: lost, who: 'foe' });
}
function hurtFoeBy(s, m, { heavy = false, pow = 1, el = null } = {}) {
  const foe = s.foe, R = s.R, sd = side(s);
  if (foeSafe(s)) return; // down, rising, rolling: it passes over her
  const glow = s.palm?.phase === 'glow';
  const loose = s.palm && (s.palm.phase === 'hold' || s.palm.phase === 'after');
  if (heavy && m.hook && loose) return hook(s);
  // KOF's walk back is a guard: stepping away from him, free, she stands a blow off (`ai.backGuard` of the time)
  const backing = !foe.act && !foe.air && foe.stun <= s.t && foe.vx * sd > 10 && roll(s) < (R.foe.ai.backGuard ?? 0.7);
  // her guard's height: a low blow beats it standing, a jump-in crouching (the walk back stands)
  const stance = foe.act?.k === 'block' ? (foe.act.low ? 'low' : 'high') : backing ? 'high' : null;
  const stands = stance && !(stance === 'high' && m.low) && !(stance === 'low' && m.high);
  if (stands && !loose) {
    foe.bal = Math.max(0, foe.bal - m.dmg * (m.kind ? 0.3 : 0.15)); // a special stood off still chips (KOF's)
    pushBack(s, sd * m.push * 2.2);
    if (foe.act?.k === 'block') { const end = s.t + (m.bstun ?? 160); if (foe.act.at + foe.act.m.recover < end) foe.act = { ...foe.act, m: { ...foe.act.m, recover: end - foe.act.at } }; } // her guard held stiff
    foe.streak = 0;
    // KOF's frame disadvantage: a heavy stood off leaves him open a beat (`blocked`), a light is safe; she lets the guard
    // go and answers (decide: the riposte)
    if (m.blocked && s.me.act?.m === m) {
      s.me.act.m = { ...m, recover: m.recover + m.blocked };
      foe.act = null; foe.riposte = s.t; foe.think = Math.min(foe.think, s.t + (R.foe.ai.react ?? 250));
    }
    gainQi(s.me, 2);
    hitstop(s, 50);
    fx(s, 'spark', foe.x - sd * 22, stance === 'low' ? 60 : 110);
    bump(s, 'block');
    // her guard's meter: heavies and specials fill it, the lights hardly (a masher never breaks it); full, 破防
    const G = R.me.guard;
    foe.gp = (foe.gp ?? 0) + (m.gp ?? (m.dmg >= 6 ? 14 : 3)) / ((R.foe.ai.guard ?? 1) * (1 - 0.5 * tempo(s))); foe.gpAt = s.t; // her temper (v9): easier to break
    if (G && foe.gp >= G.full) {
      foe.gp = 0; foe.act = null; foe.riposte = 0;
      foe.stun = s.t + G.broken;
      fx(s, 'crush', foe.x, 230, { who: 'foe' });
      bump(s, 'crush');
      hitstop(s, 120);
    }
    return;
  }
  // a chain: blows into a foe still reeling
  const chained = foe.stun > s.t && s.combo.who === 'me' && s.combo.n > 0;
  // `ai.burst`: a foe pinned by that many blows in a chain breaks out (气 burst) and throws him back (a level's knob;
  // none by default — the frame table keeps a chain short, never a cap)
  if (chained && s.combo.n >= (R.foe.ai.burst ?? Infinity)) { burst(s); return; }
  s.combo = { n: chained ? s.combo.n + 1 : 1, at: s.t, who: 'me' };
  s.best = Math.max(s.best, s.combo.n);
  if (s.combo.n >= 2) bump(s, 'combo');
  const scale = Math.pow(0.85, s.combo.n - 1);
  // a blow into her wind-up: a counter (反击) — heavier, and she reels longer
  // (only in the last beat of her wind-up: her long tells would make nearly every blow a counter)
  // (筑基's eyes, 古九: her wind-up seen from further back — `yan.counter` of it)
  // 入隙 (古七): her whole strength sent into one move, the rest of her thin — the blow lands × `ruxi.by` (in place of the counter)
  const xi = gapOpen(s);
  const counter = !xi && foe.act && !['block', 'edge', 'palm', 'roll', 'jump', 'land'].includes(foe.act.k) && phaseOf(foe.act, s.t) === 'startup' && foe.act.m.startup - (s.t - foe.act.at) <= (R.arts.yan ? R.me.yan.counter : 160);
  // 相克 (wuxing.js): a spell of his into her root (`foe.root`, a level's: 祁长松 土行)
  pow *= (counter ? 1.2 : 1) * (xi ? R.me.ruxi.by : 1) * clash(el, R.foe.root);
  if (!xi && !gapOpen(s)) pow *= R.foe.ward ?? 1; // 筑基's 护体 (v9): through the 隙 alone, whole
  if (counter) { fx(s, 'counter', foe.x, 210, { who: 'foe' }); bump(s, 'counter'); }
  if (xi) { fx(s, 'ruxi', foe.x, 230, { who: 'foe' }); bump(s, 'counter'); s.ruxi = (s.ruxi ?? 0) + 1; }
  foe.bal = Math.max(0, foe.bal - m.dmg * scale * (glow ? 0.5 : 1) * pow);
  gainQi(s.me, m.qi ?? 5);
  gainQi(foe, 3 * (R.foe.ai.qiGain ?? 1));
  hitstop(s, heavy ? HITSTOP.heavy : HITSTOP.light);
  fx(s, 'ink', foe.x - sd * 16, 112, { big: heavy });
  bump(s, heavy ? 'heavy' : 'hit');
  if (glow || (loose && !heavy)) return; // she stands through it: the palm goes on
  // 冰锥 「只是细」: it stings, it never breaks a move she is in (her guard aside) — 接镜's beams went unthrown under a 法 masher
  if (m.thin && foe.act && foe.act.k !== 'block') return;
  // a move she holds through blows (`steady`: 马小宝's mirror lifted, 「捧着镜子一步一步逼上来」) — it stings her, it comes all the same
  if (foe.act && R.foe.moves[foe.act.k]?.steady) return;
  if (s.palm) s.palm = null;
  if (s.edge) { s.edge = null; s.cue = null; }
  foe.act = null;
  foe.run = 0;
  foe.stun = s.t + m.stun + (counter ? 160 : 0);
  foe.hitAt = s.t;
  const looser = 1 + (R.foe.bal - foe.bal) / (R.foe.bal * 0.6);
  pushBack(s, sd * m.push * 4 * looser * (onOil(s, foe.x) ? 1.6 : 1));
  foe.streak = (foe.streak ?? 0) + 1; foe.lowHit = Boolean(m.low); // blows taken without an answer: she reads them (decide)
  // down: a sweep (`knock`) on the boards; any blow in the air brings her down where she lands
  if (foe.air) { foe.fell = true; foe.stun = s.t + 3000; }
  else if (m.knock || (counter && heavy)) knockFoe(s, m.knock ?? COUNTER_KNOCK); // a heavy into her wind-up puts her down too
  if (m.lift) foe.lift = s.t;
}

/* Her down on the boards `ms`, then up (foeStep: her wake-up, untouchable a beat). */
function knockFoe(s, ms) {
  const foe = s.foe;
  foe.down = s.t + ms; foe.stun = foe.down; foe.act = null; foe.run = 0;
  bump(s, 'knock');
  fx(s, 'dust', foe.x, 0);
}
/* His throw lands: no guard stops it; a sharp foe may break it (`ai.tech`: both thrown apart). */
function throwFoe(s) {
  const foe = s.foe, R = s.R, m = R.me.throw, sd = side(s);
  if (!throwable(foe, s.t) || foeSafe(s) || dist(s) > m.reach + 10 || s.palm || s.edge) { bump(s, 'whiff'); return false; }
  if (roll(s) < (R.foe.ai.tech ?? 0)) {
    foe.act = null; foe.vx = sd * 520; s.me.vx = -sd * 520;
    fx(s, 'tech', (foe.x + s.me.x) / 2, 150); bump(s, 'tech'); tally(s, 'tech');
    return false;
  }
  s.combo = { n: 0, at: s.t, who: 'me' };
  foe.bal = Math.max(0, foe.bal - m.dmg);
  gainQi(s.me, m.qi ?? 6);
  gainQi(foe, 3 * (R.foe.ai.qiGain ?? 1));
  hitstop(s, 120);
  fx(s, 'ink', foe.x - sd * 10, 80, { big: true });
  fx(s, 'num', foe.x, 200, { n: Math.round(m.dmg), who: 'foe' });
  bump(s, 'throw');
  foe.vx = sd * m.push;
  foe.hitAt = s.t;
  knockFoe(s, m.knock);
  return true;
}

/* Her burst out of a chain: her stagger gone, him thrown back a step and stiff a moment. */
function burst(s) {
  const me = s.me, foe = s.foe, sd = side(s);
  foe.stun = s.t; foe.act = null; foe.think = s.t + 200; foe.burstAt = s.t; // draw.js shows her 震 from here
  s.combo = { n: 0, at: s.t, who: 'me' };
  me.act = null; me.stun = s.t + 420; me.vx = -sd * 900;
  hitstop(s, 90);
  fx(s, 'spark', foe.x - sd * 30, 110);
  if (s.level?.lines?.burst) say(s, 'burst');
  bump(s, 'block');
}

/* 勾: his foot at the rear foot she sits back on. Over the slick, she skids off the edge; elsewhere she staggers. */
function hook(s) {
  const foe = s.foe, sd = side(s);
  s.palm = null;
  s.cue = null;
  foe.act = null;
  s.hooked = true;
  bump(s, 'hook');
  hitstop(s, 140);
  fx(s, 'ink', foe.x - sd * 10, 30, { big: true });
  if (oilBehind(s)) { out(s); return; }
  foe.bal = Math.max(0, foe.bal - 45);
  foe.stun = s.t + 900;
  foe.vx = sd * 900;
  say(s, 'hookHold'); // an eighth layer keeps her feet on dry stone
}
function out(s) {
  const foe = s.foe, sd = side(s);
  foe.vx = sd * 640;
  s.end = { kind: 'out', at: s.t, from: foe.x, dir: sd, won: true };
  say(s, s.palmLanded ? 'outClumsy' : 'out');
  bump(s, 'slip');
}

/* ── Her moves ── */
function startFoe(s, k, quick = 1) {
  const foe = s.foe, m = s.R.foe.moves[k];
  foe.act = { k, at: s.t, m: { startup: Math.round((m.startup ?? 0) * quick), active: m.active ?? 0, recover: m.recover ?? m.hold ?? 0 }, hit: false, shot: 0 };
  foe.vx = 0;
  foe.run = 0;
  if (k !== 'block' && k !== 'sui') { foe.moves += 1; bump(s, 'swing'); foe.streak = 0; }
  if (['sweep', 'aa', 'throw', 'fu', 'lei', 'wall'].includes(k)) tally(s, k);
  if (k === 'sui') { foe.act.m = { startup: 0, active: m.window, recover: 60 }; fx(s, 'suifeng', foe.x, 220, { who: 'foe', tell: true }); }
  if (m.sp) { // one of her kit's (kits.js): its name over her as it starts
    tally(s, `sp:${k}`);
    if (!(k === 'ice' && foe.volley > 0)) fx(s, 'special', foe.x, 218, { who: 'foe', name: m.name });
    if (m.when) { foe.act.sp = m.sp; foe.cd[k] = m.cd; bump(s, 'tell'); }
  }
  if (k !== 'jianqi' && s.level?.lines?.[`foe_${k}`]) say(s, `foe_${k}`); // a level's tell for a move (马小宝's blotches flush before the beam)
  if (k === 'thrust') bump(s, 'tell');
  if (k === 'ice') { // her volley (`ai.volley`, v9 — 秦雁 on the 崖顶: 「冰锥三根连发」): the rest follow `volleyGap` apart, then the cooldown
    bump(s, 'tell');
    const left = foe.volley > 0 ? foe.volley - 1 : (s.R.foe.ai.volley ?? 1) - 1;
    foe.volley = left; foe.cd.ice = left > 0 ? 0 : m.cd;
    if (left > 0) foe.think = Math.min(foe.think, s.t + m.startup + (m.recover ?? 0) + (s.R.foe.ai.volleyGap ?? 60));
  }
  if (k === 'feijian') { bump(s, 'tell'); foe.cd.feijian = m.cd; }
  if (k === 'fu' || k === 'lei' || k === 'wall') { bump(s, 'tell'); foe.cd[k] = m.cd; }
  if (k === 'jianqi') { foe.qi -= QI; s.cutin = { who: 'foe', name: m.name, at: s.t }; hitstop(s, m.cut); bump(s, 'cutin'); say(s, 'jianqi'); }
}

/* Her jump in (KOF's): up and across at him, never over him — she lands short of him; the blow (`air`) as she comes down. */
function startJump(s) {
  const foe = s.foe, M = s.R.foe.moves.air, up = (2 * M.vy) / GRAVITY;
  foe.act = { k: 'jump', at: s.t, m: { startup: 1e9, active: 0, recover: 0 }, hit: false };
  foe.air = true; foe.vy = M.vy; foe.run = 0;
  foe.vx = -side(s) * Math.min(M.vx, Math.max(0, dist(s) - GAP - 24) / up);
  bump(s, 'jump');
  tally(s, 'jump');
}
/* Her roll (A+B's): through him (or out of the corner), untouchable its first part. */
function startRoll(s, dir) {
  const foe = s.foe, m = s.R.foe.moves.roll;
  foe.act = { k: 'roll', at: s.t, m: { startup: 0, active: m.ms, recover: 90 }, hit: true, dir };
  foe.vx = dir * m.speed; foe.run = 0;
  bump(s, 'roll');
  fx(s, 'dust', foe.x, 0, { small: true });
  tally(s, 'roll');
}
/* Her run in: fast at him, a strike or a throw when she is there (decide). */
function startRun(s) {
  const foe = s.foe, m = s.R.foe.moves.run;
  foe.run = s.t + m.ms; foe.vx = -side(s) * m.speed; foe.think = s.t + 60;
  bump(s, 'dash');
  tally(s, 'run');
}
/* What she throws from where she stands, in close: her throw on a guard, her sweep or her poke (her mix of high and low). */
function closeIn(s) {
  const foe = s.foe, me = s.me, ai = s.R.foe.ai, M = s.R.foe.moves, d = dist(s);
  if (M.throw && d <= M.throw.reach + 6 && throwable(me, s.t) && (me.guard || !me.act) && roll(s) < (me.guard ? Math.max(ai.throw, 0.7) : ai.throw)) { startFoe(s, 'throw'); return true; }
  if (M.sweep && d <= M.sweep.reach && roll(s) < ai.sweep) { startFoe(s, 'sweep'); return true; }
  if (d <= M.poke.reach + 6) { startFoe(s, 'poke'); return true; }
  return false;
}

function startPalm(s, from) {
  const m = s.R.foe.moves.palm;
  s.palm = { phase: 'glow', at: s.t, from, landed: false };
  s.foe.act = { k: 'palm', at: s.t, m: { startup: m.glow + m.hold, active: m.strike, recover: m.after } };
  s.foe.cd.palm = m.cd;
  s.foe.moves += 1;
  say(s, 'palmGlow');
  bump(s, 'glow');
}

function startEdge(s) {
  const foe = s.foe;
  s.edge = { phase: 'guard', at: s.t, guard: pickGuard(s), early: 0, side: cornered(s) };
  foe.act = { k: 'edge', at: s.t, m: { startup: 1e9, active: 0, recover: 0 } };
  foe.vx = 0;
  foe.moves += 1;
  say(s, 'edgeGuard');
}

/* The edge is hers to start: his back to the stage's edge, `after` moves in, off its cooldown, a foe who has it. */
const edgeDue = (s) => s.R.foe.ai.edge !== false && Boolean(cornered(s)) && s.foe.moves >= s.R.foe.moves.edge.after && s.foe.cd.edge <= 0;

/* Her temper (`ai.tilt`, v9 — 腊八's 「对面那人自己急了」): 0 … 1, the bout's length and the blows of hers he has stood off
   (`foe.vexed`) by her knob; her mind with it laid on — quicker, guarding less, erring more. */
const tempo = (s) => { const k = s.R.foe.ai.tilt ?? 0; return k > 0 ? Math.min(1, k * ((s.t - (s.t0 ?? 0)) / 40000 + (s.foe.vexed ?? 0) * 0.08)) : 0; };
function tilted(s) {
  const ai = s.R.foe.ai, k = tempo(s);
  if (!k) return ai;
  return { ...ai, think: ai.think * (1 - 0.4 * k), block: ai.block * (1 - 0.7 * k), err: (ai.err ?? 0) + 0.35 * k, guardUp: (ai.guardUp ?? 0.5) * (1 - 0.6 * k) };
}
/* Her count (`ai.beat`, 腊八's 「靠数」): poke, poke, thrust — over and over, on the beat. */
const BEAT = ['poke', 'poke', 'thrust'];
/* Her mind: every `think` ms while her hands are free, one choice — readable on purpose. */
function decide(s) {
  const foe = s.foe, me = s.me, R = s.R, M = R.foe.moves, d = dist(s), t = s.t;
  const ai = tilted(s); // her mind now (her temper laid on: `ai.tilt`)
  foe.think = t + (ai.beat > 0 ? ai.beat : ai.think * (0.8 + roll(s) * 0.5)); // her count (`ai.beat`): exactly, no sway
  // 不踩人: she waits him up — but a guard broken open (破防) is hers to strike
  if (me.broken > t && !me.down) {
    if (d <= M.poke.reach) { startFoe(s, 'poke', ai.quick ?? 0.5); return; }
    if (M.run) { startRun(s); return; }
  }
  // Her 入隙 (v9): a 隙 on him (meGap) within her blade — in at once, × FOE.ruxi.by (foeStrikes)
  if (ai.ruxi > 0 && meGap(s) && !me.down && roll(s) < ai.ruxi) {
    const ext = limbOut(s);
    const k = d <= M.poke.reach + ext ? 'poke' : d <= M.thrust.reach + (M.thrust.lunge ?? 0) + ext ? 'thrust' : null;
    if (k) { startFoe(s, k, ai.quick ?? 0.5); foe.act.xi = true; return; }
  }
  if ((me.stun > t + 200 && !(me.broken > t)) || me.down > t) { foe.vx = 0; foe.run = 0; return; }
  // Cornered and the edge long due (EDGE_LATE of her moves past `after`): nothing else first — she comes to his throat.
  if (edgeDue(s) && foe.moves >= M.edge.after + EDGE_LATE) {
    if (d < M.poke.reach + 20) { startEdge(s); return; }
    foe.run = 0; foe.vx = -side(s) * R.foe.speed; foe.think = t + 60; return;
  }
  // Running in: on, until she is there — then her strike, her sweep or her throw.
  if (foe.run > t) {
    const toThrow = M.throw && me.guard && d > M.throw.reach && d > GAP + 8; // at a guard held: all the way in, for her hands
    if (!toThrow && d <= M.poke.reach && closeIn(s)) return;
    foe.vx = -side(s) * M.run.speed; foe.think = t + 60;
    return;
  }
  // His jump at her: she meets it (`ai.aa`, her rising cut), or stands it off below.
  if (me.air && !me.aaSeen) { // one look a jump
    me.aaSeen = true;
    if (me.vx * side(s) >= 0 && useSpecial(s, 'air', 0.4)) return;
    if (M.aa && d < M.aa.reach + 90 && me.vx * side(s) >= 0 && roll(s) < ai.aa) { startFoe(s, 'aa', 0.8); return; }
  }
  // 2026-11-05 (Hanli: 「战斗对手有点傻, 能提高一下战斗对手的策略吗」): blows taken without an answer (`foe.streak`)
  // and one button pressed and pressed (`spam`) are read. Cornered under them, she gets out — a roll through him or her
  // 震 (a burst that throws him off, on its cooldown) — `ai.escape` of the time; else she guards on her first free
  // beat (`ai.guardUp`, at the height of what hits her), or steps out of the button's reach.
  const recent = me.recent ?? [], spamK = recent.length >= 4 && recent.slice(-4).every((k) => k === recent[recent.length - 1]) ? recent[recent.length - 1] : null;
  // His blow gone by her (a whiff), his arm or leg still out — or one she just stood off: she punishes it (`ai.punish`), on
  // her own reaction (foeStep), quicker than her usual wind-up (`ai.quick`: she saw it coming).
  const whiffed = me.act?.whiff && !me.act.landed && !me.act.punished && phaseOf(me.act, t) === 'recover';
  const stood = foe.riposte && t - foe.riposte < 500;
  if (whiffed || stood) {
    if (whiffed) me.act.punished = true;
    foe.riposte = 0;
    if (roll(s) < (spamK ? Math.max(ai.punish ?? 0.5, ai.spamPunish ?? 0.6) : ai.punish ?? 0.5)) { // one button pressed and pressed: she waits for it
      const ext = limbOut(s);
      if (useSpecial(s, 'punish', ai.quick ?? 0.5)) return;
      if (d <= M.poke.reach + ext) { startFoe(s, 'poke', ai.quick ?? 0.5); return; }
      if (d <= M.thrust.reach + M.thrust.lunge + ext) { startFoe(s, 'thrust', ai.quick ?? 0.5); return; }
    }
  }
  foe.spam = Boolean(spamK); // a masher read: her blows on him land plus (foeStrikes), his next press already known
  const pressed2 = (foe.streak ?? 0) >= 2 || (spamK && (me.act || me.stun > t - 60));
  const backTo0 = side(s) > 0 ? R.stage.right - foe.x : foe.x - R.stage.left;
  if (pressed2 && backTo0 < 90 && d < 200 && !s.edge && roll(s) < (ai.escape ?? 0.15)) {
    foe.streak = 0;
    if ((foe.cd.zhen ?? 0) <= 0 && roll(s) < (ai.zhen ?? 0)) { foe.cd.zhen = ai.zhenCd ?? 7000; tally(s, 'zhen'); burst(s); if (s.level?.lines?.zhen) say(s, 'zhen'); return; }
    if (M.roll) { startRoll(s, -side(s)); return; }
  }
  // what comes: the blow under way, or (one button pressed and pressed) the one his hands will throw the moment free
  const comes = me.act && (NORMALS.has(me.act.k) || me.act.k === 'air') ? me.act : spamK && !me.act && R.me[spamK.replace(/^c/, '')] ? { k: spamK, m: R.me[spamK.replace(/^c/, '')] } : null;
  // a slow one (a heavy's long wind-up) pressed and pressed is seen coming every time: her guard far more often
  const slowSpam = spamK && (comes?.m.startup ?? 0) >= 150;
  if (pressed2 && comes && d < (comes.m.reach ?? 0) + (comes.m.lunge ?? 0) + 30 && roll(s) < (slowSpam ? Math.max(ai.guardUp ?? 0.5, ai.slowRead ?? 0.85) : ai.guardUp ?? 0.5)) {
    if (spamK && roll(s) < (ai.stepOut ?? 0.1) && backTo0 > 90) { foe.vx = side(s) * R.foe.back * 1.4; foe.think = t + 300; return; } // out of its reach: let it whiff
    startFoe(s, 'block');
    foe.act.low = comes.k !== 'air' && (Boolean(comes.m.low) || comes.k.startsWith('c') || (foe.lowHit && roll(s) < 0.8));
    return;
  }
  // His blow coming, within its own reach (a 上步 heavy's step counted): she may stand it off — low against a low one
  // as often as she reads it (`ai.lowRead`). A hand that swings and swings (three blows in 1.5 s) is read: she guards it
  // far more often (`ai.read`).
  const pressing = (me.swings ?? []).filter((x) => t - x < 1500).length >= 3;
  // her 随风 (v9): a step in to lead it aside — only a blow that is no low (a low under her step is the answer)
  if (ai.suifeng > 0 && me.act && (NORMALS.has(me.act.k) || me.act.k === 'air') && !me.act.m.low && !me.act.whiff && phaseOf(me.act, t) === 'startup' && d < (me.act.m.reach ?? 0) + (me.act.m.lunge ?? 0) + 20 && roll(s) < ai.suifeng) { startFoe(s, 'sui'); return; }
  if (me.act && (NORMALS.has(me.act.k) || me.act.k === 'air') && !me.act.whiff && d < (me.act.m.reach ?? 0) + (me.act.m.lunge ?? 0) + 20 && roll(s) < (pressing ? Math.max(ai.block, ai.read ?? 0.75) : ai.block)) {
    startFoe(s, 'block');
    const lr = ai.lowRead ?? 0.6;
    foe.act.low = me.act.k !== 'air' && (me.act.m.low ? roll(s) < lr : me.crouch && roll(s) < lr * 0.4);
    return;
  }
  // Hit a moment ago: she gives ground (`ai.backHit`), then comes again.
  if (foe.hitAt && t - foe.hitAt < 900) {
    foe.hitAt = 0;
    if (roll(s) < (ai.backHit ?? 0.45)) { foe.vx = side(s) * R.foe.back; foe.think = t + 340; return; }
  }
  // A poke of hers just landed and she runs on (`ai.chain`): the thrust after it, at once.
  if (foe.chain && t - foe.chain < 600 && d <= M.thrust.reach) { foe.chain = 0; startFoe(s, 'thrust'); return; }
  foe.chain = 0;
  if (edgeDue(s)) {
    if (d < M.poke.reach + 20) { startEdge(s); return; }
    if (d < 330) { foe.vx = -side(s) * R.foe.speed; foe.think = t + ai.think * 0.4; return; } // in to a blade's length
  }
  if (ai.palmOn !== false && d < M.palm.reach + 16 && foe.bal <= M.palm.under && foe.cd.palm <= 0 && roll(s) < ai.palm) { startPalm(s, 'close'); return; }
  if (foe.qi >= QI && d < M.jianqi.reach - 20 && roll(s) < ai.qi) { startFoe(s, 'jianqi'); return; }
  if (ai.feijian > 0 && M.feijian && foe.cd.feijian <= 0 && d > 180 && roll(s) < ai.feijian) { startFoe(s, 'feijian'); return; }
  // her 雷符, her 符, her 土墙 (v9): each its knob and its cooldown
  if (ai.lei > 0 && M.lei && foe.cd.lei <= 0 && d > 150 && roll(s) < ai.lei) { startFoe(s, 'lei'); return; }
  if (ai.fu > 0 && M.fu && foe.cd.fu <= 0 && d > 120 && d < 380 && roll(s) < ai.fu) { startFoe(s, 'fu'); return; }
  if (ai.wall > 0 && M.wall && foe.cd.wall <= 0 && !foeWallUp(s) && d < 280 && roll(s) < ai.wall) { startFoe(s, 'wall'); return; }
  // her 火遁 (潭, the ground): from past `from`, a red streak to his side
  if (ai.dun > 0 && M.dun && (foe.cd.dun ?? 0) <= 0 && d > M.dun.from && roll(s) < ai.dun) { startDun(s); return; }
  if (!me.act && useSpecial(s, 'free')) return; // never a long wind-up into a blow of his already out
  // His fire coming at her: thrown back (a `turn` of hers), through it in a roll (`ai.roll`), or over it (`ai.jump`).
  const fire = s.shots.find((x) => x.who === 'me' && x.kind !== 'feijian' && Math.sign(x.vx) === side(s) && Math.abs(x.x - foe.x) < 240);
  if (fire && !fire.seen) {
    fire.seen = true;
    if (useSpecial(s, 'fire')) return;
    if (M.roll && roll(s) < ai.roll * 2.5) { startRoll(s, -side(s)); return; }
    if (M.air && roll(s) < ai.jump * 2) { startJump(s); return; }
  }
  // Her back at the boards' end and him on her: out of the corner in a roll through him (`ai.roll`).
  const backTo = side(s) > 0 ? R.stage.right - foe.x : foe.x - R.stage.left;
  if (M.roll && backTo < 90 && d < 200 && !s.edge && roll(s) < ai.roll) { startRoll(s, -side(s)); return; }
  // In close, him guarding or standing: her throw (no guard stops it); a guard held and held, she runs in to it.
  if (M.throw && d <= M.throw.reach + 6 && throwable(me, t) && (me.guard || !me.act) && roll(s) < ai.throw) { startFoe(s, 'throw'); return; }
  // a guard held and held (a turtle, KOF's AI reads it): she runs in to throw it
  const holding = me.guard && t - (me.guardAt ?? t) > 700;
  if (M.throw && M.run && holding && !s.shots.some((x) => x.who === 'foe') && d < 330 && roll(s) < ai.throw) { startRun(s); return; }
  if (foe.volley > 0 && foe.cd.ice <= 0) { startFoe(s, 'ice'); return; } // her volley's next (v9)
  if (ai.iceAt != null && d > ai.iceAt && foe.cd.ice <= 0 && roll(s) < ai.ice) { startFoe(s, 'ice'); return; } // a level's own range for her shot (马小宝 at the edge)
  // `ai.hold` (北风's 火行师兄: 「火弹一颗接一颗打过来」): she keeps her ground and shoots — never a step in to him; only in her reach, her blade
  if (ai.hold && d > M.poke.reach + 6) { foe.vx = 0; foe.think = t + ai.think; return; }
  if (d > 330) {
    if (foe.cd.ice <= 0 && roll(s) < ai.ice) { startFoe(s, 'ice'); return; }
    if (M.run && roll(s) < ai.run * 0.5) { startRun(s); return; }
    foe.vx = -side(s) * R.foe.speed;
    return;
  }
  // Footsies (2026-11-01, Hanli: 「机器人也有点傻, 一直往前跑」): she keeps her own range (`ai.range`, by default where
  // her poke just lands), coming on in steps with a pause between (`ai.pace`), and in it she waits, sways in and out,
  // and strikes; a mistake (`ai.err`) is a strike from where she stands, in range or not.
  // by default just past his longest blow (the 上步 heavy, its step counted), as KOF's footsies stand
  const range = ai.range ?? Math.max(M.poke.reach - 10, R.me.heavy.reach + (R.me.heavy.lunge ?? 0) + 10), band = ai.band ?? 24;
  if (roll(s) < (ai.err ?? 0)) { startFoe(s, roll(s) < 0.5 ? 'poke' : 'thrust'); return; }
  // her count (v9): in her blade's reach, the next of poke · poke · thrust on the beat
  if (ai.beat > 0 && d <= M.thrust.reach + (M.thrust.lunge ?? 0)) {
    const k = BEAT[(foe.beatN ?? 0) % BEAT.length];
    if (k === 'thrust' || d <= M.poke.reach + 6) { foe.beatN = (foe.beatN ?? 0) + 1; startFoe(s, k); return; }
  }
  if (d > range + band) {
    if (M.air && d < 420 && roll(s) < ai.jump) { startJump(s); return; } // KOF's jump in, from past his reach
    if (M.run && roll(s) < ai.run * 0.6) { startRun(s); return; }
    if (roll(s) < (ai.pace ?? 0.3)) { foe.vx = 0; foe.think = t + ai.think * 0.7; return; }
    foe.vx = -side(s) * R.foe.speed;
    foe.think = t + ai.think * 0.6;
    return;
  }
  if (d < Math.min(120, range - band)) {
    const r = roll(s);
    if (r < ai.back) { foe.vx = side(s) * R.foe.back; foe.think = t + 380; return; } // back to her length of blade
    if (r < ai.closePoke && closeIn(s)) return;
    startFoe(s, r < ai.closePoke ? 'poke' : 'thrust');
    return;
  }
  const r = roll(s), driving = foe.bal <= ai.drive;
  if (M.air && roll(s) < ai.jump * 0.5) { startJump(s); return; }
  if (r < (driving ? ai.driveThrust : ai.thrust) && d <= M.thrust.reach + (M.thrust.lunge ?? 0)) startFoe(s, 'thrust');
  else if (r < ai.poke) {
    if (M.sweep && d <= M.sweep.reach && roll(s) < ai.sweep) startFoe(s, 'sweep'); // low, under his guard
    else if (d <= M.poke.reach + 6) startFoe(s, 'poke');
    else if (d <= M.thrust.reach + (M.thrust.lunge ?? 0) && roll(s) < 0.5) startFoe(s, 'thrust'); // her long one, from where she stands
    else { foe.vx = -side(s) * R.foe.speed; foe.think = t + ai.think * 0.5; } // a step in to her poke's length
  } else { // sway: a half step out or in about her range, then look again
    const out = d < range ? roll(s) < 0.7 : roll(s) < 0.3;
    foe.vx = (out ? side(s) : -side(s)) * R.foe.speed * 0.5;
    foe.think = t + ai.think * 0.8;
  }
}

/* A blow of hers that has reached him: led aside (随风), stood off, or taken — then true. The one way her blade, and each of her
   specials that strikes, lands. */
function landBlow(s, a, m, down) {
  const foe = s.foe, me = s.me, R = s.R;
  if (!m.pierce && parrying(s)) { parry(s, true); return false; } // 随风 (`pierce`: 老井's finger, her 火遁 — none led aside)
  const soft = (foe.moves <= R.foe.ai.soft ? R.foe.ai.softBy : 1) * (a.xi ? R.foe.ruxi?.by ?? 1 : 1); // 头十招，她只使了五分力; her 入隙 (v9) × by
  if (!m.pierce && guarded(s, Math.round(m.dmg * soft * (R.foe.ai.chip ?? 0.25)), m.push, { low: Boolean(m.low), gp: m.gp ?? 8 + m.dmg * 2 })) return false; // a blow stood off: its chip (`ai.chip`); `pierce`: no guard stops it
  if (a.xi) { fx(s, 'ruxi', me.x, 230, { who: 'me' }); tally(s, 'ruxi'); }
  hurtMe(s, Math.max(1, Math.round(m.dmg * soft)), m.push, m.stun ?? 400, { down });
  // a sharp foe's blow that lands (`ai.plus`), or any foe's on a masher, leaves her the first free beat (plus on hit):
  // her recovery cut inside his stagger
  const left = a.at + a.m.startup + a.m.active + a.m.recover - s.t, room = (m.stun ?? 400) - (R.foe.ai.plus ?? 0);
  if ((R.foe.ai.plus != null || foe.spam) && left > room) { a.m = { ...a.m, recover: Math.max(0, a.m.recover - (left - room)) }; foe.think = Math.min(foe.think, s.t + Math.max(0, room)); }
  return true;
}

/* ── Her specials (kits.js) ──
   When: at one of her mind's moments (`when`), the first of her kit that is cooled, in its range, and drawn. */
function useSpecial(s, when, quick = 1) {
  const R = s.R.foe, d = dist(s);
  for (const k of R.kit) {
    const m = R.moves[k];
    if (!m.when?.includes(when) || s.foe.cd[k] > 0 || d < m.from || d > m.to) continue;
    const odds = R.ai.sp?.[k] ?? m.odds;
    if (odds > 0 && roll(s) < odds) { startFoe(s, k, quick); return true; }
  }
  return false;
}
/* What: she goes in (`speed`), and lands once, or `hits` times `gap` apart, on whoever is in its reach and not over, under or
   past it. `turn` strikes nobody: a shot of his that meets it goes back (shotsStep). */
function specialStep(s, a) {
  const foe = s.foe, me = s.me, m = s.R.foe.moves[a.k], e = s.t - a.at - a.m.startup, sd = side(s);
  if (e < 0 || e >= a.m.active || a.sp === 'turn') return;
  if (foeWallBetween(s) && !me.air) { a.hit = true; foe.vx = 0; return; } // her own 土墙 between
  if (m.speed) foe.vx = dist(s) > GAP + 8 ? -sd * m.speed : 0;
  const hits = m.hits ?? 1;
  if (hits > 1) { // a beat of it, landed or not
    if (a.shot >= hits || e < a.shot * m.gap) return;
    a.shot += 1; bump(s, 'swing');
  }
  const gone = dist(s) > m.reach + (m.grab ? 0 : limbOut(s)) || me.down > s.t || s.t - (me.wake ?? -1e9) < WAKE_MS || safe(s);
  if (m.grab) { // her hands on him: no guard stops them
    a.hit = true;
    if (gone || me.stun > s.t || me.act?.k === 'backstep' || (!m.air && !throwable(me, s.t))) { bump(s, 'whiff'); return; }
    bump(s, 'throw');
    hurtMe(s, Math.round(m.dmg * (foe.moves <= s.R.foe.ai.soft ? s.R.foe.ai.softBy : 1)), m.push, m.stun, { down: m.down });
    return;
  }
  if (gone || me.y > m.top || (m.duck && me.crouch) || me.stun > s.t + 300) return;
  if (hits === 1) a.hit = true;
  if (landBlow(s, a, m, m.down ?? 0)) tally(s, `hit:${a.k}`);
}

/* What her blade does to him this step (her move's active frames, once a move). */
function foeStrikes(s) {
  const foe = s.foe, me = s.me, a = foe.act, R = s.R;
  if (!a || a.hit) return;
  if (a.sp) { specialStep(s, a); return; }
  const ph = phaseOf(a, s.t);
  if (a.k === 'jump') { // her jump-in: the blow as she comes down, high (stood off standing)
    const m = R.foe.moves.air;
    if (!a.swung && foe.vy < 0 && foe.y <= m.swing) { a.swung = s.t; foe.moves += 1; bump(s, 'swing'); }
    if (!a.swung || dist(s) > m.reach + limbOut(s) || me.y > 120 || me.down > s.t || me.stun > s.t + 300 || safe(s)) return;
    a.hit = true;
    if (parrying(s)) { parry(s, false); return; } // 随风: her jump-in led aside (she is still in the air: no stagger)
    if (guarded(s, Math.round(m.dmg * (R.foe.ai.chip ?? 0.25)), m.push, { high: true, gp: m.gp ?? 18 })) return;
    hurtMe(s, m.dmg, m.push, m.stun);
    return;
  }
  if (a.k === 'throw' && ph === 'active') { // her hands on him: held, he may break it (act: 重拳 or 重腿)
    a.hit = true;
    if (dist(s) > R.foe.moves.throw.reach + 8 || !throwable(me, s.t) || safe(s) || me.act?.k === 'backstep') { bump(s, 'whiff'); return; }
    const early = Math.max(s.last.hpunch ?? -1e9, s.last.heavy ?? -1e9); // pressed a beat before her hands came: broken at once
    me.act = null; me.running = false; me.vx = 0;
    if ((s.clock ?? 0) - early < 160) { tech(s); return; }
    s.grab = { at: s.t, until: s.t + R.foe.moves.throw.escape };
    me.stun = s.grab.until + 60;
    bump(s, 'tell');
    return;
  }
  if (a.k === 'ice') {
    const m = R.foe.moves.ice;
    while (a.shot < m.count && s.t - a.at >= m.startup + a.shot * m.gap) {
      a.shot += 1;
      s.n += 1;
      // `kind`: how it looks (ice · blade: 卢方's 金刃 along the boards · quake: 祁长松's stamp through the ground); `low`
      // ones are jumped, never ducked.
      s.shots.push({ who: 'foe', kind: m.kind ?? 'ice', mv: 'ice', el: m.element !== undefined ? m.element : SHOT_ELEMENT[m.kind ?? 'ice'] ?? null, from: foe.x - side(s) * 30, x: foe.x - side(s) * 30, y: m.at, vx: -side(s) * m.speed, id: s.n, ...(m.low ? { low: true } : {}) });
      bump(s, 'ice');
    }
    if (a.shot >= m.count) a.hit = true;
    return;
  }
  if ((a.k === 'fu' || a.k === 'lei') && s.t - a.at >= a.m.startup) { // her talisman at his feet (v9)
    const m = R.foe.moves[a.k];
    a.hit = true; s.n += 1;
    s.runes.push({ who: 'foe', kind: a.k, x: me.x, at: s.t, arm: s.t + m.arm, id: s.n });
    bump(s, 'rune');
    return;
  }
  if (a.k === 'wall' && s.t - a.at >= a.m.startup) { // her 土墙 (v9): up before him — 「也挤人」
    const m = R.foe.moves.wall, sd = side(s);
    a.hit = true;
    const x = d0(s) > 150 ? foe.x - sd * 90 : me.x + sd * EARTH_BODY;
    s.foeWall = { x, at: s.t, until: s.t + m.ms, faces: m.faces };
    if ((x - me.x) * sd < EARTH_BODY) { me.x = x - sd * EARTH_BODY; me.vx = -sd * 260; }
    fx(s, 'dust', x, 0);
    bump(s, 'wall');
    return;
  }
  if (a.k === 'feijian' && s.t - a.at >= a.m.startup) {
    const m = R.foe.moves.feijian;
    a.hit = true; s.n += 1;
    s.shots.push({ who: 'foe', kind: 'feijian', x: foe.x, y: 150, vx: 0, from: { x: foe.x, y: 150 }, at: s.t, land: s.t + m.fly, id: s.n });
    bump(s, 'feijian');
    return;
  }
  if (a.k === 'jianqi' && R.foe.moves.jianqi.wave && ph === 'active') { // a mirror's 绝: the fire along the boards, as his
    const m = R.foe.moves.jianqi;
    a.hit = true; s.n += 1;
    s.shots.push({ who: 'foe', kind: 'wave', mv: 'jianqi', x: foe.x - side(s) * 50, y: 30, vx: -side(s) * (m.speed ?? 700), id: s.n, low: true, big: true });
    bump(s, 'super');
    return;
  }
  if (['poke', 'thrust', 'jianqi', 'sweep', 'aa', 'dun'].includes(a.k) && ph === 'active') {
    const m = R.foe.moves[a.k];
    if (foeWallBetween(s) && !me.air) { a.hit = true; return; } // her own 土墙 between: her blade stops at it
    if (a.k === 'thrust' && !a.lunged) { a.lunged = true; foe.x -= side(s) * (m.lunge ?? 0); }
    a.hit = true;
    fx(s, 'qi', foe.x, a.k === 'jianqi' || a.k === 'sweep' ? 40 : a.k === 'aa' ? 200 : 120, { to: foe.x - side(s) * m.reach, big: a.k === 'jianqi' });
    // over it: a jump clears her sweep, and the poke and thrust go under him high in his jump; her rising cut meets him there
    const over = a.k === 'sweep' ? me.y > 40 : a.k === 'poke' || a.k === 'thrust' ? me.y > 110 : a.k === 'aa' ? !me.air && me.y < 20 : false; // her rising cut goes over a man on the boards
    if (s.R.stage.jiugong && a.k === 'poke' && safe(s)) { willow(s, a); return; } // 九宫 (the ground): her finger through 禹步
    if (over || dist(s) > m.reach + limbOut(s) || me.stun > s.t + 300 || me.down > s.t || s.t - (me.wake ?? -1e9) < WAKE_MS || safe(s)) return;
    if (!landBlow(s, a, m, a.k === 'aa' ? (me.air ? m.down ?? 0 : 0) : m.down ?? 0)) return;
    if (a.k === 'poke' && R.foe.ai.chain > 0 && roll(s) < R.foe.ai.chain) { foe.chain = s.t; foe.think = s.t; a.m = { ...a.m, recover: Math.min(a.m.recover, 120) }; }
  }
}

/* The palm through its parts; `strike` lands once, at its share, never the last of him. */
function palmStep(s) {
  const p = s.palm;
  if (!p) return;
  const m = s.R.foe.moves.palm, e = s.t - p.at;
  const next = e < m.glow ? 'glow' : e < m.glow + m.hold ? 'hold' : e < m.glow + m.hold + m.strike ? 'strike' : e < m.glow + m.hold + m.strike + m.after ? 'after' : 'done';
  if (next === p.phase) return;
  p.phase = next;
  if (next === 'hold') { say(s, 'palmHold'); s.cue = { k: 'hook', at: s.t }; bump(s, 'hold'); return; }
  if (next === 'strike') {
    const me = s.me;
    if (dist(s) > m.reach + 10 || me.down > s.t) { say(s, 'palmMiss'); return; }
    if (safe(s)) { say(s, 'palmMiss'); return; }
    if (me.guard) { guarded(s, 6, m.push * 1.2, { gp: 14 }); say(s, 'palmBlocked'); return; }
    p.landed = true;
    s.palmLanded += 1;
    hurtMe(s, Math.round(m.dmg * m.share), m.push, 420, { lethal: false }); // three tenths of a palm that would end him
    fx(s, 'glow', me.x + side(s) * 10, 112);
    say(s, 'palmHit');
    bump(s, 'palm');
    return;
  }
  if (next === 'done') { s.palm = null; s.cue = null; }
}

/* The edge's clock: guard, then the tell, then the inch. */
function edgeStep(s) {
  const e = s.edge;
  if (!e) return;
  const m = s.R.foe.moves.edge, since = s.t - e.at;
  if (e.phase === 'guard' && since >= e.guard) { e.phase = 'tell'; e.at = s.t; say(s, 'edgeTell'); s.cue = { k: 'ying', at: s.t }; bump(s, 'tell'); return; }
  if (e.phase === 'tell' && since >= m.tell) edgeFail(s);
}

/* Her throw broken (拆): his hands up in time — both thrown apart, nothing taken. */
function tech(s) {
  const sd = side(s);
  s.grab = null;
  s.me.stun = s.t + 160; s.me.act = null; s.me.vx = -sd * 520;
  s.foe.vx = sd * 520;
  if (s.foe.act?.k === 'throw') s.foe.act = { ...s.foe.act, m: { ...s.foe.act.m, recover: 300 }, hit: true };
  fx(s, 'tech', (s.foe.x + s.me.x) / 2, 150);
  bump(s, 'tech');
  hitstop(s, 60);
}
/* Held out the time to break it: her throw lands, and he is down. */
function grabStep(s) {
  if (!s.grab || s.t < s.grab.until) return;
  const m = s.R.foe.moves.throw;
  s.grab = null;
  s.me.stun = s.t;
  hurtMe(s, m.dmg, m.push, 400, { down: m.down });
  bump(s, 'throw');
  fx(s, 'num', s.me.x, 200, { n: m.dmg, who: 'me' });
}

/* ── His moves ── */
function startMe(s, k) {
  const me = s.me, R = s.R;
  if (NORMALS.has(k) && R.stage.pond && douse(s)) return true; // 潭 (the ground): the hand is water, not a fist
  if (k === 'jump' && me.air && R.arts.qingshen) { // 轻身: one step on the air, a jump (「把灵力往脚底下一垫，人便轻三成」)
    if (me.airStep || s.t - (me.jumpAt ?? -1e9) < HOP_MS || me.act) return false;
    me.airStep = true; me.vy = R.me.qingshen.vy; me.vx = s.in.dir * R.me.speed * R.me.qingshen.glide; me.hopCut = true;
    fx(s, 'dust', me.x, me.y, { small: true });
    bump(s, 'jump');
    return true;
  }
  if (k === 'jump') { if (me.air || s.in.crouch) return false; me.vy = R.me.jump; me.vx = s.in.dir * (me.running ? R.me.speed * 1.4 : R.me.speed); me.air = true; me.airHit = false; me.hopCut = false; me.jumpAt = s.t; me.aaSeen = false; me.running = false; bump(s, 'jump'); return true; }
  // KOF's run (v7): a double tap toward her runs while the way is held (meStep), and any blow comes out of it
  if (k === 'dash') {
    if (me.air || me.act) return false;
    me.running = true;
    me.vx = side(s) * R.me.run;
    bump(s, 'dash');
    fx(s, 'dust', me.x, 0, { small: true });
    return true;
  }
  if (k === 'backstep') {
    if (me.air) return false;
    me.running = false;
    me.act = { k, at: s.t, m: { startup: 0, active: 260, recover: 60 } };
    me.vx = -side(s) * R.me.step;
    me.vy = 260; me.air = true; me.hopCut = true; me.jumpAt = -1e9;
    bump(s, 'dash');
    fx(s, 'dust', me.x, 0, { small: true });
    if (R.arts.yubu) { me.act.yubu = true; fx(s, 'yubu', me.x, 0, { dir: -side(s) }); } // 禹步: untouchable a beat (safe), nine prints
    return true;
  }
  if (k === 'roll') {
    if (me.air) return false;
    const back = s.in.dir !== 0 && s.in.dir === -side(s);
    me.act = { k, at: s.t, m: { startup: 0, active: R.me.roll.ms, recover: 80 }, dir: back ? -side(s) : side(s), through: !back };
    me.vx = me.act.dir * R.me.roll.speed;
    bump(s, 'roll');
    fx(s, 'dust', me.x, 0, { small: true });
    return true;
  }
  if (k === 'palmfire' || k === 'palmfireH') { // 掌心火: one cooldown for both
    const m = R.me[k];
    if (me.cdPf > 0 || me.air) return false;
    me.cdPf = m.cd;
    me.act = { k, at: s.t, m: { startup: m.startup, active: 0, recover: m.recover }, hit: false };
    me.vx = 0;
    bump(s, 'cast');
    return true;
  }
  if (me.air && ['heavy', 'lkick', 'hpunch', 'light'].includes(k)) { if (me.airHit) return false; me.airHit = true; me.act = { k: 'air', at: s.t, m: R.me.air, hit: false }; bump(s, 'swing'); return true; } // a jump-in blow
  if (me.air) return false;
  // ← or → with 重拳/重腿, close: the throw (past its reach, the 上步 heavy)
  if ((k === 'hpunch' || k === 'heavy') && s.in.dir !== 0 && !s.in.crouch && R.me.throw && dist(s) <= R.me.throw.reach && throwable(s.foe, s.t) && !foeSafe(s) && !s.palm && !s.edge) {
    me.act = { k: 'throw', at: s.t, m: R.me.throw, hit: false }; me.vx = 0; me.running = false;
    bump(s, 'swing');
    return true;
  }
  if (s.in.crouch && CROUCH[k] && R.me[CROUCH[k]]) k = CROUCH[k]; // ↓ held: the crouching blow (low; 重腿 the sweep)
  const run = me.running;
  me.running = false;
  me.act = { k, at: s.t, m: R.me[k], hit: false, fwd: s.in.dir === side(s) || run || Boolean(R.me[k]?.advance) }; // `fwd`: thrown walking at her — a 上步
  me.swings = [...(me.swings ?? []).filter((x) => s.t - x < 1500), s.t];
  if (!me.air) me.vx = run ? side(s) * R.me.run * 0.45 : 0; // out of a run, the blow slides on a little
  if (k === 'rise') { me.vx = side(s) * 90; me.vy = 520; me.air = true; me.airHit = true; bump(s, 'rise'); }
  bump(s, 'swing');
  return true;
}

/* May his blow now be cut short into the next? A 拳 that landed, past its active start. */
const cancellable = (a, t, next) => a && a.landed && t - a.at >= a.m.startup && (a.m.cancel || (next && a.m.cancelTo?.includes(next)));

function meStep(s) {
  const me = s.me, R = s.R, t = s.t;
  s.buf = s.buf.filter((b) => t - b.at <= BUF_MS);
  if (me.act && phaseOf(me.act, t) === 'done') me.act = null;
  if (me.act?.k === 'ying' && t - me.act.at >= me.act.m.recover) me.act = null;
  if (me.down && me.down <= t) { me.down = 0; me.wake = t; bump(s, 'getup'); }
  // a pair cuts its first key short while it is still winding up
  // …and a pair slid to with one thumb (`cut`, the phone's) cuts it a little longer (SLIDE_MS): the thumb needs the time
  const b0 = s.buf[0];
  if (PAIRED.has(b0?.k) && me.act && NORMALS.has(me.act.k) && (phaseOf(me.act, t) === 'startup' || (b0.cut && t - me.act.at <= SLIDE_MS))) me.act = null;
  // a guard cancel (KOF's): in a guard's stagger, A+B or C+D with a stock — the roll or the blowback, at once
  const gc = ['roll', 'blow'].includes(s.buf[0]?.k) && me.gstun > t && me.stun > t && !me.down && me.qi >= QI && !s.grab;
  if (gc) { me.qi -= QI; me.stun = t; me.gstun = 0; fx(s, 'max', me.x, 120, { small: true }); bump(s, 'cutin'); tally(s, 'gc'); }
  const free = (!me.act || cancellable(me.act, t, s.buf[0]?.k)) && me.stun <= t && !me.down && !s.grab;
  if (free && s.buf.length) {
    const b = s.buf.shift(), was = me.act;
    me.act = null; // a 拳 that landed, cut short into the next
    if (!startMe(s, b.k)) me.act = was; // not now (in the air, cooling down): the press is spent
  }
  const toward = side(s);
  me.crouch = !me.air && s.in.crouch && !me.down;
  const back = s.in.dir !== 0 && s.in.dir === -toward;
  const threat = Boolean(s.foe.act && s.foe.act.k !== 'block') || s.shots.some((x) => x.who === 'foe');
  const was = me.guard;
  me.guard = !me.air && !me.act && !me.down && (me.stun <= t ? true : me.guard) && (s.in.block || (back && threat));
  if (me.guard && !was) me.guardAt = t; // since when (her read of a turtle)
  // the run: on while the way toward her is held; let go (or turned, crouched, struck), it stops
  if (me.running && (s.in.dir !== toward || me.act || me.stun > t || me.air || me.down || s.in.crouch || s.in.block)) me.running = false;
  if (!me.act && me.stun <= t && !me.air && !me.down) me.vx = s.in.block || me.crouch ? 0 : me.running ? toward * R.me.run : s.in.dir * R.me.speed;
  if (me.act?.k === 'roll') me.vx = me.act.dir * R.me.roll.speed * (1 - (t - me.act.at) / (R.me.roll.ms + 120));
  // His blow's active frames: once a move.
  const a = me.act;
  // 上步: a heavy's step in, spread over its startup (never into her: the bodies keep GAP)
  if (a?.m?.lunge && !a.hit && phaseOf(a, t) === 'startup') {
    if (a.stepTo == null) { const d0 = dist(s); a.stepTo = a.fwd && d0 > a.m.reach ? Math.min(a.m.lunge, d0 - a.m.reach + 12) : 0; } // toward her, the far heavy steps in; the close one needn't
    const go = Math.min(Math.max(0, dist(s) - GAP - 2), (a.stepTo * STEP_MS) / Math.max(STEP_MS, a.m.startup));
    me.x += toward * go;
  }
  if (a && !a.hit && a.k === 'throw' && phaseOf(a, t) === 'active') { a.hit = true; a.landed = throwFoe(s); }
  if (a && !a.hit && STRIKES.has(a.k) && phaseOf(a, t) === 'active') {
    // how high it meets her: about level, or (an anti-air, `aa`) up to that far over him; over a fallen foe it passes
    const reach = a.m.reach, dy = (s.foe.y ?? 0) - me.y, high = Math.abs(dy) < 120 || (a.m.aa && dy > 0 && dy < a.m.aa);
    if (foeWallBetween(s) && !me.air && Math.abs(s.foeWall.x - me.x) <= reach) { a.hit = true; a.landed = true; foeWallTakes(s); } // her 土墙 takes it (v9)
    else if (dist(s) <= reach && high && !foeSafe(s) && suiOpen(s) && !a.m.low) { a.hit = true; foeParry(s, a); } // her 随风 (v9): a low is the answer
    else if (dist(s) <= reach && high && !foeSafe(s)) { a.hit = true; a.landed = true; hurtFoe(s, a.m, { heavy: HEAVIES.has(a.k) }); }
    else if (a.k !== 'air' || t - a.at > a.m.startup + a.m.active - STEP_MS) { a.hit = true; a.whiff = t; bump(s, 'whiff'); }
  }
  if (a && !a.hit && (a.k === 'palmfire' || a.k === 'palmfireH') && t - a.at >= a.m.startup) {
    a.hit = true;
    const m = R.me[a.k];
    s.n += 1;
    s.shots.push({ who: 'me', kind: m.kind, mv: a.k, el: m.element, x: me.x + toward * 34, y: m.at ?? 22, vx: toward * m.speed, id: s.n });
    bump(s, 'palmfire');
  }
}

/* ── Bodies, shots, the edges ── */
function bodies(s, dt) {
  const k = dt / 1000, R = s.R, me = s.me, foe = s.foe;
  me.x += me.vx * k;
  if (me.air || me.y > 0) {
    me.vy -= GRAVITY * k;
    me.y += me.vy * k;
    if (me.y <= 0) {
      me.y = 0; me.vy = 0; me.air = false; me.airHit = false; me.airStep = false; me.aaSeen = false; bump(s, 'land'); fx(s, 'dust', me.x, 0);
      if (me.act?.k === 'air') me.act = null; // the kick ends on the boards: a 拳 can follow at once
    }
  } else if (me.stun > s.t || (me.act && me.act.k !== 'roll' && me.act.k !== 'dash') || me.down) me.vx *= Math.max(0, 1 - 9 * k);
  else if (me.act?.k === 'dash') me.vx *= Math.max(0, 1 - 2.5 * k);
  // Her slide: friction, less on the slick.
  if (!s.end) {
    const ra = foe.act?.k === 'roll' ? foe.act : null;
    if (ra) foe.vx = ra.dir * R.foe.moves.roll.speed * Math.max(0, 1 - (s.t - ra.at) / (R.foe.moves.roll.ms + 120));
    foe.x += foe.vx * k;
    // in the air (her jump-in): up and down, her way across kept; down, she lands (struck up there: on her back)
    if (foe.air) {
      foe.vy -= GRAVITY * k; foe.y += foe.vy * k;
      if (foe.y <= 0) {
        foe.y = 0; foe.vy = 0; foe.air = false; foe.vx = 0; fx(s, 'dust', foe.x, 0, { small: true });
        if (foe.fell) { foe.fell = false; knockFoe(s, 700); }
        else if (foe.act?.k === 'jump') foe.act = { k: 'land', at: s.t, m: { startup: 0, active: 0, recover: R.foe.moves.air.land }, hit: true };
      }
    }
    const fr = onOil(s, foe.x) ? 2.2 : 7.5;
    if (foe.air || ra || foe.run > s.t) { /* her own way: the jump's arc, the roll, the run */ }
    else if (foe.act || foe.stun > s.t || foe.down > s.t) foe.vx *= Math.max(0, 1 - fr * k);
    else if (Math.abs(foe.vx) > R.foe.speed + 1) foe.vx *= Math.max(0, 1 - fr * k);
    if (Math.abs(foe.vx) > 420 && (s.t / 60 | 0) !== ((s.t - dt) / 60 | 0)) fx(s, 'dust', foe.x, 0, { small: true });
  }
  // Never through each other: the order they stand in holds — but by a roll (his, or hers through him).
  const rolling = (me.act?.k === 'roll' && me.act.through) || foe.act?.k === 'roll';
  if (rolling && Math.sign(foe.x - me.x) !== s.order && Math.abs(foe.x - me.x) > 4) { s.order = Math.sign(foe.x - me.x); if (me.act?.k === 'roll') me.act.passed = true; }
  const sd = side(s), gap = (foe.x - me.x) * sd;
  if (gap < GAP && !rolling) {
    const push = (GAP - gap) / 2;
    me.x -= sd * push;
    foe.x += sd * push;
  }
  // Her 土墙 (v9) stands where it stands (「挡人」): he stops at it on his side, she on hers (a jump or a roll goes over and through).
  if (foeWallUp(s)) {
    const w = s.foeWall, ex = (x) => (x - w.x) * sd;
    if (!me.air && ex(me.x) < 0 && ex(me.x) > -EARTH_BODY) me.x = w.x - sd * EARTH_BODY;
    if (!foe.air && foe.act?.k !== 'roll' && ex(foe.x) > 0 && ex(foe.x) < EARTH_BODY) foe.x = w.x + sd * EARTH_BODY;
  }
  // The boards: he keeps them (the edge is hers to use); she keeps them but over the slick, where a slide takes her off.
  const lo = R.stage.left + 12, hi = R.stage.right - 12;
  me.x = Math.min(hi, Math.max(lo, me.x));
  if (!s.end) {
    const slipping = onOil(s, foe.x) && Math.abs(foe.vx) > 300;
    if ((foe.x < R.stage.left || foe.x > R.stage.right) && slipping && R.stage.oil && oilBehind({ ...s, foe: { ...foe, x: Math.min(R.stage.oil.to, Math.max(R.stage.oil.from, foe.x)) } })) out(s);
    else foe.x = Math.min(hi, Math.max(lo, foe.x));
    if (!s.end && !rolling && Math.abs(foe.x - me.x) < GAP - 1) { if (me.x <= lo + 0.5 || me.x >= hi - 0.5) foe.x = me.x + sd * GAP; else me.x = foe.x - sd * GAP; }
  }
}

/* 飞剑: a sword in the air lands where its mark stands when its time comes (the flight is the picture's). */
function swordsStep(s) {
  for (const x of s.shots) {
    if (x.kind !== 'feijian' || x.gone || s.t < x.land) continue;
    x.gone = true;
    if (s.end || x.who !== 'foe') continue; // a foe's (心魔's): 小满 has none since 2026-12-21
    const me = s.me, m = s.R.foe.moves.feijian;
    fx(s, 'flash', me.x, 120);
    if (me.down > s.t || safe(s)) continue;
    if (guarded(s, Math.round(m.dmg * (s.R.foe.ai.chip ?? 0.25)), m.push, { gp: 12 })) continue;
    hurtMe(s, m.dmg, m.push, m.stun);
    fx(s, 'num', me.x, 200, { n: m.dmg, who: 'me' });
  }
}
/* Her talisman armed (v9): off it, in the air, rolling or down, it fizzles; on it, her 符 binds him (a sneeze, 何七's 喷嚏符
   given back), her 雷符 strikes (no guard stops it). */
function hersArmed(s, r) {
  const me = s.me, m = s.R.foe.moves[r.kind];
  if (Math.abs(me.x - r.x) > m.r || me.y > 40 || safe(s) || me.down > s.t) { r.fizzled = true; bump(s, 'whiff'); return; }
  r.bound = true;
  tally(s, r.kind === 'lei' ? 'leiHit' : 'fuBind');
  if (r.kind === 'lei') { fx(s, 'lei', r.x, 0); hurtMe(s, m.dmg, m.push, m.stun, { down: m.down }); fx(s, 'num', me.x, 200, { n: m.dmg, who: 'me' }); bump(s, 'super'); say(s, 'lei'); return; }
  me.act = null; me.running = false; me.stun = s.t + m.bind;
  fx(s, 'bind', r.x, 0);
  bump(s, 'bind');
  say(s, 'foeBind');
}
/* Her talismans (v9): each, armed, binds or strikes him if he still stands on it (hersArmed). */
function runesStep(s) {
  if (!s.runes?.length) return;
  for (const r of s.runes) {
    if (r.done || s.t < r.arm) continue;
    r.done = true;
    if (s.end || r.who !== 'foe') continue;
    hersArmed(s, r);
  }
  s.runes = s.runes.filter((r) => !r.done || s.t - r.arm < 600);
}

/* Two shots meet, his and hers (06-第六回: 「对面使金刃，火弹迎上去，刃口便卷 … 一样吃一样，转一圈，谁也不是老大」):
   what is overcome is gone, what overcomes flies on; one element against itself, both gone; two that do not touch (火 and
   土), or a light that is no element (马小宝's mirror), fly past each other.
   (「吃不吃得动，看多少」). Answers { mine, hers } (which go) or null. The tests ask it, so they never copy the rule. */
export function meet(mine, hers) {
  const a = mine.el ?? null, b = hers.el ?? null;
  if (!a || !b) return null;
  if (a === b) return { mine: true, hers: true };
  if (BEATS[a] === b) return { hers: true };
  if (BEATS[b] === a) return { mine: true };
  return null;
}

/* His ally from hiding (`level.ally`, v9 — 阿禾: 第五回's 青藤 on 邹青松's shield arm and heels, 第九回's 树根 on 老井's ankle and
   raised arm, 「就扯了那么一霎」): `first` ms into the bout, then every `every`, `times` at most, she pins the foe `hold` ms — her
   hands stopped — and the light on him thins (`foe.thin`: a 隙 his 入隙 takes, where he has it). Not while she is down or aloft. */
function allyStep(s) {
  const a = s.level?.ally, foe = s.foe;
  if (!a || s.end || (s.allyN ?? 0) >= (a.times ?? Infinity)) return;
  s.allyAt ??= (s.t0 ?? 0) + (a.first ?? 6000);
  if (s.t < s.allyAt || foe.air || foe.down > s.t) return;
  s.allyN = (s.allyN ?? 0) + 1;
  s.allyAt = s.t + (a.every ?? 9000);
  foe.act = null;
  foe.stun = Math.max(foe.stun, s.t + a.hold);
  foe.thin = s.t + a.hold;
  fx(s, 'vine', foe.x, 0);
  tally(s, 'ally');
  bump(s, 'bind');
  if (s.level?.lines?.ally) say(s, 'ally');
}
/* ── The ground (v10, the header): 北风 · 潭 · 九宫, each a key of the level's `stage`, inert without it ── */
const wind = (s) => s.R.stage.wind;
/* 北风: smoke where his 土墙 took her fire (shotsStep), drifting down the wind. */
function smoke(s, x) {
  s.n += 1;
  s.smoke = [...(s.smoke ?? []), { x, at: s.t, id: s.n }];
  fx(s, 'dust', x, 60);
}
/* A body in the smoke coughs: a half step down the wind, its hands stopped a beat (「咳一声，退半步」). Hers at the boards'
   end doubles her over (`bent`, 「咳到第七声，退到了台边」); his own (he stood downwind of his wall) costs him the same. */
function cough(s, who) {
  const W = wind(s), t = s.t, R = s.R, her = who === s.foe;
  who.act = null; who.vx = 0; who.cough = t + W.cough;
  if (her) who.run = 0; else who.running = false;
  who.x = Math.min(R.stage.right - 12, Math.max(R.stage.left + 12, who.x + W.dir * W.back));
  who.stun = Math.max(who.stun, t + W.cough);
  fx(s, 'cough', who.x, 200, { who: her ? 'foe' : 'me' });
  bump(s, 'hurt');
  if (!her) { tally(s, 'coughMe'); return; }
  s.coughs = (s.coughs ?? 0) + 1;
  tally(s, 'cough');
  const back = W.dir > 0 ? R.stage.right - who.x : who.x - R.stage.left;
  if (back > W.edge) { if (s.level?.lines?.cough) say(s, 'cough'); return; }
  who.bent = t + W.hold;
  who.stun = Math.max(who.stun, who.bent);
  if (s.level?.lines?.bent) say(s, 'bent');
}
function windStep(s) {
  const W = wind(s), foe = s.foe, me = s.me, t = s.t;
  const k = STEP_MS / 1000;
  // new puffs each step (the state before this step keeps its own: tick's clone copies no puff)
  s.smoke = (s.smoke ?? []).map((p) => ({ ...p, x: p.x + W.dir * W.speed * k })).filter((p) => t - p.at < W.life && p.x > s.R.stage.left - 40 && p.x < s.R.stage.right + 40);
  for (const p of s.smoke) {
    const at = (who) => !who.air && (who.cough ?? 0) <= t && Math.abs(p.x - who.x) < 28;
    if (at(foe)) { p.gone = true; cough(s, foe); } else if (at(me)) { p.gone = true; cough(s, me); }
  }
  s.smoke = s.smoke.filter((p) => !p.gone);
  // 「小满这才走过去，伸手一推，把他推下了台」: doubled over at the end, upwind of him, and he walks into her
  if (foe.bent > t && side(s) === W.dir && dist(s) <= GAP + 12) { tally(s, 'push'); out(s); }
}
/* 潭: her 火遁 — a red streak to his side, then the fire she gathers (its `startup`) and lets go. */
function startDun(s) {
  const foe = s.foe, me = s.me, R = s.R, sd = side(s), from = foe.x;
  foe.x = Math.min(R.stage.right - 12, Math.max(R.stage.left + 12, me.x + sd * (GAP + 24)));
  foe.cd.dun = R.foe.moves.dun.cd;
  fx(s, 'dun', foe.x, 110, { from });
  bump(s, 'dash');
  tally(s, 'dun');
  startFoe(s, 'dun');
}
/* …put out (「他泡在水里的那只手猛地一扬，一捧潭水连泥带沙，泼在了那张脸上」): a low 拳 or 腿 (↓ held: down in the water) thrown in
   the pond while her fire gathers is a hand of water instead (startMe). */
function douse(s) {
  const P = s.R.stage.pond, a = s.foe.act, me = s.me, foe = s.foe;
  if (!P || a?.k !== 'dun' || s.t - a.at >= a.m.startup || me.air || !s.in.crouch) return false;
  if (me.x < P.from || me.x > P.to || dist(s) > P.reach) return false;
  const sd = side(s);
  foe.act = null; foe.run = 0; foe.vx = sd * 300;
  foe.stun = s.t + P.blind;
  me.act = { k: 'splash', at: s.t, m: { startup: 0, active: 120, recover: 220 }, hit: true };
  fx(s, 'splash', me.x + sd * 24, 70, { to: foe.x });
  fx(s, 'steam', foe.x, 120);
  fx(s, 'doused', foe.x, 230, { who: 'foe' });
  tally(s, 'splash');
  bump(s, 'steam');
  hitstop(s, 80);
  if (s.level?.lines?.splash) say(s, 'splash');
  return true;
}
/* 九宫: her finger gone through 禹步 (foeStrikes) — 「点在他身后的柳树上，柳树齐腰断了」, and her hand is out a long beat. */
function willow(s, a) {
  const sd = side(s);
  a.m = { ...a.m, recover: a.m.recover + s.R.stage.jiugong.open };
  fx(s, 'willow', s.me.x - sd * 90, 0, { dir: -sd });
  fx(s, 'kong', s.foe.x - sd * 60, 230, { who: 'foe' });
  tally(s, 'willow');
  bump(s, 'heavy');
  if (s.level?.lines?.willow) say(s, 'willow');
}

function shotsStep(s, dt) {
  const k = dt / 1000, R = s.R, me = s.me, foe = s.foe;
  swordsStep(s);
  runesStep(s);
  for (const x of s.shots) if (x.kind !== 'feijian') x.x += x.vx * k;
  // Two shots meet: 相克 decides (meet).
  const flat = (x) => !x.gone && x.kind !== 'feijian';
  for (const f of s.shots.filter((x) => x.who === 'me' && flat(x))) for (const i of s.shots.filter((x) => x.who === 'foe' && flat(x))) {
    if (f.gone || i.gone || Math.abs(f.x - i.x) >= 26) continue;
    const r = meet(f, i);
    if (!r) continue;
    if (r.hers) i.gone = true;
    if (r.mine) f.gone = true;
    fx(s, 'steam', (f.x + i.x) / 2, 60); bump(s, 'steam');
    if (wind(s) && f.el === 'fire' && i.el === 'fire') smoke(s, (f.x + i.x) / 2); // 北风 (the ground): fire on fire, 「满台是烟」
  }
  if (s.foeWall && s.t >= s.foeWall.until) s.foeWall = null;
  // her 土墙 (v9): a shot of his flying flat into it gives it a face; one of hers stops at it
  if (foeWallUp(s)) for (const x of s.shots.filter((y) => flat(y) && Math.abs(y.x - s.foeWall.x) < 20)) { x.gone = true; if (x.who === 'me') foeWallTakes(s); if (!s.foeWall) break; }
  for (const x of s.shots) {
    if (x.gone || x.kind === 'feijian') continue;
    if (x.x < 0 || x.x > R.stage.w) { x.gone = true; continue; }
    if (x.who === 'foe' && Math.abs(x.x - me.x) < 26) {
      x.gone = true;
      if (me.y > 52 || (me.crouch && !x.low) || me.down > s.t || safe(s)) continue; // jumped, ducked or rolled under it: it flies on (a low one is jumped only)
      if (x.low && overLow(s)) continue; // …or his 旋风腿 turns over a low one
      if (x.kind === 'blade' && parrying(s)) { parry(s, false); continue; } // 随风: 「剑贴着那金刃往旁边一引，刃上的劲卸去一半」
      const m = R.foe.moves[x.mv ?? 'ice'] ?? R.foe.moves.ice, soft = foe.moves <= R.foe.ai.soft ? R.foe.ai.softBy : 1;
      if (!m.pierce && guarded(s, 1, 10, { gp: 6 })) continue; // `pierce`: no guard stops it (马小宝's mirror: 「光是躲不掉的」 — only ducked or jumped)
      hurtMe(s, Math.max(1, Math.round(m.dmg * soft)), m.push, m.stun ?? 400, { down: x.big ? m.down ?? 0 : 0 });
    }
    if (x.who === 'me' && !x.gone && Math.abs(x.x - foe.x) < 30 && !s.end) {
      x.gone = true;
      if (foe.act?.sp === 'turn' && phaseOf(foe.act, s.t) === 'active') { // turned (kits.js): his own shot comes back at him
        Object.assign(x, { gone: false, who: 'foe', mv: foe.act.k, vx: -x.vx });
        fx(s, 'steam', x.x, 100); bump(s, 'tech'); tally(s, `hit:${foe.act.k}`);
        continue;
      }
      const m = R.me[x.mv];
      // 护体灵光 (`foe.armor`, 祁长松's): a spell on him lands at that share — but through the 隙 (入隙), whole
      const armor = gapOpen(s) ? 1 : R.foe.armor ?? 1;
      if (foeSafe(s) || foe.act?.sp === 'spin') { x.gone = false; continue; } // rolled through it, down, or spinning over it (his 旋风腿's way): it flies on
      hurtFoe(s, armor < 1 ? { ...m, dmg: m.dmg * armor } : m, { num: true, el: x.el ?? null });
    }
  }
  s.shots = s.shots.filter((x) => !x.gone);
}

function foeStep(s) {
  const foe = s.foe, t = s.t;
  for (const k of Object.keys(foe.cd)) foe.cd[k] = Math.max(0, foe.cd[k] - STEP_MS);
  if (s.edge) { edgeStep(s); return; }
  if (s.palm) { palmStep(s); if (!s.palm && foe.act?.k === 'palm') foe.act = null; else return; }
  if (foe.act && foe.act.k !== 'edge' && foe.act.k !== 'jump' && phaseOf(foe.act, t) === 'done') foe.act = null;
  if (foe.act?.k === 'jump' && !foe.air) foe.act = null;
  // up off the boards: untouchable a beat, and she may rise with her cut (`ai.wake`, KOF's reversal)
  if (foe.down && foe.down <= t) {
    foe.down = 0; foe.wake = t; bump(s, 'getup');
    foe.think = t + WAKE_MS;
    if (dist(s) < s.R.foe.moves.poke.reach && roll(s) < (s.R.foe.ai.wake ?? 0)) { foe.stun = t; startFoe(s, 'poke'); tally(s, 'wake'); }
  }
  if (s.grab) { grabStep(s); return; }
  foeStrikes(s);
  // his jump seen: she looks again on her reaction, whatever her rhythm (her anti-air)
  if (s.me.air && s.me.jumpAt > 0 && !s.me.aaSeen && !busy(foe, t)) foe.think = Math.min(foe.think, s.me.jumpAt + (s.R.foe.ai.react ?? 250));
  // his whiff seen: she looks again `ai.react` ms after it, whatever her rhythm (a sharp foe punishes, a sloppy one is late)
  const w = s.me.act?.whiff;
  if (w && !s.me.act.punished && !busy(foe, t)) foe.think = Math.min(foe.think, w + (s.R.foe.ai.react ?? 250));
  // his 隙 seen (her 入隙, v9): she looks again on her reaction
  if (s.R.foe.ai.ruxi > 0 && !busy(foe, t) && meGap(s) && !s.me.gapSeen) { s.me.gapSeen = true; foe.think = Math.min(foe.think, t + (s.R.foe.ai.react ?? 250) * 0.6); }
  if (!meGap(s)) s.me.gapSeen = false;
  if (!busy(foe, t) && t >= foe.think) decide(s);
}

/* The bout's end: her slide off the edge and her landing, or his fall. */
function endStep(s) {
  const e = s.end;
  if (e.kind === 'out') {
    const foe = s.foe, k = STEP_MS / 1000;
    foe.x += foe.vx * k;
    foe.vx *= 1 - 1.5 * k;
    if (foe.x < s.R.stage.left - 4 || foe.x > s.R.stage.right + 4) { foe.y = Math.max(-62, (foe.y ?? 0) - 340 * k); if (foe.y <= -62) foe.vx *= 1 - 14 * k; } // down on the frozen ground, on her feet
  }
  if (s.t - e.at < (koEnd(e) ? KO_SEAL_MS + 300 : END_MS)) return;
  if (nextRound(s)) return;
  s.live = false;
  if (e.kind === 'spent') {
    s.won = true;
    s.grade = 'clumsy';
    s.stars = SPENT_STARS;
  } else if (e.won) {
    s.won = true;
    // `level.clumsyUnder`: a bout with no palm (何七's, 马小宝's) is clumsy when he won with less than that share of his 血
    // …and a match (`level.rounds`) in which he dropped a round
    // …and a bout the book wins by the push (`win: 'push'`, 北风) won any other way
    const worn = (s.level?.clumsyUnder != null && s.me.hp / s.R.me.hp < s.level.clumsyUnder) || (s.round?.foe ?? 0) > 0 || (s.R.stage.win === 'push' && e.kind !== 'out');
    s.grade = s.palmLanded || worn ? 'clumsy' : 'clean';
    s.stars = s.palmLanded || worn ? (s.me.hp >= 30 ? 2 : 1) : 3;
  } else s.lost = true;
}

/* A bout the slick should end (no `win`): her 稳 is a health bar to the eye (Hanli 11-03: 「血槽么....」), so
   emptied it ends the bout at once, at any move (`spent`); over the slick stays the book's clean way. */
const slickBout = (s) => !s.R.stage.win && Boolean(s.R.stage.oil);

/* A bout of sparring (`stage.win: 'yield'`, 切磋 at the 演武场): no slick to send her off — her 稳 gone, she yields
   (认输); and when the incense is out (`level.time`, `stage.timeUp`) the one standing looser loses, as a judge would
   call it. The story's bout keeps neither: over the slick, or his fall. */
function sparEnd(s) {
  const st = s.R.stage;
  if ((st.win === 'yield' || st.win === 'push') && s.foe.bal <= 0) { s.end = { kind: 'yield', at: s.t, won: true }; s.foe.vx = 0; say(s, 'yield'); bump(s, 'down'); return; }
  // A bout won over the slick (no `win`: 迎剑, 看他的脚): her 稳 emptied all the same, she goes down at last —
  // a win, below the book's way (`spent`: clumsy, two stars; Hanli 11-03: 「敌人没血了还是不死呢, 卡住了吧」).
  // Mid-trick too: an empty bar is a fallen foe (her point at his throat, her palm, put away with her).
  if (slickBout(s) && s.foe.bal <= 0 && !s.foe.air) { s.end = { kind: 'spent', at: s.t, won: true }; s.foe.vx = 0; s.foe.act = null; s.edge = null; s.palm = null; s.cue = null; say(s, 'spent'); bump(s, 'down'); return; }
  if (st.timeUp && s.t - (s.t0 ?? 0) >= (s.level?.time ?? Infinity)) { // the incense is the round's own
    const mine = s.me.hp / s.R.me.hp, hers = s.foe.bal / s.R.foe.bal, won = mine > hers;
    s.end = { kind: 'time', at: s.t, won };
    say(s, won ? 'timeWon' : 'timeLost');
    bump(s, 'down');
  }
}

function step(s) {
  s.clock = (s.clock ?? 0) + STEP_MS; // the hands' clock runs through a hit-stop
  if (s.freeze > 0) { s.freeze = Math.max(0, s.freeze - STEP_MS); return; } // hit-stop: the bout's clock holds
  s.t += STEP_MS;
  if (s.cutin && s.t - s.cutin.at > 200) s.cutin = null;
  if (s.end) { endStep(s); return; }
  const me = s.me;
  me.cdPf = Math.max(0, (me.cdPf ?? 0) - STEP_MS);
  if (s.t < (s.intro ?? 0)) return; // the bout's call: neither moves yet
  meStep(s);
  if (!s.end) foeStep(s); // hooked this step: her slide is the end's now
  // the guards' meters fill back when left alone a moment
  const G = s.R.me.guard;
  if (G) for (const who of [me, s.foe]) if (who.gp > 0 && s.t - who.gpAt > G.rest) who.gp = Math.max(0, who.gp - (G.refill * STEP_MS) / 1000);
  bodies(s, STEP_MS);
  shotsStep(s, STEP_MS);
  allyStep(s);
  if (wind(s) && !s.end) windStep(s); // 北风 (the ground)
  if (s.combo.n && s.foe.stun <= s.t && s.t - s.combo.at > 200) s.combo = { ...s.combo, n: 0 };
  if (me.hp <= 0 && !s.end) { s.end = { kind: 'down', at: s.t, won: false }; me.down = s.t + END_MS * 2; say(s, 'lost'); bump(s, 'down'); }
  if (!s.end) sparEnd(s);
  if (s.end && koEnd(s.end) && !s.end.blow) { // the finishing blow, once: hitstop, spark, shake
    s.end.blow = true;
    const loser = endWon(s.end) ? s.foe : s.me;
    loser.down = s.t + KO_SEAL_MS + 1000;
    hitstop(s, 100);
    fx(s, 'spark', loser.x, 110);
    bump(s, 'heavy');
  }
  if (s.cue && s.t - s.cue.at > 900) s.cue = null;
}

/** The bout in time: `ms` of it, in steps of STEP_MS (what is left over carries). */
export function tick(state, ms) {
  if (!state?.live || state.won || state.lost || !(ms > 0)) return state;
  const s = clone(state);
  s.carry = (s.carry ?? 0) + ms;
  while (s.carry >= STEP_MS && s.live) { s.carry -= STEP_MS; step(s); faceEachOther(s); }
  return s;
}

/** What a step sounded (games/kit/heard.js): each counter that rose names its event. */
export const SOUNDS = ['swing', 'whiff', 'hit', 'heavy', 'hurt', 'block', 'jump', 'land', 'dash', 'roll', 'cast', 'palmfire', 'ice', 'steam', 'tell', 'early', 'ying', 'glow', 'hold', 'palm', 'hook', 'rise', 'combo', 'cutin', 'super', 'wall', 'knock', 'getup', 'slip', 'down', 'feijian', 'rune', 'bind', 'throw', 'tech', 'counter', 'crush'];
export function sounds(b, a) {
  if (!b?.snd || !a?.snd) return [];
  return SOUNDS.filter((k) => (a.snd[k] ?? 0) > (b.snd[k] ?? 0));
}

/** May the board be left before the page's clock says so (stuck.js, 75 s unwon)? Never: a lost bout is dealt again, and
    the clock alone opens 「算了」 — the same on the Mac's story (whose board holds no state of ours) and the phone. */
export const stuck = () => false;

/** The line a state says now (its key), and how long ago. */
export const lineNow = (s) => s?.line ?? null;

/** The move list (the pause veil's, the phone's): each move's name and its keys, from the level's words. `art`: the ART_FROM row
    that must be on for it to be listed. The three specials are motions on the desk and on the phone's round pad alike. */
export const MOVES = [
  { k: 'light', keys: 'K', touch: { zh: '拳', en: 'LP' } }, { k: 'lkick', keys: 'L', touch: { zh: '腿', en: 'LK' } }, { k: 'hpunch', keys: 'O', touch: { zh: '重拳', en: 'HP' } }, { k: 'heavy', keys: ';', touch: { zh: '重腿', en: 'HK' } },
  { k: 'palmfire', art: 'fire', keys: { zh: '↓↘→ + 拳（S D + K/O）', en: '↓↘→ + punch (S D + K/O)' }, touch: { zh: '↓↘→ + 拳/重拳', en: '↓↘→ + LP/HP' }, name: { zh: '掌心火', en: 'Palm-fire' } },
  { k: 'rise', art: 'rise', keys: { zh: '→↓↘ + 拳（D S D + K/O）', en: '→↓↘ + punch (D S D + K/O)' }, touch: { zh: '→↓↘ + 拳/重拳', en: '→↓↘ + LP/HP' }, name: { zh: '升龙', en: 'Rising dragon' } },
  { k: 'spin', art: 'spin', keys: { zh: '↓↙← + 腿（S A + L/;）', en: '↓↙← + kick (S A + L/;)' }, touch: { zh: '↓↙← + 腿/重腿', en: '↓↙← + LK/HK' }, name: { zh: '旋风腿', en: 'Whirlwind kick' } },
  { k: 'guard', keys: { zh: 'A/D 背向她 · S+背向 低挡', en: 'A/D away from her · S+away, low guard' }, touch: { zh: '◀/▶ 背向她', en: '◀/▶ away from her' } },
  { k: 'low', keys: 'S + K/L/O', touch: { zh: '▼ + 拳/腿/重拳', en: '▼ + LP/LK/HP' }, name: { zh: '蹲击（下段）', en: 'Crouching blows (low)' } },
  { k: 'sweep', keys: 'S + ;', touch: { zh: '▼ + 重腿', en: '▼ + HK' }, name: { zh: '扫堂腿', en: 'Sweep' } },
  { k: 'throw', keys: { zh: 'A/D + O/; 贴身', en: 'A/D + O/; up close' }, touch: { zh: '◀/▶ + 重拳/重腿 贴身', en: '◀/▶ + HP/HK up close' }, name: { zh: '摔', en: 'Throw' } },
  { k: 'tech', keys: { zh: '被抓 O/;', en: 'when grabbed, O/;' }, touch: { zh: '被抓 重拳/重腿', en: 'when grabbed, HP/HK' }, name: { zh: '拆摔', en: 'Break a throw' } },
  { k: 'chain', keys: { zh: 'K O · L ; · 跳 ; K', en: 'K O · L ; · jump ; K' }, touch: { zh: '拳 重拳 · 腿 重腿', en: 'LP HP · LK HK' } },
  { k: 'roll', keys: 'K+L · A/D+K+L', touch: { zh: '拳 滑到 腿', en: 'slide LP → LK' } }, { k: 'blow', keys: 'O+;', touch: { zh: '重拳 滑到 重腿', en: 'slide HP → HK' } },
  { k: 'dash', keys: { zh: 'D D 按住跑 · A A', en: 'D D, hold to run · A A' }, touch: { zh: '▶▶ 按住跑 · ◀◀', en: '▶▶, hold to run · ◀◀' } }, { k: 'hop', keys: { zh: 'W 轻点 · 按住', en: 'W tap · hold' }, touch: { zh: '▲ 轻点 · 按住', en: '▲ tap · hold' } },
  { k: 'gc', keys: { zh: '挡中 K+L · O+;', en: 'while guarding, K+L · O+;' }, touch: { zh: '挡中 拳 滑到 腿', en: 'while guarding, slide LP → LK' }, name: { zh: '防御反击（一格气）', en: 'Guard cancel (a stock)' } },
  // the book's arts that are no button (ART_FROM: 古七 · 古八 · 古九)
  { k: 'suifeng', art: 'suifeng', keys: { zh: '她的剑到时，朝她一点', en: 'tap toward her as her blade comes' }, touch: { zh: '她的剑到时，朝她一推', en: 'flick toward her as her blade comes' }, name: { zh: '随风', en: 'Following the wind' } },
  { k: 'yubu', art: 'yubu', keys: { zh: '背向她 A A', en: 'A A away from her' }, touch: { zh: '◀◀ 背向她', en: '◀◀ away from her' }, name: { zh: '禹步（闪得开）', en: 'Step of Yu (untouchable)' } },
  { k: 'ruxi', art: 'ruxi', keys: { zh: '「隙」亮时出手', en: 'strike while the gap shows' }, touch: { zh: '「隙」亮时出手', en: 'strike while the gap shows' }, name: { zh: '入隙（×3）', en: 'Into the crack (×3)' } },
  { k: 'qingshen', art: 'qingshen', keys: { zh: '空中再按 W', en: 'W again in the air' }, touch: { zh: '空中再按 ▲', en: '▲ again in the air' }, name: { zh: '轻身', en: 'Light body' } },
  { k: 'yan', art: 'yan', keys: { zh: '不用按：她出手前先亮', en: 'nothing to press: her wind-up shows early' }, touch: { zh: '不用按：她出手前先亮', en: 'nothing to press: her wind-up shows early' }, name: { zh: '筑基的眼睛', en: 'Foundation eyes' } },
];
