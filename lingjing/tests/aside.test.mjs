// 先放一放 — the book set aside mid-passage and taken up at the same beat (Hanli, 2026-10-26; rules/aside.mjs):
// the place kept on the save, one declared rule for what may be played meanwhile, a later story board and Move
// refused, never inside a key beat's lock, the beats built again from the book in both languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { VERBS } from '../scripts/rules.mjs';
import { ASIDE_ALWAYS, ASIDE_KIND_VERBS, ASIDE_REFUSED, ASIDE_KINDS } from '../scripts/rules/aside.mjs';
import { migrate } from '../scripts/state.mjs';
import { drawerEntries } from '../scripts/rules/drawer.mjs';
import { crawlRules } from './crawl.mjs';

const content = loadContent();
const crawl = crawlRules(content, { boards: 'skip' });
function at(key) {
  const got = crawl.states.get(key);
  assert.ok(got, `the crawl reached ${key}`);
  return { s: { ...got.s, stamina: 100, stamina_at: got.now.toISOString() }, now: got.now };
}
const call = (verb, s, now, args = {}) => VERBS[verb](s, content, { now, quests: [] }, args);
function must(verb, s, now, args) {
  const out = call(verb, s, now, args);
  assert.equal(out.result.ok, true, `${verb} ${JSON.stringify(args)}: ${JSON.stringify(out.result)}`);
  return out;
}
const lookOf = (s, now) => call('look', s, now).result;

test('every verb is in exactly one bucket: always, refused, or a kind\'s — a verb added later cannot slip through', () => {
  for (const verb of Object.keys(VERBS)) {
    const n = [ASIDE_ALWAYS.has(verb), ASIDE_REFUSED.has(verb), ASIDE_KIND_VERBS.has(verb)].filter(Boolean).length;
    assert.equal(n, 1, `${verb}: in ${n} buckets`);
  }
  assert.deepEqual(ASIDE_KINDS.map(k => k.kind), ['gongke', 'drawer', 'pool', 'seclusion', 'her']);
});

test('set aside → the drawer\'s round played → back at the same beat; the scene\'s own board and Move wait', () => {
  const { s: s0, now } = asideAt('00-waimen/wm-qianye');
  const l0 = lookOf(s0, now);
  assert.equal(l0.aside.on, true);
  assert.deepEqual(l0.aside.offers.filter(o => o.kind === 'drawer').map(o => o.id), ['drawer'], 'the drawer\'s one card, never a game of it');
  // The story waits: its way on and a walk.
  const exit = content.chapters['00-waimen'].scenes[s0.scene].exits[0].id;
  assert.equal(call('resolve', s0, now, { exit }).result.refused, 'aside');
  assert.equal(call('move', s0, now, { place: 'shimen' }).result.refused, 'aside');
  // A board of the drawer, dealt where he stands: played and counted while the book is set aside.
  const board = drawerEntries(content, s0, now).find(e => e.kind === 'board');
  const p = must('drawer', { ...s0, drawer: { seq: 0, plays: {}, closes: {}, round: null, offer: { id: board.id, seq: 0 } } }, now, { action: 'play' }).state;
  const won = must('win', p, now, { id: board.task, stars: 3 }).state;
  const done = must('task', won, now, { action: 'done', id: board.task }).state;
  assert.equal(done.drawer.plays[board.id], 1);
  assert.deepEqual(done.tell_owed ?? [], s0.tell_owed ?? [], 'a small game owes the box nothing new');
  // Back: the same beat, and the story open again.
  const back = must('resume', done, now);
  assert.equal(back.state.aside, undefined);
  assert.equal(back.result.items[0].id, s0.scene);
  assert.notEqual(call('resolve', back.state, now, { exit }).result.refused, 'aside');
});

test('a passage the book does not hold, a key beat\'s lock, a fight: no setting aside', () => {
  const { s, now } = at('00-prologue/00-baicai');
  assert.equal(call('aside', s, now, { items: [{ of: 'scene', id: 'nowhere' }], j: 0 }).result.refused, 'not-a-passage');
  assert.equal(call('aside', s, now, { items: [], j: 0 }).result.refused, 'not-a-passage');
  const { s: locked, now: t } = at('00-waimen/wm-zhoutian');
  assert.equal(call('aside', locked, t, { items: [{ of: 'scene', id: 'wm-zhoutian' }], j: 0 }).result.refused, 'locked');
  assert.equal(lookOf(locked, t).aside, undefined, 'inside the lock the control is not offered');
  assert.equal(call('aside', { ...s, fight: { game: 'x' } }, now, { items: [{ of: 'scene', id: '00-baicai' }], j: 0 }).result.refused, 'in-a-fight');
});

test('nothing open, no control: before 入门 nothing is reachable meanwhile (the drawer opens with cultivation)', () => {
  const { s, now } = at('00-prologue/00-baicai');
  assert.equal(lookOf(s, now).aside, undefined);
  assert.equal(lookOf(s, now).drawer ?? null, null);
});

test('the kinds open only by their own rules: 闭关 and 问卦 wait for their gates, a pool for its place', () => {
  const { s, now } = at('00-prologue/00-baicai');
  const kinds = new Set((lookOf(s, now).aside?.offers ?? []).map(o => o.kind));
  for (const k of ['rerun', 'gongke', 'drawer', 'pool', 'seclusion', 'her']) assert.ok(!kinds.has(k), `${k} is shut before 入门`);
  // After 入门, at a scene of 古五 with the 秘境 behind him: what its systems have open, each by its own rule.
  const { s: w, now: t } = at('00-waimen/wm-laoyin');
  const offers = lookOf({ ...w, aside: { scene: w.scene, items: [{ of: 'scene', id: w.scene }], j: 0 } }, t).aside.offers;
  const view = lookOf(w, t);
  assert.equal(offers.some(o => o.kind === 'seclusion'), !(view.locked ?? []).includes('seclusion') && !w.seclusion);
  // 问签 is no small game (Hanli 2026-12-09: 「问签不进抽屉」): its own offer, while not drawn today.
  assert.equal(offers.some(o => o.kind === 'her' && o.id === 'divine'), !view.divination && !(view.locked ?? []).includes('divine'));
});

test('the place is kept on the save: it survives a load; a record of another scene is let go, so Move is never shut', () => {
  const { s, now } = at('00-prologue/00-baicai');
  const s1 = must('aside', s, now, { items: [{ of: 'scene', id: '00-baicai' }], j: 1 }).state;
  assert.deepEqual(migrate(s1, content).aside, s1.aside);
  const stale = migrate({ ...s1, aside: { ...s1.aside, scene: '00-shiao' } }, content);
  assert.equal(stale.aside, undefined);
});

test('the page keys what it sets aside as the rules do, and takes it up at the same beat (dialogue.js)', async () => {
  const { asidePlace, readingAt, current } = await import('../scripts/dialogue.js');
  const { s, now } = at('00-prologue/00-baicai');
  const s1 = must('aside', s, now, { items: [{ of: 'scene', id: '00-baicai' }], j: 1 }).state;
  const back = must('resume', s1, now).result;
  const r = readingAt(back.items, '00-baicai', null, back.i, back.j);
  assert.equal(current(r, 'zh').beat.text, back.items[0].beats.zh[1].text, 'the beat set aside is the one on show');
  assert.deepEqual(asidePlace(r), { items: [{ of: 'scene', id: '00-baicai' }], i: 0, j: 1 }, 'and set aside again, the same place');
  assert.equal(asidePlace({ ...r, closed: true }), null, 'a box put away has nothing to set aside');
  assert.equal(asidePlace({ ...r, items: [{ of: 'catchup', id: 'x', beats: { zh: [{ text: 'a', recap: true }] } }] }), null, 'nor a catch-up');
});

test('the box offers 先放一放 only with something to play meanwhile; the tray holds what Look offers and 接着读', async () => {
  const { storyHtml, readingAt } = await import('../scripts/dialogue.js');
  const { asideHtml } = await import('../scripts/cards.js');
  const { s, now } = at('00-prologue/00-baicai');
  const back = must('resume', must('aside', s, now, { items: [{ of: 'scene', id: '00-baicai' }], j: 0 }).state, now).result;
  const r = readingAt(back.items, '00-baicai', null, 0, 0);
  assert.match(storyHtml(r, { aside: true }), /data-dlg-aside>先放一放</);
  assert.doesNotMatch(storyHtml(r, { aside: false }), /data-dlg-aside/);
  const look = { aside: { on: true, offers: [{ kind: 'drawer', id: 'drawer', title: '五子' }, { kind: 'her', id: 'fate' }] } };
  const words = { asideTitle: 'T', asideHint: 'H', asideNone: 'N', asideResume: 'R', asideKinds: { drawer: '小游戏 · {title}', fate: '定数' } };
  const html = asideHtml({ look, words });
  assert.match(html, /data-drawer-play>小游戏 · 五子</);
  assert.match(html, /<span class="chip">定数<\/span>/, 'a kind with no opener of its own is named, not a dead button');
  assert.match(html, /data-aside-resume/);
  assert.equal(asideHtml({ look: {}, words }), '');
});

test('the passage on show among the scene\'s, kept: set aside in the rest after a board, taken up there with the first before it', () => {
  const { s, now } = at('00-prologue/00-baicai');
  const items = [{ of: 'scene', id: '00-baicai' }, { of: 'after', id: '00-baicai/after' }];
  const s1 = must('aside', s, now, { items, i: 1, j: 3 }).state;
  assert.equal(call('aside', s, now, { items, i: 2, j: 0 }).result.refused, 'bad-beat');
  const back = must('resume', s1, now).result;
  assert.deepEqual([back.i, back.j, back.items.map(x => x.id)], [1, 3, ['00-baicai', '00-baicai/after']]);
});

/* After 入门: a save at 古六's 讲堂 (wm-qianye, outside every key beat; crawled, boards skipped), its book set aside at the scene's first beat. */
function asideAt(key, patch = {}) {
  const { s, now } = at(key);
  const s1 = must('aside', { ...s, ...patch }, now, { items: [{ of: 'scene', id: s.scene }], j: 0 }).state;
  return { s: s1, now, offers: (st = s1) => lookOf(st, now).aside.offers };
}
const has = (offers, kind, id = null) => offers.some(o => o.kind === kind && (id == null || o.id === id));
const notHeld = (verb, s, now, args) => assert.notEqual(call(verb, s, now, args).result.refused, 'aside', `${verb} ${JSON.stringify(args)}`);

test('each kind offered only when open by its own rule, and its verbs pass while the book is set aside', () => {
  const { s, now, offers } = asideAt('00-waimen/wm-qianye');
  // The drawer's card: offered (its one card), and its verbs pass.
  assert.ok(has(offers(), 'drawer', 'drawer'));
  notHeld('drawer', s, now, { action: 'look' });
  // A game played where he stands (a kind that `walks`, 妖兽出没, is a walk: the story's, refused while set aside).
  const here = drawerEntries(content, s, now).find(e => e.kind !== 'yaoshou');
  notHeld('drawer', { ...s, drawer: { seq: 0, plays: {}, closes: {}, round: null, offer: { id: here.id, seq: 0 } } }, now, { action: 'play' });
  // 问卦: its own offer while not cast today — never the drawer's (Hanli 2026-12-09: 「问签不进抽屉」).
  assert.ok(has(offers(), 'her', 'divine'));
  const cast = call('divine', s, now).result;
  if (cast.ok) assert.ok(!has(offers(call('divine', s, now).state), 'her', 'divine'), 'cast: not offered again');
  // 闭关: offered while not in it; not while it runs.
  assert.ok(has(offers(), 'seclusion'));
  notHeld('seclude', s, now, { action: 'start' });
  assert.ok(!has(offers({ ...s, seclusion: { since: now.toISOString() } }), 'seclusion'));
  // 人间功课: its check is the kind's.
  assert.ok(has(offers(), 'gongke'));
  notHeld('task', s, now, { action: 'check', id: 'x' });
  // The 秘境 rerun is retired (2026-10-28): never offered, not even at its old door a day on.
  const day = new Date(now.getTime() + 864e5), door = { ...s, place: 'shimen' };
  assert.ok(!has(lookOf(door, day).aside.offers, 'rerun'), 'no rerun at the door');
  // 接着读 from elsewhere: back at the scene's place.
  const back = must('resume', door, day);
  assert.equal(back.state.place, content.chapters['00-waimen'].scenes[s.scene].at, 'back at the scene\'s place');
  // A walk is the story's: refused.
  assert.equal(call('move', s, now, { place: 'shimen' }).result.refused, 'aside');
  // 兽潮 is the drawer's: no offer of its own, and outside its round it is not played.
  assert.ok(!has(offers(), 'tide'));
  assert.notEqual(call('win', s, now, { id: 'shouchao' }).result.ok, true);
  // A pool's fight is never open while he stands in a scene (world.mjs encounterOf): not offered.
  assert.ok(!has(offers(), 'pool'));
});

test('a later story board, another scene\'s fight, a daily board: refused while the book is set aside', () => {
  const { s, now } = asideAt('00-waimen/wm-qianye');
  const later = (content.chapters['00-zhuji'].scenes['09-furnace'].show ?? []).find(c => c.card === 'board').id;
  assert.equal(call('win', s, now, { id: later }).result.refused, 'aside');
  assert.equal(call('task', s, now, { action: 'done', id: later }).result.refused, 'aside');
  assert.equal(call('duel', s, now, { id: 'gate-longzhi' }).result.refused, 'aside');
  assert.equal(call('win', s, now, { id: 'chaifang-huangshulang' }).result.refused, 'aside');
});
