// 灵宠 P3 — 性格 (design-lingchong § 10, task Udzbn5Lpae; Claude 2026-12-19 on Hanli's 「都按你建议来」): one nature a beast, fixed by its
// story (the 狰 was tamed with a 萝卜: 贪吃). Its liked verb gives a little more — a lift only, never a minus (design.md § Never).
// He finds it out: nothing names it until the liked verb has been done on `nature.found` sittings; then the beast's own line, once, and
// from then on its name on the sheet, in Look (Ling's facts) and in 银月's night facts. rules/lingtian.mjs decides all of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { lingtianBrief, storySources, zhengNow } from '../scripts/rules/lingtian.mjs';
import { lingtianNightWhat } from '../scripts/hersay.js';
import { fieldHtml } from '../scripts/lingtian.js';

const content = loadContent();
const T = content.lingtian, Z = T.zheng, N = Z.nature;
const START = new Date(2026, 9, 25, 9, 0); // 9 local: past the night's dawn
const HOUR = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR);
const beastRow = c => c.creatures.creatures.find(x => x.id === c.lingtian.zheng.beast).lingchong;
const VERB_NAMES = ['feed', 'pet', 'walk', 'train', 'sleep'];

function playedTo(scene) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const past = playedTo('wm-chaifang');
/* A save at 练气九层 with the 狰 holding `zheng` and a basket. */
const at = (zheng = {}, basket = { 'luobo:0': 20, 'aicao:0': 20 }, lang = 'zh') => ({
  ...past, lang, tier: content.ladder.tiers[0].id, step: 9, stamina: 50, stamina_at: START.toISOString(),
  lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket, mastery: {}, sown: storySources(content).map(r => r.herb), zheng: { exp: 400, yaodan: 0, tired_until: null, ...zheng } },
});
const call = (c, s, args, now = START) => VERBS.lingtian(s, c, { now, quests: [] }, args);
const must = (c, s, args, now = START) => {
  const out = call(c, s, args, now);
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  return out;
};
/* The content with the 狰's nature swapped (null: none at all) — the four natures it does not have, run through the same rules. */
function withNature(id) {
  const c = structuredClone(content), row = beastRow(c);
  if (id) row.nature = id; else delete row.nature;
  return c;
}
/* The verb a nature likes, as a move from a state that lets it be done. */
const MOVES = {
  feed: { args: { action: 'feed', id: 'luobo' }, zheng: {} },
  walk: { args: { action: 'walk' }, zheng: {} },
  pet: { args: { action: 'pet' }, zheng: {} },
  train: { args: { action: 'train', skill: 'tianshang' }, zheng: {} },
  sleep: { args: { action: 'sleep' }, zheng: { energy: 1, energy_at: START.toISOString() } },
};

test('data: the 狰 is 贪吃, fixed in its creature row; every nature likes one of its verbs and is worded in both languages', () => {
  const row = beastRow(content);
  assert.equal(row.nature, 'tanchi', 'tamed with a 萝卜 (第四回): 贪吃');
  for (const lang of ['zh', 'en']) assert.ok(row.found?.[lang], `its found line in ${lang}`);
  assert.match(row.found.zh, /萝卜/, 'its found line is its story\'s');
  const kinds = Object.keys(T.natures).filter(k => !k.startsWith('_'));
  assert.deepEqual(kinds.sort(), ['haodong', 'haodou', 'lan', 'nianren', 'tanchi']);
  const verbs = kinds.map(k => T.natures[k].verb);
  assert.deepEqual([...verbs].sort(), [...VERB_NAMES].sort(), 'one nature a verb (design-lingchong § 10)');
  for (const k of kinds) for (const f of ['name', 'about', 'liked']) for (const lang of ['zh', 'en']) assert.ok(T.natures[k][f]?.[lang], `${k}.${f}.${lang}`);
  assert.deepEqual(N, { lift: 1.2, bond: 1, found: 3 }, 'the numbers are derived from balance.json master.lingtian.pet.nature');
  assert.equal(at().lingtian.zheng.nature, undefined, 'the save holds no nature');
});

test('a lift only: each nature\'s liked verb gives at least what the plain verb gives, in every number, and more in the one it tilts', () => {
  const plain = withNature(null), nums = z => ({ mood: z.mood.n, bond: z.bond, body: z.body.n, energy: z.energy.n, emax: z.energy.max, exp: z.exp, pts: z.skills.reduce((n, s) => n + s.pts, 0) });
  const tilted = { tanchi: 'mood', haodong: 'mood', haodou: 'mood', nianren: 'bond', lan: 'energy' };
  for (const [id, key] of Object.entries(tilted)) {
    const c = withNature(id), m = MOVES[c.lingtian.natures[id].verb], s = at(m.zheng);
    const a = nums(must(c, s, m.args).result.lingtian.zheng), b = nums(must(plain, s, m.args).result.lingtian.zheng);
    for (const k of Object.keys(a)) assert.ok(a[k] >= b[k], `${id}: ${k} ${a[k]} ≥ ${b[k]} (never a minus)`);
    assert.ok(a[key] > b[key], `${id}: more ${key} (${a[key]} > ${b[key]})`);
  }
  // the numbers, read off the table
  const fed = must(content, at(), MOVES.feed.args).result.lingtian.zheng;
  assert.equal(fed.mood.n, Z.mood.calm + Math.round(Z.treat.mood * N.lift), '贪吃: the treat\'s 心情 × lift');
  const herb = must(content, at(), { action: 'feed', id: 'aicao' }).result.lingtian.zheng;
  assert.equal(herb.mood.n, Z.mood.calm, '贪吃: a root herb gives no 心情, lifted or not');
  const drill = must(withNature('haodou'), at(), MOVES.train.args).result.lingtian.zheng;
  assert.equal(drill.mood.n, Z.mood.calm, '好斗: the drill costs no 心情');
  const lazy = withNature('lan');
  assert.equal(zhengNow(lazy, at(), START).energy.max, Math.round(Z.jingli.max * N.lift), '懒: a fuller 精力');
  const woke = must(lazy, at(MOVES.sleep.zheng), MOVES.sleep.args);
  assert.equal(zhengNow(lazy, woke.state, hours(Z.jingli.sleep_hours)).energy.n, Math.round(Z.jingli.max * N.lift), '懒: it wakes with it');
});

test('found out: nothing on the first sittings, its line once on the `found`th, its liked line after — counted once a sitting', () => {
  let s = at();
  const said = [];
  for (let k = 0; k < N.found + 1; k += 1) {
    const now = hours(k * Z.pet.sitting_hours + 0.1);
    const first = must(content, s, { action: 'feed', id: 'luobo' }, now);
    const again = must(content, first.state, { action: 'feed', id: 'aicao' }, new Date(now.getTime() + 60_000)); // the same sitting
    said.push([first.result, again.result]);
    s = { ...again.state, lingtian: { ...again.state.lingtian, zheng: { ...again.state.lingtian.zheng, energy: null } } }; // fed again next sitting
  }
  const line = beastRow(content).found.zh, liked = T.natures.tanchi.liked.zh;
  for (let k = 0; k < N.found - 1; k += 1) {
    for (const r of said[k]) {
      assert.equal(r.found, undefined, `sitting ${k + 1}: nothing found`);
      assert.equal(r.liked, undefined);
      assert.ok(!r.say.includes(line) && !r.say.includes(liked), `sitting ${k + 1}: the plain say (${r.say})`);
      assert.equal(r.lingtian.zheng.nature, null, 'Look names no nature yet');
    }
  }
  const [hit, same] = said[N.found - 1];
  assert.deepEqual(hit.found, { id: 'tanchi', name: '贪吃' }, `found on sitting ${N.found}`);
  assert.equal(hit.liked, true);
  assert.ok(hit.say.startsWith('狰叼走') && hit.say.endsWith(line), `its line after the verb's say: ${hit.say}`);
  assert.deepEqual(hit.lingtian.zheng.nature, { id: 'tanchi', name: '贪吃', about: T.natures.tanchi.about.zh, verb: 'feed' });
  assert.equal(same.found, undefined, 'the line is said once');
  assert.ok(same.say.endsWith(liked) && !same.say.includes(line), `then its liked line: ${same.say}`);
  const [later] = said[N.found];
  assert.equal(later.found, undefined, 'never again');
  assert.equal(later.liked, true);
  assert.equal(s.lingtian.zheng.liked_n, N.found + 1, 'the count only rises');
});

test('only its liked verb finds it out, and the record counts nothing for a beast with no nature', () => {
  let s = at({ liked_n: N.found - 1, liked_at: START.toISOString() });
  const walked = must(content, s, { action: 'walk' }, hours(2));
  assert.equal(walked.result.found, undefined, 'a walk is not what a 贪吃 beast likes');
  assert.equal(walked.state.lingtian.zheng.liked_n, N.found - 1);
  const none = must(withNature(null), s, { action: 'feed', id: 'luobo' }, hours(2));
  assert.equal(none.result.found, undefined);
  assert.equal(none.result.lingtian.zheng.nature, null);
  s = must(content, s, { action: 'feed', id: 'luobo' }, hours(2)).state;
  assert.equal(zhengNow(content, s, hours(2)).nature.name, '贪吃');
});

test('an old save (no count in its record) loads: its beast\'s nature, not yet found, and found the same way', () => {
  const old = at();
  assert.equal('liked_n' in old.lingtian.zheng, false);
  const z = zhengNow(content, old, START);
  assert.equal(z.nature, null, 'not found yet');
  assert.equal(z.energy.max, Z.jingli.max, '贪吃: the plain 精力');
  const fed = must(content, old, { action: 'feed', id: 'luobo' });
  assert.equal(fed.state.lingtian.zheng.liked_n, 1);
});

test('Look is silent before it is found — no name anywhere in the field\'s brief or her night facts; after, both carry it, the card does not', () => {
  const name = T.natures.tanchi.name.zh, away = hours(30);
  // a night that ripened his 萝卜 (planted as he left): something for the card and for her
  const night = st => lingtianBrief(content, { ...st, lingtian: { ...st.lingtian, last_act: START.toISOString(), patches: [{ soil: '金', herb: 'luobo', age: 0, planted_at: START.toISOString() }] } }, away).night;
  const before = at();
  assert.doesNotMatch(JSON.stringify(lingtianBrief(content, before, START)), new RegExp(name));
  const nb = night(before);
  assert.ok(nb.any && lingtianNightWhat(nb, true), 'a night she speaks of');
  assert.doesNotMatch(lingtianNightWhat(nb, true), new RegExp(name));
  const n = night(at({ liked_n: N.found, liked_at: START.toISOString() }));
  assert.ok(!n.says.some(x => x.includes(name)), 'the card does not print it');
  const what = lingtianNightWhat(n, true);
  assert.ok(what.startsWith(n.says.join('')) && what.endsWith(n.facts.at(-1)), `the card's says lead, its 性格 last: ${what}`);
  assert.match(n.facts.at(-1), new RegExp(name));
  const en = lingtianBrief(content, { ...at({ liked_n: N.found }), lang: 'en' }, START).zheng.nature;
  assert.equal(en.name, T.natures.tanchi.name.en, 'in his language');
});

test('the sheet says its 性格 in words once found, and nothing before', () => {
  const ctx = lk => ({ look: { lingtian: lk }, lang: 'zh', artBase: '../worlds/jiuding/' });
  const before = fieldHtml(ctx(lingtianBrief(content, at(), START)), { sheet: { kind: 'zheng' } });
  assert.doesNotMatch(before, /lt-znature|性格/);
  const after = fieldHtml(ctx(lingtianBrief(content, at({ liked_n: N.found }), START)), { sheet: { kind: 'zheng' } });
  assert.match(after, /<span>性格<\/span><span class="lt-znature"><em>贪吃<\/em> <small>见了吃的就走不动。<\/small><\/span>/);
  assert.doesNotMatch(after.match(/lt-znature[^]*?<\/span>/)[0], /\d/, 'words, never a number');
});
