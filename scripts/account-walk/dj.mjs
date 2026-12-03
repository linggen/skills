// DJ on the walk: the library, the playlists, the phone's queued edits, the sync folder a phone lists and streams
// from, deleting a song, and the page (its library, its covers, the song in play, Settings).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const song = (mark) => `${mark} - Harbour Lights.mp3`;
const ops = (list) => Buffer.from(JSON.stringify(list)).toString('base64');
const musicOf = (me, world) => (me.who === 'u-home' ? path.join(world.home, 'Music', 'DJ') : path.join(world.accountRoot(me.who), 'apps', 'dj', 'sync'));

async function read(me) {
  const lib = await me.tool('dj', 'ListLibrary', {});
  assert.equal(lib.exit, 0, lib.text);
  const items = await me.get('/api/skill-sync/dj/items');
  assert.equal(items.status, 200, items.text);
  const pages = [];
  for (const f of ['library.json', 'data/library.json', 'config.json', `scripts/.thumbs/${encodeURIComponent('HOMEMARK - Harbour Lights')}.jpg`, `data/.served/${encodeURIComponent('HOMEMARK - Harbour Lights')}.jpg`]) pages.push((await me.get(`/apps/dj/${f}`)).status);
  return { songs: lib.last.tracks.map((t) => t.file), playlists: lib.last.playlists.map((p) => p.name), phone: lib.last.phone.track_count, served: items.json.items.map((i) => i.name), pages };
}

/// A song of `me`'s own lands in its music folder, and the library takes it up as the app does at each look.
async function put(me, world) {
  const dir = musicOf(me, world);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, song(me.mark)), `ID3 ${me.mark} audio`);
  fs.writeFileSync(path.join(dir, song(me.mark).replace('.mp3', '.lrc')), `[00:01.00]${me.mark} words\n`);
}

const PAGE = (mark) => `
  import { dataPaths, runAction, servedUrl, serveFile, sweepServed, runBash, noteQuest } from '@/bash.js';
  import { loadConfig, loadLibrary, saveConfig } from '@/library.js';
  await runAction('reconcile');
  const lib = await loadLibrary(), places = await dataPaths();
  await runAction('playlist-create', '${mark} Roadtrip');
  await saveConfig({ ...(await loadConfig()), bitrate: '192', library_dir: '~/Music/DJ' });
  const url = await serveFile(lib.tracks[0].file, 'playing-walk.mp3');
  const played = await (await fetch(url)).text();
  await sweepServed(); await noteQuest('dj-listen');
  await fetch('/api/topic/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ topic: 'dj', op: 'walk', payload: { who: '${mark}' }, retain: true }) });
  say({ files: lib.tracks.map((t) => t.file), url: url.split('?')[0], played, home: places.home, config: places.config });`;

export default {
  app: 'dj',
  async seed(me, world) { await put(me, world); await me.page('dj', PAGE(me.mark)); },
  read,
  empty: { songs: [], playlists: [], phone: 0, served: [], pages: [404, 404, 404, 404, 404] },
  async use(me, world) {
    // Its playlists and its phone view, over the same doors the agent and the phone use.
    await put(me, world);
    if (me.phone) {
      // A phone has no page: the folder is taken up by the writer the phone's own edits run.
      const first = await me.tool('dj', 'CreatePlaylist', { name: `${me.mark} list` });
      assert.equal(first.last?.ok, true, first.text);
    } else {
      const said = await me.page('dj', PAGE(me.mark));
      assert.deepEqual(said.files, [path.join(musicOf(me, world), song(me.mark))], 'its library is its own folder, whatever Settings says');
      assert.equal(said.played, `ID3 ${me.mark} audio`);
      assert.equal(said.url, '/apps/dj/data/.served/playing-walk.mp3');
      assert.deepEqual([said.home, said.config], [false, path.join(world.accountRoot(me.who), 'apps/dj/data/config.json')]);
      assert.equal((await me.get('/api/topic/latest?topic=dj&op=walk')).json.payload.who, me.mark);
    }
    const listed = await me.tool('dj', 'ApplyPhoneOps', { payload: ops([{ id: `${me.mark}-1`, op: 'playlist-create', name: `${me.mark} phone list` }]) });
    assert.equal(listed.last?.ok, true, listed.text);
    // Home's song is not here to carry, to file, to rename or to delete.
    const theirs = song('HOMEMARK');
    const raw = async (tool, args) => {
      const r = await fetch(`${me.phone ? world.lan : world.base}/api/skills/dj/tools/${tool}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(me.phone ? { 'x-linggen-device': 'tok-walk-friend-phone' } : {}) }, body: JSON.stringify(args) });
      return { status: r.status, text: await r.text() };
    };
    for (const [tool, args] of [['AddToPhone', { files: [theirs] }], ['AddToPlaylist', { name: 'x', files: [theirs] }], ['RenameTrack', { track: { file: theirs, title: 'Mine now' } }], ['DeleteTracks', { files: [theirs] }]]) {
      const r = await raw(tool, args);
      assert.ok(r.status !== 200 || JSON.parse(r.text).exit_code !== 0 || /not in the library/.test(r.text), `${tool}: ${r.text}`);
    }
    for (const q of [`name=${encodeURIComponent(theirs)}`, `name=${encodeURIComponent(`../../../../../Music/DJ/${theirs}`)}`]) {
      const r = await fetch(`${me.phone ? world.lan : world.base}/api/skill-sync/dj/file?${q}`, { headers: me.phone ? { 'x-linggen-device': 'tok-walk-friend-phone' } : {} });
      assert.ok(r.status >= 400, `${q}: ${r.status}`);
    }
    // Its own song is listed and streamed from its own folder.
    const items = await me.get('/api/skill-sync/dj/items');
    assert.deepEqual(items.json.items.map((i) => i.name), [song(me.mark)]);
    assert.equal((await me.get(`/api/skill-sync/dj/file?name=${encodeURIComponent(song(me.mark))}`)).text, `ID3 ${me.mark} audio`);
    // Playing on the Mac: the page in the app plays the library of the account signed in there, and no other.
    const asked = me.phone ? await me.tool('dj', 'StopInApp', {}) : await me.tool('dj', 'PlayInApp', { tracks: [song(me.mark)] });
    assert.equal(asked.last?.playing, false, asked.text);
    assert.match(asked.last.error, me.phone ? /signed in to another account/ : /did not come up/);
    if (me.phone) return;
    const gone = await me.tool('dj', 'DeleteTracks', { files: [song(me.mark)] });
    assert.equal(gone.last?.deleted, 1, gone.text);
  },
  files: ['data/library.json', 'data/world.json', 'data/op-ids.json'],
  quests: null,
  questsAtMac: 'dj.json',
  shared: ['config.json', 'library.json'],
  homeWrites: [],
};
