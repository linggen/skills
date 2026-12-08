// The coda of a finished 卷 (rules/coda.mjs; the builder, 2026-12-01: 「古线完成了, 后面还有一节今线, 和一节未来线 …
// 没看到这两节」 / 「不用加题卡, 补上未吧」): the book's last entries the game never plays (未 · 序 after 古九) are offered
// once 卷一 is over — after its close, before the wait — and stay one tap away until he has opened them. The lock: no
// published entry of a 卷 the game plays may be reachable by nobody.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, resolve, VERBS } from '../scripts/rules.mjs';
import { codaOf, huiOf, lastPlayed } from '../scripts/rules/hui.mjs';

const content = loadContent();
const NOW = new Date('2026-09-28T12:00:00');
const ctx = (now = NOW) => ({ now, quests: [] });
const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/saves/${name}.json`, import.meta.url), 'utf8')).state;
/* 卷一's last scene, one step from the end: the rest ends 古九 and 卷一 (the way tests/hui.test.mjs reaches it). */
const before = (lang = 'zh') => { const f = fixture('ji-end'); return { ...f, lang, tasks: { ...f.tasks, 'end-sangzi': { status: 'done' } } }; };
const finished = (lang) => resolve(before(lang), content, ctx(), { exit: 'rest' }).state;
const play = (verb, s, args = {}, c = content) => VERBS[verb](s, c, ctx(), args);

/* Every published entry of a 卷 the game plays that no player can reach: not a scene's, not its coda. */
function unreachable(c) {
  const played = new Set(Object.values(c.chapters).flatMap(ch => Object.values(ch.scenes ?? {})).map(sc => huiOf(c, sc.hui)?.id));
  return (c.book.volumes ?? []).filter(v => lastPlayed(c, v.id)).flatMap(v => v.hui.filter(h => !h.draft)
    .filter(h => !played.has(h.id) && !codaOf(c, v.id).includes(h.id)).map(h => h.id));
}

test('the lock: every published entry of a 卷 the game plays is a scene\'s or its coda — and an entry left unplayed mid-卷 fails it', () => {
  assert.deepEqual(unreachable(content), []);
  assert.equal(lastPlayed(content, 'juan1'), 'h10');
  assert.deepEqual(codaOf(content, 'juan1'), ['w01'], 'derived from book.json: 未 · 序 comes after 古九 and no scene plays it');
  assert.ok(Object.values(content.chapters).every(ch => Object.values(ch.scenes ?? {}).every(sc => huiOf(content, sc.hui)?.id !== 'w01')));
  // A mutated book: an interlude nobody plays, between two 回 the game plays, is reachable by no one.
  const vol = content.book.volumes[0];
  const hui = [...vol.hui];
  hui.splice(1, 0, { id: 'j99', line: 'jin', n: 9, file: 'x.md', huimu: { zh: ['无人到'], en: ['nobody'] } });
  const holed = { ...content, book: { ...content.book, volumes: [{ ...vol, hui }, ...content.book.volumes.slice(1)] } };
  assert.deepEqual(unreachable(holed), ['j99']);
  // …while a draft is no one's business, and a coda entry added after the last 回 is a coda.
  const tail = { ...content, book: { ...content.book, volumes: [{ ...vol, hui: [...vol.hui, { id: 'w02', line: 'wei', n: 2, file: 'y.md', huimu: { zh: ['后'], en: ['after'] } }] }] } };
  assert.deepEqual(unreachable(tail), []);
  assert.deepEqual(codaOf(tail, 'juan1'), ['w01', 'w02']);
});

test('absent before the end: a save still in 古九, a fresh one, and a refusal to mark it early', () => {
  const l = look(before(), content, ctx());
  assert.equal(l.coda, undefined);
  assert.equal(look(newState(content, 'zh', NOW), content, ctx()).coda, undefined);
  const early = play('coda', before(), { id: 'w01' });
  assert.equal(early.result.ok, false);
  assert.equal(early.result.refused, 'no-coda');
});

test('after 卷一\'s own close the coda is offered, under 「卷一 · 沉鼎 · 完」 and before 「卷二 · 即将开放」 — in both languages', () => {
  const s = finished('zh'), l = look(s, content, ctx());
  assert.equal(l.chapter.close.juan, '卷一 · 沉鼎 · 完');
  assert.equal(l.waypoint.text, '卷二 · 即将开放');
  assert.deepEqual(l.coda, { offer: true, entries: [{ id: 'w01', volume: 'juan1', book: 'jiuding-lu', label: '未 · 序', text: '尾声：未 · 序', opened: false }] });
  const en = look(finished('en'), content, ctx()).coda;
  assert.equal(en.entries[0].text, 'Coda: Later · Prelude');
  assert.equal(en.entries[0].label, 'Later · Prelude');
});

test('a save already past the end — saved before there was a coda, opened days later — carries the way in', () => {
  const old = JSON.parse(JSON.stringify(finished('zh')));
  assert.equal(old.coda, undefined, 'an old save has no mark: it reads as not opened');
  const later = look(old, content, ctx(new Date('2026-12-01T09:00:00')));
  assert.equal(later.coda.offer, true);
  assert.equal(later.chapter.close.juan, '卷一 · 沉鼎 · 完');
});

test('opened once, the offer is gone — the entry stays named, the mark is on the save and idempotent', () => {
  const s = finished('zh');
  const r = play('coda', s, { id: 'w01' });
  assert.equal(r.result.ok, true);
  assert.deepEqual(r.state.coda, ['w01']);
  const l = look(r.state, content, ctx());
  assert.equal(l.coda.offer, false);
  assert.equal(l.coda.entries[0].opened, true, 'still reachable from the book (the phone\'s reader reads it)');
  const again = play('coda', r.state, { id: 'w01' });
  assert.equal(again.result.seen, true);
  assert.equal(again.state, null, 'nothing written twice');
  assert.equal(play('coda', s, { id: 'h10' }).result.refused, 'no-coda', 'only a coda entry is marked');
  assert.equal(s.coda, undefined, 'the save passed in is never mutated');
});

test('the page draws the way in from Look alone: the close card (between its teaser and the wait) and the wait line (下一步, 主页) — each only while offered', async () => {
  const { WORDS, cardHtml, codaWayHtml } = await import('../scripts/cards.js');
  const at = (state, lang = 'zh') => { const l = look(state, content, ctx()); return { l, c: { look: l, lang, words: WORDS[lang], content } }; };
  const { l, c } = at(finished('zh'));
  const closed = cardHtml({ card: 'closed' }, c);
  assert.match(closed, /data-coda="w01" data-coda-href="read\.html\?lang=zh&amp;book=jiuding-lu&amp;ch=w01"[^>]*>尾声：未 · 序</, 'one button, the rules\' words, the reading page at 未 · 序');
  assert.ok(closed.indexOf('class="closetease"') < closed.indexOf('data-coda="w01"') && closed.indexOf('data-coda="w01"') < closed.indexOf('class="closecoming"'), 'after the close, before the wait');
  assert.match(cardHtml({ card: 'next' }, c), /data-coda="w01"/);
  assert.match(cardHtml({ card: 'next' }, { ...c, look: { ...l, home: undefined } }), /data-coda="w01"/);
  assert.equal((closed.match(/data-coda="/g) ?? []).length, 1);
  assert.match(cardHtml({ card: 'closed' }, at(finished('en'), 'en').c), />Coda: Later · Prelude</);
  // Opened: nothing is drawn, though the entry is still named in Look.
  const done = at(play('coda', finished('zh'), { id: 'w01' }).state).c;
  assert.equal(codaWayHtml(done), '');
  assert.doesNotMatch(cardHtml({ card: 'closed' }, done), /data-coda/);
  // Before the end, nothing.
  assert.equal(codaWayHtml(at(before()).c), '');
});

test('the page marks the coda opened before it leaves for the reading page', () => {
  const src = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  assert.match(src, /\['\[data-coda\]', \(el\) => run\(`coda:\$\{el\.dataset\.coda\}`, \(\) => openCoda\(el\.dataset\.coda, el\.dataset\.codaHref\)\)\]/);
  assert.match(src, /async function openCoda\(id, href\) \{\n  await write\('coda', \{ id \}\)\.catch\(failed\);\n  location\.href = href;/);
});

test('after 卷一 the cap holds with no story to walk: no 「走剧情破境 ›」 target and no 「破境在此」 on 「卷二 · 即将开放」 (Hanli 2026-12-08)', async () => {
  const { threshold } = await import('../scripts/state.mjs');
  // Held at 古九's cap (筑基小成, the third 层 of 筑基), its bar full.
  const s1 = { ...finished('zh'), step: 2 }, s = { ...s1, progress: threshold(content, s1) };
  const l = look(s, content, ctx());
  assert.equal(l.waypoint.text, '卷二 · 即将开放');
  assert.ok(l.capped?.say, 'the bar is held at the cap, its line kept');
  assert.equal(l.capped.story, undefined, 'no story ahead: nothing for the chip or the mark to point at');
});
