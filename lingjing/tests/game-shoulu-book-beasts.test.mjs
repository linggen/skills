// 守家's beasts do what the book says they are (the 守家 rebuild, 2026-12-11; the skills live in beast-skills.js alone):
// 狰 (第四回) steals and runs, and is caught, never killed; 犰狳 (第七回 「还好我的金能克它」) takes more from 剑; 蛫 (第五回
// 「是可以御火」) takes nothing from fire; 熊 (第七回) comes on behind; 狼 (第三回) howls and runs; 野猪 (第一回) gores.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HP, build, eliteKind, levelsFrom, newGame, spawnAt, step } from '../scripts/games/shoulu/core.js';
import { withEngine } from './shoulu-levels.mjs';

const table = JSON.parse(readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8')).games.find((g) => g.id === 'shoulu' && g.levels);
const levels = levelsFrom(withEngine(table)), at = (id) => levels.find((l) => l.id === id);
const quiet = (id = 'yaoyuan') => { const g = newGame({ ...at(id), realmPhase: 'qi-zhong' }, { seed: 'b', headless: true }); g.nextTimer = 1e9; return g; };

test('狰 steals fire at the furnace and runs back; struck down it is caught and the fire is back; out, it is gone with it', () => {
  let g = quiet(), z = spawnAt(g, 'zheng', g.L.road.len - 2);
  for (let k = 0; k < 10 && !z.homeward; k += 1) step(g, 1 / 30);
  assert.ok(z.homeward && z.carry === 1 && g.hp === HP - 1, 'took one and turned back');
  const d = z.d; step(g, 0.5); assert.ok(z.d < d, 'running home');
  z.hp = 0.1; g.proj.push({ k: 'sword', x: z.x, y: z.y, t: z, lx: z.x, ly: z.y, speed: 1, dmg: 10, ang: 0 }); step(g, 1 / 30);
  assert.ok(z.dead && g.hp === HP && !(g.stats.kills > 0 && g.stats.stolen), 'caught: the fire is back');
  g = quiet(); z = spawnAt(g, 'zheng', g.L.road.len - 2);
  for (let k = 0; k < 10 && !z.homeward; k += 1) step(g, 1 / 30);
  z.hp = z.max = 1e9; for (let k = 0; k < 2000 && !z.dead; k += 1) step(g, 1 / 30);
  assert.ok(z.fled && g.hp === HP - 1, 'fled with it');
  assert.equal(eliteKind({ waves: [[['zheng', 1]]] }), 'yezhu', 'a thief is never a 头目');
});

test('犰狳 takes ×1.5 from 剑 (金克木); 蛫 nothing from 火 (御火)', () => {
  const g = quiet(), a = spawnAt(g, 'qiuyu', 100), b = spawnAt(g, 'gui', 300);
  for (const x of [a, b]) { x.speed = 0; x.skills = x.skills.filter((k) => k !== 'mian'); x.hp = x.max = 1e6; }
  g.proj.push({ k: 'sword', x: a.x, y: a.y, t: a, lx: a.x, ly: a.y, speed: 1, dmg: 10, ang: 0 });
  g.proj.push({ k: 'fire', x: b.x, y: b.y, t: b, lx: b.x, ly: b.y, speed: 1, dmg: 10, splash: 4, ang: 0 });
  step(g, 1 / 30);
  assert.ok(Math.abs(1e6 - a.hp - 15) < 1e-6, `剑 on 犰狳: ${1e6 - a.hp}`);
  assert.equal(b.hp, 1e6, '火 on 蛫');
});

test('熊 comes on behind the first talisman; 狼 howls in reach and runs faster a while', () => {
  const g = quiet('yaoyuan'); g.money = 1e4;
  build(g, 0, 'jian');
  g.queue.push({ type: 'xiong', at: 0 }); step(g, 1 / 30);
  const bear = g.beasts.find((b) => b.type === 'xiong');
  assert.ok(bear.d > 40, `on the road past the first talisman: ${bear.d}`);
  const w = spawnAt(g, 'lang', 0); w.hp = w.max = 1e9;
  const pace = () => { const d = w.d; step(g, 0.1); return w.d - d; };
  for (let k = 0; k < 600 && !(w.sk?.hao?.t > 0); k += 1) step(g, 1 / 30);
  assert.ok(w.sk?.hao?.t > 0, 'it howled in reach');
  const fast = pace(); w.sk.hao.t = 0; const plain = pace();
  assert.ok(fast > plain * 1.2, `and runs faster: ${fast} against ${plain}`);
});
