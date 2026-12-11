// 未 · 序 played as story (Hanli, 2026-12-08: 「未来篇是否可以作为游戏的一部分, 可以没有小游戏, 但让玩家在游戏里读一下」 ·
// 「和其他游戏剧情一样」): the book's last page of 卷一 is its own chapter, 01-wei, after 古九 — three scenes of the book's
// passage, no board, no fight, nothing paid — and 卷一 ends on it (the 通关 card, tests/tongguan.test.mjs). Before, it
// was a coda offered as book text only (rules/coda.mjs, retired). The lock: no published entry of a 卷 the game plays is
// reachable by nobody — every one is a scene's. And a save already waiting at 古九's end walks into it on its next Look.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { look, resolve, VERBS } from '../scripts/rules.mjs';
import { huiOf, lastPlayed } from '../scripts/rules/hui.mjs';
import { capOf } from '../scripts/rules/cap.mjs';
import { mapOf } from '../scripts/rules/world.mjs';

const content = loadContent();
const NOW = new Date('2026-09-28T12:00:00');
const ctx = (now = NOW) => ({ now, quests: [] });
const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8')).state;
/* 古九's last scene, one step from its end (the way tests/hui.test.mjs reaches it). */
const before = (lang = 'zh') => { const f = fixture('ji-end'); return { ...f, lang, tasks: { ...f.tasks, 'end-sangzi': { status: 'done' }, 'end-liuwan': { status: 'done' } } }; }; // 柳湾's run since 2026-12-10
const step = (s, exit) => { const r = resolve(s, content, ctx(), { exit }); assert.equal(r.result.ok, true, `${s.scene} · ${exit}: ${JSON.stringify(r.result)}`); return r.state; };
const jiEnded = (lang) => step(before(lang), 'rest');
const weiEnded = (lang) => ['morning', 'night', 'close'].reduce(step, jiEnded(lang));
const lookAt = (verbState) => VERBS.look(verbState, content, ctx(), {});

/* Every published entry of a 卷 the game plays that no scene plays. */
function unplayed(c) {
  const played = new Set(Object.values(c.chapters).flatMap(ch => Object.values(ch.scenes ?? {})).map(sc => huiOf(c, sc.hui)?.id));
  return (c.book.volumes ?? []).filter(v => lastPlayed(c, v.id)).flatMap(v => v.hui.filter(h => !h.draft && !played.has(h.id)).map(h => h.id));
}

test('the lock: every published entry of a 卷 the game plays is a scene\'s — 未 · 序 too — and an entry nobody plays fails it', () => {
  assert.deepEqual(unplayed(content), []);
  assert.equal(lastPlayed(content, 'juan1'), 'w01', '卷一 ends, for the game, on 未 · 序');
  const wei = content.chapters['01-wei'];
  assert.ok(Object.values(wei.scenes).every(sc => sc.hui === 'w01' && !sc.at && !sc.offers && !(sc.show ?? []).length), 'no place on the map, no board, no fight');
  assert.ok(Object.values(wei.scenes).every(sc => sc.exits.every(e => !e.grant)), 'nothing paid');
  assert.deepEqual(Object.keys(content.chapters).sort().slice(Object.keys(content.chapters).sort().indexOf('01-ji'), Object.keys(content.chapters).sort().indexOf('01-ji') + 3), ['01-ji', '01-wei', '02-yan'], 'it sorts after 古九 and before 卷二');
  // A mutated book: an entry after the last 回, or between two played ones, that no scene plays.
  const vol = content.book.volumes[0];
  const tail = { ...content, book: { ...content.book, volumes: [{ ...vol, hui: [...vol.hui, { id: 'w02', line: 'wei', n: 2, file: 'y.md', huimu: { zh: ['后'], en: ['after'] } }] }] } };
  assert.deepEqual(unplayed(tail), ['w02']);
  const hui = [...vol.hui];
  hui.splice(1, 0, { id: 'j99', line: 'jin', n: 9, file: 'x.md', huimu: { zh: ['无人到'], en: ['nobody'] } });
  assert.deepEqual(unplayed({ ...content, book: { ...content.book, volumes: [{ ...vol, hui }] } }), ['j99']);
  // …while a draft is no one's business.
  assert.deepEqual(unplayed({ ...content, book: { ...content.book, volumes: [{ ...vol, hui: [...vol.hui, { id: 'w03', line: 'wei', n: 3, file: 'z.md', draft: true, huimu: { zh: ['草'], en: ['draft'] } }] }] } }), []);
});

test('each scene is the book\'s own passage, verbatim, in both languages, cut in order', () => {
  const strip = (t) => t.replace(/<!--[\s\S]*?-->/g, '').split('\n\n').map(p => p.trim()).filter(p => p && !p.startsWith('#')).join('\n\n');
  const book = { zh: strip(fs.readFileSync(new URL('../story/jiuding-lu/未来线/序.md', import.meta.url), 'utf8')), en: strip(fs.readFileSync(new URL('../story/jiuding-lu/en/w01.md', import.meta.url), 'utf8')) };
  const ids = ['w01-cheng', 'w01-ri', 'w01-ye'], sc = content.chapters['01-wei'].scenes;
  for (const lang of ['zh', 'en']) assert.equal(ids.map(id => sc[id].story[lang]).join('\n\n'), book[lang], lang);
});

test('古九 ended: the save walks on into 未 · 序 — 古九\'s 「完」 on its first page, without 「卷一 · 完」, and the stage is the 未\'s', () => {
  const s = jiEnded('zh');
  assert.deepEqual([s.chapter, s.scene], ['01-wei', 'w01-cheng']);
  assert.ok(s.ended.includes('01-ji'));
  const l = look(s, content, ctx());
  assert.equal(l.chapter.close.id, 'h10');
  assert.equal(l.chapter.close.title, '第九回 · 完');
  assert.equal(l.chapter.close.juan, undefined, '卷一 · 完 is said once, at its last page');
  assert.equal(l.chapter.close.teaser, undefined, '「卷二待续」 went: the wait says it, after 未 · 序');
  assert.match(l.chapter.close.next, /未 · 序/);
  assert.equal(l.scene.id, 'w01-cheng');
  assert.equal(l.scene.line, 'wei');
  assert.equal(l.scene.scape, 'city');
  assert.equal(l.coda, undefined, 'the old coda is gone from Look');
  assert.equal(l.tongguan, undefined, 'not cleared yet');
  assert.equal(VERBS.coda, undefined, 'nor is its verb');
});

test('a save already waiting at 古九\'s end — saved before 未 · 序 was played, its coda maybe opened, standing elsewhere on the map — reaches it on its next Look', () => {
  const s = jiEnded('zh');
  // As his save stood: 古九 ended, no scene, the wait for 卷二 — with the old coda's mark and somewhere else.
  const old = { ...JSON.parse(JSON.stringify(s)), chapter: '01-ji', scene: null, coda: ['w01'], place: 'ye' };
  const r = lookAt(old);
  const st = r.state ?? old;
  assert.deepEqual([st.chapter, st.scene], ['01-wei', 'w01-cheng']);
  assert.equal(r.result.scene?.id, 'w01-cheng', 'the page stands on its first page');
  assert.equal(r.result.scene.line, 'wei');
  // …and in English.
  const en = lookAt({ ...old, lang: 'en' });
  assert.equal(en.result.scene.place, 'The year 2527 · the city under the dome');
});

test('未 · 序 walked to its end: 卷一 ends on it — 「卷一 · 沉鼎 · 完」 once, the wait for 卷二, no 鼎, no treasure grown, the map and the cap still 古九\'s', () => {
  const ji = jiEnded('zh'), s = weiEnded('zh');
  // With a bound 本命法宝 (a save at 结丹, where it begins), 古九's end raises it one 重 and 未 · 序's none.
  const core = { tier: 'core', step: 0, progress: 0, treasure: { name: '火柴', level: 2 } };
  assert.equal(step({ ...before(), ...core }, 'rest').treasure.level, 3, 'the control: a chapter of the book\'s own line grows it');
  assert.equal(['morning', 'night', 'close'].reduce(step, { ...ji, ...core }).treasure.level, 2);
  assert.ok(s.ended.includes('01-wei'));
  assert.equal(s.chapter, '01-wei');
  assert.equal(s.scene, null);
  assert.equal(s.node.kind, 'chapter', 'not a cauldron found');
  assert.deepEqual(s.treasure, ji.treasure, 'a page read raises no 本命法宝');
  const l = look(s, content, ctx());
  assert.equal(l.chapter.close.id, 'w01');
  assert.equal(l.chapter.close.juan, '卷一 · 沉鼎 · 完');
  assert.equal(l.chapter.close.title, '未 · 序 · 完');
  assert.equal(l.waypoint.text, '卷二 · 即将开放');
  assert.equal(content.chapters['01-wei'].map, content.chapters['01-ji'].map, '卷一\'s whole map, the one object');
  assert.equal(mapOf(content, s, NOW), content.chapters['01-ji'].map, 'held while 卷二 waits');
  assert.deepEqual(capOf(content, s), capOf(content, { ...ji, chapter: '01-ji', scene: null }), '修为\'s cap stays 古九\'s');
  const en = look(weiEnded('en'), content, ctx());
  assert.equal(en.chapter.close.juan, 'Volume One · The Sunken Cauldron · The End');
});

test('after 卷一 the cap holds with no story to walk: no 「走剧情破境 ›」 target and no 「破境在此」 on 「卷二 · 即将开放」 (Hanli 2026-12-08)', async () => {
  const { threshold } = await import('../scripts/state.mjs');
  // Held at 古九's cap (筑基小成, the third 层 of 筑基), its bar full — 未 · 序 read too, 卷一 ended.
  const s1 = { ...weiEnded('zh'), step: 2 }, s = { ...s1, progress: threshold(content, s1) };
  const l = look(s, content, ctx());
  assert.equal(l.waypoint.text, '卷二 · 即将开放');
  assert.ok(l.capped?.say, 'the bar is held at the cap, its line kept');
  assert.equal(l.capped.story, undefined, 'no story ahead: nothing for the chip or the mark to point at');
});
