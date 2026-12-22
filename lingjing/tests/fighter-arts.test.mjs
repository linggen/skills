// 格斗: 小满's hand grows with the book (the realm pass, stage two; Hanli 2026-12-10: 「剧情出现了的物品, 技能, 小游戏里也要出现」).
// core.js ART_FROM is the one table (move → the 回 whose book first gives it him); a level says how far the book has read
// (`me.book`). Locked here: the table against the book (the 火弹 — his 掌心火 — in 古六 as the 掐诀 gate; one new move a 回
// after it — 禹步 · 随风 · 入隙 in 古七, 轻身 in 古八, the eyes in 古九 — each in the 回 whose text first names it), every 格斗 level
// of the levels table against it in BOTH directions (a move before its 回, and one a level is behind).
// And THE CONTROLS LOCK (2026-12-21, Hanli: 「就按照经典街霸做吧, 简单一点」 · 「不要加超必杀」 · 「小满的飞剑也去掉吧, 发火球这一个就好了」 ·
// 「参考街霸的红人技能吧, 加一个升龙霸, 和旋风腿吧」): the same classic Street Fighter hand from the first bout to the last — four
// buttons, the stick, and Ryu's three specials (SPECIALS), each ONLY by its motion. No key, no button, no press by name makes
// a special or anything of his removed set (飞剑 · 符文 · 五法 · 技 · 绝 · 爆气 · 进退), the bot throws its specials by the motion
// too, and an old level that still names the removed moves loads and plays. What each later move does: fighter-hand.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as F from '../scripts/games/fighter.js';
import { ART_FROM, ME, MOVES, QI, READING, SPECIALS, armsAt } from '../scripts/games/fighter/core.js';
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
// a branch slot (levels.json `deal: series`: 心魔二重 · 四重's pages, step 4) has no level of its own — the shadows lane deals one
const ROWS = file.levels.filter((r) => r.game === 'fighter' && r.deal !== 'series');
const GATED = Object.entries(ART_FROM).filter(([, first]) => first != null).map(([art]) => art);
/** The arts the 讲堂 (古六's 掐诀 gate) hands over, the ones a later 回 teaches — each by the word the book names it with —
    and the ones his from the first bout (升龙 · 旋风腿: the 升勾 and 旋踢 they were made from were never gated). */
const LECTURE = ['fire'];
const TAUGHT = { yubu: '禹步', suifeng: '随风', ruxi: '入隙', qingshen: '轻身', yan: '眼睛是新的' };
const FIRST = ['rise', 'spin'];

/** The realm a 回 opens in: the lowest realm of the levels-table rows the story places in it. */
const realmOfTag = (tag) => file.levels.filter((r) => r.story?.hui && tagOfHui.get(r.story.hui) === tag).map((r) => r.realm).filter((p) => rank.has(p)).sort((a, b) => rank.get(a) - rank.get(b))[0];

/** The 回 a row dealt by its realm alone stands at: the 回 that opens its realm (the first whose realm it is), else the last
    before it. Never a later one: 古六 and 古七 are both 气·中, and a 气·中 row dealt in 古六 must not hold 古七's moves (step 2,
    2026-12-11 — while every gated move was 古六's, "its realm" and "the 回 that opens it" said the same). */
const tagOfRealm = (realm) => {
  const tags = READING.filter((t) => t.startsWith('g') && realmOfTag(t));
  return tags.find((t) => realmOfTag(t) === realm) ?? tags.filter((t) => rank.get(realmOfTag(t)) < rank.get(realm)).at(-1);
};
/** Whether the book has given the art by this row: its own 回 when the story places it, else the 回 that opens its realm. */
const given = (row, art) => {
  const first = ART_FROM[art];
  if (first == null) return true;
  const own = row.story?.hui ? tagOfHui.get(row.story.hui) : tagOfRealm(row.realm);
  return READING.indexOf(own) >= READING.indexOf(first);
};
/** THE LOCK: the rows whose level offers a move before the book gives it, or holds one back that it has — `arms` tells what a level offers. */
const offenders = (rows, arms) => rows.flatMap((row) => GATED.filter((art) => arms(row)[art] !== given(row, art)).map((art) => `${row.id}:${art}`));
const armsOfRow = (row) => armsAt(LEVELS.get(row.level)?.me?.book);

test('the table: every row is the book\'s — 古六\'s from the 回 that hands out the 掐诀', () => {
  assert.deepEqual(READING, readingOrder(book).map(ascii), 'core.READING is the book\'s own reading order');
  const seals = sealRealms(ctx), gate = file.levels.find((r) => Object.values(ctx.taskById.get(r.story?.task)?.marks ?? {}).some((m) => /^qiajue/.test(m)));
  assert.equal(seals.wu, gate.realm, '午文 (the 火弹\'s seal) opens at the 掐诀 gate');
  for (const art of LECTURE) {
    assert.equal(ART_FROM[art], tagOfHui.get(gate.story.hui), `${art}: first in the 回 of 古六's 讲堂`);
    assert.equal(realmOfTag(ART_FROM[art]), gate.realm, `${art}: the 回's realm is the gate's`);
  }
  assert.deepEqual(Object.keys(ART_FROM).sort(), [...LECTURE, ...Object.keys(TAUGHT), ...FIRST].sort(), 'a new move takes a row here first');
  for (const art of FIRST) assert.equal(ART_FROM[art], null, `${art}: his from the first bout`);
  for (const first of Object.values(ART_FROM)) assert.ok(first == null || READING.includes(first), first);
});

test('each move after the 讲堂 is first the 回 whose text first names it (禹步 · 随风 · 入隙 古七, 轻身 古八, 眼睛 古九) — one a 回, never before', () => {
  const dir = new URL('../story/jiuding-lu/', import.meta.url);
  // the 古 line's 回 (小满's; the 今 line is another man's day — its 「轻身」 is not this one)
  const read = book.volumes.flatMap((v) => v.hui ?? []).filter((h) => h.file && tagOfHui.get(h.id)?.startsWith('g')).map((h) => [tagOfHui.get(h.id), fs.readFileSync(new URL(h.file, dir), 'utf8')]);
  assert.deepEqual(read.map(([t]) => t), READING.filter((t) => t.startsWith('g')), 'every 古 回, in the reading order');
  for (const [art, word] of Object.entries(TAUGHT)) {
    const first = read.find(([, text]) => text.includes(word))?.[0];
    assert.equal(ART_FROM[art], first, `${art} (${word}): first named in ${first}`);
  }
  const lecture = READING.indexOf(ART_FROM.fire);
  for (const art of Object.keys(TAUGHT)) assert.ok(READING.indexOf(ART_FROM[art]) > lecture, `${art}: after the 讲堂`);
});

test('every 格斗 level of the table says how far the book has read, and offers exactly what the book has given by its 回 (before 古六: no 掌心火)', () => {
  assert.equal(ROWS.length, 31); // 23, the 切磋 row's nine rungs for its three (step 3, 2026-12-11), 腊八's 北风 first bout (step 4, 2026-12-12), and 古二's 护住围脖 (the trimmed games, 2026-12-15)
  for (const row of ROWS) assert.ok(LEVELS.get(row.level)?.me?.book, `${row.id}: me.book`);
  assert.deepEqual(offenders(ROWS, armsOfRow), []);
  const bare = ROWS.filter((r) => LECTURE.some((a) => !armsOfRow(r)[a])).map((r) => r.level);
  assert.deepEqual(bare, ['xinmo-1', 'xinmo-2', 'weibo-ma', 'zou-chase', 'jin-qiu-ge'], 'the levels before 古六 (今线\'s 今2 reads before 古五): no 掌心火');
  for (const id of bare) assert.ok(armsOfRow(ROWS.find((r) => r.level === id)).rise && armsOfRow(ROWS.find((r) => r.level === id)).spin, `${id}: 升龙 · 旋风腿 from the first bout`);
});

test('the lock bites: a level that offers a move ahead of its 回 (or holds one back) is named', () => {
  const lend = (id, book) => (row) => armsAt(row.level === id ? book : LEVELS.get(row.level).me.book);
  assert.deepEqual(offenders(ROWS, lend('xinmo-2', 'g6')).sort(), LECTURE.map((a) => `fighter.xinmo-2:${a}`).sort());
  assert.deepEqual(offenders(ROWS, lend('zou-chase', 'g6')).map((x) => x.split(':')[0]), Array(LECTURE.length).fill('fighter.zou-chase'), 'a story row, by its 回');
  assert.ok(offenders(ROWS, lend('heqi', 'g5')).length === LECTURE.length, 'behind the book: held back what it has');
  assert.ok(offenders(ROWS, lend('jin-qiu-ge', 'g6')).length === LECTURE.length, '今线 (今2 reads before 古五): the 今 level too');
  assert.ok(offenders(ROWS, lend('xinmo-1', undefined)).length === GATED.length, 'no `book` at all is the whole hand: a row must say');
  // one 回 at a time: 古六's 秦雁 lent 古七 has 古七's three a 回 early; 古七's lent 古六 holds them back; 古九's lent 古八 the eyes
  assert.deepEqual(offenders(ROWS, lend('qinyan', 'g7')).sort(), ['fighter.qinyan:ruxi', 'fighter.qinyan:suifeng', 'fighter.qinyan:yubu']);
  assert.deepEqual(offenders(ROWS, lend('liuyun', 'g6')).sort(), ['fighter.liuyun:ruxi', 'fighter.liuyun:suifeng', 'fighter.liuyun:yubu']);
  assert.deepEqual(offenders(ROWS, lend('laba-jiuceng', 'g7')), ['fighter.laba-jiuceng:qingshen']);
  assert.deepEqual(offenders(ROWS, lend('laojing-hetan', 'g8')), ['fighter.laojing-hetan:yan']);
  // a row dealt by its realm: 气·中 opens in 古六 — lent 古七, it has 古七's three early; 筑基 lent 古八, the eyes held back
  assert.equal(tagOfRealm('qi-zhong'), 'g6');
  assert.deepEqual(offenders(ROWS, lend('xinmo-3', 'g7')).sort(), ['fighter.xinmo-3:ruxi', 'fighter.xinmo-3:suifeng', 'fighter.xinmo-3:yubu']);
  assert.deepEqual(offenders(ROWS, lend('xinmo-6', 'g8')), ['fighter.xinmo-6:yan']);
});

/* ── THE CONTROLS LOCK (2026-12-21: classic Street Fighter — the same hand in every bout; Ryu's three, by motion only) ── */
const level = (id, book) => { const l = structuredClone(LEVELS.get(id)); if (book !== undefined) l.me.book = book; return l; };
/** A bout a room apart, her hands still, his 气 full: a fresh one each time, so no motion is left over from before. */
const bout = (id, book) => { const s = F.newGame('arts', 1, { levels: [level(id, book)] }); s.me.qi = 3 * QI; s.foe.think = 1e9; for (const k of Object.keys(s.foe.cd ?? {})) s.foe.cd[k] = 1e9; return run(s, 1400); };
const run = (s, ms) => { for (let t = 0; t < ms; t += 10) s = F.tick(s, 10); return s; };
const press = (s, d) => F.act(s, d).state;
/** Every move he begins within `ms`, and every shot of his. */
const moves = (s, ms) => {
  const seen = [];
  let last = null;
  for (let t = 0; t < ms; t += 10) {
    const a = s.me.act;
    if (a && a.at !== last) { last = a.at; seen.push(a.k); }
    for (const x of s.shots) if (x.who === 'me' && !seen.includes(`shot:${x.kind}`)) seen.push(`shot:${x.kind}`);
    s = F.tick(s, 10);
  }
  return seen;
};
/** His removed hand (2026-12-21): never a move again, by any route. */
const GONE = ['special', 'skill', 'super', 'max', 'fa', 'feijian', 'fuwen', 'bingzhui', 'jinren', 'tuqiang', 'jintui', 'hook'];
const SPECIAL = new Set(Object.keys(SPECIALS));
const FORBIDDEN = new Set([...GONE, ...SPECIAL]);
/** The presses a hand may send (the mount's keys, buttons and dial; the bot's names). */
const HAND = new Set(['walk', 'crouch', 'block', 'run', 'backstep', 'jump', 'jumpRelease', 'light', 'lkick', 'hpunch', 'heavy', 'ying', 'blow']);
/* The dial's own map (fighter.js dialDirs), and the mount's sync: held ← → ↓ become walk and crouch. A way: '→' '↘' '↓' … */
const WAY = { '→': [1, 0], '↘': [1, 1], '↓': [0, 1], '↙': [-1, 1], '←': [-1, 0], '↖': [-1, -1], '↑': [0, -1], '↗': [1, -1] };
const thumb = (s, ways) => {
  const sd = Math.sign(s.foe.x - s.me.x) || 1; // ways drawn facing her to the right, as a player thinks them
  for (const w of [...ways, null]) {
    const [x, y] = w ? WAY[w] : [0, 0];
    const dirs = w ? F.dialDirs(x * sd * 60, y * 60) : F.dialDirs(0, 0);
    const dir = (dirs.includes('right') ? 1 : 0) - (dirs.includes('left') ? 1 : 0);
    if (dir !== s.in.dir) s = press(s, { g: 'walk', dir });
    if (dirs.includes('crouch') !== s.in.crouch) s = press(s, { g: 'crouch', on: dirs.includes('crouch') });
    s = F.tick(s, 30);
  }
  return s;
};

test('THE LOCK: no key, no button, no press by name makes a special or a removed move — from a still stick, in every 回', () => {
  // the mount's whole hand: its key map and its buttons, desk and phone
  const keys = new Set(Object.values(F.CODES));
  for (const kind of ['desk', 'touch']) for (const m of F.padHtml(level('laojing-hetan'), 'zh', kind).matchAll(/data-k="([^"]+)"/g)) keys.add(m[1]);
  assert.deepEqual([...keys].filter((k) => !['left', 'right', 'jump', 'crouch', 'light', 'lkick', 'hpunch', 'heavy', 'cue'].includes(k)), [], 'the four buttons, the stick, the cue — nothing else');
  // the mount never sends a motion of its own (a motion is the bot's hand, rolled through the same walk and crouch)
  const src = fs.readFileSync(new URL('../scripts/games/fighter.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /[{,]\s*motion\s*:/, 'fighter.js sends no `motion`');
  for (const id of ['xinmo-2', 'heqi', 'laojing-hetan']) {
    for (const g of [...keys, ...HAND, ...GONE, ...SPECIAL, 'roll', 'dash']) {
      if (g === 'walk' || g === 'crouch' || g === 'block' || g === 'left' || g === 'right') continue;
      const seen = moves(press(bout(id), { g }), 900);
      assert.deepEqual(seen.filter((k) => FORBIDDEN.has(k) || (k.startsWith('shot:'))), [], `${id} · ${g}: ${seen}`);
    }
  }
});

test('THE LOCK: each special comes only from its motion on the dial, and only once the book gives it', () => {
  const by = (id, ways, g) => moves(press(thumb(bout(id), ways), { g }), 700)[0];
  for (const id of ['heqi', 'laojing-hetan']) {
    assert.equal(by(id, ['↓', '↘', '→'], 'light'), 'palmfire', `${id}: ↓↘→ + 拳 掌心火`);
    assert.equal(by(id, ['↓', '↘', '→'], 'hpunch'), 'palmfireH', `${id}: ↓↘→ + 重拳 the faster one`);
    assert.equal(by(id, ['→', '↓', '↘'], 'light'), 'rise', `${id}: →↓↘ + 拳 升龙`);
    assert.equal(by(id, ['→', '↓', '↘'], 'hpunch'), 'rise', `${id}: →↓↘ + 重拳 升龙`);
    assert.equal(by(id, ['↓', '↙', '←'], 'lkick'), 'spin', `${id}: ↓↙← + 腿 旋风腿`);
    assert.equal(by(id, ['↓', '↙', '←'], 'heavy'), 'spin', `${id}: ↓↙← + 重腿 旋风腿`);
    // the wrong button for the motion is the button
    assert.equal(by(id, ['↓', '↘', '→'], 'lkick'), 'lkick', `${id}: ↓↘→ + 腿 is a 腿`);
    assert.equal(by(id, ['↓', '↙', '←'], 'light'), 'light', `${id}: ↓↙← + 拳 is a 拳`);
  }
  // before 古六 the 掌心火's motion does nothing more than its button; 升龙 and 旋风腿 are his from the first bout
  assert.equal(by('xinmo-2', ['↓', '↘', '→'], 'light'), 'light', 'xinmo-2: no 掌心火 before 古六 — the plain 拳');
  assert.equal(by('xinmo-2', ['→', '↓', '↘'], 'light'), 'rise', 'xinmo-2: 升龙');
  assert.equal(by('xinmo-2', ['↓', '↙', '←'], 'lkick'), 'spin', 'xinmo-2: 旋风腿');
});

test('THE LOCK: his specials are exactly Ryu\'s three; no super, no 绝 of his, nothing of the removed hand in the rules or the list', async () => {
  assert.deepEqual(Object.keys(SPECIALS).sort(), ['palmfire', 'palmfireH', 'rise', 'spin']);
  assert.deepEqual(Object.keys(ART_FROM).filter((a) => GONE.includes(a)), []);
  assert.deepEqual(Object.keys(ME).filter((k) => GONE.includes(k) || k === 'last'), [], 'core ME: none of the removed moves');
  assert.deepEqual(MOVES.map((m) => m.k).filter((k) => GONE.includes(k) || k === 'super'), []);
  const core = await import('../scripts/games/fighter/core.js');
  assert.deepEqual(Object.keys(core).filter((k) => /super|ready/i.test(k)), [], 'no super gate in core: there is no super of his');
  // a full 气 and a last stand give him nothing new: no cut-in, no 绝
  const s = bout('laojing-hetan'); s.me.hp = 5;
  for (const g of ['light', 'hpunch', 'heavy', 'lkick']) {
    const seen = moves(press(thumb(s, ['↓', '↘', '→', '↓', '↘', '→']), { g }), 900);
    assert.ok(!seen.includes('super') && !(run(s, 10).supers > 0), `${g}: ${seen}`);
  }
  for (const kind of ['desk', 'touch']) for (const lang of ['zh', 'en']) {
    const all = F.moveLines(level('laojing-hetan'), lang, kind).join('\n');
    assert.doesNotMatch(all, lang === 'zh' ? /飞剑|符文|爆气|绝|土墙|冰锥|金刃|进退|技/ : /flying sword|talisman|MAX|super|earth wall|ice spike|metal blade/i, `${lang} ${kind}`);
    for (const id of LEVELS.keys()) {
      const h = LEVELS.get(id).hint?.[lang]?.[kind] ?? '';
      assert.doesNotMatch(h, /爆气|MAX|\bJ\b|\bU\b|\bI\b|\bH\b|技|飞剑|符文|土墙/, `${id} ${lang} ${kind}: the hint names a key he has not: ${h}`);
    }
  }
  // the help names the three by their motions, on the desk and on the phone alike
  for (const kind of ['desk', 'touch']) {
    const all = F.moveLines(level('heqi'), 'zh', kind).join('\n');
    for (const [w, m] of [['掌心火', '↓↘→'], ['升龙', '→↓↘'], ['旋风腿', '↓↙←']]) assert.ok(all.split('\n').some((l) => l.includes(w) && l.includes(m)), `${kind}: ${w} ${m}`);
  }
  const early = F.moveLines(level('xinmo-2'), 'zh', 'desk').join('\n'), late = F.moveLines(level('heqi'), 'zh', 'desk').join('\n');
  for (const w of ['升龙', '旋风腿', '扫堂腿']) assert.ok(early.includes(w), `before 古六: ${w}`);
  assert.ok(!early.includes('掌心火') && late.includes('掌心火') && late.includes('↓↘→'), '掌心火 from 古六, by its motion');
});

test('THE LOCK: the bot sends only the hand\'s presses — directions and the four buttons, a motion rolled before one — and its specials come out', () => {
  for (const id of ['xinmo-2', 'xinmo-3', 'heqi', 'laba-jiuceng']) {
    const sent = new Set(), made = new Set();
    for (let i = 1; i <= 3; i++) {
      let s = F.newGame(`bot-${i}`, 1, { levels: [level(id)] }), t = 0, pending = null, last = null;
      while (t < 120000 && s.live) {
        if (pending && t >= pending.at) {
          const a = pending.a;
          sent.add(a.g);
          if (a.motion) assert.ok(['light', 'lkick', 'hpunch', 'heavy'].includes(a.g) && a.motion.every((w) => ['f', 'b', 'd', 'df', 'db'].includes(w)), `${id}: ${JSON.stringify(a)}`);
          s = F.act(s, a).state ?? s; pending = null;
        } else if (!pending) { const a = bot(s, { lead: 200, t }); if (a) pending = { a, at: t + 200 + (a.motion?.length ?? 0) * 50 }; }
        const m = s.me.act; if (m && m.at !== last) { last = m.at; made.add(m.k); }
        s = F.tick(s, 10); t += 10;
      }
    }
    assert.deepEqual([...sent].filter((g) => !HAND.has(g)), [], `${id}: the bot pressed ${[...sent]}`);
    assert.deepEqual([...made].filter((k) => GONE.includes(k)), [], id);
    assert.ok([...made].some((k) => SPECIAL.has(k)), `${id}: a special came out of a motion (${[...made]})`);
    if (id === 'xinmo-2') assert.ok(!made.has('palmfire') && !made.has('palmfireH'), 'no 掌心火 before 古六');
  }
});

test('an old level that names the removed hand still loads and plays — its old buttons, moves and lines are ignored', () => {
  const old = level('heqi');
  old.me.buttons = { ...old.me.buttons, skill: { zh: '技', en: 'EX' }, super: { zh: '绝', en: 'SP' }, feijian: { zh: '剑', en: 'SW' }, fuwen: { zh: '符', en: 'TL' } };
  old.me.rules = { ...(old.me.rules ?? {}), tuqiang: { cd: 9000 }, feijian: { dmg: 9 } };
  old.moves = { ...(old.moves ?? {}), super: { zh: '两样', en: 'Two at Once' }, fuwen: { zh: '喷嚏符', en: 'Sneezing charm' }, rise: { zh: '升勾', en: 'Rising hook' } };
  old.lines = { ...(old.lines ?? {}), super: { zh: '两样！', en: 'Two!' }, fireHop: { zh: '跳', en: 'hop' }, bind: { zh: '阿嚏', en: 'achoo' }, max: { zh: '气', en: 'qi' } };
  const pad = F.padHtml(old, 'zh', 'touch');
  assert.ok(!/data-k="(skill|super|feijian|fuwen|fa)"/.test(pad), 'no old button on the pad');
  for (let i = 1; i <= 2; i++) {
    let s = F.newGame(`old-${i}`, 1, { levels: [old] }), t = 0, last = null;
    while (t < 90000 && s.live) {
      if (t % 230 === 0) for (const g of ['skill', 'super', 'fuwen', 'feijian', 'fa', 'max']) s = press(s, { g });
      if (t % 500 === 0) { const a = bot(s, { lead: 200, t }); if (a) s = F.act(s, a).state ?? s; }
      const m = s.me.act; if (m && m.at !== last) { last = m.at; assert.ok(!GONE.includes(m.k), m.k); }
      s = F.tick(s, 10); t += 10;
    }
    assert.ok(s.end, `old-${i}: the bout ends`);
  }
});

/* ── the mount ── */
test('the first-bout hint is one line, the first special he has, by its motion — never a key that is not there', () => {
  for (const [id, w] of [['xinmo-1', '→↓↘'], ['heqi', '↓↘→']]) for (const lang of ['zh', 'en']) for (const kind of ['desk', 'touch']) {
    const line = F.motionLine(level(id), lang, kind);
    assert.ok(line.includes(w), `${id} ${lang}: ${line}`);
    assert.ok(line.split(/\s+/).length <= 20 && !line.includes('\n'), line);
  }
});

test('every earth wall on the boards is the painting: hers goes through earthWall; his 土墙 and the 绝\'s are gone (2026-12-21)', async () => {
  const src = fs.readFileSync(new URL('../scripts/games/fighter/draw.js', import.meta.url), 'utf8');
  assert.match(src, /if \(s\.foeWall\) earthWall\(/, 'foeWall');
  for (const k of ['wall', 'earth']) assert.doesNotMatch(src, new RegExp(`(?<![\\w.])s\\.${k}\\b`), `s.${k}: his walls are gone`);
  const body = src.slice(src.indexOf('groundOver(ctx, s, calm);'), src.indexOf('for (const r of s.runes'));
  assert.doesNotMatch(body, /lineTo/, 'no wall drawn as a polygon beside earthWall');
});

/* EVERY BOUT IS A FIGHT (2026-12-21, Hanli after 护住围脖: 「刚刚, 打了格斗, 马小包血空了, 还不死」 · 「格斗游戏就是要打的, 不行就
   换一个, 或者就正常格斗也可以」): in every 格斗 level her bar emptied wins — never a bar at nothing while the bout goes on — and
   no level, the cut rows of the 旧版 too, is won by standing through her moves (`outlast`: 流云 · 复天 · 论二 · 封头 · 邹青松 · 老井
   and the two old cliff bouts, all fights since that day). A ring-out (北风's push, the slick of 迎剑 and 卢方) is a fight won at
   the edge. */
test('EVERY BOUT IS A FIGHT: her bar emptied wins every level; no level has `outlast`, and core knows no such bout', () => {
  const all = [...reg.games, ...reg.history].filter((g) => g.id === 'fighter').flatMap((g) => g.levels ?? []);
  assert.ok(all.length > LEVELS.size, 'the cut rows too');
  for (const l of all) {
    let s = F.newGame('ko', 1, { levels: [l] });
    // her bar at nothing each moment of the bout, a match's every round too, until it is decided
    for (let t = 0; t < 60000 && s.live && !s.won && !s.lost; t += 50) { if (!s.end) s.foe.bal = 0; s = F.tick(s, 50); }
    assert.equal(s.won, true, `${l.id}: her bar emptied and the bout not won (${s.end?.kind ?? 'still going'})`);
    assert.equal(l.outlast, undefined, `${l.id}: won by standing through`);
    assert.doesNotMatch(JSON.stringify([l.name, l.how, l.ready, l.won, l.lines, l.hint]), /撑过|撑到|[Ss]tand through|[Ll]ast .{0,12}moves/, `${l.id}: its words ask him to stand through`);
  }
  for (const f of ['fighter.js', 'fighter/core.js', 'fighter/draw.js']) assert.doesNotMatch(fs.readFileSync(new URL(`../scripts/games/${f}`, import.meta.url), 'utf8'), /outlast/i, f);
});
