// budget.mjs — how big a reply may be. One place that decides it, for every verb that can grow with the log.
//
// The engine caps what a tool prints at 64 KiB a stream (DEFAULT_MAX_TOOL_OUTPUT_BYTES, crates/linggen-engine/
// src/engine/tools/mod.rs:153; applied to a skill tool's stdout at engine/skill_tool.rs:299 and :556-568,
// by `cap_stream`, tools/mod.rs:176): past it the middle is cut out, and a JSON reply no longer parses (the
// page then reads it as "offline", and Ling reads half an answer). So no reply of this door may pass the
// budget below, whatever the log holds. Nothing here reads a file or a clock; the phone runs it too.
//
//   fitReply(full, caps, budget) -> the reply, with its long lists cut to their newest (or first) few, and
//   `omitted: { <list>: <how many left out> }` saying so; or null when even the shortest form does not fit.
// A list is cut only when the reply is over the budget or the list is over its own cap, never otherwise.

export const ENGINE_OUTPUT_BYTES = 64 * 1024; // the engine's cap, as a number to test against
// What apply's reply may take. The door adds the persona and the stage guide (and the week guide, and `next` on a refusal)
// after apply, from files that tests hold under GUIDE_ROOM_BYTES (tests/references.test.mjs measures the whole guide), so
// the whole line stays under the cap. The room was 16 KiB until the persona and the lesson's shape went into the guide.
export const REPLY_BUDGET_BYTES = 46 * 1024;
export const GUIDE_ROOM_BYTES = ENGINE_OUTPUT_BYTES - REPLY_BUDGET_BYTES;

// The size in bytes of a text as UTF-8 (a Chinese character is three).
export function utf8Length(text) {
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; } // a pair of surrogates is one character of four bytes
    else n += 3;
  }
  return n;
}

// The size of a reply as the door prints it (JSON, one line and its newline).
export const replyBytes = reply => utf8Length(JSON.stringify(reply)) + 1;

// The size of one text inside a reply: JSON escaping counts (a newline is two bytes, a quote two).
export const textBytes = text => utf8Length(JSON.stringify(text)) - 2;

const SHRINK = [1, 4, 16, 64, Infinity]; // each step divides every cap by this, the last takes the lists out

// The objects that hold a list: `path` is the way to the list from the reply, `*` meaning each item of a list.
// ['weaknesses', '*', 'quotes'] -> each weak point; the last name is the list inside them.
function holdersOf(root, path) {
  let level = [root];
  for (const step of path.slice(0, -1)) {
    level = level.flatMap(x => {
      if (step === '*') return Array.isArray(x) ? x : [];
      return x !== null && typeof x === 'object' && step in x ? [x[step]] : [];
    });
  }
  return level.filter(x => x !== null && typeof x === 'object' && !Array.isArray(x));
}

// `caps`: one entry per list that grows with the log: { name, path, cap, newest }. `newest: true` keeps the
// newest (the list is in time order), false the first.
export function fitReply(full, caps, budget) {
  for (const divisor of SHRINK) {
    const reply = JSON.parse(JSON.stringify(full));
    const omitted = {};
    for (const { name, path, cap, newest } of caps) {
      const key = path[path.length - 1];
      const keep = divisor === Infinity ? 0 : Math.floor(cap / divisor);
      for (const holder of holdersOf(reply, path)) {
        const list = holder[key];
        if (!Array.isArray(list) || list.length <= keep) continue;
        omitted[name] = (omitted[name] || 0) + list.length - keep;
        holder[key] = newest ? (keep ? list.slice(-keep) : []) : list.slice(0, keep);
      }
    }
    if (Object.keys(omitted).length) reply.omitted = omitted;
    if (replyBytes(reply) <= budget) return reply;
  }
  return null;
}
