// The prologue's last game sits before its choice, never inside it (2026-12-11, the reading cap: Hanli on 入门仪式 → the
// prologue's end, 「加入小游戏」). 00-shanmen — the evening at the gate, cut word for word from 00-waimen's head — holds the
// board (几何冲刺 `shanmen-dash`); 00-waimen keeps the night and its 交 / 不交 with no board, so the choice waits on nothing,
// and either way leads where it always led, however the board went.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent, placeStory } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { resolve, task, win } from '../scripts/rules.mjs';
import { TO_SHANMEN, walk } from './prologue.mjs';

const content = loadContent();
const NOW = new Date('2026-12-11T10:00:00');
const ctx = { now: NOW, quests: [] };
const scenes = content.chapters['00-prologue'].scenes;
const must = (out, what) => { assert.equal(out.result.ok, true, `${what}: ${JSON.stringify(out.result)}`); return out.state; };

test('the board stands in 00-shanmen, between the roots and the night; 00-waimen holds none and its ways wait on nothing', () => {
  assert.equal(scenes['00-hall'].exits.find((e) => e.id === 'born').next, '00-shanmen');
  const sm = scenes['00-shanmen'];
  assert.deepEqual(sm.offers?.tasks, ['shanmen-yizhu']);
  assert.deepEqual(sm.exits.map((e) => [e.id, e.next, e.needs?.task]), [['on', '00-waimen', 'shanmen-yizhu']]);
  const wm = scenes['00-waimen'];
  assert.ok(!(wm.show ?? []).some((c) => c.card === 'board') && !wm.offers?.tasks && wm.story_after == null, '00-waimen: no board');
  assert.deepEqual(wm.exits.map((e) => [e.id, e.next, e.needs?.task ?? null]), [['pay', '00-mijing', null], ['refuse', '00-mijing', null]]);
});

test('seeded: a board placed in 00-waimen would gate 交 / 不交 — what the first test refuses', () => {
  const chapters = structuredClone(content.chapters), tasks = structuredClone(content.tasks.tasks);
  // the scenes as the files write them (placeStory places onto unplaced scenes): only 00-waimen's, fresh
  const wm = structuredClone(chapters['00-prologue'].scenes['00-waimen']);
  delete wm.show; delete wm.offers; delete wm.story_after;
  for (const e of wm.exits) if (e.needs) delete e.needs.task;
  const one = { '00-prologue': { ...chapters['00-prologue'], scenes: { '00-waimen': wm } } };
  const wrong = placeStory(one, { levels: [{ id: 'seed', game: 'dash', story: { task: 'shanmen-yizhu', scene: '00-waimen', at: 1 } }] }, tasks);
  assert.deepEqual(wrong.filter((w) => !/writes its game/.test(w)), []);
  assert.ok(wm.exits.every((e) => e.needs?.task === 'shanmen-yizhu'), 'every way of the choice would wait on it');
});

/* Through 00-shanmen as `how` plays its board, then one way of the choice: what that way left. */
function through(how, way) {
  let s = walk(newState(content, 'zh', NOW), TO_SHANMEN, content, NOW);
  assert.equal(s.scene, '00-shanmen');
  if (how === 'skip') s = must(task(s, content, ctx, { action: 'skip', id: 'shanmen-yizhu' }), 'skip');
  else {
    s = must(win(s, content, ctx, { id: 'shanmen-yizhu', stars: how === 'low' ? 1 : 3 }), 'win');
    s = must(task(s, content, ctx, { action: 'done', id: 'shanmen-yizhu' }), 'done');
  }
  s = must(resolve(s, content, ctx, { exit: 'on' }), 'on');
  assert.equal(s.scene, '00-waimen');
  const before = s;
  s = must(resolve(s, content, ctx, { exit: way }), way);
  return { scene: s.scene, marks: s.marks ?? [], ledger: (s.ledger ?? []).slice((before.ledger ?? []).length).map((e) => [e.who, e.kind]), wealth: (s.wealth ?? 0) - (before.wealth ?? 0), tier: [s.tier, s.step] };
}

test('both ways of 交 / 不交 lead where they led, whatever the board: won with one star, with three, or left', () => {
  for (const way of ['pay', 'refuse']) {
    const seen = ['low', 'high', 'skip'].map((how) => through(how, way));
    assert.equal(seen[0].scene, '00-mijing', `${way}: on to the notice board`);
    assert.ok(seen[0].marks.includes(way === 'pay' ? 'paid-gongzhong' : 'refused-gongzhong'), `${way}: its mark`);
    assert.deepEqual(seen[0].ledger, way === 'pay' ? [['maxiaobao', '仇']] : [], `${way}: its ledger line, or none`);
    assert.equal(seen[0].wealth, way === 'pay' ? -1 : 0, `${way}: one stone, or none`);
    for (const s of seen.slice(1)) assert.deepEqual(s, seen[0], `${way}: the same however the board went`);
  }
});
