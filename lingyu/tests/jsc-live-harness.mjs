// jsc-live-harness.mjs — scripts/live.mjs inside JavaScriptCore (the `jsc` shell): every recorded frame, the setup,
// and an instruction built from a Look reply and a guide. Started by tests/live.test.mjs:
//   jsc -m jsc-live-harness.mjs -- <frames.json> <look.json> <guide.md> <persona.md>
// It uses only what the jsc shell has (`read`, `print`, `arguments`, `quit`).
import { runLive } from './live-runner.mjs';
import { instructionFor } from '../scripts/live.mjs';

const [framesPath, lookPath, guidePath, personaPath] = arguments;
const results = runLive(JSON.parse(read(framesPath)));
const instruction = instructionFor({ persona: read(personaPath), look: JSON.parse(read(lookPath)), guide: read(guidePath), language: 'en' });
const failed = results.filter(r => !r.ok);
for (const r of failed) print('FAIL ' + r.name + ' :: ' + r.why);
print('jsc live: ' + (results.length - failed.length) + ' of ' + results.length + ' checks pass; instruction ' + instruction.length + ' characters');
print('INSTRUCTION ' + JSON.stringify(instruction));
if (failed.length || !results.length) quit(1);
