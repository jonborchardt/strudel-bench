// node scripts/check.mjs [seeds]: is everybody whole? Looks at meshes and solids for what a picture may hide: triangles that are
// no triangles, normals facing in, crumbs left loose, hair that begins in the air, feet off the floor, a cheek with a crease
// in it. People are seeds of every kind, and every setting of the face and the build pushed to both of its ends.
import os from 'node:os'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { KINDS, BODIES, folk, personOf, partsOf, meshPart, restOf, poseOf } from '../index.mjs'; import { frontOf } from '../solids.mjs'; import { GROUPS } from '../schema.mjs';
const STRIDE = 16, { max, min, abs, hypot, sin, cos } = Math;
/** The parts that must be one piece; what is not here (laces, teeth, beads, mended cloth) may be many. */
const ONE = /^(skin|hair|beard|hat|main|coat|gown|tunic|trousers|torso|skintorso|vest|apron|tank)$/;
/** How sharply the side of the face caves in: the radius against its neighbours a centimetre round, worst case, over cheek and jaw. */
export function crease({ rig: { HD, K, my }, parts }, long = 1) { // `long`: the jaw's length. Under its edge is the throat and no cheek
  const skin = parts.find((q) => q.name === 'skin').f, r = (a, y) => frontOf((x, _, z) => skin(HD[0] + K * (z * sin(a) + x * cos(a)), HD[1] + K * y, HD[2] + K * (z * cos(a) - x * sin(a))) / K, 0, 0, 26); let worst = 0, where = null;
  for (const s of [-1, 1]) for (let a = 0.72; a < 1.2; a += 0.09) for (let y = max(my - 1.5, 1.2 - 16.8 * long); y < -4.5; y += 0.5) { const m = r(s * a, y), d = max(r(s * a, y - 1) + r(s * a, y + 1) - 2 * m, r(s * (a - 0.075), y) + r(s * (a + 0.075), y) - 2 * m); if (d > worst) { worst = d; where = [+(s * a).toFixed(2), +y.toFixed(1)]; } }
  return { worst, where };
}
/** The cut hair is looked at again in. Braids and locks are about as thick as a cell of the quick one and come out torn by it: over 240 people this one finds fault with the same hair as 1.4 does (2.2 and 1.6 each tear a tip of their own). */
const FINE = 2.5;
/** What is wrong with the triangles of one part, by what it is: { inward, flat, loose }, in words. Hair's `inward` and `loose` count only if a finer cut has them as well. */
export function torn(part, parts, coarse, { V, I } = meshPart(part, parts, coarse)) {
  const n = V.length / STRIDE, found = {}; let inside = 0, flat = 0; const up = new Int32Array(n).map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * STRIDE, I[t + 1] * STRIDE, I[t + 2] * STRIDE], u = [0, 1, 2].map((j) => V[b + j] - V[a + j]), v = [0, 1, 2].map((j) => V[c + j] - V[a + j]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...x); up[root(I[t])] = root(I[t + 1]); up[root(I[t + 1])] = root(I[t + 2]); if (l < 1e-7) { flat++; continue; } if ([0, 1, 2].reduce((s, j) => s + x[j] / l * (V[a + 3 + j] + V[b + 3 + j] + V[c + 3 + j]) / 3, 0) < -0.35) inside++; }
  if (ONE.test(part.name) /* what is thinner than a coarse cell has no side */ && inside > max(3, I.length / 3 * 0.02)) found.inward = `${inside} of ${I.length / 3} triangles face in`; if (flat > I.length / 3 * 0.1) found.flat = `${flat} of ${I.length / 3} triangles have no area`;
  if (ONE.test(part.name) && !part.locks) { const size = new Map(); for (let i = 0; i < n; i++) size.set(root(i), (size.get(root(i)) ?? 0) + 1); const crumbs = [...size.values()].sort((a, b) => b - a).slice(1).filter((s) => s > 2 && s < n * 0.04).length; if (crumbs) found.loose = `${crumbs} loose bits`; }
  if (part.name === 'hair' && coarse > FINE && (found.inward || found.loose)) { const again = torn(part, parts, FINE); for (const k of ['inward', 'loose']) if (!again[k]) delete found[k]; }
  return found;
}
/** What is wrong with one person, in words; nothing wrong is an empty list. */
export function check(settings, coarse = 5) {
  const person = personOf(settings), made = partsOf(person), { rig, parts } = made, bad = [], K = rig.K, B = poseOf(rig, restOf(person)); let low = 99;
  for (const part of parts) { const mesh = meshPart(part, parts, coarse), { V, I } = mesh, n = V.length / STRIDE, say = (s) => bad.push(`${part.name}: ${s}`); if (!I.length) { if (ONE.test(part.name)) say('empty'); continue; }
    if (!V.every(Number.isFinite)) { say('not a number in it'); continue; }
    Object.values(torn(part, parts, coarse, mesh)).forEach(say);
    if (part.locks) { const from = parts.filter((q) => /^(hair|skin|beard)$/.test(q.name) && q !== part).map((q) => q.f), loose = /^stache/.test(part.name) ? 0 /* one lies on another */ : part.locks.filter(({ P: [[x, y, z]] }) => min(...from.map((f) => f(x, y, z))) > 0.8 * K).length; if (loose) say(`${loose} locks begin in the air`); }
    if (/^(boot|sole|skinfoot|peg)/.test(part.name)) for (let i = 0; i < n; i++) { const o = i * STRIDE; let y = 0; for (let j = 0; j < 3; j++) { const b = V[o + 10 + j] * 16, w = V[o + 13 + j]; if (w) y += w * (B[b + 1] * V[o] + B[b + 5] * V[o + 1] + B[b + 9] * V[o + 2] + B[b + 13]); } low = min(low, y); } }
  if (low < 90 && abs(low) > 1.6) bad.push(`feet: ${low.toFixed(1)} cm off the floor`);
  const c = crease(made, person.head.jawLength); if (c.worst > 1.25) bad.push(`face: a crease of ${c.worst.toFixed(2)} at ${c.where}`);
  return bad;
}
const NEAR = { beard: { style: 'none', moustache: false }, head: { width: 0.92, jaw: 0.92, boxy: false, lines: 0, cheek: 0.8, ridge: 0.8 }, build: { neck: 12, neckR: 6.4, shoulders: 20.5, chest: 19.5, waist: 17, hips: 17.5, belly: 12.5, chestDepth: 13, hipDepth: 14.5, stride: 9, thigh: 8.2, shin: 6, armR: 4.6, headForward: 3.5 }, outfit: { style: 'tee' } };
const put = (p, path, v) => { const o = structuredClone(p), k = path.split('.'), l = k.pop(); let t = o; for (const x of k) t = t[x] ??= {}; t[l] = v; return o; };
/** [name, settings]: seeds of every kind, both ends of every number of the head and the build, and many ends at once. */
export function everybody(seeds = 2) {
  const list = Object.keys(KINDS).flatMap((k) => BODIES.flatMap((b) => Array.from({ length: seeds }, (_, i) => [`${k} ${b} ${i + 1}`, folk(i + 1, k, b)]))), nums = GROUPS.flatMap((g) => g.items).filter((c) => c.max !== undefined && /^(build|head|eyes|nose|mouth|ears|hair|uneven)\./.test(c.path) && c.path !== 'build.scale');
  for (const c of nums) for (const [w, v] of [['least', c.min], ['most', c.max]]) list.push([`${c.path} ${w}`, put(NEAR, c.path, v)]);
  const face = nums.filter((c) => /^(head|nose|eyes|mouth)\./.test(c.path)); for (let i = 0; i < 40; i++) { let p = NEAR; face.forEach((c, j) => { const h = ((i + 1) * 0.618034 * (j + 1) + j * 0.324718) % 1; if (h < 0.35) p = put(p, c.path, h < 0.17 ? c.min : c.max); }); list.push([`ends together ${i + 1}`, p]); }
  return list;
}
if (!isMainThread) parentPort.on('message', (p) => { let r; try { r = check(p); } catch (e) { r = [`threw ${e.message}`]; } parentPort.postMessage(r); });
/** Everybody on worker threads: { name: [what is wrong] } of those with something wrong. */
export async function checkAll(list, threads = max(2, min(10, os.cpus().length - 2))) { const out = {}; let next = 0; await Promise.all(Array.from({ length: threads }, async () => { const w = new Worker(fileURLToPath(import.meta.url)); try { while (next < list.length) { const [n, p] = list[next++]; const r = await new Promise((ok, no) => { w.removeAllListeners(); w.once('message', ok); w.once('error', no); w.postMessage(p); }); if (r.length) out[n] = r; } } finally { await w.terminate(); } })); return out; }
if (isMainThread && process.argv[1] && fileURLToPath(import.meta.url) === (await import('node:path')).resolve(process.argv[1])) { const list = everybody(+process.argv[2] || 2), t = Date.now(), out = await checkAll(list); for (const [n, r] of Object.entries(out)) console.log(`${n}\n    ${r.join('\n    ')}`); console.log(`${list.length} people, ${Object.keys(out).length} with something wrong, ${((Date.now() - t) / 1000).toFixed(0)} s`); process.exitCode = Object.keys(out).length ? 1 : 0; }
