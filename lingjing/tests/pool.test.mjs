// The 时辰 and the tray's rest card. The 小游戏池 (the 时辰's draw of three, Hanli 2026-11-02) is gone since 2026-12-09:
// the small games are the 小游戏抽屉's one card (rules/drawer.mjs, tests/drawer.test.mjs). The 时辰 stays for 观里的事
// (rules/happenings.mjs), which change with it; 体力 spent, the row is one 闭关 card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo } from '../scripts/rules.mjs';
import { shichenOf } from '../scripts/rules/pool.mjs';
import { WORDS, trayHourChipHtml, trayHtml } from '../scripts/cards.js';

const content = loadContent();
const START = new Date(2026, 9, 20, 9, 0);
const AT = (h, m = 0) => new Date(2026, 9, 20, h, m);
const BASE = (() => {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), 'wm-yaoyuan', { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
})();
const at = (place, extra = {}) => ({ ...structuredClone(BASE), quests: { ...(BASE.quests ?? {}), 'guan-shouchao': { done_at: START.toISOString() } },
  place, stamina: 100, stamina_at: START.toISOString(), ...extra });
const lookAt = (s, now) => look(s, content, { now, quests: [] });

test('the 时辰: two hours of the local clock, 子 from 23:00 (the next day\'s), 未 13–15', () => {
  assert.equal(shichenOf(AT(13, 5)).i, 7);
  assert.equal(shichenOf(AT(14, 59)).i, 7);
  assert.equal(shichenOf(AT(15, 0)).i, 8);
  assert.equal(+shichenOf(AT(14, 10)).start, +AT(13));
  assert.equal(+shichenOf(AT(14, 10)).end, +AT(15));
  const zi = shichenOf(AT(23, 30));
  assert.equal(zi.i, 0);
  assert.equal(zi.day, shichenOf(new Date(2026, 9, 21, 0, 30)).day, '23:30 and 00:30 are one 子时');
});

test('闭关 stands in 全部 all day; never in the strip (Hanli 11-09: 「手机上闭关不用放主页面常驻, 全部里有就行」)', () => {
  const s = at('waimen');
  for (let h = 1; h < 24; h += 2) {
    const l = lookAt(s, AT(h, 10));
    const row = (l.tray ?? []).find(e => e.id === 'seclusion');
    assert.ok(row?.standing, `${h}:10 in the tray as a standing row`);
    const item = (l.agenda ?? []).find(i => i.key === 'tray:seclusion');
    assert.ok(item && !item.tray, `${h}:10 in 全部, not the strip`);
  }
});

test('the page: the 时辰 chip only while 观里的事 stand lit; 体力 spent, one 闭关 card', () => {
  const w = WORDS.zh;
  // No title line over the row (Hanli 11-02): the 时辰 is a footer chip beside the sky, with the minutes till the next lit.
  assert.match(trayHourChipHtml({ words: w, look: { tray_hour: { i: 7, change_min: 47 } } }), />未时 · 47 分换一批</);
  assert.equal(trayHourChipHtml({ words: w, look: {} }), '', 'nothing lit: no chip — the drawer has no clock');
  const full = new Date(Date.now() + 30 * 60_000).toISOString();
  const rest = trayHtml({ words: w, lang: 'zh', look: { tasks: [{ id: 'b1', kind: 'board', title: '一局', status: 'offered' }], stamina: { empty: true, full_at: full }, tray: [{ kind: 'fake', id: 'x', seg: 'open', act: 'open', opens: 'gear' }] } });
  assert.equal(rest.match(/class="card/g).length, 1, 'one card');
  // Spent outside 闭关 (no clock refills it, Hanli 11-02): what brings it back, one tap.
  assert.match(rest, /体力耗尽 · 闭关约 30 分钟回满/);
  assert.match(rest, /data-seclude-open[^>]*>闭关/);
  assert.doesNotMatch(rest, /data-gear/, 'the 饭桶 is the drawer\'s card now');
  // …inside one: the minutes left, and no second 闭关.
  const inside = trayHtml({ words: w, lang: 'zh', look: { tasks: [], seclusion: { focus: 'progress' }, stamina: { empty: true, full_at: full } } });
  assert.match(inside, /闭关中 · 约 30 分钟体力回满/);
  assert.doesNotMatch(inside, /data-seclude-open/);
  assert.doesNotMatch(trayHtml({ words: w, lang: 'zh', look: { tasks: [], stamina: { empty: true, off: true } } }), /体力耗尽|闭关中/, '体力 off: no rest card');
});
