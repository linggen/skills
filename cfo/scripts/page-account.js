// page-account.js — whose data this page holds.
//
// The same file in every app that keeps its data per account; tests/page-account.test.mjs at the
// repo root holds the copies together: change all of them or none.
//
// A page can stay open while this Mac signs in to another account. What it holds — in memory, on the
// screen, in this browser's storage — is of the account it was opened for. So:
//   - every shell command it sends names its app, and the engine tells the command that account's
//     data folder (LINGGEN_APP_DATA, see data-root);
//   - a command runs only while that folder is the one the page was opened for; when it is not, or
//     the window comes back to the front and it is not, the page starts again;
//   - what the app keeps in the browser's storage (keys `<app>:…`, `<app>.…`) is kept apart by account.
// The page never asks who the account is, only whether the data folder is still the same one.

const CHANGED = 97; // the exit code of a command refused because the folder is another one now
const ASK = 'printf %s "$LINGGEN_APP_DATA"';

// Single-quoted for the shell.
const quoted = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/// The storage name of a data folder: its path when it is an account's own root (the engine's
/// doc/skill-spec.md § Data per account), one word for the place every app had before there were any.
const placeOf = (root) => (/\/accounts\/[^/]+\/apps\/[^/]+\/data\/?$/.test(root) ? root : 'home');

/// Put this app's keys of the account that used this browser before aside, and bring back those of
/// the account `root` is of. True when the account is another one than last time.
export function settleStorage(app, root, store) {
  const mark = `account-of:${app}`;
  const now = placeOf(root);
  const was = store.getItem(mark) ?? 'home';
  if (now === was) return false;
  const aside = (place) => `aside:${app}:${place}:`;
  const names = Array.from({ length: store.length }, (_, i) => store.key(i));
  const move = (from, to) => {
    const value = store.getItem(from);
    store.removeItem(from);
    try { store.setItem(to, value); } catch { /* storage is full: gone, never the next account's */ }
  };
  for (const k of names) if (k.startsWith(`${app}:`) || k.startsWith(`${app}.`)) move(k, aside(was) + k);
  for (const k of names) if (k.startsWith(aside(now))) move(k, k.slice(aside(now).length));
  store.setItem(mark, now);
  return true;
}

export function pageAccount(app, page = globalThis) {
  let folder = null; // the promise of the folder the page was opened for
  let leaving = false;

  const startAgain = () => {
    if (leaving) return;
    leaving = true;
    page.location?.reload();
  };

  async function shell(command, { cwd = '/tmp', timeoutMs } = {}) {
    const body = { project_root: cwd, command, skill_name: app };
    if (timeoutMs) body.timeout_ms = timeoutMs;
    const res = await page.fetch('/api/bash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`bash ${res.status}`);
    const out = await res.json();
    if (out.exit_code === CHANGED) {
      startAgain();
      throw new Error('this Mac is signed in to another account now');
    }
    if (out.exit_code && out.exit_code !== 0) throw new Error(out.stderr?.trim() || `bash exit ${out.exit_code}`);
    return out.stdout || '';
  }

  async function ask() {
    const root = (await shell(ASK)).trim();
    try { if (settleStorage(app, root, page.localStorage)) startAgain(); } catch { /* no storage here */ }
    page.addEventListener?.('focus', check);
    return root;
  }

  /// The folder this page was opened for, asked once; a failed ask is asked again.
  const opened = () => (folder ??= ask().catch((e) => { folder = null; throw e; }));

  async function check() {
    const was = await opened().catch(() => null);
    const now = was === null ? null : await shell(ASK).catch(() => null);
    if (now !== null && now.trim() !== was) startAgain();
  }

  /// One shell command of this page. Throws its stderr on a non-zero exit.
  /// /api/bash joins its own wrapper on with `;`, so a command must not end in
  /// a newline or a bare `&`: trimmed here.
  async function runBash(command, opts) {
    const root = await opened();
    const same = `[ "$LINGGEN_APP_DATA" = ${quoted(root)} ] || exit ${CHANGED}`;
    return shell(`${same}\n${String(command).trim()}`, opts);
  }

  /// Before the page's own modules read the browser's storage: the account is
  /// known and its storage is in place. Never fails the page (a place that may
  /// not run a command, such as a phone, has its own storage).
  const settled = () => opened().then(() => (leaving ? new Promise(() => {}) : undefined), () => undefined);

  return { runBash, opened, settled, check };
}
