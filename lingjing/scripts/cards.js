// cards.js — the scene's cards. One renderer per kind Ling can Show; each
// draws only from authored content and the rules' Look, never from words the
// model wrote, so a card can't show a number the rules didn't return.

import { spiritStones } from './spirit-stones.js';
import { boardHtml } from './board.js';
import { worldPath } from './rules.js';
import { WORDS as BATTLE_WORDS, boutWords, cardFaceHtml, challengeHtml, wayLabel } from './battle-card.js';
import { GRADE_WORDS } from './fightodds.js';
import { wayLine } from './wayline.js';
import { layoutRoads } from './roadmap.js';
import { frameOf, inside, mapName, placeLabels, within } from './atlas.js';
import { shopMarkHtml, shopsById, shopTagHtml } from './shopmark.js';
import { fightMarkHtml, fightsById } from './fightmark.js';
import { inkLayerHtml, provinceLineHtml, pvState } from './inkmap.js';
import { boardDoneToday, boardWaits, herAwake, onRoad, sideLineOf, sideStep, winnable, wonWayOn } from './stage.mjs';
import { dayKey, fitValue } from './state.mjs';
import { mijingCardHtml } from './mijing.js';
import { gongkeBits, gongkeMarksHtml } from './gongke.js';
import { qianCardHtml } from './qian-card.js';
import { closeX, withCloseX } from './card-close.js';
import { PIC_WORDS } from './missing-picture.js';
import { agendaLook, agendaReady } from './rules/agenda.mjs';
import { SECLUDE_FOCI } from './seclude-facts.js';
/// 秘境探险 (rules/mijing.mjs, Look's `mijing`): its own module draws it (scripts/mijing.js).
const mijing = (card, ctx) => mijingCardHtml(card, ctx);

export const WORDS = {
  zh: {
    title: '灵境', listSep: '、', lookHead: '看', lookAt: '看看{label}', goOn: '接着', invite: '也可以直接说你想怎么做', chatHint: '你想怎么做？', xw: '修为', xwFull: '修为已满', storyGain: '剧情所得', ls: '灵石', tray: '手边的棋局', trayEmpty: '手边无局，随处走走。',
    play: '炼丹', done: '已完成', won: '丹成，待收', offered: '待做', playedToday: '今日已玩', replayShare: '今日已玩 · 只给{n}', quest: '人间功课',
    paid: '已记', due: '待做', seen: '已完成，待收', boardHint: '成对点选，八味灵草配齐即丹成。', boardDone: '丹成。', boardDoneToday: '今日丹已成 · 明日再炼', gameDoneToday: '今日已成 · 明日再来', lundaoWon: '今日论道已胜 · 明日再来', lundaoLost: '今日论道已毕 · 明日再来',
    tamed: '已收服', untamed: '未收服', beatenToday: '今日已降', rootTitle: '测灵根', mapTitle: '九州', mapWhole: '九州全图', mapLocked: '{title} · 剧情未完，地图暂不开放', unfoldNew: '地图展开', here: '此处', inBag: '在囊中', cardHeld: '已有 · 在牌组', cardKind: '牌 · 买下入牌组', boughtCard: '买下了 · 已入牌组', boughtThing: '买下了 · 入储物袋', buy: '买', sell: '卖', shelf: '货架', kanjia: '砍价', kanjiaWhich: '砍哪一件？', kanjiaDone: '今天只照价', shortBy: '还差 {n}',
    sayBuy: '买{name}', go: '去{name}', sayTask: '说说这功课：{title}', sayGate: '走向下一鼎', sayOmen: '说说今日卦象', sayCreature: '说说{name}', sayItem: '说说{name}', sayGateAbout: '说说下一鼎', sayTrib: '说说雷劫', sayRoots: '说说我的灵根', sayBoard: '说说炼丹', sayMap: '说说九州',
    choreOpen: '去 {app} 做', goWords: { qian: '去分享' }, choreHow: '怎么做：{how}', about: '问询', askHer: '问问{name}', askHerHint: '想对她说什么？留空，便请她说说', askHerEmpty: '说说看？', askSend: '问', drop: '撂 下', paysWord: '酬', nextWord: '其后', feed: '喂它{item}', offer: '献上{item}', feedNone: '囊中没有{item}', tameHint: '降了它，再献上{item}，即可收服', tameBy: '收服 · {what}', likesNone: '它喜欢{item}，囊中没有', playGame: '开局', playOn: '继续', trayQueued: '读完这段就开', asideTitle: '书先放着', asideHint: '这一页折个角，回来接着读。眼下能做的：', asideResume: '接着读', asideNone: '眼下没有能做的事，接着读吧。', asideKinds: { replay: '再玩 · {title}', gongke: '人间功课', fantong: '喂饭桶', pool: '斗 · {title}', tide: '兽潮', seclusion: '闭关', haggle: '讨价还价', duizi: '对对子', kao: '本王考考你', tale: '今日传闻', divine: '问签' }, lundaoTitle: '论道 · 稷下先生', lundaoOffer: '先生在此，以诗文会友。三句过关，今日一回。', lundaoBegin: '请先生论道', sayLundao: '请先生论道', lundaoKey: '飞花令 · 句中须有「{key}」', lundaoChain: '接「{last}」的末字', lundaoUp: '上联：{up}', lundaoMiss: '失 {n}/{max}', lundaoHow: '在对话里作答。', featRise: '突破', featHp: '气血 {a}→{b}', featMana: '灵力上限 {a}→{b}', featPower: '一击 +{n}', featHer: '{name} {a}→{b}', featChapter: '新的一回', wonOver: '收服', subdue: '降妖', bout: '比试',
    effProgress: '服下：{xw} +{n}', effProgressSplit: '服下：{xw} +{n} · {ls} +{w}（修为到顶，余下折成灵石）', effProgressFull: '你现在{xw}圆满，服下不起作用 · 破境之后再服', effLearn1: '习之：斗法时看出妖下回合的架势', effLearn2: '习之：看清妖下回合的每一招与点数', effPouch: '换上：储物袋共 {room} 格（多 {d}）', effPouchSame: '换上：储物袋还是 {room} 格，和你现在的一样大', effPouchLess: '换上：储物袋只有 {room} 格（少 {d}）', effPouchWorn: '正用着：储物袋共 {room} 格', effPouchBare: '一只储物袋，一次只用一只', effWear: '可赠银月佩戴', effLift: { atk: '她的牌攻 +{n}', hp: '她的牌气血 +{n}' }, effKey: '路上有用之物', effHeal: '斗法里服下：气血 +{n}', effMana: '斗法里服下：灵力 +{n}', effFuel: '烧炉用：开炉时添进饭桶', effNone: '可买卖的货物', effRoot: '佩之借{root}', effAtk: '器攻 +{n}', effDef: '防 +{n}', effWard: '抗{root} +{n}', effCore: '可炼{root}行本命', effCharm: '斗法时掷出，不计防抗', use: '服用', useThing: '使用', wear: '佩戴', worn: '已佩', madeFrom: '以{item}写成', artsTitle: '功法', artFrom: '{tier}可用', questBy: '{app} · {t} 完成', questWait: '{app} · {when}待做', periods: { day: '今日', week: '本周', month: '本月', once: '' },
    duelTitle: '降妖', duelHint: '轮番出手：法术相克者倍，物理不问五行，符箓不计防抗，辅助蓄势护体。气血或灵力耗尽者败。', begin: '出手', duelWon: '妖已降服。', duelLost: '败了，它退入雾中。', withdrawn: '它已隐入雾中，明日再来。', wonWait: '已胜，待收。',
    you: '你', hp: '气血', mana: '灵力', power: '战力', youFirst: '你先手', foeFirst: '它先手', barehand: '空手',
    aCast: '法术', aStrike: '物理', aCharm: '符箓', aAssist: '辅助', aFocus: '聚势', aGuard: '护体', arts: '功法',
    fStrike: '击', fCast: '法', stGather: '蓄势', stGuard: '护体', stArmor: '甲',
    lean: { hide: '厚皮', ward: '避法', quick: '迅捷', fierce: '凶猛' },
    treasureTitle: '本命法宝', treasureDoes: '器攻 {atk} · {root}法术 +{n}', treasureTop: '已至九重，再养无益。',
    treasureGrows: '随剧情与传闻而长：一段剧情终了、一则传闻了结，各长一重。',
    refine: '炼化本命', sayTreasure: '说说{name}',
    refineHint: '结丹之后，可将随身法器与一味天材地宝炼作本命。',
    refineWith: '以何物炼之', refineName: '为它取个名字', refineNameHint: '至多十二字', refineNoWeapon: '手中无器可炼：先佩一件兵器。', refineNoMaterial: '囊中没有天材地宝。',
    uncast: '今日未卜', uncastHint: '一日一卦，问今日斗法的手气。请银月三钱六掷。', cast: '起一卦', sayCast: '请银月起一卦', throwing: '起卦中……', changedTo: '之卦',
    effEven: '今日斗法无增无减', effSpell: '今日斗法，{root}法术 {n}', effSight: '看得出妖下回合的架势',
    fateTitle: '命格', fateLine: '属{zodiac} · 日主{stem}{element} · 天生亲近{element}', fateHint: '可选填。生辰只在本机推算命格：不入存档，不入对话。',
    fateSet: '定命格', fateRandom: '随机', fateSkip: '不必了', fateBad: '这一天不在历中，再看看。', fateMark: '命', fated: '命格相合',
    why: { 'no-qi': '灵力不足', 'art-used': '一战一用', 'art-needs-tier': '境界未到', 'art-no-sword': '手中无剑', 'charm-used': '一战一符', 'no-charm': '囊中无符', 'fight-over': '已分胜负', 'not-your-root': '非你灵根', 'already-guard': '已然护体', 'already-focus': '已然聚势' },
    questTitle: '月下之约', questSteps: { bell: '先寻一只银月铃。', water: '带铃到有水照月处。', ring: '此处水面有月——摇铃。', riddle: '她在等你答。' },
    questAt: '坊市在{name}', questWater: '最近的水在{name}', ringBell: '摇一摇铃', sayRing: '摇一摇铃', sayQuest: '说说月下之约',
    gateTitle: '下一鼎', opens: '开启于', gateNeed: '入{to}，须{step} · {xw} {n}', tribTitle: '雷劫', omen: '今日卦象', yinyue: '银月',
    loading: '正在展开……', offline: '灵境还没醒来。', connecting: '正在连通灵境……',
    // A Mac with no JS runtime yet (a DMG install): the engine is fetching it (rules.js runtimeWord).
    preparing: '正在准备运行环境……', runtimeFailed: '运行环境没装上，请检查网络。',
    // A save from newer rules (rules/newer.mjs): one calm screen until Linggen is updated — the rules' own words.
    newerSave: '存档来自新版 Linggen，更新后继续。',
    elite: '精英',
    // 闭关 (rules/seclusion.mjs) — the chooser, the running card, 出关.
    tamesFor: '收服{names}所需',
    boardLeave: '收手', boardLeft: '没走完，往下走了。', unkept: '这一局留不住，收起来了。', keptGroup: '收着的棋局 · {n}', boardKeep: '留着以后玩', boardClose: '不玩了', keptChip: '收着 {n}', keptPlay: '玩', keptDrop: '丢', keptAt: '{where} · {when}', toldSaid: { couplet: '原句：{a}', riddle: '谜底：{a}', chain: '接得上的：{a}' }, toldBy: '——{src}', toldOn: '往下走',
    keptWin: '已胜 · 体力回来即记上', emptyNoPlay: '体力耗尽：这局赢了也记不上。', emptyShut: '体力耗尽', waitShi: '约 {n} 时辰后', waitKe: '约 {n} 刻后',
    // 手边的棋局 (rules/tray.mjs): a game's name where the rules give none, what is left by its unit, the walk there.
    trayName: { duizi: '对对子', seclusion: '闭关', divine: '问签', errands: '执事堂差事', mijing: '秘境', chance: '机缘', fantong: '饭桶', yaoshou: '妖兽出没' },
    realmTitle: '秘境', realmRuns: '今日还剩 {n}/{cap} 趟 · 进门 {cost} 体力 · {door}', realmSpent: '今日的 {cap} 趟已尽 · 明日再来',
    trayLeft: { night: '第{n}潮', batch: '这一批 {n}/{of}', couplets: '今日 {n} 联', rounds: '今日 {n} 回', errands: '{n} 件', keys: '秘境令 ×{n}', ends: '还剩 {t}', today: '今日可用', tomorrow: '明日上山' },
    agendaAll: '全部 ›', agendaAllTip: '事 · 全部 {n} 件', agendaMain: '主线', agendaGoal: '目标 · {step}', agendaGoalBare: '目标', agendaOther: '其他', agendaServes: '{step} ↑', agendaAim: '{what} · {name}',
    trayGo: '去{name} ›', trayOpen: '开局', trayKe: '{n} 刻', trayShi: '{n} 时辰',
    // 小游戏池 (rules/pool.mjs): the 时辰 in the head, when the next three come; all played; 体力 spent.
    shichen: ['子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时'], trayHour: '{hour}', trayHourChange: '{hour} · {n} 分换一批', trayHourTip: '{next}换一批', agendaPool: '小游戏 · 玩过一局才换下一局', agendaHappen: '这个时辰的事 · {n} 分换一批', varietyPaid: '变着花样 · 第{n}种 +{p} 修为', trayPoolMark: '玩过才换',
    trayAllPlayed: '这个时辰的都玩过了 · {next}再来', trayRest: '闭关中 · 约 {n} 分钟体力回满', trayRestOut: '体力耗尽 · 闭关约 {n} 分钟回满', trayRestUp: '闭关', trayRestFeed: '喂饭桶',
    secludeOpen: '闭关', secludeTitle: '闭关', secludeHint: '选一样专心修：一门法术、修为，或本命法宝。',
    secludeRule: '按真实时间，至多{cap}小时；不足{min}小时不长；体力一路回，约{rest}小时回满。',
    secludeSpells: '法术 · 每 {h} 小时一星，至多三星', secludeProgress: '修为 · 每小时 +{n}', secludeTreasure: '本命法宝 · 每 {h} 小时长一重',
    secludePill: '服一粒{name}：时辰 ×{m}', secludeStarRule: '圆圈里是灵力。一星：灵力 −1；已是 1 的，改为威力 +1。', secludeNext: '{name} ★{from}→★{to} 还要 {h} 小时 · {what}', secludeNextCost: '灵力 {was}→{cost}', secludeNextPower: '威力 +1', secludeGo: '入关', secludeLater: '作罢', secludePick: '先选一样。',
    secludeFoci: SECLUDE_FOCI.zh,
    secludingTitle: '闭关中 · {what}', secludeGate: '洞府石门紧闭', secludeRestAt: '约 {n} 分钟体力回满', secludeRestFull: '体力已满', secludeIfNow: '此刻出关：', emergeEarly: '出关', secludeTop: '已臻圆满', secludeBarStar: '下一星：{what}', secludeBarTreasure: '下一重', secludeBarXw: '每小时修为 +{n}', secludeBarStones: '修为已满 · 每小时折灵石 +{n}', secludeProgressStones: '修为已满 · 每小时折灵石 +{n}', secludeAt: '约 {t} 成', hourUnit: '小时', secludeHours: '已闭关 {h} 小时（至多 {cap}）', secludeTooShort: '不足 {min} 小时：出关不长修行。', secludeTooShortStones: '不足 {min} 小时：出关不折灵石。',
    secludeStar: '{name} ★{from} → ★{to} · 灵力 {was}→{cost}', secludeStarLeft: '{name} 离下一星还差 {h} 小时',
    secludeArray: '聚灵阵 {level}/{top} · 可布 {holds} 块 · 今日还可布 {left} 块 · 囊中 {wallet}', secludeArrayUp: '扩阵 · {price} 灵石', secludeStonesNone: '不布', secludeStonesHalf: '布一半 · {n}', secludeStonesFull: '布满 · {n}',
    secludePreview: '布 {n} 块：约 {h} 小时吸尽，修为 +{p}；之后吐纳，每小时 +{t}', secludePreviewNone: '不布灵石：吐纳，每小时 +{t}', secludePreviewBack: '修为将满，{back} 块吸不进，出关退回', secludeStonesBack: '灵石退回 {n}',
    secludeGrowXw: '修为 +{n}', secludeGrowTreasure: '{name} {from}重 → {to}重', secludeTreasureLeft: '{name} 离下一重还差 {h} 小时',
    secludeRested: '体力回满', secludeBuzhuan: '补转：丹毒补上{n}转', secludeBuzhuanLeft: '补转：丹毒补上{n}转，还欠{left}转', secludePillTaken: '服了{name}，时辰 ×{m}',
    emergeBtn: '出关 · 领取', emergedTitle: '出关', emergedHours: '闭关 {h} 小时', emergedNone: '这一回没长什么，歇够了。', emergedClose: '收起',
    qi: '体力', qiFull: '充盈', qiHalf: '半满', qiLow: '将尽', qiEmpty: '已空', qiBackAt: '{t} 回满',
    emptyLine: '体力耗尽了。闭关，或回到现实里歇一歇——起身走走，喝口水。约 {n} 分钟回满。', emptySoon: '体力耗尽了。闭关，或回到现实里歇一歇——起身走走，喝口水，体力便回来。', awayRest: '你下线这段时间自行闭关 {n} 分钟，体力 +{x}',
    boardsStay: '坊市与交差照常。',
    signTitle: '入境先报名', signBody: '灵境记着你的修行，换台机器也接得上。', signBtn: '登录 linggen.dev',
    signWait: '等浏览器登录……', signFail: '还没登上。再试一次。',
    building: '灵境绘制中', buildingLine: '还有 {n} 幅画未成，画完即可游历。',
    bt: { title: '渡劫 · {to}', chance: '把握', base: '{to}之关', pillOff: '未带{name}', body: '身无伤势', hurt: '带伤 · 体力不足一半', seclusion: '{h} 小时内出关', seclusionOff: '{h} 小时内未闭关', her: '{name}相伴', herGifts: '{name}相伴 · 鼎赐 {n}', match: '灵根合{el}', feeds: '灵根生{el}', none: '灵根与{el}无缘', bounds: '至少 {floor}%，至多 {cap}%', risk: '失手：体力 −{st} · 修为 −{xw} · {h} 小时后再试。境界与所藏不失。', go: '渡 劫', cooling: '雷劫余威未散 · {at} 后再试', failed: '雷劫未过：体力 −{st} · 修为 −{xw}。{at} 后再试。', low: '逆天而成' },
    valueHint: '选一个，或自己写一个。', valueOwn: '自己写一个 · 至多{n}字', valueGo: '就叫这个', valueGoAs: '就叫「{v}」',

    bornHint: '只填年月日。只在本机推算灵根：不入存档，不入对话。不填也可，石头自己会看。', bornGo: '测灵根', bornSkip: '不填 · 让石头自己看', bornBad: '这一天不在历中，再看看。',
    peopleTitle: '在场', appearSkip: '跳过', herAsleep: '木牌 · 睡着',
    ledgerChip: '恩仇簿', ledgerTitle: '恩仇簿', ledgerNote: '恩也记，仇也记——打得过那天，一笔一笔地还。', ledgerNone: '簿上还是空的。', ledgerKinds: { 恩: '恩', 仇: '仇', 诺: '诺' }, ledgerSaidTo: '你对{who}说', ledgerKept: '已践', ledgerBroken: '负诺', readChip: '读原著', readTitle: '读这本书的原著小说',
    scrollLayer: '第{n}层 · {name}', scrollDaily: '今日功课：{what}',
    spentTrial: '免费额度用完了', spentMonthly: '额度用完了', spentDay: '今天的额度用完了，UTC 00:00 恢复。', spentHow: '订阅，或者用自己的模型，故事就接着走。', spentSubscribe: '订阅', spentOwn: '用自己的模型', spentAt: '订阅请到 linggen.dev', spentPhone: '用自己的模型，故事就接着走。', spentClose: '稍后',
    ...PIC_WORDS.zh,
    notDone: '这一下没成，稍后再点。', fightRefused: '这一战没记上，牌还在原处。', fightBack: '回到这一战',
    needVia: '先去{name}', roadTitle: '路上', refused: { gone: '来迟了，机缘已散', 'nothing-here': '路上已无事', 'already-taken': '已经接下了', 'already-done': '这件已经了结', 'not-posted': '今日的榜文已换', 'not-here': '不在这里', 'not-done': '还没办完', 'not-in-bag': '囊中没有', 'not-for-sale-here': '这里不卖', 'not-bought-here': '这里不收', 'no-companion': '还没有人可以佩戴它', 'in-a-fight': '斗法未完', 'in-a-board': '棋局未完', 'in-the-fight': '这件在斗法里用着', 'won-already': '已经赢过了', 'subdued-today': '今日已降', 'riddle-closed': '答错两回，这道谜明日再来', 'not-today': '今日的功课不是这件', 'unknown-place': '找不到这个地方', 'wrong-answer': '答得不对', 'not-this-step': '这一步已经过了', busy: '稍等片刻', 'bag-full': '储物袋已满，先卖或丢一样', 'xw-full': '修为圆满，破境之后再服', 'pouch-used': '这样的储物袋你已经换上了', worn: '先卸下再丢', 'story-keep': '剧情要用，先留着', 'worn-elsewhere': '一件只能戴在一处，先卸下', 'not-wearable': '这件戴不上', 'not-held': '洞府里没有这样东西', 'value-invalid': '这个名字用不了', 'not-open': '这一件还没开' }, goalTitle: '眼下要做的', goalGo: '去{name} ›', goalWork: '可做：{name} · {what}', goalBeast: '可做：{name}的{what}今日还未降', offersTitle: '可接的差事 · {place}', gearChip: '物品', deckNew: '新 {n}', deckFresh: '新', gearEmpty: '—', gearSlots: { weapon: '法器', robe: '法衣', pendant: '佩', shoes: '鞋', treasure: '本命法宝', abode: '洞府' }, gearHer: '{name}佩着', gearMe: '你', gearHerSlot: '{name} · {slot}', gearGive: '给{name} · {slot}', gearOffHer: '从{name}身上卸下', herCard: '{name}的牌 {atk}/{hp}', herRealm: '随{realm} +{atk}/+{hp}', herGift: '第{n}鼎 · {name}：{does}', gearFight: '斗法里：{what}', saveConflicts: '云端存档已覆盖此处；这里的改动另存了一份。', noOne: '查无此人。', gearPower: '主灵根一击 +{n}', gearArmor: '护体 {n}', gearWard: '抗{el} {n}', gearCharm: '{name}在手', gearLends: '借{el}', gearTo: '戴上 · {slot}', gearOff: '卸下', cardsTitle: '牌 · {n}', cardsNote: '圆圈里是出牌要的灵力。亮的是出战的十张，点一张换上或取下；小队里别人的牌由他们自己出。', cardsDealt: '圆圈里是出牌要的灵力。亮的是出战的十张，按灵根配好；结丹之后可以自己组牌。', cardsPicked: '十张都是你选的。', cardsShort: '你选了 {mine} 张，还差 {short} 张，出战时按灵根补齐（虚线）。', cardsAuto: '恢复自动', cardsHand: '在手', cardsMember: '{name}的牌，由{name}出', cardsOff: '灵根不合，修不得这门功法', bookChip: '事', mortal: '凡人', roads: '或往', roadsChip: '去往', shelfChip: '书', capSeal: '候', bookDue: '交{n}', workAt: '{name}有差事', chanceTitle: '机缘 · {place}', chanceChip: '有机缘', chanceLeft: '还剩 {t}', chanceHM: '{h} 时 {m} 分', chanceM: '{m} 分', chanceHere: '就在此处', chanceLine: '此地灵机正盛，过时不候。', chanceWhat: '那里灵机正盛，赶到便可收下，过时不候。', chanceTake: '收 下', trialTitle: '抉择', trialWon: '成了', trialLost: '失手', trialChance: '{n}% 把握', trialHard: { easy: '易', fair: '中', hard: '难' }, trialStake: { wound: '失手折体力', coin: '失手破财' }, trialHurt: '体力 −{n}', trialPoorer: '灵石 −{n}', findTitle: '拾遗', findTake: '收下 · {what}', findPass: '不取', riddleTitle: '路人问', riddlePass: '不答，赶路', bookReady: '可交 {n}', bookNone: '手上无事', kaifuTitle: '开府 · {n}/{of}', kaifuPaid: '已记', kaifuDone: '已圆满', kaifuPaidN: '已记 {n} 件', tags: { stage: '阶段', errand: '差事', once: '一次', day: '每日', week: '每周', month: '每月', ling: '令', tale: '传闻', chance: '机缘', visitor: '摊', main: '主线', board: '棋局', play: '日常', aim: '修炼' }, groupReady: '可交 · {n}', groupHeld: '已接 · {n}', groupOpen: '可接 · {n}', groupDone: '已交 {n}', kaifuHead: '开府 {n}/{of}', kaifuAll: '全部交差 · {n}', kaifuOnPhone: '在手机上做', kaifuOnMac: '在 Mac 上做', kaifuAskHer: '问问她', kaifuTalk: '跟她说', kaifuGo: '去看看', kaifuTomorrow: '还有 {n} 件 · 明日再揭一件，做了随时可交', kaifuCount: '{n}/{of}', turnedDone: '已交 ✓', book: '手上的事', take: '接 下', took: '已接下', takeErrand: '接下差事：{title}', queueMore: '还有 {n} 件', queueNext: '下一件：{what}', queueWhat: '还有：{what}', queueCap: 20, queueKinds: { handed: '所得', quest: '剧情', road: '路上', offer: '差事', duel: '斗法', tale: '传闻', lundao: '论道', board: '功课', creature: '图鉴', codex: '图鉴', meet: '图鉴', item: '货架', map: '地图', hexagram: '签', traits: '灵根', treasure: '法宝', gate: '关隘', tribulation: '天劫', building: '绘制', empty: '丹田', replay: '再试', next: '下一步', mijing: '秘境探险' }, turnIn: '交 差', giveTo: '交给{who}', closeAway: '合上', sayQuestAbout: '说说{title}', needAt: '在{name}', needHere: '就在此处', questFight: '开打',
    taleKept: '已解开 · 体力回来便记上', taleDuel: '降了{name}，此事便了', taleWhere: '{game} · {who}', taleRiddle: '点选作答', handedTitle: '交差 · {title}', handedNext: '接下来 · {title}', handedWait: '下一步 · {title} — 手上已满，了一件再去{at}接', needKinds: { subdue: '降', tame: '驯', carry: '带', visit: '到', board: '成', answer: '答', chore: '做' }, goalWait: '{title} · {opens} 开', goalOpen: '{title} · 未开', goalGate: '鼎气要{step} · {progress} 修为才受得住', goalStage: '阶段任务 · 修炼到{step}', gateShort: '还差 {n} 修为', gateGo: '去修炼', gateGoAt: '去修炼 · {name}', stageTitle: '阶段任务 · {step}', stageMet: '已圆满 · 交差领赏', stageBack: '补发 · 先前过的{n}件阶段任务（{steps}）', stageBackPaid: '灵石 +{n} 已到账', stageDone: '阶段任务 · {step}', stageWork: '{name}长修为', goalNow: '如今 {step} · {progress}/{of}', goalNowDuan: '如今 {step} {progress}/{of}', goalGrow: '功课、传闻、斗法，都长修为',
    // At the 回's cap (Look's `capped`, rules/cap.mjs; Hanli 11-03): the top bar's chip in place of the count, the goal's mark, the pill card.
    capGo: '走剧情破境 ›', capLine: '卷一至此·余修为化灵石', capIn: '圆满 · 剧情中', capGoTitle: '{xw} {progress}/{of} · {say}', capMark: '破境在此', capHere: '剧情就在此处 · {place}', effProgressCapped: '{xw}已到这一回的顶，服下不起作用 · 走剧情破了境再服',
  },
  en: {
    title: 'Lingjing', listSep: ', ', lookHead: 'Look', lookAt: 'Look at {label}', goOn: 'Go on', invite: 'Or just say what you do', chatHint: 'What do you do?', xw: 'Cultivation', xwFull: 'Cultivation full', storyGain: 'From the story', ls: 'Spirit stones', tray: 'Boards at hand', trayEmpty: 'No board at hand. Wander a while.',
    play: 'Make the pill', done: 'Done', won: 'Pill made — to collect', offered: 'To do', playedToday: 'Played today', replayShare: 'Played today · pays {n}', quest: 'Real-life practice',
    paid: 'Counted', due: 'To do', seen: 'Done — to collect', boardHint: 'Tap pairs. When all eight herbs are paired, the pill is made.', boardDone: 'The pill is made.', boardDoneToday: 'Done for today — brew again tomorrow', gameDoneToday: 'Done for today — again tomorrow', lundaoWon: 'Won for today — again tomorrow', lundaoLost: 'Done for today — again tomorrow',
    tamed: 'Won over', untamed: 'Not won over', beatenToday: 'Beaten today', rootTitle: 'The root test', mapTitle: 'The Nine Provinces', mapWhole: 'All nine provinces', mapLocked: '{title} · the story is under way; the map waits', unfoldNew: 'A new region', here: 'You', inBag: 'In your bag', cardHeld: 'Owned · in your deck', cardKind: 'Card · goes to your deck', boughtCard: 'Bought · added to your deck', boughtThing: 'Bought · in your pouch', buy: 'Buy', sell: 'Sell', shelf: 'The shelf', kanjia: 'Haggle', kanjiaWhich: 'Haggle over which?', kanjiaDone: 'List price today', shortBy: '{n} short',
    questTitle: 'The promise under the moon', questSteps: { bell: 'Find a silver-moon bell.', water: 'Carry it to water that holds a moon.', ring: 'There is a moon on this water — ring it.', riddle: 'She is waiting for your answer.' },
    questAt: 'A market at {name}', questWater: 'The nearest water is {name}', ringBell: 'Ring the bell', sayRing: 'Ring the bell', sayQuest: 'Tell me about the promise under the moon',
    gateNeed: 'To {to}: {step} · {n} {xw}', sayBuy: 'Buy {name}', go: 'Go to {name}', sayTask: 'Tell me about: {title}', sayGate: 'On to the next cauldron', sayOmen: "Tell me about today's omen", sayCreature: 'Tell me about {name}', sayItem: 'Tell me about {name}', sayGateAbout: 'Tell me about the next cauldron', sayTrib: 'Tell me about the tribulation', sayRoots: 'Tell me about my spirit roots', sayBoard: 'Tell me about alchemy', sayMap: 'Tell me about the Nine Provinces',
    choreOpen: 'Do it in {app}', goWords: { qian: 'Share' }, choreHow: 'How: {how}', about: 'Ask', askHer: 'Ask {name}', askHerHint: 'What would you like to say to her? Leave it empty and she simply talks', askHerEmpty: 'Tell me something?', askSend: 'Ask', drop: 'Put it down', paysWord: 'Pays', nextWord: 'Then', feed: 'Feed it {item}', offer: 'Offer the {item}', feedNone: 'No {item} in the bag', tameHint: 'Beat it, then offer the {item}, and it is yours', tameBy: 'Win it over · {what}', likesNone: 'It likes the {item} — none in the bag', playGame: 'Play', playOn: 'Resume', trayQueued: 'Opens after this passage', asideTitle: 'The book, set aside', asideHint: 'The page is marked; come back and read on. What you can do now:', asideResume: 'Read on', asideNone: 'Nothing to do just now. Read on.', asideKinds: { replay: 'Play again · {title}', gongke: 'Real-life practice', fantong: 'Feed the Rice Bucket', pool: 'Fight · {title}', tide: 'The beast tide', seclusion: 'Seclusion', haggle: 'Haggle', duizi: 'Couplets', kao: 'The queen quizzes you', tale: "Today's rumour", divine: 'Draw a stick' }, lundaoTitle: 'Debate · The Jixia scholar', lundaoOffer: 'The scholar meets friends with verse. Three good answers, once a day.', lundaoBegin: 'Ask the scholar to debate', sayLundao: 'Ask the scholar to debate', lundaoKey: 'A line with “{key}” in it', lundaoChain: 'A word starting with the last letter of “{last}”', lundaoUp: 'Upper line: {up}', lundaoMiss: 'missed {n}/{max}', lundaoHow: 'Answer in the chat.', featRise: 'Breakthrough', featHp: 'Life {a}→{b}', featMana: 'Force cap {a}→{b}', featPower: 'Root Strike +{n}', featHer: '{name} {a}→{b}', featChapter: 'A new chapter', wonOver: 'Won over', subdue: 'Subdue', bout: 'Bout',
    effPouch: 'Swapped in: your pouch holds {room} kinds ({d} more)', effPouchSame: 'Swapped in: still {room} kinds — the same as yours now', effPouchLess: 'Swapped in: only {room} kinds ({d} fewer)', effPouchWorn: 'In use: your pouch holds {room} kinds', effPouchBare: 'A storage pouch — one in use at a time', effProgress: 'Taken: {xw} +{n}', effProgressSplit: 'Taken: {xw} +{n} · {ls} +{w} (cultivation at its top; the rest as stones)', effProgressFull: 'Your {xw} is full — it does nothing now · take it after you break through', effLearn1: 'Learned: see the shape of the beast\'s next turn', effLearn2: 'Learned: see every move of its next turn, with numbers', effWear: 'Yinyue can wear it', effLift: { atk: 'her card +{n} attack', hp: 'her card +{n} Life' }, effKey: 'The road will want it', effHeal: 'In a fight: Life +{n}', effMana: 'In a fight: Force +{n}', effFuel: 'Fuel: add it when you fire the Rice Bucket', effNone: 'Goods to trade', effRoot: 'Worn, it lends {root}', effAtk: 'Attack +{n}', effDef: 'Guard +{n}', effWard: 'Wards {root} +{n}', effCore: 'Binds a treasure of {root}', effCharm: 'Cast in a bout: the round is won', use: 'Use', useThing: 'Use', wear: 'Wear', worn: 'worn', madeFrom: 'Written on {item}', artsTitle: 'Arts', artFrom: 'from {tier}', questBy: '{app} · done {t}', questWait: '{app} · not yet {when}', periods: { day: 'today', week: 'this week', month: 'this month', once: '' },
    duelTitle: 'Subdue', duelHint: 'Turn by turn: a spell doubles into what it overcomes, a strike asks no element, a talisman ignores armour, a support card gathers or guards. Life or Force out and you lose.', begin: 'Begin', duelWon: 'Subdued.', duelLost: 'Lost — it withdraws into the mist.', withdrawn: 'It has withdrawn into the mist; come back tomorrow.', wonWait: 'Won — to collect.',
    you: 'You', hp: 'Life', mana: 'Force', power: 'Might', youFirst: 'you move first', foeFirst: 'it moves first', barehand: 'bare-handed',
    aCast: 'Spell', aStrike: 'Strike', aCharm: 'Talisman', aAssist: 'Ready', aFocus: 'Gather', aGuard: 'Guard', arts: 'Arts',
    fStrike: 'strikes', fCast: ' spell', stGather: 'gathering', stGuard: 'guarded', stArmor: 'armoured',
    lean: { hide: 'thick-hided', ward: 'warded', quick: 'quick', fierce: 'fierce' },
    treasureTitle: 'Bound treasure', treasureDoes: 'Strikes for {atk} · {root} spells +{n}', treasureTop: 'At its ninth. Nothing more will grow.',
    treasureGrows: 'It grows with the story: one layer for each part of the story ended and each rumor finished.',
    refine: 'Bind a treasure', sayTreasure: 'Tell me about {name}',
    refineHint: 'Past the Core, a carried weapon and one material of the five can be bound into a treasure of your own.',
    refineWith: 'Bind it with', refineName: 'Name it', refineNameHint: 'up to 12 characters', refineNoWeapon: 'Nothing in hand to bind: wear a weapon first.', refineNoMaterial: 'No material of the five in the bag.',
    uncast: 'Not yet cast today', uncastHint: "One reading a day: today's luck in a fight. Yinyue throws three coins, six times.", cast: 'Cast the coins', sayCast: 'Yinyue, cast the coins for me', throwing: 'Casting…', changedTo: 'Changing to',
    effEven: 'Fights today: no gain, no loss', effSpell: 'Fights today: {root} spells {n}', effSight: "you read the beast's next move",
    fateTitle: 'Birth sign', fateLine: 'Year of the {zodiac} · day master {stem} ({element}) · at home in {element}', fateHint: 'Optional. Your birthday is read on this Mac only — never saved, never sent to the chat.',
    fateSet: 'Set my birth sign', fateRandom: 'Random', fateSkip: 'Not now', fateBad: 'That day is not in the calendar — look again.', fateMark: 'sign', fated: 'your sign agrees',
    why: { 'no-qi': 'not enough Force', 'art-used': 'once a fight', 'art-needs-tier': 'realm too low', 'art-no-sword': 'no weapon in hand', 'charm-used': 'one a fight', 'no-charm': 'none in the bag', 'fight-over': 'decided', 'not-your-root': 'not your root', 'already-guard': 'already guarding', 'already-focus': 'already gathered' },
    gateTitle: 'The next cauldron', opens: 'Opens', tribTitle: 'The heavenly tribulation', omen: "Today's omen", yinyue: 'Yinyue',
    loading: 'Unfolding…', offline: 'Lingjing has not woken yet.', connecting: 'Reaching Lingjing…',
    preparing: 'Preparing the runtime…', runtimeFailed: 'The runtime did not install. Check the network.',
    newerSave: 'This save is from a newer Linggen. Update to continue.',
    elite: 'Elite',
    tamesFor: 'Wins over {names}',
    boardLeave: 'Put down', boardLeft: 'Left unfinished — on you go.', unkept: 'This one cannot be kept; it is put away.', keptGroup: 'Kept for later · {n}', boardKeep: 'Keep for later', boardClose: 'Put it away', keptChip: 'Kept {n}', keptPlay: 'Play', keptDrop: 'Drop', keptAt: '{where} · {when}', toldSaid: { couplet: 'The original: {a}', riddle: 'The answer: {a}', chain: 'One that follows: {a}' }, toldBy: ' — {src}', toldOn: 'Go on',
    keptWin: 'Won — counted once stamina is back', emptyNoPlay: 'Stamina spent: a win here would not count yet.', emptyShut: 'Stamina spent', waitShi: 'back in about {n} h', waitKe: 'back in about {n} min',
    trayName: { duizi: 'Couplets', seclusion: 'Seclusion', divine: 'Draw a stick', errands: "Stewards' errands", mijing: 'The hidden realm', chance: 'A chance', fantong: 'Rice Bucket', yaoshou: 'Beasts about' },
    realmTitle: 'Hidden realm', realmRuns: '{n} of {cap} runs left today · {cost} stamina at the door · {door}', realmSpent: "Today's {cap} runs are spent — tomorrow",
    trayLeft: { night: 'tide {n}', batch: 'this batch {n}/{of}', couplets: '{n} today', rounds: '{n} rounds today', errands: '{n} waiting', keys: 'keys ×{n}', ends: '{t} left', today: 'open today', tomorrow: 'up tomorrow' },
    agendaAll: 'All ›', agendaAllTip: 'Tasks · all {n}', agendaMain: 'Story', agendaGoal: 'Goal · {step}', agendaGoalBare: 'Goal', agendaOther: 'Other', agendaServes: '{step} ↑', agendaAim: '{what} · {name}',
    trayGo: 'Go to {name} ›', trayOpen: 'Play', trayKe: '{n} min', trayShi: '{n} h',
    shichen: ['Rat hour', 'Ox hour', 'Tiger hour', 'Hare hour', 'Dragon hour', 'Snake hour', 'Horse hour', 'Goat hour', 'Monkey hour', 'Rooster hour', 'Dog hour', 'Boar hour'], trayHour: '{hour}', trayHourChange: '{hour} · new in {n} min', trayHourTip: 'New three at {next}', agendaPool: 'Small games · the next once this one is played', agendaHappen: 'This hour · new in {n} min', varietyPaid: 'Variety · kind {n} +{p}', trayPoolMark: 'next once played',
    trayAllPlayed: "All of this hour's played · back at {next}", trayRest: 'In seclusion · stamina full in about {n} min', trayRestOut: 'Stamina spent · seclusion fills it in about {n} min', trayRestUp: 'Seclude', trayRestFeed: 'Feed the Rice Bucket',
    secludeOpen: 'Seclusion', secludeTitle: 'Seclusion', secludeHint: 'Pick one thing to work on: a spell, cultivation, or your treasure.',
    secludeRule: 'Real hours count, up to {cap}; under {min}, nothing grows. Stamina comes back all along, full in about {rest} h.',
    secludeSpells: 'Spells · a star every {h} h, up to three', secludeProgress: 'Cultivation · +{n} an hour', secludeTreasure: 'Treasure · a layer every {h} h',
    secludePill: 'Take a {name}: hours ×{m}', secludeStarRule: 'The circle is Force. A star: Force −1; at 1 already, power +1.', secludeNext: '{name} ★{from}→★{to} in {h} h · {what}', secludeNextCost: 'Force {was}→{cost}', secludeNextPower: 'power +1', secludeGo: 'Go in', secludeLater: 'Not now', secludePick: 'Pick one first.',
    secludeFoci: SECLUDE_FOCI.en,
    secludingTitle: 'In seclusion · {what}', secludeGate: 'The cave gate, shut', secludeRestAt: 'stamina full in about {n} min', secludeRestFull: 'Stamina full', secludeIfNow: 'Out now:', emergeEarly: 'Come out', secludeTop: 'At the top', secludeBarStar: 'Next star: {what}', secludeBarTreasure: 'Next layer', secludeBarXw: 'Cultivation +{n} an hour', secludeBarStones: 'Cultivation full · +{n} stones an hour', secludeProgressStones: 'Cultivation full · +{n} stones an hour', secludeAt: 'ready ~{t}', hourUnit: 'h', secludeHours: '{h} h in (up to {cap})', secludeTooShort: 'Under {min} h: coming out grows nothing.', secludeTooShortStones: 'Under {min} h: coming out turns nothing to stones.',
    secludeStar: '{name} ★{from} → ★{to} · Force {was}→{cost}', secludeStarLeft: '{name}: {h} h to the next star',
    secludeArray: 'Spirit array {level}/{top} · holds {holds} · {left} more today · {wallet} in the purse', secludeArrayUp: 'Widen the array · {price} stones', secludeStonesNone: 'None', secludeStonesHalf: 'Half · {n}', secludeStonesFull: 'Full · {n}',
    secludePreview: 'Lay {n}: drawn in about {h} h, cultivation +{p}; then breathing, +{t} an hour', secludePreviewNone: 'No stones: breathing, +{t} an hour', secludePreviewBack: 'The bar is nearly full: {back} will not be drawn and come back', secludeStonesBack: 'Stones back {n}',
    secludeGrowXw: 'Cultivation +{n}', secludeGrowTreasure: '{name} layer {from} → {to}', secludeTreasureLeft: '{name}: {h} h to the next layer',
    secludeRested: 'Stamina full', secludeBuzhuan: 'Turns made up: {n} of the pill poison', secludeBuzhuanLeft: 'Turns made up: {n} of the pill poison, {left} still owed', secludePillTaken: 'Took a {name}: hours ×{m}',
    emergeBtn: 'Come out · Collect', emergedTitle: 'Out of seclusion', emergedHours: '{h} h in seclusion', emergedNone: 'Nothing grew this time; you are rested.', emergedClose: 'Put away',
    qi: 'Stamina', qiFull: 'full', qiHalf: 'half', qiLow: 'low', qiEmpty: 'empty', qiBackAt: 'full at {t}',
    emptyLine: 'Your stamina is spent. Go into seclusion, or step back into the real world for a while — stand up, walk, drink some water. Full again in about {n} min.', emptySoon: 'Your stamina is spent. Go into seclusion, or step back into the real world for a while — stand up, walk, drink some water; it comes back.', awayRest: 'While you were away you sat in seclusion for {n} min: stamina +{x}',
    boardsStay: 'The market and handing in still work.',
    signTitle: 'Sign in to enter', signBody: 'Lingjing keeps your game with your account — pick it up on any machine.', signBtn: 'Sign in to linggen.dev',
    signWait: 'Waiting for the browser…', signFail: 'Not signed in yet. Try again.',
    building: 'Painting the world', buildingLine: '{n} to paint — the world opens when the last is done.',
    bt: { title: 'Tribulation · {to}', chance: 'chance', base: 'The gate of {to}', pillOff: 'No {name}', body: 'Unhurt', hurt: 'Hurt · stamina under half', seclusion: 'Out of seclusion within {h} h', seclusionOff: 'No seclusion within {h} h', her: '{name} beside you', herGifts: '{name} beside you · {n} gifts', match: 'Roots match {el}', feeds: 'Roots feed {el}', none: 'Roots do not touch {el}', bounds: 'At least {floor}%, at most {cap}%', risk: 'If it fails: Stamina −{st} · cultivation −{xw} · again in {h} h. The realm and what you hold are kept.', go: 'Face the lightning', cooling: 'The lightning still runs in you · again after {at}', failed: 'The tribulation threw you back: Stamina −{st} · cultivation −{xw}. Again after {at}.', low: 'Against the odds' },
    valueHint: 'Pick one, or write your own.', valueOwn: 'Your own · up to {n} characters', valueGo: 'Take this name', valueGoAs: 'Be called {v}',

    bornHint: 'Year, month and day only. Read on this machine for the roots — never saved, never said in the chat. Or leave it: the stone will look for itself.', bornGo: 'Test my roots', bornSkip: 'Leave it · let the stone look', bornBad: 'That day is not in the calendar — look again.',
    peopleTitle: 'Here', appearSkip: 'Skip', herAsleep: 'The tablet · asleep',
    ledgerChip: 'Ledger', ledgerTitle: 'The ledger of debts', ledgerNote: 'Kindness written, wrongs written — paid back one by one, the day you can.', ledgerNone: 'Nothing written yet.', ledgerKinds: { 恩: 'owed', 仇: 'wronged', 诺: 'vow' }, ledgerSaidTo: 'you said to {who}', ledgerKept: 'kept', ledgerBroken: 'broken', readChip: 'Read the novel', readTitle: 'Read the novel this game is told from',
    scrollLayer: 'Layer {n} · {name}', scrollDaily: "Today's practice: {what}",
    spentTrial: 'Your free allowance is used up', spentMonthly: 'Your allowance is used up', spentDay: 'Today\'s allowance is used up — back at 00:00 UTC.', spentHow: 'Subscribe, or use your own model, and the story goes on.', spentSubscribe: 'Subscribe', spentOwn: 'Use your own model', spentAt: 'Subscribe at linggen.dev', spentPhone: 'Use your own model, and the story goes on.', spentClose: 'Later',
    ...PIC_WORDS.en,
    notDone: 'That did not go through — tap again in a moment.', fightRefused: 'This fight was not recorded; its card is still here.', fightBack: 'Back to this fight',
    needVia: 'by way of {name}', roadTitle: 'On the road', refused: { gone: 'Too late — it is gone', 'nothing-here': 'Nothing on the road now', 'already-taken': 'Already taken', 'already-done': 'Already done', 'not-posted': "Today's notice has changed", 'not-here': 'Not here', 'not-done': 'Not done yet', 'not-in-bag': 'Not in the bag', 'not-for-sale-here': 'Not sold here', 'not-bought-here': 'Not bought here', 'no-companion': 'No one to wear it yet', 'in-a-fight': 'A fight is still open', 'in-a-board': 'A board is still open', 'in-the-fight': 'That is in use in the fight', 'won-already': 'Already won', 'subdued-today': 'Beaten today', 'riddle-closed': 'Missed twice — try it again tomorrow', 'not-today': "Not today's chore", 'unknown-place': 'No such place', 'wrong-answer': 'Not that one', 'not-this-step': 'That step has passed', busy: 'One moment', 'bag-full': 'The pouch is full — sell or drop something first', 'xw-full': 'Cultivation is full — take it after you break through', 'pouch-used': 'You already carry a pouch like that', worn: 'Take it off first', 'story-keep': 'The story needs it — keep it', 'worn-elsewhere': 'One thing is worn in one place — take it off first', 'not-wearable': 'That cannot be worn', 'not-held': 'Nothing like that waits at the abode', 'value-invalid': 'That name will not do', 'not-open': 'Not open yet' }, goalTitle: 'What waits', goalGo: 'Go to {name} ›', goalWork: 'To do: {name} · {what}', goalBeast: 'To do: {what} at {name}, not yet met today', offersTitle: 'Errands to take · {place}', gearChip: 'Items', deckNew: '{n} new', deckFresh: 'new', gearEmpty: '—', gearSlots: { weapon: 'Weapon', robe: 'Robe', pendant: 'Pendant', shoes: 'Shoes', treasure: 'Treasure', abode: 'the abode' }, gearHer: '{name} wears', gearMe: 'You', gearHerSlot: '{name} · {slot}', gearGive: 'Give {name} · {slot}', gearOffHer: 'Take it off {name}', herCard: "{name}'s card {atk}/{hp}", herRealm: 'grown with {realm} +{atk}/+{hp}', herGift: 'Cauldron {n} · {name}: {does}', gearFight: 'In a fight: {what}', saveConflicts: 'The cloud save replaced this one; changes made here were kept as a copy.', noOne: 'No one answers.', gearPower: 'Root Strike +{n}', gearArmor: 'Shield {n}', gearWard: 'wards {el} {n}', gearCharm: '{name} in hand', gearLends: 'lends {el}', gearTo: 'Wear · {slot}', gearOff: 'Take off', cardsTitle: 'Cards · {n}', cardsNote: 'The circle is the Force a card costs. Lit: the ten you fight with — tap one to put it in or take it out; a party member\'s card is theirs to play.', cardsDealt: 'The circle is the Force a card costs. Lit: the ten you fight with, dealt by your roots; from the Core on you pick your own.', cardsPicked: 'All ten are yours.', cardsShort: '{mine} picked; {short} more are filled by your roots when you fight (dashed).', cardsAuto: 'Let the roots choose', cardsHand: 'in hand', cardsMember: "{name}'s — {name} plays it", cardsOff: 'a spell of a root you lack', bookChip: 'Tasks', mortal: 'Mortal', roads: 'Or on to', roadsChip: 'Go to', shelfChip: 'Books', capSeal: 'wait', bookDue: '{n} due', workAt: 'Work to be had at {name}', chanceTitle: 'A chance · {place}', chanceChip: 'a chance', chanceLeft: '{t} left', chanceHM: '{h}h {m}m', chanceM: '{m}m', chanceHere: 'right here', chanceLine: 'Something is stirring here — it will not wait.', chanceWhat: 'Something stirs there — reach it in time and it is yours.', chanceTake: 'Take it', trialTitle: 'A choice', trialWon: 'done', trialLost: 'it went wrong', trialChance: '{n}% likely', trialHard: { easy: 'easy', fair: 'fair', hard: 'hard' }, trialStake: { wound: 'failing costs stamina', coin: 'failing costs coin' }, trialHurt: 'Stamina −{n}', trialPoorer: 'Stones −{n}', findTitle: 'By the road', findTake: 'Take it · {what}', findPass: 'Leave it', riddleTitle: 'A traveller asks', riddlePass: 'Walk on', bookReady: '{n} to hand in', bookNone: 'Nothing in hand', kaifuTitle: 'Setting up · {n}/{of}', kaifuPaid: 'counted', kaifuDone: 'complete', kaifuPaidN: '{n} counted', tags: { stage: 'Stage', errand: 'Errand', once: 'Once', day: 'Daily', week: 'Weekly', month: 'Monthly', ling: 'Pass', tale: 'Rumor', chance: 'Chance', visitor: 'Stall', main: 'Story', board: 'Board', play: 'Daily', aim: 'Train' }, groupReady: 'To hand in · {n}', groupHeld: 'In hand · {n}', groupOpen: 'To take · {n}', groupDone: 'Handed in {n}', kaifuHead: 'Setting up {n}/{of}', kaifuAll: 'Hand in all · {n}', kaifuOnPhone: 'Do it on your phone', kaifuOnMac: 'Do it on the Mac', kaifuAskHer: 'Ask her', kaifuTalk: 'Talk to her', kaifuGo: 'Open it', kaifuTomorrow: '{n} more · one more shows tomorrow; hand in any done', kaifuCount: '{n}/{of}', turnedDone: 'Handed in ✓', book: 'In hand', take: 'Take it', took: 'Taken', takeErrand: 'Take the errand: {title}', queueMore: '{n} more', queueNext: 'Next: {what}', queueWhat: 'Next: {what}', queueCap: 28, queueKinds: { handed: 'Spoils', quest: 'The story', road: 'On the road', offer: 'Errand', duel: 'A fight', tale: 'Rumor', lundao: 'Debate', board: 'Practice', creature: 'Codex', codex: 'Codex', meet: 'Codex', item: 'Wares', map: 'Map', hexagram: 'Stick', traits: 'Roots', treasure: 'Treasure', gate: 'Pass', tribulation: 'Tribulation', building: 'Painting', empty: 'Dantian', replay: 'Again', next: 'Next', mijing: 'Realm run' }, turnIn: 'Hand it in', giveTo: 'For {who}', closeAway: 'Close', sayQuestAbout: 'Tell me about {title}', needAt: 'at {name}', needHere: 'right here', questFight: 'Fight',
    taleKept: 'Solved · counted once your stamina is back', taleDuel: 'Subdue {name} and it is done', taleWhere: '{game} · {who}', taleRiddle: 'Tap an answer', handedTitle: 'Handed in · {title}', handedNext: 'Next · {title}', handedWait: 'Next · {title} — your hands are full; finish one, then take it at {at}', needKinds: { subdue: 'subdue', tame: 'tame', carry: 'carry', visit: 'reach', board: 'finish', answer: 'answer', chore: 'do' }, goalWait: '{title} · opens {opens}', goalOpen: '{title} · not open yet', goalGate: 'The cauldron asks {step} · {progress} cultivation', goalStage: 'Stage quest · cultivate to {step}', gateShort: '{n} cultivation to go', gateGo: 'Go cultivate', gateGoAt: 'Cultivate · {name}', stageTitle: 'Stage quest · {step}', stageMet: 'Full · hand it in', stageBack: 'Back pay · {n} stage quests passed before ({steps})', stageBackPaid: '+{n} spirit stones, already paid', stageDone: 'Stage quest · {step}', stageWork: 'cultivation at {name}', goalNow: 'Now {step} · {progress}/{of}', goalNowDuan: 'Now {step} {progress}/{of}', goalGrow: 'Practice, rumors and fights all raise it',
    capGo: 'Story next ›', capLine: 'Book 1 ends · extra to stones', capIn: 'Full · in the story', capGoTitle: '{xw} {progress}/{of} · {say}', capMark: 'your breakthrough is here', capHere: 'The story is right here · {place}', effProgressCapped: "{xw} is at this chapter's top — it does nothing now · follow the story, take it after you break through",
  },
};
// The AI mini-games' words (aigames-cards.js), in both languages.
Object.assign(WORDS.zh, AI_WORDS.zh);
Object.assign(WORDS.en, AI_WORDS.en);
Object.assign(WORDS.zh.queueKinds, { duizi: '对对子' });
Object.assign(WORDS.en.queueKinds, { duizi: 'Couplets' });

export { esc } from './esc.js';
import { esc } from './esc.js';
import { forInput } from './games/kit/device.js';
import { codexCompactHtml, codexHtml } from './codex.js';
import { bookPlace, choicesUp, logLinkHtml, playing, toldSoFar } from './dialogue.js';
import { TURNED_MS, turnedPays } from './turned.js';
import { choicesStand } from './queue.js';
import { AI_WORDS, duizi } from './aigames-cards.js';
import { mountHostHtml, mountOnly } from './beat-host.js';
import { frameHtml, outHtml, restartHtml, restartOf, timedOf, tallOf, tallStyle, toolHtml } from './games/shell.js';
import { nudgeLineOf } from './games/nudge.js';

/// A system the story has not reached yet (Look's `locked`, rules/locks.mjs): its chip, bar and buttons are not drawn at all.
export const isShut = (look, system) => (look?.locked ?? []).includes(system);
const shut = isShut;
const pick = (pair, lang) => (pair ? pair[lang] ?? pair.zh : '');

const ELEMENTS = ['metal', 'wood', 'water', 'fire', 'earth'];

/// A tap on the stage is a word to Ling — the player's own line in the chat,
/// never a change the page makes itself. `data-say` carries the line.
export const say = (tpl, fill) => tpl.replace(/\{(\w+)\}/g, (_, k) => fill[k] ?? '');

/* The footer's line for what waits, when nothing on the stage needs a tap (Hanli, 2026-10-14):
   it names the next thing — its own name and its kind (「还有：蠪侄 · 图鉴」) — and "+N" for the
   rest, never only a count. Within `queueCap` characters, the arrow aside; a long name is cut. */
export function waitingLine({ name = '', kind = '', more = 0 }, words) {
  const plus = more > 0 ? ` +${more}` : '';
  const cap = words.queueCap ?? 20;
  const line = (what) => say(words.queueWhat, { what }) + plus;
  const join = (n) => (n && kind ? `${n} · ${kind}` : n || kind);
  let n = [...(name ?? '')];
  while (n.length > 1 && [...line(join(n.join('')))].length > cap) n = n.slice(0, -1);
  const cut = n.join('') !== (name ?? '') ? `${n.slice(0, -1).join('')}…` : n.join('');
  return line(join(cut));
}
const sayAttr = (line) => `data-say="${esc(line)}"`;
/// 去X is the page's own walk (his, 2026-09-24): `data-go` carries the
/// place's id and the page calls Move itself — no word to Ling.
const goAttr = (id) => `data-go="${esc(id)}"`;
/// The card's own buttons: every card on the stage has at least one — a
/// word to Ling about what it is (his rule, 2026-09-16). `disabled` carries
/// a reason as its title.
/* 问询 is the one word that costs a model turn: a tap sends its line
   (「说说夫诸」) to the chat as it is (his, 2026-10-15 — 问询不必用户输入了;
   the ask bar of 2026-09-21 is kept only for 问问银月). */
const askAttr = (line) => `data-ask="${esc(line)}"`;
const acts = (items) => `<div class="acts">${items.filter(Boolean).map((a) => (a.do ? doBtn(a.label, a.do, a.id) : a.leave ? `<button class="act quiet" data-board-leave="${esc(a.leave)}">${esc(a.label)}</button>` :
  a.g ? `<button class="act ask" data-g="${esc(a.g)}" data-gfor="${esc(a.gfor)}">${esc(a.label)}</button>` :
  `<button class="act ${a.ask ? 'ask' : 'say'}" ${a.ask ? askAttr(a.say) : sayAttr(a.say)}${a.disabled ? ` disabled title="${esc(a.disabled)}"` : ''}>${esc(a.label)}</button>`)).join('')}</div>`;

/// A tap that only changes the save — 接下 · 交差 · 买 · 卖 · 服用 · 佩戴. The page
/// calls the rules itself and nothing goes to the chat: Ling reads the save on
/// her next Look (his, 2026-09-22: 只有必要的时候, 让agent说话).
const doBtn = (label, action, id, disabled = false) =>
  `<button class="act do" data-do="${esc(action)}" data-id="${esc(id)}"${disabled ? ' disabled' : ''}>${esc(label)}</button>`;

/// Her last line in a reply: `**银月：**…` / `**Yinyue:** …`, plain.
export function yinyueLine(text) {
  const names = [WORDS.zh.yinyue, WORDS.en.yinyue].join('|');
  const said = [...String(text ?? '').matchAll(new RegExp(`\\*{0,2}(?:${names})\\s*[：:]\\s*\\*{0,2}\\s*(.+)`, 'g'))];
  const line = said.at(-1)?.[1]?.replace(/[*_`]/g, '').trim();
  return line || null;
}

/// A Chinese name with its pinyin over each character (夔 → kuí), so a rare
/// 山海经 name can be read aloud. Without one syllable a character, the
/// name alone.
export function spoken(name, pinyin) {
  const chars = [...String(name ?? '')];
  const syllables = String(pinyin ?? '').trim().split(/\s+/).filter(Boolean);
  if (!syllables.length || syllables.length !== chars.length) return esc(name);
  // One ruby per character: a long syllable (shuāng) widens its own character and
  // never runs into the next one's (seen live on 冰夷双龙's card, 2026-09-30).
  return `<span class="pyname">${chars.map((ch, i) => `<ruby class="py">${esc(ch)}<rt>${esc(syllables[i])}</rt></ruby>`).join('')}</span>`;
}

/// Beaten in a fight today at its haunt: 降 but not 收 — it withdrew, it did not join.
const beatenToday = (ctx, id) => { const e = ctx.look.place?.encounter; return Boolean(e && e.creature.id === id && e.won); };

function creature(card, ctx) {
  const c = ctx.content.creatures.find((x) => x.id === card.id);
  if (!c) return '';
  const tamed = (ctx.look.cast || []).some((b) => b.id === c.id);
  const art = c.art
    ? `<img class="illus" src="${esc(worldPath(c.dir ?? ctx.look.world.dir, c.art))}" alt="${esc(pick(c.name, ctx.lang))}">`
    : `<div class="illus unpainted">${esc(pick(c.look, ctx.lang))}</div>`;
  const name = pick(c.name, ctx.lang);
  const title = ctx.lang === 'zh' ? spoken(name, c.pinyin) : esc(name);
  return `<div class="card creature${tamed ? ' tamed' : ''}">
    ${art}
    ${c.art && c.art_caption ? `<div class="artcap">${esc(pick(c.art_caption, ctx.lang))}</div>` : ''}
    <div class="crow"><div class="seal">${esc(c.name.zh)}</div><div>
      <div class="cardtitle">${title}</div>
      <div class="src">${esc(pick(c.source, ctx.lang))}</div>
      ${seenLine(c, ctx)}<q>${esc(pick(c.quote, ctx.lang))}</q>
      <span class="chip">${esc(ctx.words[tamed ? 'tamed' : beatenToday(ctx, c.id) ? 'beatenToday' : 'untamed'])}</span>
    </div></div>${tameAct(c.id, ctx)}${acts([{ label: ctx.words.about, ask: true, say: say(ctx.words.sayCreature, { name }) }])}</div>`;
}
/// A beast whose first sight has played (creatures.json `appear`, Look's
/// `appeared`): later meetings keep one line of it on the card.
function seenLine(c, ctx) {
  const lines = c.appear?.[ctx.lang] ?? c.appear?.zh;
  if (!lines?.length || !(ctx.look?.appeared ?? []).includes(c.id)) return '';
  return `<div class="appearline small dim">${esc(lines[0])}</div>`;
}

/* 收服 on the creature's card, once it is beaten here (先降后收): 献上X (a
   thing) or 喂它X (food) — the page's own Tame. Without X in the bag, the
   button stands disabled and says what it likes. Won over: the chip says
   已收服, and there is no button. */
function tameAct(id, ctx) {
  const e = ctx.look.place?.encounter;
  if (e?.creature?.id !== id || !winnable(e)) return '';
  const w = ctx.words, item = e.likes.name;
  if (!e.likes.held) return `<div class="acts"><button class="act tame" data-tame="${esc(id)}" disabled>${esc(say(w.likesNone, { item }))}</button></div>`;
  const what = say(e.likes.fed !== false ? w.feed : w.offer, { item });
  return `<div class="acts"><button class="act tame" data-tame="${esc(id)}">${esc(say(w.tameBy, { what }))}</button></div>`;
}

/// 五行杂灵根: all five lit but faint, the one that leads (the stone's
/// brightest colour, from the 生辰) at full; skipped, five even.
function traits(card, ctx) {
  const lit = new Set(ctx.look.traits?.ids || []), main = ctx.look.traits?.main ?? null, weak = lit.size === 5;
  const els = ELEMENTS.map((id) => {
    const e = ctx.content.traits.elements[id];
    const small = ctx.lang === 'en' ? `<small>${esc(e.en)}</small>` : '';
    return `<div class="root ${id}${lit.has(id) ? ' lit' : ''}${main === id ? ' main' : ''}"><b>${esc(e.zh)}</b>${small}</div>`;
  });
  const result = ctx.look.traits ? `<div class="rootres">${esc(ctx.look.traits.name)}</div>` : '';
  // The arts learned, each with what it does; greyed until its realm.
  const arts = (ctx.look.arts || []).map((a) => `<div class="artrow${a.ready ? '' : ' dim'}"><b>${esc(a.name)}</b> <span class="small">${esc(a.about)}</span>${a.ready ? '' : ` <span class="chip">${esc(say(ctx.words.artFrom, { tier: a.tier.name }))}</span>`}</div>`);
  const artsHtml = arts.length ? `<div class="cardtitle arts">${esc(ctx.look.words?.arts ?? ctx.words.artsTitle)}</div>${arts.join('')}` : '';
  return `<div class="card"><div class="cardtitle">${esc(ctx.words.rootTitle)}</div><div class="roots${weak ? ' weak' : ''}">${els.join('')}</div>${result}${artsHtml}${acts([{ label: ctx.words.about, ask: true, say: ctx.words.sayRoots }])}</div>`;
}

function map(card, ctx) {
  if (ctx.look.world?.made) return roadMap(ctx);
  if (ctx.look.world?.atlas) return atlasMap(ctx);
  return `<div class="card"><div class="cardtitle">${esc(ctx.words.mapTitle)}</div>${placesHtml(ctx)}${acts([{ label: ctx.words.about, ask: true, say: ctx.words.sayMap }])}</div>`;
}

/// The world map: the 禹贡 plate with the game's own names over it. Up close
/// on the player's province by default, its places as points — no lines, a
/// road is not straight (his rule, 2026-09-17) — or all nine provinces at a
/// tap. Where a point stands is the place's authored `map`; here, a road
/// away and beyond the tier are Look's.
/// 主线 · 人物线 · 杂务 on the map (design.md § 剧情 × 开放世界): the thread each place holds, read
/// from Look alone — the goal line's place gold, an errand in hand where its next count is met
/// silver or grey. One colour a place, the strongest.
const THREAD_RANK = { main: 3, person: 2, chore: 1 };
export function threadsAt(look) {
  const out = {};
  const mark = (id, t) => { if (id && t && (THREAD_RANK[t] ?? 0) > (THREAD_RANK[out[id]] ?? 0)) out[id] = t; };
  for (const q of look?.book ?? []) if (!q.chore && q.id !== 'tale') mark(q.where?.id, q.thread ?? 'chore');
  mark(look?.waypoint?.place?.id, 'main');
  return out;
}

function atlasMap(ctx) {
  const { atlas, dir } = ctx.look.world;
  const place = ctx.look.place;
  const own = place?.province?.id;
  const points = (place?.places ?? []).filter((p) => p.map);
  const view = ctx.mapView ?? 'province';
  const whole = view === 'world' || !points.length;
  // Another province up close: its places from the atlas verb, all alike —
  // the player is not there, so none is here or a road away.
  const other = !whole && view !== 'province' && view !== own ? ctx.atlas?.[view] : null;
  const shown = other ? other.places : points;
  const frame = whole ? { x: 0, y: 0, w: 1, h: 1 } : frameOf(shown.map((p) => p.map), atlas.aspect);
  const pos = (at) => { const { left, top } = within(frame, at); return `left:${left.toFixed(2)}%;top:${top.toFixed(2)}%`; };
  const names = Object.fromEntries(Object.keys(atlas.provinces).map((id) => [id, ctx.content?.dictionary?.provinces?.[id]?.[ctx.lang] ?? id]));
  // 鼎归 · 地图晕开: the 九州 in ink as the rules read the save (inkmap.js), the plain picture until it is loaded.
  const inked = ctx.ink && ctx.inkGeo ? inkLayerHtml(ctx.inkGeo, ctx.ink, frame, { names, labels: atlas.provinces, lang: ctx.lang, paint: ctx.ink.paint ? { href: worldPath(dir, ctx.ink.paint) } : null }) : '';
  const img = inked || `<img src="${esc(worldPath(dir, atlas.file))}" alt="" style="width:${(100 / frame.w).toFixed(2)}%;left:${(-frame.x / frame.w * 100).toFixed(2)}%;top:${(-frame.y / frame.h * 100).toFixed(2)}%">`;
  const provinceName = (id) => (ctx.lang === 'en' ? ctx.content.dictionary.provinces[id]?.en ?? id : id);
  const hasPlaces = (id) => id === own || ctx.atlas?.[id]?.places?.some((p) => !p.closed);
  // A province the chapter's map keeps shut stands in mist (his, 2026-09-29: 地图分步打开).
  const misted = (id) => (ctx.ink ? id !== own && ctx.ink.provinces?.[id]?.state === 'mist' : id !== own && (ctx.atlas?.[id]?.places?.length ?? 0) > 0 && !hasPlaces(id));
  const provinces = Object.entries(atlas.provinces)
    .filter(([, at]) => inside(frame, at))
    .map(([id, at]) => {
      const cls = `pv${id === own ? ' here' : ''}${misted(id) ? ' mist' : ''}${pvState(ctx.ink, id)}`;
      // With the ink map, a tap on a province says its line (and its 鼎's, once home).
      if (whole && ctx.ink) return `<button class="${cls}" data-map-pv="${esc(id)}" style="${pos(at)}">${esc(provinceName(id))}</button>`;
      // On the whole map a province with places opens up close.
      return whole && hasPlaces(id)
        ? `<button class="${cls}" data-mapview="${id === own ? 'province' : esc(id)}" style="${pos(at)}">${esc(provinceName(id))}</button>`
        : `<span class="${cls}" style="${pos(at)}">${esc(provinceName(id))}</span>`;
    });
  // The names laid so none lies over another (atlas.js placeLabels): here and the roads first; a town's
  // inner places by their own short names (mapName); a name with no room is the dot's title alone.
  const shownNames = shown.map((p) => p.name);
  // …a town's inner places (a short name) after the town itself: its name may lie over their dots.
  const rank = (p) => (other ? 2 : p.here ? 0 : p.road && !p.too_hard ? 1 : p.closed ? 4 : p.too_hard ? 3 : 2) + (mapName(p.name, shownNames) !== p.name ? 0.5 : 0);
  const order = shown.map((_, k) => k).sort((a, b) => rank(shown[a]) - rank(shown[b]) || a - b);
  // 铺子 (Look's `shops`, rules/shops.mjs): an open shop's seal stands after its name, so the layout counts it.
  const shops = shopsById(ctx.look), fights = fightsById(ctx.look);
  const sides = whole ? [] : placeLabels(order.map((k) => ({ ...within(frame, shown[k].map), name: mapName(shown[k].name, shownNames) + (shops.has(shown[k].id) ? '铺' : '') + (fights.has(shown[k].id) ? '斗' : ''), flip: within(frame, shown[k].map).left > 78, rank: rank(shown[k]) })),
    { width: 560, height: 560 * frame.h / (frame.w * atlas.aspect) });
  const sideOf = new Map(order.map((k, i) => [k, sides[i]]));
  const SIDE_CLS = { r: '', l: ' flip', a: ' lbl-a', b: ' lbl-b' };
  // Held whenever Look carries a lock (as the places' chips and the road map are), its title the beat's reason.
  const lock = ctx.look.lock ?? null, heldBy = lock ? lock.say ?? lock.title ?? '' : null, threads = threadsAt(ctx.look);
  const dots = (whole ? points.filter((p) => p.here) : shown).map((p, k) => {
    // The whole map marks where the player is with the dot alone: a name
    // there would sit on the province's own.
    if (whole) return `<span class="pt here" style="${pos(p.map)}"><i></i></span>`;
    const kind = other ? '' : p.here ? 'here' : p.road ? 'road' : '';
    const side = sideOf.get(k);
    // A key beat running (Look's `lock`): every dot of his own map greyed, its title the beat's reason.
    const held = Boolean(lock) && !other && !p.here;
    const th = other ? null : threads[p.id];
    const shop = shops.get(p.id);
    const cls = `pt${kind ? ` ${kind}` : ''}${shop ? ' shop' : ''}${!other && fights.has(p.id) ? ' fight' : ''}${p.too_hard || p.closed ? ' far' : ''}${p.closed ? ' shut' : ''}${held ? ' held' : ''}${th ? ` th-${th}` : ''}${side ? SIDE_CLS[side] : ' nolbl'}`;
    const label = `<i></i><span>${esc(mapName(p.name, shownNames))}${shopMarkHtml(shop)}${fightMarkHtml(other ? null : fights.get(p.id), ctx.oddsFor, ctx.lang)}</span>`;
    // 地图展开: the places come out of the mist one after another (--k).
    const at = `${pos(p.map)}${ctx.unfold ? `;--k:${k}` : ''}`;
    // Beyond the map this chapter opens: greyed, and nothing to tap.
    return (p.here && !other) || p.closed || held
      ? `<span class="${cls}" style="${at}" title="${esc(held && heldBy ? `${p.name} · ${heldBy}` : p.name)}"${held ? ' aria-disabled="true"' : ''}>${label}</span>`
      : `<button class="${cls}" ${goAttr(p.id)} style="${at}" title="${esc(shop ? `${p.name} · ${shop.label}` : p.name)}" aria-label="${esc(shop ? `${p.name} · ${shop.label}` : p.name)}">${label}</button>`;
  });
  const title = whole ? ctx.words.mapTitle : other ? other.name : place.province.name;
  const toWhole = `<button class="act" data-mapview="world">${esc(ctx.words.mapWhole)}</button>`;
  const toOwn = points.length ? `<button class="act" data-mapview="province">${esc(place.province.name)}</button>` : '';
  const views = whole ? toOwn : other ? toWhole + toOwn : toWhole;
  // A key beat running: the map waits, and says why (world.mjs beatOf).
  const lookAt = (id) => (hasPlaces(id) ? `<button class="act quiet" data-mapview="${id === own ? 'province' : esc(id)}">${esc(names[id])} ›</button>` : '');
  const pvLine = whole && ctx.mapPv && ctx.ink ? provinceLineHtml(ctx.ink, ctx.mapPv, { lang: ctx.lang, name: names[ctx.mapPv], more: lookAt(ctx.mapPv) }) : '';
  const locked = ctx.look.lock ? `<div class="small dim maplock" title="${esc(ctx.look.lock.say ?? '')}">${esc(say(ctx.words.mapLocked, { title: ctx.look.lock.title }))}</div>` : '';
  // 地图展开 (2026-10-14): the first time this chapter's map can be walked, it unfolds — mist
  // lifting off the paper, the places coming out, the region's name — once (the page's moment).
  const unfold = ctx.unfold ? `<div class="unfoldveil" aria-hidden="true"></div><div class="unfoldtitle"><span class="unfoldplate"><small>${esc(ctx.words.unfoldNew)}</small><b>${esc(ctx.unfold.title)}</b></span></div>` : '';
  return `<div class="card${ctx.unfold ? ` unfolding${ctx.unfold.still ? ' still' : ''}` : ''}"${ctx.unfold ? ' data-unfold role="button" tabindex="0"' : ''}><div class="cardtitle">${esc(title)}</div>${locked}
    <div class="atlas${whole ? ' whole' : ''}" style="aspect-ratio:${(frame.w * atlas.aspect).toFixed(4)} / ${frame.h.toFixed(4)}">${img}${provinces.join('')}${dots.join('')}${unfold}</div>${pvLine}
    <div class="acts">${views}<button class="act ask" ${askAttr(ctx.words.sayMap)}>${esc(ctx.words.about)}</button></div></div>`;
}

/// The province's places as chips, for a world with no map: here, a road
/// away, or beyond the player's tier — from Look, never decided here.
function placesHtml(ctx) {
  const place = ctx.look.place;
  if (!place?.places?.length) return '';
  const shops = shopsById(ctx.look), fights = fightsById(ctx.look);
  const chips = place.places.map((p) => {
    const kind = p.here ? 'here' : p.closed || ctx.look.lock ? 'far' : p.road ? (p.too_hard ? 'far' : 'road') : p.too_hard ? 'far' : '';
    const tag = shopTagHtml(shops.get(p.id)) + fightMarkHtml(fights.get(p.id), ctx.oddsFor, ctx.lang);
    if (p.here || p.closed || ctx.look.lock) return `<span class="pl ${kind}"${ctx.look.lock && !p.here ? ` title="${esc(ctx.look.lock.say ?? '')}"` : ''}>${esc(p.name)}${tag}</span>`;
    return `<button class="pl${kind ? ` ${kind}` : ''}" ${goAttr(p.id)}>${esc(p.name)}${tag}</button>`;
  });
  return `<div class="placesTitle">${esc(place.province.name)}</div><div class="places">${chips.join('')}</div>`;
}

/// A made world is one province: its places joined by their roads, here and
/// the roads out marked as the chips mark them. Positions come from the roads
/// in Look; a road from here is drawn in Ling's colour, one beyond the
/// player's tier dashed. A painted map lies under the names, each place where
/// the picture was painted for it; a place added since stands where the roads
/// put it now.
function roadMap(ctx) {
  const place = ctx.look.place;
  if (!place?.places?.length) return '';
  const layout = layoutRoads(place.places, place.province.start);
  const { roads, rows, widest } = layout;
  const painted = ctx.look.world.map;
  const at = { ...layout.at };
  for (const [id, [x, y]] of Object.entries(painted?.at ?? {})) if (at[id]) at[id] = { ...at[id], x, y };
  const byId = new Map(place.places.map((p) => [p.id, p]));
  const lines = roads.map(([a, b]) => {
    const [p, q] = [at[a], at[b]];
    const from = byId.get(a).here ? byId.get(b) : byId.get(b).here ? byId.get(a) : null;
    const kind = from ? (from.too_hard ? 'far' : 'out') : byId.get(a).too_hard || byId.get(b).too_hard ? 'far' : '';
    // Two places in one row that are not side by side bow below the row, so
    // the road never runs behind the place between them.
    const d = p.row === q.row && Math.abs(p.col - q.col) > 1
      ? `M${p.x * 100} ${p.y * 100} Q${((p.x + q.x) / 2) * 100} ${(p.y + 0.9 / rows) * 100} ${q.x * 100} ${q.y * 100}`
      : `M${p.x * 100} ${p.y * 100} L${q.x * 100} ${q.y * 100}`;
    return `<path class="${kind}" d="${d}"/>`;
  });
  const shops = shopsById(ctx.look), fights = fightsById(ctx.look);
  const chips = place.places.map((p) => {
    const kind = p.here ? 'here' : p.road ? (p.too_hard ? 'far' : 'road') : p.too_hard ? 'far' : '';
    const tag = p.here ? `<small>${esc(ctx.words.here)}</small>` : '';
    const mark = shopMarkHtml(shops.get(p.id)) + fightMarkHtml(fights.get(p.id), ctx.oddsFor, ctx.lang);
    const style = `style="left:${at[p.id].x * 100}%;top:${at[p.id].y * 100}%;max-width:${Math.floor(92 / widest)}%"`;
    if (p.here) return `<span class="pl here" ${style}>${esc(p.name)}${mark}${tag}</span>`;
    if (ctx.look.lock) return `<span class="pl far" ${style} title="${esc(ctx.look.lock.say ?? '')}">${esc(p.name)}${mark}</span>`;
    return `<button class="pl${kind ? ` ${kind}` : ''}" ${goAttr(p.id)} ${style}>${esc(p.name)}${mark}</button>`;
  });
  const frame = painted
    ? `class="roadmap painted" style="background-image:url('${esc(worldPath(ctx.look.world.dir, painted.file))}')"`
    : `class="roadmap" style="height:${rows * 62}px"`;
  return `<div class="card"><div class="cardtitle">${esc(place.province.name)}</div>
    <div ${frame}><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg>${chips.join('')}</div>${acts([{ label: ctx.words.about, ask: true, say: ctx.words.sayMap }])}</div>`;
}

function hexagram(card, ctx) {
  const w = ctx.words;
  if (card.id != null) {
    const h = ctx.content.hexagrams.find((x) => String(x.id) === String(card.id));
    if (!h) return '';
    const bars = [...h.lines].reverse().map((y) => `<i class="${y ? 'yang' : 'yin'}"></i>`).join('');
    return `<div class="card hex"><div class="hexbars">${bars}</div><div>
      <div class="cardtitle">${esc(pick(h.name, ctx.lang))}</div>
      <div class="hextext">${esc(pick(h.image, ctx.lang))}</div>${acts([{ label: w.about, ask: true, say: say(w.sayItem, { name: pick(h.name, ctx.lang) }) }])}</div></div>`;
  }
  // 问签 (qian-card.js, 2026-11-02): the 签筒 before the draw, the 签 after — standing whether or not 银月 is awake;
  // asleep or away, the card shows the 签诗 and the 宜忌 and no reading.
  return qianCardHtml(ctx);
}

/// The next cauldron: a word to Ling when the road is open; with a date,
/// the road waits and the card only says when.
function gate(card, ctx) {
  const opens = card.opens ? `<div class="small ling">${esc(ctx.words.opens)} ${esc(card.opens)}</div>` : '';
  // A cauldron here the player cannot take yet: what its breath asks.
  const bt = (ctx.look.scene?.exits ?? []).find((e) => e.breakthrough && !e.breakthrough.ready)?.breakthrough;
  const need = bt?.need ? `<div class="small dim">${esc(say(ctx.words.gateNeed, { to: bt.need.to, step: bt.need.step, xw: ctx.words.xw, n: bt.need.progress }))}</div>` : '';
  // The road on is a word only when it is open and no scene runs here.
  const go = card.opens || ctx.look.scene ? null : { label: ctx.words.sayGate, say: ctx.words.sayGate };
  return `<div class="card gate"><div class="ding">鼎</div><div><div class="cardtitle">${esc(ctx.words.gateTitle)}</div>${opens}${need}${acts([{ label: ctx.words.about, ask: true, say: ctx.words.sayGateAbout }, go])}</div></div>`;
}

function tribulation(card, ctx) {
  const bolts = [1, 2, 3].map((k) => `<i class="${k <= (card.strikes || 0) ? 'hit' : ''}"></i>`).join('');
  return `<div class="card trib"><div class="cardtitle">${esc(ctx.words.tribTitle)}</div><div class="bolts">${bolts}</div>${acts([{ label: ctx.words.about, ask: true, say: ctx.words.sayTrib }])}</div>`;
}

/// A board for a task already won or done is a made pill, never a fresh deal —
/// and never dead tiles: done for the day, it says so (「今日丹已成 · 明日再炼」).
/// Named by its game (lianliankan), it is that game's task.
function board(card, ctx) {
  const tasks = ctx.look.tasks || [];
  const task = tasks.find((t) => t.id === card.id) ?? tasks.find((t) => t.kind === 'board' && t.game === card.id);
  const id = task?.id ?? card.id;
  // Told in the chat (board-deal.js toldHeld): what was told stands on the card till he puts it away.
  const told = ctx.toldOf?.(id);
  if (told) return toldCard(id, task?.title ?? ctx.boardTitle?.(id) ?? ctx.words.play, told, ctx.words);
  const today = boardDoneToday(ctx.look, id);
  const made = task && (task.status === 'done' || task.won);
  // Won and kept (the pool was empty): say it waits for 体力, not that nothing happened.
  const kept = task?.won && task.status !== 'done';
  // A board that costs 体力 when counted (hosted, or an errand's) is not dealt
  // on an empty pool — a win there could not count; 闭关 is offered instead.
  const shut = !made && !today && boardShut(task, ctx);
  const g = made || shut ? null : ctx.boardFor?.(id);
  const doneWord = task?.game && task.game !== 'lianliankan' ? ctx.words.gameDoneToday : ctx.words.boardDoneToday;
  // A game module (scripts/games/<id>.js) draws itself inside [data-game]; the
  // 炼丹 herbs keep their own board. Loading, the card waits a beat.
  // Left (「算了，往下走」): no win line, no module's success text — the story goes on.
  const body = g?.skipped || task?.skipped ? `<div class="dim small">${esc(ctx.words.boardLeft)}</div>`
    : today ? `<div class="boarddone">${esc(doneWord)}</div>`
    : kept ? `<div class="small kept">${esc(ctx.words.keptWin)}</div>`
    : shut ? `<div class="small dim">${esc(ctx.words.emptyNoPlay)}</div>${isShut(ctx.look, 'seclusion') && !spent(ctx.look) ? '' : `<div class="acts"><button class="act" data-seclude-open>${esc(ctx.words.secludeOpen)}</button></div>`}`
    : made ? `<div class="dim small">${esc(ctx.words.boardDone)}</div>`
    : g?.mod ? null
      : g ? '' : `<div class="dim small">…</div>`;
  // Its own title, kept once the win is paid and the task leaves Look's list (live 10-27: a won 五子棋 read 「炼丹」):
  // the task's, else the game's own name; 炼丹 only for the herb board.
  const herbs = card.id === 'lianliankan' || task?.game === 'lianliankan';
  const title = task?.game ? task.title : herbs ? ctx.words.play : (g?.mod?.meta?.name?.[ctx.lang] ?? g?.mod?.meta?.name?.zh ?? ctx.boardTitle?.(id) ?? ctx.words.play);
  const ask = task?.game || !herbs ? say(ctx.words.sayTask, { title }) : ctx.words.sayBoard;
  // A scene's own game (the opening's beats, 射鹿 …) is played, not asked about: no 问询 in its corner.
  const own = task?.game && (ctx.look.scene?.show ?? []).some((c) => c.card === 'board' && c.id === id);
  // 收手 under a board not in play yet (loading): a board he opened by choice (Look's task `leave`, rules/skips.mjs leaveOf).
  const leaveBtn = task?.leave && !made && !g?.state?.won && !g?.sent ? { label: ctx.words.boardLeave, leave: id } : null;
  // The two ways out, on every board in play from its first moment (Hanli 11-03: 「跳过, 我们统一改成右上角的关闭按钮了. 不需要
  // 卡住, 直接就给这个关闭按钮」 · 「还是加一个按钮好一些, 可能用户想丢掉, 可能想以后玩」): 留 keeps it for later (收着的棋局,
  // rules/skips.mjs keepBoard), ✕ puts it away (lingjing.js closeBoard: the story's goes on, its `gives` handed over; one he
  // chose, an errand's too, is put down — never a pay: 2026-11-04, 「点关闭, 结果给奖励了」). Never two ✕, never a stuck wait.
  const out = !today && !made && !shut && !g?.state?.won && !g?.sent
    ? outHtml(ctx.lang, `data-board-keep="${esc(id)}"`, `data-board-close="${esc(id)}"`) : '';
  // A board that answers 问询 itself (华容道 `meta.ask`: how to play, then a lit next move) takes it on the board.
  const boardAsk = g?.mod?.meta?.ask?.(g.state);
  const about = own ? null : boardAsk ? { label: ctx.words.about, g: boardAsk, gfor: id } : { label: ctx.words.about, ask: true, say: ask };
  // A game in play wears the one shell every small game wears (games/shell.js; Hanli 10-20: 「确保所有小游戏一套外壳」):
  // its title and how-to in the shell's bar, pause for a game in time; the game's own host inside, as ever. Its way out
  // and its 问询 are the bar's icons, top right (Hanli 10-27: 「收手按钮改成右上的关闭icon button吧」「问询改成右上的icon
  // button也, 全局统一改」): ✕ puts it down (收手) or, once stuck, goes on (算了); ? asks — nothing under the board.
  const tools = {
    ask: !about ? '' : about.g ? toolHtml('ask', about.label, `data-g="${esc(about.g)}" data-gfor="${esc(about.gfor)}"`) : toolHtml('ask', about.label, askAttr(about.say)),
    // 重来 (↺): a board that can start over (shell.js restartOf); its tap is the board's own, by `data-gfor`.
    restart: restartOf(g?.mod) && !g?.state?.won ? restartHtml(id, ctx.lang, g.mod.meta.restart(g.state)) : '',
    out,
    // 「点 ? 看下一步」 after a quiet stretch (games/nudge.js): only where the bar has a ? and the board is not won.
    nudge: about && !g?.state?.won ? nudgeLineOf(g?.mod, ctx.lang) : '',
  };
  const framed = body == null ? frameHtml({ id, title, lang: ctx.lang, timed: timedOf(g.mod), tall: tallOf(g.mod), ...tools,
    how: forInput((task?.deal?.demo ? g.mod.demoHow?.[ctx.lang] : null) ?? task?.how ?? g.mod.meta?.how?.[ctx.lang] ?? g.mod.meta?.how?.zh ?? ''),
    body: mountOnly(g.mod) ? mountHostHtml(id, esc) : `<div class="game" data-game="${esc(id)}">${g.mod.html(g.state, ctx.lang)}</div>` })
    // 炼丹's herbs (board.js) wear the same shell, its 🔊 with it (Hanli 10-26: every board has both); its tiles as ever.
    : body === '' ? frameHtml({ id, title, lang: ctx.lang, ...tools, body: boardHtml(g, ctx.words) }) : null;
  const tall = framed && tallStyle(g.mod) ? ` style="${tallStyle(g.mod)}"` : '';
  // Not in play (loading, done, kept, shut): no shell, so the words stay under the card as before.
  const under = framed ? '' : `${own && !leaveBtn ? '' : acts([leaveBtn, about])}`;
  return `<div class="card gamecard${own ? ' scenegame' : ''}"${tall}>${framed ?? `<div class="cardtitle">${esc(title)}</div>${body}`}${under}</div>`;
}

/// A word board told in the chat (Ling's Reveal, 银月's Whisper): 「原句：…」 and 往下走 — no win line, nothing paid.
function toldCard(id, title, told, w) {
  const said = say(w.toldSaid[told.kind] ?? w.toldSaid.couplet, { a: told.answer }) + (told.src ? say(w.toldBy, { src: told.src }) : '');
  return `<div class="card gamecard scenegame told"><div class="cardtitle">${esc(title)}</div><div class="say">${esc(said)}</div>`
    + `<div class="acts"><button class="act" data-told-on="${esc(id)}">${esc(w.toldOn)}</button></div></div>`;
}

/// 留 · ✕ for a way on that is no board (a story fight's card, a scene's riddle): both `pass` it — the way on, no reward.
const passOut = (exitId, lang, cls, off = '') => `<div class="gshell-tools passout ${cls}">${outHtml(lang,
  `data-panel-exit="${esc(exitId)}" data-panel-pass="1" data-panel-keep="1"${off}`, `data-panel-exit="${esc(exitId)}" data-panel-pass="1"${off}`)}</div>`;

/// What an item does, in one line — a pill's dose, arms' numbers, a 符.
/// What a thing she wears does for her card, in one line.
export const liftSaid = (e, w) => Object.entries(e?.lift ?? {}).map(([k, n]) => (w.effLift?.[k] ? say(w.effLift[k], { n }) : '')).filter(Boolean).join(' · ');

const DOES = {
  progress: (e, w) => (e.capped ? say(w.effProgressCapped, { xw: w.xw }) : e.full ? say(w.effProgressFull, { xw: w.xw }) : e.wealth ? say(w.effProgressSplit, { xw: w.xw, n: e.progress, ls: w.ls, w: e.wealth }) : say(w.effProgress, { xw: w.xw, n: e.progress })),
  learn: (e, w) => say(e.level >= 2 ? w.effLearn2 : w.effLearn1, {}),
  wear: (e, w) => [w.effWear, liftSaid(e, w)].filter(Boolean).join(' · '),
  atk: (e, w) => [say(w.effAtk, { n: e.atk }), e.root_name ? say(w.effRoot, { root: e.root_name }) : ''].filter(Boolean).join(' · '),
  def: (e, w) => say(w.effDef, { n: e.def }),
  ward: (e, w) => (e.wards ?? []).map((x) => say(w.effWard, { root: x.name, n: x.n })).join(' · '),
  core: (e, w) => say(w.effCore, { root: e.core_name }),
  charm: (e, w) => w.effCharm,
  // 回春丹 · 回气丹: what it does in a fight (rules/cards.mjs fightPill), never 「可买卖的货物」.
  fight: (e, w) => [e.fight.heal ? say(w.effHeal, { n: e.fight.heal }) : '', e.fight.mana ? say(w.effMana, { n: e.fight.mana }) : ''].filter(Boolean).join(' · '),
  key: (e, w) => w.effKey,
  kailu: (e, w) => e.kailu === 'fuel' ? w.effFuel : w.effNone,
  // The room it leaves him with, swapped in — never 「多 N 格」 on top of the pouch he wears (Hanli 11-04: one at a time).
  pouch: (e, w) => pouchSaid(e, w),
};
export function pouchSaid(e, w) {
  if (e.room == null || e.now == null) return w.effPouchBare;
  if (e.worn) return say(w.effPouchWorn, { room: e.room });
  const d = e.room - e.now;
  return say(d > 0 ? w.effPouch : d < 0 ? w.effPouchLess : w.effPouchSame, { room: e.room, d: Math.abs(d) });
}
export function itemDoes(effect, ctx, use = null) {
  const e = effect ?? {}, w = ctx.words;
  const key = Object.keys(DOES).find((k) => e[k] != null);
  let line = key ? DOES[key](e, w) : w.effNone;
  if (key === 'progress' && use) {
    if (ctx.lang === 'en') line = line.replace(/^Taken/, use.effect).replace(/take it/g, `${use.button.toLowerCase()} it`);
    else line = line.replace(/服下/g, use.effect).replace(/再服/g, `再${use.button === '服用' ? '服' : use.button}`);
  }
  // A pill that also heals tells both, heal first.
  return key === 'progress' && e.fight ? [DOES.fight(e, w), line].filter(Boolean).join(' · ') : line;
}

/// One item, or a shelf of them — words, prices and what is held come from
/// Look's place.shelf or bag; the page prices nothing.
/// The beasts it wins over, not yet tamed (the rules' `tames`): 「收服夫诸、蛫所需」.
export function tamesLine(i, ctx) {
  if (!i.tames?.length) return '';
  const names = i.tames.map((t) => t.name).join(ctx.lang === 'en' ? ', ' : '、');
  return `<div class="small tames">${esc(say(ctx.words.tamesFor, { names }))}</div>`;
}

function item(card, ctx) {
  const ids = card.ids ?? [card.id];
  const known = new Map((ctx.look.place?.shelf || []).map((i) => [i.id, i]));
  const world = ctx.content.dir ?? ctx.look.world.dir;
  const cells = ids.map((id) => {
    const i = known.get(id) ?? { id, name: id, kind: '', buy: null, sell: null, held: (ctx.look.bag || []).find((b) => b.id === id)?.n ?? 0 };
    const held = i.held ? `<span class="chip">${esc(ctx.words.inBag)} ×${i.held}</span>` : '';
    // Buy and Sell are words to Ling; Trade decides. Greyed when the stones
    // are short or nothing is held — from Look, never counted here.
    const canBuy = i.buy != null && (ctx.look.wealth ?? 0) >= i.buy;
    // 砍价 (rules/aigames.mjs, Hanli 2026-10-28): by every 买 where a keeper stands, always there — greyed once the
    // thing was haggled over today; a 买 he cannot pay says how far short (the rules' `short`).
    const mark = ctx.look.haggle?.marks?.[i.id];
    const buyLabel = `${esc(ctx.words.buy)} ${spiritStones(i.buy, { lang: ctx.lang })}`;
    const short = Math.max(0, i.buy - (ctx.look.wealth ?? 0));
    // A card bought for its card (the rules' `card_held`) he already holds is no 买 to tap: a quiet word in its place.
    const price = i.buy != null
      ? `<div class="price">${i.card_held ? `<span class="small dim cardheld">${esc(ctx.words.cardHeld)}</span>` : `<button class="act do" data-do="buy" data-id="${esc(i.id)}"${!canBuy ? ' disabled' : ''}>${buyLabel}</button>${short ? `<span class="small dim">${esc(say(ctx.words.shortBy, { n: short }))}</span>` : ''}`}
         ${i.sell != null && !i.free ? doBtn(`${ctx.words.sell} ${i.sell}`, 'sell', i.id, !i.held) : ''}</div>`
      : '';
    // What the tap here came to, said on this row: a card bought, or the rules' refusal (lingjing.js doTap).
    const said = ctx.shelfNote?.id === i.id ? `<div class="donote shelfsaid${ctx.shelfNote.ok ? ' ok' : ''}"${riseDelay(ctx.shelfNote.at)}>${esc(ctx.shelfNote.line)}</div>` : '';
    const art = i.art ? `<img class="itemart" src="${esc(worldPath(world, i.art))}" alt="">` : '';
    // What it is and what it does, from the catalog and the rules' effect —
    // a picture and a name are not enough to buy on (his 2026-09-16).
    const about = i.about ? `<div class="small about">${esc(i.about)}</div>` : '';
    const e = i.effect ?? {};
    const does = itemDoes(e, ctx, i.use);
    const made = i.made_from ? `<div class="small dim">${esc(say(ctx.words.madeFrom, { item: i.made_from }))}</div>` : '';
    const tames = tamesLine(i, ctx);
    // A pill in the bag is taken by a word, a wear or a weapon put on by one; Trade decides.
    // A `wear` is hers, not his: 银月铃 and 齐纨 go on the one who walks with
    // him, so until she does there is no one to put them on and the button is
    // not drawn (2026-09-18, his "我还没得到银月, 银月铃下有佩戴按钮"). The
    // rules have always refused it — `no-companion` — but a button that only
    // ever earns a refusal is the stage lying about what can be done.
    const forHer = Boolean(e.wear) && !ctx.look?.companion;
    const wearable = !forHer && (e.wear || e.atk || e.def || e.ward);
    const use = e.progress != null && i.held ? doBtn(i.use?.button ?? ctx.words.use, 'use', i.id)
      : e.stamina && i.held ? doBtn(ctx.words.useThing, 'use', i.id)
      : wearable && i.held && !i.worn ? doBtn(ctx.words.wear, 'use', i.id) : '';
    const worn = i.worn ? `<span class="chip">${esc(ctx.words.worn)}</span>` : '';
    const tell = `<button class="act ask" ${askAttr(say(ctx.words.sayItem, { name: i.name }))}>${esc(ctx.words.about)}</button>`;
    return `<div class="item">${art}<div class="itemname">${esc(i.name)}</div>
      <div class="small dim">${esc(i.card_held != null ? ctx.words.cardKind : ctx.look.words?.[i.kind] ?? i.kind)} · ${esc(does)}</div>${about}${made}${tames}${price}${said}${held}${worn}<div class="acts">${tell}${use}</div></div>`;
  });
  // A shop with its own name (按店进货: 南门药铺, 钱掌柜的摊子 …) heads its shelf, the keeper beside it.
  const shop = ctx.look.place?.shop, own = shop?.name ? `${shop.name}${shop.keeper ? ` · ${shop.keeper}` : ''}` : null;
  const title = ids.length > 1 ? own ?? ctx.look.words?.shop ?? ctx.words.shelf : ctx.look.words?.item ?? ctx.words.shelf;
  // A shop's shelf may be put away like any card: the page's ✕ (lingjing.js drawCard, data-shop-close); the header's 「有铺子」 brings it back.
  return `<div class="card"><div class="cardtitle shelfhead"><span>${esc(title)}</span><span class="acts">${kanjiaHead(ids, known, ctx)}</span></div>${kanjiaPickRow(ids, known, ctx)}<div class="shelf">${cells.join('')}</div></div>`;
}
/* 砍价 (Hanli 10-28: 「砍价按钮统一放一个到上面就可以了」): ONE button by the shelf's name; its tap lists the things that
   may be haggled today (Look's haggle marks), a tap on one opens its panel — greyed when none may be. */
function kanjiaHead(ids, known, ctx) {
  const marks = ids.map((id) => ctx.look.haggle?.marks?.[id]).filter(Boolean);
  if (!marks.length) return '';
  const can = marks.some((m) => m.can);
  return `<button class="act kanjia${ctx.kanjiaPick ? ' on' : ''}" data-kanjia-pick${can ? '' : ` disabled title="${esc(ctx.words.kanjiaDone)}"`}>${esc(ctx.words.kanjia)}</button>`;
}
function kanjiaPickRow(ids, known, ctx) {
  if (!ctx.kanjiaPick) return '';
  const can = ids.filter((id) => ctx.look.haggle?.marks?.[id]?.can && known.get(id)?.buy != null);
  if (!can.length) return '';
  return `<div class="kanjiapick"><span class="small dim">${esc(ctx.words.kanjiaWhich)}</span>${can.map((id) => { const i = known.get(id);
    return `<button class="act quiet" data-kanjia="${esc(id)}">${esc(i.name)} · ${esc(String(i.buy))}</button>`; }).join('')}</div>`;
}

/// A fight's title: 降妖 for a beast, 比试 for a person — 马小宝 on the 大比's
/// stage is no demon (live, 2026-09-29); a creature's own `title` first — 冰夷's
/// dragons test him, they are no demon either: 冰夷之试 (2026-09-30).
export const duelTitle = (creature, w, lang) => {
  const own = creature?.title;
  if (own) return (typeof own === 'string' ? own : own[lang ?? (w?.subdue === 'Subdue' ? 'en' : 'zh')] ?? own.zh);
  return (creature?.person ? w.bout : w.subdue) ?? '降妖';
};

/// A pool's beast on its card (不打重复的怪, 2026-10-15): 「新」 the first time it is met, and the
/// stretch's count — how many of the beasts it holds now he has fought (world.mjs poolTally).
/// Its words, one table (the phone's pool card says the same: linggen-mobile tool/lingjing_assets.sh carries it as `hunt`).
export const HUNT_WORDS = {
  zh: { fresh: '新', met: '{pool} · 见过 {met}/{of}', batch: '这一批 {left}/{of}' },
  en: { fresh: 'New', met: '{pool} · met {met}/{of}', batch: 'this batch {left}/{of}' },
};
function huntBadge(e, lang) {
  if (!e?.pool) return '';
  const h = HUNT_WORDS[lang] ?? HUNT_WORDS.zh;
  const fresh = e.new ? ` <span class="chip cnew">${esc(h.fresh)}</span>` : '';
  const tally = e.pool.of ? ` <span class="chip ctally">${esc(say(h.met, { pool: e.pool.name ?? '', met: e.pool.met, of: e.pool.of }))}</span>` : '';
  // 妖兽出没 (rules/yaoshou.mjs): how many of this batch are left.
  const batch = e.batch ? ` <span class="chip cbatch">${esc(say(h.batch, { left: e.batch.left, of: e.batch.of }))}</span>` : '';
  return fresh + tally + batch;
}

/// 「换一只」 on a pool's beast (rules/match.mjs reroll): another of the beasts that fit him stands — free once a visit, then 体力.
function rerollHtml(r, lang) {
  const en = lang === 'en';
  const cost = r.free ? '' : en ? ` · ${r.cost} stamina` : ` · 体力${r.cost}`;
  return `<button class="act quiet" data-reroll title="${esc(en ? 'Another beast of your measure stands' : '换一只与你相当的')}">${esc(en ? 'Another' : '换一只')}${esc(cost)}</button>`;
}

/// 难度 against his power (fightodds.js, the page's): 易 · 相当 · 稍难 · 难, with the share won in its title.
function oddsChip(o, lang) {
  if (!o) return '';
  const word = (GRADE_WORDS[lang] ?? GRADE_WORDS.zh)[o.grade];
  const title = lang === 'en' ? `A careful player wins about ${Math.round(o.win * 100)}% with your hand` : `照你现在的牌，细心打约胜${Math.round(o.win * 100)}%`;
  return ` <span class="chip codds ${esc(o.grade)}" title="${esc(title)}">${esc(word)}</span>`;
}

/// 降妖 on the scene: the exit's duel from Look, the bout from the page.
function duel(card, ctx) {
  const e = ctx.look.place?.encounter;
  const exit = (ctx.look.scene?.exits || []).find((x) => x.game?.id === card.id && x.game.kind === 'duel')
    ?? (e && e.game.id === card.id && !e.tamed ? e : null);
  if (!exit) return '';
  // 先降后收 (his, 2026-09-24): the duel card is 出手 only. Once beaten, the
  // creature's own card offers 收服 (creature, below).
  const html = challengeHtml(exit.duel, { ...ctx, words: boutWords(BATTLE_WORDS[ctx.lang] ?? BATTLE_WORDS.zh, exit.duel?.creature, ctx.lang), title: duelTitle(exit.duel?.creature, ctx.words, ctx.lang), artBase: ctx.artBase ?? '', say: ctx.duelFor?.(card.id)?.text ?? null, badge: exit === e ? huntBadge(e, ctx.lang) + oddsChip(ctx.oddsFor?.(exit.duel), ctx.lang) : '', feed: exit === e && e.pool && e.reroll ? `${ctx.feed ?? ''}${rerollHtml(e.reroll, ctx.lang)}` : ctx.feed });
  // A story fight, from the first moment (Look's `stuck`, rules/skips.mjs fightStuck; Hanli 11-03: 「不需要卡住」): 留 · ✕ at
  // the card's top right, as on every board — the way on, no reward (core.mjs resolve `pass`). A fight is no board to keep:
  // its 留 goes on as ✕ does and says so (lingjing.js passTap).
  const leave = exit !== e && exit.stuck ? passOut(exit.id, ctx.lang, 'duelpass') : '';
  // 留 · ✕ inside the card, at its top right (Hanli 11-04: 「留和关闭的位置不对」 — laid after the card they floated in the scene).
  return exit === e ? withWayBack(html, ctx) : leave ? withCloseX(html, leave) : html;
}

/* A place's own beast is never the only way on (古五, 2026-10-15: lost at the 暗河, the next beast stood
   and nothing led back toward the story): while the story's way lies elsewhere, its card carries
   下一步's go — fight it or walk on. */
function withWayBack(html, ctx) {
  const look = ctx.look ?? {}, to = sideLineOf(look) ? null : nextTo(look);
  if (!to) return html;
  const t = NEXT_WORDS[ctx.lang] ?? NEXT_WORDS.zh;
  const back = `<div class="acts wayback"><button class="act go quiet" data-go="${esc(to.id)}">${esc(t.title)} · ${esc(say(t.go, { name: to.name }))}</button></div>`;
  const end = html.lastIndexOf('</div>');
  return end < 0 ? html + back : `${html.slice(0, end)}${back}${html.slice(end)}`;
}

/// 本命法宝 — the treasure bound at 结丹: its name and 重, what it strikes and
/// amplifies. It grows with the story, never from a tap (redesign-v2 § 四):
/// the card says so, once, until it is at its ninth.
function treasure(card, ctx) {
  const t = ctx.look.treasure, w = ctx.words;
  if (!t) {
    // Not bound yet — at 结丹 the card says what it would take, and binds it.
    return ctx.look.can_refine ? refineHtml(ctx) : '';
  }
  return `<div class="card treasurecard"><div class="cardtitle">${esc(w.treasureTitle)}</div>
    <div class="duelhead"><b>${esc(t.name)}</b> <span class="croot">${esc(t.step)}</span>
      <span class="lean">${esc(t.element_name)}</span></div>
    <div class="small dim">${esc(say(w.treasureDoes, { atk: t.atk, root: t.element_name, n: t.level }))}</div>
    <div class="small ling">${esc(t.top ? w.treasureTop : w.treasureGrows)}</div>
    <div class="acts"><button class="act ask" ${askAttr(say(ctx.words.sayTreasure, { name: t.name }))}>${esc(w.about)}</button></div></div>`;
}

/// 炼化本命 on the card itself (his, 2026-09-24: no model turn for a tap):
/// the 天材地宝 held, one picked; a name the player types — never one made up
/// for them; and 炼化, which the page sends to Refine. What is held comes from
/// Look's `refine_with`; a refusal is said on the card (`ctx.refineNote`).
function refineHtml(ctx) {
  const w = ctx.words, r = ctx.look.refine_with ?? { weapon: null, materials: [] };
  const pickd = r.materials.some((m) => m.id === ctx.refineMat) ? ctx.refineMat : r.materials[0]?.id ?? null;
  const mats = r.materials.map((m) => `<button class="act${m.id === pickd ? ' on' : ''}" data-refine-mat="${esc(m.id)}" aria-pressed="${m.id === pickd}">${esc(m.name)}${m.n > 1 ? ` ×${m.n}` : ''}</button>`).join('');
  const lack = !r.weapon ? w.refineNoWeapon : !r.materials.length ? w.refineNoMaterial : '';
  const form = lack ? `<div class="small">${esc(lack)}</div>`
    : `<div class="small dim">${esc(w.refineWith)}${r.weapon ? ` · ${esc(r.weapon)}` : ''}</div><div class="acts">${mats}</div>
       <div class="fateform"><input type="text" id="refine-name" maxlength="12" autocomplete="off" placeholder="${esc(w.refineName)} · ${esc(w.refineNameHint)}" value="${esc(ctx.refineName ?? '')}">
       <button class="act" data-refine="${esc(pickd ?? '')}">${esc(w.refine)}</button></div>`;
  return `<div class="card"><div class="cardtitle">${esc(w.treasureTitle)}</div>
    <div class="small dim">${esc(w.refineHint)}</div>${form}${ctx.refineNote ? `<div class="donote">${esc(ctx.refineNote)}</div>` : ''}</div>`;
}

/* ── The stage's own cards ── goal · offer · quest · building · empty.
   They lived in the page until 2026-09-21, called a second way, and the one
   that took its card was called without it: the stage stayed blank wherever a
   差事 was offered, for three days, with 167 tests green. One dispatcher now,
   and tests/stage-cards.test.mjs draws every card the rules can put up. */
const sayBtn = (label, words) => `<button class="act say" ${sayAttr(words)}>${esc(label)}</button>`;
const askBtn = (label, line) => `<button class="act ask" ${askAttr(line)}>${esc(label)}</button>`;
const goBtn = (label, id) => `<button class="act go" ${goAttr(id)}>${esc(label)}</button>`;
export const clockOf = (date, lang) => date.toLocaleTimeString(lang === 'zh' ? 'zh-CN' : 'en', { hour: 'numeric', minute: '2-digit' });

/// 丹田 empty: when it returns, and that the boards stay.
function empty(card, ctx) {
  const q = ctx.qi, w = ctx.words;
  if (q?.st !== 'empty') return '';
  // Nothing refills by the clock (Hanli 2026-11-02): 闭关, or time away, brings it back — `fill_min` of it from now.
  const n = ctx.look?.stamina?.fill_min;
  const line = n ? say(w.emptyLine, { n }) : w.emptySoon;
  // 闭关 is offered here: the pool spent is when sitting down makes sense (his, 2026-09-24).
  return `<div class="card empty"><div class="cardtitle">${esc(w.qi)} · ${esc(w.qiEmpty)}</div>
    <div>${esc(line)}</div><div class="small dim">${esc(w.boardsStay)}</div>
    ${ctx.look?.seclusion ? '' : `<div class="acts"><button class="act" data-seclude-open>${esc(w.secludeOpen)}</button></div>`}</div>`;
}

/* ── 闭关 (rules/seclusion.mjs) ──
   `seclude`: the chooser — one focus, an optional pill, 入关. `seclusion`: the
   one running, the whole stage until 出关; every number is the rules' own
   reckoning at Look's `now`, never the page's clock. */
function seclude(card, ctx) {
  const ch = ctx.seclude, w = ctx.words, pickd = ctx.secludeFocus ?? {};
  if (!ch) return '';
  const r = ch.rule, on = (focus, id) => (pickd.focus === focus && (id == null || pickd.id === id) ? ' on' : '');
  const pills = (ch.pills ?? []).map((p) => `<button class="act quiet${ctx.secludePill === p.id ? ' on' : ''}" data-seclude-pill="${esc(p.id)}">${esc(say(w.secludePill, { name: p.name, m: p.mult }))} · ×${esc(p.n)}</button>`).join('');
  return `<div class="card seclude">${closeX(ctx.lang, 'data-seclude-close', w.secludeLater)}<div class="cardtitle">${esc(w.secludeTitle)}</div>
    <div class="small dim">${esc(w.secludeHint)}</div>
    <div class="acts"><button class="act${on('progress')}" data-seclude-focus="progress">${esc(ch.stones_hour != null ? say(w.secludeProgressStones, { n: ch.stones_hour }) : say(w.secludeProgress, { n: ch.per_hour ?? 0 }))}</button>
    ${ch.treasure ? `<button class="act${on('treasure')}" data-seclude-focus="treasure">${esc(say(w.secludeTreasure, { h: r.treasure_hours }))} · ${esc(ch.treasure.name)} ${esc(ch.treasure.step)}</button>` : ''}</div>
    ${ch.julin && pickd.focus === 'progress' ? julinChoice(ch.julin, ctx) : ''}
    ${pills ? `<div class="acts">${pills}</div>` : ''}
    <div class="small dim">${esc(say(w.secludeRule, { cap: r.cap_hours, min: r.min_hours, rest: r.fill_hours ?? r.rest_hours }))}</div>
    ${ctx.secludeNote ? `<div class="donote">${esc(ctx.secludeNote)}</div>` : ''}
    <div class="acts"><button class="act" data-seclude-go>${esc(w.secludeGo)}</button><button class="act quiet" data-seclude-close>${esc(w.secludeLater)}</button></div></div>`;
}

/* 聚灵阵 on the chooser (rules/seclusion.mjs julinBrief — facts only): the 阵's size and today's remaining, three presets
   (none · half · full of what he may lay now), what the pick would do, and the next level with its price. */
function julinChoice(j, ctx) {
  const w = ctx.words, n = Math.max(0, Math.min(j.most, ctx.secludeStones ?? j.presets.full));
  const presets = [['none', w.secludeStonesNone], ['half', w.secludeStonesHalf], ['full', w.secludeStonesFull]]
    .filter(([k], i, all) => k === 'none' || (j.presets[k] > 0 && !(k === 'half' && j.presets.half === j.presets.full)))
    .map(([k, t]) => `<button class="act quiet${n === j.presets[k] ? ' on' : ''}" data-seclude-stones="${j.presets[k]}">${esc(say(t, { n: j.presets[k] }))}</button>`).join('');
  // What laying n does: the rules' own reckoning (julinBrief `previews`), n being always one of the three presets.
  const pv = j.previews[['none', 'half', 'full'].find(k => j.presets[k] === n)] ?? j.previews.full, back = pv.back ?? 0;
  const line = pv.stones > 0 ? say(w.secludePreview, { n: pv.stones, h: round1(pv.hours), p: pv.progress, t: pv.trickle }) : say(w.secludePreviewNone, { t: pv.trickle });
  const up = j.next ? `<button class="act quiet" data-seclude-array${j.wallet < j.next.price ? ' disabled' : ''}>${esc(say(w.secludeArrayUp, { price: j.next.price }))}</button>` : '';
  return `<div class="small">${esc(say(w.secludeArray, { level: j.level, top: j.top, holds: j.holds, left: j.left_today, wallet: j.wallet }))}</div>
    <div class="acts">${presets}${up}</div><div class="small dim secludenext">${esc(line)}${back > 0 ? ` · ${esc(say(w.secludePreviewBack, { back }))}` : ''}</div>`;
}

/* What 出关 grows, one line each — the running card and the 出关 card both
   say it. `count` wraps a number the 出关 card counts up. */
const GROWN_LINE = {
  card: (e, w, count) => (e.card.to > e.card.from
    ? `<span class="starpop">${esc(say(w.secludeStar, { name: e.card.name, from: e.card.from, to: e.card.to, was: e.card.was, cost: e.card.cost }))}</span>`
    : e.card.study ? esc(say(w.secludeStarLeft, { name: e.card.name, h: round1(e.card.need - e.card.study) })) : ''),
  // Past the cap the rest is 灵石 (rules/cap.mjs): the rules' line and its 灵石, beside the 修为 that landed.
  progress: (e, w, count) => {
    const c = e.progress?.converted, more = c?.wealth > 0 ? ` <span class="small dim">${esc(c.say ?? '')} ${esc(w.ls)} +${c.wealth}</span>` : '';
    // The 阵's stones not drawn, handed back (rules/seclusion.mjs julinGrow).
    const back = e.progress?.julin?.back > 0 ? ` <span class="small dim">${esc(say(w.secludeStonesBack, { n: e.progress.julin.back }))}</span>` : '';
    return e.progress?.paid ? `${esc(w.xw)} +${count(e.progress.paid)}${more}${back}` : (more + back).trim();
  },
  treasure: (e, w) => (!e.treasure ? '' : e.treasure.to > e.treasure.from
    ? `<span class="starpop">${esc(say(w.secludeGrowTreasure, { name: e.treasure.name, from: e.treasure.from, to: e.treasure.to }))}</span>`
    : e.treasure.tempered ? esc(say(w.secludeTreasureLeft, { name: e.treasure.name, h: round1(e.treasure.need - e.treasure.tempered) })) : ''),
};
const round1 = (n) => Math.round(n * 10) / 10;
export function grownLines(e, w, count = (n) => esc(n)) {
  // 补转 (rules/dandu.mjs): the turns of 丹毒 the sitting made up, whatever the focus.
  const bu = e.buzhuan ? esc(say(e.buzhuan.left ? w.secludeBuzhuanLeft : w.secludeBuzhuan, { n: e.buzhuan.made, left: e.buzhuan.left })) : '';
  // 体力 came back all through it (state.mjs settleStamina): full, or what it brought.
  const qi = e.rested ? esc(w.secludeRested) : e.stamina?.gained ? `${esc(w.qi)} +${count(e.stamina.gained)}` : '';
  // A 阵 laid draws on real hours whatever their length (`progress.julin`): its line stands under `min_hours` too.
  const lines = [e.grows || e.progress?.julin ? GROWN_LINE[e.focus]?.(e, w, count) : '', bu, qi].filter(Boolean);
  return lines.map((l) => `<div>${l}</div>`).join('');
}

function seclusion(card, ctx) {
  const e = ctx.look?.seclusion, w = ctx.words;
  if (!e) return '';
  const t = e.target ?? {}, what = t.name ?? w.secludeFoci[e.focus];
  const pill = e.pill ? `<div class="small dim">${esc(say(w.secludePillTaken, { name: e.pill.name, m: e.pill.mult }))}</div>` : '';
  // What 出关 would bring now — or, under the hour, that it brings nothing yet.
  // …体力 comes back under the hour too (state.mjs settleStamina): said beside it.
  const qi = e.rested ? esc(w.secludeRested) : e.stamina?.gained ? `${esc(w.qi)} +${esc(e.stamina.gained)}` : '';
  const grows = e.grows ? grownLines(e, w) : `<div class="small dim">${esc(say(t.stones_hour != null ? w.secludeTooShortStones : w.secludeTooShort, { min: e.min }))}</div>${qi ? `<div>${qi}</div>` : ''}`;
  return `<div class="card seclusion">${gateArt(e.art, ctx)}<div class="cardtitle">${esc(say(w.secludingTitle, { what }))}${secludeLevel(e.focus, t, w)}</div>
    ${secludeBar(e.focus, t, w, ctx)}
    <div class="small">${esc(say(w.secludeHours, { h: e.hours, cap: e.cap }))} · ${esc(e.full_at ? say(w.secludeRestAt, { n: ctx.look?.stamina?.fill_min || Math.max(1, Math.ceil((new Date(e.full_at) - Date.now()) / 60_000)) }) : w.secludeRestFull)}</div>${pill}
    <div class="secludenow"><div class="small dim">${esc(w.secludeIfNow)}</div>${grows}</div>
    <div class="acts"><button class="act" data-emerge>${esc(e.grows ? w.emergeBtn : w.emergeEarly)}</button></div></div>`;
}

/* 洞府 — while a 闭关 runs, its card wears the closed stone gate (his,
   2026-09-24); at 出关 the gate parts before the 出关 card (`gateOpen`). */
const gateArt = (art, ctx) => (art ? `<div class="dongfu"><img src="${esc(`${ctx.artBase ?? ''}${art}`)}" alt="${esc(ctx.words.secludeGate)}"></div>` : '');
const gateOpen = (art, ctx) => {
  if (!art) return '';
  const url = esc(`${ctx.artBase ?? ''}${art}`);
  return `<div class="gateopen" aria-hidden="true"><i class="door l"><img src="${url}" alt=""></i><i class="door r"><img src="${url}" alt=""></i></div>`;
};

/* The level beside the name: ★☆☆ for a 功法, 重 for the treasure, 修为 now. */
const SECLUDE_LEVEL = {
  card: (t) => ` <span class="stars">${'★'.repeat(t.star ?? 0)}${'☆'.repeat(Math.max(0, (t.top ?? 3) - (t.star ?? 0)))}</span>`,
  treasure: (t) => (t.step ? ` <span class="small dim">${esc(t.step)}</span>` : ''),
  progress: () => '',
};
const secludeLevel = (focus, t, w) => (SECLUDE_LEVEL[focus] ?? SECLUDE_LEVEL.progress)(t, w);

/* The bar toward the next step: hours into it of the hours it takes, what it
   brings, and the clock hour it lands (none past the 12-hour cap). */
const SECLUDE_NEXT = {
  card: (t, w) => (t.done ? w.secludeTop : say(w.secludeBarStar, { what: t.next === 'cost' ? say(w.secludeNextCost, { was: t.cost, cost: t.cost - 1 }) : w.secludeNextPower })),
  treasure: (t, w) => (t.done ? w.secludeTop : w.secludeBarTreasure),
  progress: (t, w) => (t.stones_hour != null ? say(w.secludeBarStones, { n: t.stones_hour }) : say(w.secludeBarXw, { n: t.per_hour })),
};
function secludeBar(focus, t, w, ctx) {
  if (!t.need) return '';
  const pct = focus === 'progress' ? 100 : Math.round((Math.min(t.into ?? 0, t.need) / t.need) * 100);
  const hours = focus === 'progress' ? '' : `${t.into}/${t.need} ${w.hourUnit} · `;
  const at = t.at && focus !== 'progress' ? ` · ${say(w.secludeAt, { t: clockOf(new Date(t.at), ctx.lang) })}` : '';
  return `<div class="secludebar"><i style="width:${pct}%"></i></div><div class="small">${esc(hours)}${esc((SECLUDE_NEXT[focus] ?? SECLUDE_NEXT.progress)(t, w))}${esc(at)}</div>`;
}

/// 出关's card, after the tap: the hours and what grew, counted up from 0
/// (`[data-countup]`, run by the page) — until put away or walked on.
export function emergedHtml(e, ctx) {
  const w = ctx.words, count = (n) => `<b data-countup="${esc(n)}">${esc(n)}</b>`;
  const lines = grownLines(e, w, count);
  // `age`: how long it has stood — a redraw picks its animation up where it was.
  return `<div class="card emerged${e.art ? ' gated' : ''}" style="--age:${-Math.round(e.age ?? 0)}ms">${gateOpen(e.art, ctx)}<div class="cardtitle">${esc(w.emergedTitle)}</div>
    <div>${esc(say(w.emergedHours, { h: '@H@' })).replace('@H@', count(e.hours))}</div>
    ${lines || `<div class="small dim">${esc(w.emergedNone)}</div>`}
    <div class="acts"><button class="act" data-emerged-close>${esc(w.emergedClose)}</button></div></div>`;
}

/// 差事 offered where he stands — ONE card, a row each: the title, who gives
/// it, what it pays, and 接下. A row opens in place to the giver's own words
/// (and 问询); a lone errand stands open. Not tapping is declining.
function offer(card, ctx) {
  const took = ctx.tookOffer, w = ctx.words;
  const posted = ctx.look?.offers ?? [];
  // The one just taken stays a moment, sealed, even after Look has let it go.
  const all = took && !posted.some((o) => o.id === took.id) ? [took, ...posted] : posted;
  if (!all.length) return '';
  const rows = all.map((o) => {
    if (took?.id === o.id) return tookRow(o, w);
    const open = all.length === 1 || ctx.offerRow === o.id;
    // What it pays, as the rules say it (`pays`); an older Look's `grant` else.
    const p = o.pays ?? o.grant ?? {};
    const pays = [p.progress ? `${w.xw} +${p.progress}` : '', p.wealth ? `${w.ls} +${p.wealth}` : '', p.stamina ? `${w.qi} +${p.stamina}` : ''].filter(Boolean).join(' · ');
    const head = `<div><b>${esc(o.title)}</b> <span class="small dim">${esc([o.who, pays].filter(Boolean).join(' · '))}</span></div>`;
    const chev = all.length > 1 ? `<span class="chev" aria-hidden="true">${open ? '▾' : '▸'}</span>` : '';
    return `<div class="offerrow${open ? ' open' : ''}"${all.length > 1 ? ` data-offerrow="${esc(o.id)}" role="button" tabindex="0" aria-expanded="${open}"` : ''}>
      ${head}<div class="acts">${chev}${doBtn(w.take, 'take', o.id)}</div></div>
      ${open ? `<div class="offerdetail"><div class="say">${esc(o.say)}</div><div class="acts">${askBtn(w.about, say(w.sayQuestAbout, { title: o.title }))}</div></div>` : ''}`;
  }).join('');
  return `<div class="card offer"><div class="cardtitle">${esc(say(w.offersTitle, { place: ctx.look?.place?.name ?? '' }))}</div>${rows}</div>`;
}

const tookRow = (o, w) => `<div class="offerrow taken"><div><b>${esc(o.title)}</b></div>
  <div class="acts"><span class="tookseal">${esc(w.took)}</span></div></div>`;

/// 论道 — the scholar's word game: before, one word to begin (Ling deals it);
/// under way, the prompt and how far along — answers are typed in the chat.
function lundao(card, ctx) {
  const l = ctx.look?.lundao, w = ctx.words;
  // Finished today: it says so — never a 开始 that the rules would refuse.
  if (l && (l.outcome === 'won' || l.outcome === 'lost')) {
    return `<div class="card lundao done"><div class="cardtitle">${esc(w.lundaoTitle)} · ${esc(l.name)}</div><div class="boarddone">${esc(l.outcome === 'won' ? w.lundaoWon : w.lundaoLost)}</div></div>`;
  }
  if (!l || l.outcome !== 'open') {
    return `<div class="card lundao"><div class="cardtitle">${esc(w.lundaoTitle)}</div><div class="small dim">${esc(w.lundaoOffer)}</div>
      <div class="acts">${sayBtn(w.lundaoBegin, w.sayLundao)}</div></div>`;
  }
  const dots = Array.from({ length: l.need }, (_, i) => `<i class="${i < l.good ? 'on' : ''}"></i>`).join('');
  const prompt = l.game === 'chengyu' ? say(w.lundaoChain, { last: l.last }) : l.game === 'feihua' ? say(w.lundaoKey, { key: l.prompt }) : say(w.lundaoUp, { up: l.prompt });
  return `<div class="card lundao"><div class="cardtitle">${esc(w.lundaoTitle)} · ${esc(l.name)}</div>
    <div class="lundaoprompt">${esc(prompt)}</div>
    <div class="lundaodots">${dots}<span class="small dim">${esc(say(w.lundaoMiss, { n: l.misses, max: l.max_misses }))}</span></div>
    <div class="small dim">${esc(w.lundaoHow)}</div></div>`;
}

/// 传闻 — today's rumor, its step where he stands: the label (传闻 · title · n/N,
/// the rules' words), the game and who asks it, and the thing itself — a board
/// dealt from the step's own id (never the day's practice), the riddle's
/// choices, the 论道 prompt (answered in the chat), or the beast the duel card
/// beside it fights. Ling tells the story around it; the card holds only facts.
function tale(card, ctx) {
  const t = ctx.look?.tale, st = t?.step, w = ctx.words;
  if (!st || t.ended || t.dropped) return '';
  const head = `<div class="cardtitle">${esc(t.label)}</div><div class="small dim">${esc(say(w.taleWhere, { game: st.game_name, who: st.giver?.name ?? '' }))}</div>`;
  return `<div class="card tale">${head}${taleBody(st, ctx)}${acts([{ label: w.about, ask: true, say: say(w.sayQuestAbout, { title: t.title }) }])}</div>`;
}
const TALE_BODY = {
  riddle: (st, ctx) => `<div class="say">${esc(st.riddle.q)}</div><div class="small dim">${esc(ctx.words.taleRiddle)}</div>
    <div class="acts">${st.riddle.choices.map((c) => `<button class="act" data-tale-answer="${esc(c)}">${esc(c)}</button>`).join('')}</div>`,
  lundao: (st, ctx) => {
    const l = st.lundao, w = ctx.words;
    const prompt = l.form === 'chengyu' ? say(w.lundaoChain, { last: l.last }) : l.form === 'feihua' ? say(w.lundaoKey, { key: l.prompt }) : say(w.lundaoUp, { up: l.prompt });
    const dots = Array.from({ length: l.need }, (_, i) => `<i class="${i < l.good ? 'on' : ''}"></i>`).join('');
    return `<div class="lundaoprompt">${esc(prompt)}</div><div class="lundaodots">${dots}<span class="small dim">${esc(say(w.lundaoMiss, { n: l.misses, max: l.max_misses }))}</span></div><div class="small dim">${esc(w.lundaoHow)}</div>`;
  },
  duel: (st, ctx) => `<div class="small">${esc(say(ctx.words.taleDuel, { name: st.creature?.name ?? '' }))}</div>`,
};
function taleBody(st, ctx) {
  if (TALE_BODY[st.game]) return TALE_BODY[st.game](st, ctx);
  if (st.won) return `<div class="small dim">${esc(ctx.words.taleKept)}</div>`;
  const g = st.board ? ctx.boardFor?.(st.board.id) : null;
  // In the one shell, 留 · ✕ at its top right from the first moment (Hanli 11-03), as every board: both put the step down
  // (lingjing.js closeBoard / keepGame → the tale's skip).
  const id = st.board?.id, out = g && !g.state?.won && !g.sent ? outHtml(ctx.lang, `data-board-keep="${esc(id)}"`, `data-board-close="${esc(id)}"`) : '';
  return g?.mod ? frameHtml({ id, title: st.board.title ?? g.mod.meta.name?.[ctx.lang] ?? g.mod.meta.name?.zh ?? '', lang: ctx.lang, timed: timedOf(g.mod), tall: tallOf(g.mod), out,
    how: forInput(g.mod.meta.how?.[ctx.lang] ?? g.mod.meta.how?.zh ?? ''), body: mountOnly(g.mod) ? mountHostHtml(id, esc) : `<div class="game" data-game="${esc(id)}">${g.mod.html(g.state, ctx.lang)}</div>` })
    : g ? frameHtml({ id, title: st.board?.title ?? '', lang: ctx.lang, out, body: boardHtml(g, ctx.words) }) : `<div class="dim small">…</div>`;
}

/// 所得 — the errands met here, each with what it paid and the next step.
export const HANDED_MS = 2600;
function handed(card, ctx) {
  const all = ctx.look?.handed ?? [], w = ctx.words;
  if (!all.length) return '';
  const rows = all.map((h) => {
    const p = h.paid ?? {};
    const pays = [p.progress ? `${w.xw} +${p.progress}` : '', p.wealth ? `${w.ls} +${p.wealth}` : '', h.gives ?? ''].filter(Boolean);
    const next = h.next ? `<div class="small">${esc(say(h.next.took ? w.handedNext : w.handedWait, { title: h.next.title, at: h.next.at?.name ?? h.next.at ?? '' }))}</div>` : '';
    // Fresh, it plays once: in with a gold flash, each pay popping after the
    // last (his, 2026-09-23: 给这个卡片加点动画). A redraw picks the animation
    // up where it was (a negative delay by its age), never restarts it.
    const age = ctx.handedAge?.(h.id) ?? Infinity, fresh = age < HANDED_MS;
    const at = (ms) => (fresh ? ` style="animation-delay:${Math.round(ms - age)}ms"` : '');
    const payHtml = pays.map((x, i) => `<span class="pay"${at(350 + i * 220)}>${esc(x)}</span>`).join('<span class="dot"> · </span>');
    return `<div class="handedrow${fresh ? ' fresh' : ''}"${at(0)}><div class="cardtitle">${esc(say(w.handedTitle, { title: h.title }))}</div>
      ${h.who ? `<div class="small dim">${esc(h.who)}</div>` : ''}${pays.length ? `<div class="pays">${payHtml}</div>` : ''}${next}</div>`;
  }).join('');
  return `<div class="card handed">${rows}</div>`;
}

/// What the goal says, in one line: what the cauldron asks, or the road, or
/// the chapter that has not opened.
function goalText(ctx) {
  const g = ctx.look?.waypoint, w = ctx.words;
  if (!g) return '';
  if (g.gate) return say(g.gate.kind === 'stage' ? w.goalStage : w.goalGate, g.gate);
  return g.text ?? (g.chapter ? say(g.opens ? w.goalWait : w.goalOpen, { title: g.title ?? '', opens: g.opens ? new Date(g.opens).toLocaleDateString(ctx.lang === 'zh' ? 'zh-CN' : 'en') : '' }) : '');
}

/// 下一步 — the stage never blank (Hanli, 2026-10-15): where the story goes and ONE tap toward it
/// (Move walks the whole road; the places passed are named), else the nearest work while the
/// cauldron waits on 修为; under it, what can be handed in. stage.mjs withNext puts it up.
const NEXT_WORDS = {
  zh: { title: '下一步', go: '去{name} ›', via: '经 {names}', work: '去{name}找事做 ›', idle: '四处走走：功课、传闻、斗法，都长修为。', ready: '可交 {n} ›' },
  en: { title: 'Next', go: 'Go to {name} ›', via: 'by way of {names}', work: 'Find work at {name} ›', idle: 'Walk about: practice, rumors and fights all raise cultivation.', ready: '{n} to hand in ›' },
};
function nextTo(look) {
  const g = look?.waypoint;
  // A cauldron's gate, or the world held still (rules/errands.mjs waypointOf `held`): no road to tap.
  if (g?.gate || g?.held) return null;
  const to = g?.toward ?? g?.place ?? null;
  return to && to.id !== look?.place?.id ? to : null;
}
function next(card, ctx) {
  const t = NEXT_WORDS[ctx.lang] ?? NEXT_WORDS.zh, look = ctx.look ?? {};
  // A 今 scene: its own way on — never the 古's goal, road, errands, book or 货郎 (stage.mjs withNext).
  if (sideLineOf(look)) return sideNext(t, look, ctx);
  // 主页 (rules/home.mjs): where Look carries it, the stage's default between passages.
  if (look.home) return homeHtml(look.home, ctx);
  const to = nextTo(look);
  const work = !to && look.work?.place && !look.work.here ? look.work.place : null;
  const go = to ? `<button class="act go primary" data-go="${esc(to.id)}">${esc(say(t.go, { name: to.name }))}</button>${to.via?.length ? `<div class="small dim">${esc(say(t.via, { names: to.via.join(' · ') }))}</div>` : ''}`
    : work ? `<button class="act go primary" data-go="${esc(work.id)}">${esc(say(t.work, { name: work.name }))}</button>` : '';
  const ready = (look.book ?? []).filter((q) => q.ready && !q.away).length + (look.kaifu?.ready ?? 0);
  const book = ready ? `<button class="act quiet" data-book${bookAt(firstReady(look))}>${esc(say(t.ready, { n: ready }))}</button>` : '';
  // A room that holds the way on (Look's place.guard): what it still asks, under the goal.
  const guard = look.place?.guard ? `<div class="small dim guardnote">${esc(look.place.guard)}</div>` : '';
  return `<div class="card next"><div class="cardtitle">${esc(t.title)}</div><div class="say">${esc(goalText(ctx) || t.idle)}${goalText(ctx) ? capMark(ctx) : ''}</div>${againWayHtml(ctx)}${guard}${visitorsLine(look)}<div class="acts">${go}${book}${visitorGo(look)}</div></div>`;
}

/// 主页 (Hanli 10-27; rules/home.mjs `home`): the 回 and the gate's bar with what it still asks (修为, today's 功课, about
/// how many boards), the ONE thing to do next (the rules' ranking), and what waits — each row a tap into its own sheet.
/// Facts from Look, words from here; the bar moves from where it stood (`ctx.homeFrom`, the page's last) to now.
export const HOME_WORDS = {
  zh: { stage: '阶段任务 · {step}', short: '还差 {n} 修为', chores: '功课 +{n}', plays: '约 {n} 局', playsMore: '再约 {n} 局', todo: '待办',
    resume: '接着读', way: '去{name} ›', turnin: '交差 · {title}', errand: '去办 · {title}', fight: '斗 · {title}', board: '开局 · {title}', happen: '{title} · 去',
    boardPays: '开局 · {title} · 修为 +{n}', take: '接下 · {title}', go: '去{name} ›', goWhat: '去{name} · {what}', wait: '{title} · {t}后', seclude: '闭关',
    ready: '可交 {n} · {title}', held: '{title} · {place}', heldBare: '{title}', gongke: '{name} · 修为 +{n}',
    tide: '兽潮 · 开局', yaoshou: '{title} · {place} · 还有 {n} 只', skipped: '收着的 {n} 局', waitAt: '{title} · {at} 再开', enough: '{what} · 够到圆满',
    door: '{door} · {step}即开', doorOpen: '{door} · 门已开', doorAt: '还在门外 · 在{here}' },
  en: { stage: 'Stage quest · {step}', short: '{n} cultivation to go', chores: 'chores +{n}', plays: 'about {n} games', playsMore: 'then about {n} games', todo: 'Waiting',
    resume: 'Read on', way: 'Go to {name} ›', turnin: 'Hand in · {title}', errand: 'Do it · {title}', fight: 'Fight · {title}', board: 'Play · {title}', happen: '{title} · go',
    boardPays: 'Play · {title} · cultivation +{n}', take: 'Take · {title}', go: 'Go to {name} ›', goWhat: 'To {name} · {what}', wait: '{title} · in {t}', seclude: 'Seclusion',
    ready: '{n} to hand in · {title}', held: '{title} · {place}', heldBare: '{title}', gongke: '{name} · cultivation +{n}',
    tide: 'Beast tide · play', yaoshou: '{title} · {place} · {n} left', skipped: '{n} games kept', waitAt: '{title} · opens again at {at}', enough: '{what} · fills the bar',
    door: '{door} · opens at {step}', doorOpen: '{door} · open', doorAt: 'Not inside yet · at {here}' },
};
/* The clock time `min` minutes from now, 「15:40」. */
const clockIn = (min) => { const d = new Date(Date.now() + Math.max(0, min ?? 0) * 60000); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const homeWait = (min, w) => { const m = Math.max(1, Math.round(min ?? 0)); return m >= 60 ? say(w.chanceHM, { h: Math.floor(m / 60), m: m % 60 }) : say(w.chanceM, { m }); };
const bareName = (name) => String(name ?? '').split(' · ').at(-1);
/* A way to grow stronger (rules/strengthen.mjs): its button, and under it ONE fact line — what the thing is and does, the
   odds against the fight he lost before → after (wayline.js) — with 问银月's ? beside it: she says why (Hanli 10-27:
   「去执事堂 · 买铁蒺藜, 如果是推荐玩家变强, 应该让yinyue解释一下, 为什么要买东西? 能增强什么」). `at`: next | todo. */
function homeWay(way, at, ctx) {
  const label = wayLabel(way, ctx.lang);
  if (!label) return '';
  const btn = `<button class="act ${at === 'next' ? 'primary' : 'quiet hometodo'}" data-home-way="${at}">${esc(label)}</button>`;
  const line = wayLine(way, ctx.lang), c = ctx.look?.companion;
  const ask = line && c?.joined && !c.away ? toolHtml('ask', (ctx.lang === 'en' ? 'Ask {name} why' : '问{name}为什么').replace('{name}', c.name ?? ''), `data-home-why="${at}"`) : '';
  return line ? `<div class="homeway ${at}">${btn}<div class="homewhy"><span class="small dim">${esc(line)}</span>${ask}</div></div>` : btn;
}
/* The one primary action, by the rules' kind: the page's own verb for each, never a model turn. */
const HOME_ACTS = {
  resume: (n, h) => `<button class="act primary" data-aside-resume>${esc(h.resume)}</button>`,
  way: (n, h) => `<button class="act go primary" data-go="${esc(n.place.id)}">${esc(say(h.way, { name: n.place.name }))}</button>`,
  turnin: (n, h) => `<button class="act primary do" data-do="turn" data-id="${esc(n.stage ? 'stage' : n.id)}">${esc(say(h.turnin, { title: n.title }))}</button>`,
  strengthen: (n, h, ctx) => homeWay(n.way, 'next', ctx),
  // A 功课 whose pay covers what the gate is short (rules/home.mjs): it opens the book, where the chore is done.
  gongke: (n, h) => `<button class="act primary" data-book${bookAt(`chore:${n.id}`)}>${esc(say(h.enough, { what: say(h.gongke, { name: n.means ?? n.title, n: n.progress }) }))}</button>`,
  errand: (n, h) => `<button class="act primary" data-book${bookAt(`errand:${n.id}`)}>${esc(say(h.errand, { title: n.title }))}</button>`,
  fight: (n, h) => `<button class="act primary" data-duel-start="${esc(n.id)}">${esc(say(h.fight, { title: n.title ?? '' }))}</button>`,
  board: (n, h) => { const t = n.progress ? say(h.boardPays, { title: n.title, n: n.progress }) : say(h.board, { title: n.title }); return `<button class="act primary" data-play="${esc(n.id)}">${esc(n.enough ? say(h.enough, { what: t }) : t)}</button>`; },
  // 观里的事 lit this 时辰 (rules/home.mjs happeningNext): where he stands, its game opens; away, the way there (place · who · 去).
  happening: (n, h) => (n.here && n.task
    ? `<button class="act primary" data-play="${esc(n.task)}">${esc(say(h.board, { title: n.game_title ?? n.title }))}</button>`
    : `<button class="act go primary" data-go="${esc(n.place.id)}">${esc(say(h.happen, { title: n.title }))}</button>`),
  take: (n, h) => `<button class="act primary do" data-do="take" data-id="${esc(n.id)}">${esc(say(h.take, { title: n.title }))}</button>`,
  go: (n, h) => `<button class="act go primary" data-go="${esc(n.place.id)}">${esc(n.titles?.length ? say(h.goWhat, { name: bareName(n.place.name), what: n.titles.join(' · ') }) : say(h.go, { name: n.place.name }))}</button>`,
  wait: (n, h, ctx) => `<div class="small dim homewait">${esc(say(h.wait, { title: n.title, t: homeWait(n.wait_min, ctx.words) }))}</div>`,
  seclude: (n, h) => `<button class="act primary" data-seclude-open>${esc(h.seclude)}</button>`,
};
/* What waits, one quiet row each. */
const HOME_TODO = {
  ready: (r, h, ctx) => `<button class="act quiet hometodo" data-book${bookAt(firstReady(ctx?.look))}>${esc(say(h.ready, { n: r.n, title: r.title }))}</button>`,
  // An errand in hand: named by its next place, and the tap is its row's own next act (rules/errand-line.mjs `go`) —
  // where that is here and nothing but the book acts (a fight on the stage, 交差), the book (Hanli 10-28: 「点dashboard的待办
  // "彭城的药钱 · 执事堂" 也没反应」 — a walk to where he stood).
  held: (r, h, ctx) => {
    const label = r.place ? say(h.held, { title: r.title, place: bareName(r.place.name) }) : say(h.heldBare, { title: r.title });
    const go = r.go && r.go.does !== 'turn' ? errandGo({ ...r.go, label }, ctx, 'quiet hometodo') : '';
    return go || `<button class="act quiet hometodo" data-book${bookAt(r.id ? `errand:${r.id}` : null)}>${esc(label)}</button>`;
  },
  gongke: (r, h) => `<button class="act quiet hometodo" data-book${bookAt(`chore:${r.id}`)}>${esc(say(h.gongke, { name: r.means ?? r.title, n: r.progress }))}</button>`,
  tide: (r, h) => `<button class="act quiet hometodo" data-play="${esc(r.id)}">${esc(r.qiecuo ? say(h.board, { title: r.title }) : h.tide)}</button>`,
  // 妖兽出没 (rules/yaoshou.mjs): a batch up — the tap walks there.
  yaoshou: (r, h) => (r.place ? `<button class="act quiet hometodo" data-go="${esc(r.place.id)}">${esc(say(h.yaoshou, { title: r.title, place: bareName(r.place.name), n: r.left }))}</button>` : ''),
  // A cooldown: the tap says when it opens again, on the clock (Hanli 10-28: every 待办 answers a tap).
  wait: (r, h, ctx) => `<button class="act quiet hometodo" data-home-wait="${esc(say(h.waitAt, { title: r.title, at: clockIn(r.wait_min) }))}">${esc(say(h.wait, { title: r.title, t: homeWait(r.wait_min, ctx.words) }))}</button>`,
  // 收着的棋局 (rules/skips.mjs keepBoard): the row opens the list in the 事 book.
  skipped: (r, h) => (r.id ? `<button class="act quiet hometodo" data-kept-open>${esc(say(h.skipped, { n: r.n }))}</button>`
    : `<span class="small dim hometodo">${esc(say(h.skipped, { n: r.n }))}</span>`),
  strengthen: (r, h, ctx) => homeWay(r.way, 'todo', ctx),
};
/// 秘境石门 (Look's `door`, world.mjs doorOf): the story at a sealed instance's door, he not yet in — where the door is
/// and what opens it, 「沉鼎秘境 · 石门 · 练气二层圆满即开」 (Hanli 10-27 at 渡口: 「上面显示剧情是秘境里, 对吧」).
export function doorLine(door, lang) {
  if (!door?.place) return '';
  const h = HOME_WORDS[lang] ?? HOME_WORDS.zh;
  return door.step && !door.met ? say(h.door, { door: door.place.name, step: door.step }) : say(h.doorOpen, { door: door.place.name });
}
/* The gate's bar: the step, where he stands, what it still asks — 「146/470 · 还差 324 修为 · 功课 +201 · 再约 5 局」. */
function homeGate(g, h, ctx) {
  const of = Math.max(1, g.of), at = Math.min(of, g.progress), pct = Math.round((100 * at) / of);
  const from = Number.isFinite(ctx.homeFrom) && ctx.homeFrom < pct ? ctx.homeFrom : pct;
  const asks = [`${at}/${of}`, say(h.short, { n: g.short }), g.chores ? say(h.chores, { n: g.chores }) : '',
    g.plays ? say(g.chores ? h.playsMore : h.plays, { n: g.plays }) : ''].filter(Boolean).join(' · ');
  return `<div class="homegate"><div class="small">${esc(say(h.stage, { step: g.step }))}</div>`
    + `<div class="gatebar homebar" role="progressbar" aria-valuemin="0" aria-valuemax="${of}" aria-valuenow="${at}"><i style="width:${from}%" data-to="${pct}"></i></div>`
    + `<div class="small dim">${esc(asks)}</div></div>`;
}
function homeHtml(home, ctx) {
  const h = HOME_WORDS[ctx.lang] ?? HOME_WORDS.zh, look = ctx.look ?? {}, n = home.next;
  const head = look.chapter?.title ? `<div class="small dim homehui">${esc(look.chapter.title)}</div>` : '';
  const goal = home.gate ? homeGate(home.gate, h, ctx) : `<div class="say">${esc(goalText(ctx) || (NEXT_WORDS[ctx.lang] ?? NEXT_WORDS.zh).idle)}</div>`;
  // At a sealed instance's door, not yet in: where the door is and what opens it, and where he stands.
  const d = look.door, door = d ? `<div class="say homedoor">${esc(doorLine(d, ctx.lang))}</div>${d.here ? '' : `<div class="small dim">${esc(say(h.doorAt, { here: look.place?.name ?? '' }))}</div>`}` : '';
  const act = n ? HOME_ACTS[n.kind]?.(n, h, ctx) ?? '' : '';
  const todo = (home.todo ?? []).map((r) => HOME_TODO[r.kind]?.(r, h, ctx) ?? '').filter(Boolean).join('');
  const guard = look.place?.guard ? `<div class="small dim guardnote">${esc(look.place.guard)}</div>` : '';
  return `<div class="card next home">${head}${door}${goal}${againWayHtml(ctx)}${guard}<div class="acts homeact">${act}</div>`
    + `${todo || visitorsLine(look) ? `<div class="hometodos"><div class="small dim">${esc(h.todo)}</div>${visitorsLine(look)}<div class="acts">${todo}${visitorGo(look)}</div></div>` : ''}</div>`;
}

/// An errand handed in (Quest turn): what it found (`seen`, the 香烛铺's ledger), what it paid, and the
/// way back to the story — 下一步's own go (live, 2026-10-15: the payoff was never shown, nothing led on).
export function handinHtml(h, ctx) {
  const t = NEXT_WORDS[ctx.lang] ?? NEXT_WORDS.zh, w = ctx.words, look = ctx.look ?? {};
  const to = sideLineOf(look) ? null : nextTo(look);
  const pays = [w.turnedDone, ...turnedPays(h.paid, w, ctx.lang)].join(' · ');
  const go = to ? `<button class="act go primary" data-go="${esc(to.id)}">${esc(say(t.go, { name: to.name }))}</button>` : '';
  return `<div class="card handin"><div class="cardtitle">${esc(h.title)}</div>${h.seen ? `<div class="say">${esc(h.seen)}</div>` : ''}<div class="small dim">${esc(pays)}</div>`
    + `<div class="acts">${go}<button class="act quiet" data-handin-close>${esc(w.closeAway)}</button></div></div>`;
}

/// 下一步 on a side line: where the 今 scene stands and its ways on, each tapped as the scene card's.
function sideNext(t, look, ctx) {
  const steps = sideStep(look);
  if (!steps.length) return '';
  const acts = steps.map((st) => panelTapHtml(st.quiet ? { ...st, quiet: null } : st, ctx.panelBusy ?? null, ctx.words)).join('');
  return `<div class="card next"><div class="cardtitle">${esc(t.title)}</div><div class="say">${esc(look.scene.spot ?? look.scene.place ?? '')}</div><div class="acts">${acts}</div></div>`;
}

/// A visiting shop in season (rules/visiting.mjs): its own line — 「货郎今日上山 · 演武场」 or
/// 「货郎 · 2 日后上山」 — and, on its day, one tap to walk there.
const visitorsLine = (look) => (look.visitors ?? []).map((st) => `<div class="small dim visitornote">${esc(st.say)}</div>`).join('');
const visitorGo = (look) => (look.visitors ?? []).filter((st) => st.today && st.place.id !== look.place?.id)
  .map((st) => `<button class="act go quiet" data-go="${esc(st.place.id)}">${esc(st.place.name)} ›</button>`).join('');

/* Where he stands toward a gate: 「如今 练气四层 · 520/660」; a realm in 段 names its step with its own ·
   (「结丹 · 小成」, Look's tier.duan), so the count follows it with a space — 「如今 结丹 · 小成 206/3650」. */
const nowSay = (now, ctx) => say(ctx.look?.tier?.duan ? ctx.words.goalNowDuan : ctx.words.goalNow, now);
/* At the 回's cap (Look's `capped.story`, rules/cap.mjs capStory; Hanli 11-03): the story goal is the way past it, so it
   wears a short mark — 「破境在此」. Only on the story's own goal: never on a cauldron's gate or a held world's. */
const capStoryOf = (look) => (look?.capped?.story && !look.waypoint?.gate ? look.capped.story : null);
const capMark = (ctx) => (capStoryOf(ctx.look) ? ` <b class="capmark">${esc(ctx.words.capMark)}</b>` : '');
/// The goal on the stage: one slim line, nothing to tap. The rest is behind
/// the 事 chip (`bookPopHtml`). A cauldron that waits on cultivation says
/// what it asks and where he stands.
function goal(card, ctx) {
  const g = ctx.look?.waypoint, text = goalText(ctx);
  if (!text) return '';
  const now = g.gate ? ` — ${nowSay(g.gate.now, ctx)}` : '';
  // Short of the gate, the line names the next thing to do — never only
  // 「差事、功课、奇遇，都长修为」 with nothing to point at (2026-09-23).
  const k = g.gate ? ctx.look?.work : null;
  const next = k ? `<div class="goalnext">${esc(say(k.kind === 'beast' ? ctx.words.goalBeast : ctx.words.goalWork, { name: k.here ? ctx.words.needHere : k.place.name, what: (k.titles ?? []).join(' · ') }))}</div>` : '';
  return `<div class="goalline"><span class="lbl">${esc(ctx.words.goalTitle)}</span> ${esc(text)}${esc(now)}${capMark(ctx)}${next}</div>`;
}

/// The 事 chip on the top bar: how many things are in hand, and — never
/// behind a click — that one of them can be handed in (his rule, 2026-08-05:
/// progress and result are always visible). Nothing to show, no chip.
/* 机缘 — how long it still lasts, counted by the page from the rules' `until`.
   Gone once taken or missed. */
export function chanceLeft(c, now = Date.now()) {
  if (!c || c.taken || c.missed || !c.until) return null;
  const mins = Math.ceil((new Date(c.until) - now) / 60000);
  return mins > 0 ? mins : null;
}
const hm = (mins, w) => (mins >= 60 ? say(w.chanceHM, { h: Math.floor(mins / 60), m: mins % 60 }) : say(w.chanceM, { m: mins }));
function chanceRow(ctx) {
  const c = ctx.look?.chance, w = ctx.words, left = chanceLeft(c);
  if (!left) return '';
  // What it is and one tap to it (2026-09-25, "这个是什么, 不能点呢"): the
  // row said only a place and a clock. There, the stage holds its 收下.
  const go = c.here ? '' : bookGo(say(w.go, { name: c.place.name }), c.place.id, ctx);
  return taskRow({ id: 'chance', tag: 'chance', title: say(w.chanceTitle, { place: c.place.name }), meta: c.here ? w.chanceHere : say(w.chanceLeft, { t: hm(left, w) }),
    pays: c.here ? w.chanceLine : w.chanceWhat, act: go, cls: ` chance${left <= 30 ? ' soon' : ''}`, expand: false }, ctx);
}

/// 「全部 ›」 — the tray's last chip (Hanli 2026-11-04: the footer's 「事 N」 is gone, the tray is the head of the one list):
/// a tap opens 事, the whole list; what can be handed in rides on it as a seal-red 「交N」, never behind a click.
/// Before the prologue's gate (Look's `locked`) there is no 事 at all — unless 开府 opened at an earlier gate (Hanli,
/// 2026-10-22: on meeting 银月): then it holds 一次 alone.
export function allChipHtml(ctx) {
  if (shut(ctx.look, 'errands') && !ctx.look?.kaifu) return '';
  const items = agendaOf(ctx.look), w = ctx.words, lucky = chanceLeft(ctx.look?.chance) ? 1 : 0;
  if (!items.length) return '';
  const ready = agendaReady(items);
  const title = [say(w.agendaAllTip, { n: items.length }), ready ? say(w.bookReady, { n: ready }) : '', lucky ? w.chanceChip : ''].filter(Boolean).join(' · ');
  const due = ready ? `<b class="due">${esc(say(w.bookDue, { n: ready }))}</b>` : lucky ? '<i class="dot" aria-hidden="true"></i>' : '';
  return `<button class="bookchip allchip${ready ? ' ready' : ''}${lucky ? ' lucky' : ''}${ctx.bookFresh ? ' fresh' : ''}" data-book aria-expanded="${ctx.bookOpen ? 'true' : 'false'}" title="${esc(title)}">${esc(w.agendaAll)}${due}</button>`;
}

/* Where an opener of 事 lands (lingjing.js openBook): an item's key, or a group (`group:other`). */
const bookAt = (key) => (key ? ` data-book-at="${esc(key)}"` : '');
/* The first item that can be handed in, else the group it would stand in. */
const firstReady = (look) => agendaOf(look).find((i) => i.ready)?.key ?? 'group:other';

/* Look's `agenda` (rules/agenda.mjs): ONE ordered list, 主线 · 目标 · 其他, each item a reference to where its facts are. */
/* A Look without it (one drawn by hand, a test's): the same rule read off what it does carry. */
export const agendaOf = (look) => look?.agenda ?? (look ? agendaLook(null, null, look, look.tray ?? [], look.tray_hour ?? null) : []);
export const AGENDA_GROUPS = ['main', 'goal', 'other'];
/* The item's key on its first element: the tray card and the 事 row of one item carry the same `data-agenda`. */
const keyed = (html, key, at = false) => (html ? html.replace(/^(\s*<[a-z]+[^>]*)>/i, `$1 data-agenda="${esc(key)}"${at ? ` data-agenda-at="${esc(key)}"` : ''}>`) : '');
/* 「练气五层 ↑」 — a repeatable that serves the stage quest (the item's `serves`, the rules' fact; the words the page's). */
const servesHtml = (i, w) => (i?.serves ? ` <b class="serves">${esc(say(w.agendaServes, { step: i.serves }))}</b>` : '');

/* The goal line — 「眼下要做的 · …」 and ONE tap toward it (Hanli 10-28: 「显示当下要做的是去秘境, 但是无法点击进入秘境」): the next
   road, else the place, never where he stands, never while the world is held (a 秘境探险 run) or a cauldron waits on the peak.
   The province only when it is not the one he stands in (live, 2026-10-15: 「→ 断崖下 · 徐州」 inside the 秘境). */
function goalHeadHtml(ctx) {
  const g = ctx.look?.waypoint, w = ctx.words;
  if (!g) return capHead(ctx);
  const away = g.province && g.province !== ctx.look?.place?.province?.name ? g.province : '';
  const where = g.place ? `${g.place.name}${away ? ` · ${away}` : ''}` : away;
  const here = ctx.look?.place?.id, goTo = !g.held && !g.gate ? (g.toward ?? (g.place?.id && g.place.id !== here ? g.place : null)) : null;
  const story = !goTo && !g.held && !g.gate && g.place?.id === here
    ? agendaOf(ctx.look).find((i) => i.group === 'main' && i.kind === 'task') : null;
  const task = story && (ctx.look.tasks ?? []).find((t) => t.id === story.id);
  const start = task ? boardActionHtml(task, ctx) : '';
  return `<div class="bookgoal th-main"><span class="lbl">${esc(w.goalTitle)}</span> <span>${esc(goalText(ctx))}</span>${capMark(ctx)}${where ? ` <span class="small dim">→ ${esc(where)}</span>` : ''}${goTo ? ` <button class="act go quiet" data-go="${esc(goTo.id)}"${ctx.look?.seclusion_move_hold ? ` disabled title="${esc(ctx.look.seclusion_move_hold)}"` : ''}>${esc(say(w.goalGo, { name: goTo.name }))}</button>` : ''}
    ${start}${g.gate ? `<div class="small dim">${esc(nowSay(g.gate.now, ctx))} · ${esc(w.goalGrow)}</div>` : ''}${againWayHtml(ctx)}</div>`;
}

/* Each kind of item, drawn as a row of the 事 view from Look's own facts; `ctx.compact` — the same row as a tray card. */
const lifeOf = (look, id) => (look.quests ?? []).find((q) => q.id === id);
const bookOf = (look, id) => (look.book ?? []).find((q) => q.id === id);
const AGENDA_ROW = {
  way: (i, ctx) => goalHeadHtml(ctx),
  here: (i, ctx) => capHead(ctx),
  // Leading (the stage quest holds the story): the goal line rides under it, in the 事 view only.
  stage: (i, ctx) => stageRow(ctx.look, ctx) + (i.way && !ctx.compact ? goalHeadHtml(ctx) : ''),
  task: (i, ctx) => { const t = (ctx.look.tasks ?? []).find((x) => x.id === i.id); return t ? boardRowHtml(t, i, ctx) : ''; },
  tray: (i, ctx) => { const e = (ctx.look.tray ?? []).find((x) => x.id === i.id); return e ? trayRowHtml(e, ctx) : ''; },
  // 小游戏池's heading over this 时辰's games: when they change — or, all played, the line that says so and when the next come.
  happen: (i, ctx) => (ctx.compact ? '' : `<div class="thead small dim poolhead happenhead">${esc(say(ctx.words.agendaHappen, { n: i.n ?? '' }))}</div>`),
  hour: (i, ctx) => (ctx.compact ? '' : `<div class="thead small dim poolhead${i.all ? ' allplayed' : ''}">${esc(i.all ? say(ctx.words.trayAllPlayed, { next: ctx.words.shichen[((ctx.look.tray_hour?.i ?? 0) + 1) % 12] }) : say(ctx.words.agendaPool, { n: i.ends_min }))}</div>`),
  kept: (i, ctx) => (ctx.compact ? keptChipHtml(ctx) : keptGroupHtml(ctx)),
  errand: (i, ctx) => { const q = bookOf(ctx.look, i.id); return q ? errandRow(q, ctx) : ''; },
  chore: (i, ctx) => { const q = bookOf(ctx.look, i.id); return q?.chore ? choreRow(q, lifeOf(ctx.look, q.id), ctx) : ''; },
  chance: (i, ctx) => chanceRow(ctx),
  kaifu: (i, ctx) => { const k = ctx.look.kaifu; return ctx.compact ? kaifuCardHtml(k, ctx) : kaifuGroup(k, kaifuRows(k, turnedNow(ctx), ctx), ctx); },
  offer: (i, ctx) => { const o = (ctx.look.offers ?? []).find((x) => x.id === i.id); return o ? offerRow(o, ctx) : ''; },
  work: (i, ctx) => workRowHtml(ctx),
  visitor: (i, ctx) => { const v = (ctx.look.visitors ?? []).find((x) => (x.place?.id ?? x.say) === i.id); return v ? visitorRowHtml(v, ctx) : ''; },
  aim: (i, ctx) => aimRowHtml(ctx),
};
const turnedNow = (ctx) => (ctx.turned && Date.now() - ctx.turned.at <= TURNED_MS ? ctx.turned : null);
/* One item as its 事 row (or, `compact`, its tray card's body), its serving mark on its line. */
export function agendaRowHtml(i, ctx) {
  const draw = AGENDA_ROW[i.kind];
  return draw ? draw(i, { ...ctx, rowMark: servesHtml(i, ctx.words) }) : '';
}

/* A story board (or an errand's, a hosted one) as a 事 row: its title, and 开局 when it can be played. */
// Look carries the refusal from rules/seclusion.mjs; the page only renders it.
const heldAttr = (e) => e.held ? ` disabled title="${esc(e.held_say)}"` : '';
function boardActionHtml(t, ctx) {
  const w = ctx.words, play = t.kind === 'board' && t.status === 'offered' && !t.won;
  return play ? `<button class="act" data-play="${esc(t.id)}"${t.held ? heldAttr(t) : boardShut(t, ctx) ? ` disabled title="${esc(w.emptyNoPlay)}"` : ''}>${esc(t.light && t.open ? w.playOn : t.game && t.game !== 'lianliankan' ? w.playGame : w.play)}</button>` : '';
}
function boardRowHtml(t, i, ctx) {
  const w = ctx.words, act = boardActionHtml(t, ctx);
  return taskRow({ id: `task-${t.id}`, tag: i.group === 'main' ? 'main' : 'board', title: t.title, meta: t.won ? w.keptWin : '', act, expand: false, thread: i.group === 'main' ? 'main' : null }, ctx);
}
/* A tray entry (a game beside the story, a cooldown) as a 事 row: what it is, what is left and where, its one button. */
function trayRowHtml(e, ctx) {
  const w = ctx.words, title = e.title ?? (e.id === 'mijing' && e.realm_runs != null ? w.realmTitle : w.trayName[e.id] ?? w.trayName[e.kind] ?? e.id);
  const open = e.act === 'open' && TRAY_OPEN[e.opens];
  const act = open ? `<button class="act" ${open(e)}${heldAttr(e)}>${esc(e.resume ? w.playOn : w.trayOpen)}</button>`
    : e.act === 'go' ? `<button class="act go" data-go="${esc(e.go.id)}"${heldAttr(e)}>${esc(say(w.trayGo, { name: e.go.name }))}</button>` : '';
  const cool = e.seg === 'cool', meta = [trayMeta(e, ctx), cool ? waitWords(waitLeft(e), ctx) : ''].filter(Boolean).join(' · ');
  return taskRow({ id: `tray-${e.id}`, tag: 'play', title, meta, act, expand: false, cls: cool ? ' waits cool' : e.seg === 'notice' ? ' waits' : '' }, ctx);
}
/* 执事堂's work a walk away: 「{name}有差事」 and the walk. */
function workRowHtml(ctx) {
  const work = ctx.look.work, w = ctx.words;
  if (!work || work.here) return '';
  return taskRow({ id: 'work', tag: 'errand', title: say(w.workAt, { name: work.place.name }), meta: (work.titles ?? []).join(' · '), act: bookGo(say(w.go, { name: work.place.name }), work.place.id, ctx), expand: false }, ctx);
}
/* A visiting shop: on its day, a row with the walk there; else when it comes, dimmed. */
function visitorRowHtml(st, ctx) {
  const w = ctx.words, go = st.today && st.place.id !== ctx.look.place?.id ? bookGo(say(w.go, { name: st.place.name }), st.place.id, ctx) : '';
  return taskRow({ id: `visitor-${st.place.id}`, tag: 'visitor', title: st.say, act: go, cls: st.today ? '' : ' waits', expand: false }, ctx);
}
/* What the stage quest's work points at, when nothing in the tray or the book stands for it: 「赤狐 · 上山路」 and the walk. */
function aimRowHtml(ctx) {
  const k = ctx.look.stage_quest?.work, w = ctx.words;
  if (!k?.place) return '';
  const act = k.here ? '' : bookGo(say(w.go, { name: k.place.name }), k.place.id, ctx);
  return taskRow({ id: 'aim', tag: 'aim', title: say(w.agendaAim, { what: (k.titles ?? []).join(' · '), name: k.here ? w.needHere : k.place.name }), act, expand: false }, ctx);
}
/* 开府 as a tray card: 「开府 3/7」 and, done rows waiting, its one 交差 for all. */
function kaifuCardHtml(k, ctx) {
  if (!k) return '';
  const w = ctx.words, all = k.ready ? `<button class="act do" data-do="turn" data-id="kaifu">${esc(k.ready > 1 ? say(w.kaifuAll, { n: k.ready }) : w.turnIn)}</button>` : '';
  return `<div class="bookrow trow${k.ready ? ' ready' : ''}"><span class="tag t-once">${esc(w.tags?.once ?? 'once')}</span><div class="tmain"><div class="tline"><b>${esc(say(w.kaifuHead, { n: k.done, of: k.of }))}</b></div></div><div class="tact">${all}</div></div>`;
}

/// 事 — the whole list (Hanli 2026-11-04: the tray and the 事 book are ONE list at two sizes): 主线, 目标, 其他, each item
/// once, in Look's order (rules/agenda.mjs) — the tray shows its head. A row keeps its details and pay as before; a hand-in
/// just tapped stays a moment at the top of 其他, and 「▸ 已交 n」 is folded at the end. An empty group is not drawn.
export function bookPopHtml(ctx) {
  const w = ctx.words, look = ctx.look ?? {}, items = agendaOf(look), turned = turnedNow(ctx);
  const sq = look.stage_quest, goalHead = sq?.step ? say(w.agendaGoal, { step: sq.step }) : w.agendaGoalBare;
  const heads = { main: w.agendaMain, goal: goalHead, other: w.agendaOther };
  // 人间功课's marks — the 护山大阵, the week's rows, the day against its cap — over the first chore (Look's `gongke`, from 入门 on).
  const marks = gongkeMarksHtml(look.gongke, ctx.lang), firstChore = items.find((i) => i.kind === 'chore')?.key;
  const body = AGENDA_GROUPS.map((g) => {
    const rows = items.filter((i) => i.group === g && !(turned && i.id === turned.id))
      .map((i) => (i.key === firstChore && marks ? marks : '') + keyed(agendaRowHtml(i, ctx), i.key)).filter(Boolean);
    if (g === 'other' && turned) rows.unshift(turnedRow(turned, ctx));
    return rows.length ? `<div class="tgroup agroup g-${g}" data-agenda-group="${g}"><div class="thead small dim">${esc(heads[g])}</div>${rows.join('')}</div>` : '';
  }).join('');
  const done = doneFold(doneRows(ctx), w);
  return `<div class="bookpop agendapop" role="dialog">${popX(ctx.lang)}${ctx.doNote ? `<div class="donote">${esc(ctx.doNote)}</div>` : ''}${body}${done}${body || done ? '' : `<div class="small dim">${esc(w.bookNone)}</div>`}</div>`;
}

/* 收着的棋局 (Look's `kept`, rules/skips.mjs keepBoard): each board he kept — its title, where and when — 玩 takes it up,
   丢 lets it go. Never offered by itself. In the 事 book; the tray's 「收着 n」 opens the book here. */
const keptWhen = (at, lang) => { const d = at ? new Date(at) : null; return d && !Number.isNaN(+d) ? `${d.getMonth() + 1}${lang === 'en' ? '/' : '月'}${d.getDate()}${lang === 'en' ? '' : '日'}` : ''; };
export function keptGroupHtml(ctx) {
  const list = ctx.look?.kept ?? [], w = ctx.words;
  if (!list.length) return '';
  const rows = list.map((k) => `<div class="trow kept" data-kept-row="${esc(k.id)}"><span class="ttitle"${k.line ? ` title="${esc(k.line)}"` : ''}>${esc(k.title)}</span>`
    + ` <span class="small dim">${esc([k.where, keptWhen(k.at, ctx.lang)].filter(Boolean).join(' · '))}</span>`
    + ` <button class="act quiet" data-kept-play="${esc(k.id)}">${esc(w.keptPlay)}</button><button class="act quiet" data-kept-drop="${esc(k.id)}">${esc(w.keptDrop)}</button></div>`);
  return `<div class="tgroup kept" id="kept-group"><div class="thead small dim">${esc(say(w.keptGroup, { n: list.length }))}</div>${rows.join('')}</div>`;
}
/* The tray's chip for it: 「收着 n」, a tap opens the 事 book at the list. */
export const keptChipHtml = (ctx) => ((ctx.look?.kept ?? []).length ? `<button class="bookchip keptchip" data-kept-open>${esc(say(ctx.words.keptChip, { n: ctx.look.kept.length }))}</button>` : '');

/* The 事 book's head at the cap while he stands in the story's scene (no goal line: the stage holds it) — what the top
   bar's 「走剧情破境 ›」 opens to: the story is right here, and where. No road to tap. */
function capHead(ctx) {
  const s = capStoryOf(ctx.look), w = ctx.words;
  if (!s?.here) return '';
  return `<div class="bookgoal th-main"><span class="lbl">${esc(w.goalTitle)}</span> <span>${esc(say(w.capHere, { place: s.place?.name ?? '' }))}</span>${capMark(ctx)}</div>`;
}

/* 「▸ 已交 n」's rows: today's chores counted, the 一次 steps handed in (the page's `kaifu` read), the stages paid, and those
   settled by themselves on a load (补发 is paid as the save loads, rules/gates.mjs settleStages — never a row to claim). */
function doneRows(ctx) {
  const look = ctx.look ?? {}, w = ctx.words, quests = look.quests ?? [], out = {};
  // 已交: today's chores counted and the 一次 steps handed in.
  out.done = [
    ...quests.filter((q) => q.paid && q.period !== 'once').map((q) => ({ tag: periodTag(q.period), title: q.title, device: q.device, stamp: gongkeBits(look.gongke?.rows?.find((r) => r.id === q.id), ctx.lang).stamp })),
    ...(ctx.kaifu ?? []).filter((r) => r.paid).map((r) => ({ tag: 'once', title: r.title, device: r.device })),
    ...(look.stages_paid ?? []).map((step) => ({ tag: 'stage', title: say(w.stageDone, { step }) })),
    ...(look.stage_back ? [{ tag: 'stage', title: say(w.stageBack, { n: look.stage_back.n, steps: look.stage_back.steps.join(w.listSep) }), stamp: say(w.stageBackPaid, { n: look.stage_back.wealth }) }] : []),
  ];
  return out.done;
}

/// 阶段任务: 「阶段任务 · 练气四层圆满」 with where he stands (520/660) and, short of it, one tap to the work
/// that raises 修为 (Look's `work`); full, it reads 已圆满 and the story goes on. Look's `stage_quest`.
function stageRow(look, ctx) {
  const st = look.stage_quest, w = ctx.words;
  if (!st) return '';
  const w0 = st.work ?? look.work, work = !st.met && w0 && !w0.here ? w0 : null;
  const meta = st.met ? w.stageMet : `${nowSay(st.now, ctx)}${work ? ` · ${say(w.stageWork, { name: work.place.name })}` : ''}`;
  // Met, it is handed in like any errand (rules/gates.mjs stageTurn): 交差, and its 灵石 shows.
  // Short with no errand or beast to walk to: the 主页's one next act that earns 修为 (cultivateActs' first), never nothing.
  const n = look.home?.next, earn = !st.met && !work && n && EARNS_NEXT.has(n.kind) && n.kind !== 'gongke' ? HOME_ACTS[n.kind](n, HOME_WORDS[ctx.lang] ?? HOME_WORDS.zh, ctx) : '';
  const act = st.met ? doBtn(w.turnIn, 'turn', 'stage') : work ? bookGo(say(w.go, { name: work.place.name }), work.place.id, ctx) : earn;
  return taskRow({ id: 'stage', tag: 'stage', title: say(w.stageTitle, { step: st.step }), meta, pays: st.met ? paysLine(st.pays, w) : '', act, ready: st.met, expand: false, thread: 'main' }, ctx);
}

/// One task, one row: its tag, the device glyph, the title (· giver), the
/// progress / period / place, the pay under it, and ONE action on the right
/// (under the title on a phone). The row is the tap — it opens to the giver's
/// words, the pay and 问询; only the action is a button of its own.
/// `thread` — 主线 · 人物线 · 杂务 (design.md § 剧情 × 开放世界): the row's colour, gold · silver · grey,
/// a line down its left edge; the tag says what kind of task, the thread whose story it is.
function taskRow({ id, tag, device, title, who, meta, steps = null, pays, paysHtml = '', act = "", ready = false, cls = "", expand = true, detail = null, attr = "data-bookrow", thread = null }, ctx) {
  expand = expand && !ctx.compact;
  const w = ctx.words, open = expand && (ctx.bookRow === id || ctx.offerRow === id);
  const tap = expand ? ` ${attr}="${esc(id)}" role="button" tabindex="0" aria-expanded="${open}"` : '';
  const line = `${device ? `<span class="device">${esc(deviceMark(device))}</span> ` : ''}<b>${esc(title)}</b>${ctx.rowMark ?? ''}${who ? ` <span class="small dim">· ${esc(who)}</span>` : ''}${meta ? ` <span class="small dim tmeta">${esc(meta)}</span>` : ''}`;
  return `<div class="bookrow trow${ready ? ' ready' : ''}${open ? ' open' : ''}${thread ? ` th-${esc(thread)}` : ''}${cls}"${tap}>
    <span class="tag t-${esc(tag)}">${esc(w.tags?.[tag] ?? tag)}</span>
    <div class="tmain"><div class="tline">${line}</div>${steps ? stepsHtml(steps) : ''}${paysHtml ? `<div class="small tpay">${paysHtml}</div>` : pays ? `<div class="small tpay">${esc(pays)}</div>` : ''}</div>
    <div class="tact">${act}</div></div>${open && typeof detail === 'function' ? detail() : ''}`;
}

/* An errand's steps, one line each with its own place, then who takes it — the rules' words as they are
   (rules/errand-line.mjs; Hanli 10-28: 「彭城的药钱, 没有提示」 under 「带 0/1 · 就在此处」). */
const stepsHtml = (lines) => `<div class="small tsteps">${lines.map((l) => `<div class="tstep${l.done ? ' done' : ''}">${l.done ? '✓ ' : ''}${esc(l.text)}</div>`).join('')}</div>`;
const errandSteps = (q) => (q.steps?.length ? [...q.steps, ...(q.hand ? [{ text: q.hand.text }] : [])] : null);
/* The errand's one next act, as the rules name it (`go`): the walk, the buy where it is sold, the board where it is hosted,
   交差 — the same on the 事 book's row and the 主页's 待办. */
function errandGo(go, ctx, cls = '') {
  if (!go) return '';
  if (go.does === 'move') return cls ? `<button class="act go ${cls}" ${goAttr(go.place.id)}>${esc(go.label)}</button>` : bookGo(go.label, go.place.id, ctx);
  if (go.does === 'fight') return `<button class="act ${cls}" data-duel-start="${esc(go.id)}">${esc(ctx.words.questFight)}</button>`;
  if (go.does === 'buy') return `<button class="act do ${cls}" data-do="buy" data-id="${esc(go.item)}">${esc(go.label)}</button>`;
  if (go.does === 'play') return `<button class="act ${cls}" data-play="${esc(go.task)}">${esc(go.label)}</button>`;
  return '';
}

/* What a row pays, as the rules say it (`pays`). */
// At 圆满 (paysOf `full`): 「修为已满」 first, then the 灵石 it is paid as — the story's next step opens the 修为 again.
const paysLine = (p, w) => (p ? [p.full && !p.progress ? w.xwFull : '', p.progress ? `${w.xw} +${p.progress}` : '', p.wealth ? `${w.ls} +${p.wealth}` : '', p.stamina ? `${w.qi} +${p.stamina}` : ''].filter(Boolean).join(' · ') : '');
const countsOf = (q, w) => q.need.map((n) => `${w.needKinds?.[n.kind] ?? n.kind} ${n.have}/${n.n}${n.kept ? ` · ${w.keptWin}` : ''}`).join(' · ');

/* An errand in hand — or 今日传闻's line. Done and its giver elsewhere: the row
   names them instead of 交差 (2026-09-29). */
function errandRow(q, ctx) {
  const w = ctx.words;
  const steps = errandSteps(q);
  const at = q.where && (!q.ready || q.away) ? (q.where.here ? w.needHere : say(w.needAt, { name: q.where.name })) : '';
  // An errand the rules worded (`steps`): its lines say it all; 今日传闻 and older rows keep the counts.
  const meta = steps ? (q.need ?? []).some((n) => n.kept) ? w.keptWin : '' : [countsOf(q, w), at].filter(Boolean).join(' · ');
  const act = q.away ? awayAct(q, ctx)
    : q.ready ? doBtn(w.turnIn, 'turn', q.id) : q.go ? errandGo(q.go, ctx) : q.where && !q.where.here ? bookGo(say(w.go, { name: q.where.name }), q.where.id, ctx) : '';
  return taskRow({ id: q.id, tag: q.id === 'tale' ? 'tale' : q.tag ?? 'errand', title: q.title, who: q.who, meta, steps,
    pays: paysLine(q.pays, w), act, ready: q.ready && !q.away, thread: q.thread ?? null, detail: () => bookDetail(q, ctx) }, ctx);
}

/* Done, and its giver at another place (live, 2026-10-15: 「交给阿禾」 stood as a button that was
   no button, inside the 秘境 with 阿禾 at 坊市): the one tap is the walk there; where he cannot
   leave yet (a corridor, a key beat), the row says where it will be handed in, dimmed — no tap. */
const GIVE_WORDS = {
  zh: { back: '回到{name}再交', why: '先把眼前的事做完' },
  en: { back: 'Hand it in at {name}', why: 'Finish what is before you first' },
};
function awayAct(q, ctx) {
  const t = GIVE_WORDS[ctx.lang] ?? GIVE_WORDS.zh, at = q.where;
  if (!at || at.here) return '';
  if (ctx.look?.director?.corridor) return `<span class="chip giveto waits" title="${esc(ctx.look.lock?.say ?? t.why)}">${esc(say(t.back, { name: at.name }))}</span>`;
  return goBtn(say(ctx.words.go, { name: at.name }), at.id);
}
/* A walk offered in the 事 book: where he cannot leave yet (a corridor, a key beat) it is a dimmed
   line with its reason, never a tap that only brings a refusal. */
function bookGo(label, id, ctx) {
  if (!ctx.look?.director?.corridor) return goBtn(label, id);
  const t = GIVE_WORDS[ctx.lang] ?? GIVE_WORDS.zh;
  return `<span class="chip go waits" title="${esc(ctx.look.lock?.say ?? t.why)}">${esc(label)}</span>`;
}

/* A chore's tag by its period: 每日 · 每周 · 每月 (any other, a day's). */
const periodTag = (period) => (['week', 'month', 'once'].includes(period) ? period : 'day');

/* A 每日 / 每周 / 每月 chore of his apps: where it is done, its app's page one tap away, 交差 when done. */
/* …with its 人间功课 bits (gongke.js; the 物品 panel's board moved here, Hanli 11-02): what it means in the book,
   the seal 已做 hh:mm, and what it pays with the meaning's share. */
function choreRow(q, life, ctx) {
  const w = ctx.words, c = q.chore, gk = gongkeBits(ctx.look?.gongke?.rows?.find((r) => r.id === q.id), ctx.lang);
  const meta = [gk.name, countsOf(q, w), w.periods?.[c.period] ?? ''].filter(Boolean).join(' · ');
  const act = q.ready ? doBtn(w.turnIn, 'turn', q.id) : talkAct(c, ctx) ?? goAct(c, ctx) ?? (c.open ? openBtn(c, w) : '');
  const paysHtml = gk.stamp || gk.adds ? `${gk.stamp}${gk.adds || esc(paysLine(life?.pays, w))}` : '';
  // How it is done, the app's own words (`how`, ≤20 words) — shown until it is done.
  const steps = c.how && !q.ready ? [{ text: say(w.choreHow, { how: c.how }) }] : null;
  return taskRow({ id: q.id, tag: periodTag(c.period), device: c.device, title: q.title, meta, steps, pays: paysLine(life?.pays, w), paysHtml, act, ready: q.ready, detail: () => bookDetail(q, ctx) }, ctx);
}

/* 开府's rows (Look `kaifu.rows`, rules/chores.mjs): the done ones to hand in, then the hints shown, then
   「还有 n 件 · 明日再揭一件」 or — all done on one device — the other device's card, never counted. */
function kaifuRows(k, turned, ctx) {
  if (!k) return [];
  const w = ctx.words, rows = (k.rows ?? []).filter((r) => r.id !== turned?.id).map((r) => onceRow(r, ctx));
  // The HINT of the next drips, never a hand-in (Hanli 11-02: 「下一件明日开」 read as the next hand-in held a day).
  if (!k.next && k.opens) rows.push(taskRow({ id: 'kaifu-next', tag: 'once', title: say(w.kaifuTomorrow, { n: k.waiting ?? '' }), cls: ' waits', expand: false }, ctx));
  if (k.other) rows.push(taskRow({ id: 'kaifu-other', tag: 'once', device: k.other.device, title: k.other.title, act: `<a class="act" href="${esc(k.other.url)}" target="_blank" rel="noopener">${esc(w.kaifuGo)} ↗</a>`, cls: ' other', expand: false }, ctx));
  return rows;
}

/* The 开府 group: 「开府 3/7」 on its own line — never beside one row, where it read as that row's own count
   (Hanli, 2026-11-02) — with one 交差 for every done row when there are two or more. */
function kaifuGroup(k, rows, ctx) {
  if (!k || !rows.length) return '';
  const w = ctx.words, all = k.ready > 1 ? ` <button class="act do" data-do="turn" data-id="kaifu">${esc(say(w.kaifuAll, { n: k.ready }))}</button>` : '';
  return `<div class="tgroup kaifu"><div class="thead small dim">${esc(say(w.kaifuHead, { n: k.done, of: k.of }))}${all}</div>${rows.join('')}</div>`;
}

/* One 开府 row: its 怎么做 under the title, what it pays (灵石 and 体力, as the hand-in lands), and its one button —
   交差 when done; else the exact place: a line to her in one tap (`ask`), a box to her (`ask` empty), or its page.
   A row of the other device says so instead. */
function onceRow(k, ctx) {
  const w = ctx.words, host = ctx.host ?? 'mac';
  const elsewhere = !k.done && ((k.device === 'phone' && host !== 'phone') || (k.device === 'mac' && host === 'phone'));
  const act = k.done ? doBtn(w.turnIn, 'turn', k.id) : elsewhere ? `<span class="small dim">${esc(k.device === 'phone' ? w.kaifuOnPhone : w.kaifuOnMac)}</span>` : onceAct(k, ctx);
  return taskRow({ id: k.id, tag: 'once', device: k.device, title: k.title, meta: '', steps: k.how && !k.done ? [{ text: k.how }] : null, pays: paysLine(k.pays, w), act, ready: Boolean(k.done), cls: ' kaifu', expand: false }, ctx);
}
function onceAct(k, ctx) {
  const w = ctx.words, talk = talkAct(k, ctx);
  if (talk) return talk;
  // The app its page belongs to (`/apps/cfo/…` → CFO), else the row's own.
  const app = /^\/apps\/([a-z0-9-]+)\//.exec(k.open ?? '')?.[1] ?? k.app ?? 'linggen';
  return k.open ? openBtn({ open: k.open, app }, w) : '';
}

/* A row done by a line to her (its `ask`, `to` her or unsaid — rules/chores.mjs choreTalk): the line in one tap
   (问天), or the box to her opened for him to type (问道, 问安) — a line that goes to her, never to Ling. */
function talkAct(k, ctx) {
  if (typeof k.ask !== 'string' || (k.to && k.to !== 'yinyue')) return null;
  const w = ctx.words, her = ctx.look?.companion?.name ?? w.yinyue;
  if (k.ask) return askBtn(w.kaifuAskHer, `@${her} ${k.ask}`);
  return `<button class="act ask" data-ask-her>${esc(w.kaifuTalk)}</button>`;
}

/* A row's page action (`go`, rules/chores.mjs choreGo — 传音's `qian`): the page's own opener for the word, one table, and
   the word on its button. The 签 card is today's, drawn or at its shake; with no 问签 yet in this save (沉鼎观, Look has no
   `qian`) there is no button — the row's 怎么做 line says a Health card counts too. An unknown word has none. */
const GO_OPEN = { qian: (ctx) => (ctx.look?.qian && !isShut(ctx.look, 'divine') ? 'data-divine' : null) };
export function goAct(k, ctx) {
  const attr = GO_OPEN[k?.go]?.(ctx), label = ctx.words.goWords?.[k.go];
  return attr && label ? `<button class="act" ${attr}>${esc(label)}</button>` : null;
}

/* An errand offered where he stands: 接下. Its tag is the rules' (`tag`, e.g.
   `ling` for a 执事堂 task that wants a 令) and `note` says what it asks. */
function offerRow(o, ctx) {
  const w = ctx.words;
  const detail = () => `<div class="bookdetail offerdetail"><div class="say">${esc(o.say ?? '')}</div><div class="acts">${askBtn(w.about, say(w.sayQuestAbout, { title: o.title }))}</div></div>`;
  return taskRow({ id: o.id, tag: o.tag ?? 'errand', title: o.title, who: o.who, meta: o.note ?? '', pays: paysLine(o.pays ?? o.grant, w), act: doBtn(w.take, 'take', o.id, Boolean(o.locked)), detail, attr: 'data-offerrow', thread: o.thread ?? null }, ctx);
}

/* A hand-in just tapped: the row stays where it was a moment, saying what came in
   — and that the realm's cap held the 修为, when it did (turned.js). */
function turnedRow(t, ctx) {
  const w = ctx.words, look = ctx.look ?? {};
  const life = (look.quests ?? []).find((q) => q.id === t.id);
  const tag = life ? periodTag(life.period) : t.id === 'kaifu' || (ctx.kaifu ?? []).some((r) => r.id === t.id) ? 'once' : t.id === 'tale' ? 'tale' : t.id === 'stage' ? 'stage' : 'errand';
  const pays = [w.turnedDone, ...turnedPays(t.paid, w, ctx.lang)].join(' · ');
  return taskRow({ id: `turned-${t.id}`, tag, title: t.title, pays, cls: ' turned', expand: false }, ctx).replace('<div class="bookrow', '<div role="status" class="bookrow');
}

/* 「▸ 已交 n」 — what was counted, folded; it opens on a tap. */
function doneFold(done, w) {
  if (!done.length) return '';
  const rows = done.map((d) => `<div class="bookrow trow done"><span class="tag t-${esc(d.tag)}">${esc(w.tags?.[d.tag] ?? d.tag)}</span><div class="tmain"><div class="tline">${d.device ? `<span class="device">${esc(deviceMark(d.device))}</span> ` : ''}<b>${esc(d.title)}</b></div>${d.stamp ? `<div class="small tpay">${d.stamp}</div>` : ''}</div><div class="tact"></div></div>`).join('');
  return `<details class="tgroup tdone"><summary class="thead small dim">${esc(say(w.groupDone, { n: done.length }))}</summary>${rows}</details>`;
}

/// 储物袋 — the footer's chip; the 牌组 is the pouch's last tab (Hanli, 2026-10-27). 储物袋 — the top bar's chip. What it opens is the full panel over the
/// stage (pouch.js; Hanli, 2026-09-25): what he wears above, what he carries
/// below, from the rules' `gear` read fetched on the tap — it never rides Look.
export function gearChipHtml(ctx, open) {
  if (!ctx.look?.traits) return '';
  const fresh = ctx.look.cards_new?.length ?? 0;
  return `<span class="bookwrap"><button class="bookchip gearchip" data-gear aria-expanded="${Boolean(open)}">${esc(ctx.words.gearChip)}${fresh ? ` <b class="pnew">${esc(say(ctx.words.deckNew, { n: fresh }))}</b>` : ''}</button></span>`;
}

/* What the fight takes from what he wears (rules § 装备入局), one line:
   主灵根一击 +n · 护体 n · 抗土 n · 符在手 · 借金. */
export function gearFightHtml(f, ctx) {
  if (!f) return '';
  const w = ctx.words, el = (id) => pick(ctx.content?.traits?.elements?.[id], ctx.lang) || id;
  const charm = f.charm ? pick((ctx.content?.cards?.cards ?? []).find((c) => c.id === f.charm)?.name, ctx.lang) || f.charm : '';
  const bits = [
    f.power ? say(w.gearPower, { n: f.power }) : '',
    f.armor ? say(w.gearArmor, { n: f.armor }) : '',
    ...Object.entries(f.ward ?? {}).map(([id, n]) => say(w.gearWard, { el: el(id), n })),
    charm ? say(w.gearCharm, { name: charm }) : '',
    ...(f.lends ?? []).map((id) => say(w.gearLends, { el: el(id) })),
  ].filter(Boolean);
  return bits.length ? `<div class="small dim gearfight">${esc(say(w.gearFight, { what: bits.join(' · ') }))}</div>` : '';
}

/* Her card as it stands (rules companion.mjs herCard; Hanli, 2026-09-24):
   攻/血 and the realm it grew with, then each ability a cauldron gave her —
   a line each. */
const CN_NUM = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function herCardHtml(her, ctx) {
  const c = her.card, w = ctx.words;
  if (!c) return '';
  const realm = c.realm && (c.realm.atk || c.realm.hp) ? ` · ${say(w.herRealm, { realm: c.realm.name, atk: c.realm.atk, hp: c.realm.hp })}` : '';
  const gifts = c.gifts.map((g) => `<div class="small">${esc(say(w.herGift, { n: ctx.lang === 'en' ? g.found : CN_NUM[g.found] ?? g.found, name: g.name, does: g.does }))}</div>`).join('');
  // Her 佩's 抗 (rules companion.mjs herGear): the element's blows land lighter on her card.
  const el = (id) => pick(ctx.content?.traits?.elements?.[id], ctx.lang) || id;
  const ward = Object.entries(c.ward ?? {}).map(([id, n]) => ` · ${say(w.gearWard, { el: el(id), n })}`).join('');
  return `<div class="gearher"><div class="small dim">${esc(say(w.herCard, { name: her.name, atk: c.atk, hp: c.hp }))}${esc(ward)}${esc(realm)}</div>${gifts}</div>`;
}

/// 牌组 — every card he holds, the day's ten lit (得牌). From 结丹 on each
/// card is a tap — lit is in the ten; his own picks solid, the rules' fill
/// dashed (his, 2026-09-23). Before, the roots deal the ten and nothing is a
/// button (redesign-v2 § 四). 银月 and a root he lacks stay put. The pouch
/// panel opens it from its 牌组 button.
export function deckHtml(g, ctx) {
  const held = g.cards ?? [], w = ctx.words;
  if (!held.length) return '';
  const mine = held.filter((c) => c.picked).length;
  // With the catalog in hand each card is its face, as the fight's hand draws it (Hanli, 2026-10-27: 「牌组里, 显示牌吧」).
  const fresh = new Set(ctx.look?.cards_new ?? []);
  const face = (c) => {
    const leaf = cardFaceHtml(c.id, ctx);
    if (!leaf) return chip(c);
    const el = ctx.catalog[c.id]?.element ?? 'none';
    const cls = `bcard face deckface el-${esc(el)}${c.deck || c.hand ? ' in' : ' out'}${c.off_root ? ' off' : ''}${c.picked ? ' picked' : ''}${c.fill ? ' fill' : ''}`;
    const whose = c.member ? say(w.cardsMember, { name: c.member }) : c.hand ? w.cardsHand : c.off_root ? w.cardsOff : '';
    const tag = `${fresh.has(c.id) ? `<b class="deckfresh">${esc(w.deckFresh)}</b>` : ''}${whose ? `<small class="deckwhose">${esc(whose)}</small>` : ''}`;
    return c.hand || c.member || c.off_root || !g.can_pick ? `<div class="${cls}">${leaf}${tag}</div>` : `<button class="${cls}" data-deck="${esc(c.id)}">${leaf}${tag}</button>`;
  };
  const chip = (c) => {
    const cls = `gcard${c.deck || c.hand ? ' in' : ''}${c.picked ? ' picked' : ''}${c.fill ? ' fill' : ''}${c.off_root ? ' off' : ''}${c.member ? ' member' : ''}`;
    const whose = c.member ? say(w.cardsMember, { name: c.member }) : '';
    const tip = esc(c.hand ? w.cardsHand : whose || (c.off_root ? w.cardsOff : ''));
    // 闭关's ★ beside the name; `cost` is already what it costs with them.
    const face = `<b class="cost" title="${esc(w.mana)} ${esc(c.cost)}">${esc(c.cost)}</b> ${esc(c.name)}${c.hand ? ` · ${esc(w.cardsHand)}` : ''}${whose ? ` · ${esc(whose)}` : ''}`;
    return c.hand || c.member || c.off_root || !g.can_pick ? `<span class="${cls}" title="${tip}">${face}</span>` : `<button class="${cls}" data-deck="${esc(c.id)}">${face}</button>`;
  };
  const short = 10 - mine;
  const note = g.picking ? (short > 0 ? say(w.cardsShort, { mine, short }) : say(w.cardsPicked, { mine })) : g.can_pick ? w.cardsNote : w.cardsDealt;
  return `<div class="cardtitle bagtitle">${esc(say(w.cardsTitle, { n: held.length }))}</div>
    ${ctx.catalog ? `<div class="spoils deckfaces">${held.map(face).join('')}</div>` : `<div class="gcards">${held.map(chip).join('')}</div>`}
    <div class="small dim">${esc(note)}${g.picking ? ` <button class="act quiet" data-deck-auto>${esc(w.cardsAuto)}</button>` : ''}</div>`;
}

/* 💻 · 📱 — where a chore is done; `both` (or unsaid) wears both. */
const DEVICE_MARK = { mac: '💻', phone: '📱', both: '💻📱' };
const deviceMark = (d) => DEVICE_MARK[d] ?? '';
const openBtn = (c, w) => `<a class="act" href="${esc(c.open)}" target="_blank" rel="noopener">${esc(say(w.choreOpen, { app: appName(c.app) }))} ↗</a>`;

/// One line of the book, opened: the giver's words, what it pays, what comes
/// after — read from the rules by the page (`Quest info`), no model turn. Where
/// the next count is met is one tap away: 「下一步怎么做」 has its answer here
/// (his, 2026-09-21), and Move walks the whole road.
function bookDetail(q, ctx) {
  const i = ctx.bookInfo?.id === q.id ? ctx.bookInfo : null, w = ctx.words;
  if (!i) return `<div class="bookdetail small dim">…</div>`;
  const p = i.pays ?? i.grant ?? {};
  const pays = [p.progress ? `${w.xw} +${p.progress}` : '', p.wealth ? `${w.ls} +${p.wealth}` : '', p.stamina ? `${w.qi} +${p.stamina}` : '', i.gives ?? ''].filter(Boolean).join(' · ');
  return `<div class="bookdetail">
    ${i.who ? `<div class="small dim">${esc(i.who)}${i.from ? ` · ${esc(i.from.name)}` : ''}</div>` : ''}
    ${i.say ? `<div class="say">${esc(i.say)}</div>` : ''}
    ${pays ? `<div class="small"><span class="dim">${esc(w.paysWord)}</span> ${esc(pays)}</div>` : ''}
    ${i.next ? `<div class="small dim">${esc(w.nextWord)} · ${esc(i.next)}</div>` : ''}
    <div class="acts">${q.where && !q.where.here ? bookGo(say(w.go, { name: q.where.name }), q.where.id, ctx) : ''}${askBtn(w.about, askLine(q, w, ctx.lang))}${i.kind === 'errand' || i.kind === 'tale' ? `<button class="act quiet" data-drop="${esc(q.id)}">${esc(w.drop)}</button>` : ''}</div></div>`;
}

/* 问询 on an errand: its line carries the row's own facts (each step and who takes it), so she answers from them. */
const askLine = (q, w, lang) => { const l = errandSteps(q); return say(w.sayQuestAbout, { title: q.title }) + (l ? (lang === 'en' ? ` (${l.map((x) => x.text).join('; ')})` : `（${l.map((x) => x.text).join('；')}）`) : ''); };

/// The ask bar: 问问银月's field (问询 sends its line straight, f0603ead). It lives outside the
/// stage's repaint, so typing in it is never interrupted.
export function askBarHtml(line, words, hint = words.askHerHint) {
  return `<span class="asktopic">${esc(line)}</span><input id="askField" type="text" autocomplete="off" placeholder="${esc(hint)}">
    <button class="act" data-ask-send>${esc(words.askSend)}</button><button class="act quiet" data-ask-close aria-label="${esc(words.closeAway ?? 'Close')}">×</button>`;
}

/* 'apple-shifu' → 'Shifu': the app's own last word, as the book already says it. */
// cfo → CFO, dj → DJ, apple-shifu → Shifu, linggen → Linggen.
const appName = (id) => { const n = String(id ?? '').split('-').pop(); return !n ? '' : n.length <= 3 ? n.toUpperCase() : n[0].toUpperCase() + n.slice(1); };

/// The search for the one who walks with you: the step the rules name, and
/// the one word that takes it — 摇一摇铃 where water holds a moon.
function quest(card, ctx) {
  const q = ctx.look?.quest, w = ctx.words;
  if (!q) return '';
  // Where to take the step — never when it can be taken right here: the card
  // already carries 买银月铃, and a second line naming another town is the card
  // arguing with the shelf beside it (2026-09-18).
  const where = q.step === 'bell' && q.market && !q.shop_here ? say(w.questAt, { name: q.market.name })
    : (q.step === 'water' || q.step === 'riddle') && q.water && !q.at_water ? say(w.questWater, { name: q.water.name }) : '';
  const acts = [{ label: w.about, ask: true, say: w.sayQuest }];
  // The step, as a word to Ling: buy it here, walk to where it can be taken, ring it.
  if (q.step === 'ring') acts.unshift({ label: w.ringBell, say: w.sayRing });
  else if (q.step === 'bell' && q.shop_here) acts.unshift({ label: say(w.sayBuy, { name: q.bell.name }), do: 'buy', id: q.bell.id });
  else if (q.step === 'bell' && q.market) acts.unshift({ label: q.market.name, go: q.market.id });
  else if ((q.step === 'water' || (q.step === 'riddle' && !q.at_water)) && q.water) acts.unshift({ label: q.water.name, go: q.water.id });
  // Her riddle is answered here, at the water: each answer a tap — the page's own Ring (lingjing.js ringWith), never
  // the chat's AskUser (Hanli 11-04). A miss takes that answer off and her hint stands.
  const r = q.step === 'riddle' && q.at_water ? q.riddle : null;
  const riddle = r ? `<div class="say">${esc(r.q)}</div>${r.hint ? `<div class="small dim riddlehint">${esc(r.hint)}</div>` : ''}
    <div class="acts">${(r.choices ?? []).map((c) => `<button class="act" data-ring-answer="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '';
  return `<div class="card quest"><div class="cardtitle">${esc(w.questTitle)}</div>
    <div>${esc(q.line)}</div><div class="small dim">${esc(w.questSteps?.[q.step] ?? '')}${where ? ` · ${esc(where)}` : ''}</div>${riddle}
    <div class="acts">${acts.map((a) => (a.do ? doBtn(a.label, a.do, a.id) : a.go ? goBtn(a.label, a.go) : (a.ask ? askBtn : sayBtn)(a.label, a.say))).join('')}</div></div>`;
}

/// 路上 — what this arrival met, ONE card whatever it is (rules/road.mjs):
/// nothing while it is veiled (the page plays a mist over the stage and
/// reveals it itself — lingjing.js watchVeil; a 抉择 waits for Ling's offer);
/// then a find or the day's 机缘 to 收下 — the page takes it itself (`Meet
/// take`), a fact of the rules, not a thing to ask Ling for — a traveller's
/// riddle with its answers (`Meet answer`, the page's too) — or a 抉择's ways,
/// each with how hard, what it risks and the odds the rules give (never the
/// roll). After a way is taken the stage holds its line until he walks on.
const ROAD_CARD = {
  find: (m, w) => {
    const what = m.item ? m.item.name : `${w.ls} +${m.wealth}`;
    return `<div class="card find road"><div class="cardtitle">${esc(w.roadTitle)} · ${esc(w.findTitle)}</div>
    <div class="say">${esc(m.line)}</div>
    <div class="acts"><button class="act" data-meet="take">${esc(say(w.findTake, { what }))}</button><button class="act quiet" data-meet="pass">${esc(w.findPass)}</button></div></div>`;
  },
  // 路人问 — the traveller's riddle on its own card (Hanli 11-04: never the chat's AskUser): a tapped answer is the
  // page's own Meet answer; a miss takes that answer off and the hint stands; 不答，赶路 is Meet pass.
  riddle: (m, w) => {
    const choices = (m.choices ?? []).map((c) => `<button class="act" data-meet="answer" data-meet-answer="${esc(c)}">${esc(c)}</button>`).join('');
    return `<div class="card riddle road"><div class="cardtitle">${esc(w.roadTitle)} · ${esc(w.riddleTitle)}</div>
    <div class="say">${esc(m.riddle)}</div>${m.hint ? `<div class="small dim riddlehint">${esc(m.hint)}</div>` : ''}
    <div class="acts">${choices}<button class="act quiet" data-meet="pass">${esc(w.riddlePass)}</button></div></div>`;
  },
  chance: (m, w) => `<div class="card chance road"><div class="cardtitle">${esc(w.roadTitle)} · ${esc(say(w.chanceTitle, { place: m.place?.name ?? '' }))}</div>
    <div class="say">${esc(w.chanceLine)}</div>${m.minutes_left ? `<div class="small dim">${esc(say(w.chanceLeft, { t: hm(m.minutes_left, w) }))}</div>` : ''}
    <div class="acts"><button class="act" data-meet="take">${esc(w.chanceTake)}</button></div></div>`,
  trial: (m, w) => {
    const ways = m.options.map((o) => `<button class="act way" data-trial="${o.n}"><b>${esc(o.label)}</b>
    <small>${esc(w.trialHard?.[o.difficulty] ?? o.difficulty)} · ${esc(say(w.trialChance, { n: o.chance }))} · ${esc(w.trialStake?.[o.stake] ?? o.stake)}</small></button>`).join('');
    return `<div class="card trial road"><div class="cardtitle">${esc(w.roadTitle)} · ${esc(w.trialTitle)}</div><div class="acts ways">${ways}</div></div>`;
  },
};
function road(card, ctx) {
  const m = ctx.look?.place?.meet;
  if (!onRoad(m)) return '';
  return ROAD_CARD[m.kind]?.(m, ctx.words) ?? '';
}

/// The way taken at a 抉择, on the stage after the tap — Ling's line for it.
export const trialToldHtml = (told, ctx) => `<div class="card trial road ${told.success ? 'won' : 'lost'}"><div class="cardtitle">${esc(ctx.words.trialTitle)} · ${esc(told.success ? ctx.words.trialWon : ctx.words.trialLost)}</div>
      <div class="say">${esc(told.line)}</div>${told.cost ? `<div class="small dim">${esc(told.cost)}</div>` : ''}</div>`;

/// A made world still being painted: the story waits for the brush, so the
/// scene says how many pictures are left — from Look, never counted here.
function building(card, ctx) {
  const left = ctx.look?.building?.paint?.length;
  if (!left) return '';
  return `<div class="card building"><div class="cardtitle">${esc(ctx.words.building)}</div>
    <div>${esc(ctx.words.buildingLine.replace('{n}', left))}</div></div>`;
}

/// The name the card would confirm: an offered one tapped, else the player's
/// own text when it fits (the rules' own check, state.mjs fitValue). Null
/// keeps the confirm button shut — nothing is ever preselected.
export const valueChoice = (picked, text, max) => fitValue(text, max) ?? (picked ? fitValue(picked, max) : null);

/// The scene's choices stand now: its passage told, nothing owed, no moment up over the stage (queue.js).
const choicesNow = (ctx) => choicesStand({ told: choicesUp(ctx.reading, ctx.lang), owed: Boolean(ctx.tellPending), up: Boolean(ctx.momentUp) });

/// A name given — a scene exit with `value` (the 名字 until the hero was fixed, 2026-09-30;
/// no 男 · 女 since), named here and never by Ling (his,
/// 2026-09-28: 给用户一个card with some options, 用户可以选择或者输入一个自定义
/// 的, 不要默认给青玄). The offered names are Look's draw for this save; the
/// player taps one or writes their own, and 就叫这个 is the page's Resolve.
function value(card, ctx) {
  const e = (ctx.look?.scene?.exits ?? []).find((x) => x.id === card.id), v = e?.value;
  // It asks with the scene's last beat, as the scene card's choices do (dialogue.js).
  if (!v || !choicesNow(ctx)) return '';
  const w = ctx.words, max = v.max_chars, text = ctx.valueText ?? '';
  const picked = text.trim() ? null : ctx.valuePick ?? null;
  const chosen = valueChoice(picked, text, max);
  const chips = (v.offers ?? []).map((o) => {
    const on = o.value === picked;
    const both = o.label !== o.value ? ` <span class="dim">${esc(o.value)}</span>` : '';
    return `<button class="act namechip${on ? ' on' : ''}" data-value-pick="${esc(o.value)}" aria-pressed="${on}">${esc(o.label)}${both}</button>`;
  }).join('');
  // An offered name is said as it is shown (Qingxuan in English); the rules keep its 汉字.
  const shown = chosen && chosen === picked ? (v.offers ?? []).find((o) => o.value === picked)?.label ?? chosen : chosen;
  const go = shown ? say(w.valueGoAs, { v: shown }) : w.valueGo;
  return `<div class="card valuecard"><div class="cardtitle">${esc(v.label ?? w.valueGo)}</div>
    <div class="small dim">${esc(w.valueHint)}</div>
    <div class="acts">${chips}</div>
    <div class="fateform"><input type="text" id="value-text" data-value-max="${esc(max)}" maxlength="${esc(max)}" autocomplete="off" placeholder="${esc(say(w.valueOwn, { n: max }))}" value="${esc(text)}">
      <button class="act" data-value-go="${esc(card.id)}"${chosen ? '' : ' disabled'}>${esc(go)}</button></div>
    ${ctx.valueNote ? `<div class="donote">${esc(ctx.valueNote)}</div>` : ''}</div>`;
}

/// 生辰 → 灵根 at the 入门仪式 (rules/roots.mjs): year, month and day only,
/// typed here and read by the rules on this machine — never kept, never said
/// in the chat. Or left to the stone: a day drawn by the save's start.
function born(card, ctx) {
  const e = (ctx.look?.scene?.exits ?? []).find((x) => x.id === card.id);
  if (!e?.born || e.born.kept || !choicesNow(ctx)) return '';
  const w = ctx.words, today = dayKey(ctx.now ?? new Date());
  return `<div class="card borncard"><div class="cardtitle">${esc(e.born.label ?? w.rootTitle)}</div>
    <div class="small dim">${esc(w.bornHint)}</div>
    <div class="fateform"><input type="date" id="born-date" min="1900-01-31" max="${today}" value="${esc(ctx.bornDraft ?? '')}">
      <button class="act" data-born="birth"${ctx.bornDraft ? '' : ' disabled'}>${esc(w.bornGo)}</button><button class="act" data-born="skip">${esc(w.bornSkip)}</button></div>
    ${ctx.bornError ? `<div class="small seal">${esc(w.bornBad)}</div>` : ''}</div>`;
}

/// A face stands once the story has named them (Look's `named`, rules/look.mjs namedYet): named in a scene
/// passed; or named in this one, once the passage on show has said the name (or is read through).
function namedNow(p, ctx) {
  if (p.named !== false && p.named !== 'here' && p.named !== 'told') return true;
  if (p.named === false) return false;
  const said = toldSoFar(ctx.reading, ctx.lang ?? 'zh').some((b) => `${b.name ?? ''}${b.text ?? ''}`.includes(p.name));
  // 'here': the opening read through counts too (a reload, the reading gone); 'told': only the passage that says it.
  return said || (p.named === 'here' && !playing(ctx.reading));
}

/// Who the scene brings on (people.json): each a portrait and a name, and
/// what they are. The words are Ling's to speak; the faces are the page's.
function people(card, ctx) {
  const ps = (ctx.look?.scene?.people ?? []).filter((p) => namedNow(p, ctx));
  if (!ps.length) return '';
  // A portrait where the 图鉴 has a good one; else a clean name card.
  const face = (p) => (p.art ? `<img src="${esc(worldPath(ctx.look.world?.dir ?? 'worlds/jiuding', p.art))}" alt="${esc(p.name)}">` : `<span class="namecard" aria-hidden="true"><b>${esc(p.name)}</b></span>`);
  // One with a 图鉴 entry opens it full size on a tap (the scene's first-meet card
  // no longer stands in the middle of the stage — the header is where they are met).
  const open = (p) => (ctx.codex?.get?.(p.id) ? ` data-codex-big="${esc(p.id)}" role="button" tabindex="0"` : '');
  const faces = ps.map((p) => `<figure class="person"${open(p)} title="${esc(p.role ? `${p.name} · ${p.role}` : p.name)}">${face(p)}<figcaption><b>${esc(p.name)}</b><span class="small dim">${esc(p.role ?? '')}</span></figcaption></figure>`).join('');
  return `<div class="card peoplecard"><div class="people">${faces}</div></div>`;
}

/// The scene card: the scene's own choices (and its 看), each a tap the page
/// resolves itself — no chat turn. The place and its caption are the header's
/// (lingjing.js placeCap, 2026-10-14); a beat's picture is the stage's
/// backdrop. While the dialogue box plays the book's passage (dialogue.js)
/// the choices wait; at its last beat they stand inside the box
/// (panelActsHtml), and here once it is put away.
function panel(card, ctx) {
  const p = ctx.look?.scene?.panel;
  if (!p) return '';
  // The box goes first: while the scene's passage is still to be drawn, its choices wait (a fast tap skipped the book).
  const up = choicesNow(ctx);
  // The choices are proper buttons wherever they stand (his, 2026-10-14: never the bare 「那天傍晚 ›」 link):
  // with the box put away, the scene card shows them as the box does.
  const acts = up ? panelActsHtml(ctx, { inBox: true }) : saidHtml(ctx) + (ctx.panelNote ? `<div class="donote">${esc(ctx.panelNote)}</div>` : '');
  const log = logLinkHtml(ctx.reading, ctx.lang);
  if (!acts && !log) return '';
  return `<div class="card panelcard bare${up ? '' : ' reading'}">${acts}${log}</div>`;
}

/* A board the scene stands on the stage (`show`) whose task is still to play. */
export const gameOpen = (look) => (look?.scene?.show ?? []).some((c) => c.card === 'board' && (look.tasks ?? []).some((t) => t.id === c.id && t.game && t.status !== 'done' && !t.won));

/// The scene's choices, its 看 and the note under them — on the scene card,
/// or inside the dialogue box at its last beat (`inBox`: there the one quiet
/// way on is a proper button too — 2026-10-14, his: 「那天傍晚 ›」 was missed).
export function panelActsHtml(ctx, { inBox = false } = {}) {
  const p = ctx.look?.scene?.panel;
  if (!p) return '';
  const busy = ctx.panelBusy ?? null, w = ctx.words;
  const exitOf = (t) => (ctx.look.scene.exits ?? []).find((e) => e.id === t.id);
  // A fight chosen: its card stands under this one, so its words go (ctx.called, the page's).
  // A game the scene stands on the stage and not yet played (射鹿, 接雨 …): the game makes the
  // choice, so the scene's ways on wait under it — never the same choice twice (his, 2026-10-14).
  const playing = gameOpen(ctx.look);
  // A fight won whose way on is not yet taken stands as that way on (「接着 ›», stage.mjs wonWayOn):
  // a save left with the win in hand is never stuck behind a card that says 今日已降 (2026-10-15).
  const won = wonWayOn(ctx.look);
  const shown = playing ? [] : (p.taps ?? []).map((t) => (won && t.id === won.id ? { id: t.id, label: t.label, quiet: 'on' } : t))
    .filter((t) => !(t.duel && ctx.called?.has?.(t.duel)));
  // A way the 回's stage quest holds is drawn shut, under the gate's own card (Look's exit `stage`; Hanli 10-27:
  // 「两个按钮都不能点…感觉卡住了」) — never a live-looking button that refuses.
  const gated = shown.map((t) => exitOf(t)?.stage).find((g) => g && !g.met) ?? null;
  const tapOf = (t) => (exitOf(t)?.riddle ? riddleTapHtml(t, exitOf(t), busy, w, ctx.lang) : panelTapHtml(inBox && t.quiet ? { ...t, quiet: null, label: QUIET_TEXT[t.quiet]?.(t, w) ?? t.label } : t, exitOf(t)?.stage && !exitOf(t).stage.met ? 'gated' : busy, w));
  // The errands to take here stand among the scene's choices, one button each (Hanli, 2026-10-14:
  // one place to tap) — the card's own 接下 (data-do take), gone from them once taken.
  const errands = playing ? '' : (ctx.look.offers ?? []).filter((o) => o.id !== ctx.tookOffer?.id).map((o) => `<button class="act paneltap errand" data-do="take" data-id="${esc(o.id)}"${busy ? ' disabled' : ''}>${esc(say(w.takeErrand, { title: o.title }))}</button>`).join('');
  const ask = p.ask && shown.length ? `<div class="sceneask">${esc(p.ask)}</div>` : '';
  const taps = ask + (gated ? gateCardHtml(gated, ctx.look, w, ctx) : '') + shown.map(tapOf).join('') + errands;
  const quiet = !errands && !inBox && (p.taps ?? []).length === 1 && p.taps[0].quiet;
  // 「也可以直接说你想怎么做」 — now and then, where the scene waits on a real choice (rules: `invite`).
  const invite = p.invite ? `<div class="sceneinvite">${esc(w.invite)}</div>` : '';
  const looks = lookHtml(ctx.look.scene, ctx.lookBusy ?? null, w, { beckon: !taps && !playing });
  const note = saidHtml(ctx) + (ctx.panelNote ? `<div class="donote">${esc(ctx.panelNote)}</div>` : '');
  if (!taps && !looks && !note) return '';
  const row = taps ? `<div class="acts paneltaps${quiet ? ' quiet' : ''}">${taps}</div>` : '';
  // In the box the choices come first — the way on is never the part a short stage scrolls away — but a
  // refusal stands right over them, where the tap was (2026-10-16: under them it fell below the fold).
  return inBox ? `${note}${row}${looks}${invite}` : `${looks}${note}${row}${invite}`;
}

/// What a choice that stays in the scene said (`stay` exits, 01-arrive 下水看看, 06-town 先逛坊市): its
/// beat, under the choices, until the next tap or the scene changes (lingjing.js panelTap; live
/// 2026-10-15: the tap showed nothing at all).
const saidHtml = (ctx) => (ctx.panelSaid ?? []).map((l) => `<div class="staysaid">${l.name ? `<b>${esc(l.name)}</b>` : ''}${esc(l.text)}</div>`).join('');

/// The stage quest that holds the scene's ways (rules/gates.mjs): its layer, his 修为 toward it as a bar, what is
/// still short, and the ways to earn it — the place with work (Look's `work`: an errand of 修行, a beast), else what
/// earns 修为 now (cultivateActs). Never a bare 事 book: with no errand or beast up its 阶段任务 row named nowhere either
/// (Hanli 11-02 at 古六's eve, 四层 48/654: 「点页面上去修炼按钮, 打开了事的dialog, 但是没有去修炼可以去的地方呢」).
export function gateCardHtml(g, look, w, ctx = { lang: 'zh', words: w, look }) {
  const now = g.now ?? {}, of = Math.max(1, now.of ?? 1), at = Math.min(of, now.progress ?? 0);
  // The stage quest's own `work` first: at the gated scene Look's `work` is null by design (errands.mjs workOf).
  const w0 = look?.stage_quest?.work ?? look?.work, work = w0?.place && !w0.here ? w0.place : null;
  const go = work ? `<button class="act go primary" data-go="${esc(work.id)}">${esc(say(w.gateGoAt, { name: work.name }))}</button>`
    : cultivateActs(look, { ...ctx, look }) || `<button class="act go primary" data-book data-book-at="stage:stage">${esc(w.gateGo)}</button>`;
  return `<div class="gatecard"><div class="cardtitle">${esc(say(w.goalStage, { step: g.step }))}</div>`
    + `<div class="gatebar" role="progressbar" aria-valuemin="0" aria-valuemax="${of}" aria-valuenow="${at}"><i style="width:${Math.round((100 * at) / of)}%"></i></div>`
    + `<div class="small dim">${esc(`${at}/${of}`)} · ${esc(say(w.gateShort, { n: Math.max(0, of - at) }))}</div><div class="acts">${go}</div></div>`;
}

/* What earns 修为 now, from the 主页's own ranking (rules/home.mjs `home`): its one next act where that earns it (a
   功课, a board, a fight, an errand, a walk to work, 闭关), then what waits that does (功课, 兽潮, 妖兽出没, a cooldown and
   when it opens), and 闭关 always at the end where it is open. '' where nothing does. A board kept for later is not here: it waits
   on 收着的棋局. */
const EARNS_NEXT = new Set(['gongke', 'board', 'fight', 'errand', 'go', 'seclude']); // never `take`: an errand offered is the scene's own button
const EARNS_TODO = new Set(['gongke', 'tide', 'yaoshou', 'wait']);
function cultivateActs(look, ctx) {
  const home = look?.home, h = HOME_WORDS[ctx.lang] ?? HOME_WORDS.zh, n = home?.next;
  const first = n && EARNS_NEXT.has(n.kind) ? HOME_ACTS[n.kind](n, h, ctx) : '';
  const rest = (home?.todo ?? []).filter((r) => EARNS_TODO.has(r.kind)).map((r) => HOME_TODO[r.kind]?.(r, h, ctx) ?? '').filter(Boolean).join('');
  const seclude = n?.kind !== 'seclude' && !(look?.locked ?? []).includes('seclusion') && !look?.seclusion
    ? `<button class="act quiet hometodo" data-seclude-open>${esc(h.seclude)}</button>` : '';
  // Led by 去修炼, the button's old word, so the row reads as where to go to cultivate.
  return first || rest ? `<span class="small dim gatego">${esc(ctx.words?.gateGo ?? '')} ·</span>${first}${rest}${seclude}` : '';
}

/// One choice under the scene card: a button for a real decision; the one way
/// on of a transition is a small quiet link — 「接着」, or its own words when
/// it ends the day (rules: `quiet`). A choice turned down (`spent`) stays, greyed.
const QUIET_TEXT = { on: (t, w) => `${w.goOn} ›`, label: (t) => `${t.label} ›` };
function panelTapHtml(t, busy, w) {
  const off = busy || t.spent ? ' disabled' : '';
  // A fight's words call its card up on the page (no move until it is won).
  if (t.duel) return `<button class="act paneltap" data-panel-duel="${esc(t.duel)}"${off}>${esc(t.label)}</button>`;
  if (t.quiet) return `<button class="quietnext${busy === t.id ? ' busy' : ''}" data-panel-exit="${esc(t.id)}" title="${esc(t.label)}" aria-label="${esc(t.label)}"${off}>${esc(QUIET_TEXT[t.quiet]?.(t, w) ?? t.label)}</button>`;
  return `<button class="act paneltap${busy === t.id ? ' busy' : ''}${t.spent ? ' spent' : ''}" data-panel-exit="${esc(t.id)}"${off}>${esc(t.label)}</button>`;
}

/// A choice that asks a riddle (exit `key`: 01-deep's 读封 · 填中格) is its
/// question on the card, the choices under it — tapped, it Resolves with the
/// answer (live 2026-10-01: a bare 「接着」 that the rules refused forever, the
/// riddle being Ling's to ask). It never shuts (rules/core.mjs, live 2026-10-15: two misses at 01-deep
/// locked the only way on for a real day): a miss greys its answer and the hint stands; stuck (`stuck`,
/// two misses), 「算了，往下走」 leaves it — no reward, the story goes on (stuck.js's one rule).
function riddleTapHtml(t, ex, busy, w, lang = 'zh') {
  const head = `<div class="riddlehead">${esc(t.label)}</div><div class="say">${esc(ex.riddle)}</div>`;
  const off = busy ? ' disabled' : '';
  const tried = ex.tried ?? [];
  const choices = (ex.choices ?? []).map((c) => `<button class="act paneltap${tried.includes(c) ? ' spent' : ''}" data-panel-exit="${esc(t.id)}" data-panel-answer="${esc(c)}"${tried.includes(c) || off ? ' disabled' : ''}>${esc(c)}</button>`).join('');
  const hint = ex.hint ? `<div class="small dim riddlehint">${esc(ex.hint)}</div>` : '';
  // Its way past, from the first moment (Hanli 11-03): 留 · ✕, as on every board.
  const leave = ex.stuck ? passOut(t.id, lang, 'riddlepass', off) : '';
  return `<div class="riddletap">${leave}${head}<div class="acts">${choices}</div>${hint}</div>`;
}

/// 看 — the scene's hotspots (rules/examine.mjs): small chips; a tap looks, free,
/// and what was found stands under the card, one line each.
/// The hint comes when the player looked twice without the key (`look_hint`).
/// `beckon`: the scene shows no way on yet (it waits on a clue, 黑松岭's 石上的痕迹): the chips not yet
/// looked at breathe, quietly, so a stage with only them on it never reads as stuck (2026-10-16).
export function lookHtml(scene, busy, w, { beckon = false } = {}) {
  const spots = scene?.look ?? [];
  if (!spots.length) return '';
  const chips = spots.map((h) => `<button class="lookchip${h.found ? ' found' : ''}${beckon && !h.found ? ' beckon' : ''}${busy === h.id ? ' busy' : ''}" data-look-at="${esc(h.id)}" aria-label="${esc(say(w.lookAt, { label: h.label }))}"${h.found || busy ? ' disabled' : ''}>${esc(h.label)}</button>`).join('');
  const found = spots.filter((h) => h.found).map((h) => `<li${h.clue ? ' class="clue"' : ''}><b>${esc(h.label)}</b>${esc(h.text)}</li>`).join('');
  return `<div class="looks"><span class="lookhead" aria-hidden="true">${esc(w.lookHead)}</span>${chips}</div>`
    + (found ? `<ul class="lookfound">${found}</ul>` : '')
    + (scene.look_hint ? `<div class="lookhint">${esc(scene.look_hint)}</div>` : '');
}

/// 图鉴 — an entry's card (codex.js, the same the book sets in its text): `meet`
/// when the scene brings it on for the first time, `codex` when Ling Shows it.
/// `ctx.codex` is the codex the page resolved (lingjing.js); an id it does not
/// hold draws nothing.
function codexCard(card, ctx, first = false) {
  const entry = ctx.codex?.get?.(card.id);
  if (!entry) return '';
  const dir = ctx.look?.world?.made ? `worlds/${ctx.look.world.base}` : ctx.look?.world?.dir ?? 'worlds/jiuding';
  const opts = { src: (f) => worldPath(dir, f), lang: ctx.lang ?? 'zh', first };
  // With the scene card under it, the card is made small so the choices stay on
  // screen (his, 2026-09-29); a tap opens it full size.
  // …and with a game of the scene's still to play beside it, a thing's card is one line too, not
  // its large picture: the board stays in view without a scroll (the crawler, 2026-10-15: 00-sleep's
  // 吐纳经 and 洗髓丹 pushed the 洗髓 board under the fold at 1280×820).
  if (first && ctx.look?.scene?.panel) return `<div class="card codexwrap compact">${codexCompactHtml(entry, { ...opts, small: sceneGameOpen(ctx.look) })}</div>`;
  return `<div class="card codexwrap">${codexHtml(entry, opts)}</div>`;
}
const meet = (card, ctx) => codexCard(card, ctx, true);
/* A game of this scene still to play: a board it stands (`show`) not yet done, or a fight not yet won. */
export const sceneGameOpen = (look) => (look?.scene?.show ?? []).some((c) => c.card === 'board' && (look.tasks ?? []).some((t) => t.id === c.id && t.status !== 'done'))
  || (look?.scene?.exits ?? []).some((e) => e.game?.kind === 'duel' && !e.won);
const codex = (card, ctx) => codexCard(card, ctx);

/// 恩仇簿 — the top bar's chip and what it opens: every kindness and every
/// wrong the story has written down, oldest first (his, prologue-v3: the hero
/// repays every debt once strong). Only once there is something written.
export function ledgerChipHtml(ctx, open) {
  const n = ctx.look?.ledger?.length ?? 0;
  if (!n) return '';
  const w = ctx.words;
  return `<span class="bookwrap"><button class="bookchip ledgerchip" data-ledger aria-expanded="${open ? 'true' : 'false'}">${esc(w.ledgerChip)} ${esc(n)}</button>${open ? ledgerPopHtml(ctx) : ''}</span>`;
}
export function ledgerPopHtml(ctx) {
  const w = ctx.words, rows = ctx.look?.ledger ?? [];
  const body = rows.length ? rows.map((e) => ledgerRowHtml(w, e)).join('')
    : `<div class="small dim">${esc(w.ledgerNone)}</div>`;
  return `<div class="bookpop ledgerpop" role="dialog">${popX(ctx.lang)}<div class="cardtitle">${esc(w.ledgerTitle)}</div><div class="small dim">${esc(w.ledgerNote)}</div>${body}</div>`;
}

/// One entry: the kind, who and what; the player's own words when kept
/// (「『…』 —— 你对孙二狗说 · 第三回」, 哇时刻 5), else when; a 诺 marked
/// kept or broken once settled.
const LEDGER_CLASS = { 恩: 'en', 仇: 'chou', 诺: 'nuo' };
function ledgerRowHtml(w, e) {
  const settled = e.kind === '诺' && e.kept != null ? ` <span class="ledgerkept ${e.kept ? 'kept' : 'broken'}">${esc(e.kept ? w.ledgerKept : w.ledgerBroken)}</span>` : '';
  const to = (w.ledgerSaidTo ?? '{who}').replace('{who}', e.name ?? '');
  const when = e.said
    ? `<div class="ledgersaid">『${esc(e.said)}』<span class="small dim"> —— ${esc(to)}${e.chapter ? ` · ${esc(e.chapter)}` : ''}</span></div>`
    : e.chapter ? `<div class="small dim">${esc(e.chapter)}</div>` : '';
  return `<div class="ledgerrow ${LEDGER_CLASS[e.kind] ?? 'chou'}"><span class="ledgerkind">${esc(w.ledgerKinds?.[e.kind] ?? e.kind)}</span><div><b>${esc(e.name)}</b> <span class="small">${esc(e.what)}</span>${settled}${when}</div></div>`;
}

/* An open book, in the chip's own ink. */
const BOOK_ICON = '<svg class="chipicon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 4.2C6.6 3.2 4.6 2.8 2 3v9.3c2.6-.2 4.6.2 6 1.2 1.4-1 3.4-1.4 6-1.2V3c-2.6-.2-4.6.2-6 1.2Zm0 0v9.3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
/// 书 — the novel the game is told from (story/<book>/), read in the same
/// frame: read.html loads story/index.json, the book and its chapters. It opens
/// at the box on show (2026-10-14, 节本): that passage's 回 and paragraph
/// (dialogue.js bookPlace) — the full text one tap from the game's cut.
export function readChipHtml(ctx) {
  const w = ctx.words, place = bookPlace(ctx.reading, ctx.lang ?? 'zh');
  return `<a class="luchip readchip" href="${esc(readHref(ctx, { ch: place?.hui, at: place?.at }))}" title="${esc(w.readTitle)}">${BOOK_ICON}<span>${esc(w.readChip)}</span></a>`;
}
/// The reading page's address, the app's own query kept (app_mode and the rest): at 回 `ch` (and box `at`) of `book`.
function readHref(ctx, { book, ch, at }) {
  const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
  q.set('lang', ctx.lang ?? 'zh');
  if (book) q.set('book', book);
  for (const [k, v] of [['ch', ch], ['at', at]]) (v ? q.set(k, v) : q.delete(k));
  return `read.html?${q.toString()}`;
}
/// 通关 (Look's `tongguan` and `arcade`, rules/tongguan.mjs — the title, the thanks and the run are the rules' words):
/// drawn as one with the 卷's last 「完」 (`tongguan.close` is its id) — ink fireworks over the paper, the author's
/// thanks, what the run came to, the wait, and both rewards: the 游戏厅 opened to him and 重玩一遍 (the finished game
/// kept as a named save first, after one ask on the card — never a plain wipe; lingjing.js playAgain).
const TONGGUAN_WORDS = {
  zh: { arcade: '去游戏厅', again: '重玩一遍', ask: '先把这一局存成「{keep}」，再从头开始？', go: '存档并重玩', no: '算了', run: '这一程' },
  en: { arcade: 'Open the Arcade', again: 'Play again', ask: 'Keep this game as "{keep}", then start over?', go: 'Keep it and start over', no: 'Not now', run: 'This road' },
};
const BURSTS = [[24, 52, 0, '#B0413E'], [66, 44, 0.7, '#2F3A40'], [45, 40, 1.3, '#B8923A'], [80, 58, 2.0, '#B0413E'], [10, 46, 2.6, '#2F3A40']]; // % of the sky band (lingjing.css .tgsky)
const burstHtml = () => BURSTS.map(([x, y, d, c]) => `<i class="tgburst" style="--x:${x}%;--y:${y}%;--d:${d}s;--c:${c}">${Array.from({ length: 12 }, (_, i) => `<b style="--a:${i * 30}deg"></b>`).join('')}</i>`).join('');
/// The two rewards' buttons, and the ask that 重玩 waits on (ctx.againAsk, the page's). On the card (`gift`) they are its
/// two main actions, equal; `after` (the card's quiet 合上) is a row of its own below them, gone while the ask stands.
function rewardActs(ctx, { gift = '', after = '' } = {}) {
  const t = TONGGUAN_WORDS[ctx.lang] ?? TONGGUAN_WORDS.zh, g = ctx.look?.tongguan;
  if (ctx.againAsk && g) return `<div class="tgask"><p>${esc(say(t.ask, { keep: g.keep }))}</p><div class="acts"><button class="act primary" data-again-go>${esc(t.go)}</button><button class="act quiet" data-again-no>${esc(t.no)}</button></div></div>`;
  const cls = gift ? `act ${gift}` : 'act';
  const arcade = ctx.look?.arcade ? `<button class="${cls}" data-arcade-open>${esc(t.arcade)}</button>` : '';
  return `<div class="acts tgacts">${arcade}${g ? `<button class="${cls}" data-again>${esc(t.again)}</button>` : ''}</div>${after}`;
}
function tongguanCard(c, ctx) {
  const g = ctx.look.tongguan, t = TONGGUAN_WORDS[ctx.lang] ?? TONGGUAN_WORDS.zh;
  const coming = ctx.look.waypoint?.coming ? ctx.look.waypoint.text : '';
  const thanks = g.thanks?.length ? `<div class="tgthanks">${g.thanks.map((l) => `<p>${esc(l)}</p>`).join('')}${g.sign ? `<p class="tgsign">—— ${esc(g.sign)}</p>` : ''}</div>` : '';
  const run = g.run?.length ? `<dl class="tgrun" aria-label="${esc(t.run)}">${g.run.map((r) => `<div data-run="${esc(r.id)}"><dt>${esc(r.label)}</dt><dd>${esc(r.value)}</dd></div>`).join('')}</dl>` : '';
  return `<div class="card closecard juanend tongguan"><div class="tgsky" aria-hidden="true">${burstHtml()}</div>${closeX(ctx.lang, `data-close-chapter="${esc(c.id)}"`)}`
    // One headline: 「卷一 · 通关」; the 卷's 「完」 a small line over it.
    + `${c.juan ? `<div class="tgsub">${esc(c.juan)}</div>` : ''}<div class="tgtitle">${esc(g.title)}</div>${thanks}${run}`
    + `${coming ? `<div class="closecoming">${esc(coming)}</div>` : ''}`
    + rewardActs(ctx, { gift: 'tggift', after: `<div class="acts tgshut"><button class="act quiet closeshut tgclose" data-close-chapter="${esc(c.id)}">${esc(ctx.words.closeAway ?? '合上')}</button></div>` }) + '</div>';
}
/// After the card is put away: the same two rewards wherever the wait 「卷二 · 即将开放」 stands (下一步, 主页, the goal line).
export function againWayHtml(ctx) {
  const g = ctx.look?.tongguan;
  if (!g) return '';
  return `<div class="tgway"><span class="small dim">${esc(g.title)}</span>${rewardActs(ctx)}</div>`;
}

/// A beast's first sight (creatures.json `appear`) — the set piece of
/// prologue-v1 § 8: the world turns first (the stage darkens), a shadow before
/// the body (a slow push-in on the plate), the hero struck (a short shake on
/// the last line), and the classic `quote` settling last. The timings are
/// CSS (lingjing.css `.appear`); with reduced motion everything simply stands.
export function appearHtml(c, ctx) {
  const lines = c?.appear?.[ctx.lang] ?? c?.appear?.zh;
  if (!lines?.length) return '';
  // 出场 (proto d, 2026-10-14): the painting on the right, the words on the darkened left; the
  // name and the classic's line settle last. 跳过 shows the rest at once; then it goes by itself.
  const art = c.art ? `<img class="appearart" src="${esc(worldPath(c.dir ?? ctx.look?.world?.dir, c.art))}" alt="">` : '';
  const ps = lines.map((t, i) => `<p style="--i:${i}"${i === lines.length - 1 ? ' class="struck"' : ''}>${esc(t)}</p>`).join('');
  const name = pick(c.name, ctx.lang) ?? c.name ?? '';
  const sound = c.pinyin ? `<span class="appearpy">${esc(c.pinyin)}</span>` : '';
  return `<div class="appear" data-appear="${esc(c.id)}" style="--n:${lines.length}">${art}<div class="appearshade"></div><div class="appeartext">${ps}
    <q style="--i:${lines.length}">${name ? `<span class="appearname"><b>${esc(name)}</b>${sound}</span>` : ''}${esc(pick(c.quote, ctx.lang))}${c.source ? `<small>${esc(pick(c.source, ctx.lang))}</small>` : ''}</q></div>
    <button class="q appearskip" data-appear-done="${esc(c.id)}">${esc(ctx.words.appearSkip)} <span aria-hidden="true">»</span></button></div>`;
}

/// 渡劫 — the breakthrough as one throw (rules/breakthrough.mjs; Hanli,
/// 2026-09-28: a 红检). The chance and every row that feeds it, what a
/// failure costs, and the throw itself; shut a while after a failed one.
/// Every number is the rules' — the card adds nothing up.
const BT_ROW = {
  pill: (p, w) => ({ label: p.on ? p.item?.name : say(w.pillOff, { name: p.item?.name ?? '' }), n: p.on ? p.n : p.bonus }),
  body: (p, w) => ({ label: p.on ? w.body : w.hurt, n: p.n }),
  seclusion: (p, w) => ({ label: say(p.on ? w.seclusion : w.seclusionOff, { h: p.hours }), n: p.on ? p.n : p.bonus }),
  her: (p, w, ctx) => ({ label: say(p.gifts ? w.herGifts : w.her, { name: ctx.look?.companion?.name ?? ctx.words.yinyue, n: p.gifts }), n: p.n }),
  element: (p, w) => ({ label: say(p.how ? w[p.how] : w.none, { el: p.element?.name ?? '' }), n: p.n }),
};
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');
function breakthrough(card, ctx) {
  const bt = (ctx.look?.scene?.exits ?? []).find((x) => x.id === card.id)?.breakthrough, o = bt?.odds;
  if (!o) return '';
  const w = ctx.words.bt, when = (iso) => clockOf(new Date(iso), ctx.lang ?? 'zh');
  const rows = [`<li class="on"><span>${esc(say(w.base, { to: o.to.name }))}</span><b>${esc(o.base)}</b></li>`,
    ...o.parts.map((p) => { const r = BT_ROW[p.id]?.(p, w, ctx); return r ? `<li class="${p.on ? 'on' : 'off'}${p.n < 0 ? ' neg' : ''}"><span>${esc(r.label)}</span><b>${esc(signed(r.n))}</b></li>` : ''; })].join('');
  const shut = bt.cooling ? say(w.cooling, { at: when(bt.cooling) }) : null;
  const note = ctx.throwNote ? `<div class="donote">${esc(ctx.throwNote)}</div>` : '';
  return `<div class="card btcard${shut ? ' cooling' : ''}${o.low ? ' low' : ''}"><div class="cardtitle">${esc(say(w.title, { to: o.to.name }))}</div>
    <div class="btodds"><b>${esc(o.chance)}%</b><span>${esc(w.chance)}</span></div>
    <ul class="btparts">${rows}</ul>
    <div class="small dim">${esc(say(w.bounds, { floor: o.floor, cap: o.cap }))}</div>
    <div class="small btrisk">${esc(say(w.risk, { st: o.risk.stamina, xw: o.risk.progress, h: o.risk.hours }))}</div>
    <div class="acts"><button class="act btgo" data-throw="${esc(card.id)}"${shut ? ` disabled title="${esc(shut)}"` : ''}>${esc(shut ?? w.go)}</button></div>${note}</div>`;
}

/// A 回 over (Look's chapter.close, rules/hui.mjs): 「第三回 · 完」. Inside the
/// story, its 回目 and the 回 now beginning under it; at a chapter's end, one line
/// of what this player did, the next 回's teaser in the book's voice, and the goal
/// line's 「第四回 · 即将开放」 under it. 合上 puts it away (the page remembers).
function closed(card, ctx) {
  const c = ctx.look.chapter?.close;
  if (!c) return '';
  if (ctx.look.tongguan?.close === c.id) return tongguanCard(c, ctx);
  const coming = ctx.look.waypoint?.coming ? ctx.look.waypoint.text : c.next ?? '';
  const huimu = c.huimu?.length ? `<p class="closehuimu">${c.huimu.map((l) => `<span>${esc(l)}</span>`).join('')}</p>` : '';
  return `<div class="card closecard${c.juan ? ' juanend' : ''}">${closeX(ctx.lang, `data-close-chapter="${esc(c.id)}"`)}${c.juan ? `<div class="closejuan">${esc(c.juan)}</div>` : ''}<div class="closetitle">${esc(c.title)}</div>${huimu}${c.did ? `<p class="closedid">${esc(c.did)}</p>` : ''}`
    + `${c.teaser ? `<p class="closetease">${esc(c.teaser)}</p>` : ''}${coming ? `<div class="closecoming">${esc(coming)}</div>` : ''}`
    + `<div class="acts"><button class="act closeshut" data-close-chapter="${esc(c.id)}">${esc(ctx.words.closeAway ?? '合上')}</button></div></div>`;
}

/* A popover's ✕ (card-close.js): every one over the stage shuts the same way — the ✕, Esc, a tap outside. */
export const popX = (lang) => closeX(lang, 'data-pop-close');

const RENDER = { mijing, closed, meet, codex, panel, value, born, people, breakthrough, handed, tale, lundao, duizi, creature, traits, map, hexagram, gate, tribulation, board, item, duel, treasure, goal, offer, quest, building, empty, road, seclude, seclusion, next };

/// Only the kinds the scene knows; anything else Ling sends is dropped.
export function cardHtml(card, ctx) {
  const draw = RENDER[card?.card];
  return draw ? draw(card, ctx) : '';
}

/* A board whose win is counted against 体力 (a hosted game, an errand's) is
   shut while the pool is empty (his 五子 at 桑间, 2026-09-24). */
// A 秘境 room's board of a run paid at the door (`door_paid`, rules/mijing.mjs mijingRow) costs nothing: dealt on an empty pool.
const boardShut = (t, ctx) => Boolean(t && (t.hosted || t.for_errand) && !t.door_paid && ctx.qi?.st === 'empty');

/// About how long, in the page's tongue: 时辰 (two hours) or 刻 (a quarter) in zh, hours or minutes in en.
function waitWords(min, ctx) {
  const zh = ctx.lang !== 'en';
  if (zh) return min >= 120 ? say(ctx.words.waitShi, { n: Math.ceil(min / 120) }) : say(ctx.words.waitKe, { n: Math.max(1, Math.ceil(min / 15)) });
  return min >= 60 ? say(ctx.words.waitShi, { n: Math.ceil(min / 60) }) : say(ctx.words.waitKe, { n: Math.max(1, Math.ceil(min)) });
}
/// Minutes left on a cooldown: from the moment it opens (stamped by the page at each Look), else as Look said.
const waitLeft = (w) => (w.ready_at ? Math.max(0, (w.ready_at - Date.now()) / 60_000) : w.wait_min);
/// A cooldown waited out (Look's `waits`: 兽潮, a pool at rest — one shape, one row): its name, the
/// world's line, about how long. Nothing to start.
function waitRowHtml(w, ctx) {
  return `<div class="card task waiting cool" data-wait="${esc(w.id)}"><div class="tasktitle">${esc(w.title)}</div>${w.shut ? `<div class="small dim">${esc(w.shut)}</div>` : ''}
      <div class="taskfoot"><span class="chip">${esc(waitWords(waitLeft(w), ctx))}</span></div></div>`;
}

/// The boards at hand: a scene's, or a game an errand asks for here — never a daily chore.
/* 先放一放 (rules/aside.mjs): the book set aside — what Look says may be played meanwhile, each by the page's own
   opener for it (one table), and 接着读. A kind with no opener of its own stands where it always does. */
const ASIDE_OPEN = {
  replay: (o) => `data-kept-play="${esc(o.id)}"`, fantong: () => 'data-gear-open="fantong"', pool: (o) => `data-duel-start="${esc(o.id)}"`,
  tide: (o) => `data-play="${esc(o.id)}"`, seclusion: () => 'data-seclude-open', duizi: () => 'data-duizi-open', divine: () => 'data-divine',
};
/* An offer the page can open where the book was set aside (the others stand where they always do). */
export const asideOpens = (o) => Boolean(ASIDE_OPEN[o.kind === 'her' ? o.id : o.kind]);
export function asideHtml(ctx) {
  const a = ctx.look?.aside, w = ctx.words;
  if (!a?.on) return '';
  const label = (o) => say(w.asideKinds[o.kind === 'her' ? o.id : o.kind] ?? o.kind, { title: o.title ?? '' });
  const offers = (a.offers ?? []).map((o) => { const open = ASIDE_OPEN[o.kind === 'her' ? o.id : o.kind];
    return open ? `<button class="act" ${open(o)}>${esc(label(o))}</button>` : `<span class="chip">${esc(label(o))}</span>`; }).join('');
  return `<div class="card aside"><div class="tasktitle">${esc(w.asideTitle)}</div><div class="small">${esc(offers ? w.asideHint : w.asideNone)}</div>
    <div class="acts">${offers}</div><div class="acts"><button class="act primary" data-aside-resume>${esc(w.asideResume)}</button></div></div>`;
}

/* 手边的棋局's own openers (Look's `tray`, rules/tray.mjs: each entry names its `opens`): the page's verb for each, one table. */
const TRAY_OPEN = {
  play: (e) => `data-play="${esc(e.arg)}"`, duel: (e) => `data-duel-start="${esc(e.arg)}"`, gear: () => 'data-gear', seclude: () => 'data-seclude-open',
  duizi: () => 'data-duizi-open', divine: () => 'data-divine', book: () => 'data-book data-book-at="work:work"', shop: () => 'data-shop-open',
};
/// About how long a thing still stands, in the page's tongue (刻 · 时辰; min · h).
const spanWords = (min, w, zh) => (zh ? (min >= 120 ? say(w.trayShi, { n: Math.floor(min / 120) }) : say(w.trayKe, { n: Math.max(1, Math.floor(min / 15)) }))
  : (min >= 60 ? say(w.trayShi, { n: Math.floor(min / 60) }) : say(w.trayKe, { n: Math.max(1, Math.floor(min)) })));
/// A tray entry's small line: what is left (by its unit), and where — 「这一批 2/3 · 上山路」.
function trayMeta(e, ctx) {
  const w = ctx.words, l = e.left;
  if (e.id === 'mijing' && e.realm_runs != null) return say(e.realm_runs > 0 ? w.realmRuns : w.realmSpent, { n: e.realm_runs, cap: e.cap_day, cost: e.door_cost, door: e.where?.name ?? '' });
  const left = l ? say(w.trayLeft[l.unit] ?? '', { n: l.n ?? '', of: l.of ?? '', t: l.unit === 'ends' ? spanWords(l.n, w, ctx.lang !== 'en') : '' }) : '';
  return [left, e.where?.name].filter(Boolean).join(' · ');
}
/// A game beside the story, open now (jade): its name, what is left and where, 开局 or 去X › (or nothing, a notice).
/// A board played today pays a share of the full on its next play (Look's `share`, rules/playpay.mjs replayShare): the card
/// says so before he plays it — 「今日已玩 · 只给一成」 (Hanli 11-05: 象棋 won a third time for +1 修为 · +1 灵石, unsaid).
const ZH_TENTHS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function shareChipHtml(share, ctx) {
  if (!(share > 0 && share < 1)) return '';
  const n = ctx.lang === 'en' ? `${Math.round(share * 100)}%` : `${ZH_TENTHS[Math.max(1, Math.round(share * 10))]}成`;
  return `<span class="chip sharemark">${esc(say(ctx.words.replayShare, { n }))}</span>`;
}
function trayGameHtml(e, ctx) {
  const w = ctx.words, title = e.title ?? (e.id === 'mijing' && e.realm_runs != null ? w.realmTitle : w.trayName[e.id] ?? w.trayName[e.kind] ?? e.id);
  const open = e.act === 'open' && TRAY_OPEN[e.opens];
  const btn = open ? `<button class="act" ${open(e)}${heldAttr(e)}>${esc(e.resume ? w.playOn : w.trayOpen)}</button>`
    : e.act === 'go' ? `<button class="act go" data-go="${esc(e.go.id)}"${heldAttr(e)}>${esc(say(w.trayGo, { name: e.go.name }))}</button>` : '';
  // 观里的事 (rules/happenings.mjs): who asks and where, the reason the world gives — and the game only once he is there.
  const meta = e.happening ? [e.say, e.game_title].filter(Boolean).join(' · ') : trayMeta(e, ctx);
  // One of the 时辰's draw: no countdown since 2026-11-04 (it waits till played, rules/pool.mjs) — the heading says so.
  const mins = e.pool && ctx.look?.tray_hour?.ends_min;
  const mark = mins ? `<span class="chip poolmark">${esc(say(w.trayPoolMark, { n: mins }))}</span>` : '';
  const share = shareChipHtml(e.share, ctx);
  return `<div class="card task timed${e.pool ? ' pooled' : ''}${e.happening ? ' happening' : ''}${e.seg === 'notice' ? ' notice' : ''}" data-tray="${esc(e.id)}"><div class="tasktitle">${esc(title)}</div>${meta ? `<div class="small dim">${esc(meta)}</div>` : ''}${btn || mark || share ? `<div class="taskfoot">${share}${mark}${btn}</div>` : ''}</div>`;
}
/// A cooldown back within hours (muted, last): one row shape, as Look's `waits` was drawn.
const trayCoolHtml = (e, ctx) => {
  const name = e.title ?? ctx.words.trayName[e.id] ?? ctx.words.trayName[e.kind] ?? e.id, l = e.left;
  return waitRowHtml({ ...e, title: [name, l ? say(ctx.words.trayLeft[l.unit] ?? '', { n: l.n ?? '', of: l.of ?? '' }) : ''].filter(Boolean).join(' · ') }, ctx);
};

/// The 时辰 chip in the footer, beside the sky (小游戏池, rules/pool.mjs; the tray has no title line, Hanli 11-02:
/// 「手边的棋局 这几个字去掉, 省点空间」): 「未时」 alone — the minutes till the next three live in 事 (its heading over the
/// 时辰's games) and on each of their tray cards (Hanli 11-04: 「可以, 挪进清单」). Nothing to tap.
export function trayHourChipHtml(ctx) {
  const w = ctx.words, h = ctx.look?.tray_hour;
  if (!h) return '';
  // 观里的事 lit (rules/happenings.mjs): they change with the 时辰, so the chip says when — 「未时 · 47 分换一批」.
  const word = h.change_min ? w.trayHourChange : w.trayHour;
  return `<span class="bookchip hourchip" title="${esc(say(w.trayHourTip, { next: w.shichen[(h.i + 1) % 12] }))}">${esc(say(word, { hour: w.shichen[h.i], n: h.change_min ?? h.ends_min }))}</span>`;
}
/// 体力 spent (Look's `stamina`, its own rules): the row is one card — what brings it back and how long: in 闭关, the
/// minutes left; else 闭关 (one tap, behind every gate — rules/locks.mjs) and 喂饭桶. No clock refills it (Hanli 2026-11-02).
function trayRestHtml(ctx) {
  const w = ctx.words, st = ctx.look?.stamina, inside = Boolean(ctx.look?.seclusion);
  // Minutes as the rules count them (Look's `fill_min`, on the save's own clock — a shifted test save too), else from `full_at`.
  const left = st?.full_at ? Math.max(1, Math.ceil((new Date(st.full_at) - Date.now()) / 60_000)) : null;
  const n = st?.fill_min || left;
  const title = say(inside ? w.trayRest : w.trayRestOut, { n: n ?? '…' });
  const up = inside ? '' : `<button class="act" data-seclude-open>${esc(w.trayRestUp)}</button>`;
  return `<div class="card task timed rest" data-tray="rest"><div class="tasktitle">${esc(title)}</div>
    <div class="taskfoot">${up}<button class="act" data-gear>${esc(w.trayRestFeed)}</button></div></div>`;
}
const spent = (look) => Boolean(look?.stamina?.empty && !look.stamina.off);

/// The tray — the head of 事's one list (Hanli 2026-11-04: 「托盘：[主线] [目标] [日常…] [全部 › 交6]」): the items Look marks
/// `tray` (rules/agenda.mjs), in its order — the 主线 card (gold), 目标 (jade, 「练气五层 ↑」), then what can be played or
/// handed in — and last 「全部 ›」, the whole list, with the 交N it holds. A card's own button does what it did; a tap
/// elsewhere on it opens 事 at that item. What the stage already shows is not repeated (one place for one thing).
export function trayHtml(ctx) {
  const look = ctx.look ?? {};
  // A board finished is not at hand: it leaves the tray (2026-10-01: 射鹿, 洗髓 stood there 已完成).
  // …nor a board the stage already shows (ctx.onStage: the ids of the cards in main) — one place for one thing.
  const shown = new Set(ctx.onStage ?? []);
  // The stage's cards by kind and by kind:id (ctx.stageKeys): a tray entry that names the card showing it is not repeated.
  const staged = new Set(ctx.stageKeys ?? []);
  const gameShows = (e) => !(e.stage && staged.has(e.stage)) && !(e.task && shown.has(e.task));
  // …nor a scene's later board while one before it is still to play (stage.mjs boardWaits).
  // …nor, the book set aside, the scene's own board: it waits for its passage (rules/aside.mjs).
  const own = (id) => Boolean(look.aside?.on) && (look.scene?.show ?? []).some((c) => c.card === 'board' && c.id === id) && !(look.tasks ?? []).some((t) => t.id === id && t.replay);
  const taskShows = (t) => !t.played_today && t.status !== 'done' && !shown.has(t.id) && !(t.game && shown.has(t.game)) && !boardWaits(look, t.id) && !own(t.id);
  const taskCard = (t) => {
    const state = t.status === 'done' ? 'done' : t.won ? 'won' : 'offered';
    const shut = state === 'offered' && boardShut(t, ctx);
    // 开局 tapped while the passage still plays: the board waits for it (lingjing.js trayAhead) — and says so on
    // its own button, never a tap dropped without a word (live, 2026-10-15).
    const queued = ctx.trayQueued === t.id;
    const act = state === 'offered' && t.kind === 'board'
      ? queued ? `<button class="act queued" disabled>${esc(ctx.words.trayQueued)}</button>`
        : `<button class="act" data-play="${esc(t.id)}"${t.held ? heldAttr(t) : shut ? ` disabled title="${esc(ctx.words.emptyNoPlay)}"` : ''}>${t.light && t.open ? ctx.words.playOn : t.game && t.game !== 'lianliankan' ? ctx.words.playGame : ctx.words.play}</button>` : '';
    const tell = `<button class="act ask" ${askAttr(say(ctx.words.sayTask, { title: t.title }))}>${esc(ctx.words.about)}</button>`;
    return `<div class="card task plot ${state}"><div class="tasktitle">${esc(t.title)}</div>
      <div class="taskfoot">${state === 'offered' && t.share ? shareChipHtml(t.share, ctx) : `<span class="chip">${esc(state === 'won' ? ctx.words.keptWin : shut ? ctx.words.emptyShut : ctx.words[state])}</span>`}${act}${tell}</div></div>`;
  };
  const card = (i) => {
    if (i.kind === 'task') { const t = (look.tasks ?? []).find((x) => x.id === i.id); return t && taskShows(t) ? taskCard(t) : ''; }
    if (i.kind === 'tray') { const e = (look.tray ?? []).find((x) => x.id === i.id); return e && gameShows(e) ? (e.seg === 'cool' ? trayCoolHtml(e, ctx) : trayGameHtml(e, ctx)) : ''; }
    if (i.kind === 'kept') return keptChipHtml(ctx);
    const body = agendaRowHtml(i, { ...ctx, compact: true, bookRow: null, offerRow: null });
    return body ? `<div class="card task agenda g-${esc(i.group)}${i.ready ? ' ready' : ''}">${body}</div>` : '';
  };
  // Each card wears its item's key: a tap off its buttons opens 事 at that row (lingjing.js `data-agenda-at`).
  const items = agendaOf(look);
  // 2026-11-12: held 秘境令 have a home in the tray even when its ordinary slots are full.
  const row = items.filter((i) => (i.tray || (i.kind === 'tray' && i.id === 'mijing')) && !(i.kind === 'tray' && i.id === 'mijing' && look.mijing?.runs_left === 0)).map((i) => keyed(card(i), i.key, i.kind !== 'kept')).filter(Boolean);
  // This 时辰's three all played (rules/pool.mjs): one line after what is at hand.
  const h = look.tray_hour, done = h?.drawn && h.played >= h.drawn
    ? `<div class="card task timed notice allplayed"><div class="small dim">${esc(say(ctx.words.trayAllPlayed, { next: ctx.words.shichen[(h.i + 1) % 12] }))}</div></div>` : '';
  const all = allChipHtml(ctx), aside = asideHtml(ctx);
  // 体力 spent: one card, the 闭关 that fills it (the story's boards wait on 体力 too) — and the whole list after it.
  if (spent(look) && !aside) return trayRestHtml(ctx) + all;
  // …standing before the cooldowns the tray still shows.
  const firstCool = row.findIndex((h) => h.includes('data-wait='));
  const cards = done ? (firstCool < 0 ? [...row, done] : [...row.slice(0, firstCool), done, ...row.slice(firstCool)]) : row;
  return aside + (cards.length ? cards.join('') : aside ? '' : `<div class="small dim trayempty">${esc(ctx.words.trayEmpty)}</div>`) + all;
}

/* The stage is drawn anew on every render (a stream token is one): a line's rise is carried on from the moment it was
   said (a negative delay), never started again — the age the page's other moments carry (doorsHtml `age`). */
function riseDelay(at) {
  if (!Number.isFinite(at)) return '';
  return ` style="animation-delay:-${Math.min(60000, Math.max(0, Date.now() - at))}ms"`;
}
