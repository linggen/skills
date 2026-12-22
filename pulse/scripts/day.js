// day.js — the calendar day here, as Pulse's daily counts are kept: the evening
// belongs to today, not to the UTC date that has already turned over.

const pad = (n) => String(n).padStart(2, '0');

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/// The last `n` days up to and with today, oldest first.
export function lastDays(n, now = new Date()) {
  return Array.from({ length: n }, (_, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i))));
}

/// The day a stamp (`…Z`) fell on here; '' when it is not one.
export function dayOf(stamp) {
  const at = new Date(stamp || NaN);
  return Number.isNaN(at.getTime()) ? '' : dayKey(at);
}
