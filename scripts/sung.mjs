// Who sings, and how wide the mouth is, all through every voice clip of a pack: writes lib/sung.json, which
// lib/visual.mjs reads to know that a song has these singers and tableau-spatial to move their lips.
//   node scripts/sung.mjs <pack> <low voice> <high voice> <Hz between them> [--dry]
//   node scripts/sung.mjs why-im-hot-voice ninja yolandi 310
// A clip becomes one string, FPS characters a second: 0-9 the low voice, a-j the high one, by loudness. The two are told
// apart by pitch, a run at a time: a phrase without a clear pitch goes with the one before it.
import fs from 'node:fs';
import path from 'node:path';
import { readWav } from '../lib/analyze.mjs';

const FPS = 25, dry = process.argv.includes('--dry'), [pack, low, high, split] = process.argv.slice(2).filter((a) => a !== '--dry');
if (!(+split > 0)) { console.error('usage: node scripts/sung.mjs <pack> <low voice> <high voice> <Hz between them> [--dry]'); process.exit(1); }
const dir = path.join('samples/user', pack), file = 'lib/sung.json', all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { fps: FPS, packs: {} }, clips = {};

/** The pitch at a sample, by the first good peak of the normalised autocorrelation; 0 where there is none. */
function pitchAt(x, i, rate) {
  const W = Math.round(rate * 0.04), at = []; let e = 0; for (let j = 0; j < W; j++) e += x[i + j] ** 2; if (e / W < 4e-4) return 0;
  const first = Math.floor(rate / 520), last = Math.floor(rate / 90); if (i + W + last >= x.length) return 0; let top = 0;
  for (let L = first; L <= last; L++) { let c = 0, q = 0; for (let j = 0; j < W; j++) { c += x[i + j] * x[i + j + L]; q += x[i + j + L] ** 2; } at[L] = c / (Math.sqrt(e * q) || 1); top = Math.max(top, at[L]); }
  if (top < 0.7) return 0; for (let L = first + 1; L < last; L++) if (at[L] > top * 0.92 && at[L] >= at[L - 1] && at[L] >= at[L + 1]) return rate / L; return 0;
}
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.wav')).sort()) {
  const { rate: full, frames } = readWav(fs.readFileSync(path.join(dir, f))), D = 4, rate = full / D, src = frames[0], x = new Float32Array(Math.floor(src.length / D)).map((_, i) => (src[i * D] + src[i * D + 1] + src[i * D + 2] + src[i * D + 3]) / D);
  const n = Math.floor((x.length / rate) * FPS), loud = [], her = [];
  for (let k = 0; k < n; k++) { const a = Math.floor((k / FPS) * rate), b = Math.floor(((k + 1) / FPS) * rate); let e = 0; for (let i = a; i < b; i++) e += x[i] ** 2; loud.push(Math.sqrt(e / (b - a))); const p = pitchAt(x, a, rate); her.push(p ? (p > +split ? 1 : -1) : 0); }
  // a voice is whoever most of the pitches within a third of a second say; where nobody has one, whoever it was before
  const R = 8, vote = her.map((_, k) => her.slice(Math.max(0, k - R), k + R + 1).reduce((s, v) => s + v, 0)); let who = Math.sign(vote.find((v) => v) ?? -1); const side = vote.map((v) => (who = Math.abs(v) > 1 ? Math.sign(v) : who));
  const top = [...loud].sort((a, b) => a - b)[Math.floor(n * 0.95)] || 1;
  clips[f.slice(0, -4)] = loud.map((v, k) => { const o = Math.max(0, Math.min(9, Math.round((v / top - 0.08) * 9))); return side[k] > 0 ? 'abcdefghij'[o] : String(o); }).join('');
  const runs = []; side.forEach((v, k) => { if (!runs.length || runs.at(-1)[0] !== v) runs.push([v, k / FPS]); }); console.log(f.padEnd(18), runs.map(([v, t]) => `${t.toFixed(2)} ${v > 0 ? high : low}`).join(', '), `(${(n / FPS).toFixed(2)} s)`);
}
all.packs[pack] = { low, high, clips }; if (!dry) fs.writeFileSync(file, JSON.stringify(all, null, 1) + '\n');
