// jsc-apply-harness.mjs — runs the cases of apply-cases.json inside JavaScriptCore (the `jsc` shell), through the
// lesson's modules or through the phone bundle, and times a view on a big log. Started by jsc-apply-run.sh:
//   jsc -m jsc-apply-harness.mjs -- modules <cases> <first-meeting.json> <scenes.json> <ladder.json>... <reference.md>...
//   jsc -m jsc-apply-harness.mjs -- bundle <cases> <lingyu-rules.js>
//   jsc -m jsc-apply-harness.mjs -- time-modules <log.jsonl> <first-meeting.json> <scenes.json> <ladder.json>... <reference.md>...
//   jsc -m jsc-apply-harness.mjs -- time-bundle <log.jsonl> <lingyu-rules.js>
// It uses only what the jsc shell has (`read`, `print`, `arguments`, `quit`), no node: module.
import { runCases, moduleApi, bundleApi } from './apply-runner.mjs';

const [mode, first, ...rest] = arguments;
const NOW = '2026-11-09T00:00:00.000Z';

// The files after the first two: every `.json` is a ladder (its stem names it), every `.md` a reference.
function shippedFrom(files) {
  const [firstMeeting, scenes, ...rest] = files;
  const stem = file => file.slice(file.lastIndexOf('/') + 1).replace(/\.(md|json)$/, '');
  const named = {};
  const ladders = {};
  for (const file of rest) (file.endsWith('.json') ? ladders : named)[stem(file)] = file.endsWith('.json') ? JSON.parse(read(file)) : read(file);
  return { firstMeeting: JSON.parse(read(firstMeeting)), scenes: JSON.parse(read(scenes)), references: named, ladders };
}

function load(bundlePath) {
  (0, eval)(read(bundlePath)); // the bundle is a classic script: its `var Lingyu` lands in the global scope
  return Lingyu;
}

function report(results) {
  const failed = results.filter(r => !r.ok);
  for (const r of failed) print('FAIL ' + r.name + ' :: ' + r.why);
  print('jsc ' + mode + ': ' + (results.length - failed.length) + ' of ' + results.length + ' steps pass');
  if (failed.length || results.length === 0) quit(1);
}

function timeIt(api, logPath) {
  const log = read(logPath);
  const t0 = Date.now();
  api.open({ log });
  const t1 = Date.now();
  const out = api.call('view', { for: 'page' }, { now: NOW, device: 'phone-time', utcOffsetMinutes: 0, language: 'en', salt: 'ab', chats: {} });
  const t2 = Date.now();
  if (!out.reply.ok) { print('view refused: ' + JSON.stringify(out.reply)); quit(1); }
  print('time ' + mode + ': open ' + (t1 - t0) + ' ms, view ' + (t2 - t1) + ' ms, total ' + (t2 - t0) + ' ms, ' + log.split('\n').filter(Boolean).length + ' log lines, ' + log.length + ' characters, stage ' + out.reply.stage);
}

if (mode === 'modules') report(runCases(JSON.parse(read(first)), moduleApi(shippedFrom(rest))));
else if (mode === 'bundle') report(runCases(JSON.parse(read(first)), bundleApi(load(rest[0]))));
else if (mode === 'time-modules') timeIt(moduleApi(shippedFrom(rest)), first);
else if (mode === 'time-bundle') timeIt(bundleApi(load(rest[0])), first);
else { print('unknown mode ' + mode); quit(1); }
