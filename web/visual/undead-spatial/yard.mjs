// The graveyard undead-spatial dances in: an open patch of earth before the stones, an iron fence, dead trees, a chapel
// with one window lit, two lamps, a moon. Centimetres, y up; the lead stands at 0, the stones are behind (-z).
import { build, hash, col, mix3 } from '../troupe.mjs';
const { sin, cos, PI, floor } = Math;
export const MOON = [470, 640, -1330], LANTERNS = [[-335, 268, -210], [360, 268, -330]];
const noise = (x, z) => { const i = floor(x), j = floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(z - j), h = (a, b) => hash(i + a, j + b + 40); return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v; };

export const yard = () => {
  const g = build(), mud = col('#2c3029'), grass = col('#35442f'), stone = ['#7d8488', '#6c7378', '#8b8f8c', '#5f676d'];
  g.grid(90, 70, (u, v) => { const x = (u - 0.5) * 2800, z = 700 - v * 2100, n = noise(x / 90, z / 90) * 0.6 + noise(x / 31, z / 31) * 0.4; return { p: [x, 0, z], n: [0, 1, 0], c: mix3(mud, grass, Math.min(1, Math.max(0, n * 1.6 - 0.35 + (z < -430 ? 0.4 : 0)))) }; });
  const sky = build().grid(48, 14, (u, v) => { const a = (u - 0.5) * 4.4, R = 1540, y = -20 + v * 1500, m = Math.hypot(a - 0.34, (v - 0.42) * 1.3), glow = Math.exp(-m * m * 7); return { p: [sin(a) * R, y, -cos(a) * R], n: [0, 0, 1], c: mix3(mix3(col('#33476a'), col('#0a1020'), Math.min(1, v * 1.7)), col('#6f8bb0'), 0.55 * glow) }; });
  const b = build(), iron = col('#1b1f27');
  for (let i = 0; i < 74; i++) { // the stones: rows that have lost their line, some leaning, some crosses
    const row = floor(i / 15), h = (k) => hash(i, k + 5), x = ((i % 15) - 7) * 118 + 50 * h(1) + (row % 2) * 55, z = -505 - row * 125 - 45 * h(2), w = 22 + 13 * h(3), t = 52 + 46 * h(4), k = col(stone[floor(h(5) * 4)]), yaw = 0.5 * (h(6) - 0.5), tilt = 0.2 * (h(7) - 0.5);
    if (Math.abs(x) < 40 && row === 0) continue;
    if (h(8) < 0.24) { b.bar([x, 0, z], [x + tilt * 90, t + 42, z], 6, 5, k, 6); b.bar([x - 24 + tilt * 62, t + 12, z], [x + 24 + tilt * 62, t + 12, z], 5, 5, k, 6); } else { b.box([x + tilt * t * 0.5, t / 2, z], [w, t / 2, 6], k, yaw); b.grid(12, 1, (u, v) => { const a = u * PI, s = v * 12 - 6, c = cos(a) * w, C = cos(yaw), S = sin(yaw); return { p: [x + tilt * t * 0.5 + c * C + s * S, t + sin(a) * w * 0.72, z - c * S + s * C], n: [cos(a) * C, sin(a), -cos(a) * S], c: k }; }); for (const d of [-6.2, 6.2]) b.grid(12, 1, (u, v) => { const a = u * PI, c = cos(a) * w * v, C = cos(yaw), S = sin(yaw); return { p: [x + tilt * t * 0.5 + c * C + d * S, t + sin(a) * w * 0.72 * v, z - c * S + d * C], n: [0, 0, 1], c: k }; }); }
    if (h(9) < 0.5) b.ball([x, 0, z + 62], [w * 1.05, 11, 52], col('#2b3327'), 10, 6);
  }
  for (let i = -26; i <= 26; i++) { const x = i * 26, z = -432; if (Math.abs(i) < 5) continue; b.bar([x, 0, z], [x, 112 + 6 * (i % 2), z], 1.7, 1.7, iron, 5); b.bar([x, 112 + 6 * (i % 2), z], [x, 126 + 6 * (i % 2), z], 3.4, 0, iron, 5); }
  for (const s of [-1, 1]) { for (const y of [20, 98]) b.bar([s * 126, y, -432], [s * 690, y, -432], 2, 2, iron, 5); b.box([s * 122, 82, -432], [17, 82, 17], col('#565d63')); b.box([s * 122, 168, -432], [22, 5, 22], col('#6c7378')); b.ball([s * 122, 186, -432], 14, col('#6c7378'), 12, 8); }
  const tree = (x, z, H, seed) => { const go = (p, d, l, r, n, k) => { const q = p.map((v, i) => v + d[i] * l); b.bar(p, q, r, r * 0.68, col('#1d2026'), n > 2 ? 8 : 5); if (!n) return; const m = n > 3 ? 2 : 3; for (let i = 0; i < m; i++) { const h = (j) => hash(k * 7 + i, j + seed) - 0.5, e = [d[0] + 1.5 * h(1), d[1] + 0.9 * h(2) + 0.1, d[2] + 1.3 * h(3)], L = Math.hypot(...e); go(q, e.map((v) => v / L), l * (0.72 + 0.2 * h(4)), r * 0.66, n - 1, k * 3 + i + 1); } }; go([x, -5, z], [0.08, 1, 0], H, H * 0.115, 5, seed); };
  tree(-520, -560, 175, 3); tree(610, -640, 200, 8); tree(-930, -860, 190, 14); tree(250, -1010, 165, 21);
  { const w = col('#3a4350'), r = col('#232a35'), x = -330, z = -1150; b.box([x, 130, z], [130, 130, 90], w); for (const s of [-1, 1]) b.quad([x + s * 150, 250, z - 105], [0, 0, 210], [-s * 150, 150, 0], r); b.quad([x - 130, 260, z + 90], [260, 0, 0], [130, 130, 0], w, undefined); b.box([x + 175, 210, z], [52, 210, 52], w); b.bar([x + 175, 420, z], [x + 175, 640, z], 74, 0, r, 4); }
  for (const [x, y, z] of LANTERNS) { b.bar([x, 0, z], [x, y - 22, z], 5, 3.4, iron, 8); b.box([x, 6, z], [11, 6, 11], iron); b.bar([x, y + 16, z], [x, y + 34, z], 17, 0, iron, 4); b.box([x, y - 20, z], [12, 2, 12], iron); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.bar([x + i * 11, y - 20, z + j * 11], [x + i * 13, y + 16, z + j * 13], 1, 1, iron, 4); }
  const lit = build(), amber = col('#ffcf7a'); for (const [x, y, z] of LANTERNS) lit.ball([x, y - 3, z], [8, 13, 8], amber, 10, 8); lit.box([-330, 170, -1058], [16, 34, 2], col('#e0a04a')); lit.grid(40, 1, (u, v) => { const a = u * 2 * PI; return { p: [MOON[0] + cos(a) * 105 * v, MOON[1] + sin(a) * 105 * v, MOON[2]], n: [0, 0, 1], c: mix3([0.97, 0.97, 0.9], [0.84, 0.89, 0.94], v) }; });
  for (const [x, y, r] of [[-30, 25, 22], [38, -12, 28], [-12, -46, 17], [20, 48, 12]]) lit.grid(20, 1, (u, v) => { const a = u * 2 * PI; return { p: [MOON[0] + x + cos(a) * r * v, MOON[1] + y + sin(a) * r * v, MOON[2] + 2], n: [0, 0, 1], c: [0.8, 0.84, 0.86] }; });
  return [g.mesh(20), sky.mesh(23), b.mesh(22), lit.mesh(23)];
};
