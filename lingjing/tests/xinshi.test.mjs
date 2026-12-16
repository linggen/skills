import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadContent, lint } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, xinshi, xinshiDue, remember, VERBS } from '../scripts/rules.mjs';
import { ledgerChipHtml, WORDS } from '../scripts/cards.js';
import { stageCards, stageSlots } from '../scripts/stage.mjs';

const content = loadContent(), now = new Date('2026-12-15T12:00:00'), tomorrow = new Date('2026-12-16T12:00:00');
const fresh = () => newState(content, 'zh', now);
const joined = () => { const s = fresh(); s.companion = { ...s.companion, joined: true }; return s; };
const ctx = { now, reader: null, quests: [] };

test('one question after joining; pinned until answered, never repeated', () => {
  assert.equal(xinshiDue(fresh(), content, now), null);
  let s = joined();
  const opened = VERBS.look(s, content, ctx, {}); s = opened.state;
  const q = opened.result.xinshi;
  assert.ok(q); assert.equal(xinshiDue(s, content, now).id, q.id);
  assert.ok(stageCards(opened.result).some(c => c.card === 'xinshi'));
  assert.ok(stageSlots(opened.result, stageCards(opened.result)).main.some(c => c.card === 'xinshi'));
  const out = xinshi(s, content, ctx, { action: 'answer', id: q.id, answer: '今天很累' });
  assert.equal(out.result.ok, true);
  assert.equal(out.state.ledger.at(-1).said, '今天很累');
  assert.equal(xinshiDue(out.state, content, now), null);
  assert.notEqual(xinshiDue(out.state, content, tomorrow).id, q.id);
  const l = look(out.state, content, ctx);
  assert.ok(l.ledger.some(e => e.kind === '心' && e.said === '今天很累'));
  assert.match(ledgerChipHtml({ look: l, words: WORDS.zh, lang: 'zh' }, true), /心/);
});

test('skip is free and consumes the question', () => {
  const s = joined(), q = xinshiDue(s, content, now);
  const out = xinshi(s, content, ctx, { action: 'skip', id: q.id });
  assert.equal(out.result.ok, true);
  const expected = structuredClone(s); expected.xinshi = out.state.xinshi;
  assert.deepEqual(out.state, expected);
  assert.equal(xinshiDue(out.state, content, now), null);
  assert.notEqual(xinshiDue(out.state, content, tomorrow).id, q.id);
});

test('only the page can supply an answer; invalid and model-supplied words are refused', () => {
  const s = joined(), q = xinshiDue(s, content, now);
  for (const reader of ['ling', 'yinyue']) assert.equal(xinshi(s, content, { ...ctx, reader }, { action: 'answer', id: q.id, answer: '伪造' }).result.refused, 'page-only');
  assert.equal(xinshi(s, content, ctx, { action: 'answer', id: q.id, answer: '字'.repeat(31) }).result.refused, 'bad-answer');
  assert.equal(remember(s, content, { ...ctx, words: ['伪造'] }, { who: 'yinyue', kind: '心', what: '假问题', quote: '伪造' }).result.refused, 'bad-kind');
});

test('page command writes only its field and undo does not erase it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xinshi-'));
  try {
    fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(joined()));
    const cli = (...args) => {
      const p = spawnSync(process.execPath, [path.resolve(import.meta.dirname, '../scripts/rules.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, LINGJING_DATA: dir, LINGJING_NOW: now.toISOString() } });
      assert.equal(p.status, 0, p.stderr); return JSON.parse(p.stdout.trim().split('\n').at(-1));
    };
    const q = cli('look').xinshi;
    assert.ok(q);
    assert.equal(cli('xinshi', '--action=answer', `--id=${q.id}`, '--answer=假的', '--for=ling').refused, 'page-only');
    assert.equal(cli('xinshi', '--action=answer', `--id=${q.id}`, '--answer=我的原话').ok, true);
    assert.equal(cli('look').ledger.at(-1).said, '我的原话');
    assert.equal(cli('look').xinshi, null);
    const before = joined();
    fs.writeFileSync(path.join(dir, 'log.jsonl'), JSON.stringify({ verb: 'move', at: now.toISOString(), before }) + '\n');
    assert.equal(cli('undo').ok, true);
    assert.equal(cli('look').ledger.at(-1).said, '我的原话');
    assert.equal(cli('look').xinshi, null);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('story questions require the actual scene; bilingual content is linted', () => {
  const story = content.xinshi.questions.find(q => q.kind === 'story');
  const c = { ...content, xinshi: { questions: [story] } }, s = joined();
  assert.equal(xinshiDue(s, c, now), null);
  s.done_scenes = [story.after];
  assert.equal(xinshiDue(s, c, now).id, story.id);
  const bad = { ...content, xinshi: { questions: [{ ...story, after: 'not-a-scene', question: { zh: '问' } }] } };
  assert.ok(lint(bad).some(x => x.includes('story gate')));
  assert.ok(lint(bad).some(x => x.includes('zh and en')));
});
