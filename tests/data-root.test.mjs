// An app's data path is decided in one place. For each app on the list below, the
// strings `skills/<app>/data` and `.linggen/quests` appear only inside that app's
// root module (tests and docs excluded). A second place that spells either one
// fails here. Add an app to ROOTS when it moves onto its root module.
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

const spellings = (app) => [`skills/${app}/data`, '.linggen/quests'];
// `skills/${SKILL}/data` — the same path built from a variable
const templated = /skills\/\$\{[^}]*\}\/data/;

for (const [app, root] of Object.entries(ROOTS)) {
  test(`${app}: its data and quests paths are spelled only in ${root}`, () => {
    const rootFile = join(repo, app, root);
    assert.ok(existsSync(rootFile), `${app}: the root module ${root} is missing`);
    const strays = [];
    for (const file of codeFiles(join(repo, app))) {
      if (file === rootFile) continue;
      const text = readFileSync(file, 'utf8');
      if (spellings(app).some((s) => text.includes(s)) || templated.test(text)) strays.push(relative(repo, file));
    }
    assert.deepEqual(strays, [], `decide the path in ${app}/${root}, not here`);
  });
}
