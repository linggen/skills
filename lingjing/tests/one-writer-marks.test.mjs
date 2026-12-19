// What a choice leaves in the world — its mark and its 恩仇簿 lines — is written in one place (rules/ledger.mjs addMark ·
// writeChoice; Hanli 2026-12-17, the story 差事 D-0): a scene's exit, a 差事's fork, a board's line, a grade's and a finding's
// mark all call it. A second writer would let one of them forget the day (`mark_days`), the once-only rule of a debt, or a
// 诺 settled — so any new line that writes `marks`, `mark_days` or the ledger outside the list fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

const WRITES = {
  marks: /\.marks\s*=[^=>]|\.marks\.push\(|\.mark_days\s*=[^=>]/,
  ledger: /\.ledger\s*=[^=>]|\.ledger\.push\(/,
  writeLedger: /\bwriteLedger\(/,
};
/* Every line that writes one, by file and why. */
const ALLOWED = {
  marks: { 'scripts/rules/ledger.mjs': [2, 'addMark: the one writer'] },
  ledger: {
    'scripts/rules/ledger.mjs': [4, 'writeLedger (an authored line), settlePromise, and Ling\'s Remember (a line and its quote)'],
    'scripts/rules/xinshi.mjs': [1, '心: her one question a day and his answer (not a choice of the story)'],
    'scripts/rules.mjs': [2, 'Undo keeps the 心 answers; a reader\'s copy of the ledger (no save written)'],
  },
  writeLedger: { 'scripts/rules/ledger.mjs': [2, 'its definition, and writeChoice — its one caller'] },
};

function sources(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['vendor', 'node_modules'].includes(e.name)) sources(p, out); continue; }
    if (/\.m?js$/.test(e.name) && !e.name.endsWith('.min.mjs')) out.push(p);
  }
  return out;
}

for (const [what, re] of Object.entries(WRITES)) {
  test(`${what}: written only where the list says why (rules/ledger.mjs writeChoice is the one door)`, () => {
    const found = {};
    for (const f of sources(path.join(ROOT, 'scripts'))) {
      const n = fs.readFileSync(f, 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l) && re.test(l)).length;
      if (n) found[path.relative(ROOT, f)] = n;
    }
    for (const [f, n] of Object.entries(found)) {
      assert.ok(ALLOWED[what][f], `${f}: writes ${what} (${n} lines) — go through rules/ledger.mjs addMark / writeChoice`);
      assert.equal(n, ALLOWED[what][f][0], `${f}: ${n} lines write ${what}, the list says ${ALLOWED[what][f][0]} (${ALLOWED[what][f][1]})`);
    }
    for (const f of Object.keys(ALLOWED[what])) assert.ok(found[f], `${f}: listed but writes no ${what} now — take it off the list`);
  });
}
