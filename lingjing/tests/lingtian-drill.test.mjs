// 训练 seen in the field, 银月 the 狰's teacher (task N46qghyciQ, part B; design.md § 灵宠 · 训练 in the field). The rules say what a drill is seen
// by (`does`, `taught`, `mark`), one table says how (lingtian-drill.js, the phone's too), the page plays it — and only a milestone she taught
// ever asks her for a word.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, VERBS } from '../scripts/rules.mjs';
import { herAway } from '../scripts/rules/companion.mjs';
import { sceneLine } from '../scripts/rules/hui.mjs';
import { drillSteps, drillTable, HOLD_MARK } from '../scripts/lingtian-drill.js';
import { MOMENTS, herMode, lingtianDrillKey, lingtianDrillWhat, momentFacts, poolOf } from '../scripts/hersay.js';
import { drillTag, fieldHtml, wordsOf, ZHENG_FRAMES } from '../scripts/lingtian.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const content = loadContent(), Z = content.lingtian.zheng, NEED = Z.train.need;
const START = new Date(2026, 9, 25, 9, 0);
process.env.LINGJING_STAMINA_LIMIT = '0';
const past = playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state;
delete process.env.LINGJING_STAMINA_LIMIT;
const AWAKE = { joined: '2026-10-25', awake: true }, ASLEEP = { joined: '2026-10-25', asleep: true };
const save = (zheng = {}, over = {}) => ({
  ...past, tier: 'qi', step: 9, stamina: 50, stamina_at: START.toISOString(), companion: AWAKE, ...over,
  lingtian: { patches: [{ herb: null }], seeds: {}, basket: {}, mastery: {}, zheng: { exp: 1e9, yaodan: 0, ...zheng }, ...over.lingtian },
});
const train = (s, skill, over = {}) => VERBS.lingtian(s, content, { now: START, quests: [] }, { action: 'train', skill, ...over }).result;

test('the rules say what a drill is seen by: what the skill does, and the milestone it reached — the first ever, a 熟练 more, the last', () => {
  const first = train(save(), 'huoxi').trained;
  assert.deepEqual([first.does, first.mark, first.taught, first.of], ['damage', 'first', true, NEED.length]);
  assert.equal(train(save({ skills: { tianshang: 10 } }), 'huoxi').trained.mark, null, 'its first of this skill, not its first ever: a plain drill');
  assert.equal(train(save({ skills: { huoxi: NEED[1] - 1 } }), 'huoxi').trained.mark, 'up');
  assert.equal(train(save({ skills: { huoxi: NEED.at(-1) - 1 } }), 'huoxi').trained.mark, 'top');
  assert.equal(train(save({ skills: { jishi: NEED.at(-1) - 1 } }), 'jishi').trained.does, 'hold', 'grown, it strikes too: still the cry that holds');
  const tired = train(save({ tired_until: new Date(START.getTime() + 9e6).toISOString() }), 'huoxi');
  assert.equal(tired.trained.taught, true, 'tired by a lost fight it sits out fights, not its lessons');
});

test('she teaches only while she is there and the 狰 is the one in the field — without her the drill gives exactly the same', () => {
  const s = save({ skills: { huoxi: 10 } }), mine = train(s, 'huoxi');
  for (const companion of [ASLEEP, { joined: false }, undefined]) {
    const r = train({ ...s, companion }, 'huoxi');
    assert.equal(r.trained.taught, false);
    assert.deepEqual({ ...r, trained: { ...r.trained, taught: true }, lingtian: null }, { ...mine, lingtian: null }, 'the same gain, the same word');
  }
  // another beast in front (none is painted to walk the field yet: one is let to, here), and a beast in the 灵兽袋
  const open = { ...content, lingtian: { ...content.lingtian, field_beasts: ['fuzhu'] } };
  const out = { ...s, cast: ['zheng', 'fuzhu'], lingtian: { ...s.lingtian, out: 'fuzhu' } };
  const run = (c, args) => VERBS.lingtian(out, c, { now: START, quests: [] }, { action: 'train', skill: 'huoxi', ...args }).result;
  assert.equal(run(open, { beast: 'zheng' }).trained.taught, false, 'the 狰 is not the one in the field');
  assert.equal(run(content, { beast: 'zheng' }).trained.taught, true, 'no field frames: the 狰 is in front as ever');
});

test('she is drawn on her stone exactly when she teaches — awake, asleep, away on a line she does not live on, never found', () => {
  const huis = Object.entries(content.chapters).flatMap(([chapter, ch]) => Object.entries(ch.scenes ?? {}).map(([scene, sc]) => ({ chapter, scene, line: sceneLine(content, sc) })));
  const elsewhere = huis.find((h) => h.line && !content.lore.lines.includes(h.line));
  assert.ok(elsewhere, 'the book has a line she is not on');
  const s = save({ skills: { huoxi: 10 } }), away = { ...s, chapter: elsewhere.chapter, scene: elsewhere.scene };
  assert.ok(herAway(content, away), 'she is away there');
  for (const [name, x, want] of [['awake', s, true], ['asleep', { ...s, companion: ASLEEP }, false], ['away', away, false], ['never found', { ...s, companion: { joined: false } }, false]]) {
    assert.equal(train(x, 'huoxi').trained.taught, want, name);
    assert.equal(herMode(look(x, content, { now: START, quests: [] })) === 'awake', want, `${name}: the page draws her by Look`);
  }
});

test('refused — asleep, no 精力, at the top — there is no drill to see', () => {
  for (const [zheng, why] of [[{ slept_at: START.toISOString() }, 'asleep'], [{ energy: 1, energy_at: START.toISOString() }, 'no-energy'], [{ skills: { huoxi: NEED.at(-1) } }, 'top']]) {
    const r = train(save(zheng), 'huoxi');
    assert.deepEqual([r.ok, r.refused, r.trained], [false, why, undefined]);
    assert.ok(r.say, 'and the rules say why');
  }
});

test('the one table: every skill a beast has is shown; taught, it goes to her stone, heeds her, does it twice, and ends by her with the gain', () => {
  const src = read('scripts/lingtian-zheng.js'), css = read('scripts/lingtian.css');
  const frames = Object.fromEntries([...src.matchAll(/(\w+): \{ f: \[([^\]]+)\]/g)].map((m) => [m[1], m[2].match(/\w+/g)]));
  for (const [does, both] of Object.entries(drillTable().steps)) for (const [how, steps] of Object.entries(both)) {
    for (const st of steps) {
      assert.ok(frames[st.pose]?.every((f) => ZHENG_FRAMES.includes(f)), `${does}: ${st.pose} is a painted pose`);
      if (st.fx) assert.match(css, new RegExp(`\\.lt-zdo\\.is-${st.fx} \\{`), `${st.fx} has its light`);
    }
    assert.equal(steps.filter((x) => x.mark).length, 1, 'one ending');
    assert.equal(steps.at(-1).after, true);
    assert.ok(steps.at(-2).mark, 'the gain is the last thing seen before it goes home');
    assert.equal(steps.some((x) => x.cue), how === 'taught', 'her light only when she teaches');
  }
  const taught = drillSteps('damage', true);
  assert.ok(taught[0].walk && taught[0].at.x < 45, 'it walks to her stone, at the left');
  assert.equal(taught.filter((x) => x.fx === 'flame').length, 2);
  const does = new Set(content.creatures.creatures.flatMap((c) => c.lingchong?.skills ?? []).map((k) => train(save({ yaodan: 1 }, { tier: 'foundation', step: 5 }), k.id).trained?.does));
  for (const d of does) assert.ok(d && drillTable().steps[d], `${d} is in the table`);
});

test('a milestone is a fact for her, once for each step; a plain drill, or one she did not teach, is nothing to ask her', () => {
  const x = (over) => ({ skill: 'huoxi', name: '火息', pts: 10, from: 1, to: 2, of: 5, mark: 'up', taught: true, ...over });
  assert.equal(lingtianDrillWhat(x({ mark: null })), null);
  assert.equal(lingtianDrillWhat(x({ taught: false })), null);
  assert.equal(lingtianDrillWhat(x()), '狰的「火息」熟练升到2/5。');
  assert.equal(lingtianDrillWhat(x({ mark: 'first', to: 1 }), false), "The Zheng's first drill ever: 火息.");
  assert.equal(MOMENTS.lingtian_drill.once, 'key');
  assert.notEqual(lingtianDrillKey(x()), lingtianDrillKey(x({ to: 3 })));
  for (const lang of ['zh', 'en']) for (const mark of ['first', 'up', 'top']) {
    const what = lingtianDrillWhat(x({ mark }), lang === 'zh');
    assert.ok(momentFacts('lingtian_drill', what, lang, { max: 220 }).startsWith(what), 'the fact reaches her whole');
    assert.ok(poolOf('lingtian_drill', { lang, variant: mark }).length >= 2);
    assert.ok(drillTag(lang, x({ mark })).length <= 30);
  }
});

/* The page over a fake DOM that keeps its nodes, the clock the test's; `reply` is the rules' answer to the drill. */
async function fieldWith(t, reply, { still = false } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  globalThis.Image ??= class {};
  const { createField } = await import('../scripts/lingtian-page.js');
  const made = [], lessons = [];
  const node = () => ({ className: '', innerHTML: '', textContent: '', hidden: false, style: { setProperty() {} }, dataset: {}, append() {}, appendChild() {}, remove() { this.gone = true; }, contains: () => true, querySelector: () => node() });
  const host = node();
  host.ownerDocument = { createElement: () => { const el = node(); made.push(el); return el; } };
  const lk = { ...look(save(), content, { now: START, quests: [] }), companion: AWAKE };
  const f = createField({
    look: () => lk, lang: () => 'zh', artBase: () => '', cardFace: () => '', still: () => still, host: () => host, isOpen: () => true, setOpen() {}, close() {},
    write: async (_v, a) => (a.action === 'told' ? { ok: true } : reply), refresh: async () => {}, failed: () => ({ ok: false }), refusal: (r) => r.say, herNight() {}, herLesson: (x) => lessons.push(x),
  });
  f.draw();
  const tapOn = (sel, dataset = {}) => f.tap({ target: { closest: (q) => (q === sel ? { dataset } : null) } });
  tapOn('[data-lt-night-go]');
  const flush = async () => { for (let k = 0; k < 12; k += 1) await Promise.resolve(); };
  const pass = async (ms) => { for (let left = ms; left > 0; left -= 100) { t.mock.timers.tick(Math.min(100, left)); await flush(); } };
  tapOn('[data-lt-sheet]', { ltSheet: 'zheng' });
  tapOn('[data-lt-train]', { ltTrain: 'huoxi' });
  await flush();
  return { f, lessons, pass, tapOn, flush, seen: () => made.find((e) => e.className === 'lt-page').innerHTML, z: () => made.find((e) => /^lt-z /.test(e.className)).className, lights: () => made.filter((e) => !e.gone && /lt-z(do|tag|fx)/.test(e.className)).map((e) => e.className + (e.textContent ? `:${e.textContent}` : '')) };
}
const drilled = (over = {}) => ({ ok: true, say: '规则的话', trained: { skill: 'huoxi', name: '火息', pts: 10, from: 1, to: 1, of: 5, does: 'damage', mark: null, taught: true, ...over } });

test('a plain drill asks nobody: seen from the walk to the gain, the rules\' word at its end, the sheet still his', async (t) => {
  const p = await fieldWith(t, drilled());
  assert.match(p.z(), /pose-walk is-drill/);
  assert.doesNotMatch(p.seen(), /规则的话/, 'the word waits for the end');
  await p.pass(1600);
  assert.match(p.z(), /pose-heed is-drill is-cue/, 'it heeds her, her light on');
  await p.pass(1700);
  assert.match(p.z(), /pose-bristle is-drill$/);
  assert.deepEqual(p.lights(), ['lt-zdo is-flame']);
  await p.pass(2700);
  assert.deepEqual(p.lights(), ['lt-ztag:火息 +10']);
  assert.match(p.seen(), /lt-note" role="status">规则的话/);
  await p.pass(1800);
  assert.doesNotMatch(p.z(), /is-drill/, 'over: a sheet that stepped down comes back');
  assert.deepEqual([p.lessons.length, p.lights().length], [0, 0]);
  p.f.close();
});

test('a milestone she taught: asked once, the sheet put away, the gold mark over the 狰, her word held for it — and the 狰 does not start at it', async (t) => {
  const p = await fieldWith(t, drilled({ mark: 'up', to: 2 }));
  assert.deepEqual(p.lessons.map((x) => x.mark), ['up']);
  assert.doesNotMatch(p.seen(), /class="lt-sheet"/);
  await p.pass(1000);
  assert.equal(p.f.herSaid('又长进一分。'), true);
  assert.doesNotMatch(p.seen(), /又长进一分/, 'not before it is earned');
  assert.match(p.z(), /is-drill/, 'nor does her word break the drill off');
  await p.pass(5000);
  assert.match(p.seen(), /lt-say is-new is-lesson" role="status"><b>银月<\/b>又长进一分。/);
  assert.ok(p.lights().includes(`lt-ztag is-up:火息 · ${wordsOf('zh').lv(2, 5)}`));
  assert.match(p.z(), /pose-heed/);
  await p.pass(HOLD_MARK);
  p.f.close();
});

test('without her: no word asked at a milestone, no walk to her, the mark all the same', async (t) => {
  const p = await fieldWith(t, drilled({ mark: 'up', to: 2, taught: false }));
  assert.match(p.z(), /pose-ready is-drill$/, 'where it stands');
  await p.pass(2900);
  assert.ok(p.lights().some((x) => x.startsWith('lt-ztag is-up')));
  assert.doesNotMatch(p.z(), /is-cue/);
  assert.equal(p.lessons.length, 0);
  p.f.close();
});

test('its last 精力: the drill is seen, then it lies down; a stroke in the middle ends it and nothing is left waiting', async (t) => {
  const p = await fieldWith(t, { ...drilled(), slept: true });
  await p.pass(4000);
  assert.match(p.z(), /is-drill/);
  await p.pass(4500);
  assert.match(p.z(), /pose-sleep$/);
  p.f.close(); t.mock.timers.reset();
  const q = await fieldWith(t, drilled({ mark: 'top', to: 5 }));
  await q.pass(500);
  q.f.herSaid('练成了。');
  q.tapOn('.lt-z'); await q.flush();
  assert.doesNotMatch(q.z(), /is-drill/);
  q.tapOn('[data-lt-sheet-close]');
  assert.match(q.seen(), /练成了。/, 'her word is not lost with the drill');
  q.f.close();
});

test('a refusal plays nothing; at the top the row says so in the button\'s place', async (t) => {
  const p = await fieldWith(t, { ok: false, refused: 'no-energy', say: '精力不够，先让它睡。' });
  assert.doesNotMatch(p.z(), /is-drill/);
  assert.match(p.seen(), /lt-note" role="status">精力不够/);
  p.f.close();
  const lk = look(save({ skills: { huoxi: NEED.at(-1) } }), content, { now: START, quests: [] });
  const html = fieldHtml({ look: lk, lang: 'zh', artBase: '' }, { sheet: { kind: 'zheng' } });
  assert.match(html, /<span class="lt-topped">练成<\/span>/);
  assert.doesNotMatch(html, /data-lt-train="huoxi"/);
});

test('she sits on her stone only while she walks with him; asleep or away the stone is bare, and still a way to ask for her', () => {
  const lk = look(save(), content, { now: START, quests: [] });
  const html = (companion) => fieldHtml({ look: { ...lk, companion }, lang: 'zh', artBase: '' }, {});
  assert.match(html(AWAKE), /lt-herfig/);
  for (const c of [ASLEEP, { ...AWAKE, away: '今线' }, null]) {
    assert.doesNotMatch(html(c), /lt-herfig/);
    assert.match(html(c), /data-lt-her[\s\S]*lt-stone/);
  }
});
