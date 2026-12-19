import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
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

// A unit's life is optional; its source is included only when a fitting VOA lesson has been checked.
const LIFE_KEYS = ' scene dialogue practice game';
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
  'b1-04': /\bif\b/i,
  'b1-05': /\b(have to|must|should)\b/,
  'b1-06': /\b(faster|cheaper|more comfortable|best)\b/,
  'b1-07': /\b(could you tell me|do you know)\b/i,
  'b1-08': /\b(a few|a little|much|many|enough)\b/,
  'b2-01': /\b(enjoy \w+ing|need to|stopped? \w+ing|stop to)\b/i,
  'b2-02': /\b(if I (had|lived)|I'd (take|spend|look))\b/i,
  'b2-03': /\b(if (we'd|I'd)|we'd have|I'd have)\b/i,
  'b2-04': /\b(I wish|if only)\b/i,
  'b2-05': /\b(must be|might be|can't be|might have)\b/i,
  'b2-06': /\b(I'd|hadn't) (saved|forgotten|brought|realized)\b/i,
  'b2-07': /\b(used to|I'd walk)\b/i,
  'b2-08': /\b(was repaired|was sent|has been received|can be (replaced|ordered))\b/i,
  'b2-09': /\b(who|which|that)\b/i,
  'b2-10': /\b(she said|she told me|suggested testing)\b/i,
  'b2-11': /\b(although|whereas|despite|even though)\b/i,
  'b2-12': /\b(I think|I see your point|it seems to me|I'm not sure)\b/i,
  'c1-01': /\b(it seems|tends to|to some extent|arguably)\b/i,
  'c1-02': /\b(by and large|that said|as for)\b/i,
  'c1-03': /\bif I'd (rented|chosen|moved)\b/i,
  'c1-04': /\b(what I need|what matters most|it was .+ that)\b/i,
  'c1-05': /\b(put off|postpone|made a decision|reach an agreement)\b/i,
  'c1-06': /\b(hardly ideal|not exactly|far from)\b/i,
  'c1-07': /\b(could have|should have|would have|needn't have)\b/i,
  'c1-08': /\b(rarely have|not only did|had I known)\b/i,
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
  if (source) {
    keys(source, 'by url');
    assert.match(source.by, /Voice of America/);
    const url = new URL(source.url);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.hostname, VOA_HOST);
  }
  assert.ok(lifeLines(unit).join('\n').length <= LIFE_CHARS, `${unit.id}: its life is told in ${LIFE_CHARS} characters at most (the lesson's text must fit the engine's limit; tests/live.test.mjs)`);
}

// A track's lesson (optional; the general track has none): which reference runs it, where a student enters, whether it goes on to the
// next unit in the same sitting, where its words come from, and the criteria its lesson is judged on (core analysis.mjs `criteria`).
function lessonShape(ladder) {
  const { lesson } = ladder;
  keys(lesson, 'guide enter goes_on origin criteria');
  assert.ok(existsSync(fileURLToPath(new URL(`../references/${lesson.guide}.md`, import.meta.url))), `${lesson.guide}.md is a reference`);
  assert.equal(lesson.enter, 'nearest');
  assert.equal(lesson.goes_on, false);
  text(lesson.origin, 300);
  assert.ok(Array.isArray(lesson.criteria) && lesson.criteria.length >= 2 && lesson.criteria.length <= 6);
  const seen = new Set();
  for (const c of lesson.criteria) {
    assert.deepEqual(Object.keys(c).filter(k => !['key', 'label', 'sound', 'verbatim'].includes(k)), []);
    assert.match(c.key, /^[a-z][a-z0-9_]*$/);
    assert.ok(!seen.has(c.key), `criterion ${c.key} twice`);
    seen.add(c.key);
    text(c.label, 60);
    for (const flag of ['sound', 'verbatim']) assert.ok(!has(c, flag) || c[flag] === true, flag);
  }
  assert.ok(lesson.criteria.some(c => !c.sound), 'at least one criterion the words can show');
}

// A mock unit's test, its own wording: a theme, Part 1 and Part 3 questions, and a Part 2 cue card (topic, three points, one to explain).
function mockShape(unit) {
  const { mock } = unit;
  keys(mock, 'theme part1 part2 part3');
  text(mock.theme, 40);
  strings(mock.part1, 4, 4, 90);
  for (const q of [...mock.part1, ...mock.part3]) assert.match(q, /\?$/, `${unit.id}: ${q} is a question`);
  keys(mock.part2, 'topic points explain');
  text(mock.part2.topic, 90);
  assert.match(mock.part2.topic, /^Describe /);
  strings(mock.part2.points, 3, 3, 60);
  text(mock.part2.explain, 80);
  strings(mock.part3, 4, 4, 110);
  assert.doesNotMatch(JSON.stringify(mock), CHINESE);
  assert.ok(lifeLines(unit).join('\n').length <= LIFE_CHARS, `${unit.id}: its mock test is told in ${LIFE_CHARS} characters at most`);
}

test('Mac and phone load the same declared ladders, including the English general track', () => {
  assert.ok(ladders['en-general']);
  assert.deepEqual(readShipped().ladders, ladders);
  assert.deepEqual(lessonFiles().ladders, ladders);
});

for (const [name, ladder] of Object.entries(ladders)) test(`ladder shape: ${name}.json`, () => {
  keys(ladder, 'language track title title_zh bands' + (has(ladder, 'lesson') ? ' lesson' : '') + (has(ladder, 'listen') ? ' listen' : ''));
  if (has(ladder, 'lesson')) lessonShape(ladder);
  for (const key of ['language', 'track']) assert.match(ladder[key], /^[a-z][a-z0-9-]*$/);
  assert.equal(name, `${ladder.language}-${ladder.track}`);
  text(ladder.title);
  assert.match(ladder.title_zh, CHINESE, 'the track\'s name for a Chinese page');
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
      keys(unit, 'id can_do point phrases check' + (has(unit, 'scene') ? LIFE_KEYS + (has(unit, 'source') ? ' source' : '') : '') + (has(unit, 'mock') ? ' mock' : ''));
      // `listen`: the units' VOA recordings (references/listen/, tests/listen.test.mjs holds their shape), only beside a checked source.
      assert.ok(!(ladder.listen && ladder.listen[unit.id]) || has(unit, 'source'), `${unit.id}: a recording only for a unit with a checked source`);
      assert.ok(!(has(unit, 'scene') && has(unit, 'mock')), 'a unit is a scene or a mock test');
      assert.ok(!has(unit, 'mock') || has(ladder, 'lesson'), 'a mock unit is in a track with a lesson of its own');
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
      if (has(unit, 'mock')) mockShape(unit);
    }
  }
});
