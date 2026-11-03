// Every shipped lab, solved: `node app/ui/bench/test/labs.test.mjs`
//
// A lab reaches the library only if a script finishes it here. Each lab in
// `content/labs` needs a solution in `solutions.mjs` under its id; a lab with
// no solution, or one whose tasks don't all pass, fails this test.
//
// It also checks that a lab starts with work left to do, so a lab that grades
// itself as finished before the student touches it can't ship either.

import { createNetwork } from '../engine.js';
import { labFromToml } from './toml.mjs';
import { SOLUTIONS } from './solutions.mjs';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const labsDir = join(here, '../../../../content/labs');

const files = readdirSync(labsDir).filter(f => f.endsWith('.toml')).sort();
assert.ok(files.length >= 25, `expected the shipped labs, found ${files.length}`);

let solved = 0;
const missing = [];

for (const file of files) {
  const id = file.replace(/\.toml$/, '');
  const lab = labFromToml(readFileSync(join(labsDir, file), 'utf8'));
  assert.equal(lab.id, id, `${file}: its id should match the file name`);
  assert.ok(lab.title, `${file}: needs a title`);
  assert.ok(lab.summary, `${file}: needs a summary`);
  assert.ok(lab.tasks.length >= 3, `${file}: a chapter lab wants at least three tasks`);
  for (const [n, t] of lab.tasks.entries()) {
    assert.ok(t.text, `${id}: task ${n + 1} needs text`);
    assert.ok(t.check && Object.keys(t.check).length === 1, `${id}: task ${n + 1} needs exactly one check`);
  }

  const solve = SOLUTIONS[id];
  if (!solve) { missing.push(id); continue; }

  let net;
  try {
    net = createNetwork(lab, { booted: lab.booted });
  } catch (e) {
    throw new Error(`${id}: the bench won't build: ${e.message}`);
  }
  net.tick(30000); // what a student waits through: the devices booting
  const before = net.tasks().map(t => t.done);
  assert.ok(before.includes(false), `${id}: every task already passes before the student starts`);

  try {
    solve(net);
  } catch (e) {
    throw new Error(`${id}: the solution threw: ${e.message}`);
  }
  net.tick(2000);

  const after = net.tasks();
  const failed = after.map((t, n) => [n + 1, t]).filter(([, t]) => !t.done);
  assert.deepEqual(
    failed.map(([n, t]) => `task ${n}: ${t.text.slice(0, 60)}`),
    [],
    `${id}: the solution left ${failed.length} of ${after.length} task(s) unfinished`,
  );
  solved++;
}

assert.deepEqual(missing, [], `these labs have no solution to prove they work: ${missing.join(', ')}`);
console.log(`${solved} labs solved, every task passing`);
