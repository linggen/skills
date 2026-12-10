// 后卷 rows belong to the builder until the story reaches them, never to a player page.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const skills = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/skills.json', import.meta.url))).skills;
const later = skills.filter((s) => s.later_volume);
const page = (view, who, lang) => execFileSync(process.execPath, [new URL('../tools/arcade-page.mjs', import.meta.url).pathname, view, who, lang], { encoding: 'utf8', maxBuffer: 1 << 26 });

test('all 29 后卷 skills are on the builder skill page and absent from every player page', () => {
  assert.equal(later.length, 29);
  assert.deepEqual(later.filter((s) => s.quote_status === '待核').map((s) => s.id), ['yewei', 'bugu', 'wuqin', 'qinsan', 'bamen', 'rangju', 'haoran']);
  for (const lang of ['zh', 'en']) {
    const builder = page('skill', 'tester', lang);
    const players = ['game', 'story', 'item', 'skill'].map((view) => page(view, 'player', lang));
    for (const s of later) {
      assert.ok(builder.includes(`data-el="${s.id}"`), `${s.id}: builder`);
      for (const html of players) assert.ok(!html.includes(`data-el="${s.id}"`), `${s.id}: player`);
    }
  }
});
