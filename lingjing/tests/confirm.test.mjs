// One AskUser before what lets the journey go (rules/confirm.mjs). A live test
// (2026-09-25) had Ling Look and Restart{} straight after — nothing asked, a
// save wiped; the law was in the prompt only. Now the rules hold it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { thenFor } from '../scripts/rules/ask.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const T0 = new Date('2026-09-11T12:00:00');
const at = (min) => new Date(T0.getTime() + min * 60_000).toISOString();

function game() {
  const lang = { tag: 'zh-Hans' }; // Linggen's language, the game's (rules/language.mjs)
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingjing-confirm-'));
  const cli = (min, ...args) => {
    const env = { ...process.env, LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'none'), LINGJING_NOW: at(min), LINGGEN_SESSION_ID: 's1', LINGGEN_LANGUAGE: lang.tag };
    const out = spawnSync(process.execPath, ['scripts/rules.mjs', ...args], { cwd: ROOT, env, encoding: 'utf8' });
    return JSON.parse(out.stdout);
  };
  const state = () => JSON.parse(fs.readFileSync(path.join(data, 'state.json'), 'utf8'));
  const write = (s) => fs.writeFileSync(path.join(data, 'state.json'), JSON.stringify(s));
  cli(0, 'init');
  return { data, cli, state, write, lang };
}
// A game some way in: a story kept, so a restart has something to lose
// (the name was the marker before the hero was fixed, 2026-09-30).
const played = (g) => g.write({ ...g.state(), story: '已走一程' });

test('Restart with nothing asked asks first and changes nothing; the yes lets it run', () => {
  // Yinyue's way (she has no Look and no AskUser): her first call raises the
  // question, she says it in a line, and her call on their yes runs it.
  const g = game(); played(g);
  const r = g.cli(1, 'init', '--for=ling');
  assert.equal(r.refused, 'not-confirmed');
  assert.equal(r.ask.question, '从头再来？此番修行尽数散去。');
  assert.deepEqual(r.ask.options.map(o => o.label), ['从头再来', '再想想']);
  assert.match(r.then, /AskUser exactly `ask`/);
  assert.match(r.then, /with no AskUser, its question in one line/);
  assert.match(r.then, /Restart only if "从头再来"/);
  assert.equal(g.state().story, '已走一程', 'nothing let go by asking');
  assert.equal(g.state().confirm.what, 'restart');
  const ran = g.cli(2, 'init', '--for=ling');
  assert.equal(ran.restarted, true);
  assert.notEqual(g.state().story, '已走一程');
  assert.equal(g.state().confirm, undefined, 'used up');
  // The next one asks again.
  assert.ok(g.cli(3, 'init', '--for=ling').ask, 'once only');
});

test("the page's own Restart is never asked: a person's tap is not a model's call", () => {
  const g = game(); played(g);
  assert.notEqual(g.cli(1, 'init').refused, 'not-confirmed');
  assert.notEqual(g.state().story, '已走一程');
});

test('重来 → Look asks, over the scene\'s own question; 从头再来 → Restart', () => {
  const g = game(); played(g);
  const plain = g.cli(1, 'look', '--for=ling');
  assert.equal(plain.ask, null, 'a picture-book scene asks nothing in the chat: its choices stand under its panel');
  const asked = g.cli(1, 'look', '--said=我想重来', '--for=ling');
  assert.equal(asked.ask.question, '从头再来？此番修行尽数散去。');
  assert.deepEqual(asked.ask.options.map(o => o.label), ['从头再来', '再想想']);
  assert.equal(asked.ask.options[0].restart, true);
  assert.equal(asked.ask.header, plain.scene.place);
  assert.match(asked.then, /AskUser exactly `ask`/);
  assert.match(asked.then, /Restart only if "从头再来"/);
  assert.equal(g.state().confirm.what, 'restart');
  // The tapped answer arrives as words: Look names Restart, and Restart runs
  // at once — Ling's path asks once, never twice.
  assert.match(g.cli(2, 'look', '--said=从头再来', '--for=ling').then, /call Restart now/);
  const r = g.cli(2, 'init', '--for=ling');
  assert.equal(r.restarted, true);
  assert.ok(!r.ask, "it asks nothing again");
  assert.notEqual(g.state().story, '已走一程');
  assert.equal(g.state().confirm, undefined, 'used up');
  assert.equal(g.cli(3, 'init', '--for=ling').refused, 'not-confirmed', 'once only');
  // Undo brings the game back, and never the asking with it.
  assert.equal(g.cli(3, 'undo').undid, 'init');
  assert.equal(g.state().story, '已走一程');
  assert.equal(g.state().confirm, undefined);
});

test('再想想 lets it be; the asking expires after ten minutes', () => {
  const g = game(); played(g);
  g.cli(1, 'look', '--said=重新开始吧', '--for=ling');
  g.cli(2, 'look', '--said=再想想', '--for=ling');
  assert.equal(g.state().confirm, undefined);
  assert.equal(g.cli(2, 'init', '--for=ling').refused, 'not-confirmed');
  g.cli(3, 'look', '--said=从头来过吧', '--for=ling');
  assert.equal(g.cli(14, 'init', '--for=ling').refused, 'not-confirmed', 'expired');
  assert.equal(g.state().story, '已走一程');
});

test('悔棋 asks before Undo, and Undo unasked is refused', () => {
  const g = game();
  // 接雨 first (2026-10-14): the board the way on waits for, won and handed in as the page does.
  g.cli(1, 'win', '--id=rain-basins', '--grade=dry');
  g.cli(1, 'task', '--action=done', '--id=rain-basins');
  g.cli(1, 'resolve', '--exit=begin');
  assert.equal(g.cli(2, 'undo', '--for=ling').refused, 'not-confirmed');
  const asked = g.cli(2, 'look', '--said=悔棋', '--for=ling');
  assert.equal(asked.ask.question, '悔棋：收回上一步？');
  assert.equal(asked.ask.options[0].undo, true);
  assert.match(g.cli(2, 'look', '--said=收回', '--for=ling').then, /call Undo now/);
  assert.equal(g.cli(3, 'undo', '--for=ling').undid, 'resolve');
  assert.equal(g.state().confirm, undefined);
});

test('Load and Forget ask on their first call, and go on the second', () => {
  const g = game(); played(g);
  const named = g.cli(1, 'save', '--title=初入邺城').saved;
  const first = g.cli(2, 'load', `--id=${named.id}`, '--for=ling');
  assert.equal(first.refused, 'not-confirmed');
  assert.equal(first.ask.question, '回到初入邺城？');
  assert.deepEqual(first.ask.options.map(o => o.label), ['回到初入邺城', '再想想']);
  assert.match(g.cli(2, 'look', '--said=回到初入邺城', '--for=ling').then, new RegExp(`call Load \\{id: ${named.id}\\} now`));
  assert.equal(g.cli(3, 'load', `--id=${named.id}`, '--for=ling').loaded.id, named.id);
  assert.equal(g.state().confirm, undefined);
  // A confirmation for one save is not one for another, nor for Forget.
  assert.equal(g.cli(4, 'forget', `--id=${named.id}`, '--for=ling').ask.question, '忘掉「初入邺城」？此存档就此散去。');
  assert.equal(g.cli(4, 'forget', `--id=${named.id}`, '--for=ling').forgot, named.id);
  assert.equal(g.state().confirm, undefined);
  // An unknown save is the verb's own refusal, not a question.
  assert.equal(g.cli(5, 'load', '--id=nope', '--for=ling').refused, 'unknown-save');
});

test('Go asks on its first call, 去 then goes; the asking is used up', () => {
  const g = game(); played(g);
  const first = g.cli(1, 'go', '--scene=01-altar', '--for=ling');
  assert.equal(first.refused, 'not-confirmed');
  assert.equal(first.ask.question, '直接去河伯祠？路上的事就此略过。');
  assert.deepEqual(first.ask.options.map(o => o.label), ['去', '再想想']);
  assert.equal(first.ask.options[0].go, '01-altar');
  assert.match(first.then, /Call Go only if "去"/);
  assert.equal(g.state().confirm.id, '01-altar');
  assert.notEqual(g.state().scene, '01-altar');
  assert.match(g.cli(2, 'look', '--said=去', '--for=ling').then, /call Go \{scene: 01-altar\} now/);
  // A confirmation for one scene is not one for another.
  assert.equal(g.cli(2, 'go', '--scene=01-deep', '--for=ling').refused, 'not-confirmed');
  assert.equal(g.cli(3, 'go', '--scene=01-deep', '--for=ling').scene.id, '01-deep');
  assert.equal(g.state().scene, '01-deep');
  assert.equal(g.state().confirm, undefined);
  assert.equal(g.cli(4, 'go', '--scene=01-altar', '--for=ling').refused, 'not-confirmed', 'once only');
  // An unknown scene is the verb's own refusal, not a question.
  assert.equal(g.cli(5, 'go', '--scene=nope', '--for=ling').refused, 'unknown-scene');
});

test('Go: 再想想 lets it be; the asking expires after ten minutes; English asks too', () => {
  const g = game(); played(g);
  g.cli(1, 'go', '--scene=01-altar', '--for=ling');
  g.cli(2, 'look', '--said=再想想', '--for=ling');
  assert.equal(g.state().confirm, undefined);
  assert.equal(g.cli(3, 'go', '--scene=01-altar', '--for=ling').refused, 'not-confirmed');
  assert.equal(g.cli(14, 'go', '--scene=01-altar', '--for=ling').refused, 'not-confirmed', 'expired');
  assert.notEqual(g.state().scene, '01-altar');
  g.lang.tag = 'en';
  const en = g.cli(15, 'go', '--scene=01-deep', '--for=ling');
  assert.equal(en.ask.question, 'Go straight to The Zhang deeps? What lies on the road is passed by.');
  assert.deepEqual(en.ask.options.map(o => o.label), ['Go', 'Not yet']);
});

test('Go never steps past the 卷 wall: a chapter still being written (兖, 卷二) is refused not-open, asked or not (2026-10-08)', () => {
  const g = game(); played(g);
  const asked = g.cli(1, 'go', '--scene=02-arrive', '--for=ling');
  assert.equal(asked.refused, 'not-open');
  assert.equal(asked.chapter, '02-yan');
  assert.match(asked.coming, /即将开放|coming soon/);
  assert.equal(g.state().confirm, undefined, 'nothing to ask about');
  assert.equal(g.cli(2, 'go', '--scene=03-arrive').refused, 'not-open', 'the page too, and every 卷 behind it');
  assert.notEqual(g.state().scene, '02-arrive');
  assert.ok(!g.cli(3, 'go', '--scene=nope').scenes.includes('02-arrive'), 'the scenes there are: 卷一 only');
});

test('the page\'s own calls (no reader) are never gated', () => {
  const g = game(); played(g);
  assert.equal(g.cli(1, 'init').restarted, true);
  assert.equal(g.cli(1, 'undo').undid, 'init');
  const named = g.cli(2, 'save', '--title=x').saved;
  assert.equal(g.cli(2, 'load', `--id=${named.id}`).loaded.id, named.id);
  assert.equal(g.cli(2, 'forget', `--id=${named.id}`).forgot, named.id);
  assert.equal(g.cli(3, 'go', '--scene=01-altar').scene.id, '01-altar');
});

test('a first game begins without asking: there is nothing to lose', () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingjing-confirm-'));
  const env = { ...process.env, LINGJING_DATA: data, LINGJING_QUESTS: path.join(data, 'none'), LINGJING_NOW: at(0) };
  const r = JSON.parse(spawnSync(process.execPath, ['scripts/rules.mjs', 'init', '--for=ling'], { cwd: ROOT, env, encoding: 'utf8' }).stdout);
  assert.equal(r.restarted, false);
});

test('a scene entered: the scene first — show, setup, lines — then the question', () => {
  const scene = { id: 'x', setup: 's', lines: [], show: [] };
  const into = thenFor({ ok: true, scene, summarize: true }, { options: [] });
  assert.match(into, /narrate `scene.setup` in one to three sentences/);
  assert.match(into, /then AskUser exactly `ask` — never the options in your own words/);
  const plain = thenFor({ ok: true, scene, summarize: false }, { options: [] });
  assert.match(plain, /^Now AskUser exactly `ask`/);
  assert.doesNotMatch(plain, /scene.setup/);
  // A win that walks into a scene: told in the world, then the scene.
  const both = thenFor({ ok: true, scene, summarize: true, paid: { progress: 10 } }, { options: [] });
  assert.match(both, /Something was won[\s\S]*narrate `scene.setup`/);
  assert.equal(thenFor({ ok: true, scene, summarize: true }, null).includes('scene.setup'), false, 'no question: quiet');
  // A scene of the book: the stage tells it (2026-10-14: told three times) — she never narrates it.
  const book = thenFor({ ok: true, scene: { ...scene, stage_tells: true }, summarize: true }, { options: [] });
  assert.match(book, /never narrate `scene.setup`/);
  assert.doesNotMatch(book, /narrate `scene.setup` in one/);
  assert.match(book, /then AskUser exactly `ask`/);
});
