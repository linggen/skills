#!/usr/bin/env node
// tools/voa-audio.mjs — a unit's recording for the lesson's listening step: the MP3 of the unit's own VOA "Let's Learn English"
// lesson (VOA's own text, audio and video are public domain; credit VOA), kept whole, never trimmed. No video.
//
//   node tools/voa-audio.mjs --fetch [--only b1-01,b1-02]   download the recordings; write references/listen/<ladder>.json
//   node tools/voa-audio.mjs --packs                         print { files: [{ path, pack, order }] } for
//                                                            scripts/build-assets-manifest.mjs: one pack per unit, the unit's id
//
// THE RECORDING. Only a unit whose ladder names a checked source (`source.url`, a learningenglish.voanews.com lesson page) has
// one, and only when that page links it: the page's own MP3 on voa-audio.voanews.eu. A page links two encodings of the same
// recording, `<id>.mp3` and `<id>_hq.mp3` (twice the bytes); the plain one is taken (spoken words; half the download). A page
// that links no MP3, or more than one recording, gives none: the unit has no listening step (`none` says why). Nothing else is
// ever taken (no video's sound, no other page).
//
// WHERE IT GOES. audio/<ladder>/<unit>.mp3 in the skill: in git, as 灵境's art is (asset-pack-spec.md, engine repo: "Git stays the
// source"), left out of the app by .gitattributes (export-ignore) and fetched after install by content hash (assets.json, built
// from --packs). references/listen/<ladder>.json is the list the lesson reads (scripts/ladder-files.mjs puts it on the ladder
// as `listen`, by unit id): { clips: { <unit>: { file, title, credit, page, from, seconds } }, none: { <unit>: why } }, sorted, the same
// input gives the same bytes. `seconds` is measured by macOS's afinfo.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readLadders } from '../scripts/ladder-files.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SKILL = path.resolve(HERE, '..');
export const LISTEN_DIR = 'references/listen';
export const AUDIO_DIR = 'audio';
const MP3 = /https:\/\/voa-audio\.voanews\.eu\/[A-Za-z0-9/_-]+\.mp3(?=["'?\s<])/g;

/** The units of a ladder that name a checked source, in the ladder's order. */
export const sourcedUnits = ladder => ladder.bands.flatMap(b => b.units).filter(u => u.source && u.source.url);

/** The recording a VOA lesson page links, by the rule above: `{ url }` or `{ why }`. */
export function recordingOf(html) {
  const found = [...new Set(String(html).match(MP3) || [])];
  const plain = found.filter(url => !url.endsWith('_hq.mp3'));
  if (!plain.length) return { why: 'the page links no MP3' };
  if (plain.length > 1) return { why: 'the page links ' + plain.length + ' recordings' };
  return { url: plain[0] };
}

/** The credit shown beside the player: the source's own words without what we took from it, then public domain. */
export const titleOf = source => source.by.replace(/\s*\([^)]*\)\s*$/, '').replace(/^Voice of America,\s*/, '');
export const creditOf = source => {
  const title = titleOf(source);
  return 'Audio: Voice of America, ' + title + (/[.!?]$/.test(title) ? '' : '.') + ' Public domain.';
};

export const fileOf = (stem, unit) => `${AUDIO_DIR}/${stem}/${unit.id}.mp3`;

function secondsOf(file) {
  const out = spawnSync('afinfo', [file], { encoding: 'utf8' });
  const hit = /estimated duration: ([0-9.]+) sec/.exec(out.stdout || '');
  if (!hit) throw new Error('afinfo could not measure ' + file + ' (this tool runs on a Mac)');
  return Math.round(Number(hit[1]));
}

async function fetchOk(url, as) {
  const reply = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, redirect: 'follow' });
  if (!reply.ok) throw new Error(url + ': HTTP ' + reply.status);
  return as === 'text' ? reply.text() : Buffer.from(await reply.arrayBuffer());
}

const sortedObject = object => Object.fromEntries(Object.keys(object).sort().map(k => [k, object[k]]));
export const listenText = list => JSON.stringify({ clips: sortedObject(list.clips), none: sortedObject(list.none) }, null, 2) + '\n';
const listenPath = (skill, stem) => path.join(skill, LISTEN_DIR, stem + '.json');
export function readListen(skill, stem) {
  try { return JSON.parse(fs.readFileSync(listenPath(skill, stem), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return { clips: {}, none: {} }; throw e; }
}

async function fetchAll(skill, only) {
  for (const [stem, ladder] of Object.entries(readLadders(path.join(skill, 'references')))) {
    const units = sourcedUnits(ladder).filter(u => !only || only.includes(u.id));
    if (!units.length) continue;
    const list = readListen(skill, stem);
    for (const unit of units) {
      const found = recordingOf(await fetchOk(unit.source.url, 'text'));
      delete list.clips[unit.id];
      delete list.none[unit.id];
      if (found.why) { list.none[unit.id] = found.why; console.log(`${unit.id}: none (${found.why})`); continue; }
      const file = fileOf(stem, unit);
      const full = path.join(skill, file);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, await fetchOk(found.url, 'bytes'));
      list.clips[unit.id] = { file, title: titleOf(unit.source), credit: creditOf(unit.source), page: unit.source.url, from: found.url, seconds: secondsOf(full) };
      console.log(`${unit.id}: ${file} (${fs.statSync(full).size} bytes, ${list.clips[unit.id].seconds} s)`);
    }
    fs.mkdirSync(path.join(skill, LISTEN_DIR), { recursive: true });
    fs.writeFileSync(listenPath(skill, stem), listenText(list));
  }
}

/** One pack per unit (its id), ordered as the course is: { files: [{ path, pack, order }] }. */
export function packsOf(skill) {
  const files = [];
  for (const ladder of Object.values(readLadders(path.join(skill, 'references')))) {
    ladder.bands.flatMap(b => b.units).forEach((unit, i) => {
      const clip = ladder.listen && ladder.listen[unit.id];
      if (clip) files.push({ path: clip.file, pack: unit.id, order: (i + 1) * 10 });
    });
  }
  return { files };
}

async function main(argv) {
  const at = name => { const i = argv.indexOf(name); return i < 0 ? null : argv[i + 1]; };
  if (argv.includes('--packs')) { process.stdout.write(JSON.stringify(packsOf(SKILL)) + '\n'); return; }
  if (argv.includes('--fetch')) { await fetchAll(SKILL, at('--only') ? at('--only').split(',') : null); return; }
  console.error('usage: node tools/voa-audio.mjs --fetch [--only <unit,…>] | --packs');
  process.exitCode = 2;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
