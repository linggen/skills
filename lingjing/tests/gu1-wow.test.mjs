// 第一回's retention beats (Hanli 10-22: 「你说的1-6 都是好主意, 按你说的改一遍. 关键是能留住玩家」): 讨饼债 at 00-yinyue
// (a reverse 二十问 银月 wagered) was one until it was cut 2026-12-15 — the dawn reads whole; and the teaching 斗法
// at 00-fox — the card fight met before 第三回's 蠪侄, the book's own face-off with the hurt fox.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent, lint } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { duel, fightSetup, playTo, resolve } from '../scripts/rules.mjs';
import { hasCompanion } from '../scripts/rules/companion.mjs';
import { pageHerGame } from '../scripts/rules/hergame.mjs';
import { foeOf } from '../scripts/rules/world.mjs';
import { act, begin, foeTurn } from '../scripts/battle.js';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const NOW = new Date('2026-10-01T09:00:00+08:00');
const ctx = (now = NOW) => ({ now, quests: [] });
const scenes = content.chapters['00-prologue'].scenes;
const at = (id) => playTo(content, newState(content, 'zh', NOW), id, { now: NOW }).state;

/* ── 讨饼债, cut ── */

// Cut 2026-12-15 (Hanli: the trimmed games — 「剧情用到的感觉也可以删了. 尤其是聊天, 不好玩」 — then the designer's table,
// 「好，按这个做，从古1开始」): the dawn's passage reads whole, the book's 「一言为定。本王，欠你一张饼。」 owns the debt.
test('讨饼债 is cut: 00-yinyue reads its passage whole — no board, no offer, the way on a plain step; the book keeps the debt', () => {
  const sc = scenes['00-yinyue'];
  assert.ok(!(sc.show ?? []).some((c) => c.card === 'board'), JSON.stringify(sc.show));
  assert.deepEqual(sc.offers?.tasks ?? [], []);
  assert.equal(sc.story_after, undefined, 'one passage, not split');
  assert.equal(sc.exits.find((e) => e.id === 'follow').needs?.task, undefined);
  for (const lang of ['zh', 'en']) assert.match(sc.story[lang], lang === 'zh' ? /烂成这样。」[\s\S]*小满道：「……你是那只狐狸？」[\s\S]*一言为定/ : /Rotten through\."[\s\S]*Xiaoman said, "…Are you that fox\?"/);
  // its chat went with 聊天 (2026-12-15): no task, no level left
  assert.equal(content.tasks.tasks.some((t) => t.id === 'yinyue-what' && !t.cut), false);
  assert.equal(content.levels.levels.some((r) => r.story?.task === 'yinyue-what' && !r.story.cut), false);
  assert.deepEqual(lint(content), []);
  // Walked there and on: she joins by 带她出谷, nothing to play first.
  const s = at('00-yinyue');
  assert.equal(hasCompanion(s), false);
  const on = resolve(s, content, ctx(), { exit: 'follow' });
  assert.equal(on.result.ok, true, JSON.stringify(on.result));
  assert.equal(hasCompanion(on.state), true);
  // Unmet, she is never held for a round (the on-stage hold went with this board).
  assert.equal(pageHerGame(content, s, { hold: 1, task: 'jiaxin-letter' }, NOW).result.refused, 'no-host');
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
