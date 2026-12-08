// Which of 灵境's tools are Yinyue's: every tool a model is offered is either
// withheld from her (a story move, Ling's alone: place.yinyue.withhold) or
// sorted here as hers. A new tool must be sorted on purpose — the engine
// gives her every tool the place does not withhold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const front = fs.readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)[1];

/* Hers on a turn the person asked her: settings, saves, starting over. */
const HERS = ['Story', 'Guide', 'Lang', 'Restart', 'Undo', 'Unstick', 'Saves', 'Save', 'Load', 'Forget', 'Worlds', 'Travel'];

/* The tools a model is offered: every declared tool that is not the page's own. */
function modelTools() {
  const block = front.slice(front.search(/^tools:\s*$/m));
  const entries = block.split(/^  - name: /m).slice(1);
  return entries
    .map(e => ({ name: e.split(/\s/)[0], pageOnly: /^    page_only: true\s*$/m.test(e) }))
    .filter(t => !t.pageOnly)
    .map(t => t.name);
}

function withheld() {
  const line = front.match(/^  yinyue:\r?\n(?:    [^\n]*\r?\n)*?    withhold: \[([^\]]*)\]/m);
  assert.ok(line, 'place.yinyue.withhold is declared');
  return line[1].split(',').map(s => s.trim()).filter(Boolean);
}

test('every model-facing tool is withheld from her or sorted as hers', () => {
  const kept = new Set(withheld());
  const hers = new Set(HERS);
  for (const name of modelTools()) {
    assert.ok(kept.has(name) !== hers.has(name), `${name}: sort it into withhold or HERS (exactly one)`);
  }
});

test('the withhold list names only tools that exist', () => {
  const tools = new Set(modelTools());
  for (const name of [...withheld(), ...HERS]) assert.ok(tools.has(name), `${name} is no model-facing tool`);
});

test('the story moves are withheld', () => {
  const kept = new Set(withheld());
  for (const move of ['Look', 'Resolve', 'Move', 'Enter', 'Go', 'Remember']) assert.ok(kept.has(move), move);
});
