// 喂饭桶 · 开炉 (games/kailu.js): the Phaser bundle is built from its source, the module keeps the small-game contract
// and loads in node (Phaser only inside mount), and the 游戏厅's sample rolls the same pure table the rules do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { sourceHash } from '../tools/kailu/hash.mjs';
import * as kailu from '../scripts/games/kailu.js';
import { roll } from '../scripts/rules/fantong-roll.mjs';
import { rollFeed } from '../scripts/rules/fantong.mjs';
import { loadContent } from '../scripts/content.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);

test('the bundle is built from the source as it stands, with its art and font beside it', () => {
  const src = JSON.parse(readFileSync(at('scripts/games/kailu/source.json'), 'utf8'));
  assert.equal(src.source, sourceHash(at('tools/kailu/').pathname), 'rebuild: cd tools/kailu && npm run build');
  for (const f of ['kailu.min.mjs', 'art/pot-open.webp', 'art/pot-shut.webp', 'art/woodpile.webp', 'font/zcool-kuaile.woff2', 'font/OFL.txt']) assert.ok(existsSync(at(`scripts/games/kailu/${f}`)), f);
  const bundle = readFileSync(at('scripts/games/kailu/kailu.min.mjs'), 'utf8');
  assert.match(bundle, /vendor\/phaser\.min\.mjs/, 'the one shared Phaser, not a copy');
  // Every item name the bucket can show is in the font subset.
  const chars = new Set(readFileSync(at('scripts/games/kailu/font/chars.txt'), 'utf8'));
  const content = loadContent();
  for (const i of content.items.items) for (const ch of i.name.zh) assert.ok(chars.has(ch), `${i.id}: ${ch}`);
  // …and every name a book's pot gives a thing of its own tray (九节菖蒲, 一根银毛), its swallow line and its spit line (tools/kailu/font.py)
  for (const t of content.tasks.tasks) for (const e of t.deal?.story?.tray ?? []) for (const ch of e.name?.zh ?? '') assert.ok(chars.has(ch), `${t.id} ${e.id}: ${ch}`);
  for (const t of content.tasks.tasks) {
    const story = t.deal?.story ?? {};
    for (const ch of `${story.swallow?.say?.zh ?? ''}${story.spat?.zh ?? ''}`.replace(/\s/g, '')) assert.ok(chars.has(ch), `${t.id} line: ${ch}`);
  }
});

test('the module: a mount() and its words; no Phaser until mounted', () => {
  assert.equal(typeof kailu.mount, 'function');
  assert.equal(kailu.meta.id, 'kailu');
  assert.ok(kailu.meta.name.zh && kailu.meta.how.zh && kailu.meta.how.en);
  assert.equal(typeof kailu.iconOf('qi-pill'), 'string', 'a comic icon for a pill');
});

test('the 游戏厅\'s bare roll is the rules\' own roll', () => {
  const t = loadContent().fantong;
  for (let i = 0; i < 50; i++) {
    const o = { seed: `same|${i}`, ids: ['yaodan-1', 'huangjing'], lingshi: 1, realm: 1 };
    assert.deepEqual(roll(t, o), rollFeed(t, o));
  }
});

test('the pouch pane names the game as its module does (the pane imports it only when opened)', async () => {
  const { kailuDockHtml } = await import('../scripts/fantong-kailu.js');
  for (const L of ['zh', 'en']) {
    const html = kailuDockHtml(L, { brief: { inputs: [] } });
    // The title's parts sit in their own spans, each with a no-break space before the 「·」 (games/shell.js titleHtml): read as text.
    const text = html.replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' ');
    assert.ok(text.includes(kailu.meta.name[L]), `${L} name`);
    assert.ok(html.includes(kailu.meta.how[L].replace(/"/g, '&quot;').replace(/'/g, '&#39;')), `${L} how`);
    assert.match(html, /data-ft-kailu/);
  }
  assert.doesNotMatch(readFileSync(at('scripts/fantong-kailu.js'), 'utf8'), /^import[^\n]*games\/kailu\.js/m, 'never a static import');
});

// Live 10-21: at 1440×900 the table ran 70 px past the pouch (50 at 390) and 开炉 was below the fold — its size came
// from the window's height less a guessed reserve. In a box that scrolls itself it takes the room that box has left.
test('in the pouch the table is fitted to the room its scrolling box has left, so 开炉 stands in sight', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../scripts/games/kailu.js', import.meta.url), 'utf8');
  assert.match(src, /function scrollerOf\(el\)/);
  assert.match(src, /box\.style\.maxWidth = `\$\{Math\.max\(200, Math\.floor\(\(sc\.clientHeight - top - GAP\) \* 2 \/ 3\)\)\}px`/);
  assert.match(src, /game\.refresh = \(\) => \{ fit\(\); canvas\?\.\(\); \}/, 'laid into a new host: fitted again');
});
