// data-root.js — where DJ's data, quest file and music library live. An app's
// data path is decided in one place: this file. Every other script (node, pages)
// asks here; the shell and Python scripts read the same three environment values
// once at their top (library.sh, fetch.py, install.sh), each line marked.
//
// The engine names the paths for the account being served:
//   LINGGEN_APP_DATA    the data folder (library.json, data/*)  else <skill folder>/data
//   LINGGEN_QUESTS_DIR  the quests folder                       else ~/.linggen/quests
//   LINGGEN_SYNC_DIR    the music library folder               else ~/Music/DJ
// Empty counts as unset. A page cannot read the environment: it asks the shell
// once (RESOLVE_SHELL) and then builds quoted absolute paths.
//
// The engine sets these values for EVERY account, the home account included (for which
// they name today's places), so "set" never means "another account". What tells them
// apart is the data folder: the skill's own data/ folder is the home account's place.
//   home account       library.json and config.json beside the skill folder, where they
//                      have always been; the music folder is config.json's library_dir
//                      when it names one
//   any other account  both files in its data folder; the music folder is the engine's
//                      value and nothing else (no setting leads to another folder)
// fetch.py, library.sh, install.sh and RESOLVE_SHELL apply the same rule.
//
// Plain ES module with no node imports, so the pages can load it too.

const env = () => (typeof process !== 'undefined' && process.env) || {};
const given = (v) => (typeof v === 'string' && v !== '' ? v : '');

/// The folder this skill is installed in (DJ_DIR is a test's own folder).
export const skillDir = (e = env()) => given(e.DJ_DIR) || `${e.HOME || ''}/.linggen/skills/dj`;

/// The data folder.
export const dataDir = (e = env()) => given(e.LINGGEN_APP_DATA) || `${skillDir(e)}/data`;

const bare = (dir) => dir.replace(/\/+$/, '');

/// Whether the data folder is the skill's own: the home account's place.
const isHome = (e) => bare(dataDir(e)) === `${bare(skillDir(e))}/data`;
const besideData = (name, e) => `${isHome(e) ? bare(skillDir(e)) : bare(dataDir(e))}/${name}`;

/// library.json and config.json: beside the skill folder for the home account, else in the account's data folder.
export const libraryFile = (e = env()) => besideData('library.json', e);
export const configFile = (e = env()) => besideData('config.json', e);

/// The folder under data/ the page plays and shows files from (covers, the song in play): the
/// engine serves `/apps/dj/data/…` from the data folder of the account asking.
export const SERVED_DIR = '.served';

/// The quests folder. A library kept elsewhere (DJ_DIR — a test) writes beside itself.
export const questsDir = (e = env()) =>
  given(e.LINGGEN_QUESTS_DIR) || given(e.DJ_QUESTS) ||
  (given(e.DJ_DIR) ? `${e.DJ_DIR}/data/quests` : `${e.HOME || ''}/.linggen/quests`);

/// Where the music library is, as the user writes it (`~` allowed).
export const DEFAULT_SYNC_DIR = '~/Music/DJ';

/// The music library folder as an absolute path (the rule is at the top). `configured`: config.json's library_dir.
/// An account with a data folder of its own and no value from the engine has its music in `sync` beside that folder.
export const syncDir = (configured, e = env()) => {
  const dir = isHome(e)
    ? given(configured) || given(e.LINGGEN_SYNC_DIR) || DEFAULT_SYNC_DIR
    : given(e.LINGGEN_SYNC_DIR) || `${bare(dataDir(e))}/../sync`;
  return dir.startsWith('~') ? `${e.HOME || ''}${dir.slice(1)}` : dir;
};

/// Shell text for a page: prints the data folder, library.json, the skill folder, config.json
/// and the engine's music folder, one per line, as the shell sees them when the command runs.
export const RESOLVE_SHELL =
  'S="$HOME/.linggen/skills/dj"; A="${LINGGEN_APP_DATA:-$S/data}"; A="${A%/}"; ' +
  'if [ "$A" = "$S/data" ]; then B="$S"; else B="$A"; fi; ' +
  'printf "%s\\n" "$A" "$B/library.json" "$S" "$B/config.json" "${LINGGEN_SYNC_DIR:-}"';
