#!/usr/bin/env node
// tools/phone-bundle.mjs — the lesson as ONE self-contained script for a JS engine with no Node (JavaScriptCore in the
// phone app, linggen-mobile), and what a device needs beside code. Two files into --out (default ./phone-bundle):
//
//   lingyu-rules.js     scripts/lesson.mjs and everything it imports (apply, the transcript, the core), as one script
//                       (esbuild, iife) that sets the global `Lingyu` (tools/phone/entry.mjs). The lesson is NOT copied or
//                       ported: it is the same source the Mac's door runs. first-meeting.json, scenes.json, the
//                       references, the ladders and the phone's identity text are inside it, because the lesson reads them.
//   lingyu-shipped.json what the app itself needs: first-meeting.json, scenes.json, references/*.md (by name), the five
//                       tools the model may call (their declarations, from SKILL.md, without a command line), the
//                       teacher's prompt (who she is, then SKILL.md's body) and the en / zh-Hans label tables of the page.
//
// WHO LING IS, on the phone, is phone/identity.md: a parameter this side gives the lesson (lesson.mjs `identity`) and puts before the
// typed teacher's prompt. The skill's own texts do not say it, since on the Mac the engine does. It goes when the phone says it itself.
//
// Usage: node tools/phone-bundle.mjs [--out <dir>]   (needs `npm ci` in tools/phone for esbuild; nothing else is fetched)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readLadders } from '../scripts/ladder-files.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(HERE, '..'); // lingyu/
const SCRIPTS = path.join(SKILL, 'scripts');

/** esbuild from tools/phone/node_modules (a dev dependency, never committed), or null. */
export async function esbuildOf() {
  const require = createRequire(path.join(HERE, 'phone/package.json'));
  try { return await import(pathToFileURL(require.resolve('esbuild')).href); } catch { return null; }
}

// ---- SKILL.md --------------------------------------------------------------------------------------------
// The front matter's `tools:` list, read the way tests/skill.test.mjs reads it: a tool opens with `  - name:`, its keys
// sit at four spaces, its arguments at six with their fields at eight; a `>-` text is its lines folded with spaces.
function foldedText(lines, from, indent) {
  const words = [];
  for (let i = from; i < lines.length && (lines[i].startsWith(' '.repeat(indent)) || lines[i] === ''); i++) if (lines[i].trim()) words.push(lines[i].trim());
  return words.join(' ');
}

export function parseSkill(markdown) {
  const lines = markdown.split('\n');
  const end = lines.indexOf('---', 1);
  if (lines[0] !== '---' || end < 0) throw new Error('SKILL.md has no front matter');
  const front = lines.slice(1, end);
  const tools = [];
  let tool = null;
  let arg = null;
  let inArgs = false;
  front.slice(front.indexOf('tools:') + 1).forEach((line, i, rest) => {
    const opens = /^ {2}- name: (\S+)$/.exec(line);
    if (opens) { tool = { name: opens[1], description: '', page_only: false, tier: '', args: {} }; tools.push(tool); inArgs = false; arg = null; return; }
    if (!tool) return;
    const key = /^ {4}([a-z_]+):\s*(.*)$/.exec(line);
    if (key) {
      inArgs = key[1] === 'args';
      if (key[1] === 'description') tool.description = foldedText(rest, i + 1, 6);
      if (key[1] === 'page_only') tool.page_only = key[2] === 'true';
      if (key[1] === 'tier') tool.tier = key[2];
      return;
    }
    const name = /^ {6}([a-z_]+):\s*$/.exec(line);
    if (inArgs && name) { arg = name[1]; tool.args[arg] = { type: '', required: false, description: '' }; return; }
    const field = /^ {8}([a-z_]+):\s*(.*)$/.exec(line);
    if (inArgs && arg && field) {
      if (field[1] === 'type') tool.args[arg].type = field[2];
      if (field[1] === 'required') tool.args[arg].required = field[2] === 'true';
      if (field[1] === 'description') tool.args[arg].description = foldedText(rest, i + 1, 10);
    }
  });
  return { tools, body: lines.slice(end + 1).join('\n').trim() + '\n' };
}

const readJson = file => JSON.parse(fs.readFileSync(path.join(SCRIPTS, file), 'utf8'));

/** The skill's own files, as the lesson reads them: first-meeting.json, scenes.json, references/*.md by name. */
export function lessonFiles() {
  const references = {};
  const dir = path.join(SKILL, 'references');
  for (const name of fs.readdirSync(dir).sort()) if (name.endsWith('.md')) references[name.slice(0, -3)] = fs.readFileSync(path.join(dir, name), 'utf8');
  return { firstMeeting: readJson('first-meeting.json'), scenes: readJson('scenes.json'), references, ladders: readLadders(dir) };
}

/** Who Ling is, for a device with no engine to say it. */
export const phoneIdentity = () => fs.readFileSync(path.join(HERE, 'phone/identity.md'), 'utf8').trim();

/** Everything a device needs beside code (lingyu-shipped.json). */
export async function shippedOf() {
  const skill = parseSkill(fs.readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8'));
  const { TABLES } = await import(pathToFileURL(path.join(SCRIPTS, 'strings.js')).href);
  const model = skill.tools.filter(t => !t.page_only).map(({ name, description, tier, args }) => ({ name, description, tier, args }));
  return { ...lessonFiles(), tools: model, prompt: phoneIdentity() + '\n\n' + skill.body, labels: { en: TABLES.en, 'zh-Hans': TABLES['zh-Hans'] } };
}

// ---- the bundle -------------------------------------------------------------------------------------------
// entry.mjs imports `lingyu:shipped`: what the lesson reads, put into the script itself.
function shippedPlugin(lesson) {
  return {
    name: 'lingyu-shipped',
    setup(build) {
      build.onResolve({ filter: /^lingyu:shipped$/ }, () => ({ path: 'shipped', namespace: 'lingyu' }));
      build.onLoad({ filter: /.*/, namespace: 'lingyu' }, () => ({ contents: JSON.stringify(lesson), loader: 'json' }));
    },
  };
}

export async function buildPhoneBundle({ out = path.resolve('phone-bundle'), minify = true } = {}) {
  const esbuild = await esbuildOf();
  if (!esbuild) throw new Error('esbuild is not installed: run `npm ci` in lingyu/tools/phone');
  fs.mkdirSync(out, { recursive: true });
  const rules = path.join(out, 'lingyu-rules.js');
  await esbuild.build({
    entryPoints: [path.join(HERE, 'phone/entry.mjs')], outfile: rules, bundle: true, format: 'iife', globalName: 'Lingyu',
    platform: 'neutral', mainFields: ['module', 'main'], target: 'es2022', minify, legalComments: 'none', logLevel: 'warning',
    plugins: [shippedPlugin({ ...lessonFiles(), identity: phoneIdentity() })],
    banner: { js: '/* The Lingyu lesson for the phone — built by lingyu/tools/phone-bundle.mjs from scripts/lesson.mjs; do not edit. */' },
  });
  const shipped = path.join(out, 'lingyu-shipped.json');
  fs.writeFileSync(shipped, JSON.stringify(await shippedOf()));
  const size = f => { const b = fs.readFileSync(f); return { bytes: b.length, gzip: zlib.gzipSync(b).length }; };
  return { rules, shipped, sizes: { rules: size(rules), shipped: size(shipped) } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const r = await buildPhoneBundle({ out: i > 0 ? path.resolve(process.argv[i + 1]) : path.resolve('phone-bundle') });
  console.log(`rules ${r.sizes.rules.bytes} B (${r.sizes.rules.gzip} gz) → ${r.rules}\nshipped ${r.sizes.shipped.bytes} B (${r.sizes.shipped.gzip} gz) → ${r.shipped}`);
}
