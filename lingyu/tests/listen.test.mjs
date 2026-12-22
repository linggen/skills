// The listening step: a unit's VOA recording (tools/voa-audio.mjs), kept out of the app and fetched by content hash (assets.json), and
// played in a spoken lesson only on a device that holds it (apply.mjs listenOf; live.mjs listeningOf).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { make } from '../core/index.mjs';
import { call, tailsFrom } from '../scripts/lesson.mjs';
import { readShipped, heldFiles } from '../scripts/store.mjs';
import { voiceTools, listeningOf, nextUnit, listenAfter, callPlays, asksToListen, declinesListening, sayFrames, PLAY_RECORDING, PAGE_TOOLS } from '../scripts/live.mjs';
import { recordingOf, packsOf, sourcedUnits, creditOf, SKILL } from '../tools/voa-audio.mjs';
import { buildManifest, manifestText, readPacks } from '../../scripts/build-assets-manifest.mjs';

const REPO = path.resolve(SKILL, '..');
const shipped = readShipped();
const units = Object.values(shipped.ladders).flatMap(l => l.bands.flatMap(b => b.units.map(u => ({ ...u, listen: l.listen && l.listen[u.id] }))));
const withClip = units.filter(u => u.listen);

test('a recording is the unit\'s own VOA lesson\'s MP3, in the skill, credited to VOA; only a unit with a checked source has one', () => {
  assert.ok(withClip.length >= 1);
  for (const ladder of Object.values(shipped.ladders)) for (const id of Object.keys(ladder.listen || {})) assert.ok(ladder.bands.some(band => band.units.some(u => u.id === id)), id + ' is a unit');
  for (const unit of withClip) {
    assert.deepEqual(Object.keys(unit.listen).sort(), ['credit', 'file', 'from', 'page', 'seconds', 'title']);
    assert.ok(unit.source && unit.listen.page === unit.source.url, unit.id);
    assert.match(unit.listen.from, /^https:\/\/voa-audio\.voanews\.eu\/[^?]+(?<!_hq)\.mp3$/);
    assert.match(unit.listen.file, new RegExp(`^audio/[a-z-]+/${unit.id}\\.mp3$`));
    assert.equal(unit.listen.credit, creditOf(unit.source));
    assert.match(unit.listen.credit, /^Audio: Voice of America, .+ Public domain\.$/);
    assert.ok(Number.isInteger(unit.listen.seconds) && unit.listen.seconds > 30 && unit.listen.seconds < 900, unit.id);
    assert.ok(fs.statSync(path.join(SKILL, unit.listen.file)).isFile(), unit.listen.file);
  }
  // Every sourced unit was looked at: it has a recording, or `none` says why.
  for (const [stem, ladder] of Object.entries(shipped.ladders)) {
    const file = path.join(SKILL, 'references/listen', stem + '.json');
    if (!fs.existsSync(file)) continue;
    const { none } = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const unit of sourcedUnits(ladder)) assert.ok((ladder.listen || {})[unit.id] || typeof none[unit.id] === 'string', `${unit.id}: a recording, or why none`);
  }
});

test('the recording rule: the plain MP3 the page links, never the _hq copy; none, or two recordings, is no recording', () => {
  const a = 'https://voa-audio.voanews.eu/vle/2017/11/21/abc.mp3';
  const hq = 'https://voa-audio.voanews.eu/vle/2017/11/21/abc_hq.mp3';
  assert.deepEqual(recordingOf(`<a href="${hq}?download=1">x</a><a href="${a}">y</a><a href="${a}?download=1">`), { url: a });
  assert.ok(recordingOf('<video src="https://voa-video-ns.akamaized.net/x_240p.mp4">').why);
  assert.ok(recordingOf(`"${a}" "https://voa-audio.voanews.eu/vle/2017/11/21/def.mp3"`).why);
});

test('LOCK: assets.json is exactly what the builder makes from the recordings, one pack per unit; SKILL.md declares it; the app leaves the files out', () => {
  const STALE = 'lingyu/assets.json is stale — rebuild: node scripts/build-assets-manifest.mjs lingyu --packs "node tools/voa-audio.mjs --packs"';
  const actual = fs.readFileSync(path.join(SKILL, 'assets.json'));
  assert.ok(actual.equals(Buffer.from(manifestText(buildManifest(SKILL, readPacks('node tools/voa-audio.mjs --packs', SKILL))))), STALE);
  const { files } = JSON.parse(actual);
  assert.deepEqual(files.map(f => [f.path, f.pack]).sort(), withClip.map(u => [u.listen.file, u.id]).sort());
  assert.deepEqual(packsOf(SKILL).files.map(f => f.pack), withClip.map(u => u.id));
  const front = /^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8'))[1];
  assert.match(front, /^app:\n(?: {2}[^\n]*\n)*? {2}assets: assets\.json$/m);
  // git archive (the app's packaging, GitHub's tarballs) honours export-ignore.
  const listed = execFileSync('git', ['archive', '--format=tar', 'HEAD', '--', 'lingyu/SKILL.md'], { cwd: REPO }).length > 0;
  assert.ok(listed);
  assert.match(fs.readFileSync(path.join(REPO, '.gitattributes'), 'utf8'), /^lingyu\/audio export-ignore$/m);
});

test('the Mac holds a recording the skill folder holds (an install from the repo)', () => {
  const home = fs.mkdtempSync(path.join(fs.realpathSync(path.join(SKILL, 'tests')), '.held-'));
  try {
    const all = heldFiles({ LINGYU_HOME: home });
    assert.deepEqual(all.sort(), withClip.map(u => u.listen.file).sort(), 'the worktree holds every file');
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

// A spoken Begin for a student judged A2–B1: the course enters B1 at its first unit.
const DEVICE = { device: 'mac', now: '2026-11-20T12:00:00.000Z' };
const LINES = [{ who: 'teacher', text: 'Tell me about your week.' }, { who: 'student', text: 'I go to office every day.' }];
const log = [
  make('session', { language: 'en', scene: 'work', started: '2026-11-20T10:00:00.000Z', minutes: 12, lines: LINES }, { ...DEVICE, id: 's1' }),
  make('finding', { session: 's1', level: { low: 'A2', high: 'B1' }, strengths: [], weaknesses: [], words: [] }, { ...DEVICE, id: 'f1' }),
];
function begin(held) {
  const env = { now: '2026-11-27T10:00:00.000Z', device: 'mac', utcOffsetMinutes: 0, language: 'en', sessionId: '', tail: tailsFrom('ab'), chats: { 'chat-main': { skill: 'lingyu', save: '', rows: [] } }, ...(held ? { held } : {}) };
  const state = { lines: log.map(r => [r]), records: log, openTalk: null, tries: {}, guided: {}, sync: null };
  const out = call('begin', { for: 'page', language: 'en', scene: 'work', talk_session: 'chat-main', mode: 'live' }, state, env, shipped);
  assert.equal(out.reply.ok, true, JSON.stringify(out.reply));
  return out.reply;
}

test('a held recording gives the lesson its listening step: the line, the tool, the clip with its credit, and the words she is told', () => {
  const reply = begin(withClip.map(u => u.listen.file));
  const unit = units.find(u => u.id === reply.talk.aim.unit);
  assert.ok(unit.listen, 'the first B1 unit has a recording: ' + unit.id);
  assert.match(reply.instruction, /After teaching, call play_recording\./);
  assert.ok(reply.tools.some(t => t.name === PLAY_RECORDING));
  assert.deepEqual(reply.listening.clip, { file: unit.listen.file, title: unit.listen.title, credit: unit.listen.credit, seconds: unit.listen.seconds });
  for (const key of ['plays', 'none', 'again']) assert.equal(typeof reply.listening.words[key], 'string');
  assert.ok(PAGE_TOOLS.includes(PLAY_RECORDING), 'the page answers it');
});

test('a recording not held yet: no step at all — no line, no tool, no clip — and the lesson goes on as before', () => {
  for (const held of [null, []]) {
    const reply = begin(held);
    assert.doesNotMatch(reply.instruction, /play_recording|recording/i);
    assert.ok(!reply.tools.some(t => t.name === PLAY_RECORDING));
    assert.equal(reply.listening, undefined);
  }
});

test('next_unit carries the next unit\'s recording when held; the typed teacher\'s Look never sees one', () => {
  const [a, b] = withClip.map(({ listen, ...unit }) => ({ ...unit, clip: listen }));
  const card = ({ clip, ...u }) => ({ band: 'B1', number: 1, total: 8, unit: u, review: {} });
  const look = { ok: true, stage: 'lesson', open_talk: { aim: { unit: a.id } }, course_lesson: { ...card(a), then: { ...card(b), listen: b.clip } } };
  assert.equal(nextUnit(look).listen, b.clip);
  assert.match(nextUnit(look).card, /After teaching, call play_recording\./);
  const only = listeningOf(look);
  assert.equal(only.clip, null, 'today\'s unit has none held: the page answers her call with `none` until she goes on');
  assert.ok(voiceTools(look).some(t => t.name === PLAY_RECORDING));
  const state = { lines: log.map(r => [r]), records: log, openTalk: null, tries: {}, guided: {}, sync: null };
  const env = { now: '2026-11-27T10:00:00.000Z', device: 'mac', utcOffsetMinutes: 0, language: 'en', sessionId: '', tail: tailsFrom('cd'), chats: { 'chat-main': { skill: 'lingyu', save: '', rows: [] } }, held: withClip.map(u => u.listen.file) };
  const begun = call('begin', { for: 'page', language: 'en', scene: 'work', talk_session: 'chat-main', mode: 'typed' }, state, env, shipped);
  assert.equal(begun.reply.ok, true);
  const seen = call('look', { for: 'ling' }, { ...state, openTalk: begun.changes.openTalk }, env, shipped).reply;
  assert.ok(seen.course_lesson, 'the typed lesson has its card');
  assert.doesNotMatch(JSON.stringify(seen), /voa-audio|"listen"|play_recording/);
});

// The rule of when the device starts it itself, on lines of the real voice (build 77, and 18 lessons of 2026-12-22): the phone runs the same file.
const CASES = JSON.parse(fs.readFileSync(path.join(SKILL, 'tests/listen-cases.json'), 'utf8'));
test('the step the cases are of is the one a lesson hands over', () => {
  const { clip, ...step } = begin(withClip.map(u => u.listen.file)).listening;
  const { clip: _, ...inCases } = CASES.listening;
  assert.deepEqual(inCases, step, 'the words, lines or patterns changed: put them in tests/listen-cases.json, and in the phone\'s copy of it');
});
test('she announced it, they asked, or it is due and she forgot: the device starts it; else it does not', () => {
  for (const { why, now, act } of CASES.after) assert.equal(listenAfter(CASES.listening, now), act, why);
  assert.equal(listenAfter(null, { said: "Now, let's listen.", clip: true }), null, 'no step');
  for (const { why, played, theirs, plays } of CASES.calls) assert.equal(callPlays(CASES.listening, { played, theirs }), plays, why);
  for (const { theirs, is } of CASES.asks) assert.equal(asksToListen(CASES.listening, theirs), is, theirs);
  for (const { theirs, is } of CASES.declines) assert.equal(declinesListening(CASES.listening, theirs), is, theirs);
});

// What Ling's text side is told of 灵语 (Progress, the phone's lingyu_progress): the next unit's recording when this device holds it, so it
// never looks for one elsewhere (on build 77 it searched the music library and told her there was none).
test('Progress says the next unit\'s recording when this device holds it, and null when it does not', () => {
  const state = { lines: log.map(r => [r]), records: log, openTalk: null, tries: {}, guided: {}, sync: null };
  const env = held => ({ now: '2026-11-27T10:00:00.000Z', device: 'mac', utcOffsetMinutes: 0, language: 'en', sessionId: '', tail: tailsFrom('ef'), chats: {}, ...(held ? { held } : {}) });
  const reply = call('progress', { for: 'ling' }, state, env(withClip.map(u => u.listen.file)), shipped).reply;
  assert.equal(reply.ok, true, JSON.stringify(reply));
  const unit = units.find(u => u.id === reply.recording.unit);
  assert.ok(unit && unit.listen);
  assert.deepEqual(reply.recording, { unit: unit.id, point: unit.point.name, title: unit.listen.title, seconds: unit.listen.seconds, credit: unit.listen.credit });
  for (const held of [null, []]) assert.equal(call('progress', { for: 'ling' }, state, env(held), shipped).reply.recording, null);
});

// Real voice, 2026-12-22: she read the note about the recording's end aloud, whole. What she is to say is in no message now.
test('a line of the step is asked for in the reply\'s own instructions, her tools shut; only a hidden tag is put in the talk', () => {
  const { lines } = CASES.listening;
  for (const [name, line] of Object.entries(lines)) {
    assert.deepEqual(sayFrames('alibaba', line), [
      { type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: line.tag }] } },
      { type: 'response.create', response: { instructions: line.say, tool_choice: 'none' } },
    ]);
    assert.match(line.tag, /^\[[^\]]{1,40}\]$/, name);
    assert.ok(line.say.includes(line.tag), name);
    assert.deepEqual(sayFrames('google', line), []);
  }
  assert.match(lines.heard.say, /"How much of it did you follow\?"$/);
  assert.match(lines.stopped.say, /"Do you want to go on with the lesson\?"$/);
});

test('a unit with no recording says so while the tool is offered', () => {
  const [a, b] = withClip.map(({ listen, ...unit }) => ({ ...unit, clip: listen }));
  const card = ({ clip, ...u }) => ({ band: 'B1', number: 1, total: 8, unit: u, review: {} });
  const look = then => ({ ok: true, stage: 'lesson', open_talk: { aim: { unit: a.id } }, course_lesson: { ...card(a), listen: a.clip, then } });
  assert.match(nextUnit(look(card(b))).card, /This unit has no recording\./);
  assert.doesNotMatch(nextUnit(look({ ...card(b), listen: b.clip })).card, /no recording/);
});
