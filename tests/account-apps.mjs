// The apps and their accounts, as the tests of this folder hold them: each app's root module (the one file that says
// where its data is), and the apps that declare `data: per-account`. An app joins DECLARED when scripts/account-walk.mjs
// has walked it as a second account and as another account's phone; the walk is what proves the word.

/// app -> its root module, relative to the app folder
export const ROOTS = {
  lingyu: 'scripts/store.mjs',
  health: 'scripts/data-root.mjs',
  cfo: 'scripts/data-root.js',
  dj: 'scripts/data-root.js',
  'apple-shifu': 'scripts/data-root.js',
  lingjing: 'scripts/data-root.mjs',
};

/// The apps that keep each account's data apart. Not here: apple-shifu, which shows and cleans this Mac itself, and
/// pulse: both are the home account's alone.
export const DECLARED = ['cfo', 'dj', 'health', 'lingjing', 'lingyu'];
