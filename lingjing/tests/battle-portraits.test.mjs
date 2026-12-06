import test from 'node:test';
import assert from 'node:assert/strict';
import { codexOf } from '../scripts/codex.js';
import { partyHtml } from '../scripts/battle-party.js';
import { loadWorld } from '../scripts/content.mjs';
import { battleHtml, WORDS } from '../scripts/battle-card.js';
import { begin, offers, view } from '../scripts/battle.js';

test('battle uses codex portraits and keeps the fallback for an unpainted ally', () => {
  const files = loadWorld('jiuding');
  const codex = codexOf(files);
  const catalog = Object.fromEntries(files.cards.cards.map(c => [c.id, c]));
  const st = begin({ mode: 'pve', seed: 'faces', you: { tier: 'core', root: 'wood', deck: ['jixiao', 'huoya', 'houtu', 'luying', 'leiming'] }, foe: { tier: 'core', root: 'wood', deck: files.creatures.creatures.find(c => c.id === 'leishen').deck } }, catalog);
  const ctx = { codex, artBase: '/world/', lang: 'zh', words: WORDS.zh, catalog, board: st.mode.board, youName: '沈小满', party: [{ id: 'ahe', name: '阿禾' }, { id: 'unpainted', name: '无画' }] };
  const v = view(st);
  v.you.allies = [{ id: 'ahe', hp: 17, hpMax: 17 }, { id: 'unpainted', hp: 10, hpMax: 10 }];
  assert.match(battleHtml(v, offers(st), ctx), /class="byouface"[^>]*src="\/world\/art\/people\/xiaoman.webp"/);
  const party = partyHtml(v, ctx);
  assert.match(party, /data-ally="ahe"[^]*?<img src="\/world\/art\/people\/ahe-girl.webp"/);
  assert.match(party, /data-ally="unpainted"[^]*?<span class="ballyface"><b>/);
});
