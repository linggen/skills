// 灵宠 P3 part 5 (stage art; task Udzbn5Lpae): which field frames the 狰 shows is decided by the rules (rules/lingtian.mjs framesAt,
// lingtian.json `zheng.stages[].frames`), carried by Look as `zheng.stage.frames`; the Mac page (lingtian.js zhengArt) and the phone read that.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo } from '../scripts/rules.mjs';
import { look } from '../scripts/rules/look.mjs';
import { zhengNow } from '../scripts/rules/lingtian.mjs';
import { ZHENG_FRAMES, zhengArt } from '../scripts/lingtian.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const Z = content.lingtian.zheng;
const START = new Date(2026, 9, 25, 9, 0);
const HUGE = 1e9;
process.env.LINGJING_STAMINA_LIMIT = '0';
const pastYaoyuan = playTo(content, newState(content, 'zh', START), 'wm-chaifang', { now: START }).state;
delete process.env.LINGJING_STAMINA_LIMIT;
const [qi, foundation] = content.ladder.tiers.map(t => t.id);
const at = (tier, step, { exp = 0, yaodan = 0 } = {}) => ({
  ...pastYaoyuan, tier, step, stamina: 50, stamina_at: START.toISOString(),
  lingtian: { patches: [{ soil: '金', herb: null }], seeds: {}, basket: {}, mastery: {}, zheng: { exp, yaodan, tired_until: null } },
});
// the same four saves as tests/lingtian-card.test.mjs: 幼 (1), 成年 (9), 灵兽 (12), 独角生光 (13)
const SAVES = { you: at(qi, 3, { exp: 0 }), cheng: at(qi, 9, { exp: HUGE }), lingshou: at(qi, 9, { exp: HUGE, yaodan: 1 }), guang: at(foundation, 0, { exp: HUGE, yaodan: 1 }) };
const framesOf = (c, s) => zhengNow(c, s, START).stage.frames;
/* The content with `ids` the stages marked as painted (a copy: nothing is written back). */
const marked = (ids) => {
  const c = { ...content, lingtian: { ...content.lingtian, zheng: { ...Z, stages: Z.stages.map(({ frames: _f, ...s }) => (ids.includes(s.id) ? { ...s, frames: true } : s)) } } };
  return c;
};

test('every stage marked `frames` has all ten frames in art/lingtian/zheng/<id>/; the cub\'s are the root', () => {
  const painted = Z.stages.filter(s => s.frames);
  assert.ok(painted.length >= 1, 'the 成年 set is painted');
  assert.ok(!Z.stages[0].frames, 'the first stage is the cub: its set is the folder\'s root');
  for (const s of painted) {
    assert.equal(s.frames, true, `${s.id}: marked with true`);
    for (const f of ZHENG_FRAMES) assert.ok(fs.existsSync(path.join(ROOT, 'worlds', content.world.id, 'art/lingtian/zheng', s.id, `${f}.webp`)), `${s.id}/${f}`);
  }
  for (const f of ZHENG_FRAMES) assert.ok(fs.existsSync(path.join(ROOT, 'worlds', content.world.id, 'art/lingtian/zheng', `${f}.webp`)), `root/${f}`);
  // a folder under zheng/ that no stage marks would be painted for nothing
  const dirs = fs.readdirSync(path.join(ROOT, 'worlds', content.world.id, 'art/lingtian/zheng'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
  assert.deepEqual(dirs.sort(), painted.map(s => s.id).sort(), 'a folder per marked stage');
});

test('Look\'s zheng.stage.frames: the cub is the root set (null); 成年, 灵兽 and 独角生光 each their own', () => {
  assert.equal(framesOf(content, SAVES.you), null);
  assert.equal(framesOf(content, SAVES.cheng), 'cheng');
  assert.equal(framesOf(content, SAVES.lingshou), 'lingshou');
  assert.equal(framesOf(content, SAVES.guang), 'guang');
  const lk = look(SAVES.cheng, content, { now: START, quests: [] });
  assert.equal(lk.lingtian.zheng.stage.frames, 'cheng', 'Look carries it');
  assert.equal(lk.lingtian.zheng.stage.id, 'cheng');
});

test('the fallback follows the table: a stage painted later takes its own; the stages after it follow it; nothing marked is all cub', () => {
  const lingshou = marked(['cheng', 'lingshou']);
  assert.deepEqual(Object.values(SAVES).map(s => framesOf(lingshou, s)), [null, 'cheng', 'lingshou', 'lingshou']);
  const guang = marked(['cheng', 'lingshou', 'guang']);
  assert.deepEqual(Object.values(SAVES).map(s => framesOf(guang, s)), [null, 'cheng', 'lingshou', 'guang']);
  assert.deepEqual(Object.values(SAVES).map(s => framesOf(marked([]), s)), [null, null, null, null], 'no set painted: the cub\'s everywhere');
});

test('the Mac page: a pose frame comes from the stage\'s folder Look names, a card picture never does', () => {
  const ctx = (stage) => ({ look: { lingtian: { zheng: { stage } } }, artBase: '../worlds/jiuding/' });
  const lk = (s) => ctx(look(s, content, { now: START, quests: [] }).lingtian.zheng.stage);
  for (const f of ZHENG_FRAMES) {
    assert.equal(zhengArt(lk(SAVES.you), f), `../worlds/jiuding/art/lingtian/zheng/${f}.webp`);
    assert.equal(zhengArt(lk(SAVES.cheng), f), `../worlds/jiuding/art/lingtian/zheng/cheng/${f}.webp`);
    assert.equal(zhengArt(lk(SAVES.guang), f), `../worlds/jiuding/art/lingtian/zheng/guang/${f}.webp`);
  }
  assert.equal(zhengArt(lk(SAVES.cheng), 'card-you'), '../worlds/jiuding/art/lingtian/zheng/card-you.webp');
  assert.equal(zhengArt({ look: null, artBase: 'x/' }, 'sit1'), 'x/art/lingtian/zheng/sit1.webp', 'no read yet: the cub\'s');
  assert.equal(zhengArt({ look: { lingtian: { zheng: { stage: { id: 'you', name: '幼崽' } } } }, artBase: 'x/' }, 'sit1'), 'x/art/lingtian/zheng/sit1.webp', 'a stage with no `frames` key: the cub\'s');
});

test('the sprite: a stage change mid-session lays the new frames in, once; the same set is left playing', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  globalThis.Image ??= class {};
  const { createZheng } = await import('../scripts/lingtian-zheng.js');
  const shown = [];
  const node = () => ({ className: '', innerHTML: '', style: { setProperty() {} }, querySelector: () => node(), appendChild() {}, remove() {}, parentNode: null, set src(v) { shown.push(v); } });
  let set = '';
  const z = createZheng({ src: (n) => `${set}${n}`, flySrc: '', ripe: () => null, still: true, doc: { createElement: node } });
  z.start(0);
  z.rest(true); // lying down: a single frame, never replaced by a timer
  shown.length = 0;
  z.refresh();
  assert.deepEqual(shown, [], 'same set: nothing is laid in again');
  set = 'cheng/';
  z.refresh();
  assert.ok(shown.includes('cheng/sleep'), 'the new stage\'s sleeping frame shows without waiting for the next pose');
  shown.length = 0;
  z.refresh();
  assert.deepEqual(shown, [], 'once');
});

test('喂食 plays the meal — eat1 to eat4, painted for every stage — and only feeding does (2026-12-21: 「画一个狰吃东西的动画」)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts/lingtian-zheng.js'), 'utf8');
  assert.match(src, /meal: \{ f: \['eat1', 'eat2', 'eat3', 'eat2', 'eat3', 'eat4'\]/);
  for (const f of ['eat1', 'eat2', 'eat3', 'eat4']) assert.ok(ZHENG_FRAMES.includes(f), f);
  const eat = src.slice(src.indexOf('function eat('), src.indexOf('function stroll('));
  assert.match(eat, /setPose\('meal'\)/);
  assert.equal((src.match(/setPose\('meal'/g) ?? []).length, 1, 'the meal is the feed motion alone');
});
