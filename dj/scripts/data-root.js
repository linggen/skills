// data-root.js — where DJ's data, quest file and music library live. An app's
// data path is decided in one place: this file. Every other script (node, pages)
// asks here; the shell and Python scripts read the same three environment values
// once at their top (library.sh, fetch.py, install.sh), each line marked.
//
// The engine names the paths for the account being served:
//   LINGGEN_APP_DATA    the data folder (library.json, data/*)  else <skill folder>/data
//   LINGGEN_QUESTS_DIR  the quests folder                       else ~/.linggen/quests
//   LINGGEN_SYNC_DIR    the music library folder               else config library_dir, else ~/Music/DJ
// Empty counts as unset. A page cannot read the environment: it asks the shell
// once (RESOLVE_SHELL) and then builds quoted absolute paths.
//
// Where library.json lives: with LINGGEN_APP_DATA set it is in that folder (the
// library belongs to the account); unset, it stays in the skill folder as ever.
// config.json (bitrate, naming, library_dir) stays in the skill folder.
//
// Plain ES module with no node imports, so the pages can load it too.

const env = () => (typeof process !== 'undefined' && process.env) || {};
const given = (v) => (typeof v === 'string' && v !== '' ? v : '');

/// The folder this skill is installed in (DJ_DIR is a test's own folder).
export const skillDir = (e = env()) => given(e.DJ_DIR) || `${e.HOME || ''}/.linggen/skills/dj`;

/// The data folder.
export const dataDir = (e = env()) => given(e.LINGGEN_APP_DATA) || `${skillDir(e)}/data`;

/// library.json: in the account's data folder when the engine names one, else the skill folder.
export const libraryFile = (e = env()) =>
  `${given(e.LINGGEN_APP_DATA) || skillDir(e)}/library.json`;

/// config.json: the skill folder's.
export const configFile = (e = env()) => `${skillDir(e)}/config.json`;

/// The quests folder. A library kept elsewhere (DJ_DIR — a test) writes beside itself.
export const questsDir = (e = env()) =>
  given(e.LINGGEN_QUESTS_DIR) || given(e.DJ_QUESTS) ||
  (given(e.DJ_DIR) ? `${e.DJ_DIR}/data/quests` : `${e.HOME || ''}/.linggen/quests`);

/// Where the music library is, as the user writes it (`~` allowed).
export const DEFAULT_SYNC_DIR = '~/Music/DJ';

/// The music library folder as an absolute path: the engine's value, else the
/// config's library_dir, else the default.
export const syncDir = (configured, e = env()) => {
  const dir = given(e.LINGGEN_SYNC_DIR) || given(configured) || DEFAULT_SYNC_DIR;
  return dir.startsWith('~') ? `${e.HOME || ''}${dir.slice(1)}` : dir;
};

/// Shell text for a page: prints the data folder, library.json and the skill
/// folder, one per line, as the shell sees them when the command runs.
export const RESOLVE_SHELL =
  'S="$HOME/.linggen/skills/dj"; A="${LINGGEN_APP_DATA:-}"; ' +
  'if [ -n "$A" ]; then printf "%s\\n%s\\n%s\\n" "$A" "$A/library.json" "$S"; ' +
  'else printf "%s\\n%s\\n%s\\n" "$S/data" "$S/library.json" "$S"; fi';
