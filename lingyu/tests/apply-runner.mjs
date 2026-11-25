// apply-runner.mjs — how a case of apply-cases.json is run. Portable: no `node:` import, so the same file runs in
// node (apply-cases.test.mjs), in JavaScriptCore (jsc-apply-harness.mjs) and against the phone bundle. It is the ONE
// place that says what a step calls and how an expectation is read.
//
// A file is { scenarios: [{ name, steps: [step] }] }; a scenario is one student's lesson, from an empty log. A step:
//   { name, verb, for: "ling"|"page", flags, now, session_id?, hearing?, chats?, save?, expect }
//   hearing what this device's recogniser is (lesson.mjs env.hearing); absent: the Mac's
//   chats   { <chat id>: [rows] } rows of the chat thread (messages.jsonl's shape); an id named here is set, the others stay
//   save    { <var>: "<path in the result>" } keeps a value of this step's result for later steps
//   flags   a value { "$var": "name" } is replaced by the saved value
//   expect  { "<path in { reply, changes }>": value }, a path of keys and list places joined by dots (reply.refused.0.why).
//           A value is compared as JSON (same whatever the order of keys), or is a matcher:
//           { $absent: true } | { $startsWith: "text" } | { $near: [number, tolerance] } | { $var: "name" }
import { call as lessonCall, applyChanges, openState, tailsFrom } from '../scripts/lesson.mjs';

const plain = x => (x === undefined ? null : JSON.parse(JSON.stringify(x)));

function canonical(x) {
  if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
  if (x !== null && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}';
  return JSON.stringify(x);
}

// The lesson through its modules (node, JavaScriptCore): the same calls the phone entry makes, over `shipped`.
export function moduleApi(shipped) {
  let state = null;
  return {
    open(start) { state = openState(start); },
    call(verb, flags, ctx) {
      const out = lessonCall(verb, flags, state, { ...ctx, tail: tailsFrom(ctx.salt) }, shipped);
      state = applyChanges(state, out.changes);
      return plain(out);
    },
  };
}

// The lesson through the bundled script: `lingyu` is its global, `Lingyu`.
export function bundleApi(lingyu) {
  return {
    open(start) { lingyu.open(JSON.stringify(start)); },
    call: (verb, flags, ctx) => JSON.parse(lingyu.call(verb, JSON.stringify(flags), JSON.stringify(ctx))),
  };
}

const pathValue = (value, path) => path.split('.').reduce((x, k) => (x === null || x === undefined ? undefined : x[k]), value);
const resolve = (value, vars) => (value !== null && typeof value === 'object' && !Array.isArray(value) && '$var' in value ? vars[value.$var] : value);

function matches(got, want, vars) {
  if (want !== null && typeof want === 'object' && !Array.isArray(want)) {
    if ('$absent' in want) return got === undefined;
    if ('$startsWith' in want) return typeof got === 'string' && got.startsWith(want.$startsWith);
    if ('$near' in want) return typeof got === 'number' && Math.abs(got - want.$near[0]) <= want.$near[1];
    if ('$var' in want) return canonical(got) === canonical(vars[want.$var]);
  }
  return canonical(got === undefined ? null : got) === canonical(want);
}

// Run every scenario; `[{ name, ok, why }]`, one per step. A step that throws is a failed step, not a crash.
export function runCases(file, api) {
  const results = [];
  for (const scenario of file.scenarios) {
    const vars = {};
    const chats = {};
    api.open({ log: '' });
    for (const step of scenario.steps) {
      const name = scenario.name + ' / ' + step.name;
      try {
        for (const id of Object.keys(step.chats || {})) chats[id] = { skill: 'lingyu', save: '', rows: step.chats[id] };
        const flags = { for: step.for };
        for (const key of Object.keys(step.flags || {})) flags[key] = resolve(step.flags[key], vars);
        const ctx = { now: step.now, device: file.device, utcOffsetMinutes: 0, language: step.language || 'en', sessionId: step.session_id || '', salt: step.salt || 'cd', chats, ...(step.hearing ? { hearing: step.hearing } : {}) };
        const out = api.call(step.verb, flags, ctx);
        for (const name2 of Object.keys(step.save || {})) vars[name2] = pathValue(out, step.save[name2]);
        const wrong = Object.keys(step.expect || {}).filter(path => !matches(pathValue(out, path), step.expect[path], vars));
        results.push(wrong.length
          ? { name, ok: false, why: wrong.map(p => p + ': expected ' + JSON.stringify(step.expect[p]) + ', got ' + JSON.stringify(pathValue(out, p))).join('; ') }
          : { name, ok: true });
      } catch (e) {
        results.push({ name, ok: false, why: 'threw ' + String(e && e.message) });
      }
    }
  }
  return results;
}
