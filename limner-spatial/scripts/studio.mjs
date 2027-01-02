// The headless half: people sculpted on worker threads and kept on disk, and a page on the real GPU to draw them in.
// `open({ people, coarse, out })` gives { page, close }; in the page, `LS` is the package and `CAST` the loaded people.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { PEOPLE, personOf, partsOf, meshPart, packMesh } from '../index.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), TYPES = { '.mjs': 'text/javascript', '.html': 'text/html' };

if (!isMainThread) { const known = {}; parentPort.on('message', ({ person, i, coarse }) => { const key = JSON.stringify(person), { parts } = (known[key] ??= partsOf(person)), m = packMesh(meshPart(parts[i], parts, coarse)); parentPort.postMessage(m, [m.P.buffer, m.I.buffer]); }); }

const source = () => ['solids', 'locks', 'rig', 'face', 'head', 'hair', 'body', 'wear', 'tailor', 'sculpt', 'pose', 'props', 'parts', 'theme', 'person'].map((n) => fs.readFileSync(path.join(root, n + '.mjs'), 'utf8')).join('');
const pack = (meshes) => { const d = meshes.map(({ P, I, ...o }) => ({ ...o, v: P.length, i: I.length })); let h = JSON.stringify(d); h = h.padEnd(Math.ceil(h.length / 4) * 4); const n = Buffer.alloc(4); n.writeUInt32LE(h.length); return Buffer.concat([n, Buffer.from(h), ...meshes.flatMap(({ P, I }) => [Buffer.from(P.buffer), Buffer.from(I.buffer)])]); };
/** name -> file of meshes, cut on `threads` workers; what has not changed since last time is read back. */
export async function sculptAll(people, coarse, out, threads = Math.max(2, Math.min(10, os.cpus().length - 2))) {
  fs.mkdirSync(out, { recursive: true }); const src = source(), files = {}, jobs = [], todo = {};
  for (const [name, p] of Object.entries(people)) { const person = personOf(p), f = path.join(out, `${name}-${createHash('sha1').update(src + JSON.stringify({ ...person, stance: 0 }) + coarse).digest('hex').slice(0, 10)}.bin`); files[name] = f; if (fs.existsSync(f)) continue; const { parts } = partsOf(person); todo[name] = new Array(parts.length); parts.forEach((q, i) => { const b = q.bounds; jobs.push({ name, person, i, size: (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]) / q.cell ** 3 }); }); }
  jobs.sort((a, b) => b.size - a.size); const t = Date.now(); if (jobs.length) await Promise.all(Array.from({ length: Math.min(threads, jobs.length) }, async () => { const w = new Worker(fileURLToPath(import.meta.url)); try { while (jobs.length) { const { name, person, i } = jobs.shift(); todo[name][i] = await new Promise((ok, no) => { w.removeAllListeners(); w.once('message', ok); w.once('error', no); w.postMessage({ person, i, coarse }); }); } } finally { await w.terminate(); } }));
  for (const [name, m] of Object.entries(todo)) fs.writeFileSync(files[name], pack(m)); if (Object.keys(todo).length) console.log(`sculpted ${Object.keys(todo).join(', ')} in ${((Date.now() - t) / 1000).toFixed(1)} s`); return files;
}
export async function open({ people = PEOPLE, coarse = 1, out, serve = {} }) {
  const files = await sculptAll(people, coarse, out), pw = createRequire(import.meta.url)('playwright-core'), browser = await pw.chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage(); page.on('pageerror', (e) => console.error(e.message)); page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  await page.route('**/*', (r) => { const p = new URL(r.request().url()).pathname, body = p === '/' ? '<!doctype html>' : p.startsWith('/_p/') ? fs.readFileSync(files[p.slice(4)]) : fs.readFileSync(serve[p] ?? path.join(root, p)); return r.fulfill({ body, contentType: p === '/' ? 'text/html' : TYPES[path.extname(p)] ?? 'application/octet-stream' }); });
  await page.goto('http://localhost:9/'); await page.evaluate(async (people) => {
    globalThis.LS = await import('/index.mjs'); globalThis.CV = new OffscreenCanvas(64, 64); globalThis.R = LS.createRenderer(CV); globalThis.CAST = {};
    for (const [name, p] of Object.entries(people)) { const b = await (await fetch('/_p/' + name)).arrayBuffer(), h = new DataView(b).getUint32(0, true); let o = 4 + h; const meshes = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))).map(({ v, i, ...q }) => { const P = new Uint8Array(b, o, v), I = new Uint32Array(b, o + v, i); o += v + i * 4; return { ...q, P, I }; }), person = LS.personOf(p); CAST[name] = R.load({ person, rig: LS.rigOf(person), meshes }); }
    globalThis.b64 = async (c, type = 'image/png') => { const u = new Uint8Array(c instanceof ArrayBuffer ? c : await (await c.convertToBlob({ type })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  }, people);
  return { page, close: () => browser.close() };
}
/** The face and the whole of each of `list` ([{ n, pose, paint, marks }], n a name in CAST): [[file, base64 of a webp]]. */
export async function portraits(page, list, side = false) { // `side`: the profile as well. One pose for all of them, eyes open: nobody blinks in a still
  return await page.evaluate(async ({ list, side }) => { const out = [], w = 540, h = 675, c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    for (const { n, pose, paint, marks } of list) { const body = CAST[n], g = body.rig, q = { ...pose, yaw: (pose.yaw || 0) + 0.24 }, front = LS.poseOf(g, q), cone = body.person.hat.style === 'cone' ? 13 : 0;
      for (const view of ['face', 'body', ...(side ? ['side'] : [])]) { let cam, bones = front, full = view === 'body'; if (view === 'side') bones = LS.poseOf(g, { ...q, yaw: q.yaw + 1.33 }); if (full) { const t = g.height + (cone ? 30 * g.K * g.scale : 0), H = t * 0.47, d = Math.max(t, 60) * 3.2; cam = { eye: [0, H + d * 0.03 + 6, d], at: [0, H, 0], fov: 0.38 }; } else { const m = bones.slice(64), P = [0, 1, 2].map((r) => m[r] * g.HD[0] + m[4 + r] * g.HD[1] + m[8 + r] * g.HD[2] + m[12 + r]), K = g.K * g.scale, H = P[1] + (cone - 1) * K, d = (172 + cone * 4) * K; cam = { eye: [P[0], H + d * 0.03, d + P[2]], at: [P[0], H, P[2]], fov: 0.38 }; }
        R.draw({ set: 'studio', people: [{ body, bones: new Float32Array(bones), face: LS.faceOf(q), paint, marks }], cam, width: w * 2, height: h * 2 }); x.drawImage(CV, 0, 0, w, h); out.push([`${n}-${view}.webp`, await b64(await (await c.convertToBlob({ type: 'image/webp', quality: 0.86 })).arrayBuffer())]); } }
    return out; }, { list: list.map(({ n, pose, paint, marks }) => ({ n, pose: { ...pose, blink: 0 }, paint, marks })), side });
}
