// 大妖的破绽 — a 大妖's weak moment, the one clock both 撒豆 kits read (the 撒豆 rebuild, phase 2, 2026-12-12; review
// ~/.cache/linggen-tasks/smallgames-review/sadou.md § 4.2: 「大妖先露破绽，打在破绽上才算数」, after Punch-Out!!). Each kit says where
// the blow lands — 撒豆冲关 (sadou/core.js) by where the crowd stands across the road, 撒豆布阵 (sadoushou/core.js) by the column a
// 豆兵 flies up — and this file says WHEN a blow counts and how much. A boss row's `weak`:
//
//   { kind: 'cry', every, for, tell, mul, off, first }   合窳 (八回: 「哭声……脖子上那层光便薄了一霎」): every `every` s it cries
//       for `for` s, its face screwing up `tell` s before; a blow counts × `mul` while it cries, × `off` between.
//   { kind: 'head', heads, every, tell, mul, off, first }   蠪侄 (三回: 九首九尾, 「只有第八种，不是……另外八个，都是它的影子」):
//       `heads` heads across; one is the true one, and every `every` s another becomes it — that one shakes `tell` s first
//       (「真头一叫，松针跟着抖」). A blow at the true head × `mul`; at a shadow × `off` (0: spent on nothing).
//
// Pure: no DOM, no clock of its own. weakNew → the state; weakStep moves it on and returns what happened (the kit lays the
// events on its own stream); weakMul is the × on a blow landing at `head` (its index; a crying boss ignores it).

/** The state of a weak moment at the start of the fight. `rand` picks the first true head (a kit's own seeded dice). */
export function weakNew(row, rand = Math.random) {
  if (row.kind === 'head') return { kind: 'head', t: row.first ?? row.every, head: Math.floor(rand() * row.heads) % row.heads, next: null, on: true };
  return { kind: 'cry', t: row.first ?? row.every, on: false, tell: false };
}

/** Moves the clock on `dt` s: → the events it made — { what: 'tell' | 'on' | 'off', head? }. */
export function weakStep(st, row, dt, rand = Math.random) {
  st.t -= dt;
  const out = [];
  if (st.kind === 'head') {
    if (st.next == null && st.t <= row.tell) {
      // the next true head: any but this one
      const k = 1 + Math.floor(rand() * (row.heads - 1));
      st.next = (st.head + k) % row.heads;
      out.push({ what: 'tell', head: st.next });
    }
    if (st.t <= 0) { st.head = st.next ?? st.head; st.next = null; st.t += row.every; out.push({ what: 'on', head: st.head }); }
    return out;
  }
  if (!st.on && !st.tell && st.t <= row.tell) { st.tell = true; out.push({ what: 'tell' }); }
  if (st.t > 0) return out;
  if (st.on) { st.on = false; st.t += row.every - row.for; out.push({ what: 'off' }); return out; }
  st.on = true; st.tell = false; st.t += row.for; out.push({ what: 'on' });
  return out;
}

/** × on a blow landing at head `head` (a crying boss: any). */
export function weakMul(st, row, head = null) {
  if (st.kind === 'head') return head === st.head ? row.mul ?? 1 : row.off ?? 0;
  return st.on ? row.mul ?? 2 : row.off ?? 1;
}

/** Where the heads stand across a road of [−1, 1], left to right (撒豆冲关; 撒豆布阵's three are its columns). */
export const headsAcross = (row) => Array.from({ length: row.heads }, (_, i) => -1 + (2 * i + 1) / row.heads);
/** The head nearest a place across the road. */
export const headAt = (row, x) => Math.max(0, Math.min(row.heads - 1, Math.floor(((x + 1) / 2) * row.heads)));
