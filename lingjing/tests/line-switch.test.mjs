// A line switch (Hanli, 2026-10-15, 今 · 二 → 古五: 「这个截图是从今线切回古线的第一幕. 感觉不太对.
// 太突然了... 今线感觉还没结束.」 and 「刚才今线没完就跳回了古, 然后又跳回了今」).
//
// j04-dog's last tap put him back on the open map at 柴房, the 古 place he had stood on before
// the interlude: 孙二狗's charm board (an errand hosted there) stood on the stage, 第五回's 「完」,
// seal and opening passage all left behind a walk to 石门 — where, under 「今 · 二 · 完」, the 今
// picture came back. And inside the interlude, between the 罚球 board and the next passage, the 古's
// 下一步 card (「去沉鼎秘境 · 石门」, the 货郎) could stand a moment on 沈芒's stage.
//
// The rule now, both ways:
// - 今 → 古: the step out of an interlude's last scene puts him where the 古 scene it was spliced
//   before stands (core.mjs backFromSide). There the turn plays in order: the old 回's 「完」, the
//   new 回's seal, the scene's opening passage, and only then its choices and games.
// - 古 → 今: while a 今 scene is on, nothing of the 古 place shows — its hosted boards, its
//   errands, its beasts, its 下一步 (stage.mjs onSide, withNext) — there 下一步 is the 今 scene's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { look, move, resolve } from '../scripts/rules.mjs';
import { fitWorld } from '../scripts/state.mjs';
import { huiOf, sceneHui } from '../scripts/rules/hui.mjs';
import { jiudingBrief } from '../scripts/rules/inkmap.mjs';
import { stageCards, stageSlots, withNext } from '../scripts/stage.mjs';
import { afterBook, atTurn, atTurnCards } from '../scripts/queue.js';
import { WORDS, cardHtml } from '../scripts/cards.js';
import { boardsFor, walk } from './prologue.mjs';
import { earnedFor } from './earn.mjs';

const content = loadContent();
const NOW = new Date('2026-10-15T16:00:00Z');
const ctx = { now: NOW, quests: [] };
const fixture = (name) => { const d = JSON.parse(fs.readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8')); return d.state ?? d; };
const sceneOf = (id) => Object.values(content.chapters).map((ch) => ch.scenes[id]).find(Boolean);
const jin = (id) => huiOf(content, sceneHui(content, id))?.line === 'jin';
const fresh = (s) => ({ ...s, stamina: 100, stamina_at: NOW.toISOString() });

/* 古四 over at 药园 (wm-diyilu), 药园残株 taken (the night watch behind it): its board (碾药) is open AT 药园. Until D-7
   (2026-12-19) this was 码柴 at the 柴房 (and 孙二狗's charm before D-2): an errand that hosts its board at a 古 place. */
const PLACE = 'yaoyuan', BOARD = 'yunlong-nianyao', HELD = 'xu-yaoyuan-canzhu';
const WAIMEN = ['wm-ahe', 'wm-jiangtang', 'wm-zhoutian', 'wm-qingshi', 'wm-yaoyuan', 'wm-chaifang', 'wm-danlu', 'wm-diyilu'];
function atPlace(scene, passed = []) {
  const s = fixture('waimen');
  // fitWorld: as a save loads — the scene it stands in has its boards offered (j04-gym's 聊天, 2026-10-22)
  return fitWorld(fresh({ ...s, tell_owed: [], scene, place: PLACE, node: null,
    done_scenes: [...s.done_scenes.filter((x) => !WAIMEN.includes(x)), ...WAIMEN, ...passed],
    quests: { ...(s.quests ?? {}), 'xu-yaoyuan-shouye': { took: '2026-10-15', have: {}, done_at: '2026-10-15T12:00:00.000Z' }, [HELD]: { took: '2026-10-15', have: {} } } }), content);
}
const kinds = (cards) => cards.map((c) => `${c.card}${c.id ? `:${c.id}` : ''}`);
const hosted = (cards) => cards.filter((c) => c.card === 'board' && c.id === BOARD || ['next', 'offer', 'duel', 'creature', 'hexagram', 'goal', 'handed', 'road'].includes(c.card));

/* 下一步 on a 今 scene: the scene's own ways on — no 古 goal, road, errand, book or 货郎. */
function assertJinNext(l, scene) {
  const html = cardHtml({ card: 'next' }, { look: l, words: WORDS.zh, lang: 'zh' });
  for (const t of l.scene.panel.taps) assert.ok(html.includes(`data-panel-exit="${t.id}"`), `${scene}: its way on ${t.id}`);
  assert.ok(!/data-go|data-book/.test(html), `${scene}: no 古 road or book — ${html}`);
  if (l.waypoint?.text) assert.ok(!html.includes(l.waypoint.text), `${scene}: no 古 goal`);
  assert.ok(!/石门|秘境|找事做|货郎/.test(html), `${scene}: ${html}`);
}

test('the 药园 holds a game of its own: 药园残株\'s board, open there on the open map', () => {
  const l = look(atPlace(null, ['j04-gym', 'j04-trial', 'j04-line', 'j04-dog']), content, ctx);
  assert.ok(kinds(l.stage).includes(`board:${BOARD}`), kinds(l.stage).join());
});

test('a 今 interlude played with the 古 place holding a game: that game, its errands and its 下一步 never stand while 沈芒\'s scenes are on', () => {
  let s = atPlace('j04-gym');
  const seen = [];
  for (let n = 0; n < 6 && jin(s.scene); n += 1) {
    const l = look(s, content, ctx);
    assert.equal(l.place.id, PLACE, 'the 古 place stays under the save while the 今 runs (it moves nothing)');
    assert.deepEqual(kinds(hosted(l.stage)), [], `${s.scene}: ${kinds(l.stage).join()}`);
    // The page's own 下一步 (lingjing.js stageNow → withNext) never adds the 古's either — not even
    // with the scene's game played and its way on not yet taken (the moment after the 罚球): on an
    // empty 今 stage it is the 今 scene's own way on, tapped as the scene card's, and nothing of the 古.
    assert.deepEqual(kinds(withNext(l, [])), ['next'], `${s.scene}: 下一步 on a side line`);
    assertJinNext(l, s.scene);
    seen.push(s.scene);
    const exit = sceneOf(s.scene).buttons[0];
    s = walk(s, [...boardsFor(s, content, exit), ['resolve', { exit }]], content, NOW);
    if (jin(s.scene) && s.tasks) {
      const won = look(s, content, ctx);
      const rest = won.stage.filter((c) => c.card !== 'panel'), added = withNext(won, rest);
      assert.deepEqual(kinds(added.filter((c) => c.card !== 'next')), kinds(rest), `${s.scene}: nothing of the 古 added`);
      if (added.some((c) => c.card === 'next')) assertJinNext(won, s.scene);
    }
  }
  assert.deepEqual(seen, ['j04-gym', 'j04-trial', 'j04-line', 'j04-dog']); // j04-trial: the tryouts split off 2026-10-26
  assert.equal(s.scene, 'wm-mijing');
});

test('今 → 古: the interlude\'s last tap puts him at the 古 scene\'s place, where 「完」, the seal and the passage come before any game', () => {
  const at = atPlace('j04-dog', ['j04-gym', 'j04-trial', 'j04-line']);
  const s = resolve({ ...at, tasks: { ...at.tasks, 'jin-xisi': { status: 'done' }, 'jin-jidan': { status: 'done' } } }, content, ctx, { exit: 'on' }).state; // 吸四吐六 played (2026-10-26); 鸡蛋 after it (2026-12-10)
  assert.deepEqual([s.scene, s.place], ['wm-mijing', 'shimen'], 'carried to 石门, never left at 药园');
  const l = look(s, content, ctx);
  assert.equal(l.chapter.close?.id, 'j04', '「今 · 二 · 完」 stands');
  assert.equal(l.chapter.close.title, '今 · 二 · 完');
  assert.equal(l.chapter.hui, 'h07', 'and the 回 now beginning is 第五回');
  assert.ok((s.tell_owed ?? []).includes('scene/wm-mijing'), 'the scene\'s opening passage is owed');
  assert.ok(!kinds(l.stage).includes(`board:${BOARD}`), '药园\'s board is not here');
  // The page at the turn: the 「完」 alone (queue.js atTurnCards), nothing queued behind it.
  const held = atTurnCards(l.stage, { turn: atTurn({ closeUp: true }), ahead: true });
  assert.deepEqual(stageSlots(l, held).main.map((c) => c.card), ['closed']);
  assert.equal(stageSlots(l, held).footer.waiting, 0);
  // 「完」 put away, the seal on its way: still the turn — the passage waits for the seal.
  assert.equal(atTurn({ closeUp: false, sealOwed: true }), true);
  // The seal played, the passage told: no game stands over it (queue.js afterBook), and only then the scene's own.
  const withGame = [...l.stage.filter((c) => c.card !== 'closed'), { card: 'board', id: BOARD }];
  assert.ok(!afterBook(withGame, true).some((c) => c.card === 'board'), 'a board waits for the passage');
  // then the scene card and the scene's own board (老蔫, 全文后的小游戏 第二批 2026-10-26; 交 / 不交 wait on it)
  assert.deepEqual(stageSlots(l, afterBook(l.stage.filter((c) => c.card !== 'closed'), false)).main.map((c) => c.card), ['panel', 'board'], 'then the scene card and its board');
  // Only the place moved: the scene is the waypoint it always was, and he may walk off it.
  const off = move(s, content, ctx, { place: 'waimen' });
  assert.equal(off.result.ok, true, JSON.stringify(off.result).slice(0, 200));
});

test('every interlude hands into its 古 scene\'s place — the turn ahead of Hanli (古六 → 今 · 三 → 古七) included', () => {
  const ends = [];
  for (const ch of Object.values(content.chapters)) for (const sc of Object.values(ch.scenes)) {
    if (!jin(sc.id)) continue;
    for (const e of sc.exits ?? []) if (e.next && !jin(e.next)) ends.push({ ch, sc, e });
  }
  assert.deepEqual(ends.map(({ sc }) => sc.id).sort(), ['j01-retest', 'j04-dog', 'j07-chenmai', 'j09-dongzhi']);
  for (const { ch, sc, e } of ends) {
    const into = sceneOf(e.next);
    assert.ok(into.at, `${e.next} stands somewhere`);
    const elsewhere = ch.map?.places?.find((p) => p !== into.at) ?? 'nowhere';
    const base = fixture('waimen');
    // The scene's game already played (its way on waits on it).
    const played = e.needs?.task ? { [e.needs.task]: { status: 'done', period: 'once', done_at: NOW.toISOString() } } : {};
    const s = fresh({ ...base, chapter: ch.id, scene: sc.id, place: elsewhere, tell_owed: [], node: null, tasks: { ...base.tasks, ...played } });
    const r = resolve(earnedFor(content, s, e.id), content, ctx, { exit: e.id });
    assert.equal(r.result.ok, true, `${sc.id}/${e.id}: ${JSON.stringify(r.result).slice(0, 200)}`);
    assert.deepEqual([r.state.scene, r.state.place], [into.id, into.at], `${sc.id}/${e.id} → ${into.id}`);
  }
});

test('古 → 今 keeps him where he stood: a 今 scene stands nowhere on the map', () => {
  const before = atPlace('wm-diyilu');
  // set down here by hand: loaded as a save is, the scene offers its board (喂饭桶 · 一根牛骨头, 2026-10-21) as arriving would
  let s = fitWorld({ ...before, done_scenes: before.done_scenes.filter((x) => x !== 'wm-diyilu') }, content);
  // 第一路's way on, split 2026-10-26 (全文后的小游戏): the patrol, the hearing, the reckoning, the 饭桶's 保命 — each by its board
  for (const exit of ['save', 'morning', 'reckoning', 'realm', 'enter']) s = walk(s, [...boardsFor(s, content, exit), ['resolve', { exit }]], content, NOW);
  assert.deepEqual([s.scene, s.place], ['j04-gym', 'chaifang'], 'where 第一路 left him (its scene stands at 柴房)');
  const l = look(s, content, ctx);
  assert.equal(l.chapter.close?.id, 'h05', '第四回 · 完 first');
  assert.deepEqual(kinds(hosted(l.stage)), [], kinds(l.stage).join());
});

test('a chapter opened by a 今 interlude unfolds its 古 map only once the 古 scene is reached (徐州 over 沈芒\'s hospital bed, live 2026-10-15)', () => {
  const base = fixture('zhuji-cliff');
  // 今三's last scene since 2026-10-26: j07-chenmai (the hospital door, the morning count)
  const inJin = fresh({ ...base, chapter: '00-zhuji', scene: 'j07-chenmai', place: 'houshan', unfolded: [], tell_owed: [], node: null,
    done_scenes: base.done_scenes.filter((x) => !Object.keys(content.chapters['00-zhuji'].scenes).includes(x)).concat(['j07-ankle', 'j07-dark', 'j07-guan']),
    ended: (base.ended ?? []).filter((x) => x !== '00-zhuji'), tasks: { ...base.tasks, 'jin-pulse': { status: 'done', period: 'once', done_at: NOW.toISOString() }, 'jin-chenmai': { status: 'done', period: 'once', done_at: NOW.toISOString() } } });
  assert.equal(look(inJin, content, ctx).scene.line, 'jin');
  assert.equal(jiudingBrief(content, inJin).unfold?.walk, false, 'no 古 map unfolds on 沈芒\'s stage');
  const back = resolve(inJin, content, ctx, { exit: 'out' }).state;
  assert.deepEqual([back.scene, back.place], ['09-snow', 'chaifang']);
  assert.deepEqual(jiudingBrief(content, back).unfold, { chapter: '00-zhuji', title: jiudingBrief(content, back).unfold.title, walk: true }, 'back on the 古, the chapter\'s map unfolds');
});
