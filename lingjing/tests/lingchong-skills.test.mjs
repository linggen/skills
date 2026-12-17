// tests/lingchong-skills.test.mjs — 灵宠 P2 (design-lingchong § 4, task HuBidtw2pe; Hanli 2026-12-16 「灵宠有自己的技能, 随修为会增长」 ·
// 「设计可以 … 开始构建吧」): the 狰's own skills, of its 灵根 — learned at a 层, raised by 训练 (熟练 1–5), a chosen set carried into
// 斗法 (2 · 3 at 筑基 · 4 at 结丹). The list is the beast's (creatures.json `lingchong`), the numbers the master's (balance.json
// master.lingtian.skill), the reads rules/lingtian.mjs zhengAt's, and battle.js the one reader in the fight (ownEffect · keywordsOf).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseScale } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { fightSetup, rootsOf, usable } from '../scripts/rules/cards.mjs';
import { zhengCards, zhengNow } from '../scripts/rules/lingtian.mjs';
import { WORDS, battleHtml, cardFaceHtml, sayEffect } from '../scripts/battle-card.js';
import { act, begin, EFFECTS, endTurn, KEYWORDS, offers } from '../scripts/battle.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian, Z = T.zheng;
const START = new Date(2026, 9, 25, 9, 0);
const catalog = Object.fromEntries(content.cards.cards.map(c => [c.id, c]));
const FAMILY = zhengCards(content);
const beast = content.creatures.creatures.find(c => c.id === Z.beast);
const SKILLS = beast.lingchong.skills;
const jingwei = content.creatures.creatures.find(c => c.id === 'jingwei');
const [qi, foundation, core] = content.ladder.tiers.map(t => t.id);
const HUGE = 1e9;

process.env.LINGJING_STAMINA_LIMIT = '0';
const pastYaoyuan = playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state;
delete process.env.LINGJING_STAMINA_LIMIT;
/* He holds more than ten cards, so the ten is a real ten (as tests/lingtian-card.test.mjs). */
function withMany(s) {
  const roots = rootsOf(content, s);
  const ids = content.cards.cards.filter(c => !c._token && !c.owner && !c.gear && !c.lent && !FAMILY.includes(c.id) && usable(c, roots)).map(c => c.id);
  return { ...s, cards: [...new Set([...ids, 'zheng'])] };
}
/* A save whose 狰 holds `zheng` (merged on the P1 record shape), at his layer (tier, step). */
const at = (tier, step, zheng = {}) => withMany({
  ...pastYaoyuan, tier, step, stamina: 50, stamina_at: START.toISOString(),
  lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket: {}, mastery: {}, zheng: { exp: 0, yaodan: 0, ...zheng } },
});
const look = s => zhengNow(content, s, START);
const verb = (s, args, now = START) => VERBS.lingtian(s, content, { now }, args);
const skill = (z, id) => z.skills.find(x => x.id === id);

/* ── the list ── */

test('the list is the beast\'s, of its root: ids once, learned at rising 层, never before the realm phase its kinds open, 五尾燎原 at the 灵兽 stage', () => {
  assert.equal(beast.root, 'fire');
  assert.deepEqual(SKILLS.map(s => s.name.zh), ['舔伤', '火息', '击石之音', '一角', '五尾燎原'], 'the design\'s draft, in order');
  assert.equal(new Set(SKILLS.map(s => s.id)).size, SKILLS.length);
  assert.ok(!SKILLS.some(s => s.id === 'yijiao'), 'never the wild 狰\'s card id (creatures.json `skills`)');
  const scale = phaseScale(content).map(p => p.id);
  // the first 层 of a phase: 零层 → 1; else its tier's nine split in three (小 1–3 · 中 4–6 · 大 7–9)
  const firstLayer = ph => { const i = scale.indexOf(ph); return i <= 0 ? 1 : (i - 1) * 3 + 1; };
  SKILLS.forEach((s, i) => {
    assert.ok(i === 0 || s.at > SKILLS[i - 1].at, `${s.id}: learned after the one before`);
    for (const k of Object.keys(s.effect)) assert.ok(k in EFFECTS, `${s.id}: ${k} is a verb of battle.js`);
    assert.ok(s.grow in EFFECTS, `${s.id}: grows a verb — every skill rises with 训练`);
    for (const k of s.keywords ?? []) assert.ok(KEYWORDS.includes(k), `${s.id}: ${k}`);
    for (const k of [...Object.keys(s.effect), ...(s.keywords ?? [])]) {
      assert.ok(s.at >= firstLayer(content.cards.skill_realms[k]), `${s.id} at 层 ${s.at}: ${k} opens at ${content.cards.skill_realms[k]}`);
    }
    if (s.stage) assert.ok(s.at >= Z.stages.find(x => x.id === s.stage).from, `${s.id}: at its stage`);
  });
  assert.equal(SKILLS.find(s => s.id === 'liaoyuan').stage, 'lingshou');
});

test('the printed rows are 舔伤 alone at each stage\'s first 层 (what a 狰 never given a pick fights with there) — one lock on the two', () => {
  for (const st of Z.stages) {
    const L = st.from, realm = Math.floor((L - 1) / 9), s = SKILLS[0];
    const n = s.effect[s.grow] + Math.floor(Z.skill.per_realm * realm);
    assert.deepEqual(catalog[st.card].effect, { [s.grow]: n }, `${st.card}`);
    assert.deepEqual(catalog[st.card].keywords ?? [], s.keywords ?? []);
  }
});

/* ── the reads ── */

test('a P1 save (no skills, no pick) reads with no migration: 熟练 1, the first learned carried, the slots of its realm', () => {
  const fresh = look(pastYaoyuan);
  assert.equal(fresh.L, 1);
  assert.deepEqual(fresh.carry, ['tianshang']);
  assert.equal(fresh.slots, Z.slots[0]);
  assert.deepEqual(fresh.skills.map(x => [x.id, x.learned, x.lv, x.carried]), [['tianshang', true, 1, true], ['huoxi', false, 1, false], ['jishi', false, 1, false], ['jiaoci', false, 1, false], ['liaoyuan', false, 1, false]]);
  assert.deepEqual(skill(fresh, 'jishi').layer, '练气四层', 'a skill not learned says the 层 it comes at');
  const p1 = at(qi, 9, { exp: HUGE }); // the P1 record shape: no `skills`, no `carry`
  const z = look(p1);
  assert.deepEqual([z.L, z.slots, z.carry], [9, 2, ['tianshang', 'huoxi']], 'two slots, the first two learned');
});

test('slots by its own realm: 2 in 练气, 3 at 筑基, 4 at 结丹; a learned skill\'s number grows by its realm', () => {
  const zj = look(at(foundation, 0, { exp: HUGE, yaodan: 1 })), jd = look(at(core, 0, { exp: HUGE, yaodan: 2 }));
  assert.deepEqual([zj.realm, zj.slots, zj.carry.length], [1, 3, 3]);
  assert.deepEqual([jd.realm, jd.slots, jd.carry.length], [2, 4, 4]);
  assert.deepEqual(skill(zj, 'tianshang').effect, { guardMaster: 2 });
  assert.deepEqual(skill(jd, 'tianshang').effect, { guardMaster: 3 });
  assert.deepEqual(skill(zj, 'jishi').effect, { hold: 1 }, '击石之音\'s blow is its 熟练\'s alone (`by_realm: false`, the gate\'s call)');
  const trained = look(at(foundation, 0, { exp: HUGE, yaodan: 1, skills: { jishi: Z.train.need.at(-1) } }));
  assert.deepEqual(skill(trained, 'jishi').effect, { hold: 1, damage: 1 }, 'trained to its top, the cry strikes too');
});

test('熟练: points from 训练 give a level by `train.need`, and the grown number is one more at the top', () => {
  const need = Z.train.need;
  for (const [pts, lv] of [[0, 1], [need[1] - 1, 1], [need[1], 2], [need.at(-1), Z.skill.levels], [need.at(-1) * 9, Z.skill.levels]]) {
    const z = look(at(qi, 9, { exp: HUGE, skills: { huoxi: pts } }));
    assert.equal(skill(z, 'huoxi').lv, lv, `${pts} points`);
  }
  const top = look(at(qi, 9, { exp: HUGE, skills: { huoxi: need.at(-1) } }));
  assert.deepEqual([skill(top, 'huoxi').effect, skill(top, 'huoxi').next], [{ damage: 2 }, null]);
});

/* ── 训练 ── */

test('训练: one learned skill drills — 精力 spent, 心情 down a little, 熟练 up by points × 心情; refused for a skill not learned, at its top, or with too little 精力', () => {
  const s = at(qi, 9, { exp: HUGE });
  const r = verb(s, { action: 'train', skill: 'huoxi' });
  assert.equal(r.result.ok, true, r.result.say);
  const before = look(s), after = r.result.lingtian.zheng;
  assert.equal(after.energy.n, before.energy.n - Z.train.jingli);
  assert.equal(after.mood.n, before.mood.n + Z.train.mood);
  assert.equal(skill(after, 'huoxi').pts, Z.train.points, 'at calm, the points as written');
  assert.equal(r.state.stamina, s.stamina, 'his 体力 is his work in the field, not the 狰\'s');
  assert.equal(verb(s, { action: 'train', skill: 'liaoyuan' }).result.refused, 'not-learned');
  assert.equal(verb(s, { action: 'train', skill: 'nope' }).result.refused, 'no-skill');
  const topped = at(qi, 9, { exp: HUGE, skills: { huoxi: Z.train.need.at(-1) } });
  assert.equal(verb(topped, { action: 'train', skill: 'huoxi' }).result.refused, 'top');
  const tired = at(qi, 9, { exp: HUGE, energy: 1, energy_at: START.toISOString() });
  assert.equal(verb(tired, { action: 'train', skill: 'huoxi' }).result.refused, 'no-energy');
  const asleep = at(qi, 9, { exp: HUGE, slept_at: START.toISOString() });
  assert.equal(verb(asleep, { action: 'train', skill: 'huoxi' }).result.refused, 'asleep');
  // a happy beast learns faster (moodMult, as 修行)
  const glad = at(qi, 9, { exp: HUGE, mood: Z.mood.max, mood_at: START.toISOString() });
  assert.ok(skill(verb(glad, { action: 'train', skill: 'huoxi' }).result.lingtian.zheng, 'huoxi').pts > Z.train.points);
});

test('训练 to the next level says the level; the drill that empties its 精力 lays it down', () => {
  const s = at(qi, 9, { exp: HUGE, skills: { huoxi: Z.train.need[1] - 1 }, energy: Z.train.jingli, energy_at: START.toISOString() });
  const r = verb(s, { action: 'train', skill: 'huoxi' }).result;
  assert.deepEqual([r.trained.from, r.trained.to, r.slept], [1, 2, true]);
  assert.match(r.say, /火息/);
});

/* ── the carried set ── */

test('carry: learned skills only, at most its slots, at least one — free, and allowed while it sleeps; the pick holds over the default', () => {
  const s = at(qi, 9, { exp: HUGE, slept_at: START.toISOString() });
  const r = verb(s, { action: 'carry', skills: 'jishi,jiaoci' });
  assert.equal(r.result.ok, true, r.result.say);
  assert.deepEqual(r.result.lingtian.zheng.carry, ['jishi', 'jiaoci']);
  assert.deepEqual(r.state.lingtian.zheng.carry, ['jishi', 'jiaoci']);
  assert.equal(verb(s, { action: 'carry', skills: 'jishi,jiaoci,huoxi' }).result.refused, 'carry-many');
  assert.equal(verb(s, { action: 'carry', skills: 'liaoyuan' }).result.refused, 'not-learned');
  assert.equal(verb(s, { action: 'carry', skills: '' }).result.refused, 'carry-none');
});

test('the fight takes the carried set in place of the printed row (frozen at the door): 舔伤 left home heals nothing; 火息 and 击石之音 land on one aimed body', () => {
  const s = at(qi, 9, { exp: HUGE, carry: ['huoxi', 'jishi'] });
  const setup = fightSetup(content, s, jingwei, START), id = 'zheng-cheng';
  assert.deepEqual(setup.you.lifts[id].skills, { effect: { damage: 1, hold: 1 }, keywords: ['battlecry'], names: [{ zh: '火息', en: 'Fire Breath' }, { zh: '击石之音', en: 'Struck-Stone Cry' }] });
  const st = begin({ ...setup, seed: 'lingchong' }, catalog);
  st.you.hand = [id]; st.you.mana = 9;
  st.foe.board.push({ id: 'cub', name: '小妖', element: null, atk: 2, hp: 3, hpMax: 3, taunt: false, sick: false, struck: false });
  const plays = offers(st).filter(o => o.action.kind === 'play');
  assert.ok(plays.some(o => o.ok && o.action.target?.kind === 'minion'), 'its 入阵 is aimed at a body');
  assert.equal(act(st, { kind: 'play', index: 0 }).ok, false, 'while a body stands it must be aimed (定)');
  st.you.hp = st.you.hpMax - 5;
  assert.equal(act(st, { kind: 'play', index: 0, target: { kind: 'minion', index: 0 } }).ok, true);
  const cub = st.foe.board[0];
  assert.ok(cub.hp < 3 && cub.chain, 'struck and held');
  endTurn(st); endTurn(st);
  assert.equal(st.you.hp, st.you.hpMax - 5, '舔伤 not carried: no heal at his turn');
  // the default (no pick) at 层 9 carries 舔伤 and 火息: the heal comes back
  const dflt = fightSetup(content, at(qi, 9, { exp: HUGE }), jingwei, START);
  assert.deepEqual(dflt.you.lifts[id].skills.effect, { guardMaster: 1, damage: 1 });
});

test('五尾燎原 sweeps the foe\'s rank on arrival; 一角 passes the foe lead\'s 护体', () => {
  const s = at(foundation, 0, { exp: HUGE, yaodan: 1, carry: ['liaoyuan', 'jiaoci'] });
  const setup = fightSetup(content, s, jingwei, START), id = look(s).card;
  const st = begin({ ...setup, seed: 'lingchong-2' }, catalog);
  st.you.hand = [id]; st.you.mana = 9;
  st.foe.board.push({ id: 'a', name: 'a', element: null, atk: 1, hp: 9, hpMax: 9, taunt: false, sick: false, struck: false },
    { id: 'b', name: 'b', element: null, atk: 1, hp: 9, hpMax: 9, taunt: false, sick: false, struck: false });
  assert.equal(act(st, { kind: 'play', index: 0 }).ok, true);
  assert.ok(st.foe.board.every(m => m.hp < 9), 'every body of the foe\'s rank took the fire');
  const m = st.you.board.at(-1);
  assert.ok(m.pierce > 0, 'the body carries 一角');
  st.foe.board.length = 0;
  m.sick = false; st.foe.armor = 50;
  const hp = st.foe.hp;
  act(st, { kind: 'attack', index: st.you.board.length - 1 });
  assert.ok(st.foe.hp < hp, '一角: some of the blow went past the 护体 to its 气血');
  assert.ok(st.foe.armor < 50 || st.foe.hp <= hp - m.atk, 'the rest the 护体 took');
});

test('the card\'s face (the sheet\'s, the hand\'s) says the carried skills by name — their words run past a body\'s face (card-fit); the sheet says each', () => {
  const one = look(at(qi, 9, { exp: HUGE, carry: ['jiaoci'] })), two = look(at(qi, 9, { exp: HUGE, carry: ['huoxi', 'jishi'] }));
  const zh = (z, lang = 'zh') => cardFaceHtml(z.card, { catalog, lang, lifts: { [z.card]: z.lift } }).match(/<small class="btext">([^<]*)<\/small>/)[1];
  assert.equal(zh(one), '一角');
  assert.equal(zh(two), '火息 · 击石之音');
  assert.equal(zh(two, 'en'), 'Fire Breath · Struck-Stone Cry');
  assert.equal(zh({ card: two.card, lift: null }), sayEffect(catalog[two.card], { lang: 'zh' }), 'no lift: the printed row');
  // in the fight's hand the same
  const setup = fightSetup(content, at(qi, 9, { exp: HUGE, carry: ['huoxi', 'jishi'] }), jingwei, START);
  const st = begin({ ...setup, seed: 'face' }, catalog);
  st.you.hand = [two.card];
  const ctx = { lang: 'zh', words: WORDS.zh, catalog, pins: {}, artBase: '', reasons: new Map(), st };
  assert.match(battleHtml(st, offers(st), ctx), /<small class="btext">火息 · 击石之音/);
  // the phone's small card shows no words: the raised card (a tap) says the same skills, by the same reader
  const raised = battleHtml(st, offers(st), ctx, null, false, null, false, 0);
  assert.equal((raised.match(/<small class="btext">火息 · 击石之音/g) ?? []).length, 2, 'the row\'s card and the raised one');
  assert.match(raised, /<div class="bpeekbox">\s*<div class="bcard[^"]*" data-spot="peek-keep"[^>]*>[\s\S]*?<small class="btext">火息 · 击石之音/);
});

/* ── the lock ── */

test('one reader: only battle.js reads a lift\'s carried skills; rules/lingtian.mjs is the only one that writes them', () => {
  const dir = path.join(ROOT, 'scripts');
  const files = fs.readdirSync(dir, { recursive: true }).filter(f => /\.m?js$/.test(f) && !f.includes('vendor'));
  const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
  const readers = files.filter(f => /\.skills\??\.(?:effect|keywords)\b|lifts[^;\n]*\]\??\.skills\b/.test(read(f)));
  assert.deepEqual(readers.map(f => path.basename(f)), ['battle.js'], 'a second reader would let the fight and the page disagree');
  const writers = files.filter(f => /lift\.skills\s*=/.test(read(f)));
  assert.deepEqual(writers.map(f => path.basename(f)), ['lingtian.mjs']);
});

test('the page\'s tap: a 狰 carrying 火息 or 击石之音 asks where (two foe bodies stand); carrying 五尾燎原 and 一角 it plays at once', async () => {
  const { pickOf } = await import('../scripts/battle-card.js');
  const body = id => ({ id, name: id, element: null, atk: 2, hp: 5, hpMax: 5, taunt: false, sick: false, struck: false });
  const tapOn = (rec, carry) => {
    const s = at(rec.tier, rec.step, { exp: HUGE, yaodan: rec.yaodan, carry });
    const st = begin({ ...fightSetup(content, s, jingwei, START), seed: 'tap' }, catalog);
    st.you.hand = [look(s).card]; st.you.mana = 9;
    st.foe.board.push(body('a'), body('b'));
    return pickOf(null, { kind: 'hand', index: 0 }, st, catalog, offers(st));
  };
  assert.deepEqual(tapOn({ tier: qi, step: 9, yaodan: 0 }, ['huoxi']), { pick: { from: 'hand', index: 0 } });
  assert.deepEqual(tapOn({ tier: qi, step: 9, yaodan: 0 }, ['jishi']), { pick: { from: 'hand', index: 0 } });
  const now = r => [r.action?.kind, r.action?.index, r.action?.target ?? null, r.pick ?? null];
  assert.deepEqual(now(tapOn({ tier: foundation, step: 0, yaodan: 1 }, ['liaoyuan', 'jiaoci'])), ['play', 0, null, null]);
  assert.deepEqual(now(tapOn({ tier: qi, step: 9, yaodan: 0 }, ['tianshang'])), ['play', 0, null, null], '舔伤 alone: as before');
});
