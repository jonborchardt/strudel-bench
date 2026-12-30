// The house cabaret-spatial plays: a gold proscenium with its bulbs, red velvet that opens, a boarded stage, a tinsel wall
// with five arches of neon, tables in front. Centimetres, y up, the boards at 0, the audience toward +z.
import { build, hash, col, mix3 } from '../troupe.mjs';
const { sin, cos, PI, floor, round, abs, max, min } = Math;
export const HALF = 480, TOP = 430, PIT = -115, FRONT = 225, ARCHES = 5, PHASES = 3;
/** Where cloth hangs that somebody could walk through: the velvet, in front of everybody, and the legs, between the lanes they walk in (`lane` in numbers.mjs). */
export const VELVET = 190, EDGE = 352, LEGS = [84, -18], LEG = (k) => 505 + 45 * k, WIDE = 120;
const GOLD = col('#c8922e'), DARKGOLD = col('#7a4f18'), WALL = col('#3a1220');

export const house = () => {
  const f = build(), wood = [col('#7a4a2a'), col('#6b3f24'), col('#865432'), col('#734628')];
  for (let i = 0; i < 52; i++) f.quad([-650 + i * 25, 0, FRONT], [24.4, 0, 0], [0, 0, -FRONT - 345], wood[floor(4 * hash(i, 2))]);
  const b = build(), step = col('#efe2c4');
  b.box([0, PIT / 2 - 3, FRONT - 2], [HALF + 90, -PIT / 2 - 3, 4], col('#4a1626')).box([0, -4, FRONT + 4], [HALF + 90, 5, 6], GOLD); // the front of the stage
  for (let i = -9; i <= 9; i++) b.box([i * 58, PIT / 2, FRONT + 4], [3, 44, 2], DARKGOLD);
  for (const s of [-1, 1]) { // the columns, and the wall of the house beyond them
    b.box([s * (HALF + 45), (TOP + PIT) / 2 + 60, 190], [45, (TOP - PIT) / 2 + 60, 20], DARKGOLD); for (let k = 0; k < 4; k++) b.bar([s * (HALF + 14 + k * 21), PIT, 216], [s * (HALF + 14 + k * 21), TOP, 216], 9, 9, GOLD, 10);
    b.box([s * (HALF + 45), TOP + 4, 206], [54, 14, 34], GOLD).box([s * (HALF + 45), 6, 206], [54, 12, 34], GOLD).box([s * 1060, 250, 185], [490, 620, 10], WALL);
  }
  b.box([0, TOP + 95, 190], [HALF + 100, 78, 24], WALL).box([0, TOP + 20, 212], [HALF + 100, 9, 14], GOLD).box([0, TOP + 176, 212], [HALF + 100, 9, 18], GOLD).box([0, 900, 185], [HALF + 100, 290, 10], WALL);
  const red = col('#9c1424'); // the swags over the opening
  for (let i = 0; i < 6; i++) { const x0 = -HALF + i * 160; b.grid(26, 8, (u, v) => { const a = u * PI, drop = 26 + 62 * sin(a) * v; return { p: [x0 + u * 160, TOP + 14 - drop * (0.15 + 0.85 * v), 212 + 9 * sin(v * 17) * sin(a) + 6 * v], n: [0.25 * cos(a), 0.5 * cos(v * 17), 0.8], c: v > 0.93 ? GOLD : red, a: 0.6 + 0.4 * sin(v * 17) ** 2 }; }); }
  for (let k = 0; k < 3; k++) b.box([0, 11 + 22 * k, -262 - 26 * k], [230 - 30 * k, 11, 40], col('#3c2a5c')).box([0, 21 + 22 * k, -221 - 26 * k], [230 - 30 * k, 1.6, 1.5], step); // the stairs nobody trusts
  for (const s of [-1, 1]) for (let k = 0; k < LEGS.length; k++) { const x0 = s * LEG(k), z0 = LEGS[k]; b.grid(60, 1, (u, v) => { const a = u * 6 * PI; return { p: [x0 + s * u * WIDE, v * 980, z0 + 5 * sin(a)], n: [-0.7 * cos(a), 0, 0.7], c: col('#4a1030'), a: 0.6 + 0.4 * sin(a) }; }); } // the legs, one behind another, that hide the wings
  const dark = build().quad([-1500, PIT, 1500], [3000, 0, 0], [0, 0, -1300], col('#1a0c14'));
  return [f.mesh(20), b.mesh(22), dark.mesh(20)];
};
/** The tinsel wall, white: the number gives it its colour. */
export const tinsel = () => [build().grid(420, 6, (u, v) => { const x = (u - 0.5) * 1700, i = u * 210, k = hash(round(i), 3); return { p: [x, v * 980, -335 + 5 * sin(i * PI) + 3 * k], n: [0.8 * cos(i * PI), 0.2 * (k - 0.5), 0.7], c: [0.45 + 0.5 * k, 0.45 + 0.5 * k, 0.45 + 0.5 * k], a: 0.5 + 0.5 * v }; }).mesh(22)];
/** One of the arches of neon, 0 the smallest. */
export const arch = (k) => () => { const r = 120 + 62 * k, y0 = 70, z = -322 + 3 * k, L = y0, all = 2 * L + PI * r, at = (t) => { const s = t * all; return s < L ? [-r, s, -1, 0] : s > all - L ? [r, all - s, 1, 0] : (() => { const a = PI - (s - L) / r; return [cos(a) * r, y0 + sin(a) * r, cos(a), sin(a)]; })(); }; return [build().grid(80, 1, (u, v) => { const [x, y, nx, ny] = at(u), w = (v - 0.5) * 13; return { p: [x + nx * w, y + ny * w, z], n: [0, 0, 1], c: [1, 1, 1] }; }).mesh(23)]; };
/** Half of the curtain, hung from x = 0 at the column and drawn to 1 across: squeezed in x its folds deepen by themselves. */
export const velvet = () => { const red = col('#b3182a'), deep = col('#5e0c18'); return [build().grid(260, 14, (u, v) => { const a = u * 34 * PI, y = v * (TOP + 20), z = 9 * sin(a + 0.6 * sin(v * 3)); return { p: [u * 100, y, z], n: [-0.75 * cos(a), 0, 0.66], c: v < 0.035 ? GOLD : mix3(deep, red, 0.35 + 0.65 * (0.5 + z / 18)), a: 0.45 + 0.55 * (0.5 + z / 18) }; }).mesh(22)]; };

// ---- lights that are things: each in PHASES sets, so that a chase is which set is on
const bulbs = [...Array.from({ length: 15 }, (_, i) => [-HALF - 2, 24 + i * 28, 222]), ...Array.from({ length: 33 }, (_, i) => [-HALF + 15 + i * 29.1, TOP + 20, 230]), ...Array.from({ length: 15 }, (_, i) => [HALF + 2, 24 + (14 - i) * 28, 222])];
export const chase = (k) => () => [bulbs.reduce((b, p, i) => (i % PHASES === k ? b.ball(p, 6.4, [1, 1, 1], 10, 7) : b), build().ball([0, -900, 0], 0.1, [1, 1, 1], 3, 2)).mesh(23)];
export const FOOT = Array.from({ length: 13 }, (_, i) => [(i - 6) * 74, 7, FRONT - 14]);
export const foot = (k) => () => [FOOT.reduce((b, p, i) => (i % PHASES === k ? b.ball(p, [8, 6, 6], [1, 1, 1], 12, 8) : b), build()).mesh(23)];

// ---- the audience: their own age, from behind
export const GROUPS = 3;
export const crowd = (group, arms) => () => {
  const b = build(), hairs = ['#d9d6cf', '#b8b2a8', '#e9e5da', '#8d8a86', '#c9b7d6'], coats = ['#2a2036', '#3a1c28', '#1f2a3a', '#2f2a22'];
  for (let i = 0; i < 34; i++) { const h = (k) => hash(i, k + 11), row = i % 2, x = (floor(i / 2) - 8) * 72 + 26 * h(1) + row * 34, z = 375 + row * 105 + 24 * h(2), y = PIT + 8 * h(3); if (i % GROUPS !== group) continue;
    const coat = col(coats[floor(4 * h(4))]), hair = col(hairs[floor(5 * h(5))], 0.62), skin = col('#a8765a', 0.62); // from behind, against the light of the stage
    if (arms) { for (const s of [-1, 1]) { const e = [x + s * 27, y + 112, z - 10], w = [x + s * (20 + 12 * h(6)), y + 146, z - 14]; b.bar([x + s * 20, y + 88, z], e, 6.5, 5, coat, 6).bar(e, w, 5, 3.6, coat, 6).ball(w, 5.6, skin, 7, 5); } continue; }
    b.ball([x, y + 56, z], [25, 42, 19], coat, 12, 8).ball([x, y + 88, z], [23, 13, 17], coat, 10, 6).ball([x, y + 112, z - 3], [10, 13, 11], skin, 10, 7);
    if (h(7) < 0.75) b.ball([x, y + 116, z + 1.5], [11.4, 12, 11.6], hair, 12, 8); if (h(7) < 0.3) b.ball([x, y + 130, z + 4], [6, 5.5, 6], hair, 9, 6); // a bun
  }
  return [b.mesh(22)];
};
export const TABLES = [-430, -215, 0, 215, 430].map((x, i) => [x + 30, PIT + 78, 300 + 24 * (i % 2)]);
export const tables = () => { const b = build(), lamp = build(); for (const [x, y, z] of TABLES) { b.bar([x, PIT, z], [x, y - 2, z], 4, 4, col('#2a1c14'), 8).bar([x, y - 3, z], [x, y, z], 40, 40, col('#cfc4b4', 0.6), 24).ball([x, y, z], [40, 0.8, 40], col('#cfc4b4', 0.6), 24, 4).bar([x, y, z], [x, y + 9, z], 3, 2, GOLD, 8); lamp.bar([x, y + 9, z], [x, y + 21, z], 10, 6, [1, 0.62, 0.34], 12); } return [b.mesh(22), lamp.mesh(23)]; };

// ---- what they have with them
/** A walking frame about its own middle, the grips at 84, tennis balls on the feet. */
export const GRIP = [27, 84, -4];
export const frame = () => { const b = build(), m = col('#c9ced8'), g = col('#3a3d48'); for (const s of [-1, 1]) { b.bar([s * 27, 84, -18], [s * 27, 84, 12], 1.7, 1.7, m, 8).bar([s * 27, 84, -18], [s * 31, 4, -24], 1.6, 1.6, m, 8).bar([s * 27, 84, 12], [s * 31, 4, 22], 1.6, 1.6, m, 8).bar([s * 29, 40, -21], [s * 29, 40, 17], 1.3, 1.3, m, 7).bar([s * 27, 84, -13], [s * 27, 84, 5], 2.6, 2.6, g, 9); for (const z of [-24, 22]) b.ball([s * 31, 4, z], 4.6, col('#d6e83a'), 10, 8); } for (const y of [80, 46]) b.bar([-27.6, y, 13], [27.6, y, 13], 1.5, 1.5, m, 8); return [b.mesh(22)]; };
/** A top hat, its brim at 0. */
export const hat = (c) => () => { const k = col(c), b = build(); b.bar([0, 0, 0], [0, 24, 0], 16.4, 18, k, 28).bar([0, 0.6, 0], [0, 5, 0], 16.9, 17.2, col('#c9202f'), 28); for (const [y, r, n] of [[24, 18, 1], [1, 25, 1], [-0.4, 25, -1]]) b.grid(28, 1, (u, v) => ({ p: [sin(u * 2 * PI) * r * v, y, cos(u * 2 * PI) * r * v], n: [0, n, 0], c: k })); b.bar([0, -0.4, 0], [0, 1, 0], 25, 25, k, 28); return [b.mesh(22)]; };
/** A cane through a fist, along z (the thumb's side). */
export const cane = () => [build().bar([3, 9, -84], [3, 9, 16], 1.3, 1.5, col('#17151d'), 8).bar([3, 9, -88], [3, 9, -80], 1.6, 1.6, col('#f0ece2'), 8).ball([3, 9, 18], 3.4, col('#e0a92a'), 10, 8).mesh(22)];
/** A round pool of light lying on the boards, 100 across. */
export const pool = () => [build().grid(28, 8, (u, v) => ({ p: [100 * sin(u * 2 * PI) * v, 0, 100 * cos(u * 2 * PI) * v], n: [0, 1, 0], c: [1, 1, 1], a: (1 - v ** 3) ** 1.2 })).mesh(24)];
export const wire = () => [build().bar([0, 0, 0], [0, 600, 0], 0.6, 0.6, col('#b9b2c8'), 5).mesh(22)];
export const scrap = () => [build().quad([-4, -2.5, 0], [8, 0, 0], [0, 5, 0], [1, 1, 1]).mesh(23)];
