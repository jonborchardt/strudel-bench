// Solids as signed distances: f(x, y, z) is negative inside, in centimetres, y up, z toward where the person faces.
// Everything on a person is made of these few, joined smoothly; a mesh is cut from them once (sculpt.mjs).
const { min, max, abs, sqrt } = Math;
/** Math.hypot is many times slower than this and is called millions of times. */
export const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (cx, cy, cz, a, b, c) => (x, y, z) => { x -= cx; y -= cy; z -= cz; const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-9 ? -min(a, b, c) : k0 * (k0 - 1) / k1; };
/** A rod from A to B, round at both ends, its radius going from ra to rb. */
export const cone = (A, B, ra, rb) => { const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9; return (x, y, z) => { x -= A[0]; y -= A[1]; z -= A[2]; const t = clamp((x * d[0] + y * d[1] + z * d[2]) / q); return hypot(x - d[0] * t, y - d[1] * t, z - d[2] * t) - (ra + (rb - ra) * t); }; };
export const box = (cx, cy, cz, a, b, c, r) => (x, y, z) => { const p = abs(x - cx) - a + r, q = abs(y - cy) - b + r, s = abs(z - cz) - c + r; return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r; };
/** Joined, melting into each other over k (0: a hard seam). */
export const un = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = k ? smin(d, f[i](x, y, z), k) : min(d, f[i](x, y, z)); return d; };
export const sub = (k, a, b) => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
export const both = (f) => [f(-1), f(1)];
/** Moved to `o` and scaled by k. */
export const placed = (f, o, k = 1) => (x, y, z) => k * f((x - o[0]) / k, (y - o[1]) / k, (z - o[2]) / k);
/** A smooth curve through [x, value] pairs, x rising. */
export const curve = (pts) => (y) => { let i = 0; while (i < pts.length - 2 && y > pts[i + 1][0]) i++; const m = (k) => { const a = pts[max(0, k - 1)], b = pts[min(pts.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }, [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, t = clamp((y - x0) / h); return y0 * (1 + 2 * t) * (1 - t) ** 2 + h * m(i) * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + h * m(i + 1) * t * t * (t - 1); };
/** A body of ellipses stacked up y: half width a(y), half depth b(y), centred at zc(y); `g` fattens it. */
export const loft = (a, b, zc, y0, y1, g = 0) => (x, y, z) => { const yy = clamp(y, y0, y1), A = max(0.5, a(yy) + g), B = max(0.5, b(yy) + g), zz = z - zc(yy), k0 = hypot(x / A, zz / B), k1 = hypot(x / (A * A), zz / (B * B)), sl = a(min(y1, yy + 0.5)) - a(max(y0, yy - 0.5)), d = (k1 < 1e-9 ? -min(A, B) : k0 * (k0 - 1) / k1) / hypot(1, sl); return smax(d, max(y0 - y, y - y1), 2); };
/** The furrows between combed locks: how much to cut at the angle u, n furrows to pi. */
export const comb = (u, n, deep) => deep * Math.exp(-((abs(Math.sin(u * n)) / 0.3) ** 2));
/** The same for locks of hair, which are not all of one width: rounded, with a valley between two that closes and opens again along `v`, so that a lock runs out to a point where two others meet. n to pi, and it meets itself behind. */
export const strand = (u, v, n, deep) => { const w = u * n / Math.PI + 0.34 * Math.sin(u + 0.7) + 0.27 * Math.sin(2 * u - 0.4) + 0.2 * Math.sin(3 * u + 2) + 0.1 * Math.sin(v * 0.21 + 2 * u), b = Math.round(w), g = 2 * abs(w - b), m = ((b % (2 * n)) + 2 * n) % (2 * n), s = 0.62 + 0.38 * Math.sin(v * 0.13 + m * 2.4); return deep * s * (1 - g) ** 3; };
/** How far the lines of u run along the surface of f at a point, 0..1: where the surface faces the way u changes, combing by u would draw rings, a target on the back of the head. */
export const flow = (f, u) => (x, y, z) => { const e = 0.4, d = f(x, y, z), v = u(x, y, z), n = [f(x + e, y, z) - d, f(x, y + e, z) - d, f(x, y, z + e) - d], g = [u(x + e, y, z) - v, u(x, y + e, z) - v, u(x, y, z + e) - v], a = hypot(...n) * hypot(...g) || 1, c = (n[0] * g[0] + n[1] * g[1] + n[2] * g[2]) / a; return sm(0.4, 1, sqrt(max(0, 1 - c * c))); };
/** A smooth solid looked up in a table that fills as it is asked, for whatever asks the same places many times over; outside the box it is asked itself. */
export const tabled = (f, lo, hi, h = 1.5) => { const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), T = new Float32Array(n[0] * n[1] * n[2]).fill(NaN), at = (i, j, k) => { const q = i + n[0] * (j + n[1] * k); return (T[q] === T[q] ? T[q] : (T[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h))); }; return (x, y, z) => { const a = (x - lo[0]) / h, b = (y - lo[1]) / h, c = (z - lo[2]) / h, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c); if (i < 0 || j < 0 || k < 0 || i > n[0] - 2 || j > n[1] - 2 || k > n[2] - 2) return f(x, y, z); const u = a - i, v = b - j, w = c - k, l = (p, q, t) => p + (q - p) * t; return l(l(l(at(i, j, k), at(i + 1, j, k), u), l(at(i, j + 1, k), at(i + 1, j + 1, k), u), v), l(l(at(i, j, k + 1), at(i + 1, j, k + 1), u), l(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w); }; };
/** Where a solid's surface is, looking back at it from the front at (x, y). */
export const frontOf = (f, x, y, from = 45) => { let z = from; for (let i = 0; i < 80; i++) { const d = f(x, y, z); if (d < 0.01) break; z -= d > 6 ? d - 5 : d * 0.5; /* no faster: a mound is not felt from far off */ if (z < -40) break; } return z; };
/** The same from the side: how far out the surface is at (y, z). */
export const sideOf = (f, y, z) => frontOf((a, b, c) => f(c, a, b), y, z);
export const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
