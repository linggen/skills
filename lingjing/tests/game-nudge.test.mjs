// 「点 ? 看下一步」 (games/nudge.js; shell.js nudgeOf · setNudge · moved · watchHands · tickNudges; cards.js `nudge`; phone/host.js
// `tools.nudge`): a player stuck on a board must notice that the bar's ? helps. After a quiet stretch with no hand on the board
// the ? pulses and one short line stands near it; a hand (a move, a tap of ?) puts it away and it returns only after another
// whole stretch. Never on a won board, while paused, or on a board with no ?. ONE place decides it for the Mac and the phone.
// Time is handed in (a clock, never 40 real seconds).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WORDS, cardHtml } from '../scripts/cards.js';
import { NUDGE_QUIET_MS, nudgeLineOf } from '../scripts/games/nudge.js';
import { forget, frameHtml, moved, nudgeOf, setNudge, setPaused, shellFor, tickNudges, watchHands, wireShell } from '../scripts/games/shell.js';
import * as huarong from '../scripts/games/huarong.js';
import * as pintu from '../scripts/games/pintu.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const SKILL = new URL('../', import.meta.url);
const T0 = Date.now();
const MS = NUDGE_QUIET_MS;

test('the quiet stretch starts at 40 s, and it is one named constant', () => {
  assert.equal(NUDGE_QUIET_MS, 40_000);
});

test('the wording follows the game\'s declared flag; the default is 「看玩法」', () => {
  const how = { meta: {} }, step = { meta: { askStep: true } };
  assert.equal(nudgeLineOf(how, 'zh'), '点 ? 看玩法');
  assert.equal(nudgeLineOf(step, 'zh'), '点 ? 看下一步');
  assert.equal(nudgeLineOf(how, 'en'), 'Tap ? for how to play');
  assert.equal(nudgeLineOf(step, 'en'), 'Tap ? for the next step');
  assert.equal(nudgeLineOf(undefined, 'zh'), '点 ? 看玩法', 'a board with no module (炼丹\'s herbs) explains');
  // …and the boards whose ask lights a move say so: 华容道 and 拼图 (every board with a `meta.ask` today).
  for (const g of [huarong, pintu]) {
    assert.equal(g.meta.askStep, true);
    assert.equal(typeof g.meta.ask, 'function');
    assert.equal(nudgeLineOf(g, 'zh'), '点 ? 看下一步');
  }
});

test('lock: a game declares askStep only with an ask of its own, and no game with a meta.ask is left unsaid', () => {
  const dir = new URL('../scripts/games/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const src = read(`../scripts/games/${f}`);
    if (/^\s*askStep:/m.test(src)) assert.match(src, /^\s*ask: \(state\)/m, `${f}: askStep needs its own meta.ask`);
    if (/^\s*ask: \(state\)/m.test(src)) assert.match(src, /^\s*askStep:/m, `${f}: its ask gives a step or only explains — say which (askStep: true | false)`);
  }
});

test('on a frame: the slot is there and empty, the line comes after the stretch, goes on a hand, and is back after another stretch', () => {
  forget('n1');
  setNudge('n1', '点 ? 看下一步', T0);
  const html = frameHtml({ id: 'n1', title: 'x', ask: '<button class="gshell-btn gshell-ask">?</button>', nudge: '点 ? 看下一步' });
  assert.match(html, /<span class="gshell-nudge" role="status"><\/span>/, 'the slot is there, empty: nothing to move when it fills');
  assert.doesNotMatch(html, /is-nudged/);
  assert.equal(nudgeOf('n1', T0 + MS - 1), null);
  assert.equal(nudgeOf('n1', T0 + MS), '点 ? 看下一步');
  moved('n1', T0 + MS + 5);
  assert.equal(nudgeOf('n1', T0 + MS + 6), null, 'a hand puts it away at once');
  assert.equal(nudgeOf('n1', T0 + MS + 5 + MS - 1), null, 'and it needs another whole stretch');
  assert.equal(nudgeOf('n1', T0 + MS + 5 + MS), '点 ? 看下一步');
  forget('n1');
  assert.equal(nudgeOf('n1', T0 + 10 * MS), null, 'a board forgotten has none');
});

test('a frame laid again while the nudge shows wears the line and the ring (the story lays the card on every Look)', () => {
  forget('n1b');
  setNudge('n1b', '点 ? 看下一步', Date.now() - MS - 1);
  const html = frameHtml({ id: 'n1b', title: 'x', nudge: '点 ? 看下一步' });
  assert.match(html, /class="gshell is-nudged"/);
  assert.match(html, /<span class="gshell-nudge" role="status">点 \? 看下一步<\/span>/);
  forget('n1b');
});

test('drawn again (the story lays the card on every Look) keeps the quiet clock; a frame with no ? has none', () => {
  forget('n2');
  setNudge('n2', '点 ? 看玩法', T0);
  frameHtml({ id: 'n2', title: 'x', nudge: '点 ? 看玩法' }); // drawn at "now", which is later than T0 by real time only
  assert.equal(nudgeOf('n2', T0 + MS), '点 ? 看玩法', 'the clock is not restarted by a draw');
  const noAsk = frameHtml({ id: 'n2', title: 'x' });
  assert.doesNotMatch(noAsk, /gshell-nudge|is-nudged/, 'no ? on the bar: nothing to point at');
  assert.equal(nudgeOf('n2', T0 + 9 * MS), null);
  forget('n2');
});

test('not while paused or while a lead card stands; the pause is not a quiet stretch', () => {
  forget('n3');
  setNudge('n3', '点 ? 看玩法', T0);
  assert.equal(nudgeOf('n3', T0 + MS), '点 ? 看玩法');
  setPaused('n3', true);
  assert.equal(nudgeOf('n3', T0 + 5 * MS), null, 'paused: none');
  setPaused('n3', false);
  assert.equal(nudgeOf('n3', Date.now() + MS - 1000), null, 'resumed: a stretch starts over from the resume');
  assert.ok(nudgeOf('n3', Date.now() + MS + 1000));
  forget('n3');
  setNudge('n3', '点 ? 看玩法', T0);
  void shellFor('n3').lead('今夜有风。', { count: false }); // a lead card up, waiting for 开始
  assert.equal(nudgeOf('n3', T0 + 5 * MS), null, 'a lead card is up: the board is not in play yet');
  forget('n3');
});

test('the Mac\'s story card: the nudge rides the board\'s own ?, worded by its game, in both languages; none on a won board or a scene\'s own game', () => {
  const task = { id: 'nk', title: '华容道', kind: 'board', game: 'huarong', status: 'offered' };
  const look = { tasks: [task], lang: 'zh' };
  const ctx = (g, lang = 'zh', l = look) => ({ look: l, lang, words: WORDS[lang], qi: { st: 'full' }, boardFor: () => g });
  const step = { mod: { ...huarong, meta: huarong.meta }, state: huarong.newGame('s', 1, {}) };
  forget('nk');
  const a = cardHtml({ card: 'board', id: 'nk' }, ctx(step));
  assert.match(a, /<span class="gshell-nudge" role="status"><\/span>/);
  assert.equal(nudgeOf('nk', T0 + 3600e3), '点 ? 看下一步', '华容道 declares its ask gives a step');
  forget('nk');
  const plain = { mod: { meta: { id: 'x', name: { zh: '某局', en: 'A game' } }, html: () => '<i>b</i>', act: () => ({}), newGame: () => ({}) }, state: {} };
  cardHtml({ card: 'board', id: 'nk' }, ctx(plain, 'en'));
  assert.equal(nudgeOf('nk', Date.now() + MS), 'Tap ? for how to play', 'a game whose ask only explains: how to play');
  forget('nk');
  // won: the board's own ask is gone and no nudge is registered
  cardHtml({ card: 'board', id: 'nk' }, ctx({ ...plain, state: { won: true } }));
  assert.equal(nudgeOf('nk', Date.now() + 9 * MS), null, 'a won board');
  // a scene's own game has no ? in its corner (cards.js `own`), so no nudge
  const scene = { ...look, scene: { show: [{ card: 'board', id: 'nk' }] } };
  forget('nk');
  cardHtml({ card: 'board', id: 'nk' }, ctx(plain, 'zh', scene));
  assert.equal(nudgeOf('nk', Date.now() + 9 * MS), null, 'no ? on a scene\'s own game');
  forget('nk');
});

/** A document with a frame in it, enough for what the shell lays: classList, a nudge slot, listeners by type. */
function fakeDoc(id) {
  const slot = { textContent: '' };
  const classes = new Set();
  const frame = {
    dataset: { shell: id },
    classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
    querySelector: (q) => (q === ':scope > .gshell-bar > .gshell-nudge' ? slot : null),
  };
  const listeners = {};
  const doc = {
    addEventListener: (t, fn) => { (listeners[t] ??= []).push(fn); },
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] ?? []).filter((f) => f !== fn); },
    querySelectorAll: (q) => (q.includes(`data-shell="${id}"`) ? [frame] : []),
    fire: (t, e) => (listeners[t] ?? []).forEach((fn) => fn({ type: t, ...e })),
    listeners,
  };
  return { doc, slot, classes };
}
const handAt = (id, inside = '.gshell-stage') => ({ target: { closest: (q) => (q.includes(inside) ? { closest: () => ({ dataset: { shell: id } }) } : null) } });

test('watchHands: a hand the page names moves that board (all of them when it names none); stopped, it listens no more', () => {
  const quietBoard = () => { forget('h1'); setNudge('h1', '点 ? 看玩法', Date.now() - MS - 1); };
  const { doc } = fakeDoc('h1');
  const stop = watchHands(doc, (e) => e.ids);
  quietBoard();
  doc.fire('pointerdown', { ids: [] });
  assert.ok(nudgeOf('h1', Date.now()), 'a hand on no board moves none');
  doc.fire('pointerdown', { ids: ['h1'] });
  assert.equal(nudgeOf('h1', Date.now() + 1000), null, 'a hand on it: the stretch starts over from now');
  assert.equal(nudgeOf('h1', Date.now() + MS + 1000), '点 ? 看玩法', '…and a whole stretch later it is back');
  quietBoard();
  doc.fire('keydown', { ids: null });
  assert.equal(nudgeOf('h1', Date.now() + 1000), null, 'a game key moves every board');
  quietBoard();
  doc.fire('click', { ids: ['h1'] });
  assert.equal(nudgeOf('h1', Date.now() + 1000), null, 'a click, as a bot\'s move arrives');
  stop();
  assert.equal(['click', 'keydown', 'pointerdown'].flatMap((t) => doc.listeners[t] ?? []).length, 0, 'stopped listening');
  forget('h1');
});

test('wireShell: the frame\'s own hands (stage · ?) and time (its tick) move the nudge; the bar\'s other buttons do not; cleaned up', () => {
  forget('w1');
  const { doc, slot, classes } = fakeDoc('w1');
  let tick = null, stopped = 0;
  const off = wireShell(doc, { every: (fn) => { tick = fn; return () => { stopped += 1; }; } });
  setNudge('w1', '点 ? 看下一步', T0 - MS - 1); // a board that has stood quiet a whole stretch
  tickNudges(doc);
  assert.equal(slot.textContent, '点 ? 看下一步', 'time: the line is laid into the frame');
  assert.equal(classes.has('is-nudged'), true, 'and the ? is ringed');
  tick();
  assert.equal(slot.textContent, '点 ? 看下一步');
  doc.fire('click', { target: { closest: (q) => (q === '[data-shell-mute]' ? { closest: () => ({ dataset: { shell: 'w1' } }) } : null), }, preventDefault() {} });
  assert.equal(slot.textContent, '点 ? 看下一步', 'the bar\'s mute is no hand on the board');
  doc.fire('click', handAt('w1', '.gshell-ask'));
  assert.equal(slot.textContent, '', 'a tap of ?: the line goes at once');
  assert.equal(classes.has('is-nudged'), false);
  off();
  assert.equal(stopped, 1);
  forget('w1');
});

test('one decision: the quiet stretch is written once, and the phone\'s host only carries the shell\'s answer', () => {
  const sources = ['../scripts/games/shell.js', '../scripts/games/phone/host.js', '../scripts/cards.js', '../scripts/lingjing.js'].map((p) => [p, read(p)]);
  for (const [p, src] of sources) assert.doesNotMatch(src, /\b40_?000\b|NUDGE_QUIET_MS =/, `${p}: the stretch is decided in games/nudge.js only`);
  const host = read('../scripts/games/phone/host.js');
  assert.match(host, /on\.nudge = g \? nudgeOf\(ID\) : null/, 'the tools message carries the shell\'s answer');
  assert.match(host, /post\(\{ t: 'tools', \.\.\.on \}\)/);
  assert.match(host, /watchHands\(document, \(\) => \[ID\]\)/, 'the phone\'s hands are the page\'s touches');
  assert.doesNotMatch(host, /setTimeout\([^)]*nudge|setInterval\([^)]*nudge/i, 'no timer of its own for it (the tools read it already runs is the clock)');
  // the shell's frame, the only place a nudge is drawn on the Mac
  assert.match(read('../scripts/cards.js'), /nudge: about && !g\?\.state\?\.won \? nudgeLineOf\(g\?\.mod, ctx\.lang\) : ''/);
});

test('the nudge takes no tap and moves nothing: an overlay, a steady ring under reduced motion', () => {
  const css = read('../scripts/games/shell.css');
  assert.match(css, /\.gshell-nudge \{[^}]*position: absolute;[^}]*pointer-events: none;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.gshell\.is-nudged \.gshell-ask \{ animation: none; box-shadow: 0 0 0 2px var\(--seal\); \} \}/);
  assert.match(css, /\.gshell\.is-nudged \.gshell-ask \{[^}]*animation: gshell-nudge/);
});

test('the phone\'s board packs carry the new module: host.js and shell.js import it', async () => {
  const { boardFiles } = await import('../tools/phone-board.mjs');
  assert.ok(boardFiles('huarong').includes('scripts/games/nudge.js'), 'a pack of 华容道 holds nudge.js');
});
