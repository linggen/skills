// mac-door.mjs — whether the engine's own doors on loopback speak for the account this command is of.
//
// The same file in every app whose commands tell the engine something (the activity log, a topic);
// tests/page-account.test.mjs at the repo root holds the copies together: change all of them or none.
//
// A request a command makes to 127.0.0.1 is this Mac's own use: what it writes goes to the account
// signed in here now. A command runs for whoever asked — a paired phone of another account too — so
// it asks first whether the two are one account, by the one thing it is told: its data folder.

/// True when a loopback request of this command writes to its own account. An engine that names no
/// folder serves one account. No answer is a no.
export async function doorIsOurs(app, { env = process.env, fetchFn = globalThis.fetch } = {}) {
  const mine = env.LINGGEN_APP_DATA;
  if (!mine) return true;
  try {
    const res = await fetchFn(`http://127.0.0.1:${env.LINGGEN_PORT || '9527'}/api/bash`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project_root: '/tmp', command: 'printf %s "$LINGGEN_APP_DATA"', skill_name: app }),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok && (await res.json()).stdout === mine;
  } catch {
    return false;
  }
}
