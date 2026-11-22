// jsc-harness.mjs — runs every case of cases.json inside JavaScriptCore (the `jsc` shell), with
// the core loaded as ES modules. Started by jsc-run.sh: `jsc -m jsc-harness.mjs -- <cases.json>`.
// It uses only what the jsc shell has (`read`, `print`, `arguments`, `quit`), no node: module.
import * as core from '../index.mjs';
import { check, opNames } from './case-runner.mjs';

const file = JSON.parse(read(arguments[0]));
const { sets, cases } = file;
let failed = 0;
for (const c of cases) {
  const result = opNames.includes(c.op) ? check(c, sets, core) : { ok: false, why: 'unknown op ' + c.op };
  if (!result.ok) {
    failed++;
    print('FAIL ' + c.name + ' :: ' + result.why);
  }
}
const kinds = Object.keys(core.kinds).length;
print('jsc: ' + (cases.length - failed) + ' of ' + cases.length + ' cases pass; core loaded ' + Object.keys(core).length + ' exports, ' + kinds + ' record kinds');
if (failed || cases.length === 0) quit(1);
