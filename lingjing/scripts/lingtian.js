// lingtian.js — 灵田's page, drawn (rules/lingtian.mjs is the one writer; Look's `lingtian` brief says every fact). Pure strings:
// no DOM, no verbs — the controller is lingtian-page.js, the 狰's walking lingtian-zheng.js, the look lingtian.css.
// The page shows facts and the rules' own words; 银月's lines are hers (hersay.js `lingtian_night`), never written here.
// There is NO countdown anywhere (Hanli 2026-12-15: 「活干完自然结束, 不要倒计时」): a patch shows how far it has grown (`frac`),
// never `left_min`, `ripe_at` or the brief's `work.next_at` — tests/lingtian-page.test.mjs locks it.
import { esc } from './esc.js';
import { closeX } from './card-close.js';
import { sayEffect } from './battle-card.js';
import { herMode } from './hersay.js';

/* The herbs the field has painted sprites for (art/lingtian/herbs/<item id>.webp; the folder is claimed whole by
   tools/art-packs.mjs and tests/lingtian-page.test.mjs keeps this list equal to it). Any other herb stands as its item's own
   painted picture (`art/items/<id>.webp`, the brief's `art`). */
export const HERB_SPRITES = ['aicao', 'baimaogen', 'baishao', 'banxia', 'bohe', 'cangzhu', 'chaihu', 'cheqiancao', 'chiyanghua', 'chonglou', 'danshen', 'dongchongxiacao', 'fuling', 'gancao', 'ginseng', 'gouqi', 'hanyulan', 'heshouwu',
  'huangjing', 'huangqi-gen', 'jiaogulan', 'jinxianlian', 'jiucai', 'jiujiechangpu', 'juhua', 'lancao', 'lingzhi', 'longxu-cao', 'lugen', 'luobo', 'mohanlian', 'pugongying', 'qinglingzhu', 'rougui', 'roucongrong', 'shanyao', 'shihu', 'songmo', 'songzhen', 'tianma-jing', 'wumei', 'xirangshen', 'xuanbingcao', 'xuejie', 'xuelian', 'yuanzhi', 'yuzhu', 'zhuguo', 'zhuye', 'zisu'];
/* A broad picture drawn smaller so it sits inside its bed. */
const FIT = { lingzhi: 0.78, fuling: 0.8 };
/* The 狰's painted frames (art/lingtian/zheng/<name>.webp), by pose: lingtian-zheng.js plays them. */
export const ZHENG_FRAMES = ['sit1', 'sit2', 'walk1', 'walk2', 'walk3', 'walk4', 'eat', 'eat1', 'eat2', 'eat3', 'eat4', 'roll', 'sleep', 'bristle'];
export const PLACES = { yaoyuan: '药园' };

const WORDS = {
  zh: {
    title: '灵田', close: '关', empty: '邻处相生，长得快。', plant: '种', noSeed: '没有种子',
    stages: ['出芽', '抽叶', '成苗', '熟了'], ripe: '熟了', harvest: '收', bugs: '有虫，停着不长', clear: '除虫', clearCost: '体力 1',
    dry: '没浇水', water: '浇水', spring: (f, c) => `灵泉 ${f}/${c}`, wet: '浇过了', growing: '长着', ripeAt: (t) => `约${t}熟`, tomorrow: '明天', open: (l, p) => `${l}可开 · ${p} 灵石`, openAct: '开垄',
    seeds: '种子', basket: '篓', basketEmpty: '篓里没有灵草', zheng: '狰', todayDone: '都照看过了。', todoRipe: (n) => `${n} 处可收`, todoBugs: (n) => `${n} 处有虫`,
    todoDry: (n) => `${n} 处没浇水`, todoPlant: (n) => `${n} 处空着`, beds: '垄', bedEmpty: '空着', bedBugs: '有虫', sell: '卖', feedZheng: '喂狰', toPot: '入桶', outPot: '取出', pot: '饭桶', fire: '开炉', potMissing: (n) => `还差${n}味`,
    potHint: '点灵草放进饭桶，放满三味才能开炉。', plantTitle: '播种', sowHint: '点种子就种下', exp: '修为', cap: (l) => `最多到${l}`, tired: '累了，歇着', gate: (n) => `要一颗${n}`, passGate: '给它妖丹',
    next: '下一层', root: (r) => `${r}灵根`, nightTitle: '昨夜灵田', nightGo: '去灵田', nightHer: '银月', spring2: (n) => `灵泉 +${n}`, grew: '长', stone: '灵石',
    herbN: (n) => `×${n}`, shelf: '种子铺', buy: '买', price: (p) => `${p} 灵石`, have: (n) => `有 ${n}`, pill: (n) => `催生丹 ×${n}`, her: '银月', icon: '灵田', iconWork: '灵田有活', mark: '田', here: '灵田',
    energy: '精力', mood: '心情', body: '体魄', bond: '亲近', moods: ['低落', '平静', '欢喜'], asleep: '睡着了', nature: '性格',
    zacts: { feed: '喂食', pet: '抚触', walk: '散步', cultivate: '修行', sleep: '睡觉' },
    skills: '技能', slots: (n, m) => `带入斗法 ${n}/${m}`, train: '训练', take: '带上', taken: '带着', lv: (l, m) => `熟练 ${l}/${m}`, topped: '练成', learnAt: (l) => `${l}学会`,
    feedNone: (r, h) => `篓里空着。涨修为要${r}属的${h ? `，铺里有${h}` : ''}。`, feedExp: (n) => `修为 +${n}`, rise: '突破', riseName: (stage, layer) => `狰 · ${stage ? `${stage} · ` : ''}${layer}`,
    bag: '灵兽袋', tend: '照看', goOut: '放到田里', inField: '在田里', feedIt: '喂',
    wear: '戴上', unwear: '取下', slotEmpty: '空着', onBeast: (b) => `${b}戴着`, gearShop: '货郎的担子上有', lifts: { bond: (n) => `抚触亲近 +${n}`, jingli: (n) => `精力 +${n}` },
  },
  en: {
    title: 'Field', close: 'Close', empty: 'Neighbours that feed it make it grow faster.', plant: 'Plant', noSeed: 'No seeds',
    stages: ['Sprout', 'Leafing', 'Seedling', 'Ripe'], ripe: 'Ripe', harvest: 'Harvest', bugs: 'Bugs — it has stopped growing', clear: 'Catch bugs', clearCost: '1 stamina',
    dry: 'Dry', water: 'Water', spring: (f, c) => `Spring ${f}/${c}`, wet: 'Watered', growing: 'Growing', ripeAt: (t) => `ripe about ${t}`, tomorrow: 'tomorrow', open: (l, p) => `Opens at ${l} · ${p} stones`, openAct: 'Open it',
    seeds: 'Seeds', basket: 'Basket', basketEmpty: 'No herbs in the basket', zheng: 'Zheng', todayDone: 'All looked after.', todoRipe: (n) => `${n} ripe`, todoBugs: (n) => `${n} with bugs`,
    todoDry: (n) => `${n} dry`, todoPlant: (n) => `${n} empty`, beds: 'Beds', bedEmpty: 'Empty', bedBugs: 'Bugs', sell: 'Sell', feedZheng: 'Feed Zheng', toPot: 'To the pot', outPot: 'Take out', pot: 'The pot', fire: 'Fire it', potMissing: (n) => `${n} more`,
    potHint: 'Tap herbs into the pot; it takes three to fire.', plantTitle: 'Plant', sowHint: 'Tap a seed to plant it', exp: 'Cultivation', cap: (l) => `Up to ${l}`, tired: 'Tired, resting', gate: (n) => `Needs a ${n}`, passGate: 'Give the core',
    next: 'Next layer', root: (r) => `${r} root`, nightTitle: 'The field last night', nightGo: 'To the field', nightHer: 'Yinyue', spring2: (n) => `Spring +${n}`, grew: 'Grew', stone: 'stones',
    herbN: (n) => `×${n}`, shelf: 'Seed shelf', buy: 'Buy', price: (p) => `${p} stones`, have: (n) => `Have ${n}`, pill: (n) => `Growth pill ×${n}`, her: 'Yinyue', icon: 'Field', iconWork: 'The field has work', mark: 'F', here: 'Field',
    energy: 'Energy', mood: 'Mood', body: 'Body', bond: 'Bond', moods: ['low', 'calm', 'glad'], asleep: 'Asleep', nature: 'Nature',
    zacts: { feed: 'Feed', pet: 'Stroke', walk: 'Walk', cultivate: 'Cultivate', sleep: 'Sleep' },
    skills: 'Skills', slots: (n, m) => `Into fights ${n}/${m}`, train: 'Train', take: 'Take', taken: 'Taken', lv: (l, m) => `Practice ${l}/${m}`, topped: 'Mastered', learnAt: (l) => `Learned at ${l}`,
    feedNone: (r, h) => `No herbs in the basket. Only ${r} herbs raise it${h ? `; the shelf has ${h}` : ''}.`, feedExp: (n) => `Cultivation +${n}`, rise: 'Breakthrough', riseName: (stage, layer) => `Zheng · ${stage ? `${stage} · ` : ''}${layer}`,
    bag: 'Beast pouch', tend: 'Tend', goOut: 'Into the field', inField: 'In the field', feedIt: 'Feed',
    wear: 'Put on', unwear: 'Take off', slotEmpty: 'Empty', onBeast: (b) => `on ${b}`, gearShop: 'The pedlar sells them', lifts: { bond: (n) => `stroke bond +${n}`, jingli: (n) => `energy +${n}` },
  },
};
export const wordsOf = (lang) => WORDS[lang] ?? WORDS.zh;
/* What stands over the 狰 as a drill ends, from the rules' `trained`: the gain, or the 熟练 it rose to, or that it is mastered. */
export const drillTag = (lang, x) => { const w = wordsOf(lang); return x.mark === 'top' ? `${x.name} · ${w.topped}` : x.mark === 'up' ? `${x.name} · ${w.lv(x.to, x.of)}` : `${x.name} +${x.pts}`; };

const art = (ctx, rel) => `${ctx.artBase}art/lingtian/${rel}.webp`;
export const fieldArt = (ctx, name) => art(ctx, `field/${name}`);
/* A pose frame comes from the folder Look names (`zheng.stage.frames`, rules/lingtian.mjs framesAt decides; none is the cub's root set);
   a card picture (card-you …) is the root's whatever its stage. */
export const zhengArt = (ctx, name) => {
  const set = ZHENG_FRAMES.includes(name) ? ctx.look?.lingtian?.zheng?.stage?.frames : null;
  return art(ctx, set ? `zheng/${set}/${name}` : `zheng/${name}`);
};
export const herbSrc = (ctx, h) => (HERB_SPRITES.includes(h.id) ? art(ctx, `herbs/${h.id}`) : `${ctx.artBase}${h.art ?? `art/items/${h.id}.webp`}`);
const herbImg = (ctx, h, cls = '') => `<img class="${cls}" src="${esc(herbSrc(ctx, h))}" alt="">`;
const wxDot = (wx) => `<span class="lt-wx wx-${esc(wx)}">${esc(wx)}</span>`;

/* Where each patch stands on the painted ground, % of the scene (lingtian.json `layout.spots`, the table the 相生 neighbours are
   counted on); a table that is short stands the rest in a grid of `cols`. */
export function spotsOf(lt) {
  const cols = lt.layout?.cols ?? 3, given = lt.layout?.spots ?? [];
  return Array.from({ length: 9 }, (_, i) => given[i] ?? [20 + (i % cols) * 30, 38 + Math.floor(i / cols) * 18]);
}

/* How a patch looks: one of the stage names, from how far it has grown. */
export const stageIndex = (p) => (p.ripe ? 3 : p.frac >= 0.67 ? 2 : p.frac >= 0.34 ? 1 : 0);
const sizeOf = (p, id) => ((p.ripe ? 1 : 0.4 + 0.52 * (p.frac ?? 0)) * (FIT[id] ?? 1)).toFixed(3);
/* What the patch needs of him now, one act (the bubble's button): null when it only grows. */
export function patchNeed(p) {
  if (!p.herb) return 'plant';
  if (p.ripe) return 'harvest';
  if (p.bugs) return 'bugs';
  return p.wet ? null : 'water';
}

function patchHtml(ctx, lt, p, spot, sel) {
  const at = `style="left:${spot[0]}%;top:${spot[1]}%"`, w = wordsOf(ctx.lang), key = `data-lt-patch="${p.i}"`;
  if (!p.herb) {
    return `<button type="button" class="lt-patch is-empty${sel ? ' is-sel' : ''}" ${key} ${at} aria-label="${esc(w.bedEmpty)}"><img class="lt-bed" src="${esc(fieldArt(ctx, 'bed-empty'))}" alt=""><span class="lt-plus">＋</span></button>`;
  }
  const h = p.herb, cls = ['lt-patch', p.ripe && 'is-ripe', p.bugs && 'is-bugs', !p.ripe && !p.bugs && !p.wet && 'is-dry', p.wet && !p.ripe && 'is-wet', sel && 'is-sel'].filter(Boolean).join(' ');
  const grubs = p.bugs ? [[20, 40], [52, 52], [36, 30]].map(([x, y], k) => `<img class="lt-grub" src="${esc(fieldArt(ctx, 'grub'))}" alt="" style="left:${x}%;top:${y}%;animation-delay:${k * 0.5}s">`).join('') : '';
  const sparks = p.ripe ? '<i class="lt-halo"></i>' : '';
  return `<button type="button" class="${cls}" ${key} ${at} aria-label="${esc(h.name)}"><img class="lt-bed" src="${esc(fieldArt(ctx, 'bed-empty'))}" alt="">${sparks}`
    + `<img class="lt-herb" src="${esc(herbSrc(ctx, h))}" alt="" style="--s:${sizeOf(p, h.id)}">${grubs}${p.herb.age ? `<small class="lt-age">${esc(h.age_name ?? '')}</small>` : ''}</button>`;
}

/* The one locked sign: the next patch to open (Look's `next_patch`), standing where it will be. */
function signHtml(ctx, lt, spot) {
  const n = lt.next_patch, w = wordsOf(ctx.lang);
  if (!n) return '';
  return `<button type="button" class="lt-patch is-locked" data-lt-patch="next" style="left:${spot[0]}%;top:${spot[1]}%" aria-label="${esc(w.openAct)}"><img class="lt-wild" src="${esc(fieldArt(ctx, 'weeds-wild'))}" alt="">`
    + `<span class="lt-stake"><img src="${esc(fieldArt(ctx, 'stake-sign'))}" alt=""><span class="lt-sign"><b>${esc(n.layer)}</b>${esc(n.price)}</span></span></button>`;
}

const springPic = (s) => (s.fill >= s.cap * 0.6 ? 'full' : s.fill >= 1 ? 'half' : 'dry');
function springHtml(ctx, lt) {
  const s = lt.spring, w = wordsOf(ctx.lang);
  return `<button type="button" class="lt-spring" data-lt-spring aria-label="${esc(w.spring(s.fill, s.cap))}"><img src="${esc(fieldArt(ctx, `spring-${springPic(s)}`))}" alt=""><span class="lt-gauge"><i style="height:${Math.round(100 * s.fill / Math.max(1, s.cap))}%"></i></span><span class="lt-sname">${esc(w.spring(s.fill, s.cap))}</span></button>`;
}

/* The bubble over a patch (or the spring, or the sign): its name, where it stands, the one act it wants. */
function popHtml(ctx, lt, ui) {
  const w = wordsOf(ctx.lang), spots = spotsOf(lt), sel = ui.sel;
  if (sel == null) return '';
  let at, name, line = '', act = '';
  if (sel === 'spring') {
    at = [18, 82]; name = w.spring(lt.spring.fill, lt.spring.cap);
  } else if (sel === 'next') {
    at = spots[lt.patches.length] ?? [50, 50]; name = w.openAct; line = lt.next_patch ? `${w.open(lt.next_patch.layer, lt.next_patch.price)} · ${w.have(w.price(ctx.look.wealth ?? 0))}` : '';
    act = `<button type="button" class="is-gold" data-lt-act="expand">${esc(w.openAct)}</button>`;
  } else {
    const p = lt.patches[sel];
    if (!p) return '';
    at = spots[sel];
    const need = patchNeed(p);
    if (!p.herb) {
      name = w.bedEmpty; line = w.empty;
      act = `<button type="button" class="is-jade" data-lt-act="plant" data-lt-i="${p.i}">${esc(w.plant)}</button>`; // the sheet holds the seeds and the shelf
    } else {
      name = `${p.herb.name} ${p.herb.age_name ?? ''}`;
      const when = !p.ripe && !p.bugs && p.ripe_at ? ` · ${w.ripeAt(clockOf(p.ripe_at, w))}` : '';
      line = p.ripe ? w.ripe : p.bugs ? w.bugs : `${w.stages[stageIndex(p)]} · ${p.wet ? w.wet : w.dry}${when}`;
      if (need === 'harvest') act = `<button type="button" class="is-red" data-lt-act="harvest" data-lt-i="${p.i}">${esc(w.harvest)}</button>`;
      if (need === 'bugs') act = `<button type="button" class="is-red" data-lt-act="bugs" data-lt-i="${p.i}">${esc(w.clear)} · ${esc(w.clearCost)}</button>`;
      if (need === 'water') act = `<button type="button" class="is-water" data-lt-act="water" data-lt-i="${p.i}">${esc(w.water)} · ${esc(w.spring(lt.spring.fill, lt.spring.cap))}</button>`;
      if (lt.pill && p.hasten) act += `<button type="button" class="is-gold" data-lt-act="hasten" data-lt-i="${p.i}">${esc(w.pill(lt.pill.n))}</button>`;
    }
  }
  return `<div class="lt-tip" style="left:${at[0]}%;top:${at[1]}%"></div><div class="lt-pop${at[1] < 30 ? ' is-below' : ''}" style="--x:${at[0]};--y:${at[1]}"><div class="lt-pn">${esc(name)}</div>${line ? `<div class="lt-pl">${esc(line)}</div>` : ''}${act ? `<div class="lt-pa">${act}</div>` : ''}</div>`;
}

/* When a patch will be ripe, on his own clock: 「21:40」 today, 「明天 07:10」 tomorrow, 「12/18 09:00」 later (Look's `ripe_at`, the rules' walk at
   the present rate — watering or bugs move it, and the next read says so). Hanli 2026-12-15: 「点灵草, 提示一下收获时间?」. */
function clockOf(iso, w, now = new Date()) {
  const t = new Date(iso), hm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  const next = new Date(now); next.setDate(now.getDate() + 1);
  if (t.toDateString() === now.toDateString()) return hm;
  return t.toDateString() === next.toDateString() ? `${w.tomorrow} ${hm}` : `${t.getMonth() + 1}/${t.getDate()} ${hm}`;
}

/* 银月 on her stone, and what she last said (hersay.js's line, handed in as `ui.her`) — not while a sheet is up: the sheet lies over the
   scene and cut her bubble in half (the play bot, 2026-12-15); the sheet's own note and the page's bubble carry the word. She sits there
   only while she walks with him (hersay.js herMode); asleep in the 木牌 or away, her stone is bare — a tap on it asks for her all the same. */
function herHtml(ctx, ui) {
  const w = wordsOf(ctx.lang), line = ui.her && !ui.night && !ui.sheet ? `<div class="lt-say${ui.herNew ? ' is-new' : ''}${ui.herLesson ? ' is-lesson' : ''}" role="status"><b>${esc(w.her)}</b>${esc(ui.her)}</div>` : '';
  return `<div class="lt-her"><button class="lt-fig" data-lt-her aria-label="${esc(w.her)}">${herMode(ctx.look) === 'awake' ? `<img class="lt-herfig" src="${esc(fieldArt(ctx, 'yinyue'))}" alt="">` : ''}<img class="lt-stone" src="${esc(fieldArt(ctx, 'stone-seat'))}" alt=""></button>${line}</div>`;
}

/* The scene: the painted ground (by night while 昨夜 is up), the patches, the spring, 银月, the big stone — and a slot the
   persistent 狰 is laid into after each draw (lingtian-zheng.js `attach`). */
function sceneHtml(ctx, lt, ui) {
  const spots = spotsOf(lt), night = Boolean(ui.night);
  const patches = lt.patches.map((p) => patchHtml(ctx, lt, p, spots[p.i], ui.sel === p.i)).join('') + (spots[lt.patches.length] ? signHtml(ctx, lt, spots[lt.patches.length]) : '');
  const ground = (k) => `<img class="lt-ground is-${k}${night ? ' is-night' : ''}" src="${esc(fieldArt(ctx, `ground-${night ? 'night' : 'day'}-${k}`))}" alt="">`;
  return `<div class="lt-scene${night ? ' is-night' : ''}" data-lt-scene>${ground('tall')}${ground('wide')}<div class="lt-patches">${patches}</div>`
    + `<img class="lt-bigstone" src="${esc(fieldArt(ctx, 'stone-big'))}" alt="">${springHtml(ctx, lt)}${herHtml(ctx, ui)}<div class="lt-zslot" data-lt-zslot></div>${popHtml(ctx, lt, ui)}${ui.toast ? `<div class="lt-toast" role="status">${esc(ui.toast)}</div>` : ''}</div>`;
}

/* The day's work as one line of facts — and when none is left, the field is done until the clock brings more. */
export function todoOf(lt, lang) {
  const w = wordsOf(lang), k = lt.work ?? {}, rows = [];
  if (k.ripe) rows.push(['ripe', w.todoRipe(k.ripe)]);
  if (k.bugs) rows.push(['bugs', w.todoBugs(k.bugs)]);
  if (k.dry) rows.push(['dry', w.todoDry(k.dry)]);
  if (k.plant) rows.push(['plant', w.todoPlant(k.plant)]);
  return rows.length ? rows : [['done', w.todayDone]];
}

const stackKey = (s) => `${s.id}:${s.age}`;
const miniHtml = (ctx, s) => `<span class="lt-mini">${herbImg(ctx, s)}${esc(s.name)}<em>${esc(s.age_name ?? '')}</em> ${esc(wordsOf(ctx.lang).herbN(s.n))}</span>`;
/* A seed in the 种子 card: one tap sows it (Hanli 2026-12-21: 「可否直接点种子播种」) — `plant` with no patch, the rules pick where
   (rules/lingtian.mjs sowSpot); none empty is the rules' refusal, said as the toast. */
const sowHtml = (ctx, s) => `<button type="button" class="lt-mini lt-sow" data-lt-sow="${esc(stackKey(s))}" title="${esc(wordsOf(ctx.lang).sowHint)}">${herbImg(ctx, s)}${esc(s.name)}<em>${esc(s.age_name ?? '')}</em> ${esc(wordsOf(ctx.lang).herbN(s.n))}</button>`;

/* The beds, one line each (herb, how it stands): in the Mac column only, where the cards leave the column's length empty — the same facts
   the bubbles hold; a tap picks the bed as a tap on the scene does. */
function bedsHtml(ctx, lt) {
  const w = wordsOf(ctx.lang);
  const state = (p) => (!p.herb ? w.bedEmpty : p.ripe ? w.ripe : p.bugs ? w.bedBugs : p.wet ? w.wet : w.dry);
  const rows = lt.patches.map((p) => `<li><button type="button" class="lt-bedrow is-${esc(patchNeed(p) ?? 'grow')}" data-lt-bed="${p.i}"><span>${p.herb ? `${esc(p.herb.name)} <em>${esc(p.herb.age_name ?? '')}</em>` : ''}</span><b>${esc(state(p))}</b></button></li>`).join('');
  return `<div class="lt-card lt-c-beds"><b>${esc(w.beds)}</b><ul>${rows}</ul></div>`;
}

/* The side column on a Mac, the strip on a phone: the 狰, the basket, the seeds — each opens its sheet. */
function sideHtml(ctx, lt) {
  const w = wordsOf(ctx.lang), z = lt.zheng, held = lt.basket.reduce((n, b) => n + b.n, 0);
  const todo = todoOf(lt, ctx.lang).map(([k, t]) => `<li class="is-${k}"><i></i>${esc(t)}</li>`).join('');
  return `<ul class="lt-todo">${todo}</ul>`
    + `<button type="button" class="lt-card lt-c-zheng" data-lt-sheet="zheng"><img src="${esc(zhengArt(ctx, 'sit1'))}" alt=""><span><b>${esc(w.zheng)}</b> ${esc(z.stage?.name ?? '')} · ${esc(z.layer)}</span>`
    + `<span class="lt-bar"><i style="width:${Math.min(100, Math.round(100 * (z.next?.into ?? 1) / Math.max(1, z.next?.size ?? 1)))}%"></i></span></button>`
    + bagCardHtml(ctx, lt)
    + `<button type="button" class="lt-card lt-c-basket" data-lt-sheet="basket"><b>${esc(w.basket)}</b> ${held}<span class="lt-minis">${lt.basket.map((b) => miniHtml(ctx, b)).join('')}</span></button>`
    + `<div class="lt-card lt-c-seeds"><b>${esc(w.seeds)}</b> ${lt.seeds.reduce((n, s) => n + s.n, 0)}<span class="lt-minis">${lt.seeds.map((s) => sowHtml(ctx, s)).join('')}</span></div>`
    + bedsHtml(ctx, lt);
}

/* The 灵兽袋's card (Look's `bag`, from the second 灵宠 on — none before): each beast's card picture, and the rules' line that he has it
   (`news`) until a move stamps it said. */
const beastSrc = (ctx, b) => `${ctx.artBase}${b.art ?? ''}`;
function bagCardHtml(ctx, lt) {
  const bag = lt.bag, w = wordsOf(ctx.lang);
  if (!bag) return '';
  const minis = bag.beasts.map((b) => `<img src="${esc(beastSrc(ctx, b))}" alt="${esc(b.name)}" title="${esc(b.name)}">`).join('');
  return `<button type="button" class="lt-card lt-c-bag" data-lt-sheet="bag"><b>${esc(w.bag)}</b> ${bag.beasts.length}<span class="lt-bagminis">${minis}</span>${bag.news ? `<small class="lt-bagnews">${esc(bag.news)}</small>` : ''}</button>`;
}

const sheetHead = (title, w) => `<div class="lt-sh-head"><h3>${esc(title)}</h3>${closeX('zh', 'data-lt-sheet-close', w.close)}</div>`;

/* The seed shelf (Look's `shelf`): every kind his 层 reaches at its price in 灵石, what he holds of it, one tap to buy a seed. Facts only —
   a refusal (too few stones) is the rules' own line, shown as the sheet's note. */
function shelfHtml(ctx, lt) {
  const w = wordsOf(ctx.lang), rows = (lt.shelf ?? []).map((h) => `<div class="lt-row lt-shop">${herbImg(ctx, h)}<span class="lt-rn"><b>${esc(h.name)}</b> ${wxDot(h.wx)} <em>${esc(h.layer ?? '')}</em>${h.held ? ` <small>${esc(w.have(h.held))}</small>` : ''}</span>`
    + `<span class="lt-rb"><button type="button" data-lt-buy="${esc(h.id)}">${esc(w.buy)} · ${esc(w.price(h.price))}</button></span></div>`).join('');
  return `<h4>${esc(w.shelf)} · ${esc(w.price(ctx.look.wealth ?? 0))}</h4><div class="lt-shelf lt-rows">${rows}</div>`;
}

function plantSheet(ctx, lt, ui) {
  const w = wordsOf(ctx.lang);
  const note = ui.sheetNote ? `<p class="lt-note" role="status">${esc(ui.sheetNote)}</p>` : '';
  const rows = lt.seeds.map((s) => `<button type="button" class="lt-seed" data-lt-seed="${esc(stackKey(s))}" data-lt-i="${ui.sheet.i}">${herbImg(ctx, s)}<span><b>${esc(s.name)}</b> ${wxDot(s.wx)} <em>${esc(s.age_name ?? '')}</em></span><span class="lt-n">${esc(w.herbN(s.n))}</span></button>`).join('');
  return `${sheetHead(w.plantTitle, w)}${note}<div class="lt-seeds">${rows || `<p class="lt-empty">${esc(w.noSeed)}</p>`}</div>${shelfHtml(ctx, lt)}`;
}

function basketSheet(ctx, lt, ui) {
  const w = wordsOf(ctx.lang), pot = ui.pot ?? [], potMax = 3;
  const inPot = (s) => pot.filter((k) => k === stackKey(s)).length;
  const rows = lt.basket.map((b) => {
    const left = b.n - inPot(b);
    return `<div class="lt-row" data-lt-stack="${esc(stackKey(b))}">${herbImg(ctx, b)}<span class="lt-rn"><b>${esc(b.name)}</b> ${wxDot(b.wx)} <em>${esc(b.age_name ?? '')}</em> ${esc(w.herbN(b.n))}</span>`
      + `<span class="lt-rb"><button type="button" data-lt-feed="${esc(stackKey(b))}">${esc(w.feedZheng)}${b.exp ? ` +${esc(b.exp)}` : ''}</button>`
      + `<button type="button" data-lt-sell="${esc(stackKey(b))}">${esc(w.sell)} ${esc(b.price ?? '')}</button>`
      + `<button type="button" data-lt-topot="${esc(stackKey(b))}" ${left > 0 && pot.length < potMax ? '' : 'disabled'}>${esc(w.toPot)}</button></span></div>`;
  }).join('');
  const potRow = `<div class="lt-pot"><img src="${esc(fieldArt(ctx, 'fantong-pot'))}" alt=""><span class="lt-potin">${pot.length ? pot.map((k, i) => { const s = lt.basket.find((b) => stackKey(b) === k); return s ? `<button type="button" class="lt-potherb" data-lt-outpot="${i}" title="${esc(w.outPot)}">${herbImg(ctx, s)}</button>` : ''; }).join('') : `<small>${esc(w.potHint)}</small>`}</span>`
    + `<button type="button" class="is-gold" data-lt-fire ${pot.length === potMax ? '' : 'disabled'}>${esc(pot.length === potMax ? w.fire : w.potMissing(potMax - pot.length))}</button></div>`;
  const note = ui.sheetNote ? `<p class="lt-note" role="status">${esc(ui.sheetNote)}</p>` : '';
  return `${sheetHead(w.basket, w)}${note}${potRow}<div class="lt-rows">${rows || `<p class="lt-empty">${esc(w.basketEmpty)}</p>`}</div>`;
}

/* The 狰's verbs, in the order its sheet offers them (rules/lingtian.mjs ACTIONS: `feed` · `pet` · `walk` · `cultivate` · `sleep`). 喂食 opens
   the feed list; the rest go to the rules as they are — a refusal (asleep, not sleepy, stroked enough) is the rules' word, never a time. */
export const ZHENG_ACTS = ['feed', 'pet', 'walk', 'cultivate', 'sleep'];
const moodWord = (w, m) => w.moods[m.n < m.calm - 15 ? 0 : m.n > m.calm + 15 ? 2 : 1];
const statBar = (n, max) => `<span class="lt-bar"><i style="width:${Math.min(100, Math.round(100 * (n ?? 0) / Math.max(1, max ?? 1)))}%"></i></span>`;

/* What it has now, as facts (Look's `zheng` read): 精力 as pips, 心情 and 体魄 as bars (心情 with its word), 亲近 as its count, its 性格 once
   found (natureRow) — never a time. */
function zhengStats(w, z) {
  const e = z.energy ?? { n: 0, max: 0 }, m = z.mood ?? { n: 0, calm: 0, max: 0 }, b = z.body ?? { n: 0, max: 0 };
  const pips = Array.from({ length: e.max }, (_, k) => `<i${k < e.n ? ' class="is-on"' : ''}></i>`).join('');
  return `<div class="lt-zstats"><span>${esc(w.energy)}</span><span class="lt-pips" role="img" aria-label="${esc(`${w.energy} ${e.n}/${e.max}`)}">${pips}</span>`
    + `<span>${esc(w.mood)}</span><span class="lt-zstat">${statBar(m.n, m.max)}<em>${esc(moodWord(w, m))}</em></span>`
    + `<span>${esc(w.body)}</span><span class="lt-zstat">${statBar(b.n, b.max)}</span>`
    + `<span>${esc(w.bond)}</span><span class="lt-zstat"><em>${esc(z.bond ?? 0)}</em></span>${natureRow(w, z)}</div>`;
}
/* Its 性格 once he has found it out (Look's `zheng.nature`, rules/lingtian.mjs decides when) — its name and what it is like, in words;
   nothing before. */
const natureRow = (w, z) => (z.nature ? `<span>${esc(w.nature)}</span><span class="lt-znature"><em>${esc(z.nature.name)}</em> <small>${esc(z.nature.about)}</small></span>` : '');

/* The feed list (喂食): every herb of the basket, its own root's first and marked (`own`), each with the 修为 it gives (`exp`; 心情 when
   none — rules/lingtian.mjs MEALS decides). None in the basket: one line, and the shelf's first herb of its root (艾草 for the 火 狰, 层 1). */
function feedList(ctx, lt, w, z) {
  const rank = (b) => (b.own ? 0 : b.treat ? 1 : 2);
  const feeds = [...(z.feeds ?? lt.basket)].sort((a, b) => rank(a) - rank(b)).map((b) => `<button type="button" class="lt-feedbtn${b.own ? ' is-own' : ''}" data-lt-feed="${esc(stackKey(b))}">${herbImg(ctx, b)}${esc(b.name)} ${wxDot(b.wx)} <em>${esc(b.age_name ?? '')}</em> ${esc(w.herbN(b.n))}<small>${esc(b.exp ? w.feedExp(b.exp) : w.mood)}</small></button>`).join('');
  if (feeds) return `<div class="lt-feeds">${feeds}</div>`;
  const root = ctx.lang === 'en' ? z.root?.el ?? '' : z.root?.wx ?? '', shelf = (lt.shelf ?? []).find((h) => h.wx === z.root?.wx);
  return `<p class="lt-empty">${esc(w.feedNone(root, shelf?.name ?? ''))}</p>`;
}

/* Its skills (灵宠 P2, Look's `zheng.skills`, rules/lingtian.mjs decides each): a learned one with its 熟练, how far to the next, what it does
   now (the card's own words, battle-card.js sayEffect — never a second text), 训练 and 带上/带着; one not learned yet says the 层 it comes
   at. The head counts what it carries against its slots. Facts and labels; nothing about the beast in a sentence of ours. */
/* A standing skill (no 入阵) is worded with its own label first (「舔伤：…」, "Licks wounds: …"): the row names it already, so the label goes. */
function skillWords(ctx, s) {
  const said = sayEffect({ effect: s.effect, keywords: s.keywords }, { lang: ctx.lang });
  return s.keywords?.length ? said : said.replace(/^[^：:]+[：:]\s*/, '').replace(/^[a-z]/, (c) => c.toUpperCase());
}
function skillsHtml(ctx, w, z) {
  const list = z.skills ?? [];
  if (!list.length) return '';
  const rows = list.map((s) => {
    if (!s.learned) return `<li class="lt-skill is-locked"><b>${esc(s.name)}</b><small>${esc(w.learnAt(s.layer))}</small></li>`;
    const need = s.next == null ? null : s.pts + s.next, bar = need ? statBar(s.pts, need) : statBar(1, 1);
    return `<li class="lt-skill${s.carried ? ' is-carried' : ''}"><b>${esc(s.name)}</b><em>${esc(w.lv(s.lv, s.max))}</em>`
      + `<small>${esc(skillWords(ctx, s))}</small>${bar}`
      + `<span class="lt-skacts">${s.lv < s.max ? `<button type="button" data-lt-train="${esc(s.id)}">${esc(w.train)}</button>` : `<span class="lt-topped">${esc(w.topped)}</span>`}`
      + `<button type="button" data-lt-carry="${esc(s.id)}" aria-pressed="${s.carried}"${s.carried ? ' class="is-on"' : ''}>${esc(s.carried ? w.taken : w.take)}</button></span></li>`;
  }).join('');
  return `<h4 class="lt-skhead">${esc(w.skills)} <small>${esc(w.slots((z.carry ?? []).length, z.slots ?? 0))}</small></h4><ul class="lt-skills">${rows}</ul>`;
}

/* 装备 (灵宠 P3 part 4, design-lingchong § 12): its slots as Look's `gear` gives them — the 饰 with what it wears (its lift in words) and 取下,
   else 戴上 when he holds a piece for it (Look's `pieces`) or where they are sold; a slot shut at its realm says its line (法宝: 结丹后可佩法宝).
   戴上 opens the picker (`ui.sheet.gear`): each piece he holds for that slot — a free one, or one another beast wears (picking it moves it: the
   rules' `wear --from`). The rules decide every refusal; the page offers only what Look says. `self`: the beast whose sheet this is. */
const liftWords = (w, lift) => Object.entries(lift ?? {}).filter(([, n]) => n).map(([k, n]) => w.lifts[k]?.(n) ?? '').filter(Boolean).join(' · ');
function gearHtml(ctx, lt, ui, z, self) {
  const w = wordsOf(ctx.lang), slots = z.gear?.slots ?? [];
  if (!slots.length) return '';
  const held = (slot) => (lt.pieces ?? []).filter((p) => p.slot === slot);
  const rows = slots.map((s) => {
    const head = `<span class="lt-gname">${esc(s.name)}</span>`;
    if (!s.open) return `<li class="lt-gslot is-shut">${head}<small>${esc(s.shut ?? '')}</small></li>`;
    if (s.piece) return `<li class="lt-gslot">${head}<span class="lt-gpiece">${herbImg(ctx, s.piece)}<b>${esc(s.piece.name)}</b><small>${esc(liftWords(w, s.piece.lift))}</small></span><button type="button" data-lt-unwear="${esc(s.id)}">${esc(w.unwear)}</button></li>`;
    const can = held(s.id).length > 0;
    return `<li class="lt-gslot">${head}<em>${esc(w.slotEmpty)}</em>${can ? `<button type="button" data-lt-gear="${esc(s.id)}"${ui.sheet.gear === s.id ? ' class="is-on" aria-expanded="true"' : ''}>${esc(w.wear)}</button>` : `<small>${esc(w.gearShop)}</small>`}</li>`;
  }).join('');
  return `<ul class="lt-gear">${rows}</ul>${pickerHtml(ctx, lt, ui, z, self)}`;
}
/* The 戴上 list for one slot (`ui.sheet.gear`): free copies first, then each beast wearing one (not this one; not the piece it wears there). */
function pickerHtml(ctx, lt, ui, z, self) {
  const w = wordsOf(ctx.lang), slot = (z.gear?.slots ?? []).find((s) => s.id === ui.sheet.gear && s.open);
  if (!slot) return '';
  const rows = (lt.pieces ?? []).filter((p) => p.slot === slot.id && p.id !== slot.piece?.id).flatMap((p) => {
    const btn = (from, note) => `<button type="button" class="lt-feedbtn" data-lt-wear="${esc(p.id)}"${from ? ` data-lt-from="${esc(from)}"` : ''}>${herbImg(ctx, p)}${esc(p.name)} <em>${esc(liftWords(w, p.lift))}</em><small>${esc(note)}</small></button>`;
    return [...(p.free > 0 ? [btn(null, w.herbN(p.free))] : []), ...p.on.filter((o) => o.id !== self).map((o) => btn(o.id, w.onBeast(o.name)))];
  }).join('');
  return rows ? `<div class="lt-feeds lt-gpick">${rows}</div>` : '';
}

/* The 狰: its layer and stage, its 灵根, how far to the next, what it has now (zhengStats), and its five verbs; 喂食 opens the feed list
   (`ui.sheet.feed`). The card is drawn by the page's own card face when the rules name one (`zheng.card`, step 8); until then its
   painted cub stands in a frame. */
function zhengSheet(ctx, lt, ui) {
  const w = wordsOf(ctx.lang), z = sheetBeast(lt, ui);
  if (!z) return '';
  // The face as a fight would deal it: its 层 lift and the skills it carries (Look's `zheng.lift`, battle-card.js reads it as the fight does).
  // A beast of the 灵兽袋 has no field card: its own card picture (its creatures.json `art`, Look's `bag.beasts[].art`).
  const id = z.card?.card ?? z.card, own = z.art ? `<img src="${esc(beastSrc(ctx, z))}" alt="">` : `<img src="${esc(zhengArt(ctx, 'card-you'))}" alt="">`;
  const face = (z.card && ctx.cardFace?.(id, z.lift ? { [id]: z.lift } : null)) || `<div class="lt-cardfb">${own}<b>${esc(z.stage?.name ?? z.name ?? '')}</b></div>`;
  const gate = z.gate ? `<button type="button" class="is-gold" data-lt-yaodan>${esc(w.passGate)} · ${esc(w.gate(z.gate.name))}</button>` : '';
  const note = ui.sheetNote ? `<p class="lt-note" role="status">${esc(ui.sheetNote)}</p>` : '';
  const acts = (z.acts ?? ZHENG_ACTS).map((a) => `<button type="button" data-lt-zact="${a}"${a === 'feed' && ui.sheet.feed ? ' class="is-on" aria-expanded="true"' : ''}>${esc(w.zacts[a])}</button>`).join('');
  const state = [w.cap(z.cap?.layer ?? ''), z.tired && w.tired, z.asleep && w.asleep].filter(Boolean).map(esc).join(' · ');
  return `${sheetHead(z.name ?? w.zheng, w)}<div class="lt-zsheet"><div class="lt-zcard">${face}</div><div class="lt-zinfo"><div class="lt-zlayer"><b>${esc(z.layer)}</b> ${esc(z.stage?.name ?? '')}${z.root ? ` ${wxDot(z.root.wx)}` : ''}</div>`
    + `<div class="lt-zexp">${esc(w.exp)} ${z.next ? `${esc(z.next.into)}/${esc(z.next.size)}` : esc(z.exp)}${statBar(z.next?.into ?? 1, z.next?.size ?? 1)}</div>`
    + `<div class="lt-zcap">${state}</div>${zhengStats(w, z)}${gate}</div></div>${note}`
    + `<div class="lt-zacts">${acts}</div>${ui.sheet.feed ? `<h4>${esc(z.id ? `${w.feedIt}${ctx.lang === 'en' ? ' ' : ''}${z.name}` : w.feedZheng)}</h4>${feedList(ctx, lt, w, z)}` : ''}`
    // the 狰's sheet is the first 灵宠's (Look's `zheng`; the bag lists it first): its id for the picker
    + `${gearHtml(ctx, lt, ui, z, z.id ?? lt.bag?.beasts?.[0]?.id ?? null)}${skillsHtml(ctx, w, z)}`;
}

/* Whose sheet is up: a beast of the 灵兽袋 (`ui.sheet.id`, its Look entry), else the 狰 (Look's `zheng`). */
export const sheetBeast = (lt, ui) => (ui.sheet?.id ? lt.bag?.beasts?.find((b) => b.id === ui.sheet.id) ?? null : lt.zheng);

/* The 灵兽袋 (Look's `bag`): every 灵宠, its card picture, 层 and 灵根, whether it is in the field; 照看 opens its sheet, and 放到田里 is
   offered only where the rules say it walks the field and is not there (`walks`, `out`). Facts and labels only. */
function bagSheet(ctx, lt, ui) {
  const w = wordsOf(ctx.lang), bag = lt.bag;
  if (!bag) return '';
  const note = ui.sheetNote ? `<p class="lt-note" role="status">${esc(ui.sheetNote)}</p>` : '';
  const rows = bag.beasts.map((b) => `<div class="lt-row lt-beast"><img class="lt-bpic" src="${esc(beastSrc(ctx, b))}" alt=""><span class="lt-rn"><b>${esc(b.name)}</b> ${b.root ? wxDot(b.root.wx) : ''} <em>${esc(b.layer)}</em>${b.out ? ` <small>${esc(w.inField)}</small>` : ''}${b.asleep ? ` <small>${esc(w.asleep)}</small>` : ''}</span>`
    + `<span class="lt-rb"><button type="button" data-lt-beast="${esc(b.id)}">${esc(w.tend)}</button>${b.walks && !b.out ? `<button type="button" data-lt-out="${esc(b.id)}">${esc(w.goOut)}</button>` : ''}</span></div>`).join('');
  return `${sheetHead(w.bag, w)}${note}${bag.news ? `<p class="lt-note">${esc(bag.news)}</p>` : ''}<div class="lt-rows">${rows}</div>`;
}

/* The breakthrough seal (design-lingchong § 5): the gold seal of his own 大成就 (lingjing.css `.feat`, the markup lingjing.js featNow
   draws), with the 狰's new 境界 — its stage named when that changed too. The controller lays it over the panel once. */
export function riseSealHtml(lang, z, stageNew) {
  const w = wordsOf(lang);
  return `<i class="rays"></i><div class="featbox"><b>${esc(w.rise)}</b><span>${esc(w.riseName(stageNew ? z.stage?.name : '', z.layer))}</span></div>`;
}

const SHEETS = { plant: plantSheet, basket: basketSheet, zheng: zhengSheet, bag: bagSheet };
function sheetHtml(ctx, lt, ui) {
  if (!ui.sheet || !SHEETS[ui.sheet.kind]) return '';
  return `<div class="lt-veil" data-lt-sheet-close></div><section class="lt-sheet" role="dialog" aria-modal="true">${SHEETS[ui.sheet.kind](ctx, lt, ui)}</section>`;
}

/* 昨夜: what the night did in the field, as facts — the herbs that grew, the rules' own lines, the spring's gain — and 银月's
   word under them once she has said it (`ui.her`; hersay.js `lingtian_night`). Never a line of hers written here. */
export function nightHtml(ctx, lt, ui) {
  const n = lt.night, w = wordsOf(ctx.lang);
  if (!ui.night || !n) return '';
  const grew = (n.grew ?? []).map((g) => `<span class="lt-mini">${herbImg(ctx, g.herb)}${esc(g.herb.name)}</span>`).join('');
  const says = (n.says ?? []).map((t) => `<li>${esc(t)}</li>`).join('');
  const her = ui.her ? `<div class="lt-nher"><img src="${esc(fieldArt(ctx, 'yinyue-face'))}" alt=""><p>${esc(ui.her)}</p></div>` : '';
  const sp = n.spring?.gain ? `<div class="lt-nspring"><span>${esc(w.spring2(n.spring.gain))}</span><span class="lt-bar"><i style="width:${Math.round(100 * lt.spring.fill / Math.max(1, lt.spring.cap))}%"></i></span></div>` : '';
  return `<div class="lt-night" role="dialog" aria-modal="true"><div class="lt-ncard">${closeX('zh', 'data-lt-night-go', w.close)}<h3>${esc(w.nightTitle)}</h3>${grew ? `<div class="lt-ngrew"><b>${esc(w.grew)}</b>${grew}</div>` : ''}<ul class="lt-nsays">${says}</ul>${sp}${her}`
    + `<button type="button" class="lt-go" data-lt-night-go data-lt-night-field>${esc(w.nightGo)}</button></div></div>`;
}

/* The same card over the scene he is on (lingtian-page.js `nightPop`, lingjing.js fieldNightPop): nightHtml on a veil of its own.
   Its ✕ and backdrop leave him where he was; its button (data-lt-night-field) opens the field. One card, drawn only by nightHtml. */
export function nightPopHtml(ctx, lt, ui) {
  const card = nightHtml(ctx, lt, { ...ui, night: true });
  return card ? `<div class="lt-npop"><div class="lt" lang="${esc(ctx.lang)}">${card}</div></div>` : '';
}

/* The panel's whole page. The persistent bits (the 狰, the bug round) are laid in by the controller, never drawn here. */
export function fieldHtml(ctx, ui) {
  const lt = ctx.look?.lingtian, w = wordsOf(ctx.lang);
  if (!lt) return '';
  return `<div class="lt${ui.night ? ' is-night' : ''}" lang="${esc(ctx.lang)}"><header class="lt-head"><h2>${esc(lt.name ?? w.title)}</h2><span class="lt-line">${esc(lt.line ?? '')}</span>`
    + `${closeX('zh', 'data-lt-close', w.close)}</header>`
    + `<div class="lt-main"><div class="lt-box">${sceneHtml(ctx, lt, ui)}</div><aside class="lt-side">${sideHtml(ctx, lt)}</aside></div>${sheetHtml(ctx, lt, ui)}${nightHtml(ctx, lt, ui)}</div>`;
}

/* ── The way in: the footer's icon, the map's mark, the header's chip ── */

/* The icon: always there once the story has opened the field, a dot on it while something waits (`work.any`) — never a time. A chip
   like the footer's others (书, 物品): the radish and its word 灵田 — the radish alone was not read as a door (the play bot, 2026-12-15). */
export function fieldChipHtml(look, lang, open = false) {
  const lt = look?.lingtian;
  if (!lt) return '';
  const w = wordsOf(lang), work = Boolean(lt.work?.any), label = work ? w.iconWork : w.icon;
  return `<button type="button" class="bookchip lt-icon${work ? ' has-work' : ''}" data-lt-open aria-expanded="${open ? 'true' : 'false'}" title="${esc(label)}" aria-label="${esc(label)}"><img src="${esc(`../worlds/${look.world?.id ?? 'jiuding'}/art/lingtian/herbs/luobo.webp`)}" alt="">${esc(w.icon)}${work ? '<i class="lt-dot"></i>' : ''}</button>`;
}
/* The 药园's mark on the map and the 去往 list: the field's place (lingtian.json `at`), a small seal of its own. */
export function fieldMarkHtml(look, placeId, lang) {
  const lt = look?.lingtian;
  if (!lt?.at || lt.at !== placeId) return '';
  const w = wordsOf(lang);
  return `<b class="shopmark lt-mark${lt.work?.any ? ' has-work' : ''}" title="${esc(w.here)}">${esc(w.mark)}</b>`;
}
/* The header's chip where he stands at it: a tap opens the field. */
export function fieldHereHtml(look, lang) {
  const lt = look?.lingtian;
  if (!lt?.at || lt.at !== look.place?.id) return '';
  return `<button type="button" class="shophere lt-here" data-lt-open>${esc(wordsOf(lang).here)}${lt.work?.any ? ' ·' : ''}</button>`;
}
