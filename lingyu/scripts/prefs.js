// prefs.js — the page's own UI preferences (the tab it was on, the language and scene it last offered),
// kept in this browser under ONE key. Nothing about the lesson lives here: that is the student's records,
// reached only through door.js. A browser that refuses storage just starts from the defaults.
const KEY = 'lingyu:ui';

// Which text of the spoken lesson's consent (strings.js `live.consent`) the student agreed to, by its number. A text that says more takes
// the next number, and everyone is asked once more.
export const CONSENT = 2;

export function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}

export function savePrefs(patch) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadPrefs(), ...patch, v: 1 }));
  } catch { /* storage refused: the next visit starts from the defaults */ }
}
