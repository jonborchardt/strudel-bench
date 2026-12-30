// node scripts/clip.mjs <in.bvh> <out.bvh> --from n --to n [--blend 0.25] [--fps 30]: a loop cut out of a long capture, as a small BVH.
// Keeps the first frame (the T-pose), the loop and what `clipOf` blends its start with; drops fingers, toes and frames past `fps`.
import fs from 'node:fs'; import { parseArgs } from 'node:util'; import { pathToFileURL } from 'node:url'; import { parseBvh, CMU } from '../dance.mjs';
/** The text of a BVH file holding frames `from` to `to` of `bvh` (counted as `clipOf` counts them) and `blend` seconds more. */
export function cutBvh(bvh, { from, to, blend = 0.25, fps = 30, map = CMU }) {
  const { joints, data, dt, frames } = bvh, step = Math.max(1, Math.round(1 / fps / dt)), every = dt * step, wide = joints.reduce((n, j) => n + j.channels.length, 0), kids = joints.map((_, i) => joints.flatMap((j, k) => (j.parent === i ? [k] : []))), used = new Set(Object.values(map)), want = (i) => used.has(joints[i].name) || kids[i].some(want);
  const n = Math.round((to - from) / step) + Math.ceil(blend / every - 1e-9) + 1, rows = [0, ...Array.from({ length: n }, (_, i) => 1 + from + i * step)]; if (!(from >= 0) || !(to > from) || rows.at(-1) >= frames) throw new Error(`frames ${from} to ${to} and ${blend} s more: the file has ${frames - 1}`);
  const at = []; let k = 0; joints.forEach((j, i) => { for (const c of j.channels) { if (want(i)) at.push([k, c.endsWith('position') ? 3 : 2]); k++; } }); const v3 = (o) => o.map((v) => +v.toFixed(4)).join(' ');
  const write = (i, pad) => { const j = joints[i], on = kids[i].filter(want), tip = kids[i].length ? joints[kids[i][0]].offset : [0, 0, 0]; return `${pad}${j.parent < 0 ? 'ROOT' : 'JOINT'} ${j.name}\n${pad}{\n${pad} OFFSET ${v3(j.offset)}\n${pad} CHANNELS ${j.channels.length} ${j.channels.join(' ')}\n${on.length ? on.map((c) => write(c, pad + ' ')).join('') : `${pad} End Site\n${pad} {\n${pad}  OFFSET ${v3(tip)}\n${pad} }\n`}${pad}}\n`; };
  return `HIERARCHY\n${write(0, '')}MOTION\nFrames: ${rows.length}\nFrame Time: ${+every.toFixed(7)}\n${rows.map((r) => at.map(([c, d]) => +data[r * wide + c].toFixed(d)).join(' ')).join('\n')}\n`;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { values: o, positionals: [a, b] } = parseArgs({ allowPositionals: true, options: { from: { type: 'string' }, to: { type: 'string' }, blend: { type: 'string', default: '0.25' }, fps: { type: 'string', default: '30' } } });
  if (!a || !b || !o.from || !o.to) { console.error('node scripts/clip.mjs <in.bvh> <out.bvh> --from n --to n [--blend 0.25] [--fps 30]'); process.exit(1); }
  const t = cutBvh(parseBvh(fs.readFileSync(a, 'utf8')), { from: +o.from, to: +o.to, blend: +o.blend, fps: +o.fps }); fs.writeFileSync(b, t); console.log(`${b}: ${(t.length / 1024).toFixed(0)} KB`);
}
