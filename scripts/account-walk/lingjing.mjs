// Lingjing on the walk: a game begun, moved, kept in a slot and read; the menu; the play log; a scratch save; the
// cloud save of the account signed in here; and a picture of another account, which no verb takes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const verb = (me, name, flags = {}) => me.tool('lingjing', 'Verb', { verb: name, flags: Object.entries(flags).map(([k, v]) => `--${k}=${v}`) });

async function play(me, world, root) {
  const begun = await verb(me, 'init');
  assert.equal(begun.last?.ok, true, begun.text.slice(0, 600));
  const kept = await verb(me, 'save', { title: `${me.mark} slot` });
  assert.equal(kept.last?.ok, true, kept.text.slice(0, 600));
  assert.equal((await verb(me, 'quest', { action: 'menu' })).last?.kept, true);
  const tracked = await verb(me, 'track', { events: JSON.stringify([]), batch: 'walk-0001' });
  assert.equal(tracked.last?.ok, true, tracked.text);
  fs.mkdirSync(path.join(root, 'pictures'), { recursive: true });
  fs.writeFileSync(path.join(root, 'pictures', `${me.mark}.png`), `${me.mark} picture`);
}

async function read(me) {
  const state = await me.get('/apps/lingjing/data/state.json'); // first: any verb begins a game where there is none
  const saves = await verb(me, 'saves');
  assert.equal(saves.last?.ok, true, saves.text.slice(0, 600));
  return { slots: (saves.last.saves ?? []).map((s) => s.title).filter(Boolean), state: state.status, run: state.json?.run ?? null };
}

export default {
  app: 'lingjing',
  async seed(me, world) {
    await play(me, world, world.homeData('lingjing'));
    const synced = await me.call('POST', '/api/skill-cloud/lingjing/sync', {});
    assert.equal(synced.status, 200, synced.text);
  },
  read,
  empty: { slots: [], state: 404, run: null },
  async use(me, world) {
    const root = path.join(world.accountRoot(me.who), 'apps/lingjing/data');
    await play(me, world, root);
    const now = await read(me);
    assert.deepEqual([now.slots, now.state], [[`${me.mark} slot`], 200]);
    assert.equal((await me.get(`/apps/lingjing/data/pictures/${me.mark}.png`)).text, `${me.mark} picture`);
    assert.equal((await me.get('/apps/lingjing/data/pictures/HOMEMARK.png')).status, 404);
    // A scratch save is a folder of its own in the account's data.
    const scratch = await verb(me, 'init', { save: 'walk' });
    assert.equal(scratch.last?.ok, true, scratch.text.slice(0, 600));
    // The builder's book tool keeps nothing for an account with no reading of its own.
    const book = await me.tool('lingjing', 'BookChanges', { flags: ['--do=confirm', '--id=h01', '--item=1', '--rev=x', '--crev=x'] });
    assert.ok(!/confirmed_at/.test(book.stdout), book.text.slice(0, 400));
    // Linggen's language is this Mac's: the phone of another account does not set it.
    const lang = async () => (await (await fetch(`${world.base}/api/user/language`)).json()).language;
    const was = await lang(), other = /^zh/.test(was) ? 'en' : 'zh';
    const set = await verb(me, 'lang', { lang: other });
    assert.equal(set.last?.refused, me.phone ? 'lang-not-saved' : undefined, set.text.slice(0, 400));
    assert.equal((await lang()).slice(0, 2), me.phone ? was.slice(0, 2) : other);
    // The cloud: this Mac syncs the save of the account signed in here alone.
    const synced = await me.call('POST', '/api/skill-cloud/lingjing/sync', {});
    assert.equal(synced.status, me.phone ? 401 : 200, synced.text);
  },
  files: ['data/state.json', 'data/log.jsonl', 'data/world.json', 'data/saves/walk/state.json'],
  quests: 'lingjing.json',
  shared: [],
  homeWrites: [],
};
