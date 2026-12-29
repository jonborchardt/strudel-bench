// The same person at another age, as plain settings: `aged(settings, years)`. Thirty is who they are. After thirty-five the
// flesh goes down and the bones come out; before eighteen a body is measured again from its height, since a child is not a
// small grown-up: more of it is head, less of the head is jaw and nose, and the shoulders have not come yet.
import { personOf } from './person.mjs';
import { rigOf } from './rig.mjs';
import { mix, sm } from './solids.mjs';
const { min, max, round } = Math, at = (table, y) => { let i = 0; while (i < table.length - 2 && y > table[i + 1][0]) i++; const [a, b] = [table[i], table[i + 1]]; return mix(a[1], b[1], min(1, max(0, (y - a[0]) / (b[0] - a[0])))); };
// what a setting may not pass here (schema.mjs has the ranges; test/age.test.mjs holds the two together)
export const LIMIT = { build: { legs: [0.35, 1.5], trunk: [0.55, 1.45], arms: [0.6, 1.5], head: [0.7, 1.4], hands: [0.8, 1.9], feet: [0.7, 1.7], neck: [5, 28], neckR: [3.5, 15], shoulders: [13, 40], chest: [12, 38], waist: [9.5, 36], hips: [12, 34], belly: [7.5, 28], chestDepth: [9, 25], hipDepth: [10, 26], stride: [6.5, 16], thigh: [5.5, 15], shin: [4.2, 12], armR: [3, 11], headForward: [0, 18], stoop: [0, 1], slope: [-1, 1], delts: [0, 1.5], biceps: [0, 1.5], pecs: [0, 1.5], lats: [0, 1.5], calf: [0, 1.5], forearm: [0.6, 1.6], sides: [0, 1.5], seat: [0, 1.5] },
  head: { jawLength: [0.78, 1.25], cheekOut: [0.6, 1.5], jaw: [0.62, 1.35], chin: [0.7, 1.5], ridge: [0.1, 2], lines: [0, 3], folds: [0, 1.5], jowl: [0, 1.5], hollow: [0, 1.5], plump: [0, 1.5], forehead: [-1, 1], neckFolds: [0, 1] }, eyes: { size: [0.7, 1.45], bags: [0, 1.6], hood: [0, 1.2] }, nose: { length: [0.35, 1.7], out: [0.25, 1.7], width: [0.35, 1.7], tip: [0.4, 1.6] }, ears: { size: [0.4, 1.8] }, mouth: { full: [0.4, 1.5], width: [0.55, 1.7] }, brows: { thick: [0.2, 1.6] }, hands: { bony: [0, 1] } };
const GRAY = '#d9d6cf', rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), toward = (a, b, t) => '#' + rgb(a).map((v, i) => round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
// at 85, [added, times]; on the way there by the year
const OLD = { head: { folds: [1.2], jowl: [0.7], hollow: [0.5], neckFolds: [0.9] }, eyes: { bags: [0.8], hood: [0.7] }, nose: { length: [0, 1.1] }, ears: { size: [0, 1.15] }, mouth: { full: [0, 0.65] }, hands: { bony: [0.9] }, build: { stoop: [0.5], delts: [0, 0.4], biceps: [0, 0.4], pecs: [0, 0.4], lats: [0, 0.4], calf: [0, 0.4] } };
// at seven and under, gone by eighteen
const YOUNG = { head: { jawLength: [0, 0.8], jaw: [0, 0.94], chin: [0, 0.88], ridge: [0, 0.1], plump: [0.8], forehead: [0.5], hollow: [0, 0], jowl: [0, 0], folds: [0, 0], neckFolds: [0, 0] }, eyes: { size: [0, 1.25], bags: [0, 0], hood: [0, 0] }, nose: { length: [0, 0.6], out: [0, 0.55], width: [0, 0.85], tip: [0, 0.85], hook: [0, 0], bend: [0, 0.3] }, mouth: { width: [0, 0.88] }, brows: { thick: [0, 0.75] }, hands: { bony: [0, 0] }, build: { stoop: [0, 0] } };
const HEIGHT = [[3, 96], [7, 122], [10, 138], [14, 163], [18, 176]], GROWN = 176, HEAD = [[3, 1.42], [7, 1.22], [10, 1.13], [14, 1.05], [18, 1]], LEG = [[3, 0.86], [7, 0.93], [10, 0.97], [14, 1.01], [18, 1]];

export function aged(settings, years) {
  if (!Number.isFinite(years)) throw new Error(`no such age: ${years}`); const y = min(95, max(3, years)), full = personOf(settings), o = structuredClone(settings); if (y === (full.age ?? 30)) return o; o.age = y;
  const put = (g, k, v) => { const [a, b] = LIMIT[g]?.[k] ?? [-Infinity, Infinity]; (o[g] ??= {})[k] = +min(b, max(a, v)).toFixed(3); }, lay = (table, w) => { for (const [g, m] of Object.entries(table)) for (const [k, [add, times = 1]] of Object.entries(m)) put(g, k, full[g][k] * mix(1, times, w) + add * w); };
  if (y > 35) { const w = min(1, (y - 35) / 50); lay(OLD, w); put('head', 'lines', round(full.head.lines + 2.5 * w)); o.hair = { ...o.hair, color: toward(full.hair.color, GRAY, sm(0.1, 0.8, w)), ...(full.body === 'masculine' ? { recede: +min(1, full.hair.recede + 0.5 * w).toFixed(3) } : {}) }; for (const g of ['brows', 'beard']) if (full[g].color) o[g] = { ...o[g], color: toward(full[g].color, GRAY, 0.8 * sm(0.2, 1, w)) }; return o; }
  if (y >= 18) return o;
  const k = 1 - sm(7, 18, y); lay(YOUNG, k); put('head', 'lines', 0); if (y < 14) o.head.boxy = false; if (y < 14) { o.eyes.lid = null; o.eyes.lash = 0; o.ears = { ...o.ears, hoops: 0 }; } o.lips = toward(full.lips, full.skin, 0.45 * k); if (y < 16) o.beard = { ...o.beard, style: 'none', moustache: false, stubble: 0 };
  // the body, from its height: the head's share of it, then the legs' share of the rest
  const b = full.build, was = rigOf(full), tall = (was.height > 150 && was.height < 210 ? at(HEIGHT, y) * mix(was.height / GROWN, 1, sm(18, 14, y)) : was.height * at(HEIGHT, y) / GROWN), s = tall / was.height, long = (h) => 21.5 * h.height + 19.5 * h.jawLength;
  put('build', 'head', b.head * long(full.head) * s * at(HEAD, y) / long({ ...full.head, ...o.head })); const K = o.build.head, less = (p) => (v) => v * s ** p;
  for (const [n, f] of Object.entries({ neck: less(1.05), neckR: less(1.05), shoulders: less(0.95), chest: less(0.88), waist: less(0.8), hips: less(0.85), belly: less(0.76), chestDepth: less(0.85), hipDepth: less(0.85), stride: less(0.85), thigh: less(0.9), shin: less(0.9), armR: less(0.95), hands: less(0.7), feet: less(0.7), headForward: less(1) })) put('build', n, f(b[n]));
  put('build', 'shoulders', min(o.build.shoulders, o.build.hips * mix(9, 1.15, sm(18, 13, y)))); put('build', 'bust', b.bust * sm(11, 18, y));
  const rest = tall / b.scale - o.build.neck - 19 * K * max(0.9, o.head.jawLength) - 21.5 * full.head.height * K, share = was.hipY / (was.hipY + was.T) * at(LEG, y); put('build', 'legs', (rest * share - 4.5 * (o.build.feet - 1)) / 84); put('build', 'trunk', (rest - 84 * o.build.legs - 4.5 * (o.build.feet - 1)) / 49); put('build', 'arms', b.arms * (o.build.trunk / b.trunk + o.build.legs / b.legs) / 2);
  return o;
}
