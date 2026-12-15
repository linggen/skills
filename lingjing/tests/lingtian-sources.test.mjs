// 灵田's seeds from the story (build step 13a, task VRJZnDONvV; design.md § Seeds): the first seed of each kind comes from where the story
// first shows the herb — a scene, a person's gift, a beast's first win, a 秘境 重 cleared — one table (lingtian.json `story_seeds`), read in one
// place (rules/lingtian.mjs `fieldOf` → `withStorySeeds`), given once (the record's `sown` stamp). Each test fails if its rule is taken out.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { POOLS, MOMENTS, lingtianSeedWhat, momentFacts, poolOf } from '../scripts/hersay.js';
import { STORY_SOURCE_KINDS, fieldOf, firstField, storySources } from '../scripts/rules/lingtian.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian;
const START = new Date(2026, 9, 25, 9, 0);
const NOBUGS = { ...content, lingtian: { ...T, bugs: { ...T.bugs, chance: 0 } } };
const rows = storySources(content);
const herbs = content.items.items.filter(i => i.field);
const firstIds = T.first.seeds.map(s => s.id);
const itemName = id => content.items.items.find(i => i.id === id).name.zh;

process.env.LINGJING_STAMINA_LIMIT = '0';
const past = playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state; // past wm-yaoyuan: the field is open
delete process.env.LINGJING_STAMINA_LIMIT;
/* A save past wm-yaoyuan with nothing of the story's gifts met yet except what `past` already holds. */
const run = (s, args = { action: 'look' }, now = START) => VERBS.lingtian({ ...s, stamina: 80, stamina_at: START.toISOString() }, NOBUGS, { now, quests: [] }, args);
const look = (s, now = START) => run(s, { action: 'look' }, now).result.lingtian;
const seedsOf = (s, id) => look(s).seeds.filter(x => x.id === id).reduce((n, x) => n + x.n, 0);
const sceneText = id => {
  const f = fs.readdirSync(path.join(ROOT, 'worlds/jiuding/chapters')).map(c => path.join(ROOT, 'worlds/jiuding/chapters', c, 'scenes', `${id}.json`)).find(p => fs.existsSync(p));
  return f ? fs.readFileSync(f, 'utf8') : null;
};

test('the table: every field herb but the one he starts with has exactly one row, and its source is real', () => {
  const by = Object.groupBy(rows, r => r.herb);
  for (const h of herbs) {
    if (firstIds.includes(h.id)) { assert.equal(by[h.id], undefined, `${h.id} is his first seed: no source`); continue; }
    assert.equal(by[h.id]?.length, 1, `${h.id}: one source`);
  }
  assert.deepEqual(Object.keys(by).filter(id => !herbs.some(h => h.id === id)), [], 'a row names a herb that is not in the field');
  const tiers = content.mijing.tiers.map(t => t.n), people = content.people?.people ?? [];
  for (const r of rows) {
    assert.ok(STORY_SOURCE_KINDS.includes(r.kind), `${r.herb}: kind ${r.kind}`);
    assert.ok(r.at?.zh && r.at?.en, `${r.herb}: says where, in both languages`);
    assert.equal(r.number, undefined);
    if (r.kind === 'scene' || r.kind === 'gift') assert.ok(sceneText(r.ref), `${r.herb}: scene ${r.ref} exists`);
    if (r.kind === 'gift') {
      assert.ok(people.some(p => p.id === r.who), `${r.herb}: person ${r.who}`);
      assert.ok(sceneText(r.ref).includes(`"${r.who}"`), `${r.herb}: ${r.who} is in ${r.ref}`);
    } else assert.equal(r.who, undefined, `${r.herb}: only a gift names a person`);
    if (r.kind === 'beast') {
      const c = content.creatures.creatures.find(x => x.id === r.ref);
      assert.ok(c, `${r.herb}: creature ${r.ref}`);
      assert.ok((c.loot ?? []).some(l => l.item === r.herb), `${r.herb}: ${r.ref}'s loot table holds it`);
    }
    if (r.kind === 'mijing') assert.ok(tiers.includes(r.ref), `${r.herb}: 重 ${r.ref}`);
    // Not `fit`: the story itself names the herb there (the scene's text, or the beast's own loot above).
    if (!r.fit && (r.kind === 'scene' || r.kind === 'gift')) assert.ok(sceneText(r.ref).includes(itemName(r.herb)), `${r.herb}: ${r.ref} does not name it — mark the row \`fit\``);
    if (!r.fit && r.kind === 'mijing') assert.fail(`${r.herb}: a 秘境 room is never the book's own — mark the row \`fit\``);
  }
});

test('the table is read in one place, and the world file holds no number of it', () => {
  const readers = [];
  const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(mjs|js)$/.test(f.name) && fs.readFileSync(p, 'utf8').includes('story_seeds')) readers.push(path.relative(ROOT, p)); } };
  walk(path.join(ROOT, 'scripts'));
  assert.deepEqual(readers, ['scripts/rules/lingtian.mjs'], 'only rules/lingtian.mjs reads the table');
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'worlds/jiuding/lingtian.json'), 'utf8'));
  assert.ok(file.story_seeds.sources.every(r => !('n' in r) && !('count' in r)), 'always one seed');
});

const BY_KIND = {
  scene: { herb: 'huangqi-gen', met: s => ({ ...s, done_scenes: [...s.done_scenes, 'wm-diyilu'] }) },
  gift: { herb: 'bohe', met: s => ({ ...s, done_scenes: [...s.done_scenes, 'wm-qianye'] }) },
  beast: { herb: 'huangjing', met: s => ({ ...s, beasts: { xiong: { met: 1, won: 1, first: '2026-10-25' } } }) },
  mijing: { herb: 'juhua', met: s => ({ ...s, mijing: { cleared: [1, 2, 3] } }) },
};

test('each kind of source gives its seed when it is met, and not before; a lost fight is not a win', () => {
  assert.deepEqual(Object.keys(BY_KIND).sort(), [...STORY_SOURCE_KINDS].sort(), 'a test for every kind');
  for (const [kind, { herb, met }] of Object.entries(BY_KIND)) {
    const base = { ...past, done_scenes: past.done_scenes.filter(id => !rows.some(r => r.herb === herb && r.ref === id)) };
    assert.equal(rows.find(r => r.herb === herb).kind, kind);
    assert.equal(seedsOf(base, herb), 0, `${kind}: none before`);
    assert.equal(seedsOf(met(base), herb), 1, `${kind}: one when met`);
  }
  const base = { ...past, beasts: { xiong: { met: 2, won: 0, first: '2026-10-25' } } };
  assert.equal(seedsOf(base, 'huangjing'), 0, 'met and lost is no win');
});

test('given once: a seed planted (or sold) is not given again, and the stamp is written by the next move, never by a read', () => {
  const s = BY_KIND.scene.met(past); // 黄芪 is 层 6: raise him to it
  const at6 = { ...s, tier: 'qi', step: 6 };
  const l = look(at6);
  assert.ok(l.sown.some(x => x.id === 'huangqi-gen'), 'Look says what the story gave');
  assert.equal(at6.lingtian, undefined, 'a read writes nothing');
  assert.equal(seedsOf(at6, 'huangqi-gen'), 1);
  const planted = run(at6, { action: 'plant', patch: 0, id: 'huangqi-gen' });
  assert.equal(planted.result.ok, true, JSON.stringify(planted.result));
  assert.ok(planted.state.lingtian.sown.includes('huangqi-gen'), 'the move stamped it');
  assert.equal(seedsOf(planted.state, 'huangqi-gen'), 0, 'planted: the seed is spent and the story does not give it again');
  // Even a record that kept the stamp but holds no seed (sold, eaten) never gets it twice; and a stamped kind is the only one skipped.
  const stamped = { ...at6, lingtian: { ...firstField(T), sown: ['huangqi-gen'] } };
  assert.equal(seedsOf(stamped, 'huangqi-gen'), 0);
  assert.equal(seedsOf(stamped, 'songzhen'), 1, 'another kind still comes');
  // Two reads with no move between are the same field.
  assert.deepEqual(fieldOf(content, at6), fieldOf(content, at6));
});

test('a save already past the source gets its seeds on its first read, with no migration; before the field opens, nothing', () => {
  const early = playTo(content, newState(content, 'zh', START), 'wm-yaoyuan', { now: START }).state; // in the scene: not open yet
  assert.equal(fieldOf(content, early), null);
  assert.equal(run(early).result.ok, false);
  const late = { ...past, done_scenes: [...past.done_scenes, 'wm-qianye'] };
  assert.deepEqual(look(late).sown.map(x => x.id), ['shanyao', 'baimaogen', 'bohe', 'lugen', 'zisu', 'pugongying', 'songzhen']);
  assert.equal(late.lingtian, undefined);
  const english = look({ ...late, lang: 'en' }).sown.find(x => x.id === 'bohe');
  assert.equal(english.from, 'Master Chu taught the wood vine and gave a bundle');
  assert.equal(english.kind, 'gift');
});

test('the shelf still sells every kind his 层 reaches: the gift is the first of a kind, not the only way', () => {
  const s = { ...past, wealth: 500, tier: 'qi', step: 2, done_scenes: [...past.done_scenes, 'wm-qianye'] };
  const shelf = look(s).shelf.map(r => r.id);
  for (const h of herbs.filter(h => h.field.ceng <= 2)) assert.ok(shelf.includes(h.id), `${h.id} on the shelf`);
  assert.equal(shelf.includes('bohe'), true, 'a kind he was given is still sold');
  const bought = run(s, { action: 'buy', id: 'bohe' });
  assert.equal(bought.result.ok, true);
  assert.equal(bought.state.lingtian.seeds['bohe:0'], 2, 'the gift and the one bought');
});

test('银月: Look names the kinds that just came, and hersay words nothing but facts — once for them, in both languages and both her moods', () => {
  const was = { lingtian: { sown: [{ id: 'shanyao', name: '山药', from: '临行前' }] } };
  const gave = look({ ...past, done_scenes: [...past.done_scenes, 'wm-qianye'] });
  const now = { lingtian: gave };
  const said = lingtianSeedWhat(was, now, true);
  assert.ok(said.what.startsWith('头一粒种子到了手里：') && said.what.includes('白茅根') && said.what.includes('（'), said.what);
  assert.match(said.key, /^lingtian_seed\|baimaogen,.*songzhen$/);
  assert.equal(lingtianSeedWhat(undefined, now), null, 'a save opened already holding them says nothing');
  assert.equal(lingtianSeedWhat(now, now), null, 'nothing new since the last Look');
  assert.ok(lingtianSeedWhat({ lingtian: null }, now).what.includes('另有'), 'the field opening says what it gave at once, but shortly');
  assert.ok(lingtianSeedWhat(was, { lingtian: { sown: gave.sown } }, false).what.startsWith('A first seed each: '));
  assert.equal(MOMENTS.lingtian_seed.once, 'key');
  for (const mode of ['awake', 'asleep']) for (const zh of [true, false]) {
    const facts = momentFacts('lingtian_seed', lingtianSeedWhat(was, now, zh).what, zh ? 'zh' : 'en', { mode });
    assert.ok([...facts].length <= 260 && facts.length > 10, `${mode}/${zh}`);
  }
  for (const lang of ['zh', 'en']) {
    assert.ok(poolOf('lingtian_seed', { mode: 'awake', lang }).length >= 2, `awake/${lang}`);
    const asleep = poolOf('lingtian_seed', { mode: 'asleep', lang });
    assert.ok(asleep.length >= 2 && asleep.every(l => l.startsWith(lang === 'zh' ? '……' : '…')), `asleep/${lang}`);
    assert.ok(POOLS.awake[lang].lingtian_seed && POOLS.asleep[lang].lingtian_seed, 'her own pool, not the default');
  }
  assert.match(fs.readFileSync(path.join(ROOT, 'scripts/lingjing.js'), 'utf8'), /lingtianSeedWhat\(was, now/, 'the page asks her across two Looks');
});
