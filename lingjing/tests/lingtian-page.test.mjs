// 灵田's page (build step 11; task 10kxoIVYr1; Hanli 2026-12-15: 「打开后显示一个图标, 随时能打开 … 活干完自然结束, 不要倒计时」):
// the field drawn from Look's `lingtian` brief — facts only, no countdown anywhere; the way in (icon, map mark, header chip,
// 图谱 link) shows once the story has opened it; bugs go by one tap; the 昨夜 card shows
// once, before any move, and 银月's line under it is hers (hersay.js), never written here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, VERBS } from '../scripts/rules.mjs';
import { HERB_SPRITES, ZHENG_ACTS, fieldChipHtml, fieldHereHtml, fieldHtml, fieldMarkHtml, herbSrc, nightHtml, riseSealHtml, spotsOf, todoOf, wordsOf } from '../scripts/lingtian.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const START = new Date(2026, 9, 25, 9, 0);
const HOUR = 3_600_000;
const hours = (n) => new Date(START.getTime() + n * HOUR);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function playedTo(scene) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const atYaoyuan = playedTo('wm-yaoyuan');
const past = playedTo('wm-chaifang');
const move = (s, now, args) => {
  const out = VERBS.lingtian({ ...s, stamina: 90, stamina_at: now.toISOString() }, content, { now, quests: [] }, args);
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  return out.state;
};
const lookAt = (s, now = START) => look(s, content, { now, quests: [] });
const ctxOf = (lk, lang = 'zh') => ({ look: lk, lang, artBase: '../worlds/jiuding/' });
const sown = (s, at = START, patches = [0, 1, 2]) => patches.reduce((x, i) => move(x, at, { action: 'plant', patch: i, id: 'luobo' }), s);

test('the way in: nothing before the story opens the field; icon, header chip and map mark once it has — a dot only while work waits', () => {
  assert.equal(lookAt(newState(content, 'zh', START)).lingtian, undefined, 'a fresh save: no field');
  assert.equal(fieldChipHtml(lookAt(newState(content, 'zh', START)), 'zh'), '');
  assert.equal(lookAt(atYaoyuan).lingtian, undefined, 'at the scene, not past it: closed');
  const lk = lookAt(past);
  assert.ok(lk.lingtian, 'wm-yaoyuan done: Look carries the field');
  assert.equal(lk.lingtian.at, content.lingtian.at, 'the place it stands at is the table\'s');
  assert.match(fieldChipHtml(lk, 'zh'), /data-lt-open/);
  assert.match(fieldChipHtml(lk, 'zh'), /has-work/, 'empty beds and seeds in hand: there is something to do');
  const done = [0, 1, 2].reduce((x, i) => move(x, START, { action: 'water', patch: i }), sown(past));
  assert.equal(lookAt(done, hours(1)).lingtian.work.any, false, 'all sown and watered: the work is done');
  assert.doesNotMatch(fieldChipHtml(lookAt(done, hours(1)), 'zh'), /lt-dot|has-work/, 'the work done: the icon stays, the dot goes');
  assert.match(fieldChipHtml(lookAt(done, hours(1)), 'zh'), /data-lt-open/, 'and it is still there, to open any time');
  const busy = lookAt(sown(past), hours(24));
  assert.equal(busy.lingtian.work.any, true);
  assert.match(fieldChipHtml(busy, 'zh'), /has-work/);
  assert.match(fieldChipHtml(busy, 'zh'), /lt-dot/);
  // the map's mark and the header's chip belong to the field's own place only
  assert.match(fieldMarkHtml(lk, lk.lingtian.at, 'zh'), /lt-mark/);
  assert.equal(fieldMarkHtml(lk, 'somewhere-else', 'zh'), '');
  assert.equal(fieldHereHtml({ ...lk, place: { id: 'somewhere-else' } }, 'zh'), '');
  assert.match(fieldHereHtml({ ...lk, place: { id: lk.lingtian.at } }, 'zh'), /data-lt-open/);
});

test('no countdown anywhere: nothing reads a time LEFT; a growing herb\'s tap names the clock time it ripens (Hanli 2026-12-15 「点灵草, 提示一下收获时间?」)', () => {
  // 「活干完自然结束, 不要倒计时」 (row lWrSyRA5MY) holds: no minutes or hours left, nothing ticking. The one time the page shows is
  // when a herb will be ripe, as a clock time, in that herb's own popup — read from Look's `ripe_at` by lingtian.js alone.
  for (const f of ['scripts/lingtian.js', 'scripts/lingtian-page.js', 'scripts/lingtian-zheng.js']) {
    const code = read(f).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    assert.doesNotMatch(code, /left_min|next_at|\bleft_h\b/, `${f} reads no time left`);
    if (f !== 'scripts/lingtian.js') assert.doesNotMatch(code, /ripe_at/, `${f} reads no ripening time`);
  }
  const lk = lookAt(sown(past), hours(2));
  const html = fieldHtml(ctxOf(lk), {});
  assert.doesNotMatch(html, /\d+\s*(分钟|小时|min|hour|h\b)/, 'no minutes or hours on the page');
  assert.doesNotMatch(html, /倒计时|countdown/);
  const i = lk.lingtian.patches.findIndex(p => p.herb && !p.ripe && !p.bugs && p.ripe_at);
  assert.ok(i >= 0, 'a growing herb with a ripening time');
  const pop = fieldHtml(ctxOf(lk), { sel: i });
  assert.match(pop, /约(明天 |\d+\/\d+ )?\d\d:\d\d熟/, 'its popup names the clock time it ripens');
  assert.doesNotMatch(pop, /\d+\s*(分钟|小时)/, 'never a time left');
});

test('the field draws Look\'s facts: a bed\'s state, the work to do, the sign for the next bed, the empty bed asks for a seed', () => {
  const lk = lookAt(sown(past, START, [0, 1]), hours(24)); // two ripe beds, the third empty
  const html = fieldHtml(ctxOf(lk), {});
  assert.equal(html.match(/data-lt-patch="\d/g).length, lk.lingtian.patches.length, 'every bed drawn once');
  assert.match(html, /is-ripe|lt-ripe/, 'a ripe bed is marked');
  const todo = todoOf(lk.lingtian, 'zh');
  assert.ok(todo.length, 'work waits: the todo says so');
  const idle = fieldHtml(ctxOf(lookAt(past)), {});
  assert.doesNotMatch(idle, /lt-dot/);
  assert.equal(spotsOf(lk.lingtian).length >= lk.lingtian.patches.length, true, 'a spot for every bed (lingtian.json layout)');
  assert.equal(JSON.stringify(content.lingtian.layout.spots.every((s) => s[0] >= 0 && s[0] <= 100 && s[1] >= 0 && s[1] <= 100)), 'true');
});

test('every herb sprite named is a file, and every field sprite is named; a herb without one stands as its item\'s picture', () => {
  const dir = path.join(ROOT, 'worlds/jiuding/art/lingtian/herbs');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.webp')).map((f) => f.replace(/\.webp$/, '')).sort();
  assert.deepEqual([...HERB_SPRITES].sort(), files);
  assert.match(herbSrc(ctxOf({}), { id: 'luobo' }), /art\/lingtian\/herbs\/luobo\.webp$/);
  assert.match(herbSrc(ctxOf({}), { id: 'no-sprite-herb', art: 'art/items/no-sprite-herb.webp' }), /art\/items\/no-sprite-herb\.webp$/);
});

test('the 昨夜 card: facts and the rules\' own lines; her line only when she has said it; shown for a night that is owed, once', () => {
  const s = sown(past);
  const lk = lookAt(s, hours(24));
  const n = lk.lingtian.night;
  assert.ok(n?.any && !n.told, 'a night away: owed');
  const bare = nightHtml(ctxOf(lk), lk.lingtian, { night: true });
  assert.match(bare, /lt-night/);
  assert.doesNotMatch(bare, /lt-nher/, 'no line of hers until she has said one');
  for (const say of n.says) assert.ok(bare.includes(say), `the rules' line shown: ${say}`);
  const said = nightHtml(ctxOf(lk), lk.lingtian, { night: true, her: '……本王替你尝的……' });
  assert.match(said, /lt-nher/);
  assert.match(said, /本王替你尝的/);
  assert.equal(nightHtml(ctxOf(lk), lk.lingtian, {}), '', 'not asked: not drawn');
  // a move rewrites last_act: after it no night is owed, so the card is shown before any move
  const moved = lookAt(move(s, hours(24), { action: 'harvest', patch: 0 }), hours(24));
  assert.ok(!moved.lingtian.night || !moved.lingtian.night.any, 'after a move the night is settled');
  // told: the page writes it at show; a told night is not owed again
  const told = VERBS.lingtian({ ...s }, content, { now: hours(24), quests: [] }, { action: 'told' });
  assert.equal(told.result.ok, true);
  assert.equal(lookAt(told.state, hours(24)).lingtian.night?.told, true);
});

test('the controller: bugs go by one tap through the field\'s own verb, no round (Hanli 2026-12-15: 「灵田里捉虫, 不要小游戏」)', () => {
  const src = read('scripts/lingtian-page.js');
  assert.doesNotMatch(src, /ROUND_ID|lingtian-round/, 'no bug round left on the page');
  assert.match(read('scripts/lingtian.js'), /data-lt-act="bugs"/, 'the patch\'s 捉虫 button is a move like water and harvest');
  // the 饭桶's pot through its own verb, from the field
  assert.match(src, /from: 'field'/);
  // the 昨夜 card writes `told` once, before any move, and asks 银月 for her words (hersay `lingtian_night`)
  assert.match(src, /action: 'told'/);
  const page = read('scripts/lingjing.js');
  assert.match(page, /lingtian_night/);
  assert.match(page, /holdUnseen\(\)/);
  assert.equal(page.match(/setHeld\(/g).length, 2, 'boards are held through the one pass, never their own setHeld');
});

test('the way in from the 图谱 and the 饭桶 from the field are offered once the field is open', () => {
  const tupu = VERBS.tupu ?? null; // the page-only read lives in rules.mjs (rules.mjs tupuRead)
  assert.equal(tupu, null, 'tupu is not a game verb');
  assert.match(read('scripts/tupu-page.js'), /lingtian_open/);
  assert.match(read('scripts/tupu-page.js'), /field: '1'/);
  assert.match(read('scripts/rules.mjs'), /lingtian_open: Boolean\(lingtianOpen\(content, st\)\)/);
  assert.match(read('scripts/lingjing.js'), /takeFieldParam/);
  assert.equal(wordsOf('zh').mark, '田');
});

test('the seed shelf and the 催生丹 (build step 9b): the plant sheet lists Look\'s shelf with its prices and a buy for each; a planted bed offers the pill only when he holds one and it can lift; every say ≤ 20', () => {
  const bag = { ...(past.bag ?? {}), [content.fantong.field.cuisheng.item]: 2 };
  const lk = lookAt({ ...past, bag, wealth: 40 }), lt = lk.lingtian;
  assert.ok(lt.shelf.length && lt.shelf.every((h) => h.ceng <= 1), 'at 练气一层 the first 层 only');
  const sheet = fieldHtml(ctxOf(lk), { sheet: { kind: 'plant', i: 0 } });
  assert.equal(sheet.match(/data-lt-buy="/g).length, lt.shelf.length, 'a buy for every kind on the shelf');
  for (const h of lt.shelf) assert.ok(sheet.includes(`data-lt-buy="${h.id}"`) && sheet.includes(`${h.price} 灵石`), h.id);
  assert.match(sheet, /种子铺 · 40 灵石/, 'his stones at the head of the shelf');
  assert.match(sheet, /有 \d+/, 'what he holds of a kind');
  assert.match(fieldHtml(ctxOf(lk, 'en'), { sheet: { kind: 'plant', i: 0 } }), /Seed shelf · 40 stones/);
  // an empty bed offers the sheet even with no seed in hand: the shelf is how he gets one
  const none = { ...lk, lingtian: { ...lt, seeds: [] } };
  assert.match(fieldHtml(ctxOf(none), { sel: 0 }), /data-lt-act="plant"/);
  // the pill on a planted bed
  const planted = lookAt(move({ ...past, bag, wealth: 40 }, START, { action: 'plant', patch: 0, id: 'luobo' }), START);
  const bed = fieldHtml(ctxOf(planted), { sel: 0 });
  assert.match(bed, /data-lt-act="hasten"[^>]*>催生丹 ×2/);
  assert.match(fieldHtml(ctxOf(planted, 'en'), { sel: 0 }), />Growth pill ×2/);
  const bare = lookAt(move({ ...past, wealth: 40 }, START, { action: 'plant', patch: 0, id: 'luobo' }), START);
  assert.doesNotMatch(fieldHtml(ctxOf(bare), { sel: 0 }), /hasten/, 'no pill in the bag: no button');
  const capped = { ...planted, lingtian: { ...planted.lingtian, patches: planted.lingtian.patches.map((p) => ({ ...p, hasten: false })) } };
  assert.doesNotMatch(fieldHtml(ctxOf(capped), { sel: 0 }), /hasten/, 'the realm cannot hold it older: no button');
  // the controller sends them through the field's own verbs; the page words are short in both tongues
  assert.match(read('scripts/lingtian-page.js'), /run\('buy', \{ id: el\.dataset\.ltBuy/);
  for (const lang of ['zh', 'en']) {
    const w = wordsOf(lang);
    for (const t of [w.shelf, w.buy, w.price(12), w.have(3), w.pill(2)]) assert.ok((lang === 'en' ? t.split(/\s+/).length : [...t].length) <= 20, t);
  }
});

test('a bed is no wider than the gap between neighbours on a row, and the header line wraps (the play bot, 2026-12-15: beds covered 20% by the next, the line cut by an ellipsis)', () => {
  const css = read('scripts/lingtian.css');
  const pw = Number(css.match(/\.lt-patch \{ --pw: min\(([\d.]+)cqw/)?.[1]);
  assert.ok(pw > 0, 'the bed width is read from lingtian.css (.lt-patch --pw)');
  const rows = new Map();
  for (const [x, y] of content.lingtian.layout.spots) rows.set(y, [...(rows.get(y) ?? []), x].sort((a, b) => a - b));
  for (const [y, xs] of rows) for (let k = 1; k < xs.length; k += 1) assert.ok(xs[k] - xs[k - 1] >= pw, `row ${y}: beds at ${xs[k - 1]} and ${xs[k]} (% of the scene) are closer than a bed's ${pw}% — one covers the other`);
  assert.doesNotMatch(css.match(/\.lt-line \{[^}]*\}/)?.[0] ?? '', /ellipsis|nowrap/, 'the header line wraps, never cut by an ellipsis');
});

test('the seeds card says how many seeds he holds, as the basket card does (on a phone the kinds are hidden: a bare title read as none; the play bot, 2026-12-15)', () => {
  const lk = lookAt(past);
  const html = fieldHtml(ctxOf(lk), { sel: null, sheet: null, pot: [], night: false });
  const n = lk.lingtian.seeds.reduce((a, s) => a + s.n, 0);
  assert.ok(n > 0);
  assert.match(html, new RegExp(`lt-c-seeds"><b>种子</b> ${n}<`));
});

test('银月\'s bubble on the scene is not drawn under a sheet or the night card (the sheet cut it in half; the play bot, 2026-12-15)', () => {
  const lk = lookAt(past), ctx = ctxOf(lk);
  assert.match(fieldHtml(ctx, { sel: null, sheet: null, pot: [], night: false, her: '本王替你尝的' }), /lt-say/, 'on the open field her line stands on the scene');
  assert.doesNotMatch(fieldHtml(ctx, { sel: null, sheet: { kind: 'basket' }, pot: [], night: false, her: '本王替你尝的' }), /lt-say/, 'a sheet up: no bubble under it');
});

test('the icon carries its word 灵田 like the footer\'s other chips, and is a chip (the radish alone was not read as a door; play bot 2026-12-15)', () => {
  const lk = lookAt(past);
  assert.match(fieldChipHtml(lk, 'zh'), /class="bookchip lt-icon/, 'a chip like 书 and 物品');
  assert.match(fieldChipHtml(lk, 'zh'), />灵田(<|$)/);
  assert.match(fieldChipHtml(lk, 'en'), /alt="">Field/, 'en: its word too');
});

test('银月\'s word stands once while the field is open: the panel takes it, and the page says it in neither the footer bubble nor the chat copy', () => {
  const src = read('scripts/lingjing.js'), page = read('scripts/lingtian-page.js');
  assert.match(page, /herSaid\(text\) \{\s*if \(!\(d\.isOpen\(\) \|\| ui\.pop\) \|\| !text\) return false;[\s\S]*?return true;/, 'the panel says whether it took her line');
  const onLine = src.slice(src.indexOf('const herSay = createHerSay'), src.indexOf('function showHerBub'));
  assert.ok(onLine.indexOf('field.herSaid(line.text)') > 0 && onLine.indexOf('field.herSaid(line.text)') < onLine.indexOf('quietCopy('), 'the panel is asked before the chat copy');
  assert.ok(onLine.indexOf('field.herSaid(line.text)') < onLine.indexOf('showHerBub(line.text'), 'and before the footer bubble');
  const paint = src.slice(src.indexOf('function paintHerBub'), src.indexOf('/* A moment another part'));
  assert.match(paint, /!field\.holdsHer\(\)/, 'a bubble already up is not drawn over an open panel either');
});

test('the Mac column holds a beds card, one line per bed, shown only where the column is (a phone keeps its strip; the play bot 2026-12-15: a dead band under three cards)', () => {
  const lk = lookAt(sown(past)), html = fieldHtml(ctxOf(lk), { sel: null, sheet: null, pot: [], night: false, her: null });
  const rows = html.match(/data-lt-bed="\d+"/g) ?? [];
  assert.equal(rows.length, lk.lingtian.patches.length, 'every bed has its line');
  assert.match(html, /lt-c-beds[\s\S]*萝卜/, 'a herb\'s name stands on its line');
  const css = read('scripts/lingtian.css');
  assert.match(css, /\.lt-c-beds \{ display: none; \}/, 'off by default (a phone)');
  const wide = css.slice(css.indexOf('.lt-side { flex-direction: column;') - 60, css.indexOf('.lt-c-zheng img { width: 56px; }'));
  assert.match(wide, /@container ltp \(min-width: 720px\)[\s\S]*\.lt-c-beds \{ display: flex; \}/, 'on in the wide container');
  assert.match(read('scripts/lingtian-page.js'), /\['\[data-lt-bed\]'/, 'a tap on a line picks the bed');
});

test('the pot sheet: the 开炉 button waits for three herbs and says how many are missing, in the words file (三味入炉, 2026-12-15; the rules refuse fewer)', () => {
  const lk = lookAt(past), ctx = ctxOf(lk);
  const lt = { ...lk.lingtian, basket: [{ id: 'luobo', age: 0, n: 3, name: '萝卜', wx: '土', age_name: '当年' }] };
  const sheet = (pot) => fieldHtml({ ...ctx, look: { ...lk, lingtian: lt } }, { sel: null, sheet: { kind: 'basket' }, pot, night: false });
  for (const [n, missing] of [[0, 3], [1, 2], [2, 1]]) {
    const html = sheet(Array(n).fill('luobo:0'));
    assert.match(html, /data-lt-fire disabled/, `${n} herbs: the button waits`);
    assert.match(html, new RegExp(`data-lt-fire[^>]*>${wordsOf('zh').potMissing(missing)}<`), `${n} herbs: says ${missing} missing`);
  }
  const full = sheet(['luobo:0', 'luobo:0', 'luobo:0']);
  assert.doesNotMatch(full, /data-lt-fire disabled/);
  assert.match(full, new RegExp(`data-lt-fire[^>]*>${wordsOf('zh').fire}<`));
  assert.match(read('scripts/lingtian-page.js'), /ui\.pot\.length !== 3/);
});

// Hanli 2026-12-16: 「yinyue这句话反复出现. 在左下角web view里」 — her line under the 昨夜 card was never taken down (the timer skipped while the card was
// up), so it stood on the scene for good and every repaint drew it, its pop and all, again.
function fakeField() {
  const node = () => ({ className: '', innerHTML: '', hidden: false, style: { setProperty() {} }, dataset: {}, append() {}, appendChild() {}, replaceWith() {}, remove() {}, contains: () => true, querySelector: () => node(), querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {} } });
  const host = node();
  host.ownerDocument = { createElement: node };
  globalThis.Image ??= class {};
  return { host, page: () => host.pageEl };
}
test('her chat reply in the open field: its first sentence stands in her bubble and the 狰 path is herSaid\'s; under the 昨夜 card or with the panel shut it does not', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { createField } = await import('../scripts/lingtian-page.js');
  const lk = lookAt(sown(past), hours(24)), { host } = fakeField(), made = [];
  let open = true, asked = 0;
  const orig = host.ownerDocument.createElement;
  host.ownerDocument.createElement = (tag) => { const el = orig(tag); made.push(el); return el; };
  const f = createField({
    look: () => lk, lang: () => 'zh', artBase: () => '../worlds/jiuding/', cardFace: () => '', still: () => true, host: () => host, askHer: () => { asked += 1; },
    isOpen: () => open, setOpen: (v) => { open = v; }, close: () => { open = false; }, write: async () => ({ ok: true }), refresh: async () => {}, failed: () => ({ ok: false }), refusal: () => '', herNight: () => {},
  });
  f.draw();
  const seen = () => made.find((e) => e.className === 'lt-page').innerHTML;
  assert.equal(f.herChat('先收第一垄。'), false, 'the night card is up: her place there is for the night');
  f.tap({ target: { closest: (sel) => (sel === '[data-lt-night-go]' ? { dataset: {} } : null) } });
  assert.equal(f.herChat('**银月**：哼。第一垄熟了，先收。再浇那两垄。'), true);
  assert.match(seen(), /lt-say is-new[^>]*><b>[^<]*<\/b>哼。第一垄熟了，先收。<\/div>/);
  assert.equal(f.herChat('SILENT'), false);
  f.tap({ target: { closest: (sel) => (sel === '[data-lt-her]' ? { dataset: {} } : null) } });
  assert.equal(asked, 1, 'a tap on her asks her');
  t.mock.timers.tick(7000);
  assert.doesNotMatch(seen(), /lt-say/, 'and it goes');
  open = false;
  assert.equal(f.herChat('在呢。'), false, 'the panel shut: the chat alone');
  f.close();
  // the page: her stream reaches the field before a moment's waiter, and is not kept from the chat
  assert.match(read('scripts/lingjing.js'), /info\?\.own === false\) \{ voice\.heard\(\); field\.herChat\(_text\); herLineCame\(_text\); return; \}/);
});
test('her word shows once: the night card takes it down with the card, and a repaint never draws it again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { createField } = await import('../scripts/lingtian-page.js');
  const lk = lookAt(sown(past), hours(24));
  let open = true;
  const { host } = fakeField();
  const doc = host.ownerDocument, made = [];
  const orig = doc.createElement;
  doc.createElement = (tag) => { const el = orig(tag); made.push(el); return el; };
  const f = createField({
    look: () => lk, lang: () => 'zh', artBase: () => '../worlds/jiuding/', cardFace: () => '', still: () => true, host: () => host,
    isOpen: () => open, setOpen: (v) => { open = v; }, close: () => { open = false; }, write: async () => ({ ok: true }), refresh: async () => {}, failed: () => ({ ok: false }), refusal: () => '', herNight: () => {},
  });
  f.draw(); // the night is owed: the card is up
  const pageEl = made.find((e) => e.className === 'lt-page');
  const seen = () => pageEl.innerHTML;
  assert.match(seen(), /lt-night/, 'the card is up');
  assert.equal(f.herSaid('凡人，方才是谁在木牌外絮叨？'), true);
  assert.match(seen(), /lt-nher/, 'her word stands under the card');
  t.mock.timers.tick(7000); // her time is over while the card is still up
  assert.match(seen(), /lt-nher/, 'the card keeps its word while it is up');
  f.tap({ target: { closest: (sel) => (sel === '[data-lt-night-go]' ? { dataset: {} } : null) } });
  assert.doesNotMatch(seen(), /lt-say|lt-nher|方才是谁/, 'the card gone: her word is gone with it, never on the scene');
  for (let i = 0; i < 3; i += 1) f.paint(); // later repaints (a harvest, a sheet) draw nothing of hers
  assert.doesNotMatch(seen(), /方才是谁/);
  // a new line of hers shows once, pops once, and goes at its time
  assert.equal(f.herSaid('本王看着。'), true);
  assert.match(seen(), /lt-say is-new/, 'the new line pops in as first drawn');
  f.paint();
  assert.match(seen(), /lt-say"/, 'a repaint keeps it standing');
  assert.doesNotMatch(seen(), /is-new/, 'but does not pop it again');
  t.mock.timers.tick(7000);
  assert.doesNotMatch(seen(), /lt-say/, 'and it goes');
  f.close();
});

test('the 狰 sheet shows its 灵根 and offers every herb of the basket, its own root\'s first and marked (Hanli 2026-12-21); the basket\'s feed button too; no seals', () => {
  const base = lookAt(past);
  const s = { ...past, lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, mastery: {}, basket: { 'aicao:0': 2, 'luobo:0': 1, 'jiucai:0': 3 }, sown: base.lingtian.sown.map((x) => x.id) } };
  const lk = lookAt(s, hours(2));
  assert.deepEqual(lk.lingtian.basket.map((b) => [b.id, Boolean(b.own), b.exp > 0]).sort(), [['aicao', true, true], ['jiucai', false, false], ['luobo', false, true]]);
  assert.doesNotMatch(fieldHtml(ctxOf(lk), { sheet: { kind: 'zheng' } }), /lt-feedbtn/, 'the feed list waits behind 喂食');
  const zheng = fieldHtml(ctxOf(lk), { sheet: { kind: 'zheng', feed: true } });
  assert.match(zheng, /class="lt-zlayer">[\s\S]*class="lt-wx wx-火">火</, 'its root beside its 层');
  const fed = [...zheng.matchAll(/class="lt-feedbtn( is-own)?" data-lt-feed="([^"]+)"[\s\S]*?<small>([^<]*)<\/small>/g)].map((m) => [m[2], Boolean(m[1]), m[3]]);
  assert.deepEqual(fed, [['aicao:0', true, '修为 +1'], ['luobo:0', false, '修为 +1'], ['jiucai:0', false, '心情']], 'its own first; another root\'s says 心情, never +0');
  assert.doesNotMatch(zheng, /lt-seal|lt-shint|lt-sgive|五行印/, 'the 五行 seals are gone');
  const basket = fieldHtml(ctxOf(lk), { sheet: { kind: 'basket' }, pot: [] });
  assert.match(basket, /data-lt-feed="jiucai:0">喂狰</, 'fed all the same, with no 修为 promised');
  assert.match(basket, /data-lt-feed="aicao:0"/);
  assert.match(basket, /data-lt-sell="jiucai:0"/, 'it still sells');
});

test('one tap on an empty patch opens the seeds (Hanli 2026-12-16 「现在播种要点3次 … 改成1次」); a sown one still shows its popup', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { createField } = await import('../scripts/lingtian-page.js');
  const base = lookAt(sown(past, START, [0, 1]), hours(2));
  // the sown ones watered and clean: they only grow
  const lk = { ...base, lingtian: { ...base.lingtian, patches: base.lingtian.patches.map((p) => (p.herb ? { ...p, wet: true, ripe: false, bugs: false } : p)) } };
  const empty = lk.lingtian.patches.findIndex((p) => !p.herb), full = lk.lingtian.patches.findIndex((p) => p.herb);
  assert.ok(empty >= 0 && full >= 0, 'the look has an empty patch and a sown one');
  const { host } = fakeField();
  const doc = host.ownerDocument, made = [];
  const orig = doc.createElement;
  doc.createElement = (tag) => { const el = orig(tag); made.push(el); return el; };
  let open = true;
  const f = createField({
    look: () => lk, lang: () => 'zh', artBase: () => '../worlds/jiuding/', cardFace: () => '', still: () => true, host: () => host,
    isOpen: () => open, setOpen: (v) => { open = v; }, close: () => { open = false; }, write: async () => ({ ok: true }), refresh: async () => {}, failed: () => ({ ok: false }), refusal: () => '', herNight: () => {},
  });
  f.draw();
  f.tap({ target: { closest: (sel) => (sel === '[data-lt-night-go]' ? { dataset: {} } : null) } });
  const seen = () => made.find((e) => e.className === 'lt-page').innerHTML;
  const tapPatch = (i) => f.tap({ target: { closest: (sel) => (sel === '[data-lt-patch]' ? { dataset: { ltPatch: String(i) } } : null) } });
  tapPatch(empty);
  assert.match(seen(), /data-lt-seed=/, 'the seeds are open after one tap');
  assert.doesNotMatch(seen(), /class="lt-pop/, 'no popup in between');
  f.esc();
  tapPatch(full);
  assert.match(seen(), /class="lt-pop/, 'a sown patch that only grows shows its popup');
  f.close();
});

test('one tap on a dry, ripe or bugged patch does that act at once (Hanli 2026-12-16 「浇水也是, 点一次」)', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const { createField } = await import('../scripts/lingtian-page.js');
  const base = lookAt(sown(past, START, [0, 1]), hours(2));
  const lk = { ...base, lingtian: { ...base.lingtian, patches: base.lingtian.patches.map((p, i) => (i === 0 ? { ...p, wet: false, ripe: false, bugs: false } : i === 1 ? { ...p, ripe: true } : p)) } };
  const writes = [];
  const { host } = fakeField();
  let open = true;
  const f = createField({
    look: () => lk, lang: () => 'zh', artBase: () => '../worlds/jiuding/', cardFace: () => '', still: () => true, host: () => host,
    isOpen: () => open, setOpen: (v) => { open = v; }, close: () => { open = false; }, write: async (_v, args) => { writes.push(args); return { ok: true }; }, refresh: async () => {}, failed: () => ({ ok: false }), refusal: () => '', herNight: () => {},
  });
  f.draw();
  f.tap({ target: { closest: (sel) => (sel === '[data-lt-night-go]' ? { dataset: {} } : null) } });
  const tapPatch = (i) => f.tap({ target: { closest: (sel) => (sel === '[data-lt-patch]' ? { dataset: { ltPatch: String(i) } } : null) } });
  tapPatch(0); await t.mock.timers.runAll?.(); await new Promise((r) => setImmediate(r));
  tapPatch(1); await new Promise((r) => setImmediate(r));
  assert.deepEqual(writes.map((a) => [a.action, a.patch]), [['water', 0], ['harvest', 1]]);
  f.close();
});

// 灵宠 P1b (task YWug5z392a; Hanli 2026-12-16 「灵宠需要玩家有一些交互, 比如喂食, walk, 抚触 … 睡觉, 修行」 · 「不要倒计时」): the 狰's sheet
// shows what it has now as facts and offers its five verbs; each goes to the rules, a refusal is the rules' word.
const withBasket = (basket) => {
  const base = lookAt(past);
  return lookAt({ ...past, lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, mastery: {}, basket, sown: base.lingtian.sown.map((x) => x.id) } }, hours(2));
};
const words = (t, lang) => (lang === 'en' ? t.split(/\s+/).length : [...t].length);

test('the 狰 sheet: 精力 as pips, 心情 / 体魄 as bars, 亲近 as its count, its five verbs in the rules\' order — never a time', () => {
  const lk = withBasket({ 'aicao:0': 2 }), z = lk.lingtian.zheng;
  assert.ok(z.energy.max > 0 && Number.isInteger(z.realm), 'Look reads its 精力 and its realm');
  for (const lang of ['zh', 'en']) {
    const html = fieldHtml(ctxOf(lk, lang), { sheet: { kind: 'zheng' } });
    const pips = html.match(/class="lt-pips"[^>]*>([\s\S]*?)<\/span>/)[1];
    assert.equal((pips.match(/<i/g) ?? []).length, z.energy.max, 'one pip per 精力');
    assert.equal((pips.match(/is-on/g) ?? []).length, z.energy.n, 'the full ones are what it has');
    const w = wordsOf(lang);
    for (const k of ['energy', 'mood', 'body', 'bond']) assert.ok(html.includes(`<span>${w[k]}</span>`), `${k} is shown`);
    assert.deepEqual([...html.matchAll(/data-lt-zact="([a-z]+)"/g)].map((m) => m[1]), ZHENG_ACTS);
    assert.doesNotMatch(html, /\d+\s*(分钟|小时|min|hour|h\b)|倒计时|countdown/, 'no time on the sheet');
    for (const t of [...Object.values(w.zacts), w.energy, w.mood, w.body, w.bond, w.asleep, ...w.moods, w.rise, w.riseName('灵兽', '筑基一层'), w.feedNone('火', '艾草')]) assert.ok(words(t, lang) <= 20, t);
  }
  const asleep = { ...lk, lingtian: { ...lk.lingtian, zheng: { ...z, asleep: true } } };
  assert.match(fieldHtml(ctxOf(asleep), { sheet: { kind: 'zheng' } }), /class="lt-zcap">[^<]*睡着了/, 'asleep is said as a fact');
});

test('with an empty basket the feed list is one line that points at the shelf\'s first herb of its root (艾草, 层 1)', () => {
  const lk = withBasket({});
  const html = fieldHtml(ctxOf(lk), { sheet: { kind: 'zheng', feed: true } });
  assert.doesNotMatch(html, /lt-feedbtn/);
  const shelf = lk.lingtian.shelf.find((h) => h.wx === lk.lingtian.zheng.root.wx);
  assert.equal(shelf?.id, 'aicao', 'the shelf at 层 1 has 艾草 of its root');
  assert.match(html, /<p class="lt-empty">篓里空着。涨修为要火属的，铺里有艾草。<\/p>/);
  assert.match(fieldHtml(ctxOf(lk, 'en'), { sheet: { kind: 'zheng', feed: true } }), /No herbs in the basket\. Only fire herbs raise it; the shelf has /);
});

/* A controller over a fake page whose look the test sets; `writes` records each verb, `reply` answers it. */
async function zhengField(lk0, reply = () => ({ ok: true })) {
  const { createField } = await import('../scripts/lingtian-page.js');
  const { host } = fakeField();
  const doc = host.ownerDocument, made = [], laid = [], writes = [];
  const orig = doc.createElement;
  doc.createElement = (tag) => { const el = orig(tag); made.push(el); return el; };
  host.append = (el) => laid.push(el);
  let open = true, cur = lk0;
  const f = createField({
    look: () => cur, lang: () => 'zh', artBase: () => '../worlds/jiuding/', cardFace: () => '', still: () => true, host: () => host,
    isOpen: () => open, setOpen: (v) => { open = v; }, close: () => { open = false; }, refresh: async () => {}, failed: () => ({ ok: false }), refusal: (r) => r.say ?? '', herNight: () => {},
    write: async (_v, args) => { writes.push(args); const r = reply(args); if (r.look) cur = r.look; return r; },
  });
  f.draw();
  const seen = () => made.find((e) => e.className === 'lt-page').innerHTML;
  const tapOn = (sel, dataset = {}) => f.tap({ target: { closest: (q) => (q === sel ? { dataset } : null) } });
  const settle = () => new Promise((r) => setImmediate(r));
  return { f, seen, tapOn, settle, writes, laid, made, set: (lk) => { cur = lk; } };
}

test('the sheet\'s verbs go to the rules one by one; a tap on the 狰 opens its sheet and strokes it — the same 抚触; a refusal is the rules\' word', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const lk = withBasket({ 'aicao:0': 2 });
  const asleepSay = '它睡着了，等它醒。';
  const { f, seen, tapOn, settle, writes } = await zhengField(lk, (a) => (a.action === 'sleep' ? { ok: false, reason: 'asleep', say: asleepSay } : { ok: true, say: 'ok' }));
  tapOn('.lt-z'); await settle();
  assert.deepEqual(writes.map((a) => a.action), ['pet'], 'a tap on it is the pet verb');
  assert.match(seen(), /class="lt-sheet"[\s\S]*data-lt-zact="pet"/, 'and its sheet is open');
  tapOn('[data-lt-zact]', { ltZact: 'pet' }); await settle();
  tapOn('[data-lt-zact]', { ltZact: 'sleep' }); await settle();
  assert.match(seen(), new RegExp(`class="lt-note" role="status">${asleepSay}<`), 'the refusal stands as the rules said it, no time');
  tapOn('[data-lt-zact]', { ltZact: 'feed' }); await settle();
  assert.match(seen(), /data-lt-feed="aicao:0"/, '喂食 opens the feed list');
  assert.equal(writes.length, 3, '喂食 itself writes nothing');
  tapOn('[data-lt-zact]', { ltZact: 'cultivate' }); await settle();
  assert.deepEqual(writes.map((a) => a.action), ['pet', 'pet', 'sleep', 'cultivate']);
  assert.doesNotMatch(seen(), /class="lt-sheet"/, '修行 taken: the sheet goes so it is seen by the spring');
  f.close();
});

test('the breakthrough: across a realm line or into a stage, the 大成就 seal (lingjing.css .feat) once, over the panel; a new 层 inside a realm, no seal', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const lk = withBasket({ 'aicao:0': 2 }), z = lk.lingtian.zheng;
  const zAt = (over) => ({ ...lk, lingtian: { ...lk.lingtian, zheng: { ...z, ...over } } });
  const before = zAt({ L: 9, realm: 0, layer: '练气九层', stage: { id: 'cheng', name: '成年' } });
  const after = zAt({ L: 10, realm: 1, layer: '筑基一层', stage: { id: 'lingshou', name: '灵兽' } });
  const { f, seen, tapOn, settle, laid, made } = await zhengField(before, () => ({ ok: true, say: '狰长到筑基一层了。', look: after }));
  tapOn('[data-lt-sheet]', { ltSheet: 'zheng' });
  tapOn('[data-lt-zact]', { ltZact: 'feed' });
  tapOn('[data-lt-feed]', { ltFeed: 'aicao:0' }); await settle(); await settle();
  const seals = () => laid.filter((e) => /\bfeat\b/.test(e.className));
  assert.equal(seals().length, 1, 'one seal');
  assert.equal(seals()[0].className, 'feat lt-feat');
  assert.equal(seals()[0].innerHTML, riseSealHtml('zh', after.lingtian.zheng, true));
  assert.match(seals()[0].innerHTML, /<b>突破<\/b><span>狰 · 灵兽 · 筑基一层<\/span>/);
  assert.ok(made.some((e) => e.className === 'lt-zfx is-rise'), 'a pillar of light on the 狰');
  assert.doesNotMatch(seen(), /class="lt-sheet"/, 'the sheet is put away so it is seen');
  for (let i = 0; i < 3; i += 1) f.paint();
  assert.equal(seals().length, 1, 'a repaint plays nothing again');
  // a 层 inside the realm: a short glow, no seal
  const { tapOn: tap2, settle: s2, laid: laid2, made: made2, f: f2 } = await zhengField(after, () => ({ ok: true, say: 'x', look: zAt({ L: 11, realm: 1, layer: '筑基二层', stage: { id: 'lingshou', name: '灵兽' } }) }));
  tap2('[data-lt-zact]', { ltZact: 'cultivate' }); await s2(); await s2();
  assert.equal(laid2.filter((e) => /\bfeat\b/.test(e.className)).length, 0, 'no seal for a 层');
  assert.ok(made2.some((e) => e.className === 'lt-zfx is-layer'), 'a short glow');
  // the same 层 read again in the other language (its name changed, its number not) is no rise
  const { tapOn: tap3, settle: s3, laid: laid3, made: made3, f: f3 } = await zhengField(after, () => ({ ok: true, say: 'x', look: zAt({ L: 10, realm: 1, layer: 'Foundation 1', stage: { id: 'lingshou', name: 'spirit beast' } }) }));
  tap3('[data-lt-zact]', { ltZact: 'walk' }); await s3(); await s3();
  assert.equal(laid3.filter((e) => /\bfeat\b/.test(e.className)).length + made3.filter((e) => /lt-zfx/.test(e.className)).length, 0, 'no light, no seal');
  f.close(); f2.close(); f3.close();
});

// 灵宠 P2 (task HuBidtw2pe): the sheet's skills — learned ones with their 熟练 and what they do (the card's own words), 训练 and 带上;
// one not yet learned says the 层 it comes at; the head counts the carried set against the slots. Labels only, ≤ 20 words.
const atLayer = (L) => {
  const base = lookAt(past);
  const exp = 1e9, s = { ...past, tier: 'qi', step: Math.min(9, L), lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, mastery: {}, basket: {}, sown: base.lingtian.sown.map((x) => x.id), zheng: { exp, yaodan: 0 } } };
  return lookAt(s, hours(2));
};

test('the 狰 sheet lists its skills: learned with 熟练, a bar, its words, 训练 and 带上 / 带着; the rest with the 层 they come at', () => {
  const lk = atLayer(9), z = lk.lingtian.zheng;
  assert.deepEqual(z.carry, ['tianshang', 'huoxi']);
  for (const lang of ['zh', 'en']) {
    const w = wordsOf(lang), html = fieldHtml(ctxOf(lk, lang), { sheet: { kind: 'zheng' } });
    assert.ok(html.includes(w.slots(2, 2)), 'the head counts the carried set');
    assert.deepEqual([...html.matchAll(/data-lt-train="([a-z]+)"/g)].map((m) => m[1]), ['tianshang', 'huoxi', 'jishi', 'jiaoci'], '训练 for each learned skill below its top');
    assert.deepEqual([...html.matchAll(/data-lt-carry="([a-z]+)" aria-pressed="true"/g)].map((m) => m[1]), ['tianshang', 'huoxi']);
    assert.match(html, /lt-skill is-locked"><b>[^<]+<\/b><small>[^<]+<\/small>/, '五尾燎原 is not learned yet: its 层 alone');
    assert.ok(html.includes(w.learnAt(z.skills.find((s) => s.id === 'liaoyuan').layer)));
    for (const t of [w.skills, w.slots(4, 4), w.train, w.take, w.taken, w.lv(5, 5), w.learnAt('筑基一层')]) assert.ok(words(t, lang) <= 20, t);
  }
  const zh = fieldHtml(ctxOf(lk), { sheet: { kind: 'zheng' } });
  assert.match(zh, /<b>火息<\/b><em>熟练 1\/5<\/em><small>入阵：打 1 点<\/small>/, '火息 in the card\'s own words');
  assert.match(zh, /<b>舔伤<\/b><em>熟练 1\/5<\/em><small>每轮回 1 血<\/small>/, 'the name is not said twice');
  const en = fieldHtml(ctxOf(lk, 'en'), { sheet: { kind: 'zheng' } }); // the names are the save's language (Look's), the words the page's
  assert.match(en, /<em>Practice 1\/5<\/em><small>\+1 HP each turn<\/small>/, 'nor in English');
  assert.match(en, /<small>Its blow passes 1 armor<\/small>/);
});

test('训练 and 带上 go to the rules: a drill names its skill; 带上 adds to the carried set, 带着 takes it off — a refusal is the rules\' word', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const lk = atLayer(9);
  const { f, seen, tapOn, settle, writes } = await zhengField(lk, (a) => (a.action === 'carry' && a.skills.split(',').length > 2 ? { ok: false, reason: 'carry-many', say: '最多带 2 个。' } : { ok: true, say: 'ok' }));
  tapOn('[data-lt-sheet]', { ltSheet: 'zheng' });
  tapOn('[data-lt-train]', { ltTrain: 'huoxi' }); await settle();
  tapOn('[data-lt-carry]', { ltCarry: 'tianshang' }); await settle();
  tapOn('[data-lt-carry]', { ltCarry: 'jishi' }); await settle();
  assert.deepEqual(writes, [{ action: 'train', skill: 'huoxi' }, { action: 'carry', skills: 'huoxi' }, { action: 'carry', skills: 'tianshang,huoxi,jishi' }]);
  assert.match(seen(), /class="lt-note" role="status">最多带 2 个。</);
  f.close();
});
