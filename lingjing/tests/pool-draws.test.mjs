// The pools deal what they dealt before they moved (worlds/jiuding/pools.json; lingjing/doc/design.md § The 图谱 · pools, step 8):
// tests/pool-draws.mjs draws through the rules' own doors, and the fixture holds what main 071606b5c dealt (tests/pool-draws.mjs header), captured before any pool moved.
// Same seed, same draws. A PROOF OF THE MOVE, not a standing lock: the first time a pool is tuned on purpose (a level put into or out of
// it — the point of pools.json), this fails by design; then re-capture (`node tests/pool-draws.mjs --write`, the diff says what moved) or
// delete this test, tests/pool-draws.mjs and the fixture. tests/pools.test.mjs holds what stays true across tuning.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { captureDraws, FIXTURE } from './pool-draws.mjs';

const was = JSON.parse(zlib.gunzipSync(fs.readFileSync(FIXTURE)));
const now = captureDraws();

test('the 秘境: the same deals on the same seeds, the same map in every 重 and host, the same level in every room', () => {
  assert.deepStrictEqual(now.mijing.pool, was.mijing.pool);
  assert.deepStrictEqual(now.mijing.maps, was.mijing.maps);
  assert.deepStrictEqual(now.mijing.cells, was.mijing.cells);
  assert.deepStrictEqual(now.mijing.rooms, was.mijing.rooms);
});

test('the 小游戏抽屉: the same practice boards and the same draws, for every save along the story and every fixture save, on three days', () => {
  assert.deepStrictEqual(now.drawer.pairs, was.drawer.pairs, 'the (board, place) pairs a practice board may open at');
  assert.deepStrictEqual(Object.keys(now.drawer), Object.keys(was.drawer));
  for (const k of Object.keys(was.drawer)) assert.deepStrictEqual(now.drawer[k], was.drawer[k], k);
});
