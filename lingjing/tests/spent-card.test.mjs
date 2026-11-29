// A turn refused on a spent allowance (the engine's `allowance_spent`, Hanli 2026-11-03: 「试用期到期后, 要有消息提示
// 用户订阅或者添加自己的模型」): the page's card says which allowance and the two ways on, in zh and en, and a side
// session's error row is never said as the character's line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS } from '../scripts/cards.js';
import { spentCardHtml, SUBSCRIBE_URL } from '../scripts/spent-card.js';
import { lineOrThrow, SPENT } from '../scripts/npc-ask.js';

test('the card names the allowance and both ways on, in each language', () => {
  const zh = spentCardHtml(WORDS.zh, 'trial');
  assert.match(zh, /免费额度用完了/);
  assert.match(zh, /订阅/);
  assert.match(zh, /用自己的模型/);
  assert.ok(zh.includes(SUBSCRIBE_URL));
  const en = spentCardHtml(WORDS.en, 'monthly');
  assert.match(en, /Your allowance is used up/);
  assert.match(spentCardHtml(WORDS.en, 'trial'), /Your free allowance is used up/);
  assert.match(spentCardHtml(WORDS.zh, 'monthly'), /额度用完了/);
  assert.match(en, /Use your own model/);
  for (const k of ['spentTrial', 'spentMonthly', 'spentDay', 'spentHow', 'spentSubscribe', 'spentOwn', 'spentAt', 'spentClose']) {
    assert.ok(WORDS.zh[k] && WORDS.en[k], k);
  }
});

test('the spent words say allowance, never tokens or a month; a day refusal says when it comes back', () => {
  assert.match(spentCardHtml(WORDS.en, 'day'), /Today&#39;s allowance is used up — back at 00:00 UTC\./);
  assert.match(spentCardHtml(WORDS.zh, 'day'), /今天的额度用完了，UTC 00:00 恢复。/);
  for (const lang of ['zh', 'en']) for (const k of ['spentTrial', 'spentMonthly', 'spentDay']) {
    assert.ok(!/month|tokens|本月/i.test(WORDS[lang][k]), `${lang}.${k}`);
    assert.ok(WORDS[lang][k].split(/\s+/).length <= 20, `${lang}.${k} words`);
  }
});

test("a side session's refusal row throws, never reads as the character's line", () => {
  assert.equal(lineOrThrow('客官您好'), '客官您好');
  assert.throws(() => lineOrThrow('Error: BILLING_REQUIRED: trial_exhausted: Your free tokens are used up'), { message: `${SPENT}:trial` });
  assert.throws(() => lineOrThrow('Error: BILLING_REQUIRED: monthly_cap_exceeded: Monthly Linggen Cloud allowance used up. It resets on the 1st (UTC).'), { message: `${SPENT}:monthly` });
  assert.throws(() => lineOrThrow("Error: BILLING_REQUIRED: monthly_cap_exceeded: Today's Linggen Cloud allowance is used up. It resets at 00:00 UTC."), { message: `${SPENT}:day` });
  assert.throws(() => lineOrThrow("Error: The model didn't answer this turn — try again."), /didn't answer/);
});
