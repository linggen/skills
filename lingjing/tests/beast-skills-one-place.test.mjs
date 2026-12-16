// The 阵法 beasts' skills are decided in one place (the realm pass, step 8; Hanli 2026-12-10: 「妖的技能也设计一下, 卡牌和针法里都让妖出技能」 ·
// 「越往后, 花样越多, 难度越高」): scripts/games/beast-skills.js. A kit's beast row only NAMES its skills (`skills`); a skill's numbers and the realm it
// opens at are the table's. This holds it there:
//   · the table: its realm ladder is the book's, every realm of it opens at least one new skill kind, every skill is played by an engine it names;
//   · the kit rows of the four 阵法 games (守家 · 守墙关 · 撒豆布阵 · 撒豆): every key is a stat of that game or a key of an OLD skill the row names
//     (an old skill — built before the table — keeps its numbers on the row until its engine is next changed; design § 3.3) — so a new skill's
//     numbers on a row fail, and an old skill's key on a row that does not name it fails;
//   · no 阵法 engine names a new skill: what it does is the table's hooks, an engine only says what their events mean where it is;
//   · a skill never plays on a level below its realm — an engine that opens skills by the level's realm (realmGames) gets the realm written back
//     from the levels table and opens only those (beastsOf); an old skill (it acts from its row's keys, open or not) and every skill of the other
//     engines is held under every level that sends the beast.
// Each check is a function, and a seeded break of each proves it bites.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RUNG, SKILLS, realmGames, skillsAt } from '../scripts/games/beast-skills.js';
import { BEASTS as SHOULU, beastsOf as shouluKinds, openOn } from '../scripts/games/shoulu/core.js';
import { beastsOf } from '../scripts/games/shouqiang/core.js';
import { realmScale } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const src = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const kit = (g) => read(`worlds/jiuding/levels/${g}.json`);
const LEVELS = read('worlds/jiuding/levels.json').levels;
const RANK = new Map(RUNG.map((id, i) => [id, i]));
const NEW = Object.keys(SKILLS).filter((id) => SKILLS[id].on);

/* Each game's beast rows as its engine reads them, and the keys a row may carry besides an old skill's: its stats. */
const GAMES = {
  shoulu: { rows: () => SHOULU, core: 'scripts/games/shoulu/core.js', stats: ['hp', 'speed', 'reward', 'r', 'color', 'bite', 'boss', 'dmg', 'frames', 'twinArt', 'skills'],
    // its levels are games.json's `shoulu` row's; a level's open skills, core.js openOn (by the row's written-back realmPhase)
    levels: () => read('worlds/jiuding/games.json').games.find((g) => g.id === 'shoulu' && g.levels).levels,
    open: (lv) => Object.fromEntries(shouluKinds(lv).map((t) => [t, { open: openOn(lv, t) }])) },
  shouqiang: {
    rows: () => { const k = kit('shouqiang'); return Object.fromEntries(Object.entries(k.beasts).filter(([id]) => !id.startsWith('_')).map(([id, b]) => [id, { ...b, ...(k.laneBeasts?.[id] ?? {}) }])); },
    core: 'scripts/games/shouqiang/core.js',
    stats: ['name', 'hp', 'speed', 'bite', 'size', 'r', 'frames', 'twinArt', 'sprite', 'tint', 'burning', 'gold', 'armor', 'spellShare', 'boss', 'march', 'shoo', 'chew', 'root', '_about', 'skills'],
  },
  sadoushou: { rows: () => kit('sadoushou').beasts, core: 'scripts/games/sadoushou/core.js', sub: 'walker',
    stats: ['power', 'size', 'frames', 'hit', 'art', 'face', 'name', 'person', 'pose', 'fly', 'walker', 'hint', 'armor', 'twinArt', 'skills'] }, // twinArt: 双龙 stood, its second dragon's picture (as 守墙关's · 守家's)
  sadou: { rows: () => kit('sadou').beasts, core: 'scripts/games/sadou/core.js', stats: ['power', 'size', 'frames', 'hit', 'art', 'face', 'name', 'skills', 'tide', 'twin'] }, // tide: false — a ladder-only beast (sadou/tide.js beastsOf); twin: a boss of two bodies (冰夷双龙)
};

/** The table's own shape: [problem]. */
export function tableProblems(skills = SKILLS, rung = RUNG) {
  const out = [];
  for (const [id, s] of Object.entries(skills)) {
    if (!rung.includes(s.realm)) out.push(`${id}: realm ${s.realm} is not on the 阵法 rung`);
    if (!s.name?.zh || !s.name?.en) out.push(`${id}: no name in both languages`);
    if (!s.in?.length || s.in.some((g) => !GAMES[g])) out.push(`${id}: played by no 阵法 engine it names`);
    if (s.on && (s.keys || !s.params)) out.push(`${id}: a new skill has its params here and no row keys`);
    if (!s.on && (!s.keys || s.params)) out.push(`${id}: an old skill names its row keys and no params`);
  }
  for (const r of rung) if (!Object.values(skills).some((s) => s.realm === r)) out.push(`realm ${r} opens no new 阵法 skill`);
  return out;
}

/** A game's kit rows: [problem]. */
export function rowProblems(game, rows) {
  const G = GAMES[game], out = [];
  for (const [id, row] of Object.entries(rows)) {
    if (!row || typeof row !== 'object') continue;
    const named = row.skills ?? [];
    for (const s of named) {
      if (!SKILLS[s]) out.push(`${game}.${id}: names a skill the table has not (${s})`);
      else if (!SKILLS[s].in.includes(game)) out.push(`${game}.${id}: names ${s}, which ${game}'s engine does not play`);
    }
    const allowed = new Set([...G.stats, ...named.flatMap((s) => SKILLS[s]?.keys?.[game] ?? [])]);
    const keys = [...Object.keys(row), ...(G.sub && row[G.sub] ? Object.keys(row[G.sub]) : [])];
    for (const k of keys) if (!allowed.has(k)) out.push(`${game}.${id}: carries \`${k}\`, no stat of ${game} nor a key of a skill it names`);
  }
  return out;
}

/** An engine's source: [problem] — it names a new skill, or runs new skills without reading the table. */
export function coreProblems(file, text) {
  const out = NEW.filter((id) => new RegExp(`['"\`.]${id}\\b|\\b${id}\\s*:`).test(text)).map((id) => `${file}: names the skill ${id}`);
  const runs = realmGames().some((g) => GAMES[g].core === file);
  if (runs && !/from '\.\.\/beast-skills\.js'/.test(text)) out.push(`${file}: runs new skills without reading beast-skills.js`);
  return out;
}

/** Every 阵法 level of the levels table: a skill above its realm, where it would play: [problem]. */
export function realmProblems(levels = LEVELS) {
  const out = [], gated = new Set(realmGames());
  for (const r of levels) {
    if (!GAMES[r.game] || !RANK.has(r.realm)) continue;
    // a story slot that plays a ladder level (`lv`, tools/story-ladder.mjs) writes nothing into that level: its realm is its own
    // row's (levels-table kitWrites), and the level is judged there
    const plays = r.lv && r.lv !== r.level ? null : r.level;
    if (gated.has(r.game) && plays) {
      const lv = (GAMES[r.game].levels?.() ?? kit(r.game).levels).find((l) => l.id === plays);
      if (!lv) continue;
      if (lv.realmPhase !== r.realm) out.push(`${r.id}: its kit level's realmPhase ${lv.realmPhase} is not the table's ${r.realm} (node tools/levels-table.mjs --write)`);
      for (const [b, row] of Object.entries(GAMES[r.game].open?.({ ...lv, realmPhase: r.realm }) ?? beastsOf(kit(r.game), { ...lv, realmPhase: r.realm }))) {
        for (const s of row.open) if (RANK.get(SKILLS[s].realm) > RANK.get(r.realm)) out.push(`${r.id}: ${b} opens ${s} (${SKILLS[s].realm})`);
      }
    }
    // an old skill acts from its row's keys, open or not: held under every level that sends the beast
    const rows = GAMES[r.game].rows();
    for (const b of r.uses?.beasts ?? []) for (const s of rows[b]?.skills ?? []) {
      if ((!SKILLS[s].on || !gated.has(r.game)) && RANK.get(SKILLS[s].realm) > RANK.get(r.realm)) out.push(`${r.id} (${r.realm}): ${b} plays ${s}, a skill of ${SKILLS[s].realm}`);
    }
  }
  return out;
}

test('the rung is the book\'s own ladder, in its order', () => {
  const book = realmScale(read('worlds/jiuding/ladder.json')).filter((p) => !p.line).map((p) => p.id);
  const at = RUNG.map((id) => book.indexOf(id));
  assert.ok(at.every((i) => i >= 0), `every rung realm is the book's: ${RUNG}`);
  assert.deepEqual(at, [...at].sort((a, b) => a - b), 'low to high, as the book climbs');
});

test('the table: each realm opens a new 阵法 skill kind; each skill named, played by an engine it names; a new skill\'s numbers here', () => {
  assert.deepEqual(tableProblems(), []);
  const only = Object.fromEntries(Object.entries(SKILLS).filter(([, s]) => s.realm !== 'foundation-xiao'));
  assert.ok(tableProblems(only).some((p) => /foundation-xiao opens no new/.test(p)), 'a realm with no skill fails');
  assert.ok(tableProblems({ ...SKILLS, x: { realm: 'qi-zhong', name: { zh: 'x', en: 'x' }, in: ['shouqiang'], on: {}, keys: { shouqiang: ['x'] } } }).length, 'a new skill with row keys fails');
});

test('the kit rows only name their skills: no key but the game\'s stats and the keys of the old skills a row names', () => {
  for (const g of Object.keys(GAMES)) assert.deepEqual(rowProblems(g, GAMES[g].rows()), [], g);
  const rows = GAMES.shouqiang.rows();
  assert.ok(rowProblems('shouqiang', { ...rows, qiuyu: { ...rows.qiuyu, mian: { for: 2 } } }).some((p) => /carries `mian`/.test(p)), 'a new skill\'s numbers on a row fail');
  assert.ok(rowProblems('shouqiang', { ...rows, zheng: { ...rows.zheng, skills: [] } }).some((p) => /carries `leap`/.test(p)), 'an old skill\'s key on a row that does not name it fails');
  assert.ok(rowProblems('shoulu', { ...SHOULU, qique: { ...SHOULU.qique, skills: ['fei', 'tu'] } }).some((p) => /does not play/.test(p)), 'a skill its engine does not play fails');
});

test('no 阵法 engine names a new skill; the one that runs them reads the table', () => {
  for (const g of Object.values(GAMES)) assert.deepEqual(coreProblems(g.core, src(g.core)), [], g.core);
  assert.ok(coreProblems('scripts/games/shouqiang/core.js', `${src('scripts/games/shouqiang/core.js')}\nif (b.sk.mian) b.speed *= 2;`).length, 'a core that decides 眠 fails');
  assert.ok(coreProblems('scripts/games/shouqiang/core.js', 'const x = 1;').some((p) => /without reading/.test(p)), 'a core running skills without the table fails');
});

test('a skill never plays below its realm: 守墙关, 撒豆布阵, 守家 and 撒豆冲关 open by the level\'s realm (written back from the table); the others are held level by level', () => {
  assert.deepEqual(realmGames().sort(), ['sadou', 'sadoushou', 'shoulu', 'shouqiang']);
  assert.deepEqual(realmProblems(), []);
  const low = LEVELS.map((r) => (r.id === 'shouqiang.xunye' ? { ...r, realm: 'qi-zero' } : r));
  assert.ok(realmProblems(low).some((p) => /realmPhase qi-xiao is not the table's qi-zero/.test(p)), 'a stale written-back realm fails');
  const early = LEVELS.map((r) => (r.game === 'sadoushou' && r.uses?.beasts?.includes('qique') ? { ...r, realm: 'qi-xiao' } : r));
  assert.ok(realmProblems(early).some((p) => /qique plays fei/.test(p)), 'an old skill of 大 on a 小 level of an ungated game fails');
});

/** A beast's skill opens no earlier than the beast is met: its realm ≤ the beast's 图谱 realm — so a level the table cannot place (no realm:
    a 兽潮 night, a 游戏厅 旧版) still never shows a skill above the beasts the player has met. [problem] */
export function beastRealmProblems(rowsOf = (g) => GAMES[g].rows()) {
  const at = new Map();
  const C = read('worlds/jiuding/creatures.json'); // an entry names its kit beasts (`beasts`), else the kit beast is the entry's own id
  for (const e of [...C.creatures.flatMap((c) => [c.tupu ?? []].flat()), ...(C.tupu_only ?? [])]) for (const b of [e.id, ...(e.beasts ?? [])]) at.set(b, e.realm);
  const out = [];
  for (const g of Object.keys(GAMES)) for (const [id, row] of Object.entries(rowsOf(g))) for (const s of row?.skills ?? []) {
    if (!RANK.has(at.get(id))) out.push(`${g}.${id}: no 图谱 realm to hold ${s} under`);
    else if (RANK.get(SKILLS[s].realm) > RANK.get(at.get(id))) out.push(`${g}.${id} (${at.get(id)}): ${s} is a skill of ${SKILLS[s].realm}`);
  }
  return out;
}

test('a beast\'s skill is of the beast\'s realm or below: met, its skills are open', () => {
  assert.deepEqual(beastRealmProblems(), []);
  const rows = GAMES.shouqiang.rows();
  assert.ok(beastRealmProblems((g) => (g === 'shouqiang' ? { ...rows, zheng: { ...rows.zheng, skills: ['yue', 'shiren'] } } : GAMES[g].rows())).some((p) => /zheng .*shiren/.test(p)));
});

test('skillsAt: a skill opens at its realm and every realm after; no realm known gives the row\'s every skill', () => {
  const row = { skills: ['jia', 'mian', 'shiren'] };
  assert.deepEqual(skillsAt(row, 'qi-zero'), []);
  assert.deepEqual(skillsAt(row, 'qi-xiao'), ['jia', 'mian']);
  assert.deepEqual(skillsAt(row, 'qi-da'), ['jia', 'mian', 'shiren']);
  assert.deepEqual(skillsAt(row, null), ['jia', 'mian', 'shiren']);
  assert.deepEqual(skillsAt(row, 'xinsheng-xiao'), ['jia', 'mian', 'shiren'], '今\'s ladder is no realm here');
  const g = beastsOf(kit('shouqiang'), { ...kit('shouqiang').levels[0], realmPhase: 'qi-xiao' });
  assert.deepEqual(g.qique.open, [], 'a 大 beast met early has nothing of 大 open');
});
