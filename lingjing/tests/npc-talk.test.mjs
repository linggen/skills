// The one NPC talk component (Hanli 2026-10-28: 「可以做一个通用的和NPC对话的UI」), which the 今 chats draw their list with; and the
// shelf's 「差 X」 where the 砍价 panel stood until 2026-12-14.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avatarHtml, bubbleHtml } from '../scripts/npc-talk.js';
import { cardHtml, WORDS } from '../scripts/cards.js';

test('the talk component: a face, a bubble', () => {
  // A standing portrait zooms to the head at the top (Hanli 11-03); a declared `face` frames it otherwise.
  assert.match(avatarHtml({ name: '周衡', art: 'a.webp' }), /class="g-jc-av is-pic"[^>]*background-image:url\('a\.webp'\);background-size:260% auto;background-position:50% 3%/);
  assert.match(avatarHtml({ name: '银月', art: 'f.webp', face: { zoom: 100 } }), /background-size:cover;background-position:50% 3%/);
  assert.match(avatarHtml({ name: '钱掌柜' }), /is-letter">钱</);
  assert.match(bubbleHtml({ who: 'keeper', text: '<b>' }, [{ id: 'keeper', name: '周衡' }]), /g-jc-bub">&lt;b&gt;</);
  assert.match(bubbleHtml({ who: 'me', text: '我常来' }), /is-me/);
});

test('the shelf: a 买 he cannot pay says 差 X, and no 砍价 stands by it', () => {
  const look = {
    wealth: 50, world: { dir: 'worlds/jiuding' }, words: {},
    place: { shop: { name: '外门库房', keeper: '周衡' }, shelf: [{ id: 'caoren-zha', name: '替身草人', kind: 'treasure', buy: 60 }, { id: 'mend-pill', name: '回春丹', kind: 'pill', buy: 15 }] },
  };
  const h = cardHtml({ card: 'item', ids: ['caoren-zha', 'mend-pill'] }, { look, words: WORDS.zh, lang: 'zh', content: {} });
  assert.match(h, /data-do="buy" data-id="caoren-zha" disabled>买 <span class="spirit-stones"[^>]*><img[^>]*alt="灵石"> <b>60<\/b><\/span><\/button><span class="small dim">还差 10</);
  assert.ok(!/kanjia|砍价/.test(h), 'no 砍价');
});
