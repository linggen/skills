// The lock on the 小游戏抽屉 (rules/drawer.mjs, Hanli 2026-12-09: 「冷却等其他的都从一个抽屉里出, 玩家有体力, 所以不用有其他
// 限制」): ONE place decides which small game may be played beside the story. This fails when a game module grows a cooldown,
// a day's cap or a 时辰 of its own again, or Look carries a second list of the drawer's games.
// Declared exceptions: 观里的事 (rules/happenings.mjs) deals its own boards by its own 时辰 draw — a happening, not the drawer;
// 问签 is no small game (Hanli 2026-12-09: 「问签不进抽屉」) — once a real day by what a day's 签 is, its own way in, as 闭关
// (rules/aside.mjs, rules/fortune.mjs); inside a sealed
// instance (the 石室) its own boards stand — the drawer is held there, and they earn the room's stage gate (tasks.mjs hostedHere).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look } from '../scripts/rules.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { VERBS } from '../scripts/rules/verbs.mjs';
import { drawerEntries } from '../scripts/rules/drawer.mjs';
import { DRAWER_KINDS } from '../scripts/rules/drawer-games.mjs';

const content = loadContent();
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const T0 = new Date(2026, 9, 20, 9, 0), NOW = new Date(2026, 9, 20, 15, 0);
const ctx = (now = NOW, extra = {}) => ({ now, quests: [], ...extra });
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

process.env.LINGJING_STAMINA_LIMIT = '0';
const PLAYED = playTo(content, newState(content, 'zh', T0), 'wm-baishi', { now: T0 }).state;
delete process.env.LINGJING_STAMINA_LIMIT;
const saveAt = () => {
  const s = structuredClone(PLAYED);
  return { ...s, stamina: 100, stamina_at: NOW.toISOString(), companion: { ...(s.companion ?? {}), joined: true, asleep: false, away: null },
    bag: { ...(s.bag ?? {}), kuye: 9 }, quests: { ...s.quests, 'guan-shouchao': { took: '2026-10-19', done_at: '2026-10-19T12:00:00.000Z' } } };
};

/* The modules of the drawer's games: none decides when its game may be played. */
const GAME_MODULES = ['shouchao', 'qiecuo', 'yaoshou', 'kao', 'duizi', 'fantong', 'xinmo', 'events', 'pool', 'tray'].map(m => `scripts/rules/${m}.mjs`);
const GATES = [/every_h/, /eventWait|eventUp\b/, /cooldown_min|fantong_min/, /rounds_left|reverse_left|per_day/, /next_at|nextAt\b/, /pool_hold|pinHold|drawPool/, /state\.kept\b|keepBoard|declined_boards/];

test('no game module of the drawer carries a clock, a day\'s cap or a 时辰 draw of its own', () => {
  for (const f of GAME_MODULES) {
    const src = read(f).split('\n').filter(l => !/^\s*(\/\/|\/\*|\*)/.test(l)).join('\n'); // the code, not its comments
    for (const gate of GATES) assert.ok(!gate.test(src), `${f}: ${gate}`);
  }
});

test('the world\'s data holds none either: no event `every_h` or `batch`, no 饭桶 limit, no 对对子 day\'s rounds, no kao cap', () => {
  for (const [id, e] of Object.entries(content.balance.events ?? {})) {
    assert.ok(!('every_h' in e) && !('batch' in e), `events.${id}`);
  }
  assert.ok(!('fantong_min' in (content.balance.cooldowns ?? {})));
  assert.equal(content.fantong?.limit?.cooldown_min, undefined);
  assert.equal(content.fantong?.limit?.per_day, undefined);
  const dz = content.aigames.duizi;
  assert.ok(!('rounds' in dz) && !('reverse' in dz && typeof dz.reverse === 'number'));
});

test('Look carries the drawer\'s games in `drawer` alone: no tray row, aside offer, 主页 step or offered board names one', () => {
  const s = saveAt(), l = look(s, content, ctx());
  const entries = drawerEntries(content, s, NOW), ids = new Set(entries.map(e => e.id)), tasks = new Set(entries.map(e => e.task).filter(Boolean));
  assert.ok(l.drawer?.offer && ids.has(l.drawer.offer.id), 'the one card');
  const names = (x) => ids.has(x?.id) || DRAWER_KINDS.includes(x?.kind) || tasks.has(x?.task) || tasks.has(x?.id);
  for (const row of l.tray ?? []) if (!row.happening) assert.ok(!names(row), `tray: ${JSON.stringify(row).slice(0, 120)}`);
  for (const o of l.aside?.offers ?? []) assert.ok(o.kind === 'drawer' || !names(o), `aside: ${o.kind}`);
  for (const t of l.tasks ?? []) if (tasks.has(t.id) && t.status !== 'done') assert.ok(t.drawer || t.for_errand || t.happening, `tasks: ${t.id} offered outside the drawer`);
  const step = l.home?.next;
  assert.ok(!(step?.kind === 'board' && tasks.has(step.id)), `主页: ${JSON.stringify(step)}`);
  for (const key of ['kept', 'yaoshou', 'tray_hour', 'waits']) if (key === 'waits') assert.ok(!(l.waits ?? []).some(w => names(w)), 'waits');
    else assert.equal(l[key]?.drawn ?? (key === 'tray_hour' ? undefined : l[key]), undefined, key);
});

test('no day\'s cap: a game the drawer deals again is played again the same day (切磋, 考考你, 对对子, 兽潮, a board)', () => {
  const again = {
    qiecuo: (s, r) => VERBS.task(VERBS.win(s, content, ctx(), { id: r.task, stars: 3 }).state, content, ctx(), { action: 'done', id: r.task }),
    shouchao: (s, r) => VERBS.task(s, content, ctx(), { action: 'lost', id: r.task }),
    'board:wuziqi': (s) => VERBS.task(s, content, ctx(), { action: 'lost', id: 'wuziqi' }),
    xinmo: (s, r) => VERBS.task(s, content, ctx(), { action: 'lost', id: r.task }),
    kao: (s) => VERBS.kao(VERBS.kao(s, content, ctx(), { action: 'open' }).state, content, ctx(), { action: 'miss' }),
    duizi: (s) => {
      let x = VERBS.duizi(s, content, ctx(), { action: 'open' }).state;
      x = VERBS.duizi(x, content, ctx(), { action: 'submit', down: x.duizi.round.ref }).state;
      return VERBS.duizi(x, content, ctx(NOW, { reader: 'ling' }), { action: 'grade', pos: 2, sense: 2, art: 1 });
    },
  };
  for (const [id, play] of Object.entries(again)) {
    let s = saveAt();
    for (let n = 1; n <= 3; n++) {
      s = { ...s, stamina: 100, drawer: { seq: 0, plays: {}, closes: {}, round: null, ...(s.drawer ?? {}), offer: { id, seq: s.drawer?.seq ?? 0 } } };
      const p = VERBS.drawer(s, content, ctx(), { action: 'play' });
      assert.equal(p.result.ok, true, `${id} #${n}: ${JSON.stringify(p.result).slice(0, 200)}`);
      const out = play(p.state, p.state.drawer.round);
      assert.equal(out.result.ok, true, `${id} #${n}: ${JSON.stringify(out.result).slice(0, 200)}`);
      s = out.state;
      assert.equal(s.drawer.plays[id], n, `${id}: played ${n} times today`);
    }
  }
});

test('the drawer\'s verb is the one door: the page may send `move`, and the rules hold every limit', () => {
  const src = read('scripts/rules.mjs');
  assert.match(src, /drawer: \['move'\]/, 'PAGE_ACTIONS: the page\'s first move');
  assert.ok(read('scripts/rules/verbs.mjs').includes('drawer,'), 'registered at the door (gated)');
});
