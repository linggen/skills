// mac-play: a play sent to the Mac rides the topic to the app's DJ page and
// the tool says "playing" only on that page's answer to THIS ask. The topic
// door is a fake here; a fake page answers (or doesn't).
import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveQueue, parseTracks, resultOf, ask, main, NO_PAGE } from '../scripts/mac-play.mjs';

const LIB = {
  tracks: [
    { id: '周杰伦|以父之名', artist: '周杰伦', title: '以父之名', file: '/m/周杰伦 - 以父之名.mp3' },
    { artist: 'Beyond', title: '海闊天空', file: '/m/Beyond - 海闊天空.mp3' },
    { artist: 'Gone', title: 'Lost', file: '/m/Gone - Lost.mp3' },
  ],
  playlists: [],
};
const onDisk = (f) => f !== '/m/Gone - Lost.mp3';

test('resolves artist+title, a file name and a bare string, in the order asked', () => {
  const { queue, missing } = resolveQueue(LIB, [
    { artist: 'beyond', title: '海闊天空' },
    { file: '周杰伦 - 以父之名.mp3' },
    'Beyond - 海闊天空.mp3',
  ], onDisk);
  assert.deepEqual(queue.map((t) => t.title), ['海闊天空', '以父之名', '海闊天空']);
  assert.deepEqual(missing, []);
});

test('names what it cannot play: not in the library, or gone from disk', () => {
  const { queue, missing } = resolveQueue(LIB, [
    { artist: '周杰伦', title: '以父之名' },
    { artist: 'Nobody', title: 'Nothing' },
    { artist: 'Gone', title: 'Lost' },
  ], onDisk);
  assert.equal(queue.length, 1);
  assert.deepEqual(missing, ['Nobody - Nothing: not in the library', 'Gone - Lost: file is missing on disk']);
});

/// The library as a person's voice meets it: their words, not its names.
const SAID = {
  tracks: [
    { artist: 'Beyond', title: '海闊天空', file: '/m/Beyond - 海闊天空.mp3' },
    { artist: '張學友', title: '聽海', file: '/m/張學友 - 聽海.mp3' },
    { artist: '張惠妹', title: '聽海', file: '/m/張惠妹 - 聽海.mp3' },
    { artist: 'Queen', title: 'Bohemian Rhapsody (Remastered 2011)', file: '/m/Queen - Bohemian Rhapsody (Remastered 2011).mp3' },
  ],
  playlists: [],
};
const playing = () => door((a) => ({ state: 'playing', track: a.tracks[0], count: a.tracks.length }));
const say = (d, tracks) => main(['play', JSON.stringify(tracks)], { io: d.io, lib: SAID, exists: () => true, wait: 1000 });

test('a title as it was said plays its song: the other script, no artist, a tag or none', async () => {
  for (const [said, file] of [
    [{ title: '海阔天空' }, '/m/Beyond - 海闊天空.mp3'],
    [{ title: '海阔天空 (live)' }, '/m/Beyond - 海闊天空.mp3'],
    [{ artist: 'beyond', title: '海阔 天空' }, '/m/Beyond - 海闊天空.mp3'],
    [{ title: 'bohemian rhapsody' }, '/m/Queen - Bohemian Rhapsody (Remastered 2011).mp3'],
    [{ artist: '张惠妹', title: '听海' }, '/m/張惠妹 - 聽海.mp3'],
    ['张学友 听海', '/m/張學友 - 聽海.mp3'],
  ]) {
    const d = playing();
    const r = await say(d, [said]);
    assert.equal(r.playing, true, JSON.stringify(said));
    assert.deepEqual(d.sent['mac-play'].tracks.map((t) => t.file), [file]);
    assert.equal(r.unclear, undefined);
    assert.equal(r.missing, undefined);
  }
});

test('a title that could be more than one song plays nothing and names them', async () => {
  const d = playing();
  const r = await say(d, [{ title: '听海' }]);
  assert.equal(r.playing, false);
  assert.deepEqual(r.unclear, [{ asked: '听海', songs: ['張學友 - 聽海', '張惠妹 - 聽海'] }]);
  assert.match(r.error, /Ask them which/);
  assert.equal(r.missing, undefined);
  assert.equal(d.sent['mac-play'], undefined, 'the page is never asked');
});

test('a title nobody has is missing, and a near one is asked about, never played', async () => {
  const d = playing();
  const none = await say(d, [{ title: '夜曲' }]);
  assert.deepEqual([none.playing, none.missing, none.unclear], [false, ['夜曲: not in the library'], undefined]);
  const near = await say(d, [{ title: 'Bohemian' }]);
  assert.deepEqual([near.playing, near.unclear[0].songs.length], [false, 1]);
  assert.equal(d.sent['mac-play'], undefined);
});

test('of several songs, the clear ones play and the rest are told', async () => {
  const d = playing();
  const r = await say(d, [{ title: '听海' }, { title: '海阔天空' }, { title: '夜曲' }]);
  assert.equal(r.playing, true);
  assert.deepEqual(d.sent['mac-play'].tracks.map((t) => t.title), ['海闊天空']);
  assert.equal(r.unclear.length, 1);
  assert.equal(r.missing.length, 1);
});

test('tracks arrive as an array, a page-style {tracks}, one object or a file name', () => {
  assert.equal(parseTracks('[{"artist":"a","title":"b"}]').length, 1);
  assert.equal(parseTracks('{"tracks":[{"file":"x"},{"file":"y"}]}').length, 2);
  assert.deepEqual(parseTracks('{"artist":"a","title":"b"}'), [{ artist: 'a', title: 'b' }]);
  assert.deepEqual(parseTracks('A - B.mp3'), ['A - B.mp3']);
  assert.throws(() => parseTracks('{{tracks}}'), /missing tracks/);
  assert.throws(() => parseTracks(''), /missing tracks/);
});

test('only an answer to this ask counts, and only `playing` is playing', () => {
  assert.equal(resultOf({ nonce: 'old', state: 'playing' }, 'new'), null, 'a retained answer to an earlier ask');
  assert.equal(resultOf(null, 'n'), null);
  assert.equal(resultOf({ nonce: 'n', state: 'playing', track: { title: 't' } }, 'n').playing, true);
  for (const state of ['blocked', 'failed', 'weird']) {
    const r = resultOf({ nonce: 'n', state, error: 'x' }, 'n');
    assert.equal(r.playing, false);
    assert.equal(r.ok, false);
    assert.ok(r.error);
  }
  assert.equal(resultOf({ nonce: 'n', state: 'stopped' }, 'n').stopped, true);
});

/// A topic door with a page behind it: `page(ask)` returns its reply, or null for no page.
function door(page) {
  const box = {};
  return {
    sent: box,
    io: {
      async launch() { box.launched = (box.launched || 0) + 1; },
      async publish(op, payload) { box[op] = payload; const r = page(payload); if (r) box['mac-playing'] = { nonce: payload.nonce, ...r }; },
      async latest(op) { return box[op] ?? null; },
    },
  };
}

test('a page that starts the song: playing, with the track it reports', async () => {
  const d = door(() => ({ state: 'playing', track: { artist: '周杰伦', title: '以父之名' } }));
  const r = await main(['play', '[{"artist":"周杰伦","title":"以父之名"}]'], { io: d.io, lib: LIB, exists: onDisk, wait: 1000 });
  assert.equal(r.playing, true);
  assert.equal(r.track.title, '以父之名');
  const sent = d.sent['mac-play'];
  assert.equal(sent.action, 'play');
  assert.equal(sent.tracks[0].file, '/m/周杰伦 - 以父之名.mp3');
  assert.ok(sent.deadline > sent.at, 'the ask carries its deadline, so a late page leaves it');
  assert.equal(d.sent.launched, 1, 'DJ is brought up in the app before the ask');
});

test('no page answering: an honest failure after the wait, never "playing"', async () => {
  const d = door(() => null);
  d.io.latest = async () => ({ nonce: 'an-earlier-ask', state: 'playing' }); // stale retained answer
  const t0 = Date.now();
  const r = await ask({ action: 'play', tracks: [] }, { io: d.io, wait: 600 });
  assert.equal(r.playing, false);
  assert.equal(r.error, NO_PAGE);
  assert.ok(Date.now() - t0 >= 550);
});

test('a song not in the library never reaches the page', async () => {
  const d = door(() => { throw new Error('should not be asked'); });
  const r = await main(['play', '[{"artist":"Nobody","title":"Nothing"}]'], { io: d.io, lib: LIB, exists: onDisk, wait: 300 });
  assert.equal(r.playing, false);
  assert.deepEqual(r.missing, ['Nobody - Nothing: not in the library']);
  assert.equal(d.sent['mac-play'], undefined);
});

test('the engine unreachable says so', async () => {
  const io = { launch: async () => { throw new Error('fetch failed'); }, publish: async () => { throw new Error('ECONNREFUSED'); }, latest: async () => null };
  const r = await ask({ action: 'stop' }, { io, wait: 300 });
  assert.match(r.error, /Could not reach Linggen/);
});

test('stop: the page answers stopped', async () => {
  const d = door((a) => (a.action === 'stop' ? { state: 'stopped', was_playing: true } : null));
  const r = await main(['stop'], { io: d.io, wait: 1000 });
  assert.deepEqual({ ok: r.ok, stopped: r.stopped, was: r.was_playing }, { ok: true, stopped: true, was: true });
});

test('a launch the engine refuses still lets the page answer', async () => {
  const d = door(() => ({ state: 'playing', track: { title: 't' } }));
  d.io.launch = async () => { throw new Error('launch HTTP 404'); };
  const r = await ask({ action: 'play', tracks: [] }, { io: d.io, wait: 1000 });
  assert.equal(r.playing, true);
});
