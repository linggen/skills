import { t as tr } from './strings.js';
import { RESOLVE_SHELL, SERVED_DIR } from './data-root.js';
import { pageAccount } from './page-account.js';
// bash.js — the one path the DJ pages use to touch the machine: /api/bash.
// These are USER actions (the user clicked something), so they're ungated.
//
// Quoting rule: anything derived from a name — a song, a path, a title — goes
// through sq(). Only fixed paths built from the DJ_DIR / SCRIPTS constants sit
// in double quotes, because they carry a literal $HOME the shell must expand.

export const DJ_DIR = '$HOME/.linggen/skills/dj';
export const SCRIPTS = `${DJ_DIR}/scripts`;
export const PY = '"${LINGGEN_PY:-python3}"';

/// One shell command, as the account this page was opened for (page-account.js).
export const { runBash } = pageAccount('dj');

// Single-quote a value for safe interpolation into a bash command.
export const sq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/// The last line of a command's output, parsed.
export const lastJson = (out) => {
  const line = String(out || '').trim().split('\n').filter(Boolean).pop() || '{}';
  try { return JSON.parse(line); } catch { return { ok: false, error: line }; }
};

// Run a library mutation through actions.mjs — the ONE writer. The same verbs
// back the agent's SKILL.md tools.
// A refusal is a fact ({ unavailable, reason } — reach.mjs); the page shows
// it as a plain status line, keyed by the reason.
const REFUSED = {
  youtube_unreachable: tr('dj.downloadsUnavailableYoutubeIs'),
};

export async function runAction(verb, ...args) {
  const cmd = `bash "${SCRIPTS}/run-js.sh" "${SCRIPTS}/actions.mjs" ${verb} ${args.map(sq).join(' ')}`;
  const r = lastJson(await runBash(cmd, { timeoutMs: 30000 }));
  if (!r.ok) {
    const e = new Error(r.error || REFUSED[r.reason] || r.reason || 'action failed');
    e.fact = r;
    throw e;
  }
  return r;
}

/// A python script from this skill, with its args single-quoted.
export async function runPy(script, args, timeoutMs) {
  return lastJson(await runBash(`${PY} "${SCRIPTS}/${script}" ${args.map(sq).join(' ')}`, { timeoutMs }));
}

// The real home dir, resolved once, so a config path like "~/Music" becomes
// an absolute path that is safe to single-quote.
let _home = null;
export async function home() {
  if (_home === null) _home = (await runBash('printf %s "$HOME"')).trim();
  return _home;
}

// Where the data folder, library.json, config.json and the music folder are for
// this account, asked of the shell once (data-root.js decides; a page cannot read
// the environment). `home`: the home account's places, the skill folder's own.
let _dataPaths = null;
export async function dataPaths() {
  if (_dataPaths === null) {
    const [data, library, skill, config, sync] = (await runBash(RESOLVE_SHELL)).split('\n');
    _dataPaths = { data, library, config, sync, home: data === `${skill}/data`, served: `${data}/${SERVED_DIR}` };
  }
  return _dataPaths;
}

/// The URL of a file this page put in the served folder (`dataPaths().served`).
export const servedUrl = (name) => `/apps/dj/data/${SERVED_DIR}/${encodeURIComponent(name)}`;

/// What older versions kept beside the scripts (covers, a song being played) is made again in the
/// served folder; a song put there over an hour ago (its ctime: a link keeps the song's own mtime)
/// belongs to no live player.
export async function sweepServed() {
  const { served, home: isHome } = await dataPaths();
  const old = `"${SCRIPTS}"`;
  await runBash(
    `find ${sq(served)} -maxdepth 1 -name 'playing-*' -cmin +60 -delete 2>/dev/null` +
    (isHome ? `; rm -rf ${old}/.thumbs; find ${old} -maxdepth 1 -name '.nowplaying-*' -cmin +60 -delete` : '') + '; true',
  );
}

export async function resolvePath(p) {
  const h = await home();
  return String(p).replace(/^~(?=\/|$)/, h).replace(/^\$HOME(?=\/|$)/, h);
}

// Write UTF-8 text to an absolute path, base64-routed so titles in any
// language and any quoting survive intact.
export async function writeFile(path, content) {
  const b64 = btoa(unescape(encodeURIComponent(content)));
  const p = sq(await resolvePath(path));
  await runBash(`mkdir -p "$(dirname ${p})" && printf %s ${sq(b64)} | openssl base64 -A -d > ${p}`);
}

/// Which of these paths exist, in one round trip.
export async function filesOnDisk(paths) {
  const list = [...new Set((paths || []).filter(Boolean))];
  if (!list.length) return new Set();
  const out = await runBash(`for p in ${list.map(sq).join(' ')}; do [ -f "$p" ] && printf '%s\\n' "$p"; done; true`)
    .catch(() => '');
  return new Set(String(out).split('\n').filter(Boolean));
}

/// Put a file in the served folder as `name` and answer its URL: a hard link when it is the same
/// volume (instant, no copy of a whole song), a copy when it isn't.
export async function serveFile(src, name) {
  const { served } = await dataPaths();
  const dst = sq(`${served}/${name}`);
  await runBash(`mkdir -p ${sq(served)} && { ln -f ${sq(src)} ${dst} 2>/dev/null || cp ${sq(src)} ${dst}; }`);
  return `${servedUrl(name)}?t=${Date.now()}`;
}

/// Take a served file away again.
export const unserveFile = async (name) => runBash(`rm -f ${sq(`${(await dataPaths()).served}/${name}`)}`);

/// The ffmpeg this machine has — the same search bin-setup.sh makes, since
/// the daemon's PATH is minimal when launched from the app.
export const FFMPEG_SH =
  'FF=""; for f in "$(command -v ffmpeg 2>/dev/null)" "$HOME/.linggen/bin/ffmpeg" /opt/homebrew/bin/ffmpeg /usr/local/bin/ffmpeg; ' +
  'do if [ -n "$f" ] && [ -x "$f" ]; then FF="$f"; break; fi; done';

/// A quest fact (quest.mjs): `dj-listen`, `dj-pick`, or `due` (no stamp — every
/// row's due brought up to date). Silent: a failure never fails the play.
export function noteQuest(id) {
  return runBash(`bash "${SCRIPTS}/run-js.sh" "${SCRIPTS}/quest.mjs" ${sq(id)}`, { timeoutMs: 15000 }).catch(() => {});
}

/// The agent named these songs (a set it proposed, a song it played): kept for dj-pick (quest.mjs `pick`). Silent.
export function notePicks(tracks) {
  const keys = (tracks || []).map((t) => `${t?.artist ?? ''}|${t?.title ?? ''}`).filter((k) => k !== '|');
  if (!keys.length) return Promise.resolve();
  return runBash(`bash "${SCRIPTS}/run-js.sh" "${SCRIPTS}/quest.mjs" pick ${keys.map(sq).join(' ')}`, { timeoutMs: 15000 }).catch(() => {});
}

/// A song started playing here: dj-pick when the agent named it lately (quest.mjs `played`) — its row's key and the
/// title it was asked for, as library.js ownedRow matches them. Silent: a failure never fails the play.
export function notePlayed(t) {
  const keys = [t?.id, `${t?.artist ?? ''}|${t?.title ?? ''}`, t?.requested_title ? `${t.artist ?? ''}|${t.requested_title}` : null]
    .filter((k) => k && k !== '|');
  if (!keys.length) return Promise.resolve();
  // …and DJ's line in the world block learns the song (world.mjs `played`, the Mac player's last play).
  const world = t?.title ? `; bash "${SCRIPTS}/run-js.sh" "${SCRIPTS}/world.mjs" played ${sq(t.artist ?? '')} ${sq(t.title)}` : '';
  return runBash(`bash "${SCRIPTS}/run-js.sh" "${SCRIPTS}/quest.mjs" played ${keys.map(sq).join(' ')}${world}`, { timeoutMs: 15000 }).catch(() => {});
}
