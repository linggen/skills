# Lingjing — the small games

Each small game's kit, as it plays now. The systems — the story's boards, the 小游戏抽屉, pay, 体力, series and levels — live
in design.md; which board stands in which scene is data (`tasks/*.json`), listed 回 by 回 on the 图谱 (design.md § The
游戏厅's layout: the 图谱). Sound and the shell are game-kit.md's.

**Standing rules (Hanli):**
- **Types players know, never home-made** (10-26: 「还是用现有的类型吧」; 10-27: 「你不要自己发明这种游戏了, 画面不精致, 可玩性不高」).
  A board is a level of a proven kit; where none fits the book's action, the passage is told, or a short 大场面 plays where
  the moment is strongly visual (10-19: 「我和 agent 照规矩直接处理, 可以, 按你说的做」). No quizzes, no big-button taps. A
  replaced or cut row is marked (`replaced`, `cut`) and folds into the 图谱's 旧版; ids, grants and the marks later lines
  read are kept; a save holding a cut task lets it go.
- **四条** (10-27: 「确保都能跳过去, 不会卡住游戏进程. 都有音效并可关闭, 都美化过并统一风格, 都用了小游戏的外壳.」): every board can
  be left (design.md § Skip), sounds and mutes, is painted in the one style, and runs in the shell. Locks:
  tests/board-leave.test.mjs, tests/board-way-out.test.mjs, tests/game-sound.test.mjs, tests/no-win-walk.test.mjs.
- **Card law** (10-16): 小满 gets a card only for his own art the book says he knows, or a thing the book names that he can
  use (符, a weapon, 牛脂甘露); never another person's art (阿禾's are hers, played by her in the party); a tamed 灵宠 is a card.

## 读太长 · 全文后的小游戏 — the reading cap

The box plays the book's full text, so along a chapter's main line no more than 2,200 zh characters of passage stand
between two play beats (design.md § 小游戏 in the story, Rhythm; rhythm.mjs, a warning list in content.mjs). Where a stretch
ran over, a board was added at the book's own action, or the passage split around one (`story_after`); each 回's boards
are in its tasks file.

## 割绳子 — the rope kit (割绳子 slots)

Hanli 10-16: 「不好玩的砍掉, 用割绳子代替」 — a 割绳子 level (rope.js) where the book drops or steers a thing. Now one: 喂饼
(`bread-share`, 00-cave; rope.js's vines, stones and one gust). The six old levels — 拽爹上崖, 认路, 忍字, 算账, 牛骨头, 萝卜 — and
the elements only they used (灵气泡, 荆棘, 会再长的藤, 弹竹, 双印, 乌鸦, 坠), with ropekit.js, rope-gen.js and ropebeats.js, were
deleted 2026-12-12 (Hanli: 「割绳子旧关删了吧」); git history has them. Their task ids `fall-storm` and `yinyue-way` stay, `cut`.

## 守家 in the story — every story board a build board

Hanli 10-28: 「守火那个不太好玩」 · 「雪夜柴垛也不好玩」 · 「大厅里的守炉好玩」, then 「守火和雪夜守柴, 可否用主力的塔防取代?」 ·
「守炉比较好玩」.

Every story 守家 board is a build board (the 游戏厅's: where to build on a road, which piece, upgrade or save, call a
wave early, against a mix of beasts) on its own map.

- **Before 入门 there are no talismans**: a level's `skin` (core.js `skinOf`, shoulu.js `towerName`) names and paints the
  talisman as the passage's own thing — the numbers stay the talisman's. Each of the three pre-入门 boards has its own
  pair, so no two read alike; none brings a 大妖 or an elite, so the 结印 dock never opens before 入门. `spotMark` puts the
  board's own glyph on a free spot (石 · 雪 · 歇), the words its own 灵石 (干柴 · 力气 · 干粮). Art: local FLUX, every seed
  looked at (worlds/jiuding/art/CREDITS.md).
- **Maps**: every story build level has its own road and spots — none another level's, each road on average more than
  35 px from every other (tests/game-shoulu.test.mjs). 守火 climbs from the 谷 floor at the bottom left, back and forth, to
  the cave mouth at the top; 雪夜柴垛 runs up and down the yard in columns to the 柴垛; 泗水路 an S along the road; 巡夜 in
  from the west cliff's foot; 看炉 down the east ridge to the 丹炉, the 鬿雀 from the west.
- Task ids, deals and pay as they were; the book's text untouched.
- **The book's order** (2026-12-14, phase 4; Hanli: 「一共58, 前面的对应剧情前面的章节…后面关卡没有更难, 还一直在打野猪」): every
  守家 level is one fixed story board, listed in games.json in the book's order, 古一 to 古九 then the 今 line; no level is dealt by
  his realm any more and the 游戏厅's ladder is the same list. Each 回 is harder than the last (mean load and hardest board), sends
  only beasts the book has shown by then (古九: 天马 · 领胡 · 人鱼), and offers only what 小满 has: 木藤 from 古六, 雷符
  and 三重 from 古七 (doc/design.md § 小游戏 · the main line and its side paths, phase 4; tests/shoulu-book.test.mjs).

### 守家's beast skills, by realm (the realm pass, stage two, 2026-12-10)

Hanli 2026-12-10: 「你过一遍小游戏吧, 按照境界, 妖, 和技能等都对上. 小游戏提高一点花样, 和可玩性」. 守家 plays beast-skills.js
(the one place: shoulu/beasts.js names a beast's skills, core.js says what each event means on a road — `BEAST_DOES`, exhaustive
over its `DOES`), opened by the level's realm (`realmPhase`, written back to games.json by tools/levels-table.mjs; none on a 兽潮
night or a 秘境 room: every skill the row names). 犰狳 眠 (小: lies down at the first blow, takes ×0.8, wakes quicker); 豺 合围
(中: in a talisman's reach, two more come up on the road past it, ×0.6, never past 70% of the road); 当康 大穰 (中: mends the
beasts round it); 苍鹰 俯击 (中: flies by it, hangs over a talisman that reaches it, stoops — that talisman quiet 1.5 s). 鬿雀
飞, and from 大成 食人 (2026-12-11, 「亦食人」): one bird a wave carries off a talisman not yet upgraded (one at a time, never the same
one twice) for 4 s, drawn small in its claws; struck for a fifth of its life, fallen, or into the furnace, it lets go. (俯击 on 鬿雀
was tried and dropped: a flock stilled every sword, 丹房看炉 13/20, 后山 16/20 against 19/20 and 18/20.) 瓦砾 eased (hpMul
2.64 → 2.58) to hold 16/20 with it. 豺 · 当康 · 苍鹰
wear 守墙关's frames (game-kit.md § Shared assets). The story boards by phase, the human hand's mean 炉火 kept (20 seeds):
零 9.8 · 小 9.3 · 中 7.7 · 大 5.9 · 筑 4.9, every board 16–20/20; 古六 brings 苍鹰, 古七 豺 and 当康. Tests:
tests/game-shoulu-skills.test.mjs.
冰夷双龙 双龙 (筑, 2026-12-11): 瓦砾's 大妖 (its last wave, `{ hp: 0.9 }`, the 鬿雀 elite dropped) comes as two heads, the second a
road step behind and drawn as `twinArt` (守墙关's frames); one struck down while the other stands lies faded where it fell and,
6 s later, is pulled up there at half its life (twice at most; an arc drawn from the other), paying no 灵石 again; one boss bar
for the pair. 瓦砾 20/20 on the lock seeds (39/40 on 40 more), 炉火 kept 6.1, idle 0/3. 兽潮 nights keep 合窳 as their only 大妖.

The bestiary pass (2026-12-11, design.md § The realm pass, stage two): a story board sends its own realm's beasts — 古四's back
hill 狼 熊 赤狐 山狸 猕猴 蝮蛇 从从 絜钩 beside the boars, 古五 蛫 (甲) · 軨軨, 古六 on 精精 · 妴胡 in place of the boars, 獙獙 (俯击)
where the row has an air start. 熊 · 軨軨 皮厚 (blows ×0.6 above half), 蝮蛇 · 絜钩 毒 (in reach, the nearest talisman still).
A swapped boar elite keeps its life budget as the row's mythic beast. Every story board 16–20/20 (20 seeds).

## The throws — levels of 砸寨 (10-20)

Hanli 10-20: 「射鹿可以用砸寨代替. 其他投掷类都用砸寨的不同关卡代替」. Every throw in the story is a level of 砸寨, the one throw
kit (tools/zhazhai/src/data/throws.ts; a task's `deal.lv` names it; 游戏厅 `tupu.html?dev=1&game=zhazhai&lv=<key>`). A level
sets its place (a painted backdrop), its target (a body and a behaviour: `deer` bolts on a throw whizzing past and comes
back elsewhere, `gourd` shows its light only after a stone lands in the dark, `lu` turns every blow but at the wing root
while it breathes), props of wood and stone drawn as the things they are (log, boulder, pine, dead tree — a pine is
`fixed`: it takes an arrow and stands), and only the throws 小满 owns there (the card law). In story order, each tighter
than the one before — the share of a pull grid whose flight reaches the soft spot clear of what stands in the way
(tools/zhazhai/bot.mjs `windowOf`), times how much of the time it shows:

| beat | level | target | ammo | setting | room |
|---|---|---|---|---|---|
| 第二回 00-deer 射鹿 `deer-wind` | `deer-wind` | the stag, bolts | 箭 ×3 | the valley stream by day: a log on two stones, a pine, a dead pine leaning over it | 1.93% |
| 今一 j01-track 投一个给我看看 `jin-toulan` | `toulan` | 马小宝's 摇杯 on a folding table behind the hoop | 篮球 ×3 (no trick) | the 百团大战 square: the portable hoop (a hidden backboard body under the painting) | 1.68% |
| 第五回 wm-anhe 暗河 `anhe-dark` | `anhe-dark` | 邹青松's gourd, lit by a stone | 石子 · 箭 · 石子 · 箭 | the dry underground river, dark: a boulder he crouches behind | 1.63% |
| 第六回 wm-qianye 讲堂试法 `qianye-qiajue` | `jiangtang` | three straw dummies (`still`): behind a bench, behind a post, on a bench | 火弹 · 冰锥 · 金刃 · 火弹 — his 四层 (burst · split · dash, 金刃 cuts wood) | the back of the lecture hall | 1.49% |
| 古七 09-yishui 芦苇里那一等 `yishui-reed` | `yishui-reed` | the 鯥, its wing root on a breath | 短飞剑 ×3 (tap: dash) | the 沂水 shoal by night: driftwood on stones, 孙二狗's board and torch | 1.40% |

Bots (headless Chromium on the built bundle, a fake clock): a sensible hand (aims along the flight it knows, σ 0.6° and
1.2% of the draw; waits for a fled stag, the breath, the light) wins each 5/5 in two runs; a lazy one (a full draw at 45°,
never a tap) 0/5.

**Pay for a small game** (11-16: 「小游戏应该胜了都有奖励, 可以少」; 12-09: 「没有重玩的限制了, 删掉吧.」): every win pays 修为 by
the board's minutes and 灵石 by its kind (rules/playpay.mjs `playGrant`; balance.json `play_pay.wealth`, 躲避障碍 and 开炉
none), × its ★ — a story board, a practice board, 本王考考你 alike, the same every time it is won (design.md § Pay). No 灵石
before 入门. 兽潮 alone pays its 灵石 by rank (`boards` plain · good · best, by the night's stars).

## 五子棋 — the 九宫格's place (`wuziqi`)

Hanli 10-19: 「五子棋是好游戏, 可以放进去. 可以替代9宫格游戏」 · 「9宫格出现一次就可以了」. The 洛书 square is played once in the
story, at 洛书门 (`gate-luoshu`, 第四回, the book's 二试); every other 九宫格 slot deals 五子棋 (games/wuziqi.js, mechanic 棋牌):
the 困阵 (`mijing-zhenyan`, 第五回: 「前人布这困阵，布的是一盘棋，阵自己执白」), 周衡's 差事 at the 执事堂, the place game, the
秘境's 阵 room and 奇遇.

- **The ladder** (2026-12-11, phase 2 2026-12-12; design.md § 小游戏 · 五子棋): 23 levels of the book's people, dealt by his
  phase, each a rival's strength and one new rule, graded by how often the human-like hands beat it (tools/wuziqi-sweep.json;
  a 习题 by its depth). The strength: 1 新手 (blocks only fives) · 2 公道 (plays its own lines at 0.4 of their worth,
  slips now and then; never blind to a five or to his four) · 3 稳当 (reads every pattern both ways) · 4 老辣 (3 plus one reply
  looked ahead). The rules: `side: 'white'` (the rival opens as black, he answers), `limit` (no five by his N-th stone is a
  draw; the stars close in with it), `pits` (grey stones set in the board, no one's: a wall to every line). The person's face
  and name stand in the foot; a board with its own rival (the 阵) keeps it. A loss is never a dead end: 「再来一局」 deals a
  fresh board against the same rival under the same rules.
- **困阵** opens as the book's stone: eight pits round the empty centre, ringed in 灵 light; his first stone only there, and
  the pits lift — then the 阵 plays white.
- **Grade:** stars by his own stones on the win — ≤ 12 ★★★, ≤ 20 ★★, more ★; under a limit, two fifths and seven tenths of
  the way from five to it (`starsFor`); no marks.
- **The board:** every point is a button — a stone, or the board after the end, is refused with the seal-red ring (no dead
  tap); the last stone wears a seal-red dot; the rival answers 0.26 s later; the winning five rings in 灵 light (seal red on
  a loss); a faint stone under the mouse; no undo; the move count in the foot.
- **Phase 2's rules** (2026-12-12; each first met at its own level, the level's `rules`): **习题** (`puzzles`: black to move,
  a four with every stone (VCF) or a four or an open three (VCT), five within the goal line's N; a stone that is no threat is
  refused and said so; the rival answers as the defender who holds out longest; won ★★★ — tools/wuziqi-puzzles.mjs proves
  each) · **偷子** (once a game, after his 3rd–5th stone, the rival slips in a second, ringed dashed; never a five or a four)
  · **一炷香** (`clock`: seconds a stone, counting down in the foot, red under five; out of time is a loss; only such a board
  wears the pause and the count-in) · **禁手** (black may not make 三三, 四四 or an overline, by the 连珠 rules; a forbidden tap
  is refused, the point crossed and named; an exact five still wins) · **国手** (`ai: 5`: reads runs of fours and threes; it
  thinks off the page, 「…思索中」, and his clock waits).

## 象棋残局 — branch-only (`xiangqi`)

象棋 has no main-line board — the book has no game of it (Hanli 2026-12-13). Its 16-level ladder (design.md § 小游戏 · 象棋残局) is
dealt at the places of 「谁会下棋」, the 秘境's 阵 room and the 游戏厅; its last rung, 守和 · 七星聚会, is a hold, not a mate.

## 抚琴 — the tiles board (`fuqin`)

Hanli 10-27: 「你不要自己发明这种游戏了, 画面不精致, 可玩性不高」 · 「节奏类, 如果有开源的成熟玩法可以借鉴」 · 「比如弹钢琴的那种节奏类游戏可以」.
A classic, not ours: **Piano Tiles** (别踩白块 / Magic Tiles) **on osu!mania's rules.** Four lanes, D F J K or a finger; each key
is the tune's next note, so a clean run plays the melody; long keys are held to their end; a press on an empty lane is a wrong
note and costs the gauge (Piano Tiles' white tile, softened), so mashing loses.

- **Licences checked (10-27).** Ported: osu! (github.com/ppy/osu, MIT © ppy Pty Ltd) — the mania ruleset's hit windows by OD,
  ordered hits, hold head · body · tail with the 1.5× release lenience, the health table, accuracy; licence in
  `scripts/games/fuqin/LICENSE`, credit in the module's header. No osu! asset (osu-resources is not MIT). Looked at and not used:
  taiko-web (github.com/bui/taiko-web is gone; its surviving copies carry no licence file — ideas only); webosu (111116/webosu:
  MIT code from osu-web plus a CC BY-NC licence and © ppy media — and osu!standard circles, not lanes); spacetme/bms (no licence);
  bemuse (AGPL) and Rhythm-Plus (GPL) — out. No mature Piano Tiles clone under MIT/Apache exists (316k/tap-the-black-tiles MIT 6★,
  cirocosta/react-piano-tiles MIT, stale since 2017).
- **Tunes, public domain, in 简谱 per level** (`games.json` row `fuqin`, `levels[].tune`): 茉莉花 (江苏民歌; checked bar by bar against
  the F-major score at trillian.mit.edu/~jc/music/abc/China/JasmineFlower_F.abc, its one 2/4 bar kept, the drone following the
  tune's own bar lines), 送别 (J. P. Ordway 1851, words 李叔同 1915). ↺ plays the tune from the top; a snapped string (the gauge
  at zero) does the same under the shell's lead card. Tones are ZzFX plucks per pitch (`sounds.json` `qin.<midi>`, the `tiles` kit, no bed; a low drone on each
  bar). Ladder: 茉莉花 · 一句 (60 bpm, taps only, wide windows) → 茉莉花 (holds) → 送别 → 茉莉花 · 快板 (104 bpm).
- **Keys shown the whole run** (Hanli 10-28: 「保持默认吧. 最好在游戏开始后一直保持显示, 给个提示」): D F J K kept; a small vermilion
  seal a lane under the bridge, filled while its key is down (a still highlight, no flash). On a touch screen none — the lanes are the targets.
- **Art** (tools/paint-games.py, `fuqin/*`): a moonlit lake from a pavilion, black-lacquer keys with gold rims, a rosewood
  bridge (琴码) as the line, a plum blossom where a key is struck.
- **Tests** (tests/fuqin.test.mjs): osu!'s windows to the half-ms; every level won 3★ by a steady hand (±25 ms), won under 3★ by a
  loose one (±110 ms), lost by one that never plays and by one that mashes every lane.
- **In the story:** 古七 09-suifeng (`suifeng-yezi`), 古八 09-shenshi (`shenshi-zhique`) and 09-qulao (`qulao-fengxiang`), 今三 j07-ankle (`jin-zhizhen`), and
  the 秘境's 古乐 room (`mijing-yue-fuqin`).
- **Rhythm p1 (2026-12-12; review ~/.cache/linggen-tasks/smallgames-review/fuqin.md):** every level says its one new thing (`new`).
  一片叶子 (古七) brings the held key (66 bpm, `holds`); 纸雀儿 (古八) plays 竹影 in 3/4 at 100 bpm with holds, no longer 送别 again,
  harder than 一片叶子 by bpm, od and score (tests/fuqin.test.mjs).
- **纸雀儿's own score (2026-12-13, Hanli 「都按你建议」):** 东梁西梁, written for it (F 宫 pentatonic, 4/4, 100 bpm, od 4, holds):
  the melody leaps low to high so its tiles cross the lanes, east beam to west (half its steps two lanes or more); score 1.825,
  above the 竹影 replay (1.701) and 一片叶子 (1.526), still 练气大成 (under 1.9). The later turn — 瞿老's 「不知道往哪边刮」 as a
  tempo change — is its own board since 2026-12-14 (below).
- **巽四 · 不知道往哪边刮 (2026-12-14, the same answer):** where the book tells it, not a change to 纸雀儿 (¶37): 第八回 ¶179, the
  巽四 afternoon on the clifftop, which no scene held — put back word for word at 09-qulao's head (¶179–187), the board
  `qulao-fengxiang` after ¶1, 「是不知道往哪边刮的时候。」 A main-line board, not a branch slot: the reading stays under the cap
  (1,826 字 from 黑松岭's board to it, 588 on to 用哪颗丹; `tupu.mjs where h09`). Its one new thing is the change of speed — a level field of fuqin.js, `tempo`
  (`[{ at, bpm }]`: from beat `at` the tune goes at `bpm`; `bpm` is the opening's), read by one clock (`clockOf`: the chart, the
  drone and series-grade's seconds; a tune without it plays to the ms as before, its twelve charts pinned in tests/fuqin.test.mjs).
  Its tune, written for it (F 宫 pentatonic, 4/4, od 5, holds), turns five times on bar lines, never on a fixed count:
  104 → 84 → 126 → 108 → 88 → 120. Fair: the tiles fall at one speed, so a quicker stretch comes in closer together, and each
  turn falls as a wavy ink line across the lanes marked 风紧 or 风缓, seen 2 s before it is played; the drone sounds on it.
  Score 1.876, above 纸雀儿's 1.825, still 练气大成 (09-qulao's).

## 太鼓 — the drum board (`taiko`)

Hanli 10-28: 抚琴 「还不错」 → 太鼓 next, on the same kit. A classic, not ours: **Taiko no Tatsujin on osu!taiko's rules.** Marks roll
along a band to the ring: red 咚 on the drum's head (F J), blue 咔 on its rim (D K); a big mark wants both keys of its kind; a
yellow roll is drummed; a balloon is struck 咚 咔 in turn until it bursts. Phone: the drum's head is 咚, its rim (or anywhere off
the head) 咔. The keys stay shown beside the drum the whole run (Hanli 10-28: 「最好在游戏开始后一直保持显示」), a seal filled
while its key is down; a finger sees 鼓心 · 鼓边 instead.

- **Licence checked (10-28).** Ported: osu! (github.com/ppy/osu, MIT © ppy Pty Ltd) — TaikoHitWindows (great 50/35/20, ok
  120/80/50, miss 135/95/70 ms at OD 0/5/10), the wrong drum a miss, big marks (second key within 30 ms, a bonus), roll ticks
  (four a beat, half a tick's window), the balloon's count (seconds × DifficultyRange(OD, 3, 5, 7.5) × 1.65, 咚 咔 in turn),
  the gauge (TaikoHealthProcessor: it starts empty, cleared at half; great 3.0, ok 1.1, miss −1.0 by their multipliers);
  licence in `scripts/games/taiko/LICENSE`, credit in the module's header and VENDOR.md. No osu! asset.
- **Mashing loses on osu!'s own numbers** (tests/taiko.test.mjs: 咚 咔 in turn every 70 ms fails every level) — no house rule
  added. A press with nothing in reach does nothing, as in osu!.
- **Tunes, 锣鼓经 (public domain), a strip of strokes per level** (`games.json` row `taiko`, `levels[].chart`): 慢长锤 · 咚 (72
  bpm, 咚 only, OD 0) → 四击头 (八大 仓 才: 仓 a big 咚, 才 a 咔) → 庙会鼓 (rolls) → 急急风 (its run of 仓 a roll, a balloon,
  16ths). Tones synthesized (ZzFX, sounds.json `drum.*`): 堂鼓 head and rim, 钹 on a big mark, 小锣 on each bar, 大锣 when a
  balloon bursts.
- **Art** (tools/paint-games.py `taiko/*`, local painter, one job at a time, best of three): a 庙会 opera stage, the 堂鼓 face
  on, 咚 and 咔 as vermilion and indigo ink rounds, an ochre stroke for the roll.
- **Tests** (tests/taiko.test.mjs): osu!'s windows, gauge and balloon numbers; every level cleared 3★ by a steady hand (±20 ms),
  under 3★ by a loose one (±75 ms), failed by one that never plays and one that mashes; the human-like bot (bots/taiko.js)
  clears every story level within three tries.
- **In the story:** 第一回 00-chushan (`chushan-luogu`, 「马家在村口摆寿宴，锣鼓敲了一整天」, 咚 only, the kit's easiest) · 第四回
  wm-dianmao (`dianmao-jiangtang`) · 第七回 09-nianyao (`nianyao-niannian`) · 第九回 01-altar (`altar-dagu`, 「打鼓的那个，便是
  沈小满。」 at 河伯娶妇) · 今四 (`jin-hongshu`) · the 秘境's 古乐 room (`mijing-yue-taiko`). Not the 大比: its text has a 锣, no
  drum. No two 节奏 back to back; no story level repeats (tests/arcade-rhythm.test.mjs).
- **In the 观 (rhythm p1, 2026-12-12; gone):** 挑水 (`jingtai-tiaoshui-gu`) and 碾药 (`danfang-nianyao-gu`) were dealt only by 观里的事 (deleted 2026-12-16); the two boards' task rows went with the last cleanup (2026-12-16). The game stays in the 秘境's 古乐 room and the story.
- **Two story boards' own turns (2026-12-13, Hanli 「都按你建议」; review smallgames-review/taiko.md § 5)**, level fields of taiko.js,
  each off unless a level names it: **示范** (`demo`: phrases of that many bars) — 寿宴锣鼓 listens first, as 吴婆婆 listened: the drum
  plays each two-bar phrase alone (pale marks that strike themselves, 「先听」), then it rolls in again for him (「跟着打」); and
  **半隐** (`hide`: the run's last share) — 碾药's second half fades before the ring (「碾到闭着眼睛」, Taiko's ドロン half way:
  seen over the far 45% of the band, gone over the last 40%). Neither touches the chart, so its score and the ladder's grades
  stand. tests/taiko.test.mjs: off unless named, the drum's marks never his, the bot wins both 17/20+, idle loses.

## 捉虫 — 药园's 打地鼠 ladder (`rain` kit, `yaoyuan-zhuochong`; rhythm p1 2026-12-12)

Twelve rungs, each one new thing (`new`), drawn with the 药园 beds already painted (review smallgames-review/rain.md § 5). The kit
(games/rain.js) grew seven level fields, each off unless a level names it and laid on after the night's own draw, so 接雨 and
every other skin play the rain they always did (the pinned hashes hold): `decoy` 七星瓢虫 (a basket under it lets a grub go) ·
`tough` 肥虫 (drops twice) · `hop` 挪窝 (a stain that moves to a neighbour) · `dark` 灯笼 (only the lantern's ring shows a stain;
the lantern goes where the last basket went) · `feint` 假动作 (leaves twitch, nothing drops) · `thief` 狰 (a full basket waits for
a tap; left too long, it is stolen) · `gust` 起风 (every bed rustles at once; a stain is the only true tell — the line the board
always opened on). The bot (bots/rain.js) sees only what a player sees (`shows`, `waitingAt`). tests/yaoyuan-practice.test.mjs:
the bot wins every rung 17/20 or more, idle floods, a 0.6 s hand wins every rung to 练气大成, a 0.9 s hand loses the top.

## 炼丹 — the herb board's ladder (`lianliankan`; rhythm p1 2026-12-12)

Six levels on alchemy-daily's row (games.json; review smallgames-review/others.md § A), one new rule each (board.js `levelOf`):
八味 → 两个弯 (`turns`: 四川省连连看's link, at most two bends through empty cells and round the edge) → 压着的 (`stacks`) →
君臣佐使 (`order`: 第八回 08:17's 黄精 · 九节菖蒲 · 茯苓 · 何首乌, in that order) → 一炷香 (`clock`, 08:67 「火你自己看」: burnt out,
the furnace is dealt again) → 焦了的 (`spoiled`: never needed, a pair costs 15 s of incense). Graded `herb_board` on declared bands
(tools/series-grade.mjs); the series deals alchemy-daily alone (`rows`), alchemy-first plays the first. A deal is seeded and
always solvable (re-drawn till a solver clears it; a stuck board is shuffled till it can be cleared again). Both entrances —
the story page (lingjing.js) and the 游戏厅 / phone mount (games/lianliankan.js) — read the level by board.js `levelIn` and deal
by `newBoard`. tests/board.test.mjs.

## 砸寨 · 柴房 — the woodshed's ladder (`chaifang-huangshulang`; rhythm p1 2026-12-12)

Ten rungs and a top (tools/zhazhai/src/data/chaifang.ts, review smallgames-review/zhazhai.md § 5), all in the 柴房 yard, each
one new thing from what the bundle already holds: 头一只 (a log on two uprights) → 柴垛顶上 (up on the pile) → 瓦棚 (glass: a
tile roof breaks at a touch) → 一上一下 (two weasels) → 石板盖顶 (stone) → 带上弓 (箭) → 火药桶 (explosive) → 铁箍 (metal) →
三样 (火弹 · 冰锥 · 金刃) → 飞剑. The top (`chaifang-top`) is one rung of five yards (`yards`): the dealer gives one a day, the
save's walk round them, never the same two days running (rules/series.mjs pageLv, climb.mjs topLv). Graded `room` on declared bands: 1 ÷ the share of a pull grid whose flight reaches
the pile hiding a weasel (tools/zhazhai/bot.mjs `windowOf`, per target, the tightest counts; a soft spot where the target has
one), measured when the bundle is built and written into games/zhazhai/levels.json — 17.7% at 头一只 down to 3.2% at 飞剑,
2.5–3.0% on each top yard. The card law is the series' `elements` (`ammo`, the throws beyond the stone): a rung is
graded no lower, and dealt no sooner, than the story's first throw of each (箭 第二回, 火弹 · 冰锥 · 金刃 第六回, 飞剑 古七); the
story's throws say their ammo in their deal. `story: false`: the story's throws aim at soft spots, a yard at piles — they
teach the ammo but are not held under the yards' bands. Bot (tools/zhazhai/bot.mjs, 2026-12-12): the sensible hand, aiming at the pile, won 18 to 20 of 20 on every rung
and top yard, in more throws up the ladder (all in one on 头一只, two to five at the top); the lazy hand 0 of 10 on each.

## 砸寨 · 讲堂 · 草人 — deleted 2026-12-16

The 讲堂's own ladder of 砸寨 (`jiangtang-shifa`, Hanli 2026-12-13, row 614XRqwZkK: 「讲堂另起一条小梯子：草人，五样法术轮着来」) was dealt only by
观里的事's 讲堂早课. 观里的事 went on 2026-12-16 and the board, its eleven `caoren-*` levels, the series' `jiangtang` lane, and the
two throws only it used (木藤 `wood`, 土墙 `earth`: BirdType, DropAbility, the bot's dropAim) went with the last cleanup; the bundle was rebuilt.
The 讲堂试法 story level (`jiangtang`) stays. They are in git before that day.

## The small games by realm (the realm pass, stage two, 2026-12-11)

Measured with each game's human-like bot (tools/board-bots.mjs, 10 seeds, a 200 s try) per levels.json row in realm order;
the table tool is the job's (`~/.cache/linggen-tasks/lingjing-stage2/rest-table.mjs`). What it found and changed:
- **The hand.** The serial hand pressed about three times a second (a release counted as a press). 夺路's bot died at every
  orb still holding its jump; 太鼓's 气球 levels and 抚琴's fast tunes read as unwinnable (hebo-gu, a story board, 1/10). The
  rhythm bots now take the pipelined hand (`bot.hand = { pipeline: true }`: the same delay, the eye looking again 120 ms after
  it decides, presses in flight together); the other bots are played as before (their tables unchanged, measured). 夺路's
  press stays a hold (a 70 ms tap doubled its deaths at ss and bb: a held press a little early still jumps on landing).
- **夺路.** A block stood at the jump's middle, so its on-beat press hit the face at slow, half and normal (a two-tall
  block's window is ~130 ms, all before the beat); it stands `BLOCK_ON` further now (tests/dash.test.mjs locks it). With the new
  hand and that fix alone, the 基·小 boards played easiest of all (山门's ladder 0–1.4 deaths a clear, story 0.8). The narrow
  presses (bb, ss at half speed) moved: 气·零 boards lost some, 气·中 → 基·小 gained some. Story boards' mean deaths a clear,
  by realm: 气·零 1.2 · 气·小 1.1 · 气·中 1.4 · 气·大 2.5 · 基·小 2.6 (今: 生·小 1.3 · 生·中 1.9); 山门's ladder 0.9–3.6; every
  story board 9–10/10. 跟上 · 跑 · 闭眼单脚站 · 头一天 (baishi · yishui · danjiao · biguan) were one laying; four now.
- **太鼓** climbs by accuracy (0.88 at 气·零 → 0.76 at 基·小), every level won. **抚琴**'s top two rungs were easier than the
  one under them; their `od` is 7 · 8 now (accuracy 0.829 → 0.817 → 0.805 from 基·小 to 基·大).
- 华容道 · 拼图 · 洛书 · 残局 · 五子棋 climb by solve time (their bots are solvers or the rival's strength); 喂饼 · 接雨 · 气走经脉
  won 9–10/10 at every level. 砸寨 plays its own Phaser bot (tests/game-zhazhai.test.mjs), not tabled here.
- **The story's things.** 本王考考你 draws 名牌 (after wm-mijing) and 筑基丹 (after 09-qulao) too. 今's 聊天 is unchanged: its
  redesign is a proposal (`~/.cache/linggen-tasks/lingjing-stage2/rest-proposals.md`).

## 格斗 — the arcade 1v1 (10-26, first bout: 秦雁)

- 切磋关卡设置 `rounds.wins: 2`，三局两胜；其他关卡不设则保持单局。
- 每局限时 60 秒；时间到比较双方血条剩余比例，平手判对手胜。
- 血条旁圆点记录胜局；局间重置血量与位置、保留气，并显示回合提示。
- 最终胜负由局数决定；先失一局再获胜不能拿三星。
- 小满的旋风腿使用已绘制的旋踢动作；拳腿或重拳重腿可滑动组合。

**Controls — classic Street Fighter, the same in every bout (2026-12-21).** Hanli: 「操作, 组合键技能, 要从一致, 不是从筑基改.
我们参考街霸的吗? 简单一些」 · 「就按照经典街霸做吧, 简单一点」 · 「不要加超必杀」 · 「保持和街霸一样」 · 「绝「两样」这个就不太好」 ·
「小满的飞剑也去掉吧, 发火球这一个就好了」 · 「参考街霸的红人技能吧, 加一个升龙霸, 和旋风腿吧」 (and earlier: 「让用户搓技能, 不提供单键技能」).
- **Keys**: W A S D move (A/D walk, W jump, S crouch); hold away from her to guard, down-away for a low guard. Four buttons:
  **K 拳 · L 腿 · O 重拳 · ; 重腿**. Close + toward + 重拳/重腿 is a throw. Chains (K O, a light into a heavy) and a cancel into a
  special stay. Arrows and Space are quiet aliases. Nothing else is a key.
- **Specials — Ryu's three, by motion only** (`core.js` `read`, the one place; `SPECIALS`):

  | Move | Motion | What it does | First given |
  |---|---|---|---|
  | 掌心火 | ↓↘→ + 拳 | his only shot; 重拳 throws a faster one (same weight) | 古六 (the 讲堂's 掐诀) |
  | 升龙 | →↓↘ + 拳 | rising uppercut, beats a jump, open long if stood off (made from the 升勾) | the first bout |
  | 旋风腿 | ↓↙← + 腿 | travels in and puts her down, passes over a low shot (made from the 旋踢) | the first bout |

  A motion for a special the book has not given him is the plain button. No special has a key or a button of its own.
- **Phone**: the round dial is the stick (it reads the same motions) and 拳 · 腿 · 重拳 · 重腿 in a diamond; the cue's button
  (迎 the roll, 勾 the 重腿 at her rear foot) shows in the story's edge and palm. The first bout shows one line naming the first
  special he has by its motion (once a save); the pause lists all.
- **Kept, not Street Fighter's**: the run and back-step (double tap), the hop, K+L roll (迎), O+; blowback, the guard cancel (A+B in a
  guard's stagger; his 气 stocks stay for it alone), throw breaks, and the book's quiet arts — 随风 · 禹步 · 入隙 (古七), 轻身 (古八, W
  again in the air: the one control that still arrives with the book), the eyes (古九).
- **Gone**: his 飞剑 · 符文 · the 五法 (冰锥 · 金刃 · 土墙) · 进退 · the 绝 「两样」 with 爆气 and 绝境, and the 技 · 法 · 符 · 剑 keys
  and buttons. The foes keep every move of theirs — but the 心魔, who mirrors him, has no 绝 either: no 「两样 · 影」, `ai.qi` 0 and her 气
  never fills (tests/xinmo.test.mjs). Old levels naming the removed moves still load. 北风 (腊八's first bout) now makes its
  smoke of his 掌心火 meeting hers. tests/fighter-arts.test.mjs is the lock.
- **The foes retuned to the weaker hand (2026-12-21)**: the bouts it made harder were eased on the foe's side only — her
  稳 (`bal`), a slower mind (`think`), fewer punishes; the 心魔 by `ai` alone (fewer guards, punishes, heavy hands and grabs,
  more slips) plus one shared change on all seven (稳 90, 重拳 5, 拳 2), and 三重 · 六重 · 七重 a sharper eye (`react` 295 · 212
  · 208) so each keeps its realm grade without the 绝 among its arts — until each story bout is within 5 points of its old
  win rate for the 200 ms and the 320 ms hand, and each 切磋 and 心魔 within 15 for the 320 ms hand (bot-1..60; 护住围脖 and
  接镜 are new bouts, measured, not held to their dodge-era rates). 何七, 卢方, 吕焕, 方守拙 and both 九层师兄 roll through or run
  in more on a hand that only stands and throws 掌心火 (it still takes some bouts: 心魔三重–七重, 何七, 卢方 at the grease, 邹青松 —
  as it did before the retune, a little more now). Every band test asks "all won" again.

**Every foe has a Street Fighter character's specials (2026-12-21).** Hanli: 「其他格斗的对手, 都按照街霸任务设计技能. 不必完全一样, 差不多就行.
数量, 种类一样」. Each foe stands on the one character whose way of fighting fits the book's person: that character's number of
specials and their kinds, in the book's terms, in frames their sheet already has. SF II's specials (no supers); Dan and Rose from Alpha.

| Foe | Model | Specials: name `kind` — the picture it uses |
|---|---|---|
| 秦雁 | Chun-Li, 3 | 冰锥 `shot` — the painted 冰锥 · 流云连剑 `rapid` — the poke and thrust frames, turn about · 旋云 `spin` (close, and at his miss) — the leaping cut, facing about |
| 何七 | Balrog, 3 | 当胸拳 `rush` — the thrust · 转身拳 `rush` (long wind-up, heavier) — the palm-strike frames · 撩拳 `rise` — the anti-air |
| 卢方 | Sagat, 3 | 金刃 `shot` — the painted 金刃 · 勾脚 `rush` (low) — the sweep · 托掌 `rise` — the anti-air |
| 马小宝 (大比, 接镜) | Dan, 3 | 镜光 `shot` — the beam · 举镜 `rise` — the mirror held high · 乱转 `spin` — the lunge, facing about |
| 马小宝 (护住围脖) | Zangief, 2 | 揪围脖 `grab` — the palm-strike frames · 抡胳膊 `burst` — both strike frames, facing about |
| 祁长松 | Guile, 2 | 震地 `shot` — the painted 地刺 · 托山掌 `rise` — his arm raised, both feet on the boards |
| 邹青松 | Dhalsim, 3 | 火蛇 `shot` — the painted 火弹 · 葫芦喷火 `burst` — the gourd thrust out · 火遁 `blink` — the red streak |
| 火行师兄 (北风) | Guile, 2 | 火弹 `shot` — the painted 火弹 · 燎天 `rise` — the hand held high |
| 九层师兄 | Ken, 3 | 金刃 `shot` — the painted 金刃 · 挑刃 `rise` — the blade held high · 旋刃 `spin` — the lunge, facing about |
| 老井 | Rose, 4 | 镜光 `shot` — the beam · 翻镜 `turn` — the mirror held out · 推镜 `rush` — the thrust · 平掌 `grab` (takes a jumper too) — the thrust |
| 郑川 (靠脚) | Cammy, 3 | 贴地脚 `rush` (low) — the lunge · 蹬天脚 `rise` — the knee raised · 转身脚 `spin` — the knee raised, facing about |
| 方守拙 (靠数) | Fei Long, 3 | 一二三 `rapid` (three, stepping in) — the poke and thrust · 四起 `rise` — the anti-air · 五转 `spin` — the lunge, facing about |
| 吕焕 (急) | Blanka, 3 | 急火 `burst` — the 震 frames · 急冲 `rush` — the thrust · 急蹿 `rise` — the anti-air |
| 心魔 | Ryu, 3 | 掌心火 `shot` (from 三重) · 升龙 `rise` (四重) · 旋风腿 `spin` (五重) — 小满's own frames; the 飞剑 is gone, as from his hand |

- **How it is made**: `fighter/kits.js` is the one table. `KINDS` is each kind's numbers and when her mind looks at it; `KITS` each foe's
  row, only what differs; a level names one (`foe.kit`). core.js plays them all by kind (`useSpecial`, `specialStep`), draw.js lights
  them by kind (`KIND_LIGHT`); neither knows whose they are. A new foe is a row. `shot` and `blink` are core's older moves (`ice`, `dun`).
- **The kinds and their answers**: `rise` beats a jump, open long if stood off · `spin` travels in, over a crouch and over his 掌心火 ·
  `rush` a dash and one blow (a low one: ↙) · `rapid` blow after blow, guard to the end · `burst` a ring about her, step out of it ·
  `grab` no guard stops it, step back or jump · `turn` his 掌心火 comes back at him · `blink` to his side, then strikes. All but
  the answer to his jump, his miss and his fire have a wind-up a slow hand can read (400 ms or more; the 心魔 280). The name shows
  over her as it starts, and the pause lists each with its answer (`foeLines`).
- **Not counted among them**: what every fighter has (poke, thrust, sweep, jump-in, throw, roll, run), the 绝, and a bout's own trick —
  喷嚏符, 雷符, 土墙, the count, the temper, 剑尖抵喉 and the palm, the shadow's 随风 and 入隙.
- **Kept from the book**: 祁长松's two neither lift nor carry him; 北风's 火行师兄 holds his ground; 何七 has no shot.
- **Harm** is a share of the level's own thrust, so a rung's weight carries over. `foe.rules.ai.sp` sets one level's odds.
- **Art wanted** (the nearest frame stands in): a spin for 九层师兄, 郑川, 方守拙 and 马小宝 (they face about); a kick for 郑川 (low,
  rising, turning: he is on 九层师兄's sheet, blade and all) · a rising blow for 九层师兄, 火行师兄 · a grab for 马小宝 and 老井 · the
  gourd's flame for 邹青松 (rings in code) · 吕焕's and 方守拙's own sheets.
- tests/fighter-foes.test.mjs is the lock.
- **Measured** (60 seeds a level, before → after): the 200 ms hand wins 57–60 → 58–60; the 320 ms hand moves by at most 6 of 60 on
  every level (心魔 一重 … 七重 55 48 28 24 22 10 18 → 55 48 28 18 23 13 15). Lazy hands: wall, idle and flick win 0; the masher at most
  4 (卢方, 3 before); fire from afar rises by at most 4 (九层师兄 4 → 8, 秦雁 and 心魔 四 · 五重 +3) and falls at 卢方 42 → 33, 邹青松
  45 → 32, 流云 26 → 13. The hand itself learned to meet the kinds (bots/fighter.js `meetSpecial`), so the two sides differ by that too.
  The levels' `ai` was eased where the specials weighed (`think`, `roll`, `punish`, `ai.sp`).

**Every bout is a fight (2026-12-21).** Hanli, after 护住围脖: 「刚刚, 打了格斗, 马小包血空了, 还不死」 · 「格斗游戏就是要打的,
不行就换一个, 或者就正常格斗也可以」. A bout is won by emptying the foe's bar, or at the edge (北风's push, the slick) — never by
standing through N moves or letting them go by. That way of winning is gone from core and from every level, the cut 旧版 rows too;
tests/fighter-arts.test.mjs holds both. Where the book does not let him win, the won line says what the book has next:
- **护住围脖** (`weibo-ma`) — 小满 fights 马小宝 off, the last grab caught and held; **接镜** (`jiejing-ma`) — fought down, the last beam
  caught on the 自拍镜 and thrown back.
- **流云** (`liuyun`) — 秦雁 stops and begins again, and her point comes to rest at his heart. **复天** (`futian`) — she stops once, comes back
  faster, and his feet slide out of the ring. **论二** (`lun2-qinyan`) — she stops once, then drives him to the edge, where 迎剑 begins.
- **封头** (`fengtou`) — 祁长松's back foot comes loose, the 猪蜻蜓 goes on his back and the wind turns; the final is still the book's loss.
- **邹青松** (`zou-chase`) — driven back a step, his shield whole; 小满 leaves by the 踏马符. **老井** (`laojing-hetan`) — the light on his
  shoulder thins and 阿禾's roots hold him; 入隙 is the exit's.
Each was tuned on the foe's side only (`bal`, `moves`, `ai`), into the band of the story bouts beside it. 掌心火 does 秦雁 half its harm
in these (`armor` 0.5, said in the how line): without it a hand that only stood and threw it won about half of 流云 and 复天.

Hanli 10-26: 「你发明的不太行, 用现有的应该都可以」 → 「街霸好做吗? 拳皇之类的」 → 「好, 先做秦雁那一场」 — the first bout, wm-yingjian (`yingjian-hook`); every person fight of the story since (v5, v6 below), 切磋 and
the 秘境's 心魔.
- **Kit** `games/fighter.js` (mount, own hands) · `fighter/core.js` (pure, seeded rules + her AI) · `fighter/draw.js` (ink 皮影 on a
  canvas: the fighters' painted frames, the stage, the effects) · `bots/fighter.js` · tests/game-fighter.test.mjs. A bout is a games.json level
  (fighters, bars, looks, faces, lines, numbers laid on the kit's); 祁长松, 斗法, a beast add a level.
- **v2 (10-27)** — Hanli played it: 「基本的逻辑都有了, 需要美观和优化. 用wasd控制, ijkl等是招数 … 组合技什么的都加一下」, then
  「出招键可以右边一些, 变成okl;」; the coordinator picked KOF '97 for the feel (fast, pressing).
- **Keys and combos**: superseded — see **Controls** above (2026-12-21). Hers: 剑气三尺 (cut-in, a long low sweep that knocks him down).
- **Story shape kept**: her 稳 bar; past ~24 moves, his back to an edge, her point at his throat → **迎** in the push (O, forward or
  any blow) takes him past her, she where he stood; the **palm** comes at once: glow, 「收了三分」 (cue 勾), strike at three tenths,
  never lethal. 重腿 (or any hooking heavy) while she holds back, over the red oil → she skids off: **clean** (★3); after the palm
  landed → **clumsy** (★2/1). Lost at 血 0 (dealt again). She never hits him while he is down.
- **Look**: procedural ink 皮影 with robes that swing, wide sleeves, boots, profile heads and hair; poses eased from one to the next
  (idle breathing, walk, hop, crouch, each blow's wind-up / strike / recovery, hit, knockdown, roll, dash). Hit-stop 65–140 ms, screen
  shake and a crowd that jumps on heavy blows, ink starbursts, the sword-qi trail, dust, the KO in slow motion with a vignette;
  parallax hills, banners 大比 · 沉鼎, the 气 stocks under each bar, plates for the names, a small incense and 第 N 招.
- **Phone**: superseded — see **Controls** above. Pause shows the move list (shell `note(lines)`, the veil's). Sound: sounds.json kit `fight` (bed: card).
- **v3 (10-27)** — 「出招按键有点多 … 97那个就4个key?」 and 「人物正式画一下吧」. **Four buttons** as KOF '97: K A 轻拳 · L B 轻腿 ·
  O C 重拳 · ; D 重腿; guard by holding back (low: S + back); K+L the roll (迎; back + K+L rolls back); O+; a blowback. The
  motions and the phone's buttons: superseded — see **Controls** above (2026-12-21).
- **v4 (10-27) — painted frame by frame**, as KOF '97 is made: the rig 「像纸片人」 (joint circles, paper cut-outs) → every pose
  painted by hand; Hanli on 秦雁's 17-frame preview: 「很好」. tools/fighter-frames.py: a MASTER per fighter (秦雁 txt2img seed 2;
  沈小满 an edit of his v3 painting toward his guard, seed 1), then every frame a FLUX.2 klein EDIT with two references — the
  master (who) and a plain mannequin sketch of the pose (tools/fighter-poses.json: angles + words) — keyed off the paper, soles set
  on one ground line, packed into ONE sheet a fighter (art/games/fighter/<who>.webp + .json: rects, anchors, sword tip and hands,
  the clips); `--sheet` writes the builder's check (each clip on one ground line, neighbours overlaid: 「两帧切换要顺」).
  The board (draw.js `pick` · `frameOf` · `sprite`) maps a state to a clip; a clip plays at its fps on the bout's clock, so a
  hit-stop holds the picture (the one struck shivers); a blow's frames are laid on its startup · active · recover, the strike frame
  exactly while it can land; mirrored by facing; `prefers-reduced-motion` plays only each clip's `calm` frames, no crossfade.
  Frames by what the board plays: his KOF set (idle, walk ↔ back, crouch, jump, the four normals standing and crouching, block,
  hit, knockdown/get-up, 掌心火, 升勾, the 绝, roll, dash, win, lose); hers by her moves (guard, walk, 点剑, 长刺, 冰, the edge's
  point, the palm's glow · hold · strike, block, hit, 剑气三尺, the slip off the oil, win, lose) — she never throws K/L/O/;.
  沈小满 68 frames (826 KB), 秦雁 57 (604 KB): ~1.4 MB for both, one webp sheet each (2048 px wide), figures ~430 px tall · preview: scripts/fighter-preview.html?dev=1&who=qinyan|xiaoman.
- **Bot** (200 ms, chains; since 2026-12-21 it rolls each special's motion through the same buffer, `motion` on a press): wins 8/8 seeds in 41–65 s; 320 ms 8/8; masher, wall of blocks, idle lose.
- **v5 (10-31)** — the story's fights (Hanli 10-28: 「故事里的战斗可以用格斗」): every 古六 大比 bout a 格斗 board (design.md § 格斗 in
  the story), 何七 and 马小宝 painted (tools/fighter-frames.py, unarmed, 33 frames each on 秦雁's clips; 马小宝 lifts his bronze
  mirror for the beam). His **spells** (I 飞剑 · U 符文) are gone since 2026-12-21 (see **Controls**); a foe's 符 stays; her 飞剑 (`ai.feijian`) went with the foes' specials. The
  稳 taken pops as a number.
  **Level knobs**: `clumsyUnder` (a win under that share of 血 is clumsy), a move's tell line (`lines.foe_<move>`), `pierce` (a shot no
  guard stops), `ai.burst` (a chain that long and the foe breaks out), `ai.iceAt` (her shot's own range),
  `jianqi.wave` (a 剑气 that runs along the boards), `look.clips` / `look.tint` (a foe on another fighter's sheet: 心魔).
- **v6 (10-31)** — the story's last person fights, painted (tools/fighter-frames.py, 33 frames each on 秦雁's clips, unarmed):
  邹青松 (`zou-chase`, wm-xirang: the gourd's fire snakes as a shot no guard stops, his shield as `armor`, a fight in the 秘境's
  dark), 九层师兄 (`laba-jiuceng`, 09-laba: 金刃 low along the boards with a long recover — the breath — `stage.win: yield`, a north wind),
  老井 (`laojing-hetan`, 01-laojing: the finger with its tell `foe_poke`, the mirror's beam, `armor`, a fight by moonlight).
  Their card duels are gone from the scenes and the 游戏厅's 斗法 table; 邹青松's 储物袋 and 火蛇 are his exit's grant. tests/story-gedou.
- **v7 (11-01) — KOF '97 brought in** (Hanli on the Mac: 「好多了. 都改一下吧, 尽量接近拳皇97」; his calls delegated):
  **feet** — double-tap toward her **runs** while held (stops on release; a blow out of it slides and takes the 上步), back-step,
  hop, A+B roll. **High/low** — any button with ↓ held is a crouching blow (`clight` · `clkick` low · `chpunch` an anti-air ·
  `cheavy` the **扫堂腿**, low, knocks her down); a jump-in blow is high. Her guard has a height (she reads a low by `ai.lowRead`),
  his too: her **sweep** only stood off crouching (↙), her **jump-in** only standing. **Throws** — ←/→ + 重拳/重腿 within 96
  units (past it, the 上步 heavy): no guard stops it, never on a reeling, fallen or airborne foe; a sharp foe breaks it (`ai.tech`).
  Hers holds him 180 ms in which 重拳/重腿 breaks it (拆), or a press just before her hands land. **Guard meter** (`gp`, a thin line
  over each bar): blows stood off fill it, it refills after 0.7 s; full, **破防** — she strikes the opening (no 不踩人 for a broken
  guard). Her meter fills mainly from heavies and specials (a masher never breaks it). **Guard cancel**: in a guard's stagger, A+B
  or C+D with a stock. **Counter** (反击): a blow into a wind-up (hers: its last 160 ms), ×1.2 and longer stun, both ways. Specials stood off chip her 0.3 of
  their 稳 (normals 0.15). (爆气 and 绝境 were here; gone 2026-12-21 with the 绝.)
  **Feel**: her **knockdown and wake-up** (down 0.7–1 s, untouchable while down and 160 ms rising, a wake-up poke by `ai.wake`); the
  bout's call 「比武 … 开始！」 (`withIntro`, 1.3 s, the mount's; hands and her mind wait); KO: a white flash + the old slow-down.
  **Her mind** (each a level's knob, by her book): jumps in from past his reach (`ai.jump`), runs in and strikes, sweeps or throws
  on arrival (`ai.run`), sweeps (`ai.sweep`), throws a guard and runs in on a turtle (`ai.throw`), meets his jump (`ai.aa`, her
  rising cut, only in the air), rolls through his fire or out of a corner (`ai.roll`). 秦雁 is the default (fast, pressing);
  何七 cautious, 卢方 low blades, 马小宝 keeps range and rolls, 祁长松 / 九层师兄 / 老井 read and anti-air, 邹青松 runs, 心魔 does it all.
  **Art**: no new painting — the robed sheets show her jump as a leaping thrust, her sweep laid from her own frames (sword up, then
  cut low), her rising cut (sword high), her throw on the palm strike, her fall on the slip (tipped), her roll a ghosted step back;
  心魔 maps them onto 小满's own clips (`look.clips`). 小满's 灵气 shimmer is now a soft gold glow (pale on pale never showed).
  The pause list names run, low, sweep, throw, break, guard cancel. Hints short (≤ 20 words; the pause lists all).
  **Bot** (v7): low-guards her sweep, stands to her jump-in, breaks her throws, runs in from far, throws a guard, sweeps her long
  recovery, a low 腿 now and then, guard-cancels a pressed guard. tests/fighter-kof.
- **The realm pass, stage two (2026-12-10)** (Hanli: 「按照境界, 妖, 和技能等都对上 … 提高一点花样, 和可玩性」). The 23 levels in realm
  order, played by the bots (60 seeds each: the 200 ms human-like hand's wins, ★ and 血 left; a 320 ms hand's wins; masher, wall,
  idle; the table and its script: ~/.cache/linggen-tasks/lingjing-stage2/fighter-table-*). No level is a beast: the beasts and gods
  stay 斗法 (design.md § 格斗 in the story). What changed, by the book:
  - **心魔 一重 … 七重** climb by his mind alone (think, block, punish, chip, guard; `react` and the arts kept, so the grades hold):
    血 left 72 71 66 62 55 57 58 → 87 78 70 62 55 44 39, the 320 ms hand 32 41 27 27 21 16 14 → 57 50 32 27 21 11 11 of 60.
    掌心火 moves from 二重 to 三重 (二重 adds the jump instead): the book's 火弹 comes with 古六's 掐诀 (第六回), after the 秘境.
    tests/xinmo locks both (the felt climb on 20 seeds, no 掌心火 before 三重).
  - **邹青松** (气·小, 古五) eased (his jab lighter, the snakes a little): 血 33 → 43, 57 → 60 of 60 won.
  - **九层师兄** (气·大, the 腊八 final): one 金刃 a breath, the breaths shorter (「金刃一道接一道 … 发一道，喘一口」, 第八回), firmer,
    heavier: 血 59 → 44, the 320 ms hand 38 → 17 of 60. **老井** (筑·小): the mirror turns quicker, the strike heavier: 血 40 → 32.
  - **流云剑** (古七 年三) runs a poke that lands on into a thrust (`ai.chain` 0.8, about twice a bout against the bot; 「一剑接着一剑地
    往下走」), its tell 「一招有一招的名字」; **年五's bout** goes for his feet and presses (sweep, run) at dusk.
  - **祁长松** (the final and 切磋): 「他不追，不绕，不跳 … 没往后挪过一寸」 — no jump, run, roll or step back. His final stays the
    book's loss. **接镜**: 马小宝 sends beams, not jabs (an idle hand stood the six on 1 seed of 60).
  - Per realm (story bouts; the book's loss and 今 apart), 血 left / the 320 ms hand: 气·小 61 / 88 % · 气·中 61 / 86 % · 气·大
    53 / 36 % · 筑·小 32 / 53 % (before: 52 / 70 · 61 / 84 · 60 / 54 · 40 / 58). 气·小 → 气·中 is level, not a climb (it was
    inverted): the bot is barely touched by the 大比's openers (何七, 卢方's slick, 马小宝), as the book has them. 筑·小's 老井 keeps
    less 血 than 九层师兄 but the 320 ms hand beat him more often (he was then won by standing through, not by his bar; see 2026-12-21).
  - **小满's hand grows with the book (built 2026-12-11).** `core.js` `ART_FROM` is the one table, move → the 回 whose book first
    gives it him (since 2026-12-21: the 掌心火 from 古六, the 讲堂's 掐诀; 升龙 and 旋风腿 from the first bout; 禹步 · 随风 · 入隙 古七,
    轻身 古八, the eyes 古九 — the 飞剑, 符文, 绝 and 技 rows are gone with them). A level says how far
    the book has read for his hand, `me.book` (an ASCII tag of `READING`, the book's order: g6 = 古6, j2 = 今2); `armsAt` answers "is it on" for the input
    (`read`), the mount (`moveLines`) and the bot. A level with no `me.book` has the whole hand. Four levels have less: 心魔 一重 ·
    二重, 邹青松 (古五) and 今线's 今2 bout (it reads before 古五): no 掌心火 — its motion is the plain 拳 there.
    tests/fighter-arts.test.mjs locks the table against the book
    (`sealRealms`' 剑诀 and 午文), every level against its 回 in both directions, each route a move is pressed by, and the bot.
    Cost, 60 seeds, 200 ms hand 血 left / 320 ms hand wins: 心魔 一重 87 → 77 / 57 → 47, 二重 78 → 70 / 50 → 32 (its mind eased:
    think 620, react 400, block .12, punish .1, so the climb 47 · 32 · 32 · 27 … holds), 邹青松 43 → 48 / 56 → 57, 今线's 68 → 64;
    60 of 60 won in every case, idle 0.

## 今's 聊天 — a phone chat in each 今 (games/jinchat.js, 2026-10-22)

**Word games** (2026-10-27). Every chat but the call with his mum (`ma`, kept: 「是个好例子」) carries a `game` and
plays a classic with the person, the goal on the page (Hanli: 「这个对话小游戏好像不太合理」 · 「AI对话可以对对子, 猜谜语等」 ·
「你不要自己发明这种游戏了」): a **灯谜** under a red lantern (games/jinchat-play.js — answer lists, hints in tiers, four
choices after misses, 跳过; the page judges, never the model; nothing shown before he answers names the answer) or a
**reverse 二十问** (he thinks of one of the 30 animals, they ask from aigames.json `twenty.reverse`, he taps 是 · 不是 ·
不知道; only his 对 is their win): 617 and 黑地里. The book frames each (`setup` narration first, `after` closing lines,
a `me` line his tap). Their bubbles are the model's (银月 her own); the 二十问's questions are rewritten in their voice in one
turn, inside a comment the chat panel drops. The free chat below stays for `ma`.

One module, every chat a row of games.json `jinchat` · `data.chats`; the task's `deal.chat` names it, its `how` says the goal
in the shell's bar. A phone screen (comic: ink outlines, hard shadows, WeChat greens; `call` a video call's bar; `dark` a
black room where only the voices show), 「对方正在输入…」 between bubbles (阿禾 `typing: slow` — types, stops, types).
**The book's lines open it, verbatim** (`open`; `chips` — his own book lines, a tap sends one); **every other bubble of
theirs is Ling's**, as that person: each line he sends goes to her in the game's chat as a hidden `[jinchat]` line with the
chat's facts and goal (jinchat-rules.js turnLine; SKILL.md § 今 chat: no Look, no tool, their message only), through
drawguess-ling.js (the one way to a model turn — no picture). **The rules decide** (jinchat-rules.js outcome): Ling
judges only whether the goal has happened, by one tag, an HTML comment `<!--成-->` (the chat panel drops every `<!-- -->` before it renders, linggen ui MarkdownContent.tsx; the bubbles strip it — the player never sees it); met after he spoke → ★★★ `met`, his `turns` used up → ★
`talked`. Either way the story goes on; it pays the 今 line's 修为 by its minutes, never the 古's (rules/lines.mjs). Never stuck on a model: `&her=stub` answers on the
page, `&chat=off` / no engine / two failed turns play the book's own exchange (`book`) and 「就到这儿」; its ✕ as on every
board. 游戏厅: AI · 聊天 · 今线 (617), and each story row plays its own chat
(`&row=<task>`, arcade-board.js).

| 今 · scene | chat · task | the book | goal (`how`) | turns |
|---|---|---|---|---|
| 今一 · j01-anatomy (end; 先吐 cut at j01-retest) | 六一七 · 别拍 `jin-chat-617` — 老蔡, 眼镜 | 「明天要是又吐了，年级群里的视频就有下集了。」 opens on 老蔡's 「论一个人可以把一千米跑得多么有层次」 and 眼镜's 「学生手册上写着……」 | both promise: at the retest no one films | 5 |
| 今二 · j04-gym (split at 「第四天晚上他妈打来视频」; j04-line's free throws are 砸寨 `faqiu` since 10-22 eve) | 视频 · 碗里是什么 `jin-chat-ma` — 妈, 爸 | 「集训累不累？」…「钱够不够？」 「一个谎，要拿多少个谎去盖？」 | she hangs up without seeing it: no camp, the fare on a gym card, noodles | 5 |
| 今三 · j07-dark (was 黑地十一步) | 黑地里 · 跟着我喘 `jin-chat-dark` — 马小宝 | 「我手麻了……嘴也麻了……我是不是要死了……」 → 「小宝哥。跟着我喘。吐得比吸的长。」 | lead his breath down through the door | 6 |
| 今四 · j09-noise (split at 「快十二点」; 最后一罚 back at j09-final 10-22 eve) | 决赛前夜 · 正在输入 `jin-chat-ahe` — 阿禾 | 「要是真到那一步，我投不进，怎么办？」 → 「那我就记：投不进。」「记下来的，丢不了。」 | he says what he really fears (being watched) | 5 |

The passage after a split (`story_after`) is the book's account, read after the chat. Cost: Ling's whole Lingjing
prompt per line (~9k tokens in, a line or three out); a chat is 3–6 lines ≈ 30–55k tokens; 7–30 s a reply on gpt-6-luna (live 10-22).

## 夺路 — modes, orbs and the mini gate (`dash`, 2026-12-14)

Hanli 2026-12-14, after the chase: 「还是按照几何冲刺做吧, 但要加花样, 你调研一下结合冲刺里面的内容」 · 「可以, 先做这三种」. The
genre's other ways to move, on famidash's numbers (MIT; `games/dash.js` MODES cites each file), our own levels and look:

- **Three modes**, each entered by a jade arch with its sign and left by one back to running (`cube`): 御叶 (`ship` — a leaf: the book flies a sword only after 筑基: hold climbs,
  let go sinks, under famidash's two speed caps; the floor and the roof stop it), 踏云 (`ufo`: each press a small hop), 游丝
  (`wave`: up or down the diagonal at the run's speed; floor, roof or anything touched ends it). A mode stretch is a roofed
  corridor; its things are `s · ss · sss`, `col` (n tiles up from the floor) and `hang` (n down from the roof), laid where the
  runner's middle is on their beat. Speed and gravity gates hold inside it. From running, the wave's gate stands at the top of
  the jump pressed on its beat (it may touch no floor).
- **Two orbs**: the light orb (`pink`, a lower throw than the yellow) and the flip orb (`blue`, turns gravity at the top of the
  jump; what follows hangs from the roof until the next). Each over a pit the jump alone falls in; an orb answers one press.
- **The mini gate** (`mini` … `big`, orange arches): a smaller runner on each mode's mini numbers (the cube jumps lower, the
  wave climbs twice as steep).
- **What may stand where** is one table (`FITS`: the cube, the mini cube, a mode stretch); `problems` names a misfit, a door no
  runner of the mode can thread (too narrow, or out of reach of the one before), a level ending in a mode, a mode on a climb.
- **The bot** searches each mode with its own inputs; in the ship and the wave it steers for the middle of the next door and
  takes, when one does, the input that lives whether its press lands early or late (the human-like hand died at the floor
  otherwise). The 45 levels before play exactly as they did (their bot traces compared step for step).
- **The levels**: the series' row 御风 (`yufeng-1…8`): 石林 (the sword) · 桃瓣 (the light orb) · 随风 (the thread, at slow) · 换气
  (sword and thread) · 轻身 (the cloud) · 窄坡 (the mini gate) · 紫珠 (the flip orb) · 一气 (all of them), graded 练气小成 …
  筑基小成 by tools/series-grade.mjs. Where the book shows each (`series.dash.taught`): the sword and its columns at 讲堂
  (褚先生 comes in on one), the light orb with the orb (j04-dog), the thread at 随风, the cloud at 轻身, the mini gate at
  黑松's 窄坡, the flip orb with the flip gate (01-qianshui).

## 气走经脉 — the breath board (`qimai`, type 躲避障碍)

A proven genre for the breath: **hold-to-rise** (the helicopter game, Jetpack Joyride) — hold and the qi rises, let go and it
sinks, along a channel past rocks, with the heart's kicks and a gold stretch to hold steady. `games/qimai.js` (+ qimai.css,
bots/qimai.js, tests/qimai.test.mjs); one games.json row a level. Two levels, each its story board's own (Hanli 2026-12-09:
「先只保留2个把」): **洗髓** (古二 00-sleep, `sleep-xisui`, 「疼，别喊」) and **恬惔虚无** (古八 09-shijie, `shijie-tiandan`). It
and 夺路 are one type, 躲避障碍 (design.md § 境界).

## 喂饭桶 · 开炉 — the 饭桶's own lottery (no small game)

**Not a small game (Hanli 2026-12-12: 「开炉不算小游戏」):** it is the 饭桶's interface, a lottery, plus the three fixed story pots (`diyilu-niugu`,
`diyilu-tama`, `luobo-rope`; `storyPot`). Its games.json row is marked `not_small_game` (kept only so the story pots have a game): no 游戏厅 sample pot, no 小游戏抽屉 round, no 图谱 game card or count (arcade-catalog.js `listedRow`); it is fed any time on the
储物袋's page once he holds the 饭桶 (古四), the bag paying (no 体力, no cooldown). Until then it was a drawer round and a 游戏厅 sample (2026-12-09).
**第八回's pot, 君臣佐使 (`dabi-junchen`, Hanli 2026-12-13, row 614XRqwZkK):** the fourth fixed story pot, in 09-dabi after the 丹房 lesson (¶8),
before the night the book feeds the 九节聚气方 (¶9). Four places (`deal.story.max_in`, the bundle lays the slots centred on any count), a tray of six with
two lookalikes (plain 黄精 beside the 十年黄精, the thickest 菖蒲 beside the 九节菖蒲); only 十年黄精 + 九节菖蒲 + 茯苓 + 何首乌 pass, a wrong pot is spat back
free with the 黄纸's line (`deal.story.spat`). The pot shows three 三转聚气丹 (`pot.n`) but hands nothing over: its grant is progress alone, the pills
stay the `jiujie` 方子's (fed from 看炉's 十年黄精), so the economy is as it was. Feeding stays unlimited (Hanli 12-13): the pot adds no count.

(`kailu`; Hanli 10-20: 「现在可以, 但东西太少, 以后在扩吧. 装备武器饰品都可以出」): on the 储物袋's page (design.md § 饭桶 · 开炉). Up to three things
and 炉炭 (a piece a 层 of his realm) into the mouth (the steam takes the pot's lean colour), 压盖 on a gold puff lifts the grade a notch, 「咔哒」 and
out it spins: 凡 grey ~70 · 有用 blue ~25 · 珍品 purple ~4 · 逆天 gold ~1 for a plain pot. No cap (Hanli 10-20: 「饭桶就是
什么都出的」): the odds of high things rise smoothly with the pot's 品阶 (its best input) and his realm, and 炉炭 adds to it.
Pity: five 凡 in a row, the next is 有用 or better. Quirks: 3% it spits the pot back, 4% two things. The first of each
thing lands in the 饭桶图鉴 (录). 古七's 方子, three 方子残页 → 回气丹; the book's 火柴 / 顺风溜 are guards, never drops.
**No 灵石 out:** a 珍品 or 逆天 roll with no row of its grade in reach gives a THING — the best of the next grade down
that has one (珍品, 有用, 凡), a whole number of them near the rolled grade's floor and never worth over twice the pot (no farm; `roll` keeps `grade` as
rolled, `shown` is the thing's own); only a pot with nothing in reach at any grade pays 灵石 back, shown 凡/有用, no 「新!」, no 图鉴 entry and no line explaining it (his, the same day: a pot gives good things at some odds and poor ones at others, never a gain every time).
**The pool is the item book:** `withWorth` builds them from items.json
(rules/fantong-roll.mjs `bookRows`): every thing, less fantong.json `never.out` (keys, scrolls, her bell, the book's first feed, 炉炭), the
book's fixed pots and a `story` thing no `book.gates` row lets out; a row's family is its kind's (`kinds`, now one for every items.json kind),
its weight the kind's `weight` times how near its worth stands to what the grade asks. The 饭桶-only things carry `only: 'fantong'` on their item
and their weights in `book.only`; the humblest of them is what a pot with nothing in reach gives — it never gives 灵石. `odds.glimpse` (0.02):
a roll may give ONE thing past the pot's reach (`worth.reach_level`), from a 卷 not yet open, its worth still near what the grade asks.
**Junk in, junk out (the five rules).** No floor lifts a poor pot (`kailu.grades.*.floor_ls` 0; the master's `economy.kailu_floor` 0 with
them). A pot is held to five rules (tests/fantong.test.mjs, twelve sample pots × no fuel / the most fuel, the whole book): 1. none gives back over 1.00
of what went in; 2. the mean of the 24 is 0.75–0.95; 3. none under 0.55; 4. more fuel never lowers 珍品+逆天, and at the most it is ≥ 1.5× none;
5. a 二阶 or 三阶 pot gives a thing of the tier above 5–20% of the time (a 三阶 pot's step is to the 仙丹 alone, on the whole book — in 卷一 it reads 0; a gear pot stays with gear).
The 九转筑基丹 is the story's, one of a kind (`story: true`, granted at wm-luobo; Hanli 2026-11-12: 「九转筑基丹应该是剧情物品吧」): in no pool, no gate row.
**It eats 炉炭.** The pot's input is a count of 炉炭 (`lutan`, a treasure with `effect.kailu: 'fuel'`; sold where pills are, a price class
of its own: 4 minutes of income, 10 灵石 at level 1) taken from the 储物袋 and burnt with the pot. A piece lifts the pot and counts in its worth as 10 灵石
(fantong.json `fuel.stones`); the most a pot takes is his 层 count (`fuel.per_layer` 1, at least `min` 1). Look carries `fuel` { item, name, art, max, have,
stones }; the verb is `feed --ids=… --fuel=n`. 方子 ask a count of pieces (`recipes.list[].fuel`).
The pot never gives 炉炭 (`never.out`) and never takes it as a thing (`why.fuel`).
All data: fantong.json (rows, tiers, odds); rules/fantong.mjs (on a save) and
rules/fantong-roll.mjs (pure); the Phaser play tools/kailu/ → games/kailu/; the pane fantong-kailu.js.

## AI games (the model talks; the rules hold the secret and the score; no card)

对对子 (the 讲堂's game) was removed 2026-12-14 (design.md § AI mini-games); the 聊天's couplet rounds stay; the reverse 二十问 is a 今's 聊天 game (above).

- **画猜 · 你画我猜** — prototype 10-16 (`drawguess`, group AI · 试作; Hanli: 「玩家画AI猜, 试一下吧」); in the story 10-19 (below).
  A word from 卷一 (弓 鹿 狐狸 饼 盆 白菜 鸡 葫芦 剑 山 月亮 灯), 60 s, an ink brush on rice paper; 笔 / 擦 (an eraser, its ring
  the size it rubs; Hanli: 「给个橡皮擦工具吧, 撤一笔没啥用」) · 清空. A rub is a paper change: the next look sends it.
  When the hand rests 2.5 s, or on 画好了, the paper (448 px PNG) goes to Ling through the engine's chat
  `images`; she answers a line zh + en and a 猜 line; the page checks the 猜 word against the word's
  spellings (games.json `data.words`) — never the model's say. One look out at a time, four a round.
  A blind model: the engine's vision gate refuses the first look (a blank sheet, her opening line), and
  the game says so and doesn't start (live: deepseek-flash, refused in 0.4 s, no tokens). Live 10-16 on
  gpt-6-luna, scripted strokes, 17 rounds at 1440 (mouse, zh and en) and 390 (touch): 11 won (弓 · 灯 ×3 ·
  鹿 · 月亮 ×2 · 山 · 盆 · 鸡 · 剑; 5 at the first look), lost 饼 ×2 (a circle with dots read as a smiling
  face), 白菜 ×2 (a leaf), 葫芦 (a snowman), 狐狸 (a table); 29 looks, 2.0–8.6 s, median 3.5 s.
  **Cost:** ~8.7k prompt tokens a look (Ling's lingjing prompt and 40 tools; the picture ~250), ~20–80
  out, none cached on this path; her opening look once a page; a typical round of two looks ~17.5k,
  at most four ~35k. A trimmed agent for small AI games would cut most of it (an engine question).
  - **猜者 灵 / 银月** (Hanli: 「游戏里可以让yinyue猜」): a switch over the paper. 银月 guesses as her guest turn at
    Lingjing's table (`place.yinyue`: Voice · AppTool · Story — no memory tools, no capture nudge in a skill
    session), her proud 妖王 voice, her lines on the paper only, in the same throwaway round session (deleted at
    round end; its folder is gone from disk, so no scan or dream sees it). Gated as in the world: until the save
    has met her the engine answers `absent` and runs no turn — 「还没遇见银月。」 (`unavailable`, pet off:
    「银月不在。」). Her prompt here is lighter than Ling's (~7.9k chars + 3 tools vs 18.4k + 40 tools).
    **Unverified:** her guesses, tokens and latency — the live save has not met her (10-16); measure once a save
    reaches 00-yinyue. Her lines in the right-hand chat as hers wait on an engine change (chat-bridge
    `addMessage` takes no agent; the embed shows it as the assistant) — Hanli's call.
  - **In the story (10-19; Hanli: 「ai游戏放到游戏中吧, 还挺好玩的. 但要结合剧情」, 「秘境里也放一个. AI猜都是Yinyue猜」,
    「秘境里可以有随机游戏」, 「AI猜画可以多放几个地方」).** The guesser is always 银月, in her 妖王 voice (the code hands
    her the picture and one line of where they are, `data.context`; her words are hers). No opening look in the
    story (a look is ~8.7k tokens): the first guess says whether the model can see. **Every look is a turn in
    the game's own chat (10-19):** 「@银月 我画了一样东西，你猜是什么？」 with the picture (`/api/chat` `images`),
    her reply in the chat as hers and in the paper's bubble; no throwaway session, so a look never restates
    her earlier guesses. A 测试存档 has that chat too, bound to its save (SKILL.md `session-params`);
    `&her=stub` answers on the page (a marked miss, then the word), `&chat=off` (the crawlers) asks no one.
    The 游戏厅's 试玩 of 画猜 opens the game page itself (`index.html?save=arcade-drawguess&seed=ji-home&board=drawguess`,
    arcade-board.js) with the board on the stage and the chat beside it; the old side panel is gone.
    - **第六回 · 家信 · 画给娘看** (wm-jiaxin, task `jiaxin-letter`, was 写信 · 擦了又写): 娘 cannot read, so beside
      three of the letter's own lines he draws — 「盆可以收起来了，十七个都收。」 a basin · 「给我爹买一副护膝，狗皮的。」
      爹's bow · 「我在这里很好。」 the moon over the mountain (games.json drawguess `sets.jiaxin`). She is out that
      night (the 火锅) — and now so in the save too: asleep in the 木牌 since 00-xiuxian, she wakes on wm-laoyin
      `final` and sleeps again on wm-jiaxin `rest` (else the engine would answer `absent`). A line counts once she names it; three looks a line, then it is written in words only and
      the next line comes — no fail. Grade all · some · none (灵石 by rank, `boards`, after 入门). She cannot
      be asked (blind model, no engine, a 测试存档): 「就写字吧」 writes it in words (`written`, plain). ≤ 9 looks ≈ 78k
      tokens, a typical letter 4–5 looks ≈ 40k. The book's passage untouched; 孙二狗's 恩仇簿 line kept.
    - **Where she is awake (10-19, Hanli: 「平时和剧情对齐, 只有在小游戏里需要时醒着」):** as the book has it —
      asleep in the 木牌 from 00-xiuxian through 卷一, out the 家信 night (wm-laoyin `final` → wm-jiaxin `rest`) —
      and (until 2026-12-15, when 画猜 and 聊天 went and this hold with them) for the round of a board that declared `needs: "her"` (tasks 家信 · 本王考考你). Those are offered from the 木牌; the round's start holds her out
      (`hergame --hold=1 --task=<id>`, rules/hergame.mjs: `companion.awake` written, 5 min TTL, each round renews),
      its end lets her go. The 游戏厅's 画猜 with her as the guesser holds as `arcade:drawguess` (presence only).
    - **本王考考你** (rules/kao.mjs, task `benwang-kao`): a 小游戏抽屉 round, after 入门, while she is beside him (the 木牌 too).
      The word is the rules', one of games.json drawguess `met` the save has met (饼 · 木牌 · 鹿 · 饭桶 · 牙签 · 名牌 · 火锅 · 镜子 ·
      狰 · 犰狳 · 鯥 · 筑基丹, each open after its scene or with its beast; 名牌 and 筑基丹 added in the realm pass, stage two: two of the
      story's clues no game showed), never twice a day, a word never cleared first. A word's first
      clear pays the small-game 灵石 by its looks (fewer looks, a higher rank: balance.json `boards`), a word cleared before
      the same (design.md § Pay). `kao miss` ends the round unwon. ≤ 3 looks a round ≈ 26k tokens.
  - **画符 (idea, not built):** draw a talisman the book teaches (五雷符 …) stroke by stroke in its order;
    the page checks order and shape from the strokes themselves (no model), Ling only says how it looks.

## 手势斗法 — one grammar for every hand move (Hanli 10-21: 「OK, 你写进文档, 然后可以开始做了」)

His ask: 「不只是剑诀往前戳, 一些手势都可以类似处理, 往前拍或者戳就是攻击. 复杂手印, 结成就自动攻击. 设计一下. 看怎么好玩.」
**The shape picks the move; the motion throws it.** Camera only — without one nothing is offered and the game plays as before.

**Three tiers**
| Tier | How | Moves |
|---|---|---|
| 小招 | a shape, then a push (掌, 拳) or a jab (指) toward the lens | 剑诀 + 戳 → 飞剑 (one beast, fast) · 单剑指 + 戳 → 点穴 (freezes one a few seconds) · 推掌 + 推 → 掌风 (pushes a row back) · 拳 + 推 → 拳劲 (a ground slam, stuns those near) |
| 法术 (五法, the book's 第六回) | pinch the 文 → close into a fist (扣, the spell held) → push the palm forward (拍) to release | 火弹 午文 · 冰锥 子文 · 金刃 酉文 · 木藤 卯文 · 土墙 玉清诀; a held spell leaks and fades (the book: 扣得久了，自己就散了) |
| 大招 | a sequence of seals; it fires itself the moment the last seal forms — no push | two seals: 两印 · 火蛋 申 → 午 · 缚斩 卯 → 酉 · 既济 子 → 午; three: 三印 · 火蛋 剑 → 申 → 午 (the four-seal 火蛋 until 2026-12-10; § 结印 · 手印阶梯) |

**What makes it play**
1. **No aiming, a direction.** The target is picked (the beast he tapped, else the nearest); the hand's place in the frame picks the lane — push on the left, the left lane. Never a crosshair (tried 10-21: too hard).
2. **灵力, not only a cooldown.** One 丹田 bar: 小招 cheap, 法术 mid, 大招 dear; it refills slowly, so the hand rests most of the time (his 10-21 rule: 「让用户大部分时间在休息」). A 大妖 stepping out fills it and lights the button (「手印攻击高, 可以引导玩家用于打boss」); small beasts are the cards' and towers' job.
3. **五行 combos (the book's 第六回).** 木藤 roots, then 金刃 cuts for double (「木藤不伤人，缠人，缠住了，才轮得到别的」); 冰锥 into 火弹 bursts into white steam over an area; the counter element (木得金而伐 …) hits harder.
4. **Two hands, two held spells (Mac, the book's 10-09 canon — 小满's edge).** Left fist holds 火, right holds 冰, push both: 双法. 卷二.
5. **Feel.** The move leaves 小满's hand the instant of the push; a held fist glows its element (拳心透红是火，透白是金，透青是木，透一点墨色是水，透黄是土); the ink hand in the hint glows with it.

**Order with the book:** before 古六 the 小招 only, learned from the hint; 古六's 讲堂 teaches the 文, the 扣 and the five 法术 one by one; after it the 五法 and combos; two-hand 双法 in 卷二. Each move is data (`moves`: shape, motion, cost, effect, `from` gate).

**One move a level (Hanli 2026-12-10: 「手印, 在每个小游戏, 每次施法用固定的一个吧」) — the 11-21 turns are retired.** From 2026-11-21 to 2026-12-10 the 塔防 docks' prompt took turns among the learned seals (「老师教过其他手印后, 就换着用, 每个手印都在游戏里用到」; helper.js `askRing`, fed `learned` by mastery.js). Now each level names its one move, `cast`, and the dock asks for it every cast; 「每个手印都在游戏里用到」 is held across the levels instead (every 文 of the 印谱 is some level's cast). The 印谱 reaches a board only as strength (`bonus`). § 结印 · 手印阶梯.

**First:** 法术试炼 in the 游戏厅 — every tier, 扣 then 拍, the combos, the 灵力 bar — for his hands; then 守墙关 and the 古六 lesson take what passes.

### Built (10-21): the engine and 法术试炼

- **法术试炼** (`doufa`, 游戏厅 only): `tupu.html?dev=1&game=doufa`. Beasts (守墙关's art) walk down three lanes toward 小满;
  合窳 steps out at 40 s and fills the 灵力; 90 s, stars at 6 · 12 · 18 down; nothing lost when one gets by (a trial). Tap a
  beast to aim at it. The legend under the field lists every move by tier with its cost. Camera only; no camera picture —
  the hand hint (the held fist glows its element). Field numbers: levels/doufa.json; moves: jieyin.json `doufa`.
- **The engine** — games/jieyin/duel.js (pure), for 守墙关 and the 古六 lesson:
  - `duelStart(kit, { set })` · `duelStep(state, { world, image, handed, aspect, t }, dtMs, kit)` → `{ state, events, held }` ·
    `duelFill(state, kit, n | 'boss')` · `strike(cast, beast, kit, now)` · `laneOf(imageHand, kit)`.
  - **The cast event (stable):** `{ type: 'cast', tier: 'xiao' | 'fa' | 'da', move, element?, hand, lane, laneIndex, cost,
    heldMs?, left? }` — move: 小招 `feijian` · `dianxue` · `zhangfeng` · `quanjin`; 法术 `huodan` · `bingzhui` · `jinren` ·
    `muteng` · `tuqiang`; 大招 `huodan4`. `hand` 'Left' | 'Right' (the player's own) or '#i'; `lane` 'left' | 'middle' |
    'right' — the hand's third of the frame, mirrored; `heldMs` / `left` a 法术's time in the fist and what had not leaked.
    Others: `wen` · `kou` · `fade` · `drop` (spell, hand), `dry` (tier, move, hand — not enough 灵力, nothing happens; a
    法术 pays at the 扣), `seal` (the 大招's steps). The target is the game's: the beast tapped, else the nearest in `lane`.
  - **strike(cast, beast { element, status }, kit, now)** → `{ dmg, mult, counter, combo, status: { name: untilMs }, lane,
    push, near, wall, show, clear }` — the effect (jieyin.json `doufa.effects`), a combo (`doufa.combos`: 缠而后伐 — 金刃 on
    a rooted beast ×2; 冰火成雾 — 火弹 on a chilled one, steam over its lane) and the counter element (`counter.beats`,
    ×1.5). The game applies it (field.js `applyCast` is the trial's).
  - **The motion:** games/jieyin/motion.js (moved from zhidian/poke.js, which re-exports it): the hand's picture size jumping
    ≥ ×1.12 over its smallest in 300 ms = a thrust; jab or push by the shape (`doufa.thrust`); drift and tremble stay
    silent. 法术's release is that push (`spells.knobs.release` push; open — the first cut — a switch).
  - **hint.js `held`** (spell.js `heldAt`): a fist holding a spell glows in the drawn palm.
- **Tested:** tests/game-doufa.test.mjs (push vs jab vs drift vs tremble, every 小招, 文 → 扣 → push for the five, fade,
  lanes, the 大招 with stray seals, 灵力 dry / refill / boss, combos and the counter, the field) — synthetic hands; real
  camera play is Hanli's.

## 结印 — hand seals at the camera (10-21)

**2026-12-15:** Before 入门, tower boards offer no hand seals, camera, dock or lead line; after it their existing rules apply.

Hanli 10-21: 「做一个测试一下, 好玩的话, 可以在守墙里面, 让用户结印发火弹帮忙打怪」, then 「很好玩啊」「可以作为lingjing的一个亮点」
「放进去」 — in 卷一's launch scope. Two homes: the 游戏厅 prototype (`jieyin`, group 主力, type 结印) and **守墙关's helper**
(below). The player makes 掐诀 seals at the camera; **剑诀 · 申文 · 午文** in order cast a
火蛋 at the boar (three seals since 2026-12-10, the 推掌 before them dropped; 推掌 · 剑诀 · 申文 · 午文 before) (three drive it off); a wrong seal held = 走火 (a charred egg pops, back to the first seal; stars count
走火). Level 2 is the shape of 古六's 讲堂 teaching level (one seal at a time, 褚先生's line for each, a wrong one only
tried again).

- **Seeing:** MediaPipe Hand Landmarker on the device (vendor/mediapipe/, VENDOR.md; 0.10.35 — 1.x phones metrics home).
  The camera opens only on 开始 and is stopped (its tracks) on pause, end and leave.
- **Judging:** rules, not a model — worlds/jiuding/levels/jieyin.json `seals` (straight / folded fingers, thumb tip on a
  fingertip, two points apart) and `judge` (thresholds; a seal counts held 0.3 s, a wrong one is 走火 only held 0.6 s).
  The seals are the 古六 canon that the points can see: 午 (middle tip, 火), 巳 (index tip), 申 (little tip), 剑诀, 推掌.
  Left out: 子文 / 雷局 (the thumb hidden behind the fingers) and 合十 (two hands occluding).
- **No camera** (none, denied, no WebGL, the model fails): 结印 is not offered — one line, and the game leaves
  (Hanli 10-21: 「没摄像头时, 就不用用户结印帮打, 游戏像现在这样打就OK」). No tap stand-in.
- **Reusable:** games/jieyin/eye.js (`available` · `loadModel` · `openEye`), judge.js, sequence.js (`sequence` | `one`),
  pose.js (each seal's icon from its rule). 守墙关 later: `available()` false → no 结印 button at all.
- **The library (10-21 later, Hanli: 「可以多设计一些"印", mac上可以用双手, iPhone只有单手」):** 17 seals, each `hands: 1 | 2`.
  One-hand (12): 推掌 · 剑诀 · 巳 · 午 · 申 · 未 (fingertips) · 卯 (index middle joint, 木) · 玉清诀 (middle finger's middle joint,
  土) · 酉 (little finger's top joint, 金) · 子 (ring root, 水) — the 古六 掐诀 canon, a joint judged by `nearest` (the thumb on
  THIS joint, not its neighbour 2 cm away) · 单剑指 · 犄角诀. Two-hand, a Mac's (5): 离火印 (thumbs and index tips touching, a
  triangle, palms apart) · 双掌 · 双剑 (side by side, level, apart) · 承剑 (a flat palm, a 剑诀 upright above it) · 天地印 (palms
  stacked, a gap) — none interlocked; each hand's shape on its own points, how they stand on the picture (`between`).
  Device sets (data `sets`): coarse pointer + small screen → one-hand seals only, else both; every move a sequence per set
  (the 火蛋: phone 推掌 · 剑诀 · 申文 · 午文, Mac 双掌 · 承剑 · 离火印 · 午文). `lv=3` 试印 tries every seal the device may make.
  Left out: a fist / 雷局 (the thumb's depth reads poorly), 合十 and interlocked fingers (hands hide each other).
- **No camera picture (10-21, Hanli: 「最好不显示摄像头…手部动作的提示」):** the video only feeds the model. The hand hint
  (games/jieyin/hint.js `handHint(container, { lang, size, seals, knobs })` · `update({ image, aspect, target, progress, right })` ·
  `fizzle()` · `destroy()`) draws the tracked hands in ink where the camera sees them (mirrored), lights an edge a hand nears,
  says which edge a lost hand left by, too far / too near, both hands for a two-hand seal; the seal to make beside it, the hold
  ring round the drawn hand. Compact in a corner (守墙关), large for teaching. Knobs: jieyin.json `hint`.
- **Power (10-21, Hanli: 「好，加上」):** the model at most 15 fps, the camera asked for 320×240 (ideal), 1 hand on a phone, 2 on a
  Mac only when the sequence has a two-hand seal (jieyin.json `eye`, sets.js `eyeFor`; a game may ask for more fps — 隔空指点's
  poke). Measured on 9527 (M2 Max, a synthetic canvas the detector finds no hand on, so the palm detector runs every frame):
  ≈8.3 ms a frame on GPU and ≈22 ms on CPU, the same at 640×480 / 2 hands and 320×240 / 1 hand — the model scales every frame to
  its own input size. The saving is the rate (≈30 → 15 runs a second: about half the model's time) and the smaller capture.
- **In the story — 古六's 讲堂** (Hanli 10-21: 「古6教学结手印那里可以做教学关卡」, 结印 in 卷一 「放进去」): wm-qianye's
  board `qianye-qiajue` declares an `alt` (tasks/h08.json; design.md § A board's other way): where the device has a
  camera it plays level `jiangtang` — the first day's seals in the passage's order (推掌 · 巳 · 午 · 申 · 剑诀, each
  hint 褚先生's line; a miss only tried again), then the four once (`cast`, `forgive`: no 走火) and a 火蛋 into 砸寨's
  straw dummy in the 讲堂 (`art`). One-hand only and the book's, so the same on a phone and a Mac. The hand hint
  large (no camera picture). No camera → 砸寨 · 讲堂试法 as before. Same task id either way: the grade (the alt's
  `deal.grades`, stars → tight · loose), marks, 修为 and the way on are one beat. Stars from misses (★3 none, ★2 ≤3).
  Never a dead end (Hanli 10-21: 「用户结印失败, 或者不愿意使用摄像头…也能正常完成, 不会影响剧情推进」): the camera
  refused or failing after the board was chosen → the game leaves (`unable`) and the page deals 讲堂试法 in its place;
  three misses → a 「改用「讲堂试法」」 button does the same (`instead`); and its ✕ as on every scene board (a skip
  pays nothing). caps.js `fallBack`.
- **Which hand, which way (10-21, Hanli on his camera: 「需要转动一下手才能识别. 需要提示用户一下」; 「告诉玩家, 用左手还是
  右手, 手掌朝自己还是摄像头」):** every one-hand seal names its hand (`hand: "right"`, the left accepted unless `handOnly`);
  hint.js `facingLine` says it in plain words — 「用右手（左手也行），掌心朝摄像头，手指朝上」 (掌心朝自己（手背朝摄像头） ·
  手侧过来，小指朝摄像头) — under the icon in every hint (守墙关, 守家, 游戏厅, 讲堂), and the icon is that hand seen from the
  player's side. The turn cue says exactly what to do (掌心转向摄像头 · 换右手 for a `handOnly` seal). The 讲堂 shows the line
  before each seal (`.jy-face`), turns him at 0.4 s (`turnMs`), and after 3 s without the seal a turning icon 「转一转手」
  (`demoMs`). The judge widened a little (`ext` 1.2 → 1.15, `near` 0.35 → 0.4); every seal still only itself.
- **After Hanli's camera test (10-21: 「单手的识别准确率高一些. 但要旋转一下手…双手的需要标注左右手」):** every seal (each part of a
  two-hand one) declares `face` (palm / edge / back to the lens) and `up`; its icon is drawn that way, mirrored as the player sees,
  with a facing line under it; judge.js `facingOf` reads it live (palm normal + MediaPipe's handedness, swapped back:
  `orient.handedSwap`) and the hand hint asks a hand turned otherwise to turn (brush arrow, 「手转一下」, after `orient.turnMs`) —
  only while the shape is not yet made (the judge itself reads any facing). Two-hand seals are labelled 左手 / 右手 (icons,
  how-lines, hint); `sides.either` true (either way round) for all five, fixed sides a data switch. Every Mac step takes its
  one-hand stand-in (`judge.also`), so one hand casts every move; the Mac 火蛋 双掌 · 双剑 · 申文 · 离火印 (Hanli: 「双手版离火印挺酷.
  双剑也不错」; both widened). A stronger two-hand cast (离火印 finish: a bigger 火蛋; 双剑: two swords) is the move's `bonus.on`,
  off pending his call.
- **掐 · 扣 · 松 (10-21, 古六's 第三天):** games/jieyin/spell.js — a spell's 文 pinched, the fist closed over it holds it (any fist;
  `spells.kou`), the hand opened casts it (`cast` event with the spell id); held past `fadeMs` (8 s) it leaks away; one hand holds
  one. 五行 `moves.wuxing`: 火弹 午 · 冰锥 子 · 金刃 酉 · 木藤 卯 · 土墙 玉清; `moves.feijian`: 剑诀 alone. The fist glows the spell's
  colour in the hand hint (`held`). What a spell does and how it looks: § One spell, one place.
- **Tested:** the judge on synthetic hands (pose.js), not recorded ones; real-camera recognition is Hanli's to try.

### 手印阶梯 — one cast a level, climbing to three seals 【已建 2026-12-10】

Hanli 2026-12-10: 「手印, 在每个小游戏, 每次施法用固定的一个吧」 · 「结印, 可以逐步增加复杂度, 后面可以结2到3个手印出一个法术」 ·
「每次结手印时, 告诉玩家顺序, 和结果」 · 「最多3个, 最后一, 两关」 · 「大部分时间1个, 2个的少数, 3个的偶尔」 · 「手印越复杂, 法术越强大,
对应要打的妖也相应的强大」. Design: ~/.cache/linggen-tasks/lingjing-realm/design.md § 2.

- **One move a level, `cast`.** A 守家 row (games.json), a 守墙关 level and a 撒豆布阵 level name the one move their dock asks for;
  games/jieyin/cast.js `castOf` · `castRows` is the one resolver (the hosts' mounts and the 图谱's `sealsOf` both call it). A
  story level that names none offers none (今线); a board off the story that names none, and a layout laid over a row (兽潮
  nights, 秘境 rooms: `overCast`), cast the host's own `cast`, 飞剑. A cast behind 古六's 掐诀 that the save cannot make yet
  gives way to 飞剑 (`castRows`' `open`): never no dock where a level has one. The 11-21 turns among the learned seals are gone.
- **The ladder** (49 levels): one seal 36, two 8, three 5 — 守家 18 / 3 / 2, 守墙关 10 / 3 / 2, 撒豆布阵 8 / 2 / 1 (守火 · 雪夜柴垛 ·
  泗水路 offer none since stage two: `jieyin: false`, see § 结印 in 守家). The 大招:
  两印 · 火蛋 申 → 午, 缚斩 卯 → 酉 (a Mac: 卯 → 承剑), 既济 子 → 午, 三印 · 火蛋 剑 → 申 → 午 (a Mac: 双剑 → 申 → 离火印). A one-seal
  cast is a 小招 or a 法术; 拳劲 stands where design § 2.3 put 掌风 (掌风 does nothing to a 大妖 or a 头目: power 0, no push on one).
- **A stronger beast for a longer cast.** The 大妖, 头目 or elite of a 2-seal level ×1.25, a 3-seal level ×1.5; a 头目 (the
  大妖 row made smaller, `leader`) where a 守墙关 level had no 大妖 for its dock, and as a 撒豆布阵 boss row; from the kit's beasts
  only. The lock asks more than the line's one-seal MEAN, not more than every one-seal level: 守家's story 缚斩 (688) and
  三印 (1140) stand under 1325–1710 one-seal elites, 撒豆布阵's 定风 (735) under 守灶台 (960). Held below the rule, with the
  numbers, in the lock's `HELD`: 黑松岭 (撒豆布阵, ×1.05 — at ×1.25 a first-time human won 11/40, its bar 18). 丹房看炉 left it in
  stage two: its elite ×4 (619 against the one-seal mean 581; the human hand 19/20).
- **Told and guided** (jieyin/helper.js `planOf`, the one read of a cast's steps): the ready card shows every seal in order
  with arrows and the spell's name; the dock reads 「这一关结印：两印 · 火蛋（申 → 午）」, marks each step 「第 1 印，共 2 印」,
  says each seal as it lands (「申——」), a wrong one 「走火——从申再来」, and a made 大招 「两印成 · 火蛋！」. A spell seen the first
  time on a device gets 「新法术：…」 for 3 s.
- **Locks:** tests/jieyin-ladder.test.mjs (one cast, ≤ 3 seals, ≥ 60% one seal, ≤ 30% two, three only at a line's last two,
  each seal open at the level's realm, every 文 of the 印谱 cast somewhere, the 2/3-seal targets stronger, 今线 none) ·
  game-jieyin-helper-ux.test.mjs (the told lines ≤ 20 字, only `planOf` reads a cast's shapes) · game-jieyin-turns.test.mjs.

### One spell, one place (2026-12-06; Hanli: 「每个手印会出相应的法术, 打到靶子有法术特效和破坏力. 这个特效和破坏力要和塔防里应用时的一致」 · 「可以，按守墙关的比例统一」)

games/jieyin/spellbook.js is the one place a 结印 spell is decided: each move's `power` (in 飞剑s, 守墙关's ratios), its
`shape` (one · spear · row · ring, with width / radius / splash), its holds (`root` s, `slow` × for `for` s, `push` px), its
element and 五行相克 (`COUNTER`, ×1.5), and its `look` (flight kind, sprite, tint, size, flight time, burst, what stays).
A board keeps only a `unit` — what one power is worth there — and its own pacing (when, rest, bossMul, elites, caps):

| Board | unit | reads it with |
|---|---|---|
| 守墙关 | 320 (the reference) | shouqiang/core.js spellLands · `struck` + `spellOn` |
| 守家 | 120 (`hosts.shoulu.unit`) | shoulu/core.js landJieyin |
| 撒豆布阵 | 4 / 3 s of the squad's attack (`jieyinUnit` simple / full) | sadoushou/core.js castJieyin |
| 撒豆冲关 (兽潮 from 筑基) | 0.12 of the end beast's life, at most 0.3, struck by the soldiers' doubled blows (`jieyin.share` · `cap` · `mul`) | sadou/core.js castJieyin |
| 法术试炼 | 1.6 hits (`doufa.unit`); a status lasts the spell's seconds | jieyin/duel.js strike |
| 师父传印's dummy | 320 × his mastery | jieyin/lesson-range.js `hitOf` |

The look is drawn from the same row everywhere: jieyin/fx-canvas.js `drawSpell` on a 2D canvas (守家, the dummy), the three
Phaser boards from `lookOf` (their bundles keep jieyin/*.js outside, so they read the live file). The lock:
tests/jieyin-one-spell.test.mjs — no host row or code holds a spell's number or look again, and each board's hit is power ×
its unit.

### 师父传印 — the master's seal a week, the 印谱, mastery (2026-11-11; Hanli 11-10: 「结印是亮点」 · 「可以，按这个做」)

褚先生 (the 讲堂's, no new person) passes on ONE hand seal a week (since 2026-12-16 the story opens it: the 讲堂's boards stand only after 古六's 讲堂三日, `wm-qianye`; 观里的事 dealt them before) — seven real days after the last learned, and only a seal whose spell he has met (the kits' own `from` marks) — in three steps: 看 (his demonstration), 跟 (each gesture confirmed), 考 (the whole seal against the clock). Learned seals live in the save's `seals.book` (id, when, `hp` mastery in half-points); a save from before has none and reads the story's own 讲堂 lesson (`qiajue-*` marks) as 飞剑 · 火弹 learned at 生, undated. A daily drill (two or three learned seals chained) is another deal of 讲堂早课; the lesson stands `first` while due. Both are boards (`chuanyin-lesson` / `-drill`, tasks/happenings.json) paid in small games (`own`: 3 and 1, in place of the board's minutes). **No camera is a hard rule**: with none, a refusal, a failing model or the player's own switch off, 看 plays the same demonstration and 跟 · 考 · the chain are tapping the gesture figures in order against the clock — same pay, mastery at half a camera cast (`cast.hands` 2 · `cast.tap` 1); a camera failing mid-way switches to taps in place. Mastery 生 · 熟 (8 hp, +10%) · 精 (24 hp, +20%; 12 · 36 until 2026-11-13 — decided for Hanli on the week's rhythm: a seal a week and one drill a morning, so a camera player who drills every other morning is 熟 about when the next seal comes, 8 days, was 17; 精 47 days, was 76; daily 4 · 21, was 8 · 36; taps daily 11 · 51, was 21 · 80 — medians over the six seals, a drill of two or three) — all in worlds/jiuding/chuanyin.json — lends a seal's spell its strength where 守家 · 守墙关 · 撒豆布阵 resolve it (a factor 1 where none is given, so the proof bots and every old level resolve as before). The 印谱 is a pane of the 储物袋 (the phone's sheet), and a button on the lesson's card; the card drawn in code (words and the seal's figures only) can be shared, copied or saved, and sharing it is the day's 传音. **What the 塔防 docks ask for is the level's, not the book's (2026-12-10; the 2026-11-21 turns among the learned seals are retired, § 结印 · 手印阶梯).** The book reaches a board as `bonus` alone (mastery.js `masteryFor`, the one read); the phone page also deals a story board the story's marks, the rules' book's `marks` (games/phone/host.js `dealOf`), so its moves are gated there as on the Mac. Rules: rules/seals.mjs; games: games/jieyin/lesson.js · flow.js · mastery.js · seal-share.js; the page: seals-page.js.

**The dummy (2026-12-06; Hanli: 「结印课堂, 最好能有个靶子打一下, 现在只有手印」):** the lesson, the drill and the errand's step show
the 讲堂's straw dummy under the master's line (jieyin/lesson-range.js), 小满 casting at it. A seal made whole strikes it with
its spell — at the end of 跟, at the 考 passed, at each seal of a drill's chain — the 塔防 boards' look (fx-canvas.js) and
number (power × 320 × his mastery: 飞剑 320, 火弹 420, 冰锥 380, 金刃 200, 土墙 80; 木藤 roots 3 s, no number). The holds show as
chips (定身 · 减速 · 击退). At 0 (chuanyin.json `target.hp` 1000) it falls (dummy-down.webp), and is stood up whole after
`standMs`; a hit shows dummy-hit.webp (both local FLUX, edits of 砸寨's dummy.webp). A wrong tap, or a wrong seal held in a
timed step, is a 走火 at 小满's hand (fizzle.webp), the dummy untouched; a time out casts nothing. Tapping is the same as the
camera. It only shows: flow.js never waits on it, and a failure in it leaves the steps as they are.

### 结印 in 守墙关 — spells for the 大妖 (§ 手势斗法)

Hanli 10-21, in order: 「放进去」 · 「最好不显示摄像头」 · 「别让用户太累」 · 「加一个手势的冷却, 让用户大部分时间在休息」 ·
「不然打小怪, 结手印太频繁很累」 · 「手印攻击高, 可以引导玩家用于打boss」 · 「古6是系统学习, 前面可以出现简单的, 比如剑诀」 ·
隔空指点 「很不错, 加进去」.

- **Only for the 大妖** (shouqiang.json `jieyin.when`: boss | elite | always; boss). Ordinary waves are the cards' and
  talismans' job: the 结印 button is hidden. A 大妖 steps out → the button appears, calls (big, pulsing) and 小满 says
  `say` (「大妖来了——结印！」, plus 「它属土，木藤克它。」 when a move here overcomes its element). The 大妖 falls → dark,
  camera off; the next one asks for a tap again. Levels with a 大妖 today: 山门 (L1, wave 10) and 药园 L4 (wave 7) —
  the 兽潮 nights and the story's 药园巡夜 have none, so no 结印 there until a boss or an `elite` is marked in data.
- **Rest most of the time:** `cool` 10 s of game time between spells (and 灵力, below). While resting the hint steps away (nothing asks
  for the hand), the button wears an ash ring burning down and reads 「歇一歇」, the camera idles at 15 fps; ready → the
  hint is back, the button glows, 小满 says 「好了，结印！」. Ready with no hand raised for `idle` 60 s → the camera closes.
- **The moves** are 手势斗法's (games/jieyin/duel.js reads the hands — shape + thrust, 文 → 扣 → 推, the 大招's seals,
  灵力; its cast event's `move` is the row id); `jieyin.moves` holds only which move and its gate — what each does is the
  spellbook's (§ One spell, one place), and 守墙关's numbers are its reference (unit 320):
  - **小招** (from the start): 飞剑 剑诀+戳 one beast 320 · 点穴 单剑指+戳 holds one 3 s · 掌风 推掌+推 pushes a row back
    110 px · 拳劲 拳+推 140 round it and a 1.5 s stun. First time on a device: 「比个剑诀，飞剑就出去」 (localStorage).
    The eye runs at `armedFps` 30 only while a 小招 is armed (eye.js `setFps`), else 15.
  - **法术** (after 古六): 火弹 矛 420 + ½ down its line · 冰锥 针 380 + slow · 金刃 镰 a row 200 + slow · 木藤 绳 holds 3 s,
    no damage · 土墙 墙 pushes back 120 px + 80.
  - **大招** (after 古六): 两印 · 火蛋 560 round it (110), 0.5 splash · 缚斩 holds one 2 s, then 480, ×1.5 on one already held · 既济 320 round it (140), a 0.5 slow 3 s · 三印 · 火蛋 700 round it (130), 0.6 splash.
  - **A level offers ONE of these, its `cast`** (§ 结印 · 手印阶梯): the dock asks for it alone.
  - The hint gets `world` · `handed` · `held` (spell.js heldAt): the turn cue and the held fist's glow work here too.
  - **Rest:** 守墙关's `cool` (10 s) over 手势斗法's 灵力 (refill 6/s, a 大妖 fills it): without the floor the module's
    numbers would allow a 小招 every ~2 s through a whole 大妖 fight. The button's ash ring burns down over either.
- **Gate:** `from: { marks: [qiajue-tight, qiajue-loose] }` — 古六's 讲堂三日 (qianye-qiajue) written into the save. The
  story hands its marks in (`data.marks`, lingjing.js mountData); the 游戏厅 gives none → every move. Story levels and
  兽潮 before 古六: the four 小招 only.
- **Hard on the 大妖:** × `bossMul` 4; × `counter` 1.5 on a beast whose element (creatures.json `root`) the spell's
  overcomes (`beats`, 素问: 木得金而伐，火得水而灭，土得木而达，金得火而缺，水得土而绝; 合窳 is 土 → 木藤).
- **Target:** the beast he tapped; else the 大妖 in reach (`aim: boss`); else the one nearest the wall — below the range line.
- **Sims** (30 nights, BOTS.human, a move made in 4 s once ready; `sim(…, { seals, spell })`): see status 10-21.
- **Unchanged:** no camera / refused / no WebGL / no SIMD / model fails → no button; the same game (tested: the block's
  presence changes no sim). Camera off on pause, hidden page, × , level end, leave. Dev: `?dev=1&feed=1` (hands from the
  console: `jieyinFeed(world, image, handed)`), `&jy=always` (spells every wave), `&hands=1|2`.
- **Telling the player** (shared, helper.js — 守墙关 · 守家 · 撒豆布阵 · 撒豆冲关 (兽潮 from 筑基); Hanli 10-21: 「有结印要告诉玩家啊」「结印要有个框提示手势的」):
  the lead card ends on a line that 结印 is here — only where a camera is and a move is offered (the handle's `lead(pace)`,
  jieyin.json `helper.lead` by pace, a host's `when` read as one by `helper.paceOf`; joined by jieyin/lead.js `leadWith`,
  which never holds the card more than 3 s); the button wears the next move's gesture and glows bright when ready; the
  first time it shows in a level (`level()`, the host's key) a bubble rides on it — 「小满 点这里结印」 — gone on the tap,
  waiting out a pause; tapped, the dock's frame is a framed paper panel (hint.js size `dock`): the gesture to make, as the
  right hand, with its facing words, beside the live ink hand. Tested: tests/game-jieyin-helper-ux.test.mjs.
- **Where the dock stands; 小满 shows the seal** (Hanli 10-22, of 守灶台: 「结印的框会挡住画面, 可以上面一点吗?」 ·
  「结印的过程中, 可否让小满手指发光. 或者有个什么特效」): a host's data places it (offerSeals `dock`: `at` bottom | top,
  `w` a narrow frame — the live hand beside the gesture, the words under both). 撒豆布阵 (sadoushou.json `jieyinDock`):
  top-left, under the top bar, over the backdrop beyond the road's far end — off the squad, the cards, the 灶台 and the
  middle column (11–31% down, ≤ 44% across at 390 and 1440). 守墙关 (shouqiang.json `jieyin.dock`) · 守家 (jieyin.json
  `hosts.shoulu.dock`): the bottom corner, narrow (36%) — the wide frame reached 小满. The hand's progress goes to the
  host (`onProgress({ move, step, of, k, cast })`, pure rule helper.js `progressOf`: a hand up a little · the 小招's
  shape held 1/2 · its thrust 2/2; a 法术 文 1/3 · 扣 2/3 · push; a 大招 each seal; null when no hand works); the frame's
  ring fills with it. 撒豆布阵 and 守墙关 draw it at 小满's raised hand (hud.js `SealGlow`, light and particles over the
  painted sprite, no drawn art): a gold glow that grows with each step, a charge ring closing in, a pulse each step, a
  burst as the seal flies. 守家 (a canvas, no sprite fx) only the frame's ring. Tested: tests/game-shouqiang-jieyin.test.mjs.
- **Tested:** tests/game-shouqiang-jieyin.test.mjs — offered only with a 大妖, target order, rest, bossMul and 相克, the
  five shapes, gates, the cue, the same game without casts, balance, no camera → nothing, movesFor, big moves in step,
  the button's life (call, tap, rest, ready, dark), idle close, 手势斗法's jab → 飞剑 reaching the host (an unoffered
  move dropped).

### 结印 in 守家 — the dock beside the talismans (10-21)

Hanli 10-21: 「不要只有结印攻击, 把结印放到现有的塔防类游戏中」; 「用户结印失败, 或者不愿意使用摄像头, 塔防游戏也能正常完成, 不会影响
剧情推进」; 「结印可以帮助更快杀敌, 更容易取得3星成就」. 守家 wears the shared dock (games/jieyin/helper.js `offerSeals`, the
same as 守墙关's) in the field's corner: shoulu.js `offerJieyin`, the host's calls core.js `jieyinState` · `jieyinCast`, the
numbers jieyin.json `hosts.shoulu`. Camera only — no camera, a refusal or seals never made change nothing.
- **Moves:** 飞剑 (小招: 剑诀 + a jab) from the start; 火弹 (法术: 午文 → 扣 → 拍 — `doufa.fa` huodan, not the three-seal 大招 huodan4) after 古六's lesson; since 2026-12-10 a level offers ONE move of `hosts.shoulu.moves`, its `cast` (§ 结印 · 手印阶梯) (`from` its marks; the 游戏厅 has
  all). The target: the 大妖, then an elite, else the beast nearest the furnace. What each does is the spellbook's (§ One
  spell, one place) at `unit` 120: 飞剑 120 on one; 火弹 157.5 down its line from the furnace, half on the others in it
  (before 2026-12-06: 160 and 60 round it at ×0.6). The light is the same function the 师父传印 dummy is drawn with
  (jieyin/fx-canvas.js).
- **Every level that offers 结印 ends on a 大妖 or an elite**; one that offers none says so (`jieyin: false`: 守火 · 雪夜柴垛 · 泗水路,
  小满 alone with stones, no elite — stage one had named them a cast the play never docked; tests/game-shoulu-jieyin.test.mjs holds
  both ways). A last-wave boar elite stands as a mythic beast the level itself sends, else stays a big boar (core.js `eliteKind`:
  it fell back to 犰狳, so 零 boards ended on a 古五 beast the levels table could not see). (A wave entry's `{ elite: n, hp? }`: tougher ×4 — ×1.4–2 on story and 秘境
  levels, so no-camera play feels as before —, ×3 灵石, a gold frame on its bar). The dock opens for either
  (`when: "boss|elite"`), 6 s rest, ×3 on 合窳, ×2.5 on an elite.
- **Pace — a level's:** rest (the default) as above; intense (`pace: "intense"`, 后山 · 丹房): always offered, 3.5 s rest.
  (法术试炼's duel kit takes the same switch: duel.js `pacedKit` — 灵力 refill and the thrusts' rest; the trial is rest.)
  The standalone 练拳 / 戳穴 levels were dropped (Hanli: 结印 lives in the TD games, not alone).
- **Stars** (core.js `starsOf(hp, t, par)`): ★★★ = the 炉火 whole AND cleared by the level's `par` s; ★★ from 6 炉火; else ★.
  `par` only on the 游戏厅's ladder (L1 189 · L2 228 · L3 300 · L4 286 · L5 380), chosen so a no-cast human is ★★ typical and
  casting makes ★★★ clearly easier; the story and 秘境 levels keep 炉火-only stars (declining the camera costs nothing there);
  a `fire` level (守火) its fire against its own `stars` (core.js `starsFor`).
- **Balance** (core.js `withSeals` — a player who casts each time a move is ready, 2 s to make it; the human bot, 20 seeds;
  stars 0/1/2/3, none → 飞剑 → 火弹): L1 0/0/12/8 → 0/0/1/19 → 0/0/0/20 · L2 0/3/13/4 → 0/3/4/13 → same · L3 2/4/12/2 →
  2/4/2/12 → same · L4 (intense) 1/4/13/2 → 0/1/9/10 → 0/0/3/17 · L5 0/10/10/0 → 0/10/7/3 → same · 药园巡夜 0/0/1/19 →
  0/0/0/20 · 丹房看炉 0/1/7/12 → 0/1/6/13 → 0/1/4/15 · 秘境一 0/3/6/11 → 0/0/8/12 · 秘境二 0/3/10/7 → 0/1/3/16 · 秘境三
  1/12/5/2 → 0/0/2/18 → 0/0/0/20. L5 stays a real fight: its 炉火 goes before the elite
  pack comes. No cast at all: every level is won as before (tests/game-shoulu-jieyin.test.mjs runs each with the human bot).
- **The hint's words:** a seal may carry its own `faceHow` { zh, en } in jieyin.json — hint.js `facingLine` uses it in every
  game (the one place for per-seal hand / face words); else they come from its `hand` / `face` / `up`.

## 隔空指点 — jab the 剑诀 at the screen (test game, 10-21)

Hanli 10-21: 「剑诀目前是手指朝上, 如果手指指向屏幕, 是否可行. 一个用户隔空双指点屏幕的demo视频, 也许能引起兴趣」;
「好，先做试玩」; after his real-camera try: 「测试了剑诀往前戳, 不好操作」「或者往前戳触发攻击, 但自动瞄准也可以」. 游戏厅
only (`zhidian`, group 主力, type 结印); not in the story. The player holds **剑诀** to the camera (fingers at the lens or
up) and **jabs toward it**: a 火蛋 flies and **aims itself** — at the beast the player tapped while it is in view, else
the one nearest the bottom (小满's side), of those the one nearest getting away (守墙关's 结印 rule); a ring marks the
next one. 野猪 · 犰狳 · 鬿雀 (守墙关's art) cross the 山道 on three lanes; 60 s, stars at 6 · 10 · 14 hits (ends early at
★★★). The 准星 that followed the fingers (the first cut) is gone. Numbers: worlds/jiuding/levels/zhidian.json; the
seal's shape: jieyin.json `seals.jian`.

- **剑诀 at the lens** (games/jieyin/judge3d.js, `judge3d`): judge.js loses a pointed 剑诀 once the landmarker squashes
  depth — palm up and fingers bent forward its reach ratio sinks to 1.03–1.09 (< 1.2); the whole hand turned, its
  hand-length shrinks and the tips read apart. judge3d reads each finger's own bend (middle + end joints) on the 3D
  world points, the tips' gap in palm-widths. Loose on purpose: straight < 65°, folded > 70°, tips < 0.8 palm-widths,
  held for 0.4 s after last seen. Synthetic hands, up to straight at the lens, depth ×0.3: index/middle 0–12°,
  ring/little 132–157°, tips 0.51. Refused: the index alone, the ring finger up, an open palm, a fist, a fresh V.
- **The jab** (zhidian/poke.js, `poke`): the hand's size in the picture (three palm lengths) ≥ ×1.12 its smallest in
  the last 300 ms, 剑诀 held, 350 ms apart; sideways movement does not matter. Fires on ×1.15 over 0.3 s, ×1.2 over
  0.4 s, ×1.3 over 0.5 s (at 15 fps too); silent on drift nearer ≤ 30 %/s, a 5 % tremble, rocking ±8 % about once a
  second, a 1.2 s push, no 剑诀.
- **Seeing**: as 结印 (eye.js, on the device), asked for 30 fps and one hand (eye.js's default is 15). The camera's
  picture is never shown — 结印's hand hint (jieyin/hint.js handHint) in the corner, 剑诀 its target, the ring full
  while held; its "closer" cue comes at a quarter of 结印's (a pointed hand looks short). Camera only after 开始; off
  on pause, hidden page, end, leave. No camera / denied / no WebGL: one line, nothing else.
- **Tested** on synthetic hands (pose.js turned and depth-squashed, near-misses, a bot through the whole pipe to ★★★);
  the live page by the dev feed (`?dev=1&feed=1`, `zhidianFeed.bot()` — synthetic hands, no camera). Real-camera play
  is Hanli's: `tupu.html?dev=1&game=zhidian`.

## 施法特写 — the casting close-up (test, 10-21)

游戏厅 only (`texie`, group 主力, type 结印); not in the story. One look, 水墨 (Hanli 10-21: 「3D的直接不用就行了」). 结印's field (守墙关's 山道, 小满 from
behind, a boar with 8 hits). A hand seen → a comic panel slides in at the top right; a seal held 0.35 s (any of the
device's seals, judge.js, but an open palm — 掌 is half of 推掌 — only shows the hands) or a push at the camera (zhidian/poke.js) → the panel's hand thrusts (speed lines) and a 火蛋
flies from 小满; the panel fades 0.7 s after, or 0.9 s after the hands go (texie/panel.js; numbers levels/texie.json).

- **水墨**: 小满 in side profile (one local-FLUX painting, an edit pass from 守墙关's 小满,
  tools/paint-texie-flux.py), his hands the player's live, in pose.js's ink brush (a wash under a bolder core), mirrored,
  scaled big and pinned before his chest, ink sleeves to the shoulder; the seal formed shows faint behind them.
- Camera only after 开始; off on pause, hidden page, end, leave; its picture never shown. No camera / WebGL: one line.
  Dev: `?dev=1&feed=1` + `texieFeed.bot()` (made-up hands that open, fist and push).

## 撒豆布阵 — the defence crowd game (`sadoushou`, 10-21)

Hanli 10-21, of a crowd-gate ad: 「好像比我们的撒豆成兵好玩一点」, 「好, 做一版. 这个是在防守, 现在的撒豆成兵是在进攻.」;
after his first play: 「那些+1 等卡也是从两边一起移动过来的. 还有个墙挡一下, 需要线打墙.」, 「一共3列, 要么打野猪,
要么打两边的+攻击的卡」, and 「这个塔防类游戏最近很流行, 你可能要去research一下游戏规则和玩法」. A 主力 塔防 kit (`sadoushou`): story levels across
卷一, 兽潮's nights and the 秘境's 守关 rooms. 撒豆冲关 (`sadou`) is its own kit.

**Names** (Hanli 2026-12-09: 「撒豆成兵有两个, 第二个起个名字吧. 第一个叫守山门也不太贴切」, then 「名字按你建议改」): this game is 撒豆布阵 (Bean Formation; was 撒豆成兵 · 守山门) and the attack run is 撒豆冲关 (Bean Charge; was 撒豆成兵). 撒豆成兵 stays what 小满 casts (the spell, its big shout); 守山门 stays 沉鼎观's gate, the place. Ids (`sadoushou`, `sadou`) never change.

- **The genre's rules, as applied** (the lane/gate-shooter ads; Last War's 「Frontline Breakthrough」 mode is the in-game
  form; the coordinator's research, sources thin): the player only moves, the squad fires on its own; cards are SHOT
  and every hit raises their number (a red −5 can be shot past zero); HP walls guard the big rewards; the army's size
  is its firepower; a boss at the end; tuned so a first-timer falls just short.
- **Play:** three columns. The 兽潮 comes down the MIDDLE. The two SIDE columns are belts of cards riding down: blue
  +1 / +2 / +3, red −3 … −6, and grey stone walls with an HP number, a gold +10 card (grows +2 a hit, pays at +60)
  behind each wall on the right; on the left a wall now and then lifts the squad a tier (豆兵 → 纸甲兵 → 铜人, ×1.5,
  ×2.2). 小满's squad (10 豆兵 from the start, all of them drawn at the wall) stands under the column he drags to and
  fires up it: a stream as dense as the squad is big, its attack the squad's size. A card pays its number when it
  pops at its cap, or when it reaches the line with the squad under it (a red one there costs). So the choice is
  moment to moment: pump the cards on a side, or kill in the middle while the tide comes closer. Then the 大妖 walks
  down with an HP bar over its head and charges the squad's column (lit red 1.6 s ahead, a lightning aura, large as it
  nears): still there, a third of the squad is knocked aside. A wave or the 大妖 at the 山门 hurts it; 0 is the loss.
  Stars: the 山门 left (75% · 40%), ★★★ only inside par.
- **结印** (Hanli 10-21: 「把结印放到现有的塔防类游戏中」): the shared dock (games/jieyin/helper.js `offerSeals` on
  手势斗法, duel.js, as in 守墙关) — only where a camera is; no camera, or declined, and the game is exactly the game
  without it. Offered while the 大妖 is out (`jieyin.when`; 守灶台 from the waves; `?dev=1&jy=always` to try it any time,
  `&feed=1` without a camera), a 10 s rest between casts; the dock top-left (`jieyinDock`, § 结印 above). A cast strikes a beast (core.js beastFor): the 大妖 when it is out, else the
  nearest wave up the column of the lane the hand stood in (left · middle · right = the three columns) or the squad's,
  else the nearest anywhere — never a card or a wall (Hanli 10-21: 「接了印后, 火弹没有打怪, 打了一个近处的卡」): a
  小招 (飞剑 · 点穴 · 掌风 · 拳劲), a 法术 (火弹 · 冰锥 · 金刃 · 木藤 · 土墙, after 古六's lesson) or a 大招 (两印 · 火蛋 · 缚斩 · 既济 · 三印 · 火蛋) — the level's one `cast` — does
  what § One spell, one place says — its power × `jieyinUnit` s of the squad's attack (4 in the simple set, 3 in the full:
  飞剑 4/3 s, 火弹 5.25/3.9 s, 三印 · 火蛋 8.75/6.6 s; 木藤 no damage, it roots 3 s), its holds on the beast (root, slow; a push
  `jieyinPx` of the road a px); ×2 on the 大妖. (Before 2026-12-06 each move had its own seconds: 小招 3, 法术 5, 大招 9.)
  Never needed (「用户结印失败, 或者不愿意使用摄像头, 塔防游戏也能正常完成」): every level is won without a cast; casts
  finish ~10–15 s sooner, under `par`, so ★★★ comes easier (「结印可以帮助更快杀敌, 更容易取得3星成就」 — a sharp
  player without casts mostly ★★, with casts mostly ★★★ from 第二关).
- **Levels** (worlds/jiuding/levels/sadoushou.json, data; each sends only the beasts the book has shown by its `hui`):
  撒豆布阵 · 野猪下山 (h04, 野猪, 蠪侄; forgiving, no red cards) · 松林狰吼 (h05, 狰 in the tide, red cards) · 药园夜袭
  (h07, 犰狳, the tier wall, 合窳) · 黑松岭鬿雀 (h09, fast 鬿雀, 合窳). 狰 is beyond the brief's 野猪/犰狳/鬿雀: the
  book's (h05), and 守墙关 has its art.
- **Balance** (tests/game-sadoushou.test.mjs; 40 seeded first-time humans — 0.45 s late, looking every ~1.6 s, turning
  on the tide early or late by up to 60%, the poorer side one time in four, out of the charge three times in five):
  wins 38 · 30 · 21 · 21 of 40 (sloppy 35 · 27 · 6 · 5; since the realm pass's stage two, 2026-12-10, with 犰狳 吐 · 眠
  from 小 and 鬿雀 漂 · 食人 from 大 — was 38 · 30 · 22 · 23, sloppy 35 · 27 · 11 · 9); a sharp player wins every seed; never buffing, only
  buffing and never moving all lose every level.
- **Engine** games/sadoushou/core.js (headless; the belt laid out from lines, a wall kept clear of cards); **play**
  tools/sadoushou/ → games/sadoushou/sadoushou.min.mjs (Phaser, the shared vendor build): road, columns and ink
  mountains painted once; pooled sprites (≤ 160 squad, ≤ 60 in flight, ≤ 380 beasts in a loose, jostling crowd with
  their count over their back); cards' depth set once (nearer over farther). **Art** all shared; cards and walls drawn
  in code. No new painting.
- **Speed** (Playwright, GPU headless Chromium on the Mac, `?fps=1`): 1440×900 avg 60 fps (min 56), 390×844 at 3× avg
  59 (min 50), with ~380 beasts + ~260 豆兵 drawn at the peak. Not measured on a real phone.
- **结印's share of a 大妖 (10-22)**: a cast takes at most `bossCap` (0.45) of a 大妖's full hp — one 火弹 used to take
  the 1,440 大妖 outright with a ~500 squad — and a 大妖 is a target only once it is on the road (z < TOP). Casts still
  finish 7–17 s sooner; ★★★ still easier.
- **Several 大妖 (10-22)**: a level's `boss` may be a list — each at its own place across the middle (`at`), on its own
  clock (`charge.first`, `every`), its own way (`charge.kind`: `roll` down the column, `slam` stamped where it stands,
  the shock down the squad's column), one charge at a time, each with a crowd (`crowd`); won with every one down and
  the road clear; 结印 strikes the nearer. A card that `feeds` one stops it `stall` s. A one-boss level reads as before
  (the ladder's sims identical).
- **守灶台 · 三只碗 — the story level (10-22**, 第一回's 收租, 00-zaotai, task `masan-zaotai`; the cards Hanli's sketch
  「左路是桂花糕+1, 右路是家里的碗 +10, 比如, 你帮忙设计」 — provisional, all in level data): 小满 on the floor after the bowl
  breaks, a daydream. The 灶台 with the three bowls left is the wall (`pieces`: ★ = bowls kept, no par; a bowl shatters
  as each third goes); the 沈家 hut floor for the road, its far end — the doorway, the door gone — for the sky; his
  beans for the squad (no 银月 yet: no bubble). Middle: 马家家丁 and 小宝's 跟班 (two waves), then **马小宝** (a 糯米团子
  roll down the squad's column, a third of it knocked aside) and **马三** (the 短棍 stamped: the squad's column, warned
  red) together, each with a crowd of 家丁. Cards:

  | lane | card | zh · en | n |
  |---|---|---|---|
  | left | 桂花糕 | 桂花糕 · Osmanthus cake | +1 (taken while 马小宝 walks, he stops 2 s to eat it) |
  | left | 野菜粥 | 野菜粥 · Wild-greens gruel | +2 |
  | left | 栗子 | 栗子 · Chestnuts | +3 |
  | left | tier wall | 戴九履一 · Nine on the head, one at the feet | hp 35 → 豆兵 to 纸甲兵 |
  | left | red | 父债子偿 · The father's debt, the son's to pay | −5 (once) |
  | right | 野菜粥 · 栗子 | as left | +2 · +1 |
  | right | red | 租 · Rent | −3 |
  | right | wall | 沈家的门 · The Shens' door | hp 36 |
  | right | gold, behind the door | 家里的碗 · The family bowl | +10, +2 a hit, pays at +60 |

  The two 大妖: 马小宝 hp 720 at −0.17, 马三 hp 880 at +0.17 (a charge knocks 0.28 of the squad aside), one charge at a time.
  Bots (40 seeded first-time humans, the ladder's model): wins 37/40 (the realm pass, 2026-12-10: at 650 / 800 and 0.35 it
  measured 31/40 and 5 of the lock's 10 seeds — too hard for the very first board; the test band moved 28–35 → 33–38), a sharp hand 5/5 ★★★; never buffing, only buffing
  and never moving lose; casting never needed (with casts 40/40). ~64 s; both 大妖 on the road together in every run.
  结印 from the first wave (`when: waves`, Hanli 10-22: 「结印出现到结束游戏有点块, 还没结成功就完成了」): boss-only gave
  ~20 s of dock (10 s at the least) — a first-timer's tap, camera, reading and seal took longer; from the waves it is
  offered at 4 s and up ~55 s (never under 45), and a player whose seal takes 6–10 s after each rest lands one every
  seed (tests/game-sadoushou.test.mjs).
  Game lines (not the book, for Hanli): the lead 「小满躺在地下，望着屋顶那个窟窿：要是我会撒豆成兵……」 ·
  「灶台上还剩三只碗——这回，一只也不给他们碰！」; banners 碗还在！ · 碗没守住…… · 门开了！ · 马小宝要滚过来了！快换列！ ·
  马三要跺棍子了！快换列！ · 马小宝停下来吃桂花糕！ · 飞剑！; the 结印 call 「做梦嘛——当一回仙人！结印！」 and bubble
  「对着摄像头，比个剑诀——飞剑就出去！」; the task's 「三只碗，还在灶台上。——想想而已。」 and its how; 00-zaotai's setup,
  recap and panel.
- **Beasts by realm (the realm pass, stage two, 2026-12-10;** Hanli: 「按照境界, 妖, 和技能等都对上. 小游戏提高一点花样, 和可玩性」**).**
  A story or ladder level opens each beast's skills up to its `realmPhase` from games/beast-skills.js (core.js `beastsOf`;
  `BEAST_DOES` says what each event means on this road; a 兽潮 night lays its own `roles` and a 今 board none — both play
  as before). By phase: 零 冲 · 炸 (蠪侄 ranks in the boar boards from 第四回, a 蠪侄 头目 at 测灵石 · 藏 and 二层巅峰) ·
  小 犰狳 吐 · 眠 (struck, it lies down 1.5 s, then walks on quicker) · 中 豺 合围 (two packs down the side columns), 当康 大穰
  (the pack beside it mends; shoot it first), 苍鹰 俯击 (it hangs over a column, then the squad under it stands still 1.5 s:
  step aside) · 大 鬿雀 漂 · 食人 (carries 15% of the squad off until struck) · 筑 冰夷双龙 (two heads; one down, the other
  pulls it back at half its life if it stays down 6 s — kill both inside 6 s; the heads 600 · 960, so one falls first). Heads per the realm design § 2.3: 狰 (山门), 犰狳 (丹房), 鬿雀 (残局 · 定风 · 名册 ·
  叶 · 船 — whose 冰锥 now has its 大妖). What climbs is the play, not the count: Σ load (waves only) stays ~1500–1940
  from h01 to h10 (td-story-climb's ≥ 0.9 rule), while each phase brings new skills and the sloppy hand falls from 40/40
  at 零 to 18–30 at 大 · 筑; every story board ≥ 35/40 for a first-time human and 0 idle (tests/game-sadoushou-skills.test.mjs, which also holds each skill's
  meaning). The ladder's 药园 合窳 is 1000 (was 1440: with 犰狳 spitting and lying down a first-timer won 4/40; now 21/40).
- **兽潮 nights: powers, roles, a ceiling (2026-11-10).** Hanli at 第20潮 (练气八层, a squad of 1002 against a wave of 81):
  「开始难度还行, 后面太简单, 一直打野猪, 没有其他妖. 两边的卡有点单调…提高下可玩性」 → 「可以，按这个做」. The ladder and 守灶台
  are unchanged (their rows name none of this; their sims are identical).
  - **Powers on the side cards** (sadoushou.json `fx`; a card `{ fx, n, cap, step }`): shot, the number charges to its
    cap (shots then fly past it); taken at the line (the squad under it) it fires — never by itself. Attack forms, ONE
    on at a time (a new one replaces it; a chip over the squad shows it and its seconds): **火弹** shots burst (more on
    the group hit, some on any group beside it), **连珠** twice the shots, **分兵** a shot up every column, **穿云**
    through a group and on, and through armour. At once: **冰符** slows the road, **雷符** strikes the front ranks of
    every group, **换命卡** gives up a share of the squad (shooting brings the cost down) for a tier. Each with a hint
    (≤ 20 字) the first time it comes; drawn in code (its colour, light shots), no new painting; the sounds are the kit's.
  - **Beasts with roles** (a beast row's `walker`, riding in the night's `roles`): 野猪 many, straight down · 狰 thick
    hide · 鬿雀 fly, the flock changes column · 犰狳 stop at range and spit soldiers off until killed · 合窳 (new on the
    road, smaller than the 大妖) armoured, 火弹 · 穿云 · 雷符 open it · 蠪侄 (new on the road) burst near the wall.
    The only two book beasts with a 回 and painted frames beyond the four (shouqiang / sadou art).
  - **The twenty levels** (tools/tide-levels.mjs, games/sadoushou/tide.js): a theme of 2–3 kinds, from the 5th never a
    wave of boars alone, a 大妖 on every fifth (the maker's `bossEvery`); powers open level by level (火弹 · 冰符, 连珠 3rd,
    雷符 5th, 穿云 7th, 分兵 10th, 换命 13th); a squad ceiling `cap` 130 → 260 and the later waves counted against it, a
    rout turned up (the maker's guard: 19 of 20 human plays), and past the 4th a layout still a rout skipped. Each kept
    only when the human hand wins it 8/8 (`--need 8`). End of level, before → after (human hand): 1 · 1133 squad vs a last wave of 487 → 130 vs 323; 20 · 608 vs
    252 → 136 vs 1015 (tests/tide-sadoushou.test.mjs).
