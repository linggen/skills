// tools/arcade-page.mjs — the 游戏厅's HTML as tupu-page.js draws it, in node: a stub document, the registry and level files read from
// this checkout. One page a process (tupu-page.js reads its address once, at load).
//   node tools/arcade-page.mjs <game|story|item|skill> [tester|player] [zh|en]   → the page's HTML on stdout
// tests/arcade-catalog.test.mjs runs it for each view and each audience.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const [view = 'game', who = 'tester', lang = 'zh'] = process.argv.slice(2);
const SKILL = new URL('../', import.meta.url);
const root = { innerHTML: '', textContent: '', querySelector: () => null, querySelectorAll: () => [] };
globalThis.document = { getElementById: () => root, title: '', documentElement: { lang } };
globalThis.location = { search: `?dev=1&view=${view}${who === 'player' ? '&player=1' : ''}${lang === 'en' ? '&lang=en' : ''}`, replace() {} };
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.matchMedia = () => ({ matches: false });
globalThis.fetch = async (url) => {
  try { const body = fs.readFileSync(new URL(String(url).replace(/^\.\.\//, ''), SKILL)); return { ok: true, json: async () => JSON.parse(body) }; } catch { return { ok: false }; }
};
// games/physics.js adds a script tag on a page that has a document; here it is handed the bundle it would have loaded.
globalThis.Matter = createRequire(import.meta.url)(new URL('scripts/vendor/matter-0.20.0.min.js', SKILL).pathname);
await import(new URL('scripts/tupu-page.js', SKILL));
for (let i = 0; i < 200 && !root.innerHTML; i++) await new Promise((r) => setTimeout(r, 50));
process.stdout.write(root.innerHTML);
