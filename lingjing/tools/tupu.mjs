// tools/tupu.mjs — the builder's maintenance tool for tuning 灵境's small games 回 by 回 (Hanli 2026-12-09: 「你要给你自己留一个方便调整的方法.
// 这是设计游戏用到的维护模式」 · 「比如我要一个古6存档测试, 你能给我生成一个」). Never shipped to a player. lingjing/doc/design.md § The 图谱:
// maintenance mode; the tables it edits are worlds/jiuding/levels.json (a board's `story` cell: task, scene, `at`, `seq`, `cut`).
//
//   node tools/tupu.mjs where <古7 | h11 | scene id>      each scene's text numbered by paragraph, where its boards sit (`at`), the 字
//                                                          read between two nodes (over 2,200 flagged) — to choose `at`
//   node tools/tupu.mjs regen                            after editing a row: the generated tables in their order — levels table, 游戏厅
//                                                          rhythm (it reads the cells), levels table again (a cell's `hui` reads rhythm)
//   node tools/tupu.mjs check [--explore]                  the checks in order, stopping at the first that fails (exit 1); explore --fast
//                                                          only when a story cell changed against main, or when --explore says so
//   node tools/tupu.mjs save <古6 | scene id> [--out FILE] [--install]
//                                                          a save standing at the start of that 回, played by the rules (rules/progress.mjs
//                                                          playTo); with no flag it only says where it would write. --install writes it over
//                                                          the Mac's own save, the old one copied to ~/.cache/lingjing-state-before-<ts>/ first
//   node tools/tupu.mjs preview [--port N]                 the commands that install this worktree's HEAD into a scratch engine — printed, never run
//
// Env: LINGJING_INSTALL_DATA — the data folder `save --install` writes state.json into (default: the installed skill's, data-root.mjs
// installedDataDir — the account being served; the tests point it at a temp folder). The backup folder goes under $HOME/.cache.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadContent, worldDir } from '../scripts/content.mjs';
import { installedDataDir } from '../scripts/data-root.mjs';
import { RHYTHM_CAP, foldStretches, keptOver, mainExit, storyChars, timelineOf } from '../scripts/rhythm.mjs';
import { wholeOf } from '../scripts/rules/parts.mjs';
import { playTo, targetOf, toldUpTo } from '../scripts/rules/progress.mjs';
import { withRun } from '../scripts/rules/files.mjs';
import { stateText } from '../scripts/rules/language.mjs';
import { newState } from '../scripts/state.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const REPO = path.resolve(ROOT, '..');
const DAY = 86_400_000;
const num = (n) => n.toLocaleString('en-US');
const fail = (say, code = 2) => { console.error(say); process.exit(code); };

/* ── where ── */

/* The first 20 字 of a paragraph, markup and spaces out. */
function lead(text, n = 20) {
  const chars = [...String(text).replace(/\[([^\]]*)\]\{[^}]*\}/g, '$1').replace(/\{[^}\n]*\}|\*\*|⟪|⟫/g, '').replace(/\s+/g, '')];
  return chars.slice(0, n).join('') + (chars.length > n ? '…' : '');
}
const paragraphsOf = (zh) => (zh ? String(zh).split('\n\n') : []);
const flag = (chars) => (chars > RHYTHM_CAP ? `  !! over ${num(RHYTHM_CAP)}` : '');
const placeName = (sc) => sc.place?.zh ?? sc.id;

/* The scenes a target names, in the order the main line walks them (rhythm.mjs: the chapter's first scene, then each scene's main
   exit), then the 回's scenes the main line does not walk. */
function scenesOf(content, target) {
  if (target.kind === 'scene') {
    const sc = Object.values(content.chapters).map((ch) => ch.scenes[target.id]).find(Boolean);
    return [{ sc, line: true }];
  }
  const out = [];
  for (const ch of Object.values(content.chapters)) {
    const mine = (sc) => target.ids.includes(sc.hui);
    const walked = [];
    for (let id = ch.first_scene; id && ch.scenes[id] && !walked.includes(id); id = mainExit(ch.scenes[id])?.next) walked.push(id);
    out.push(...walked.map((id) => ch.scenes[id]).filter(mine).map((sc) => ({ sc, line: true })));
    out.push(...Object.values(ch.scenes).filter((sc) => mine(sc) && !walked.includes(sc.id)).map((sc) => ({ sc, line: false })));
  }
  return out;
}

/* A scene's live boards, as the levels table places them: [{ task, row, at (paragraph it follows), seq }], in play order. */
function boardsAt(levels, sc, total) {
  const cells = levels.levels.filter((r) => r.story?.scene === sc.id && r.story.task && !r.story.cut).map((r) => ({ task: r.story.task, row: r.id, at: Math.min(r.story.at ?? total, total), seq: r.story.seq ?? 0 }));
  return cells.sort((a, b) => a.at - b.at || a.seq - b.seq);
}

function sceneLines(content, levels, { sc, line }, k, of) {
  const paras = wholeOf(sc).flatMap((part) => paragraphsOf(part.zh));
  const chars = paras.map((p) => storyChars({ zh: p }));
  const total = chars.reduce((a, b) => a + b, 0);
  const boards = boardsAt(levels, sc, paras.length);
  const task = (id) => content.tasks.tasks.find((t) => t.id === id);
  const exit = mainExit(sc), tomb = levels.levels.filter((r) => r.story?.scene === sc.id && r.story.cut);
  const cards = (sc.show ?? []).filter((c) => c.card !== 'board').map((c) => [c.card, c.id ?? c.chapter ?? c.here].filter(Boolean).join(' '));
  const out = [`== ${sc.id}  ${placeName(sc)}   (${sc.chapter} · ${sc.hui ?? 'no 回'} · ${line ? `main line ${k + 1}/${of}` : 'off the main line'})`];
  out.push(`   ${num(total)} 字 · ${paras.length} ¶ · exit ${exit ? `${exit.id} → ${exit.next ?? 'end'}, ${num(storyChars(exit.story))} 字` : 'none on the main line'}`);
  if (cards.length) out.push(`   on arrival (before ¶1): ${cards.join(' · ')}`);
  paras.forEach((p, i) => {
    out.push(`   ¶${String(i + 1).padStart(2)}  ${lead(p)}  (${num(chars[i])})`);
    for (const b of boards.filter((x) => x.at === i + 1)) out.push(`   ▸ board after ¶${i + 1}${b.seq ? ` (seq ${b.seq})` : ''}: ${b.task} · ${task(b.task)?.title?.zh ?? '?'} · ${b.row}`);
  });
  if (!paras.length) for (const b of boards) out.push(`   ▸ board (no text): ${b.task} · ${b.row}`);
  for (const r of tomb) out.push(`   ✕ cut ${r.story.cut}: ${r.story.task} · ${r.id}`);
  const cuts = [0, ...boards.map((b) => b.at), paras.length];
  const names = ['start', ...boards.map((b) => b.task), 'end'];
  const reads = names.slice(0, -1).map((from, i) => {
    const n = chars.slice(cuts[i], cuts[i + 1]).reduce((a, b) => a + b, 0) + (i === names.length - 2 ? storyChars(exit?.story) : 0);
    return `${from} → ${names[i + 1]}${i === names.length - 2 && exit ? ` (+ exit)` : ''}: ${num(n)}${flag(n)}`;
  });
  out.push(`   read between nodes: ${reads.join(' | ')}`);
  return out;
}

/* The main line's stretches between play beats (rhythm.mjs — the lint's own numbers) that end in this target's scenes. */
function stretchLines(content, scenes) {
  const ids = new Set(scenes.map(({ sc }) => sc.id)), sceneOfAt = (at) => String(at).split(/[:/{]/)[0];
  const out = [];
  for (const ch of Object.values(content.chapters)) {
    for (const s of foldStretches(timelineOf(ch))) {
      const here = s.to === 'end' ? ids.has(sceneOfAt(s.from)) : ids.has(sceneOfAt(s.to));
      if (here && s.chars) out.push(`   ${s.from} → ${s.to}: ${num(s.chars)}${flag(s.chars)}`);
    }
  }
  return out;
}

export function whereText(content, levels, label) {
  const target = targetOf(content, label);
  if (!target) fail(`where: no 回 or scene called "${label}" (try 古7, h11, wm-kunzhen)`);
  const scenes = scenesOf(content, target), onLine = scenes.filter((s) => s.line).length;
  const name = target.kind === 'scene' ? `scene ${target.id}` : `${label} (${target.ids.join(', ')})`;
  const out = [`${name} — ${scenes.length} scene${scenes.length === 1 ? '' : 's'} · cap ${num(RHYTHM_CAP)} 字 between play (rhythm.mjs)`, ''];
  let k = 0;
  for (const s of scenes) { out.push(...sceneLines(content, levels, s, s.line ? k++ : 0, onLine), ''); }
  const stretches = stretchLines(content, scenes);
  if (stretches.length) out.push('== the main line between play beats, ending in these scenes (a beat is `scene:task` · `scene/exit`)', ...stretches);
  return `${out.join('\n').trimEnd()}\n`;
}

const readLevels = () => JSON.parse(fs.readFileSync(path.join(worldDir('jiuding'), 'levels.json'), 'utf8'));

/* ── save ── */

/* A fixed morning in the past, as tools/arcade-saves.mjs: every date the save carries is behind the real clock it is played on. */
const T0 = new Date('2026-10-01T09:00:00+08:00');

/** The save standing at the start of a 回 (or in a scene), as `seed --at` hands one over: played by the rules, every passage the run
    walked through told, the scene it stands in owed afresh. The story waits real days in places; a run that would end after today is
    begun that much earlier, so the save is never from the future. */
export function saveFor(content, label) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  const run = (start) => playTo(content, newState(content, 'zh', start), label, { now: start });
  let out = run(T0);
  const ahead = out.now.getTime() - Date.now();
  if (ahead > 0) out = run(new Date(T0.getTime() - (Math.ceil(ahead / DAY) + 1) * DAY));
  return { ...withRun(toldUpTo(content, out.state), 'seed'), updated: out.now.toISOString() };
}

const installFile = () => path.join(process.env.LINGJING_INSTALL_DATA || installedDataDir(), 'state.json');
const writeFileAtomic = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
};

/** `text` over the install's state.json, the old save copied to ~/.cache/lingjing-state-before-<ts>/state.json first. Returns the backup's path (null: none to keep). */
export function installSave(text) {
  const file = installFile();
  let backup = null;
  if (fs.existsSync(file)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dir = path.join(os.homedir(), '.cache', `lingjing-state-before-${stamp}`);
    fs.mkdirSync(dir, { recursive: true });
    backup = path.join(dir, 'state.json');
    fs.copyFileSync(file, backup);
    if (!fs.readFileSync(file).equals(fs.readFileSync(backup))) throw new Error(`backup ${backup} differs from ${file}; nothing written`);
  }
  writeFileAtomic(file, text);
  return backup;
}

function saveCommand(content, args) {
  const label = args._[0];
  if (!label) fail('save: which 回 or scene? (node tools/tupu.mjs save 古6 [--out FILE] [--install])');
  if (!targetOf(content, label)) fail(`save: no 回 or scene called "${label}"`);
  let state;
  try { state = saveFor(content, label); } catch (e) { fail(`save: the rules could not play to ${label}: ${e.message}`, 1); }
  const text = `${stateText(state)}\n`;
  console.log(`save for ${label}: stands at ${state.scene} (${state.chapter}), ${num(text.length)} bytes`);
  if (!args.out && !args.install) {
    console.log(`would write: nothing yet. --out FILE writes there; --install writes ${installFile()} (the old one copied to ${path.join(os.homedir(), '.cache', 'lingjing-state-before-<ts>')}/ first)`);
    return;
  }
  if (args.out) { writeFileAtomic(path.resolve(args.out), text); console.log(`wrote ${path.resolve(args.out)}`); }
  if (args.install) {
    const backup = installSave(text);
    console.log(backup ? `backed up the old save to ${backup}` : 'no old save to back up');
    console.log(`installed ${installFile()} — reload the page; a page already open can write its old copy back`);
  }
}

/* ── check ── */

/* A child `node --test` inherits NODE_TEST_CONTEXT when this tool is itself run by a test, and then runs nothing, exit 0: the checks are their own run. */
const childEnv = () => { const { NODE_TEST_CONTEXT, ...env } = process.env; return { ...env, LINGJING_CLOUD: '0' }; };
const run = (args) => spawnSync(process.execPath, args, { cwd: ROOT, env: childEnv(), encoding: 'utf8', maxBuffer: 1 << 28 });
const test = (...files) => () => run(['--test', '--test-concurrency=2', ...files.map((f) => `tests/${f}.test.mjs`)]);
const tool = (file, ...rest) => () => run([`tools/${file}.mjs`, ...rest]);
/** The checks, in the order they run (design § 5): cheap and likely first. */
export const STEPS = [
  ['id references and pools (tupu-refs, pools)', test('tupu-refs', 'pools')],
  ['content lint', test('content')],
  ['scenes still the book\'s words (scene-book-sync)', test('scene-book-sync')],
  ['levels table is current', tool('levels-table', '--check')],
  ['游戏厅 rhythm table is current', tool('arcade-rhythm', '--check')],
  ['series grades are current', tool('series-grade', '--check')],
  ['numbers have no hard errors', tool('numbers', '--check')],
  ['pacing · numbers · series · realm tags', test('pacing', 'numbers', 'series', 'realm-tags')],
  [`no stretch over ${num(RHYTHM_CAP)} 字 without play (rhythm-cap)`, test('rhythm-cap')],
];

const storyCells = (levels) => Object.fromEntries(levels.levels.filter((r) => r.story).map((r) => { const { hui, ...cell } = r.story; return [r.id, cell]; }));
/** The ids of the rows whose `story` cell differs from main's (null: no main to compare to). */
function changedCells() {
  const git = (ref) => spawnSync('git', ['-C', REPO, 'show', `${ref}:lingjing/worlds/jiuding/levels.json`], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const was = [git('main'), git('origin/main')].find((r) => r.status === 0);
  if (!was) return null;
  const before = storyCells(JSON.parse(was.stdout)), after = storyCells(readLevels());
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((id) => JSON.stringify(before[id]) !== JSON.stringify(after[id]));
}

/** The story levels still on the words made for them at load (content.mjs makeTasks: no task row written): [{ row, task, scene }] — 待写. */
export function defaultWordLevels(content, levels) {
  const made = new Set(content.tasks.tasks.filter((t) => t.default_words).map((t) => t.id));
  return levels.levels.filter((r) => made.has(r.story?.task) && !r.story.cut).map((r) => ({ row: r.id, task: r.story.task, scene: r.story.scene }));
}

const tail = (r, n = 40) => `${r.stdout ?? ''}${r.stderr ?? ''}`.trimEnd().split('\n').slice(-n).join('\n');
function checkCommand(args) {
  // First, so a step that fails does not hide it: a warning, never a failure.
  const pending = defaultWordLevels(loadContent(), readLevels());
  if (pending.length) console.log(`${pending.length} level${pending.length === 1 ? '' : 's'} still on default words, 待写 (a warning, not a failure; write the task row in tasks/*.json):\n${pending.map((p) => `  ${p.row} — task ${p.task}, scene ${p.scene}`).join('\n')}`);
  for (const [name, step] of STEPS) {
    const t0 = Date.now(), r = step();
    if (r.status !== 0) { console.log(`FAIL ${name}\n${tail(r)}`); process.exit(r.status || 1); }
    console.log(`ok   ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
  const changed = changedCells();
  if (!args.explore && !changed?.length) {
    console.log(changed === null ? 'skip explore --fast: no main to compare story cells against (--explore forces it)' : 'skip explore --fast: no story cell changed against main (--explore forces it)');
  } else {
    console.log(args.explore ? 'explore --fast (asked) — about 6 minutes' : `explore --fast: story cells changed against main (${changed.join(', ')}) — about 6 minutes`);
    const r = run(['tools/explore.mjs', '--fast']);
    if (r.status !== 0) { console.log(`FAIL explore --fast\n${tail(r)}`); process.exit(r.status || 1); }
    console.log(`ok   explore --fast\n${tail(r, 6)}`);
  }
  const { over } = keptOver(loadContent()); // the rest fail above (rhythm-cap)
  if (over.length) console.log(`${over.length} stretch${over.length === 1 ? '' : 'es'} kept over ${num(RHYTHM_CAP)} 字 (rhythm.mjs RHYTHM_KEPT, each with its why):\n${over.map((w) => `  ${w}`).join('\n')}`);
  console.log('all checks passed');
}

/* ── preview ── */

function previewCommand(args) {
  const git = (...a) => spawnSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).stdout.trim();
  const head = git('rev-parse', '--short', 'HEAD'), dirty = git('status', '--porcelain', '--', 'lingjing');
  const port = args.port ?? 9600 + (REPO.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 300); // never 9527 / 9528
  const scratch = path.join(os.homedir(), '.cache', `lingjing-preview-${head}`);
  console.log([
    `# Preview of ${REPO} at ${head} in a scratch engine (never 9527 / 9528). Printed, not run.`,
    dirty ? '# WARNING: lingjing/ has uncommitted changes; --ref HEAD installs the commit only. Commit first.' : '# (lingjing/ is committed)',
    `mkdir -p ${scratch}/skills`,
    `cd ${REPO}`,
    `LINGGEN_SKILLS_DIR=${scratch}/skills LINGGEN_PORT=${port} scripts/install-skill.sh lingjing --ref HEAD`,
    '# a test save to play there, standing at the start of a 回 (this writes the scratch install only):',
    `LINGJING_INSTALL_DATA=${path.join(scratch, 'skills', 'lingjing', 'data')} node lingjing/tools/tupu.mjs save 古7 --install`,
    `# then open  http://localhost:${port}/apps/lingjing/  on the scratch engine started with LINGGEN_PORT=${port}`,
  ].join('\n'));
}

/* ── main ── */

function parse(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out' || a === '--port') args[a.slice(2)] = argv[++i] ?? fail(`${a} needs a value`);
    else if (a.startsWith('--')) args[a.slice(2)] = true;
    else args._.push(a);
  }
  return args;
}

/* The generated tables, in the one order that settles: the levels table, the rhythm (from the cells), the levels table again (a
   cell's `hui` from the rhythm). Exit 1 on the first that fails. */
function regenCommand() {
  for (const step of [['tools/levels-table.mjs', '--write'], ['tools/arcade-rhythm.mjs'], ['tools/levels-table.mjs', '--write']]) {
    const r = run(step);
    process.stdout.write(r.stdout ?? '');
    if (r.status !== 0) { process.stderr.write(r.stderr ?? ''); process.exit(1); }
  }
}

/* Run as a command (the real path of both: a checkout reached through a symlink, /tmp or /var on a Mac, must still run). */
if (fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), args = parse(rest);
  if (cmd === 'where') {
    if (!args._[0]) fail('where: which 回 or scene? (node tools/tupu.mjs where 古7)');
    process.stdout.write(whereText(loadContent(), readLevels(), args._[0]));
  } else if (cmd === 'check') checkCommand(args);
  else if (cmd === 'regen') regenCommand();
  else if (cmd === 'save') saveCommand(loadContent(), args);
  else if (cmd === 'preview') previewCommand(args);
  else fail('node tools/tupu.mjs where <回|scene> | regen | check [--explore] | save <回|scene> [--out FILE] [--install] | preview [--port N]');
}
