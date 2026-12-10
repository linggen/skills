// The proof of the 图谱's step 4 (doc/design.md § The 图谱: the game's data tables — maintenance mode): the 游戏厅 / 图谱 page, every
// view for the builder and the player in both languages, is exactly what it was on main 0a3893b1c, before its readers moved off
// games.json's story rows onto the levels table (tests/fixtures/tupu-page-snapshot.json.gz, captured from 0a3893b1c before anything
// changed). A one-time lock: the first deliberate change to what the page shows retires it, in that commit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const TOOL = new URL('../tools/arcade-page.mjs', import.meta.url).pathname;
const was = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./fixtures/tupu-page-snapshot.json.gz', import.meta.url))));

for (const view of ['game', 'story', 'item', 'skill']) {
  test(`the 图谱's ${view} view is as it was on 0a3893b1c, builder and player, zh and en`, async () => {
    for (const who of ['tester', 'player']) {
      const pages = await Promise.all(['zh', 'en'].map((lang) => run(process.execPath, [TOOL, view, who, lang], { encoding: 'utf8', maxBuffer: 1 << 26 })));
      ['zh', 'en'].forEach((lang, i) => assert.ok(pages[i].stdout === was[`${view}-${who}-${lang}`], `${view} · ${who} · ${lang} changed`));
    }
  });
}
