// tests/prologue.mjs — the prologue walked the ordinary way (prologue-v3:
// story/jiuding-lu/notes/archive/prologue-1-source.md and prologue-2-source.md),
// for every test that needs a save at a point of it or past it. One walk, so a
// scene rewritten is one edit here, not one in every test file.
import assert from 'node:assert/strict';
import { resolve, task, VERBS, win } from '../scripts/rules.mjs';
import { earnedFor } from './earn.mjs';

/* The walk's birthday (named for v1, whose 木 水 火 土 it read under the retired
   rule): now 五行杂灵根 like every birthday, 木 and 水 tied to lead. */
export const V1_BIRTH = '1986-07-07';

/* `look` with `at` is 看 (rules/examine.mjs): a hotspot looked at, free. */
const FNS = { resolve, task, win, look: VERBS.look };

/* 石坳村 to the valley: the name card, 阿禾's cabbage, the rent, the egg, the stele's rules,
   the clue at 黑松岭, the storm, the fall, the fox, the fire kept, the bread — and she joins at daybreak (`follow`). */
export const TO_VALLEY = [
  ['resolve', { exit: 'begin' }],
  // 守白菜 (守墙关, 2026-10-21): 阿禾's cabbage kept from the hens, then 那天傍晚
  ['resolve', { exit: 'evening' }],
  // 忍字 (气走经脉 since 2026-10-21, was 割绳子 10-20): the breath pressed down under the cake, then the taunt said back
  ['win', { id: 'masan-taunt' }],
  ['task', { action: 'done', id: 'masan-taunt' }],
  ['resolve', { exit: 'endure' }],
  // 守灶台 (撒豆布阵, 2026-10-22): on the floor after the bowl breaks, the daydream; the raindrop wakes him (the way he took)
  ['resolve', { exit: 'endure' }],
  ['resolve', { exit: 'egg' }],
  ['resolve', { exit: 'go' }],
  ['resolve', { exit: 'lookout' }],
  ['resolve', { exit: 'rules' }],
  // 黑松岭: the tracks go on past the stone by the stream — found, the chase opens.
  ['look', { at: 'stone' }],
  ['resolve', { exit: 'carve' }],
  ['resolve', { exit: 'turn' }],
  // the storm: 拽爹上崖 cut 2026-10-22 (Hanli: 「拽爹上崖 有点奇怪」) — the haul and the fall read whole
  ['resolve', { exit: 'check' }],
  // 第一回's teaching fight (2026-10-22): the hurt fox's bites stood three turns, then the coat over it
  ['won', { id: 'fox-bite' }],
  ['resolve', { exit: 'save' }],
  // 守火 (守家, 2026-10-21) is the cave's first board, 喂饼 its second: both played before the way on
  ['resolve', { exit: 'share' }],
];
/* 今 · 一 (2026-10-05): the interlude spliced in after 古二 (00-notice → 00-gate,
   content.mjs spliceInterludes) — the track, the anatomy lab, and the retest won.
   Marked `jin`: walked only where the save stands in it — a world without
   the interludes (withoutInterludes) walks past them. */
export const JIN_ONE = [
  // 投一个给我看看 (砸寨, the 调息 cut 2026-10-20): the ball over the board onto 马小宝's 摇杯
  // 那一圈 (气走经脉, 2026-10-26) before it: the lap walked out
  ['win', { id: 'jin-yiquan' }, 'jin'],
  ['task', { action: 'done', id: 'jin-yiquan' }, 'jin'],
  ['win', { id: 'jin-toulan' }, 'jin'],
  ['task', { action: 'done', id: 'jin-toulan' }, 'jin'],
  ['resolve', { exit: 'on' }, 'jin'],
  // 别抖 (时机, j01-weigh, 2026-10-26): the skinfold calipers
  ['win', { id: 'jin-biedou' }, 'jin'],
  ['task', { action: 'done', id: 'jin-biedou' }, 'jin'],
  ['resolve', { exit: 'on' }, 'jin'],
  // 十二正经 (气走经脉, j01-loop, 2026-10-26): the channels traced with his arms up
  ['win', { id: 'jin-jingluo' }, 'jin'],
  ['task', { action: 'done', id: 'jin-jingluo' }, 'jin'],
  ['resolve', { exit: 'on' }, 'jin'],
  // 古籍部 (对话, 2026-10-26): 葛奶奶 at the door, then 六一七 · 别拍 (今's 聊天, 2026-10-22) the night before the retest
  // 下课铃 (守家 in 灵根, the stretches over 2,200 字 2026-12-10): after the lab, before 古籍部
  ['win', { id: 'jin-xiake' }, 'jin'],
  ['task', { action: 'done', id: 'jin-xiake' }, 'jin'],
  ['win', { id: 'jin-chat-ge' }, 'jin'],
  ['task', { action: 'done', id: 'jin-chat-ge' }, 'jin'],
  ['win', { id: 'jin-chat-617' }, 'jin'],
  ['task', { action: 'done', id: 'jin-chat-617' }, 'jin'],
  ['resolve', { exit: 'on' }, 'jin'],
  ['resolve', { exit: 'finish' }, 'jin'],
];
/* Up to 00-hall: out of the valley, the deer, the rent, her sleep in the
   token, half a year, 舅舅, the three trials. `won` sets a scene fight's win
   down as the page would record it. */
export const TO_HALL = [
  ...TO_VALLEY,
  // 认路 cut 2026-10-21; 二十问 · 银月 there since 10-22 (yinyue-what, played by boardsFor), then out
  ['resolve', { exit: 'follow' }],
  // 上崖 (时机, 2026-10-26) before the climb
  ['win', { id: 'cliff-shangya' }],
  ['task', { action: 'done', id: 'cliff-shangya' }],
  ['resolve', { exit: 'climb' }],
  ['win', { id: 'deer-wind' }],
  ['task', { action: 'done', id: 'deer-wind' }],
  ['resolve', { exit: 'left' }],
  // 抬鹿下山 (塔防 · 守墙关, the 卷一 plan 2026-10-21): the carry down the 溪 at dusk, 00-tailu
  ['win', { id: 'deer-carry' }],
  ['task', { action: 'done', id: 'deer-carry' }],
  ['resolve', { exit: 'on' }],
  ['resolve', { exit: 'visit' }],
  // 算账 (割绳子, back 2026-10-20): the venison onto 马三's steelyard
  ['win', { id: 'rent-scale' }],
  ['task', { action: 'done', id: 'rent-scale' }],
  ['resolve', { exit: 'dumb' }],
  // 吓马三 (对话 · the 古 look, 全文后的小游戏 2026-10-26): the bluff at 00-bluff
  ['win', { id: 'rent-bluff' }],
  ['task', { action: 'done', id: 'rent-bluff' }],
  ['resolve', { exit: 'on' }],
  // 银色的血 (打地鼠, 2026-10-26): the eight stumps on the woodpile, 00-xiuxian
  ['win', { id: 'xiuxian-xue' }],
  ['task', { action: 'done', id: 'xiuxian-xue' }],
  ['resolve', { exit: 'on' }],
  // 洗髓 (气走经脉, back on its night 2026-10-26)
  ['win', { id: 'sleep-xisui' }],
  ['task', { action: 'done', id: 'sleep-xisui' }],
  ['resolve', { exit: 'bath' }],
  // half a year: 雪夜柴垛 (塔防 · 守家, the 卷一 plan 2026-10-21) after the winter's practice, then 冬月廿二 and the mirror (镜光, 2026-10-26)
  ['win', { id: 'halfyear-chaiduo' }],
  ['task', { action: 'done', id: 'halfyear-chaiduo' }],
  // (镜光 · halfyear-mirror cut 2026-10-27: 第六回's 藏息 again)
  ['resolve', { exit: 'on' }],
  // 舅舅 (对话, 2026-10-26) at the table, the notice
  ['win', { id: 'uncle-jiujiu' }],
  ['task', { action: 'done', id: 'uncle-jiujiu' }],
  ['resolve', { exit: 'go' }],
  // 水桶落井 (气走经脉, the reading cap's third beat 2026-10-20): the breath sinks past the heart; 吴婆婆 the night before (2026-10-26)
  ['win', { id: 'notice-shuitong' }],
  ['task', { action: 'done', id: 'notice-shuitong' }],
  ['win', { id: 'notice-wupo' }],
  ['task', { action: 'done', id: 'notice-wupo' }],
  ['resolve', { exit: 'go' }],
  ...JIN_ONE,
  // 泗水路 (塔防 · 守家, the 卷一 plan 2026-10-21): the night camp on the road, the fire and 舅舅 kept
  ['win', { id: 'gate-sishui' }],
  ['task', { action: 'done', id: 'gate-sishui' }],
  // 人堆 (华容道, 2026-10-26): the 码头, behind the porters; then the steps (00-steps: 三百级, 气走经脉)
  ['win', { id: 'gate-crowd' }],
  ['task', { action: 'done', id: 'gate-crowd' }],
  ['resolve', { exit: 'on' }],
  ['resolve', { exit: 'steady' }],
  ['win', { id: 'steps-sanbai' }],
  ['task', { action: 'done', id: 'steps-sanbai' }],
  ['win', { id: 'steps-tuifeng' }],
  ['task', { action: 'done', id: 'steps-tuifeng' }],
  ['resolve', { exit: 'on' }],
  ['win', { id: 'gate-luoshu', grade: 'own' }], // his own square (葛六's fingers copied would be `copied`, 2026-12-12)
  ['task', { action: 'done', id: 'gate-luoshu' }],
  ['resolve', { exit: 'pass' }],
  // 石蛋 (对话, 2026-10-26) beside him in the queue, before the wood
  ['win', { id: 'longzhi-shidan' }],
  ['task', { action: 'done', id: 'longzhi-shidan' }],
  ['resolve', { exit: 'on' }],
  ['won', { id: 'gate-longzhi' }],
  ['resolve', { exit: 'subdue' }],
  // the queue in the 正殿 (00-queue, the reading gaps 2026-10-31): its way on waits on the 空石座 (boardsFor looks)
  ['resolve', { exit: 'on' }],
  // 测灵石 (气走经脉, 2026-10-26): his hand on the stone, before it lights (the 生辰 card's way on waits for it)
  // 一片青 (守家, the stretches over 2,200 字 2026-12-10): the hall bursts open at 阿禾's 三百年, before her question
  ['win', { id: 'hall-hong' }],
  ['task', { action: 'done', id: 'hall-hong' }],
  ['win', { id: 'hall-celing' }],
  ['task', { action: 'done', id: 'hall-celing' }],
];
/* The roots read, the evening at the gate (00-shanmen: 一炷香, 几何冲刺 — the reading cap 2026-12-11), then the outer
   court's first night (公中). */
export const TO_SHANMEN = [...TO_HALL, ['resolve', { exit: 'born', birth: V1_BIRTH }]];
export const TO_WAIMEN = [...TO_SHANMEN, ['win', { id: 'shanmen-yizhu' }], ['task', { action: 'done', id: 'shanmen-yizhu' }], ['resolve', { exit: 'on' }]];
/* The prologue ended: 公中 paid, the notice board, and chapter 1 opens. */
export const TO_OPEN = [...TO_WAIMEN, ['resolve', { exit: 'pay' }], ['resolve', { exit: 'rest' }]];

/* The world as the tests written before 第一章 · 外门 knew it: the prologue
   ended straight onto the open 徐 and the road to 冀 — no chapter between, no
   map shut by a chapter, 冀 not waiting on its rewrite. Their fixtures test
   the engine's roads, markets and fights on that spine; tests/waimen.test.mjs
   tests the chapter as shipped — and 冀 ended straight onto 卷二's spine, before 未 · 序 was played after it
   (01-wei, 2026-12-08; tests/weixu.test.mjs). Mutates and returns the content it is given. */
export function beforeChapterOne(content) {
  withoutInterludes(content);
  delete content.chapters['00-waimen'];
  delete content.chapters['00-zhuji'];
  delete content.chapters['01-wei'];
  delete content.chapters['00-prologue'].map;
  return everyJuan(content);
}

/* The world before the 今 interludes were played (2026-10-05, content.mjs
   spliceInterludes): every 今 scene gone and the roads into it led back to
   the 古 scene it stood before. For the tests of the engine's roads and
   fights on the old spine; tests/jin.test.mjs tests the interludes as shipped.
   Mutates and returns the content it is given. */
export function withoutInterludes(content) {
  for (const ch of Object.values(content.chapters)) {
    const scenes = Object.values(ch.scenes ?? {});
    const jin = scenes.filter(sc => /^j\d\d$/.test(sc.hui ?? ''));
    for (const head of jin.filter(sc => sc.before)) {
      for (const sc of scenes) for (const e of sc.exits ?? []) if (e.next === head.id) e.next = head.before;
      if (ch.first_scene === head.id) ch.first_scene = head.before;
    }
    for (const sc of jin) delete ch.scenes[sc.id];
  }
  return content;
}

/* The world before 卷一 was walled (2026-10-05, world.mjs juanOpen): every
   卷 open — no `juan` on a chapter or a thing, no 卷一 map on 冀 — and the
   haunts the walling took off 卷一's map back where the old spine had them
   (夫诸 at 泗水北岸, 狍鸮 at 河伯祠). The engine's fights, roads and rumors
   are tested on that world; tests/juan.test.mjs tests the wall as shipped.
   Mutates and returns the content it is given. */
export function everyJuan(content) {
  for (const ch of Object.values(content.chapters)) delete ch.juan;
  delete content.chapters['01-ji']?.map;
  const strip = list => (list ?? []).forEach(x => delete x.juan);
  strip(content.creatures.creatures);
  // 银月 walks with him from the 卷 she wakes in (party.json): every 卷 open, she does.
  for (const m of Object.values(content.party?.members ?? {})) delete m.juan;
  strip(content.items.items);
  strip(content.quests);
  for (const d of Object.values(content.seeds ?? {})) strip(d.seeds);
  for (const l of Object.values(content.meets?.finds ?? {})) strip(l);
  const at = id => Object.values(content.places).flatMap(d => d.places).find(p => p.id === id);
  // The old spine's markets: each shop the province's shelf (`shop: true`), not its own goods (按店进货, 2026-10-05).
  for (const d of Object.values(content.places)) for (const p of d.places) if (p.has?.shop && typeof p.has.shop === 'object') p.has = { ...p.has, shop: true };
  // …and no pools (游荡的怪, 2026-10-05): a beast met only at its haunt or on the road.
  for (const d of Object.values(content.places)) for (const p of d.places) if (p.has?.pool) { const { pool, ...has } = p.has; p.has = has; }
  if (at('sibei')) at('sibei').has = { ...at('sibei').has, creature: 'fuzhu' };
  if (at('hebo')) at('hebo').has = { ...at('hebo').has, creature: 'paoxiao' };
  return content;
}

/* The board an exit waits on (`needs.task`), not yet done: played as the page
   plays it — won with a grade that exit takes, and handed in (the opening's
   boards, 2026-10-14: 接雨, 追踪, 喂饼, 算账, 吹鹅毛). A walk tapping 那天傍晚
   has played 接雨 first, as the player must. */
export function boardsFor(state, content, exitId) {
  const scene = content.chapters[state.chapter]?.scenes?.[state.scene];
  const need = scene?.exits?.find(e => e.id === exitId)?.needs;
  // A way on that waits on a 看 (needs.seen, rules/examine.mjs — the reading gaps, 2026-10-31): looked at, free, after its boards.
  const looks = [need?.seen ?? []].flat().map(at => ['look', { at }]);
  if (!need?.task || state.tasks?.[need.task]?.status === 'done') return looks;
  // A scene's boards are played in `show` order (batch two, 2026-10-14: 吹鹅毛 before 练功):
  // every one before the board this exit waits on is played first.
  const order = (scene.show ?? []).filter(c => c.card === 'board').map(c => c.id);
  const before = order.slice(0, Math.max(0, order.indexOf(need.task))).filter(id => state.tasks?.[id]?.status !== 'done');
  const one = (id, wanted) => {
    const marks = content.tasks.tasks.find(t => t.id === id)?.marks;
    const grade = wanted != null ? [wanted].flat()[0] : marks ? Object.keys(marks)[0] : null;
    return [['win', { id, ...(grade ? { grade } : {}) }], ['task', { action: 'done', id }]];
  };
  return [...before.flatMap(id => one(id)), ...one(need.task, need.grade), ...looks];
}

/* A boardsFor step's verb: 赢 · 交 · 看. */
export const stepVerb = verb => FNS[verb];

/* Every board the scene stands on the stage, not yet done, played and handed in (a test that
   taps one of the scene's ways on by hand, after the page has played its games). */
export function playScene(state, content, now) {
  const scene = content.chapters[state.chapter]?.scenes?.[state.scene];
  let s = state;
  for (const c of scene?.show ?? []) {
    if (c.card !== 'board' || s.tasks?.[c.id]?.status === 'done') continue;
    const marks = content.tasks.tasks.find(t => t.id === c.id)?.marks;
    const grade = marks ? Object.keys(marks)[0] : null;
    s = walk(s, [['win', { id: c.id, ...(grade ? { grade } : {}) }], ['task', { action: 'done', id: c.id }]], content, now);
  }
  return s;
}

/* Walk `steps` from `state`; every step must land. */
export function walk(state, steps, content, now) {
  let s = state;
  for (const [verb, args, line] of steps) {
    if (line === 'jin' && !/^j\d\d$/.test(content.chapters[s.chapter]?.scenes?.[s.scene]?.hui ?? '')) continue;
    if (verb === 'won') { s = { ...s, wins: { ...s.wins, [args.id]: now.toISOString() } }; continue; }
    if (verb === 'played') { s = playScene(s, content, now); continue; }
    if (verb === 'resolve') for (const [v, a] of boardsFor(s, content, args.exit)) s = FNS[v](s, content, { now, quests: [] }, a).state ?? s;
    // A 回's stage quest (rules/gates.mjs): earned, as its routine would (tests/earn.mjs).
    if (verb === 'resolve') s = earnedFor(content, s, args.exit);
    const out = FNS[verb](s, content, { now, quests: [] }, args);
    assert.equal(out.result.ok, true, `${verb} ${JSON.stringify(args)} at ${s.scene}: ${JSON.stringify(out.result)}`);
    s = out.state ?? s;
  }
  return s;
}

/* Through a 今 interlude the save stands in (2026-10-05): each scene's game won
   as the page records it and handed in, then its one way on — until the save
   stands in a 古 scene again. A save not in one is handed back as it is. */
export function throughJin(state, content, now) {
  let s = state;
  const here = () => content.chapters[s.chapter]?.scenes?.[s.scene];
  for (let n = 0; n < 12 && /^j\d\d$/.test(here()?.hui ?? ''); n++) {
    const sc = here();
    for (const id of sc.offers?.tasks ?? []) s = walk(s, [['win', { id }], ['task', { action: 'done', id }]], content, now);
    s = walk(s, [['resolve', { exit: sc.buttons[0] }]], content, now);
  }
  return s;
}
