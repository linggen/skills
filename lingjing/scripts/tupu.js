// tupu.js — draws the 图谱 (the 游戏厅's four views, Hanli 2026-12-09: 「可以, 叫图谱, 原型改成4个视图」): 游戏 · 剧情 · 物品 ·
// 法术技能. A level is a card (「一个游戏关卡是一个卡牌, 里面的剑有个图标就可以, 妖怪和法术也是, 不用fullname, 可以鼠标悬停显示全名」):
// its number, its 回, ▶, its short name, then icons only — the clues it uses and the 手印 it offers — the full name on hover.
// A tap on an icon lights every card that uses it and opens a side panel listing them all.
// Nothing is decided here: what a card carries, and in what order, is tupu-catalog.js's. tupu-page.js fetches, links and re-draws.
// A ladder's own entry (残局's mate patterns, tupu-catalog.js ladderEntries) is a collection: where the page knows what the save has
// won (`o.won`, tupu-page.js), the won ones are lit and the rest dim, on its card and on every icon of it.
import { esc } from './esc.js';
import { clueRealm, entryClues, isGap, realmFit } from './tupu-catalog.js';

export const VIEWS = ['game', 'story', 'item', 'skill'];
const W = {
  zh: {
    views: { game: '游戏', story: '剧情', item: '物品', skill: '法术技能' },
    otherFam: '其他小游戏',
    gapLegend: '红边 = 精品游戏里还没有',
    note: {
      game: '类型 → 游戏 → 关，按关卡顺序，一关一张卡：它在剧情里哪一回、用到的物品、技能、妖兽，和紫色圆章里的手印。红圈是这一回第一次出现。气·小 = 境界（练气小成）。点一个图标，所有用到它的关都亮起来。',
      story: '每一回一节：先是这一回第一次出现的东西，下面按顺序一关一张卡。悬停看全名。',
      item: '一样东西一张卡：图标、名字、境界、书里出现的回；按境界排；下面一个小色块是一个用到它的关（悬停看是哪一关）。点一张卡，旁边列出全部。',
      skill: '一种法术技能一张卡，和物品一样。最后是十七个手印：每个打出什么招、多少关用到它。',
    },
    games: (n) => `${n} 个游戏`, levels: (n, s) => `${n} 关${s ? ` · 剧情用到 ${s} 关` : ''}`, other: '其他', otherNote: '不算精品',
    play: '开始这一关', first: '首次出现', firstHere: '（这一回第一次出现）', seal: '手印', fist: '拳', mac: 'Mac',
    beat: { piece: '大场面', seen: '察看', riddle: '谜', breakthrough: '突破', daily: '每日' }, fight: '斗法',
    count: (n) => `${n} 个`, gaps: (n) => `${n} 个精品游戏里没有`, noPrime: '精品游戏里没有', huis: (n) => `${n} 回`,
    seals: '手印', sealsNote: (n) => `${n} 个 · 打出的招和用到它的关数`, noCast: '还没有招用它', sealLevels: (n) => (n ? `${n} 关` : '游戏里没用'),
    firstAt: '首次', inBook: '书里出现', inPrime: '精品游戏里', inOther: '别的小游戏', inCards: '斗法 · 卡册', none: '还没有', close: '收起',
    bookOnly: (name) => `书里提到「${name}」，这一回的游戏没用到`, kapai: '斗法', sep: '、', ungraded: '待分级', realm: '境界',
    low: '低', lowNote: '用到的东西都低两档以上：同级优先',
    beside: '抽屉', besideNote: '随便抽，体力用完为止；过了的关和练习关都在里面。',
  },
  en: {
    views: { game: 'Games', story: 'Story', item: 'Things', skill: 'Arts' },
    otherFam: 'Other games',
    gapLegend: 'Red edge = in no good game yet',
    note: {
      game: 'Type → game → level, in level order, a card a level: its chapter, the things, arts and beasts it uses, and the hand seals in purple. A red ring: first met in this chapter. 气·小 = the realm (Qi Condensation, Lesser). Tap an icon to light every level that uses it.',
      story: 'A section a chapter: what it brings first, then a card a beat in order. Hover for the full name.',
      item: 'A card a thing, by realm: its icon, its name, its realm, the chapters the book names it in; a square a level that uses it. Tap a card to list them all.',
      skill: 'A card an art, as with things. Last, the seventeen hand seals: the moves each casts and how many levels use it.',
    },
    games: (n) => `${n} games`, levels: (n, s) => `${n} levels${s ? ` · ${s} in the story` : ''}`, other: 'Other', otherNote: 'not among the good four',
    play: 'Play this level', first: 'First met', firstHere: ' (first met here)', seal: 'Seal', fist: '拳', mac: 'Mac',
    beat: { piece: 'Set piece', seen: 'Look', riddle: 'Riddle', breakthrough: 'Breakthrough', daily: 'Daily' }, fight: 'Card duel',
    count: (n) => `${n}`, gaps: (n) => `${n} in no good game`, noPrime: 'In no good game', huis: (n) => `${n} chapters`,
    seals: 'Hand seals', sealsNote: (n) => `${n} · the moves and the levels`, noCast: 'No move casts it yet', sealLevels: (n) => (n ? `${n} levels` : 'In no game'),
    firstAt: 'First', inBook: 'In the book', inPrime: 'In the good games', inOther: 'Other games', inCards: 'Card duel · cards', none: 'None yet', close: 'Close',
    bookOnly: (name) => `The book names “${name}” here; no game here uses it`, kapai: 'Card duel', sep: ', ', ungraded: 'Ungraded', realm: 'Realm',
    low: 'low', lowNote: 'Everything it uses is two phases or more below it: own phase first',
    beside: 'Drawer', besideNote: 'Draw as you like until your stamina runs out; levels you have passed and the practice levels are all in it.',
  },
};

/* ── small pieces ── */

const SEAL_C = { 物: '#8a5a1c', 符: '#b4442f', 印: '#6b4aa0', 诀: '#2f6f8f', 丹: '#c0702a', 兽: '#3f6b3a', 杀: '#9a2f2f', 人: '#7a6a5a', 地: '#5a7a6a' };
const SEAL_INK = '#6b4aa0';
const clueName = (c, lang = 'zh') => c?.name?.[lang] ?? c?.name?.zh ?? c?.id ?? '';
const shortOf = (c, lang) => clueName(c, lang).replace(/\s*[（(].*$/, '');
const sealChar = (c) => (clueName(c).replace(/[（(].*$/, '').match(/[一-鿿]/) ?? [c.kind])[0];
const ART = '../worlds/jiuding/';
/** A clue's icon: its art, else one character in a seal, coloured by kind. */
const ico = (c, size) => (c.icon
  ? `<img class="tp-ico ${size}" src="${esc(ART + c.icon)}" alt="" loading="lazy">`
  : `<span class="tp-ico tp-mark ${size}" style="--sc:${SEAL_C[c.kind] ?? '#888'}">${esc(sealChar(c))}</span>`);
const tagCls = (t) => (String(t).startsWith('今') ? 'jin' : 'gu');
/** A card's realm tag (tupu-catalog.js realmOf makes it): its short form, the full name on hover and, for the builder, the note a
    stand-in carries. `level`: a card that is a level — one with no realm says 待分级, to the builder. */
function realmTag(p, realm, level = true) {
  if (!realm) return level && !p.o.player ? `<span class="tp-realm is-none" title="${esc(p.w.ungraded)}">${esc(p.w.ungraded)}</span>` : '';
  const name = realm.name[p.o.lang] ?? realm.name.zh, note = realm.note && !p.o.player ? ` · ${realm.note}` : '';
  return `<span class="tp-realm${realm.note && !p.o.player ? ' is-note' : ''}" title="${esc(`${p.w.realm} · ${name}${note}`)}">${esc(realm.short)}</span>`;
}
const huiTags = (hs) => hs.map((h) => `<span class="tp-tag ${tagCls(h)}">${esc(h)}</span>`).join('');
/** A ladder entry lit (won) or dim, where the page knows the save's wins (`o.won`); '' for any other entry or no save. */
const litCls = (p, c) => (c.ladder && p.o.won ? (p.o.won.has(c.id) ? ' is-won' : ' is-unwon') : '');

/** The page's state for one draw: the model, the context, and what the viewer chose. */
function pageOf(model, ctx, o) {
  const words = W[o.lang] ?? W.zh;
  const sel = o.sel && ctx.ix.byId.has(o.sel) ? o.sel : null;
  const gameName = (id) => (id === 'kapai' ? words.kapai : o.names?.get(id) ?? id);
  return { model, ctx, o, w: words, sel, gameName, hit: (c) => Boolean(sel && c.clues.includes(sel)) };
}

/* ── a card's icons ── */

function clueIcons(p, ids, hui) {
  const icons = p.ctx.tables.icons;
  return ids.map((id) => p.ctx.ix.byId.get(id)).filter((c) => c && icons.includes(c.kind))
    .sort((a, b) => icons.indexOf(a.kind) - icons.indexOf(b.kind))
    .map((c) => {
      const fresh = hui && c.first === hui;
      return `<button type="button" class="tp-ib${p.sel === c.id ? ' is-on' : ''}${fresh ? ' is-fresh' : ''}${litCls(p, c)}" data-el="${esc(c.id)}" title="${esc(`${c.kind} · ${clueName(c, p.o.lang)}${fresh ? p.w.firstHere : ''}`)}">${ico(c, 'md')}</button>`;
    }).join('');
}
const sealName = (p, s) => p.ctx.jieyin?.seals?.[s]?.name?.[p.o.lang] ?? p.ctx.jieyin?.seals?.[s]?.name?.zh ?? s;
const glyph = (p, s) => p.ctx.jieyin?.seals?.[s]?.glyph ?? '?';
function sealIcons(p, moves) {
  return moves.map((m) => {
    const line = (list) => list.map((s) => sealName(p, s)).join(' → ');
    const tip = `${p.w.seal} · ${m.name}${m.phone.length ? `：${line(m.phone)}` : ''}${m.desk.join() !== m.phone.join() ? ` · ${p.w.mac}：${line(m.desk)}` : ''}`;
    const marks = m.phone.length ? m.phone.map((s) => `<span class="tp-ico tp-mark md" style="--sc:${SEAL_INK}">${esc(glyph(p, s))}</span>`).join('')
      : `<span class="tp-ico tp-mark md" style="--sc:${SEAL_INK}">${esc(p.w.fist)}</span>`;
    return `<span class="tp-ib tp-mv" title="${esc(tip)}">${marks}</span>`;
  }).join('');
}
function iconsRow(p, card) {
  const a = clueIcons(p, card.clues, card.huis[0] ?? null), b = sealIcons(p, card.seals);
  return `<div class="tp-icons">${a}${a && b ? '<span class="tp-sep"></span>' : ''}${b}</div>`;
}
const playLink = (p, card) => {
  const to = p.o.hrefOf(card);
  return to ? `<a class="tp-play" href="${esc(to)}" title="${esc(p.w.play)}" aria-label="${esc(p.w.play)}">▶</a>` : '';
};

/* The builder's hint beside a level's realm (not the player's page): everything it uses is two phases or more below it
   (tupu-catalog.js realmFit decides; Hanli 2026-12-09: 「优先用同级别的」). */
function lowHint(p, c) {
  if (p.o.player || !c.id || !realmFit(p.ctx, p.ctx.levelById.get(c.id)).low) return '';
  return `<span class="tp-realm is-low" title="${esc(p.w.lowNote)}">${esc(p.w.low)}</span>`;
}

/* ── 游戏 ── */

const PREFIX = /^兽潮 · /;
function levelCard(p, g, c) {
  const name = c.name || p.gameName(g.id), short = name.replace(PREFIX, '').replace(new RegExp(`^${p.gameName(g.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} · `), '') || name;
  return `<div class="tp-card${p.hit(c) ? ' is-hit' : ''}${c.huis.length ? '' : ' is-off'}" title="${esc(c.how ? `${name}\n${c.how}` : name)}">`
    + `<div class="tp-top"><span class="tp-k">${c.k}</span>${huiTags(c.huis)}${realmTag(p, c.realm)}${lowHint(p, c)}${playLink(p, c)}</div>`
    + `<div class="tp-name">${esc(short)}</div>${iconsRow(p, c)}</div>`;
}
function gameNode(p, g, open) {
  const hit = p.sel && g.cards.some(p.hit);
  const inStory = g.cards.filter((c) => c.huis.length).length;
  const shown = p.sel ? hit : open;
  return `<details class="tp-game${p.sel && !hit ? ' is-dim' : ''}" data-game="${esc(g.id)}"${shown ? ' open' : ''}><summary><b>${esc(p.gameName(g.id))}</b>`
    + `<span class="tp-cnt">${esc(p.w.levels(g.cards.length, inStory))}</span></summary>`
    + `<div class="tp-grid">${g.cards.map((c) => levelCard(p, g, c)).join('')}</div></details>`;
}
/* The small games met beside the story (tupu-catalog.js besideCards: the 小游戏抽屉's kinds), the 游戏 view's first
   section: a card each — its first 回, its realm, ▶ where the page can play it alone (tupu-page.js), its name, what it is and where
   he meets it. No clue or seal: what it deals varies by the save. */
const said = (v, l) => v?.[l] ?? v?.zh ?? '';
function besideCard(p, c) {
  const name = said(c.name, p.o.lang), what = said(c.what, p.o.lang), where = said(c.where, p.o.lang);
  return `<div class="tp-card tp-bcard" data-beside="${esc(c.id)}" title="${esc([name, what, where].filter(Boolean).join('\n'))}">`
    + `<div class="tp-top">${huiTags(c.huis)}${realmTag(p, c.realm, false)}${playLink(p, c)}</div>`
    + `<div class="tp-name">${esc(name)}</div><div class="tp-what">${esc(what)}</div><div class="tp-where">${esc(where)}</div></div>`;
}
function besidePage(p) {
  const list = p.model.beside ?? [];
  if (!list.length) return '';
  return `<section class="tp-type tp-beside" data-type="beside" style="--c:var(--tp-beside)"><h2>${esc(p.w.beside)}<span class="tp-cnt">${esc(p.w.games(list.length))}</span></h2>`
    + `<p class="tp-secnote">${esc(p.w.besideNote)}</p><div class="tp-grid">${list.map((c) => besideCard(p, c)).join('')}</div></section>`;
}
function gamePage(p) {
  const { prime, other } = p.model.games;
  const secs = prime.map((s) => `<section class="tp-type" data-type="${esc(s.mechanic)}" style="--c:var(--tp-${s.fam})"><h2>${esc(p.o.kindOf(s.mechanic))}<span class="tp-cnt">${esc(p.w.games(s.games.length))}</span></h2>`
    + s.games.map((g) => gameNode(p, g, true)).join('') + '</section>');
  const rest = other.length ? `<section class="tp-type" data-type="其他" style="--c:var(--tp-other)"><h2>${esc(p.w.other)}<span class="tp-cnt">${esc(p.w.games(other.length))} · ${esc(p.w.otherNote)}</span></h2>`
    + other.map((g) => gameNode(p, g, false)).join('') + '</section>' : '';
  return besidePage(p) + secs.join('') + rest;
}

/* ── 剧情 ── */

/* The builder's line on a story card (not the player's page): its level id, scene and `at` — the paragraph it follows — so he can say
   "move X after ¶N" (levels.json `story`; tools/tupu.mjs where lists the paragraphs). A cut cell shows as cut. */
function devLine(p, c) {
  const row = (c.id && p.ctx.levelById.get(c.id)) || (p.ctx.levels?.levels ?? []).find((r) => r.story?.task === c.tasks?.[0]);
  const cell = row?.story;
  if (p.o.player || !cell?.scene) return '';
  const place = `${cell.scene} · ${cell.at != null ? `¶${cell.at}` : '¶end'}${cell.seq ? `#${cell.seq}` : ''}${cell.cut ? ` · cut ${cell.cut}` : ''}`;
  return `<div class="tp-dev" title="${esc(`${row.id} · ${place}`)}">${esc(row.id)} · ${esc(place)}</div>`;
}
function beatCard(p, c) {
  const label = c.beat === 'board' ? p.gameName(c.game) : c.beat === 'fight' ? p.w.fight : p.w.beat[c.beat] ?? '';
  const pale = c.fam === 'beat' || c.fam === 'chat';
  const d = c.daily, name = d ? said(d.name, p.o.lang) : c.name; // a daily game (问签) names itself in both languages and says what it is
  const title = d ? [...new Set([label, name, said(d.what, p.o.lang), said(d.where, p.o.lang)].filter(Boolean))].join(' · ') : label ? `${label} · ${name}` : name;
  return `<div class="tp-card${pale ? ' is-pale' : ''}${c.fam === 'other' ? ' is-other' : ''}${p.hit(c) ? ' is-hit' : ''}"${d ? ` data-beside="${esc(d.id)}"` : ''} title="${esc(title)}">`
    + `<div class="tp-top"><span class="tp-gtag" style="--c:var(--tp-${c.fam})">${esc(label)}</span>${realmTag(p, c.realm, c.fam !== 'beat')}${lowHint(p, c)}${c.play ? playLink(p, c) : ''}</div>`
    + `<div class="tp-name">${esc(name)}</div>${devLine(p, c)}${iconsRow(p, c)}</div>`;
}
function storyPage(p) {
  const sel = p.sel ? p.ctx.ix.byId.get(p.sel) : null;
  return p.model.story.map((s) => {
    const inGame = sel && s.cards.some(p.hit), inBook = sel && (sel.book ?? []).includes(s.tag);
    const firsts = clueIcons(p, s.firsts, s.tag);
    return `<section class="tp-hui${sel && !inGame && !inBook ? ' is-dim' : ''}${s.tag.startsWith('今') ? ' is-jin' : ''}" data-hui="${esc(s.tag)}">`
      + `<h2><span class="tp-big">${esc(s.tag)}</span>${esc([s.label, s.chapter].filter(Boolean).join(' · '))}${firsts ? `<span class="tp-firsts"><i>${esc(p.w.first)}</i>${firsts}</span>` : ''}</h2>`
      + (inBook && !inGame ? `<div class="tp-booknote">${esc(p.w.bookOnly(shortOf(sel, p.o.lang)))}</div>` : '')
      + `<div class="tp-grid">${s.cards.map((c) => beatCard(p, c)).join('')}</div></section>`;
  }).join('');
}

/* ── 物品 · 法术技能 ── */

function huiSpan(p, hs) {
  return hs.length > 4 ? `${huiTags([hs[0]])}…${huiTags([hs.at(-1)])}<span class="tp-n">${esc(p.w.huis(hs.length))}</span>` : huiTags(hs);
}
const markTitle = (p, c) => [c.huis[0], c.game ? p.gameName(c.game) : '', c.name].filter(Boolean).join(' · ');
function entryCard(p, c) {
  const use = p.model.uses[c.id], gap = isGap(c, use);
  // a ladder's own is met in its one game, off the 精品 types: its levels are the squares
  const marks = (c.ladder ? [...use.prime, ...use.other] : use.prime).map((u) => `<span class="tp-gm" style="--c:var(--tp-${u.fam ?? 'other'})" title="${esc(markTitle(p, u))}"></span>`).join('')
    + (c.cards ?? []).map((id) => `<span class="tp-gm is-card" title="${esc(`${p.w.inCards} · ${p.o.cardName(id)}`)}"></span>`).join('');
  return `<button type="button" class="tp-entry${p.sel === c.id ? ' is-on' : ''}${gap ? ' is-gap' : ''}${litCls(p, c)}" data-el="${esc(c.id)}" title="${esc(`${c.kind} · ${clueName(c, p.o.lang)}`)}">`
    + `<span class="tp-etop">${ico(c, 'lg')}<span class="tp-ename">${esc(shortOf(c, p.o.lang))}</span></span>`
    + `<span class="tp-ehui">${realmTag(p, clueRealm(p.ctx, c))}${huiSpan(p, c.book?.length ? c.book : c.first ? [c.first] : [])}</span>`
    + `<span class="tp-egames">${marks || (p.o.player ? '' : `<span class="tp-none">${esc(p.w.noPrime)}</span>`)}</span></button>`;
}
function entryPage(p, secs) {
  return secs.map(([lab, kinds]) => {
    const list = entryClues(p.ctx, kinds);
    const gaps = list.filter((c) => isGap(c, p.model.uses[c.id])).length;
    return `<section class="tp-kind" data-kind="${esc(kinds.join(''))}"><h2>${esc(lab)}<span class="tp-cnt">${esc(p.w.count(list.length))}${gaps && !p.o.player ? ` · <b class="tp-gapc">${esc(p.w.gaps(gaps))}</b>` : ''}</span></h2>`
      + `<div class="tp-egrid">${list.map((c) => entryCard(p, c)).join('')}</div></section>`;
  }).join('');
}
function sealSection(p) {
  const cards = p.model.seals.map((s) => `<div class="tp-entry is-seal" title="${esc(`${p.w.seal} · ${s.name}${s.casts.length ? `：${s.casts.join(p.w.sep)}` : ''}`)}">`
    + `<span class="tp-etop"><span class="tp-ico tp-mark lg" style="--sc:${SEAL_INK}">${esc(s.glyph)}</span><span class="tp-ename">${esc(s.name)}</span></span>`
    + `<span class="tp-ehui">${s.casts.length ? esc(s.casts.join(p.w.sep)) : `<span class="tp-none">${esc(p.w.noCast)}</span>`}</span>`
    + `<span class="tp-egames"><span class="tp-n">${esc(p.w.sealLevels(s.levels))}</span></span></div>`).join('');
  return `<section class="tp-kind" data-kind="手印"><h2>${esc(p.w.seals)}<span class="tp-cnt">${esc(p.w.sealsNote(p.model.seals.length))}</span></h2><div class="tp-egrid">${cards}</div></section>`;
}

/* ── the side panel ── */

function detail(p) {
  const c = p.ctx.ix.byId.get(p.sel);
  if (!c) return '';
  const use = p.model.uses[c.id];
  const at = (u) => { const i = p.ctx.order.indexOf(u.huis[0]); return i < 0 ? 1e9 : i; }; // a level off the story after the story's
  const order = (a, b) => at(a) - at(b);
  const li = (u) => `<li>${huiTags(u.huis.slice(0, 1))}<span class="tp-fam" style="--c:var(--tp-${u.fam ?? 'other'})"></span>${esc(u.game ? p.gameName(u.game) : p.w.beat[u.beat] ?? '')}「${esc(u.name)}」</li>`;
  const list = (us) => `<ul>${[...us].sort(order).map(li).join('')}</ul>`;
  return `<div class="tp-detail"><div class="tp-dname">${ico(c, 'xl')}<span>${esc(clueName(c, p.o.lang))}</span><span class="tp-tag">${esc(c.kind)}</span></div>`
    + `<div class="tp-dfirst">${c.first ? `${esc(p.w.firstAt)}：<b>${esc(c.first)}</b> ` : ''}${realmTag(p, clueRealm(p.ctx, c))}${c.scene && !p.o.player ? ` · <span class="tp-dim">${esc(c.scene)}</span>` : ''}</div>`
    + (c.book?.length ? `<h4>${esc(p.w.inBook)}</h4><div class="tp-row">${huiTags(c.book)}</div>` : '')
    // a ladder's own is its game's: no 精品 game to miss (isGap)
    + (c.ladder && !use.prime.length ? '' : `<h4>${esc(p.w.inPrime)}</h4>${use.prime.length ? list(use.prime) : (c.cards ?? []).length ? '' : `<div class="tp-empty">${esc(p.w.none)}</div>`}`)
    + (use.other.length ? `<h4>${esc(p.w.inOther)}</h4>${list(use.other)}` : '')
    + ((c.cards ?? []).length ? `<h4>${esc(p.w.inCards)}</h4><div class="tp-row">${c.cards.map((id) => `<span class="tp-tag">${esc(p.o.cardName(id))}</span>`).join('')}</div>` : '')
    + `<p><button type="button" class="tp-close" data-el="${esc(c.id)}">${esc(p.w.close)}</button></p></div>`;
}

/* ── the page ── */

/** The tabs: a link a view, the one shown filled. `hrefFor(view)`: its address. */
export function tabsHtml(view, lang, hrefFor) {
  const w = W[lang] ?? W.zh;
  return `<nav class="arcade-tabs">${VIEWS.map((v) => `<a class="arcade-tab${view === v ? ' is-on' : ''}" href="${esc(hrefFor(v))}"${view === v ? ' aria-current="page"' : ''}>${esc(w.views[v])}</a>`).join('')}</nav>`;
}

/**
 * The 图谱's body for one view: the legend, the view's line, the view, and — a clue chosen (`sel`) — its side panel.
 * `o`: { view, sel, player, lang, names (game id → name), kindOf (type → its word), hrefOf (card → its play address, or null),
 * cardName (斗法 card id → name), won (the ladder entries the save has won, a Set; null where the page could not ask) }.
 */
export function tupuHtml(model, ctx, o) {
  const p = pageOf(model, ctx, o);
  const view = VIEWS.includes(o.view) ? o.view : 'game';
  const body = { game: () => gamePage(p), story: () => storyPage(p), item: () => entryPage(p, p.ctx.tables.items), skill: () => entryPage(p, p.ctx.tables.skills) + sealSection(p) }[view]();
  const fams = [...p.ctx.tables.prime.map(([, f, name]) => [f, name[p.o.lang] ?? name.zh]), ['other', p.w.otherFam]]; // the legend: games.json `tupu.prime`, then 其他
  const legend = `<div class="tp-legend">${fams.map(([f, n]) => `<span><i style="background:var(--tp-${f})"></i>${esc(n)}</span>`).join('')}`
    + `${o.player ? '' : `<span class="tp-gapkey"><i></i>${esc(p.w.gapLegend)}</span>`}</div>`;
  return `<div class="tupu${p.sel ? ' has-sel' : ''}${o.player ? ' is-player' : ''}" data-view="${view}">${legend}<p class="tp-note">${esc(p.w.note[view])}</p>`
    + `<div class="tp-layout"><div class="tp-main">${body}</div>${p.sel ? `<aside class="tp-side">${detail(p)}</aside>` : ''}</div></div>`;
}
