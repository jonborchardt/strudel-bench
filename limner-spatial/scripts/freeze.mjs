// node scripts/freeze.mjs <version>: the described people of a version as pictures that no later change can touch, in
// benchmark/<version>/: <n>-face.webp and <n>-body.webp, and index.json with the links they were drawn from.
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { open } from './studio.mjs'; import { params, decode } from '../schema.mjs';
const SETS = { v1: [['', '../described.mjs', 'DESCRIBED']] }; // prefix of the pictures, module, its list
const version = process.argv[2], root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'benchmark', version ?? ''); if (!SETS[version]) throw new Error(`which version? one of ${Object.keys(SETS)}`); if (fs.existsSync(dir)) throw new Error(`${dir} is there already: a frozen version stays as it is`);
const list = [], index = { version, commit: execSync('git rev-parse HEAD', { cwd: root }).toString().trim(), date: new Date().toISOString().slice(0, 10) };
for (const [pre, file, name] of SETS[version]) { const m = await import(file), links = m[name].map(m.linkOf); index[pre || 'links'] = links; links.forEach((l, i) => list.push({ n: `${pre}${i + 1}`, ...params(decode(l)) })); }
const { page, close } = await open({ people: Object.fromEntries(list.map((p) => [p.n, p.person])), coarse: 1.4, out: path.join(root, 'out', 'cut') });
try {
  const shots = await page.evaluate(async (list) => { const out = [], w = 540, h = 675, c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    for (const { n, pose, paint, marks } of list) { const body = CAST[n], g = body.rig, q = { ...pose, yaw: (pose.yaw || 0) + 0.24 }, bones = LS.poseOf(g, q), cone = body.person.hat.style === 'cone' ? 13 : 0;
      for (const full of [false, true]) { let cam; if (full) { const t = g.height + (cone ? 30 * g.K * g.scale : 0), H = t * 0.47, d = Math.max(t, 60) * 3.2; cam = { eye: [0, H + d * 0.03 + 6, d], at: [0, H, 0], fov: 0.38 }; } else { const m = bones.slice(64), P = [0, 1, 2].map((r) => m[r] * g.HD[0] + m[4 + r] * g.HD[1] + m[8 + r] * g.HD[2] + m[12 + r]), K = g.K * g.scale, H = P[1] + (cone - 1) * K, d = (172 + cone * 4) * K; cam = { eye: [P[0], H + d * 0.03, d + P[2]], at: [P[0], H, P[2]], fov: 0.38 }; }
        R.draw({ set: 'studio', people: [{ body, bones: new Float32Array(bones), face: LS.faceOf(q), paint, marks }], cam, width: w * 2, height: h * 2 }); x.drawImage(CV, 0, 0, w, h); out.push([`${n}-${full ? 'body' : 'face'}.webp`, await b64(await (await c.convertToBlob({ type: 'image/webp', quality: 0.86 })).arrayBuffer())]); } }
    return out; }, list.map(({ n, pose, paint, marks }) => ({ n, pose, paint, marks })));
  fs.mkdirSync(dir, { recursive: true }); for (const [f, b] of shots) fs.writeFileSync(path.join(dir, f), Buffer.from(b, 'base64')); fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 1) + '\n'); console.log(`${shots.length} pictures in ${dir}`);
} finally { await close(); }
