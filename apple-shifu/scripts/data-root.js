// data-root.js — where Apple Shifu's data and quest file live. An app's data
// path is decided in one place: this file. Every page asks here; the shell and
// Python scripts read the same environment values once at their top, each such
// line marked "data-root.js" (quest.sh, layout.sh, check.py, clearables.sh,
// scan-disk.sh, media/*).
//
// The engine names the paths for the account being served:
//   LINGGEN_APP_DATA    the data folder   (else ~/.linggen/skills/apple-shifu/data)
//   LINGGEN_QUESTS_DIR  the quests folder (else ~/.linggen/quests)
// Empty counts as unset. Apple Shifu has no sync folder: it declares no `sync:`,
// so LINGGEN_SYNC_DIR means nothing here. What it inspects on the Mac itself
// (disk, Photos library, ~/Pictures, system folders) is the Mac's, not the app's data.
//
// A page cannot read the environment: it builds shell commands, so it gets the
// same rule as a shell expression (DATA_SHELL) that the shell resolves when the
// command runs. Put it inside double quotes, never through shellEsc.
//
// The app declares no `data: per-account`: it shows and cleans this Mac itself, so it is the home
// account's alone (the engine's doc/skill-spec.md § Data per account). Its pages name the app on every
// `/api/bash` command (`skill_name`), so the engine holds them to that account and tells them the values
// above; tests/page-account.test.mjs at the repo root holds this.
//
// Plain ES module with no node imports, so the pages can load it too.

const env = () => (typeof process !== 'undefined' && process.env) || {};
const given = (v) => (typeof v === 'string' && v !== '' ? v : '');

/// The data folder, as a path (node side).
export const dataDir = (e = env()) => given(e.LINGGEN_APP_DATA) || `${e.HOME || ''}/.linggen/skills/apple-shifu/data`;

/// The quests folder, as a path (node side).
export const questsDir = (e = env()) => given(e.LINGGEN_QUESTS_DIR) || `${e.HOME || ''}/.linggen/quests`;

/// The same data answer as shell text, `$HOME` and the env value left for the shell to expand.
export const DATA_SHELL = '${LINGGEN_APP_DATA:-$HOME/.linggen/skills/apple-shifu/data}';
