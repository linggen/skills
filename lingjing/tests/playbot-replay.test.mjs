// The play bot's mana-waste (tools/playbot/replay.mjs wastedPlays): 灵力 spent on a play that moved nothing on the field.
// "Nothing moved" reads every place a blow can land — a body, a 气血, a 护体, and what stands before the lead: a 伏符 laid
// for `struck` (battle.js hurt → triggerLaid), a held 一滚, a sleeper's glance, a 听真头 fed. 12-12 (run 2026-12-12-140457,
// 430 降妖 #1): 一箭 into 軨軨's laid 虎文 — the page said 「軨軨的伏符发动：虎文」 and the bot called it mana-waste.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { wastedPlays } from '../tools/playbot/replay.mjs';
import { battle } from '../scripts/battle.js';
import { cardCatalog } from '../scripts/rules/cards.mjs';
import { loadContent } from '../scripts/content.mjs';

const SKILL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIGHT = JSON.parse(fs.readFileSync(new URL('./fixtures/laid-off-fight.json', import.meta.url), 'utf8'));

test('a blow a laid 伏符 takes is no mana-waste: the 伏符 went off', async () => {
  const actions = FIGHT.picks.split(',');
  const catalog = cardCatalog(loadContent());
  // The fixture still holds what it says: move 16 is 一箭, and the beast's 虎文 goes off on it.
  const before = battle(actions.slice(0, 16), FIGHT.setup, catalog), after = battle(actions.slice(0, 17), FIGHT.setup, catalog);
  assert.equal(before.you.hand[Number(actions[16].slice(5))], 'yijian');
  assert.deepEqual(after.log.slice(before.log.length).map((l) => [l.act, l.id]), [['played', 'yijian'], ['laid-off', 'huwen']]);
  assert.equal(after.foe.hp, before.foe.hp, 'the blow never reached 气血');
  assert.deepEqual(await wastedPlays(SKILL, FIGHT.setup, FIGHT.picks), []);
});

test('control: a spell cast on an empty rank is still mana-waste', async () => {
  // 青光 in the opening hand, before the beast has a body: 灵力 down, nothing on either side moves.
  const setup = { ...FIGHT.setup, you: { ...FIGHT.setup.you, extra: ['qingguang'] } };
  const w = await wastedPlays(SKILL, setup, 'play:0');
  assert.equal(w.length, 1);
  assert.equal(w[0].card, 'qingguang');
});

// 12-12 (run 2026-12-12-161546, 430 剧情斗法): 青藤缚 into a 藤苗 whose shield took the blow (log: shield-off). A body moves in
// more ways than its 攻 and 血: the replay reads the whole body as battle.js shapes it, never a list of its fields.
const SHIELD = JSON.parse(fs.readFileSync(new URL('./fixtures/shield-off-fight.json', import.meta.url), 'utf8'));

test('a blow a body\'s shield takes is no mana-waste: the shield is gone', async () => {
  const actions = SHIELD.picks.split(',');
  const catalog = cardCatalog(loadContent());
  const before = battle(actions.slice(0, 7), SHIELD.setup, catalog), after = battle(actions.slice(0, 8), SHIELD.setup, catalog);
  assert.equal(before.you.hand[1], 'qingteng');
  assert.deepEqual(after.log.slice(before.log.length).map((l) => [l.act, l.id]), [['played', 'qingteng'], ['shield-off', 'tengmiao']]);
  assert.deepEqual(after.foe.board.map((m) => m.hp), before.foe.board.map((m) => m.hp), 'no body lost 血');
  assert.deepEqual(await wastedPlays(SKILL, SHIELD.setup, SHIELD.picks), []);
});
