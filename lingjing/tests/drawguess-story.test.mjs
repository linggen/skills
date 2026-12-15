// 画猜 in the story (Hanli 10-19: 「ai游戏放到游戏中吧, 还挺好玩的. 但要结合剧情」, 「秘境里也放一个.
// AI猜都是Yinyue猜」, 「秘境里可以有随机游戏」, 「AI猜画可以多放几个地方」). The guesser is always 银月,
// and only where she is: 第六回's 家信 (娘 cannot read: a picture beside each line) (本王考考你 left with the drawer's
// kao, 2026-12-15) (the 秘境 rerun's 奇遇 went with the rerun,
// 2026-10-28; its pool and frames, worlds/jiuding/qiyu.json, wait for the roguelite) (never while she sleeps — the rules', not a prompt's).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { storyCellOf } from '../scripts/story-cell.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, task, win } from '../scripts/rules.mjs';
import { letterGrade, matches, normalize, roundsOf, stubReply } from '../scripts/games/drawguess-rules.js';
import { describeWord, describeDeal } from '../scripts/games/drawguess-words.js';
import { wordCard, askGuess } from '../scripts/games/drawguess.js';
import { lookTurn } from '../scripts/games/drawguess-ling.js';
import { WORDS, trayHtml } from '../scripts/cards.js';
import { PLAY_KINDS } from '../scripts/rules/aside.mjs';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const reg = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8'));
const DATA = reg.games.find((g) => g.id === 'drawguess').data;
const taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);
const at = (now) => ({ now, quests: [] });
const awake = (s) => ({ ...s, companion: { ...(s.companion ?? {}), joined: true, asleep: false } });
const asleep = (s) => ({ ...s, companion: { ...(s.companion ?? {}), joined: true, asleep: true } });

/* Every word list: each word with its English, no spelling shared by two words of one list. */
test('the word lists: the 家信\'s lines, 本王考考你\'s met things, the 秘境\'s — each with its English and its own spellings', () => {
  for (const [name, list] of [['met', DATA.met], ['mijing', DATA.mijing]]) {
    const seen = new Map();
    for (const w of list) {
      assert.ok(w.zh && w.en, `${name}: ${w.zh}`);
      for (const s of [w.zh, ...(w.also ?? []), w.en, ...(w.enAlso ?? [])].map(normalize)) {
        assert.ok(!seen.has(s) || seen.get(s) === w.zh, `${name}: ${s} in ${seen.get(s)} and ${w.zh}`);
        seen.set(s, w.zh);
      }
    }
  }
  for (const w of DATA.met) {
    if (w.after) assert.ok(Object.values(content.chapters).some((c) => c.scenes?.[w.after]), `${w.zh}: after ${w.after} is a scene`);
    if (w.cast) assert.ok(content.creatures.creatures.some((c) => c.id === w.cast), `${w.zh}: cast ${w.cast}`);
  }
});

test('第六回\'s 家信: the board is drawn for 娘, 银月 reads it; the lines are the book\'s own, the passage untouched', () => {
  const t = taskOf('jiaxin-letter');
  assert.equal(t.game, 'drawguess');
  assert.equal(t.period, 'once', 'old saves past it keep it done');
  assert.equal(t.deal.who, 'yinyue');
  assert.equal(t.deal.fixed, true);
  assert.equal(t.deal.fallback, true, 'never stuck on a model: 就写字吧');
  assert.equal(t.ledger[0].who, 'sunergou', '孙二狗\'s 恩仇簿 line kept');
  const rounds = roundsOf(DATA.sets.jiaxin, DATA.words);
  assert.deepEqual(rounds.map((r) => r.word.zh), ['盆', '弓', '月亮']);
  const scene = content.chapters['00-waimen'].scenes['wm-jiaxin'];
  const book = scene.exits.find((e) => e.id === 'rest').story.zh;
  for (const r of rounds) assert.ok(book.includes(r.line.zh.replace(/。$/, '')), `「${r.line.zh}」 is the book's`);
  assert.match(scene.story_after.zh, /银月钻了出来，蹲在锅沿上/, 'she is out that night (the 火锅)');
  assert.deepEqual([3, 2, 0].map((n) => letterGrade(n, 3)), ['all', 'some', 'none']);
  for (const g of ['all', 'some', 'none', 'written']) assert.ok(Object.hasOwn(t.marks, g), g);
  assert.equal(t.ranks, undefined, 'no rank: a won board pays its play pay (2026-12-09)');
  // The 游戏厅 keeps the old 写信 board; the story's row is drawguess at wm-jiaxin.
  assert.ok(!reg.games.some((g) => g.id === 'letter'), 'the old 写信 board deleted 2026-10-19 (「没用在游戏中的, 都删了吧」)');
  assert.ok(reg.games.some((g) => g.id === 'drawguess' && g.task === 'jiaxin-letter' && g.mechanic === '你画我猜'));
  assert.deepEqual([storyCellOf(content, 'jiaxin-letter')?.game, storyCellOf(content, 'jiaxin-letter')?.story.scene], ['drawguess', 'wm-jiaxin'], 'its cell places it');
});

test('the scratch seam: a stub that misses once, then names the word — no model, no call', () => {
  const pen = DATA.words.find((w) => w.zh === '盆');
  assert.match(stubReply(pen, 1), /猜：石头/);
  assert.match(stubReply(pen, 2), /猜：盆/);
  assert.equal(matches('石头', pen), false);
  const src = fs.readFileSync(new URL('../scripts/games/drawguess.js', import.meta.url), 'utf8');
  assert.match(src, /data\.seam === 'stub'/);
  const page = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  // A 测试存档 asks the real her (its chat is bound to that save); the stub is opt-in, and `&chat=off` asks no one.
  assert.match(page, /if \(HER_SEAM === 'stub' \|\| CHATLESS\) deal\.seam = HER_SEAM === 'stub' \? 'stub' : 'off';/);
});

test('creature descriptions travel to the card, never to a guess turn', () => {
  const beasts = content.creatures.creatures;
  const beast = beasts.find(c => c.id === 'gui');
  const original = { zh: beast.name.zh, en: beast.name.en, creature: beast.id };
  const word = describeWord(original, beasts);
  assert.deepEqual(wordCard(word, 'zh'), { name: '蛫', reading: 'guǐ', hint: beast.look.zh });
  assert.deepEqual(wordCard(word, 'en'), { name: 'Gui', reading: '蛫 · guǐ', hint: beast.look.en });
  const plain = DATA.words.find(w => w.zh === '盆');
  assert.deepEqual(describeWord(plain, beasts), plain);
  assert.deepEqual(wordCard(plain, 'zh'), { name: '盆', reading: '', hint: '' });
  const deal = describeDeal({ words: [original], rounds: [{ word: original }], sets: { s: { words: [original] } } }, beasts);
  assert.equal(deal.words[0].hint.en, beast.look.en);
  assert.equal(deal.rounds[0].word.pinyin, 'guǐ');
  assert.equal(deal.sets.s.words[0].hint.zh, beast.look.zh);
  for (const lang of ['zh', 'en']) {
    const turn = lookTurn({ sid: 's', agent: 'yinyue', png: 'picture', text: askGuess('yinyue', 1, null, lang) });
    assert.ok(!JSON.stringify(turn).includes(beast.look.zh));
    assert.ok(!JSON.stringify(turn).includes(beast.look.en));
  }
});

/* ── a save past the 秘境 story (古六's door) ── */
const PLAYED = (() => {
  const start = new Date('2026-10-15T09:00:00+08:00');
  const out = playTo(content, newState(content, 'zh', start), 'wm-qianye', { now: start });
  return { state: out.state, now: out.now };
})();
const past = () => awake(structuredClone(PLAYED.state));
const night = () => { const d = new Date(PLAYED.now); d.setDate(d.getDate() + 1); d.setHours(22, 0, 0, 0); return d; };
const ok = (out) => { assert.equal(out.result.ok, true, JSON.stringify(out.result)); return out.state ?? null; };

test('her presence at the 家信: asleep in the 木牌 through the 观, out that one night (wm-laoyin `final` wakes, wm-jiaxin `rest` sleeps)', () => {
  const start = new Date('2026-10-15T09:00:00+08:00');
  const at = (target) => playTo(content, newState(content, 'zh', start), target, { now: start }).state;
  assert.equal(at('wm-laoyin').companion.asleep, true, 'asleep before the final');
  const night = at('wm-jiaxin');
  assert.ok(night.companion.joined && !night.companion.asleep, 'out for the 火锅 and the letter');
  assert.equal(at('wm-baishi').companion.asleep, true, 'back in the 木牌 after');
});
