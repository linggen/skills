// config-file.js — the one way Pulse's pages change config.json.
//
// Two pages write it: Settings, and the app itself (a gather's roster, an
// account the person pruned). Each change is made to the file as it is at that
// moment, and lands whole: written beside it and moved into place, only if the
// file is still the one that was read; else it is read again.

export const CONFIG_PATH = '$HOME/.linggen/skills/pulse/config.json';

const TRIES = 5;
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/// `disk` with the edits that turned `was` into `now`: only the keys the person
/// changed. An object is gone through key by key; a list or a value goes whole.
export function withEdits(disk, was, now) {
  const out = { ...disk };
  for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (same(was[k], now[k])) continue;
    if (!(k in now)) delete out[k];
    else if (plain(now[k]) && plain(was[k]) && plain(disk[k])) out[k] = withEdits(disk[k], was[k], now[k]);
    else out[k] = now[k];
  }
  return out;
}

const base64 = (text) => btoa(unescape(encodeURIComponent(text)));

/// Change the config: `change(config)` gets the file as it is now — null when
/// there is none — and returns what it should hold. Answers what was written.
/// A file that is not JSON is left alone, and said.
export async function changeConfig(runBash, change) {
  for (let i = 0; i < TRIES; i += 1) {
    const read = await runBash(`f="${CONFIG_PATH}"; if [ -f "$f" ]; then cksum < "$f"; cat "$f"; else echo none; fi`);
    const cut = read.indexOf('\n');
    const mark = read.slice(0, cut).trim();
    const text = read.slice(cut + 1).trim();
    const next = change(text ? JSON.parse(text) : null);
    const answer = await runBash(
      `f="${CONFIG_PATH}"; t="$f.$$.tmp"; mkdir -p "$(dirname "$f")"; `
      + `echo "${base64(`${JSON.stringify(next, null, 2)}\n`)}" | base64 --decode > "$t" || { rm -f "$t"; exit 1; }; `
      + `if [ -f "$f" ]; then now="$(cksum < "$f")"; else now=none; fi; `
      + `if [ "$now" = "${mark}" ]; then mv -f "$t" "$f" && echo written; else rm -f "$t"; echo moved; fi`);
    if (answer.trim() === 'written') return next;
  }
  throw new Error('config.json kept changing — try again');
}
