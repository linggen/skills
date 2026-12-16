// 通关 (rules/tongguan.mjs; Hanli, 2026-12-08: 「可否在灵镜未来1的剧情走完后加一个, 恭喜通关的动画, 放烟花庆祝, 感谢玩家.
// 然后给个重新玩一遍的按钮? 或者把游戏厅直接给玩家?」 — both): after 未 · 序's last page, the 「卷一 · 通关」 card — ink
// fireworks, the author's thanks signed 小满, the run from the save — then the 游戏厅 opened to him and 重玩一遍, which
// keeps the finished game as a named save before anything begins again, and keeps the 游戏厅 his.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, resolve } from '../scripts/rules.mjs';
import { carryCleared, clearedOf } from '../scripts/rules/tongguan.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const content = loadContent();
const NOW = new Date('2026-09-28T12:00:00');
const ctx = (now = NOW) => ({ now, quests: [] });
const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8')).state;
const step = (s, exit) => { const r = resolve(s, content, ctx(), { exit }); assert.equal(r.result.ok, true, `${s.scene} · ${exit}`); return r.state; };
/* 古九's last scene, then 未 · 序 walked to its end: 卷一 cleared. */
const cleared = (lang = 'zh', extra = {}) => {
  const f = fixture('ji-end');
  return ['rest', 'morning', 'night', 'close'].reduce(step, { ...f, lang, tasks: { ...f.tasks, 'end-sangzi': { status: 'done' }, 'end-liuwan': { status: 'done' } }, ...extra });
};

test('absent until the last page: a fresh save, 古九\'s end, 未 · 序\'s middle — no card, no 游戏厅', () => {
  for (const s of [newState(content, 'zh', NOW), step({ ...fixture('ji-end'), tasks: { 'end-sangzi': { status: 'done' }, 'end-liuwan': { status: 'done' } } }, 'rest')]) {
    const l = look(s, content, ctx());
    assert.equal(l.tongguan, undefined);
    assert.equal(l.arcade, undefined);
  }
});

test('卷一 cleared: the card\'s words, the thanks signed 小满, the run from the save alone, the 游戏厅 his — in both languages', () => {
  const s = cleared('zh', { created: '2026-09-01T08:00:00.000Z', beasts: { paoxiao: { met: 3, won: 2 }, zheng: { met: 1, won: 1 } } });
  const l = look(s, content, ctx());
  assert.equal(l.arcade, true);
  const g = l.tongguan;
  assert.equal(g.title, '卷一 · 通关');
  assert.equal(g.close, 'w01', 'drawn as one with 未 · 序\'s 「完」');
  assert.equal(l.chapter.close.id, g.close);
  assert.equal(g.sign, '小满');
  assert.ok(g.thanks.length >= 2 && g.thanks.every(t => t.length <= 40), 'a short note');
  assert.ok(!JSON.stringify(g).includes('Hanli') && !JSON.stringify(g).includes('Liang'), 'never the builder\'s name');
  const run = Object.fromEntries(g.run.map(r => [r.id, r.value]));
  assert.equal(run.days, '28 天', '9-01 to 9-28, both counted');
  assert.equal(run.won, '胜 3 场');
  assert.equal(run.beasts, '见过 2 种');
  assert.ok(run.realm);
  assert.equal(g.keep, '卷一 · 通关 · 清玄');
  const en = look(cleared('en'), content, ctx()).tongguan;
  assert.equal(en.title, 'Volume One · Cleared');
  assert.equal(en.sign, 'Xiaoman');
  assert.ok(en.run.find(r => r.id === 'realm'));
  // An old save with none of the run's fields: no row reads 0, the realm and days still stand.
  const bare = look(cleared('zh', { created: undefined, beasts: undefined, cards: [] }), content, ctx()).tongguan;
  assert.deepEqual(bare.run.map(r => r.id), ['realm']);
});

test('the card: ink fireworks, the thanks, the run, the wait, both rewards; 重玩 asks once on the card first', async () => {
  const { WORDS, cardHtml, againWayHtml } = await import('../scripts/cards.js');
  const l = look(cleared('zh'), content, ctx());
  const c = { look: l, lang: 'zh', words: WORDS.zh, content };
  const html = cardHtml({ card: 'closed' }, c);
  const asked0 = () => cardHtml({ card: 'closed' }, { ...c, againAsk: true });
  assert.match(html, /class="card closecard juanend tongguan"/);
  assert.equal((html.match(/class="tgburst"/g) ?? []).length, 5);
  // One headline, the 卷's 「完」 a small line over it (no second big title).
  assert.match(html, /<div class="tgsub">卷一 · 沉鼎 · 完<\/div><div class="tgtitle">卷一 · 通关<\/div>/);
  assert.doesNotMatch(html, /closejuan/);
  assert.match(html, /—— 小满/);
  assert.match(html, /卷二 · 即将开放/);
  // The two gifts are the card's main actions, equal; 合上 is quiet, a row under them.
  assert.match(html, /<div class="acts tgacts"><button class="act tggift" data-arcade-open>图谱<\/button><button class="act tggift" data-again>重玩一遍<\/button><\/div><div class="acts tgshut"><button class="act quiet closeshut tgclose" data-close-chapter="w01">/);
  assert.doesNotMatch(asked0(), /tgclose/, 'while the ask stands, 算了 is the way back');
  assert.doesNotMatch(html, /tupu\.html/, 'the one door stays dev-arcade.js');
  const asked = asked0();
  assert.match(asked, /先把这一局存成「卷一 · 通关 · 清玄」，再从头开始？/);
  assert.match(asked, /data-again-go>存档并重玩</);
  assert.match(asked, /data-again-no>算了</);
  assert.doesNotMatch(asked, /data-again>/);
  // Put away: the rewards stand on the wait (下一步).
  assert.match(cardHtml({ card: 'next' }, c), /class="tgway"[\s\S]*data-again>/);
  // Before the end, nothing of it.
  const mid = look(step({ ...fixture('ji-end'), tasks: { 'end-sangzi': { status: 'done' }, 'end-liuwan': { status: 'done' } } }, 'rest'), content, ctx());
  assert.equal(againWayHtml({ ...c, look: mid }), '');
  assert.doesNotMatch(cardHtml({ card: 'closed' }, { ...c, look: mid }), /tongguan/);
});

test('the page keeps the finished game before it begins again, and only once it is kept', () => {
  const src = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  const body = src.match(/async function playAgain\(\) \{[\s\S]*?\n\}/)?.[0] ?? '';
  assert.ok(body.indexOf("write('save', { title })") > 0 && body.indexOf("write('save', { title })") < body.indexOf("write('init')"), 'save, then init');
  assert.match(body, /if \(!kept\.ok\) \{ show\([^\n]*\); return; \}/, 'a save not kept begins nothing');
  assert.match(src, /\['\[data-again\]', \(el\) => \{ const onCard = Boolean\(el\.closest\('\.closecard'\)\); show\(\{ againAsk: true \}\); if \(onCard\) requestAnimationFrame\(/, 'the first tap only asks (and brings the ask into sight)');
});

test('重玩一遍 by the rules\' own door: the finished game is a named save, the new one starts fresh, the 游戏厅 stays his, Undo brings it back', () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingjing-tongguan-'));
  try {
    const file = path.join(data, 'state.json');
    fs.writeFileSync(file, JSON.stringify(cleared('zh')));
    const cli = (...args) => JSON.parse(spawnSync(process.execPath, ['scripts/rules.mjs', ...args], {
      cwd: ROOT, encoding: 'utf8',
      env: { ...process.env, LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'none'), LINGJING_NOW: NOW.toISOString() },
    }).stdout.trim().split('\n').pop());
    const before = cli('look');
    const title = `卷一 · 通关 · ${before.name}`;
    assert.equal(before.tongguan.keep, title);
    const kept = cli('save', `--title=${before.tongguan.keep}`);
    assert.equal(kept.ok, true);
    const fresh = cli('init');
    assert.equal(fresh.ok, true);
    assert.equal(fresh.restarted, true);
    assert.equal(fresh.tongguan, undefined, 'a new run: no card');
    assert.equal(fresh.arcade, true, 'the 游戏厅 stays his');
    const now = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual(now.cleared, ['juan1']);
    assert.deepEqual(now.ended, []);
    const list = cli('saves').saves;
    const keep = list.find(x => x.title === title);
    assert.ok(keep, 'the finished game, kept by name');
    assert.equal(keep.kind, 'named');
    // Undo takes the Restart back: the finished game is in play again.
    cli('undo');
    assert.ok(JSON.parse(fs.readFileSync(file, 'utf8')).ended.includes('01-wei'));
  } finally {
    fs.rmSync(data, { recursive: true, force: true });
  }
});

test('carried only within its world, and never invented: a fresh save of another world, or one with nothing cleared, carries nothing', () => {
  const done = cleared('zh');
  assert.deepEqual(clearedOf(content, done), ['juan1']);
  const fresh = newState(content, 'zh', NOW);
  assert.deepEqual(carryCleared(content, done, fresh).cleared, ['juan1']);
  assert.equal(carryCleared(content, { ...done, world: 'other' }, fresh).cleared, undefined);
  assert.equal(carryCleared(content, newState(content, 'zh', NOW), fresh).cleared, undefined);
  assert.equal(carryCleared(content, null, fresh), fresh);
});

test('the 图谱 door opens one tab, never also this page (Hanli 2026-12-16: 「当前页变成图谱, 还会多打开一个新图谱tab页」)', () => {
  const src = fs.readFileSync(new URL('../scripts/dev-arcade.js', import.meta.url), 'utf8').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(src, /window\.open\([^)]*noopener/, 'noopener makes window.open return null even when it opened');
  assert.match(src, /const tab = window\.open\(url, '_blank'\);\s*if \(tab\) \{ tab\.opener = null; return; \}\s*location\.href = url;/);
});
