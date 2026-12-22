// Shared plumbing for the Apple Shifu tabs: shell calls, formatting, the
// confirm sheet and the toast. Extracted from media.js when the Files tab
// needed the same pieces — two copies of a confirm dialog is two chances to
// drift on what the user is told before something is deleted.
//
// This module imports nothing, so it can sit under both the shell and the
// tabs without a cycle.

// ── shell ──

export function shellEsc(s) {
  return "'" + String(s).replace(/'/g, "'\\''") + "'";
}

/** Text to the clipboard. The async API needs a secure context and a focused
    document, and a skill page can be neither (an iframe without
    `clipboard-write`, or a click that stole focus), so fall back to the old
    execCommand path before admitting defeat. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* fall through */ }
  try {
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    return ok;
  } catch {
    return false;
  }
}

/** A path as one safe shell word. A scanned path may be written `~/…`, and a
    `~` inside quotes is a literal tilde, not the home directory — so the home
    part becomes "$HOME" and the rest stays single-quoted, where a space, a
    quote or a `$` in a name can do no harm. */
export function shellPath(path) {
  const p = String(path);
  return p.startsWith('~/') ? `"$HOME"/${shellEsc(p.slice(2))}` : shellEsc(p);
}

/** How long a call may run when it names no time of its own. */
const DEFAULT_MS = 30_000;
/** For work that waits on a person, or reads or moves whole piles of files. */
export const LONG_MS = 30 * 60 * 1000;
/** The fetch header that tells the data channel how long this call may wait
    for its reply (the engine's shared/channel.js). */
const BUDGET_HEADER = 'X-Linggen-Budget-Ms';
/** Time for the reply on top of the command's own budget. */
const REPLY_MARGIN_MS = 15_000;

let serverDownAt = 0;

/** Shifu's one shell client: every command of every tab goes through here
    (tests/shell.test.mjs refuses a second). `timeoutMs` is told to all three
    that can cut the call: the engine, which kills the command at its own 30 s
    unless asked for longer; the data channel; and the fetch, which has no
    deadline of its own.

    Never throws. A command the engine killed comes back `exit_code: -1`; a call
    that got no answer comes back `{ failed: true, exit_code: -1, stdout: '',
    stderr: <why> }` and is said in a toast, unless `quiet`. Ask `whyFailed`
    before reading empty output as "nothing there". */
export async function bash(command, { timeoutMs = DEFAULT_MS, sessionId, quiet = false } = {}) {
  const body = { project_root: '/tmp', command, skill_name: 'apple-shifu', timeout_ms: timeoutMs };
  if (sessionId) body.session_id = sessionId;
  const wait = timeoutMs + REPLY_MARGIN_MS;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), wait);
  try {
    const resp = await fetch('/api/bash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [BUDGET_HEADER]: String(wait) },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    if (!resp.ok) return { failed: true, exit_code: -1, stdout: '', stderr: `Linggen answered ${resp.status}` };
    return await resp.json();
  } catch (e) {
    const why = ctl.signal.aborted ? `no answer in ${Math.round(wait / 1000)} s` : e?.message || String(e);
    console.warn(`Shifu: no answer for \`${command.slice(0, 60)}\`:`, why);
    if (!quiet && Date.now() - serverDownAt > 5000) {   // one message per outage, not per call
      serverDownAt = Date.now();
      flashToast('Linggen server unreachable — try again in a moment');
    }
    return { failed: true, exit_code: -1, stdout: '', stderr: why };
  } finally {
    clearTimeout(timer);
  }
}

/** Why a command did not do its work, or '' when it did. */
export function whyFailed(res) {
  if (!res?.failed && res?.exit_code === 0) return '';
  return (res?.stderr || '').trim() || `exit ${res?.exit_code}`;
}

/** Run a command whose work must land; throws with the reason when it did not. */
export async function mustRun(command, options) {
  const res = await bash(command, options);
  const why = whyFailed(res);
  if (why) throw new Error(why);
  return res;
}

/** Write a JSON file under `dir` in chunks — /api/bash has a command-length
    ceiling, and a selection list can be thousands of paths. Throws when a part
    did not land: the next command would act on the list left from before. */
export async function writeJsonFile(dir, name, obj) {
  const json = JSON.stringify(obj);
  await mustRun(`mkdir -p "${dir}" && : > "${dir}/${name}"`);
  for (let i = 0; i < json.length; i += 40000) {
    await mustRun(`printf '%s' ${shellEsc(json.slice(i, i + 40000))} >> "${dir}/${name}"`);
  }
  await mustRun(`printf '\\n' >> "${dir}/${name}"`);
}

/** Write one path per line — the list format every files.sh subcommand takes.
    Throws like writeJsonFile. */
export async function writeLines(dir, name, lines, options) {
  await mustRun(`mkdir -p "${dir}" && : > "${dir}/${name}"`, options);
  const chunk = [];
  let len = 0;
  const flush = async () => {
    if (!chunk.length) return;
    await mustRun(`printf '%s\\n' ${chunk.map(shellEsc).join(' ')} >> "${dir}/${name}"`, options);
    chunk.length = 0;
    len = 0;
  };
  for (const line of lines) {
    chunk.push(line);
    len += line.length + 4;
    if (len > 30000) await flush();
  }
  await flush();
}

// ── formatting ──

export function fmtBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

export function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function abbrevPath(p) {
  return String(p).replace(/^\/Users\/[^/]+/, '~');
}

/** The calendar day here (`2026-12-22`), never the UTC one: an evening's scan is
    today's. `at` is a Date or milliseconds. */
export function localDay(at = Date.now()) {
  const d = new Date(at);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function relAge(epochSeconds) {
  if (!epochSeconds) return '';
  const days = Math.round((Date.now() / 1000 - epochSeconds) / 86400);
  if (days > 365) return `${Math.round(days / 365)}yr`;
  if (days > 30) return `${Math.round(days / 30)}mo`;
  return `${Math.max(0, days)}d`;
}

// ── dialogs and toasts ──

export function confirmDialog(messageHtml, actionLabel, danger = false) {
  return new Promise((resolve) => {
    const box = document.createElement('div');
    box.className = 'media-lightbox';
    box.innerHTML = `
      <div class="media-confirm">
        <div>${messageHtml}</div>
        <div class="row">
          <button class="media-cta ghost sm" id="cf-no">Cancel</button>
          <button class="media-cta sm${danger ? ' danger' : ''}" id="cf-yes">${esc(actionLabel)}</button>
        </div>
      </div>`;
    const done = (v) => { box.remove(); resolve(v); };
    box.onclick = (e) => { if (e.target === box) done(false); };
    box.querySelector('#cf-no').onclick = () => done(false);
    box.querySelector('#cf-yes').onclick = () => done(true);
    document.body.appendChild(box);
  });
}

/** Lightweight bottom toast. Returns {update, done, close}. `done` swaps to a
    final message and auto-dismisses; pass an {label, fn} action to keep the
    toast up with a button (e.g. "Free up phone" after a backup). */
export function showToast(msg, spinner = false) {
  let el = document.getElementById('media-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'media-toast';
    el.className = 'media-toast';
    document.body.appendChild(el);
  }
  const render = (m, sp) => { el.innerHTML = `${sp ? '<span class="media-spin"></span>' : ''}<span>${esc(m)}</span>`; };
  render(msg, spinner);
  return {
    update: (m) => render(m, true),
    done: (m, action = null) => {
      render(m, false);
      if (action) {
        const btn = document.createElement('button');
        btn.className = 'media-cta sm';
        btn.style.margin = '0 0 0 10px';
        btn.textContent = action.label;
        btn.onclick = () => { el.remove(); action.fn(); };
        el.appendChild(btn);
        setTimeout(() => el.remove(), 30000);
      } else {
        setTimeout(() => el.remove(), 4500);
      }
    },
    close: () => el.remove(),
  };
}

export function flashToast(msg) {
  const t = showToast(msg);
  t.done(msg);
  return t;
}
