// data-root.js — where CFO's data and quest file live. An app's data path is
// decided in one place: this file. Every other script (node, shell, perl) and
// both pages ask here — or, for sh and perl, read the same two environment
// values once at their top (latest.sh, phone-sync.sh, market.pl).
//
// The engine sets the values for EVERY account, the home account included (for
// which they name today's places): what tells the home account apart is that the
// data folder is the skill's own data/. Its config.json (currency, goals, rules from
// before the register, the watched folder) stays beside the skill folder, where it
// has always been; any other account's is in its data folder.
//
// The engine names the paths for the account being served:
//   LINGGEN_APP_DATA   the data folder   (else <skill folder>/data)
//   LINGGEN_QUESTS_DIR the quests folder (else ~/.linggen/quests)
// Empty counts as unset. A page cannot read the environment: it builds shell
// commands, so it gets the same rule as a shell expression (DATA_SHELL,
// QUEST_FILE_SHELL) that the shell resolves when the command runs.
//
// Plain ES module with no node imports, so the pages can load it too.

const env = () => (typeof process !== 'undefined' && process.env) || {};

/// The folder this skill is installed in: SKILL_DIR, else the one above scripts/.
export const skillDir = (e = env()) =>
  e.SKILL_DIR || decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/\/$/, '');

/// The data folder, as a path (node side).
export const dataDir = (e = env()) => e.LINGGEN_APP_DATA || `${skillDir(e)}/data`;

const bare = (dir) => dir.replace(/\/+$/, '');

/// The folder config.json is in, as a path (node side).
export const configDir = (e = env()) =>
  (bare(dataDir(e)) === `${bare(skillDir(e))}/data` ? bare(skillDir(e)) : bare(dataDir(e)));

/// The quests folder, as a path (node side).
export const questsDir = (e = env()) => e.LINGGEN_QUESTS_DIR || `${e.HOME || ''}/.linggen/quests`;

/// The same answers as shell text, `$HOME` and the env values left for the shell to expand
/// (put each inside double quotes).
export const DATA_SHELL = '${LINGGEN_APP_DATA:-$HOME/.linggen/skills/cfo/data}';
export const QUESTS_SHELL = '${LINGGEN_QUESTS_DIR:-$HOME/.linggen/quests}';
export const CONFIG_SHELL =
  '$(S="$HOME/.linggen/skills/cfo"; D="${LINGGEN_APP_DATA:-$S/data}"; D="${D%/}"; ' + // the same rule as configDir
  '[ "$D" = "$S/data" ] && D="$S"; printf %s "$D")/config.json';
