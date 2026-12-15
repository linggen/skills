import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meta, newGame, html, act, layouts, parseLayout, canMove, MIJING, pickLevel, levelFrom, ladderOf, okGrid, parOf, starsFor, fewestOf, elementsOfLevel, rulesOf, solve as solveRules, moveOf, floodOf, TIDE_ROWS, isYou, isWon, liftable, starsWon } from '../scripts/games/huarong.js';

const SIZE = { k: [2, 2], v: [1, 2], h: [2, 1], s: [1, 1] };
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// Optimal single-step solutions (one block, one cell = one move).
// 0 is the first meeting (the daily board's climb; Hanli 10-27: 「第一次玩华容道, 能不能简单一点」).
const OPTIMAL = { 0: [10, 10], 1: [12, 15, 19], 2: [29, 32, 40], 3: [63, 88, 115] };
const RANGE = { 0: [8, 12], 1: [8, 20], 2: [20, 40], 3: [41, 200] };

// Shape-only key: identical pieces are interchangeable.
function key(blocks) {
  const g = Array(20).fill('.');
  for (const b of blocks) {
    const [w, h] = SIZE[b.t];
    for (let y = b.y; y < b.y + h; y++) for (let x = b.x; x < b.x + w; x++) g[y * 4 + x] = b.t;
  }
  return g.join('');
}

function solve(start) {
  const prev = new Map([[key(start), null]]);
  let frontier = [start];
  while (frontier.length) {
    const next = [];
    for (const s of frontier) {
      if (s.some((b) => b.t === 'k' && b.x === 1 && b.y === 3)) {
        const path = [];
        for (let k = key(s); prev.get(k); k = prev.get(k).from) path.unshift(prev.get(k).step);
        return path;
      }
      for (const b of s)
        for (const dir of Object.keys(DIRS)) {
          if (!canMove(s, b.id, dir)) continue;
          const n = s.map((o) => (o.id === b.id ? { ...o, x: o.x + DIRS[dir][0], y: o.y + DIRS[dir][1] } : o));
          const k = key(n);
          if (prev.has(k)) continue;
          prev.set(k, { from: key(s), step: { id: b.id, dir } });
          next.push(n);
        }
    }
    frontier = next;
  }
  return null;
}

function deepFreeze(o) {
  if (o && typeof o === 'object') {
    Object.values(o).forEach(deepFreeze);
    Object.freeze(o);
  }
  return o;
}

test('meta shape', () => {
  assert.equal(meta.id, 'huarong');
  assert.equal(meta.name.zh, '华容道');
  assert.ok(meta.how.zh && meta.how.en);
});

test('deal is deterministic and JSON-serializable', () => {
  for (const lv of [0, 1, 2, 3]) {
    const a = newGame('seed-x', lv), b = newGame('seed-x', lv);
    assert.deepEqual(a, b);
    assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
    assert.equal(a.level, lv);
    assert.equal(a.moves, 0);
    assert.equal(a.won, false);
  }
  const picks = new Set(Array.from({ length: 30 }, (_, i) => newGame(`s${i}`, 1).layout));
  assert.ok(picks.size > 1, 'different seeds reach different layouts');
  assert.equal(newGame('x', 9).level, 1, 'unknown level falls back to 1');
});

test('every layout is well-formed: one 2x2, two empty cells, 20 cells covered', () => {
  for (const list of Object.values(layouts))
    for (const grid of list) {
      assert.equal(grid.length, 20);
      assert.equal([...grid].filter((c) => c === '.').length, 2);
      const blocks = parseLayout(grid);
      assert.equal(blocks.filter((b) => b.t === 'k').length, 1);
      assert.equal(blocks.reduce((n, b) => n + SIZE[b.t][0] * SIZE[b.t][1], 0), 18);
      assert.equal(key(blocks).replace(/[khvs]/g, '#'), grid.replace(/[^.]/g, '#'));
    }
});

test('every layout is solvable by BFS within its level range', () => {
  for (const [lv, list] of Object.entries(layouts)) {
    list.forEach((grid, i) => {
      const path = solve(parseLayout(grid));
      assert.ok(path, `level ${lv} #${i} solvable`);
      assert.equal(path.length, OPTIMAL[lv][i], `level ${lv} #${i} optimal`);
      const [lo, hi] = RANGE[lv];
      assert.ok(path.length >= lo && path.length <= hi, `level ${lv} #${i} = ${path.length} in [${lo},${hi}]`);
    });
  }
});

test('replaying the BFS solution through act() wins', () => {
  for (const [lv, list] of Object.entries(layouts)) {
    list.forEach((grid, i) => {
      let state = { ...newGame('x', Number(lv)), layout: i, blocks: parseLayout(grid) };
      const path = solve(state.blocks);
      let won = false;
      path.forEach((step, n) => {
        assert.equal(won, false, 'not won before the last step');
        ({ state } = act(state, { g: 'block', b: String(step.id) }));
        if (state.sel !== step.id) ({ state } = act(state, { g: 'block', b: String(step.id) }));
        assert.equal(state.sel, step.id);
        ({ state, won } = act(state, { g: 'move', dir: step.dir }));
        assert.equal(state.moves, n + 1);
      });
      assert.equal(won, true, `level ${lv} #${i} won`);
      assert.equal(state.won, true);
      const after = act(state, { g: 'block', b: '1' });
      assert.equal(after.state, state, 'acts after winning are no-ops');
      assert.equal(after.won, false);
      // The board stands in many rooms (the 秘境's 岔口 is its way in, not out): the win line names no place.
      assert.match(html(state, 'zh'), new RegExp(`挤出来了 · ${state.moves} 步`));
      assert.doesNotMatch(html(state, 'zh'), /秘境/);
      assert.match(html(state, 'en'), new RegExp(`Squeezed out · ${state.moves} moves`));
    });
  }
});

test('cell tap slides the selected block into an adjacent empty cell', () => {
  // 'GDHIBDEEB.YYACYYACF.': empties at (1,2) and (3,4); D is the v-block at (1,0).
  const s0 = { ...newGame('x', 1), layout: 0, blocks: parseLayout(layouts[1][0]) };
  const e = s0.blocks.find((b) => b.t === 'v' && b.x === 1 && b.y === 0);
  const s1 = act(s0, { g: 'block', b: String(e.id) }).state;
  assert.equal(act(s1, { g: 'cell', x: '3', y: '4' }).state, s1, 'non-adjacent empty cell is ignored');
  const r = act(s1, { g: 'cell', x: '1', y: '2' });
  assert.equal(r.state.moves, 1);
  assert.deepEqual(r.state.blocks.find((b) => b.id === e.id), { ...e, y: 1 });
  // With nothing selected, a cell only one block can reach slides that block.
  const f = s0.blocks.find((b) => b.x === 2 && b.y === 4);
  const r2 = act(s0, { g: 'cell', x: '3', y: '4' });
  assert.deepEqual(r2.state.blocks.find((b) => b.id === f.id), { ...f, x: 3 });
});

test('illegal actions return the same state', () => {
  const s0 = newGame('illegal', 1);
  const cases = [
    { g: 'move', dir: 'up' }, // nothing selected
    { g: 'block', b: '99' },
    { g: 'cell', x: '9', y: '0' },
    { g: 'nope' },
    {},
  ];
  for (const d of cases) {
    const r = act(s0, d);
    assert.equal(r.state, s0, JSON.stringify(d));
    assert.equal(r.won, false);
  }
  // Select the 2x2 and push it off the top of the board.
  const you = s0.blocks.find((b) => b.t === 'k');
  const sel = act(s0, { g: 'block', b: String(you.id) }).state;
  const blocked = Object.keys(DIRS).filter((d) => !canMove(sel.blocks, you.id, d));
  assert.ok(blocked.length > 0);
  for (const dir of blocked) {
    const r = act(sel, { g: 'move', dir });
    assert.equal(r.state, sel);
    assert.equal(r.state.moves, 0);
  }
  // Tapping an occupied cell is ignored.
  const r = act(sel, { g: 'cell', x: String(you.x), y: String(you.y) });
  assert.equal(r.state, sel);
});

test('act never mutates its input', () => {
  const s0 = deepFreeze(newGame('frozen', 2));
  const snap = JSON.stringify(s0);
  const path = solve(s0.blocks);
  let state = s0;
  for (const step of path.slice(0, 5)) {
    state = deepFreeze(act(state, { g: 'block', b: String(step.id) }).state);
    if (state.sel !== step.id) state = deepFreeze(act(state, { g: 'block', b: String(step.id) }).state);
    state = deepFreeze(act(state, { g: 'move', dir: step.dir }).state);
  }
  assert.equal(JSON.stringify(s0), snap);
  assert.equal(state.moves, 5);
});

test('html renders data-g buttons, grid placement, and the gold 2x2', () => {
  const s = newGame('html', 1);
  const out = html(s, 'zh');
  assert.match(out, /<button[^>]*data-g="block"[^>]*data-b="0"/);
  assert.match(out, /<button[^>]*data-g="move"[^>]*data-dir="up"/);
  assert.match(out, /<button[^>]*data-g="cell"[^>]*data-x="\d" data-y="\d"/);
  assert.equal((out.match(/data-g="cell"/g) || []).length, 2);
  assert.equal((out.match(/data-g="block"/g) || []).length, s.blocks.length);
  assert.match(out, /g-huarong-k[^"]*"[^>]*grid-column:\d \/ span 2;grid-row:\d \/ span 2/);
  assert.match(out, /g-huarong-exit/);
  assert.match(out, /步数 0/);
  assert.match(html(s, 'en'), /Moves 0/);
  assert.doesNotMatch(out, /\son[a-z]+=/i, 'no inline listeners');
  const sel = act(s, { g: 'block', b: '0' }).state;
  assert.match(html(sel), /is-sel/);
});

test('keys: WASD and arrows name moves; with nothing picked a move slides 你', () => {
  for (const [k, dir] of [['w', 'up'], ['a', 'left'], ['s', 'down'], ['d', 'right'], ['ArrowUp', 'up'], ['ArrowLeft', 'left'], ['ArrowDown', 'down'], ['ArrowRight', 'right']])
    assert.deepEqual(meta.keys[k], { g: 'move', dir });
  // A board with room around 你 (every dealt layout starts it boxed in).
  const s = { ...newGame('keys', 1), sel: null, moves: 0, won: false, blocks: [{ id: 0, t: 'k', x: 1, y: 0 }] };
  const r = act(s, { g: 'move', dir: 'down' }).state;
  assert.deepEqual([r.blocks[0].x, r.blocks[0].y], [1, 1]);
  assert.equal(act(s, { g: 'move', dir: 'up' }).state.moves, 0, 'a blocked key does nothing');
  assert.equal(r.moves, 1);
});

// A second level from data: a crowd to slip through — other texts, labels, art; its own easy layouts.
const CROWD = {
  id: 'crowd',
  name: { zh: '挤出人群', en: 'Through the crowd' },
  how: { zh: { desk: '挪开人，钻到人群后头。', touch: '挪开人，钻到人群后头。' }, en: { desk: 'Shift people; slip to the back.', touch: 'Shift people; slip to the back.' } },
  layouts: { 1: ['ABCDEYYFGYYHIJKL.MN.', 'ABBCDYYEDYYEF..GHIJK'] },
  start: { zh: '人太多了，先让一让。', en: 'Too many people — make some room.' },
  win: { zh: '钻出人群 · {n} 步', en: 'Out of the crowd · {n} moves' },
  you: { zh: '阿禾', en: 'Alex' },
  labels: { s: [{ zh: '货郎', en: 'Peddler' }, { zh: '挑夫', en: 'Porter' }], v: { zh: '高个', en: 'Tall one' }, h: { zh: '轿子', en: 'Sedan' } },
  exit: { zh: '人群后头', en: 'The back of the crowd' },
  art: { k: 'k.webp', s: 'worlds/jiuding/art/games/xiaobao.webp', v: 'worlds/jiuding/art/games/crow.webp', h: '../../etc/passwd', floor: 'worlds/jiuding/art/games/moss.webp' },
};
const CROWD_OPTIMAL = { 1: [16, 13] };

test('a data level: well-formed easy layouts with asserted optimal counts', () => {
  for (const [lv, list] of Object.entries(CROWD.layouts))
    list.forEach((grid, i) => {
      assert.equal([...grid].filter((c) => c === '.').length, 2);
      const blocks = parseLayout(grid);
      assert.equal(blocks.filter((b) => b.t === 'k').length, 1);
      assert.equal(blocks.reduce((n, b) => n + SIZE[b.t][0] * SIZE[b.t][1], 0), 18);
      const path = solve(blocks);
      assert.equal(path?.length, CROWD_OPTIMAL[lv][i], `crowd ${lv} #${i} optimal`);
      const [lo, hi] = RANGE[lv];
      assert.ok(path.length >= lo && path.length <= hi);
    });
});

test('a data level plays through to a win with its own texts, labels and art', () => {
  const deal = { levels: [CROWD] };
  for (const seed of ['a', 'b', 'c', 'd']) {
    let state = newGame(seed, 2, deal); // no difficulty 2 on this level: its lowest
    assert.equal(state.level, 1);
    assert.deepEqual(state.blocks, parseLayout(CROWD.layouts[1][state.layout]));
    assert.equal(state.lv.id, 'crowd');
    assert.equal(state.lv.layouts, undefined, 'the state carries no layouts');
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
    const zh0 = html(state, 'zh'), en0 = html(state, 'en');
    assert.match(zh0, /人太多了，先让一让。/);
    assert.match(en0, /Too many people — make some room\./);
    assert.match(zh0, /aria-label="阿禾"/);
    assert.match(en0, /aria-label="Alex"/);
    assert.match(zh0, /aria-label="货郎"/);
    assert.match(zh0, /aria-label="挑夫"/);
    assert.match(zh0, /人群后头/);
    assert.match(en0, /The back of the crowd/);
    assert.match(zh0, /g-huarong-board" style="background-image:[^"]*worlds\/jiuding\/art\/games\/moss\.webp/);
    assert.match(zh0, /g-huarong-k[^"]*"[^>]*background-image:url\(&quot;[^&]*\/games\/huarong\/k\.webp&quot;\)/);
    assert.match(zh0, /g-huarong-s[^"]*"[^>]*worlds\/jiuding\/art\/games\/xiaobao\.webp/);
    assert.doesNotMatch(zh0, /passwd/, 'a path out of the art dirs is dropped');
    assert.doesNotMatch(zh0, /岩|藤|"石"|出口/);
    const path = solve(state.blocks);
    let won = false;
    for (const step of path) {
      ({ state } = act(state, { g: 'block', b: String(step.id) }));
      if (state.sel !== step.id) ({ state } = act(state, { g: 'block', b: String(step.id) }));
      ({ state, won } = act(state, { g: 'move', dir: step.dir }));
    }
    assert.equal(won, true);
    assert.equal(state.moves, CROWD_OPTIMAL[1][state.layout]);
    assert.match(html(state, 'zh'), new RegExp(`钻出人群 · ${state.moves} 步`));
    assert.match(html(state, 'en'), new RegExp(`Out of the crowd · ${state.moves} moves`));
    assert.doesNotMatch(html(state, 'zh'), /挤出来了|人太多了/);
  }
});

test('where a level comes from: data.levels, the registry by data.level, else mijing', () => {
  const registry = { games: [{ id: 'huarong', group: 'daily' }, { id: 'huarong', name: CROWD.name, levels: [CROWD] }, { id: 'qimai', levels: [{ id: 'crowd' }] }] };
  assert.deepEqual(ladderOf(registry).map((l) => l.id), ['crowd']);
  assert.equal(levelFrom({ level: 'crowd' }, registry).win, CROWD.win);
  assert.equal(levelFrom({ level: 'nowhere' }, registry), MIJING);
  assert.equal(levelFrom({}, registry), MIJING);
  assert.equal(levelFrom({ levels: [CROWD], level: 'nowhere' }), CROWD);
  assert.equal(pickLevel({ levels: [{ id: 'x' }, CROWD], level: 'crowd' }), CROWD);
  assert.equal(pickLevel({}), MIJING);
  // The built-in plays as ever: the same state whether dealt or not, and no level rides in it.
  assert.deepEqual(newGame('m', 2, { levels: [MIJING] }), newGame('m', 2));
  assert.equal(newGame('m', 2).lv, undefined);
  assert.equal(MIJING.layouts, layouts);
  assert.equal(meta.name, MIJING.name);
  // A level whose grids are all ill-formed plays mijing's layouts.
  const bad = newGame('m', 1, { levels: [{ id: 'bad', layouts: { 1: ['nope'] } }] });
  assert.deepEqual(bad.blocks, parseLayout(layouts[1][bad.layout]));
});

// The bot (games/bots/huarong.js) board-bots.mjs plays: the shortest way out of whatever board it is handed.
test('the bot wins every mijing layout and a data level in the optimal count', async () => {
  const { bot } = await import('../scripts/games/bots/huarong.js');
  const { playOnce } = await import('../tools/board-bots.mjs');
  const drive = (state) => {
    for (let n = 0; n < 1000 && !state.won; n++) {
      const a = bot(state);
      assert.ok(a, 'the bot always has a next press');
      state = act(state, a).state;
    }
    return state;
  };
  for (const [lv, list] of Object.entries(layouts))
    list.forEach((grid, i) => {
      const end = drive({ ...newGame('bot', Number(lv)), layout: i, blocks: parseLayout(grid) });
      assert.equal(end.won, true, `mijing ${lv} #${i}`);
      assert.equal(end.moves, OPTIMAL[lv][i], `mijing ${lv} #${i} in its optimal count`);
    });
  CROWD.layouts[1].forEach((grid, i) => {
    const s = newGame('bot', 1, { levels: [CROWD] });
    const end = drive({ ...s, layout: i, blocks: parseLayout(grid) });
    assert.equal(end.won, true);
    assert.equal(end.moves, CROWD_OPTIMAL[1][i]);
  });
  // …and through the human-like harness, the level dealt from data.
  const mod = await import('../scripts/games/huarong.js');
  const r = playOnce(mod, bot, { seed: 'bot-crowd', deal: { levels: [CROWD] } });
  assert.equal(r.won, true);
});

test('keyboard-only: Q/E cycle the picked block in reading order, Esc puts it back (a `pass` key: nothing picked, it changes nothing)', async () => {
  const m = await import('../scripts/games/huarong.js');
  const s0 = m.newGame('kb', 1);
  const order = [...s0.blocks].sort((a, b) => a.y - b.y || a.x - b.x).map((b) => b.id);
  const e = m.act(s0, m.meta.keys.e).state;
  assert.equal(e.sel, order[0]);
  assert.equal(m.act(e, m.meta.keys.e).state.sel, order[1]);
  assert.equal(m.act(s0, m.meta.keys.q).state.sel, order[order.length - 1]);
  assert.equal(m.act(e, m.meta.keys.q).state.sel, order[order.length - 1]);
  assert.equal(m.act(e, m.meta.keys.Escape).state.sel, null);
  assert.equal(m.meta.keys.Escape.pass, true);
  assert.equal(m.act(s0, m.meta.keys.Escape).state, s0);
  assert.match(m.html(e, 'zh'), /is-sel/);
  assert.match(m.html(s0, 'zh'), /Q\/E/);
});

// Each authored story layout is solvable; the last played story board, 口子, climbs to 29 moves.
test('the story levels in games.json: each layout has its expected solution length', async () => {
  const { readFileSync } = await import('node:fs');
  const reg = JSON.parse(readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url)));
  const STORY = { jingtai: [14, 17, 17], kouzi: [29], wali: [47], yading: [17, 18, 19], kunzhen: [18, 19, 20], xilang: [19, 20, 20], tiaoshui: [14, 16, 17], shiqiang: [14, 16, 17], shanmen: [17, 18, 19], 'yaoyuan-ye': [17, 18, 19], zhengdian: [17, 18, 19], laosong: [18, 19, 20], lazhu: [18, 19, 20], kehen: [17, 18, 19], shenshi: [18, 19, 20], mingce: [18, 19, 20] }; // kunzhen · xilang: 古八's years, 2026-10-28; the rest where a 拼图 or a 夺路 stood (2026-10-28, Hanli: 「拼图也少一点」 · 「气走经脉也少一点」), each its 回's band: 古四 14–17, 古七 17–19, 古八 18–20
  const seen = ladderOf({ games: [...reg.games, ...reg.history] }); // the story's layouts, the ones history keeps (旧版) too
  assert.deepEqual(seen.map((l) => l.id).sort(), Object.keys(STORY).sort());
  // a story level under a rule (瓦砾's `lift`) by the board's own search under it; a classic one by this file's, independently
  for (const l of seen) assert.deepEqual(l.layouts[1].map((g) => (l.lift ? solveRules(parseLayout(g), rulesOf(l)) : solve(parseLayout(g)))?.length), STORY[l.id], l.id);
});

test('a climbing deal: `deal.lv` is the difficulty (0 the first time), over the realm\'s level', () => {
  const s = newGame('climb', 1, { lv: 0 });
  assert.equal(s.level, 0);
  assert.ok(layouts[0].includes(s.grid));
  assert.equal(solve(s.blocks).length, 10);
  assert.equal(newGame('climb', 1, { lv: 2 }).level, 2);
  assert.equal(newGame('climb', 2, {}).level, 2, 'no lv: the level as ever');
  // A data level with no tier 0 plays its own (the story's levels never climb).
  assert.equal(newGame('climb', 1, { lv: 0, levels: [CROWD] }).level, 1);
});

// The 华容道 series (games.json `series.huarong`; ~/.cache review huarong.md § 5 一期): every level its own grid, and the
// fewest moves of each asserted here — the 11 first rungs, the retired story boards' layouts (each with its row's people
// and look), and the ones tools/huarong-search.mjs found for 练气中成 … 筑基大成.
const FEWEST = {
  'huarong-r0a': 10, 'huarong-r0b': 10, 'huarong-r1a': 12, 'huarong-jingtai-1': 14, 'huarong-shiqiang-1': 14, 'huarong-tiaoshui-1': 14, 'huarong-r1b': 15, 'huarong-shiqiang-2': 16,
  'huarong-tiaoshui-2': 16, 'huarong-jingtai-2': 17, 'huarong-kehen-1': 17, 'huarong-tiaoshui-3': 17, 'huarong-lazhu-1': 18, 'huarong-shanmen-2': 18, 'huarong-yading-2': 18, 'huarong-zhengdian-2': 18,
  'huarong-r1c': 19, 'huarong-xilang-1': 19, 'huarong-yaoyuan-ye-3': 19, 'huarong-laosong-3': 20, 'huarong-mingce-3': 20, 'huarong-shenshi-3': 20, 'huarong-jingtai-4': 21, 'huarong-shanmen-luoye': 22,
  'huarong-jiangtang-men': 23, 'huarong-yaoyuan-li': 24, 'huarong-lazhu-feng': 25, 'huarong-piandian': 26, 'huarong-jiepai': 27, 'huarong-songta': 27, 'huarong-zhengdian-yan': 28, 'huarong-r2a': 29,
  'huarong-r2b': 32, 'huarong-shanlu': 33, 'huarong-tengqiao': 36, 'huarong-shixia': 39, 'huarong-r2c': 40, 'huarong-luanshitan': 44, 'huarong-yandong': 48, 'huarong-kuangdao': 57,
  'huarong-r3a': 63, 'huarong-shimen': 67, 'huarong-duanya': 73, 'huarong-guaishi': 83, 'huarong-r3b': 88, 'huarong-jiuqu': 91, 'huarong-tengwang': 96, 'huarong-shiku': 110,
  'huarong-r3c': 115, 'huarong-zhandao': 117, 'huarong-wanshi': 120, 'huarong-mishi': 123,
  // phase 2: one rule each (or the door up under the tide), its fewest under it (games/huarong.js fewestOf)
  'huarong-shikan': 31, 'huarong-niliu': 34, 'huarong-shouchuan': 36, 'huarong-laba': 41, 'huarong-cekou': 44, 'huarong-ergou': 44,
  'huarong-shikan-2': 48, 'huarong-laba-2': 54, 'huarong-ergou-2': 55, 'huarong-duanliang': 64, 'huarong-shuimen': 66, 'huarong-duanliang-2': 74,
  'huarong-shuimen-2': 74, 'huarong-bingfeng': 90, 'huarong-ergou-3': 91, 'huarong-duanliang-3': 95, 'huarong-panya': 118,
};
const registry = async () => { const { readFileSync } = await import('node:fs'); return JSON.parse(readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url))); };

test('the 华容道 series: each level\'s grid has its asserted fewest moves (its score), a Chinese name, and a par past 练气零层', async () => {
  const { series } = await registry(), levels = series.huarong.levels;
  assert.deepEqual(levels.map((l) => l.id).sort(), Object.keys(FEWEST).sort());
  for (const l of levels) {
    assert.ok(okGrid(l.grid), `${l.id}: a well-formed grid`);
    // a level under a rule is solved by the board's own search under it (fewestOf); a classic one by this file's, independently
    assert.equal(l.rules ? fewestOf(l) : solve(parseLayout(l.grid))?.length, FEWEST[l.id], `${l.id}: its fewest moves`);
    assert.equal(l.score, FEWEST[l.id], `${l.id}: its score is its fewest moves`);
    assert.match(l.name?.zh ?? '', /[一-鿿]/, `${l.id}: a Chinese name`);
    assert.ok(l.name?.en, `${l.id}: an English name`);
    // 一炷香 from 练气小成 on (练气零层 is a first meeting: no incense, no stars — Hanli 10-27 「能不能简单一点」), by the one formula
    assert.equal(l.par, l.grade === 'qi-zero' ? undefined : parOf(l.score), `${l.id}: par`);
    for (const k of ['start', 'win', 'how', 'rung', 'layout']) assert.equal(l[k], undefined, `${l.id}: no ${k} (the book's lines stay in their 回)`);
  }
});

test('the 华容道 series: no level plays as another, nor as a story board\'s layout — 口子 is never dealt again as a ladder board (the same shapes, or mirrored, are one)', async () => {
  const { playsAs } = await import('../tools/huarong-search.mjs');
  const reg = await registry(), seen = new Map();
  for (const l of reg.series.huarong.levels) {
    const k = playsAs(l);
    assert.ok(!seen.has(k), `${l.id} plays as ${seen.get(k)}`);
    seen.set(k, l.id);
  }
  // the story's boards today (games rows, not history: the retired ones are the ladder's now)
  const story = ladderOf(reg);
  assert.deepEqual(story.map((l) => l.id).sort(), ['kouzi', 'wali']); // 人堆 a 夺路 run since the trimmed games (2026-12-15)
  for (const l of story) for (const grid of l.layouts[1]) assert.ok(!seen.has(playsAs({ ...rulesOf(l), grid })), `${l.id}'s ${grid} plays as the ladder's ${seen.get(playsAs({ ...rulesOf(l), grid }))}`);
});

// Nor a few moves apart: a level six moves or fewer from another (the same piece set, either mirrored) is the other one nudged —
// its solve runs past the other's (huarong-r3c lies three moves into 横刀立马, so 横刀立马 is not a level; the retired boards' near
// twins, 困阵 · 西廊 · 老松's, were left out). The nearest pairs kept are seven apart.
test('the 华容道 series: no two levels, nor a level and a story board, lie six moves or fewer apart (the door up is the door down upside down)', async () => {
  const { stepsBetween, piecesOf } = await import('../tools/huarong-search.mjs');
  const reg = await registry(), all = reg.series.huarong.levels.map((l) => [l.id, l]);
  for (const l of ladderOf(reg)) l.layouts[1].forEach((g, i) => all.push([`${l.id} #${i}`, { ...rulesOf(l), grid: g }]));
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    if (String(piecesOf(all[i][1])) !== String(piecesOf(all[j][1]))) continue;
    // either way: a rule's moves need not be undone (ice, the beam, a person gone out, the tide)
    const d = stepsBetween(all[i][1], all[j][1], 6) ?? stepsBetween(all[j][1], all[i][1], 6);
    assert.equal(d, null, `${all[i][0]} and ${all[j][0]} are ${d} moves apart`);
  }
});

test('the 华容道 series: from 练气小成 to 筑基大成 each phase holds at least three levels of its own', async () => {
  const { series } = await registry();
  for (const g of ['qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao', 'foundation-zhong', 'foundation-da'])
    assert.ok(series.huarong.levels.filter((l) => l.grade === g).length >= 3, g);
});

test('every board that is not the story\'s plays a level of the 华容道 series as its knob deals it: the grid, its look, its par', async () => {
  const { readFileSync } = await import('node:fs');
  const tasks = JSON.parse(readFileSync(new URL('../worlds/jiuding/tasks/world.json', import.meta.url))).tasks;
  const { knobDeal } = await import('../scripts/series-levels.mjs');
  const reg = await registry(), content = { games: reg };
  for (const id of ['huarong', 'mijing-huarong', 'qiyu-huarong']) assert.equal(tasks.find((x) => x.id === id).climb, undefined, `${id}: no climb of its own`);
  for (const l of reg.series.huarong.levels) {
    const g = newGame('any', 1, { lv: l.id, ...knobDeal(content, 'huarong', l) });
    assert.equal(g.grid, l.grid, `${l.id}: newGame plays exactly it, over the seed`);
    assert.equal(g.par, l.par, `${l.id}: its par`);
    assert.equal(g.lv.id, l.id);
    for (const k of ['you', 'labels', 'exit', 'art']) assert.deepEqual(g.lv[k], l[k], `${l.id}: its ${k}`);
    for (const k of ['door', 'ice', 'tide']) assert.equal(g[k], l[k], `${l.id}: its ${k}`);
    assert.deepEqual(JSON.parse(JSON.stringify(g)), g);
  }
  const first = [...reg.series.huarong.levels].sort((a, b) => a.score - b.score)[0];
  assert.equal(first.grade, 'qi-zero', 'the easiest is a first meeting');
  for (const t of tasks.filter((x) => x.game === 'huarong' && x.deal?.level)) assert.equal(t.climb, undefined, `${t.id}: a story level never climbs`);
});

test('a ladder level plays in its own people and look: 井台\'s water carriers on the crowd art; the rock look where it has none', async () => {
  const { knobDeal } = await import('../scripts/series-levels.mjs');
  const reg = await registry(), content = { games: reg }, L = (id) => reg.series.huarong.levels.find((l) => l.id === id);
  const s = newGame('look', 1, { lv: 'huarong-jingtai-2', ...knobDeal(content, 'huarong', L('huarong-jingtai-2')) });
  const zh = html(s, 'zh');
  assert.match(zh, /aria-label="挑水的"/);
  assert.match(zh, /aria-label="小师弟"/);
  assert.match(zh, /井台/);
  assert.match(zh, /huarong-crowd\/floor\.webp/);
  assert.doesNotMatch(zh, /那天傍晚/, 'no line of the book from its 回');
  // 西廊's 2×2 is 小满 on the ladder (the art, the bar's how and 问询 say so; its story board moved 孙二狗 in), its 铺板 and 箱笼 its own
  const x = html(newGame('look', 1, { lv: 'huarong-xilang-1', ...knobDeal(content, 'huarong', L('huarong-xilang-1')) }), 'zh');
  assert.doesNotMatch(x, /孙二狗/);
  assert.match(x, /aria-label="铺板"/);
  for (const l of reg.series.huarong.levels) if (l.you) assert.equal(l.you.zh, '小满', `${l.id}: the 2×2 is 小满, as its art`);
  const rock = html(newGame('look', 1, { lv: 'huarong-shiku', ...knobDeal(content, 'huarong', L('huarong-shiku')) }), 'zh');
  assert.match(rock, /aria-label="岩"/);
  assert.doesNotMatch(rock, /background-image:url/, 'the rock art is the stylesheet\'s');
});

// 一炷香 (Hanli 12-06: 「越往后, 花样越多, 难度越高」; review § 4.2: the incense from 练气小成 on): the moves count down; the
// incense out unwon, only 重来 plays on; a win under it gets stars by its moves.
test('一炷香: the incense counts down, goes out at the par, and only 重来 plays on; a win gets stars by its moves', () => {
  const grid = layouts[1][2], fewest = 19, par = parOf(fewest);
  assert.equal(par, 48);
  let s = newGame('par', 1, { lv: 'x', grid, par });
  assert.equal(s.par, par);
  assert.match(html(s, 'zh'), /一炷香 · 还剩 48 步/);
  // wander: the same block back and forth until the incense is out
  const b = s.blocks.find((o) => ['up', 'down', 'left', 'right'].some((d) => canMove(s.blocks, o.id, d)));
  const d = ['up', 'down', 'left', 'right'].find((x) => canMove(s.blocks, b.id, x)), back = { up: 'down', down: 'up', left: 'right', right: 'left' }[d];
  for (let n = 0; n < par; n++) {
    s = act(s, { g: 'block', b: String(b.id) }).state;
    if (s.sel !== b.id) s = act(s, { g: 'block', b: String(b.id) }).state;
    s = act(s, { g: 'move', dir: n % 2 ? back : d }).state;
  }
  assert.equal(s.moves, par);
  assert.equal(s.out, true);
  assert.equal(s.won, false);
  assert.equal(meta.ask(s), null, 'out: nothing to ask');
  assert.equal(meta.restart(s), true);
  for (const a of [{ g: 'block', b: String(b.id) }, { g: 'move', dir: d }, { g: 'hint' }, { g: 'cell', x: '0', y: '0' }]) assert.equal(act(s, a).state, s, JSON.stringify(a));
  const zh = html(s, 'zh');
  assert.match(zh, /香灭了。重来一局。/);
  assert.match(zh, /data-g="restart"/);
  assert.doesNotMatch(zh, /g-huarong-pad/);
  s = act(s, { g: 'restart' }).state;
  assert.equal(s.out, undefined);
  assert.equal(s.moves, 0);
  assert.equal(s.par, par, 'the same incense again');
  // the fewest moves: ★★★
  for (const step of solve(s.blocks)) {
    s = act(s, { g: 'block', b: String(step.id) }).state;
    if (s.sel !== step.id) s = act(s, { g: 'block', b: String(step.id) }).state;
    s = act(s, { g: 'move', dir: step.dir }).state;
  }
  assert.equal(s.won, true);
  assert.equal(s.stars, 3);
  assert.match(html(s, 'zh'), /挤出来了 · 19 步/);
  // the lines: ★★★ within three fifths of the par, ★★ within three quarters, else ★
  assert.deepEqual([29, 30, 36, 37, 47].map((m) => starsFor(m, par)), [3, 2, 2, 1, 1]);
  assert.deepEqual([parOf(17), parOf(116)], [44, 242]);
});

test('a story board has no par: no incense, no stars — it plays and pays as it always did', async () => {
  const reg = await registry();
  for (const l of ladderOf(reg)) {
    assert.equal(l.par, undefined, `${l.id}`);
    let s = newGame('story', 1, { levels: [l] });
    assert.equal(s.par, undefined);
    assert.doesNotMatch(html(s, 'zh'), /一炷香/);
    for (const step of solveRules(s.blocks, s)) {
      s = act(s, { g: 'block', b: String(step.id) }).state;
      if (s.sel !== step.id) s = act(s, { g: 'block', b: String(step.id) }).state;
      s = act(s, { g: 'move', dir: step.dir }).state;
    }
    assert.equal(s.won, true);
    assert.equal(s.stars, undefined, `${l.id}: no stars`);
  }
});

test('the bot wins every level of the series within its par, in its fewest moves', async () => {
  const { bot } = await import('../scripts/games/bots/huarong.js');
  const { knobDeal } = await import('../scripts/series-levels.mjs');
  const reg = await registry(), content = { games: reg };
  for (const l of reg.series.huarong.levels) {
    let s = newGame('bot', 1, { lv: l.id, ...knobDeal(content, 'huarong', l) });
    for (let n = 0; n < 2000 && !s.won && !s.out; n++) s = act(s, bot(s)).state;
    assert.equal(s.won, true, `${l.id}: won`);
    assert.equal(s.moves, FEWEST[l.id], `${l.id}: in its fewest`);
    if (l.par) { assert.ok(s.moves <= l.par, `${l.id}: within its par`); assert.equal(s.stars, 3); }
  }
});

test('重来: the same deal at 0 moves; nothing to undo, it stands', () => {
  const s0 = newGame('again', 1);
  assert.equal(meta.restart(s0), false, 'a fresh deal has nothing to undo');
  assert.equal(act(s0, { g: 'restart' }).state, s0);
  const path = solve(s0.blocks);
  let s = s0;
  for (const step of path.slice(0, 3)) {
    s = act(s, { g: 'block', b: String(step.id) }).state;
    if (s.sel !== step.id) s = act(s, { g: 'block', b: String(step.id) }).state;
    s = act(s, { g: 'move', dir: step.dir }).state;
  }
  assert.equal(s.moves, 3);
  assert.equal(meta.restart(s), true);
  const r = act(s, { g: 'restart' }).state;
  assert.deepEqual(r.blocks, s0.blocks);
  assert.equal(r.moves, 0);
  assert.equal(r.sel, null);
  assert.equal(r.grid, s0.grid);
  assert.match(html(r, 'zh'), /步数 0/);
  // A data level's own layout comes back too.
  const c0 = newGame('again', 1, { levels: [CROWD] }), first = solve(c0.blocks)[0];
  const cs = act(act(c0, { g: 'block', b: String(first.id) }).state, { g: 'move', dir: first.dir }).state;
  assert.equal(cs.moves, 1);
  assert.deepEqual(act(cs, { g: 'restart' }).state.blocks, c0.blocks);
});

test('问询 is the board\'s own: the goal and the rule first, then a lit next move that wins if followed', () => {
  assert.equal(meta.ask(newGame('ask', 1)), 'hint');
  let s = newGame('ask', 0, { lv: 0 });
  s = act(s, { g: 'hint' }).state;
  assert.equal(s.help, 1);
  assert.equal(s.hint, null);
  const zh = html(s, 'zh');
  assert.match(zh, /g-huarong-help/);
  assert.match(zh, /小满从下方缺口出去就成；每块只能滑进空格。/);
  assert.match(zh, /再点 \? 亮出下一步。/);
  assert.match(html(s, 'en'), /Get Xiaoman out through the gap at the bottom/);
  // Each 问询 after lights a move; following the lit moves wins in the optimal count.
  const need = solve(s.blocks).length;
  for (let n = 0; n < 40 && !s.won; n++) {
    s = act(s, { g: 'hint' }).state;
    assert.ok(s.hint, 'a move is lit');
    assert.equal(s.sel, s.hint.id, 'its block is picked');
    const lit = html(s, 'zh');
    assert.match(lit, new RegExp(`is-hint" data-g="block" data-b="${s.hint.id}"`));
    assert.match(lit, new RegExp(`g-huarong-${s.hint.dir} is-hint"`));
    s = act(s, { g: 'move', dir: s.hint.dir }).state;
    assert.equal(s.hint, null, 'a move spends the hint');
  }
  assert.equal(s.won, true);
  assert.equal(s.moves, need);
  assert.equal(meta.ask(s), null, 'won: nothing to ask');
});

// 问询 costs a star (Hanli 2026-12-13 「华容道那几个都按你建议」, row 9VUVBzQd9P; review § 6.2): the first tap (the goal, the rule) is
// free; a lit move marks the board, and its win under the incense gets one star fewer (never under one). The cost is said on the
// board before the ? is tapped. No par, no stars: 零层 and the story's boards keep a free 问询 and say nothing of a cost.
test('问询 costs a star under the incense: said before the tap, kept through 重来, never below one star; free where there is no par', async () => {
  const { knobDeal } = await import('../scripts/series-levels.mjs');
  const reg = await registry(), l = reg.series.huarong.levels.find((x) => x.id === 'huarong-r2b');
  const s0 = newGame('cost', 1, { lv: l.id, ...knobDeal({ games: reg }, 'huarong', l) });
  assert.ok(s0.par);
  assert.match(html(s0, 'zh'), /点 \? 看一步，少一颗星/);
  assert.ok('点 ? 看一步，少一颗星'.length <= 20);
  const rule = act(s0, { g: 'hint' }).state;
  assert.equal(rule.asked, undefined, 'the rule is free');
  assert.match(html(rule, 'zh'), /再点 \? 亮出下一步，少一颗星。/);
  const lit = act(rule, { g: 'hint' }).state;
  assert.equal(lit.asked, true);
  assert.match(html(lit, 'zh'), /用过 \?，少一颗星/);
  const path = solve(parseLayout(l.grid));
  assert.equal(playPath(s0, path).s.stars, 3, 'unasked, in the fewest: three');
  assert.equal(playPath({ ...s0, asked: true }, path).s.stars, 2, 'asked, in the fewest: two');
  const again = act(act(act(lit, { g: 'block', b: String(lit.hint.id) }).state, { g: 'move', dir: lit.hint.dir }).state, { g: 'restart' }).state;
  assert.equal(again.asked, true, '重来 keeps the mark');
  assert.equal(starsWon(l.par, l.par, true), 1, 'never below one');
  assert.equal(starsWon(l.par, l.par, false), 1);
  // no par: a free 问询, no line, no stars
  let z = newGame('free', 0, { lv: 0 });
  assert.doesNotMatch(html(z, 'zh'), /少一颗星/);
  z = act(act(z, { g: 'hint' }).state, { g: 'hint' }).state;
  assert.doesNotMatch(html(z, 'zh'), /少一颗星/);
  const won = playPath(z, solve(z.blocks)).s;
  assert.equal(won.won, true);
  assert.equal(won.stars, undefined);
});

test('the how-line says the goal and the one rule first, in two short sentences', () => {
  for (const lang of ['zh', 'en'])
    for (const k of ['desk', 'touch']) {
      const how = meta.how[lang][k];
      assert.ok(how.length <= (lang === 'zh' ? 40 : 120), `${lang} ${k}: ${how.length}`);
      assert.match(how, lang === 'zh' ? /^把小满.*出口。每块只能滑进空格/ : /^Get Xiaoman .*exit\. A block slides only into empty squares/);
    }
});

/* ── Phase 2: one new rule a phase (the review § 4.2 · § 5 二期; Hanli 12-06: 「越往后, 花样越多, 难度越高」), no new art. ──
   Each rule is the series' element (games.json `series.huarong.elements` → a level's `rules`), taught by the levels themselves
   (`teach: "levels"`: first met at the lowest graded level holding it — rules/series.mjs ownTaught), at its phase of § 4.2. */
const RULE_PHASE = { fix: 'qi-zhong', door: 'qi-zhong', two: 'qi-da', ice: 'qi-da', beam: 'foundation-xiao', tide: 'foundation-xiao' };
const PHASES = ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao', 'foundation-zhong', 'foundation-da'];
/* The same grid with its pinned blocks free: each lowercase letter an unused capital. */
const unpin = (grid) => { const free = [...'ABCDEFGHIJKLMNOPQRSTUVW'].filter((c) => !grid.includes(c)); const map = {}; return grid.replace(/[a-z]/g, (c) => (map[c] ??= free.shift())); };
const playPath = (s, path) => {
  let won = false;
  path.forEach((step, n) => {
    assert.equal(won, false, `won before the last step (${n})`);
    s = act(s, { g: 'block', b: String(step.id) }).state;
    if (s.sel !== step.id) s = act(s, { g: 'block', b: String(step.id) }).state;
    assert.equal(s.sel, step.id, `step ${n}: its block is picked`);
    ({ state: s, won } = act(s, { g: 'move', dir: step.dir }));
    assert.equal(s.moves, n + 1, `step ${n} is a move`);
  });
  return { s, won };
};

test('phase 2: a level\'s `rules` are the rules its grid and fields hold; each rule first met at its phase of § 4.2, never before', async () => {
  const { series } = await registry(), spec = series.huarong;
  assert.deepEqual(spec.elements, { list: 'rules' });
  assert.equal(spec.teach, 'levels');
  for (const k of ['door', 'ice', 'tide']) assert.ok(spec.knob.includes(k), `the knob lays ${k}`);
  for (const l of spec.levels) assert.deepEqual(l.rules ?? [], elementsOfLevel(l), `${l.id}: its rules`);
  for (const [rule, phase] of Object.entries(RULE_PHASE)) {
    const holding = spec.levels.filter((l) => l.rules?.includes(rule));
    assert.ok(holding.length >= 2, `${rule}: ${holding.length} levels`);
    const first = Math.min(...holding.map((l) => PHASES.indexOf(l.grade)));
    assert.equal(PHASES[first], phase, `${rule} first met at ${PHASES[first]}`);
    // the level that brings it brings nothing else: any other rule it holds was taught at an earlier phase
    for (const l of holding.filter((x) => PHASES.indexOf(x.grade) === first))
      for (const other of l.rules.filter((k) => k !== rule)) assert.ok(PHASES.indexOf(RULE_PHASE[other]) < first, `${l.id} brings ${rule} with ${other}`);
  }
  const { ownTaught } = await import('../scripts/rules/series.mjs');
  const { loadContent } = await import('../scripts/content.mjs');
  const { phaseScale } = await import('../scripts/state.mjs');
  const content = loadContent(), scale = phaseScale(content);
  for (const [rule, phase] of Object.entries(RULE_PHASE)) assert.equal(scale[ownTaught(content, 'huarong').get(rule)]?.id, phase, `${rule}: taught at ${phase}`);
  // no rule below 练气中成: 练气零层 and 小成 stay the classic board
  for (const l of spec.levels.filter((x) => ['qi-zero', 'qi-xiao'].includes(x.grade))) assert.equal(l.rules, undefined, l.id);
});

test('phase 2: every rule changes the board — the pin, the door, the ice and the tide each change its fewest moves; the beam is lifted on the way; the second person goes out', async () => {
  const { series } = await registry();
  for (const l of series.huarong.levels.filter((x) => x.rules)) {
    const n = fewestOf(l);
    if (l.rules.includes('fix')) assert.notEqual(fewestOf({ ...l, grid: unpin(l.grid) }), n, `${l.id}: the pin matters`);
    if (l.rules.includes('door') && !l.rules.includes('tide')) assert.notEqual(fewestOf({ ...l, door: undefined }), n, `${l.id}: the door matters`);
    if (l.rules.includes('ice')) assert.notEqual(fewestOf({ ...l, ice: undefined }), n, `${l.id}: the ice matters`);
    if (l.rules.includes('tide')) {
      assert.ok(n > l.tide, `${l.id}: the water rises before he is out`);
      assert.notEqual(fewestOf({ ...l, tide: undefined }), n, `${l.id}: the tide matters`);
    }
    const blocks = parseLayout(l.grid), path = solveRules(blocks, rulesOf(l));
    if (l.rules.includes('beam')) { const beam = blocks.find((b) => b.beam); assert.ok(path.some((p) => p.id === beam.id), `${l.id}: the beam is lifted`); }
    if (l.rules.includes('two')) assert.equal(blocks.filter((b) => b.two).length, 1, `${l.id}: one person to bring out`);
  }
});

test('phase 2: every rule level plays through act() in its fewest moves — the win on the last move, never before — and the bot wins it within its par', async () => {
  const { bot } = await import('../scripts/games/bots/huarong.js');
  const { knobDeal } = await import('../scripts/series-levels.mjs');
  const reg = await registry(), content = { games: reg };
  for (const l of reg.series.huarong.levels.filter((x) => x.rules)) {
    const s0 = newGame('p2', 1, { lv: l.id, ...knobDeal(content, 'huarong', l) });
    const path = solveRules(s0.blocks, s0, 0);
    assert.equal(path.length, FEWEST[l.id], l.id);
    const { s, won } = playPath(s0, path);
    assert.equal(won, true, `${l.id}: won`);
    assert.equal(s.stars, 3);
    let b = s0;
    for (let n = 0; n < 2000 && !b.won && !b.out; n++) b = act(b, bot(b)).state;
    assert.equal(b.won, true, `${l.id}: the bot wins`);
    assert.ok(b.moves <= l.par, `${l.id}: within its par`);
  }
});

test('the pinned block: never picked, never moved, its name on it; the rule\'s line says so', () => {
  // a pinned 1×1 (`a`) beside 小满
  let s = newGame('fix', 1, { lv: 'x', grid: 'aYY.BYYCDEFGHIJKLMN.', labels: { fix: { zh: '祁长松', en: 'Qi Changsong' } } });
  const pin = s.blocks.find((b) => b.fix);
  assert.ok(pin);
  assert.equal(act(s, { g: 'block', b: String(pin.id) }).state, s, 'never picked');
  for (const d of ['up', 'down', 'left', 'right']) assert.equal(canMove(s.blocks, pin.id, d, s), false);
  const zh = html(s, 'zh');
  assert.match(zh, /is-fix[^>]*disabled/);
  assert.match(zh, /<span class="g-huarong-tag">祁长松<\/span>/);
  assert.match(zh, /祁长松挪不动，绕过去。/);
  assert.match(html(s, 'en'), /Qi Changsong never moves: go round\./);
  // Q/E skip it
  const seen = new Set();
  for (let n = 0; n < 30; n++) { s = act(s, { g: 'cycle', step: 1 }).state; seen.add(s.sel); }
  assert.ok(!seen.has(pin.id));
});

test('the door moved: 小满 out at the top (or a side), the tag and the gap there; the bottom no longer lets him out', () => {
  const free = 'A..C.YYD.YYEFGHIJKLM'; // 小满 at (1,1), the two cells above him empty
  const up = newGame('door', 1, { lv: 'x', grid: free, door: 'up' });
  assert.equal(up.door, 'up');
  const won = act(act(up, { g: 'block', b: '0' }).state, { g: 'move', dir: 'up' });
  assert.equal(won.won, true, 'one step up and out');
  const zh = html(up, 'zh');
  assert.match(zh, /class="g-huarong door-up/);
  assert.match(zh, /data-mark="▲"/);
  assert.match(zh, /这回出口在上方。/);
  const down = newGame('door', 1, { lv: 'x', grid: free });
  assert.equal(down.door, undefined, 'a classic board carries no door');
  assert.equal(act(act(down, { g: 'block', b: '0' }).state, { g: 'move', dir: 'up' }).won, false);
  assert.match(html(newGame('door', 1, { lv: 'x', grid: free, door: 'left' }), 'zh'), /door-left[\s\S]*data-mark="◀"/);
  assert.match(html(newGame('door', 1, { lv: 'x', grid: free, door: 'right' }), 'en'), /The way out is at the right this time\./);
  assert.equal(newGame('door', 1, { lv: 'x', grid: free, door: 'sideways' }).door, undefined, 'an unknown door is the bottom');
});

test('two to bring out: he leaves by the mouth and the board says so; 小满 at the door wins only after him', () => {
  // Z (a 1×1) right above the bottom mouth; 小满 straight above the door's square
  let s = newGame('two', 1, { lv: 'x', grid: 'AYYBCYYDEF.GH.ZIJKLM', labels: { two: { zh: '孙二狗', en: 'Sun Ergou' } } });
  const z = s.blocks.find((b) => b.two);
  assert.match(html(s, 'zh'), /先送孙二狗出口，小满再走。/);
  // 小満 above the door's square, he in the corner below: 小满 at the door with him still in is not out
  const grid = ['....', '....', '.YY.', '.YY.', 'Z...'].join('');
  let st = newGame('two', 1, { lv: 'x', grid, labels: { two: { zh: '孙二狗', en: 'Sun Ergou' } } });
  const first = act(act(st, { g: 'block', b: '0' }).state, { g: 'move', dir: 'down' });
  assert.equal(first.won, false, 'not out before him');
  assert.equal(first.state.blocks[0].y, 3);
  // he steps into the mouth: gone, nothing picked, the board says so; then 小满 goes
  st = act(act(st, { g: 'block', b: '1' }).state, { g: 'move', dir: 'right' }).state;
  assert.equal(st.blocks.some((b) => b.two), false, 'out by the mouth');
  assert.equal(st.sel, null);
  assert.match(html(st, 'zh'), /孙二狗出去了，该小满了。/);
  assert.match(html(st, 'en'), /Sun Ergou is out\. Now Xiaoman\./);
  const w = act(act(st, { g: 'block', b: '0' }).state, { g: 'move', dir: 'down' });
  assert.equal(w.won, true);
  // moveOf alone: a person not on the mouth stays
  assert.equal(moveOf([{ id: 0, t: 'k', x: 1, y: 0 }, { id: 1, t: 's', x: 0, y: 3, two: true }], 1, 'right', {}).some((x) => x.two), true, 'in the square, not on the mouth');
});

test('ice: a pushed block slides on until it meets something, one move; 问询 says so', () => {
  let s = newGame('ice', 1, { lv: 'x', grid: 'AYY.BYY.............', ice: true });
  s = act(act(s, { g: 'block', b: '0' }).state, { g: 'move', dir: 'down' }).state;
  assert.equal(s.moves, 1);
  assert.equal(s.blocks.find((b) => b.t === 'k').y, 3, 'slid to the floor in one move');
  assert.equal(s.won, true, 'and at the door');
  const t = newGame('ice', 1, { lv: 'x', grid: 'DH..DYYIBYYABGCAEECF', ice: true });
  assert.match(html(t, 'zh'), /class="g-huarong-board is-ice"/);
  assert.match(html(t, 'zh'), /冰面：一推滑到底，撞上才停。/);
  const asked = act(act(t, { g: 'hint' }).state, { g: 'hint' }).state;
  assert.match(html(asked, 'zh'), /一滑到底/);
});

test('the beam: it moves only while 小满 stands against it; the tag says when it can be lifted', () => {
  // X (a 1×2 beam) at (3,0); 小满 at (0,0) — apart, then beside it
  const apart = [{ id: 0, t: 'k', x: 0, y: 0 }, { id: 1, t: 'v', x: 3, y: 0, beam: true }];
  assert.equal(canMove(apart, 1, 'down'), false, 'alone it is too heavy');
  const beside = moveOf(apart, 0, 'right', {});
  assert.equal(canMove(beside, 1, 'down'), true, 'with 小满 against it, it lifts');
  let s = newGame('beam', 1, { lv: 'x', grid: 'YY.XYY.X............' });
  assert.doesNotMatch(html(s, 'zh'), /is-free/);
  assert.match(html(s, 'zh'), /<span class="g-huarong-tag">断梁<\/span>/);
  assert.match(html(s, 'zh'), /断梁要小满挨着才撑得动。/);
  s = act(act(s, { g: 'block', b: '0' }).state, { g: 'move', dir: 'right' }).state;
  assert.match(html(s, 'zh'), /is-beam is-free/);
  assert.match(html(s, 'zh'), /撑得动/);
});

/* ── 撑梁 (`lift`): 古九 瓦砾 back on the main line (Hanli 2026-12-13 「华容道那几个都按你建议」, row 9VUVBzQd9P; review § 4.1 · § 6.1) ──
   The 2×2 X is the broken beam on 老胡 (九:393–397): it never slides; once nothing but 小满 touches it and 小满 stands flush against
   one whole side, 小满 pushed into it props it up — off the board, the win, always the last move. */
const waliLevel = async () => ladderOf(await registry()).find((l) => l.id === 'wali');

test('撑梁: the beam never slides; it lifts only with 小满 flush against it and nothing else touching it', () => {
  const R = { lift: true };
  // 小满 flush above the beam in the bottom-left corner; a tile beside the beam pins it
  const pinned = [{ id: 0, t: 'k', x: 0, y: 1 }, { id: 1, t: 'k', x: 0, y: 3, beam: true }, { id: 2, t: 's', x: 2, y: 3 }];
  for (const dir of ['up', 'down', 'left', 'right']) assert.equal(canMove(pinned, 1, dir, R), false, `the beam never slides ${dir}`);
  assert.equal(liftable(pinned, pinned[1]), false, 'rubble against it: it will not lift');
  assert.equal(moveOf(pinned, 0, 'down', R), null);
  const clear = pinned.filter((b) => b.id !== 2);
  assert.equal(liftable(clear, clear[1]), true);
  const up = moveOf(clear, 0, 'down', R);
  assert.deepEqual(up.map((b) => b.id), [0], 'propped up: the beam leaves the board, 小满 stays');
  assert.equal(isWon(up, R), true);
  assert.equal(isWon(clear, R), false, 'the door plays no part: 小满 anywhere, the beam down, no win');
  // flush means edge to edge: 小满 half over it touches it, and still cannot lift it
  const half = [{ id: 0, t: 'k', x: 1, y: 1 }, { id: 1, t: 'k', x: 0, y: 3, beam: true }];
  assert.equal(liftable(half, half[1]), false);
  // from the side as well
  const side = [{ id: 0, t: 'k', x: 2, y: 3 }, { id: 1, t: 'k', x: 0, y: 3, beam: true }];
  assert.equal(isWon(moveOf(side, 0, 'left', R), R), true);
  // the grid: one 小满, the 2×2 X the beam; its element is `lift`, not the sliding beam's
  assert.equal(okGrid('YYA.YYA.BCDDXXEFXXGH'), true);
  assert.equal(okGrid('YYA.YYA.BCDDEEFGEEHI'), false, 'two 小满 is no board');
  assert.deepEqual(elementsOfLevel({ grid: 'YYA.YYA.BCDDXXEFXXGH', lift: true }), ['lift']);
});

test('瓦砾 (古九): 47 moves, the lift the last — from the pad, the lit 问询 or a tap on the beam; its own words; no par, no stars', async () => {
  const W = await waliLevel();
  assert.equal(W.lift, true);
  const s0 = newGame('wali', 1, { levels: [W] });
  assert.equal(s0.lift, true, 'a story level carries its own rules');
  assert.equal(s0.par, undefined);
  const zh0 = html(s0, 'zh');
  assert.match(zh0, /is-lift/);
  assert.doesNotMatch(zh0, /g-huarong-exit/, 'no door');
  assert.match(zh0, /g-huarong-lift is-beam[^"]*"[^>]*disabled/, 'the beam, pinned under the rubble');
  assert.match(zh0, /<span class="g-huarong-tag">断梁<\/span>/);
  assert.match(zh0, /清开断梁四周，小满贴住它一推，撑起来。/);
  assert.match(zh0, /瓦砾堆底下，伸出一只手来/);
  const path = solveRules(s0.blocks, s0, 0);
  assert.equal(path.length, 47);
  const { s: before } = playPath(s0, path.slice(0, -1));
  const last = path.at(-1), beam = before.blocks.find((b) => b.beam);
  assert.equal(last.id, before.blocks.find(isYou).id, 'the last move is 小满\'s');
  assert.equal(liftable(before.blocks, beam), true);
  const lit = html(act(before, { g: 'block', b: String(last.id) }).state, 'zh');
  assert.match(lit, /is-beam is-free/);
  assert.match(lit, /撑得动/);
  assert.match(lit, new RegExp(`data-g="move" data-dir="${last.dir}">`), 'its arrow is live');
  // the pad
  const { s: end, won } = playPath(s0, path);
  assert.equal(won, true);
  assert.equal(end.moves, 47);
  assert.equal(end.stars, undefined);
  assert.equal(end.blocks.some((b) => b.beam), false);
  assert.match(html(end, 'zh'), /撑住了。47 步。/); // short: ¶30 tells the lift in the book's words, the done line 「梁底下是老胡。」
  // a tap on the beam
  const tapped = act(before, { g: 'block', b: String(beam.id) });
  assert.equal(tapped.won, true);
  assert.equal(tapped.state.moves, 47);
  // 问询: the rule first, then the lit lift
  const asked = act(act(before, { g: 'hint' }).state, { g: 'hint' }).state;
  assert.match(html(asked, 'zh'), /断梁推不动：刨开它四周的瓦砾/);
  assert.match(html(asked, 'zh'), new RegExp(`小满往 ${{ up: '↑', down: '↓', left: '←', right: '→' }[last.dir]} 一推，撑起断梁。`));
});

test('瓦砾: the human-like bot digs it out; a hand that never plays never wins', async () => {
  const { bot } = await import('../scripts/games/bots/huarong.js');
  const { playOnce } = await import('../tools/board-bots.mjs');
  const mod = await import('../scripts/games/huarong.js');
  const W = await waliLevel(), deal = { levels: [W] };
  assert.equal(playOnce(mod, bot, { seed: 'bot-wali', deal }).won, true);
  assert.equal(playOnce(mod, () => null, { seed: 'idle-wali', deal }).won, false);
  // nor pressing 小满 into the beam from the start: pinned under the rubble, nothing moves
  let s = newGame('wali', 1, deal);
  for (const dir of ['up', 'down', 'left', 'right']) s = act(s, { g: 'move', dir }).state;
  assert.equal(s.won, false);
  assert.equal(act(s, { g: 'block', b: String(s.blocks.find((b) => b.beam).id) }).state, s, 'a tap on the pinned beam does nothing');
});

test('the tide: every `tide` moves the water takes a row (two at most); a soaked block is stuck; 小满 under it ends the board, only 重来', () => {
  // the door up; 小满 at the bottom: the water comes for him
  let s = newGame('tide', 1, { lv: 'x', grid: 'A.B.CDEFGHIJ.YY..YY.', door: 'up', tide: 2, par: 30 });
  // one line under the board: the countdown carries the rule; the door line goes (the tag shows it), so a phone's height holds the arrows
  assert.match(html(s, 'zh'), /潮水 · 再 2 步涨一行 · 泡水的块不能动/);
  assert.doesNotMatch(html(s, 'zh'), /这回出口在/);
  assert.match(html({ ...s, moves: 4 }, 'zh'), /潮水涨满了 · 泡水的块不能动/);
  assert.match(html(s, 'zh'), /g-huarong-water is-next/);
  const a = s.blocks.find((b) => b.y === 0 && b.x === 0);
  s = act(act(s, { g: 'block', b: String(a.id) }).state, { g: 'move', dir: 'right' }).state;
  s = act(act(s, { g: 'block', b: String(a.id) }).state, { g: 'move', dir: 'left' }).state;
  assert.equal(s.moves, 2);
  assert.equal(s.out, true, '小满 in the bottom row when the water came');
  assert.equal(s.sunk, true);
  assert.match(html(s, 'zh'), /小满泡在水里了。重来一局。/);
  assert.equal(act(s, { g: 'hint' }).state, s);
  const again = act(s, { g: 'restart' }).state;
  assert.equal(again.out, undefined);
  assert.equal(again.sunk, undefined);
  assert.equal(again.moves, 0);
  // a soaked block is stuck, the water rows cannot be entered, and the tide stops at TIDE_ROWS
  const bl = [{ id: 0, t: 'k', x: 1, y: 0 }, { id: 1, t: 's', x: 0, y: 4 }, { id: 2, t: 's', x: 3, y: 2 }];
  assert.equal(canMove(bl, 1, 'up', { tide: 3 }, 3), false, 'soaked');
  assert.equal(canMove(bl, 2, 'down', { tide: 3 }, 6), false, 'into the water (two rows after six moves)');
  assert.equal(canMove(bl, 2, 'down', { tide: 3 }, 2), true, 'before it rose');
  assert.equal(floodOf({ tide: 1 }, 99), TIDE_ROWS, 'the tide stops');
  assert.equal(canMove(bl, 2, 'down', { tide: 1 }, 99), false);
  assert.equal(canMove(bl, 0, 'down', { tide: 1 }, 99), true, 'row 2 stays dry');
});

// 小成 rises (phase 2; the review § 2.2's measure): a save new to 小成, the story's boards won, a 华容道 place each day won — its own
// phase's levels climb 17 → 29 and no move count holds more than four days running (phase 1 dealt 17 nine days, 18 eight, 19 twelve).
test('小成 rises: day by day the place climbs 17 → 29, no move count more than four days running', async () => {
  const { loadContent } = await import('../scripts/content.mjs');
  const { newState, phaseAt, phaseScale } = await import('../scripts/state.mjs');
  const { levelFor, scenePhase, seriesWon, storyBoards } = await import('../scripts/rules/series.mjs');
  const content = loadContent(), scale = phaseScale(content), NOW = new Date(2026, 11, 6, 10), P = scale.findIndex((p) => p.id === 'qi-xiao');
  const spine = [];
  for (const c of Object.values(content.chapters)) for (const id of Object.keys(c.scenes ?? {})) if (scenePhase(content, id) >= 0) spine.push({ id, chapter: c.id, phase: scenePhase(content, id) });
  const i = spine.map((x) => x.phase).lastIndexOf(P), done = spine.slice(0, i).map((x) => x.id);
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier), step = tier.thresholds.findIndex((_, k) => phaseAt(content, tier.id, k) === P);
  const s = { ...newState(content, 'zh', NOW), tier: tier.id, step, chapter: spine[i].chapter, scene: spine[i].id, done_scenes: done, seed: 'rises', tasks: {} };
  for (const b of storyBoards(content, 'huarong')) if (done.includes(b.scene)) s.tasks[b.task] = { status: 'done', period: 'once' };
  const place = content.tasks.tasks.find((t) => t.id === 'huarong'), own = content.games.series.huarong.levels.filter((l) => l.grade === 'qi-xiao');
  const days = [];
  for (let d = 0; d < own.length; d++) {
    const now = new Date(2026, 11, 10 + d), L = levelFor(content, s, 'huarong', { place: place.id, now });
    days.push(L.score);
    seriesWon(s, content, structuredClone(s), place, now);
  }
  assert.deepEqual(days, [...days].sort((a, b) => a - b), `climbs: ${days.join(' ')}`);
  assert.equal(days[0], 17);
  assert.equal(days.at(-1), 29);
  let run = 1;
  for (let d = 1; d < days.length; d++) { run = days[d] === days[d - 1] ? run + 1 : 1; assert.ok(run <= 4, `${days[d]} ${run} days running: ${days.join(' ')}`); }
});

// The dealer's floor (Hanli 2026-12-13 「华容道那几个都按你建议」, row 9VUVBzQd9P; review § 2.3 往回走 · § 6.3; rules/series.mjs
// storyFloor · windowLo): a 小成 player who has played 小成's 23 is dealt 零's 10–16 boards no more once he has won 口子 — the
// window starts at the highest story board he has won, never past his own phase; before 口子 is won, the window is as before.
test('the dealer\'s floor: past 小成\'s own 23, a player who won 口子 is never dealt 零 again; before it, he is', async () => {
  const { loadContent } = await import('../scripts/content.mjs');
  const { newState, phaseAt, phaseScale } = await import('../scripts/state.mjs');
  const { levelFor, windowOf, storyFloor, seriesWon } = await import('../scripts/rules/series.mjs');
  const content = loadContent(), scale = phaseScale(content), NOW = new Date(2026, 11, 6, 10), P = scale.findIndex((p) => p.id === 'qi-xiao');
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier), step = tier.thresholds.findIndex((_, k) => phaseAt(content, tier.id, k) === P);
  const base = { ...newState(content, 'zh', NOW), tier: tier.id, step, seed: 'floor', tasks: {} };
  const own = content.games.series.huarong.levels.filter((l) => l.grade === 'qi-xiao').map((l) => l.id);
  const played = { ...base, series: { huarong: { seen: own } } };
  const won = { ...played, tasks: { 'gate-crowd': { status: 'done', period: 'once' }, 'kouzi-crowd': { status: 'done', period: 'once' } } };
  assert.equal(storyFloor(content, played, 'huarong'), -1);
  assert.equal(storyFloor(content, won, 'huarong'), P, '口子 is 小成');
  assert.ok(windowOf(content, played, 'huarong').levels.some((l) => l.grade === 'qi-zero'), 'before 口子: the window holds 零');
  assert.ok(windowOf(content, won, 'huarong').levels.every((l) => l.grade === 'qi-xiao'), 'after 口子: 小成 alone');
  const place = content.tasks.tasks.find((t) => t.id === 'huarong');
  for (let d = 0; d < 10; d++) {
    const now = new Date(2026, 11, 10 + d), L = levelFor(content, won, 'huarong', { place: place.id, now });
    assert.equal(L.grade, 'qi-xiao', `day ${d}: ${L.id}`);
    seriesWon(won, content, structuredClone(won), place, now);
  }
  // 瓦砾 (筑基小成) won by a 小成 player behind the cap: the floor stops at his own phase, never above it
  const ahead = { ...won, tasks: { ...won.tasks, 'tower-wali': { status: 'done', period: 'once' } } };
  assert.equal(windowOf(content, ahead, 'huarong').lo, P);
  assert.ok(windowOf(content, ahead, 'huarong').levels.length > 0);
});
