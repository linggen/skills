// 昨夜 card over the scene (task 5FiPbUZWzE; Hanli 2026-12-21: 「我关闭求签页后, 自动跳转到了灵田」): after the 签 the page used to open the
// whole 灵田 panel to show the card. Now the card pops over the scene he is on; only its 「去灵田」 opens the field. The card is nightHtml's,
// drawn in one place; the night is told at show either way; 银月's word stays hers (hersay.js `lingtian_night`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, VERBS } from '../scripts/rules.mjs';
import { nightHtml, nightPopHtml } from '../scripts/lingtian.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const START = new Date(2026, 9, 25, 9, 0);
const hours = (n) => new Date(START.getTime() + n * 3_600_000);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

process.env.LINGJING_STAMINA_LIMIT = '0';
const past = playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state;
delete process.env.LINGJING_STAMINA_LIMIT;
const sown = [0, 1, 2].reduce((s, i) => VERBS.lingtian({ ...s, stamina: 90, stamina_at: START.toISOString() }, content, { now: START, quests: [] }, { action: 'plant', patch: i, id: 'luobo' }).state, past);
const lk = look(sown, content, { now: hours(24), quests: [] }); // a night away: owed

function fake() {
  const node = () => ({ className: '', innerHTML: '', hidden: false, style: { setProperty() {} }, dataset: {}, append() {}, appendChild() {}, replaceWith() {}, remove() {}, contains: () => true, querySelector: () => node(), querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {} } });
  const host = node(), popHost = node(), pages = [];
  host.ownerDocument = { createElement: (t) => { const e = node(); pages.push(e); return e; } };
  globalThis.Image ??= class {};
  return { host, popHost, pageEl: () => pages.find((e) => e.className === 'lt-page') };
}
async function field() {
  const { createField } = await import('../scripts/lingtian-page.js');
  const f = fake(), log = { opened: [], writes: [], her: 0, open: false, holds: 0, lingtian: true };
  const ctl = createField({
    look: () => (log.lingtian ? lk : { ...lk, lingtian: undefined }), lang: () => 'zh', artBase: () => '../worlds/jiuding/', cardFace: () => '', still: () => true, host: () => f.host, popHost: () => f.popHost,
    isOpen: () => log.open, setOpen: (v) => { log.open = v; log.opened.push(v); }, close: () => { log.open = false; },
    write: async (_v, a) => { log.writes.push(a.action); return { ok: true }; }, refresh: async () => {}, failed: () => ({ ok: false }), refusal: () => '', herNight: () => { log.her += 1; }, holdNow: () => { log.holds += 1; },
  });
  return { ctl, f, log };
}
const tapOn = (...attrs) => ({ target: { closest: (sel) => (attrs.some((a) => sel.includes(a)) ? { dataset: {} } : null), classList: { contains: () => false } } });
const goBtn = () => tapOn('data-lt-night-go', 'data-lt-night-field'); // the button carries both
const xBtn = () => tapOn('data-lt-night-go'); // the ✕ carries only the leave

test('the pop shows the card over the scene and never opens the field; told once, her word asked once', async () => {
  const { ctl, f, log } = await field();
  assert.equal(ctl.nightDue(), true, 'a night is owed');
  assert.equal(ctl.nightPop(), true);
  assert.match(f.popHost.innerHTML, /lt-night/, 'the card is up over the scene');
  assert.equal(log.opened.length, 0, 'the field was not opened (the bug: it jumped to the 灵田)');
  assert.equal(log.open, false);
  assert.deepEqual(log.writes, ['told'], 'the night counts as told at show');
  assert.equal(log.her, 1, 'her word asked once, through the one door');
  assert.equal(ctl.nightPop(), false, 'once');
  assert.equal(ctl.popUp(), true);
});

test('the ✕, Esc and the backdrop leave him where he was; the field stays shut', async () => {
  for (const leave of [(c) => c.tap(xBtn()), (c) => c.escPop(), (c) => c.tap({ target: { closest: () => null, classList: { contains: (k) => k === 'lt-night' } } })]) {
    const { ctl, f, log } = await field();
    ctl.nightPop();
    leave(ctl);
    assert.equal(f.popHost.innerHTML, '', 'the card is gone');
    assert.equal(ctl.popUp(), false);
    assert.equal(log.opened.length, 0, 'he stays on the scene he was on');
    assert.equal(log.holds, 1, 'a board held under the card is let go at once (holdNow)');
    assert.equal(ctl.nightPop(), false, 'and it does not come again');
  }
});

test('「去灵田」 opens the field, and the card is not shown a second time', async () => {
  const { ctl, f, log } = await field();
  ctl.nightPop();
  assert.equal(ctl.tap(goBtn()), true);
  assert.deepEqual(log.opened, [true], 'the field opens, once');
  assert.equal(f.popHost.innerHTML, '');
  ctl.draw(); // the panel draws as it opens
  assert.ok(f.pageEl()?.innerHTML.includes('lt-scene'), 'the panel is drawn');
  assert.doesNotMatch(f.pageEl().innerHTML, /lt-night/, 'no second card in the panel');
  ctl.close();
});

test('a field opened by hand before the pop still shows the card first, and the pop stays out', async () => {
  const { ctl, f, log } = await field();
  log.open = true;
  ctl.draw();
  assert.match(f.pageEl().innerHTML, /lt-night/, 'the panel carries the card, as before');
  assert.equal(ctl.nightPop(), false, 'no pop over an open field');
  assert.equal(f.popHost.innerHTML, '');
  ctl.close();
});

test('the cover is what is drawn: with nothing to draw the pop is gone and takes no tap', async () => {
  const { ctl, f, log } = await field();
  ctl.nightPop();
  assert.equal(ctl.popUp(), true, 'drawn: it covers the stage');
  log.lingtian = false; ctl.draw();
  assert.equal(ctl.popUp(), false);
  assert.equal(ctl.holdsHer(), false);
  assert.equal(f.popHost.innerHTML, '');
});

test('her word lands in the card over the scene, and goes with it', async () => {
  const { ctl, f } = await field();
  ctl.nightPop();
  assert.equal(ctl.holdsHer(), true);
  assert.equal(ctl.herSaid('露水是本王收的。'), true);
  assert.match(f.popHost.innerHTML, /lt-nher[\s\S]*露水是本王收的/);
  ctl.escPop();
  assert.doesNotMatch(f.popHost.innerHTML, /本王/);
  assert.equal(ctl.holdsHer(), false);
});

test('one card: the pop is nightHtml itself, and fieldNightPop never opens the field (source lock)', () => {
  const ctx = { look: lk, lang: 'zh', artBase: '../worlds/jiuding/' };
  assert.ok(nightPopHtml(ctx, lk.lingtian, {}).includes(nightHtml(ctx, lk.lingtian, { night: true })), 'the pop draws no card of its own');
  const page = read('scripts/lingjing.js');
  const fn = page.slice(page.indexOf('function fieldNightPop('));
  const body = fn.slice(0, fn.indexOf('\n}\n'));
  assert.match(body, /field\.nightPop\(\)/);
  assert.doesNotMatch(body, /field\.open\(|openField\(|fieldOpen: true|setOpen/, 'the pop never opens the field: only 「去灵田」 does');
});
