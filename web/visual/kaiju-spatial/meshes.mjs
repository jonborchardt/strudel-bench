// kaiju-spatial's meshes, built once: a box, a ball, a tapering tube, the walls and roof of a house, and the monster's
// shell. Each is { V: points, N: normals, I: triangles }; a house's V has a fourth number, 1 on its roof.
import { ball as sphere } from '../accretion-spatial/gl.mjs';

export function box() {
  const V = [], N = [], I = [];
  for (let f = 0; f < 6; f++) {
    const ax = f >> 1, sg = f & 1 ? 1 : -1, b = V.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = n[ax] = sg; p[(ax + 1) % 3] = i; p[(ax + 2) % 3] = j; V.push(...p); N.push(...n); }
    I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  return pack(V, N, I);
}
export function ball(n) { const m = sphere(n); return { V: m.V, N: m.V, I: m.I }; }
/** A tube along y from -1 to 1, closed at both ends. */
export function tube(n) {
  const V = [], N = [], I = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); V.push(c, -1, s, c, 1, s); N.push(c, 0, s, c, 0, s); }
  for (let i = 0; i < n; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  for (const y of [-1, 1]) { const b = V.length / 3; V.push(0, y, 0); N.push(0, y, 0); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; V.push(Math.cos(a), y, Math.sin(a)); N.push(0, y, 0); } for (let i = 0; i < n; i++) I.push(b, b + 1 + i, b + 2 + i); }
  return pack(V, N, I);
}
/** A house's four walls and its roof over [0,1] cubed; the roof apart, so it can lie lower than the walls that are left. */
export function house() {
  const V = [], N = [], I = [];
  const quad = (pts, n, roof) => { const b = V.length / 4; for (const p of pts) { V.push(...p, roof); N.push(...n); } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); };
  quad([[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], [0, 0, 1], 0); quad([[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 0, -1], 0);
  quad([[1, 0, 1], [1, 0, 0], [1, 1, 1], [1, 1, 0]], [1, 0, 0], 0); quad([[0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1]], [-1, 0, 0], 0);
  quad([[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]], [0, 1, 0], 1);
  return pack(V, N, I);
}
/** The shell, a horseshoe crab's: broad and round in front (+x), drawn in behind to two points, keels along its back, a toothed rim, hollow under. */
export function shell(rows = 40, round = 160) {
  const at = (r, a) => { // r: 0 the crown, 1 the rim, 2 the middle of the belly; a: round, 0 is the front
    const under = r > 1, q = under ? 2 - r : r, c = Math.cos(a), s = Math.sin(a), back = Math.max(0, -c);
    const tooth = Math.max(0, 1 - Math.abs(((a / (Math.PI * 2)) * 34 + 0.5) % 1 - 0.5) * 3.2) * q ** 22, horn = Math.exp(-(((Math.abs(Math.atan2(s, c)) - 2.35) / 0.17) ** 2)) * q ** 6;
    const R = 1 + 0.055 * tooth + 0.30 * horn - 0.17 * back * back * q, x = 0.29 * c * R * q + (c > 0 ? 0.02 * q * c : 0), z = 0.26 * s * R * q * (1 - 0.18 * back);
    if (under) return [x * 0.985, -0.018 - 0.060 * (1 - q ** 3) + 0.012 * Math.cos(q * 26), z * 0.985];
    const keel = (z0, w) => Math.exp(-(((z - z0) / w) ** 2)), ribs = 0.0045 * Math.max(0, Math.sin(q * 30 + 2.2 * c)) * (1 - q ** 8);
    const y = 0.155 * (1 - q ** 2.6) ** 0.72 * (0.86 + 0.14 * c) - 0.012 * q ** 8 + 0.020 * horn + (0.018 * keel(0, 0.013) + 0.012 * (keel(0.105, 0.011) + keel(-0.105, 0.011))) * (1 - q ** 5) * (0.55 + 0.45 * Math.sin(x * 95)) + ribs;
    return [x, y, z];
  };
  const V = [], N = [], I = [], n = rows * 2;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= round; i++) {
    const r = Math.min(1.995, Math.max(0.005, (j / n) * 2)), a = (i / round) * Math.PI * 2, e = 0.004, p = at(r, a), u = at(Math.min(2, r + e), a).map((x, k) => x - at(Math.max(0, r - e), a)[k]), v = at(r, a + e).map((x, k) => x - at(r, a - e)[k]);
    const m = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...m) || 1; V.push(...p); N.push(m[0] / l, m[1] / l, m[2] / l);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < round; i++) { const a = j * (round + 1) + i, b = a + round + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  if (N[1] < 0) for (let i = 0; i < N.length; i++) N[i] = -N[i];
  return pack(V, N, I);
}
const pack = (V, N, I) => ({ V: new Float32Array(V), N: new Float32Array(N), I: new Uint32Array(I) });
