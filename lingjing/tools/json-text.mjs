// tools/json-text.mjs — edit a hand-formatted JSON file in place, keeping its layout: the data files are laid out by hand (a row a
// line, two-space blocks, one-space dumps), so a tool that writes back into them (tools/levels-table.mjs's kit `story`) changes the
// values it means to and not a byte more. `spans(text)` parses to nodes that know where they stand; the helpers return edits
// ({start, end, text}); `apply(text, edits)` makes them.
//   node: { type: 'object' | 'array' | 'string' | 'number' | 'literal', start, end, value,
//           members?: [{ key, keyStart, node }], items?: [node] }

export function spans(text) {
  let i = 0;
  const ws = () => { while (i < text.length && /\s/.test(text[i])) i++; };
  const str = () => {
    const start = i++;
    while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
    i++;
    return { type: 'string', start, end: i, value: JSON.parse(text.slice(start, i)) };
  };
  const value = () => {
    ws();
    const start = i, ch = text[i];
    if (ch === '{') {
      i++; const members = [];
      ws();
      if (text[i] === '}') { i++; return { type: 'object', start, end: i, members }; }
      for (;;) {
        ws(); const keyStart = i, key = str().value; ws(); i++; // ':'
        members.push({ key, keyStart, node: value() });
        ws();
        if (text[i++] === '}') return { type: 'object', start, end: i, members };
      }
    }
    if (ch === '[') {
      i++; const items = [];
      ws();
      if (text[i] === ']') { i++; return { type: 'array', start, end: i, items }; }
      for (;;) {
        items.push(value()); ws();
        if (text[i++] === ']') return { type: 'array', start, end: i, items };
      }
    }
    if (ch === '"') return str();
    const m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?|^true|^false|^null/.exec(text.slice(i, i + 40));
    i += m[0].length;
    return { type: /\d/.test(m[0]) ? 'number' : 'literal', start, end: i, value: JSON.parse(m[0]) };
  };
  return value();
}

/** An object's member node by key, or null. */
export const member = (obj, key) => obj?.members?.find((m) => m.key === key)?.node ?? null;

/** Replace a node's text. */
export const replace = (node, json) => ({ start: node.start, end: node.end, text: json });

/** Remove member `key` of an object, with the comma and the layout before the next (or after the one before). */
export function removeMember(text, obj, key) {
  const k = obj.members.findIndex((m) => m.key === key);
  if (k < 0) return null;
  const ms = obj.members;
  if (ms.length === 1) return { start: obj.start + 1, end: obj.end - 1, text: '' };
  if (k < ms.length - 1) return { start: ms[k].keyStart, end: ms[k + 1].keyStart, text: '' };
  return { start: ms[k - 1].node.end, end: ms[k].node.end, text: '' };
}

/** Remove item k of an array, the same way. */
export function removeItem(arr, k) {
  const it = arr.items;
  if (it.length === 1) return { start: arr.start + 1, end: arr.end - 1, text: '' };
  if (k < it.length - 1) return { start: it[k].start, end: it[k + 1].start, text: '' };
  return { start: it[k - 1].end, end: it[k].end, text: '' };
}

/** Add member `key` after an object's last, laid out as its members are (a line each, or one line). */
export function addMember(text, obj, key, json) {
  const ms = obj.members;
  if (!ms.length) return { start: obj.start + 1, end: obj.start + 1, text: `${JSON.stringify(key)}: ${json}` };
  const lead = text.slice(obj.start + 1, ms[0].keyStart), colon = text.slice(ms[0].keyStart, ms[0].node.start).replace(/^"(?:[^"\\]|\\.)*"/, '');
  const sep = lead.includes('\n') ? `,${lead}` : ', ';
  return { start: ms.at(-1).node.end, end: ms.at(-1).node.end, text: `${sep}${JSON.stringify(key)}${colon}${json}` };
}

/** Make the edits (none may overlap). */
export function apply(text, edits) {
  const list = edits.filter(Boolean).sort((a, b) => b.start - a.start);
  for (let k = 1; k < list.length; k++) if (list[k].end > list[k - 1].start) throw new Error(`json-text: overlapping edits at ${list[k].start}`);
  let out = text;
  for (const e of list) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}
