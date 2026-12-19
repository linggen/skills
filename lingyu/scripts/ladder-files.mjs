// Node-only loader shared by the Mac store and the phone bundler. The lesson itself reads shipped data.
import fs from 'node:fs';
import path from 'node:path';

// references/ladder/<stem>.json is a track's course, written by hand; references/listen/<stem>.json is the recording of each unit that
// has one (tools/voa-audio.mjs writes it). The one place they meet: the ladder carries them as `listen`, by unit id
// ({ <unit>: { file, title, credit, page, from, seconds } }), on the Mac and in the phone's bundle alike; never on a unit, so nothing that
// shows a unit shows a recording. Whether THIS device holds the file is the lesson's to ask (apply.mjs listenOf), not this loader's.
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function withListen(ladder, listenFile) {
  if (!fs.existsSync(listenFile)) return ladder;
  const { clips } = readJson(listenFile);
  return Object.keys(clips).length ? { ...ladder, listen: clips } : ladder;
}

export function readLadders(referencesDir) {
  const dir = path.join(referencesDir, 'ladder');
  let files;
  try { files = fs.readdirSync(dir); } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw e;
  }
  return Object.fromEntries(files.sort().filter(name => name.endsWith('.json')).map(name => [
    name.slice(0, -5), withListen(readJson(path.join(dir, name)), path.join(referencesDir, 'listen', name)),
  ]));
}
