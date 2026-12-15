// The human-like player for 格斗 (games/fighter.js; tools/board-bots.mjs): it reads what a person reads — her point
// at his throat, the green in her palm going dim, her blade drawn back — and answers a beat late, as a hand does.
// v2 (10-27): it chains 拳 重拳 when the first lands (11-05; was 拳 拳 腿), throws 掌心火 from range and the 绝 when its 气 is full, as the
// phone's buttons give them (技 · 绝), so the playtest sees every new move. v4 (10-31): the 飞剑 and the 符文 as they cool.
// v7 (11-01, KOF '97): her sweep stood off low (↙), her jump-in standing, her throw broken with 重 as her hands come;
// it runs in from far, throws her guard up close, sweeps her long recovery, mixes a low 腿, spends a stock on 爆气 when
// two are full, and guard-cancels out of a pressed guard.
// v8 (12-11, the series' step 3): his hand by the book (core.js ART_FROM) — 随风 (a flick toward her as her blade lands, from
// 古七), 入隙 (his 重拳 into the 隙 while it shows), and 相克 (her shot met with the spell that overcomes it: 冰锥 on 火, 火 on 金,
// 土墙 on 水 — wuxing.js, the one table).
// v10 (12-12, step 4): the ground (core.js, v10), each keyed on its own `stage` key — 北风: stand upwind, her fire into the 土墙,
// and walk in when she doubles over at the end; 潭: back to the pond, ↓ + 拳 as her 火遁 gathers; 九宫: 禹步 back as her finger comes.
import { FOE, ME, QI } from '../fighter/core.js';
import { BEATS } from '../../wuxing.js';

const side = (s) => s.order ?? (Math.sign(s.foe.x - s.me.x) || 1);
/* His spells by element (core.js ME): what he casts on a shot of hers to put it out — the one whose element overcomes hers. */
const SPELLS = [{ g: 'bingzhui', el: 'water', cd: 'cdBz' }, { g: 'special', el: 'fire', cd: 'cd', art: 'fire' }, { g: 'jinren', el: 'metal', cd: 'cdJr' }, { g: 'tuqiang', el: 'earth', cd: 'cdTq' }];
/* Her blows 随风 leads aside (core.js foeStrikes: poke · thrust · jianqi · sweep · aa reach him by blade; her throw is hands). */
const LED = ['poke', 'thrust', 'jianqi', 'aa'];

/** One look at the bout, one hand (or none). `see.lead`: how late the hand lands. */
export function bot(s, see = {}) {
  if (!s?.live || s.end) return null;
  const lead = see.lead ?? 200, t = s.t, me = s.me, foe = s.foe, d = Math.abs(foe.x - me.x), sd = side(s);
  const M = s.R?.foe?.moves ?? FOE.moves, arts = s.R?.arts ?? {}; // his hand against the book (core.ART_FROM): he presses only the buttons he has
  const has = (k) => arts[k] !== false;
  if (s.in.crouch && !s.in.block) return { g: 'crouch', on: false };
  const fa0 = foe.act, Me0 = s.R?.me ?? ME;
  // Held in her throw: 重 breaks it; her hands coming (her reach out): 重 pressed as they land breaks it too.
  if (s.grab) return { g: 'heavy' };
  // Her talisman at his feet (core.js v9: her 符, her 雷符): off it before it arms — a step back from her, or, late, a hop.
  const rune = (s.runes ?? []).find((r) => r.who === 'foe' && !r.done && Math.abs(me.x - r.x) <= (M[r.kind]?.r ?? 60) + 14);
  if (rune && !me.act && !me.air) return rune.arm - t < lead + 330 ? (rune.arm - t < lead + 120 ? null : { g: 'jump', dir: 0 }) : s.in.dir === -sd ? null : { g: 'walk', dir: -sd };
  if (fa0?.k === 'throw' && !fa0.hit && t - fa0.at >= fa0.m.startup - lead + 20) return me.act ? null : { g: 'heavy', dir: 0 };
  // Her sweep coming: the low guard (↙). Her jump in: the guard standing.
  const lowComing = fa0?.k === 'sweep' && t - fa0.at < fa0.m.startup + fa0.m.active && d < (M.sweep?.reach ?? 220) + 40;
  if (lowComing) return s.in.block && s.in.crouch ? null : { g: 'block', on: true, crouch: true };
  if (foe.air && d < 320 && !me.air) return s.in.block && !s.in.crouch ? null : { g: 'block', on: true, crouch: false };
  // A guard pressed hard (its meter near full) with a stock: the guard cancel roll, out from under her.
  if (s.in.block && me.stun > t && (me.gp ?? 0) >= 60 && me.qi >= QI) return { g: 'ying' };
  // Her point at his throat: wait out the guard, then step in on the push.
  if (s.edge) {
    if (s.in.block) return { g: 'block', on: false };
    if (s.in.dir) return { g: 'walk', dir: 0 };
    return s.edge.phase === 'tell' ? { g: 'ying' } : null;
  }
  // The palm: the hook as the green dims (it lands a startup later), or after it lands while she is still loose.
  if (s.palm) {
    if (s.in.block) return { g: 'block', on: false };
    const e = t - s.palm.at, hookAt = M.palm.glow - 170 - lead;
    if (s.palm.phase === 'glow' && e >= hookAt && !me.act) return { g: 'heavy' };
    if ((s.palm.phase === 'hold' || s.palm.phase === 'after') && !me.act) return { g: 'heavy' };
    return s.in.dir ? { g: 'walk', dir: 0 } : null;
  }
  // The ground (core.js v10): what the place asks of his hand, before the rest.
  const ground = groundHand(s, lead, d, sd, has);
  if (ground !== undefined) return ground;
  // A flying sword coming down on him: stand it off as it lands.
  if (s.shots.some((x) => x.who === 'foe' && x.kind === 'feijian' && x.land - t < 260 + lead / 2)) return s.in.block ? null : { g: 'block', on: true };
  // A beam no guard stops (马小宝's mirror): his face flushes in its wind-up — be in the air when it comes.
  const fa = foe.act;
  if (fa?.k === 'ice' && M.ice?.pierce && !fa.hit && t - fa.at >= fa.m.startup - 200 - lead / 2 && !me.air) return { g: 'jump' };
  // 相克: her shot coming, met with the spell that overcomes it (土墙 swallows her 冰锥; 冰锥 puts out her 火; 火 curls her 金刃).
  const shot = s.shots.find((x) => x.who === 'foe' && x.kind !== 'feijian' && x.el && Math.sign(x.vx) === -sd && Math.abs(x.x - me.x) > 280 && Math.abs(x.x - me.x) < 620);
  if (shot && !me.act && !me.air) {
    const sp = SPELLS.find((p) => BEATS[p.el] === shot.el && has(p.art ?? p.g) && (me[p.cd] ?? 0) <= 0 && Me0[p.g]);
    if (sp) return sp.g === 'tuqiang' ? { g: 'fa', crouch: true, dir: 0 } : { g: sp.g, dir: 0 };
  }
  // 随风 (古七): her blade-shot (金刃) about to reach him — a flick toward her as it lands leads it aside.
  const win = (arts.yan ? Me0.suifeng?.eyes : Me0.suifeng?.window) ?? 0;
  const blade = has('suifeng') && win && s.shots.find((x) => x.who === 'foe' && x.kind === 'blade' && Math.sign(x.vx) === -sd && Math.abs(x.x - me.x) < 400);
  if (blade && !me.act && !me.air) {
    const at = ((Math.abs(blade.x - me.x) - 26) / Math.abs(blade.vx)) * 1000;
    if (at > lead && at < lead + win - 30) return { g: 'walk', dir: s.in.dir === sd ? 0 : sd };
  }
  // Ice coming: hop it.
  if (s.shots.some((x) => x.who === 'foe' && Math.abs(x.x - me.x) < 150 && Math.sign(x.vx) === -sd) && !me.air) return { g: 'jump' };
  // Her blade drawn back within reach: stand it off.
  const a = foe.act, coming = a && ['poke', 'thrust', 'jianqi', 'aa'].includes(a.k) && t - a.at < a.m.startup + a.m.active && d < (M[a.k]?.reach ?? 240) + 40;
  // 随风 (古七): her blade about to land — a flick toward her as it comes (her guard up meanwhile: a flick too soon is stood off).
  if (coming && has('suifeng') && win && LED.includes(a.k) && !me.act && !me.air) {
    const land = a.at + a.m.startup - t;
    // the press must be fresh: a step already held toward her is let go first, while there is time for two presses
    if (s.in.dir === sd) return land > lead + 340 ? { g: 'walk', dir: 0 } : s.in.block ? null : { g: 'block', on: true, crouch: false };
    if (land > lead + 10 && land < lead + win - 30) return { g: 'block', on: true, crouch: false, dir: sd };
    if (land >= lead + win - 30) return null; // a beat early: look again
  }
  if (coming) return s.in.block && !s.in.crouch ? null : { g: 'block', on: true, crouch: false };
  // 潭: nothing coming — back to the pond and wait there (her 火遁 is what she has that he must meet in it)
  const P = s.R?.stage?.pond;
  if (P && !me.act && !me.air) {
    const mid = (P.from + P.to) / 2, inPond = me.x >= P.from + 12 && me.x <= P.to - 12;
    if (!inPond) return s.in.dir === Math.sign(mid - me.x) ? null : { g: 'walk', dir: Math.sign(mid - me.x) };
    if (d > (s.R?.me ?? ME).heavy.reach + 10) return s.in.dir ? { g: 'walk', dir: 0 } : s.in.block ? { g: 'block', on: false } : null;
  }
  if (s.in.block) return { g: 'block', on: false, crouch: false, ...(s.in.dir === sd && has('suifeng') ? { dir: 0 } : {}) };
  // 入隙 (古七): the 隙 shows on her (her whole strength led aside) — his 重拳 into it, × 3; out of reach, a step in.
  if (has('ruxi') && (foe.thin ?? 0) > t + lead && !me.act && !me.air) {
    const Mr = Me0.hpunch;
    if (d <= Mr.reach + (Mr.lunge ?? 0) - 6) return { g: 'hpunch', dir: d > (Me0.throw?.reach ?? 96) + 10 ? sd : 0 }; // close in, no dir: never the throw
    if (d <= Me0.light.reach + 30) return { g: 'light' };
  }
  if (foe.down > t || foe.air) return s.in.dir ? { g: 'walk', dir: 0 } : null; // she is down (no blow lands) or up: wait
  const Mt = Me0.throw, freeFoe = foe.stun <= t && !foe.down;
  // Close, her guard up or her hands idle: the throw (← or → with 重).
  if (Mt && d <= Mt.reach - 4 && freeFoe && (!a || a.k === 'block') && !me.act && !me.air) return { g: 'heavy', dir: sd };
  // Her long blow gone by (her recovery): the sweep under it.
  if (Me0.cheavy && a && ['thrust', 'sweep'].includes(a.k) && t - a.at > a.m.startup + a.m.active && d <= Me0.cheavy.reach - 8 && !me.act) return { g: 'heavy', crouch: true };
  // His reach, as his blows have it (v5, 11-01: the 拳 and 腿 longer, the heavies a 上步 walking at her).
  const Me = s.R?.me ?? ME, far = Me.heavy.reach + (Me.heavy.lunge ?? 0);
  // A chain: the first 拳 landed and she reels — cut it short into the 重拳 (11-05: a light into a light is no chain now;
  // a light cancels only into a heavy or a special), and there it ends.
  if (s.combo.n === 1 && foe.stun > t && d < Me.hpunch.reach + 10) return { g: 'hpunch' };
  // …and the 重拳 landed: cut short again into 掌心火 (技), when it has cooled — three blows, made
  if (has('fire') && s.combo.n === 2 && foe.stun > t && me.act?.k === 'hpunch' && me.act.landed && (me.cdPf ?? 0) <= 0) return { g: 'skill' };
  // A blow of his gone by her: out of her reach a beat, as a hand does (KOF's footsies).
  if (me.act?.whiff && !me.act.landed) return s.in.dir === -sd ? null : { g: 'walk', dir: -sd };
  if (has('skill') && me.qi >= 2 * QI && !(me.max > t) && d < 400 && !me.act) return { g: 'max' }; // two stocks: 爆气, then the 绝 in it
  if (has('super') && (me.qi >= QI || me.max > t) && d < 300 && !me.act) return { g: 'super' };
  // Past twenty moves, lead her to the corner with the slick, where her point at his throat comes (a foe with no edge
  // push — 卢方 — is driven onto the slick instead, by the blows as they come) (the book's: 「往台子的西北角上挪了七步」), backing off as he blocks.
  const toOil = -1, atEdge = me.x - (s.R?.stage?.left ?? 40) < 70;
  if (s.R?.foe?.ai?.edge !== false && foe.moves >= (M.edge.after ?? 24) - 6 && sd === -toOil && !atEdge) return s.in.dir === toOil ? null : { g: 'walk', dir: toOil };
  // The spells (v4, 10-31): the 飞剑 from range, the 符文 under her while she is busy with a move.
  if (s.R?.me?.feijian && s.R.arts?.feijian && (me.cdFj ?? 0) <= 0 && d > 220 && !me.act && !me.air) return s.in.dir ? { g: 'walk', dir: 0 } : { g: 'feijian' };
  if (has('fuwen') && s.R?.me?.fuwen && (me.cdFw ?? 0) <= 0 && foe.act && foe.act.k !== 'block' && d < 300 && !me.act && !me.air) return s.in.dir ? { g: 'walk', dir: 0 } : { g: 'fuwen' };
  if (has('fire') && me.cdPf <= 0 && d > 240 && d < 520 && !me.act) return s.in.dir ? { g: 'walk', dir: 0 } : { g: 'skill' };
  if (d > far + 90 && !me.running && !me.act && !s.shots.some((x) => x.who === 'foe')) return { g: 'run' }; // far: run in
  if (d > far - 8) return s.in.dir === sd ? null : { g: 'walk', dir: sd };
  // A shadow that has learned his 随风 or 入隙 (v9): no 上步 heavy fished from afar (her 隙 on him, her step leading it aside) —
  // the low 腿 under her step instead, the heavy only off a light that landed (the chain above).
  const wary = (s.R?.foe?.ai?.suifeng ?? 0) > 0 || (s.R?.foe?.ai?.ruxi ?? 0) > 0;
  if (wary && d > Me.clkick.reach - 6) return s.in.dir !== sd ? { g: 'walk', dir: sd } : null;
  if (wary && d > Me.light.reach - 6) return me.act ? null : { g: 'lkick', crouch: true, dir: 0 };
  // past his 腿, inside the heavy's step: walking at her, the 上步 heavy
  if (d > Me.lkick.reach - 6) return s.in.dir !== sd ? { g: 'walk', dir: sd } : me.act ? null : { g: 'heavy' };
  if (s.in.dir) return { g: 'walk', dir: 0 };
  if (me.act) return null;
  // a low 腿 now and then, under her guard (every third of her moves)
  if (Me.clkick && foe.moves % 3 === 1 && d <= Me.clkick.reach - 6) return { g: 'lkick', crouch: true };
  return { g: d <= Me.light.reach - 6 ? 'light' : 'lkick' };
}

/* The ground's hand (core.js v10): an answer, `null` (wait), or `undefined` (nothing of the ground here: the rest decides). */
function groundHand(s, lead, d, sd, has) {
  const t = s.t, me = s.me, foe = s.foe, a = foe.act, st = s.R?.stage ?? {};
  // 九宫: her finger (no guard stops it) — 禹步 back as it lands, untouchable through it
  if (st.jiugong && has('yubu') && a?.k === 'poke' && s.R.foe.moves.poke?.pierce && !a.hit && d < s.R.foe.moves.poke.reach + 80) {
    const land = a.at + a.m.startup - t;
    if (land > lead + 200) return s.in.block ? { g: 'block', on: false } : null; // a beat early: look again
    if (land > lead - 40 && !me.act && !me.air) return { g: 'backstep' };
  }
  // 潭: her 火遁 gathering beside him, he in the pond — a hand of water (↓ + 拳: down in it)
  const P = st.pond;
  if (P && a?.k === 'dun' && t - a.at < a.m.startup && me.x >= P.from && me.x <= P.to) return me.act ? null : { g: 'light', crouch: true };
  // 北风: doubled over at the end, downwind of him — walk in (run) and push; her fire coming (or her hands gathering it) —
  // the 土墙 (↓ + 法), never the 冰锥 that would put it out; else stand his slab and let her come.
  const W = st.wind;
  if (!W) return undefined;
  if (foe.bent > t + 150 && sd === W.dir) return me.running ? null : { g: 'run' };
  const wallUp = s.earth && t < s.earth.until && s.earth.faces > 0;
  const fire = (a?.k === 'ice' && !a.hit) || s.shots.some((x) => x.who === 'foe' && x.el === 'fire' && Math.sign(x.vx) === -sd);
  if (fire && !wallUp && has('tuqiang') && (me.cdTq ?? 0) <= 0 && !me.act && !me.air) return { g: 'fa', crouch: true, dir: 0 };
  if (d > 200 && !me.act) return s.in.dir ? { g: 'walk', dir: 0 } : s.in.block ? { g: 'block', on: false } : null;
  return undefined;
}
