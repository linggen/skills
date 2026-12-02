import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

test('sample ingest reads and writes the supplied data and quest roots', t => {
  const home = mkdtempSync(join(tmpdir(), 'health-roots-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const data = join(home, 'account data'), quests = join(home, 'account quests');
  const env = { ...process.env, HOME: home, HEALTH_DIR: '', HEALTH_QUESTS: '', HEALTH_TELL: '', LINGGEN_APP_DATA: data, LINGGEN_QUESTS_DIR: quests };
  for (const dir of [data, quests]) mkdirSync(dir);
  writeFileSync(join(data, 'state.json'), JSON.stringify({ mirror_id: 'account-mirror' }));
  writeFileSync(join(quests, 'health.json'), JSON.stringify({ quests: [{ id: 'fixture' }] }));
  const input = gzipSync(JSON.stringify({ device: 'fixture-phone', mirror_id: 'account-mirror', rows: [{ type: 'steps', uuid: 'fixture', start: '2026-01-01T00:00:00Z' }] })).toString('base64');
  const script = fileURLToPath(new URL('../scripts/ingest.mjs', import.meta.url));
  const out = JSON.parse(execFileSync(process.execPath, [script, 'samples', input], { env, encoding: 'utf8' }));
  assert.equal(out.ok, true);
  assert.equal(out.mirror_id, 'account-mirror');
  assert.equal(out.added, 1);
  assert.equal(JSON.parse(readFileSync(join(data, 'state.json'), 'utf8')).devices['fixture-phone'].rows, 1);
  const menu = JSON.parse(readFileSync(join(quests, 'health.json'), 'utf8'));
  assert.equal(menu.app, 'health');
  assert.ok(menu.quests.some(q => q.id === 'fixture'));
  assert.equal(existsSync(join(home, '.linggen')), false);
});
