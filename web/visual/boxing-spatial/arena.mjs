// The hall boxing-spatial's fight is in: the ring with its ropes, the stand all the way round it, the rig over it, the
// round in lights and a boxer's gloves. Centimetres, y up, the canvas at 0 and the hall's floor at HALL.
import { build, hash, col, mix3 } from '../troupe.mjs';
const { sin, cos, PI, round } = Math;
export const RING = 300, HALL = -105, ROWS = 8, GROUPS = 4, RIG = 470;
export const RED = '#c3202c', BLUE = '#2450a8', IVORY = '#e9e3d4';
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const ringOf = () => {
  const cv = build(), c0 = col('#c9ccd0'), c1 = col('#a9afb8'), E = RING + 45; // the canvas: paler in the middle, scuffed, a ring painted on it
  cv.grid(60, 60, (u, v) => { const x = (u * 2 - 1) * E, z = (v * 2 - 1) * E; return { p: [x, 0, z], n: [0, 1, 0], c: mix3(c0, c1, 0.35 * hash(round(x / 46), round(z / 46))) }; });
  const mark = build(); mark.grid(96, 1, (u, v) => { const a = u * 2 * PI, q = 112 + 11 * v; return { p: [sin(a) * q, 0.4, cos(a) * q], n: [0, 1, 0], c: col('#5a6f9e') }; }); // the circle painted on it
  const hall = build().quad([-1500, HALL, 1500], [3000, 0, 0], [0, 0, -3000], col('#15161c'));
  const b = build(), dark = col('#1a1d28'), post = col('#5b5f6a');
  for (const [x, z] of SIDES) { const l = [x ? 1 : E, 52, z ? 1 : E]; b.box([x * E, HALL / 2 - 2, z * E], [x ? 2 : E, -HALL / 2 - 2, z ? 2 : E], dark); b.box([x * (E + 2.5), HALL * 0.3, z * (E + 2.5)], [x ? 1 : l[0], 5, z ? 1 : l[2]], col(x + z > 0 ? BLUE : RED)); }
  [[-1, -1, RED], [1, 1, BLUE], [-1, 1, IVORY], [1, -1, IVORY]].forEach(([x, z, k]) => {
    b.bar([x * (RING + 14), HALL, z * (RING + 14)], [x * (RING + 14), 158, z * (RING + 14)], 6, 6, post, 12); b.ball([x * (RING + 14), 160, z * (RING + 14)], 7.5, col(IVORY));
    for (const y of ROPES) b.box([x * (RING + 3), y, z * (RING + 3)], [5, 12, 13], col(k), (x * z > 0 ? 1 : -1) * -PI / 4);
  });
  ROPES.forEach((y, i) => { for (const [x, z] of SIDES) { const along = [z, 0, x]; for (let k = 0; k < 6; k++) { const p = (t) => { const s = (t - 0.5) * 2; return [x * RING + along[0] * s * RING, y - 3.5 * (1 - s * s), z * RING + along[2] * s * RING]; }; b.bar(p(k / 6), p((k + 1) / 6), 1.5, 1.5, col([IVORY, BLUE, IVORY, RED][i]), 7); } } });
  // the rig: a square truss, its lamps apart (they are lit by the song)
  const steel = col('#30333d'), R = 235;
  for (const [x, z] of SIDES) for (const [dy, o] of [[0, 0], [34, 0], [0, 26]]) b.bar([x * (R + o) - z * (R + o), RIG + dy, z * (R + o) - x * (R + o)], [x * (R + o) + z * (R + o), RIG + dy, z * (R + o) + x * (R + o)], 2.6, 2.6, steel, 6);
  for (const [x, z] of SIDES) for (let i = -5; i < 5; i++) { const p = (t, y) => [x * R + z * t * R / 5, y, z * R + x * t * R / 5]; b.bar(p(i, RIG), p(i + 1, RIG + 34), 1.4, 1.4, steel, 5); }
  return [cv.mesh(20), mark.mesh(20), hall.mesh(20), b.mesh(22)];
};
const ROPES = [42, 75, 108, 141];
export const LAMPS = SIDES.flatMap(([x, z]) => [-0.66, 0, 0.66].map((t) => [x * 235 + z * t * 235, RIG - 9, z * 235 + x * t * 235]));
export const lamps = () => [LAMPS.reduce((b, p) => b.box(p, [17, 5, 17], [1, 1, 1]), build()).mesh(23)];

/** Where somebody in the stand sits: the row's own circle, rising from the floor. */
export const seat = (r, a) => { const R = 560 + 74 * r; return [sin(a) * R, HALL + 24 * r, cos(a) * R]; };
const COATS = ['#3b3f58', '#5a3540', '#2f4a4c', '#6a5a40', '#44404a', '#7a6f66', '#2c3350', '#4d2a2a'], SKINS = ['#d9a684', '#b27a55', '#8a5a3c', '#5e3b28', '#e6bd9f'];
/** A quarter of the stand (every fourth of them, so four groups moving apart read as a crowd): the bodies, and with `arms` only their arms, thrown up. */
export const crowd = (group, arms) => () => {
  const b = build();
  for (let r = 0; r < ROWS; r++) { const n = round((2 * PI * (560 + 74 * r)) / 60); for (let i = 0; i < n; i++) {
    const h = (k) => hash(r * 131 + i, k + 3); if (h(0) < 0.05 || Math.floor(h(9) * GROUPS) !== group) continue;
    const a = ((i + 0.5 * (r % 2) + 0.25 * h(1)) / n) * 2 * PI, [x, y, z] = seat(r, a), big = 0.88 + 0.24 * h(2), coat = col(COATS[Math.floor(h(3) * 8)]), skin = col(SKINS[Math.floor(h(4) * 5)]), hair = col(['#1c1614', '#3a2519', '#6b4a2c', '#8c8a88'][Math.floor(h(5) * 4)]), C = cos(a), S = sin(a), to = (u, v, w) => [x + u * C + w * S, y + v * big, z - u * S + w * C]; // w > 0 is away from the ring
    if (arms) { if (h(6) < 0.55) for (const s of [-1, 1]) { const e = to(s * 31, 128, -8), w = to(s * (24 + 14 * h(7)), 166, -10); b.bar(to(s * 21, 104, 0), e, 6, 5, coat, 5); b.bar(e, w, 5, 4, coat, 5); b.ball(w, 6, skin, 6, 4); } continue; }
    b.ball(to(0, 72, 0), [25 * big, 46 * big, 25 * big], coat, 9, 6); b.ball(to(0, 104, 0), [23 * big, 13, 23 * big], coat, 8, 5); b.ball(to(0, 129, -3), [10, 13.5, 11.5], skin, 8, 6); b.ball(to(0, 134, 2.5), [10.8, 11.5, 11], hair, 8, 5);
  } }
  return [b.mesh(22)];
};

/** A stool, its seat at 46. */
export const stool = () => [[[-1, -1], [1, -1], [1, 1], [-1, 1]].reduce((b, [x, z]) => b.bar([x * 12, 44, z * 12], [x * 18, 0, z * 18], 1.6, 1.6, col('#8b8f98'), 6), build().bar([0, 42, 0], [0, 47, 0], 20, 20, col('#d8d2c4'), 18).ball([0, 47, 0], [20, 1.6, 20], col('#d8d2c4'), 18, 6)).mesh(22)];

/** A glove as it sits on a wrist: x out of the palm, y along the hand, z the thumb's side. */
export const glove = (c) => () => { const k = col(c), b = build(); b.ball([1.2, 10.5, -0.3], [7.4, 9.6, 8.2], k, 20, 14); b.ball([3.4, 13.4, -0.3], [6.4, 6.6, 7.6], k, 16, 12); b.ball([3.8, 8.2, 7], [3.7, 6.4, 3.5], k, 12, 9); b.bar([0, -7, 0], [0, 4.5, 0], 5.9, 6.3, k, 18); b.bar([0, -5.6, 0], [0, -0.4, 0], 6.5, 6.6, col(IVORY), 18); b.ball([0, -7, 0], [5.9, 0.8, 5.9], col(IVORY), 16, 4); return [b.mesh(22)]; };

// ---- the round, in lights
const FONT = { R: '11110100011000111110101001001010001', O: '01110100011000110001100011000101110', U: '10001100011000110001100011000101110', N: '10001110011010110011100011000110001', D: '11110100011000110001100011000111110', K: '10001100101010011000101001001010001', ' ': '0'.repeat(35), 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11111000100010000010000011000101110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100' };
/** A line of text in square lamps, 1 high, about its middle, facing +z. */
export const sign = (text) => () => { const b = build(), d = 100 / 7, W = (text.length * 6 - 1) * d; [...text].forEach((ch, n) => { for (let i = 0; i < 35; i++) if (FONT[ch]?.[i] === '1') b.quad([-W / 2 + (n * 6 + (i % 5) + 0.09) * d, 50 - (Math.floor(i / 5) + 0.91) * d, 0], [d * 0.82, 0, 0], [0, d * 0.82, 0], [1, 1, 1]); }); return [b.mesh(23)]; };
export const board = () => [build().box([0, 0, -6], [230, 48, 5], col('#0c0d12')).box([0, 50, -6], [234, 2.5, 7], col('#3a3d48')).box([0, -50, -6], [234, 2.5, 7], col('#3a3d48')).mesh(22)];
