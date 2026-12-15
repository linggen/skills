// lingtian-page.js — 灵田's page side: the panel over the stage, the taps, the verbs (rules/lingtian.mjs is the one writer; every
// number and every refusal is the rules'), the bug round (step 6: `bugs --patch=i` opens it, the board is the 接雨 kit's, `bugs
// --patch=i --caught=n` settles it), the 饭桶's field pot (step 7) and the 昨夜 card (step 12's page half). lingjing.js makes one with
// its own helpers (`createField`) and routes to it in four places: the draw, the icon's tap, the cover rule (`boards`, `roundRunning`)
// and 银月's line (`herSaid`). The drawing is lingtian.js; the 狰's walking is lingtian-zheng.js.
// The field's countdowns are not here: nothing in this file reads `left_min`, `ripe_at` or `work.next_at`.
import { fieldHtml, fieldArt, herbSrc, spotsOf, wordsOf, zhengArt } from './lingtian.js';
import { createZheng } from './lingtian-zheng.js';
import { esc } from './esc.js';
import { forget as forgetShell, frameHtml, shellFor, toolHtml } from './games/shell.js';

export const ROUND_ID = 'lingtian-round';
const TOAST_MS = 3200;
const HER_MS = 6500;

export function createField(d) {
  const ui = { sel: null, sheet: null, pot: [], toast: null, sheetNote: null, her: null, night: false, nightKey: null };
  let page = null, box = null, drawn = null, zheng = null, round = null, wasOpen = false, busy = false, toastT = 0, herT = 0;

  const ctx = () => ({ look: d.look(), lang: d.lang(), artBase: d.artBase(), cardFace: d.cardFace });
  const lt = () => d.look()?.lingtian ?? null;

  /* ── The panel: two persistent children — the page (repainted when its html changes) and the round's box ── */
  function mountParts(host) {
    if (page) return;
    page = host.ownerDocument.createElement('div'); page.className = 'lt-page';
    box = host.ownerDocument.createElement('div'); box.className = 'lt-roundbox'; box.hidden = true;
    host.append(page, box);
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
    if (round && !round.done) settle(true);
    closeRoundBox();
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
    if (kind === 'bugs') return openRound(Number(i));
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

  /* ── The bug round: the 接雨 kit in a shell frame over the field (the one hold, lingjing.js holdUnseen, sees it through `boards`) ── */
  async function openRound(i) {
    if (round) return;
    const r = await d.verb('lingtian', { action: 'bugs', patch: i }).catch(d.failed);
    if (!r.ok) { say(d.refusal(r)); return paint(); }
    const rain = await import('./games/rain.js'), level = r.round.level, lang = d.lang();
    forgetShell(ROUND_ID);
    const mine = round = { i, mod: rain, stop: new AbortController(), peek: null, done: false };
    box.hidden = false;
    box.style.setProperty('--lt-ground', `url("${fieldArt(ctx(), 'ground-day-tall')}")`); // the painted field behind the round, not a bare band (Hanli 2026-11-22 on blank bands)
    box.innerHTML = frameHtml({ id: ROUND_ID, title: typeof level.name === 'string' ? level.name : level.name?.[lang] ?? level.name?.zh ?? '', kind: '', how: rain.howOf(level, lang), timed: true, lang,
      body: '<div class="g-mounthost lt-roundhost"></div>', out: toolHtml('close', wordsOf(lang).close, 'data-lt-round-quit') });
    const node = box.ownerDocument.createElement('div');
    node.className = 'g-mountnode';
    box.querySelector('.lt-roundhost').append(node);
    const reduced = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    Promise.resolve(rain.mount(node, { data: { levels: [level] }, seed: r.round.seed, lang, signal: mine.stop.signal, reducedMotion: reduced, shell: shellFor(ROUND_ID, 'rain'), peek: (f) => { mine.peek = f; } }))
      .then(() => settle(false)).catch((e) => { console.warn('[lingjing] the bug round', e); return settle(false); });
    d.holdNow();
  }
  /* The round ends — on its own (the 30 s are up) or by his ✕. The rules hear it only if he played: a ✕ before the first basket sends
     nothing and costs nothing (games/rain.js `report`). */
  async function settle(quit) {
    const mine = round;
    if (!mine || mine.done) return;
    mine.done = true;
    const rep = mine.peek ? mine.mod.report(mine.peek()) : { finished: false, played: false, caught: 0 };
    mine.stop.abort();
    d.holdNow();
    if (!rep.finished && !rep.played) return closeRoundBox();
    const r = await d.write('lingtian', { action: 'bugs', patch: mine.i, caught: rep.caught }).catch(d.failed);
    say(r.ok ? r.say : d.refusal(r));
    if (quit || !r.ok) closeRoundBox();
    else box.insertAdjacentHTML('beforeend', `<div class="lt-rresult"><p>${esc(r.say ?? '')}</p><button type="button" class="lt-go" data-lt-round-quit>${esc(wordsOf(d.lang()).nightGo)}</button></div>`);
    await d.refresh();
  }
  function closeRoundBox() {
    if (!box) return;
    box.hidden = true; box.innerHTML = '';
    forgetShell(ROUND_ID);
    round = null;
    paint();
  }

  /* ── Taps ── */
  const pick = (k) => { ui.sel = ui.sel === k ? null : k; ui.toast = null; paint(); };
  const TAPS = [
    ['[data-lt-round-quit]', () => (round && !round.done ? settle(true) : closeRoundBox())],
    ['[data-lt-night-go]', () => { ui.night = false; paint(); }],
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
    /* The cover rule: the board the field keeps while the round runs, in the shape `boards` holds (lingjing.js holdUnseen). */
    boards: () => (round && !round.done ? new Map([[ROUND_ID, { mod: round.mod, get state() { return round.peek?.() ?? {}; } }]]) : new Map()),
    roundRunning: () => Boolean(round && !round.done),
    /* The panel's Esc: the round first, then a sheet, then the card, then the panel. */
    esc() {
      if (round) { settle(true); return true; }
      if (ui.sheet) { ui.sheet = null; paint(); return true; }
      if (ui.night) { ui.night = false; paint(); return true; }
      return false;
    },
    /* 银月 spoke while the panel was open: her line stands on the scene and the card; the 狰 bristles, as at the proto. True when the
       panel took it — then the page does not say it again in the footer bubble (it lies over the sheets) or the chat. */
    herSaid(text) {
      if (!d.isOpen() || !text) return false;
      ui.her = text;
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
