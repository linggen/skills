// lingtian-gear.test.mjs — 灵宠 P3 part 4, 装备 / 法宝 (design-lingchong § 12, task Udzbn5Lpae; Hanli 2026-12-16 「灵宠可以有装备, 法宝」).
// Two pieces, one 饰 slot a beast: the 灵兽环 (抚触's first stroke of a sitting gives more 亲近) and the 铜铃 (精力 max one more). Sold by the
// 货郎. Worn from a beast's sheet (`wear`), taken off (`unwear`); one beast at a time — putting it on another moves it. A worn piece stays
// counted in the bag; the record holds a reference (wornAll, the one reader; petAt, the one place its lift is read). The 法宝 slot shows from
// 结丹 (its line before). The night facts say a new piece once. A save with no gear plays exactly as before (the golden).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { look as lookAll, trade, VERBS } from '../scripts/rules.mjs';
import { GEAR_LIFTS, lingtianBrief, petsWear } from '../scripts/rules/lingtian.mjs';
import { slotsUsed } from '../scripts/rules/pouch.mjs';
import { fieldHtml } from '../scripts/lingtian.js';
import { newState } from '../scripts/state.mjs';
import { TO_OPEN, walk } from './prologue.mjs';
import { golden, withoutNew, GOLDEN_NEW } from './lingtian-golden.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian;
const START = new Date(2026, 9, 25, 9, 0); // 9 local: past the night's dawn
const HOUR = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR);
const COLLAR = 'lingshou-huan', BELL = 'tongling';
const call = (s, args, now = START) => VERBS.lingtian(s, content, { now, quests: [] }, args);
const must = (s, args, now = START) => {
  const out = call(s, args, now);
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  return out;
};
const refused = (s, args, now = START) => {
  const out = call(s, args, now);
  assert.equal(out.result.ok, false, JSON.stringify(out.result));
  assert.equal(out.state, null, 'a refusal writes nothing');
  return out.result;
};
/* A save at 练气九层 with the field open, the 狰 and 夫诸 tamed, the pieces in `bag`. */
function at(bag = {}, cast = ['zheng', 'fuzhu'], extra = {}) {
  return {
    world: content.world.id, name: 'test', lang: 'zh', tier: content.ladder.tiers[0].id, step: 9, stamina: 50, stamina_at: START.toISOString(),
    done_scenes: [T.after], cast, bag: { ...bag },
    lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket: { 'luobo:0': 4 }, mastery: {}, sown: (T.story_seeds?.sources ?? []).map(r => r.herb), zheng: { exp: 0, yaodan: 0, tired_until: null }, ...extra },
  };
}
const look = (s, now = START) => call(s, { action: 'look' }, now).result.lingtian;
const bagBeast = (lt, id) => lt.bag.beasts.find(b => b.id === id);
const wordsN = (lang, text) => (lang === 'en' ? text.split(/\s+/).length : [...text].length);

test('data: two pieces, one table keyed by item id — kind `lingchong` (never his gear or hers), a slot of the table, a lift of the closed set', () => {
  const pieces = T.gear.pieces;
  assert.deepEqual(Object.keys(pieces).sort(), [COLLAR, BELL].sort());
  assert.deepEqual(T.gear.slots.map(s => [s.id, s.realm]), [['shi', 0], ['fabao', 2]], '饰 from the start; 法宝 from 结丹');
  for (const [id, row] of Object.entries(pieces)) {
    const item = content.items.items.find(i => i.id === id);
    assert.equal(item?.kind, 'lingchong', id);
    assert.equal(item.pin, undefined, `${id}: no 品, no fight points`);
    assert.ok(!item.effect || !Object.keys(item.effect).length, `${id}: no effect of his — the lift is the field's table`);
    assert.ok(T.gear.slots.some(s => s.id === row.slot), `${id}: slot`);
    assert.ok(GEAR_LIFTS.includes(row.lift), `${id}: lift ${row.lift}`);
    assert.deepEqual(Object.keys(row).sort(), ['lift', 'slot'], `${id}: no number written by hand`);
    assert.ok(fs.existsSync(path.join(ROOT, 'worlds/jiuding', item.art)), `${id}: ${item.art}`);
  }
  assert.deepEqual([pieces[COLLAR].lift, pieces[BELL].lift], ['bond', 'jingli']);
  // no 法宝 exists yet: no piece names that slot
  assert.ok(!Object.values(pieces).some(r => r.slot === 'fabao'));
});

test('numbers: the lifts and the prices are the balance tool\'s — one 亲近, one 精力; the price class `lingchong` in minutes of income', () => {
  const K = content.balance.master.lingtian.pet.gear;
  assert.deepEqual(T.zheng.gear, { bond: K.bond, jingli: K.jingli });
  assert.deepEqual(T.zheng.gear, { bond: 1, jingli: 1 }, 'small lifts only');
  const minutes = content.balance.master.economy.prices.lingchong;
  for (const id of [COLLAR, BELL]) {
    const item = content.items.items.find(i => i.id === id), row = content.balance.prices[id];
    assert.equal(item.level, 1, `${id}: priced at 练气一层's income`);
    assert.equal(row.buy, Math.max(1, Math.round(minutes * content.balance.master.economy.income.first)), id);
    assert.equal(item.buy, row.buy);
    assert.ok(row.sell > 0 && row.sell < row.buy);
  }
});

test('the 货郎 sells both every visit (his `goods`, not the turning `odd`); one a purchase, into the bag', () => {
  process.env.LINGJING_STAMINA_LIMIT ??= '1';
  const HIS = new Date('2026-10-16T10:00:00'), on = { now: HIS, quests: [] }; // his day (tests/visiting.test.mjs)
  const s = { ...walk(newState(content, 'zh', START), TO_OPEN, content, START), place: 'yanwu', wealth: 500, stamina: 100, stamina_at: HIS.toISOString() };
  const shelf = lookAll(s, content, on).place.shelf.map(i => i.id);
  assert.ok(shelf.includes(COLLAR) && shelf.includes(BELL), shelf.join());
  const r = trade(s, content, on, { action: 'buy', id: BELL });
  assert.equal(r.result.ok, true, JSON.stringify(r.result));
  assert.equal(r.state.bag[BELL], 1);
  assert.equal(r.state.wealth, 500 - content.balance.prices[BELL].buy);
  const again = trade(r.state, content, on, { action: 'buy', id: BELL });
  assert.equal(again.state.bag[BELL], 2, 'another, for another beast');
  // he cannot use it on himself: it is worn by a beast, in the field
  assert.equal(trade(r.state, content, on, { action: 'use', id: BELL }).result.ok, false);
});

test('the 铜铃: worn, its 精力 max is one more (after 懒\'s lift); taken off, back to the table\'s', () => {
  const s0 = at({ [BELL]: 1 });
  assert.equal(look(s0).zheng.energy.max, T.zheng.jingli.max);
  const r = must(s0, { action: 'wear', piece: BELL });
  assert.equal(r.result.say, '狰戴上了铜铃。');
  assert.equal(r.result.lingtian.zheng.energy.max, T.zheng.jingli.max + 1);
  assert.equal(r.result.lingtian.zheng.energy.n, T.zheng.jingli.max + 1, 'never spent: full');
  assert.deepEqual(r.result.lingtian.zheng.gear.lift, { bond: 0, jingli: 1 });
  assert.deepEqual(r.state.bag, { [BELL]: 1 }, 'the bag still holds it');
  assert.deepEqual(Object.keys(r.state.lingtian.zheng.gear), ['shi']);
  assert.equal(r.state.lingtian.zheng.gear.shi.id, BELL);
  // a sleep wakes it at the lifted full; taken off, 精力 is clamped to the table's
  const tired = must(r.state, { action: 'walk' }).state;
  const off = must(tired, { action: 'unwear' });
  assert.equal(off.result.lingtian.zheng.energy.max, T.zheng.jingli.max);
  assert.ok(off.result.lingtian.zheng.energy.n <= T.zheng.jingli.max);
  assert.equal('gear' in off.state.lingtian.zheng, false, 'nothing worn: no key');
  assert.deepEqual(off.state.bag, { [BELL]: 1 });
  // 懒 (a lazy beast wakes with ×1.2): the bell is added after it
  const c = structuredClone(content);
  c.creatures.creatures.find(x => x.id === 'zheng').lingchong.nature = 'lan';
  const lazy = VERBS.lingtian(r.state, c, { now: START, quests: [] }, { action: 'look' }).result.lingtian.zheng;
  assert.equal(lazy.energy.max, Math.round(T.zheng.jingli.max * T.zheng.nature.lift) + 1);
});

test('the 灵兽环: the first stroke of a sitting gives one more 亲近; the rest of the sitting as before', () => {
  const plain = must(at(), { action: 'pet' });
  const worn = must(must(at({ [COLLAR]: 1 }), { action: 'wear', piece: COLLAR }).state, { action: 'pet' });
  assert.equal(worn.result.petted.bond, plain.result.petted.bond + T.zheng.gear.bond);
  assert.equal(worn.state.lingtian.zheng.bond, plain.state.lingtian.zheng.bond + 1);
  const second = must(worn.state, { action: 'pet' });
  assert.equal(second.result.petted.bond, 0, 'only the sitting\'s first stroke gives 亲近');
  assert.equal(must(worn.state, { action: 'pet' }, hours(2)).result.petted.bond, 2, 'a new sitting: again');
});

test('one beast at a time: putting the only collar on another moves it; two collars, both wear one', () => {
  const s1 = must(at({ [COLLAR]: 1 }), { action: 'wear', piece: COLLAR }).state;
  const moved = must(s1, { action: 'wear', piece: COLLAR, beast: 'fuzhu' });
  assert.equal(moved.result.say, '灵兽环从狰身上取下，给夫诸戴上了。');
  assert.deepEqual(moved.result.wore, { beast: 'fuzhu', piece: COLLAR, slot: 'shi', from: 'zheng', off: null });
  assert.equal('gear' in moved.state.lingtian.zheng, false);
  assert.equal(moved.state.lingtian.pets.fuzhu.gear.shi.id, COLLAR);
  const lt = moved.result.lingtian;
  assert.equal(lt.zheng.gear.slots[0].piece, null);
  assert.equal(bagBeast(lt, 'fuzhu').gear.slots[0].piece.id, COLLAR);
  assert.deepEqual(lt.pieces.map(p => [p.id, p.held, p.free, p.on.map(o => o.id)]), [[COLLAR, 1, 0, ['fuzhu']]]);
  // two: each beast keeps its own
  const two = must(must(at({ [COLLAR]: 2 }), { action: 'wear', piece: COLLAR }).state, { action: 'wear', piece: COLLAR, beast: 'fuzhu' });
  assert.equal(two.result.wore.from, null);
  assert.equal(two.state.lingtian.zheng.gear.shi.id, COLLAR);
  assert.equal(two.state.lingtian.pets.fuzhu.gear.shi.id, COLLAR);
  assert.deepEqual(two.result.lingtian.pieces[0].on.map(o => o.id), ['zheng', 'fuzhu']);
  // a piece in the slot comes off when another goes on (it stays in the bag)
  const swap = must(must(at({ [COLLAR]: 1, [BELL]: 1 }), { action: 'wear', piece: COLLAR }).state, { action: 'wear', piece: BELL });
  assert.equal(swap.result.wore.off, COLLAR);
  assert.equal(swap.state.lingtian.zheng.gear.shi.id, BELL);
  assert.deepEqual(swap.state.bag, { [COLLAR]: 1, [BELL]: 1 });
});

test('`--from` (the picker\'s 「X戴着」 row) moves the piece off that beast, even while a free copy waits in the bag', () => {
  const s1 = must(at({ [COLLAR]: 2 }), { action: 'wear', piece: COLLAR, beast: 'zheng' }).state;
  const out = must(s1, { action: 'wear', piece: COLLAR, beast: 'fuzhu', from: 'zheng' });
  assert.equal(out.result.wore.from, 'zheng');
  const lt = look(out.state);
  assert.equal(lt.zheng.gear.slots.find(x => x.id === 'shi').piece, null, 'off the 狰');
  assert.equal(lt.pieces.find(p => p.id === COLLAR).free, 1, 'the free copy still waits');
  assert.equal(must(s1, { action: 'wear', piece: COLLAR, beast: 'fuzhu' }).result.wore.from, null, 'no --from: the free copy goes on');
});

test('a choice, not work: no 体力, no 精力, while it sleeps too; it counts as his coming', () => {
  const asleep = must(at({ [BELL]: 1 }), { action: 'cultivate' }).state; // all its 精力, then it sleeps
  assert.equal(look(asleep).zheng.asleep, true);
  const r = must(asleep, { action: 'wear', piece: BELL }, hours(0.5));
  assert.equal(r.state.stamina, asleep.stamina, 'no 体力');
  assert.equal(r.state.lingtian.zheng.energy, asleep.lingtian.zheng.energy, 'no 精力');
  assert.equal(r.state.lingtian.last_act, hours(0.5).toISOString());
  must(r.state, { action: 'unwear' }, hours(0.6));
});

test('refusals, each in the rules\' words and writing nothing', () => {
  assert.equal(refused(at(), { action: 'wear', piece: 'luobo' }).refused, 'not-gear');
  assert.equal(refused(at(), { action: 'wear', piece: BELL }).refused, 'no-piece');
  assert.equal(refused(at({ [BELL]: 1 }), { action: 'wear', piece: BELL, beast: 'paoxiao' }).refused, 'not-tamed');
  const s = must(at({ [BELL]: 1 }), { action: 'wear', piece: BELL }).state;
  assert.equal(refused(s, { action: 'wear', piece: BELL }).refused, 'already-worn');
  assert.equal(refused(at(), { action: 'unwear' }).refused, 'not-worn');
  assert.equal(refused(at(), { action: 'unwear', slot: 'hat' }).refused, 'no-slot');
  assert.equal(refused(at(), { action: 'unwear', slot: 'fabao' }).refused, 'not-worn');
  // a piece of the 法宝 slot before the beast's 结丹 (no 法宝 exists yet: a table with one shows the refusal)
  const c = structuredClone(content);
  c.lingtian.gear.pieces[BELL] = { slot: 'fabao', lift: 'jingli' };
  const out = VERBS.lingtian(at({ [BELL]: 1 }), c, { now: START, quests: [] }, { action: 'wear', piece: BELL });
  assert.deepEqual([out.result.ok, out.result.refused, out.state], [false, 'slot-shut', null]);
});

test('a reference counts only while the bag holds the piece: sold elsewhere, it simply comes off (the first beasts keep theirs)', () => {
  const s = must(must(at({ [COLLAR]: 2 }), { action: 'wear', piece: COLLAR }).state, { action: 'wear', piece: COLLAR, beast: 'fuzhu' }).state;
  const one = { ...s, bag: { [COLLAR]: 1 } };
  const lt = look(one);
  assert.equal(lt.zheng.gear.slots[0].piece.id, COLLAR, 'the 狰, first, keeps it');
  assert.equal(bagBeast(lt, 'fuzhu').gear.slots[0].piece, null);
  const none = look({ ...s, bag: {} });
  assert.equal(none.zheng.gear.slots[0].piece, null);
  assert.equal('pieces' in none, false);
  // an unknown id, or one in the wrong slot, is no piece
  const odd = look(at({ luobo: 1 }, ['zheng', 'fuzhu'], { zheng: { exp: 0, yaodan: 0, tired_until: null, gear: { shi: { id: 'luobo', at: null }, fabao: { id: BELL, at: null } } } }));
  assert.deepEqual(odd.zheng.gear.slots.map(x => x.piece), [null, null]);
  assert.equal(odd.zheng.energy.max, T.zheng.jingli.max);
});

test('a worn piece is on the beast, not in the 储物袋 (as his own gear, Hanli 11-03): it takes no slot; a spare copy does', () => {
  const s0 = at({ [BELL]: 2, 'qi-pill': 3 });
  assert.equal(slotsUsed(content, s0), 2, 'two bells held, none worn: a slot');
  const s1 = must(s0, { action: 'wear', piece: BELL, beast: 'zheng' }).state;
  assert.equal(petsWear(content, s1, BELL), 1);
  assert.equal(slotsUsed(content, s1), 2, 'one worn, one spare: still a slot');
  const s2 = must(s1, { action: 'wear', piece: BELL, beast: 'fuzhu' }).state;
  assert.equal(petsWear(content, s2, BELL), 2);
  assert.equal(slotsUsed(content, s2), 1, 'both worn: only the pills');
  assert.equal(petsWear(content, s2, 'qi-pill'), 0, 'any other thing: 0');
});

test('sold while worn, the piece is off for good: a bell bought later is a free one, never worn again unasked; 丢 is refused while worn', () => {
  process.env.LINGJING_STAMINA_LIMIT ??= '1';
  const HIS = new Date('2026-10-16T10:00:00'), on = { now: HIS, quests: [] }; // the 货郎's day (tests/visiting.test.mjs)
  const base = walk(newState(content, 'zh', START), TO_OPEN, content, START);
  const s = { ...at({}, ['zheng']), ...base, place: 'yanwu', wealth: 500, stamina: 100, stamina_at: HIS.toISOString(), done_scenes: [...(base.done_scenes ?? []), T.after], cast: ['zheng'], lingtian: at().lingtian };
  const worn = must(trade(s, content, on, { action: 'buy', id: BELL }).state, { action: 'wear', piece: BELL }, HIS).state;
  assert.equal(look(worn, HIS).zheng.gear.slots[0].piece.id, BELL);
  assert.equal(VERBS.bag(worn, content, on, { action: 'toss', id: BELL }).result.refused, 'worn', '丢: take it off first');
  const sold = trade({ ...worn, place: 'zhishi' }, content, on, { action: 'sell', id: BELL });
  assert.equal(sold.result.ok, true, JSON.stringify(sold.result));
  assert.equal(sold.state.lingtian.zheng.gear, undefined, 'the reference is dropped with the copy');
  const again = trade({ ...sold.state, place: 'yanwu' }, content, on, { action: 'buy', id: BELL });
  assert.equal(again.result.ok, true, JSON.stringify(again.result));
  const lt = look(again.state, HIS);
  assert.equal(lt.zheng.gear.slots[0].piece, null, 'the 狰 wears nothing');
  assert.equal(lt.zheng.energy.max, look(s, HIS).zheng.energy.max, 'no lift');
  assert.deepEqual(lt.pieces.map(p => [p.id, p.free, p.on.length]), [[BELL, 1, 0]], 'the new bell is free in the picker');
});

test('the 法宝 slot: shut with its line below the beast\'s 结丹; open and empty from it', () => {
  const lt = look(at());
  assert.deepEqual(lt.zheng.gear.slots.map(s => [s.id, s.name, s.open, s.shut]), [['shi', '饰', true, null], ['fabao', '法宝', false, '结丹后可佩法宝']]);
  assert.equal(bagBeast(lt, 'fuzhu').gear.slots[1].shut, '结丹后可佩法宝');
  // 结丹: him at 结丹, the 狰 grown past two realm lines
  const tiers = content.ladder.tiers, jd = tiers.findIndex((t, k) => k === 2);
  const high = { ...at(), tier: tiers[jd].id, step: 1, lingtian: { ...at().lingtian, zheng: { exp: 10 ** 7, yaodan: 2, tired_until: null } } };
  const z = look(high).zheng;
  assert.equal(z.realm, 2, z.layer);
  assert.deepEqual(z.gear.slots[1], { id: 'fabao', name: '法宝', open: true, shut: null, piece: null });
  assert.equal(look({ ...high, lang: 'en' }).zheng.gear.slots[1].name, 'Treasure');
});

test('the night: a piece put on is said once in her facts (before the bag\'s line), never a night of its own', () => {
  const s = must(at({ [COLLAR]: 1 }), { action: 'wear', piece: COLLAR, beast: 'fuzhu' }, hours(1)).state;
  const night = look(s, hours(24)).night;
  assert.ok(night);
  assert.deepEqual(night.facts.slice(-2), ['夫诸新戴了灵兽环。', '灵兽袋里还有夫诸。']);
  assert.equal(night.says.some(x => x.includes('灵兽环')), false, 'a fact for her, not the card\'s');
  assert.equal(look({ ...s, lang: 'en' }, hours(24)).night.facts.at(-2), 'The fuzhu wears a new Beast collar.');
  // only the first dawn after it went on says it: the next night's card says nothing of it, with a move between or none (`told`/`look` move nothing)
  const next = must(s, { action: 'pet' }, hours(25)).state;
  assert.equal(look(next, hours(48)).night.facts.some(x => x.includes('灵兽环')), false);
  const told = must(s, { action: 'told' }, hours(24)).state;
  assert.equal(look(told, hours(48)).night?.facts?.some(x => x.includes('灵兽环')) ?? false, false, 'never said twice');
  // a night with nothing else is still no night: the gear line never makes `any`
  assert.equal(look(s, hours(24)).night.any, night.any);
});

test('Look for 银月: the 狰\'s and each bag beast\'s `gear` say what it wears; `pieces` only while he holds one', () => {
  assert.equal('pieces' in look(at()), false);
  const s = must(at({ [BELL]: 1, [COLLAR]: 1 }), { action: 'wear', piece: BELL }).state;
  const lt = lingtianBrief(content, s, START, []);
  assert.equal(lt.zheng.gear.slots[0].piece.name, '铜铃');
  assert.deepEqual(lt.zheng.gear.slots[0].piece.lift, { jingli: 1 });
  assert.deepEqual(lt.pieces.map(p => [p.id, p.free]).sort(), [[BELL, 0], [COLLAR, 1]].sort());
  // the whole game's Look carries this brief as its `lingtian` (rules/look.mjs): what 银月 and Ling read
  assert.match(fs.readFileSync(path.join(ROOT, 'scripts/rules/look.mjs'), 'utf8'), /lingtian: f[\s\S]{0,40}lingtianBrief\(content, state/);
});

test('a save with no gear plays exactly as before: the golden, its saves equal and its Looks equal but for GOLDEN_NEW — and the same with pieces held, never worn', () => {
  const GOLDEN = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/lingtian-zheng-golden.json'), 'utf8'));
  assert.deepEqual(GOLDEN_NEW, { beast: ['gear'], look: ['pieces'], stage: ['frames'], next: ['into', 'size'], trained: ['of', 'does', 'mark', 'taught'] });
  const plain = golden(content);
  assert.deepEqual(withoutNew(plain), GOLDEN);
  const held = golden(content, { held: { [COLLAR]: 1, [BELL]: 1 } });
  assert.deepEqual(withoutNew(held), GOLDEN, 'pieces in the bag change nothing until one is worn');
  for (const g of [plain, held]) {
    for (const lang of ['zh', 'en']) {
      for (const step of g[lang].steps) {
        if (step.lingtian) assert.equal('gear' in (step.lingtian.zheng ?? {}), false, 'no `gear` written into a record');
        const z = step.result.lingtian?.zheng;
        if (z) assert.equal(z.gear.slots[0].piece, null);
      }
    }
  }
});

test('the lock: what a beast wears is decided by wornAll, and turned into a lift by petAt alone (liftOf has one caller)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/rules/lingtian.mjs'), 'utf8');
  const code = src.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  assert.equal([...code.matchAll(/\bliftOf\(/g)].length, 2, 'its definition and petAt');
  assert.match(code, /function petAt[\s\S]*?liftOf\(z, t, worn\)/);
  // a record's `gear` is read in wornAll alone (and carried by petRec, set by withGearRec); every other `.gear` is the tables' or petAt's read
  const lines = code.split('\n').filter(l => /\.gear\b/.test(l));
  const ok = /\bt\.gear\?\.|\bz\.gear\?\.|recIn\(t, field, id\)\?\.gear \?\? \{\}|have\.gear|before\.gear\.lift/;
  for (const l of lines) assert.match(l, ok, l.trim());
  assert.equal(lines.filter(l => /recIn\(t, field, id\)\?\.gear/.test(l)).length, 1);
});

test('the words: zh and en, one glanceable line each (≤ 20 words), said of a beast by name', () => {
  for (const lang of ['zh', 'en']) {
    for (const key of ['not_gear', 'no_piece', 'already_worn', 'slot_shut', 'no_slot', 'not_worn', 'wore', 'wore_moved', 'unwore', 'night_gear']) {
      const text = T.words[lang][key];
      assert.ok(text, `${lang}.${key}`);
      const filled = text.replace('{beast}', '夫诸').replace('{Beast}', 'The fuzhu').replace('{name}', lang === 'en' ? 'Beast collar' : '灵兽环').replace('{from}', lang === 'en' ? 'the zheng' : '狰');
      assert.ok(wordsN(lang, filled) <= 20, `${lang}.${key}: ${filled}`);
    }
    for (const s of T.gear.slots) assert.ok(s.name[lang] && (!s.shut || wordsN(lang, s.shut[lang]) <= 20));
  }
});

// the page half
const ctxOf = (lt, lang = 'zh') => ({ look: { lingtian: lt, wealth: 0 }, lang, artBase: '../worlds/jiuding/' });

test('the page: a beast\'s sheet shows its slots — the 饰 with what it wears and 取下, or 戴上 when he holds a piece; the 法宝 line before 结丹', () => {
  const none = fieldHtml(ctxOf(look(at())), { sheet: { kind: 'zheng' } });
  assert.match(none, /饰/);
  assert.match(none, /结丹后可佩法宝/);
  assert.doesNotMatch(none, /data-lt-wear=|data-lt-unwear/, 'nothing to put on, nothing to take off');
  const s = at({ [BELL]: 1, [COLLAR]: 1 });
  const lt = look(s);
  const open = fieldHtml(ctxOf(lt), { sheet: { kind: 'zheng' } });
  assert.match(open, /data-lt-gear="shi"/, '戴上 opens the picker');
  const picker = fieldHtml(ctxOf(lt), { sheet: { kind: 'zheng', gear: 'shi' } });
  assert.deepEqual([...picker.matchAll(/data-lt-wear="([^"]+)"/g)].map(m => m[1]).sort(), [BELL, COLLAR].sort());
  const worn = must(s, { action: 'wear', piece: BELL }).result.lingtian;
  const sheet = fieldHtml(ctxOf(worn), { sheet: { kind: 'zheng' } });
  assert.match(sheet, /铜铃/);
  assert.match(sheet, /data-lt-unwear="shi"/);
  // the other beast's picker names who wears the bell (picking it moves it)
  const other = fieldHtml(ctxOf(worn), { sheet: { kind: 'zheng', id: 'fuzhu', gear: 'shi' } });
  assert.match(other, /data-lt-wear="tongling" data-lt-from="zheng"/);
  assert.match(other, /狰戴着/);
  const en = fieldHtml(ctxOf(look({ ...s, lang: 'en' }), 'en'), { sheet: { kind: 'zheng' } });
  assert.match(en, /A treasure, from Core Formation/);
});
