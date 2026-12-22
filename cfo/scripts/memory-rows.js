// memory-rows.js — what CFO remembers, for its Settings page.
//
// Asked at the engine's own memory door (POST /api/memory/<verb>), never
// through a command line: the door gives an asker only the rows of the account
// they are, whatever the request says. `apps` narrows that to CFO's own.

async function ask(verb, body, page) {
  const res = await page.fetch(`/api/memory/${verb}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const said = await res.json().catch(() => null);
  if (!res.ok || !said?.ok) throw new Error(said?.error || `memory answered ${res.status}`);
  return said.data;
}

/// The newest rows CFO wrote for the person at this page. Throws when memory
/// did not answer: "could not read" is not "nothing remembered".
export async function memoryRows(page = globalThis) {
  const data = await ask('list', { apps: ['cfo'], limit: 30 }, page);
  return Array.isArray(data) ? data : data?.results ?? [];
}

export const forgetRow = (id, page = globalThis) => ask('delete', { id }, page);
