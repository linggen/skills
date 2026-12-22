// sadou.js — 撒豆冲关 (the crowd run): a 塔防-family level type, a prototype (Hanli 10-20: 「对, 做一个撒豆成兵的关卡」).
// 小满 scatters beans that become a squad of bean soldiers; drag left/right to steer them up the 山道 through 符门
// gates (+ × grow the crowd, − ÷ are traps), past hazards, through the 兽潮 hordes, to 合窳. The play is Phaser
// (games/sadou/sadou.min.mjs, built from tools/sadou/, loading the one shared scripts/vendor/phaser.min.mjs); the
// engine is games/sadou/core.js; the level is data (worlds/jiuding/levels/sadou.json). The small-game contract:
//
//   mount(container, { lang, data, signal, reducedMotion, seed, lines, onEvent, shell }) → Promise<{ won, stars, stats } | { left }>
//
// In the one shell (games/shell.js, `shell`): the level's story lines are the shell's lead card, its pause is the shell's,
// and the result is the shell's; the canvas keeps the big 「撒豆成兵！」 with its scatter and its own 3-2-1 into the run.
//
// `data.lv` / the page's `?lv=` picks a level row by id or 1-based number (five, 夜山道 → 山道, climbing by realm); a won level names the
// next one (`next`, its id) so the shell offers 下一关 — except a 兽潮 night (`data.tide`, sadou/tide.js: the whole
// layout rides in `data.over`), which names none. Nothing touches the save.
export const meta = {
  id: 'sadou',
  // What it names (its bundle or loop, through the shell; games/kit/audio/sounds.json `sadou`; tests/game-sound.test.mjs).
  sounds: ['pop', 'good', 'bad', 'thud', 'hit', 'slam', 'tick', 'go', 'win', 'lose'],
  pause: true, // the shell's bar pauses the play (tools/sadou/src/play.js setPaused)
  tall: true, // its field plays tall: on a Mac the shell's bar stands beside it (games/shell.js tallOf)
  aspect: 9 / 16, // the field's width : height — the story's card is as wide as the field at the stage's height
  lines: 'one', // 台词预取: the play reads one line a moment (play.js say: a string), not a pool
  name: { zh: '撒豆冲关', en: 'Bean Charge' }, // the game's name; the level's own (山道) is the canvas's top bar
  how: {
    zh: '左右拖动，带豆兵穿过加倍的符门，躲开陷阱，撞翻兽潮，最后打倒路尽头的大妖。',
    en: 'Drag left and right: lead the bean soldiers through the gates that multiply, dodge the traps, crash through the beasts, and bring down the great beast at the road\'s end.',
  },
};

import { leadWith } from './jieyin/lead.js';
import { NONE as NO_MASTERY, masteryFor } from './jieyin/mastery.js';
import { gateOpen, offerJieyin } from './jieyin/offer.js';
import { jieyinOf } from './sadou/core.js';

const LEVELS = new URL('../../worlds/jiuding/levels/sadou.json', import.meta.url);
const FONT = new URL('./sadou/font/zcool-kuaile.woff2', import.meta.url);
const CREATURES = new URL('../../worlds/jiuding/creatures.json', import.meta.url); // each beast's 五行 root (相克 at 漳水)

/** The level a story or link asks for: an id, or 1… ; anything else → the first. */
export function levelAsked(kit, data, search) {
  const lv = data?.lv ?? new URLSearchParams(search ?? '').get('lv');
  const byId = kit.levels.find((l) => l.id === lv);
  const n = Number(lv);
  return byId ?? (Number.isInteger(n) && n >= 1 && n <= kit.levels.length ? kit.levels[n - 1] : kit.levels[0]);
}

/** …and as the story deals it: `data.over` laid on the row — the 秘境's run with only the beasts the book has shown
    him (rules/reveal.mjs: its `track` and `boss`, a beast not yet met stood aside). The 游戏厅 deals none. */
export const levelDealt = (kit, data, search) => (data?.over ? { ...levelAsked(kit, data, search), ...data.over } : levelAsked(kit, data, search));

/** The level a mount will play, before it mounts: the host's 台词预取 (games/prefetch.js) reads its moments. */
export const levelOf = (data, search = globalThis.location?.search ?? '') => fetch(LEVELS).then((r) => r.json()).then((kit) => ({ kit, level: levelDealt(kit, data, search) }));

async function loadFont(doc) {
  if (!globalThis.FontFace || !doc.fonts) return;
  if ([...doc.fonts].some((f) => f.family === 'SDKuaiLe')) return;
  const face = new FontFace('SDKuaiLe', `url(${FONT.href}) format('woff2')`);
  doc.fonts.add(await face.load().catch(() => face));
}

export function mount(container, { lang = 'zh', data = {}, signal, reducedMotion = false, seed, lines, onEvent, shell } = {}) {
  const doc = container.ownerDocument;
  const box = doc.createElement('div');
  box.className = 'sadou-stage';
  // Portrait 9:16, as tall as the window lets it (a phone fills its width; a desk gets a tall column).
  box.style.cssText = 'position:relative;overflow:hidden;border-radius:12px;background:#22301c;touch-action:none;'
    + 'aspect-ratio:9/16;width:min(100%, calc((100dvh - var(--game-reserve, 150px) - var(--jy-strip, 0px)) * 9 / 16));margin:0 auto;user-select:none;-webkit-user-select:none';
  container.replaceChildren(box);
  const search = globalThis.location?.search ?? '';
  // the 游戏厅's dev page exposes the game for a live check; the FPS counter shows only with ?dev=1&fps=1
  const dev = /(?:^|[?&])dev=1/.test(search);
  const showFps = dev && /(?:^|[?&])fps=1/.test(search);
  return new Promise((resolve) => {
    let game = null, done = false, seals = null;
    const finish = (r) => { if (!done) { done = true; seals?.then((h) => h?.close()); resolve(r); } };
    const leave = () => { game?.destroy(); game = null; finish({ won: false, left: true }); };
    if (signal?.aborted) return leave();
    signal?.addEventListener('abort', leave, { once: true });
    const roots = fetch(CREATURES).then((r) => r.json()).then((j) => j.creatures ?? []).catch(() => []);
    Promise.all([fetch(LEVELS).then((r) => r.json()), import('./sadou/sadou.min.mjs'), loadFont(doc), roots, import('./kit/roots.js'), data?.over?.jieyin ? masteryFor(data) : NO_MASTERY]).then(([table, { start }, , creatures, { withRoots }, sealed]) => {
      if (done) return;
      const kit = withRoots(table, creatures); // the bots in the tests play this same stamped kit
      let level = levelDealt(kit, data, search);
      const jieyin = jieyinOf(kit, level, (m) => gateOpen(m, data?.marks)); // null but on a 兽潮 night from 筑基
      if (jieyin) level = { ...level, jieyin: { ...jieyin, mastery: sealed.bonus } };
      // In the shell: the story lines read on its lead card, over the road standing still; the canvas keeps the big line
      // (the beans fly) and its 3-2-1.
      const said = shell?.lead ? (level.lead ?? []).filter((l) => !l.big).map((l) => l[lang] ?? l.zh).join(lang === 'en' ? ' ' : '') : '';
      if (said) level = { ...level, lead: (level.lead ?? []).filter((l) => l.big), leadSec: 1.6 };
      game = start({
        parent: box, base: new URL('./sadou/', import.meta.url).href, lang: lang === 'en' ? 'en' : 'zh',
        kit, level, seed: seed ?? `sadou|${Date.now()}`, reducedMotion, dev, showFps, lines, shell,
        onEvent: (f) => { if (f.t === 'end') seals?.then((h) => h?.close()); onEvent?.(f); }, // the run over: the camera off at once
        held: Boolean(said), // the road drawn behind the shell's lead card, standing still till it is read (Hanli 10-20: 「开场卡后面先画出画面」)
        onEnd: (r) => {
          // 下一关 (the shell's, off the story) — never on a 兽潮 night (`data.tide`: the night is the rules', not the ladder's)
          const nx = data.tide ? null : kit.levels[kit.levels.indexOf(levelAsked(kit, data, search)) + 1];
          finish(r.won && nx ? { ...r, next: nx.id } : r);
        },
      });
      let reading = Boolean(said);
      if (jieyin) seals = offerJieyin(level, box, { lang, game, shell, marks: data?.marks, allowed: data?.sealsAllowed, feed: dev && /(?:^|[?&])feed=1/.test(search), reading: () => reading, mastery: sealed });
      // the lead card says 结印 is here where it is (jieyin/lead.js)
      if (said) leadWith(said, seals, 'boss', lang).then((told) => !done && shell.lead(told, { auto: 'read', lang })).then(() => { reading = false; game?.go(); });
    }, () => {
      box.textContent = lang === 'en' ? 'The game did not load.' : '游戏没加载出来。';
      finish({ won: false, left: true });
    });
  });
}
