// CFO orchestrator. The page is split in two:
//   FIXED   — everything numeric (cards, charts, lists), rendered HERE from the
//             ledger. Deterministic, free, private; the agent cannot touch it.
//   DYNAMIC — the #insights region, updated ONLY by the agent via PageUpdate
//             (month narratives, goal cards, drafts). See SKILL.md schema.
// Statements are parsed + redacted in-browser; raw files never reach the model.
import '/shared/chat-bridge.js'; // sets window.LinggenUI
import { listSkillSessions } from '/shared/api.js';
import { analyzeCsv, orientTransactions, categorize, cleanMerchant, amortize, debtPlan } from './analyze.js';
import { stampQuest, publishDue, dueFacts } from './quest.js';
import { DATA_SHELL } from './data-root.js';
import { worldOf } from './world.js';
import { guessType, labelFromFilename, bestAccountMatch } from './accounts.js';
import { toLedgerRows, mergeImport, onFileIds, idsToRevert, reportFromLedger, viewFromLedger, detectTransfers, stampCurrencies, ruleKey, isStatementArtifact } from './ledger.js';
import { hashId } from './hash.js';
import { CURRENCY_CODES as ALL_CURRENCY_CODES, currencyForLocale, accountCurrency, currencyUnconfirmed, importCurrencyCells, seedAccountCurrencies, accountHints, migrateLedgerText, parseEcbXml, parseBocValet, ECB_URL, BOC_URL } from './currency.js';
import { Register, overridesOf, budgetsOf, commitmentsOf, accountsOf, externalOf, activeRows, investmentsOf, seedFromLegacy, saveRegisterFile, updateJsonFile, lockedUpdate } from './lww.js';
import { initInvestments, renderInvestView, leaveInvestView, reportSaved, holdingsIn, proposeHoldings, chipsNow as investChipsNow } from './investments.js';
import { reportChips, spendChips, txnChips, commitChips } from './chips.js';
import { initWeekly, renderWeekly } from './weekly.js';
import { importStatus, importNote, pageDidLine, paymentState, PAY_STATES } from './page-did.js';
import { compose, layoutOf, FOCUS_IDS } from './compose.js';
import { t, has, catLabel, intlLocale, loadLanguage, applyI18n } from './strings.js';
// An account type in the page's language; one the code doesn't know stays as stored.
const acctTypeLabel = (type) => (has(`ui.acctType.${type}`) ? t(`ui.acctType.${type}`) : type);

// In-page confirm — window.confirm is a silent no-op inside the app shell
// (its WKWebView implements no confirm panel: returns false, no dialog),
// so render a tiny modal instead. Works identically in the browser.
function confirmDialog(message) {
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;';
    const card = document.createElement('div');
    card.style.cssText = 'background:#fff;color:#1e293b;border-radius:12px;padding:16px;width:320px;max-width:90vw;font:13px/1.5 -apple-system,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.2);';
    if (matchMedia('(prefers-color-scheme: dark)').matches) { card.style.background = '#1c1c1c'; card.style.color = '#e2e8f0'; }
    const msg = document.createElement('div');
    msg.style.cssText = 'white-space:pre-wrap;word-break:break-word;';
    msg.textContent = message;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:14px;';
    const done = (ok) => { ov.remove(); resolve(ok); };
    const mk = (label, ok, style) => {
      const b = document.createElement('button');
      b.textContent = label; b.style.cssText = style; b.onclick = () => done(ok);
      return b;
    };
    row.append(
      mk(t('common.cancel'), false, 'padding:6px 12px;border-radius:8px;border:0;background:transparent;color:inherit;font-weight:600;cursor:pointer;'),
      mk(t('common.ok'), true, 'padding:6px 12px;border-radius:8px;border:0;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;'),
    );
    card.append(msg, row);
    ov.append(card);
    ov.onclick = (e) => { if (e.target === ov) done(false); };
    document.body.append(ov);
  });
}

// In-page text prompt — window.prompt is a silent no-op in the app shell's
// WKWebView (returns null, no panel), so it can never collect input there.
// Same modal chrome as confirmDialog; resolves the trimmed value or null.
function promptDialog(message, initial = '') {
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;';
    const card = document.createElement('div');
    card.style.cssText = 'background:#fff;color:#1e293b;border-radius:12px;padding:16px;width:320px;max-width:90vw;font:13px/1.5 -apple-system,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.2);';
    if (matchMedia('(prefers-color-scheme: dark)').matches) { card.style.background = '#1c1c1c'; card.style.color = '#e2e8f0'; }
    const msg = document.createElement('div');
    msg.style.cssText = 'white-space:pre-wrap;word-break:break-word;margin-bottom:10px;';
    msg.textContent = message;
    const input = document.createElement('input');
    input.type = 'text'; input.value = initial;
    input.style.cssText = 'width:100%;box-sizing:border-box;padding:6px 8px;border-radius:8px;border:1px solid #94a3b8;background:transparent;color:inherit;font:inherit;';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:14px;';
    const done = (val) => { ov.remove(); resolve(val); };
    const mk = (label, val, style) => {
      const b = document.createElement('button');
      b.textContent = label; b.style.cssText = style; b.onclick = () => done(val);
      return b;
    };
    const okBtn = mk(t('common.ok'), undefined, 'padding:6px 12px;border-radius:8px;border:0;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;');
    okBtn.onclick = () => done(input.value.trim() || null);
    row.append(
      mk(t('common.cancel'), null, 'padding:6px 12px;border-radius:8px;border:0;background:transparent;color:inherit;font-weight:600;cursor:pointer;'),
      okBtn,
    );
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); done(input.value.trim() || null); }
      else if (e.key === 'Escape') { e.preventDefault(); done(null); }
    });
    card.append(msg, input, row);
    ov.append(card);
    ov.onclick = (e) => { if (e.target === ov) done(null); };
    document.body.append(ov);
    input.focus(); input.select();
  });
}


const SKILL = 'cfo';
const DATA = DATA_SHELL; // shell text (data-root.js): the shell expands it when a command runs
let chat = null;
// Explicit override only: in app mode, a per-skill localStorage choice the
// user made in CFO's own picker. Otherwise stays empty so the engine falls
// through to the user's global default model (Settings → Models) — same as
// core-mode sessions.
const APP_MODE = new URLSearchParams(location.search).get('app_mode') === '1';
let MODEL_ID = '';

// ── persisted UI prefs — one versioned blob, restored across restarts ────────
const UI_KEY = 'cfo:ui';
const loadUi = () => { try { return JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch { return {}; } };
const saveUi = (patch) => { try { localStorage.setItem(UI_KEY, JSON.stringify({ ...loadUi(), ...patch, v: 1 })); } catch { /* ignore */ } };

// Page state: full ledger + accounts in memory; RANGE drives the fixed view.
// LEDGER is the ACTIVE view of RAW_LEDGER — reverted rows dropped, corrections
// applied — so every reader below sees what the report sees. Rebuilt by
// applyEdits() after any register write.
let RAW_LEDGER = [];
let LEDGER = [];
let ACCOUNTS = {};
// Every edit the user makes lives here as a timestamped cell (data/edits.json),
// the same register the phone writes — see lww.js. It is the AUTHORITY for
// corrections, merchant rules, budgets, commitment terms, account fields and
// reverts; config.json keeps only settings (currency, folder-watch).
let EDITS = new Register('mac');
// Time-range selection restored from cfo:ui; a stale custom range is
// re-validated against the ledger's months in resumeState().
// Same default the phone ships with, so a fresh device on either side frames
// the same months rather than inviting "these don't match".
const DEFAULT_RANGE = { preset: '3M', from: null, to: null };
let RANGE = loadUi().range?.preset ? loadUi().range : { ...DEFAULT_RANGE };
let INSIGHTS = [];
let REVIEW_PENDING = false; // a review was just triggered — Insights cleared, awaiting the agent's cards
let REVIEW_TIMER = null;    // safety net: if the agent answers without pushing cards, stop hanging
let REVIEW_NOCARDS = false; // last review came back without cards (it's in the chat)
let SUGGESTIONS = []; // agent-teacher proposals awaiting a tap (transfers/income — they move totals)
let LAST_AUTO_APPLIED = 0; // category proposals auto-applied in the last batch (don't move totals)
let LAST_VIEW = null; // most recent computed view — read by openReminders
let FULL_VIEW = null; // full-history view — commitments ignore the range slicer
let COMMITMENTS = {}; // user-entered terms per merchant key (register `com:` cells)
let ANOM_DISMISSED = new Set(); // dismissed anomaly ids (data/anomalies-dismissed.json)
let WATCH = { enabled: false, folder: '~/Downloads', globs: '*.csv,*.pdf' }; // folder-watch auto-import (config.json)
let WATCH_SEEN = {}; // path -> "mtime:size" already processed (data/watch-state.json)
let WATCH_TIMER = null, WATCH_BUSY = false;

// The page sends this after an import that left uncategorized rows. The agent
// reads the redacted work list (LatestAnalysis.unclassified) + the user's vocab
// (LatestAnalysis.vocab) and replies ONLY via PageUpdate body.suggestions — the
// page validates each against the real ledger before showing the Review card.
const CLASSIFY_PROMPT = 'Categorize my uncategorized transactions. Call LatestAnalysis, then for EACH merchant in `unclassified`: pick the best fit from `vocab.categories`, or "transfer" for a credit-card payment / account transfer, or "income" for money received, or "savings" for money put into an investment / retirement account. If nothing fits, propose a short lowercase new category and set isNew:true. Use ONLY merchant strings exactly as they appear in `unclassified`. Reply by calling PageUpdate with body.suggestions = [{merchant, type, isNew?, reason}] and nothing else — no insight cards, no prose.';

async function runBash(command) {
  const res = await fetch('/api/bash', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project_root: '/tmp', command }),
  });
  if (!res.ok) throw new Error(`bash ${res.status}`);
  const body = await res.json();
  if (body.exit_code && body.exit_code !== 0) throw new Error(body.stderr || `bash exit ${body.exit_code}`);
  return body.stdout || '';
}

// Today as the person's calendar has it. toISOString is UTC: an evening in
// the Americas would already read as tomorrow.
function localToday(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Config-driven: currency symbol + user category overrides (seeded by install.sh).
let CURRENCY = '$';
let CURRENCY_CODE = 'USD';
let CATEGORY_OVERRIDES = null;
let BUDGETS = {}; // per-category monthly caps (register `bud:` cells) — the UI is the only writer
// The person's answers about accounts that aren't imported (register `ext:`
// cells): counterparty key -> 'mine' | 'household'. 'household' makes money
// in from that account income.
let EXTERNAL = {};
const CURRENCY_CODES = ['USD', 'CAD', 'CNY', 'EUR', 'GBP', 'JPY', 'AUD', 'HKD', 'INR', 'KRW'];
const currencySymbol = (code) => ({
  USD: '$', CAD: '$', AUD: '$', GBP: '£', EUR: '€', JPY: '¥',
  CNY: '¥', RMB: '¥', HKD: 'HK$', INR: '₹', KRW: '₩',
}[(code || '').toUpperCase()] || '$');
// The currency the page is showing, from the report (never the setting alone):
// one currency → its symbol, exactly as before; several → every figure names
// its code ("CAD 3,200 · USD 450"), because "$" alone would be a lie.
let VIEW_CUR = null;
let MULTI_CUR = false;
const curPrefix = (code) => (MULTI_CUR ? `${code || VIEW_CUR || CURRENCY_CODE} ` : (code ? currencySymbol(code) : CURRENCY));
const money = (n, code) => `${curPrefix(code)}${Math.round(Number(n) || 0).toLocaleString(intlLocale())}`;
// Subscription amounts are small and cents-meaningful ($16.49 → $18.99 is the
// whole story of a price hike) — exact for those, whole dollars elsewhere.
const moneyExact = (n, code) => `${curPrefix(code)}${(Number(n) || 0).toLocaleString(intlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// "CAD 3,200 · USD 450" — per-currency figures side by side, never summed.
const perCurrency = (v, pick, fmt = money) => (v.currencies || []).map((c) => fmt(pick(v.by_currency?.[c] || {}) || 0, c)).join(' · ');
const setViewCurrency = (v) => {
  MULTI_CUR = (v?.currencies || []).length > 1;
  VIEW_CUR = v?.currency || CURRENCY_CODE;
  CURRENCY = currencySymbol(VIEW_CUR);
};
const analyzeOpts = () => ({
  categoryOverrides: CATEGORY_OVERRIDES,
  commitments: Object.keys(COMMITMENTS).length ? COMMITMENTS : null,
  marketBenchmark: MARKET,
  budgets: Object.keys(BUDGETS).length ? BUDGETS : null,
  homeCurrency: CURRENCY_CODE,
  fx: FX,
  externalAccounts: Object.keys(EXTERNAL).length ? EXTERNAL : null,
});

// ── Exchange rates — only when the accounts hold more than one currency.
// ECB daily reference rates (keyless, ~30 currencies), the Bank of Canada's
// Valet as the fallback; cached a day in data/fx.json. No user data leaves.
let FX = null;
const accountCurrencies = () => new Set(
  [...new Set([...Object.keys(ACCOUNTS), ...LEDGER.map((r) => r.account)])]
    .map((id) => accountCurrency(ACCOUNTS[id], CURRENCY_CODE).currency).filter(Boolean),
);
async function loadFx() {
  try {
    const cache = await readJson(`${DATA}/fx.json`, null);
    if (cache && cache.rates) FX = cache;
    if (accountCurrencies().size < 2) return;
    if (cache && cache.fetched_at && Date.now() - new Date(cache.fetched_at).getTime() < 20 * 3600000) return;
    let fx = parseEcbXml(await runBash(`curl -s --max-time 8 "${ECB_URL}" || true`));
    if (!fx) fx = parseBocValet(await runBash(`curl -s --max-time 8 "${BOC_URL}" || true`));
    if (!fx) return; // no rate today: the page shows per-currency figures and says so
    FX = { ...fx, fetched_at: new Date().toISOString() };
    await writeB64(`${DATA}/fx.json`, `${JSON.stringify(FX, null, 2)}\n`);
    refreshView();
    await rebuildReport();
  } catch (e) { console.warn('[cfo] fx', e); }
}

// ── Market benchmark — anonymous public posted-rate averages; no user data
// in the request. CAD: Bank of Canada 5-yr conventional; USD: Freddie Mac
// PMMS 30-yr. Cached a week (both publish weekly). Other currencies: none.
let MARKET = null;
const MARKET_SOURCES = {
  CAD: {
    cmd: 'curl -s --max-time 8 "https://www.bankofcanada.ca/valet/observations/V80691335/json?recent=1"',
    parse: (out) => {
      const o = (JSON.parse(out).observations || [])[0];
      const rate = o && Number(o.V80691335 && o.V80691335.v);
      return rate > 0 ? { rate, date: o.d, label: '5-yr posted avg', source: 'Bank of Canada' } : null;
    },
  },
  USD: {
    cmd: 'curl -s --max-time 8 "https://www.freddiemac.com/pmms/docs/PMMS_history.csv" | tail -1',
    parse: (out) => {
      const f = out.trim().split(',').map((s) => s.replace(/"/g, ''));
      const rate = Number(f[1]);
      return rate > 0 ? { rate, date: f[0], label: '30-yr fixed avg', source: 'Freddie Mac' } : null;
    },
  },
};

async function loadMarketRate() {
  const src = MARKET_SOURCES[CURRENCY_CODE];
  MARKET = null;
  if (!src) return;
  try {
    const cache = await readJson(`${DATA}/market-rates.json`, null);
    if (cache && cache.currency === CURRENCY_CODE && cache.fetched_at
      && Date.now() - new Date(cache.fetched_at).getTime() < 7 * 86400000) {
      MARKET = cache;
      return;
    }
    const m = src.parse(await runBash(src.cmd));
    if (!m) return;
    MARKET = { ...m, currency: CURRENCY_CODE, fetched_at: new Date().toISOString() };
    await writeB64(`${DATA}/market-rates.json`, JSON.stringify(MARKET, null, 2));
    await rebuildReport(); // agent sees it
    if (VIEW_MODE === 'commit') renderCommitView();
  } catch (e) { console.warn('[cfo] market rate', e); }
}

async function loadConfig() {
  try {
    const out = await runBash(`cat "$HOME/.linggen/skills/${SKILL}/config.json" 2>/dev/null || true`);
    const cfg = out.trim() ? JSON.parse(out) : {};
    // No setting yet: the locale's region says, then USD.
    CURRENCY_CODE = (cfg.currency || currencyForLocale(navigator.language) || 'USD').toUpperCase();
    CURRENCY = currencySymbol(CURRENCY_CODE);
    // category_overrides / budgets used to live here; they are register cells
    // now (loadEdits migrates the old fields once). config.json keeps settings.
    WATCH = { enabled: !!cfg.watch_enabled, folder: cfg.watch_folder || '~/Downloads', globs: cfg.watch_globs || '*.csv,*.pdf' };
  } catch (e) { console.warn('[cfo] config load', e); }
}

function setStatus(msg, isError) {
  const el = document.getElementById('status');
  el.textContent = msg || '';
  el.hidden = !msg;
  el.classList.toggle('error', !!isError);
}

// ── Store: year-partitioned JSONL ledger + accounts + provenance, all via
// /api/bash (coreutils only). Files hold REDACTED data; raw statements never land.
async function readText(path) {
  return (await runBash(`cat "${path}" 2>/dev/null || true`)).trim();
}
/// Write a whole file through a temp file + rename; APPEND straight through.
///
/// `>` truncates the live file before a byte of the new one lands, and this
/// machine can be put to sleep, lose power, or have the app killed inside that
/// window. `edits.json` is every budget, rule and correction the user has ever
/// made, and a truncated one is not a smaller register — it is an unreadable
/// one, which also fail-closes the phone's sync forever (see cfo_sync.dart).
/// `rename` on the same filesystem is atomic, so a reader sees the whole old
/// file or the whole new one. Appends stay appends: the ledger is line-oriented
/// and every reader on both sides already drops a torn last line.
async function writeB64(path, text, append) {
  const b64 = btoa(unescape(encodeURIComponent(text)));
  const write = append
    ? `printf '%s' "${b64}" | base64 --decode >> "${path}"`
    : `printf '%s' "${b64}" | base64 --decode > "${path}.tmp" && mv -f "${path}.tmp" "${path}"`;
  await runBash(`mkdir -p "$(dirname "${path}")" && ${write}`);
}
/// A fact for Ling: what the page just did, read once with her next
/// LatestAnalysis (latest.sh hands the notes over and clears them). No model
/// turn — she says it in her words when she next speaks, if it matters.
function tellLing(verb, what) {
  return writeB64(`${DATA}/page-did.jsonl`, pageDidLine(verb, what, new Date().toISOString()), true).catch(() => {});
}
async function readJson(path, fallback) {
  const t = await readText(path);
  try { return t ? JSON.parse(t) : fallback; } catch { return fallback; }
}

// ── The edit register (data/edits.json) ────────────────────────────────────
// One cell per edit, each stamped — so this Mac and a paired phone merge
// per-field instead of one side's file winning wholesale. See lww.js.

/// This machine's id: the LWW tiebreak, not a secret. Written once, next to the
/// register, so it survives across sessions.
async function deviceId() {
  const existing = (await readText(`${DATA}/device-id`)).trim();
  if (existing) return existing;
  const id = `mac-${hashId(`${navigator.userAgent}|${Date.now()}|${Math.random()}`)}`;
  await writeB64(`${DATA}/device-id`, `${id}\n`);
  return id;
}

/// Load the register, filling in anything the legacy files still hold that it
/// doesn't. The old files are left untouched: nothing is lost if you roll back
/// to an older CFO.
///
/// This runs on EVERY load, not just when the register is empty, because the
/// register may exist without this machine ever having migrated — a paired
/// phone creates `edits.json` the first time it syncs. Seeding only fills keys
/// the register has never held (see seedFromLegacy), so it re-seeds nothing and
/// resurrects nothing the user removed.
async function loadEdits(rows) {
  const state = await readJson(`${DATA}/edits.json`, null);
  const reg = new Register(await deviceId(), state);
  const cfg = await readJson(`$HOME/.linggen/skills/${SKILL}/config.json`, {});
  const before = reg.size;
  seedFromLegacy(reg, {
    overrides: cfg.category_overrides,
    budgets: cfg.budgets,
    commitments: await readJson(`${DATA}/commitments.json`, {}),
    accounts: await readJson(`${DATA}/accounts.json`, {}),
    rows,
  });
  if (reg.size > before) await saveEdits(reg);
  return reg;
}

/// Persist the register — merging what is on disk back in FIRST.
///
/// This page reads `edits.json` once, at load, and rewrites it whole. A paired
/// phone writes that same file every time it syncs, so without this merge our
/// next save would erase everything it pushed since we loaded — silently, and
/// including tombstones, so a budget the user deleted on the phone would come
/// back from the dead. The phone guards its own write with a compare-and-swap;
/// this is the other half, and it has to be a merge rather than a swap because
/// this page is long-lived: the window is not milliseconds, it is however long
/// the tab has been open.
///
/// Merging is the same per-cell LWW the phone runs, just from this side —
/// idempotent, so it can never lose a cell, and it drags `lastTs` past
/// everything the phone stamped, so this machine's next edit sorts after what
/// it has just seen.
///
/// The re-read, merge and atomic write happen under the file lock Settings
/// takes too (saveRegisterFile, lww.js), with a checksum guard for the phone.
async function saveEdits(reg = EDITS) {
  const took = await saveRegisterFile(runBash, `${DATA}/edits.json`, reg);
  // A merged cell may have moved something the page is rendering off — re-derive
  // so the page can never show a value the file doesn't hold.
  if (took && reg === EDITS) applyEdits();
}

/// Re-read the files a paired phone also writes, and re-derive from them.
///
/// The phone appends ledger rows and merges the register straight into these
/// files. This page read them once at load, so anything that landed since is
/// invisible here — and a report rebuilt from that stale picture gets written
/// back over the phone's, which is how the CFO agent ends up answering from
/// numbers the user already corrected. Two `cat`s, idempotent, LWW does the
/// rest. Returns whether anything moved, so a caller can re-render.
async function refreshShared() {
  const rowsBefore = RAW_LEDGER.length;
  RAW_LEDGER = await loadLedger();
  const disk = await readJson(`${DATA}/edits.json`, null);
  const took = disk ? EDITS.mergeState(disk) : 0;
  applyEdits();
  return took > 0 || RAW_LEDGER.length !== rowsBefore;
}

/// The agent's copy of the numbers, rebuilt from CURRENT shared state. Every
/// path that changes those inputs goes through here rather than calling
/// saveReport directly, so the file can never be written from a stale ledger.
async function rebuildReport() {
  if (await refreshShared()) refreshView(); // never leave the page behind the file
  if (LEDGER.length) await saveReport(reportFromLedger(LEDGER, ACCOUNTS, analyzeOpts()));
}

/// Re-derive the page's view of the register: the projections the renderers
/// read, and the active ledger.
function applyEdits() {
  const ov = overridesOf(EDITS);
  CATEGORY_OVERRIDES = Object.keys(ov).length ? ov : null;
  BUDGETS = budgetsOf(EDITS);
  COMMITMENTS = commitmentsOf(EDITS);
  ACCOUNTS = accountsOf(EDITS);
  EXTERNAL = externalOf(EDITS);
  LEDGER = activeRows(EDITS, RAW_LEDGER);
  noteChoresDue();
}

/// Each chore's `due` from what the page holds (quest.js publishDue): an
/// account to review, a transaction left in Other, an investment, a ledger
/// imported before. Settled a moment after the last change; silent.
let DUE_TIMER = null;
function noteChoresDue() {
  clearTimeout(DUE_TIMER);
  DUE_TIMER = setTimeout(() => {
    const uncategorised = LEDGER.filter((row) => !row.transfer && row.amount < 0 && effCategory(row) === 'other').length;
    publishDue(runBash, dueFacts({ ledger: LEDGER, accounts: ACCOUNTS, uncategorised, investments: investmentsOf(EDITS) }));
  }, 1500);
}

/// Write one cell and re-derive. `save=false` batches several writes into one
/// file write (the caller then awaits saveEdits itself).
async function setEdit(key, value, save = true) {
  EDITS.set(key, value);
  applyEdits();
  if (save) await saveEdits();
}

const loadInsights = () => readJson(`${DATA}/insights.json`, []);
const saveInsights = () => writeB64(`${DATA}/insights.json`, JSON.stringify(INSIGHTS));

async function loadLedger() {
  const out = await runBash(`cat "${DATA}"/ledger/*.jsonl 2>/dev/null || true`);
  const rows = [], seen = new Set();
  for (const line of out.split('\n')) {
    const s = line.trim();
    if (!s) continue;
    try {
      const r = JSON.parse(s);
      // Defense-in-depth: never let a duplicate-id line (from a past concurrent
      // append) become two LEDGER rows — that would double-count money. The
      // import lock prevents the race; this keeps any pre-existing dup harmless.
      if (r && r.id != null) { if (seen.has(r.id)) continue; seen.add(r.id); }
      rows.push(r);
    } catch { /* skip bad line */ }
  }
  return rows;
}
async function appendLedgerRows(rows) {
  const byYear = {};
  for (const r of rows) { const y = (r.date || '').slice(0, 4) || 'undated'; (byYear[y] ||= []).push(r); }
  for (const [y, rs] of Object.entries(byYear)) {
    await writeB64(`${DATA}/ledger/${y}.jsonl`, rs.map((r) => JSON.stringify(r)).join('\n') + '\n', true);
  }
}
async function appendImport(entry) {
  const log = await readJson(`${DATA}/imports.json`, []);
  log.push(entry);
  await writeB64(`${DATA}/imports.json`, JSON.stringify(log, null, 2));
  await writeWorld(log);
}

// CFO's line in the world block (world.js — no money fact in it), kept beside
// the import log it is read from: rewritten when an import lands or is undone,
// and only when its body changes. Never fails the import it follows.
async function writeWorld(log) {
  try {
    const next = worldOf(log);
    if (JSON.stringify(await readJson(`${DATA}/world.json`, null)) === JSON.stringify(next)) return;
    await writeB64(`${DATA}/world.json`, `${JSON.stringify(next, null, 2)}\n`);
  } catch { /* the next import writes it again */ }
}

// The single redacted report the agent reads via LatestAnalysis (latest.sh).
// Aggregates (totals/by_month/by_category/top_merchants/subscriptions) cover the
// full ledger, but the raw transaction list is windowed to the recent ~90 days
// so the agent's context doesn't grow with years of history.
const AGENT_TXN_DAYS = 90;
function trimForAgent(r) {
  const txns = r.transactions || [];
  const end = r.date_range && r.date_range.end;
  if (!end || !txns.length) return r;
  const cutoff = new Date(new Date(end).getTime() - AGENT_TXN_DAYS * 86400000).toISOString().slice(0, 10);
  const recent = txns.filter((t) => t.date && t.date >= cutoff);
  return {
    ...r,
    transactions: recent,
    transactions_window: { from: cutoff, to: end, included: recent.length, total: txns.length },
  };
}
// Dismissed anomalies disappear for the agent too — "I said that's fine"
// must stick on both surfaces.
const filterAnomalies = (r) => ({ ...r, anomalies: (r.anomalies || []).filter((a) => !ANOM_DISMISSED.has(a.id)) });

// Distinct spend merchants the deterministic layer left as "other" — the work
// list for the agent-teacher. Computed over the FULL ledger (not the range
// view) so a quiet month doesn't hide them. detectTransfers is idempotent.
function computeResidual() {
  stampCurrencies(LEDGER, ACCOUNTS, CURRENCY_CODE); // as the report does: currencies first, then
  detectTransfers(LEDGER, ACCOUNTS, 5, CATEGORY_OVERRIDES, FX, EXTERNAL); // pairing (across currencies too)
  const agg = new Map();
  for (const r of LEDGER) {
    if (r.transfer || r.amount >= 0) continue;
    const merchant = cleanMerchant(r.merchant); // group raw variants under one clean name
    const cat = r.category || categorize(merchant, CATEGORY_OVERRIDES);
    if (cat !== 'other') continue;
    const e = agg.get(merchant) || { merchant, count: 0, total: 0 };
    e.count++; e.total = Math.round((e.total - r.amount) * 100) / 100; agg.set(merchant, e);
  }
  return [...agg.values()].sort((a, b) => b.total - a.total);
}
// The user's classification vocabulary handed to the agent so it MAPS to what
// exists instead of inventing near-duplicate categories.
const vocabForAgent = () => ({
  categories: knownCategories().filter((c) => !RULE_CLASSES.has(c)),
  transfer_keywords: Object.entries(CATEGORY_OVERRIDES || {}).filter(([, v]) => v === 'transfer').map(([k]) => k),
});
const saveReport = (r) => {
  const out = trimForAgent(filterAnomalies(r));
  out.unclassified = computeResidual(); // agent-teacher work list (redacted merchants only)
  out.vocab = vocabForAgent();
  return writeB64(`${DATA}/report.json`, JSON.stringify(out));
};

// ── Account resolution: known fingerprint → silent fast path; anything else
// goes through the import-review staging page (Transactions tab).

// The file name suggests the account (accounts.js): the one whose label it
// names, else a new one labelled and typed from it — dates, months and
// "statement" dropped, so a monthly file lands on last month's account.

// ── Import-review staging (replaces the old account modal) ──
// One file at a time; resolves with the chosen accountId or null on cancel.
let STAGING = null;

// Serializes the ledger read→merge→append critical section so a manual import
// and a folder-watch tick (or two quick drops) can never read the same
// `existing` and both append overlapping rows → double-counted money. A failed
// import must not wedge the queue, hence the .catch swallow on the chain.
let IMPORT_LOCK = Promise.resolve();
function withImportLock(fn) {
  const run = IMPORT_LOCK.then(fn, fn);
  IMPORT_LOCK = run.then(() => {}, () => {});
  return run;
}

function stageImport(ctx) {
  // A review is already open — never clobber its STAGING (that strands the
  // first import's resolve, hanging it forever). Ask the user to finish first.
  if (STAGING) {
    setStatus(t('ui.stage.busy', { file: ctx.filename }));
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const match = bestAccountMatch(ctx.filename, ACCOUNTS, ctx.kind, ctx.fingerprint);
    STAGING = {
      ...ctx,
      // Default to the pre-filled New account (label + type guessed from the
      // filename) so the transaction count + preview show immediately. Leaving
      // it unselected showed "0 / Pick an account to preview", which read as
      // "empty file". The account picker is still right there to switch/merge.
      accountId: match || '__new__',
      newLabel: labelFromFilename(ctx.filename),
      newType: guessType(ctx.filename, ctx.kind),
      catEdits: {},
      resolve,
    };
    switchView('txn');
  });
}

function stagingPreview() {
  const s = STAGING;
  const isNew = s.accountId === '__new__';
  const type = isNew ? s.newType : (ACCOUNTS[s.accountId]?.type || 'credit');
  const id = isNew ? (s.fingerprint || `acct_${hashId(s.newLabel + s.newType)}`) : s.accountId;
  const oriented = s.accountId ? orientTransactions(s.transactions, type).transactions : s.transactions;
  const rows = s.accountId ? toLedgerRows(oriented, id) : [];
  const onFile = onFileIds(LEDGER, rows); // by id, or merchant-blind for a row whose text changed
  return { oriented, rows, dup: rows.filter((r) => onFile.has(r.id)).length, onFile };
}

function renderStaging() {
  const s = STAGING;
  const el = document.getElementById('txn-staging');
  const cats = knownCategories();
  const { oriented, rows, dup, onFile } = stagingPreview();
  const fresh = rows.length - dup;
  const fileTag = s.fileCount > 1 ? ` <span class="hint inline">${t('ui.stage.fileOf', { i: s.fileIdx + 1, n: s.fileCount })}</span>` : '';
  el.innerHTML = `
    <h2>${t('ui.stage.title', { file: esc(s.filename) })}${fileTag}</h2>
    <p class="hint">${s.fingerprint ? t('ui.stage.newAcct') : t('ui.stage.noNumber')}</p>
    ${(s.notes || []).filter((n) => ['imp.datesDmy', 'imp.datesMdy', 'imp.oneSign'].some((k) => n === t(k))).map((n) => `<p class="hint warn">${esc(n)}</p>`).join('')}
    <div class="stage-accts">
      ${Object.entries(ACCOUNTS).filter(([, a]) => a?.label).map(([id, a]) => `
        <label class="acct-opt"><input type="radio" name="st-acct" value="${esc(id)}" ${s.accountId === id ? 'checked' : ''}> <span>${esc(a.label)}</span> <span class="acct-type">${esc(acctTypeLabel(a.type))}</span></label>`).join('')}
      <label class="acct-opt"><input type="radio" name="st-acct" value="__new__" ${s.accountId === '__new__' ? 'checked' : ''}> ${t('ui.stage.newAccount')}
        <input id="st-label" type="text" value="${esc(s.newLabel)}" ${s.accountId === '__new__' ? '' : 'disabled'}>
        <select id="st-type" ${s.accountId === '__new__' ? '' : 'disabled'}>
          ${['credit', 'checking', 'savings'].map((v) => `<option value="${v}" ${v === (s.newType) ? 'selected' : ''}>${t(`ui.acctTypeLong.${v}`)}</option>`).join('')}
        </select>
      </label>
    </div>
    ${s.accountId ? `<p class="stage-count">${t('ui.stage.count', { n: rows.length })} — <b>${t('ui.stage.fresh', { n: fresh })}</b>${dup ? ` · ${t('ui.stage.dup', { n: dup })}` : ''}</p>` : `<p class="stage-count hint">${t('ui.stage.pick')}</p>`}
    <div id="stage-table">${s.accountId ? `
      <table><thead><tr><th>${t('ui.th.date')}</th><th>${t('ui.th.merchant')}</th><th class="num">${t('ui.th.amount')}</th><th>${t('ui.th.category')}</th></tr></thead><tbody>
      ${oriented.map((tx, i) => {
        const isDup = onFile.has(rows[i]?.id);
        const cat = s.catEdits[i] || tx.category || (tx.amount < 0 ? categorize(tx.merchant, CATEGORY_OVERRIDES) : 'income');
        const catCell = isDup ? `<span class="tag">${t('ui.tag.duplicate')}</span>`
          : (tx.amount >= 0 ? `<span class="tag">${catLabel('income')}</span>`
            : `<select class="cat-sel st" data-i="${i}">${cats.map((c) => `<option value="${esc(c)}" ${c === cat ? 'selected' : ''}>${esc(catLabel(c))}</option>`).join('')}<option value="__new__">${t('ui.cat.newOpt')}</option></select>`);
        return `<tr class="${isDup ? 'dup' : ''}"><td>${esc(tx.date || '—')}</td><td class="m" title="${esc(tx.merchant)}">${esc(cleanMerchant(tx.merchant))}</td><td class="num ${tx.amount < 0 ? 'neg' : 'pos'}">${tx.amount < 0 ? '−' : '+'}${moneyExact(Math.abs(tx.amount))}</td><td>${catCell}</td></tr>`;
      }).join('')}</tbody></table>` : ''}</div>
    <div class="stage-actions">
      <button class="btn ghost" id="st-cancel">${t('common.cancel')}</button>
      <button class="btn" id="st-import" ${s.accountId ? '' : 'disabled'}>${t('ui.stage.importN', { n: fresh })}</button>
    </div>`;

  el.querySelectorAll('input[name=st-acct]').forEach((rb) => rb.addEventListener('change', () => {
    s.accountId = rb.value;
    renderStaging();
  }));
  el.querySelector('#st-label')?.addEventListener('input', (e) => { s.newLabel = e.target.value; });
  el.querySelector('#st-label')?.addEventListener('focus', () => { if (s.accountId !== '__new__') { s.accountId = '__new__'; renderStaging(); } });
  el.querySelector('#st-type')?.addEventListener('change', (e) => { s.newType = e.target.value; renderStaging(); });
  el.querySelectorAll('.cat-sel.st').forEach((sel) => sel.addEventListener('change', async () => {
    let v = sel.value;
    if (v === '__new__') {
      v = ((await promptDialog(t('ui.cat.newPrompt'))) || '').trim().toLowerCase();
      if (!v) { renderStaging(); return; }
    }
    s.catEdits[+sel.dataset.i] = v;
    renderStaging();
  }));
  el.querySelector('#st-cancel').addEventListener('click', () => finishStaging(null));
  el.querySelector('#st-import').addEventListener('click', async () => {
    const isNew = s.accountId === '__new__';
    let id = s.accountId;
    if (isNew) {
      const label = (s.newLabel || 'Account').trim();
      id = s.fingerprint || `acct_${hashId(label + s.newType)}`;
      EDITS.set(`acc:${id}|label`, label);
      EDITS.set(`acc:${id}|type`, s.newType);
      if (s.fingerprint) EDITS.set(`acc:${id}|numbered`, 'true'); // known by its number (accounts.js bestAccountMatch)
      applyEdits();
      await saveEdits();
    }
    for (const [i, cat] of Object.entries(s.catEdits)) s.transactions[+i].category = cat;
    finishStaging(id);
  });
}

function finishStaging(result) {
  const s = STAGING;
  STAGING = null;
  document.getElementById('txn-staging').hidden = true;
  document.getElementById('txn-browse').hidden = false;
  switchView('report');
  s.resolve(result);
}

// ── Transactions browse: full ledger table + category corrections ──
let TXN_FILTERS = { month: '', account: '', category: '', q: '' };
const BUILTIN_CATS = ['fees', 'dining', 'groceries', 'transport', 'subscriptions', 'utilities', 'housing', 'shopping', 'health', 'travel', 'other'];

function knownCategories() {
  const set = new Set(BUILTIN_CATS);
  if (CATEGORY_OVERRIDES) Object.values(CATEGORY_OVERRIDES).forEach((c) => set.add(String(c)));
  for (const r of LEDGER) if (r.category) set.add(r.category);
  return [...set].sort();
}

const effCategory = (r) => (r.saved ? 'saved' : r.transfer ? 'transfer' : r.amount >= 0 ? 'income' : (r.category || categorize(cleanMerchant(r.merchant), CATEGORY_OVERRIDES)));

function renderTxnView() {
  document.getElementById('txn-staging').hidden = !STAGING;
  document.getElementById('txn-browse').hidden = !!STAGING;
  if (STAGING) { renderStaging(); return; }
  renderImportHistory();
  renderAccounts();
  stampCurrencies(LEDGER, ACCOUNTS, CURRENCY_CODE); // as the report does: currencies first, then
  detectTransfers(LEDGER, ACCOUNTS, 5, CATEGORY_OVERRIDES, FX, EXTERNAL); // pairing (across currencies too)
  const cats = knownCategories();
  const f = TXN_FILTERS;
  const months = [...new Set(LEDGER.filter((r) => r.date).map((r) => r.date.slice(0, 7)))].sort().reverse();
  let rows = LEDGER.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if (f.month) rows = rows.filter((r) => r.date && r.date.startsWith(f.month));
  if (f.account) rows = rows.filter((r) => r.account === f.account);
  if (f.category) rows = rows.filter((r) => effCategory(r) === f.category);
  if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter((r) => cleanMerchant(r.merchant).toLowerCase().includes(q) || r.merchant.toLowerCase().includes(q)); }
  const MAX = 500;
  const shown = rows.slice(0, MAX);

  document.getElementById('txn-filters').innerHTML = `
    <select id="tf-month"><option value="">${t('ui.tf.allMonths')}</option>${months.map((m) => `<option value="${m}" ${f.month === m ? 'selected' : ''}>${monthYear(m)}</option>`).join('')}</select>
    <select id="tf-acct"><option value="">${t('ui.tf.allAccounts')}</option>${Object.entries(ACCOUNTS).map(([id, a]) => `<option value="${esc(id)}" ${f.account === id ? 'selected' : ''}>${esc(a.label)}</option>`).join('')}</select>
    <select id="tf-cat"><option value="">${t('ui.tf.allCats')}</option>${['income', 'transfer', 'saved', ...cats].map((c) => `<option value="${esc(c)}" ${f.category === c ? 'selected' : ''}>${esc(catLabel(c))}</option>`).join('')}</select>
    <input id="tf-q" type="search" placeholder="${t('ui.tf.search')}" value="${esc(f.q)}">
    <span class="hint">${t('ui.tf.records', { n: rows.length })}${rows.length > MAX ? t('ui.tf.showing', { n: MAX }) : ''}</span>`;
  const re = () => renderTxnView();
  document.getElementById('tf-month').addEventListener('change', (e) => { f.month = e.target.value; re(); });
  document.getElementById('tf-acct').addEventListener('change', (e) => { f.account = e.target.value; re(); });
  document.getElementById('tf-cat').addEventListener('change', (e) => { f.category = e.target.value; re(); });
  const tfq = document.getElementById('tf-q');
  tfq.addEventListener('change', (e) => { f.q = e.target.value; re(); });   // commit on Enter/blur
  tfq.addEventListener('search', (e) => { f.q = e.target.value; re(); });   // native ✕ clear / Enter
  // Re-render on clear-to-empty even if `search` doesn't fire — but NOT on every
  // keystroke (a full re-render rebuilds this input and would steal focus).
  tfq.addEventListener('input', (e) => { if (e.target.value === '' && f.q !== '') { f.q = ''; re(); } });

  document.getElementById('txn-table').innerHTML = rows.length ? `
    <table><thead><tr><th>${t('ui.th.date')}</th><th>${t('ui.th.merchant')}</th><th>${t('ui.th.account')}</th><th class="num">${t('ui.th.amount')}</th><th>${t('ui.th.category')}</th></tr></thead><tbody>
    ${shown.map((r) => {
    const lbl = r.saved ? `⤓ ${t('ui.cat.saved')}` : r.transfer ? `⇄ ${catLabel('transfer')}` : catLabel(effCategory(r));
    // Every row is editable: a transfer can be reclassified back to real spend,
    // any row can be marked a transfer/payment. Click opens the picker combobox.
    const catCell = `<button class="cat-pick${r.transfer ? ' is-transfer' : ''}" data-id="${esc(r.id)}">${esc(lbl)}<span class="caret">▾</span></button>`;
    return `<tr><td>${esc(r.date || '—')}</td><td class="m" title="${esc(r.merchant)}">${esc(cleanMerchant(r.merchant))}</td><td>${esc(ACCOUNTS[r.account]?.label || r.account)}</td><td class="num ${r.amount < 0 ? 'neg' : 'pos'}">${r.amount < 0 ? '−' : '+'}${moneyExact(Math.abs(r.amount), r.currency)}</td><td>${catCell}</td></tr>`;
  }).join('')}</tbody></table>` : `<p class="hint">${t('ui.tf.none')}</p>`;

  document.querySelectorAll('#txn-table .cat-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = LEDGER.find((r) => r.id === btn.dataset.id);
      if (row) openCatPicker(btn, row);
    });
  });
}

// ── Category / transfer picker — a searchable combobox shared across rows ──
// One popover, anchored under the clicked cell. Type to filter the vocab; pick a
// category, mark the row a Transfer/Payment (excluded from spend/income), or add
// a brand-new category. Every pick writes a rule that applies to past + future
// matching rows — this is how CFO learns the user's vocabulary over time.
const TRANSFER_OPT = () => ({ value: 'transfer', label: t('ui.cat.transferOpt'), special: true });
const INCOME_OPT = () => ({ value: 'income', label: catLabel('income'), special: true });
const SAVINGS_OPT = () => ({ value: 'savings', label: t('ui.cat.savingsOpt'), special: true });
// Values that are a class of money, not a spend category: always a rule.
const RULE_CLASSES = new Set(['transfer', 'income', 'savings']);

function catOptions(row) {
  if (row.amount >= 0) return [INCOME_OPT(), TRANSFER_OPT()];
  const cats = knownCategories().filter((c) => !RULE_CLASSES.has(c));
  return [...cats.map((c) => ({ value: c, label: catLabel(c) })), TRANSFER_OPT(), SAVINGS_OPT()];
}

let CAT_POP = null;
function openCatPicker(anchor, row) {
  if (!CAT_POP) { CAT_POP = document.createElement('div'); CAT_POP.id = 'cat-pop'; CAT_POP.hidden = true; document.body.appendChild(CAT_POP); }
  const pop = CAT_POP;
  const opts = catOptions(row);
  const cur = row.saved ? 'savings' : row.transfer ? 'transfer' : effCategory(row);
  let active = 0, items = opts;
  const rect = anchor.getBoundingClientRect();
  pop.style.left = `${Math.max(8, rect.left + window.scrollX)}px`;
  pop.style.top = `${rect.bottom + window.scrollY + 4}px`;
  pop.hidden = false;
  pop.innerHTML = `<input class="cat-q" type="text" placeholder="${t('ui.cat.searchAdd')}" autocomplete="off"><ul class="cat-list"></ul>`;
  const q = pop.querySelector('.cat-q');
  const list = pop.querySelector('.cat-list');

  const render = () => {
    const term = q.value.trim().toLowerCase();
    items = opts.filter((o) => o.label.toLowerCase().includes(term) || o.value.toLowerCase().includes(term));
    const exact = opts.some((o) => o.value.toLowerCase() === term);
    if (term && !exact && row.amount < 0) items = [...items, { value: term, label: t('ui.cat.addNew', { term }), isNew: true }];
    active = Math.max(0, Math.min(active, items.length - 1));
    list.innerHTML = items.map((o, i) =>
      `<li class="${o.special ? 'special' : ''}${o.isNew ? ' newcat' : ''}${i === active ? ' active' : ''}${o.value === cur ? ' current' : ''}" data-i="${i}">${esc(o.label)}</li>`).join('');
  };
  render();

  const close = () => { pop.hidden = true; pop.innerHTML = ''; document.removeEventListener('mousedown', onDoc, true); };
  const onDoc = (e) => { if (!pop.contains(e.target) && e.target !== anchor) close(); };
  const choose = (o) => {
    close();
    if (!o) return;
    const val = o.isNew ? o.value.toLowerCase() : o.value;
    if (RULE_CLASSES.has(val) || row.transfer) stampSort(row);
    // transfer/income/savings, and un-transferring a heuristic transfer, all
    // need a RULE (a per-row category would just get re-flagged on reload).
    if (RULE_CLASSES.has(val) || row.transfer) applyRule(row, val);
    else askScope(anchor, row, val); // plain category — offer rule vs this-row
  };
  document.addEventListener('mousedown', onDoc, true);
  q.addEventListener('input', () => { active = 0; render(); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { active = Math.min(active + 1, items.length - 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = Math.max(active - 1, 0); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { choose(items[active]); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); }
  });
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li'); if (!li) return;
    e.preventDefault(); choose(items[+li.dataset.i]);
  });
  q.focus();
}

// Sorting a row that sat uncategorized is the quest fact (quest.js) — read
// before the edit lands. A correction of an already-sorted row is not.
function stampSort(row) {
  if (!row.transfer && row.amount < 0 && effCategory(row) === 'other') stampQuest(runBash, 'cfo-sort');
}

// Transfer / income picks are always a remembered rule (a per-row transfer can't
// persist — flags are recomputed from the full ledger each load).
async function applyRule(row, val) { return applyRuleByMerchant(row.merchant, val); }

// Write a merchant -> classification rule (a category, or 'transfer'/'income')
// and recompute. `recompute=false` lets a batch apply many then recompute once.
// Keyed by ruleKey (ledger.js): the cleaned, lowercased name the categorizer
// matches. EVERY path that writes an `ov:` rule goes through here.
async function applyRuleByMerchant(merchant, val, recompute = true) {
  await setEdit(`ov:${ruleKey(merchant)}`, val);
  if (recompute) await afterCategoriesChanged();
}

// Import history with per-import revert. Imports made before undo existed have
// no recorded ids — shown but marked not-revertible (honest about the limit).
// ── Accounts: each one's currency, a plain control. An assumed or unclear
// currency shows as such with a Confirm beside it — the one-tap fix.
function renderAccounts() {
  const el = document.getElementById('txn-accounts');
  if (!el) return;
  // Accounts in use: a label or rows in the report. An undone import's account
  // keeps only its seeded currency cells — nothing to show.
  const ids = [...new Set([...Object.keys(ACCOUNTS), ...LEDGER.map((r) => r.account)])]
    .filter((id) => id && (ACCOUNTS[id]?.label || LEDGER.some((r) => r.account === id)));
  if (!ids.length) { el.innerHTML = ''; return; }
  const codes = [...new Set([CURRENCY_CODE, ...ALL_CURRENCY_CODES])];
  el.innerHTML = `
    <h2>${t('ui.accts.title')}</h2>
    <div class="imports">
      ${ids.map((id) => {
    const a = ACCOUNTS[id] || {};
    const c = accountCurrency(a, CURRENCY_CODE);
    const unsure = currencyUnconfirmed(c.source);
    const n = LEDGER.filter((r) => r.account === id).length;
    const why = t(`ui.accts.src.${['ambiguous', 'assumed', 'user'].includes(c.source) ? c.source : 'statement'}`);
    return `<div class="import-row acct-row">
        <span class="imp-file">${esc(a.label || id)}</span>
        <span class="imp-meta">${esc(a.type ? acctTypeLabel(a.type) : '—')} · ${t('ui.stage.count', { n })} · ${esc(why)}</span>
        <span class="acct-cur-wrap">
          <select class="acct-cur${unsure ? ' unsure' : ''}" data-id="${esc(id)}" aria-label="${esc(t('ui.accts.curOf', { acct: a.label || id }))}">
            ${codes.map((k) => `<option ${k === c.currency ? 'selected' : ''}>${k}</option>`).join('')}
          </select>
          ${unsure ? `<button class="chip acct-ok" data-id="${esc(id)}" data-cur="${esc(c.currency || '')}">${t('ui.accts.confirm')}</button>` : ''}
        </span>
      </div>`;
  }).join('')}
    </div>`;
  el.querySelectorAll('.acct-cur').forEach((sel) => sel.addEventListener('change', () => setAccountCurrency(sel.dataset.id, sel.value)));
  el.querySelectorAll('.acct-ok').forEach((b) => b.addEventListener('click', () => { b.disabled = true; setAccountCurrency(b.dataset.id, b.dataset.cur); }));
}

async function renderImportHistory() {
  const el = document.getElementById('import-history');
  const log = (await readJson(`${DATA}/imports.json`, [])).slice().reverse();
  if (!log.length) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <h2>${t('ui.imports.title')}</h2>
    <div class="imports">
      ${log.map((e) => {
    const when = (e.at || '').slice(0, 10);
    const acct = ACCOUNTS[e.account]?.label || e.account || '—';
    const revertible = !e.reverted && Array.isArray(e.added_ids) && e.added_ids.length;
    const tail = e.reverted ? `<span class="tag">${t('ui.imports.reverted')}</span>`
      : revertible ? `<button class="chip undo" data-id="${esc(e.id)}">${t('ui.imports.undo')}</button>`
        : '<span class="hint">—</span>';
    return `<div class="import-row${e.reverted ? ' reverted' : ''}">
        <span class="imp-file">${esc(e.file || 'import')}</span>
        <span class="imp-meta">${esc(acct)} · ${t('ui.imports.added', { n: e.added ?? '?' })} · ${esc(when)}</span>
        ${tail}
      </div>`;
  }).join('')}
    </div>`;
  el.querySelectorAll('.undo').forEach((b) => b.addEventListener('click', async () => {
    if (!(await confirmDialog(t('ui.imports.undoConfirm')))) return;
    b.disabled = true;
    await undoImport(b.dataset.id);
  }));
}

// "Always for this merchant" writes a config override rule (fixes past AND
// future records); "just this transaction" stores the category on the row.
function askScope(anchor, row, cat) {
  const pop = document.getElementById('scope-pop');
  const r = anchor.getBoundingClientRect();
  pop.style.left = `${Math.max(8, r.right + window.scrollX - 280)}px`;
  pop.style.top = `${r.bottom + window.scrollY + 6}px`;
  pop.hidden = false;
  pop.innerHTML = `
    <b>${t('ui.scope.head', { cat: esc(catLabel(cat)) })}</b>
    <label><input type="radio" name="scope" value="rule" checked> ${t('ui.scope.rule', { merchant: esc(row.merchant.slice(0, 36)) })}</label>
    <label><input type="radio" name="scope" value="row"> ${t('ui.scope.row')}</label>
    <div class="modal-actions"><button class="btn ghost" id="scope-cancel">${t('common.cancel')}</button><button class="btn" id="scope-apply">${t('ui.scope.apply')}</button></div>`;
  const close = () => { pop.hidden = true; pop.innerHTML = ''; };
  pop.querySelector('#scope-cancel').onclick = () => { close(); renderTxnView(); };
  pop.querySelector('#scope-apply').onclick = async () => {
    const scope = pop.querySelector('input[name=scope]:checked').value;
    close();
    stampSort(row);
    if (scope === 'rule') {
      // Same key every rule path writes (cleaned + lowercased) — the one the
      // categorizer matches.
      await applyRuleByMerchant(row.merchant, cat, false);
    } else {
      // The row keeps its imported category on disk; the correction is a cell,
      // so it merges with the phone's and can be cleared without a rewrite.
      await setEdit(`cat:${row.id}`, cat);
    }
    await afterCategoriesChanged();
  };
}

// Serialize every config.json read-modify-write so concurrent savers (a
// currency switch here, a folder-watch toggle in Settings) can't each read the
// same file and clobber the other's field. updateJsonFile (lww.js) orders
// writers on this page AND takes the file lock the Settings page takes, then
// writes atomically.
function updateConfig(mutate) {
  const run = updateJsonFile(runBash, `$HOME/.linggen/skills/${SKILL}/config.json`, mutate);
  run.catch((e) => { console.warn('[cfo] config write', e); });
  return run;
}


async function afterCategoriesChanged() {
  await rebuildReport(); // agent sees corrections too
  refreshView();
  if (VIEW_MODE === 'txn') renderTxnView();
}

// ── Import: parse → resolve account → orient signs → reconcile → render.
async function importFile(file, fileIdx = 0, fileCount = 1, opts = {}) {
  const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
  let transactions, fingerprint = null, notes = [], detected = { currency: null, ambiguous: [] }, kind = null;
  if (isPdf) {
    const { pdfToTransactions } = await import('./pdf-import.js');
    const res = await pdfToTransactions(await file.arrayBuffer());
    transactions = res.transactions; notes = res.notes || [];
    detected = { currency: res.currency || null, ambiguous: res.currency_ambiguous || [] };
    kind = res.kind || null;
  } else {
    const r = analyzeCsv(await file.text(), analyzeOpts());
    if (r.errors && r.errors.length) throw new Error([...(r.notes || []), ...r.errors].join(' '));
    transactions = r.transactions; fingerprint = r.account_fingerprint; notes = r.notes || [];
    detected = { currency: r.currency || null, ambiguous: r.currency_ambiguous || [] };
    kind = r.kind || null; // card or bank, when the columns say (analyze.js csvKind)
  }
  if (!transactions || !transactions.length) {
    throw new Error([...(notes.length ? notes : [t('ui.imp.noTxns')])].join(' '));
  }

  let accountId = fingerprint && ACCOUNTS[fingerprint] ? fingerprint : null; // known → fast path
  if (!accountId) {
    // Folder-watch only auto-imports files for accounts it already knows — it
    // never pops the account modal unprompted (a stray CSV stays untouched).
    if (opts.autoOnly) return { file: file.name, skipped: 'unknown-account' };
    accountId = await stageImport({ transactions, fingerprint, kind, notes, filename: file.name, fileIdx, fileCount });
    if (!accountId) { setStatus(t('ui.imp.skipped', { file: file.name })); return { file: file.name, skipped: true }; }
  }

  // Some cards export charges as positive (Amex style) — orient now that the
  // user has told us the account type, so spend/income don't land swapped.
  const oriented = orientTransactions(transactions, ACCOUNTS[accountId]?.type);
  if (oriented.flipped) notes.push(t('ui.imp.flipped'));

  // The account's currency: what this statement says, unless the person set
  // it; a statement that says nothing leaves the home currency, assumed.
  const curCells = Object.entries(importCurrencyCells(ACCOUNTS[accountId], detected, CURRENCY_CODE));
  if (curCells.length) {
    for (const [f, v] of curCells) EDITS.set(`acc:${accountId}|${f}`, v);
    applyEdits();
    await saveEdits();
  }
  const acctCur = accountCurrency(ACCOUNTS[accountId], CURRENCY_CODE);
  if (acctCur.source === 'ambiguous') notes.push(t('ui.imp.curUnclear', { codes: detected.ambiguous.join(' / ') }));
  const incoming = toLedgerRows(oriented.transactions, accountId, acctCur.currency);
  // The read→merge→append runs under the import lock: the next importer re-reads
  // `existing` only after this append lands, so overlapping rows dedup instead of
  // double-appending. LEDGER is set here too, inside the serialized section.
  const { added, ids } = await withImportLock(async () => {
    const existing = await loadLedger();
    // Re-importing a file you reverted brings it back: its rows are already on
    // file, so the tombstone has to lift — and the lifted rows count as this
    // import's additions, so it reads "N new" and can be undone again.
    const merge = mergeImport(existing, incoming, (id) => EDITS.get(`del:${id}`) === true);
    if (merge.added.length) await appendLedgerRows(merge.added);
    RAW_LEDGER = merge.merged;
    for (const r of merge.restored) EDITS.remove(`del:${r.id}`);
    applyEdits();
    if (merge.restored.length) await saveEdits();
    return { added: merge.fresh, ids: merge.ids };
  });
  // Record the exact ids this import added so it can be reverted later. id is a
  // local timestamp-ish token (Date.now is fine in the browser; this is UI state).
  const importId = `imp_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
  await appendImport({ id: importId, file: file.name, account: accountId, added: added.length, rows: incoming.length, added_ids: added.map((r) => r.id), row_ids: ids, at: new Date().toISOString() });
  if (added.length) stampQuest(runBash, 'cfo-import'); // new rows landed — the quest fact (quest.js)

  await loadFx(); // a second currency may have just arrived
  await rebuildReport(); // agent's full-history copy
  refreshView();
  const dup = incoming.length - added.length;
  const head = dup ? t('ui.imp.doneDup', { n: added.length, dup }) : t('ui.imp.done', { n: added.length });
  setStatus([head, ...notes].join(' '));
  return { file: file.name, label: ACCOUNTS[accountId]?.label || accountId, added: added.length, dup, importId };
}

// ── Undo import: remove exactly the rows an import added, rewrite affected year
// files, prune a now-empty account, mark the log entry reverted. Deterministic.
async function undoImport(importId) {
  const log = await readJson(`${DATA}/imports.json`, []);
  const entry = log.find((e) => e.id === importId);
  if (!entry || entry.reverted || !Array.isArray(entry.added_ids) || !entry.added_ids.length) return false;
  // Only rows no other live import still holds — an overlapping statement's
  // rows stay in the report.
  const ids = idsToRevert(log, importId);
  for (const id of ids) EDITS.set(`del:${id}`, true);
  applyEdits();
  // Drop the account if this import created it and nothing else uses it.
  if (entry.account && !LEDGER.some((r) => r.account === entry.account)) {
    for (const f of Object.keys(ACCOUNTS[entry.account] || {})) EDITS.remove(`acc:${entry.account}|${f}`);
    applyEdits();
  }
  await saveEdits();
  entry.reverted = true;
  entry.reverted_at = new Date().toISOString();
  await writeB64(`${DATA}/imports.json`, JSON.stringify(log, null, 2));
  await writeWorld(log);
  await rebuildReport();
  refreshView();
  if (VIEW_MODE === 'txn') renderTxnView();
  const kept = entry.added_ids.length - ids.length;
  setStatus(kept > 0 ? t('ui.imp.revertedKept', { file: entry.file, n: ids.length, kept }) : t('ui.imp.reverted', { file: entry.file, n: ids.length }));
  tellLing('undo', `reverted the import of ${entry.file}: ${ids.length} transactions removed${kept > 0 ? `, ${kept} kept because another import holds them` : ''}`);
  return true;
}

// ── Currency migration: every account gets a currency cell (detected from its
// label and imported file names, else the home currency, assumed — seed cells
// any real edit outranks), and every ledger row carries its account's
// currency. Idempotent: a second run seeds nothing and rewrites no file. Row
// ids are never touched (they hash date|merchant|amount, not currency).
async function migrateCurrencies() {
  const log = await readJson(`${DATA}/imports.json`, []);
  const ids = [...new Set([...Object.keys(ACCOUNTS), ...RAW_LEDGER.map((r) => r.account)])];
  if (seedAccountCurrencies(EDITS, ids, CURRENCY_CODE, (id) => accountHints(id, ACCOUNTS[id], log))) {
    applyEdits();
    await saveEdits();
  }
  await migrateLedgerRows();
}

async function migrateLedgerRows() {
  const files = (await runBash(`ls "${DATA}"/ledger/*.jsonl 2>/dev/null || true`)).split('\n').map((f) => f.trim()).filter(Boolean);
  let changed = false;
  for (const f of files) {
    await lockedUpdate(runBash, f, (text) => {
      const next = migrateLedgerText(text, ACCOUNTS, CURRENCY_CODE);
      if (next != null) changed = true;
      return next;
    });
  }
  if (changed) { RAW_LEDGER = await loadLedger(); applyEdits(); }
}

// The person's one tap: an account's currency, set by them, sticks — no
// statement overrides it (currency.js importCurrencyCells).
async function setAccountCurrency(id, code) {
  EDITS.set(`acc:${id}|currency`, code);
  EDITS.set(`acc:${id}|currency_source`, 'user');
  applyEdits();
  await saveEdits();
  await migrateLedgerRows();
  await loadFx();
  await rebuildReport();
  refreshView();
  if (VIEW_MODE === 'txn') renderTxnView();
}

// Re-render the saved ledger on open, so the user lands on their picture and
// the report survives /clear, refresh, and the 24h session rollover.
async function resumeState() {
  try {
    RAW_LEDGER = await loadLedger();
    EDITS = await loadEdits(RAW_LEDGER);
    applyEdits(); // ACCOUNTS / COMMITMENTS / BUDGETS / overrides / LEDGER
    await migrateCurrencies();
    INSIGHTS = await loadInsights();
    SUGGESTIONS = await loadSuggestions();
    ANOM_DISMISSED = new Set(await readJson(`${DATA}/anomalies-dismissed.json`, []));
    // Clean up any historical duplicates (pre-dedup saves) + legacy tones.
    const seen = new Set();
    INSIGHTS = INSIGHTS.filter((c) => {
      const k = `${c.title}|${c.body}`;
      if (seen.has(k)) return false;
      seen.add(k);
      c.tone = normalizeTone(c.tone);
      return true;
    });
    // A restored custom range may not overlap the ledger anymore (data
    // deleted / re-imported since) — fall back to the default preset.
    if (RANGE.preset === 'custom') {
      const months = [...new Set(LEDGER.filter((r) => r.date).map((r) => r.date.slice(0, 7)))].sort();
      if (!months.length || RANGE.to < months[0] || RANGE.from > months[months.length - 1]) {
        RANGE = { ...DEFAULT_RANGE };
        saveUi({ range: RANGE });
      }
    }
    // saveReport, not rebuildReport: this function IS the read of both shared
    // files, three lines up. Re-reading them here would just double the boot cost.
    if (LEDGER.length) await saveReport(reportFromLedger(LEDGER, ACCOUNTS, analyzeOpts()));
    refreshView();
    renderInsights();
  } catch (e) { console.warn('[cfo] resume failed', e); }
}

// ── Month-range selector ──
const PRESETS = [['1M', 1], ['3M', 3], ['6M', 6], ['12M', 12], ['YTD', 0], ['ALL', -1]];

function monthShift(m, delta) {
  const y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + delta;
  const ny = y + Math.floor(mo / 12), nm = ((mo % 12) + 12) % 12;
  return `${ny}-${String(nm + 1).padStart(2, '0')}`;
}
function monthSpan(from, to) {
  const out = [];
  for (let m = from; m <= to && out.length < 240; m = monthShift(m, 1)) out.push(m);
  return out;
}
const monthName = (m) => new Date(m + '-15').toLocaleString(intlLocale(), { month: 'short' });
const monthDay = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(intlLocale(), { month: 'short', day: 'numeric' });
const monthNarrow = (m) => (intlLocale() === 'zh-CN' ? String(+m.slice(5, 7)) : monthName(m).slice(0, 1));
const monthYear = (m) => new Date(m + '-15').toLocaleString(intlLocale(), { month: 'short', year: 'numeric' });

function currentRange(months) {
  if (!months.length) return null;
  const last = months[months.length - 1];
  if (RANGE.preset === 'custom' && RANGE.from && RANGE.to) return { from: RANGE.from, to: RANGE.to };
  if (RANGE.preset === 'ALL') return null;
  if (RANGE.preset === 'YTD') return { from: `${last.slice(0, 4)}-01`, to: last };
  const n = { '1M': 1, '3M': 3, '6M': 6, '12M': 12 }[RANGE.preset] || 12;
  return { from: monthShift(last, -(n - 1)), to: last };
}

function setRange(next) {
  RANGE = next;
  saveUi({ range: next });
  refreshView();
}

function renderRangeBar(view) {
  const chips = document.getElementById('range-chips');
  // The resolved range, on the element, so anything reading the rendered page
  // knows which months these figures cover without re-deriving it from a label.
  const rr = view.range;
  document.getElementById('range-bar').dataset.range = rr ? `${rr.from}..${rr.to}` : 'all';
  chips.innerHTML = PRESETS.map(([p]) =>
    `<button class="chip${RANGE.preset === p ? ' on' : ''}" data-preset="${p}">${t(`ui.range.${p}`)}</button>`).join('');
  chips.querySelectorAll('button').forEach((b) => { b.onclick = () => setRange({ preset: b.dataset.preset }); });
  document.getElementById('range-custom').classList.toggle('on', RANGE.preset === 'custom');

  const r = view.range;
  const months = view.months_available || [];
  const lblEl = document.getElementById('range-label');
  if (r && r.from === r.to && months.length) {
    // Single month → calendar-month stepper, the standard finance-app pattern.
    const first = months[0], last = months[months.length - 1];
    lblEl.innerHTML = `
      <button class="chip step" id="rg-prev" ${r.from <= first ? 'disabled' : ''}>‹</button>
      <b class="rg-month">${monthYear(r.from)}</b>
      <button class="chip step" id="rg-next" ${r.to >= last ? 'disabled' : ''}>›</button>`;
    const step = (d) => {
      const m = monthShift(r.from, d);
      if (m >= first && m <= last) setRange({ preset: 'custom', from: m, to: m });
    };
    lblEl.querySelector('#rg-prev')?.addEventListener('click', () => step(-1));
    lblEl.querySelector('#rg-next')?.addEventListener('click', () => step(1));
  } else {
    lblEl.textContent = r ? `${monthYear(r.from)} – ${monthYear(r.to)}`
      : (months.length ? `${monthYear(months[0])} – ${monthYear(months[months.length - 1])} ${t('ui.range.allTag')}` : '');
  }

  const pop = document.getElementById('range-pop');
  document.getElementById('range-custom').onclick = () => {
    if (!pop.hidden) { pop.hidden = true; return; }
    const opts = (sel) => months.map((m) => `<option value="${m}" ${m === sel ? 'selected' : ''}>${monthYear(m)}</option>`).join('');
    const cur = r || { from: months[0], to: months[months.length - 1] };
    pop.innerHTML = `
      <label>${t('ui.range.from')} <select id="rp-from">${opts(cur.from)}</select></label>
      <label>${t('ui.range.to')} <select id="rp-to">${opts(cur.to)}</select></label>
      <button class="btn" id="rp-apply">${t('ui.scope.apply')}</button>`;
    pop.hidden = false;
    pop.querySelector('#rp-apply').onclick = () => {
      let from = pop.querySelector('#rp-from').value, to = pop.querySelector('#rp-to').value;
      if (from > to) [from, to] = [to, from];
      pop.hidden = true;
      setRange({ preset: 'custom', from, to });
    };
  };
}

// ── Fixed-section renderers ──
// One owner for section visibility — Report vs Transactions tab.
let VIEW_MODE = 'report';
function applyVisibility() {
  const txn = VIEW_MODE === 'txn';
  const commit = VIEW_MODE === 'commit';
  const trends = VIEW_MODE === 'trends';
  const invest = VIEW_MODE === 'invest';
  const away = txn || commit || trends || invest;
  const ownData = txn || commit || invest; // tabs that never show the import empty-state
  document.getElementById('txn').hidden = !txn;
  document.getElementById('commit').hidden = !commit;
  document.getElementById('invest').hidden = !invest;
  document.getElementById('trends').hidden = !trends || !LEDGER.length;
  document.getElementById('report').hidden = away || !LEDGER.length;
  // Trends with no data falls through to the import empty-state.
  document.getElementById('empty-state').hidden = ownData || LEDGER.length > 0;
  document.getElementById('insights-wrap').hidden = away || (!LEDGER.length && !INSIGHTS.length);
  // Report and Trends both read RANGE, so the control belongs to both. It has
  // no meaning on Transactions (its own filters), Commitments (always full
  // history — a cadence can't be seen through a one-month window) or
  // Investments (prices, not statements).
  document.getElementById('range-bar').hidden = ownData || !LEDGER.length;
  renderSuggestions(); // Review card (Report tab only) — self-hides when empty
  watchReportRead();
}

// The quest fact for "read this month's report" (quest.js): the Report tab,
// holding a ledger, in front of the player for REPORT_READ_MS — a page loaded
// out of sight, or flicked past, is not a read. Once a day per page.
const REPORT_READ_MS = 15000;
let READ_TIMER = null;
// The same for Investments (cfo-invest, 2026-11-02: on the Mac too): its tab,
// holding an investment, in front of the player as long.
const READ_QUEST = { report: 'cfo-review', invest: 'cfo-invest' };
const READ_DAYS = {};
const reportInView = () => VIEW_MODE in READ_QUEST && document.visibilityState === 'visible'
  && (VIEW_MODE === 'report' ? LEDGER.length > 0 : Object.keys(investmentsOf(EDITS)).length > 0);
function watchReportRead() {
  const mode = VIEW_MODE;
  if (READ_TIMER || READ_DAYS[mode] === localToday() || !reportInView()) return;
  READ_TIMER = setTimeout(() => {
    READ_TIMER = null;
    if (VIEW_MODE !== mode || READ_DAYS[mode] === localToday() || !reportInView()) return;
    READ_DAYS[mode] = localToday();
    stampQuest(runBash, READ_QUEST[mode]);
  }, REPORT_READ_MS);
}
document.addEventListener('visibilitychange', watchReportRead);

// The buttons above the chat: questions the page writes from what the tab
// shows right now (chips.js), rewritten on every tab switch and redraw.
// Actions — a review, a report check — are buttons on the page, not chips.
const flagged = () => FULL_VIEW && filterAnomalies(FULL_VIEW).anomalies;
const TAB_CHIPS = {
  report: () => reportChips({ view: FULL_VIEW, anomalies: flagged(), money }),
  trends: () => spendChips({ view: FULL_VIEW, money }),
  txn: () => txnChips({
    anomalies: flagged(),
    // What the rollups count: no transfers, no "Closing totals" lines.
    rows: LEDGER.filter((r) => effCategory(r) !== 'transfer' && !isStatementArtifact(r.merchant)),
    recurring: FULL_VIEW?.subscriptions,
    money,
  }),
  commit: () => commitChips({ subs: FULL_VIEW?.subscriptions, commitments: FULL_VIEW?.commitments, money: moneyExact }),
  invest: investChipsNow,
};

let SHOWN_CHIPS = '';
function showTabSuggestions() {
  const items = TAB_CHIPS[VIEW_MODE]?.() || [];
  const key = JSON.stringify(items);
  if (key === SHOWN_CHIPS || !chat?.setSuggestions) return; // unchanged — don't repaint the row
  SHOWN_CHIPS = key;
  chat.setSuggestions(items);
}

function switchView(mode) {
  if (STAGING && mode !== 'txn') return; // an import review is pending — finish or cancel it
  VIEW_MODE = mode;
  document.querySelectorAll('#tabs .tab').forEach((t) => t.classList.toggle('on', t.dataset.view === mode));
  showTabSuggestions();
  applyVisibility();
  if (mode === 'txn') renderTxnView();
  if (mode === 'commit') renderCommitView();
  if (mode === 'invest') { renderInvestView(); renderWeekly(); } else leaveInvestView();
}

function refreshView() {
  applyVisibility();
  if (!LEDGER.length) return;
  // Transfer detection always runs on the full ledger; the range only slices the view.
  const months = [...new Set(LEDGER.filter((r) => r.date).map((r) => r.date.slice(0, 7)))].sort();
  const view = viewFromLedger(LEDGER, ACCOUNTS, analyzeOpts(), currentRange(months));
  setViewCurrency(view);
  LAST_VIEW = view;
  // Commitments always read the full history — a 1-month range can't see a
  // monthly cadence, so the headline card and tab would go blank on short views.
  FULL_VIEW = reportFromLedger(LEDGER, ACCOUNTS, analyzeOpts());
  renderRangeBar(view);
  // Dashboard cards follow the range: a headline with no period attached is
  // unreadable next to another one, which is exactly how the Mac and the phone
  // came to look like they disagreed about the same ledger.
  renderCards(view, FULL_VIEW);
  renderTrendCards(view);
  renderForecast(FULL_VIEW.forecast); // always full-history: cadences need it
  renderBudgets(FULL_VIEW.budgets);   // budgets are current-month by definition
  syncBudgetInsights(FULL_VIEW.budgets);
  renderAnomalies(FULL_VIEW.anomalies);
  renderFirstView();
  renderTrend(view);
  renderFacets(view);
  renderCategories(view);
  renderSubs(view);
  renderPayments(view);
  renderBillCal();
  renderSuggestions(); // the Saved suggestions come from the view
  showTabSuggestions();
  const cats = view.by_category || [];
  setSecSum('breakdown', [
    cats.length ? t('ui.sum.leads', { cat: catLabel(cats[0].category), amt: money(cats[0].spend) }) : '',
    t('ui.sum.subs', { amt: MULTI_CUR ? perCurrency(view, (b) => b.subscription_monthly_total, moneyExact) : moneyExact(view.subscription_monthly_total) }),
  ].filter(Boolean).join(' · '));
  if (VIEW_MODE === 'commit') renderCommitView();
}

// ── Bill calendar: month grid of paid (✓) and expected fixed payments —
// bills out, income in, card payments — this data-month and the next.
let CAL_MONTH = null;
function renderBillCal() {
  const sec = document.querySelector('[data-sec="billcal"]');
  const el = document.getElementById('bill-cal');
  const events = (FULL_VIEW && FULL_VIEW.bill_calendar) || [];
  sec.hidden = !events.length;
  if (!events.length) { el.innerHTML = ''; return; }
  const months = [...new Set(events.map((e) => e.date.slice(0, 7)))].sort();
  if (!CAL_MONTH || !months.includes(CAL_MONTH)) CAL_MONTH = months[0];
  const y = +CAL_MONTH.slice(0, 4), m = +CAL_MONTH.slice(5, 7);
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = localToday();
  const byDay = {};
  for (const e of events) if (e.date.startsWith(CAL_MONTH)) (byDay[+e.date.slice(8)] ||= []).push(e);

  const tipFor = (e) => `${bcLabel(e)}\n${moneyExact(Math.abs(e.amount), e.currency)} — ${e.status === 'paid' ? t('ui.bc.paid', { date: e.date }) : t('ui.bc.expected', { date: e.date })}`;
  const chip = (e) => `<span class="bc-chip ${esc(e.kind)} ${esc(e.status)}" data-tip="${esc(tipFor(e))}">${e.status === 'paid' ? '✓' : ''}${e.amount > 0 ? '+' : ''}${money(Math.abs(e.amount), e.currency)}</span>`;
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push('<div class="bc-cell empty"></div>');
  for (let d = 1; d <= dim; d++) {
    const evs = byDay[d] || [];
    const iso = `${CAL_MONTH}-${String(d).padStart(2, '0')}`;
    cells.push(`<div class="bc-cell${iso === today ? ' today' : ''}">
      <span class="bc-day">${d}</span>
      ${evs.slice(0, 2).map(chip).join('')}${evs.length > 2 ? `<span class="bc-more" data-tip="${esc(evs.slice(2).map(tipFor).join('\n'))}">+${evs.length - 2}</span>` : ''}
    </div>`);
  }
  const mi = months.indexOf(CAL_MONTH);
  el.innerHTML = `
    <div class="bc-head">
      <button class="chip step" id="bc-prev" ${mi <= 0 ? 'disabled' : ''}>‹</button>
      <b>${monthYear(CAL_MONTH)}</b>
      <button class="chip step" id="bc-next" ${mi >= months.length - 1 ? 'disabled' : ''}>›</button>
      <span class="bc-legend"><i class="sw income"></i>${t('ui.bc.income')} <i class="sw bill"></i>${t('ui.bc.bills')} <i class="sw card"></i>${t('ui.bc.cards')}</span>
    </div>
    <div class="bc-grid">
      ${weekdayNames().map((d) => `<div class="bc-dow">${d}</div>`).join('')}
      ${cells.join('')}
    </div>`;
  document.getElementById('bc-prev')?.addEventListener('click', () => { CAL_MONTH = months[mi - 1]; renderBillCal(); });
  document.getElementById('bc-next')?.addEventListener('click', () => { CAL_MONTH = months[mi + 1]; renderBillCal(); });
  const asOf = (FULL_VIEW.forecast && FULL_VIEW.forecast.as_of) || '';
  const nextEv = events.find((e) => e.status === 'expected' && e.date > asOf);
  setSecSum('billcal', nextEv ? t('ui.bc.next', { what: bcLabel(nextEv).slice(0, 24), date: monthDay(nextEv.date) }) : '');
}

// A card payment's label is built in ledger.js as "<card> payment" (it rides
// the report the agent reads too) — the page says it in the page's language.
const bcLabel = (e) => (e.kind === 'card' && / payment$/.test(e.label || '') ? t('ui.bc.cardPay', { card: e.label.slice(0, -8) }) : e.label);
// Sun..Sat, short, in the page's language (2023-01-01 was a Sunday).
const weekdayNames = () => [...Array(7)].map((_, i) => new Date(Date.UTC(2023, 0, 1 + i, 12)).toLocaleDateString(intlLocale(), { weekday: 'short', timeZone: 'UTC' }));

// ── Safe-to-spend: flow-based month forecast, anchored on the data's last day.
function renderForecast(f) {
  const el = document.getElementById('forecast');
  if (!f) { el.innerHTML = ''; return; }
  const fm = (n) => money(n, f.currency);
  // Several currencies: this card is the lead currency's own month.
  const only = MULTI_CUR && f.currency ? ` · ${t('ui.fc.accounts', { cur: f.currency })}` : '';
  const mn = `${monthYear(f.month)}`;
  const dom = (iso) => `~${monthDay(iso)}`;
  const fixedBits = f.upcoming_fixed.slice(0, 3).map((u) => `${esc(u.merchant.slice(0, 22))} ${dom(u.expected)}`).join(' · ');
  const more = f.upcoming_fixed.length > 3 ? ` ${t('ui.more', { n: f.upcoming_fixed.length - 3 })}` : '';
  const staleDays = Math.round((new Date() - new Date(f.as_of)) / 86400000);
  const pos = f.safe_to_spend >= 0;
  el.innerHTML = `
  <div class="fc-card">
    <div class="fc-head">
      <span class="fc-title">${t('ui.fc.title', { month: mn })}${esc(only)}</span>
      <span class="hint">${t('ui.asOf', { date: esc(f.as_of) })}</span>
    </div>
    <div class="fc-hero ${pos ? 'pos' : 'neg'}">${pos ? '' : '−'}${fm(Math.abs(f.safe_to_spend))}</div>
    <div class="fc-lines">
      <div>${t('ui.fc.soFar', { inn: `<b>+${fm(f.income_so_far)}</b>`, out: `<b>−${fm(f.spend_so_far)}</b>` })}${f.expected_income_total ? ` · ${t('ui.fc.expecting', { amt: `<b class="pos-t">+${fm(f.expected_income_total)}</b>` })}` : ''}${f.upcoming_fixed_total ? ` · ${t('ui.fc.fixedDue', { amt: `<b>−${fm(f.upcoming_fixed_total)}</b>` })}${fixedBits ? ` (${fixedBits}${more})` : ''}` : ''}</div>
      ${f.variable.daily_avg > 0 ? `<div>${t('ui.fc.pace', { pace: `<b>${fm(f.variable.daily_avg)}${t('ui.perDay')}</b>`, land: `<b class="${f.on_track_net >= 0 ? 'pos-t' : 'neg-t'}">${f.on_track_net >= 0 ? '+' : '−'}${fm(Math.abs(f.on_track_net))}</b>` })}</div>` : ''}
      ${staleDays > 7 ? `<div class="hint">${t('ui.fc.stale', { date: esc(f.as_of) })}</div>` : ''}
    </div>
  </div>`;
}

// ── Budgets: user-set monthly caps per category, current-month state from the
// deterministic budgets block (FULL_VIEW.budgets). The card is also the editor —
// chips + inline input write config.budgets; the agent only ever narrates.
let BUDGET_EDIT = null; // category with the inline amount input open
function renderBudgets(b) {
  // Budgets are in the home currency; other currencies' spending counts
  // toward them converted at the day's rate — said on the card.
  const bm = (n) => money(n, b && b.currency);
  const el = document.getElementById('budgets-wrap');
  if (!LEDGER.length) { el.innerHTML = ''; return; }
  const rows = (b && b.categories) || [];
  const budgeted = new Set(rows.map((r) => r.category));
  const unset = knownCategories()
    .filter((c) => !budgeted.has(c) && c !== BUDGET_EDIT && !RULE_CLASSES.has(c));
  const stateCls = { over: 'neg', pacing: 'warn', ok: 'ok' };
  const nPace = rows.filter((r) => r.state === 'pacing').length;
  const nOver = rows.filter((r) => r.state === 'over').length;
  const monthLabel = b ? `${monthYear(b.month)} · ${t('ui.asOf', { date: monthDay(b.as_of) })}` : '';
  const approxLabel = b && b.approx ? t('ui.bg.approx', { cur: b.currency, from: b.converted_from.join(', '), date: b.fx_date || '' }) : '';
  const gapLabel = b && (b.fx_missing || []).length ? t('ui.bg.fxMissing', { codes: b.fx_missing.join(', ') }) : '';

  const editRow = (cat, val) => `
    <div class="bg-row edit" data-cat="${esc(cat)}">
      <span class="bg-label">${esc(catLabel(cat))}</span>
      <span class="bg-track"></span>
      <span class="bg-edit"><input id="bg-input" type="number" min="1" step="1" value="${val || ''}" aria-label="${esc(t('ui.bg.inputAria', { cat: catLabel(cat) }))}">
        <span class="hint-key">${t('ui.bg.keys')}</span></span>
      <span class="bg-x"></span>
    </div>`;
  const row = (r) => {
    if (BUDGET_EDIT === r.category) return editRow(r.category, r.budget);
    const pct = Math.min(100, Math.round((100 * r.mtd) / r.budget));
    const pacePct = Math.round((100 * r.projected) / r.budget);
    const clip = pacePct > 100;
    const proj = r.state === 'over' ? `<span class="bg-proj neg">${t('ui.bg.overBy', { amt: bm(r.mtd - r.budget) })}</span>`
      : !b.projection_ready ? ''
        : `<span class="bg-proj${r.state === 'pacing' ? ' warn' : ''}">${t('ui.bg.proj', { amt: bm(r.projected) })}</span>`;
    return `
    <div class="bg-row" data-cat="${esc(r.category)}">
      <span class="bg-label">${esc(catLabel(r.category))}</span>
      <span class="bg-track">
        <span class="bg-fill ${stateCls[r.state]}" style="width:${pct}%"></span>
        ${b.projection_ready ? `<span class="bg-pace${clip ? ' clip' : r.state === 'pacing' ? ' warn' : ''}"${clip ? '' : ` style="left:${Math.max(2, Math.min(98, pacePct))}%"`}></span>` : ''}
      </span>
      <span class="bg-nums"><b class="bg-amt" title="${t('ui.bg.editTitle')}">${bm(r.mtd)}</b> <span class="of">${t('ui.bg.of', { amt: bm(r.budget) })}</span>${proj}</span>
      <button class="bg-x" title="${t('ui.bg.removeTitle')}">×</button>
    </div>`;
  };

  el.innerHTML = `
  <div class="bg-card">
    <div class="bg-head">
      <span class="bg-title">${t('ui.bg.title')}</span>
      ${monthLabel ? `<span class="hint">${esc(monthLabel)}</span>` : ''}
      ${approxLabel || gapLabel ? `<span class="approx-note">${esc([approxLabel, gapLabel].filter(Boolean).join(' · '))}</span>` : ''}
      <span class="bg-sum">${nPace ? `<span class="pill warn">${t('ui.bg.nPacing', { n: nPace })}</span>` : ''}${nOver ? `<span class="pill neg">${t('ui.bg.nOver', { n: nOver })}</span>` : ''}</span>
    </div>
    ${rows.map(row).join('')}
    ${BUDGET_EDIT && !budgeted.has(BUDGET_EDIT) ? editRow(BUDGET_EDIT, BUDGETS[BUDGET_EDIT]) : ''}
    ${unset.length ? `<div class="bg-unset"><span class="lead">${rows.length ? t('ui.bg.set') : t('ui.bg.setFirst')}</span>${unset.map((c) => `<button class="bg-add" data-cat="${esc(c)}">${esc(catLabel(c))}</button>`).join('')}</div>` : ''}
  </div>`;

  const rerender = () => renderBudgets((FULL_VIEW && FULL_VIEW.budgets) || null);
  el.querySelectorAll('.bg-add').forEach((btn) => btn.addEventListener('click', () => {
    BUDGET_EDIT = btn.dataset.cat; rerender(); document.getElementById('bg-input')?.focus();
  }));
  el.querySelectorAll('.bg-amt').forEach((amt) => amt.addEventListener('click', () => {
    BUDGET_EDIT = amt.closest('.bg-row').dataset.cat; rerender(); document.getElementById('bg-input')?.select();
  }));
  el.querySelectorAll('.bg-x').forEach((x) => x.addEventListener('click', async () => {
    // BUDGETS is a PROJECTION of the register — deleting a key here changed the
    // page and nothing else, so the budget came back on the next load (and a
    // paired phone never heard about it). Removal is a tombstone in the
    // register, like every other edit.
    await setEdit(`bud:${x.closest('.bg-row').dataset.cat}`, null);
    refreshView();
  }));
  el.querySelector('#bg-input')?.addEventListener('keydown', async (e) => {
    if (e.key === 'Escape') { BUDGET_EDIT = null; rerender(); return; }
    if (e.key !== 'Enter') return;
    const cat = BUDGET_EDIT, val = Math.round(Number(e.target.value));
    BUDGET_EDIT = null;
    if (cat && val > 0) { await setEdit(`bud:${cat}`, val); refreshView(); }
    else rerender();
  });
}

// Budget crossings become insight cards — page-composed and deterministic,
// never from the model. Re-synced on every recompute so they track the ledger;
// a dismissed card stays gone until its message changes (or resolves).
function syncBudgetInsights(b) {
  const bm = (n) => money(n, b && b.currency);
  const key = (c) => `${c.tone}|${c.title}|${c.body}`;
  const mk = (r) => (r.state === 'over'
    ? { src: 'budget', tone: 'alert', title: t('ui.bgi.overTitle', { cat: catLabel(r.category) }), body: t('ui.bgi.overBody', { cat: catLabel(r.category), over: bm(r.mtd - r.budget), budget: bm(r.budget), month: monthName(b.month), spent: bm(r.mtd) }), at: new Date().toISOString() }
    : { src: 'budget', tone: 'warn', title: t('ui.bgi.paceTitle', { cat: catLabel(r.category) }), body: t('ui.bgi.paceBody', { cat: catLabel(r.category), proj: bm(r.projected), budget: bm(r.budget), month: monthName(b.month) }), at: new Date().toISOString() });
  let cards = ((b && b.categories) || []).filter((r) => r.state !== 'ok').map(mk);
  let dismissed = [];
  try { dismissed = JSON.parse(localStorage.getItem('cfo:budget-dismissed') || '[]'); } catch { /* ignore */ }
  const live = new Set(cards.map(key));
  const keep = dismissed.filter((k) => live.has(k)); // resolved ones re-arm
  if (keep.length !== dismissed.length) try { localStorage.setItem('cfo:budget-dismissed', JSON.stringify(keep)); } catch { /* ignore */ }
  cards = cards.filter((c) => !keep.includes(key(c)));
  const prev = INSIGHTS.filter((c) => c.src === 'budget');
  if (prev.map(key).join('\n') === cards.map(key).join('\n')) return;
  INSIGHTS = INSIGHTS.filter((c) => c.src !== 'budget').concat(cards);
  renderInsights();
  saveInsights().catch(() => {});
}

function renderCards(v, full) {
  const tot = v.totals || {};
  // Subscriptions and commitments are monthly rates, not period sums, and a
  // cadence can't be read through a short window — so they always come from the
  // full history no matter what the range says.
  const src = full || v;
  const c = src.commitments || { monthly_total: 0, pct_of_income: null };
  // The head cards describe THE SELECTED PERIOD, and say which one. When that
  // period is the month the data ends in, "month to date" is the truer label —
  // the month isn't over, and the figure will keep moving.
  const f = src.forecast || null;
  const r = v.range;
  const current = f && r && r.from === r.to && r.from === f.month;
  const period = current ? `${monthYear(f.month)}` : rangeWords(v);
  const sub = current ? t('ui.asOf', { date: monthDay(f.as_of) }) : t('ui.nMo', { n: tot.months || 0 });
  const net = tot.net || 0;
  if (MULTI_CUR) { renderCardsMulti(v, src, period, current, sub); return; }
  const headCards = `
    <div class="card"><div class="k">${t('ui.card.income')}</div><div class="v">${money(tot.income)}</div><div class="sub">${esc(period)}</div></div>
    <div class="card"><div class="k">${t('ui.card.spend')}</div><div class="v">${money(tot.spend)}</div><div class="sub">${current ? t('ui.card.mtd') : esc(period)}</div>${oneOffSub(v)}</div>
    <div class="card ${net >= 0 ? 'pos' : 'neg'}"><div class="k">${t('ui.card.net')}</div><div class="v">${money(net)}</div><div class="sub">${esc(sub)}</div></div>
    ${savedCard(v, period)}`;
  document.getElementById('cards').innerHTML = `${headCards}
    <div class="card"><div class="k">${t('ui.card.subs')}</div><div class="v">${moneyExact(src.subscription_monthly_total)}<span class="per">${t('ui.perMo')}</span></div><div class="sub">${t('ui.card.active', { n: src.active_subscription_count || 0 })}${src.stopped_subscription_count ? ` · ${t('ui.card.stopped', { n: src.stopped_subscription_count })}` : ''}</div></div>
    <div class="card link" id="card-commit" title="${t('ui.card.commitTitle')}"><div class="k">${t('ui.card.commit')}</div><div class="v">${money(c.monthly_total)}<span class="per">${t('ui.perMo')}</span></div><div class="sub">${c.pct_of_income != null ? t('ui.card.pctIncome', { pct: Math.round(c.pct_of_income) }) : t('ui.card.fixedMonthly')}</div></div>`;
  document.getElementById('card-commit')?.addEventListener('click', () => switchView('commit'));
  renderMoneyLines(v);
}

// The Spend card's second line when the period holds a one-off lump: the
// total keeps it; the typical month is the period without it.
function oneOffSub(v, code) {
  if (!(v.one_off_total > 0)) return '';
  const typical = v.typical_month_spend != null && (v.totals?.months || 0) > 1 ? ` · ${t('ui.card.typical', { amt: money(v.typical_month_spend, code) })}` : '';
  return `<div class="sub one-off" title="${esc((v.one_offs || []).map((o) => `${o.merchant} ${o.date}`).join(', '))}">${t('ui.card.oneOff', { amt: money(v.one_off_total, code) })}${typical}</div>`;
}

// Saved: rows under a savings rule — put away, not spent. Shown once there is any.
function savedCard(v, period, code) {
  const s = v.saved;
  if (!s || !s.total) return '';
  const names = s.lines.slice(0, 2).map((l) => l.label).join(', ');
  return `<div class="card"><div class="k">${t('ui.card.saved')}</div><div class="v">${money(s.total, code)}</div><div class="sub" title="${esc(names)}">${esc(period)}</div></div>`;
}

// ── Money the headline leaves out, said as lines: card bills to cards not
// imported (a nudge to import them), and money moved in or out of accounts
// not imported — each asked once, in-page, "yours or household income?"; the
// answer is an `ext:` cell, synced like every other edit.
function renderMoneyLines(v) {
  const el = document.getElementById('money-lines');
  if (!el) return;
  const code = MULTI_CUR ? v.currency : undefined;
  const cards = v.paid_to_cards_not_imported || { total: 0, lines: [] };
  const moved = v.moved_not_imported || { lines: [] };
  const rows = [];
  if (cards.total) {
    rows.push(`<div class="ml-row"><span class="ml-k">${t('ui.ml.cards')}</span><span class="ml-v">${money(cards.total, code)}</span>
      <span class="ml-note">${t('ui.ml.cardsNote', { cards: esc(cards.lines.map((l) => l.label).join(' · ')) })}</span></div>`);
  }
  if (moved.lines.length) {
    rows.push(`<div class="ml-row"><span class="ml-k">${t('ui.ml.accts')}</span><span class="ml-v">${moved.in ? t('ui.ml.in', { amt: `+${money(moved.in, code)}` }) : ''}${moved.in && moved.out ? ' · ' : ''}${moved.out ? t('ui.ml.out', { amt: `−${money(moved.out, code)}` }) : ''}</span></div>`);
    for (const l of moved.lines) rows.push(movedLine(l, code));
  }
  el.innerHTML = rows.length ? `<div class="ml-card">${rows.join('')}</div>` : '';
  el.querySelectorAll('[data-ext]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); answerExternal(b.dataset.ext, b.dataset.answer || null); }));
}

function movedLine(l, code) {
  const amt = l.amount >= 0 ? `+${money(l.amount, code)}` : `−${money(-l.amount, code)}`;
  const k = esc(l.key);
  const tail = l.ask
    ? `<span class="ml-ask">${t('ui.ml.whose')} <button class="chip" data-ext="${k}" data-answer="mine">${t('ui.ml.mine')}</button><button class="chip" data-ext="${k}" data-answer="household">${t('ui.ml.household')}</button></span>`
    : l.answer ? `<span class="ml-note">${esc(['mine', 'household'].includes(l.answer) ? t(`ui.ml.ext.${l.answer}`) : l.answer)} <a href="#" class="hint" data-ext="${k}">${t('ui.ml.change')}</a></span>` : '';
  return `<div class="ml-row sub-line"><span class="ml-k">${esc(l.label)}</span><span class="ml-v">${amt}</span>${tail}</div>`;
}

async function answerExternal(key, answer) {
  await setEdit(`ext:${key}`, answer);
  await afterCategoriesChanged();
}

// Several currencies: each head card leads with the ONE combined figure
// (≈, in the currency holding the most, at the day's rate) and lists every
// currency's own figure under it. No rate → the per-currency figures lead,
// and the gap is said as a gap.
function combinedLine(v, key) {
  const cb = v.combined;
  return cb ? `≈ ${money(cb.totals[key], cb.currency)}` : perCurrency(v, (b) => b.totals?.[key]);
}
function fxNote(v) {
  if (v.combined) return t('ui.fx.at', { src: v.combined.fx_source || '', date: v.combined.fx_date || t('ui.today') });
  return (v.fx_missing || []).length ? t('ui.fx.missing', { codes: v.fx_missing.join(', ') }) : '';
}
function renderCardsMulti(v, src, period, current, sub) {
  const net = v.combined ? v.combined.totals.net : null;
  const split = (key) => (v.combined ? `<div class="cur-split">${esc(perCurrency(v, (b) => b.totals?.[key]))}</div>` : '');
  const head = (k, key, subText, cls = '') => `<div class="card ${cls}"><div class="k">${k}</div><div class="v">${esc(combinedLine(v, key))}</div>${split(key)}<div class="sub">${esc(subText)}</div></div>`;
  document.getElementById('cards').innerHTML = `
    ${head(t('ui.card.income'), 'income', period)}
    ${head(t('ui.card.spend'), 'spend', current ? t('ui.card.mtd') : period)}
    ${head(t('ui.card.net'), 'net', sub, net == null ? '' : net >= 0 ? 'pos' : 'neg')}
    ${savedCard(v, `${period} · ${v.currency}`, v.currency)}
    <div class="card"><div class="k">${t('ui.card.subs')}</div><div class="v">${esc(perCurrency(src, (b) => b.subscription_monthly_total, moneyExact))}<span class="per">${t('ui.perMo')}</span></div><div class="sub">${t('ui.card.active', { n: src.active_subscription_count || 0 })}</div></div>
    <div class="card link" id="card-commit" title="${t('ui.card.commitTitle')}"><div class="k">${t('ui.card.commit')}</div><div class="v">${esc(perCurrency(src, (b) => b.commitments?.monthly_total))}<span class="per">${t('ui.perMo')}</span></div><div class="sub">${t('ui.card.fixedMonthly')}</div></div>
    ${fxNote(v) ? `<p class="approx-note">${esc(fxNote(v))}</p>` : ''}`;
  document.getElementById('card-commit')?.addEventListener('click', () => switchView('commit'));
  renderMoneyLines(v);
}

// What the range covers, in words — "Jun 2026", "May 2026 – Jul 2026", or the
// ledger's own span when there is no range at all.
function rangeWords(v) {
  const months = v.months_available || [];
  const r = v.range || (months.length ? { from: months[0], to: months[months.length - 1] } : null);
  if (!r) return '';
  const say = (m) => `${monthYear(m)}`;
  return r.from === r.to ? say(r.from) : `${say(r.from)} – ${say(r.to)}`;
}

// Trends leads with the numbers its charts are made of. The shape of a trend is
// the point of the tab, but the figures behind it were only on Report.
function renderTrendCards(v) {
  const tot = v.totals || {};
  const net = tot.net || 0;
  const period = rangeWords(v);
  if (MULTI_CUR) {
    const card = (k, key, subText) => `<div class="card"><div class="k">${k}</div><div class="v">${esc(combinedLine(v, key))}</div>${v.combined ? `<div class="cur-split">${esc(perCurrency(v, (b) => b.totals?.[key]))}</div>` : ''}<div class="sub">${esc(subText)}</div></div>`;
    document.getElementById('trend-cards').innerHTML = `${card(t('ui.card.spend'), 'spend', period)}${card(t('ui.card.income'), 'income', t('ui.nMo', { n: tot.months || 0 }))}${card(t('ui.card.net'), 'net', fxNote(v))}`;
    return;
  }
  document.getElementById('trend-cards').innerHTML = `
    <div class="card"><div class="k">${t('ui.card.spend')}</div><div class="v">${money(tot.spend)}</div><div class="sub">${esc(period)}</div>${oneOffSub(v)}</div>
    <div class="card"><div class="k">${t('ui.card.income')}</div><div class="v">${money(tot.income)}</div><div class="sub">${t('ui.nMo', { n: tot.months || 0 })}</div></div>
    <div class="card ${net >= 0 ? 'pos' : 'neg'}"><div class="k">${t('ui.card.net')}</div><div class="v">${money(net)}</div><div class="sub">${net >= 0 ? t('ui.card.kept') : t('ui.card.short')}</div></div>
    ${savedCard(v, period)}`;
}

// Hand-rolled SVG: paired spend/income bars per month + net line. No chart lib.
function renderTrend(v) {
  const el = document.getElementById('trend');
  // Several currencies: the chart draws the combined ≈ figures when there is
  // a rate for every currency, else the lead currency's own — and says which.
  const byM = (MULTI_CUR && v.combined ? v.combined.by_month : v.by_month) || {};
  const caption = MULTI_CUR ? `<p class="approx-note">${v.combined ? esc(t('ui.trend.combined', { cur: v.combined.currency, date: v.combined.fx_date || '' })) : esc(t('ui.trend.only', { cur: v.currency, note: fxNote(v) }))}</p>` : '';
  const r = v.range || (v.months_available?.length
    ? { from: v.months_available[0], to: v.months_available[v.months_available.length - 1] } : null);
  if (!r) { el.innerHTML = `<p class="hint">${t('ui.trend.none')}</p>`; return; }
  const months = monthSpan(r.from, r.to);
  const data = months.map((m) => ({ m, spend: 0, income: 0, net: 0, ...(byM[m] || {}) }));
  const W = 660, H = 230, L = 46, R = 10, T = 12, B = 28;
  const innerW = W - L - R, innerH = H - T - B;
  const maxV = Math.max(1, ...data.map((d) => Math.max(d.spend, d.income, d.net)));
  const minV = Math.min(0, ...data.map((d) => d.net));
  const y = (val) => T + innerH * (1 - (val - minV) / (maxV - minV));
  const groupW = innerW / data.length;
  const barW = Math.min(22, groupW * 0.3);
  const fmt = (n) => Math.abs(n) >= 1000 ? `${CURRENCY}${(n / 1000).toFixed(1)}k` : `${CURRENCY}${Math.round(n)}`;

  const ticks = [0, 0.5, 1].map((f) => minV + f * (maxV - minV));
  const grid = ticks.map((tv) =>
    `<line x1="${L}" y1="${y(tv)}" x2="${W - R}" y2="${y(tv)}" class="grid"/>
     <text x="${L - 6}" y="${y(tv) + 4}" class="ax" text-anchor="end">${fmt(tv)}</text>`).join('');

  const bars = data.map((d, i) => {
    const cx = L + groupW * (i + 0.5);
    const tip = t('ui.trend.tip', { month: monthYear(d.m), spend: moneyExact(d.spend), income: moneyExact(d.income), net: moneyExact(d.net) });
    const yearTag = (i === 0 || d.m.endsWith('-01')) ? `<text x="${cx}" y="${H - 2}" class="ax yr" text-anchor="middle">${d.m.slice(0, 4)}</text>` : '';
    return `<g class="mgroup" data-month="${d.m}">
      <title>${esc(tip)}</title>
      <rect x="${cx - barW - 1}" y="${y(d.spend)}" width="${barW}" height="${Math.max(0, y(0) - y(d.spend))}" class="bar spend"/>
      <rect x="${cx + 1}" y="${y(d.income)}" width="${barW}" height="${Math.max(0, y(0) - y(d.income))}" class="bar income"/>
      <text x="${cx}" y="${H - B + 16}" class="ax" text-anchor="middle">${monthName(d.m)}</text>
      ${yearTag}
    </g>`;
  }).join('');

  const netPts = data.map((d, i) => `${L + groupW * (i + 0.5)},${y(d.net)}`).join(' ');
  const netDots = data.map((d, i) =>
    `<circle cx="${L + groupW * (i + 0.5)}" cy="${y(d.net)}" r="3" class="netdot"/>`).join('');
  const zero = minV < 0 ? `<line x1="${L}" y1="${y(0)}" x2="${W - R}" y2="${y(0)}" class="zero"/>` : '';

  el.innerHTML = `${caption}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
    ${grid}${zero}${bars}
    <polyline points="${netPts}" class="netline"/>${netDots}
  </svg>`;
  el.querySelectorAll('.mgroup').forEach((g) => {
    g.addEventListener('click', () => setRange({ preset: 'custom', from: g.dataset.month, to: g.dataset.month }));
  });
}

// ── Per-category small multiples: one mini bar chart per category over the
// same months as the big trend, with the budget cap as a dashed line. The
// current (data) month wears the budget state color; history stays neutral.
function renderFacets(v) {
  const el = document.getElementById('bycat');
  const sec = document.querySelector('[data-sec="bycat"]');
  const byCatM = v.by_category_monthly || {};
  const r = v.range || (v.months_available?.length
    ? { from: v.months_available[0], to: v.months_available[v.months_available.length - 1] } : null);
  const catsAll = (v.by_category || []).map((c) => c.category).filter((c) => !RULE_CLASSES.has(c));
  if (!r || !catsAll.length) { sec.hidden = true; el.innerHTML = ''; return; }
  sec.hidden = false;
  let months = monthSpan(r.from, r.to);
  const clipped = months.length > 12;
  if (clipped) months = months.slice(-12);

  const fb = (FULL_VIEW && FULL_VIEW.budgets) || null;
  const bState = {};
  ((fb && fb.categories) || []).forEach((c) => { bState[c.category] = c; });
  const curMonth = (FULL_VIEW && FULL_VIEW.forecast && FULL_VIEW.forecast.month) || null;
  const asOf = (FULL_VIEW && FULL_VIEW.forecast && FULL_VIEW.forecast.as_of) || '';
  const lastDom = curMonth ? new Date(Date.UTC(+curMonth.slice(0, 4), +curMonth.slice(5, 7), 0)).getUTCDate() : 0;
  const partial = !!curMonth && +asOf.slice(8) < lastDom;
  const rank = { over: 0, pacing: 1, ok: 2 };
  const stateCls = { over: 'neg', pacing: 'warn', ok: 'ok' };
  const cats = catsAll
    .filter((c) => months.some((m) => (byCatM[c] || {})[m]))
    .sort((a, b) => (rank[bState[a]?.state] ?? 3) - (rank[bState[b]?.state] ?? 3))
    .slice(0, 9);

  el.innerHTML = cats.map((cat) => {
    const ms = byCatM[cat] || {};
    const st = bState[cat] || null;
    const cap = Number(BUDGETS[cat]) > 0 ? Number(BUDGETS[cat]) : null;
    const max = Math.max(1, cap || 0, ...months.map((m) => ms[m] || 0));
    const stCls = st ? stateCls[st.state] : '';
    const bars = months.map((m) => {
      const val = ms[m] || 0;
      const isCur = m === curMonth;
      return `<span class="fbar${isCur ? ` cur ${stCls}${partial ? ' mtd' : ''}` : ''}" style="height:${Math.max(2, Math.round((100 * val) / max))}%" data-tip="${esc(`${monthYear(m)} — ${moneyExact(val)}${isCur && partial ? ` (${t('ui.card.mtd')})` : ''}`)}"></span>`;
    }).join('');
    const badge = !st ? `<span class="bdg">${t('ui.facet.noBudget')}</span>`
      : st.state === 'over' ? `<span class="bdg neg">${t('ui.facet.over', { mtd: money(st.mtd), budget: money(st.budget) })}</span>`
        : fb.projection_ready ? `<span class="bdg${st.state === 'pacing' ? ' warn' : ''}">${t('ui.facet.vs', { proj: money(st.projected), budget: money(st.budget) })}</span>`
          : `<span class="bdg">${t('ui.facet.of', { mtd: money(st.mtd), budget: money(st.budget) })}</span>`;
    const capLine = cap ? `<span class="fcap" style="bottom:${Math.min(96, Math.round((100 * cap) / max))}%"><i>${money(cap)}</i></span>` : '';
    return `<div class="facet">
      <div class="f-h"><b>${esc(catLabel(cat))}</b>${badge}</div>
      <div class="fplot">${capLine}${bars}</div>
      <div class="fmonths">${months.map((m) => `<span>${monthNarrow(m)}</span>`).join('')}</div>
    </div>`;
  }).join('');

  const nOver = cats.filter((c) => bState[c]?.state === 'over').length;
  const nPace = cats.filter((c) => bState[c]?.state === 'pacing').length;
  setSecSum('bycat', [
    nOver ? t('ui.facet.nOver', { n: nOver }) : '', nPace ? t('ui.bg.nPacing', { n: nPace }) : '',
    clipped ? t('ui.facet.last12') : '',
  ].filter(Boolean).join(' · ') || t('ui.facet.nCats', { n: cats.length }), !!nOver);
}

function renderCategories(v) {
  const bars = (cats, code) => {
    const maxCat = cats.length ? cats[0].spend : 1;
    return cats.map((c) => `
    <div class="bar-row" data-cat="${esc(c.category)}" title="${t('ui.cats.showTitle')}">
      <span class="bar-label">${esc(catLabel(c.category))}</span>
      <span class="bar-track"><span class="bar-fill${c.category === 'fees' ? ' fee' : ''}" style="width:${Math.round((100 * c.spend) / maxCat)}%"></span></span>
      <span class="bar-val">${money(c.spend, code)} <em>${c.pct}%</em></span>
    </div>`).join('');
  };
  // Several currencies: one breakdown per currency — a percentage across two
  // currencies would add them.
  const groups = MULTI_CUR
    ? v.currencies.map((c) => [c, v.by_currency?.[c]?.by_category || []]).filter(([, cats]) => cats.length)
    : [[null, v.by_category || []]].filter(([, cats]) => cats.length);
  document.getElementById('cats').innerHTML = groups.length
    ? groups.map(([code, cats]) => `${code ? `<p class="hint bills-head">${esc(code)}</p>` : ''}${bars(cats, code)}`).join('')
    : `<p class="hint">${t('ui.cats.none')}</p>`;
  document.querySelectorAll('#cats .bar-row').forEach((el) => el.addEventListener('click', () => {
    TXN_FILTERS = { month: '', account: '', category: el.dataset.cat, q: '' };
    switchView('txn'); // drill into the records behind this bar
  }));
}

function renderSubs(v) {
  const subs = (v.subscriptions || []).filter((s) => !s.essential);
  const bills = (v.subscriptions || []).filter((s) => s.essential && s.active !== false);
  const active = subs.filter((s) => s.active !== false);
  document.getElementById('subs').innerHTML = subs.length ? subs.map((s) => `
    <div class="sub-row${s.stopped ? ' stopped' : ''}">
      <span class="sub-name">${esc(s.merchant)}</span>
      <span class="sub-amt">${moneyExact(s.monthly, s.currency)}${t('ui.perMo')}</span>
      <span class="sub-flags">${s.increased ? `<span class="flag up">${t('ui.flag.up')}</span>` : ''}${s.stopped ? `<span class="flag stopped">${t('ui.flag.stopped')}</span>` : ''}</span>
    </div>`).join('')
    : `<p class="hint">${t('ui.subs.none')}</p>`;
  document.getElementById('bills').innerHTML = bills.length
    ? `<p class="hint bills-head">${t('ui.subs.billsHead')}</p>` + bills.map((s) => `
      <div class="sub-row bill"><span class="sub-name">${esc(s.merchant)}</span><span class="sub-amt">${moneyExact(s.monthly, s.currency)}${t('ui.perMo')}</span></div>`).join('')
    : '';
  const nudge = active.length
    ? `<p class="hint nudge">${t('ui.subs.nudge', { amt: `<b>${MULTI_CUR ? esc(perCurrency(v, (b) => b.subscription_monthly_total, moneyExact)) : moneyExact(v.subscription_monthly_total)}${t('ui.perMo')}</b>`, n: active.length })}</p>` : '';
  document.getElementById('bills').insertAdjacentHTML('beforeend', nudge);
}

// ── Collapsible report sections: persisted open/closed, one-line summaries ──
function setSecSum(id, text, alert) {
  const el = document.querySelector(`[data-sec="${id}"] .sec-sum`);
  if (el) { el.textContent = text || ''; el.classList.toggle('alert', !!alert); }
}

// ── Shared hover tooltip for [data-tip] elements (native title is too slow) ──
function wireTooltip() {
  const tip = document.createElement('div');
  tip.id = 'tip';
  tip.hidden = true;
  document.body.appendChild(tip);
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (!el) { tip.hidden = true; return; }
    tip.innerHTML = esc(el.dataset.tip).replace(/\n/g, '<br>');
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    tip.style.left = `${Math.min(Math.max(8, r.left + window.scrollX), window.scrollX + window.innerWidth - 280)}px`;
    tip.style.top = `${r.bottom + window.scrollY + 6}px`;
  });
}

function renderPayments(v) {
  const sec = document.querySelector('[data-sec="payments"]');
  const wrap = document.getElementById('payments-wrap');
  const sched = v.payment_schedule || [];
  sec.hidden = !sched.length;
  if (!sched.length) { wrap.innerHTML = ''; return; }
  const today = localToday();
  const rows = sched.map((p) => {
    const st = PAY_STATES[paymentState(p, today)];
    const badge = st.badge(p), cls = st.cls;
    return `<div class="pay-row ${cls}">
      <span class="pay-name">${esc(p.label)}</span>
      <span class="pay-last">${t('ui.pay.last', { date: p.last_paid.date, amt: moneyExact(p.last_paid.amount, p.currency) })}</span>
      <span class="pay-badge">${esc(badge)}</span>
    </div>`;
  }).join('');
  wrap.innerHTML = `<div class="pays">${rows}</div>`;
  const missed = sched.find((p) => p.missed_in_data);
  setSecSum('payments', missed ? t('ui.pay.missed', { card: missed.label }) : t('ui.pay.onPattern', { n: sched.length }), !!missed);
}

// ── Commitments view: detected obligations + user-entered terms + loan math ──
// Inputs persist to data/commitments.json (same path as category corrections);
// saveReport folds them into the agent's report. All math is page-side.
// Labels are looked up at render time (ui.kind.* / ui.group.*).
const KIND_OPTIONS = ['loan:home', 'loan:auto', 'loan:student', 'loan', 'insurance:auto', 'insurance:home', 'insurance:life', 'insurance', 'bill', 'sub'];
const GROUP_META = ['debt', 'insurance', 'bills', 'subs'];
const hasTerms = (kind) => kind.startsWith('loan') || kind.startsWith('insurance');
const COMMIT_OPEN = new Map(); // key -> bool; rows with saved terms default open
const isOpen = (it) => (COMMIT_OPEN.has(it.key) ? COMMIT_OPEN.get(it.key) : !!COMMITMENTS[it.key]);
// Add n months, returning YYYY-MM. Pure month arithmetic — NOT Date.setMonth,
// which overflows for end-of-month anchors ("Jan 31" + 1mo → "Mar 3", a month
// late). The day is irrelevant to a YYYY-MM answer, so drop it.
const addMonthsIso = (iso, n) => {
  const total = (+iso.slice(0, 4)) * 12 + (+iso.slice(5, 7) - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
};

// Exact (fractional) remaining months from the closed form — the stress line
// must NOT use the ceiled months_left, or short horizons show a payment BELOW
// the current one (+$-44 style nonsense).
function exactMonthsLeft(balance, ratePct, payment) {
  const i = (Number(ratePct) || 0) / 100 / 12;
  if (!(balance > 0) || !(payment > 0)) return null;
  if (i <= 0) return balance / payment;
  if (payment <= balance * i) return null;
  return -Math.log(1 - (i * balance) / payment) / Math.log(1 + i);
}

// The derived lines under a commitment, one small builder per concern —
// each returns its lines (or none) for the item.
function payoffLines(it) {
  if (it.payment_below_interest) return [`<span class="cm-bad">${t('ui.cm.belowInterest', { pay: moneyExact(it.monthly), bal: money(it.balance), rate: it.rate_pct })}</span>`];
  if (it.months_left != null) return [t('ui.cm.payoff', { date: `<b>${addMonthsIso(it.last_date, it.months_left)}</b>`, n: it.months_left, yr: (it.months_left / 12).toFixed(1), interest: `<b>${money(it.interest_remaining)}</b>` })];
  if (it.kind.startsWith('loan')) return [`<span class="hint">${t('ui.cm.addBalance')}</span>`];
  return [];
}
function renewalLines(it) {
  if (!it.renewal_date) {
    return it.kind.startsWith('insurance') ? [`<span class="hint">${t('ui.cm.addRenewal')}</span>`] : [];
  }
  const days = Math.round((new Date(it.renewal_date) - new Date()) / 86400000);
  if (days < 0) return [t('ui.cm.renewPassed', { date: `<b>${esc(it.renewal_date)}</b>` })];
  return [`${t('ui.cm.renews', { date: `<b>${esc(it.renewal_date)}</b>`, n: days })}${days <= 90 ? ` · <span class="cm-warn">${t('ui.cm.shop')}</span>` : ''}`];
}
function homeRateLines(it) {
  if (it.kind !== 'loan:home' || it.rate_pct == null || !(it.balance > 0)) return [];
  const lines = [];
  const n = exactMonthsLeft(it.balance, it.rate_pct, it.monthly);
  if (n != null) {
    const i = (it.rate_pct + 1) / 100 / 12;
    const p1 = (it.balance * i) / (1 - Math.pow(1 + i, -n));
    if (p1 > it.monthly) lines.push(t('ui.cm.plus1', { pay: `<b>${moneyExact(p1)}</b>`, diff: moneyExact(p1 - it.monthly) }));
  }
  if (MARKET) {
    const above = it.rate_pct > MARKET.rate;
    lines.push(t('ui.cm.market', { rate: `<b>${MARKET.rate}%</b>`, label: esc(has(`ui.cm.mkt.${MARKET.currency}`) ? t(`ui.cm.mkt.${MARKET.currency}`) : MARKET.label), src: esc(MARKET.source), date: esc(MARKET.date), yours: it.rate_pct, verdict: above ? `<span class="cm-warn">${t('ui.cm.above')}</span>` : t('ui.cm.below') }));
  }
  return lines;
}
const creepLines = (it) => (it.increased ? [`<span class="cm-warn">${t('ui.cm.creep', { from: moneyExact(it.prior_amount), to: moneyExact(it.last_amount), up: moneyExact(it.increase_amount) })}</span>`] : []);
const DERIVED_LINES = [payoffLines, renewalLines, homeRateLines, creepLines];
const commitDerived = (it) => DERIVED_LINES.flatMap((f) => f(it));

const MONTH_NAMES = () => [...Array(12)].map((_, i) => new Date(Date.UTC(2023, i, 15)).toLocaleDateString(intlLocale(), { month: 'short', timeZone: 'UTC' }));

function termFields(it) {
  const u = COMMITMENTS[it.key] || {};
  const f = [];
  if (it.kind.startsWith('loan')) {
    f.push(`<label>${t('ui.cm.balance')} <input type="text" inputmode="numeric" class="cm-in" data-key="${esc(it.key)}" data-f="balance" value="${u.balance != null ? esc(money(u.balance)) : ''}" placeholder="${t('ui.cm.eg', { v: `${esc(CURRENCY)}320,000` })}"></label>`);
    f.push(`<label>${t('ui.cm.rate')} <input type="number" class="cm-in" data-key="${esc(it.key)}" data-f="rate_pct" step="0.01" min="0" max="30" value="${u.rate_pct ?? ''}" placeholder="${t('ui.cm.eg', { v: '4.79' })}"></label>`);
  }
  if (it.kind.startsWith('insurance') || it.kind === 'loan:home') {
    // Month + year dropdowns — renewal day doesn't matter, and a native date
    // picker makes far-future years a chore to reach. Stored as YYYY-MM.
    const cur = (u.renewal_date || '').slice(0, 7);
    const [cy, cm] = cur ? [cur.slice(0, 4), cur.slice(5, 7)] : ['', ''];
    const y0 = new Date().getFullYear();
    const years = Array.from({ length: 9 }, (_, k) => String(y0 - 1 + k));
    if (cy && !years.includes(cy)) years.push(cy), years.sort();
    f.push(`<label>${it.kind === 'loan:home' ? t('ui.cm.termRenewal') : t('ui.cm.renewal')}
      <select class="cm-ren" data-key="${esc(it.key)}" data-f="renewal_month"><option value="">${t('ui.cm.month')}</option>${MONTH_NAMES().map((nm, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}" ${v === cm ? 'selected' : ''}>${nm}</option>`; }).join('')}</select>
      <select class="cm-ren" data-key="${esc(it.key)}" data-f="renewal_year"><option value="">${t('ui.cm.year')}</option>${years.map((y) => `<option ${y === cy ? 'selected' : ''}>${y}</option>`).join('')}</select>
    </label>`);
  }
  return f.length ? `<div class="cm-fields">${f.join('')}</div>` : '';
}

function sliderHtml(it) {
  if (it.months_left == null) return '';
  return `<div class="cm-slider">
    <label>${t('ui.cm.extra', { amt: `<b class="cm-extra">${CURRENCY}0</b>` })}</label>
    <input type="range" min="0" max="500" step="25" value="0" data-key="${esc(it.key)}">
    <span class="cm-slider-out hint">${t('ui.cm.drag')}</span>
  </div>`;
}

function commitRow(it) {
  const open = isOpen(it) && hasTerms(it.kind);
  const flags = `${it.increased ? `<span class="flag up">${t('ui.flag.up')}</span>` : ''}${!it.active ? `<span class="flag stopped">${t('ui.flag.stopped')}</span>` : ''}`;
  const kindSel = `<select class="cat-sel cm-kind" data-key="${esc(it.key)}" title="${t('ui.cm.reclassify')}">${KIND_OPTIONS.map((v) => `<option value="${v}" ${v === it.kind ? 'selected' : ''}>${t(`ui.kind.${v}`)}</option>`).join('')}</select>`;
  const toggle = hasTerms(it.kind) ? `<button class="chip cm-toggle" data-key="${esc(it.key)}">${open ? t('ui.cm.hide') : t('ui.cm.terms')}</button>` : '';
  const derived = open ? commitDerived(it) : [];
  return `
  <div class="cm-row${it.active ? '' : ' stopped'}">
    <div class="cm-main">
      <span class="cm-name">${esc(it.merchant)}</span>
      <span class="cm-amt">${moneyExact(it.monthly, it.currency)}${t('ui.perMo')}</span>
      <span class="cm-flags">${flags}</span>
      <span class="spacer"></span>
      ${kindSel}${toggle}
    </div>
    ${open ? `<div class="cm-terms">
      ${termFields(it)}
      ${derived.length ? `<div class="cm-derived">${derived.map((l) => `<div>${l}</div>`).join('')}</div>` : ''}
      ${sliderHtml(it)}
    </div>` : ''}
  </div>`;
}

function renderCommitView() {
  const head = document.getElementById('commit-head');
  const groupsEl = document.getElementById('commit-groups');
  if (!LEDGER.length) {
    head.innerHTML = `<p class="hint">${t('ui.cm.empty')}</p>`;
    groupsEl.innerHTML = '';
    return;
  }
  const c = (FULL_VIEW && FULL_VIEW.commitments) || { items: [], monthly_total: 0, split: {}, pct_of_income: null };
  const items = c.items || [];
  head.innerHTML = `
    <div class="cm-summary">
      <span class="cm-total">${t('ui.cm.total', { amt: `<b>${MULTI_CUR && FULL_VIEW ? esc(perCurrency(FULL_VIEW, (b) => b.commitments?.monthly_total, moneyExact)) : moneyExact(c.monthly_total)}</b>` })}</span>
      ${c.pct_of_income != null ? `<span class="cm-pct">${t('ui.card.pctIncome', { pct: Math.round(c.pct_of_income) })}</span>` : ''}
      ${GROUP_META.filter((g) => c.split && c.split[g] > 0).map((g) => `<span class="chip cm-chip">${t(`ui.group.${g}`)} ${money(c.split[g], c.currency)}${t('ui.perMo')}</span>`).join('')}
    </div>
    <p class="hint">${t('ui.cm.hint')}</p>`;
  // Loans with full terms power the cross-loan strategy panel (≥2 — a single
  // loan already has its own prepayment slider on the row).
  // One currency's loans only — a shared extra payment can't pool two currencies.
  const loans = items.filter((it) => it.group === 'debt' && it.active && it.balance > 0 && it.monthly > 0 && !it.payment_below_interest
    && (!it.currency || it.currency === c.currency))
    .map((it) => ({ key: it.key, merchant: it.merchant, balance: it.balance, rate_pct: it.rate_pct || 0, payment: it.monthly }));
  groupsEl.innerHTML = items.length
    ? GROUP_META.map((g) => {
      const rows = items.filter((it) => it.group === g);
      if (!rows.length) return '';
      const strategy = g === 'debt' && loans.length >= 2 ? debtStrategyHtml() : '';
      return `<h2>${t(`ui.group.${g}`)}</h2>` + rows.map(commitRow).join('') + strategy;
    }).join('')
    : `<p class="hint">${t('ui.cm.none')}</p>`;
  wireCommitEvents(Object.fromEntries(items.map((it) => [it.key, it])));
  if (loans.length >= 2) {
    const range = document.getElementById('ds-range');
    range?.addEventListener('input', () => {
      document.getElementById('ds-extra').textContent = `${CURRENCY}${range.value}`;
      renderDebtStrategy(loans, +range.value);
    });
    renderDebtStrategy(loans, 0);
    // The message carries the panel's CURRENT numbers — the agent can't see
    // the slider, so the ask itself grounds it with the exact figures.
    document.getElementById('ds-explain')?.addEventListener('click', () => {
      const d = DS_LAST;
      const msg = !d
        ? t('ui.ds.ask')
        : (() => {
          const ord = d.order.map((l) => `${l.merchant} (${l.rate_pct}%)`).join(t('ui.ds.then'));
          return d.extra > 0
            ? t('ui.ds.askExtra', { extra: `${CURRENCY}${d.extra}`, yr: (d.plan.months / 12).toFixed(1), interest: money(d.plan.total_interest), saved: money(d.saved), ord })
            : t('ui.ds.askRoll', { saved: money(d.saved), n: d.sooner, ord });
        })();
      try { chat?.send?.(msg); } catch { /* chat not mounted */ }
    });
  }
}

// ── Anomaly watch: deterministic "worth checking" list — double charges,
// fresh recurring charges, trial converts, bill spikes. Dismiss = persisted +
// removed from the agent's report.
function anomalyText(a) {
  switch (a.type) {
    case 'double_charge':
      return t('ui.an.double', { m: `<b>${esc(a.merchant)}</b>`, amt: moneyExact(a.amount, a.currency), d1: esc(a.prior_date), d2: esc(a.date) });
    case 'new_recurring':
      return t('ui.an.newRec', { m: `<b>${esc(a.merchant)}</b>`, amt: moneyExact(a.amount, a.currency), date: esc(a.date) });
    case 'trial_charge':
      return t('ui.an.trial', { m: `<b>${esc(a.merchant)}</b>`, amt: moneyExact(a.amount, a.currency), date: esc(a.date) });
    case 'bill_spike':
      return t('ui.an.spike', { m: `<b>${esc(a.merchant)}</b>`, amt: moneyExact(a.amount, a.currency), date: esc(a.date), usual: moneyExact(a.usual, a.currency) });
    default:
      return esc(a.merchant || '');
  }
}
const ANOM_ICON = { double_charge: '⚠', new_recurring: '🆕', trial_charge: '👀', bill_spike: '📈' };

function renderAnomalies(list) {
  const el = document.getElementById('anomalies');
  const items = (list || []).filter((a) => !ANOM_DISMISSED.has(a.id));
  if (!items.length) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <h2>${t('ui.an.title')} <span class="hint inline">${t('ui.an.hint')}</span></h2>
    <div class="anoms">${items.map((a) => `
      <div class="anom-row ${esc(a.type)}">
        <span class="anom-ic">${ANOM_ICON[a.type] || '•'}</span>
        <span class="anom-text">${anomalyText(a)}</span>
        <button class="anom-x" data-id="${esc(a.id)}" title="${t('ui.an.dismiss')}">×</button>
      </div>`).join('')}</div>`;
  el.querySelectorAll('.anom-x').forEach((b) => b.addEventListener('click', async () => {
    ANOM_DISMISSED.add(b.dataset.id);
    await writeB64(`${DATA}/anomalies-dismissed.json`, JSON.stringify([...ANOM_DISMISSED]));
    renderAnomalies(FULL_VIEW && FULL_VIEW.anomalies);
    renderFirstView();
    showTabSuggestions();
    await rebuildReport(); // agent stops seeing it too
  }));
}

// ── The first view: Brief · Focus · Attention (compose.js) ──
// The same rules the phone's Overview runs, over the same full-history
// report. The page shows facts; why it is in this order is said in chat.
const FOCUS_LABEL = (id) => t(`ui.focus.${id}`);
const ATTN_TEXT = {
  anomaly: (i) => anomalyText(i),
  budget_over: (i) => t('ui.attn.budget', { cat: `<b>${esc(catLabel(i.category))}</b>`, mtd: moneyExact(i.mtd), budget: moneyExact(i.budget) }),
  missed_payment: (i) => `${t('ui.attn.missed', { card: `<b>${esc(i.card)}</b>`, date: esc(i.expected || '') })}${i.last_paid != null ? t('ui.attn.last', { amt: moneyExact(i.last_paid) }) : ''}`,
  price_hike: (i) => `<b>${esc(i.merchant)}</b> ${moneyExact(i.from)} → ${moneyExact(i.to)}`,
};
const ATTN_ICON = { anomaly: '⚠', budget_over: '●', missed_payment: '⚠', price_hike: '↑' };
const ATTN_CLS = { anomaly: 'double_charge', budget_over: 'bill_spike', missed_payment: 'double_charge', price_hike: 'new_recurring' };

const focusSummary = {
  subscriptions: (r) => {
    const subs = (r.subscriptions || []).filter((s) => s.active && !s.essential).sort((a, b) => b.monthly - a.monthly);
    return `<p>${t('ui.fs.subs', { amt: `<b>${moneyExact(r.subscription_monthly_total)}</b>`, n: subs.length })} · ${subs.slice(0, 3).map((s) => `${esc(cleanMerchant(s.merchant))} ${moneyExact(s.monthly)}`).join(' · ')}</p>`;
  },
  trends: (r) => {
    const months = Object.keys(r.by_month || {}).sort().slice(-3);
    return `<p>${months.map((m) => `${monthName(m)} <b>${money(r.by_month[m].spend)}</b>`).join(' · ')}</p>`;
  },
  commitments: (r) => {
    const c = r.commitments || {};
    return `<p>${t('ui.cm.total', { amt: `<b>${moneyExact(c.monthly_total)}</b>` })}${c.pct_of_income != null ? ` · ${t('ui.card.pctIncome', { pct: c.pct_of_income })}` : ''}</p>`;
  },
};
const FOCUS_TAB = { subscriptions: 'trends', trends: 'trends', commitments: 'commit' };

function renderFirstView() {
  if (!FULL_VIEW) return;
  const full = filterAnomalies(FULL_VIEW); // a dismissed one is gone here too, as in report.json
  const layout = layoutOf(EDITS);
  const fv = compose(full, layout);
  document.getElementById('cards').hidden = !fv.brief;
  document.getElementById('money-lines').hidden = !fv.brief;
  document.getElementById('forecast').hidden = !fv.brief;
  // The budget editor is one element that lives in Focus or on Trends —
  // moved out before Focus is redrawn, so redrawing never destroys it.
  const budgets = document.getElementById('budgets-wrap');
  document.getElementById('budgets-home').appendChild(budgets);
  const el = document.getElementById('focus');
  const f = fv.focus;
  const lead = `<select id="focus-pin" title="${t('ui.focus.pinTitle')}">
      <option value="">${t('ui.focus.auto')}</option>
      ${FOCUS_IDS.map((id) => `<option value="${id}"${layout.pin === id ? ' selected' : ''}>${FOCUS_LABEL(id)}</option>`).join('')}
    </select>${layout.hides.length ? ` <a href="#" id="focus-unhide" class="hint">${t('ui.focus.hidden', { n: layout.hides.length })}</a>` : ''}`;
  el.innerHTML = f
    ? `<h2 class="focus-h">${FOCUS_LABEL(f.id)} <span class="spacer"></span>${lead}</h2><div class="focus-body">${
      focusSummary[f.id] ? `${focusSummary[f.id](full)}<button class="chip" data-tab="${FOCUS_TAB[f.id]}">${t('ui.focus.open', { tab: t(FOCUS_TAB[f.id] === 'commit' ? 'ui.tab.commit' : 'ui.tab.trends') })}</button>` : ''}</div>`
    : `<h2 class="focus-h"><span class="spacer"></span>${lead}</h2>`;
  if (f && f.id === 'budgets') el.querySelector('.focus-body').appendChild(budgets);
  el.querySelector('[data-tab]')?.addEventListener('click', (e) => switchView(e.target.dataset.tab));
  el.querySelector('#focus-pin').addEventListener('change', async (e) => { await setEdit('lay:pin', e.target.value || null); renderFirstView(); });
  el.querySelector('#focus-unhide')?.addEventListener('click', async (e) => {
    e.preventDefault();
    for (const id of layout.hides) EDITS.remove(`lay:hide:${id}`);
    applyEdits();
    await saveEdits();
    renderFirstView();
  });
  renderAttention(fv);
}

function renderAttention(fv) {
  const el = document.getElementById('attention');
  if (!fv.attention.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<h2>${t('ui.attn.title')}${fv.more ? ` <a href="#" class="hint inline" data-tab="trends">${t('ui.attn.more', { n: fv.more })}</a>` : ''}</h2>
    <div class="anoms">${fv.attention.map((i) => `
      <div class="anom-row ${ATTN_CLS[i.kind]}">
        <span class="anom-ic">${ATTN_ICON[i.kind]}</span>
        <span class="anom-text">${ATTN_TEXT[i.kind](i)}</span>
        <button class="anom-x" data-id="${esc(i.id)}" title="${t('ui.attn.hide')}">×</button>
      </div>`).join('')}</div>`;
  el.querySelector('[data-tab]')?.addEventListener('click', (e) => { e.preventDefault(); switchView('trends'); });
  el.querySelectorAll('.anom-x').forEach((b) => b.addEventListener('click', async () => {
    await setEdit(`lay:hide:${b.dataset.id}`, true);
    renderFirstView();
  }));
}

// ── Debt strategy panel: all loans together, freed payments roll over, the
// extra budget targets the highest rate (avalanche). Pure what-if — nothing
// is stored; the agent gets the extra=0 snapshot via commitments.debt_strategy.
function debtStrategyHtml() {
  return `
  <div class="cm-row cm-strategy">
    <div class="cm-main">
      <span class="cm-name">${t('ui.ds.title')}</span>
      <span class="hint inline">${t('ui.ds.hint')}</span>
      <span class="spacer"></span>
      <button class="chip" id="ds-explain" title="${t('ui.ds.explainTitle')}">${t('ui.ds.explain')}</button>
    </div>
    <div class="cm-terms">
      <div class="cm-slider">
        <label>${t('ui.ds.extra', { amt: `<b id="ds-extra">${CURRENCY}0</b>` })}</label>
        <input type="range" id="ds-range" min="0" max="1000" step="25" value="0">
      </div>
      <div class="cm-derived" id="ds-out"></div>
    </div>
  </div>`;
}

let DS_LAST = null; // latest panel computation — the ✦ Explain button quotes it

function renderDebtStrategy(loans, extra) {
  const out = document.getElementById('ds-out');
  if (!out) return;
  const today = localToday();
  const ind = loans.map((l) => amortize(l.balance, l.rate_pct, l.payment)).filter((a) => a && !a.underwater);
  const asIsInterest = ind.reduce((s, a) => s + a.total_interest, 0);
  const asIsMonths = Math.max(...ind.map((a) => a.months));
  const plan = debtPlan(loans, extra, 'avalanche');
  if (!plan || plan.diverges) {
    DS_LAST = null;
    out.innerHTML = `<span class="cm-bad">${t('ui.ds.diverges')}</span>`;
    return;
  }
  DS_LAST = {
    extra, plan,
    saved: asIsInterest - plan.total_interest,
    sooner: asIsMonths - plan.months,
    order: [...loans].sort((a, b) => b.rate_pct - a.rate_pct),
  };
  const lines = [];
  lines.push(t('ui.ds.free', { date: `<b>${addMonthsIso(today, plan.months)}</b>`, yr: (plan.months / 12).toFixed(1), interest: `<b>${money(plan.total_interest)}</b>` }));
  const saved = asIsInterest - plan.total_interest;
  const sooner = asIsMonths - plan.months;
  if (saved > 0.5 || sooner > 0) {
    lines.push(`${t('ui.ds.vs', { saved: `<b class="cm-good">${money(saved)}</b>`, n: `<b>${sooner}</b>` })}${extra > 0 ? '' : t('ui.ds.justRoll')}`);
  }
  lines.push(t('ui.ds.order', { ord: [...loans].sort((a, b) => b.rate_pct - a.rate_pct).map((l) => `<b>${esc(l.merchant)}</b> (${l.rate_pct}%)`).join(' → ') }));
  if (extra > 0 && new Set(loans.map((l) => l.rate_pct)).size > 1) {
    const wrong = debtPlan(loans, extra, 'lowest');
    if (wrong && !wrong.diverges) {
      const d = wrong.total_interest - plan.total_interest;
      if (d > 0.5) lines.push(`<span class="cm-warn">${t('ui.ds.wrong', { amt: money(d) })}</span>`);
    }
  }
  out.innerHTML = lines.map((l) => `<div>${l}</div>`).join('');
}

function wireCommitEvents(byKey) {
  document.querySelectorAll('.cm-toggle').forEach((b) => b.addEventListener('click', () => {
    COMMIT_OPEN.set(b.dataset.key, !isOpen(byKey[b.dataset.key]));
    renderCommitView();
  }));
  document.querySelectorAll('.cm-kind').forEach((sel) => sel.addEventListener('change', () => saveCommitment(sel.dataset.key, { kind: sel.value })));
  document.querySelectorAll('.cm-in').forEach((inp) => inp.addEventListener('change', () => saveCommitment(inp.dataset.key, { [inp.dataset.f]: inp.value })));
  // Renewal month + year compose one stored YYYY-MM value; either empty clears it.
  document.querySelectorAll('.cm-ren').forEach((sel) => sel.addEventListener('change', () => {
    const lab = sel.closest('label');
    const m = lab.querySelector('[data-f=renewal_month]').value;
    const y = lab.querySelector('[data-f=renewal_year]').value;
    saveCommitment(sel.dataset.key, { renewal_date: m && y ? `${y}-${m}` : '' });
  }));
  document.querySelectorAll('.cm-slider input[type=range]').forEach((r) => r.addEventListener('input', () => {
    const it = byKey[r.dataset.key];
    const wrap = r.closest('.cm-slider');
    const extra = +r.value;
    wrap.querySelector('.cm-extra').textContent = `${CURRENCY}${extra}`;
    const out = wrap.querySelector('.cm-slider-out');
    if (!extra) { out.textContent = t('ui.cm.drag'); return; }
    const am = amortize(it.balance, it.rate_pct || 0, it.monthly + extra);
    if (!am || am.months == null) { out.textContent = '—'; return; }
    const saved = (it.interest_remaining || 0) - (am.total_interest || 0);
    const sooner = (it.months_left || 0) - am.months;
    out.innerHTML = t('ui.cm.saves', { saved: `<b>${money(saved)}</b>`, n: `<b>${sooner}</b>` });
  }));
}

async function saveCommitment(key, patch) {
  const next = { ...(COMMITMENTS[key] || {}), ...patch };
  for (const k of Object.keys(next)) {
    if (next[k] === '' || next[k] == null) { delete next[k]; continue; }
    if (k === 'balance' || k === 'rate_pct') {
      // Balance arrives money-formatted ("$320,000") — strip to the number.
      const n = Number(String(next[k]).replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(n) && n > 0) next[k] = n; else delete next[k];
    }
  }
  // One cell PER FIELD: editing the balance here and the rate on the phone
  // must not clobber each other on merge.
  const before = COMMITMENTS[key] || {};
  for (const f of new Set([...Object.keys(before), ...Object.keys(next)])) {
    if (next[f] === undefined) EDITS.remove(`com:${key}|${f}`);
    else if (next[f] !== before[f]) EDITS.set(`com:${key}|${f}`, next[f]);
  }
  applyEdits();
  if (Object.keys(next).length) COMMIT_OPEN.set(key, true);
  await saveEdits();
  await rebuildReport(); // agent sees terms + kind overrides
  refreshView(); // FULL_VIEW + headline card + (when active) this view
}


// ── Dynamic section: agent-owned insights via PageUpdate ──
// Schema (SKILL.md): PageUpdate { insights: [{title, body, tone?}], replace? }
function mdLite(s) {
  return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}
// Severity levels: alert (act now) > warn (leak/hike) > info > good (wins).
const TONE_RANK = { alert: 0, warn: 1, info: 2, good: 3 };
function normalizeTone(t) {
  const s = String(t || 'info').toLowerCase();
  if (['alert', 'error', 'critical', 'danger', 'urgent'].includes(s)) return 'alert';
  if (['warn', 'warning', 'caution'].includes(s)) return 'warn';
  if (['good', 'success', 'ok', 'positive', 'win'].includes(s)) return 'good';
  return 'info';
}

// A review writes to the Insights panel, not the chat. Clear the old cards, show
// a "running" placeholder, scroll the panel into view, then ask the agent — so
// it's unmistakable which cards are the NEW review (they don't pile onto stale ones).
function startReview() {
  if (!LEDGER.length) { setStatus(t('ui.review.needData')); return; }
  if (VIEW_MODE !== 'report') switchView('report'); // insights live on the dashboard
  // Budget cards are page-truth, not review output — they survive the clear.
  INSIGHTS = INSIGHTS.filter((c) => c.src === 'budget');
  REVIEW_PENDING = true;
  REVIEW_NOCARDS = false;
  renderInsights();
  scrollToInsights();
  // Safety net: if the turn finishes without a PageUpdate (the model answered in
  // chat instead of pushing cards), stop showing "running…" forever. If cards DO
  // arrive later, applyPageUpdate clears this state and renders them.
  clearTimeout(REVIEW_TIMER);
  REVIEW_TIMER = setTimeout(() => { if (REVIEW_PENDING) { REVIEW_PENDING = false; REVIEW_NOCARDS = true; renderInsights(); } }, 90000);
  try { chat?.send?.(t('ui.review.ask')); } catch { /* ignore */ }
}
function scrollToInsights() {
  try { document.getElementById('insights-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { /* ignore */ }
}

function renderInsights() {
  applyVisibility();
  const el = document.getElementById('insights');
  const ordered = INSIGHTS.map((c, i) => ({ c, i }))
    .sort((a, b) => (TONE_RANK[a.c.tone] ?? 2) - (TONE_RANK[b.c.tone] ?? 2) || a.i - b.i);
  el.innerHTML = INSIGHTS.length ? ordered.map(({ c, i }) => `
    <div class="insight ${esc(c.tone || 'info')}">
      <div class="insight-head">
        <span class="lvl ${esc(c.tone || 'info')}">${esc(t(`ui.tone.${TONE_RANK[c.tone] != null ? c.tone : 'info'}`))}</span>
        <span class="insight-title">${esc(c.title || '')}</span>
        <button class="insight-x" data-i="${i}" title="${t('ui.ins.dismiss')}">×</button>
      </div>
      <div class="insight-body">${mdLite(c.body || '')}</div>
    </div>`).join('')
    : (REVIEW_PENDING
      ? `<p class="hint">${t('ui.ins.running')}</p>`
      : REVIEW_NOCARDS
        ? `<p class="hint">${t('ui.ins.noCards', { btn: `<b>${t('ui.runReview')}</b>` })}</p>`
        : `<p class="hint">${t('ui.ins.empty', { btn: `<b>${t('ui.runReview')}</b>` })}</p>`);
  el.querySelectorAll('.insight-x').forEach((b) => b.addEventListener('click', () => {
    const [c] = INSIGHTS.splice(+b.dataset.i, 1);
    // A dismissed budget card stays gone until its message changes — the sync
    // on every recompute would otherwise resurrect it immediately.
    if (c && c.src === 'budget') {
      try {
        const dism = JSON.parse(localStorage.getItem('cfo:budget-dismissed') || '[]');
        dism.push(`${c.tone}|${c.title}|${c.body}`);
        localStorage.setItem('cfo:budget-dismissed', JSON.stringify(dism));
      } catch { /* ignore */ }
    }
    renderInsights();
    saveInsights().catch(() => {});
  }));
}
// Models wrap tool args unpredictably — the live failure was
// {body:[{insights:[...]}]}. Find the card list wherever it was nested.
function extractInsights(node, depth = 0) {
  if (!node || depth > 4) return null;
  if (typeof node === 'string') return node.trim() ? [{ title: 'Note', body: node }] : null;
  if (Array.isArray(node)) {
    if (node.length && node.every((c) => c && typeof c === 'object' && (c.title || c.body))) return node;
    for (const v of node) { const r = extractInsights(v, depth + 1); if (r) return r; }
    return null;
  }
  if (typeof node === 'object') {
    if (Array.isArray(node.insights)) return node.insights;
    if (node.insight && typeof node.insight === 'object') return [node.insight];
    for (const k of ['body', 'body_patch', 'cards', 'content']) {
      if (node[k] != null && typeof node[k] !== 'string') {
        const r = extractInsights(node[k], depth + 1);
        if (r) return r;
      }
    }
    if (node.title || typeof node.body === 'string') return [node];
  }
  return null;
}

let lastPageUpdateRaw = null; // streaming phases can deliver the same args twice
function applyPageUpdate(args) {
  const raw = JSON.stringify(args || null);
  if (!args) return;
  // The agent-teacher replies through the same PageUpdate channel but with a
  // `suggestions` body — route it to the Review card, not the insights region.
  // Models wrap args unpredictably, so search recursively (like extractInsights).
  const sugg = extractSuggestions(args);
  if (sugg) { if (raw !== lastPageUpdateRaw) { lastPageUpdateRaw = raw; applySuggestions(sugg); } return; }
  // Holdings the user told CFO about: they wait on the Investments tab for Apply.
  const held = holdingsIn(args);
  if (held) {
    if (raw !== lastPageUpdateRaw) { lastPageUpdateRaw = raw; if (proposeHoldings(held)) switchView('invest'); }
    return;
  }
  const cards = extractInsights(args);
  if (!cards) { console.warn('[cfo] PageUpdate args not recognized', args); return; }
  // A re-review of unchanged data can emit byte-identical cards. Dedup only the
  // card RE-PUSH — never the pending-state clear below, or the spinner would
  // hang on "Running…" until the timeout even though the review did land.
  const duplicate = raw === lastPageUpdateRaw;
  lastPageUpdateRaw = raw;
  if (!duplicate) {
    // `replace` may ride at the top level or inside the engine's body wrapper.
    const replace = !!(args.replace || args.body?.replace || args.body_patch?.replace);
    if (replace) INSIGHTS = INSIGHTS.filter((c) => c.src === 'budget'); // budget cards are page-truth
    const seen = new Set(INSIGHTS.map((c) => `${c.title}|${c.body}`));
    for (const c of cards) {
      if (!c || (!c.title && !c.body)) continue;
      const key = `${String(c.title || '')}|${String(c.body || '')}`;
      if (seen.has(key)) continue; // a failed-then-retried tool call delivers twice
      seen.add(key);
      INSIGHTS.push({ title: String(c.title || ''), body: String(c.body || ''), tone: normalizeTone(c.tone), at: new Date().toISOString() });
    }
  }
  REVIEW_PENDING = false;       // the review (or any insight push) has landed
  REVIEW_NOCARDS = false;
  clearTimeout(REVIEW_TIMER);
  renderInsights();
  scrollToInsights();           // bring the result into view — it's not in the chat
  saveInsights().catch((e) => console.warn('[cfo] insights save', e));
}

// ── Agent-teacher: the "Review N suggestions" card ──
// The agent proposes merchant -> classification rules for the uncategorized
// residual. We VALIDATE every proposal against the real ledger before showing
// it — the model can only confirm rows that exist, never invent merchants or
// move money on its own. Approving writes a deterministic rule (applyRule), so
// the agent's judgement is captured once and never re-run.
const loadSuggestions = () => readJson(`${DATA}/suggestions.json`, []);
const saveSuggestions = () => writeB64(`${DATA}/suggestions.json`, JSON.stringify(SUGGESTIONS));

// Find the suggestions array wherever the model nested it (body, body_patch, …).
function extractSuggestions(node, depth = 0) {
  if (!node || depth > 5 || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    if (node.length && node.every((s) => s && typeof s === 'object' && typeof s.merchant === 'string')) return node;
    for (const v of node) { const r = extractSuggestions(v, depth + 1); if (r) return r; }
    return null;
  }
  if (Array.isArray(node.suggestions)) return node.suggestions;
  for (const k of ['body', 'body_patch', 'content', 'cards', 'data']) {
    if (node[k] != null && typeof node[k] === 'object') { const r = extractSuggestions(node[k], depth + 1); if (r) return r; }
  }
  return null;
}

async function applySuggestions(list) {
  // Resolve each proposed merchant to the EXACT ledger string. Models paraphrase
  // (en-dash vs hyphen, spacing, truncation), so normalize, then accept an
  // unambiguous substring match. A proposal that maps to no real row is dropped
  // (anti-hallucination) and the rule is keyed on the canonical ledger string.
  const norm = (s) => String(s || '').toLowerCase().replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim();
  const byNorm = new Map();
  for (const r of LEDGER) if (!byNorm.has(norm(r.merchant))) byNorm.set(norm(r.merchant), r.merchant);
  const ledgerNorms = [...byNorm.keys()];
  const resolve = (m) => {
    const n = norm(m);
    if (byNorm.has(n)) return byNorm.get(n);
    const hits = ledgerNorms.filter((ln) => n.length >= 6 && (ln.includes(n) || n.includes(ln)));
    return hits.length === 1 ? byNorm.get(hits[0]) : null;
  };
  const cats = new Set(knownCategories());
  const ovKeys = Object.keys(CATEGORY_OVERRIDES || {});
  const okType = (t, isNew) => RULE_CLASSES.has(t) || cats.has(t)
    || (isNew && /^[a-z][a-z0-9 &-]{1,23}$/.test(t));
  const out = [], seen = new Set();
  for (const s of list || []) {
    if (!s || typeof s.merchant !== 'string') continue;
    const merchant = resolve(s.merchant);                     // canonical ledger string, or null
    const type = String(s.type || '').trim().toLowerCase();
    if (!merchant) continue;                                  // must map to a real row
    const key = merchant.toLowerCase();
    if (seen.has(key)) continue;
    if (!okType(type, s.isNew)) continue;                     // known category / transfer / income / new slug
    if (ovKeys.some((k) => key.includes(k))) continue;        // already has a rule
    seen.add(key);
    out.push({ merchant, type, isNew: !!s.isNew, reason: String(s.reason || '').slice(0, 120) });
  }
  if (!out.length) { console.warn('[cfo] suggestions: none of', (list || []).length, 'validated'); return; }
  // Stakes-split: a category re-buckets spend but leaves the TOTAL unchanged, so
  // auto-apply it (still reversible in the row combobox). 'transfer'/'income'
  // change spend & income, so they stay in the card for an explicit tap.
  const autoCats = out.filter((s) => !RULE_CLASSES.has(s.type));
  SUGGESTIONS = out.filter((s) => RULE_CLASSES.has(s.type));
  LAST_AUTO_APPLIED = autoCats.length;
  saveSuggestions().catch((e) => console.warn('[cfo] suggestions save', e));
  if (autoCats.length) {
    for (const s of autoCats) await applyRuleByMerchant(s.merchant, s.type, false);
    await afterCategoriesChanged(); // single recompute; also re-renders the card
  } else {
    renderSuggestions();
  }
}

// Payees the engine reads as investing (ledger.js savingSuggestions), minus
// the ones the person said are not savings (`nosave:` cells, synced).
const savingSuggestions = () => ((FULL_VIEW && FULL_VIEW.saving_suggestions) || [])
  .filter((s) => EDITS.get(`nosave:${s.merchant}`) !== true);

function renderSuggestions() {
  const el = document.getElementById('suggestions-wrap');
  if (!el) return;
  const saves = savingSuggestions();
  const n = SUGGESTIONS.length + saves.length;
  el.hidden = VIEW_MODE !== 'report' || (!n && !LAST_AUTO_APPLIED);
  if (el.hidden) { el.innerHTML = ''; return; }
  // Two states: things that need a tap (transfers/income/savings that move
  // totals) and a note for the categories CFO already auto-applied (they
  // didn't move totals).
  const autoNote = LAST_AUTO_APPLIED
    ? `<span class="hint">${t('ui.sugg.autoNote', { n: LAST_AUTO_APPLIED })}</span>` : '';
  const title = n
    ? `${t('ui.sugg.toConfirm', { n })} <span class="sugg-sub">${t('ui.sugg.affects')}</span>`
    : t('ui.sugg.autoSorted', { n: LAST_AUTO_APPLIED });
  const bulk = n
    ? `<button class="chip" id="sugg-apply-all">${t('ui.sugg.applyAll')}</button><button class="chip ghost" id="sugg-dismiss-all">${t('ui.sugg.dismissAll')}</button>`
    : `<button class="chip ghost" id="sugg-dismiss-all">${t('ui.sugg.dismiss')}</button>`;
  const item = (merchant, type, reason, attrs) => `
        <li>
          <span class="sugg-merch" title="${esc(merchant)}">${esc(merchant)}</span>
          <span class="sugg-arrow">→</span>
          <span class="tag sugg-type special">${esc(type === 'saved' ? t('ui.cat.saved') : catLabel(type))}</span>
          ${reason ? `<span class="sugg-reason" title="${esc(reason)}">${esc(reason)}</span>` : ''}
          <span class="sugg-row-actions"><button class="chip apply" ${attrs}>${t('ui.scope.apply')}</button><button class="chip ghost dismiss" ${attrs} title="${t('ui.sugg.dismiss')}">✕</button></span>
        </li>`;
  el.innerHTML = `
    <div class="sugg-card">
      <div class="sugg-head">
        <span class="sugg-title">${title}</span>
        ${autoNote}
        <span class="sugg-bulk">${bulk}</span>
      </div>
      ${n ? `<ul class="sugg-list">${SUGGESTIONS.map((s, i) => item(s.merchant, s.type, s.reason, `data-i="${i}"`)).join('')}${
    saves.map((s) => item(s.label, 'saved', t('ui.sugg.investing', { amt: money(s.total) }), `data-save="${esc(s.merchant)}"`)).join('')}</ul>` : ''}
    </div>`;
  const dismissNote = async () => {
    SUGGESTIONS = []; LAST_AUTO_APPLIED = 0; saveSuggestions().catch(() => {});
    await dismissSavings(saves.map((s) => s.merchant));
    renderSuggestions();
  };
  el.querySelector('#sugg-dismiss-all').onclick = dismissNote;
  if (!n) return;
  el.querySelector('#sugg-apply-all').onclick = () => applyAllSuggestions();
  el.querySelectorAll('.sugg-list .apply[data-i]').forEach((b) => b.addEventListener('click', () => applyOneSuggestion(+b.dataset.i)));
  el.querySelectorAll('.sugg-list .dismiss[data-i]').forEach((b) => b.addEventListener('click', () => {
    SUGGESTIONS.splice(+b.dataset.i, 1); if (!SUGGESTIONS.length) LAST_AUTO_APPLIED = 0; saveSuggestions().catch(() => {}); renderSuggestions();
  }));
  el.querySelectorAll('.sugg-list .apply[data-save]').forEach((b) => b.addEventListener('click', () => applySavings([b.dataset.save])));
  el.querySelectorAll('.sugg-list .dismiss[data-save]').forEach((b) => b.addEventListener('click', async () => { await dismissSavings([b.dataset.save]); renderSuggestions(); }));
}

// A Saved suggestion confirmed: the rule, keyed as the engine keyed it.
async function applySavings(keys) {
  if (!keys.length) return;
  for (const k of keys) EDITS.set(`ov:${k}`, 'savings');
  applyEdits();
  await saveEdits();
  await afterCategoriesChanged();
}

// "Not savings": remembered, so the suggestion never comes back.
async function dismissSavings(keys) {
  if (!keys.length) return;
  for (const k of keys) EDITS.set(`nosave:${k}`, true);
  applyEdits();
  await saveEdits();
}

async function applyOneSuggestion(i) {
  const s = SUGGESTIONS[i]; if (!s) return;
  SUGGESTIONS.splice(i, 1);
  if (!SUGGESTIONS.length) LAST_AUTO_APPLIED = 0; // batch fully handled
  await saveSuggestions().catch(() => {});
  await applyRuleByMerchant(s.merchant, s.type); // recomputes + re-renders the report
  stampQuest(runBash, 'cfo-sort'); // the player sorted an uncategorized merchant (quest.js)
  renderSuggestions();
}

async function applyAllSuggestions() {
  const list = SUGGESTIONS.slice();
  SUGGESTIONS = [];
  LAST_AUTO_APPLIED = 0;
  await saveSuggestions().catch(() => {});
  for (const s of savingSuggestions()) EDITS.set(`ov:${s.merchant}`, 'savings');
  applyEdits();
  await saveEdits();
  for (const s of list) await applyRuleByMerchant(s.merchant, s.type, false);
  await afterCategoriesChanged(); // single recompute for the whole batch
  if (list.length) stampQuest(runBash, 'cfo-sort'); // the player sorted them (quest.js)
  renderSuggestions();
}

// ── Chat session ──
// Import one or many files (picker multi-select OR drag-and-drop of several).
// Sequential so each account prompt resolves before the next file.
async function handleImport(files) {
  const list = Array.from(files || []);
  if (!list.length) return;
  const results = [];
  for (let i = 0; i < list.length; i++) {
    setStatus(list.length > 1 ? t('ui.imp.progress', { i: i + 1, n: list.length, file: list[i].name }) : t('ui.imp.analyzing'));
    try {
      results.push(await importFile(list[i], i, list.length));
    } catch (e) {
      results.push({ file: list[i].name, error: e.message });
      setStatus(t('ui.imp.error', { file: list[i].name, msg: e.message }), true);
      console.error('[cfo] import failed', list[i].name, e);
    }
  }
  announceImport(results);
}

// An import batch is acknowledged by the PAGE, in facts on the status line —
// never a sentence in the chat written by code (every message a person reads
// is hers). What happened goes to her as a note she reads with the report on
// her next turn (`page_did`, latest.sh), so she can mention it in her words.
// The model itself only runs when the person asks — or turned auto-review on.
function announceImport(results) {
  const ok = results.filter((r) => r && r.added != null);
  if (!ok.length) return; // nothing landed — errors/skips are on the status line
  const newTotal = ok.reduce((a, r) => a + r.added, 0);
  const dupTotal = ok.reduce((a, r) => a + r.dup, 0);
  const skipped = results.filter((r) => r && r.skipped).map((r) => r.file);
  const failed = results.filter((r) => r && r.error).map((r) => r.file);
  setStatus(importStatus({ files: ok.length, added: newTotal, dup: dupTotal, skipped, failed }));
  tellLing('import', importNote(ok, skipped, failed));
  if (newTotal === 0) return; // all already on file — nothing to review or undo
  // The undo affordance shows whichever way the review goes.
  offerUndo(ok);
  // A review is a model turn — it costs — so it runs unasked ONLY when the
  // person turned auto-review on (default off; the folder watch lands here
  // too, unattended). Otherwise the status line offers a Review button.
  // Uncategorized merchants go first: the agent-teacher proposes rules for the
  // residual, which the user approves in the Review card.
  const residual = computeResidual();
  if (autoReviewOn()) { setTimeout(() => runImportReview(residual.length), 600); return; }
  offerReview(residual.length);
}

// The model turn an import can lead to: sort the uncategorized residual first,
// else the full review.
function runImportReview(residualCount) {
  if (residualCount) { try { chat?.send?.(CLASSIFY_PROMPT); } catch { /* ignore */ } }
  else startReview();
}

// Auto-review off: the person starts the (costly) turn themselves.
function offerReview(residualCount) {
  const el = document.getElementById('status');
  const b = document.createElement('button');
  b.className = 'chip review-link'; b.textContent = t('ui.review.btn');
  b.title = residualCount ? t('ui.review.sortTitle') : t('ui.review.runTitle');
  b.onclick = () => { b.remove(); runImportReview(computeResidual().length); };
  el.appendChild(b);
}

// Inline undo affordance in the status line for the just-completed import(s) —
// the immediate-regret path. The full history lives on the Transactions tab.
function offerUndo(ok) {
  const ids = ok.map((r) => r.importId).filter(Boolean);
  if (!ids.length) return;
  const el = document.getElementById('status');
  const a = document.createElement('a');
  a.href = '#'; a.className = 'undo-link'; a.textContent = `  ${ids.length > 1 ? t('ui.imports.undoAll') : t('ui.imports.undo')}`;
  a.onclick = async (e) => {
    e.preventDefault();
    a.remove();
    for (const id of ids) await undoImport(id);
  };
  el.appendChild(a);
}

// Default OFF: a review is a model turn, and it only runs unasked when the
// person switched this on (the folder watch imports unattended).
const autoReviewOn = () => { try { return localStorage.getItem('cfo:auto-review') === '1'; } catch { return false; } };

// ── On-open reminders (deterministic, no LLM, no mission needed) ──
// Checks run against the freshly computed view when the page opens; each
// distinct reminder fires ONCE per expected date / stale state (localStorage).
function openReminders() {
  if (!LAST_VIEW || !LEDGER.length) return;
  const today = localToday();
  const daysUntil = (iso) => Math.round((new Date(iso) - new Date(today)) / 86400000);
  const once = (key) => {
    try {
      if (localStorage.getItem(key)) return false;
      localStorage.setItem(key, '1');
      return true;
    } catch { return true; }
  };
  const lines = [];
  for (const p of LAST_VIEW.payment_schedule || []) {
    if (!p.next_expected) continue;
    if (p.missed_in_data) {
      if (once(`cfo:rem3:miss:${p.account}:${p.next_expected}`)) lines.push(t('ui.rem.missed', { card: p.label, date: p.next_expected }));
    } else {
      const d = daysUntil(p.next_expected);
      if (d >= 0 && d <= 3 && once(`cfo:rem3:due:${p.account}:${p.next_expected}`)) {
        lines.push(t('ui.rem.due', { card: p.label, date: p.next_expected, when: d === 0 ? t('ui.today') : t('ui.inDays', { n: d }) }));
      }
    }
  }
  const newest = LEDGER.reduce((m, r) => (r.date && r.date > m ? r.date : m), '');
  if (newest && daysUntil(newest) <= -35 && once(`cfo:rem3:stale:${newest}`)) {
    lines.push(t('ui.rem.stale', { date: newest }));
  }
  // Facts on the status line, not a chat message: the page shows what it
  // holds; she tells.
  if (lines.length) setStatus(lines.join(' · '));
}

// Resume a recent chat: if the latest cfo session had activity within 24h,
// reattach to it; otherwise mint a fresh one. The report is independent of this.
// Activity = `updated_at` (the engine sets it from the transcript's mtime); a
// chat begun two days ago and spoken in an hour ago is still today's.
// A session never spoken in (updated_at == created_at) is a lost kickoff — the
// embed's transport dropped before the hidden greeting landed. Resuming it
// silently left "No messages" all day; reuse it, but greet again.
const lastActive = (s) => s.updated_at || s.created_at || 0;
const spoken = (s) => (s.updated_at || 0) > (s.created_at || 0);
async function recentSession() {
  try {
    const recent = (await listSkillSessions(SKILL))
      .filter((s) => (Date.now() / 1000 - lastActive(s)) / 3600 < 24)
      .sort((a, b) => lastActive(b) - lastActive(a));
    const talk = recent.find(spoken);
    if (talk) return { id: talk.id, greet: false };
    return recent.length ? { id: recent[0].id, greet: true } : { id: null, greet: true };
  } catch { return { id: null, greet: true }; }
}

async function mountChat(sessionId) {
  try {
    chat = await window.LinggenUI.mount(document.getElementById('chat-panel'), {
      skillName: SKILL, agentId: 'ling', modelId: MODEL_ID, title: 'CFO',
      sessionId: sessionId || undefined,
      onStreamToken: () => { chatActivity = true; },
      onContentBlock: (payload) => {
        chatActivity = true;
        if (payload?.tool === 'PageUpdate' && payload?.args) {
          try {
            const args = typeof payload.args === 'string' ? JSON.parse(payload.args) : payload.args;
            applyPageUpdate(args);
          } catch (e) { console.warn('[cfo] PageUpdate parse', e); }
        }
        // A report summary landed in data/reports.json — show it. Its start
        // and its finish both arrive; the reload waits for the write.
        if (payload?.tool === 'SaveReport') {
          clearTimeout(reportReload);
          reportReload = setTimeout(() => reportSaved().catch(() => {}), 800);
        }
      },
    });
  } catch (e) { console.error('[cfo] chat mount failed', e); }
}

// Fresh sessions get a HIDDEN trigger message (pulse/apple-shifu pattern) — the
// agent's actual opening is scripted in SKILL.md § 0 (introduce) and § 0b. One LLM turn
// per new session; resumed sessions stay silent.
const GREETING_TRIGGER = 'The user just opened the CFO app (this message is hidden from them). Introduce yourself now, following sections "0. Introduce yourself" and "0b. Come to them" of your instructions.';
let chatActivity = false; // any stream/content event from the embed iframe
let reportReload = null;

// The embed needs its message listener + WebRTC channel up before it can accept
// a posted message — an immediate post-mount send is silently lost. Send after a
// grace delay, then retry ONCE iff the chat has shown no activity at all.
function triggerGreeting() {
  chatActivity = false;
  const send = () => { try { chat?.sendHidden?.(GREETING_TRIGGER); } catch { /* ignore */ } };
  setTimeout(send, 1500);
  setTimeout(() => { if (!chatActivity) send(); }, 8000);
}

function showHelp() {
  const root = document.getElementById('modal');
  root.hidden = false;
  root.innerHTML = `
    <div class="modal-card">
      <h3>${t('ui.title')}</h3>
      <ol class="help-steps">
        <li>${t('ui.helpm.s1')}</li>
        <li>${t('ui.helpm.s2', { btn: `<b>${t('ui.import')}</b>` })}</li>
        <li>${t('ui.helpm.s3')}</li>
      </ol>
      <p class="hint">${t('ui.helpm.privacy')}</p>
      <div class="modal-actions"><button id="intro-ok" class="btn">${t('ui.helpm.ok')}</button></div>
    </div>`;
  root.querySelector('#intro-ok').onclick = () => { root.hidden = true; root.innerHTML = ''; };
}

// ── Folder-watch: auto-import statements dropped into a watched folder ──
// Pure JS: a poll loop lists the folder via /api/bash and feeds new files through
// the SAME importFile pipeline (parse → redact → dedup) — nothing leaves the
// machine. Only files matching an ALREADY-KNOWN account fingerprint import
// silently (autoOnly); an unknown account is left for a one-time manual drag, so
// a stray CSV in the folder is never ingested or modal-popped unprompted. This
// is polling (no fs-events); a true always-on watch would need a daemon watcher.
const loadWatchSeen = async () => { WATCH_SEEN = await readJson(`${DATA}/watch-state.json`, {}); };
const saveWatchSeen = () => writeB64(`${DATA}/watch-state.json`, JSON.stringify(WATCH_SEEN));

function startWatch() {
  if (WATCH_TIMER) { clearInterval(WATCH_TIMER); WATCH_TIMER = null; }
  if (!WATCH.enabled) return;
  pollWatchFolder();
  WATCH_TIMER = setInterval(pollWatchFolder, 12000);
}

// Read one file from disk via /api/bash and run it through the normal import.
async function importViaBash(path) {
  const q = path.replace(/(["\\$`])/g, '\\$1');
  const b64 = (await runBash(`base64 < "${q}" 2>/dev/null | tr -d '\\n'`)).trim();
  if (!b64) throw new Error('unreadable');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const name = path.split('/').pop() || 'statement';
  const file = new File([bytes], name, { type: /\.pdf$/i.test(name) ? 'application/pdf' : 'text/csv' });
  return importFile(file, 0, 1, { autoOnly: true });
}

async function pollWatchFolder() {
  if (!WATCH.enabled || WATCH_BUSY || STAGING || document.hidden) return;
  WATCH_BUSY = true;
  try {
    const dir = (WATCH.folder || '~/Downloads').replace(/^~(?=\/|$)/, '$HOME');
    const nameExpr = WATCH.globs.split(',').map((g) => g.trim()).filter(Boolean)
      .map((g) => `-iname '${g.replace(/'/g, '')}'`).join(' -o ');
    if (!nameExpr) return;
    // List "mtime\tsize\tpath" for recent matching files (macOS + Linux stat).
    const cmd = `[ -d "${dir}" ] || exit 0; `
      + `find "${dir}" -maxdepth 1 -type f \\( ${nameExpr} \\) -mtime -45 2>/dev/null | while IFS= read -r f; do `
      + `mt=$(stat -f %m "$f" 2>/dev/null || stat -c %Y "$f" 2>/dev/null); `
      + `sz=$(wc -c < "$f" 2>/dev/null | tr -d ' '); printf '%s\\t%s\\t%s\\n' "$mt" "$sz" "$f"; done`;
    const out = await runBash(cmd);
    const fresh = [];
    for (const line of out.split('\n')) {
      if (!line.trim()) continue;
      const parts = line.split('\t');
      if (parts.length < 3) continue;
      const path = parts.slice(2).join('\t'), key = `${parts[0]}:${parts[1]}`;
      if (WATCH_SEEN[path] === key) continue;       // already processed at this mtime/size
      fresh.push({ path, key });
      if (fresh.length >= 8) break;                 // cap per tick
    }
    if (!fresh.length) return;

    const results = []; let unknown = 0, changed = false;
    for (const { path, key } of fresh) {
      try {
        const res = await importViaBash(path);
        if (res && res.added != null) results.push(res);
        else if (res && res.skipped === 'unknown-account') unknown++;
      } catch { /* not a statement / unreadable — skip silently */ }
      WATCH_SEEN[path] = key; changed = true;        // processed (success, skip, or unparseable)
    }
    if (changed) await saveWatchSeen().catch(() => {});
    if (results.length) announceImport(results);      // ack + auto-review/classify, same as a drag
    else if (unknown) setStatus(t('ui.watch.unknown', { n: unknown }));
  } catch (e) { console.warn('[cfo] watch poll', e); }
  finally { WATCH_BUSY = false; }
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadLanguage(); // the person's language, before a word renders
  document.title = t('ui.docTitle');
  applyI18n();
  await loadConfig(); // currency + category overrides, before the first import

  // App mode: per-skill override (localStorage 'cfo:model') if set. Otherwise
  // empty → the engine uses the user's global default model.
  try { MODEL_ID = APP_MODE ? (localStorage.getItem('cfo:model') || '') : ''; } catch { /* ignore */ }

  await resumeState();                  // land on the existing financial picture
  loadMarketRate();                     // background; re-renders/saves when it lands
  loadFx();                             // only fetches when accounts hold 2+ currencies
  const { id: sid, greet } = await recentSession();
  await mountChat(sid);                 // resume <24h chat, else fresh
  showTabSuggestions();
  if (greet) triggerGreeting();         // fresh, or a kickoff that never landed
  openReminders();                      // payment/staleness checks, once per state
  await loadWatchSeen();                // folder-watch: auto-import dropped statements
  startWatch();
  // Coming back into view is the one moment we know the user is looking at this
  // page — pick up whatever a paired phone wrote into the shared files while the
  // tab sat idle, then look for dropped statements. Without the first half the
  // page can sit for hours showing a budget the phone deleted.
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    if (await refreshShared()) refreshView();
    pollWatchFolder();
  });

  wireTooltip();
  initInvestments({
    runBash, readJson, writeB64, esc, saveEdits,
    edits: () => EDITS,
    confirm: confirmDialog,
    ask: (text) => {
      if (!chat?.sendHidden) return false;
      chat.sendHidden(text);
      return true;
    },
    say: (text) => {
      if (!chat?.send) return false;
      chat.send(text);
      return true;
    },
    drawn: () => { if (VIEW_MODE === 'invest') showTabSuggestions(); },
    data: DATA,
  });
  initWeekly({ readJson, esc, data: DATA });
  document.querySelectorAll('#tabs .tab').forEach((t) => t.addEventListener('click', () => switchView(t.dataset.view)));
  // A link may name the tab to land on (?tab=txn — what a quest's `open` sends).
  const askedTab = new URLSearchParams(location.search).get('tab');
  if (askedTab && askedTab !== VIEW_MODE && document.querySelector(`#tabs .tab[data-view="${CSS.escape(askedTab)}"]`)) switchView(askedTab);
  document.getElementById('help-btn')?.addEventListener('click', showHelp);

  // Currency: code shown + switchable (CAD vs USD vs CNY…); persists to config.
  const curSel = document.getElementById('currency-sel');
  if (curSel) {
    const codes = CURRENCY_CODES.includes(CURRENCY_CODE) ? CURRENCY_CODES : [CURRENCY_CODE, ...CURRENCY_CODES];
    curSel.innerHTML = codes.map((c) => `<option ${c === CURRENCY_CODE ? 'selected' : ''}>${c}</option>`).join('');
    curSel.addEventListener('change', async () => {
      CURRENCY_CODE = curSel.value;
      CURRENCY = currencySymbol(CURRENCY_CODE);
      await updateConfig((cfg) => { cfg.currency = CURRENCY_CODE; });
      loadMarketRate(); // benchmark is per-currency; nulls now, refills async
      await migrateLedgerRows(); // assumed accounts follow the home currency
      await loadFx();
      await rebuildReport();
      refreshView();
      if (VIEW_MODE === 'txn') renderTxnView();
    });
  }

  // First visit: show the help once, then stay out of the way.
  try {
    if (!localStorage.getItem('cfo:help-seen')) {
      localStorage.setItem('cfo:help-seen', '1');
      showHelp();
    }
  } catch { /* ignore */ }
  const arT = document.getElementById('auto-review-toggle');
  if (arT) {
    arT.checked = autoReviewOn();
    arT.addEventListener('change', () => { try { localStorage.setItem('cfo:auto-review', arT.checked ? '1' : '0'); } catch { /* ignore */ } });
  }
  document.getElementById('insights-clear')?.addEventListener('click', () => {
    INSIGHTS = [];
    renderInsights();
    saveInsights().catch(() => {});
  });
  document.getElementById('run-review')?.addEventListener('click', () => {
    if (!LEDGER.length) { setStatus(t('ui.review.needData')); return; }
    startReview();
  });

  // The custom-range popover dismisses on click-outside or Escape.
  document.addEventListener('click', (e) => {
    const pop = document.getElementById('range-pop');
    if (!pop || pop.hidden) return;
    if (!pop.contains(e.target) && e.target.id !== 'range-custom') pop.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { const pop = document.getElementById('range-pop'); if (pop) pop.hidden = true; }
  });

  const input = document.getElementById('file-input');
  input.addEventListener('change', () => { handleImport(input.files); input.value = ''; });

  // ── Chat panel resizer: drag the divider; width persists; dbl-click resets.
  const app = document.getElementById('app');
  const rz = document.getElementById('pane-resizer');
  const clampW = (w) => Math.min(Math.max(w, 280), Math.round(window.innerWidth * 0.6));
  const applyChatW = (w) => { app.style.gridTemplateColumns = `1fr 6px ${w}px`; };
  let chatW = 480;
  try { chatW = clampW(+localStorage.getItem('cfo:chat-width') || 480); } catch { /* ignore */ }
  applyChatW(chatW);
  rz?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    rz.setPointerCapture(e.pointerId);
    document.body.classList.add('resizing');
    const move = (ev) => { chatW = clampW(window.innerWidth - ev.clientX - 3); applyChatW(chatW); };
    const up = () => {
      document.body.classList.remove('resizing');
      rz.removeEventListener('pointermove', move);
      rz.removeEventListener('pointerup', up);
      try { localStorage.setItem('cfo:chat-width', String(Math.round(chatW))); } catch { /* ignore */ }
    };
    rz.addEventListener('pointermove', move);
    rz.addEventListener('pointerup', up);
  });
  rz?.addEventListener('dblclick', () => {
    chatW = 480;
    applyChatW(chatW);
    try { localStorage.setItem('cfo:chat-width', '480'); } catch { /* ignore */ }
  });

  const pane = document.getElementById('report-pane');
  pane.addEventListener('dragover', (e) => { e.preventDefault(); pane.classList.add('drag'); });
  pane.addEventListener('dragleave', () => pane.classList.remove('drag'));
  pane.addEventListener('drop', (e) => {
    e.preventDefault();
    pane.classList.remove('drag');
    handleImport(e.dataTransfer.files);
  });
});
