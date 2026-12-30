// Single locks of hair: a line grown out of the scalp, thick at the root and drawn out to nothing, bent the whole way. They
// are swept into triangles as they are (`sweep`), not cut from a grid: a grid coarse enough to be quick makes a hair a splinter.
// A lock is { P: [[x, y, z, r], ...], flat }: points along it with half its width there, and its thickness against its width.
import { hypot, smin, sm, mix } from './solids.mjs';
const { min, max, sin, cos, PI, abs, ceil } = Math;
const nrm = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The way out of a solid at a point. */
export const outOf = (f, p, e = 0.3) => nrm([0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return f(...a) - f(...b); }));
/** A lock from `root`, first along `way`. It lies on `S`, `lie` above it at the root and `lift` of its length higher at the tip, falls by `fall`, and winds by `wind` radians in all about the way out, as a curl does. `r` is half its width at the thickest. */
export function grow(S, root, way, { length = 8, r = 0.8, lie = 0.25, lift = 0.2, fall = 0.2, wind = 0, flat = 0.5, steps = 6, blunt = 0 }) {
  const P = [], l = length / steps; let p = [...root], d = nrm(way);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, n = outOf(S, p); P.push([...p, r * max(0.03, mix(0.62 + 0.38 * sm(0, 0.3, t), blunt * 0.6, sm(0.25, 1, t)))]); if (i === steps) break;
    if (wind) { const a = wind / steps, k = dot(n, d), c = cross(n, d); d = d.map((v, j) => v * cos(a) + c[j] * sin(a) + n[j] * k * (1 - cos(a))); }
    { const k = dot(n, d) * 0.7; d = nrm(d.map((v, j) => v - n[j] * k - (j === 1 ? fall * (0.3 + t) : 0))); } p = p.map((v, j) => v + d[j] * l);
    // held to its height over the head; low down, where the head turns under, it hangs free
    const u = (i + 1) / steps, high = lie + lift * length * u * u, at = S(...p) - high, hold = at < 0 ? 1 : (1 - 0.5 * u) * sm(-7, 1, p[1]); if (at * hold) { const m = outOf(S, p); p = p.map((v, j) => v - m[j] * at * hold); }
  }
  return { P, flat };
}
/** A lock wound round its own line: a ringlet. `R` is how wide it winds, `r` half its thickness, `hand` 1 or -1 which way round, `mid` what it turns its back to. It leaves its root straight and draws in at the tip. */
export function coil({ P }, mid, { R = 1.2, r = 0.8, turns = 3, hand = 1, phase = 0, flat = 0.8, per = 7 }) {
  const n = ceil(turns * per), Q = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, T = t * (P.length - 1), j = min(P.length - 2, T | 0), u = T - j, a = P[max(0, j - 1)], b = P[min(P.length - 1, j + 2)], c = [0, 1, 2].map((k) => mix(P[j][k], P[j + 1][k], u)), d = nrm([0, 1, 2].map((k) => b[k] - a[k])), w = [0, 1, 2].map((k) => c[k] - mid[k]), h = dot(w, d), o = nrm(w.map((v, k) => v - d[k] * h)), s = cross(d, o), g = phase + hand * 2 * PI * turns * t, e = R * sm(0, 0.22, t) * mix(1, 0.6, sm(0.4, 1, t));
    Q.push([...c.map((v, k) => v + e * (o[k] * cos(g) + s[k] * sin(g))), r * mix(0.6, 1, sm(0, 0.2, t)) * mix(1, 0.12, sm(0.7, 1, t))]);
  }
  return { P: Q, flat, cuts: 2 };
}
/** The same locks as one solid, for whatever asks how far away hair is. Only those near a point are measured. */
export function solidOf(locks, k = 0) {
  const at = locks.map(({ P }) => { const m = [0, 1, 2].map((j) => (min(...P.map((p) => p[j])) + max(...P.map((p) => p[j]))) / 2); return [...m, max(...P.map((p) => hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) + p[3]))]; });
  return (x, y, z) => { let d = 99; for (let i = 0; i < at.length; i++) { const [a, b, c, R] = at[i]; if (hypot(x - a, y - b, z - c) - R > d + k) continue; const { P } = locks[i]; for (let j = 1; j < P.length; j++) { const A = P[j - 1], B = P[j], u = B[0] - A[0], v = B[1] - A[1], w = B[2] - A[2], X = x - A[0], Y = y - A[1], Z = z - A[2], t = min(1, max(0, (X * u + Y * v + Z * w) / (u * u + v * v + w * w || 1e-9))), q = hypot(X - u * t, Y - v * t, Z - w * t) - (A[3] + (B[3] - A[3]) * t); d = k ? smin(d, q, k) : min(d, q); } } return d; };
}
export const boundsOf = (locks, more = 1) => { const all = locks.flatMap((q) => q.P); return [0, 1, 2, 3, 4, 5].map((i) => (i < 3 ? min(...all.map((p) => p[i] - p[3])) - more : max(...all.map((p) => p[i - 3] + p[3])) + more)); };
/** [{ p, n }], and triangles between them: every lock a ribbon with a rounded section, its flat side on the head. `mid` is what the flat side turns to. */
export function sweep(locks, mid, coarse = 1) {
  const V = [], I = [], sides = coarse > 3 ? 4 : coarse > 1.8 ? 5 : 7, cuts0 = coarse > 3 ? 1 : coarse > 1.8 ? 2 : 3;
  for (const { P, flat = 0.5, cuts: most = 9 } of locks) { const cuts = min(cuts0, most), n = (P.length - 1) * cuts, at = (t) => { const i = min(P.length - 2, t | 0), u = t - i, a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(P.length - 1, i + 2)]; return [0, 1, 2, 3].map((j) => { const v = 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); return j === 3 ? max(0.01, v) : v; }); };
    const base = V.length; let wide = null;
    for (let i = 0; i <= n; i++) { const t = i / cuts, p = at(t), a = at(max(0, t - 0.05)), b = at(min(P.length - 1, t + 0.05)), d = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), out = nrm([p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]]); let s = cross(d, out); if (wide && hypot(...s) < 0.35) s = wide.map((v, j) => v - d[j] * dot(wide, d)); s = nrm(s); if (wide && dot(s, wide) < 0) s = s.map((v) => -v); wide = s; const up = nrm(cross(s, d)), slope = (b[3] - a[3]) / (hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1);
      for (let k = 0; k < sides; k++) { const g = 2 * PI * k / sides, c = cos(g), q = sin(g), R = p[3], m = nrm([0, 1, 2].map((j) => s[j] * c * flat + up[j] * q - d[j] * slope * flat)); V.push({ p: [0, 1, 2].map((j) => p[j] + s[j] * c * R + up[j] * q * R * flat), n: m }); if (i) { const o = base + (i - 1) * sides + k, e = base + (i - 1) * sides + (k + 1) % sides; I.push(o, o + sides, e, e, o + sides, e + sides); } } }
    for (const [ring, turn] of [[base, 1], [base + n * sides, -1]]) for (let k = 2; k < sides; k++) turn > 0 ? I.push(ring, ring + k - 1, ring + k) : I.push(ring, ring + k, ring + k - 1); }
  // whichever way round the ribbon came out, triangles face out
  const flip = (a, b, c) => { const p = V[a].p, u = V[b].p.map((v, j) => v - p[j]), w = V[c].p.map((v, j) => v - p[j]); return dot(cross(u, w), V[a].n.map((v, j) => v + V[b].n[j] + V[c].n[j])) < 0; }; for (let i = 0; i < I.length; i += 3) if (flip(I[i], I[i + 1], I[i + 2])) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
  return { V, I };
}
