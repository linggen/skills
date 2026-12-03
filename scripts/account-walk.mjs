// account-walk.mjs — every app, used by three accounts on one Mac, on a real engine.
//
//   node scripts/account-walk.mjs <path to a ling binary> [--declare=a,b] [--only=a,b] [--keep] [--selftest]
//
// All data follows the account (the engine's doc/product-spec.md, principle 9). The walk installs the apps of this
// checkout on a scratch home, starts the engine given on it (its own port, no network, a made-up linggen.dev and
// model), and uses them as three accounts do:
//   the home account     signed in at the Mac first: it seeds each app with data that carries its own mark
//   a second account     signed in at the Mac after it
//   a friend's account   on a paired phone, over the LAN, at the edit level
// For every app that declares `data: per-account`, each of the two others starts from empty, works through the app's
// real doors, reads only its own, and leaves files only in its own root; what the home account's places hold is then
// byte for byte what it was. An app that declares nothing is shut to both at every one of its doors. At the end the
// home account reads its own data as before. No binary given: skipped, said so, exit 0.
//
//   --declare   walk these apps as if their SKILL.md declared it (before it does)
//   --selftest  an app is changed, in the scratch copy, to keep its data in its own folder whoever asks: the walk
//               must fail, and then this passes
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRIEND, HOME, MARK, SECOND, changes, homePlaces, makeWorld, openPlaces, person, settled, signIn, walk } from './account-walk/world.mjs';

const APPS = ['lingyu', 'lingjing', 'health', 'cfo', 'dj', 'apple-shifu'];
const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.filter((a) => a.startsWith(`--${name}=`)).flatMap((a) => a.split('=')[1].split(','));
const given = args.find((a) => !a.startsWith('--'));
const ling = given && path.resolve(given);

if (!ling) {
  console.log('account walk: SKIPPED — give it an engine: node scripts/account-walk.mjs <path to ling>');
  process.exit(0);
}
if (!fs.existsSync(ling)) {
  console.error(`account walk: no engine at ${ling}`);
  process.exit(2);
}

const only = flag('only');
const apps = only.length ? APPS.filter((a) => only.includes(a)) : APPS;
const selftest = args.includes('--selftest');

/* The seeded mistake: Health keeps its data in its own folder, whichever folder it is told. */
const mistake = (skills) => {
  const file = path.join(skills, 'health/scripts/data-root.mjs');
  const text = fs.readFileSync(file, 'utf8');
  const broken = text.replace('env.LINGGEN_APP_DATA || legacyData(env)', 'legacyData(env)');
  assert.notEqual(broken, text, 'the seeded mistake no longer fits health/scripts/data-root.mjs');
  fs.writeFileSync(file, broken);
};

let checks = 0;
const failures = [];
async function check(what, fn) {
  checks += 1;
  try {
    await fn();
    console.log(`  ok   ${what}`);
  } catch (e) {
    failures.push(what);
    console.log(`  FAIL ${what}\n       ${String(e?.message ?? e).split('\n').slice(0, 14).join('\n       ')}`);
  }
}

const toolsOf = (skills, app) => [...fs.readFileSync(path.join(skills, app, 'SKILL.md'), 'utf8').matchAll(/^ {2}- name: (\w+)$/gm)].map((m) => m[1]);
const within = (world, file) => path.relative(world.root, file);

/* An account's whole folder, as paths under it. */
const ownFiles = (world, who) => [...walk(world.accountRoot(who))].map((f) => path.relative(world.accountRoot(who), f)).sort();

/* What an app that declares nothing answers another account: not yours, at every door. */
async function shut(world, me, app) {
  const asks = [
    ['GET', `/apps/${app}/scripts/index.html`], ['GET', `/apps/${app}/data/latest.json`], ['GET', `/api/quests/${app}`],
    ['POST', '/api/bash', { project_root: '/tmp', command: 'echo ran', skill_name: app }],
    ...toolsOf(world.skills, app).map((t) => ['POST', `/api/skills/${app}/tools/${t}`, {}]),
  ];
  for (const [method, url, body] of asks) {
    const r = await me.call(method, url, body);
    assert.equal(r.status, 403, `${method} ${url}: ${r.status} ${r.text.slice(0, 200)}`);
  }
  const listed = await me.get('/api/skills');
  assert.ok(!(listed.json ?? []).some((s) => s.name === app), `${app} is listed`);
  return asks.length;
}

/* One account that is not home, through every app. */
async function visit(world, walks, who, { phone }) {
  const me = person(world, who, { phone });
  const how = phone ? 'a phone of another account' : 'a second account at the Mac';
  console.log(`\n${how} (${who})`);
  const before = homePlaces(world);
  const untouched = () => {
    const now = changes(before, homePlaces(world));
    assert.deepEqual(now.map((c) => c.replace(world.root, '')), [], 'the home account\'s places and the apps\' folders are byte for byte what they were');
  };
  for (const w of walks) {
    if (!world.declared[w.app]) {
      await check(`${w.app}: shut at every door`, async () => { await shut(world, me, w.app); untouched(); });
      continue;
    }
    await check(`${w.app}: it starts from empty, and sees none of the home account's`, async () => { assert.deepEqual(await w.read(me, world), w.empty); untouched(); });
    await check(`${w.app}: it writes and reads its own`, async () => { await w.use(me, world); });
    await check(`${w.app}: what it wrote is in its own root, and nowhere else`, async () => {
      untouched();
      const mine = ownFiles(world, who);
      for (const f of w.files) assert.ok(mine.includes(`apps/${w.app}/${f}`), `apps/${w.app}/${f} is missing from ${JSON.stringify(mine.filter((x) => x.startsWith(`apps/${w.app}/`)).slice(0, 30))}`);
      const quests = w.quests ?? (phone ? null : w.questsAtMac);
      if (quests) assert.ok(mine.includes(`quests/${quests}`), `quests/${quests} is missing`);
    });
    await check(`${w.app}: the home account's files beside its data are not served to it`, async () => {
      for (const f of ['config.json', 'library.json', 'state/x.json', ...w.shared]) {
        const r = await me.get(`/apps/${w.app}/${f}`);
        assert.equal(r.status, 404, `${f}: ${r.status}`);
      }
    });
  }
  await check('its activity is its own log\'s or nobody\'s', async () => {
    const log = await me.get('/api/activity');
    assert.equal(log.status, 200, log.text);
    untouched();
  });
  return me;
}

/* A chat turn that calls an app's tool. */
async function turns(world, me, { runs }) {
  if (!world.declared.dj) return;
  await check(runs ? 'dj: a chat turn\'s tool writes its own library' : 'dj: a phone\'s chat turn runs no tool of the app, and nothing is written', async () => {
    const before = homePlaces(world), mine = JSON.stringify(ownFiles(world, me.who).filter((f) => f.startsWith('apps/')));
    const file = path.join(world.accountRoot(me.who), 'apps/dj/data/library.json');
    const sid = await me.session('dj').catch(() => null);
    const r = sid && await me.turn('dj', sid, 'Make me a list', [{ tool: 'CreatePlaylist', args: { name: `${me.mark} from chat` } }, { text: 'Done.' }]);
    const made = fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes(`${me.mark} from chat`);
    assert.equal(made, runs, `${r?.status} ${r?.text?.slice(0, 200)} heard ${r?.heard?.length}: ${r?.heard?.at(-1)?.slice(-600)}`);
    if (!runs) assert.equal(JSON.stringify(ownFiles(world, me.who).filter((f) => f.startsWith('apps/'))), mine);
    assert.deepEqual(changes(before, homePlaces(world)), []);
    for (const heard of r?.heard ?? []) me.clean(heard, 'what the model is told');
  });
}

/* A page left open while this Mac signs in to another account. */
async function pageLeftOpen(world, me) {
  for (const app of ['dj', 'cfo', 'health'].filter((a) => world.declared[a])) {
    await check(`${app}: a page left open runs nothing for the account signed in after it`, async () => {
      const account = path.join(world.linggen, 'account.toml');
      const said = await me.page(app, `
        import fs from 'node:fs';
        import { runBash } from '@/bash.js';
        await runBash('true');
        const was = fs.readFileSync(${JSON.stringify(account)}, 'utf8');
        fs.writeFileSync(${JSON.stringify(account)}, was.replaceAll('${me.who}', 'u-later'));
        const err = await runBash('echo in-memory > "$LINGGEN_APP_DATA/left-open"').then(() => null, (e) => String(e.message));
        fs.writeFileSync(${JSON.stringify(account)}, was);
        say({ err, reloads: globalThis.reloads, storage: globalThis.storageNow() });`, { storage: { [`${app}:ui`]: 'HOME-PREFS' } });
      assert.match(said.err ?? 'it ran', /another account/);
      assert.ok(said.reloads >= 1, 'the page starts again');
      assert.equal(said.storage[`${app}:ui`], undefined, 'what the page kept in the browser for the account before is put aside');
      assert.ok(!fs.existsSync(path.join(world.accountRoot('u-later'), 'apps', app, 'data/left-open')));
    });
  }
}

async function main() {
  const walks = [];
  for (const app of apps) walks.push((await import(`./account-walk/${app}.mjs`)).default);
  const world = await makeWorld({ ling, repo, apps, declare: flag('declare'), patch: selftest ? mistake : null });
  console.log(`engine ${world.engine.pid} on port ${world.port}, home ${world.home}`);
  try {
    await check('the engine works in the scratch home alone', async () => {
      const real = path.join(process.env.HOME, '.linggen');
      const { files, listens } = openPlaces(world);
      assert.ok(files.some((f) => f.startsWith(fs.realpathSync(world.linggen))), `no open file under ${world.linggen}`);
      assert.deepEqual(files.filter((f) => f.startsWith(`${real}/`)), [], 'an open file of the real home');
      assert.ok(listens.length > 0 && listens.every((l) => l.endsWith(`:${world.port}`)), `listens on ${listens}`);
      // A command it runs speaks to this engine, from this home.
      const r = await (await fetch(`${world.base}/api/bash`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project_root: '/tmp', command: 'printf "%s %s" "$HOME" "$LINGGEN_PORT"' }) })).json();
      assert.equal(r.stdout, `${world.home} ${world.port}`);
    });
    if (failures.length) return finish(world); // nothing else runs on an engine that is not where it should be

    // The home account, the first this Mac signs in to.
    signIn(world, HOME);
    const homeMe = person(world, HOME);
    console.log(`\nthe home account (${HOME})`);
    const asLeft = {};
    for (const w of walks) {
      await check(`${w.app}: seeded, and read back`, async () => {
        await w.seed(homeMe, world);
        asLeft[w.app] = await w.read(homeMe, world);
        assert.ok(JSON.stringify(asLeft[w.app]).includes(MARK[HOME]) || w.app === 'lingyu', JSON.stringify(asLeft[w.app]).slice(0, 300));
      });
    }
    if (failures.length) return finish(world);
    await settled(world);

    signIn(world, SECOND);
    const second = await visit(world, walks, SECOND, { phone: false });
    await turns(world, second, { runs: true });
    await pageLeftOpen(world, second);
    // The phone is used while the home account is signed in at the Mac, and while the second one is.
    const friendFirst = await visit(world, walks, FRIEND, { phone: true });
    signIn(world, HOME);
    await turns(world, friendFirst, { runs: false });
    await check('the second account\'s files hold nothing of the friend\'s, and the other way round', async () => {
      for (const [who, other] of [[SECOND, FRIEND], [FRIEND, SECOND]]) {
        for (const f of walk(world.accountRoot(who))) {
          const text = fs.readFileSync(f, 'utf8');
          for (const words of [MARK[other], MARK[HOME]]) assert.ok(!text.includes(words), `${within(world, f)} holds ${words}`);
        }
      }
    });
    await check('the made-up linggen.dev never saw one account\'s save under another\'s sign-in', async () => {
      for (const a of world.site.asked.filter((x) => x.path.startsWith('/api/saves/'))) {
        const who = a.token.replace(/^tok-/, '');
        assert.ok([HOME, SECOND].includes(who), `a save was asked for as ${who}`);
        for (const [id, words] of Object.entries(MARK)) if (id !== who) assert.ok(!a.body.includes(words), `${words} went up as ${who}`);
      }
    });

    console.log('\nthe home account again');
    const before = homePlaces(world);
    for (const w of walks) await check(`${w.app}: it reads its own data as before`, async () => assert.deepEqual(await w.read(homeMe, world), asLeft[w.app]));
    await settled(world);
    const wrote = changes(before, homePlaces(world)).map((c) => c.replace(`${world.linggen}/`, ''));
    console.log(`\nfiles the home account's own reading wrote: ${wrote.length ? wrote.join(', ') : 'none'}`);
    return finish(world);
  } finally {
    await world.stop();
    if (args.includes('--keep') || (failures.length && !selftest)) console.log(`kept: ${world.root}`);
    else world.remove();
  }
}

function finish() {
  console.log(`\n${checks} checks, ${failures.length} failed`);
  if (!selftest) return failures.length ? 1 : 0;
  const caught = failures.some((f) => f.startsWith('health:'));
  console.log(caught ? 'selftest: the seeded mistake was caught' : 'selftest: THE SEEDED MISTAKE WAS NOT CAUGHT');
  return caught ? 0 : 1;
}

process.exitCode = await main();
