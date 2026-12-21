// 开篇 — the ink title a new save opens on, once (rules/kaipian.mjs; kaipian.js; design.md § 开篇). Locked here:
//   - the rules: a new save owes it, Look carries it to the page alone, the page's verb takes it off for good (never
//     logged — Undo cannot bring it back), an old save, a fixture and a played save never show it; the words are the
//     book's, one language at a time;
//   - the page: it goes up only on Look's word, in the draw, as a moment (everything else waits), marked seen as it goes
//     up; a tap or a key ends it, its own clock ends it, reduced motion stands still for 1.5 s;
//   - the bots tap it away first.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, VERBS } from '../scripts/rules.mjs';
import { kaipian, kaipianDue, kaipianLook } from '../scripts/rules/kaipian.mjs';
import { ASIDE_ALWAYS } from '../scripts/rules/aside.mjs';
import { KAIPIAN_MS, KAIPIAN_WORDS, kaipianHtml, playKaipian, titleOf } from '../scripts/kaipian.js';

const content = loadContent();
const NOW = new Date('2026-12-21T10:00:00Z');
const ctx = { now: NOW, quests: [] };
const HERE = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(HERE, p), 'utf8');
const CJK = /[\u3400-\u9fff《》]/u;

test('rules: a new save owes it; Look carries the book\'s title, the first 卷 and the painting, in one language', () => {
  const s = newState(content, 'zh', NOW);
  assert.equal(s.kaipian, true, 'born owing it');
  const zh = look(s, content, ctx).kaipian;
  assert.deepEqual(zh, { title: '九鼎录', volume: '卷一 · 沉鼎', art: 'art/places/mengshan.webp' });
  const en = look({ ...s, lang: 'en' }, content, ctx).kaipian;
  assert.deepEqual(en, { title: 'The Nine Cauldrons', volume: 'Volume One · The Sunken Cauldron', art: 'art/places/mengshan.webp' });
  for (const v of [en.title, en.volume]) assert.doesNotMatch(v, CJK, `no Chinese in the English opening: ${v}`);
  // the painting is one the phone ships (a `places` painting, tool/lingjing_assets.sh) and the core pack holds
  assert.match(zh.art, /^art\/places\/[\w-]+\.webp$/);
  assert.ok(fs.existsSync(path.join(HERE, 'worlds/jiuding', zh.art)));
  const places = JSON.parse(read('worlds/jiuding/backdrops.json')).places;
  assert.ok(Object.values(places).some((p) => p.day === zh.art || p.night === zh.art), 'a backdrops.json `places` painting');
});

test('rules: the page\'s Look alone — Ling and 银月 never see it', () => {
  const s = newState(content, 'zh', NOW);
  for (const reader of ['ling', 'yinyue']) assert.equal(look(s, content, { ...ctx, reader }).kaipian, undefined, reader);
  assert.ok(look(s, content, ctx).kaipian);
});

test('rules: once per save — the verb takes it off, a second call changes nothing', () => {
  const s = newState(content, 'zh', NOW);
  const out = VERBS.kaipian(s, content, ctx, {});
  assert.equal(out.result.ok, true);
  assert.equal('kaipian' in out.state, false, 'the stamp is gone');
  assert.equal(look(out.state, content, ctx).kaipian, undefined, 'never again on this save');
  const again = VERBS.kaipian(out.state, content, ctx, {});
  assert.equal(again.result.ok, true);
  assert.equal(again.state, null, 'nothing to write the second time (the other device marked it first)');
  assert.ok(ASIDE_ALWAYS.has('kaipian'), 'a page mark: allowed while the book is set aside');
});

test('rules: a save from before it, a fixture, and a played save never show it', () => {
  const s = newState(content, 'zh', NOW);
  const { kaipian: _, ...old } = s;
  assert.equal(look(old, content, ctx).kaipian, undefined, 'no stamp: an old save never plays it');
  for (const f of fs.readdirSync(path.join(HERE, 'tests/fixtures/saves'))) {
    const doc = JSON.parse(read(`tests/fixtures/saves/${f}`));
    const st = doc.state ?? doc;
    assert.equal(kaipianDue(content, st), false, f);
  }
  const baseline = JSON.parse(read('tools/playbot/fixtures/baseline-save.json'));
  assert.equal(kaipianDue(content, baseline.state ?? baseline), false, 'the play bot\'s baseline save');
  // Stamped, but moved on by other means (seed --at, Ling in the chat): not due.
  const moved = playTo(content, newState(content, 'zh', NOW), '古二', { now: NOW }).state;
  assert.equal(moved.kaipian, true, 'the stamp rides the save…');
  assert.equal(kaipianDue(content, moved), false, '…but a played save never shows it');
  assert.equal(kaipianLook(content, moved, 'zh'), null);
  assert.equal(kaipianDue(content, { ...s, done_scenes: ['x'] }), false);
  assert.equal(kaipianDue(content, { ...s, ended: ['00-prologue'] }), false);
  assert.equal(kaipianDue(content, { ...s, scene: 'elsewhere' }), false);
});

test('rules: a world that declares none never stamps it (a made world)', () => {
  const made = { ...content, world: { ...content.world, made: true } };
  assert.equal('kaipian' in newState(made, 'zh', NOW), false);
  const bare = { ...content, world: { ...content.world, kaipian: undefined } };
  assert.equal('kaipian' in newState(bare, 'zh', NOW), false);
  assert.equal(kaipian({ lang: 'zh' }).state, null);
});

test('rules, through the door: the mark is written, never logged — Undo takes back the move, not the title', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lj-kaipian-'));
  const rules = path.join(HERE, 'scripts/rules.mjs');
  const run = (...args) => JSON.parse(spawnSync(process.execPath, [rules, ...args], {
    env: { ...process.env, LINGJING_DATA: dir, LINGJING_NOW: NOW.toISOString(), LINGGEN_LANGUAGE: 'zh-Hans', LINGGEN_PORT: '1' }, encoding: 'utf8',
  }).stdout.trim().split('\n').pop());
  const logged = () => { try { return fs.readFileSync(path.join(dir, 'log.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).verb); } catch { return []; } };
  try {
    assert.ok(run('look').kaipian, 'a fresh save\'s first Look asks for it');
    assert.equal(run('look', '--for=ling').kaipian, undefined, 'never on Ling\'s');
    assert.equal(run('init', '--for=ling').kaipian, undefined, 'nor on the Look her own Restart answers with');
    assert.ok(run('look').kaipian, '…and the new save owes its own');
    assert.equal(run('kaipian').ok, true);
    assert.equal(run('look').kaipian, undefined, 'seen: never again');
    assert.equal(logged().includes('kaipian'), false, 'never logged');
    assert.equal(run('undo').kaipian, undefined, 'an Undo right after it does not bring it back');
    assert.equal(run('look').kaipian, undefined);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/* ── The page ── */

test('page: the overlay — the title as the book writes it, the 卷, the art, the skip line; one language', () => {
  const zh = kaipianHtml({ title: '九鼎录', volume: '卷一 · 沉鼎' }, { lang: 'zh', src: '../worlds/jiuding/art/places/mengshan.webp' });
  assert.match(zh, /data-kaipian/);
  assert.match(zh, /《九鼎录》/);
  assert.match(zh, /卷一 · 沉鼎/);
  assert.match(zh, /mengshan\.webp/);
  assert.match(zh, /轻触跳过/);
  const en = kaipianHtml({ title: 'The Nine Cauldrons', volume: 'Volume One · The Sunken Cauldron' }, { lang: 'en' });
  assert.doesNotMatch(en.replace(/·/g, ''), /[\u3400-\u9fff《》]/u, 'no Chinese on the English opening');
  assert.match(en, /Tap to skip/);
  assert.doesNotMatch(en, /kpart/, 'no art: paper alone');
  assert.equal(titleOf('《九鼎录》', 'zh'), '《九鼎录》', 'never wrapped twice');
  assert.match(kaipianHtml({ title: '<x>' }, {}), /&lt;x&gt;/, 'every word esc()\'d');
  assert.match(kaipianHtml({ title: 'a' }, { still: true }), /class="kaipian still/);
  assert.deepEqual(Object.keys(KAIPIAN_WORDS).sort(), ['en', 'zh']);
  assert.ok(KAIPIAN_MS.full >= 4500 && KAIPIAN_MS.full <= 6000, 'about five seconds');
  assert.equal(KAIPIAN_MS.still, 1500);
});

/* A stand-in document: enough of the DOM for playKaipian, and a clock the test turns. */
function fakeDoc() {
  const listeners = { win: [] };
  const el = { removed: false, classes: new Set(), on: {}, addEventListener(t, f) { this.on[t] = f; }, remove() { this.removed = true; }, classList: { add(c) { el.classes.add(c); } } };
  const doc = {
    body: { appended: [], appendChild(e) { this.appended.push(e); } },
    createElement: () => ({ set innerHTML(h) { this.html = h; }, get firstElementChild() { return el; } }),
    defaultView: { addEventListener: (t, f, c) => listeners.win.push({ t, f, c }), removeEventListener: (t, f) => { listeners.win = listeners.win.filter((l) => l.f !== f); } },
  };
  const clock = { t: 0, q: [], setTimeout(f, ms) { this.q.push({ f, at: this.t + ms }); return this.q.length; }, clearTimeout(i) { if (this.q[i - 1]) this.q[i - 1].f = null; },
    run(to) { this.t = to; for (const j of this.q) if (j.f && j.at <= to) { const f = j.f; j.f = null; f(); } } };
  return { doc, el, listeners, clock };
}

test('page: its own clock ends it — the fade, then gone at the end; onEnd once', () => {
  const { doc, el, clock } = fakeDoc();
  let ends = 0;
  playKaipian(doc, { title: '九鼎录' }, { timers: clock, onEnd: () => { ends += 1; } });
  assert.equal(doc.body.appended[0], el, 'up on the body, over everything');
  clock.run(KAIPIAN_MS.fade);
  assert.ok(el.classes.has('going'), 'fading');
  assert.equal(el.removed, false);
  clock.run(KAIPIAN_MS.full);
  assert.equal(el.removed, true);
  assert.equal(ends, 1);
});

test('page: a tap ends it at once and goes no further; a key ends it and the page under it never hears the key', () => {
  {
    const { doc, el, clock } = fakeDoc();
    let ends = 0, stopped = false;
    playKaipian(doc, { title: 'x' }, { timers: clock, onEnd: () => { ends += 1; } });
    el.on.click({ preventDefault() {}, stopPropagation() { stopped = true; } });
    assert.equal(el.removed, true);
    assert.equal(stopped, true, 'the click never reaches 继续 under it');
    clock.run(KAIPIAN_MS.full);
    assert.equal(ends, 1, 'onEnd once, the clock cancelled');
  }
  {
    const { doc, el, listeners, clock } = fakeDoc();
    let ends = 0, stopped = false;
    playKaipian(doc, { title: 'x' }, { timers: clock, onEnd: () => { ends += 1; } });
    const key = listeners.win.find((l) => l.t === 'keydown');
    assert.equal(key.c, true, 'heard first, on the capture');
    key.f({ preventDefault() {}, stopImmediatePropagation() { stopped = true; } });
    assert.equal(el.removed, true);
    assert.equal(stopped, true);
    assert.equal(listeners.win.length, 0, 'its key listener goes with it');
    assert.equal(ends, 1);
  }
});

test('page: reduced motion — the still title for 1.5 s, no fade', () => {
  const { doc, el, clock } = fakeDoc();
  const up = playKaipian(doc, { title: 'x' }, { timers: clock, still: true });
  clock.run(KAIPIAN_MS.still - 1);
  assert.equal(el.removed, false);
  assert.equal(el.classes.has('going'), false);
  clock.run(KAIPIAN_MS.still);
  assert.equal(el.removed, true);
  up.end(); // idempotent
});

const PAGE = read('scripts/lingjing.js');
const fnOf = (name) => PAGE.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`))[0];

test('page wiring: up only on Look\'s word, in the draw, as a moment; marked seen as it goes up; her words wait for it', () => {
  const watch = fnOf('watchKaipian');
  assert.match(watch, /const k = look\?\.kaipian/, 'Look decides');
  assert.match(watch, /if \(!k \|\| kaipianFor === run \|\| ARCADE_GAME\) return;/, 'once per run in this page; never over 试玩');
  assert.match(watch, /write\('kaipian', \{\}\)/, 'the rules mark it seen as it goes up');
  assert.match(watch, /still: stillMotion\(\)/);
  assert.equal(PAGE.match(/playKaipian\(/g).length, 1, 'one place puts it up');
  assert.equal(PAGE.match(/watchKaipian\(\);/g).length, 1, 'one caller…');
  assert.match(fnOf('draw'), /if \(!look \|\| !authored\) return;\n[^\n]*\n  watchKaipian\(\);/, '…first in the draw');
  assert.match(PAGE, /const momentUp = \(\) => Boolean\(pieceOn \|\| kaipianOn \|\|/, 'a moment: the box and its voice, the 签, the 昨夜 card and the moments wait');
  assert.match(PAGE, /const fresh = await mountChat\(\);\n[^\n]*\n  await kaipianOver\(\);/, 'her first words wait for it');
  assert.match(fnOf('kaipianOver'), /setTimeout\(go, KAIPIAN_MS\.full \+ 3000\)/, 'never for ever');
  // the 签 and the 昨夜 card ask momentUp before they pop
  assert.match(PAGE, /const solo = Boolean\(slots\?\.solo\) \|\| momentUp\(\);/);
  assert.match(PAGE, /if \(!solo && !look\.fight\) qianAutoPop\(slots\);/);
  assert.match(fnOf('fieldNightPop'), /momentUp\(\)/);
  assert.match(read('scripts/index.html'), /href="kaipian\.css"/);
});

test('bots: every crawler taps it away first', () => {
  assert.match(read('tools/playbot/playbot.mjs'), /const CLEARERS = \['\[data-kaipian\]'/);
  assert.match(read('tools/page-crawl.mjs'), /for \(const sel of \['\[data-kaipian\]'/);
  assert.match(read('tools/playtest.mjs'), /for \(const key of \['kaipian'/);
});
