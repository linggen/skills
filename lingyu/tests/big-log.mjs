// big-log.mjs — a log of a student who has used the app for months, made from the fixture talks (core/fixtures): the
// same talks again on later days, each judged by its good answer, with its words and their reviews. For timing.
import { make, acceptAnalysis } from '../core/index.mjs';
import { sessionFixtures, analysisFixtures, sessionRecord } from '../core/test/support.mjs';

const DAY = 86400000;
const iso = ms => new Date(ms).toISOString();
const ROOM = 25; // a talk with its words and reviews is at most this many records

// `{ lines, records, text }`: the log's lines (a verb's records together), all `count` records, and the log file's text.
export function bigLog(count = 2000) {
  const sessions = sessionFixtures();
  const analyses = analysisFixtures();
  const lines = [];
  const records = [];
  const put = line => { lines.push(line); records.push(...line); };
  const device = 'mac-big000';
  for (let copy = 0; records.length + ROOM < count; copy++) {
    for (const fixture of sessions) {
      if (records.length + ROOM >= count) break;
      const id = 's-' + fixture.id + '-' + copy;
      const started = iso(Date.parse(fixture.started) + copy * DAY);
      const session = make('session', { language: fixture.language, scene: fixture.scene, started, minutes: fixture.minutes, lines: fixture.lines }, { device, now: started, id });
      put([session]);
      // The answer, accepted by the gate against the talk as it now stands (its quotes name this copy).
      const original = sessionRecord(fixture);
      const good = analyses.find(a => a.session === fixture.id).good;
      const found = acceptAnalysis(good, original, [original]).finding;
      const rewritten = JSON.parse(JSON.stringify(found).split('"' + fixture.id + '"').join('"' + id + '"'));
      const at = iso(Date.parse(started) + fixture.minutes * 60000);
      const finding = make('finding', { ...rewritten, say: 'A steady talk.' }, { device, now: at, id: 'finding-' + id });
      const words = finding.words.map((w, i) => make('word', { language: fixture.language, text: w.text + ' ' + copy, meaning: w.meaning, from_session: id }, { device, now: at, id: 'word-' + id + '-' + i }));
      put([finding, ...words]);
      words.forEach((w, i) => {
        for (let r = 0; r < 3; r++) put([make('review', { word: w.id, ok: r !== 1 }, { device, now: iso(Date.parse(at) + (r + 1) * DAY), id: 'review-' + w.id + '-' + r })]);
      });
    }
  }
  // Whole talks come first; single notes about the student (facts) make the count exact.
  for (let n = 0; records.length < count; n++) put([make('fact', { key: 'note_' + n, value: 'a short note ' + n }, { device, now: iso(Date.parse(sessions[0].started) + n * 1000), id: 'fact-big-' + n })]);
  return { lines, records, text: lines.map(l => JSON.stringify(l.length === 1 ? l[0] : l)).join('\n') + '\n' };
}
