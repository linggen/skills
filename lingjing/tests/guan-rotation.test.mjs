// 观内's boards (rules/rotation.mjs gamesAt): each place's fixed `has.games`. The day's pool of boards at each place
// (`has.games_pool`) was deleted 2026-12-16; 执事堂's east-wall daily tags (2026-10-27) went 2026-12-19 (tests/errand-retire.test.mjs).
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { look } from '../scripts/rules.mjs';
import { placeOf } from '../scripts/rules/world.mjs';
import { gamesAt } from '../scripts/rules/rotation.mjs';

process.env.LINGJING_STAMINA_LIMIT ??= '1';
const content = loadContent();
const plain = content;
const SAVE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
const day = (n, h = 10) => new Date(2026, 9, 27 + n, h);
const ctx = (now) => ({ now, quests: [] });
/* An 外门 disciple at 练气一层, rested, standing at `place`. */
const at = (place, now = day(0), extra = {}) => ({ ...SAVE, place, tier: 'qi', step: 1, progress: 100, stamina: 100, stamina_at: now.toISOString(), ...extra });
const GUAN = ['waimen', 'jiangtang', 'cangjing', 'chaifang', 'fantang', 'zhishi'];

test('no place keeps a daily pool of boards (the puzzle boards left, 2026-12-16): its boards are its `games`, the same every day; 洛书 stays at its one gate', () => {
  for (const doc of Object.values(content.places)) for (const p of doc.places) assert.equal(p.has?.games_pool, undefined, `${p.id}: no pool`);
  assert.deepEqual(gamesAt(placeOf(content, 'chaifang')), ['chaifang-huangshulang']);
  assert.ok(!GUAN.some((id) => gamesAt(placeOf(content, id)).includes('luoshu')), '洛书 stays at its one gate (Hanli 10-19)');
});

test('no board stands on the plate by itself (2026-12-09): the pools say what a place may host, the 小游戏抽屉 deals them', () => {
  for (const n of [0, 1]) {
    const now = day(n), l = look(at('cangjing', now), plain, ctx(now));
    assert.equal(l.boards, undefined, 'no 今日棋局 caption');
    assert.deepEqual(l.tasks.filter((t) => t.practice).map((t) => t.id), [], 'no practice board here outside a round');
  }
});

test('the plate wears no board under its seal: no board stands at a place by itself', async () => {
  const { plateHtml } = await import('../scripts/plate.js');
  const plate = { spots: [{ id: 'cangjing', name: '藏经阁', at: [0.2, 0.3] }, { id: 'houshan', name: '后山', at: [0.5, 0.5] }] };
  assert.doesNotMatch(plateHtml(plate, {}), /spotgames/);
});
