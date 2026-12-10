// 第一回's two retention beats (Hanli 10-22: 「你说的1-6 都是好主意, 按你说的改一遍. 关键是能留住玩家」):
// 讨饼债 at 00-yinyue — the player's first real AI moment, a story board: 银月 leads, a reverse 二十问 she wagers (Hanli
// 10-28: 「AI对话的游戏, 最好让AI提问, 玩家先说的话不知道怎么说」; it was the free-text bingzhai.js from 10-22, and the forward
// 二十问 before that) — and the teaching 斗法
// at 00-fox — the card fight met before 第三回's 蠪侄, the book's own face-off with the hurt fox.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent, lint } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { duel, fightSetup, playTo, resolve } from '../scripts/rules.mjs';
import { fitPresence, herAwake, hasCompanion, HER_GAME_TTL_MS } from '../scripts/rules/companion.mjs';
import { pageHerGame } from '../scripts/rules/hergame.mjs';
import { foeOf } from '../scripts/rules/world.mjs';
import { act, begin, foeTurn } from '../scripts/battle.js';
import { kindOf } from '../scripts/games/jinchat-games.js';
import { arcadeAt } from './arcade-at.mjs';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const NOW = new Date('2026-10-01T09:00:00+08:00');
const ctx = (now = NOW) => ({ now, quests: [] });
const scenes = content.chapters['00-prologue'].scenes;
const at = (id) => playTo(content, newState(content, 'zh', NOW), id, { now: NOW }).state;
const task = content.tasks.tasks.find((t) => t.id === 'yinyue-what');

/* ── 讨饼债 ── */

test('讨饼债 stands at 00-yinyue: the passage split word for word after 「烂成这样。」, the way on waits for it', () => {
  const sc = scenes['00-yinyue'];
  assert.deepEqual(sc.show, [{ card: 'board', id: 'yinyue-what' }]);
  assert.deepEqual(sc.offers.tasks, ['yinyue-what']);
  assert.equal(sc.exits.find((e) => e.id === 'follow').needs.task, 'yinyue-what');
  for (const lang of ['zh', 'en']) {
    assert.match(sc.story[lang], lang === 'zh' ? /烂成这样。」$/ : /Rotten through\."$/);
    assert.match(sc.story_after[lang], lang === 'zh' ? /^小满道：「……你是那只狐狸？」/ : /^Xiaoman said, "…Are you that fox\?"/);
    assert.match(sc.story[lang], lang === 'zh' ? /烂成这样。」$/ : /Rotten through\."$/);
    assert.match(sc.story_after[lang], lang === 'zh' ? /^小满道：「……你是那只狐狸？」/ : /^Xiaoman said/);
  }
  assert.equal(task.game, 'jinchat');
  assert.equal(task.needs, 'her');
  assert.deepEqual(task.title, { zh: '讨饼债', en: 'The flatbread debt' });
  assert.equal(task.deal?.chat, 'yinyue-bing', 'its chat, the task\'s deal (the 游戏厅\'s 试玩 deals it too: arcade-board.js arcadeRow)');
  assert.equal(arcadeAt('yinyue-what')?.game, 'jinchat', 'the 游戏厅 lists it under 聊天');
  assert.deepEqual([content.levels.levels.find((r) => r.story?.task === 'yinyue-what' && !r.story.cut)?.game, content.levels.levels.find((r) => r.story?.task === 'yinyue-what' && !r.story.cut)?.story.scene], ['jinchat', '00-yinyue'], 'its cell places it');
  assert.ok(!content.games.games.some((g) => g.id === 'twenty' && g.task), 'the 游戏厅\'s 二十问 (group ai) is another game; no story row of it is left');
  // The book owns the debt after the board either way (no new book sentence): the done line is its own.
  for (const lang of ['zh', 'en']) assert.ok(sc.story_after[lang].includes(task.done_line[lang].replace(/^「|」$/g, '').replace(/^"|"$/g, '')), lang);
  assert.deepEqual(lint(content), []);
});

const CHATS = content.games.games.find((g) => g.id === 'jinchat' && !g.task).data.chats;

test('讨饼债: 银月 leads — a reverse 二十问 she wagers, she voices it, the page counts; stumped, she owns it (bing-debt)', () => {
  const c = CHATS[task.deal.chat];
  assert.equal(task.deal.chat, 'yinyue-bing');
  assert.equal(c.agent, 'yinyue', 'her own lines');
  assert.equal(c.game.kind, 'guess');
  assert.equal(kindOf(c.game, 'en'), 'guess', 'the same game in English');
  assert.ok(!c.chips?.length, 'nothing for him to compose');
  for (const lang of ['zh', 'en']) assert.ok(c.game.facts[lang] && task.how[lang]);
  assert.match(c.game.facts.zh, /沈小满/);
  assert.match(c.game.facts.zh, /别报名字/);
  assert.deepEqual(task.marks, { stumped: 'bing-debt', guessed: null }); // a skip is no grade (Hanli 11-03)
  assert.equal(scenes['00-yinyue'].exits.find((e) => e.id === 'follow').refuse.zh, '她还没认——先跟她赌完这一局二十问。');
});

test('讨饼债 is no 灯谜 and no 饼: 第二回\'s next chat (吓马三) is a 灯谜 whose answer is 饼 — a 回 turns between, never the same kind', () => {
  const masan = CHATS[content.tasks.tasks.find((t) => t.id === 'rent-bluff').deal.chat];
  const mine = CHATS[task.deal.chat];
  for (const lang of ['zh', 'en']) assert.notEqual(kindOf(mine.game, lang), kindOf(masan.game, lang), lang);
  assert.ok(!JSON.stringify(mine.game.answers ?? mine.game.zh?.answers ?? []).includes('饼'));
});

test('unmet at 00-yinyue, she is held on the stage for the round — only there, only for its board; she never joins by it', () => {
  const s = at('00-yinyue');
  assert.equal(s.scene, '00-yinyue');
  assert.equal(hasCompanion(s), false);
  const held = pageHerGame(content, s, { hold: 1, task: 'yinyue-what' }, NOW);
  assert.equal(held.result.ok, true, JSON.stringify(held.result));
  assert.equal(held.keep.her_game.stage, '00-yinyue');
  const fitted = fitPresence(content, held.keep, NOW);
  assert.equal(fitted.companion.awake, true, 'the engine\'s flag: her turn runs');
  assert.equal(hasCompanion(fitted), false, 'not joined');
  assert.equal(herAwake(fitted, NOW), false, 'no moments, no gifts: the round only');
  // The hold lapses, or ends: the flag goes.
  const later = new Date(NOW.getTime() + HER_GAME_TTL_MS + 1000);
  assert.equal(fitPresence(content, fitted, later).companion.awake, undefined);
  const off = pageHerGame(content, fitted, { hold: 0, task: 'yinyue-what' }, NOW);
  assert.equal(fitPresence(content, off.keep, NOW).companion.awake, undefined);
  // Left by 「算了，往下走」 (the page ends no round then): the board done, the flag goes on the next read.
  const left = { ...fitted, tasks: { ...fitted.tasks, 'yinyue-what': { status: 'done', skipped: true } } };
  assert.equal(fitPresence(content, left, NOW).companion.awake, undefined);
  // Another board, or another scene: no hold.
  assert.equal(pageHerGame(content, s, { hold: 1, task: 'jiaxin-letter' }, NOW).result.ok, false);
  const cave = at('00-cave');
  assert.equal(pageHerGame(content, cave, { hold: 1, task: 'yinyue-what' }, NOW).result.refused, 'no-host');
  // Won (or left), the story goes on and she joins by 带她出谷 as before.
  const done = { ...s, tasks: { ...s.tasks, 'yinyue-what': { status: 'done' } } };
  const on = resolve(done, content, ctx(), { exit: 'follow' });
  assert.equal(on.result.ok, true, JSON.stringify(on.result));
  assert.equal(hasCompanion(on.state), true);
});

/* ── the teaching 斗法 at 00-fox ── */

const foxGame = () => scenes['00-fox'].exits.find((e) => e.id === 'save').game;

test('00-fox: 「受伤的野兽最凶」 — the save exit is a 试 of nerve (survive 3), three cards of the book, the exit\'s passage unchanged', () => {
  const g = foxGame();
  assert.equal(g.kind, 'duel');
  assert.equal(g.creature, 'foe-yinhu');
  assert.equal(g.foe.trial.survive, 3);
  assert.ok(g.foe.trial.goal.zh && g.foe.trial.goal.en);
  assert.deepEqual(g.foe.extra, ['kuzhi', 'waiyi', 'bupa']);
  for (const id of [...g.foe.extra, ...g.foe.deck]) assert.ok(content.cards.cards.find((c) => c.id === id)?._token, `${id}: a trial's card, never in a deck or a reward`);
  assert.match(scenes['00-fox'].exits.find((e) => e.id === 'save').story.zh, /它不咬了。/);
  const s = at('00-fox');
  assert.equal(resolve(s, content, ctx(), { exit: 'save' }).result.refused, 'game-not-won');
});

test('the teaching fight cannot be lost: ending every turn at once still stands three of its turns', () => {
  const s = at('00-fox');
  const g = foxGame();
  const catalog = Object.fromEntries(content.cards.cards.map((c) => [c.id, c]));
  for (let d = 0; d < 10; d += 1) {
    const st = begin(fightSetup(content, s, foeOf(content, g), NOW, g.id, `fox|${d}`), catalog);
    for (let n = 0; n < 40 && st.outcome === 'open'; n += 1) {
      if (st.whose === 'foe') foeTurn(st); else act(st, { kind: 'end' }, 'you');
    }
    assert.equal(st.outcome, 'won', `day ${d}`);
    assert.equal(st.log.find((x) => x.act === 'trial-passed')?.how, 'survive');
    assert.ok(!st.log.some((x) => x.kind === 'fatigue'), `day ${d}: no 反噬 in a teaching fight (foe.fatigue: false)`);
    assert.ok(st.you.hp > 0, `day ${d}: ${st.you.hp}/${st.you.hpMax} — not a card played, still standing`);
  }
});

test('won, it pays no 修为 or 灵石 and leaves no card or loot (the common 符 roll aside: tests/fox-charm.test.mjs) — and the story goes on to the cave', () => {
  const s = { ...at('00-fox'), stamina: 100 };
  const r = duel(s, content, ctx(), { id: 'fox-bite' });
  assert.equal(r.result.ok, true, JSON.stringify(r.result));
  const won = { ...s, wins: { ...s.wins, 'fox-bite': NOW.toISOString() } };
  const on = resolve(won, content, ctx(), { exit: 'save' });
  assert.equal(on.result.ok, true, JSON.stringify(on.result));
  assert.equal(on.state.scene, '00-cave');
  assert.deepEqual(on.state.cards, s.cards, 'no card');
  assert.equal(on.state.progress ?? 0, s.progress ?? 0);
  assert.ok(!content.creatures.creatures.find((c) => c.id === 'foe-yinhu').loot, 'no loot');
});

test('`fatigue: false` is a fight\'s own word, in data: the setup carries it, a dry deck then costs nothing — every other fight still tires', () => {
  const g = foxGame();
  assert.equal(g.foe.fatigue, false);
  const s = at('00-fox');
  assert.equal(fightSetup(content, s, foeOf(content, g), NOW, g.id, 'fox').you.fatigue, false);
  const catalog = Object.fromEntries(content.cards.cards.map((c) => [c.id, c]));
  const plain = (fatigue) => {
    const st = begin({ mode: 'pve', seed: 'f', you: { tier: 'qi', deck: [], extra: [], ...(fatigue === false ? { fatigue } : {}) }, foe: { tier: 'qi', deck: ['ziya', 'ziya', 'ziya', 'ziya', 'ziya', 'ziya', 'ziya', 'ziya'] } }, catalog);
    for (let n = 0; n < 12 && st.outcome === 'open'; n += 1) { if (st.whose === 'foe') foeTurn(st); else act(st, { kind: 'end' }, 'you'); }
    return st.log.filter((x) => x.kind === 'fatigue').length;
  };
  assert.equal(plain(false), 0, 'no 反噬');
  assert.ok(plain(undefined) > 0, 'without the word, a dry deck tires as ever');
  // The 三试 and every other scene fight carry no such word.
  const others = Object.values(content.chapters).flatMap((ch) => Object.values(ch.scenes ?? {})).flatMap((sc) => sc.exits ?? []).filter((e) => e.game?.foe && e.game.id !== 'fox-bite');
  assert.ok(others.length && others.every((e) => e.game.foe.fatigue === undefined));
});

test('a bite goes at the 护主 first (Hanli 10-22: 「护主牌没发挥作用」): with the 补丁外衣 standing, the fox\'s 龇牙 lands on it, not on him', () => {
  const s = at('00-fox');
  const g = foxGame();
  const catalog = Object.fromEntries(content.cards.cards.map((c) => [c.id, c]));
  assert.equal(catalog.ziya.effect.bite, true, '龇牙 is a bite');
  let checked = 0;
  for (let d = 0; d < 10; d += 1) {
    const st = begin(fightSetup(content, s, foeOf(content, g), NOW, g.id, `fox|bite|${d}`), catalog);
    for (let n = 0; n < 40 && st.outcome === 'open'; n += 1) {
      if (st.whose === 'foe') {
        const guarded = st.you.board.some((m) => m.taunt), k = st.log.length;
        foeTurn(st);
        // while the jacket stands every bite is its; only once it is gone may one reach him
        const hurts = st.log.slice(k).filter((x) => x.act === 'hurt' || x.act === 'hurt-minion' || x.act === 'withdrew');
        const firstOnHim = hurts.findIndex((x) => x.act === 'hurt');
        if (guarded && hurts.length) {
          assert.equal(hurts[0].act, 'hurt-minion', `day ${d}: the first bite is the jacket's`);
          if (firstOnHim >= 0) assert.ok(hurts.slice(0, firstOnHim).some((x) => x.act === 'withdrew'), `day ${d}: none reaches him before the jacket goes`);
          checked += 1;
        }
        continue;
      }
      const jacket = st.you.hand.findIndex((id) => catalog[id]?.kind === 'minion' && catalog[id]?.keywords?.includes('taunt'));
      if (jacket >= 0 && !st.you.board.some((m) => m.taunt)) act(st, { kind: 'play', index: jacket }, 'you');
      act(st, { kind: 'end' }, 'you');
    }
  }
  assert.ok(checked > 0, 'a bite met the jacket at least once');
});
