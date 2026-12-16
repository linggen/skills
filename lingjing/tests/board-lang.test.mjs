// An open board follows a language switch (Hanli 2026-11-04, 周衡's 灯谜 at the 执事堂: En → 中 switched the bar and the
// card's header, and everything inside the board stayed English). The page tells the boards in play (beat-host.js relang);
// each mount that listens (`onLang`) draws itself again in the new tongue, its play kept: a pure board through mountPure,
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beatHost } from '../scripts/beat-host.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const games = JSON.parse(read('../worlds/jiuding/games.json'));

function fakeDoc() {
  const hosts = [];
  const el = () => ({ firstChild: null, replaceChildren(n) { this.firstChild = n; } });
  return { hosts, createElement: () => el(), addHost(id) { const h = { ...el(), dataset: { mount: id } }; hosts.push(h); return h; }, querySelectorAll: () => hosts };
}

test('beat-host: relang reaches every mount in play that listens; a settled one is left alone', async () => {
  const doc = fakeDoc();
  const heard = [];
  let settle;
  const mod = { meta: { id: 'jinchat' }, mount: (node, o) => { o.onLang((to) => heard.push(to)); return new Promise((r) => { settle = r; }); } };
  const g = { taskId: 'jin-chat-ma', day: 'd', mod, state: { won: false } };
  const host = beatHost({ boardFor: () => g, lang: () => 'en', onSettled: () => {}, doc });
  doc.addHost('jin-chat-ma');
  host.attach();
  host.relang('zh');
  assert.deepEqual(heard, ['zh']);
  settle({ won: true });
  await new Promise((r) => setTimeout(r, 0));
  host.relang('en');
  assert.deepEqual(heard, ['zh'], 'over: nothing to draw again');
});

test('beat-host: a loss dealt again in place is told (onLost) — the rules count it and take its 体力', async () => {
  const doc = fakeDoc();
  const lost = [], mounts = [];
  const mod = { meta: { id: 'x' }, mount: (node, o) => new Promise((r) => { mounts.push(r); }) };
  const g = { taskId: 'b', day: 'd', mod, state: { won: false } };
  beatHost({ boardFor: () => g, lang: () => 'zh', onSettled: () => {}, onLost: (b, r) => lost.push([b.taskId, r.won]), doc, againMs: 0 }).attach(doc.addHost('b'));
  mounts[0]({ won: false });
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(lost, [['b', false]]);
  assert.equal(mounts.length, 2, 'and dealt again, as before');
});

test('the wiring: the page tells the boards after a switch; mountPure redraws; jinchat lays its lines again from their source', () => {
  const page = read('../scripts/lingjing.js');
  const sw = page.slice(page.indexOf('async function switchLang('), page.indexOf('/// The stage in its FIXED SECTIONS'));
  assert.match(sw, /beats\.relang\(lang\(\)\)/);
  assert.match(page, /onLost: \(g\) => boardLostNow\(g\)/);
  const mount = read('../scripts/games/mount.js');
  assert.match(mount, /onLang\?\.\(\(to\) => \{ lang = to; paint\(\); \}\)/);
  const jc = read('../scripts/games/jinchat.js');
  assert.match(jc, /onLang\?\.\(relang\)/);
  // The book's lines carry their source, so a switch can lay them in the other tongue.
  assert.match(jc, /text: pick\(l\.text, lang\), src: l\.text \}/);
});

test('the page follows Linggen\'s one language when it comes back into view; a scratch save keeps its own (ling-mem qABzJJYjv5)', async () => {
  const page = read('../scripts/lingjing.js');
  const fn = page.slice(page.indexOf('async function followGlobalLang()'), page.indexOf("window.addEventListener('focus', () => followGlobalLang());"));
  assert.match(fn, /if \(SCRATCH \|\| !look\) return;/);
  assert.match(fn, /fetch\('\/api\/user\/language'/);
  assert.match(fn, /await refresh\(\);\s*beats\.relang\(lang\(\)\);\s*render\(\);/);
  assert.match(page, /document\.addEventListener\('visibilitychange', \(\) => \{ if \(!document\.hidden\) followGlobalLang\(\); \}\);/);
  // The toggle is the rules' Lang, which writes the global on the real save (rules/language.mjs chooseLang).
  const { chooseLang, langNow } = await import('../scripts/rules/language.mjs');
  const posted = [];
  const fetchFn = async (url, init = {}) => { posted.push([init.method ?? 'GET', String(url), init.body ?? null]); return { ok: true, json: async () => ({ language: 'zh-Hans', pet: {} }) }; };
  const env = { LINGGEN_LANGUAGE: 'zh-Hans', LINGGEN_PORT: '1' };
  assert.equal((await chooseLang('en', { env, fetchFn })).ok, true);
  assert.deepEqual(posted.map(([m, u]) => [m, u]), [['GET', 'http://127.0.0.1:1/api/config'], ['POST', 'http://127.0.0.1:1/api/config']]);
  assert.equal(JSON.parse(posted[1][2]).language, 'en');
  assert.equal(langNow(env), 'en');
});
