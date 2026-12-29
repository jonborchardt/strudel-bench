// wonderland's things, built once: porcelain, chessmen, mushrooms, flowers, furniture, trees. Every mesh is
// { V: x, y, z and which part of the thing it is; N: normals; U: u, v; I: triangles }. A normal may point either way (the
// shader turns it to the eye), so nothing here cares about winding.
import { random } from '../glkit.mjs';

const TAU = Math.PI * 2, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, mixv = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const blank = () => ({ V: [], N: [], U: [], I: [] });
export const pack = (m) => ({ V: new Float32Array(m.V), N: new Float32Array(m.N), U: new Float32Array(m.U), I: new Uint32Array(m.I) });

/** A surface p(u, v) over [0,1]², n by m squares, its normals worked out from its neighbours. */
export function surf(o, p, n, m, part = 0) {
  const b = o.V.length / 4, e = 1e-3;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / m, q = p(u, v), du = sub(p(Math.min(1, u + e), v), p(Math.max(0, u - e), v)), dv = sub(p(u, Math.min(1, v + e)), p(u, Math.max(0, v - e)));
    let k = cross(du, dv); if (Math.hypot(...k) < 1e-10) { const v2 = v < 0.5 ? v + 0.02 : v - 0.02; k = cross(sub(p(Math.min(1, u + e), v2), p(Math.max(0, u - e), v2)), sub(p(u, Math.min(1, v2 + e)), p(u, Math.max(0, v2 - e)))); }
    o.V.push(...q, part); o.N.push(...unit(k)); o.U.push(u, v);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = b + j * (n + 1) + i, c = a + n + 1; o.I.push(a, a + 1, c, a + 1, c + 1, c); }
  return o;
}
/** A turned shape: `pts` [radius, height]; a point written twice is a sharp edge. */
export function lathe(o, pts, n = 28, part = 0) {
  const runs = [[pts[0]]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], c = pts[i]; if (a[0] === c[0] && a[1] === c[1]) runs.push([c]); else runs.at(-1).push(c); }
  for (const r of runs) {
    const b = o.V.length / 4, m = r.length - 1;
    r.forEach(([x, y], j) => { const p = r[Math.max(0, j - 1)], q = r[Math.min(m, j + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a); o.V.push(c * x, y, s * x, part); o.N.push((c * dy) / l, -dx / l, (s * dy) / l); o.U.push(i / n, m ? j / m : 0); } });
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = b + j * (n + 1) + i, c = a + n + 1; o.I.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  return o;
}
/** A smooth curve through points, u over all of them. */
const curve = (P) => (u) => { const x = Math.min(P.length - 1.0001, Math.max(0, u * (P.length - 1))), i = Math.floor(x), t = x - i, g = (k) => P[Math.min(P.length - 1, Math.max(0, k))], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)); };
/** A pipe along points [x, y, z, radius], `n` round. */
export function pipe(o, P, n = 10, m = 16, part = 0, flat = 1) {
  const c = curve(P), F = []; let up = [0, 0, 1];
  for (let j = 0; j <= m; j++) { const a = c(Math.max(0, j / m - 0.01)), b = c(Math.min(1, j / m + 0.01)), t = unit(sub(b, a)); let r = cross(t, up); if (Math.hypot(...r) < 1e-3) r = cross(t, [1, 0, 0]); r = unit(r); up = cross(r, t); F.push([c(j / m), r, up]); }
  const b = o.V.length / 4;
  F.forEach(([p, r, u], j) => { for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, x = Math.cos(a), y = Math.sin(a) * flat, q = [0, 1, 2].map((k) => r[k] * x + u[k] * y); o.V.push(...q.map((d, k) => p[k] + d * p[3]), part); o.N.push(...unit(q)); o.U.push(i / n, j / m); } });
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = b + j * (n + 1) + i, d = a + n + 1; o.I.push(a, a + 1, d, a + 1, d + 1, d); }
  return o;
}
/** Another mesh put into this one: scaled, turned about y then x, moved. */
function add(o, m, { s = [1, 1, 1], ry = 0, rx = 0, rz = 0, p = [0, 0, 0], part = null } = {}) {
  const b = o.V.length / 4, R = (v) => { let [x, y, z] = v; [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)]; [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)]; return [x * Math.cos(ry) + z * Math.sin(ry), y, z * Math.cos(ry) - x * Math.sin(ry)]; };
  for (let i = 0; i < m.V.length / 4; i++) { o.V.push(...R([m.V[i * 4] * s[0], m.V[i * 4 + 1] * s[1], m.V[i * 4 + 2] * s[2]]).map((x, k) => x + p[k]), part ?? m.V[i * 4 + 3]); o.N.push(...unit(R([m.N[i * 3] / s[0], m.N[i * 3 + 1] / s[1], m.N[i * 3 + 2] / s[2]]))); o.U.push(m.U[i * 2], m.U[i * 2 + 1]); }
  for (const i of m.I) o.I.push(i + b); return o;
}

/** A box with its edges taken off. The shader sets how far each corner is drawn in (U.x: the face it belongs to), so a bevel has one width whatever the box is stretched to. */
function box() {
  const o = blank(), at = (c, a) => c * 3 + a, S = (c, k) => ((c >> k) & 1 ? 1 : -1);
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) { o.V.push(S(c, 0), S(c, 1), S(c, 2), 0); o.N.push(...[0, 1, 2].map((k) => (k === a ? S(c, k) : 0))); o.U.push(a, 0); }
  const quad = (a, b, c, d) => o.I.push(a, b, c, b, d, c);
  for (let a = 0; a < 3; a++) { const [i, j] = [(a + 1) % 3, (a + 2) % 3]; for (const s of [0, 1]) { const c = s << a; quad(at(c, a), at(c | (1 << i), a), at(c | (1 << j), a), at(c | (1 << i) | (1 << j), a)); } for (let q = 0; q < 4; q++) { const c = ((q & 1) << i) | ((q >> 1) << j); quad(at(c, i), at(c | (1 << a), i), at(c, j), at(c | (1 << a), j)); } }
  for (let c = 0; c < 8; c++) o.I.push(at(c, 0), at(c, 1), at(c, 2)); return o;
}
const plainBox = (s, p, part = 0) => { const o = blank(); for (let a = 0; a < 3; a++) for (const g of [-1, 1]) { const b = o.V.length / 4; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const v = [0, 0, 0], n = [0, 0, 0]; v[a] = n[a] = g; v[(a + 1) % 3] = i; v[(a + 2) % 3] = j; o.V.push(v[0] * s[0] + p[0], v[1] * s[1] + p[1], v[2] * s[2] + p[2], part); o.N.push(...n); o.U.push(i / 2 + 0.5, j / 2 + 0.5); } o.I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } return o; };
const ball = (n = 16) => surf(blank(), (u, v) => { const a = u * TAU, b = v * Math.PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; }, n * 2, n);
const tube = (n = 14) => { const o = lathe(blank(), [[1, -1], [1, 1]], n); lathe(o, [[0, 1], [1, 1]], n); return lathe(o, [[1, -1], [0, -1]], n); };

// ---- the tea things: about one unit across, standing on y = 0. Part 0 glaze with its pattern, 1 gilding, 2 what is in it
function cup() {
  const o = blank(); lathe(o, [[0, 0.06], [0.34, 0.06], [0.38, 0], [0.42, 0], [0.42, 0.07], [0.40, 0.11], [0.58, 0.22], [0.78, 0.45], [0.90, 0.75], [1.0, 1.06]], 40);
  lathe(o, [[1.0, 1.06], [1.01, 1.09], [0.97, 1.09]], 40, 1); lathe(o, [[0.97, 1.09], [0.87, 0.76], [0.74, 0.45], [0.5, 0.24], [0, 0.18]], 40, 3); lathe(o, [[0.915, 0.9], [0, 0.9]], 40, 2);
  return pipe(o, [[0.90, 0.92, 0, 0.055], [1.22, 1.02, 0, 0.05], [1.42, 0.78, 0, 0.055], [1.26, 0.48, 0, 0.05], [0.80, 0.42, 0, 0.06]], 10, 22, 1);
}
const saucer = () => { const o = blank(); lathe(o, [[0, 0.05], [0.5, 0.05], [0.55, 0], [0.62, 0], [0.8, 0.05], [1.35, 0.20], [1.5, 0.27]], 44); lathe(o, [[1.5, 0.27], [1.51, 0.30], [1.46, 0.295]], 44, 1); return lathe(o, [[1.46, 0.295], [0.9, 0.13], [0.55, 0.10], [0.5, 0.075], [0, 0.075]], 44, 3); };
function pot() {
  const o = blank(); lathe(o, [[0, 0.06], [0.5, 0.06], [0.55, 0], [0.62, 0], [0.64, 0.10], [0.62, 0.15], [0.92, 0.42], [1.05, 0.80], [1.0, 1.18], [0.78, 1.50], [0.56, 1.62]], 44); lathe(o, [[0.56, 1.62], [0.62, 1.66], [0.62, 1.70], [0.54, 1.72]], 44, 1);
  lathe(o, [[0.56, 1.70], [0.50, 1.80], [0.30, 1.92], [0.10, 1.97]], 36); lathe(o, [[0.09, 1.96], [0.06, 2.02], [0.13, 2.10], [0.13, 2.18], [0, 2.25]], 20, 1);
  pipe(o, [[0.85, 0.45, 0, 0.24], [1.30, 0.62, 0, 0.19], [1.52, 1.05, 0, 0.13], [1.66, 1.48, 0, 0.10], [1.92, 1.66, 0, 0.115]], 16, 26); pipe(o, [[1.90, 1.65, 0, 0.12], [1.95, 1.68, 0, 0.12]], 16, 2, 1);
  return pipe(o, [[-0.72, 1.44, 0, 0.08], [-1.15, 1.68, 0, 0.075], [-1.55, 1.38, 0, 0.08], [-1.48, 0.86, 0, 0.075], [-0.98, 0.52, 0, 0.09]], 12, 26, 1);
}
const spoon = () => { const o = blank(); surf(o, (u, v) => { const a = u * TAU, r = v; return [0.24 * r * Math.cos(a), 0.10 * (r * r - 1) + 0.08, 0.36 * r * Math.sin(a)]; }, 24, 6, 1); return pipe(o, [[0, 0.08, 0.34, 0.035], [0, 0.12, 0.7, 0.03], [0, 0.10, 1.3, 0.035], [0, 0.06, 1.8, 0.07]], 8, 14, 1, 0.5); };
const cake = () => { const o = blank(); lathe(o, [[0, 0.02], [1.2, 0.02], [1.25, 0.06], [1.25, 0.1], [0.9, 0.1]], 40, 1); lathe(o, [[0.95, 0.1], [0.98, 0.5], [0.95, 0.56], [0.95, 0.56], [0.7, 0.58]], 40, 4); lathe(o, [[0.7, 0.58], [0.72, 0.95], [0.69, 1.0], [0.69, 1.0], [0.42, 1.02]], 40, 5); lathe(o, [[0.42, 1.02], [0.44, 1.36], [0.41, 1.42], [0, 1.46]], 40, 4); add(o, ball(8), { s: [0.11, 0.11, 0.11], p: [0, 1.55, 0], part: 6 }); return o; };
const bottle = () => { const o = blank(); lathe(o, [[0, 0.02], [0.32, 0], [0.36, 0.05], [0.36, 0.7], [0.30, 0.86], [0.12, 1.0], [0.11, 1.22], [0.15, 1.24], [0.15, 1.3], [0.1, 1.3]], 28, 7); return lathe(o, [[0.1, 1.24], [0.1, 1.42], [0, 1.43]], 16, 8); };

// ---- the chessmen, one unit tall
const FOOT = [[0, 0], [0.24, 0], [0.24, 0], [0.245, 0.03], [0.23, 0.07], [0.20, 0.085], [0.205, 0.11], [0.17, 0.14]];
const man = (rest, n = 36) => lathe(blank(), [...FOOT, ...rest], n);
const pawn = () => man([[0.11, 0.24], [0.085, 0.42], [0.09, 0.56], [0.155, 0.60], [0.155, 0.63], [0.09, 0.655], [0.08, 0.68], [0.15, 0.74], [0.175, 0.82], [0.15, 0.92], [0.08, 0.98], [0, 1]]);
function rook() { const o = man([[0.135, 0.26], [0.125, 0.5], [0.13, 0.66], [0.19, 0.72], [0.19, 0.75], [0.19, 0.75], [0.185, 0.88], [0.185, 0.88], [0.13, 0.88], [0.13, 0.88], [0.13, 0.82], [0, 0.82]]); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; surf(o, (u, v) => { const w = v * 4, k = [[0.185, 0.87], [0.19, 1], [0.13, 1], [0.13, 0.87], [0.185, 0.87]], j = Math.min(3, Math.floor(w)), q = mixv(k[j], k[j + 1], w - j), b = a + (u - 0.5) * 0.66; return [q[0] * Math.cos(b), q[1], q[0] * Math.sin(b)]; }, 5, 16); for (const e of [-0.33, 0.33]) surf(o, (u, v) => [(0.13 + 0.057 * u) * Math.cos(a + e), 0.87 + 0.13 * v, (0.13 + 0.057 * u) * Math.sin(a + e)], 1, 1); } return o; }
const bishop = () => { const o = man([[0.10, 0.28], [0.075, 0.50], [0.08, 0.60], [0.15, 0.64], [0.15, 0.67], [0.085, 0.69], [0.085, 0.72], [0.135, 0.79], [0.13, 0.87], [0.05, 0.955]]); add(o, ball(8), { s: [0.035, 0.035, 0.035], p: [0, 0.975, 0] }); return pipe(o, [[0.12, 0.86, -0.09, 0.012], [0.15, 0.83, 0, 0.012], [0.12, 0.86, 0.09, 0.012]], 6, 8, 1); };
const queen = () => { const o = man([[0.115, 0.26], [0.08, 0.48], [0.08, 0.62], [0.155, 0.66], [0.155, 0.69], [0.085, 0.71], [0.09, 0.76], [0.16, 0.90], [0.16, 0.90], [0.11, 0.88], [0.06, 0.94], [0, 0.95]]); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; add(o, ball(6), { s: [0.026, 0.03, 0.026], p: [0.155 * Math.cos(a), 0.915, 0.155 * Math.sin(a)], part: 1 }); } return add(o, ball(8), { s: [0.036, 0.036, 0.036], p: [0, 0.965, 0], part: 1 }); };
const king = () => { const o = man([[0.12, 0.26], [0.085, 0.46], [0.085, 0.60], [0.16, 0.64], [0.16, 0.67], [0.09, 0.69], [0.095, 0.73], [0.16, 0.85], [0.15, 0.87], [0.10, 0.90], [0, 0.915]]); add(o, plainBox([0.016, 0.052, 0.014], [0, 0.955, 0]), { part: 1 }); return add(o, plainBox([0.040, 0.014, 0.014], [0, 0.965, 0]), { part: 1 }); };
function knight() { // a horse's head as a carver would block it out: neck, cheek, muzzle, crest, ears
  const o = man([[0.15, 0.17], [0.16, 0.20], [0.12, 0.24], [0, 0.25]]);
  pipe(o, [[-0.01, 0.20, 0, 0.145], [-0.055, 0.40, 0, 0.140], [-0.05, 0.60, 0, 0.125], [0.0, 0.76, 0, 0.108], [0.03, 0.84, 0, 0.07]], 18, 26, 0, 0.62);
  pipe(o, [[-0.03, 0.80, 0, 0.09], [0.05, 0.76, 0, 0.105], [0.14, 0.66, 0, 0.078], [0.215, 0.575, 0, 0.066], [0.245, 0.545, 0, 0.03]], 16, 22, 0, 0.66);
  surf(o, (u, v) => { const y = 0.30 + 0.60 * u, x = -0.155 - 0.035 * Math.sin(u * 3.1) + 0.12 * u * u, w = v * 2 - 1; return [x - 0.045 * (1 - w * w) * (0.7 + 0.3 * Math.abs(Math.sin(u * 22))), y, 0.035 * w]; }, 40, 6);
  for (const z of [-0.045, 0.045]) { pipe(o, [[-0.005, 0.83, z, 0.032], [-0.012, 0.90, z * 1.15, 0.022], [0.012, 0.965, z * 1.2, 0.004]], 8, 8); add(o, ball(6), { s: [0.016, 0.018, 0.012], p: [0.085, 0.745, z * 1.55], part: 1 }); } return o;
}

// ---- what grows. Height one; part 0 stem, 1 the cap's skin, 2 gills
function shroom(kind) {
  const o = blank(), P = [[0.075, 0, 0.13], [0.02, 0.10, 0.082], [-0.02, 0.35, 0.062], [0.0, 0.60, 0.055], [0.02, 0.84, 0.062]].map(([x, y, r]) => [x, y, 0, r]); pipe(o, P, 18, 26);
  if (kind) { lathe(o, [[0, 1.0], [0.18, 0.985], [0.36, 0.93], [0.52, 0.84], [0.62, 0.745], [0.635, 0.715], [0.61, 0.70]], 56, 1); lathe(o, [[0.61, 0.70], [0.45, 0.755], [0.2, 0.81], [0.05, 0.83]], 72, 2); lathe(o, [[0.06, 0.66], [0.14, 0.60], [0.15, 0.575], [0.06, 0.64]], 30, 0); }
  else { lathe(o, [[0, 1.0], [0.08, 0.985], [0.17, 0.90], [0.235, 0.76], [0.28, 0.61], [0.335, 0.50], [0.33, 0.485]], 48, 1); lathe(o, [[0.33, 0.485], [0.24, 0.58], [0.16, 0.74], [0.05, 0.84]], 64, 2); } return o;
}
/** Petals: rings of { n, r how long, w how wide, up how far it stands (0 flat, 1 upright), curl at the tip }. Facing +y, one unit from the middle to a tip. */
function bloom(rings, heart = 0.12) {
  const o = blank(); rings.forEach(({ n, r, w, up, curl, y = 0 }, k) => { for (let i = 0; i < n; i++) { const a = ((i + (k % 2) * 0.5 + k * 0.13) / n) * TAU, c = Math.cos(a), s = Math.sin(a); surf(o, (u, v) => { const x = (u * 2 - 1), wide = w * Math.sin(Math.min(1, v * 1.25 + 0.08) * Math.PI * 0.5) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.62) / 0.38) ** 2.4)), lift = up * v ** 0.8 - curl * v ** 4, out = r * (v * Math.sqrt(1 - Math.min(0.85, up * 0.7)) + curl * 0.35 * v ** 4), across = x * wide, cupd = 0.35 * up * x * x * wide + 0.025 * Math.sin(x * 5 + i * 2) * v * v; const f = out - cupd, h = y + r * lift * 0.8; return [c * f - s * across, h, s * f + c * across]; }, 6, 9, 1 + (k % 2) * 0.01); } });
  return add(o, ball(8), { s: [heart, heart * 0.7, heart], p: [0, heart * 0.4, 0], part: 2 });
}
const rose = () => bloom([{ n: 5, r: 1, w: 0.52, up: 0.30, curl: 0.42 }, { n: 5, r: 0.86, w: 0.48, up: 0.62, curl: 0.34, y: 0.02 }, { n: 5, r: 0.68, w: 0.42, up: 0.95, curl: 0.26, y: 0.04 }, { n: 4, r: 0.50, w: 0.36, up: 1.25, curl: 0.16, y: 0.06 }, { n: 3, r: 0.34, w: 0.28, up: 1.5, curl: 0.05, y: 0.1 }], 0.1);
const lily = () => bloom([{ n: 3, r: 1, w: 0.26, up: 0.75, curl: 0.85 }, { n: 3, r: 0.96, w: 0.22, up: 0.82, curl: 0.75 }], 0.07), daisy = () => bloom([{ n: 13, r: 1, w: 0.16, up: 0.14, curl: 0.12 }, { n: 11, r: 0.8, w: 0.13, up: 0.26, curl: 0.1, y: 0.02 }], 0.26);
/** A stalk one tall with leaves; the shader bends it. */
const stalk = () => { const o = pipe(blank(), [[0, 0, 0, 0.018], [0.01, 0.3, 0, 0.014], [-0.008, 0.7, 0, 0.012], [0, 1, 0, 0.011]], 8, 18); for (let k = 0; k < 7; k++) { const a = k * 2.4, y = 0.10 + k * 0.115, L = 0.24 - k * 0.018; surf(o, (u, v) => { const x = (u * 2 - 1) * 0.055 * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.04)) ** 0.8, f = L * v, h = y + L * (0.55 * v - 0.75 * v * v) - Math.abs(x) * 0.0 + x * x * 3; return [Math.cos(a) * f - Math.sin(a) * x, h, Math.sin(a) * f + Math.cos(a) * x]; }, 4, 8, 1); } return o; };
const fern = () => { const o = blank(); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + 0.3 * Math.sin(k * 5), s = 0.8 + 0.2 * Math.sin(k * 3.1), at = (t) => [t * 0.85 * s, (1.05 * t - 0.95 * t * t) * s]; for (let i = 1; i < 15; i++) for (const g of [-1, 1]) { const t = i / 15, [f, h] = at(t), L = 0.24 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) * s; surf(o, (u, v) => { const w = (u - 0.5) * 0.055 * (1 - v * 0.85), y = h - 0.10 * v * v * L * 4, x = f + w + v * L * 0.35, z = g * v * L; return [Math.cos(a) * x - Math.sin(a) * z, y, Math.sin(a) * x + Math.cos(a) * z]; }, 1, 2, 1); } } return o; };
const grass = () => { const o = blank(), r = random(4); for (let k = 0; k < 13; k++) { const a = r() * TAU, d = r() * 0.35, h = 0.5 + 0.5 * r(), b = (r() - 0.3) * 0.5, x0 = d * Math.cos(k * 2), z0 = d * Math.sin(k * 2); surf(o, (u, v) => { const w = (u - 0.5) * 0.05 * (1 - v * v), f = b * v * v; return [x0 + Math.cos(a) * f - Math.sin(a) * w, h * v, z0 + Math.sin(a) * f + Math.cos(a) * w]; }, 1, 4, 1); } return o; };
/** A tree that has been turning on itself for a very long time: one tall, bare, its limbs' ends in `tips`. */
export const TIPS = [];
function tree(seed) {
  const o = blank(), r = random(seed), tips = [];
  const limb = (p, d, len, rad, depth, w) => {
    const P = [], n = 6; let q = p, e = d; const tw = (r() - 0.5) * 3;
    for (let i = 0; i <= n; i++) { P.push([...q, rad * (1 - 0.62 * (i / n)) * (depth === 0 && i === 0 ? 1.9 : 1)]); const a = w + i * (1.15 + 0.25 * tw), bend = depth ? 0.42 : 0.24; e = unit([e[0] + bend * Math.cos(a), e[1] + (depth ? 0.10 : 0.35), e[2] + bend * Math.sin(a)]); q = q.map((x, k) => x + (e[k] * len) / n); }
    pipe(o, P, depth ? (depth > 1 ? 5 : 8) : 14, depth ? 10 : 26, 0);
    if (depth >= 3) { tips.push(q); return; }
    const kids = depth === 0 ? 5 : depth === 1 ? 3 : 2;
    for (let i = 0; i < kids; i++) { const u = depth === 0 ? 0.42 + 0.58 * ((i + 0.5) / kids) : 0.45 + 0.55 * ((i + 1) / kids), at = P[Math.min(n, Math.round(u * n))], a = w + i * 2.4 + r(), s = 0.75 + 0.5 * r(); limb(at.slice(0, 3), unit([Math.cos(a) * s, 0.45 + 0.35 * r(), Math.sin(a) * s]), len * (depth ? 0.62 : 0.52) * (0.75 + 0.5 * r()), at[3] * 0.72, depth + 1, a); }
  };
  limb([0, 0, 0], [0, 1, 0], 0.72, 0.052, 0, r() * 6); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + r(), l = 0.12 + 0.10 * r(); pipe(o, [[0.03 * Math.cos(a), 0.07, 0.03 * Math.sin(a), 0.035], [l * 0.55 * Math.cos(a), 0.022, l * 0.55 * Math.sin(a), 0.022], [l * Math.cos(a + 0.4), -0.012, l * Math.sin(a + 0.4), 0.008]], 7, 8); }
  TIPS.push(tips); return o;
}

// ---- furniture. Part 0 wood, 1 cloth, 2 brass
function chair() {
  const o = blank(), leg = (x, z, k) => pipe(o, [[x, 0.46, z, 0.032], [x * 1.12, 0.32, z * 1.12 + k * 0.01, 0.036], [x * 1.02, 0.14, z * 1.02, 0.021], [x * 1.16, 0, z * 1.18, 0.024]], 8, 12); leg(-0.21, -0.2, 1); leg(0.21, -0.2, 1); leg(-0.18, 0.2, -1); leg(0.18, 0.2, -1);
  surf(o, (u, v) => { const a = u * TAU, q = (x) => Math.sign(x) * Math.abs(x) ** 0.6, r = v < 0.8 ? v / 0.8 : 1; return [0.27 * r * q(Math.cos(a)), v < 0.8 ? 0.55 - 0.05 * r ** 4 : 0.50 - 0.08 * (v - 0.8) * 5, 0.25 * r * q(Math.sin(a))]; }, 32, 10, 1);
  const back = (k) => [...Array(13)].map((_, i) => { const a = -0.62 + (i / 12) * (Math.PI + 1.24); return [0.235 * k * Math.cos(a), 0.80 + 0.27 * k * Math.sin(a), 0.21 + 0.10 * (0.8 + 0.27 * k * Math.sin(a) - 0.5), 0.026]; }); pipe(o, back(1), 8, 40); surf(o, (u, v) => { const a = u * TAU, r = v * 0.21; return [r * Math.cos(a), 0.82 + r * 1.12 * Math.sin(a), 0.24 + 0.10 * (0.32 + r * Math.sin(a)) - 0.035 * (1 - v * v)]; }, 24, 6, 1);
  for (const x of [-0.17, 0.17]) pipe(o, [[x, 0.46, 0.2, 0.026], [x * 1.08, 0.66, 0.225, 0.024]], 8, 6); return o;
}
const candelabra = () => { const o = blank(); lathe(o, [[0, 0], [0.24, 0], [0.24, 0.03], [0.10, 0.08], [0.05, 0.16], [0.08, 0.22], [0.035, 0.30], [0.03, 0.62], [0.06, 0.66], [0.03, 0.70], [0.03, 0.78], [0.07, 0.80], [0, 0.80]], 20, 2); lathe(o, [[0.028, 0.80], [0.028, 1.0], [0, 1.0]], 10, 3); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, c = Math.cos(a), s = Math.sin(a), at = (r, y, w) => [r * c, y, r * s, w]; pipe(o, [at(0.02, 0.52, 0.018), at(0.14, 0.44, 0.016), at(0.27, 0.50, 0.015), at(0.28, 0.64, 0.02)], 7, 14, 2); add(o, lathe(blank(), [[0.06, 0], [0.028, 0.02], [0.028, 0.2], [0, 0.2]], 10), { p: [0.28 * c, 0.64, 0.28 * s], part: 3 }); } return o; };
const ringed = (R, r, n = 72, part = 2) => lathe(blank(), [...Array(15)].map((_, i) => { const a = (i / 14) * TAU; return [R + r * Math.cos(a) * (1 + 0.25 * Math.cos(a * 3)), r * Math.sin(a) * 1.2]; }), n, part);
/** A clock face down the z axis, one unit in radius: its case (2) and its dial (1). */
const clock = () => { const o = blank(); add(o, ringed(1.02, 0.09), { rx: Math.PI / 2 }); surf(o, (u, v) => { const a = u * TAU; return [v * Math.cos(a), v * Math.sin(a), 0.02]; }, 48, 6, 1); return surf(o, (u, v) => { const a = u * TAU; return [v * 1.04 * Math.cos(a), v * 1.04 * Math.sin(a), -0.09 - 0.06 * (1 - v)]; }, 32, 3, 2); };
const hand = () => { const o = blank(); surf(o, (u, v) => { const w = 0.030 + 0.045 * Math.exp(-(((v - 0.66) / 0.09) ** 2)) - 0.028 * v * v; return [(u * 2 - 1) * w, -0.14 + 1.08 * v, 0.045]; }, 2, 24, 0); return surf(o, (u, v) => { const a = u * TAU; return [0.06 * v * Math.cos(a), 0.06 * v * Math.sin(a), 0.05]; }, 14, 1, 0); };
const bob = () => { const o = pipe(blank(), [[0, 0, 0, 0.02], [0, -0.85, 0, 0.02]], 6, 2, 2); add(o, ball(12), { s: [0.17, 0.17, 0.045], p: [0, -0.95, 0], part: 2 }); return o; };
const oval = () => add(blank(), ringed(1.03, 0.075, 80), { rx: Math.PI / 2 });
/** A picture frame round [-1,1]², moulded, mitred. */
const frame = () => { const o = blank(), prof = [[-0.02, 0.0], [0, 0.06], [0.05, 0.05], [0.07, 0.10], [0.13, 0.12], [0.17, 0.05], [0.19, 0.0]]; for (let k = 0; k < 4; k++) surf(o, (u, v) => { const x = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(x)), [d, h] = mixv(prof[i], prof[i + 1], x - i), e = 1 + d, t = (u * 2 - 1) * e, c = [[t, -e], [e, t], [-t, e], [-e, -t]][k]; return [c[0], c[1], h]; }, 1, 18, 2); return o; };
/** A doorway's surround, round-headed: opening x in [-1,1], from y = -1 up; `head` in the shader is not needed because it is built for a door twice as tall as wide. */
const arch = () => { const o = blank(), prof = [[0, 0.0], [0, 0.09], [0.06, 0.08], [0.09, 0.13], [0.18, 0.13], [0.22, 0.07], [0.24, 0]]; return surf(o, (u, v) => { const x = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(x)), [d, h] = mixv(prof[i], prof[i + 1], x - i), e = 1 + d, L = 3 / (6 + Math.PI), q = u < L ? [e, -2 + (u / L) * 3] : u > 1 - L ? [-e, -2 + ((1 - u) / L) * 3] : [e * Math.cos(((u - L) / (1 - 2 * L)) * Math.PI), 1 + e * Math.sin(((u - L) / (1 - 2 * L)) * Math.PI)]; return [q[0], q[1], h]; }, 60, 18, 2); };
const key = () => { const o = pipe(blank(), [[0, -0.2, 0, 0.045], [0, 0.95, 0, 0.045]], 10, 2, 2); for (const [x, y] of [[0, -0.52], [-0.19, -0.33], [0.19, -0.33]]) add(o, ringed(0.15, 0.036, 26), { rx: Math.PI / 2, p: [x, y, 0] }); for (const [y, w] of [[0.90, 0.17], [0.74, 0.13], [0.62, 0.17]]) add(o, plainBox([w / 2, 0.04, 0.025], [w / 2 + 0.03, y, 0]), { part: 2 }); add(o, ringed(0.06, 0.03, 16), { p: [0, -0.12, 0] }); return o; };
const card = () => { const o = blank(); for (const [z, part] of [[0.006, 0], [-0.006, 1]]) surf(o, (u, v) => [u * 2 - 1, v * 2 - 1, z], 8, 12, part); return o; };
const flame = () => lathe(blank(), [[0, 0], [0.10, 0.06], [0.16, 0.2], [0.13, 0.42], [0.06, 0.7], [0, 1]], 12);
const hedge = () => { const o = blank(), n = 12; for (let a = 0; a < 3; a++) for (const g of [-1, 1]) surf(o, (u, v) => { const p = [0, 0, 0]; p[a] = g; p[(a + 1) % 3] = u * 2 - 1; p[(a + 2) % 3] = v * 2 - 1; return p; }, n, n); return o; };
const book = () => { const o = blank(); add(o, plainBox([0.36, 0.5, 0.012], [0, 0, 0.085]), { part: 1 }); add(o, plainBox([0.36, 0.5, 0.012], [0, 0, -0.085]), { part: 1 }); surf(o, (u, v) => { const a = (u - 0.5) * Math.PI; return [-0.35 - 0.05 * Math.cos(a), v - 0.5, 0.095 * Math.sin(a)]; }, 8, 1, 1); return add(o, plainBox([0.34, 0.47, 0.075], [0, 0, 0]), { part: 0 }); };

const MAKE = { box, ball, tube, cup, saucer, pot, spoon, cake, bottle, pawn, rook, bishop, queen, king, knight, bell: () => shroom(0), shroom: () => shroom(1), rose, lily, daisy, stalk, fern, grass, tree0: () => tree(11), tree1: () => tree(29), tree2: () => tree(47), chair, candelabra, clock, hand, bob, oval, frame, arch, key, card, flame, hedge, book };
export const NAMES = Object.keys(MAKE);
let ALL;
export const meshes = () => (ALL ??= Object.fromEntries(Object.entries(MAKE).map(([k, f]) => [k, pack(f())])));
