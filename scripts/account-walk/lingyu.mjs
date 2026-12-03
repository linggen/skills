// Lingyu on the walk: a live lesson from Begin to End through the page's door, in a chat of the account's own, its
// records, the lines another device would take, a scratch save; and another account's chat, which is never read.
import assert from 'node:assert/strict';

async function lesson(me, world) {
  const chat = await me.session('lingyu');
  const run = (tool, args) => me.tool('lingyu', tool, args, { session: chat });
  const begun = await run('Begin', { language: 'en', scene: 'first_meeting', talk_session: chat, mode: 'live' });
  assert.equal(begun.last?.ok, true, begun.text);
  const talk = begun.last.talk.id;
  const said = ['I like the harbour at night', 'yesterday I goed there with my brother', 'we eat noodles and look the boats', 'he is live near the bridge since five years', 'tomorrow we will going again'];
  for (const [who, words] of said.flatMap((line, i) => [['ling', `Question ${i + 1}: tell me more, please.`], ['student', `${me.mark} ${line}`]])) {
    const heard = await run('Heard', { talk, who, text: words, ...(who === 'student' ? { src: 'device' } : {}) });
    assert.equal(heard.last?.ok, true, heard.text);
  }
  const ended = await run('End', { talk });
  assert.equal(ended.last?.ok, true, ended.text);
  world.chats ??= {};
  world.chats[me.who] = chat;
  return chat;
}

async function read(me) {
  const view = await me.tool('lingyu', 'View', {});
  assert.equal(view.last?.ok, true, view.text);
  const lines = await me.tool('lingyu', 'Lines', {});
  assert.equal(lines.last?.ok, true, lines.text);
  const page = await me.get('/apps/lingyu/data/log.jsonl');
  return { lines: JSON.stringify(lines.last).includes(me.mark), page: page.status, log: page.status === 200 && page.text.includes(me.mark) };
}

export default {
  app: 'lingyu',
  seed: lesson,
  read,
  empty: { lines: false, page: 404, log: false },
  async use(me, world) {
    // Another account's lesson: not by naming its chat, nor as a call made from it.
    const theirs = world.chats['u-home'];
    const named = await me.tool('lingyu', 'Begin', { language: 'en', scene: 'first_meeting', talk_session: theirs });
    assert.deepEqual(named.last?.refused, [{ path: 'talk_session', why: 'not_lingyu_session' }], named.text);
    const asIt = await me.tool('lingyu', 'Begin', { language: 'en', scene: 'first_meeting', talk_session: theirs }, { session: theirs });
    assert.equal(asIt.status, 403, asIt.text);
    await lesson(me, world);
    const now = await read(me);
    assert.deepEqual(now, { lines: true, page: 200, log: true });
    // A scratch save is a folder of its own in the account's data.
    const trial = await me.session('lingyu', { save: 'walk' });
    const looked = await me.tool('lingyu', 'View', {}, { session: trial });
    assert.equal(looked.last?.ok, true, looked.text);
  },
  files: ['data/log.jsonl', 'data/device.json', 'data/saves/walk/device.json'],
  quests: 'lingyu.json',
  shared: [],
  homeWrites: [],
};
