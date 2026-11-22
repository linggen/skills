import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, merge, kinds, view, MIN_QUOTES } from '../index.mjs';
import { fixtureLog } from './support.mjs';

const T = '2026-03-02T09:00:00.000Z';
const opts = id => ({ device: 'mac', now: T, id });
const fact = (id, key = 'goal', value = 'travel', now = T) => make('fact', { key, value }, { device: 'mac', now, id });

test('make: a record is {id, kind, at, device, ...fields} and deeply frozen', () => {
  const r = make('fact', { key: 'goal', value: { text: 'travel' } }, opts('r1'));
  assert.deepEqual(Object.keys(r).sort(), ['at', 'device', 'id', 'key', 'kind', 'value']);
  assert.equal(r.at, T);
  assert.ok(Object.isFrozen(r));
  assert.ok(Object.isFrozen(r.value));
});

test('make: copies its input and does not touch it', () => {
  const fields = { key: 'goal', value: { text: 'travel' } };
  const r = make('fact', fields, opts('r1'));
  assert.ok(!Object.isFrozen(fields));
  assert.notEqual(r.value, fields.value);
  assert.deepEqual(fields, { key: 'goal', value: { text: 'travel' } });
});

test('make: the table holds the eight kinds of the design', () => {
  assert.deepEqual(Object.keys(kinds).sort(), ['agreed', 'fact', 'finding', 'objection', 'plan', 'review', 'session', 'word']);
});

const refuses = (what, build) => test('make refuses: ' + what, () => assert.throws(build, TypeError));
refuses('an unknown kind', () => make('homework', {}, opts('r1')));
refuses('a kind named like an object property', () => make('constructor', {}, opts('r1')));
refuses('no id', () => make('fact', { key: 'goal', value: 1 }, { device: 'mac', now: T }));
refuses('no device', () => make('fact', { key: 'goal', value: 1 }, { now: T, id: 'r1' }));
refuses('a time without milliseconds', () => make('fact', { key: 'goal', value: 1 }, { device: 'mac', now: '2026-03-02T09:00:00Z', id: 'r1' }));
refuses('a time that is not a date', () => make('fact', { key: 'goal', value: 1 }, { device: 'mac', now: '2026-13-45T09:00:00.000Z', id: 'r1' }));
refuses('a field set by make itself', () => make('fact', { key: 'goal', value: 1, id: 'mine' }, opts('r1')));
refuses('a missing field', () => make('fact', { key: 'goal' }, opts('r1')));
refuses('a fact key that is not a plain id', () => make('fact', { key: 'Goal Name', value: 1 }, opts('r1')));
refuses('a review without true or false', () => make('review', { word: 'w1', ok: 'yes' }, opts('r1')));
refuses('a session with a line from nobody', () => make('session', { language: 'en', scene: 's', started: T, minutes: 5, lines: [{ who: 'visitor', text: 'hi' }] }, opts('r1')));
refuses('a plan day 0', () => make('plan', plan([{ day: 0, items: [] }]), opts('r1')));
refuses('a plan day 8', () => make('plan', plan([{ day: 8, items: [] }]), opts('r1')));
refuses('a plan with one day twice', () => make('plan', plan([{ day: 1, items: [] }, { day: 1, items: [] }]), opts('r1')));

function plan(week) {
  return { minutes_per_day: 20, days_per_week: 3, focus: ['speaking'], week, why: 'because' };
}

test('make: a weakness inside a finding needs the minimum number of quotes', () => {
  const quote = n => ({ session: 's1', line: n, text: 'x' });
  const finding = quotes => ({ session: 's1', level: { low: 'A1', high: 'A2' }, strengths: [], words: [], weaknesses: [{ key: 'k', label: 'K', quotes }] });
  assert.equal(MIN_QUOTES, 2);
  assert.ok(make('finding', finding([quote(1), quote(2)]), opts('r1')));
  assert.throws(() => make('finding', finding([quote(1)]), opts('r2')), TypeError);
});

test('merge: union by id, sorted by (at, id), without touching the inputs', () => {
  const a = fact('a', 'goal', 'x', '2026-03-02T09:00:00.000Z');
  const b = fact('b', 'job', 'y', '2026-03-02T09:00:00.000Z');
  const c = fact('c', 'job', 'z', '2026-03-01T09:00:00.000Z');
  const left = [b, a];
  const right = [a, c];
  assert.deepEqual(merge(left, right).map(r => r.id), ['c', 'a', 'b']);
  assert.deepEqual(left, [b, a]);
  assert.deepEqual(right, [a, c]);
});

test('merge: sorts with plain string order, not the locale', () => {
  const upper = fact('B', 'goal', 'x');
  const lower = fact('a', 'job', 'y');
  assert.deepEqual(merge([lower], [upper]).map(r => r.id), ['B', 'a']);
});

test('merge: records that arrive as plain data are frozen copies', () => {
  const plain = JSON.parse(JSON.stringify(fact('a')));
  const [r] = merge([plain], []);
  assert.ok(Object.isFrozen(r));
  assert.ok(!Object.isFrozen(plain));
});

test('merge: the same id with other content throws, never picks one', () => {
  assert.throws(() => merge([fact('a', 'goal', 'x')], [fact('a', 'goal', 'y')]), /id collision/);
});

test('merge: a bad record throws and names why', () => {
  assert.throws(() => merge([{ id: 'q', kind: 'homework', at: T, device: 'mac' }], []), /unknown_kind/);
});

// ---- lock 1: any split, order and duplication of a log merges to the same result ---------------

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Few distinct times on purpose: many records share an `at`, so the id tie-break is exercised.
const SLOTS = ['2026-03-01T09:00:00.000Z', '2026-03-01T09:00:00.001Z', '2026-03-02T09:00:00.000Z', '2026-03-03T09:00:00.000Z'];

function randomLog(random) {
  const log = fixtureLog();
  log.push(make('word', { language: 'en', text: 'stand-up', meaning: 'm', from_session: 'en-intro' }, { device: 'mac', now: SLOTS[0], id: 'word-base' }));
  const pick = list => list[Math.floor(random() * list.length)];
  for (let i = 0; i < 40; i++) {
    const id = 'r' + i + '-' + Math.floor(random() * 1000);
    const now = pick(SLOTS);
    const device = pick(['mac', 'phone']);
    const roll = random();
    if (roll < 0.4) log.push(make('fact', { key: pick(['goal', 'job', 'exam']), value: 'v' + i }, { device, now, id }));
    else if (roll < 0.6) log.push(make('word', { language: 'en', text: pick(['salad', 'park', 'retry']), meaning: 'm', from_session: 'en-intro' }, { device, now, id }));
    else if (roll < 0.9) log.push(make('review', { word: pick(log.filter(r => r.kind === 'word')).id, ok: random() < 0.5 }, { device, now, id }));
    else log.push(make('objection', { finding: 'finding-en-intro', what: 'w' + i }, { device, now, id }));
  }
  return log;
}

const shuffle = (list, random) => {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const byTimeThenId = (x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : x.id < y.id ? -1 : 1);

test('lock 1: merge of any split, order and duplication of a log gives the same result', () => {
  const NOW = '2026-03-20T09:00:00.000Z';
  for (let seed = 1; seed <= 60; seed++) {
    const random = mulberry32(seed);
    const all = randomLog(random);
    const expected = all.slice().sort(byTimeThenId);
    const parts = [[], [], []];
    for (const r of shuffle(all, random)) {
      const copies = 1 + Math.floor(random() * 3); // 1 to 3 holders, so records are duplicated
      for (const p of shuffle([0, 1, 2], random).slice(0, copies)) parts[p].push(r);
    }
    const [a, b, c] = parts.map(p => shuffle(p.concat(p.slice(0, 2)), random)); // and repeated inside one part
    const whole = merge(merge(a, b), c);
    assert.deepStrictEqual(whole, expected, 'seed ' + seed + ': merged log is the sorted union');
    assert.deepStrictEqual(merge(b, a), merge(a, b), 'seed ' + seed + ': commutative');
    assert.deepStrictEqual(merge(a, merge(b, c)), whole, 'seed ' + seed + ': associative');
    assert.deepStrictEqual(merge(whole, whole), whole, 'seed ' + seed + ': idempotent');
    assert.deepStrictEqual(merge(shuffle(whole, random), []), whole, 'seed ' + seed + ': order of input does not matter');
    assert.deepStrictEqual(view(shuffle(all, random), NOW), view(whole, NOW), 'seed ' + seed + ': the view follows the log, not its order');
  }
});
