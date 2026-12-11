// The reading cap as a failure (Hanli: no more than 2,200 字 read without a game; doc/design.md "The realm pass", built
// 2026-12-10): along every chapter's main line, no stretch between two play beats runs over RHYTHM_CAP — every one, with
// no exceptions since 2026-12-11 (河伯娶亲 and 入门仪式 to the prologue's end got their games: 「加入小游戏」).
// tools/tupu.mjs check runs this file as a step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { RHYTHM_CAP, rhythm } from '../scripts/rhythm.mjs';
import { STEPS } from '../tools/tupu.mjs';

test('no stretch of the main line runs over the cap, none excepted', () => {
  const content = loadContent();
  assert.equal(RHYTHM_CAP, 2200);
  assert.deepEqual(rhythm(content), [], 'fill the stretch with a board (node tools/tupu.mjs where <回>)');
});

test('a board taken out fails the cap (seeded): the stretch it held is named', () => {
  const content = loadContent();
  const sc = content.chapters['00-waimen'].scenes['wm-ahe'];
  assert.ok((sc.show ?? []).some((c) => c.card === 'board' && c.id === 'ahe-fenkai'), 'the seed: wm-ahe plays 分开走');
  sc.show = sc.show.filter((c) => !(c.card === 'board' && c.id === 'ahe-fenkai'));
  for (const e of sc.exits ?? []) if (e.needs?.task === 'ahe-fenkai') delete e.needs.task;
  delete sc.story_after;
  const bad = rhythm(content);
  assert.equal(bad.length, 1, bad.join('\n'));
  assert.match(bad[0], /^00-waimen: .* characters without play \(cap 2200\)$/);
});

test('tupu.mjs check runs the cap as one of its steps', () => {
  assert.ok(STEPS.some(([name]) => /rhythm-cap/.test(name)));
});
