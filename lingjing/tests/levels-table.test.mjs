// The levels table (worlds/jiuding/levels.json, made by tools/levels-table.mjs): one row a level of every game the 图谱 lists, by a
// stable id `game.level` (tupu-catalog.js levelKey), each with its realm and where that realm came from. Hanli 2026-12-09:
// 「需求是每次调整时代价最小, 尽量动态」 · 「可以, 按分表来做」 · 「现阶段json就足够了」.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { huiTable, kitIdsOf } from '../scripts/arcade-catalog.js';
import { seriesLevels } from '../scripts/series-levels.mjs';
import { levelKey, readThings, realmFit, realmScale, sealRealms, tablesOf, tupu, tupuContext, usedRealms } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), table = huiTable(book, read(`${W}levels/rhythm.json`)), ladder = read(`${W}ladder.json`);
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const file = read(`${W}levels.json`), levels = file.levels, byId = new Map(levels.map((r) => [r.id, r]));
const fights = read(`${W}levels/kapai.json`).fights;
const ctx = tupuContext({ reg, table, book, kits, tide: read(`${W}levels/tide.json`), rhythm: read(`${W}levels/rhythm.json`), things: readThings(reg, (f) => read(`${W}${f}`)), ladder,
  tasks: tablesOf(reg).taskFiles.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []), levels: file, fights: { fights } });
const model = tupu(ctx, { table, kits });
const cards = [...model.games.prime.flatMap((s) => s.games), ...model.games.other].flatMap((g) => g.cards);
const rank = new Map(realmScale(ladder).map((p) => [p.id, p.rank]));

test('levels.json is what tools/levels-table.mjs makes of today\'s data (regenerate it, never edit it)', () => {
  execFileSync(process.execPath, [new URL('../tools/levels-table.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' });
});

test('a series level whose words live in its kit\'s bundle (`from`: 砸寨\'s rungs) is named by them in the table and on its card, in both languages — never by its id', () => {
  const lang = { zh: 'zh', en: 'en' };
  for (const game of Object.keys(reg.series).filter((g) => reg.series[g].from)) {
    const bundle = new Map(read(`../${reg.series[game].from}`).levels.filter((l) => l.key).map((l) => [l.key, l]));
    const card = new Map(cards.filter((c) => c.game === game).map((c) => [c.lv, c]));
    for (const { level } of seriesLevels({ games: reg }, game)) {
      const row = byId.get(`${game}.${level.id}`), words = bundle.get(level.id)?.words, own = level.name; // a level of yards names itself in games.json
      assert.ok(row, `${game}.${level.id}: a row`);
      for (const l of Object.keys(lang)) {
        const want = own?.[l] ?? words?.[l]?.name;
        assert.ok(want && want !== level.id, `${game}.${level.id}: a name in ${l}`);
        assert.equal(row.name[l], want, `${game}.${level.id}: its row's name in ${l}`);
      }
      assert.equal(card.get(level.id)?.name, row.name.zh, `${game}.${level.id}: its card reads the row`);
    }
  }
});

test('one row a level: ids unique, each `game.level`; every card of the 图谱\'s 游戏 view is one row, and every row a card', () => {
  assert.equal(byId.size, levels.length, 'ids unique');
  for (const r of levels) assert.equal(r.id, `${r.game}.${r.level}`, r.id);
  for (const c of cards) assert.ok(byId.has(c.id), `${c.game} ${c.k} ${c.name}: ${c.id}`);
  // (except the story pots of a game that is no small game — 开炉, Hanli 2026-12-12: story beats, no card of the 游戏 view)
  const unlisted = new Set(reg.games.filter((g) => g.not_small_game).map((g) => g.id));
  // (and a story slot that plays its ladder, tools/story-ladder.mjs: its ladder level's card shows it, tagged with its 回; a cut slot none)
  const slots = levels.filter((r) => r._ladder);
  for (const r of slots.filter((x) => !x.story.cut)) assert.ok(cards.some((c) => c.id === `${r.game}.${r.lv}` && c.tasks.includes(r.story.task)), `${r.id}: its ladder card ${r.lv}`);
  assert.deepEqual(levels.filter((r) => !unlisted.has(r.game) && !r._ladder && !r.story?.cut).map((r) => r.id).filter((id) => !cards.some((c) => c.id === id)), [], 'a row no card shows');
  // two registry rows that play one level are one row (结印's 讲堂: the kit's lesson and the story's board; 今线's chat 617 twice)
  assert.ok(cards.length > levels.filter((r) => !unlisted.has(r.game) && !r._ladder && !r.story?.cut).length);
});

test('levelKey: a level\'s own id in its game, else its task, else its chat, else the game', () => {
  assert.equal(levelKey('fighter', { lv: 'xinmo-3' }), 'fighter.xinmo-3');
  assert.equal(levelKey('sadoushou', { row: { task: 'masan-zaotai', data: { lv: 'zaotai' } } }), 'sadoushou.zaotai');
  assert.equal(levelKey('rain', { row: { task: 'rain-basins' } }), 'rain.rain-basins');
  assert.equal(levelKey('kapai', { foe: 'yezhu@mengshan' }), 'kapai.yezhu@mengshan');
  assert.equal(levelKey('drawguess', { row: {} }), 'drawguess.drawguess');
  for (const id of ['sadoushou.zaotai', 'fighter.xinmo-3', 'shoulu.zl-year-kanlu', 'kapai.yezhu@mengshan']) assert.ok(byId.has(id), id);
});

// 图谱 step 9: every level has a realm — none 待分级. One no story row, placed cell or series grades is graded by
// tools/levels-table.mjs openRealm (scene · hui · deal · tide · near · floor).
const OPEN = ['scene', 'hui', 'deal', 'tide', 'near', 'floor'];
test('every level has a realm, a phase of the ladder, and says where it came from (none 待分级)', () => {
  for (const r of levels) {
    assert.ok(r.realm && rank.has(r.realm), `${r.id}: ${r.realm} — grade it (tools/levels-table.mjs openRealm; a level no data places takes a hand-written \`near\` scene)`);
    assert.ok(['story', 'series', 'cap', 'road', 'beast', ...OPEN].includes(r.realm_by), `${r.id}: ${r.realm_by}`);
    if (r.near) assert.ok(OPEN.includes(r.realm_by), `${r.id}: \`near\` only where no story row, cell or series grades it`);
  }
  const n = (k) => levels.filter((r) => r.realm_by === k).length;
  assert.equal(n(null), 0);
  console.log(`levels ${levels.length}: realm ${levels.filter((r) => r.realm).length} (story ${n('story')} · series ${n('series')} · cap ${n('cap')} · road ${n('road')} · beast ${n('beast')}), none ${n(null)}`);
  assert.ok(n('story') >= 140 && n('series') >= 80, 'every story level and every graded series level');
});

test('a story level\'s realm is written in the table itself (realm_by story): every live cell has one; games.json\'s live rows write none', () => {
  // A level met in two places keeps it too: 讲堂's and 扣's 结印 are the tasks' camera `alt` (their cells on zhazhai.jiangtang and
  // taiko.kou-gu). (喂饼's other three levels were here until the beat became one round, 2026-12-15.)
  const celless = levels.filter((x) => x.realm_by === 'story' && !x.story).map((x) => x.id);
  assert.deepEqual(celless, ['jieyin.jiangtang', 'jieyin.koujue', 'jieyin.bohui']);
  for (const r of levels.filter((x) => x.story?.task && !x.story.cut)) {
    assert.equal(r.realm_by, 'story', `${r.id}: a story level writes its realm`);
    assert.equal(r.story.hui, table.byTask.get(r.story.task)?.id ?? r.story.hui, `${r.id}: its 回 is the one the 节奏 table plays it in`);
  }
  assert.deepEqual(reg.games.filter((g) => 'realm' in g).map((g) => g.id), [], 'the realm is the table\'s');
});

test('a series level takes its grade (tools/series-grade.mjs)', () => {
  for (const r of levels.filter((x) => x.realm_by === 'series')) {
    const lv = seriesLevels({ games: reg }, r.game).find((e) => e.level.id === r.level)?.level ?? kits[r.game]?.levels?.find((l) => l.id === r.level);
    assert.equal(r.realm, lv?.grade, r.id);
  }
});

test('斗法: a row a foe of its picker — the story\'s five fights at their scene\'s cap, every beast of the pools where the road first meets it', () => {
  const foes = levels.filter((r) => r.game === 'kapai');
  assert.deepEqual(foes.map((r) => r.level), fights.map((f) => f.key), 'levels/kapai.json\'s fights, in its order');
  assert.equal(foes.filter((r) => r.story).length, 5);
  for (const r of foes) {
    assert.ok(r.realm, `${r.id}: graded`);
    assert.deepEqual(r.uses.creatures, [fights.find((f) => f.key === r.level).id], r.id);
    if (r.story) assert.equal(r.realm_by, 'cap', r.id);
    else assert.ok(r.pool?.id && ['road', 'beast'].includes(r.realm_by), r.id);
  }
  // a pool's beast is never graded under its own clue (野猪 · 犰狳 · 合窳 …: its creature's `tupu`)
  for (const r of foes.filter((x) => x.pool)) {
    const clue = ctx.ix.clues.find((c) => (c.creatures ?? []).includes(r.uses.creatures[0]));
    if (clue) assert.ok(rank.get(r.realm) >= rank.get(clue.realm), `${r.id}: ${r.realm} under ${clue.id}'s ${clue.realm}`);
  }
});

test('the 图谱 reads a level\'s realm from the table, and 斗法 lists every foe', () => {
  const kapai = model.games.prime.find((s) => s.mechanic === '斗法').games[0];
  assert.equal(kapai.cards.length, fights.length);
  assert.ok(kapai.cards.every((c) => c.realm), '斗法: no 待分级');
  for (const c of cards) assert.equal(c.realm?.id ?? null, byId.get(c.id).realm, c.id);
  const src = fs.readFileSync(new URL('../scripts/tupu-catalog.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /games\[[^\]]*\]\??\.realm\b/, 'no card reads games.json\'s realm: the table is the one place');
});

test('a cell is the source: a board swapped onto a level no card lists keeps its row (and its cell) through --write, every time', async () => {
  // 上崖 (cliff-shangya), 夺路 since 10-28, swapped back onto the 撒豆布阵 level it was by the levels table alone (Hanli
  // 2026-12-09: 「你能只改动图谱表就能加进去」): the 游戏厅's cards do not list that level, so the cell must hold the row.
  const { table: make, writtenRows } = await import('../tools/levels-table.mjs');
  const w = writtenRows(), from = [...w.values()].find((r) => r.story?.task === 'cliff-shangya'), id = 'sadoushou.zl-cliff-shangya';
  assert.ok(!w.has(id), 'a level the table does not list');
  w.set(from.id, (({ story, ...r }) => r)(from));
  w.set(id, { id, game: 'sadoushou', level: 'zl-cliff-shangya', lv: 'zl-cliff-shangya', story: { task: 'cliff-shangya', scene: from.story.scene, ...(from.story.at != null ? { at: from.story.at } : {}) } });
  const once = make(w), again = make(new Map(once.levels.map((r) => [r.id, r])));
  for (const t of [once, again]) {
    const row = t.levels.find((r) => r.id === id);
    assert.equal(row?.story?.task, 'cliff-shangya');
    assert.equal(row.lv, 'zl-cliff-shangya');
    assert.equal(t.levels.filter((r) => r.story?.task === 'cliff-shangya').length, 1);
  }
  assert.deepEqual(again, once, 'a second write changes nothing');
});

test('a level placed in the story with no realm written takes its scene\'s cap (realm_by cap); one written by hand wins', async () => {
  // 图谱 step 5: adding a level is one row — its realm is where the story stands when he meets it (Claude 2026-12-09).
  const { table: make, writtenRows, capPhaseAt } = await import('../tools/levels-table.mjs');
  const w = writtenRows(), row = w.get('shoulu.zl-yaoyuan-kanlu');
  assert.ok(row && !row.story, 'a level not yet in the story');
  w.set(row.id, { ...row, realm: undefined, realm_by: undefined, story: { task: 'yishui-new', scene: '09-yishui' } });
  const placed = make(w).levels.find((r) => r.id === 'shoulu.zl-yaoyuan-kanlu');
  assert.equal(placed.realm, capPhaseAt('09-yishui'));
  assert.equal(placed.realm_by, 'cap');
  w.set(row.id, { ...w.get(row.id), realm: 'qi-zero', realm_by: 'story' });
  assert.equal(make(w).levels.find((r) => r.id === 'shoulu.zl-yaoyuan-kanlu').realm, 'qi-zero', 'a hand-written realm wins');
});

/* The realm lock (图谱 step 9; doc/design.md § maintenance mode — Hanli 2026-12-09: 「练气.中的游戏, 尽量使用练气中的妖, 物品, 手印. 前面的
   也可以用, 优先用同级别的, 不够用时找前面最接近的」): a level uses nothing of a later realm than its own — its beasts, items, skills
   and seals (tupu-catalog.js realmFit, the one place that weighs it). "Own phase first" is a hint on the builder's 图谱, never a failure. */
/* The realm pass's lock (step 3, 2026-12-10 — Hanli: 「可以, 尽量不要, 但允许例外」): what realmFit finds a row must answer by hand —
   each `ahead` thing named in its `ahead_ok` ({ id: why }), and an `ahead_ok` naming nothing ahead is stale; a `behind` level writes
   `realm_hold` (why). One function, so the bad rows below fail it the same way the table would. */
function lockFails(c, r) {
  const fit = realmFit(c, r), ok = r.ahead_ok ?? {}, out = [];
  for (const t of fit.ahead) if (!(t.id in ok)) out.push(`${r.id} [${r.realm}] uses ${t.id} (${t.realm ?? `first ${t.first}`}) — swap it, or write ahead_ok.${t.id}: why`);
  for (const id of Object.keys(ok)) if (!fit.ahead.some((t) => t.id === id) || !String(ok[id]).trim()) out.push(`${r.id}: ahead_ok.${id} is stale or says no why`);
  const held = String(r.realm_hold ?? '').trim();
  if (fit.behind?.under.length && !held) out.push(`${r.id} [${r.realm}]: sends ${fit.behind.under.join(', ')}, below its phase and the one before — re-pick, or write realm_hold: why`);
  if (fit.behind?.best && !held) out.push(`${r.id} [${r.realm}]: its ${fit.behind.lead} is behind ${fit.behind.best} — re-pick, or write realm_hold: why`);
  if (r.realm_hold != null && !fit.behind) out.push(`${r.id}: realm_hold is stale (nothing it sends is behind)`);
  return out;
}
test('the realm lock: every thing ahead of a level (a later realm, or not yet shown by its 回) is named in its ahead_ok; a level behind writes realm_hold', () => {
  assert.deepEqual(levels.flatMap((r) => lockFails(ctx, r)), []);
  const hard = levels.filter((r) => realmFit(ctx, r).hard.length), behind = levels.filter((r) => realmFit(ctx, r).behind);
  // every later-realm thing still standing is a seal step 6 (one cast a level, by its realm) takes away
  for (const r of hard) assert.ok(realmFit(ctx, r).hard.every((t) => (r.uses.seals ?? []).includes(t.id)), r.id);
  console.log(`realm lock: ${levels.length} levels — ahead_ok ${levels.filter((r) => r.ahead_ok).length} (${hard.length} for seals), behind ${behind.length} (all held), realm_hold ${levels.filter((r) => r.realm_hold).length}; low ${levels.filter((r) => realmFit(ctx, r).low).length} (a hint on the 图谱)`);
});

test('the realm lock bites: a held level stripped of its hold, a thing the story has not shown, a stale ahead_ok', () => {
  // a 古四 story level of 野猪 alone, where 古四's 气·小 beasts are met: behind its game's nearest, and a hold answers it
  const story = byId.get('shoulu.yaoyuan-xunye'), boar = { ...story, uses: { ...story.uses, clues: ['yezhu'] }, realm_hold: 'a test' };
  const fit = realmFit(ctx, boar).behind;
  assert.equal(fit.lead, 'yezhu');
  assert.equal(ctx.ix.byId.get(fit.best).realm, 'qi-xiao');
  assert.deepEqual(lockFails(ctx, boar), []);
  assert.match(lockFails(ctx, { ...boar, realm_hold: undefined }).join(), /yezhu is behind/);
  // the same level sending its game's nearest is not behind, and its hold is then stale
  const fair = { ...boar, uses: { ...boar.uses, clues: ['yezhu', fit.best] } };
  assert.equal(realmFit(ctx, fair).behind, null);
  assert.match(lockFails(ctx, fair).join(), /realm_hold is stale/);
  // a clue first met a 回 later (鬿雀, 古八) on that 古四 level, of its own realm or not: ahead
  const late = ctx.ix.clues.find((c) => c.kind === '兽' && c.first === '古8');
  const withLate = { ...boar, realm_hold: undefined, uses: { ...boar.uses, clues: [...boar.uses.clues, late.id] } };
  assert.ok(realmFit(ctx, withLate).ahead.some((t) => t.id === late.id));
  assert.match(lockFails(ctx, withLate).join(), new RegExp(`uses ${late.id}`));
  assert.deepEqual(lockFails(ctx, { ...withLate, ahead_ok: { [late.id]: 'a test' } }), []);
  // an ahead_ok that names nothing ahead is stale
  assert.match(lockFails(ctx, { ...boar, ahead_ok: { yezhu: 'a test' } }).join(), /ahead_ok\.yezhu is stale/);
  // a seal of a later realm on a ladder level (no 回: its realm is its clock) is ahead until its ahead_ok names it
  // (since the 手印阶梯 a level casts one spell of its own realm, so no ladder level holds one today: one is planted)
  const ladder = byId.get('shouqiang.yaoyuan-2');
  const sealRank = sealRealms(ctx), later = Object.keys(sealRank).find((id) => sealRank[id] && rank.get(sealRank[id]) > rank.get(ladder.realm));
  assert.ok(!ladder.story && later, 'a ladder level and a seal of a later realm');
  const planted = { ...ladder, uses: { ...ladder.uses, seals: [...(ladder.uses?.seals ?? []), later] } };
  assert.match(lockFails(ctx, planted).join(), new RegExp(`uses ${later}`));
  assert.deepEqual(lockFails(ctx, { ...planted, ahead_ok: { [later]: 'a test' } }), []);
});

/* Every beast a level sends counts (Hanli 2026-12-11: 「以守家为例, 所有关卡里都有野猪. 高阶的妖没出现过. 类似的你都查一遍.」): a beast plays only
   on a level of its own phase or the one after (realmFit `under`), so 野猪 and 蠪侄 (气·零) only on 零 and 小 levels; a 今 level borrowing
   古's beasts says so in its realm_hold. */
test('every beast counts: a beast below a level\'s phase and the one before is under, and only a written realm_hold lets it stay', () => {
  const zero = ctx.ix.clues.filter((c) => c.kind === '兽' && c.realm === 'qi-zero').map((c) => c.id);
  assert.ok(zero.includes('yezhu') && zero.includes('longzhi'));
  const sends = levels.filter((r) => (r.uses?.clues ?? []).some((id) => zero.includes(id)));
  for (const r of sends) assert.ok(['qi-zero', 'qi-xiao'].includes(r.realm) || r.realm_hold, `${r.id} [${r.realm}] sends a 气·零 beast with no realm_hold`);
  console.log(`气·零 beasts: ${sends.length} levels, ${sends.filter((r) => !['qi-zero', 'qi-xiao'].includes(r.realm)).map((r) => r.id).join(' ') || 'none'} held above 小`);
  // a seeded break: a 气·中 level sending a 野猪, a 今 level sending a 狰 — both under, both fail with no hold, both pass with one
  const mid = levels.find((r) => r.realm === 'qi-zhong' && r.story && !r.realm_hold && !r.ahead_ok && r.uses?.clues?.length); // a branch slot's row uses nothing of its own
  const jin = levels.find((r) => String(r.realm).startsWith('xinsheng') && r.uses?.clues?.length);
  for (const [row, id] of [[mid, 'yezhu'], [jin, 'zheng']]) {
    const bad = { ...row, realm_hold: undefined, uses: { ...row.uses, clues: [...new Set([...row.uses.clues, id])] } };
    assert.ok(realmFit(ctx, bad).behind.under.includes(id), `${row.id}: ${id} is under`);
    assert.match(lockFails(ctx, bad).join(), new RegExp(`sends .*${id}.*below its phase`));
    assert.deepEqual(lockFails(ctx, { ...bad, realm_hold: 'a test' }), []);
  }
  // one phase below is fine: a 气·小 beast on a 气·中 level is not under
  assert.deepEqual(realmFit(ctx, { ...mid, uses: { clues: ['zheng'] } }).behind?.under ?? [], []);
});

/* The 阵法 games' bestiary (Hanli 2026-12-11, the same words): every 卷一 beast of 气·小 or above the story has met plays in at least one
   阵法 level (the games that play beast-skills.js — realmGames) of its own realm; the ahead lock keeps it after its first 回. A beast
   with no creatures.json row (a 图谱-only one: 古七's 鯥, which 砸寨 plays) the rules never see, so no board can send it. */
const FOUGHT = new Set(read('../worlds/jiuding/creatures.json').creatures.flatMap((c) => [c.id, ...(c.tupu?.beasts ?? [])]));
export function bestiaryGaps(c, rows, games) {
  const from = c.realms.get('qi-xiao').rank;
  const want = c.ix.clues.filter((e) => e.kind === '兽' && FOUGHT.has(e.id) && c.order.includes(e.first) && c.realms.get(e.realm)?.line === null && c.realms.get(e.realm).rank >= from);
  return want.filter((e) => !rows.some((r) => games.includes(r.game) && r.realm === e.realm && (r.uses?.clues ?? []).includes(e.id))).map((e) => `${e.id} (${e.realm}, first ${e.first})`);
}
test('every 卷一 beast of 气·小 or above the story has met plays in a 阵法 level of its own realm', async () => {
  const { realmGames } = await import('../scripts/games/beast-skills.js');
  assert.deepEqual(bestiaryGaps(ctx, levels, realmGames()), []);
  // a seeded break: drop 犰狳 from every level of its realm, and it is missing
  const strip = levels.map((r) => (r.realm === 'qi-xiao' ? { ...r, uses: { ...r.uses, clues: (r.uses?.clues ?? []).filter((id) => id !== 'qiuyu') } } : r));
  assert.deepEqual(bestiaryGaps(ctx, strip, realmGames()).filter((x) => x.startsWith('qiuyu ')).length, 1);
});

test('the lock bites: a later beast or a gated seal on an early level fails it', () => {
  const zero = levels.find((r) => r.realm === 'qi-zero' && r.story);
  const gated = Object.entries(sealRealms(ctx)).find(([, realm]) => realm)?.[0];
  const lateClue = ctx.ix.clues.find((c) => c.kind === '兽' && rank.get(c.realm) > rank.get('qi-zero'))?.id;
  assert.ok(zero && gated && lateClue);
  assert.deepEqual(realmFit(ctx, { ...zero, uses: { seals: [gated] } }).hard.map((t) => t.id), [gated]);
  assert.deepEqual(realmFit(ctx, { ...zero, uses: { clues: [lateClue] } }).hard.map((t) => t.id), [lateClue]);
  // and LOW: a level two phases or more above everything it uses
  assert.equal(realmFit(ctx, { realm: 'qi-da', uses: { clues: [ctx.ix.clues.find((c) => c.kind === '兽' && c.realm === 'qi-zero').id] } }).low, true);
});

test('the one exception is the data\'s: a seal a move casts with no gate (`from: null`) comes from the start, and the clue a seal names takes its realm', () => {
  // Hanli 2026-10-21: 「古6是系统学习, 前面可以出现简单的, 比如剑诀 等. 不展开讲用户看游戏提示就会用.」 The kit data says which moves are
  // simple (`from: null`) and which wait on 古六's 掐诀 (`from.marks`); the gate's realm is the levels-table row whose task hands the marks.
  const seals = sealRealms(ctx), gate = levels.find((r) => Object.values(ctx.taskById.get(r.story?.task)?.marks ?? {}).some((m) => /^qiajue/.test(m)));
  assert.ok(gate, 'the level that hands out the 掐诀 marks');
  for (const [id, realm] of Object.entries(seals)) assert.ok(realm === null || realm === gate.realm, `${id}: ${realm}`);
  assert.ok(Object.values(seals).some((r) => r === null) && Object.values(seals).some((r) => r !== null), 'some seals open, the rest gated');
  // with every move gated, the levels before 古六 that offer the simple seals fail the lock: the exception is the moves' `from`, nowhere else
  const gatedAll = (rows) => rows.map((m) => ({ ...m, from: m.from ?? { marks: ['qiajue-tight'] } }));
  const kits2 = { ...kits, jieyin: { ...kits.jieyin, hosts: Object.fromEntries(Object.entries(kits.jieyin.hosts).map(([k, h]) => [k, { ...h, moves: gatedAll(h.moves ?? []) }])) },
    shouqiang: { ...kits.shouqiang, jieyin: { ...kits.shouqiang.jieyin, moves: gatedAll(kits.shouqiang.jieyin.moves) } },
    sadoushou: { ...kits.sadoushou, jieyinSets: Object.fromEntries(Object.entries(kits.sadoushou.jieyinSets).map(([k, v]) => [k, Array.isArray(v) ? gatedAll(v) : v])) } };
  const strict = tupuContext({ ...ctx, kits: kits2, jieyin: undefined, levels: file });
  const broken = levels.filter((r) => realmFit(strict, r).hard.length);
  console.log(`with every move gated: ${broken.length} levels fail — ${broken.map((r) => r.id).join(", ")}`);
  assert.ok(broken.length > 0 && broken.every((r) => rank.get(r.realm) < rank.get(gate.realm)), broken.map((r) => r.id).join(', '));
  // a clue a seal names (jieyin.json `seals.<id>.clue`) is weighed as that seal
  for (const [id, s] of Object.entries(kits.jieyin.seals).filter(([, s]) => s.clue)) assert.deepEqual(usedRealms(ctx, { clues: [s.clue] }), [{ id: s.clue, realm: seals[id] }]);
});
