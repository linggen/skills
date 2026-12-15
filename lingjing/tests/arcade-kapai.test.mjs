// 斗法 in the 游戏厅 (Hanli 10-21: 「把模仿炉石传说的战斗系统也放到大厅里吧」 · 「看是否游戏系统可以统一外壳」): the story's
// card fight mounted as a small game (games/kapai.js) in the one shell, against every fight of 卷一 as the road deals
// it (worlds/jiuding/levels/kapai.json, made by tools/arcade-fights.mjs). It lists every fight foe, a mounted fight
// writes nothing, and a bot plays one to its end through the mount.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FIGHTS, keyOf } from '../tools/story-fights.mjs';
import { OUT, text } from '../tools/arcade-fights.mjs';
import { bestMove } from '../scripts/fightline.js';
import { idleWhy } from '../scripts/battle.js';
/* The careful line's move as the room takes it: a spell that would land on nothing is never played there (Hanli 11-04,
   痒痒针) — the line ends its turn instead, so the room never loops on a refusal. */
const roomMove = (st) => { const m = bestMove(st); return !m || (m.kind === 'play' && idleWhy(st, st.you, st.catalog[st.you.hand[m.index]])) ? { kind: 'end' } : m; };

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const TABLE = JSON.parse(fs.readFileSync(OUT, 'utf8'));
const REG = JSON.parse(read('../worlds/jiuding/games.json'));
const WORLD = new URL('../worlds/jiuding/', import.meta.url).href;

/* The page's fetch, off the disk: every request kept, so a test can say what was asked for. */
function stubFetch() {
  const asked = [];
  globalThis.fetch = async (url, init = {}) => {
    asked.push({ url: String(url), method: init.method ?? 'GET' });
    const href = String(url);
    if (!href.startsWith(WORLD)) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(new URL(href), 'utf8')) };
  };
  return asked;
}

test('the table is the road\'s, never edited by hand: tools/arcade-fights.mjs makes it byte for byte', () => {
  assert.equal(fs.readFileSync(OUT, 'utf8'), text(), 'stale: node tools/arcade-fights.mjs');
});

test('the 游戏厅 lists every fight foe of 卷一 — the story\'s and the roaming pools\' — grouped by 回, each with a name, a line and a portrait', async () => {
  const want = [...new Set(FIGHTS.filter((f) => f.reach !== false).map(keyOf))];
  assert.deepEqual(TABLE.fights.map((f) => f.key).sort(), [...want].sort());
  for (const id of ['longzhi', 'gui', 'qiuyu', 'foe-shuanglong', 'zheng'])
    assert.ok(TABLE.fights.some((f) => f.id === id), id);
  // the 大比's 卢方 · 秦雁 · 马小宝, then 邹青松 · 九层师兄 · 老井, are 格斗 boards since 2026-10-31: no card fight of theirs to list
  for (const key of ['foe-lufang@wm-fushi/flip', 'foe-shijie@wm-lun2/dodge', 'foe-maxiaobao@wm-juesai/face', 'foe-zou@wm-xirang/swallow', 'foe-jiuceng@09-laba/dabi', 'foe-laojing@01-laojing/dodge']) assert.ok(!TABLE.fights.some((f) => f.key === key), key);
  for (const f of TABLE.fights) {
    for (const l of ['zh', 'en']) { assert.ok(f.name[l], `${f.key} name ${l}`); assert.ok(f.hint[l], `${f.key} hint ${l}`); assert.ok(f.brief[l]?.creature?.name, `${f.key} brief ${l}`); }
    assert.ok(f.art && fs.existsSync(new URL(f.art, WORLD)), `${f.key} portrait ${f.art}`);
    assert.ok(TABLE.huis.some((h) => h.id === f.hui), `${f.key} 回`);
    assert.equal(f.setup.seed, undefined, 'each deal its own seed');
  }
  // The party as the story has it there; the 丹囊 the story lets him carry (none before the root test).
  const at = (key) => TABLE.fights.find((f) => f.key === key);
  assert.deepEqual(at('qiuyu@09-lingcao/fight').setup.you.party.map((m) => m.id), ['ahe', 'sun']);
  assert.equal(at('longzhi@00-longzhi/subdue').setup.you.pouch, undefined);
  assert.deepEqual(at('gui@wm-wangzuo/open').setup.you.pouch.map((p) => p.id).length, 2, 'two pills'); // 卢方's and 邹青松's are 格斗 since 2026-10-31
  // The picker's rows: the story's first, then the roaming beasts, every foe once.
  stubFetch();
  const { pickRows } = await import('../scripts/games/kapai.js');
  const rows = await pickRows('en');
  assert.equal(rows.length, TABLE.fights.length);
  assert.deepEqual([...new Set(rows.map((r) => r.section))], ['The story', 'Roaming']);
  assert.ok(rows.every((r) => r.group.startsWith('Chapter')));
});

test('the fight is a registered game: its own group, the shell\'s mount contract, the picker in the 游戏厅', async () => {
  const row = REG.games.find((g) => g.id === 'kapai');
  assert.equal(row?.group, 'doufa');
  assert.equal(row.mechanic, '斗法');
  assert.ok(REG.groups.some((g) => g.id === 'doufa'));
  const mod = await import('../scripts/games/kapai.js');
  assert.equal(typeof mod.mount, 'function');
  assert.equal(mod.meta.pause, true, 'the shell can pause it');
  assert.equal(mod.meta.pick, true);
  const arcade = read('../scripts/tupu-page.js');
  assert.match(arcade, /mod\?\.meta\?\.pick && !/);
  assert.match(arcade, /pickPage\(id, row, mod\)/);
  for (const css of ['battle.css', 'battle-party.css', 'danang.css', 'story.css']) assert.match(read('../scripts/tupu.html'), new RegExp(`href="${css}"`));
});

test('a mounted fight writes nothing: no verb, no save, only the world\'s files read', () => {
  const src = read('../scripts/games/kapai.js');
  assert.doesNotMatch(src, /from '\.\.\/rules\.js'|verb\(|\/api\/|method: 'POST'|localStorage/);
  // the 游戏厅 writes nothing: its one verb is `tupu`, a read that writes nothing (rules.mjs tupuRead; tests/canju-deal.test.mjs) —
  // the 图谱 asks which of 残局's patterns the save has won (Hanli 2026-12-13, tupu-page.js wonEntries); no other verb, no route of its own
  const arcade = read('../scripts/tupu-page.js');
  assert.deepEqual(arcade.match(/verb\([^)]*\)/g), ["verb('tupu')"]);
  assert.doesNotMatch(arcade, /\/api\/skills/);
});

/* The least of a page the mount draws into: the room's HTML lands in innerHTML; nothing is hit-tested. */
function fakeRoom() {
  const el = () => ({ className: '', innerHTML: '', listeners: {}, addEventListener(t, f) { this.listeners[t] = f; }, removeEventListener(t) { delete this.listeners[t]; }, querySelector: () => null, contains: () => true });
  globalThis.document ??= { addEventListener() {}, removeEventListener() {} };
  const container = { ownerDocument: { createElement: el }, kids: [], replaceChildren(h) { this.kids = [h]; } };
  return container;
}

async function botPlays(key, lang = 'zh') {
  const asked = stubFetch();
  const { mount } = await import('../scripts/games/kapai.js');
  const container = fakeRoom(), said = [];
  const shell = { paused: () => false, say: (who, t) => said.push([who, t]), onPause: () => () => {} };
  const done = mount(container, { data: { foe: key }, lang, seed: 'bot', shell });
  let host = null;
  for (let i = 0; i < 50 && !host?.kapai; i++) { await new Promise((r) => setTimeout(r, 10)); host = container.kids[0]; }
  assert.ok(host?.kapai, 'the room is up');
  assert.match(host.innerHTML, /class="battle/);
  let r = null;
  done.then((x) => { r = x; });
  for (let guard = 0; guard < 600 && !r; guard++) {
    const st = host.kapai.state();
    if (st.outcome === 'open' && st.whose === 'you' && !host.kapai.busy()) await host.kapai.move(roomMove(st));
    else await new Promise((res) => setTimeout(res, 20));
  }
  await done;
  return { r: await done, asked, said, st: host.kapai.state() };
}

test('a bot finishes a fight through the mount, and the arcade\'s fight reads only the world', async () => {
  const { r, asked, st } = await botPlays('longzhi@00-longzhi/subdue');
  assert.notEqual(st.outcome, 'open');
  assert.equal(r.won, st.outcome === 'won');
  if (r.won) assert.ok(r.stars >= 1 && r.stars <= 3);
  const at = TABLE.fights.findIndex((f) => f.key === 'longzhi@00-longzhi/subdue');
  assert.equal(r.next, TABLE.fights[at + 1].key, '下一关: the next foe in the book\'s order');
  assert.ok(asked.length && asked.every((a) => a.method === 'GET' && a.url.startsWith(WORLD)), JSON.stringify(asked));
});

test('a story bout with the party, in English, to its end', async () => {
  const { r, st, said } = await botPlays('qiuyu@09-lingcao/fight', 'en');
  assert.notEqual(st.outcome, 'open');
  assert.equal(typeof r.won, 'boolean');
  assert.ok(said.length >= 1, 'its lines over the stage, through the shell');
});

/* ── The story's room on the same mount (Hanli 10-22: 「故事里的对战迁移可以开」): lingjing.js mounts it once per fight
   in a shell frame and keeps what a fight means as the hooks' bodies — the picks the rules replay, 银月, the settle. ── */
async function storyPlays(key, { answer = { ok: true, outcome: 'x' }, quit = false } = {}) {
  stubFetch();
  const { mount } = await import('../scripts/games/kapai.js');
  const { battle, begin } = await import('../scripts/battle.js');
  const catalog = Object.fromEntries(JSON.parse(read('../worlds/jiuding/cards.json')).cards.map((c) => [c.id, c]));
  const row = TABLE.fights.find((f) => f.key === key);
  const setup = { ...row.setup, seed: 'door|7' }; // the door's seed: the rules replay the picks on it
  const st = begin(setup, catalog);
  const container = fakeRoom(), tokens = [], played = [], asks = [], settles = [], closeSeen = [];
  let host = null;
  const story = {
    ctx: () => ({ youName: '小满', says: { her: null } }),
    onMove: (t) => tokens.push(t),
    onPlayed: (p) => played.push(p.mine),
    onAsk: () => asks.push(true),
    settle: (s) => { settles.push(s); closeSeen.push(/class="bover/.test(host.innerHTML)); return new Promise((go) => setTimeout(() => go(answer), 30)); },
    holdMs: () => 10,
  };
  const done = mount(container, { data: { setup, brief: row.brief.zh, st, catalog }, lang: 'zh', seed: 'ignored', shell: { paused: () => false, say() {}, onPause: () => () => {} }, story });
  for (let i = 0; i < 50 && !host?.kapai; i++) { await new Promise((r) => setTimeout(r, 10)); host = container.kids[0]; }
  assert.ok(host?.kapai, 'the room is up');
  assert.equal(host.kapai.state(), st, 'the story\'s own state, not a second one');
  assert.match(host.innerHTML, /小满/, 'the story\'s ctx is drawn');
  host.kapai.tap({ kind: 'ask', index: -1 });
  let r = null;
  done.then((x) => { r = x; });
  if (quit) host.kapai.tap({ kind: 'quit', index: -1 });
  for (let guard = 0; guard < 600 && !r; guard++) {
    if (st.outcome === 'open' && st.whose === 'you' && !host.kapai.busy()) await host.kapai.move(roomMove(st));
    else await new Promise((res) => setTimeout(res, 20));
  }
  return { r: await done, tokens, played, asks, settles, closeSeen, st, setup, catalog, battle, host };
}

test('the story\'s fight through the mount: its seed kept, every move handed on, the rules replay them to the same end', async () => {
  const { r, tokens, played, asks, settles, closeSeen, st, setup, catalog, battle, host } = await storyPlays('longzhi@00-longzhi/subdue');
  assert.equal(st.seed ?? setup.seed, 'door|7');
  assert.equal(asks.length, 1, '问银月 goes to the story; nothing in the fight moves');
  assert.ok(played.includes(true) && played.includes(false), 'her cues: after his move, and after the beast\'s whole turn');
  const replay = battle(tokens, setup, catalog);
  assert.equal(replay.outcome, st.outcome, `the picks ${tokens.join(',')} replay to the room's end`);
  assert.equal(settles.length, 1, 'settled once');
  assert.deepEqual(closeSeen, [false], 'the closing card waits for the rules\' answer');
  assert.match(host.innerHTML, /class="bover/, '…and stands once it is in');
  assert.deepEqual(r.r, { ok: true, outcome: 'x' }, 'the story hears what the rules answered');
});

test('the story\'s fight: 认输 is played to its end and replayed; a refusal closes the room with no closing card', async () => {
  const { r, tokens, setup, catalog, battle, st, host } = await storyPlays('longzhi@00-longzhi/subdue', { quit: true, answer: { ok: false, say: 'no' } });
  assert.notEqual(st.outcome, 'open');
  assert.equal(battle(tokens, setup, catalog).outcome, st.outcome, 'the passes replay too');
  assert.doesNotMatch(host.innerHTML, /class="bover/);
  assert.equal(r.r.ok, false);
});

// Hanli 11-07 on the phone: the beast's last word stood in the closing card AND in a toast above it. Said once — in the card.
test('the beast\'s last word is in the closing card, never said again over the room', async () => {
  const key = 'longzhi@00-longzhi/subdue';
  const { st, said } = await botPlays(key);
  const brief = TABLE.fights.find((f) => f.key === key).brief.zh;
  const end = (st.outcome === 'won' ? brief.says.won : st.outcome === 'lost' ? brief.says.lost : null);
  assert.ok(said.some(([, t]) => t === brief.says.foe), 'the opening line is still said');
  if (end) assert.ok(!said.some(([, t]) => t === end), `「${end}」 said over the room too: ${JSON.stringify(said)}`);
});

// The phone's resume (sim 11-07: 留, then 回到这一战 came back at turn 1): a fight handed back with its moves (the door's
// `picks` in the brief, as the phone's host mounts it — no `st`) stands where they left it, the same state the rules replay.
test('a fight reopened with its moves stands where they left it (the phone\'s mount: brief.picks, no st)', async () => {
  stubFetch();
  const { mount } = await import('../scripts/games/kapai.js');
  const { battle, begin } = await import('../scripts/battle.js');
  const row = TABLE.fights.find((f) => f.key === 'longzhi@00-longzhi/subdue');
  const catalog = Object.fromEntries(JSON.parse(read('../worlds/jiuding/cards.json')).cards.map((c) => [c.id, c]));
  const setup = { ...row.setup, seed: 'resume|1' };
  // Six of his moves, played by the careful line on the rules' own copy.
  const st = begin(setup, catalog), picks = [];
  const { tokenOf, foeTurn, act } = await import('../scripts/battle.js');
  while (picks.length < 6 && st.outcome === 'open') {
    if (st.whose === 'foe') { foeTurn(st); continue; }
    const m = roomMove(st);
    if (!act(st, m, 'you').ok) break;
    picks.push(tokenOf(m));
  }
  while (st.whose === 'foe' && st.outcome === 'open') foeTurn(st);
  const container = fakeRoom();
  mount(container, { data: { setup, brief: { ...row.brief.zh, picks } }, lang: 'zh', shell: { paused: () => false, say() {}, onPause: () => () => {} } });
  let host = null;
  for (let i = 0; i < 50 && !host?.kapai; i++) { await new Promise((r) => setTimeout(r, 10)); host = container.kids[0]; }
  const room = host.kapai.state();
  const again = battle(picks, setup, catalog);
  assert.ok(st.turn > 1, 'the moves reach past the first turn');
  assert.equal(room.turn, st.turn, 'the room stands at the turn they reached');
  assert.equal(room.foe.hp, again.foe.hp);
  assert.deepEqual(room.you.hand, st.you.hand);
});
