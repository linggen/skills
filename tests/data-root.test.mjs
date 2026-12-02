// An app's data path is decided in one place. For each app on the list below, the
// strings `skills/<app>/data` and `.linggen/quests` (and, for dj, `Music/DJ`, its
// sync folder) appear only inside that app's root module (tests and docs excluded).
// A second place that spells one fails here. Add an app to ROOTS when it moves onto
// its root module.
//
// One exception, because a shell, Python or perl script cannot import the root
// module: it may spell today's fallback on ONE line per file, and that line must
// also name the engine value that overrides it (LINGGEN_APP_DATA, LINGGEN_QUESTS_DIR,
// LINGGEN_SYNC_DIR). JS and HTML never spell them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');

// app -> its root module, relative to the app folder
const ROOTS = {
  lingyu: 'scripts/store.mjs',
  health: 'scripts/data-root.mjs',
  cfo: 'scripts/data-root.js',
  dj: 'scripts/data-root.js',
  'apple-shifu': 'scripts/data-root.js',
  lingjing: 'scripts/data-root.mjs',
};

const CODE = /\.(m?js|sh|pl|py|html)$/;
const SKIP_DIRS = new Set(['tests', 'test', 'doc', 'docs', 'node_modules']);

function* codeFiles(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) yield* codeFiles(join(dir, e.name)); }
    else if (CODE.test(e.name)) yield join(dir, e.name);
  }
}

// a spelling, and the engine value a script line must name to be allowed to carry it
const spellings = (app) => [
  { text: `skills/${app}/data`, env: 'LINGGEN_APP_DATA' },
  { text: '.linggen/quests', env: 'LINGGEN_QUESTS_DIR' },
  ...(app === 'dj' ? [{ text: 'Music/DJ', env: 'LINGGEN_SYNC_DIR' }] : []),
];
// `skills/${SKILL}/data` — the same path built from a variable
const templated = /skills\/\$\{[^}]*\}\/data/;
const SCRIPT_LANG = /\.(sh|pl|py)$/;

/// Whether this file spells the path somewhere it must not.
function strays(app, file, text) {
  if (!SCRIPT_LANG.test(file)) return spellings(app).some((s) => text.includes(s.text)) || templated.test(text);
  return spellings(app).some(({ text: spelled, env }) => {
    const lines = text.split('\n').filter((l) => l.includes(spelled));
    return lines.length > 1 || lines.some((l) => !l.includes(env));
  });
}

for (const [app, root] of Object.entries(ROOTS)) {
  test(`${app}: its data and quests paths are spelled only in ${root}`, () => {
    const rootFile = join(repo, app, root);
    assert.ok(existsSync(rootFile), `${app}: the root module ${root} is missing`);
    const found = [];
    for (const file of codeFiles(join(repo, app))) {
      if (file === rootFile) continue;
      if (strays(app, file, readFileSync(file, 'utf8'))) found.push(relative(repo, file));
    }
    assert.deepEqual(found, [], `decide the path in ${app}/${root}, not here`);
  });
}
