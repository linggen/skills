// zhazhai.js — 砸寨: the throw kit (Hanli 10-20: 「re-skin Angry Aliens」; 「射鹿可以用砸寨代替. 其他投掷类都用砸寨的不同关卡代替」).
// The assault on the 黄鼠狼精's forts (levels 1…5), and every throw of the story as a level of its own, by key: 射鹿
// `deer-wind`, 芦苇里那一等 `yishui-reed` (tools/zhazhai/src/data/throws.ts). The game itself is a re-skin of Angry Aliens (feliperyba/angry-aliens-phaser, MIT),
// kept as TypeScript under tools/zhazhai/ and bundled with Phaser 3.90.0 + matter-js 0.20.0 into one ESM file
// beside this one (games/zhazhai/zhazhai.min.mjs, with its worker, atlases, sounds and LICENSE.txt). This module
// only keeps the small-game contract (games/mount.js):
//
//   mount(container, { lang, data, signal, reducedMotion }) → Promise<{ won, stars?, left? }>
//
// The level to open: `data.lv` (a story beat's, tasks/*.json `deal.lv`), else the page's `?lv=` (the 游戏厅:
// ?dev=1&game=zhazhai&lv=3, or &lv=deer-wind) — straight into it, settling when it is won, with its stars, and with
// the grade the task's marks read (`data.grades`: stars → grade). Without one: the game's own title screen and fort
// select, and the game owns 再来 / 下一寨 (it settles only when the player leaves it). Its progress and settings live
// in this browser's localStorage under `lingjing.zhazhai*` — never the save.
//
// In the one shell (games/shell.js, `shell`; Hanli 10-20: 「确保所有小游戏一套外壳」): the shell's bar pauses the play,
// a level asked for opens with its line on the shell's lead card over its field standing still, and a won level
// settles to the shell (its foot shows the stars and 再来 off the story; the pay in it). The canvas keeps the play —
// the slingshot, the basket, the score — and no pause button, pause menu, title screen or result screen; a lost
// level is dealt again in place under the lead card. Without a level asked for, the fort select is the start.
export const meta = {
  id: 'zhazhai',
  // What it names (its bundle or loop, through the shell; games/kit/audio/sounds.json `zhazhai`; tests/game-sound.test.mjs).
  sounds: ['impactWoodLight', 'impactWoodMedium', 'impactWoodHeavy', 'impactGlassLight', 'impactGlassMedium', 'impactGlassHeavy', 'impactMetalLight', 'impactMetalMedium', 'impactMetalHeavy', 'impactStoneLight', 'impactStoneMedium', 'impactStoneHeavy', 'pigDestroy01', 'pigDestroy02', 'pigDestroy03', 'pigDestroy04', 'pigDestroy05', 'pigDestroy06', 'pigDestroy07', 'pigDestroy08', 'pigDestroy09', 'pigDestroy10', 'click', 'select', 'back', 'drop', 'pluck', 'birdLaunch', 'birdImpact', 'explosion', 'birdSplit', 'jingleWin', 'jingleLose'],
  name: { zh: '砸寨', en: 'Smash the Fort' },
  how: {
    zh: '往后拉弹弓，松手，砸塌黄鼠狼精的寨子；飞行中点一下，各有一手。',
    en: 'Pull the slingshot back and let go: bring the weasel fort down. Tap in flight for each thing’s trick.',
  },
  pause: true, // the shell's bar pauses the play (tools/zhazhai/src/scenes/GameScene.ts holdOrRun)
  // Its bot plays the built bundle in headless Chromium (tests/board-bots.test.mjs takes it for the module's bot).
  bot: 'tools/zhazhai/bot.mjs',
};

/** The level a link or a story asks for: a fort's number (1…), or a throw's key (`deer-wind`); else 0, the title
    screen (the game itself sends an unknown key there too). */
export function levelAsked(data, search) {
  const lv = data?.lv ?? new URLSearchParams(search ?? '').get('lv');
  const n = Number(lv);
  if (Number.isInteger(n) && n > 0) return n;
  return typeof lv === 'string' && /^[a-z][a-z0-9-]*$/.test(lv) ? lv : 0;
}

/** A level of layouts (the 柴房's top, `chaifang-top`: Hanli's rule 10-27, never the same yard two days running) is
    one of the bundle's `<key>-1`, `<key>-2`, … — picked by the board's seed (games/beat-host.js: the day and the task), so
    a day deals one and the next day, most likely, another. Any other level is itself. tools/series-grade.mjs bundleLevel
    reads the same `<key>-<n>` naming (grading the level by its tightest layout). */
export function layoutOf(levels, level, seed = '') {
  if (typeof level !== 'string' || (levels ?? []).some((l) => l.key === level)) return level;
  const all = (levels ?? []).filter((l) => l.key && new RegExp(`^${level}-\\d+$`).test(l.key));
  if (!all.length) return level;
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return all[(h >>> 0) % all.length].key;
}

/** The grade a won level carries for the story (the task's `marks` read it): `grades` maps stars → grade. */
export function gradeOf(grades, stars) {
  const g = grades?.[String(stars)];
  return typeof g === 'string' ? g : undefined;
}

/** The line a level opens with on the shell's lead card: its own words, the book's moment (`description`). */
export function leadOf(levels, level, lang) {
  const row = (levels ?? []).find((l) => l.id === level || (l.key && l.key === level));
  return row?.words?.[lang]?.description ?? row?.words?.zh?.description ?? '';
}

export function mount(container, { lang = 'zh', data = {}, signal, reducedMotion, shell, seed = '' } = {}) {
  const doc = container.ownerDocument;
  const box = doc.createElement('div');
  box.className = 'zhazhai-stage';
  box.style.cssText = 'width:100%;aspect-ratio:16/9;position:relative;overflow:hidden;border-radius:10px;background:#7cc4ef;touch-action:none';
  container.replaceChildren(box);
  const asked = levelAsked(data, globalThis.location?.search);
  return new Promise((resolve) => {
    let game = null, done = false;
    const finish = (r) => {
      if (done) return;
      done = true;
      resolve(r);
    };
    const leave = () => {
      game?.destroy(true);
      game = null;
      finish({ won: false, left: true });
    };
    if (signal?.aborted) return leave();
    signal?.addEventListener('abort', leave, { once: true });
    import('./zhazhai/zhazhai.min.mjs').then(({ start, levels }) => {
      if (done) return;
      const level = layoutOf(levels(), asked, seed);
      const tongue = lang === 'en' ? 'en' : 'zh';
      game = start({
        parent: box,
        base: new URL('./zhazhai/', import.meta.url).href,
        lang: tongue,
        level,
        reducedMotion, // undefined: the game reads the system's setting itself
        shell: shell ?? null,
        lead: shell && level ? leadOf(levels(), level, tongue) : '',
        // Asked for one level: it settles when that level is won (the game's own results stay up over it, or, in the
        // shell, the shell's). In the shell the fort select's forts settle too, each when won.
        onResult: (r) => {
          if (!r.won || (level ? r.level !== level && r.key !== level : !shell)) return;
          const grade = gradeOf(data.grades, r.stars);
          const all = levels(), nx = all[all.findIndex((l) => l.id === r.level) + 1];
          // 下一关 (the shell's, off the story): the forts run on, one to the next; a story throw stands alone
          finish({ won: true, stars: r.stars, ...(grade ? { grade } : {}), ...(!r.key && nx && !nx.key ? { next: nx.id } : {}) });
        },
        onLeave: leave,
      });
    }, () => { box.textContent = lang === 'en' ? 'The game did not load.' : '游戏没加载出来。'; finish({ won: false, left: true }); });
  });
}
