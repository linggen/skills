// lingyu.js — the stub of the page: it mounts the chat the way cfo and lingjing do and nothing more.
// The screens and the page's door (Begin, End, Agree, Object, View) come with the page shell.
import '/shared/chat-bridge.js'; // sets window.LinggenUI

const SKILL = 'lingyu';

// `?save=<name>` binds the chat to a scratch data folder (SKILL.md session-params), never the student's own.
const scratch = (() => {
  const name = new URLSearchParams(globalThis.location.search).get('save');
  return name && /^[a-z0-9][a-z0-9_-]{0,31}$/.test(name) ? name : null;
})();

async function mountChat() {
  try {
    await window.LinggenUI.mount(document.getElementById('chat-panel'), {
      skillName: SKILL,
      agentId: 'ling',
      title: '灵语 · Lingyu',
      params: scratch ? { save: scratch } : undefined,
    });
  } catch (e) {
    console.error('[lingyu] chat mount failed', e);
  }
}

mountChat();
