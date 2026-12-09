// Three layout items from the deployer's playthrough and playbot (2026-11-05, skills dfd51d50):
// 1. the Mac fight bar wears ✕ as every board (留 gone 2026-12-09); a fight left open is never pulled back in on opening;
// 2. the top bar in a fight at 375 · 430 never runs past the screen (「En」 and 灵石 did): the labels give way, a second row;
// 3. a duel hand's every card whole and its cost on top: on a desk the 丹囊 tray beside the hand (it lay over the first
//    card), the fan inside the room (at 1280 a ten-card hand ran off both sides).
// Headless at 375 · 430 · 1280 · 1466 (the playbot's lint, tools/playbot/lint.mjs: no cost covered, nothing off the side).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('the Mac fight bar: ? · 🔊 · Ⅱ · ✕ — no 留 (2026-12-09); on the 小游戏抽屉\'s round fight ✕ lets the round go', () => {
  const page = read('../scripts/lingjing.js');
  assert.match(page, /out: toolHtml\('close', drawerBout\(b\) \? words\(\)\.boardClose : bw\.quit, 'data-fight-tap="quit"'\)/);
  assert.doesNotMatch(page, /data-fight-tap="keep"|function keepBout\(/, 'no 留 on the fight bar');
  assert.match(page, /if \(kind === 'quit' && drawerBout\(bout\)\) return cancelBout\(bout\);/);
  const cancel = page.slice(page.indexOf('function cancelBout('), page.indexOf('function keptBout('));
  assert.match(cancel, /run\('drawer:cancel', drawerCancel\)/, 'the round let go through the drawer');
  assert.doesNotMatch(cancel, /verb\('duel'/, 'no 认输 written');
});


test('opening the page never pulls him into a fight left open — but the engine\'s own reload goes back in', () => {
  const page = read('../scripts/lingjing.js');
  assert.match(page, /if \(look\.fight\?\.open && !bout && !view\.lookedOnce && !intoFight\(\)\) keep\(\{ walkedOut: look\.fight\.game \}\);/);
  assert.match(page, /sessionStorage\.setItem\(INTO_FIGHT, '1'\)/);
});

test('the fight\'s top bar on a phone: labels give way, a second row — nothing past the screen', () => {
  const css = read('../scripts/phone.css');
  assert.match(css, /body\.fighting \.topbar \{ flex-wrap: wrap; gap: 2px 10px; \}/);
  assert.match(css, /body\.fighting \.topbar :is\(\.xw, \.qi, \.ls\) > \.lbl \{ display: none; \}/);
  assert.doesNotMatch(css, /body\.fighting \.topbar \{ flex-wrap: nowrap; \}/);
});

test('a desk\'s hand: the 丹囊 tray beside it, the fan inside the room, the last leaf from its slot\'s right edge', () => {
  const css = read('../scripts/battle.css');
  const base = css.slice(0, css.indexOf('@container scene (max-width: 640px)'));
  assert.match(base, /\.bdock \{ display: flex; align-items: flex-end; gap: 10px; \}/);
  assert.match(base, /\.bdock > \.dn-tray \{ position: static; flex: none;/);
  assert.match(base, /\.bdock > \.bhand \{ flex: 1 1 0; min-width: 0; padding: 0 calc\(var\(--cw\) \* \.3\); \}/);
  assert.match(base, /\.bleaf \.bcost \{ position: absolute; top: 3px; left: 3px; z-index: 2;/, 'the cost inside its own card, over its picture');
  assert.match(base, /\.bleaf \.bcost::after \{ content: ''; position: absolute; inset: 0; \}/, 'its whole square its own');
  assert.match(base, /\.bshown \.bleaf \.bcost \{ pointer-events: auto; \}/);
  // the phone's own hand is its wheel, the tray in its action row (duel-phone-hand.test.mjs); the desk shows its dock tray only
  assert.match(base, /\.bacts > \.bpouch \{ display: none; \}/);
});
