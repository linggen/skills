import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyChanges, call, tailsFrom } from '../scripts/lesson.mjs';
import { readShipped } from '../scripts/store.mjs';
import { NOW, unitLog, otherLog } from './briefs.mjs';

const shipped = readShipped();
const records = unitLog();
const stateFor = records => ({ records, lines: records.map(r => [r]), openTalk: null, guided: {}, tries: {} });
const base = stateFor(records);
const args = { language: 'en', scene: 'work', talk_session: 'chat-main', subject: 'a delayed meeting', focus: 'other', other: 'Verb forms after to', minutes: '20', max_minutes: '12' };
const env = { now: NOW, device: 'test', utcOffsetMinutes: 0, language: 'en', tail: tailsFrom('ab'), sessionId: 'chat-main', chats: { 'chat-main': { skill: 'lingyu', rows: [] } } };
const run = (verb, flags, state = base, files = shipped, context = env) => call(verb, flags, state, context, files);

test('Begin settles the offered unit rather than a weak point, with the same subject and length controls', () => {
  const { reply: view } = run('view', { for: 'page' });
  const offered = view.course.next.unit.id;
  assert.equal(view.offer.unit, offered);
  assert.deepEqual(view.offer.focus, []);
  const { reply, changes } = run('begin', { for: 'page', ...args });
  assert.deepEqual(reply.talk.aim, { unit: offered, then: view.course.then.unit.id, focus: [], minutes: 12, note: args.subject });
  assert.deepEqual(changes.openTalk.aim, reply.talk.aim);
  const { reply: fallback } = run('begin', { for: 'page', ...args }, base, { ...shipped, ladders: {} });
  assert.deepEqual(fallback.talk.aim, { focus: ['other'], other: args.other, minutes: 12, note: args.subject });
});

test('the B1–B2 fixture starts at B2 and uses its single weak point only in review', () => {
  const state = stateFor(otherLog());
  const first = shipped.ladders['en-general'].bands.find(b => b.band === 'B2').units[0];
  const { reply: view } = run('view', { for: 'page' }, state);
  assert.equal(view.offer.unit, 'b2-01');
  assert.equal(view.course.next.unit.id, first.id);
  const { reply } = run('begin', { for: 'page', ...args, mode: 'live' }, state);
  assert.deepEqual(reply.talk.aim, { unit: first.id, then: view.course.then.unit.id, focus: [], minutes: 12, note: args.subject });
  assert.match(reply.instruction, /Course briefing: judged B1–B2/);
  assert.doesNotMatch(reply.instruction, /Earlier weak point \(review only\):/);
  const begun = run('begin', { for: 'page', ...args }, state);
  const picture = run('look', { for: 'ling' }, applyChanges(state, begun.changes)).reply.course_lesson.review.weak_point;
  assert.equal(picture.label, args.other);
  assert.equal(picture.asked, false);
  assert.doesNotMatch(reply.instruction, /Today's aim: practise/);
});

test('a judged level whose next band is missing still gets a practice lesson', () => {
  for (const [low, high] of [['A1', 'A2'], ['C1', 'C2']]) {
    const state = stateFor(otherLog().map(r => r.kind === 'finding' ? { ...r, level: { low, high } } : r));
    const { reply } = run('begin', { for: 'page', ...args, mode: 'live' }, state);
    assert.deepEqual(reply.talk.aim, { focus: ['other'], other: args.other, minutes: 12, note: args.subject });
    assert.ok(reply.instruction.includes(`Today's aim: practise ${args.other}.`));
    assert.doesNotMatch(reply.instruction, /Course position:/);
  }
});

test('typed Look switches guides in the same stage; Analyse names the settled point', () => {
  const before = run('look', { for: 'ling' });
  assert.ok(before.reply.guide.includes(shipped.references['talk-practice'].trim()));
  const begun = run('begin', { for: 'page', ...args }, applyChanges(base, before.changes));
  const open = applyChanges(applyChanges(base, before.changes), begun.changes);
  const look = run('look', { for: 'ling' }, open);
  assert.equal(look.reply.stage, before.reply.stage);
  assert.ok(look.reply.guide.includes(shipped.references.talk.split('{{opening}}')[1].trim()));
  assert.ok(!look.reply.guide.includes(shipped.references['talk-practice'].trim()));
  assert.equal(look.reply.course_lesson.unit.id, begun.reply.talk.aim.unit);
  assert.equal(look.reply.course_lesson.then.unit.id, begun.reply.talk.aim.then);
  assert.equal(look.reply.course_lesson.review.last_point, shipped.ladders['en-general'].bands.find(b => b.band === 'B2').units[0].point.name);
  assert.ok(run('look', { for: 'ling' }, applyChanges(open, look.changes)).reply.guide_kept);
  const analysed = run('analyse', { for: 'ling', session: 'u1' });
  assert.equal(analysed.reply.ok, true);
  // The settled point is the card's own, whatever the ladder file says (no card text is written into a test).
  const settled = records.find(r => r.kind === 'session' && r.id === 'u1').aim.unit;
  const card = shipped.ladders['en-general'].bands.flatMap(b => b.units).find(u => u.id === settled);
  assert.ok(JSON.stringify(analysed.reply).includes(JSON.stringify(card.can_do).slice(1, -1)));
});
