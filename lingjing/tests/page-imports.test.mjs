// A page's modules load in a browser: none may reach a Node module (`node:fs`, a bare `fs`). One such import anywhere
// in the graph blanks the whole page (2026-12-07: state.mjs → rules/series.mjs → … → node:fs left index.html empty).
// Walks every page under scripts/ from its <script type="module"> entries through each literal import.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPTS = join(ROOT, 'scripts');

function pages(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return pages(p);
    return e.name.endsWith('.html') ? [p] : [];
  });
}

const entries = html => [...readFileSync(html, 'utf8').matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)]
  .map(m => m[1]).filter(src => !src.startsWith('/') && !/^https?:/.test(src))
  .map(src => join(dirname(html), src));

// Static `import … from '…'`, `import '…'`, `export … from '…'` and a literal dynamic `import('…')`.
const SPECIFIER = /(?:^|[\s;])(?:import|export)\s(?:[^'"`;]*?\sfrom\s*)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/gm;

function walk(entry) {
  const seen = new Set(), bad = [], todo = [[entry, []]];
  while (todo.length) {
    const [file, chain] = todo.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!existsSync(file)) continue;
    const at = [...chain, relative(SCRIPTS, file)];
    for (const m of readFileSync(file, 'utf8').matchAll(SPECIFIER)) {
      const spec = m[1] ?? m[2];
      if (spec.startsWith('/') || /^https?:/.test(spec)) continue; // the engine's /shared/… and absolute URLs
      if (!spec.startsWith('.')) { bad.push(`${at.join(' → ')} → ${spec}`); continue; }
      todo.push([join(dirname(file), spec), at]);
    }
  }
  return bad;
}

test('no page module reaches a Node module', () => {
  const found = pages(SCRIPTS).flatMap(html => entries(html).flatMap(walk));
  assert.deepEqual([...new Set(found)], [], 'a page module imports something only Node has');
});
