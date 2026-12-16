// The realm tags of the master table (Hanli 2026-12-09: 「升级成总表. 里面直接根据故事情节, 标注每个物品, 妖, 小游戏的境界. 按小中大分即可」 ·
// 「这个表其实和现在的图谱页面是对应的」). Every clue (its row: skills.json, or the `tupu` of an item, creature … — `realm`) and every story level (its row of the levels
// table, worlds/jiuding/levels.json, `realm_by: "story"`; a board the story replaced, its games.json `history` row) WRITES a phase of 境界 (ladder.json `phases`; ids as state.mjs phaseScale), set from the story, not
// computed at run time. This holds them to it: valid ids, never EARLIER than the cap where the story first plays them (a later one is
// Hanli's call to hold something back), the 今 line's clues on 今's own ladder, and the 图谱 showing exactly what is written.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { huiTable, kitIdsOf } from '../scripts/arcade-catalog.js';
import { loadContent } from '../scripts/content.mjs';
import { storyCells } from '../scripts/story-cell.mjs';
import { phaseScale } from '../scripts/state.mjs';
import { sideLine } from '../scripts/rules/hui.mjs';
import { capPhaseAt } from '../tools/levels-table.mjs';
import { clueRealm, entryClues, readThings, realmFit, realmScale, tablesOf, tupu, tupuContext } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), ladder = read(`${W}ladder.json`);
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const levels = read(`${W}levels.json`).levels;
const ctx = tupuContext({ reg, table: huiTable(book, read(`${W}levels/rhythm.json`)), book, kits, tide: read(`${W}levels/tide.json`), rhythm: read(`${W}levels/rhythm.json`), things: readThings(reg, (f) => read(`${W}${f}`)), ladder,
  tasks: tablesOf(reg).taskFiles.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []), levels: read(`${W}levels.json`), fights: read(`${W}levels/kapai.json`) });
// the book's things; a ladder's own entries (残局's patterns, tupu-catalog.js ladderEntries: no 回, graded by their ladder) apart
const clues = ctx.ix.clues.filter((c) => !c.ladder), ladderClues = ctx.ix.clues.filter((c) => c.ladder);
const scale = realmScale(ladder), byId = new Map(scale.map((p) => [p.id, p]));
// a story level's row, at the scene and 回 its cell in the levels table places it (scripts/story-cell.mjs); history keeps its own
const LEVELS = { levels: read(`${W}levels.json`) }, huiById = new Map(huiTable(book).list.map((h) => [h.id, h.label.zh]));
// the live story levels: the table's rows with a cell (storyCells), at their scene and 回; history keeps the scene it was played at
const storyRows = [...storyCells(LEVELS).map((r) => ({ id: r.id, task: r.story.task, scene: r.story.scene, hui: huiById.get(r.story.hui), realm: r.realm })),
  ...reg.history.filter((g) => g.task && g.scene)];
const page = (view, who = 'tester') => execFileSync(process.execPath, [new URL('../tools/arcade-page.mjs', import.meta.url).pathname, view, who], { encoding: 'utf8', maxBuffer: 1 << 26 });

/* The phase the story's own cap stands at where a scene is first played — the method that wrote the values; one function, the levels
   table's (tools/levels-table.mjs capPhaseAt), which sets a story fight's realm by it too. */
const content = loadContent(), main = phaseScale(content);
const rank = (id) => byId.get(id).rank;
/* A side line has its own ladder and no caps (rules/lines.mjs), so the story puts its things by 回: 今 one and two on its first phase, three and
   four on the next — the floor a 今 clue or level may not go under. The line of a scene is the book's (rules/hui.mjs sideLine); null = 古. */
const NUM = { 一: 1, 二: 2, 三: 3, 四: 4 }; // a row's `hui` reads 「今 · 二」
const JIN_FLOOR = { 1: 'xinsheng-xiao', 2: 'xinsheng-xiao', 3: 'xinsheng-zhong', 4: 'xinsheng-zhong' };
const scenes = Object.fromEntries(Object.values(content.chapters).flatMap((ch) => Object.values(ch.scenes)).map((sc) => [sc.id, sc]));
const lineOfScene = (scene) => sideLine(content, scenes[scene]);

test('realm ids are the phase ladder\'s: the book\'s own (qi-zero … tribulation-da), then 今\'s on its own tiers', () => {
  assert.deepEqual(scale.filter((p) => !p.line).map((p) => p.id), main.map((p) => p.id), 'the book\'s ladder is state.mjs phaseScale');
  assert.deepEqual(scale.filter((p) => p.line === 'jin').slice(0, 3).map((p) => p.id), ['xinsheng-xiao', 'xinsheng-zhong', 'xinsheng-da']);
  assert.equal(new Set(scale.map((p) => p.id)).size, scale.length);
  assert.deepEqual(scale.slice(0, 4).map((p) => p.short), ['气·零', '气·小', '气·中', '气·大']);
  assert.equal(byId.get('foundation-xiao').short, '基·小');
  assert.equal(byId.get('xinsheng-xiao').short, '今·生·小');
});

test('the 图谱 entries: every clue writes a realm; a 今-line clue on 今\'s ladder, the rest on the book\'s', () => {
  for (const c of clues) {
    const p = byId.get(c.realm);
    assert.ok(p, `${c.id}: realm ${c.realm}`);
    assert.equal(p.line, c.first.startsWith('今') ? 'jin' : null, `${c.id}: ${c.first} is on ${p.line ?? '古'}'s ladder`);
    if (p.line) assert.ok(p.rank >= rank(JIN_FLOOR[c.first.slice(1)]), `${c.id}: ${c.realm} is under 今${c.first.slice(1)}'s phase`);
  }
});

test('the 图谱 entries: a ladder\'s own (残局\'s patterns) writes the realm of the lowest level holding it — the one that teaches it', () => {
  assert.equal(ladderClues.length, reg.series.xiangqi.order.length);
  for (const c of ladderClues) {
    const first = reg.series.xiangqi.levels.find((l) => l.mates.includes(c.id.replace(/^xiangqi-/, '')));
    assert.equal(c.realm, first.grade, c.id);
    assert.ok(byId.get(c.realm), `${c.id}: realm ${c.realm}`);
    assert.equal(c.first, null, `${c.id}: no 回 — the story never meets it`);
  }
});

test('the 图谱 entries: a stand-in (a 今-line clue, one with no scene) carries a realm_note to check; no other does', () => {
  const standIn = (c) => c.first.startsWith('今') || !c.scene;
  for (const c of clues) assert.equal(Boolean(c.realm_note), standIn(c), `${c.id}: realm_note`);
  console.log('realm_note, to check:', clues.filter((c) => c.realm_note).map((c) => `${c.name.zh}(${c.realm})`).join('、'));
});

test('the 图谱 entries: no clue\'s realm is earlier than the cap where its first scene is played (later is allowed)', () => {
  const checked = clues.filter((c) => c.scene && !c.realm_note);
  assert.ok(checked.length >= 60);
  for (const c of checked) assert.ok(rank(c.realm) >= rank(capPhaseAt(c.scene)), `${c.id}: ${c.realm} is before ${capPhaseAt(c.scene)} at ${c.scene}`);
});

test('every beast a 斗法 foe or a 阵法 level sends has a 图谱 entry with a realm — none 没法评 (the realm pass, step 1)', () => {
  // Hanli 2026-12-10: 「过一下小游戏需要, 让妖和技能符合境界」. A beast with no entry has no realm, and the lock cannot weigh a level
  // that sends it. A pool's beast the book does not have carries an entry too: where the road first meets it (creatures.json `_tupu_only`).
  const fights = read(`${W}levels/kapai.json`).fights;
  const foes = [...new Set(fights.map((f) => f.id))].filter((id) => !ctx.ix.creatures.get(id)?.some((c) => ctx.ix.byId.get(c).realm));
  assert.deepEqual(foes, [], '斗法 foes with no entry');
  const tdGames = new Set(reg.games.filter((g) => g.mechanic === '塔防').map((g) => g.id));
  // a person a level sends (守灶台's 家丁 · 跟班: the kit's `beasts.<kind>.person`) is no beast
  const sent = levels.filter((r) => tdGames.has(r.game)).flatMap((r) => (r.uses?.beasts ?? []).filter((b) => !kits[r.game]?.beasts?.[b]?.person).map((b) => [r.id, b]));
  assert.ok(sent.length > 50, '阵法 levels send beasts');
  assert.deepEqual(sent.filter(([, b]) => !ctx.ix.beasts.get(b)?.some((c) => ctx.ix.byId.get(c).realm)).map(([id, b]) => `${id}: ${b}`), [], '阵法 beasts with no entry');
});

test('every story level (a cell of the levels table, a history row with a scene) writes a realm on the ladder of its own line, never earlier than its scene\'s cap (古) or 回 (今); a row without one writes none', () => {
  assert.ok(storyRows.length >= 240);
  let jin = 0;
  for (const g of storyRows) {
    const line = lineOfScene(g.scene), p = byId.get(g.realm);
    assert.ok(p, `${g.id} ${g.task}: realm ${g.realm}`);
    assert.equal(p.line, line, `${g.id} ${g.task}: ${g.realm} is on ${p.line ?? '古'}'s ladder, its scene ${g.scene} on ${line ?? '古'}'s`);
    if (line) { jin += 1; assert.ok(p.rank >= rank(JIN_FLOOR[NUM[g.hui.slice(-1)]]), `${g.id} ${g.task}: ${g.realm} is under ${g.hui}'s phase`); continue; }
    assert.ok(rank(g.realm) >= rank(capPhaseAt(g.scene)), `${g.id} ${g.task}: ${g.realm} is before ${capPhaseAt(g.scene)} at ${g.scene}`);
  }
  assert.equal(jin, 33, 'the 今 line\'s rows'); // six boards more on 2026-12-10 (the stretches over 2,200 字); two fewer 2026-12-15 (six 今 chats of jinchat and 药园's ting rain board left; two runs and three drums stand in: net -2)
  // the story on 2026-12-15 (tools/story-ladder.mjs: no new ladder level fits there)
  assert.deepEqual(reg.history.filter((g) => g.realm && !(g.task && g.scene)).map((g) => g.id), [], 'a realm only on a story level');
});

test('the 图谱 shows what is written: a level card\'s tag is its row of the levels table (levelKey), a clue\'s its own; none says 待分级', () => {
  const m = tupu(ctx, { table: ctx.table, kits });
  const cards = [...m.games.prime.flatMap((s) => s.games), ...m.games.other].flatMap((g) => g.cards);
  const byId = new Map(levels.map((r) => [r.id, r]));
  for (const c of cards) assert.equal(c.realm?.id ?? null, byId.get(c.id).realm, `${c.id}`);
  for (const c of m.story.flatMap((s) => s.cards).filter((x) => x.id)) assert.equal(c.realm?.id ?? null, byId.get(c.id).realm, `story ${c.id}`);
  assert.ok(cards.every((c) => c.realm), 'every level graded (图谱 step 9: none 待分级 — tests/levels-table.test.mjs)');
  for (const view of ['game', 'story', 'item', 'skill']) {
    const html = page(view);
    assert.match(html, /class="tp-realm/, view);
    assert.doesNotMatch(page(view, 'player'), /待分级|待核对|is-note|is-low/, `${view}: the player sees no builder's word`);
  }
  // the builder's hint (图谱 step 9): a level that uses only things two phases or more below it says so beside its realm (realmFit)
  const low = levels.filter((r) => realmFit(ctx, r).low).map((r) => r.id);
  assert.ok(low.length > 0);
  assert.equal(new Set(cards.filter((c) => low.includes(c.id)).map((c) => c.id)).size, low.length, 'every LOW level has a card');
  assert.equal([...page('game').matchAll(/tp-realm is-low/g)].length, cards.filter((c) => low.includes(c.id)).length, 'one hint a LOW level\'s card');
  assert.equal([...page('item').matchAll(/<button type="button" class="tp-entry[^>]*>.*?<span class="tp-realm(?! is-none)/g)].length, 54, 'every 物品 card is tagged (18 of them the pools\' beasts, the realm pass step 1; 火蛇, 12-11)');
  assert.equal([...page('skill').matchAll(/<button type="button" class="tp-entry[^>]*>.*?<span class="tp-realm(?! is-none)/g)].length, 75, 'every 法术技能 card is tagged (残局\'s 15 patterns among them)');
  assert.match(page('item'), /title="境界 · 练气零层"/);
  assert.match(page('skill'), /title="境界 · 新生小成 · 今线, 待核对"/, 'the note rides on the hover');
});

test('a section lists its clues by realm, then 回: the catalog sorts, the page only draws', () => {
  for (const [, kinds] of [...tablesOf(reg).items, ...tablesOf(reg).skills]) {
    const list = entryClues(ctx, kinds);
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [list[i - 1], list[i]], ra = clueRealm(ctx, a).rank, rb = clueRealm(ctx, b).rank;
      assert.ok(ra < rb || (ra === rb && ctx.order.indexOf(a.first) <= ctx.order.indexOf(b.first)), `${a.id} before ${b.id}`);
    }
  }
  const src = (f) => fs.readFileSync(new URL(`../scripts/${f}`, import.meta.url), 'utf8');
  for (const f of ['tupu.js', 'tupu-page.js']) assert.doesNotMatch(src(f), /realm_note|games\[[^\]]*\]\??\.realm|\bclues?\.realm\b/, `${f} reads no written realm: the catalog's realmOf is the one place`);
});
