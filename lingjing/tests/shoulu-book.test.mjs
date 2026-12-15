// 守家 follows the book (phase 4, 2026-12-14 — Hanli: 「一共58, 前面的对应剧情前面的章节, 比如古1对应1-2 关, 古2对应3-6, 然后里面的妖,
// 手印, 功法也要对应. 现在有点乱, 前面的关卡没用在剧情里. 后面关卡没有更难, 还一直在打野猪」). Phase 1–2's branch slots (a story cell
// dealt from a ladder by his realm, `deal: "series"`) are gone: every 守家 cell of the story names one fixed level (levels.json `lv`),
// the 游戏厅's own five-level ladder is merged into the book's boards, and games.json lists the kit's levels in the book's order.
// The realm lock (tests/levels-table.test.mjs) holds what each board sends against its 回; locked here:
//   - one dealer: no 守家 series, no cell dealt by one; every live level of the kit is the story's (a daily and the 秘境 rooms aside);
//   - the book's order: games.json lists them as the 节奏 table reads them, and the 游戏厅's ladder is that list;
//   - harder by chapter: on the 古 line each 回's mean load and its hardest board rise; the 今 line rises on its own;
//   - what he has by then: 小满's own night before 古四, no 木藤 · 土墙 before 古六 (褚先生), no 雷符 or 三重 ways before 古七, no
//     boar from 古五 on;
//   - each is won by the human hand (≥17/20), lost by idle play;
//   - a save from before (task ids kept): what he won stays won, each board ahead of him deals its level.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { dealerOf, seriesOf } from '../scripts/rules/series.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { dealtBySeries, storyCells } from '../scripts/story-cell.mjs';
import { huiTable, seatOfTask } from '../scripts/arcade-catalog.js';
import { levelsFrom, sim } from '../scripts/games/shoulu/core.js';
import { ladderOf } from '../scripts/games/shoulu.js';
import { loadOf } from '../tools/td-story.mjs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const content = loadContent(), NOW = new Date(2026, 11, 14, 10);
const table = huiTable(read('../story/jiuding-lu/book.json'), read('../worlds/jiuding/levels/rhythm.json'));
const row = content.games.games.find((g) => g.id === 'shoulu' && g.levels && !g.task), played = levelsFrom(row);
const rawOf = (id) => row.levels.find((l) => l.id === id), taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);
const huiIx = (c) => table.list.findIndex((h) => h.id === c.story.hui);
// the 守家 cells in the book's order: by 回 as the book reads them (古1 古2 … 古9, then 今), within one by the 节奏 table
const cells = storyCells(content).filter((c) => c.game === 'shoulu' && !c.story.cut)
  .sort((a, b) => huiIx(a) - huiIx(b) || seatOfTask(table, a.story.task) - seatOfTask(table, b.story.task));
const HUI = ['h01', 'h02', 'h04', 'h05', 'h07', 'h08', 'h11', 'h09', 'h10'], JIN = ['j01', 'j04', 'j07'];
const before = (c, hui) => HUI.includes(c.story.hui) && HUI.indexOf(c.story.hui) < HUI.indexOf(hui);
const sends = (id) => new Set(rawOf(id).waves.flat().map(([b]) => b));

test('one dealer: no 守家 series, every cell names its own level, every live level of the kit is the story\'s', () => {
  assert.equal(seriesOf(content, 'shoulu'), null, 'no series.shoulu');
  assert.ok(cells.length >= 29, `${cells.length} cells`); // 古一–古九 26, the 今 line 3
  for (const c of cells) {
    assert.ok(!dealtBySeries(c), `${c.id}: dealt by a series`);
    assert.ok(rawOf(c.level), `${c.id}: ${c.level} is a level of the kit`);
    assert.equal(taskOf(c.story.task)?.deal?.lv, c.level, `${c.story.task}: deals ${c.level}`);
    assert.equal(dealerOf(content, taskOf(c.story.task)), null, `${c.story.task}: no series deals it`);
  }
  assert.equal(new Set(cells.map((c) => c.level)).size, cells.length, 'no level twice');
  // every level a player can be dealt is placed: the 秘境 rooms (realm `mijing`), the daily (its own row) and the cut and replaced aside
  const placed = new Set(cells.map((c) => c.level)), daily = content.games.games.filter((g) => g.id === 'shoulu' && g.task).map((g) => g.data?.lv);
  const loose = row.levels.filter((l) => !l.replaced && l.realm !== 'mijing' && !daily.includes(l.id) && !placed.has(l.id)).map((l) => l.id);
  assert.deepEqual(loose, [], 'a level no story cell places');
});

test('the book\'s order: games.json lists the placed levels as the book reads them; the 游戏厅\'s ladder is that list', () => {
  const book = cells.map((c) => c.level), listed = row.levels.map((l) => l.id).filter((id) => book.includes(id));
  assert.deepEqual(listed, book);
  assert.deepEqual(ladderOf(row.levels).map((l) => l.id).filter((id) => book.includes(id)), book);
  // …and after them the daily (药园 · 再守一炉, its own row), nothing else
  const daily = content.games.games.filter((g) => g.id === 'shoulu' && g.task).map((g) => g.data?.lv);
  assert.deepEqual(ladderOf(row.levels).filter((l) => !book.includes(l.id)).map((l) => l.id), daily, 'the ladder holds the book\'s boards and the daily');
});

test('harder by chapter: each 古 回\'s mean load and hardest board above the last; the 今 line rises', () => {
  const by = (ids) => ids.map((h) => cells.filter((c) => c.story.hui === h).map((c) => loadOf('shoulu', row, rawOf(c.level))));
  const stats = (list) => list.map((l) => ({ mean: l.reduce((a, b) => a + b, 0) / l.length, max: Math.max(...l) }));
  const gu = stats(by(HUI)), jin = stats(by(JIN));
  for (let i = 1; i < gu.length; i += 1) {
    assert.ok(gu[i].mean > gu[i - 1].mean, `${HUI[i]} mean ${Math.round(gu[i].mean)} ≤ ${HUI[i - 1]}'s ${Math.round(gu[i - 1].mean)}`);
    assert.ok(gu[i].max > gu[i - 1].max, `${HUI[i]} max ${gu[i].max} ≤ ${HUI[i - 1]}'s ${gu[i - 1].max}`);
  }
  for (let i = 1; i < jin.length; i += 1) assert.ok(jin[i].mean > jin[i - 1].mean, `${JIN[i]} mean`);
  // a seeded break: 古九's boards eased to 古一's, and the lock bites
  const eased = stats(by(HUI).map((l, i) => (i === HUI.length - 1 ? l.map(() => 1) : l)));
  assert.ok(eased.at(-1).mean < eased.at(-2).mean);
});

test('what he has by then: 小满 alone before 古四, no 木藤 · 土墙 before 古六, no 雷符 or 三重 ways before 古七, no boar from 古五 on', () => {
  for (const c of cells) {
    const L = rawOf(c.level), towers = L.towers ?? [];
    if (before(c, 'h05')) assert.equal(L.hero?.who, 'xiaoman', `${c.level} (${c.story.hui}): 银月 or the 符 before 古四`);
    if (before(c, 'h08')) assert.ok(!towers.includes('mu') && !towers.includes('tu'), `${c.level} (${c.story.hui}): 木藤 or 土墙 before 古六`);
    if (before(c, 'h11')) assert.ok(!towers.includes('lei') && !L.forks, `${c.level} (${c.story.hui}): 雷 or 三重 before 古七`);
    if (HUI.includes(c.story.hui) && !before(c, 'h07')) assert.ok(!sends(c.level).has('yezhu'), `${c.level} (${c.story.hui}): a boar`);
  }
  // 古九 sends 基·小's own road (天马 · 领胡 · 人鱼; 冰夷双龙 is the book's card fight at 01-rise), not 古七's
  for (const c of cells.filter((x) => x.story.hui === 'h10')) assert.ok(['tianma', 'linghu', 'renyu', 'shuanglong'].some((b) => sends(c.level).has(b)), c.level);
});

test('each is won by the human hand (≥17 of 20) and lost by idle play', () => {
  for (const c of cells) {
    const l = played.find((x) => x.id === c.level);
    let won = 0;
    for (let i = 0; i < 20; i += 1) if (sim(l, 'human', { seed: `lock|${i}` }).result === 'win') won += 1;
    assert.ok(won >= 17, `${l.id}: the human hand ${won}/20`);
    for (let i = 0; i < 3; i += 1) assert.equal(sim(l, 'none', { seed: `lock|${i}` }).result, 'lose', `${l.id}: idle play loses`);
  }
});

test('a save from before phase 4 (as main played it to 09-dabi): what he won stays won, every board ahead deals its own level', () => {
  // main's save at 09-dabi (built with rules/progress.mjs playTo on main, 2026-12-14): its 守家 tasks and its series memo, by id
  const won = ['cave-fire', 'rent-scale', 'halfyear-chaiduo', 'notice-shuitong', 'jin-xiake', 'gate-sishui', 'shijie-menban', 'steps-tuifeng',
    'hall-hong', 'zhoutian-sanguan', 'dianmao-ahe', 'yaoyuan-xunye', 'chaifang-xiaozheng', 'yan-tieshua', 'jin-wangfan', 'shiting-fanban',
    'hetan-nidian', 'yaban-maxiaobao', 'yingjian-yipeiwu', 'jin-chenmai', 'year-kanlu', 'lingcao-shouye', 'suifeng-yading', 'nianyao-canju', 'nianyao-ahe'];
  const s = { ...newState(content, 'zh', NOW), tasks: Object.fromEntries([...won.map((id) => [id, { status: 'done' }]), ['danfang-kanlu', { status: 'offered' }]]),
    series: { shoulu: { seen: ['sj-qianshan-weilie', 'sj-houshan-fushe', 'sj-lingcao-qiuyu', 'sj-houshan-chai', 'sj-yabi-cangying', 'sj-yanwu-leifu'] } } };
  for (const id of won) assert.ok(taskOf(id), `${id}: the task is still there`);
  const mine = new Set(cells.map((c) => c.story.task));
  for (const id of won.filter((x) => taskOf(x).game === 'shoulu')) assert.ok(mine.has(id) || !storyCells(content).some((c) => c.story.task === id), `${id}: still a 守家 cell or none`);
  const ahead = cells.filter((c) => !won.includes(c.story.task));
  assert.ok(ahead.some((c) => c.story.task === 'danfang-kanlu'), 'the offered board is still the story\'s');
  for (const c of ahead) {
    // what look.mjs hands the board for this save: the level by id (the kit deals it, shoulu.js levelAsked), one the kit still plays
    const t = taskOf(c.story.task), deal = dealOf(content, t, s, NOW).deal ?? {};
    assert.equal(deal.lv, c.level, `${t.id}: deals ${deal.lv}`);
    assert.ok(played.some((l) => l.id === deal.lv), `${t.id}: ${deal.lv} is a level the kit plays`);
  }
});
