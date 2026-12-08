// rules/tongguan.mjs — 通关: a 卷 played to its last page (Hanli, 2026-12-08: 「可否在灵镜未来1的剧情走完后加一个, 恭喜通关的
// 动画, 放烟花庆祝, 感谢玩家. 然后给个重新玩一遍的按钮? 或者把游戏厅直接给玩家?」 — both, 「按你建议做」).
// Part of the rules engine; rules.mjs is its one door. This file is the ONE place that says, for a save:
//   · which 卷 it has finished — every chapter that plays the 卷's last played 回 is ended (未 · 序 for 卷一, hui.mjs lastPlayed);
//   · what the run came to, read from the save alone (no counter of its own);
//   · whether the 游戏厅 is the player's — a 卷 finished in this run, or in an earlier one (`cleared`, carried over a
//     重玩 by `carryCleared`, which rules.mjs calls where `init` begins anew).
// Look carries `tongguan` (the card's words and the run) and `arcade` (the unlock); the Mac page and the phone only draw
// them. The card's thanks are the world's (the last chapter's `close.thanks`, signed by the author — 小满, never a real name).
import { pick, realmName } from '../state.mjs';
import { huiOf, lastPlayed } from './hui.mjs';
import { ownedCards } from './cards.mjs';

const inMade = state => Boolean(state.made?.at);
const WORD = {
  zh: { title: '{juan} · 通关', keep: '{juan} · 通关 · {name}', days: '入山', daysN: '{n} 天', realm: '境界', won: '斗法', wonN: '胜 {n} 场', beasts: '异兽', beastsN: '见过 {n} 种', cards: '牌', cardsN: '{n} 张' },
  en: { title: '{juan} · Cleared', keep: '{juan} · Cleared · {name}', days: 'On the road', daysN: '{n} days', realm: 'Realm', won: 'Fights', wonN: '{n} won', beasts: 'Beasts', beastsN: '{n} met', cards: 'Cards', cardsN: '{n}' },
};
const fillIn = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

/* The chapters that play a 卷's last played 回 (未 · 序 → 01-wei). */
const lastChapters = (content, volumeId) => {
  const last = lastPlayed(content, volumeId);
  return last ? Object.values(content.chapters ?? {}).filter(ch => Object.values(ch.scenes ?? {}).some(sc => huiOf(content, sc.hui)?.id === last)) : [];
};

/* The 卷s this save has played to the end, in book order. None in a made world. */
export function finishedVolumes(content, state) {
  if (inMade(state) || content.world?.made) return [];
  const ended = new Set(state.ended ?? []);
  return (content.book?.volumes ?? []).filter((v) => {
    const at = lastChapters(content, v.id);
    return at.length > 0 && at.every(ch => ended.has(ch.id));
  });
}

/* The 卷 ids ever finished by this player on this world: this run's, and those carried from runs before (`cleared`). */
export const clearedOf = (content, state) => [...new Set([...(state.cleared ?? []), ...finishedVolumes(content, state).map(v => v.id)])];

/* 重玩 — a fresh save keeps what the player cleared before (the 游戏厅 stays his). Only within one world. */
export function carryCleared(content, was, fresh) {
  if (!was || was.world !== fresh.world) return fresh;
  const cleared = clearedOf(content, was);
  return cleared.length ? { ...fresh, cleared } : fresh;
}

/* The run, as the card says it: days since the save began, the realm, fights won, beasts met, cards held. Each from
   the save as it stands; a field the save has not (an old one) reads as none, never as a counter of its own. */
function runOf(content, state, now, lang) {
  const w = pick(WORD, lang);
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const since = state.created ? new Date(state.created) : null;
  const days = since && !Number.isNaN(since.getTime()) ? Math.max(1, Math.round((day(now) - day(since)) / 864e5) + 1) : null;
  const beasts = Object.values(state.beasts ?? {});
  const won = beasts.reduce((n, b) => n + (Number(b?.won) || 0), 0);
  const cards = ownedCards(content, state).length;
  return [
    days != null && { id: 'days', label: w.days, value: fillIn(w.daysN, { n: days }) },
    { id: 'realm', label: w.realm, value: realmName(content, state, lang) },
    won > 0 && { id: 'won', label: w.won, value: fillIn(w.wonN, { n: won }) },
    beasts.length > 0 && { id: 'beasts', label: w.beasts, value: fillIn(w.beastsN, { n: beasts.length }) },
    cards > 0 && { id: 'cards', label: w.cards, value: fillIn(w.cardsN, { n: cards }) },
  ].filter(Boolean);
}

/* Look's `tongguan` and `arcade` (spread into Look). `tongguan` while this run has finished a 卷 — the last one
   finished: its title (「卷一 · 通关」), the thanks and who signs them, the run, `close` (the id of the 「完」 card it
   stands on, so the page draws the two as one), and `keep` (the title 重玩 keeps the finished save under). `arcade`
   while any 卷 has been cleared, in this run or one before. */
export function tongguanLook(content, state, now = new Date()) {
  const lang = state.lang, v = finishedVolumes(content, state).at(-1);
  const arcade = clearedOf(content, state).length > 0 ? { arcade: true } : {};
  if (!v) return arcade;
  const juan = pick(v.name, lang).split(' · ')[0], w = pick(WORD, lang);
  const close = lastChapters(content, v.id).map(ch => ch.close).find(c => c?.thanks) ?? null;
  return {
    ...arcade,
    tongguan: {
      volume: v.id, title: fillIn(w.title, { juan }),
      ...(close ? { thanks: pick(close.thanks, lang), sign: pick(close.sign, lang) } : {}),
      run: runOf(content, state, now, lang),
      close: lastPlayed(content, v.id),
      keep: fillIn(w.keep, { juan, name: state.name ?? '' }).replace(/ · $/, ''),
    },
  };
}
