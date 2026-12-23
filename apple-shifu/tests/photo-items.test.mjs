// One photo is one item, and backed up is every file of it.
// Run: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { archiveItems, isArchived, localIdOf, photoItems } from '../scripts/photo-items.js';

const here = (p) => new URL(p, import.meta.url);
const fixture = JSON.parse(readFileSync(here('./fixtures/photo-items.json'), 'utf8'));

test('the manifest is read as photos, the same as the pipeline reads it', () => {
  const got = photoItems(fixture.rows).map((it) => [it.path, it.size, it.parts.map((p) => p.sha256).sort()]);
  assert.deepEqual(got.sort((a, b) => (a[0] < b[0] ? -1 : 1)), fixture.photos);
});

test('a Live Photo with only its picture in the archive is not backed up', () => {
  const live = photoItems(fixture.rows).find((it) => it.path === 'wireless/A/L0/001');
  assert.equal(isArchived(live, new Set(['wc'])), false);
  assert.equal(isArchived(live, new Set(['wc', 'wm'])), false);
  assert.equal(isArchived(live, new Set(['wc', 'wm', 'wo'])), true);
});

test('the page asks one place whether a photo is backed up', () => {
  const page = readFileSync(here('../scripts/media.js'), 'utf8');
  assert.equal(/\b(archiveShas|shas)\.has\(/.test(page), false, 'ask isArchived (photo-items.js)');
});

test('the archive shows one item per photo, and names all its files', () => {
  const d = '/Users/alex/Pictures/iPhone Backup/2026/05';
  const items = archiveItems([
    { dest: `${d}/IMG_1.HEIC`, size: 2 },                                      // archived by an older version
    { dest: `${d}/IMG_1.MOV`, size: 3, photo: 'A', role: 'movie' },            // its movie, sent later
    { dest: `${d}/IMG_1-original.HEIC`, size: 4, photo: 'A', role: 'original' },
    { dest: `${d}/IMG_2.JPG`, size: 1 },
    { dest: `${d}/IMG_2.MOV`, size: 1 },                                       // from the cable
    { dest: `${d}/IMG_3.JPG`, size: 1 },
    { dest: `${d}/IMG_3.PNG`, size: 1 },
    { dest: `${d}/IMG_4.JPG`, size: 1, photo: 'S', role: 'current' },          // a still and a Live Photo of one picture
    { dest: `${d}/IMG_4.MOV`, size: 1, photo: 'L', role: 'movie' },
  ]);
  assert.deepEqual(items.map((it) => [it.dest.split('/').pop(), it.size, it.dests.length]),
    [['IMG_1.HEIC', 9, 3], ['IMG_2.JPG', 2, 2], ['IMG_3.JPG', 1, 1], ['IMG_3.PNG', 1, 1], ['IMG_4.JPG', 2, 2]]);
});

test('an item knows its photo on the phone, whichever of its files came first', () => {
  assert.equal(localIdOf({ phone_path: 'wireless/C/L0/001#movie' }), 'C/L0/001');
  assert.equal(localIdOf({ phone_path: 'DCIM/100APPLE/IMG_0001.HEIC' }), null);
});
