// scripts/couplet.js — the form of a couplet, as the 聊天's couplet rounds check it (games/jinchat-games.js shapeOf). It was the
// 对对子 game's too (2026-10-16); that game went 2026-12-14 and its form tests live here, on tones.json the chats still read.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkCouplet, hanOf, toneOf } from '../scripts/couplet.js';

const tones = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/tones.json', import.meta.url), 'utf8'));

test('tones: 新韵 — 1–2 平, 3–4 仄; a polyphone is either; an unknown character is null', () => {
  assert.equal(toneOf(tones, '风'), 'P');
  assert.equal(toneOf(tones, '天'), 'P');
  assert.equal(toneOf(tones, '雨'), 'Z');
  assert.equal(toneOf(tones, '地'), 'Z');
  // 入声 lost: 竹 白 直 are 平 today
  assert.equal(toneOf(tones, '竹'), 'P');
  assert.equal(toneOf(tones, '白'), 'P');
  assert.equal(toneOf(tones, '长'), 'B'); // cháng · zhǎng
  assert.equal(toneOf(tones, '重'), 'B'); // zhòng · chóng
  assert.equal(toneOf(tones, 'x'), null);
  assert.equal(toneOf(tones, '㐀'), null, 'a rare character not in the table');
});

test('form: length, the 下联 ending 平, no same place, no copying — each told on its own', () => {
  const ok = checkCouplet(tones, '白日依山尽', '黄河入海流');
  assert.deepEqual(ok.checks, { len: 'ok', tail: 'ok', same: 'ok', copy: 'ok' });
  assert.equal(ok.ok, true);
  // too short is waiting, too long is bad
  assert.equal(checkCouplet(tones, '白日依山尽', '黄河').checks.len, 'wait');
  assert.equal(checkCouplet(tones, '白日依山尽', '黄河入海流水').checks.len, 'bad');
  // the 下联 ending 仄 fails; 平 holds
  assert.equal(checkCouplet(tones, '雨', '雪').checks.tail, 'bad');
  assert.equal(checkCouplet(tones, '雨', '云').checks.tail, 'ok');
  // the same character at the same place
  const same = checkCouplet(tones, '明月松间照', '明星水上流');
  assert.equal(same.checks.same, 'bad');
  assert.equal(same.ok, false);
  // copying: past the rung's allow; the free words never count
  assert.equal(checkCouplet(tones, '明月松间照', '清风月下流', { allow: 0 }).checks.copy, 'bad');
  assert.equal(checkCouplet(tones, '明月松间照', '清风月下流', { allow: 1 }).checks.copy, 'ok');
  assert.equal(checkCouplet(tones, '山之高', '水之深', { allow: 0, free: '之' }).checks.copy, 'ok');
  // only han characters count: punctuation and spaces are never letters
  assert.deepEqual(hanOf('黄河，入海 流!'), ['黄', '河', '入', '海', '流']);
});

test('form: when unsure the player is not failed — a polyphone or an unknown last character', () => {
  assert.equal(checkCouplet(tones, '雨', '长').checks.tail, 'unsure', '长 may be cháng');
  assert.equal(checkCouplet(tones, '雨', '长').ok, true);
  assert.equal(checkCouplet(tones, '雨', '㐀').checks.tail, 'unsure');
  assert.equal(checkCouplet(tones, '雨', '㐀').ok, true);
});
