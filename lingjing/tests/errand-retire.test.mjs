// D-7 (proposal-D § 4, 2026-12-19): the old filler sources of 差事 are gone — 执事堂's east-wall daily board (quests/wall.json),
// the markets' 榜文 (quests/templates.json) and the rows that only renamed a small game (码柴 the last of them). An old save's
// errand of these kinds is let go on load, open or done, nothing paid and nothing taken back (state.mjs fitQuests, RETIRED_QUESTS),
// so it never holds a slot of the book with nothing to show.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadContent } from '../scripts/content.mjs';
import { RETIRED_QUESTS, migrate, retiredQuest } from '../scripts/state.mjs';
import { look, quest } from '../scripts/rules.mjs';

process.env.LINGJING_STAMINA_LIMIT ??= '1';
const content = loadContent();
const ROOT = path.resolve(import.meta.dirname, '..');
const NOW = new Date(2026, 9, 27, 10);
const ctx = { now: NOW, quests: [] };
const SAVE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
/* An 外门 disciple at 练气一层 at the 执事堂, with the errands of an old save: today's and yesterday's wall tags, a market's
   榜文 half-met, 码柴 met and not handed in, 收船 done — and one errand the world still gives (the 野猪). */
const OLD = {
  'wall-20261027-chaifang-tengdi': { took: '2026-10-27', have: {} },
  'wall-20261026-shanmen-quxin': { took: '2026-10-26', have: { 0: 1 } },
  'daily-20261027-bounty-yezhu': { took: '2026-10-27', have: { 0: 0 } },
  'guan-chaifang-wood': { took: '2026-10-20', have: { 0: 1 } },
  'xu-dushu-boat': { took: '2026-10-15', have: { 0: 1 }, done_at: '2026-10-15T13:54:22.680Z' },
};
const KEPT = { 'guan-houshan-yezhu': { took: '2026-10-20', have: {} } };
// The fixture is an old version: carried once to today's (its ladder and purse move then), so a load moves only the errands.
const BASE = { ...migrate({ ...SAVE, place: 'zhishi', tier: 'qi', step: 1, stamina: 100, stamina_at: NOW.toISOString(), quests: KEPT }, content), progress: 100, wealth: 37 };
const oldSave = () => ({ ...structuredClone(BASE), quests: { ...OLD, ...KEPT } });

test('the sources are gone: no wall, no 榜文, no 码柴 — and no row of the world may come back under a retired id', () => {
  const dir = path.join(content.dir, 'quests');
  for (const f of ['wall.json', 'templates.json']) assert.equal(fs.existsSync(path.join(dir, f)), false, f);
  assert.equal('walls' in content, false);
  assert.equal('notices' in content, false);
  // The lock: an authored row never takes a retired id, and none is shaped like a wall's or a market's.
  for (const q of content.quests) assert.equal(retiredQuest(q.id), false, `${q.id} is a retired errand's id`);
  assert.ok(RETIRED_QUESTS.includes('guan-chaifang-wood'));
  // Nothing posts them: at the 执事堂 and at a market, on several days, the offers are the authored rows only.
  const ids = new Set(content.quests.map((q) => q.id));
  const market = Object.values(content.places).flatMap((d) => d.places).find((p) => p.has?.shop);
  for (const place of ['zhishi', market.id]) for (let n = 0; n < 4; n += 1) {
    const now = new Date(2026, 9, 27 + n, 10);
    const offers = look({ ...oldSave(), quests: {}, place, stamina_at: now.toISOString() }, content, { now, quests: [] }).offers ?? [];
    assert.ok(offers.every((o) => ids.has(o.id)), `${place} day ${n}: ${offers.map((o) => o.id)}`);
  }
});

test('an old save holding wall tags, a 榜文 and 码柴: let go on load, nothing paid or taken; the errand still given stays; once', () => {
  const s = migrate(oldSave(), content);
  assert.deepEqual(s.quests, KEPT, 'only the 野猪 is left');
  assert.deepEqual([s.progress, s.wealth, s.bag], [BASE.progress, BASE.wealth, BASE.bag], 'nothing paid, nothing taken back');
  assert.deepEqual(migrate(s, content).quests, s.quests, 'a second load moves nothing');
  // A save without one is not touched by the fit.
  assert.equal(migrate(BASE, content).quests, BASE.quests, 'nothing to drop: the same quests');
  // The book holds the 野猪 alone, so the 执事堂 offers again (four open would have kept it full: BOOK_MAX).
  const l = look(s, content, ctx);
  assert.deepEqual(l.book.filter((r) => r.id in OLD || r.id in KEPT).map((r) => r.id), ['guan-houshan-yezhu']);
  assert.ok((l.offers ?? []).length > 0, 'the book has room: the wall\'s authored tags are offered');
  const t = quest(s, content, ctx, { action: 'take', id: l.offers[0].id });
  assert.equal(t.result.ok, true, JSON.stringify(t.result).slice(0, 200));
});

test('through the door (scripts/rules.mjs on a copy of an old save): Look shows none of them, the first move writes the save clean', () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lingjing-retire-'));
  const quests = path.join(data, 'quests');
  fs.mkdirSync(quests);
  const env = { ...process.env, LINGJING_DATA: data, LINGJING_QUESTS: quests, LINGJING_NOW: NOW.toISOString() };
  const cli = (...args) => JSON.parse(spawnSync(process.execPath, ['scripts/rules.mjs', ...args], { cwd: ROOT, env, encoding: 'utf8' }).stdout);
  try {
    fs.writeFileSync(path.join(data, 'state.json'), JSON.stringify(oldSave()));
    const l = cli('look', '--for=ling');
    const held = (l.book ?? []).map((r) => r.id);
    assert.ok(!held.some((id) => id in OLD), `the book: ${held}`);
    assert.ok(held.includes('guan-houshan-yezhu'));
    const offer = (l.offers ?? [])[0];
    assert.ok(offer, 'the book has room at the 执事堂');
    assert.equal(cli('quest', '--action=take', `--id=${offer.id}`).ok, true);
    const saved = JSON.parse(fs.readFileSync(path.join(data, 'state.json'), 'utf8'));
    assert.deepEqual(Object.keys(saved.quests).sort(), ['guan-houshan-yezhu', offer.id].sort(), 'written clean');
    assert.deepEqual([saved.progress, saved.wealth], [BASE.progress, BASE.wealth], 'nothing paid, nothing taken back');
  } finally {
    fs.rmSync(data, { recursive: true, force: true });
  }
});
