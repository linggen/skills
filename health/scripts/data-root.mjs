// data-root.mjs — where Health's data, config and quest file live. An app's data path is decided in
// one place: this file.
//
// The engine names the paths for the account being served (LINGGEN_APP_DATA, LINGGEN_QUESTS_DIR), the
// home account included, for which they are today's places: what tells the home account apart is that
// the data folder is the skill's own data/. Its config.json stays beside the skill folder, where it has
// always been; any other account's is in its data folder.
import path from 'node:path';

export const skillDir = (env = process.env) => env.HEALTH_DIR || path.join(env.HOME || '', '.linggen', 'skills', 'health');
const legacyData = env => path.join(skillDir(env), 'data');
export const dataDir = (env = process.env) => env.LINGGEN_APP_DATA || legacyData(env);
/// Whether this is the home account's place: the skill's own data folder.
export const isHome = (env = process.env) => path.resolve(dataDir(env)) === path.resolve(legacyData(env));
export const configFile = (env = process.env) => path.join(isHome(env) ? skillDir(env) : dataDir(env), 'config.json');
export const questsDir = (env = process.env) => env.LINGGEN_QUESTS_DIR || env.HEALTH_QUESTS ||
  (env.HEALTH_DIR ? path.join(legacyData(env), 'quests') : path.join(env.HOME || '', '.linggen/quests'));
