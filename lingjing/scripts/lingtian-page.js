// lingtian-page.js — 灵田's page side: the panel over the stage, the taps, the verbs (rules/lingtian.mjs is the one writer; every
// number and every refusal is the rules'; bugs go by one tap, `bugs --patch=i`, like any move), the 饭桶's field pot (step 7) and the
// 昨夜 card (step 12's page half). lingjing.js makes one with its own helpers (`createField`) and routes to it in a few places: the
// draw, the icon's tap, 银月's line (`herSaid`, `herChat`) and the card over the scene (`nightPop`, `popTap`). The drawing is lingtian.js; the 狰's walking is lingtian-zheng.js.
// The field's countdowns are not here: nothing in this file reads `left_min`, `ripe_at` or `work.next_at`.
import { drillTag, fieldHtml, fieldArt, herbSrc, nightPopHtml, patchNeed, riseSealHtml, sheetBeast, spotsOf, zhengArt } from './lingtian.js';
import { createZheng } from './lingtian-zheng.js';
import { firstSentence } from './hersay.js';

const TOAST_MS = 3200;
const HER_MS = 6500;
const LESSON_MS = 20_000; // her word on a milestone comes well within it (hersay.js WAIT_MS, then a late line of hers)
const SEAL_MS = 4200; // lingjing.css `.feat`'s 4 s, and a breath

export function createField(d) {
  const ui = { sel: null, sheet: null, pot: [], toast: null, sheetNote: null, her: null, herNew: false, night: false, nightKey: null, pop: false };
  let page = null, drawn = null, zheng = null, wasOpen = false, busy = false, toastT = 0, herT = 0, seal = null;
  let lessonAt = -Infinity, herHeld = null; // when a milestone last went to her; her word come while its drill still plays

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
    zheng.refresh(); // a new stage brings its own frames (lingtian.js zhengArt)
    zheng.rest(lt().zheng?.asleep); // each read: asleep holds it lying down, awake lets it up — no timer
  }
  function draw() {
    drawPop();
    const host = d.host(), open = d.isOpen();
    host.hidden = !open;
    if (!open) { if (wasOpen) closed(); return; }
    mountParts(host);
    if (!wasOpen) {
      wasOpen = true; zheng.start(1200);
      // 灵兽袋's line (Look's `bag.news`, until a move stamps it said): a toast as the field opens — the phone's strip has no room for it.
      if (lt()?.bag?.news) say(lt().bag.news);
    }
    nightCheck();
    paint();
  }
  function closed() {
    wasOpen = false;
    zheng?.stop();
    seal?.remove(); seal = null;
    Object.assign(ui, { sel: null, sheet: null, pot: [], toast: null, sheetNote: null, night: false, her: null });
    drawn = null; herHeld = null;
  }

  /* ── 昨夜: the card the first open of a day carries, before any move (a move rewrites `last_act`, and the night with it) ── */
  const nightDue = () => Boolean(lt()?.night?.any && !lt().night.told);
  function nightCheck() {
    const n = lt()?.night;
    if (ui.night || !nightDue() || ui.nightKey === n.at) return;
    ui.night = true;
    tellNight(n);
  }
  /* The night is told once, the moment its card first shows (in the panel or over the scene): written, and 银月 asked for her word. */
  function tellNight(n) {
    Object.assign(ui, { nightKey: n.at, her: null });
    d.write('lingtian', { action: 'told' }).then(() => d.refresh()).catch(() => {});
    d.herNight(n);
  }

  /* The same card over the scene he is on, without opening the field (Hanli 2026-12-21: 「我关闭求签页后, 自动跳转到了灵田」).
     Called by lingjing.js fieldNightPop, which holds the gate; the card is nightHtml's, on a veil of its own (nightPopHtml). Its ✕, Esc and
     backdrop leave him where he was; its 「去灵田」 opens the field without the card again. Either way the night was told at show. */
  function nightPop() {
    const n = lt()?.night;
    if (ui.pop || d.isOpen() || !d.popHost || !nightDue() || ui.nightKey === n.at) return false;
    ui.pop = true;
    tellNight(n);
    drawPop();
    return true;
  }
  let popDrawn = '';
  function drawPop() {
    const host = d.popHost?.();
    if (!host) return;
    if (ui.pop && !lt()) Object.assign(ui, { pop: false, her: null }); // nothing to draw: nothing covers the stage, nothing takes the taps
    const html = ui.pop ? nightPopHtml(ctx(), lt(), ui) : '';
    if (html === popDrawn) return;
    host.innerHTML = html; popDrawn = html;
  }
  function endPop() { ui.pop = false; ui.her = null; drawPop(); d.holdNow?.(); } // a board held under the card is let go (the 签's close goes through show)
  /* A tap on the veil: the ✕ and the backdrop leave; the button goes to the field. */
  function popTap(e) {
    if (e.target.closest?.('[data-lt-night-field]')) { endPop(); d.setOpen(true); return true; }
    if (e.target.closest?.('[data-lt-night-go]') || e.target.classList?.contains('lt-night')) { endPop(); return true; }
    return false;
  }

  /* The night card goes: her word under it was said there, so it does not stand again on the scene (her timer skips while the card is up). */
  function endNight() { ui.night = false; ui.her = null; }

  /* ── Verbs ── */
  function say(text) {
    ui.toast = text || null;
    clearTimeout(toastT);
    if (text) toastT = setTimeout(() => { ui.toast = null; paint(); }, TOAST_MS);
  }
  /* One move of the field: the rules' answer, in the rules' own words (`say` or its refusal), then the page reads again. `moved(r)`
     runs on a move taken, before the read (the 狰's motion). THE place a breakthrough is seen: the 狰's read before the move against
     the read after — every verb that can lift it (feed from either sheet, 修行, the 妖丹) comes through here. */
  async function run(action, args = {}, moved = null) {
    if (busy) return { ok: false };
    busy = true;
    const before = lt()?.zheng ?? null;
    const r = await d.write('lingtian', { action, ...args }).catch(d.failed);
    busy = false;
    say(r.ok ? r.say : d.refusal(r));
    if (r.ok) moved?.(r);
    paint();
    if (r.ok) { await d.refresh(); risen(before, lt()?.zheng ?? null); }
    return r;
  }

  /* ── The breakthrough (design-lingchong § 5): across a realm line or into a new stage, a light pillar on the 狰 and the gold seal of
     his own 大成就 with its new 境界; a new 层 inside a realm, a short glow. By numbers and ids, never a name (a name read again in the
     other language is no rise). Plays once, never blocks: the seal takes no tap and goes by itself. ── */
  function risen(a, b) {
    if (!a || !b || !(b.L > a.L)) return;
    const stageNew = (b.stage?.id ?? null) !== (a.stage?.id ?? null), big = stageNew || b.realm > a.realm;
    zheng.flash(big ? 'rise' : 'layer');
    if (!big) return;
    ui.sheet = null; ui.sheetNote = null; // the sheet is put away so the 狰 and its light are seen (on a phone it covers the field)
    showSeal(riseSealHtml(d.lang(), b, stageNew));
    paint();
  }
  /* The seal lies over the panel beside the page, not in it: a repaint never restarts it. */
  function showSeal(html) {
    seal?.remove();
    const el = d.host().ownerDocument.createElement('div');
    el.className = 'feat lt-feat'; el.lang = d.lang();
    el.innerHTML = html;
    d.host().append(el);
    seal = el;
    setTimeout(() => { el.remove(); if (seal === el) seal = null; }, SEAL_MS);
  }
  const keyOf = (k) => { const [id, age] = String(k).split(':'); return { id, age: Number(age) }; };
  /* The beast a sheet's verbs are for (灵兽袋, design-lingchong § 11): the bag beast whose sheet is up — `{ beast }` for the rules — or
     none (the 狰's sheet, the field's tap: the rules take the one in the field). `here`: that beast is the one walking the field, so its
     motion plays on the scene; a beast in the bag has none. */
  const who = () => (ui.sheet?.id ? { beast: ui.sheet.id } : {});
  const here = () => !ui.sheet?.id || ui.sheet.id === lt()?.bag?.out;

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
  /* A seed tapped in the 种子 card: sown at once, where the rules pick (no patch sent — rules/lingtian.mjs sowSpot). */
  async function sow(el) {
    const { id, age } = keyOf(el.dataset.ltSow);
    await run('plant', { id, age });
  }
  async function buy(el) {
    const r = await run('buy', { id: el.dataset.ltBuy, n: 1 });
    ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  async function feed(el) {
    const { id, age } = keyOf(el.dataset.ltFeed), r = await run('feed', { ...who(), id, age, n: 1 }, here() ? (x) => zheng.eat(Boolean(x.slept), Boolean(x.liked)) : null);
    if (ui.sheet) ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  /* The 狰's verbs from its sheet (lingtian.js ZHENG_ACTS) and the stroke of a tap on it: one path each, through the rules; the motion
     plays only on a move taken. 散步 · 修行 · 睡觉 put the sheet away so it is seen doing it (the say stands as the toast). `liked`: the
     rules' word that this was its 性格's liked verb (rules/lingtian.mjs withZheng) — its glad pose follows; the page decides nothing. */
  const MOTION = {
    pet: (r) => zheng.rub(Boolean(r.liked)),
    walk: (r) => zheng.stroll(Boolean(r.slept), Boolean(r.liked)),
    cultivate: () => zheng.cultivate(),
    sleep: (r) => zheng.sleep(Boolean(r.liked)),
  };
  const AWAY = new Set(['walk', 'cultivate', 'sleep']);
  async function zhengAct(verb) {
    if (verb === 'feed') { ui.sheet = { ...ui.sheet, kind: 'zheng', feed: !ui.sheet?.feed }; ui.sheetNote = null; return paint(); }
    const field = here(), r = await run(verb, who(), field ? MOTION[verb] : null);
    if (r.ok && field && AWAY.has(verb)) { ui.sheet = null; ui.sheetNote = null; }
    else if (ui.sheet) ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  /* A tap on the 狰 in the field: its sheet opens and it is stroked — the same 抚触 as the sheet's button. */
  function tapZheng() {
    ui.sheet = { kind: 'zheng' }; ui.sheetNote = null; ui.sel = null;
    paint();
    return zhengAct('pet');
  }
  /* 训练 · 带上 (灵宠 P2): a skill drilled, or the carried set changed — the rules' answer is the note. */
  async function trainSkill(el) {
    const field = here(), r = await run('train', { ...who(), skill: el.dataset.ltTrain }, field ? drillSeen : null);
    if (ui.sheet && !(r.ok && field)) ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r); // a drill seen says it itself, as it ends
    paint();
  }
  /* A drill taken, seen in the field (lingtian-zheng.js drill): the rules' word on it waits for its end, where the gain stands over the 狰.
     Taught (the rules' `taught`: 银月 is there), a milestone goes to her as a fact — her word, never written here — and the sheet is put
     away, so the mark and her bubble are seen; a plain drill asks nobody. */
  function drillSeen(r) {
    const x = r.trained;
    if (!x) return;
    const lesson = Boolean(x.taught && x.mark);
    say(null);
    ui.sheetNote = null;
    if (lesson) { ui.sheet = null; lessonAt = Date.now(); }
    zheng.drill(x, {
      tag: drillTag(d.lang(), x), sleepsAfter: Boolean(r.slept), liked: Boolean(r.liked),
      shown() {
        say(r.say);
        if (ui.sheet) ui.sheetNote = r.say ?? null;
        paint();
        if (herHeld) { const line = herHeld; herHeld = null; if (d.isOpen()) herWord(line); }
      },
    });
    if (lesson) d.herLesson?.(x);
  }
  async function carrySkill(el) {
    const id = el.dataset.ltCarry, now = sheetBeast(lt(), ui)?.carry ?? [];
    const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    const r = await run('carry', { ...who(), skills: next.join(',') });
    if (ui.sheet) ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  async function sell(el) {
    const { id, age } = keyOf(el.dataset.ltSell), r = await run('sell', { id, age, n: 1 });
    ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  async function yaodan() {
    const r = await run('feed', { ...who(), yaodan: 'true' });
    if (ui.sheet) ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r); // a breakthrough put the sheet away (risen)
    paint();
  }
  /* 装备 (design-lingchong § 12): 戴上 opens the slot's picker on the sheet; a piece picked goes on through the rules (`wear`, `from` the beast
     wearing it when it is moved); 取下 takes it off (`unwear`). The rules' answer is the sheet's note. */
  function gearPick(el) { ui.sheet = { ...ui.sheet, gear: ui.sheet?.gear === el.dataset.ltGear ? null : el.dataset.ltGear }; ui.sheetNote = null; paint(); }
  async function wearPiece(el) {
    const r = await run('wear', { ...who(), piece: el.dataset.ltWear, ...(el.dataset.ltFrom ? { from: el.dataset.ltFrom } : {}) });
    if (ui.sheet) { ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r); if (r.ok) ui.sheet = { ...ui.sheet, gear: null }; }
    paint();
  }
  async function unwearPiece(el) {
    const r = await run('unwear', { ...who(), slot: el.dataset.ltUnwear });
    if (ui.sheet) ui.sheetNote = r.ok ? r.say ?? null : d.refusal(r);
    paint();
  }
  /* 灵兽袋: a beast's sheet opens from the bag (its verbs then name it), and one with field frames goes into the field. */
  function openBeast(el) { ui.sheet = { kind: 'zheng', id: el.dataset.ltBeast }; ui.sheetNote = null; ui.sel = null; paint(); }
  async function goOut(el) {
    const r = await run('out', { beast: el.dataset.ltOut });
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
    ['[data-lt-her]', () => d.askHer?.()],
    ['[data-lt-act]', (el) => act(el.dataset.ltAct, el.dataset.ltI)],
    ['[data-lt-patch]', (el) => pick(el.dataset.ltPatch === 'next' ? 'next' : Number(el.dataset.ltPatch))],
    ['[data-lt-bed]', (el) => pick(Number(el.dataset.ltBed))],
    ['[data-lt-spring]', () => pick('spring')],
    ['[data-lt-sheet-close]', () => { ui.sheet = null; ui.sheetNote = null; paint(); }],
    ['[data-lt-sheet]', (el) => { ui.sheet = { kind: el.dataset.ltSheet }; ui.sheetNote = null; ui.sel = null; paint(); }],
    ['[data-lt-seed]', plantSeed],
    ['[data-lt-sow]', sow],
    ['[data-lt-buy]', buy],
    ['[data-lt-feed]', feed],
    ['[data-lt-sell]', sell],
    ['[data-lt-topot]', (el) => { if (ui.pot.length < 3) { ui.pot = [...ui.pot, el.dataset.ltTopot]; paint(); } }],
    ['[data-lt-outpot]', (el) => { ui.pot = ui.pot.filter((_, k) => k !== Number(el.dataset.ltOutpot)); paint(); }],
    ['[data-lt-fire]', fire],
    ['[data-lt-yaodan]', yaodan],
    ['[data-lt-zact]', (el) => zhengAct(el.dataset.ltZact)],
    ['[data-lt-train]', trainSkill],
    ['[data-lt-carry]', carrySkill],
    ['[data-lt-beast]', openBeast],
    ['[data-lt-out]', goOut],
    ['[data-lt-gear]', gearPick],
    ['[data-lt-wear]', wearPiece],
    ['[data-lt-unwear]', unwearPiece],
    ['.lt-z', tapZheng],
    ['[data-lt-scene]', () => { if (ui.sel != null) { ui.sel = null; paint(); } }],
  ];
  function tap(e) {
    if (ui.pop) return popTap(e);
    for (const [sel, fn] of TAPS) {
      const el = e.target.closest?.(sel);
      if (el && d.host().contains(el)) { fn(el); return true; }
    }
    return false;
  }

  /* Her words up in the panel or the card, for a while; the 狰 bristles, as at the proto — but not at its teacher's word on what it has
     just learned. That word waits for the end of the drill it is about. */
  function herWord(text) {
    const lesson = Date.now() - lessonAt < LESSON_MS;
    if (lesson && zheng?.drilling() && !zheng.marked()) { herHeld = text; return; }
    Object.assign(ui, { her: text, herNew: true, herLesson: lesson });
    clearTimeout(herT);
    herT = setTimeout(() => { if (!ui.night && !ui.pop) { ui.her = null; paint(); } }, HER_MS);
    if (!lesson) zheng?.bristle(HER_MS);
    paint();
    drawPop();
  }

  return {
    draw, tap, paint,
    /* The icon's tap, a chip's, the 图谱's link: the panel opens (the night card first, when the night is due). */
    open() {
      // Opened by something else while the card is up over the scene (the 图谱's link): the card goes on in the panel, as a field opened by hand.
      if (ui.pop) { endPop(); ui.night = true; }
      d.setOpen(true);
    },
    close() { d.close(); },
    /* The panel's Esc: a sheet first, then the card, then the panel. */
    esc() {
      if (ui.sheet) { ui.sheet = null; paint(); return true; }
      if (ui.night) { endNight(); paint(); return true; }
      return false;
    },
    /* 银月 spoke while the panel was open: her line stands on the scene and the card. True when the
       panel took it — then the page does not say it again in the footer bubble (it lies over the sheets) or the chat. */
    herSaid(text) {
      if (!(d.isOpen() || ui.pop) || !text) return false;
      herWord(text);
      return true;
    },
    /* She answered in the chat beside the open field (N46qghyciQ, option A): her reply's first sentence stands in her bubble too, the
       whole of it in the chat as ever. Not under the 昨夜 card: that place is for her word on the night. */
    herChat(text) {
      const said = d.isOpen() && !ui.night && !ui.pop ? firstSentence(text) : null;
      if (said) herWord(said);
      return Boolean(said);
    },
    /* Whether her word stands in the panel now (so nowhere else on the page). */
    holdsHer: () => d.isOpen() || ui.pop,
    nightDue,
    nightPop,
    /* The card over the scene is up now; Esc leaves it (the page's Esc resolver, one press a close). */
    popUp: () => Boolean(popDrawn), // what is drawn (as the 签's `qianDrawn`), not what was asked
    escPop() { if (!ui.pop) return false; endPop(); return true; },
  };
}
