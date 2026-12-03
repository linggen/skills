// bash.js — the one path CFO's pages use to run a shell command: as the account
// the page was opened for (page-account.js). The report page imports it; the
// Settings page's classic script loads it when it first needs a command.
import { pageAccount } from './page-account.js';

export const { runBash } = pageAccount('cfo');
