// data-root.mjs — where Lingjing's data and quest files live. An app's data path is decided in one
// place: this file. Every other script (the rules, the quest door, the tools, the shell helper) asks
// here — or, for book.sh, reads the same environment value once at its top. A page never needs it:
// it reaches the data by the relative URL `data/…` (the engine maps `/apps/lingjing/data/*` to the
// account being served) or by the game's own verbs.
//
// The engine names the paths for the account being served, on every command it runs for the app:
//   LINGGEN_APP_DATA    the account's data folder   (else <skill folder>/data)
//   LINGGEN_QUESTS_DIR  the account's quests folder (else ~/.linggen/quests)
// Empty counts as unset. The home account is given its own legacy places as these values, so a value being set
// never means "another account": paths are compared, not the presence of a value.
// The game keeps no sync folder (LINGGEN_SYNC_DIR is not read): its cloud save is the engine's own door.
//
// WHICH WINS.
//   - LINGJING_DATA / LINGJING_QUESTS (the tests', the play bot's and the phone's sandbox) win over
//     them, for the account's save and for the quests alike;
//   - a named scratch save (LINGJING_SAVE) is a folder of its own inside the data folder,
//     `saves/<name>/`, with its own clock, language and menu folder: a live check never touches the
//     player's save, and it stays its account's (the engine reads it there too, SKILL.md
//     `absent_until.session_file`).
// What follows the account: the player's own save and its save slots, the play log, the analytics,
// the world line, the reader store, and the worlds the player made (with their pictures).
//
// No imports from the game: content.mjs, quest.mjs and rules/files.mjs all import this file.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skillFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/* A value the engine (or a test) set: empty counts as not set. */
const given = (v) => (typeof v === 'string' && v !== '' ? v : null);
const home = (env) => env.HOME || os.homedir();

/// The folder this skill is installed in (its code, worlds, story).
export const skillDir = () => skillFolder;

/// A scratch save's name: one plain word.
export const SAVE_NAME = /^[a-z0-9][a-z0-9_-]{0,31}$/i;
/// The scratch save in play (`--save=test`, the page's `?save=test`), or null on the player's own.
export const scratchName = (env = process.env) => (SAVE_NAME.test(env.LINGJING_SAVE ?? '') ? env.LINGJING_SAVE : null);

/// The data folder of the account being served: the sandbox, else LINGGEN_APP_DATA, else today's.
export const dataDir = (env = process.env) => env.LINGJING_DATA || given(env.LINGGEN_APP_DATA) || path.join(skillFolder, 'data');
/// One scratch save's folder.
export const scratchDir = (name, env = process.env) => path.join(dataDir(env), 'saves', name);

/// True when the data folder is some other place than the skill's own `data/` (the engine names the values for
/// EVERY account, the home account's too — then they equal today's places and nothing here changes). Used where the
/// game would otherwise read a legacy copy: another account's folder is never filled from the skill's own.
export const dataIsElsewhere = (env = process.env) => given(env.LINGGEN_APP_DATA) !== null && path.resolve(env.LINGGEN_APP_DATA) !== path.resolve(skillFolder, 'data');

/// The account's quests folder: the sandbox's, else LINGGEN_QUESTS_DIR, else ~/.linggen/quests.
export const questsDir = (env = process.env) => given(env.LINGJING_QUESTS) || given(env.LINGGEN_QUESTS_DIR) || path.join(home(env), '.linggen', 'quests');
const scratchQuests = (env) => (scratchName(env) ? path.join(scratchDir(scratchName(env), env), 'quests') : null);
/// Where the apps' menus are READ: the sandbox's, else a scratch save's own menu folder if it has one (a
/// live check's fixture), else the account's.
export const questsReadDir = (env = process.env) => {
  const own = scratchQuests(env);
  return given(env.LINGJING_QUESTS) || (own && fs.existsSync(own) ? own : questsDir(env));
};
/// Where the game's own menu may be WRITTEN: the dir the reads use — but a scratch save without a menu
/// folder of its own has none (null): it reads the account's menus, it never writes there.
export const questsWriteDir = (env = process.env) => {
  if (given(env.LINGJING_QUESTS)) return env.LINGJING_QUESTS;
  const own = scratchQuests(env);
  if (!scratchName(env)) return questsDir(env);
  return fs.existsSync(own) ? own : null;
};

/// The path the page serves a file by, under /apps/lingjing/: relative to the skill folder, or `data/…`
/// for a file of the account's data folder kept outside it (the engine maps that URL to the account).
export function servedPath(file, env = process.env) {
  const slash = (p) => p.split(path.sep).join('/');
  const inSkill = path.relative(skillFolder, file);
  if (!inSkill.startsWith('..')) return slash(inSkill);
  const inData = path.relative(dataDir(env), file);
  return inData.startsWith('..') ? slash(inSkill) : `data/${slash(inData)}`;
}

/// The file a verb is given by its page URL, its path or a path under /apps/lingjing/ (the reverse of servedPath): a
/// file the skill ships, or one of the account's data folder — where the engine keeps a picture drawn in the game, the
/// sandbox's game or not. The skill folder's own `data/` is the home account's: for any other it is not looked in.
/// Null when the file is none of these, or not there.
export function ownedFile(raw, env = process.env) {
  const said = String(raw ?? '').trim().replace(/^\/apps\/lingjing\//, '');
  if (!said) return null;
  const account = given(env.LINGGEN_APP_DATA) || path.join(skillFolder, 'data');
  const inData = /^(?:\.\/)*data\/+(.+)$/.exec(said);
  const candidate = path.isAbsolute(said) ? said : inData ? path.join(account, inData[1]) : path.resolve(skillFolder, said);
  if (!fs.existsSync(candidate)) return null;
  const real = fs.realpathSync(candidate);
  const inside = (dir) => fs.existsSync(dir) && real.startsWith(fs.realpathSync(dir) + path.sep);
  if (inside(account) || inside(dataDir(env))) return real;
  return inside(skillFolder) && !inside(path.join(skillFolder, 'data')) ? real : null;
}

/// For a tool run from a checkout that works on the INSTALLED skill: its data folder (the account's when
/// the engine says, else the installed one) and the folder its scratch saves live in.
const installedLegacy = (env) => path.join(home(env), '.linggen/skills/lingjing/data');
export const installedDataDir = (env = process.env) => given(env.LINGGEN_APP_DATA) || installedLegacy(env);
export const installedScratchRoot = (env = process.env) => path.join(installedDataDir(env), 'saves');
