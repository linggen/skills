// Health on the walk: the phone's doors (what a paired phone sends and reads), the agent's tools, and the page.
import assert from 'node:assert/strict';
import zlib from 'node:zlib';

const b64 = (doc) => Buffer.from(JSON.stringify(doc)).toString('base64');
const gz = (doc) => zlib.gzipSync(JSON.stringify(doc)).toString('base64');
const now = () => new Date().toISOString();

/// What one account's phone sends: its registers, a workout that just ended, a step count; and a line it logs.
async function send(me) {
  const pulled = await me.tool('health', 'PhonePull', { payload: b64({ device: `${me.mark}-phone`, names: ['profile.json'] }) });
  assert.equal(pulled.last?.ok, true, pulled.text);
  const mirror = pulled.last.mirror_id;
  const pushed = await me.tool('health', 'PhonePush', { payload: gz({ device: `${me.mark}-phone`, mirror_id: mirror, registers: { 'profile.json': { name: me.mark, written_at: now() } } }) });
  assert.equal(pushed.last?.ok, true, pushed.text);
  const start = new Date(Date.now() - 40 * 60e3).toISOString();
  const rows = [
    { type: 'workouts', uuid: `${me.mark}-w`, start, end: new Date(Date.now() - 10 * 60e3).toISOString(), duration_s: 1800, activity: `${me.mark} run`, source: me.mark },
    { type: 'steps', uuid: `${me.mark}-s`, start, value: 6000, source: me.mark },
  ];
  const filed = await me.tool('health', 'PhoneSamples', { payload: gz({ device: `${me.mark}-phone`, mirror_id: mirror, rows }) });
  assert.deepEqual([filed.last?.ok, filed.last?.added], [true, 2], filed.text);
  const logged = await me.tool('health', 'Log', { text: `${me.mark} knee is fine` });
  assert.equal(logged.last?.ok, true, logged.text);
}

async function read(me) {
  const report = await me.tool('health', 'Report');
  assert.equal(report.last?.ok, true, report.text);
  const ledger = await me.tool('health', 'Ledger');
  assert.equal(ledger.last?.ok, true, ledger.text);
  const page = await me.get('/apps/health/data/notes.jsonl');
  return { profile: report.last.profile?.name ?? null, types: Object.keys(ledger.last.types).sort(), page: page.status, notes: page.status === 200 ? page.text : '' };
}

export default {
  app: 'health',
  seed: send,
  read,
  empty: { profile: null, types: [], page: 404, notes: '' },
  async use(me) {
    await send(me);
    const now = await read(me);
    assert.deepEqual([now.profile, now.types, now.page], [me.mark, ['steps', 'workouts'], 200]);
    assert.ok(now.notes.includes(me.mark));
    if (me.phone) return;
    // The page's own buttons, and its settings.
    const said = await me.page('health', `
      import { verb } from '@/bash.js';
      const r = await verb('report'); const c = await verb('config'); await verb('log', '${me.mark} from the page');
      say({ profile: r.profile?.name, config: c.config });`);
    assert.deepEqual(said, { profile: me.mark, config: {} });
  },
  files: ['data/state.json', 'data/profile.json', 'data/notes.jsonl', 'data/world.json'],
  quests: 'health.json',
  shared: ['config.json'],
  // Reading as the home account writes the mirror's identity again (the same bytes) and nothing else.
  homeWrites: [],
};
