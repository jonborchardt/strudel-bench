// node scripts/freeze.mjs: the described people as pictures, in benchmark/final/: <n>-face.webp, <n>-side.webp and
// <n>-body.webp, and index.json with the links they were drawn from. Drawn anew each time; what they were is in git.
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { open, portraits } from './studio.mjs'; import { params, decode } from '../schema.mjs'; import { linkOf } from '../described.mjs'; import { DESCRIBED, MORE } from '../described-final.mjs'; import { ORDINARY } from '../ordinary.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'benchmark', 'final'), list = [], index = { version: 'final', commit: execSync('git rev-parse HEAD', { cwd: root }).toString().trim(), date: new Date().toISOString().slice(0, 10) };
for (const [pre, name, people] of [['', 'links', DESCRIBED], ['o', 'ordinary', ORDINARY], ['m', 'more', MORE]]) { index[name] = people.map(linkOf); index[name].forEach((l, i) => list.push({ n: `${pre}${i + 1}`, ...params(decode(l)) })); }
const { page, close } = await open({ people: Object.fromEntries(list.map((p) => [p.n, p.person])), coarse: 1.4, out: path.join(root, 'out', 'cut') });
try {
  const shots = await portraits(page, list, true);
  fs.mkdirSync(dir, { recursive: true }); for (const [f, b] of shots) fs.writeFileSync(path.join(dir, f), Buffer.from(b, 'base64')); fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 1) + '\n'); console.log(`${shots.length} pictures in ${dir}`);
} finally { await close(); }
