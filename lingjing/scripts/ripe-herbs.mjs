// The hourly mission offers facts, not words. The save lock covers offer and stamp.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dataDir } from './data-root.mjs';
import { knownWorld, loadWorld } from './content.mjs';
import { doorIsOurs } from './mac-door.mjs';
import { withLock, writeAtomic } from './rules/files.mjs';
import { newerVersion } from './rules/newer.mjs';
import { lingtianOpen, ripeAt } from './rules/lingtian.mjs';
import { stateText } from './rules/language.mjs';

// A patch is its index in the field; its planting time identifies this crop.
function newlyRipe(state, now) {
  if (newerVersion(state) || !knownWorld(state.world) || !state.lingtian) return { status: 'no-field' };
  const content = loadWorld(state.world);
  if (!lingtianOpen(content, state)) return { status: 'no-field' };
  const told = state.lingtian.told_ripe ?? {};
  const ripe = (state.lingtian.patches ?? []).flatMap((patch, i) => {
    if (!patch.herb || !patch.planted_at || told[i] === patch.planted_at) return [];
    const at = ripeAt(content, patch);
    return at && at <= now ? [{ i, patch }] : [];
  });
  return ripe.length ? { status: 'ripe', content, told, ripe } : { status: 'nothing' };
}

const NIGHT_HOUR = 22;
const daytime = now => now.getHours() >= 8 && now.getHours() < NIGHT_HOUR;
// The crop stays ripe, so the word may wait for him until tonight — the engine
// otherwise drops a moment nobody was there for, and the patch is stamped told.
const untilNight = now => {
  const night = new Date(now);
  night.setHours(NIGHT_HOUR, 0, 0, 0);
  return Math.max(0, Math.round((night - now) / 1000));
};

// The scheduler's gate is read-only: no lock, post or state write.
export function checkRipe({ dir, now = new Date() }) {
  if (!daytime(now)) return { status: 'night' };
  const file = path.join(dir, 'state.json');
  if (!fs.existsSync(file)) return { status: 'no-save' };
  return { status: newlyRipe(JSON.parse(fs.readFileSync(file, 'utf8')), now).status };
}

export function offerRipe({ dir, now = new Date(), post }) {
  if (!daytime(now)) return { status: 'night' };
  const file = path.join(dir, 'state.json');
  if (!fs.existsSync(file)) return { status: 'no-save' };
  return withLock(file, () => {
    if (!fs.existsSync(file)) return { status: 'no-save' };
    const state = JSON.parse(fs.readFileSync(file, 'utf8'));
    const selection = newlyRipe(state, now);
    if (selection.status !== 'ripe') return selection;
    const { content, told, ripe } = selection;
    const counts = new Map();
    for (const { patch } of ripe) {
      const item = content.items.items.find(row => row.id === patch.herb);
      const name = item?.name?.zh ?? patch.herb;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const text = `灵田可收获：${[...counts].map(([name, n]) => `${name} ${n} 块`).join('，')}。他还没看到。`;
    if (!post({ app: 'lingjing', text, keep: untilNight(now), news: true })) return { status: 'post-failed' };
    state.lingtian.told_ripe = { ...told, ...Object.fromEntries(ripe.map(({ i, patch }) => [i, patch.planted_at])) };
    writeAtomic(file, stateText(state));
    return { status: 'offered', patches: ripe.length };
  }, () => ({ status: 'busy' }));
}

function postMoment(body) {
  const port = process.env.LINGGEN_PORT || '9527';
  const result = spawnSync('curl', ['--silent', '--show-error', '--max-time', '3', '-o', '/dev/null', '-w', '%{http_code}',
    '-H', 'Content-Type: application/json', '--data-binary', JSON.stringify(body), `http://127.0.0.1:${port}/api/yinyue/event`], { encoding: 'utf8', timeout: 4000 });
  const status = Number(result.stdout);
  return result.status === 0 && status >= 200 && status < 300;
}

async function main() {
  if (process.argv.includes('--check')) return checkRipe({ dir: dataDir() });
  if (!await doorIsOurs('lingjing')) return { status: 'other-account' };
  return offerRipe({ dir: dataDir(), post: postMoment });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(result => {
    console.log(JSON.stringify(result));
    if (process.argv.includes('--check') && result.status !== 'ripe') process.exitCode = 1;
  }).catch(err => { console.error(err.message); process.exitCode = 1; });
}
