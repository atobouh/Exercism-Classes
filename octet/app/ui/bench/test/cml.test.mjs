// Every shipped lab exports to a CML topology that hangs together:
//   node app/ui/bench/test/cml.test.mjs [folder to write the files to]
import { createNetwork } from '../engine.js';
import { toCML } from '../cml.js';
import { labFromToml } from './toml.mjs';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../../../content/labs');
let done = 0, big = 0;
for (const file of readdirSync(dir).filter(f => f.endsWith('.toml')).sort()) {
  const lab = labFromToml(readFileSync(join(dir, file), 'utf8'));
  const { yaml, heavy } = toCML(createNetwork(lab, { booted: true }));
  assert.match(yaml, /^lab:\n  title: /, file);
  const nodes = yaml.slice(yaml.indexOf('\nnodes:')); // the notes name both on purpose
  assert.doesNotMatch(nodes, /\$9\$|GigabitEthernet|FastEthernet/, `${file}: an Octet port name or placeholder survived`);
  // every link joins two interfaces that exist, and none is used twice
  const have = new Set();
  let node = '';
  for (const line of yaml.split('\n')) {
    const n = /^  - id: (n\d+)$/.exec(line); if (n) node = n[1];
    const i = /^      - \{ id: (i\d+),/.exec(line); if (i) have.add(`${node}.${i[1]}`);
  }
  const used = new Set();
  for (const [, n1, i1, n2, i2] of yaml.matchAll(/n1: (n\d+), i1: (i\d+), n2: (n\d+), i2: (i\d+)/g)) for (const end of [`${n1}.${i1}`, `${n2}.${i2}`]) {
    assert.ok(have.has(end), `${file}: link to a missing interface ${end}`);
    assert.ok(!used.has(end), `${file}: ${end} is cabled twice`);
    used.add(end);
  }
  if (process.argv[2]) writeFileSync(join(process.argv[2], file.replace('.toml', '.yaml')), yaml);
  if (heavy > 5) big++;
  done++;
}
console.log(`cml: ${done} labs export${big ? `, ${big} need more than CML Free's 5 routers and switches` : ''}`);
