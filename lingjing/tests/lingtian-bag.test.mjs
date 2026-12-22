// 灵宠 P3 part 3 — more 灵宠 and the 灵兽袋 (design-lingchong § 11, task Udzbn5Lpae; Claude 2026-12-19 on Hanli's 「都按你建议来」·「不用问我」).
// Every beast he tamed (`cast`, a creatures.json row with a 灵根, not a person) is a 灵宠 he raises: one table of numbers for all of them,
// keyed by id (rules/lingtian.mjs tableFor), its root and treat its own row's; its record at `lingtian.pets.<id>` (the 狰's stays at
// `lingtian.zheng`). The 灵兽袋 comes with the second, said once. One in the field — only a beast with field frames. A save with only the
// 狰 plays exactly as it did before the bag (the golden: tests/lingtian-golden.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { VERBS } from '../scripts/rules.mjs';
import { lingtianBrief, petTable, petsOf, zhengDeal } from '../scripts/rules/lingtian.mjs';
import { fieldHtml, ZHENG_FRAMES } from '../scripts/lingtian.js';
import { golden, withoutNew } from './lingtian-golden.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian;
const START = new Date(2026, 9, 25, 9, 0); // 9 local: past the night's dawn
const HOUR = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR);
const call = (s, args, now = START, c = content) => VERBS.lingtian(s, c, { now, quests: [] }, args);
const must = (s, args, now = START, c = content) => {
  const out = call(s, args, now, c);
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  return out;
};
const refused = (s, args, now = START, c = content) => {
  const out = call(s, args, now, c);
  assert.equal(out.result.ok, false, JSON.stringify(out.result));
  assert.equal(out.state, null, 'a refusal writes nothing');
  return out.result;
};
const GOLDEN = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/lingtian-zheng-golden.json'), 'utf8'));
/* A save at 练气九层 with the field open (the golden's), the 狰 and `cast` tamed, a basket of 水 and 火 herbs and the 夫诸's treat. */
function at(cast = ['zheng', 'fuzhu'], extra = {}) {
  return {
    world: content.world.id, name: 'test', lang: 'zh', tier: content.ladder.tiers[0].id, step: 9, stamina: 50, stamina_at: START.toISOString(),
    done_scenes: [T.after], cast, bag: {},
    lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket: { 'cheqiancao:0': 4, 'aicao:0': 2, 'lingzhi:0': 1 }, mastery: {}, sown: (T.story_seeds?.sources ?? []).map(r => r.herb), zheng: { exp: 0, yaodan: 0, tired_until: null }, ...extra },
  };
}
const look = (s, now = START, c = content) => call(s, { action: 'look' }, now, c).result.lingtian;

test('a save with only the 狰 plays exactly as before the 灵兽袋: every verb, a night and the deal, in both languages', () => {
  // (the Look's keys added since — a beast's `gear`, § 12 — are GOLDEN_NEW's, left out; tests/lingtian-gear.test.mjs holds what they say)
  assert.deepEqual(withoutNew(golden(content)), GOLDEN);
  // and it never grows a bag: no key in its Look, nothing stamped in its save
  for (const lang of ['zh', 'en']) {
    for (const step of GOLDEN[lang].steps) {
      if (step.result.lingtian) assert.equal('bag' in step.result.lingtian, false);
      if (step.lingtian) for (const k of ['pets', 'out', 'bag_told']) assert.equal(k in step.lingtian, false, k);
    }
  }
});

test('one table for every 灵宠: the 狰\'s numbers, keyed by id — its root and treat from its own creatures.json row; stages the 狰\'s alone', () => {
  const z = petTable(content, 'zheng'), f = petTable(content, 'fuzhu');
  assert.equal(T.zheng.beast, 'zheng');
  assert.deepEqual({ ...z, beast: undefined, root: undefined, favourite: undefined }, { ...T.zheng, beast: undefined, root: undefined, favourite: undefined });
  assert.deepEqual([z.root, z.favourite], ['火', 'luobo'], 'the 狰: 火, and the 萝卜 that tamed it');
  assert.deepEqual([f.root, f.favourite, f.stages], ['水', 'lingzhi', []], '夫诸: 水, its 灵芝 (a field herb); no stages');
  const { beast: _a, root: _b, favourite: _c, stages: _d, ...shared } = f, { beast: _e, root: _f, favourite: _g, stages: _h, ...own } = z;
  assert.deepEqual(shared, own, 'no second copy of the numbers for "other beasts"');
  // a beast whose `likes` is no field herb has no treat
  assert.equal(petTable(content, 'jingwei').favourite, null, 'the 玉鱼 is no herb');
  // the climb holds for every root: the field holds as many kinds of each
  const field = content.items.items.filter(i => i.field);
  const counts = ['金', '木', '水', '火', '土'].map(r => field.filter(i => i.field.wx === r).length);
  assert.ok(counts.every(n => n === counts[0]), `herbs per root: ${counts}`);
});

test('who is a 灵宠: the 狰 first, then every beast he tamed with a 灵根, in the order tamed — never a person, never twice', () => {
  assert.deepEqual(petsOf(content, { cast: [] }), ['zheng']);
  assert.deepEqual(petsOf(content, { cast: ['fuzhu', 'zheng', 'foe-sunergou', 'nobody', 'paoxiao', 'fuzhu'] }), ['zheng', 'fuzhu', 'paoxiao']);
});

test('the 灵兽袋: no bag with the 狰 alone; from the second 灵宠 its line once, until a move; each beast its card picture, facts and verbs', () => {
  assert.equal('bag' in look(at(['zheng'])), false);
  const lt = look(at());
  assert.equal(lt.bag.told, false);
  assert.equal(lt.bag.news, T.words.zh.bag_open);
  assert.equal(lt.bag.out, 'zheng');
  assert.deepEqual(lt.bag.beasts.map(b => b.id), ['zheng', 'fuzhu']);
  const [z, f] = lt.bag.beasts;
  assert.deepEqual({ ...z, id: undefined, name: undefined, art: undefined, out: undefined, walks: undefined, acts: undefined, feeds: undefined }, { ...lt.zheng, id: undefined, name: undefined, art: undefined, out: undefined, walks: undefined, acts: undefined, feeds: undefined }, 'the 狰 in the bag is Look\'s 狰');
  assert.deepEqual([f.name, f.art, f.out, f.walks, f.root, f.L, f.card, f.stage, f.skills, f.nature], ['夫诸', 'art/creatures/fuzhu.webp', false, false, { wx: '水', el: 'water' }, 1, undefined, null, [], null]);
  assert.deepEqual(f.acts, ['feed', 'pet', 'cultivate', 'sleep'], 'no 散步 from the bag');
  assert.deepEqual(z.acts, ['feed', 'pet', 'walk', 'cultivate', 'sleep']);
  assert.deepEqual(f.feeds.map(h => [h.id, Boolean(h.treat)]), [['cheqiancao', false], ['aicao', false], ['lingzhi', true]], 'every herb of the basket');
  assert.deepEqual(f.feeds.map(h => [h.id, Boolean(h.own), h.exp > 0]), [['cheqiancao', true, true], ['aicao', false, false], ['lingzhi', false, true]], 'its own root marked; another root\'s gives no 修为');
  assert.deepEqual(z.feeds.filter(h => h.own).map(h => h.id), ['aicao', 'lingzhi'], 'the 狰\'s own: the 火 herbs (灵芝 is 火)');
  // its card art is the row's, and it is there
  for (const b of lt.bag.beasts) assert.ok(fs.existsSync(path.join(ROOT, 'worlds', content.world.id, b.art)), b.art);
  // a move stamps the line said
  const s = must(at(), { action: 'pet', beast: 'fuzhu' }).state;
  assert.equal(s.lingtian.bag_told, true);
  assert.deepEqual([look(s).bag.told, look(s).bag.news], [true, null]);
});

test('raising a bag beast: its verbs write its own record at `pets.<id>` and leave the 狰\'s alone; a 火 herb gives it no 修为', () => {
  const s0 = at();
  const fed = must(s0, { action: 'feed', beast: 'fuzhu', id: 'cheqiancao', n: 2 });
  assert.equal(fed.result.beast, 'fuzhu');
  assert.equal(fed.result.say, '夫诸吃了2份车前草。');
  assert.ok(fed.state.lingtian.pets.fuzhu.exp > 0);
  assert.equal(fed.state.lingtian.pets.fuzhu.energy, T.zheng.jingli.max - 2);
  assert.deepEqual(fed.state.lingtian.zheng, s0.lingtian.zheng, 'the 狰 untouched');
  assert.equal(fed.state.lingtian.basket['cheqiancao:0'], 2);
  const snack = must(s0, { action: 'feed', beast: 'fuzhu', id: 'aicao' });
  assert.deepEqual([snack.result.fed.exp, snack.state.lingtian.pets.fuzhu.exp, snack.result.say], [0, 0, '夫诸嚼了1份艾草，只当零嘴。']);
  const treat = must(s0, { action: 'feed', beast: 'fuzhu', id: 'lingzhi' });
  assert.equal(treat.result.fed.treat, true);
  const en = must({ ...s0, lang: 'en' }, { action: 'feed', beast: 'fuzhu', id: 'cheqiancao' });
  assert.match(en.result.say, /^The fuzhu ate 1 /);
  // 抚触, 修行, 睡觉
  let s = must(s0, { action: 'pet', beast: 'fuzhu' }).state;
  assert.equal(s.lingtian.pets.fuzhu.bond, T.zheng.bond.sitting);
  const cult = must(s, { action: 'cultivate', beast: 'fuzhu' });
  assert.ok(cult.result.cultivated.exp > 0);
  assert.match(cult.result.say, /^夫诸/);
  s = cult.state;
  assert.equal(refused(s, { action: 'pet', beast: 'fuzhu' }).refused, 'asleep');
  must(s, { action: 'pet' }); // the 狰 is awake: its own 精力, its own sleep
  s = must(at(), { action: 'feed', beast: 'fuzhu', id: 'cheqiancao' }).state;
  assert.equal(must(s, { action: 'sleep', beast: 'fuzhu' }).state.lingtian.pets.fuzhu.slept_at, START.toISOString());
  // no field walk from the bag; no skills without a list; no beast he has not tamed
  assert.equal(refused(s0, { action: 'walk', beast: 'fuzhu' }).refused, 'not-out');
  assert.equal(refused(s0, { action: 'train', beast: 'fuzhu', skill: 'tianshang' }).refused, 'no-skill');
  assert.equal(refused(s0, { action: 'carry', beast: 'fuzhu', skills: 'tianshang' }).refused, 'not-learned');
  for (const action of ['feed', 'pet', 'cultivate', 'sleep']) assert.equal(refused(s0, { action, beast: 'paoxiao', id: 'cheqiancao' }).refused, 'not-tamed', action);
  // with no beast named, a verb is the 狰's, as before
  assert.equal(must(s0, { action: 'feed', id: 'aicao' }).state.lingtian.pets, undefined);
});

test('one in the field: only a beast with field frames goes out (today the 狰); with a second painted one the switch moves the field\'s verbs', () => {
  assert.deepEqual(T.field_beasts, ['zheng']);
  assert.deepEqual(refused(at(), { action: 'out', beast: 'fuzhu' }).refused, 'no-field-art');
  assert.deepEqual(refused(at(), { action: 'out', beast: 'zheng' }).refused, 'already-out');
  assert.deepEqual(refused(at(), { action: 'out', beast: 'paoxiao' }).refused, 'not-tamed');
  // a world where 夫诸 is painted too (synthetic: the page never offers it today)
  const c = structuredClone(content);
  c.lingtian.field_beasts = ['zheng', 'fuzhu'];
  const went = must(at(), { action: 'out', beast: 'fuzhu' }, START, c);
  assert.equal(went.state.lingtian.out, 'fuzhu');
  assert.equal(went.result.say, '夫诸从灵兽袋里钻出来，到了田里。');
  const s = went.state;
  assert.equal(look(s, START, c).bag.out, 'fuzhu');
  assert.deepEqual(look(s, START, c).bag.beasts.map(b => b.acts.includes('walk')), [false, true]);
  must(s, { action: 'walk', beast: 'fuzhu' }, START, c);
  assert.equal(refused(s, { action: 'walk', beast: 'zheng' }, START, c).refused, 'not-out');
  assert.ok(must(s, { action: 'pet' }, START, c).state.lingtian.pets.fuzhu.pet_n > 0, 'a verb with no beast named is the one in the field\'s');
  const back = must(s, { action: 'out', beast: 'zheng' }, START, c).state;
  assert.equal('out' in back.lingtian, false);
  // the field's record is only honoured while it is true: in the real world (no frames) 夫诸 is never the one out
  assert.equal(look(s).bag.out, 'zheng');
});

test('every beast the field names as painted has all its frames', () => {
  for (const id of T.field_beasts) {
    for (const f of ZHENG_FRAMES) assert.ok(fs.existsSync(path.join(ROOT, 'worlds', content.world.id, 'art/lingtian', id, `${f}.webp`)), `${id}/${f}`);
  }
  // and every beast that can be tamed has a card picture for the bag
  for (const c of content.creatures.creatures.filter(x => x.likes)) assert.ok(fs.existsSync(path.join(ROOT, 'worlds', content.world.id, c.art)), `${c.id}: ${c.art}`);
});

test('the night: 银月\'s facts name the bag\'s beasts, last (cut first under her cap); the 狰-only night has no such fact', () => {
  const s = must(at(), { action: 'pet', beast: 'fuzhu' }).state;
  const night = look(s, hours(24)).night;
  assert.ok(night);
  assert.equal(night.facts.at(-1), '灵兽袋里还有夫诸。');
  assert.equal(night.says.includes('灵兽袋里还有夫诸。'), false, 'a fact for her, not a line of the card');
  const alone = look(must(at(['zheng']), { action: 'pet' }).state, hours(24)).night;
  assert.equal(alone.facts.some(f => f.includes('灵兽袋')), false);
  const en = look({ ...s, lang: 'en' }, hours(24)).night;
  assert.equal(en.facts.at(-1), 'In the beast pouch: Fuzhu.');
});

test('the fight is the 狰\'s alone: a bag beast never changes its deal (its own card fights through `cast`, as always)', () => {
  const one = zhengDeal(content, at(['zheng']), START), two = zhengDeal(content, at(), START);
  assert.deepEqual(two, one);
  const fed = must(at(), { action: 'feed', beast: 'fuzhu', id: 'cheqiancao', n: 2 }).state;
  assert.deepEqual(zhengDeal(content, fed, START), one);
});

test('the lock: where a beast\'s record is kept is decided in one place (recIn · putRec) — no other line reads `.zheng` or `.pets` of a field', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/rules/lingtian.mjs'), 'utf8').split('\n');
  const hits = src.map((l, i) => [l, i + 1]).filter(([l]) => /\bfield\.(zheng|pets)\b|\.lingtian\.(zheng|pets)\b|zheng:\s*next/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l));
  assert.deepEqual(hits.map(([, n]) => n).length, 3, hits.map(([l, n]) => `${n}: ${l.trim()}`).join('\n'));
  for (const [l] of hits) assert.match(l, /recIn|field\.zheng = rec|field\.pets = /);
});

test('the bag\'s words: in both languages, one glanceable line each (≤ 20 words), said of a beast by name', () => {
  for (const lang of ['zh', 'en']) {
    for (const key of ['not_tamed', 'not_out', 'no_field_art', 'already_out', 'went_out', 'bag_open', 'night_bag']) {
      const text = T.words[lang][key];
      assert.ok(text, `${lang}.${key}`);
      const filled = text.replace('{beast}', '夫诸').replace('{Beast}', 'The fuzhu').replace('{names}', '夫诸');
      assert.ok((lang === 'en' ? filled.split(/\s+/).length : [...filled].length) <= 20, `${lang}.${key}: ${text}`);
    }
  }
  // the zh lines a beast's verbs say name it, never 狰 by hand
  for (const key of ['fed', 'fed_up', 'fed_cap', 'fed_gate', 'passed', 'no_line', 'fed_treat', 'cultivated']) assert.doesNotMatch(T.words.zh[key], /狰/, key);
});

test('the page: the bag\'s card and sheet from Look\'s `bag` only; a bag beast\'s sheet offers the rules\' verbs (no 散步) and its own card picture', () => {
  const ctx = lt => ({ look: { lingtian: lt, wealth: 0 }, lang: 'zh', artBase: '../worlds/jiuding/' });
  assert.doesNotMatch(fieldHtml(ctx(look(at(['zheng']))), {}), /data-lt-sheet="bag"/, 'no bag with the 狰 alone');
  const lt = look(at());
  const side = fieldHtml(ctx(lt), {});
  assert.match(side, /data-lt-sheet="bag"/);
  assert.ok(side.includes(T.words.zh.bag_open), 'its line, until a move stamps it');
  const sheet = fieldHtml(ctx(lt), { sheet: { kind: 'bag' } });
  assert.match(sheet, /data-lt-beast="fuzhu"/);
  assert.match(sheet, /art\/creatures\/fuzhu\.webp/);
  assert.doesNotMatch(sheet, /data-lt-out=/, 'nobody else walks the field today: no 放到田里');
  const pet = fieldHtml(ctx(lt), { sheet: { kind: 'zheng', id: 'fuzhu' } });
  assert.deepEqual([...pet.matchAll(/data-lt-zact="(\w+)"/g)].map(m => m[1]), ['feed', 'pet', 'cultivate', 'sleep']);
  assert.match(pet, /<h3>夫诸<\/h3>/);
  const feeds = fieldHtml(ctx(lt), { sheet: { kind: 'zheng', id: 'fuzhu', feed: true } });
  assert.deepEqual([...feeds.matchAll(/data-lt-feed="([^"]+)"/g)].map(m => m[1]), ['cheqiancao:0', 'lingzhi:0', 'aicao:0']);
  assert.match(feeds, /<h4>喂夫诸<\/h4>/, 'the list is named for its eater');
  // with a second painted beast, the bag offers the switch
  const c = structuredClone(content);
  c.lingtian.field_beasts = ['zheng', 'fuzhu'];
  assert.match(fieldHtml(ctx(look(at(), START, c)), { sheet: { kind: 'bag' } }), /data-lt-out="fuzhu"/);
});
