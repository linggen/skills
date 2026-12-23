// One photo is one item, whatever it is made of: a Live Photo's movie, the
// original under an edit, a burst's other shots. The page asks here what an
// item's files are and whether all of them are in the archive.

export const IMAGE_RE = /\.(heic|heif|jpg|jpeg|png|gif|tiff|webp|dng)$/i;
export const VIDEO_RE = /\.(mov|mp4|m4v|avi|3gp)$/i;
const BESIDE_RE = /\.(mov|aae)$/i;

export const isMedia = (name) => IMAGE_RE.test(name) || VIDEO_RE.test(name);
const isWireless = (r) => r.path.startsWith('wireless/');
const stemOf = (p) => p.slice(0, p.lastIndexOf('.')).toLowerCase();

function groupBy(rows, key) {
  const groups = new Map();
  for (const r of rows) {
    const k = key(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return [...groups.values()];
}

/** The picture they know comes first: never a part the phone named, then an
    image before a video before anything else. */
function mainOf(rows, nameOf, isPart) {
  const rank = (r) => (isPart(r) ? 3 : 0)
    + (IMAGE_RE.test(nameOf(r)) ? 0 : VIDEO_RE.test(nameOf(r)) ? 1 : 2);
  return rows.reduce((a, b) => (rank(b) < rank(a) ? b : a));
}

/** The manifest as photos, each with `parts` and the size of all its files. The
    pipeline's twin: media_pipeline.py `photo_items`; tests/fixtures/photo-items.json
    holds the two to one answer. */
export function photoItems(manifestRows) {
  const rows = [...new Map(manifestRows.filter((r) => r.staged).map((r) => [r.path, r])).values()];
  const known = (r) => isMedia(r.staged) || BESIDE_RE.test(r.staged);
  const key = (r) => (isWireless(r) ? r.path.split('#')[0] : known(r) ? stemOf(r.path) : r.path);
  const items = [];
  for (const group of groupBy(rows, key)) {
    const main = mainOf(group, (r) => r.staged, (r) => isWireless(r) && r.path.includes('#'));
    const rest = group.filter((r) => r !== main);
    // Over the cable only a MOV or a recipe is part of a picture; two pictures of one stem are two items.
    const parts = rest.filter((r) => isWireless(main) || BESIDE_RE.test(r.staged));
    items.push([main, parts], ...rest.filter((r) => !parts.includes(r)).map((r) => [r, []]));
  }
  return items.filter(([main]) => isMedia(main.staged)).map(([main, parts]) => ({
    ...main,
    size: [main, ...parts].reduce((s, r) => s + r.size, 0),
    parts: parts.map(({ path, staged, sha256, size }) => ({ path, staged, sha256, size })),
  }));
}

/** Backed up is every file of the photo, never its picture alone. */
export function isArchived(item, archiveShas) {
  return [item, ...(item.parts || [])].every((f) => archiveShas.has(f.sha256));
}

/** The localId of an item the phone sent over Wi-Fi; null for one from the cable. */
export function localIdOf(item) {
  const p = item?.phone_path || '';
  return p.startsWith('wireless/') ? p.slice('wireless/'.length).split('#')[0] : null;
}

/** What the engine adds to a photo's name for a part (server/api/media/photo.rs `tail`). */
const tailOf = (role = 'current') => (['current', 'movie', 'recipe'].includes(role) ? ''
  : role.startsWith('original') ? '-original' : `-${role}`);

/** One folder's archive rows as photos: a photo's files share its name, and two photos
    with one picture share the file. `dests` are all its files, the picture's first. */
export function archiveItems(rows) {
  const key = (r) => {
    const stem = stemOf(r.dest), tail = tailOf(r.role).toLowerCase();
    return tail && stem.endsWith(tail) ? stem.slice(0, -tail.length) : stem;
  };
  const isPart = (r) => (r.role ? r.role !== 'current' : BESIDE_RE.test(r.dest));
  const items = [];
  for (const group of groupBy(rows, key)) {
    const main = mainOf(group, (r) => r.dest, (r) => !!r.role && isPart(r));
    const parts = group.filter((r) => r !== main && isPart(r));
    const alone = group.filter((r) => r !== main && !isPart(r));
    for (const [r, rest] of [[main, parts], ...alone.map((a) => [a, []])]) {
      items.push({
        ...r,
        size: [r, ...rest].reduce((s, f) => s + (f.size || 0), 0),
        dests: [r, ...rest].map((f) => f.dest),
      });
    }
  }
  return items;
}
