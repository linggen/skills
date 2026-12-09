// rules/look.mjs — The reading: the shelf, the briefs, Look, and what is on the stage.
// Part of the rules engine; rules.mjs is its one door.
import { afterParts, boardStaged, readThrough, sceneBoards } from './parts.mjs';
import { describeDeal } from '../games/drawguess-words.js';
import { gearHint } from './gearhint.mjs';
import { linesLook, linesOf } from './lines.mjs';
import { playGrant, replayShare } from './playpay.mjs';
import { CAST, gameOf } from '../content.mjs';
import { askMinusStage, cultivationBar, stageCards, stageOwns } from '../stage.mjs';
import { poolDeal } from './pool.mjs';
import { canjuDeal } from './canju.mjs';
import { happeningHosted } from './happenings.mjs';
import { waveHosted, waveRow, waveTask } from './forms.mjs';
import { dayKey, fill, genderOf, itemName, lockedOf, periodKey, personOf, pick, rollDay, settleStamina, speedOf, phaseName, realmName, threshold, seedOf, cultivating, layerNo, layerName, stageOf, stageBar } from '../state.mjs';
import { duanCooling, duanOdds } from './breakthrough.mjs';
import { artsBrief, canRefine, refineWith, treasureBrief } from './arms.mjs';
import { askOf, THEN_BORN, THEN_ROAD_RIDDLE, THEN_SECLUSION, THEN_THROW, THEN_VALUE, thenFor } from './ask.mjs';
import { duelLost, fightSetup, heldMark, hpMaxOf, pouchBrief, readOf } from './cards.mjs';
import { doorOffers } from './pouch.mjs';

const hintsOf = (state, game, lang) => { const h = (game.hints ?? []).filter(x => heldMark(state, x.mark)).map(x => pick(x.say, lang)); return h.length ? { hints: h } : {}; };
import { callDue, companionOf, hasCompanion, herAwake, herAway, herCard, herGameNow, questBrief, recalledOf } from './companion.mjs';
import { fightStuck } from './skips.mjs';
import { clone, paysOf, riddleOf, riddleOpen, triedToday } from './core.mjs';
import { staminaBrief } from './daily.mjs';
import { danduBrief } from './dandu.mjs';
import { pangluBrief } from './panglu.mjs';
import { bookOf, breakthroughOf, directorBrief, errandFor, handedHere, itemOf, offersOf, taskOf, waypointOf, workOf } from './errands.mjs';
import { divinationBrief, fateBrief, prng, qianForReader, qianLook } from './fortune.mjs';
import { withoutLocked } from './locks.mjs';
import { chanceBrief } from './road.mjs';
import { julinBrief, seclusionBrief, seclusionHold } from './seclusion.mjs';
import { chapterLook, nodeLook, recapLook } from './story.mjs';
import { knownBrief, liveTale, storyDue, taleBrief } from './tale.mjs';
import { choreGrant, choreHow, isOnce, kaifuBrief, kaifuReady, questDone, todayChores } from './chores.mjs';
import { gongkeBoard, meaningOf } from './gongke.mjs';
import { catchHere, errandAsking, errandWants, hostedHere, lundaoBrief, reopened, stallHere } from './tasks.mjs';
import { haggleBrief } from './aigames.mjs';
import { duiziBrief } from './duizi.mjs';
import { hashOf } from './travel.mjs';
import { visitorGoods, visitorHere, visitorsBrief } from './visiting.mjs';
import { shopsNear } from './shops.mjs';
import { boardsToday, gamesToday } from './rotation.mjs';
import { fightsNear } from './fights.mjs';
import { allPlaces, atScene, doorOf, lockOf, creatureOf, encounterOf, foeOf, ofJuan, passed, placeBrief, placeOf, poolWait, sceneOf, settlePlace } from './world.mjs';
import { rowOf } from './ledger.mjs';
import { building } from './worlds.mjs';
import { chapterLabel, huiOf, sideLine } from './hui.mjs';
import { tongguanLook } from './tongguan.mjs';
import { keptBrief, leaveOf, lightBoard, storyBoard } from './skips.mjs';
import { armSlot } from './wear.mjs';
import { asideLook } from './aside.mjs';
import { trayLook } from './tray.mjs';
import { agendaLook } from './agenda.mjs';
import { capLook, capStory, underCap } from './cap.mjs';
import { entryGate, stageBack, stageBrief, stageGate, stageNow, stagesPaid } from './gates.mjs';
import { practiceHint } from './scrolls.mjs';
import { homeOf } from './home.mjs';
import { owesTell } from './tell.mjs';
import { wordBoardLook } from './wordboard.mjs';
import { mainRoot, rootName } from './roots.mjs';
import { memoriesLook } from './memories.mjs';
import { todayBrief } from './festival.mjs';
import { seasonBrief, storySky, weatherBrief, windBrief } from './weather.mjs';
import { castShown, newHere, portraitOf } from './codex.mjs';
import { withoutSealed } from './sealed.mjs';
import { hotspotsOf, lookHint, seenLog, seenMet, SEEN_KEEP } from './examine.mjs';
import { kaoBrief, kaoHosted } from './kao.mjs';
import { shouchaoHosted, shouchaoRow, shouchaoWait, shouchaoWaiting } from './shouchao.mjs';
import { mijingBrief, mijingHosted, mijingRow } from './mijing.mjs';
import { qiecuoHosted, qiecuoRow, qiecuoWait, qiecuoWaiting } from './qiecuo.mjs';
import { yaoshouBrief, yaoshouWait } from './yaoshou.mjs';
import { dealtOf } from './climb.mjs';
import { dealerOf, seriesDeal } from './series.mjs';

/* The market's shelf: the catalog sold in this province — and, while the
   companion is still to be found, her bell at every market, since the call
   comes wherever the player stands. */
/* 按店进货 (his, 2026-10-05): a place's `shop` may say what its own shop
   sells — `{ name, keeper, goods: [item ids], opens: { done: <scene> } }`, its
   goods only, and nothing until the scene `opens.done` is behind him (邺城's
   豆腐坊 stays shut until the 漳水). `shop: true` (older data, a made world) is
   the province's catalog shelf, by items' `sold`. Either way nothing of a 卷
   not open is on it (world.mjs ofJuan). `where` is the place, or a province. */
const shopOf = place => (place?.has?.shop && typeof place.has.shop === 'object' ? place.has.shop : null);
const shopOpen = (shop, state, content = null) => !shop?.opens?.done || (content ? passed(content, state, shop.opens.done) : (state?.done_scenes ?? []).includes(shop.opens.done));
const shelfOf = (content, where, state = null, now = new Date()) => {
  const place = typeof where === 'string' ? null : where, shop = shopOf(place);
  const province = place ? place.province : where;
  // A visiting shop (rules/visiting.mjs) on its day: its goods and the visit's odd one.
  const visitor = !shop && place && state ? visitorHere(content, state, place, now) : null;
  const goods = ids => ids.map(id => itemOf(content, id)).filter(i => i && ofJuan(content, i, now));
  const sold = visitor ? goods(visitorGoods(visitor, now))
    : shop ? (shopOpen(shop, state, content) ? goods(shop.goods ?? []) : [])
      : content.items.items.filter(i => (i.sold ?? []).includes(province) && ofJuan(content, i, now));
  const c = companionOf(content);
  const searching = c && state && !state.companion?.joined && (state.companion || callDue(content, state)) && !(state.bag[c.bell] > 0);
  return searching && !sold.some(i => i.id === c.bell) ? [...sold, itemOf(content, c.bell)] : sold;
};
const forSale = (content, state, item, where, now = new Date()) => shelfOf(content, where, state, now).some(i => i.id === item.id);

/* A speaker's name in the player's language; Ling narrates, unnamed. A
   person (people.json) or a slot (`ban`, the companion by gender) is named
   as the save makes them. */
const nameOf = (content, who, lang, state = null) => (who === 'ling' ? null
  : pick(CAST[who] ?? creatureOf(content, who)?.name ?? personOf(content, state, who)?.name, lang));
/* Lines as the scene says them. Before the companion is found, her line is
   the narration's `alone` text, or it is not said at all. Once she walks
   with the player it is not here either: it is hers to say, in her own words
   (Hanli, 2026-09-24) — the move hands it to her as `her_beat` (story.mjs). */
const spoken = (content, state, lines) => (lines ?? []).flatMap(l => {
  const c = companionOf(content);
  if (c && l.who === c.id) {
    if (herAwake(state)) return [];
    return l.alone ? [{ who: 'ling', name: null, text: fill(pick(l.alone, state.lang), state) }] : [];
  }
  // A person speaks as themselves — a slot as the one it stands for.
  const person = personOf(content, state, l.who);
  return [{ who: person?.id ?? l.who, name: nameOf(content, l.who, state.lang, state), text: fill(pick(l.text, state.lang), state, content) }];
});

/* Has the story named this person yet (live, 2026-10-15: 瞿老's face stood in 00-gate's header while the
   book still called him 「扫地的老头」)? `true` once a scene passed says the name; `'here'` when only this
   scene's opening does, `'told'` when only a passage it tells later (an exit's) does — the page shows the face
   once the passage on show has reached the name (cards.js people); `false`
   while no scene has. A name the book never writes in this language is no reason to hide a face: `true`. */
const WORDS_OF = new WeakMap();
// `own`: the scene's passage and lines, told as it opens; else everything it tells, its exits' passages too.
function sceneWords(content, sc, lang, own = false) {
  let byKey = WORDS_OF.get(content);
  if (!byKey) WORDS_OF.set(content, byKey = new Map());
  const key = `${sc.id}|${lang}|${own ? 'own' : 'all'}`;
  if (!byKey.has(key)) {
    const said = (v) => (v == null ? '' : typeof v === 'string' ? v : pick(v, lang) ?? '');
    const opening = [sc.story, ...(sc.lines ?? []).map(l => l.text)];
    const later = [...afterParts(sc), ...(sc.exits ?? []).flatMap(e => [e.story, ...(e.beat ?? []).map(l => l.text)])];
    byKey.set(key, (own ? opening : [...opening, ...later]).map(said).join('\n'));
  }
  return byKey.get(key);
}
function bookWords(content, lang) {
  let byKey = WORDS_OF.get(content);
  if (!byKey) WORDS_OF.set(content, byKey = new Map());
  const key = `*|${lang}`;
  if (!byKey.has(key)) byKey.set(key, Object.values(content.chapters ?? {}).flatMap(ch => Object.values(ch.scenes ?? {})).map(sc => sceneWords(content, sc, lang)).join('\n'));
  return byKey.get(key);
}
function namedYet(content, state, scene, name) {
  if (!name || !content?.chapters || !bookWords(content, state.lang).includes(name)) return true;
  const byId = (id) => Object.values(content.chapters).map(c => c.scenes?.[id]).find(Boolean);
  if ((state.done_scenes ?? []).some(id => id !== scene.id && byId(id) && sceneWords(content, byId(id), state.lang).includes(name))) return true;
  // Named in this scene's opening: 'here'; only in what it tells later (an exit's passage): 'told' — the face
  // waits for that passage (live: 瞿老 is named in 00-hall's 生辰 passage, not before).
  if (sceneWords(content, scene, state.lang, true).includes(name)) return 'here';
  return sceneWords(content, scene, state.lang).includes(name) ? 'told' : false;
}

/* The people a scene brings on — its lines' speakers and its exits' — each
   with the voice Ling writes them in, and the portrait the page draws. */
function peopleIn(content, state, scene) {
  // Who the scene names (`people`, a 连环画 beat: its story is told in the chat,
  // so its speakers are listed, not found in lines), then whoever speaks.
  const whos = [...(scene.people ?? []), ...[...(scene.lines ?? []), ...scene.exits.flatMap(e => e.beat ?? [])].map(l => l.who)];
  const seen = new Map();
  for (const who of whos) {
    const p = personOf(content, state, who);
    if (p && !seen.has(p.id)) seen.set(p.id, { id: p.id, name: pick(p.name, state.lang), role: fill(pick(p.role, state.lang), state, content), voice: pick(p.voice, state.lang), art: portraitOf(content, state, p.id, p.art), named: namedYet(content, state, scene, pick(p.name, state.lang)) });
  }
  // Before she walks with the player she is the story's (the little fox, the
  // girl at dawn): her face in the form the scene names. After, she stands on
  // the stage herself.
  const form = scene.her && !hasCompanion(state) ? companionOf(content)?.forms?.[scene.her] : null;
  // The 图鉴 decides her picture too: none until a good one is painted (a name card).
  if (form) seen.set(companionOf(content).id, { id: companionOf(content).id, name: pick(form.name, state.lang), role: pick(form.role, state.lang), art: portraitOf(content, state, companionOf(content).id, form.art) });
  return [...seen.values()];
}

/* A beat on the stage as a text card (his, 2026-09-29: 「不用小人书的方式了」 —
   a story moment is never illustrated): the place, two to four lines of
   caption, and the scene's own choices under it — the plain exits; a name, a
   birthday, a fight or a board has its own card. Pictures are the 图鉴's. */
function panelOf(content, state, scene, buttons) {
  if (!scene.panel) return null;
  const say = pair => fill(pick(pair, state.lang), state, content);
  // A scene's fight with the book's own words for it (站着，不跪 · 只躲，不还手) is a
  // choice first: its words stand under the card, and the fight comes up once
  // chosen (2026-10-01: 冰夷's trial stood on arrival, before he chose to stand).
  const called = e => gameOf(e)?.kind === 'duel' && Boolean(e.label);
  const own = e => e.value || e.born || (gameOf(e) && !called(e)) || e.breakthrough;
  // A staying choice already made (看碑背) is not offered again: its passage was told.
  // A choice the scene turned down (`snub`) stays, greyed: tried, and seen to fail.
  const marked = e => Boolean(e.mark) && (state.marks ?? []).includes(e.mark);
  const done = e => e.stay && !e.snub && marked(e);
  const taps = buttons.map(id => scene.exits.find(e => e.id === id)).filter(e => e && !own(e) && !done(e))
    .map(e => ({ id: e.id, label: say(e.label), ...(called(e) ? { duel: gameOf(e).id } : {}), ...(e.snub && marked(e) ? { spent: true } : {}) }));
  // A painted picture for the beat, when the world has one: it fills the stage behind the dialogue box.
  return { place: say(scene.place), ...(scene.panel.art ? { art: scene.panel.art } : {}), caption: (scene.panel.caption?.[state.lang] ?? scene.panel.caption?.zh ?? []).map(l => fill(l, state, content)), taps: quietOne(scene, taps), ...(invites(state, taps) ? { invite: true } : {}),
    // `ask`: the book's line that puts the choice (Hanli 10-28 at the 秘境 door: 「交, 不交没前言, 突然出现, 看不懂意思」) — over the choices always.
    ...(scene.panel.ask ? { ask: fill(scene.panel.ask[state.lang] ?? scene.panel.ask.zh, state, content) } : {}) };
}

/* Only a real decision is a row of buttons (his, 2026-09-29: tapping on felt
   like turning pages). A scene with one plain way on is a transition: its one
   tap is `quiet` — the page draws a small link, not a button. The link keeps
   the choice's own words (请巫祝婆婆先去报信, 能。, 今日到此——大比，明日):
   live 2026-10-01 they all read 「接着 ›」 and the book's decisions vanished.
   Only an exit with no words of its own is a bare 「接着」. */
const quietOne = (scene, taps) => (taps.length === 1 && !taps[0].spent
  ? [{ ...taps[0], quiet: taps[0].label ? 'label' : 'on' }] : taps);

/* 「也可以直接说你想怎么做」 — now and then, not on every scene: a real
   decision (two ways or more), on every INVITE_EVERY-th scene played. */
const INVITE_EVERY = 3;
const invites = (state, taps) => taps.filter(t => !t.spent).length >= 2 && (state.done_scenes ?? []).length % INVITE_EVERY === 0;

/* 关键剧情锁图 as Look tells it: the beat, its title, why the map waits (the
   beat's own `say`) and since when (the save's `lock`). The page greys every
   walk with `say`; Ling has it for 「为什么走不了」. Not in a sealed beat: its
   rooms are walked (`sealed`). */
function lockLook(content, state, lang) {
  const beat = lockOf(content, state);
  if (!beat) return null;
  const say = pick(beat.say ?? { zh: '先把眼前的事做完。', en: 'Finish what is before you first.' }, lang);
  return { beat: beat.id, title: pick(beat.title, lang), say, ...(state.lock?.beat === beat.id ? { since: state.lock.since } : {}) };
}

/* The things this player has named, id → the name the page shows. */
function namedOf(content, state, lang) {
  const named = Object.fromEntries((content.items?.items ?? []).filter(i => i.named && state[i.named]).map(i => [i.id, itemName(i, state, lang)]));
  return Object.keys(named).length ? { named } : {};
}

/* 恩仇簿 as Look tells it: who, 恩 · 仇 · 诺, what, the player's own words,
   when — oldest first, in the player's language. The page draws every entry;
   `here` marks what Ling is handed (forLing): the people present, and every
   promise still open (哇时刻 5 — so the words come back when they do). */
function ledgerOf(content, state, now = new Date()) {
  const present = presentOf(content, state, now);
  return (state.ledger ?? []).map(e => ({
    ...rowOf(content, state, e), ...(e.day ? { day: e.day } : {}), ...(e.by ? { by: e.by } : {}),
    here: present.has(e.who) || (e.kind === '诺' && e.kept == null),
  }));
}

/* Who stands here: the scene's people, the companion at the player's side,
   the beast of the place. */
function presentOf(content, state, now) {
  const ids = new Set(atScene(content, state) ? peopleIn(content, state, sceneOf(content, state)).map(p => p.id) : []);
  if (hasCompanion(state)) ids.add(companionOf(content).id);
  const beast = !atScene(content, state) ? encounterOf(content, state, now)?.creature?.id : null;
  if (beast) ids.add(beast);
  return ids;
}

/* A made world is read by its map: its scenes stand at places, so their
   cards end with the province's map, as its places' do. */
const withMap = (content, show) => (content.world.made && !show.some(c => c.card === 'map') ? [...show, { card: 'map' }] : show);

/* The scene's own sky (its `weather`, `season`, `wind`, the 回's season), or null off a scene. */
const skyHere = (content, state) => {
  const scene = atScene(content, state) ? sceneOf(content, state) : null;
  return scene ? storySky(scene, huiOf(content, scene.hui)) : null;
};

function sceneBrief(content, state, now = new Date()) {
  const scene = sceneOf(content, state);
  if (!scene) return null;
  const ctxNow = now;
  const lang = state.lang, say = pair => fill(pick(pair, lang), state, content);
  // A choice a thread sets up (`needs.quest`: 孙二狗's charm before the 大比)
  // is not offered until the thread is done — the story never set it up.
  // A choice that waits on a clue (`needs.seen`, rules/examine.mjs) is not offered until it is found.
  const setUp = id => {
    const exit = scene.exits.find(e => e.id === id), needs = exit?.needs, marks = state.marks ?? [];
    // A step the story set down first (`needs.mark`) waits for it; a step taken once (`once`, its mark held) is done.
    if (needs?.mark && !marks.includes(needs.mark)) return false;
    if (needs?.no_mark && marks.includes(needs.no_mark)) return false;
    if (exit?.once && exit.mark && marks.includes(exit.mark)) return false;
    return (!needs?.quest || Boolean(state.quests?.[needs.quest]?.done_at)) && (!needs?.seen || seenMet(state, scene.id, needs.seen));
  };
  const buttons = (scene.buttons ?? []).filter(setUp);
  const people = peopleIn(content, state, scene);
  const panel = panelOf(content, state, scene, buttons);
  // 图鉴: who and what this scene brings on for the first time (codex.mjs) — the page shows their cards.
  const meet = newHere(content, state, scene);
  const looks = hotspotsOf(content, state, scene), hint = lookHint(content, state, scene);
  // A line beside the book's own (a 今 interlude, rules/hui.mjs sideLine): the page lays the modern stage
  // (`scape`: 体育场, 球场, 古籍部 …) and keeps the 古's strip off; Ling tells it as 沈芒's (guide `tell`).
  const line = sideLine(content, scene);
  return {
    id: scene.id,
    // …and its games (`games`, the scene's own boards): the only boards its stage holds (stage.mjs).
    ...(line ? { line, ...(scene.scape ? { scape: scene.scape } : {}), ...(scene.offers?.tasks?.length ? { games: scene.offers.tasks } : {}) } : {}),
    place: say(scene.place),
    // The stage's place painting finds its spot by the zh name, whatever the language (placeart.js).
    ...(scene.place?.zh ? { spot: scene.place.zh } : {}),
    // The book tells this scene on the stage (its caption under the place, its
    // passage in the box): Ling never narrates its setup (rules/ask.mjs).
    ...(scene.story ? { stage_tells: true } : {}),
    setup: say(scene.setup),
    cast: castShown(state, scene).filter(id => id !== companionOf(content)?.id || hasCompanion(state)).map(id => ({ id, name: nameOf(content, id, lang) })),
    show: withMap(content, scene.show ?? []),
    // Read through its boards (rules/parts.mjs): the boards the reading has not reached yet — the stage's boardWaits holds them.
    ...(readThrough(scene) ? { held: sceneBoards(scene).filter(id => !boardStaged(state, scene, id)) } : {}),
    lines: spoken(content, state, scene.lines),
    ...(people.length ? { people } : {}),
    ...(panel ? { panel } : {}),
    ...(meet.length ? { meet } : {}),
    // 看 — what may be looked at here; a finding only once found (rules/examine.mjs).
    ...(looks.length ? { look: looks } : {}),
    ...(hint ? { look_hint: hint } : {}),
    buttons: buttons.map(id => ({ id, label: say(scene.exits.find(e => e.id === id).label) })),
    exits: scene.exits.map(e => exitBrief(content, state, e, buttons.includes(e.id), ctxNow, scene)),
  };
}

/* The fight as the scene draws it: the creature at the player's own realm —
   its numbers, its lean and the turns it takes — the player's roots and
   arms, and today's fight if one is open or done. */
/* Why this fight is fought — the most specific reason that holds: a 传闻's
   finale, an errand that asks for the beast, a road beast, its haunt; a
   spine scene's duel is fought for its chapter (redesign-v2 § 五). */
const STAKE = {
  tale: { zh: (t) => `传闻 · ${t} · 终局`, en: (t) => `Rumor · ${t} · Finale` },
  errand: { zh: (t) => `差事 · ${t}`, en: (t) => `Errand · ${t}` },
  road: { zh: (p) => `路上 · ${p}`, en: (p) => `On the road · ${p}` },
  // Only the place: the fight's header already says 降妖 (2026-09-25).
  haunt: { zh: (p) => p, en: (p) => p },
};
const staked = (kind, lang, what) => (what ? (STAKE[kind][lang] ?? STAKE[kind].zh)(what) : null);

/* Today's rumor ends on this beast: its finale link, else null. */
function taleFinaleOf(state, creature) {
  const t = liveTale(state), link = t?.chain?.[t.n];
  return link?.end && link.game === 'duel' && link.creature === creature ? { tale: t, link } : null;
}

function stakeOf(content, state, game) {
  const lang = state.lang;
  // A scene's fight is fought for the story: its 回 (卷一 · 沉鼎 · 第N回, the book's number, rules/hui.mjs).
  if (!game.id.startsWith('haunt:')) return chapterLabel(content, state, content.chapters?.[state.chapter], lang);
  const finale = taleFinaleOf(state, game.creature);
  if (finale) return staked('tale', lang, finale.tale.title);
  const errand = errandFor(content, state, game.creature);
  if (errand) return staked('errand', lang, pick(errand.title, lang));
  const place = placeOf(content, state.place);
  return staked(place?.has?.creature === game.creature || game.hunt ? 'haunt' : 'road', lang, pick(place?.name, lang));
}

/* What the beast says: its own lines from its heritage (creatures.json
   `says`), or — a rumor's finale — the lines Ling wrote with the tale. The
   stage shows them; Ling does not say them again. `won` is the player's win. */
function saysOf(content, state, game) {
  const lang = state.lang, own = creatureOf(content, game.creature)?.says ?? {};
  const boss = game.id.startsWith('haunt:') ? taleFinaleOf(state, game.creature)?.link.boss ?? {} : {};
  const line = k => boss[k] ?? pick(own[k], lang) ?? null;
  const says = { foe: line('open'), won: line('won'), lost: line('lost') };
  return Object.values(says).some(Boolean) ? says : null;
}

/* The fight is kept open and its door takes it up where it stood — the same test as tasks.mjs duel's `resuming`. */
const keptHere = (state, game, today, now) => state.fight?.game === game.id && today?.day === dayKey(now) && today?.outcome === 'open';

function duelBrief(content, state, game, now, { door = false } = {}) {
  const creature = creatureOf(content, game.creature);
  // A pool's fight is kept by the place (world.mjs huntKey): only one open now is today's; a settled one drew the next beast.
  const lang = state.lang, today = state.duels?.[game.hunt ? `hunt:${game.hunt}` : game.quest ? game.id : game.creature];
  // A trial fight (`retry`) lost or run dry is simply open again.
  const open = today?.day === dayKey(now) && !(game.retry && ['lost', 'withdrew'].includes(today.outcome)) && (!game.hunt || today.outcome === 'open') ? today : null;
  const setup = fightSetup(content, state, foeOf(content, game), now, game.id, game.deal, readOf(state, game));
  return {
    id: game.id,
    creature: {
      id: creature.id, name: pick(creature.name, lang),
      ...(lang === 'zh' && creature.pinyin ? { pinyin: creature.pinyin } : {}),
      root: creature.root, root_name: pick(content.traits.elements[creature.root], lang),
      lean: creature.lean, art: creature.art ?? null, about: pick(creature.about, lang),
      ...(creature.elite ? { elite: true } : {}),
      // A fight that is no 降妖 names itself (冰夷's dragons: 冰夷之试).
      ...(creature.title ? { title: pick(creature.title, lang) } : {}),
      // A 试 says how it is passed (creatures.json `trial.goal`), on the card at the door.
      // The scene's own weighing of it speaks first (world.mjs foeOf: 秦雁 on the 崖顶).
      ...((game.foe?.trial?.goal ?? creature.trial?.goal) ? { goal: pick(game.foe?.trial?.goal ?? creature.trial.goal, lang) } : {}),
      // What the story taught him for this fight (`hints: [{mark, say}]` on the exit's game — 古六's 相克
      // 五句 before the 大比's bouts, 阿禾's 底册): the line, once its mark is held.
      ...hintsOf(state, game, lang),
      // A person met in a bout (the 大比's three), not a beast: the page titles it 比试.
      // Its gender, when people.json says, for the words said of the foe (他/她, battle-card.js boutWords).
      // A person with no people.json row yet (卢方, 邹青松) is one by its own `gender`.
      ...personBrief(content, state, creature),
    },
    // Everything the fight is given at the door, and nothing else.
    // A pool's beast with its pool's deck (world.mjs foeOf); a scene's, its own.
    setup,
    ...(duelLost(state, creature.id) ? { lost: duelLost(state, creature.id) } : {}),
    ...(setup.lend ? { lend: { ...setup.lend, names: setup.lend.cards.map(id => pick(content.cards.cards.find(c => c.id === id)?.name, lang) ?? id) } } : {}),

    today: open ? { outcome: open.outcome } : null,
    // A story fight (`retry`) lost or run dry today is not over: the story waits on its win, and 出手 is open again at
    // once — never shut for the day as a haunt's or a pool's beast (Hanli 11-04: 「力竭遁走了. 主界面还可以再打, 是故意设计的吗?」).
    // The card says so (battle-card.js `againSay`), and Ling reads it here: it did not get away, the beat is still his.
    ...(game.retry && today?.day === dayKey(now) && ['lost', 'withdrew'].includes(today.outcome) ? { again: { outcome: today.outcome, story_open: true } } : {}),
    // A fight kept open (留, a reload, the phone popped): the door takes it up where it stood — the same test as the door's
    // own `resuming` (tasks.mjs duel) — so the card says 回到这一战, not 出 手 (Hanli 11-06). One kept on another day is no
    // longer resumed: the door begins it fresh, and the card says so.
    ...(keptHere(state, game, today, now) ? { kept: { moves: state.fight.picks?.length ?? 0 } } : {}),
    stake: stakeOf(content, state, game),
    // A story fight weighed with a thing worn that he lacks but owns (rules/gearhint.mjs): where it is, for the card and 银月.
    ...(gearHint(content, state, game) ? { gear_hint: gearHint(content, state, game) } : {}),
    // 丹囊 at the door: the pills he may carry in, and his last pick. A kept fight takes up the pills it began with (tasks.mjs
    // duel ignores `pills` when resuming), so its card shows no picker that would do nothing (gate 11-07, 019/043/068).
    ...(!keptHere(state, game, today, now) && pouchBrief(content, state) ? { pouch: pouchBrief(content, state) } : {}),
    // The lines only at the door, where the page opens the fight — Look stays lean.
    ...(door ? { says: saysOf(content, state, game) } : {}),
  };
}

/* The names a value exit offers this player: `draw` of its pool, seeded by
   when the save began — a reload shows the same ones, another player others,
   and none is ever the default (his, 2026-09-28: 不要默认给青玄). */
function drawnOffers(state, exit) {
  const pool = [...(exit.value.offers ?? [])], rand = prng(hashOf(`${state.created ?? ''}|${exit.id}|offers`));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, exit.value.draw ?? pool.length);
}

function exitBrief(content, state, exit, button, ctxNow = new Date(), scene = sceneOf(content, state)) {
  const brief = { id: exit.id, means: exit.means, button };
  if (exit.needs) brief.needs = exit.needs;
  // A way the 回's stage quest holds (rules/gates.mjs): drawn shut, with the gate and his 修为 toward it — never a live
  // button that refuses (Hanli 10-27: 「两个按钮都不能点…感觉卡住了」).
  const gate = scene ? stageGate(content, state, scene.id, exit.id) ?? entryGate(content, state, exit) : null;
  if (gate) brief.stage = stageBrief(content, state, gate);
  if (exit.breakthrough) brief.breakthrough = breakthroughOf(content, state, ctxNow);
  if (exit.key) {
    const key = riddleOf(state, scene, exit, ctxNow);
    const riddle = content.riddles[state.lang].riddles[key], tried = triedToday(state, scene, exit, key, ctxNow);
    // A scene's riddle never shuts (core.mjs resolve), and may be left from the first moment (`stuck`, Hanli 11-03: 「不需要卡住」).
    const stuck = true;
    Object.assign(brief, { riddle: riddle.q, ...(tried.length ? { hint: riddle.hint } : {}), choices: riddle.choices, tried, ...(stuck ? { stuck } : {}), ...(riddleOpen(state, scene, exit, key, ctxNow) ? { waiting: true } : {}) });
  }
  const game = gameOf(exit);
  if (game) {
    Object.assign(brief, { game, won: Boolean(state.wins?.[game.id]) });
    if (game.kind === 'duel') {
      const today = state.duels?.[game.creature];
      brief.withdrawn = !game.retry && today?.day === dayKey(ctxNow) && today.outcome === 'lost';
      brief.duel = duelBrief(content, state, game, ctxNow);
      // A story fight may be left from the first moment (rules/skips.mjs fightStuck).
      if (fightStuck(content, state, game)) brief.stuck = true;
    }
  }
  if (exit.value) brief.value = { field: exit.value.field, max_chars: exit.value.max_chars, label: fill(pick(exit.label, state.lang), state), ...(exit.value.gender ? { gender: true } : {}), offers: drawnOffers(state, exit).map(o => ({ label: pick(o, state.lang), value: o.zh })) };
  // 生辰 → 灵根: asked on the page's card; a save that holds its roots keeps them.
  if (exit.born) brief.born = { label: fill(pick(exit.label, state.lang), state), kept: Boolean(state.traits?.length) };
  return brief;
}


/* A board's title: the task's own — or, opened for an errand, the game's name and the errand's
   (「华容道 · 码柴」, not 「华容道 · 走出秘境」: the title is the errand's, 2026-10-15 play-test). */
function boardTitle(content, state, id, task, forErrand) {
  const own = pick(task.title, state.lang);
  const q = forErrand ? errandAsking(content, state, id, state.place) : null;
  if (!q?.title) return own;
  return `${own.split(' · ')[0]} · ${pick(q.title, state.lang)}`;
}

function doorLook(content, state) {
  const d = doorOf(content, state);
  if (!d) return {};
  const q = stageNow(content, state);
  return { door: { place: { id: d.place.id, name: pick(d.place.name, state.lang) }, ...(d.label ? { label: pick(d.label, state.lang) } : {}),
    here: state.place === d.place.id, ...(q ? { step: q.step, met: Boolean(q.met) } : {}) } };
}

function tasksBrief(content, state, ctx) {
  const lang = state.lang;
  // The boards before him: the story's (a scene offers them), and a game an
  // errand in the book asks for — reopened, or hosted here. None is a daily
  // chore (redesign-v2 § 四). A task done once on an earlier day is history,
  // not today's (his "what is this task for today?", 2026-09-16).
  const today = dayKey(ctx.now);
  // A board an errand wants stands offered, whatever it was: the errand pays.
  // Today's boards here (rules/rotation.mjs: the fixed and the day's of its pool), and a pooled one a wall tag in the book names here.
  const here = placeOf(content, state.place);
  const hosted = Object.fromEntries([...new Set([...gamesToday(content, here, ctx.now), ...(here?.has?.games_pool?.from ?? [])])]
    .filter(id => hostedHere(content, state, id, ctx.now) || stallHere(content, state, id, ctx.now))
    // A place's game open as practice (no errand wants it, rules/playpay.mjs): in the tray, never standing on the stage by itself.
    .map(id => [id, { status: 'offered', ...(stallHere(content, state, id, ctx.now) || errandWants(content, state, id, state.place) ? {} : { practice: true }) }]));
  // The board a beast here is caught with (狰's 守夜), until it is caught.
  const cid = placeOf(content, state.place)?.has?.creature, katch = cid ? creatureOf(content, cid)?.catch : null;
  if (katch && catchHere(content, state, katch)) hosted[katch] = { status: 'offered' };
  // 本王考考你 (rules/kao.mjs) while she is awake, its rounds a day.
  Object.assign(hosted, kaoHosted(content, state, ctx.now));
  // 兽潮 (rules/shouchao.mjs): 守墙关's next night at 沉鼎观, out of its cooldown.
  Object.assign(hosted, shouchaoHosted(content, state, ctx.now));
  // 秘境探险 (rules/mijing.mjs): the board of the run's room he stands in.
  Object.assign(hosted, mijingHosted(content, state));
  // 切磋 (rules/qiecuo.mjs): the day's bout at 沉鼎观, out of its cooldown.
  Object.assign(hosted, qiecuoHosted(content, state, ctx.now));
  // 观里的事 (rules/happenings.mjs): the game the happening lit where he stands deals now, as practice.
  for (const [id, t] of Object.entries(happeningHosted(content, state, ctx.now))) if (!hosted[id]) hosted[id] = t;
  // 妖兽出没's fight as a wave (rules/forms.mjs): its board, while the batch's beast here comes as one.
  Object.assign(hosted, waveHosted(content, state, ctx.now));
  // A kept board taken up again where it was kept (rules/skips.mjs playKept `taken`): it stands there as practice until played.
  for (const [id, t] of Object.entries(state.tasks ?? {})) if (t?.taken && t.taken === state.place && t.status !== 'done' && !hosted[id]) hosted[id] = { status: 'offered', practice: true };
  const again = new Set([...(content.tasks?.tasks ?? []).map(t => t.id).filter(id => reopened(content, state, id, ctx.now)), ...Object.keys(hosted)]);
  const held = Object.fromEntries([...again].map(id => [id, { status: 'offered' }]));
  const hereScene = sceneOf(content, state);
  const hereShows = new Set((hereScene?.show ?? []).filter(c => c.card === 'board').map(c => c.id));
  const tasks = Object.entries({ ...state.tasks, ...held, ...hosted })
    // …and a board the scene he stands in shows, done (won or left) on an earlier day: still the
    // scene's, so the stage knows it is over and never deals it fresh (a skip, then a night at the scene).
    .filter(([id, t]) => t.status !== 'done' || (t.done_at ? dayKey(new Date(t.done_at)) === today : false) || hereShows.has(id) || shouchaoWaiting(content, state, id, ctx.now) || qiecuoWaiting(content, state, id, ctx.now))
    // A board whose row is gone (told again: the 调息 cut, 2026-10-20) stays in the save, done, for the record — never drawn.
    .filter(([id]) => taskOf(content, id))
    // …nor a kept board taken up elsewhere (rules/skips.mjs playKept `taken`): it stands where it was kept, as practice
    // (above) — never as the story's own board on another place's tray (Hanli 11-05: 象棋 on 后山's tray as 主线, won twice).
    .filter(([id, t]) => !(t?.taken && t.status !== 'done' && t.taken !== state.place && !hosted[id] && !held[id]))
    // …nor a board cut from the story since (`cut`) and only offered: let go (state.mjs fitWorld) — never drawn meanwhile.
    .filter(([id, t]) => !(taskOf(content, id).cut && t.status !== 'done' && !hosted[id] && !held[id]))
    // One board at a time, at its line (rules/parts.mjs boardStaged, Hanli 11-04): in a scene read through its boards, a
    // board waits for the one before it and for the reading to reach it — hidden till then, on every reader.
    .filter(([id]) => hosted[id] || held[id] || boardStaged(state, hereScene, id))
    .map(([id, t]) => {
      const task = taskOf(content, id);
      // The deal: the task's own (and its game's levels) 兽潮's night (or 切磋's bout) and a 秘境探险 room's level laid over it — one deal.
      const own = dealOf(content, task, state, ctx.now);
      const sc = task.shouchao ? shouchaoRow(content, state, ctx.now) : task.qiecuo ? qiecuoRow(content, state, ctx.now) : waveTask(content)?.id === id ? waveRow(content, state, ctx.now, lang) : {}, mj = task.mijing ? mijingRow(content, state, id) : {};
      const deal = own.deal || sc.deal || mj.deal ? { deal: { ...own.deal, ...sc.deal, ...mj.deal } } : {};
      const seclusionHeld = task.kind === 'board' ? seclusionHold(state, 'task', { action: 'play', id }) : null;
      return {
        ...(seclusionHeld ? { held: true, held_say: seclusionHeld.result.say } : {}),
        id, title: boardTitle(content, state, id, task, again.has(id)), kind: task.kind, status: t.status,
        won: Boolean(state.wins?.[id]),
        // The most stars he has had on it (喂饼's corners), out of the task's `stars`.
        ...(task.stars ? { stars: state.stars?.[id] ?? 0, stars_of: task.stars } : {}),
        // A board left (「算了，往下走」) is over for the story and paid nothing (rules/skips.mjs).
        paid: t.status === 'done' && !t.skipped, ...(t.skipped ? { skipped: true } : {}), ...(t.replay ? { replay: true } : {}), period: t.period ?? task.period ?? null, // done = paid, once or per period
        ...(again.has(id) && !hosted[id]?.practice ? { for_errand: true } : {}),
        done_at: t.done_at ?? null,
        // what it asks and what it pays, so Ling can tell the practice. A board's level is its deal's — a story board's own, a
        // game's series' by his realm (rules/series.mjs) — never a realm number of its own.
        ...(task.game ? { game: task.game } : {}),
        // The board's own words and deal where the task has them (二试's 洛书 is no 秘境 seal).
        ...(task.how ? { how: pick(task.how, lang) } : {}), ...(task.needs === 'her' ? { her: true } : {}),
        // Another way to play the same beat where the device can (`alt`: 古六's 讲堂 as 结印 where a camera is) — the
        // page chooses (caps.js); the rules only hand it on, its words in the reader's tongue.
        ...(task.alt ? { alt: task.alt.map(a => altOf(a, lang)) } : {}),
        ...(task.game && task.done_line ? { done_line: pick(task.done_line, lang) } : {}),
        ...(hosted[id] ? { hosted: true, ...(hosted[id].practice ? { practice: true } : {}) } : {}),
        // A board he opened by choice may be put down at any moment (收手, rules/skips.mjs leaveOf); the story's own may not.
        ...(task.kind === 'board' && leaveOf(content, state, id) ? { leave: true } : {}),
        // 留'd (收着的棋局, rules/skips.mjs keepBoard): waits on the list, never standing on the stage by itself (stage.mjs).
        ...((state.kept ?? []).some(e => e.task === id) ? { kept: true } : {}),
        // A light offer (本王考考你): stands only on an empty stage, or while a round is under way (stage.mjs).
        ...(lightBoard(task) ? { light: true, ...kaoBrief(content, state, ctx.now) } : {}),
        // All boards carry the same saved decline; stage.mjs decides which light offers it holds back.
        ...(state.declined_boards?.day === today && state.declined_boards[id] ? { declined: true } : {}),
        // 兽潮: tonight's night — a hand-made row of 守墙关, else one a 主力 塔防 kit made — its kit (`game`), title and deal (rules/shouchao.mjs).
        ...sc,
        ...mj, ...deal,
        asks: task.kind === 'board' && (!task.game || task.game === 'lianliankan') ? (lang === 'zh' ? '在炉前把八味灵草两两配齐' : 'Pair the eight spirit herbs on the furnace board') : task.game ? pick(task.title, lang) : null,
        // reopened for an errand, the errand pays — not the task again
        // A practice board shows what its next play lands (rules/playpay.mjs): 修为 and 灵石, the replay's share counted.
        // Played today already (a practice board): the tray rests it till tomorrow (Hanli, 2026-10-27: 「左下角还是有刚玩完的拼图任务」).
        ...(hosted[id]?.practice && state.plays?.day === dayKey(ctx.now) && (state.plays.ids?.[id] ?? 0) > 0 ? { played_today: state.plays.ids[id] } : {}),
        // …and what its next play pays of the full (`share`: .5, .1 — the page's 「今日已玩 · 只给一成」, before he plays it).
        ...(hosted[id]?.practice && replayShare(content, state, id, ctx.now) < 1 ? { share: replayShare(content, state, id, ctx.now) } : {}),
        pays: hosted[id]?.practice ? paysOf(content, state, ctx.now, playGrant(content, state, id, task, ctx.now)) : again.has(id) ? null : task.grant ? paysOf(content, state, ctx.now, task.grant)?.progress ?? null : null, gives: !again.has(id) && task.gives?.bag ? pick(itemOf(content, task.gives.bag)?.name, lang) : null,
      };
    });
  // Today's 人间功课 only — the fixed ones and the day's pick — and a 开府
  // milestone done but unpaid; the rest of every app's menu never reaches
  // Ling (chores.mjs). 开府 rides as one compact line.
  // Before a story gate: no chores, no 开府, and a board pays no 修为 (state.mjs lockedOf).
  const shut = lockedOf(content, state);
  const menu = ctx.quests ?? [];
  const chores = shut.includes('chores') ? [] : todayChores(state, menu, ctx.now, content), ready = shut.includes('kaifu') ? [] : kaifuReady(state, menu, ctx.now, content);
  const quests = [...chores, ...ready].map(q => ({
    id: q.id, app: q.app, title: pick(q.title, lang), how: choreHow(q, lang), device: q.device ?? null,
    done: questDone(q, ctx.now), paid: state.chores[q.id]?.period === periodKey(q.period, ctx.now),
    done_at: questDone(q, ctx.now) ? q.done_at : null, // when its app saw it done — the scene says so
    period: q.period, reward: q.reward ?? null, stamina: q.stamina ?? null,
    // What lands (2026-10-15: the workout 修为, the pick and 开府 灵石), so Ling tells the practice right.
    pays: isOnce(q) ? { ...paysOf(content, state, ctx.now, choreGrant(content, q, state, ctx.now)), stamina: choreGrant(content, q, state, ctx.now).stamina } : paysOf(content, state, ctx.now, choreGrant(content, q, state, ctx.now)),
    // What it means in the book (rules/gongke.mjs): its kind's in-world name, and the facts for her.
    ...(meaningOf(content, q) ? { kind: q.kind, means: pick(meaningOf(content, q).name, lang), means_about: pick(meaningOf(content, q).about, lang) } : {}),
  }));
  // The 人间功课 board (drawn on the 事 book's chore rows): today's chores as facts, from 入门 on — never before the gate.
  const gongke = shut.includes('chores') ? null : gongkeBoard(content, state, chores, ctx.now, lang, questDone);
  const kaifu = shut.includes('kaifu') ? null : kaifuBrief(state, menu, ctx.now, lang, content);
  // Each shown 一次 row's pay — 灵石 and 体力, what the hand-in lands — so the card says it before it is done.
  const paysOfRow = (k) => { const q = menu.find(x => x.id === k.id), g = q && choreGrant(content, q, state, ctx.now); return g ? { ...paysOf(content, state, ctx.now, g), stamina: g.stamina } : null; };
  for (const k of [...(kaifu?.rows ?? []), ...(kaifu?.next ? [kaifu.next] : [])]) k.pays = paysOfRow(k);
  if (shut.includes('cultivation')) for (const t of tasks) t.pays = null;
  return { tasks, quests, ...(kaifu ? { kaifu } : {}), ...(gongke ? { gongke } : {}) };
}

/* The world's words for the harness's ids, in the player's language — the
   only names Ling, the cards and the lines ever use. */
function wordsOf(content, lang) {
  const words = Object.fromEntries(Object.entries(content.dictionary.words).map(([id, w]) => [id, pick(w, lang)]));
  return {
    ...words,
    tiers: content.ladder.tiers.map(t => pick(t.name, lang)),
    provinces: Object.values(content.dictionary.provinces).map(p => pick(p, lang)),
  };
}

/* A foe who is a person, not a beast: a people.json row (`person`), or its own
   `gender` when it has no row yet — so the fight never says 它退入雾中 of 卢方. */
function personBrief(content, state, creature) {
  if (!creature.person && !creature.gender) return {};
  const gender = (creature.person && personOf(content, state, creature.person)?.gender) || creature.gender;
  return { person: true, ...(gender ? { gender } : {}) };
}

/* A board's other way to be played, as Look hands it to the page (caps.js chooses): its needs, game and deal as
   written, its title and how in the reader's tongue. */
const altOf = (a, lang) => ({
  needs: a.needs, ...(a.demo ? { demo: true } : {}), game: a.game, ...(a.deal ? { deal: a.deal } : {}),
  ...(a.title ? { title: pick(a.title, lang) } : {}), ...(a.how ? { how: pick(a.how, lang) } : {}),
});

/* What a board is dealt: the task's own `deal`, and a small game's levels from the registry
   (games.json, 2026-10-16 — 喂饼's 割绳子 levels live there once, for the beat and the 游戏厅), its
   paintings (`art`, or the row it names). A row whose levels mark some `story` deals the story only
   those; the 游戏厅 keeps all. (A throw is a level of 砸寨 named by the task's `deal.lv`, 2026-10-20: its
   throws are the book's there, the card law kept in the level itself — no tray of cards dealt.) */
/* Look's `boards`: the board dealt on the plate he stands on (rotation.mjs plateDealt — one until it is played), by its short name. */
function boardsLook(content, state, now) {
  const here = placeOf(content, state.place), plate = here?.plate?.id;
  if (!plate) return {};
  const ids = allPlaces(content).filter(p => p.plate?.id === plate).map(p => p.id);
  const rows = boardsToday(content, ids, now, state).map(r => ({ id: r.id, games: r.games.map(g => ({ id: g, name: String(pick(taskOf(content, g)?.title, state.lang) ?? g).split(' · ')[0] })) }));
  return rows.length ? { boards: rows } : {};
}

function dealOf(content, task, state, now) {
  // A game with a row a level (气走经脉, 10-19: every `qimai` row is one level) deals the row that names this task —
  // never another task's own level (华容道's 人堆, 2026-10-26, is 00-gate's alone): else a ladder row's.
  const games = content.games?.games ?? [], row = task.game ? games.find(g => g.id === task.game && g.task === task.id) ?? games.find(g => g.id === task.game && g.levels && !g.task) ?? games.find(g => g.id === task.game) : null;
  // …and a game whose table holds story or realm levels (守炉) deals only those: the 游戏厅's ladder is never a board's.
  const off = l => l.story || l.realm;
  const levels = row?.levels?.some(off) ? row.levels.filter(off) : row?.levels;
  // A content pool (`deal.pool`, 周衡's 灯谜): the seed and his wins so far, for the board to deal the next (rules/pool.mjs poolDeal);
  // a place's endgame board (象棋残局): the puzzle of the depth its series deals him, one he has not solved (rules/canju.mjs).
  const own = { ...dealtOf(content, state, task, now), ...poolDeal(state, task), ...canjuDeal(content, state, task, now) };
  if (!task.deal && !task.climb && !levels && !dealerOf(content, task)) return {};
  const art = typeof row?.art === 'string' ? games.find(g => g.id === row.art)?.art : row?.art;
  // A thing a 割藤 deal hangs on the vines, named in both languages (拾遗's 灵芝): the reader's.
  const item = task.deal?.item?.zh ? { item: { ...(task.deal.item.id ? { id: task.deal.item.id } : {}), name: pick(task.deal.item, state.lang) } } : {};
  // A level's lines a mark lends (格斗's 大比 bouts: 阿禾's 底册, the 相克 he learned in 古六 — `hints: [{ mark, say }]`): only
  // those whose mark he holds, in his tongue; the board reads them on its lead card.
  const marks = new Set(state.marks ?? []), held = m => [m].flat().some(x => marks.has(x));
  const hints = (levels?.[0]?.hints ?? []).filter(h => held(h.mark)).map(h => pick(h.say, state.lang));
  // A place's board of a game's series (山门's 轻身, 巡山送信): the one level the series deals him (rules/series.mjs).
  const series = seriesDeal(content, state, task, now);
  const deal = { ...own, ...item, ...(series ?? (levels ? { levels } : {})), ...(hints.length ? { hints } : {}), ...(art ? { art } : {}), ...(row?.words ? { words: row.words } : {}) };
  if (task.game !== 'drawguess') return { deal };
  const source = games.find(g => g.id === 'drawguess' && g.data?.words)?.data ?? {};
  return { deal: describeDeal({ words: source.words, sets: source.sets, ...deal }, content.creatures?.creatures) };
}

/* The 段 of a realm shown in 段, as the strip draws it (stage.mjs duanOf): `realm` its name, `duan` the 段 — `id`, `name`,
   `at` the 层's place in it (1–3), `marks` its three 层's thresholds — and, on the 段's last 层 below the realm's last 段,
   `trial`: the 段 trial's chance into the next (rules/breakthrough.mjs), `again_at` while a failed one cools. `layer` the
   层 for the tooltip (「第四层」). Nothing for a realm that names its 层 (练气). */
function tierStages(content, state, lang, now) {
  const g = stageOf(content, state.tier, state.step, lang);
  if (!g) return {};
  const tier = content.ladder.tiers.find(t => t.id === state.tier);
  // Only where the door is his to try: past the 回's cap (古九's 三层) no die is thrown, so none is promised.
  const odds = g.at === g.per && !g.last && underCap(content, state, state.tier, state.step + 1) ? duanOdds(content, state, now, state.tier, state.step + 1) : null;
  const cooling = odds ? duanCooling(state, now) : null;
  const trial = odds ? { to: odds.to.name, chance: odds.chance, ...(cooling ? { again_at: cooling } : {}) } : null;
  return {
    realm: pick(tier.name, lang), layer: layerName(content, state.tier, state.step, lang),
    duan: { id: g.id, name: g.name, at: g.at, bar: stageBar(content, state), marks: tier.thresholds.slice(g.first, g.first + g.per), ...(trial ? { trial } : {}) },
  };
}

/* A tray board's row says what its next play pays of the full (`share`, rules/playpay.mjs replayShare): played today, the
   card says 「今日已玩 · 只给一成」 before he plays it (Hanli 11-05: 象棋 won a third time for +1 修为 · +1 灵石, unsaid). */
const shareRow = (content, state, r, now) => {
  if (r.kind !== 'board' || !r.task) return r;
  const share = replayShare(content, state, r.task, now);
  return share < 1 ? { ...r, share } : r;
};

export function look(state, content, ctx) {
  const lang = state.lang;
  state = clone(state);
  settleStamina(content, state, ctx.now);
  settlePlace(content, state, ctx.now);
  rollDay(state, ctx.now);
  const traits = state.traits && {
    ids: state.traits,
    elements: state.traits.map(e => pick(content.traits.elements[e], lang)),
    name: rootName(content, state, lang),
    ...(state.traits.length === 5 && mainRoot(state) ? { main: mainRoot(state) } : {}),
    speed: speedOf(content, state),
  };
  const way = waypointOf(content, state, ctx), cap = capLook(content, state, lang), story = cap && capStory(content, state, way);
  const capped = cap && { ...cap, ...(story ? { story } : {}) };
  const brief = {
    ok: true, lang, name: state.name, gender: genderOf(state), seed: seedOf(state), ...(state.run ? { run: state.run, ...(state.run_by ? { run_by: state.run_by } : {}) } : {}),
    // What the story has marked (a choice it will remember), and the beasts whose first sight has played.
    ...(state.marks?.length ? { marks: state.marks } : {}),
    ...(state.appeared?.length ? { appeared: state.appeared } : {}),
    // 新: cards gained and not yet played (cards.mjs gainCard) — the page plays the 得牌 reveal for each one it has not seen.
    ...(state.cards_new?.length ? { cards_new: state.cards_new } : {}),
    // 所得: what the last story step put in his hands (core.mjs resolve `gained`), named — the page shows each thing big
    // when its count `n` is new to it.
    ...(state.gained ? { gained: gainedBrief(content, state) } : {}),
    // 恩仇簿: every debt the story has written down, good and bad.
    ...(state.ledger?.length ? { ledger: ledgerOf(content, state, ctx.now) } : {}),
    // The day's 功课 from the scroll in the bag (《吐纳经》, rules/scrolls.mjs).
    ...(practiceHint(content, state) ? { practice_hint: practiceHint(content, state) } : {}),
    world: worldBrief(content, lang),
    ...building(content),
    // `bar`: the header's 修为 bar stands once 修为 counts — from 一层, the 小周天 (零层 has none; state.mjs cultivating).
    // `step`: the 层 as the book names it (state.mjs layerNo) — 练气一层 is 1 now that 练气 counts from 零层.
    // A realm shown in 段 (筑基 and above, Hanli approved 2026-11-02) adds `realm`, `duan` and `layer` (tierStages): the strip's
    // 「筑基 · 中成」 over three segments (stage.mjs duanOf); 练气 has none and reads as it did.
    // `hp`: his 气血 at full here (cards.mjs hpMaxOf, P of his level — batch 3): the breakthrough seal reads its rise off it.
    tier: { id: state.tier, step: layerNo(content, state.tier, state.step), name: realmName(content, state, lang), phase: phaseName(content, state.tier, state.step, lang), bar: cultivating(content, state), hp: hpMaxOf(state, content), ...tierStages(content, state, lang, ctx.now) },
    progress: state.progress, next: cultivating(content, state) ? threshold(content, state) : null, wealth: state.wealth,
    // Each other line's own 修为 (rules/lines.mjs, Hanli 2026-10-27): its hero, its realm and bar, as `tier` · `progress` ·
    // `next` are the 古's — the top bar on a 今 scene reads 「沈芒 新生一层 · 修为 x/y」 from it (stage.mjs barOf).
    ...(linesOf(content).length ? { lines: linesLook(content, state, lang) } : {}),
    // Filled to the 回's cap (rules/cap.mjs): the full bar and the world's line under it — a wait, not a fault.
    // …and where the story goes on past it (`story`, Hanli 11-03: the way on is the story, never more sitting).
    ...(capped ? { capped } : {}),
    traits,
    bag: Object.entries(state.bag).map(([id, n]) => ({ id, name: itemName(itemOf(content, id), state, lang) ?? id, n })),
    // Things the player named (小铜炉 · 饭桶): the 图鉴 card's title reads it.
    ...namedOf(content, state, lang),
    wear: state.wear ?? {},
    arts: artsBrief(content, state),
    treasure: treasureBrief(content, state),
    // At 结丹 with none bound: what a binding would take, held now.
    ...(state.treasure || !canRefine(content, state) ? {} : { can_refine: true, refine_with: refineWith(content, state) }),
    // A fight open on the scene: while this is here Ling advances nothing.
    ...(state.fight ? { fight: { open: true, game: state.fight.game, creature: pick(creatureOf(content, state.fight.creature)?.name, state.lang) } } : {}),
    cast: state.cast.map(id => ({ id, name: pick(creatureOf(content, id).name, lang) })),
    // The chapter (its intro while just begun), the ending once reached (story.mjs).
    ...chapterLook(content, state),
    // 通关: a 卷 played to its last page — the card's words and the run — and the 游戏厅, his once any 卷 is cleared (rules/tongguan.mjs).
    ...tongguanLook(content, state, ctx.now),
    // A key beat running: the map is shut until its last scene (world.mjs beatOf, the save's `lock`).
    ...(lockLook(content, state, lang) ? { lock: lockLook(content, state, lang) } : {}),
    scene: atScene(content, state) ? sceneBrief(content, state, ctx.now) : null,
    // The book's passages owed to the stage's dialogue box: the page draws them (`tell`, rules/tell.mjs).
    ...(owesTell(content, state) ? { tell_owed: true } : {}),
    // 所见 — what was looked at, the newest scenes, and what was passed by (rules/examine.mjs).
    ...(state.looked?.length ? { seen: seenLog(content, state, SEEN_KEEP) } : {}),
    waypoint: way,
    // Inside a 秘境探险 run the roads wait outside (rules/mijing.mjs mijingHold): the map's rooms are the only ways.
    place: state.mijing?.run ? { ...placeBrief(content, state, ctx.now), roads: [] } : placeBrief(content, state, ctx.now),
    director: directorBrief(content, state, ctx),
    companion: hasCompanion(state) ? { id: companionOf(content).id, name: nameOf(content, companionOf(content).id, lang), joined: state.companion.joined, ...(state.companion.asleep && !herGameNow(state, ctx.now) ? { asleep: true } : {}), ...(state.companion.asleep && herGameNow(state, ctx.now) ? { out_for: state.her_game.task } : {}), ...(herAway(content, state) ? { away: herAway(content, state) } : {}), recalled: recalledOf(content, state), card: herCard(content, state) } : null,
    // 银月的记忆 (rules/memories.mjs): the ones unlocked, and what Ling may say of them — never one still locked.
    ...(memoriesLook(content, state) ? { memories: memoriesLook(content, state) } : {}),
    quest: questBrief(content, state, ctx.now),
    // 差事: what is in hand, and what may be taken where he stands.
    book: bookOf(content, state, lang, ctx),
    ...(lundaoBrief(content, state, ctx.now) ? { lundao: lundaoBrief(content, state, ctx.now) } : {}),
    // AI mini-games (rules/aigames.mjs): facts only — never the animal, the floor or the case's truth.
    ...(haggleBrief(content, state, ctx.now) ? { haggle: haggleBrief(content, state, ctx.now) } : {}),
    // 对对子 (rules/duizi.mjs): the teacher here, the rungs, today's round — never the classic 下联 before it is graded.
    ...(duiziBrief(content, state, ctx.now) ? { duizi: duiziBrief(content, state, ctx.now) } : {}),
    // 今日棋局 (rules/rotation.mjs): each place of his plate whose boards turn with the day, with today's — the plate's tags.
    ...(boardsLook(content, state, ctx.now)),
    // A 对话 board's word game open on the stage (rules/wordboard.mjs): its face, the hints shown, the rule — never its answer untold.
    ...wordBoardLook(state, ctx.now),
    // 所得: errands that handed themselves in here, until he walks on.
    ...(handedHere(content, state).length ? { handed: handedHere(content, state) } : {}),
    // 机缘: where, and how long it lasts — the page counts it down.
    ...(chanceBrief(content, state, ctx.now) ? { chance: chanceBrief(content, state, ctx.now) } : {}),
    // Where an errand may be taken, when the book has room — so 「what now」 has an answer.
    ...(workOf(content, state, ctx) ? { work: workOf(content, state, ctx) } : {}),
    // 阶段任务 (rules/gates.mjs): the layer the 回's next stage waits on, and his 修为 toward it — the 事 book's row.
    // Short of it, where 修为 is earned — even standing at the scene that waits (the 事 row's go).
    ...((q => (q ? { stage_quest: q.met ? q : { ...q, work: workOf(content, state, ctx, { anywhere: true, cultivate: true }) } } : {}))(stageNow(content, state))),
    // 秘境石门 (world.mjs doorOf): the story at a sealed instance's entry, he not yet in — the door's place, the instance,
    // and the stage quest that opens it (Hanli 10-27 at 渡口: 「上面显示剧情是秘境里, 对吧」). Facts; the page words it.
    ...doorLook(content, state),
    // Handed in, this 回 (the book's 已交); and those settled by themselves on a load, a day long (gates.mjs settleStages).
    ...(stagesPaid(content, state).length ? { stages_paid: stagesPaid(content, state) } : {}),
    ...(stageBack(content, state, ctx.now) ? { stage_back: stageBack(content, state, ctx.now) } : {}),
    // A visiting shop in season (rules/visiting.mjs): where, today or in n days, in its own line.
    ...(visitorsBrief(content, state, ctx.now).length ? { visitors: visitorsBrief(content, state, ctx.now) } : {}),
    // 铺子 (rules/shops.mjs): every open shop he can walk to, its kind and how many roads away — the map's marks, 去往, 「有铺子」.
    ...((shops => (shops.length ? { shops } : {}))(shopsNear(content, state, ctx.now))),
    // 斗 (rules/fights.mjs): every place he can walk to where a beast stands now, with its door's setup — the map's marks, graded by the page.
    ...((fights => (fights.length ? { fights } : {}))(fightsNear(content, state, ctx.now))),
    ...(offersOf(content, state, lang, ctx.now).length ? { offers: offersOf(content, state, lang, ctx.now) } : {}),
    // 今日传闻 (tale.mjs): the step open now and its people; `story_due` when nothing story-like happened for a while.
    ...taleLook(content, state, ctx),
    // 收着的棋局 (rules/skips.mjs keepBoard): the boards he kept for later — title, where, when; never offered by themselves.
    ...((state.kept ?? []).length ? { kept: keptBrief(content, state, (id) => pick(placeOf(content, id)?.name, lang) ?? null) } : {}),
    // 秘境探险 (rules/mijing.mjs): inside a run its map and room; at the door the 重 and the 秘境令; after, what it paid.
    ...(mijingBrief(content, state, ctx.now) ? { mijing: mijingBrief(content, state, ctx.now) } : {}),
    // Every cooldown he waits out, one shape: { id, title, shut, wait_min } — the page draws each as one waiting row.
    ...(waitsOf(content, state, ctx.now).length ? { waits: waitsOf(content, state, ctx.now) } : {}),
    // 妖兽出没 (rules/yaoshou.mjs): the batch up at 后山 · 上山路 (how many left), or how long until the next.
    ...(yaoshouBrief(content, state, ctx.now) ? { yaoshou: yaoshouBrief(content, state, ctx.now) } : {}),
    ended: state.ended, story: state.story,
    // 前情提要 while owed, and the last story node while fresh (story.mjs).
    ...recapLook(content, state), ...nodeLook(state, ctx.now),
    divination: divinationBrief(content, state, ctx.now),
    // 问签 (fortune.mjs): the day's 黄历, the asks, 连签 and the 签谱's size — before the draw too.
    // 替人求签's kept friends are the page's alone (问签 v2): Ling and 银月 read the 签筒 without them.
    ...(qianLook(content, state, ctx.now) ? { qian: qianForReader(qianLook(content, state, ctx.now), ctx.reader) } : {}),
    fate: fateBrief(content, state),
    stamina: staminaBrief(content, state, ctx.now),
    // Time away counted as 闭关 for 体力 (state.mjs awayFit): told once — the page's Look takes it off the save (rules.mjs).
    ...(state.away ? { away: state.away } : {}),
    ...(danduBrief(content, state) ? { dandu: danduBrief(content, state) } : {}),
    // 储物袋满了 (rules/pouch.mjs): what came while the pouch was full, waiting at the door for his choice — swap, take, let go.
    ...(doorOffers(content, state).length ? { full_offer: doorOffers(content, state) } : {}),
    // 旁炉 (rules/panglu.mjs): at the 丹房's side furnace once it is his — the herbs he can put in, today's batches left.
    ...(pangluBrief(content, state, ctx.now) ? { panglu: pangluBrief(content, state, ctx.now) } : {}),
    // 闭关 running: the hours in and what 出关 would grow now (rules/seclusion.mjs).
    ...(state.seclusion ? { seclusion: seclusionBrief(content, state, ctx.now) } : {}),
    // 聚灵阵 (rules/seclusion.mjs, on with balance.json julin.on): what the 闭关 card draws its choice from — facts only.
    ...(!state.seclusion && content.balance?.julin?.on ? { julin: julinBrief(content, state, ctx.now) } : {}),
    made: { at: state.made?.at ?? null, scenes: Object.keys(state.made?.scenes ?? {}) },
    words: wordsOf(content, lang),
    // 节日 · 节气 (rules/festival.mjs): the player's real day, reckoned on the device.
    today: todayBrief(content, state, ctx, { day: ctx.day }),
    // 天气 (rules/weather.mjs): the scene's own sky where the book names one, else
    // the engine's weather sense at the player's city, else 蒙山's seasons.
    weather: weatherBrief(state, ctx, skyHere(content, state)),
    // 季节 · 风: the same rule — the book's, else the place's, else a default (rules/weather.mjs).
    season: seasonBrief(ctx, skyHere(content, state)),
    wind: windBrief(ctx, skyHere(content, state)),
    ...tasksBrief(content, state, ctx),
  };
  // Before a story gate Look carries nothing it keeps shut, and `locked` names it (rules/locks.mjs).
  // Inside a sealed instance the world outside is frozen and kept out (rules/sealed.mjs).
  const kept = withoutSealed(content, state, withoutLocked(content, state, brief));
  // 先放一放 (rules/aside.mjs): what may be played while the book is set aside, from this same reading.
  const aside = asideLook(content, state, kept, ctx.now);
  // 手边的棋局 (rules/tray.mjs): every game beside the story open now, and the cooldowns back within hours — from this same reading.
  const tray = trayLook(content, state, kept, ctx, aside?.aside?.offers ?? []);
  // 主页 (rules/home.mjs): the gate's bar, the one thing to do next, what waits — from this same reading.
  const home = homeOf(content, state, { ...kept, ...aside }, ctx.now);
  // 事 (rules/agenda.mjs): ONE ordered list — 主线 · 目标 · 其他 — the tray its head, the 事 view all of it.
  const agenda = agendaLook(content, state, { ...kept, ...aside }, tray.rows, tray.hour);
  const moveHeld = seclusionHold(state, 'move', {});
  const view = { ...kept, ...aside, ...(moveHeld ? { seclusion_move_hold: moveHeld.result.say } : {}), cultivation_bar: cultivationBar(kept), ...(tray.rows.length ? { tray: tray.rows.map(r => shareRow(content, state, r, ctx.now)) } : {}), ...(agenda.length ? { agenda } : {}), ...(tray.hour ? { tray_hour: tray.hour } : {}), ...(home ? { home } : {}) };
  // The stage is read off this very Look — its `home` and `tray` too, as every verb's own stage is (onStage with no
  // brief) and as the page reads it. Read off `kept` alone, Look's stage never saw `home.next`, and 本王考考你 stood
  // over the 主页's next act and 卷一's 通关 (Hanli 2026-12-09: 「未序的剧情读完, 又蹦出来这个之前关掉的小游戏」).
  return { ...onStage(content, state, ctx, {}, view), ...view };
}

/* 传闻 as Look carries it: the tale, the people met in finished ones, and a nudge. */
function taleLook(content, state, ctx) {
  const tale = taleBrief(content, state, ctx.now), known = knownBrief(content, state), due = storyDue(content, state, ctx);
  return { tale, ...(known.length ? { known } : {}), ...(due ? { story_due: true, story_why: due.why } : {}) };
}

/* The stage and the question, decided together and never twice (his law,
   2026-09-18: a widget may stand in the chat or on the stage, both sides are
   told, and only one of them shows it).

   `stage` is what Ling can SEE standing there — short strings, `kind` or
   `kind:id`, because her context is not a place to put a card list in (his
   「don't blow ling's context up」). She needs nothing more: the question she
   is handed has already had the stage's own actions taken out of it, so she
   cannot offer one by accident, and the page draws the same list from the same
   reading. */
function onStage(content, state, ctx, result = {}, brief = null) {
  const view = brief ?? look(state, content, ctx);
  const cards = stageCards(view, { focus: shownHere(content, state, view), fight: Boolean(state.fight) });
  const ask = askMinusStage(askOf(content, state, ctx, result), stageOwns(view, cards));
  const naming = cards.some(c => c.card === 'value') ? THEN_VALUE : cards.some(c => c.card === 'born') ? THEN_BORN : '';
  // Only a cauldron ready to throw; shut after a failure, the card only waits.
  const throwing = cards.some(c => c.card === 'breakthrough' && view.scene?.exits?.find(e => e.id === c.id)?.breakthrough?.ready) ? THEN_THROW : '';
  // In 闭关 the world holds (rules/seclusion.mjs): that is the whole answer — he is in it, and the time left.
  if (view.seclusion?.running) return { then: THEN_SECLUSION, ask: null, stage: cards };
  // A traveller's riddle the page just revealed (`[scene] arrived`): the traveller asks, in Ling's line; the card answers.
  const m = view.place?.meet, riddling = m?.kind === 'riddle' && !m.veiled && ARRIVED.test(String(ctx.said ?? '')) ? THEN_ROAD_RIDDLE : '';
  // 月下之约 answered on the quest card (the page's Ring): she was found just now — the moment is Ling's to tell, once.
  const her = companionOf(content), found = her && FOUND.test(String(ctx.said ?? '')) && state.companion?.joined === dayKey(ctx.now)
    ? { found: { id: her.id, name: nameOf(content, her.id, state.lang), beat: spoken(content, state, her.join) } } : {};
  return { then: (found.found ? THEN_FOUND : '') + riddling + thenFor(result, ask) + naming + throwing, ask, stage: cards, ...found };
}
const ARRIVED = /^\[scene\] arrived\b/;
const FOUND = /^\[scene\] found\b/;
/* Her riddle answered on the card: the page rang, the rules joined her (rules/worlds.mjs ring). */
const THEN_FOUND = 'She was found just now — the player answered her riddle on the quest card, by the water, and the page rang the bell (`found`). Show nothing; narrate `found.beat` in the world. Her first words are hers and arrive by themselves — never write a line for her. Never call Ring. ';

/* What Ling last showed, while she is still in the place she showed it — else
   the cards this scene or place was authored with, so a creature is pictured
   even when she forgets to Show it. Walking away clears the stage by itself. */
function shownHere(content, state, view) {
  if (state.shown?.length && state.shown_at === stageAt(content, state)) {
    // A shelf Ling showed is the shelf as it is NOW — a list kept in the save
    // missed every ware added since (seen 2026-09-23: 回春丹 and 望气术 absent
    // from 彭城's card on his save while the shelf itself held them).
    const live = (view.place?.show ?? []).find(c => c.card === 'item');
    return live ? state.shown.map(c => (c.card === 'item' ? live : c)) : state.shown;
  }
  return view.scene?.show ?? view.place?.show ?? [];
}

/* Where the stage stands: the scene being played, else the place. One
   expression, read by the Show that writes it and the Look that reads it —
   two spellings of this is how the cards went missing the first time. */
const stageAt = (content, state) => (atScene(content, state) ? sceneOf(content, state).id : state.place ? `place:${state.place}` : null);

/* The world card as Look tells it — and where its files are, relative to
   the skill, so the page finds a made world's art beside a shipped one's. */
function worldBrief(content, lang) {
  const w = content.world;
  return {
    id: w.id, title: pick(w.title, lang), style: pick(w.style, lang), premise: pick(w.premise, lang) ?? null,
    made: Boolean(w.made), base: w.base ?? null, dir: w.made ? `data/worlds/${w.id}` : `worlds/${w.id}`,
    ...(w.made ? { map: w.map ?? null } : {}),
    ...(w.atlas ? { atlas: { file: w.atlas.file, aspect: w.atlas.aspect, provinces: w.atlas.provinces } } : {}),
  };
}

export { dealOf, duelBrief, forSale, shopOf, shopOpen, ledgerOf, nameOf, onStage, sceneBrief, shelfOf, shownHere, spoken, stageAt, tasksBrief, withMap, wordsOf };

/* The cooldowns he waits out now, in one shape (cards.js waitRowHtml): 兽潮's (rules/shouchao.mjs), a pool at rest where he
   stands (world.mjs), 妖兽出没's between its batches (rules/yaoshou.mjs). Each its own line in the world's words. */
function waitsOf(content, state, now) {
  return [shouchaoWait(content, state, now), qiecuoWait(content, state, now), yaoshouWait(content, state, now), poolWait(content, state, now)].filter(Boolean);
}

/* The last story step's 所得 as the page shows it: each thing's name, picture, kind and small print. */
function gainedBrief(content, state) {
  const g = state.gained, lang = state.lang;
  const items = (g.items ?? []).map(({ id, n }) => {
    const it = content.items.items.find(i => i.id === id);
    // A thing to wear says where it goes (`slot`) and what it does (`effect`): the page shows it first, its 戴上 at hand.
    const slot = armSlot(it) ?? (it?.effect?.wear ? (it.slot ?? 'pendant') : null);
    return { id, n, name: itemName(it, state, lang) ?? id, kind: it?.kind ?? null, art: it?.art ?? null, hint: pick(it?.hint, lang) ?? null, ...(slot ? { slot, effect: it.effect ?? null } : {}) };
  });
  return { n: g.n, scene: g.scene ?? null, items, ...(g.wealth ? { wealth: g.wealth } : {}), ...(g.progress ? { progress: g.progress } : {}), ...(g.earlier ? { earlier: g.earlier } : {}), ...(g.converted ? { converted: { ...g.converted, say: pick(content.ladder.caps?.convert, lang) ?? null } } : {}) };
}
