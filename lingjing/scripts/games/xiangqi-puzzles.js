// The 象棋残局 endgames, by depth (mate in N): red to move, black's general in its palace. Pieces as
// <piece><file a-i><rank 0-9>, rank 0 = black's back rank; red upper-case, black lower-case.
//
// Where they come from. The first nine are the game's own (named patterns: 双车错, 马后炮, 白脸将 …). The rest are from the
// classics: 《适情雅趣》 (Ming, 1570; public domain). `sq<no>` is that book's game no. <no> as it stands; with a `-<n>` after
// it, the same game further along its FORCED line — the position after red's mating move and black's best defence, as the
// game's own search finds them (not the book's printed solution) — a mate in n. `src: [no, from]`: the game and the mate
// length of the book's own position. Every one was proved by the game's own exhaustive search before it came in: red mates in
// exactly n and no sooner (tools/canju-pool.mjs, tests/game-xiangqi-pool.test.mjs); the games were found and cut with
// tools/canju-derive.mjs. Names are the book's titles; a pattern name is given only to a position that shows the pattern.
//
// `mate`: the puzzle's mate pattern (杀法), one of MATES — read off the mate its forced line ends in (red's checking keys first,
// black's best defence: the game's own search), the first nine by the pattern they are named for. The 残局 series teaches them
// in MATES' order, a level each (games.json `series.xiangqi`, its `elements`). A puzzle's piece count is piecesOf.
export const MATES = {
  baimian: { zh: '白脸将', en: 'Facing generals' }, // the red general's open file bars a square
  shuangche: { zh: '双车错', en: 'Twin chariots' }, // one chariot checks, the other holds the next line
  mahoupao: { zh: '马后炮', en: 'Cannon behind horse' }, // a cannon mates and a horse holds the squares beside — over its own horse, as a rule
  chuanxin: { zh: '大胆穿心', en: 'Through the heart' }, // a chariot breaks into the heart of the palace
  bing: { zh: '小兵逼宫', en: 'The soldier at the palace' }, // a soldier gives the mate, or takes the last square
  shuangma: { zh: '双马饮泉', en: 'Two horses at the spring' }, // two horses: one checks, the other holds
  chema: { zh: '车马冷着', en: 'Rook and horse' }, // a chariot or a horse checks, the other holds (the fishing and the eight-corner horse among them)
  mengong: { zh: '闷宫', en: 'Smothered palace' }, // a cannon checks; the general's own pieces fill his way out
  zhongpao: { zh: '重炮', en: 'Double cannon' }, // a cannon checks over a cannon
  wocao: { zh: '卧槽马', en: 'Horse in the trough' }, // a horse checks from two files and one rank away
  qiche: { zh: '弃车引将', en: 'Rook sacrifice' }, // a chariot given to draw the general out
  chendi: { zh: '沉底炮', en: 'Cannon on the back rank' }, // a cannon checks along the general's back rank, a chariot holds the next
  guajiao: { zh: '挂角马', en: 'Horse at the corner' }, // a horse checks from one file and two ranks away
  tiemen: { zh: '铁门栓', en: 'Iron bolt' }, // a cannon holds the middle file; a chariot comes down the side
  shouhe: { zh: '守和', en: 'Holding the draw' }, // no mate: red holds a long game to its draw (HOLDS below, 筑基大成's finale)
};
/* The holds (守和, Hanli 2026-12-13 「上面的都按你建议做」: 筑基大成's finale is 「七星聚会」): red to move does not mate — he keeps the
   draw through a whole long game while black, the old book's defence, threatens mate at every turn (games/xiangqi.js holdReply).
   `book` is the old book's line to its draw, red's move and black's in turn, in the books' own notation (red's files counted from
   red's right in Chinese numerals, black's from black's right in figures); `hold` is red's moves in it, the moves he must last.
   `depth` is the mate it is graded as (tools/series-grade.mjs mate_board): one deeper than any the pool holds. What the game's own
   search has proved of it, and to what depth, is scripts/games/xiangqi-hold.js (tools/canju-pool.mjs hold-write); the rest is the
   old book's word, not proved. The position is 《百局象棋谱》's first game (Qing; the same board, its edge soldier a rank further
   on, in 《心武残编》 and 《蕉窗逸品》); the line is the one the game is commonly played to its draw by. */
export const HOLDS = [
  {
    id: 'qixing', name: { zh: '七星聚会', en: 'Seven stars gather' }, mate: 'shouhe', hold: 43, depth: 6,
    pos: 're0 kf0 Pd1 be2 Pf2 Pi5 pb7 pe7 Ch7 pd8 pf8 Ke9 Rg9 Rh9',
    book: '炮二平四 卒5平6 兵四进一 将6进1 车三进八 将6退1 车二进一 前卒平5 车二平五 卒4平5 帅五进一 卒6进1 帅五进一 车5平3 '
      + '兵六平七 车3平1 车三退一 将6进1 车三进一 将6退1 车三退二 车1进7 车三平四 将6平5 车四退五 卒2平3 车四平六 卒3进1 '
      + '车六进一 车1退2 车六进五 车1平5 帅五平六 车5进4 车六进二 将5进1 车六平二 车5平1 帅六平五 卒3平4 车二平六 车1平9 '
      + '车六平四 车9退2 车四退七 车9退2 车四进七 车9平5 帅五平六 车5平4 帅六平五 车4进1 车四平二 车4平3 车二平六 卒4平3 '
      + '车六平二 卒3平4 车二平六 将5平6 车六退三 车3平6 帅五平六 卒4平3 帅六平五 卒3平4 帅五平六 卒4平5 车六平五 卒5平6 '
      + '车五平二 车6平4 帅六平五 车4平3 帅五平六 象5进7 兵七平六 将6进1 车二平三 象7退9 车三进一 将6退1 车三平一 车3平7 '
      + '车一退二',
  },
];
/* Any board of the game by its id: a puzzle (mate in n) or a hold. */
export const boardById = (id) => Object.values(PUZZLES).flat().find((p) => p.id === id) ?? HOLDS.find((h) => h.id === id) ?? null;
/* The pieces on a puzzle's board, both sides and both generals. */
export const piecesOf = (pz) => pz.pos.trim().split(/\s+/).length;
export const PUZZLES = {
  1: [
    { id: 'shuangche', name: { zh: '双车错', en: 'Twin chariots' }, n: 1, mate: 'shuangche', pos: 'Kd9 Ra1 Ri5 ke0 pc3' },
    { id: 'mahoupao', name: { zh: '马后炮', en: 'Cannon behind horse' }, n: 1, mate: 'mahoupao', pos: 'Kd9 Ne2 Ca5 ke0 ci2 pc3' },
    { id: 'baimian', name: { zh: '白脸将', en: 'Facing generals' }, n: 1, mate: 'baimian', pos: 'Ke9 Ra5 kd0 af2 pg6' },
    { id: 'sq158-1', name: { zh: '暴虎凭河（残）', en: 'Shiqing Yaqu no. 158, late' }, n: 1, mate: 'shuangma', src: [158, 5], pos: 'Ca0 bc0 af0 bg0 ae1 kd2 Na3 Nc3 Ad7 rg7 Kd8 ch8 Ad9 ng9 ci9' },
    { id: 'sq237-1', name: { zh: '怀春育孕（残）', en: 'Shiqing Yaqu no. 237, late' }, n: 1, mate: 'shuangche', src: [237, 4], pos: 'bc0 kd0 af0 Rg0 Ch0 Re1 rc2 be2 af2 ri2 Pe4 pe8 Kf9' },
    { id: 'sq250-1', name: { zh: '雁阵排空（残）', en: 'Shiqing Yaqu no. 250, late' }, n: 1, mate: 'zhongpao', src: [250, 5], pos: 'cd0 be2 kf2 Ce3 bc4 Cf4 ng7 rh8 Ke9 ci9' },
    { id: 'sq266-1', name: { zh: '入穴取虎（残）', en: 'Shiqing Yaqu no. 266, late' }, n: 1, mate: 'mahoupao', src: [266, 4], pos: 'kd0 af0 ae1 Cd3 Nf3 ng7 rf8 Ke9' },
    { id: 'sq271-1', name: { zh: '吐胆倾心（残）', en: 'Shiqing Yaqu no. 271, late' }, n: 1, mate: 'mengong', src: [271, 4], pos: 'Rg0 ca1 ae1 kf1 re2 af2 Ce7 re8 Kf9' },
    { id: 'sq276-1', name: { zh: '路车乘马（残）', en: 'Shiqing Yaqu no. 276, late' }, n: 1, mate: 'zhongpao', src: [276, 4], pos: 'cb0 Rg1 ke2 Cf2 re3 rh5 Cg7 pe8 Kf9' },
    { id: 'sq012-1', name: { zh: '颠猿饮涧（残）', en: 'Shiqing Yaqu no. 12, late' }, n: 1, mate: 'chema', src: [12, 5], pos: 'Cb0 rc0 Nd0 af0 ra1 ke1 be2 cf2 bi2 Re5 Ce7 Kd9' },
    { id: 'sq013-1', name: { zh: '目视横流（残）', en: 'Shiqing Yaqu no. 13, late' }, n: 1, mate: 'wocao', src: [13, 3], pos: 'kd0 Pe1 Pg1 ba2 Nd2 be2 rh3 nd7 pe8 ri8 Rc9 Kf9' },
    { id: 'sq017-1', name: { zh: '退闲式步（残）', en: 'Shiqing Yaqu no. 17, late' }, n: 1, mate: 'mengong', src: [17, 5], pos: 'Ca0 nb0 rc0 ad0 ke0 ae1 rh1 ce2 pa3 bg4 pd8 pf8 ca9 Rb9 Ad9 Ke9' },
    { id: 'sq039-1', name: { zh: '博望烧屯（残）', en: 'Shiqing Yaqu no. 39, late' }, n: 1, mate: 'mengong', src: [39, 4], pos: 'bc0 ad0 ke0 Cg0 nh0 ae1 Ng2 cf6 Be7 Cf7 pd8 rf8 nh8 Ke9 ch9' },
  ],
  2: [
    { id: 'chuanxin', name: { zh: '大胆穿心', en: 'Through the heart' }, n: 2, mate: 'chuanxin', pos: 'Kd9 Re5 Ri6 ke0 ad0 af0 ce2' },
    { id: 'mabing', name: { zh: '马兵助攻', en: 'Horse and pawn' }, n: 2, mate: 'bing', pos: 'Kd7 Rc9 Nd4 Ph2 kd1 ae1' },
    { id: 'lianjiang', name: { zh: '露帅助车', en: 'The general helps' }, n: 2, mate: 'baimian', pos: 'Kd9 Ri5 Ph4 kf0 ba2' },
    { id: 'sq082-2', name: { zh: '祸不单行（残）', en: 'Shiqing Yaqu no. 82, late' }, n: 2, mate: 'bing', src: [82, 4], pos: 'Rf0 kd1 ae1 Pc2 Nd2 ni2 pc8 pf8 ri8 Ca9 Ke9' },
    { id: 'sq094-2', name: { zh: '负笈追师（残）', en: 'Shiqing Yaqu no. 94, late' }, n: 2, mate: 'shuangma', src: [94, 5], pos: 'bc0 ad0 kf0 Rb1 Nd2 af2 nh2 ni2 Ch3 Ni3 pf7 rc8 cd8 ri8 Kf9' },
    { id: 'sq111-2', name: { zh: '兴戎出好（残）', en: 'Shiqing Yaqu no. 111, late' }, n: 2, mate: 'mengong', src: [111, 5], pos: 'bc0 kd0 af0 ae1 cb2 be2 ci2 Na3 Bg5 Ce6 rg6 Ca7 Ae8 pf8 nh8 Ad9 Ke9' },
    { id: 'sq112-2', name: { zh: '飞鲸吞钓（残）', en: 'Shiqing Yaqu no. 112, late' }, n: 2, mate: 'wocao', src: [112, 4], pos: 'bc0 ad0 ke0 Ca1 ae1 Rf1 be2 Nf2 pg4 Cb5 ce5 Be7 rb8 Ae8 cg8 Rd9 Ke9 Af9 rg9' },
    { id: 'sq133-2', name: { zh: '六国争雄（残）', en: 'Shiqing Yaqu no. 133, late' }, n: 2, mate: 'mahoupao', src: [133, 5], pos: 'bc0 ad0 ke0 bg0 Nh1 Nc2 ng2 Cc3 pe3 Ch3 pe7 rb8 rh8 Ke9' },
    { id: 'sq160-2', name: { zh: '倚闾望子（残）', en: 'Shiqing Yaqu no. 160, late' }, n: 2, mate: 'chema', src: [160, 5], pos: 'kd0 af0 bg0 nh0 ae1 nf1 Nf2 rc8 pf8 ri8 Rb9 Ke9' },
    { id: 'sq161-2', name: { zh: '远害全身（残）', en: 'Shiqing Yaqu no. 161, late' }, n: 2, mate: 'bing', src: [161, 4], pos: 'ae1 kd2 be2 Nf2 Ci2 Cd3 Pe3 bc4 pe7 rc8 ca9 rb9 Ad9 Ke9' },
    { id: 'sq162-2', name: { zh: '朱云折槛（残）', en: 'Shiqing Yaqu no. 162, late' }, n: 2, mate: 'mahoupao', src: [162, 5], pos: 'bc0 Pg0 ae1 kf1 Ph2 Pc3 Ne4 Ce7 pf7 Ci7 ra8 pe8 Kf9' },
    { id: 'sq169-2', name: { zh: '阴陵失道（残）', en: 'Shiqing Yaqu no. 169, late' }, n: 2, mate: 'mengong', src: [169, 4], pos: 'bc0 Re0 Nf0 ch0 nd1 ae1 kd2 af2 pe3 bc4 Pd4 Cg5 rd8 rf8 Ke9' },
    { id: 'sq173-2', name: { zh: '水枯见鱼（残）', en: 'Shiqing Yaqu no. 173, late' }, n: 2, mate: 'chema', src: [173, 5], pos: 'Re0 kf1 Ne2 pe3 Pe6 Ce7 ca8 nc8 rd8 Ae8 Ke9 Af9' },
    { id: 'sq198-2', name: { zh: '惊鸟藏枝（残）', en: 'Shiqing Yaqu no. 198, late' }, n: 2, mate: 'mengong', src: [198, 5], pos: 'kd0 Cf0 ne1 Ce2 ci2 Na3 rd3 pe7 rg8 Ke9' },
    { id: 'sq235-2', name: { zh: '居中反祸（残）', en: 'Shiqing Yaqu no. 235, late' }, n: 2, mate: 'shuangche', src: [235, 4], pos: 'bc0 ke0 rg0 Pa1 ae1 Rf1 na2 Rd2 be2 nd7 pe8 Cb9 Kf9' },
  ],
  3: [
    { id: 'chema', name: { zh: '车马冷着', en: 'Rook and horse' }, n: 3, mate: 'chema', pos: 'Kf8 Rb2 Nh0 kd0 af0' },
    { id: 'shuangma', name: { zh: '双马饮泉', en: 'Two horses at the spring' }, n: 3, mate: 'shuangma', pos: 'Kd9 Nh5 Nd5 kd0' },
    { id: 'qiche', name: { zh: '弃车引将', en: 'Rook sacrifice' }, n: 3, mate: 'qiche', pos: 'Kf7 Rh7 Nd6 Cb9 ke0 rh0' },
    { id: 'sq013', name: { zh: '目视横流', en: 'Shiqing Yaqu no. 13' }, n: 3, mate: 'wocao', src: [13, 3], pos: 'ke0 Pd1 Pg1 ba2 Nd2 Rg2 rh3 bc4 nd7 pe8 ri8 Rc9 Kf9' },
    { id: 'sq066', name: { zh: '见危致命', en: 'Shiqing Yaqu no. 66' }, n: 3, mate: 'shuangma', src: [66, 3], pos: 'rb0 bc0 ad0 ke0 ri0 Nb1 Rd1 ae1 ca2 Rb2 be2 Ng2 pf8 Ke9' },
    { id: 'sq191', name: { zh: '劳问将士', en: 'Shiqing Yaqu no. 191' }, n: 3, mate: 'chema', src: [191, 3], pos: 'kd0 af0 Nb1 Rc1 nf1 ad2 rb3 Cg3 Ch3 bc4 cb8 pd8 rh8 Ke9' },
    { id: 'sq192', name: { zh: '两地关心', en: 'Shiqing Yaqu no. 192' }, n: 3, mate: 'mengong', src: [192, 3], pos: 'bc0 ad0 ke0 Ci0 ae1 Pf1 Ni1 be2 Cf3 pd7 pe8 rh8 Kd9' },
    { id: 'sq254', name: { zh: '毙马仆途', en: 'Shiqing Yaqu no. 254' }, n: 3, mate: 'mengong', src: [254, 3], pos: 'ad0 nh0 Ci0 Rb1 cg1 Cc2 ke2 rh2 ra5 Nh5 pe8 Kd9' },
    { id: 'sq012-3', name: { zh: '颠猿饮涧（残）', en: 'Shiqing Yaqu no. 12, late' }, n: 3, mate: 'chema', src: [12, 5], pos: 'Cb0 rc0 Nd0 af0 bg0 ra1 ke1 ce2 bi2 Rf5 Ch7 Kd9' },
    { id: 'sq017-3', name: { zh: '退闲式步（残）', en: 'Shiqing Yaqu no. 17, late' }, n: 3, mate: 'mengong', src: [17, 5], pos: 'Ca0 Rb0 ad0 ke0 ae1 rh1 na2 ce2 pa3 bg4 Cc7 pd8 pf8 ca9 rc9 Ad9 Ke9' },
    { id: 'sq043-3', name: { zh: '精忠报国（残）', en: 'Shiqing Yaqu no. 43, late' }, n: 3, mate: 'mengong', src: [43, 5], pos: 'Ca0 Pd0 cg0 Nh0 Ra1 ae1 kf1 ce2 af2 re3 Nf3 bg4 Ce7 pe8 ri8 Kf9' },
    { id: 'sq053-3', name: { zh: '开窗邀月（残）', en: 'Shiqing Yaqu no. 53, late' }, n: 3, mate: 'zhongpao', src: [53, 4], pos: 'nb0 bc0 kd0 af0 Ra1 ad2 be2 Cg5 Ce7 pd8 Ae8 rf8 ng8 ci8 Ke9' },
    { id: 'sq061-3', name: { zh: '群虎争餐（残）', en: 'Shiqing Yaqu no. 61, late' }, n: 3, mate: 'chendi', src: [61, 5], pos: 'bc0 af0 kd1 ra2 Cb2 cc2 be2 Ce7 Rh7 rd8 pf8 Ke9' },
    { id: 'sq068-3', name: { zh: '鸿门碎斗（残）', en: 'Shiqing Yaqu no. 68, late' }, n: 3, mate: 'mahoupao', src: [68, 4], pos: 'Cc0 kd0 af0 Rc1 Nf3 ra4 ra5 Cd7 pe8 ng8 Kd9' },
    { id: 'sq092-3', name: { zh: '五丁凿路（残）', en: 'Shiqing Yaqu no. 92, late' }, n: 3, mate: 'zhongpao', src: [92, 4], pos: 'bc0 ke0 Ca1 ae1 Na2 be2 Ri2 Cb3 nh3 Bc5 nd5 Ba7 ca8 rc8 pd8 pf8 Ke9 cf9' },
  ],
  4: [
    { id: 'sq103', name: { zh: '双鹭窥鱼', en: 'Shiqing Yaqu no. 103' }, n: 4, mate: 'shuangma', src: [103, 4], pos: 'ad0 ke0 Ni0 ae1 Pf1 Ri2 rb3 rc3 Ni3 pf8 Ke9' },
    { id: 'sq274', name: { zh: '辎重塞途', en: 'Shiqing Yaqu no. 274' }, n: 4, mate: 'bing', src: [274, 4], pos: 'kd0 af0 na1 Pb1 Rc1 ae1 Nc2 rd2 rf8 cc9 Ke9' },
    { id: 'sq273', name: { zh: '舍命如归', en: 'Shiqing Yaqu no. 273' }, n: 4, mate: 'mahoupao', src: [273, 4], pos: 'ra1 kd1 Rb2 ad2 be2 Nd3 bc4 Cb5 nd7 pf7 Kf9' },
    { id: 'sq126', name: { zh: '叶落归秋', en: 'Shiqing Yaqu no. 126' }, n: 4, mate: 'guajiao', src: [126, 4], pos: 'bc0 ad0 ng0 ae1 kf1 be2 Re3 Ne4 Cf7 rd8 Ae8 pf8 ca9 rc9 Ad9 Ke9' },
    { id: 'sq334', name: { zh: '策马入城', en: 'Shiqing Yaqu no. 334' }, n: 4, mate: 'mengong', src: [334, 4], pos: 'bc0 ad0 ke0 Cg0 cd1 ae1 Pf1 be2 Nd3 Cf3 ng3 ni7 pe8 Kf9' },
    { id: 'sq261', name: { zh: '金创满身', en: 'Shiqing Yaqu no. 261' }, n: 4, mate: 'mahoupao', src: [261, 4], pos: 'Ra2 ad2 ke2 Pg2 rc3 Nd3 Cb6 re7 nf7 Kd8' },
    { id: 'sq084', name: { zh: '双蜓点水', en: 'Shiqing Yaqu no. 84' }, n: 4, mate: 'shuangma', src: [84, 4], pos: 'Cb0 kf0 Nb1 Pe1 nb2 Nc2 be2 pe7 pd8 pf8 Ke9' },
    { id: 'sq362', name: { zh: '视死如归', en: 'Shiqing Yaqu no. 362' }, n: 4, mate: 'wocao', src: [362, 4], pos: 'ra0 kd0 Pc2 bg4 Nh4 Re5 nc7 pd7 pf7 ng7 Ke8' },
    { id: 'sq039', name: { zh: '博望烧屯', en: 'Shiqing Yaqu no. 39' }, n: 4, mate: 'mengong', src: [39, 4], pos: 'bc0 ad0 ke0 bg0 ae1 Rf1 Ci1 Ng2 ni2 cf6 Be7 Cf7 pd8 rf8 nh8 Ke9 ch9' },
    { id: 'sq108', name: { zh: '争舟走渡', en: 'Shiqing Yaqu no. 108' }, n: 4, mate: 'chendi', src: [108, 4], pos: 'bc0 ad0 ke0 ae1 Pf1 Pg1 be2 Nd3 rc4 Ce4 Ca7 Rd7 ng7 rh7 Ae8 pf8 Ad9 Ke9 ci9' },
    { id: 'sq170', name: { zh: '面缚自首', en: 'Shiqing Yaqu no. 170' }, n: 4, mate: 'mengong', src: [170, 4], pos: 'bg0 Pd1 Re1 Pg1 ci1 Pd2 kf2 ch3 bc4 pg4 Nc5 Cc7 pd8 rf8 Ke9' },
    { id: 'sq145', name: { zh: '开门待战', en: 'Shiqing Yaqu no. 145' }, n: 4, mate: 'tiemen', src: [145, 4], pos: 'Ca0 nb0 Cc0 ke0 Ph2 pe3 pa4 pg4 Bg5 ri5 Rb6 Pg6 rh6 Be7 Af7 Ng7 pg8 Kf9' },
  ],
  5: [
    { id: 'sq229', name: { zh: '游鱼吞钩', en: 'Shiqing Yaqu no. 229' }, n: 5, mate: 'mengong', src: [229, 5], pos: 'ke0 bg0 ae1 Pf1 Ng1 af2 Na4 Cg5 ce6 nc8 rd8 pf8 Ke9' },
    { id: 'sq224', name: { zh: '随形助胜', en: 'Shiqing Yaqu no. 224' }, n: 5, mate: 'wocao', src: [224, 5], pos: 'ad0 kf0 Nb1 cc1 ae1 Rg1 rf2 Ng2 pd8 Ke9 Rg9 rh9 ci9' },
    { id: 'sq265', name: { zh: '巅峰得路', en: 'Shiqing Yaqu no. 265' }, n: 5, mate: 'bing', src: [265, 5], pos: 'bc0 ke0 Pc1 Rd2 ne2 Pg2 re4 Rd7 re8 Kd9' },
    { id: 'sq231', name: { zh: '胡骑迫背', en: 'Shiqing Yaqu no. 231' }, n: 5, mate: 'wocao', src: [231, 5], pos: 'bc0 ad0 ke0 bg0 ae1 Rf1 Nd3 Re3 ng7 ra8 rd8 pf8 Ke9' },
    { id: 'sq075', name: { zh: '豪帅心服', en: 'Shiqing Yaqu no. 75' }, n: 5, mate: 'mengong', src: [75, 5], pos: 're0 cf0 ae1 kf1 Rc7 pd8 Ae8 ca9 rb9 Ad9 Ke9 Cf9' },
    { id: 'sq129', name: { zh: '凿壁偷光', en: 'Shiqing Yaqu no. 129' }, n: 5, mate: 'guajiao', src: [129, 5], pos: 'bc0 kd0 af0 Rb1 Re1 Nf1 ca2 be2 af2 nc3 Cb5 rd8 pf8 ri8 Cb9 cc9 Ke9' },
    { id: 'sq241', name: { zh: '凭马渡江', en: 'Shiqing Yaqu no. 241' }, n: 5, mate: 'zhongpao', src: [241, 5], pos: 'bc0 af0 Ca1 ae1 kd2 be2 Rf5 Ng5 Cb7 ra8 rd8 pf8 Ke9' },
    { id: 'sq260', name: { zh: '直造竹所', en: 'Shiqing Yaqu no. 260' }, n: 5, mate: 'tiemen', src: [260, 5], pos: 'kd0 Re1 be2 Ri2 rc3 pe3 Ch5 pf8 rg8 Ke9' },
    { id: 'sq196', name: { zh: '雪拥蓝关', en: 'Shiqing Yaqu no. 196' }, n: 5, mate: 'bing', src: [196, 5], pos: 'bc0 ad0 kf0 bg0 Pb1 ae1 Rg1 cd2 ne2 rf2 Ng2 Ca3 pe8 Kd9' },
    { id: 'sq178', name: { zh: '黾勉同心', en: 'Shiqing Yaqu no. 178' }, n: 5, mate: 'bing', src: [178, 5], pos: 'ke0 af0 Rd1 ae1 Pf1 nh1 Rg2 Pe4 Cg5 rc8 rd8 pe8 ca9 Kf9' },
    { id: 'sq186', name: { zh: '宿鸟惊弹', en: 'Shiqing Yaqu no. 186' }, n: 5, mate: 'chendi', src: [186, 5], pos: 'bc0 Cb1 ke1 na2 be2 Rf2 Ng3 Rb7 pd8 rg8 rh8 Cb9 Ke9 ci9' },
    { id: 'sq281', name: { zh: '诳楚救主', en: 'Shiqing Yaqu no. 281' }, n: 5, mate: 'mahoupao', src: [281, 5], pos: 'ad0 ke0 ae1 Rf1 na2 Ne2 Pe3 bc4 Ci5 ce6 Na7 Be7 ng7 rb8 Ae8 Rd9 Ke9 Af9 rg9' },
  ],
};
