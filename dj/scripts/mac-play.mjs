// mac-play.mjs — play on the Mac through the DJ page in the Linggen app. Backs
// the PlayInApp and StopInApp tools: a play asked for from the phone (or any
// handoff) sounds where the user can see it and stop it — the app's DJ page,
// with its lyrics, cover and controls — never a headless process.
//
//   play <tracks>   find the songs in library.json, ask the page, wait for its answer
//   stop            ask the page to stop, wait for its answer
//
// First the engine brings DJ up (POST /api/apps/launch: the Linggen window
// shows with the DJ tab in front). The ask goes up on the retained
// `dj`/`mac-play` topic with a nonce and a deadline; the page (mac-play.js) answers on `dj`/`mac-playing` with what its
// <audio> really did. "playing" is the page's word, never this script's hope:
// no answer by the deadline is a plain failure, and the page ignores an ask
// whose deadline has passed, so a late page never plays what was reported failed.
//
// LINGGEN_PORT picks the engine (9527); DJ_MAC_PLAY_WAIT_MS the wait (20 s:
// a page opened by the launch boots its library before it can play).
// Runs under bun or node (run-js.sh picks). Prints one JSON line.

import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { resolveTracks } from './store.js';
import { readJson, LIB } from './io.mjs';
import { doorIsOurs } from './mac-door.mjs';

const WAIT_MS = Number(process.env.DJ_MAC_PLAY_WAIT_MS) || 20_000;
const POLL_MS = 250;
const BASE = `http://127.0.0.1:${process.env.LINGGEN_PORT || 9527}`;
const PY = process.env.LINGGEN_PY || 'python3';
const MATCHER = fileURLToPath(new URL('./cjk_fold.py', import.meta.url));
const placeholder = (s) => /^\{\{.*\}\}$/.test(String(s ?? '').trim());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const NO_PAGE =
  'The DJ page in the Linggen app did not come up or answer — Linggen may be closed. Nothing is playing; ask them to open Linggen and try again.';

const NOT_CLEAR = 'Nothing is playing: it is not clear which song is meant. Ask them which of the songs in `unclear`.';
const NOT_HERE = 'Nothing is playing: that song is not in the library on this Mac.';

/// The page in the app plays the library of the account signed in on this Mac, and no other.
export const NOT_THIS_ACCOUNT =
  'The Linggen app on this Mac is signed in to another account, so it cannot play this library. Nothing is playing.';

// ── resolving what to play ───────────────────────────────────────────────────

/// Which row each asked name means, by the one matcher (cjk_fold.py `pick`):
/// per name { hit } (a row's index) or { maybe } (the few it could be).
function pickRows(tracks, wants) {
  if (!wants.length) return [];
  const rows = tracks.map(({ artist, title, requested_title, file }) => ({ artist, title, requested_title, file }));
  const r = spawnSync(PY, [MATCHER, 'pick'], {
    input: JSON.stringify({ tracks: rows, wants }), encoding: 'utf8', timeout: 10_000, maxBuffer: 1 << 26,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  });
  if (r.status !== 0) throw new Error(`Could not look the song up (${String(r.error?.message || r.stderr || 'python3 failed').trim().split('\n').pop()}).`);
  return JSON.parse(r.stdout);
}

const nameOf = (t) => [t.artist, t.title].filter(Boolean).join(' - ');

/// The asked-for songs as library rows that exist on disk, in the order asked;
/// the names that could be more than one song, with a few it could be; and the
/// names of nothing playable. A row's own name (a `file`, artist + title) is
/// that row; any other name is what a person said, and the matcher answers.
export function resolveQueue(lib, wanted, exists = fs.existsSync) {
  const tracks = lib.tracks.filter((t) => t.file);
  const asked = wanted.map((w) => {
    const o = w && typeof w === 'object' ? w : { file: String(w ?? ''), title: String(w ?? '') };
    const id = `${String(o.artist || '').trim()}|${String(o.title || '').trim()}`;
    const [row] = resolveTracks(lib, [o.file ? String(o.file) : id]).hits;
    return { row, label: nameOf(o) || o.file || '?', want: { artist: String(o.artist || ''), title: String(o.title || '') } };
  });
  const loose = asked.filter((a) => !a.row);
  pickRows(tracks, loose.map((a) => a.want)).forEach(({ hit, maybe }, i) => {
    loose[i].row = tracks[hit];
    loose[i].maybe = (maybe || []).map((at) => nameOf(tracks[at]));
  });

  const queue = [];
  const unclear = [];
  const missing = [];
  for (const { row, maybe, label } of asked) {
    if (row && exists(row.file)) queue.push({ artist: row.artist || '', title: row.title || '', file: row.file });
    else if (row) missing.push(`${label}: file is missing on disk`);
    else if (maybe.length) unclear.push({ asked: label, songs: maybe });
    else missing.push(`${label}: not in the library`);
  }
  return { queue, unclear, missing };
}

export function parseTracks(raw) {
  const s = String(raw ?? '').trim();
  if (!s || placeholder(s)) throw new Error('missing tracks');
  let v;
  try { v = JSON.parse(s); } catch { v = s; } // a bare file name
  if (v && !Array.isArray(v) && typeof v === 'object' && Array.isArray(v.tracks)) v = v.tracks;
  const list = Array.isArray(v) ? v : [v];
  if (!list.length) throw new Error('tracks must name at least one song');
  return list;
}

// ── the page's answer ────────────────────────────────────────────────────────

/// What the tool returns for the page's reply to this ask (null: not yet).
export function resultOf(reply, nonce) {
  if (!reply || reply.nonce !== nonce) return null;
  switch (reply.state) {
    case 'playing': return { ok: true, playing: true, track: reply.track, count: reply.count };
    case 'stopped': return { ok: true, playing: false, stopped: true, was_playing: !!reply.was_playing };
    case 'blocked': return { ok: false, playing: false, error: 'The app refused to start sound without a tap; the DJ page shows "Tap to play".' };
    default: return { ok: false, playing: false, error: `The DJ page could not play it: ${reply.error || reply.state}` };
  }
}

/// The engine's topic door, over loopback. Injected in tests.
export const http = {
  ours: () => doorIsOurs('dj'),
  /// Bring DJ's page up in the app (tab in front, window shown).
  async launch() {
    const r = await fetch(`${BASE}/api/apps/launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skill: 'dj' }),
    });
    if (!r.ok) throw new Error(`launch HTTP ${r.status}`);
  },
  async publish(op, payload) {
    const r = await fetch(`${BASE}/api/topic/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'dj', op, payload, retain: true }),
    });
    if (!r.ok) throw new Error(`publish HTTP ${r.status}`);
  },
  async latest(op) {
    const r = await fetch(`${BASE}/api/topic/latest?topic=dj&op=${op}`);
    return r.ok ? (await r.json()).payload : null;
  },
};

/// Send one ask to the page and wait for its answer to that ask, by nonce —
/// a retained answer from an earlier ask never counts.
export async function ask(body, { io = http, wait = WAIT_MS, now = Date.now } = {}) {
  if (!(await (io.ours ?? (() => true))())) return { ok: false, playing: false, error: NOT_THIS_ACCOUNT };
  const nonce = crypto.randomUUID();
  const deadline = now() + wait;
  try {
    // A launch that no window hears is not an error here: the page's answer
    // (or its silence) is what counts. Only an engine we cannot reach is.
    if (body.action === 'play') await io.launch?.().catch((e) => { if (/fetch failed|ECONNREFUSED/.test(String(e?.message || e))) throw e; });
    await io.publish('mac-play', { ...body, nonce, at: now(), deadline });
  } catch (e) {
    return { ok: false, playing: false, error: `Could not reach Linggen on this Mac (${e.message || e}).` };
  }
  while (now() < deadline) {
    const got = resultOf(await io.latest('mac-playing').catch(() => null), nonce);
    if (got) return got;
    await sleep(POLL_MS);
  }
  return { ok: false, playing: false, error: NO_PAGE };
}

export async function main(argv, opts = {}) {
  const [verb, arg] = argv;
  if (verb === 'stop') return ask({ action: 'stop' }, opts);
  if (verb !== 'play') return { ok: false, error: `unknown verb ${verb ?? ''}; use play or stop` };
  let wanted;
  try { wanted = parseTracks(arg); } catch (e) { return { ok: false, playing: false, error: e.message }; }
  const lib = opts.lib ?? readJson(LIB, { tracks: [] });
  const { queue, unclear, missing } = resolveQueue(lib, wanted, opts.exists);
  const left = { ...(unclear.length ? { unclear } : {}), ...(missing.length ? { missing } : {}) };
  if (!queue.length) return { ok: false, playing: false, error: unclear.length ? NOT_CLEAR : NOT_HERE, ...left };
  return { ...await ask({ action: 'play', tracks: queue }, opts), ...left };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  main(process.argv.slice(2))
    .then((r) => console.log(JSON.stringify(r)))
    .catch((e) => console.log(JSON.stringify({ ok: false, playing: false, error: String(e?.message || e) })));
}
