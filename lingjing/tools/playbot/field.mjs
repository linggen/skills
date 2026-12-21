// tools/playbot/field.mjs — the play bot's walk of 灵田 (build step 15, task YW6LKkqvYu): the field's panel played by tapping its
// real controls on a scratch save — open it from its icon, plant, buy a seed at the 种子铺, water, run the bug round, harvest, put
// herbs in the 饭桶's pot, feed the 狰, sell, open a patch, and see the 昨夜 card after a night away (the clock shifted:
// rules `shift --days=N`). playbot.mjs calls `walkField` once a size, with its own helpers; nothing here knows how a tap is made.
//
// Hard findings it adds (besides the bot's own no-response / layout / console-error / art-missing):
//   field-countdown  the field's page shows a time left (minutes, hours, a countdown) — design.md § Never: no countdown on a visit
//   field-wilt       the field's page says something wilted or died — nothing wilts, the 狰 never starves
// Everything else the walk meets is listed in played.json as steps (each with the rules' answer) or in unplayable.
import fs from 'node:fs';
import path from 'node:path';
export const SAVE_AT = '09-suifeng';
/* The words a field page never shows (lingtian-page.test.mjs locks the code; this reads the drawn page, as a player does). */
const COUNTDOWN = /\d+\s*(分钟|分钟后|小时|小時|秒|min\b|mins\b|minutes?|hours?|hrs?\b|sec\b|seconds?)|倒计时|countdown|还剩|剩余|后成熟|until ripe/i;
const WILT = /枯|凋|wilt|withered|starv|饿死|死了|\bdied\b|\bdead\b/i;
export const countdownIn = (text) => String(text).match(COUNTDOWN)?.[0] ?? null;
export const wiltIn = (text) => String(text).match(WILT)?.[0] ?? null;

/* What the walk may do, by step: `c` is playbot.mjs's kit (page, shot, tap, REACH, rules, patchSave, verbs, findings, …). */
export async function walkField(c) {
  const { page, size, phone, name, data, sleep, shot, tap, tapAt, open, clear, rules, patchSave, verbs, played, unplayable, findings, where } = c;
  const steps = [];
  const FIELD_VERBS = new Set(['lingtian', 'fantong']);
  const say = (o) => o?.say ?? o?.line ?? null;
  const field = () => rules(name, 'look', []).lingtian ?? null;
  /* The clock put `more` days ahead of where it stands: a seed already begins some days on (the story's own waits), and `shift --days=N`
     is a day count from the real day, not a step — so the target is read from the save's clock first. The verb is refused `busy` while
     the page's own call holds the save: asked again until it is taken. */
  const clockDays = () => { try { return Number(JSON.parse(fs.readFileSync(path.join(data, 'saves', name, 'clock.json'), 'utf8')).days) || 0; } catch { return 0; } };
  async function shiftBy(more) {
    const days = clockDays() + more;
    for (let k = 0; k < 20; k += 1) {
      const r = rules(name, 'shift', [`--days=${days}`]);
      if (r.ok && r.days === days) { const lt = field(); steps.push({ step: `clock +${more} days (to ${days})`, ok: true, ripe: lt?.work?.ripe ?? null, nights: lt?.night?.nights ?? null }); return true; }
      await sleep(300);
    }
    steps.push({ step: `clock +${more} days`, ok: false });
    return false;
  }
  /* The 昨夜 card: on a load with a night owed it comes up by itself over the scene he is on — it never opens the field (#ltNightPop;
     met there in `reopen`, its 去灵田 the way in) — or, with the field open by hand, in the panel. Waited for, then asked for. */
  async function nightCard() {
    const there = () => page.waitForSelector('.lt-night', { state: 'visible', timeout: 3500 }).then(() => true, () => false);
    if (await there()) return true;
    if (!(await page.locator('.lt-page').isVisible().catch(() => false))) await open_();
    return there();
  }

  /* A tap on the first live control of `sel` (a finger can reach it); false when none is there. The answer the rules gave is kept. */
  async function press(sel, step, { pick = (xs) => xs[0], soft = false } = {}) {
    const found = await page.evaluate(c.REACH, sel);
    const one = found.length ? pick(found) : null;
    if (!one) return null;
    const asked = verbs.length;
    const ok = await tap(one, step, { soft });
    for (let k = 0; k < 8 && !verbs.slice(asked).some((v) => FIELD_VERBS.has(v.verb)); k += 1) { if (k > 1 && verbs.length === asked) break; await sleep(150); }
    await sleep(350);
    const v = verbs.slice(asked).filter((x) => FIELD_VERBS.has(x.verb)).at(-1);
    if (v) steps.push({ step, verb: `${v.verb} ${v.flags.join(' ')}`.trim(), ok: v.out?.ok !== false, refused: v.out?.refused ?? null, say: say(v.out) });
    else steps.push({ step, tapped: ok });
    return { ok, v };
  }
  /* The page as a player reads it: nothing in it counts down, nothing in it wilted. A shot of its own, linted over the panel. */
  async function look(tag, scope = null) {
    // The lint reads what stands on top: a sheet, the 昨夜 card or the round over the field is linted as itself — the field
    // under its veil is covered by design, never a finding.
    scope ??= await page.evaluate(() => ['.lt-night', '.lt-sheet', '.lt-roundbox:not([hidden])'].find((q) => document.querySelector(q)?.getClientRects().length) ?? '.lt');
    const file = await shot(tag, { scope });
    const text = await page.evaluate(() => (document.querySelector('.lt-page')?.innerText ?? '').replace(/\s+/g, ' '));
    for (const [kind, hit] of [['field-countdown', countdownIn(text)], ['field-wilt', wiltIn(text)]]) {
      if (hit) findings.push({ kind, hard: true, size, where, tag, found: hit, text: text.slice(0, 200), shot: c.rel(file) });
    }
    // 银月's word stands once while the field is open — on the card or the scene; the footer's bubble lies over the sheets and would repeat it.
    if (await page.locator('.slotfoot > .yysay').count().catch(() => 0)) findings.push({ kind: 'field-her-twice', hard: true, size, where, tag, found: '.slotfoot > .yysay over the open field', shot: c.rel(file) });
    return text;
  }
  let nightMet = false; // the card came over the scene on a load and was met there (meetNightPop), so the panel carries none
  const popUp = () => page.locator('#ltNightPop .lt-night').isVisible().catch(() => false);
  async function meetNightPop() {
    if (!(await popUp())) return false;
    await look('field-night-pop', '#ltNightPop .lt-night');
    await page.waitForSelector('#ltNightPop .lt-nher', { timeout: 9000 }).then(() => look('field-night-pop-said', '#ltNightPop .lt-night'), () => steps.push({ step: 'her word on the night (over the scene)', ok: false, why: 'none came in 9 s' }));
    await press('#ltNightPop [data-lt-night-field]', '去灵田 (the card over the scene)');
    nightMet = true;
    return page.waitForSelector('.lt-page', { state: 'visible', timeout: 4000 }).then(() => true, () => false);
  }
  /* The card met once, wherever it came: over the scene (already met in `reopen`) or in the panel. `said`: wait for her word on it. */
  async function meetNight(shot, { said = false } = {}) {
    if (nightMet) { nightMet = false; return true; }
    if (!(await nightCard())) return false;
    await look(shot, '.lt-night');
    // her word on the night comes after the pool's wait (hersay.js WAIT_MS): the card holds it, the footer and the chat do not repeat it
    if (said) await page.waitForSelector('.lt-nher', { timeout: 9000 }).then(() => look(`${shot}-said`, '.lt-night'), () => steps.push({ step: 'her word on the night', ok: false, why: 'none came in 9 s' }));
    await press('[data-lt-night-field]', '去灵田');
    return true;
  }
  const open_ = async () => (await press('[data-lt-open]', '灵田的图标', { soft: true })) && (await page.waitForSelector('.lt-page', { state: 'visible', timeout: 4000 }).then(() => true, () => false));
  /* The page loaded again from the save (what the clock or a patched record changed), the field open on it. */
  async function reopen() {
    await open(name); await clear();
    if (await meetNightPop()) return true;
    if (await page.locator('.lt-page').isVisible().catch(() => false)) return true;
    return open_();
  }
  /* The page shows what the rules say after a clock shift: the ripe beds it draws are the ones Look counts. A page that came up
     under load before the shift was read gets one more load; one still stale is said in the steps. */
  async function pageShowsRipe() {
    const want = field()?.work?.ripe ?? 0;
    for (let tries = 0; tries < 2; tries += 1) {
      for (let k = 0; k < 12; k += 1) { if ((await page.locator('.lt-patch.is-ripe').count().catch(() => 0)) >= want) return true; await sleep(300); }
      if (tries === 0) { steps.push({ step: 'the page showed too few ripe beds: loaded again', ok: false }); await reopen(); }
    }
    return false;
  }
  const patch = (i, step) => press(`[data-lt-patch="${i}"]`, step ?? `田 ${i}`, { soft: true });
  const act = (kind, step, opts) => press(`[data-lt-act=${kind}]`, step ?? kind, opts);
  const sheetOpen = () => page.locator('.lt-sheet').isVisible().catch(() => false);
  const closeSheet = async () => { if (await sheetOpen()) { await press('.lt-sheet [data-lt-sheet-close]', '合上单子', { soft: true }); await sleep(300); } };
  const cannot = (what, why) => unplayable.push({ where, why: `灵田 · ${what}: ${why}` });

  // ── the seed, the stage, the icon
  await open(name); await clear();
  if (!field()) return cannot('the field', 'Look carries no `lingtian` at the seed');
  await shot('field-stage');
  if (!(await open_())) return cannot('the way in', 'no [data-lt-open] a finger reaches, or the panel never came');
  await look('field-open');

  // ── plant three (a purchase at the 种子铺 on the way: a seed of another kind), watered after
  const kinds = ['luobo', 'aicao', 'luobo'];
  for (let i = 0; i < 3; i += 1) {
    if (!(await patch(i))) { cannot(`patch ${i}`, 'not reachable'); continue; }
    if (i === 0) await look('field-bubble-empty');
    if (!(await act('plant', '种'))) { cannot(`plant ${i}`, 'no 种 button in the bubble'); continue; }
    if (i === 0) {
      await look('field-plant-sheet');
      const bought = await press(`[data-lt-buy="${kinds[1]}"]`, `种子铺 · 买 ${kinds[1]}`);
      if (!bought) cannot('the 种子铺', 'no 买 button for the first kind on the shelf');
      await look('field-shelf-bought');
    }
    const seed = await press(`[data-lt-seed^="${kinds[i]}:"]`, `种 ${kinds[i]}`) ?? await press('[data-lt-seed]', '种 · a seed in hand');
    if (!seed) { cannot(`plant ${i}`, `no seed ${kinds[i]} in the sheet`); await closeSheet(); continue; }
    if (i === 0) await look('field-planted');
  }
  for (let i = 0; i < 3; i += 1) {
    if (!(await patch(i, `田 ${i} (浇)`))) continue;
    if (i === 0) await look('field-bubble-water');
    if (!(await act('water', '浇水'))) { cannot(`water ${i}`, 'no 浇水 in the bubble'); continue; }
    if (i === 0) await look('field-watered');
  }
  await look('field-sown');

  // ── the bug round: bugs come by the clock; a record whose bugs have come is as the field's own roll after hours
  patchSave(name, (st) => { const p = st.lingtian?.patches?.[0]; if (p?.herb) p.bug_at = p.planted_at; });
  if (await reopen()) {
    await look('field-bugs');
    if (await patch(0, '田 0 (虫)')) {
      await look('field-bubble-bugs');
      if (await act('bugs', '除虫')) {
        await page.waitForSelector('.lt-roundbox:not([hidden]) .g-rain-spot', { timeout: 6000 }).catch(() => {});
        await shot('field-round-open', { scope: '.lt-roundbox' });
        await press('.lt-roundbox [data-g=start], .lt-roundbox .g-btn-main', '开始', { soft: true });
        const t0 = Date.now();
        let mid = false;
        // The round runs its ~30 s: a leak is tapped when it shows; the round ends by itself.
        while (Date.now() - t0 < 45000 && !(await page.locator('.lt-rresult').isVisible().catch(() => false))) {
          const drips = await page.evaluate(c.VISIBLE, '.lt-roundbox .g-rain-spot.is-drip');
          if (drips.length) await tapAt(drips[0].x, drips[0].y);
          if (!mid && Date.now() - t0 > 9000) { mid = true; await shot('field-round-play', { scope: '.lt-roundbox' }); }
          await sleep(140);
        }
        if (await page.locator('.lt-rresult').isVisible().catch(() => false)) {
          await look('field-round-done', '.lt-roundbox');
          await press('.lt-rresult [data-lt-round-quit]', '去灵田', { soft: true });
          steps.push({ step: '除虫 round', verb: 'lingtian bugs', ok: verbs.some((v) => v.verb === 'lingtian' && v.flags.some((f) => f.startsWith('--caught'))), say: say(verbs.filter((v) => v.verb === 'lingtian' && v.flags.some((f) => f.startsWith('--caught'))).at(-1)?.out) });
        } else cannot('the bug round', 'the round did not end within 45 s');
        await sleep(500);
        await look('field-after-round');
      } else cannot('the bug round', 'no 除虫 button on a patch whose bugs have come');
    }
  } else cannot('the bug round', 'the page did not come back with the field open');

  // ── two days on: the herbs are ripe; the 昨夜 card meets him before any move
  await shiftBy(3);
  if (await reopen()) {
    if (!(await pageShowsRipe())) cannot('the ripe field', 'after two days the page still draws fewer ripe beds than Look counts');
    if (!(await meetNight('field-night', { said: true }))) cannot('the 昨夜 card', 'two days away and no card came up on opening the field');
    await look('field-ripe');
    for (let i = 0; i < 3; i += 1) {
      if (!(await patch(i, `田 ${i} (收)`))) continue;
      if (i === 0) await look('field-bubble-ripe');
      if (!(await act('harvest', '收'))) { steps.push({ step: `收 ${i}`, tapped: false, why: 'no 收 in the bubble' }); continue; }
      if (i === 0) await look('field-harvested');
      await closeSheet();
    }
    // ── the basket: pot, feed, sell
    if (await press('[data-lt-sheet=basket]', '篓')) {
      await look('field-basket');
      // Three herbs came in: one is fed to the 狰, one sold, the last goes into the 饭桶's pot.
      if (await press('.lt-sheet [data-lt-feed]', '喂狰')) await look('field-fed-zheng'); else cannot('feeding the 狰', 'no herb in the basket to feed');
      if (await press('.lt-sheet [data-lt-sell]', '卖')) await look('field-sold'); else cannot('selling', 'no herb in the basket to sell');
      for (let k = 0; k < 3; k += 1) if (!(await press('.lt-sheet [data-lt-topot]:not([disabled])', '入桶', { soft: true }))) break;
      await look('field-pot');
      if (await press('.lt-sheet [data-lt-fire]:not([disabled])', '开炉')) await look('field-pot-fired');
      else cannot('the 饭桶 pot', 'no herb to put in, or no 开炉');
      await closeSheet();
    } else cannot('the basket', 'no 篓 card');
    if (await press('[data-lt-sheet=zheng]', '狰')) { await look('field-zheng'); await closeSheet(); } else cannot('the 狰 sheet', 'no 狰 card');
    // ── land: the locked sign opens a patch for 灵石
    if (await patch('next', '锁着的一垄')) {
      await look('field-bubble-sign');
      if (await act('expand', '开垄')) await look('field-expanded'); else cannot('opening a patch', 'no 开垄 in the sign\'s bubble');
    } else cannot('opening a patch', 'no locked sign on the field');
    // ── a second night away: replant what is empty, then six days on — 银月 has eaten or tended
    for (let i = 0; i < 3; i += 1) {
      if (!(await patch(i, `田 ${i} (再种)`))) continue;
      if (await act('plant', '种', { soft: true })) { await press('[data-lt-seed^="luobo:"]', '种 luobo', { soft: true }); await closeSheet(); }
    }
    await look('field-replanted');
    // ── the 灵兽袋 (design-lingchong § 11): a second beast tamed (夫诸, the save patched as a tame writes `cast`) and a 水 herb in the
    // basket — the bag's card, its sheet, 夫诸's own sheet, fed and stroked from there
    // (the field's record is written first by a stroke of the 狰 — through the rules, asked again while the page holds the save)
    const hasRecord = () => { try { return Boolean(JSON.parse(fs.readFileSync(path.join(data, 'saves', name, 'state.json'), 'utf8')).lingtian); } catch { return false; } };
    for (let k = 0; k < 20 && !hasRecord(); k += 1) { rules(name, 'lingtian', ['--action=pet']); if (!hasRecord()) await sleep(300); }
    // (and a 铜铃 in the bag, as the 货郎 sells it — 装备, design-lingchong § 12)
    patchSave(name, (st) => {
      st.cast = [...new Set([...(st.cast ?? []), 'fuzhu'])];
      if (st.lingtian) st.lingtian.basket = { ...st.lingtian.basket, 'cheqiancao:0': 2 };
      st.bag = { ...st.bag, tongling: 1 };
    });
    if (await reopen()) {
      await look('field-bag-card');
      if (await press('[data-lt-sheet=bag]', '灵兽袋')) {
        await look('field-bag');
        if (await press('.lt-sheet [data-lt-beast="fuzhu"]', '照看 · 夫诸')) {
          await look('field-bag-fuzhu');
          await press('.lt-sheet [data-lt-zact="feed"]', '夫诸 · 喂食', { soft: true });
          if (await press('.lt-sheet [data-lt-feed]', '喂夫诸')) await look('field-bag-fed'); else cannot('feeding a bag beast', 'no 水 herb in its feed list');
          if (await press('.lt-sheet [data-lt-zact="pet"]', '夫诸 · 抚触')) await look('field-bag-petted');
        } else cannot('a bag beast\'s sheet', 'no 照看 for 夫诸 in the bag');
        await closeSheet();
      } else cannot('the 灵兽袋', 'a second beast tamed and no bag card');
      // ── 装备: the bell on the 狰 from its sheet, then moved to 夫诸 from his (one beast at a time), then taken off
      if (await press('[data-lt-sheet=zheng]', '狰 · 装备')) {
        if (await press('.lt-sheet [data-lt-gear="shi"]', '狰 · 戴上') && await press('.lt-sheet [data-lt-wear="tongling"]', '狰 · 铜铃')) await look('field-gear-worn');
        else cannot('wearing a piece', 'no 戴上 or no 铜铃 in the picker');
        await closeSheet();
      }
      if (await press('[data-lt-sheet=bag]', '灵兽袋 · 装备') && await press('.lt-sheet [data-lt-beast="fuzhu"]', '照看 · 夫诸 · 装备')) {
        if (await press('.lt-sheet [data-lt-gear="shi"]', '夫诸 · 戴上') && await press('.lt-sheet [data-lt-wear="tongling"][data-lt-from="zheng"]', '夫诸 · 铜铃 (from 狰)')) await look('field-gear-moved');
        else cannot('moving a piece', 'the picker did not offer the 狰\'s 铜铃');
        if (await press('.lt-sheet [data-lt-unwear="shi"]', '夫诸 · 取下')) await look('field-gear-off');
        await closeSheet();
      } else cannot('moving a piece', 'no bag card or no 照看 for 夫诸');
    } else cannot('the 灵兽袋', 'the page did not come back with the field open');
  } else cannot('the harvest', 'the page did not come back with the field open');
  await shiftBy(6);
  if (await reopen()) {
    if (!(await meetNight('field-night-2'))) cannot('the second 昨夜 card', 'six days away and no card');
    await look('field-ripe-2');
    await press('[data-lt-close]', '关灵田', { soft: true });
    await sleep(500);
    await shot('field-closed');
  }
  played.push({ where, kind: '灵田 · 图标 · 种 · 种子铺 · 浇 · 除虫 · 收 · 饭桶 · 喂狰 · 卖 · 开垄 · 灵兽袋 · 装备 · 昨夜', steps });
}
