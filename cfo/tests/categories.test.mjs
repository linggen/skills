// The spend categories and the kinds of money are said once, in analyze.js.
// Settings kept its own lists, and showed a savings rule as a spend category
// it could not make.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CATEGORIES, MONEY_KINDS, categorize } from '../scripts/analyze.js';

const dir = new URL('../scripts/', import.meta.url);

test('every kind of money is a kind, never a category', () => {
  assert.deepEqual([...MONEY_KINDS].sort(), ['income', 'savings', 'transfer']);
  assert.equal(CATEGORIES.some((c) => MONEY_KINDS.has(c)), false);
  assert.ok(CATEGORIES.includes(categorize('nothing anyone sells')));
});

test('only analyze.js holds either list', () => {
  const cats = CATEGORIES.map((c) => `'${c}'`).join('|');
  const list = new RegExp(`(?:(?:${cats})\\s*,\\s*){3}`);
  const kinds = /'(transfer|income|savings)'\s*,\s*'(transfer|income|savings)'\s*,\s*'(transfer|income|savings)'/;
  const own = readdirSync(dir).filter((f) => /\.(js|html)$/.test(f) && f !== 'analyze.js')
    .filter((f) => { const s = readFileSync(new URL(f, dir), 'utf8'); return list.test(s) || kinds.test(s); });
  assert.deepEqual(own, []);
});

test('Settings can make a rule of every kind', () => {
  const page = readFileSync(new URL('settings.html', dir), 'utf8');
  const labels = page.match(/KIND_LABEL = \{([^}]*)\}/)[1];
  for (const k of MONEY_KINDS) assert.match(labels, new RegExp(`\\b${k}:`));
});
