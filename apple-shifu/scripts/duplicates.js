// Which files are the same content — for the Files tab's Duplicates pile and
// for the deep scan Ling reads, so the two can never disagree.
//
// Same size is only a candidate signal: two different large files can share a
// size and a first block, and the pile has a delete button on it. Nothing is
// called a copy without a matching full SHA-256.

import { bash, whyFailed, writeLines, LONG_MS } from './shifu-io.js';
import { DATA_SHELL } from './data-root.js';

const FILES_SH = '$HOME/.linggen/skills/apple-shifu/scripts/files.sh';
const WORK_DIR = `${DATA_SHELL}/files`;
const LIST = 'dupe-candidates.txt';

/** Hash `paths` in full: `{ groups: [{ sha, paths }], unread }`, the groups
    being the files that share their whole content, `unread` how many could not
    be read. Throws when the hashing did not finish — a run cut short knows
    nothing about the files it did not reach. */
export async function sameContent(paths, options = {}) {
  await writeLines(WORK_DIR, LIST, paths, options);
  const res = await bash(`bash ${FILES_SH} sha "${WORK_DIR}/${LIST}"`, { ...options, timeoutMs: LONG_MS });
  const why = whyFailed(res);
  if (why) throw new Error(why);
  const bySha = new Map();
  let read = 0;
  for (const line of (res.stdout || '').split('\n')) {
    const at = line.indexOf('|');
    if (at < 1 || at === line.length - 1) continue;
    const sha = line.slice(0, at);
    if (!bySha.has(sha)) bySha.set(sha, []);
    bySha.get(sha).push(line.slice(at + 1));
    read += 1;
  }
  const groups = [...bySha].filter(([, same]) => same.length > 1).map(([sha, same]) => ({ sha, paths: same }));
  return { groups, unread: paths.length - read };
}
