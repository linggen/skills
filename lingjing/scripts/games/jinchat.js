// 今二 · the video call. The family speaks first; the book supplies the offline exchange.
// mount(container, { data, lang, signal, shell }) → Promise<{ won, grade, stars } | { won: false, left: true }>

import { askInChat, reachable } from './chat-ling.js';
import { HOST_SYSTEM, castOf, outcome, parseChat, stubReply, turnLine } from './jinchat-rules.js';
import { createTalk, talkStyle } from '../npc-talk.js';

export const meta = {
  id: 'jinchat',
  sounds: ['send', 'recv', 'right', 'wrong', 'hint', 'skip', 'tap'], // what it names (games/kit/audio/sounds.json)
  name: { zh: '聊天 · 今线', en: 'Chat · the present line' },
  how: { zh: '打字，回他们。', en: 'Type, and answer them.' },
  ai: true, // the other half is a model's (no bot plays it)
  rows: true, // the 游戏厅's 试玩 of a story row plays that row's chat (arcade-board.js `row=`)
};

const TIMEOUT_MS = 45000; // Ling's prompt is the whole game's: a turn is 7–30 s (live 10-22)

const T = {
  zh: {
    type: '说点什么……', send: '发送', typing: '对方正在输入…', left: '还能说 {n} 句', done: '聊完了', end: '就到这儿',
    calling: '通话中', far: '这会儿叫不应。', off: '这个测试存档不叫灵（chat=off）。', err: '没回。再说一句？',
  },
  en: {
    type: 'Say something…', send: 'Send', typing: 'typing…', left: '{n} lines left', done: 'Chat over', end: 'Leave it there',
    calling: 'On call', far: 'No one answers just now.', off: 'This test save asks no one (chat=off).', err: 'No reply. Say it again?',
  },
};
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const pick = (v, lang) => (v == null ? '' : typeof v === 'string' ? v : v[lang] ?? v.zh ?? '');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const WORLD = new URL('../../worlds/jiuding/', import.meta.url);
let regP = null, peopleP = null;
const chatsOf = () => (regP ??= fetch(new URL('games.json', WORLD)).then((r) => r.json())
  .then((reg) => reg.games.find((g) => g.id === 'jinchat')?.data?.chats ?? {}).catch(() => ({})));
const peopleOf = () => (peopleP ??= fetch(new URL('people.json', WORLD)).then((r) => r.json())
  .then((d) => Object.fromEntries((Array.isArray(d.people) ? d.people : Object.values(d.people ?? d)).filter((p) => p?.id).map((p) => [p.id, p]))).catch(() => ({})));

/** Every chat turn, for the console (and a live check's script): what was sent, what came back, how long. */
function log(row) {
  (globalThis.__jinchat ??= []).push({ at: Date.now(), ...row });
  console.info('[jinchat]', JSON.stringify(row));
}

export function mount(container, { data = {}, lang: dealt = 'zh', signal, shell, onLang } = {}) {
  const doc = container.ownerDocument;
  // The host's language switch (beat-host.js relang, Hanli 11-04: 周衡's 灯谜 stayed English under a 中 bar): `relang`
  // below draws the chat again in the new tongue, its play kept.
  let lang = dealt, w = T[lang] ?? T.zh;
  talkStyle(doc);
  const root = doc.createElement('div');
  root.className = 'g-jc';
  container.replaceChildren(root);
  const sessionOf = () => (typeof data.session === 'function' ? data.session() : data.session ?? null);
  const g = { chat: null, cast: [], sent: 0, shown: [], els: [], people: {}, busy: false, over: false, mode: 'model', t0: Date.now() };
  let finish = () => {};

  // The list, its bubbles, the typing dots and the newest kept in view: the one talk component's (npc-talk.js).
  const $ = (sel) => root.querySelector(sel);
  const sound = (name) => { try { shell?.sound?.(name); } catch { /* no sound: the chat goes on */ } };
  const list = createTalk(root, { base: WORLD, sound });
  const typing = list.typing;
  // A line may name its source (`src`): the book's words in both tongues, or (lang) → the line — laid again on a switch.
  const add = (line) => { g.shown.push(line); g.els.push(list.add(line)); focus(); };
  const foot = (t) => { const f = $('.g-jc-foot'); if (f) f.textContent = t; };
  const lefts = () => { foot(g.over ? w.done : fill(w.left, { n: Math.max(0, turns() - g.sent) })); };
  const turns = () => Math.max(1, Number(g.chat?.turns) || 5);
  const touch = typeof data.ask === 'function' || Boolean(doc.defaultView?.matchMedia?.('(pointer: coarse)')?.matches);
  const { focus } = focusKeeper({ root, doc, touch, signal });
  const inputOn = (on) => {
    for (const el of root.querySelectorAll('.g-jc-in, .g-jc-send, .g-jc-chip')) el.disabled = !on;
    if (on) focus();
  };
  // Her typing shows a beat for each bubble; 阿禾 (`typing: slow`) types, stops and types again.
  const typeOut = async (lines) => {
    for (const l of lines) {
      typing(true);
      const ms = Math.min(1600, 380 + [...l.text].length * 40) * (g.chat?.typing === 'slow' ? 1.8 : 1);
      if (g.chat?.typing === 'slow') { await wait(ms / 2); typing(false); await wait(500); typing(true); await wait(ms / 2); } else await wait(ms);
      typing(false);
      add(l);
    }
  };

  const draw = () => {
    const c = g.chat, look = c.look ?? 'phone';
    root.className = `g-jc is-${esc(look)}`;
    const head = look === 'dark' ? '' : `<div class="g-jc-head">${look === 'face' ? '' : '<span class="g-jc-back">‹</span>'}<b>${esc(pick(c.title, lang))}</b>`
      + `<span class="g-jc-when">${look === 'call' ? `<i class="g-jc-rec"></i>${esc(w.calling)}` : esc(pick(c.when, lang))}</span></div>`;
    const darkHead = look === 'dark' ? `<div class="g-jc-dhead">${esc(pick(c.when, lang))}</div>` : '';
    const chips = (c.chips ?? []).map((t, i) => `<button type="button" class="g-jc-chip" data-chip="${i}">${esc(pick(t, lang))}</button>`).join('');
    root.innerHTML = `${head}${darkHead}<div class="g-jc-list"></div>`
      + `<div class="g-jc-typing"><span></span><span></span><span></span><em>${esc(w.typing)}</em></div>`
      + `<div class="g-jc-chips">${chips}</div>`
      + `<form class="g-jc-bar"><input class="g-jc-in" data-jc-in="" type="text" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="${esc(w.type)}">`
      + `<button type="submit" class="g-jc-send">${esc(w.send)}</button></form>`
      + `<div class="g-jc-footrow"><span class="g-jc-foot"></span><button type="button" class="g-jc-end" hidden>${esc(w.end)}</button></div>`;
    // A key in the box is the chat's, never the page's or a game's (Enter sends; an IME's Enter composes).
    const input = $('.g-jc-in');
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.isComposing) e.preventDefault(); });
    $('.g-jc-bar').addEventListener('submit', (e) => { e.preventDefault(); say(input.value); });
    // A book line sent is spent: its chip goes (live 10-22: 阿禾's 「要是真到那一步…」 stood on under its own bubble).
    for (const b of root.querySelectorAll('.g-jc-chip')) b.addEventListener('click', () => { if (g.busy || g.over) return; b.remove(); say(pick(c.chips[Number(b.dataset.chip)], lang)); });
    $('.g-jc-end').addEventListener('click', () => end({ won: true, grade: 'talked', stars: 1 }));
  };

  const end = (r) => {
    if (g.over) return;
    g.over = true;
    inputOn(false);
    $('.g-jc-chips')?.replaceChildren();
    lefts();
    log({ kind: 'end', chat: data.chat, ...r, sent: g.sent, ms: Date.now() - g.t0 });
    setTimeout(() => finish(r), r.grade === 'met' ? 1800 : 1200);
  };

  /* No one to ask: the book's own exchange, then 「就到这儿」. */
  const cannot = async (why) => {
    g.mode = 'book';
    inputOn(false);
    $('.g-jc-chips')?.replaceChildren();
    await typeOut((g.chat.book ?? []).map((l) => ({ who: l.who, text: pick(l.text, lang), src: l.text })));
    foot(why);
    const b = $('.g-jc-end');
    if (b) b.hidden = false;
  };

  const ask = async (text) => {
    if (data.seam === 'stub') { await wait(900); return { text: stubReply(g.cast, g.sent, lang) }; }
    const line = turnLine(g.chat, { k: g.sent, text, cast: g.cast, shown: g.shown.slice(0, g.chat.open?.length ?? 0), lang });
    log({ kind: 'sent', chat: data.chat, k: g.sent });
    return send(line);
  };
  const send = async (line, timeoutMs = TIMEOUT_MS) => {
    if (typeof data.ask === 'function') return data.ask({ agent: 'ling', text: line, system: HOST_SYSTEM[lang] ?? HOST_SYSTEM.zh });
    const r = await askInChat({ sid: sessionOf(), agent: 'ling', text: line, signal, timeoutMs });
    return r;
  };

  const say = async (raw) => {
    const text = String(raw ?? '').trim();
    if (!text || g.busy || g.over || g.mode !== 'model') return;
    g.busy = true;
    $('.g-jc-in').value = '';
    inputOn(false);
    add({ who: 'me', text });
    g.sent += 1;
    lefts();
    typing(true);
    let r = null;
    const t = performance.now();
    try { r = await ask(text); } catch (e) { r = { err: String(e?.message ?? e) }; }
    typing(false);
    if (signal?.aborted) return;
    const p = r?.text ? parseChat(r.text, g.cast) : { lines: [], met: false };
    log({ kind: 'reply', chat: data.chat, k: g.sent, ms: Math.round(performance.now() - t), met: p.met, lines: p.lines.length, err: r?.err ?? r?.refused ?? null });
    if (!p.lines.length) {
      // No reply (a timeout, a refusal, an empty turn): the line he sent does not count; after two, the book.
      g.sent -= 1;
      g.fails = (g.fails ?? 0) + 1;
      g.busy = false;
      if (g.fails >= 2 || r?.err === 'far') return cannot(w.far);
      foot(w.err);
      inputOn(true);
      return;
    }
    await typeOut(p.lines);
    g.busy = false;
    const o = outcome({ met: p.met, sent: g.sent, turns: turns() });
    if (o.over) return end({ won: true, grade: o.grade, stars: o.stars });
    lefts();
    inputOn(true);
  };

  const start = async () => {
    const [chats, people] = await Promise.all([chatsOf(), peopleOf()]);
    g.chat = data.chats?.[data.chat] ?? chats[data.chat] ?? null;
    if (!g.chat) { root.textContent = `jinchat: no chat ${data.chat ?? '(none)'}`; return; }
    g.people = people;
    g.cast = castOf(g.chat, people, lang);
    list.setCast(g.cast);
    draw();
    // The card is redrawn around the chat (the stuck gate's 「算了，往下走」 slot, live 10-22): the node is laid into a
    // new host and its list comes back scrolled to the top — keep the last bubble in view whenever it is laid out again.
    list.watch();
    g.keep = setInterval(() => { list.keepDown(); focus(); }, 300);
    inputOn(false);
    lefts();
    await typeOut((g.chat.open ?? []).map((l) => ({ who: l.who, card: l.card, text: pick(l.text, lang), src: l.text })));
    if (data.seam === 'off') return cannot(w.off);
    if (data.seam !== 'stub' && typeof data.ask !== 'function' && (!(await reachable()) || !sessionOf())) return cannot(w.far);
    inputOn(true);
  };

  const relang = (to) => {
    if (!T[to] || to === lang || !g.chat) return;
    lang = to; w = T[to];
    g.cast = castOf(g.chat, g.people, lang);
    list.setCast(g.cast);
    const c = g.chat;
    const head = $('.g-jc-head b'); if (head) head.textContent = pick(c.title, lang);
    const when = $('.g-jc-when'); if (when) when.innerHTML = c.look === 'call' ? `<i class="g-jc-rec"></i>${esc(w.calling)}` : esc(pick(c.when, lang));
    const dark = $('.g-jc-dhead'); if (dark) dark.textContent = pick(c.when, lang);
    const dots = $('.g-jc-typing em'); if (dots) dots.textContent = w.typing;
    const box = $('.g-jc-bar .g-jc-in'); if (box) box.placeholder = w.type;
    const go = $('.g-jc-bar .g-jc-send'); if (go) go.textContent = w.send;
    const endB = $('.g-jc-end'); if (endB) endB.textContent = w.end;
    for (const b of root.querySelectorAll('.g-jc-chips .g-jc-chip[data-chip]')) b.textContent = pick(c.chips?.[Number(b.dataset.chip)], lang);
    g.shown = g.shown.map((l, i) => {
      if (l.src == null) { g.els[i] = list.relay(g.els[i], l); return l; } // a name may have changed
      const again = typeof l.src === 'function' ? { ...l, ...l.src(lang) } : { ...l, text: pick(l.src, lang) };
      g.els[i] = list.relay(g.els[i], again);
      return again;
    });
    lefts();
    list.keepDown();
  };
  onLang?.(relang);

  return new Promise((resolve) => {
    let settled = false;
    finish = (result) => {
      if (settled) return;
      settled = true;
      clearInterval(g.keep);
      resolve(result);
    };
    signal?.addEventListener('abort', () => finish({ won: false, left: true }), { once: true });
    start().catch((e) => { console.warn('[jinchat]', e); cannot(w.far); });
  });
}

function focusKeeper({ root, doc, touch = false, signal = null }) {
  let want = !touch;
  const boxOf = () => [...root.querySelectorAll('.g-jc-in')].find((el) => !el.closest?.('[hidden]')) ?? null;
  root.addEventListener('focusin', (e) => { if (e.target?.classList?.contains('g-jc-in')) want = true; });
  root.addEventListener('focusout', (e) => { if (e.relatedTarget && !root.contains(e.relatedTarget)) want = false; });
  const away = (e) => {
    if (!e.target) return;
    if (!root.contains(e.target)) want = false;
    else if (!touch && e.target.closest?.('.g-jc-bar')) want = true; // back on the board's own controls
  };
  doc.addEventListener('pointerdown', away, true);
  signal?.addEventListener?.('abort', () => doc.removeEventListener('pointerdown', away, true), { once: true });
  const focus = () => {
    const el = boxOf();
    if (!el || el.disabled || !want || !root.isConnected) return false;
    const a = doc.activeElement;
    if (a === el) return true;
    if (a && a !== doc.body && !root.contains(a)) return false;
    el.focus({ preventScroll: true });
    return true;
  };
  return { focus, wants: () => want };
}
