// Test helpers. This file is node-only (it reads files); the core itself never does.
import { readFileSync, readdirSync } from 'node:fs';
import { make, acceptAnalysis } from '../index.mjs';

const here = path => new URL(path, import.meta.url);
export const readJson = path => JSON.parse(readFileSync(here(path), 'utf8'));
export const readText = path => readFileSync(here(path), 'utf8');
// The views must be told the student's zone; tests that do not care about it say UTC.
export const UTC = { utcOffsetMinutes: 0 };
export const coreFiles = () => readdirSync(here('../')).filter(f => f.endsWith('.mjs')).sort();

export const sessionFixtures = () => {
  const dir = '../fixtures/sessions/';
  return readdirSync(here(dir)).filter(f => f.endsWith('.json')).sort().map(f => ({ file: f, ...readJson(dir + f) }));
};
export const analysisFixtures = () => {
  const dir = '../fixtures/analyses/';
  return readdirSync(here(dir)).filter(f => f.endsWith('.json')).sort().map(f => ({ file: f, ...readJson(dir + f) }));
};

// A fixture talk as a log record (the notes `profile` and `planted` are not part of the record).
export const sessionRecord = fixture => make(
  'session',
  { language: fixture.language, scene: fixture.scene, started: fixture.started, minutes: fixture.minutes, lines: fixture.lines },
  { device: 'mac', now: fixture.started, id: fixture.id },
);

// The sessions and the good findings of all six fixture talks, as one log.
export function fixtureLog() {
  const sessions = sessionFixtures();
  const records = sessions.map(sessionRecord);
  for (const a of analysisFixtures()) {
    const session = records.find(r => r.id === a.session);
    const result = acceptAnalysis(a.good, session, records);
    records.push(make('finding', result.finding, { device: 'mac', now: session.started, id: 'finding-' + session.id }));
  }
  return records;
}

// Set a value at a dotted path; a number segment indexes an array (index = length appends).
export function setPath(target, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const holder = keys.reduce((x, k) => x[k], target);
  holder[last] = value;
  return target;
}

// ---- the portability scan, shared with lingyu/tests (the door's pure files are held to the same rule) ----
// The sources, with comments removed and string contents emptied, so that a word in a comment or
// in a message cannot trip or hide a check.
export function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}
export function stripStrings(source) {
  return source.replace(/'(?:[^'\\\n]|\\.)*'/g, "''").replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
}
// What a file must not use if it is to run in JavaScriptCore as well as node.
export const NODE_ONLY_OR_NONPORTABLE = [
  [/\bprocess\b/, 'process'],
  [/\bBuffer\b/, 'Buffer'],
  [/\brequire\b/, 'require'],
  [/\bcrypto\b/, 'crypto'],
  [/\bfs\b/, 'fs'],
  [/\bperformance\b/, 'performance'],
  [/\bglobalThis\b/, 'globalThis'],
  [/Date\.now\b/, 'Date.now (reads the clock)'],
  [/new\s+Date\s*\(\s*\)/, 'new Date() (reads the clock)'],
  [/Math\.random\b/, 'Math.random (a random source)'],
  [/localeCompare|toLocale/, 'locale-dependent comparison'],
  [/structuredClone|\.replaceAll\(|Object\.hasOwn\(|\.at\(/, 'newer than the oldest phone runtime'],
];
// What the core must never hold: a streak (a count of days in a row, or a reward for it). Days since the last lesson
// and whether homework was done are facts the teacher may hold the student to; a streak is not one.
export const NO_STREAK = /streak|in a row|打卡|连续/i;
