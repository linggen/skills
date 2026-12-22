---
type: design
reader: coding agent, contributors
guide: |
  How Lingjing — the game of 《九鼎录》 — is built: its systems, as they are.
  What it is, in one page, is product-spec.md. The book and every world rule
  (道统, 境界, 丹药, 功法, 仙界, 九宫九州, 九鼎与大劫, people, the three lines,
  the 定例) live ONLY in story/jiuding-lu/DESIGN.md; the plot and the 扣子簿 in
  story/jiuding-lu/OUTLINE.md. This file links there and never restates them.
  This file's history is in git.
status: game systems only, current truth, each section tagged 【已建】 built · 【在建】 partly built · 【远景】 designed, not built — read off the code (scripts/, rules/, tests), not the text.
---

# Lingjing — design (the game)

2026-12-02：灵石图标有下品、中品、极品三种，当前只使用下品；「给灵石画一个好看的图标, 让人想去多拿点的」「目前是下品灵石, 以后还会有中品, 极品」。

## 规矩：设计可以大，建造只到当前卷 (Hanli, 2026-09-30)

The world is designed whole — nine 卷, three lines, nine 鼎缘人, 七情七境 — and
that is fine as a bible. **Only what the current 卷 needs gets built.** Every
section below says which it is; a 【远景】 section is a plan, not a promise.

**卷一 · 沉鼎 needs, and nothing else:** the road 石坳村 → 沉鼎观 → 漳水,
ending at the first 鼎 (the book's 古一 to 古九 — eight 古 回 since 2026-10-02, nine since 古七 was split in two, Hanli 2026-10-07; the game's chapters
`00-prologue`, `00-waimen`, `00-zhuji`, then `01-ji`); 练气 → 筑基; the pills 回春丹 ·
聚气丹 (the market's are 一道纹 — 钱掌柜: 「我这儿只出一道纹」; the furnace's 九转 never on a shelf) ·
筑基丹 (the sect's one 一转 and the furnace's 九转 — never on a shelf); the card fight; 差事; the 图鉴; 银月 (found,
asleep in the token, waking by the story). Everything past 筑基 and past 冀 —
元婴 and up, the other eight 鼎, the nine 鼎缘人, PvP, the table — waits for its
卷.

**The game is 卷一, walled by data** (Hanli, 2026-10-05: 「游戏只到卷一……地图上后面8个州显示
灰色的，或者不能去就好了」; 卷一 plays wider instead — roaming, towns and markets, beasts).
Every chapter says its 卷 (`chapter.json` **`juan`**, 1 unsaid; 02-yan … 09-yu say 2 … 9 by
OUTLINE § 二). A chapter **waits** while `coming` or its `opens` is still to come; the 卷
open are those below the lowest that waits (world.mjs `juanOpen`, never below 1). Anything of
the world may say its 卷 the same way — **`juan`** on a creature, an item, a seed, an errand, a
road find — and one of a 卷 not open is never met, shelved, found, dropped,
told or offered (`ofJuan`, applied where each is dealt: a haunt and the road's beasts, a shelf,
the road's finds, a beast's drops, an errand's offer). A province opens
only with a chapter of an open 卷 (`provinceOpen`): past 卷一 the other seven are shut —
greyed on the map, and a tap or a road there says the chapter's `map.beyond` line (「观主那张
舆图上，只画着徐、冀两州……」, `shutSay`). The lint refuses a `juan` that is not a 卷 number and a
卷一 errand that asks for a later beast or pays a later thing. When 卷二 is written, its chapter
drops `coming` and its things open with it — no code changes.

## 设计原则 (his, 2026-09-18 → 30; they outrank anything below)

- **Walk the known patterns, invent no vocabulary.** An open-world RPG as
  《魔兽世界》 does it — tasks, gear and arts that grow with the player. His
  line: **AI 驱动、卡牌策略、动态故事、聊天框版的魔兽世界，但世界是凡人的世界。**
- **The fight is 《炉石传说》's** (§ 斗法). Mechanics from it, names from our heritage.
- **A novel you play.** The book 《九鼎录》 is the story; the game plays it. Its
  passage for each beat plays on the stage in a dialogue box; Ling speaks only
  for what the player types and for what the rules hand her (guide/tell.md).
- **Genshin's shape** (his, 2026-09-28/30): tasks drive the story in the open
  world; key beats lock the map, then it opens wider; **one main line — the
  player is 沈小满**; 阿禾 and 赵昂 are playable 传说任务 sealed inside their
  own quests; the nine 鼎缘人 join as playable characters. No character or
  gender pick at the start (story DESIGN § 四·五) — built 2026-09-30 (§ Follow-ups).
- **Content is data, never prompt. The model proposes, the rules decide. The
  context holds only the moment.** (§ The shape.)
- **Ling speaks only when needed** (his, 2026-09-22): what only changes the
  save is the page's (接下 · 交差 · 买 · 卖 · 服用 · 佩戴); the main story is
  authored; she never invents an errand.
- **The page shows facts, the model tells** (2026-09-21): a button that wants
  Ling is 问询 and opens the ask bar; everything the page holds, it shows.
- **No "death", only "退"** — beasts withdraw into the mist, 银月 steps aside.

## The shape in one diagram 【已建】

```
 Mac: the app page                              Phone: the chat is everything
 ┌─ stage (scripts/index.html) ─┬─ stock chat ─┐  ┌─ phone chat (Flutter) ─┐
 │ status · the scene card ·    │ Ling's words │  │ Ling's words           │
 │ dialogue box · 图鉴 · fight ·│ AskUser      │  │ the same cards, inline │
 │ boards · the book (书)       │ free text    │  │ (later)                │
 └──────▲───────────────────────┴──────┬───────┘  └───────────┬────────────┘
        │ Show / Look / page verbs     │ messages             │
        │                              ▼                      ▼
 ┌─ session: Ling, skill lingjing ────────────────────────────────────────┐
 │  SKILL.md = the game-master rules; guide/*.md handed in when needed    │
 │  context = rules + Look's brief + story so far + THIS scene only       │
 └──────┬─────────────────────────────────────────────────────────────────┘
        │ shell tools (rules.mjs <verb>)     page_only `Verb` (the page's)
        ▼
 ┌─ scripts/rules.mjs + rules/*.mjs ──┐
 │  reads  worlds/<id>/ (authored)     │
 │  writes data/ (this player)         │
 │  refuses what the state disallows   │
 └────────────────────────────────────┘
```

1. **Content is data, never prompt.** Chapters, scenes, creatures, rewards,
   answer keys are files; the model sees one scene at a time.
2. **The model proposes, the rules decide.** Ling changes the game only by a
   tool; `rules.mjs` checks every call against state and content; its answer
   is final. A refusal is `{ok:false, refused, say}` and changes nothing.
3. **The context holds only the moment** (§ A turn).

## Where things live 【已建】

```
skills/lingjing/
  SKILL.md                 Ling's rules + tool declarations (Verb is page_only)
  guide/*.md               Ling's per-topic guides (tell, look, road, fight, tasks…)
  scripts/
    index.html, lingjing.css, lingjing.js   the stage
    stage.mjs              what stands on the stage (CARD_KINDS declare `holds`)
    cards.js, codex.js, pouch.js, lu.js, dialogue.js, memory.js, inkmap.js, fx.js …
    battle.js              the card fight, pure, shared by page and rules
    games/                 every small game, one module or kit each (worlds/jiuding/games.json lists them;
                           doc/games.md); a board that runs in time is stepped by live-games.js
    read.html, read.js, read-md.js   the book reader (书)
    book-diff.js           「只看改动」: what changed since a 回 was confirmed (rules/changes.mjs)
    rules.mjs              the rules CLI: lock, fight hold, dispatch
    rules/*.mjs            the rules by part (core, look, travel, road, errands, tasks,
                           cards, arms, companion, memories, ledger, tell, hui, locks,
                           festival, weather, seclusion, chores, codex …)
    state.mjs              the save: load, migrate (MIGRATIONS), fitWorld
    content.mjs            load + lint a world
    vendor/                pixi, gsap (pinned; skills don't phone home)
  worlds/<id>/             one folder per world (jiuding = 《九鼎》)
    world.json dictionary.json ladder.json traits.json rewards.json
    creatures.json cards.json items.json herbs.json arts.json codex.json
    people.json companion.json memories.json meets.json festivals.json
    places/ seeds/ quests/ riddles/ tasks/ templates/ art/
    chapters/<id>/         chapter.json · beats.md · scenes/*.json
  story/jiuding-lu/        the book: 01–10 回, book.json, classics.json,
                           DESIGN.md (world rules), OUTLINE.md (plot, 扣子簿), notes/archive/
  data/                    this player (never in git): state.json, log.jsonl, saves/, worlds/
  tests/                   node --test tests/*.test.mjs; tools/battle-sim.mjs fight sims; tools/balance.mjs + worlds/jiuding/balance.json the economy model (§ Pacing)
```

## Worlds, the dictionary, made worlds 【已建】

- **The harness holds the systems, nameless; a world is a story laid over
  them** (decided 2026-09-14). Ladder, progress, wealth, stamina, traits, bag
  and catalog, tasks, quests, resolvers, boards, places, seeds, made scenes —
  one implementation in the rules, never regenerated by Ling. A world picks
  which it uses and what it calls them. 《九鼎》 (`worlds/jiuding/`) is the
  first and the example. **Numbers that grow, never numbers that fight** —
  outside the card fight there is no HP.
- **The dictionary.** Systems have ids fixed across worlds (`progress`,
  `tier`/`step`, `wealth`, `stamina`/`pool`, `traits`, `name`, `cast`,
  `contest`/`duel`/`debate`, `task`/`quest`/`shop`, the furniture:
  `alchemy` `pill` `breakthrough` `tribulation` `abode` `cauldron` `omen`);
  `dictionary.json` gives each its words, zh + en. Rules, save, tools and
  tests speak ids; Look returns `words`. 修为 appears nowhere in code. A world
  may not rename ids, card kinds, reward keys or refusal codes.
- **Style of 《九鼎》: 修仙 · 凡人流, no names from any novel.** `names.json`
  lists the names a world refuses, by book; the lint walks every string and
  every made scene (`not-playable: names 黄枫谷 (凡人修仙传)`).
- **Made worlds** (2026-09-15). Ling writes an outline in the template's
  shape (`templates/made-world.json`): card (`base: jiuding`), renamed words,
  ≤4 new creatures, one province of 4–8 places, the opening scene; `lintMadeWorld`
  checks it; it lives in `data/worlds/<id>/` and merges over its base. Verbs
  `build` · `worlds` · `travel` (the other save parked in `data/saves/`) ·
  `art` · `amend`. A made world plays only once every picture and its map are
  painted (`building`, `still-building`); a map is painted once by FLUX with
  the layout in the prompt, names laid on top by the page.
- **Made scenes** (2026-09-14). `templates/made-scene.json` is a worked
  example; `Make` lints a scene against the made limits (grants from the
  `branch` table only, no `set`/`value`/`key`/`game`/`offers`, 1–4 exits, ≤3 KB,
  ten a player); `Enter`/`Leave`; they live in the save (`state.made`).

## Content

### A chapter 【已建】

The game's data unit (not the book's 回): `chapter.json` (`id`, `opens`,
`province`, `gate`, `first_scene`, `title`, `summary`, and since 2026-09-28
`locks` — systems kept shut until a scene opens them — and `map` — what the
chapter opens of the map), `beats.md` (the one-page beat sheet), `scenes/*.json`.
Scenes carry `hui`, the book's 回 they play (rules/hui.mjs; the game says
卷/回, never 章 — 5b955c4). Built: `00-prologue` (27 scenes, 古一–古三),
`00-waimen` (21, 古四–古六), `00-zhuji` (6, 古七 + 古八 — one 回 until the 2026-10-07 split; 古七 h11 is 09-snow · 09-furnace · 09-year, 古八 h09 09-dabi · 09-qulao · 09-cliff, so 「第七回 · 完」 stands on 09-dabi: the winter, the furnace's
九转, the year as the book's four seasons — each exit a layer by `rise`, the last
`{layer: 9, full: true}`, in order by `needs.mark`, offered `once`, free of 体力 (主线, 2026-10-01) —
瞿老's last disciple, and the 筑基 on the cliff, `09-cliff`) and `01-ji` (7, 古九:
the two failed plans, the wedding, **冰夷's two dragons test him at `01-rise`** —
`foe-shuanglong`, a trial fought again at once — the seal, the first 鼎 with memory 1
and no breakthrough, 柳湾); both rebuilt from the book 2026-09-30 (his: 照这样重做冀州).
`02-yan` … `09-yu` (six scenes each) are **the old spine**, written before the book
(银月's old bell backstory), and wait for their 卷 (`juan` 2 … 9; 02-yan `coming`).
Nothing of 卷二 is told (2026-10-05); the wait reads 「卷二 · 即将开放」.

**未 · 序 and 卷一 · 通关** (Hanli, 2026-12-08: 「未来篇是否可以作为游戏的一部分, 可以没有小游戏, 但让玩家在游戏里读一下」 ·
「和其他游戏剧情一样」 · 「剧情走完后加一个, 恭喜通关的动画, 放烟花庆祝, 感谢玩家. 然后给个重新玩一遍的按钮? 或者把游戏厅直接给玩家?」 —
both). `01-wei` (3 scenes, w01, the book's 未来线/序.md verbatim) follows 古九 as story like every other 回: paged
scenes, no board, no 修为, no 鼎, no treasure grown (core.mjs, a side line's end); it walks 01-ji's map (`"map": "01-ji"`,
content.mjs loadChapters) and takes 古九's cap. A save that ended 古九 before it was played wakes into it on its next
Look (worlds.mjs wake). 古九's 「完」 stands on its first page; 「卷一 · 沉鼎 · 完」 on its last (hui.mjs juanEndOf, the
卷's last played 回), and tests/weixu.test.mjs locks that every
published entry of a played 卷 is a scene's. Then that 「完」 card is **「卷一 · 通关」** (rules/tongguan.mjs, Look's
`tongguan`; cards.js tongguanCard): ink fireworks (vermilion, ink, gold; still under reduced motion), the chapter's
`close.thanks` signed 小满 / Xiaoman, the run from the save (days, realm, fights won, beasts met, cards), and two gifts —
**重玩一遍** (one confirm, then the run kept as a named save 「卷一 · 通关 · 名字」 and Restart's `init`; never a plain
wipe) and **the 游戏厅**, opened to the player in its player mode (`tupu.html?…&player=1`: the 图谱's four views, the boards only — no
数值, records, 测试, 旧版, AI or seeded-save rows; dev-arcade.js still the one door). The unlock is `state.cleared`, carried across
`init` (rules.mjs, tongguan.mjs carryCleared), so a replay keeps it. The wait cards after it carry the same two buttons.

- **Opening dates are local** — `opens` refuses a chapter before its day
  (unset while building). **A realm gate** holds the player at the peak until
  the gated chapter; **the breakthrough** is an exit flag (`breakthrough:
  true`, refused `not-at-peak`), shown as the tribulation card.
- **Story gates** (rules/locks.mjs): a chapter's `locks` shut a system; its
  verb refuses `not-yet` with the chapter's line and Look carries nothing of
  it — no cultivation, errands or chores before the sect (story DESIGN).
  `locks` is a list of gates `{until, systems, say}` (one object still reads
  as one); what is shut is the union of the gates not yet reached, and a shut
  verb says its own gate's line. 卷一's prologue (Hanli, 2026-10-22 「ok」):
  **开府 opens on meeting 银月** (`00-yinyue`), the rest on 入门 (`00-waimen`);
  **2026-12-15:** tower-board hand seals are not offered while cultivation is locked; Look deals this gate to Mac and phone.
  between them the 事 chip holds the one open 一次 step alone, and the 灵石 a
  step pays are owed (`state.owed`) and land on the move the second gate opens.

### A scene 【已建】

A setup and its exits; each exit has plain words (`means`) Ling matches the
player's text against, and the rules that apply. `content.mjs` checks every
field. The fields:

| Field | Means |
|---|---|
| `place`, `setup` | Where; what Ling narrates on entry. `{name}` fills the world's hero (people.json `hero`: 沈小满 · Shen Xiaoman, by the text's language); `{兄姐}` (师兄), `{伴}` (阿禾) and the other `address` words are fixed; `{灵根}` the roots. |
| `cast`, `show`, `lines` | Who is present; cards Shown on entry; hand-written lines. |
| `story` · exit `story` | The book's passage for the beat (zh + en), played by the dialogue box; Ling is handed only what she is owed (`tell`, rules/tell.mjs, guide/tell.md). |
| `weather` · `_weather` | The story's sky here, one of rules/weather.mjs `KINDS` (clear · cloudy · fog · rain · snow · storm), tagged once where the scene's own text names it — `_weather` quotes the phrase. No field → the real weather. Never inferred at runtime. |
| `panel` | The scene card, in words: a 2–4 line `caption` under the place (no picture since 2026-09-29). |
| `people` · `her` | Who the people strip shows; 银月's form before she walks with the player. |
| (Look's `scene.meet`) | Derived, not written: the 图鉴 entries whose `first.scene` this is, while none was met before. |
| `offers`, `buttons` | Tasks set here; the exits shown as taps (the rest are found by typing). |
| exit `needs` / `take` / `grant` | What must be held or done; what it uses up; what it pays (never over its table's cap). |
| exit `key` | A riddle or a pool: the day's is one unseen, `choices` offered; a miss brings the `hint` and greys that answer; it never shuts; its ✕ stands from the first moment (Resolve `pass`: the way on, no reward). |
| exit `value` · `born` | A name the player gives on the page's card (none ships since the hero was fixed; a `gender` on it is refused); 生辰 → 灵根 (rules/roots.mjs, private, skippable). |
| exit `game`, `stamina`, `mark`, `ledger`, `set` | A board or fight the page witnesses; toil that costs 体力; a remembered choice; 恩仇簿 entries; state set. |
| exit `joins` · `sleeps` · `wakes` · `memory` | 银月 found, asleep in the token, woken; a colour memory granted (only from a 鼎). The book's sleep is hers to keep: she is out of the 木牌 otherwise only for a round of a board that declares `needs: "her"` — none ships since 画猜 and 本王考考你 went 2026-12-15 (rules/hergame.mjs). |
| exit `next` · `stay` · `ends` | Exactly one. |

The lint also refuses an unreachable scene, a chapter with no ending, a
string missing a language, a creature without its picture.

### Pacing and the economy 【已建】 (Hanli, 2026-10-15)

**Target: ~30 minutes a day, one 回 a week** (Genshin's rhythm). Why: the story is the reward;
a 回 should last, not be binged.

**修为 grows with the layer** (Hanli 2026-10-16: higher beasts and practice give more): what each thing pays at his level
is the curve in § Pay.

| | |
|---|---|
| Daily routine (~15–20 min) | 功课 · the 小游戏抽屉's one card (兽潮 · 切磋 · 妖兽出没 · 本王考考你 · the practice boards; 体力 the only limit, § 小游戏抽屉) · a pool's fights (a pool rests 10 min after 5 wins in a row) · the 秘境 (§ 秘境探险) |
| Story + its boards (~1 h a 回) | unlimited, at the player's pace, up to the 回's stage quest |
| A 回 | typical ≈4–7 days (古六 ≈7.4: thirteen scenes behind its quest), heavy ≈3–5, light ≈10–16 (体力 on) |
| 古一–古三 | fast — no quest; a first sitting or two |

- **The book's full text.** The box plays every passage whole, so reading takes about twice the 节本's time; the
  bands (tests/balance.test.mjs) are set for it.
- **兽潮 · 比武切磋 · 妖兽出没** — each a kind of the 小游戏抽屉 (§ 小游戏抽屉), dealt by the drawer alone, 体力 its only
  limit. Pay: the game's own, every round alike (§ Pay). 兽潮's first night is the errand `guan-shouchao`'s (no drawer).
  **妖兽出没**: 后山 · 上山路's two pools are plain map haunts outside a round (their own door 体力, the beast's rest); a
  drawer round walks him to the pool (`at`), and there the fight is the round's — one fight (the batch 1/1), its form the
  beast's kind (a card duel or a 守墙关 wave), its pay the duel's.
- **A pool at rest is the one wait left** (world.mjs poolWait): Look's `waits` lists it where he stands as `{ id, title,
  shut, wait_min }`, the line in the world's words (creatures.json `hunt.rest_say` or the pool's own); the tray draws it
  muted (cards.js trayCoolHtml): name, line, 「约 N 时辰后」/「约 N 刻后」, nothing to start.
- **One model for every number.** `worlds/jiuding/balance.json` holds the 层 thresholds, the pay
  tables, the fight-to-灵石 rate and the pools' rest; content.mjs
  (`withBalance`) lands them where the rules read them. `node tools/balance.mjs` plays a light, a
  typical and a heavy player (`model.players`: minutes, sittings, what each does daily) through 卷一
  day by day and prints days per 回; `--solve` solves T₁ (§ Pay); tests/balance.test.mjs holds the bands.
  The model plays 体力 on, as players have it.
  The model's minutes, reading speed and players are guesses — **balance changes are hand-played
  on the live page**.
- **修为 stage quest (阶段任务)** (rules/gates.mjs; ladder.json `caps.hui.<回>.gates`): the 回's next
  stage waits on 圆满 of the layer he holds — refused `stage` in the world's words; the 事 book
  shows it with progress, 下一步 and Ling point to the work that raises 修为; 银月 says her word
  when it fills. Only where he can walk away to earn it (never inside a beat's lock) — or, inside a sealed instance,
  where its own room hosts the work (practice boards; the lint holds it):
  古四 the 柴房 night @一层 · 古五 the 秘境's door @二层 and the 石室 @四层 · 古六 the 大比's eve @四层 · 古七 定风 @四层,
  the 沂水 night @五层, the autumn @六层 · 古八 腊八 @八层, 入秋 @九层. While a quest is ahead, grinding stops at
  the layer it asks (rules/cap.mjs heldBy; a gate is passed with its scene, or by a stay that marks it — 腊八). 古九
  has none. A scene passed is never gated again.
  **The 层 matches the book wherever it states one** (Hanli 2026-10-28: 「故事里是4层圆满, 游戏里保持一致」): a gate right
  before the beat, the layer earned by play there, the bar stepping with the text. 古五's 石室 (2026-10-31), two gates: wm-kaikai's
  way on (`sit`) on 三层圆满 right before 「第二天晌午，他冲开了第四层」, and wm-xiqi's (`draw`; the scene split off for 老蔫's climb
  and fall) on 四层圆满 right before 「第三天天快亮…再吸半天，第五层的门槛也许便摸得着了」 — the passages split word for word. Inside
  the 秘境 the 石室 hosts its two 主力 levels as practice (`shishi-lingqi` · `shishi-yinshen`), each gate says so in its own `say`,
  and a gated scene whose room hosts practice is waited in, never at its way in (gates.mjs entryGate · roomWorks). The rooms
  before it still have him at 二层, so 古五's cap holds there (`holds: [{layer: 2, until: 'wm-kaikai'}]`, rules/cap.mjs heldBy).
  The survey of every level 卷一 states (2026-10-31) found the rest matched by the gates already there (古四 一层 → wm-yan's 二层;
  the 秘境 door's 二层; 古六's 「四层了」; 古七 五 · 六 · 七层; 古八 七 · 八 · 九层圆满; the cliff's 筑基). Not gated: wm-baoming's 「二层巅峰」,
  which the cauldron drains in the same passage (二层 left empty) — a bar cannot be taken back. tools/balance.mjs plays a sealed
  instance on its own sources only.
  **Handed in** (2026-10-16, Hanli: 「七层圆满的任务大成了应该可以交任务拿奖励」): met, the row is 可交 with 交差 and
  pays balance.json `pay.stage` (60 灵石 — at 圆满 修为 cannot rise), once; then 已交. A quest behind him never
  handed in (crossed before stage quests paid, or walked through) is paid once on the next load, with a
  补发 row in the 事 book (rules/gates.mjs settleStages). The open row is never a layer he has passed.
- **The story never raises 修为 or 层** (Hanli, 2026-10-16: 「要让玩家去刷经验/修为等. 不要直接跳层」). No `rise`
  but 入门 (the 小周天, 零层 → 一层: 零层 holds no 修为, so nothing is skipped), no 修为 in a choice's grant, no
  `fill` to 圆满 (the 九转 lands 筑基小成, not its 圆满) — content.mjs lintEarned refuses them. Every rise the book
  had is a stage quest at that choice, or, inside a locked beat (第一路's 二层, 息壤's 四层), the next gate on asks
  that layer or more; `was_rise` keeps the old layer for the v8 migration. A choice's label names the beat,
  never a layer (「入秋」, not 「入秋 · 九层圆满」).
- **At 圆满, 修为 from fights and the 秘境 pays as 灵石** at `convert.rate`; it never spills into the
  next layer. The per-回 cap (§ 境界) still holds.
- **Where 修为 comes from:** 功课, fights (haunts, pools, 降妖/驯 errands), the
  秘境, pills, 闭关, the road's riddle/机缘, the story's grants and rises. **Chores pay
  灵石:** an errand declares `work` — `cultivation` (its core is a fight) or `labor` (the `labor`
  table: 修为 0, ≤20 灵石, maybe an item); the day's real-life pick pays 灵石 (`life`, ≤10), a 开府
  milestone 20 灵石. 闭关 is in the model: the typical and heavy players seclude 8 h a night (40 修为).
- **Every hand-in visibly gains 修为 or 灵石.** 零层's 功课 pays 5 灵石.
- **Old saves** keep their 层 and how full it stood (state v10 `paceLayer`, `thresholds_were` by
  version: a v8 save is read against the oldest ladder it was played on).

**格斗 in the story — every 大比 bout** 【已建】 (Hanli, 2026-10-28: 「故事里的战斗可以用格斗」; 2026-10-31): 古六's 宗门大比 is
bout after bout of 格斗 (games/fighter.js; doc/games.md § 格斗), each its own opponent painted frame by frame — 何七 (his 稳
emptied, the 喷嚏符 as the 符文) · 卢方 (the tallow on the rim, hook the stamp) · 秦雁 (made to stop, then 迎剑's edge and
palm) · 马小宝 (the beams no guard stops, then six at the edge, the last caught) · 祁长松 (the final, lost in the book: fought
through his 护体灵光 until the wind turns). Ids, pay and marks kept; 阿禾's 底册 and 相克 reach the bout as lines on its lead card by his
marks (look.mjs dealOf `hints`). His hands carry two 结印 spells beside the KOF four: I 飞剑 (a sword on the 结印's loop onto her)
and U 符文 (a talisman that binds her where it lies), each its cooldown and its number. The story's other person fights followed
(10-31): 邹青松's chase (the fire snakes no guard stops), the 腊八 final against 九层师兄 (one blade, one breath), 老井 on the
河滩 (the finger, the mirror's beam) — each painted, each its own stage; the beasts and gods stay 斗法.
Every one is a fight won on the foe's bar or at the edge, never by standing through moves (2026-12-21; games.md § 格斗).

**格斗 · his hand, one move a 回** 【已建 2026-12-11】 (Hanli 12-11: 「难度递进, 花样递进」; the series review
fighter-doufa.md § 4.2, step 2): core.js `ART_FROM` gives each move from the 回 whose text first names it, and a level's
`me.book` (else the 回 that opens its realm) says how far he has read — tests/fighter-arts.test.mjs holds both against the book.
古六 (the 讲堂): 火弹 · 绝 · 符 · 技 as before, and the 法 key (H; the phone's 法) — 冰锥 (法, or ↓← 拳: the fastest, water, thin — it never breaks a move she is in),
金刃 (→ 法, or ↓→ 腿: low along the boards, metal), 土墙 (↓ 法: stands 2.4 s, takes three of her shots or blades, swallows
water, breaks on wood or her 绝, and neither walks through it). 古七: 随风 (a fresh step toward her as her blade lands leads it
aside: nothing taken, she staggers), 禹步 (the back-step untouchable its first part, nine prints), 入隙 (while her committed
blow is out, or led aside by 随风, a 隙 shows on her and his blow lands × 3). 古八: 轻身 (W again in the air), 进退 (重拳 held
past 0.65 s and let go: every 气 into one guard-breaking strike). 古九: the eyes (her wind-up glows from its start; a counter
takes her last 340 ms of it; 随风's window longer). **相克 is one table** (scripts/wuxing.js: the book's ring, ×1.5 / ×0.75 —
斗法, 结印 and 格斗 read it, and a test fails on a second copy): two shots meeting, the overcome one goes and the other flies on
(冰锥 puts out 火; 火 curls 金刃 but is put out by 秦雁's 冰锥), unrelated ones and 马小宝's mirror light pass; his spells into a
root the book names (`foe.root`: 祁长松 土行). 法术试炼's beasts take their element from creatures.json. Phase 1: no new art —
the foes' shot pictures, a drawn wall, text calls. Step 3 【已建 2026-12-11】: the bot plays them (随风 in the window, 入隙 on her
隙, 相克 against her shots); 心魔六重 learns 随风 and 七重 入隙 (core.js v9 `ai.suifeng` · `ai.ruxi`: hers as his — her step in
called, his blow led aside, he staggers; his committed blow shows a 隙 on him, her blade × 2), each 重 strictly harder for the
human-like hand (60 seeds: 79 · 71 · 65 · 60 · 56 · 50 · 35 血, tests/xinmo.test.mjs). 接镜 counted only 马小宝's beams
(`outlast.of`) until 2026-12-21, when it became a fight won by knocking him down (games.md § 格斗, "Every bout is a fight");
he holds the mirror through a blow (`steady`): a forward flick and the 火 masher lose there.

**格斗's branch ladder** 【已建 2026-12-11】 (review § 4.4; Hanli: 「越往后, 花样越多, 难度越高」 · 「确保玩家筑基中, 不至于抽到
练气初的游戏」): outside the book's own fights a bout is one rung of a ladder dealt by his realm by the one series dealer (rules/
series.mjs levelFor). `series.fighter.lanes`: the 心魔 shadows (the 秘境 room, the drawer's 心魔) and the fellow disciples (切磋,
the 山门 — no longer 古六's fixed 秦雁) — a place deals its own lane only, a lane-less call is a fault. The disciples' rungs
(games.json, the 切磋 row; one `new` thing each): 中 何七's 喷嚏符 given back (`ai.fu`) · 卢方's 土墙 crowding the stage (`ai.wall`)
· 秦雁 on the 崖顶, 冰锥 three at a time (`ai.volley`); 大 腊八's middle three (existing pictures, `look.tint`: 郑川 靠脚, sweeps · 方守拙
靠数, poke poke thrust on a beat (`ai.beat`) · 吕焕 急了, hastier the longer he holds (`ai.tilt`)) · 秦雁 卫冕, the 雷符 she kept at
the 大比 (`ai.lei`) · 九层 金刃 + 土墙; 基小 祁师叔 筑了基, fists at 0.6 except through the 隙 (`foe.rules.ward`). Graded by
tools/series-grade.mjs (each new thing an art); tests/fighter-ladder.test.mjs holds the lanes, the floor, one new thing a rung, the
hand winning and the lazy hands losing each, and each band up costing more 血. Past 筑基中 the 切磋 lane has no rung: it sits out.
§ 4.3, in part 【已建 2026-12-11】: 阿禾 from hiding is one mechanism (`level.ally`, core.js allyStep): at its time she pins the
foe a beat and the light on him thins — 邹青松's 青藤 three times (第五回), 老井's 树根 once, 「就扯了那么一霎」, the 隙 his 入隙 takes
(第九回); 邹青松's 葫芦嘴 tell is his `foe_ice` line.
§ 4.3, the rest 【已建 2026-12-12】 (Hanli: 「主线跟原著一样，分支可以加」): the ground — three places that fight on their own side,
each a key of the level's `stage`, off unless written (core.js v10, "The ground"; tests/fighter-ground.test.mjs). 北风: 腊八's
first bout (第八回 ¶79), a story cell of its own before the final at 09-laba (`dabi-beifeng`, `laba-beifeng`): the 火行师兄 keeps
his ground and shoots (`ai.hold`); his fire caught by the 土墙 leaves smoke the wind carries into his eyes, each cough a half step
back, and doubled over at the edge (the bot's seventh cough, as the book's) he is pushed off — `win: 'push'`, the only clean way.
潭: 邹青松's 火遁 (`moves.dun`, no guard stops it, no blow breaks it) lands beside him and gathers its fire; down in the pond, a low
拳 puts it out (「一捧潭水」). 九宫: 老井's finger no guard stops (`poke.pierce`, a longer tell); 禹步 back through it breaks the willow
behind him and leaves the old man open. 心魔二重 · 四重 are branch slots of the shadows lane (levels.json `deal: series`, the slot
tasks titled 「… · 岔路」; tests/fighter-slots.test.mjs): the book plays no bout on either page — wm-mingpai ¶3 is the shaking after
the first kill, 09-shijie ¶1 a thought. Not yet: 09-cliff (Hanli's).

**切磋 · 演武场** 【已建】 (Hanli, 2026-10-28: 「宗门大比的剧情过后, 可以弄一个…比武切磋, 让用户玩格斗」): beside
兽潮, a plot the game alone has. After the 大比 beat (wm-jiaxin), a fellow disciple offers a bout of 格斗 (a sparring stage:
her 稳 emptied she yields; the incense out, the steadier wins) whenever the 小游戏抽屉 deals it (§ 小游戏抽屉). A bout
waiting — lost or put down — is the same bout however long. Bout n is a rung of 格斗's branch ladder (above; since 2026-12-11, in
place of the opponents, styles and climb): the lowest of his window not yet beaten, else one by the seed and n; a frame line by
the rung's `who` (who challenges, why). Pays a bout's 体力 × R × ★ × `board` (§ Pay), every bout alike. Rules:
rules/qiecuo.mjs; the knobs: tasks/world.json `qiecuo`; the opponents'
levels: games.json's 切磋 row (the 游戏厅's too).

**兽潮 — the tide at 沉鼎观** 【已建】 (Hanli, 2026-10-20: 「兽潮塔防可以作为游戏里才有的一个情节…在游戏里交代一下就好了」): a
plot the game alone has, never the book's. 银月 tells it once, on the first night's lead (every so
often the 九鼎 veins swell and draw the beasts down; the outer disciples man the wall). Rules: rules/shouchao.mjs;
the knobs: tasks/world.json `shouchao`, its day share balance.json `events.shouchao`; after the first night, dealt by the
小游戏抽屉 alone (§ 小游戏抽屉).
- **How a night ends** (Hanli 2026-12-01, at the last wave of 第24潮: 「最后没有结印打大妖的环节」): every night's last wave ends on a leader — the
  大妖 on the `boss` nights (from night 4, every third), a **头目** on the others (`shouchao.leader` { hp, threat }: the shares of the
  大妖's, the one place they are set), 结印 offered against it as against the 大妖 where a camera is, an ordinary night's pay and stars
  (only a 大妖's night pays as a boss). Decided once, `finaleOf` in rules/shouchao.mjs, handed to each kit's maker (`ask.boss`,
  `ask.leader`) and laid on a hand-made row or a stored level at dealing time (`withLeader`; their `sig` is untouched, so a save's
  `seen` reads the same). 守墙 and 撒豆布阵 make one (the 大妖 row × the shares, named 头目); 守家's is its gold-ringed elite since 11-02 (its own proven
  life); 撒豆冲关's run ends on its end beast every night, and from 筑基 it offers 结印 there (2026-12-21, below). A night is won without 结印, 头目 and all (tests/tide-finale.test.mjs).
- **When**: whenever the drawer deals it, wherever he stands, from 古四's 小周天 (wm-zhoutian, his first 灵力).
- **Cost and pay**: its minutes in 体力 (5, `tide`), the drawer round's (§ 小游戏抽屉). By stars: 1★ 修为 10 + 灵石 5 · 2★ 20 + 10 + an herb · 3★ 30 + 15 + an herb (修为 on the
  `haunt` table, layer-scaled, past the 回's mark as 灵石; 灵石 the small-game ranks). A night missed is never
  punished: the seniors hold, only its pay is gone.
- **Words**: no time of day (2026-10-26, the coordinator for Hanli): titled 「兽潮 · 第N潮」 / "tide N", done line
  「兽潮退回了山里，墙下只剩爪印。」, the rows' leads time-free.
- **Levels**: each night the next row of 守墙关's table (levels/shouqiang.json) with a `tide` number and no `story`,
  whose beasts are all of his 回 (creatures.json `hui`, book order); a won night moves on; a lost or put-down one (✕) comes again as it was — it is not counted, the night is dealt `once` (a loss ends it, as 切磋's bout does) so no replay in place is refused.
  Past the rows: the 主力 塔防 kits in turn (`rotation`), each its stored levels (levels/tide.json) then its maker's own.
  A row added later is played first. Rows now: 兽潮 1–3 (野猪 · 狰, 古四), 4 (犰狳, 古五), the 山门 (鬿雀 · 合窳, 古八).
- **By realm** 【已建 2026-12-06】 (Hanli: 「难度递进, 花样递进」 · 「按境界算吧」 · 「确保玩家筑基中, 不至于抽到练气初的游戏」): the nights
  climb by his realm phase, not by the nights held. `shouchao.phases` (tasks/world.json) is one rung a phase, 练气小成 to
  筑基大成, read in one place (rules/shouchao.mjs `tideRung`); below the first, the first; past the last, the last.
  - A rung's `tier` starts its band (to the next rung's). Every night he is dealt lies in it: a made night drawn in it, a
    stored level made in it (tools/tide-levels.mjs, 3–4 a rung), a hand-made row only up to its `upto` (rows 1–2 to
    练气小成, row 3 to 练气中成, row 4 to 练气大成 — each lighter than the aimed nights past it; the 山门 at every rung).
  - A rung brings each kit something, handed to its maker as `ask.phase` (the maker never decides it): 守墙关's talisman
    lines (剑·火 · +寒 · +雷, as the story's wall boards), places (山门 · 溪口 · 药园), mixed waves, the range line; 守家's 雷符
    (none · from wave 3 · from the start), a richer purse (more talismans, tougher beasts), overlapping waves, fewer posts; 撒豆布阵's powers
    by its level (1 · 4 · 7 · 11 · 14; 换命 at 14 is its last) and, at 筑基大成, a three-kind theme; 撒豆冲关's turning gates, lane hordes, falling rock,
    slam patterns 1–4, and at 筑基 the 拦路头目 and 结印 (below). The beasts still come by his 回.
  - Never a sure thing (Hanli 2026-12-06: 「太简单」): every made night and stored level is aimed at the kit's share of
    first plays (`phases.fair`, games/tide-fair.js aimAt, as the 秘境's 守关 rooms), so the human-like hand wins about 7–8
    in 10 at every rung (撒豆冲关's share falls rung by rung, 8 in 10 to 7½ over 练气, then 6 · 5½ · 5 over 筑基: one `difficulty` turned to the share would
    weigh alike at every rung); the tiers sit where the old count of nights had a player at that phase or above (about
    two nights a day, one 回 a week), so no phase is dealt lighter nights than before.
  - 撒豆冲关 at 筑基 【已建 2026-12-21】 (Hanli, of 第27潮: 「你看一下关卡号, 到筑基阶段了, 应该提高一下难度和花样. 现在太简单,
    要不要把结印加入?」). Three things, all on the 筑基 rungs only (练气's nights and the story's levels are as they were):
    - *Harder*: asked 62% · 55% · 50% of first plays (小成 · 中成 · 大成), measured without 结印; each stored level is held within
      6 points of it on 200 plays (`shareBand`, games/tide-fair.js). Measured by `node tools/tide-prove-sadou.mjs rungs`.
    - *拦路头目* (`split`): one great beast mid-road, its mouth red on the stones, a gold line to run at it. A crowd lined up
      with it parts round it whole; off the line it loses up to 7 in 10 of those under the mouth. Chosen over 五行 gates: one
      big beast and one drag read at a glance on a phone, where a gate's element is a small mark, and the ladder has those already.
    - *结印* (`seal`: 飞剑 · 火弹 · 两印火蛋): offered on a clear stretch before the end beast (nothing to steer round) and in the
      fight, one cast a run. It comes down on the soldiers: each blow counts double until the charm is spent (its power × 12%
      of the beast's life, at most 30%). Never needed; no camera, no dock. It lifts the human-like hand to about 2 in 3, under what 练气 asks.
    Tests: tests/sadou-foundation.test.mjs.
  - Locks: tests/shouchao-phases.test.mjs — rungs rising and each bringing every kit something; every phase on a rung no
    lower than the phase below; every night tonight() deals in its band; each kit's typical load never easing back rung
    over rung (TOL 10%, as the story's boards; against the rungs asked no easier a share), the human-like hand winning 6–9 in 10 (never a sure thing; a rung asked its own lower share, near that), a player who
    never moves losing (撒豆冲关's maker re-rolls a night its idle player wins).
  - A lost night comes again as it was while his phase stands; a save from before keeps its `seen`, `won` and turn
    counts, and is dealt its phase's nights from the next one (a save past the old ceiling may get lighter nights than
    before at 练气). The 秘境's 守关 rooms ask the makers without `phase`, as before.

### Pay — fixed numbers by the formula 【已建 2026-11-02】

Hanli 2026-11-02, on 1022 修为 in 68 minutes (1.5 layers at 练气四层): 「不要按照百分比给.... 给太多了」, then 「我是说参考百分比的
数值. 不能直接给百分比」; the formula, 「这套公式基本可以, 先记下来, 以后在调整吧」. **Nothing pays a share of the layer at
runtime; % of the layer and minutes of play stay only as the reference tools/numbers.mjs prints.** (rules/playpay.mjs; balance.json `master.xiuwei` → `play_pay.xiuwei`, derived by `node tools/numbers.mjs --apply`.)

- **2026-11-10 — Hanli:** 「把小游戏奖励修为提高到1.5呗, 加快一点升级速度」: small games and one-game story steps ×1.5; beast fights, chores, 闭关, pills and authored gains unchanged.
- **2026-11-10 — Hanli:** 「如果一段剧情+小游戏是修炼相关的, 那么这一段剧情+小游戏结束后要能获得修为奖励」, then 「入门前不发，冲完三关给一份」.
  A scene marked `cultivation: true` (its `_cultivation` quotes the line; 17 in 卷一) is a stretch: left by an exit with no 修为 paid
  in it (no board, or its board skipped), it pays one story step at the layer after the exit's rise (rules/cultivation.mjs);
  a board, a told gain or a story step already paid it — never twice. Its 所得 shows the stretch's whole 修为 once; 零层 pays 0.
  Hanli: 「满了后的下一场剧情是突破」 — a held full bar receives and shows no cultivation floor.
- **Levels.** Each 层 is one level (零层 0, pays none), past 练气 too (筑基一层 L10 … 九层 L18, 结丹九层 L27; levelOf). A realm up: ×`sittings.realm` 1.3 to S and ×`rate.realm` 1.2 to R.
- **The curve (2026-11-10, batch 1; tools/master.mjs curveOf).** L = realm × 9 + 层, 81 levels. **修为 per 体力** R(L) =
  2 × 1.05^(L−1) × 1.2^realm; **hours** T(L) = T₁ × 1.015^(L−1); **need** need(L) = R(L) × mix × 60 × T(L), mix =
  `board` × games.time ÷ games.share. T₁ is solved (tools/balance.mjs --solve: every 回 the curve moves `inset` under its own
  band's top), never picked. The ladder's thresholds are this curve. Values today: status.md § numbers system.
- **Reward** = R(content level) × 体力 cost × difficulty (normal 1 · elite 1.5 · boss/副本 2) × ★ (0.6 · 0.8 · 1.0) × level
  gap (−15% a level he stands above it, floor 20%; +10% a level below, cap +30%) × 灵根 · 签 ×1.2 · 宜 ×1.3 (core.mjs
  amountsOf), × the realm's `pay` (ladder.json, 元婴 ×2 up).
  A small game's play × `board`, a card fight's × `fight` (5 and 5: the games carry ~60% of a 练气 layer). At 练气一层: a board (3 体力) 30, a fight (2) 20, a story step 30.
- **A won replay pays as the first win** (Hanli 12-09: 「剧情关也进抽屉. 没有重玩的限制了, 删掉吧.」): no falling share by the
  day's count (the old `play_pay.replay` 100 · 50 · 10%, the events' `full`), no first-clear extra (+50% 修为, the rank's 灵石,
  考考你's 1 灵石 repeat). Every board's win pays its play pay alone — its minutes' 修为 × ★, its kind's 灵石 × ★
  (playpay.mjs playGrant) — the story's, a practice board's, a drawer round's alike; a story board's own `grant` is the story's,
  paid once with the story. A pool's beast, 兽潮, 切磋 pay every win alike. 体力 is the one limit; 修为 still stops at the 回's
  gate (rules/cap.mjs). The curve re-solved on it (`tools/balance.mjs --solve`): T₁ 0.975 → 0.858 h, 练气 need(1) 590 → 510,
  卷一 typical 48.9 → 46.9 days; every typical band and the 2-day wait hold; 古五's light player (7.7 days) is allowed from 7.5
  (balance.json model.bands._except). tests/drawer-story.test.mjs holds it (four wins of each kind in a day pay alike).
- **Content level** is his own unless the thing declares `level` (a task, a grant): place `tier` (0–2) is too coarse to be a
  level and beasts carry none, so routine play stands at his level (gap 1); none is assigned by hand yet.
- **No 体力 of its own**, priced in 体力-units at the same R (`master.xiuwei.units`): 人间功课 a day 10, a week 20, a month 30; a night's 闭关 10 (20 at 练气一层);
  an errand's work its 5 minutes. A pill is its 转's nights of 闭关 (× the night's units), so 「抵N日打坐」 holds at every
  layer; what the book authors is a size in `units` (the master's one `told` aside). 切磋 a bout's 体力 × R × ★ × `board`;
  修为 past the cap → 灵石 for every source (Hanli 2026-11-12: share × I ÷ (R × board), 0.25 a 修为; rules/cap.mjs landProgress).
- **The story's 圆满 gates** (agent's pick, Hanli approved 2026-11-02 「可以, 按你说的做」): fixed pay made each gate days of
  grinding (第五回 ~40 typical days). A `gate` lump (`grant: {table: 'gate', progress}`, balance.json `pay.gate`) on the way
  into each gate scene — the only 修为 the story grants (content.mjs lintEarned): each gate is about one to two days at his pace, every 回 in its band. Values and
  model days in status.md.
- Open (status.md): above 筑基 the formula's S grows fast (a 结丹 step ≈ 62 sittings) while the ladder's need and the
  realms' `pay` do not follow it; retuned with 卷二.

### 数值系统 — one validator, then a master table 【phase 1 · phase 2 已建】 (Hanli, 2026-10-27)

Hanli: 「所有物品, 任务的数值请写一个工具进行校验 … 全局校验游戏数值, 平衡战斗力, 游戏难易, 时长的. 以后我们调整难度,
进度可以统一调整, 不必单个物品调.」 The trigger was the 九转聚气丹's card: a fixed +60 while 练气一层 asks 470, and
「坊市的聚气丹抵半日打坐；它抵三日」 that nothing checked.

**Phase 1 (built): `node tools/numbers.mjs`.** It reads every number the way the rules read it, and changes none.
- **The pay comes from the rules themselves.** The tool sets a save at each layer and asks `paysOf`, `playGrant`,
  `errandGrant` and `chorePlay` what that layer pays, so the units follow any change to the pay rules.
- **The units:**
  - 修为: a share of the layer where he meets the thing, and the minutes of board play it equals there;
  - 灵石: minutes of the typical player's income, and the 回 by which he has earned a shelf's price;
  - a fight: the lookahead bot's win rate against its band (tools/story-fights.mjs);
  - time: the hours a layer asks, by the play rule (games pay 60% of the 修为 over 35% of the time), with and
    without a daily 功课, against the target, plus the model players' days per 回 and per layer.
- **Where a thing is met:**
  - a 回 holds him on its stage quest's layer, else on its cap's;
  - an item's first 回 is the earliest of a scene's grant, an errand, a board's gift, a shop on that 回's map, the
    开炉 pools, or a 秘境 run's loot;
  - 零层 pays nothing, so anything met there is weighed at 一层.
- **Text checks:** a 「抵N日」 claim is checked against N nights of 闭关 at that layer, as the rules pay a night; the
  table of patterns is in the tool. Because 闭关 grows with the layer, the check is repeated on every layer.
- **Outputs:**
  - `--write` writes worlds/jiuding/levels/numbers.json for the 游戏厅's 数值 page (arcade-numbers.html?dev=1): the red
    list, four curves, and a table per source;
  - `--check` fails on hard errors only (a NaN, a negative, a price with no item, a buy-back over the price, a layer
    under the one below), and tests/numbers.test.mjs runs it;
  - the red list never fails a push;
  - the pace targets are read from balance.json `play_pay.hours` and `play_pay.games`, added with the percentage pay on
    2026-10-27; the fight bands and the red-list limits are `TARGET` and `LIMITS` in the tool until phase 2.

**Phase 2 (built 2026-10-27, Hanli 「数值系统继续做吧」): `balance.json` `master`, everything else derived.**
- **The knobs** (`master`; tools/master.mjs reads them):
  - `lines.gu` — a line is a ladder of its own (古 · 今 · 未来 each their own 修为 and realms, Hanli 10-27). 古 and 今
    are built (`lines.jin`, 2026-10-28: its own `need`, `hours` and `games`, below § each line its own 修为); 未来 gets a
    row of its own, with its own pace, when its pay is built.
    - `need` and `time`: the curve above — need(L) = R(L) × mix × 60 × T(L), T₁ solved.
    - `games` 60% over 35% · `errand` 15% over 10% · `chore` (人间功课, 古-line income — Hanli 「算古线吧」) a day's 10%, a
      week's 20% · `seclusion.night` a night's 闭关 = 10% of the layer · `pills` 一转 5% · 三转 15% · 九转 30% of the layer, ¼ a realm past its 阶.
  - `difficulty`: the fight bands (story 30–62%, pool 25–68%) and the bot's slack.
  - `economy`: `income` 3 灵石 a minute; a 修为 pill costs 5 minutes of income per 1% (聚气丹 75); gear 8 · 7 · 8 minutes a
    point (法器 · 法衣 · 佩); a shop buys back a third; `convert` 灵石 per 修为 past the mark, read at 练气一层, so the same
    at every layer.
- **Overrides**: `overrides` rows `{path, value, why}` (today the 妖丹's two-thirds buy-back), laid on last and listed.
- **`node tools/numbers.mjs --apply`** prints what the knobs make against balance.json (the fit, then the rows); `--write`
  writes it and runs the model, the red list and numbers.json again. tests/numbers.test.mjs holds the dry run empty, so
  no derived number is hand-set.
- **Texts that state an amount**: a pill's card says what lands at his layer (「服下：修为 +N」, errands.mjs itemBrief);
  「抵半日打坐」 · 「抵三日」 are ratios that now hold at every layer (a pill and a night are both shares), and the test
  holds each at every 练气 layer.
- **The gate rule** (Hanli 10-27, at 古五's 渡口: 「渡口前应该让玩家接近2层圆满」): a 修为 gate never keeps him where there
  is little to do — the grind belongs in the content before it (the share gates and 连环差事 steps break the waits,
  tests/pacing.test.mjs). Every gate is on the red list where its wait — the 修为 still owed on arrival ÷ a minute of what is reachable
  there — passes `LIMITS.gate_wait` (40 min), with what is reachable listed. The fit never makes a layer dearer than the
  curve: a 回 short of its band (古七, 4.5 days) is short on its book, and dearer layers would only lengthen its gates.
- **The model**: the story's boards pay their play pay on the way (`model.story_stars`), as the rules do.
- **Old saves** (state v13): the 层 kept, the bar and its stretch as full as they stood (ladder.json `thresholds_were["13"]`).

### 境界 in the game 【已建】 · each line its own 修为 【今 已建 2026-10-28; 未来 待建】 (Hanli, 2026-10-27)

**Each line has its own 修为 and ladder** (story `宇宙.md` § 三条线，各自一套修为与境界). 古, 今 and 未来 don't advance together, so one bar can't line up across them.
- Every line has nine realms under its own names:
  - 古: 练气…渡劫;
  - 今: 新生 · 立身 · 成器 · 立业 · 通达 · 担当 · 有容 · 知命 · 从心;
  - 未来: 应物…无上.
- Thresholds fit each line's own play time, and each line starts from zero.
- Its boards and errands pay its own 修为. The 今 boards stop paying nothing.
- The top bar keeps the character's name and that line's realm.
- **Levels never repeat across lines; a game is one series** 【夺路 · 五子棋 · 残局 · 华容道 · 拼图 · 捉虫 · 柴房 · 太鼓 · 抚琴 · 心魔 已建 2026-12-06 (洛书's 4–1 ladder too, taken off 2026-12-12: no series now, below); 兽潮's 塔防 nights by their own rungs 已建 2026-12-06 (§ 兽潮 · By realm); 守家's branch ladder 已建 2026-12-11, replaced 2026-12-14 by fixed levels in the book's order (§ 小游戏 · the main line and its side paths, phase 4); 守墙关's and 撒豆布阵's branch ladders and 撒豆冲关's series 已建 2026-12-11 (same §); 残局's fifteen pattern levels 已建 2026-12-12, its sixteenth, 守和 · 七星聚会, 已建 2026-12-13 (§ 小游戏 · 象棋残局); 五子棋's phase 2 — its rules as elements, graded by the hands' measure — 已建 2026-12-12 (§ 小游戏 · 五子棋); 华容道's rules a phase (phase 2) 已建 2026-12-12 (§ 小游戏 · the main line and its side paths); the 游戏厅's other 塔防 ladders 待建】 (Hanli 2026-12-06: 「越往后, 花样越多, 难度越高」 · 「难度可以设置个等级…根据玩家等级抽取相应难度小游戏关卡」 · 「按境界算吧」 · 「确保玩家筑基中, 不至于抽到练气初的游戏」).
  - A game's levels are ONE ladder across every place it is met (games.json `series`). Each level carries a `grade` on the realm phases (练气零层 · 练气小成 · 中成 · 大成 · 筑基小成 …; state.mjs `phaseScale`) and a `score`, written by `tools/series-grade.mjs`, never by hand.
  - Grade = the higher of the phase where the story first shows the level's newest element, and its pressure phase (its score against the story's own boards: each phase's anchor is the lowest score the story deals there).
  - A game the story meets too seldom to anchor (五子棋 once, 象棋 never) declares its anchors: `bands`, phase → least score, the one number per phase set by hand. Every story board of the game must still grade at or below its own scene; one that plays the page's own default (接雨 · 十七个盆) is shown, not held; a 砸寨 story yard is scored by its bundle level's numbers.
  - The series `knob` (五子棋 · 残局 · 华容道 · 拼图: each value a level, `knobDeal` the one translation) and `teach: "levels"` (`ownTaught`) went with those games, 2026-12-16: nothing reads them. 砸寨's 柴房 yards copy their numbers from the bundle's levels.json, locked.
  - Scores: things a second (夺路) · the hands' measured losses in a hundred (五子棋, tools/wuziqi-sweep.json; a clock adds a declared step) · mate in N · fewest moves · rung · leaks to catch a second (捉虫) · weasels × blocks ÷ stones (柴房) · marks a second (太鼓) · judgements a second, a held tile twice (抚琴) · herbs to pair × (1 + half a rule each) (炼丹) · the shadow's arts × 250 ÷ his `react` (心魔); tools/series-grade.mjs documents each.  - 太鼓 is graded by the story (its five boards anchor 练气零层 … 筑基小成; its marks 咚 · 咔 · 大咚 · roll · 大咔 · balloon are its elements, read off the chart's characters), three levels a phase; 四击头 · 庙会鼓 · 急急风 had copied the story's strips note for note and are charted anew under the same ids, and no two levels of a series may play alike (tests/series.test.mjs). 抚琴 declares bands (the story meets it at two phases): 茉莉花 · 送别 and two tunes written for it (溪山, 竹影 in 3/4), slow taps up to fast holds.
  - 心魔 (the 秘境's room, and the 小游戏抽屉's `xinmo` kind) is `series.fighter` held to its room (`rows`: 切磋 and 山门's 秦雁 keep their own bouts) with `story: false` (the story's bouts are other foes under other rules: they neither anchor nor are held). Seven shadows, one a phase 练气零层 … 筑基大成: the first only fists and slow eyes, each next more arts and a quicker eye, the old `xinmo` the 筑基小成 one (kept for a run already dealt it). The 秘境's per-重 level cells are gone for 心魔 · 太鼓 · 抚琴 as for the rest; a 重 only raises the floor, so 重 1–5 (one door) deal alike at one phase — locked instead: every phase dealt its own shadow, each door at its own phase a different one.
  - 调息 (气走经脉) is no series (Hanli 2026-12-09: 「先只保留2个把」): two levels, each its story board's own — 洗髓 (古二, `sleep-xisui`) and 恬惔虚无 (古八, `shijie-tiandan`); a save holding a level since removed lets it go (state.mjs fitWorld). It and 夺路 are one type, 躲避障碍 (`mechanic`); its boards keep their own minutes (balance.json `game_minutes.qimai`).
  - 洛书 is no series 【已建 2026-12-12】 (Hanli 2026-12-12: 「都同意, 按你建议做」, review ~/.cache/linggen-tasks/smallgames-review/luoshu.md § 4.1 (A)): the 九宫 is in the book's line twice, each a story board's own deal — 二试 (古三, `gate-luoshu`) and 水底九宫锁 (古九); no ladder (the 3×3 has eight solutions, one square turned, so fewer givens was never harder), no daily board, no 奇遇, no 藏经阁 时辰 (理书 deals 拼图 and 华容道). A save holding the old daily board or a 奇遇 roll lets it go (state.mjs fitWorld: a task the world no longer has); one it won stays done. tests/game-luoshu.test.mjs fails on a third place.
    - 二试 as the book plays it 【已建 2026-12-12】 (三:127–145; tasks/world.json `gate-luoshu` `deal`): 二 and 四 never given (「二四为肩」 is his to set); 一炷香 counted in stones set or lifted (kit/incense.js parOf: 20 for the five blanks) — out unwon, only 重来; the steward's rule, then 石蛋's 「吞了，就不算错」 as it burns; 葛六's fingers on the wall the decoy — copying them lays the square at once, graded `copied` (his own `own`): 00-luoshu forks on the grade — its `copied` branch sets the mark `ma-gezi` (a 恩 owed the 马家 in the 恩仇簿, `masan`; the steward's 「这个为什么，是你自己的。那两个肩膀，不是。」) where his own square takes `pass`. The board stands before ¶8 (葛六's fingers) now, which opens `pass`. The debt is called in by 孙二狗's 差事 (D-2, 〔两清〕 at 外门: the 恩 marked repaid); no scene calls it in yet.
    - 水底九宫锁 【已建 2026-12-12】 (九:467–487; `shuidi-jiugong`, at 01-deep's end, after the slab — the 「一口气」 dash is 01-qianshui's, just before): in the dark, the stones by their dots, no numerals and no sums, nothing given; one held breath by the clock (75 s; out, he chokes — only 重来) and the heart (`luan`) climbing faster as it runs low; the middle is the ninth, and while the heart is unsteady the slab pushes the five back and the heart jumps; held, 「闭眼 · 听心」 slows it; steady, the five goes in and the nine light from the middle out, a ring. Drawn by code, no picture (games/luoshu.js `deep`). The seal exit's riddle 「居中者何？」 and its passage still follow the board, and the passage alone tells the stone going in, the ring and the cold breaking (review 2026-12-12: one telling, not two): the board's lines are cues, never the book's, and it ends on 「九块石头，都在格子里了。」 (tests/game-luoshu.test.mjs). Won, the board leaves the riddle standing for him to answer: a way on that asks one is never tapped for him (lingjing.js winExit). On a phone (375×812, the story page) 二试's decoy and its button and 水底's 「闭眼 · 听心」 show unscrolled, zh and en.
  - Rhythm and action games, phase 1 【已建 2026-12-12】 (Hanli 2026-12-10 UDXyt3qpYM: each series fits the book and is fun; the ladder rule 2twCTObqyI: each rung one new thing, never a step back after a story board; IKXbxODyhy: the main line is the book, a branch game sits at the book's place with its beasts and people and may invent what happens). No new art. 抚琴: every level says its `new`, the two story boards hold keys, 纸雀儿 plays 竹影 above 一片叶子 (doc/games.md § 抚琴). 太鼓: its ladder is dealt by the story's boards and the 秘境's 古乐 room (井台挑水 and 丹房碾药, 观里的事's, were deleted 2026-12-16). 捉虫: twelve rungs, seven Whac-A-Mole turns (games.md § 捉虫). 炼丹: six rungs, a series of its own (games.md § 炼丹). 砸寨 柴房: ten rungs and a top of five layouts, one new thing each (games.md § 砸寨 · 柴房); graded by `room`, the share of pulls whose flight reaches the pile hiding each weasel (tools/zhazhai/bot.mjs windowOf, measured at bundle build), and no lower than the story's first throw of its ammo. 砸寨 讲堂 · 草人 (2026-12-13, row 614XRqwZkK: the 讲堂's own lane — 木藤 · 土墙 and eleven levels) was deleted 2026-12-16 with its board and 观里的事: no place dealt it.
  - A scene's phase is the cap's grind at that scene (rules/cap.mjs) — finer than the 回's cap, which in 古五 sits two 层 above where the book holds him.
  - The score for 夺路 is things a second (`len` beats at `bpm`). The human-like bot's death share was measured first; it does not track difficulty (0 deaths on 最后一罚, 9 in 10 on 吸四吐六).
  - One dealer, `rules/series.mjs levelFor`. A story board plays its own level. Every other place — the daily boards, 奇遇【已删 2026-12-16】, 观里的事【已删 2026-12-16】 (讲堂早课's 草人 rungs went with it, 2026-12-16), a 秘境 room — deals from his phase or the one below; a 秘境 重 only raises that floor, to the phase where the 重 opens. Never above, never lower, never an element the story has not shown him yet. The realm number Look once handed every board (tasks.mjs `gameLevel`) and 残局's own ladder (`deal.depths`, solving past his realm) are gone.
  - Unplayed levels first (his own phase, then the lowest score); once all are played, one a day without repeats (climb.mjs `topLv`). An empty window means the board sits out of the draw, never an easier level; a board handed nothing refuses to open, one line (games/mount.js `dealtNothing`, asked by the story page and the phone). Story wins count as played; an old `climb.<game>` carries over (`climb_were`, fitWorld).
  - Locks: tests/series.test.mjs, generic over the registry. A new series joins by its registry row and the grades the tool writes. `rules/climb.mjs` still climbs the games not yet in a series (the 秘境 rerun's 守家); 撒豆冲关 left it for its series 【已建 2026-12-11】 (§ 小游戏 · the main line and its side paths); 兽潮's nights climb by realm on their own rungs (§ 兽潮).
  - Where a series sits out (`node tools/series-grade.mjs`): 筑基大成 for 夺路 · 捉虫 · 太鼓 (no level graded 筑基中成–大成; 太鼓's story anchors stop at 筑基小成; a 秘境 room also sits out where no level is graded his own phase and the 重's floor is at it). New levels or a knob step would fill them.
- **Items and cards** are per line.
- 人间功课 pays the 古 line's 修为 (Hanli, 2026-10-27: 「算古线吧」), the main line.
- **Built for 今 (2026-10-28, Hanli 「今线修为可以开始做了」; rules/lines.mjs):**
  - `ladder.json` `lines.jin`: its hero (`jin-shenmang`, 沈芒) and nine realms — 新生 九层 from 一层 (no 零层: no story
    lifts it), three steps (小成 · 中成 · 大成) a realm above, with 古's `phases` and `full` words. Tier ids are the line's
    own (`xinsheng` …), so `layers` and `play_pay.hours` key them beside 古's. No caps, no stage gates, no throw yet.
  - The save: the 古 stays the save's own `tier` · `step` · `progress` · `stretch` (no old save moves); 今 is
    `lines.jin {tier, step, progress, stretch?}`, from zero (state v14; fitWorld fills a line never held, and starts over
    one on a tier the line lost).
  - Pay: every 今 board (one shown or offered on a 今 scene, wherever it is replayed) pays the 今 its minutes by the same
    share of the layer as 古's (playpay.mjs playGrant on the 今 ladder), never 灵石, never the roots' speed or a cap. The
    古's story locks are the 古's: 沈芒's line counts from 今 · 一's first board, before 入门.
  - Look: `tier` · `progress` · `next` stay the 古's; `lines.jin` carries the 今's (hero, tier, progress, next). The strip
    (stage.mjs `barOf`, FURNITURE `line`) reads 「沈芒 新生一层 · 修为 x/y」 on a 今 scene. A 今 rise is one plain fact on the
    page (新生一层 → 新生二层): no seal, no rays, no 银月 (she is away). The 主页 and its gate bar stand on the 古 only.
  - Numbers: `master.lines.jin` (新生一层 300, the curve 1 h +0.25 h; `games` share 1 over time 0.5 — boards are the 今's
    whole 修为), fitted by tools/master.mjs `fitLine` so a reader who plays every 今 board of 卷一 at the model's ★ ends
    1.4 layers up (新生二层, four tenths); the numbers report's 今 column (`lines.jin`) shows where each 今 回 leaves him.
  - The phone runs the same rules; it shows no realm bar (its 主页 card reads `home.gate`, which never stands on a 今).
- **Design only (今 has no fights or shops yet):** items and cards per line — a line's bag, cards and shops its own; and a
  breakthrough between 今 realms (新生 → 立身) is not built: at 新生九层 the bar fills and waits.

The world's nine realms and their names are story DESIGN § 道统 (补丁①).
`ladder.json` says 合道 (Union with the Dao) · 归真 (Return to Truth) since
2026-09-30; the ids stay `body` · `maha` and names derive from ids, so saves
need no migration. 地仙 · 天仙 after 渡劫 is content for after the finale.

- **练气 in nine 层, every realm above it in three steps** (Hanli,
  2026-10-09; the stage words are the Daoist 小成/中成/大成 of 《钟吕传道集》,
  replacing 初期/中期/后期): 练气 has 一层 … 九层, and `phases` names them three
  by three — 一至三层 小成, 四至六层 中成, 七至九层 大成 (state.mjs `phaseName`:
  练气四层 is 练气中成; Look's `tier.phase`). 筑基 and every realm past it have
  no 层: their three steps are 小成, 中成, 大成 themselves (筑基中成).
  `full` is **圆满**, the full point of any step (`fullName`: 练气二层圆满,
  筑基中成圆满, 筑基大成圆满) — nothing more goes in until the next step; Look's
  `tier.name` says it whenever the step is full (`realmName`: held at a cap
  or the realm's top). Only the realm's last step at 圆满 is tried for a
  breakthrough, and its short form (`peakName`: 筑基圆满, 练气圆满) is the word
  the cauldron's gate and the breakthrough's `from` use (「鼎气要结丹圆满」,
  筑基圆满 → 结丹小成). Was 大圆满 until 2026-10-09 (a Tibetan Buddhist term).
  巅峰 is the spoken word for the same point (外门's 「九层巅峰」, 小满's
  「二层巅峰」) and never appears in a table. The ladder's history, all carried
  exactly in saves: past 练气 three steps until 2026-10-03; nine 层 from then
  (save v6, `threeToNine`, each old step split into three 层 summing to it);
  three steps again since 2026-10-09, with the pre-10-03 thresholds (save v7:
  `migrate` marks `ladder9`, `fitWorld` runs `nineToThree` — 层 1–3 → 小成,
  4–6 → 中成, 7–9 → 大成, the 修为 of the 层 already passed in that step, from
  `ladder.json → layers_were`, added to what it held; 结丹一层 · 222 is
  结丹小成 · 222, 筑基九层 filled is 筑基圆满). A v5 save is already on three
  steps and is never marked `ladder9`.
- **Nine 层 to count, three 段 to read, past 练气** (Hanli approved 2026-11-02:
  「以后可以仍然按层数算1-3=小成, 4-6=中, 7-9=大」 · 「9层用于计算, 小, 中, 大成用于显示」 ·
  「练气的UI不改了, 保持现在这样吧. 筑基以后再分3段UI吧」). Every realm past 练气 has nine 层
  again (`steps`, one threshold each, the master table's: balance.json `layers`, tools/master.mjs
  reads the step count from the ladder; each 段 asks what its step asked on three — `stagesSplit`, below) and `display: "stages"`: 一至三层 小成, 四至六层 中成,
  七至九层 大成 (`phases`, ids `stage_ids` xiao · zhong · da; state.mjs `stageOf`). Every name of a
  step reads the realm and the 段 — 「筑基 · 中成」, "Foundation Establishment · Middle Attainment"
  (`stepName`; `phaseName` the same) — so Ling, the 事 book, the gates and the breakthrough's `to`
  (「结丹 · 小成」) say the 段, never the 层; 圆满 only on the 段's last 层 filled (「筑基 · 小成圆满」 at
  三层; `fullName`), the realm's 圆满 (`peakName` 筑基圆满) as before. Look adds, on 筑基 and above
  only, `tier.realm`, `tier.duan` {id, name, at (the 层's place in the 段, 1–3), marks (its three
  thresholds), trial?} and `tier.layer` (「第四层」, the tooltip's): the strip's three-segment bar
  (stage.mjs duanOf, 47879a65) — 练气's Look, bar and names are unchanged (「练气四层」). A 层 inside a
  段 is the bar's: a pay's `levels` drops a step whose name does not move, and the rise seal fires on
  a 段 change only. **The bar spans the 段** (Hanli 2026-11-25: 「按段吧」): fill and number are the 段's 修为 so far over its three 层 together (state.mjs `stageBar`, Look's `tier.duan.bar`), reset only at the next 段; held at the cap it adds one line, 「卷一至此·余修为化灵石」. **The 段 trial**: the step into 四层 and into 七层 is a light throw, no pill
  (ladder.json `breakthrough.duan`: base 75 + the realm throw's 体力 · 闭关 · 银月 · 五行 rows,
  floor/cap shared), thrown by the pay that carries him over the 段's last 层 (core.mjs pay's door,
  rules/breakthrough.mjs `duanPass`/`duanTried`, seeded as the realm throw); a failure costs only
  the hour (`cooldown_hours` 1): the 层 stays full (the rest of that pay 灵石, 2026-11-12), and the next pay
  after the hour throws a new die. Look's `tier.duan.trial` gives the chance on the 段's last 层
  (`again_at` while it cools); a pay's result carries `duan`. A load never steps through a 段 door
  (cap.mjs settleHeld). 九层圆满 into the next realm is the realm throw, unchanged; 练气 has no 段
  trial. The caps' 筑基 is 三层 (h09's `story`, h10): 古九 grinds the whole of 小成. Old saves (v15,
  `stagesCarry`): every older carry runs on the three-step ladder it was written for (`ladderOf14`,
  `thresholds_were["14"]`), then step k is 段 k and the 修为 it held walks through the 段's 层 to the
  same point of it (小成 · 0 is 一层 · 0, 655 of 1310 is 二层 · 255, 筑基圆满 is 九层圆满, waiting at the
  cliff still), the stretch shared over the 层 by size. **The pace is kept** (the coordinator's call,
  Hanli delegated 2026-11-02: nine 层 are a way of counting, 「not a 4× grind」): each 段 asks exactly
  what its step asked on three (balance.json `master.lines.gu._need_stages`, `need.stage_split` 1.1;
  tools/master.mjs `stagesSplit`: 筑基 400 · 440 · 470 | 440 · 480 · 520 | 480 · 530 · 570, 4,330 in all;
  古九's grind to 三层 1,310 as before), so a 段's first 层 may ask less than the 层 below it (the
  numbers check reads a realm in 段 by 段); every 层 pays at its own level (playpay.mjs
  levelOf since 2026-11-10: 筑基一层 L10, 二层 L11, 三层 L12 — 段 are display only; before, a 段's three paid
  alike at L12, as 筑基小成); 气血 grows half a point a step as before, a sixth a 层
  (state.mjs hpStep). tools/balance.mjs's days per 回 are 38d5d800's to the tenth. The book's own
  「四层」 prose stays as written.
- **修为 caps per 回** (Hanli, 2026-10-05: 「游戏里修炼有个上限吧? 和故事对齐」;
  rules/cap.mjs, `ladder.json → caps`): each 古 回 declares how far the
  player's own work reaches (`tier` + `layer`, a 层 of 练气 or a step above it) and, where its scenes carry him
  further, its `story` — 古三 一层 · 古四 二层 · 古五 四层 (二层 until the 石室) · 古六
  四层 · 古七 六层 · 古八 九层 (story 筑基小成, the breakthrough) · 古九 筑基小成; a 今 interlude takes the 古
  before it; after 卷一 the save waits in 古九's chapter, so 筑基小成 holds
  until 卷二 gets its caps. At the cap the step fills (圆满) and further
  修为 from fights and the 秘境 pays as 灵石 (2026-10-15; § Pacing). **The way on is the story** (Hanli 11-03; agent's
  picks, Hanli delegated 11-03): Look's `capped` carries the world's line (`say`: the story opens the next step; what is
  earned past the mark is kept) and `story` (rules/cap.mjs capStory: `here` in the story's scene, else the goal line's
  words, place and road). The top bar shows no count then — one chip 「走剧情破境 › / Story next ›」 in the count's own
  room (no wider: the bar gives), its title the numbers and the line; a tap opens the 事 book at the story goal, which
  wears 「破境在此」 there, on the stage's goal line and on 下一步 (in the scene: 「剧情就在此处 · {place}」). A 修为 pill
  is refused `xw-full` with `caps.pill` (the card's `effProgressCapped`); at a 段 door it keeps the generic line. 银月
  reads `capped.story` off Ling's Look (SKILL.md `others_read`; Progress carries it too) — hers to tell, at most once a
  day while he grinds on capped (`place.yinyue.text`). The book makes no jumps since 2026-10-16 (§ Pacing): every layer is
  ground, each 回's stage quests hold the way on, and the cliff's 筑基 is his own throw. A
  breakthrough past `story` is refused `past-cap` (「火候未到」), and the lint
  refuses such data. A save already past its cap is never pulled down: it
  fills its own step and waits.
- **渡劫 odds** (rules/breakthrough.mjs, `ladder.json → breakthrough`): 筑基
  follows the book — `base` 10 (没丹硬冲，十个里只冲得过一个), `floor` 5. A pill
  weighs by its 转 (`pill.by_zhuan`, items.json `zhuan`): the sect's 一转下品
  官丹 +25 (still more fail than pass on it alone), the furnace's 九转 +80
  (near-certain, held at the `cap` 95); 鼎苔 raw +10 (`bonus_of`); a pill
  with no `zhuan` adds `bonus`.

## The open world 【已建】

- **Places** — `places/<province>.json`, each `{id, name, tier, roads, has,
  line, map}`; `has`: a creature, seeds, a `shop`, a scene. **`Move {place}`**
  checks road and tier: `no-road` (with `near`, `toward`), `too-hard` (with
  `fitting` — 银月's 「还不是时候」), `unknown-place`, `road-closed`, `corridor`,
  each with `here`. Move walks the whole road (`via`), stopping only where a
  scene stands, and reads a name half said. A trip costs 体力 (1 a road, ≤4; § 体力),
  except toward the story (§ 体力: 主线赶路不扣体力).
- **The spine as waypoints.** A scene runs only where it stands (`atScene`;
  `not-at-scene`); Look's `waypoint` and the director's `thread` name the next.
  A corridor chapter (`corridor: true`) walks the player itself.
- **Ling as director.** Look's `director`: `here`, `near`, `too_hard`,
  `closed`, `thread`, `pool`, `seed`, and `choice` — the question Ling offers
  verbatim (the thread's place first, the other roads, 在此逗留, 问问银月).
- **Provinces open with their chapters** (`provinceOpen`, a chapter of an open 卷
  only); the map card draws the 禹贡九州图 plate (`world.atlas`), places as points,
  the player a dot; a shut province (the atlas verb's `locked`) is filled grey and
  its name greyed (inkmap.css) — here grey reads as locked, which it is.
- **The map opens in steps** (his, 2026-09-29): a chapter's `map` says what it
  opens — 序 石坳村 and 蒙山; 外门 the small area round 沉鼎观; and at `01-ji`
  (after the Foundation) all of 卷一: home, the temple's area, 泗水 and 彭城, the
  road north from 泗水北岸 to 漳水南岸, and 冀 round 邺城 (2026-10-05). It holds after
  `01-ji` ends while 卷二 waits. A place of an open province the map leaves out is
  greyed (`closed`) and refused with `map.say`; a province of a later 卷 with
  `map.beyond`. The whole 九州 unrolls (`unroll`) only with 卷二's 下山.

### 观内 — 外门弟子，无令不得下山 【已建】 (2026-10-15)

Hanli (2026-10-15, 「可以，按你的建议做」; supersedes the 10-05 free-play area for 外门 and
the 内门 years): `00-waimen`'s and `00-zhuji`'s map is 沉鼎观 itself — 外门, 饭堂, 讲堂, 柴房,
演武场, 正殿, 执事堂, 藏经阁, 药园, 后山崖顶, 山门 — with `home` (外门). Below the mountain is
refused with `map.say` and greyed. Two ways past it, only the places on the way (world.mjs
`leaveOf`): **the story** — the spine's scene standing off the map (石门 for the 秘境); and **a
令** — an errand declaring `pass: {to, also?}` (the 执事堂's tags: 彭城的药钱, 云龙山的八味,
吕梁洪的水声, 林子里的蠪侄) hangs one in `state.pass`. One at a time; spent once the errand is
done or dropped and he is back inside, so never stranded. A save standing off every way is set
down at `home` with `map.back` (`back_story` when a scene left him there), said once. The 观's
chores (`work: labor`: 兽潮's first night, 药园残株, the tags below the mountain) pay 灵石; the night watch and the beasts pay
修为 (码柴 · 蒸屉 · 对账 · 晒经, each a small game renamed, went 2026-12-16 and 2026-12-19). 打妖的红牌五层以下不许揭 (古七): 林子里的蠪侄 asks `opens.layer` 练气五层. The 去往 list opens
on the painted 观 (places' `plate`, art/map/guan.webp — paint-guan.py seed 47; scripts/plate.js).
**货郎上山** (Hanli, 2026-10-15: 「按A做, 货郎上山摆摊」): the 坊市 being shut, a pedlar pays the
观 its 摊钱 (古六's precedent: 外人上不得山, 钱掌柜 let up at 大比) and sets up at the 演武场 for a
day, every third local day (places' `has.visitor`: `visits {every, offset}`, rules/visiting.mjs),
only while a walled map (`home`) holds the place. A shop's shape (`name · keeper`, `goods`, one
`odd` turning by visit), catalog prices; `buys {kinds, rate}` takes herbs and hides at 0.6 of
钱掌柜's. No game. Look `visitors` feeds the 事 row, the 下一步 line and the plate seal's mark.
Not 石坳村's 走南路的货郎 (古二). No 符: a made thing is sold nowhere.
**The 观's practice boards** (Hanli 2026-10-27: 「好像没什么任务能做, 感觉卡在了一个小地图」 → 「可以, 加吧」): each 观
place names the kit's practice boards it hosts (places' `has.games`; the day's pool of them, `has.games_pool`, was deleted
2026-12-16 — no place kept one) — what the
小游戏抽屉 may deal (§ 小游戏抽屉); no board stands at a place by itself, and a board an errand asks for is hosted where the
errand puts it. **东墙的杂役 — retired 2026-12-19 (D-7, proposal-D § 4).** 执事堂's east wall (quests/wall.json, 07-第七回's
乌木牌) posted three 杂役 a day from a pool (twelve, six after 2026-12-16), by the day and the save's seed — added 10-27 for
「没事做」; the drawer and the stories answer that now. Gone with it: wall.json, rules/rotation.mjs's wall half
(`wallToday` · `wallPosts` · `lapseWall`), playpay.mjs `wallGrant`, master `units.wall_day` and `play_pay.wall`, the model
players' `walls` (tools/balance.mjs `playWalls`). The authored tags that hang on the same wall (兽潮, 彭城的药钱, 云龙山的八味,
吕梁洪的水声) stay. An old save's open tag is let go on load (§ 差事 as a small story, D-7).
Only boards that deal a new level a sitting — 象棋 only at 执事堂; 洛书 keeps its two story boards (no series, 2026-12-12).

### 秘境 mode — a sealed instance 【已建】 (2026-10-15)

Hanli (2026-10-15, 「yes」): inside the 沉鼎秘境 the game played like any place — 阿禾's 坊市
errand in the 事 book, 观 places in 去往, the 寒露 chrysanthemums underground. A key beat may
declare `sealed` (chapter.json): from the scene after its entry through its last he is inside
(world.mjs `sealedOf`). Its `places` (rooms: real places on a `sealed` plate, drawn in ink by
plate.js) are the whole map; a room in `opens` stays hidden until that scene is done; a way out
is refused with `say` (「秘境未开，出不去。」). Not carried: each scene stands in its room, the
story sets him there as it is reached (the first one he walks down to from `home`), and between
scenes he roams the open rooms. The world outside is frozen, not lost (rules/sealed.mjs): the
errands in hand, the 令 (`state.pass`, untouched), chores and 开府, the 货郎, the 机缘, festival,
节气 and the sky are kept out of Look; errands count nothing; Quest, Meet, Seclude, 论道 and
御剑 are refused `sealed`. The save carries `sealed {id, since, scene}`; on the way out a 机缘
still live at the door gets back the time it had left. Look's `sealed`: the header (`label` and
the book's own `days` — 「沉鼎秘境 · 第二夜」), the room, and the scene's `goal` (the 事 book's
goal line and 下一步). The stage shows the rooms' paintings (backdrops.json `places` by room id);
the sealed tier outranks festival and 节气 (atmos.js `stagePick`), with no weather, season, wind or
particles. Nothing names the 秘境: the 外门大比 or a later 秘境 declares the same — sealed mode is a reusable shape, not this 秘境's code.
**At the door, not yet in** (Hanli 10-27 at 渡口: 「上面显示剧情是秘境里, 对吧」): while the story stands at the sealed beat's
entry scene, or a scene after it at the same door before the first room, Look's `door` (world.mjs `doorOf`) names the door's
place, the instance and the stage quest that opens it; the top line reads 「渡口　沉鼎秘境 · 石门 · 练气二层圆满即开」 and the
主页 says the same. A board hosted on the open map never wears a 秘境 title (华容道's own is 「挪出一条路」; the 岔口's is 「挤出石厅」).
**Rooms as a small dungeon** (Hanli, 2026-10-15: 「秘境太短了, 里面多加点战斗和小游戏等」): each room
holds something between the beats, in the book's places and never against it — 岔口 华容道
「挤出石厅」 (a stall board); 凶崖 the 犰狳 on the stair (pool `mijing-ya`, 见人则眠), and it **holds the way down**
(places' `has.guard {holds, won {n, say}, task {id, say}}`: the walk stops there, Move refuses
`guarded`; pool wins counted in `state.hunted`); 断崖下 the 蛫 (the scene's); 崖壁 the 困阵's 五子棋
(`mijing-zhenyan` — 「三天。」 waits on it, `needs.task`); 石室 邹青松 (the scene's
trial); 暗河 合窳 and 犰狳 (pool `mijing-anhe`) and 拾遗 (a 撒豆冲关 board, `mijing-gather`: herbs and ore in the
cracks, 灵芝 and 灵石). Fights pay the haunt table (修为), boards their grants, gleaning stones and a
herb; their sums are balance.json's. A natural player: about 20 minutes inside.
**After the story run** its rooms never reopen; the 秘境 comes back as the roguelite map run (§ 秘境探险).

### 剧情 × 开放世界 — tasks drive the story, key beats lock the map 【在建】

His rule (2026-09-28): 「通过任务，在开放世界中驱动剧情；关键剧情的时候关闭开放
世界探索，走剧情；走完之后才开放地图探索。」 Built: chapter `locks` and `map`,
the goal line with its countdown (`00-waimen` counts to the 大比), errands
that open beats.

**Key beats lock the map** (built 2026-10-21). A chapter declares its key
beats (chapter.json `beats`: an entry scene, walked to, then the scenes it
locks, a `title` and its own `say`). From the scene after the entry to the
last the story carries him; the save carries `lock: {beat, since}` (world.mjs
fitLock — stamped going in, `since` kept through the beat, let go on the scene
after; a sealed beat, the 秘境, stamps `sealed` instead); Look's `lock` gives
`beat`, `title`, `say`, `since`; Move refuses `corridor` in the beat's words;
the page greys every walk with that reason — the map's dots, the 去往 chip (a
tap shows the beat and its line, no turn), the 事 book's 去. The picks: the
prologue is a corridor whole; 外门's five (入门第一课 · 柴房 · 沉鼎秘境 (sealed) ·
外门大比 — the goal line's · 拜师); 筑基 (09-qulao → 09-cliff, beats.md's
「the key beat」); 河伯娶妇 (01-altar → 01-cauldron, one night from the 祠 to the
鼎; 邺城's errands stand on either side of it, `opens.before/done: 01-rise`).
tests/beat-lock.test.mjs walks every one.

**Threads** (built 2026-10-21): every errand declares `thread` — `person`
silver 人物线 (someone's own life: 阿禾, 孙二狗, 周衡's game, 古九's people of
邺城), `chore` grey 杂务 (a tag on the 执事堂's walls, a steward's job), `main` gold 主线
(an errand the story itself waits on; none yet). The goal line and the 阶段任务
are gold without data. The 事 book draws a line down each row's left edge in
its colour; the map and the 观's painted plate ring the place where a thread
is met (cards.js threadsAt — the goal's place gold, an errand's next count
silver or grey; the strongest wins). Linted to the three.

**An errand's words** (built 2026-10-28, rules/errand-line.mjs; Hanli: 「彭城的药钱,
没有提示」): every need is a step with its own place — 「带一株灵芝 · 彭城有卖 · 30灵石」
(where it is sold, from the shops he can walk to), 「在柴房玩「华容道 · …」」, 「到上山路降服蠪侄」 —
and a walk of steps says what is fetched (`need.do`, `{place}` in it: 「先到饭堂提一壶茶 · 再把茶送到讲堂」;
counted in order). Who takes it: `to: { place, who }` (彭城坊市的老丈) or a person giver. One next act
(`go`: move · buy · play · turn) for the 事 book, the 主页's 待办 and the phone. Items may say a `unit` (株 · 根).
tests/errand-line.test.mjs audits every errand.

**Approved, not built (Hanli 2026-10-23: 「先批准设计」; built with 卷二, not before the 卷一 launch) — 银月's fragments on the map (from 下山 on).** The
rules are there (a place's `fragment`, kept once where he stops,
rules/memories.mjs); none is placed. Place one per province of 卷二, never on
the story's road nor in a key beat's scenes — off the waypoint's path, so only
roaming finds it; the map draws nothing until it is found (no marker: the
find is the reward). Once that province's 鼎 is home, she may feel it — Look
`fragment_near` within two roads, a fact she words (「这附近……有我的东西」),
never a page arrow. Found: 录's album counts 残片 n/9 beside the memories — the only reward (no 灵石 or 修为; the find is the reward).
卷一 has none (the 观 is walled; 下山 opens the 九州).

**Proposal, not built — dated world events.** world.json `events`: `{id,
after: scene, days, at: place|province, thread, say, opens: errand|pool|visitor}`
— once `after` is behind him, the event stands `days` real days (the clock
the goal line already keeps, `mark_days`), a row in the 事 book in its
thread's colour with its countdown, its place ringed on the map; while a key
beat locks the map its clock does not run. Examples from the book: 邺城's
河伯 wedding day (after 01-arrive, the 十八); a 货郎's fair; a pool's beast
season. **Open: does a missed event pass without him** (the world moves on,
the 恩仇簿 remembers 迟了) **or wait for him?**

### 路上 — no arrival is empty 【已建】

One system (rules/road.mjs, 2026-09-24): an arrival where the place holds
nothing of its own deals AT MOST ONE thing met on the road, veiled until Ling
sets the moment (Meet `reveal`; the page lifts it after her turn or 20 s):
**拾遗** (a find, 收下 on its card, no model turn), **路人问** (a riddle from the
road's pool), **拦路** (a nearby haunt's beast, same fight), **抉择** (Ling
writes 2–3 ways; the rules rolled each; 1 体力; a `wound` stake costs 体力),
and the daily **机缘** (within two roads for three real hours). Drawn by day,
place and save — a reload rerolls nothing; once per place per day; only where
the player stops. An arrival's order: what it finished (errands `met`, 交差
leads), what the place holds, else one 遇. Sources: `meets.json`, a place's
`meets`, the chance config.

### At a creature's haunt 【已建】

Look's `place.encounter` (no scene here): the creature, its fight
(`haunt:<id>`), `won`/`withdrawn` today, `tamed`, `likes`. A win pays the
`haunt` row once a day (`subdued-today`); **驯** takes the thing it likes
from the bag and adds it to the cast (`needs-item`, `already-tamed`,
`untameable`). Every card ends with a button (问询 at least).

### 游荡的怪 — a stretch's pool, fought again and again 【已建】 (2026-10-05)

His: 「一片地方一个游荡怪物池，可重复打」. A province's places file declares
`pools: {id: {name, beasts: [{creature, weight, deck?}]}}`; a place joins one by
`has.pool` (a haunt or a pool, never both — linted). Where no scene runs, one
beast of the pool is up (world.mjs `poolBeast`: drawn by the day, the save, the
place and the fights settled there today, `state.duels['hunt:<place>'].n`); every
settle — won, lost, run dry — draws the next, each win paid by the `haunt` table with its drops and a card; each
fight its own shuffle (`game.deal`, cards.mjs fightSetup). A pool's beast is never
tamed there, never runs (`catch` is the story's), and a person or a boss is never
in one — bosses stay the story's single fights (冰夷双龙, the 大比). Only beasts of
an open 卷. 卷一's pools: **蒙山** (蒙山前山 · 断碑 · 黑松岭) 野猪 · 狼 · 熊, a
hunter's trade; **山门外的林子** (上山路) 蠪侄 · 狼 (古三); **药园外** (后山崖顶) 狰 run
wild · 野猪; **泗水边** (泗水岸 · 北岸) 人鱼 · 天马 · 领胡 (蛫 · 合窳 until the realm pass, 2026-12-10); **太行山口** 天马 · 领胡 and **漳水下游**
(柳湾) 人鱼 · 领胡 — the three of 《山海经 · 北次三经》 (马成之山 · 阳山 · 决决之水), used by no
later 卷 (story DESIGN/OUTLINE checked), quoted in their 图鉴 entries and
`unpainted` (no picture claimed; the lint lets an `unpainted` creature stand
without one). An errand for a pool's beast points to its stretch (`hauntsOf`).
Weighed to the fight's win band (§ 斗法: about 45% first try, band 30–62, from the tests; the 2026-10-05
蛫 band of ~87% is retired). 天马 is 金 (马成之山「其状如白犬而黑头」, white is metal). 蠪侄 and 狰 are the story's
own fights too (古三's wood, the 药园): a pool entry may carry its own `deck`, how the
pool deals that beast (world.mjs `foeOf`, by the game's `hunt`; linted twelve known
cards), and the scene's game keeps the creature's — 蠪侄 99 · 98 → 87 · 88 (more 金梭,
two 羬羊 in front), 狰 99 · 97 → 90 · 84 (领胡's fire, one 山精). tests/hunt.test.mjs
locks the two apart.

**Farming rules** (Hanli, 2026-10-15):
- A pool **rests** `pool_rest_min` (10 min) after `pool_rest_after` (5) wins in a row (balance.json `cooldowns`; a pool may
  say its own `rest` · `rest_after`). A beast he has **tamed is never drawn**.
- Pay: the haunt table's 修为 every win; once the layer is 圆满, 灵石 instead (§ Pacing). No daily
  thinning (Hanli, 2026-10-16: the 10-15 note meant only the 圆满 rule) — 体力 is the day's limit.
- Draws avoid what he met lately and favour the unmet and unowned; a duplicate drop converts to
  灵石 or materials.
- **Enough to farm:** ~10–12 beasts and ~30 finds per grinding 回. More 卷一-fitting 山海经 beasts
  (pictured from the classical woodcut plates, never painted; never a later 卷's creature) and
  painted ordinary animals (狼, 野猪, 熊 …).

## Items, the 储物袋 【已建】

- `items.json`: `{id, kind, name, about, art, buy, sell, sold, effect?}`.
  Kinds 丹药 · 武器 · 装备 · 法器 · 宝物 · 钥匙 · 材料 — for the shelf only.
  Effects: a key (`needs.bag`), a pill (pays `progress` through `pay`), a wear
  (`state.wear`), a pouch (+room); gear counts in the fight only as § 斗法 says.
- **`Trade {buy|sell|use, id}`** at a market (a place with `shop`), catalog
  prices, no 体力: `no-market`, `not-for-sale-here`, `no-stones`,
  `not-in-bag`, `story-keep`, `not-usable`, `bag-full`, `worn-elsewhere`, `not-wearable`.
- **按店进货 — a shelf is a shop's** (Hanli, 2026-10-05): a place's `has.shop` may
  be `{name, keeper, goods: [item ids], opens: {done: <scene>}, shut}` — its own
  goods only, nothing until `opens.done` is behind him (`shut` is what Look says
  meanwhile), the shelf card titled `name · keeper` (look.mjs `shopOf`,
  `shopOpen`); `shop: true` (older data, a made world) is still the province's
  shelf by items' `sold`. Before the 灵石 (the prologue's `wealth` lock) a shelf
  shows nothing. The people and the goods are the book's: 坊市 = **钱掌柜的摊子**
  (收当: 聚气丹 of one ring, 回春丹, 萝卜, the pawned 竹剑 · 蓑衣 · 望气术上卷; no game stands there since 2026-12-14, when 押宝 was cut (Hanli's list with 今日传闻 and 砍价); the `stall` kind of hosted board (tasks.mjs `stallHere`) stays for the 秘境's 石室 boards); 彭城 = **南门药铺**
  (灵芝 · 人参 · 回春丹; a plain apothecary — **济世堂** is the book's, in the 县城
  where 舅舅 keeps its accounts, 古二–古四, and the 县城 is not on the map, so no
  shop of the game takes its name; Hanli 2026-10-05); 石坳村 = the **货郎** (干粮 · 蓑衣 · 短刀);
  邺城 (古九) = the 东街市, and its own streets as places a road off the city:
  **老胡家豆腐坊** (shut under the 河伯's seal until the 漳水), **城南裁缝铺**,
  **香烛铺**, **城东客栈**, and **三老宅** (empty after the 漳水, found things only);
  downstream, **柳湾** (the fishing village under the willows). 冀's errands are
  古九's people (`quests/ji.json`), kept to the story's time by `opens.before` /
  `opens.done` (a scene ahead / behind): the innkeeper and the old drummer before
  the 漳水; 刘船匠's 第二十六只船 after (老胡's bowl to 柳湾, the 人鱼's fork — § 差事 as a small story, D-3).
- **储物袋** (2026-09-25): room in slots by realm (`pouch.by_tier`: 24/36/48/60),
  plus the one bigger pouch he wears (Hanli 2026-11-04: 「储物袋不要叠加了…只能有一个
  储物袋吧」): 换上 takes it from the bag and swaps out the one he wore, which goes
  back in the bag as a thing to sell or drop; refused `pouch-short` when the
  smaller one would not hold what he carries. Named in the worn row's 储物袋 cell
  with its 格数 — 「下品储物袋 · 30 格」; 换上 says the room it gives, Hanli
  11-02. An old save with several on it wears the biggest on load (the first of a
  tie); the rest go into the bag, or to the door's queue. Story things take no slot. **Full** (Hanli 2026-11-02: 「待取感觉应该
  删掉」 — 待取 at the 洞府 made the pouch's size mean nothing; the shape is the
  agent's pick, Hanli delegated 11-02): what a fight, an errand, a grant, a
  秘境 or the 饭桶 gives waits at the door (`state.full_offer`, a short queue
  of { id, n, from }), Look's 「储物袋满了」 card on the bag's own tile — 丢一样
  换它 (the bag's grid; a tile drops that stack for it), 收下 once there is
  room, 不要了; nothing stashed, nothing silently lost, nothing else waits on
  it. A find on the road and a purchase are refused, as before. An old save's
  `held` goes into the bag on load while there is room, the rest to the card.
  The pouch panel (pouch.js): 储物袋 · 饭桶 · 旁炉 · 牌组; the tabs and grid
  are one component (bagGridHtml) — the 饭桶's 开炉 page and the card's swap
  draw the same bag. Tiles, 服用 · 佩戴 · 卖 · 丢. A story thing (`story: true`, e.g.
  紫须芝 carried back to 阿禾, 邹青松's letter) takes no slot, like a key.
- **剧情要用** (Hanli 11-03): every freeSlot thing (a key, `story`, her bell, a key the open chapter needs,
  a taken errand's carry) is never tossed, swapped out or sold — one refusal, `story-keep` (pouch.mjs
  `storyKeep`); its card says 「剧情要用 · 不占格」, no 丢 or 卖, and its dashed tile's tooltip says the
  same. `story: true` marks a thing only the story hands over that something later reads or the book
  tells him to keep: 爷爷的弓, 《吐纳经》 (Ling reads its 功课 daily), 《黄庭经》, 《河洛剑诀》 (agent's
  pick, Hanli delegated 11-03). Goods a shop or a beast gives again are not marked; the derived rules
  cover them while the story needs them. What he or she wears takes no slot either (wear.mjs).
- **杀人必摸尸** (the author, 2026-10-03: 「小满杀人后要捡走东西。游戏玩法」):
  a kill leaves 所得, in the book and the game alike. A foe's `drops` may be a
  list (an id twice is two of it); `card` names the card its win deals (not
  yet held) instead of the day's pick. **摸到的兵器，须是打斗里亮过相的** —
  no weapon the fight never showed. 邹青松 (古五, foe-zou): 下品储物袋 (+6),
  赤铜葫芦 (weapon, fire, 器攻 3) with its fire snakes as 火鸦, 敛息符 ×2 (a story
  charm, no fight effect yet), 回春丹 ×3, 紫须芝, the letter; the exit pays the
  钱袋's 9 灵石 and the 回气丹 card.
- **No shelf sells a 筑基丹** (2026-10-03, the book: 全观一年一颗, the 宗门大比
  champion's prize): `foundation-pill` (一转, `zhuan: 1`) and
  `foundation-pill-9` are `sold: []` — a gift, the sect's, or the furnace's.

### 所得 after a won fight — one card, all of it 【已建 2026-11-16】

The builder, 2026-11-16: 「无论奖励什么都要显示出来. 剧情斗法应该都有奖励的」; the prologue exempted the same day.

- **A story fight** (a scene's way whose `game.kind` is `duel`) pays twice: its settle (drops, a 符 spent) and the story step
  after it (the exit's grant; a `cultivation: true` stretch's whole 修为, Look's `gained`). ONE 所得 holds both, on the Mac
  (battle-card.js `winSpoils`; the page holds the fight's part until the step is read) and the phone
  (`LingjingSpoils.ofStoryWin`): each thing named, 修为 and 灵石 with their amounts. No separate burst or reveal card for
  that step; a story step with no fight before it keeps its own. A win that gave nothing shows no card, and the story goes on.
- **A field fight** (降妖, a pool's beast, 秘境 rooms, 切磋) keeps its card at the settle.
- **Intent: from 入门 on, every won small game pays something**, and all of it is shown (a story fight among them). One that pays nothing is a content
  gap, not a display case; the play bot lists each as `story-win-empty` (tools/playbot/spoils.mjs) until its content does.
  **The prologue is exempt** (the builder, 2026-11-16): while its lock holds (until `00-waimen`, 「你还是个凡人」) nothing is
  owed — 「入门前不发，冲完三关给一份」 stands — and a win there that gave nothing shows no card and is not listed.

### 丹药 in the game 【已建】

The grades — 阶 by realm, 转 一至九, 品 by toxin, 仙丹, the furnace's origin and
its rule (破境丹 one 阶 above its owner), where herbs come from — are story DESIGN § 六·五.
The furnace's pills are their own items (`mend-pill-9` 第一炉, `qi-pill-9` from 药园残株, the 饭桶's
三转s), never sold; the pouch draws the 丹纹 (nine gold strokes).

- **阶 and 转 on every pill** (2026-10-21): items.json `tier` (the realm it is for, a ladder id — 一阶 `qi`,
  筑基丹 `foundation`, 破境丹 `core`) and `zhuan` (一至九); the lint refuses a pill without them. A pill that pays
  修为 names its family (`of`), and balance.json `pills` sets the pay — `base` (its 一转 一阶) × `by_zhuan` × `by_tier`,
  folded onto `effect.progress` by content.mjs withBalance (no pill carries its own number, as with prices) — the story's
  ×9 and ×10 are never the game's. The master's families set it: 聚气 a share of need(its level), 筑基 · 固基 that share ×
  `step` 1.5 at their own level (master.pills; 1.5, not 2: ×2 moves no 回 by a tenth of a day and makes 九转筑基丹 32% of
  a layer).
  Breakthrough pills declare no family (the throw reads their 转, ladder.json `by_zhuan`); the 丹囊's fight pills keep
  their `effect.fight` (the bands).
- **丹毒 and 补转** (rules/dandu.mjs; balance.json `dandu`): a 修为 pill eaten — 服用 from the pouch, the 闭关 pill, a
  breakthrough's pill — owes the turns its furnace left out (`owed` by 转: 一转 8, 二转 7, 三转 6; 中品 看体质 and 上品
  none — no 中品 pill in 卷一), `state.dandu`. Each turn owed takes one off the 体力 pool's top (state.mjs `staminaMax`,
  at most `cap` 30; the refill rate and the rest mark follow it, so he never rests for good). **闭关 = 补转**: the body
  makes up `cure_per_hour` 4 turns an hour, whatever the focus (the 出关 card says it). A pill of 九转 clears every turn
  owed (九转反能化毒). Look's `dandu` says it in the world's words; the pouch shows it. The 丹囊's 回春丹 · 回气丹 owe
  nothing for now (the one question for Hanli, status.md).
- **The furnace's 破境丹 is one 阶 above its owner** (fantong.json `breach` rows): the 饭桶's 筑基丹 rows open only while
  he is 练气 — none once he has laid the foundation; 结丹's come with 卷二's rows.
- **方子 that give more than one** (fantong.json recipes `n`): 古八's 九节聚气 — the 十年黄精 fed alone gives three
  三转聚气丹, the book's pot (§ Per-回 › 古八).
- **炸炉 · the 旁炉** 【已建, switched off: `panglu.json` `on: false` (§ 耗材); the rule and data remain】 (rules/panglu.mjs,
  tests/panglu.test.mjs): the book's 凡人丹炉十炉炸七 belongs to a furnace he tends himself — the 丹房's 旁炉, his from 09-laba (「料你自己碾，火你自己看。
  炼糊了，碾了做药引。」). It stands where a place `has.furnace` (the 药园: the 丹房's scenes stand there), opens once
  `after` (09-laba) is done, and shows as the 储物袋's 旁炉 tab (Mac panglu.js; phone lingjing_today.dart). One herb a
  batch, from `herbs` (the 丹房's 下脚料 黄精烂根 · 黄芪残株 and the plain herbs of the hills — none a shelf sells, so no
  shop arbitrage); `per_day` 2 batches (the book: 一个月三四炉). The rules roll each batch from `bands` by how many
  batches this save has fired (`state.panglu.n`), seeded by the save, the day and that count (firing again never
  re-rolls): 炸 (nothing; the herb and 2 体力, rewards.json stamina.cost `panglu`) · 糊 (药引 `yaoyin`, a material — a herb
  to the 饭桶) · 一转 (the 聚气丹) · 二转 (`qi-pill-2`, 5.5% of the layer). 炸 falls and pills rise with the count
  (40 · 30 · 20 · 10% 炸 at 0 · 4 · 8 · 16 batches); 闵丹师's 「首尾武，中间文」 is said on the batch that reaches `lesson`
  (8), and only bands from it have 二转. A batch pays no 修为 — a pill eaten does (丹毒 as any). Never the 饭桶's
  lottery: the 饭桶 is 老君's and never 炸s. tools/numbers.mjs meets its pills at 古八 (h09); the pacing model does not
  count it (two batches a day, ≤ ~5% of a layer at the best band). The odds, `lesson`, `per_day`, one pill a batch and
  the 药园 as the furnace's place: the agent's picks (Hanli delegated, 10-31).
- **仙丹** 【已建】 (2026-10-31; tests/xiandan.test.mjs): 仙阶, no 纹, its own glow (story § 六·五); never in 卷一. One item,
  `xian-pill` (仙丹, family `qi`): `tier: "xian"` — a 阶 off the ladder that balance.json pills `by_tier` names (the
  lint lets such a pill stand only with no `zhuan`); its share `by_tier.xian` 0.4 of the layer (above 九转's 0.3; from the
  master table, master.lines.gu.pills.xian); never `below` him at any realm (仙气自己找路, playpay.mjs pillBelow); it
  clears 丹毒 as a 九转 (balance.json dandu `clears_tiers`). The pouch draws it with no 纹 and a glow (`glow` on its
  brief). The 饭桶 gives one only after 卷一's last scene: a pool row with `after: "01-end"` (rules/fantong.mjs rowOpen),
  so the 图鉴 of a 卷一 save never counts it. The share, one item, and the pool row (weight 1, 品阶 4): the agent's picks
  (Hanli delegated, 10-31).

**丹囊 — 灵石 buys pills for fights** (Hanli 2026-10-16, 「灵石要有用」): at a fight's door he packs up to
three pills from the bag (his last pick remembered); in the fight each is a free action, one a turn
(battle.js § pills): **回春丹** +10 气血 to the member he chooses (himself, 阿禾, 孙二狗), **回气丹** +3 灵力
now (the book's 「丹田空了吞一颗」). A pill taken leaves the bag at the settle, win or lose; the beast
never has one; the pouch is kept per member for a later seat. Sold at 南门药铺, 钱掌柜's, 冀's 东街市 and
every province shelf: **回春丹 15 · 回气丹 10**. **Every shop price lives in balance.json `prices`** (folded
onto the items; items.json carries none). The fights are weighed so the lookahead player wins about
**45% with no pill and about 65% with two** — never a money wall (tests/fight-band*.test.mjs, both ways).
`tools/balance.mjs --wealth` prints the 灵石 flow per player (pills a fight: light ½, typical 1, heavy 1½).
**伤势 does not carry:** every fight begins at full 气血 (cut 2026-09-24), so a 回春丹 matters only inside one.

### 饭桶 · 开炉 【已建】

Up to three things and 炉炭 (§ 耗材) in, the lid pressed, one thing out — **no small game** (Hanli 2026-12-12: 「开炉不算小游戏」: its games.json row is `not_small_game`, listed in no 游戏厅 or 图谱 count, dealt by no
小游戏抽屉; it was a drawer round from 2026-12-09), fed any time he holds the 饭桶, the bag paying (no 体力); the book's own pots any time. games/kailu.js, rules/fantong.mjs · fantong-roll.mjs, fantong.json.
On one page with the bag (Hanli 2026-11-02; fantong-kailu.js): the 饭桶 (its canvas, three places, 炉炭, 开炉) and the
储物袋's own tabs and grid — side by side on the Mac and a phone held sideways, stacked on a phone held upright (开炉
held at the bottom); a tap picks a tile and shows what it is (kind · effect · about, the 储物袋's lines; held back, why) with 「放进饭桶」, which puts it in the first empty place (Hanli 11-02: 「防止玩家丢错东西进饭桶了」); a drag on the Mac drops it straight in; a tap on a place returns
it; what may not go in stays, dimmed, with the rules' reason (`held_back`: 穿着 · 剧情要用 · 留 n 个X用 · 开炉要用),
and with three in the rest say 最多三样. While it chews and reveals the bag folds away.

## 斗法 v3 — one card game, 《炉石传说》's shape 【已建】 (PvE; PvP and the raid 【远景】)

His direction (2026-09-18): *战斗系统参考炉石传说……那我们跟炉石对齐。* `battle.js`
is the pure core; the page draws it on the stage beside the chat.

- **Cards, v1: two kinds.** 灵兽 · 同道 (attack/health, 五行, **护主** = taunt,
  **入阵** = battlecry) and 功法 (one-shot: damage, sweep, heal, draw, buff).
  The hero power is **主灵根一击** (cost 2, once a turn). 银月 is a 3/4 minion
  in hand from the start, not in the ten. Weapons stay gear; 亡语, 冲锋,
  mulligan and 相生 discounts are v2.
- **The numbers** (gated, 2026-09-18): 气血 练气 20 · 筑基 26 · 结丹 32 · 元婴 40,
  a beast 0.7 of the player's; 灵力 from 1, +1 a turn, cap 6/8/10/10; hero
  power 1/2/2/3; deck 10, hand 3, draw 1, four on the board; **the beast has
  12 cards and withdraws when it runs out** (no win, no reward); 五行 ×1.5 /
  ×0.75; ~1.2 damage per cost single, ~0.7 each sweep.
- **The deck** (`deckFor`): ten along the realm's cost curve (练气 `1 1 1 2 2 2
  3 3 4 4` … 元婴 `1 2 2 3 3 4 4 5 5 6`), the same ten for the same save;
  from 结丹 the player picks (组牌, `state.deck`, `deck_out`).
- **得牌 — only cards obtained, every one from somewhere** (his, 2026-09-22; 2026-10-16: 每张牌都在剧情里收集或者购买):
  each card's `from` (cards.json, 书 or 游戏) — a scene left, a board won (射鹿 → 一箭, 吹鹅毛 → 吐纳), the beast that
  fought with it beaten, a thing bought at 钱掌柜's, a beast tamed. Nothing at random, no starter at the root test (娘的饼 ·
  一箭 · 吐纳 come on the road, 褚先生's five at wm-qianye); under ten held, two of a card. A card gained shows big over the
  stage with its line of 出处 and flies into the 物品 chip (card-reveal.js), then wears 新 in the hand until played. The
  full table and the as-built notes: **doc/cards.md**. **灵根 binds 功法, not 灵兽.** Every card has an element except
  pills, 符 and a mortal's own skill (before the stone). Old saves keep every card they held, renamed ones mapped.
- **小队** (cards.md § 5, 2026-10-16): each side is a row of members with their own decks drawn in turn into one shared
  hand, one 灵力; a card is played by its owner (its seal in the hand); a member at 0 is 退 and their cards leave the
  hand; 孙二狗 guards (嘲讽), 阿禾 heals the most wounded and binds; the lead's 退 is the side's. Who stands with him is
  party.json (`by_hui`: 古七 阿禾 + 孙二狗, 古八 on 阿禾; a scene says its own), 银月 from 卷二. A lone beast is a party
  of one; the model keeps each member apart so a seat can later be another person's.
- **Bosses: the legend is the verb** (2026-09-25): each tamed boss card carries
  its own 入阵 (夫诸 flood, 狍鸮 bite, 雷神 thunder, 无支祁 **chain**, 巴蛇
  **swallow**, 肥遗 **drought** …; battle.js EFFECTS).
- **精英** is its harder deck only; every beast has a `signature` gathered at
  half 气血 and let go once; **望气** shows the beast's next move (《望气术》
  上卷 at 筑基, 下卷 at 结丹, or a 吉 reading).
- **装睡** (2026-10-16, a beast's `feint`, battle.js § asleep): for its first `turns` turns it
  lies still — plays nothing, strikes nothing, never gathers. A blow not of a `pierce` element
  glances (lands `lands`, counted); with `pierce_binds`, a card that `binds` (青藤缚, 无支祁) played
  at the beast holds it — that turn every blow goes in. It wakes with its 杀招, `per_glance` harder per glance. The
  stage says 装睡 and 擦过. 犰狳's 见人则眠 is one (a trap, never a heal: 金克木 goes in); any
  shell-hider or dead-player declares the same.
- **装备入局** (2026-09-24, `cards.json → gear`): each worn thing is one number
  locked at the door — a weapon's 器攻 ×0.5 onto the hero power, the 本命法宝
  (from 结丹 only — 练气 and 筑基 carry 法器 in the weapon slot; a treasure a
  save holds below 结丹 is kept but unread: no card, growth, 温养 or lent root,
  arms.mjs `boundOf`; +1 per 4 重; the bigger of the two counts), lent roots whose 功法 may enter
  the deck, a 法衣's 护体, a 佩's ward, a 符 in the bag as a talisman card.
- **银月's card grows** with the realm (`rewards.json → her_card`) and by the
  ③ ⑥ ⑨ cauldrons (月华 · 月障 · 月落), and by what she wears (§ 银月 in the game).
- **★ from 闭关** (§ 体力): each star −1 灵力 while cost > 1, then +1 to its number.
- **The door contract** (every fight and mini-game): entered from the world;
  pays 体力 at the door (a fight's 4); **locks a loadout** (realm, roots, the ten,
  gear, the day's reading, 银月) that nothing outside changes; the world holds
  still (`in-a-fight`, FIGHT_HOLDS; Ling pushes nothing); the rules replay the
  plays and settle; the page reports `[scene] won|lost|withdrew <id>`; leaving
  is conceding. Word games (灯谜, 飞花令, 论道) carry nothing in — a new player
  can beat an old one.
- **Win rate** (Hanli, 2026-10-15; v4's measure, 10-16): a first try wins **about 45% bare** (band 30–62%, a pool beast
  25–68%; tests/fight-band*.test.mjs — 【改 2026-12-12: the 52–68% written here was older than the tests】; tutorial fights may
  sit easier), about 65% with two pills. Difficulty comes from the foe, never from penalties. A story fight
  retries at once; a field beast lost to is locked for the day. The band lives in balance.json;
  `tools/battle-sim.mjs` checks it (replaces the old ~76% reading-player gate). Decision entropy
  still holds: most turns a 5–15% spread among the top three moves.
- **Deck 10** (3 in hand at start, 银月 extra) at every realm for now; bigger decks by realm later.
- **Foe AI never plays a card with no effect.**
- **The page never offers one either.** A spell whose every verb would land on nothing is greyed with its why
  (「对方阵前无人」 · 「气血已满」 · 「自己阵前没有人」 for 啸月 with no body of his), and the beast holds it by the
  same table (`VERB_USE`, battle.js). Every verb in the vocabulary has a row there — a test fails for a new verb without one.
- **The board, read plainly:** one legal target → a tap acts at once; every body has its own id
  (twins never confused); HP shows current/max; 参悟 and the like show their 反噬 cost when the
  deck is empty.
- **A hit, in order:** travel → hit with its element's effect + the number → fade → reflow. Five
  element hit effects, one each.
- **Persons are persons:** 卢方, 邹青松 … are a 比试, and beaten 「他退了下去」. A beast's win line
  is one of twenty, picked by the fight's seed.
- **Portraits** crop to head and shoulders for `art/people/`.
- **Gear** (兵器 · 法衣 · 佩) comes in 普通 · 精良 · 稀有, small bonuses only; rewards.json `drop_tables` wait for a
  source (nothing drops from them now).
- **Modes** (`battle.js` knobs): PvE today. PvP (levelled, no realm
  suppression, 10 each) and the raid (a boss with aggro; pull · help · damage)
  are 【远景】 — the table (§ Playing together) comes first.
- **Cards are pictured** (7 山海经 plates, 45 FLUX); the art never pushes the
  rule text off a small card.
- **The phone's hand is one row of cards a field card's size** 【已建 2026-12-17, words on the face 2026-12-21】 (Hanli: 「手里的牌和桌面上的大小可以一样吗, 不要差这么多」;
  it was a turning wheel, one card at ~45% of the room, from 2026-11-05). Each card is as wide as the row gives it — 80 px (a field card's) at
  most, 54 at least — in ONE line (two rows were unreadable on his iPhone, 11-05); past what the row holds (seven at 375) it scrolls sideways.
  Each card shows its name, cost and 攻/血 (≥ 12 px, never scaled) **and its effect line (10.5 px)**, the picture giving room to the words; it is
  at least 1 : 1.75 and as tall as its words need; a card he cannot play says why on its face. A tap on it does what the desk's does — plays it,
  or lifts it for a target — with no step between (Hanli 2026-12-21, on build 78: 「手机上还要再点一下出牌, 麻烦, 把牌的效果显示在牌面, 点击直接出,
  和mac一致」; this replaces 11-05's raised card with 出牌 / 合上, "never a first tap that plays a card whose words are unseen"). The face is read
  once (`handCardOf`). The desk keeps its fan. Tests: tests/duel-phone-hand.test.mjs; tools/card-fit.mjs (hand-row · hand-narrow).

## 斗法 v4 — fair sheets, one pool, cards to collect 【设计 2026-11-12】

v3 above stands wherever this is silent. Why: the November numbers batches (81 levels) laid a growth curve, a display
unit and a hidden blow multiplier (`might`) over v3. From 练气五层 a fight ran 15–18 rounds and a beast's card hit for
several times its face. His calls, 2026-11-12: *斗法这里为了平衡, 都是1点, 2点三点, 好算* · *妖的卡牌和玩家卡牌应该是一个池子* ·
*把妖和玩家的牌组数量, 气血都差不多的话, 胜率靠策略可以吗? 类似五子棋. 两边是公平的* · *之后可以方便扩展到玩家对战* ·
*玩家在游戏里可以搜集卡牌, 设计一些掉率低的卡牌. 卡牌给一个颜色的框* · *先把斗法做完善*.

- **A card reads the same in either hand.** Small whole numbers, the face is what lands. No display unit, no `might`,
  no growth by level on a card. 闭关 trains no card (★ retires; what a held ★ becomes is open).
- **One sheet for anyone who fights.** 气血 = 20 + level. Ten cards. The same pool. The deck's cost follows the level's
  curve, a beast's too (measured 2026-11-12: at 练气一层 a beast's cards cost 2.1–2.9 each against his 1.4, so he rarely
  won at equal 气血; from 五层 his cards and gear won 93–100%).
- **How well a beast plays follows its standing, and no line sees a hidden card** (Hanli 2026-11-13: *让妖和玩家平等,
  然后给妖写不同级别的策略 … 类似象棋对战, 抽牌靠运气, 赢牌靠策略* · *秘境的精英妖, 可以带精英牌*). Four lines, by standing —
  not by the beast's class:

  | Line | Who | How it plays |
  |---|---|---|
  | 蒙昧 (`foe`) | a roaming beast below 练气五层 | the dearest card first; a spell kills what it can, else the face; no trade weighed |
  | 寻常 (`careful`) | roaming from 练气五层 · a 秘境 room · a story fight | each move, the one that leaves the best board; this move only |
  | 通灵 (`lookahead`) | a 秘境's 凶兽 · its 大妖 (one level up) | every move tried and the fight played on; counts the kill, holds a card |
  | a fourth | the rarest (a 卷's last) | remembers the cards he has played — written only if 通灵 proves too easy |

  A line thinks on what its seat can see: before each playout the cards it cannot see (the other hand, both piles' order)
  are shuffled, several times, and the endings averaged. The 2026-11-12 `lookahead` read the true hand and draw order;
  every figure measured with it is measured again. Inside a line a beast may lean (a wolf rushes, a tortoise guards) by
  weights, never by a fifth line. An elite beast of the 秘境 may carry elite cards — from the one pool, a 品 above the
  room's. No model plays a card: the lines are plain search (a few ms a move, on the phone too).
- **银月 is the duel's coach — she keeps him playing** (Hanli 2026-11-13: *让yinyue知道赢的策略是什么, 可以在适当时候指点玩家,
  鼓励玩家 … 让玩家有挫折, 但是不放弃*). The rules give her facts, she writes the word (§ 银月 in the game):
  - **What she knows.** At each move of his the thinking line's best move is weighed against the one he made; the
    fight keeps the two widest gaps, each named by its lesson: a kill not counted · the face struck where a trade stood ·
    灵力 left unspent · a card thrown away (a draw on an empty pile, a sweep at one body) · the 护主 left standing ·
    the wrong element · a pill never taken. And how near it was: the beast's 气血 left at his loss.
  - **When she speaks.** Before a first meeting: nothing — it is his to find. After one loss to a beast: the lesson and
    how near it was. After two: the turn itself (which card, what the better move was). After three: his deck, pills
    and gear against this beast, and in the fight he may ask her once — she points a move. After a win that follows a
    loss: what he did right, by name. One line each, never a lecture; her register, never pity.
  - **A loss to the 大妖 is fought again once, in place** (her line first; the second loss ends the run as before).
  - **She lends her cards after a loss** (Hanli 2026-11-13: *这个主意好, 但是加几点气血好像用处不大* · *或者设计几张yinyue的牌,
    加到牌库*). The rung count is the greater of losses to this foe and consecutive lost duels against any foe; beating that foe clears its count, and any win clears the streak. The lend is a card of hers,
    in his opening hand (never left to the draw), named on the fight (「银月借力」): 月影扑 (a blow at any mark) · 狐火 (every
    body of theirs) · 啸月 (his bodies strike harder this turn) · 狐毛 (takes one killing blow for him). One loss: one
    card, the one that answers the lesson he missed (a trade passed by → 狐火; a kill short → 月影扑; else 啸月); two: a
    second; three (the cap): 狐毛 as well. Borrowed: never in his 卡册, never dropped, sold or built into a deck
    (`lent: true`). Knob `balance.duel_lend`; each rung is tuned to about 8–10 points of win rate, by measure. A win with
    nothing lent pays a little more. Shapes to check before they are cited: 《哈迪斯》's God Mode (each death eases the
    next run, to a cap); 《炉石》's quest card (starts in the opening hand).
    Her word is said only of what is certain (a kill missed, a card wasted, 灵力 unspent) or of a gap that holds across
    many shuffles — never of noise.
  - **Measured beside the win rate: the near-loss share** — of the fights he loses, the share that end with the beast
    under a quarter of its 气血 (aim: most of them). A fight lost by a mile is a deck to mend, not a word of hers. And
    headroom: one beast against the first-card, careful and thinking lines of his seat — a fight is fit when the
    careless line wins about 40% and the thinking one 60–70%; if thinking wins no more, luck decides it and no word helps.
- **A beast is harder by how well it plays, then by its level and its deck — never by a bigger sheet** (amended
  2026-11-12, measured: on one sheet with his own ten a beast still lost 95% of fights to the thinking line; a level
  inside a realm is worth about 3 points; meeting the band by sheet alone took 气血 ×1.6 or a ten costing twice his).
  His own picture was 五子棋 — two fair sides, the better player wins — so the beast's seat is played by a line chosen
  by its class (today's foe AI · a sensible card each turn · a turn ahead), the same lines that measure his seat.
  A level above his is a harder fight. The 秘境's
  `foe_step` · `boss_more` and a roaming beast's `hp` · `power` per companion give way to levels and to members on the
  beast's side (v3: a lone beast is a party of one).
- **What he brings in PvE.** Gear stays whole numbers (攻 · 防 · 抗) and is weighed again so a worn set is worth about a
  level (today 攻 2 防 4 decides the late fights). Pills as now. Companions on both sides.
- **The measure** (mine to set since 2026-11-12, 「其他数字你帮我定」). Two things, and the second does not replace
  the first. **How hard:** the first-meeting band stands as he set it (2026-10-16, 「灵石要有用，战斗难一点」): about 45%
  bare, about 65% with two pills, never a wall, sometimes really lost (tests/fight-band*.test.mjs). It is what makes
  a pill worth buying. **That thought pays:** three lines play every fight (tools/duel-lines.mjs) — `plain` plays the
  first card he sees, `careful` a sensible card each turn, `lookahead` thinks a turn ahead — and each stands clearly
  above the one before, none always winning. **`lookahead` carries the band, as it does today** (measured
  2026-11-12, 36 fights × 40 seeds). On today's rules the band's line wins about 50%, `careful` 22%, `plain` 10%; on
  the even rules before any fitting the three stand 87 · 61 · 25, the same order and a like spread. So fitting
  `lookahead` to 45% leaves `careful` near where it stands today, not below it. `careful` with two pills is the
  never-a-wall line for a player who does not plan; its floor is set when the fitted table is in.
  The fitting goes one knob class at a time, each step measured: his deck to ten (done), the cards weighed without
  gear, gear worth about a level, then a beast's level and deck budget by its class — master knobs, never a number
  on one fight.
- **PvP** is two sheets at one level with no gear and no pills. Nothing else differs.
- **Collecting: one of each, its rarity on its frame** (his, later that day: *斗法卡牌不会重复吧, 只能拿一张. 根据稀有度画边框* —
  as a 精英 or a 稀有精英 wears its dragon in 魔兽, and a legendary its frame in 炉石). A card is held once; there are no
  copies to break up or build from. Its rarity (银 · 金 · 宝石 · 钻石 above the plain ones) is drawn as its frame and sets
  where it is found, never its strength for its cost. A beast has a grade of the same names and drops cards of that
  grade; each 重 of the 秘境 ends in a graded 大妖, and a rarer grade stands there now and then. A drop is never a card
  he already holds.
- **Drops.** A clear gives a chance at a card, not a card (§ 品 below: the pool is too small for one a clear). The
  chances are knobs in balance.json's master, set only after a simulator shows the typical and the unlucky number of
  days to the first card of each grade, from the runs a day (the door's 25 体力 and `cap_day` 2, § 耗材) and how often
  a run is cleared under fair fights (气血 carries from room to room). A count he can see (机缘) ends a dry spell. This
  amends 得牌's *nothing at random* (2026-09-22): what the book hands him, what he buys and what a beast leaves the
  first time stay certain; only a beast's own cards come by chance.
- **Later:** cards meet the other games, 塔防 first (a collected card usable there). Not designed.
- **Order:** the fair base (branch `feat/duel-fixed-numbers`), then 品 · 框 · the 卡册, then graded beasts and drops, then
  PvP. The save changes; the game says it is a beta (2026-11-12), and Mac and phone ship together.

### 品 · 框 · the 卡册 【品 · 框 · the 卡册 已建 2026-11-12; drops and their chances not built】

**框 v2**

| 项 | 规则 |
|---|---|
| 带与留白 | 内侧带宽 `max(3px, 牌宽 6%)`；牌面内缩带宽 + 1.5px，文字不缩小 |
| 凡 / 银 | 凡无框；银 `#A9B2BC`，素边与四角云纹 |
| 金 | `#BE9A3C`，四边整格回纹、四角回字 |
| 宝石 | 金色回纹，`#8E2323` 内线、顶部红宝石、四角如意 |
| 钻石 | `#DCCB92` 回纹，`#8DB8D0` 内线与顶部冰钻、四角圆宝石；流光周期 5.6 秒，暗牌及减少动态效果时停止 |
| 小牌 | 宽约 76px 以下（带宽 < 4.6px）回纹改虚线、云纹改圆钉；宝石和内线保留 |

**品 is read off where a card is found; it is never typed on the card.** So it survives the cost audit, and
cards.json gains no field: rules/cards.mjs derives it from `from` and from where the card's beast stands (mijing.json).

| 品 (框) | Found | | Cards today |
|---|---|---|---|
| 凡 (plain) | the book hands it, a board wins it, 钱掌柜 sells it (`story` · `beat` · `shop`) | certain | 21 |
| 银 | what a beast leaves the first time it is beaten (`beast`) | certain | 26 |
| 金 | a beast's own card (`foe`, a beast's, not a person's): from that beast beaten again, wherever it stands | chance | 9, 卷一 6: 小妖 · 金针雨 · 灰狼 · 饿狼 · 水雾 · 童灵 |
| 宝石 | the same, where its beast is the 大妖 that ends a 重: only from a clear | chance | 4, 卷一 3: 蠪侄 · 九首 · 火鸦 |
| 钻石 | a legend's card, the ones with an 入阵 (`tame` · `summon`) | certain when it is tamed in its 卷; before that, a small chance where that legend ends a 重 | 18, 卷一 2: 狰 · 蛫 |

78 to collect. Not collected: the companions' 12 (theirs; the 卡册 shows them on each companion's leaf), six arts that
stay their owners' (山精 · 土偶 · 五雷法 · 燎原 · 金梭 · 剑影), ten tokens and blows. 106 in all. The split is a result,
not a target; it stands as a pyramid without being forced into one. 灰狼 · 饿狼 「never a gift」 (2026-10-27) ends here.

- **A beast's grade is its standing.** Roaming 银, a 重's 凶兽 金, its 大妖 宝石. Now and then a 重 ends in the rarer
  one (钻石): the same creature some levels up, nothing else changed (v4: harder only by level and deck), and its room's
  door says so before he steps in — 《魔兽》's rare elite. Rolled from the run's seed; the chance and the levels are knobs.
- **The supply, counted before any chance.** 卷一 holds nine cards that come by chance. The door (25 体力, two runs a
  day) over the typical 52 days of 卷一 is about a hundred runs. One card a clear would empty the pool in a week; nine
  cards over a hundred runs is one in eleven, which reads as nothing dropping. So the pool must grow before the
  chances are set: each 重 wants cards only it gives (its 凶兽's and its 大妖's own), or there is no reason to go back
  to it. How many is the simulator's answer together with the chances — one question, not two.
- **What the chances are tuned to** (the shape; the numbers after the simulator): the typical player holds 卷一's last
  chance card near 卷一's end, the unlucky one is bounded by 机缘, and nobody is done in the first week.
- **机缘** (《炉石》's pity): a count on each 重 he can see. A clear that drops nothing adds one; at full the next clear
  drops; a drop empties it. The chance is never shown, the count always.
- **A 重 with nothing left** wears 收齐. Its clears pay loot and 灵石 as ever; no roll, no count.
- **The 卡册:** every card that can be collected. Held, in its frame; not held, a dim back in its frame with one line
  of where it is found. Counts by 品 and by 重. Mac and phone together. 【已建 on the Mac, 2026-11-12: counts by 品 and
  overall; by 重 waits on the drops】
- **As built (2026-11-12) 【已建】.** `rules/pin.mjs` `pinOf` — a table from `from.kind` to 品, a 大妖's own card 宝石 by
  mijing.json, the lowest grade of several sources; on today's data 凡 21 · 银 26 · 金 21 · 宝石 14 · 钻石 18, as above
  (tests/pin.test.mjs names the cards if it moves). The three 符 (符 · 踏马符 · 五雷符) are 凡 and held while in the bag.
  `whereOf` the one line (a 回 and who, a shop's keeper, the beast beaten, a 重 and its 大妖, the 卷 a legend is tamed
  in). The 卡册 is a read, `deck --action=book` (`kace`), asked when its view opens — never on Look. The frame
  (battle.css § 框, card-reveal.css): one mark over the card, out of its flow — 银 one silver line, 金 a double gold
  line, 宝石 and a red gem at the head, 钻石 and a pale gem and four corner marks; on the hand, the rank (the beast's
  side too), the 牌组, 所得 and 得牌. A 凡 card's markup is main's byte for byte. The 卡册 is the 牌组's second view
  (kace.js): leaves by 品, and the companions' leaf face up, not counted. **Not built:** drops and their chances,
  机缘, graded beasts and the rarer 大妖, 收齐, counts by 重, the phone's view.
- **v3's 「under ten held, two of a card」 stands**: the early deck may play a held card twice; the 卡册 holds it once.
- **Waits on:** the fair base landing (it edits the same rules), then 品 derived + 框 + the 卡册 (no chance involved,
  can ship alone), then the simulator (runs a day from § 耗材, the clear rate from fair fights), then new cards and
  chances.

### 牌的种类 — more than blows; the first batch 【设计 2026-11-12; batch one his side 已建 2026-12-11】

His, 2026-11-12: *斗法卡牌设计可否多样性一些, 目前所有牌都是攻击. 炉石的卡牌都有什么种类, 是否有技能, 加buffer, 治疗等?* ·
*好, 卡牌按你说的做.* Counted that day: of 106 cards about 39 are bodies (16 of them 护主), 35 deal damage (26 single,
9 sweeps), 8 draw, 7 buff, 6 heal, 3 summon — and nearly all of 小满's own in 卷一 are damage; the healing, the buffs
and the summons are 阿禾's. 《炉石》's variety comes from a hero power that differs by class and from keywords
(亡语 · 圣盾 · 突袭 · 吸血 · 剧毒 · 冻结 · 沉默 · 奥秘 · 发现); v3 built 护主 and 入阵 and named 亡语 · 冲锋 for later.
Mechanics come two or three at a time, each batch after the one before is fitted. Every number stays a small whole
one, a card reads the same in either hand (v4), and the three lines (tools/duel-lines.mjs) must play a new mechanic
before its cards are fitted — a mechanic the lines cannot play cannot be measured.

**Batch one — three mechanics:**

1. **灵根术: the skill differs by root** (《炉石》's hero power). Once a turn, for the same 2 灵力, he strikes
   (主灵根一击, as now: the worn 法器 rides it) **or** casts his main root's 术 (no 法器 in it):

   | 灵根 | 术 | |
   |---|---|---|
   | 火 | 燎 | every foe body takes 1 |
   | 木 | 回春 | his lead or one of his bodies heals 2 |
   | 土 | 土垒 | his lead gains 2 护体 |
   | 金 | 淬锋 | one of his bodies gains +1 攻, kept |
   | 水 | 冰封 | one foe body does not strike on its next turn |

   No new card; every fight plays differently by who he is. A beast's lead has its root's 术 too (one sheet). Why
   「or」 and not 「instead」: a 法器's 器攻 rides the strike, and a skill that replaced it would leave four roots'
   weapons with nothing to add to. The numbers grow by realm as the strike's do (v3: 1 · 2 · 2 · 3), weighed in the audit.
2. **伏符: a 符 laid face down** (《炉石》's 奥秘). Played for its cost, it lies on his side unseen — the foe sees
   that one lies there, not which — and goes off once, on the foe's own act. At most two lie at a time, never two of
   one kind. A 符 is bought and spent when it goes off: the 耗材 the fights lacked (§ 耗材; his: 「打怪也用不到丹药, 符箓」).
   The first three, one for each thing a foe does:
   - **护身符** — the next blow at his lead lands on the 符 instead.
   - **定身符** — the next body the foe sends in does not strike on its first turn.
   - **惊雷符** — the next 功法 the foe casts costs its lead 2.
   The 符 thrown from the hand today (符 · 五雷符 · 踏马符) stay as they are.

   【已建 2026-12-11, his side of 1 and 2: battle.js `ROOT_ARTS` is the one table (tests/root-arts.test.mjs fails on a second
   copy); rules/cards.mjs fightSetup gives both leads theirs at the door (from the root test on; neither side before it); a
   beast casts its 术 by `artFirst` (one row a verb, never into nothing) and 望气 shows it planned; the page puts the 术 beside
   主灵根一击 and reads his laid 符 by name, the beast's as a count. The numbers are the sketch's, grown as the strike grows
   (练气 · 筑基 · 结丹 · 元婴 = +0 · +1 · +1 · +2): 燎 1 · 回春 2 · 土垒 2 · 淬锋 +1 · 冰封 holds one, and chills it 1 from 筑基.
   It lands its face, no 相克 (a 1 that 相克 made 2 doubled 燎 against 金). The three 伏符 are cards (`lay`) and items (`charm`),
   cost 1, sold by 钱掌柜 in 许 beside the 五雷符 (places/xu.json; no new screen), 15 灵石 each by the master's charm price. They
   come into the hand at the door as any 符 in the bag does, and are laid through the beasts' resolution (triggerLaid). One
   leaves the bag only once it went off (rules/cards.mjs `spentCharms`, which both settles call); one never set off, or turned
   up by a 破法, goes back to the bag. The lines play both: the lookahead and `careful` weigh the 术 and a laid 符
   as any move (`careful` counts 护体, a held body and a laid 符; trial-sim.mjs's copy of `careful` is gone); the plain line
   reaches for the 术 only where the strike is shut — cast by the beasts' rule, its playouts lost fights the 术 should not
   (tests/forms.test.mjs 妖兽出没 deals). With one of each 符 in the bag he lays about three a fight, nearly all go off, and his
   win rises about 10 points (48% → 58%, 20 deals × 37 fights, 木). Fitted by the audit: at the sketch's numbers every story and pool fight holds its band and
   its minutes with no fight's 气血 moved; the solved tables were solved again by their own tools where a cell broke
   (balance.json `remeet.grow`: 獙獙's h10 cells, `--only bibi`; mijing.json: 三重's `grow`, `--grow --only 3`, whose cliff
   rule now takes the side under a walkover — remeet.mjs BAND_OVER; without it 犰狳 at 基·小 with 阿禾 is won 85%). The pot (饭桶) never gives a 伏符
   (fantong.json `never.out`: they are bought), and 开炉's font carries 惊 (tools/kailu/font.py). The road's save leads with
   木, so the bands lock 木 only. **Not built:** the 伏符's own pictures (they borrow the 符's), the phone app's fight view
   (not checked), and bands for the other four roots (measured, not locked).】
3. **Two things a body may carry.** **灵光** (《炉石》's 圣盾): the first blow that reaches it is stopped, and the
   灵光 with it. **毒 n**: at the start of each of its own turns it takes n, until it is healed — so a heal now also
   cleanses, and 「break the 灵光 or go past it」 · 「heal now or let the 毒 run」 are choices a turn did not hold before.
   毒 here is a wound over time, not 《炉石》's kill at a touch: small numbers, and it reads in the hand.

**The new cards are the 秘境's drops** (§ 品: 卷一 holds only nine cards that come by chance, and each 重 wants cards
only it gives). About twelve, each its beast's own (`foe`, so 金 or 宝石 by where the beast stands), named from the
beast's own line in the classic as its cards are today. A first sketch, costs and numbers the audit's:

| Beast | Card | What it is |
|---|---|---|
| 犰狳 「见人则眠 … 见则螽蝗为败」 | 蜷眠 | 功法: one of his bodies gains 灵光 |
| | 螽蝗 | 功法: two 1/1 蝗 come in, each carrying 毒 1 on what it bites |
| 合窳 「食人，亦食虫蛇，见则天下大水」 | 大水 | 功法: no foe body strikes on its next turn |
| | 食蛇 | 功法: heal 3 and cleanse |
| 蠪侄 「九尾、九首、虎爪 … 其音如婴儿」 | 九尾 | 灵兽 with 灵光 |
| | 婴声 | 伏: the next foe body that strikes is held a turn |
| 鬿雀 「白首，鼠足而虎爪」 | 白首 | 灵兽, high 攻 and 1 血, with 灵光 |
| | 鼠足 | 灵兽, 入阵: 毒 1 on a foe body |
| 蛫 「白身赤首 … 可以御火」 | 龟甲 | 功法: his lead gains 3 护体 |
| | 御火 | 伏: the next 火 功法 the foe casts is spent for nothing |
| 蝮蛇 「它等你一脚踩上去」 | 蛇毒 | 功法: 毒 2 on one |
| | 伏草 | 伏: the next foe body that strikes takes 毒 1 first |

With the three bought 符 that is fifteen, and five 术. 五行 gain a lean by it: 火 bursts, 木 heals and calls, 土
guards, 金 sharpens, 水 holds.

**Batch two — four mechanics** (his, the same day: *第二批也设计一下吧*). Built only after batch one is fitted.
【已建 2026-12-10, the realm pass step 9: 殒 · 突袭 · 破法 · 悟 `foe` in battle.js, with batch one's beast cards and batch two's;
the player's 悟 `own` card and its scene, a page pick for his own 悟 (end keeps the first) and 破法 on his own rank, and the
new cards' art are not built.】

1. **殒: what a body leaves as it falls** (《炉石》's 亡语). When its 血 reaches 0 on the table its 殒 happens, for its
   own side: the falls of the side whose turn it is first, then the other's, each in the order they stood. It reuses
   the verbs there are (call, heal, draw, blow, 毒); nothing new is resolved, only *when*. A body swallowed or sent
   back has not fallen. It makes a body worth more than its numbers, and makes 「kill it now or leave it」 a question.
2. **突袭: it strikes the turn it comes** (《炉石》's 突袭, not 冲锋). A body that comes in waits a turn today
   (battle.js `sick`). One with 突袭 may strike a foe **body** at once — never the lead, and a 护主 still stands in
   its way. 冲锋 (the lead too) is left out on purpose: 《炉石》 retired it because a blow from the hand at the lead
   cannot be answered.
3. **破法: strip what is laid on** (《炉石》's 沉默, and its answer to 奥秘 in one word). Aimed at one body of either
   side, or at one 符 lying on the foe's side. A body loses all it carries — 护主, 灵光, 毒, 殒, 突袭, a hold, every
   gain — and stands at its card's own 攻 and 血 (its wounds stay). A 符 is turned up and gone, unspent. It is the
   answer batch one needs: without it a 灵光 behind a 护主 and a laid 符 have none. On his own body it lifts a 毒 or
   a hold, at the price of what else the body carried.
4. **悟: one of three** (《炉石》's 发现). Three cards are shown, he keeps one in hand for this fight; it costs as
   written and never enters the 卡册. Where the three come from is the card's own word: **`own`** — cards he holds
   and did not bring (so a wide 卡册 is worth something in a fight without one number growing: the link collecting
   lacked); **`foe`** — the cards of the one across. Three different, drawn by the fight's seed (a replay shows the
   same three). Fewer than three: what there is; none: he draws one instead. The choice holds the stage as any card
   kind does (`holds`). 参悟 stays a plain draw.

**Batch two's cards** — the roaming beasts' own, so a beast met in the wild has a reason to be fought again (§ 品:
`foe` cards come by chance, 金). Named from the classic's line, or from 爹's word where the beast is the hunters':

| Beast | Card | What it is |
|---|---|---|
| 苍鹰 「它两个都看见了」 | 俯冲 | 灵兽 with 突袭 |
| 狰 「五尾一角，其音如击石」 | 一角 | 灵兽 with 突袭 |
| 天马 「见人则飞」 | 见人则飞 | 灵兽 with 突袭, light |
| 豺 「一只在前头逗你，几只绕到后头掏你」 | 群豺 | 灵兽, 殒: two 豺 come in |
| 赤狐 「看见一行，别当是一只」 | 一行脚印 | 灵兽, 殒: another comes in |
| 当康 「见则天下大穰」 | 大穰 | 灵兽, 殒: his lead heals |
| 絜钩 「见则其国多疫」 | 多疫 | 灵兽, 殒: every foe body takes 毒 1 |
| 人鱼 「食之无痴疾」 | 无痴 | 功法: 破法 |
| 领胡 「食之已狂」 | 已狂 | 功法: 破法, and he draws one |
| 猕猴 「猴子学人。你蹲下，它也蹲下」 | 学人 | 功法: 悟 from the foe's cards |

One more is his own and certain (凡): a 悟 from his own 卡册, given where the story has him read widely — the scene
is chosen when the cards are written. Eleven, with batch one's fifteen: twenty-six new cards, 132 in all, and the
cards that come by chance in 卷一 go from nine to about thirty.

**As built (2026-12-10, the realm pass step 9) 【已建】.** Twenty-two beasts' cards (both batches' tables, and 冰夷双龙's
双龙: 2/3, 殒: his others +2 攻) and three called bodies (蝗 · 豺 · 赤狐), each `from: foe` — 金, 宝石 where the beast
ends a 重; the 卡册 counts 100. Each beast names its cards in creatures.json `skills`; `rules/cards.mjs beastAtRealm`
is the one place a beast's deck takes them: a card whose kind the fight's realm has reached (cards.json
`skill_realms`: 气·小 灵光 毒 护体 · 气·中 伏 定 旱 · 气·大 突袭 吞 · 基·小 殒 破法 悟) takes the place of a repeated card
nearest its cost, the deck keeping its size, and a 杀招 verb above the realm stays out — so a beast met again later
brings more (狰 at 气·小 leaps; at 气·大 it brings 一角). battle.js decides every verb (`kindsOf`, `SKILL_KINDS`);
tests/doufa-beasts.test.mjs fails on a second reader. Where it differs from the sketch, by the fit: 螽蝗 (2 灵力)
calls two 蝗 and lays 毒 1 on every foe body; 婴声 and 伏草 go off on the next body that comes in (伏草 毒 2); 白首 is
3/2, not high-and-1; 双龙 is a 3-cost. The 杀招 gain the draft's § 3.2 verbs: 蝮蛇 毒, 苍鹰 定, 猲狙 吞, 熊 · 精精 护体,
天马 躲, 獙獙 旱 (two of its turns) — a body verb lands on the 护主, else the hardest hitter.

**What the two batches change together.** A turn today asks 「which blow, at what」. After them it also asks: strike or
use the 术; lay a 符 now or hold the 灵力; break a 灵光 or go past it; heal or let the 毒 run; kill a body with a
殒 or leave it; spend the 破法 on the 护主 or keep it for the 符. PvP reads the same (one sheet); what 悟 `own`
reads there — the whole 卡册 or a named side-board — is settled with PvP.

**Order:** after the fair base is fitted (§ 斗法 v4's measure) — a mechanic added while the band is being fitted moves
the band under the fit. Then: the engine's three mechanics with the lines taught to play them; the five 术; the
cards with their pictures; the audit and the band again; Mac and phone together.

**The main line plays the book's own puzzle 【已建 2026-12-12】** (review `~/.cache/linggen-tasks/smallgames-review/fighter-doufa.md`
§ 4.5: one new kind of puzzle a fight). How a 试 is passed is one list, battle.js `TRIALS` (yield · outlast · survive · true_head ·
keep; tests/trial-kinds.test.mjs: every `trial` in the data names only these, battle.js reads each); a scene's `trial` is the whole
of it there (world.mjs `weighed` no longer merges the creature row's — 冰夷双龙's row still yields and is outlasted in the 秘境).
- **听真头** (00-longzhi, 古三 「九声里只有一声是热的、饿的」): nine heads in a ring, four on its rank (攻 0, shadows), dealt again
  at each of its turns, the first deal never the true one; each head's cry is on its card (`view` board `cry`: 呜—哇, the true one
  呜—饿). A blow aimed at the true head passes; at a shadow, its lead, or a sweep it hurts nothing and feeds it a turn more (「打错了：
  它多 N 回合」), and a turn it was fed deals no heads, so feeding buys nothing. Its claws (金爪 · 碎金) are what hurt. h04r, 60
  deals: the band's player 78% (was 85% standing four turns), hitting heads at random 12%; a save that skipped the boards 74%
  — the trial is the ear, not the hand (tests/longzhi-noboards: the 10-31 ceiling of 50% is gone).
- **护人** (01-rise, 古九 「她是卖豆腐的。她没招谁。」): 豆腐西施 (a `_token` card, her portrait) stands on his rank at the door, 0 攻,
  no 护主; every beast blow that need not finish him goes at her — its bodies' strikes, its root strike, its spells and its 杀招
  (battle.js `faceOf`, the one place a beast's mark is read); his own 护主 still takes a strike first; she is driven off, he has lost;
  she stands seven of their turns, he has passed (no yield, no outlast there). The line learns it: a rollout plays to the goal
  (fightline.js `goalLine` — careful, her 气血 weighed ×3, a feeding blow −6). h10, 60 deals: 50% bare, 62% with two pills (was 40 /
  55%), a player blind to her 3%.

## 差事 — the task system, 《魔兽世界》's loop 【已建】

**接 · 记 · 追 · 交** — accept, log, track, turn in (his ask, 2026-09-18).

- **Data, never invention:** `quests/<province>.json` (`from`, `say`, `need`,
  `work`, `grant`, `opens`, `then`); Ling voices the giver, never writes the
  terms. `work` is `cultivation` (a fight; pays 修为) or `labor` (杂役; the
  `labor` table, 灵石 only) — § Pacing.
  `need.kind` only what the rules see: `subdue` · `tame` · `carry` · `visit` ·
  `board` · `answer` · `chore`.
- **The loop:** 接下 where the giver stands (the page's tap) → `state.quests` →
  one `advance(state, event)` at every verb that can tick → **交差 where the
  player stands, the moment it is done** (his: no walking back) — except an
  errand from a person, handed where that person is (`not-with-giver`) → 撂下.
- **At most three open.** The 事 chip on the top bar (`事 3`, seal-red `可交 1`);
  the stage keeps one slim goal line; a row opens where it lies from `Quest
  info`, never Look. Arriving is an event (`met`, each with its `seen`).
- **Two sources, one card:** authored; real-life chores (below), which take no
  slot. (A third, the market's daily 榜文 — a template + a target within three
  roads, `daily-<day>-<template>-<target>`, quests/templates.json — was retired
  2026-12-19, D-7.)
- **Not copied:** grind, exclamation marks over the world, text nobody reads,
  invented errands.
- **One thing to tap at a time:** each stage card kind declares `holds` in
  `stage.mjs`; while something holds, no chat question; a test fails any
  kind drawn without saying.

### 差事 as a small story — one real choice 【D-0 已建 2026-12-19: the mechanism and one sample】

Hanli 2026-12-17: a 差事 becomes a small story with ONE real choice; each path gives a thing only it gives, and the side not
chosen is gone for that save. The proposal is `~/.cache/linggen-tasks/game-review-1214/proposal-D.md` (§ 4 the data and code).
- **Data:** a quest's `fork` {`at`?, `ask`, `paths`: [{`id`, `label`, `need`?, `done`, `mark`, `ledger`, `grant`?, `work`?,
  `settles`?, `needs`?}]}. The quest's own `need` comes first; its pay, work and last word are the paths' (none of its own).
- **One reader, one writer.** `rules/errands.mjs errandNow` is the one reader of an errand's steps and pay (the choice is a
  step, `choose`, met by the path's mark). `quest choose --id --path` writes the path's mark and its 恩仇簿 line through
  `rules/ledger.mjs writeChoice`, the same call a scene's exit makes; tests/one-writer-marks.test.mjs fails on a second writer.
  The path held is the one whose mark the save holds: a drop and a retake never reopen the fork.
- **Shown:** Look's `book` line carries `fork` {ask, paths} where he stands at it; the Mac's 事 book draws one button a
  path (cards.js forkBtns), the phone the same (lingjing_tasks.dart). Ling may `choose` in the player's words (guide `tasks`).
- **Lint** (content.mjs lintFork): 2–3 paths, two always open; each its own mark, an 恩仇簿 line, its last word, and a thing
  only it gives; a person's story pays no labor table; a thing `only: fork` is given by one path and named nowhere else.
- **Sample:** 柳湾's 夜里哭的鱼 (quests/ji.json): 赶它回深水 (the fight, the old errand's pay, 一网干鱼) or 顺着哭声找 (the
  choice is the play: 人鱼鳞, no 修为). The pacing model plays a fork's first path (errands.mjs modelErrand).
- **D-1 已建 2026-12-19: 九节菖蒲 · 十年黄精** (闵丹师; quests/guan.json `chain: jiujie`; tests/jiujie-story.test.mjs). Five beats:
  狼 (七层 30%) → 黄精, the fork at 后山 (七层 65%, where 捉虫 opened) → 看炉前的印 (八层 60%) → 看炉 → 开炉. 〔撵它走〕 fights
  the 猕猴 (`jiujie-chased`, 仇, 闵丹师的黄纸 — an `only: fork` 信物 in the 图鉴); 〔拿萝卜换〕 hands over two 萝卜 from the bag
  (`jiujie-fed`, 恩, a 十年 黄精 crown sown into the 灵田: a grant's `seed` {herb, age, name}, written by lingtian.mjs giveSeed).
  开炉's last word and pills follow the path (a quest's `variants` [{needs, done?, grant?}], read in errandNow): two 二转 —
  also for a save past the old step 3, which has no mark — or, fed, two 一纹. 捉虫 (guan-jiujie-2) left — the board stays hosted at
  the 药园 and in the 游戏厅, nothing asks it; 秦雁问剑 (guan-jiujie-4) left for 秦雁's own story (built as D-5: its text is in git before
  D-1, and her 「下个月，崖顶见」 is where her story starts). An old save's open retired step stands for the beat after it (a quest's
  `was`, state.mjs fitQuests); a done one stays for the record. Not built: the macaque's later touches (a stone first on 后山
  after chased, a wild fruit as 拾遗 after fed) — no encounter or find reads a mark yet; field-grown 萝卜 (the 灵田's basket) do
  not count for the trade, only the bag's.
- **D-2 已建 2026-12-19: 孙二狗的护身符** (quests/xu.json `xu-sun-charm`; tests/sun-charm-story.test.mjs). Three beats: 孙二狗 at the 柴房
  → the fork at 外门, 马小宝 at the well → back to 孙二狗 at the 柴房 (a person's errand is handed where he is). Offered only before the
  大比 (`opens.before: wm-dabi`). The 拼图 left the errand (码柴 asked it until D-7 retired that row). 〔跟他打〕 (first path, so the model plays it — balance.json
  errands_at h07, with the 野猪's 外门 fight — at h05 the model's days shifted by one and the 灵田's first day fell on a 4-灵石 day) is a 斗法 with the 大比's 马小宝: a subdue need may name where it is met (`at`; errand-line.mjs) and weigh its foe
  (`levels` — his own level, up to the 大比's 四层 — and `foe.hp` 1.35; tasks.mjs duel → world.mjs foeOf, as a scene's fight): 61% won
  at 练气一二层, 94–99% at 三四层, by story-fights' lookahead player. `sun-stood`, 仇·马小宝 + 恩·孙二狗, 孙家的护身符 (a 佩 as an arm, `kind: pendant`,
  抗 金: 小满 or 银月 wears it). 〔赔个不是〕 hands over 20 灵石 with the choice (a path's `take.wealth` + `refuse`, checked before the mark
  in verbs.mjs chooseFork, as an exit's take; balance.json economy.told names the sum): `sun-paid`, 诺·孙二狗, kept at the hand-in
  (a path's `repays`, written through writeChoice in errands.mjs complete) with 娘腌的萝卜干. 〔两清〕 only with 二试's `ma-gezi`:
  `ma-cleared`, and the 恩 to the 马家 (masan) marked repaid — an authored `settles` may now settle an 恩 (`kind: 恩`, ledger.mjs settleLine;
  Remember still settles only a 诺); Look carries it `kept`, and cards.js's 簿 row says 已还 — that popover has had no chip on the Mac
  page since 2026-10-03, so today only Ling and Look see it. A path may settle a line instead of writing one (lintFork). Not built: 二狗 bringing
  the 萝卜干 on a later visit (no visit or encounter reads a mark — it comes at the hand-in, which is at the 柴房); the 萝卜干 as a 狰 treat
  (the 狰 eats its root's herbs and one `favourite` from the basket — it is a thing in the bag); 二狗's 「……{兄姐}。」 greeting after 两清
  (no person's greeting reads a mark — it is in the path's last word only); the phone's 簿 row for a repaid 恩; strengthen.mjs's odds after a
  lost errand fight still weigh the creature's own row, not the need's band.
- **D-3 已建 2026-12-19: 第二十六只船** (邺城 · 刘船匠; quests/ji.json; tests/chuan-story.test.mjs). Three beats, after 01-rise: 刘船匠 at
  漳水南岸 sends the new boat's first trip down to 柳湾 with 老胡's bowl of 豆浆 (ji-doufu-liuwan — the old 老胡 errand's id, step and
  杂役 pay; on arrival what is seen is the 渔家's word, and `then` puts the fork's beat in the book) → D-0's 人鱼 fork at 柳湾
  (ji-liuwan-renyu, the same id, marks, lines and things; `fork.at` 柳湾, its giver now 刘船匠) → back to 刘船匠, each path's last word
  his (`from.person`: a hand-in where he stands; he has no people.json row, the flag only places the hand-in). 〔赶它回深水〕 the
  人鱼 fight (renyu-driven, 仇·人鱼, 一网干鱼); 〔顺着哭声找〕 no small game (renyu-freed, 恩·人鱼, 人鱼鳞). 老胡 is dead by then (01-tower; the map is held from
  01-altar to 01-laojing, so the story is first walked at 01-end): his daughter sends the bowl. Old saves by the same ids: the old 刘船匠 errand (ji-liu-boat, its 华容道 gone 12-16) held open stands
  for the first beat (`was`) — unless the 人鱼 is already in the save (state.mjs fitQuests now reads the beat's `opens.unless`, as
  offersOf does); one handed in leaves the story to start at the bowl; a 人鱼 beat taken or done puts the bowl behind him (`unless`);
  a chosen path is the mark's, never reopened. Pacing: the 人鱼 beat now opens after the bowl (`opens.after`), so the model pays it
  when open, not at the 回's start — h10 light 5.2→5.4 days, frugal 3.4→3.5; typical and heavy unchanged. 刘船匠's 工账 line lives in the
  freed path's last word. Not built: the 图鉴 「人鱼」 line (no codex entry reads a save's mark — codex.js `marks` are a figure's drawn marks).
- **D-4 已建 2026-12-19: 阿禾的利息** (quests/xu.json `xu-ahe-lixi`; tests/ahe-story.test.mjs). Three beats in one errand, D-2's shape: 阿禾 at
  坊市 sends a word to 渡叔 — the fare of 九月初七 (she left a day before 小满, alone, by another road: wm-ahe), 「利息另算」, and his
  answer back 「原样」 → the fork at 渡口, his whole answer in its `ask` (「……就她一个……攥着辫梢，一声没出。靠了岸，脸是湿的。」
  「哭的人，我不收钱。……原话告诉她。」) → back to 阿禾 at 坊市 with two 萝卜 (each path's `need`, after the choice, so 渡口 is never
  met empty-handed). 〔原话带到〕 (first, so the model plays it): `ahe-told`, 诺·渡叔 kept at the hand-in (`repays`), 阿禾的收条 (「地图，
  利息两块。收讫。」, `only: fork`, story). 〔只说船钱不收〕: `ahe-spared`, 恩·阿禾, 渡叔的卵石 (「水知道」, `only: fork`, story). Both paths
  still give the old errand's 符 (a shop good, so neither path's own). No `opens.before` although proposal-D asks it: 坊市 is on no map
  before 01-ji's (00-waimen, 00-zhuji), so the errand is first taken after both 大比 — the words keep no date but 九月初七's, and the 符's
  line lost its 大比 (by the rules: 坊市 is refused in 00-waimen, 「无令不得下山」, and 00-zhuji's 崖顶 holds him, so a new save meets
  this story first in 古九, not before the 大比 as proposal-D assumed). Old saves by the same id: one handed in under the old text is
  done, no fork; one open had its count at index 1 (渡口), now the choice's — carried to index 0 on load (`was_have`, state.mjs
  fitQuests, checked in content.mjs), so it has delivered the word and its next step is the fork at 渡口. Pacing: tools/balance.mjs
  unchanged to the tenth of a day for all four players; numbers.json's row lost the 杂役 minutes' share (修为 13 → 0, 灵石 8 → 0 at
  练气7层). A 交差 tapped (the 萝卜 are a `carry`, so hers is) now answers with the giver's last word and the thing (rules/verbs.mjs
  turn: `done`, `gives`, as an arrival's hand-in has them), and the Mac's hand-in card shows them, paragraphs kept — before, only a
  hand-in met on arrival showed its `done`, and the old 阿禾 errand's word never reached the page. Not built: 阿禾's 「不许跟第二个人说」
  as a 诺 of hers (it is in the last word only); the two things' own pictures; the phone's hand-in reading `done` from a tap.
- **D-5 已建 2026-12-19: 秦雁 · 崖顶比剑** (quests/guan.json `guan-qinyan-yading`; tests/qinyan-story.test.mjs). Two beats in one errand, where
  the old 九节 step 4 left her (「下个月，崖顶见」): 秦雁 waits at 后山崖顶 at the month's end, after the 黄精 fork, 八层 65% (第七回's monthly
  bout, so the offer reads the same whether or not the old step was played) → the fork there, a ring scratched in the stone at sundown;
  handed in where she stands. 〔拔剑，赢她〕 (first): a **格斗** with 秦雁 herself — she has frames (第六回, the cliff's bouts), and every 秦雁
  bout has been 格斗 since 10-28 — on a new hosted board at the 崖顶 (tasks/h09.json `houshan-qinyan`) that deals the disciples' lane held to her
  rungs (a dealing task's `who`, a level's `who`: rules/series.mjs laneLevels — qiecuo-qinyan · qiecuo-qinyan-lei, by his realm, the ladder's
  window as it stands; from 筑基中 on, none of hers in his window, the board replays her highest rung — series.mjs placeLevel ·
  pastOneFoe, for a one-opponent lane only, writing no mark in the series: a save holding the sword path open never dead-ends); `qinyan-jian`, 诺·秦雁 (「筑了基，我上崖来讨回去」), the card 回雁. 〔不拔剑，等风掉头〕: the choice
  alone, no small game — the hunter's rule both fathers taught (第七回 日头落山那一下风要掉头 · 先看风，后看鹿); `qinyan-feng`, 恩·秦雁, the card
  先看风. So the two paths play differently: a bout, or none. Pay: the bout pays as a 格斗 board does (its play pay); neither path adds 修为
  or `work` — a board is not 修行 (balance.test: 修行 is a 斗法 or 驯) and a person's story pays no 杂役 (lintFork), so the choice pays its card
  alone. The card's 出处 is a new kind, `errand` {quest, path, who} (content.mjs lintFrom → lintErrandCard: the path grants it and nothing
  else does), 银 (rules/pin.mjs: one side of a choice), worded 「差事 · 得自秦雁」 in the 卡册 and 「得自秦雁」 as it is gained; the 卡册
  shows the other side's card unheld. A board step may carry its own words (`do`, rules/errand-line.mjs, as a visit's or a fight's), and a
  hand-in names a card it gives (errands.mjs givesOf). Old saves: guan-jiujie-4 stays 4a's `was` (held open, it is the 九节 chain's next
  beat); one played (done) keeps its record and meets this story at the 崖顶 as its next month — no 山门 step again. Pacing: tools/balance.mjs
  unchanged to the tenth of a day for all four players (the model plays only errands that pay 修为); numbers.json gained the row (0 修为,
  0 灵石) and its reach lines now count the 崖顶's board. Also fixed: qiecuo-qinyan-lei's lines were 卢方's (「卢方退开一步…我输了」), now 秦雁's.
  Not built: the 诺 kept (no story reads `qinyan-jian` yet — her coming back up after 筑基); the cards' own pictures (回雁 borrows 剑影's,
  先看风 鹿影's); the phone's 卡册 line for an `errand` 出处.
- **D-7 已建 2026-12-19: the old sources retired** (proposal-D § 4 「下架」; tests/errand-retire.test.mjs). Gone: the east wall's
  daily board (quests/wall.json and its code, § 观内), the markets' 榜文 (quests/templates.json, errands.mjs `noticeOf` ·
  `noticeAt`, the take's `not-posted`), and the 8 rows that only renamed a small game — 码柴 · 晒经 · 收船 · 一只不漏的船 · 饭堂的蒸屉 ·
  修屋顶 · 孙二狗的护身符 · 陪下一盘: 码柴 now; five on 2026-12-16 with their games; 护身符 (D-2) and the boat (D-3, 第二十六只船) became
  stories. **Old saves** (state.mjs fitQuests, `RETIRED_QUESTS` · `retiredQuest`): an errand of these kinds — `wall-<day>-…`,
  `daily-<day>-…`, a retired row — is let go on load, open or done, nothing paid and nothing taken back (as 今日传闻 went); its 令,
  if any, is spent once he is back inside (world.mjs). A test locks it: no authored row takes a retired id. 九节 half-done needs
  nothing new: D-1's `was` already maps its old steps to the nearest beat. **Pacing** (tools/balance.mjs re-run; balance.json's
bands hold — tests/balance.test.mjs; numbers.mjs --apply agrees):
  days per 回 fell where the wall was played — typical h05 5.9→5.5, h08 6.3→5.8, h11 8.6→7.2, h09 11.5→10; light h05 9.7→9.1,
  h11 14.6→10.4, h09 20.5→14.6; heavy h07 2.4→2.0, h11 3.5→3.3, h09 5→4.6 (a wall tag paid less a minute than the practice
  boards the time goes to now); h01–h04 unchanged. Gate waits: three 09 gates a little longer for the typical player
  (09-nianyao 40→42 min, 09-shenshi 43→45, 09-dingfeng 54→57), the rest unchanged. **灵石:** the wall was the typical player's
  daily floor — 31→27 a day; spent 92%→72% of what came in, the month's-end wallet 112→332 (tools/balance.mjs econ, measured,
  not explained). The 灵田's month (tests/lingtian-sim.mjs paceOf, the typical player from the day the field opens): 30 days'
  income 1296→1068, opens on day 11 not 12, and its first day earns 0 (was 40). **Two 灵田 bands fail (left red for Hanli's
  call, no pay retuned):** a 紫苏 seed (5 灵石) against that day's 0 income, and the hourly field's sales 457 of 1068 (0.43,
  bound 0.40; was 450 of 1296). Candidates: the model's placement (as D-2 moved `errands_at`) — the zero day only; the test's
  measure (a seed against a few days' mean; sales bound 0.45); or a 灵石 source / the 灵田's sell price — a pay decision. Whether a story beat could now drop `labor`: not changed here (the lint 「every errand is 修行 or 杂役」 does not
  read the wall).
- **Not built yet:** the other stories (老铁头 — D-6 on), `opens.mark`/`no_mark`, the new things' own pictures (they borrow one,
  `art_source`).

### 小游戏 in the story — the book's actions, played 【已建】

From the 卷一 fun audit (2026-09-30) and Hanli 2026-10-14: 「每看一会儿剧情就要有游戏可以玩」 · 「小游戏，和剧情不要同时显示」 —
the book's hands-on moments are played, not read, each where its scene stands. A board is a module in `scripts/games/`, pure
like the others (`meta`, `newGame(seed)`, `act`, `html`); one that runs in time adds **`tick(state, ms)`**, and while it is
`live`, `live-games.js` steps it and repaints only its own `[data-game]` host. A control marked **`[data-g-hold]`** is
pressed and held (pointerdown → `{g:'hold'}`, pointerup/cancel anywhere → `{g:'release'}`); taps stay `[data-g]`.
Mobile-first (hold and tap, no keys), no native dialogs, seeded (the save's `seed` and the task id). Which board stands in
which scene is data (`tasks/*.json`, a scene's `show`); the 图谱's 剧情 view (below) lists them 回 by 回, and doc/games.md
keeps each game's notes.

**A board's other way — `alt`, chosen by the device** 【已建】 (2026-10-21, 古六's 讲堂): a task row may declare
`alt: [{ needs: { camera: true }, game, deal, title?, how? }]`. The rules only hand it on in Look (words picked) and lint
it (known needs — `camera` today —, a known game, its `grades` among the task's `marks`); the PAGE chooses
(`scripts/caps.js`: probed once before the first Look, never a permission prompt; the first alt whose needs it meets is
laid over the row, else the row untouched). The task id never changes, so the win, grade, marks, pay and way on are one
beat on every device — a save never forks. A starred mount game with no grade of its own is graded by its deal's
`grades` (lingjing.js beatSettled). Never a dead end: the alt's deal carries `instead` (the row's title); a game that can't go on (`unable`: the camera
refused or failing) or is left for it (`instead`: 「改用…」 after a few misses) hands the row's own board back
(caps.js `fallBack`, lingjing.js fallBackFrom) — same task, same pay; the stuck rule holds on both. Dev seams: `?dev=1&feed=1` counts as a camera, `?dev=1&caps=none` as none.

**Two or more boards in one scene** (00-cave, 09-furnace, …): they play in `show` order — `story`, the first board, `story_after` (owed when the first is counted, tasks.mjs), the second board, the ways on. A later board waits while one before it is open, on the stage and in the tray (stage.mjs `boardWaits`), and the rules refuse its win until then (`board-waits`); an exit waits on the last.

A game ends `won` always, with its `grade`; the page sends it with the win (`win --grade`), the
task's **`marks`** (grade → mark) write it, and an exit's **`needs.grade`** takes only that grade —
the page taps a way on for him only when exactly one waits on the board. **A game and the story are never on the stage at once** (Hanli, 2026-10-14: 「小游戏，和剧情不要同时显示」): a board waits for its passage to the beat it belongs at (its last; a game mid-passage has the passage split — 接雨, 吹鹅毛 — the rest on the way on), the box steps wholly aside while it is played (queue.js `onStage`, boxGivesWay `game`), and the played board closes for the box to come back. A save standing in a scene
since given a board is offered it on load (state.mjs fitWorld). **Rhythm** (rhythm.mjs, content.mjs
`warnings`): along a chapter's main line, no more than **2,200** zh characters of passage between two
play beats (a board or fight on the stage, a riddle, a look-gate, the 突破 card, a set piece) — about
five minutes at 450 字/min, measured on the book's full text; a failure since 2026-12-10 (`tupu.mjs check`, tests/rhythm-cap.test.mjs), with no exceptions since 2026-12-11. **地图展开**: a chapter's map unfolds once per save on its map card — at its first
map card in a corridor (00-chushan's tree), the moment it can be walked outside one (Look's
`jiuding.unfold`, verb `unfolded`; the page's `unfold` moment, after 鼎归).

**How a scene uses one** (the pattern of `gate-luoshu`): the task is in
`tasks/world.json` (`kind: board`, `game`, `period: once`, a small `task` grant);
the scene declares `"show": [{ "card": "board", "id": "<task id>" }]` and
`"offers": { "tasks": ["<task id>"] }`, and the exit that goes on declares
`"needs": { "task": "<task id>" }` with a `refuse` line. The win goes through
`win` → `payWin` like any board; its ✕ goes on as after a win (§ Skip below), so the gate never shuts the
story. Try one alone: `scripts/try-game.html?dev=1&game=<id>&lang=zh|en`.

**Standalone, then embedded** (Hanli, 2026-10-16). One contract for every small game
(`games/mount.js`): `mount(container, { data, lang, reducedMotion }) → Promise<{ won, grade?, stars? }>`
— it knows nothing of the story, the save or the pay. A pure board module (html · act · tick) gets it
from `mountPure`, and the story page keeps drawing those itself; a game that keeps only `mount` is laid into its board card by `beat-host.js`, mounted once, and its result goes the
way every board's win does (`onWin` → the rules' `win` → the pay → `beat-won.js` `beatWon(id, {grade})`,
the one hook the 得牌 reveal listens on). Every game is listed in `worlds/jiuding/games.json`. Test
pages, never linked in the game and blank without `?dev=1`: the 游戏厅 `scripts/tupu.html?dev=1`
(all of them, tap to play, phone and Mac) and the try page above — save that a player who cleared 卷一 is given the
游戏厅 in its player mode (§ 未 · 序 and 卷一 · 通关).

**The 游戏厅's layout: the 图谱** (Hanli 2026-12-09: 「可以, 叫图谱, 原型改成4个视图」 · 「游戏视图按照关卡排序, 不按剧情排」 ·
「一个游戏关卡是一个卡牌, 里面的剑有个图标就可以, 妖怪和法术也是, 不用fullname, 可以鼠标悬停显示全名」 · 「物品和技能里面能用上图标吗?」 ·
「游戏里面能标出用到的手印吗?」). The page is titled 图谱 and has four views over the same games. What is listed, and which 回 a row is, is decided by
`scripts/arcade-catalog.js`. What a card carries, and the order of every view, is decided by `scripts/tupu-catalog.js`. `tupu.js` only draws, and
`tupu-page.js` fetches the data, links the cards and plays them. `tests/arcade-catalog.test.mjs` and `tests/tupu-catalog.test.mjs` hold all of this
through `tools/arcade-page.mjs`.
- **A level is a card.** It shows its number, its 回 tags (**古1…古9**, **今1…今4**, from the row's `hui` through `huiOfRow`), ▶, and a short name.
  Under that are icons only. The full name shows on hover.
  - The icons are the clues it uses: 物 · 丹 · 符 · 印 · 诀 · 兽. Each is the game's own art; a clue with no art gets a one-character seal coloured
    by its kind. A red ring means the clue is first met in this 回.
  - After a bar come the **手印** it offers: purple seals, the one-hand sequence. The hover shows the Mac's two-hand sequence.
  - ▶ plays the level through the 游戏厅's door. The builder can always play. A player reaches the page only once `state.cleared`.
  - Tapping an icon chooses that clue (`el=` in the address). Every card that uses it lights up, and a side panel lists them all. On a phone the
    panel is a sheet at the foot.
- **游戏**: one section a 精品 type, in this order: 塔防, 斗法, 格斗, 躲避障碍. 夺路 and 调息 are one type. Every other type sits in one 其他
  section, folded.
  - In a type, the game with most levels comes first. A game's cards follow its chips' order (the series'), not the story's.
  - 斗法's cards are every foe of its picker (`levels/kapai.json`, in the book's order): the story's five fights, tagged with the 回
    the story plays them in, and every beast of the pools (降妖 · 妖兽出没 · 秘境), off the story. ▶ plays that foe.
  - 守家 (「家比炉通用」) is the game's own name, in games.json and its module; the page shows each game's name as its module gives it.
- **剧情**: one section a 回, in the book's reading order (古1 古2 今1 古3 …). A 回 with no beat (未 · 序) is left out.
  - The section head shows what the 回 brings **first**, as icons.
  - Under it is a card for each beat in the story's order: a board (played where its chip plays), a fight, or a pale 大场面 · 察看 · 谜 · 突破.
    A 对话 board is a pale card too.
- **物品 · 法术技能**: one card a clue, in sections 物品 · 丹药 · 妖兽 and 符 · 印 · 结印 · 诀 · 身法.
  - Each card shows its icon, its name and the 回 the book names it in.
  - Under that is a coloured square for each level of a 精品 game that uses it, and one for each 斗法 card that carries it.
  - 法术技能 ends with the **17 手印** of `levels/jieyin.json`: each seal with the moves that cast it and how many levels offer it.
- **The clues are the 图谱's entries, each in its own table** (图谱 step 7 【已建 2026-12-10】; clues.json folded in and deleted — see the
  maintenance mode below). 76 entries: the six kinds above, plus the 人 and 地 the page does not show. Each has its `first` 回 and `scene`, its
  `book` 回, its `icon`, and the ids the data uses for it (`items`, `cards`, `creatures`, `beasts`, `towers`). `tupu-catalog.js entriesOf` is the
  one reader.
- **The clue table is the master table: every clue and every story level carries a realm** (Hanli 2026-12-09: 「可以, 升级成总表. 里面直接根据故事情节,
  标注每个物品, 妖, 小游戏的境界. 按小中大分即可.」 · 「这个表其实和现在的图谱页面是对应的」). The tag is a phase of the one ladder of 境界
  (`state.mjs phaseScale`: `qi-zero` · `qi-xiao` · `qi-zhong` · `qi-da` · `foundation-xiao` …), WRITTEN in the data, not computed at run time.
  - **Where it lives.** A clue's `realm` on its entry (skills.json, or a table row's `tupu`); a story level's `realm` on its `games.json` row, on every row with a `task` and a
    `scene`. The page reads a level's realm from the levels table (`worlds/jiuding/levels.json`, below), which carries the story's and
    adds the rest; a level the data says nothing of (守家 1–6, 守墙关 1–10, the 秘境's 主力 rooms, 切磋, the AI games) has none yet, and the
    page says 「待分级」 to the builder.
  - **Who sets it.** The story: the phase of the cap (`rules/cap.mjs capOf`) where its first scene is played. Hanli may write one later, to hold
    something back, and never earlier. A 今-line clue or level (a row at a 今 scene) sits on 今's own ladder (`xinsheng-xiao` …: 今 one and two the first phase, three and four the next; the 今 line has no caps, so its 回 is the measure). A stand-in carries a `realm_note` to check: a 今-line clue,
    and a clue no scene names takes the cap of its 回's first scene.
  - **How the page shows it.** `tupu-catalog.js realmOf` is the one place that makes the tag (气·小, 基·小, 今·生·小; the full name and the note on
    hover); `tupu.js` draws it. 物品 · 法术技能 list a section by realm, then 回. A card with no realm says 待分级; the player's page shows no such word.
  - **The lock.** `tests/realm-tags.test.mjs` holds every id to the ladder and every written realm to be no earlier than the cap its scene is
    played at (recomputed with `playTo` + `capOf`), every clue and level to the ladder of its own line and no lower than its 回's 今 phase, and the page to the data. The next step is to choose a level's beasts by
    realm and lock that too; it is not built.
- **Which clues a level uses** is decided by one function, `cluesOf`.
  - Most uses are read from the data: the beasts a 塔防 level sends, the kit towers it plays under their own names (a level that renames its cards
    is not 剑阵), the items its task gives or needs (`grant.item`, `gives.bag`, a 开炉 pot), and a 斗法 foe by its creature (a clue's `creatures`).
  - The rest are written on the level's row of the levels table (`story_uses`, read by the row's story task or fight; `beat_uses` at the
    top for a beat that is no level, a 谜). These are beats no field speaks for, such as a bout's opponent or a run's 身法.
- **Which 手印 a level offers** is decided by one function, `sealsOf` 【已建 2026-12-10】 (Hanli 2026-12-10: 「手印, 在每个小游戏,
  每次施法用固定的一个吧」). It returns ONE row: the level's `cast`, read through games/jieyin/cast.js `castRows` — the same
  resolver the three hosts' mounts call, so the 图谱 and the board never disagree.
  - 守家 levels (games.json) name a move of `hosts.shoulu.moves`; 守墙关 levels one of the kit's `jieyin.moves` (none where `jieyin`
    is false); 撒豆布阵 levels one of their set (`movesOf`). A story level that names none offers none (今线 · 沉埋); a board off
    the story that names none (a 秘境 room, 守家's made 兽潮 night), and a layout a maker lays over a row (`data.over.waves`:
    `overCast`), offer the host's own `cast`, 飞剑.
  - The 结印 lessons offer their own sequence; 斗法, 格斗 and the rest offer none.
  - A move behind the 掐诀 marks opens only on a level played at or after the 回 that gives the marks (古6, read off the task).
    Before, the host's own 飞剑 stands in (cast.js `castRows`' `open`). A level off the story is dealt with no marks, so its
    cast is open.
  - The ladder is held by tests/jieyin-ladder.test.mjs: one cast a seal-offering level, at most three seals; one seal on 60% or
    more of a game's levels, two on 30% or fewer, three only at the last two of a line (by realm, then series order); each seal
    open at the level's realm (`sealRealms`); every 文 of the 印谱 cast somewhere; the 大妖 · 头目 · elite of a 2- or 3-seal level
    stronger than its line's one-seal mean. 52 levels: 1 / 2 / 3 = 39 / 8 / 5. doc/games.md § 结印 · 手印阶梯 has the table.
  - Because a level now offers one cast, `realmFit`'s floor reads its seals alone: shiao, shanlu, 药园 (守家), yaoyuan-1…3 and
    shouchao-1…3 (守墙关), 山门 and 松林 (撒豆布阵) came down from 气·中 (design § 1.3's first point, for those rows).
- **The small games beside the story are cards of 游戏** 【已建 2026-12-10】 (Hanli 2026-12-09: 「除了闭关, 其他都放游戏目录吧」; 2026-12-10:
  「先补yinyue的游戏进目录吧」). The 游戏 view opens on a section 「抽屉」 (explainer: 「随便抽，体力用完为止；过了的关和练习关都在里面。」 — the old title 「抽屉 · 每日」 misled, Hanli 2026-12-14): a card each for every kind of the 小游戏抽屉 that is not the
  generic `board` / `story` family (本王考考你, 兽潮, 比武切磋, 妖兽出没, 心魔). The daily game out of it (问签) is a card of the
  **剧情** view instead (Hanli 2026-12-14), the last card of the 回 that first opens it (古3), tagged 「每日」. Never 闭关. A card says
  what the game is and where he meets it (「抽屉」, 「每日一签」), with its first 回 and its realm as a level card has them.
  - **The data says it:** one row a card in games.json `tupu.beside` (`drawer` a kind of rules/drawer-games.mjs, or `daily` an id the
    `her` kind of rules/aside.mjs opens; `what` · `where`; `scene` the scene that opens it, `first` its 回, `realm`; `play` a levels-table
    id). The next such game is one row. `tupu-catalog.js besideCards` is the one reader (`tupu()` hands the 游戏 view the `drawer` rows, `storyView` the `daily` rows); `tupu.js` draws; `tupu-refs.mjs` checks `scene`
    and `play`.
  - **▶ only where it plays alone:** a card's ▶ is the level card's own link where the page's tiles hold `play` (tupu-page.js cardHrefs →
    play-address.js playAddress). On the player's page a model game (本王考考你) and a daily game (no `play`) are
    cards that inform; 兽潮 (守墙关's first night), 比武切磋, 妖兽出没 (a pool's beast) and 心魔 (一重) play as the other boards.
  - **The lock:** `tests/tupu-beside.test.mjs` fails when a drawer kind or a daily game has no row, when 闭关 has one, when a row's `first`
    is not its scene's 回 or its `realm` is before the cap there, and when a card's ▶ is not the level card's link.
  - The rows are no level: the levels table, clue uses and seals never count them. 心魔, 比武切磋, 兽潮 and 妖兽出没 keep their
    level cards under their games as well. 开炉 has none (2026-12-12: not a small game); its three story pots are story beats only.
- The builder sees a red edge on any clue that no 精品 level uses and no 斗法 card carries, the scene ids, and the quiet foot (测试 · 旧版) under
  游戏. The player sees none of these, and the player's page lists no `test`, `replaced` or `cut` row.
- **A rung is named by its words, not its id** (Hanli 2026-12-14; 砸寨's 柴房 ladder showed `chaifang-1`): a series level the registry
  names nowhere takes its name from the table's row (arcade-catalog.js gameTiles `levelName`), and tools/levels-table.mjs writes that row
  from the kit's built bundle (`series.<game>.from`: the `words` tools/zhazhai/src/data/chaifang.ts makes) — `--write`
  carries a changed name, `--check` (and tests/levels-table.test.mjs) fails while it is stale. A level of yards (`chaifang-top`:
  one of several dealt a day) names itself in games.json.
- The phone draws the 图谱 from the same modules (linggen-mobile tool/lingjing_tupu.mjs). Not yet changed there (2026-12-10): it must hand
  `tupuContext` the entry tables (`readThings`) as tupu-page.js does, and tool/lingjing_assets.sh take the icons from `entriesOf`; until then
  its build stops on the missing clues.json. Nor does it carry the 「抽屉」 cards yet (`model.beside`: its viewOf picks the views'
  fields by name, so it leaves them out).

**The 图谱: the game's data tables — maintenance mode** 【Decided 2026-12-09; the ref check, the levels table, placeStory, step 4's one reader, tupu.mjs, the made task and the pools 已建 2026-12-09, every level graded and the realm lock (step 9) 已建 2026-12-10, the entry tables (skills.json, clues.json folded in) 已建 2026-12-10, the rest not built】 (Hanli: 「可以, 升级成总表. 里面直接根据故事情节,
标注每个物品, 妖, 小游戏的境界. 按小中大分即可」 · 「网页根据数据文件显示」 · 「这是设计游戏用到的维护模式」 · 「需求是每次调整时代价最小, 尽量动态, 比如我要你在古7
某处加一个小游戏, 你能只改动图谱表就能加进去」 · 「可以, 按分表来做」 · 「现阶段json就足够了」). For the builder only, never the player.
Until it is built, the 图谱 above stands as written (the two catalogue modules); this
replaces those.
- Tables, as the games industry keeps config data: one JSON table per kind of thing, a row per thing keyed by a stable id, tables citing each other
  by id. No database: a few hundred rows, changed, tested and shipped with the code, the phone packing the same files.
  - New: `levels.json` (one row a level, id `game.level`: its realm, its place in the story, and the ids it uses) — 【已建 2026-12-09: the 图谱
    reads a level's realm from it, and the game places the story's boards from its `story` cells (content.mjs placeStory)】. `tools/levels-table.mjs --write` makes it from today's data and
    `--check` (tests/levels-table.test.mjs) fails when it is stale: regenerate, never edit. One row a level of every game the 图谱 lists,
    斗法 a row a foe. The id is `tupu-catalog.js levelKey`: the level's own id in its game (`sadoushou.zaotai`, `fighter.xinmo-3`,
    `shoulu.zl-year-kanlu`, `kapai.yezhu@mengshan`), else its task, else its chat, else the game. A row's `realm` says where it came from
    (`realm_by`): story (games.json's written realm), series (its `grade`), cap (a story fight: the cap of its scene), road (a pool's beast:
    where the road first meets it, `levels/kapai.json` `setup.you`), beast (the beast's clue realm, when later than the road); a level none
    of those grade 【已建 2026-12-10, none 待分级】 by `tools/levels-table.mjs openRealm`, the first source that says where the story stands
    for it — its kit level's `story` scene, its kit `hui` (where that 回 opens), a story level whose task deals it, the game's `stage.from`,
    the 兽潮 nights that deal it — by the cap there, else a hand-written `near` scene (where its people or place are first met), then raised
    to the floor of what it uses (realm_by scene · hui · deal · tide · near · floor).
    Step 3 【已建 2026-12-09】: a board's `story` cell (task, scene, `at`, `seq`, `cut`) and a row's `lv` are written by hand and
    carried by the tool; `hui` and everything else stay generated. Not yet: the rows' hand-written `uses`.
    `skills.json` 【已建 2026-12-10】: a row a 符 · 印 · 诀 — the book's 27, the four it lacked (进退 · 九格落叶 · 内观 · 阴符经 · 生, at their first scenes), and 29 后卷 rows (Hanli 12-10 「好, 按你建议」; draft ~/.cache/linggen-tasks/lingjing-skillpu/draft.md), read by the 图谱 alone. A row's `kind` is one of 符 · 印 · 诀 (a finer one in `skill_kind`). `later_volume` hides a row from the player in one place, tupuContext's entry index (`{ player }`; tests/later-skills.test.mjs) — drop it when the story reaches the skill; `game_design` is an idea, not a built mechanic; `quote_status: 待核` marks the seven quotations not checked against the classic. 坎一 is the 筑基 main sword art; the three 练气大成 skills belong to 古八's skipped years (执事堂 errands); 立川 from 筑基大成, once a run. The 斗法 cards whose names a skill took: 春生 → 藤生, 厚土 → 土垒 (ids kept); 镇岳符 keeps the book's name (第五回). The 17 手印 are not rows yet: nothing
    reads them and nothing is written of them but in `levels/jieyin.json`; they come with a seal's realm.
  - `pools.json` 【已建 2026-12-09, step 8】 (Hanli: 「需求是每次调整时代价最小, 尽量动态」): which levels a pool deals, as ids; how a pool
    draws stays in code. Two kinds. **`mijing.<room>.<deal>`**: the levels of one 秘境 守关 deal (`mijing.guan.shouqiang` · `.sadou` · `.shoulu`
    · `.sadoushou`), nine cells a 重 (one `game.level` id, or a list drawn by the run's seed); the deal row in mijing.json names it with
    `lv_pool` and holds no `lv`; read by `rules/mijing.mjs dealCell`, the one door to a deal's cells. A level into or out of a 重 is one id in a
    cell (the ladder repeats an id across 重 to hold a level, so it is changing a cell, not adding to a set). A game with a series has no pool:
    `levelFor` deals it by his realm. **`drawer.practice`**: the boards the 小游戏抽屉 may deal as practice (task ids): in or out of the
    drawer is one id; read by `rules/drawer-games.mjs practicePairs`. The drawer's unit is a hosted *board* (a task; its level is the
    series' by his realm), not a level, so the ids are tasks, not levels.json rows. **Where a board is hosted stays in the places**
    (`has.games`, rules/rotation.mjs gamesAt: the map's standing boards, errands, gates, Look, balance read it; the pool only says WHICH of them the
    drawer deals), so a pool row carries no `at`; whether it is dealt today is still placeOpen · hostedOpen · seriesShut · boardVaries.
    `tests/pools.test.mjs` locks the shape (a deal holds no ladder of its own; a pool board is a hosted practice board some place
    hosts); `scripts/tupu-refs.mjs` the ids; the proof the move dealt what it dealt before (`tests/pool-draws.test.mjs`) was retired at the
    first deliberate tuning (2026-12-15: the drawer's practice pool trimmed, `drawer.ladders` added). Not moved: 兽潮的梯子 (`levels/tide.json`, already a ladder by realm), `CATALOGUE`, a daily errand's pool.
  - Used as tables as they are: items, creatures, cards, people, places.
  - clues.json is folded into those tables, then deleted 【已建 2026-12-10】. `tupu-catalog.js entriesOf` is the one reader; every reader
    (tupu-page.js, tools/levels-table.mjs, the phone, the tests) hands `tupuContext` the files `entryFiles` names (`readThings`).
    - An entry keeps the 图谱's id (爷爷的弓 is `gong`, its item `old-bow`: the page and levels.json `uses.clues` cite it). A row the game uses
      carries its entry as `tupu` — kind, the book's name where it is not the row's, first · scene · realm · book, an icon where it is not the
      row's `art`, and the other rows it stands for (筑基丹 on `foundation-pill`: `items: ["foundation-pill-9"]`).
    - A thing the book has and no game uses is a row of the file's own `tupu_only` list (items · creatures · people · places/xu · places/ji),
      not a flagged row of the game's list: the game's lists have readers in the browser (the 图鉴 takes every row of people, creatures and
      items), the map and the phone, so a flag would be filtered at each. content.mjs `readJson`, the rules' one door, drops the list; the
      rules' content holds none (tests/tupu-entries.test.mjs). A thing the game comes to hold moves to the game's list, its entry as `tupu`.
    - The page's order of the entries (a card's icons, a section's ties) is games.json `tupu.order`; one not listed comes after.
    - What a level uses that no field shows is its row's `story_uses` in the levels table (written by hand, carried by the tool).
    - The scene a thing is first met in: the 图鉴's `first.scene` where it writes one (it puts the meet card on the stage, rules/codex.mjs),
      else the entry's own `scene`; never both (tests/tupu-entries.test.mjs). The 图鉴's `first.book` (the book's 回) is another fact and
      stays the 图鉴's.
  - One ref check 【已建 2026-12-09】: `scripts/tupu-refs.mjs` declares which column cites which table (the one place a foreign key is written;
    `REFS`); `tests/tupu-refs.test.mjs` reports every id not found. A tombstone (a row `cut`) keeps the ids it had and is not checked.
- An id is never renamed once used: saves, and later a server, cite it (a name may change). A save holds ids only (the bag `{item id: count}`,
  the cards a list of ids); what a thing is comes from the table.
- Later, online play: these tables stay JSON, shipped with each version (or fetched by version for a hot update), the server reading the same
  files — the server's copy decides (drops, damage, purchases), the client's only shows. Player data (accounts, bags, records, friends, teams,
  ranks) goes to a database: Cloudflare D1, a live match in a Durable Object, its result written to D1. The rules are JavaScript, so the server
  runs the same rules engine. The database cannot check an item id against a JSON table: the server checks it when granting, and an id a new
  version removed is carried by a migration (as the save's `cut` today). If items gain per-copy state (a crack, a level), the bag holds instances
  (own id + the table id as template).
- One name: the tables and the page are the 图谱 (tupu.html → tupu.html). The page draws from data alone: the 精品 types, the 物品 / 法术技能
  sections and the task files it reads move from code into the tables 【已建 2026-12-09: games.json `tupu`】. 守炉 is renamed 守家 in games.json, for the whole game (done 2026-12-09: the module's name, its level titles, the 图谱 no longer rewrites it).
  The 塔防 type is shown 阵法 (Hanli 2026-12-10: 「阵法 可以」) 【已建 2026-12-10】: the word is the type's `tupu.prime` name, which the legend,
  the 游戏 view's sections and a tile's kind all read (tupu-page.js kindOf); `mechanic: "塔防"` stays the rows' key, never shown. 问签's 守御 line
  says 阵法 · 兽潮 (qian.json). Not changed: the phone's own words for the type, until the phone 图谱 is regenerated.
- Realm tags: every item, beast and skill, and every small-game level, carries a realm phase (小成 · 中成 · 大成), written in the data and set from
  the story. A lock holds that nothing is tagged earlier than the cap of the scene where it first appears. Why: the 图谱 showed 野猪 in 66 levels and
  18 clues in none — levels were made with no realm for the level or its beasts.
- Picking a level's contents by realm (Hanli: 「练气.中的游戏, 尽量使用练气中的妖, 物品, 手印. 前面的也可以用, 优先用同级别的, 不够用时找前面最接近的」):
  a level's beasts, items, skills and seals are first of its own phase, then the nearest earlier phase; never a later one. A later-phase thing
  in a level fails the checks; "own phase first" is shown on the 图谱 for the builder, not failed. A thing's realm is when it may first appear.
  【已建 2026-12-10, step 9】 `tupu-catalog.js realmFit` is the one place that weighs it, on one ladder (古's or a side line's): the things are
  a row's `uses` clues of the 图谱's item and skill kinds (games.json `tupu`: a person or a place is none) and its seals. A seal's realm
  is its moves' gate (Hanli 10-21: 「古6是系统学习, 前面可以出现简单的, 比如剑诀 等」): a seal some move casts with `from: null` (飞剑's 剑诀,
  the 小招' 单剑指 · 推掌) comes from the start, every other waits on 古六's 掐诀 marks — the realm of the level that hands them out
  (`sealRealms`); a clue a seal names as its own (jieyin.json `seals.<id>.clue`: 剑诀's) takes the seal's. tests/levels-table.test.mjs
  fails on any `hard` (a later thing) and proves the exception is the moves' `from` alone; the builder's 图谱 shows 低 beside a level whose
  every thing is two phases or more below it (`low`; the player's page unchanged). openRealm's floor reads the same function.
- **The realm pass** 【Decided 2026-12-10; stage one 已建 2026-12-10 (step 8 in 守墙关 only, see its line); stage two not built】 (Hanli 2026-12-10: 「等你把基础部分完成, 所有物品, 技能, 关卡都有
  了境界, 我们要重新过一遍小游戏. 让小游戏符合设定, 变得好玩.」). Two stages, in this order:
  - **Stage one, the base** — every item, skill, beast and level carries a realm, and locks hold it. Its ten steps are the build plan of the
    design draft (`~/.cache/linggen-tasks/lingjing-realm/design.md` § 4, Hanli's answers § 7):
    1. every beast a level uses has a realm and `first` 回 (22 斗法 beasts have none today);
       【已建 2026-12-10】 the 18 pool beasts the book has not carry creatures.json `tupu` (first · scene · realm where the road first meets them, levels/kapai.json); tests/realm-tags.test.mjs fails on a 斗法 foe or 阵法 beast without one.
    2. seals no longer raise a level's realm; `cluesOf` reads 撒豆's hordes, bosses and 头目;
       【已建 2026-12-10】 openRealm's floor leaves seals out (a 结印 lesson, nothing else, keeps them; 11 levels dropped); beastsOf reads `boss`, `leader.kind`, a track's hordes (撒豆冲关's five rose to 气·大: they send 鬿雀).
    3. `realmFit` gains `behind` (the highest thing seen by that 回 and not above the level): a level behind it fails unless it writes
       `realm_hold`; a thing whose `first` is later than the level fails unless it writes `ahead_ok` (Hanli: 「可以, 尽量不要, 但允许例外」);
       【已建 2026-12-10】 realmFit returns `ahead` (later 回 or realm; `ahead_ok` is { id: why }, a stale one fails) and `behind` (vs the game's 妖表); tests/levels-table.test.mjs locks both, with bad rows; 11 seal holds wait for step 6.
    4. re-picked beasts: 狰 in the 9 气·小 boar-only levels, 泗水 天马 and 柳湾 领胡 (夫诸 stays at juan 9: 「可以, 不提前, 用天马」);
       【已建 2026-12-10】 泗水 deals 人鱼 · 天马 · 领胡, 柳湾 人鱼 · 领胡; the 9 keep 野猪 with `realm_hold` — 古四 tames the 狰, never fights it (8), 守家's first ladder level teaches 野猪 alone (shiao).
    5. the spells 两印 · 火蛋 (申→午), 缚斩 (卯→酉), 既济 (子→午), and 火蛋 cut from four seals to three (「可以, 用这三个名字」);
    6. one fixed `cast` per level, 1 / 2 / 3 seals ≈ 75 / 15 / 10 %, three only in a game's last one or two levels, the beasts of a 2- or
       3-seal level stronger (「手印越复杂, 法术越强大, 对应要打的妖也相应的强大」);
    7. the cast told to the player: the whole sequence first, each seal as it lands, the result named («两印成 · 火蛋»);
       【5–7 已建 2026-12-10】 `scripts/games/jieyin/cast.js` (castOf · castRows · overCast) is the one place; every seal-offering level
       names its `cast`; tests/jieyin-ladder.test.mjs locks the ladder (one cast a level, seals open at its realm, three only at the end,
       a 2- or 3-seal level's 大妖 / 头目 stronger). Left for stage two: 守家 守火 · 柴垛 · 汲水 name a cast their play never docks;
    8. beast skills in 阵法 (one table, `beast-skills.js`) and four new 阵法 beasts — 豺, 当康, 苍鹰, 冰夷双龙 — in 守墙关 first
       (「可以, 加, 先在守墙关做」); 【已建 2026-12-10, 守墙关】 `scripts/games/beast-skills.js` holds every 阵法 beast skill (realm, name,
       engines, numbers, what it does as events); a kit row only names them; `tests/beast-skills-one-place.test.mjs` locks it (no core names
       a new skill, each skill under the realm of every level and of the beast that has it, each realm a new kind). 守墙关 plays the six new
       ones — 眠 · 合围 · 大穰 · 俯击 · 食人 · 双龙 — opened by the level's realm (`realmPhase`, written back by `tools/levels-table.mjs`),
       shown in the play; 豺 · 当康 · 苍鹰 (古6 · 古7's road beasts, no scene: `realm_note`) take a wave in its three 气·中 levels.
       Not yet: 冰夷双龙 is in the kit and tested but plays nowhere (no 守墙关 level is 基·小); 守家 · 撒豆布阵 · 撒豆 only name their
       old skills — the new ones come to their engines later (撒豆布阵's and 撒豆冲关's came in stage two, see their lines);
       【stage two, 守墙关, 2026-12-10】 双龙 plays in the 游戏厅's 基·小 rung (`zhangshui-shuanglong`, after 兽潮's ladder), its second
       head drawn as a second dragon (`twinArt`); 兽潮's nights play at the rung's realm (`rules/shouchao.mjs` rungAsk → `realmPhase`), so
       食人 opens on 大成 nights, and one of 苍鹰 · 豺 · 当康 comes on about half the nights once met; 灵草谷's night sends 犰狳 and 豺
       with a 豺 头目 (its realm_hold gone). 【2026-12-11】 双龙 is a 兽潮 大妖 too: a made boss night draws among the 大妖 whose every
       skill is open at the rung's realm (games/shouqiang/tide.js bossOf, its own seeded stream — layouts unchanged), so from 基·小 on
       about half bring 冰夷双龙 in place of 合窳, once 古九 is met (rules/reveal.mjs reads a kit beast's 回 from the creatures row
       whose `tupu.beasts` names it: foe-shuanglong `hui` h10); 银月's boss line is the kit level's that brings it. The stored
       levels (tools/tide-levels.mjs `HUI`, the 古八 at most) never hold it. The 药园's seed tray sits in the top bar in portrait (the
       strip the beasts come in by is seen: 大穰, 眠); 合围's two come out 1 s after the call, at spots marked with claw marks first
       (core.js flankSpot → the `flank` event);
       【stage two, 撒豆冲关, 2026-12-11】 its five levels climb by realm, the ladder in that order (they all stood at 气·大 by 鬿雀):
       夜山道 零 (野猪, 蠪侄 one slam) → 黑松岭 小 (狰 · 犰狳 眠, flipping gates, 蠪侄 met again: every slam) → 药园边 中 (lanes, 豺
       合围: run round and the pack slips round to meet you; 当康; 合窳) → 后山 中 (rocks, 苍鹰 俯击: it hangs over where the crowd
       stood, then stoops — standing there it cannot steer 1.5 s) → 山道 大 (鬿雀, all of it but 眠 — the bestiary pass took the 犰狳 off — 合窳 every slam). Realms from what they
       send (levels-table near · tide · floor; a night's row is the ladder's last ending on its beast, sadou/tide.js). A first-time
       human wins 94 · 86 · 84 · 76 · 72 % (200 runs; 94 · 83 · 80 · 73 · 75 % after the bestiary pass), load 179 → 328; a 兽潮 night opens nothing new (its own id: core.js
       `gradedOf`), and 豺 · 当康 · 苍鹰 (and the bestiary pass's six) stay off made nights (`tide: false`: with them in, 筑基小成's typical night fell under
       0.9 × 气·大's — bringing them in is a rung's call, aimed anew). 大穰 is not played here (a clash is over in a second: it mended ~1 hp) — proposals in
       ~/.cache/linggen-tasks/lingjing-stage2/sadou-proposals.md (a paced clash for 当康, a 头目, 鬿雀 食人);
    9. beast skills in 斗法, entering a deck by realm 【已建 2026-12-10: § 牌的种类 「As built (2026-12-10)」】;
       a beast met again more than one phase past its own realm (its 图谱 realm, or where its door's band begins) stands stronger, 气血 and blows × (1 + grow × phases) — 「重逢的妖要变强」
       【已建 2026-12-10: `beastAtRealm` · `remeetFactor`; balance.json `remeet`, `grow` solved by tools/remeet.mjs at h10; tests/remeet.test.mjs;
       stage two (2026-12-11) solves it by his level at each of the road's four hands instead — see 斗法's line there】;
    10. the phone: the board pack and the 图谱 rebuilt. 【已建 2026-12-10】 linggen-mobile tool/lingjing_tupu.mjs builds the player's
       view (`{ player: true }`: no 后卷 row); assets regenerated from this main, phone build 62.
    Also: the 29 stretches over 2,200 字 without play (`tupu.mjs check`) are filled with 主力 boards picked by realm; then that warning fails. 【已建 2026-12-10】 27 filled (25 new boards, 心魔·四重 placed, 板凳末端 moved one paragraph on; four exit passages' tails moved to the next scene's head, word for word). wm-chu has none (its moment is the 23 blows): 数到十九 closes wm-xiqi instead. 【已建 2026-12-11】 the last two (Hanli: 「加入小游戏」), each a scene of its own cut from its passage word for word: 河伯娶亲 → 01-shore (夺路 `hebo-dash`, 筑基小成, before 漳水立起); 入门仪式 → the prologue's end → 00-shanmen, the evening at the gate before 00-waimen (夺路 `shanmen-dash`, 练气零层), so 交 / 不交 waits on no board (tests/shanmen-choice.test.mjs). `tupu.mjs check` now fails on any stretch over the cap, none excepted (tests/rhythm-cap.test.mjs). The six 今 boards added for the cap (下课铃 · 往返跑 · 鸡蛋 · 古籍 · 九尾 · 闭关) pay no 修为 (`play_pay: false`), so 卷一's 今 ends in 新生二层 again (tests/line-xiuwei.test.mjs).
  - **Stage two, after stage one** 【在建 2026-12-10】 (Hanli 2026-12-10, stage one done: 「你过一遍小游戏吧, 按照境界, 妖, 和技能等都对上.
    小游戏提高一点花样, 和可玩性」) — every small game gone through: its realm, beasts and skills made to match, and more variety and play.
    「对上」 is a table a game at a time, from its bots, not from reading: difficulty climbs with realm inside the game (the human-like
    hand's win share), every beast and skill at or below the level's realm (the locks of stage one), what the story has shown turns up
    in its games. Variety first spreads what exists (step 8's six skills to 守家 · 撒豆布阵 · 撒豆, a 基·小 守墙关 level, 兽潮 by realm,
    the deep 秘境 重); a new mechanic is a proposal to Hanli with a prototype. Variety adds no pay. Order: the three 阵法 and 斗法, then
    格斗; the puzzle and rhythm games only need difficulty by realm.
    - the small games 【已建 2026-12-11】: tabled by their bots in realm order (doc/games.md § The small games by realm): the
      rhythm bots' hand pipelined (the serial hand could not press three times a second), 夺路's blocks pressed on the beat and its narrow
      presses moved from 气·零 to 基·小, 抚琴's top rungs harder; 名牌 · 筑基丹 in 本王考考你. Proposals (not built): 对话 · 出示,
      拼图 · 物件, 夺路 · 身法.
    - 守家 【已建 2026-12-10】: 眠 · 合围 · 大穰 · 俯击 in its engine by realm, 苍鹰 (古六) and 豺 · 当康 (古七 on) on its story boards,
      守火 · 雪夜柴垛 · 泗水路 offer no 结印 (`jieyin: false`), a boar-only board's elite stays a boar; doc/games.md § 守家's beast
      skills. 鬿雀's 食人 since 2026-12-11; 冰夷双龙 (双龙) is 瓦砾's 大妖 since 2026-12-11 (its `realm_hold` gone); 兽潮 nights keep 合窳.
    - **撒豆布阵** 【已建 2026-12-10】: a story or ladder level (`realmPhase` on the rung) opens each beast's skills up to its realm from
      `beast-skills.js` (core.js `beastsOf`; what each event means on this road is `BEAST_DOES`); a 兽潮 night or a 今 board opens nothing new.
      零 冲 · 炸 (蠪侄 in the boar boards, a 蠪侄 头目 at 测灵石 · 藏 and 二层巅峰) · 小 吐 · 眠 · 中 合围 (豺) · 大穰 (当康) · 俯击 (苍鹰) · 大 漂 · 食人 (鬿雀) ·
      筑 双龙 (冰夷双龙's two heads at 嗓子 · 往柳湾). Heads per design § 2.3: 狰 (山门), 犰狳 (丹房), 鬿雀 (残局, 定风, 名册, 叶 · 船 — its 冰锥 now
      fits). Σ load (waves only) stays ~1500–1940 h01 → h10; the climb is the skills each phase adds and the sloppy hand's 40/40 at 零
      → 18–30 at 大 · 筑; every board ≥ 35/40 first-time human, idle 0; 灶台 37/40. tests/game-sadoushou-skills.test.mjs.
    - **The bestiary pass** 【已建 2026-12-11】 (Hanli 2026-12-11: 「以守家为例, 所有关卡里都有野猪. 高阶的妖没出现过. 类似的你都查一遍.」):
      every beast a level sends counts, not only its lead — tupu-catalog.js realmFit's `behind.under` names any from below the level's phase
      and the one before, and tests/levels-table.test.mjs fails it unless the row writes `realm_hold` (a hold with nothing behind fails as
      stale); so 野猪 · 蠪侄 stand only on 零 and 小 levels. Kept holds: 今线 boards (今线无妖, 借古), 守家's 游戏厅 ladder (one new beast a
      level), 守墙关's 药园 L5 (one new twist a level). A second lock (`bestiaryGaps`): every 卷一 beast of 气·小 and up the story has met
      plays in some 阵法 level of its own realm. Sixteen came in, each with a 回 (creatures.json `hui`) and board art (local FLUX, the
      same tool as 豺 · 当康 · 苍鹰): 古四's 狼 熊 赤狐 山狸 猕猴 蝮蛇 从从 絜钩, 古五's 蛫 軨軨, 古六 · 古七's 精精 妴胡 獙獙, 古九's
      天马 领胡 人鱼. Three new skills in beast-skills.js, from the book lines: 毒 `du` (气·小, 蝮蛇 · 絜钩: in reach, it stills the
      nearest tower), 皮厚 `houpi` (气·小, 熊 · 軨軨 · 领胡: blows count 0.6 above half its life), 腾空 `teng` (基·小, 天马: once in
      reach it takes wing, faster). 古七's 鯥 stays off the nights and ladders: a 图谱-only beast (`tupu_only`) the rules never see (砸寨 plays the book's; 守墙关's 沂水 errand board, 2026-12-12, the one 阵法 board that sends it). All four kits re-filled
      by tools of the job (counts kept by hp or power): human-like hand ≥ 8/10 on every story board (守家 ≥ 16/20), idle 0; made
      兽潮 nights unchanged — the new beasts are ladder-only there (`tide: false` in 撒豆冲关; the other kits' tide lists name none), and
      守墙关's made nights send 野猪 and 狰 at 零 · 小 only, 狼 · 熊 from 古四, 天马 · 领胡 · 人鱼 at 筑基 (its tide.js SPAN, 2026-12-11).
    - **斗法** 【已建 2026-12-11】: a beast met again grows by his LEVEL, not its phase (balance.json `remeet.grow` { beast: { level: × } },
      solved one row a road hand — h08 四层 alone, h11 五层 with 火柴 and two companions, h09 七层, h10 筑基一层 — by tools/remeet.mjs;
      one factor for 气·中's two hands had made 四层 a wall and 五层 a walkover). Its realm still decides whether: a level under the first
      solved is a first meeting; a 秘境 重's band grows from its first level only. Every grown beast at every hand is won ~45% (25–68%),
      no first meeting moves (tests/remeet.test.mjs). 豺 at 基·小 rose from ~25% to ~40%: 阿禾 alone was charged a full member's growth
      (places/xu.json its `roaming`). Seven beasts got a skill card from their book line — 暗处 狼 (连环), 自詨 从从 (突袭), 虎文 軨軨
      (laid, when struck), 偷鸡 山狸 (吞), 鱼目 妴胡 · 焦根 獙獙 · 马尾 精精 (殒: draw · 灵力 short · 护体) — each past its own realm only; the
      33 beast cards with no picture painted (local FLUX, `tools/paint-beast-cards-flux.py`). The 秘境 重 re-picked so no 重 repeats the
      one before (苍鹰 九格崖's 大妖: 俯冲 is 宝石 now) and weighed (`tools/mijing-fights.mjs`, tests/mijing-fights.test.mjs): each room at
      its 重's opening hand ~65 / 50 / 40% for 妖兽 / 凶兽 / 大妖, a notch harder when a 重 opens on the hand before (一重, the door,
      15 points gentler). A room now grows with the party as a pool does (rules/cards.mjs beastToParty; a 试 never).
      【The party's weight, 2026-12-11】 a companion's worth hangs on the beast (熊 at 五层: 10% alone, 30% with both; 猕猴 at 筑基:
      88% alone, 35% with 阿禾), so party.json `roaming`'s flat share stays what a FIRST meeting is weighed with, and met again a
      beast stands by `remeet.grow` { level: { party: × } } — one cell for the road's party and one for him alone at each road hand,
      solved (tools/remeet.mjs); a cell may stand under 1 where the beast at his level walls him, never worth less than at its first
      meeting; a beast met again inside its own realm grows too (苍鹰 · 精精 · 妴胡 · 合窳 at 五层 were 83–100%). A 秘境 room carries its
      own table (mijing.json `grow`, tools/mijing-fights.mjs, replacing `regrow`), solved to its kind's share as at its opening hand: 四 · 五重 re-entered at 基·小 with 阿禾 are no longer
      walls (tests/mijing-fights.test.mjs, tests/remeet.test.mjs — alone and with the party). 斗法 v4
      (`duel_hp.foe`) stays off. Three new rules of play are proposals (`~/.cache/linggen-tasks/lingjing-stage2/doufa-proposals.md`).
      【收服之试 已建 2026-12-11】 (proposal 3; Hanli 2026-12-11 「1. 做」): a pool entry's `spare` (places/*.json) — held at or
      under a quarter of its 气血 for two of its turns with no blow of his at its lead (the blow that brings it under counts against
      that turn), it is 收服: the fight is `won` (paid as any win), it walks beside him in THAT pool (`state.spared` { pool: [beast] },
      never drawn there again — world.mjs spareAt) and its 钻石 card is his (cards.json `from` kind `tame`, naming the pool). Under
      its quarter and unstruck it cowers: plays nothing, no root strike, holds its 杀招 (「它不敢动了」), its rank still strikes; struck, it fights on
      whole. Decided in one place, battle.js `spared` (SPARE: ¼, 2 turns, locked in the door's setup); the chip under its 气血
      (battle-card.js spareWords, ≤ 20 字), a mark on its bar, the 收 seal; 银月's cue `spare` (fightsay.js, awake and asleep) and
      her `tamed` word after. Built for the 泗水's 天马 alone: the book never meets it; the 狰 is the book's to tame (wm-yaoyuan's
      radish — the 药园外 pool deals it only before), the book kills the 犰狳 (古七), and their pools (凶崖 · 暗河) and 太行 would be left
      with one beast or none. A careful player who tries for it (tools/shoufu.mjs) gets it ~24% of fights with 阿禾, ~11% alone, winning less (42 / 40% against the
      band's bare player's 51 / 54%, unchanged from before); tests/shoufu.test.mjs (rule, one place, data, settle, 银月's cue — each with a seeded break).
      【当康 已建 2026-12-12】 (review § 4.5, 「收服阶梯，一境一只」): the first 收服 moves to 气·中 — the 药园外's 当康 (`spare`; the book
      never meets it, 「见则天下大穰」), its own 钻石 card (当康 2/3 护主, 入阵回 2, its plate); the floor closes it at 基·小, so it is met
      to be spared at 气·中 and 气·大, and 泗水's 天马 stays the 基·小 one. 银月 teaches it once: her `spare` cue only while nothing is
      yet kept (rules/look.mjs `spare_teach` → fightsay.js cuesOf `teach`). Trying for it at h11 (tools/shoufu.mjs): spared 41% of
      fights with the road's party, 35% alone.
      【realm floor 已建 2026-12-12】 (Hanli 「确保玩家筑基中, 不至于抽到练气初的游戏」): a pool deals a beast only while its own realm
      (图谱 `realm`) is his phase or one under (world.mjs `overFloor`, asked by poolUp — the one place; tests/pool-floor.test.mjs:
      at 筑基中 no 古四 beast is dealt anywhere). A floor, not a ceiling: 合窳 at 暗河 for 练气小成 and 人鱼 by the Si from 古七
      stay. 上山路 · 蒙山前山 · 黑松岭 · 断碑 deal nothing from 练气大成 (a quiet stretch, as a series with no level for him); a pool the floor
      leaves one beast sits out too (Hanli 11-07 「打完换新的」), so 后山 at 基·小 deals by night only (鬿雀 · 猲狙) and nothing from 基·中. tools/remeet.mjs sets a beast again only where its pools still deal it (the cells of hands under the floor left `remeet.grow`, 135 → 63).
- Maintenance mode 【placeStory 已建 2026-12-09】: a level's place in the story is one row. Its `story: {task, scene, at}` puts the board after
  paragraph `at` of the scene's whole text (none: after the last; boards at one `at` ordered by `seq` — the table's own order is generated,
  so it cannot decide). `content.mjs placeStory` derives the rest at load: the scene's `show` and `offers`, its exits, where the text breaks
  (`story`, then `story_after` — one part, a list of two or more), and the task's `game` and `deal.lv` (the row's `lv`). The rules are the
  ones the data already kept: offers = show in all 98 board scenes; every exit but a stay waits for the last board; the refusal line follows
  the board — it lives on the task row (`refuse`), an exit's own wins (wm-mijing's 灵石). One task, one live cell (喂饼's four levels play
  as one board: the cell is on `bread.one`; 讲堂's 结印 is the task's `alt`, no cell). The scene and task files hold no wiring: a scene its
  whole text and its own cards and exits, a placed task no `game` / `deal.lv`; placeStory reports any that do and the lint fails on it.
  - The kits' `story` (and a story level's `hui`) is written back by `tools/levels-table.mjs --write`, `--check` failing when stale. A
    level no cell places keeps its `story` as it is: a story level swapped out stays off the ladder, as before.
  - Old saves (`fitWorld`): a story board offered, not done, whose scene the save stands in no longer (between scenes: whose scene is not in the save's chapter) is let go, and
    offered again at its new scene; a board done stays done (its new scene's exits pass). Measured a no-op on every played-to scene and
    fixture save; a save set down by hand past a board it never played (seeded, jumped) has that board let go on its first load.
  - Cut = `cut: <date>` in the cell, the row kept as a tombstone: placeStory cuts the task (`cut`, its game) as a board taken off the story
    always was, so an offered one is let go and Look never draws it; the 游戏厅 keeps the level. Placing a task cut before step 3 (`cut` and
    `game` on its task row) means taking both off that row too.
  - Step 4 【已建 2026-12-09】: one reader, `scripts/story-cell.mjs storyCellOf(content, task)` (the live cell, else its tombstone;
    `cellLevelOf` the level an in-row game — dash, 格斗, 太鼓… — holds for it). Look, pay, series, the 秘境's board cost, stats and the
    tools (numbers, td-story, art-packs, board-bots, play-human, arcade-rhythm) ask it; tests/story-cell.test.mjs fails on a second
    reader of a row's place. games.json's live rows hold no `scene` / `hui` / `realm` and no story group (the content lint fails on
    one); a story level's realm is written in levels.json (`realm_by: "story"`, carried by the generator, with a person's `_` notes).
    A story board needs no row: the 游戏厅 lists a cell no row of its game names as a chip of that game, named by its task's title
    (arcade-catalog.js gameTiles, `levels`), and the 试玩 of a model-played board deals its task's `deal` (arcade-board.js
    arcadeRow). A row naming a task stays only where it carries content (`levels`, a name or deal of its own, a game's door); the
    lint refuses one that only points at its cell. A cell may point any game with a live row, and the lint says when it has none. The 游戏厅's 回 tags read `levels/rhythm.json`; history (`replaced`, `cut` rows) keeps its own scene and 回. The
    page's hand-kept kinds (the 精品 types and their colours, 对话's family, the icon kinds, the 物品 / 法术技能 sections, the task
    files, the kit groups) are games.json `tupu`; the 游戏厅's line order is the book's.
    - A swap of game = moving the `story` cell to the new game's level (and its `lv`) in levels.json — nothing in games.json; the
      游戏厅 lists it under the new game at once (tests/story-cell.test.mjs). Then `node tools/levels-table.mjs --write`,
      `node tools/arcade-rhythm.mjs`, and `levels-table --write` once more (a cell's `hui` is read off the rhythm table). A swap onto a kit whose table is its games.json row (守家) writes that row's generated `story` mark too.
    - A play link names a level by its levels table id, never a row's place in games.json (decided 2026-12-09, no forwarding of
      the old `n=` links): `?level=<game>.<level>` (a 斗法 foe `kapai.<foe key>`, a tile's own door its row's key), a board the
      story replaced `?old=<game>.<task>`; `scripts/play-address.js` is the one place that writes and reads it, and rhythm.json's
      boards carry it (`address`: the cell's id). A level plays one way, as its 游戏厅 chip: on the game's own row, its level dealt.
    - games.json `games` holds what plays now; the rows the story replaced or cut are its `history` (story-cell.mjs historyRows;
      the 游戏厅's 旧版, a cut board's pay and deal read it there; the content lint keeps the two apart). A 旧版 board hands its
      own levels to its module.
    - A board that becomes a scene's last needs a `refuse` on its task row.
  - 改回原文 (`rules/revert.mjs`) writes a scene's whole text and refuses a change that would add or drop a paragraph before a placed board.
  - tests/place-story.test.mjs: the one-time snapshot (load gives exactly what the hand-written files gave on c8d607c1b — retired by the
    first deliberate change of the story), the lock, move · swap · cut, the kits' write-back, the saves.
  - Add, remove or move a board = one row; swap one game for another in a place = two rows (the `story` cell moves). A new level still writes
    its kit content.
  - A task made for a new row 【已建 2026-12-09, step 5; tests/place-story.test.mjs】: a cell whose `task` has no row in tasks/*.json gets one at load
    (content.mjs `makeTasks`, before placeStory wires): `kind: board`, `period: once`, the level's name as the title, `grant {table: task, units: 2.5}`,
    `stars` as the game's other story boards have them (the one most write; none if it has no other), no `how` (a task writes one only to replace its
    game's) and no `done_line`; its exits refuse with levels.json top-level `defaults.refuse` (carried by `tools/levels-table.mjs`, written by hand). It
    carries `default_words: true`, and `tools/tupu.mjs check` lists every such level as 待写 first, before its steps (a warning); writing the row in tasks/*.json replaces it.
    Not done until step 4: the 图谱 catalog still lists a level from games.json's rows and the task files, so a row given a `story` cell with no games.json
    story row is dropped by `tools/levels-table.mjs --write` (the kit marks it `story`, the catalog then lists it nowhere) and `check`'s "levels table is current"
    fails on it; the game itself loads and plays it (tests/place-story.test.mjs).
    An id a tombstone holds is never made again (placeStory reports it). The default line: 「这里的事还没完。」 / "The business here isn't done yet." — no
    exit line today repeats more than twice and each of those names its scene's own thing; the commonest shape is "…的事 / 功课还没(做)完" (7 of 104 exits).
  - `tools/tupu.mjs` 【已建 2026-12-09, tests/tupu-tool.test.mjs】: `where <回|scene>` (the text by paragraph, where each board sits, the 字 read between
    nodes, over 2,200 flagged — to choose `at`) · `check` (the checks in order, stops at the first failure, `explore --fast` only when a story
    cell changed against main) · `preview` (prints the commands that install HEAD into a scratch engine; runs none) · `save <回|scene>
    [--out FILE] [--install]` (a save played to the start of that 回; no flag writes nothing; `--install` writes the builder's own Mac save
    after copying the old one to `~/.cache/lingjing-state-before-<ts>/` — Hanli 12-09). The 图谱 page under `?dev=1` shows each story card's
    level id, scene and `at`.
  - Every round of tuning that passes its checks is installed straight onto the builder's Mac (Hanli 12-09). Undo is git. Editing on the page is
    optional.
- Then a pass with the builder over every small game and its beasts, items and skills, in many rounds of small changes.

**Skip, timing, art** (Hanli 11-03: 「跳过, 我们统一改成右上角的关闭按钮了. 不需要卡住」; 12-09: 「"留"按钮可以删掉」):
- **One way out, top right, from the first moment**, on every board of the story's page and the phone: **✕** (不玩了). No
  stuck wait, no question asked, mid-fight or mid-clock alike. No module draws its own skip. A story fight's card, a scene's
  riddle board carry the same ✕, and it passes them. Only the 游戏厅 keeps a 留 beside its ✕ (this browser's
  收着的棋局, arcade-board.js).
- **✕ puts it away, and never pays** (2026-11-04, Hanli at 执事堂's 象棋残局: 「点关闭, 结果给奖励了」): a story board goes on
  as after a win and never comes back; a board he chose, an errand's too, is put down (收手) — no pay, no 体力, the errand
  still open to play later; a 游戏厅 board is dealt again. **A 小游戏抽屉 round's ✕ cancels the round** (§ 小游戏抽屉: before
  his first move free, after it half the round's 体力, nothing paid). A 秘境 room is the run's own (撤).
- **No paid skip anywhere.** `skip` or `leave` on an errand's board puts it down, unpaid; he may drop the errand on the
  wall as ever. A lost board costs its 体力 in full (`task lost`, sent for a pure board's own loss and a mount board's loss
  dealt again in place).
- **A skip pays nothing** — no grant, grade or mark. What the story needs lives in the task's
  `gives` (paid even on a skip); rewards live in `grant`. Skipping never blocks progress.
- **Timing taps act on pointerdown**; every window ≥250 ms; 回看 opens over a board and pauses it.
- **Board art never takes the full stage** — only the story view and fights do.

### Per-回 gameplay plan 【在建】 (Hanli, 2026-10-15)

Every 回 gets a gameplay pass so play keeps pace with reading: the book's own actions as boards in
their scenes (`tasks/h<nn>.json`), fights, and enough beasts and finds to farm its stage quest.
回 by 回, in order.
- **古八 done** (2026-10-21, tasks/h09.json): one board, one fight, both in 09-dabi — **守家 · 丹房看炉** (`danfang-kanlu`,
  守家's 古八 story level: 闵丹师 cannot leave the lit furnace, the 后山's 鬿雀 dive at it; it gives the 十年黄精, the
  九节聚气方's 君, fed to the 饭桶 for three 三转聚气丹 — the book's night, played) and the **腊八 final** on the way on
  (`foe-jiuceng`, a 九层圆满 whose 金刃 gasp between blades; 火柴 in hand from the first turn, the book's sword; ~49% bare over ten save seeds, more with pills). Told: 《金丹》 and the 挑料
  (a quiz, a pick), 定风's candle and 进退's pine bough (no kit's verb), the 回家 night (09-qulao) and the 筑基 (09-cliff,
  its card and 大场面). The 后山's 猲狙 · 鬿雀 (`from: h09`) and 兽潮 farm the two stage quests (八层 · 九层).

| 回 | Boards | Farming | Done |
|---|---|---|---|
| 古四 (h05) | 小周天 · 药园巡夜 (both 守家) — no more | 后山崖顶: + 狼 · 熊 from h05 → 9 after the 狰 is tamed; 32 things to find or loot in 观内 | 10-21 |
| 古六 (h08) · 古七 (h11) | tasks/h08.json · h11.json | 后山崖顶's beasts by `from` | 10-15 / 10-20 |
| 古八 (h09) | — | — | the 丹药 agent's |
| 古九 (h10) | 斗法 · 老井 (01-laojing, a 试 with 阿禾; the take passage split word for word) | none: no stage quest, all of 卷一's map open | 10-21 |

### 小游戏 · the main line and its side paths (Hanli, 2026-12-11)

The rule for every small game (Hanli: 「原著故事是主线, 走一个分支岔路出去就是一个小游戏的场景」 · 「主线本身的小游戏, 就是lingjing里的游戏.
分支的游戏可以是游戏池里抽取的」 · 「地点最好能和故事里对上, 或者附近. 技能和妖也要对上. 但具体发生的事情可以小游戏里编一些」):

- **The main line is the book.** A main-line board plays the book's own moment, where its scene stands, as the book tells it.
- **A branch game is a side path off it**, dealt from the game's pool by his realm (one series, rules/series.mjs `levelFor`; never
  below his realm's floor). Each series is ONE ladder: each next level harder, with one new thing, never an easier repeat.
- **Place, beasts and skills follow the book**; a place is the book's or one near it (worlds/jiuding/places), a beast does what the
  book says it is (beast-skills.js, the one place). What happens there may be invented.
- **Read the book first** (story/jiuding-lu) before writing a level's place, beasts or lines.

守家 is the first game built this way (the review: ~/.cache/linggen-tasks/smallgames-review/shoujia.md § 4–5):
- 【已建 2026-12-11】 its beasts as the book says (狰 steals and is caught · 犰狳 金克木 · 蛫 御火 · 熊 绕后 · 狼 嚎 · 野猪 顶);
  三重's two ways per talisman from 古七 (core.js FORKS); the 14 long-stretch story slots from 古四 on are branch slots
  (levels.json `deal: series`; 古二–三's five stayed 小满's own stone-throwing boards, before 银月 and the 符 — four of them branch slots since phase 2, below — and the 今 line's
  three keep theirs, 今线无妖) dealt from an 18-step ladder (games.json `series.shoulu`, levels `realm: branch`, graded by load bands; one new
  thing a step: 顶 · 两群 · 柴垛 · 狼嚎+寒符 · 熊绕后 · 野狰偷火 · 蛇咬符 · 犰狳金克木 · 蛫御火 · 皮厚 · 豺合围 · 苍鹰俯击 · 雷符 (古七 on) ·
  当康回血 · 三重两路 · 鬿雀叼符 · 大妖合窳 · 冰夷双龙), each in its own invented episode at a 沉鼎山 place; the main line's 守火 ·
  柴垛 · 泗水路 · 药园巡夜 (now with its herb thief) · 头几夜 · 丹房看炉 stay the book's boards (tests/shoulu-branch.test.mjs).
- 【已建 2026-12-13, phase 2, no new art】 (tests/game-shoulu-roads · game-shoulu-ground · shoulu-branch)
  - Roads: a level lays one road or more (`roads`; core.js roadsOf, read in layLevel alone), each in from off the board to the
    furnace; a wave group names its road (`road`: an index, or 'each'), a beast walks its own all its life (roadOfB). A road may
    look like a cliff path (`look: 'cliff'`, drawn dashed).
  - Ground: a spot whose third item is 'road' is on the road and takes 土墙 only (core.js spotTakes, the one place);
    `flood: { wave, spots }` (水涨) washes the low spots' talismans off as that wave is called, paid back as sold, the spots shut;
    `rubble: [spot]` (瓦砾) buries spots until dug (`dig`, 40 灵石 or the row's).
  - 褚先生's two that do not fire, no 三重 ways: 木藤 (`mu`) roots the ground beast in reach nearest the furnace; 土墙 (`tu`) stands
    on the road, three beasts biting it at once, raised again (and whole) by its upgrade. 鯥 joins 守家: 张翅 and 拖牛 (an ox
    dragged back to the river; struck down, it is back). 三重: the board's pick now takes every way somewhere (焚地 where slow beasts
    are two in five, 冰封 never at a 大妖).
  - The ladder, 25 steps, one new thing each: 零 顶 · 两个口 · 路分岔 · 柴垛 — 小 寒符 · 狼嚎 · 熊绕后 · 野狰偷火 · 蛫御火 · 皮厚 —
    中 蛇咬符 · 犰狳金克木 · 豺合围 · 苍鹰俯击 · 雷符 — 大 当康回血 · 三重两路 · 鬿雀叼符 · 大妖合窳 · 木藤 · 土墙 · 鯥拖牛 — 筑基 双龙互救
    (小) · 水涨 (中, 漳水岸) · 瓦砾压位子 (大, 邺城水门). 古二–三's four boards whose scene has no 守 (练功 · 石阶 · 门板 · 正殿) are
    branch slots now and deal 零's 小满 steps; 交租 stays the book's. On the way through the book every step from 零 to 中 is dealt
    once (17 slots: 零 4 · 小 6 · 中 5 · 大 2), and once he has held one of 守家's story boards the ladder never deals him below its
    phase (`series.shoulu.floor: "story"`, rules/series.mjs storyFloor).
  - 灵草谷 · 田埂上一夜 (`lingcao-shouye`, 09-lingcao after ¶6 — the hoe handle — before 「三个人在田埂上蹲了一夜」): the valley's
    two field ridges, one from each end, join before the herb rows (the furnace, drawn as the bush), 猕猴 and 山狸 then 精精 and
    妴胡, 阿禾's 木藤 with the talismans; the 犰狳 itself is the scene's card fight after 三更, not on the board, and its 出手 waits for the board (rules/core.mjs
    fightHeld: the first scene with a board before its fight). It follows 看炉
    (09-year) with no board between, a kept pair (tests/arcade-rhythm KEPT_PAIRS): the review puts both in 古七.
- 【已建 2026-12-14, phase 4 — the ladder follows the book; reverses the branch slots above】 (Hanli 2026-12-14, on the 图谱's
  「58 关 · 剧情用到 28 关」: 「一共58, 前面的对应剧情前面的章节, 比如古1对应1-2 关,古2对应3-6, 然后里面的妖, 手印, 功法也要对应. 现在有点乱,
  前面的关卡没用在剧情里. 后面关卡没有更难, 还一直在打野猪」; the mapping: ~/.cache/linggen-tasks/smallgames-review/shoujia-phase4.md;
  locked by tests/shoulu-book.test.mjs, which replaces shoulu-branch):
  - No 守家 series and no branch slot: each of the 17 slots names one fixed level (its levels.json row's `lv`, the cell moved onto
    that level's row; the task id, pay and done line kept, the title the level's name). One cell added: 古九 漳水岸 · 二十五只船
    (01-jingtai ¶12, `jingtai-shuizhang`), 古九's only 守家 board. Dropped, no place in the book under the reading cap (two boards a
    scene; each other 古七–古九 place already holds two): 沂水东岸 · 牛圈 (守墙关's 沂水 board tells 鯥), 灵草谷 · 第二夜, 黑松岭深处 · 合窳
    (守墙关's 黑松岭 night tells it), 空桑 · 一堵土墙, 漳水岸 · 冰夷双龙 (the book's dragons are 01-rise's card fight) and 邺城水门 · 瓦砾
    (华容道's 瓦砾 is the moment); the 游戏厅's own five (石坳灶火 · 上山路 · 药园药炉 · 后山丹房 · 黑松岭九转), their places the book's
    boards now; and 后山石缝 · 蝮蛇 (no 蝮蛇 in the book). 29 levels, every one the story's (the daily 再守一炉 aside).
  - games.json lists them in the book's order (as levels.json places them), and the 游戏厅's ladder is that list (shoulu.js
    ladderOf); the 图谱 orders a 回's chips by the 节奏 table (arcade-catalog.js seatOfTask).
  - What he has by then: 小满's own night before 古四; 木藤 from 古六 (褚先生; 演武场 · 大比前一夜 gives it, no 雷符 now); 雷符 and
    三重 ways from 古七; no boar from 古五 on; 古九 sends 基·小's road — 天马 · 领胡 · 人鱼 join 守家 (守墙关's art, at 守家's scale) with
    鬿雀. 古八's 讲堂 · 木藤 ends on a 合窳 (the book shows it from 古八), the one 大妖 a story board sends (雷符's 天击 way is
    picked there). 土墙 is in no story board now (空桑 dropped).
  - Harder by chapter: each 古 回's mean load (tools/td-story.mjs loadOf) and its hardest board above the last, 古一 4.9k → 古九 18.8k;
    the 今 line rises on its own; every board won by the human hand ≥17/20, idle 0.
  - A save from before: statuses are by task id, so what he won stays won; a board ahead of him deals its fixed level.
- 【待建 phase 3, new art or a scene; its ladder steps dropped 2026-12-14, phase 4 above】 沂水 鯥, 黑松岭 合窳 and 漳水 双龙 as main-line boards: 沂水's main-line board stays 砸寨's
  throw and 漳水 is 斗法's (双龙 护人), so each is a ladder step at its place for now (鯥拖牛 at 沂水东岸 · 土墙 with 合窳 at
  空桑 · 双龙互救 and 水涨 at 漳水岸). 黑松岭 is a scene now (09-heisong, 守墙关 phase 3, above), and its night is the main line's —
  守墙关's `heisong-tuqiang` (the climb, the 土墙 that splits, the 合窳 last) — so no 守家 step tells it: the 土墙 step is
  `sj-kongsang-tuqiang`, 空桑 · 一堵土墙 (2026-12-13; was 黑松岭窄坡): the hollow mulberry's village one road from 凫丽山, the
  silkworm sheds the 合窳 comes for (it eats insects and snakes).
  Still to come on the ladder: 蠪侄, darkness, 喷嚏符, wind, 困阵, 聚灵阵, 猲狙, 合窳 climbing the cliff.
- 【待建】 筑基·中 and 筑基·大 of the later volumes (制水符, 连弩车, 八门) take over from 水涨 and 瓦砾 when they are written.
- 【待建】 the other games' side paths, the same way, one series each.

守墙关 is the second (the review: ~/.cache/linggen-tasks/smallgames-review/shouqiang.md):
- 【已建 2026-12-11, phase 1, no new art】 褚先生's 五样 as three cards from the 结印 spellbook (金刃 a row band · 木藤 holds and
  roots, struck harder · 土墙 a mound the ground beasts stop at and bite), 相克 by the spellbook table on every hit (core.js
  ELEMENT); 犰狳 one rule, 金克木 (no armour, no 壳); 古四's 絜钩 · 赤狐 · 山狸 · 猕猴 · 蛫 · 妴胡 on the wall. The 13 long-stretch
  slots are branch slots dealt from a 19-step ladder (games.json `series.shouqiang`, a `kit` series: its levels the kit file's
  `realm: branch` ones, listed by id; load bands 零 → 筑基·小), one new thing a step: 头一道墙 (飞剑 + 银月's two cards; 剑阵 is 小成's) · 头目 · 两条小路 · 剑阵火符+絜钩毒 · 赤狐一串 ·
  狼嚎 · 熊皮厚+山狸 · 犰狳金克木 · 蛫御火+寒符 · 木藤 · 金刃+苍鹰 · 当康回血 · 豺合围+雷符 · 妴胡 · 土墙+鬿雀 · 大妖合窳 · 獙獙 ·
  天马腾空 · 人鱼+领胡. The main line keeps 守白菜 · 抬鹿 (eased) · 断肋以后 · 凶崖石台's four 火蛇 (`xiongya-huoshe`, new: wm-tama ¶1,
  before the 踏马符). No 狰 after 古四; 野猪 only at 零 and 小 (the ladder and the made nights, tide.js SPAN; 古四's 狼 ·
  熊 fill a 中成 night, 古九's three the 筑基 ones). Leads name only beasts their waves send (tests/shouqiang-branch.test.mjs).
- 【已建 2026-12-12, phase 2, no new art】 (tests/shouqiang-shapes.test.mjs; the ladder tests/shouqiang-branch.test.mjs)
  - 合成: three cards of two families (`combo`, no family of their own, max 1), their numbers the spellbook's (`spell`): 冰藤 寒 + 木
    (the vine's hold frozen, then 冰锥's slow) · 缚斩 木 + 剑 (a held beast cut by 缚斩 at its held ×) · 烟 土 + 火 (a 火符 by the
    standing earth wall drives the ground beasts back and stands them lost). Offered only on a level that names it, once both
    families are at Lv2 (core.js COMBO_AT), always among the three then, one a game; till then each offer leans to a family it
    waits on (`comboWants`). Never on a made night (tide.js deals by family). Each first comes on its own rung: 秘境冰藤 (中) ·
    演武场烟 (大) · 黑松岭二夜 缚斩 (大).
  - The wall's shapes, decided in core.js alone: two sections (`sections: 2`; either half down, the wall is down) · split (`split:
    "boss"`: whole till the 大妖's first strike breaks it in two) · from behind (a wave group's lane `back`: up from below the heroes,
    biting the wall's back; he turns round, his swords from the other hand) · climbing from below (`view: "up"`, the play's alone:
    one Y in play.js turns the board; the engine plays it unturned) · a plank (`plank`: a low wall from the start that slides back
    once, then holds). New rungs: 凶崖背后 (from behind, 中) · 药园两段墙 (中) · 黑松岭寨坡 (climbing + split + 合窳, 大).
  - 凶崖石台's fourth 火蛇 now comes round behind him (第五回: 「从他背后」), one a wave.
  - 金刃 · 木藤 on the made nights from 大成, 土墙 from 筑基 (tasks/world.json shouchao.phases; levels/tide.json remade).
  - 沂水东岸 (`yishui-lu6`): a branch slot at 沂水, not the main line — the book's own 鯥 (09-yishui ¶8) stays 砸寨's throw (Hanli's
    placement, 10-20), and no 古七 scene near it has room for a board that is the book's (09-xie, the one under two, opens a winter
    after the kill). The 西墙 red tag of ¶2 posted again once 09-yishui is played (quests/xu.json `xu-yishui-lu6`, an invented
    second 鯥), its board `yishui-ban` at 渡口 (tasks/world.json; never hosted, never the drawer's), wall mode — 鯥 (the 图谱 row's `beasts`, a story board's only: no 回, no night or ladder sends it) with its 张翅 (beast-skills.js: in
    reach every few seconds it stands drawing breath, open ×3); 孙二狗's plank slides 三尺 and holds; 阿禾's 荆棘 is his from the
    start (`start`), not offered. Not the review's 格子 board: the wall kit, the plank its new shape.
  - The ladder is harder: 25 steps, the human hand's mean wall left falls band by band — measured on 60 seeds a rung 零 0.88 ·
    小 0.79 · 中 0.72 · 大 0.67 · 基小 0.54 (main before: 0.93 · 0.89 · 0.94 · 0.83 · 0.82, not falling); the test's marks 0.86 ·
    0.78 · 0.69 · 0.60 · 0.52 ±0.08, each band under the one below by 0.05 or more (tests/shouqiang-branch.test.mjs WALL_LEFT). Knobs
    `wall` · `rangeY`, a few `hpMul` · `bossHp` · `bossSpeed`; the load bands unchanged.
  - 窄坡's split is seen: its 合窳 marches, roars at the range line, then charges (`bossSpeed` 10, a pace on its crawl — not its
    hp; core.js spawn) and breaks the wall in two in 25 of 60 human games (10 of the test's 20); in the rest the 土墙 mound holds it
    short of the wall. Its wall is 2400 so a split half still stands to the end (won 58 of 60); `bossHp` 0.8 so a spell still
    shortens its fight by a fifth (load 18630, inside 大成).
- 【已建 2026-12-13】 phase 3 (Hanli 「上面的都按你建议做」): 黑松岭 on the main line and the boards' places painted.
  - The book's 黑松岭 tag (第八回 ¶123–175) is a scene now, `09-heisong` (h09, between 09-yanceng's 入秋 and 09-qulao; ¶177
    「八月里，瞿老叫他上了一趟崖顶。」 on its way on, off 入秋's). Its board `heisong-tuqiang` (levels/shouqiang.json, task
    `heisong-tuqiang`) stands after ¶12, the 合窳's cry before 「墙从当中裂成了两半」: climbing (`view: "up"`), the 土墙 that splits
    (`split: "boss"`), 阿禾's 藤 from the start, four waves of 鬿雀 (古八's beast; the book's night has only the 合窳) and the 合窳
    last. The human hand wins 58 of 60, the split seen in 59; an idle hand loses every seed (tests/shouqiang-shapes.test.mjs). The
    one 大妖 on the main line (tests/td-story-climb.test.mjs).
  - The reading cap (2,200 字) asks a second beat before it: a 撒豆布阵 branch slot after ¶8 (`zl-heisong-kusheng`, its level the
    series' by his realm).
  - New art (tools/paint-shouqiang3-flux.py, local FLUX, the kit's comic style): eight backgrounds — 凶崖石台 · 沂水河滩 · 黑松岭窄坡 ·
    漳水水门 on the book's boards, 演武场 · 讲堂 · 柴房后院 · 秘境石室 on the ladder's — each set on the levels at its place
    (`art.bg`; `art.night` drops the sun shaft); the 火蛇's own three frames (no more 蝮蛇 tinted); six card icons (金刃 · 木藤 ·
    土墙 and the three 合成, no more 结印's pictures); 孙二狗's plank on its stakes (was drawn in code); the dead 蛫 shell on
    凶崖石台 (`art.props`, a picture only); the 土墙 whole and its broken half (`art.half`: split, the two halves stand apart).
- 【待建】 a front-facing hero for the climb (he still shows his back on a board climbed from below). 漳水 stays 斗法's on the main
  line; its backdrop serves 漳水边 · 冰夷双龙 and the ladder's 漳水 rung.

五子棋 is the third (the review: ~/.cache/linggen-tasks/smallgames-review/wuziqi.md § 4–5; Hanli 10-19: 「五子棋是好游戏…可以替代9宫格游戏」):
- 【已建 2026-12-11】 phase 1, no new art. The four rivals ai1–4 are gone; the series (games.json `series.wuziqi`) is 15 of the book's
  people, each with one new thing, every phase 零 → 筑基大成 its own (the phases below are phase 1's; phase 2 regraded them by the measure) (two or more through 筑基中成, one at 大成; tests/wuziqi-ladder.test.mjs):
  零 孙二狗 头一盘 · 马小宝 他先下 (执白后手) — 小 周衡 九手为限 (限子) · 阿禾 她会堵 (公道) — 中 马小宝 会堵又先下 · 秦雁 二十手 — 大 闵丹师
  炉眼 (pits) · 瞿老 稳当又先下 · 周衡 年底二十五手 — 基小 阿禾 筑基之后 · 褚先生 阵形 (a cross of pits) · 孙二狗 老辣十五手 — 基中 秦雁 松根 ·
  瞿老 定风 — 基大 褚先生 验层 (老辣 + 先下 + 阵形 + 三十手). The people and their faces are people.json's (秦雁 is `neimen-shijie`);
  their places and turns come from the 13 boards cut 10-28 (games.json `history`) and the book. games/wuziqi.js plays the rules
  (`side` · `limit` · `pits` · `eye`; the person `foe` · `face` in the foot — a board that names its own rival, the 阵, keeps it).
  Graded at first by a formula of the rival's strength and the rules; the hands won less phase by phase to 筑基小成, and above it
  could not tell 基小 · 基中 · 基大 apart (7.5% · 5.3% · 5.6%) — phase 2 grades by the measure itself.
- 【已建 2026-12-11】 困阵 (`mijing-zhenyan`, 古五, the one main-line board) as the book has the stone (五:133–137): eight pits round
  an empty centre, his first stone only there (「你往正中按一下，它现在就开」); pressed, the pits lift and the 阵 plays white
  (公道). Its own deal, no level of the ladder.
- 【待定 Hanli】 the dealer's floor (no step back after a won story board, one rule in `windowOf`) touches every series: not changed.
  九州's places, 奇遇 and the 秘境 room's rules meet the ladder's 沉鼎观 people; whether those become local people is his call.
- 【已建 2026-12-12】 phase 2, no new art: new rules, each an element of the series (`rules`, `teach: "levels"`) first met at a
  level that brings it alone, none graded below it (tests/wuziqi-ladder.test.mjs): 中 秦雁 一炷香 (`clock`: 15 s a stone, out of
  time loses — on the story page too, live-games.js `onStepped`) · 马小宝 偷子 (once a game, after his 3rd–5th stone, a second
  stone, never a five or a four) — 大 褚先生 藏经阁 棋谱 (习题, VCF in three) — 基小 褚先生 五手 (VCF in five) · 闵丹师 禁手 (black
  by the 连珠 rules: 三三 · 四四 · 长连 refused and named) — 基中 褚先生 冲四活三 (VCT in three) · 瞿老 国手 (ai5: its VCF and VCT,
  a hold against his, thought off the page as 象棋 is; thirty stones) — 基大 褚先生 五手连活 (VCT in five). 23 levels, two or
  more a phase 零 → 筑基大成.
  - 习题: positions from seeded self-play (tools/wuziqi-puzzles.mjs), each proved by games/wuziqi-solve.js — five within N of his
    stones against any answer, by threats of its kind only, none within N − 1; the table carries the solver's digest and holds
    exactly the ladder's puzzles. On the board a stone that is no threat is refused; the rival answers as the defender who
    holds out longest. Graded by depth as the review has it (「按几手胜分级」, VCF from 大成): VCF 50 + 5N, VCT 70 + 5N.
  - The rivals graded by the measure (tools/series-grade.mjs `rival`): each level and the story's 困阵 played by the three
    hands, 50 games each (tools/wuziqi-sweep.json, replayed in part by the test); the score is their losses in a hundred, plus
    a declared 6 for a clock (no hand is short of time). Bands 0 · 20 · 52 · 62 · 75 · 85 · 93. The hands' wins against the
    rivals by phase: 零 98% · 小 64% · 中 45% · 大 36% · 基小 19% · 基中 12% · 基大 3%; on seeds the table never saw (50–99):
    97 · 63 · 38 · 33 · 16 · 10 · 4. 中 and 大 are close: without the clock level (its +6 declared) 中 measures 33% held out,
    as 大 does. 困阵 measures 45 → 练气小成, its own scene's.
- 【待建 phase 3】 boards by place (石桌 · 河床卵石 · 崖顶青石); 定式开局 (from 银月).

华容道 is the fourth (the review: ~/.cache/linggen-tasks/smallgames-review/huarong.md § 4–5; Hanli 12-06: 「越往后, 花样越多, 难度越高」 ·
「确保玩家筑基中, 不至于抽到练气初的游戏」):
- 【已建 2026-12-11】 phase 1, no new art. The series (games.json `series.huarong`) was 68 levels (69 after phase 2: 零 9 · 小 23 · 中 7 · 大 10 ·
  基小 8 · 基中 7 · 基大 5), each its own `grid` and a Chinese
  name, graded by fewest moves (bands 零 0 · 小 17 · 中 30 · 大 40 · 基小 63 · 基中 88 · 基大 115): the 11 first rungs (落石 · 头一回 …
  绝壁 · 最后一道缝), 37 of the 45 layouts of the 15 story boards cut 10-28 / 11-04 (井台 · 挑水回来 · 一 …), each in its row's people
  and look (`labels` · `exit` · `art`: crowd, wali or the rock; the 2×2 is 小满, as its art; not its `start` / `win`, the book's
  lines of its 回) — 瓦砾's three are r1a–c mirrored, and five lie one to three moves from another level (困阵 · 西廊 · 老松's) —
  and 20 found by `tools/huarong-search.mjs` (read-only: every board of a piece set, one search back from the won ones, each
  board's fewest moves) — five for 小成's top (21–27: 井台 · 打水的人多了 … 老松底下 · 一地松塔, in its rows' looks) and 15 for 中成 → 基大. 横刀立马 (116) is not one: r3c lies three moves into it. Every phase 小成 → 基大 holds
  at least three of its own (小成 39, the rest 4; phase 2 thinned 小成 — below); 小成's unplayed go lowest first, 17 → 27 over its 39 days, 34 of them 17–20. The knob (`grid` · `par` · the look) is the one way a level reaches
  the page (rules/series.mjs knobDeal: Look's places, the 秘境 room, the 游戏厅); a 秘境 room on a save dealt in a knob
  the series no longer names (the old `rung` · `layout`) is laid again from its level on load (state.mjs knobCarry), no second reader.
- 【已建 2026-12-11】 口子 (古五) plays its own layout (29 moves, one fallen rock), no longer `huarong-r2a`'s; no ladder level plays
  as a story board's layout or as another level, the same shapes or mirrored, nor lies six moves or fewer from one
  (tests/game-huarong.test.mjs; the nearest kept are seven apart).
- 【已建 2026-12-11】 一炷香: a level past 练气零层 carries `par` = 2 × its fewest + 10 (games/huarong.js parOf); the incense counts
  down beside the moves, goes out at the par unwon (only 重来 plays on), and a win gets stars by its moves (★★★ within 3/5 of the
  par, ★★ within 3/4: starsFor) — so its pay (play_pay.stars) and a 秘境 room's 气血 (mijing.hurt) read them. 练气零层 levels
  and the story's boards (人堆 · 口子) have no par and no stars: they play and pay as before.
- 【已建 2026-12-12】 phase 2, no new art: the review's six rules (§ 4.2 · § 5 二期), two a phase over 中成 · 大成 · 筑基小成, each the series' element (games.json
  `series.huarong` `elements` → a level's `rules`, `teach: "levels"`: first met at the lowest graded level holding it, rules/series.mjs
  ownTaught) — 中成 不动的块 (`fix`: a lowercase letter in the grid; 祁长松 on the 石坎, 五:83) and the door moved (`door`: up · left ·
  right; 逆着人流 五:403, 渡口 · 收船, 石厅 · 侧边的口子) · 大成 冰面 (`ice`: a pushed block slides on until it meets something; 腊八 ·
  伙房门口, 六:113) and 两个人 (`two`: Z in the grid, 孙二狗 — he leaves by the exit's mouth, and 小满 is out only after him; 五:403–407)
  · 筑基小成 断梁 (`beam`: X, wali's beam — it moves only while 小满 stands against it, 九:397) and 潮水 (`tide`: every `tide` moves the
  water takes the bottom row, two at most; a soaked block is stuck, 小满 under it ends the board, only 重来; the door is up). The
  level that brings a rule brings no other; none below 中成. The one place a move is decided is games/huarong.js `moveOf` (the page,
  its 问询, the bot, `fewestOf` for tools/series-grade.mjs, tools/huarong-search.mjs's sampling of boards under a rule). Drawn in
  code over the existing art: pins and a dashed rope on the pinned block, a name tag on a marked block, the gap and its tag moved,
  an ice sheen, the water rows and the next one faint; a line under the board for each rule (under the tide one line, its countdown with its rule, and no door line: the tag shows it, and a
  375×812 phone keeps the arrows in view). Every rule board is proved by `solve`,
  its fewest moves asserted, played through `act` to a win on its last move and by the bot within its par, and each rule changes the
  board (tests/game-huarong.test.mjs; a door-up board without the tide is the door-down board upside down, so huarong-search
  reads it as that one and no two levels lie six moves apart either way). 17 rule levels: 中成 一人宽 31 · 逆着人流 34 · 收船 36;
  大成 伙房门口 41 · 侧边的口子 44 · 带上孙二狗 44 · 像水撞上一根桩 48 · 冻成一面镜子 54 · 坑底 55; 筑基小成 断梁 64 · 潮水 66 ·
  一块砖一块砖 74 · 涨潮 74; 筑基中成 河面封冻 90 (ice) · 伤了腿 91 (two) · 撑住 95 (the beam); 筑基大成 往上爬 118 (the door up). No rule is new past 筑基小成, as
  § 4.2 has it (its 基中 is the 5×6 board, its 基大 横刀立马 bare).
- 【已建 2026-12-12】 小成 rises: the 37 retired layouts kept one or two of each board (20 of 小成's 17–20 cut: the 二 · 三 of a
  board, 困阵's twin of r1c), and four found for 22 · 24 · 25 · 28 in the cut boards' looks — a new save at 小成 is dealt 17 → 29
  over 23 days, no move count more than four days running (phase 1: 17 nine days, 18 eight, 19 twelve; the lock in
  tests/game-huarong.test.mjs).
- 【已建 2026-12-13, Hanli 「华容道那几个都按你建议」 (row 9VUVBzQd9P)】 古九 瓦砾 is a main-line board again (levels.json
  `huarong.wali` at 01-tower ¶30, before 「一块砖一块砖地往外刨」; 守家's branch slot there is gone, its ladder untouched): digging
  老胡 out at the 水门, by a rule of its own, `lift` (撑梁, huarong.js moveOf): the 2×2 断梁 lies on him and never slides; once
  nothing but 小满 touches it and he stands flush against one whole side, a push (or a tap on it) props it up — the beam leaves
  the board, the win, always the last move. 47 moves, no incense: 47 is the ceiling of a fixed 2×2 that must be dug clear on a
  4×5 (every piece set, the beam at every place, searched whole), not the review's ~60. It grades 大成 by moves; its realm is the
  story's, 基小. The win line is the book's 撑起来, the done line 「梁底下是老胡。」.
  问询 costs a star (huarong.js `starsWon`): once it has lit a move, a win under the incense gets one star fewer, never under
  one; the first tap (the goal, the rule) is free and 重来 keeps the mark. The board says so under the incense before the tap
  (「点 ? 看一步，少一颗星」), and after (「用过 ?，少一颗星」). A board without a par (零's first meetings, the story's) keeps a free
  问询 and no line. 拼图's 问询 is unchanged.
  The dealer's floor, every series (rules/series.mjs `storyFloor` · `windowLo`, read by windowOf): the window starts no lower
  than the phase of the highest story board of that game he has won, never past his own phase — a 小成 player who won 口子 is
  not dealt 零 again. series-grade prints each series' windows under the floor at its worst and fails where it would empty a
  phase (none does). 人群自己挪 and the 5×6 board (review § 4.3) are not built.
撒豆成兵 (撒豆布阵 and 撒豆冲关) is the fifth (the review: ~/.cache/linggen-tasks/smallgames-review/sadou.md):
- 【已建 2026-12-11, phase 1, no new art】 both kits are series (games.json `series.sadoushou` · `series.sadou`, `kit`, load bands
  零 → 筑基·小) that declare `shown: "beasts"`: a level is dealt only once the book has shown him every beast it sends
  (rules/series.mjs `shown`, rules/reveal.mjs beastOpen; the old 回 swap `revealedOver` is gone). Wherever they are met off the
  story — 拾遗 · 奇遇【已删 2026-12-16: the rerun's qiyu.json went】 (no more `climb`), the 秘境's rooms (no made night, no `lv_pool`), the 石室's practice — the series deals by realm;
  where nothing fits, the place or room sits out, never an easier level (a 中成 player before 古七: every 中成 rung sends 豺, so a
  重 whose floor is 中成 draws no 撒豆 room). A story slot never sits out: past his window it falls back to a shown level.
- 撒豆布阵: the main line keeps 守灶台 (a 白日梦) and 火把围柴垛 (古二: 家丁 for the 柴垛, no 大妖, and the mirror's light — a strip
  that warns, then holds the squad still where it stands; core.js BEAM). Its 22 long-stretch slots (16 古, 6 今, retitled
  「· 岔路」) are branch slots dealt from a 19-step ladder, each its own real night at a 沉鼎山 place, one new thing a step: 头一道门 ·
  红卡 · 蠪侄炸 · 纸甲墙 · 火弹 · 熊皮厚 · 冰符 · 犰狳吐+眠 · 两个大妖 · 豺合围 · 连珠 · 苍鹰俯击 · 雷符 · 鬿雀 · 穿云 · 分兵 · 换命 ·
  天马腾空 · 双龙; the first two rungs have no 大妖 (蠪侄 is met in 古三). Tuned by a per-rung `dps` so a first-timer wins 85–95%
  (tests/sadoushou-branch.test.mjs). No 狰 after 古四: no ladder level and no story board sends one.
- 撒豆冲关: branch-only, ten levels 零 → 筑基·小 (phase 1; phase 2 below) (the five 游戏厅 ids kept, four of them remade, five new: 蒙山前山 翻符门 · 石坳 熊 ·
  柴房后 蝮蛇 · 凶崖石桥 犰狳 · 泗水岸 天马), in ladder order in the kit file (下一关 climbs it); from 气·小 on a hand that takes the
  good gates but never dodges loses every level (tests/game-sadou.test.mjs). The kit's 兽潮 nights are unchanged.
- 撒豆冲关 phase 2 【已建 2026-12-12】: nineteen levels 零 → 筑基·大, nine new rungs between the old, one book thing each (the
  news list in tests/game-sadou.test.mjs): 老林子 蠪侄's true head (三回: only the true head counts, the next one's pine needles
  shake first) · 柴房 聚气丹 (丹门: its soldiers fall twice as fast in their first fight) · 秘境岔口 门闩墙 (a number to beat, a
  toll to break it) · 石室 五行门 (相生 in turn, out of turn +1; a HUD ring shows the turn) · 黑松岭 合窳's cry (八回: struck while
  it cries, from inside its reach) · 讲堂 夯实门 (÷2 a tier up: 豆兵 → 纸甲兵 → 铜人, the kit's `tiers`) · 漳水 冰夷双龙 (筑基·小:
  stood, not struck — `hold` blows) · 漳水 鬿雀 (筑基·中: struck free a tier up, carried off gone) · 漳水 相克 (筑基·大: the
  element met at 双龙 counts its blows, 水来土掩). 相生 is wuxing.js FEEDS (derived from BEATS); the weak moments are
  games/kit/weak.js (both kits); roots are stamped from creatures.json by games/kit/roots.js. Score adds walls and a hold boss
  (tools/td-story.mjs loadOf); bands 筑基中 365 · 筑基大 380. A tier is armour too (the kit's tier `slam`: 纸甲 takes 0.6 of a slam,
  铜人 0.4), so 鬿雀's freed soldiers pay. Measured (review 2026-12-12; the first-time hand on the lock seeds lock|0–19, and 200
  runs): every new rung 15–19 of 20; the climb falls 189 → 146 of 200, its top steps wider (泗水天马 140 → 冰夷双龙 157; the
  test lets a step between 筑基 rungs rise 18). What the player does pays: freeing 鬿雀's soldiers 154 vs 125 of 200 (144 vs 125
  without the armour), ending on 土 at 水来土掩 154 vs 97.
- 撒豆布阵 phase 2 【已建 2026-12-12】: seven branch rungs 气·小 → 筑基·大, one book thing each, every field off by default (the
  old levels' bot runs unchanged): 老林子 九个头 (气·小: 蠪侄's heads one a column, only the true one harmed, the next shakes first) ·
  讲堂 褚先生的五样 (气·中: a 五行卡 turns along 相生 at each hit and holds its face near the line; taken, its element's power — 水
  冰符 · 木 缠 · 火 火弹 · 土 补墙 · 金 穿云, the kit's `wuxing` — and the squad takes that element) · 黑松岭 哭声 (气·中: 合窳 stone
  between cries, ×2.5 while crying) · 讲堂 奇正相生 (气·大, 八回: 正 pierces up one column, 奇 spreads to the others; a toggle that
  never moves the aim) · 崖顶 抢回来 (气·大: 鬿雀's carried 豆兵 struck free come back a tier up, kept till time up gone) · 漳水 土克水
  (筑基·中, 九回: the squad's element weighs every blow on the 大妖's root, wuxing.js clash squared on this rung — `ke: { pow: 2 }`,
  土 on 冰夷's water dragon ×2.25, 火 ×0.56; the 五行卡 holds its face 25 out, so there is time to turn it to 土) · 漳水 只许挡 (筑基·大, 九回: 冰夷双龙 cannot
  be killed; stand five charges out of their column). Every blow to a 大妖 passes one place (core.js blowMul / hurtBoss). Bands
  筑基中 2900 · 筑基大 3000. Measured: the human hand 18–19 of 20 on each rung, the idle hand loses every one; a weak moment read
  against ignored 19 vs 13 (heads), 18 vs 7 (cry). 相克 bites (review round, 2026-12-12): a hand that plays the cards for 土
  wins 18 of 20 (90 of 100), one that plays them for 火 7 of 20 (19 of 100), one that takes them as they come 12 of 20 (54 of
  100); the human hand 19 of 20 (80 of 100), 冰夷's dragon at 11500.
- 【待建 phase 3】 ink backdrops (new art).

拼图 is the sixth (the review: ~/.cache/linggen-tasks/smallgames-review/pintu.md § 4.2 and § 5 一期; Hanli 12-06: 「越往后, 花样越多,
难度越高」 · 「确保玩家筑基中, 不至于抽到练气初的游戏」; 10-28 「拼图也少一点」 stands — the story deals one 拼图, 石室四壁, below):
- 【已建 2026-12-12】 phase 1, no new art. The series (games.json `series.pintu`) is 16 levels, each its own fields and a Chinese
  name; the knob is `n` · `swaps` · `turned` · `peek` · `par`, the one way a level reaches the page (knobDeal). Every piece out lies
  in one ring and the turned pieces lie a quarter, a half, three quarters in turn, so every deal of a level asks the same fewest
  moves (games/pintu.js fewestOf). Graded by `pieces` — the pieces to set right, out of place and turned, twice that where the picture
  is put away — on declared bands (零 0 · 小 8 · 中 12 · 大 20 · 基小 30 · 基中 46 · 基大 63). One new thing a phase, each phase at
  least two levels of its own: 零 两处 · 三处换错 (no incense) · 小 一炷香 on 3×3 · 中 4×4 · 大 turned pieces · 基小 5×5 · 基中 过目不忘 (the
  picture beside the board shows `peek` seconds, then is put away; back once whole; 重来 shows it again) · 基大 6×6.
  `pintu-r0`…`r4` keep their ids (an old save's `seen`, `climb_were`, a 秘境 room's `lv`: knobCarry relays an old `rung` knob).
- 【已建 2026-12-12】 一炷香 as 华容道's (games/kit/incense.js, one parOf and one starsFor for both): `par` = 2 × fewest + 10 past
  练气零层; out unwon at the par, only 重来; stars by moves, so play_pay.stars and a 秘境 room's 气血 read them.
- 【已建 2026-12-12】 The picture follows the place and the errand: games.json pintu `pics` (rules/board-pics.mjs, the one reader;
  Look's dealOf lays it on the deal). A place board is its own painting (the one backdrops.json names for the place); an errand open
  where he stands shows the thing it names, or — none painted yet — its place's, the table saying so (`lacks`: 经 · 门神 · 灶王像 ·
  蒸屉 · 护身符 · 屋顶). Each painting carries `win`, the square of it the board is cut from (left, top, side in its heights;
  games/pintu.js windowOf; none: the middle square), and `most`, the largest grid before two tiles look the same (a swap board can
  look whole and not be: tools/pintu-twins.py measures it in the window). The windows leave out the bare paper at a painting's foot
  and the far views' empty sky and water (琅琊台 the stele's foot and the grass, 淮水渡口 the boat and its hut, 广陵 the wall under
  the willows), so all nine places that deal 拼图 read to 6×6 in their own painting, every rung. Past `most`, the page's own list
  (zhengdian · waimen · the ink map; 沉鼎山 left it, twins at 3×3). A 秘境 room keeps the 重's backdrop, the 奇遇【已删 2026-12-16】 its own three.
  The phone's pack carries the table (board-kit.json `pics: table`). 饭堂的蒸屉 and 孙二狗的护身符 no longer speak of 七巧's seven
  pieces; 修屋顶 is played at 藏经阁, the hall that leaks (外门 deals no 拼图 since 10-28), its tiles laid back.
- 【已建 2026-12-13】 Hanli 12-13 「拼图那几个也按你建议」 (row JwzAOWjBjn; the review's § 6):
  - 石室四壁 (五:159) is the story's one 拼图: `shishi-sibi` at wm-shishi, after the pits and before the walls are told (levels.json
    `at: 3`), ahead of the 隐身符's board. The carvings are 「极浅，极细」: the picture beside the board pales at each move and is gone
    at the eighth (`fade`, by moves not the clock; back once whole, 重来 shows it again). 3×3, every piece out, the incense — 练气小成's
    pressure with the fade on top (piecesOf 11.25, under 中成's 12). The chamber's painting (places/mijing-shishi) until its walls'
    carvings are painted. One 拼图 a 回 (tests/story-zhuli.test.mjs).
  - 五色碎布 (三:285) is a rung, `pintu-wuse` at 练气小成: no picture, a 4×4 cloth of the five colours run into one another (I Love
    Hue's board; `hue: wuse`, games/pintu.js CLOTHS), its four corners pinned (a dot; never moved, a tap refused), five pairs out,
    the incense. Its sixteen squares are no picture — the corners stand for it — so 中成's 「十六块」 is still the first picture in 4×4.
  - 锔 is the ladder's top (筑基大成): `pintu-ju7` (6×6, seven shards, 5 nails) and `pintu-ju8` (6×6, eighteen turned, eight shards,
    6 nails, the highest score). Once whole the bowl's cracks show (drawn on each piece, so they turn with it), and the nails —
    exactly the fewest that can (games/pintu-mend.js: shards seeded until the fewest cover is the level's) — must hold every crack;
    a nail on a point where squares meet holds every crack through it. Nails in reading order run out on every deal; a nail taken
    back is a move; 问询 lights the next point or a nail to take back. Graded ten pieces a nail. The picture is the place's until
    the bowl is painted.
  - Each rung brings one new thing and no rung two (tests/game-pintu.test.mjs): 小 the incense, then the cloth; 中 a picture in
    4×4; 大 turned pieces; 基小 5×5; 基中 the picture put away; 基大 6×6, then 锔. 过目不忘 (`peek`, the clock) stays 基中's new
    thing: the 石室's fade is the story's own deal, by moves, and no ladder level fades.
- 【待定】 问询 costing a star: the rule is 华容道's job (row 9VUVBzQd9P), wired into 拼图 once both land — not a second copy here.
- 【待建 phase 2】 a missing piece (three to pick from), two and three pictures mixed, two-sided pieces (review § 4.3), each
  first met at its phase. 【待建 phase 3】 new art: the bowl in seven or eight pieces (for 锔), the three 秘境 maps, 灶王像, 门神,
  the charm, the 石室's four walls as faint carvings (water · the man with the basket · nine cauldrons · the empty grid and the fox).

象棋残局 is the seventh (the review: ~/.cache/linggen-tasks/smallgames-review/xiangqi.md § 4.2, § 5 一期; Hanli 12-01: 「好像重复的,
没有新意, 残局可以越来越复杂」 · 12-06: 「越往后, 花样越多, 难度越高」 · 「确保玩家筑基中, 不至于抽到练气初的游戏」):
- 【已建 2026-12-12】 phase 1, no new art. Every puzzle carries its mate pattern (games/xiangqi-puzzles.js `mate`, one of 14 in
  `MATES`: 白脸将 · 双车错 · 马后炮 · 大胆穿心 · 小兵逼宫 · 双马饮泉 · 车马冷着 · 闷宫 · 重炮 · 卧槽马 · 弃车引将 · 沉底炮 · 挂角马 ·
  铁门栓), read off the mate its forced line ends in (the first nine: the pattern they are named for); its piece count is `piecesOf`.
- 【已建 2026-12-12】 The series (games.json `series.xiangqi`) is 15 levels where it was five depths, each a Chinese name, its
  `puzzles` and a `cap` (the most pieces a board of it holds; no level's cap above the next one's): a level a pattern or two to learn
  (白脸将, 双车错 · 零; 马后炮, 大胆穿心 · 小兵逼宫 · 小; 双马饮泉 · 车马冷着, 闷宫 · 重炮 · 中; 卧槽马, 弃车引将 · 沉底炮 · 大;
  挂角马 · 基小; 铁门栓 · 基大), then the old book's boards of the patterns met (残谱 · 三步之内 · 大; 古谱 · 四步杀 · 基小; 古谱 ·
  五步杀, 古谱 · 大局 · 基中; 古谱 · 满盘 · 基大). A level that brings a pattern holds no other, so the first board he plays
  there, by the place or by the seed, is the one its name says; the patterns met before are the 残谱 · 古谱 levels'. Two or more of its own at every phase 零 → 基大. Score `mate_board` = 10 × the
  deepest mate + the cap; bands 零 15 · 小 18 · 中 38 · 大 43 · 基小 55 · 基中 66 · 基大 68. 练气's levels deal mates in three or
  less, 筑基's in four or five: 61 of the 67 puzzles; the six shallow crowded ones (a mate in three or less on 16–19 pieces) are
  dealt by no level — 筑基 deals no mate that shallow and 练气 no board that crowded (tests/canju-deal.test.mjs lists them).
- 【已建 2026-12-12】 The patterns are the series' `elements` (each level's `mates`), and the series teaches its own
  (`teach: "levels"`): a pattern is first met at the lowest graded level holding it — the level named for it — and taught once his
  phase reaches that level's (rules/series.mjs ownTaught; tools/series-grade.mjs grades by the same rule). By grade, never by what he
  played: a player who first meets 残局 at 筑基 is dealt it all the same.
- 【已建 2026-12-12】 The knob is `puzzles` · `name`: the place deals one of the level's puzzles he has won least (rules/canju.mjs);
  the 秘境 room and the 游戏厅 lay the level's puzzles and the seed picks one (games/xiangqi.js newGame). The goal line
  names the level he is on (「马后炮」 over 「红先，1 步内将死」). An old 秘境 room's `depth` knob is let go on load (state.mjs knobCarry).
Phase 2 (Hanli 2026-12-13: 「上面的都按你建议做」, the review § 6):
- 【已建 2026-12-13】 **Branch-only.** 象棋 has no main-line board: the book has no game of it. No levels.json story row, no
  teaching board (`teachingBoards` is empty); its tasks are the place boards and the 秘境 room (tests/canju-deal.test.mjs). Its
  places: 执事堂 (周衡's 差事), 圯桥, 函谷关, 褒斜道 (the review's 「谁会下棋」), 后山崖顶 (houshan, where 七星聚会 belongs), and 稷下,
  kept (off the list, but a place of scholars); 荆山 lost its board. NOT done: the list's 讲堂 · 藏经阁 · 饭堂 (a new game in a
  place's `games` turns the pool's rotation there, and 讲堂 is another job's) — 待建. The 秘境 room reads 「前人没下完的一局」 — a game left unfinished, not a mate puzzle.
- 【已建 2026-12-13】 **守和 · 七星聚会**, the 16th and last level (基大, score 79: depth 6 + cap 19). 《百局象棋谱》's first game, 七星聚会:
  红 plays the old book's 43 moves (or his own) and wins by lasting — 43 red moves without being mated (`held`), or the same
  position a third time with not every red move since a check (`repeat`); the third time with every red move a check — his own
  长将 — is his loss (`perpetual`). A last move that
  lets a mate in three through loses (`doomed`). 黑 replies from the book while 红 stays on it; off the book, black plays a mate
  within three if it has one, else its best defence two deep (games/xiangqi.js holdReply). The bot holds it by the book; a careless
  first move loses (27 of red's 31 first moves meet a mate within three). The element is 守和 (`shouhe`, MATES), held by this level
  alone. Proved by the game's own search (tools/canju-pool.mjs hold-write → games/xiangqi-hold.js, digest-locked): no red mate within
  6 from the start, none within 5 at any red turn of the line, no black mate within 5 after any red move of it. NOT proved: that
  the whole game is a draw beyond those depths, that the last position (车兵 vs 车卒) is a dead draw, or that the repetition rule
  here equals the real one (one simple rule: third occurrence; 长将 loses). The dealer deals it wherever 象棋 is dealt (one
  dealer, rules/series.mjs levelFor); 后山崖顶 is its place by name only — binding a level to a place would be a `windowOf` rule.
- 【已建 2026-12-13】 **The patterns lit in the 图谱.** Each of the ladder's 15 elements is a 图谱 entry of kind 杀 (games.json
  `series.xiangqi.tupu`; tupu-catalog.js ladderEntries — no table of their own, no 回), shown in the 法术技能 view's 杀法 · 守和
  section and as an icon on every 残局 level holding it (cluesOf, the one decider). A pattern is lit once a board of it is won:
  read off `puzzles_won` (rules/canju.mjs canjuMatesWon, by the `tupu` verb — rules.mjs tupuRead, a read that writes nothing, not
  even a missing save; tupu-page.js asks it for the save the page is opened with); unwon ones are dim; with no engine to ask, nothing
  lit and nothing dimmed. No save field. What lights: a win on the game page (a place board, the drawer, the 秘境 room — `win`
  counts the puzzle, rules/canju.mjs canjuWon); the 游戏厅 itself counts nothing.
- 【待建】 一炷香 (a time limit), 连环局 (the next board from this one's end), more holds and more puzzles a level from 《橘中秘》,
  each proved mate in exactly N.

### 新小游戏 — proven mechanics, the book's actions (Hanli, 2026-10-16)

Small games stay between passages, or the player only reads; the weak ones go. New ones borrow
mechanics millions already love (the mechanic only; names and art are ours), each from a book action:

| Mechanic | Where | Status |
|---|---|---|
| 割绳子 physics puzzle | 喂饼 (第一回 00-cave, its one board): cut vines, use wind and stones so the 饼 reaches the hurt fox (银月's first meeting) | **built** 2026-10-16 (`games/bread.js`, levels in `games.json`; 饼角 = stars on the save, `stars` in Look) |
| 愤怒小鸟 · 砸寨 | every throw in the story as a level of 砸寨 (tools/zhazhai): 射鹿 (第二回), 暗河 (第五回), 芦苇里那一等 (古七) — place, target and ammo per level, the card law | **the beats** since 2026-10-20 (doc/games.md § The throws; the old 射鹿 board `deerarc` deleted) |
| 夺路 one-tap runner | 顺风溜 (古七) first; now a story kit across 卷一 (`dash`) and the 秘境's 险道; three modes, two orbs and a mini gate in the series' 御风 row (games.md § 夺路 — modes) | **built** |

Rules: 60–90 s, one thumb, instant retry; three stars (stars set the reward, a balance.json knob);
fewer and better; local only, no LLM in the loop;
physics from a small vendored MIT library (matter.js), no network.

### AI mini-games 【已建 · 本王考考你 · 今's 聊天 · 对对子 removed 2026-12-14 · 银月的心事 removed 2026-12-21】 (Hanli, 2026-10-15/16)

**The AI talks, plays roles and judges fuzzy things against a rubric; the rules decide outcomes
and pay (capped).** Token cost counts: a few rounds, on a cheaper model.

| | Game | Shape |
|---|---|---|
| Cut | 对对子 | was 卷一's 褚先生 at the 讲堂 after 古六 (below) — removed 2026-12-14 |
| **Built** | 本王考考你 | 银月 has him draw a thing they met and names it (rules/kao.mjs, games.json `drawguess`) — a 小游戏抽屉 round |
| **Built** | 今's 聊天 | the 今 line's phone chats, the reverse 二十问 among them: the model asks and guesses (doc/games.md § 今's 聊天) |
| Later | 天干地支教学 | a teaching board must teach from zero first (no prior knowledge), then test — what the cut 密室 lacked |
| Later | 猜灯谜 | festivals, both ways |
| Cut | 银月的心事 | her one question a day → 恩仇簿 — removed 2026-12-21 (below) |
| Later | 斗嘴 | with 马小宝, judged by rubric |
| Later | 论道 · 飞花令 | with the 稷下先生, 银月 joins |
| Later | 说书接龙 | 吴婆婆讲古 |
| Later | 下棋陪聊 | the engine moves, 银月/Ling talk |

rules/aigames.mjs (录's animals), worlds/jiuding/aigames.json (numbers are declared defaults for balance.json):
- **砍价 was removed 2026-12-14** (Hanli: 「砍价也可以去掉了」): the shelf's button, its panel (kanjia.js), the `haggle` verb and its rules, 银月's "short of stones" word and the 主页's 「差 X · 可砍价」 are gone; a shelf sells at its list price. An old save's `haggle` is dropped on load.
- **对对子 was removed 2026-12-14** (Hanli: 「这3个, 都删了吧」, with 押宝 and 砍价; the 图谱's 「抽屉 · 每日」 top section went too): the 讲堂 game (rules/duizi.mjs, its Duizi and Couplet tools, `duizi` guide, the card, the English rhyming ladder with rhyme.js and rhymes.json, the drawer kind, 图谱 row, 问签's `duizi` 宜 tag, and the stage-row machinery only it used: games.json `stage`, tools/arcade-saves.mjs, its fixtures, the `stage` realm basis) is gone, with no stand-in. An old save's `duizi` is dropped on load; a drawer offer or round pinned on it is let go. **Kept:** scripts/couplet.js and worlds/jiuding/tones.json — the 聊天's couplet rounds (games.json chats of kind `couplet`, games/jinchat-games.js) still check a 下联's form with them — and 论道's 对对联 (the 稷下 scholar's word game, judged by Ling).
- **银月的心事 was removed 2026-12-21** (Hanli: 「yinyue的心事, 不太好玩, 去掉吧.」; designed 2026-12-15 as 「每天可以问一句，答案记进恩仇簿」): her daily question card over the stage, its `xinshi` verb and rules (rules/xinshi.mjs), Look's `xinshi`, the question pool (worlds/jiuding/xinshi.json) and its lint, the page's and the phone's card, and the 差事 forks' next-day question are gone, with no stand-in. An old save's `xinshi` is dropped on load; the 心 entries already in its 恩仇簿 stay and are read as before (the ledger no longer writes a new one). tests/retired-games.test.mjs locks it.

## A day, real-life chores 【已建】

- **The day resets two things**: **问签** (one
  签 a real day — § 问签 below) and **the day's 人间功课**.
  Beside them, as 体力 allows: the spine, errands, fights, the road.
- **今日传闻 was removed 2026-12-14** (Hanli: 「去掉吧」 — strangers' errands chaining drawer games, no tie to him, 银月 or the story): Ling's `Tale` tool, its seeds, its pay tables and its 差事 · 每日 way in are gone; an old save's tale is dropped on load.
- **Mini-games, 炼丹 and 论道** are played on the stage, levelled by realm — as
  a scene's boards, the 小游戏抽屉's card, or where an errand asks; never a
  daily chore. 论道: 飞花令 · 成语接龙 · 对对联.
- **Real-life chores** (`~/.linggen/quests/<app>.json`, each app's **menu**):
  the game names no app; done is the app's own record (`done_at`), never
  self-reported; only due/done/when cross. The book shows **one pick a day**
  from the rows that are neither `once` nor fixed (hash of day + save + id;
  alternating 💻/📱 when he has both), and the fixed rows — 传音 (its own pay)
  and 炼体 (gongke.json `daily`) (Hanli 2026-11-12: 「每日任务太多也不太好, 可以每天换一个」;
  rules/chores.mjs dailyPick); others done anyway are `not-today`.
- **The set, 2026-11-02** (Hanli 「任务设计可以, 按你说的做」). Principles: always
  finishable (an app publishes `due: false` when a chore can't be done now,
  and the rules hide it — never shown as not done); ≤3 taps except real-life
  acts; device-filtered (rules/chores.mjs `playerDevices` · `fitsDevices`, the
  one helper 开府 shares: a Mac-only player never sees a phone row, nor wins
  one as the pick). Row fields: `id kind period device due how open title
  reward stamina pool done_at` (`how` {zh,en}, ≤20 words, shown on the 事 row
  as 怎么做 beside the app's button). Daily: 问安 linggen-greet (engine, a
  message to 银月 that day) · 炼体 health-steps (5000 steps, the phone's fact) ·
  养神 health-sleep (≥7 h, the phone's fact; due only with recent sleep data,
  and steps and sleep both only once a phone has sent the fact) · 核账
  cfo-review · 琴心 dj-listen (a song to its end) · 巡山 shifu-glance (Mac, the
  System page). Weekly pool: 分账 cfo-sort (due: something uncategorised) · 观宝库
  cfo-invest · 问诊 health-report (due: this week's letter) · 清扫洞府 shifu-scan ·
  护阵 shifu-security · 扫尘 shifu-clear (due: a clearable) · 点歌 dj-pick (a play
  from the agent's suggested set). Monthly/event pool: 清点府库 cfo-import (due:
  imported before) · 藏珍 shifu-backup (due: a destination and photos not kept)
  · 求医问药 health-doctor (due: a note worth a doctor newer than the last read).
  2026-12-02 (Hanli: 「留存用lingjing, 加一个lingyu的任务, 去lingyu上一堂课」): 习语 `lingyu-lesson` (both, always due; an ended talk's kept finding witnesses the talk's end time; the phone's `lingyu-lesson` fact carries `{ "type": "fact", "kind": "lingyu-lesson", "at": "2026-12-02T14:03:11Z" }` (phone emission and dispatch are a later job)).
  `gongke.json` `shares_per_day` (1): one chore a day pays its share of the
  layer in 修为 (Hanli 11-02: 「按你建议1项吧」); the rest pay 灵石 and meaning. **一次**
  (`period: "once"`, 开府 — the first steps, redesigned 2026-11-02; § 开府).
  The 事 book is one list, every row tagged (差事 · 一次 ·
  每日 · 每周 · 令), grouped 可交 → 已接 → 可接, 已交 folded.
  Apps: CFO, DJ, Shifu, Health (writers named in each app).
- **开府 — the first steps 【已建】** (Hanli, 2026-11-02: 「任务设计可以, 按你说的做」). Linggen's
  `linggen.json`, kept by the engine (`linggen/src/server/milestones.rs`), one row per step, each with
  `title`, `how` (怎么做, ≤ 20 words), `device`, `open` (the exact page; an app's from its SKILL.md
  `app.entry`) and, for 问道 / 问天, `ask` (the line its button says to 银月 in one tap; empty — open
  a box to her):

  | id | title | how | Mac | phone | seen by |
  |---|---|---|---|---|---|
  | linggen-chat | 问道 · 跟银月说句话 | 在聊天里打一句话给她 | ✓ | ✓ | a person's message to Yinyue (the engine's event stream; the phone's `yinyue-chat` fact) |
  | linggen-ask-news | 问天 · 问她今天有什么大新闻 | 点「问问她」 | ✓ | ✓ | her turn ran WebSearch (event stream; the phone's `yinyue-search` fact when her web_search ran) |
  | linggen-voice | 唤银月 · 听见她的声音 | 点她话旁边的喇叭 | ✓ | — | her voice on and a surface holding her (the phone has no voice yet) |
  | cfo-open | 算账 · 打开 CFO 看看账本 | 点「去 CFO」 | ✓ | ✓ | CFO's entry page served; the phone's `cfo-open` fact |
  | dj-play | 听琴 · 在 DJ 里放一首歌 | 点「去 DJ」，再点一首 | ✓ | ✓ | an audio file served by DJ; the phone's `dj-play` fact (a counted play) |
  | health-open | 望气 · 打开 Health 看一眼今天 | 点「去 Health」 | — | ✓ | the phone's `health-open` fact |
  | linggen-notify | 开灵讯 · 允许银月发通知 | 点「允许」 | — | ✓ | the phone's `linggen-notify` fact (iOS permission granted) |
  | shifu-scan-first | 洒扫 · 让 Shifu 扫描一次 | 点「去 Shifu」，再点「扫描」 | ✓ | — | Shifu's own `shifu-scan` row ever done |
  | linggen-image | 灵眼 · 拖一张图给银月看 | 拖一张图进聊天框，@银月 发给她 | ✓ | — | a person's message to Yinyue carrying a picture |
  | linggen-pair | 结缘 · 手机和 Mac 结契 | 扫一下二维码 | both | both | a paired device; device `pair`: listed only with both |

  - **Devices.** The list holds only the rows the player's devices can do (rules/chores.mjs
    `playerDevices` · `fitsDevices`, the one device filter): the host the rules run on
    (`LINGJING_HOST`, `phone` in the phone bundle), and the other once a `pair` row — or a row only
    it can do — was ever done. Mac-only 7, phone-only 6, both 10; 「开府 n/N」 counts that N. A step
    seen on both devices is one row (files.mjs `oneRowEach`: the latest `done_at`).
  - **Hand in at once.** Every done row is 可交 now — each its own 交差, and 「全部交差 · n」 (Quest
    `turn`, `id: "kaifu"`) for all. Only the **hint** of an undone row drips: one more a day, in
    world.json `kaifu.order` (`state.kaifu.shown` and `shown_on`, written like the stand —
    chores.mjs `kaifuFit`). All revealed and done, more waiting: 「还有 n 件 · 明日再揭一件，做了随时可交」 (the hint waits, never the hand-in — 「下一件明日开」 read as one; Hanli 11-02). A retired id an app's file still holds (world.json `kaifu.retired`) is never listed or counted. 跳过 is gone.
  - **Pay.** 50 灵石 each, as the row says (`once` table, capped at 50) — and no 体力 since 2026-11-02 (§ 体力: no quest pays it); the card says the 灵石
    (Look's `pays` carries no `stamina`), and so does the hand-in line.
  - **Progress.** 「开府 3/7」 is the group's own line in the 事 panel, never beside one row (Hanli:
    「这个让linggen记住你的任务没写明怎么完成」).
  - **The other device.** All handed in on a one-device player's: one uncounted card — on the Mac
    「手机上也能随身修炼 · App Store」 (the apps.apple.com link), on the phone 「Mac 上还有灵境的大画面 ·
    linggen.dev」 (world.json `kaifu.other`). Paired, 结缘 and the other device's rows appear.
  - **Retired** (the engine drops them from `linggen.json`): linggen-model, -account (sign-in comes
    before the game), -memory, -remote, -mission, -browser, -chatgpt, -phone-chat (→ linggen-chat);
    CFO's cfo-first-stock (→ cfo-open). A save keeps what it was paid for them.

- **人间功课 as cultivation 【已建】** (Hanli, 2026-10-22: 「游戏里还要有和其他app如cfo,
  shifu, health等互动」 → 「可以」): each menu entry names its `kind`, a plain
  word of the app's (body · heal · rest · ledger · sweep · ward · song · greet); the
  world's `gongke.json`, keyed by kind, is what it means in the book —
  练功 · 调息 · 养神 · 算账 · 洒扫 · 护山 · 琴心 · 问安 — with facts for 银月 (`about`,
  never shown) and a little on top of the chore's own pay (`chore_kind`
  table: ≤10 灵石, ≤6 修为) and a chore-only thing: 晨练符 (body: used, 修为
  +8), 安神香 (heal/rest: 闭关 hours ×1.25), 净炉符 (sweep: the next 开炉 a
  grade up, spent), 护山阵旗 (ward: worn at the 洞府, the 护山大阵 stands on
  the board). 算账's `week`: handed in on 2 days of an ISO week → 宗门月俸,
  30 灵石 once (`chore_week`). `per_day` caps what meanings add (15 灵石, 10
  修为, 2 things). Paid with the chore's own hand-in, so once per occurrence;
  never 体力-gated, never needed by the main line; 开府 takes none; no kind →
  as before. Rules: rules/gongke.mjs (names no app). **On the 事 book** (Hanli
  2026-11-02: 「人间功课也在物品UI里显示, 应该在任务里吧. 任务里已经有了」 — the
  物品 panel's tab is gone; 事 is their one place), from 入门 on: each of today's
  chores' rows carries its meaning, the app's title, 💻/📱, a seal 已做 hh:mm (the
  app's time), what it adds with its meaning's share and thing, one tap (交差, or
  the app's page); a paid one sits in 已交 with 已领 hh:mm; over the chores, the
  ward, the week rows, the day against its cap (gongke.js). Labels only; on a hand-in the facts go
  to 银月 (lingjing.js tellGongke) and she says it — asleep in the 木牌, its
  drowsy word from hersay.js's pool, once a chore a day. The apps' files carry
  `kind` from each app's next write; until then a chore shows with no meaning. A scratch save may hold its
  own menus (`data/saves/<name>/quests/`) for a live check. Steps and sleep
  come from the phone's HealthKit totals as facts (`health-steps`,
  `health-sleep`; the Mac mirror's samples overlap Watch and iPhone), the Mac
  publishing only their `due`.
- **传音 — a share is a daily 人间功课 【已建】** (Hanli, 2026-11-10: 「现在用户可以share … 但还没有奖励, 要在lingjing里给修为和灵石奖励. 加进每日任务」 · 「分享动作就给奖励」): the act is the whole witness — no proof anyone received it. The game's own menu (`scripts/quest.mjs`, `quests/lingjing.json`, id `lingjing-share`, kind `share`, a daily) is the row; the kind (`gongke.json` `share`: 传音 / Sending word, 道不孤，必有邻) pays by its own (`own` on the `life` table: one small game of 修为 since 2026-11-13, the builder finding 200 too much for a tap that paid as much as a day's two 秘境 runs; 灵石 remains three small games' worth) — outside the day's meaning cap (`per_day`) and outside `shares_per_day` (it takes no 修为 share of the day and counts toward none: the paid record carries `apart`). Once a day; a second pays nothing. **Counts:** the Mac page's 问签 share image — 分享, 拷贝图片, 保存图片 when they finish (a cancelled sheet, a refused copy or a blocked save in a sandboxed frame does not), reported to the rules (`quest share`, the page's alone: stamps the menu, hands the row in at once, the 所得 tops the 事 book and the facts go to 银月); the phone's 签 share and Health's share cards when the system sheet opens (`Share.image` says only that; fact `lingjing-share`, SKILL.md `quests.facts` stamps the Mac's row). On the phone the 签 share hands the row in at once; a Health card, the game closed, leaves it 已做 in the 事 book for 交差. Not counted: Health's doctor note (a PDF to a doctor, not a share of the player's day). Rules: rules/share.mjs · chores.mjs ownOf; tests/share.test.mjs. The row’s words alternate by the day (签 one day, a Health card the next; `quest.mjs` `turnOf`), while both acts count every day.

## 问签 v1 — the day's opener 【已建】 (Hanli, 2026-11-02: 「可以, 按你说的做」 — the rewards, then the v1 scope)

rules/fortune.mjs · rules/almanac.mjs · worlds/jiuding/qian.json ·
qian-card.js · qian-page.js · guide/qian.md (银月) · guide/divine.md (Ling) · tests/qian.test.mjs. Where it stands and the card: § 问签 v2.

- **Once a real day, its own way in, never in the 小游戏抽屉** (Hanli 2026-12-09: 「问签不进抽屉」). One 签 seeded by the day and the save (undo cannot fish). The 签筒 stands with 银月 asleep or away too.
- **Rewards.** A day 修为 speed by the grade — 上签 ×1.2, 中签 ×1.0, 下签 ×1.0, never below 1 — in `amountsOf` beside
  the roots' speed, so `paysOf` and every card's shown pay already hold it. One **宜 kind** named by the 签
  (its own `kind`, by meaning — § 问签 v2): 斗法 (卡牌 · 降妖: mechanic 斗法, table haunt) · 守御 (塔防 · 兽潮: mechanic 塔防/结印, 兽潮's
  `play: tide`) · 文 (灯谜 · 棋局 · 解谜: mechanic 对话/棋牌/解谜/你画我猜) · 武 (格斗 · 切磋: mechanic 格斗/投掷, 切磋's
  `play: qiecuo`); 文 (letters) names no `play` since 对对子 went (2026-12-14), so only its `mechanics` (the 聊天's riddles) carry its ×1.3. It weights no draw.
- **黄历, the rules' facts.** 干支 (年 at 立春, 月 by the 节 — the 节 day the new month's — 日 from the JDN), 建除 (建 the
  day of the month's branch, 《協紀辨方書》卷四; one officer stands two days at each 节, 疊兩值日), 冲 and 三煞, and each
  officer's 宜 · 忌 read from the gods 卷四 sets on it, quoted in qian.json `almanac.officers[].from`. These are the 建除
  宜忌 alone; a printed almanac's longer list adds other 神煞. Tested against published almanacs (qian.json `_about`).
- **生辰**, asked once on the card (skippable): 生肖 by **立春**, 日主, 星座 — kept in the save; the date never.
  A 命格 set from a birthday before 星座 were read may take it once more for the 星座.
- **The ritual.** Tap the 签筒 (Mac); on a phone, a shake (DeviceMotion, asked for on iOS inside the first tap) or a tap.
  One 签 drops; its 签诗 inks in line by line.
- **The set.** 观音灵签, all 100, 签诗 and grade quoted from 吉祥宝聚寺 (BW Monastery, Singapore) per 签; cross-checked
  against buyiju (same set; readings differ in 50, grades in 10 — the temple's kept); no 典故 titles (unconfirmed).
- **解签 by 银月.** The page hands her the facts (签, grade, 签诗, 黄历, his signs, his question, the game effects) and her
  rules (guide/qian.md § 银月 · 解签: playful, 宜/忌 only, money · health · law only 宜谨慎, a bad 签 lands on something
  doable, ≤ about 80 字). Not here (not met, or 今线): the card shows the 签诗 and the 宜忌, no reading.
- **签谱** (100 cells, a count each), **连签** (签筒: 竹 → 青玉 at 3 → 朱漆 at 7 → 鎏金 at 30), **应验** (from 17:00, 银月
  may ask once; his answer — Ling's Divine or her Qian tool, `action: verify` — pays the small `game` table 3 修为 · 5 灵石
  and is kept in the save, the last 30; not answering costs nothing).
- **English:** the same mechanics; the Chinese verse with the game's own plain gloss (no faithful free translation found).
- **Agent's picks (Hanli delegated 11-02):** 生肖 by 立春, not 春节 · the set's own three grades (上 ×1.2, 中 and 下 ×1.0 —
  the temple grades no finer) · 宜 ×1.3 on 修为 only, 灵石 untouched (but at 圆满 the 修为 past the mark turns to 灵石, so speed and 宜 scale that 灵石 too) · the day's speed on the 古
  line only (a 今 board pays its own line, as the roots' speed does) · 应验 kept in the save, not in memory (only 银月 writes memory; the save is hers to
  read) · the birthday's date never kept, only its signs · 签谱 shows an undrawn 签 by its number only.
- **Phone:** § 问签 v2.

## 问签 v2 — one full reading, 替人求签, a share image 【已建】 (Hanli, 2026-11-02: 「可以, 按你说的做」)

Over v1 (above). rules/fortune.mjs · qian.json · qian-reading.js · qian-facts.js · qian-share.js · tests/qian2.test.mjs.

- **Where it stands** (Hanli 11-02: 「上面已经过于拥挤了, 算卦的换个地方吧, 每日一次, 放最下面吧, 每天用户第一次打开自动弹出来,
  如果不摇, 放下面卡片, 摇过了就可以不显示了」): no chip on the top bar. The 签 card is a modal over the stage
  (lingjing.js qianModalHtml): it pops up by itself on the first open of a day not yet drawn (once a day, per save, this
  browser), the 签筒 wobbling under 「还没摇 · 点签筒摇一摇」. Closed unshaken, the tray's 问签 card waits until he shakes
  (rules/aside.mjs); it never fills the stage (stage.mjs). Shaken, the full reading shows in the same modal; closed,
  nothing of the 签 stays on screen. **Today's 签 again** — agent's pick: one quiet line in the 书 popover, 「今日签 · 第N签
  上签」, which opens the modal (替人求签 and the 签谱 from there).
- **No 「想问什么」**: one shake gives one complete card.
- **The card:** 第N签 · grade; the 签诗 (verbatim, inked in); the **白话签解** (`jie`, marked 「白话签解（灵境自译）」 —
  the game's own plain rendering of what the verse says, written once per 签 into qian.json, all 100 in zh; the English
  is the v1 `gloss`); **五项运势** (事业 · 感情 · 财运 · 出行 · 健康, one line each); today's 黄历 宜忌 — **no 宜 row on a day
  without 宜** (and no 忌 row on a day without 忌; never 「无大事」); the 修为 and 宜 kind (his card only); 银月's one line.
- **五项** are rules-side (fortune.mjs `aspectsOf`): each 签 holds one tone per 项 (`luck`: up · even · slow, read from
  the verse), the line is `aspects.list[i].lines[tone][(n + i) mod 3]`, then today's 黄历 adds the first act the 项 reads —
  出行 「今日忌远行」/「今日宜出行」, 财运 「今日忌出财」…, 事业 宜办事 · 谋划 / 忌上任 · 诉讼, 感情 宜会亲友 · 议婚 · 宴饮 /
  忌结亲. **财运 speaks 宜/忌 only, never a decision. 健康 stays light** (宜早睡 · 少熬夜 · 多喝水) and reads no 黄历 act.
- **The 宜 kind follows the 签's meaning**: each 签 is tagged once (`kind`) by the rule in qian.json
  `_about` — 斗法 a match of wits, a rival, a trap or empty words; 守御 waiting, keeping still, holding the old; 文 learning
  and 功名, an upright heart, a patron who sees hidden worth, family and song; 武 rising by effort, the Dragon Gate, the road,
  the horse and the sword; the last line (the counsel) decides a tie. 守御 31 · 文 25 · 斗法 22 · 武 22.
- **银月's line**, personal: his 生肖 against today, landing on one of the five (qian-facts.js; guide/qian.md § 银月 · 解签).
  The ask goes first, then the facts, under the engine's 300-character moment cap. She is told to use no name and nothing
  of the save — the line is printed on the share image. Her line is caught from the chat (the moment's own path) and kept
  on the card for the day in this browser, never in the save. Not here, or no answer in 30 s: the card stands without it.
- **替人求签** (`divine action: friend`, the page's alone — Ling and 银月 are refused): a 称呼 (required, ≤12) and an
  optional birthday (its 生肖 · 星座 read in the rules, the date let go — never in the save, never in the log); that
  person's 签 is seeded by 称呼 + day + save, the same all day; at most 3 people a day (`friends.per_day`; the same person
  again takes no second place; the count keeps a hash, not the name); never 修为, never the 宜, his own 签 untouched. Kept
  friends (称呼 and signs, newest first, at most 12) re-ask in one tap and can be deleted (`forget_friend`); 「不保存」 keeps
  nothing. Her line talks about the friend (「你那位朋友属牛……」).
- **The share image** (qian-share.js, a canvas page-side, 1080 wide): number and grade, the 签诗 as four ink columns right
  to left, the 签解, the five, today's 宜忌, her line, the date, 「灵境 · linggen.dev」; a friend's card adds 「替 X 求签」.
  `shareLines` reads only those fields: never a birthday, a sign, his 名字 or his 修为 (tested on the drawn text). Fixed 宣纸
  colours, not the theme's. Fonts: the game ships no CJK web font (its --serif is a system stack), so there is no subset to
  miss a glyph — the first of Noto Serif SC / Songti SC / STSong the browser has, else serif.
  分享 (`navigator.share` with the PNG, shown only where `canShare({files})`), 拷贝图片 (an image/png ClipboardItem),
  保存图片 (a download); each also shows the picture under the buttons, so a shell that saves nothing still shows it.
  The PNG is made before any tap (Safari shares and copies only inside the tap).
- **No 出处 link** (Hanli 11-02: it opened the temple's page mid-game and read as a bug). The 签谱 ends with one plain line,
  「签文出自观音灵签（据新加坡宝聚寺所传本）」; the per-签 URLs stay in qian.json as the record. The share image has no source line.
- **Phone:** the bundle carries it all, and `Lingjing.her('qian' | 'qian_friend', look, {result})` gives her facts
  (qian-facts.js) for the phone's own Yinyue; the Flutter card is linggen-mobile's.
- **Agent's picks (Hanli delegated 11-02):** the 五项 as three tones × three lines per 项 rather than 500 free phrases (the
  verse's meaning in the tone, the variety in the line) · the English 签解 is the v1 gloss · a 忌 row hidden too on a day
  without 忌 · the 宜 kind's tie-break by the last line · 12 kept friends · the friend's 称呼 kept out of the log even when
  kept · her line kept per browser, not in the save.

## 耗材 — what 灵石 and 体力 are for 【已建 2026-11-12】

His calls that day, playing at 练气九层 with 3600 灵石 and eleven 秘境令 unused: *目前灵石3.6K了, 没有消耗的地方, 奖励调低点* ·
*灵石还要有用的地方, 目前开销不够* · *耗材要好好设计一下, 目前秘境令基本上用不完, 没刷秘境就圆满了* · *现在日常小游戏, 任务已经够刷到圆满了,
可以减少一些* · and, of rules being made up by hand, *游戏设计没有模版么? 我们还要发明规则?* — so the shapes below are
taken from shipped games (doc/research-2026-11-12-economy-templates.md); where the book says otherwise, the book wins.
Measured: a typical player took in 58 灵石 a day and spent 7; `economy.earn` 0.5 (built that day) made it 32.

- **体力 is the day's budget, and the 秘境 is what it buys** (原神's 树脂). The 秘境令 goes (*秘境令去掉可以*): a run is paid
  once at the door (*进门一次付清*) — about what its rooms cost together today — and nothing inside costs 体力, so he is
  never stranded in a run. Leaving early ends the run and keeps part of the loot, as now. 体力 is never bought
  (*花灵石补体力不用做*); what rations the 秘境 is the day's count of runs, as now.
- **The free half.** The story, the small games, the errands and the day's 人间功课 fill about half a layer; the 秘境 and
  闭关 fill the rest. Today the free half alone reaches 圆满. Never a wall: a player who spends nothing finishes later,
  not never. **Measured, as built (2026-11-12):** the free share is 60–65% of a layer in 古七–古八 and 70% over 卷一, not
  half — accepted as the outcome (the coordinator, on the numbers handed over: 「其他数字你帮我定」); see the numbers below.
- **闭关 draws on 灵石: 聚灵, then 吐纳** (*凡人里修炼是要吸取灵石的灵力的, 我们闭关还是可以让用户选择用灵石加速, 用我们前面定好的* — the
  book over the genre, whose games sell permanent speed instead). A 闭关 is as long as he likes, as now (≤ 12 h). Going
  in he lays 灵石 around him, none to a full 阵 (the 聚灵阵: the ring of 灵石 a cultivator sits in); they are drawn first,
  at one steady pace, and when they are spent he breathes on (吐纳) at a trickle until he comes out.
  - A 灵石 is worth the same 修为 at every layer (`per_stone` 3 — under the 4 a full bar pays back per 灵石, so no loop).
  - The full 阵 is a share of the layer (`array`), drawn in `hours` 2: at 8%, 练气九层 (910) lays 24 灵石 for 72 修为.
  - The cap is the day's (`per_day`: one full 阵), shared by short 闭关.
  - **The 阵 grows** (the genre's permanent level, proposed with *都按你说的来*): it starts small and each level, bought
    once with a climbing sum of 灵石, lets it hold more — the long sink for a large purse.
  - 吐纳 is `trickle` 0.25% of the layer an hour, whole, at least 1. Coming out early hands back what was not drawn;
    nothing is drawn once the bar is full. 体力, 补转, 安神香 and a pill going in stay as they are; the free 「a night =
    10% of the layer」 goes.
- **Pills are not counted** (*不用限制次数*): 丹毒 already limits them, as the book has it.
- **The 饭桶 is a lottery over the game's own things** (*游戏物品有个池子吗? 直接用来作为饭桶的池子吧* · *有几样物品, 只有饭桶可以出* ·
  *可以把未来出现的物品, 让饭桶有机会先开出来, 给个惊喜, 或者预告* · *不必鼓励丢垃圾进去… 丢高级物品也有机会出更高级的* · *一定概率出好东西,
  一定概率出差的东西, 不能每次都赚*). Its pool is the item book (items.json) by rule, not a hand list: every thing a player
  may hold, less what the story alone gives (`never`), each weighed by how near its worth stands to what the roll asks;
  a few things only it gives; and, rarely, a thing from further on than he has reached, as a glimpse. Junk in, junk
  out: no floor lifts a poor pot. It never gives 灵石, and it no longer eats them: what lifts a pot is 炉炭, bought at
  the shelf (*现在饭桶直接吞, 可否改成吞耗材, 让用户去买*).
- **The 旁炉 is put away** (*旁炉好像用处不大, 先去掉?* — built that day: panglu.json `on: false`).
- **Numbers.** Shares, sizes and prices are knobs in balance.json's master, set only after the pacing tool shows days a
  layer and the 灵石 flow, before and after, for the light, typical and heavy player. His own save may be moved straight
  to the new numbers (*我现在的进度无所谓, 可以直接修改到新模型下*).
- **The first numbers** (set by the agent on his word, the same evening: *其他数字你帮我定*; each a knob in the master,
  moved only with the pacing tool's table beside it). **Built 2026-11-12** (balance.json master `mijing` · `julin` ·
  `lines.gu` · `xiuwei.units`; `node tools/balance.mjs --econ`, T₁ re-solved with the economy's players, `model.econ`):
  - 秘境: `door` 25 体力 a run (about what eight rooms cost today) · `key.on` false (a 令 still held is gone, v19) ·
    `cap_day` 2 runs stays · `pay.rate` 0.1 → **0.3** (moved from 0.2: on the re-solved layers 0.2 made a day's two runs
    11–12% of a layer, not the fifth the design asks; 0.3 is 18–19% at 练气一层, under the fifth tests/mijing.test.mjs holds).
  - The free half: the small games' share 60% → 35%, the errands' 15% → 10% (a reference; an errand pays its
    `units.errand` 5), the day's 人间功课 10 → 5 units (a week's 10, a month's 15); the story's own steps as they are.
    T₁ re-solved: 0.975 h (need(1) 590, 练气九层 970) — the solve wins the layer back from `games.share`, so the free share
    is set by what the paid sinks add a day.
  - 闭关: `per_stone` 3 (× the 0.25 灵石 a 修为 past the bar pays back: no loop) · the 阵 holds 4% of the layer at level 1, 1%
    more a level to 8% (five levels) · a level 40 minutes of 练气一层's income, doubling (100 · 200 · 400 · 800 灵石) ·
    `per_day` one full 阵 · drawn in 2 h · `trickle` 0.25% an hour (8 h = 2%, under the 3.6% night it replaces) — all as
    written.
  - 饭桶: a 炉炭 costs 4 minutes of income (10 灵石 at 练气一层) and lifts a pot as 10 灵石 did; a pot takes as many
    as his 层 counts (练气九层 nine), as the 灵石 cap was; a glimpse of a thing from further on, 2 pots in 100.
  - 灵石: by the end of 卷一 a typical player spends at least 70% of what he takes in — the model's 86%.
  - **What the tool shows** (typical · frugal, days a 回): 古四 6.4 · 7.0, 古五 7.2 · 7.4, 古六 6.2 · 6.0, 古七 8.0 · 10.6,
    古八 12.2 · 16.0 — every band holds, and he who buys nothing is never past 1.32× the typical days. The free share
    (story · games · errands · 功课) is 60–65% of 古七 and 古八 and 70% of 卷一. Why: T₁ re-solved keeps a layer's length
    (the typical player's days in band), so cutting the games' share does not shrink what free play fills — the share is set
    by what the paid sinks add a day, and they add what a day's 灵石 can buy (`economy.earn` 0.5, `per_stone` 3) and the
    runs his 30 minutes fit (a run is 17; eight in 卷一). `earn`, `xiuwei.board` and the model's `practice` stay as they
    are. 古四 and 古五 read 88–97% free: the 秘境 opens inside 古五 (wm-hetan) and the 阵 is small there. Inside 古五's
    sealed 秘境 no sink reaches him: the 石室's wait (wm-kaikai) is 3.2 days (tests/pacing.test.mjs allows 3.25).

## 小游戏抽屉 【已建 2026-12-09】 (Hanli: 「统一成一个小游戏抽屉…玩家有体力, 所以不用有其他限制」)

One card under the stage deals every small game beside the story: no cooldown, day cap or 时辰 — **体力 is the only limit**.
rules/drawer.mjs decides what is offered and settles the round; its catalogue (rules/drawer-games.mjs) says how each kind is
found, opened, played and ended. tests/drawer.test.mjs, tests/drawer-lock.test.mjs.

- **In the 图谱**: no section of its own (Hanli 2026-12-15: 「抽屉应该从大部分小游戏里抽取. 可以在图谱页拿掉这一个section. 只有少数
  不进抽屉. 比如抽签, 灵田」) — the drawer deals the games the 游戏 view lists. 问签, out of the drawer, is a card of its 剧情 view, a row
  of games.json `tupu.beside`; 闭关 is none (§ The 图谱, tests/tupu-beside.test.mjs).
- **What is in it** (Hanli 2026-12-15: 「大部分小游戏」, all but a few): **the games' ladders** — each board of pools.json
  `drawer.ladders`, one a game (守墙 · 撒豆 · 撒豆布阵 · 夺路 · 太鼓 · 抚琴 · 心魔: a 秘境 room's board), its own game in the draw, dealt the
  level its series gives his realm (rules/ladder.mjs; series.mjs levelFor, `seen` shared with the room) once he has won a board of
  it on the same ladder or the 秘境 is open (Hanli 12-09: 「Should 心魔 go into the drawer? yes」 — 心魔 was the first); the practice
  boards on his map (pools.json `drawer.practice`, each dealt where a place that hosts it is open), 兽潮, 比武切磋, 妖兽出没;
  and every board a scene shows that he won in the story (done, not left with 算了; not `cut`), while he stands outside its scene
  and no errand asks for it. Played as a practice board: its play pay and its 体力; nothing in the story moves — no task,
  scene, grade, mark, ledger line, gift or beat card (tasks.mjs win · taskDone on the round). The story's card fights stay the scene's (a way on, its foe set there: 妖兽出没
  deals card fights). Out: 差事 and their boards, 秘境, 观里的事【已删 2026-12-16】 (its own 时辰
  draw), 闭关 (「闭关不算小游戏」 — on hand at 0 体力), and 问签 (Hanli
  2026-12-09: 「问签不进抽屉」 — as 闭关, its own way in: the modal that pops up on a day's first open, the tray's 问签
  card till it is shaken, 书 › 今日签; once a real day, § 问签).
- **The draw** — never his pick (「不能让玩家任意选」): weight `(plays = 0 ? 4 : 2/√plays) × max(0.1, 0.5^closes)`
  (`WEIGHT`), Efraimidis–Spirakis on the save's seed and the draw's number. A kind declared a `family` (the story's ~140
  levels) is ONE game in that draw, weighed by its levels' plays and closes summed; the level is then drawn inside it by the
  same weight (drawOne) — so the levels never swamp the card (at 外门's 拜师: 83 levels beside 13 other games → the family 8% of fresh draws, 7% over 300 rounds played; tests/drawer-story.test.mjs bounds it under 1.5 ÷ the games). Pinned on the save (`drawer.offer`): it moves
  only on a round's end — won, lost, ✕ — never on a reload, a new day or a fight. `plays` counts drawer rounds finished,
  `closes` each ✕ (the chance falls, never to nothing).
- **A round** — `drawer play` opens the offer (walked to its place first when the kind `walks`: 妖兽出没's pool). Its game
  is then played by its own verbs; the drawer reads them at the door (rules/locks.mjs played → drawerAfter). Won or lost:
  its 体力 taken once (never refused). ✕ (`drawer cancel`, or the game's own leave · skip): **before his first move free,
  after it half the round's 体力, rounded up; nothing paid**. The first move is the rules' (a 下联 sent, a fight's marks) or
  the page's `drawer move --rid` (a board's first input).
- **Held, not redrawn**: in a fight, 闭关, a sealed instance or 秘境 run, a key beat, a 今 interlude, or its game's own hold
  (银月 away for a level played with her, nothing to feed the 饭桶), the card stays, unplayable (`held`). Inside a sealed instance (the 石室)
  its own boards stand by themselves — the drawer is held there and they earn the room's stage gate (tasks.mjs hostedHere).
- **No board stands at a place by itself** outside a round: a place's pools say what the drawer may deal; an errand's board
  stands where the errand puts it, and 观里的事 dealt its own【已删 2026-12-16】.
  One stated exception, like 开炉 (「开炉不算小游戏」): the **灵田's bug round** (build step 6, rules/lingtian.mjs `bugs`) — a patch
  with bugs is a board he may play when he looks, not a card the drawer deals. It is the 捉虫 ladder's rung by his realm
  (series.mjs levelFor, the field a place of its own) laid in the field's skin, ~30 s, costs 体力 only (no 修为 or 灵石); 捉虫 is
  no longer in `drawer.practice` or 药园巡夜 (the errand 九节菖蒲 still asks it at the 药园). tests/lingtian-bugs.test.mjs.
- **The page**: the round's game opens where its kind opens (a board on the stage alone, a fight, the 储物袋 with the 饭桶,
  a card the round opened — alone, as an opened board). Shutting that window is the round's ✕: the board's or the card's ✕, the
  储物袋's.
- **Look `drawer`** (the phone builds from it):
  `{ offer: { id, kind, title, task?, at?, cost, reason: unplayed | less_played | drawn, plays, closes }, round: { rid, id,
  started, cost, half, open: { opens: play | duel | gear, arg?, stage? } } | null, affordable, held? }`;
  the round's board carries `drawer: rid` in Look's `tasks`. Verbs: `drawer look` · `drawer play [--id]` (refused `stale`
  for a card moved on, `held`, `no-stamina`) · `drawer move --rid` (idempotent) · `drawer cancel [--rid]` (no round: the
  offer let go, counted as a close). The page may send `move`; Ling plays and cancels as he asks.

## 体力 and 闭关 【已建】

- **体力是控制单次游戏时长的: 1 体力 ≈ 1 分钟** (Hanli 2026-11-02, a standing rule: 「体力是控制单次游戏时长的」 · 「或者简单点, 给用户100体力, 1体力玩大约1分钟?」). The pool (`rewards.json → stamina`) is **100**; a spent pool rests until whole (`rest` 100); shown as points. A full pool is about 100 minutes of the acts that spend it — reading the book's text and walking the story's road spend nothing, so a real sitting runs longer.
- **Each act costs its minutes** (`stamina.cost`, × `per_minute` 1; state.mjs `staminaCost`, `boardCost`), never typed twice. **A board costs its own minutes** (Hanli 2026-11-04: 「小游戏有一些时间比较长的, 你看一下体力扣的是否对」; `game` and `shouchao` → `board`): its game's (balance.json `play_pay.game_minutes`: 守墙 5 · 守家 3 · 撒豆冲关 2 · 撒豆布阵 1 · 拼图 1 · 抚琴 1), else its kind's (`play_pay.minutes`: 打地鼠 · 调息 · 开炉 · 结印 · 格斗 · 对话 · 配对 · 你画我猜 1; 割绳子 · 投掷 · 节奏 · 斗法 2; 夺路 · 记忆 · 塔防 · 解谜 · 棋牌 3), else `default` 3 (对对子 · 论道) — measured on his save (tests/fixtures/play-minutes.json, the median of a board's first frame to its end; a kind not played is the design's guess); it pays by the same number (R × 体力). A 兽潮 night its kit's; 本王考考你 a 你画我猜's; a card fight (`duel` → `fight`) 2; 切磋 2 (a 90-second bout); a 旁炉 throw 1; a 抉择 / 驯 / 换一只 1; a road 1 (+1 a road, ≤4); make a scene 5, a world 10, amend 5. **Reading the story is free** (Hanli 2026-11-04: 「剧情保持不扣」; `step` 0); an exit's own `stamina` (toil) still costs. **The story's steps and boards cost no 体力; its card fights do** (2 an attempt — Hanli 2026-11-04: 「剧情里的战斗还是扣体力吧」), and spent, a story fight's ✕ still walks the story on. Free too: the shop, hand-ins, the bag, talk, 问签, the story's road (主线赶路), the prologue's own steps, 人间功课. A 秘境 run costs `door` 体力 once at the door, nothing inside (§ 耗材, § 秘境探险). When it is taken: a board as its win is counted, **and a board lost in full** (`task lost`, the page as the board ends unwon: a hosted board its minutes, a 兽潮 night its kit's, 切磋's bout its 2 — it was played; a loss on a spent pool still stands); a board left with ✕ costs nothing (the rules do not know the minutes played; a 小游戏抽屉 round's ✕ is the drawer's — § 小游戏抽屉); a haunt's or a pool's card fight at every open, each retry in full. Look carries every kind's (`stamina.costs`).
- **No clock refill** (Hanli 2026-11-02: 「体力不要自动回, 只有闭关才回. 或者体力卡」): `refill.clock_hours` null — a spent pool stays spent. It comes back two ways only:
  1. **闭关** — while one runs the pool rises at the whole pool in `refill.seclusion_hours` (**2 h**, Hanli 2026-11-04: 「可以, 2小时回满」 — 12 minutes +10, an hour +50), **linear on real minutes** (agent's pick, Hanli delegated 11-02: linear, so the chip reads true all through and a sitting ended early keeps what it brought; a pill multiplies 修为's hours, never 体力's; under `min_hours` nothing else grows, 体力 does). Look settles it live (state.mjs `settleStamina`, from the later of `stamina_at` and the sitting's start); 出关 settles it to the minute. `seclusion.rest_hours` is only the night 修为 is reckoned by.
  2. **Time away counts as 闭关, for 体力 only** (Hanli 11-02: 「如果体力用完, 用户没有点闭关就下线, 我们可以自动给用户闭关吗?」; agent's pick, recorded: auto-闭关 pays 体力 only, a real 闭关 still pays its 修为 too, so entering one stays worth it): a gap of `refill.away_min` (10) minutes or more since the last player call (`last_seen`, stamped by every call of the page's and Ling's — Look included, never 银月's), at the 闭关 rate, capped at the top (state.mjs `awayFit`, run in rules.mjs before the verb, written, never logged). Spent or only partly used, the Mac or the phone (the same bundle). The save keeps `away` until the page's next Look, which tells it once — 「你下线这段时间自行闭关 N 分钟，体力 +X」 — and takes it off.
- **No quest pays 体力** (Hanli 11-02: 「完成任务不奖励体力」): `refill.quest` false — a chore, a 开府 row or an app's quest pays none, whatever its row says (chores.mjs `questStamina`); the 事 cards show none. 
- **Empty**: `no-stamina`, 「体力耗尽了。闭关，或回到现实里歇一歇，约 HH:MM 回满」 (the hour a 闭关 begun now would fill it); 银月 sends the player to 闭关 or to rest. The tray is one card, 「体力耗尽 · 闭关约 N 分钟回满」, with 闭关; inside one, 「闭关中 · 约 N 分钟体力回满」. **闭关 on a spent pool stands behind every gate** (rules/locks.mjs: the prologue keeps 闭关 shut, but not from a spent pool — the sitting is marked `spent` and its card stands); it has no cooldown of its own, and it is no small game (「闭关不算小游戏」, 2026-12-09): never in the drawer.
- **The numbers at 100**: 带伤 is under half the pool (breakthrough `body.share`), the breakthrough's wound 30% (30), a 抉择's wound 10–35% — all shares of the pool; 丹毒's cap stays 30 (now 30% of the pool, as at the old launch value of 100).
- **体力 is ON** (Hanli 2026-11-02: 「你把体力也打开加回来吧」); `LINGJING_STAMINA_LIMIT=0` turns it off for a test run (state.mjs `staminaLimited`).
- **主线赶路不扣体力** (Hanli, 2026-10-01: 「可以，主线赶路不扣体力」): a trip toward
  the place the goal line names (Look's `waypoint`) is free — the place itself or
  one on a shortest road to it (rules/errands.mjs `onStoryRoad`); 古七–古八's
  seasons carry no toil price (伏天, where 古七 turns into 古八, pays a story step, as 入秋 does). Why: 卷一's play-through hit two 5–6 h lockouts
  on the story path. 体力 is for side errands, roaming and cultivation.
- **闭关** (2026-09-24, rules/seclusion.mjs, page-only `seclude`): real hours
  (≤12) on ONE focus — 法术 (one ★ per 6 h, to ★3), 修为 (an hour's share of the layer, a 聚气丹
  ×1.5), 本命法宝 (from 结丹; one 重 per 8 h); 体力 comes back all through it, whole in 2 h (above); the world holds still
  (`in-seclusion`); 出关 · 领取 on opening. **Since 2026-11-12 (§ 耗材) 修为 is 聚灵 then 吐纳** (balance.json `julin`): going in
  he lays 灵石 (none · half · full on the card; `seclude enter --stones`), drawn first, then `trickle` an hour; the 阵's
  levels bought on the card (`seclude --action=array`). The night's rate (`play_pay.seclusion.night`) stands only with
  `julin.on` false, and as the yardstick of a pill's 「抵N日」.

## 银月 in the game 【已建】

Who she is, her memories and the book's use of her: story DESIGN and OUTLINE
§ 五·五 · 银月的记忆. The game:

- **Found by the story**, not a quest: `joins` at the valley's dawn, `sleeps`
  in the fox token, `wakes` for beats; `companion.awake` is what the engine's
  presence reads (SKILL.md `absent_until`) — asleep, she is out of the chat,
  off the stage and out of fights, and her rare word is the story's.
- **Facts to her, words by her:** gains, wins, the reading, 命格, 闭关 are
  handed to her as facts (voice.js); the day's greeting is hers when she walks
  with the player, else the page sends `[scene] opened` once.
- **Her memories are the only colour** (哇时刻 ③, 2026-09-29): a memory comes
  only from a 鼎 (`memory: n` on the exit that brings it home; rules/memories.mjs);
  it takes the stage's main slot, one picture blooming from ink to colour in
  ~4 s, her lines under it, Ling silent but one line; the album in 录; the
  ninth sets `state.colour` and the ink comes off every picture. Only
  `art/memories/` may be colour (lint + tests). **Painted:** memory 1.
  **To paint:** 2–8 (tools/paint-memories.py; the draft prompts are verbatim in archive.md § doc/design.md as it stood 2026-09-30 § ③). Fragments (a place's
  `fragment`) are built, none placed yet.
- **She wears gear like him** (Hanli 11-03): her own 法器 · 法衣 · 佩 (`wear["yinyue.<slot>"]`,
  rules/wear.mjs). Any weapon, robe or pendant goes on her (`trade use … on: her`); her own things
  in the slot they name (items.json `slot`: the bells 佩, 齐纨 法衣). One copy is worn in one
  place (`worn-elsewhere`); two held, both. On her card (`her_card.gear`, agent's pick): 器攻 ×
  0.34 → 攻, 防 × 0.5 → 气血 (each +1 at most, a realm step's size), 抗 × 1 off that element's blows
  on her card (battle.js `minionLands`, at least 1); a thing's own `lift` on top. The gear panel
  shows her three slots; 「戴上 · 佩」 and 「给银月 · 佩」, 卸下 per slot. v16 moved her one slot.
- **The old 银月-at-结丹 quest** (the bell, the water, her riddle) is archived;
  its verb `ring` and the `alone` lines still run for chapters 01–09.

## 恩仇簿 — the world remembers you 【已建】

Rules/ledger.mjs (哇时刻 ⑤, 2026-09-29): an entry `{who, kind: 恩|仇|诺, what,
said, chapter, day, at}` in the save; `said` is the player's own words
(≤30 chars) and must be in what they typed (`LINGGEN_USER_WORDS`) — the rules
refuse anything else. Ling writes through **Remember** (`keep`/`break` settle a
诺); authored exits write `ledger`; scenes fill `{恩人}` `{仇人}` and their
`said`. Guide `tell`: real moments only, one callback a chapter.

## 图鉴 — the one picture system 【已建】

His ruling (2026-09-29): 「不用小人书的方式了，图片作为图鉴，展示人物、生物、物品、
武功、经脉、穴位等。银月一章一图就好。」

- **A picture shows what the reader does not know; the plot is never
  illustrated.** (An audit found 23 of 28 小人书 panels wrong.) The hero,
  沈小满, now has a 图鉴 portrait like everyone else (2026-09-30, once the name
  and gender were fixed); the dialogue box still never shows his face.
- **One codex, book and game:** `codex.json` resolved by `codex.js` — one
  entry per subject (kind, name, 1–3 lines, picture, credit, source, `marks`,
  `first {book, scene}`); people, creatures, items and arts are linked from
  their own files. Kinds: 人物 · 生物 · 物品 · 武功 and knowledge figures (经脉 ·
  穴位 · 洛书 · 五行, animated marks). An item has an entry only if unfamiliar
  or a named story object.
- **First appearance:** the book's `[words]{注=id}` puts the card after the
  paragraph of first appearance; the game's scene `meet` puts it in the main
  slot before the scene card; 录 has 图鉴 with empty slots for the unmet.
- **A card says only what the reader knows at its first appearance** (Hanli,
  2026-09-30): nothing from a later 回 — no later name, identity or reveal (the
  pit fox is 小银狐 until she names herself; the token has no 银月 in it yet) —
  and no 「你」: a card names 沈小满. Card lines are static (no unlock by 回).
- **Pictures:** one house style (fine ink 白描, soft grey wash, warm aged paper,
  one subject, no text), checked by eye, re-rolled until right. 山海经
  creatures painted from their classical line, the woodcut kept as 「原图」 — but the
  山海经 beasts added for farming (2026-10-15) show the woodcut plate only, never a painting
  (`art_plate`; plates from 胡文煥, 蔣應鎬 1597, 《古今圖書集成》, Commons,
  credited in `art/CREDITS.md`). Painters: Codex's image tool (2026-09-29) and
  local FLUX since Codex's quota ran out (his 「用flux吧」).
- `by_hero` {male, female} can pick an entry's picture by the hero's gender;
  none uses it since the hero is fixed (阿禾 is the girl, one portrait).

## The stage, the dialogue box, the book 【已建】

- **The stage is the skill's page:** the status strip (name, realm, 修为, 灵石,
  体力 ring), the scene card (place, caption, choices), the people strip, the
  goal line, one focus card at a time (creature, board, fight, map, item,
  codex, road, memory, homing …), the 事 chip, the 录 book, 书.
- **Taps are the page's; typed words are Ling's** (2026-09-29): a scene's
  choice Resolves on the page and Ling reads it in Look's `page_did`; the chat
  field says 「你想怎么做？」 (invite.js); Ling resolves free text against the
  exits. Buttons that want her are 问询 (the ask bar).
- **The dialogue box** (dialogue.js, 2026-09-29): the book's passage for the
  beat plays a paragraph at a time, speaker by speaker, in both languages,
  sized to the view; a scene's own passage restarts only in that scene.
- **先放一放 — the book set aside** (Hanli, 2026-10-26: 「能跳出来去玩小游戏, 玩完后在回来接着读」; rules/aside.mjs):
  mid-passage the box offers 先放一放 when something may be played meanwhile; its place (the passages left, the
  beat) goes on the save, so a reload or the phone takes it up; 接着读 rebuilds the beats from the book at that
  beat. Meanwhile one declared rule (`ASIDE_KINDS`) says what may be played, each only when its own system has it
  open: 人间功课, the 小游戏抽屉's card and its round, a pool's fight where one stands (the pool's own rule keeps it off
  while he stands in a scene), 闭关, 论道, 问签. The story's own board, the scene's choices, Move and anything of
  a later scene wait (refused `aside`). Never inside a key beat's lock.
- **手边的棋局 — the tray** (Hanli, 2026-11-02: 「可以, 按你说的做」, and the merge 「1,2 可以合并? 用边框颜色区分一下?」;
  rules/tray.mjs, cards.js trayHtml): one row under the stage, scrolling sideways (the phone too). First what opens
  here — the 回's story boards (gold border; not done, not on the stage, not behind `boardWaits`, not the aside's own
  board), then what stands beside the story here or anywhere (jade, 开局: a pool's fight, 问签, 观里的事【已删 2026-12-16】, the 秘境's row;
  闭关 stands in 全部, on the row only when 体力 is spent) — then those a walk away (jade, 去X ›, only where Move would take him), and last, muted, a pool at rest back within
  hours (「约 N 时辰后」). The small games are not in it: they are the 小游戏抽屉's one card (§ 小游戏抽屉). Each entry is
  declared in the one registry with 先放一放 (rules/aside.mjs `PLAY_KINDS` `tray`: what is left, where, its opener, the
  stage card it would repeat); Look carries `tray`; the page draws whatever comes. Empty, 「手边无局，随处走走。」.
  2026-11-12：「还是全部里都显示所有, 底栏精简? 这样简单些?」全部保留所有事项。
  底栏保留主线、至多一个目标和三个其他事项；有空位时才显示冷却，做完后下一件补上。
  **Only boards that differ each play** (Hanli 11-02, on 周衡's 灯谜 won four times: 「这个人参的灯谜我是否玩过几次了?」):
  a board with one fixed content leaves the drawer once won; one that varies stays. A board says which in
  its data (rules/pool.mjs boardVaries): a content pool in its deal (`deal.pool` · `deal.riddles` · `deal.deck`) varies,
  whatever else it says — the hook 周衡's 灯谜 comes back on once its deal carries a riddle pool; else `varies: true | false`
  on the task (a seeded deal or a foe the data cannot show: 五子 · 残局 · 配丹); else a ladder (`climb` or
  `deal.levels` of two or more) varies; else it is fixed. Won is `pool_won` (stamped when a board is counted done), or a win an older save kept (★ `stars`, the task done). An errand that still asks for
  the board's win keeps it in (its errand, not the drawer). Every hosted board declares or infers it (tests/pool-varies.test.mjs).
  A deal with a content pool carries what the board deals the next by: `seed` (the save's) and `n`, his wins of it
  before this play (`pool_wins`, counted as `task done` counts it; an older save won by its ★ alone counts one) — so a
  replay never asks again what he has won (rules/pool.mjs poolDeal, Look's dealOf).
- **观里的事** 【已删 2026-12-16: Hanli 2026-12-16: 「奇遇和观里的事儿感觉也可以删了」 → 「都删，传印挂到剧情」. rules/happenings.mjs, happenings.json, tools/happenings-sim.mjs and the 事 row, 主页 step and footer 时辰 chip are gone; 变着花样 (rules/variety.mjs, variety.json) and 妖兽出没's forms (rules/forms.mjs, forms.json) were not theirs and stay; 师父传印's lessons stand at the 讲堂 once 古六's 讲堂三日 is told (tasks/world.json `after: wm-qianye`, `needs`; tests/seals.test.mjs). What follows is the design as it stood.】 (Hanli 11-10: 「要放进剧情里, 现在的兽潮是个好例子…再想点其他点子, 加进去」 → 「可以，按这个做」; rules/happenings.mjs,
  worlds/jiuding/happenings.json): the small games reach him as things happening in the world. A happening is a place, who
  asks, a reason in the book's voice, when it may stand (`when` 时辰, `days` of the month, `after`) and the games it may deal.
  Each 时辰 lights up to three (seeded: save + day + 时辰; one a place; the Mac and the phone alike); away, the row names place ·
  who · why and 去; there, it deals ONE game — the kind played least recently first, never the one just played, only a
  kind met in the story, only what the device hosts (`phone: false`), a one-answer board never (boardVaries, or a skill kit
  in `again`). They change with the 时辰 (「未时 · 47 分换一批」) — their own draw, outside the 小游戏抽屉 (the one
  exception tests/drawer-lock.test.mjs declares). A board a happening deals at its place stands only through it. Pay is the game's own; 变着花样 — the day's 3rd and 5th kind — pays one
  small game each (`variety.own`). 妖兽出没 rotates its form by the beast's kind (`forms`: the card duel, a 守墙关 wave),
  least recent first, its pay the duel's. tools/happenings-sim.mjs: 60 days at 练气八层.
- **Yinyue on the stage:** one device, one Yinyue. The game stage is
  voice-only (`?pet=1&stage=1&body=0`, engine a250a04) — no 3D body in the
  game.
- **The book** (`scripts/read.html`, 书 chip): `story/index.json` names the
  books (aliases for old ids), `book.json` the 卷/回 with 回目, `classics.json`
  the classics at each 回's end; `[words]{注=id}` and `《书》{典=id}` marks.
- **只看改动** (Hanli 2026-10-05): each 回 is marked against the version last
  confirmed — blocks aligned by LCS, a rewritten one by sentence, `{注=…}`
  `{典=…}` and spaces ignored (book-diff.js, by rule). The list of changes
  stands right (a drop-down when narrow), the count in the contents. Each
  change is confirmed on its own (「✓ 确认这一处」 at its end, or ✓ in the
  list; never the whole 回), the rest still marked; 撤销 takes back the last
  confirm, one at a time.
  One store for the Mac and the phone: data/reader/<book>/ (verb `changes`,
  rules/changes.mjs); the first confirmed versions come from git once
  (`node lingjing/tools/reader-base.mjs`, default 93e20ac0 = 「10-04 上午」).
- **Phone** (Hanli, 2026-10-15): at ≤600 px wide, or ≤860×700, the chat folds into a bottom
  sheet with an unread dot; the header is at most two rows; popovers open as bottom sheets; boards
  are capped to the screen's height; a 亮相 portrait never covers the words.
- **Choices are one question:** the chat owns the question; while an AskUser
  is open the stage hides every button of the same name.

## 开篇 — a new save's ink title 【已建 2026-12-21】 (Hanli 2026-12-21: 「第一次打开lingjing, 是否也应该有个动画?」 → 「开场动画也做吧」)

rules/kaipian.mjs · scripts/kaipian.js + kaipian.css · linggen-mobile lingjing_kaipian.dart · tests/kaipian.test.mjs.

- **What:** the first open of a new save, before 第一回's first page: paper, then the mountain (world.json `kaipian.art`, a
  `places` painting, so the phone ships it) bleeding in like ink, the book's title brushed in (《九鼎录》 / *The Nine
  Cauldrons*, story/<id>/book.json `title` — not world.json's 九鼎), then the first scene's 卷 (卷一 · 沉鼎 / Volume One ·
  The Sunken Cauldron, book.json `volumes[].name`), fading into the first page. ≈5.2 s, no sound, one language. A tap or a
  key ends it; reduced motion: the still title for 1.5 s. Ends on its own clock, never on an animation's end.
- **Once per save, decided in one place:** `newState` stamps `kaipian: true` (a world declaring `kaipian` only); Look carries
  `kaipian: { title, volume, art }` to the page alone (never Ling, never 银月) while the stamp is on and the save is
  unplayed (first chapter's first scene, nothing done or ended); the page's verb `kaipian` takes the stamp off as it goes
  up — written, never logged, so Undo cannot bring it back. The stamp rides the save: seen on the Mac, never on the phone,
  and the other way. A save from before it has no stamp and never plays it; nor does a fixture or a save played forward
  (`seed --at`). A 重玩一遍 (`init`) is a new save and owes its own.
- **Order:** it is a moment (lingjing.js momentUp): the dialogue box and its voice, the 签, the 昨夜 card and the other
  moments wait; her first words and Ling's opening wait on it (enter → kaipianOver). Then 第一回's title card, then the page.
  On the phone the play's `_popFirstOpenCards` waits on it the same way.
- **The bots** tap it away first (`[data-kaipian]` in playbot CLEARERS, page-crawl CLEAR, playtest's moments).

## 哇时刻 — wow moments (his, 2026-09-29) 【已建】 (7 【远景】)

His order of value: **5 > 3 > 1 > 7 > 6 > 2 > 4**.

1. **鼎归 · 地图晕开** 【已建】 — a 鼎 taken home spreads its 州 like ink on
   宣纸 (rules/inkmap.mjs, inkmap.js, fx.js in WebGL, SVG otherwise): mist ·
   wash · ink with rivers, a red seal and a moon; ~7.4 s, tap to skip; **御剑**
   to a homed 鼎 for 1 体力; 卷轴 unroll at 下山. Lesson: a reward must brighten,
   never darken.
2. **大场面** 【已建 · 卷一】 — one per 卷 at most, the whole stage. 卷一's is
   **漳水立起** (古九; Hanli 2026-09-30): `setpiece.js` (the runner) +
   `setpieces/zhang.js` (the piece), Pixi + GSAP from fx.js's loaders, ink only,
   words never painted. Seven beats in the book's order, each tied to a verbatim
   line of 09-第九回.md (tests/setpiece.test.mjs holds it): `still` 2.8 s · `rise`
   4.8 s (the river stands, a thousand fish leap, twenty boats on the bare bed) ·
   `bingyi` 3.6 s (冰夷 on his two dragons rises through a pale pool) · `trial`
   5.2 s (the left dives, the right sweeps, both stop a foot from the boy with his
   arms open before the tofu girl) · `fall` 3.4 s · `seal` 4.6 s (the 洛书 stones,
   six and eight swapped, then traded; five pressed home; the ring lights; a beam)
   · `ding` 4.2 s (the 鼎 rises and shrinks; dusk; the token's second tail) —
   28.6 s. A beat plays, then holds for a tap (the dialogue box's next passage;
   `auto` runs on); a tap mid-beat finishes it; skip ends. Reduced motion: each
   beat's last frame. No WebGL: an SVG still per beat. After it the page plays
   what exists — 银月's memory 1, then 鼎归 — never drawn twice.
   **Declaration** (on the exit that raises 漳水; `story.mjs` carries it on the node):
   `"setpiece": "zhang"` (or `{ "id": "zhang" }`). **Page wiring** (the scene lane):
   a `setpiece` view slot ranked first; in `storyMoment(n)`, `const id =
   setpieceOf(n)` → `playSetPiece(slot, id, { lang, still: stillMotion(), onBeat,
   onDone })`, and hold `memory`/`homing` until `onDone` (they are already
   `YIELDS`). **Preview:** `scripts/setpiece.html?name=zhang` (`&auto=1`,
   `&still=1`, `&lang=en`; `&raf=timeout` for a tab whose frames are parked).
   **筑基天象** 【已建】 (2026-09-30; mid-size, not the 卷's 大场面; rebuilt on paintings the same day — his: the code-drawn one was 「太假」): scripts/setpieces/zhuji.js on setpieces/painted.js (shared with 漳水立起: camera moves over each painting, the 鼎归 ink-bleed soak into the next, nothing pictorial drawn in code). Seven paintings, art/setpiece/zhuji-a,b,c,d1,d2,e1,e2.webp (tools/paint-zhuji.py), in two worlds never mixed (his: 「筑基的图片在小满旁边画了个台子, 其实应该是内景的台子吧」): outside (a, b, e2) monochrome ink; inside him (c, d, e1) a small cosmos — dark void, faint stars, nebula-like ink, the black lake afloat. a 锅盖云 (gather) · b 一缕光 (light) · c 丹田台 (tai; the five Chinese gateways' glows light in turn) · d1→d2 那扇门 (door; the unreadable note soaks into 「今日放学」 as the camera pushes in) · e1 四桩 (zhu; the camera eases back into the cosmos) · e2 星垂 (stars → settle; he opens his eyes — the cliff soaks in from where he sits over the receding cosmos, the camera rises to the low stars, and the night closes under 「几道纹？」「……一道。」). **Declaration** (on `09-cliff`): `"setpiece": "zhuji"`, played by setpiece.js like any piece. Preview: `scripts/setpiece.html?name=zhuji`; stills: `scripts/setpiece-stills.html?name=zhuji`.
3. **银月的记忆是彩色的** 【已建】 — § 银月 in the game.
4. **山海经 图录** 【已建】 — the 图鉴's creature pages; the readable picture book later.
5. **世界记得你** 【已建】 — § 恩仇簿.
6. **真实世界进游戏** 【已建】 — § 真实世界.
7. **你自己的小人书** 【远景】 — each chapter prints the player's own version.

Not borrowed: gacha.

## 真实世界 — festivals and weather 【已建】

- **节日** (rules/festival.mjs, calendar.js, `festivals.json`): Chinese
  festivals and the 二十四节气, plus 元旦 and 圣诞 (told in-world, a 西域胡商's
  feast), reckoned locally on the real day only; each is one data entry —
  stage dressing, Ling's opening line, a festival task, a small gift, 银月's
  greeting.
- **Which picture the stage takes** (Hanli, 2026-10-15): a sealed instance's backdrops outrank
  all; then a **festival** (outdoor scenes only) > the **place's painting** (节气 tint and particles;
  indoors, tint only) > the **节气 picture** > **weather** (atmos.js `stagePick`).
- **天气** (rules/weather.mjs): the engine's `weather` sense (the skill never
  goes online) hands the reading for the city the player set once; drawn as a
  layer (snow · rain · fog); said once when it changes; never harder, at most
  a texture. **The plot never follows the real weather** (Hanli, 2026-10-14):
  a scene whose story names its sky declares it (`weather`, § A scene), and
  there Look's `weather` is the story's — `source: "story"` (else `city` /
  `season`), no temperature (that is the real city's), never `new`, so Ling
  never announces the real sky over the book's. The chip's popover still
  sets the city for every other scene.

## 画面效果 — PixiJS + GSAP 【已建】

The page stays web UI; **PixiJS** paints what must be drawn (ink wicking,
grain, particles, ink to colour); **GSAP** times one moment. Vendored, pinned
(`scripts/vendor/`); loaded only for a moment; one canvas per moment,
destroyed after; words never painted; no WebGL → the SVG/CSS version; one
module, `fx.js` (and its `fx-*.js` parts). **Built:** the 鼎归 pilot; 卷一's 大场面 (`setpiece.js`, § 哇时刻 ②);
**画活** (`fx-alive.js`, 2026-10-21): a still painting on the stage — the place's, the sky's, a beast's 出场 —
drawn on a MeshPlane whose grid bends where the painting has something that moves: trees and grass sway from
their roots (with the stage's wind), cloth from its rail, water shimmers, smoke and flame waver up, mist
drifts, a beast breathes. Declared per painting in backdrops.json `alive` (kind + box + amp;
`alive_creature` for every beast), tuned on `scripts/alive.html?art=<path>&boxes=1`. A painting is not a
moment (Hanli 2026-10-21: 「同意」 — living layers stay while the painting or the weather stands; if a phone runs hot, 20 fps or only the big trees and water): its canvas lives while it stands (30 fps, asleep under a set piece or a hidden tab), goes with its
cross-fade, and lies over the CSS still, which is the fallback (no WebGL, reduced motion). A struck body's
picture squashes under the blow (fx.js `squash`, Web Animations — a plate is too small for a mesh).
**Her colour memories in WebGL** (`fx-memory.js`, 2026-10-21): the colour soaks into her picture
the way ink wicks through 宣纸 — torn front, a warm light rim, a glow where it began, a slow push in — on
the card's own clock (`--mem-age`), one canvas over the picture's box, gone at the bloom's end; the CSS
bloom is the fallback. Preview: `scripts/fx.html?moment=memory&n=1`.
**Weather particles in WebGL** (`fx-weather.js`, 2026-10-21): the sky's three — snow in three depths
with a cool rim (it reads on white paper), rain as fine leaning streaks with rings on the lower stage, fog as
two sheets of paper-cloud drifting — carried by the stage's wind, laid right after atmos.js's CSS layer
(whose spans of those kinds step aside), 30 fps, asleep in a fight or under a set piece, gone when the layer
is laid again. Petals, leaves, fireflies and a festival's own stay CSS. Preview:
`scripts/fx.html?moment=weather&kind=snow|rain|fog&wind=0.6`.
**Chapter transitions** (`fx-hui.js`, 2026-10-21): when 「新的一回」's seal rises, fresh 宣纸 soaks over the
stage's painting from the middle (a light rim), the seal stands on a blank title page, then the painting
soaks back in — 3.6 s, the seal's own time; a seal tapped away sends the painting back at once. Nothing on
a pale stage (今线), no WebGL, reduced motion: the seal alone. Preview: `scripts/fx.html?moment=hui`.
Each 卷's 大场面 comes with its 卷 (§ 规矩).

## Player state 【已建】

`data/state.json`, ids only (its version `STATE_VERSION`, the last of `MIGRATIONS` in state.mjs):
`name`, `traits`, `tier`, `step`, `progress`, `wealth`, `stamina` +
`stamina_at`, `bag`, `cast`, `cards`, `deck`, `chapter`, `scene`,
`done_scenes`, `place`, `quests`, `chores`, `ledger`,
`memories`, `companion`, `marks`, `story` (≤600 characters, Ling's
`Summarize`; the rules never read it), `lingtian` (the 灵田, written only by
rules/lingtian.mjs and only by a move in the field — or by `zhengTired` when a card fight is lost (the 狰's mark): `{patches: [{herb,
age, planted_at, speed, grown, since, wet_at, bug_at, cleared_at, bonus}], seeds: {"<id>:<age>": n},
basket: {"<id>:<age>": n}, mastery: {<id>: n}, spring: {fill, at}, zheng: {exp, yaodan, tired_until, energy, energy_at, slept_at, body,
mood, mood_at, bond, pet_n, pet_at, skills: {<skill id>: 熟练 points}, carry: [<skill id>] | null, liked_n, liked_at}}` (§ 灵宠; a patch has no 五行
since 2026-12-21 — an older save's `soil` is read past); absent until that first
move — open from wm-yaoyuan (lingtian.json `after`), every read before it
takes the starting record from lingtian.json `first`, so an older save
needs no migration and a read never writes) … `log.jsonl` records every change
`{at, verb, args, before}` — the audit and what `undo` restores; bounded
(rules/log.mjs: trimmed to its newest ~4 MB / 400 lines once past 8 MB, a run of one
fight's `mark` lines kept as its first and newest). One writer
at a time (`state.json.lock`, then `busy`).

【已建 2026-12-16】 The 灵田 狰's card (cards.json `zheng` · `zheng-cheng` · `zheng-lingshou` · `zheng-guang`): 舔伤 (`guardMaster`; not 护主, the taunt word) replaced 入阵 抽 1, at Hanli's word (「抽一张牌不太好 … 每轮给小满回1点血」) — while it stands, at the start of each of his turns his lead heals 1 (幼崽 · 成年) or 2 (灵兽 · 独角狰), never past his 血; the verb `guardMaster`, decided in battle.js `guardMasters`. The wild 狰 (`zheng-wild`) keeps 入阵 抽 1. tests/zheng-guard.test.mjs.

## 灵宠 — the 狰 raised 【P1a 已建 2026-12-16: the rules】

Hanli 2026-12-16: 「灵兽和人一样, 有灵根, 一般是单一灵根. 不能喂其他属性灵草」 · 「灵宠需要玩家有一些交互, 比如喂食, walk, 抚触, 训练, 睡觉,
修行等 … 不同动作可以增长灵宠的不同属性」. Built on § Never: nothing starves or dies, no streak, no punishing timer, no countdown.

- **灵根.** One root, data: lingtian.json `zheng.root` (火, its card's element; tests/lingtian-pet.test.mjs holds the two equal). It
  eats any herb (Hanli 2026-12-21: 「狰虽然是5属性的, 也可以吃其他属性灵草吧? 故事里就喜欢吃萝卜」 · 「火属性, 功法, 技能必须要是火的.」 — his
  12-16 rule above relaxed, for feeding only), and rules/lingtian.mjs `MEALS` is the one place that says what each gives: its root's → 修为
  + 体魄; its favourite, the 萝卜 that tamed it → most 心情, 亲近, a little 修为; any other root's → a little 心情, never 修为 or a skill.
  Look marks the basket (`own`, `treat`, `exp`). Its 灵根, 功法 and skills stay 火. The five 五行 seals are gone.
- **银月 in the field.** She is Ling's 银月, not a thief: she never eats a herb (Hanli 2026-12-21: 「她不要偷吃了. 她出现了就是我们的yinyue,
  可以说话, 指导用户, 右边的聊天栏最好能和灵田里的yinyue互动」; an old save's `bitten` is read past). Awake, she still tends while he is away
  (`tend_after` nights). With the panel open the first sentence of her chat reply also stands in her bubble and the 狰 bristles
  (lingtian-page.js `herChat`; the whole reply stays in the chat); a tap on her opens 问问银月. She guides from Progress `field`
  (rules/lingtian.mjs `fieldFacts`): facts, never a line for her.
- **训练 in the field: she is the 狰's teacher** 【已建 2026-12-22, task N46qghyciQ part B】. A drill is seen: the 狰 walks to her stone,
  sits and heeds her (her moonlight on), does the skill it drills twice, turns back to her and what it gained stands over it; then it goes
  home, or lies down there when that took its last 精力. The rules' answer says all of it (rules/lingtian.mjs `train` → `trained`: `does`
  the skill's kind, `taught`, `mark`); one table says how it is played (lingtian-drill.js: the Mac's lingtian-zheng.js and the phone's
  lingjing_lingtian_zheng.dart both play it), of the painted poses it has, the light in code. `mark` is a milestone: its first drill ever,
  a 熟练 more, the last (练成). Only one she taught reaches her — a fact, the `lingtian_drill` moment (hersay.js `lingtianDrillWhat`), her word
  in the bubble as the mark is shown; a plain drill asks no model and she says nothing. `taught` is false when she sleeps, is away or
  another beast is in front: the 狰 drills where it stands, the same gain. A refusal (asleep, no 精力, at the top) plays nothing and says
  why; tired by a lost fight it still learns. On her stone she is drawn only while awake; bare, it still opens 问问银月. She never does the
  drill for him, and no number changed. Not built: a standing, teaching pose of hers (she has one painted pose, seated).
  tests/lingtian-drill.test.mjs.
- **Its numbers.** 修为 (its 层, as before) · 精力 (what it can do before it sleeps) · 体魄 · 心情 (rests at calm) · 亲近 (slow, lasting).
- **The verbs** (rules/lingtian.mjs, the field's one `ACTIONS` map): `feed` (one 精力 a herb: 修为 + 体魄; the treat: 心情 + 亲近),
  `pet` (抚触: 心情, 亲近 once a sitting; no 精力; a few a sitting), `walk` (散步: one 精力; 体魄 + 心情), `cultivate` (修行: all its 精力
  into 修为 × 心情, then it sleeps), `sleep`. Asleep, it refuses each of them with a word — never a time. They spend its 精力, never his
  体力 (that is his work in the field).
- **Read, never ticked.** `zhengAt` decides from stamps: asleep for `jingli.sleep_hours` after it lay down; 精力 full on waking and after a
  night's dawn; 心情 drifts back to calm from either side, so being away never sets it under calm. 体魄 and 亲近 never fall.
- **Numbers** (balance.json master.lingtian `zheng` · `pet`, each with its why): it climbs 层 1 → 9 in about `line_days` for the hourly
  player — `herb_share` (0.3) of it from its root's herbs, the rest from 修行 at the 心情 his strokes keep.
- **Skills** 【P2 已建 2026-12-17, task HuBidtw2pe】 (design-lingchong § 4). Its own, of its root: creatures.json `zheng.lingchong.skills`
  (the beast's row; lingtian.json `zheng.beast` names it) — 舔伤 (层 1) · 火息 (2, 入阵 aimed blow) · 击石之音 (4, 入阵 定) · 一角
  (7, `pierce`: its blow at the lead passes N 护体) · 五尾燎原 (10, the 灵兽 stage, 入阵 at its whole rank). Never before the phase its
  kinds open (cards.json `skill_realms`). A skill's number rises by 熟练 (1–5, `per_level`) and the realm of its 层 (`per_realm`; 击石之音's
  blow by 熟练 only, `by_realm: false`, the gate's call). `train --skill` (训练: 精力, a little 心情, points × 心情) raises 熟练; `carry
  --skills` picks the set it brings to 斗法 — `zheng.slots` 2 · 3 at 筑基 · 4 at 结丹, by its realm; no pick: the first learned. Record:
  `zheng.skills` (points), `zheng.carry` (his pick); a P1 save has neither and reads as 熟练 1, the first learned.
- **性格** 【P3 已建 2026-12-19, task Udzbn5Lpae】 (design-lingchong § 10). One nature a beast, fixed by its story: creatures.json
  `zheng.lingchong.nature` (贪吃 — tamed with a 萝卜), one of lingtian.json `natures` (贪吃 喂食 · 好动 散步 · 好斗 训练 · 黏人 抚触 · 懒 睡觉);
  never stored in the save, never changed, rerolled or bought. Its liked verb gives a little more — a lift only (rules/lingtian.mjs
  `TILTS`, the one place; numbers balance.json master.lingtian.pet.nature: 心情 × 1.2, 好斗's drill free of its 心情 cost, 黏人 +1 亲近
  on a sitting's first stroke, 懒 wakes with 精力 × 1.2). Found out, not told: `withZheng` counts the sittings its liked verb is done on
  (`zheng.liked_n`, `liked_at`; only rises); on the 3rd the beast's own `found` line follows the verb's say, once; from then on Look's
  `zheng.nature` (name, about — words, never a number; null before) shows on its sheet, reaches Ling through Look and 银月 through the
  night's `facts` (hersay.js lingtianNightWhat; the card's `says` do not print it), and the liked verb's say ends with its `liked` line
  and the 狰 rolls gladly (`liked` on the result). tests/lingtian-nature.test.mjs.
- **In the fight** the carried set rides on the card's lift (`lifts[id].skills`, rules/lingtian.mjs `standingAt`; `fightSetup` freezes it
  at the door) and stands in place of the printed row's effect and keywords — battle.js `ownEffect` · `keywordsOf`, the one reader
  (tests/lingchong-skills.test.mjs locks it). The printed rows stay 舔伤 alone at each stage's first 层, so every path without a lift (a
  tool, a wild context) fights as before. The card's face says the carried skills by name (`ownNames`; their words run past a body's
  face at 375); the 狰's sheet says each in full, with 熟练, 训练 and 带上.
- **Balance:** a full set, trained to the top, at each stage's top 层 lifts the fight no more than one rarity step (the next stage's card)
  plus the sim's spread — tools/battle-sim.mjs `petRows` (`--pet`, part of `--gate`). rules/power.mjs has no rarity scale; the check is
  there.
- **亲近** is shown (its count) and grows from 抚触 and the treat; its unlocks (it follows him, 游历, 化形) are § 6's and wait — nothing
  reads it yet. Not built from design § 2: 熟练 from a fight's use, 亲近 from fighting together.
- **Later** (design-lingchong § 5–6): 亲近's unlocks, 体魄 → its card's 血, the stages' looks and 化形, more 灵宠 of other roots (the
  basket's other herbs find their eater), 装备 · 法宝. The phone comes next.

## A turn — what the context holds 【已建】

SKILL.md (~1.8k tokens, cached) · tools (~0.9k, cached) · Look's brief
(~150) · the story so far (~400) · this scene (~300) · the last ~10 messages
(~800): about 4.5k tokens a turn, most cached. Guides ride only when a result
names them. **One session per game day** (resume under 24 h, else fresh,
beginning with Look); long days fall to the engine's compaction.

## Tools 【已建】

Shell tools: `bash $SKILL_DIR/scripts/run-js.sh $SKILL_DIR/scripts/rules.mjs
<verb> --key=value …`, one JSON object each; an empty or `{{placeholder}}` arg
is dropped; no tool name may collide with the engine's built-ins. Declared
(SKILL.md): **Look · Progress · Story · Resolve · Judge · Practice ·
Move · Trade · Lundao · Tame · Refine · Ring · Divine · Lang · Make · Enter ·
Leave · Build · Restart · Go · Undo · Saves · Save · Load · Forget · Worlds ·
Travel · Amend · Art · Meet · Quest · Show · Remember · Guide**, and the
page's **Verb** (`page_only`, POST /api/skills/lingjing/tools/Verb — the same
rules.mjs, refused when signed out).

- **Ling drives** (his, 2026-09-16): restart, go to a scene, the map, worlds,
  saves — every one a logged verb; the destructive ones (Restart, Load,
  Forget, Undo) wait for one AskUser.
- **The library** — `data/saves/<id>.json`: day saves (two weeks), named
  saves, parked worlds.
- **The page is the only witness** to a board or a fight: it records the win;
  no Ling tool can pass one; Look marks it `won: true`.
- **Show** is a data tool: its args reach the page as a card.
- SKILL.md's laws: never a number the rules did not return; every change
  through a tool; map words to an exit's `means`; refuse in the world's
  voice; end with a way forward; real-life requests are Yinyue's.

## Online 【已建】 · server authority 【远景】

- **The rules run on the player's machine; the cloud stores.** SKILL.md
  `cloud: {save: [data/state.json, data/worlds], skip: [art]}`; sign in to
  play (the gate); the page syncs on entering and after a win; a write names
  the version it read, a stale one re-reads; conflict copies are kept. Only
  the game's state crosses — from other apps only a chore's done and when.
- **The cloud is for subscribers (11-03; agent's pick, Hanli delegated 11-03).**
  Hanli: 「订阅用户才存云端, 非注册付费用户, 只可以本地同步」, 「应该鼓励用户订阅」.
  A sign-in still opens the game; the account's cloud copy is kept only while
  subscribed (a trial counts), and a lapsed copy is kept, never deleted, until
  a resubscribe. Free accounts sync phone ↔ Mac only. The phone reaches the
  cloud itself (HTTPS) as well as the Mac (WebRTC), cloud first.
- **One winner rule, declared:** SKILL.md `cloud.further` — scenes done, realm,
  layer and 修为 (within one realm and save version), the later story move,
  the later write; a tie to the other side; the loser kept as a copy. The
  engine (Mac ↔ cloud) and the phone (↔ cloud, ↔ Mac) read the same
  declaration (`tools/further.mjs` ships it to the phone).
- **Encouraging, tactfully:** the engine and the phone hand facts only —
  `cloud: on|off|lapsed`, `kept_at`, `synced_at`, `rose_local_at` (the first
  realm/layer rise while local-only), and on the phone "away from the Mac with
  progress it lacks". 银月 words them, never mid-play, one a day at most; a
  settings line says where the save lives.
- **Rules at home cost nothing** while a cheat cheats only their own game.
- **【远景】 Server authority**, the moment players compare (a ranking, the
  table, trade): `rules.mjs` in a Worker on linggen.dev, content bundled into
  the site (chapters deploy on their date), tools as endpoint calls, the save
  cloud-only. Kept true now so nothing blocks it: rules pure inside, content
  through one loader, one verb one JSON answer, the page writes nothing but a win.

## Playing together — the table 【远景】

Several players in one chat, Ling as host (up to four friends over WebRTC
rooms; the host's models). Rewards land in each player's own save through
their own rules. Rounds by default, free talk that never wakes Ling, the first
tap answers a group AskUser. **Three judges:** a key (riddle, creature,
corpus), a board (the page witnesses), Ling (one turn for a couplet or a plan).
Teams: one, two, or each alone. **First set:** 灯谜 race, 山海经 guess, 飞花令,
奇遇 together, 斗法. **The engine needs:** a shared chat with members, the
speaker on every message, talk that is not a turn, group AskUser, a shared
board channel; later private cards and team chat. None of it names the game.
The full plan: archive.md § doc/design.md as it stood 2026-09-30 § Playing together.

## Access and pay 【已建】

Sign in to play; Linggen's free tier, then the $5 plan — the game included,
never sold apart. Any model plays (Linggen Cloud or the player's own).

## Memory, languages, testing 【已建】

- **No memory recall** in the game's session: its memory is the save and its
  `story`; a skill-bound session is the skill's on every surface (linggen
  `73a6cf5`). The game writes nothing into Yinyue's memory.
- **Languages:** `lang` in the state; every authored string `{zh, en}`; the
  player's own words set the language (`Lang`); English uses the fandom's
  terms (Qi Condensation, Foundation Establishment, Core Formation, Nascent Soul).
- **Testing:** the rules are pure and node-tested; the content lint; a
  model-free playthrough; the balance gate; **live checks use a scratch save**
  (`?save=test`, rules `--save=test`, `&seed=fresh|real|<fixture>`) — the page
  opens no chat and the player's save is never touched.
- **Seeded saves:** `rules.mjs seed --save=<n> --at=<scene|回|秘境>` builds a realistic save by
  playing forward (guide/testing.md); play-testers run one per 回, in parallel.
- **Coverage, in layers** (tools/README.md): the invariant checker (`rules/health.mjs`), the
  state-space explorer, policy sweeps (all-win · all-skip · lose-retry · random), and the page
  crawler — a human-like bot per board and dead-control detection 【在建】.
- **Unstick** (Ling's tool, guide/steer.md): runs the checker on the live save and applies only
  safe repairs — skip a stuck board with no reward, move him to the scene's place, re-tell owed
  passages, clear a stale lock, reopen a road. Never grants, never jumps ahead; asks once;
  undoable. Ling offers it when the player says he is stuck.

## Follow-ups from the 2026-09-30 rulings

The book fixed the hero as **沈小满** (male) and **阿禾 = 周禾** (female), third
person, no gender marks, and the game follows 原神 (story DESIGN § 四, § 四·五).

- ✅ **【已建】 the game follows** (2026-09-30): no 名字 card and no 男 · 女 —
  石坳村 goes on by a plain tap (`begin`); `people.json` `hero` names him and
  `newState` / `fitWorld` put him on every save (an old card-named save loads as
  沈小满, a boy); `{name}` fills him by the text's language; `slots.ban` and the
  `address` words are fixed; 阿禾's portrait pair went (`ahe-boy.webp` deleted);
  the book page fills the fixed hero; daily draws are seeded per save (`seedOf`: the save's own `seed` — its creation time, or once the name an old save was given), not by the now-shared name; SKILL.md and guide/tell.md say so. The
  value card stays for a scene that names a thing (tests/naming.test.mjs runs it
  on the old exit, tests/fixtures/name-card-exit.json).
- **Still open:** the prologue's scene passages still say 「这个少年，就是你」 and
  speak to 你 (the book is third person now); the book's 古二–古八 (renumbered 2026-10-02) still carry
  `{name}`/`{他|她}` marks and first person; every draw seeded by `state.name`
  (the deck's order, the day's riddle, road meets, 论道) is now the
  same for every player — seed them by the save's `created` if that matters.

## Open

- **Chapters 02–09 are the old spine** (银月's bell backstory); `00-zhuji` and `01-ji`
  follow the book since 2026-09-30; the rest wait for their 卷.
- **Flash-Lite lessons (2026-09-15):** a weak model tells a side story in one
  breath, drops authored lines in a long session, skips the last button.
- Offline play (the save needs the network) · the phone's chat · whether the
  plan's players get a larger 体力 pool · a healthy user gets a better Linggen
  (to talk through).

## 秘境探险 — the map run 【已建 · 第一重 played】

(Hanli, 2026-10-28: 「每个秘境给个名字? 和故事对应上?」)
The classic roguelite act (Slay the Spire's map, Hades' boons), at the stone door after 古五's 秘境 passage (the passage
itself untouched). `worlds/jiuding/mijing.json` (the nine 重, rooms, beasts, boons, 奇遇) · `rules/mijing.mjs` · the
card `scripts/mijing.js` · numbers `balance.json master.mijing`.
- **The door** (§ 耗材): a run costs `door` 体力 once at the door (refused whole when short) and no room inside costs any;
  `cap_day` runs a day; the road to the door opens on a run left. Away from the stone door the runs left live in the bottom
  tray's 秘境 row (去石门), also in 全部 › 其他. The 秘境令 is off (`key.on` false); with it on, a run takes one 令, dropped by
  兽潮 · 切磋 · 妖兽出没 wins (`keyDrop`).
- **The map:** four rows, 7–8 rooms in all (mijing.json `layers` · `rooms`), with branches, a 大妖 at the head; every room on a way to it (a run 15–25 minutes,
  17.3 on average). A room has something
  to play (`deals.weight` 80) or is a pick — 奇遇 (data decides, 银月 says it), 灵泉 (rest or temper a 功法), 宝箱 — by
  their weights; the first row all play, a 灵泉 before the 大妖, a 奇遇 past the first.
- **Every play room a different game (2026-11-10, Hanli: 「秘境里面每一步随机游戏类型吧, 每次都玩不同的游戏」):** each is
  dealt from one pool (`mijing.json deals.pool`: the card duel, 格斗, the four 塔防 kits, 华容道, 拼图, 五子, 残局, 太鼓, 抚琴,
  夺路), each game once a run, seeded by the run (the deal is on the map, so a reload never changes a room); a run longer
  than the pool draws it again, never the game of the room before. The level by the 重: each deal's nine cells (`lv` ·
  `level` · `ai`); a 塔防 room's made by its kit's tide maker. The room takes the game's flavour as its kind: 妖兽 (the card
  斗法, the page's own room; a 凶兽 at `elite` 0.2 past the first row), 心魔 (格斗 against 沈小满's own shadow, a level of
  the 心魔 series by his realm — his sheet washed dark, his own moves turned on him), 守关 (a 塔防 wave; names the 重's 妖兽 it meets), 机关 (华容道 ·
  拼图 of the 重's painting), 阵 (五子 · 残局), 古乐 (太鼓 · 抚琴), 险道 (夺路, a 古 run's level with the story's lines
  off). The 大妖 stays the 重's card duel, outside the pool. Out: 洛书 (the story's two boards alone), 药园捉虫 (its lines are the herb
  garden's), 结印 alone (needs a camera; it is the 塔防 boards' dock — the seal it asks for takes turns among the seals he has learned, each cast moving it on, the sword seal alone before a second is his: Hanli 2026-11-21, games.md § 手势斗法). A run begun on the phone draws no `phone: false`
  deal (rules/chores.mjs hostOf). A lost board is played again in place or left by 撤 (a quarter of 气血), as 守关's
  always was; only a lost card duel ends the run. tests/mijing-deals.test.mjs.
- **The run:** 气血 carries (a fight's door takes it as `wounds`, a board costs it by its stars, never below 1; 撤 off a
  board costs a quarter). Boons lie on what each game reads. The 大妖 clears it: all the loot, 灵石, pills, an arm, its
  card (the 大妖's gift, else a beast of the 重's he lacks), the next 重 open. Death or leaving keeps the loot by the depth reached. 修为 is the minutes cleared at a low
  share of the games' rate (a day's two runs about a tenth of a 练气 layer).
- **The nine 重** follow the book's places, each open once its scene is passed: 凶崖 · 暗河 · 石室 (古五: the 沉鼎秘境 itself, 第一重 its 凶崖), 灵草谷 ·
  九格崖 (古七), 孤崖 (古八), 漳渊 (古九), 雷泽 (卷二), 九鼎 (九鼎篇终).
