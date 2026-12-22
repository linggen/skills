// Settings → Memory: CFO's own rows, asked at the engine's memory door. It used
// to run a command line with a flag that is gone, and hid the refusal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { memoryRows, forgetRow } from '../scripts/memory-rows.js';

const door = (answer, ok = true, status = 200) => {
  const asked = [];
  return { asked, fetch: async (url, init) => { asked.push([url, JSON.parse(init.body)]); return { ok, status, json: async () => answer }; } };
};

test('it asks for the rows CFO wrote, and claims no account', async () => {
  const page = door({ ok: true, data: [{ id: 'a', content: 'Save 500 a month' }] });
  assert.deepEqual((await memoryRows(page)).map((r) => r.id), ['a']);
  assert.deepEqual(page.asked, [['/api/memory/list', { apps: ['cfo'], limit: 30 }]]);
  await forgetRow('a', page);
  assert.deepEqual(page.asked[1], ['/api/memory/delete', { id: 'a' }]);
});

test('a refusal is a failure, never an empty list', async () => {
  await assert.rejects(memoryRows(door({ ok: false, error: 'no', code: 'FORBIDDEN' }, false, 403)), /no/);
  await assert.rejects(memoryRows({ fetch: async () => ({ ok: false, status: 502, json: async () => { throw new Error('html'); } }) }), /502/);
});

test('no page runs the memory command line', () => {
  for (const f of ['settings.html', 'cfo.js']) {
    assert.doesNotMatch(readFileSync(new URL(`../scripts/${f}`, import.meta.url), 'utf8'), /ling-mem /, f);
  }
});
