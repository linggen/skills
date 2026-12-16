// tests/lingtian-card.test.mjs — 灵田 build step 8: his 狰 as a 斗法 card that grows (build-plan P3, § Decided in 8).
// One card row per stage, always one of the ten, its lift from zhengAt, its frame by stage, its 层 and seals on the face, tired not dealt.
// Each rule below fails if its code is taken out: see the comment on each test.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { cardsFrom, fightDeck, fightSetup, kaceBrief, rootsOf, usable } from '../scripts/rules/cards.mjs';
import { zhengAt, zhengCards, zhengDeal, zhengNow, zhengRestSay } from '../scripts/rules/lingtian.mjs';
import { STAGE_PINS, WILD_PINS, pinOf, pinsOf } from '../scripts/rules/pin.mjs';
import { nextRooms } from '../scripts/rules/mijing.mjs';
import { WORDS as BW, battleHtml, cardFaceHtml } from '../scripts/battle-card.js';
import { act as play, begin, offers, view } from '../scripts/battle.js';
import { oddsKey } from '../scripts/fightodds.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian, Z = T.zheng;
const START = new Date(2026, 9, 25, 9, 0);
const HOUR = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR);
const catalog = Object.fromEntries(content.cards.cards.map(c => [c.id, c]));
const FAMILY = zhengCards(content);
const jingwei = content.creatures.creatures.find(c => c.id === 'jingwei');

function playedTo(scene) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, newState(content, 'zh', START), scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const pastYaoyuan = playedTo('wm-chaifang');
const [qi, foundation] = content.ladder.tiers.map(t => t.id);
/* A save with the 狰 holding `exp`, `yaodan` 妖丹 spent, `wx` seals, at his layer (tier, step). */
const at = (tier, step, { exp = 0, yaodan = 0, wx = {}, tired_until = null } = {}) => withMany({
  ...pastYaoyuan, tier, step, stamina: 50, stamina_at: START.toISOString(),
  lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket: {}, mastery: {}, zheng: { exp, wx, yaodan, tired_until } },
});
/* He holds more than ten cards he can use, so the ten is a real ten (a save with few cards deals fewer: two of each). */
function withMany(s) {
  const roots = rootsOf(content, s);
  const ids = content.cards.cards.filter(c => !c._token && !c.owner && !c.gear && !c.lent && !FAMILY.includes(c.id) && usable(c, roots)).map(c => c.id);
  return { ...s, cards: [...new Set([...ids, 'zheng'])] };
}
const HUGE = 1e9;
/* The exp that stands the 狰 at 层 L (Z.need, derived: master.lingtian). */
const expTo = L => Array.from({ length: L - 1 }, (_, k) => Z.need.base + Z.need.per_layer * k).reduce((a, b) => a + b, 0);
const fam = deck => deck.filter(id => FAMILY.includes(id));
/* One save per stage: 幼 (L1), 成 (L9: his 练气九, the realm line closed), 灵兽 (L12), 独角生光 (L13: 筑基一). */
const BY_STAGE = {
  you: at(qi, 3, { exp: expTo(3) }),
  cheng: at(qi, 9, { exp: HUGE }),
  lingshou: at(qi, 9, { exp: HUGE, yaodan: 1 }),
  guang: at(foundation, 0, { exp: HUGE, yaodan: 1 }),
};

test('the table: one card row per stage, each with a frame in STAGE_PINS and a picture on disk; later stages have no 出处 and are never dealt as cards', () => {
  assert.deepEqual(FAMILY, ['zheng', 'zheng-cheng', 'zheng-lingshou', 'zheng-guang']);
  assert.deepEqual(Object.keys(STAGE_PINS), FAMILY, 'pin.mjs names exactly the stage cards — a stage added is framed there');
  assert.deepEqual(Z.stages.map(s => STAGE_PINS[s.card]), ['yin', 'jin', 'baoshi', 'zuanshi'], 'Hanli: 银 · 金 · 宝石 · 钻石 by stage');
  for (const s of Z.stages) {
    const row = catalog[s.card];
    assert.ok(row, `${s.id}: a cards.json row`);
    assert.equal(row.kind, 'minion');
    assert.ok(fs.existsSync(path.join(ROOT, 'worlds/jiuding', row.art)), `${row.art} exists`);
    assert.equal(pinOf(content, row), STAGE_PINS[s.card]);
  }
  // Until 10b paints the others every stage wears the grey Q版 portrait — each row's `art` is the one place that maps stage → picture.
  assert.deepEqual([...new Set(FAMILY.map(id => catalog[id].art))], ['art/lingtian/zheng/card-you.webp']);
  assert.ok(FAMILY.slice(1).every(id => !catalog[id].from?.length), 'a stage row is no way to have a card');
  assert.deepEqual(content.cards.cards.filter(c => c._stage).map(c => c.id), FAMILY.slice(1), 'the later stages are marked `_stage` (content lint and provenance exempt them)');
  // The tame at wm-yaoyuan hands the 幼 card and only it; the book lists the 狰 once.
  assert.deepEqual(cardsFrom(content, 'tame', 'wm-yaoyuan').map(c => c.id), ['zheng']);
  assert.ok(pastYaoyuan.cards.includes('zheng') && fam(pastYaoyuan.cards).length === 1);
  assert.deepEqual(kaceBrief(content, pastYaoyuan).cards.filter(c => c.id.startsWith('zheng')).map(c => [c.id, c.pin]), [['zheng', 'yin']]);
  assert.equal(pinsOf(content)['zheng-guang'], 'zuanshi', 'the page and the room read a frame by card id');
  for (const v of [Z.card.per_ceng.atk, Z.card.per_ceng.hp, Z.seal.gives.火.atk, Z.seal.gives.木.hp, Z.seal.gives.水.draw, Z.seal.gives.金.damage, Z.seal.gives.土.taunt]) assert.ok(v > 0, 'a derived number (master.lingtian)');
  // the rows' numbers are the master's (tools/master.mjs lingtianOf; node tools/numbers.mjs --apply --write writes them here)
  for (const [id, row] of Object.entries(content.balance.lingtian.cards)) assert.deepEqual([content.cards.cards.find(c => c.id === id).cost, content.cards.cards.find(c => c.id === id).atk, content.cards.cards.find(c => c.id === id).hp], [row.cost, row.atk, row.hp], id);
});

test('zhengAt names the card, the frame and the numbers by stage (the stage row plus its 层 lift); a new-hatched one is the plain 幼 card', () => {
  const got = Object.fromEntries(Object.entries(BY_STAGE).map(([k, s]) => { const z = zhengNow(content, s, START); return [k, [z.stage.id, z.card, z.frame, z.L, z.atk, z.hp, z.lift]]; }));
  const lift = (stage, L) => Object.fromEntries(['atk', 'hp'].map(k => [k, Math.round((L - stage.from) * Z.card.per_ceng[k])]).filter(([, n]) => n));
  const row = id => content.cards.cards.find(c => c.id === id);
  assert.deepEqual(got.you, ['you', 'zheng', 'yin', 3, row('zheng').atk + (lift(Z.stages[0], 3).atk ?? 0), row('zheng').hp + (lift(Z.stages[0], 3).hp ?? 0), lift(Z.stages[0], 3)], '2 层 past the first: each stat rounds its share');
  assert.deepEqual(got.cheng, ['cheng', 'zheng-cheng', 'jin', 9, row('zheng-cheng').atk + (lift(Z.stages[1], 9).atk ?? 0), row('zheng-cheng').hp + (lift(Z.stages[1], 9).hp ?? 0), lift(Z.stages[1], 9)]);
  assert.ok(Object.keys(lift(Z.stages[1], 9)).length, 'five 层 into a stage the card has grown');
  assert.deepEqual(got.lingshou.slice(0, 4), ['lingshou', 'zheng-lingshou', 'baoshi', 12]);
  assert.deepEqual(got.guang.slice(0, 4), ['guang', 'zheng-guang', 'zuanshi', 13]);
  assert.deepEqual(got.guang[6], {}, 'the first 层 of a stage adds nothing');
  const fresh = zhengNow(pastYaoyuan, START) ?? zhengNow(content, pastYaoyuan, START);
  assert.deepEqual([fresh.card, fresh.atk, fresh.hp, fresh.lift], ['zheng', catalog.zheng.atk, catalog.zheng.hp, {}]);
});

test('攻 and 血 never fall as it grows: every 层 from 1 to 13 is at least the one before, across the stage lines, with no seal and with all five full', () => {
  const need = L => Array.from({ length: L - 1 }, (_, k) => Z.need.base + Z.need.per_layer * k).reduce((a, b) => a + b, 0);
  for (const wx of [{}, Object.fromEntries(['金', '木', '水', '火', '土'].map(w => [w, Z.seal.full]))]) {
    let last = null;
    for (let L = 1; L <= 13; L += 1) {
      const z = zhengNow(content, at(foundation, 0, { exp: need(L), yaodan: 1, wx }), START);
      assert.equal(z.L, L, `the walk stands at 层 ${L}`);
      if (last) assert.ok(z.atk >= last.atk && z.hp >= last.hp, `层 ${L} (${z.card} ${z.atk}/${z.hp}) is not smaller than ${last.card} ${last.atk}/${last.hp}`);
      if (last && z.card !== last.card) assert.ok(z.atk + z.hp > last.atk + last.hp, `evolving to ${z.card} is a visible step up`);
      last = z;
    }
  }
});

test('a full 五行 seal lifts the card by its element — only a full one, and zhengAt carries the sum', () => {
  const eaten = full => Object.fromEntries(['金', '木', '水', '火', '土'].map(w => [w, full.includes(w) ? Z.seal.full : Z.seal.full - 1]));
  const one = w => zhengNow(content, at(qi, 3, { exp: HUGE, wx: eaten([w]) }), START);
  const none = zhengNow(content, at(qi, 3, { exp: HUGE, wx: eaten([]) }), START).lift, G = Z.seal.gives;
  const plus = (...gs) => gs.reduce((o, g) => { for (const [k, n] of Object.entries(g)) o[k] = (o[k] ?? 0) + n; return o; }, { ...none });
  assert.deepEqual([one('火').lift, one('木').lift, one('水').lift, one('金').lift, one('土').lift],
    [plus(G.火), plus(G.木), plus(G.水), plus(G.金), plus(G.土)], 'each element its own lift on top of the stage\'s 层 lift');
  const all = zhengNow(content, at(qi, 3, { exp: HUGE, wx: eaten(['金', '木', '水', '火', '土']) }), START);
  assert.deepEqual(all.lift, plus(G.金, G.木, G.水, G.火, G.土));
});

test('the ten always holds exactly one 狰 card — the stage\'s — in every fight\'s setup, and never a plain `zheng` beside a later stage', () => {
  for (const [stage, s] of Object.entries(BY_STAGE)) {
    const want = Z.stages.find(x => x.id === stage).card;
    const setup = fightSetup(content, s, jingwei, START);
    assert.equal(setup.you.deck.length, 10, `${stage}: ten`);
    assert.deepEqual(fam(setup.you.deck), [want], `${stage}: one 狰 card, the stage's`);
    assert.equal(setup.you.pet.id, want);
    assert.deepEqual(setup.you.lifts?.[want] ?? {}, zhengNow(content, s, START).lift, 'its lift is zhengAt\'s');
    assert.deepEqual(fam(fightDeck(content, s, { now: START })), [want]);
  }
  // Before the field opens nothing is forced: the tame row stays as held (old behaviour), no pet, no lift of his.
  const before = playedTo('wm-yaoyuan');
  assert.equal(fightSetup(content, before, jingwei, START).you.pet, undefined);
});

test('forced in even from a picked deck (结丹) that left it out, and a worn sword\'s strike keeps its place beside it', () => {
  const core = content.ladder.tiers.find(t => t.id === 'core') ?? content.ladder.tiers[2];
  const base = at(core.id, 1, { exp: HUGE, yaodan: 3 });
  const picked = { ...base, cards: [...new Set([...base.cards, 'huilang'])], deck: ['huilang'], deck_out: ['zheng'] };
  const ten = fightDeck(content, picked, { now: START });
  assert.equal(ten.length, 10);
  assert.equal(fam(ten).length, 1, 'he took the 狰 out and the fight deals it all the same');
  assert.ok(ten.includes('huilang'), 'his pick stays');
  // With a strike worn as well, both stand (the 狰 is never the cheapest card the strike replaces).
  const sword = content.items.items.find(i => i.effect?.strike);
  assert.ok(sword, 'a sword with a strike exists');
  const armed = { ...BY_STAGE.cheng, bag: { ...BY_STAGE.cheng.bag, [sword.id]: 1 }, wear: { ...BY_STAGE.cheng.wear, weapon: sword.id } };
  const withSword = fightDeck(content, armed, { now: START });
  assert.ok(withSword.includes(sword.effect.strike) && withSword.includes('zheng-cheng') && withSword.length === 10, withSword.join());
});

test('tired: not dealt (the ten is still ten), nothing of its own in the fight; rested after tired_hours; feeding does not wake it', () => {
  const tired = { ...BY_STAGE.cheng, lingtian: { ...BY_STAGE.cheng.lingtian, zheng: { ...BY_STAGE.cheng.lingtian.zheng, tired_until: hours(24).toISOString() } } };
  assert.equal(zhengDeal(content, tired, hours(1)), null);
  const setup = fightSetup(content, tired, jingwei, hours(1));
  assert.deepEqual(fam(setup.you.deck), [], 'a tired 狰 sits out');
  assert.equal(setup.you.deck.length, 10);
  assert.equal(setup.you.pet, undefined);
  assert.equal(setup.you.lifts?.['zheng-cheng'], undefined);
  assert.equal(zhengDeal(content, tired, hours(24))?.id, 'zheng-cheng', 'a day, then it is rested');
  assert.deepEqual(fam(fightSetup(content, tired, jingwei, hours(25)).you.deck), ['zheng-cheng']);
  // The 装备 page says so beside the card; a view with no clock tires nothing.
  const cards = rows => rows.find(c => c.id === 'zheng');
  assert.deepEqual([cards(VERBS.gear(tired, content, { now: hours(1), quests: [] }).result.gear.cards).tired, cards(VERBS.gear(tired, content, { now: hours(1), quests: [] }).result.gear.cards).deck], [true, undefined]);
  assert.equal(cards(VERBS.gear(tired, content, { now: hours(30), quests: [] }).result.gear.cards).tired, undefined);
  assert.equal(cards(VERBS.gear(BY_STAGE.cheng, content, { now: START, quests: [] }).result.gear.cards).deck, true, 'the held 幼 row is the one lit while a later stage is dealt');
  assert.equal(zhengRestSay(content, tired, hours(1)), T.words.zh.zheng_tired);
  assert.equal(zhengRestSay({ ...content }, { ...tired, lang: 'en' }, hours(1)), T.words.en.zheng_tired);
  assert.equal(zhengRestSay(content, BY_STAGE.cheng, START), null);
  for (const lang of ['zh', 'en']) assert.ok((lang === 'en' ? T.words[lang].zheng_tired.split(/\s+/).length : [...T.words[lang].zheng_tired].length) <= 20, `${lang} say ≤ 20`);
});

test('in the fight: the card stands at its stage\'s numbers plus the lift, and a full seal does what it says', () => {
  const eaten = Object.fromEntries(['金', '木', '水', '火', '土'].map(w => [w, Z.seal.full]));
  const s = at(qi, 9, { exp: HUGE, wx: eaten });
  const setup = fightSetup(content, s, jingwei, START);
  const lift = setup.you.lifts['zheng-cheng'], row = catalog['zheng-cheng'];
  const G = Z.seal.gives, st9 = Z.stages[1], per = k => Math.round((9 - st9.from) * Z.card.per_ceng[k]);
  assert.deepEqual(lift, { atk: per('atk') + G.火.atk, hp: per('hp') + G.木.hp, draw: G.水.draw, damage: G.金.damage, taunt: G.土.taunt });
  const st = begin({ ...setup, seed: 'zheng-card' }, catalog);
  st.you.hand = ['zheng-cheng'];
  st.you.mana = 6;
  const deckBefore = st.you.deck.length, foeBefore = st.foe.hp;
  assert.equal(play(st, { kind: 'play', index: 0 }).ok, true);
  const m = st.you.board[0];
  assert.deepEqual([m.atk, m.hp, m.taunt], [row.atk + lift.atk, row.hp + lift.hp, true], 'body = row + lift; 土 gives 护主');
  assert.equal(st.you.hand.length, 1, 'no 入阵 draw of its own (护主 since 2026-12-16); the 水 seal brings one');
  assert.equal(st.you.deck.length, deckBefore - 1);
  assert.ok(st.foe.hp < foeBefore, 'the 金 seal\'s blow lands on the beast');
  // The plain one (no seals): a card of the row's numbers + the 层 lift, drawing none.
  const plain = begin({ ...fightSetup(content, at(qi, 9, { exp: HUGE }), jingwei, START), seed: 'zheng-card' }, catalog);
  plain.you.hand = ['zheng-cheng']; plain.you.mana = 6;
  play(plain, { kind: 'play', index: 0 });
  assert.deepEqual([plain.you.board[0].atk, plain.you.board[0].hp, plain.you.hand.length, plain.you.board[0].taunt], [row.atk + per('atk'), row.hp + per('hp'), 0, false]);
});

test('the 金 seal\'s 入阵 blow asks for no aim even with bodies (a 护主 one too) on the beast\'s rank, and lands on the beast', () => {
  const s = at(qi, 9, { exp: HUGE, wx: { 金: Z.seal.full } });
  const st = begin({ ...fightSetup(content, s, jingwei, START), seed: 'zheng-aim' }, catalog);
  st.you.hand = ['zheng-cheng']; st.you.mana = 6;
  st.foe.board = [{ id: 'jiushou', name: 'x', element: 'metal', atk: 1, hp: 5, hpMax: 5, taunt: true, uid: 90, sick: false, struck: false }];
  const o = offers(st).find(x => x.action.kind === 'play');
  assert.deepEqual([o.ok, o.action.target], [true, undefined], 'a play with no target is offered and legal');
  const hp = st.foe.hp;
  assert.equal(play(st, { kind: 'play', index: 0 }).ok, true);
  assert.equal(st.foe.hp, hp - 1);
});

test('a fight dealt before a feed replays the same after: the setup is frozen with the fight (no mid-fight growth)', () => {
  const s = { ...BY_STAGE.you, lingtian: { ...BY_STAGE.you.lingtian, basket: { 'luobo:0': 3 } }, place: 'xu' };
  const setup = fightSetup(content, s, jingwei, START);
  const fed = VERBS.lingtian(s, content, { now: START, quests: [] }, { action: 'feed', id: 'luobo', n: 3 });
  assert.equal(fed.result.ok, true);
  assert.equal(fightSetup(content, s, jingwei, START).you.pet.L, setup.you.pet.L, 'the unfed save deals the same');
  assert.ok(zhengNow(content, fed.state, START).exp > zhengNow(content, s, START).exp);
  // A kept fight carries its own setup: it is not asked again (rules/cards.mjs fightSetup returns the open fight's).
  const open = { ...fed.state, fight: { game: 'g', setup } };
  assert.equal(fightSetup(content, open, jingwei, START, 'g').you.pet.L, setup.you.pet.L);
});

test('the face: 层 and five seals on his card in the hand and on the rank, none on the wild 狰 on the beast\'s side, none on any other card', () => {
  const eaten = { 金: Z.seal.full, 木: 50 };
  const s = at(qi, 3, { exp: expTo(3), wx: eaten });
  const setup = fightSetup(content, s, jingwei, START);
  const pins = pinsOf(content);
  const words = { ...BW.zh };
  const ctxOf = extra => ({ lang: 'zh', words, catalog, pins, board: 5, artBase: '', pet: setup.you.pet, ...extra });
  const st = begin({ ...setup, seed: 'face', foe: { ...setup.foe, deck: Array(12).fill('zheng-wild') } }, catalog);
  st.you.hand = ['zheng', 'huilang']; st.you.mana = 6;
  play(st, { kind: 'play', index: 0 });
  st.you.hand = ['zheng', 'huilang'];
  st.whose = 'foe'; st.foe.mana = 6; st.foe.powerUsed = false; st.foe.hand = ['zheng-wild']; play(st, { kind: 'play', index: 0 }, 'foe'); st.whose = 'you';
  const html = battleHtml(view(st), offers(st), ctxOf());
  const hand = html.slice(html.indexOf('class="bhand"'));
  const heroCard = hand.slice(hand.indexOf('data-id="zheng"'), hand.indexOf('data-id="huilang"'));
  assert.match(heroCard, /<b class="bceng" title="练气三层"><span class="bfull">练气三层<\/span><span class="balone">3层<\/span><\/b><span class="bwxs"/, 'the 层 on the card in hand');
  assert.equal((heroCard.match(/class="bwx /g) ?? []).length, 5, 'five seals');
  assert.match(heroCard, /class="bwx el-metal full" style="--eaten:1"/, 'a full seal burns');
  assert.match(heroCard, /class="bwx el-wood" style="--eaten:0.5"/, 'half eaten, half lit');
  assert.match(heroCard, /class="bwx el-fire" style="--eaten:0"/);
  assert.equal(/bceng/.test(hand.slice(hand.indexOf('data-id="huilang"'))), false, 'another card in the hand has none');
  const rank = html.slice(html.indexOf('class="brank mine"'), html.indexOf('class="bside you"'));
  assert.match(rank, /data-id="zheng"[\s\S]*<b class="bceng" title="练气三层">/, 'on the rank too');
  const foeRank = html.slice(html.indexOf('class="brank theirs"'), html.indexOf('class="bseam"'));
  assert.ok(foeRank.includes('data-id="zheng-wild"') && !/bceng|bwxs/.test(foeRank), 'the wild 狰 plays its own row without his 层');
  assert.match(foeRank, /pin-zuanshi[^>]*data-id="zheng-wild"|data-id="zheng-wild"[^>]*pin-zuanshi/, 'in its old 钻石 frame');
  assert.equal(/bceng/.test(cardFaceHtml('zheng', ctxOf())), false, 'a card shown in passing (the beast\'s 功法) is never the pet\'s face');
  assert.equal(/bceng/.test(battleHtml(view(st), offers(st), ctxOf({ pet: null }))), false, 'no pet in the setup, no 层');
});

test('秘境 deals it too — the door\'s setup (mijingSetup wraps fightSetup) holds the stage card, and only a fight it was dealt into tires it', () => {
  const now = new Date(2026, 9, 28, 10), c = { ...content, balance: { ...content.balance, mijing: { ...content.balance.mijing, door: 0, key_on: true } } };
  const duel = (s, args, t = now) => VERBS.duel(s, c, { now: t, quests: [] }, args);
  process.env.LINGJING_STAMINA_LIMIT = '0';
  let base;
  try { base = playTo(c, newState(c, 'zh', now), 'wm-yaban', { now }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  base.lingtian = BY_STAGE.cheng.lingtian;
  base.tier = qi; base.step = 9;
  const entered = () => {
    let s = structuredClone(base); s.place = 'shimen'; s.bag[c.mijing.key] = 3;
    s = VERBS.mijing(s, c, { now, quests: [] }, { action: 'enter', tier: 1, seed: 'zheng-card' }).state;
    s.mijing.run.hp = 2;
    const id = nextRooms(s.mijing.run)[0];
    s.mijing.run.map.layers[0].find(x => x.id === id).kind = 'boss';
    const go = VERBS.mijing(s, c, { now, quests: [] }, { action: 'go', room: id });
    assert.ok(go.result.ok);
    return { s: go.state, id: `mijing:${id}` };
  };
  const { s, id } = entered();
  const door = duel(s, { id });
  assert.ok(door.result.ok);
  const setup = door.state.fight.setup;
  assert.deepEqual(fam(setup.you.deck), ['zheng-cheng'], 'the 秘境 fight\'s ten holds the stage card');
  assert.equal(setup.you.pet.id, 'zheng-cheng');
  // Its lift rides in the setup beside the card (battle.js applies it): the 层 inside the stage, from zhengAt — not an empty one.
  const lift = zhengDeal(c, base, now).lift;
  assert.ok(lift && lift.atk > 0 && lift.hp > 0, `the fixture's 狰 stands past its stage's first 层: ${JSON.stringify(lift)}`);
  assert.deepEqual(setup.you.lifts['zheng-cheng'], lift, 'the 秘境 fight carries the 狰\'s lift');
  const lost = duel(door.state, { id, picks: Array(80).fill('end').join(',') });
  assert.equal(lost.result.outcome, 'lost');
  assert.equal(lost.state.lingtian.zheng.tired_until, new Date(now.getTime() + Z.tired_hours * HOUR).toISOString(), 'dealt in, lost: tired');
  // The next fight it sits out cannot tire it further, and the setup says it was not dealt.
  const second = entered();
  second.s.lingtian = lost.state.lingtian;
  const later = new Date(now.getTime() + HOUR);
  const door2 = duel(second.s, { id: second.id }, later);
  assert.deepEqual(fam(door2.state.fight.setup.you.deck), []);
  assert.equal(door2.state.fight.setup.you.pet, undefined);
  assert.equal(door2.state.fight.setup.you.lifts?.['zheng-cheng'], undefined, 'tired: no lift of its own either');
  const lost2 = duel(door2.state, { id: second.id, picks: Array(80).fill('end').join(',') }, later);
  assert.equal(lost2.state.lingtian.zheng.tired_until, lost.state.lingtian.zheng.tired_until, 'a fight it sat out does not tire it again');
});

/* Hanli's overrule 2026-12-15: the WILD 狰 an enemy plays keeps its old woodcut and its old frame — it is not his 狰. Fails if its deck points
   back at a stage row, if its row loses the woodcut or the frame, or if it becomes a card he can hold. */
test('the wild 狰 is its own row: woodcut face, 钻石 frame, 2/2, in the beast\'s deck and the pool\'s, never a stage row and never held', () => {
  const wild = catalog['zheng-wild'], zheng = content.creatures.creatures.find(c => c.id === 'zheng');
  assert.equal(wild.art, 'art/zheng.webp');
  assert.ok(fs.existsSync(path.join(ROOT, 'worlds/jiuding', wild.art)));
  assert.equal(pinOf(content, wild), 'zuanshi');
  assert.deepEqual([wild.cost, wild.atk, wild.hp, wild.effect], [2, 2, 2, { draw: 1 }]);
  assert.ok(!FAMILY.includes('zheng-wild') && !wild.from?.length && !wild._stage, 'no stage, no 出处');
  const pool = Object.values(content.places).flatMap(p => Object.values(p.pools ?? {})).flatMap(p => p.beasts ?? []).filter(b => b.creature === 'zheng');
  assert.ok(pool.length);
  for (const deck of [zheng.deck, ...pool.map(b => b.deck).filter(Boolean)]) {
    assert.ok(deck.includes('zheng-wild'), 'the wild 狰 plays its own card');
    assert.deepEqual(deck.filter(id => FAMILY.includes(id)), [], 'never his 狰 or a stage of it');
  }
  for (const { setup } of JSON.parse(fs.readFileSync(path.join(ROOT, 'worlds/jiuding/levels/kapai.json'), 'utf8')).fights.filter(f => f.key.startsWith('zheng@'))) {
    assert.deepEqual(setup.foe.deck.filter(id => FAMILY.includes(id)), []);
  }
  assert.equal(wild._token, true, 'a token: no win, no shop, no filler gives it');
  assert.deepEqual(Object.keys(WILD_PINS), content.cards.cards.filter(c => c._wild).map(c => c.id), 'pin.mjs frames exactly the `_wild` rows');
  assert.ok(!pastYaoyuan.cards.includes('zheng-wild'));
  assert.deepEqual(kaceBrief(content, pastYaoyuan).cards.filter(c => c.id === 'zheng-wild'), [], 'not in the book');
  assert.ok(!fightSetup(content, at(qi, 3), jingwei, START).you.deck.includes('zheng-wild'), 'never in his ten');
});

test('the face\'s `pet` is no part of what decides a fight: the odds key is the same in either language (a kept odds survives a language switch)', () => {
  const zh = fightSetup(content, { ...BY_STAGE.cheng, lang: 'zh' }, jingwei, START), en = fightSetup(content, { ...BY_STAGE.cheng, lang: 'en' }, jingwei, START);
  assert.notEqual(zh.you.pet.layer, en.you.pet.layer, 'the face\'s words follow the language');
  assert.equal(oddsKey(zh), oddsKey(en));
});

test('one place: only cards.mjs asks lingtian.mjs what to deal (zhengDeal), and only pin.mjs holds the stage frames', () => {
  const dir = path.join(ROOT, 'scripts');
  const files = fs.readdirSync(dir, { recursive: true }).filter(f => /\.m?js$/.test(f) && !f.includes('node_modules') && !f.includes('min.mjs'));
  const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
  const callers = files.filter(f => /\bzhengDeal\(/.test(read(f).replace(/export function zhengDeal\(/, '')));
  assert.deepEqual(callers.map(f => path.basename(f)), ['cards.mjs'], 'a second reader of the deal would let the ten and the fight disagree');
  const framers = files.filter(f => /\bSTAGE_PINS\b/.test(read(f)));
  assert.deepEqual(framers.map(f => path.basename(f)).sort(), ['lingtian.mjs', 'pin.mjs']);
});
