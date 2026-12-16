// 秘境 mode (Hanli, 2026-10-15: 「yes」): a key beat that declares `sealed` is an instance.
// Inside, its rooms are the whole map (a plate drawn in ink), a way out is refused in-world,
// the world outside — errands, the 令, chores, the 货郎, the 机缘, festival, 节气, sky — is
// frozen and kept out of Look, the 事 book's goal is the scene's own, the header reads the
// book's day or night, and the stage shows the rooms' own paintings. It all comes back on the
// way out. Declared in chapter.json; no rule names the 沉鼎秘境.
import { stateAt } from '../tools/story-fights.mjs';
import { lookahead } from '../tools/trial-sim.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { migrate, newState } from '../scripts/state.mjs';
import { duel, look, move, resolve, task, win, VERBS } from '../scripts/rules.mjs';
import { act, battle, begin, foeTurn, offers, tokenOf } from '../scripts/battle.js';
import { stagePick, atmosOf } from '../scripts/atmos.js';
import { placeArtOf } from '../scripts/placeart.js';
import { plateHtml } from '../scripts/plate.js';
import { walk, TO_OPEN } from './prologue.mjs';
import { levelFor } from '../scripts/rules/series.mjs';
import { earnedFor } from './earn.mjs';

const content = loadContent();
const CH = content.chapters['00-waimen'];
const SEALED = CH.beats.find(b => b.sealed).sealed;
const DAY1 = new Date('2026-09-29T09:00:00');
const ctx = (now = DAY1) => ({ now, quests: [] });
const fresh = (s, now = DAY1) => ({ ...s, stamina: 100, stamina_at: now.toISOString() });
const opened = () => fresh(walk(newState(content, 'zh', DAY1), TO_OPEN, content, DAY1));
const won = (s, id) => ({ ...s, wins: { ...s.wins, [id]: DAY1.toISOString() } });
function must(fn, s, args, now = DAY1) {
  const out = fn(fn === resolve ? earnedFor(content, s, args?.exit) : s, content, ctx(now), args);
  assert.equal(out.result.ok, true, `${fn.name} ${JSON.stringify(args)} at ${s.scene}@${s.place}: ${JSON.stringify(out.result).slice(0, 300)}`);
  return out.state ?? s;
}
/* At the stone door with an errand below the mountain in hand (its 令) and a 机缘 live. */
function atDoor() {
  const s = opened();
  const until = new Date(DAY1.getTime() + 2 * 3600000).toISOString();
  return {
    ...s, chapter: '00-waimen', scene: 'wm-mijing', place: 'shimen', wealth: 10, tier: 'qi', step: 2, progress: 40, // 古五 at the book's 二层
    // The hand the road deals by the 秘境 (tools/story-fights.mjs h07): the starter, 小狰 and a card from each win.
    cards: stateAt('h07').cards, cast: ['zheng'],
    done_scenes: [...s.done_scenes, 'wm-ahe', 'wm-jiangtang', 'wm-zhoutian', 'wm-qingshi', 'wm-chaifang', 'wm-danlu', 'wm-diyilu'],
    quests: { ...s.quests, 'xu-ahe-lixi': { took: '2026-09-29', have: { 1: 1 } } },
    pass: { quest: 'xu-ahe-lixi', to: 'fangshi', places: ['fangshi', 'shanlu', 'dukou'] },
    chance: { day: '2026-09-29', place: 'shanlu', until },
    // 古五's boards before the door (全文后的小游戏 第二批 2026-10-26): 老蔫 at wm-mijing, 阿禾's 口子 and 孙二狗 at wm-kouzi
    tasks: { ...s.tasks, 'mijing-laonian': { status: 'done' }, 'kouzi-crowd': { status: 'done' }, 'kouzi-ergou': { status: 'done' } },
  };
}
// Through the door: 交 at wm-mijing, wm-kouzi (the gate) and wm-shiting (the hall) at the door, then inside: wm-xiongya,
// the cliff, walked down to from home (2026-10-26, 全文后的小游戏 第二批).
const inside = () => {
  let s = must(resolve, must(resolve, atDoor(), { exit: 'pay' }), { exit: 'gate' });
  s = must(win, s, { id: 'shiting-fanban' });
  s = must(task, s, { action: 'done', id: 'shiting-fanban' });
  return must(resolve, s, { exit: 'cleft' });
};
/* The cliff's board played at the ledge, and on to the 蛫's scene (wm-wangzuo) in the same room. */
function pastCliff(s) {
  s = must(win, s, { id: 'wangzuo-xiongya' });
  s = must(task, s, { action: 'done', id: 'wangzuo-xiongya' });
  return must(resolve, s, { exit: 'down' });
}
const catalog = Object.fromEntries(content.cards.cards.map(x => [x.id, x]));
/* A fight started and played out as the page would, then settled (tests/hunt.test.mjs fightOut). */
function fightOut(state, id, now = DAY1) {
  const started = duel(state, content, ctx(now), { id });
  assert.equal(started.result.ok, true, JSON.stringify(started.result));
  const { setup } = started.result.duel, st = begin(setup, catalog), actions = [];
  for (let guard = 0; guard < 160 && st.outcome === 'open'; guard += 1) {
    if (st.whose === 'foe') { foeTurn(st); continue; }
    // A player who thinks a turn ahead (tools/trial-sim.mjs lookahead): the fights are
    // tuned to be lost often by a careless line (tests/fight-band.test.mjs).
    const pick = lookahead(st, { deep: true }), best = pick.kind === 'end' ? null : { action: pick };
    if (!best) { act(st, { kind: 'end' }, 'you'); actions.push('end'); continue; }
    act(st, best.action, 'you');
    actions.push(tokenOf(best.action));
  }
  const settled = duel(started.state, content, ctx(now), { id, picks: actions.join(',') });
  assert.equal(settled.result.ok, true, JSON.stringify(settled.result));
  return settled;
}

test('the instance is declared in data: rooms, a home, a way-out line, the book\'s days and a goal per scene', () => {
  assert.deepEqual(SEALED.places, ['mijing-kou', 'mijing-xiongya', 'mijing-duanya', 'mijing-yabi', 'mijing-shishi', 'mijing-anhe']);
  assert.equal(SEALED.say.zh, '秘境未开，出不去。');
  const beat = CH.beats.find(b => b.sealed);
  for (const id of beat.scenes.slice(1)) {
    assert.ok(SEALED.places.includes(CH.scenes[id].at), `${id} stands in a room`);
    assert.ok(SEALED.days[id] && SEALED.goals[id]?.zh && SEALED.goals[id]?.en, `${id} has its day and goal`);
  }
  assert.equal(CH.scenes['wm-mijing'].at, 'shimen', 'the entry stands outside, at the door');
  assert.ok(!/秘境|mijing/.test(fs.readFileSync(new URL('../scripts/rules/sealed.mjs', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')), 'no rule names the 秘境');
});

test('entry: through the door he stands in the forking hall, sealed, the 令 and the 机缘 kept', () => {
  const s = inside();
  assert.equal(s.scene, 'wm-xiongya', 'the cliff (its board, 2026-10-26), then the 蛫\'s ledge');
  assert.equal(s.place, SEALED.home);
  assert.equal(s.sealed.id, 'mijing');
  assert.deepEqual(s.pass, atDoor().pass, 'the 令 is frozen, not lost');
  assert.deepEqual(s.chance, atDoor().chance);
});

test('at the door, not yet in: Look names the door, the instance and the stage quest that opens it — never the inside (Hanli 10-27 at 渡口)', () => {
  const s = atDoor();
  const there = look(s, content, ctx()).door;
  assert.deepEqual({ ...there, step: undefined, met: undefined }, { place: { id: 'shimen', name: '沉鼎秘境 · 石门' }, label: SEALED.label.zh, here: true, step: undefined, met: undefined });
  // Walked off to 渡口 with the story still at the door: where he stands is not the door, and 去往 is the open map.
  const away = must(move, fresh(s), { place: 'dukou' });
  const l = look(away, content, ctx());
  assert.equal(l.door.here, false);
  assert.equal(l.sealed, undefined, 'outside');
  assert.ok(l.director.near.some(p => p.id === 'shimen'), 'the door is a road away');
  // Inside, there is no door to name.
  assert.equal(look(inside(), content, ctx()).door, undefined);
});

test('a board hosted on the open map never wears a 秘境 title (Hanli 10-27: 「华容道 · 走出秘境」 at 渡口)', () => {
  const rooms = new Set([...SEALED.places, ...(SEALED.rerun?.rooms ?? [])]);
  for (const d of Object.values(content.places)) for (const p of d.places ?? []) {
    if (rooms.has(p.id)) continue;
    for (const id of p.has?.games ?? []) {
      const t = content.tasks.tasks.find(x => x.id === id);
      for (const lang of ['zh', 'en']) assert.doesNotMatch(String(t?.title?.[lang] ?? ''), /秘境|hidden realm/i, `${p.id} hosts ${id}`);
    }
  }
});

test('the gate: only the rooms open to him; a way out is refused in the instance\'s own words', () => {
  let s = inside();
  for (const place of ['shimen', 'dukou', 'waimen', 'fangshi', 'houshan']) {
    const r = move(s, content, ctx(), { place });
    assert.equal(r.result.ok, false, place);
    assert.equal(r.result.say, '秘境未开，出不去。', place);
  }
  // The stone chamber is behind the wall: not reachable, and not named, until the wall is open.
  assert.equal(move(s, content, ctx(), { place: 'mijing-shishi' }).result.ok, false);
  const l = look(s, content, ctx());
  assert.deepEqual(l.place.plate.spots.map(p => p.id), ['mijing-kou', 'mijing-xiongya', 'mijing-duanya', 'mijing-yabi']);
  assert.ok(!l.place.plate.file, 'no painting: the 去往 list draws it in ink');
  assert.ok(!JSON.stringify(l.place).includes('mijing-shishi'), 'the chamber is not named before the wall opens');
  assert.deepEqual(l.director.near.map(p => p.id), ['mijing-xiongya']);
  // The 凶崖 holds the way down (places' has.guard): the walk stops there, and from there it is refused, until its 犰狳 is beaten
  // (下崖's board cut 2026-10-19 — the standing rule Hanli approved: the climb is the 断崖下 room's line, the book's paragraph).
  const walked = move(s, content, ctx(), { place: 'mijing-duanya' });
  assert.equal(walked.state.place, 'mijing-xiongya');
  assert.match(walked.result.guarded, /犰狳/);
  s = fresh(walked.state);
  assert.equal(move(s, content, ctx(), { place: 'mijing-duanya' }).result.refused, 'guarded');
  const room = look(s, content, ctx());
  assert.equal(room.place.encounter?.creature.id, 'qiuyu', 'the 犰狳 on the stair is the room\'s fight');
  assert.ok(!room.tasks.some(t => t.id === 'mijing-descend'), 'no 下崖 board in the room');
  // Fought for real until won (a loss leaves it there to fight again).
  for (let k = 0; k < 6 && !(s.hunted?.['mijing-xiongya'] >= 1); k += 1) {
    const out = fightOut(fresh(s), look(fresh(s), content, ctx()).place.encounter.game.id);
    s = out.state;
    // At 二层圆满 (the 秘境's door waits on it, rules/gates.mjs) a fight's 修为 is paid as 灵石: a gain either way.
    if (out.result.outcome === 'won') assert.ok(out.result.paid?.progress > 0 || out.result.paid?.converted?.wealth > 0, 'a won fight shows its gain');
  }
  assert.equal(s.hunted['mijing-xiongya'], 1);
  s = must(move, fresh(s), { place: 'mijing-duanya' });
  assert.match(look(s, content, ctx()).place.line ?? '', /顺着崖壁往下爬[\s\S]*塞了一根针[\s\S]*窄窄的石台/, 'the climb told as the room\'s line, then the room');
  assert.equal(look(s, content, ctx()).scene?.id, 'wm-xiongya', 'the scene runs in its room');
  s = pastCliff(s);
  assert.equal(look(s, content, ctx()).scene?.id, 'wm-wangzuo', 'and the 蛫\'s after it, in the same room');
  s = must(resolve, won(s, 'mijing-gui'), { exit: 'open' });
  assert.equal(s.place, 'mijing-yabi', 'the story carries him to its next room');
  assert.ok(look(s, content, ctx()).place.plate.spots.some(p => p.id === 'mijing-shishi'), 'the wall open, the chamber is on the map');
  // The ink plate: seals on paper, the room he stands in marked.
  const html = plateHtml(look(s, content, ctx()).place.plate, { here: '就在此处' });
  assert.match(html, /class="plate ink"/);
  assert.match(html, /spot here/);
});

test('frozen: Look carries nothing of the world outside, and its verbs are refused', () => {
  const s = inside();
  const l = look(s, content, ctx());
  for (const key of ['offers', 'work', 'visitors', 'chance', 'quests', 'kaifu', 'lundao', 'weather', 'season', 'wind']) assert.equal(l[key], undefined, key);
  assert.deepEqual(l.book, []);
  assert.equal(l.place.pass, undefined);
  assert.equal(l.today.festival, null);
  assert.equal(l.today.jieqi, null);
  assert.equal(l.director.choice?.options.some(o => /有差事|交差/.test(o.label)) ?? false, false, 'no errand offered in the chat either');
  const q = VERBS.quest(s, content, ctx(), { action: 'take', id: 'xu-sun-charm' });
  assert.equal(q.result.refused, 'sealed');
  assert.equal(VERBS.seclude(s, content, ctx(), {}).result.refused, 'sealed');
});

test('objectives and header: the scene\'s own goal on the goal line, 「沉鼎秘境 · 第一日 · 岔口」', () => {
  let s = inside();
  let l = look(s, content, ctx());
  assert.equal(l.waypoint.text, '下凶崖');
  assert.equal(l.waypoint.place?.id, 'mijing-duanya', '下一步 points to the room inside');
  assert.equal(l.sealed.header, '沉鼎秘境 · 第一日');
  assert.equal(l.sealed.where, '岔口');
  s = { ...s, scene: 'wm-kaikai', place: 'mijing-shishi', done_scenes: [...s.done_scenes, 'wm-wangzuo', 'wm-kunzhen', 'wm-shishi', 'wm-xirang'] };
  l = look(s, content, ctx());
  assert.equal(l.sealed.header, '沉鼎秘境 · 第二夜');
  assert.equal(l.sealed.day.unit, 'night');
  assert.equal(l.waypoint.text, '守在土里，等息壤长成');
  const en = look({ ...s, lang: 'en' }, content, ctx());
  assert.equal(en.sealed.header, 'The Sunken Cauldron realm · Night 2');
});

test('backdrop: the room\'s own painting outranks the festival and the 节气; no weather, season or wind over it', () => {
  const table = content.backdrops ?? JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/backdrops.json', import.meta.url), 'utf8'));
  const art = placeArtOf(table, { at: 'mijing-shishi', name: '沉鼎秘境 · 石室' });
  assert.equal(art.src, 'art/places/mijing-shishi.webp');
  const ctxPick = { place: { backdrop: art.src }, festival: { backdrop: 'art/fest/chongyang.webp' }, term: 'hanlu', table: { terms: { hanlu: 'art/terms/hanlu.webp' } }, weather: { kind: 'rain' } };
  assert.equal(stagePick(ctxPick).tier, 'festival', 'outside, the festival wins');
  assert.deepEqual(stagePick({ ...ctxPick, sealed: true }), { tier: 'sealed', art: art.src });
  assert.equal(stagePick({ ...ctxPick, sealed: true, place: null }).art, null, 'no room painting: paper, never the festival');
  for (const id of SEALED.places) assert.ok(placeArtOf(table, { at: id, name: '' }), `${id} has a painting`);
  assert.deepEqual(atmosOf(null, null, { indoor: true }).particles, []);
});

test('exit: the last scene done, he walks back with the others — errands, the 令 and the 机缘 back, its time kept', () => {
  let s = inside();
  const later = new Date(DAY1.getTime() + 30 * 3600000); // a day and more inside
  s = { ...s, scene: 'wm-chu', place: 'mijing-yabi', done_scenes: [...s.done_scenes, 'wm-xiongya', 'wm-wangzuo', 'wm-kunzhen', 'wm-shishi', 'wm-xirang', 'wm-kaikai'] };
  assert.equal(look(s, content, ctx(later)).sealed.header, '沉鼎秘境 · 第三日');
  // Out through the door onto the riverbed (wm-hetan), then home: the seal lets go. (阿禾's chat there, chu-ahe, left with jinchat 2026-12-15:
  // the passage reads whole, the one board is 泥甸.)
  const met = must(resolve, fresh(s, later), { exit: 'out' }, later);
  assert.equal(met.scene, 'wm-hetan');
  assert.ok(met.sealed, 'still inside at the door, until the last board of the riverbed is done');
  const chat = met;
  const out = must(resolve, must(task, must(win, chat, { id: 'hetan-nidian' }, later), { action: 'done', id: 'hetan-nidian' }, later), { exit: 'rest' }, later);
  assert.equal(out.sealed, undefined, 'the seal let go');
  assert.equal(out.place, CH.map.home, 'back inside the 观');
  assert.deepEqual(out.pass, atDoor().pass, 'the 令 is back');
  assert.equal(out.chance.day, '2026-09-30', 'the 机缘 moved to the day he came out');
  assert.equal(new Date(out.chance.until) - later, 2 * 3600000, 'with the two hours it had left at the door');
  const l = look(out, content, ctx(later));
  assert.equal(l.sealed, undefined);
  assert.ok(l.book.some(q => q.id === 'xu-ahe-lixi'), 'the errand is in the book again');
  assert.equal(l.place.pass?.quest, 'xu-ahe-lixi');
});

test('an old save mid-秘境 (Hanli\'s, 2026-10-15: wm-kunzhen, standing at the door, a 令 held) loads straight into sealed mode', () => {
  const raw = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/mijing-kunzhen.json', import.meta.url), 'utf8'));
  const s = migrate({ lang: 'zh', ...raw }, content);
  const woke = VERBS.look(s, content, ctx(new Date('2026-10-15T15:00:00')), {});
  const saved = woke.state;
  assert.ok(saved, 'the first Look writes the seal on the save');
  assert.equal(saved.place, 'mijing-yabi', 'set in its scene\'s room');
  assert.equal(saved.sealed.id, 'mijing');
  assert.deepEqual(saved.pass, raw.pass, 'the 令 is frozen, not lost');
  const l = woke.result;
  assert.equal(l.scene?.id, 'wm-kunzhen');
  assert.equal(l.place.pass, undefined);
  assert.deepEqual(l.book, []);
  assert.equal(l.sealed.header, '沉鼎秘境 · 第一日');
  assert.equal(l.waypoint.text, '活着从崖口边脱身');
  assert.ok(l.tasks.some(t => t.id === 'mijing-zhenyan'), 'the 困阵 board stands for him');
  // Already sealed at this scene before the board was declared (in when 秘境 mode landed, before its rooms): still offered.
  const was = migrate({ lang: 'zh', ...raw, place: 'mijing-yabi', sealed: { id: 'mijing', since: '2026-10-15T12:00:00.000Z', scene: 'wm-kunzhen' } }, content);
  const again = VERBS.look(was, content, ctx(new Date('2026-10-15T15:00:00')), {});
  assert.equal((again.state ?? was).tasks?.['mijing-zhenyan']?.status, 'offered', 'the board is on the save as it loads');
  assert.ok(again.result.tasks.some(t => t.id === 'mijing-zhenyan' && t.status === 'offered'), 'and stands for him');
});

test('the rooms hold play between the beats: the 岔口 holds none (its 华容道 left 2026-12-16), the 凶崖\'s 犰狳 (下崖 told since 10-19), the 困阵\'s 撒豆 side path, the dry river\'s 合窳 and its herbs past the beasts (撒豆冲关)', () => {
  const place = id => content.places['徐'].places.find(p => p.id === id);
  assert.equal(place('mijing-kou').has.games, undefined, 'the 岔口\'s 华容道 left 2026-12-16: the room holds no board');
  assert.equal(place('mijing-xiongya').has.pool, 'mijing-ya');
  assert.equal(place('mijing-xiongya').has.games, undefined, '下崖 cut 2026-10-19: the 犰狳 alone holds the stair');
  assert.deepEqual(place('mijing-anhe').has, { pool: 'mijing-anhe', games: ['mijing-gather'] });
  const pools = content.places['徐'].pools;
  assert.deepEqual(pools['mijing-anhe'].beasts.map(b => b.creature), ['heyu', 'qiuyu']);
  // 「左手边那块石头。按下去。」: 「三天。」 waits on the binding — a 撒豆布阵 side path since 2026-12-15 (a 五子棋 since 10-19, 洛书 before).
  let s = { ...inside(), scene: 'wm-kunzhen', place: 'mijing-yabi', done_scenes: [...inside().done_scenes, 'wm-xiongya', 'wm-wangzuo'] };
  // Reached as an old save reaches it: the first Look writes what it is offered there.
  s = VERBS.look(s, content, ctx(), {}).state ?? s;
  const l = look(s, content, ctx());
  const board = l.tasks.find(t => t.id === 'mijing-zhenyan');
  assert.equal(board?.game, 'sadoushou', 'the 撒豆布阵 side path stands with the scene (offered on reaching it, an old save too)');
  assert.equal(board.deal.lv, 'bz-shishi-bing', 'its fixed ladder level (tools/story-ladder.mjs)');
  assert.match(board.how, /岔路上撒一把豆/);
  assert.equal(resolve(s, content, ctx(), { exit: 'go' }).result.refused, 'needs');
  s = must(win, s, { id: 'mijing-zhenyan' });
  s = must(task, s, { action: 'done', id: 'mijing-zhenyan' });
  s = must(resolve, s, { exit: 'go' });
  assert.equal(s.scene, 'wm-shishi', 'the chamber first: 阿禾\'s 隐身符 (2026-10-26), then wm-xirang\'s fight');
  // The dry river opens once the binding is behind him: its beasts and its gleaning.
  s = must(move, fresh(s), { place: 'mijing-anhe' });
  const r = look(s, content, ctx());
  assert.ok(['heyu', 'qiuyu'].includes(r.place.encounter?.creature.id));
  // 拾遗 is 撒豆冲关 since 2026-10-20 (割藤 deleted with the 饭桶's old play); since the 撒豆 rebuild (2026-12-11) its series deals
  // it by his realm (games.json series.sadou, rules/series.mjs levelFor), and the win is recorded as played.
  const glean = r.tasks.find(t => t.id === 'mijing-gather');
  assert.equal(glean?.game, 'sadou');
  assert.equal(glean.deal.lv, levelFor(content, s, 'sadou', { place: 'mijing-gather', now: DAY1 })?.id, 'the series\' level for him');
  assert.ok(glean.deal.lv, 'a level, not none');
  s = must(win, s, { id: 'mijing-gather', stars: 3 });
  assert.ok(s.series?.sadou?.seen?.includes(glean.deal.lv), 'the series records it played');
  const paid = must(task, s, { action: 'done', id: 'mijing-gather' });
  assert.equal(paid.bag.lingzhi, (s.bag.lingzhi ?? 0) + 1, 'gleaning pays a herb');
  assert.ok(paid.wealth > s.wealth, 'and stones');
});

// 下崖 and the old 拾遗 board: their games deleted 2026-10-19 (「没用在游戏中的, 都删了吧」) — the climb is the room's line, 拾遗 a 割藤.

// 古五 (2026-10-15): wm-chu is told outside the stone door, and the header read 「崖壁」, its room. The header
// takes where the scene says it is told; a scene saying its room is the room.
test('the header inside: the scene\'s own place where it says one, else the room', () => {
  const s = inside();
  const at = (scene, place) => look({ ...s, scene, place }, content, ctx()).sealed?.where;
  assert.equal(at('wm-chu', 'mijing-yabi'), '秘境石门外');
  assert.equal(at('wm-kunzhen', 'mijing-yabi'), '崖壁');
  assert.equal(at('wm-xirang', 'mijing-shishi'), '石室');
});
