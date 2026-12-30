// node scripts/same.mjs [--write]: has anybody moved? Everybody made before a new setting must come out the same with it left
// alone. Hashes the packed meshes, the joints and the pose of 80 people; `--write` keeps them in out/same.json, which is
// for this machine only (another's floats may differ in the last place). Exit 1 names whoever changed, and in which part.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { PEOPLE, KINDS, BODIES, folk, personOf, partsOf, meshPart, packMesh, poseOf, restOf, walk, wornBy } from '../index.mjs';
import { DESCRIBED } from '../described-final.mjs'; import { stateOf } from '../described.mjs'; import { params } from '../schema.mjs';
const all = [...DESCRIBED.map((d, i) => [`described ${i + 1}`, () => params(stateOf(d))]), ...Object.keys(PEOPLE).map((n) => [n, () => ({ person: personOf(PEOPLE[n]) })]), ...Object.keys(KINDS).flatMap((k) => BODIES.flatMap((b) => [1, 2, 3].map((s) => [`${k} ${b} ${s}`, () => ({ person: personOf(folk(s, k, b)) })])))];
const hash = (...v) => v.reduce((h, x) => h.update(x), createHash('sha256')).digest('hex').slice(0, 16), nums = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) + 0 : v));
if (!isMainThread) parentPort.on('message', (i) => { const { person, pose } = all[i][1](), { rig, parts } = partsOf(person), out = {}, worn = wornBy(person), q = pose ?? restOf(person);
  for (const p of parts) { const m = packMesh(meshPart(p, parts, 5.5)); out[p.name] = hash(m.P, new Uint8Array(m.I.buffer), nums([m.at, m.mat, m.cut && worn(m.name)])); } // by name: two with one name would hide each other, and there are none
  out.joints = hash(nums({ ...Object.fromEntries(['K', 'HD', 'hipY', 'shoulderY', 'T', 'UA', 'FA', 'EX', 'ER', 'my', 'height', 'pelvisY', 'spineY', 'neckY', 'headY'].map((k) => [k, rig[k]])), at: [-1, 1].map((s) => [rig.shoulder(s), rig.elbow(s), rig.wrist(s), rig.hip(s), rig.knee(s), rig.ankle(s), rig.eye(s)]) })); out.pose = hash(nums([poseOf(rig, q), poseOf(rig, walk(rig, q, 1.3))].map((m) => m.slice(0, 400))) /* the bones of a body; the one after them carries what is held */); parentPort.postMessage(out); });
else {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'out', 'same.json'), now = {}, t = Date.now(); let next = 0;
  await Promise.all(Array.from({ length: Math.max(2, Math.min(12, os.cpus().length - 2)) }, async () => { const w = new Worker(fileURLToPath(import.meta.url)); try { while (next < all.length) { const i = next++; now[all[i][0]] = await new Promise((ok, no) => { w.removeAllListeners(); w.once('message', ok); w.once('error', no); w.postMessage(i); }); } } finally { await w.terminate(); } }));
  const took = `${all.length} people, ${((Date.now() - t) / 1000).toFixed(0)} s`;
  if (process.argv.includes('--write')) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(now)); console.log(`written: ${took}`); }
  else { const was = JSON.parse(fs.readFileSync(file, 'utf8')); let moved = 0; for (const [n] of all) { const a = was[n] ?? {}, b = now[n], d = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]); if (d.length) { moved++; console.log(`${n}: ${d.join(', ')}`); } } console.log(moved ? `${moved} moved (${took})` : `nothing moved (${took})`); process.exitCode = moved ? 1 : 0; }
}
