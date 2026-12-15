// A board in time never runs on unseen (2026-12-14, the headless story run of 巽四 · 不知道往哪边刮 at 09-qulao: the passage
// parked at the board's line, and 筑基's map card, queued behind the same passage, went up over the board 134 ms after it
// opened — main for ~7 s, the board's node off the page, its tune running on: seven notes lost before a tile was seen).
// Two rules, each in one place, and locked here:
//   1. what pops by itself waits for a board in time on the stage — the page's moments (queue.js momentMay `game`, fed by
//      the last draw's `timedShown`) and the day's 签 (qianAutoPop), both through lingjing.js timedIn;
//   2. a board in time that is off the page or covered is held through the shell (games/shell.js setHeld), decided once,
//      after every draw (lingjing.js holdUnseen) — never game by game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runInNewContext } from 'node:vm';
import { MOMENTS, momentMay } from '../scripts/queue.js';
import { anyPaused, forget, isPaused, onShell, setHeld, setPaused, shellFor, timedOf } from '../scripts/games/shell.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const PAGE = read('../scripts/lingjing.js');
const fnOf = (name) => PAGE.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`))[0];

test('no moment comes up over a board in time on the stage: each waits, and comes once the board is done', () => {
  for (const kind of MOMENTS) {
    assert.equal(momentMay(kind, { game: true }), false, `${kind} over a board in play`);
    assert.equal(momentMay(kind, { game: false }), true, `${kind} once the board is done`);
  }
  // the page feeds it: what the last draw laid (a seal owed blanks the focus, so it never waits on a board it hides)
  assert.match(PAGE, /momentMay\(kind, \{ ahead: ahead\(\), up: momentUp\(\), pending: \[\.\.\.momentPending\], game: timedShown \}\)/);
  assert.match(PAGE, /timedShown = Boolean\(slots && \$\('focus'\)\.innerHTML && timedIn\(slots\.main\)\) \|\| field\.roundRunning\(\);/); // 灵田's round, a board in time too
  // every moment goes up through momentTurn: the one gate
  for (const set of [/show\(\{ unfold: mine/, /show\(\{ memory: \{ n, i: 0/, /show\(\{ homing: \{ province/, /show\(\{ doors: \{ node/]) assert.equal(PAGE.match(new RegExp(set.source, 'g'))?.length, 1, String(set));
  assert.equal(PAGE.match(/featOn = true/g).length, 1);
  assert.equal(PAGE.match(/[^.]playPiece\(piece, beats\)/g).length, 1);
});

test('timedIn: a board in time, or one still loading its game, holds what pops; a still board or none does not', () => {
  const boards = { tide: { mod: { tick() {} }, state: {} }, still: { mod: { html() {} }, state: {} }, won: { mod: { tick() {} }, state: { won: true } } };
  const timedIn = runInNewContext(`${fnOf('gameLoading')}; (${fnOf('timedIn')})`, { boardFor: (id) => boards[id] ?? null, timedOf,
    isTale: () => false, look: { tasks: [{ id: 'loading', game: 'fuqin' }, { id: 'broken', game: 'gone' }] }, GAMES: { fuqin: null, gone: false } });
  assert.equal(timedIn([{ card: 'board', id: 'tide' }]), true);
  assert.equal(timedIn([{ card: 'board', id: 'loading' }]), true, 'its import not landed: it may run in time');
  assert.equal(timedIn([{ card: 'board', id: 'broken' }]), false, 'its import failed (gameMod marks it false): nothing waits on a board that will not come');
  assert.equal(timedIn([{ card: 'board', id: 'still' }]), false);
  assert.equal(timedIn([{ card: 'board', id: 'won' }]), false);
  assert.equal(timedIn([{ card: 'map' }, { card: 'panel' }]), false);
  assert.equal(timedIn(), false);
  // the 签 asks the same question (tests/qian-timed.test.mjs)
  assert.match(fnOf('qianAutoPop'), /if \(timedIn\(slots\?\.main\)\) return;/);
});

test('the shell composes his pause and the page\'s holds: every game hears one `paused`', () => {
  const id = 'cv-shell';
  forget(id);
  const shell = shellFor(id), heard = [];
  const off = onShell((k, s) => { if (k === id) heard.push(s.paused); });
  try {
    setHeld(id, 'unseen', true);
    assert.equal(shell.paused(), true, 'held: the game hears a pause');
    assert.equal(isPaused(id), true);
    assert.equal(anyPaused(), false, 'a board held off the page never stops the pure board he plays (live-games.js asks stageCovered for the cover)');
    setHeld(id, 'other', true);
    setHeld(id, 'unseen', false);
    assert.equal(shell.paused(), true, 'one hold let go never lets another go');
    setHeld(id, 'other', false);
    assert.equal(shell.paused(), false);
    setPaused(id, true);
    assert.equal(anyPaused(), true, 'his own pause stops the story page\'s pure clocks, as 回看 does');
    setHeld(id, 'unseen', true);
    setHeld(id, 'unseen', false);
    assert.equal(shell.paused(), true, 'letting a hold go never lifts his own pause');
    setPaused(id, false);
    assert.equal(shell.paused(), false);
    assert.deepEqual(heard, [true, false, true, false], 'onPause hears each turn once');
    setHeld(id, 'unseen', false); // a hold not taken: nothing
    assert.deepEqual(heard, [true, false, true, false]);
  } finally { off(); forget(id); }
});

/* A stand-in page for 抚琴's own frame loop: frames are run by hand, the canvas draws nothing. */
function fakePage() {
  const noop = () => {};
  const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx2d), set: (t, k, v) => { t[k] = v; return true; } });
  const el = () => {
    const kids = new Map();
    const self = new Proxy({ style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, isConnected: true },
      { get: (t, k) => {
        if (k in t) return t[k];
        if (k === 'getBoundingClientRect') return () => ({ width: 360, height: 640, left: 0, top: 0, right: 360, bottom: 640 });
        if (k === 'getContext') return () => ctx2d;
        if (k === 'querySelector') return (q) => { if (!kids.has(q)) kids.set(q, el()); return kids.get(q); };
        if (k === 'closest' || k === 'contains') return () => null;
        if (k === 'querySelectorAll') return () => [];
        if (typeof k === 'symbol') return undefined;
        return noop;
      }, set: (t, k, v) => { t[k] = v; return true; } });
    return self;
  };
  const frames = [];
  let now = 0;
  const win = { performance: { now: () => now }, requestAnimationFrame: (fn) => { frames.push(fn); return frames.length; }, cancelAnimationFrame: noop,
    setTimeout: (fn, ms) => setTimeout(fn, ms), matchMedia: () => ({ matches: false }), devicePixelRatio: 1, Image: function Image() {}, location: { search: '' }, addEventListener: noop, removeEventListener: noop };
  const doc = { defaultView: win, visibilityState: 'visible', createElement: el, addEventListener: noop, removeEventListener: noop, documentElement: { dataset: { input: 'desk' } } };
  const run = (n) => { for (let i = 0; i < n; i += 1) { now += 16; const fn = frames.shift(); fn?.(now); } };
  return { container: { ownerDocument: doc, replaceChildren: noop }, run };
}

test('a game in time stands still while held: 抚琴\'s tune does not move under the page\'s hold, and goes on after', async () => {
  const fuqin = await import('../scripts/games/fuqin.js');
  const level = JSON.parse(read('../worlds/jiuding/games.json')).games.find((g) => g.id === 'fuqin' && g.task === 'qulao-fengxiang').levels[0];
  const id = 'cv-fuqin';
  forget(id);
  const { container, run } = fakePage();
  const stop = new AbortController();
  let look = null;
  const played = fuqin.mount(container, { data: { levels: [level] }, signal: stop.signal, shell: shellFor(id), peek: (f) => { look = f; }, reducedMotion: true });
  try {
    for (let i = 0; i < 50 && !look; i += 1) await new Promise((r) => setTimeout(r, 10));
    await new Promise((r) => setTimeout(r, 20));
    run(30);
    const a = look().clock;
    assert.ok(a > 300, `the tune runs while seen (${a} ms)`);
    setHeld(id, 'unseen', true);
    run(60);
    assert.equal(look().clock, a, 'held: not a step of the tune passes');
    assert.equal(look().counts.miss, 0, 'and no note goes by');
    setHeld(id, 'unseen', false);
    run(30);
    assert.ok(look().clock > a + 300, 'let go: it goes on');
  } finally { stop.abort(); forget(id); }
  await Promise.race([played, new Promise((r) => setTimeout(r, 50))]);
});

test('one hold, on the story page: after every draw, for every board in play, and only there', () => {
  // the one function, after the draw and the mounts are laid
  assert.match(PAGE, /draw\(\); beats\.attach\(\); holdUnseen\(\);/);
  assert.equal(PAGE.match(/setHeld\(/g).length, 2, 'setHeld is called only in holdUnseen');
  const hold = fnOf('holdUnseen');
  assert.match(hold, /beats\.live\(\)/, 'mounted games in play, on or off the page');
  assert.match(hold, /runsLive\(g\)/, 'pure boards running');
  assert.match(hold, /mine = field\.boards\(\)/, '灵田\'s bug round (lingtian-page.js boards) joins the same pass, registered not copied');
  assert.match(hold, /timedOf\(g\?\.mod, g\?\.state\) && \(\(mine\.has\(id\) \? overStage\(\) : covered\) \|\| !framed\.has\(id\)\)/);
  assert.match(PAGE, /const stageCovered = \(\) => popOpen\(\) \|\| overStage\(\);/);
  assert.match(PAGE, /const overStage = \(\) => Boolean\(qianDrawn\) \|\| momentUp\(\) \|\| /);
  // the pure boards' clock (live-games.js) asks the same cover
  assert.match(PAGE, /wireLiveGames\(\{ boardFor, lang, paused: \(\) => stageCovered\(\) \|\| anyPaused\(\),/);
  assert.doesNotMatch(PAGE, /holdForPops|popPaused/, 'the popover-only hold is gone into it');
});

test('behaviour: holdUnseen holds a board in time that is off the page or covered, and only the holds it took are let go', () => {
  const calls = [];
  const boards = new Map([['tune', { mod: { mount() {}, meta: { pause: true } }, state: { won: false } }], ['still', { mod: { mount() {}, meta: {} }, state: {} }],
    ['rain', { mod: { tick() {} }, state: { live: true } }]]);
  const env = { covered: false, over: false, mine: new Map(), framed: new Set(['tune', 'still', 'rain']), live: ['tune', 'still'] };
  const ctx = { boards, beats: { live: () => env.live }, runsLive: (g) => Boolean(g.mod.tick && g.state.live), timedOf, setHeld: (id, why, on) => calls.push(`${id}:${on}`),
    stageCovered: () => env.covered, overStage: () => env.over, field: { boards: () => env.mine }, framedNow: () => env.framed, UNSEEN: 'unseen', unseenHeld: new Set() };
  const holdUnseen = runInNewContext(`(${fnOf('holdUnseen')})`, ctx);
  holdUnseen();
  assert.deepEqual(calls.splice(0), ['tune:false', 'still:false', 'rain:false'], 'all seen: nothing held');
  env.framed = new Set(['still', 'rain']); // the map card took main: 巽四's frame off the page
  holdUnseen();
  assert.deepEqual(calls.splice(0), ['tune:true', 'still:false', 'rain:false']);
  env.framed = new Set(['tune', 'still', 'rain']); env.covered = true; // back, under 书
  holdUnseen();
  assert.deepEqual(calls.splice(0), ['tune:true', 'still:false', 'rain:true'], 'a still board never held');
  env.covered = false; env.live = []; boards.get('rain').state.live = false; // put away (留 · ✕) while held
  holdUnseen();
  assert.deepEqual(calls.splice(0), ['tune:false', 'rain:false'], 'out of play: its hold let go, never left on');
  // 灵田's bug round: a board in time the field page registers (field.boards()). The open field panel covers the story's boards,
  // never its own round; a moment or the 签 over the stage, or its frame off the page, holds it.
  env.live = []; env.mine = new Map([['lingtian-round', { mod: { tick() {}, meta: { pause: true } }, state: { live: true } }]]);
  env.framed = new Set(['lingtian-round']); env.covered = true; env.over = false;
  holdUnseen();
  assert.deepEqual(calls.splice(0), ['lingtian-round:false'], 'the field panel is open: the round it holds is seen');
  env.over = true;
  holdUnseen();
  assert.deepEqual(calls.splice(0), ['lingtian-round:true'], 'a moment over the stage holds it');
  env.over = false; env.framed = new Set();
  holdUnseen();
  assert.deepEqual(calls.splice(0), ['lingtian-round:true'], 'its frame off the page holds it');
});

/* No game keeps its own copy of the hold: its frame loop's gate reads the shell's pause (and the tab's visibility), never
   whether its host is on the page — the story page decides that, once (holdUnseen). fuqin.js had one (19b7f0077). */
test('no game gates its clock on its host being on the page', () => {
  const dir = new URL('../scripts/games/', import.meta.url);
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => /\.m?js$/.test(f) && !/\.min\.mjs$/.test(f));
  const gates = [];
  for (const f of files) {
    const lines = fs.readFileSync(new URL(f, dir), 'utf8').split('\n');
    lines.forEach((line, i) => {
      // a clock's gate: the line that decides whether this frame steps the game (it reads the pause and the tab)
      if (/visibilityState/.test(line) && /paused/.test(line)) gates.push(f);
      if (/visibilityState/.test(line) && /paused/.test(line) && /isConnected/.test(line)) assert.fail(`${f}:${i + 1} gates its clock on isConnected — the page holds it (lingjing.js holdUnseen)`);
    });
  }
  for (const f of ['fuqin.js', 'taiko.js', 'dash.js', 'qimai.js', 'fighter.js', 'mount.js']) assert.ok(gates.includes(f), `${f}: its gate found`);
});

test('shell cover changes immediately recheck the timed board', () => {
  assert.match(PAGE, /window\.LinggenUI\?\.onCover\(holdUnseen\)/);
  assert.match(PAGE, /revealing \|\| Boolean\(window\.LinggenUI\?\.isCovered\(\)\)/);
  const sight = read('../scripts/sight.js');
  const spent = read('../scripts/spent-card.js');
  assert.match(sight, /setCover\('chat-sheet', on\)/);
  assert.match(spent, /setCover\('spent-card', true\)/);
  assert.match(spent, /setCover\('spent-card', false\)/);
});

test('a beast\'s 初见 and a card\'s reveal cover the stage: a board in time is held under them, once, through holdUnseen', () => {
  assert.match(PAGE, /const overStage = \(\) => Boolean\(qianDrawn\) \|\| momentUp\(\) \|\| Boolean\(view\.appearing\) \|\| revealing \|\| Boolean\(window\.LinggenUI\?\.isCovered\(\)\);/);
  // each turns the hold at once, on and off — no wait for the next draw
  assert.match(fnOf('watchAppear'), /keep\(\{ appearing: c\.id \}\);\n\s+holdUnseen\(\);/);
  assert.match(PAGE, /async function endAppear[\s\S]*?keep\(\{ appearing: null \}\);\n\s+holdUnseen\(\);/);
  assert.match(PAGE, /revealing = true;\n\s+holdUnseen\(\);/);
  assert.match(PAGE, /finally \{ revealing = false; holdUnseen\(\); \}/);
  // a game that fails to load is marked, so timedIn stops counting it as on its way
  assert.match(fnOf('gameMod'), /\.catch\(\(e\) => \{ GAMES\[id\] = false;/);
});
