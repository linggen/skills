import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { LINT } from '../tools/playbot/lint.mjs';

// Just the DOM surface used by the lint; no Playwright dependency in check.sh.
const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const defaults = {
  display: 'block', visibility: 'visible', opacity: '1', position: 'static',
  overflowX: 'visible', overflowY: 'visible', pointerEvents: 'auto',
  backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none',
  borderTopWidth: '0px', borderTopStyle: 'none', borderTopColor: 'rgb(0, 0, 0)',
};
function lint(paint = [], backdrop = false, extra = [], opts = {}) {
  const html = {};
  const element = (rect, style, textContent = '', children = []) => ({
    rect, style: {}, computed: { ...defaults, ...style }, textContent, children, childNodes: children,
    getClientRects: () => [rect], getBoundingClientRect: () => rect, closest: () => null,
    contains(e) { return e === this; },
  });
  const controls = [element(box(10, 100, 50, 20), {}, 'Above'), element(box(10, 280, 50, 20), {}, 'Below')];
  const marks = paint.map((style, i) => element(box(40 + i * 50, 178, 44, 44), style));
  const rank = element(box(0, 120, 430, 160), {}, '', marks);
  const paper = element(box(0, 0, 430, 932), { backgroundColor: 'rgb(240, 230, 220)' });
  const all = [rank, ...marks, ...controls, ...(backdrop ? [paper] : []), ...extra];
  const body = {
    parentElement: html,
    querySelectorAll: (sel) => sel === '*' || sel === 'body *' ? all : sel.startsWith('button,') ? controls : sel === '[role=tablist]' ? all.filter((e) => e.tablist) : sel === '.ptile' ? all.filter((e) => e.isTile) : sel === '.battle .brank' ? all.filter((e) => e.isRank) : sel === '.tray' ? all.filter((e) => e.isTray) : sel === '.battle' ? all.filter((e) => e.isBoard) : [],
  };
  for (const e of all) e.parentElement = marks.includes(e) ? rank : body;
  for (const e of extra) e.matches = (sel) => e.selectors?.some((x) => sel.split(',').map((y) => y.trim()).includes(x)) ?? false;
  return JSON.parse(runInNewContext(`JSON.stringify((${LINT})(${JSON.stringify(opts)}))`, {
    innerWidth: 430, innerHeight: 932, NodeFilter: { SHOW_TEXT: 4 },
    DOMRect: class { constructor(left, top, width, height) { Object.assign(this, box(left, top, width, height)); } },
    getComputedStyle: (e) => e.computed ?? defaults,
    document: {
      body, documentElement: html, querySelectorAll: body.querySelectorAll, querySelector: (sel) => (sel === '.battle' ? all.find((e) => e.isBoard) ?? null : null),
      createTreeWalker: () => ({ nextNode: () => null }),
      createRange: () => { let node; return { selectNodeContents(n) { node = n; }, getClientRects: () => (node?.rect ? [node.rect] : []) }; },
      elementFromPoint: (_x, y) => controls.find(({ rect }) => y >= rect.top && y < rect.bottom),
    },
  }));
}

test('a bag mark crossing name text is a hard finding, but a mark on the picture is not', () => {
  const tile = (markTop) => {
    const name = { rect: box(20, 200, 40, 16), textContent: '聚气丹' };
    const mark = { rect: box(50, markTop, 18, 2), textContent: '' };
    for (const e of [name, mark]) Object.assign(e, { computed: { ...defaults }, getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; } });
    return { isTile: true, rect: box(10, 100, 80, 130), computed: { ...defaults }, textContent: '聚气丹', tagName: 'BUTTON', dataset: {}, getAttribute: () => 'ptile',
      getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; }, closest: () => null,
      querySelector: (sel) => sel === '.pname' ? name : null, querySelectorAll: () => [mark] };
  };
  assert.equal(lint([], false, [tile(205)]).fails.filter((f) => f.why === 'tile-mark-overlap').length, 1);
  assert.equal(lint([], false, [tile(180)]).fails.filter((f) => f.why === 'tile-mark-overlap').length, 0);
});

const frame = { borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'rgb(110, 100, 90)' };
const gap = [{ why: 'blank-band', top: 120, height: 160 }];
test('CSS-painted empty rank slots count as drawn without becoming hard-check items', () => {
  const slot = { ...frame, backgroundImage: 'radial-gradient(white, transparent)', pointerEvents: 'none' };
  assert.deepEqual(lint([slot, slot, slot, slot]), { fails: [], warns: [], checked: 2 });
});

test('a textless border, solid fill, or gradient can each break a blank band', () => {
  for (const style of [frame, { backgroundColor: 'rgb(110, 100, 90)' }, { backgroundImage: 'linear-gradient(white, black)' }]) {
    assert.deepEqual(lint([style]).warns, []);
  }
});

test('a truly empty stretch still warns, even on painted paper', () => {
  assert.deepEqual(lint().warns, gap);
  assert.deepEqual(lint([{}, { ...frame, borderTopColor: 'rgba(0, 0, 0, 0)' }, { ...frame, visibility: 'hidden' }], true).warns, gap);
});

// Words cut by an ellipsis or a line clamp (the gate, 2026-11-19: 「还有：…」 at 375): hard, except a clamp on the declared
// summary list, which is a soft `summary-clamp` — the owner's to rule on, never silenced, never hard.
const cut = (style, selectors, scroll = { scrollWidth: 100, clientWidth: 100, scrollHeight: 40, clientHeight: 20 }) => {
  const e = {
    rect: box(10, 400, 100, 20), style: {}, computed: { ...defaults, overflowX: 'hidden', overflowY: 'hidden', ...style }, textContent: '那里灵机正盛，赶到便可收下，过时不候。',
    children: [], childNodes: [], selectors, ...scroll, tagName: 'DIV', dataset: {}, getAttribute: () => 'small tpay', innerText: '那里灵机正盛，赶到便可收下，过时不候。',
    getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; }, closest: () => null, contains(x) { return x === this; },
  };
  return e;
};
test('words cut by text-overflow ellipsis are a hard ellipsis-cut', () => {
  const r = lint([], false, [cut({ textOverflow: 'ellipsis' }, [], { scrollWidth: 140, clientWidth: 100, scrollHeight: 20, clientHeight: 20 })]);
  assert.equal(r.fails.filter((f) => f.why === 'ellipsis-cut').length, 1);
  assert.equal(r.fails.find((f) => f.why === 'ellipsis-cut').by, 'text-overflow');
});
test('words an ellipsis box holds whole are no finding', () => {
  const r = lint([], false, [cut({ textOverflow: 'ellipsis' }, [], { scrollWidth: 100, clientWidth: 100, scrollHeight: 20, clientHeight: 20 })]);
  assert.deepEqual(r.fails, []);
});
test('a line clamp that hides lines is hard unless it is on the declared summary list', () => {
  const clamp = { webkitLineClamp: '2' };
  const hard = lint([], false, [cut(clamp, [])]);
  assert.equal(hard.fails.filter((f) => f.why === 'ellipsis-cut').length, 1);
  assert.deepEqual(hard.warns.filter((w) => w.why === 'summary-clamp'), []);
  const soft = lint([], false, [cut(clamp, ['#tray .card.task.agenda .tpay'])]);
  assert.deepEqual(soft.fails, []);
  const w = soft.warns.find((x) => x.why === 'summary-clamp');
  assert.ok(w && /事 list/.test(w.reason) && /灵机正盛/.test(w.text), 'a soft summary-clamp with its reason and the text');
});
test('a declared summary clamp that cuts by text-overflow is still hard', () => {
  const r = lint([], false, [cut({ textOverflow: 'ellipsis' }, ['#tray .card.task.agenda .tpay'], { scrollWidth: 140, clientWidth: 100, scrollHeight: 20, clientHeight: 20 })]);
  assert.equal(r.fails.filter((f) => f.why === 'ellipsis-cut').length, 1);
});

// A tab row is read whole (the gate, 2026-11-19 at 375: the bag's 「剧情 13」 read 「剧情 1」): a `role=tablist` that clips and has
// a tab past its edge is a hard tab-cut; a swiped row (no tablist role) and a tab row that wraps are not.
const tabRow = (overflowX, tabs) => {
  const row = { rect: box(14, 650, 347, 36), computed: { ...defaults, overflowX }, textContent: '', tablist: true, tagName: 'DIV', dataset: {}, getAttribute: () => 'ptabs', innerText: '',
    getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; }, closest: () => null, contains: () => false, childNodes: [] };
  row.children = tabs.map(([left, width]) => ({ rect: box(left, 652, width, 30), computed: { ...defaults }, textContent: '剧情 13', tagName: 'BUTTON', dataset: {}, getAttribute: () => 'ptab', innerText: '剧情 13',
    getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; }, closest: () => null, contains: () => false, childNodes: [], parentElement: row }));
  row.parentElement = null;
  return row;
};
test('a tab row that clips with a tab past its edge is a hard tab-cut', () => {
  const r = lint([], false, [tabRow('auto', [[16, 60], [320, 63]])]);
  const cut = r.fails.filter((f) => f.why === 'tab-cut');
  assert.equal(cut.length, 1);
  assert.equal(cut[0].shown, 0.65);
});
test('a tab row whose tabs all lie inside it is quiet', () => {
  assert.deepEqual(lint([], false, [tabRow('auto', [[16, 60], [80, 63]])]).fails.filter((f) => f.why === 'tab-cut'), []);
  assert.deepEqual(lint([], false, [tabRow('visible', [[16, 60], [320, 63]])]).fails.filter((f) => f.why === 'tab-cut'), []);
});

// A field card whole (the gate, 2026-11-19 at 1280×820, the beast's two-line banner up: both rank rows ~30 px, 土墙's name gone,
// its status under its cost gem): a body under the floor is a hard rank-too-short, two of its parts crossing a hard
// field-card-overlap — and only on `.brank > .bminion`, never the fanned hand.
const rankWith = (height) => {
  const mk = (rect, extra = {}) => ({ rect, computed: { ...defaults }, textContent: 'x', tagName: 'DIV', dataset: {}, getAttribute: () => 'bminion', innerText: 'x', childNodes: [],
    getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; }, closest: () => null, contains: () => false, ...extra });
  const parts = { '.bname': mk(box(300, 420 + height - 48, 60, 17)), small: mk(box(302, 424, 50, 12)), '.batk': mk(box(302, 420 + height - 26, 24, 24)), '.bhp': mk(box(346, 420 + height - 26, 24, 24)) };
  const body = mk(box(300, 420, 80, height), { querySelector: (sel) => parts[sel] ?? null, querySelectorAll: () => [] });
  const rank = mk(box(0, 416, 430, height + 4), { isRank: true, querySelectorAll: (sel) => (sel.includes('.bminion:not(.empty)') ? [body] : []) });
  body.parentElement = rank; rank.parentElement = null;
  return rank;
};
test('a body on a rank under the floor is a hard rank-too-short; a whole one is quiet', () => {
  assert.equal(lint([], false, [rankWith(30)]).fails.filter((f) => f.why === 'rank-too-short').length, 1);
  assert.deepEqual(lint([], false, [rankWith(90)]).fails.filter((f) => f.why === 'rank-too-short'), []);
});
test('two parts of one field card crossing is a hard field-card-overlap (the status under the cost gem), not at a whole height', () => {
  assert.ok(lint([], false, [rankWith(30)]).fails.some((f) => f.why === 'field-card-overlap'));
  assert.deepEqual(lint([], false, [rankWith(90)]).fails.filter((f) => f.why === 'field-card-overlap'), []);
});

// The board's parts never lie over each other (the gate, 2026-11-19 at 375×812, the 杀招 banner and the hint up, four cards on our
// rank: the field's track was lower than its two rank rows and our rank slid over the player's row): any two of the head, the
// beast's side, the banner, the two rank rows, the seam, the player's row and the dock that cross by more than a hair are a hard
// `board-overlap` — at any size. The fanned hand is inside the dock, never a part of its own.
const boardWith = (tops, sels = {}) => {
  const mk = (rect) => ({ rect, computed: { ...defaults }, textContent: '', tagName: 'DIV', dataset: {}, getAttribute: () => '', innerText: '', childNodes: [],
    getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; }, closest: () => null, contains: () => false });
  const parts = Object.fromEntries(Object.entries(tops).map(([sel, [top, height]]) => [sel, mk(box(8, top, 359, height))]));
  const board = mk(box(0, 100, 375, 640));
  Object.assign(board, { isBoard: true, classList: { contains: () => false }, querySelector: (sel) => parts[sel.replace(':scope > ', '')] ?? null, querySelectorAll: () => [] });
  return Object.assign(board, sels);
};
const PARTS = { '.btop': [100, 30], '.bside.foe': [134, 66], '.bomen': [204, 34], '.bfield > .brank:first-child': [242, 70], '.bfield > .bseam': [316, 40],
  '.bfield > .brank:last-child': [360, 70], '.bside.you': [434, 110], '.bdock': [548, 190] };
test('two board parts that cross are a hard board-overlap (our rank over the player\'s row), at any size', () => {
  const r = lint([], false, [boardWith({ ...PARTS, '.bfield > .brank:last-child': [388, 70] })]);
  const f = r.fails.filter((x) => x.why === 'board-overlap');
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].parts, ['our-rank', 'you']);
  assert.deepEqual(f[0].overlap, [359, 24]);
});
test('a banner over the beast\'s rank row, and a rank row over the seam, are board-overlaps too', () => {
  const r = lint([], false, [boardWith({ ...PARTS, '.bomen': [204, 60], '.bfield > .brank:last-child': [330, 70] })]);
  const pairs = r.fails.filter((x) => x.why === 'board-overlap').map((x) => x.parts.join('+')).sort();
  assert.deepEqual(pairs, ['banner+their-rank', 'seam+our-rank']);
});
test('a board whose parts only touch or cross by a hair is quiet', () => {
  assert.deepEqual(lint([], false, [boardWith(PARTS)]).fails.filter((x) => x.why === 'board-overlap'), []);
  assert.deepEqual(lint([], false, [boardWith({ ...PARTS, '.bfield > .brank:last-child': [354, 70] })]).fails.filter((x) => x.why === 'board-overlap'), []);
});
test('the bot scopes a fight\'s shots to `.battle` itself: the board is then the root, and its overlap is still seen', () => {
  const board = boardWith({ ...PARTS, '.bfield > .brank:last-child': [388, 70] }, { selectors: ['.battle'] });
  const r = lint([], false, [board], { scope: '.battle' });
  assert.deepEqual(r.fails.filter((x) => x.why === 'board-overlap').map((x) => x.parts), [['our-rank', 'you']]);
});

// The tray whole (the gate, 2026-11-25 at 375: 「去沉鼎观 · 药园」 cut by the tray's height cap): a tray card's button past the tray's
// bottom edge is a hard tray-cut; one inside it is quiet.
const trayWith = (buttonTop) => {
  const mk = (rect, extra = {}) => ({ rect, computed: { ...defaults }, textContent: '去沉鼎观 · 药园', tagName: 'BUTTON', dataset: {}, getAttribute: () => 'act', innerText: '去沉鼎观 · 药园', childNodes: [],
    getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; }, closest: () => null, contains: () => false, ...extra });
  const button = mk(box(180, buttonTop, 120, 27));
  const tray = mk(box(0, 646, 375, 132), { isTray: true, tagName: 'DIV', textContent: '', querySelectorAll: (sel) => (sel === 'button, .act' ? [button] : []) });
  button.parentElement = tray; tray.parentElement = null;
  return [tray, button];
};
test('a tray card button past the tray\'s bottom edge is a hard tray-cut', () => {
  const cut = lint([], false, trayWith(758)).fails.filter((f) => f.why === 'tray-cut');
  assert.equal(cut.length, 1);
  assert.equal(cut[0].shown, 0.74);
});
test('a tray card button inside the tray is quiet', () => {
  assert.deepEqual(lint([], false, trayWith(700)).fails.filter((f) => f.why === 'tray-cut'), []);
});

// The played-out hand's empty seat is a painted card with words in it, drawn whole (Hanli 11-22): it breaks a blank band; a box
// of words and paint that is not on the declared list does not.
const seat = (selectors) => ({ rect: box(10, 120, 100, 160), style: {}, computed: { ...defaults, ...frame }, textContent: '手牌已出完', children: [], childNodes: [], selectors, tagName: 'DIV', dataset: {}, getAttribute: () => 'bhandempty', innerText: '手牌已出完',
  getClientRects() { return [this.rect]; }, getBoundingClientRect() { return this.rect; }, closest: () => null, contains(x) { return x === this; } });
test('the empty hand seat, painted with words, breaks a blank band', () => {
  assert.deepEqual(lint([], false, [seat(['.battle .bhandempty'])]).warns, []);
  assert.deepEqual(lint([], false, [seat([])]).warns, gap);
});
