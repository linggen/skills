// tests/played.mjs — the scenes and tasks as the game plays them, for a test that once read the files: a story board's wiring
// (a scene's boards, offers, exits' waits and refusals, its text's breaks, a task's game and deal.lv) is placed at load from
// worlds/jiuding/levels.json (content.mjs placeStory), so the files no longer hold it. One load a test process.
import { loadContent } from '../scripts/content.mjs';

let content = null;
export const played = () => (content ??= loadContent());
/** A scene as played, by id. */
export const playedScene = (id) => Object.values(played().chapters).find((ch) => ch.scenes[id])?.scenes[id] ?? null;
/** The tasks of one file (worlds/jiuding/tasks/<file>), as played, in the file's order. */
export function playedTasks(rawTasks) {
  const byId = new Map(played().tasks.tasks.map((t) => [t.id, t]));
  return rawTasks.map((t) => byId.get(t.id) ?? t);
}
