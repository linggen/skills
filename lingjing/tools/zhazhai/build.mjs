// build.mjs — bundles 砸寨 (src/embed.ts + Phaser + matter-js) into one ESM file, and its fragment worker into
// another, then copies the assets beside them: everything lands in scripts/games/zhazhai/, which the skill ships.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, copyFileSync, writeFileSync } from 'node:fs';
import { sourceHash } from './hash.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../scripts/games/zhazhai');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const common = { bundle: true, format: 'esm', minify: !process.env.ZHAZHAI_DEBUG, target: 'es2020', legalComments: 'none', logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' } };
await build({ ...common, entryPoints: [join(here, 'src/embed.ts')], outfile: join(out, 'zhazhai.min.mjs'),
  banner: { js: '/* 砸寨 — a re-skin of Angry Aliens (MIT, LICENSE.txt here); Phaser 3.90.0 (MIT); matter-js 0.20.0 (MIT). Built by tools/zhazhai/build.mjs; do not edit. */' } });
await build({ ...common, entryPoints: [join(here, 'src/workers/fragmentWorker.ts')], outfile: join(out, 'fragment-worker.min.mjs') });
cpSync(join(here, 'game-assets'), out, { recursive: true });
copyFileSync(join(here, 'LICENSE'), join(out, 'LICENSE.txt'));
// The forts as plain data, and the hash of what was built from (tests/game-zhazhai.test.mjs: a source change
// without a rebuild fails there, not in Hanli's hands).
const dumped = join(here, 'node_modules/.cache/levels-dump.mjs');
await build({ ...common, minify: false, platform: 'node', entryPoints: [join(here, 'src/zhazhai/levels-dump.ts')], outfile: dumped });
const { dump } = await import(dumped);
// Each level's room for a first throw (bot.mjs windowOf, the one measure: the share of a pull grid that reaches its
// tightest target — a soft spot, or the pile a weasel hides in), measured on the bundle just built in headless Chromium:
// the number tools/series-grade.mjs grades the 柴房's rungs by. Needs playwright (cd tools && npm install).
const { fieldOf, playwrightOrNull, serve, windowOf } = await import('./bot.mjs');
const pw = playwrightOrNull();
if (!pw) throw new Error('build.mjs: playwright is needed to measure each level\'s room (cd tools && npm install)');
const levels = dump(), srv = await serve(), browser = await pw.chromium.launch();
try {
  for (const l of levels) {
    const field = await fieldOf(browser, srv.url, l.key ?? String(l.id));
    if (!field) throw new Error(`build.mjs: level ${l.key ?? l.id} did not start`);
    l.room = Math.round(windowOf(field) * 1e4) / 1e4;
  }
} finally {
  await browser.close();
  srv.close();
}
writeFileSync(join(out, 'levels.json'), JSON.stringify({ source: sourceHash(here), levels }, null, 1) + '\n');
console.log('built →', out);

