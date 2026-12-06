import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, task } from '../scripts/rules.mjs';
import { stageCards } from '../scripts/stage.mjs';

const content = loadContent();
const start = new Date(2026, 10, 10, 12);
const played = playTo(content, newState(content, 'zh', start), 'wm-qianye', { now: start });
const now = new Date(played.now); now.setDate(now.getDate() + 1); now.setHours(12, 0, 0, 0);
const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
const ctx = time => ({ now: time, quests: [] });
const base = { ...played.state, companion: { ...played.state.companion, joined: true, asleep: false }, stamina: 100, stamina_at: now.toISOString() };
const stage = (view, id) => stageCards({ ...view, scene: null, offers: [], place: { ...view.place, meet: null, encounter: null }, home: null, quest: null, tale: null, duizi: null, lundao: null, mijing: null, seclusion: null, fight: null, stamina: { empty: false }, tasks: view.tasks.filter(t => t.light) }).some(c => c.card === 'board' && c.id === id);

test('a light offer left follows the save, not the place; tomorrow it stands again', () => {
  const before = look(base, content, ctx(now));
  const light = before.tasks.filter(t => t.light && t.kind === 'board' && !String(t.id).startsWith('arcade:'));
  assert.ok(light.some(t => t.id === 'benwang-kao'));
  for (const offer of light) {
    assert.ok(stage(before, offer.id), offer.id);
    const out = task(base, content, ctx(now), { action: 'leave', id: offer.id });
    assert.equal(out.result.ok, true);
    assert.ok(out.state, 'decline survives a reload');
    assert.deepEqual([out.state.stamina, out.state.wealth, out.state.progress, out.state.kao], [base.stamina, base.wealth, base.progress, base.kao]);
    const moved = { ...JSON.parse(JSON.stringify(out.state)), place: 'zhishi' };
    const after = look(moved, content, ctx(now));
    assert.ok(after.tasks.some(t => t.id === offer.id && t.status === 'offered'), 'still offered');
    assert.ok(after.tray.some(t => t.id === 'kao' && t.act === 'open'), `still in tray: ${JSON.stringify(after.tray)}`);
    assert.equal(stage(after, offer.id), false, offer.id);
    assert.ok(stage(look(moved, content, ctx(tomorrow)), offer.id), 'tomorrow');
  }
});

test('every light board goes through the same declined check, including a new kind', () => {
  for (const id of ['benwang-kao', 'future-light-board']) {
    const view = { tasks: [{ id, kind: 'board', light: true, status: 'offered', declined: true }] };
    assert.equal(stageCards(view).some(c => c.card === 'board' && c.id === id), false, id);
    assert.ok(stageCards({ tasks: [{ ...view.tasks[0], declined: false }] }).some(c => c.card === 'board' && c.id === id));
  }
});
