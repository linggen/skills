// The small games as standalone pieces (Hanli, 2026-10-16): one contract (games/mount.js), one
// registry (worlds/jiuding/games.json), a 游戏厅 and a try page that open only with ?dev=1 and are
// linked from nowhere in the game, the thin beat wrapper (beat-host.js), and the one hook a won
// story beat calls (beat-won.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beatWon, onBeatWon } from '../scripts/beat-won.js';
import { beatHost, mountOnly } from '../scripts/beat-host.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const reg = JSON.parse(read('../worlds/jiuding/games.json'));
const levelsDoc = { levels: JSON.parse(read('../worlds/jiuding/levels.json')) };

test('every registered game is a module on the contract: a mount of its own, or a pure board mountPure can run', async () => {
  assert.ok(reg.games.length >= 35); // the 饭桶's old play (5 rows) deleted 2026-10-20
  const groups = new Set(reg.groups.map((g) => g.id));
  for (const g of reg.games) {
    // a group, or a story board's row: its place is its cell in the levels table (scripts/story-cell.mjs), no group of a 回
    assert.ok(groups.has(g.group) || (!g.group && g.task && !g.replaced && storyCellOf(levelsDoc, g.task)), `${g.id}: group ${g.group}`);
    // A stage row is the rules' on the real page; a cut row's board is gone (tests/game-shell.test.mjs holds both).
    if (g.stage || g.replaced === 'cut') continue;
    const mod = await import(`../scripts/games/${g.id}.js`);
    assert.ok(mod.meta?.name?.zh, `${g.id}: a name`);
    assert.ok(typeof mod.mount === 'function' || (typeof mod.html === 'function' && typeof mod.act === 'function' && typeof mod.newGame === 'function'), `${g.id}: mount, or html · act · newGame`);
  }
});

test('every registered game has a type (`mechanic`) from the 游戏厅\'s small vocabulary, with its English', () => {
  // Hanli 10-19: 「能在游戏大厅标一下游戏类型吗, 是割绳子还是投掷等」. A new row picks one of these; a new type
  // is added on purpose, not by a typo: a 精品 type in games.json `tupu.prime` (its own zh and en name — 塔防 is shown 阵法),
  // any other in arcade.js's KIND_EN (its English).
  const prime = (reg.tupu?.prime ?? []).filter((x) => x.name?.zh && x.name?.en).map((x) => x.mechanic);
  const vocab = new Set([...prime, ...[...read('../scripts/arcade.js').match(/const KIND_EN = \{([\s\S]*?)\};/)[1].matchAll(/([^\s,:'{}]+):\s*'/g)].map((m) => m[1])]);
  assert.ok(vocab.size >= 8 && vocab.size <= 21, `a small vocabulary (${vocab.size})`); // 19: + 格斗 (秦雁's bout, 10-26); 20: + 几何冲刺 (the dash runner, 10-27); 21: + 记忆 (Simon, 禹步's, 10-27)
  // (a row that is no small game, 开炉 2026-12-12, has no type in the 游戏厅)
  for (const g of reg.games.filter((r) => r.replaced !== 'cut' && !r.not_small_game)) assert.ok(vocab.has(g.mechanic), `${g.id}: mechanic ${g.mechanic ?? '(none)'} is one of ${[...vocab].join(' ')}`);
});

test('the beats polished on 10-16 export mount() themselves', async () => {
  for (const id of ['rain', 'sneeze']) { // the rest of them deleted 2026-10-19 (「没用在游戏中的, 都删了吧」); the old 射鹿 2026-10-20 (砸寨 plays it)
    const mod = await import(`../scripts/games/${id}.js`);
    assert.equal(typeof mod.mount, 'function', id);
    assert.equal(mountOnly(mod), false, `${id} keeps its html: the story page draws it as ever`);
  }
});

test('the 游戏厅 and the try page are test pages: they draw nothing without ?dev=1, and nothing in the game links to them', () => {
  assert.match(read('../scripts/arcade.js'), /params\.get\('dev'\) === '1'/);
  assert.match(read('../scripts/try-game.html'), /q\.get\('dev'\) !== '1'/);
  for (const page of ['index.html', 'lingjing.js', 'cards.js', 'read.html', 'read.js']) {
    const src = read(`../scripts/${page}`);
    assert.doesNotMatch(src, /arcade\.html|try-game\.html/, `${page} links a test page`);
  }
  for (const doc of ['../SKILL.md', '../guide']) {
    const p = new URL(doc, import.meta.url);
    const files = fs.statSync(p).isDirectory() ? fs.readdirSync(p).map((f) => new URL(`${doc}/${f}`, import.meta.url)) : [p];
    for (const f of files) if (fs.statSync(f).isFile()) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /游戏厅|arcade\.html|try-game/, `${f.pathname} is player-facing`);
  }
});

test('the one door to the 游戏厅 is dev-arcade.js, and it opens only for the developer account, a scratch save, or a player who cleared 卷一', async () => {
  // Every other script stays linking-free (the test above names the player-facing pages; this one sweeps them all).
  const dir = new URL('../scripts/', import.meta.url);
  const linking = fs.readdirSync(dir).filter((f) => /\.(js|mjs|html)$/.test(f) && !/^(arcade|try-)/.test(f))
    .filter((f) => /arcade\.html|try-game\.html/.test(fs.readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(linking, ['dev-arcade.js']);
  // lingjing.js reaches it through the import alone, passing the scratch save in — and, once a Look says the player has
  // cleared a 卷 (rules/tongguan.mjs `arcade`), that too; the 通关 card's button opens it through the same module.
  assert.match(read('../scripts/lingjing.js'), /import \{ devArcade, openArcadeFor \} from '\.\/dev-arcade\.js';/);
  assert.match(read('../scripts/lingjing.js'), /devArcade\(\{ scratch: SCRATCH \}\)/);
  assert.match(read('../scripts/lingjing.js'), /if \(look\.arcade\) devArcade\(\{ scratch: SCRATCH, cleared: true \}\);/);
  assert.match(read('../scripts/lingjing.js'), /\['\[data-arcade-open\]', \(\) => openArcadeFor\(SCRATCH\)\]/);
  const { arcadeAllowed, arcadeUrl } = await import('../scripts/dev-arcade.js');
  const acct = (developer) => async () => ({ signed_in: true, gate: { app: 'lingjing', developer } });
  assert.equal(await arcadeAllowed({ scratch: null, readAccount: acct(true) }), true, 'the developer account');
  assert.equal(await arcadeAllowed({ scratch: null, readAccount: acct(false) }), false, 'a player');
  assert.equal(await arcadeAllowed({ scratch: null, readAccount: async () => ({ signed_in: false }) }), false, 'signed out');
  assert.equal(await arcadeAllowed({ scratch: null, readAccount: async () => null }), false, 'an engine without the route');
  assert.equal(await arcadeAllowed({ scratch: null, readAccount: async () => { throw new Error('down'); } }), false, 'unreachable');
  let asked = false;
  assert.equal(await arcadeAllowed({ scratch: 'test', readAccount: async () => { asked = true; return null; } }), true, 'a scratch save');
  assert.equal(asked, false, 'a scratch save never reads the account');
  assert.equal(arcadeUrl(null), 'arcade.html?dev=1&from=game');
  assert.equal(arcadeUrl('test'), 'arcade.html?dev=1&from=game&save=test');
  // A player who cleared 卷一 gets the arcade in its player mode: none of the builder's views (arcade.js playerOnly).
  assert.equal(arcadeUrl(null, true), 'arcade.html?dev=1&from=game&player=1');
  const arcade = read('../scripts/arcade.js');
  assert.match(arcade, /export const playerOnly = \(params\) => params\.get\('player'\) === '1';/);
  assert.match(arcade, /const playable = async \(g\) => \{[\s\S]*?playableRow\(g, \{/, 'no stage, test, AI or missing row: arcade-catalog.js playableRow decides (tests/arcade-catalog.test.mjs)');
  assert.match(arcade, /\.\.\.\(open \? \{ keep: \(_, n\) => open\.has\(n\) \} : \{\}\)/, 'both views list only the rows it lets through');
  // A row a player may not see is marked in the registry, never named in code.
  const { games } = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8'));
  assert.deepEqual(games.filter((g) => g.test).map((g) => g.id), ['doufa', 'zhidian', 'texie']);
  // The player's page, as arcade.js draws it (tools/arcade-page.mjs): the 图谱's four views, no 数值 · 游戏记录 · 测试 · 旧版
  // (tests/arcade-catalog.test.mjs holds the rows).
  const { execFileSync } = await import('node:child_process');
  const page = (view, who) => execFileSync(process.execPath, [new URL('../tools/arcade-page.mjs', import.meta.url).pathname, view, who], { encoding: 'utf8', maxBuffer: 1 << 26 });
  for (const view of ['game', 'story', 'item', 'skill']) {
    const html = page(view, 'player');
    assert.ok(html.includes('arcade-tabs') && !html.includes('arcade-numbers.html') && !html.includes('stats.html') && !html.includes('arcade-old'), `player ${view}`);
    assert.ok(page(view, 'tester').includes('arcade-numbers.html'), `tester ${view}`);
  }
  // The arcade, opened from the game, shows the way back.
  assert.match(read('../scripts/arcade.js'), /from'\) === 'game'/);
  assert.match(read('../scripts/arcade.js'), /返回游戏/);
});

test('beat-won: every listener hears a won beat with its grade; a listener that throws stops nothing; one can stop listening', () => {
  const heard = [];
  const off = onBeatWon((id, o) => heard.push([id, o.grade]));
  const offBad = onBeatWon(() => { throw new Error('boom'); });
  const warn = console.warn;
  console.warn = () => {};
  try { beatWon('rain-basins', { grade: 'dry' }); } finally { console.warn = warn; }
  assert.deepEqual(heard, [['rain-basins', 'dry']]);
  off(); offBad();
  beatWon('deer-wind');
  assert.equal(heard.length, 1);
});

test('the page calls beatWon once, for a story board, after the rules took the win and the pay — never on a skip or a refusal', () => {
  const src = read('../scripts/lingjing.js');
  const win = src.slice(src.indexOf('async function onWin(taskId)'), src.indexOf('const isTask ='));
  assert.ok(win.indexOf('if (!r.ok)') < win.indexOf('beatWon(') && win.indexOf('payWin(taskId)') < win.indexOf('beatWon('), 'after the refusal is handled and the pay is done');
  assert.match(win, /if \(story\) beatWon\(taskId, \{ grade \}\)/);
  const skip = src.slice(src.indexOf('async function onSkip(g)'), src.indexOf('function openStuckSlots()'));
  assert.doesNotMatch(skip, /beatWon/);
});

/* A stand-in document: enough for beat-host to find its hosts and lay its node. */
function fakeDoc() {
  const hosts = [];
  const el = (cls = '') => ({ className: cls, firstChild: null, children: [], replaceChildren(n) { this.firstChild = n; this.children = [n]; } });
  return {
    hosts, createElement: () => el(),
    addHost(id) { const h = { ...el(), dataset: { mount: id } }; hosts.push(h); return h; },
    querySelectorAll: () => hosts,
  };
}

test('beat-host: a mount-only game is mounted once and laid into each new host a redraw makes; its result goes to onSettled', async () => {
  const doc = fakeDoc();
  let mounts = 0, settle;
  const mod = { meta: { name: { zh: '割绳子' } }, mount: () => { mounts += 1; return new Promise((r) => { settle = r; }); } };
  const g = { taskId: 'fox-bread', mod, state: { won: false } };
  const got = [];
  const host = beatHost({ boardFor: () => g, lang: () => 'zh', onSettled: (b, r) => got.push([b.taskId, r]), doc });
  const h1 = doc.addHost('fox-bread');
  host.attach();
  const node = h1.firstChild;
  assert.ok(node);
  doc.hosts.length = 0;
  const h2 = doc.addHost('fox-bread'); // the page redrew the card
  host.attach();
  assert.equal(h2.firstChild, node, 'the same game, moved — not restarted');
  assert.equal(mounts, 1);
  settle({ won: true, stars: 3 });
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(got, [['fox-bread', { won: true, stars: 3 }]]);
  // A pure module never goes through the host.
  const pure = beatHost({ boardFor: () => ({ mod: { html: () => '', mount: () => {} } }), lang: () => 'zh', onSettled: () => {}, doc });
  doc.hosts.length = 0;
  const h3 = doc.addHost('rain-basins');
  pure.attach();
  assert.equal(h3.firstChild, null);
});

test('beat-host: a story board never settles a loss — lost, it is dealt again in place with a fresh seed, the old play aborted', async () => {
  const doc = fakeDoc();
  const mounts = [];
  const mod = { meta: { id: 'sadoushou' }, mount: (node, o) => new Promise((r) => { mounts.push({ node, o, settle: r }); }) };
  const g = { taskId: 'masan-zaotai', day: 'd', mod, state: { won: false } };
  const got = [];
  const host = beatHost({ boardFor: () => g, lang: () => 'zh', onSettled: (b, r) => got.push(r), doc, againMs: 0 });
  const h = doc.addHost('masan-zaotai');
  host.attach();
  assert.equal(mounts.length, 1);
  assert.equal(mounts[0].o.seed, 'd|masan-zaotai', 'the first deal keeps its seed');
  mounts[0].settle({ won: false, stars: 0 });
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(mounts.length, 2, 'dealt again');
  assert.equal(mounts[0].o.signal.aborted, true, 'the lost play taken down');
  assert.equal(mounts[1].o.seed, 'd|masan-zaotai|1', 'a fresh deal');
  assert.equal(h.firstChild, mounts[1].node, 'laid into the same host');
  assert.deepEqual(got, [], 'a loss is not the story\'s');
  mounts[1].settle({ won: true, stars: 2 });
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(got, [{ won: true, stars: 2 }]);
  // Left (the camera refused): the story's to decide (caps.js fallBack), never dealt again here.
  const g2 = { taskId: 'x', day: 'd', mod, state: { won: false } };
  const doc2 = fakeDoc();
  doc2.addHost('x');
  beatHost({ boardFor: () => g2, lang: () => 'zh', onSettled: (b, r) => got.push(r), doc: doc2, againMs: 0 }).attach();
  mounts.at(-1).settle({ won: false, left: true, unable: 'camera' });
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(got.at(-1), { won: false, left: true, unable: 'camera' });
});

test('beat-host: a board played out and gone off the stage is taken down; one still in play never is', async () => {
  const doc = fakeDoc();
  const mounts = [];
  const mod = { meta: { id: 'shouqiang' }, mount: (node, o) => new Promise((r) => { mounts.push({ o, settle: r }); }) };
  const a = { taskId: 'a', day: 'd', mod, state: { won: false } }, b = { taskId: 'b', day: 'd', mod, state: { won: false } };
  const host = beatHost({ boardFor: (id) => ({ a, b })[id], lang: () => 'zh', onSettled: () => {}, doc, againMs: 0 });
  doc.addHost('a');
  doc.addHost('b');
  host.attach();
  mounts[0].settle({ won: true, stars: 3 });
  await new Promise((r) => setTimeout(r, 5));
  doc.hosts.length = 0; // the story moved on: neither card is drawn
  host.attach();
  assert.equal(mounts[0].o.signal.aborted, true, 'the won board, off the stage, is taken down');
  assert.equal(mounts[1].o.signal.aborted, false, 'a board still in play is never taken down for being out of sight');
  doc.addHost('a');
  host.attach();
  assert.equal(mounts.length, 2, 'never mounted again');
});

/* 2026-11-04 (Hanli: 「点了两个小游戏 卡了一个在后台」 · 「我能听见格斗的声音」): one board alive. The second board opened puts the
   first away — kept or torn down: its play aborted (its loop, its listeners), its shell's sound stopped. */
import { sound } from '../scripts/games/kit/sound.js';
import { storyCellOf } from '../scripts/story-cell.mjs';
test('one board alive: opening a second board leaves one instance; the first is aborted, its sound loop gone; a double tap opens one', async () => {
  const doc = fakeDoc();
  const signals = {}, mounts = {};
  const mod = (id) => ({ meta: { name: { zh: id } }, mount: (node, o) => { mounts[id] = (mounts[id] ?? 0) + 1; signals[id] = o.signal; return new Promise(() => {}); } });
  const games = { fighter: { taskId: 'fighter', mod: mod('fighter'), state: { won: false } }, shoulu: { taskId: 'shoulu', mod: mod('shoulu'), state: { won: false } } };
  const host = beatHost({ boardFor: (id) => games[id], lang: () => 'zh', onSettled: () => {}, doc });
  doc.addHost('fighter');
  host.attach();
  assert.deepEqual(host.live(), ['fighter']);
  // the page's rule (lingjing.js oneBoard): every other live board is put away before the next opens
  const open = (next) => { for (const id of host.live()) if (id !== next) host.leave(id); doc.hosts.length = 0; doc.addHost(next); host.attach(); };
  open('shoulu');
  assert.deepEqual(host.live(), ['shoulu'], 'exactly one board in play');
  assert.equal(signals.fighter.aborted, true, 'the first taken down: its loop, its listeners (the mount hears the abort)');
  open('shoulu'); open('shoulu'); // a double tap on 开局
  assert.equal(mounts.shoulu, 1, 'one instance');
  // the shell's sound for the board put away: its bed and voices stopped (games/shell.js forget → sound.stop)
  const src = fs.readFileSync(new URL('../scripts/games/shell.js', import.meta.url), 'utf8');
  assert.match(src, /export function forget\(id\) \{ store\.delete\(id\); sound\.stop\(id\); \}/);
  assert.equal(typeof sound.stop, 'function');
  // the page: every way in goes through it, and the old one is put away and forgotten
  const page = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  const one = page.slice(page.indexOf('function oneBoard('), page.indexOf('function openFromTray('));
  assert.match(one, /for \(const id of beats\.live\(\)\)/);
  assert.doesNotMatch(one, /keepGame/, 'no 留 (2026-12-09): the board put away is put away');
  assert.match(one, /beats\.leave\(id\);\s+forgetShell\(id\);/);
  assert.match(page, /function openTrayBoard\(id\) \{\n  oneBoard\(id\);/);
  assert.match(page, /oneBoard\(null\); \/\/ a fight takes the stage: no board plays on under it/);
  assert.match(page, /if \(beats\.live\(\)\.includes\(view\.opened\.id\)\) oneBoard\(null\);/, 'the scene moving on puts the opened board away');
  // the fighter hears the abort: its listeners off, its frame loop stopped
  const fighter = fs.readFileSync(new URL('../scripts/games/fighter.js', import.meta.url), 'utf8');
  assert.match(fighter, /signal\.addEventListener\('abort', \(\) => finish\(\{ won: false, left: true \}\), \{ once: true \}\)/);
  assert.match(fighter, /off\.forEach\(\(f\) => f\(\)\);[\s\S]{0,80}win\.cancelAnimationFrame\(raf\);/);
});
