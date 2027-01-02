// The same person built otherwise, as plain settings: `shaped(settings, { frame, muscle, fat })`, each -1..1 and 0 as they
// are. Three things and not one "size": bone makes everyone wider alike, muscle makes a V of them, and fat takes it away.
import { personOf } from './person.mjs';
import { LIMIT } from './age.mjs';
const { min, max } = Math;
// at 1 and at -1: [added, times]
const FRAME = [{ shoulders: [0, 1.17], chest: [0, 1.18], waist: [0, 1.16], hips: [0, 1.14], chestDepth: [0, 1.14], hipDepth: [0, 1.1], stride: [0, 1.14], armR: [0, 1.13], thigh: [0, 1.08], shin: [0, 1.14], neckR: [0, 1.15], hands: [0, 1.16], feet: [0, 1.14] }, { shoulders: [0, 0.85], chest: [0, 0.84], waist: [0, 0.85], hips: [0, 0.87], chestDepth: [0, 0.88], hipDepth: [0, 0.9], stride: [0, 0.88], armR: [0, 0.86], thigh: [0, 0.92], shin: [0, 0.86], neckR: [0, 0.86], hands: [0, 0.87], feet: [0, 0.89] }];
// a strong neck runs down into the shoulders (`slope` under 0); without muscle they hang off it
const MUSCLE = [{ shoulders: [0, 1.09], waist: [0, 0.96], delts: [1], pecs: [1], lats: [1.2], biceps: [1.05], calf: [1], forearm: [0.28], chest: [0, 1.1], chestDepth: [0, 1.08], armR: [0, 1.22], thigh: [0, 1.2], shin: [0, 1.08], seat: [0.25], definition: [0.7], neckR: [0, 1.22], slope: [-0.6] }, { shoulders: [0, 0.94], delts: [-0.9], pecs: [-0.9], lats: [-0.9], biceps: [-0.9], calf: [-0.8], forearm: [-0.12], chest: [0, 0.89], chestDepth: [0, 0.94], armR: [0, 0.75], thigh: [0, 0.8], shin: [0, 0.86], neckR: [0, 0.86], slope: [0.5] }];
// and it goes on the limbs as well, or a heavy man is a thin one with a cushion under his shirt; thick thighs stand further apart
const FAT = [{ waist: [0, 1.48], belly: [0, 1.6], sides: [0.9], seat: [0.5], pecs: [0.35], chest: [0, 1.1], chestDepth: [0, 1.12], hips: [0, 1.2], hipDepth: [0, 1.2], thigh: [0, 1.34], shin: [0, 1.2], stride: [0, 1.16], armR: [0, 1.28], neckR: [0, 1.25], slope: [0.25], definition: [-1, 0.3] }, { waist: [0, 0.82], belly: [0, 0.78], sides: [-0.8], seat: [-0.4], chest: [0, 0.96], chestDepth: [0, 0.93], hips: [0, 0.91], hipDepth: [0, 0.9], thigh: [0, 0.8], shin: [0, 0.86], armR: [0, 0.84], neckR: [0, 0.88], definition: [0.45] }];

export function shaped(settings, { frame = 0, muscle = 0, fat = 0 } = {}, ranges) {
  const o = structuredClone(settings), full = personOf(settings), b = { ...full.build }, h = { ...full.head }, put = (g, k, v) => { const [lo, hi] = ranges?.[`${g}.${k}`] ?? LIMIT[g][k]; (o[g] ??= {})[k] = +min(hi, max(lo, v)).toFixed(3); };
  for (const [n, w, [up, down]] of [['frame', frame, FRAME], ['muscle', muscle, MUSCLE], ['fat', fat, FAT]]) { if (!Number.isFinite(w)) throw new Error(`no such ${n}: ${w}`); const t = min(1, Math.abs(w)); if (t) for (const [k, [add, times = 1]] of Object.entries(w > 0 ? up : down)) { b[k] = b[k] * (1 + (times - 1) * t) + add * t; put('build', k, b[k]); } }
  const f = max(-1, min(1, fat)); if (f > 0) { put('head', 'plump', h.plump + 0.7 * f); put('head', 'jowl', h.jowl + 0.5 * f); put('head', 'hollow', h.hollow * (1 - f)); } if (f < 0) { put('head', 'plump', h.plump * (1 + f)); put('head', 'jowl', h.jowl * (1 + f)); put('head', 'hollow', h.hollow - 0.5 * f); }
  return o;
}
