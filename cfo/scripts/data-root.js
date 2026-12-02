// data-root.js — where CFO's data and quest file live. An app's data path is
// decided in one place: this file. Every other script (node, shell, perl) and
// both pages ask here — or, for sh and perl, read the same two environment
// values once at their top (latest.sh, phone-sync.sh, market.pl).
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

/// The quests folder, as a path (node side).
export const questsDir = (e = env()) => e.LINGGEN_QUESTS_DIR || `${e.HOME || ''}/.linggen/quests`;

/// The same two answers as shell text, `$HOME` and the env values left for the shell to expand.
export const DATA_SHELL = '${LINGGEN_APP_DATA:-$HOME/.linggen/skills/cfo/data}';
export const QUESTS_SHELL = '${LINGGEN_QUESTS_DIR:-$HOME/.linggen/quests}';
