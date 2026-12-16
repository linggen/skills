// The FORM a fight takes, rotated (rules/forms.mjs, worlds/jiuding/forms.json; Hanli 2026-11-10: 妖兽出没 and 切磋 keep their clocks
// and pay, their form rotates by the creature's kind, least recent first). Moved here from tests/happenings.test.mjs when 观里的事
// went (2026-12-16).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, threshold } from '../scripts/state.mjs';
import { look, VERBS } from '../scripts/rules.mjs';

process.env.LINGJING_STAMINA_LIMIT = '0';
const content = loadContent();
const DAY = (d, h, m = 10) => new Date(2026, 10, d, h, m);
const NOW = DAY(12, 9);
// The save's seed pinned: newState seeds it with NOW's instant, and a wall-clock NOW is another instant in each time zone (this one
// is NOW where these expectations were made). The beasts 妖兽出没 sends hang on it. tests/day-one-place.test.mjs says why.
const SEED = '2026-11-12T13:10:00.000Z';
const ROOTS = ['wood', 'water', 'fire', 'earth', 'metal'];
/* A save at 练气八层 in 古八 (09-dabi behind him), standing at `place`. */
const at = (place, extra = {}) => {
  const s = { ...newState(content, 'zh', NOW), seed: SEED, chapter: '00-zhuji', scene: '09-shenshi', place, ended: ['00-prologue', '00-waimen'], done_scenes: ['09-futian', '09-dabi', '09-shenshi', '09-danfang'], tier: 'qi', step: 8, progress: 0, traits: ROOTS, stamina: 100, stamina_at: NOW.toISOString(), ...extra };
  s.progress = Math.floor(0.3 * threshold(content, s));
  return s;
};
const lookAt = (s, now) => look(s, content, { now, quests: [] });

/* ── The FORM a fight takes (rules/forms.mjs, forms.json) ── */
/* At 后山 with the 小游戏抽屉's round on 妖兽出没 there (rules/drawer.mjs, 2026-12-09): its pool's fight is the round's. */
const atHill = (extra = {}) => ({ ...at('houshan'), drawer: { seq: 0, plays: {}, closes: {}, offer: null,
  round: { rid: 'r0', id: 'yaoshou', kind: 'yaoshou', at: 'houshan', wave: 'yaoshou-wave', cost: 3, started: false, opened: NOW.toISOString() } }, ...extra });
/* An hour (of a few days) whose batch beast at 后山 is one the wall knows. */
const wallHour = async (s) => {
  const F = await import('../scripts/rules/forms.mjs'), of = content.forms.yaoshou.wave.of;
  for (let d = 12; d < 16; d++) for (let h = 8; h < 22; h++) { const now = DAY(d, h, 5), f = F.yaoshouFormOf(content, s, now); if (f && of.includes(f.e.creature.id)) return now; }
  return null;
};
test('妖兽出没 rotates its form: a beast the wall knows comes as the card duel, then as a 守墙关 wave, least recent first; one it does not, always the duel', async () => {
  const F = await import('../scripts/rules/forms.mjs');
  const s = atHill(), now = await wallHour(s) ?? DAY(12, 10), f = F.yaoshouFormOf(content, s, now);
  assert.ok(f, 'a batch up at 后山');
  const cid = f.e.creature.id, wall = content.forms.yaoshou.wave.of.includes(cid);
  assert.equal(f.form, 'duel', 'the first fight: the event\'s own form');
  const afterDuel = structuredClone(s); F.stampForm(afterDuel, 'yaoshou', 'duel', now);
  assert.equal(F.yaoshouFormOf(content, afterDuel, now).form, wall ? 'wave' : 'duel');
  const afterWave = structuredClone(afterDuel); F.stampForm(afterWave, 'yaoshou', 'wave', new Date(now.getTime() + 60_000));
  assert.equal(F.yaoshouFormOf(content, afterWave, now).form, 'duel', 'then the duel again');
  assert.deepEqual(F.formsFor(content, 'yaoshou', 'lang'), ['duel'], 'a 狼 the wall does not know: the duel only');
  assert.deepEqual(F.formsFor(content, 'qiecuo', 'qinyan'), ['fighter'], '切磋: 格斗 this batch');
  assert.ok(wall, `this save meets a beast the wall knows (${cid})`);
  // A wave: no duel on the pool, the drawer's round opens the board, the board stands with the beast on its title.
  const l = lookAt(afterDuel, now);
  assert.equal(l.place.encounter, null, 'no duel while the fight is a wave');
  assert.equal(l.drawer.round.open.arg, 'yaoshou-wave');
  assert.ok(l.tasks.find(t => t.id === 'yaoshou-wave').title.includes(f.e.creature.name));
  assert.equal(VERBS.duel(afterDuel, content, { now, quests: [] }, { id: f.e.game.id }).result.refused, 'not-here', 'the duel door shut meanwhile');
});

test('妖兽出没\'s pay is unchanged by its form: the wave won pays what the duel won pays for the same beast, the batch taken alike', async () => {
  const F = await import('../scripts/rules/forms.mjs');
  const { winningPicks } = await import('../scripts/rules/progress.mjs');
  const catalog = Object.fromEntries(content.cards.cards.map(x => [x.id, x]));
  // An hour whose batch beast the wall knows and whose deal some line wins (a deal may be lost by every line:
  // progress.mjs FIGHT_DAYS; the beasts' skills by realm, 2026-12-10, made the first such hour one of those).
  const s = atHill(), of = content.forms.yaoshou.wave.of;
  let now = null, f = null, st = null, line = null;
  for (let d = 12; d < 16 && !line; d++) for (let h = 8; h < 22 && !line; h++) {
    now = DAY(d, h, 5); f = F.yaoshouFormOf(content, s, now);
    if (!f || !of.includes(f.e.creature.id)) continue;
    st = VERBS.duel(s, content, { now, quests: [] }, { id: f.e.game.id });
    line = winningPicks(st.result.duel.setup, catalog);
  }
  const ctx = { now, quests: [] };
  assert.ok(line, `a winning line in a deal of a beast the wall knows (${f?.e.creature.id})`);
  const byDuel = VERBS.duel(st.state, content, ctx, { id: f.e.game.id, picks: line.join(',') });
  assert.equal(byDuel.result.outcome, 'won');
  const w = structuredClone(s); F.stampForm(w, 'yaoshou', 'duel', new Date(now.getTime() - 3600_000));
  const won = VERBS.win(w, content, ctx, { id: 'yaoshou-wave', stars: 3 });
  const byWave = VERBS.task(won.state, content, ctx, { action: 'done', id: 'yaoshou-wave' });
  assert.equal(byWave.result.ok, true, JSON.stringify(byWave.result));
  assert.equal(byWave.result.paid.progress, byDuel.result.paid.progress, '修为 the same');
  assert.equal(byWave.result.paid.wealth, byDuel.result.paid.wealth, '灵石 the same');
  // The batch's slot taken either way, the form stamped.
  assert.deepEqual(byWave.state.events?.yaoshou?.at != null, byDuel.state.events?.yaoshou?.at != null);
  assert.equal(byWave.state.forms.yaoshou.last, 'wave');
  assert.equal(byDuel.state.forms.yaoshou.last, 'duel');
});

test('the content lint holds the forms: a wave board that does not exist is caught', async () => {
  const { lint } = await import('../scripts/content.mjs');
  assert.deepEqual(lint(content).filter(x => x.startsWith('forms.json')), []);
  const bad = { ...content, forms: { ...content.forms, yaoshou: { ...content.forms.yaoshou, wave: { ...content.forms.yaoshou.wave, task: 'nope' } } } };
  assert.ok(lint(bad).some(x => x.includes('unknown wave task nope')));
});
