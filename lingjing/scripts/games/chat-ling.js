// Shared model turns in the game session.
export const refusalOf = (reply) => (['absent', 'unavailable'].includes(reply?.status) ? reply.status : null);

const SKILL = 'lingjing';
const POLL_MS = 500;
export const TIMEOUT_MS = 25000;

let apiP = null;
const api = () => (apiP ??= import('/shared/api.js'));
const channel = (url, init) => globalThis.LinggenChannel.fetch(url, init);
const post = (url, body) => channel(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** The model a session is bound to, as the engine assembles its prompt: { provider, id }. */
async function boundModel(sid) {
  const res = await channel(`/api/chat/system-prompt?project_root=&agent_id=ling&session_id=${encodeURIComponent(sid)}`);
  if (!res.ok) return null;
  const { provider, model_id } = await res.json();
  return { provider, id: model_id };
}

/** The guesser's lines to the player in the session so far (`[row, text]` pairs, oldest first). */
async function linesOf(sid, agent) {
  const { fetchSessionMessages } = await api();
  const rows = await fetchSessionMessages(SKILL, sid).catch(() => []);
  return rows.filter(([m]) => m?.from === agent && m.to === 'user');
}

/** The guesser's first line past the `seen` they had said before this look, or null: the chat holds
    the day, so an earlier line of hers is never taken for this look's answer. */
export const replyPast = (said, seen) => (said.length > seen ? said[seen][1] : null);

async function replyAfter(sid, agent, seen, deadline, signal) {
  while (performance.now() < deadline) {
    if (signal?.aborted) throw new Error('left');
    await new Promise((r) => setTimeout(r, POLL_MS));
    const text = replyPast(await linesOf(sid, agent), seen);
    if (text != null) return { text };
  }
  throw new Error('timeout');
}

export const lookTurn = ({ sid, agent, text, model = null }) => ({
  project_root: '', agent_id: agent, message: text, session_id: sid, skill_name: SKILL, ...(model ? { model_id: model } : {}),
});

export async function askInChat({ sid, agent = 'yinyue', text, model = null, signal, timeoutMs = TIMEOUT_MS }) {
  const t0 = performance.now();
  // A board's turn is play, and play never waits on the chat (Hanli 2026-11-04, replacing 09-17's queue-behind for this
  // case): Ling's question still open in this chat is skipped first, as its own 跳过 does.
  await skipLingAsk(sid).catch(() => 0);
  const seen = (await linesOf(sid, agent)).length;
  const res = await post('/api/chat', lookTurn({ sid, agent, text, model }));
  if (!res.ok) throw new Error(`chat ${res.status}`);
  const refused = refusalOf(await res.json().catch(() => null));
  if (refused) return { refused };
  const got = await replyAfter(sid, agent, seen, t0 + timeoutMs, signal);
  const bound = await boundModel(sid).catch(() => null);
  return { ...got, ms: Math.round(performance.now() - t0), model: bound };
}

/** The skip the AskUser card's own 跳过 sends (AskUserCard handleSkip): every question answered with nothing. */
export const skipAnswers = (questions) => (questions ?? []).map((_, i) => ({ question_index: i, selected: [], custom_text: null }));

/** Ling's AskUser still open in chat `sid` — Ling's only, this session's only — skipped the way the card's 跳过 skips
    it (POST /api/ask-user-response; the engine resolves it and broadcasts WidgetResolved, so the card closes and her
    turn goes on: on no answer SKILL.md has her stop). Answers how many were skipped. */
export async function skipLingAsk(sid, { fetchFn = channel } = {}) {
  if (!sid) return 0;
  const res = await fetchFn('/api/pending-ask-user');
  if (!res?.ok) return 0;
  const open = ((await res.json()) ?? []).filter((q) => q?.session_id === sid && q?.agent_id === 'ling' && q?.question_id);
  for (const q of open) {
    await fetchFn('/api/ask-user-response', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question_id: q.question_id, answers: skipAnswers(q.questions) }) });
  }
  return open.length;
}

/** Whether the page has a way to the engine at all. */
export async function reachable() {
  try {
    await api();
    return Boolean(globalThis.LinggenChannel?.fetch);
  } catch {
    return false;
  }
}
