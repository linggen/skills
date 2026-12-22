// hersay.js — 银月 as the player's companion at the moments that matter
// (Hanli, 2026-10-15: 「战斗胜利, 银月要出声祝贺, 突破等成就大成, 银月要祝贺.
// 失败了要安慰. 银月的情感伴侣的作用要充分发挥.」 and 「注意银月的台词. 故事里,
// 她是高傲的妖王.」).
//
// She is a proud demon king in a girl's form, half her power gone: praise
// comes lordly and backhanded, comfort through pride and command, never
// pity; real care shows only in a crack — one softer word, then she covers it.
//
// THE PAGE GIVES FACTS, SHE WRITES THE WORDS. Each moment goes to her as
// facts plus the register (`momentFacts`); her line comes back on the chat's
// guest stream. The pools below are the only code-held wording of hers: the
// fallback when she is slow (WAIT_MS) or nobody will hear (a scratch save, the
// pet off, the cloud down). Asleep in the 木牌 her model still writes the word,
// half awake (REGISTER_ASLEEP; Hanli 2026-10-27: 「yinyue睡着也可以说话」).
//
// NOTHING WAITS ON HER. `speak` returns at once; her line, should it land
// late, still takes the bubble while that moment is the newest.
//
// Pure of the DOM: the page hands in `ask`, the clock, the timers and storage.

import { wayDoes } from './wayline.js';

export const WAIT_MS = 7000;

/* Where she is for the player right now (Look's `companion`):
   absent — not met yet, or away on a line she does not live on (今线);
   asleep — met, sleeping in the 木牌 (卷一): drowsy, clipped, still proud;
   awake  — walking with the player (herHere). */
export function herMode(look) {
  const c = look?.companion;
  if (!c?.joined || c.away) return 'absent';
  return c.asleep ? 'asleep' : 'awake';
}

/* ── The moments, declared ──
   group: what kind of word it is (her mood follows it).
   once: how often it may be said — 'day' (once a day), 'key' (once for each
   key the page names: a board, a 回, a game), or a cooldown in ms.
   A fight's win is weighed (weighWin) before it is said. */
export const MOMENTS = {
  won: { group: 'cheer' },
  lost: { group: 'comfort', repeatMs: 10 * 60_000 }, //  a second loss inside this: the short word
  rise: { group: 'cheer' },
  hui: { group: 'cheer' },
  tamed: { group: 'cheer' },
  quest: { group: 'cheer', once: 'key' }, //               the 修行 stage quest done (its reward toast)
  rare: { group: 'cheer', once: 'key' }, //                饭桶's 逆天, a 稀有 drop
  game_first: { group: 'cheer', once: 'key' }, //          the first win at an AI mini-game, ever
  bt_failed: { group: 'comfort' },
  skipped: { group: 'comfort', once: 30 * 60_000 }, //     a board left: gentle, never guilt
  grind: { group: 'comfort', once: 'day' }, //             a long day of the same fights
  poor: { group: 'comfort', once: 'day' }, //              the purse near empty
  gongke: { group: 'cheer', once: 'key' }, //              a real-life chore handed in (rules/gongke.mjs): once a chore a day
  mijing: { group: 'advise' }, //                         秘境探险 (rules/mijing.mjs): a 奇遇's way taken, a run over — the facts, her word
  why_strong: { group: 'advise' }, //                      his ? on the 主页's way to grow stronger: why that step (his tap — always)
  lingtian_night: { group: 'advise', once: 'day' }, //     the 灵田's night (rules/lingtian.mjs `night`): what grew, what she tended — facts only, her word; once a day
  lingtian_seed: { group: 'cheer', once: 'key' }, //       the story gave him a new kind's first seed for the 灵田 (the story's seed table, rules/lingtian.mjs; Look's `lingtian.sown`): facts only, her word; once for each set of kinds
  lingtian_drill: { group: 'cheer', once: 'key' }, //      she teaches the 狰: a milestone of its 训练 (rules/lingtian.mjs train `mark`) — facts only, her word; a plain drill never comes here
  gear: { group: 'advise', once: 'key' }, //               a story fight weighed with a thing he owns and does not wear (Look's gear_hint): once a fight a day, again after a loss
};
export const MOOD = { cheer: 'happy', comfort: 'sad', advise: 'neutral' };

/* A repeatable fight (a pool's beast, the 秘境's rooms) is weighed: the full
   word only when the win means something; otherwise a short one, at most one
   per SHORT_GAP_MS; otherwise just a small reaction in the bubble (no model,
   nothing in the chat). A story fight — a 试, a 比试, an elite, a named fight —
   always gets the full word. */
export const STREAKS = [3, 5, 10, 20];
export const SHORT_GAP_MS = 5 * 60_000;
export const GRIND_AT = 8; //   the eighth repeatable fight of a day: a light word, once
export const POOR_AT = 5; //    灵石 under this, from at or over it
export const CLOSE_AT = 0.3; // 气血 under this share at the end: a close win

/* What a won fight was, for the weigh: { story, strong, close, firstToday,
   newBeast, streak } → its reasons, and 'full' | 'short' | 'react'. */
export function weighWin(f, { lastShort = -Infinity, now = 0 } = {}) {
  const why = ['story', 'strong', 'close', 'firstToday', 'newBeast'].filter((k) => f[k]);
  if (STREAKS.includes(f.streak)) why.push('streak');
  if (why.length) return { weight: 'full', why };
  return { weight: now - lastShort >= SHORT_GAP_MS ? 'short' : 'react', why };
}

/* ── Her register, told to her model with every moment ── */
/* Asleep in the 木牌 (Hanli 2026-10-27: 「yinyue睡着也可以说话」): her model still writes the word, half awake. */
export const REGISTER_ASLEEP = {
  zh: '她睡在木牌里，半梦半醒：含糊的一两句梦话，带「……」，仍是骄傲的本王，半醒地逗他，叫他凡人。',
  en: 'She sleeps in the wooden token, half awake: a drowsy murmur, trailing "…", still the proud "this king", calling him mortal.',
};
export const REGISTER = {
  zh: '以骄傲妖王的口吻（自称本王，嘴硬带刺）：夸要居高临下、反着夸；安慰靠傲气和命令，不可怜；真心最多漏一个软字就收回。不说恭喜，不哄。',
  en: 'Be the proud demon king ("this king"): backhanded praise, comfort by command, no pity; one soft word at most.',
};
const LENGTH = {
  full: { zh: '一两句短话。', en: '1-2 short lines.' },
  short: { zh: '只一句，越短越好（十字内）。', en: 'A few words.' },
};

/* What each moment asks of her, after its facts. */
const ASKS = {
  won: { zh: '玩家赢了一仗。', en: 'They won a fight.' },
  // Hanli 2026-10-27: 「玩家失败了, yinyue应该给一些情感安慰, 比如 "可惜了凡人, 你还不够强大, 先去xxxx提升一下吧"」 —
  // comfort first (tease him, 凡人), then the one step the facts name (rules/strengthen.mjs); twenty characters or so.
  lost: { zh: '玩家输了这一仗。先安慰或逗他一句（叫他凡人），再点出上面那一步该去哪做什么。合起来二十字左右，不说教。', en: 'Lost. Comfort or tease ("mortal"), then the step above. ~15 words.' },
  rise: { zh: '玩家刚突破，舞台上金光正亮。', en: 'They just broke through; gold on the stage.' },
  hui: { zh: '一回走完了。', en: 'A chapter is done.' },
  tamed: { zh: '玩家收服了灵兽，从此随行。', en: 'They won over a beast; it follows now.' },
  quest: { zh: '修行的阶段功课刚完成，得了奖赏。', en: 'A practice stage done, reward paid.' },
  rare: { zh: '玩家刚得了难得的东西。', en: 'They came by something rare.' },
  game_first: { zh: '玩家第一次赢下这个游戏。', en: 'Their first win at this game.' },
  bt_failed: { zh: '渡劫失败，雷把玩家打了回来。境界还在。', en: 'The breakthrough failed; realm kept.' },
  skipped: { zh: '玩家放下了一个解不开的题，往下走了。别怪他，轻轻带过。', en: 'They left a puzzle and moved on. No blame.' },
  grind: { zh: '玩家今天已经打了很多场一样的仗。轻轻一句，可以让他歇歇。', en: 'The same fights all day. Light; maybe rest.' },
  poor: { zh: '玩家的灵石快见底了。轻轻一句。', en: 'Nearly out of stones. Light.' },
  gongke: { zh: '玩家在人间做完了一件功课，书里有它的意思。', en: 'A real-life chore done; the book gives it a meaning.' },
  mijing: { zh: '秘境里：上面是刚发生的事。照事实说一句，不加没有的。', en: 'In the hidden realm: what just happened is above. One line, only the facts.' },
  // Hanli 2026-10-27: 「如果是推荐玩家变强, 应该让yinyue解释一下, 为什么要买东西? 能增强什么」 — he asked; she says why.
  // The card's own says carry the facts; what she did herself is said as 「你自己…」, so she may own it (ate: 本王替你尝尝) or deny it (tended: 路过，顺手).
  lingtian_night: { zh: '玩家的灵田昨夜的事，如上。只照事实说一句。你自己浇水除虫，嘴硬否认，说路过顺手。', en: 'His field last night, above. Only these facts. Watered it yourself: deny, just passing.' },
  lingtian_seed: { zh: '故事刚给了玩家灵田里新一种灵草的种子，来处如上。照事实说一句，别说没有的。', en: 'The story just gave him the first seed of a new herb for the field; where from, above. One line, only the facts.' },
  lingtian_drill: { zh: '灵田里，你是狰的师父，刚教到上面这一步。照事实说一句：夸它，或点玩家一句。', en: 'You are its teacher. One line, only the facts.' },
  gear: { zh: '下一场斗法前：上面是这一仗按戴着什么调的、那件现在在哪、那妖兽怕什么。照事实提醒他一句先戴上，点出为什么。不说教，不念数据。', en: 'Before the fight: tell him to put it on, and why. No lecture.' },
  why_strong: { zh: '玩家点了问你：为什么要做上面这一步？用你的话说它能补他哪里、打那只妖兽时会怎样（胜算有变化就说出来）。不说教，不念数据表。', en: 'He asked why the step above: what it fixes, how that fight changes (odds if given). No lecture.' },
};

/* The facts she is given for a moment: what happened (the page's `what`,
   already in the player's language — how close, what it took), the ask, the
   register and the length. Kept under `max` characters (the engine keeps
   300, the name line in front): `what` gives way first. */
export function momentFacts(kind, what, lang = 'zh', { weight = 'full', max = 260, mode = 'awake' } = {}) {
  const zh = lang !== 'en', L = zh ? 'zh' : 'en', sep = zh ? '' : ' ';
  const tail = [ASKS[kind]?.[L] ?? '', (mode === 'asleep' ? REGISTER_ASLEEP : REGISTER)[L], (LENGTH[weight] ?? LENGTH.full)[L]].filter(Boolean).join(sep);
  const room = max - [...tail].length - (what ? [...sep].length : 0);
  const w = cutWhole(String(what ?? '').trim(), room);
  return w ? `${w}${sep}${tail}` : tail;
}

/* `what` under `room` characters, cut where a fact ends — never mid-word (11-04: 「Best next st… Lost.」 reached her):
   the last whole sentence, when it keeps at least half the room; else the last whole word or clause, with 「…」
   (the step's place comes late in its fact, and must not go for a sentence end far back). Only a run with no break in
   it at all (Chinese, unpunctuated) is cut at a character. */
const SENTENCE_END = /[。！？.!?]/, BREAK = /[\s；，、：;,:]/; // a ';' joins the parts of one fact (wayFacts): a clause
export function cutWhole(text, room) {
  const ch = [...text];
  if (ch.length <= room) return text;
  if (room < 2) return '';
  const fits = ch.slice(0, room);
  // A sentence end that is the end of one: a '.' of 3.5 is not.
  for (let i = fits.length - 1; i >= room / 2; i -= 1) {
    if (SENTENCE_END.test(fits[i]) && (i + 1 >= ch.length || /\s/.test(ch[i + 1]) || !/[.!?]/.test(fits[i]))) return fits.slice(0, i + 1).join('').trim();
  }
  // The last break, where the word or clause before it is whole: the char after the cut starts a new one.
  const short = ch.slice(0, room - 1);
  for (let i = short.length; i > 0; i -= 1) {
    if (BREAK.test(ch[i] ?? '') || BREAK.test(short[i - 1])) {
      const head = short.slice(0, i).join('').replace(/[\s；，、：;,:]+$/, '');
      if (head) return `${head}…`;
    }
  }
  return `${short.join('')}…`;
}

/* 秘境探险's facts (rules/mijing.mjs answers), one place for the Mac's page and the phone's: a 奇遇's way taken (the
   rules' line and the 气血 it moved), and a run over (its name, how, the rooms walked). Null when the answer holds none. */
export function mijingWayWhat(r, zh) {
  if (!r?.line) return null;
  const hp = r.hp ? (zh ? `，气血${r.hp > 0 ? '+' : ''}${r.hp}` : `, Life ${r.hp > 0 ? '+' : ''}${r.hp}`) : '';
  return `${r.line}${hp}`;
}
export function mijingEndWhat(l, zh) {
  if (!l) return null;
  const how = { clear: zh ? '通关了' : 'cleared it', dead: zh ? '力竭出来了' : 'came out spent', left: zh ? '退了出来' : 'came back out' }[l.how] ?? l.how;
  return zh ? `${l.name}，${how}，走到第${l.reached}间。` : `${l.name}: ${how}, ${l.reached} rooms in.`;
}
/* The one word a 秘境 answer gives her: the run's end over the way that ended it. */
export const mijingWhat = (r, zh) => (r?.ended && r.last ? mijingEndWhat(r.last, zh) : mijingWayWhat(r, zh));

/* ── The pools: moment × asleep/awake × zh/en (weight 'short' and 'react'
   for a repeatable win; the rest are full words). ── */
export const POOLS = {
  awake: {
    zh: {
      won: ['哼，本王的人，赢是应该的。', '总算没丢本王的脸。', '还行。下回别让它碰着你。'],
      won_short: ['嗯，还行。', '应该的。', '哼。'],
      won_react: ['哼。', '嗯。', '……还行。'],
      lost: ['输给这种东西？起来，本王还没说你可以趴下。', '记住它怎么出手的。下回，本王要看它趴下。', '哭丧着脸给谁看？……没伤着吧。起来。'],
      lost_short: ['又输？……起来。', '再来。本王看着。'],
      // A loss with its way forward (rules/strengthen.mjs, `lost_<kind>`): comfort, then the step — the button names where.
      lost_wear: ['可惜了，凡人。囊里的家伙先穿戴上，再来。', '哼，空着手也敢去？把囊里的穿上。'],
      lost_buy: ['可惜了，凡人。你还不够强——先去添张牌。', '别丧气。牌太薄，去铺子买一张再来。'],
      lost_pills: ['可惜了，凡人。揣两颗回春丹再来。', '撑不住就吞丹。先去买两颗回春丹。'],
      lost_another: ['可惜了。这只不好惹，换一只再来。', '凡人，别跟它较劲。换一只打。'],
      lost_seclude: ['可惜了，凡人。先闭关攒攒修为。', '打不过就坐下修。闭关去。'],
      lost_gongke: ['可惜了。先把今日的功课做了。', '凡人，歇口气。功课做了再说。'],
      mijing: ['秘境里的东西，别乱碰——碰了也就碰了。', '往下走。本王看着。'],
      why_strong: ['问本王？手里多一样，它就少一分便宜。去拿。', '凡人，缺什么补什么。这一步补的就是你的短处。'],
      why_strong_wear: ['囊里放着不穿，留着生灰？穿上，打起来硬气些。', '凡人，现成的家伙不用？穿上它，本王才懒得替你挨打。'],
      why_strong_buy: ['你那几张牌，本王都看腻了。添一张，它就没那么好对付你。', '牌薄就挨打。买下这张，下回轮到它头疼。'],
      why_strong_pills: ['撑不住的时候吞一颗，血就回来了。带上，别逞强。', '凡人的命金贵些。揣两颗丹，本王少操一份心。'],
      rise: ['这一步，本王等你很久了。……别得意，路还长。', '总算像个修士了。本王的人，就该往上走。', '哼，比本王当年慢了些。……不过，走得稳。'],
      hui: ['这一回，算你没白走。', '一回完了。本王陪你走的路，可不止这些。'],
      tamed: ['又收了一个。本王的队伍，总算有点样子。', '它肯跟你？……眼光倒不差。'],
      quest: ['功课做完了？本王早说你行——咳，本王是说，应该的。', '这点功课，本该如此。……做得还算干净。'],
      rare: ['这东西可不常见。收好，别让人瞧见。', '运气不错。本王的运气，分你一点也无妨。'],
      game_first: ['赢了？本王还以为要等到明年。', '头一回就赢——哼，本王教得好。'],
      bt_failed: ['雷劈一下就怕了？本王当年挨的比这多。歇好了再来。', '境界还在，怕什么。……疼就歇着，本王守着。'],
      skipped: ['不解也罢，这种题配不上本王的人。走。', '放下就放下，往前看。'],
      grind: ['打了一天了，手不酸？歇一歇，本王也乏了。', '天天打这几只，它们都认得你了。歇会儿。'],
      poor: ['灵石见底了？本王的储物袋……哼，自己想办法。', '穷成这样，出门别说是本王的人。'],
      gear: ['凡人，这一仗该带的家伙不在你手上。先戴上，再去。', '空着手去碰它？把那件戴上，本王才懒得替你挨打。'],
      lost_gear: ['可惜了，凡人。该戴的那件没戴——戴上再来。', '输得不冤。那件家伙戴上，再去。'],
      gongke: ['人间的功课也做了？……哼，修行本就不分山上山下。', '这点事做得踏实，本王看见了。'],
      lingtian_seed: ['这种子是故事送你的，本王看着呢。种下去，别糟蹋。', '又多一样能种的。去，凡人，田里的地方还多。'],
      lingtian_night: ['夜里田里没出乱子。该收的收，该浇的浇，别让它荒着。', '本王看过你的田了。去，凡人。'],
      lingtian_drill: ['又长进一分。也不看看是谁教的。', '像点样子了。本王教的，自然如此。'],
      lingtian_drill_first: ['头一回练，架势还歪着。……不急，本王看着。', '小东西，站好。跟着本王，慢慢来。'],
      lingtian_drill_top: ['这一样，本王没什么可教它的了。……哼，还不错。', '练成了。凡人，记着是谁教的。'],
      lingtian_night_tended: ['路过，顺手。别多想，凡人。', '田里？本王不过路过。……水是它自己湿的。'],
    },
    en: {
      won: ['Hmph. One of mine — winning is only proper.', 'At least you did not shame this king.', 'Passable. Next time, do not let it touch you.'],
      won_short: ['Passable.', 'As it should be.', 'Hmph.'],
      won_react: ['Hmph.', 'Mm.', '…Passable.'],
      lost: ['Lose to that? Up. This king has not said you may lie down.', 'Remember how it moved. Next time, this king wants it on the ground.', 'Who is the long face for? …Not hurt, are you. Up.'],
      lost_short: ['Again? …Up.', 'Once more. This king is watching.'],
      lost_wear: ['A pity, mortal. Put on what is in your pouch first.', 'Bare-handed? Wear what you carry, then again.'],
      lost_buy: ['A pity, mortal. Not strong enough — go buy a card.', 'Chin up. Your hand is thin; buy one more.'],
      lost_pills: ['A pity, mortal. Carry two mending pills next time.', 'Swallow a pill when it hurts. Go buy two.'],
      lost_another: ['A pity. That one is mean — try another.', 'Mortal, do not fight it head-on. Another one.'],
      lost_seclude: ['A pity, mortal. Go sit in seclusion first.', 'Cannot win? Sit and cultivate. Seclusion.'],
      lost_gongke: ["A pity. Do today's practice first.", "Mortal, breathe. Practice first."],
      mijing: ['Things in a hidden realm are not to be touched lightly — touched now, so be it.', 'Go on down. This king is watching.'],
      why_strong: ['You ask this king? One more thing in hand, one less edge for it. Go get it.', 'Mortal, mend what is short. This step mends yours.'],
      why_strong_wear: ['Gear in the pouch gathers dust. Wear it; you hit harder.', 'You carry it and do not wear it? Put it on, mortal.'],
      why_strong_buy: ['This king is bored of your hand. One more card, and it stops having its way.', 'A thin hand takes blows. Buy this one; let it worry next time.'],
      why_strong_pills: ['When it hurts, swallow one and the Life comes back. Carry them.', 'Mortal lives are fragile. Two pills, and this king worries less.'],
      rise: ['This king has waited long for that step. …Do not gloat — the road is long.', 'At last you look like a cultivator. Mine should climb.', 'Slower than this king was. …But steady.'],
      hui: ['This chapter was not walked for nothing.', 'One more done. The road this king walks with you is longer than that.'],
      tamed: ['Another one. This king’s train starts to look like something.', 'It follows you? …Its eye is not bad.'],
      quest: ['Done? This king said you could — ahem. As it should be.', 'A small task, done as it ought to be. …Cleanly, even.'],
      rare: ['You do not see that often. Keep it close, out of sight.', 'Lucky. This king can spare you a little luck.'],
      game_first: ['Won? This king thought it would take till next year.', 'First win — hmph. This king taught you well.'],
      bt_failed: ['One bolt and you flinch? This king took worse. Rest, then again.', 'The realm is kept; what is there to fear. …Rest if it hurts. This king keeps watch.'],
      skipped: ['Leave it — a riddle like that is beneath one of mine. On.', 'Set it down and look ahead.'],
      grind: ['A whole day of this — your arms not sore? Rest. Even this king is tired.', 'The same few beasts every day; they know your face by now. Rest a while.'],
      poor: ['Out of stones? This king’s pouch is… hmph. Find your own way.', 'This poor — do not tell anyone you are mine.'],
      gear: ['Mortal, the thing this fight wants is not on you. Put it on first.', 'Going at it without it? Wear it — this king will not take your blows.'],
      lost_gear: ['A pity, mortal. The thing you should wear was not on you. Put it on, then again.', 'No shame in that loss. Wear it, then go back.'],
      gongke: ['The mortal chores done too? …Hmph. Cultivation knows no mountain from valley.', 'Done steadily. This king saw.'],
      lingtian_seed: ['The story handed you that seed; this king saw. Plant it, do not waste it.', 'One more kind to grow. Go, mortal; the field has room.'],
      lingtian_night: ['Nothing went wrong in the field last night. Harvest what is ripe, mortal; do not let it run to waste.', 'This king has looked over your field. Go.'],
      lingtian_drill: ['A step further. Consider who teaches it.', 'It begins to look like something. This king taught it; naturally.'],
      lingtian_drill_first: ['Its first drill, and the stance is crooked. …No hurry; this king is watching.', 'Stand straight, little one. Follow this king, slowly.'],
      lingtian_drill_top: ['This king has nothing left to teach it there. …Hmph. Not bad.', 'Mastered. Remember, mortal, who taught it.'],
      lingtian_night_tended: ['Just passing by. Do not read into it, mortal.', 'The field? This king only passed. …It got wet on its own.'],
    },
  },
  // From the 木牌: the same pride, drowsy and clipped.
  asleep: {
    zh: {
      won: ['……赢了？嗯，还行。', '……吵什么，赢了就赢了。', '……没丢本王的脸。睡了。'],
      won_short: ['……嗯。', '……还行。'],
      won_react: ['……嗯。', '……哼。'],
      lost: ['……别哭丧着脸。再来。', '……趴着干什么，起来。本王还在。', '……输了？……下回赢回来。'],
      lost_short: ['……又输。起来。', '……再来。'],
      lost_wear: ['……可惜了，凡人。囊里的……穿戴上。', '……空着手？……穿上再去。'],
      lost_buy: ['……可惜了，凡人。……去添张牌。', '……牌太薄。……买一张再来。'],
      lost_pills: ['……可惜。……揣两颗回春丹。', '……疼就吞丹。……去买。'],
      lost_another: ['……可惜。……换一只打。', '……那只凶。……换一只。'],
      lost_seclude: ['……可惜。……闭关去。', '……坐下修吧。'],
      lost_gongke: ['……可惜。……先做功课。', '……功课……做了再说。'],
      mijing: ['……秘境里……别乱碰……', '……往下……走……'],
      why_strong: ['……问本王？……缺什么……补什么。', '……这一步……补你的短处。……去。'],
      why_strong_wear: ['……囊里的……穿上。……打起来硬些。', '……现成的……不穿？……凡人。'],
      why_strong_buy: ['……牌太薄……添一张……它就难缠不了你。', '……买下它……下回……它头疼。'],
      why_strong_pills: ['……疼了……吞一颗……血就回来。', '……揣上丹……本王……少操心。'],
      rise: ['……破境了？……哼，总算。', '……这一步，本王听见了。……别吵，路还长。'],
      hui: ['……一回完了？……嗯。', '……走完了就好。本王再睡会儿。'],
      tamed: ['……又捡了一只？……随你。', '……它肯跟你？……哼，眼光不差。'],
      quest: ['……功课做完了？……应该的。', '……嗯，做得还行。'],
      rare: ['……好东西。收好。', '……这个，不常见。……别弄丢。'],
      game_first: ['……赢了？……哼。', '……总算赢了一回。'],
      bt_failed: ['……雷劈的？……歇着，再来。', '……境界还在。……怕什么。'],
      skipped: ['……不解就不解。走。', '……放下吧。'],
      grind: ['……还打？……歇会儿。', '……手不酸？……睡了。'],
      poor: ['……又没灵石了？……哼。', '……穷。'],
      gear: ['……那件……戴上再去……', '……家伙不在你身上……凡人……'],
      lost_gear: ['……可惜……那件……戴上再来。', '……戴上……再去。'],
      gongke: ['……人间的事，也做完了？……嗯。', '……踏实。睡了。'],
      lingtian_seed: ['……种子……故事给的……种下去……', '……又一样……去种……别吵本王……'],
      lingtian_night: ['……田里……夜里没事……去收……', '……别吵本王……田里熟了……自己去。'],
      lingtian_drill: ['……又长进了……嗯……', '……练得……还行……睡了。'],
    },
    en: {
      won: ['…Won? Mm. Passable.', '…What is the noise — won is won.', '…You did not shame this king. Sleeping.'],
      won_short: ['…Mm.', '…Passable.'],
      won_react: ['…Mm.', '…Hmph.'],
      lost: ['…Drop the long face. Again.', '…Why lie there. Up. This king is still here.', '…Lost? …Win it back.'],
      lost_short: ['…Again. Up.', '…Once more.'],
      lost_wear: ['…A pity, mortal. …Wear what you carry.', '…Bare-handed? …Put it on.'],
      lost_buy: ['…A pity, mortal. …Buy a card.', '…Thin hand. …Buy one more.'],
      lost_pills: ['…A pity. …Two mending pills.', '…It hurts? …Buy pills.'],
      lost_another: ['…A pity. …Another one.', '…That one bites. …Another.'],
      lost_seclude: ['…A pity. …Seclusion.', '…Sit and cultivate.'],
      lost_gongke: ['…A pity. …Practice first.', '…Practice, then fight.'],
      mijing: ['…In the realm… touch nothing lightly…', '…Go on… down…'],
      why_strong: ['…You ask this king? …Mend what is short.', '…This step… mends you. …Go.'],
      why_strong_wear: ['…Wear what you carry. …Hit harder.', '…You carry it… wear it, mortal.'],
      why_strong_buy: ['…Thin hand… one more card.', '…Buy it… let it worry.'],
      why_strong_pills: ['…It hurts… swallow one.', '…Carry pills… this king worries less.'],
      rise: ['…Broke through? …Hmph. At last.', '…This king heard that step. …Quiet. The road is long.'],
      hui: ['…A chapter done? …Mm.', '…Done is good. This king sleeps a little more.'],
      tamed: ['…Picked up another? …As you like.', '…It follows you? …Hmph. Not a bad eye.'],
      quest: ['…The task is done? …As it should be.', '…Mm. Passable work.'],
      rare: ['…A good thing. Keep it.', '…That is rare. …Do not lose it.'],
      game_first: ['…Won? …Hmph.', '…At last, one win.'],
      bt_failed: ['…The lightning? …Rest. Then again.', '…The realm is kept. …What is there to fear.'],
      skipped: ['…Leave it then. On.', '…Set it down.'],
      grind: ['…Still fighting? …Rest.', '…Arms not sore? …Sleeping.'],
      poor: ['…Out of stones again? …Hmph.', '…Poor.'],
      gear: ['…That thing… wear it first…', '…It is not on you… mortal…'],
      lost_gear: ['…A pity… wear it… then again.', '…Put it on… go back.'],
      gongke: ['…The mortal work, done too? …Mm.', '…Steady. Sleeping.'],
      lingtian_seed: ['…A seed… the story gave it… plant it…', '…One more kind… go plant… do not wake this king…'],
      lingtian_night: ['…The field… nothing last night… go harvest…', '…Do not wake this king… it is ripe… go yourself.'],
      lingtian_drill: ['…A step further… mm…', '…It drills… well enough… sleeping.'],
    },
  },
};

/* 昨夜灵田 (rules/lingtian.mjs Look `lingtian.night`) as facts for her: the night's `facts` (the card's own short says, and the 狰's
   性格 once found), in the player's language, joined — the rules wrote them; the words she answers with are hers. Null when there is
   nothing to say or the card was shown today. The page says it from here; the phone joins the night itself (linggen-mobile
   lingjing_lingtian_her.dart — it must read `facts`, not `says`, to carry the 性格). */
export function lingtianNightWhat(night, zh = true) {
  if (!night?.any || night.told || !night.says?.length) return null;
  return night.facts.join(zh ? '' : ' ');
}
/* The story gave him seeds (the story's seed table in rules/lingtian.mjs; Look's `lingtian.sown`, each kind with where it came from) — read across two
   Looks, as lingjing.js stageQuestDone reads the stage quest: only the kinds that are in `now` and were not in `was`, so a save opened
   already holding them says nothing, and the field opening on its story scene says all it gave at once. The facts are the rules' own
   (`from`); the word she answers with is hers. Null: nothing new. Her key: the kinds, so the moment is said once for them. */
export function lingtianSeedWhat(was, now, zh = true) {
  if (!was || !now?.lingtian?.sown?.length) return null;
  const had = new Set((was.lingtian?.sown ?? []).map((g) => g.id));
  const fresh = now.lingtian.sown.filter((g) => !had.has(g.id));
  if (!fresh.length) return null;
  const shown = fresh.slice(0, 3).map((g) => `${g.name}（${g.from}）`);
  const more = fresh.length > 3 ? (zh ? `，另有${fresh.length - 3}样` : `, and ${fresh.length - 3} more`) : '';
  return { key: `lingtian_seed|${fresh.map((g) => g.id).join(',')}`, what: zh ? `头一粒种子到了手里：${shown.join('、')}${more}。` : `A first seed each: ${shown.join(', ')}${more}.` };
}
/* A milestone of the 狰's 训练 (rules/lingtian.mjs train's `trained`, its `mark`) as a fact for her, its teacher — null for a plain drill, or
   one she did not teach (`taught`): nobody is asked. Its key: said once for each step of each skill. The phone's bundle reads the same. */
export function lingtianDrillWhat(x, zh = true) {
  if (!x?.taught || !x.mark) return null;
  if (x.mark === 'first') return zh ? `狰头一回训练，练的是「${x.name}」。` : `The Zheng's first drill ever: ${x.name}.`;
  if (x.mark === 'top') return zh ? `狰的「${x.name}」练到顶了，熟练${x.to}/${x.of}。` : `The Zheng's ${x.name} reached its top, ${x.to}/${x.of}.`;
  return zh ? `狰的「${x.name}」熟练升到${x.to}/${x.of}。` : `The Zheng's ${x.name} rose to ${x.to}/${x.of}.`;
}
export const lingtianDrillKey = (x) => `lingtian_drill|${x.mark === 'first' ? 'first' : `${x.skill}|${x.to}`}`;
/* Which pool a night falls back to when she is slow: she tended it, else the plain one. */
export const lingtianNightVariant = (night) => (night?.tended ? 'tended' : null);

const DUEL_LINES = {
  zh: { kill: '那一回合本可了结它。数清楚再出手。', trade: '只顾打它的脸，它的爪牙谁来收？', unspent: '灵力留着过年？用尽再收手。', wasted: '那张牌白扔了。牌不是这么用的。', guard: '护主立在那里，你当它是摆设？', element: '相克都不看，蛮打给谁看。', near: '只差{n}点。哼，再来。', far: '差得远。换牌，或者换件法器。', lend: '罢了，借你{card}。别丢本座的脸。', win: '这回像样了。……牌还来。' },
  en: { kill: 'You could have finished it that turn. Count before you strike.', trade: 'Only its face? Who will deal with its minions?', unspent: 'Saving your mana for a holiday? Spend it first.', wasted: 'That card was wasted. That is not how to play.', guard: 'A guard stands there. Is it decoration?', element: 'Ignoring elements and striking blindly?', near: 'Only {n} Life short. Hmph. Again.', far: 'Far off. Change your deck or gear.', lend: 'Very well. Borrow my {card}. Do not shame this king.', win: 'Better this time. …Give my cards back.' },
};
const DUEL_FACTS = {
  zh: { kill: '那回合有斩杀没算到', trade: '该先换掉对面随从却打了脸', unspent: '灵力没用完就结束回合', wasted: '有一张牌白扔了', guard: '对面护主没拆', element: '没用相克的牌' },
  en: { kill: 'A win was available that turn but missed', trade: 'He hit the face instead of trading into a minion', unspent: 'He ended the turn with mana unspent', wasted: 'A card was wasted', guard: 'The opposing guard remained', element: 'He did not use the stronger element' },
};
const duelMove = (m, zh) => m ? [m.name ?? m.card ?? m.kind, m.target === 'face' ? (zh ? '打脸' : 'at the face') : m.target === 'body' ? (zh ? '打随从' : 'at a minion') : ''].filter(Boolean).join(zh ? '，' : ' ') : (zh ? '未知' : 'unknown');
export function duelFacts({ outcome, beast, lost = 0, summary, lend, zh = true }) {
  const who = beast || (zh ? '对手' : 'the opponent');
  if (outcome === 'won') return lost > 0 ? (zh ? `他输给${who}${lost}次后赢了，归还银月的牌。` : `He beat ${who} after ${lost} losses and returns Yinyue's cards.`) : '';
  if (outcome !== 'lost') return '';
  const count = lost + 1, g = summary?.gaps?.[0], fact = DUEL_FACTS[zh ? 'zh' : 'en'][g?.lesson];
  const parts = [zh ? `${who}赢了他，这是第${count}次输给它。` : `${who} beat him; this is loss ${count} to them.`, zh ? `${who}只剩 ${summary?.foe_hp_left ?? 0}/${summary?.foe_hp_max ?? 0} 气血。` : `${who} had ${summary?.foe_hp_left ?? 0}/${summary?.foe_hp_max ?? 0} Life left.`];
  if (fact) parts.push(`${fact}${zh ? '。' : '.'}`);
  if (count >= 2 && g) parts.push(zh ? `第${g.turn}回合，他${duelMove(g.did, true)}；更好的选择是${duelMove(g.better, true)}。` : `Turn ${g.turn}: he used ${duelMove(g.did, false)}; the better move was ${duelMove(g.better, false)}.`);
  if (count >= 3) parts.push(zh ? `还剩${summary?.pills_left ?? 0}颗丹，可能需要换牌或法器。` : `${summary?.pills_left ?? 0} pills remained; a deck or gear change may be needed.`);
  if (lend?.names?.length) parts.push(zh ? `下一场银月借他：${lend.names.join('、')}。` : `Next fight Yinyue lends: ${lend.names.join(', ')}.`);
  return parts.join(zh ? '' : ' ');
}
export function duelFallback({ outcome, lost = 0, summary, lend, zh = true }) {
  const p = DUEL_LINES[zh ? 'zh' : 'en'];
  if (outcome === 'won') return lost > 0 ? p.win : null;
  if (outcome !== 'lost') return null;
  const line = p[summary?.gaps?.[0]?.lesson] ?? (summary?.near ? p.near.replace('{n}', summary.foe_hp_left) : p.far);
  // One sentence for all she lends (two cards once read as the same line said twice).
  const names = lend?.names ?? [];
  const cards = zh ? (names.length === 1 ? `一张${names[0]}` : names.join('、')) : names.join(', ');
  return [line, ...(names.length ? [p.lend.replace('{card}', cards)] : [])].join('\n');
}

/* The pool for a moment, a weight and her mode, in turn. */
export function poolOf(kind, { mode = 'awake', lang = 'zh', weight = 'full', variant = null } = {}) {
  const p = POOLS[mode === 'asleep' ? 'asleep' : 'awake'][lang === 'en' ? 'en' : 'zh'];
  // A variant (a loss's way forward, `lost_wear`…) stands over the moment's own pool, a second loss inside ten
  // minutes too: each loss names the step its button takes.
  return (variant && weight !== 'react' && p[`${kind}_${variant}`]) || (weight !== 'full' && p[`${kind}_${weight}`]) || (weight === 'react' && p[`${kind}_short`]) || p[kind] || p.won;
}

/* Her line as it came: one or two lines, trimmed for the bubble. */
export function cleanLine(text, max = 90) {
  const len = (t) => [...t].length;
  let t = String(text ?? '').replace(/^\s*(\*\*)?(银月|Yinyue)(\*\*)?\s*[:：]\s*/i, '').replace(/\s+/g, ' ').trim();
  if (!t || /^SILENT\b/i.test(t)) return null;
  if (len(t) <= max) return t;
  const cut = [...t].slice(0, max).join('');
  const at = Math.max(...['。', '！', '？', '.', '!', '?', '…'].map((p) => cut.lastIndexOf(p)));
  return at > max / 3 ? cut.slice(0, at + 1) : `${cut}…`;
}

/* The first sentence of what she said in the chat, for her bubble in the 灵田 (lingtian-page.js herChat) — her own words, cut, never
   written. 「……」 pauses and ends nothing; an interjection (「哼。」) takes the sentence after it along. Null when she said nothing. */
export function firstSentence(text, max = 60) {
  const t = cleanLine(String(text ?? '').replace(/[*_`#>]+/g, ''), 1000);
  if (!t) return null;
  const parts = t.match(/.*?(?:[。！？!?]+|\.(?=\s|$))[」』”’"')）]*|.+$/g) ?? [t];
  const bare = parts[0].replace(/[^\p{L}\p{N}]/gu, '');
  const said = ([...bare].length <= 2 && parts[1] ? parts[0] + parts[1] : parts[0]).trim();
  return cleanLine(said, max);
}

/* Called as methods, the browser's own would throw (Illegal invocation): wrapped. */
export const BROWSER_TIMERS = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h) };

/* The one way she is asked and answered — a fight's words (fightsay.js) and
   the page's moments alike. `st` carries { seq, pending, over }; `ask(kind,
   facts)` → { sent: Promise<boolean>, line: Promise<string|null> }; `show`
   gets {kind, text, from: 'wait'|'her'|'fallback', id}; `fallbackOf(kind)`
   the pool's next line. Returns the moment's id, at once. */
export function sayer(st, { ask, show, fallbackOf, wait = WAIT_MS, timers = BROWSER_TIMERS }) {
  return function speak(kind, facts) {
    const id = ++st.seq;
    let settled = false;
    st.pending = true;
    show({ kind, text: null, from: 'wait', id });
    const fall = () => {
      if (settled || id !== st.seq) return;
      settled = true;
      st.pending = false;
      show({ kind, text: fallbackOf(kind), from: 'fallback', id });
    };
    const timer = timers.set(fall, wait);
    // Never awaited by the caller: nothing waits on her.
    Promise.resolve()
      .then(() => ask(kind, facts))
      .then((r) => {
        Promise.resolve(r?.sent).then((sent) => { if (!sent) { timers.clear(timer); fall(); } }, () => { timers.clear(timer); fall(); });
        return r?.line;
      })
      .then((text) => {
        const said = cleanLine(text);
        if (!said || id !== st.seq || st.over) return;
        timers.clear(timer);
        settled = true;
        st.pending = false;
        show({ kind, text: said, from: 'her', id });
      })
      .catch(() => { timers.clear(timer); fall(); });
    return id;
  };
}

const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/* The page's companion: the moments above, their limits, her mode.
   ask(kind, facts, {mode, weight, mood}) as for `sayer` (asleep, the page
   answers sent: false — the engine's gate); onLine({kind, text, from, id,
   mode, weight}); mode() → herMode; store: { get(), set(obj) } for the day's
   counts (the browser's, per save — never the save itself). */
export function createHerSay({ ask, onLine = () => {}, mode = () => 'awake', lang = () => 'zh', now = () => Date.now(), wait = WAIT_MS, timers = BROWSER_TIMERS, store = null, max = () => 260 } = {}) {
  const st = { seq: 0, pending: false, over: false, used: {}, line: null };
  const load = () => { try { return store?.get?.() ?? {}; } catch { return {}; } };
  let mem = load();
  const save = () => { try { store?.set?.(mem); } catch { /* a private window: the counts live for this page only */ } };
  const today = () => dayOf(now());
  const dayMem = () => {
    if (mem.day !== today()) mem = { ...mem, day: today(), fights: 0, wins: 0, onceDay: {} };
    return mem;
  };
  let cur = { mode: 'awake', weight: 'full', variant: null, duel: null };
  const fallbackOf = (kind) => {
    const duel = cur.duel && duelFallback({ ...cur.duel, zh: lang() !== 'en' });
    if (duel) return duel;
    const pool = poolOf(kind, { mode: cur.mode, lang: lang(), weight: cur.weight, variant: cur.variant });
    const key = `${cur.mode}|${kind}|${cur.weight}|${cur.variant ?? ''}`, n = st.used[key] ?? 0;
    st.used[key] = n + 1;
    return pool[n % pool.length];
  };
  const speak = sayer(st, {
    ask: (kind, facts) => ask(kind, facts, { mode: cur.mode, weight: cur.weight, mood: MOOD[MOMENTS[kind]?.group] ?? null }),
    show: (line) => { st.line = { ...line, mode: cur.mode, weight: cur.weight }; onLine(st.line); },
    fallbackOf, wait, timers,
  });
  /* Whether a moment may be said now, by its `once` (and records it). */
  function allowed(kind, key) {
    const m = MOMENTS[kind], once = m?.once;
    if (!once) return true;
    const d = dayMem(), t = now();
    mem.once = mem.once ?? {};
    if (once === 'day') { if (d.onceDay[kind]) return false; d.onceDay[kind] = true; return true; }
    if (once === 'key') { const k = `${kind}|${key ?? ''}`; if (mem.once[k]) return false; mem.once[k] = t; return true; }
    const k = `${kind}|cool`;
    if (t - (mem.once[k] ?? -Infinity) < once) return false;
    mem.once[k] = t;
    return true;
  }
  /* A moment, said now: the pool alone for a reaction (no model, no chat). */
  function say(kind, what, { weight = 'full', key = null, variant = null, duel = null } = {}) {
    const m = mode();
    if (m === 'absent' || !MOMENTS[kind]) return null;
    if (!allowed(kind, key)) { save(); return null; }
    save();
    cur = { mode: m, weight, variant, duel };
    if (weight === 'react') {
      const id = ++st.seq;
      st.pending = false;
      st.line = { kind, text: fallbackOf(kind), from: 'react', id, mode: m, weight };
      onLine(st.line);
      return id;
    }
    return speak(kind, momentFacts(kind, what, lang(), { weight, max: max(), mode: m }));
  }
  return {
    st,
    get mem() { return dayMem(); },
    say,
    /* A once-moment counted as said without a word (its facts went with another moment: a loss's word named the gear). */
    mark(kind, key = null) { allowed(kind, key); save(); },
    /* A fight settled. f: { outcome, story, strong, close, newBeast, repeat,
       what, saidInFight }. Every win and every loss gets her — weighed. */
    fight(f) {
      const d = dayMem(), t = now();
      if (f.repeat) d.fights = (d.fights ?? 0) + 1;
      if (f.outcome === 'won') {
        mem.streak = (mem.streak ?? 0) + 1;
        const firstToday = !d.wins;
        d.wins = (d.wins ?? 0) + 1;
        const w = weighWin({ story: f.story || !f.repeat, strong: f.strong, close: f.close, firstToday, newBeast: f.newBeast, streak: mem.streak }, { lastShort: mem.lastShort ?? -Infinity, now: t });
        if (w.weight === 'short') mem.lastShort = t;
        save();
        // Said in the fight already (fightsay's closing word): not a second time.
        const id = f.saidInFight ? null : say('won', f.what, { weight: f.duel ? 'full' : w.weight, duel: f.duel });
        if (f.repeat && d.fights === GRIND_AT) say('grind', '');
        return { ...w, id };
      }
      if (f.outcome === 'lost') {
        mem.streak = 0;
        const again = t - (mem.lastLoss ?? -Infinity) < MOMENTS.lost.repeatMs;
        mem.lastLoss = t;
        save();
        return { weight: again ? 'short' : 'full', id: f.saidInFight ? null : say('lost', f.what, { weight: again ? 'short' : 'full', variant: f.way ?? null, duel: f.duel }) };
      }
      return null;
    },
  };
}

/* One way forward as a fact for her (rules/strengthen.mjs): what, where, the price — and, `full`, the odds it changes
   against the fight he lost and what the thing is and does (wayline.js), so she can say why. The odds come right after
   the name: the cap (momentFacts) cuts from the end, and English leaves little room. */
function wayFact(o, zh, full = false) {
  if (!o) return '';
  const place = String(o.place_name ?? '').split(' · ').at(-1);
  const at = o.place_name ? (zh ? `去${place}（${o.steps}步）` : `at ${place} (${o.steps} roads)`) : '';
  const head = {
    wear: zh ? `戴上储物袋里的${o.name}` : `put on the ${o.name} in the pouch`,
    buy: zh ? `买一张牌「${o.name}」` : `buy card ${o.name}`,
    pills: zh ? `买${o.n}颗${o.name}带进丹囊` : `buy ${o.n} ${o.name} for the pill pouch`,
    another: zh ? '再打一场，这里会换一只' : 'fight again — the place deals another beast',
    seclude: zh ? `闭关，至多${o.hours}个时辰得${o.progress}修为` : `seclusion: up to ${o.progress} cultivation in ${o.hours} hours`,
    gongke: zh ? `做今日功课，得${o.progress}修为` : `today's practice, ${o.progress} cultivation`,
  }[o.kind];
  if (!head) return '';
  const cost = o.kind === 'wear' ? (zh ? '不花钱' : 'free') : o.price != null ? (zh ? `${o.price}灵石` : `${o.price} stones`) : '';
  if (!['wear', 'buy', 'pills'].includes(o.kind)) return head;
  if (!full) return zh ? `${at}${head}（${cost}）` : `${[head, at].filter(Boolean).join(' ')}${cost ? `, ${cost}` : ''}`;
  const od = o.odds?.after > o.odds?.before ? o.odds : null;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const odds = od ? (zh ? `，对${o.for?.name ?? ''}的胜算约${pct(od.before)}→${pct(od.after)}` : ` (vs ${o.for?.name ?? ''} ${pct(od.before)}→${pct(od.after)})`) : '';
  const does = wayDoes(o, zh ? 'zh' : 'en');
  return zh ? `${head}${odds}${does ? `（${does}）` : ''}，${[at, cost].filter(Boolean).join('，')}`
    : `${head}${odds}${does ? `: ${does}` : ''}; ${[at, cost].filter(Boolean).join(', ')}`;
}

/* The ways forward after a loss (rules/strengthen.mjs), as facts for her: the best (with what it does and the odds), and
   one more. The best leads, so the cap (momentFacts) takes the second first. */
export function wayFacts(way, zh) {
  const [a, b] = way ?? [];
  if (!a) return '';
  return zh ? `最好的一步：${wayFact(a, zh, true)}${b ? `；也可以：${wayFact(b, zh)}` : ''}。` : `Best next step: ${wayFact(a, zh, true)}${b ? `; or: ${wayFact(b, zh)}` : ''}.`;
}

/* His ? on the 主页's way (cards.js homeWay): the step, what it does, the fight it is for and the odds — the facts she
   says why from (moment why_strong). */
export function whyFacts(o, zh) {
  if (!o) return '';
  const lost = o.for?.name ? (zh ? `他输给过${o.for.name}。` : `He lost to ${o.for.name}. `) : '';
  return zh ? `${lost}上面这一步：${wayFact(o, zh, true)}。` : `${lost}The step above: ${wayFact(o, zh, true)}.`;
}

/* A story fight weighed with a thing he owns and does not wear (Look's door `gear_hint`, rules/gearhint.mjs), as facts for
   her: the fight, the thing and where it is, what he wears in its place, what the beast lets through. The page and the
   phone (tools/phone/entry.mjs `her`) both say it from here. Null when no door holds one. */
export function gearHintOf(look) {
  for (const e of look?.scene?.exits ?? []) if (e.duel?.gear_hint) return { game: e.game?.id ?? e.duel.id, beast: e.duel.creature?.name ?? '', hint: e.duel.gear_hint };
  return null;
}
/* The key that keeps her gear word to once a fight a day, and once more after each loss (`lost` counts them). */
export const gearKey = (g, day) => `${g.game}|${day}|${g.lost ?? 0}`;
/* The facts of one hint: the fight's beast, the thing and where it is, what he wears in its place, what the beast lets through. */
export function gearWhat(h, beast, zh) {
  const who = h.lead ?? '';
  const where = h.on === 'bag' ? (zh ? '在储物袋里' : 'in the pouch') : (zh ? `在${h.on_name ?? h.on}身上` : `on ${h.on_name ?? h.on}`);
  const now = h.now ? (zh ? `他戴的是${h.now.name}。` : ` He wears the ${h.now.name}.`) : '';
  const lets = h.resists?.lets?.length ? (zh ? `${beast}${h.resists.name}，只有${h.resists.lets.join('、')}打得进去。` : ` ${beast}: only ${h.resists.lets.join(', ')} goes in.`) : '';
  const strike = h.strike ? (zh ? `戴着它牌里才有「${h.strike}」。` : ` Worn, it adds the ${h.strike} strike.`) : '';
  const lost = h.lost ? (zh ? `已输${h.lost}回。` : ` Lost ${h.lost}x.`) : '';
  // Cut from the end under the cap (momentFacts): the thing and where it is lead, English being the tighter.
  return zh ? `${beast}这一仗按${who}戴着${h.name}调的，${h.name}却${where}。${now}${lets}${strike}${lost}`
    : `The ${h.name} is ${where}, not on ${who}; the ${beast} fight was weighed with it worn.${now}${lets}${strike}${lost}`;
}
export function gearFacts(look, zh) {
  const g = gearHintOf(look);
  if (!g) return null;
  return { game: g.game, item: g.hint.item, on: g.hint.on, lost: g.hint.lost ?? 0, what: gearWhat(g.hint, g.beast, zh) };
}
