// lingtian-page.js — 灵田's page side: the panel over the stage, the taps, the verbs (rules/lingtian.mjs is the one writer; every
// number and every refusal is the rules'; bugs go by one tap, `bugs --patch=i`, like any move), the 饭桶's field pot (step 7) and the
// 昨夜 card (step 12's page half). lingjing.js makes one with its own helpers (`createField`) and routes to it in three places: the
// draw, the icon's tap and 银月's line (`herSaid`). The drawing is lingtian.js; the 狰's walking is lingtian-zheng.js.
// The field's countdowns are not here: nothing in this file reads `left_min`, `ripe_at` or `work.next_at`.
import { fieldHtml, fieldArt, herbSrc, patchNeed, spotsOf, wordsOf, zhengArt } from './lingtian.js';
import { createZheng } from './lingtian-zheng.js';

const TOAST_MS = 3200;
const HER_MS = 6500;

export function createField(d) {
  const ui = { sel: null, sheet: null, pot: [], toast: null, sheetNote: null, her: null, herNew: false, night: false, nightKey: null };
  let page = null, drawn = null, zheng = null, wasOpen = false, busy = false, toastT = 0, herT = 0;

  const ctx = () => ({ look: d.look(), lang: d.lang(), artBase: d.artBase(), cardFace: d.cardFace });
  const lt = () => d.look()?.lingtian ?? null;

  /* ── The panel: the page, repainted when its html changes ── */
  function mountParts(host) {
    if (page) return;
    page = host.ownerDocument.createElement('div'); page.className = 'lt-page';
    host.append(page);
    zheng = createZheng({ src: (n) => zhengArt(ctx(), n), flySrc: fieldArt(ctx(), 'butterfly'), still: d.still(), ripe: ripeSpot, doc: host.ownerDocument });
  }
  /* Where a ripe herb waits, for the 狰's walk: beside its patch, facing it. */
  function ripeSpot() {
    const t = lt(), spots = t ? spotsOf(t) : [];
    let best = null;
    for (const p of t?.patches ?? []) if (p.herb && p.ripe && (!best || (p.herb.age ?? 0) > (best.herb.age ?? 0))) best = p;
    if (!best) return null;
    const [x, y] = spots[best.i], left = x > 55;
    return { x: x + (left ? -13 : 13), y: y + 7, face: left ? 1 : -1, herbSrc: herbSrc(ctx(), best.herb) };
  }
  function paint() {
    if (!page || !lt()) return;
    const html = fieldHtml(ctx(), ui);
    if (html !== drawn) { page.innerHTML = html; drawn = html; }
    ui.herNew = false; // her bubble pops in once, as it is first drawn; a later repaint keeps it still
    zheng.attach(page.querySelector('[data-lt-zslot]'));
  }
  function draw() {
    const host = d.host(), open = d.isOpen();
    host.hidden = !open;
    if (!open) { if (wasOpen) closed(); return; }
    mountParts(host);
    if (!wasOpen) { wasOpen = true; zheng.start(1200); }
    nightCheck();
    paint();
  }
  function closed() {
    wasOpen = false;
    zheng?.stop();
    Object.assign(ui, { sel: null, sheet: null, pot: [], toast: null, sheetNote: null, night: false, her: null });
    drawn = null;
  }

  /* ── 昨夜: the card the first open of a day carries, before any move (a move rewrites `last_act`, and the night with it) ── */
  const nightDue = () => Boolean(lt()?.night?.any && !lt().night.told);
  function nightCheck() {
    const n = lt()?.night;
    if (ui.night || !nightDue() || ui.nightKey === n.at) return;
    Object.assign(ui, { night: true, nightKey: n.at, her: null });
    d.write('lingtian', { action: 'told' }).then(() => d.refresh()).catch(() => {});
    d.herNight(n);
  }

  /* The night card goes: her word under it was said there, so it does not stand again on the scene (her timer skips while the card is up). */
  function endNight() { ui.night = false; ui.her = null; }

  /* ── Verbs ── */
  function say(text) {
    ui.toast = text || null;
    clearTimeout(toastT);
    if (text) toastT = setTimeout(() => { ui.toast = null; paint(); }, TOAST_MS);
  }
  /* One move of the field: the rules' answer, in the rules' own words (`say` or its refusal), then the page reads again. */
  async function run(action, args = {}) {
    if (busy) return { ok: false };
    busy = true;
    const r = await d.write('lingtian', { action, ...args }).catch(d.failed);
    busy = false;
    say(r.ok ? r.say : d.refusal(r));
    paint();
    if (r.ok) await d.refresh();
    return r;
  }
  const keyOf = (k) => { const [id, age] = String(k).split(':'); return { id, age: Number(age) }; };

  async function act(kind, i) {
    ui.sel = null;
    if (kind === 'plant') { ui.sheet = { kind: 'plant', i: Number(i) }; return paint(); }
    if (kind === 'expand') return void await run('expand');
    const r = await run(kind, { patch: Number(i) });
    if (r.ok && kind === 'harvest') { ui.sheet = { kind: 'basket' }; ui.sheetNote = r.say ?? null; }
    return paint();
  }
  async function plantSeed(el) {
    const { id, age } = keyOf(el.dataset.ltSeed), r = await run('plant', { patch: Number(el.dataset.ltI), id, age });
    if (r.ok) ui.sheet = null;
    paint();
  }
  async function buy(el) {
    const r = await run('buy', { id: el.dataset.ltBuy, n: 1 });
    ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  async function feed(el) {
    const { id, age } = keyOf(el.dataset.ltFeed), r = await run('feed', { id, age, n: 1 });
    ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  async function sell(el) {
    const { id, age } = keyOf(el.dataset.ltSell), r = await run('sell', { id, age, n: 1 });
    ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  async function yaodan() {
    const r = await run('feed', { yaodan: 'true' });
    ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  /* The 饭桶's field pot: herbs of the basket, exactly three (fantong.json max_in, 三味入炉), fired through the 饭桶's own verb (`fantong feed --from=field`). */
  async function fire() {
    if (ui.pot.length !== 3 || busy) return; // the button waits for three; the rules refuse fewer (`too-few`) all the same
    busy = true;
    const r = await d.write('fantong', { action: 'feed', from: 'field', herbs: ui.pot.join(','), fuel: 0 }).catch(d.failed);
    busy = false;
    const outs = r.ok ? (r.outs ?? [r.out]).filter(Boolean).map((o) => o.name).join(' · ') : '';
    ui.sheetNote = r.ok ? [outs, r.say].filter(Boolean).join(' — ') : d.refusal(r);
    if (r.ok) ui.pot = [];
    paint();
    if (r.ok) await d.refresh();
  }

  /* ── Taps ── */
  /* A tap on a patch does the one thing it needs (lingtian.js patchNeed): empty → the seeds open, ripe → harvest, bugs → caught,
     dry → watered (Hanli 2026-12-16: 「现在播种要点3次 … 改成1次」, 「浇水也是, 点一次」). A patch that only grows shows its popup
     (what it is, when it is ripe). */
  const pick = (k) => {
    const p = typeof k === 'number' ? lt()?.patches?.[k] : null;
    const need = p ? patchNeed(p) : null;
    if (need) { ui.sel = null; ui.toast = null; return void act(need, k); }
    ui.sel = ui.sel === k ? null : k; ui.toast = null; paint();
  };
  const TAPS = [
    ['[data-lt-night-go]', () => { endNight(); paint(); }],
    ['[data-lt-close]', () => d.close()],
    ['[data-lt-act]', (el) => act(el.dataset.ltAct, el.dataset.ltI)],
    ['[data-lt-patch]', (el) => pick(el.dataset.ltPatch === 'next' ? 'next' : Number(el.dataset.ltPatch))],
    ['[data-lt-bed]', (el) => pick(Number(el.dataset.ltBed))],
    ['[data-lt-spring]', () => pick('spring')],
    ['[data-lt-sheet-close]', () => { ui.sheet = null; ui.sheetNote = null; paint(); }],
    ['[data-lt-sheet]', (el) => { ui.sheet = { kind: el.dataset.ltSheet }; ui.sheetNote = null; ui.sel = null; paint(); }],
    ['[data-lt-seed]', plantSeed],
    ['[data-lt-buy]', buy],
    ['[data-lt-feed]', feed],
    ['[data-lt-sell]', sell],
    ['[data-lt-topot]', (el) => { if (ui.pot.length < 3) { ui.pot = [...ui.pot, el.dataset.ltTopot]; paint(); } }],
    ['[data-lt-outpot]', (el) => { ui.pot = ui.pot.filter((_, k) => k !== Number(el.dataset.ltOutpot)); paint(); }],
    ['[data-lt-fire]', fire],
    ['[data-lt-yaodan]', yaodan],
    ['.lt-z', () => { zheng.rub(); ui.sheet = { kind: 'zheng' }; ui.sheetNote = null; ui.sel = null; paint(); }],
    ['[data-lt-scene]', () => { if (ui.sel != null) { ui.sel = null; paint(); } }],
  ];
  function tap(e) {
    for (const [sel, fn] of TAPS) {
      const el = e.target.closest?.(sel);
      if (el && d.host().contains(el)) { fn(el); return true; }
    }
    return false;
  }

  return {
    draw, tap, paint,
    /* The icon's tap, a chip's, the 图谱's link: the panel opens (the night card first, when the night is due). */
    open() { d.setOpen(true); },
    close() { d.close(); },
    /* The panel's Esc: a sheet first, then the card, then the panel. */
    esc() {
      if (ui.sheet) { ui.sheet = null; paint(); return true; }
      if (ui.night) { endNight(); paint(); return true; }
      return false;
    },
    /* 银月 spoke while the panel was open: her line stands on the scene and the card; the 狰 bristles, as at the proto. True when the
       panel took it — then the page does not say it again in the footer bubble (it lies over the sheets) or the chat. */
    herSaid(text) {
      if (!d.isOpen() || !text) return false;
      ui.her = text; ui.herNew = true;
      clearTimeout(herT);
      herT = setTimeout(() => { if (!ui.night) { ui.her = null; paint(); } }, HER_MS);
      zheng?.bristle(HER_MS);
      paint();
      return true;
    },
    /* Whether her word stands in the panel now (so nowhere else on the page). */
    holdsHer: () => d.isOpen(),
    nightDue,
  };
}
