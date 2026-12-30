// node scripts/verify.mjs <entries.json> [--draw dir]: is a translation (TRANSLATE.md) usable, and does the figure do what
// it claims? The file is one entry or a list of { text, from, near, no, want }. `--draw` leaves <n>-face.webp, <n>-side.webp and <n>-body.webp. Exit 1 if an entry cannot be used.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { parseArgs } from 'node:util';
import { faults, settle } from '../translate.mjs'; import { verify } from '../verify.mjs'; import { stateOf } from '../described.mjs'; import { params } from '../schema.mjs'; import { open, portraits } from './studio.mjs'; import { check } from './check.mjs';
const { values: o, positionals: [file] } = parseArgs({ allowPositionals: true, options: { draw: { type: 'string' }, coarse: { type: 'string', default: '2' } } }), list = [JSON.parse(fs.readFileSync(file, 'utf8'))].flat(), good = [];
list.forEach((e, i) => {
  const bad = typeof e.text === 'string' ? faults(e) : ['"text" is missing']; let rows = []; if (!bad.length) try { rows = verify(settle(e)); good.push([i + 1, settle(e)]); } catch (x) { bad.push(x.message); }
  console.log(`\n${i + 1}. ${String(e.text).slice(0, 60)}...`); for (const b of bad) { console.log(`  CANNOT BE USED: ${b}`); process.exitCode = 1; } if (!bad.length) for (const c of check(params(stateOf(settle(e))).person)) console.log(`  LOOK at the ${c}`); for (const r of rows) console.log(`  ${r.ok ? 'holds' : 'FAILS'}  "${r.phrase}": ${r.measure} is ${r.got}, wanted ${r.want}`);
});
if (o.draw && good.length) { const all = good.map(([n, e]) => ({ n: String(n), ...params(stateOf(e)) })), { page, close } = await open({ people: Object.fromEntries(all.map((p) => [p.n, p.person])), coarse: +o.coarse, out: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'out', 'cut') });
  try { fs.mkdirSync(o.draw, { recursive: true }); for (const [f, b] of await portraits(page, all, true)) { fs.writeFileSync(path.join(o.draw, f), Buffer.from(b, 'base64')); console.log(path.join(o.draw, f)); } } finally { await close(); } }
