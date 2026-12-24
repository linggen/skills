// The helper's UX (Hanli 10-21: 「有结印要告诉玩家啊」, 「结印要有个框提示手势的」): the lead card's line where a camera is,
// the button wearing the next move's gesture, a bubble pointing at it the first time per level, the gesture frame drawn
// as the right hand. games/jieyin/helper.js (shared: 守墙关 · 守家 · 撒豆布阵).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leadLine, offerSeals } from '../scripts/games/jieyin/helper.js';
import { leadWith } from '../scripts/games/jieyin/lead.js';
import { iconSvg, posesOf } from '../scripts/games/jieyin/pose.js';
import { loadContent } from '../scripts/content.mjs';
import { lockedOf, newState, sealsAllowed } from '../scripts/state.mjs';
import { arcadeSealsDeal, withArcade } from '../scripts/arcade-board.js';
import { drawerLook } from '../scripts/rules/drawer.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { TO_WAIMEN, walk } from './prologue.mjs';
import { offerJieyin as offerBeans } from '../scripts/games/sadoushou.js';
import { offerJieyin as offerWall } from '../scripts/games/shouqiang.js';
import { offerJieyin as offerHome } from '../scripts/games/shoulu.js';

const kit = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/jieyin.json', import.meta.url), 'utf8'));

function el(tag = 'div', ownerDocument = null) {
  const kids = new Map();
  const o = {
    tag, ownerDocument, hidden: false, dataset: {}, style: { setProperty() {} }, textContent: '', innerHTML: '', listeners: {},
    classList: { set: new Set(), toggle(c, on) { on ? this.set.add(c) : this.set.delete(c); }, add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); }, contains(c) { return this.set.has(c); } },
    setAttribute() {}, remove() { o.removed = true; }, kids: [], append(...xs) { o.kids.push(...xs); },
    addEventListener(t, f) { (o.listeners[t] ??= []).push(f); }, fire(t) { for (const f of o.listeners[t] ?? []) f({ stopPropagation() {} }); },
    querySelector(s) { if (!kids.has(s)) kids.set(s, el('div', o.ownerDocument)); return kids.get(s); }, querySelectorAll: () => [],
  };
  return o;
}
function page() {
  const frames = [];
  const doc = { hidden: false, head: { append() {} }, querySelector: () => null, createElement: (t) => el(t, doc), addEventListener() {}, removeEventListener() {} };
  let now = 0;
  const win = { performance: { now: () => now }, requestAnimationFrame: (f) => frames.push(f), cancelAnimationFrame() { frames.length = 0; } };
  doc.defaultView = win;
  const host = el('div', doc);
  host.appended = [];
  host.append = (...xs) => host.appended.push(...xs);
  const frame = async (n = 1) => { for (let i = 0; i < n; i += 1) { now += 16; frames.splice(0).forEach((x) => x()); await Promise.resolve(); } };
  return { host, frame };
}
const withFetch = async (fn) => {
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL(String(u)), 'utf8')) });
  try { return await fn(); } finally { globalThis.fetch = real; }
};
const eyeOf = () => ({ start: async () => {}, pause() {}, close() {}, setFps() {} });
const memStore = (v = null) => { const s = { v, get: () => s.v, set: (x) => { s.v = x; } }; return s; };
function camLog() {
  const log = [];
  return { log, make: () => ({ start: async () => { log.push('start'); }, pause: () => log.push('pause'), close: () => log.push('close'), setFps: (n) => log.push(`fps ${n}`) }) };
}

test('story deals carry the cultivation gate to all three hosts', async () => {
  const content = loadContent(), now = new Date('2026-12-15T12:00:00Z');
  const start = newState(content, 'zh', now), before = { ...start, scene: '00-zaotai' };
  const after = walk(start, TO_WAIMEN, content, now);
  assert.ok(lockedOf(content, before).includes('cultivation'));
  assert.ok(!lockedOf(content, after).includes('cultivation'));
  const task = content.tasks.tasks.find((t) => t.id === 'masan-zaotai');
  const game = { jieyinState: () => ({ on: true, ready: true }), jieyin: () => true, paused: () => false, picking: () => false, say() {} };
  const box = { ownerDocument: { defaultView: {} } };
  for (const [id, offer] of [['sadoushou', offerBeans], ['shouqiang', offerWall], ['shoulu', offerHome]]) {
    for (const [state, expected] of [[before, false], [after, true]]) {
      const deal = dealOf(content, { ...task, game: id }, state, now).deal;
      assert.equal(deal.sealsAllowed, expected, id);
      let got;
      const opts = { lang: 'zh', game, allowed: deal.sealsAllowed, now: () => ({}), load: async () => ({ offerSeals: async (o) => { got = o; return null; } }) };
      const cfg = id === 'sadoushou' ? { jieyin: { moves: [{ id: 'feijian' }] } } : id === 'shouqiang' ? { jieyin: { moves: [{ id: 'feijian' }], cast: 'feijian' } } : { moves: [{ id: 'feijian' }], cast: 'feijian' };
      await offer(cfg, box, opts);
      assert.equal(got?.allowed, expected ? true : undefined, id);
    }
  }
});

test('drawer and atlas take the same save gate, including an already open drawer round', () => {
  const content = loadContent(), now = new Date('2026-12-15T12:00:00Z');
  const start = newState(content, 'zh', now);
  const after = walk(start, TO_WAIMEN, content, now);
  for (const [state, expected] of [[{ ...start, scene: '00-zaotai' }, false], [after, true]]) {
    const s = { ...state, drawer: { seq: 0, round: { id: 'story:masan-zaotai', rid: 'r0', kind: 'story', task: 'masan-zaotai', cost: 0 } } };
    assert.equal(drawerLook(content, s, now).round.open.arg, 'masan-zaotai');
    assert.equal(dealOf(content, content.tasks.tasks.find(t => t.id === 'masan-zaotai'), s, now).deal.sealsAllowed, expected);
    const answer = { ok: true, sealsAllowed: sealsAllowed(content, s) };
    assert.equal(arcadeSealsDeal({ sealsAllowed: !expected }, answer).sealsAllowed, expected);
    assert.equal(withArcade({ tasks: [], ...answer }, 'sadoushou').tasks[0].deal.sealsAllowed, expected);
  }
  assert.equal(arcadeSealsDeal({}, null).sealsAllowed, false);
});

test('a missing gate answer never inspects the camera', async () => {
  let checked = false;
  const { host } = page();
  assert.equal(await offerSeals({ host, moves: ['feijian'], available: async () => { checked = true; return false; } }), null);
  assert.equal(checked, false);
  for (const offer of [offerBeans, offerWall, offerHome]) {
    let loaded = false;
    assert.equal(await offer({}, {}, { load: async () => { loaded = true; } }), null);
    assert.equal(loaded, false);
  }
});

test('a shut story gate refuses the offer before inspecting the camera', async () => {
  const { host } = page();
  let checked = false;
  const h = await offerSeals({ host, allowed: false, moves: ['feijian'], available: async () => { checked = true; return true; } });
  assert.equal(h, null);
  assert.equal(checked, false);
  assert.deepEqual(host.appended, []);
  assert.equal(await leadWith('故事。', Promise.resolve(h), 'boss'), '故事。');
});

test('the lead card\'s line: rest — a 大妖 out; intense — any time; both languages', () => {
  assert.match(leadLine(kit, 'rest', 'zh'), /大妖出场时.*结印/);
  assert.match(leadLine(kit, 'intense', 'zh'), /随时.*结印/);
  assert.match(leadLine(kit, 'rest', 'en'), /camera/);
  assert.equal(leadLine(kit, 'nonsense', 'zh'), leadLine(kit, 'rest', 'zh'));
  assert.equal(leadLine(kit, 'boss', 'zh'), leadLine(kit, 'rest', 'zh'), '守墙关 · 撒豆布阵 `when` read as a pace');
  assert.equal(leadLine(kit, 'always', 'zh'), leadLine(kit, 'intense', 'zh'));
});

test('every host joins it the same way (jieyin/lead.js): after the story\'s lines; none without a handle; never waits long', async () => {
  const h = { lead: (p) => leadLine(kit, p, 'zh') };
  assert.equal(await leadWith('故事。', Promise.resolve(h), 'boss', 'zh'), `故事。\n\n${leadLine(kit, 'rest', 'zh')}`);
  assert.equal(await leadWith('Story.', Promise.resolve({ lead: (p) => leadLine(kit, p, 'en') }), 'waves', 'en'), `Story.\n\n${leadLine(kit, 'intense', 'en')}`);
  assert.equal(await leadWith('故事。', Promise.resolve(null), 'boss'), '故事。', 'no camera: the story alone');
  assert.equal(await leadWith('故事。', null, 'boss'), '故事。', 'a level with no spell');
  assert.equal(await leadWith('故事。', new Promise(() => {}), 'boss', 'zh', 20), '故事。', 'a slow dock never holds the card');
  assert.equal(await leadWith('故事。', Promise.reject(new Error('x')), 'boss'), '故事。');
});

test('the button wears the next move\'s gesture; where the tap is still wanted (prompt, no lead line) a bubble points at it, gone on the tap; the next level the dock opens by itself, its own bubble says so', async () => withFetch(async () => {
  const { host, frame } = page();
  let lv = 'a';
  const h = await offerSeals({ allowed: true, host, moves: ['feijian'], available: async () => true, eyeOf, permission: async () => 'prompt', store: memStore(), level: () => lv, state: () => ({ on: true, ready: true, cool: 0, coolOf: 6 }) });
  const [btn, dock] = host.appended, [callout] = btn.kids, live = dock.kids.find((k) => k.className === 'jyh-callout');
  assert.equal(callout.className, 'jyh-callout', 'the bubble rides on the button (every host, any width)');
  assert.match(btn.innerHTML, /jyh-icon.*<svg class="jy-hand"/s, 'a hand drawn on the button');
  await frame(2);
  assert.equal(callout.hidden, false, 'the bubble points at the button');
  assert.match(callout.innerHTML, /小满.*点这里结印/);
  assert.equal(h.camera, 'off', 'no camera before he knows');
  btn.fire('click');
  await frame(3);
  assert.equal(callout.hidden, true, 'tapped: gone');
  assert.equal(h.camera, 'on');
  assert.equal(live.hidden, false, 'the dock\'s bubble: sealing is live');
  assert.match(live.innerHTML, /小满.*摄像头开着.*剑诀.*×/);
  lv = 'b';
  await frame(2);
  assert.equal(callout.hidden, true, 'the next level: no tap asked');
  assert.equal(h.camera, 'on');
}));

test('the gesture frame draws a one-hand seal as the right hand (the mirror shows a raised right hand so), a two-hand seal as both', () => {
  const xs = (svg) => [...svg.matchAll(/x1="([-\d.]+)"/g)].map((m) => +m[1]);
  const right = iconSvg(kit.seals.jian, 40, { hand: 'right' }), left = iconSvg(kit.seals.jian, 40, { hand: 'left' });
  assert.equal(iconSvg(kit.seals.jian, 40), right, 'a one-hand seal\'s own hand (jieyin.json `hand`) is the right');
  assert.notDeepEqual(xs(right), xs(left), 'mirror images');
  // an open palm: the thumb (its tip the first dot) of the right hand on the drawing's left, the left hand's on its right
  const thumbX = (svg) => +[...svg.matchAll(/<circle cx="([-\d.]+)"/g)][0][1];
  assert.ok(thumbX(iconSvg(kit.seals.zhang, 40, { hand: 'right' })) < thumbX(iconSvg(kit.seals.zhang, 40, { hand: 'left' })));
  assert.equal(iconSvg(kit.seals.lihuo, 40, { hand: 'right' }), iconSvg(kit.seals.lihuo, 40), 'two hands: left on the left, right on the right, as before');
  assert.ok(posesOf(kit.seals.jian).image.length === 1);
});

test('a host may hand its rows (撒豆布阵 · 守家): the dock reads each as its 手势斗法 id and draws the button; 撒豆布阵 hears the cast event (live 10-22: rows went in whole, no button)', async () => withFetch(async () => {
  const sad = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/sadoushou.json', import.meta.url), 'utf8'));
  const { host } = page();
  const { movesOf, jieyinOf } = await import('../scripts/games/sadoushou/core.js'); // the level's moves from the kit's named set (10-22)
  const h = await offerSeals({ allowed: true, host, moves: movesOf(sad, sad.levels[0]), available: async () => true, eyeOf });
  assert.ok(h, 'a handle');
  assert.equal(host.appended[0].className, 'jyh-btn');
  h.close();
  const { offerJieyin } = await import('../scripts/games/sadoushou.js');
  const calls = [];
  let got = null;
  const game = { jieyinState: () => ({ on: true, ready: true }), jieyin: (id, lane) => { calls.push([id, lane]); return true; }, fizzle() {}, paused: () => false, picking: () => false, say() {} };
  await offerJieyin({ ...sad.levels[0], jieyin: jieyinOf(sad, sad.levels[0]) }, { ownerDocument: { defaultView: globalThis } }, { allowed: true, lang: 'zh', game, load: async () => ({ offerSeals: async (o) => { got = o; return null; } }) });
  got.cast({ type: 'cast', move: 'huodan', lane: 'left' });
  assert.deepEqual(calls, [['huodan', 'left']]);
}));

test('while the host is paused (its lead card, the shell\'s bar) nothing shows and the 大妖\'s call waits; then the button, the call and the bubble', async () => withFetch(async () => {
  const { host, frame } = page();
  let still = true;
  const said = [];
  await offerSeals({ allowed: true, host, moves: ['feijian'], available: async () => true, eyeOf, permission: async () => 'prompt', store: memStore(), paused: () => still, call: () => '大妖来了', say: (x) => said.push(x), state: () => ({ on: true, ready: true, cool: 0, coolOf: 6 }) });
  const [btn] = host.appended, [callout] = btn.kids;
  await frame(3);
  assert.equal(btn.hidden, true, 'paused: no button');
  assert.equal(callout.hidden, true, 'no bubble spent under the card');
  assert.deepEqual(said, [], 'no call yet');
  still = false;
  await frame(2);
  assert.equal(btn.hidden, false);
  assert.equal(callout.hidden, false);
  assert.deepEqual(said, ['大妖来了']);
}));

// Hanli 10-22 (第一回): 「小游戏里结印那里, 可以省掉用户点击动作. 默认开摄像头开始结印」 — the dock opens by itself at the
// offer where the camera may be used; the browser's own ask only after the lead line said so; a refusal or his off stays.
const BOSS = { on: true, ready: true, cool: 0, coolOf: 6 }, NONE = { on: false, ready: false, cool: 0, coolOf: 6 };
const auto = async ({ permission, store = memStore(), paused = () => false, st = () => BOSS, lead = false } = {}) => {
  const { host, frame } = page(), eye = camLog();
  const h = await offerSeals({ allowed: true, host, moves: ['feijian'], available: async () => true, eyeOf: eye.make, permission, store, paused, state: st });
  if (h && lead) h.lead('boss'); // the host's lead card took the line
  return { h, host, frame, eye, store, btn: host.appended[0], dock: host.appended[1] };
};

test('granted: the dock opens by itself at the offer, the camera on, no tap; its light on', async () => withFetch(async () => {
  let st = NONE;
  const { h, frame, eye, btn, dock } = await auto({ permission: async () => 'granted', st: () => st });
  await frame(3);
  assert.equal(h.camera, 'off', 'nothing offered: off');
  st = BOSS;
  await frame(3);
  assert.equal(h.camera, 'on');
  assert.deepEqual(eye.log.filter((x) => x === 'start'), ['start']);
  assert.ok(!dock.hidden && btn.hidden, 'the frame up, no button to press');
  assert.ok(dock.classList.contains('is-cam'), 'the camera light');
  assert.ok(!btn.classList.contains('is-call'));
  h.close();
}));

test('prompt: only once the lead line said 结印 is on (the browser then asks, no surprise); without it the tap', async () => withFetch(async () => {
  const told = await auto({ permission: async () => 'prompt', lead: true });
  await told.frame(3);
  assert.equal(told.h.camera, 'on', 'the lead card said it: opened by itself');
  told.h.close();
  const cold = await auto({ permission: async () => 'prompt' });
  await cold.frame(3);
  assert.equal(cold.h.camera, 'off', 'no lead line: never by itself');
  assert.ok(!cold.btn.hidden && cold.btn.kids[0].hidden === false, 'the button and its bubble');
  cold.h.close();
  const chose = await auto({ permission: async () => 'prompt', store: memStore('on') });
  await chose.frame(3);
  assert.equal(chose.h.camera, 'on', 'he switched it on before: his choice stands');
  chose.h.close();
}));

test('denied by the browser: no 结印 at all, nothing drawn; refused at the ask: gone, and remembered as off', async () => withFetch(async () => {
  const { h, host } = await auto({ permission: async () => 'denied' });
  assert.equal(h, null);
  assert.equal(host.appended.length, 0, 'the game as without a camera');
  const { host: h2, frame } = page(), store = memStore();
  await offerSeals({ allowed: true, host: h2, moves: ['feijian'], available: async () => true, permission: async () => 'granted', store, state: () => BOSS,
    eyeOf: () => ({ start: async () => { throw Object.assign(new Error('denied'), { reason: 'denied' }); }, pause() {}, close() {}, setFps() {} }) });
  await frame(3);
  assert.ok(h2.appended[0].removed && h2.appended[1].removed, 'the corner goes');
  assert.equal(store.v, 'off', 'never asked by itself again');
  const { host: h3, frame: f3 } = page(), s3 = memStore();
  await offerSeals({ allowed: true, host: h3, moves: ['feijian'], available: async () => true, permission: async () => 'granted', store: s3, state: () => BOSS,
    eyeOf: () => ({ start: async () => { throw Object.assign(new Error('model'), { reason: 'model' }); }, pause() {}, close() {}, setFps() {} }) });
  await f3(3);
  assert.equal(s3.v, null, 'a failed model is not his choice');
}));

test('switched off (the ×, kept): never by itself, the button the way back on — which is kept too; the lead card says it is off', async () => withFetch(async () => {
  const store = memStore();
  const a = await auto({ permission: async () => 'granted', store });
  await a.frame(3);
  assert.equal(a.h.camera, 'on');
  a.dock.querySelector('.jyh-off').fire('click');
  await a.frame(2);
  assert.equal(a.h.camera, 'off');
  assert.equal(store.v, 'off');
  assert.ok(!a.btn.hidden && a.btn.classList.contains('is-off'), 'the button stands, dim: the switch back on');
  a.h.close();
  const b = await auto({ permission: async () => 'granted', store });
  await b.frame(3);
  assert.equal(b.h.camera, 'off', 'the next level: still off');
  assert.ok(b.h.lead('boss').endsWith(leadLine(kit, 'off', 'zh')), 'the lead card: off, and how to switch it on');
  assert.match(b.h.lead('boss'), /结印按钮/);
  b.btn.fire('click');
  await b.frame(2);
  assert.equal(b.h.camera, 'on');
  assert.equal(store.v, 'on', 'back on, kept');
  assert.ok(b.h.auto);
  b.h.close();
}));

test('never under the host\'s pause (its lead card): the dock waits, then opens; off on pause, a hidden page and close; resting reads slow', async () => withFetch(async () => {
  let still = true, st = BOSS;
  const { h, frame, eye, btn, dock, host } = await auto({ permission: async () => 'granted', paused: () => still, st: () => st });
  const doc = host.ownerDocument;
  await frame(4);
  assert.equal(h.camera, 'off', 'under the card: no camera');
  assert.ok(btn.hidden && dock.hidden);
  still = false;
  await frame(2);
  assert.equal(h.camera, 'on', 'the card gone: open');
  st = { on: true, ready: false, cool: 4, coolOf: 6 };
  await frame(1);
  assert.equal(eye.log.at(-1), `fps ${kit.eye.restFps}`, 'resting: the model at a crawl');
  assert.ok(btn.classList.contains('is-cam') && !btn.hidden, 'the light on the button while the frame rests');
  st = BOSS;
  await frame(1);
  still = true;
  await frame(1);
  assert.ok(eye.log.slice(-2).includes('pause') && h.camera === 'off', 'paused: the camera off');
  still = false;
  await frame(2);
  assert.equal(h.camera, 'on', 'back');
  doc.hidden = true;
  await frame(1);
  assert.equal(h.camera, 'off', 'a hidden page: off');
  doc.hidden = false;
  await frame(2);
  assert.equal(h.camera, 'on', 'seen again: on');
  h.close();
  assert.equal(eye.log.at(-1), 'close', 'the level over: the camera closed');
}));

test('the switch on this device: localStorage, a store that throws changes nothing', async () => {
  const { choiceStore, permissionOf } = await import('../scripts/games/jieyin/helper.js');
  const mem = {};
  const ok = choiceStore({ localStorage: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } } });
  assert.equal(ok.get(), null);
  ok.set('off');
  assert.equal(ok.get(), 'off');
  const bad = choiceStore({ get localStorage() { throw new Error('blocked'); } });
  assert.equal(bad.get(), null);
  assert.doesNotThrow(() => bad.set('on'));
  assert.equal(await permissionOf({ navigator: {} }), 'prompt', 'no Permissions API');
  assert.equal(await permissionOf({ navigator: { permissions: { query: async () => { throw new TypeError('camera'); } } } }), 'prompt', 'WebKit cannot query the camera');
  assert.equal(await permissionOf({ navigator: { permissions: { query: async () => ({ state: 'granted' }) } } }), 'granted');
  assert.equal(await permissionOf({ navigator: { permissions: { query: async () => ({ state: 'denied' }) } } }), 'denied');
});

// Hanli 10-28: 「结手印的框调整一下位置, 不要挡住游戏画面」 — the parts stand in the shell's side (games/shell.js
// `data-shell-side`), never the field; a frame laid again (the story's Look) brings a new side and they move into it.
test('the box stands in the shell\'s side, off the field; a re-laid frame takes it along', async () => withFetch(async () => {
  const { host, frame } = page();
  const slot = (n) => { const s = el('div', host.ownerDocument); s.name = n; s.appended = []; s.append = (...xs) => s.appended.push(...xs); return s; };
  let side = slot('a');
  host.closest = (sel) => (sel === '.gshell' ? { querySelector: (q) => (q.includes('data-shell-side') ? side : null) } : null);
  const h = await offerSeals({ allowed: true, host, moves: ['feijian'], feed: true, available: async () => true, state: () => ({ on: true, ready: true, cool: 0, coolOf: 6 }) });
  await frame(2);
  assert.equal(host.appended.length, 0, 'nothing on the field');
  assert.equal(side.appended.length, 4, 'button, its bubble, the box, the ready card — in the side');
  const first = side;
  side = slot('b');
  await frame(1);
  assert.equal(side.appended.length, 4, 'the new frame\'s side holds them');
  assert.equal(first.appended.length, 4);
  h.close();
}));

test('a cast flown: the box holds in the move\'s light with 「成」, then steps away for the rest', async () => withFetch(async () => {
  const { host, frame } = page();
  let cool = 0;
  const h = await offerSeals({ allowed: true, host, moves: ['feijian'], feed: true, available: async () => true, cast: () => { cool = 10; return true; },
    state: () => ({ on: true, ready: cool <= 0, cool, coolOf: 10 }) });
  await frame(2);
  const dock = host.appended[1];
  assert.equal(dock.hidden, false, 'open at the offer');
  const win = host.ownerDocument.defaultView;
  assert.equal(win.jieyinFeed.cast('feijian'), true, 'the console\'s cast flies');
  await frame(1);
  assert.ok(dock.classList.contains('is-cast'), 'in its light');
  await frame(60); // ~1 s: still held though the rest has begun
  assert.equal(dock.hidden, false, 'held, not gone at once');
  await frame(30); // past the hold (1.3 s)
  assert.equal(dock.hidden, true, 'then away for the rest');
  assert.ok(!dock.classList.contains('is-cast'));
  assert.equal(win.jieyinFeed.cast('feijian'), false, 'resting: nothing flies');
  h.close();
}));

test('the ready card (Hanli 10-28: 「结手印前给一个提示, 让用户准备好」): up between the waves before the 大妖, the camera warm; gone as the wave starts', async () => withFetch(async () => {
  const { host, frame } = page();
  const cam = camLog();
  let st = { on: false, soon: true, ready: false, cool: 0, coolOf: 6 };
  const h = await offerSeals({ allowed: true, host, moves: ['feijian'], available: async () => true, eyeOf: cam.make, permission: async () => 'granted', store: memStore(), state: () => st });
  await frame(2);
  const card = host.appended[2];
  assert.equal(card.hidden, false, 'the card is up');
  assert.match(card.innerHTML, /大妖要来了 · 准备结剑诀/);
  assert.match(card.innerHTML, /剑诀，往摄像头一戳/, 'the move\'s how');
  assert.ok([...'大妖要来了 · 准备结剑诀'.replace(/ /g, '')].length <= 20);
  assert.ok(cam.log.includes('start'), 'a camera that opens by itself opens now: warm for the 大妖');
  assert.equal(card.querySelector('.jyh-soon-on').hidden, true, 'no switch to show: it is on');
  st = { on: true, soon: false, ready: true, cool: 0, coolOf: 6 };
  await frame(2);
  assert.equal(card.hidden, true, 'the 大妖 wave: the card goes, the box opens');
  assert.equal(host.appended[1].hidden, false);
  h.close();
}));

test('the ready card with the camera switched off: its button switches it on now', async () => withFetch(async () => {
  const { host, frame } = page();
  const cam = camLog();
  const h = await offerSeals({ allowed: true, host, moves: ['feijian'], available: async () => true, eyeOf: cam.make, permission: async () => 'granted', store: memStore('off'),
    state: () => ({ on: false, soon: true, ready: false, cool: 0, coolOf: 6 }) });
  await frame(2);
  const card = host.appended[2], on = card.querySelector('.jyh-soon-on');
  assert.equal(card.hidden, false);
  assert.equal(on.hidden, false, 'the switch shows');
  assert.ok(!cam.log.includes('start'), 'off: never by itself');
  on.fire('click');
  await frame(2);
  assert.ok(cam.log.includes('start'), 'tapped: on now');
  assert.equal(on.hidden, true);
  h.close();
}));

// 2026-12-10 (Hanli: 「手印, 在每个小游戏, 每次施法用固定的一个吧」 · 「每次结手印时, 告诉玩家顺序, 和结果, 比如2个手印出一个
// 什么法术. 引导玩家逐步结」): a board offers ONE move a level (games/jieyin/cast.js) — the 11-21 turns among the learned seals
// are retired — and the dock tells it (helper.js planOf, ONE read): the name over its steps as chips from the first, the ready
// card's whole sequence and result, 「第 1 印，共 2 印」, a word as each seal lands, the result as it flies, 走火.
const sealIcon = (id) => iconSvg(kit.seals[id], 30, { lang: 'zh' });
const READY = { on: true, ready: true, cool: 0, coolOf: 0 };
const PHONE = '?dev=1&hands=1', DESK = '?dev=1&hands=2';
/** A dock on the dev feed: `fire(id)` is the console's cast; `hold(seal, n)` a seal held n frames; `said` 小满's lines. */
async function asking({ moves, search = PHONE, state = () => READY, onCast = () => true }) {
  const { host, frame } = page(), casts = [], said = [];
  host.ownerDocument.defaultView.location = { search };
  const h = await offerSeals({ allowed: true, host, moves, feed: true, available: async () => true, state, say: (x) => said.push(x), cast: (e) => { casts.push(e.move); return onCast(e); } });
  const win = host.ownerDocument.defaultView, [btn, dock, soon] = host.appended;
  const fire = async (id) => { const ok = win.jieyinFeed.cast(id); await frame(1); return ok; };
  const hold = async (seal, n = 50) => {
    const { world, image } = posesOf(kit.seals[seal]);
    for (let t = 0; t < n; t += 1) { win.jieyinFeed(world, image.map((hd) => hd.map((q) => ({ x: 0.5 + q.x / 40, y: 0.75 + q.y / 30, z: q.z }))), world.map(() => 'Right')); await frame(1); }
  };
  return { h, host, frame, btn, dock, soon, casts, said, win, fire, hold, asked: () => h.asked.move, seal: () => h.asked.seal, icon: () => btn.innerHTML };
}
/** A part's text as the element's own markup holds it (the fake document parses nothing). */
const partOf = (html, cls) => (html.match(new RegExp(`class="${cls}"[^>]*>([^<]*)<`)) ?? [])[1] ?? null;
const zhLen = (s) => [...String(s).replace(/\s/g, '')].length;

test('the board\'s one move: the dock asks for it, cast after cast; anything else made is dropped (Hanli 12-06: the shown seal only)', async () => withFetch(async () => {
  const d = await asking({ moves: ['feijian'] });
  assert.deepEqual([d.asked(), d.seal()], ['feijian', 'jian']);
  assert.ok(d.icon().includes(sealIcon('jian')), 'the button wears it');
  for (let n = 0; n < 3; n += 1) assert.equal(await d.fire('feijian'), true, `cast ${n}`);
  assert.deepEqual([d.asked(), d.seal()], ['feijian', 'jian'], 'the same every cast');
  assert.equal(await d.fire('huodan'), false, 'not this level\'s: dropped');
  assert.deepEqual(d.casts, ['feijian', 'feijian', 'feijian'], 'the host never hears it');
  d.h.close();
}));

test('a host that hands more than one (or its rows whole): the first 手势斗法 knows is the move, the others are never cast', async () => withFetch(async () => {
  const d = await asking({ moves: [{ id: 'nonsense' }, { id: 'huodan', jieyin: 'huodan' }, { id: 'feijian' }] });
  assert.deepEqual([d.asked(), d.seal()], ['huodan', 'wu']);
  assert.equal(await d.fire('feijian'), false);
  assert.equal(await d.fire('huodan'), true);
  d.h.close();
}));

test('a two-seal spell, told: the dock names it over its seals as chips from the first; the ready card draws the whole sequence and its result; the lead card names both', async () => withFetch(async () => {
  const d = await asking({ moves: ['huodan2'] });
  assert.deepEqual([d.asked(), d.seal()], ['huodan2', 'shen'], 'the frame asks for the first seal');
  assert.equal(d.dock.querySelector('.jyh-name').textContent, '两印 · 火蛋');
  const chips = d.dock.querySelector('.jyh-chips').innerHTML;
  assert.deepEqual([...chips.matchAll(/<li[^>]*>([^<]*)<\/li>/g)].map((m) => m[1]), ['申', '午'], 'its seals in order, before any is made');
  const card = d.soon.innerHTML, icons = card.slice(0, card.indexOf('jyh-soon-text'));
  assert.ok(icons.includes(iconSvg(kit.seals.shen, 44, { lang: 'zh' })) && icons.includes(iconSvg(kit.seals.wu, 44, { lang: 'zh' })), 'the ready card: both seals drawn');
  assert.ok(icons.indexOf(iconSvg(kit.seals.shen, 44, { lang: 'zh' })) < icons.indexOf('→') && icons.indexOf('→') < icons.indexOf(iconSvg(kit.seals.wu, 44, { lang: 'zh' })), '申 → 午');
  assert.equal(partOf(card, 'jyh-soon-name'), '两印 · 火蛋', 'the result named');
  assert.equal(partOf(card, 'jyh-soon-how'), '申文 → 午文');
  assert.match(partOf(card, 'jyh-soon-line'), /准备结两印 · 火蛋/);
  assert.match(d.h.lead('boss'), /^这一关结印：两印 · 火蛋（申 → 午）\n/, 'the lead card: the spell and its order first');
  assert.ok(d.h.lead('boss').endsWith(leadLine(kit, 'rest', 'zh')), 'then the camera\'s line');
  assert.equal(await d.fire('huodan2'), true);
  assert.equal(d.dock.querySelector('.jyh-done').textContent, '两印成 · 火蛋！', 'the result as it flies');
  assert.ok(d.said.includes('两印成 · 火蛋！'), 'in 小满\'s voice too');
  d.h.close();
}));

test('made by hand: each seal lands with its word, the second casts it; a wrong seal held mid-way is 走火, back to the first', async () => withFetch(async () => {
  const d = await asking({ moves: ['huodan2'] });
  await d.frame(3);
  await d.hold('shen');
  assert.equal(d.seal(), 'wu', 'the frame moves on to the next seal');
  assert.ok(d.said.includes('申——'), 'a word as the seal lands');
  assert.match(d.dock.querySelector('.jyh-step').textContent, /第 2 印，共 2 印/);
  await d.hold('wu');
  assert.deepEqual(d.casts, ['huodan2'], 'two seals: the spell flies');
  assert.ok(d.said.includes('两印成 · 火蛋！'));
  await d.frame(120); // past the hold and the rest
  await d.hold('shen');
  await d.hold('you', 90);
  assert.ok(d.said.includes('走火——从申文再来'), `走火 told: ${d.said}`);
  assert.equal(d.seal(), 'shen', 'back to the first seal');
  d.h.close();
}));

test('a 法术\'s steps: its 文, then 扣 and 推 in grey (acts, not seals); a Mac\'s two-hand seals marked 两只手', async () => withFetch(async () => {
  const d = await asking({ moves: ['huodan'] });
  const chips = d.dock.querySelector('.jyh-chips').innerHTML;
  assert.deepEqual([...chips.matchAll(/<li class="([^"]*)">([^<]*)<\/li>/g)].map((m) => [m[2], m[1].includes('is-act')]), [['午', false], ['扣', true], ['推', true]]);
  assert.match(d.h.lead('boss'), /^这一关结印：火弹（午 → 扣 → 推）/);
  d.h.close();
  const m = await asking({ moves: ['huodan4'], search: DESK });
  const mc = m.dock.querySelector('.jyh-chips').innerHTML;
  assert.deepEqual([...mc.matchAll(/<li class="([^"]*)">([^<]*)<\/li>/g)].map((x) => [x[2], x[1].includes('is-two')]), [['双', true], ['申', false], ['离', true]], 'the Mac\'s three, its two-hand seals marked');
  assert.match(m.h.lead('boss'), /^这一关结印：三印 · 火蛋（双 → 申 → 离）/);
  assert.equal(partOf(m.soon.innerHTML, 'jyh-soon-how'), '双剑 → 申文 → 离火印', 'the Mac\'s how is its own seals');
  await m.frame(3);
  assert.match(m.dock.querySelector('.jyh-step').textContent, /第 1 印，共 3 印 · 两只手/, 'two hands for the first');
  m.h.close();
}));

test('every line the dock tells is 20 字 or fewer — every move a host may offer, a phone\'s and a Mac\'s, both cues of the ready card', async () => {
  const { planOf, castLine, madeLine, freshLine, fizzleLine, stepLine, soonLine } = await import('../scripts/games/jieyin/helper.js');
  const ids = [...Object.keys(kit.doufa.xiao), ...kit.doufa.fa, ...Object.keys(kit.doufa.da)];
  for (const set of ['phone', 'desk']) for (const id of ids) {
    const p = planOf(kit, [id], set), word = p.tier === 'da' ? p.name.zh : kit.seals[p.seq[0]]?.name.zh;
    const lines = [castLine(kit, p), madeLine(kit, p), freshLine(kit, p), fizzleLine(kit, p), ...p.seq.map((_, i) => stepLine(kit, p, i)), soonLine(kit, word), soonLine(kit, word, 'zh', true), tr(p.name)];
    for (const l of lines) assert.ok(zhLen(l) <= 20, `${set} ${id}: 「${l}」 is ${zhLen(l)} 字`);
    for (const l of [castLine(kit, p, 'en'), madeLine(kit, p, 'en'), stepLine(kit, p, 0, 'en')]) assert.ok(l && !/[{}]/.test(l), `${set} ${id} en: ${l}`);
  }
});
const tr = (o) => o?.zh ?? '';

test('the stall tracker and the hint follow the seal asked for: a hand held 4 s on a hand-sized frame is reported against it', async () => withFetch(async () => {
  const lines = [], real = console.info;
  console.info = (tag, line) => { if (tag === '[seal-stall]') lines.push(JSON.parse(line)); };
  try {
    for (const [moves, want] of [[['feijian'], 'jian'], [['huodan'], 'wu'], [['jiji'], 'zi']]) {
      const d = await asking({ moves });
      const hand = Array.from({ length: 21 }, (_, i) => ({ x: 0.4 + (i % 5) * 0.02, y: 0.4 + Math.floor(i / 5) * 0.03, z: 0 }));
      for (let t = 0; t < 280; t += 1) { d.win.jieyinFeed([hand]); await d.frame(1); }
      assert.equal(lines.at(-1)?.want, want, `${moves}: the move's first seal`);
      d.h.close();
    }
  } finally { console.info = real; }
}));

test('the dock has ONE place that says what is asked for and told: only planOf (and progressOf, which reads the hands) touch a move\'s shape or 文; nothing turns it', () => {
  const src = readFileSync(new URL('../scripts/games/jieyin/helper.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const owner = (at) => [...src.slice(0, at).matchAll(/\nexport (?:async )?(?:function|const) (\w+)/g)].at(-1)?.[1];
  const readers = new Set([...src.matchAll(/\.shape\b|\.wen\b/g)].map((m) => owner(m.index)));
  assert.deepEqual([...readers].sort(), ['planOf', 'progressOf'], 'a second derivation of the asked seal crept in');
  const body = src.slice(src.indexOf('export async function offerSeals'));
  assert.ok(!/\bshape\b/.test(body), 'offerSeals reads `plan`, never a shape of its own');
  assert.ok(!/askRing|\blearned\b|\bturn\b/.test(src), 'the 11-21 turns are gone (Hanli 2026-12-10)');
});

test('a story read to its end keeps the hand seals; a save that began nothing has none', () => {
  const content = loadContent(), now = new Date('2026-12-24T12:00:00Z');
  const after = walk(newState(content, 'zh', now), TO_WAIMEN, content, now);
  const read = { ...after, scene: null, ended: [after.chapter] };
  assert.equal(sealsAllowed(content, read), true);
  assert.equal(dealOf(content, { ...content.tasks.tasks.find((t) => t.id === 'mijing-guan-sadoushou') }, read, now).deal.sealsAllowed, true);
  assert.equal(sealsAllowed(content, { ...read, ended: [] }), false);
  assert.equal(sealsAllowed(content, null), false);
});
