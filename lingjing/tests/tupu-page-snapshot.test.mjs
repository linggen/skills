// The 游戏厅 / 图谱 page, every view for the builder and the player in both languages, held byte for byte while the 图谱's step 4
// (doc/design.md § The 图谱: the game's data tables — maintenance mode) moves the data under it: games.json's rows off the story's
// placement, the history out of `games`, the pointer rows gone (tests/fixtures/tupu-page-snapshot.json.gz). Captured again when a
// play link came to name a level by its id (`?level=`, scripts/play-address.js) instead of a row's place in games.json — that
// commit proved its pages equal to the ones before with every play link normalised, and every link playing the same level. Captured
// again at 图谱 step 9: the 41 待分级 levels graded (a realm chip where 待分级 stood; the player's 游戏 view gains those chips) and the
// builder's 低 hint (realmFit `low`) — every page otherwise equal with the realm chips set aside. Captured again (游戏 only) when the
// 游戏 view gained its first section, 抽屉 · 每日 (games.json `tupu.beside`) — every page otherwise equal with that section set aside.
// Captured again when 塔防 came to be shown 阵法 (Hanli 2026-12-10; games.json `tupu.prime` names it, tupu-page.js kindOf reads it) — every
// page otherwise equal with the type's word put back.
// Captured again (game · story · item) at the realm pass's step 1 (2026-12-10): the 18 beasts of the pools the book has not each carry a
// 图谱 entry (creatures.json `tupu`) — with creatures.json, games.json and levels.json put back as they were, every page was equal to
// the one captured before.
// Captured again (game · item) at its step 2: a level's beasts read its 大妖 (`boss`), a 头目 and 撒豆冲关's hordes (tupu-catalog.js
// beastsOf), 蠪侄's entry names its 阵法 beast — with tupu-catalog.js, creatures.json and levels.json put back, every page was equal.
// Captured again (game) when seals stopped raising a level's realm (tools/levels-table.mjs openRealm): 11 levels' realm chips moved —
// with tools/levels-table.mjs and levels.json put back, every page was equal.
// Captured again (game · item) when 泗水 and 柳湾 dealt 天马 and 领胡 for 蛫 and 合窳 (places/xu.json · ji.json, story-fights FIGHTS,
// levels/kapai.json) — with those five files put back, every page was equal.
// Captured again when skills.json gained the four book skills it lacked and the 29 后卷
// rows (Hanli 2026-12-10) — every page otherwise equal with those rows' buttons and the sections' counts set aside; no 后卷 row on a
// player page (tests/later-skills.test.mjs).
// The two captures above were made apart (realm pass steps 1–4 · the skills rows) and joined at their merge by a fresh capture.
// Captured again (all four views) when the stretches over 2,200 字 were filled (2026-12-10: 26 boards, 心魔·四重 placed, four exit
// passages' tails moved on, tests/rhythm-cap.test.mjs): the worktree's changed files put back to its base commit, every page was
// equal to the capture before — the new capture differs by that job's own data alone.
// Captured again when a 阵法 level came to offer ONE cast (Hanli 2026-12-10, the
// 手印阶梯; jieyin/cast.js): the seal chips and the 手印 entries' counts and casts (缚斩 · 两印 / 三印 · 火蛋 · 既济 in, 四印火蛋 · 掌风 ·
// 木藤 out of the 阵法) and the realm chips its realm floor moved; the 物品 view only reordered (its tokens unchanged).
// The 手印阶梯 capture and the ones above it were made apart and joined at their merge by a fresh capture.
// Captured again (game) when 风掉头's lead came to say 十八招, as its data stands (outlast.moves 18; 2026-12-12) — the four game
// pages differ by that one title alone (every other view equal).
// Captured again when the 阵法 took in three of the road's 气·中 beasts, 苍鹰 · 豺 · 当康 (the realm pass, step 8, 2026-12-10): the
// three levels' beast chips. That capture and the ones above it were made apart and joined at their merge by a fresh capture.
// The stretches capture and the ones above it were made apart and joined at their merge by a fresh capture.
// Captured again (all four views) at the realm pass's stage two, 守家 (2026-12-10): 守火 · 雪夜柴垛 · 泗水路 lose their 飞剑 chip
// (`jieyin: false`), 苍鹰 · 豺 · 当康 chips on the eight boards that send them (the 故事 view's 古6–古8 beasts too), a 手印's 关 count
// 24 → 21, and the 物品 view's 狰 list without 碾船 · 瞿老 (a 豺 pack where their 狰 rush stood) — nothing else moved.
// Captured again (all four views) at the realm pass's stage two in 守墙关 (2026-12-10): the 游戏厅's 基·小 rung 漳水边 · 冰夷双龙 (a
// 27th level, its chips in the item and skill views) and 灵草谷's 豺 — with that job's changed files put back to its base commit,
// every page was equal to the capture before.
// The 守家 and 守墙关 stage-two captures were made apart and joined at their merge by a fresh capture.
// Captured again (all four views) at 守墙关's rebuild, phase 1 (2026-12-11): its 13 long-stretch slots dealt from a 19-step side-path
// ladder (the 12 slot boards gone, their tasks 「· 岔路」), 凶崖石台's 火蛇 board, the 金刃 · 木藤 · 土墙 cards and 古四's six beasts.
// Captured again (game · story · item) at the realm pass's stage two for 撒豆布阵 (2026-12-10: its boards' beasts — 豺 · 当康 · 苍鹰 ·
// 冰夷双龙 — and 头目, three realm_holds gone, 叶 · 船's held): with sadoushou.json, levels.json, beast-skills.js and sadoushou/core.js
// put back to the job's base commit, every page was equal to the capture before.
// The 撒豆布阵 and 守墙关 stage-two captures were made apart and joined at their merge by a fresh capture.
// The 守家 capture and the 撒豆布阵 one were made apart and joined at their merge by a fresh capture.
// Captured again (game) at the realm pass's stage two for 格斗 (2026-12-10): 心魔 二重 and 三重's lines (掌心火 waits for 三重) — with
// games.json put back to the job's base commit, every page was equal to the capture before; the pages differ by those two lines alone.
// The 格斗 and 守家 stage-two captures were made apart and joined at their merge by a fresh capture.
// Captured again (game · item) at the realm pass's stage two for 撒豆冲关 (2026-12-11: its five levels by realm, 零 → 大, and their
// beasts — 蠪侄 · 豺 · 当康 · 苍鹰): with sadou.json, levels.json, beast-skills.js, sadou.js and sadou/core.js · tide.js put back to
// main, every page was equal to the capture before.
// Captured again (game · story · item) when 守家 came to play 双龙 (2026-12-11): 瓦砾 brings 冰夷双龙 — its 冰夷 chip in the 游戏 and
// 故事 views and its 守家 mark under 冰夷 in the 物品 view; with games.json, levels.json, beast-skills.js and shoulu's scripts put back to
// the job's base commit, every page was equal to the capture before.
// Captured again (game · story) for the last two stretches over 2,200 字 (2026-12-11, Hanli 「加入小游戏」): 夺路 一炷香 (00-shanmen)
// and 下水 · 一左一右 (01-shore), two cards and the game's counts — with this job's code (rhythm.mjs, playpay.mjs, tupu.mjs) on the
// base commit's data, every page was equal to the capture before; item and skill views unchanged.
// Captured again (game · story · item) at the bestiary pass (2026-12-11: sixteen 卷一 beasts on the 阵法 boards, each with its 回, and
// every board's beasts by its realm): with beast-skills.js, shoulu.js · beasts.js · draw.js, tupu-catalog.js, creatures.json,
// games.json, levels.json, levels/sadou · sadoushou · shouqiang.json and assets.json put back to main (after its 瓦砾 双龙 and stretch jobs), every page was equal to main's capture.
// Captured again (game · story · item · skill) at the 守家 rebuild (2026-12-11): the story's 14 long-stretch 守家 slots from 古四 are branch
// slots the ladder deals by realm (levels.json `deal: series`), the ladder's 18 levels are new cards, the slots' own levels are gone.
// Captured again (game · story) at 五子棋's ladder (2026-12-11): the four rival levels are fifteen people's cards, 困阵 a card of
// its own (its story cell moved to `wuziqi.mijing-zhenyan`) — the item and skill views equal.
// Captured again (game) at 格斗's branch ladder (2026-12-11, step 3): the 切磋 row's three opponents are nine rungs (何七 · 卢方 ·
// 秦雁 崖顶 · 腊八's three · 秦雁 卫冕 · 九层 · 祁师叔), each graded by the series — only the 格斗 section of the 游戏 view differs.
// Captured again (all four views) at the 撒豆 rebuild, phase 1 (2026-12-11): 撒豆布阵's 22 long-stretch slots dealt from a 19-step
// side-path ladder (the slot boards gone, their tasks 「· 岔路」, their beast chips with them), 火把围柴垛's 家丁 board, and 撒豆冲关 a
// ten-level series (five new rungs, 熊 · 蝮蛇 · 天马 · 领胡 · 人鱼) — the levels' chips and the 手印 · 物品 counts they bring.
// Captured again (game · story) at 格斗's step 4 (2026-12-12): 腊八's 北风 first bout (a new story cell before the final at 09-laba)
// and 心魔二重 · 四重's pages as branch slots (「… · 岔路」) — main's own capture made the same way was equal to its fixture; the item
// and skill views unchanged; the game and story views differ by those three cards and their places alone.
// Captured again (game) at 残局 phase 1 (2026-12-12): its five depth levels are fifteen named levels (白脸将 … 古谱 · 满盘), its
// block placed by its new count — compared section by section, the story, item and skill views equal, the game view by 残局's alone.
// Captured again (game · item · skill) at 撒豆 phase 2 in 撒豆布阵 (2026-12-12), on a base that already held 撒豆冲关's phase-2 rungs
// uncaptured, so both halves' are in it: the game view gains the new rungs' cards (撒豆布阵's seven — 九个头 · 五样 · 哭声 · 奇正 · 抢回来 ·
// 土克水 · 只许挡 — and 撒豆冲关's) and the two games' counts; the item view only gains those levels' chips on what they use; the skill
// view's seal entries count the new levels and list their levels in the new order; the story view equal. Read line by line, nothing
// else moved. The two halves' captures are joined at their merge by a fresh capture.
// Captured again (game · skill) when 象棋 · 拼图 · 五子棋 · 华容道 were taken out whole (Hanli 2026-12-16: 「全删」): their four sections and
// levels gone from the 游戏 view and the 法术技能 view's 杀法 · 守和 section with them; the story and item views byte for byte equal.
// A deliberate change to what the
// page shows captures it again, in that commit.
// Captured again (game) when 夺路's eight chase levels joined the dash series (2026-12-14): the 躲避障碍 section's count 45 → 53 关
// and its eight new rows — compared section by section, every other section and the other three views equal.
// Captured again (all four views) when the runner was named 夺路 / Breakaway (Hanli 2026-12-14: 「可以, 就叫夺路」): every page
// equal to the capture before with 几何冲刺 → 夺路 and Dash → Breakaway, but the eight 夺路 levels' cards, which now drop the
// game's name before their own as every level of a game does.
// Captured again (game) when 夺路's chase came out (2026-12-14, Hanli: 「后面加了一个追的, 感觉没啥必要」): its eight levels gone —
// every page equal to the capture before the chase (60a51629f) with 几何冲刺 → 夺路 and Dash → Breakaway.
// Captured again (game) for 夺路's 御风 row (2026-12-14: three modes, two orbs, a mini gate): the four game pages count 53 levels
// (were 45) and show its eight cards; every other page equal.
// Captured again (game · story) at the cut of 今日传闻 · 砍价 · 押宝 · 对对子 and the 图谱's own three changes (2026-12-14, Hanli: 「去掉吧」 ·
// 「这3个, 都删了吧」): compared section by section against the capture before, only these moved, in all four game pages — the top
// section (now 「抽屉」 with its explainer, minus 今日传闻 · 问签 · 对对子's cards) and 其他 (the 押宝 · 砍价 · 对对子 cards gone; the 砸寨
// rungs named 柴房 · 头一只 … 讲堂 · 每日草人, not chaifang-1 …) — and in the four story pages 古3 alone (问签's card, last in it); the
// item and skill views equal.
// Captured again (game) when 格斗's how-tos came to name the bar as it reads (2026-12-22): 「稳」 → 血 on four cards — nothing else moved.
import test from 'node:test';
// Captured again (game) at 华容道 phase 1 (2026-12-11, and 12-12 for 小成's five 21–27-move levels): the series' 68 levels with their Chinese names, grades and play links in its
// own section — compared section by section, every other game's section, and the views' heads and counts, equal to the capture before.
// Captured again (game) at 拼图 phase 1 (2026-12-12): the series' 16 levels with their Chinese names, grades and play links in its own
// section, which moves up its type by its count — compared game by game, every other game's section equal to the capture before.
// Captured again (game) at 华容道 phase 2 (2026-12-12): its section's 69 levels (20 of 小成 cut, 21 new, 逆着人流 a new grid) — every view
// and every page outside 华容道's section equal to the capture before.
// Captured again (game) when 洛书 became no series (2026-12-12): its section's five levels are its one story board, 二试 — compared
// game by game, every other game's section, and the story, item and skill views, equal to the capture before.
// Captured again (game · story) at 洛书's 水底九宫锁 (2026-12-12): a second 洛书 card (古9) in the 游戏 view's 洛书 section and in the
// 故事 view's 古9 — compared card by card, nothing else moved; item and skill views equal.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
// Captured again (game) at 五子棋 phase 2 (2026-12-12): the series' 22 levels (seven new: 习题 · 偷子 · 一炷香 · 禁手 · 国手) with
// their grades by the hands' measure — compared game by game, every other game's section, and the views' heads (numbers set aside),
// equal to the capture before; the story, item and skill views unchanged.
// Captured again (game · item · skill) as 撒豆 phase 2's two halves joined on main (2026-12-12): 撒豆冲关's nine new rungs and its
// English titles cut to fit the banner (the Old Wood, the Woodshed, the Bolted Forks) with 撒豆布阵's seven — compared game by game,
// only the two 撒豆 sections moved; the story view equal.
// Captured again (game) at rhythm p1 (2026-12-12): 捉虫's twelve rungs, 炼丹's six and 纸雀儿's new tune (竹影) — the game view's
// other tiles were equal, compared tile by tile against the one captured before.
// The two captures above were made apart and joined at their merge by a fresh capture (2026-12-12).
// Captured again (game) when 纸雀儿 got a score of its own (2026-12-13, 东梁西梁): the four game pages differ by its title alone.
// Captured again (story) when 君臣佐使 stood in 09-dabi as a board of its own (2026-12-13): the four story pages differ by its card alone.
// Captured again (game) at 砸寨 讲堂 · 草人 (2026-12-13): the series' nine new tiles (caoren-1…8, caoren-top) and its count 16 → 25 —
// compared page by page, nothing else moved; the story, item and skill views unchanged.
// Captured again (game · skill) at 残局 phase 2 (2026-12-13): its 16th level, 守和 · 七星聚会, and each level's mate patterns as icons;
// the 法术技能 view's new section, 杀法 · 守和 (the ladder's 15 patterns, tupu-catalog.js ladderEntries) — compared section by section and
// game by game, only 残局's block and that section moved; the story and item views equal.
// The 讲堂 · 草人 capture and the 残局 phase 2 capture were made apart and joined at their merge by a fresh capture (2026-12-13).
// Captured again (game · story) at 拼图 phase 2 (2026-12-13, Hanli 「拼图那几个也按你建议」): the game view's 拼图 block gains 五色碎布 ·
// 锔 · 七片 · 锔 · 八片 and the story's 石室四壁 (16 关 → 20 关 · 剧情用到 1 关); the story view gains 石室四壁's card at wm-shishi ¶3 —
// the item and skill views equal.
// The 拼图 phase 2 capture and the 讲堂 · 草人 / 残局 phase 2 captures were made apart and joined at their merge by a fresh capture
// (2026-12-13).
// Captured again (game · story · skill) when 古九 瓦砾 went back to 华容道 (2026-12-13, Hanli 「华容道那几个都按你建议」): its story card's
// title, address and ¶ (huarong.wali at ¶30, where shoulu.zl-tower-wali stood at the end), 守家 51 → 50 levels (28 → 27 in the story),
// 华容道 71 → 72 (2 → 3), 旧版 107 → 106, and a 手印's 61 → 60 levels — nothing else moved.
// The 华容道 phase 3 capture (瓦砾) and the 拼图 phase 2 capture were made apart and joined at their merge by a fresh capture (2026-12-13).
// Captured again (game · story) at 巽四 · 不知道往哪边刮 (2026-12-14, 抚琴 `fengxiang-qin` at 09-qulao ¶1, the book's 巽四 afternoon put
// back at the scene's head): the game view's 抚琴 block gains its tile (12 关 → 13 · 剧情用到 3 → 4); the story view gains its card at
// 09-qulao ¶1 and 用哪颗丹's ¶ moves 2 → 7 — compared token by token, nothing else moved; the item and skill views equal.
// Captured again (game) when 夺路's ship before 筑基 became 御叶, a leaf (2026-12-14): with the leaf words put back to the sword's,
// every page equal to the one before.

// Captured again (all four views) at 守家 phase 4 (2026-12-14, the ladder follows the book): 守家 58 → 30 levels, every one the story's
// and in the book's order; its 游戏厅 ladder, branch slots and seven dropped boards gone; the story view's 守家 cards name their fixed
// levels; the 阵法 section's order follows the count (撒豆布阵 · 守墙关 · 守家 · 撒豆冲关). For every game, two orders moved with it
// (arcade-catalog.js gameTiles): within a 回 the chips stand in the book's reading order (the 节奏 table's seat), and a row a place
// deals beside the story (a daily, a hosted or tester row) stands after the story's chips — compared card by card, 守墙关's,
// 撒豆布阵's and 聊天's tiles hold the same cards, reordered; the story view's other cards are equal.
// Captured again (all four views) on the story ladder branch (2026-12-14/15: the story's slots play the games' ladders in order, 21 撒豆布阵 ·
// 10 守墙关 slots placed or left the story (`story.cut`), the 抽屉 section and 留 gone, four games and the jinchat chats retired, the trimmed 古1–古9
// boards): by tools/arcade-page.mjs as below, every cell. Not compared token by token — checked: no `undefined` · `NaN` · `[object` on any page, the
// 待分级 count equal (8, the story's builder view), cards game 543 → 471 · story 201 → 185, the 抽屉 section's details gone.
// Captured again (all four views) at the story ladder's regrade (2026-12-16): eight 守墙关 · 撒豆布阵 levels back in the grade band they held before
// the 野猪 swap (`difficulty` with `wall` / `dps` set so the human hand's wall left holds), the ladder re-read in the story's order with no slot
// cut — compared hunk by hunk: only which level a 古 slot plays moved (the cards' 古N tags, the play links, the chips of the levels that changed place).
// Captured again (游戏 only) at the classic Street Fighter hand (2026-12-21): compared hunk by hunk, only five 格斗 how-tos moved
// (何七's 喷嚏符 line, 迎剑's and 秋's 勾 now the 重腿, 风掉头's 掌心火, 北风's fire meeting fire) — every other page byte-equal.
// Again (游戏 only) when 护住围脖 and 接镜 became fights and the 心魔 lost its 绝 (2026-12-21, Hanli: 「格斗游戏就是要打的」): only
// three how-tos moved (护住围脖's, 接镜's, 心魔三重's) — every other page byte-equal.
// Again (game · story · skill) when the six bouts still won by standing through became fights (2026-12-21): compared token by token,
// only their how-tos (流云, 复天, 论二, 封头, 邹青松, 老井) and two names (看她的脚, 崖顶再比) moved — the item view byte-equal.
// Again (游戏 only) when every foe took a Street Fighter character's specials (2026-12-21): only three how-tos moved (心魔四重's 对空 is
// 升龙, 五重's 飞剑 is 旋风腿; 郑川's says what his feet do) — every other page byte-equal.
const run = promisify(execFile);
const TOOL = new URL('../tools/arcade-page.mjs', import.meta.url).pathname;
// A visiting shop's play link moves the clock to the shop's next day (`&days=N`, arcade-board.js visitDays): N turns on today's
// weekday, so it is set aside here — tests/game-shell.test.mjs holds visitDays itself.
const today = (html) => html.replace(/&amp;days=\d+/g, '');
const was = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./fixtures/tupu-page-snapshot.json.gz', import.meta.url))));

for (const view of ['game', 'story', 'item', 'skill']) {
  test(`the 图谱's ${view} view is as captured, builder and player, zh and en`, async () => {
    for (const who of ['tester', 'player']) {
      const pages = await Promise.all(['zh', 'en'].map((lang) => run(process.execPath, [TOOL, view, who, lang], { encoding: 'utf8', maxBuffer: 1 << 26 })));
      ['zh', 'en'].forEach((lang, i) => assert.ok(today(pages[i].stdout) === today(was[`${view}-${who}-${lang}`]), `${view} · ${who} · ${lang} changed`));
    }
  });
}

test('a play link names a level, never a row\'s place in games.json', () => {
  for (const [k, html] of Object.entries(was)) assert.ok(!/href="\?[^"]*(?:&amp;|[?&])(?:n|game)=/.test(html), `${k}: a link by row`);
  assert.ok(Object.values(was).some((html) => html.includes('level=shoulu.')), 'a level\'s link');
});
