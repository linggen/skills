// 格斗: 小满's hand grows with the book (the realm pass, stage two; Hanli 2026-12-10: 「剧情出现了的物品, 技能, 小游戏里也要出现」).
// core.js ART_FROM is the one table (move → the 回 whose book first gives it him); a level says how far the book has read
// (`me.book`). Locked here: the table against the book (the 飞剑 from the start as 剑诀's `from: null`; 火弹 · 绝 · 符 · 技 in 古六 as
// the 掐诀 gate), every 格斗 level of the levels table against it in BOTH directions (a move before its 回, and one a level is
// behind), every route a move can be pressed by, the buttons and the move list, and the bot pressing only what he has.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../scripts/games/fighter.js';
import { ART_FROM, QI, READING, armsAt, superReady } from '../scripts/games/fighter/core.js';
import { bot } from '../scripts/games/bots/fighter.js';
import { huiTable, huiTag, kitIdsOf } from '../scripts/arcade-catalog.js';
import { readThings, readingOrder, realmScale, sealRealms, tablesOf, tupuContext } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), table = huiTable(book, read(`${W}levels/rhythm.json`)), ladder = read(`${W}ladder.json`);
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const file = read(`${W}levels.json`);
const ctx = tupuContext({ reg, table, book, kits, tide: read(`${W}levels/tide.json`), rhythm: read(`${W}levels/rhythm.json`), things: readThings(reg, (f) => read(`${W}${f}`)), ladder,
  tasks: tablesOf(reg).taskFiles.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []), levels: file, fights: { fights: read(`${W}levels/kapai.json`).fights } });
const rank = new Map(realmScale(ladder).map((p) => [p.id, p.rank]));
/** core's ASCII tag of a 回 (g6 = 古6, j2 = 今2): no Chinese word lives in a string of the code. */
const ascii = (tag) => tag.replace('古', 'g').replace('今', 'j').replace('未', 'w');
const tagOfHui = new Map(table.list.map((h) => [h.id, ascii(huiTag(h))]));

const LEVELS = new Map(reg.games.filter((g) => g.mechanic === '格斗' && !g.replaced).flatMap((g) => g.levels ?? []).map((l) => [l.id, l]));
const ROWS = file.levels.filter((r) => r.game === 'fighter');
const GATED = Object.entries(ART_FROM).filter(([, first]) => first != null).map(([art]) => art);

/** The realm a 回 opens in: the lowest realm of the levels-table rows the story places in it. */
const realmOfTag = (tag) => file.levels.filter((r) => r.story?.hui && tagOfHui.get(r.story.hui) === tag).map((r) => r.realm).filter((p) => rank.has(p)).sort((a, b) => rank.get(a) - rank.get(b))[0];

/** Whether the book has given the art by this row: its own 回 when the story places it, else its realm. */
const given = (row, art) => {
  const first = ART_FROM[art];
  if (first == null) return true;
  const own = row.story?.hui ? tagOfHui.get(row.story.hui) : null;
  if (own) return READING.indexOf(own) >= READING.indexOf(first);
  return rank.get(row.realm) >= rank.get(realmOfTag(first));
};
/** THE LOCK: the rows whose level offers a move before the book gives it, or holds one back that it has — `arms` tells what a level offers. */
const offenders = (rows, arms) => rows.flatMap((row) => GATED.filter((art) => arms(row)[art] !== given(row, art)).map((art) => `${row.id}:${art}`));
const armsOfRow = (row) => armsAt(LEVELS.get(row.level)?.me?.book);

test('the table: every row is the book\'s — the 飞剑 from the start (剑诀 `from: null`), the rest from the 回 that hands out the 掐诀', () => {
  assert.deepEqual(READING, readingOrder(book).map(ascii), 'core.READING is the book\'s own reading order');
  const seals = sealRealms(ctx), gate = file.levels.find((r) => Object.values(ctx.taskById.get(r.story?.task)?.marks ?? {}).some((m) => /^qiajue/.test(m)));
  assert.equal(seals.jian, null, '剑诀 (the 飞剑\'s seal) is open from the start');
  assert.equal(ART_FROM.feijian, null);
  assert.equal(seals.wu, gate.realm, '午文 (the 火弹\'s seal) opens at the 掐诀 gate');
  for (const art of GATED) {
    assert.equal(ART_FROM[art], tagOfHui.get(gate.story.hui), `${art}: first in the 回 of 古六's 讲堂`);
    assert.equal(realmOfTag(ART_FROM[art]), gate.realm, `${art}: the 回's realm is the gate's`);
  }
  assert.deepEqual(Object.keys(ART_FROM).sort(), ['feijian', 'fire', 'fuwen', 'skill', 'super'], 'a new move takes a row here first');
  for (const first of Object.values(ART_FROM)) assert.ok(first == null || READING.includes(first), first);
});

test('every 格斗 level of the table says how far the book has read, and offers exactly what the book has given by its 回 (古五\'s three: no 火 · 绝 · 符 · 技)', () => {
  assert.equal(ROWS.length, 23);
  for (const row of ROWS) assert.ok(LEVELS.get(row.level)?.me?.book, `${row.id}: me.book`);
  assert.deepEqual(offenders(ROWS, armsOfRow), []);
  const bare = ROWS.filter((r) => GATED.some((a) => !armsOfRow(r)[a])).map((r) => r.level);
  assert.deepEqual(bare, ['xinmo-1', 'xinmo-2', 'zou-chase', 'jin-qiu-ge'], 'the levels before 古六 (今线\'s 今2 reads before 古五: fists, kicks and the 剑, as its how-line says)');
  for (const id of bare) assert.ok(armsOfRow(ROWS.find((r) => r.level === id)).feijian, `${id}: the 飞剑 stays`);
});

test('the lock bites: a level that offers a move ahead of its 回 (or holds one back) is named', () => {
  const lend = (id, book) => (row) => armsAt(row.level === id ? book : LEVELS.get(row.level).me.book);
  assert.deepEqual(offenders(ROWS, lend('xinmo-2', 'g6')).sort(), ['fighter.xinmo-2:fire', 'fighter.xinmo-2:fuwen', 'fighter.xinmo-2:skill', 'fighter.xinmo-2:super']);
  assert.deepEqual(offenders(ROWS, lend('zou-chase', 'g6')).map((x) => x.split(':')[0]), Array(4).fill('fighter.zou-chase'), 'a story row, by its 回');
  assert.ok(offenders(ROWS, lend('heqi', 'g5')).length === 4, 'behind the book: held back what it has');
  assert.ok(offenders(ROWS, lend('jin-qiu-ge', 'g6')).length === 4, '今线 (今2 reads before 古五): the 今 level too');
  assert.ok(offenders(ROWS, lend('xinmo-1', undefined)).length === 4, 'no `book` at all is the whole hand: a row must say');
});

/* ── the routes ── */
const level = (id, book) => { const l = structuredClone(LEVELS.get(id)); if (book !== undefined) l.me.book = book; return l; };
const bout = (id, book) => { const s = F.newGame('arts', 1, { levels: [level(id, book)] }); s.me.qi = 3 * QI; s.foe.think = 1e9; s.foe.cd.ice = 1e9; s.foe.cd.feijian = 1e9; return s; };
const run = (s, ms) => { for (let t = 0; t < ms; t += 10) s = F.tick(s, 10); return s; };
const press = (s, d) => F.act(s, d).state;
/** What he has done after `ms`: the 火 cooldowns, the 符 and 飞剑's, a 绝 thrown, the move his hand is in. */
const did = (s) => ({ fire: s.me.cdPf > 0 || s.me.cd > 0, fuwen: s.me.cdFw > 0, feijian: s.me.cdFj > 0, supers: s.supers, act: s.me.act?.k ?? null });

test('every route to a move that is off is closed, and the same press works in 古六 (a stock full, a foe a room away)', () => {
  const routes = {
    'skill (the phone\'s 技, J)': (s) => press(s, { g: 'skill' }),
    'special (火)': (s) => press(s, { g: 'special' }),
    'S D + 拳': (s) => press(press(press(press(s, { g: 'crouch', on: true }), { g: 'walk', dir: 1 }), { g: 'crouch', on: false }), { g: 'light' }),
    'S D + 重拳': (s) => press(press(press(press(s, { g: 'crouch', on: true }), { g: 'walk', dir: 1 }), { g: 'crouch', on: false }), { g: 'hpunch' }),
    'super': (s) => press(s, { g: 'super' }),
    'S D S D + 拳 (the 绝\'s motion)': (s) => { for (const g of ['crouch', 'walk', 'crouch', 'walk']) s = press(s, g === 'crouch' ? { g, on: true } : { g, dir: 1 }); return press(press(s, { g: 'crouch', on: false }), { g: 'light' }); },
    '符 (U)': (s) => press(s, { g: 'fuwen' }),
  };
  const fired = (d) => d.fire || d.fuwen || d.supers > 0 || ['palmfire', 'palmfireH', 'special', 'fuwen', 'super'].includes(d.act);
  for (const [name, route] of Object.entries(routes)) {
    for (const id of ['xinmo-1', 'xinmo-2', 'zou-chase']) {
      const s = bout(id), d = did(run(route(s), 700));
      assert.ok(!fired(d), `${id} · ${name}: ${JSON.stringify(d)}`);
    }
    const d = did(run(route(bout('heqi')), 700));
    assert.ok(fired(d), `古六 · ${name}: ${JSON.stringify(d)}`);
  }
  // the 绝 by 绝境 and by 爆气 as well: the one gate, superReady (the mount's glow and hint read it too)
  const low = bout('xinmo-2'); low.me.qi = 0; low.me.hp = 5;
  assert.equal(superReady(low), false);
  assert.equal(superReady(Object.assign(bout('heqi'), { me: { ...bout('heqi').me, qi: 0, hp: 5 } })), true, '绝境 in 古六');
});

test('the 飞剑 and the fists are there from the start; 爆气 and the 技 key do nothing before the 技 is his', () => {
  const s = bout('xinmo-1');
  assert.ok(did(run(press(s, { g: 'feijian' }), 700)).feijian, '飞剑');
  assert.equal(did(run(press(bout('xinmo-1'), { g: 'light' }), 100)).act, 'light', 'a fist');
  assert.ok(!(run(press(bout('xinmo-1'), { g: 'max' }), 400).me.max > 0), '爆气 rides on 技: not before 古六');
  assert.ok(run(press(bout('heqi'), { g: 'max' }), 400).me.max > 0, '…and in 古六 it does');
});

/* ── the mount ── */
test('the pad and the move list show only what he has: no 符 · 技 before 古六, the 剑 always', () => {
  for (const kind of ['desk', 'touch']) {
    const early = F.padHtml(level('xinmo-2'), 'zh', kind), late = F.padHtml(level('heqi'), 'zh', kind);
    assert.ok(early.includes('data-k="feijian"') && early.includes('data-k="light"') && early.includes('data-k="heavy"'), `${kind}: the 剑 and the fists`);
    assert.ok(!early.includes('data-k="fuwen"') && !early.includes('data-k="skill"'), `${kind}: no 符, no 技`);
    assert.ok(late.includes('data-k="fuwen"') && late.includes('data-k="skill"'), `${kind}: all in 古六`);
    const lines = F.moveLines(level('xinmo-2'), 'zh', kind).join('\n'), all = F.moveLines(level('heqi'), 'zh', kind).join('\n');
    for (const w of ['掌心火', '绝', '符', '爆气']) { assert.ok(!lines.includes(w), `${kind}: ${w}`); assert.ok(all.includes(w), `${kind}: ${w} in 古六`); }
    assert.ok(lines.includes('飞剑') && lines.includes('扫堂腿'), `${kind}: the 飞剑 and the sweep stay`);
  }
  assert.ok(!F.moveLines(level('xinmo-2'), 'zh', 'touch').join('\n').includes('升勾') && F.moveLines(level('xinmo-2'), 'zh', 'desk').join('\n').includes('升勾'), 'the hook: a motion on the desk, a 技 on the phone');
  for (const id of ['xinmo-1', 'xinmo-2', 'zou-chase']) for (const kind of ['desk', 'touch']) for (const lang of ['zh', 'en']) {
    const h = level(id).hint[lang][kind];
    assert.ok(!/爆气|MAX|J\b|技/.test(h), `${id} ${lang} ${kind}: the hint names a button he has not: ${h}`);
  }
});

/* ── the bot ── */
test('the bot presses only what he has: nothing of 火 · 绝 · 符 · 技 · 爆气 before 古六, and all of it after', () => {
  const GATED_PRESS = new Set(['skill', 'super', 'fuwen', 'max', 'special']);
  const played = (id) => {
    const seen = new Set();
    for (let i = 1; i <= 4; i++) {
      let s = F.newGame(`bot-${i}`, 1, { levels: [level(id)] }), t = 0, pending = null;
      while (t < 120000 && s.live) {
        if (pending && t >= pending.at) { seen.add(pending.a.g); s = F.act(s, pending.a).state ?? s; pending = null; }
        else if (!pending) { const a = bot(s, { lead: 200, t }); if (a) pending = { a, at: t + 200 }; }
        s = F.tick(s, 10); t += 10;
      }
    }
    return seen;
  };
  for (const id of ['xinmo-1', 'xinmo-2', 'zou-chase']) assert.deepEqual([...played(id)].filter((g) => GATED_PRESS.has(g)), [], id);
  const late = played('xinmo-3');
  for (const g of ['skill', 'fuwen']) assert.ok(late.has(g), `${g} in 古六 (xinmo-3)`);
});
