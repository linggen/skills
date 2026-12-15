// The shared loss card; hosts supply their own retry and leave actions.
export const isLost = (state) => Boolean(state && !state.won && (state.lost || state.phase === 'lost' || state.phase === 'failed' || state.outcome === 'lost'));

export function lossCardHtml(lang = 'zh', stuck = false) {
  const en = lang === 'en';
  return `<div class="game-loss-card" role="dialog" aria-modal="true"><b>${en ? 'Not yet' : '未成'}</b>`
    + (stuck ? `<p>${en ? 'You can leave and move on.' : '算了，往下走'}</p>` : '')
    + `<div><button type="button" data-loss="again">${en ? 'Play again' : '再来一局'}</button>`
    + `<button type="button" data-loss="leave">${en ? 'Leave' : '退出'}</button></div></div>`;
}

export function mountLossCard(container, { lang = 'zh', stuck = false, again, leave } = {}) {
  const doc = container.ownerDocument;
  if (doc.defaultView.getComputedStyle(container).position === 'static') container.style.position = 'relative';
  const layer = doc.createElement('div');
  layer.className = 'game-loss-layer';
  Object.assign(layer.style, { position: 'absolute', inset: '0', zIndex: '20', display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,.45)' });
  layer.innerHTML = lossCardHtml(lang, stuck);
  const card = layer.firstElementChild;
  Object.assign(card.style, { background: '#f5efe1', color: '#302b25', padding: '18px', borderRadius: '12px', textAlign: 'center' });
  layer.addEventListener('click', (event) => {
    const action = event.target.closest('[data-loss]')?.dataset.loss;
    if (action === 'again') again?.();
    if (action === 'leave') leave?.();
  });
  container.append(layer);
  return () => layer.remove();
}
