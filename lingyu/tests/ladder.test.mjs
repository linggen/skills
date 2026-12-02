import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readLadders } from '../scripts/ladder-files.mjs';
import { readShipped } from '../scripts/store.mjs';
import { lessonFiles } from '../tools/phone-bundle.mjs';

const ladders = readLadders(fileURLToPath(new URL('../references/', import.meta.url)));
const keys = (value, fields) => assert.deepEqual(Object.keys(value).sort(), fields.split(' ').sort());
function text(value, max = Infinity) {
  assert.equal(typeof value, 'string');
  assert.ok(value.trim() && value.length <= max, `${value} (maximum ${max} characters)`);
}

test('Mac and phone load the same declared ladders, including the English general track', () => {
  assert.ok(ladders['en-general']);
  assert.deepEqual(readShipped().ladders, ladders);
  assert.deepEqual(lessonFiles().ladders, ladders);
});

for (const [name, ladder] of Object.entries(ladders)) test(`ladder shape: ${name}.json`, () => {
  keys(ladder, 'language track title bands');
  for (const key of ['language', 'track']) assert.match(ladder[key], /^[a-z][a-z0-9-]*$/);
  assert.equal(name, `${ladder.language}-${ladder.track}`);
  text(ladder.title);
  assert.ok(Array.isArray(ladder.bands) && ladder.bands.length);
  const ids = new Set();
  let previous = '';
  for (const band of ladder.bands) {
    keys(band, 'band can_do units');
    assert.match(band.band, /^(B1|B2|C1)$/);
    assert.ok(previous < band.band, 'bands are unique and ordered');
    previous = band.band;
    text(band.can_do);
    assert.ok(Array.isArray(band.units) && band.units.length);
    for (const unit of band.units) {
      keys(unit, 'id can_do point phrases check');
      assert.match(unit.id, new RegExp(`^${band.band.toLowerCase()}-[0-9]+$`));
      assert.ok(!ids.has(unit.id), `duplicate unit ${unit.id}`);
      ids.add(unit.id);
      text(unit.can_do, 120);
      assert.match(unit.can_do, /^I can\b/);
      const { point } = unit;
      keys(point, 'name rule examples slips');
      text(point.name, 60);
      text(point.rule, 240);
      assert.ok(Array.isArray(point.examples) && point.examples.length === 3);
      for (const example of point.examples) text(example, 90);
      assert.ok(Array.isArray(point.slips) && point.slips.length === 2);
      for (const slip of point.slips) {
        keys(slip, 'said better');
        text(slip.said);
        text(slip.better);
      }
      assert.ok(Array.isArray(unit.phrases) && unit.phrases.length >= 6 && unit.phrases.length <= 8);
      for (const phrase of unit.phrases) text(phrase, 50);
      text(unit.check, 160);
    }
  }
});
