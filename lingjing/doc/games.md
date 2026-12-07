# Lingjing — the small games

Every small game, for Hanli's design check (10-16). Systems live in `design.md` (§ 小游戏 in the
story, § 新小游戏); this file is the list: what each is, what is wrong, what to do, keep or cut.

**Summary.** 卷一 has 41 story boards (16 in 古一/古二, 19 in 古四 → 古七, 5 in 今线, 洛书 in 古三),
plus 9 daily boards, the 秘境 boards, the 密室 and the AI games. Played on scratch saves at 390
(a human-like bot, 200 ms reactions, and a look at every frame): none got stuck, no dead control —
the problem is the one Hanli named. Most beats are **a story choice with a button**: eight of the
16 prologue beats are won by the bot in under 8 s (射鹿 5 s, 喂饼 5 s, 算账 5 s, 忍字 5 s,
扔石听声 4 s, 认路 7 s, 攀 7 s, 算盘 6 s) — one obvious answer, no way to do it better, no stake.
What the fight has and they lack: **a visible stake** (hp → a fist closing, a patience meter),
**a read you get better at** (the foe's intent → the wind, a swing, a rhythm), **a number on every
hit**, and **a stamp at the end**. So: (1) a shared kit for every beat now — a one-line goal, an ink
pop or number on each action, a seal stamped on the win, the main control under the thumb; pure
UI, it ships without waiting; (2) **fewer and better**: keep six, cut the rest (below);
(3) new core loops only where marked, after his read.

**Keep in 卷一 (six):** 喂饼 → 割绳子 (built 10-16) · 射鹿 → 砸寨 `deer-wind` (10-20; was `deerarc`) · 接雨 ·
吹鹅毛 (new loop) · 喷嚏符 (already the most fight-like) · 顺风溜 → 几何冲刺 (after launch). Plus
**最后一罚** as 今线's one. **Second tier** (good timing reads; keep only if he likes them on
replay): 烙饼 · 拽 · 小周天 · 禹步. **Cut the rest** — each is a passage he can read in the time it
takes to play. (The rhythm rule, ≤1,500 字 between beats, is **not** met today: 7 stretches of the prologue
and 23 in 卷一 already run over — the cut below never adds one.) A cut board leaves its scene's
`show`/`offers`/`needs` (the passage stays).

**Card law (Hanli 10-16):** 小满 gets a card only for **his own art the book says he knows**, or a
thing the book names that he can use (符, a weapon, 牛脂甘露); never another person's art (阿禾's
are hers, played by her in the party); a tamed 灵宠 is a card. "得牌?" below: **yes** = the book
has it as his; **?** = the book is not clear, his call; **no**.

Length: the bot's time at 390 (a person takes about twice). Skip: 「算了，往下走」 shows only when
stuck — 75 s unwon, or the game's own `stuck` rule where noted; a skip pays nothing.

## 声音与退出 — audit 10-26

Hanli 10-26: 「查一下, 有很多小游戏没有声音和退出」. Played live on 9527: each game alone on the try page, and one
board of each kind on the story page on a scratch save (`pc-audit-*`), with the page's sound log
(`__lingjingSound`). Sound = the game's own events while played (not only the shell's buttons). 🔊 = the bar's mute
silences all of it. Way out = 「算了，往下走」 once stuck (story) / 收手 (opened by choice) / ✕ (phone).

| game (kind) | sound before (try · story) | sound after (story, live) | 🔊 | way out |
|---|---|---|---|---|
| 接雨 rain (whack) | bed only · **silent** | basin, drip, catch, spill, miss · bed · chime | ✓ | 往下走 ✓ |
| 喷嚏符 sneeze | **silent** · **silent** | tell, good, hold, early, short | ✓ | 往下走 ✓ |
| 割绳子 rentrope/niugurope, 喂饼 bread (rope) | bed only · **silent** | cut, star, gust, eat, miss · bed · chime | ✓ | 往下走 ✓ |
| 气走经脉 qimai (flight) | bed only · bed only | breath, crash, 岔气, 穴 | ✓ | 往下走 ✓ |
| 华容道 · 洛书 · 五子棋 · 七巧 (cut 10-27 → 拼图) · 象棋 · 押宝 · 禹步 (cut 10-27 → 照着走, a note per square) | **silent** · **silent** | pick, move/place, reply, nope … · chime | ✓ | 往下走 / 收手 ✓ |
| 聊天 jinchat · 讨饼债 · 画猜 | jinchat send/recv (its word games right, wrong, hint, skip, tap); the others **silent** | send, recv, right | ✓ | 往下走 ✓; a word game's own 跳过 |
| 斗法 kapai (card) | bed only (story: **none**) | drew, played, hurt, heal … per log entry | ✓ | 认输 |
| 结印 · 斗法试炼 · 指点 · 特写 (seal) | buttons only | seal, cast, fizzle, hit, miss | ✓ | 往下走 ✓ |
| 炼丹 lianliankan (story's herb board) | **silent** | pick, match, nope · chime | — (no frame) | 收手 ✓ |
| 守墙关 · 撒豆 · 守山门 · 守炉 · 砸寨 · 开炉 | already wired | unchanged | ✓ | 往下走 / 收手 ✓ |
| every story board's end | **no chime** for a pure board | win chime + ★ | | |
| phone (every board) | sound ✓ (mount.js) | + the step sounds above | **none → 🔊 in the bar** | ✕ · 算了 ✓ |

Ways out were already whole on the Mac (no board without one; the stuck slot and 收手 drew and were hit-testable for
every kind, chats and qimai included); the phone lacked a mute. Fixed at the root (game-kit.md § Sound): a pure board
names its moments with `sounds(before, after)` and every runner sounds them; each game declares `meta.sounds`, all in
sounds.json. Locks: tests/game-sound.test.mjs (every registry game names real sounds; bots' play names its own; each
runner sounds), tests/board-leave.test.mjs (no board the story needs without a scene; every kind draws its way out).
Left: the story's 炼丹 herb board has no shell frame, so no 🔊 of its own (it follows the one shared mute set on any other board).

## Pacing proposal — rewards by kind, hours per layer (10-27, numbers only, for Hanli)

> **Superseded 2026-11-10 (numbers batch 1).** The thresholds below (470 …, the flat 修为 per kind, the fitted hours) are history. Today every layer is the curve need(L) = R(L) × mix × 60 × T(L) with T₁ solved, and every pay a size × R where it lands — a small game × `board`, a fight × `fight` (5 · 5 since 11-10's evening). doc/status.md § numbers system; design.md § Pay.

Hanli 10-27 (ling-mem 3m6p5mNIpx): every board, errand, fight and 调息 pays 修为 and 灵石 by its kind, ★ scales it (0.6 ·
0.8 · 1.0), a skip pays nothing, no daily cap (replays pay 100% · 50% · 10%), 修为 stops at the 回's gate. Then: 「练气1层
比如要玩2小时 … 这个时间应该是递增的, 每一层多比如1个小时」 — the target is play time per layer, reading (~60%) inside it.
Nothing below is in the rules or balance.json yet.

**The rate the hours ask.** A minute of play is ~40% active (a board 2 min, a fight 4, the model's `minutes`). Today's
thresholds over Hanli's hours:

| layer | threshold now | hours (+1 h a layer) | 修为 / active min | Hanli's kinds × | days @ 30 min | days @ 75 min |
|---|---|---|---|---|---|---|
| 一层 | 470 | 2 | 9.8 | 1.00 | 4 | 1.6 |
| 二层 | 490 | 3 | 6.8 | 0.69 | 6 | 2.4 |
| 三层 | 510 | 4 | 5.3 | 0.54 | 8 | 3.2 |
| 四层 | 530 | 5 | 4.4 | 0.45 | 10 | 4 |
| 五层 | 1040 | 6 | 7.2 | 0.74 | 12 | 4.8 |
| 六层 | 1060 | 7 | 6.3 | 0.64 | 14 | 5.6 |
| 七层 | 1080 | 8 | 5.6 | 0.57 | 16 | 6.4 |
| 八层 | 1100 | 9 | 5.1 | 0.52 | 18 | 7.2 |
| 九层 | 1120 | 10 | 4.7 | 0.48 | 20 | 8 |

Hanli's numbers fit 一层 as they stand: a combat board, 20 修为 for ~2 active minutes, is the 9.8 / min 一层 asks. With
today's flat thresholds every later layer would have to pay LESS per board (the × column) — backwards against
`layer_pay`. **Proposal: keep the per-kind pay flat (Hanli's numbers × ★) and let the threshold carry the hours** —
~235 修为 an hour: 一层 470 · 二层 705 · 三层 940 · 四层 1175 · 五层 1410 · 六层 1645 · 七层 1880 · 八层 2115 · 九层 2350;
`layer_pay` retired for boards (the 层 grows the bar, not the pay).

| kind | 修为 / 灵石 (★3) | ~min | 修为 / active min |
|---|---|---|---|
| 塔防 · 格斗 · 投掷 · 兽潮 | 20 / 5 | 2 | 10 |
| 斗法 | 25 / 5 | 4 | 6 (the fight's own drop and card on top) |
| 调息 | 20 / 0 | 2 | 10 |
| 解谜 · 棋牌 | 10 / 10 | 3 | 3.3 |
| 对话 | 5 / 10 | 3 | 1.7 |
| 外门差事 | 10 / 15 | ~5 with the walk | 2 |
| 人间功课 | 30 / 5 | off the game (real life) | — |

The board kinds are far apart per minute: chats and puzzles pay a third or less of a combat board. Fine if they are the
灵石 kinds (they are, 10/10 and 5/10); say so on their cards so a player who wants 修为 knows where it is.

**The calendar it makes.** 练气 一→九 is 54 hours: **108 days at 30 min a day** (typical), 43 at 75 min (heavy),
against ~40 typical days today for 古四 → 古八. Per 回: 古四 (一层) 4 days, 古五 (二→四层) 24, 古六 (四层 held) —, 古七 (五→七)
42, 古八 (八 · 九) 38. 古五 alone goes from 6.5 days to 24. **The linear +1 h breaks above 练气:** 筑基's three phases
at +1 h are 11 · 12 · 13 h (72 days), 金丹 14–16 h (90 days), 元婴 17–19 h — a 卷 becomes a season. A curve that holds
the story's beat: **+0.5 h a layer inside 练气** (2 → 6 h, 36 h, 72 days typical), **then each realm's phases at the
realm's own size** — 筑基 3 × 6 h, 金丹 3 × 8 h, 元婴 3 × 10 h (+2 h a realm) — about a 卷 a quarter at 30 min a day.

**古四's gate (146 / 470 today, 324 short).** Today the typical player clears 古四 in 7.4 days, mostly from 功课, overnight
闭关 and fights; a practice board pays 6 修为 (`game`), so the 324 would be **54 practice boards** — the board itself is
not where 修为 comes from now. Under the proposal: **16 combat boards ≈ 32 active minutes ≈ 80 min of play, under 3
days at 30 min** — boards become the way, as Hanli asked.

**Pills.** To stay a conversion and not a shortcut, a pill's 修为 should cost the 灵石 the same minutes earn: at the
kinds above ~5–10 灵石 an active minute, so a 100-修为 pill (~10 active min) ≈ 60–100 灵石. Any pill priced under
that is faster than playing — check the shelf (`pills`, `prices`) when the numbers go in.

### Time-proportional fit (Hanli 10-27: 「12分钟的一个小游戏占2个小时的10%, 所以要奖励10%的修为」)

A layer's 修为 is shared by its sources, and inside a source each thing pays by its minutes. **Proposed split** — time as
it is spent (the model: reading ~55%, games and fights ~35%, the rest ~10%) against the 修为 each gets:

| source | share of the layer's time | share of its 修为 | pays per minute, relative |
|---|---|---|---|
| small games and fights | 35% | **60%** | 1.7× (the play is where 修为 comes from) |
| the story (passages read, ways, the 回's turn) | 55% | **25%** | 0.45× |
| errands, 人间功课, 闭关, pills, 秘境 rerun | 10% | **15%** | 1.5× |

A thing's 修为 = its minutes ÷ its source's minutes in the layer × the source's share. Minutes per kind (play-human and
the model: a won 打地鼠 or 调息 ~1, 割绳子 · 投掷 · 节奏 ~2, 格斗 · 对话 ~3, 塔防 · 斗法 · 解谜 ~4, 你画我猜 ~5, 棋牌 ~6,
the 秘境 rerun ~12; a passage ~2 min at 450 字 a minute; an errand ~5 with its walk). ★ × 0.6 · 0.8 · 1.0; replays 100 ·
50 · 10%; 修为 stops at the gate (圆满 → 灵石).

**With today's thresholds** (修为 per thing, ★3):

| layer | gate | hours | games 60% | story 25% | rest 15% | 打地鼠 · 调息 | 割绳子 · 投掷 | 格斗 · 对话 | 塔防 · 斗法 · 解谜 | 棋牌 | rerun | a passage | an errand |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 一层 | 470 | 2 | 282 | 118 | 70 | 7 | 13 | 20 | 27 | 40 | 81 | 4 | 29 |
| 二层 | 490 | 3 | 294 | 123 | 74 | 5 | 9 | 14 | 19 | 28 | 56 | 2 | 20 |
| 三层 | 510 | 4 | 306 | 128 | 77 | 4 | 7 | 11 | 15 | 22 | 44 | 2 | 16 |
| 四层 | 530 | 5 | 318 | 133 | 80 | 3 | 6 | 9 | 12 | 18 | 36 | 2 | 13 |
| 五层 | 1040 | 6 | 624 | 260 | 156 | 5 | 10 | 15 | 20 | 30 | 59 | 3 | 22 |
| 六层 | 1060 | 7 | 636 | 265 | 159 | 4 | 9 | 13 | 17 | 26 | 52 | 2 | 19 |
| 七层 | 1080 | 8 | 648 | 270 | 162 | 4 | 8 | 12 | 15 | 23 | 46 | 2 | 17 |
| 八层 | 1100 | 9 | 660 | 275 | 165 | 3 | 7 | 10 | 14 | 21 | 42 | 2 | 15 |
| 九层 | 1120 | 10 | 672 | 280 | 168 | 3 | 6 | 10 | 13 | 19 | 38 | 2 | 14 |

The pay per thing falls layer by layer — today's thresholds are almost flat while the hours climb. **Recommended: let
the threshold carry the hours (235 修为 an hour) and the pay stay one number per kind**: 一层 470 · 二层 705 · 三层 940 ·
四层 1175 · 五层 1410 · 六层 1645 · 七层 1880 · 八层 2115 · 九层 2350, and then every layer pays **打地鼠 · 调息 7, 割绳子 · 投掷
13, 格斗 · 对话 20, 塔防 · 斗法 · 解谜 27, 你画我猜 34, 棋牌 40, the rerun 81, a passage 4, an errand 29** — a bigger bar
for a higher layer, the same coin for the same minutes, which a player can learn. (The calendar this makes is above:
练气 108 typical days at +1 h a layer, 72 at +0.5 h.)

## Pay as a share of the layer — in the rules 10-27 · superseded 11-02

> History (the 470 base, `authored.base`, the share pay): gone since 11-02 and 11-10 — see the note at § Pacing proposal above.

**Superseded 2026-11-02** (Hanli: 「不要按照百分比给.... 给太多了」 · 「我是说参考百分比的数值. 不能直接给百分比」): every play pays
a fixed 修为 by the formula — R(content level) × its 体力 × difficulty × ★ × gap × replay (design.md § Pay — fixed numbers by
the formula). The shares below are the reference only now (tools/numbers.mjs); no pay reads them.


Hanli 10-27: 「小游戏的有点高, 相比每日linggen任务, health等app的任务, 可以多给一些修为」, then, seeing 功课 +201 at 一层:
「修为奖励过于多了吧? 一层才要470修为, 我们可否按照百分比奖励, 这样等级高了后, 奖励也合理」. **Every 修为 pay is a share of the
layer he stands on** (rules/playpay.mjs; balance.json `play_pay`; core.mjs amountsOf). Thresholds stay where the time fit
put them (练气 470 · 490 · 510 · 530 · 1040 … 1120); the raise asked first was taken back. ★, the replay's 100 · 50 · 10%, no
daily cap and 圆满 → 灵石 are kept.

- **Boards and fights**: a thing of m minutes pays m ÷ (35% × the layer's play minutes) × 60% of its need (`games`, `hours`:
  练气一层 2 h, +1 h a layer; 筑基 6 h a step, 金丹 8, 元婴 10). A fight won is 4 minutes (`fight`).
- **Errands**: 15% of the layer over 10% of its time, by their 5 minutes (`errand`).
- **人间功课**: a day's 10%, a week's 20%, a month's 30% of the layer (`chore`), once a period.
- **What the book authors** — a scene's way on, a pill, a rumor, a 机缘, a road-meet (`authored.tables`) — is read as a share
  of the 练气一层 it was written against (`authored.base` 470): a scene's 60 is 12.8% of whatever layer he is on.
- 闭关 keeps its hourly rate × `layer_pay` (not asked; the one pay still by table).

| thing | share at 练气一层 (470, 2 h) | 修为 | share at 三层 (510, 4 h) | 修为 |
|---|---|---|---|---|
| 打地鼠 · 调息 · 开炉 (1 min) | 1.4% | 7 | 0.7% | 4 |
| 割绳子 · 投掷 · 节奏 · 结印 (2) | 2.9% | 13 | 1.4% | 7 |
| 格斗 · 对话 · 配对 (3) | 4.3% | 20 | 2.1% | 11 |
| 塔防 · 斗法 · 解谜 (4), a fight won | 5.7% | 27 | 2.9% | 15 |
| 你画我猜 (5) | 7.1% | 34 | 3.6% | 18 |
| 棋牌 (6) | 8.6% | 40 | 4.3% | 22 |
| 探索 · the 秘境 room (12) | 17.1% | 81 | 8.6% | 44 |
| an errand (5) | 6.3% | 29 | 3.1% | 16 |
| 人间功课, a day's | 10% | 47 | 10% | 51 |
| 人间功课, a week's | 20% | 94 | 20% | 102 |
| a scene's way on (authored 60 · 40) | 12.8% · 8.5% | 60 · 40 | 12.8% · 8.5% | 65 · 43 |
| a pill (authored 40 · 60) | 8.5% · 12.8% | 40 · 60 | 8.5% · 12.8% | 43 · 65 |

**古四 146 → 470** on the place games alone: **17 plays** (≈ 78 board minutes, 3 short days, the replay's share counted);
with a day's 功课 (+47), about 12. The 主页 counts it the same way (rules/home.mjs playsFor).

**What it changed elsewhere.** A fight at 练气四层 paid 30 × `layer_pay` 3 = 90; now 12 — the time it takes. tools/balance.mjs
plays fights, 闭关, the 功课 and, held at a stage quest, practice boards (`model.practice`), and runs 古六–古八 long (typical
13 · 10.1 · 12.6 days): its bands are widened until the 层 are re-fit with the practice share played in full. The 秘境
rerun's 修为 share of a day fell to 9–15% (its band from 0.08). State v12 stays (its `thresholds_were` row is the same ladder).

## 四条 — the standing rule, audit 10-27

Hanli 10-27: 「确保都能跳过去, 不会卡住游戏进程. 都有音效并可关闭, 都美化过并统一风格, 都用了小游戏的外壳.」 The 游戏厅 holds
17 types now, every one a kind players know: 投掷 · 割绳子 · 打地鼠 · 调息 · 解谜 · 对话 · 棋牌 · 格斗 · 节奏 · 你画我猜 · 斗法 ·
塔防 · 结印 · 配对 · 记忆 · 探索 · 开炉 (no 时机; the 13 cut prototypes are gone). Checked from the code and the locks (tests named),
and live on 9527 where marked; the phone runs the same modules through games/phone/host.js (its 🔊 and ✕ · 算了 from 10-26).

| board (kit) | 1 never blocks | 2 sound · 🔊 | 3 one style | 4 the shell |
|---|---|---|---|---|
| story boards of every kit (rain · rope · qimai · huarong · luoshu · pintu · jinchat · bingzhai · drawguess · simon · wuziqi · xiangqi · yabao · 塔防 · 结印 · lianliankan · mishi · fighter · zhazhai) | ✓ 「算了，往下走」 once stuck (rules/skips.mjs; tests/board-leave, skips) | ✓ (tests/game-sound: every registry game names real sounds; the shell's 🔊 kept in localStorage, kit/sound.js) | ✓ painted beams and catchers for every 打地鼠 level (喷嚏符 · 凶崖 · 隐身符 · 风掉头 painted 10-27; 瓦砾's floor repainted) | ✓ cards.js board card → frameHtml (lead card, pause, 🔊, result) |
| story fights (斗法 kapai) | **before: only inside a key beat's lock** → **after: every story fight**, three losses then 「算了，往下走」 (skips.mjs fightStuck; tests/lock-fight-skip) | ✓ per log entry | ✓ | ✓ lingjing.js framed (frameHtml) |
| a guarded room (the 秘境's 犰狳) | **before: had to be won** → **after: lost to three times, it lets him by** (world.mjs guardOf `hunt_losses`) | ✓ (斗法) | ✓ | ✓ |
| riddles (读封 …) | ✓ three misses then 算了 (core.mjs) | — (a card) | ✓ | a card, not a board |
| 喷嚏符 | 时机 (home-made) → 打地鼠 | ✓ | **before: ink-drawn 时机 figures** → painted | ✓ |
| 开炉 · 兽潮 · 秘境 rerun · 本王考考你 · 闭关 | ✓ 收手 / walk out / leave the chat / the overlay's close (opened by choice, never a gate) | ✓ (kailu · shouqiang · kapai kits) | ✓ | 开炉 and 兽潮 framed (fantong-kailu.js · board card); the 秘境 room and 闭关 are page rooms with their own close, not boards |
| the arcade-only 对话 rooms (对子 · 讨价 · 二十问; 断案 cut 10-27) | ✓ (opened by choice) | ✓ jinchat sounds | ✓ | page looks on a scratch save (`stage` rows), the page's chrome |

**Way out, every moment, off the story (re-check 10-27, after 密室 was found with none — that one is another agent's):**
errand boards, the tray's 先放一放, 今日's, 兽潮 and 本王考考你 are all `leave` boards (rules/skips.mjs leaveOf) and their card
draws 收手 while they play (tests/board-way-out.test.mjs walks every off-story board); **a 传闻's step board drew its
「算了，往下走」 only once stuck — now from the first moment** (cards.js skipBoard `always`); 开炉 has its pane's back; haunt
and pool fights their 认输 at any moment (kapai); riddles in the story keep 算了 after three misses; on the phone every board
opens on its own screen with ✕ (linggen-mobile's board route: 收手 for a `leave` board, the story's skip otherwise).

The walk: **tests/no-win-walk.test.mjs** — a fresh save to 01-end and 卷一's end with nothing won: 104 boards left, 8 story
fights lost three times and left (蛫 · 邹青松 · 卢方 · 马小宝 · 犰狳 · 腊八 final · 冰夷双龙 · 老井), the 犰狳's room lost to and let by,
the riddle missed and passed; four teaching fights no line can lose (狐咬 · 龙脂门 · 大比 试戒 · 秦雁 at 伏天) are named, never
gates. The stage quests ask a layer full, never a board: the routine (修炼 · 人间功课 · 闭关) fills it — the walk's `earned`,
the economy's days (tools/balance.mjs). Left as style notes, not failures: 气走经脉's channel is drawn over its painted
landscape (by design: the path is the game); the 秘境 room and 闭关 keep the page's own chrome.

## 照着走 — Simon on the nine squares (10-27, `simon`; 第七回's 禹步)

Hanli 10-27: 「按你的建议做」 — the home-made 禹步 · 九格 (`yubujiuge`: tap 左脚, 右脚绕, then the next square, one to nine) cut,
a classic in its place. **Simon** (Milton Bradley, 1978): the board lights a run of squares, each its own note, and you tap it
back; every round adds one. It is the book's action as it stands — 「照着我的脚，走一遍」, 瞿老 walking the nine squares and
小满 following, 头一遍 tripped, the third clean.

- **Licence checked (10-27).** The mature open-source Simon is KDE's **Blinken** (invent.kde.org/education/blinken,
  GPL-2.0-or-later): read for its rules only (the run grows one a round; a wrong press ends it) — no code, art or sound taken
  (scripts/vendor/VENDOR.md § 照着走). The quickening at the 5th, 9th and 13th step is the 1978 original's.
- **Ours, as every board here:** a wrong square is never a loss — 「绊了自己一下」, and the same run is shown again; three trips
  and 「算了，往下走」. Grade quiet (no trip) · loud; the task keeps id `jiuge-yubu`, its 修为 5 and the mark `yubu`.
- **Board:** the 洛书's nine squares (戴九履一…), 瞿老's chestnuts on each its number; the painted clifftop and bluestone slabs
  kept from the old board (tools/paint-boards-flux.py), the lit square drawn over them, and on it 瞿老's
  print — a painted straw-sandal sole (`yubu-foot`, 10-27; the plain drawn oval it replaced was a bare shape). Each square a qin note
  by its number (sounds.json `simon`); keys 1–9 tap the square of that number.
- **Levels:** 0 the story's (古七's 崖顶): the nine each once in a seeded order, ending in 中五, runs 4 → 9 — 「走完九格，
  站在中宫」. 1–3 the 游戏厅's: any squares, 3 → 10 · 4 → 14 · 5 → 18, each quicker. One story board, so no level repeats.
- **Type:** 记忆 (Simon says) — its neighbours in reading order are both 对话 (瞿老 on 巽 · 邓执事), so never back to back.
- **Why not 华容道 or 推箱子:** 华容道 is the kit's 4×5 and would have to be rebuilt for 3×3 (a sliding 八数码 is a puzzle, not
  a walk); 洛书 stays played once (10-19: 「9宫格出现一次就可以了」); a 推箱子 path pushes things, and 瞿老 teaches feet.
- **古九:** nothing read the `yubu` mark (the 量河滩 board in yubu.js's notes was never built); h11's note says so now. The
  book's 古九 line — 「九宫在心里铺开，他站的是坎一，往巽四上一斜，左脚先出，右脚绕过去。」 — still reads true and is unchanged.

## 抚琴 — the tiles board (10-27, `fuqin`; 游戏厅 only)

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
- **In the story? Not yet (10-28, Hanli: 「好, 其他都没问题, 可以放进游戏了」)** — each spot read against its passage:
  - **Tried, then taken out: wm-xiongya (第五回)** — 邹青松 walks off 「哼着一支小曲儿」 and 小满, flat to the wall, waits till it is
    gone: the one tune a 古 scene hears. Wired after 「…进了人多的那个口子。」, it broke two bands of the balance model: the 秘境
    rerun's typical 灵石 share fell to 0.09 (band 0.1–0.9) and 第九回's typical days rose to 3.1 (≤ 3); without it both hold.
    A weak fit too (the player would be playing a killer's hum). Not wired.
  - **Not wm-zhaojing** (proposed for 茉莉花 here): its line is 吴婆婆 hearing the 寿宴's 锣鼓 — drums, no tune — told again
    as a memory of 00-chushan's, and the scene already plays 照镜 right after. The 锣鼓 belong to 太鼓, at their first telling.
  - **No 今 music room**: no 今 scene has one (j07-dark's earphones are 马小宝's songs, not a thing 沈芒 plays).
- **Next:** a candidate for Hanli to judge — j07-dark (今三), 马小宝's earphones 「一首歌接一首歌」 in the locked 古籍部 (a 今 board pays the 今 ladder, so the 古 bands would not move); else a passage where the book plays a tune.

## 守炉 in the story — every story board a build board (10-28)

Hanli 10-28: 「守火那个不太好玩」 · 「雪夜柴垛也不好玩」 · 「大厅里的守炉好玩」, then 「守火和雪夜守柴, 可否用主力的塔防取代?」 ·
「守炉比较好玩」.

**Why the 游戏厅's is fun and the old 守火 · 雪夜柴垛 were not.** The 游戏厅's 守炉 is decisions: where to build on a long
road, which piece (quick and single, slow and wide, the slowing one), upgrade or save, call a wave early, against a
mix of beasts. The old 守火 and 雪夜柴垛 were 小满 alone (`direct`): no spots, no money, one beast, four short waves, every
tap an order — throw a stone, fetch a branch.

| Board | Was | Now | Pieces (`skin`) |
|---|---|---|---|
| 守火 · 洞口那堆火 `cave-fire` (第一回) | 小满 alone, a fire to feed | **rebuilt** | 火堆 (火符) · 松烟 (寒符) — what he lit; the hurt fox by the fire to keep |
| 雪夜柴垛 · 冬月的夜 `halfyear-chaiduo` (第二回) | 小满 alone, stones only | **rebuilt** | 老周 (剑阵, throws stones) · 冰面 (寒符, water poured to ice) |
| 泗水路 · 路上那一夜 `gate-sishui` (第三回) | 守火's fire to feed | **rebuilt** | 弹弓 (剑阵) · 火把 (火符) — the road's camps; 舅舅 to keep |
| 守炉 · 药园巡夜 `yaoyuan-xunye` (第四回) | the 游戏厅's 药园 map | kept, its own road | 剑阵 · 火符 |
| 守炉 · 丹房看炉 `danfang-kanlu` (第八回) | the 游戏厅's 后山 map | kept, its own road | 剑阵 · 火符 · 雷符 |

- **Before 入门 there are no talismans**: a level's `skin` (core.js `skinOf`, shoulu.js `towerName`) names and paints the
  talisman as the passage's own thing — the numbers stay the talisman's. Each of the three pre-入门 boards has its own
  pair, so no two read alike; none brings a 大妖 or an elite, so the 结印 dock never opens before 入门. `spotMark` puts the
  board's own glyph on a free spot (石 · 雪 · 歇), the words its own 灵石 (干柴 · 力气 · 干粮). Art: local FLUX, every seed
  looked at (worlds/jiuding/art/CREDITS.md).
- **Maps**: every story build level has its own road and spots — none another level's, each road on average more than
  35 px from every other (tests/game-shoulu.test.mjs). 守火 climbs from the 谷 floor at the bottom left, back and forth, to
  the cave mouth at the top; 雪夜柴垛 runs up and down the yard in columns to the 柴垛; 泗水路 an S along the road; 巡夜 in
  from the west cliff's foot; 看炉 down the east ridge to the 丹炉, the 鬿雀 from the west.
- **The climb** (bots, 20 seeds; the lazy hand = two pieces, never upgraded): 守火 first-timer and human 20/20 ★★★, lazy
  20/20 but losing fire most nights; 雪夜柴垛 first-timer and human 20/20 ★★★, lazy 9/20; 泗水路 first-timer and human 20/20
  ★★★, lazy 0/20; 巡夜 and 看炉 as before, the first-timer losing a little fire. Nothing laid loses on all five. 2–3 min each.
- Task ids, deals and pay unchanged: old saves play the new boards. The book's text untouched; only each board's own
  how-line and lead tips rewritten. The once-only rule (`again: false`, 10-28 morning) was retired with them.
- The fire mode (`fire`, sticks, `direct`, the eyes in the dark) is no longer used by any level.

## 太鼓 in the story (10-28)

- **00-chushan (第一回), `chushan-luogu`** — 「马家在村口摆寿宴，锣鼓敲了一整天」, 吴婆婆 on her threshold: played after
  「…吃了还饿。」」, the rest read after it. Level `shouyan`: 76 bpm, 咚 only, OD 0 — the kit's easiest. Before 入门, so it
  pays nothing (as every board there); 第一回 now eight boards (tests/opening-beats.test.mjs).
- **01-altar (第九回), `altar-dagu`** — 「打鼓的那个，便是沈小满。」 at 河伯娶妇: after that line, the shaman's bell read after
  it. Level `hebo`: 96 bpm in eighths, 咚 咔, big marks, a roll, OD 4.
- **Not the 大比**: its text has no drum — the 执事 strikes a 锣 between bouts (wm-fengtou, wm-laoyin, wm-yingjian); 01-altar is
  the book's own drum moment.
- Rules held (tests/arcade-rhythm.test.mjs): no two 节奏 back to back; no story level repeats; 太鼓's bpm · strokes a beat · OD
  only climb (CLIMB). Each pays by the percent model (节奏's share). `numbers.mjs --apply --write` after: two gates one minute
  longer straight through (wm-qianye, 09-dingfeng: 7 → 8 min), the red list unchanged (18).

## 太鼓 — the drum board (10-28, `taiko`)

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

## 格斗 — the arcade 1v1 (10-26, first bout: 秦雁)

- 切磋关卡设置 `rounds.wins: 2`，三局两胜；其他关卡不设则保持单局。
- 每局限时 60 秒；时间到比较双方血条剩余比例，平手判对手胜。
- 血条旁圆点记录胜局；局间重置血量与位置、保留气，并显示回合提示。
- 最终胜负由局数决定；先失一局再获胜不能拿三星。
- 小满的旋踢使用已绘制动作；触屏可下加技，拳腿或重拳重腿可滑动组合。

Hanli 10-26: 「你发明的不太行, 用现有的应该都可以」 → 「街霸好做吗? 拳皇之类的」 → 「好, 先做秦雁那一场」. One bout only, wm-yingjian
(task `yingjian-hook`, its won lines and stars kept), until he has played it on the Mac and the phone.
- **Kit** `games/fighter.js` (mount, own hands) · `fighter/core.js` (pure, seeded rules + her AI) · `fighter/draw.js` (ink 皮影 on a
  canvas: the fighters' painted frames, the stage, the effects) · `bots/fighter.js` · tests/game-fighter.test.mjs. A bout is a games.json level
  (fighters, bars, looks, faces, lines, numbers laid on the kit's); 祁长松, 斗法, a beast add a level.
- **v2 (10-27)** — Hanli played it: 「基本的逻辑都有了, 需要美观和优化. 用wasd控制, ijkl等是招数 … 组合技什么的都加一下」, then
  「出招键可以右边一些, 变成okl;」; the coordinator picked KOF '97 for the feel (fast, pressing).
- **Keys** (by `event.code`, any layout): W A S D — A/D walk (double-tap: dash in / back-step), W jump (a tap: a short hop), S crouch
  (ducks her ice); held away from her, a guard (with S, a low guard). K 拳 · L 腿 (勾) · ; 火 (at her feet, cooldown) · O 迎 — a roll
  in along her blade and out past her, untouchable a moment (A/D away + O: a roll back). Arrows and Space are quiet aliases.
- **Combos**: K K L chains (hit-stun holds her, 「N 连」 counted, each blow a little lighter on her 稳); L cancels into a special or
  the 绝; a jump-in L then K. Motions (≈320 ms buffer): **S D ;** 掌心火 (fireball) · **D S D L** 升勾 (rising hook).
  **气**: three stocks, filled by blows given and taken; **绝** (one stock): O+; or K+L together (or S S then K+L) — 「两样」: cut-in with
  his face, an earth wall up and a fire wave along the boards. Hers: 剑气三尺 (cut-in, a long low sweep that knocks him down).
- **Story shape kept**: her 稳 bar; past ~24 moves, his back to an edge, her point at his throat → **迎** in the push (O, forward or
  any blow) takes him past her, she where he stood; the **palm** comes at once: glow, 「收了三分」 (cue 勾), strike at three tenths,
  never lethal. L while she holds back, over the red oil → she skids off: **clean** (★3); after the palm landed → **clumsy** (★2/1);
  a 绝 over the oil with its edge at her back takes her off too. Lost at 血 0 (dealt again). She never hits him while he is down.
- **Look**: procedural ink 皮影 with robes that swing, wide sleeves, boots, profile heads and hair; poses eased from one to the next
  (idle breathing, walk, hop, crouch, each blow's wind-up / strike / recovery, hit, knockdown, roll, dash). Hit-stop 65–140 ms, screen
  shake and a crowd that jumps on heavy blows, ink starbursts, the sword-qi trail, dust, the KO in slow motion with a vignette;
  parallax hills, banners 大比 · 沉鼎, the 气 stocks under each bar, plates for the names, a small incense and 第 N 招.
- **Phone**: ◀ ▼ ▶ ▲ on the left; 迎 技 绝 / 挡 拳 腿 火 on the right (技: 掌心火; with ▶ or ▼ held, 升勾; 绝 lights with a stock).
  Pause shows the move list (shell `note(lines)`, the veil's). Sound: sounds.json kit `fight` (bed: card).
- **v3 (10-27)** — 「出招按键有点多 … 97那个就4个key?」 and 「人物正式画一下吧」. **Four buttons** as KOF '97: K A 轻拳 · L B 轻腿 ·
  O C 重拳 · ; D 重腿; guard by holding back (low: S + back); K+L the roll (迎; back + K+L rolls back); O+; a blowback.
  Motions + 拳 (K or O): S D 掌心火 (O: heavier, slower) · D S D 升勾 · S D S D the 绝 (one stock). Chains K K L, K O, jump-in ;
  then K; a 重 cancels into the specials. Story finale: 迎 = the K+L roll; 勾 = **升勾** (D S D + 拳; a 重 in her held-back palm
  hooks too). Phone: one round dial, eight ways (a diagonal presses two; 2026-10-31); 拳 腿 重拳 重腿 in a diamond; 技 (掌心火, ▶ + 技 升勾, 绝 while a stock is full); 拳+腿 together rolls.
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
- **Bot** (200 ms, chains, 技 and 绝 as the phone's buttons): wins 8/8 seeds in 41–65 s; 320 ms 8/8; masher, wall of blocks, idle lose.
- **Skipped**: a mount-only board's skip shows the page's 「没走完，往下走了。」, as every board's; `won.skipped` kept in the level.
- **v5 (10-31)** — the story's fights (Hanli 10-28: 「故事里的战斗可以用格斗」): every 古六 大比 bout a 格斗 board (design.md § 格斗 in
  the story), 何七 and 马小宝 painted (tools/fighter-frames.py, unarmed, 33 frames each on 秦雁's clips; 马小宝 lifts his bronze
  mirror for the beam). **Spells**: I 飞剑 (a flying sword up, one loop over the stage on jieyin/flight.js's path, the 结印's blade and
  trail, down on her where she stands; 6 s) · U 符文 (a talisman at her feet arms, then binds her if she still stands on it; 8 s) —
  blockable, a ring each by his 气 and 剑 · 符 stacked by 技 on the phone; the 稳 taken pops as a number (spells, 掌心火, the 绝).
  **Level knobs**: `clumsyUnder` (a win under that share of 血 is clumsy), a move's tell line (`lines.foe_<move>`), `pierce` (a shot no
  guard stops), `ai.burst` (a chain that long and the foe breaks out), `ai.iceAt` (her shot's own range), `ai.feijian` (a foe's 飞剑),
  `jianqi.wave` (a 剑气 that runs along the boards), `look.clips` / `look.tint` (a foe on another fighter's sheet: 心魔).
- **v6 (10-31)** — the story's last person fights, painted (tools/fighter-frames.py, 33 frames each on 秦雁's clips, unarmed):
  邹青松 (`zou-chase`, wm-xirang: the gourd's fire snakes as a shot no guard stops, his shield as `armor`, outlast 22 moves in the 秘境's
  dark), 九层师兄 (`laba-jiuceng`, 09-laba: 金刃 low along the boards with a long recover — the breath — `stage.win: yield`, a north wind),
  老井 (`laojing-hetan`, 01-laojing: the finger with its tell `foe_poke`, the mirror's beam, `armor`, outlast 20 moves by moonlight).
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
  their 稳 (normals 0.15). **Power**: **爆气** (MAX: ◀ + 技 on the phone, A + J on the keys; a stock) — 10 s of ×1.25 blows, a gold
  flame about him; the 绝 in it costs nothing more, lands ×1.5 and ends it. **绝境**: his 血 under a quarter, one 绝 with no stock.
  **Feel**: her **knockdown and wake-up** (down 0.7–1 s, untouchable while down and 160 ms rising, a wake-up poke by `ai.wake`); the
  bout's call 「比武 … 开始！」 (`withIntro`, 1.3 s, the mount's; hands and her mind wait); KO: a white flash + the old slow-down.
  **Her mind** (each a level's knob, by her book): jumps in from past his reach (`ai.jump`), runs in and strikes, sweeps or throws
  on arrival (`ai.run`), sweeps (`ai.sweep`), throws a guard and runs in on a turtle (`ai.throw`), meets his jump (`ai.aa`, her
  rising cut, only in the air), rolls through his fire or out of a corner (`ai.roll`). 秦雁 is the default (fast, pressing);
  何七 cautious, 卢方 low blades, 马小宝 keeps range and rolls, 祁长松 / 九层师兄 / 老井 read and anti-air, 邹青松 runs, 心魔 does it all.
  **Art**: no new painting — the robed sheets show her jump as a leaping thrust, her sweep laid from her own frames (sword up, then
  cut low), her rising cut (sword high), her throw on the palm strike, her fall on the slip (tipped), her roll a ghosted step back;
  心魔 maps them onto 小满's own clips (`look.clips`). 小满's 灵气 shimmer is now a soft gold glow (pale on pale never showed); 爆气 adds a flickering rim.
  **Keys/phone**: J is 技 on the keys (the phone's button); the pause list names run, low, sweep, throw, break, guard cancel, 爆气,
  绝境. Hints rewritten short (≤ 20 words: guard, run, low, throw, 爆气; the pause lists all).
  **Bot** (v7): low-guards her sweep, stands to her jump-in, breaks her throws, runs in from far, throws a guard, sweeps her long
  recovery, a low 腿 now and then, 爆气 at two stocks, guard-cancels a pressed guard. tests/fighter-kof.

## 全文后的小游戏 — the second batch, 古五 → 古九 (plan 2026-10-26; Hanli 「都开吧」)

The first batch's rules, unchanged (below): a board only where the book has action, no kit twice in a row, nothing
across a key moment, a split where a passage must break, a level of a built kit only. Pay: 古五 on, the first clear
5 · 10 · 15 灵石 and progress 5 (as 古四's); a 今 board nothing. Counting: 450 字/min, a board or fight 3 min, a set
piece about 1 min (the first batch's). 调息 at most two a 回 (Hanli cut it as too many, 10-20).

**Re-measured before (rhythm.json, the full text):**

| 回 | read | play | share | boards to 60% |
|---|---|---|---|---|
| 第五回 h07 | 28,807 字 · 64 min | 4 boards/fights + 1 piece · 16 | 80% | +9 |
| 第六回 h08 | 28,684 · 64 | 7 + 1 · 22 | 74% | +7 |
| 今三 j07 | 12,351 · 27 | 1 · 3 | 90% | +5 |
| 第七回 h11 | 22,410 · 50 | 5 + 1 · 16 | 76% | +6 |
| 第八回 h09 | 9,539 · 21 | 1 + 突破 + 2 · 6 | 78% | +3 |
| 今四 j09 | 10,452 · 23 | 2 · 6 | 79% | +3 |
| 第九回 h10 | 19,268 · 43 | 2 + 谜 + 3 · 9 | 83% | +7 |

**Kept out (no board):** 老蔫's fall (wm-kaikai a3 → e5); the kill and 银月's words after it (wm-anhe e46–e51);
石蛋-like landings: 子安's story and the night home (09-qulao e1–e22), the doors in the fog (09-cliff s9–s18), 老胡's
death (01-tower e1–e8), 周衡 and his 阿姊 (01-end e3–e13), the 白衣人 at the ferry (09-yishui a4–a25).

### 第五回 (h07): +9 → built 10 (+ the 萝卜)
**Built 2026-10-26:** as planned, with the splits the sealed 秘境 needs. ① 老蔫 at wm-mijing (both ways on wait on it, and
end at 「凶崖。」) · ② 七八个口子 (new wm-kouzi at the door: 华容道 `kouzi`, painted) and ③ 孙二狗 (its second board) · ④ 别踩第三块
(new wm-shiting at the door: 打地鼠 `fanban`) · ⑤ 凶崖 (new wm-xiongya, 时机 `xiongya`: the sealed beat's first scene now,
walked down to past the 犰狳 as wm-wangzuo was — a fight's way on waits on its win alone, so no board shares the 蛫's
scene) · ⑥ 隐身符 (new wm-shishi before wm-xirang's fight, 气走经脉 `yinshen`) · ⑦ 踏马符 and ⑧ 谷粒 (new wm-tama, the
ledge, inside the beat) · ⑨ 阿禾 (new wm-hetan, the beat's last scene: 「风，用上了？」) · and the 萝卜 (wm-luobo, 割绳子
`luoborope`, niugu's twin: rope-gen `luobo-8`). The rerun rooms (岔口 · 凶崖 · 暗河) hold no story scene, so the hall and the
gate play at the door. Reading 第五回: 64 min, 15 boards and fights, 59%.
| # | scene · ¶ | the book | kit · level |
|---|---|---|---|
| 1 | wm-mijing s6 「…从那以后，马小宝便叫他睡窗户底下。」 | the night the river vanished: 老蔫 folds 马小宝's oil paper | jinchat `laonian` (face) |
| 2 | wm-mijing e5 「…凶崖。」 (split) | 阿禾 at the wall: 417 tags, seven or eight mouths, the one nobody wants | 华容道 `kouzi` |
| 3 | wm-wangzuo s7 (split) | 孙二狗 at the gate: 「我跟着你，行么？」 — the radish, 「跟着人多的走」 | jinchat `ergou` (face) |
| 4 | wm-wangzuo s14 (split) | 阿禾 in the long hall: 「别踩第三块」 | 打地鼠 `fanban` |
| 5 | wm-wangzuo s24 (split) | down the 凶崖 on a half-mended rib; firelight below, flat in a crack | 时机 `xiongya` |
| 6 | wm-xirang s8 | 阿禾's 隐身符 in the crack, 「一口气喘得比草叶还轻」, his 神识 sweeping | 气走经脉 `yinshen` |
| 7 | wm-anhe e9 (split) | four fire snakes; the 踏马符 slapped on, stamp — three feet up | 时机 `tama` |
| 8 | wm-anhe e26 (split) | a fistful of grain into the wet cracks: vines at his heels | 打地鼠 `guli` |
| 9 | wm-chu s17 | 阿禾 on the mudflat: 「你在里头捡到什么了？」 | jinchat `chumen` (face) |

Over the cap after, as the book has it: 今二's tail into 古五 2,313 + 662; wm-anhe e27 → 息壤 (the end of the fight,
the kill, 银月's words) ≈ 4,400; 息壤 → 二十三下 2,472 (老蔫's fall).

### 第六回 (h08): +7 (and 第五回's tail) → built 9
**Built 2026-10-26:** the 萝卜 went into 第五回's commit (wm-luobo is 第五回's). ① 钱掌柜 and ② 脉枕 in a new first scene,
wm-yaban (wm-qianye's passage split before the lesson; the 大比 lock still opens at wm-qianye) · ③ 扣 (new wm-koujue) ·
④ 秦雁 at the vat (new wm-shuigang, before her bout: a fight's way on waits on its win alone) · ⑤ 迎剑 moved to after her
palm (「她收了三分」), new wm-yingjian · ⑥ was 阿禾's slip, swapped for 祁长松 across the stage (jinchat `qichangsong`,
wm-laoyin after 「香点着了。」: the slip is read, not said) · ⑦ 接镜 (new wm-jiejing) · ⑧ 风掉头 (new wm-fengtou, his
lightest instant) · and 周衡's 腊八 reckoning (jinchat `zhouheng-laba`, wm-jiaxin's first board, the 家信 its second) for
the 8,053 after 马小宝. Reading 第六回: 64 min, 16 boards and fights, 57%. Light days 19 → 22 (balance band widened to 23 under
fit._hold).
| # | scene · ¶ | the book | kit · level |
|---|---|---|---|
| 0 | wm-luobo s3 「…「吃！你吃！」」 (split) | the 萝卜 into the 饭桶 that ate everything: 「咔哒」 | 割绳子 `luobo` (niugu's twin) |
| 1 | wm-qianye s5 | 钱掌柜 weighs grandfather's bow: 「这木头——我叫不出名字」 | jinchat `qian-gong` (face) |
| 2 | wm-qianye s11 (split) | 褚先生's two dry fingers probing, 「像两根竹签」 | 气走经脉 `maizhen` |
| 3 | wm-qianye a5 (split) | 扣: thumb on the 午文, 「四层，一炷香」 | 时机 `kou` |
| 4 | wm-lun2 s4 | 秦雁 at the water jar hands him the ladle | jinchat `qinyan` (face) |
| 5 | wm-juesai (split of the 秦雁 bout's telling) e8 | the sword at his throat: step INTO it | ~~时机 `yingjian`~~ → 格斗 `qinyan` (10-26, § 格斗) |
| 6 | wm-laoyin s8 | 阿禾's slip: 「没法打，认输」 | jinchat `renshu` (face) |
| 7 | wm-laoyin e2 (split) | 半炷香, the flag droops, the pig talisman on 祁长松's back | 时机 `fengtou` |

Over after: wm-lufang → 秦雁 2,336 ≈; 镜子 → 决赛 the told bout; wm-jiaxin's tail into the 后山 2,628 ≈ (no action).

### 今三 (j07): +5 → built 5
**Built 2026-10-26:** ① 纸垫 as 打地鼠 `zhizhen` · ② 闭眼单脚站 (气走经脉 `danjiao`, j07-ankle's second board; 「只站了三秒」 on
is the way on's passage) · ③ 闭关三日 as 气走经脉 `shendun` · ④ 阿禾's curve (jinchat `quxian`) · ⑤ 晨脉 as 打地鼠 `chenmai`
in a new last scene, j07-chenmai (j07-guan split after 阿禾's visit). No 时机 (below). Reading 今三: 27 min, 60%.

### 时机 → the types players know (Hanli 10-26: 「你编的小游戏不太对啊, 似乎, 还是用现有的类型吧」)
The one-button 时机 board (sneeze.js tell · hold · count) is a home-made mechanic; every story board on it moved to a
type already in the game, its scene, task, title, done line, stars and end lines kept. Two stay on sneeze.js: 喷嚏符
(wm-dabi, the original, kept by Hanli 10-16) and 迎剑 (wm-yingjian, the prototype of the arcade fighter being built
apart). Painted catchers for the 打地鼠 ones (tools/paint-games.py `rain/*-basin`; each strip is the old stage strip).

| board | scene | was | now |
|---|---|---|---|
| 上崖 | 00-cliff | 时机 | 打地鼠 `shangya` |
| 别抖 | j01-weigh | 时机 | 打地鼠 `biedou` |
| 腿缝里 | 00-steps | 时机 | 打地鼠 `tuifeng` |
| 一拳 | wm-qingshi | 时机 | 打地鼠 `qingshi` (the warmth drawn up the arm) |
| 一根萝卜 · 别动 | wm-yaoyuan | 时机 | 打地鼠 `luobo` |
| 嘀声 | j04-trial | 时机 | ~~气走经脉 `didi`~~ → ~~节奏~~ cut 10-27 (below) |
| 凶崖 | wm-xiongya | 时机 | 打地鼠 `xiongya` (a loose hold under each hand and foot; 气走经脉 until 10-27) |
| 踏马符 | wm-tama | 时机 | 气走经脉 `tama` (three feet up, through the fire) |
| 扣 | wm-koujue | 时机 | 对话 jinchat `chu-kou` (褚先生 on holding) |
| 接镜 | wm-jiejing | 时机 | 打地鼠 `jiejing` |
| 风掉头 | wm-fengtou | 时机 | 打地鼠 `fengtou` (祁长松's openings for the pig; 气走经脉 until 10-27) |
| 纸垫 · 闭关三日 · 晨脉 | 今三 | (planned 时机) | 打地鼠 · 气走经脉 · 打地鼠 |
| 喷嚏符 · 让一拳 | wm-dabi | 时机 | 打地鼠 `sneeze` (何七's fists: step aside where one comes; 2026-10-27) |

**No home-made type left in the 游戏厅 (2026-10-27, Hanli: 「游戏厅里都是经典游戏类型了吧, 还有你自己编的吗?」):** 喷嚏符 is
打地鼠 too, so no story board mounts sneeze.js (the module stays: the shell's tests drive it); 时机 is out of the 游戏厅's types;
开炉 (`kailu`, the 饭桶's draw) is labelled 开炉 · Gacha. The 13 cut prototypes with no type and no module (相克 · 底册 · 猪蜻蜓 ·
念开篇 · 认方 · 闻焦 · 扔石听声 · 吹鹅毛 · 烙饼 · 洗髓 · 晨脉坑 · 守夜 · 下崖) left the 游戏厅; their task ids stay, `cut`, so an old
save holding one lets it go; their dead CSS went with them.

**嘀声 · 闭关三日: cut (2026-10-27, Hanli: 「这个是你发明的吧, 去掉吧」 · 「你不要自己发明这种游戏了, 画面不精致, 可玩性不高」):** the 节奏
`shuttle` board (a beep-test turn, then a squat level) was home-made, drawn in bare shapes; it is gone, module and all. j04-trial and
j07-guan read whole (story_after back into story); both tasks `cut`. Only well-known classics from here, painted. The lock stays
(tests/arcade-rhythm.test.mjs KEPT_PAIRS): no story board of the same kind as the one before it; 闭关三日's cut leaves 今三's two chats
side by side, kept with that reason until a classic board stands there.

**调息 → 几何冲刺, two kept (2026-10-27, Hanli: 「调息的不太好玩, 能换成geometry dash那种蹦着躲避障碍的吗」 · 「现在的调息留2个就好」 ·
「经典小游戏都可以用, 但别凭空编造」 · 「先找开源实现」):** the breath tunnel stays on two story boards — 洗髓 (00-sleep: the first night of
the 吐纳经 and the pill; the winter's own practice, 镜光, was cut as 第六回's 藏息 again) and 恬惔虚无 (09-shijie: the night before the
breakthrough on the cliff) — each its own layout (waves and pearls at 89; heart, stones and calms at 102). The other 19 (忍字 first)
are 几何冲刺 (games/dash.js): Geometry Dash's cube, the runner on its own, a press to jump, hold to jump on each landing, orbs and
pads, spikes · blocks · pits · low roofs, a hit starts over (attempts counted), practice checkpoints, a progress bar, ↺. Physics from
famidash (github.com/tfdsoft/famidash, MIT: cube speed, jump, gravity, fall cap, pad and orb, hold-buffered jump); our level
format, collision, drawing; none of its art or music. The beat is the music: no bed (a loop can't stay in step through restarts);
things laid so each press falls on a beat; a kick each beat, a tick each off-beat, from the runner's clock. Drawn in code as flat comic
SVG since 10-28 (Hanli: 「做成漫画风格就行. 背景简单一些. 现在障碍物看不清」): one calm sky band per scene palette, red spikes,
outlined blocks, yellow pads, cyan orbs, a 灵珠 with a short trail; the FLUX pieces and their painter are gone. Each level its
own (tests/arcade-rhythm.test.mjs: no layout twice), speed and beat never falling, its kinds coming in by story order (s · b · pit
· bb · ss · ceil · pad · sss · orb); 忍字 slow, single spikes and low blocks. Earlier the same day: things in the 调息 channel
(礁石 · 灵珠 · 护体 · 定神) and 镜光 · 脉枕 cut; those things stay for the two kept boards and the 游戏厅.

**The climb (2026-10-31, 上崖; Hanli's call delegated):** a level's `form: 'climb'` turns the run on its end — the same rules,
things and bots, only the look: a standing board (220 × 360), the face on the left, the runner going up it by itself; a press pushes
off the face and the pull brings it back. A spike is a loose rock (grit streaks above it: it is coming down), a block a ledge to climb
over, a pit a stretch of bare rock with no 荆条; wind and falling grit are drawn only. 上崖 (00-cliff, `shangya-climb`) is its one
level: slow · 104, s · b · pit · bb (第二回 sits between 忍字 and 那一圈, so neither the climb lock nor the kinds' order allows a pad or
a roof there). tests/dash.test.mjs: perfect first try at 10 and 50 ms, a human-like hand within three, idle never.

**The 调息 cap held (2026-10-27, the coordinator for Hanli: at most two a 回):** 凶崖 and 风掉头 above, and 第五回's 隐身符
(`yinshen`, wm-shishi: wherever 邹青松's spirit sense sweeps, go still), are 打地鼠 now, painted; 第五回 keeps 踏马符 · 息壤,
第六回 脉枕 · 藏息. 凶崖 follows 别踩第三块 (both 打地鼠, a scene apart): 踏马符 would have stood beside 谷粒 in one scene.
Before that, the cost was more 调息 (第五回 4, 第六回 3, 今二 3, with 嘀声 next to 卧推) — the price of no new type; the later 回s
lean on 打地鼠, 对话 and the others instead.
| # | scene · ¶ | the book | kit · level |
|---|---|---|---|
| 1 | j07-ankle s24 | the paper pad: 「一捻一捻往里送…要快、要直」 | 时机 `zhidian` (needle) |
| 2 | j07-ankle s52 (split) | eyes shut, one foot, three seconds | 气走经脉 `danjiao` |
| 3 | j07-guan s8 (split) | 闭关三日 day one: squats, ten a set | 时机 `shendun` |
| 4 | j07-guan s47 | 阿禾 draws the curve on the drip sheet | jinchat `quxian` (face) |
| 5 | j07-guan e1 (split) | the morning pulse: 六十九 | 时机 `chenmai` (count) |

Over after: j07-ankle's tail → 黑地里 ≈ 2,489 (the locked-in afternoon has no action).

### 第七回 (h11): +6 → built 6
**Built 2026-10-26:** no 时机, and no 调息: 随叶 (09-jiuge) and 顺风溜 (09-xie) are the 调息 Hanli cut on 10-20 (「调息感觉太多了」),
so neither comes back. ① 瞿老 on 巽 (jinchat `xunsi`, 「为什么头一个教巽？」 → 「巽，就一个字：入。」, 09-jiuge's first board; the 禹步 its
second; the leaf stays told) · ② 邓执事 (jinchat `deng`, 09-furnace's first; 开春 its second) · ③ 闵丹师 (jinchat `min`) in a new
09-danfang split off 09-year's head (the furnace's `fire` walks there) · ④ 丹焦 dropped: it is the 闻焦 moment cut on 10-19, so
it stays told, now 09-year's first lines · ⑤ 看炉 (打地鼠 `kanlu`, painted; titled 头几夜 so it doesn't read as 古八's 守炉 ·
丹房看炉) after 「看炉看的是药，不是火。」 in 09-year, whose 清明 and 伏天 (the 四层 gate) stay put; 伏天 waits on 清明 and the board ·
⑥ 钱掌柜's back room (jinchat `qian-dan`) and ⑦ 秦雁's 流云剑 (打地鼠 `liuyun`, painted) in a new 09-fangshi between the 犰狳
and the 鯥 (09-yishui's first ten paragraphs). Old saves: an `after/<scene>` owed before the scene's first board is over is let
go (state.mjs fitWorld, health.mjs), so a re-cut passage is never told ahead of its board. Reading 第七回: 50 min, 11 boards and
fights, 60%.
| # | scene · ¶ | the book | kit · level |
|---|---|---|---|
| 1 | 09-jiuge s12 (split) | 「师父，九宫八个字，为什么头一个教巽？」 | jinchat `xunsi` (face) |
| 2 | 09-furnace s19 (split) | 邓执事 on the threshold: the black lines, 「九层以后再来看。」 | jinchat `deng` (face) |
| 3 | 09-danfang s8 (new scene, split) | 闵丹师: 「听说你手里有丹。拿一颗我看看。」 | jinchat `min` (face) |
| 4 | 09-year s10 (split) | the nights at the furnace: 「看炉看的是药，不是火。」 | 打地鼠 `kanlu` |
| 5 | 09-fangshi s1 (new scene) | 钱掌柜's back room: a year's jar of 回春丹 | jinchat `qian-dan` (face) |
| 6 | 09-fangshi s10 | 秦雁's 流云剑 on the cliff: her point stops at his heart | 打地鼠 `liuyun` |

Over after: the 犰狳's telling into 钱掌柜 ≈ 2,809; 鯥 → 秦雁's spar ≈ 3,578 (the ferry, no board; 顺风溜 told, the 调息 cut).

### 第八回 (h09): +2 → built 3
**Built 2026-10-26:** ① 考书 (jinchat `kaoshu`, 闵丹师's 「『夫金丹之为物』，下一句。」 → 「对了一半。」, 09-dabi's first board; 守炉 ·
丹房看炉 its second) · ② 用哪颗丹 (jinchat `qulao-dan`, 瞿老 after 「……赶着回去，告诉我娘。」; the lie 「观里那颗。」 kept, 「坐下。」
the goal; 子安's story, the way on, read whole) · ③ 恬惔虚无 (气走经脉 `tiandan`) in a new 09-shijie (the 160th step, 09-cliff's
first six paragraphs), inside the 筑基 beat (its scenes now 09-qulao · 09-shijie · 09-cliff). 调息 one. Reading 第八回: 21 min, 4
boards and fights, 64%. Typical days 7.1 → 7.8 (band allowed to 8 under fit._hold).
| # | scene · ¶ | the book | kit · level |
|---|---|---|---|
| 1 | 09-dabi s2 (split) | 闵丹师's test: 「『夫金丹之为物』，下一句。」 | jinchat `kaoshu` (face) |
| 2 | 09-qulao s2 (split) | 瞿老: 「用哪颗丹？」 | jinchat `qulao-dan` (face) |
| 3 | 09-shijie s4 (new scene, split) | the 160th step: 恬惔虚无, three times lost at fifty | 气走经脉 `tiandan` |

Over after: 用哪颗丹 → the 160th step (子安, the night home) ≈ 3,600 — the 回's heart, read whole.

### 今四 (j09): +4 → built 4
**Built 2026-10-26:** ① 红薯 under the hoop (打地鼠 `hongshu`, painted) after 「…追到了还不给。」 · ② 吸四吐六 (气走经脉 `shouhuan`,
the band at 112: 「再来一回。这回我吐气。」) in a new j09-diban (j09-noise split at the new floor; 决赛前夜 · 正在输入 moved there with its
way on, its reply told on the way on) · ③ 急救 was 时机 `jijiu`: now 随车的大夫 (jinchat `jijiu`, 「吃过什么没有？」 — he tells
what he'd kept quiet) · ④ 长息 (气走经脉 `changxi`) dropped for the 调息 cap (最后一罚 and 吸四吐六 are two); 冬至夜 · 先听
(打地鼠 `ting`, painted: the climate unit, his breath, the *thud* in the chest) after 「…这一回，他是真听见了。」 in its place;
the down on his lip, dawn and the black car told on the way on. Reading 今四: 23 min, 6 boards, 56%.
| # | scene · ¶ | the book | kit · level |
|---|---|---|---|
| 1 | j09-noise s4 (split) | 红薯 under the hoop, heading the misses back | 打地鼠 `hongshu` |
| 2 | j09-diban s15 (new scene, split) | 「再来一回。这回我吐气。」 — the band at 112 | 气走经脉 `shouhuan` |
| 3 | j09-dongzhi s10 (split) | 「吃过什么没有？」 — 马小宝's eyes: don't tell | jinchat `jijiu` (face) |
| 4 | j09-dongzhi s32 (split) | 冬至夜 in the dark: listen first | 打地鼠 `ting` |

Over after: 最后一罚's first miss → the final (j09-final) 2,294, the told match.

### 第九回 (h10): +8 → built 6
**Built 2026-10-26:** ① 船 dropped: at the boatyard 阿禾 only watches 刘船匠 plane boards and reads his ledger (no action) ·
② 阿禾 in the borrowed red (jinchat `jiayi`, 「先对着我，练一遍。」 → 「这新娘子……太好看了……」) in a new 01-jingtai (the inn's well,
01-ye's `shrine` passage split at the dress) · ③ 数到三十 dropped (was 时机): it sits inside 漳水立起's way on (01-altar `send`),
the set piece read whole · ④ 河伯明鉴 (jinchat `bingyi`, 「凡人的嘴」 → 「没有一样瞒得过我」) and ⑤ 瓦砾 (华容道 `wali`, painted; kouzi's
layouts mirrored, solved in 12 · 15 · 19) in 01-tower · ⑥ 一口气 (气走经脉 `qianshui`) in a new 01-qianshui (01-deep's head: the
dive down the pit), inside the 河伯 lock · ⑦ 赵昂 under the willow (jinchat `zhaoang`, 「……二十五个。」, 「因为天下，该归于一。」) in a
new 01-zhaoang (01-cauldron's `take` split at the willow), inside the lock · ⑧ 嗓子 (气走经脉 `sangzi`) in 01-end, the rest waits on
it. The 河伯 beat's scenes: altar · rise · tower · qianshui · deep · cauldron · zhaoang · laojing. 调息 two. A `h10` group in
the 游戏厅. Reading 第九回: 43 min, 11 boards, fights and pieces, 64%.
| # | scene · ¶ | the book | kit · level |
|---|---|---|---|
| 2 | 01-jingtai e19 (new scene) | 阿禾 in the borrowed red: 「先对着我，练一遍」 | jinchat `jiayi` (face) |
| 4 | 01-tower s8 (split) | 「凡人的嘴。两千年来，我听得多了。」 | jinchat `bingyi` (face) |
| 5 | 01-tower s31 (split) | brick by brick off 老胡, the beam | 华容道 `wali` |
| 6 | 01-qianshui s16 (new scene) | down the pit in one breath | 气走经脉 `qianshui` |
| 7 | 01-zhaoang e8 (new scene, split) | 赵昂 under the willow: the ingot mark, 二十五个 | jinchat `zhaoang` (face) |
| 8 | 01-end s7 (split) | 阿禾's thread of qi into the girl's throat | 气走经脉 `sangzi` |

Over after: 01-ye and its errands (三老 · 河伯庙) → the well ≈ 2,800; the wedding (漳水立起, a set piece) ≈ 3,250; the
chapter's last telling (the rest) ≈ 2,216.

**大场面, later:** 鯥 up the bank (09-yishui), 漳水立起 is built, 筑基天象 is built. Each 回's "Built" note below
says what landed, what moved and why.

## 全文后的小游戏 — the first batch (plan 2026-10-26; built 2026-10-26)

**Built** (the go, the coordinator for Hanli): 25 boards across 第二回 · 今一 · 第三回 · 第四回 · 今二, each 回's
"Built" note below. Kit hooks (data levels, no scene names): 时机 (sneeze.js steps), 华容道 (layouts), 打地鼠 (rain.js
levels). The four 大场面 (满殿青 · 御剑落堂 · 饭桶出世 · 铜肚子亮了) are **later**, not this batch. `tools/balance.mjs --fit`
after the batch moved nothing (`fit.hold` keeps h05 · h07 · h08); typical days 古一 0.6 · 古二 3.1 · 古三 2.3 · 古四 7.4.
Still over the cap where the book has no action (rhythm.json): 第三回 蠪侄 → 测灵石 5,146 · 测灵石 → end 2,650 ·
人堆 → 三百级 2,470; 今一 十二正经 → 古籍部 2,312; 第四回 start → 小周天 3,918 (◆ 御剑落堂, later) · 小周天 → 一拳 2,386
(the key moment) · 萝卜 → 喂饭桶 4,535 (the beating; ◆ 饭桶出世, later) · 喂饭桶 → 断肋 2,484 (the 饭桶's comedy) ·
银月 → 今二 1,477 + 1,464 (◆ 铜肚子亮了, later); 今二 捡球 → 投篮 2,284 · 投篮 → 吸四吐六 2,201 · the tail into 古五 2,313.

**The plan as written (before the go):** Since 2026-10-26 the box plays the book's full text, and
the cap is 2,200 字 between play beats (scripts/rhythm.mjs, about 5 min at 450 字/min). The target is a main line that
is at most 60% reading, with no stretch over about 2,200. The rules, briefly:
- A board goes only where the book has action, never as filler.
- Mechanics vary within a 回, and no kit plays twice in a row. A riddle, a look or a set piece between two boards does
  not separate them (tools/arcade-rhythm.mjs `same`).
- A game never cuts across a key emotional moment.
- Inside a key-beat lock (00-waimen `beats`: rumen wm-ahe · wm-jiangtang · wm-zhoutian · wm-qingshi; chaifang
  wm-chaifang · wm-danlu · wm-diyilu), a board is a story board at its scene and needs no travel.
- A board in the middle of an exit's passage, or a second board in the middle of a `story_after`, needs a **scene
  split** (marked "split" below), as 00-tailu, 00-baicai and 00-zaotai were.
- Pay follows the standing rules. Before 入门 (古一–古三) a board pays nothing, and its grade writes a mark. After
  入门 (古四 on), the first clear pays 5 · 10 · 15 灵石 for plain · good · best (balance.json `boards`), and a replay
  pays nothing. A 今 board pays the 今 line's own 修为 by its minutes, and no 灵石 (rules/lines.mjs; each line its own, Hanli 2026-10-27).
- "¶" is the paragraph the board sits under, numbered as in the scene file: s = `story`, a = `story_after`, e = the
  main way on's passage. Every board is a new level of a kit that is already built: no new kit, no new engine.

### 卷一 over the cap today (full text, cap 2,200): 40 stretches
✔ = this batch brings it under (or to ≈ the cap). ◐ = shorter, but one piece of it is still over. — = a later batch.

| 回 | from → to | 字 | |
|---|---|---|---|
| 古一 | 00-zaotai → 00-heisong/carve | 6,494 | — |
| 古一/古二 | 00-yinyue{景=tengyun} → 00-deer | 3,870 | ✔ |
| 古二 | 00-rent → 00-halfyear · 00-halfyear → 00-notice | 6,946 · 5,676 | ✔ ✔ |
| 古二/今一 | 00-notice → j01-track | 4,922 | ✔ |
| 今一 | j01-track → j01-anatomy | 8,681 | ✔ |
| 古三 | 00-gate{景=chending} → 00-luoshu · 00-luoshu → 00-longzhi/subdue | 7,348 · 2,762 | ✔ ✔ |
| 古三 | 00-longzhi/subdue → end | 7,796 | ◐ |
| 古四 | start → wm-zhoutian · wm-zhoutian → wm-yaoyuan · wm-yaoyuan → wm-diyilu | 3,918 · 6,232 · 4,764 | ✔ ✔ ✔ |
| 古四/今二 | wm-diyilu → j04-gym | 9,885 | ✔ |
| 今二 | j04-gym → j04-line | 7,810 | ✔ |
| 今二/古五 | j04-line → wm-wangzuo/open | 12,062 | ◐ (古五's 8,022 is a later batch) |
| 古五 | wm-kunzhen → wm-xirang/swallow · wm-anhe → wm-kaikai · wm-kaikai → wm-chu{景=ershisan} · wm-chu{景=ershisan} → wm-qianye | 2,688 · 7,809 · 2,472 · 8,243 | — |
| 古六 | wm-qianye → wm-zhaojing · wm-dabi → wm-fushi/flip · wm-fushi/flip → wm-lun2/dodge · wm-lun2/dodge → wm-juesai/face · wm-juesai/face → wm-jiaxin · wm-jiaxin → end | 2,947 · 2,371 · 2,336 · 3,924 · 8,053 · 2,628 | — |
| 今三 | start → j07-dark · j07-dark → 09-snow/feed{景=huochai} | 6,029 · 6,547 | — |
| 古七 | 09-snow/feed{景=huochai} → 09-jiuge · 09-jiuge → 09-furnace · 09-furnace → 09-lingcao/fight · 09-lingcao/fight → 09-yishui · 09-yishui → 09-futian/spar · 09-futian/spar → 09-dabi | 2,669 · 3,066 · 5,519 · 5,216 · 3,578 · 3,069 | — |
| 古八 | 09-dabi → 09-cliff/take | 6,540 | — |
| 今四 | start → j09-noise · j09-noise → j09-final · j09-final → 01-altar/send | 3,967 · 2,294 · 9,526 | — |
| 古九 | 01-rise/stand → 01-deep/seal · 01-deep/seal → 01-laojing/dodge · 01-laojing/dodge → end | 4,421 · 2,757 · 4,362 | — |

### 第二回 (h02): 7 boards (today: 5)

**Built 2026-10-26 (the go, the coordinator for Hanli):** ② 吓马三 (new scene 00-bluff, jinchat `masan`, the 古 look
`face`) · ④ 洗髓 (00-sleep, qimai `xisui`) · ⑤ 镜光 (00-halfyear's second board, qimai `feather` re-titled: the same skill,
「吐得比一根头发还细」; the board before the mirror's passage, the book's telling after it) · ⑦ 吴婆婆 (00-notice's second
board, jinchat `wupo`). ⑥ 柴垛 dropped (the coordinator: the weakest). Then, on the kit hooks: ① 上崖 as 时机
`shangya` (a 禹步 slot: the climb read as grab · push · let go), ③ 银色的血 as 打地鼠 `xue` (the eight stumps, the board after
「拿身子挡着风」), and ⑥'s slot a chat: 舅舅 at the table (jinchat `jiujiu`). No stretch of 第二回 is over the cap now.

| # | scene · ¶ | the book | kit · level | len | why it fits | pays |
|---|---|---|---|---|---|---|
| 1 | 00-cliff s16 「它没有说话，可趴在他肩上的那团毛…」 | the climb back up the crack: left wrist dead, right hand on one 荆条 at a time, her claws tightening each time he lets go (exit e1) | 禹步 rhythm · 上崖 | 45 s | a climb with a real read: grab, push, let go on her grip. (攀 was cut 10-16 as a 7 s button; this one has to be a rhythm, his call) | 0 · grade mark |
| 2 | 00-rent e1 「小满站在他爹身后，轻轻踩了一下他爹的脚后跟。」 (split) | the ghost tale that wins the bow back: 白衣服、没有脚、吃饼、「弓呢？」 | AI chat (bingzhai shell) · 吓马三 | 60–90 s | 马三 is the model, and the rules hold his nerve. The book's four turns are what land, and 讨饼债 proved the shell. The book's own telling follows | 0 · mark `bow-bluffed` |
| 3 | 00-xiuxian s4 「它一整天都没醒。身子还是凉的…」 | her silver blood dripping on the straw like frost; he holds her and shields her from the wind | 打地鼠 (rain) · 银色的血 | 40 s | 接雨's hands again: catch each drop before it marks the 柴垛. 藏本王 begins that night. It echoes 古一's basins | 0 |
| 4 | 00-sleep s1 「他脱了衣裳，把那块木牌挂在柴垛的一根枝杈上…」 | 洗髓: pain out of the bones, an arm bitten, not a sound | 气走经脉 · 洗髓 (`xisui`, built) | 60 s | the level was drawn for this night (09-30) and is idle in the 游戏厅 | 0 |
| 5 | 00-halfyear a23 「两个家丁踹开门，把小满从炕上拖了出来…」 (split) | the mirror's light crawls across the snow toward the 木牌; 爹: 「气往脚底下沉」; he breathes out thinner than a hair | 气走经脉 · 藏息 (`cangxi`, built) | 60 s | the book's own breath test, and 爹's line is the lead card. The level was cut from 古六 (10-19) and fits better here | 0 · grade mark |
| 6 | 00-halfyear a43 「第二天，下了雪。隔了一夜，柴垛朝着路的那一面…」 (split) | the wood stacked into a wall overnight so nothing shows from the road | 华容道 · 柴垛 | 60 s | the night's work, done by 爹 in the book, is the player's here: slide the logs until the 柴垛 hides its top. It keeps the 藏 thread. **Weakest of the seven**: his call, else this stretch reads 3,523 | 0 |
| 7 | 00-notice a10 「走的前一夜，小满去了一趟村东头。吴婆婆…」 | 吴婆婆's nine idle sayings and the one that saves a life | AI chat (twenty shell) · 九句废话 | 60 s | the book sets the game itself: find the one true line among nine | 0 · mark |

Order: ①禹步 → 射鹿 砸寨 → 抬鹿 守墙关 → 算账 割绳子 → ②AI → ③rain → ④qimai → 雪夜柴垛 守炉 → ⑤qimai → ⑥华容道 → 水桶落井 qimai → ⑦AI.
No kit plays twice in a row.
Stretches after: 1,741 (from 古一) · 2,129 · 736 · 1,785 · 1,135 · 2,083 · 1,964 · 1,764 · 2,153 · 1,191 · 2,332 ≈ · 1,055 · 1,760 (into 今一).

### 今·一 (j01): 5 boards (today: 2)

**Built 2026-10-26:** ① 那一圈 (j01-track's first board, qimai `yiquan`, after 「今年体测，你是头一个吐的。」) · ③ 十二正经 (new
scene j01-loop, qimai `jingluo`: the bead his arms tracing one line three times round) · a chat for ⑤: 葛奶奶 at the
rare-books door (j01-anatomy's first board, jinchat `ge`, face to face) in place of 禹步 · 爬六楼 (no kit work for 禹步; the
book's talk there). ④ 膈肌 dropped (it would sit next to ③'s qimai). ② 别抖 as 时机 `biedou` (new scene j01-weigh, split
from j01-track's way on).

| # | scene · ¶ | the book | kit · level | len | why it fits | pays |
|---|---|---|---|---|---|---|
| 1 | j01-track s10 「他最怕的，就是这一笔。他提着一袋自己的午饭…」 | the 1,000 m: dead at 400, sick, and he does not sit, walking the lap out | 气走经脉 · 一千米 | 45 s | the 今 line is breath. The lap walked out is why 阿禾 takes him | 0 |
| 2 | j01-track a20 「「这是皮褶卡钳。捏一捏皮下有多厚…」」 | the skinfold calipers: ticklish, a shiver at each pinch, 「再抖…」 | 时机 (sneeze kit) · 别抖 | 30 s | a read: hold still as the calipers come. Light, and the book's own comedy | 0 |
| 3 | j01-anatomy s17 「他的手停在胸口，愣住了：绕了一圈…」 | arms up in the dorm, tracing the twelve channels on his own body: a loop | 配对 (lianliankan) · 十二正经 | 60 s | link each channel to the next (hand ↔ foot, 阴 ↔ 阳). The book's insight is the order itself | 0 |
| 4 | j01-anatomy s32 「傍晚他一个人去体育场，要拿肚子喘…」 | belly breathing on the track, done backwards (「你练反了」) | 气走经脉 · 膈肌 | 45 s | the diaphragm from the anatomy class: in down, out up, and his feet lose the count | 0 |
| 5 | j01-anatomy s54 「回宿舍的路上，他攥着抄了字的纸…抬头…」 | up six floors on 葛奶奶's 「先吐」, not winded | 禹步 rhythm · 爬六楼 | 40 s | steps on the out-breath, the old 十八楼 replayed | 0 |

Order: (古二 ⑦AI) → ①qimai → 投一个 砸寨 → ②时机 → ③配对 → ④qimai → ⑤禹步 → 六一七 jinchat.
Stretches after: 1,760 · 2,107 · 2,149 · 2,244 ≈ · 1,637 · 1,616 · 1,035 · then retest + 古三's road 1,921.

### 第三回 (h04): 5 boards + 1 大场面 (today: 2 boards, 洛书, 1 fight)

**Built 2026-10-26:** ① 人堆 (00-gate's second board, 华容道 level `crowd`: the 码头's porters, painted by
tools/paint-huarong-crowd-flux.py; the morning after it is a new scene, 00-shijie, both ways up start there) · ② 三百级
(new scene 00-steps on the steady way, qimai `sanbai`) · ④ 石蛋 (new scene 00-linzi before the wood — a fight's way on
waits on its win alone — jinchat `shidan`) · ⑤ 测灵石 (00-hall, qimai `celing`). ③ 腿缝里 as 时机 `tuifeng`, 00-steps' second board.
The 大场面 满殿青 is later. Over the cap, as planned: 蠪侄 → 测灵石 and 测灵石 → the 回's end (no action in the book).

| # | scene · ¶ | the book | kit · level | len | why it fits | pays |
|---|---|---|---|---|---|---|
| 1 | 00-gate a18 「这一身白，小满背上的汗毛先立了起来…」 (split) | the white robe on the 码头 testing children with his grey stone; 小满 slips behind a porter | 华容道 · 人堆 | 50 s | keep a body between you and his eye: slide the crowd. 藏, the 回's first move | 0 |
| 2 | 00-gate a32 「一试考腿：三百级石阶，一级齐膝高，一炷香…」 | the 300 steps in one stick of incense: 三步一吸、三步一呼; 舅舅 stopped at 170 | 气走经脉 · 三百级 | 75 s | 爹's breath rule is the mechanic, the incense the clock, the 160th step 舅舅's | 0 · grade mark |
| 3 | 00-gate e9 「他站在那里想了一想。他爹说过，堵在前头的东西…」 (split) | the 滑竿 blocks the steps; he crawls under, through the bearers' legs | 时机 (sneeze kit) · 腿缝里 | 40 s | watch the bearers' stride and dart through the gap | 0 |
| 4 | 00-longzhi s7 「石蛋排在他后头，挨着他蹲下了…」 | 石蛋, one mark on his tally, asks him 「你算得出来」 | AI chat (bingzhai shell) · 石蛋 | 60 s | his only conversation before the claw. Played before the death, never across it | 0 |
| 5 | 00-hall s32 「他把手放在测灵石上。」 | the stone: what does it see of the one asleep in his 木牌? 「藏。」 | 气走经脉 · 藏息 (a `cangxi` level) | 45 s | the mirror's lesson from 古二, kept at the stone. Then the five dim colours | 0 |
| ◆ | 00-hall s12 「是青。起先只是石头肚里一点…」 | 阿禾's 天灵根: green fills the stone, then the hall | 大场面 · 满殿青 | — | the 回's wonder. Between the grief of 石蛋 and the long line, a game would be filler | — |

Order: 泗水路 守炉 → 沉鼎山 piece → ①华容道 → ②qimai → ③时机 → 洛书 → ④AI → 蠪侄 斗法 → ◆ → ⑤qimai.
Stretches after: 293 · 227 · 1,588 · 2,201 ≈ · 1,610 · 1,949 · 2,234 ≈ · 528 · **3,361** · 1,785 · **2,650**.
The two left over have no action: 石蛋's death and the 测灵石 line, then the 考牌 raised, 舅舅, and the grave. These
are the book's landing, so no game goes there.

### 第四回 (h05): 7 boards + 3 大场面 (today: 3 boards)

**Built 2026-10-26:** ① 一拳 (wm-qingshi, 时机 `qingshi`, painted: 砸寨's story throws are TypeScript levels in a bundle,
port work) · ② 周衡 (new scene wm-zhishi at 外门, jinchat `zhouheng`) · ③ 萝卜 (wm-yaoyuan's second board, 时机 `luobo`) ·
④ 断肋 (new scene wm-xunye, qimai `duanlei`) · ⑤ 阿禾 (new scene wm-duizhang, jinchat `duizhang` after the hearing, in
place of 紫玉参: the hearing is 阿禾's, not his) · ⑥ 铁刷子 (new scene wm-yan at 外门, qimai `tieshua`) · ⑦ 银月 (new
scene wm-baoming, jinchat `yinyue-pill`, in place of 开炉 · 保命). wm-diyilu's way on is now four scenes inside the
woodshed lock; 留给爹 keeps its grant and mark. The three 大场面 are later.

| # | scene · ¶ | the book | kit · level | len | why it fits | pays |
|---|---|---|---|---|---|---|
| ◆ | wm-jiangtang s6 「头一讲那天，钟敲过了…」 | 褚先生 lands at the lecture hall on a sword (rumen lock) | 大场面 · 御剑落堂 | — | the first flight he sees. 公中 and the lecture have no action | — |
| 1 | wm-qingshi s1 「崖顶有一块大青石，比他还高出一头…」 | the first night's power: a fist into the big 青石 (rumen lock) | 投掷 砸寨 · 一拳 | 40 s | pull the warmth into the arm, then release. Placed after 小周天's moment, never in it | 5 · 10 · 15 |
| 2 | wm-yaoyuan s17 「他从抽屉里取出一块木牌…」 | 周衡's 执事房: the 巡夜令, 马小宝 butting in, 银月's 「一个月多一株」 | AI chat (haggle shell) · 只认账 | 60 s | 周衡 is the model and takes only 账. Win the 令 and terms in his own coin | 5 · 10 · 15 |
| 3 | wm-yaoyuan e1 「它停下嘴，看了看萝卜，又看了看他…」 (split, after 守炉) | the 狰 and the 萝卜: 「你在侮辱谁？」 | 时机 (sneeze kit) · 一根萝卜 | 45 s | hold still while it sniffs, and offer when it looks. Its 今 twin is 今二's dog | 5 · 10 · 15 |
| ◆ | wm-danlu s2 「它平日嘴那么毒…『呸』」 (chaifang lock) | 银月 spits out the 饭桶 and fades: 「下次，打回去」 | 大场面 · 饭桶出世 | — | after the beating, which is a key moment and gets no board, the 回's wonder | — |
| 4 | wm-diyilu e7 「那天夜里，子时，他翻不过墙…」 | the patrol nights on a broken rib: 「一口气吸不到底，他就不吸到底」 | 气走经脉 · 断肋 | 45 s | a breath game with a broken rib: short draws, long out | 5 · 10 · 15 |
| 5 | wm-diyilu e21 「「不是昨夜。」」 (split) | the 紫玉参 frame-up and 阿禾's 对账 | AI chat (duanan shell) · 紫玉参 | 75 s | 断案 · 紫玉参 was written for this case. The 巡夜簿, the 食盒 and the leaf are its evidence | 5 · 10 · 15 |
| 6 | wm-diyilu e47 「褚先生是给人从讲堂里请过来的…」 (split) | 褚先生's 验: an iron brush through the channels for a cup of tea | 气走经脉 · 铁刷子 | 45 s | hold the line steady while it scours, so the broken rib shows | 5 · 10 · 15 |
| 7 | wm-diyilu e61 「他想，多送些，出的总该好些，便不停手…」 (split) | 「给我一样保命的」: thirty mouthfuls, then the wooden 牲口 | 开炉 (kailu) · 保命 | 60 s | the book's feed is a 开炉 pot. The kit's own grades (凡 · 有用) end on its joke | 5 · 10 · 15 |
| ◆ | wm-diyilu e83 「先是绿锈底下透出一线金…」 | the 九转还魂丹 thrown in: the pot lights and breathes, and out comes one 聚气丹 | 大场面 · 铜肚子亮了 | — | the 回's comic payoff, then 银月 cries | — |

Order: ◆ → 小周天 qimai → ①砸寨 → ②AI → 药园巡夜 守炉 → ③时机 → ◆ → 喂饭桶 割绳子 → ④qimai → ⑤AI → ⑥qimai →
⑦开炉 → ◆. No kit plays twice in a row. qimai appears three times, never next to itself.
Stretches after: 2,271 ≈ · 1,647 · 2,386 ≈ · 2,304 ≈ · 1,542 · 527 · 2,104 · 2,133 · 2,484 ≈ · 1,190 · 1,716 · 1,219 · 899 · 913 + 今二's gym.
Three of these are just over the cap, for reasons in the book:
- 2,386: 小周天 is the key moment, so nothing cuts it.
- 2,304: the qingshi run into 执事房.
- 2,484: the 饭桶's comedy and the 回春丹 choice, with no action before the night patrol.

### 今·二 (j04): 4 boards (today: 2)

**Built 2026-10-26:** ① 卧推 (j04-gym's second board, qimai `wotui`) · ② 嘀声 (new scene j04-trial, 时机 `didi`, in place of
禹步) · ③ 捡球递水 (j04-line's first board, 打地鼠 `qiu`; eased after a live casual hand flooded) · ④ 吸四吐六 (j04-dog,
qimai `xisi`, before 「他慢慢侧过身子」). All pay nothing.

| # | scene · ¶ | the book | kit · level | len | why it fits | pays |
|---|---|---|---|---|---|---|
| 1 | j04-gym a24 「他把杠放下来，吸气，肚子鼓起来，绷住，往上推——「呵」 | 阿禾's bench lesson: brace, breathe out on the push, five at 30 kg | 气走经脉 · 卧推 | 45 s | the opposite of the blackout: out-breath on the lift | 0 |
| 2 | j04-gym a59 「头一项体能，二十米往返跑…」 | the beep test, each beep quicker | 禹步 rhythm · 嘀声 | 50 s | the book is a metronome | 0 |
| 3 | j04-line s4 「沈芒坐在白队板凳的最末，坐了五十七分钟…」 | the bench: 19 balls fetched, 31 bottles handed out | 打地鼠 (rain) · 捡球递水 | 30 s | his whole game that day, in the book's own numbers. Then he is sent on | 0 |
| 4 | j04-dog s13 「他把红薯掰成两半…手背贴地…」 | the dog with a horn of fur: crouch, eyes down, 吸四吐六, the 红薯 on a flat palm | 气走经脉 · 吸四吐六 | 45 s | the pulse lesson used for real. It mirrors 古四's 狰 and 萝卜 | 0 |

Order: (古四 ◆) → 视频 jinchat → ①qimai → ②禹步 → ③rain → 白线上 砸寨 → ④qimai.
Stretches after: 2,377 ≈ (古四's tail + the gym's set-up) · 1,678 · 1,899 · 2,104 · 2,129 · 1,934 · then 2,106 + 古五's
8,022, which is the next batch.

### Totals and what waits on Hanli
- 28 boards and 4 大场面, all on built kits: 10 are 气走经脉 (8 new levels, plus the built `xisui` and `cangxi`), 5
  are AI chats, and 3 use the sneeze-kit 时机.
- 9 scene splits.
- Reading share by 回 (450 字/min, a board 3 min, a 大场面 about 1 min, from the 10-26 counts): 第二回 39/70 min,
  56%; 今一 25/44, 57%; 第三回 36/61, 59%; 第四回 46/76, 61%; 今二 24/40, 60%.
- Waiting on his go:
  - the batch as a whole;
  - ⑥ 柴垛 (华容道) in 第二回, the weakest;
  - 禹步 as the climb kit (攀 was cut 10-16);
  - the two over-cap stretches left in 第三回;
  - after it is built, re-fit the 层 (`tools/balance.mjs --fit`; the 10-26 hold in balance.json `fit._hold`).

## Before 入门 — five boards (Hanli 10-16, second cut)

Hanli 10-16 「入门前的怎么办? 减少数量, 推动剧情」: before 入门 only five boards stand —
**第一回** 接雨 `rain-basins` · 拽爹上崖 `fall-storm` · 喂饼 `bread-share`; **第二回** 射鹿 `deer-wind`;
**第四回** 洛书门 `gate-luoshu` (the village maps aside). Cut from their scenes (`show`, `offers`,
the exit's `needs`; each passage merged whole, `story_after` into `story`): 忍字 `masan-taunt`,
认路 `yinyue-way`, 烙饼 `kitchen-griddle`, 算账 `rent-scale`, 吹鹅毛 `feather-breath`, 练功
`halfyear-carry`, 忍 `xisui-hold`. Their tasks, modules and the three rope levels stay in the tree
(a save holding one offered lets it go on load). The cards still come: 「先看风，后看鹿」 with 射鹿;
「吐纳 · 先吐」 now from the 00-halfyear passage (爹's line), as a story card. No line read a cut
board's mark. The reading cap gives way here — the story is the point (tests/opening-beats.test.mjs
holds the five). **Relaxed 10-20** (Hanli: 「可以, 放宽, 把那三关加进去」): the three built 割绳子 levels
忍字 · 认路 · 算账 are back in their scenes (§ 读太长, below) — eight boards before 入门; the old weak boards (吹鹅毛,
练功 · 半年挑担, 忍 · 洗髓, 烙饼) stay cut. The same day two 气走经脉 levels broke the longest read (§ 读太长 › round two):
挑水上坡 in 00-halfyear (on 练功's old task id, a new level) and 今一's 边跑边念 — nine 古 boards before 入门, two 今.
Hanli 10-19 「留着」: 扔石听声 `cave-stone` (row `caveecho`, 00-cave, before 喂饼) stayed in 第一回 as a
sixth board — then, the same day, approved to go with 射鹿 · 等风: **cut again 10-19**, the 10-16 way —
00-cave's passage whole again (word for word), 喂饼 the scene's one board; the task (marked `cut`, so a
save holding it offered lets it go on load), row, module and bot stay for the 游戏厅.

**第一回 at six, four kits (10-21**, Hanli: 「用塔防作为主力」「7个游戏可以防止阅读过长」, then 「按你的建议来」; the order
doc/games-plan-juan1.md's): **接雨** `rain-basins` (00-shiao) · **守白菜** `baicai-hens` (守墙关 `baicai`, new scene
00-baicai — 00-shiao's morning split word for word after 「……也从不空手走。」; the board where the book's 芦花鸡 pokes
through the 篱笆, 「阿禾，守白菜呢？」 and 「今天这一回不算，还没撵完」 read after it) · **忍字** `masan-taunt` (now 气走经脉 `renzi`,
the kit's first level: the cake's smell slides down his throat, the breath pressed back down; tauntrope stays in the 游戏厅)
· **拽爹** `fall-storm` · **守火** `cave-fire` (守炉 `shouhuo`, 00-cave's first board: its passage split at 「……火堆挡在洞口，
野兽便不敢进来。」, 「然后他从怀里摸出了两样东西……」 read after it) · **喂饼** `bread-share` (the cave's second board). **认路 cut**:
00-yinyue reads whole to 带她出谷, `yinyue-way` marked `cut`, wayrope stays in the 游戏厅. 守白菜: hens (`luhuaji`, the
book's own, a `shoo` row — not a creature), 阿禾 pokes with her 竹竿 (the 剑阵 line, renamed by the level's `cards`), 小满
beside her throws 土坷垃, a hidden range line, no opening pick, no 结印, one card after wave 1; bots: human 30/30 (★3 mostly),
any card wins, no card loses, ~53 s. 守火: no talismans, no skills; the fire is the 炉 and burns down (`fire`), 枯枝 at the
cliff's foot fetched and fed, eyes in the dark (`yanjing`, a `shade`: the book names no beast, 「野兽便不敢进来」 — the
plan's 野猪 left for Hanli) shy from its light; 小满 throws stones; bots: human 20/20 ★3, a first-timer who fetches only
when it is low 20/20 mostly ★2, nothing done loses at 52 s, ~104 s. Reading (rhythm.mjs, 卷一's 古一 after the cut):
start 178 · 568 · 756 · **3,686** (00-masan → 黑松岭, unchanged) · 659 · 1,198 · 43 · 815 · 630 · **1,721** (00-yinyue's
银月 piece → 00-deer, 认路 cut).

**守灶台 in, 拽爹 cut (10-22**, Hanli: 「就是在第一次收租那里, 马小宝推倒小满后. 加一个塔防类的. 塔防好几种呢, 可以用没出现过的」 ·
「可以马小宝, 马三两个boss从中路冲下来, 带一堆家丁等」; earlier 「拽爹上崖 有点奇怪」). 第一回 stays at six: 接雨 · 守白菜 · 忍字 ·
**守灶台** `masan-zaotai` · 守火 · 喂饼 — the 回's third 塔防, on the kit not yet in the story (守山门, its first story level
`zaotai`). 00-masan's two ways on (照他的话说回去 · 攥紧拳头) end at 「「啪嚓」一声，碗在地上碎成了七八片。」; the passage goes
on, word for word, in a new scene **00-zaotai**: 「小满仰面躺在地下，望着屋顶那个窟窿，一时竟忘了起身。」, the board (his
daydream on the floor), then the book's next line wakes him — the overnight raindrop on his 眉心 — and the rest of the
night by the way he took (its two exits fork on the other way's mark, `needs.no_mark`: one shows, the win takes it; the
condensed cut takes the raindrop sentence from the book). Imagination, not a win over the 马家: the book says
「现在打不过」, the bowl is still broken after it, the lead card says it is a daydream. **拽爹 cut**: 00-fall reads whole to
把爹拽回山壁 (it was never split: the board stood after its last line), `fall-storm` marked `cut`, fallrope in the 游戏厅
under 旧版 (`replaced: "cut"`, `why`). The level: § 撒豆成兵 · 守山门 › 守灶台.

**古二 · 古三: three 塔防 more (10-22**, the 卷一 plan's rows; Hanli 10-22: 「你说的1-6 都是好主意, 按你说的改一遍. 关键是能留住玩家」 ·
「塔防有多种子类型, 换着来就好了」). 第二回 is now 射鹿 (投掷) · **抬鹿下山** `deer-carry` (守墙关 `tailu`: new scene 00-tailu, 00-deer's
way on split word for word at 「那副门板，到底没有白扛，抬了一头鹿。」; 野猪 down the two trails of the 溪 (`paths`) at the 门板,
小满 with 爷爷's bow, 老周 throwing stones; no opening, no 结印) · 算账 (割绳子) · **雪夜柴垛** `halfyear-chaiduo` (守炉 `chaiduo`:
00-halfyear split after 「自己穿一件单褂。」, the rest in `story_after`; the 柴垛 is the 炉 (`furnaceArt`), snow, night — he sees
and throws less far — 小满 alone, every tap an order (core.js `direct`)) · 水桶落井 (调息): no two of a kind side by side.
第三回 opens on **泗水路** `gate-sishui` (守炉 `sishui`: 00-gate split after the road; the camp fire to feed, 舅舅 asleep by it
to `keep` — a boar near him may turn for him and gnaw; then 沉鼎山's piece opens the rest). Bots (20 seeds; a first-timer
looks every 1.6 s), made a little harder the same day (Hanli 10-22, after 守灶台: 「难度可以稍微提高一点」 → 「好的」 — 第二回 a
touch harder than 第一回, 泗水路 at least as hard as 雪夜柴垛): 抬鹿下山 human 27/30 (81% over 120 more seeds; ★ spread; was
30/30 ★★★), any card 24/30, none loses, ~95 s; 雪夜柴垛 first-timer 17/20 (77%; was 20/20), slow 8/20 (was 18), nothing
done 2/20, ~90 s; 泗水路 first-timer 16/20 (74%; was 20/20), slow 11/20 (was 19), nothing done 0/20, ~115 s. Reading:
第二回's 6,080 between 算账 and 水桶 is now 3,385 · 2,695 (the plan's 大场面 镜光 would cut the second). Open for Hanli: 老周's
stones and the lead cards' second lines are the game's, not the book's.

**Two more for 守灶台 · 坠谷 (10-22**, Hanli: 「1-6 都是好主意, 按你说的改一遍. 关键是能留住玩家」): the daydream is the game's
**first 结印** — one simple seal where a camera is, 剑诀 → 飞剑 (`from: null`; before 古六 only the one-seal move), through
the shared dock (its lead line, the first-time bubble 「对着摄像头，比个剑诀——飞剑就出去！」), the call 「做梦嘛——当一回仙人！
结印！」, its first cast played big (`jieyin.firstCast`: the world slows a beat, 「飞剑！」 on a ribbon); no camera, the same
level. And 00-fall's empty slot is a ~10 s 大场面, **暴雨坠谷** (setpieces/zhuigu.js, three 水墨 paintings: the slope in the
storm · down the cliff · the vine and the moss), laid under the fall's paragraph (`{景=zhuigu}`, zh and en) — the
1,857-character read from 00-fall to 守火 is now 828 · 坠谷 · 1,029 (tools/arcade-rhythm.mjs). The read before it,
00-zaotai → 黑松岭's 刻记号 (3,409), is still over the cap — the next to break.

**第一回 at seven with 讨饼债 (first 二十问), plus a teaching 斗法 (10-22**, Hanli: 「你说的1-6 都是好主意, 按你说的改一遍. 关键是能留住玩家」 — meet
Linggen's two signatures, the AI that answers anything and the card fight, in the first hour): **讨饼债** `yinyue-what`
(00-yinyue, games/bingzhai.js + bingzhai-rules.js, the AI kit's first story board; it was 二十问 · 银月 till Hanli played it 10-22:
「这个设计不太好. 太简单, 反倒不知道是答案.....怎么改一下呢?」 → 「可以, 试一下」 — guessing "fox" was too easy, and the answer
didn't feel like one): the passage split word for word after 「……烂成这样。」 — she has named herself 妖王 and is eating his
breakfast corner; the card says the goal plainly, **让她认下这笔饼债**. He talks to her (typed on the board, or said to @银月 in the
chat — those count too); she answers as herself in the game's chat, dodging in character, and gives in only to a good case —
evidence (the bite on his 虎口 through the patched coat, the crumbs, the fire and the fever all night), wit, a dare, a bargain;
never on a lazy first 「你欠我饼」. **The win is her reply**, checked page-side: a sentence of hers that owns the debt
(`admits`: 欠你…饼 · 本王欠你…饼/债 · 这张饼…记下了 · 饼债…认 · I owe you one / owes you a flatbread …, a data list with
negation, echo and scoff guards — 「本王才不欠你」, 「你说本王欠你一张饼？做梦」, "owes you nothing" don't count); her facts ask
her to say 「本王欠你一张饼」 when she truly gives in. Her first two lines from the board also carry the page's 「这一句你还不认」 (`hold`, `hold_lines: 2` — found live 10-22: one dare on the first line and she owned it; the facts alone don't hold her); every line after, `press` — a bare nag is no case (found live: four 「认不认？」 and she owned it). A line carrying the page's notes goes as a hidden turn (`[HIDDEN]`: the chat panel drops it — the notes were standing on his bubble); the board shows his words, the chat her replies. A line typed straight into the chat reaches her without `hold`/`press`. ≤ 10 lines, the way out after 4 (`stuck`, no 75 s clock); ★ by how soon
(≤ 3 · ≤ 6 · more); unowned at 10 the round ends and the story goes on — 「小满道：「……你是那只狐狸？」」 on is read after, and the
book's own 「一言为定。本王，欠你一张饼。」 there owns it either way (the done line too; no new book sentence). Owned sets the mark
`bing-debt` (read by no line yet). Unmet here (`joins` is 带她出谷's), she is
held on the stage for the round (rules/hergame.mjs `stage`: the scene's `her: "human"`, its own board) — the engine's
`companion.awake`, never `joined`: no moments, no card. The round's facts go to her in brackets on the first line
(`deal.context`: he is 沈小满, she calls him 凡人, her own name escapes her), as 画猜 sends its scene; every word she says is hers.
Live 10-22 (二十问, gpt-6-luna): ~2.3k tokens and 3–4 s a line (her guest turn), ≤ 10; skipped, the hold goes with the board. **The teaching 斗法** `fox-bite` (00-fox's 「脱下外衣，裹起它」): no 第一回/第二回 scene has 小满 fight a beast
(野猪 is the 蒙山 pool's, h05; the cave's beasts are kept out by the fire, which 守火 already plays) — the one face-off the book
writes is the hurt fox: 「他爹说过，受伤的野兽最凶，碰都别去碰」, then the coat, the bite, 「它不咬了」 (the exit's passage,
unchanged). So a 试 of nerve like the 三试: stand three of its turns (`foe-yinhu`, `foe-` so not in the 山海录; each bite lands 2, he
stands 20 — ending every turn still passes it); three 白给 cards, the book's: 枯枝 (「他捡起一根枯枝扔到坑边」 — a card that
strikes, 1), 补丁外衣 (the coat: a body that takes the bite), 不怕 (「不怕。我也掉下来了」, heal 2) — all in hand, so no 反噬 on the dry deck (the exit game's `foe.fatigue: false`, a fight's own word in data, 10-22); pays no 修为 or 灵石 and leaves no card and no loot — only the common 符 roll applies (one win in three, rules/arms.mjs drop; the builder, 2026-11-16: the note said "nothing paid" and the roll was never off). Rhythm after (with 守灶台 in, 拽爹 cut): 接雨 · 守白菜 · 忍字 · 守灶台 · 暴雨坠谷 (大场面) · **斗法** · 守火 · 喂饼 · **讨饼债** — no kit twice running (守灶台 and 守火 are different 塔防). **Hanli's call:** the foe is 银月 in fox form, and
「attack」 is taught as the book's probe, not a blow; the three cards borrow plates (石子 · 土偶 · 娘的饼) until painted.

## The throws — levels of 砸寨 (10-20)

Hanli 10-20: 「射鹿可以用砸寨代替. 其他投掷类都用砸寨的不同关卡代替」. Every throw in the story is a level of 砸寨, the one throw
kit (tools/zhazhai/src/data/throws.ts; a task's `deal.lv` names it; 游戏厅 `arcade.html?dev=1&game=zhazhai&lv=<key>`). A level
sets its place (a painted backdrop), its target (a body and a behaviour: `deer` bolts on a throw whizzing past and comes
back elsewhere, `gourd` shows its light only after a stone lands in the dark, `lu` turns every blow but at the wing root
while it breathes), props of wood and stone drawn as the things they are (log, boulder, pine, dead tree — a pine is
`fixed`: it takes an arrow and stands), and only the throws 小满 owns there (the card law). In story order, each tighter
than the one before — the share of a pull grid whose flight reaches the soft spot clear of what stands in the way
(tools/zhazhai/bot.mjs `windowOf`), times how much of the time it shows:

| beat | level | target | ammo | setting | room |
|---|---|---|---|---|---|
| 第二回 00-deer 射鹿 `deer-wind` | `deer-wind` | the stag, bolts | 箭 ×3 | the valley stream by day: a log on two stones, a pine, a dead pine leaning over it | 1.93% |
| 今一 j01-track 投一个给我看看 `jin-toulan` (10-20, the 调息 cut) | `toulan` | 马小宝's 摇杯 on a folding table behind the hoop | 篮球 ×3 (no trick) | the 百团大战 square: the portable hoop (a hidden backboard body under the painting) | 1.68% |
| 第五回 wm-anhe 暗河 `anhe-dark` | `anhe-dark` | 邹青松's gourd, lit by a stone | 石子 · 箭 · 石子 · 箭 | the dry underground river, dark: a boulder he crouches behind | 1.63% |
| 第六回 wm-qianye 讲堂试法 `qianye-qiajue` (10-20, the 调息 cut) | `jiangtang` | three straw dummies (`still`): behind a bench, behind a post, on a bench | 火弹 · 冰锥 · 金刃 · 火弹 — his 四层 (burst · split · dash, 金刃 cuts wood) | the back of the lecture hall | 1.49% |
| 古七 09-yishui 芦苇里那一等 `yishui-reed` | `yishui-reed` | the 鯥, its wing root on a breath | 短飞剑 ×3 (tap: dash) | the 沂水 shoal by night: driftwood on stones, 孙二狗's board and torch | 1.40% |

Bots (headless Chromium on the built bundle, a fake clock): a sensible hand (aims along the flight it knows, σ 0.6° and
1.2% of the draw; waits for a fled stag, the breath, the light) wins each 5/5 in two runs; a lazy one (a full draw at 45°,
never a tap) 0/5. The old 射鹿 board (`deerarc`, its forts, `throwkit`, `luwing`, smash.js, the old ink `deer.js`, their
bots, tests, art and sounds) was deleted with the port; the cut 扔石听声 (`cave-stone`) has no level.

**灵石 for a small game (Hanli 10-16):** after 入门, a board's first clear pays plain 5 · good 10 ·
best 15 (balance.json `boards`), on top of its grant, shown in the win line; a replay pays nothing,
before 入门 nothing. Rank: a task's `ranks`, else three 灵光 = best, else of its marks the first
best, the last plain, one between good; no marks = plain (a reading — his to change).

## Cut 10-16

Hanli 10-16 「按你说的删减吧」: the clearly weak beats go — his eight (扔石听声 · 听 · 忍字 · 认路 · 攀 ·
算账 · 算盘 · 追踪). No other row says a bot wins it in seconds with one obvious answer (the prologue
table is the only one with times; every other ≤8 s row is one of the six), so none was added.

- **Cut (5):** 追踪 `track` (00-heisong — the stone clue alone gates the chase), 听 `listen`
  (00-storm), 扔石听声 `stone` (00-cave), 攀 `climb` (00-cliff), 算盘 `abacus` (00-uncle). Board,
  task, registry row, bot, module and tests gone; a scene's passage split for its board (00-storm,
  00-cave) is whole again, word for word. A save holding one offered lets it go on load; one done stays.
- **Kept for the reading cap, replace with 割绳子 (3):** 忍字 `taunt`, 认路 `way`, 算账 `scale` — each cut
  would open a stretch over 1,500 字 or lengthen one already over (numbers in the column).
- **Rhythm** (`rhythm.mjs`): 23 stretches over the cap in 卷一 before (7 in the prologue), the same 23
  after, none longer — the stretches the cuts joined stay under: 黑松岭 → 拽 659 字, 认路 → 射鹿 1,457,
  练功 → 开山门 1,441; 拽 → 喂饼 1,241 (00-cave's whole passage now leads into 喂饼).
- **得牌 rows that died:** only 追踪's **? (his tracking)**. Every other cut row was **no**. The cards
  agent (doc/cards.md) picks another source for a tracking card, if Hanli wants one.

### 割绳子 slots (Hanli 10-16: 「不好玩的砍掉, 用割绳子代替」)

Fewer game types, on proven mechanics: where a beat was cut, or is kept only for the reading cap, a
割绳子 level goes in its place — level data for the 喂饼 module (being extended now: generated levels,
灵气泡, 荆棘, regrowing vines), not a new game. Until a slot's level exists its old beat stays (the
three cap rows), so the rhythm lint stays green; a cut slot already green stays empty until then.
Each slot: the scene, what the book drops or steers, the element it brings.

| slot | scene (task id to give it) | the book's reason | what falls / is steered → goal | element | priority |
|---|---|---|---|---|---|
| 算账 | 00-rent (`rent-scale` → `rentrope`) | 「肉二十斤，抵今年的。」 — the meat onto 马三's steelyard | the venison, hung by vines → swung onto a stone chute → the steelyard's pan (re-laid 10-20, round two) | 乌鸦 (race it: the other vine first) | **built 10-16 · in 00-rent again 10-20** |
| 忍字 | 00-masan (`masan-taunt` → `tauntrope`) | 「学声狗叫，给你舔一口。」 — 小满 won't beg | the 桂花糕 on its string → back into 马小宝's own mouth (the book's; a yard dog's until round two, 10-20) | 弹竹 (bounce it over), a puff | **built 10-16 · in 00-masan again 10-20** |
| 认路 | 00-yinyue (`yinyue-way` → `wayrope`) | 「先带本王出去。」 — out of the valley | the little fox, swung into a 灵气泡 → the moss at the valley mouth | 灵气泡 (swing in, pop), a puff along the roof | **built 10-16 · in 00-yinyue again 10-20** |
| 扔石听声 | 00-cave (cut; empty) | 「先往里扔一块石头，听了听」 | a stone → the shallow hollow (it must knock on rock, not fall in the deep one) | slab (the knock: hit the ledge) | 2 |
| 攀 | 00-cliff (cut; empty) | 右手抓一根荆条; 爹's hand at the top, 老周's rope | 老周's rope-end lowered → 小满's right hand | 荆棘 (thorns cut a vine they touch), regrowing vine | 2 |
| 追踪 | 00-heisong (cut; empty — the stone clue is the beat) | the prints break at the grey stone; the deer crossed the stream | a carved bark chip → the moss-scraped grey stone across the stream | wind (the stream's push, sideways) | 3 |
| 听 | 00-storm (cut; empty — 拽 follows at once) | the birds stop; the cloud presses down; back by the marks | — (leave empty: 拽 is the next scene's board) | — | — |
| 算盘 | 00-uncle (cut; empty) | the night's sums; 「五两银子，一年」 | five taels → 舅舅's purse (only if Hanli wants a beat here) | regrowing vine | 3 |

**The module's tools** (rope.js `ELEMENTS`, each data-declared, taught the first time with a ring and a line):
风 (puff) · 灵气泡 · 荆棘 · 会再长的藤 · 弹竹 · 双印 (twin seals) · 乌鸦 (crow) · 坠 (a weight on a strap under the thing, 拽 10-19; story only, not in the 饭桶's days). The 饭桶 brings them one a day
(days 2–8); the three story beats teach 弹竹 (忍字), 灵气泡 (认路) and 乌鸦 (算账). Not built yet, proposed:
浮空符 (flip the thing's gravity a moment — a 符 he owns, so the card law gates it), 磁石 (pulls metal: 火柴, 铜钱),
旋风 (spins and lifts it).

**Level-data proposals for the other slots** (each a 割绳子 level frozen from rope-gen.js with its tool, its book line
quoted, the page's skip and the task's pay — Hanli picks which to build):
- 攀 (00-cliff): 老周's rope-end lowered by vines to 小满's right hand; 荆棘 on the wrong swing, a regrowing vine
  that catches it again if he waits — 「右手抓一根荆条」.
- 追踪 (00-heisong): a carved bark chip carried by the stream's wind (a long puff band) to the grey stone across.
- 算盘 (00-uncle): five taels dropped through twin seals into 舅舅's purse — 「五两银子，一年」 (only if he wants a beat here).
- 扔石听声 (00-cave): going to the throw module (射鹿's), not this one.
- Second tier, if he finds them not fun: 烙饼 (the flatbread flipped onto a springy bamboo into the pan), 拽
  (爹's rope: cut his pack free so he swings to the ledge — **built 10-19**, `fallrope`, § 拽 below), 禹步 (a 灵气泡 carried square to square past 荆棘).

Also **replace with 割绳子 or another proven mechanic if it isn't fun** — Hanli plays and decides:
烙饼, 拽, 小周天, 禹步 (the second tier) and 吹鹅毛.

## 拽 · 拽爹上崖 — 割绳子 with a timed cut (built 10-19, `fallrope`)

Hanli 10-19 「拽爹的也不好玩」, and harder than 喂饼. 00-fall's `fall-storm` (id, title, line, grades kept)
plays one hand-made level on the kit: 爹 hangs over the drop on two ropes — 0 from a pine root out over the
drop, 1 from the root above the slope — his pack (**坠**, new in rope.js: a weight on a strap under the thing,
the strap cut like a vine) dragging under him. The ledge is on the cliff side, out past the end of his swing.
- **The read:** with the pack on, his swing in snags on the rock spur below (no order wins); rope 1 first
  swings him out over the drop. So: the strap, rope 0, and rope 1 **cut as he comes to the end of his swing
  toward the ledge** — a 0.40 s window ~1.1 s after the cut, early drops him in the drop, late swings him back.
- **The storm's gust** (the puff): tapped as he swings in, it carries him higher — the cut window widens to
  0.6–1.1 s and the third 灵光 lies only up there. Stars 3 → clean, 1–2 → steady, 0 → rough.
- A swing level (`air` 0.008 on the hung thing, never quickened): the swing is the clock; it keeps going a few
  times, so one lay gives two or three chances. A snag can be saved: strap, then the gust.
- **Hands** (bots/fallrope.js, the same `decide` in the node sims and in play-human's swing hand on the live
  page): casual 20/20 won in 90 s, median 31 s, most after 1–4 misses, ★3 on about half; sloppy 15/20,
  median 49 s; idle never. The first-ever 割绳子 the player meets (拽 comes before 喂饼) — the teach ring and
  line point at the strap.
- Art: 爹, the pack, the ledge, the spur and the storm cliff painted by local FLUX (tools/paint-rope-flux.py).

## 古一 · 古二 — the prologue's beats

| 回 · scene | game | the book | how it plays now | what's wrong | proposal | length | skip | 得牌? | cut 10-16 |
|---|---|---|---|---|---|---|---|---|---|
| 一 · 00-kitchen | 烙饼 `griddle` | 「一张厚，一张薄」 | call 「翻！」 when a side goes golden; thin then thick | a real timing read, but the brown is hard to see on the paper | second tier; kit: stronger browning, a pop on each call | 21 s | 75 s | no | **cut 10-16 (before 入门)** — module kept |
| 一 · 00-masan | 忍字 `taunt` | 「学声狗叫，给你舔一口」 | the taunt once, then said back piece by piece; wrong pieces and time close the fist | the right piece is easy to spot; the fist barely shows | **cut** (the passage carries it) | 5 s | 75 s | no | **cut 10-16 (before 入门)** — **back 10-20 as 割绳子 `tauntrope`** (§ 读太长) |
| 一 · 00-shiao | 接雨 `rain` ★ | 「一场雨接满十七个盆」 | tap a dripping spot to set a basin, tap a full one to bank it; 17 to fill | a full basin takes two taps (lift, set again); a leak gives no warning; the water in a basin barely shows; the cap is 110 s | **keep**; one tap swaps a full basin for an empty; a leak shows as a stain 1.5 s ahead; overflow splashes; 4 drips a basin → ~45 s | 38 s | 75 s | no | kept (the six) |
| 一 · 00-shiao, 00-xiuxian, 00-notice | 石坳村 `village*` | the village | a map with a few optional things; 「回家」 whenever | a stroll, not a game, and need not be | keep as the map (not counted as a beat) | free | own 「回家」 | no | — (the map) |
| 一 · 00-kitchen | 烙饼 `griddle` | 「一张厚，一张薄」 | call 「翻！」 when a side goes golden; thin then thick | a real timing read, but the brown is hard to see on the paper | second tier; kit: stronger browning, a pop on each call | 21 s | 75 s | no | ~~kept (second tier)~~ → **照着走 · Simon (10-27)**, § 照着走 — the home-made board deleted |
| 一 · 00-masan | 忍字 `taunt` | 「学声狗叫，给你舔一口」 | the taunt once, then said back piece by piece; wrong pieces and time close the fist | the right piece is easy to spot; the fist barely shows | **cut** (the passage carries it) | 5 s | 75 s | no | kept — **replace with 割绳子** (cut, 村口 → 灶间 reads 1,866 字 > 1,500) |
| 一 · 00-shiao | 接雨 `rain` ★ | 「一场雨接满十七个盆」 | **打地鼠 (10-16, Hanli: 「一个或2个地方漏雨, 只能相应的盆」)**: a leak pops up — its stain 0.9 s before the first of 4 drops — then stops, and another pops up elsewhere. **Harder 10-19 (「同时放两个盆, 或者快一点」)**: the first two leaks come alone (the teaching), then two open together (≤0.25 s apart) — two basins to set — and from a quarter of the night a pair or three; quicker (drops 0.5→0.4 s, leaks 2.4→1.2 s). A basin goes only where it leaks now (a dry tap is a wasted trip, the hand busy 0.5 s); when the leak stops the basin goes to the 水缸 and is back by itself — no running out, no covering spots ahead. 17 leaks caught to win (~29 s at a person's pace). **Fail**: 19 puddles (`FLOOD`, the head shows `地上 n / 19`, red in the last five) before the fifth watch lose the night — 娘: 「屋里成河了！」, the same night again after a 1.5 s calm; 3 floods → the skip | (old board: six basins down at the start won it; basins ran out at 16/17; it never failed) | N re-picked 10-19, 60 seeds, one night's puddles (a hand taps its pace after the stain, ~0.35 s after its last tap): bot 0 · 0.6 s median 2, max 5 (never floods) · 1 s median 18, 16/60 reach 19 · 1.3 s median 27, 60/60 · away 3 s in 8 median 25, 57/60 · away 5 s in 10 60/60 · idle floods at ~11 s (was FLOOD 40: one at a time to a quarter of the night, 0.6 s max 3, nobody but the idle lost) | ~29 s | 75 s or 3 floods | no | kept (the six) |
| 一 · 00-shiao, 00-xiuxian, 00-notice | ~~石坳村 `village*`~~ | the village | (was: a map with a few optional errands — shoo hens, name prints, pick 艾草, guess prices, guess the tale) | homemade quizzes (Hanli 10-16: 「轰鸡这几个小游戏, 不太好玩」, 「这几个要不要删掉? 有用吗?」) | — | — | — | no | **cut 10-16** — the passages carry 阿禾's cabbage, 吴婆婆, 爹's knee; code, bots, tasks gone; the map painting stays at art/backdrop/village.webp |
| 一 · 00-heisong | 追踪 `track` | 「一百步刻一道」 | pick the deer's sign of five; walk; 刻 at 100 steps | the count is on screen — wait for 100, tap | **cut** (or: the count fades at 50, keep it in your head) | 22 s | 75 s | ? (his tracking) | **cut** |
| 一 · 00-storm | 听 `listen` | 「鸟忽然全停了」 | say 「不对」 when the birds stop, then pick the sign | the cue is only text; the how-line gives the sign | **cut** (拽 follows straight after) | 11 s | 75 s | no | **cut** |
| 一 · 00-fall | 拽 `storm` → **`fallrope`** | 拽爹上崖 | (was: three pulls in the lulls between gusts) **割绳子 since 10-19** (Hanli: 「拽爹的也不好玩」): 爹 over the drop on two ropes, his pack (坠) on a strap under him; the strap first, the outer rope, the last rope cut at the end of his swing toward the ledge, or the storm's gust swung in first (§ 拽 below) | (was: one timing tap, no read) | built | casual ~30 s | 75 s | no | **replaced 10-19** — `storm` kept in the 游戏厅 |
| 一 · 00-yinyue | 认路 `way` | 「崖壁上一段划了一道」 | a small grid seen a step around him; follow his marks | the marks lead straight | **cut** | 7 s | 75 s | no | **cut 10-16 (before 入门)** — **back 10-20 as 割绳子 `wayrope`** (§ 读太长) |
| 一 · 00-cave | 扔石听声 `stone` | 「先往里扔一块石头」 | a stone into each of three hollows; go into the one that knocks | the how-line names the right sound; one decision | **cut** | 4 s | 2 wrong | no | **cut** (its passage whole again: 1,148 → 1,241 字 before 喂饼) |
| 一 · 00-cave / 00-fox | 喂饼 `bread` ★ | 那张厚饼，分它一半 | seven pieces: to the fox or to himself | two buttons, nothing moves | **built 10-16** → 割绳子 physics puzzle: the 饼 on vines in the cave, cut them (tap or swipe) so it swings to the fox's mouth; four levels (一根藤 · 两根藤 · 石板 · 洞口风), a 饼角 a star (3), the order of cuts is the answer, never the timing; instant retry | 5 s | 75 s | no (银月 is already a card) | kept (the six) |
| 二 · 00-deer | 射鹿 `deer` ★ | 「风。往左偏半寸。」 | set the aim (‹ = left), hold to draw, let go in a lull | the skill is pressing ‹ once; a static target | **keep** → 愤怒小鸟 drag-and-arc (`deerarc`, the beat since 10-16; **10-19 physical**: real bodies, breakables, the juice — § below; the story plays 静 · 风 only, step 下一处) → **狩猎瞄准 `deerhunt`** (built 10-19, 游戏厅; the beat once Hanli has played it) | 5 s | 3 misses | yes — 先看风，后看鹿 (爹's lesson to him) | kept (the six) |
| 二 · 00-cliff | 攀 `climb` | 「右手抓一根荆条」 | each reach, pick the branch in leaf; rest on the stone | a two-way pick, always readable | **cut** | 7 s | 2 slips | no | **cut** |
| 二 · 00-sleep | 忍 `xisui` | 「疼，别喊」 | hold to grit while three sticks burn | holding a button for half a minute | **cut** (the 洗髓 passage is stronger read) | 27 s | 75 s | no | **cut 10-16 (before 入门)** — module kept |
| 二 · 00-rent | 算账 `scale` | 皮抵欠，肉二十斤抵租 | hand the hide; tag cuts (weights shown) to 20 斤; 称 | the weights are printed — a sum, not a weigh | **cut** (or: rough weights, a live beam, 马三 waits three weighs) | 5 s | 75 s | no | **cut 10-16 (before 入门)** — **back 10-20 as 割绳子 `rentrope`** (§ 读太长) |
| 二 · 00-halfyear | 吹鹅毛 `feather` ★ | 「吐气，毛不许动」 | press and draw slow circles, 20 s a breath, three breaths | circling a mouse is a chore; the feather barely moves; the pad sits far from the feather | **keep**, new loop: hold to breathe out, let go to ease — keep the breath inside a band; too strong the feather shakes and flies, too weak the chest bursts; the band narrows as the count climbs (needs his go) | 23 s | 75 s | yes — 吐纳 · 先吐 (the scroll's, his) | **cut 10-16 (before 入门)** — module kept |
| 二 · 00-halfyear | 练功 `carry` | 挑水上坡不喘 | step when the swinging buckets pass the middle | fine, but the same beat as 吹鹅毛's scene | **cut** (one beat a scene) | 15 s | 75 s | ? (one breath card with 吹鹅毛) | **cut 10-16 (before 入门)** — module kept |
| 二 · 00-uncle | 算盘 `abacus` | 「一笔一笔地算账」 | three sums on the beads | arithmetic, not play | **cut** | 6 s | 4 wrong | no | **cut** |
| 三 · 00-luoshu | 二试 `luoshu` | 洛书九宫 | fill the magic square | a puzzle; the test the book sets | keep (a test, not a beat) — **the one 九宫格 in the story** (Hanli 10-19: 「9宫格出现一次就可以了」) | ~60 s | 75 s | no | — (a test) |

## Pruned 10-20 — the 饭桶's old play and the trial games

Hanli 10-20: 「喂饭桶那个没啥玩的好像」, then 「试做或者不要的, 可以删了吧?」. **Deleted** (module, bots, tests, CSS,
art only they used, games.json row): 割藤 `fantongcut`, 烙饼 `laobing` (+ its 9 pictures and paint tool), 喂饭桶 · 开炉夜
`fantongqianye`, 喂饭桶 · 那粒息珠 `xizhurope` (ropebeats' 喂息珠), 扔了干净's old board `fantonghuochai` (its 大场面 stays),
the 饭桶 stops `games/fantong.js` and the feed puzzle (`fantong-puzzle.js`, fantong.json `puzzle`). **Told**: wm-luobo
(the 秘境's spoils, the radish, the pill) and wm-zhaojing's 开炉 (the fourth press, the five feeds) read in the book's
words; 藏息 is wm-zhaojing's one board. **Kept**: the free 饭桶 in the pouch (feeds straight in), what it eats and spits
(fantong.json), its art, the comic item set, the rope kit. **秘境**: 拾遗 plays 撒豆成兵, the run's board a short 守炉
(shoulu `realm: mijing`, three levels of three waves, 犰狳 then 合窳), the 奇遇's 割藤 is 撒豆成兵 — each dealt the next
level after the last he won (rules/climb.mjs). Reading cap: wm-chu{景=ershisan} → wm-qianye 1,337 · 1,494 → **2,831**
(over; a set piece for the radish and the pill would break it); wm-zhaojing (藏息) → wm-laba{景=diche} 103 · 466 → 1,130.
The 游戏厅's groups lost 「试作」: 投掷 · 气走经脉 · AI.
**Back 10-21** (Hanli: 「agree」 — the reading cap): the 饭桶's first feed, the 牛骨头 at wm-diyilu, as a 割绳子 level of the rope kit
(`niugurope`, ropebeats.js; the pot's eating, steam and 「嗝」 seal restored there as `potTarget`) — a puff to finish, not order alone (§ 读太长).

## 读太长 — the reading cap, stretch by stretch (10-20)

Hanli 10-20: 「剧情连续阅读太长的地方, 你处理一下, 看是否可以加个小游戏等」 — under the standing rule (10-19), each fill a level of
a proven kit that fits the book's action there, else a 大场面; never across a key emotional moment. Measured by
`scripts/rhythm.mjs` (the lint's warnings; cap 1,500 字 of the box's own passages between two beats). **The tool now
counts a set piece laid under a paragraph** (`{景=id}`) as a beat, as it already counted an exit's `setpiece`: 银月's two
(00-yinyue), 沉鼎山 (00-gate), 底册 (wm-laba), 扔了干净 (09-snow) and the new 二十三下. "Before" below is origin/main
`e46b81c2` by the tool as it was; the 10-19 sweep's three (6,414 · 2,773 · 1,635) were the same stretches, counted to the
pieces. 21 stretches of 卷一 ran over (by either count); 20 after — 1,635 gone, 6,367 down to one stretch of 2,556.

| stretch (before) | before | after | what went in, and why it fits |
|---|---|---|---|
| wm-xirang/swallow → wm-qianye (古五 → 讲堂) | 6,367 | 2,556 · 1,150 · 1,337 · 1,494 | **气走经脉 · 息壤** (`xirang-wumen`, wm-kaikai): 银月's 「你推着它们走一圈。」「他便推…木、火、土、金、水，转了一圈」 is the kit's own move — five 关 in the 相生 order (木 heaves up · 火 beats · 土 the heaviest 浪头 · 金 the narrowest · 水 turns), between 罚球 and 掐诀 on the ladder (n 6). Live at 390 (play-human, casual): 3/3 won, 4–9 岔气, 50–79 s — 罚球 2/2 with 7, 77–95 s; a first, narrower cut lost 0/2 (15–23 岔气) and was eased. The 息壤 paragraphs moved whole from the swallow passage to open wm-kaikai. **大场面 · 二十三下** (`{景=ershisan}`, wm-chu): the 23 blows at the stone door, counted, the last a tap — the book's own big moment, no kit's verb (FLUX: the ledge, the fist). 息壤's 五门俱开 card moved from wm-xirang's way on to wm-kaikai's (after 「息壤，都长进了他身子里」), so it never stands before the earth is scattered. **割绳子 · 喂息珠** (`luobo-xizhu`, new scene wm-luobo, the woodshed): 「喂进饭桶，兴许开出一颗筑基丹来」 — feeding the 饭桶 is already the kit's daily frame; 灵气泡 and the woodpile's 荆棘 (seed xizhu-3, harder than 喂饼 · 洞口风); the burp, the radish and the pill read after it. The first 2,556 (the dark-river fight's telling, the kill) waits on **a 砸寨 level for the port agent** (below). |
| wm-jiaxin → end of 古六 | 1,635 | 486 · 1,149 | **气走经脉 · 后山** (`baishi-houshan`, wm-baishi): 「山路越走越窄，窄得只容得下一只脚，小满跟在后头，气也不粗」 — 瞿老 testing his breath on the way up; switchbacks narrowing to 34, the 金线 the whole climb, a turning cliff wind (n 9, after 藏息). Live at 390: 3/3 won, 1–5 岔气, 42–83 s — 藏息 2/2 with 1–7; a narrower first cut (to 31) lost 0/2. Its 修为 is 念开篇's (cut 10-19). 家信, 收徒 and 「我娘教的」 stay read. |
| j07-dark → 09-snow (黑地 → 扔了干净) | 3,533 | 2,928 | not filled. 今三 (沈芒's world: the breath kit only). Its action is the 闭关三日 squats (the lesson is that he should not have done them), the hospital and 阿禾's silence — a game there breaks it; the one kit action, 「十投二」 free throws, is its last 60 字. The count is lower only because 扔了干净's piece now counts. |
| 00-shiao → 00-heisong/carve | 4,767 | 4,767 | before 入门: five boards (Hanli 10-16, 「减少数量, 推动剧情」); the built 忍字 · 算账 · 认路 割绳子 levels wait off-scene. His call (taste note 1) — **he said yes 10-20: below.** |
| 00-cave → 00-deer | 3,166 | 1,721 | before 入门; 银月's two pieces now count (00-yinyue). |
| 00-deer → j01-retest | 12,867 | 12,867 → 1,206 · 3,385 · 5,255 · 3,106 | before 入门 (古二 and 今一's first two scenes) — 10-20: 算账, then 挑水上坡 and 边跑边念 (§ round two below). |
| j01-retest → 00-luoshu | 3,382 | 2,571 | before 入门; 沉鼎山's piece now counts. |
| 00-longzhi/subdue → end | 3,018 | 3,018 | 入门 itself (the hall, 外门, the door of the 秘境) — before 入门. |
| start → wm-zhoutian (古四) | 2,035 | 2,035 | not filled (阿禾's debt, the first lesson) — no kit's verb. |
| wm-zhoutian → j04-line | 12,328 | 2,968 · 9,360 | **守炉 · 药园巡夜** (`yaoyuan-xunye`, wm-yaoyuan; 10-20, 守炉's first story level — Hanli: a new level a 回 from 古四 on, at its climax): the second night's passage cut at 「天地再大，他只认得脸上的风。」, the board the dark he waits through, then 丑时 and the 狰 (`story_after`), then the 萝卜. The 药园's spiral road from the west cliff's foot; **野猪 only** (the 狰 is the book's to tame, never fought), 剑阵 · 火符, four waves, hpMul 2.6, ~3 min. Tuned live: at 3.2 (the human bot's 20/20, 14/20 ★3) a plain first-timer's hand — a fixed plan, a look every 1.6 s, 银月 never ordered — lost the board at 390 and kept 5 fire at 1440 (the sim agreed: 11/20); at 2.6 that hand wins 20/20, mostly ★2–3, the human bot keeps every fire, `none` loses (tests/game-shoulu.test.mjs `firstTimer`). Its lead card: the book's two lines the box's cut leaves out (the pawprints from the west cliff; tonight it can only come west, into his arms). Both sides still over: the 2,968 is 小周天's telling and 青石 before it; the 9,360 is the rest of 古四 (the 狰, the 柴房's 二十三下, the 饭桶, 第一路) and 今二's gym (2,702 + 1,050). **10-21 (Hanli: 「agree」): 割绳子 · 喂饭桶 · 一根牛骨头** (`diyilu-niugu`, wm-diyilu, game `niugurope`) — the 饭桶's first feed, 「喂它，它吐东西」 … 「一根伙房熬汤剩下的牛骨头，一样一样往里扔」: the passage cut after 「…把饭桶抠了出来。」 (the box's cut and the book's alike — the landing rule), the board in the woodshed (three strings from the beam, the 柴墩, the door's draught; the two side strings first in either order, the last over the block lays it there, the puff blows it in; the other four orders hit the floor and no order of cuts alone feeds it — a scratch casual hand wins in 33 s median, 61 s at 80%), 「头一样，扔了根柴火棍」 on read after it. 9,360 → **2,552 · 6,808**: the far side is 第一路's telling, 留给爹 (2,318) and 今二's gym — still over. |
| j04-line → wm-wangzuo/open | 4,668 | 4,668 | not filled (今二's dog, the 秘境's door, the 蛫 wall). |
| wm-lun2/dodge → wm-juesai/face | 1,651 | 1,651 | between two duels (秦雁 · 马小宝); 151 over, the final's lead-in. Left. |
| wm-juesai/face → wm-jiaxin | 3,414 | 3,414 | the 10-19 sweep's call: the story's point (猪蜻蜓 cut). |
| start → j07-dark (今三) | 2,348 | 2,348 | 今线; 黑地十一步 is the beat at its end. |
| 09-furnace → 09-lingcao/fight | 2,175 | 2,175 | the 10-19 sweep's call (定风 → 灵草谷). |
| 09-lingcao/fight → 09-yishui | 1,893 | 1,893 | not filled (钱掌柜's shop, 秦雁's spar, 随风 — 随叶 already plays it). |
| 09-futian/spar → 09-cliff/take | 4,676 | 4,676 | 古八 (瞿老's 筑基 lesson) into the 筑基 piece. |
| 01-ji: start → j09-final | 2,888 | 2,888 | 今四; 最后一罚 at its end. |
| j09-final → 01-altar/send | 4,689 | 4,689 | 今四's 冬至, 第九回's arrival. |
| 01-rise/stand → 01-deep/seal | 2,164 | 2,164 | not filled. |
| 01-deep/seal → end | 3,129 | 1,383 · 1,746 | 卷一's last pages (the cauldron). **10-21 (古九's per-回 pass):** 斗法 · 老井 — the take passage split at 「脚底下的水，不响了。」 into 01-laojing, the 试 on its way on `dodge` (foe-laojing). |

**砸寨 levels to make (the port agent's; Hanli 10-20: 「其他投掷类都用砸寨的不同关卡代替」):** wm-xirang/swallow, the dry
暗河 — 「小满搭上一支，左手在地上摸了一块石子，往左边黑里一丢。『嗒』。铜塞子『啵』地一响，葫芦嘴里亮起一团红光…他一箭奔那团红光去
了」: a stone thrown into the dark to make the gourd open, then the arrow at its light, 邹青松 behind the rocks, four in the
dark; it would cut the 2,556 at ~650.
**Done (the port, 10-20):** 砸寨 `anhe-dark`, placed: wm-xirang's swallow passage is split at 「黑里射不着人」 into a new
scene `wm-anhe` (its board, then the rest of the passage word for word; the fight's spoils and `was_rise` stay on swallow).
The cut falls where the book throws, so the stretch reads 386 · board · 2,170 — still over the cap after the board.

### Before 入门: 忍字 · 认路 · 算账 back (10-20)

Hanli 10-20 「可以, 放宽, 把那三关加进去」 (taste note 1 above): the 10-16 five-board rule relaxed for the three
割绳子 levels built 10-16 — each at its book moment, played at the end of the passage that leads into it, every
way on waiting for it (the choice stays his), the grade (★3 · less) only a mark no line reads yet; nothing paid
before 入门 (lockedOf), no card moved. 忍字 · **00-masan**, on 马小宝's 「学声狗叫，给你舔一口」 (where he endures;
the 桂花糕 off the 弹竹 to the yard dog) · 认路 · **00-yinyue**, on 「先带本王出去」 (the fox in a 灵气泡 to the moss
at the valley mouth) · 算账 · **00-rent**, its passage split again after 马三's 「母鹿长角？……称肉！」 (the book's
words, as before 10-16: 「秤称完了…」 is `story_after`). Two `done_line`s fitted to the levels (忍字 「那声狗叫，你没学。」,
was the old board's 「…还在马小宝手里」, which the dog contradicted; 认路 「出谷的路，认出来了。」, was the grid's 「崖壁上的道道…」),
认路's refuse 「她还坐在草地上，等你带她出谷。」. The old boards stay cut: 吹鹅毛, 半年挑担, 洗髓忍疼 (and 烙饼).
Measured by rhythm.mjs (cap 1,500), origin/main `4104f3ba` → after; 卷一's stretches over the cap 20 → 19.

| stretch (before) | before | after | the level |
|---|---|---|---|
| 00-shiao → 00-heisong/carve | 4,767 | 1,081 · 3,686 | 忍字 at 00-masan; the rest (the taunt said back, the egg, the kitchen, 前山, 断碑, 黑松岭) still over |
| 00-yinyue{景=tengyun} → 00-deer | 1,721 | 264 · 1,457 | 认路 at 00-yinyue |
| 00-deer → j01-retest | 12,867 | 1,206 · 11,661 | 算账 at 00-rent; the rest (马三 takes the bow, 鼎湖, 洗髓, 半年 2,190, 舅舅, 开山门, 今一's track 2,127 and lab 2,622) is still the longest read before 入门 |

**The 割绳子 ladder in story order, re-laid 10-20 after the live hand.** The first pass put the 10-16 levels back as they
were, and play-human's casual hand at 390 found it upside down: 忍字 (now the first 割绳子 a player meets) lost 0/2 in 90 s,
because its 10-19 level fed only on a cut within 0.4 s of the puff, a reflex. 算账 (the last) was won 2/2 in 5–12 s.
`52e04c40` re-laid both. **忍字**: cut it, the 桂花糕 rests on a slab, puff it off, it bounces off the 弹竹 into the dog.
A plain cut still misses (Hanli 10-19: 「道具的风用不上」), and the puff works any time after it rests (★3, one arc); the
teach line names the puff. **算账**: the crow 4,388 → 2,400 ms. The safe way is the crow's vine first, the meat
rests on the slab, then the puff (★2); ★3 only by racing the crow, cutting the other vine first and the crow's vine
1.2–2.3 s later. Live, casual hand, 390, 3 seeds (the installed build, scratch saves):

| in story order | level | won | time | ★ |
|---|---|---|---|---|
| 1 · 00-masan | 忍字 (1 string, slab, puff, 弹竹) | 3/3 | 9 · 10 · 29 s | 3 · 3 · 3 |
| 2 · 00-fall | 拽 (timed last cut; 10-19 sims) | casual 20/20 | median 31 s | about half ★3 |
| 3 · 00-cave | 喂饼 (four levels) | — | — | — |
| 4 · 00-yinyue | 认路 (2 vines, 灵气泡, puff) | 3/3 | 25 · 36 · 44 s | 3 · 2 · 2 |
| 5 · 00-rent | 算账 (2 vines, crow 2.4 s, slab, puff) | 3/3 | 5 · 7 · 12 s | 2 · 2 · 2 |

忍字 → 认路 rises. **算账 does not, for the win:** one low swipe cuts both vines at once, the meat lands on the slab and
one puff finishes it, and no slab width tried stopped that. Its ★3, the race with the crow, is the hardest move before
入门, but the hand never earned it. Making the win itself harder needs a new layout (his call, taste note).

### Before 入门, round two (10-20): the 11,661 broken · 算账 re-laid · 忍字 to 马小宝

Under the standing rule (10-19) and Hanli's 「放宽」: after 算账 the longest read before 入门 was 00-rent → j01-retest,
**11,661 字** (马三 takes the bow, 鼎湖, 洗髓, 半年 2,190, 舅舅, 开山门, 今一's track 2,127 and lab 2,622). Two 气走经脉 levels,
each where the book breathes, neither across a key moment:

- **挑水上坡** (`halfyear-carry`, level `tiaoshui`, n 3), **00-halfyear**: the passage split after the winter's practice — the
  feather night, the belly breath, 「深」 circled, and the book's carrying, restored to the cut (「到了冬月，他挑水从四担挑到了六担，
  上坡不喘，只好装喘，「蓄」字外头又多了一个圈；…自己穿一件单褂」 — it also sets up the 单褂 the mirror scene reads). The game is that
  climb under the yoke. 冬月廿二's man in white and 正月初五's mirror read whole after it (`story_after`): the mirror is the
  emotional moment of 古二, and the board never touches it. On the cut 练功's task id (title 「练功 · 挑水上坡不喘」, marks even ·
  panting kept); a new level, not the old board (deleted 10-19). 吹鹅毛 stays cut.
- **边跑边念** (`jin-paobu`, level `paobu`, n 4), **j01-track**: the dawn run on the outside lane — 「边跑边能说整句话——这是规矩」,
  the channels recited, 雷老师's 「念得出整句，就是速度对了。接着念。」. The 金线 is the talking pace; the 穴 the three channels
  he can say, then 「足……足……」 a narrow stretch. Pays nothing (今). Chosen over the lab (j01-anatomy): the 膈肌 table sits
  inside 刘桂芝's moment (the card, the bow), and the dorm's book-on-belly lies right against 先吐's own lesson; the run is a
  breath act of its own and leaves the most even split.

The ladder: 挑水 is now the first 气走经脉 a player meets, so n 3 (after the two cut 古二 levels, both 游戏厅-only), 边跑边念
n 4, 先吐 on moved up two. Sims (bots/qimai.js HANDS.live, 24 runs): 洗髓 23/24, 1.7 岔气, 38 s · **挑水 24/24, 1.9, 39 s** ·
**边跑边念 24/24, 2.7, 40 s** · 先吐 21/24, 2.8, 44 s. Live: play-human casual at 390 on scratch saves (installed build, headed): 挑水 3/3 in 41 · 52 · 44 s (1–3 岔气), 边跑边念 3/3 in 53 · 57 · 47 s (4 岔气 each) — 先吐 on the 10-19 run 2/2 in 46–51 s, so the live hand finds 边跑边念 about as hard as 先吐; the sims keep it just under.

| stretch (before) | before | after | what went in |
|---|---|---|---|
| 00-rent → j01-retest | 11,661 | 3,385 · 5,255 · 3,106 | 挑水上坡 at 00-halfyear, 边跑边念 at j01-track |
| 00-halfyear → j01-track | 5,255 | 2,695 · 2,568 | 水桶落井 at 00-notice (Hanli 10-20: 「可以, 把水桶那关也加上」) |

Still over: 3,385 (马三's bow, 鼎湖, 银月 into the 木牌, 洗髓 — 洗髓 is the night she leaves, and its old board was cut as
a held button), 5,255 (the man in white, the mirror, 舅舅's 「沉鼎」, the notice, 今一's first day — the mirror and the 木牌
lighting at 「沉鼎」 are the two moments of 古二; the one kit action between, 00-notice's 「心口底下那只卡了一夏天的水桶，忽然
『咯噔』一声，自己往下走了」, became the third 气走经脉 level, 水桶落井 (`notice-shuitong`): the passage ends on the book's 「再往下，便没了。」, the rest of 00-notice is its `story_after`, and the 5,255 is 2,695 · 2,568) and 3,106
(马小宝's dunk, the scales, the 十投一 — and the lab).

**算账 re-laid** (the live hand won it in 5–12 s with one low swipe: play-human's cut hand swipes each vine's lowest
segment, where both vines meet, and both went at once). Now the slab is a chute off to the side and the meat must be
swung onto it: the other vine first, the meat swings out on the crow's vine, the crow's vine cut before the crow gets
down (2.8 s) — anywhere from 0.6 s on puts it on the chute and into the pan. Both at once: straight to the floor. The
crow's vine first: it hangs over the floor on the other. Waiting: the crow takes it. ★3: the cut as the swing reaches its
far end (1.05–1.5 s), through the 灵光 there. No puff any more. Its stolen line is 「乌鸦叼走了。再来——它那根藤，要赶在它前头断。」
and the teach line names the order. Found by a scratch search on rope.js; a node imitation of play-human's cut hand: the old
level 9 s median (30/30), the new **37 s** (53/60 within 90 s). Live: casual at 390, 3 seeds: won 3/3 in 39 · 21 · 55 s, ★2 each (was 5 · 7 · 12 s).

**忍字 agrees with the book.** Both of 00-masan's ways on end with 马小宝 「当着他的面，把那块桂花糕一口塞进嘴里，腮帮子鼓得像
两个包子」; the game fed it to a yard dog. The level, mechanic and grades are unchanged; the target is now 马小宝's open mouth
(a new local-FLUX sprite, art/games/xiaobao.webp, in the dog's ink-and-wash), title 「忍字 · 那块桂花糕」, how 「划断绳，让
桂花糕落回马小宝自己嘴里——不学狗叫，也不伸手」, eat 「他一口塞进嘴里，腮帮子鼓得像两个包子。」, done 「桂花糕进了马小宝自己的嘴。
那声狗叫，你没学。」. The dog's picture went (nothing else drew it). Live: casual at 390: 6/6 in 12 · 9 · 21 · 33 · 11 · 9 s, ★3 each (two runs of 3); the end frame shows him, cheeks full.

| in story order (割绳子) | level | live won | time | ★ |
|---|---|---|---|---|
| 1 · 00-masan | 忍字 → 马小宝 (unchanged level) | 6/6 | 9–33 s | 3 each |
| 4 · 00-yinyue | 认路 | 3/3 (10-20) | 25 · 36 · 44 s | 3 · 2 · 2 |
| 5 · 00-rent | 算账, re-laid (chute, crow 2.8 s) | 3/3 | 21 · 39 · 55 s | 2 · 2 · 2 |

**For the 砸寨 port agent (throws, not built here):** 今一 has two throws in j01-track — 阿禾's 「你投一个给我看看」 (the ball
over the rim and the board, into 马小宝's 摇杯: 「球飞得很高，很有信心…砸翻了马小宝的摇杯」) and the 罚球 at the end
(「他投了十个，只进了一个」). If 今线 takes 砸寨 levels at all (so far it plays only the breath kit), the first is the one —
but it lies only ~500 字 before 边跑边念, so it adds play more than it breaks a read. His call.

## 调息 cut (10-20)

Hanli 10-20: 「调息感觉太多了」, then 「可以」 to the audit's plan: of the 15 气走经脉 story boards, 8 stay (水桶落井 · 小周天 · 息壤 ·
藏息 · 先吐 · 罚球 · 黑地十一步 · 最后一罚), 3 become games in the same slot, 4 are told.

- **Told** (board, task row, qimai row, level and emblem gone; a split passage merged back word for word): 挑水上坡
  `halfyear-carry` (00-halfyear; a save holding it offered lets it go, done stays — look skips a task whose row is gone),
  后山 `baishi-houshan` (wm-baishi), 随叶 `jiuge-sui` (09-jiuge — 禹步 is now its one board, after the whole lesson),
  顺风溜 `xie-wind` (09-xie; the boots still come with the way on). 古七's board 修为 is +10, not +20.
- **砸寨 · 讲堂试法** (`qianye-qiajue`, `jiangtang`): after 「第二天他教咒。」 the spells thrown at straw dummies, four for his
  四层 — 「扔一回，丹田便空一截」. New throws: 火弹 (burst), 冰锥 (tap: three), 金刃 (tap: dash; 金克木), each painted.
- **守墙关 · 药园巡夜 · 开春** (`furnace-ding`, levels/shouqiang.json `yaoyuan-spring`, `story: "09-furnace"`): 野猪 and 狰
  only; 兽潮 (tideRows) and the 游戏厅 ladder skip a `story` row, and it names no 下一关. Sims: human 37/40, sharp 22/24.
- **砸寨 · 投一个给我看看** (`jin-toulan`, `toulan`): j01-track cut on 阿禾's 「你投一个给我看看。」 — the ball over the board,
  the 摇杯, the dawn run (边跑边念, told) after the game. A save holding `jin-paobu` offered is given the ball instead.
- The qimai ladder renumbered 1…13 (feather · xisui · 水桶 · 先吐 · 罚球 · 小周天 · 息壤 · 藏息 · 黑地 · 最后一罚 · 试作 ×3).

| stretch | before | after |
|---|---|---|
| 00-rent → 00-notice (第二回) | 3,385 · 2,695 | **6,080** (the accepted cost) |
| 00-notice → j01-retest (今一) | 2,568 · 3,106 | 1,980 · 3,694 |
| wm-jiaxin → end (古六) | 486 · 1,149 | 1,635 |
| 09-snow → 09-furnace (古七) | 605 · 331 · 1,343 | 936 · 1,343 |
| 09-yishui → 09-futian (古七) | 1,122 · 497 | 1,619 |
| wm-luobo → wm-zhaojing, 09-furnace → 09-lingcao | — | unchanged (the game in the same slot) |

## The weak-board sweep (10-19, the standing rule)

Hanli 10-19 approved a standing rule (「我和 agent 照规矩直接处理, 可以, 按你说的做」): each remaining weak board (the 判断
and 剧情 types, and anything button-only like them) becomes (a) a level of a proven kit where one fits the book's action —
割绳子 · 气走经脉 · 射鹿 throw/smash · 打地鼠 (接雨) · 五子棋 · 你画我猜 —, else (b) the book's told passage (merged whole,
the board cut the 10-16 way), or (c) a short 大场面 where the moment is strongly visual (FLUX art, its own pace, forced
自动, never skipped by 跳过). No new homemade mechanics, no quizzes, no big-button taps. Every old row is marked
`replaced` (the new game's id, `setpiece` or `cut`) and folds into the 游戏厅's 旧版; every dropped task is `cut` (a save
holding it offered lets it go on load); ids, grants and the marks later lines read are kept.

| board | where | decision | why |
|---|---|---|---|
| 讲堂三日 `qiajue` | wm-qianye `qianye-qiajue` | **(a) 气走经脉 · 掐诀** (level `qiajue`, n 6) | 「一句话走一截路，八句话，正好从肩膀走到指头尖…落一个字，气就停在半道上」 is the kit's own model: the chant's eight lines are the arm's eight 穴 (checkpoints), the elbow 窄 with the spark's push, 午文 the last 关. The passage now tells day one (the hand, 「火弹，掐午文」) before it and day three (the 扣) after it |
| 相克 `xiangke` | wm-qianye `qianye-xiangke` | **(b) cut** | a quiz. The 五句 are the passage's (story_after); the way on (`eve`) writes the mark `xiangke` the 大比's three bouts read for their hint |
| 底册 `diche` | wm-laba `laba-diche` | **(c) 大场面 `diche`** | 「看完烧了」 — the page under the lamp, its three lines lit (卢方 · 秦雁 · 祁长松's four words), carried to the 灶口, curling black (setpieces/diche.js, ~4 s, `{景=diche}` on the book's own sentence, now in the passage). The way on (`go`) writes `diche` (望气 and the hints at the 卢方 and 秦雁 bouts) |
| 顺风溜 `wind` | 09-xie `xie-wind` | **(a) 气走经脉 · 顺风溜** (level `wind`, n 10) | the boots' 「鳃」 open and close on a thread of qi; the glide low (「脚离地不过一尺」), the north wind turning (`flip`): 迎着风 it slides, against it 「噗」; 墙根 the last 关. The 几何冲刺 runner it was earmarked for is not built; this is today's kit |
| 晨脉 `pulse` | j07-guan `jin-pulse` | **(b) cut** | counting a pulse lying still fits no kit; the way on (`out`) already tells the 六十九 |
| 认方 `recipe` | 09-furnace `furnace-recipe` | **(b) cut** | a memory puzzle; story_after merged back (word for word), 定风 the scene's one board; its 聚气丹 comes with the way on (`fire`) |
| 念开篇 `kaipian` | wm-heluo `heluo-kaipian` | **(b) cut** | a recall drill (was 「Hanli's call」 below; the rule now covers it); the rhyme is the way on's own passage, the scroll still granted |
| 下崖 `descend` | 秘境 凶崖 `mijing-descend` | **(b) cut** | two holds to pick; the climb is told as the 断崖下 room's line (05-第五回.md's paragraph whole); the 犰狳 on the stair still holds the way down |
| 拾遗 `gather` | 秘境 暗河 `mijing-gather`, rerun `mijing-rerun-gather` | **(a) 割藤** (`fantongcut`, as 奇遇 · 割藤) | four of nine glowing cracks, button-only → the 秘境's own 割绳子: the 灵芝 (story) or the room's find (rerun, rules/rerun.mjs runRow) hung on the vines; the rerun's cache on three 灵光 (was the `rich` grade); ids and pay kept |
| 守夜 `shouye` | 药园 (the 狰's catch) | **(b) cut** | a guess among four spots; wm-yaoyuan already catches the 狰 with its radish (`tame`); the 狰 still runs from a raised hand; a cut catch board is never offered (rules/tasks.mjs) |
| 喂饭桶 `fantongqianye` · `fantonghuochai` | wm-zhaojing · 09-snow | **left** | another agent's (扔了干净 → a 大场面, `huochai`) |
| 写信 `letter` | wm-jiaxin | — | replaced by 家信 · 画给娘看 (drawguess) 10-19 |

**Deleted 10-19** (Hanli: 「射鹿 · 等风 没用在游戏中的, 都删了吧」 — delete, not fold into 旧版): every board nothing in play
uses — row, module, bot, tests, its CSS and dead art: 射鹿 · 等风 `deerhunt`; the old boards the story replaced — 拽 `storm`,
射鹿 `deer` (row only), 烙饼 `griddle`, 练功 `carry`, 吹鹅毛 `feather`, 忍 `xisui`, 小周天 `zhoutian`, 藏息 `mirrortongpu`,
随叶 `leafsui`, 定风 `leafding`, 闻焦 `huohousmell`, 猪蜻蜓 `zhuqingting`, 写信 `letter`, 芦苇 `reed`, 一千米 `qianmi`, 罚球 `faqiu`,
黑地 `dark`, 最后一罚 `lastshot` (with their shared breath.js · leaf.js · huohou.js · mirror.js), 扔石听声 `caveecho` (and
art/games/stone/); this sweep's 讲堂三日 `qiajue`, 相克 `xiangke`, 底册 `diche`, 晨脉 `pulse`, 认方 `recipe`, 念开篇 `kaipian`,
顺风溜 `wind`, 下崖 `descend`, 拾遗 `gather`, 守夜 `shouye`; and the orphan modules 算账 `scale`, 忍字 `taunt`, 认路 `way`.
Every task id stays (`cut`), so an old save holding one offered lets it go. **Kept:** `deer.js` (deerarc.js imports it),
the 文 as `games/wen.js` (the 密室's 铜掌; qiajue.js deleted), ~~`yubu.js` (禹步)~~ (deleted 2026-10-27 with its board, § 照着走), `throwkit` (the throw kit's own 游戏厅
sandbox), the 气走经脉 试作 levels (the kit's climb), art/games/feather/ (rope-art.js draws with it). **Left for their
agents:** the 割绳子 trio `rentrope` · `tauntrope` · `wayrope` (their scenes lost the boards 10-16; the code is in
ropebeats.js, off limits to this sweep) and the two 喂饭桶 boards. The arcade's 旧版 fold is empty now; its code stays for a
row replaced later.

**Rhythm** (rhythm.mjs, cap 1,500 字): wm-xirang → 讲堂三日 6,187 → 6,414 (+227, day one told; over before);
讲堂三日 → 藏息 789; 开炉夜 → 喷嚏符 848 (the 底册 piece between); 黑地十一步 → 喂饭桶 (09-snow) 2,444 → 2,773 (晨脉 cut;
over before); 禹步 → 定风 1,343; **家信 → the end of 古六 1,635 — a new stretch over the cap** (念开篇 cut).

## 古四 → 古七

**Cut 10-19** (Hanli: 「时机, 调息不好玩的可以删掉或者改进」): 猪蜻蜓 (wm-laoyin) and 闻焦 (09-year), the 10-16 way —
the passage whole, the task marked `cut` (a save holding it offered lets it go), the row and module kept in the
游戏厅. 喷嚏符 stays. Their pay goes with them (猪蜻蜓 修为 +5, 闻焦 灵石 +3), so `balance.mjs --fit` raised 练气
五–九层 by 50 each to hold 古六/古七's days. Rhythm: 大比 决赛 → 家信 now reads 3,414 字 without play (was 1,571 +
1,843), and 定风 → 灵草谷 2,175 — over the 1,500 cap, as the story's point here.

| 回 · scene | game | the book | how it plays now | what's wrong | proposal | skip | 得牌? | cut 10-16 |
|---|---|---|---|---|---|---|---|---|
| 四 · wm-zhoutian | 小周天 `zhoutian` | 冲三关 | in · out · still; push only in the stillness; 玉枕 wants three | a real timing read | second tier | 75 s | yes — 小周天 | **→ 气走经脉 · 小周天 (10-19)** — module in the 游戏厅 |
| 五 · wm-kunzhen | 困阵 `wuziqi` (was `luoshu`) | 「正中那个是空的」 | **五子棋 since 10-19**: the eye's stone has fifteen lines under its face, the binding plays white (公道, ai 2); five in a row holds the eye down | — | done 10-19 (§ 五子棋 below) | 75 s | no | — |
| 六 · wm-qianye | 讲堂三日 `qiajue` | 掐、咒、扣 | tap the 文, the eight lines in order, hold the 扣 | three drills | **cut** | 6 wrong | yes — 掐诀 (褚先生 teaches him) | **→ 气走经脉 · 掐诀 (10-19, the sweep)** — module in the 游戏厅 |
| 六 · wm-qianye | 相克 `xiangke` | 五句 | answer an element with what overcomes it | a quiz | **cut** | 5 misses | ? | **cut 10-19 (the sweep)** — the 五句 told, the mark from the way on |
| 六 · wm-zhaojing | 藏息 `mirrortongpu` | 镜光扫过来 | hold 「吐」 long and slow as the light passes | a timing hold | **cut** | 3 flares | ? (藏息 his?) | **→ 气走经脉 · 藏息 (10-19)** — module in the 游戏厅 |
| 六 · wm-zhaojing | 喂饭桶 `fantongqianye` | 开炉夜 | press the lid open, feed things | a sequence | **cut** (the free 饭桶 feed stays) | 75 s | ? (饭桶 is a thing he uses) | kept until replaced |
| 六 · wm-laba | 底册 `diche` | 看完烧了 | read each line twice, burn it | reading | **cut** | 4 | no | **→ 大场面 `diche` (10-19, the sweep)** — the mark from the way on |
| 六 · wm-dabi | 喷嚏符 `sneeze` | 让一拳 | watch the shoulder, 让; a touch of 送气; 推 mid-sneeze | a read with three verbs — the most fight-like | **keep** | 5 | yes — 喷嚏符, a 符 | kept (the six) |
| 六 · wm-laoyin | 猪蜻蜓 `zhuqingting` | 等风掉头 | wait; 拍 as he steps behind | one timing tap | **cut** | 4 misses | ? | **cut 10-19** (Hanli: 「时机, 调息不好玩的可以删掉或者改进」) — no board before 摸出那个油纸包; task `cut`, row and module in the 游戏厅 |
| 六 · wm-jiaxin | 写信 `letter` | 擦了又写 | write line by line, erase what must not be said | a choice | **cut** | 75 s | no | kept until replaced |
| 六 · wm-heluo | 念开篇 `kaipian` | 戴九履一 | each line of the verse into the nine squares | a recall drill | **cut** | 6 wrong | no | **cut 10-19 (the sweep)** — the rhyme is the way on's passage |
| 七 · 09-snow | 喂饭桶 `fantonghuochai` | 扔了干净 | drop two scraps in | two taps | **cut** | 75 s | no | **→ 大场面 扔了干净 (10-19)** (Hanli: 「「扔了干净」这一幕改成大场面」) — `{景=huochai}` on the way on's chewing paragraph (setpieces/huochai.js); task `cut`, row `replaced: "setpiece"`, module in the 游戏厅 |
| 七 · 09-jiuge | 随叶 `leafsui` | 跟着它走 | hold 随左 / 随右 with the leaf | a tracking hold | **cut** | 75 s | ? | **→ 气走经脉 · 随叶 (10-19)** — module in the 游戏厅 |
| 七 · 09-jiuge | 禹步 `yubujiuge` | 九格 | left, right behind, step in — one to nine | a rhythm | second tier | 5 trips | yes — 禹步 | kept (second tier) — replace with 割绳子 or another proven mechanic if it isn't fun (his play) |
| 七 · 09-furnace | 认方 `recipe` | 三张方子 | match heaps, leads, pills | a memory puzzle | **cut** | 5 ash | no | **cut 10-19 (the sweep)** — passage whole, the 聚气丹 on the way on |
| 七 · 09-furnace | 定风 `leafding` | 看见它起来 | wait for the rising leaf; 挪半步 | one timing tap | **cut** | 75 s | ? | **→ 气走经脉 · 定风 (10-19)** — module in the 游戏厅 |
| 七 · 09-year | 闻焦 `huohousmell` | 半口气 | say it when the scent turns scorched | one timing tap | **cut** | 3 lost | ? (火候) | **cut 10-19** — 09-year's passage whole again (story_after merged), 伏天 needs 清明 only; task `cut`, row and module in the 游戏厅 |
| 七 · 09-yishui | 芦苇里那一等 `reed` | 「放剑」 | loose when the wing-root shows | one timing tap | **cut** | 4 wasted | no | kept until replaced |
| 七 · 09-xie | 顺风溜 `wind` | 背后有风 | read the wind, turn, 退一步 | a read and a tap | **keep** → 几何冲刺 one-tap runner, after launch | 3 puffs | yes — 顺风溜 | **→ 气走经脉 · 顺风溜 (10-19, the sweep)** — module in the 游戏厅 |

## 古八 (10-21)

The per-回 pass (design.md § Per-回 › 古八; tasks/h09.json): fewer, better — one board, one fight, both in 09-dabi.

| 回 · scene | game | the book | how it plays | 得牌? |
|---|---|---|---|---|
| 八 · 09-dabi | 守炉 · 丹房看炉 `danfang-kanlu` (level `danfang-kanlu`) | 一开炉十天半月，丹师一步离不得 — the 看炉 is his | 守炉's 古八 story level on the 后山 · 丹房 map: 野猪 up the road, the 后山's 鬿雀 diving at the furnace (game-only, like 兽潮); 剑阵 · 火符 · 雷符 (雷 from wave 3); five waves, hpMul 1.4 — a first-timer's plain hand wins losing a little fire, all fire loses to the birds; gives the 十年黄精 (the 九节聚气方's 君) on a win or a skip | no |
| 八 · 09-dabi/dabi | 腊八 决赛 (card fight `dabi-final`, `foe-jiuceng`) | 金刃一口气一口气发的，发一道，喘一口……等到第十一道 | the 内门 九层圆满, alone on the stage, a 金 burst deck; 火柴 dealt into his hand (「小满的火柴进去了」, so no curve-dealt ten is a wall); ~49% bare over ten save seeds (15–67%), more with pills (fight-band) | — |

Told, not played: 《金丹》 (a recitation — a quiz), the 挑料 (a pick), 定风's candle and 进退's pine bough (no kit's verb),
the 回家 night (09-qulao, the 回's heart) and the 筑基 (09-cliff: its 突破 card and 大场面). The 九节聚气 night is
the player's own 饭桶 feed (fantong.json recipes `jiujie`: the 十年黄精 alone → three 三转聚气丹), never a board.
Rhythm: 09-futian/spar → 09-cliff/take 4,676 → 1,625 · 3,051 (the second is the 大比's telling, 入秋, 瞿老 and the night home
— left: the 回's heart).

## 五子棋 in the 九宫格's place (10-19)

Hanli 10-19: 「五子棋是好游戏, 可以放进去. 可以替代9宫格游戏」, then 「9宫格出现一次就可以了」. The 洛书 square is
played **once**, at 洛书门 (`gate-luoshu`, 00-luoshu, 第四回 — the first 九宫格 in story order, the book's own
二试); every other 九宫格 slot deals 五子棋 (games/wuziqi.js, mechanic 棋牌):

| where | task (id kept) | the frame (the board's line; the book's passage untouched) | rival |
|---|---|---|---|
| 困阵 · wm-kunzhen (第五回) | `mijing-zhenyan` | 石面底下刻着纵横十五道——前人布这困阵，布的是一盘棋，阵自己执白。银月：「连成五颗，阵眼才压得死。」 | 公道 (ai 2), named 「阵」 on a loss |
| 执事堂 · 周衡's 差事 | `guan-zhishi-ledger` → board `wuziqi` | 「对了一上午的账，眼都花了。」…「陪我下一盘，换换眼睛。五个连成一线就算——让你执黑。」 (was 对账 · 九格) | by the realm |
| the place game (8 hosts: 执事堂 · 云龙山 · 碣石 · 濮水 · 崂山 · 陇山 · 巫峡 · 震泽) | `wuziqi` (daily) | — (the notice's) | by the realm |
| 秘境 奇遇 | `qiyu-wuziqi` (weight 1, 洛书's) | 岔口: two stone pots, 「与石对弈，胜者自取。」 · 凶崖: a board cut in a ledge, the bones of one before with a white stone in hand · 暗河: a pebble board, 「赢一局，取一物。」 | by the realm |
| 今日传闻 | tale.json `wuziqi` (its three frames) | the example's 云龙山 step: the old Taoist opens only after a game | by the realm (+1 the last step) |

**The rival rises** (games/wuziqi.js `ai`; a story task names it in `deal.ai`, else Look's realm level 1–3 + 1):
1 新手 (blocks only fives — the 游戏厅's easy, no story slot) · **2 公道** (the 困阵, and every place game at
realm level 1 — the first two realms: plays its own lines at 0.4 of their worth, makes a four only 30% of the times it could, misses
your open three 70% of the time, a second thought on 40% of its quiet moves; never blind to a five, nor to your four) ·
**3 稳当** (reads every pattern both ways, no slips: realm level 2) · **4 老辣** (3 plus one reply looked ahead over its
eight best: realm level 3, and a tale's last step from level 2). Node sims, 100 games each, a greedy hand (bots/wuziqi.js; no
lookahead, no 跳三 — a person's 跳三 the AI does not read, so a real hand does better):

| rival | newbie hand | casual hand | careful hand |
|---|---|---|---|
| 1 新手 | 91/100 (6 moves) | 97 | 98 |
| 2 公道 | 22 | 33 (+23 drawn) | 45 (+43 drawn) |
| 3 稳当 | 8 | 18 | 35 |
| 4 老辣 | 8 | 16 | 30 |

(A "draw" is the greedy sim filling the board; a person ends a game long before.) A loss is never a dead end:
「再来一局」 deals a fresh board against the same rival at once; the stuck skip (75 s unwon) as every board.

**Grade:** stars by his own stones on the win — ≤ 12 ★★★, ≤ 20 ★★, more ★ (`starsFor`); the 困阵 task has
`stars: 3`, so the small-game 灵石 ranks best · good · plain by them (it was always plain as 洛书). No marks
(洛书 had none; no later line reads one). **The board:** every point is a button — a stone, or the board after the
end, is refused and rings the seal-red refusal (no dead tap); the last stone wears a seal-red dot; his stone drops
in, the rival's answers 0.26 s later; the five that ended it ring in 灵 light (seal red on a loss); a faint black
stone under the mouse (hover only); no undo; the move count in the foot. Animations play only for a move just made
(the stage repaints by replacing its nodes). **Old saves:** a save holding 困阵 offered deals the 五子棋 on load
(boards are the page's, never the save's); a 秘境 run that already rolled 奇遇 · 洛书 still deals it (qiyu.json
`retired`: never drawn again); a 传闻 already made with a 洛书 step still deals it (tale.json `retired`: not in
the seed, refused by the lint). **Kept in the 游戏厅:** the 洛书 module, its bot, and its two rows (二试 · 洛书九宫,
the daily 洛书 · 破一道鼎封) — the daily task stays, now hosted nowhere. **Left as they are (not the 洛书 game):**
念开篇 · 洛书 (`heluo-kaipian`, wm-heluo — the rhyme 戴九履一 into nine squares is the book's own moment, 瞿老
hearing his mother's rhyme; a 五子棋 has no ground there), the 密室's 洛书 lid (one mechanism of a room), 禹步's 九格
(footwork). Hanli's call if any of these should go too. — 10-19, the sweep: 念开篇 cut under the standing rule (a recall drill).

## 今线 — the breath games (games/breath.js)

No cards — 今线 is not 小满's world. They already have a stake (the heart rate) and a read (the breath).

| 回 · scene | game | the book | how it plays | proposal | skip | cut 10-16 |
|---|---|---|---|---|---|---|
| 今一 · j01-retest | 一千米补测 `qianmi` | 先吐 | out clean, then in; run | cut | 2 tries | **→ 气走经脉 · 先吐 (10-19)** — module in the 游戏厅 |
| 今二 · j04-line | 罚球 `faqiu` | 吸四吐六 | in four, out six, shoot on the out | cut (最后一罚 is the same, better) | 75 s | **→ 气走经脉 · 罚球 (10-19)** — module in the 游戏厅 |
| 今三 · j07-dark | 黑地十一步 `dark` | 领着喘 | step when the ankle is centred; lead his breath | cut | 2 falls | **→ 气走经脉 · 黑地十一步 (10-19)** — module in the 游戏厅 |
| 今三 · j07-guan | 晨脉 `pulse` | 坑填平了才许摸球 | count the morning pulse | cut | 75 s | **cut 10-19 (the sweep)** — the way on tells it |
| 今四 · j09-final | 最后一罚 `lastshot` | 带着怕投 | two long outs, shoot at the end of one | **keep** | 3 misses | **→ 气走经脉 · 最后一罚 (10-19)** — module in the 游戏厅 |

Since 10-19 the 今线's four boards are played as 气走经脉 levels (below); the modules above stay in the 游戏厅.

**10-22 — the 调息 sweep (Hanli: 「你说的1-6 都是好主意, 按你说的改一遍. 关键是能留住玩家」, item 3):** every 今 interlude
was a 调息, the most monotonous stretch of 卷一. Now each 今 plays a **chat** from the book's own moment (§ 今's 聊天,
below); 罚球 · 吸四吐六 stays a 气走经脉 level (its beat is the breath itself); 先吐, 黑地十一步 and 最后一罚 are cut — their
ways on tell them, their rows under 旧版. 卷一's 调息 9 → 6, none back to back (节奏 view).

**10-22 evening (Hanli: 「改成玩」):** the 今线 climax is played — **最后一罚** (`jin-lastshot`) is 今四's board again,
after 阿禾's chat the night before; **罚球 · 吸四吐六** leaves 今二 (its row under 旧版), and 今二's ~4,900-character read
is broken where the book has him shooting: 「他扫完了地，走到那条白线上……吸四拍，吐六拍。头一个进了」 — **白线上**
(`jin-whiteline`), a 砸寨 level `faqiu`: four balls, the painted hoop with its backboard and pole as bodies, and a new
target kind `hoop` (tools/zhazhai/src/zhazhai/targets.ts) — a net under the rim that takes only a ball coming down through
it (`aim.down`, the bot's and the window's steepness, bot.mjs). Bots: sensible 3/3, lazy 0/2, first-throw window 1.67%
(between 今一's 1.68% and 暗河's 1.63%, the story's tightening order). The place is the club fair's campus painting —
an indoor gym backdrop is not painted yet. 卷一 still six 调息, none back to back.

## 今's 聊天 — a phone chat in each 今 (games/jinchat.js, 2026-10-22)

**2026-10-27: word games now.** Every chat but the call with his mum (`ma`, kept: 「是个好例子」) carries a `game` and
plays a classic with the person, the goal on the page (Hanli: 「这个对话小游戏好像不太合理」 · 「AI对话可以对对子, 猜谜语等」 ·
「你不要自己发明这种游戏了」): a **灯谜** under a red lantern (games/jinchat-play.js — answer lists, hints in tiers, four
choices after misses, 跳过; the page judges, never the model; nothing shown before he answers names the answer) or a
**reverse 二十问** (he thinks of one of the 30 animals, they ask from aigames.json `twenty.reverse`, he taps 是 · 不是 ·
不知道; only his 对 is their win): 617 and 黑地里. The book frames each (`setup` narration first, `after` closing lines,
a `me` line his tap). Their bubbles are the model's (银月 her own); the 二十问's questions are rewritten in their voice in one
turn, inside a comment the chat panel drops. The old free chat below stays for `ma`.

One module, every chat a row of games.json `jinchat` · `data.chats`; the task's `deal.chat` names it, its `how` says the goal
in the shell's bar. A phone screen (comic: ink outlines, hard shadows, WeChat greens; `call` a video call's bar; `dark` a
black room where only the voices show), 「对方正在输入…」 between bubbles (阿禾 `typing: slow` — types, stops, types).
**The book's lines open it, verbatim** (`open`; `chips` — his own book lines, a tap sends one); **every other bubble of
theirs is Ling's**, as that person: each line he sends goes to her in the game's chat as a hidden `[jinchat]` line with the
chat's facts and goal (jinchat-rules.js turnLine; SKILL.md § 今 chat: no Look, no tool, their message only), through
drawguess-ling.js (the one way to a model turn — no picture). **The rules decide** (jinchat-rules.js outcome): Ling
judges only whether the goal has happened, by one tag, an HTML comment `<!--成-->` (the chat panel drops every `<!-- -->` before it renders, linggen ui MarkdownContent.tsx; the bubbles strip it — the player never sees it); met after he spoke → ★★★ `met`, his `turns` used up → ★
`talked`. Either way the story goes on; it pays the 今 line's 修为 by its minutes, never the 古's (rules/lines.mjs). Never stuck on a model: `&her=stub` answers on the
page, `&chat=off` / no engine / two failed turns play the book's own exchange (`book`) and 「就到这儿」; the stuck gate's
「算了，往下走」 after 75 s as on every board. 游戏厅: AI · 聊天 · 今线 (617), and each story row plays its own chat
(`&row=<task>`, arcade-board.js).

| 今 · scene | chat · task | the book | goal (`how`) | turns |
|---|---|---|---|---|
| 今一 · j01-anatomy (end; 先吐 cut at j01-retest) | 六一七 · 别拍 `jin-chat-617` — 老蔡, 眼镜 | 「明天要是又吐了，年级群里的视频就有下集了。」 opens on 老蔡's 「论一个人可以把一千米跑得多么有层次」 and 眼镜's 「学生手册上写着……」 | both promise: at the retest no one films | 5 |
| 今二 · j04-gym (split at 「第四天晚上他妈打来视频」; j04-line's free throws are 砸寨 `faqiu` since 10-22 eve) | 视频 · 碗里是什么 `jin-chat-ma` — 妈, 爸 | 「集训累不累？」…「钱够不够？」 「一个谎，要拿多少个谎去盖？」 | she hangs up without seeing it: no camp, the fare on a gym card, noodles | 5 |
| 今三 · j07-dark (was 黑地十一步) | 黑地里 · 跟着我喘 `jin-chat-dark` — 马小宝 | 「我手麻了……嘴也麻了……我是不是要死了……」 → 「小宝哥。跟着我喘。吐得比吸的长。」 | lead his breath down through the door | 6 |
| 今四 · j09-noise (split at 「快十二点」; 最后一罚 back at j09-final 10-22 eve) | 决赛前夜 · 正在输入 `jin-chat-ahe` — 阿禾 | 「要是真到那一步，我投不进，怎么办？」 → 「那我就记：投不进。」「记下来的，丢不了。」 | he says what he really fears (being watched) | 5 |

The passage after a split (`story_after`) is the book's account, read after the chat. Cost: Ling's whole Lingjing
prompt per line (~9k tokens in, a line or three out); a chat is 3–6 lines ≈ 30–55k tokens; 7–30 s a reply on gpt-6-luna (live 10-22).

## 气走经脉 — the breath kit (built 10-19; in the story 10-19)

Hanli 10-19 approved: the seven 调息 games (吹鹅毛 · 洗髓 · 藏息 · 一千米补测 · 黑地十一步 · 罚球 · 最后一罚) all make one
move — watch a ring or bar, hold and let go to keep it centred; no route, no obstacle, no climb. 「割绳子 works,
homemade mechanics don't」, so the breath gets a proven genre: **hold-to-rise** (the helicopter game, Jetpack
Joyride). `games/qimai.js` (+ qimai.css, bots/qimai.js, tests/qimai.test.mjs); one games.json row a level
(`id: qimai`, `mechanic: 调息`, `data.level`, the level in `levels`), each beside the old game it replaced.
Hanli 10-19 after playing: 「气走经脉 可以, 游戏类型不错, 提高一点难度?」 and 「洗髓和吹鹅毛都是一样的…可以用类型, 但不同关卡, 越往后面越难」 —
so the second pass made it one clear notch harder and gave every level its own layout, signature, look and title card.

- **Play:** a 气 bead travels left → right along a meridian drawn in ink. Hold (mouse, touch, or Space) = 吸, it
  rises with momentum; let go = 吐, it sinks. A soft ring on each breath, an ink trail, the 成 seal on the win.
- **Fail:** a wall costs one 气 (of three); the third is 岔气 — at once back to the last 关 or 穴 passed, 气 full.
- **Stars:** through · no wall touched · the 金线 kept (within `goldTol` of it for `goldNeed` of its length; 10/70% by default).
- **Elements** (data per level, each taught the first time it comes into view with a ring and a line): 窄脉 · 关窍 ·
  乱流 (and a **turning** 乱流, `flip`: the wind changes way every so often, its arrows turn) · 金线 · 浪头 · 心跳乱流
  (with `jitter`: the beat comes early or late, seeded) · 暗.
- **Its own look:** `look` {tint, ink, trail, glyph} — the paper's tint, the channel's ink, the trail's colour and a big
  faint character behind the channel; a title card (`title` + the book's line) stands over the board until the first breath.
- **In the story (10-19):** the ten boards below (掐诀 and 顺风溜 joined in the weak-board sweep) play their level through the module's own mount (`meta.beat: 'mount'`,
  beat-host.js), the task ids, marks and pay unchanged; the row that names the task (`task`) is the one dealt (look.mjs
  dealOf). A level's `grades` turn its stars into the task's grades (★2–3 = the clean one: no wall touched). Old saves
  holding a board offered load as ever (only the module behind the task changed). **Left cut:** 吹鹅毛 (00-halfyear) and
  洗髓 (00-sleep) — their scenes lost their boards 10-16 (before 入门: five boards); their levels stay in the 游戏厅. **10-20 (the reading cap before 入门):** two more story levels, n 3 and 4 (the rest moved up two) — 挑水上坡 in 00-halfyear
  on the cut 练功's task id `halfyear-carry` (a new level, beside the still-cut 吹鹅毛), and 今一's 边跑边念 `jin-paobu` in j01-track.

| n | level · in the story | what makes it its own | elements | sim, the live-fitted hand (24 runs, ≤ 90 s) | live casual, 1440 + 390 |
|---|---|---|---|---|---|
| 1 | 吹鹅毛 (古二 · cut) | a gentle long wave, the 金线 nearly all the way; warm paper, 羽 | 宽脉 → 40 · 金线 | 24/24, ★1 mostly, 0 岔气, 25 s | 4/4, ★1, 0–2 岔气, 23–34 s |
| 2 | 洗髓 (古二 · cut) | four 浪头 surges, each heavier — a long hold or the floor; 墨绿 water, 髓 | 浪头 ×4 · 金线 | 24/24, 1 岔气, 37 s | 4/4, ★1, 1–8 岔气, 29–85 s |
| 3 | 挑水上坡 · `halfyear-carry` (古二, the reading cap 10-20; the first in the story) | the book's carrying under the yoke, 「从四担挑到了六担，上坡不喘」: a channel climbing in three slopes, the buckets' swing three 浪头, 缸口 a 34 关, the 金线 the even breath at the top; yoke-wood paper, 担 | 浪头 ×3 · 关 · 金线 | 24/24, 1.9 岔气, 39 s (the live-fitted hand) | 390 story 3/3, 1–3 岔气, 41–52 s, ★1 (10-20) |
| 4 | 边跑边念 · `jin-paobu` (今一, the reading cap 10-20) | the dawn run, 「边跑边能说整句话」: the 金线 the talking pace most of the lap (tol 9, 65%), the 穴 the channels he can say (手太阴 · 手阳明 · 足阳明), then 「足……足……」 a narrow 32 with a surge; plum, 念 | 金线 · 窄 · 浪头 | 24/24, 2.7 岔气, 40 s | 390 story 3/3, 4 岔气 each, 47–57 s, ★1 (10-20) |
| 5 | 先吐 · `jin-qianmi` (今一) | the airway: three 窄脉 runs (33) with the panting push up between open stretches; track brick, 吐 | 窄脉 · 乱流 | 22/24, 2 岔气, 46 s | 游戏厅 3/4 (4–9 岔气); story 2/2 at 390, won 46–51 s |
| 6 | 罚球 · `jin-faqiu` (今二) | 吸四吐六 front and centre: one 金线 the whole court (tol 8, 72%) through a heart out of time; amber, 罚 | 心跳 (jitter) · 金线 | 20/24, 3 岔气, 49 s | 游戏厅 3/4 (4–7 岔气); story 2/3 |
| 7 | 小周天 · `zhoutian-sanguan` (古四) | up the spine from the floor to the roof through 尾闾 32 · 夹脊 27 · 玉枕 22, then down the front: one circuit; dusk blue, 周 | 三关 · 乱流 · 金线 | 24/24, 2 岔气, 44 s | 游戏厅 4/4 (1–4 岔气, 36–52 s); story 390 2/2 |
| 8 | 息壤 · `xirang-wumen` (古五, the reading cap 10-20) | 「你推着它们走一圈」: five 关 named for the five doors in the 相生 order — 木 a push up, 火 a heart out of time, 土 the heaviest 浪头, 金 the narrowest (24), 水 a turning current — then the 金线 as his hands stop shaking; earth paper, 壤 | 关 ×5 · 乱流 + 转向 · 心跳 · 浪头 · 金线 | 23/24, 7 岔气, 62 s (the sim's hand finds it easier than 罚球; the live hand does not) | 390 story 3/3, 4–9 岔气 |
| 9 | 掐诀 · `qianye-qiajue` (古六, the sweep) | the arm, shoulder to fingertip: the chant's eight lines its eight 穴, the elbow 窄 (30) with the spark's push, 午文 a 28 关 at the end; cinnabar, 午 | 窄 · 乱流 + 转向 · 关 · 金线 | 24/24, 3 岔气, 38 s | — |
| 10 | 藏息 · `zhaojing-mirror` (古六) | the thinnest breath: 窄脉 the whole way (34), the mirror's light as pushes that start to turn, the thread tight (tol 6, 75%); firelight, 藏 | 窄脉 · 乱流 + 转向 · 金线 | 15/24, 5 岔气, 45 s | 游戏厅 2/4 (2–8 岔气) |
| 11 | 后山 · `baishi-houshan` (古六, the reading cap 10-20) | up the back of the mountain behind 瞿老: switchbacks, the channel narrowing 50 → 34, the 金线 the even breath the whole climb, a cliff wind that turns past 半山; mountain green, 径 | 窄 · 转向乱流 · 金线 | 24/24, 2 岔气, 56 s | 390 story 3/3, 1–5 岔气 |
| 12 | 随叶 · `jiuge-sui` (古七) | the 金线 is the leaf's way down, one long swing the whole level, and the wind turns under it; snow grey, 巽 | 转向乱流 · 金线 | 15/24, 6 岔气, 68 s | 游戏厅 1/4 (5–12 岔气) |
| 13 | 定风 · `furnace-ding` (古七) | leaves spinning: the wind turns fast, a 浪头 gust, then the half step aside — a 26 关 at the end; dawn, 风 | 转向乱流 · 浪头 · 关 | 12/24, 6 岔气, 71 s | 游戏厅 1/4 (6–13 岔气) |
| 14 | 顺风溜 · `xie-wind` (古七, the sweep; Hanli on the old board: 「这个也不好玩」) | the glide a foot off the floor (a low channel, 窄 34), the north wind turning three times, faster each; the three 「噗」 (逆风, the gills only puff) are 关 to thread with the wind at his back, 墙根 the last; slate green, 溜 | 转向乱流 · 关 ×4 · 金线 | 19/24, 11 岔气, 72 s | — |
| 15 | 黑地十一步 · `jin-dark` (今三) | dark switchbacks — sharp bends seen only in a small round, his panic beating in the second dark; slate, 黑 | 暗 · 窄 · 心跳 | 5/24, 7 岔气, 55 s | 0/4 (7–11 岔气) |
| 16 | 最后一罚 · `jin-lastshot` (今四) | all 今线 taught, faster (104): two hearts out of time, a 浪头, a turning push, the thread to shoot on (tol 6, 75%); red, 惧 | 心跳 · 浪头 · 转向 · 金线 | 4/24, 8 岔气, 56 s | 0/4 (9–15 岔气) |
| 17 | 冲脉 (试作) | straight up and down the body: steep zigzags, two 浪头, turning currents, two 关 | everything but 暗 | 2/24 | — |
| 18 | 带脉 (试作) | round the waist: narrow, heart, dark, turning wind, one late 关 | 窄 · 心跳 · 暗 · 转向 · 关 | 2/24 | — |
| 19 | 大周天 (试作) | the whole body at 110: three 关 (玉枕 22), every element, the longest run | everything | 3/24 | — |

Live (play-human on 9527, 10-19, casual 2 seeds × 1440 mouse + 390 touch; the story rows on `ph-*` saves at 390 — the
first 1440 story runs met the old modules still cached and are left out): the arcade 试作 casual 0/4 each (8–16 岔气);
sloppy won only 吹鹅毛 1/2 and 小周天 2/2; idle 0/all. The live hand is harsher than the sim's past 藏息.
A story beat played live to the win on `cc-*` saves by a steady hand: 小周天 at 1440 and 390 (→ wm-qingshi), 先吐 at
1440 and 390 (→ 00-gate), 藏息 at 1440 (grade still, mark mirror-still; the 饭桶 board next).
A practised hand (sims) clears every level, ★3 rare past 先吐; the sloppy hand wins 1–2 and 5 most times and little
after; idle never wins. `n` is story order (古七 before 今三), and the climb follows it. Tune with
`HANDS.live` (bots/qimai.js, fitted 10-19 to play-human's casual hand on 9527).
**His call:** whether the late story levels (藏息 on) are too much for a first play — a casual hand sees the
75 s 「算了，往下走」 there about half the time; the feel (fall/rise 260, damping 3); paintings (the looks are ink in code).

## Daily boards, 秘境 (not story beats; no card)

**密室 cut 2026-10-27** (Hanli: 「这个游戏, 3关都玩不明白, 去掉吧. 天干地址教学虽然好, 但这个游戏没法玩. 一般人没有这个背景知识. 教学关得让玩家能学会」): the 藏经阁 room and a rerun's 暗室 are gone, module and rules with them; old saves let it go (state.mjs fitWorld). The idea waits in design.md (a teaching board teaches from zero first).

**喂饭桶 · 开炉** (`kailu`, 10-20; Hanli: 「现在可以, 但东西太少, 以后在扩吧. 装备武器饰品都可以出」): the 饭桶's lottery, in
the 物品 panel once he holds it (古四) and in the 游戏厅 (`daily`, a sample pot, no save; `?force=best`). Up to three things
and 炉炭 (a piece a 层 of his realm) into the mouth (the steam takes the pot's lean colour), 压盖 on a gold puff lifts the grade a notch, 「咔哒」 and
out it spins: 凡 grey ~70 · 有用 blue ~25 · 珍品 purple ~4 · 逆天 gold ~1 for a plain pot. No cap (Hanli 10-20: 「饭桶就是
什么都出的」): the odds of high things rise smoothly with the pot's 品阶 (its best input) and his realm, 灵石 add to it.
Pity: five 凡 in a row, the next is 有用 or better. Quirks: 3% it spits the pot back, 4% two things. The first of each
thing lands in the 饭桶图鉴 (录). 古七's 方子, three 方子残页 → 回气丹; the book's 火柴 / 顺风溜 are guards, never drops;
饱嗝令 waives the next hosted game's 灵气.
**2026-11-12 (Hanli's 逆天 that was 灵石 ×124):** a 珍品 or 逆天 roll with no row of its grade in reach gives a THING — the best of the next grade down
that has one (珍品, 有用, 凡), a whole number of them near the rolled grade's floor and never worth over twice the pot (no farm; `roll` keeps `grade` as
rolled, `shown` is the thing's own); only a pot with nothing in reach at any grade pays 灵石 back, shown 凡/有用, no 「新!」, no 图鉴 entry and no line explaining it (his, the same day: a pot gives good things at some odds and poor ones at others, never a gain every time).
**2026-11-12, later (the pool is the item book):** the rows a roll draws from are no hand list any more — `withWorth` builds them from items.json
(rules/fantong-roll.mjs `bookRows`): every thing, less fantong.json `never.out` (keys, scrolls, her bell, the book's first feed, 炉炭), the
book's fixed pots and a `story` thing no `book.gates` row lets out; a row's family is its kind's (`kinds`, now one for every items.json kind),
its weight the kind's `weight` times how near its worth stands to what the grade asks. The 饭桶-only things carry `only: 'fantong'` on their item
and their weights in `book.only`; the humblest of them is what a pot with nothing in reach gives — it never gives 灵石. `odds.glimpse` (0.02):
a roll may give ONE thing past the pot's reach (`worth.reach_level`), from a 卷 not yet open, its worth still near what the grade asks.
**2026-11-12, junk in, junk out (the five rules).** No floor lifts a poor pot (`kailu.grades.*.floor_ls` 0; the master's `economy.kailu_floor` 0 with
them). A pot is held to five rules (tests/fantong.test.mjs, twelve sample pots × no fuel / the most fuel, the whole book): 1. none gives back over 1.00
of what went in; 2. the mean of the 24 is 0.75–0.95; 3. none under 0.55; 4. more fuel never lowers 珍品+逆天, and at the most it is ≥ 1.5× none;
5. a 二阶 or 三阶 pot gives a thing of the tier above 5–20% of the time (a 三阶 pot's step is to the 仙丹 alone, on the whole book — in 卷一 it reads 0; a gear pot stays with gear).
The 九转筑基丹 is the story's, one of a kind (`story: true`, granted at wm-luobo; Hanli 2026-11-12: 「九转筑基丹应该是剧情物品吧」): in no pool, no gate row. Re-tuned that day: `odds.power.lingshi` 0.795 → 0.745 (nothing else moved).
Knobs, old → new: `odds.power.lingshi` (the fuel's lift) 1.08 → 0.745; `odds.growth` rare 1.25 → 1.227, best 1.45 → 1.324; `kailu.grades.x` junk 0.8 → 0.477,
useful 1.1 → 0.66, rare 1.6 → 2.2, best 2.5 (kept); `kailu.spread` 0.4 → 0.282; `kailu.reach` 3 → 1.925; floors 0 / 1.2 / 4.8 / 16 → 0. Nothing else
(`odds.grades`, pity, quirks, recipes, prices) moved. The landscape is bumpy (a rounded value breaks a rule), so the numbers are kept to three places.
Average return in / out, before → after (worth that went in is no fuel / most fuel; 珍+逆 = 珍品 + 逆天 chance):

| pot | worth in | return, no fuel | return, most fuel | 珍+逆, none | 珍+逆, most | step up |
|---|---|---|---|---|---|---|
| 3 凡 铜矿 | 6 / 56 | 1.26 → 0.96 | 0.89 → 0.66 | 7% → 6% | 25% → 15% |  |
| 3 凡 萝卜 干粮 铜矿 | 5 / 55 | 1.41 → 0.92 | 1.24 → 0.85 | 7% → 6% | 25% → 15% |  |
| 3 一阶 草药 | 9 / 59 | 1.05 → 0.68 | 1.43 → 0.93 | 9% → 9% | 32% → 20% |  |
| 3 一阶 聚气丹 | 15 / 65 | 1.06 → 0.65 | 1.42 → 0.94 | 9% → 9% | 32% → 20% |  |
| 3 一阶 兽材 | 22 / 72 | 0.88 → 0.70 | 0.84 → 0.83 | 9% → 9% | 32% → 20% |  |
| 一阶 符 雄黄 | 17 / 67 | 0.73 → 0.64 | 1.35 → 0.88 | 9% → 9% | 32% → 20% |  |
| 混 药 牙 符 | 15 / 65 | 0.97 → 0.66 | 1.35 → 0.90 | 9% → 9% | 32% → 20% |  |
| 3 二阶 草药 | 21 / 111 | 1.07 → 0.86 | 1.38 → 0.98 | 15% → 14% | 52% → 32% | 13% |
| 3 二阶 兽材 | 45 / 135 | 0.85 → 0.64 | 0.85 → 0.70 | 15% → 14% | 52% → 32% | 20% |
| 二阶 合窳刀 坎肩 | 34 / 124 | 0.87 → 0.71 | 0.73 → 0.75 | 15% → 14% | 52% → 32% | 13% |
| 3 三阶 九转聚气丹 | 159 / 259 | 1.03 → 0.71 | 0.75 → 0.65 | 22% → 19% | 63% → 40% | 15% |
| 三阶 药 + 暗河玉 | 132 / 232 | 1.11 → 0.75 | 0.84 → 0.68 | 22% → 19% | 63% → 40% | 12% |

Mean 1.06 → 0.776 (The last pot is pill-led: a gear-led 三阶 pot cannot reach the pills, the family follows the lead.) A save's 卷一 book is thinner than the
whole book, so a pot there gives back a little less still.
**2026-11-12, it eats 炉炭, not 灵石.** The pot's input is a count of 炉炭 (`lutan`, a treasure with `effect.kailu: 'fuel'`; sold where pills are, a price class
of its own: 4 minutes of income, 10 灵石 at level 1) taken from the 储物袋 and burnt with the pot. A piece lifts the pot and counts in its worth as 10 灵石 did
(fantong.json `fuel.stones`); the most a pot takes is his 层 count (`fuel.per_layer` 1, at least `min` 1). Look carries `fuel` { item, name, art, max, have,
stones } in place of `lingshi`; the verb is `feed --ids=… --fuel=n`; a call that still sends `lingshi` is read as no fuel. 方子 ask a count of pieces (`recipes.list[].fuel`).
The pot never gives 炉炭 (`never.out`) and never takes it as a thing (`why.fuel`).
All data: fantong.json (rows, tiers, odds); rules/fantong.mjs (on a save) and
rules/fantong-roll.mjs (pure); the Phaser play tools/kailu/ → games/kailu/; the pane fantong-kailu.js.

炼丹 (pair herbs) · 押宝 (four doors, three bets) · 华容道 (秘境) · 拼图 (七巧 until 10-27) · 五子 ·
残局. The 秘境探险 run deals its rooms from one pool, each game once a run (2026-11-10, design.md § 秘境探险:
mijing.json `deals` — 斗法 · 格斗 · the four 塔防 · 华容道 · 拼图 · 五子 · 残局 · 太鼓 · 抚琴 · 几何冲刺). 守夜 (药园) and 下崖 (秘境) cut 10-19 (the sweep); 拾遗 (秘境,
and the rerun's) was a 割藤 10-19 → 10-20; now 撒豆成兵 (the story's) and a short 守炉 (the rerun's), § Pruned 10-20.
洛书 was the same square three times (二试, 困阵, daily); since 10-19 it is played once, at 洛书门 —
the daily's eight hosts, 困阵, the 奇遇 and the 传闻 deal 五子棋 (§ below).

## AI games (the model talks; the rules hold the secret and the score; no card)

- **二十问** — 银月 thinks of an ordinary animal; yes/no in the chat; guess within twenty.
  In the story it was 第一回's 00-yinyue till 10-22's play; that board is now 讨饼债 (`bingzhai`, above, § Before 入门).
- **砍价** (was 讨价还价, 2026-10-28) — a button by every shelf item's 买: the shop's own panel (kanjia.js on npc-talk.js), the arguments he holds as buttons, one counter-offer, the keeper's lines voiced by a hidden call and shown only there; the rules hold the floor and his patience.
- **断案** — cut 2026-10-27 (「紫玉参断案也不好玩」): 周衡's 灯谜 at the 执事堂 in its place.
- **对对子** — being built 10-16 by another agent.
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
      the next line comes — no fail. Grade all · some · none (灵石 15 · 10 · 5, first clear, after 入门). She cannot
      be asked (blind model, no engine, a 测试存档): 「就写字吧」 writes it in words (`written`, plain). ≤ 9 looks ≈ 78k
      tokens, a typical letter 4–5 looks ≈ 40k. The book's passage untouched; 孙二狗's 恩仇簿 line kept;
      games/letter.js stays in the 游戏厅.
    - **Where she is awake (10-19, Hanli: 「平时和剧情对齐, 只有在小游戏里需要时醒着」):** as the book has it —
      asleep in the 木牌 from 00-xiuxian through 卷一, out the 家信 night (wm-laoyin `final` → wm-jiaxin `rest`) —
      and for the round of a board that declares `needs: "her"` (tasks 家信 · 本王考考你 · 奇遇 你画我猜, tale.json's
      drawguess, qiyu.json's entry). Those are offered from the 木牌; the round's start holds her out
      (`hergame --hold=1 --task=<id>`, rules/hergame.mjs: `companion.awake` written, 5 min TTL, each round renews),
      its end lets her go. The 游戏厅's 画猜 with her as the guesser holds as `arcade:drawguess` (presence only).
      二十问 and 问卦's coins are no her-game: they wait for the book to wake her.
    - **本王考考你** (rules/kao.mjs, task `benwang-kao`): at any hour she is beside him (the 木牌 too; no night window since 2026-10-26), after
      入门, out of any run or fight — a light offer: its board stands only on an empty stage, beside the coins
      (as 二十问), or while a round is under way. Each round counted as it begins (`kao open`), `per_day` 1 a calendar day (3 until 2026-11-02, Hanli: 「1局就可以了」); the word
      is the rules', one of games.json drawguess `met` the save has met (饼 · 木牌 · 鹿 · 饭桶 · 牙签 · 火锅 · 镜子 ·
      狰 · 犰狳 · 鯥, each open after its scene or with its beast), never twice a day, a word never cleared
      first. A word's first clear pays the small-game 灵石 by its looks (1 → 15, 2 → 10, 3 → 5); a word cleared before pays
      1 灵石 (the builder, 2026-11-16: every small game won pays something, after 入门) — through `pay`, in the result's `paid.wealth` like the
      first clear, so the page's 所得 shows it; what bounds it is what bounds a round (a game's 体力 at `kao open`, `per_day` 1, 银月 beside him).
      A miss on the day's last round closes it (`kao miss`: 收手 alone, no 下一题). ≤ 3 looks a round: ≤ 3 looks ≈ 26k tokens a day.
    - **秘境 · 奇遇** — retired with the 秘境 rerun 2026-10-28 (rules/qiyu.mjs gone; worlds/jiuding/qiyu.json and the boards kept for the roguelite, design.md § Backlog). As it was (a pool, not one spot): as a rerun of the 外圈 is
      entered, each room (岔口 · 凶崖 · 暗河) rolls 0.3 — about one room a run; a hit draws by weight 你画我猜 3
      (once 银月 is met, the 木牌 too; words 鼎 灵芝 人参 犰狳 蛇 钥匙) · 撒豆成兵 3 (割藤 until 10-20; the next level each
      time, rules/climb.mjs) · 华容道 2 · 拼图 1 (七巧 until 10-27) · 五子棋 1 (洛书 until 10-19), never the game the room before drew nor the last run's last. Each entry
      has 2–3 frames grounded in the rooms (the 岔口's carved 「凶」 crack, the 凶崖's steps, the dry 暗河's
      flat stone…) — the board's line, facts only. A win pays a find from the run's own `finds` (as 拾遗) and its
      first clear ever the small-game 灵石. A drawing round ≤ 3 looks ≈ 26k tokens. On a 测试存档:
      `rerun enter --qiyu=<task>` forces one into the first room.
    - **今日传闻**: tale.json `drawguess` (`needs: "her"`) — a mute witness who can only sign what he saw, a
      child's half-washed drawing on a wall, a ghost that answers only to a picture. In the seed and past the
      lint once 银月 is met and on her line, the 木牌 too (rules/tale.mjs, never the prompt); Ling may name the
      thing (`word`, one of the 卷一 words), else the rules deal it. ≤ 3 looks a step.
    - **断案**: no clean slot — its witnesses talk, and 画猜 runs one way (he draws, she names); a witness who
      draws for him would need the model to draw. Not built.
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
| 大招 | a sequence of seals; it fires itself the moment the last seal forms — no push | the four-seal 火蛋 now; two-hand moves in 卷二 |

**What makes it play**
1. **No aiming, a direction.** The target is picked (the beast he tapped, else the nearest); the hand's place in the frame picks the lane — push on the left, the left lane. Never a crosshair (tried 10-21: too hard).
2. **灵力, not only a cooldown.** One 丹田 bar: 小招 cheap, 法术 mid, 大招 dear; it refills slowly, so the hand rests most of the time (his 10-21 rule: 「让用户大部分时间在休息」). A 大妖 stepping out fills it and lights the button (「手印攻击高, 可以引导玩家用于打boss」); small beasts are the cards' and towers' job.
3. **五行 combos (the book's 第六回).** 木藤 roots, then 金刃 cuts for double (「木藤不伤人，缠人，缠住了，才轮得到别的」); 冰锥 into 火弹 bursts into white steam over an area; the counter element (木得金而伐 …) hits harder.
4. **Two hands, two held spells (Mac, the book's 10-09 canon — 小满's edge).** Left fist holds 火, right holds 冰, push both: 双法. 卷二.
5. **Feel.** The move leaves 小满's hand the instant of the push; a held fist glows its element (拳心透红是火，透白是金，透青是木，透一点墨色是水，透黄是土); the ink hand in the hint glows with it.

**Order with the book:** before 古六 the 小招 only, learned from the hint; 古六's 讲堂 teaches the 文, the 扣 and the five 法术 one by one; after it the 五法 and combos; two-hand 双法 in 卷二. Each move is data (`moves`: shape, motion, cost, effect, `from` gate).

**The seal asked for takes turns (Hanli 2026-11-21, playing on his iPhone: 「目前我玩到的塔防里的结印都是剑印, 我们当时定的是, 剧情里没学结印前用简单的剑印. 老师教过其他手印后, 就换着用, 每个手印都在游戏里用到」; and to each cast moving the prompt on to the next learned seal: 「可以, 做吧」).** In the 塔防 boards' dock (jieyin/helper.js) the set is *the seals his 印谱 holds as learned* ∩ *the moves this board offers today* (its kit and its `from` gates); the prompt — the button's picture, the live bubble, the ready card, the hint frame, the stall tracker — is one of them, and each cast that flies moves it on to the next, in the kit's own order, round and round, so every learned seal is used. A 小招 is asked by its shape, a 法术 by its 文 (the 扣 and the push follow as taught; the 大招 keeps its own sequence and chips). Before a second seal is his — the sword seal alone, nothing learned, a board with no save — the prompt is the sword seal 剑诀, as it always was. A seal made that is offered still casts, asked for or not; mastery's strength factor, the gates, the lesson and the drill are unchanged. ONE place decides which seal is asked for now: `askRing` (the set, in order) and `askBase` (the default) in helper.js, read through `asked()` — the 印谱 reaches the dock as `learned` through the same one read as the strength factor (jieyin/mastery.js `masteryFor`; the hosts' `offerJieyin` hand it on), never a second read of the save. tests/game-jieyin-helper-ux.test.mjs · game-jieyin-turns.test.mjs.

**First:** 法术试炼 in the 游戏厅 — every tier, 扣 then 拍, the combos, the 灵力 bar — for his hands; then 守墙关 and the 古六 lesson take what passes.

### Built (10-21): the engine and 法术试炼

- **法术试炼** (`doufa`, 游戏厅 only): `arcade.html?dev=1&game=doufa`. Beasts (守墙关's art) walk down three lanes toward 小满;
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

Hanli 10-21: 「做一个测试一下, 好玩的话, 可以在守墙里面, 让用户结印发火弹帮忙打怪」, then 「很好玩啊」「可以作为lingjing的一个亮点」
「放进去」 — in 卷一's launch scope. Two homes: the 游戏厅 prototype (`jieyin`, group 主力, type 结印) and **守墙关's helper**
(below). The player makes 掐诀 seals at the camera; **推掌 · 剑诀 · 申文 · 午文** in order cast a
火蛋 at the boar (three drive it off); a wrong seal held = 走火 (a charred egg pops, back to the first seal; stars count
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
  three misses → a 「改用「讲堂试法」」 button does the same (`instead`); and 「算了，往下走」 after the stuck time, as on
  every scene board (a skip pays nothing). caps.js `fallBack`.
- **Which hand, which way (10-21, Hanli on his camera: 「需要转动一下手才能识别. 需要提示用户一下」; 「告诉玩家, 用左手还是
  右手, 手掌朝自己还是摄像头」):** every one-hand seal names its hand (`hand: "right"`, the left accepted unless `handOnly`);
  hint.js `facingLine` says it in plain words — 「用右手（左手也行），掌心朝摄像头，手指朝上」 (掌心朝自己（手背朝摄像头） ·
  手侧过来，小指朝摄像头) — under the icon in every hint (守墙关, 守炉, 游戏厅, 讲堂), and the icon is that hand seen from the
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

### One spell, one place (2026-12-06; Hanli: 「每个手印会出相应的法术, 打到靶子有法术特效和破坏力. 这个特效和破坏力要和塔防里应用时的一致」 · 「可以，按守墙关的比例统一」)

games/jieyin/spellbook.js is the one place a 结印 spell is decided: each move's `power` (in 飞剑s, 守墙关's ratios), its
`shape` (one · spear · row · ring, with width / radius / splash), its holds (`root` s, `slow` × for `for` s, `push` px), its
element and 五行相克 (`COUNTER`, ×1.5), and its `look` (flight kind, sprite, tint, size, flight time, burst, what stays).
A board keeps only a `unit` — what one power is worth there — and its own pacing (when, rest, bossMul, elites, caps):

| Board | unit | reads it with |
|---|---|---|
| 守墙关 | 320 (the reference) | shouqiang/core.js spellLands · `struck` + `spellOn` |
| 守炉 | 120 (`hosts.shoulu.unit`) | shoulu/core.js landJieyin |
| 守山门 | 4 / 3 s of the squad's attack (`jieyinUnit` simple / full) | sadoushou/core.js castJieyin |
| 法术试炼 | 1.6 hits (`doufa.unit`); a status lasts the spell's seconds | jieyin/duel.js strike |
| 师父传印's dummy | 320 × his mastery | jieyin/lesson-range.js `hitOf` |

The look is drawn from the same row everywhere: jieyin/fx-canvas.js `drawSpell` on a 2D canvas (守炉, the dummy), the two
Phaser boards from `lookOf` (their bundles keep jieyin/*.js outside, so they read the live file). The lock:
tests/jieyin-one-spell.test.mjs — no host row or code holds a spell's number or look again, and each board's hit is power ×
its unit.

### 师父传印 — the master's seal a week, the 印谱, mastery (2026-11-11; Hanli 11-10: 「结印是亮点」 · 「可以，按这个做」)

褚先生 (the 讲堂's, no new person) passes on ONE hand seal a week — seven real days after the last learned, and only a seal whose spell he has met (the kits' own `from` marks) — in three steps: 看 (his demonstration), 跟 (each gesture confirmed), 考 (the whole seal against the clock). Learned seals live in the save's `seals.book` (id, when, `hp` mastery in half-points); a save from before has none and reads the story's own 讲堂 lesson (`qiajue-*` marks) as 飞剑 · 火弹 learned at 生, undated. A daily drill (two or three learned seals chained) is another deal of 讲堂早课; the lesson stands `first` while due. Both are boards (`chuanyin-lesson` / `-drill`, tasks/happenings.json) paid in small games (`own`: 3 and 1, in place of the board's minutes). **No camera is a hard rule**: with none, a refusal, a failing model or the player's own switch off, 看 plays the same demonstration and 跟 · 考 · the chain are tapping the gesture figures in order against the clock — same pay, mastery at half a camera cast (`cast.hands` 2 · `cast.tap` 1); a camera failing mid-way switches to taps in place. Mastery 生 · 熟 (8 hp, +10%) · 精 (24 hp, +20%; 12 · 36 until 2026-11-13 — decided for Hanli on the week's rhythm: a seal a week and one drill a morning, so a camera player who drills every other morning is 熟 about when the next seal comes, 8 days, was 17; 精 47 days, was 76; daily 4 · 21, was 8 · 36; taps daily 11 · 51, was 21 · 80 — medians over the six seals, a drill of two or three) — all in worlds/jiuding/chuanyin.json — lends a seal's spell its strength where 守炉 · 守墙关 · 守山门 resolve it (a factor 1 where none is given, so the proof bots and every old level resolve as before). The 印谱 is a pane of the 储物袋 (the phone's sheet), and a button on the lesson's card; the card drawn in code (words and the seal's figures only) can be shared, copied or saved, and sharing it is the day's 传音. **What he has learned is also what the 塔防 docks ask for (2026-11-21):** the learned seals — a seal counts once its 考 is passed, the story's two at once — take turns as the prompt, each cast moving it to the next; before a second seal is his the sword seal alone is asked (§ 手势斗法 "The seal asked for takes turns"; 「老师教过其他手印后, 就换着用, 每个手印都在游戏里用到」). The book reaches a board as `learned` beside `bonus` (mastery.js `masteryFor`, the one read); the phone page also deals a story board the story's marks, the rules' book's `marks` (games/phone/host.js `dealOf`), so its moves are gated there as on the Mac. Rules: rules/seals.mjs; games: games/jieyin/lesson.js · flow.js · mastery.js · seal-share.js; the page: seals-page.js.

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
  - **大招** 四印火蛋 (after 古六): 700 round it, 0.6 splash.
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
- **Telling the player** (shared, helper.js — 守墙关 · 守炉 · 守山门; Hanli 10-21: 「有结印要告诉玩家啊」「结印要有个框提示手势的」):
  the lead card ends on a line that 结印 is here — only where a camera is and a move is offered (the handle's `lead(pace)`,
  jieyin.json `helper.lead` by pace, a host's `when` read as one by `helper.paceOf`; joined by jieyin/lead.js `leadWith`,
  which never holds the card more than 3 s); the button wears the next move's gesture and glows bright when ready; the
  first time it shows in a level (`level()`, the host's key) a bubble rides on it — 「小满 点这里结印」 — gone on the tap,
  waiting out a pause; tapped, the dock's frame is a framed paper panel (hint.js size `dock`): the gesture to make, as the
  right hand, with its facing words, beside the live ink hand. Tested: tests/game-jieyin-helper-ux.test.mjs.
- **Where the dock stands; 小满 shows the seal** (Hanli 10-22, of 守灶台: 「结印的框会挡住画面, 可以上面一点吗?」 ·
  「结印的过程中, 可否让小满手指发光. 或者有个什么特效」): a host's data places it (offerSeals `dock`: `at` bottom | top,
  `w` a narrow frame — the live hand beside the gesture, the words under both). 守山门 (sadoushou.json `jieyinDock`):
  top-left, under the top bar, over the backdrop beyond the road's far end — off the squad, the cards, the 灶台 and the
  middle column (11–31% down, ≤ 44% across at 390 and 1440). 守墙关 (shouqiang.json `jieyin.dock`) · 守炉 (jieyin.json
  `hosts.shoulu.dock`): the bottom corner, narrow (36%) — the wide frame reached 小满. The hand's progress goes to the
  host (`onProgress({ move, step, of, k, cast })`, pure rule helper.js `progressOf`: a hand up a little · the 小招's
  shape held 1/2 · its thrust 2/2; a 法术 文 1/3 · 扣 2/3 · push; a 大招 each seal; null when no hand works); the frame's
  ring fills with it. 守山门 and 守墙关 draw it at 小满's raised hand (hud.js `SealGlow`, light and particles over the
  painted sprite, no drawn art): a gold glow that grows with each step, a charge ring closing in, a pulse each step, a
  burst as the seal flies. 守炉 (a canvas, no sprite fx) only the frame's ring. Tested: tests/game-shouqiang-jieyin.test.mjs.
- **Tested:** tests/game-shouqiang-jieyin.test.mjs — offered only with a 大妖, target order, rest, bossMul and 相克, the
  five shapes, gates, the cue, the same game without casts, balance, no camera → nothing, movesFor, big moves in step,
  the button's life (call, tap, rest, ready, dark), idle close, 手势斗法's jab → 飞剑 reaching the host (an unoffered
  move dropped).

### 结印 in 守炉 — the dock beside the talismans (10-21)

Hanli 10-21: 「不要只有结印攻击, 把结印放到现有的塔防类游戏中」; 「用户结印失败, 或者不愿意使用摄像头, 塔防游戏也能正常完成, 不会影响
剧情推进」; 「结印可以帮助更快杀敌, 更容易取得3星成就」. 守炉 wears the shared dock (games/jieyin/helper.js `offerSeals`, the
same as 守墙关's) in the field's corner: shoulu.js `offerJieyin`, the host's calls core.js `jieyinState` · `jieyinCast`, the
numbers jieyin.json `hosts.shoulu`. Camera only — no camera, a refusal or seals never made change nothing.
- **Moves:** 飞剑 (小招: 剑诀 + a jab) from the start; 火弹 (法术: 午文 → 扣 → 拍 — `doufa.fa` huodan, not the four-seal 大招 huodan4) after 古六's lesson (`from` its marks; the 游戏厅 has
  all). The target: the 大妖, then an elite, else the beast nearest the furnace. What each does is the spellbook's (§ One
  spell, one place) at `unit` 120: 飞剑 120 on one; 火弹 157.5 down its line from the furnace, half on the others in it
  (before 2026-12-06: 160 and 60 round it at ×0.6). The light is the same function the 师父传印 dummy is drawn with
  (jieyin/fx-canvas.js).
- **Every level ends on a 大妖 or an elite** (a wave entry's `{ elite: n, hp? }`: tougher ×4 — ×1.4–2 on story and 秘境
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
  is Hanli's: `arcade.html?dev=1&game=zhidian`.

## 施法特写 — the casting close-up, two looks to choose from (test, 10-21)

Hanli 10-21: 「用yinyue的3D模型试一下. 另C的效果也给我看一下.」 游戏厅 only (`texie`, two tiles, group 主力, type 结印);
not in the story — 10-14 「游戏里不需要3D模型」 stands; this is for his choice. 结印's field (守墙关's 山道, 小满 from
behind, a boar with 8 hits). A hand seen → a comic panel slides in at the top right; a seal held 0.35 s (any of the
device's seals, judge.js, but an open palm — 掌 is half of 推掌 — only shows the hands) or a push at the camera (zhidian/poke.js) → the panel's hand thrusts (speed lines) and a 火蛋
flies from 小满; the panel fades 0.7 s after, or 0.9 s after the hands go (texie/panel.js; numbers levels/texie.json).

- **水墨 (C)** — `&cutin=ink`: 小满 in side profile (one local-FLUX painting, an edit pass from 守墙关's 小满,
  tools/paint-texie-flux.py), his hands the player's live, in pose.js's ink brush (a wash under a bolder core), mirrored,
  scaled big and pinned before his chest, ink sleeves to the shoulder; the seal formed shows faint behind them.
- **3D** — `&cutin=vrm`: Yinyue's VRM as 小满's stand-in, from her right, three-quarter, upper body, MToon (the model's
  own toon outlines). Her 15 finger bones per hand bend live (texie/fingers.js: each joint's bend from the landmarks,
  about Z for the fingers, Y for the thumb, on three-vrm's normalized rig); the hand bone takes the palm's turn, the
  forearm leans with it and takes half its roll; a push swings the arm forward. The player's right hand is her right.
  The model is the engine's `/yinyue.vrm`, loaded at run time from 9527, never copied (VRM licence: no redistribution,
  no modification). three 0.176.0 + three-vrm 3.5.4 vendored as one bundle (vendor/VENDOR.md).
- **Cost** (M2 Max, Chrome): 60 fps with the hand model at 30 runs/s (8.5 ms each) beside the 3D panel; the 3D view
  draws only while the panel is up.
- Camera only after 开始; off on pause, hidden page, end, leave; its picture never shown. No camera / WebGL: one line.
  Dev: `?dev=1&feed=1` + `texieFeed.bot()` (made-up hands that open, fist and push).

## 撒豆成兵 · 守山门 — the defence crowd game (prototype, test-only, 10-21)

Hanli 10-21, of a crowd-gate ad: 「好像比我们的撒豆成兵好玩一点」, 「好, 做一版. 这个是在防守, 现在的撒豆成兵是在进攻.」;
after his first play: 「那些+1 等卡也是从两边一起移动过来的. 还有个墙挡一下, 需要线打墙.」, 「一共3列, 要么打野猪,
要么打两边的+攻击的卡」, and 「这个塔防类游戏最近很流行, 你可能要去research一下游戏规则和玩法」. 游戏厅 only (`sadoushou`,
group 主力, type 塔防, tiled right after 撒豆成兵 to compare); not in the story, not in the 秘境 pool. 撒豆成兵 (`sadou`)
is unchanged.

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
  小招 (飞剑 · 点穴 · 掌风 · 拳劲), a 法术 (火弹 · 冰锥 · 金刃 · 木藤 · 土墙, after 古六's lesson) or the 大招 四印火蛋 does
  what § One spell, one place says — its power × `jieyinUnit` s of the squad's attack (4 in the simple set, 3 in the full:
  飞剑 4/3 s, 火弹 5.25/3.9 s, 四印火蛋 8.75/6.6 s; 木藤 no damage, it roots 3 s), its holds on the beast (root, slow; a push
  `jieyinPx` of the road a px); ×2 on the 大妖. (Before 2026-12-06 each move had its own seconds: 小招 3, 法术 5, 大招 9.)
  Never needed (「用户结印失败, 或者不愿意使用摄像头, 塔防游戏也能正常完成」): every level is won without a cast; casts
  finish ~10–15 s sooner, under `par`, so ★★★ comes easier (「结印可以帮助更快杀敌, 更容易取得3星成就」 — a sharp
  player without casts mostly ★★, with casts mostly ★★★ from 第二关).
- **Levels** (worlds/jiuding/levels/sadoushou.json, data; each sends only the beasts the book has shown by its `hui`):
  守山门 · 野猪下山 (h04, 野猪, 蠪侄; forgiving, no red cards) · 松林狰吼 (h05, 狰 in the tide, red cards) · 药园夜袭
  (h07, 犰狳, the tier wall, 合窳) · 黑松岭鬿雀 (h09, fast 鬿雀, 合窳). 狰 is beyond the brief's 野猪/犰狳/鬿雀: the
  book's (h05), and 守墙关 has its art.
- **Balance** (tests/game-sadoushou.test.mjs; 40 seeded first-time humans — 0.45 s late, looking every ~1.6 s, turning
  on the tide early or late by up to 60%, the poorer side one time in four, out of the charge three times in five):
  wins 38 · 30 · 22 · 23 of 40 (sloppy 35 · 27 · 11 · 9); a sharp player wins every seed; never buffing, only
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

  The two 大妖: 马小宝 hp 650 at −0.17, 马三 hp 800 at +0.17, one charge at a time. Bots (40 seeded first-time humans,
  the ladder's model): wins 37/40 (★3 31 · ★2 3 · ★1 3), sloppy 23, a sharp hand 5/5 ★★★; never buffing, only buffing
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
