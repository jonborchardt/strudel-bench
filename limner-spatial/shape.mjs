// The same person built otherwise, as plain settings: `shaped(settings, { frame, muscle, fat })`, each -1..1 and 0 as they
// are. Three things and not one "size": bone makes everyone wider alike, muscle makes a V of them, and fat takes it away.
import { personOf } from './person.mjs';
import { LIMIT } from './age.mjs';
const { min, max } = Math;
// at 1 and at -1: [added, times]
const FRAME = [{ shoulders: [0, 1.12], chest: [0, 1.12], waist: [0, 1.12], hips: [0, 1.12], chestDepth: [0, 1.08], hipDepth: [0, 1.08], stride: [0, 1.1], armR: [0, 1.1], shin: [0, 1.08], neckR: [0, 1.12], hands: [0, 1.14], feet: [0, 1.12] }, { shoulders: [0, 0.88], chest: [0, 0.88], waist: [0, 0.88], hips: [0, 0.88], chestDepth: [0, 0.92], hipDepth: [0, 0.92], stride: [0, 0.92], armR: [0, 0.88], shin: [0, 0.9], neckR: [0, 0.88], hands: [0, 0.88], feet: [0, 0.9] }];
const MUSCLE = [{ shoulders: [0, 1.05], waist: [0, 0.95], delts: [0.9], pecs: [0.9], lats: [0.9], biceps: [0.9], calf: [0.8], forearm: [0.25], chest: [0, 1.08], armR: [0, 1.15], thigh: [0, 1.12], neckR: [0, 1.12] }, { delts: [-0.9], pecs: [-0.9], lats: [-0.9], biceps: [-0.9], calf: [-0.8], forearm: [-0.12], chest: [0, 0.93], armR: [0, 0.8], thigh: [0, 0.86], neckR: [0, 0.9] }];
const FAT = [{ waist: [0, 1.36], belly: [0, 1.45], sides: [0.8], seat: [0.4], hips: [0, 1.12], hipDepth: [0, 1.12], thigh: [0, 1.15], armR: [0, 1.08], neckR: [0, 1.2] }, { waist: [0, 0.84], belly: [0, 0.8], sides: [-0.8], seat: [-0.4], hips: [0, 0.94], hipDepth: [0, 0.94], thigh: [0, 0.86], armR: [0, 0.88], neckR: [0, 0.88] }];

export function shaped(settings, { frame = 0, muscle = 0, fat = 0 } = {}) {
  const o = structuredClone(settings), full = personOf(settings), b = { ...full.build }, h = { ...full.head }, put = (g, k, v) => { const [lo, hi] = LIMIT[g][k]; (o[g] ??= {})[k] = +min(hi, max(lo, v)).toFixed(3); };
  for (const [n, w, [up, down]] of [['frame', frame, FRAME], ['muscle', muscle, MUSCLE], ['fat', fat, FAT]]) { if (!Number.isFinite(w)) throw new Error(`no such ${n}: ${w}`); const t = min(1, Math.abs(w)); if (t) for (const [k, [add, times = 1]] of Object.entries(w > 0 ? up : down)) { b[k] = b[k] * (1 + (times - 1) * t) + add * t; put('build', k, b[k]); } }
  const f = max(-1, min(1, fat)); if (f > 0) { put('head', 'plump', h.plump + 0.7 * f); put('head', 'jowl', h.jowl + 0.5 * f); put('head', 'hollow', h.hollow * (1 - f)); } if (f < 0) { put('head', 'plump', h.plump * (1 + f)); put('head', 'jowl', h.jowl * (1 + f)); put('head', 'hollow', h.hollow - 0.5 * f); }
  return o;
}
