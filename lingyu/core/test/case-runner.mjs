// case-runner.mjs — how a case of cases.json is run. Portable: no `node:` import, so the same
// file runs in node (cases.test.mjs) and in JavaScriptCore (jsc-harness.mjs). It is the ONE place
// that says what each op of cases.json calls.

// An array item that is a string like "@name" is replaced by the records of that set.
export const expand = (list, sets) => list.flatMap(item => (typeof item === 'string' && item.startsWith('@') ? sets[item.slice(1)] : [item]));

// `core` is the module namespace of index.mjs. An op that is not here fails the case.
const ops = {
  merge: (core, input, sets) => core.merge(expand(input.a, sets), expand(input.b, sets)).map(r => r.id),
  mergeRecords: (core, input, sets) => core.merge(expand(input.a, sets), expand(input.b, sets)),
  view: (core, input, sets) => core.view(expand(input.records, sets), input.now, { utcOffsetMinutes: input.utcOffsetMinutes }),
  today: (core, input, sets) => core.today(expand(input.records, sets), input.now, { utcOffsetMinutes: input.utcOffsetMinutes }),
  week: (core, input, sets) => core.week(expand(input.records, sets), input.now, { utcOffsetMinutes: input.utcOffsetMinutes }),
  heldReason: (core, input, sets) => expand(input.records, sets).map(r => core.heldReason(r)),
  parseReply: (core, input) => core.parseReply(input.text),
  analysisParts: (core, input, sets) => {
    const records = expand(input.records, sets);
    const session = records.find(r => r.id === input.session);
    const parts = core.analysisRequestParts(session, { facts: { native_language: 'English' } }, {}, { measure: text => text.length, maxBytes: input.maxBytes });
    const numbers = parts.flatMap(p => Array.from(p.instruction.matchAll(/^(\d+)\. /gm)).map(m => Number(m[1])));
    return { parts: parts.length, schema_in_part_one_only: Boolean(parts[0].schema) && parts.slice(1).every(p => !p.schema), within: parts.every(p => p.instruction.length + (p.schema ? JSON.stringify(p.schema).length : 0) <= input.maxBytes), numbers, cut: parts.some(p => p.instruction.includes('[line cut]')), part_two_starts_with_session: parts.length > 1 ? parts[1].instruction.startsWith('Session ' + session.id) : null };
  },
  acceptSay: (core, input, sets) => {
    const records = expand(input.records, sets);
    return core.acceptSay(input.say, records.find(r => r.id === input.session), input.finding, records);
  },
  acceptAnalysis: (core, input, sets) => {
    const records = expand(input.records, sets);
    return core.acceptAnalysis(input.answer, records.find(r => r.id === input.session), records, input.settlement);
  },
};
export const opNames = Object.keys(ops);

export const plain = x => (x === undefined ? null : JSON.parse(JSON.stringify(x)));

function at(value, path) {
  if (!path) return value;
  const found = path.split('.').reduce((x, k) => (x === null || x === undefined ? undefined : x[k]), value);
  return found === undefined ? null : found; // a missing value counts as null
}

// Same JSON whatever the order of the keys, so two runtimes can compare by value.
export function canonical(x) {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
  if (x !== null && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}';
  return JSON.stringify(x);
}

// What a case produced: `{ value }` (the part at `path`, as plain data) or `{ threw: message }`.
export function outcome(c, sets, core) {
  if (!Object.prototype.hasOwnProperty.call(ops, c.op)) return { threw: 'unknown op ' + c.op, unknownOp: true };
  try {
    return { value: plain(at(plain(ops[c.op](core, c.input, sets)), c.path)) };
  } catch (error) {
    return { threw: String(error && error.message) };
  }
}

// Runs one case and says whether it holds: `{ ok, why }`. Used where there is no assert library.
export function check(c, sets, core) {
  if (('expect' in c) === ('throws' in c)) return { ok: false, why: 'a case has either expect or throws' };
  const got = outcome(c, sets, core);
  if (got.unknownOp) return { ok: false, why: got.threw };
  if ('throws' in c) return 'threw' in got && got.threw.includes(c.throws) ? { ok: true } : { ok: false, why: 'expected a throw with ' + c.throws + ', got ' + canonical(got) };
  return 'value' in got && canonical(got.value) === canonical(c.expect) ? { ok: true } : { ok: false, why: 'expected ' + canonical(c.expect) + ', got ' + canonical(got) };
}
