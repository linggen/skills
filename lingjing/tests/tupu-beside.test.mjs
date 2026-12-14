// The small games met beside the story: the drawer's kinds in the 图谱's 游戏 view, the daily game (问签) in its 剧情 view (Hanli 2026-12-14: 问签 moves
// there; 2026-12-09: 「除了闭关, 其他都放游戏目录吧」; 2026-12-10:
// 「先补yinyue的游戏进目录吧」). They are rows of games.json `tupu.beside` (tupu-catalog.js besideCards reads them, tupu.js draws them):
// adding the next one is one row. This holds the rows to the rules' own declared lists — every kind of the 小游戏抽屉
// (rules/drawer-games.mjs DRAWER_KINDS, but its generic `board` and `story` families, which are their levels) and every daily game
// out of the drawer (the `her` kind of rules/aside.mjs PLAY_KINDS: 问签) has its card, 闭关 has none — and holds each
// card's story tags to the story, and the player's page to what plays alone there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { huiTable, huiTag, kitIdsOf } from '../scripts/arcade-catalog.js';
import { bookEntries, resolveId } from '../scripts/book-order.js';
import { loadContent } from '../scripts/content.mjs';
import { DRAWER_KINDS } from '../scripts/rules/drawer-games.mjs';
import { PLAY_KINDS } from '../scripts/rules/aside.mjs';
import { besideCards, readThings, realmScale, tablesOf, tupu, tupuContext } from '../scripts/tupu-catalog.js';
import { capPhaseAt } from '../tools/levels-table.mjs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), rhythm = read(`${W}levels/rhythm.json`), table = huiTable(book, rhythm);
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const ctx = tupuContext({ reg, table, book, kits, tide: read(`${W}levels/tide.json`), rhythm, things: readThings(reg, (f) => read(`${W}${f}`)), ladder: read(`${W}ladder.json`),
  tasks: tablesOf(reg).taskFiles.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []), levels: read(`${W}levels.json`), fights: read(`${W}levels/kapai.json`) });
const allRows = reg.tupu.beside, rows = allRows;
const page = (who, view = 'game', lang = 'zh') => execFileSync(process.execPath, [new URL('../tools/arcade-page.mjs', import.meta.url).pathname, view, who, lang], { encoding: 'utf8', maxBuffer: 1 << 26 });

/* The drawer's kinds a card must stand for: all but the generic families, whose levels are the 游戏 view's level cards already. */
const LEVEL_FAMILIES = ['board', 'story'];
/* The daily games out of the drawer: what the `her` kind opens on a day that has everything (no 签 drawn, nothing locked). */
const DAILY = PLAY_KINDS.find((k) => k.kind === 'her').open(null, null, {}).map((o) => o.id);

test('every kind of the 小游戏抽屉 has one card beside the story — a new kind without one fails', () => {
  const kinds = DRAWER_KINDS.filter((k) => !LEVEL_FAMILIES.includes(k));
  assert.ok(kinds.length >= 5, `the drawer's own games: ${kinds}`);
  for (const k of kinds) assert.equal(rows.filter((r) => r.drawer === k).length, 1, `drawer kind ${k}: one row of games.json tupu.beside`);
  for (const r of rows.filter((x) => x.drawer)) assert.ok(kinds.includes(r.drawer), `${r.id}: drawer ${r.drawer} is a kind of rules/drawer-games.mjs`);
});

test('every daily game out of the drawer (问签) has one card; 闭关 has none', () => {
  assert.deepEqual(DAILY, ['divine']);
  for (const d of DAILY) assert.equal(rows.filter((r) => r.daily === d).length, 1, `daily ${d}: one row`);
  for (const r of rows) assert.ok(Boolean(r.drawer) !== Boolean(r.daily), `${r.id}: a drawer kind or a daily game, one of them`);
  for (const r of rows.filter((x) => x.daily)) assert.ok(DAILY.includes(r.daily), `${r.id}: daily ${r.daily}`);
  assert.ok(!rows.some((r) => /seclu|biguan/.test(`${r.id} ${r.drawer} ${r.daily}`) || r.name.zh.includes('闭关')), '「闭关不算小游戏」');
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length, 'an id once');
});

test('each card says what it is and where he meets it, in both languages', () => {
  for (const r of rows) for (const k of ['name', 'what', 'where']) for (const l of ['zh', 'en']) assert.ok(r[k]?.[l], `${r.id}: ${k}.${l}`);
});

test('a card\'s story tags are the story\'s: `first` is its scene\'s 回, `realm` on the book\'s ladder and never earlier than the cap there', () => {
  const content = loadContent(), entries = new Map(bookEntries(book).map((h) => [h.id, h]));
  const scenes = Object.fromEntries(Object.values(content.chapters).flatMap((ch) => Object.values(ch.scenes)).map((sc) => [sc.id, sc]));
  const scale = new Map(realmScale(read(`${W}ladder.json`)).map((p) => [p.id, p]));
  for (const r of rows) {
    const sc = scenes[r.scene];
    assert.ok(sc, `${r.id}: scene ${r.scene}`);
    assert.equal(huiTag(entries.get(resolveId(book, sc.hui))), r.first, `${r.id}: ${r.scene}'s 回`);
    const p = scale.get(r.realm), cap = scale.get(capPhaseAt(r.scene));
    assert.ok(p && !p.line, `${r.id}: realm ${r.realm} on the book's ladder`);
    assert.ok(p.rank >= cap.rank, `${r.id}: ${r.realm} is before the cap ${cap.id} at ${r.scene}`);
  }
});

test('besideCards: one card a row, in the table\'s order, tagged as a level card is — and never a level card', () => {
  const cards = besideCards(ctx);
  assert.deepEqual(cards.map((c) => c.id), rows.map((r) => r.id));
  for (const c of cards) assert.ok(c.realm && c.huis.length === 1, `${c.id}: its realm and 回`);
  const m = tupu(ctx, { table, kits });
  assert.deepEqual(m.beside.map((c) => c.id), rows.filter((r) => r.drawer).map((r) => r.id), 'the 游戏 view holds the drawer\'s kinds');
  const daily = m.story.flatMap((s) => s.cards.filter((c) => c.beat === 'daily').map((c) => [s.tag, c.daily.id]));
  assert.deepEqual(daily, rows.filter((r) => r.daily).map((r) => [r.first, r.id]), 'the 剧情 view holds the daily games, each in the 回 that first opens it');
  const levelIds = [...m.games.prime.flatMap((s) => s.games), ...m.games.other].flatMap((g) => g.cards).map((c) => c.id);
  assert.ok(!rows.some((r) => levelIds.includes(r.id)), 'the levels table and the clue uses never count them');
});

test('the player\'s 游戏 view opens on the drawer\'s kinds: a card each, ▶ only where the level plays alone on his page, no builder\'s word', () => {
  const html = page('player'), tester = page('tester'), rows = allRows.filter((r) => r.drawer); // 问签 is the 剧情 view's (below)
  const cardsOf = (h) => new Map([...h.matchAll(/<div class="tp-card tp-bcard" data-beside="([a-z]+)"[\s\S]*?<div class="tp-where">[^<]*<\/div><\/div>/g)].map((m) => [m[1], m[0]]));
  const mine = cardsOf(html), all = cardsOf(tester);
  assert.deepEqual([...mine.keys()], rows.map((r) => r.id), 'every row a card, on the player\'s page');
  assert.deepEqual([...all.keys()], rows.map((r) => r.id), 'and on the builder\'s');
  assert.ok(html.indexOf('data-type="beside"') < html.indexOf('data-type="塔防"'), 'the 游戏 view\'s first section');
  // the section is named 「抽屉」 and says what it holds (Hanli 2026-12-14: 「抽屉 · 每日」 misled); no 每日 in the 游戏 view's top
  const top = html.slice(html.indexOf('data-type="beside"'), html.indexOf('data-type="塔防"'));
  assert.match(top, /<h2>抽屉<span class="tp-cnt">/);
  assert.ok(top.includes('<p class="tp-secnote">随便抽，体力用完为止；过了的关和练习关都在里面。</p>'));
  assert.doesNotMatch(top, /每日/);
  const en = page('player', 'game', 'en'), enTop = en.slice(en.indexOf('data-type="beside"'), en.indexOf('data-type="塔防"'));
  assert.match(enTop, /<h2>Drawer<span class="tp-cnt">/);
  assert.match(enTop, /tp-secnote">Draw as you like until your stamina runs out; levels you have passed and the practice levels are all in it\.</);
  assert.doesNotMatch(enTop, /[Dd]aily/);
  // ▶ exactly where the level plays as today's other 图谱 boards on the same page: a level card there plays `play`, and the card's
  // ▶ is that card's link. A model game (the player's page lists none) informs.
  const sec = (h) => [h.indexOf('data-type="beside"'), h.indexOf('</section>', h.indexOf('data-type="beside"'))];
  const levelHrefs = (h) => {
    const [a, b] = sec(h), out = new Map();
    for (const m of (h.slice(0, a) + h.slice(b)).matchAll(/class="tp-play" href="([^"]*)"/g)) {
      const lv = new URLSearchParams(m[1].replace(/^\?/, '').replace(/&amp;/g, '&')).get('level');
      if (lv && !out.has(lv)) out.set(lv, m[1]);
    }
    return out;
  };
  const hrefs = levelHrefs(html), playOf = (card) => card.match(/class="tp-play" href="([^"]*)"/)?.[1] ?? null;
  for (const r of rows) assert.equal(playOf(mine.get(r.id)), r.play ? hrefs.get(r.play) ?? null : null, `player · ${r.id}: ▶ ${r.play ?? 'none'}`);
  // the builder's page holds the model rows too: every card with a `play` has its ▶ there
  for (const r of rows) assert.equal(Boolean(playOf(all.get(r.id))), Boolean(r.play), `builder · ${r.id}: ▶ ${r.play ?? 'none'}`);
  const informs = rows.filter((r) => !mine.get(r.id).includes('class="tp-play"')).map((r) => r.id);
  assert.ok(informs.length && informs.length < rows.length, `some cards inform (${informs}), the rest play`);
  for (const r of rows) {
    assert.match(mine.get(r.id), new RegExp(`tp-tag[^"]*">${r.first}<`), `${r.id}: its 回`);
    assert.doesNotMatch(mine.get(r.id), /待分级|待核对|is-note/, `${r.id}: no builder's word`);
    assert.ok(mine.get(r.id).includes(r.where.zh), `${r.id}: where he meets it`);
  }
  assert.doesNotMatch(html.slice(html.indexOf('data-type="beside"'), html.indexOf('data-type="塔防"')), /闭关/);
});

test('the 剧情 view holds 问签 in the 回 that first opens it, after that 回\'s beats, in both languages and on both pages', () => {
  for (const who of ['player', 'tester']) for (const lang of ['zh', 'en']) {
    const html = page(who, 'story', lang);
    for (const r of allRows.filter((x) => x.daily)) {
      const from = html.indexOf(`data-hui="${r.first}"`), to = html.indexOf('</section>', from);
      assert.ok(from >= 0, `${r.first}: the 回 stands`);
      const sec = html.slice(from, to), at = sec.indexOf(`data-beside="${r.id}"`);
      assert.ok(at >= 0, `${who} ${lang} · ${r.id}: a card in ${r.first}`);
      assert.ok(sec.indexOf('class="tp-card', at + 10) < 0, `${r.id}: the 回's last card`);
      const card = sec.slice(at, sec.indexOf('</div></div>', at) + 12);
      assert.ok(card.includes(r.name[lang]), `${r.id}: its name in ${lang}`);
      assert.ok(card.includes(r.where[lang]), `${r.id}: where he meets it in ${lang}`);
      assert.doesNotMatch(card, /tp-play/, `${r.id}: no ▶, it informs`);
    }
    assert.doesNotMatch(page(who, 'game', lang), /data-beside="divine"/, 'the 游戏 view holds no daily game');
  }
});
