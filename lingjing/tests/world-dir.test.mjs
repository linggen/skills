// The folder a world's pictures come from is said once, by scripts/rules.js worldDir: a made world draws its cards,
// its people and its things from its base's folder (they were asked for in its own, which has none: every one a 404).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SCRIPTS = path.resolve(import.meta.dirname, '../scripts');
globalThis.location ??= { search: '' };
const { worldDir, worldPath } = await import('../scripts/rules.js');

const MADE = { world: { id: 'yunmeng', made: true, base: 'jiuding', dir: 'data/worlds/yunmeng' } };

test("a made world's pictures are its base's; a shipped world's are its own; none yet is 九鼎", () => {
  assert.equal(worldDir(MADE), 'worlds/jiuding');
  assert.equal(worldDir({ world: { id: 'x', made: false, base: null, dir: 'worlds/x' } }), 'worlds/x');
  assert.equal(worldDir(null), 'worlds/jiuding');
  assert.equal(worldPath(worldDir(MADE), 'art/cards/huoshe.webp'), '../worlds/jiuding/art/cards/huoshe.webp');
});

test('no page works the folder out for itself: off the made flag, off the world id, or with a fallback of its own', () => {
  // read.js: the book reader has no Look — its folder is the shipped book's. lingtian.js: the footer's 灵田 icon still says
  // `worlds/<the world's id>` (the field's own files are being rewritten; it takes worldDir's word then).
  const LEFT = ['lingtian.js', 'read.js'], own = [];
  for (const f of fs.readdirSync(SCRIPTS).filter((n) => n.endsWith('.js') && n !== 'rules.js' && !LEFT.includes(n))) {
    const src = fs.readFileSync(path.join(SCRIPTS, f), 'utf8');
    if (/worlds\/\$\{/.test(src) || /world\??\.dir \?\? '/.test(src)) own.push(f);
  }
  assert.deepEqual(own, []);
});
