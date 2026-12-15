import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readLadders } from '../scripts/ladder-files.mjs';
import { readShipped } from '../scripts/store.mjs';
import { lessonFiles } from '../tools/phone-bundle.mjs';
import { lifeLines, LIFE_CHARS } from '../scripts/live.mjs';

const ladders = readLadders(fileURLToPath(new URL('../references/', import.meta.url)));
const keys = (value, fields) => assert.deepEqual(Object.keys(value).sort(), fields.split(' ').sort());
function text(value, max = Infinity) {
  assert.equal(typeof value, 'string');
  assert.ok(value.trim() && value.length <= max, `${value} (maximum ${max} characters)`);
}

// A unit's life (scene, dialogue, practice, game, source) is optional, all of it or none: B2 and C1 units are taught from their point alone.
const LIFE_KEYS = ' scene dialogue practice game source';
const has = (unit, key) => Object.prototype.hasOwnProperty.call(unit, key);
const strings = (list, from, to, max) => {
  assert.ok(Array.isArray(list) && list.length >= from && list.length <= to, `${from} to ${to} items: ${JSON.stringify(list)}`);
  for (const item of list) text(item, max);
};
const CHINESE = /[\u4e00-\u9fff]/;
// What the dialogue must use, per unit: the form of the point, so a dialogue that drifts from it fails. A unit with a life but no
// entry here fails too: write its marker when its dialogue is written.
const POINT_MARKERS = {
  'b1-01': /\b(I've|You've|Have you|have you|has)\b|\b(saw|stayed|started)\b/,
  'b1-02': /\b(was|were|wasn't|weren't)\b\s+(\w+\s+)?\w+ing\b/,
  'b1-03': /\bgoing to\b|\b(I'll|we'll|you'll)\b/,
};
// The unit's own VOA lesson: our dialogue is written for the scene and topic of a "Let's Learn English" lesson (public domain); the
// credit and the page are kept. Never another site (AP and others are copyrighted).
const VOA_HOST = 'learningenglish.voanews.com';
function life(unit) {
  const { scene, dialogue, practice, game, source } = unit;
  keys(scene, 'place people task');
  text(scene.place, 70);
  text(scene.task, 80);
  assert.ok(Array.isArray(scene.people) && scene.people.length === 2);
  for (const name of scene.people) text(name, 12);
  assert.ok(Array.isArray(dialogue) && dialogue.length >= 6 && dialogue.length <= 10, 'a dialogue of 6 to 10 lines');
  for (const line of dialogue) {
    keys(line, 'who text');
    assert.ok(scene.people.includes(line.who), `${unit.id}: ${line.who} is one of the two people`);
    text(line.text, 90);
  }
  for (const name of scene.people) assert.ok(dialogue.some(line => line.who === name), `${unit.id}: ${name} speaks`);
  const marker = POINT_MARKERS[unit.id];
  assert.ok(marker, `${unit.id}: a marker of its point in POINT_MARKERS`);
  assert.ok(dialogue.filter(line => marker.test(line.text)).length >= 2, `${unit.id}: the dialogue uses its point at least twice`);
  keys(practice, 'repeat swap spot translate questions');
  strings(practice.repeat, 2, 3, 70);
  strings(practice.swap, 1, 2, 90);
  for (const item of practice.swap) assert.match(item, /Swap in: /);
  assert.ok(Array.isArray(practice.spot) && practice.spot.length >= 1 && practice.spot.length <= 2);
  for (const slip of practice.spot) { keys(slip, 'said better'); text(slip.said, 70); text(slip.better, 70); assert.notEqual(slip.said, slip.better); }
  assert.ok(Array.isArray(practice.translate) && practice.translate.length >= 2 && practice.translate.length <= 3);
  for (const item of practice.translate) { keys(item, 'zh en'); text(item.zh, 40); text(item.en, 70); assert.match(item.zh, CHINESE, 'a Chinese prompt'); assert.doesNotMatch(item.en, CHINESE); }
  strings(practice.questions, 2, 3, 80);
  strings(game, 2, 3, 80);
  keys(source, 'by url');
  assert.match(source.by, /Voice of America/);
  const url = new URL(source.url);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.hostname, VOA_HOST);
  assert.ok(lifeLines(unit).join('\n').length <= LIFE_CHARS, `${unit.id}: its life is told in ${LIFE_CHARS} characters at most (the lesson's text must fit the engine's limit; tests/live.test.mjs)`);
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
      keys(unit, 'id can_do point phrases check' + (has(unit, 'scene') ? LIFE_KEYS : ''));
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
      if (has(unit, 'scene')) life(unit);
    }
  }
});
