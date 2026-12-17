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

// A patch is its index in the field; its planting time identifies this crop.
export function offerRipe({ dir, now = new Date(), post }) {
  if (now.getHours() < 8 || now.getHours() >= 22) return { status: 'night' };
  const file = path.join(dir, 'state.json');
  if (!fs.existsSync(file)) return { status: 'no-save' };
  return withLock(file, () => {
    if (!fs.existsSync(file)) return { status: 'no-save' };
    const state = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (newerVersion(state) || !knownWorld(state.world) || !state.lingtian) return { status: 'no-field' };
    const content = loadWorld(state.world);
    if (!lingtianOpen(content, state)) return { status: 'no-field' };
    const told = state.lingtian.told_ripe ?? {};
    const ripe = (state.lingtian.patches ?? []).flatMap((patch, i) => {
      if (!patch.herb || !patch.planted_at || told[i] === patch.planted_at) return [];
      const at = ripeAt(content, patch);
      return at && at <= now ? [{ i, patch }] : [];
    });
    if (!ripe.length) return { status: 'nothing' };
    const counts = new Map();
    for (const { patch } of ripe) {
      const item = content.items.items.find(row => row.id === patch.herb);
      const name = item?.name?.zh ?? patch.herb;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const text = `灵田可收获：${[...counts].map(([name, n]) => `${name} ${n} 块`).join('，')}。`;
    if (!post({ app: 'lingjing', text })) return { status: 'post-failed' };
    state.lingtian.told_ripe = { ...told, ...Object.fromEntries(ripe.map(({ i, patch }) => [i, patch.planted_at])) };
    writeAtomic(file, `${JSON.stringify(state, null, 2)}\n`);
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
  if (!await doorIsOurs('lingjing')) return { status: 'other-account' };
  return offerRipe({ dir: dataDir(), post: postMoment });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(result => console.log(JSON.stringify(result))).catch(err => { console.error(err.message); process.exitCode = 1; });
}
