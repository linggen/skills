// A seed tapped alone is sown, and patches have no 五行 (task 4m9FFhUyIp; Hanli 2026-12-21: 「灵田播种, 点田地-种子-田-种子 可否直接点种子播种.
// 田也不用分五行了, 都随便种吧, 如何? 灵草分5行就可以了」). The rules pick where a seed tapped alone goes (rules/lingtian.mjs sowSpot: the empty
// patch where most neighbours 生 it, the first on a tie) — the page and the phone send `plant` with no patch and decide nothing. A patch's
// 五行 is gone from the one place every surface reads (Look): an old save's `soil` is read past, never shown, never a share of the speed.
// Herbs keep theirs (the 狰's food, the 饭桶, 相生).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, VERBS } from '../scripts/rules.mjs';
import { firstField, storySources } from '../scripts/rules/lingtian.mjs';
import { fieldHtml } from '../scripts/lingtian.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian;
const START = new Date(2026, 9, 25, 9, 0);
const ALL_SOWN = storySources(content).map((r) => r.herb);

process.env.LINGJING_STAMINA_LIMIT = '0';
const past = playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state;
delete process.env.LINGJING_STAMINA_LIMIT;

const run = (s, args) => VERBS.lingtian({ ...s, stamina: 90, stamina_at: START.toISOString() }, content, { now: START, quests: [] }, args);
const move = (s, args) => { const out = run(s, args); assert.equal(out.result.ok, true, JSON.stringify(out.result)); return out.state; };
const withSeeds = (seeds, patches = firstField(T).patches) => ({ ...past, lingtian: { ...firstField(T), patches, sown: ALL_SOWN, seeds } });
const herbs = (s) => s.lingtian.patches.map((p) => p.herb);

test('a seed tapped alone goes to the empty patch where most neighbours 生 it; on a tie, the first', () => {
  // the first three patches stand in a row (layout.cols 3): 0 · 1 · 2, so 1 is beside both, 0 and 2 beside 1 only
  assert.equal(T.layout.cols, 3);
  const s = withSeeds({ 'luobo:0': 3, 'shanyao:0': 1 });
  // nothing planted: every patch ties at no feeder — the first
  assert.deepEqual(herbs(move(s, { action: 'plant', id: 'luobo' })), ['luobo', null, null]);
  // a 山药 (土) on 2: a 萝卜 (金, 土 生 金) tapped alone goes beside it, to 1 — not to 0, the first empty
  const fed = move(s, { action: 'plant', patch: 2, id: 'shanyao' });
  const out = run(fed, { action: 'plant', id: 'luobo' });
  assert.equal(out.result.ok, true);
  assert.deepEqual(herbs(out.state), [null, 'luobo', 'shanyao']);
  assert.equal(out.result.planted.patch, 1, 'the result names where it went');
  assert.equal(out.state.lingtian.patches[1].speed, 1 + T.speed.base + T.speed.neighbour, 'and it grows with its feeder');
  // a herb nothing beside feeds (艾草, 火: 木 生 火) ties everywhere: the first empty
  const s2 = withSeeds({ 'aicao:0': 1, 'shanyao:0': 1 });
  assert.deepEqual(herbs(move(move(s2, { action: 'plant', patch: 2, id: 'shanyao' }), { action: 'plant', id: 'aicao' })), ['aicao', null, 'shanyao']);
  // the old way stays: a patch named is the patch used; a patch that is not there is still refused
  assert.deepEqual(herbs(move(s, { action: 'plant', patch: 2, id: 'luobo' })), [null, null, 'luobo']);
  assert.equal(run(s, { action: 'plant', patch: 7, id: 'luobo' }).result.refused, 'no-patch');
  // the seed's own refusals still come first where they apply (none held, too high)
  assert.equal(run(s, { action: 'plant', id: 'jiucai' }).result.refused, 'no-seed');
});

test('no empty patch: refused `no-room`, in the rules\' own words in both languages, nothing written', () => {
  const full = ['luobo', 'luobo', 'luobo'].reduce((s, id, i) => move(s, { action: 'plant', patch: i, id }), withSeeds({ 'luobo:0': 4 }));
  for (const lang of ['zh', 'en']) {
    const out = run({ ...full, lang }, { action: 'plant', id: 'luobo' });
    assert.equal(out.result.refused, 'no-room');
    assert.equal(out.result.say, T.words[lang].no_room);
    assert.equal(out.state, null);
    const words = lang === 'en' ? out.result.say.split(/\s+/).length : [...out.result.say].length;
    assert.ok(words <= 20, out.result.say);
  }
});

test('the page: each seed in the 种子 card is one tap that sends `plant` with the seed and no patch', async () => {
  const lk = look(withSeeds({ 'luobo:0': 2, 'shanyao:0': 1 }), content, { now: START, quests: [] });
  const html = fieldHtml({ look: lk, lang: 'zh', artBase: '../worlds/jiuding/' }, { sel: null, sheet: null });
  const card = html.slice(html.indexOf('lt-c-seeds'), html.indexOf('lt-c-beds'));
  assert.match(card, /data-lt-sow="luobo:0"/);
  assert.match(card, /data-lt-sow="shanyao:0"/);
  // the seeds stand at every width (a narrow panel too): the card's list is never hidden
  assert.match(fs.readFileSync(path.join(ROOT, 'scripts/lingtian.css'), 'utf8'), /^\.lt-c-seeds \.lt-minis \{ display: flex; \}/m);
  // the controller: the tap writes the rules' verb as it is — the rules pick the patch
  const { createField } = await import('../scripts/lingtian-page.js');
  const node = () => ({ className: '', innerHTML: '', hidden: false, style: { setProperty() {} }, dataset: {}, append() {}, appendChild() {}, replaceWith() {}, remove() {}, contains: () => true, querySelector: () => node(), querySelectorAll: () => [], addEventListener() {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
  const host = node();
  host.ownerDocument = { createElement: () => node() };
  globalThis.Image ??= class {};
  const writes = [];
  const ctl = createField({
    look: () => lk, lang: () => 'zh', artBase: () => '../worlds/jiuding/', cardFace: () => '', still: () => true, host: () => host,
    isOpen: () => true, setOpen: () => {}, close: () => {}, write: async (verb, a) => { writes.push([verb, a]); return { ok: true, say: '' }; }, refresh: async () => {},
    failed: () => ({ ok: false }), refusal: () => '', herNight: () => {},
  });
  ctl.draw();
  writes.length = 0; // a night owed may write `told` on draw: only the tap's write counts
  const seed = { dataset: { ltSow: 'shanyao:0' } };
  assert.equal(ctl.tap({ target: { closest: (sel) => (sel === '[data-lt-sow]' ? seed : null) } }), true);
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(writes, [['lingtian', { action: 'plant', id: 'shanyao', age: 0 }]]);
  ctl.close();
});

/* Every key of a value, at any depth. */
const keysOf = (v) => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [k, ...keysOf(x)]) : []);

test('no patch has a 五行 anywhere: Look of an old save names none, the page draws none, the table holds none, no script reads one', () => {
  // an old save: patches that still carry the soil they had before 2026-12-21, one planted
  const old = withSeeds({ 'luobo:0': 2 }, [{ soil: '金', herb: null }, { soil: '木', herb: null }, { soil: '土', herb: null }]);
  const planted = move(old, { action: 'plant', patch: 0, id: 'luobo' });
  for (const s of [old, planted]) {
    const lt = look(s, content, { now: START, quests: [] }).lingtian;
    assert.ok(!keysOf(lt).includes('soil'), 'Look (what the page, the phone and 银月 read) carries no soil');
    assert.equal(lt.next_patch && 'soil' in lt.next_patch, false);
    // the page: no 五行 seal on a patch or a bed row; a herb's own 五行 stays where it is the herb's (seeds sheet, shelf, basket, the 狰)
    for (const lang of ['zh', 'en']) {
      const html = fieldHtml({ look: { ...look(s, content, { now: START, quests: [] }), lingtian: lt }, lang, artBase: '../worlds/jiuding/' }, { sel: 0, sheet: null });
      for (const cls of ['lt-patch', 'lt-bedrow']) {
        for (const chunk of html.split(`class="${cls}`).slice(1)) assert.doesNotMatch(chunk.slice(0, chunk.indexOf('</button>')), /lt-wx/, `${lang}: a ${cls} shows no 五行`);
      }
      assert.doesNotMatch(html, /[金木水火土]田|(metal|wood|water|fire|earth|金|木|水|火|土) bed/, `${lang}: no patch is named by a 五行`);
    }
  }
  assert.equal(planted.lingtian.patches[0].soil, undefined, 'a planting writes no soil');
  assert.equal(planted.lingtian.patches[1].soil, '木', 'an untouched old patch is left as it was (read past, never migrated)');
  assert.equal(planted.lingtian.patches[0].speed, 1 + T.speed.base, 'and its soil is no share of the speed (the 萝卜 is 金, on an old 金 patch)');
  // …even with a table that still names a soil share (an old world file): no code reads it
  const oldTable = { ...content, lingtian: { ...T, speed: { ...T.speed, soil: 0.1 } } };
  const onOld = VERBS.lingtian({ ...old, stamina: 90, stamina_at: START.toISOString() }, oldTable, { now: START, quests: [] }, { action: 'plant', patch: 0, id: 'luobo' });
  assert.equal(onOld.state.lingtian.patches[0].speed, 1 + T.speed.base, 'a soil share is never read');
  // the table: no soil key anywhere, no {soil} in its words; the derived speed has no soil share
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'worlds/jiuding/lingtian.json'), 'utf8'));
  assert.ok(!keysOf(raw).includes('soil'), 'lingtian.json');
  assert.doesNotMatch(JSON.stringify(raw.words), /\{soil\}/);
  assert.deepEqual(Object.keys(T.speed).filter((k) => !k.startsWith('_')).sort(), ['base', 'neighbour']);
  // no script reads or writes a patch's soil (comments may name the old key; code never does)
  const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.(m?js|css|html)$/.test(e.name) ? [path.join(dir, e.name)] : []));
  for (const f of files(path.join(ROOT, 'scripts'))) {
    const code = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
    assert.doesNotMatch(code, /\.soil\b|\bsoil\s*:|['"]soil['"]|\{soil\}/, path.relative(ROOT, f));
  }
});

test('the look of 灵田: a dry bed\'s row in the 垄 list keeps its paper, and the bubble\'s pointer stays under the bubble', () => {
  const css = fs.readFileSync(path.join(ROOT, 'scripts/lingtian.css'), 'utf8');
  // The row's class is what the bed needs (is-water), the water button's too: its blue made 「没浇水」 unreadable (play bot, 2026-12-22).
  assert.match(css, /^\.lt button\.is-water:not\(\.lt-bedrow\) \{/m);
  assert.match(css, /\.lt-tip \{[^}]*left: clamp\(55px, calc\(var\(--x\) \* 1%\), calc\(100% - 55px\)\)/, 'the bubble stops short of the edge, and its pointer with it');
});
