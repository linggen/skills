// The small games met beside the story that no level card stands for: the daily game (问签) in the 图谱's 剧情 view (Hanli 2026-12-14: 问签
// moves there). They are rows of games.json `tupu.beside` (tupu-catalog.js besideCards reads them, tupu.js draws them): adding the next
// one is one row. The 游戏 view has no 抽屉 section (Hanli 2026-12-15: 「抽屉应该从大部分小游戏里抽取. 可以在图谱页拿掉这一个section」):
// the drawer deals the games it lists. This holds every daily game out of the drawer (the `her` kind of rules/aside.mjs PLAY_KINDS)
// to its card, 闭关 to none, and each card's story tags to the story.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { huiTable, huiTag, kitIdsOf } from '../scripts/arcade-catalog.js';
import { bookEntries, resolveId } from '../scripts/book-order.js';
import { loadContent } from '../scripts/content.mjs';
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

/* The daily games out of the drawer: what the `her` kind opens on a day that has everything (no 签 drawn, nothing locked). */
const DAILY = PLAY_KINDS.find((k) => k.kind === 'her').open(null, null, {}).map((o) => o.id);

test('the 游戏 view has no 抽屉 section, and the table holds no drawer kind (Hanli 2026-12-15)', () => {
  assert.ok(!rows.some((r) => 'drawer' in r), 'no row names a drawer kind');
  for (const lang of ['zh', 'en']) for (const who of ['player', 'tester']) {
    const html = page(who, 'game', lang);
    assert.doesNotMatch(html, /data-type="beside"|tp-bcard|data-beside=/, `${who} ${lang}`);
  }
  assert.equal(tupu(ctx, { table, kits }).beside, undefined, 'the model carries no drawer list');
});

test('every daily game out of the drawer (问签) has one card; 闭关 has none', () => {
  assert.deepEqual(DAILY, ['divine']);
  for (const d of DAILY) assert.equal(rows.filter((r) => r.daily === d).length, 1, `daily ${d}: one row`);
  for (const r of rows) assert.ok(r.daily, `${r.id}: a daily game`);
  for (const r of rows.filter((x) => x.daily)) assert.ok(DAILY.includes(r.daily), `${r.id}: daily ${r.daily}`);
  assert.ok(!rows.some((r) => /seclu|biguan/.test(`${r.id} ${r.daily}`) || r.name.zh.includes('闭关')), '「闭关不算小游戏」');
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
  const daily = m.story.flatMap((s) => s.cards.filter((c) => c.beat === 'daily').map((c) => [s.tag, c.daily.id]));
  assert.deepEqual(daily, rows.filter((r) => r.daily).map((r) => [r.first, r.id]), 'the 剧情 view holds the daily games, each in the 回 that first opens it');
  const levelIds = [...m.games.prime.flatMap((s) => s.games), ...m.games.other].flatMap((g) => g.cards).map((c) => c.id);
  assert.ok(!rows.some((r) => levelIds.includes(r.id)), 'the levels table and the clue uses never count them');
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
