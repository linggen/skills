// build.mjs — bundles 撒豆布阵's play (src/) into scripts/games/sadoushou/sadoushou.min.mjs. Phaser and the engine stay OUT
// of the bundle: `phaser` → the shared scripts/vendor/phaser.min.mjs, `sadoushou-core` → ./core.js beside the bundle
// (the engine is plain source, tested headless). Then the font subset (font.py) and the source hash.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceHash } from './hash.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../scripts/games/sadoushou');
const shared = {
  name: 'shared',
  setup(b) {
    b.onResolve({ filter: /^phaser$/ }, () => ({ path: '../../vendor/phaser.min.mjs', external: true }));
    b.onResolve({ filter: /^sadoushou-core$/ }, () => ({ path: './core.js', external: true }));
    // 结印's spellbook and flight (what a spell does and how it looks) stay OUT too: the board reads the one live copy beside
    // its engine, never a copy frozen into the bundle (games/jieyin/spellbook.js — the one place).
    b.onResolve({ filter: /scripts\/games\/jieyin\/[a-z-]+\.js$/ }, (a) => ({ path: `../jieyin/${a.path.split('/').pop()}`, external: true }));
    // the beasts' skills (their names, what they do) likewise: games/beast-skills.js, the one table, read live beside the engine
    b.onResolve({ filter: /scripts\/games\/beast-skills\.js$/ }, () => ({ path: '../beast-skills.js', external: true }));
  },
};
await build({
  entryPoints: [join(here, 'src/main.js')], outfile: join(out, 'sadoushou.min.mjs'), bundle: true, format: 'esm',
  minify: !process.env.SADOU_DEBUG, target: 'es2022', legalComments: 'none', logLevel: 'warning', plugins: [shared],
  banner: { js: '/* 撒豆布阵 — built by tools/sadoushou/build.mjs from tools/sadoushou/src; do not edit. Loads Phaser 3.90.0 (MIT) from scripts/vendor/phaser.min.mjs. */' },
});
execFileSync('python3', [join(here, 'font.py')], { stdio: 'inherit' });
writeFileSync(join(out, 'source.json'), JSON.stringify({ source: sourceHash(here) }) + '\n');
console.log('built →', out);
