// battle-hand.js — what the room's script must know of the phone's hand (battle.css § The phone's hand).
//
// The phone's hand is a row of cards about a field card's size, in ONE line, with no rule text on them (Hanli 2026-12-17,
// on a duel in the store shot: 「手里的牌和桌面上的大小可以一样吗, 不要差这么多」; it was a turning wheel, one card at ~45% of the
// room, since 2026-11-05). A tap on one raises it big with its words and 出牌 (battle-card.js peekHtml; kapai.js onTap). The
// CSS alone says which room is a phone's — `--small-hand: 1` on the dock's hand — so the layout and the tap never decide it twice:
// `compact()` reads that one flag.
//
// Also here: the 丹囊 in the action row folds to 「丹 ×N」 when its pills do not fit there; the chip opens the tray.

export function wireHand(host) {
  // Outside a page (the rules' own tests mount the room on a bare host) there is nothing to measure.
  const paged = typeof globalThis.getComputedStyle === 'function' && typeof host?.querySelector === 'function';
  let foldOpen = false;
  const handOf = () => host.querySelector('.bdock > .bhand');
  const isCompact = () => { const hand = paged ? handOf() : null; return !!hand && getComputedStyle(hand).getPropertyValue('--small-hand').trim() === '1'; };

  // The tray folds to its chip when the row cannot hold it.
  function fold() {
    const acts = host.querySelector('.bside.you .bacts');
    const pouch = acts?.querySelector(':scope > .bpouch');
    if (!pouch) return;
    acts.classList.remove('fold');
    if (getComputedStyle(pouch).display === 'none') return;
    const tray = pouch.querySelector(':scope > .dn-tray');
    if (acts.scrollWidth > acts.clientWidth + 1 || (tray && tray.scrollWidth > pouch.clientWidth + 1)) acts.classList.add('fold');
    // A pill lifted (回春丹 asking 给谁) keeps it open: the lifted pill stays in sight.
    pouch.classList.toggle('open', (foldOpen || !!pouch.querySelector('.dn-pill.held')) && acts.classList.contains('fold'));
  }

  function onClick(e) {
    const chip = e.target.closest?.('.dn-fold');
    if (!chip || !host.contains(chip)) return;
    foldOpen = !foldOpen;
    e.stopImmediatePropagation(); e.preventDefault();
    fold();
  }

  const onResize = () => { if (paged) fold(); };
  host.addEventListener('click', onClick, true);
  globalThis.addEventListener?.('resize', onResize);
  return {
    /** After every draw of the room. */
    apply() { if (paged) fold(); },
    /** The room is a phone's: a tap on a card raises it (and the CSS lays the hand out as a row). */
    compact: isCompact,
    off() {
      host.removeEventListener('click', onClick, true);
      globalThis.removeEventListener?.('resize', onResize);
    },
  };
}
