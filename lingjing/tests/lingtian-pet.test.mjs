// 灵宠 — the 狰 raised (design-lingchong § 1–3, task oFVliXHTqI; Hanli 2026-12-16 「灵兽和人一样, 有灵根, 一般是单一灵根. 不能喂其他属性灵草」,
// 「灵宠需要玩家有一些交互, 比如喂食, walk, 抚触, 训练, 睡觉, 修行等」). Its 灵根 decides what it eats (its root's herbs, and its treat, the 萝卜
// that tamed it); 精力 is what it can do before it sleeps; 心情 rests at calm and drifts back to it; 体魄 and 亲近 grow and never fall.
// Every derived read is rules/lingtian.mjs zhengAt's, from stored stamps: no timer, no countdown, nothing lost by being away (design.md § Never).
// And the 五行 seals are gone: no reader of them is left (the last test).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { storySources, zhengAt, zhengDeal, zhengNow } from '../scripts/rules/lingtian.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian, Z = T.zheng;
const START = new Date(2026, 9, 25, 9, 0); // 9 local: past the night's dawn
const HOUR = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR);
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
function playedTo(scene) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const past = playedTo('wm-chaifang');
/* A save at 练气九层 with the 狰 holding `zheng` (merged on a fresh one) and a basket. */
const at = (zheng = {}, basket = {}, lang = 'zh') => ({
  ...past, lang, tier: content.ladder.tiers[0].id, step: 9, stamina: 50, stamina_at: START.toISOString(),
  lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket, mastery: {}, sown: storySources(content).map(r => r.herb), zheng: { exp: 0, yaodan: 0, tired_until: null, ...zheng } },
});
const zOf = (s, now = START) => zhengNow(content, s, now);
const wx = id => content.items.items.find(i => i.id === id)?.field?.wx;
/* The 狰's 灵根 and treat: its creatures.json row's `root` (as the 五行 is written) and `likes`. */
const ZROW = content.creatures.creatures.find(c => c.id === Z.beast);
const ZROOT = { metal: '金', wood: '木', water: '水', fire: '火', earth: '土' }[ZROW.root], FAV = ZROW.likes;

test('its 灵根 is data, one 五行, the same as its card\'s element; the treat is the 萝卜 that tamed it', () => {
  const card = content.cards.cards.find(c => c.id === 'zheng'), EL = { 金: 'metal', 木: 'wood', 水: 'water', 火: 'fire', 土: 'earth' };
  assert.equal(ZROOT, '火');
  assert.equal(EL[ZROOT], card.element, 'creatures.json zheng.root and cards.json zheng.element agree');
  assert.equal(Z.root, undefined, 'its root is its creatures.json row\'s, written once (rules/lingtian.mjs tableFor)');
  for (const st of Z.stages) assert.equal(content.cards.cards.find(c => c.id === st.card).element, card.element, `${st.card}: one root at every stage`);
  assert.equal(FAV, 'luobo');
  assert.notEqual(wx('luobo'), ZROOT, 'the treat is not of its root — the exception is the treat\'s, nowhere else');
  assert.deepEqual(zOf(at()).root, { wx: '火', el: 'fire' });
});

test('feeding refuses a herb of another root, with the table\'s word, and takes the 萝卜 (its treat) and herbs of its root', () => {
  const s = at({}, { 'jiucai:0': 2, 'luobo:0': 1, 'aicao:0': 1 });
  assert.equal(wx('jiucai'), '木');
  const no = refused(s, { action: 'feed', id: 'jiucai' });
  assert.equal(no.refused, 'not-root');
  assert.equal(no.say, '它只认火属性的灵草。');
  assert.equal(refused({ ...s, lang: 'en' }, { action: 'feed', id: 'jiucai' }).say, 'It eats only fire herbs.');
  for (const other of content.items.items.filter(i => i.field && i.field.wx !== ZROOT && i.id !== FAV)) {
    assert.equal(refused(at({}, { [`${other.id}:0`]: 1 }), { action: 'feed', id: other.id }).refused, 'not-root', other.id);
  }
  const treat = must(s, { action: 'feed', id: 'luobo' });
  assert.equal(treat.result.fed.treat, true);
  const root = must(s, { action: 'feed', id: 'aicao' });
  assert.equal(wx('aicao'), '火');
  assert.equal(root.result.fed.treat, undefined);
  assert.ok(root.result.fed.exp >= treat.result.fed.exp, 'a root herb of the same 层 is worth more than the treat');
  // Look marks the basket the same way
  const basket = call(s, {}).result.lingtian.basket;
  assert.deepEqual(basket.filter(b => b.eats).map(b => b.id).sort(), ['aicao', 'luobo']);
  assert.equal(basket.find(b => b.id === 'jiucai').exp, null, 'no exp shown for what it will not eat');
  assert.equal(basket.find(b => b.id === 'luobo').treat, true);
});

test('抚触: 心情 up, 亲近 for the first stroke of a sitting, no 精力, no 体力; a few a sitting, then it runs off; a new sitting later', () => {
  const s = at();
  let x = s;
  for (let k = 0; k < Z.pet.per_sitting; k += 1) {
    const out = must(x, { action: 'pet' });
    assert.equal(out.state.stamina, s.stamina, 'no 体力');
    x = out.state;
  }
  const z = zOf(x);
  assert.equal(z.mood.n, Math.min(Z.mood.max, Z.mood.calm + Z.pet.per_sitting * Z.mood.pet));
  assert.equal(z.bond, Z.bond.sitting, 'one 亲近 a sitting, not a stroke');
  assert.equal(z.energy.n, Z.jingli.max, 'no 精力');
  assert.equal(z.pet_left, 0);
  const enough = refused(x, { action: 'pet' });
  assert.deepEqual([enough.refused, enough.say], ['petted', T.words.zh.pet_enough]);
  // a sitting later (the hourly player's next visit) it lets him again
  const later = hours(Z.pet.sitting_hours);
  assert.equal(zOf(x, later).pet_left, Z.pet.per_sitting);
  assert.equal(zhengNow(content, must(x, { action: 'pet' }, later).state, later).bond, 2 * Z.bond.sitting);
});

test('散步: one 精力 — 体魄 and 心情 up, no 体力', () => {
  const out = must(at(), { action: 'walk' });
  const z = out.result.lingtian.zheng;
  assert.deepEqual([z.energy.n, z.body.n, z.mood.n], [Z.jingli.max - 1, Z.body.walk, Z.mood.calm + Z.mood.walk]);
  assert.equal(out.state.stamina, 50);
  assert.equal(out.result.say, T.words.zh.walked);
});

test('修行: all its 精力 into 修为, × 心情 — then it sleeps, refuses with a word, and wakes refilled by the clock alone', () => {
  const calm = must(at(), { action: 'cultivate' });
  const per = Z.cultivate.per_jingli, e = Z.jingli.max;
  assert.equal(calm.result.cultivated.exp, Math.round(e * per), 'at calm: × 1');
  assert.equal(calm.result.cultivated.jingli, e);
  assert.equal(calm.result.slept, true);
  assert.equal(calm.state.stamina, 50, 'no 体力');
  const z = calm.result.lingtian.zheng;
  assert.deepEqual([z.asleep, z.exp], [true, calm.result.cultivated.exp]);
  // happy: the top 心情 gives `mood.bonus` more
  const happy = must(at({ mood: Z.mood.max, mood_at: START.toISOString() }), { action: 'cultivate' });
  assert.equal(happy.result.cultivated.exp, Math.round(e * per * (1 + Z.mood.bonus)));
  // asleep: every verb with it waits, with a word and no time; the field still works
  const slept = { ...calm.state, bag: { 'yaodan-1': 1 }, lingtian: { ...calm.state.lingtian, basket: { 'aicao:0': 1 } } };
  for (const args of [{ action: 'feed', id: 'aicao' }, { action: 'pet' }, { action: 'walk' }, { action: 'cultivate' }, { action: 'sleep' }, { action: 'feed', yaodan: true }]) {
    const r = refused(slept, args, hours(1));
    assert.deepEqual([r.refused, r.say], ['asleep', T.words.zh.zheng_asleep], JSON.stringify(args));
    assert.doesNotMatch(r.say, /\d/, 'no number, no time');
  }
  // it wakes by the clock: a read, nothing written
  const awake = zhengNow(content, slept, hours(Z.jingli.sleep_hours));
  assert.deepEqual([awake.asleep, awake.energy.n], [false, Z.jingli.max]);
  assert.equal(zhengNow(content, slept, hours(Z.jingli.sleep_hours - 0.01)).asleep, true);
  must(slept, { action: 'walk' }, hours(Z.jingli.sleep_hours));
});

test('睡觉: it lies down when he says, and wakes full; refused when it is not tired', () => {
  const full = refused(at(), { action: 'sleep' });
  assert.deepEqual([full.refused, full.say], ['not-sleepy', T.words.zh.not_sleepy]);
  const walked = must(at(), { action: 'walk' }).state;
  const out = must(walked, { action: 'sleep' }, hours(0.5));
  assert.equal(out.result.lingtian.zheng.asleep, true);
  assert.equal(zhengNow(content, out.state, hours(0.5 + Z.jingli.sleep_hours)).energy.n, Z.jingli.max);
});

test('精力 runs out: the meal or walk that spends the last lays it down (its say tells so); a night\'s dawn refills what was left', () => {
  const basket = { 'aicao:0': 20 };
  const last = must(at({ energy: 1, energy_at: START.toISOString() }, basket), { action: 'feed', id: 'aicao', n: 5 });
  assert.equal(last.result.fed.n, 1, 'cut to the 精力 it had');
  assert.equal(last.result.slept, true);
  assert.ok(last.result.say.endsWith(T.words.zh.fell_asleep), last.result.say);
  // spent some at 20:00, left awake: by the next morning's dawn it is full again — a read
  const eve = new Date(2026, 9, 25, 20, 0), morn = new Date(2026, 9, 26, T.night.dawn_hour, 0);
  const s = must(at({}, basket), { action: 'walk' }, eve).state;
  assert.equal(zhengNow(content, s, new Date(eve.getTime() + HOUR)).energy.n, Z.jingli.max - 1);
  assert.equal(zhengNow(content, s, new Date(morn.getTime() - 60_000)).energy.n, Z.jingli.max - 1);
  assert.equal(zhengNow(content, s, morn).energy.n, Z.jingli.max);
});

test('心情 drifts back to calm from above and from below, and absence never sets it under calm', () => {
  const up = at({ mood: Z.mood.max, mood_at: START.toISOString() });
  const down = at({ mood: 0, mood_at: START.toISOString() });
  const toCalm = (Z.mood.max - Z.mood.calm) / Z.mood.drift;
  assert.equal(zOf(up, hours(toCalm / 2)).mood.n, Math.round(Z.mood.max - (Z.mood.max - Z.mood.calm) / 2));
  for (const h of [toCalm, toCalm * 2, 24 * 400]) {
    assert.equal(zOf(up, hours(h)).mood.n, Z.mood.calm, `${h} h after the top: calm, never under`);
    assert.equal(zOf(down, hours(h)).mood.n, Z.mood.calm, `${h} h after the bottom: back up to calm`);
  }
  for (let h = 0; h < 48; h += 1) assert.ok(zOf(up, hours(h)).mood.n >= Z.mood.calm, `hour ${h}`);
  // 体魄 and 亲近 never fall
  const grown = at({ body: 40, bond: 7 });
  assert.deepEqual([zOf(grown, hours(24 * 400)).body.n, zOf(grown, hours(24 * 400)).bond], [40, 7]);
});

test('the reads are pure and show no time: Look writes nothing, and the brief carries no wake time, no stamp, no countdown', () => {
  const s = must(at(), { action: 'cultivate' }).state;
  assert.equal(call(s, {}, hours(1)).state, null);
  const z = zhengAt(content, s, s.lingtian, hours(1));
  assert.deepEqual(Object.keys(z).filter(k => /wake|slept|_at$|until|left_min|countdown/.test(k)), ['tired_until'], 'only the fight\'s old mark (never shown on the page)');
  for (const v of [z.energy, z.mood, z.body]) assert.deepEqual(Object.keys(v).filter(k => /at|until/.test(k)), []);
});

test('asleep is not tired: a sleeping 狰 is still dealt into a fight', () => {
  const s = must(at(), { action: 'cultivate' }).state;
  assert.equal(zhengNow(content, s, hours(1)).asleep, true);
  assert.ok(zhengDeal(content, s, hours(1)), 'dealt while asleep');
  assert.equal(zhengDeal(content, s, hours(1)).pet.seals, undefined, 'the card face carries no seals');
});

test('every new say is one glanceable line (≤ 20 words), in both languages', () => {
  for (const lang of ['zh', 'en']) {
    for (const key of ['zheng_root', 'zheng_asleep', 'fell_asleep', 'fed_treat', 'petted', 'pet_enough', 'walked', 'cultivated', 'slept', 'not_sleepy']) {
      const text = T.words[lang][key]?.replace('{beast}', '狰').replace('{Beast}', 'The zheng'); // said of the 狰
      assert.ok(text, `${lang}.${key}`);
      assert.ok((lang === 'en' ? text.trim().split(/\s+/).length : [...text].length) <= 20, `${lang}.${key}: ${text}`);
    }
  }
});

/* The lock: the 五行 seals are gone (design-lingchong § 7). A grep for `seal` alone cannot work — the 印谱, the end-turn seal and
   herb `field.wx` are other things — so the lock names the seals' own tokens and the data shapes they lived in. It reads the code and the
   data (scripts, tools, worlds — the generated reports too); the tests that say the seals are gone are not readers. */
test('no reader of the 五行 seals is left — in the code, the data, the page, the card face', () => {
  const TOKENS = /seal_full|seal_per|sealHint|sealGive|lt-seals?\b|lt-shint|lt-sgive|lt-sbar|\bbwxs?\b|pet\.seals|zheng\.seal\b|Z\.seal\b|K\.seal\b|seal\.gives|herbs_full|五行印/;
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name === 'art' ? [] : walk(p);
    return /\.(m?js|css|json|html)$/.test(e.name) ? [p] : [];
  });
  const hits = ['scripts', 'tools', 'worlds'].flatMap(d => walk(path.join(ROOT, d)))
    .flatMap(f => fs.readFileSync(f, 'utf8').split('\n').map((line, i) => (TOKENS.test(line) ? `${path.relative(ROOT, f)}:${i + 1}` : null)).filter(Boolean));
  assert.deepEqual(hits, []);
  // the shapes: none in the table, the master, the Look, the deal, the record a feed writes
  assert.equal(T.zheng.seal, undefined);
  assert.equal(content.balance.master.lingtian.seal, undefined);
  assert.equal(content.balance.lingtian.table.zheng.seal, undefined);
  const s = at({}, { 'aicao:0': 1 }), look = call(s, {}).result.lingtian;
  assert.equal(look.zheng.seals, undefined);
  assert.equal(look.seal_full, undefined);
  assert.equal(look.seal_per, undefined);
  assert.equal(zhengDeal(content, s, START).pet.seals, undefined);
  assert.equal(must(s, { action: 'feed', id: 'aicao' }).state.lingtian.zheng.wx, undefined);
});
