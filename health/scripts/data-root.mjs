// An app's data path is decided in one place.
import path from 'node:path';

export const skillDir = (env = process.env) => env.HEALTH_DIR || path.join(env.HOME || '', '.linggen', 'skills', 'health');
const legacyData = env => path.join(skillDir(env), 'data');
export const dataDir = (env = process.env) => env.LINGGEN_APP_DATA || legacyData(env);
export const questsDir = (env = process.env) => env.LINGGEN_QUESTS_DIR || env.HEALTH_QUESTS ||
  (env.HEALTH_DIR ? path.join(legacyData(env), 'quests') : path.join(env.HOME || '', '.linggen/quests'));
