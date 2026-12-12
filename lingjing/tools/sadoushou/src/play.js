// play.js — 撒豆布阵's scene: draws what the engine (scripts/games/sadoushou/core.js) holds and turns its events into
// juice. One input: move left/right (the mouse's x, a drag on touch, A/D · ←/→) to pick a column; the squad fires on
// its own (Hanli 10-21: 「一共3列, 要么打野猪, 要么打两边的+攻击的卡」).
//
// The road is pseudo-3D (view.js): painted ONCE into one ground texture at create (the camera never moves), the ink
// mountains above its horizon, the three columns marked on it. The units are pooled images (豆兵: 撒豆冲关's atlas;
// beasts: 守墙关's frames), laid out every frame by the engine's numbers and scaled by depth — no physics, no tween per
// unit, no per-frame depth changes (layers keep a fixed order; a wave's beasts are handed out far to near).
import * as Phaser from 'phaser';
import { newGame, step, aim, waveLeft, waveCount, perRank, hordeAll, tierOf, colMid, colOf, castJieyin, bossRows, fxOf, capOf, COLS, TOP, setZhen, wxFace, keOf, HEADS } from 'sadoushou-core';
import { W, H, CX, Y0, HY, HALF, CARD, sOf, yOf, xOf, zOfY, uOfX } from './view.js';
import { makeTextures, makeNumberFont, makeEmitters, rng, canvasTex, rounded } from './fx.js';
import { Hud, PILL_BLUE, SealGlow, WORDS, pill, text } from './hud.js';
import { Sfx } from './sfx.js';
import { lookOf, lookArts, loopAt, arcAt, fanAt } from '../../../scripts/games/jieyin/flight.js';
import { skillName } from '../../../scripts/games/beast-skills.js';

const MAXQ = 160;                 // the squad's sprites at the wall at most (the blue number tells the rest)
const MAXS = 60;                  // 豆兵 in flight drawn at most
const MAXB = 380;                 // beast sprites at most (the red number tells the rest)
const SOLDIER_H = 40;             // a 豆兵's height at the wall (px); smaller up the road
const GOLD = Math.PI * (3 - Math.sqrt(5));
const SLOTS = Array.from({ length: MAXQ }, (_, i) => { const r = 5.6 * Math.sqrt(i + 0.5), a = i * GOLD; return [r * Math.cos(a) * 1.3, r * Math.sin(a) * 0.4]; });
const HAND = { u: 0.72, v: 0.3 }; // xiaoman-cast.webp's raised hand (its glowing charm), 0…1 of the picture
// 结印's spell (Hanli 10-28: 「打怪的法术也让用户看到」): its flight (ms), its number's size, the slow beat at impact (s, at 0.3×).
const SPELL = { fly: 300, num: 100, slow: 0.4 };
const D = { ground: 0, beast: 20, boss: 25, belt: 27, shot: 30, squad: 32, rush: 35, wall: 40, man: 41, fx: 3000, num: 3100, hud: 4000 };
const TIER_TINT = [0xffffff, 0xfff0c8, 0xe0a060];
// a power's look (its row's `color` over these): the card's face, the chip, the shot. Shots by form: a burning ball
// (火弹), quick small bolts (连珠), green bolts up every column (分兵), a long white streak (穿云) — light, no painting.
const FX_COLOR = { huo: 0xff7a2a, lian: 0x5fe0ff, fen: 0x8fe36b, chuan: 0xe8f4ff, bing: 0x9fdcff, lei: 0xc9a2ff, huan: 0xd0405a };
const SHOT_LOOK = { huo: { sx: 1.25, sy: 1.25, glow: 0xff7a2a }, lian: { sx: 0.5, sy: 0.9, glow: 0x5fe0ff }, fen: { sx: 0.7, sy: 0.9, glow: 0x8fe36b }, chuan: { sx: 0.4, sy: 2.4, glow: 0xe8f4ff } };
// 奇正 (phase 2): the formation's 豆兵 in plain blend — 正 a gold tint and a longer stride, 奇 a pale green and smaller
const ZHEN_LOOK = { zheng: { tint: 0xffd36b, sx: 1, sy: 1.25 }, qi: { tint: 0xb8f0a0, sx: 0.85, sy: 0.85 } };
// a 大妖's weak-moment cue (a head shakes, a face screws up): a banner under the road's far end, below where any 大妖 stands
// (its bar and name are over its head: drawOneBoss), clear of the other banners (400 · 520 · 560 · 600)
const CUE_Y = 640;
const SHADE_TINT = 0x8a90a8;  // 蠪侄's shadow heads (weak.js `head`): its own picture, greyed and see-through
const CRY_TINT = 0x9fd8ff;    // 合窳 crying: the light on its neck thins (plain tint, no glow)
const HARD_TINT = 0xb8ad98;   // 合窳 between cries: hide like stone
const hexOf = (c) => (typeof c === 'string' ? Phaser.Display.Color.HexStringToColor(c).color : c);
const SLOW_TINT = 0xa8dcff; // the beasts under 冰符
const SLEEP_TINT = 0x8a8fa8; // a pack lying still (犰狳 眠: beast-skills.js)
const backOut = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const quadOut = (t) => t * (2 - t);
const hash = (j, k = 1) => (((j * 2654435761 + k * 40503) >>> 0) % 10007) / 10007; // a stable 0…1 per beast
/** Where a beast's frames live (its row's `art`): 守墙关's by default, 撒豆冲关's, or this kit's own (第一回's 马家 people). */
const artDir = (b, art) => ({ sadou: `${b}../sadou/art/`, sadoushou: `${b}art/` })[art] ?? `${b}../shouqiang/art/`;
/** A beast row's frames, its hit and its poses (a 大妖's `warn` · `rush` frames). */
const framesOf = (k) => [...new Set([...k.frames, k.hit, ...Object.values(k.pose ?? {})])];
/** The belt's pictures a level names (a card's or a wall's `icon`), each once. */
const beltIcons = (level) => [...new Set((level.belt?.lines ?? []).flatMap((ln) => [ln.wall?.icon, ...(ln.cards ?? []).map((c) => c.icon)]).filter(Boolean))];

export class PlayScene extends Phaser.Scene {
  constructor() { super('play'); }

  init(cfg) {
    this.cfg = cfg;
    this.lang = cfg.lang === 'en' ? 'en' : 'zh';
    // a level's own words over the kit's (守灶台: 灶台 for 山门, 马家 for 兽潮, its won and lost banners)
    this.w = { ...WORDS[this.lang], ...(cfg.level.words?.[this.lang] ?? {}) };
  }

  preload() {
    const b = this.cfg.base, sd = `${b}../sadou/art/`, sq = `${b}../shouqiang/art/`, sl = `${b}../shoulu/art/`;
    this.missing = new Set();
    this.load.on('loaderror', (f) => this.missing.add(f.key));
    this.load.atlas('units', `${sd}units.webp`, `${sd}units.json`);
    // a level's own ground (`art`: 守灶台's hut floor, its 灶台 for the wall, the hut's far end for the sky), else the kit's
    const own = `${b}art/`, la = this.cfg.level.art ?? {};
    this.load.image('tex-road', la.road ? `${own}${la.road}.webp` : `${sd}tex-road.webp`);
    this.load.image('tex-side', la.side ? `${own}${la.side}.webp` : `${sd}tex-side.webp`);
    this.load.image('wall', la.wall ? `${own}${la.wall}.webp` : `${sq}wall.webp`);
    this.load.image('xiaoman', `${sq}xiaoman-cast.webp`);
    for (const a of lookArts()) this.load.image(`jy-${a}`, `${b}../jieyin/art/${a}.webp`); // 结印's spells' pictures (jieyin/flight.js)
    this.load.image('sky', la.sky ? `${own}${la.sky}.webp` : `${b}../../../worlds/jiuding/art/backdrop/${this.cfg.level.sky ?? 'cloudy-day'}.webp`);
    for (const [id, k] of Object.entries(this.cfg.kit.beasts)) {
      if (id.startsWith('_')) continue;
      for (const f of framesOf(k)) this.load.image(`${id}-${f}`, `${artDir(b, k.art)}${id}-${f}.webp`);
      // 冰夷双龙 stood (a `hold` boss): its twin's picture beside it (守家's twinArt: shouqiang/art/shuanglong2-*)
      if (k.twinArt && bossRows(this.cfg.level).some((r) => r.beast === id && r.hold)) for (const f of framesOf(k)) this.load.image(`${k.twinArt}-${f}`, `${artDir(b, k.art)}${k.twinArt}-${f}.webp`);
    }
    for (const ic of beltIcons(this.cfg.level)) this.load.image(ic, `${own}${ic}.webp`);
    if (this.cfg.level.pieces) this.load.image('piece-break', `${own}bowl-break.webp`);
    this.load.image('yy', `${sl}yinyue.webp`);
    this.load.json('yy-meta', `${sl}yinyue.json`);
    const bar = this.add.graphics();
    this.load.on('progress', (p) => bar.clear().fillStyle(0x000000, 0.4).fillRoundedRect(120, 470, 300, 20, 10).fillStyle(0xffd34d, 1).fillRoundedRect(122, 472, 296 * p, 16, 8));
    this.load.on('complete', () => bar.destroy());
  }

  create() {
    const { kit, level, seed, reducedMotion } = this.cfg;
    this.calm = Boolean(reducedMotion);
    this.cameras.main.setZoom(this.cfg.zoom ?? 1).centerOn(W / 2, H / 2);
    this.g = newGame(kit, level, { seed, show: true, calm: this.calm }); // show: 结印 flies before it lands (core.js castJieyin)
    this.rand = rng(seed);
    makeTextures(this);
    this.cardTextures();
    this.standIns();
    this.yinyueFrame();
    makeNumberFont(this, 'numBig', { fill: ['#fffbe0', '#ffd23f', '#ff8a00'], stroke: '#4a1500', size: 64, line: 13 });
    makeNumberFont(this, 'numGood', { fill: ['#ffffff', '#d6f6ff', '#7fd8ff'], stroke: '#0b2556', size: 60, line: 12 });
    makeNumberFont(this, 'numGold', { fill: ['#fffde8', '#ffe36b', '#ffb000'], stroke: '#5a2a00', size: 60, line: 12 });
    makeNumberFont(this, 'numBad', { fill: ['#ffffff', '#ffd0c8', '#ff6a5a'], stroke: '#4a0610', size: 60, line: 12 });
    makeNumberFont(this, 'numSmall', { fill: ['#ffffff', '#ffffff'], stroke: '#1b0d05', size: 36, line: 8 });
    this.em = makeEmitters(this, D.fx, this.calm ? 0.45 : 1);
    this.sfx = new Sfx(this.cfg.shell); // its sounds go to the shell's one sound layer
    this.ground();
    this.hud = new Hud(this, { depth: D.hud });
    this.hud.setTier(tierOf(this.g).name[this.lang]);
    this.makePools();
    this.makeWall();
    this.makeBoss();
    this.cards = new Map();       // belt item id → what draws it
    this.running = false;
    this.ended = false;
    this.saidAt = -99;
    this.said = new Set();
    this.aimX = 0;
    this.makeZhen();
    this.input.on('pointerdown', (p, over) => { this.sfx.wake(); if (this.onZhen(over)) return; this.aimX = uOfX(p.worldX); });
    // a mouse aims as it moves; a finger as it drags (a tap on the 奇正 button never moves the aim)
    this.input.on('pointermove', (p) => { if (this.zhenHeld) return; if (p.isDown || !p.wasTouch) this.aimX = uOfX(p.worldX); });
    this.input.on('pointerup', () => { this.zhenHeld = false; });
    this.keys = this.input.keyboard?.addKeys('A,D,LEFT,RIGHT');
    if (this.zhenBtn) this.input.keyboard?.on('keydown-SPACE', () => this.toggleZhen());
    this.input.keyboard?.on('keydown', () => this.sfx.wake());
    this.events.once('shutdown', () => { this.sfx.close(); this.offShell?.(); this.offShell = null; });
    if (this.cfg.shell) {
      this.offShell = this.cfg.shell.onPause?.((on) => this.setPaused(on));
      if (this.cfg.shell.paused?.()) this.events.once('create', () => this.setPaused(Boolean(this.cfg.shell.paused?.())));
    }
    this.held = Boolean(this.cfg.hold?.on);
    if (!this.held) this.leadIn();
    this.fact({ t: 'start', level: level.id });
  }

  leadIn() {
    const { level } = this.cfg;
    this.hud.lead(level.lead, level.leadSec ?? 4.5, level.countdown ?? 3, {
      onBig: () => { this.em.burst('beans', 30, this.man.x, this.man.y - 80); this.sfx.pop(); },
      onTick: () => this.sfx.tick(),
      go: () => this.go(),
    });
  }

  release() {
    if (!this.held) return;
    this.held = false;
    this.leadIn();
  }

  go() {
    this.running = true;
    this.sfx.go();
    this.hud.hint();
    this.say('start');
    this.fact({ t: 'go' });
  }

  setPaused(on) {
    if (!this.sys.isActive() && !this.sys.isPaused()) return;
    if (on && !this.sys.isPaused()) this.scene.pause();
    else if (!on && this.sys.isPaused()) this.scene.resume();
  }

  // ---------------------------------------------------------------- textures

  /** The cards and the stone wall, drawn once: a framed card with a glowing face; a grey block with rubble. */
  cardTextures() {
    const card = (key, glass, rim) => canvasTex(this, key, 160, 120, (c, w, h) => {
      rounded(c, 4, 8, w - 8, h - 12, 16); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill();
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, glass[0]); g.addColorStop(1, glass[1]);
      rounded(c, 4, 4, w - 8, h - 12, 16); c.fillStyle = g; c.fill();
      c.lineWidth = 6; c.strokeStyle = rim; c.stroke();
      rounded(c, 14, 10, w - 28, 14, 7); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill();
    });
    card('card-blue', ['rgba(120,214,255,0.92)', 'rgba(36,110,230,0.85)'], '#0b2556');
    card('card-gold', ['rgba(255,240,140,0.95)', 'rgba(255,160,10,0.9)'], '#5a2a00');
    card('card-red', ['rgba(255,120,110,0.92)', 'rgba(170,16,34,0.88)'], '#4a0610');
    // a power's card (a row in the level's `fx`, or the kit's): its own colour, a darker rim, a light band across
    for (const id of Object.keys({ ...(this.cfg.kit.fx ?? {}), ...(this.cfg.level.fx ?? {}) }).filter((k) => !k.startsWith('_'))) {
      const col = Phaser.Display.Color.IntegerToColor(hexOf(fxOf(this.g, id).color ?? FX_COLOR[id] ?? 0xffffff));
      const rgba = (k, a) => `rgba(${Math.round(col.red * k)},${Math.round(col.green * k)},${Math.round(col.blue * k)},${a})`;
      card(`card-fx-${id}`, [rgba(1, 0.95), rgba(0.55, 0.92)], rgba(0.25, 1));
    }
    // a 五行卡's five faces (the kit's `wuxing`): each element its colour
    for (const [el, row] of Object.entries(this.cfg.kit.wuxing ?? {})) {
      if (!row?.color) continue;
      const col = Phaser.Display.Color.IntegerToColor(hexOf(row.color));
      const rgba = (k, a) => `rgba(${Math.round(col.red * k)},${Math.round(col.green * k)},${Math.round(col.blue * k)},${a})`;
      card(`card-wx-${el}`, [rgba(1, 0.95), rgba(0.5, 0.92)], rgba(0.2, 1));
    }
    canvasTex(this, 'block', 180, 130, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#b9b4a8'); g.addColorStop(1, '#6f6a60');
      c.fillStyle = g; c.strokeStyle = '#2e2a24'; c.lineWidth = 5;
      rounded(c, 18, 6, w - 36, h - 30, 8); c.fill(); c.stroke();
      c.lineWidth = 3; c.strokeStyle = 'rgba(40,36,30,0.7)';
      for (const [x0, y0, x1, y1] of [[40, 40, 80, 60], [80, 60, 70, 90], [110, 30, 130, 70], [130, 70, 118, 96]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
      c.fillStyle = '#8a8478';
      for (const [x, y, r] of [[10, h - 18, 10], [26, h - 10, 8], [w - 14, h - 16, 11], [w - 32, h - 8, 7], [w / 2, h - 8, 6]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); }
    });
  }

  standIns() {
    const fill = (key, w, h, col) => {
      if (this.textures.exists(key) && !this.missing.has(key)) return;
      if (this.textures.exists(key)) this.textures.remove(key);
      canvasTex(this, key, w, h, (c) => { c.fillStyle = col; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, 7); c.fill(); });
    };
    for (const [id, k] of Object.entries(this.cfg.kit.beasts)) if (!id.startsWith('_')) for (const f of framesOf(k)) fill(`${id}-${f}`, 120, 120, '#7a4a2a');
    for (const ic of beltIcons(this.cfg.level)) fill(ic, 96, 96, '#d9b46a');
    if (this.cfg.level.pieces) fill('piece-break', 96, 96, '#d9c8a0');
    for (const [k, col] of [['tex-road', '#9c8a70'], ['tex-side', '#5d7a4c'], ['sky', '#c9cdbf'], ['wall', '#8a8478'], ['xiaoman', '#eeeeee']]) fill(k, 64, 64, col);
    if (this.missing.has('units') || !this.textures.exists('units')) {
      if (this.textures.exists('units')) this.textures.remove('units');
      const t = this.textures.createCanvas('units', 192, 90), c = t.getContext();
      ['#ffd23f', '#ffc12f', '#ffe066'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(i * 64 + 32, 45, 26, 0, 7); c.fill(); });
      ['soldier-1', 'soldier-2', 'bean'].forEach((n, i) => t.add(n, 0, i * 64, 0, 64, 90));
      t.refresh();
    }
  }

  yinyueFrame() {
    const meta = this.cache.json.get('yy-meta');
    if (meta && this.textures.exists('yy') && !this.missing.has('yy')) {
      const [cw, ch] = meta.cell, [x, y] = meta.sheets.yinyue['idle-1'];
      this.textures.get('yy').add('idle-1', 0, x, y, cw, ch);
    }
  }

  // ---------------------------------------------------------------- the world, painted once

  /** The ink mountains over the horizon, the road and its banks in perspective and its three columns, into ONE texture. */
  ground() {
    const can = this.textures.createCanvas('ground', W, H), c = can.getContext();
    const sky = this.textures.get('sky').getSourceImage();
    const sh = sky.height * (W / sky.width);
    c.drawImage(sky, 0, 0, sky.width, sky.height, 0, HY + 150 - sh * 0.82, W, sh);
    const road = this.textures.get('tex-road').getSourceImage(), side = this.textures.get('tex-side').getSourceImage();
    const top = Math.ceil(yOf(TOP + 30));
    for (let y = top; y < H; y += 1) {
      const z = zOfY(y + 0.5), s = sOf(z);
      const sv = Math.floor(((z * 6) % side.height + side.height) % side.height);
      c.drawImage(side, 0, sv, side.width, 1, CX - W * 1.6 * s - 200, y, W * 3.2 * s + 400, 1);
      c.fillStyle = 'rgba(222,216,192,0.5)'; c.fillRect(0, y, W, 1); // the banks washed toward the paper, so the road leads
      const rv = Math.floor(((z * 9) % road.height + road.height) % road.height);
      const half = HALF * s * 1.06;
      c.drawImage(road, 0, rv, road.width, 1, CX - half, y, half * 2, 1);
    }
    // the three columns: the side ones a shade cooler (the cards' belts), the middle warmer (the tide's), split by ink
    const band = (a, b, col) => {
      c.fillStyle = col; c.beginPath();
      c.moveTo(xOf(a, -6), yOf(-6)); c.lineTo(xOf(b, -6), yOf(-6)); c.lineTo(xOf(b, TOP + 30), yOf(TOP + 30)); c.lineTo(xOf(a, TOP + 30), yOf(TOP + 30));
      c.closePath(); c.fill();
    };
    band(...COLS.L, 'rgba(70,130,200,0.13)'); band(...COLS.R, 'rgba(70,130,200,0.13)'); band(...COLS.M, 'rgba(160,60,30,0.08)');
    c.strokeStyle = 'rgba(40,28,14,0.55)'; c.lineWidth = 3;
    for (const u of [-1.06, 1.06]) { c.beginPath(); c.moveTo(xOf(u, -6), yOf(-6)); c.lineTo(xOf(u, TOP + 30), yOf(TOP + 30)); c.stroke(); }
    c.setLineDash([14, 10]); c.strokeStyle = 'rgba(40,28,14,0.35)'; c.lineWidth = 2;
    for (const u of [COLS.M[0], COLS.M[1]]) { c.beginPath(); c.moveTo(xOf(u, -6), yOf(-6)); c.lineTo(xOf(u, TOP + 30), yOf(TOP + 30)); c.stroke(); }
    c.setLineDash([]);
    const mist = c.createLinearGradient(0, top - 40, 0, yOf(TOP - 20));
    mist.addColorStop(0, 'rgba(214,218,206,0.95)'); mist.addColorStop(1, 'rgba(214,218,206,0)');
    c.fillStyle = mist; c.fillRect(0, top - 40, W, yOf(TOP - 20) - top + 40);
    c.fillStyle = 'rgba(232,226,208,0.16)'; c.fillRect(0, 0, W, H);
    can.refresh();
    this.add.image(0, 0, 'ground').setOrigin(0, 0).setDepth(D.ground);
    const tone = this.cfg.level.tone;
    if (tone) this.add.rectangle(W / 2, H / 2, W, H, Phaser.Display.Color.HexStringToColor(tone.color).color, tone.alpha).setDepth(D.fx - 10);
    this.add.image(W / 2, H / 2, 'vignette').setDisplaySize(W, H).setDepth(D.fx - 9);
  }

  makeWall() {
    const wall = this.add.image(CX, Y0 + 10, 'wall').setOrigin(0.5, 0).setDepth(D.wall);
    wall.setScale((W + 60) / wall.width);
    this.wall = wall;
    this.man = this.add.image(CX, Y0 + 92, 'xiaoman').setOrigin(0.5, 0.9).setDepth(D.man);
    this.man.setScale(104 / this.man.height);
    this.manBase = this.man.scaleX;
    // 结印's progress at his hand (hud.js SealGlow): the raised fist of xiaoman-cast.webp, as a share of the picture
    const hand = () => ({ x: this.man.x + (HAND.u - 0.5) * this.man.displayWidth, y: this.man.y + (HAND.v - 0.9) * this.man.displayHeight });
    this.sealGlow = new SealGlow(this, { depth: D.man + 1, at: hand, em: this.em, calm: this.calm });
  }

  // ---------------------------------------------------------------- the belt: cards and walls coming down the sides

  cardOf(it) {
    let v = this.cards.get(it.id);
    if (v) return v;
    // the belt keeps its order as it rides, so a card's depth is set once: the nearer over the farther
    const d = D.belt + (1000 - it.z) / 2000;
    // a wall with a picture of its own (沈家的门, 戴九履一's chestnuts) stands as that picture; a card's picture rides on its face
    const wallPic = it.kind === 'block' && it.icon;
    const img = this.add.image(0, 0, wallPic ? it.icon : it.kind === 'block' ? 'block' : 'card-blue').setOrigin(0.5, 1).setDepth(d);
    const icon = it.kind === 'card' && it.icon ? this.add.image(0, 0, it.icon).setOrigin(0.5, 1).setDepth(d + 0.00005) : null;
    // a power's card says what it is and its number in words (火弹 6秒 · 雷符 ×2 · 换命 −30%), the font's
    // (a Text redraws its canvas on every size change: drawn once at 34 px, then only scaled as it rides down)
    const label = it.fx || it.wx ? text(this, 0, 0, '', 34, { thick: 6 }).setLineSpacing(-8).setDepth(d + 0.0001) : this.add.bitmapText(0, 0, 'numGood', '', 60).setOrigin(0.5).setDepth(d + 0.0001);
    v = { img, icon, label, punch: 0, face: null, pic: Boolean(wallPic), fx: it.fx, wx: Boolean(it.wx) };
    this.cards.set(it.id, v);
    return v;
  }

  dropCard(id) {
    const v = this.cards.get(id);
    if (!v) return;
    v.img.destroy(); v.label.destroy(); v.icon?.destroy();
    this.cards.delete(id);
  }

  drawBelt(dt) {
    for (const it of this.g.belt) {
      const on = !it.gone && it.z < TOP + 12;
      if (!on) { if (this.cards.has(it.id)) this.dropCard(it.id); continue; }
      const v = this.cardOf(it), s = sOf(it.z), [a, b] = COLS[it.col];
      const x = xOf((a + b) / 2, it.z), y = yOf(it.z), wpx = (b - a) * HALF * s * CARD;
      v.punch = Math.max(0, v.punch - dt * 6);
      const k = 1 + v.punch * 0.18;
      if (it.kind === 'block') {
        const tall = v.pic ? v.img.height / v.img.width : 0.76;
        v.img.setPosition(x, y + 6 * s).setDisplaySize(wpx * (v.pic ? 0.9 : 1.05) * k, wpx * (v.pic ? 0.9 : 1) * tall * k);
        v.label.setFont('numSmall').setText(String(Math.ceil(it.hp))).setPosition(x, y - wpx * 0.36).setFontSize(Math.round(18 + 30 * s)).setScale(k);
        continue;
      }
      if (v.fx) { this.drawPowerCard(it, v, x, y, s, wpx, k); continue; }
      if (v.wx) { this.drawWxCard(it, v, x, y, s, wpx, k); continue; }
      const n = Math.floor(it.n), face = it.gold ? 'card-gold' : n < 0 ? 'card-red' : 'card-blue';
      if (v.face !== face) { v.face = face; v.img.setTexture(face); v.label.setFont(it.gold ? 'numGold' : n < 0 ? 'numBad' : 'numGood'); }
      v.img.setPosition(x, y + 4 * s).setDisplaySize(wpx * k, wpx * 0.72 * k);
      // a card with a picture (桂花糕, 家里的碗, 租): the picture over its upper half, the number under it
      if (v.icon) v.icon.setPosition(x - wpx * 0.2 * k, y - wpx * 0.1).setDisplaySize(wpx * 0.46 * k, wpx * 0.46 * k * (v.icon.height / v.icon.width));
      v.label.setText(n < 0 ? `-${-n}` : `+${n}`).setPosition(v.icon ? x + wpx * 0.2 * k : x, y - wpx * 0.36).setFontSize(Math.round(20 + 36 * s)).setScale(k);
    }
  }

  /** What a power's card reads: its short name and its number (seconds · ranks · the cost). */
  powerWords(it) {
    const f = fxOf(this.g, it.fx), name = f.short?.[this.lang] ?? f.name?.[this.lang] ?? it.fx, en = this.lang === 'en';
    if (it.fx === 'lei') return `${name}\n×${Math.max(1, Math.floor(it.n))}`;
    if (it.fx === 'huan') return `${name}\n-${Math.round(-it.n)}%`;
    return `${name}\n${Math.floor(it.n)}${en ? 's' : '秒'}`;
  }

  drawPowerCard(it, v, x, y, s, wpx, k) {
    const face = `card-fx-${it.fx}`;
    if (v.face !== face) { v.face = face; v.img.setTexture(this.textures.exists(face) ? face : 'card-blue'); }
    v.img.setPosition(x, y + 4 * s).setDisplaySize(wpx * k, wpx * 0.72 * k);
    v.label.setText(this.powerWords(it)).setPosition(x, y - wpx * 0.36).setScale(((12 + 22 * s) / 34) * k); // setText redraws only when the words change
  }

  /** A 五行卡 (core.js turnWx): its element's face and words (水 · 冰符); held near the line (`lock`), it sits a little lower and
      stops its sway — the face it will give. */
  drawWxCard(it, v, x, y, s, wpx, k) {
    const face = `card-wx-${it.wx}`, row = wxFace(this.g, it.wx), held = it.z < (this.cfg.kit.wuxing?.lock ?? 10);
    if (v.face !== face) { v.face = face; v.img.setTexture(this.textures.exists(face) ? face : 'card-blue'); v.punch = Math.max(v.punch, 0.8); }
    const sway = held || this.calm ? 0 : Math.sin(this.time.now / 160 + it.id) * 0.04;
    v.img.setPosition(x, y + (held ? 8 : 4) * s).setDisplaySize(wpx * k, wpx * 0.72 * k).setRotation(sway).setAlpha(held ? 1 : 0.92);
    v.label.setText(`${row.name?.[this.lang] ?? it.wx}\n${row.short?.[this.lang] ?? ''}`).setPosition(x, y - wpx * 0.36).setScale(((12 + 22 * s) / 34) * k);
  }

  // ---------------------------------------------------------------- 奇正 (a level's `qizheng`): the formation button

  /** The button, on the grass right of the road, outside its edge and its cards at that height (never over the squad, a
      column or a card): what is on (正阵 · 奇阵); a tap or SPACE turns it, never moving the aim. */
  makeZhen() {
    if (!this.g.zhen) return;
    // 126 × 78 (its face ≈ 70 tall: 44 CSS px on a 375-wide phone, a thumb's size); the road and its cards end at ≈ 395 at its
    // foot (y 461), left of it
    const x = W - 70, y = 422;
    pill(this, 'pill-zhen', ...PILL_BLUE, 126, 78);
    this.zhenBtn = this.add.image(x, y, 'pill-zhen').setDepth(D.hud).setInteractive({ useHandCursor: true });
    this.zhenText = text(this, x, y - 3, '', 22, { color: '#fffbe0' }).setDepth(D.hud + 1);
    this.zhenBtn.on('pointerdown', () => { this.zhenHeld = true; this.toggleZhen(); });
    this.drawZhen();
  }
  onZhen(over) { return Boolean(this.zhenBtn && over?.includes(this.zhenBtn)); }
  toggleZhen() {
    if (!this.running || this.ended) return;
    setZhen(this.g, this.g.zhen === 'zheng' ? 'qi' : 'zheng');
  }
  drawZhen() {
    if (!this.zhenBtn) return;
    const z = this.g.zhen;
    this.zhenText.setText(this.w.zhen[z]);
    this.zhenBtn.setTint(z === 'zheng' ? 0xffe9a0 : 0xc8f5b8);
  }
  on_zhen(e) {
    this.drawZhen();
    this.hud.banner(this.w.zhenSay[e.zhen], { color: e.zhen === 'zheng' ? '#ffe36b' : '#c8f5b8', y: 600 });
    this.tweens.add({ targets: this.zhenBtn, scaleX: 1.1, scaleY: 1.05, yoyo: true, duration: 120 });
    this.sfx.pop();
    this.fact({ t: 'zhen', zhen: e.zhen });
  }

  // ---------------------------------------------------------------- pools: the squad, the stream, beasts, ghosts, numbers

  makePools() {
    const f = this.textures.getFrame('units', 'soldier-1');
    this.manScale = SOLDIER_H / f.height;
    this.run2 = this.textures.get('units').has('soldier-2') ? 'soldier-2' : 'soldier-1';
    this.squad = Array.from({ length: MAXQ }, () => this.add.image(0, 0, 'units', 'soldier-1').setOrigin(0.5, 0.92).setDepth(D.squad).setVisible(false));
    this.shots = Array.from({ length: MAXS }, () => this.add.image(0, 0, 'units', 'soldier-1').setOrigin(0.5, 0.92).setDepth(D.shot).setVisible(false));
    this.beasts = Array.from({ length: MAXB }, () => { const s = this.add.image(0, 0, 'units', 'bean').setOrigin(0.5, 0.9).setDepth(D.beast).setVisible(false); s.key = null; return s; });
    this.srcH = new Map();
    this.wavePills = Array.from({ length: 8 }, () => ({
      pill: this.add.image(0, 0, 'pill-red').setDepth(D.num).setVisible(false),
      num: this.add.bitmapText(0, 0, 'numBig', '', 44).setOrigin(0.5).setDepth(D.num + 1).setVisible(false),
    }));
    this.ghosts = [];
    this.nums = [];
    this.squadX = CX;
    // the attack form on (core.js g.form): a chip over the squad — its name, the seconds left, a bar running down
    this.chip = {
      back: this.add.graphics().setDepth(D.num + 3),
      label: text(this, 0, 0, '', 20, { thick: 5 }).setDepth(D.num + 4).setVisible(false),
      glow: this.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(D.squad - 0.5).setVisible(false),
    };
  }

  /** The form chip: over the squad, following it; the frost under it while 冰符 holds. */
  drawChip() {
    const g = this.g, c = this.chip, f = g.form, slow = g.slowT > 0 && g.slowOf !== 'dip'; // the torches' dip is told by its banner, not as 冰符
    const held = g.stillT > 0 && g.stillOf === 'beam'; // the mirror's light holds the squad (drawBeam draws the light on it)
    c.back.clear();
    if (!f && !slow && !held) { c.label.setVisible(false); c.glow.setVisible(false); return; }
    const x = Phaser.Math.Clamp(this.squadX, 70, W - 70), y = Y0 - 92;
    const parts = [];
    if (f) parts.push(`${fxOf(g, f.id).name?.[this.lang] ?? f.id} ${Math.ceil(f.t)}${this.lang === 'en' ? 's' : '秒'}`);
    if (slow) parts.push(`${fxOf(g, 'bing').short?.[this.lang] ?? '冰'} ${Math.ceil(g.slowT)}${this.lang === 'en' ? 's' : '秒'}`);
    if (held) parts.unshift(`${this.w.held} ${Math.ceil(g.stillT)}${this.lang === 'en' ? 's' : '秒'}`);
    c.label.setVisible(true).setText(parts.join(' · ')).setPosition(x, y - 2);
    const w = Math.max(96, c.label.width + 24), col = held ? 0xe8f4ff : hexOf(f ? fxOf(g, f.id).color ?? FX_COLOR[f.id] : fxOf(g, 'bing').color ?? FX_COLOR.bing);
    c.back.fillStyle(0x0a0814, 0.72).fillRoundedRect(x - w / 2, y - 17, w, 34, 14).lineStyle(3, col, 1).strokeRoundedRect(x - w / 2, y - 17, w, 34, 14);
    const share = held ? Phaser.Math.Clamp(g.stillT / Math.max(0.1, this.cfg.level.beam?.hold ?? 1), 0, 1) : f ? Phaser.Math.Clamp(f.t / Math.max(0.1, f.of), 0, 1) : Phaser.Math.Clamp(g.slowT / 6, 0, 1);
    c.back.fillStyle(col, 1).fillRoundedRect(x - w / 2 + 8, y + 10, (w - 16) * share, 4, 2);
    // the squad glows in the form's colour
    if (f && !this.calm) c.glow.setVisible(true).setTint(col).setPosition(this.squadX, Y0 - 22).setScale(5.5, 2.4).setAlpha(0.35 + 0.15 * Math.sin(this.time.now / 120));
    else c.glow.setVisible(false);
  }

  texH(key) {
    if (!this.srcH.has(key)) this.srcH.set(key, this.textures.get(key).getSourceImage().height || 100);
    return this.srcH.get(key);
  }

  /** The squad: as many as it has (to MAXQ), packed at the wall under the aim, a firing bob; tinted by its tier. */
  drawSquad(dt) {
    const g = this.g, t = this.time.now / 1000, n = Math.min(MAXQ, g.squad);
    const tx = xOf(g.aimX, 0);
    this.squadX += (tx - this.squadX) * Math.min(1, dt * 16);
    const tint = g.stillT > 0 ? (g.stillOf === 'beam' ? 0xcfe8ff : 0x9a9aa8) : TIER_TINT[Math.min(g.tier, TIER_TINT.length - 1)]; // stilled: ice under the mirror's light, grey by a stoop (core.js BEAST_DOES.still)
    const sc = this.manScale * (1 + g.tier * 0.12);
    for (let i = 0; i < MAXQ; i += 1) {
      const m = this.squad[i];
      if (i >= n) { if (m.visible) m.setVisible(false); else break; continue; }
      const [ox, oy] = SLOTS[i];
      const fire = this.running && !this.ended ? Math.abs(Math.sin(t * 12 + i)) * 3 : 0;
      m.setVisible(true).setFrame(((t * 8 + i) | 0) & 1 ? this.run2 : 'soldier-1').setPosition(this.squadX + ox, Y0 - 4 - oy * 1.6 - fire).setScale(sc);
      if (m.tintTopLeft !== tint) m.setTint(tint);
    }
    this.shownSquad = n;
  }

  drawShots() {
    const g = this.g, t = this.time.now / 1000, tint = TIER_TINT[Math.min(g.tier, TIER_TINT.length - 1)];
    let k = 0;
    for (const s of g.shots) {
      if (k >= MAXS) break;
      const sc = sOf(s.z), m = this.shots[k++], look = s.form ? SHOT_LOOK[s.form] : null;
      if (look) { // a form's shot: light, its colour, its shape
        if (m.look !== s.form) { m.look = s.form; m.setTexture('glow').setBlendMode(Phaser.BlendModes.ADD).setOrigin(0.5, 0.5).setTint(look.glow); }
        const pulse = s.form === 'huo' ? 1 + 0.15 * Math.sin(t * 30 + k) : 1;
        m.setVisible(true).setPosition(xOf(s.x, s.z), yOf(s.z) - 14 * sc).setScale(look.sx * sc * pulse, look.sy * sc * pulse);
        if (s.form === 'huo' && !this.calm && this.rand() < 0.08) this.em.burst('fire', 1, m.x, m.y);
        continue;
      }
      if (m.look) { m.look = null; m.setTexture('units', 'soldier-1').setBlendMode(Phaser.BlendModes.NORMAL).setOrigin(0.5, 0.92); }
      const zl = s.zhen ? ZHEN_LOOK[s.zhen] : null; // 奇正's 豆兵: a tint and a shape of their own
      m.setVisible(true).setFrame(((t * 12 + k) | 0) & 1 ? this.run2 : 'soldier-1').setPosition(xOf(s.x, s.z), yOf(s.z)).setScale(this.manScale * sc * 0.9 * (zl?.sx ?? 1), this.manScale * sc * 0.9 * (zl?.sy ?? 1));
      const tt = zl?.tint ?? tint;
      if (m.tintTopLeft !== tt) m.setTint(tt);
    }
    for (; k < MAXS && this.shots[k].visible; k += 1) this.shots[k].setVisible(false);
  }

  /** The waves: a loose, jostling crowd down the middle — each beast its own stable offset, size and facing, the
      edges ragged — as many as the budget shows, handed out far to near; its number over its back. */
  drawBeasts() {
    const g = this.g, t = this.time.now / 1000, beasts = g.beasts, slow = g.slowT > 0;
    const waves = [...g.live].sort((a, b) => b.front - a.front);
    const total = waves.reduce((s, w) => s + waveCount(w), 0) || 1;
    let k = 0, pi = 0;
    for (const wv of waves) {
      const left = waveLeft(wv), n = left.reduce((s, u) => s + u.n, 0);
      const v = Math.min(n, Math.max(8, Math.floor((MAXB * n) / total)), MAXB - k);
      const per = perRank(wv.span, this.cfg.level), gap = this.cfg.level.rank ?? 2.2, wid = wv.span[1] - wv.span[0];
      const kinds = [...left].reverse(); // the front rank first
      const kindAt = (j) => { let c = 0; for (const u of kinds) { c += u.n; if (j < c) return u.b; } return kinds.at(-1).b; };
      let back = wv.front;
      for (let j = v - 1; j >= 0; j -= 1, k += 1) { // far ranks first, so the near ones draw over them
        const r = Math.floor(j / per), col = j % per;
        const jz = (hash(j, 1) - 0.5) * gap * 1.6, ju = (hash(j, 2) - 0.5) * 1.3;
        const jost = Math.sin(t * 3 + j) * 0.012;
        const z = wv.front + r * gap + jz + (r === 0 ? Math.abs(jz) : 0);
        const u = Phaser.Math.Clamp(wv.span[0] + ((col + 0.5 + ju) / per) * wid + jost, wv.span[0] - 0.04, wv.span[1] + 0.04);
        back = Math.max(back, z);
        const b = kindAt(j), kb = beasts[b];
        const key = `${b}-${kb.frames[Math.floor(t * 6 + hash(j, 3) * 4) % kb.frames.length]}`;
        const sp = this.beasts[k];
        if (sp.key !== key) { sp.setTexture(key); sp.key = key; }
        const sc = sOf(z), size = kb.size * (0.85 + hash(j, 4) * 0.3);
        const bob = (wv.paused && !wv.aloft ? 0 : kb.fly ? Math.sin(t * 7 + j) * 10 * sc + 16 * sc : Math.abs(Math.sin(t * 8 + j)) * 3 * sc) + (wv.aloft ?? 0) * 1.6 * sc; // a skill's hover lifts it; asleep it lies still
        sp.setVisible(true).setPosition(xOf(u, z), yOf(z) - bob).setScale((size * sc) / this.texH(key)).setFlipX(hash(j, 5) < 0.35);
        const tint = slow ? SLOW_TINT : wv.paused && !wv.aloft ? SLEEP_TINT : null;
        if (sp.tinted !== tint) { sp.tinted = tint; if (tint) sp.setTint(tint); else sp.clearTint(); }
      }
      const p = this.wavePills[pi++];
      if (p) { // over its back rank, in the column it walks (the middle, or where a flock has flown) — over the group, never beside it
        const zb = back + 3, sc = sOf(zb), x = xOf(colMid(colOf((wv.span[0] + wv.span[1]) / 2)), zb), y = yOf(zb) - 90 * sc - 22;
        const sx = Math.min((0.55 + String(n).length * 0.2) * (0.5 + sc * 0.4), ((COLS.M[1] - COLS.M[0]) * HALF * sc) / 180);
        p.pill.setVisible(true).setPosition(x, y).setScale(sx, 0.5 + sc * 0.4);
        p.num.setVisible(true).setPosition(x, y - 3).setText(String(n)).setScale(0.5 + sc * 0.4);
      }
    }
    for (; k < MAXB && this.beasts[k].visible; k += 1) this.beasts[k].setVisible(false);
    for (; pi < this.wavePills.length; pi += 1) { this.wavePills[pi].pill.setVisible(false); this.wavePills[pi].num.setVisible(false); }
    this.shownBeasts = k;
  }

  /** 鬿雀's carried 豆兵 (core.js g.carried): a file of them dangling under the pack that holds them, till it lets go. */
  drawCarried() {
    // over the bursts (fx) so the fire never hides them, each on a dark edge of its own picture (plain blend)
    this.carriedViews ??= Array.from({ length: 6 }, () => ({
      edge: this.add.image(0, 0, 'units', 'soldier-1').setOrigin(0.5, 0.04).setDepth(D.fx + 1).setTint(0x1b0d05).setAlpha(0.7).setVisible(false),
      man: this.add.image(0, 0, 'units', 'soldier-1').setOrigin(0.5, 0).setDepth(D.fx + 2).setVisible(false),
    }));
    const t = this.time.now / 1000;
    let k = 0;
    for (const c of this.g.carried) {
      const w = this.g.live.find((o) => `w${o.id}` === c.by);
      if (!w || k >= this.carriedViews.length) continue;
      const z = Math.min(w.front, TOP), sc = sOf(z), x = xOf((w.span[0] + w.span[1]) / 2, z), y = yOf(z) - 30 * sc;
      for (let i = 0; i < Math.min(3, c.n) && k < this.carriedViews.length; i += 1, k += 1) {
        const px = x + (i - 1) * 30 * sc + Math.sin(t * 6 + i) * 4 * sc, py = y + Math.abs(Math.sin(t * 5 + i)) * 6 * sc, ang = Math.sin(t * 4 + i) * 20, m = this.carriedViews[k];
        m.edge.setVisible(true).setPosition(px, py).setScale(this.manScale * sc * 1.25).setAngle(ang);
        m.man.setVisible(true).setPosition(px, py).setScale(this.manScale * sc * 1.1).setAngle(ang).setTint(0xfff0c8);
      }
    }
    for (; k < this.carriedViews.length; k += 1) { this.carriedViews[k].edge.setVisible(false); this.carriedViews[k].man.setVisible(false); }
  }

  ghost(key, frame, x, y, sc, { vx = 0, vy = -300, spin = 0, life = 0.55, tint = 0xffffff } = {}) {
    let gh = this.ghosts.find((o) => !o.live);
    if (!gh) {
      if (this.ghosts.length > 90) return;
      gh = { s: this.add.image(0, 0, 'units', 'soldier-1').setOrigin(0.5, 0.8).setDepth(D.fx - 1) };
      this.ghosts.push(gh);
    }
    if (frame) gh.s.setTexture(key, frame); else gh.s.setTexture(key);
    Object.assign(gh, { live: true, vx, vy, spin, life, t: 0 });
    gh.s.setVisible(true).setPosition(x, y).setScale(sc).setAlpha(1).setRotation(0).setTint(tint);
  }

  drawGhosts(dt) {
    for (const gh of this.ghosts) {
      if (!gh.live) continue;
      gh.t += dt;
      gh.vy += 1100 * dt;
      gh.s.x += gh.vx * dt; gh.s.y += gh.vy * dt;
      gh.s.rotation += gh.spin * dt;
      gh.s.setAlpha(Math.max(0, 1 - gh.t / gh.life));
      if (gh.t >= gh.life) { gh.live = false; gh.s.setVisible(false); }
    }
  }

  num(x, y, s, font = 'numBig', size = 60, { rise = 70, life = 0.9 } = {}) {
    let n = this.nums.find((o) => !o.live);
    if (!n) {
      if (this.nums.length > 48) return;
      n = { b: this.add.bitmapText(0, 0, font, '', size).setOrigin(0.5).setDepth(D.num + 2) };
      this.nums.push(n);
    }
    n.b.setFont(font).setFontSize(size).setText(s).setPosition(x, y).setVisible(true).setAlpha(1).setScale(0.2);
    Object.assign(n, { live: true, t: 0, y0: y, rise, life });
  }

  drawNums(dt) {
    for (const n of this.nums) {
      if (!n.live) continue;
      n.t += dt;
      const f = n.t / n.life;
      const pop = f < 0.15 ? backOut(f / 0.15) * 1.2 : 1.2 - Math.min(0.2, (f - 0.15));
      n.b.setScale(pop).setY(n.y0 - n.rise * quadOut(Math.min(1, f * 1.4))).setAlpha(f > 0.7 ? 1 - (f - 0.7) / 0.3 : 1);
      if (f >= 1) { n.live = false; n.b.setVisible(false); }
    }
  }

  // ---------------------------------------------------------------- the 大妖

  /** One drawing a 大妖 (a level may send several: 马小宝 · 马三): its sprite, shadow, aura, HP bar, name. */
  makeBoss() {
    this.bossViews = bossRows(this.cfg.level).map((b) => {
      const row = this.cfg.kit.beasts[b.beast], kb = b.size ? { ...row, size: b.size } : row, key = `${b.beast}-${kb.frames[0]}`; // a 头目 of a small kind stands its row's `size`
      return {
        kb, key, hitKey: `${b.beast}-${kb.hit}`, name: kb.name?.[this.lang] ?? kb.name?.zh ?? b.beast,
        aura: this.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0x9fd8ff).setVisible(false).setDepth(D.boss - 0.5),
        img: this.add.image(0, 0, key).setOrigin(0.5, 0.92).setDepth(D.boss).setVisible(false),
        shadow: this.add.image(0, 0, 'shadow').setAlpha(0.6).setDepth(D.beast - 1).setVisible(false),
        bar: this.add.graphics().setDepth(D.num),
        num: this.add.bitmapText(0, 0, 'numSmall', '', 26).setOrigin(0.5).setDepth(D.num + 1).setVisible(false),
        label: text(this, 0, 0, kb.name?.[this.lang] ?? kb.name?.zh ?? b.beast, 20, { color: '#ffd0c0' }).setDepth(D.num + 1).setVisible(false),
        lag: 0, hitT: 0, jolt: 0, gone: false,
        // 蠪侄's heads (weak.js `head`): one a column — the true one is the picture itself, the others its shadows (drawHeads)
        shades: b.weak?.kind === 'head' ? HEADS.map(() => this.add.image(0, 0, key).setOrigin(0.5, 0.92).setDepth(D.boss - 0.2).setVisible(false)) : null,
        // 冰夷双龙 stood (`hold`): the twin beside it (kb.twinArt)
        twin: b.hold && kb.twinArt ? this.add.image(0, 0, `${kb.twinArt}-${kb.frames[0]}`).setOrigin(0.5, 0.92).setDepth(D.boss - 0.1).setVisible(false) : null,
      };
    });
    this.strip = this.add.graphics().setDepth(D.beast - 0.5).setBlendMode(Phaser.BlendModes.ADD);
    this.beamG = this.add.graphics().setDepth(D.beast - 0.4); // the mirror's light and the hold it lays (drawBeam): plain blend, seen on snow
  }

  /** The frame a 大妖 shows now: hit, else its pose for the mode (马小宝 rolls, 马三 raises the club), else its walk. */
  bossFrame(bs, v) {
    if (v.hitT > 0 || this.ended) return v.hitKey;
    const pose = v.kb.pose?.[bs.mode];
    return pose ? `${bs.beast}-${pose}` : v.key;
  }

  drawBoss(dt) {
    this.strip.clear();
    for (const bs of this.g.bosses) this.drawOneBoss(bs, this.bossViews[bs.i], dt);
  }

  drawOneBoss(bs, v, dt) {
    if (v?.shades && (v.gone || v.falling || !bs.on)) for (const sh of v.shades) sh.setVisible(false);
    if (v?.twin && (v.gone || !bs.on && !v.falling)) v.twin.setVisible(false);
    if (!v || v.gone || !bs.on && !v.falling) return;
    const t = this.time.now / 1000, sc = sOf(bs.z), x = xOf(bs.x, bs.z), y = yOf(bs.z);
    const kb = v.kb, rush = bs.mode === 'rush';
    v.hitT = Math.max(0, v.hitT - dt);
    const key = this.bossFrame(bs, v);
    if (v.img.texture.key !== key) v.img.setTexture(key);
    const breathe = Math.sin(t * 3 + bs.i) * 0.02, squash = bs.mode === 'warn' ? 0.06 * (1 - bs.modeT / bs.charge.warn) : 0;
    const spin = rush && bs.kind === 'roll' ? t * 14 : 0; // 马小宝's 糯米团子 roll
    const h = (kb.size * sc) / this.texH(key);
    if (!v.falling) v.img.setVisible(true).setPosition(x + v.jolt, y).setScale(h * (1 + breathe + squash), h * (1 - breathe - squash * 1.5)).setRotation(spin);
    v.img.setDepth(rush || bs.z < 14 ? D.rush : D.boss);
    if (bs.weakSt && !v.falling) this.drawWeak(bs, v, h, t);
    if (v.twin && !v.falling) v.twin.setVisible(true).setPosition(x + 150 * sc + v.jolt * 0.5, y - 8 * sc).setScale(h * 0.92 * (1 - breathe), h * 0.92 * (1 + breathe)).setFlipX(true).setDepth(v.img.depth - 0.1);
    v.jolt *= 0.8;
    v.shadow.setVisible(!v.falling).setPosition(x, y).setDisplaySize(kb.size * sc * 0.9, kb.size * sc * 0.22);
    v.aura.setVisible(rush && !this.calm && !v.falling).setPosition(x, y - kb.size * sc * 0.45).setDepth(v.img.depth - 0.1)
      .setScale(kb.size * sc / 18 * (1 + Math.sin(t * 40) * 0.08)).setAlpha(0.55 + Math.sin(t * 33) * 0.2);
    if (rush && !this.calm && this.rand() < 0.6) this.em.burst('spark', 3, x + (this.rand() - 0.5) * kb.size * sc * 0.8, y - this.rand() * kb.size * sc * 0.8);
    // the column it will charge (a roll) or stamp down (a slam), lit while it gathers itself
    if (bs.mode === 'warn' || rush) {
      const [a, b] = COLS[bs.col], z0 = bs.charge.to ?? 4, z1 = bs.z;
      const pulse = 0.25 + Math.abs(Math.sin(t * (rush ? 6 : 14))) * 0.3, mid = colMid(bs.col);
      this.strip.fillStyle(0xff3a2a, pulse).fillPoints([
        { x: xOf(a, z0), y: yOf(z0) }, { x: xOf(b, z0), y: yOf(z0) }, { x: xOf(b, z1), y: yOf(z1) }, { x: xOf(a, z1), y: yOf(z1) }], true);
      for (let z = z0 + 4; z < z1; z += 9) {
        const cz = z - ((t * 30) % 9), s2 = sOf(cz), cx = xOf(mid, cz), cy = yOf(cz);
        this.strip.lineStyle(Math.max(2, 6 * s2), 0xffd0a0, 0.8).beginPath().moveTo(cx - 28 * s2, cy - 14 * s2).lineTo(cx, cy).lineTo(cx + 28 * s2, cy - 14 * s2).strokePath();
      }
    }
    const show = !v.falling;
    const bw = Math.max(120, 220 * sc), top = y - kb.size * sc - 16 - bs.i * 30; // two side by side: their bars a row apart
    v.lag = Math.max(bs.hp, v.lag - Math.max(1, (v.lag - bs.hp) * 0.08));
    v.bar.clear();
    if (show) v.bar.fillStyle(0x0a0814, 0.85).fillRoundedRect(x - bw / 2 - 3, top - 3, bw + 6, 22, 9)
      .fillStyle(0xffffff, 0.85).fillRoundedRect(x - bw / 2, top, bw * (v.lag / bs.hpMax), 16, 7)
      .fillStyle(0xe8262c, 1).fillRoundedRect(x - bw / 2, top, Math.max(0, bw * (bs.hp / bs.hpMax)), 16, 7);
    v.num.setVisible(show).setPosition(x, top + 8).setText(String(Math.ceil(bs.hp)));
    v.label.setVisible(show).setPosition(x, top - 18);
  }

  /** A 大妖's weak moment (core.js weakSt; games/kit/weak.js), in its own picture — plain tints, alpha and a shake, no glow:
      蠪侄's heads, one a column, the true one whole, the shadows grey and see-through, the next true one shaking; 合窳 grey as stone
      between cries, its face screwing up (a squash) before one, pale blue and heaving while it cries. */
  drawWeak(bs, v, h, t) {
    const st = bs.weakSt, sc = sOf(bs.z), y = yOf(bs.z);
    if (st.kind === 'head') {
      const hh = h * 0.62, shake = (i) => (st.next === i && !this.calm ? Math.sin(t * 60) * 9 * sc : 0);
      // over the belt's far cards (the heads are the fight now), under the stream
      v.img.setPosition(xOf(colMid(HEADS[st.head]), bs.z) + shake(st.head), y).setScale(hh, hh).clearTint().setAlpha(1).setDepth(Math.max(v.img.depth, D.belt + 0.7));
      HEADS.forEach((c, i) => {
        const sh = v.shades[i];
        if (i === st.head) { sh.setVisible(false); return; }
        if (sh.texture.key !== v.img.texture.key) sh.setTexture(v.img.texture.key);
        sh.setVisible(true).setDepth(D.belt + 0.6).setPosition(xOf(colMid(c), bs.z) + shake(i), y).setScale(hh, hh).setTint(st.next === i ? 0xd8d0ff : SHADE_TINT).setAlpha(st.next === i ? 0.85 : 0.6);
      });
      return;
    }
    if (st.on) { v.img.setTint(CRY_TINT).setAlpha(0.85 + 0.15 * Math.sin(t * 18)); return; }
    v.img.setAlpha(1);
    if (st.tell) { const k = Math.abs(Math.sin(t * 22)); v.img.setTint(Phaser.Display.Color.GetColor(255, 200 + 55 * k, 200 + 55 * k)).setScale(v.img.scaleX * 1.06, v.img.scaleY * 0.9); return; }
    v.img.setTint(HARD_TINT);
  }

  /** A 大妖 down (one of several): it topples off the road; the last one is the win's (on_end). */
  topple(bs, v, last) {
    if (v.falling) return;
    v.falling = true;
    v.bar.clear(); v.num.setVisible(false); v.label.setVisible(false); v.aura.setVisible(false); v.shadow.setVisible(false);
    const sc = sOf(bs.z), x = xOf(bs.x, bs.z), y = yOf(bs.z);
    v.img.setTexture(v.hitKey);
    for (let i = 0; i < (last ? 6 : 3); i += 1) this.time.delayedCall(i * 110, () => { this.em.burst('fire', 18, x + (this.rand() - 0.5) * 220 * sc, y - this.rand() * 260 * sc); this.em.burst('stars', 8, x, y - 120 * sc); });
    this.tweens.add({ targets: v.img, angle: 12, alpha: 0, y: v.img.y + 20, delay: 500, duration: 700, ease: 'Quad.easeIn', onComplete: () => { v.gone = true; v.img.setVisible(false); } });
  }

  // ---------------------------------------------------------------- events → juice

  shake(ms, k) { if (!this.calm) this.cameras.main.shake(ms, k); }
  flash(ms, r, g, b) { if (!this.calm) this.cameras.main.flash(ms, r, g, b, true); }

  /** 银月's line for a moment: the host's (台词预取), else the level's own; never two within 5 s unless forced. */
  say(moment, force = false) {
    const now = this.time.now / 1000;
    if (!force && now - this.saidAt < 5) return;
    const pre = this.cfg.lines?.[moment];
    const own = this.cfg.level.moments?.[moment];
    const line = typeof pre === 'string' ? pre : Array.isArray(own) && own.length ? own[Math.floor(this.rand() * own.length)][this.lang] : null;
    if (!line) return;
    this.saidAt = now;
    this.hud.say(line);
  }
  /** …once a run: a teaching line the first time its thing shows. */
  sayOnce(moment) { if (!this.said.has(moment)) { this.said.add(moment); this.say(moment, true); } }

  fact(e) { try { this.cfg.onEvent?.(e); } catch { /* the host's trouble, not the game's */ } }

  handle(e) { this[`on_${e.t}`]?.(e); }

  on_card_hit(e) {
    const v = this.cards.get(e.id);
    if (v) v.punch = 1;
    if (this.rand() < 0.35) this.em.burst('spark', 2, xOf(e.x, e.z), yOf(e.z) - 20 * sOf(e.z));
    this.sfx.pop();
  }

  on_block_hit(e) {
    const v = this.cards.get(e.id);
    if (v) v.punch = 0.6;
    if (this.rand() < 0.4) this.em.burst('debris', 2, xOf(e.x, e.z), yOf(e.z) - 30 * sOf(e.z));
    if (this.rand() < 0.3) this.sfx.hit();
  }

  on_block(e) {
    const x = xOf(colMid(e.col), e.z), y = yOf(e.z), s = sOf(e.z);
    this.dropCard(e.id);
    this.shake(220, 0.012);
    this.em.burst('debris', 26, x, y - 30 * s);
    this.em.burst('dust', 18, x, y);
    this.sfx.slam();
    this.hud.banner(this.w.broke, { color: '#ffe36b', y: 520 });
    if (e.gives === 'tier') {
      this.flash(160, 255, 236, 180);
      this.hud.banner(tierOf(this.g).name[this.lang], { color: '#ffe36b', ribbon: true, y: 400 });
      this.hud.setTier(this.tierLabel());
      this.say('tier', true);
    }
  }

  on_card(e) {
    const x = xOf(colMid(e.col), Math.max(0, e.z)), y = yOf(Math.max(0, e.z));
    this.dropCard(e.id);
    if (e.fx) { this.em.burst('gold', 18, x, y - 30); return; } // a power's own event (bing · lei · huan) draws the rest
    const good = e.n >= 0, big = e.n >= 20;
    this.em.burst(good ? 'gold' : 'bad', big ? 40 : 16, x, y - 30);
    if (big) { this.em.burst('stars', 12, x, y - 40); this.flash(90, 255, 230, 140); }
    this.num(x, y - 60, good ? `+${e.n}` : `-${-e.n}`, good ? (big ? 'numGold' : 'numGood') : 'numBad', big ? 76 : 54, { rise: 80 });
    if (good) { this.sfx.good(); this.hud.punch(); } else { this.sfx.bad(); this.shake(140, 0.008); }
    if (good && e.how === 'line') this.sayOnce('card');
  }

  /** A power's name over the squad, in its colour. */
  powerBanner(id, extra = '') {
    const f = fxOf(this.g, id);
    const col = Phaser.Display.Color.IntegerToColor(hexOf(f.color ?? FX_COLOR[id] ?? 0xffffff)).rgba;
    this.hud.banner(`${f.name?.[this.lang] ?? id}${extra}`, { color: col, y: 600 });
  }

  /** An attack form taken: the chip comes up over the squad (drawChip); a new one replaces the one on. */
  on_form(e) {
    this.dropCard(e.id);
    const x = xOf(colMid(e.col), Math.max(0, e.z)), y = yOf(Math.max(0, e.z));
    this.em.burst(e.form === 'huo' ? 'fire' : e.form === 'chuan' ? 'spark' : 'gold', 24, x, y - 30);
    this.em.burst('stars', 8, this.squadX, Y0 - 60);
    this.powerBanner(e.form);
    this.sfx.good();
    this.hud.punch();
    this.fact({ t: 'form', form: e.form, sec: e.sec, was: e.was });
  }

  on_form_end() { this.em.burst('poof', 6, this.squadX, Y0 - 92); }

  /** 冰符: the road frosts over (the beasts tinted while it holds: drawBeasts). */
  on_bing(e) {
    this.powerBanner('bing');
    this.flash(160, 170, 220, 255);
    for (const w of this.g.live) { const z = Math.min(w.front, TOP); this.em.burst('frost', 22, xOf((w.span[0] + w.span[1]) / 2, z), yOf(z) - 20); }
    this.em.burst('frost', 20, this.squadX, Y0 - 40);
    this.sfx.tick();
    this.fact({ t: 'power', fx: 'bing', sec: e.sec });
  }

  /** 雷符: a bolt from the sky onto each front it struck. */
  on_lei(e) {
    this.powerBanner('lei');
    this.flash(120, 220, 200, 255);
    this.shake(260, 0.014);
    const bolt = this.add.graphics().setDepth(D.fx).setBlendMode(Phaser.BlendModes.ADD);
    for (const h of e.hits) {
      const z = Math.min(h.z, TOP), x = xOf(h.x, z), y = yOf(z) - 20;
      let px = x + (this.rand() - 0.5) * 80, py = HY - 40;
      bolt.lineStyle(10, 0x9f7aff, 0.5).beginPath().moveTo(px, py);
      const pts = [];
      for (let i = 1; i <= 7; i += 1) { const k = i / 7; pts.push([x + (1 - k) * (px - x) + (this.rand() - 0.5) * 50 * (1 - k), py + (y - py) * k]); }
      for (const [qx, qy] of pts) bolt.lineTo(qx, qy);
      bolt.strokePath().lineStyle(3, 0xffffff, 1).beginPath().moveTo(px, py);
      for (const [qx, qy] of pts) bolt.lineTo(qx, qy);
      bolt.strokePath();
      this.em.burst('zap', 26, x, y);
      if (h.killed) this.num(x, y - 40, `-${h.killed}`, 'numBig', 40, { rise: 50 });
    }
    this.tweens.add({ targets: bolt, alpha: 0, duration: 380, onComplete: () => bolt.destroy() });
    this.sfx.slam();
    this.fact({ t: 'power', fx: 'lei', rows: e.rows });
  }

  /** 换命: soldiers given up fly off, the squad rises a tier (or its attack a step). */
  on_huan(e) {
    for (let i = 0; i < Math.min(24, e.lost); i += 1) {
      const [ox, oy] = SLOTS[i % SLOTS.length];
      this.ghost('units', 'soldier-1', this.squadX + ox, Y0 - oy * 1.6, this.manScale, { vx: (this.rand() - 0.5) * 300, vy: -380 - this.rand() * 260, spin: (this.rand() - 0.5) * 12, life: 0.8, tint: 0xd0405a });
    }
    if (e.lost) this.num(this.squadX, Y0 - 90, `-${e.lost}`, 'numBad', 60, { rise: 60 });
    this.em.burst('gold', 30, this.squadX, Y0 - 50);
    this.flash(160, 255, 220, 160);
    this.hud.banner(e.up ? tierOf(this.g).name[this.lang] : `${fxOf(this.g, 'huan').name?.[this.lang] ?? ''} ×${e.boost.toFixed(2)}`, { color: '#ffe36b', ribbon: true, y: 400 });
    this.hud.setTier(this.tierLabel());
    this.sfx.bad();
    this.time.delayedCall(240, () => this.sfx.good());
    this.fact({ t: 'power', fx: 'huan', lost: e.lost, tier: e.tier });
  }

  /** 犰狳 spit: a gob from where they stand onto the squad, a few soldiers knocked off. */
  on_spit(e) {
    const z = Math.min(e.z, TOP), from = { x: xOf(e.x, z), y: yOf(z) - 30 * sOf(z) }, to = { x: this.squadX, y: Y0 - 30 };
    const gob = this.add.image(from.x, from.y, 'glow').setTint(0x9fbf3a).setScale(1.2).setDepth(D.fx);
    this.tweens.add({ targets: gob, x: to.x, y: to.y, scale: 2, duration: this.calm ? 120 : 380, ease: 'Quad.easeIn', onComplete: () => {
      gob.destroy();
      this.em.burst('spit', 14, to.x, to.y);
      if (e.n) { this.num(to.x + 40, Y0 - 80, `-${e.n}`, 'numBad', 44, { rise: 50 }); for (let i = 0; i < Math.min(8, e.n); i += 1) { const [ox, oy] = SLOTS[i]; this.ghost('units', 'soldier-1', this.squadX + ox, Y0 - oy * 1.6, this.manScale, { vx: (this.rand() - 0.5) * 260, vy: -300, spin: 8, life: 0.6 }); } }
      this.sfx.hit();
    } });
  }

  /** 蠪侄 bursting near the wall: fire where they fell, soldiers knocked off. */
  on_burst(e) {
    const z = Math.min(e.z, TOP), x = xOf(e.x, z), y = yOf(z) - 20;
    if (this.time.now - (this.burstAt ?? 0) < 120) { this.burstSum = (this.burstSum ?? 0) + e.lost; return; }
    this.burstAt = this.time.now;
    this.em.burst('fire', 20, x, y);
    this.shake(120, 0.008);
    const lost = e.lost + (this.burstSum ?? 0);
    this.burstSum = 0;
    if (lost) this.num(this.squadX - 40, Y0 - 80, `-${lost}`, 'numBad', 44, { rise: 50 });
    this.sfx.thud();
  }

  /* ── the beasts' skills (games/beast-skills.js; what each means on this road: core.js BEAST_DOES) ── */

  /** A beast shows its skill: its name and the skill's over it, once a kind a run as a banner, then a word at the place. */
  on_skill(e) {
    const z = Math.min(e.z, TOP), x = xOf(e.x, z), y = yOf(z) - 70 * sOf(z);
    const row = this.cfg.kit.beasts[e.kind], who = row?.name?.[this.lang] ?? row?.name?.zh ?? WORDS[this.lang]?.beast?.[e.kind] ?? '';
    const what = skillName(e.skill, this.lang);
    const key = `skill-${e.kind}-${e.skill}`;
    if (!this.said.has(key)) { this.said.add(key); this.hud.banner(who ? `${who} · ${what}` : what, { color: '#ffd27a', y: 470 }); }
    this.word(x, y, what, '#ffd27a');
    this.sfx.tick();
  }
  /** A word that rises and fades where a beast did something. */
  word(x, y, msg, color) {
    const tx = text(this, x, y, msg, 26, { color }).setDepth(D.num + 2).setOrigin(0.5);
    this.tweens.add({ targets: tx, y: y - 50, alpha: 0, duration: 1100, ease: 'Quad.easeOut', onComplete: () => tx.destroy() });
  }
  on_sleep(e) { const z = Math.min(e.z, TOP); this.em.burst('poof', 8, xOf(e.x, z), yOf(z) - 20); this.word(xOf(e.x, z), yOf(z) - 50 * sOf(z), 'Zz', '#c8d0ff'); }
  /** A pack slips round: dust where each comes on in its side column. */
  on_flank(e) {
    const z = Math.min(e.z, TOP), x = xOf(colMid(e.col), z), y = yOf(z);
    this.em.burst('dust', 18, x, y);
    this.shake(120, 0.006);
    this.sfx.thud();
  }
  /** One mends another: green motes on what it mends (a pulse at most every 0.4 s). */
  on_heal(e) {
    if (this.time.now - (this.healAt ?? 0) < 400) return;
    this.healAt = this.time.now;
    const z = Math.min(e.z, TOP);
    this.em.burst('heal', 6, xOf(e.x, z), yOf(z) - 30 * sOf(z));
  }
  /** 银月 calls the stoop (core.js callStoop): the column to step to, in her bubble at once (no 5 s gap: the hover is short). */
  on_call(e) {
    const lines = this.cfg.kit.call?.[e.col];
    if (!lines?.length) return;
    const l = lines[Math.floor(this.rand() * lines.length)];
    this.saidAt = this.time.now / 1000;
    this.hud.say(l[this.lang] ?? l.zh);
  }
  /** It stoops down its column: the squad under it stands still (grey) a beat. */
  /** The mirror's light (core.js beamStep): it marks his column and creeps down it; its first coming dips the torches. */
  on_beam_warn() {
    this.hud.banner(this.w.beam, { color: '#e8f4ff', y: 560 });
    this.say('beam', true);
    this.sfx.tick();
  }
  on_beam_dip() {
    this.hud.banner(this.w.dip, { color: '#ffd9a0', y: 620 });
    this.flash(140, 230, 240, 255);
  }
  /** At the line: a squad still under it stands, as a beast's 毒 stills it. */
  on_beam(e) { this.on_still(e); }

  /** The mirror's light (its own layer, plain blend: ADD light is lost on the snow). Warn: the marked column lit whole, edged in
      white, chevrons and a bright eye creeping down it to the line. Hold: a pillar of light on the squad and a frame round it
      (the chip says 定住 N秒, drawChip); its end is told (on release, below). */
  drawBeam() {
    const G = this.beamG, b = this.g.beam, row = this.cfg.level.beam, g = this.g;
    G.clear();
    if (!b || this.ended) return;
    const t = this.time.now / 1000;
    const quad = (col, z0, z1, color, alpha) => { const [a, c] = COLS[col]; G.fillStyle(color, alpha).fillPoints([{ x: xOf(a, z0), y: yOf(z0) }, { x: xOf(c, z0), y: yOf(z0) }, { x: xOf(c, z1), y: yOf(z1) }, { x: xOf(a, z1), y: yOf(z1) }], true); };
    const edges = (col, z0, z1, alpha) => {
      const [a, c] = COLS[col], line = (w, color, al) => G.lineStyle(w, color, al).beginPath().moveTo(xOf(a, z0), yOf(z0)).lineTo(xOf(a, z1), yOf(z1)).moveTo(xOf(c, z0), yOf(z0)).lineTo(xOf(c, z1), yOf(z1)).strokePath();
      line(12, 0x3a9ae8, alpha * 0.55); line(5, 0xffffff, alpha); // a blue glow, a white edge
    };
    if (b.mode === 'warn') {
      const z = Math.max(0, TOP * (b.t / row.warn)), mid = colMid(b.col), pulse = Math.abs(Math.sin(t * 6));
      quad(b.col, 0, TOP, 0x8fd0ff, 0.28 + pulse * 0.12); // the whole column marked
      quad(b.col, 0, z, 0xeaf8ff, 0.62 + pulse * 0.2); // lit from the eye down to the line
      edges(b.col, 0, TOP, 0.65 + pulse * 0.3);
      for (let cz = (z - ((t * 40) % 10)); cz > 2; cz -= 10) { // chevrons running down toward the squad
        const s2 = sOf(cz), cx = xOf(mid, cz), cy = yOf(cz);
        G.lineStyle(Math.max(4, 9 * s2), 0x2a86d8, 0.95).beginPath().moveTo(cx - 30 * s2, cy - 14 * s2).lineTo(cx, cy).lineTo(cx + 30 * s2, cy - 14 * s2).strokePath();
      }
      const s2 = sOf(z), x = xOf(mid, z), y = yOf(z);
      G.fillStyle(0x8fd0ff, 0.8).fillEllipse(x, y, 220 * s2, 70 * s2).fillStyle(0xffffff, 1).fillEllipse(x, y, 100 * s2, 32 * s2);
    }
    if (g.stillT > 0 && g.stillOf === 'beam' && b.col) {
      const pulse = Math.abs(Math.sin(t * 4));
      quad(b.col, 0, 30, 0xe8f6ff, 0.38 + pulse * 0.12); // the light standing on the squad
      edges(b.col, 0, 30, 0.9);
      const x = this.squadX, top = Y0 - 96, wd = 200;
      G.lineStyle(5, 0xffffff, 0.95).strokeRoundedRect(x - wd / 2, top, wd, 104, 18).lineStyle(3, 0x5aa8e8, 0.9).strokeRoundedRect(x - wd / 2 - 6, top - 6, wd + 12, 116, 22);
    }
    // the release: the moment the hold ends, a burst and a word (the squad back in its own colour, drawSquad)
    const heldNow = g.stillT > 0 && g.stillOf === 'beam';
    if (this.heldWas && !heldNow) { this.em.burst('spark', 14, this.squadX, Y0 - 50); this.word(this.squadX, Y0 - 120, this.w.loose, '#e8f6ff'); }
    this.heldWas = heldNow;
  }

  on_still(e) {
    this.em.burst('dust', 20, xOf(colMid(e.col), 0), Y0 - 20);
    if (!e.hit) return;
    this.shake(200, 0.012);
    this.flash(100, 200, 200, 210);
    this.word(this.squadX, Y0 - 120, WORDS[this.lang].still, '#d8d8e8');
    this.sfx.bad();
  }
  /** It carries a file of the squad off; let go, they drop back. */
  on_snatch(e) {
    for (let i = 0; i < Math.min(10, e.n); i += 1) {
      const [ox, oy] = SLOTS[i];
      this.ghost('units', 'soldier-1', this.squadX + ox, Y0 - oy * 1.6, this.manScale, { vx: (this.rand() - 0.5) * 120, vy: -520, spin: 4, life: 0.9 });
    }
    this.num(this.squadX, Y0 - 90, `-${e.n}`, 'numBad', 50, { rise: 60 });
    this.sfx.bad();
  }
  on_drop(e) {
    this.num(this.squadX, Y0 - 90, `+${e.n}`, 'numGood', 50, { rise: 60 });
    this.em.burst('gold', 10, this.squadX, Y0 - 40);
    this.sfx.good();
  }
  /** A fallen 大妖 pulled back up by its twin: it stands again, its bar back. */
  on_revive(e) {
    const v = this.bossViews[e.boss];
    if (!v) return;
    this.tweens.killTweensOf(v.img);
    Object.assign(v, { falling: false, gone: false, lag: e.hp });
    v.img.setAlpha(1).setAngle(0).setVisible(true);
    const z = Math.min(e.z, TOP);
    this.em.burst('frost', 30, xOf(e.x, z), yOf(z) - 80 * sOf(z));
    this.flash(140, 160, 210, 255);
    this.sfx.slam();
  }

  /** The tier's name over the count, 换命's boost beside it, the squad's element (its last 五行卡) — on a 相克 level what it does
      to the 大妖 (core.js blowMul's 相克 share). */
  tierLabel() {
    const g = this.g, b = g.boost ?? 1, el = g.el ? wxFace(g, g.el).name?.[this.lang] ?? '' : '';
    const row = g.level.ke ? g.bosses.find((x) => x.hp > 0) ?? bossRows(g.level)[0] : null, ke = row ? keOf(g, row) : 1;
    return `${tierOf(g).name[this.lang]}${b > 1.001 ? ` ×${b.toFixed(2)}` : ''}${el ? ` · ${el}` : ''}${ke !== 1 ? ` ×${+ke.toFixed(2)}` : ''}`;
  }

  /* ── phase 2's moments (core.js: 五行卡 · 奇正 · weak moments · rescue · the hold boss) ── */

  /** A 五行卡 turns (a hit): its card punches, a puff of its new colour. */
  on_wx_turn(e) {
    const v = this.cards.get(e.id);
    if (v) v.punch = 1;
    this.em.burst('poof', 3, xOf(e.x, e.z), yOf(e.z) - 24 * sOf(e.z));
    this.sfx.pop();
  }
  /** A 五行卡 taken: the element's name over the squad, the squad takes it (the tier line says so); its power's event draws the rest. */
  on_wx(e) {
    const row = wxFace(this.g, e.el), col = Phaser.Display.Color.IntegerToColor(hexOf(row.color ?? 0xffffff)).rgba;
    this.dropCard(e.id);
    this.hud.banner(`${row.name?.[this.lang] ?? e.el} · ${row.short?.[this.lang] ?? ''}`, { color: col, y: 560 });
    this.em.burst('stars', 10, this.squadX, Y0 - 60);
    this.hud.setTier(this.tierLabel());
    this.fact({ t: 'wx', el: e.el });
  }
  /** 木: every pack and 大妖 on the road stands rooted (they stand still: drawBeasts reads their holds as a pause). */
  on_mu(e) {
    this.hud.banner(this.w.bind, { color: '#9fe39a', y: 600 });
    for (const w of this.g.live) { const z = Math.min(w.front, TOP); this.em.burst('paper', 8, xOf((w.span[0] + w.span[1]) / 2, z), yOf(z) - 10); }
    this.sfx.thud();
  }
  /** 土: the wall mended. */
  on_tu(e) {
    if (e.hp > 0) this.num(116, 890, `+${Math.round(e.hp)}`, 'numGood', 40, { rise: 40, life: 0.8 });
    this.em.burst('debris', 10, CX, Y0 + 10);
    this.hud.banner(this.w.mend, { color: '#ffd98a', y: 600 });
    this.sfx.good();
  }

  /** The weak moment's cues (weak.js weakStep): a head shakes, a head turns true; a face screws up, a cry begins, a cry ends. */
  on_weak(e) {
    const bs = this.g.bosses[e.boss], v = this.bossViews[e.boss];
    if (!bs || !v) return;
    const z = Math.min(bs.z, TOP);
    if (e.kind === 'head') {
      const x = xOf(colMid(HEADS[e.head]), z);
      if (e.what === 'tell') { this.hud.banner(this.w.shake, { color: '#e8deff', y: CUE_Y }); this.sfx.tick(); }
      else this.em.burst('poof', 10, x, yOf(z) - 120 * sOf(z));
      return;
    }
    if (e.what === 'tell') { this.hud.banner(this.w.tell, { color: '#ffe0e0', y: CUE_Y }); this.sfx.tick(); }
    else if (e.what === 'on') { this.hud.banner(this.w.cry, { color: '#bfe6ff', y: 560 }); this.say('boss', true); this.sfx.slam(); }
  }

  /** 鬿雀 struck free: the 豆兵 fall back, a tier up (a `rescue` level); kept till its time is up, they are gone. */
  on_rescue(e) {
    this.num(this.squadX, Y0 - 90, `+${e.n}`, 'numGold', 56, { rise: 70 });
    this.em.burst('stars', 14, this.squadX, Y0 - 50);
    this.hud.banner(e.up ? `${this.w.rescue} · ${tierOf(this.g).name[this.lang]}` : this.w.rescue, { color: '#ffe36b', ribbon: e.up, y: 400 });
    this.hud.setTier(this.tierLabel());
    this.sfx.good();
    this.fact({ t: 'rescue', n: e.n, tier: e.tier });
  }
  on_gone(e) {
    const z = Math.min(e.z, TOP);
    for (let i = 0; i < Math.min(8, e.n); i += 1) this.ghost('units', 'soldier-1', xOf(e.x, z), yOf(z) - 40 * sOf(z), this.manScale * sOf(z), { vx: (this.rand() - 0.5) * 120, vy: -420, spin: 3, life: 0.9, tint: 0x8a8fa8 });
    this.word(xOf(e.x, z), yOf(z) - 90 * sOf(z), this.w.gone, '#c8c8d8');
    this.sfx.bad();
  }

  /** 冰夷双龙's charge stood out of its column: one fewer to stand (its bar is the count). */
  on_held(e) {
    const left = Math.max(0, Math.ceil(e.hold - e.held - 1e-9));
    this.hud.banner(this.w.stood(left), { color: '#bfe6ff', y: 520 });
    this.em.burst('stars', 8, this.squadX, Y0 - 60);
    this.sfx.good();
    this.fact({ t: 'held', held: e.held, hold: e.hold });
  }

  on_strike(e) {
    this.strikes = (this.strikes ?? 0) + 1;
    if (this.strikes > 6) return;
    const sc = sOf(e.z), x = xOf(e.x, e.z), y = yOf(e.z) - 20 * sc;
    this.em.burst('spark', 3, x, y);
    if (e.killed) {
      const wv = this.g.live.find((w) => w.id === e.g) ?? this.g.live.find((w) => w.i === e.wave);
      const b = wv ? [...waveLeft(wv)].reverse().find((u) => u.n > 0)?.b ?? wv.units.at(-1).b : null;
      if (e.form === 'huo') this.em.burst('fire', 4, x, y);
      else if (e.form === 'chuan') this.em.burst('spark', 4, x, y - 20 * sc);
      if (b && this.rand() < 0.7) {
        const kb = this.g.beasts[b], key = `${b}-${kb.hit}`;
        this.ghost(key, null, x, y + 10 * sc, (kb.size * sc) / this.texH(key), { vx: (this.rand() - 0.5) * 220, vy: -260 - this.rand() * 220, spin: (this.rand() - 0.5) * 10, life: 0.5 });
        this.em.burst('poof', 2, x, y);
      }
      this.sfx.hit();
    }
  }

  on_wave(e) {
    if (e.i > 0 && e.crowd == null) { this.hud.banner(this.w.wave, { color: '#ffb0a0', y: 300 }); this.say('wave'); } // a 大妖's crowd comes with its banner
    this.sfx.thud();
    this.fact({ t: 'wave', beasts: e.beasts });
  }

  on_breach(e) {
    this.shake(120, 0.006);
    this.em.burst('dust', 6, xOf(colMid('M'), 0) + (this.rand() - 0.5) * 120, Y0);
    this.em.burst('debris', 3, xOf(colMid('M'), 0) + (this.rand() - 0.5) * 120, Y0);
    this.piecesLost(e.hp);
    this.breachSum = (this.breachSum ?? 0) + e.d;
    if (this.time.now - (this.breachAt ?? 0) > 200) {
      this.breachAt = this.time.now;
      this.num(116, 890, `-${this.breachSum}`, 'numBad', 40, { rise: 40, life: 0.7 });
      this.breachSum = 0;
      this.sfx.thud();
    }
  }

  /** A piece of the wall gone (守灶台: a bowl off the 灶台): it shatters over the wall, the HUD loses one. */
  piecesLost(wall) {
    const p = this.cfg.level.pieces;
    if (!p) return;
    const left = Math.ceil((wall / this.g.wall.max) * p.n - 1e-9);
    if (this.piecesLeft == null) this.piecesLeft = p.n;
    for (; this.piecesLeft > left; this.piecesLeft -= 1) {
      const x = CX + (this.piecesLeft - (p.n + 1) / 2) * 120, y = Y0 + 40;
      const b = this.add.image(x, y, 'piece-break').setDepth(D.fx).setScale(0.3);
      this.tweens.add({ targets: b, scale: 0.9, y: y - 60, alpha: 0, duration: 700, ease: 'Quad.easeOut', onComplete: () => b.destroy() });
      this.em.burst('debris', 16, x, y);
      this.shake(200, 0.012);
      this.sfx.bad();
      this.hud.setPieces(left);
    }
  }

  on_low() { this.say('low', true); this.fact({ t: 'low', wall: this.g.wall.hp }); }

  on_boss(e) {
    const v = this.bossViews[e.boss ?? 0];
    if (this.g.level.ke) this.hud.setTier(this.tierLabel()); // 相克: what the squad's element does to it, from now
    if ((e.boss ?? 0) > 0) { this.time.delayedCall(700 * e.boss, () => this.hud.banner(this.w.boss(v.name), { ribbon: true, y: 330 })); v.lag = e.hp; return; } // the second one, a beat later
    this.hud.banner(this.w.boss(v.name), { ribbon: true, y: 330 });
    this.shake(300, 0.012);
    this.sfx.slam();
    this.say('boss', true);
    v.lag = e.hp;
    this.fact({ t: 'boss', hp: e.hp });
  }

  /** One of several down: it topples, a banner; the last one's is the win (on_end). */
  on_bossdown(e) {
    if (this.g.bosses.every((b) => b.hp <= 0)) return;
    const bs = this.g.bosses[e.boss];
    this.topple(bs, this.bossViews[e.boss], false);
    this.shake(300, 0.014);
    this.sfx.slam();
  }

  /** 马小宝 stops to eat the 桂花糕 the squad took (a card that `feeds` him). */
  on_eat(e) {
    const say = [this.cfg.level.boss].flat()[e.boss]?.eatSay;
    if (say) this.hud.banner(say[this.lang] ?? say.zh, { color: '#ffe36b', y: 600 });
  }

  on_charge_warn(e) {
    const row = [this.cfg.level.boss].flat()[e.boss ?? 0];
    this.hud.banner(row?.warnSay?.[this.lang] ?? this.w.charge, { color: '#ff8a7a', y: 560 });
    this.say('charge', true);
    this.sfx.tick();
  }

  on_charge(e) { this.shake(260, 0.014); this.sfx.slam(); this.fact({ t: 'charge', col: e.col }); }

  on_charge_end(e) {
    const z = e.z ?? this.g.bosses[e.boss ?? 0].charge.to ?? 4, x = xOf(e.kind === 'slam' ? colMid(e.col) : e.x, Math.min(z, 4));
    this.shake(360, 0.02);
    this.flash(120, 190, 225, 255);
    this.em.burst('dust', 30, x, yOf(z));
    this.em.burst('debris', 14, x, yOf(z));
  }

  on_knock(e) {
    const dir = this.squadX < xOf(e.x ?? 0, 0) ? -1 : 1;
    for (let i = 0; i < Math.min(30, e.n); i += 1) {
      const [ox, oy] = SLOTS[i];
      this.ghost('units', 'soldier-1', this.squadX + ox, Y0 - oy * 1.6, this.manScale, { vx: dir * (200 + this.rand() * 300), vy: -340 - this.rand() * 300, spin: dir * 12, life: 0.8 });
    }
    this.num(this.squadX, Y0 - 90, `-${e.n}`, 'numBad', 64, { rise: 60 });
    this.sfx.bad();
  }

  on_bosshit(e) {
    const bs = this.g.bosses[e.boss ?? 0], v = this.bossViews[e.boss ?? 0];
    if (bs.hold || e.d <= 0) { // a blow that harms nothing: pushes 冰夷双龙 back, or falls on a shadow head / a hide not crying
      if (this.rand() < 0.15) this.em.burst('poof', 2, xOf(e.x, Math.min(bs.z, TOP)), yOf(Math.min(bs.z, TOP)) - 80 * sOf(bs.z));
      // its word under the 大妖's feet, rising only to them — under its body's damage numbers (on_bosshit below), never near
      // its name and bar (drawOneBoss)
      if (!bs.hold && this.time.now - (this.shadowAt ?? 0) > 1400) { this.shadowAt = this.time.now; this.word(xOf(e.x, Math.min(bs.z, TOP)), yOf(Math.min(bs.z, TOP)) + 48, bs.weakSt?.kind === 'head' ? this.w.shadow : this.w.hard, '#eeeefa'); }
      return;
    }
    v.hitT = 0.08;
    v.jolt = (this.rand() - 0.5) * 8;
    this.dmgSum = (this.dmgSum ?? 0) + e.d;
    const sc = sOf(bs.z), x = xOf(bs.x, bs.z), y = yOf(bs.z);
    if (this.rand() < 0.4) this.em.burst('spark', 4, x + (this.rand() - 0.5) * 200 * sc, y - this.rand() * 200 * sc);
    if (this.time.now - (this.dmgAt ?? 0) > 150) {
      this.dmgAt = this.time.now;
      // on its body, rising no higher than its chest: its name and bar sit a body's height over its feet (drawOneBoss)
      const body = v.kb.size * sc, font = 34 + Math.min(30, this.dmgSum / 2);
      this.num(x + (this.rand() - 0.5) * 160 * sc, y - body * (0.3 + this.rand() * 0.15), `-${Math.round(this.dmgSum)}`, 'numBig', font, { rise: Math.max(0, Math.min(70, body * 0.5 - font / 2 - 16)), life: 0.8 });
      this.dmgSum = 0;
      this.sfx.hit();
    }
  }

  on_end(e) {
    if (this.ended) return;
    this.ended = true;
    this.fact({ t: 'end', won: e.won, stars: e.stars });
    if (e.won) {
      this.sfx.win();
      this.shake(500, 0.02);
      this.flash(200, 255, 240, 200);
      for (const bs of this.g.bosses) this.topple(bs, this.bossViews[bs.i], true);
      this.time.delayedCall(1200, () => { this.won = true; });
      this.hud.banner(this.w.won, { color: '#ffe36b', ribbon: true, y: 330 });
      this.say('won', true);
    } else {
      this.sfx.lose();
      this.shake(600, 0.02);
      this.tweens.add({ targets: this.wall, y: this.wall.y + 18, angle: 1.5, duration: 600, ease: 'Bounce.easeOut' });
      this.hud.banner(this.w.lost, { color: '#ffffff', ribbon: true, y: 330 });
      this.say('lost', true);
    }
    this.time.delayedCall(e.won ? 1700 : 1200, () => this.cfg.onEnd?.({ won: e.won, stars: e.stars, stats: { wall: e.wall, sec: Math.round(e.sec), peak: this.g.peak, ...this.g.stats } }));
  }

  /** The teaching lines, each once, the first time its thing comes into sight. */
  teach() {
    for (const it of this.g.belt) {
      if (it.gone || it.z > TOP - 10) continue;
      if (it.kind === 'block') this.sayOnce('wall');
      else if (it.fx) this.tell(`fx-${it.fx}`, fxOf(this.g, it.fx).hint);
      else if (it.wx) this.tell('wx', this.cfg.kit.wuxing?.hint);
      else if (it.n < 0) this.sayOnce('red');
    }
    // a 兽潮 night's kinds, each told once the first time its group is on the road (its `walker` hint)
    if (this.g.roles) for (const w of this.g.live) if (w.front < TOP - 6) for (const u of w.units) this.tell(`beast-${u.b}`, this.g.beasts[u.b]?.hint);
  }

  /** A hint (a power's, a beast's) in 银月's bubble, once a run, no two within 3 s. */
  tell(key, hint) {
    if (!hint || this.said.has(key)) return;
    const now = this.time.now / 1000;
    if (now - (this.toldAt ?? -99) < 3) return;
    this.toldAt = now;
    this.said.add(key);
    this.saidAt = now;
    this.hud.say(hint[this.lang] ?? hint.zh);
  }

  // ---------------------------------------------------------------- 结印 (games/jieyin/helper.js makes the seals; the page calls these)

  /** A move made at the camera: it flies up a column (the dock's lane, else the squad's) — true — or not now. */
  jieyin(id, lane) {
    if (!this.running || this.ended || this.sys.isPaused()) return false;
    const ok = castJieyin(this.g, id, lane);
    for (const e of this.g.events) this.handle(e);
    this.g.events.length = 0;
    return ok;
  }

  /** The 结印 dock's progress (games/jieyin/helper.js onProgress): 小满's hand glows with it, a burst as it flies. */
  sealProgress(p) { if (!this.ended) this.sealGlow?.set(p); else this.sealGlow?.set(null); }

  /** 走火: a puff from 小满's hand, a word — no other cost. */
  fizzle() {
    if (this.ended) return;
    this.em.burst('poof', 8, this.man.x + 20, this.man.y - 90);
    const t = text(this, this.man.x, this.man.y - 130, this.lang === 'en' ? 'Misfire' : '走火', 26, { color: '#ffb0a0' }).setDepth(D.num);
    this.tweens.add({ targets: t, y: t.y - 40, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  /** 小满's raised hand (xiaoman-cast.webp's charm), where a spell leaves from. */
  handPos() { return { x: this.man.x + (HAND.u - 0.5) * this.man.displayWidth, y: this.man.y + (HAND.v - 0.9) * this.man.displayHeight }; }

  /** The spell flies from 小满's hand to the beast it hit (the engine's `x` across, `z` up the road) and lands there as
      jieyin/spellbook.js says (lookOf: its tint, sprite, flight, the shape it lands in — a ring, a band across the road, a
      streak down its line —, its burst, what stays), the same look as 守墙关's and the 师父传印 dummy's; then the number
      (none for a move of no power: 木藤 roots) and what it holds. */
  on_spell(e) {
    const z = Math.max(0, e.z ?? 0), x = xOf(e.x ?? colMid(e.col), z), y = yOf(z) - 40 * sOf(z);
    const big = this.cfg.level.jieyin?.firstCast && !this.castBefore; // a level's first cast, played big (守灶台: the game's first 结印)
    this.castBefore = true;
    if (big) {
      this.slowT = 0.9; // the world slows a beat (update), the line over it
      this.hud.banner(this.cfg.level.jieyin.firstCast[this.lang] ?? this.cfg.level.jieyin.firstCast.zh, { color: '#bfe8ff', ribbon: true, y: 420 });
      this.flash(220, 200, 236, 255);
    }
    const look = lookOf(e.move), tint = look?.tint ?? 0xffffff;
    const loop = look?.kind === 'loop', key = look && this.textures.exists(`jy-${look.art}`) && !this.missing.has(`jy-${look.art}`) ? `jy-${look.art}` : null;
    const from = this.handPos(), to = { x, y }, fly = this.calm ? 200 : Math.max(250, (e.fly || 0.3) * 1000);
    const fit = (img, w) => { const f = img.texture.getSourceImage(); return img.setDisplaySize(w, w * (f.height / f.width)); };
    const orb = this.add.image(from.x, from.y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(loop ? 3.4 : 3).setDepth(D.fx);
    const n = look?.kind === 'volley' ? look.n : 1;
    const bodies = key ? Array.from({ length: n }, () => fit(this.add.image(from.x, from.y, key), look.size).setDepth(D.fx + 0.1)) : [];
    // Its streak (Hanli 10-28: 「剑诀可以出来一把飞剑, 飞一圈打中怪物」): a light behind the sword along its loop, the tail fading.
    const streak = this.add.graphics().setDepth(D.fx - 0.1).setBlendMode(Phaser.BlendModes.ADD), pts = [], keep = loop ? 30 : 12, wide = loop ? 1.5 : 1;
    if (this.calm) orb.setAlpha(0);
    this.sfx.go();
    const place = (k) => {
      if (this.calm) { bodies.forEach((o, i) => o.setPosition(to.x + (i - (n - 1) / 2) * 30, to.y).setAlpha(Math.min(1, k * 2)).setRotation(Math.PI * 0.75)); return; }
      const q = !look || look.kind === 'arc' ? { ...arcAt(from, to, k, look ? 150 : 0), rot: 0 } : loop ? loopAt(from, to, k, { w: W, h: H }) : fanAt(from, to, k, 0, n, 90);
      orb.setPosition(q.x, q.y).setScale((loop ? 3.4 : 3) * (1 - 0.4 * k));
      bodies.forEach((o, i) => {
        const r = look.kind === 'volley' ? fanAt(from, to, k, i, n, 90) : q;
        o.setPosition(r.x, r.y);
        if (look.spin) o.setAngle(k * 900); else if (look.kind === 'arc') o.setAngle(k * 500); else o.setRotation(r.rot + Math.PI / 4);
      });
      pts.push({ x: q.x, y: q.y });
      if (pts.length > keep) pts.shift();
      streak.clear();
      for (let i = 1; i < pts.length; i += 1) {
        const u = i / (pts.length - 1);
        streak.lineStyle(22 * wide * u, tint, 0.8 * u).lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
        streak.lineStyle(7 * wide * u, 0xffffff, 0.9 * u).lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      }
      if (this.rand() < 0.7) this.em.burst('spark', 1, q.x, q.y);
    };
    place(0);
    const hit = () => {
      orb.destroy();
      this.tweens.add({ targets: streak, alpha: 0, duration: 260, onComplete: () => streak.destroy() });
      // what stays (spellbook.js `stay`): the sword in the beast a beat; the vine round it, the wall before it; else gone
      bodies.forEach((o, i) => {
        if (look.stay === 'sword' && i === 0) { o.setPosition(x, y - 8).setRotation(Math.PI * 0.75); this.tweens.add({ targets: o, alpha: 0, y: y + 6, delay: 320, duration: 420, onComplete: () => o.destroy() }); return; }
        if (look.stay && i === 0) { o.setPosition(x, y + 20).setRotation(0).setAngle(0); this.tweens.add({ targets: o, y, duration: 160, ease: 'Back.out' }); this.tweens.add({ targets: o, alpha: 0, delay: 620, duration: 360, onComplete: () => o.destroy() }); return; }
        o.destroy();
      });
      this.shake(300, 0.018);
      this.flash(140, (tint >> 16) & 255, (tint >> 8) & 255, tint & 255);
      this.em.burst(this.em[look?.burst] ? look.burst : 'spark', 40, x, y);
      this.em.burst('stars', 14, x, y);
      // the shape it lands in: a band across the road (a row), a streak from the hand down its line (a spear), a ring
      if (look?.shape === 'row') {
        const band = this.add.image(W / 2, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setDisplaySize(W * 1.2, 90).setDepth(D.fx).setAlpha(0.9);
        this.tweens.add({ targets: band, alpha: 0, duration: 520, onComplete: () => band.destroy() });
      } else if (look?.shape === 'spear') {
        const dx = x - from.x, dy = y - from.y, d = Math.hypot(dx, dy) || 1, far = 520, line = this.add.graphics().setDepth(D.fx).setBlendMode(Phaser.BlendModes.ADD);
        line.lineStyle(14, tint, 0.85).lineBetween(from.x, from.y, x + (dx / d) * far, y + (dy / d) * far).lineStyle(5, 0xffffff, 0.9).lineBetween(from.x, from.y, x + (dx / d) * far, y + (dy / d) * far);
        this.tweens.add({ targets: line, alpha: 0, duration: 260, onComplete: () => line.destroy() });
      }
      const glow = this.add.image(x, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setScale(6).setDepth(D.fx).setAlpha(0.95);
      this.tweens.add({ targets: glow, alpha: 0, scale: 7.5, duration: 520, onComplete: () => glow.destroy() });
      const ring = this.add.image(x, y, 'ring').setDepth(D.fx).setTint(tint).setScale(0.3);
      this.tweens.add({ targets: ring, scale: 3.8, alpha: 0, duration: 520, onComplete: () => ring.destroy() });
      if (e.dmg > 0) this.num(x, y - 40, `-${e.dmg}`, 'numGold', big ? 120 : SPELL.num, { rise: 90, life: big ? 1.5 : 1.4 }); // the cast's own damage (castJieyin)
      if (!this.calm && !big) this.slowT = Math.max(this.slowT ?? 0, SPELL.slow); // the slow beat at every impact (a first cast keeps its longer one)
      if (big) { this.em.burst('stars', 30, x, y - 30); this.em.burst('spark', 40, x, y); this.shake(420, 0.024); }
      this.sfx.slam();
    };
    this.tweens.addCounter({ from: 0, to: 1, duration: fly, onUpdate: (tw) => place(tw.getValue()), onComplete: hit });
    this.fact({ t: 'spell', move: e.move, on: e.on });
  }

  // ---------------------------------------------------------------- the loop

  update(_, delta) {
    const real = Math.min(0.05, delta / 1000);
    this.slowT = Math.max(0, (this.slowT ?? 0) - real);
    const dt = this.slowT > 0 ? real * 0.3 : real; // a first cast's slow beat (on_spell)
    this.sealGlow?.update(real);
    const g = this.g;
    const k = this.keys;
    if (k) {
      const dir = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      if (dir) this.aimX = Phaser.Math.Clamp(this.aimX + dir * 2.2 * dt, -1, 1);
    }
    this.strikes = 0;
    if (this.running && !this.ended) {
      aim(g, this.aimX, true);
      step(g, dt);
      for (const e of g.events) this.handle(e);
      g.events.length = 0;
      if ((this.teachT = (this.teachT ?? 0) + dt) > 0.5) { this.teachT = 0; this.teach(); }
    }
    this.man.x += (xOf(Phaser.Math.Clamp(this.aimX, -0.92, 0.92), 0) - this.man.x) * Math.min(1, dt * 14);
    this.drawBelt(dt);
    this.drawBeasts();
    this.drawCarried();
    this.drawShots();
    this.drawSquad(dt);
    this.drawChip();
    this.drawBoss(dt);
    this.drawBeam();
    this.drawGhosts(dt);
    this.drawNums(dt);
    this.hud.tick(dt, { horde: hordeAll(g), count: g.squad, wall: g.wall.hp, wallMax: g.wall.max, full: g.squad >= capOf(g) });
    if (this.hud.fps && (this.fpsT = (this.fpsT ?? 0) + dt) > 0.25 && !(this.fpsT = 0)) {
      this.hud.fps.setText(`FPS ${this.game.loop.actualFps.toFixed(0)} · 豆${this.shownSquad ?? 0}/${g.squad} · 飞${g.shots.length} · 兽${this.shownBeasts ?? 0}`);
    }
  }

  /** The host's command (doc/game-kit.md § commands in): a line over the field. */
  sayLine(who, line) { if (line) this.hud.say(line); }
}
