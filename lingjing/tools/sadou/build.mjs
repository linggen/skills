// build.mjs — bundles 撒豆冲关's play (src/) into scripts/games/sadou/sadou.min.mjs. Phaser and the engine stay OUT of
// the bundle: `phaser` → the shared scripts/vendor/phaser.min.mjs, `sadou-core` → ./core.js beside the bundle (the
// engine is plain source, tested headless). Then the font subset (font.py) and the source hash.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceHash } from './hash.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../scripts/games/sadou');
const shared = {
  name: 'shared',
  setup(b) {
    b.onResolve({ filter: /^phaser$/ }, () => ({ path: '../../vendor/phaser.min.mjs', external: true }));
    b.onResolve({ filter: /^sadou-core$/ }, () => ({ path: './core.js', external: true }));
    // 结印's flight and spellbook stay OUT too: the board reads the one live copy (games/jieyin/spellbook.js), as 撒豆布阵's does.
    b.onResolve({ filter: /scripts\/games\/jieyin\/[a-z-]+\.js$/ }, (a) => ({ path: `../jieyin/${a.path.split('/').pop()}`, external: true }));
  },
};
await build({
  entryPoints: [join(here, 'src/main.js')], outfile: join(out, 'sadou.min.mjs'), bundle: true, format: 'esm',
  minify: !process.env.SADOU_DEBUG, target: 'es2022', legalComments: 'none', logLevel: 'warning', plugins: [shared],
  banner: { js: '/* 撒豆冲关 — built by tools/sadou/build.mjs from tools/sadou/src; do not edit. Loads Phaser 3.90.0 (MIT) from scripts/vendor/phaser.min.mjs. */' },
});
execFileSync('python3', [join(here, 'font.py')], { stdio: 'inherit' });
writeFileSync(join(out, 'source.json'), JSON.stringify({ source: sourceHash(here) }) + '\n');
console.log('built →', out);
