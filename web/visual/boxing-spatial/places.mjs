// Where boxing-spatial happens: one building, and it hangs together. Centimetres, y up. An alley, a stairwell down from it, the
// basement at its foot; off that a boiler room, a washroom, and a car park under the next block with a warehouse beyond it.
//                                       way: where one walks in from, lens: how far a camera may go ([x0, x1], [z0, z1]).
// The washroom's other door opens on an office, which is not under any street, and nobody down here remarks on it.
//
//              alley (y 288)          PLACES: { o: where its middle is, half: [x, z], h, floor: how high it stands,
//                stair                  next: what can be seen from it through a door, stage: the clear floor,
//     boiler -- pit -- washroom -- office   ring: how far off they stand round it, wet, haze, ambient, grade,
//                |                      make(b): its solids, by what they are made of (film.mjs reads the numbers in MAT),
//   warehouse -- garage                 lamps(k): its lights this moment, the first throwing the shadows,
//                                       details: things worth a close look, as cameras }
// Everything a place's own functions say is measured from its `o`; `toRoom` carries it into the building.
import { build, hash, col } from '../troupe.mjs';
const { sin, cos, PI, max, min, floor, abs, hypot } = Math;

export const MAT = { floor: 30, concrete: 31, brick: 32, tile: 33, paint: 34, metal: 35, glass: 36, asphalt: 37, wood: 38, enamel: 39, light: 23 };
const GREY = '#8d8c84', DARK = '#55544f', RUST = '#6b4a34', BLACK = '#1b1b1c';

// ---- the mason: one builder for each thing a place is made of
const site = () => { const all = {}; const b = (n) => (all[n] ??= build()); b.meshes = () => Object.entries(all).map(([n, x]) => x.mesh(MAT[n])); return b; };
/** A wall along x at z = `at` (or along z at x = `at`), `holes` [[from, to, top, foot?]] left in it. */
function wall(b, mat, c, along, at, [a0, a1], [y0, y1], holes = [], t = 7) {
  const put = (u0, u1, v0, v1) => { if (u1 - u0 < 0.5 || v1 - v0 < 0.5) return; const m = [(u0 + u1) / 2, (v0 + v1) / 2], h = [(u1 - u0) / 2, (v1 - v0) / 2]; b(mat).box(along === 'x' ? [m[0], m[1], at] : [at, m[1], m[0]], along === 'x' ? [h[0], h[1], t] : [t, h[1], h[0]], col(c)); };
  let u = a0; for (const [p, q, top, foot = y0] of [...holes].sort((x, y) => x[0] - y[0])) { put(u, p, y0, y1); put(p, q, top, y1); put(p, q, y0, foot); u = q; } put(u, a1, y0, y1);
}
const pipe = (b, pts, r, c, mat = 'metal') => { for (let i = 1; i < pts.length; i++) { b(mat).bar(pts[i - 1], pts[i], r, r, col(c), 10); if (i < pts.length - 1) b(mat).ball(pts[i], r * 1.12, col(c), 10, 7); const l = hypot(...pts[i].map((v, k) => v - pts[i - 1][k])), n = floor(l / 170); for (let k = 1; k <= n; k++) { const at = (t) => pts[i - 1].map((v, d) => v + (pts[i][d] - v) * t), m = k / (n + 1); b(mat).bar(at(m - 3 / l), at(m + 3 / l), r * 1.35, r * 1.35, col(c, 0.8), 10); } } };
const disc = (b, mat, c, p, r, k, n = 20) => b(mat).grid(n, 1, (u, v) => { const a = u * 2 * PI; return { p: k === 'y' ? [p[0] + sin(a) * r * v, p[1], p[2] + cos(a) * r * v] : k === 'z' ? [p[0] + cos(a) * r * v, p[1] + sin(a) * r * v, p[2]] : [p[0], p[1] + sin(a) * r * v, p[2] + cos(a) * r * v], n: k === 'y' ? [0, 1, 0] : k === 'z' ? [0, 0, 1] : [1, 0, 0], c: col(c) }; });
const drum = (b, x, z, c, lying = false, y = 0) => { if (lying) { b('metal').bar([x - 42, y + 29, z], [x + 42, y + 29, z + 12], 29, 29, col(c), 20); return; } b('metal').bar([x, y, z], [x, y + 86, z], 29, 29, col(c), 20); for (const q of [2, 29, 57, 84]) b('metal').bar([x, y + q - 1.5, z], [x, y + q + 1.5, z], 30.6, 30.6, col(c, 0.85), 20); disc(b, 'metal', c, [x, y + 84, z], 29, 'y'); };
const crate = (b, x, y, z, s, yaw, c = '#6a5a42') => { b('wood').box([x, y + s / 2, z], [s / 2, s / 2, s / 2], col(c), yaw); for (const q of [-1, 1]) b('wood').box([x, y + s / 2 + q * s * 0.43, z], [s / 2 + 1.5, s * 0.06, s / 2 + 1.5], col(c, 0.75), yaw); };
const pallet = (b, x, y, z, yaw) => { const C = cos(yaw), S = sin(yaw), at = (u, w) => [x + u * C + w * S, z - u * S + w * C]; for (let i = -2; i <= 2; i++) { const [p, q] = at(i * 24, 0); b('wood').box([p, y + 12, q], [9, 1.2, 50], col('#7a6a50'), yaw); } for (const w of [-42, 0, 42]) { const [p, q] = at(0, w); b('wood').box([p, y + 5.5, q], [57, 5, 4], col('#5e503a'), yaw); } };
const chair = (b, x, z, yaw, y = 0) => { const C = cos(yaw), S = sin(yaw), at = (u, v, w) => [x + u * C + w * S, y + v, z - u * S + w * C]; for (const [u, w] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b('metal').bar(at(u * 19, 0, w * 19), at(u * 16, 45, w * 16), 1.2, 1.2, col('#5a5a58'), 6); b('enamel').box(at(0, 46, 0), [20, 1.6, 20], col('#5b4a33'), yaw); for (const u of [-1, 1]) b('metal').bar(at(u * 16, 45, -16), at(u * 16, 84, -21), 1.2, 1.2, col('#5a5a58'), 6); b('enamel').box(at(0, 76, -20), [18, 9, 1.4], col('#5b4a33'), yaw); };
/** A wheel to turn a valve by, on the pipe at `p`, facing `k`. */
const valve = (b, p, c = '#7d2a1e', r = 13) => { for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI, e = ((i + 1) / 14) * 2 * PI, at = (q) => [p[0] + cos(q) * r, p[1] + sin(q) * r, p[2] + 16]; b('enamel').bar(at(a), at(e), 1.5, 1.5, col(c), 6); if (i % 3 === 0) b('enamel').bar(at(a), [p[0], p[1], p[2] + 15], 1, 1.3, col(c), 5); } b('metal').bar(p, [p[0], p[1], p[2] + 18], 2.4, 2, col(DARK), 8); b('metal').ball(p, 10, col(RUST), 10, 7); };
/** A tube and its tin: the tin is solid, the tube is light (`tube`). `x`: along x, else along z. */
const FIT = 62;
const tin = (b, [x, y, z], alongX = true) => { b('metal').box([x, y + 5.5, z], alongX ? [FIT + 4, 2.4, 9] : [9, 2.4, FIT + 4], col('#85867c')); for (const s of [-1, 1]) b('metal').box([x + (alongX ? s * (FIT + 1) : 0), y + 1, z + (alongX ? 0 : s * (FIT + 1))], [2, 4, 2], col('#6d6d66')); };
export const tube = () => [build().bar([-FIT, 0, 0], [FIT, 0, 0], 1.7, 1.7, [1, 1, 1], 10).mesh(23)];
export const bulb = () => [build().ball([0, 0, 0], [3.6, 4.6, 3.6], [1, 1, 1], 14, 10).mesh(23)];
/** The tin shade over a hanging bulb, its cord going up from it. */
export const shade = () => { const b = build(), c = col('#3c4a3c'); b.grid(28, 5, (u, v) => { const a = u * 2 * PI, r = 5 + 22 * v ** 1.6; return { p: [sin(a) * r, 12 - 13 * v, cos(a) * r], n: [sin(a) * 0.6, 0.8, cos(a) * 0.6], c }; }); b.bar([0, 9, 0], [0, 19, 0], 4, 3.2, col(BLACK), 12); b.bar([0, 18, 0], [0, 190, 0], 0.7, 0.7, col(BLACK), 5); return [b.mesh(MAT.metal)]; };
/** A car nobody has moved for years. */
function car(b, x, z, yaw, c) {
  const C = cos(yaw), S = sin(yaw), at = (u, v, w) => [x + u * C + w * S, v, z - u * S + w * C], top = [[-225, 58], [-222, 82], [-150, 92], [-105, 100], [-62, 141], [62, 143], [128, 100], [205, 94], [222, 80], [226, 52]], wide = (y) => (y > 100 ? 66 : 84), k = col(c), g = col('#0c0f10');
  for (let i = 1; i < top.length; i++) { const [p, q] = [top[i - 1], top[i]], pane = max(p[1], q[1]) > 120 && min(p[1], q[1]) < 120; const o = at(p[0], p[1], -wide(p[1])), u = at(q[0], q[1], -wide(q[1])).map((v, d) => v - o[d]), w = at(p[0], p[1], wide(p[1])).map((v, d) => v - o[d]); b('enamel').quad(o, w, u, pane ? g : k); }
  for (const s of [-1, 1]) { b('enamel').box(at(0, 66, s * 82), [224, 27, 4], k, yaw); b('enamel').box(at(-2, 119, s * 69), [82, 19, 3], g, yaw); for (const u of [-62, 0, 62]) b('enamel').box(at(u, 119, s * 71), [3, 21, 2.5], k, yaw); for (const u of [-140, 138]) { b('enamel').bar(at(u, 32, s * 68), at(u, 32, s * 87), 32, 32, col('#141414'), 18); b('metal').bar(at(u, 32, s * 80), at(u, 32, s * 88.5), 17, 15, col('#77776f'), 14); } }
  for (const s of [-1, 1]) { b('metal').box(at(s * 227, 48, 0), [4, 8, 84], col('#7c7c76'), yaw); for (const w of [-60, 60]) b('enamel').box(at(s * 226, 74, w), [2, 7, 13], col(s < 0 ? '#5a1512' : '#a8a89a'), yaw); }
}
const slab = (b, mat, c, [x0, x1], [z0, z1], y, thick = 8, up = 1) => b(mat).box([(x0 + x1) / 2, y - up * thick, (z0 + z1) / 2], [(x1 - x0) / 2, thick, (z1 - z0) / 2], col(c));

// ---- the lights. k: { t, on(i): how much of the i-th lamp there is this moment, swing: [x, z] of the hanging one, heat }
export const TUNGSTEN = [1, 0.60, 0.24], SICK = [0.62, 1, 0.52], SODIUM = [1, 0.50, 0.12], COLD = [0.55, 0.80, 0.86];
const dim = (c, k) => c.map((v) => v * k);
const strip = ([x, y, z], alongX, c, k, reach = 760) => ({ a: alongX ? [x - FIT, y - 2, z] : [x, y - 2, z - FIT], b: alongX ? [x + FIT, y - 2, z] : [x, y - 2, z + FIT], color: dim(c, k), reach, dir: [0, -1, 0], cone: -0.35, fitting: 'tube', yaw: alongX ? 0 : PI / 2, at: [x, y, z], k });
const hung = ([x, y, z], [sx, sz], c, k, reach = 900, wide = 2.45) => ({ a: [x + sx, y, z + sz], color: dim(c, k), reach, dir: [-sx * 0.004, -1, -sz * 0.004], cone: 0.02, aim: [x + sx * 1.6 + 0.5, y - 200, z + sz * 1.6 + 0.5], from: [x + sx, y - 3, z + sz], wide, fitting: 'bulb', at: [x + sx, y, z + sz], tilt: [sx, sz], k });
const bare = (a, c, k, reach = 700, more = {}) => ({ a, color: dim(c, k), reach, k, ...more });

const STEPS = 16, RISE = 18, RUN = 28;
export const PLACES = {
  // the basement: a low room, one lamp on a wire, and whatever was left in it
  pit: {
    o: [0, 0, 0], half: [620, 520], h: 300, floor: 0, next: ['stair', 'boiler', 'bath', 'garage'], stage: [0, 0, 175], ring: [255, 235], wet: 0.55, haze: 1.15, ambient: { sky: [0.006, 0.009, 0.008], ground: [0.004, 0.004, 0.004], fog: [0.006, 0.010, 0.008] }, grade: { green: 0.55, sat: 0.72 },
    make(b) {
      slab(b, 'floor', '#77766f', [-627, 627], [-527, 527], 0); slab(b, 'concrete', '#62615b', [-627, 627], [-527, 527], 300, 8, -1);
      wall(b, 'concrete', GREY, 'x', -527, [-620, 620], [0, 300], [[120, 240, 215]]); wall(b, 'concrete', GREY, 'x', 527, [-620, 620], [0, 300], [[-230, 30, 230]]); wall(b, 'brick', '#7d5a4a', 'z', -627, [-520, 520], [0, 300], [[-120, 0, 215]]); wall(b, 'paint', '#9a9a84', 'z', 627, [-520, 520], [0, 300], [[20, 140, 215]]);
      for (const [x, z] of [[-395, -300], [395, -300], [-395, 300], [395, 300]]) { b('concrete').box([x, 150, z], [22, 150, 22], col('#86857d')); b('concrete').box([x, 284, z], [32, 16, 32], col('#7a7971')); }
      for (let i = -4; i <= 4; i++) b('wood').box([i * 135, 284, 0], [9, 16, 520], col('#4a3f31')); for (const z of [-300, 300]) b('concrete').box([0, 262, z], [620, 14, 16], col('#6f6e67'));
      pipe(b, [[-612, 246, -480], [-612, 246, 300], [-300, 246, 300], [-300, 246, 512]], 9, RUST); pipe(b, [[-612, 222, -480], [600, 222, -480], [600, 222, 0], [600, 20, 0]], 6, '#565c55'); pipe(b, [[-560, 255, -500], [560, 255, -500]], 12, '#5d5a50'); pipe(b, [[330, 300, 505], [330, 0, 505]], 11, RUST); pipe(b, [[352, 300, 508], [352, 60, 508], [470, 60, 508], [470, 0, 508]], 5, '#555');
      valve(b, [-440, 222, -480]); valve(b, [352, 130, 500], '#6e6a30', 9);
      b('metal').box([0, 0.3, 0], [21, 0.5, 21], col('#3a3a38')); for (let i = -4; i <= 4; i++) b('metal').box([i * 4.4, 1, 0], [0.9, 0.5, 20], col('#6a6962')); // the drain they all end up over
      drum(b, -560, 420, '#41503f'); drum(b, -498, 452, '#6b3a26'); drum(b, -470, 380, '#3f4a55', true); crate(b, 540, 0, -440, 74, 0.2); crate(b, 470, 0, -460, 52, -0.3); crate(b, 545, 74, -445, 46, 0.6); pallet(b, -540, 0, -400, 0.2); pallet(b, -545, 14, -396, 0.35); chair(b, 560, 380, -2.2); chair(b, 500, 430, 2.7);
      b('wood').box([-330, 9, -470], [98, 9, 40], col('#8a8272'), 0.04); b('metal').box([612, 150, -260], [6, 38, 26], col('#5c6a5e')); b('metal').box([604, 150, -248], [3, 5, 2], col(BLACK)); // a mattress; the fuses
      for (const x of [-420, -140, 330]) { b('metal').box([x, 262, 519], [48, 17, 2], col('#2c2f2c')); for (let i = -2; i <= 2; i++) b('metal').box([x + i * 17, 262, 516], [1.2, 17, 1.2], col(DARK)); }
      for (const p of TUBES.pit) tin(b, p[0], p[1]);
    },
    lamps: (k) => [hung([0, 236, 0], k.swing, TUNGSTEN, 19 * k.on(0)), strip([-395, 268, 90], false, SICK, 7 * k.on(1)), strip([440, 268, -120], false, SICK, 5.5 * k.on(2)), strip([60, 268, -440], true, SICK, 5 * k.on(3)), bare([-700, 170, -60], [1, 0.36, 0.08], 3.2 * k.on(6), 620), bare([-100, 200, 640], SICK, 3.4 * k.on(4), 700)],
    details: { drain: { eye: [58, 16, 74], at: [0, 1, 0], drop: [4, 220, -3] }, lamp: { eye: [-70, 175, 84], at: [0, 232, 0], swung: true } },
  },
  // the way down
  stair: {
    o: [180, 0, -970], half: [85, 430], h: 250, floor: 0, next: ['pit', 'alley'], stage: [0, 330, 40], way: PI, cramped: true, lens: [[-62, 62], [-400, 420]], ring: [60, 60], wet: 0.6, haze: 1.3, ambient: { sky: [0.004, 0.008, 0.006], ground: [0.003, 0.004, 0.003], fog: [0.006, 0.012, 0.008] }, expo: 0.72, grade: { green: 0.8, sat: 0.6 },
    make(b) {
      slab(b, 'floor', '#66655e', [-90, 90], [205, 436], 0); for (let i = 0; i < STEPS; i++) b('floor').box([0, (i + 1) * RISE / 2, 210 - (i + 0.5) * RUN], [88, (i + 1) * RISE / 2, RUN / 2], col('#6f6e66')).box([0, (i + 1) * RISE - 1.2, 210 - i * RUN + 0.8], [88, 1.6, 1], col('#8a8472')); slab(b, 'floor', '#66655e', [-90, 90], [-436, -238], STEPS * RISE);
      for (const s of [-1, 1]) b('paint').box([s * 92, 280, 0], [7, 280, 436], col('#9aa08a')); wall(b, 'paint', '#9aa08a', 'x', 436, [-85, 85], [0, 260], [[-60, 60, 215]]); wall(b, 'brick', '#735447', 'x', -430, [-85, 85], [288, 560], [[-60, 60, 503, 288]]);
      slab(b, 'concrete', DARK, [-92, 92], [180, 436], 236, 6, -1); const n = 12; for (let i = 0; i < n; i++) b('concrete').box([0, 252 + (i + 0.5) * (290 / n), 180 - (i + 0.5) * (420 / n)], [92, 16, 420 / n / 2 + 1], col(DARK)); slab(b, 'concrete', DARK, [-92, 92], [-436, -236], 540, 6, -1);
      pipe(b, [[-74, 222, 430], [-74, 222, 214], [-74, 512, -238], [-74, 512, -430]], 7, RUST); pipe(b, [[78, 84, 230], [78, 84 + 288, -238]], 2.6, '#4b4d4a'); for (const [y, z] of [[84, 220], [228, -10], [372, -230]]) b('metal').bar([78, y, z], [85, y, z], 1.6, 1.6, col(DARK), 6);
      for (let i = 0; i < 26; i++) { const z = 200 - hash(i, 3) * 400, st = floor((210 - z) / RUN), y = max(0, min(STEPS, st + 1)) * RISE; b(i % 3 ? 'wood' : 'enamel').box([(hash(i, 4) - 0.5) * 150, y + 0.5, 210 - (st + 0.5) * RUN + (hash(i, 6) - 0.5) * 12], i % 3 ? [5 + 6 * hash(i, 5), 0.3, 4] : [2.6, 2.6, 5], col(['#8a836c', '#6a6250', '#4a5a48'][i % 3]), hash(i, 7) * 6); }
      tin(b, [0, 226, 330], false); tin(b, [0, 526, -330], false);
    },
    lamps: (k) => [{ ...strip([0, 526, -330], false, SICK, 12 * k.on(1), 900), from: [0, 520, -330], aim: [0.5, 120, 150], wide: 1.9, cone: -2 }, strip([0, 226, 330], false, SICK, 5.5 * k.on(2)), bare([0, 150, 640], TUNGSTEN, 6 * k.on(0), 900), bare([0, 440, -520], SODIUM, 5 * k.on(3), 700)],
    details: { step: { eye: [42, 60, 190], at: [-20, 40, 60] }, rail: { eye: [30, 250, -20], at: [78, 236, 60] } },
  },
  alley: {
    o: [180, 288, -2150], half: [200, 736], h: 900, floor: 288, next: ['stair'], stage: [0, 250, 150], way: PI, cramped: true, lens: [[-78, 78], [-620, 700]], ring: [165, 300], wet: 1, haze: 1.5, rain: 1, ambient: { sky: [0.010, 0.012, 0.014], ground: [0.004, 0.004, 0.004], fog: [0.010, 0.012, 0.012] }, grade: { green: 0.35, sat: 0.5 },
    make(b) {
      slab(b, 'asphalt', '#4c4d4c', [-207, 207], [-743, 743], 0); wall(b, 'brick', '#6d4a3e', 'x', 736, [-207, 207], [0, 900], [[-60, 60, 215]], 1); for (const s of [-1, 1]) { b('brick').box([s * 207, 450, 0], [7, 450, 736], col(s < 0 ? '#6a4c40' : '#5b4a44')); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const y = 250 + i * 210, z = -560 + j * 340; b('enamel').box([s * 199, y, z], [3, 58, 42], col(hash(i * 4 + j, s + 5) < 0.14 ? '#b98a3c' : '#0c0e0f')); b('concrete').box([s * 196, y - 62, z], [8, 4, 50], col(DARK)); b('metal').box([s * 196, y, z], [2, 58, 1.5], col(BLACK)); } }
      for (let i = 0; i < 3; i++) { const y = 262 + i * 200; b('metal').box([-160, y, -120], [38, 1.5, 150], col('#35322d')); for (const z of [-268, -120, 28]) b('metal').bar([-124, y, z], [-124, y + 92, z], 1.4, 1.4, col('#35322d'), 6); for (const q of [46, 92]) b('metal').bar([-124, y + q, -270], [-124, y + q, 30], 1.4, 1.4, col('#35322d'), 6); if (i < 2) for (let n = 0; n < 11; n++) b('metal').box([-160, y + 10 + n * 18, -240 + n * 22], [26, 1, 8], col('#35322d')); } // the fire escape
      for (const [x, z, yaw] of [[148, 400, 0], [-146, 560, 0]]) { b('metal').box([x, 62, z], [46, 50, 92], col('#37453a'), yaw); b('metal').box([x - Math.sign(x) * 8, 116, z], [40, 4, 94], col('#2b352d'), yaw); } for (let i = 0; i < 9; i++) b('enamel').ball([128 - 30 * hash(i, 1), 16, 250 + 26 * i - 40 * hash(i, 2)], [22, 18, 20], col('#101112'), 9, 6);
      pipe(b, [[196, 890, 180], [196, 40, 180], [180, 12, 180]], 7, '#4b463d'); pipe(b, [[-196, 890, 640], [-196, 10, 640]], 6, RUST); crate(b, -150, 0, 330, 60, 0.3); pallet(b, 150, 0, -120, 1.4); b('metal').box([60, 0.4, 60], [42, 0.6, 30], col('#33332f')); for (let i = -6; i <= 6; i++) b('metal').box([60 + i * 6, 1.2, 60], [1.1, 0.5, 29], col('#5c5a52'));
      b('metal').box([188, 268, 330], [14, 4, 14], col(DARK)); b('metal').bar([200, 274, 330], [180, 274, 330], 2, 2, col(DARK), 6); b('metal').box([0, 246, 722], [16, 5, 16], col(DARK)); b('metal').bar([0, 252, 735], [0, 252, 715], 2, 2, col(DARK), 6);
      for (let i = 0; i < 17; i++) b('metal').bar([-200 + i * 25, 0, -700], [-200 + i * 25, 240, -700], 0.8, 0.8, col('#4a4a48'), 5); for (const y of [20, 120, 236]) b('metal').bar([-200, y, -700], [200, y, -700], 1.4, 1.4, col('#4a4a48'), 5);
    },
    lamps: (k) => [{ ...bare([60, 520, -1050], COLD, 46 * k.on(5), 2200), from: [60, 520, -1050], aim: [0, 60, 150], wide: 0.95, dir: [0, -0.4, 1], cone: -2 }, bare([0, 236, 712], SODIUM, 11 * k.on(0), 900), bare([184, 258, 330], SODIUM, 15 * k.on(0), 800), bare([-140, 640, -200], [0.8, 0.5, 0.2], 6, 700), bare([60, -10, 60], [0.5, 0.6, 0.55], 1.6, 300)],
    details: { grate: { eye: [104, 16, 128], at: [60, 8, 60] } },
  },
  boiler: {
    o: [-1034, 0, -60], half: [400, 420], h: 360, floor: 0, next: ['pit'], stage: [120, 40, 145], lens: [[-85, 375], [-370, 330]], ring: [215, 215], wet: 0.45, haze: 0.95, steam: [[-70, 206, -290], [300, 118, -330], [-100, 70, 280]], ambient: { sky: [0.009, 0.006, 0.004], ground: [0.006, 0.003, 0.002], fog: [0.014, 0.007, 0.003] }, grade: { green: 0.15, sat: 0.8 },
    make(b) {
      slab(b, 'floor', '#605c54', [-407, 407], [-427, 427], 0); slab(b, 'concrete', DARK, [-407, 407], [-427, 427], 360, 8, -1); wall(b, 'brick', '#6f4d3f', 'x', -427, [-400, 400], [0, 360]); wall(b, 'brick', '#6f4d3f', 'x', 427, [-400, 400], [0, 360]); wall(b, 'concrete', GREY, 'z', -407, [-420, 420], [0, 360]); wall(b, 'concrete', GREY, 'z', 407, [-420, 420], [0, 360], [[-60, 60, 215]], 6.5);
      for (const z of [-170, 130]) { b('metal').bar([-370, 128, z], [-130, 128, z], 104, 104, col('#4c4a42'), 36); disc(b, 'metal', '#5a564b', [-129, 128, z], 104, 'x', 36); for (const x of [-340, -250, -160]) b('metal').bar([x - 4, 128, z], [x + 4, 128, z], 108, 108, col('#5d574a'), 36); for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI; b('metal').ball([-127, 128 + sin(a) * 94, z + cos(a) * 94], 3.4, col('#6d675a'), 6, 5); } b('metal').box([-123, 92, z], [6, 30, 38], col('#35322c')); for (const w of [-1, 1]) b('metal').box([-250, 14, z + w * 60], [120, 14, 12], col(DARK)); pipe(b, [[-250, 230, z], [-250, 330, z], [-250, 330, 420]], 17, '#5a5348'); b('enamel').bar([-128, 190, z + 20], [-120, 190, z + 20], 11, 11, col('#b7b29a'), 18); }
      for (let i = 0; i < 9; i++) pipe(b, [[-396 + 2 * i, 316 - 14 * (i % 3), -400 + 34 * i], [380, 316 - 14 * (i % 3), -400 + 34 * i], ...(i % 2 ? [[380, 0, -400 + 34 * i]] : [])], 4 + 5 * hash(i, 9), i % 3 ? RUST : '#5c6058'); pipe(b, [[-70, 340, -400], [-70, 60, -400], [330, 60, -400], [330, 340, -400]], 11, '#61594b'); pipe(b, [[-100, 0, 300], [-100, 330, 300], [380, 330, 300]], 13, RUST);
      valve(b, [-70, 200, -396], '#8a2d1c', 17); valve(b, [120, 60, -396], '#7d6a24'); valve(b, [300, 60, -396], '#8a2d1c'); drum(b, 340, 370, '#4a4034'); chair(b, 290, 380, 2.4); for (let i = 0; i < 22; i++) b('enamel').ball([-60 + 60 * hash(i, 2), 6, 350 + 60 * hash(i, 3)], [10, 8, 9], col('#141312'), 6, 5);
      for (const p of TUBES.boiler) tin(b, p[0], p[1]);
    },
    lamps: (k) => [{ ...bare([-104, 92, 130], [1, 0.33, 0.06], 17 * k.on(6) * (0.8 + 0.2 * k.heat), 1000), from: [-116, 96, 130], aim: [200, 90, 0], wide: 2.3, cone: -2 }, bare([-104, 92, -170], [1, 0.30, 0.05], 8 * k.on(7), 700), strip([170, 326, 60], true, SICK, 4 * k.on(2)), bare([470, 190, 0], TUNGSTEN, 5 * k.on(0), 600)],
    details: { gauge: { eye: [-62, 186, 190], at: [-122, 190, 150] } },
  },
  bath: {
    o: [934, 0, 80], half: [300, 260], h: 270, floor: 0, next: ['pit', 'office'], stage: [30, 0, 110], cramped: true, lens: [[-275, 275], [-228, 60]], ring: [185, 105], wet: 0.7, haze: 0.5, expo: 0.82, glass: { n: [0, 0, 1], d: -249 }, ambient: { sky: [0.012, 0.018, 0.013], ground: [0.008, 0.011, 0.008], fog: [0.007, 0.012, 0.008] }, grade: { green: 1, sat: 0.6 },
    make(b) {
      slab(b, 'tile', '#8f9180', [-307, 307], [-267, 267], 0); slab(b, 'paint', '#8a8c7c', [-307, 307], [-267, 267], 270, 8, -1); wall(b, 'tile', '#c3c7b4', 'x', -267, [-300, 300], [0, 270]); wall(b, 'tile', '#c3c7b4', 'x', 267, [-300, 300], [0, 270]); wall(b, 'tile', '#c3c7b4', 'z', -307, [-260, 260], [0, 270], [[-60, 60, 215]], 6.5); wall(b, 'tile', '#c3c7b4', 'z', 307, [-260, 260], [0, 270], [[-60, 60, 215]]);
      for (let i = 0; i < 4; i++) { const x = -204 + i * 136; b('enamel').box([x, 82, -234], [27, 7, 24], col('#c9cbbd')); b('enamel').ball([x, 80, -230], [23, 12, 19], col('#b6b9a9'), 14, 8); b('metal').bar([x, 90, -250], [x, 104, -250], 1.8, 1.8, col('#8f918a'), 8); b('metal').bar([x, 104, -250], [x, 101, -232], 1.6, 1.4, col('#8f918a'), 8); pipe(b, [[x, 72, -234], [x, 40, -234], [x, 40, -258]], 3, '#7a7a70'); b('metal').box([x, 160, -256], [63, 47, 1.2], col('#4b4d46')); }
      for (let i = 0; i <= 4; i++) b('paint').box([-270 + i * 110, 112, 190], [1.6, 88, 70], col('#5f7264')); for (let i = 0; i < 4; i++) { const a = [0.2, 1.1, 0.05, 0.7][i], hx = -267 + i * 110; b('paint').box([hx + 48 * cos(a), 108, 120 - 48 * sin(a)], [48, 84, 1.4], col('#5f7264'), a); b('enamel').ball([-215 + i * 110, 36, 214], [19, 12, 24], col('#b9bba9'), 14, 8); b('enamel').box([-215 + i * 110, 62, 246], [21, 20, 9], col('#b9bba9')); }
      pipe(b, [[-290, 250, -250], [290, 250, -250]], 5, '#6b6f62'); pipe(b, [[280, 270, 240], [280, 0, 240]], 8, RUST); for (let i = 0; i < 12; i++) b('wood').box([(hash(i, 1) - 0.5) * 500, 0.5, (hash(i, 2) - 0.4) * 300], [9, 0.3, 7], col('#a5a492'), hash(i, 3) * 6);
      for (const p of TUBES.bath) tin(b, p[0], p[1]);
    },
    front: () => { const b = build(); for (let i = 0; i < 4; i++) b.quad([-204 + i * 136 - 61, 115, -249.4], [122, 0, 0], [0, 90, 0], col('#808080')); return [b.mesh(MAT.glass)]; },
    lamps: (k) => [{ ...strip([0, 258, 20], true, SICK, 10.5 * k.on(1)), from: [0, 254, 20], aim: [1, 0, 21], wide: 2.6 }, strip([-136, 226, -240], true, SICK, 4.6 * k.on(2)), strip([136, 226, -240], true, SICK, 4.6 * k.on(3)), bare([-420, 190, 0], TUNGSTEN, 4 * k.on(0), 620), bare([420, 220, 0], [0.9, 1, 0.8], 5 * k.on(5), 620)],
    details: { tap: { eye: [-178, 112, -196], at: [-204, 97, -236], drop: [-204, 100, -232] }, crack: { eye: [40, 150, -190], at: [68, 156, -249] } },
  },
  // upstairs, or next door, or on Monday
  office: {
    o: [1962, 0, 80], half: [700, 520], h: 265, floor: 0, next: ['bath'], stage: [-330, 0, 130], ring: [205, 205], way: -PI / 2, lens: [[-600, 660], [-125, 125]], heart: [230, 0], wet: 0, haze: 0.28, ambient: { sky: [0.10, 0.11, 0.095], ground: [0.10, 0.10, 0.08], fog: [0.012, 0.014, 0.011] }, grade: { green: 0.6, sat: 0.42, black: 0.02 },
    make(b) {
      slab(b, 'asphalt', '#7d7c70', [-707, 707], [-527, 527], 0); slab(b, 'enamel', '#a5a498', [-707, 707], [-527, 527], 265, 8, -1); wall(b, 'enamel', '#b0ad9a', 'x', -527, [-700, 700], [0, 265]); wall(b, 'enamel', '#b0ad9a', 'x', 527, [-700, 700], [0, 265]); wall(b, 'enamel', '#b0ad9a', 'z', -707, [-520, 520], [0, 265], [[-60, 60, 215]]); wall(b, 'enamel', '#b0ad9a', 'z', 707, [-520, 520], [0, 265]);
      for (let i = -7; i <= 7; i++) b('metal').box([i * 100, 264, 0], [1.2, 1.5, 520], col('#a5a496')); for (let i = -5; i <= 5; i++) b('metal').box([0, 264, i * 100], [700, 1.5, 1.2], col('#a5a496'));
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = -30 + i * 200, z = s * 300; b('asphalt').box([x - 98, 68, z], [2.5, 68, 150], col('#9c9a8a')); b('asphalt').box([x, 68, z + s * 98], [98, 68, 2.5], col('#8c8a7c')); b('enamel').box([x, 72, z + s * 50], [92, 2, 44], col('#9a968a')); b('enamel').box([x + 10, 96, z + s * 62], [23, 19, 21], col('#aba793')); b('enamel').box([x + 10, 97, z + s * 40], [18, 14, 0.8], col('#0d1210')); b('enamel').box([x + 10, 75.5, z + s * 22], [24, 1.6, 9], col('#a5a18e')); for (let n = 0; n < 5; n++) b('wood').box([x - 62 + 6 * hash(n, i), 75 + n * 2.2, z + s * 48], [13, 1, 17], col('#b9b7a8'), hash(n, i + 4)); chair(b, x + 8, z - s * 24, s > 0 ? 0 : PI); }
      b('enamel').box([-600, 60, 470], [44, 60, 36], col('#a3a08e')); b('metal').box([-470, 66, 490], [24, 66, 30], col('#7b7d72'));
      for (const p of TUBES.office) tin(b, p[0], p[1]);
    },
    lamps: (k) => [{ ...strip([-330, 257, 0], true, [0.86, 1, 0.80], 9 * k.on(5), 1000), from: [-330, 250, 0], aim: [-329, 0, 1], wide: 2.6, cone: -0.6 }, ...TUBES.office.slice(1, 6).map((p, i) => ({ ...strip(p[0], p[1], [0.86, 1, 0.80], 7 * k.on(i === 3 ? 1 : 5), 1000), cone: -0.6 }))],
    details: { screen: { eye: [10, 116, 268], at: [-22, 94, 340] }, papers: { eye: [-48, 108, 296], at: [-90, 80, 350] } },
  },
  garage: {
    o: [0, 0, 1534], half: [1100, 1000], h: 255, floor: 0, next: ['pit', 'warehouse'], stage: [0, 40, 210], ring: [290, 280], wet: 0.85, haze: 0.5, ambient: { sky: [0.007, 0.012, 0.009], ground: [0.005, 0.007, 0.005], fog: [0.006, 0.012, 0.008] }, grade: { green: 0.9, sat: 0.62 },
    make(b) {
      slab(b, 'floor', '#706f68', [-1107, 1107], [-1007, 1007], 0); slab(b, 'concrete', '#64635c', [-1107, 1107], [-1007, 1007], 255, 8, -1); wall(b, 'concrete', GREY, 'x', -1007, [-1100, 1100], [0, 255], [[-230, 30, 230]], 6); wall(b, 'concrete', GREY, 'x', 1007, [-1100, 1100], [0, 255], [[500, 900, 230]]); wall(b, 'concrete', GREY, 'z', -1107, [-1000, 1000], [0, 255], [[-150, 150, 230]]); wall(b, 'concrete', GREY, 'z', 1107, [-1000, 1000], [0, 255]);
      for (const x of [-740, -370, 370, 740]) for (const z of [-600, -20, 560]) { b('paint').box([x, 128, z], [26, 128, 26], col('#a2a08e')); b('enamel').box([x, 60, z], [26.6, 11, 26.6], col('#8a7a2a')); } for (const z of [-600, -20, 560]) b('concrete').box([0, 236, z], [1100, 19, 22], col('#6f6e66'));
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b('enamel').box([s * 860, 0.25, -900 + i * 225], [230, 0.35, 5], col('#9a998c')); pipe(b, [[-1090, 214, -300], [1090, 214, -300]], 8, '#6e3527'); pipe(b, [[-1090, 226, 260], [1090, 226, 260]], 12, '#5f6058');
      car(b, 850, -340, 0.03, '#3a4648'); car(b, 830, 330, PI + 0.05, '#5a4a38'); car(b, -860, 560, -0.04, '#2e2f33'); drum(b, 420, -640, '#4a4034'); for (let i = 0; i < 9; i++) b('concrete').box([660, 20 - 0 * i, 1020 + i * 46], [200, 8 + i * 14, 24], col(DARK));
      for (const p of TUBES.garage) tin(b, p[0], p[1]);
    },
    lamps: (k) => [{ ...strip(TUBES.garage[0][0], true, SICK, 10 * k.on(1), 1000), from: [0, 226, 40], aim: [1, 0, 41], wide: 2.6 }, ...TUBES.garage.slice(1, 6).map((p, i) => strip(p[0], p[1], i === 2 ? COLD : SICK, (i === 4 ? 9 : 8) * k.on(2 + i), 950)), bare([700, 160, 1180], SODIUM, 15, 1300), bare([-100, 190, -1180], TUNGSTEN, 6 * k.on(0), 800)],
    details: { mirror: { eye: [600, 104, -250], at: [700, 96, -330] }, line: { eye: [620, 10, 40], at: [860, 0, 0] } },
  },
  warehouse: {
    o: [-2014, 0, 1534], half: [900, 1000], h: 720, floor: 0, next: ['garage'], stage: [60, 0, 230], lens: [[-700, 610], [-900, 900]], ring: [320, 300], wet: 0.5, haze: 1.5, ambient: { sky: [0.008, 0.010, 0.011], ground: [0.004, 0.004, 0.004], fog: [0.008, 0.011, 0.012] }, grade: { green: 0.35, sat: 0.66 },
    make(b) {
      slab(b, 'floor', '#67645c', [-907, 900], [-1007, 1007], 0); wall(b, 'brick', '#69493d', 'x', -1007, [-900, 900], [0, 720], WINDOWS.map((x) => [x - 95, x + 95, 610, 210])); wall(b, 'brick', '#69493d', 'x', 1007, [-900, 900], [0, 720]); wall(b, 'brick', '#69493d', 'z', -907, [-1000, 1000], [0, 720], WINDOWS.map((x) => [x - 95, x + 95, 610, 210])); wall(b, 'concrete', GREY, 'z', 900, [-1000, 1000], [0, 720], [[-150, 150, 230]], 6);
      for (const c of WINDOWS) { for (let i = -2; i <= 2; i++) { b('metal').box([c + i * 38, 410, -1007], [2, 200, 3], col(BLACK)); b('metal').box([-907, 410, c + i * 38], [3, 200, 2], col(BLACK)); } for (let j = 0; j < 7; j++) { b('metal').box([c, 230 + j * 60, -1007], [95, 2, 3], col(BLACK)); b('metal').box([-907, 230 + j * 60, c], [3, 2, 95], col(BLACK)); } }
      for (let i = 0; i < 26; i++) { const c = WINDOWS[i % 5], x = c + (floor(hash(i, 1) * 5) - 2) * 38, y = 260 + floor(hash(i, 2) * 6) * 60; b('wood').box([x, y, -1006], [18, 29, 1], col('#26231d')); } // boarded, here and there
      for (const x of [-540, 60 - 480 + 960]) for (const z of [-660, -120, 420, 840]) { b('metal').box([x, 330, z], [15, 330, 3], col('#4d463c')); for (const s of [-1, 1]) b('metal').box([x + s * 15, 330, z], [2.5, 330, 13], col('#4d463c')); }
      for (const z of [-660, -120, 420, 840]) { for (const y of [640, 712]) b('metal').box([0, y, z], [900, 5, 6], col('#453f36')); for (let i = -9; i < 9; i++) b('metal').bar([i * 100, i % 2 ? 640 : 712, z], [(i + 1) * 100, i % 2 ? 712 : 640, z], 3, 3, col('#453f36'), 6); } slab(b, 'metal', '#3f3b34', [-907, 907], [-1007, 1007], 720, 4, -1);
      b('metal').box([760, 330, 0], [130, 3, 1000], col('#3f3a33')); for (let i = -9; i <= 9; i++) b('metal').bar([632, 330, i * 108], [632, 425, i * 108], 1.6, 1.6, col('#3f3a33'), 6); for (const y of [378, 425]) b('metal').bar([632, y, -990], [632, y, 990], 1.8, 1.8, col('#3f3a33'), 6);
      for (const [x, z, l] of [[-260, -300, 380], [300, -430, 300], [-420, 260, 430], [380, 400, 340]]) for (let i = 0; i * 9 < l; i++) b('metal').ball([x, 636 - i * 9, z], i % 2 ? [1.4, 5.5, 3] : [3, 5.5, 1.4], col('#57524a'), 6, 5);
      for (let i = 0; i < 13; i++) { const s = 60 + 50 * hash(i, 5), x = i < 7 ? -760 + 130 * hash(i, 6) : 560 + 190 * hash(i, 6), z = -880 + ((i * 260) % 1750); crate(b, x, 0, z, s, hash(i, 7)); if (hash(i, 8) < 0.5) crate(b, x + 6, s, z, s * 0.7, hash(i, 9) * 2); } for (const [x, z] of [[-620, 330], [-560, 380], [500, -820], [-300, 880]]) drum(b, x, z, '#4a3a2c'); pallet(b, -430, 0, 620, 0.5); pallet(b, -424, 14, 626, 0.7); for (let i = 0; i < 60; i++) b(i % 2 ? 'wood' : 'concrete').box([(hash(i, 11) - 0.5) * 1600, 1.5, (hash(i, 12) - 0.5) * 1850], [3 + 12 * hash(i, 13), 1.5, 3 + 6 * hash(i, 14)], col(i % 2 ? '#5a4c39' : '#77746a'), 6 * hash(i, 15));
    },
    lamps: (k) => [{ ...bare([-330, 930, -1750], COLD, 210 * (0.8 + 0.2 * k.on(5)), 3400), from: [-330, 930, -1750], aim: [60, 60, 0], wide: 0.95, cone: -2 }, hung([60, 300, 0], k.swing, TUNGSTEN, 19 * k.on(0), 1000), bare([1010, 190, 0], SICK, 12 * k.on(2), 1100), bare([-1150, 480, 380], [0.75, 0.62, 0.40], 16, 1500), bare([-700, 250, 700], SODIUM, 5 * k.on(3), 700)],
    details: { chain: { eye: [-200, 210, -230], at: [-260, 262, -300] }, window: { eye: [-60, 130, -560], at: [-400, 460, -1007] } },
  },
};
const WINDOWS = [-720, -360, 0, 360, 720];
// where the tubes hang: [middle, along x?]
const TUBES = { pit: [[[-395, 268, 90], false], [[440, 268, -120], false], [[60, 268, -440], true]], boiler: [[[170, 326, 60], true]], bath: [[[0, 258, 20], true], [[-136, 226, -240], true], [[136, 226, -240], true]], office: [-330, 70, 470].flatMap((x) => [0, -300, 300].map((z) => [[x, 257, z], true])), garage: [[[0, 232, 40], true], [[-555, 232, -300], true], [[555, 232, -300], true], [[-555, 232, 300], true], [[555, 232, 270], true], [[0, 232, 760], true]] };
export const NAMES = Object.keys(PLACES);
export const toRoom = (name, [x, y, z]) => { const o = PLACES[name].o; return [x + o[0], y + (name === 'stair' ? 0 : PLACES[name].floor), z + o[2]]; };
export const meshesOf = (name) => () => { const b = site(); PLACES[name].make(b); return b.meshes(); };
/** How high the ground is at a place's own x, z: the stairs are the only thing that is not flat. */
export const ground = (name, z) => (name !== 'stair' ? 0 : max(0, min(STEPS, Math.ceil((210 - z) / RUN))) * RISE);

/** Where the i-th of a crowd stands round the clear floor of a place: not a circle, nobody evenly spaced, some in front of others; in the room's own measure, or null where there is a wall or something in the way. `back` 1, 2: the rows behind those, where the room has them. */
export function standing(name, i, n, seed, back = 0) {
  const P = PLACES[name], [cx, cz] = P.stage, [rx, rz] = P.ring, h = (k) => hash(seed * 1.7 + i * 13.1, k), row = back ? 1 + back : i % 5 === 3 || i % 5 === 1 ? 1 : 0, a = ((i + 0.72 * (h(1) - 0.5)) / n) * 2 * PI + seed, wob = 1 + 0.10 * sin(a * 3 + seed) + 0.07 * sin(a * 5 + 2 * seed), r = wob * (1 + 0.05 * h(2)) + row * (0.26 + 0.10 * h(3));
  const x = cx + sin(a) * rx * r, z = cz + cos(a) * rz * r, [hx, hz] = P.half;
  if (abs(x) > hx - 42 || abs(z) > hz - 42 || BLOCKED[name]?.some(([bx, bz, br]) => hypot(x - bx, z - bz) < br)) return null;
  return { x, z, yaw: Math.atan2(cx - x, cz - z), row };
}
const BLOCKED = { pit: [[-395, -300, 60], [395, -300, 60], [-395, 300, 60], [395, 300, 60]], boiler: [[-250, -170, 215], [-250, 130, 215], [-190, 130, 125], [-190, -170, 125]], bath: [[-204, -234, 58], [-68, -234, 58], [68, -234, 58], [204, -234, 58], [-215, 190, 90], [-105, 190, 90], [5, 190, 90], [115, 190, 90]], office: [[-30, 300, 120], [-30, -300, 120]], garage: [[-370, -20, 60], [370, -20, 60]], alley: [[148, 400, 110], [150, 340, 70], [150, 470, 70], [-150, 330, 60]] };
