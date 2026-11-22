// Test helpers for the Lingyu app. Node-only (reads files); the pure files under test never do.
import { readFileSync } from 'node:fs';
import { parseRows } from '../scripts/transcript.mjs';
import { apply, chatsToRead } from '../scripts/apply.mjs';
import { sessionFixtures, analysisFixtures } from '../core/test/support.mjs';

export { sessionFixtures, analysisFixtures };
export const here = path => new URL(path, import.meta.url);
export const readText = path => readFileSync(here(path), 'utf8');
export const readJson = path => JSON.parse(readText(path));

export const FIRST_MEETING = readJson('../scripts/first-meeting.json');
export const SCENES = readJson('../scripts/scenes.json').scenes.map(s => s.id);

// ---- a chat session's messages.jsonl, built from a fixture talk -------------------------------------
const row = (fromId, content, timestamp, more) => ({ agent_id: 'ling', from_id: fromId, to_id: 'ling', content, timestamp, is_observation: false, ...more });

// The rows a real talk leaves: its lines, with the noise around them (a hidden prompt, a tool call and
// its result, a row of another place, a blank row). `start` is the unix second of the first line.
export function talkRows(fixture, start) {
  const n = fixture.lines.length;
  const gap = Math.min(180, Math.round((fixture.minutes * 60) / (n - 1)));
  const rows = [];
  fixture.lines.forEach((line, i) => {
    const at = start + i * gap;
    if (i % 9 === 0) rows.push(row('user', '[HIDDEN] [page tag]', at, {}));
    if (i % 7 === 3) rows.push(row('ling', '{"tool":"Look"}', at, { is_observation: true }));
    if (i % 7 === 3) rows.push(row('system', 'Tool Look: {"ok":true}', at, { is_observation: true }));
    if (i % 11 === 5) rows.push(row('user', 'a sentence typed in another app', at, { place: 'cfo' }));
    if (i === 4) rows.push(row('user', '   ', at, {}));
    rows.push(row(line.who === 'student' ? 'user' : 'ling', line.text, at, {}));
  });
  return rows;
}

export const jsonl = rows => rows.map(r => JSON.stringify(r)).join('\n') + '\n';

// ---- a world: what store.mjs would hold, in memory ----------------------------------------------------
export function makeWorld() {
  const world = {
    records: [],
    openTalk: null,
    tries: {},
    guided: {},
    sessionId: null,
    save: '',
    chats: {},
    counter: 0,
    now: '2026-11-02T19:30:00.000Z',
    ctxFor: who => ({
      for: who,
      now: world.now,
      device: 'mac-test01',
      utcOffsetMinutes: 0,
      newId: prefix => prefix + '-' + String(++world.counter).padStart(4, '0'),
      meaningLanguage: 'English',
      firstMeeting: FIRST_MEETING,
      scenes: SCENES,
      sessionId: world.sessionId,
      save: world.save,
      chats: world.chats,
    }),
  };
  // Run a verb the way door.mjs does: only the chats chatsToRead names are in ctx, then apply the changes.
  world.call = (verb, args, { who = 'page', now } = {}) => {
    if (now) world.now = now;
    const state = { records: world.records, openTalk: world.openTalk, tries: world.tries, guided: world.guided };
    const wanted = new Set(chatsToRead(verb, args || {}, state, world.sessionId));
    const ctx = world.ctxFor(who);
    ctx.chats = Object.fromEntries(Object.entries(world.chats).filter(([id]) => wanted.has(id)));
    const out = apply(verb, args || {}, state, ctx);
    world.records = world.records.concat(out.changes.records);
    if ('openTalk' in out.changes) world.openTalk = out.changes.openTalk;
    if ('tries' in out.changes) world.tries = out.changes.tries;
    if ('guided' in out.changes) world.guided = out.changes.guided;
    return out.reply;
  };
  world.talkId = () => (world.openTalk ? world.openTalk.id : 'no-open-talk'); // End names the talk it ends
  world.setChat = (id, text, skill = 'lingyu') => { world.chats[id] = { skill, rows: parseRows(text) }; };
  return world;
}

// Play a fixture talk through Begin and End on a world; returns the session id and the End reply.
export function playTalk(world, fixture, { chat = 'chat-main', scene = 'daily_life' } = {}) {
  // The chat already holds rows from before the talk; they must never become its lines.
  if (!world.chats[chat]) world.chats[chat] = { skill: 'lingyu', rows: [row('user', 'a line from before the talk', 1, {}), row('ling', 'an older teacher line', 2, {})] };
  const existing = world.chats[chat].rows;
  const startSec = Math.floor(Date.parse(fixture.started) / 1000);
  const begin = world.call('begin', { language: fixture.language, scene, talk_session: chat }, { now: fixture.started });
  if (!begin.ok) return { begin };
  const rows = existing.concat(talkRows(fixture, startSec + 1));
  world.chats[chat] = { skill: 'lingyu', rows };
  const endAt = new Date(Date.parse(fixture.started) + fixture.minutes * 60000).toISOString();
  const end = world.call('end', { talk: begin.talk.id }, { now: endAt });
  return { begin, end, session: begin.talk.id };
}
