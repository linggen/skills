import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { newGame, act, tick, koClip, KO_FALL_MS, KO_HIT_MS, KO_SEAL_MS } from '../scripts/games/fighter/core.js';

const advance = (s, ms) => tick(s, ms);

test('all hands are ignored as soon as KO or time decides the bout', () => {
  for (const kind of ['ko', 'time']) {
    let s = newGame(kind, 1, { levels: [{ stage: { win: 'yield', timeUp: true }, time: 10 }] });
    if (kind === 'ko') s.foe.bal = 0;
    s = advance(s, 10);
    assert.ok(s.end);
    for (const d of [{ g: 'light' }, { g: 'feijian' }, { g: 'walk', dir: 1 }, { g: 'crouch', on: true }, { g: 'jumpRelease' }, { g: 'run' }]) {
      assert.strictEqual(act(s, d).state, s, `${kind}: ${d.g}`);
    }
  }
});

test('KO loser reels, falls, then the seal follows within 600ms', () => {
  let s = newGame('finish', 1, { levels: [{ stage: { win: 'yield' } }] });
  s.foe.bal = 0;
  s = advance(s, 10);
  assert.equal(koClip(s, 'foe'), 'hit');
  assert.equal(koClip(s, 'me'), null);
  assert.ok(s.freeze > 0 && s.fx.some((f) => f.kind === 'spark'));
  s = advance(s, 100 + KO_HIT_MS);
  assert.equal(koClip(s, 'foe'), 'knock');
  assert.ok(KO_SEAL_MS - KO_FALL_MS <= 600);
  assert.ok(s.t - s.end.at < KO_SEAL_MS);
  s = advance(s, KO_SEAL_MS);
  assert.ok(s.t - s.end.at >= KO_SEAL_MS);
});

/* The book has 秦雁 「停了手，退开两步，重新起手」 when her bar is empty, 祁长松, 邹青松 and 老井 on their feet too: struck, then standing. */
test('a foe the book keeps standing (`stage.stands`) reels and stays up; the six bouts whose words go on with them have it', () => {
  let s = newGame('stands', 1, { levels: [{ stage: { win: 'yield', stands: true } }] });
  s.foe.bal = 0;
  s = advance(s, 10);
  assert.equal(koClip(s, 'foe'), 'hit');
  s = advance(s, 100 + KO_HIT_MS);
  assert.equal(koClip(s, 'foe'), null);
  assert.ok(!(s.foe.down > s.t));
  let lost = newGame('stands', 1, { levels: [{ stage: { win: 'yield', stands: true } }] }); // his own fall is a fall
  lost.me.hp = 0;
  lost = advance(advance(lost, 10), 100 + KO_HIT_MS);
  assert.equal(koClip(lost, 'me'), 'knock');
  const { games } = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8'));
  const stands = games.filter((g) => g.id === 'fighter' && g.levels?.some((l) => l.stage?.stands)).map((g) => g.task).sort();
  assert.deepEqual(stands, ['dabi-shijie', 'fangshi-liuyun', 'fengtou-pig', 'futian-spar', 'laojing-trial', 'mijing-zou']);
});
