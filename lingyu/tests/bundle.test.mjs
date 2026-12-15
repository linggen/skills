// The phone bundle: the lesson as one script, and what a device needs beside code. The shipped data is tested
// always; the script is built and run only where esbuild is on disk (tools/phone/node_modules, never committed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { shippedOf, parseSkill, buildPhoneBundle, esbuildOf, lessonFiles, phoneIdentity } from '../tools/phone-bundle.mjs';
import { VERBS, STAGES } from '../scripts/apply.mjs';
import { TABLES } from '../scripts/strings.js';
import { stripComments } from '../core/test/support.mjs';
import { readText, readJson, jsonl } from './support.mjs';
import { unitLog, NOW } from './briefs.mjs';

const shipped = await shippedOf();
const skill = parseSkill(readText('../SKILL.md'));

test('shipped: what the lesson reads is the skill\'s own files, every reference by name', () => {
  assert.deepEqual(shipped.firstMeeting, readJson('../scripts/first-meeting.json'));
  assert.deepEqual(shipped.scenes, readJson('../scripts/scenes.json'));
  assert.deepEqual(Object.keys(shipped.references).sort(), STAGES.map(s => 'stage-' + s).concat('free-talk', 'opening', 'opening-first', 'persona', 'refusals', 'talk', 'talk-practice', 'week', ...Object.values(shipped.ladders).map(l => l.lesson?.guide).filter(Boolean)).sort());
  assert.equal(shipped.references.week, readText('../references/week.md'));
});

test('shipped: the model\'s tools are the six, declared as in SKILL.md and without a command line', () => {
  assert.deepEqual(shipped.tools.map(t => t.name.toLowerCase()), Object.keys(VERBS).filter(v => !VERBS[v].page));
  assert.equal(shipped.tools.length, 6);
  for (const tool of shipped.tools) {
    const spec = VERBS[tool.name.toLowerCase()];
    assert.deepEqual(Object.fromEntries(Object.entries(tool.args).map(([n, a]) => [n, a.required])), spec.args, tool.name);
    assert.equal(tool.tier, spec.tier);
    assert.ok(tool.description.length > 40 && !/\n/.test(tool.description), tool.name + ' description');
    for (const [name, arg] of Object.entries(tool.args)) assert.ok(arg.type === 'string' && arg.description.length > 5, tool.name + '.' + name);
    assert.ok(!('cmd' in tool) && !('page_only' in tool));
  }
  assert.ok(skill.tools.length === 18 && skill.tools.filter(t => t.page_only).length === 12, 'the parser sees all eighteen tools');
});

test('LOCK: no tool of the model has an argument that carries a record or a student sentence, and the two sync verbs are not offered', () => {
  for (const tool of shipped.tools) {
    for (const name of Object.keys(tool.args)) assert.ok(!/^(records?|lines?|text|said|quote|words|sentence)$/.test(name), tool.name + ' has ' + name);
  }
  assert.ok(!shipped.tools.some(t => ['Lines', 'Take'].includes(t.name)));
});

test('shipped: the prompt is who Ling is on the phone, then SKILL.md\'s body, and it and every reference say nothing of one device', () => {
  assert.match(phoneIdentity(), /^You are Ling, the student's language teacher\./);
  assert.equal(shipped.prompt, phoneIdentity() + '\n\n' + readText('../SKILL.md').split(/\n---\n/).slice(1).join('\n---\n').trim() + '\n');
  assert.ok(!('identity' in shipped), 'the app reads it in the prompt and in the lesson, not beside them');
  const DEVICE = /\b(Mac|MacBook|macOS|iPhone|iPad|iOS|Android|laptop|desktop)\b/;
  assert.ok(!DEVICE.test(shipped.prompt), 'the prompt names a device: ' + DEVICE.exec(shipped.prompt));
  for (const [name, text] of Object.entries(shipped.references)) assert.ok(!DEVICE.test(text), name + ' names a device: ' + DEVICE.exec(text));
});

test('shipped: the label tables are the page\'s own, whole, in both languages', () => {
  assert.deepEqual(shipped.labels, JSON.parse(JSON.stringify({ en: TABLES.en, 'zh-Hans': TABLES['zh-Hans'] })));
  assert.ok(Object.keys(shipped.labels.en).length > 100);
  assert.deepEqual(Object.keys(shipped.labels.en).sort(), Object.keys(shipped.labels['zh-Hans']).sort());
});

test('LOCK: the phone entry reaches the lesson through lesson.mjs alone, so no record is built outside Lingyu.call', () => {
  const source = stripComments(readText('../tools/phone/entry.mjs'));
  const specifiers = [...source.matchAll(/import\s[^;]*?from\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  assert.deepEqual(specifiers.sort(), ['../../scripts/lesson.mjs', 'lingyu:shipped']);
  assert.ok(!/\bmake\s*\(/.test(source));
});

const built = await esbuildOf();
const onDisk = { skip: built ? false : 'no esbuild on disk (tools/phone/node_modules)' };

test('bundle: the script builds, is one file, and runs in a bare context as the global Lingyu', onDisk, async () => {
  const out = mkdtempSync(join(tmpdir(), 'lingyu-bundle-'));
  try {
    const result = await buildPhoneBundle({ out });
    const script = readFileSync(result.rules, 'utf8');
    assert.ok(!/node:/.test(script), 'the script reaches a node: module');
    const context = vm.createContext({});
    vm.runInContext(script, context);
    assert.deepEqual(Object.keys(context.Lingyu).sort(), ['call', 'chats', 'open', 'validate']);
    const here = JSON.parse(readFileSync(result.shipped, 'utf8'));
    assert.deepEqual(here, JSON.parse(JSON.stringify(shipped)));
    assert.deepEqual(JSON.parse(context.Lingyu.open(JSON.stringify({ log: '' }))), { records: 0, lines: 0 });
    const out1 = JSON.parse(context.Lingyu.call('look', JSON.stringify({ for: 'ling' }), JSON.stringify({ now: '2026-11-02T19:30:00.000Z', device: 'phone-aa', utcOffsetMinutes: 0, language: 'en', salt: 'ab', chats: {} })));
    assert.equal(out1.reply.stage, 'first_meeting');
    const files = lessonFiles().references;
    assert.equal(out1.reply.guide, files.persona.trim() + '\n\n' + files['stage-first_meeting'], 'the phone gives its text model the same persona and guide');
    const noSalt = { now: '2026-11-02T19:30:00.000Z', device: 'phone-aa', utcOffsetMinutes: 0, language: 'en', chats: {} };
    assert.throws(() => context.Lingyu.call('look', JSON.stringify({ for: 'ling' }), JSON.stringify(noSalt)), /salt/);
    context.Lingyu.open(JSON.stringify({ log: jsonl(unitLog()) }));
    const begin = JSON.parse(context.Lingyu.call('begin', JSON.stringify({ for: 'page', language: 'en', scene: 'work', mode: 'live', talk_session: 'chat-main' }), JSON.stringify({ ...noSalt, now: NOW, salt: 'ac', chats: { 'chat-main': { skill: 'lingyu', rows: [] } } })));
    assert.equal(begin.reply.talk.aim.unit, 'b2-02');
    const card = shipped.ladders['en-general'].bands.find(b => b.band === 'B2').units[1];
    assert.ok(begin.reply.instruction.split('\n').includes('Rule: ' + card.point.rule));
    // The phone's voice is told who she is by the phone's own assembler (her soul): the lesson's text is the place's part only, and she
    // has her text side beside her there as on the Mac.
    assert.ok(begin.reply.instruction.startsWith(files.persona.trim()), 'the lesson begins with how she teaches');
    assert.ok(!begin.reply.instruction.includes(phoneIdentity()), 'who she is is never the lesson\'s');
    assert.match(begin.reply.instruction, /your text side/);
    assert.ok(!/no other tool/.test(begin.reply.instruction));
    context.Lingyu.open(JSON.stringify({ log: jsonl(unitLog()) }));
    const withIdentity = JSON.parse(context.Lingyu.call('begin', JSON.stringify({ for: 'page', language: 'en', scene: 'work', mode: 'live', talk_session: 'chat-main' }), JSON.stringify({ ...noSalt, now: NOW, salt: 'ad', identity: 'SOUL-MARK', chats: { 'chat-main': { skill: 'lingyu', rows: [] } } })));
    assert.ok(!withIdentity.reply.instruction.includes('SOUL-MARK'), 'a host\'s identity is no longer taken: the host puts the soul in front itself');
  } finally { rmSync(out, { recursive: true, force: true }); }
});
