// The shipped content lints clean, and the lint catches what it exists to
// catch: a dead next, a grant over its cap, a missing language, a creature
// with no picture, a scene nobody can reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lint, listWorlds, loadContent, loadWorld } from '../scripts/content.mjs';

const fresh = () => loadContent();
const prologue = c => c.chapters['00-prologue'];
const has = (problems, text) => problems.some(p => p.includes(text));

test('every shipped world lints clean', () => {
  assert.deepEqual(listWorlds(), ['jiuding']);
  for (const id of listWorlds()) assert.deepEqual(lint(loadWorld(id)), [], id);
});

test('drawguess creature references and bilingual hints are checked', () => {
  const c = fresh();
  const data = c.games.games.find(g => g.id === 'drawguess' && g.data?.met).data;
  data.met[0].creature = 'not-a-creature';
  data.met[0].hint = { zh: '一幅画' };
  const problems = lint(c);
  assert.ok(has(problems, 'unknown creature not-a-creature'));
  assert.ok(has(problems, 'hint needs both zh and en'));
});

test('scene cultivation must be a boolean', () => {
  const c = fresh();
  c.chapters['00-prologue'].scenes['00-halfyear'].cultivation = 'yes';
  assert.ok(has(lint(c), 'scene 00-halfyear: cultivation must be a boolean'));
  c.chapters['00-prologue'].scenes['00-halfyear'].cultivation = true;
  delete c.chapters['00-prologue'].scenes['00-halfyear']._cultivation;
  assert.ok(has(lint(c), 'scene 00-halfyear: cultivation needs its line quoted in _cultivation'));
});

test('the arts name an effect the bout knows and a tier on the ladder', () => {
  const c = loadWorld('jiuding');
  assert.deepEqual(c.arts.arts.map(a => a.id), ['fushui', 'wulei', 'yujian']);
  const bad = structuredClone(c);
  bad.arts.arts[0].effect = 'hit-harder'; bad.arts.arts[1].tier = 'god';
  const problems = lint(bad);
  assert.ok(has(problems, 'art fushui: unknown effect hit-harder'));
  assert.ok(has(problems, 'art wulei: unknown tier god'));
  const sold = structuredClone(c);
  sold.items.items.find(i => i.id === 'talisman').sold = ['徐'];
  assert.ok(has(lint(sold), 'item talisman: a made thing is not sold'));
});

test('a world is loaded by its id, and an unknown id names the ones that exist', () => {
  assert.equal(loadWorld('jiuding').world.id, 'jiuding');
  assert.equal(loadWorld().world.title.zh, '九鼎');
  assert.throws(() => loadWorld('nowhere'), /unknown world nowhere; worlds: jiuding/);
  assert.throws(() => loadWorld('../jiuding'), /unknown world/);
});

test('a novel\'s name anywhere in the world is caught', () => {
  const c = fresh();
  prologue(c).scenes['00-shiao'].setup.zh += '，韩立在村口。';
  assert.ok(has(lint(c), 'scenes.00-shiao.setup.zh: names 韩立 (凡人修仙传)'));
  const d = fresh();
  d.creatures.creatures[0].quote.en += ' Xiao Yan';
  assert.ok(!has(lint(d), 'names'), 'only the listed names, never a translation the list lacks');
  d.creatures.creatures[0].quote.zh += '萧炎';
  assert.ok(has(lint(d), 'names 萧炎 (斗破苍穹)'));
});

test('the world card needs a folder-shaped id and a bilingual title and style', () => {
  const c = fresh();
  c.world.id = 'Jiu Ding';
  delete c.world.style.en;
  const problems = lint(c);
  assert.ok(has(problems, 'world: id must be'));
  assert.ok(has(problems, 'world: style needs zh and en'));
});

test('the prologue runs from 石坳村 to the notice board', () => {
  const ch = prologue(fresh());
  const path = [];
  for (let id = ch.first_scene; id; ) {
    path.push(id);
    const scene = ch.scenes[id];
    const onward = scene.exits.find(e => e.next && scene.buttons.includes(e.id));
    id = onward?.next;
  }
  assert.deepEqual(path, ['00-shiao', '00-baicai', '00-masan', '00-zaotai', '00-dawn', '00-kitchen', '00-chushan', '00-duanbei', '00-heisong', '00-storm', '00-fall', '00-fox', '00-cave', '00-yinyue',
    '00-cliff', '00-deer', '00-tailu', '00-dusk', '00-rent', '00-bluff', '00-xiuxian', '00-sleep', '00-halfyear', '00-uncle', '00-notice', 'j01-track', 'j01-weigh', 'j01-loop', 'j01-anatomy', 'j01-retest', '00-gate', '00-shijie', '00-steps', '00-luoshu', '00-linzi', '00-longzhi', '00-queue', '00-hall', '00-shanmen', '00-waimen', '00-mijing']);
  assert.ok(ch.scenes['00-mijing'].exits.some(e => e.ends === '00-prologue'));
});

test('every prologue scene is a beat: a scene card with no picture, a caption of two to four lines, a passage in both languages', () => {
  const c = fresh();
  for (const scene of Object.values(prologue(c).scenes)) {
    assert.ok(scene.panel && !scene.panel.art && scene.story?.zh && scene.story?.en, scene.id);
    assert.ok(scene.panel.caption.zh.length >= 2 && scene.panel.caption.zh.length <= 4, scene.id);
  }
  prologue(c).scenes['00-fox'].panel.art = 'art/panels/00-fox.webp';
  prologue(c).scenes['00-fox'].panel.caption.en = ['one line'];
  prologue(c).scenes['00-cave'].exits[0].story.en = prologue(c).scenes['00-cave'].exits[0].story.en.replace('⟫', '');
  prologue(c).scenes['00-masan'].exits[0].ledger[0].kind = '怨';
  prologue(c).scenes['00-dawn'].exits[0].ledger[0].who = 'nobody';
  const problems = lint(c);
  assert.ok(has(problems, 'a scene has no picture'), 'a story moment is never illustrated');
  assert.ok(has(problems, 'a panel caption is two to four lines in en'));
  assert.ok(has(problems, 'do not pair'));
  assert.ok(has(problems, 'a ledger entry is 恩, 仇 or 诺'));
  assert.ok(has(problems, 'a ledger entry names unknown person nobody'));
});

test('a dead next is caught', () => {
  const c = fresh();
  prologue(c).scenes['00-shiao'].exits[0].next = '00-nowhere';
  assert.ok(has(lint(c), 'next 00-nowhere does not exist'));
});

test('a grant over its cap is caught', () => {
  const c = fresh();
  prologue(c).scenes['00-chushan'].exits[0].grant.progress = 999;
  assert.ok(has(lint(c), 'over the scene cap'));
});

test('a missing language is caught', () => {
  const c = fresh();
  delete prologue(c).scenes['00-shiao'].setup.en;
  assert.ok(has(lint(c), 'needs both zh and en'));
});

test('a creature without its picture is caught', () => {
  const c = fresh();
  delete c.creatures.creatures[0].art;
  assert.ok(has(lint(c), 'needs art and art_source'));
});

test('a 杀招 speaks both languages and only the closed vocabulary; every shipped beast has one', () => {
  const c = fresh();
  assert.ok(c.creatures.creatures.filter(x => x.deck).every(x => x.signature));
  const sig = c.creatures.creatures.find(x => x.id === 'leishen').signature;
  sig.effect = { smite: 3 };
  delete sig.name.en;
  c.creatures.creatures.find(x => x.id === 'jingwei').signature.effect.summon.id = 'nobody';
  const problems = lint(c);
  assert.ok(has(problems, 'signature uses an unknown verb: smite'));
  assert.ok(has(problems, 'signature needs an id and a name in both languages'));
  assert.ok(has(problems, 'signature summons unknown card nobody'));
});

test('a scene nobody can reach is caught', () => {
  const c = fresh();
  prologue(c).scenes['00-stray'] = { id: '00-stray', chapter: '00-prologue', buttons: [], exits: [{ id: 'x', means: 'x', stay: true }] };
  assert.ok(has(lint(c), 'scene 00-stray: cannot be reached'));
});

test('a need without a refusal line is caught', () => {
  const c = fresh();
  delete prologue(c).scenes['00-waimen'].exits[0].refuse;
  assert.ok(has(lint(c), 'a need needs a refusal line'));
});

test('places: a road to nowhere, a road that does not come back, a tier off the ladder, a scene at no place', () => {
  const c = fresh();
  const xu = c.places['徐'];
  xu.places[0].roads.push('atlantis');
  xu.places[1].roads = xu.places[1].roads.filter(r => r !== 'sishui');
  xu.places[2].tier = 9;
  prologue(c).scenes['00-shiao'].at = 'atlantis';
  const problems = lint(c);
  assert.ok(has(problems, 'place sishui: road to atlantis, which is not a place'));
  assert.ok(has(problems, 'place sishui: road to sibei does not come back'));
  assert.ok(has(problems, 'place pengcheng: tier 9 is not on the ladder'));
  assert.ok(has(problems, 'scene 00-shiao: at atlantis, which is not a place of 徐'));
  const d = fresh();
  for (const p of d.places['徐'].places) p.roads = p.roads.filter(r => r !== 'xushan');
  d.places['徐'].places.find(p => p.id === 'xushan').roads = [];
  assert.ok(has(lint(d), 'place xushan: no road reaches it from the start'));
});

test('the catalog: a price below its sell, a missing picture, a pill with a 修为 number, a bag that names no item', () => {
  const c = fresh();
  const item = id => c.items.items.find(i => i.id === id);
  item('qi-pill').buy = item('qi-pill').sell - 1; // the master table's prices (batch 2): any buy under its sell is still refused
  item('ginseng').art = 'art/items/nothing.svg';
  item('lingzhi').effect = { progress: 99, table: 'puzzle' };
  item('moon-bell').effect = { wear: 'hat' };
  item('jade-fish').kind = 'relic';
  prologue(c).scenes['00-rent'].exits.find(e => e.id === 'dumb').needs.bag = 'unicorn-horn';
  c.tasks.tasks[0].gives = { bag: 'unicorn-horn' };
  const problems = lint(c);
  assert.ok(has(problems, `item qi-pill: buys for ${item('qi-pill').sell - 1}, below its sell price ${item('qi-pill').sell}`));
  assert.ok(has(problems, 'item ginseng: art art/items/nothing.svg is missing'));
  // A 修为 number in the book is an error (2026-11-10: a size, `units`, × R where it is paid); a size over nothing too.
  assert.ok(has(problems, 'item lingzhi: progress 99: an authored 修为 number'));
  assert.ok(has(problems, 'item moon-bell: cannot wear on hat'));
  assert.ok(has(problems, 'item jade-fish: unknown kind relic'));
  assert.ok(has(problems, 'unknown item unicorn-horn'));
  assert.ok(has(problems, 'gives unknown item unicorn-horn'));
});

test('灵石 and levels (batch 2): a 灵石 number in the book is an error, a thing has a level 1–81 and its 阶 is the realm of it', () => {
  const c = fresh();
  const item = id => c.items.items.find(i => i.id === id);
  c.festivals.festivals[0].gift = { ...c.festivals.festivals[0].gift, wealth: 8 };
  item('ganliang').level = 0;
  item('qi-pill-9').level = 12; // a 练气 pill at 筑基三层
  const problems = lint(c);
  assert.ok(has(problems, 'an authored 灵石 number (wealth 8)'));
  assert.ok(has(problems, 'item ganliang: a level 1–81'));
  assert.ok(has(problems, 'item qi-pill-9: its 阶 qi is not the realm of level 12'));
  // 筑基丹 is a 筑基 pill at 练气九层 (its throw): allowed, as a pill a breakthrough reaches for.
  assert.ok(!has(problems, 'item foundation-pill:'));
});

test('a shipped creature carries its pinyin, one syllable a character; the card reads it over the name', async () => {
  const c = loadWorld('jiuding');
  assert.equal(c.creatures.creatures.find(x => x.id === 'kui').pinyin, 'kuí');
  const bad = structuredClone(c);
  delete bad.creatures.creatures.find(x => x.id === 'kui').pinyin;
  bad.creatures.creatures.find(x => x.id === 'longzhi').pinyin = 'lóngzhí';
  const problems = lint(bad);
  assert.ok(has(problems, 'creature kui: needs pinyin'));
  assert.ok(has(problems, 'creature longzhi: pinyin "lóngzhí" needs one syllable for each of 2 characters'));
  const { spoken } = await import('../scripts/cards.js');
  assert.equal(spoken('蠪侄', 'lóng zhí'), '<span class="pyname"><ruby class="py">蠪<rt>lóng</rt></ruby><ruby class="py">侄<rt>zhí</rt></ruby></span>');
  assert.equal(spoken('Kui', 'kuí'), 'Kui');
  assert.equal(spoken('雷神'), '雷神');
});

test('a riddle offers three or four answers to tap, exactly one of them right', () => {
  const c = loadWorld('jiuding');
  const bad = structuredClone(c);
  delete bad.riddles.zh.riddles['kui-1'].choices;
  bad.riddles.en.riddles['lei-1'].choices = ['wind', 'a river', 'a flood'];
  bad.riddles.zh.riddles['wu-1'].choices = ['鱼', '鸟', '鸟'];
  const problems = lint(bad);
  assert.ok(has(problems, 'riddle kui-1 (zh): needs three or four different choices'));
  assert.ok(has(problems, 'riddle lei-1 (en): choices need exactly one right answer'));
  assert.ok(has(problems, 'riddle wu-1 (zh): needs three or four different choices'));
});

test('the world map is on disk, and every place of a world with one stands on it', () => {
  const c = loadWorld('jiuding');
  const bad = structuredClone(c);
  delete bad.places['青'].places.find(p => p.id === 'penglai').map;
  bad.places['徐'].places.find(p => p.id === 'pengcheng').map = [1.2, 0.5];
  bad.world.atlas = { ...bad.world.atlas, file: 'art/map/nowhere.svg', provinces: { ...bad.world.atlas.provinces, 蜀: [0.1, 0.5] } };
  const problems = lint(bad);
  assert.ok(has(problems, 'place penglai: needs map [x, y]'));
  assert.ok(has(problems, 'place pengcheng: needs map [x, y]'));
  assert.ok(has(problems, 'atlas: map art/map/nowhere.svg is missing'));
  assert.ok(has(problems, 'atlas: unknown province 蜀'));
});

test('a creature needs a root; a duel needs a known creature, a kind and its withdrawn line', () => {
  const c = fresh();
  c.creatures.creatures[0].root = 'plasma';
  const subdue = prologue(c).scenes['00-longzhi'].exits.find(e => e.id === 'subdue');
  subdue.game = { id: 'subdue-x', kind: 'duel', creature: 'qilin' };
  delete subdue.withdrawn;
  prologue(c).scenes['00-fox'].exits.find(e => e.id === 'leave').game = { id: 'tickle-x', kind: 'tickle' };
  const problems = lint(c);
  assert.ok(has(problems, 'creature fuzhu: needs a root the traits know, not plasma'));
  assert.ok(has(problems, 'unknown game kind tickle'));
  assert.ok(has(problems, 'duels unknown creature qilin'));
  assert.ok(has(problems, 'a duel needs a withdrawn line'));
});

test('a road may cross into another province; a breakthrough needs its line and a gated chapter', () => {
  const c = fresh();
  assert.ok(c.places['徐'].places.find(p => p.id === 'sibei').roads.includes('zhangnan'));
  assert.deepEqual(lint(c), []);
  const take = c.chapters['00-zhuji'].scenes['09-cliff'].exits.find(e => e.id === 'take');
  delete take.refuse;
  c.chapters['00-zhuji'].gate = 99;
  const problems = lint(c);
  assert.ok(has(problems, 'a breakthrough needs a refusal line'));
  assert.ok(has(problems, 'no tier on the ladder has gate 99'));
});

test('chapter 1 walks from the Zhang to the cauldron and ends — the Foundation laid before it, on the cliff (古九)', () => {
  const c = fresh(), ch = c.chapters['01-ji'];
  assert.equal(ch.opens, null, 'no lock while the game is built and tested'); assert.equal(ch.gate, null); assert.equal(ch.corridor, false);
  assert.equal(ch.coming, undefined, '古十 is built (his, 2026-09-30)');
  // 今 · 四 (j09) stands before 01-arrive and on no place (2026-10-05, tests/jin.test.mjs).
  const at = Object.values(ch.scenes).filter(s => s.hui !== 'j09').map(s => `${s.id}@${s.at}`);
  assert.deepEqual(at, ['01-altar@hebo', '01-arrive@zhangnan', '01-cauldron@zhangyuan', '01-deep@zhangyuan', '01-end@zhangyuan', '01-jingtai@ye', '01-laojing@zhangyuan', '01-qianshui@zhangyuan', '01-rise@hebo', '01-shore@hebo', '01-tower@hebo', '01-ye@ye', '01-zhaoang@zhangyuan']);
  assert.ok(ch.scenes['01-end'].exits.some(e => e.ends === '01-ji'));
  assert.ok(!Object.values(ch.scenes).some(s => s.exits.some(e => e.breakthrough)), 'no breakthrough at the 鼎');
  assert.equal(ch.scenes['01-cauldron'].exits.find(e => e.id === 'take').memory, 1, 'the 鼎 gives her first memory');
  // 古九 is its own chapter at 沉鼎观 (徐), gated for the Foundation, between 外门 and 冀.
  const zj = c.chapters['00-zhuji'];
  assert.deepEqual([zj.province, zj.gate, zj.first_scene], ['徐', 1, 'j07-ankle'], '今 · 三 opens it, before 09-snow (2026-10-05)');
  // 未 · 序 after it (01-wei, 2026-12-08: the 未来线's seed played as story, tests/weixu.test.mjs).
  assert.deepEqual(Object.keys(c.chapters).filter(id => id < '02').sort(), ['00-prologue', '00-waimen', '00-zhuji', '01-ji', '01-wei']);
  assert.ok(zj.scenes['09-cliff'].exits.find(e => e.id === 'take').breakthrough);
  assert.ok(zj.scenes['09-cliff'].exits.find(e => e.id === 'take').ends === '00-zhuji');
});

test('chapter 3 walks from the Wei to the cauldron under the sea and ends', () => {
  const ch = fresh().chapters['03-qing'];
  assert.equal(ch.opens, null); assert.equal(ch.gate, 3); assert.equal(ch.province, '青');
  const at = Object.values(ch.scenes).map(s => `${s.id}@${s.at}`);
  assert.deepEqual(at, ['03-arrive@weishui', '03-cauldron@liubo', '03-deep@liubo', '03-end@liubo', '03-shore@penglai', '03-town@linzi']);
  assert.ok(ch.scenes['03-end'].exits.some(e => e.ends === '03-qing'));
  assert.ok(ch.scenes['03-cauldron'].exits.find(e => e.id === 'take').breakthrough);
  assert.deepEqual(ch.scenes['03-shore'].buttons, ['subdue', 'riddle', 'enough']);
});

test('every scene carries its recap, every chapter an intro and a mystery — the 九鼎录\'s lines, both languages', () => {
  const c = fresh();
  for (const ch of Object.values(c.chapters)) {
    for (const k of ['intro', 'mystery']) assert.ok(ch[k]?.zh && ch[k]?.en, `${ch.id} ${k}`);
    for (const s of Object.values(ch.scenes)) assert.ok(s.recap?.zh && s.recap?.en, `${s.id} recap`);
  }
});

test('chapter 4 walks from the Si to the cauldron under Pengcheng and ends', () => {
  const ch = fresh().chapters['04-xu'];
  assert.equal(ch.opens, null); assert.equal(ch.gate, 4); assert.equal(ch.province, '徐');
  const at = Object.values(ch.scenes).map(s => `${s.id}@${s.at}`);
  assert.deepEqual(at, ['04-arrive@sishui', '04-cauldron@siyuan', '04-deep@siyuan', '04-end@siyuan', '04-mouth@sikou', '04-town@pengcheng']);
  assert.ok(ch.scenes['04-end'].exits.some(e => e.ends === '04-xu'));
  assert.ok(ch.scenes['04-cauldron'].exits.find(e => e.id === 'take').breakthrough);
  assert.deepEqual(ch.scenes['04-mouth'].buttons, ['subdue', 'riddle', 'swim']);
});

test('chapter 9 is the ending: no gate and no breakthrough, 定鼎 marked on the chapter, the last button asks her', () => {
  const c = fresh(), ch = c.chapters['09-yu'];
  assert.equal(ch.gate, null); assert.equal(ch.province, '豫'); assert.equal(ch.opens, null);
  assert.deepEqual(ch.ending, { id: 'dingding', title: { zh: '定鼎', en: 'The Cauldrons Set' } });
  assert.ok(!Object.values(ch.scenes).some(s => s.exits.some(e => e.breakthrough)));
  assert.equal(Object.keys(c.chapters).sort().at(-1), '09-yu', 'nothing after it');
  const end = ch.scenes['09-end'];
  assert.deepEqual(end.buttons, ['ask']);
  assert.ok(end.exits.every(e => e.ends === '09-yu'));
  assert.equal(end.at, 'luoyi', 'the nine are set on the footings at 洛邑');
  // every province has its chapter, each chapter its elite
  assert.deepEqual(Object.values(c.chapters).map(x => x.province).sort(), ['兖', '冀', '冀', '徐', '徐', '徐', '徐', '扬', '梁', '荆', '豫', '雍', '青'].sort());
});

// Every line of Yinyue's from chapter 3 on has its narration for the player who never rang the bell.
test('from chapter 3 on, every line of Yinyue\'s carries its alone', () => {
  const c = fresh();
  for (const ch of Object.values(c.chapters).filter(x => x.id >= '03')) {
    for (const s of Object.values(ch.scenes)) {
      const lines = [...(s.lines ?? []), ...s.exits.flatMap(e => e.beat ?? [])].filter(l => l.who === 'yinyue');
      for (const l of lines) assert.ok(l.alone?.zh && l.alone?.en, `${s.id}: ${l.text.zh}`);
    }
  }
});

// ── Made worlds ──
import { WORLD, lintMadeWorld, overlayWorld, madeWorldsDir } from '../scripts/content.mjs';

const outline = () => JSON.parse(JSON.stringify(loadContent().templates.world));

test('the made-world template is playable over the shipped world', () => {
  assert.deepEqual(lintMadeWorld(outline(), loadContent()), []);
  assert.equal(WORLD.places[1], 8);
});

test('a made world: a shipped id, a base province, a road that does not come back, a creature with art, a word the harness lacks', () => {
  const base = loadContent();
  const a = outline(); a.id = 'jiuding';
  assert.ok(has(lintMadeWorld(a, base), 'jiuding is a shipped world'));
  const b = outline(); b.province.id = '冀';
  assert.ok(has(lintMadeWorld(b, base), 'province: id must be lowercase'));
  const m = outline(); m.creatures[0].id = 'map';
  assert.ok(has(lintMadeWorld(m, base), 'map names the world'));
  const c = outline(); c.places[0].roads = ['bell'];
  assert.ok(has(lintMadeWorld(c, base), 'does not come back'));
  const d = outline(); d.creatures[0].art = 'art/x.png';
  assert.ok(has(lintMadeWorld(d, base), 'art is drawn later'));
  const e = outline(); e.words = { hitpoints: { zh: '血', en: 'HP' } };
  assert.ok(has(lintMadeWorld(e, base), 'word hitpoints: is not an id the harness has'));
  const f = outline(); f.cast = ['dragon'];
  assert.ok(has(lintMadeWorld(f, base), 'dragon is not in the bestiary'));
  const g = outline(); g.scene.exits[1].grant = { table: 'scene', progress: 50 };
  assert.ok(has(lintMadeWorld(g, base), 'grant only from branch'));
  const h = outline(); h.premise.zh = '韩立来到云梦泽';
  assert.ok(has(lintMadeWorld(h, base), 'names 韩立'));
});

test('a made world lays its story over the base: its province, its creatures marked, one stub chapter, the opening scene', () => {
  const base = loadContent();
  const o = outline();
  const merged = overlayWorld(base, { ...o, opening: o.scene.id, made: true }, {
    dictionary: { words: { progress: { zh: '道行', en: 'the Way' } }, provinces: { yunmeng: o.province.name } },
    creatures: { creatures: o.creatures },
    places: { yunmeng: { province: 'yunmeng', start: o.start, places: o.places } },
    scenes: { [o.scene.id]: o.scene },
  });
  assert.equal(merged.world.made, true);
  assert.equal(merged.dictionary.words.progress.zh, '道行');
  assert.equal(merged.dictionary.words.wealth.zh, base.dictionary.words.wealth.zh, 'unrenamed words are the base\'s');
  assert.deepEqual(Object.keys(merged.places), ['yunmeng'], 'only its own province is on the map');
  assert.ok(merged.creatures.creatures.some(c => c.id === 'fuzhu') && merged.creatures.creatures.find(c => c.id === 'lushu').made);
  assert.deepEqual(Object.keys(merged.chapters), ['story']);
  assert.equal(merged.chapters.story.first_scene, null);
  // The base's ladder, less 零层: a made world has no 小周天 to leave it by (content.mjs withoutZero).
  assert.deepEqual(merged.ladder.tiers.slice(1), base.ladder.tiers.slice(1));
  assert.deepEqual(merged.ladder.tiers[0].steps.zh, base.ladder.tiers[0].steps.zh.slice(1));
  assert.deepEqual(merged.ladder.tiers[0].thresholds, base.ladder.tiers[0].thresholds.slice(1));
  assert.equal(merged.ladder.tiers[0].zero, undefined);
  assert.equal(merged.ladder.caps, base.ladder.caps);
  assert.ok(madeWorldsDir().endsWith('/data/worlds'));
});

test('every item kind has a word in both languages: a shelf never says robe · 防 +1 in the Chinese game (live, 2026-09-29)', () => {
  const c = fresh();
  const words = loadWorld('jiuding').dictionary.words;
  for (const kind of new Set(c.items.items.map(i => i.kind))) {
    assert.ok(words[kind]?.zh && words[kind]?.en, `dictionary word for ${kind}`);
  }
});

test('a level\'s `teach` names only moments it has its own line for — a teaching moment is never asked of her, so with no line it would say nothing (review 2026-10-21)', async () => {
  const fs = await import('node:fs'), path = await import('node:path');
  const world = loadContent().dir, dir = path.join(world, 'levels');
  const tables = [
    ...fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).levels ?? []]),
    ...JSON.parse(fs.readFileSync(path.join(world, 'games.json'), 'utf8')).games.map(g => [`games.json ${g.id}`, Array.isArray(g.levels) ? g.levels : []]),
  ];
  let seen = 0;
  // (A rope level's `teach` is its own how-to line, {zh, en} — not a list of moments.)
  for (const [where, levels] of tables) for (const l of levels) for (const m of Array.isArray(l?.teach) ? l.teach : []) {
    seen += 1;
    assert.ok(l.moments?.[m]?.length, `${where} ${l.id}: teaches ${m} with no line of its own`);
  }
  assert.ok(seen > 0, '药园 · 头一夜\'s huge is read');
});
