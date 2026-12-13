// arcade.js — 游戏厅: every small game in the registry (worlds/jiuding/games.json), tap to play.
// Hanli's test page, and a player's once he clears 卷一 (`player=1`, dev-arcade.js): the page draws nothing without ?dev=1, and only
// dev-arcade.js links to it. Each game plays alone through its mount() contract (games/mount.js) — no save,
// no seeding, no pay; the result is shown, and 再来 deals a fresh one. A game the model plays (画猜,
// `meta.ai`) is tried on the REAL game page instead (arcade-board.js, Hanli 10-19): its own test save,
// its board on the stage, the real chat beside it — the same UI and logic as in the story. So is a game the
// rules stand on the stage themselves (a row's `stage`: 讨价还价, 对对子 —
// Hanli 10-21: the 游戏厅 holds every playable thing), on a save seeded where its card stands (tools/arcade-saves.mjs).
// A board the story cut (`replaced: 'cut'`) is listed under 旧版 with why, and opens nothing.
// The 图谱 (Hanli 2026-12-09: 「可以, 叫图谱, 原型改成4个视图」): four views — 游戏 (a section a 精品 type, a game its level
// cards), 剧情 (a section a 回), 物品 and 法术技能 (a card a clue). What is listed, what a card carries and in what order is
// arcade-catalog.js's and tupu-catalog.js's; tupu.js draws the views; this file fetches, links and plays.
import { esc } from './esc.js';
import { forInput } from './games/kit/device.js';
import { mountPure } from './games/mount.js';
import { askOf, playAlone, restartOf, timedOf, tallOf } from './games/shell.js';
import { arcadeDeal, arcadeLevelDeal, arcadePlayUrl, arcadeStageUrl, keptAdd, keptRead, visitDays } from './arcade-board.js';
import { devPrefetch } from './games/prefetch-ling.js';
import { gameTiles, huiOfRow, huiTable, huiTag, kitIdsOf, playableRow } from './arcade-catalog.js';
import { entryFiles, ladderEntryId, tablesOf, tupu, tupuContext } from './tupu-catalog.js';
import { verb } from './rules.js';
import { addressOf, oldAddressOf, oldRow, playAddress } from './play-address.js';
import { historyRows } from './story-cell.mjs';
import { tabsHtml, tupuHtml } from './tupu.js';

const q = new URLSearchParams(location.search);
export const devOnly = (params) => params.get('dev') === '1';
/* Opened by a player who cleared 卷一 (dev-arcade.js, `player=1`; Hanli 2026-12-08: 「或者把游戏厅直接给玩家?」): the same
   two views of the same games, none of the builder's extras — no 数值, 游戏记录, 旧版 or 测试 — and no row that plays on a seeded
   test save of the real game page (a stage row, a game the model plays): every tile plays alone, nothing saved, nothing paid. */
export const playerOnly = (params) => params.get('player') === '1';
const PLAYER = playerOnly(q);
const lang = () => (q.get('lang') === 'en' ? 'en' : 'zh');
const root = document.getElementById('arcade');
const W = {
  zh: { title: '图谱', note: '测试用 · 不存档、不结算', playerNote: '卷一通关 · 随便玩，不存档、不结算', all: '全部', back: '← 游戏厅', again: '再来', won: '成', grade: '评', left: '离开', lang: 'En', loading: '……', missing: '这个游戏没找到', home: '返回游戏', old: '旧版 · 已删或已被新游戏替换', test: '测试', levels: '关卡', cut: '已删', stage: '在游戏页试玩', pick: '换一个', pickNote: '挑一个对手 · 手牌与同行照剧情此时', stats: '游戏记录', numbers: '数值', kept: '收着的棋局' },
  en: { title: 'Atlas', note: 'Testing only · nothing saved, nothing paid', playerNote: 'Volume One cleared · play freely; nothing saved, nothing paid', all: 'All', back: '← Arcade', again: 'Again', won: 'Won', grade: 'grade', left: 'Left', lang: '中', loading: '…', missing: 'No such game', home: 'Back to game', old: 'Old versions · cut or replaced', test: 'Tests', levels: 'Levels', cut: 'Cut', stage: 'Tried on the game page', pick: 'Pick another', pickNote: 'Pick a foe · your hand and party as the story has them there', stats: 'Play log', numbers: 'Numbers', kept: 'Kept for later' },
};
const w = () => W[lang()];
// A row's `mechanic` (games.json) is its type, in Chinese — what kind of game a tile is before it opens
// (Hanli, 10-19: 「能在游戏大厅标一下游戏类型吗, 是割绳子还是投掷等」). The English words live here.
const KIND_EN = {
  割绳子: 'Cut the rope', 投掷: 'Throw', 狩猎瞄准: 'Hunt & aim', 打地鼠: 'Whack-a-mole', 节奏: 'Rhythm',
  解谜: 'Puzzle', 棋牌: 'Board & table', 判断: 'Read & pick', 剧情: 'Story', 你画我猜: 'Draw & guess',
  结印: 'Hand seals', 配对: 'Match pairs', 对话: 'Talk', 记忆: 'Simon says', 探索: 'Explore',
};
// A 精品 type's word is its own name in games.json `tupu.prime` (the legend reads the same row; Hanli 2026-12-10: 塔防 is shown 阵法),
// set when the registry loads; every other type is its `mechanic`, in English KIND_EN's.
let primeNames = new Map();
const kindOf = (g) => {
  const n = primeNames.get(g.mechanic);
  if (n) return n[lang()] ?? n.zh;
  return (lang() === 'en' ? KIND_EN[g.mechanic] ?? g.mechanic : g.mechanic) ?? '';
};

const mods = new Map();
async function modOf(id) {
  if (!/^[a-z]+$/.test(id)) return null;
  if (!mods.has(id)) mods.set(id, import(`./games/${id}.js`).catch(() => null));
  return mods.get(id);
}
const mountOf = (mod) => mod?.mount ?? (mod?.html ? mountPure(mod) : null);
const nameOf = (mod, id) => mod?.meta?.name?.[lang()] ?? mod?.meta?.name?.zh ?? id;
// A kit's rows (气走经脉, one level a row) carry their own `name`; else the module's.
const titleOf = (g, mod) => g?.name?.[lang()] ?? g?.name?.zh ?? nameOf(mod, g?.id);
// a kit level's own how-to first (one that plays its kit another way: 撒豆布阵's 火把围柴垛 has no 大妖 and the mirror's light),
// then a row's (a story level that plays its kit another way: 雪夜柴垛 has no talismans and no 银月), else the module's
const howOf = (mod, row, level = null) => forInput(level?.how?.[lang()] ?? level?.how?.zh ?? row?.how?.[lang()] ?? row?.how?.zh ?? mod?.meta?.how?.[lang()] ?? mod?.meta?.how?.zh ?? '');
// Opened from the game (dev-arcade.js, the builder's chip): every page keeps `from=game` and shows the way back.
// A scratch save (`save=`) rides along so the way back lands on that save, not the player's own.
const fromGame = q.get('from') === 'game';
const save = /^[\w-]+$/.test(q.get('save') ?? '') ? q.get('save') : null;
/* Four views, a tab each in the header (the 图谱, Hanli 2026-12-09): 游戏 (`game`), 剧情 (`story`), 物品 (`item`), 法术技能
   (`skill`). The tab last opened is this viewer's (localStorage, a convenience: a blocked store opens 游戏); the view rides the
   language switch. The old names (`kind` 按类型, the story's 按故事) open their heirs. */
const VIEW_KEY = 'lingjing.arcade.view';
const VIEWS = { game: 'game', story: 'story', item: 'item', skill: 'skill', kind: 'game' };
const storeGet = () => { try { return localStorage.getItem(VIEW_KEY); } catch { return null; } };
const storeSet = (v) => { try { localStorage.setItem(VIEW_KEY, v); } catch { /* a blocked store: nothing kept */ } };
const view = VIEWS[q.get('view')] ?? VIEWS[storeGet()] ?? 'game';
const kept = (en = lang() === 'en') => ({ dev: '1', ...(PLAYER ? { player: '1' } : {}), ...(en ? { lang: 'en' } : {}), ...(fromGame ? { from: 'game' } : {}), ...(save ? { save } : {}) });
const langHref = () => `?${new URLSearchParams({ ...kept(lang() !== 'en'), view })}`;
const href = (extra = {}) => `?${new URLSearchParams({ ...kept(), ...extra })}`;
const home = () => (fromGame ? `<a class="arcade-home" href="index.html${save ? `?save=${save}` : ''}">${esc(w().home)}</a>` : '');

// The registry, the book (the 回's titles) and the kits' level files (worlds/jiuding/levels/<id>.json), each fetched once.
const fetched = new Map();
const getJson = (url, empty) => {
  if (!fetched.has(url)) fetched.set(url, fetch(url).then((r) => (r.ok ? r.json() : empty)).catch(() => empty));
  return fetched.get(url);
};
const registry = () => getJson('../worlds/jiuding/games.json', { groups: [], games: [] }).then((reg) => {
  primeNames = new Map((reg.tupu?.prime ?? []).map((x) => [x.mechanic, x.name ?? { zh: x.mechanic }]));
  return reg;
});
// The 回 a story board is played in is the 节奏 table's (levels/rhythm.json, arcade-catalog.js huiTable).
const bookTable = async () => huiTable(await getJson('../story/jiuding-lu/book.json', {}), await getJson('../worlds/jiuding/levels/rhythm.json', {}));
async function kitFiles(reg) {
  const ids = kitIdsOf(reg);
  return Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await getJson(`../worlds/jiuding/levels/${id}.json`, null)])));
}

/* A stage row's address: its save, and — a game a visiting shop holds — the clock moved on to the shop's day. */
async function stageUrl(stage) {
  const [prov, id] = String(stage.visitor ?? '').split('/');
  if (!id || !/^[a-z]+$/.test(prov)) return arcadeStageUrl(stage);
  const r = await fetch(`../worlds/jiuding/places/${prov}.json`).catch(() => null);
  const place = (r?.ok ? (await r.json()).places ?? [] : []).find((p) => p.id === id);
  return arcadeStageUrl(stage, visitDays(place?.has?.visitor?.visits));
}

/* A board the story cut: its name and why, nothing to open (its module is gone). */
function cutTile(g) {
  const why = g.why?.[lang()] ?? g.why?.zh ?? '';
  return `<div class="arcade-tile is-cut"><span class="arcade-tile-top"><b>${esc(titleOf(g, null))}</b><em class="arcade-kind">${esc(w().cut)}</em></span>`
    + `<small>${esc([g.cut, why].filter(Boolean).join(' · '))}</small></div>`;
}

/* The player's 游戏厅 (a player who cleared a 卷, ?player=1) lists the rows `playableRow` lets through (arcade-catalog.js: the one
   place that decides, the phone's build asks it too), given what is known of the row's module. Both views list only those. */
const playable = async (g) => {
  const mod = await modOf(g.id);
  return playableRow(g, { exists: Boolean(mod), ai: Boolean(mod?.meta?.ai) });
};
async function listOptions(reg) {
  const [table, kits, levels] = await Promise.all([bookTable(), kitFiles(reg), getJson('../worlds/jiuding/levels.json', { levels: [] })]);
  const open = PLAYER ? new Set((await Promise.all(reg.games.map(async (g, n) => ((await playable(g)) ? n : -1)))).filter((n) => n >= 0)) : null;
  return { table, kits, levels, lang: lang(), ...(open ? { keep: (_, n) => open.has(n) } : {}) }; // levels: the story's cells place its boards (gameTiles)
}

/* A game's name: its module's, else its row's own (a stage row has no module) — the words before the 「 · 」 a name keeps for the
   board it opens on (「接雨 · 十七个盆」 is 接雨's first board), unless another game on the page would then be named alike
   (撒豆冲关 and 撒豆布阵): those keep the whole. One map for the page, both views. */
async function gameNames(tiles) {
  const full = new Map(await Promise.all(tiles.map(async (t) => {
    const mod = t.row.stage ? null : await modOf(t.id);
    return [t.id, String(mod?.meta?.name?.[lang()] ?? mod?.meta?.name?.zh ?? t.row.name?.[lang()] ?? t.row.name?.zh ?? t.id)];
  })));
  const short = (id) => full.get(id).split(' · ')[0];
  const taken = new Map();
  for (const id of full.keys()) taken.set(short(id), (taken.get(short(id)) ?? 0) + 1);
  return new Map([...full].map(([id, name]) => [id, taken.get(short(id)) > 1 ? name : short(id)]));
}
/* Where a tap on registry row `n` plays, at level `lv`: the real game page for a stage row or a game the model plays, else alone
   — by the level's address (play-address.js), never the row's place in the registry. */
async function playHref(reg, mod, n, lv = null, { id = null, task = reg.games[n].task } = {}) {
  const row = reg.games[n];
  if (row.stage) return stageUrl(row.stage);
  if (mod?.meta?.ai) return arcadePlayUrl(row.id, mod.meta.rows ? task ?? null : null);
  return href({ level: id ?? addressOf(reg, row.id, { n, lv }) });
}
const tagsHtml = (tags, cls = '') => (tags.length ? `<small class="arcade-lvtag${cls}">${esc(tags.join(' '))}</small>` : '');

/* A game's tile: its name, then its levels as numbered chips, each with the 回 tag where the story plays it. A game of one
   fixed board is the name alone, one tap. Nothing else — no id, scene or task (Hanli 2026-12-09: 类型和关卡就够了). */
async function tileHtml(reg, t, names) {
  const mod = t.row.stage ? null : await modOf(t.id);
  const missing = mod || t.row.stage ? '' : ' is-missing';
  const to = await playHref(reg, mod, t.n);
  if (!t.levels.length) return `<a class="arcade-tile${missing}" href="${esc(to)}"><b>${esc(names.get(t.id))}</b>${tagsHtml(t.tags, ' is-solo')}</a>`;
  const chips = await Promise.all(t.levels.map(async (l, k) => `<span class="arcade-lvbox"><a class="arcade-lv" href="${esc(await playHref(reg, mod, l.n, l.lv))}" title="${esc(l.name === l.lv ? '' : l.name)}">${k + 1}</a>${tagsHtml(l.tags)}</span>`));
  return `<div class="arcade-tile has-lv${missing}"><a class="arcade-tile-main" href="${esc(to)}"><b>${esc(names.get(t.id))}</b></a>`
    + `<nav class="arcade-lvs" aria-label="${esc(w().levels)}">${chips.join('')}</nav></div>`;
}

/* Boards a newer game replaced in the story (a row's `replaced`: the new game's id, 'cut', or 'setpiece' — a 大场面 plays it now): kept for
   comparison, folded at the end, never mixed in with what plays now (Hanli 10-19 opened the old 拽 by mistake). */
function oldTile(reg, g, table) {
  if (g.replaced === 'cut') return cutTile(g);
  const at = huiOfRow(table, g);
  return `<a class="arcade-tile" href="${esc(href({ old: oldAddressOf(g) }))}"><span class="arcade-tile-top"><b>${esc(titleOf(g, null))}</b><em class="arcade-kind">${esc(kindOf(g))}</em></span>${tagsHtml(at ? [huiTag(at)] : [])}</a>`;
}
const quiet = (title, count, tiles) => (count ? `<details class="arcade-old"><summary>${esc(title)} <span class="dim small">${count}</span></summary><div class="arcade-grid">${tiles.join('')}</div></details>` : '');
/* The builder's quiet foot of 按类型: his experiments (`test`), then what the story replaced or cut. Never the player's. */
async function quietHtml(reg, opts) {
  const tests = gameTiles(reg, { ...opts, test: true }), names = await gameNames(tests);
  const olds = historyRows(reg).filter((g) => g.replaced);
  return quiet(w().test, tests.length, await Promise.all(tests.map((t) => tileHtml(reg, t, names))))
    + quiet(w().old, olds.length, olds.map((g) => oldTile(reg, g, opts.table)));
}

/* The header every view shares: the four tabs, then the 数值 and 游戏记录 pages, the language. */
function headHtml() {
  const tabs = tabsHtml(view, lang(), (v) => href({ view: v }));
  if (PLAYER) return `<header class="arcade-head"><h1>${esc(w().title)}</h1><span class="dim small">${esc(w().playerNote)}</span>${tabs}`
    + `<a class="arcade-lang" href="${langHref()}">${esc(w().lang)}</a>${home()}</header>`;
  return `<header class="arcade-head"><h1>${esc(w().title)}</h1><span class="dim small">${esc(w().note)}</span>${tabs}`
    // 数值 (tools/numbers.mjs's report, Hanli 10-27: 「全局校验游戏数值」): its own page, the 游戏厅's dev gate kept.
    + `<a class="arcade-view" href="arcade-numbers.html${href()}">${esc(w().numbers)}</a>`
    // 游戏记录 (stats.html): the play log read back — the save's own when the arcade came from a test save.
    + `<a class="arcade-view" href="stats.html?dev=1${save ? `&save=${encodeURIComponent(save)}` : ''}">${esc(w().stats)}</a>`
    + `<a class="arcade-lang" href="${langHref()}">${esc(w().lang)}</a>${home()}</header>`;
}
const keptHtml = () => {
  const list = keptRead();
  return list.length ? `<section class="arcade-kept"><h2>${esc(w().kept)} <span class="dim small">${list.length}</span></h2><div class="arcade-kept-row">`
    + list.map((e) => `<a class="arcade-kindchip" href="${href({ level: e.level ?? e.id })}">${esc(e.title ?? e.id)}</a>`).join('') + '</div></section>' : '';
};
/* The 图谱's data, fetched once: the registry, the book, the kits, the story's beats (rhythm.json), the tables its entries live in
   (tupu-catalog.js entryFiles), the realm ladder, the tasks (what each gives or needs), the 兽潮 ladders, the 斗法 cards (their names)
   and foes (levels/kapai.json), and the levels table (a level's realm). */
async function tupuData(reg, opts) {
  const lv = (f, empty = null) => getJson(`../worlds/jiuding/levels/${f}.json`, empty);
  const files = entryFiles(reg);
  const [book, tide, rhythm, cards, ladder, levels, fights, things, ...tasks] = await Promise.all([getJson('../story/jiuding-lu/book.json', {}), lv('tide', {}), lv('rhythm', {}),
    getJson('../worlds/jiuding/cards.json', { cards: [] }), getJson('../worlds/jiuding/ladder.json', {}),
    getJson('../worlds/jiuding/levels.json', { levels: [] }), lv('kapai', { fights: [] }),
    Promise.all(files.map((f) => getJson(`../worlds/jiuding/${f}`, null))).then((docs) => Object.fromEntries(files.map((f, i) => [f, docs[i]]))),
    ...tablesOf(reg).taskFiles.map((f) => getJson(`../worlds/jiuding/tasks/${f}.json`, { tasks: [] }))]);
  const ctx = tupuContext({ reg, table: opts.table, book, kits: opts.kits, tide, rhythm, things, ladder, levels, fights, tasks: tasks.flatMap((t) => t.tasks ?? []) }, { player: PLAYER });
  return { ctx, model: tupu(ctx, opts), cardNames: new Map((cards.cards ?? []).map((c) => [c.id, c.name?.[lang()] ?? c.name?.zh ?? c.id])) };
}
/* Where a card's ▶ plays: a 斗法 fight on its foe (the 斗法 row, `foe`), else the row and level its chip plays — the 游戏厅's door;
   a small game beside the story (`play`, tupu-catalog.js besideCards) by its level's address, only where this page's own tiles
   hold it (playAddress with the page's options: the player's page has no model game and no stage row, so no ▶ there). */
async function cardHrefs(reg, model, opts) {
  const cards = [...model.games.prime.flatMap((s) => s.games), ...model.games.other].flatMap((g) => g.cards)
    .concat(model.story.flatMap((s) => s.cards.filter((c) => c.play)));
  const key = (c) => `${c.n}|${c.lv}|${c.foe}|${c.id}`;
  const out = new Map();
  for (const c of cards) {
    if (c.n == null || out.has(key(c))) continue;
    const row = reg.games[c.n], mod = row.stage ? null : await modOf(row.id);
    out.set(key(c), c.foe ? href({ level: addressOf(reg, row.id, { foe: c.foe }) }) : await playHref(reg, mod, c.n, c.lv, { id: c.id, task: c.task }));
  }
  const beside = new Map();
  for (const c of model.beside ?? []) {
    const at = c.play ? playAddress(reg, opts, c.play) : null;
    beside.set(c, at ? await playHref(reg, at.row.stage ? null : await modOf(at.row.id), at.n, at.lv, { id: c.play }) : null);
  }
  return (c) => (beside.has(c) ? beside.get(c) : c.n == null ? null : out.get(key(c)) ?? null);
}
/* The 图谱: the header, the view (tupu.js), and — on 游戏, the builder's — the quiet foot. A tap on a clue chooses it (`el`, kept in
   the address): every card that uses it lights and the side panel lists them; the page is drawn again from what it holds. */
/* What the save has won of a ladder the 图谱 names — 残局's patterns (the `tupu` verb, rules.mjs tupuRead: a read that writes
   nothing, not even a missing save; the scratch save of `save=` rides along, rules.js): the entries lit. Null where the page cannot
   ask (no engine): nothing lit, nothing dimmed. */
async function wonEntries() {
  try {
    const out = await verb('tupu');
    return out?.ok ? new Set((out.canju_mates ?? []).map((k) => ladderEntryId('xiangqi', k))) : null;
  } catch { return null; }
}
async function tupuPage() {
  const reg = await registry(), opts = await listOptions(reg);
  const [{ ctx, model, cardNames }, won] = await Promise.all([tupuData(reg, opts), wonEntries()]);
  const [names, hrefOf] = await Promise.all([gameNames(model.tiles), cardHrefs(reg, model, opts)]);
  const foot = view === 'game' && !PLAYER ? await quietHtml(reg, opts) : '';
  let sel = q.get('el');
  const draw = () => {
    root.innerHTML = headHtml() + (view === 'game' ? keptHtml() : '') + tupuHtml(model, ctx, { view, sel, player: PLAYER, lang: lang(), names, hrefOf, kindOf: (m) => kindOf({ mechanic: m }), cardName: (id) => cardNames.get(id) ?? id, won }) + foot;
  };
  draw();
  root.addEventListener?.('click', (e) => {
    const t = e.target.closest?.('[data-el]');
    if (!t) return;
    e.preventDefault();
    sel = sel === t.dataset.el ? null : t.dataset.el;
    history.replaceState?.(null, '', href({ view, ...(sel ? { el: sel } : {}) }));
    draw();
  });
}

// A wide scene (the throws: 480×300; 结印's 4:3 field with the camera in its corner) plays as large as the window lets it, not in the phone-wide card
// (Hanli 10-19: 「射鹿…把画面调大一些, 就很像愤怒小鸟了」).
const WIDE = new Set(['投掷', '结印', '格斗']);
// A game that takes the window's height whole (斗法's room: `meta.pick`, one foe a deal) plays in a full-height card.
const FILL = (mod) => Boolean(mod?.meta?.pick);
// A tall board (守家's 600×760) plays as tall as the window lets it — the module says so (`meta.tall`, games/shell.js).
const playClass = (m, mod) => (FILL(mod) ? ' is-fill' : WIDE.has(m) ? ' is-wide' : tallOf(mod) ? ' is-tall' : '');
async function playPage(level, old) {
  const reg = await registry();
  // `?level=<id>` (play-address.js: the levels table's id, never a row's place); `?old=<id>` a board the story replaced (旧版)
  const opts = old ? null : await listOptions(reg);
  const at = old ? { row: oldRow(reg, old) } : playAddress(reg, opts, level);
  const row = at?.row ?? { id: String(level ?? old ?? '').split('.')[0] };
  const id = row.id;
  // A game the rules stand on the stage is the real page's, as is one the model plays (an old link to either lands there).
  if (row.stage) { location.replace(await stageUrl(row.stage)); return; }
  if (row.replaced === 'cut') { root.textContent = w().missing; return; }
  const mod = await modOf(id), mount = mountOf(mod);
  if (mod?.meta?.ai) { location.replace(arcadePlayUrl(id)); return; }
  // A row with a ladder (兽潮's nights) deals its own level unless a chip named one (`lv`): the module reads `data.lv` first.
  // Else what the story deals the row (arcadeDeal: a story row's own levels — 喷嚏符 is 何七's bout, not the first one's).
  // A game played against one of many (斗法: every foe of the book, `meta.pick`) opens on its picker; a foe's address plays it.
  const foe = mod?.meta?.pick ? at?.rest ?? null : null;
  const lv = at?.lv ?? (mod?.meta?.pick ? null : at?.rest ?? null);
  // a board history keeps (旧版) brings its own levels: a module that reads its row of games.json alone finds only what plays now
  const data = lv != null ? arcadeLevelDeal(reg, row, lv) : { ...(old && Array.isArray(row.levels) ? { levels: row.levels } : {}), ...arcadeDeal(row) };
  if (mod?.meta?.pick && !/^[\w@/-]+$/.test(foe ?? '')) { pickPage(id, row, mod); return; }
  // The game plays in the one shell (games/shell.js) the story's card wears too: its title, type and how-to in
  // the bar (beside a tall board on a Mac, so the board gets the height — Hanli 10-20: 「mac上游戏画面可以大一点」),
  // pause for a game in time, the result and 再来 under it. A row's `lead` is its story lead-in, read first.
  root.innerHTML = `<header class="arcade-head"><a href="${href()}">${esc(w().back)}</a>${foe ? `<a href="${href({ level: id })}">${esc(w().pick)}</a>` : ''}${home()}</header>`
    + `<div class="arcade-solo"><article class="card gamecard scenegame arcade-play${playClass(row.mechanic, mod)}"${row.aspect ? ` style="--ar:${Number(row.aspect)}"` : ''}></article></div>`;
  const card = root.querySelector('.arcade-play');
  if (!mount) { card.textContent = w().missing; return; }
  const reducedMotion = Boolean(matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  playAlone(card, mount, {
    id: `arcade-${id}`, game: id, title: [titleOf(row, mod), foe ? await mod.pickName(foe, lang()) : null].filter(Boolean).join(' · '), kind: kindOf(row), how: howOf(mod, row, lv != null ? opts?.kits?.[id]?.levels?.find((l) => l.id === lv) : null), timed: timedOf(mod, data), tall: tallOf(mod), restart: restartOf(mod), ask: askOf(mod), lang: lang(),
    leadLine: row.lead?.[lang()] ?? row.lead?.zh ?? '',
    opts: { reducedMotion, seed: `arcade|${Date.now()}`, data: { ...data, ...(foe ? { foe } : {}) } },
    // 下一关: a game with levels names its next one when won (`r.next`); the page opens it by `lv` (斗法: the next foe, by `foe`)
    next: (to) => { location.href = href({ level: addressOf(reg, id, foe ? { foe: String(to) } : { lv: String(to) }) }); },
    // 台词预取 off the story only on `?prefetch=1` (a dev check); else the level's own lines.
    prefetch: devPrefetch(mod, { data, lang: lang() }),
    onKeep: () => keptAdd({ id, level: level ?? id, title: titleOf(row, mod), at: new Date().toISOString() }),
  });
}

/* The foe picker (斗法): the module's rows (`pickRows`), each a tile with its portrait and one line, in sections by
   回 — the story's fights, then the beasts that roam. A tile plays that fight. */
async function pickPage(id, row, mod) {
  const rows = await mod.pickRows(lang());
  const tile = (r) => `<a class="arcade-tile arcade-foe" href="${esc(href({ level: `${id}.${r.key}` }))}" data-foe="${esc(r.key)}">`
    + (r.art ? `<img class="arcade-foe-art" src="${esc(r.art)}" alt="" loading="lazy">` : '<i class="arcade-foe-art"></i>')
    + `<span class="arcade-foe-text"><b>${esc(r.name)}</b><small>${esc(r.hint)}</small>`
    + `${r.where || r.party ? `<em class="arcade-foe-tag">${esc([r.where, r.party].filter(Boolean).join(' · '))}</em>` : ''}</span></a>`;
  const by = (list, key) => [...new Map(list.map((r) => [r[key], list.filter((x) => x[key] === r[key])]))];
  const sections = by(rows, 'section').map(([title, list]) => `<section><h2>${esc(title)}</h2>`
    + by(list, 'group').map(([g, items]) => `<h3 class="arcade-foe-hui">${esc(g)}</h3><div class="arcade-grid">${items.map(tile).join('')}</div>`).join('') + '</section>');
  root.innerHTML = `<header class="arcade-head"><a href="${href()}">${esc(w().back)}</a><h1>${esc(titleOf(row, mod))}</h1>`
    + `<span class="dim small">${esc(w().pickNote)}</span>${home()}</header>${sections.join('')}`;
}

if (devOnly(q) || PLAYER) {
  document.title = `灵境 · ${w().title}`;
  if (q.get('level') || q.get('old')) playPage(q.get('level'), q.get('old'));
  else { storeSet(view); tupuPage(); }
} else root.textContent = '—';
