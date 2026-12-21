// battle-hand.js — what the room's script must know of the phone's room (battle.css § The phone's hand).
//
// The phone's hand is a row of cards about a field card's size, in ONE line, each with its words on its face; a tap on one
// plays it, as on the desk (Hanli 2026-12-21: 「把牌的效果显示在牌面, 点击直接出, 和mac一致」) — nothing here decides that tap.
//
// Here: the 丹囊 in the action row folds to 「丹 ×N」 when its pills do not fit there; the chip opens the tray.

export function wireHand(host) {
  // Outside a page (the rules' own tests mount the room on a bare host) there is nothing to measure.
  const paged = typeof globalThis.getComputedStyle === 'function' && typeof host?.querySelector === 'function';
  let foldOpen = false;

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
    off() {
      host.removeEventListener('click', onClick, true);
      globalThis.removeEventListener?.('resize', onResize);
    },
  };
}
