// node scripts/freeze.mjs <version>: the described people of a version as pictures that no later change can touch, in
// benchmark/<version>/: <n>-face.webp and <n>-body.webp, and index.json with the links they were drawn from.
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { open, portraits } from './studio.mjs'; import { params, decode } from '../schema.mjs'; import { linkOf } from '../described.mjs';
const SETS = { v5: [['', '../described-v5.mjs', 'DESCRIBED5'], ['o', '../ordinary-v5.mjs', 'ORDINARY5'], ['m', '../described-v5.mjs', 'MORE5']], v4: [['', '../described-v4.mjs', 'DESCRIBED4'], ['o', '../ordinary-v4.mjs', 'ORDINARY4'], ['m', '../described-v4.mjs', 'MORE4']], 'v3-more': [['', '../described-more.mjs', 'MORE3']], v1: [['', '../described.mjs', 'DESCRIBED']], v3: [['', '../described-v3.mjs', 'DESCRIBED3'], ['o', '../ordinary-v3.mjs', 'ORDINARY3']], v2: [['', '../described-v2.mjs', 'DESCRIBED2'], ['o', '../ordinary.mjs', 'ORDINARY']] }; // prefix of the pictures, module, its list
const version = process.argv[2], root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'benchmark', version ?? ''); if (!SETS[version]) throw new Error(`which version? one of ${Object.keys(SETS)}`); if (fs.existsSync(dir)) throw new Error(`${dir} is there already: a frozen version stays as it is`);
const list = [], index = { version, commit: execSync('git rev-parse HEAD', { cwd: root }).toString().trim(), date: new Date().toISOString().slice(0, 10) };
for (const [pre, file, name] of SETS[version]) { const m = await import(file), links = m[name].map(linkOf); index[pre ? name.toLowerCase() : 'links'] = links; links.forEach((l, i) => list.push({ n: `${pre}${i + 1}`, ...params(decode(l)) })); }
const { page, close } = await open({ people: Object.fromEntries(list.map((p) => [p.n, p.person])), coarse: 1.4, out: path.join(root, 'out', 'cut') });
try {
  const shots = await portraits(page, list, !/^v[12]$/.test(version));
  fs.mkdirSync(dir, { recursive: true }); for (const [f, b] of shots) fs.writeFileSync(path.join(dir, f), Buffer.from(b, 'base64')); fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 1) + '\n'); console.log(`${shots.length} pictures in ${dir}`);
} finally { await close(); }
