// Node-only loader shared by the Mac store and the phone bundler. The lesson itself reads shipped data.
import fs from 'node:fs';
import path from 'node:path';

export function readLadders(referencesDir) {
  const dir = path.join(referencesDir, 'ladder');
  let files;
  try { files = fs.readdirSync(dir); } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw e;
  }
  return Object.fromEntries(files.sort().filter(name => name.endsWith('.json')).map(name => [
    name.slice(0, -5), JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')),
  ]));
}
