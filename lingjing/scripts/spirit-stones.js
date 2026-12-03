// One rendering of currency; the three pictures are bundled, not fetched after install.
import { esc } from './esc.js';

const ART = {
  xia: 'art/items-comic/lingshi-xia.webp',
  zhong: 'art/items-comic/lingshi-zhong.webp',
  ji: 'art/items-comic/lingshi-ji.webp',
};
const BASE = new URL('../worlds/jiuding/', import.meta.url);

export function spiritStones(amount, { grade = 'xia', lang = 'zh', count = false } = {}) {
  const word = lang === 'en' ? 'spirit stones' : '灵石';
  const src = new URL(ART[grade] ?? ART.xia, BASE).href;
  return `<span class="spirit-stones" title="${word}"><img class="spirit-stone-icon" src="${esc(src)}" alt="${word}"> <b${count ? ' data-count="wealth"' : ''}>${esc(String(amount))}</b></span>`;
}
