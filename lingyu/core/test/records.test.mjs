import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, merge, kinds, view, MIN_QUOTES, heldReason } from '../index.mjs';
import { fixtureLog, UTC } from './support.mjs';

const T = '2026-03-02T09:00:00.000Z';
const opts = id => ({ device: 'mac', now: T, id });
const fact = (id, key = 'goal', value = 'travel', now = T) => make('fact', { key, value }, { device: 'mac', now, id });

test('weak point answer records validate labels and hold future words', () => {
  const fields = { session: 's', level: { low: 'A1', high: 'A2' }, strengths: [], weaknesses: [], words: [] };
  const good = { key: 'other', label: 'Infinitives', answer: 'slip', line: 1 };
  const record = make('finding', { ...fields, weak_point_answer: good }, opts('f'));
  assert.deepEqual(merge([], [record])[0].weak_point_answer, good);
  for (const bad of [{ ...good, label: '' }, { ...good, key: 'articles' }, { ...good, line: 0 }]) assert.throws(() => make('finding', { ...fields, weak_point_answer: bad }, opts('f')));
  assert.equal(heldReason({ ...record, weak_point_answer: { ...good, answer: 'future' } }), 'unknown_value');
});

test('went_on validates like aim_result and holds future result words', () => {
  const fields = { session: 's', level: { low: 'A1', high: 'A2' }, strengths: [], weaknesses: [], words: [] };
  const record = make('finding', { ...fields, went_on: { result: 'met', line: 1 } }, opts('f'));
  assert.deepEqual(merge([], [record])[0].went_on, { result: 'met', line: 1 });
  assert.throws(() => make('finding', { ...fields, went_on: { result: 'met', line: 0 } }, opts('f')));
  assert.equal(heldReason({ ...record, went_on: { result: 'future' } }), 'unknown_value');
});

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

test('make: the table holds the nine kinds of the design', () => {
  assert.deepEqual(Object.keys(kinds).sort(), ['agreed', 'fact', 'finding', 'objection', 'plan', 'retract', 'review', 'session', 'word']);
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
refuses('a retract that names nothing', () => make('retract', { target: ' ' }, opts('r1')));
refuses('a retract without a target', () => make('retract', {}, opts('r1')));
refuses('a plan day 0', () => make('plan', plan([{ day: 0, items: [] }]), opts('r1')));
refuses('a plan day 8', () => make('plan', plan([{ day: 8, items: [] }]), opts('r1')));
refuses('a plan with one day twice', () => make('plan', plan([{ day: 1, items: [] }, { day: 1, items: [] }]), opts('r1')));

function plan(week) {
  return { minutes_per_day: 20, days_per_week: 3, focus: ['speaking'], week, why: 'because' };
}

test('make: a weakness inside a finding needs the minimum number of quotes', () => {
  const quote = n => ({ session: 's1', line: n, text: 'x', better: 'y' });
  const finding = quotes => ({ session: 's1', level: { low: 'A1', high: 'A2' }, strengths: [], words: [], weaknesses: [{ key: 'k', label: 'K', quotes }] });
  assert.equal(MIN_QUOTES, 2);
  assert.ok(make('finding', finding([quote(1), quote(2)]), opts('r1')));
  assert.throws(() => make('finding', finding([quote(1)]), opts('r2')), TypeError);
});

test('make: a finding may carry tips (quotes with a better form), which never make a weak point', () => {
  const quote = n => ({ session: 's1', line: n, text: 'x', better: 'y' });
  const finding = tips => ({ session: 's1', level: { low: 'A1', high: 'A2' }, strengths: [], words: [], weaknesses: [], tips });
  assert.ok(make('finding', finding([quote(1)]), opts('t1')), 'one tip is enough: it is not a weak point');
  assert.ok(make('finding', finding([]), opts('t2')));
  assert.throws(() => make('finding', finding([{ session: 's1', line: 1, text: 'x', better: 'x' }]), opts('t3')), TypeError, 'a tip needs a better form');
  assert.throws(() => make('finding', finding('not a list'), opts('t4')), TypeError);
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

test('merge: the same id with other content is one record, the same one whichever copy met first, and never an error', () => {
  const x = fact('a', 'goal', 'x');
  const y = fact('a', 'goal', 'y');
  assert.deepEqual(merge([x], [y]), merge([y], [x]));
  assert.equal(merge([x], [y]).length, 1);
  assert.equal(merge([x], [y])[0].value, 'x', 'the copy whose canonical text sorts first');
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

// What a random retract may name: a whole talk, a record, a retract (ignored), an id nobody has.
const RETRACTABLE = ['en-intro', 'zh-market', 'finding-en-standup', 'word-base', 'no-such-id'];

function randomLog(random) {
  const log = fixtureLog();
  log.push(make('word', { language: 'en', text: 'stand-up', meaning: 'm', from_session: 'en-intro' }, { device: 'mac', now: SLOTS[0], id: 'word-base' }));
  const pick = list => list[Math.floor(random() * list.length)];
  for (let i = 0; i < 40; i++) {
    const id = 'r' + i + '-' + Math.floor(random() * 1000);
    const now = pick(SLOTS);
    const device = pick(['mac', 'phone']);
    const roll = random();
    if (roll < 0.35) log.push(make('fact', { key: pick(['goal', 'job', 'exam']), value: 'v' + i }, { device, now, id }));
    else if (roll < 0.55) log.push(make('word', { language: 'en', text: pick(['salad', 'park', 'retry']), meaning: 'm', from_session: 'en-intro' }, { device, now, id }));
    else if (roll < 0.75) log.push(make('review', { word: pick(log.filter(r => r.kind === 'word')).id, ok: random() < 0.5 }, { device, now, id }));
    else if (roll < 0.87) log.push(make('objection', { finding: 'finding-en-intro', what: 'w' + i }, { device, now, id }));
    else log.push(make('retract', { target: pick(RETRACTABLE.concat(log.map(r => r.id))) }, { device, now, id }));
  }
  // Conflicts: the same id with other content, which a device that kept a bug could produce. Facts, words and
  // retracts (a retract names its target by id, so what it takes back does not depend on which copy it is).
  for (const r of log.slice(-30)) {
    if (random() > 0.4) continue;
    if (r.kind === 'fact') log.push(make('fact', { key: r.key, value: r.value + '-other' }, { device: 'phone', now: r.at, id: r.id }));
    else if (r.kind === 'word') log.push(make('word', { language: 'en', text: r.text, meaning: 'other meaning', from_session: r.from_session }, { device: 'phone', now: r.at, id: r.id }));
    else if (r.kind === 'retract') log.push(make('retract', { target: pick(RETRACTABLE) }, { device: 'phone', now: r.at, id: r.id }));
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
// The rule written out a second time, plainly, to hold `merge` to: what survives a set of retracts.
function withoutTakenBack(everything) {
  // one record per id first (the copy whose canonical text sorts first), then what a retract names goes
  const winner = new Map();
  for (const r of everything) {
    const key = r.kind === 'retract' ? r.id + '|' + canonicalOf(r) : r.id; // every copy of a retract stays
    if (!winner.has(key) || canonicalOf(r) < canonicalOf(winner.get(key))) winner.set(key, r);
  }
  const all = Array.from(winner.values());
  const gone = new Set(all.filter(r => r.kind === 'retract').map(r => r.target));
  const out = all.filter(r => r.kind === 'retract' || !(gone.has(r.id) || (r.kind === 'finding' && (gone.has(r.session) || r.weaknesses.some(w => w.quotes.some(q => gone.has(q.session))))) || (r.kind === 'word' && gone.has(r.from_session))));
  return out;
}
const canonicalOf = x => JSON.stringify(x, (key, value) => (value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([k], [l]) => (k < l ? -1 : k > l ? 1 : 0))) : value));
const byTimeThenId = (x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : x.id < y.id ? -1 : x.id > y.id ? 1 : canonicalOf(x) < canonicalOf(y) ? -1 : 1);

test('lock 1: merge of any split, order and duplication of a log gives the same result', () => {
  const NOW = '2026-03-20T09:00:00.000Z';
  let dropped = 0;
  let conflicts = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const random = mulberry32(seed);
    const all = randomLog(random); // what the devices hold between them, retracts included
    const expected = withoutTakenBack(all).sort(byTimeThenId);
    dropped += all.length - expected.length;
    conflicts += new Set(all.map(r => r.id)).size < all.length ? 1 : 0;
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
    assert.deepStrictEqual(view(shuffle(all, random), NOW, UTC), view(whole, NOW, UTC), 'seed ' + seed + ': the view follows the log, not its order');
  }
  assert.ok(conflicts > 20, 'the random logs must hold conflicting copies of one id: ' + conflicts);
  assert.ok(dropped > 20, 'the random logs must really take things back, or this test proves nothing: ' + dropped);
});

// ---- taking something back: a `retract` record -------------------------------------------------
const retract = (id, target, now = T) => make('retract', { target }, { device: 'phone', now, id });
const word = (id, text, from) => make('word', { language: 'en', text, meaning: 'm', from_session: from }, { device: 'mac', now: T, id });
const ids = list => list.map(r => r.id);

test('retract: merge drops the named record and keeps the marker', () => {
  const merged = merge([fact('a'), fact('b', 'job', 'y')], [retract('x1', 'a')]);
  assert.deepEqual(ids(merged), ['b', 'x1']);
});

test('retract: a record that arrives later from another device is dropped too', () => {
  const marker = merge([fact('b', 'job', 'y')], [retract('x1', 'a')]);
  assert.deepEqual(ids(merge(marker, [fact('a')])), ['b', 'x1']);
  assert.deepEqual(ids(merge([fact('a')], marker)), ['b', 'x1']);
});

test('retract: a talk takes its findings and words with it, not other talks', () => {
  // en-ielts is the latest English talk: no later finding quotes it.
  const log = fixtureLog().concat([word('w-a', 'salad', 'en-ielts'), word('w-b', 'park', 'en-standup')]);
  const left = ids(merge(log, [retract('x1', 'en-ielts')]));
  assert.ok(!left.includes('en-ielts') && !left.includes('finding-en-ielts') && !left.includes('w-a'));
  assert.ok(left.includes('en-standup') && left.includes('finding-en-standup') && left.includes('en-intro') && left.includes('w-b') && left.includes('x1'));
});

test('retract: a talk taken back leaves no weakness, no quote and no word in the view', () => {
  const log = fixtureLog().concat([word('w-a', 'salad', 'zh-market'), word('w-b', 'park', 'en-intro')]);
  const v = view(merge(log, [retract('x1', 'zh-market')]), '2026-11-30T12:00:00.000Z', UTC);
  assert.ok(JSON.stringify(v).indexOf('三个斤') < 0, 'a sentence of the talk is still shown');
  assert.deepEqual(v.words.map(w => w.id), ['w-b']);
  assert.equal(v.level.zh.findings, 1, 'zh-market and the zh-weekend finding that quotes it are gone');
});

test('retract: a finding of another talk that quotes the taken-back talk goes too', () => {
  const log = fixtureLog();
  const quoting = log.find(r => r.id === 'finding-zh-weekend');
  assert.ok(quoting.weaknesses.some(w => w.quotes.some(q => q.session === 'zh-market')), 'the fixture must quote zh-market');
  assert.ok(!ids(merge(log, [retract('x1', 'zh-market')])).includes('finding-zh-weekend'));
  assert.ok(ids(merge(log, [retract('x1', 'zh-weekend')])).includes('finding-zh-market'));
});

test('retract: findings and words of a talk are dropped even when the talk is not there (yet)', () => {
  const orphans = [word('w-a', 'salad', 's9')];
  assert.deepEqual(ids(merge(orphans, [retract('x1', 's9')])), ['x1']);
});

test('retract: a retract of a retract is ignored, so the first marker still holds', () => {
  const merged = merge([fact('a'), retract('x1', 'a')], [retract('x2', 'x1')]);
  assert.deepEqual(ids(merged), ['x1', 'x2']);
  assert.deepEqual(ids(merge(merged, [fact('a')])), ['x1', 'x2']);
});

test('retract: naming an id nobody has is harmless', () => {
  assert.deepEqual(ids(merge([fact('a')], [retract('x1', 'nobody')])), ['a', 'x1']);
});

test('retract: two copies of a taken-back id with other content are not an id collision', () => {
  assert.deepEqual(ids(merge([fact('a', 'goal', 'x'), retract('x1', 'a')], [fact('a', 'goal', 'y')])), ['x1']);
});

test('retract: the same marker id twice with other targets: both stay and both count, whichever met first', () => {
  const one = retract('x1', 'a');
  const other = retract('x1', 'b');
  assert.deepEqual(merge([one], [other]), merge([other], [one]));
  assert.equal(merge([one], [other]).length, 2);
  assert.deepEqual(ids(merge(merge([one], [fact('a'), fact('b', 'job', 'y')]), [other])), ['x1', 'x1']);
  assert.deepEqual(ids(merge([one], merge([other], [fact('a'), fact('b', 'job', 'y')]))), ['x1', 'x1']);
  // Two copies A and B of one id differ and C takes that id back: every grouping gives the same log.
  const A = fact('a', 'goal', 'x');
  const B = fact('a', 'goal', 'y');
  const C = retract('x9', 'a');
  const groupings = [merge(merge([A], [B]), [C]), merge(merge([B], [C]), [A]), merge(merge([A], [C]), [B]), merge([A], merge([B], [C])), merge([C], merge([B], [A]))];
  for (const g of groupings) assert.deepEqual(g, groupings[0]);
  assert.deepEqual(ids(groupings[0]), ['x9']);
});

// ---- a plan keeps its own promise; a finding may carry the teacher's paragraph ---------------------
const planOf = (week, minutes = 20, days = 3) => ({ minutes_per_day: minutes, days_per_week: days, focus: ['speaking'], week, why: 'because' });
const talk = minutes => ({ kind: 'talk', label: 'Talk', minutes });

test('make plan: a day over minutes_per_day, or too many days with items, is refused with its own reason', () => {
  const why = build => { try { build(); return null; } catch (e) { return e.message; } };
  assert.match(why(() => make('plan', planOf([{ day: 1, items: [talk(25)] }]), opts('r1'))), /plan_day_over_minutes/);
  assert.match(why(() => make('plan', planOf([{ day: 1, items: [talk(15), talk(10)] }]), opts('r1'))), /plan_day_over_minutes/);
  assert.match(why(() => make('plan', planOf([{ day: 1, items: [talk(20)] }, { day: 2, items: [talk(20)] }], 20, 1), opts('r1'))), /plan_too_many_days/);
  assert.ok(make('plan', planOf([{ day: 1, items: [talk(20)] }, { day: 2, items: [] }], 20, 1), opts('r1')), 'a rest day is not a day');
  assert.ok(make('plan', planOf([{ day: 1, items: [talk(10), talk(10)] }]), opts('r1')), 'exactly the minutes is allowed');
});

test('make finding: say is optional, but when it is there it is text', () => {
  const base = { session: 's1', level: { low: 'A1', high: 'A2' }, strengths: [], words: [], weaknesses: [] };
  assert.ok(make('finding', base, opts('r1')));
  assert.equal(make('finding', { ...base, say: 'You speak clearly.' }, opts('r2')).say, 'You speak clearly.');
  assert.throws(() => make('finding', { ...base, say: '   ' }, opts('r3')), TypeError);
  assert.throws(() => make('finding', { ...base, say: 7 }, opts('r4')), TypeError);
});
