// 卷一's last page read (Hanli, 2026-12-09, after 未 · 序): two bugs at the one moment the 「卷一 · 通关」 card is owed.
//   1. 「未序的剧情读完, 又蹦出来这个之前关掉的小游戏」 — 本王考考你 (a light board: only on an empty stage, stage.mjs) stood
//      up instead of the 通关 card. Look built its `stage` from the reading before `home` was added, so the rule 「a stage
//      with the 主页's next act is not empty」 never reached the list the page draws; every other verb's stage saw it.
//   2. 「关掉小游戏, 页面卡死在这了」 — the board put down, the stage stood blank under w01-ye's header: 「合上这一卷」 left
//      no scene and told nothing, so the box's reading stayed at w01-ye's last beat, and the 「完」 waited on a passage the
//      box (which draws only the reading of the scene the save stands in) could never play again.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { look, resolve } from '../scripts/rules.mjs';
import { shownHere } from '../scripts/rules/look.mjs';
import { stageCards } from '../scripts/stage.mjs';
import { migrate } from '../scripts/state.mjs';
import { advance, atLast, oldHuiAhead, withTold } from '../scripts/dialogue.js';

const content = loadContent();
const NOW = new Date('2026-09-28T12:00:00');
const ctx = () => ({ now: NOW, quests: [] });
const fixture = (name) => { const d = JSON.parse(fs.readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8')); return d.state ?? d; };
const step = (s, exit) => { const r = resolve(s, content, ctx(), { exit }); assert.equal(r.result.ok, true, `${s.scene} · ${exit}: ${JSON.stringify(r.result)}`); return r.state; };
/* 古九's last scene (tests/weixu.test.mjs), walked through 未 · 序 to 「合上这一卷」. */
const weiEnded = () => { const f = fixture('ji-end'); return ['rest', 'morning', 'night', 'close'].reduce(step, { ...f, lang: 'zh', tasks: { ...f.tasks, 'end-sangzi': { status: 'done' } } }); };
const PAGE = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');

test('卷一 ended, 本王考考你 offered and the 主页 with a next act: Look\'s stage holds the 通关 card, never the light board', () => {
  const s = weiEnded(), l = look(s, content, ctx());
  assert.equal(s.scene, null);
  assert.ok(l.tongguan, 'the 通关 card is owed');
  const kao = (l.tasks ?? []).find(t => t.light && t.kind === 'board');
  assert.ok(kao && !kao.open && !kao.declined && kao.status !== 'done', 'the light board is offered (the case this guards)');
  assert.ok(l.home?.next, 'the 主页 has a next act');
  assert.ok(l.stage.some(c => c.card === 'closed'), 'the 「完」 · 通关 stands');
  assert.ok(!l.stage.some(c => c.card === 'board' && c.id === kao.id), `the light board waits in the tray: ${JSON.stringify(l.stage)}`);
});

test('the lock: Look\'s stage is the list read off Look itself — for every fixture save and 卷一\'s end', () => {
  // (mijing-kunzhen.json fails Look on main too: an older ladder's step — tests/happenings.test.mjs)
  const saves = fs.readdirSync(new URL('./fixtures/saves/', import.meta.url))
    .filter(f => f.endsWith('.json') && f !== 'mijing-kunzhen.json').map(f => [f, migrate(fixture(f.slice(0, -5)), content)]);
  for (const [name, s] of [...saves, ['卷一 ended', weiEnded()]]) {
    const l = look(s, content, ctx());
    const { stage, ...rest } = l;
    assert.deepEqual(stage, stageCards(rest, { focus: shownHere(content, s, rest), fight: Boolean(s.fight) }), name);
  }
});

/* The box's reading at w01-ye's last beat, its choices up (「合上这一卷」 in the box). */
const RUN = 'r1';
const yeRead = () => {
  let r = withTold(null, [{ of: 'scene', id: 'w01-ye', hui: 'w01', beats: { zh: [{ text: '「我怕。」' }, { text: '……' }] } }], 'w01-ye', RUN);
  while (!atLast(r)) r = advance(r);
  return r;
};

test('a reading left at a scene the save walked off, nothing told after it, holds no 「完」 — the 通关 card stands, never a blank stage', () => {
  const r = yeRead();
  assert.equal(r.closed, false, 'the tap on its choice leaves the reading at its last beat');
  // 「合上这一卷」 taken: no scene, nothing owed — the box draws only a reading of the scene the save stands in.
  assert.equal(oldHuiAhead(r, { scene: null, run: RUN, hui: 'w01', close: 'w01' }), false);
  // …the same when Ling Resolved it mid-passage: those beats never come into the box again either.
  const mid = withTold(null, [{ of: 'scene', id: 'w01-ye', hui: 'w01', beats: { zh: [{ text: 'a' }, { text: 'b' }] } }], 'w01-ye', RUN);
  assert.equal(oldHuiAhead(mid, { scene: null, run: RUN, hui: 'w01', close: 'w01' }), false);
});

test('the ending passage the box still plays holds the 「完」 and the new 回 as before (09-cliff, c433d128f)', () => {
  const r = yeRead();
  // At its own scene, its 回's 「完」 unseen: it is read first.
  assert.equal(oldHuiAhead(r, { scene: 'w01-ye', run: RUN, hui: 'w01', close: 'w01' }), true);
  // Put away (合上 seen) and the 回 still the save's: nothing waits.
  assert.equal(oldHuiAhead(r, { scene: 'w01-ye', run: RUN, hui: 'w01', close: null }), false);
  // An earlier 回's passage carried into the new scene's reading (withTold): it holds the new 回 until read.
  const carried = withTold(withTold(null, [{ of: 'scene', id: 'a', hui: 'h09', beats: { zh: [{ text: 'x' }, { text: 'y' }] } }], 'a', RUN),
    [{ of: 'scene', id: 'b', hui: 'h10', beats: { zh: [{ text: 'z' }] } }], 'b', RUN);
  assert.equal(oldHuiAhead(carried, { scene: 'b', run: RUN, hui: 'h10', close: 'h09' }), true);
  // Another play's reading (a Restart) holds nothing.
  assert.equal(oldHuiAhead(r, { scene: 'w01-ye', run: 'other', hui: 'w01', close: 'w01' }), false);
  // Read to its end: nothing.
  assert.equal(oldHuiAhead(advance(r), { scene: 'w01-ye', run: RUN, hui: 'w01', close: 'w01' }), false);
});

test('the page asks the same question of the box\'s reading: its 「完」 wait is dialogue.js oldHuiAhead, at the scene the save stands in', () => {
  const body = PAGE.slice(PAGE.indexOf('function oldHuiPlaying()'), PAGE.indexOf('\n}', PAGE.indexOf('function oldHuiPlaying()')));
  assert.match(body, /return oldHuiAhead\(readingNow\(\), \{ scene: look\?\.scene\?\.id \?\? null, run: look\?\.run \?\? null, hui: look\?\.chapter\?\.hui \?\? null, close: c && !closeSeen\(c\.id\) \? c\.id : null \}\);/);
  assert.doesNotMatch(body, /readingOfPlay/, 'never a reading the box cannot draw');
});
