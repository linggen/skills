// rules.js — the page's one door to the game. It never writes a file: every
// read and every write is a verb on rules.mjs, the same writer Ling's tools
// use, so the scene and the chat can never disagree.

/// A scratch save for live checks (`?save=test`): every verb carries
/// `--save=<name>` and the rules play data/saves/<name>/ — never the player's
/// own save. Its chat is bound to that save too (SKILL.md session-params): Ling's and 银月's tools
/// there carry `--save={{session.save}}`, so they play the same files (lingjing.js).
export const SCRATCH = (() => {
  try {
    const name = new URLSearchParams(globalThis.location?.search ?? '').get('save');
    return name && /^[a-z0-9][a-z0-9_-]{0,31}$/i.test(name) ? name : null;
  } catch {
    return null;
  }
})();
/// The flags a verb is sent with: its own, then the scratch save's.
export const flagsOf = (args, scratch = SCRATCH) => [...Object.entries(args).map(([k, v]) => `--${k}=${v}`), ...(scratch ? [`--save=${scratch}`] : [])];

/// One verb: `verb('win', { id: 'yunlong-nianyao' })`. Prints one JSON object;
/// a refusal comes back as `{ok: false, refused}` rather than a throw. Runs
/// through the skill's declared page tool (`Verb` in SKILL.md): the engine
/// knows what may run, one move at a time.
export async function verb(name, args = {}) {
  const flags = flagsOf(args);
  const res = await fetch('/api/skills/lingjing/tools/Verb', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verb: name, flags }),
  });
  if (!res.ok) throw new Error((await res.text().catch(() => '')) || `${name} ${res.status}`);
  const out = await res.json();
  const line = (out.stdout || '').trim().split('\n').pop();
  try {
    return JSON.parse(line);
  } catch {
    throw new Error(line || out.stderr || `${name} said nothing`);
  }
}

/// A Look that ran and answered `{ok: false}` — no game came back. Thrown
/// before the page takes it for the game.
export class LookFailed extends Error {
  constructor(out) {
    super(out?.error || out?.refused || 'look failed');
    this.name = 'LookFailed';
    this.refused = out?.refused ?? null;
  }
}

/// A Look the rules refused because the save is from newer rules (rules/newer.mjs): the page's calm screen, not a retry word.
export const newerSave = (e) => e?.name === 'LookFailed' && e.refused === 'newer-save';

/// What the page says when a Look ran and failed, from the engine's JS
/// runtime (`/api/runtime/js`): still being fetched, a fetch that failed, or
/// neither — the game itself is not answering. A missing runtime starts a fetch.
export function runtimeWord(status) {
  if (status?.state === 'preparing' || status?.state === 'missing') return 'preparing';
  if (status?.state === 'failed') return 'runtimeFailed';
  return 'offline';
}
export async function runtimeState() {
  const res = await fetch('/api/runtime/js', { method: 'POST' }).catch(() => null);
  return res?.ok ? res.json().catch(() => null) : null;
}

/// The folder a world's pictures and tables are in, off Look's `world` (`{ world: … }`): a made world is its base's files
/// with a few of its own laid over, so its cards, people and things are its BASE's. The one place that says so — what is
/// a made world's own (its map, a creature it brought) names its folder itself (`world.dir`, a creature's `dir`).
export const worldDir = (look) => (look?.world?.made ? `worlds/${look.world.base}` : look?.world?.dir ?? 'worlds/jiuding');

/// A world's folder, relative to the page: art and content live there.
/// `dir`: worldDir's answer, or Look's `world.dir` for a made world's own files
/// (`data/worlds/<id>`).
export const worldPath = (dir, file) => `../${dir.split('/').map(encodeURIComponent).join('/')}/${file}`;

/// A world's content file, read straight off the skill folder the engine
/// serves.
export async function content(dir, file) {
  const res = await fetch(worldPath(dir, file));
  if (!res.ok) throw new Error(`${dir}/${file} ${res.status}`);
  return res.json();
}
