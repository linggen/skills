import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { spiritStones } from '../scripts/spirit-stones.js';
import { buildArtPacks } from '../tools/art-packs.mjs';

test('currency is accessible, graded, bundled and not fetched', () => {
  const manifest = JSON.parse(readFileSync(new URL('../assets.json', import.meta.url)));
  const packs = buildArtPacks();
  for (const grade of ['xia', 'zhong', 'ji']) {
    const html = spiritStones(42, { grade });
    assert.match(html, new RegExp(`lingshi-${grade}\\.webp`));
    assert.match(html, /alt="灵石"/);
    assert.match(html, />42</);
    const path = `worlds/jiuding/art/items-comic/lingshi-${grade}.webp`;
    assert.ok(statSync(new URL(`../${path}`, import.meta.url)).size < 50000);
    assert.equal(packs.files.find(f => f.path === path)?.pack, 'core');
    assert.ok(!manifest.files.some(f => f.path === path));
  }
  assert.match(spiritStones(1, { lang: 'en' }), /spirit stones/);
});

test('strip, gain, battle and shelf use the same renderer', () => {
  const page = readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  const cards = readFileSync(new URL('../scripts/cards.js', import.meta.url), 'utf8');
  const battle = readFileSync(new URL('../scripts/battle-card.js', import.meta.url), 'utf8');
  assert.match(page, /spiritStones\(look\.wealth/);
  assert.match(page, /spiritStones\(`\+\$\{g\.wealth\}`/);
  assert.match(cards, /spiritStones\(i\.buy/);
  assert.match(cards, /shortBy, \{ n: short \}/);
  assert.match(battle, /spiritStones\(`\+\$\{p\.wealth\}`/);
});
