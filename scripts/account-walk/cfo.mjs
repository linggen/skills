// CFO on the walk: the phone's doors, the agent's tools, and what the report page and Settings write.
import assert from 'node:assert/strict';

const b64 = (text) => Buffer.from(text).toString('base64');
const row = (mark) => JSON.stringify({ id: `${mark}-1`, date: '2026-11-20', amount: -42, merchant: `${mark} Grocer`, account: 'a1' });

/// What the report page keeps after an import, as its own modules write it.
const pageWrites = (mark) => `
  import { runBash } from '@/bash.js';
  import { CONFIG_SHELL, DATA_SHELL } from '@/data-root.js';
  import { Register, saveRegisterFile, updateJsonFile } from '@/lww.js';
  import { publishDue, dueFacts } from '@/quest.js';
  const put = (path, text) => runBash('mkdir -p "$(dirname "' + path + '")" && printf %s ' + btoa(text) + ' | base64 --decode > "' + path + '"');
  const reg = new Register('mac', JSON.parse((await runBash('cat "' + DATA_SHELL + '/edits.json" 2>/dev/null || echo null')) || 'null'));
  reg.set('ov:${mark.toLowerCase()} grocer', 'groceries');
  await saveRegisterFile(runBash, DATA_SHELL + '/edits.json', reg);
  await put(DATA_SHELL + '/ledger/2026.jsonl', ${JSON.stringify(`${row(mark)}\n`)});
  await put(DATA_SHELL + '/imports.json', ${JSON.stringify(JSON.stringify([{ id: mark, file: `${mark}.csv` }]))});
  await put(DATA_SHELL + '/report.json', ${JSON.stringify(JSON.stringify({ totals: { spend: 42 }, top_merchants: [{ merchant: `${mark} Grocer` }] }))});
  await updateJsonFile(runBash, CONFIG_SHELL, (cfg) => { cfg.currency = 'GBP'; cfg.goals = ['${mark} save for a boat']; cfg.category_overrides = { '${mark} old rule': 'dining' }; });
  await publishDue(runBash, dueFacts({ ledger: [1], accounts: {}, uncategorised: 1, investments: {} }));`;

async function phoneWrites(me) {
  const token = (await me.tool('cfo', 'PhoneSnapshot')).stdout.split('__CFO_CK__\n')[1].split('\n')[0];
  const blobs = ['ledger-2026', b64(`${row(me.mark)}\n`), 'edits', b64(JSON.stringify({ reg: {}, who: me.mark })), 'imports', b64(JSON.stringify([{ id: me.mark }])), 'report', b64(JSON.stringify({ top_merchants: [{ merchant: `${me.mark} Grocer` }] }))];
  const done = await me.tool('cfo', 'PhoneCommit', { token, blobs });
  assert.match(done.stdout, /__CFO_OK__/, done.text);
}

async function saveReport(me) {
  const saved = await me.tool('cfo', 'SaveReport', { symbol: 'AAPL', period: '2026-06-27', form: '8-K', filed: '2026-07-30', url: 'https://example.com/r', summary: 'Revenue $109.4B, up 16%; EPS $2.02, up 29% — a record June quarter.' });
  assert.equal(saved.exit, 0, saved.text);
}

async function read(me) {
  const snapshot = (await me.tool('cfo', 'PhoneSnapshot')).stdout;
  const part = (a, b) => snapshot.split(`${a}\n`)[1].split(`\n${b}`)[0].trim();
  const analysis = (await me.tool('cfo', 'LatestAnalysis')).stdout.trim();
  const portfolio = await me.tool('cfo', 'Investments');
  assert.equal(portfolio.exit, 0, portfolio.text);
  const page = await me.get('/apps/cfo/data/report.json');
  return { ledger: part('__CFO_LEDGER__', '__CFO_COMPANY_REPORTS__'), config: part('__CFO_CFG__', '__CFO_DISMISSED__'), analysis, page: page.status, pageConfig: (await me.get('/apps/cfo/config.json')).status };
}

export default {
  app: 'cfo',
  async seed(me) { await me.page('cfo', `${pageWrites(me.mark)}\nsay({});`); await saveReport(me); },
  read,
  empty: { ledger: '', config: '', analysis: '{}', page: 404, pageConfig: 404 },
  async use(me) {
    if (me.phone) await phoneWrites(me);
    else {
      const said = await me.page('cfo', `${pageWrites(me.mark)}\nconst cfg = JSON.parse(await runBash('cat "' + CONFIG_SHELL + '"')); say({ goals: cfg.goals, keys: Object.keys(cfg) });`);
      assert.deepEqual(said, { goals: [`${me.mark} save for a boat`], keys: ['currency', 'goals', 'category_overrides'] }, 'a config of its own, begun empty');
    }
    await saveReport(me);
    const now = await read(me);
    assert.ok(now.ledger.includes(me.mark) && now.analysis.includes(me.mark) && now.page === 200, JSON.stringify(now));
    if (!me.phone) assert.ok(now.config.includes(me.mark));
  },
  files: ['data/ledger/2026.jsonl', 'data/edits.json', 'data/imports.json', 'data/report.json', 'data/reports.json'],
  quests: null, // written by the page alone (the second account's, below)
  questsAtMac: 'cfo.json',
  shared: ['config.json'],
  homeWrites: [],
};
