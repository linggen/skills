#!/usr/bin/env node
// tools/phone-board.mjs — the files a board needs to play in the phone app's local webview, and nothing else.
// tools/phone/board-kit.json names them (the host page, the game's own folder, the shared sound kit, the level and
// creature tables, Phaser); the JS they import is found by walking the static imports. The result mirrors the skill's
// own paths, and is written as ONE pack the app ships as a single asset (`board.pack`):
//
//   [u32 big-endian: manifest length][manifest JSON { "/scripts/…": [offset, length] }][file bytes …]   offsets from the end of the manifest
//
// The app serves the pack's files from memory on 127.0.0.1 (in-process, for the webview only: no network leaves the
// phone, and nothing here touches the Mac). Usage: node tools/phone-board.mjs [--game shouqiang] [--out <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildArtPacks } from './art-packs.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(HERE, '..');
const KIT = JSON.parse(fs.readFileSync(path.join(HERE, 'phone/board-kit.json'), 'utf8'));

const rel = (file) => path.relative(SKILL, file).split(path.sep).join('/');
const STATIC_IMPORT = /(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*['"](\.[^'"]+)['"]|(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g;

/** The files a JS file imports statically, relative specifiers resolved. */
export function importsOf(file) {
  const text = fs.readFileSync(file, 'utf8');
  return [...text.matchAll(STATIC_IMPORT)].map((m) => path.resolve(path.dirname(file), m[1] ?? m[2]));
}

/** `file` and everything it imports (statically), as skill-relative paths. */
export function closure(entry, seen = new Set()) {
  const file = path.resolve(SKILL, entry);
  if (seen.has(file)) return seen;
  if (!fs.existsSync(file)) throw new Error(`${entry} is not in the skill`);
  seen.add(file);
  if (/\.(m?js)$/.test(file)) for (const dep of importsOf(file)) closure(rel(dep), seen);
  return seen;
}

const filesUnder = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(path.join(dir, e.name)) : [path.join(dir, e.name)]));

/** A 大场面's paintings: the `'art/…'` strings its module names, under the world. */
export const pieceArt = (module) => [...fs.readFileSync(path.join(SKILL, module), 'utf8').matchAll(/'(art\/[^']+\.webp)'/g)].map((m) => `worlds/jiuding/${m[1]}`);

/** Every card's and every creature's art (the fight room's: a hand grows across the story), as the tables name it. */
export function fightArt() {
  const rows = ['cards.json', 'creatures.json'].flatMap((t) => { const d = JSON.parse(fs.readFileSync(path.join(SKILL, 'worlds/jiuding', t), 'utf8')); return d.cards ?? d.creatures ?? []; });
  return [...new Set(rows.map((r) => r.art).filter((a) => typeof a === 'string' && fs.existsSync(path.join(SKILL, 'worlds/jiuding', a))).map((a) => `worlds/jiuding/${a}`))];
}

/** Every thing's picture as items.json names it, wherever it lies: a thing sold for its card (铁蒺藜, 散火诀玉简, 回气丹)
    wears its card's art under art/cards, which only the fight's pack held — so the phone's shelf and pouch drew it bare
    (Hanli 10-28: 「有的物品有图片有的没有, mac上都有图片」). */
export function itemArt() {
  const rows = JSON.parse(fs.readFileSync(path.join(SKILL, 'worlds/jiuding/items.json'), 'utf8')).items ?? [];
  return [...new Set(rows.map((r) => r.art).filter((a) => typeof a === 'string' && fs.existsSync(path.join(SKILL, 'worlds/jiuding', a))).map((a) => `worlds/jiuding/${a}`))];
}

/** The pictures a game's row keeps in its picture table (games.json `pics`: 拼图's places and errands, rules/board-pics.mjs) —
    a board kit entry whose `pics` names `table` carries them, so a place's 拼图 on the phone is its own painting. */
export function tableArt(game) {
  const rows = JSON.parse(fs.readFileSync(path.join(SKILL, 'worlds/jiuding/games.json'), 'utf8')).games ?? [];
  const table = rows.find((r) => r.id === game && r.pics)?.pics ?? {};
  return [...new Set([...Object.values(table.places ?? {}), ...Object.values(table.errands ?? {})].map((r) => r.src).filter((f) => typeof f === 'string' && fs.existsSync(path.join(SKILL, f))))];
}

/** The 秘境探险 重's paintings (mijing.json `tiers[].backdrop`): the picture a 机关 拼图 room deals (rules/mijing.mjs
    mijingRow `pics`) — a board kit entry with `pics` naming `mijing` carries them, so the phone's 拼图 is never blank. */
export function mijingArt() {
  const file = path.join(SKILL, 'worlds/jiuding/mijing.json');
  if (!fs.existsSync(file)) return [];
  const tiers = JSON.parse(fs.readFileSync(file, 'utf8')).tiers ?? [];
  return [...new Set(tiers.map((t) => t.backdrop).filter((a) => typeof a === 'string' && fs.existsSync(path.join(SKILL, 'worlds/jiuding', a))).map((a) => `worlds/jiuding/${a}`))];
}

/** What the phone's packs leave out, by two rules (never by a list of names):
    - a paint source: anything inside a `src` folder under an `art` folder (art/items-comic/src holds the files the
      finished pictures are cut from; no page loads them, only the finished pictures beside them);
    - an `.ogg` whose `.m4a` twin (same folder, same name) is in the same list: the phone's WebKit cannot decode Ogg, and
      the sound kit (games/kit/sound.js decode) asks `.m4a` when the `.ogg` is not there. An `.ogg` with no `.m4a` stays.
    `files`: skill-relative paths; the rest come back in their order. The Mac's files are never touched (it packs its own). */
const PAINT_SOURCE = /(?:^|\/)art\/(?:[^/]+\/)*src\//;
export function leaveOut(files) {
  const have = new Set(files);
  return files.filter((f) => !PAINT_SOURCE.test(f) && !(f.endsWith('.ogg') && have.has(`${f.slice(0, -4)}.m4a`)));
}

/** The story screen's own files (faces, the pouch's and the shelf's things): `story`, every file under `storyDirs`, and every thing's art. */
export const storyFiles = () => leaveOut([...new Set([...(KIT.story ?? []), ...(KIT.storyDirs ?? []).flatMap((d) => filesUnder(path.join(SKILL, d)).map(rel)), ...itemArt()])]);

/** Every file `game` needs, as sorted skill-relative paths (less what the phone leaves out: `leaveOut`). */
export function boardFiles(game = 'shouqiang') {
  const g = KIT.games[game];
  if (!g) throw new Error(`no board kit for ${game}`);
  const all = new Set();
  for (const e of [...KIT.entry, g.module, ...(g.modules ?? [])]) for (const f of closure(e)) all.add(f);
  // a game's own folders ship whole, and with them what their scripts import from outside them (a 塔防 kit's tide.js
  // imports games/tide-fair.js): walked, never listed
  const left = new Set((g.exclude ?? []).map((f) => path.join(SKILL, f)));
  for (const d of g.dirs ?? []) for (const f of filesUnder(path.join(SKILL, d))) {
    all.add(f);
    if (/\.m?js$/.test(f) && !left.has(f) && !f.includes(`${path.sep}vendor${path.sep}`) && !f.endsWith('.min.mjs')) for (const dep of closure(rel(f))) all.add(dep);
  }
  if (g.art === 'auto') for (const f of pieceArt(g.module)) all.add(path.join(SKILL, f));
  if (g.art === 'cards') for (const f of fightArt()) all.add(path.join(SKILL, f));
  const pics = [g.pics ?? []].flat();
  if (pics.includes('mijing')) for (const f of mijingArt()) all.add(path.join(SKILL, f));
  if (pics.includes('table')) for (const f of tableArt(game)) all.add(path.join(SKILL, f));
  for (const f of g.exclude ?? []) all.delete(path.join(SKILL, f));
  for (const f of [...KIT.shared, ...(g.css ?? []), ...(g.files ?? [])]) {
    const file = path.join(SKILL, f);
    if (!fs.existsSync(file)) throw new Error(`${f} is not in the skill`);
    all.add(file);
  }
  return leaveOut([...all].map(rel).sort());
}

/** The boards of the kit. */
export const kitGames = () => Object.keys(KIT.games);

/** A board module's own name (its `meta.name: { zh, en }`, the 游戏厅's tile title on the Mac), read from its text — the
    module is a browser module and is never imported here. Followed one step where the meta is another's: `name: T.name`
    (a table of the same file: 华容道's MIJING) and `export const meta = game.meta` with `import { x as game } from './f.js'`
    (a 割绳子 beat: ropebeats.js's `x`). Null when it declares none. */
const NAME = /name: \{ zh: '([^']+)', en: '([^']+)' \}/;
const nameIn = (text) => { const m = NAME.exec(text ?? ''); return m ? { zh: m[1], en: m[2] } : null; };
export function metaNameOf(module) {
  const text = fs.readFileSync(path.join(SKILL, module), 'utf8');
  const meta = /export const meta = \{([\s\S]*?)\n\};/.exec(text)?.[1];
  if (meta != null) {
    const own = /\n  (name: \{ zh: '[^']+', en: '[^']+' \})/.exec(meta)?.[1];
    if (own) return nameIn(own);
    const ref = /\n  name: ([A-Za-z_$][\w$]*)\.name,/.exec(meta)?.[1];
    return ref ? nameIn(new RegExp(`\\n(?:export )?const ${ref} = \\{\\n  id: '[^']+',\\n  (name: [^\\n]+)`).exec(text)?.[1]) : null;
  }
  const alias = /export const meta = ([A-Za-z_$][\w$]*)\.meta;/.exec(text)?.[1];
  const from = alias && new RegExp(`import \\{ ([\\w$]+) as ${alias} \\} from '(\\.[^']+)'`).exec(text);
  if (!from) return null;
  const other = fs.readFileSync(path.join(SKILL, path.dirname(module), from[2]), 'utf8');
  const at = other.indexOf(`\nexport const ${from[1]} = `);
  return at < 0 ? null : nameIn(/\n  meta: \{ id: '[^']+', (name: \{ zh: '[^']+', en: '[^']+' \})/.exec(other.slice(at))?.[1]);
}

/** The host page's table (scripts/games/phone/boards.json): each board's pack and the sheets it links (skill-relative),
    and a board's own name (the phone's 游戏厅 titles it so). */
export function boardsTable() {
  return { games: Object.fromEntries(kitGames().map((id) => {
    const g = KIT.games[id], name = g.piece ? null : metaNameOf(g.module);
    return [id, { pack: `board-${id}.pack`, css: g.css ?? [], ...(g.piece ? { piece: g.piece } : {}), ...(g.ai ? { ai: true } : {}), ...(name ? { name } : {}) }];
  })) };
}
export const BOARDS_JSON = 'scripts/games/phone/boards.json';

/** The art a later chapter first needs (tools/art-packs.mjs: a pack named `ch-<chapter>`), by skill path → { pack, order }:
    the phone fetches it after install, as the Mac does (doc/asset-pack-spec.md in the engine repo), so the packs leave it
    out. `core` (the first chapter's and the whole game's) and `unplaced` art stay in the packs: the safe side. */
let later = null;
export function laterArt() {
  later ??= new Map(buildArtPacks(SKILL).files.filter((f) => f.pack.startsWith('ch-')).map((f) => [f.path, { pack: f.pack, order: f.order }]));
  return later;
}

/** A world JSON the rules' bundle already holds (tools/phone-bundle.mjs worldFiles: every `.json` under worlds/ outside an
    `art` folder, into lingjing-world.json, minified): the app answers a board's ask for it from there, so the packs leave
    it out (it was held twice). The JSON beside the art (a fighter's sheet table) is not in the bundle and stays. */
export const inRulesBundle = (f) => /^worlds\/[^/]+\/.+\.json$/.test(f) && !f.split('/').includes('art');

/** Every board as packs: `common` — the entry, the shared files and whatever two or more boards need — and each
    board's own rest. A file the boards need is in exactly one pack, or in `fetched` (a later chapter's art, fetched after
    install: laterArt) or `world` (answered from the rules' bundle: inRulesBundle) — never in two. */
export function kitPacks(games = kitGames(), { fetchLater = true } = {}) {
  const need = new Map();
  for (const id of games) for (const f of boardFiles(id)) need.set(f, (need.get(f) ?? 0) + 1);
  const base = new Set([...KIT.entry.flatMap((e) => [...closure(e)].map(rel)), ...KIT.shared]);
  const story = new Set(storyFiles());
  for (const f of story) {
    if (!fs.existsSync(path.join(SKILL, f))) throw new Error(`${f} is not in the skill`);
    need.set(f, need.get(f) ?? 0);
  }
  const fetched = fetchLater ? laterArt() : new Map();
  const away = (f) => fetched.has(f) || inRulesBundle(f);
  const all = [...need.keys()].sort();
  const common = all.filter((f) => !away(f) && (base.has(f) || need.get(f) > 1 || story.has(f)));
  const inCommon = new Set(common);
  return {
    common,
    games: Object.fromEntries(games.map((id) => [id, boardFiles(id).filter((f) => !inCommon.has(f) && !away(f))])),
    fetched: all.filter((f) => fetched.has(f)).map((f) => ({ path: f, ...fetched.get(f) })),
    world: all.filter(inRulesBundle),
  };
}

/** The pack's bytes for `files`, and its manifest (offsets are from the end of the manifest). */
export function packOf(files, extra = {}) {
  const bodies = files.map((f) => (Object.hasOwn(extra, f) ? Buffer.from(extra[f]) : fs.readFileSync(path.join(SKILL, f))));
  const manifest = {};
  let at = 0;
  files.forEach((f, i) => { manifest[`/${f}`] = [at, bodies[i].length]; at += bodies[i].length; });
  const json = Buffer.from(JSON.stringify(manifest));
  const len = Buffer.alloc(4);
  len.writeUInt32BE(json.length);
  return { pack: Buffer.concat([len, json, ...bodies]), manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const game = arg('--game', 'shouqiang'), out = path.resolve(arg('--out', 'phone-board'));
  if (process.argv.includes('--all')) {
    const packs = kitPacks(), table = boardsTable();
    fs.mkdirSync(out, { recursive: true });
    const write = (name, files, extra) => {
      const { pack } = packOf(files, extra);
      fs.writeFileSync(path.join(out, name), pack);
      console.log(`${name}: ${files.length} files, ${pack.length} B`);
    };
    const json = `${JSON.stringify(table)}\n`;
    write('board-common.pack', [...packs.common, BOARDS_JSON].sort(), { [BOARDS_JSON]: json });
    for (const [id, files] of Object.entries(packs.games)) write(table.games[id].pack, files);
    fs.writeFileSync(path.join(out, 'boards.json'), json);
    fs.rmSync(path.join(out, 'board.pack'), { force: true }); // step 0's one pack, replaced
    process.exit(0);
  }
  const files = boardFiles(game);
  const { pack } = packOf(files);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'board.pack'), pack);
  const bytes = files.reduce((n, f) => n + fs.statSync(path.join(SKILL, f)).size, 0);
  console.log(`${game}: ${files.length} files, ${bytes} B → ${path.join(out, 'board.pack')} (${pack.length} B)`);
}
