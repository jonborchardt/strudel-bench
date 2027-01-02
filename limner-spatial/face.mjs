// The front of a head as one surface: the skull above, and under the brow rows of a rounded outline (how wide, how far forward,
// how square) running through the places a face is measured at. What makes it a face lies on that as soft mounds and hollows,
// each put where the surface is and none of them a solid of its own, so any mixture of settings meets without an edge.
import { smax, sm, mix, curve, frontOf, sideOf, hypot } from './solids.mjs';
const { abs, max, min, sin, cos, sqrt, pow, exp } = Math;

/** Mounds on (amount > 0) or hollows in f. Each: { a: how far round from the front, y, s: [x, y, z] how far it runs, d: how much }, both sides at once; `x` in place of `a` goes by the distance from the middle. */
export function mounds(f, list) {
  const at = list.filter((q) => abs(q.d) > 0.01).map(({ a = 0, x, y, s, d, tilt = 0 }) => { let X = x, Z; if (x === undefined) { const r = frontOf((u, v, w) => f(w * sin(a) + u * cos(a), v, w * cos(a) - u * sin(a)), 0, y); X = r * sin(a); Z = r * cos(a); } else Z = frontOf(f, x, y); return [X, y, Z, 1 / s[0], 1 / s[1], 1 / s[2], d, tilt]; });
  const most = max(0, ...list.map((q) => q.d)); // from far off the surface may be this much nearer than f says, and what looks for it must not step past it
  return (x, y, z) => { let v = f(x, y, z); if (v > 9) return v - most; if (v < -9) return v; const ax = abs(x); for (const [X, Y, Z, a, b, c, d, t] of at) { const dx = ax - X, p = dx * a, q = (y - Y - t * dx) * b, r = (z - Z) * c, e = p * p + q * q + r * r; if (e < 7) v -= d * (exp(-e) - 0.0009); } return v; };
}
/** A soft furrow along lines drawn on f: `lines` of points [x, y], each cut `deep` and `wide`, running out at both ends. */
export function furrows(f, lines) {
  const segs = lines.flatMap(({ at, deep, wide, both }) => { const P = at.map(([x, y]) => [x, y, frontOf(f, x, y)]), n = P.length - 1; return P.slice(1).map((B, i) => { const A = P[i], D = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; return { A, D, q: 1 / (D[0] ** 2 + D[1] ** 2 + D[2] ** 2 || 1), t0: i / n, t1: 1 / n, deep, w: 1 / wide, both }; }); });
  if (!segs.length) return f;
  return (x, y, z) => { const v = f(x, y, z); if (v > 3 || v < -4) return v; let m = 0; for (const { A, D, q, t0, t1, deep, w, both } of segs) { const px = (both ? abs(x) : x) - A[0], py = y - A[1], pz = z - A[2], t = min(1, max(0, (px * D[0] + py * D[1] + pz * D[2]) * q)), u = t0 + t * t1, e = hypot(px - D[0] * t, py - D[1] * t, pz - D[2] * t) * w; if (e < 2.6) m = max(m, deep * exp(-e * e) * min(1, 5 * min(u + 0.12, 1.08 - u))); } return v + m; };
}

/** How sharply the side of a face turns in under the cheek and on again, at the worst place down to the jaw: a radius against those a centimetre over and under it. */
function ledge(f, my, jl) {
  let worst = 0; for (let a = 0.72; a < 1.2; a += 0.09) { const s = sin(a), c = cos(a), R = []; for (let y = max(my - 1.5, 1.2 - 16.8 * jl) - 1; y < -3.5; y += 0.5) { R.push(frontOf((x, v, z) => f(z * s + x * c, v, z * c - x * s), 0, y, 26)); const n = R.length; if (n > 4) worst = max(worst, R[n - 1] + R[n - 5] - 2 * R[n - 3]); } }
  return worst;
}
/** The face without its nose, lips and ears. `skull`: the head's own skull as it is bent; `my` the mouth's height. */
export function faceSolid(p, rig, skull) {
  const h = p.head, { my, EX } = rig, fw = h.width, jw = h.jaw, jl = h.jawLength, es = p.eyes.size, sq = h.boxy ? 1 : 0, co = h.cheekOut - 1, cz = 2.5 * (h.chin - 1), mid = 1.5 * h.midface;
  const W = (y) => sideOf(skull, y, -2.5), Z = (y) => frontOf(skull, 0, y), w0 = W(0), cheek = mix(w0, max(rig.jawW, 0.86 * w0), 0.34) + 0.2 + 1.6 * co;
  // a jaw narrow for its skull, or close under the cheek: past a fall of 1.2 to the centimetre the cheek would stand over it as a ledge, so the jaw is let out, and what is hollowed out of so little is less. `span`: from the cheek's row of `wide` below, -5.2, down to the jaw's, -10.2 * jl; they change together
  const span = 10.2 * jl - 5.2, steep = max(0, (cheek - rig.jawW) / span - 1.2), jaw = rig.jawW + steep * span;
  // from the brow down: half the width where it is widest, how far forward the middle is, where the widest place is, and how square the outline
  const low = -20.3 * jl, chinW = rig.chinW, wide = curve([[low - 3, chinW * 0.72], [-17.6 * jl, chinW], [my, rig.mouthW], [-10.2 * jl, jaw], [-5.2, cheek], [0, w0 * 0.985], [4, W(4)], [8, W(8)], [13, W(13)]]);
  const front = curve([[low - 3, 11.2 + cz], [-18.2 * jl, 13.6 + cz], [my - 2.6, 13 + 0.6 * cz + 0.2 * mid], [my + 1.2, 13.6 + 0.3 * cz + 0.7 * mid], [-7.4, 13.5 + mid], [-3, 13.5 + 0.7 * mid], [1.5, mix(13.6, Z(1.5), 0.25) + 0.3 * mid], [5, Z(5) - 0.25], [9, Z(9)], [13, Z(13)]]), seat = curve([[low, 1.5], [-11 * jl, 0.4], [-4, -1.6], [2, -2.5], [13, -2.5]]), square = curve([[low, 2 + 0.5 * sq], [my, 2.15 + 0.6 * sq], [-5, 2.3 + 0.3 * sq], [2, 2.25], [9, 2]]), B = (y) => frontOf((u, v, w) => skull(u, v, -w), 0, y), back = curve([[-14, 11.5], [-7, 13.6], [-3, B(-3)], [0, B(0)], [4, B(4)], [8, B(8)], [13, B(13)]]);
  // the rows are worked out once, a third of a centimetre apart
  const y0 = low - 4, n = 128, st = (14 - y0) / n, T = [wide, front, seat, square, back].map((c) => Float64Array.from({ length: n + 2 }, (_, i) => c(y0 + i * st))), row = (t, y) => { const q = min(n, max(0, (y - y0) / st)), i = q | 0; return t[i] + (t[i + 1] - t[i]) * (q - i); };
  const rows = (x, y, z) => { const a = row(T[0], y), c = row(T[2], y), b = z > c ? row(T[1], y) - c : row(T[4], y) + c, k = z > c ? row(T[3], y) : 2, u = abs(x) / a, v = abs(z - c) / b, g = pow(u, k) + pow(v, k); if (g < 1e-6) return -min(a, b); const r = pow(g, 1 / k), gx = pow(u, k - 1) / a, gz = pow(v, k - 1) / b, gr = hypot(gx, gz) * pow(g, 1 / k - 1), slope = (row(T[0], y + 0.6) - row(T[0], y - 0.6)) / 1.2; return (r - 1) / (gr || 1) / hypot(1, u * slope); };
  // under it, the edge of the jaw: from the chin back and up to its corner, and then to the ear
  const drop = 1.7 * h.jawAngle, edge = curve([[-14, -3.5], [-7, -7.6 * jl], [-2, -14.6 * jl - drop], [4.5, -17.6 * jl - 0.4 * drop], [11 + cz, low], [20, low - 0.4]]), floor = Float64Array.from({ length: 80 }, (_, i) => edge(-16 + i * 0.5)), under = (x, y, z) => { const q = min(78, max(0, (z + 16) * 2)), i = q | 0, f = floor[i] + (floor[i + 1] - floor[i]) * (q - i), s = (floor[i + 1] - floor[i]) * 2; return (f - y - 0.007 * x * x * (1 - sq * 0.6)) / hypot(1, s); };
  const lower = (x, y, z) => smax(rows(x, y, z), under(x, y, z), 3 - 0.5 * sq), base = (x, y, z) => (y > 9 ? skull(x, y, z) : y < 3 ? lower(x, y, z) : mix(lower(x, y, z), skull(x, y, z), sm(3, 9, y)));
  // the chin alone: narrower, broader, set back or out
  const chinned = h.chinWidth !== 1 || h.chinOut, bent = !chinned ? base : (x, y, z) => { const w = sm(my - 0.5, my - 6, y) * sm(-6, 7, z), k = 1 + (h.chinWidth - 1) * (h.chinWidth > 1 ? 0.7 * sm(my + 5, my - 6, y) * sm(-6, 7, z) : w); return base(x / k, y, z - h.chinOut * w) * min(1, k); };
  // bone, then flesh
  const R = h.ridge, c = h.cheek, cy = -4.9 + h.cheekY, lean = (1 - 0.35 * min(1, 2 * max(0, co))) * max(0, 1 - 1.5 * steep);
  const flesh = (take) => mounds(bent, [ // `take`: how much of the hollows and of a corner of the jaw that is not there
    { x: 5.6 * fw, y: 4.1, s: [5.2 * fw, 1.9, 5], d: 0.95 * R, tilt: -0.05 }, { x: 0, y: 4.4, s: [3.2, 2, 4], d: 0.35 * R }, { x: 0, y: 6.6, s: [9, 1.5, 5], d: -0.22 * R }, // the brow, and the forehead starting again over it
    { a: 1.02, y: 7, s: [4.5, 4.6, 5], d: -0.45 - 1.7 * h.temples }, { x: 5, y: 11.5, s: [5, 4, 5], d: 0.3 + 0.35 * max(0, h.forehead) },
    { a: 0.82 + 0.1 * co, y: cy, s: [4.6, 2.9, 5], d: 1.35 * c - 0.35 + 1.5 * co, tilt: 0.12 }, { a: 1.2, y: cy + 0.9, s: [4.4, 2.8, 6], d: 0.55 * c + 1.2 * max(0, co) }, // the cheekbone and the arch it runs back in
    { a: 0.84, y: -10.4 * mix(1, jl, 0.7) + 0.5 * h.cheekY, s: [4.8, 3.6, 5.5], d: (-0.35 + 0.2 * sq) * take }, { a: 0.9, y: -10.9 * mix(1, jl, 0.7) + 0.5 * h.cheekY, s: [6, 4.4, 6.5], d: -2.1 * h.hollow * lean * take /* wide: a small deep one showed as a dark spot */ }, { a: 1.12, y: -11.5 * jl, s: [4, 3.6, 5], d: -0.8 * h.hollow * lean * take },
    { a: 0.76, y: -8.4, s: [5.8, 5.4, 6.5], d: 1.75 * h.plump }, { a: 0.72, y: -13.2 * jl, s: [6, 5.4, 6], d: 1.2 * h.plump * min(1, 1.6 - 0.6 * jw) } /* a full cheek runs down into the jaw: alone, it sat on it like a ball */, { a: 0.8, y: my - 3.6, s: [4, 3.1, 5], d: 1.9 * h.jowl }, { a: 0.62, y: my - 1.2, s: [2.6, 3, 4], d: -0.35 * h.jowl },
    { a: 1.32, y: -11.4 * jl - 1.2 * h.jawAngle, s: [5, 3.8, 5.5], d: (h.jawAngle > 0 ? 2.3 : 1.7 * take) * h.jawAngle + 0.5 * sq + 0.3 },
    { x: 0, y: my + 0.6, s: [5.6 * mix(1, p.mouth.width, 0.6), 4, 4.5], d: 1.15 + 1.4 * h.muzzle }, { x: 0, y: my - 2.9, s: [4, 1.1, 4], d: -0.55 }, { x: 0, y: -17.9 * jl, s: [3.6 * h.chin * h.chinWidth, 2.5, 4], d: 0.9 * h.chin }, { x: 0, y: -18.2 * jl, s: [0.7, 1.7, 3], d: -0.9 * h.cleft },
    // flesh that has come down: a pad over the corner of the mouth, one beside the chin and one on the edge of the jaw, and a hollow above each where it was
    { x: 5.6 * fw, y: my + 3.9, s: [2.5, 3, 4], d: 1.1 * h.sag, tilt: 0.35 }, { x: 4.6 * mix(1, p.mouth.width, 0.6), y: my - 3.1, s: [1.8, 2.4, 4], d: 0.8 * h.sag }, { a: 0.76, y: -13.6 * jl, s: [4.4, 3.4 * jl, 6], d: 1.45 * h.sag * mix(1, jw, 0.6) }, { a: 0.5, y: -17 * jl, s: [2, 2.2, 4], d: -0.9 * h.sag }, { x: EX + 1.6, y: -6.3, s: [3.4, 1.6, 4], d: -0.5 * h.sag }, { a: 0.95, y: -9.2 * jl, s: [4, 2.8, 5], d: -0.45 * h.sag },
    // a mouth with little behind it: it falls in, and the chin and the nose stand out past it
    { x: 0, y: my + 0.4, s: [5.2 * mix(1, p.mouth.width, 0.6), 2.7, 4.5], d: -2.3 * h.sunken }, { x: 0, y: -17.6 * jl, s: [3.4, 2.2, 4], d: 0.7 * h.sunken },
  ]);
  // on a short jaw the hollows and the corner all fall on the same few rows, and together they can undercut the cheek: then they take less, all alike, until the ledge is under 1.1 or they take nothing (one that is there without them stays). 1.1, not the 1.25 a finished face may have: the folds and the nose are still to come
  let f = flesh(1); if (ledge(f, my, jl) > 1.1) { let lo = 0, hi = 1; for (let i = 0; i < 6; i++) { const k = (lo + hi) / 2; if (ledge(flesh(k), my, jl) > 1.1) hi = k; else lo = k; } f = flesh(lo); }
  if (h.underchin) { const u = h.underchin, y = low + 0.4 - 0.9 * u, g = f; f = (x, yy, z) => { const k = 3.2, a = g(x, yy, z), b = (hypot(x / (8.6 * mix(1, jw, 0.6) * mix(0.45, 1, min(1, 1.4 * u))), (yy - y - 0.2 * (6 - z)) / (2.2 + 1.5 * u), (z - 5.2) / (6.4 + 0.8 * u)) - 1) * (2.2 + 1.5 * u), q = max(k - abs(a - b), 0) / k; return min(a, b) - q * q * k * 0.25; }; } // what hangs between the chin and the neck
  // the sockets: a hollow the ball sits in, deepest beside the nose
  const eyeZ = rig.eye(1)[2]; f = mounds(f, [{ x: EX - 2.6 * es, y: 0.9, s: [1.7, 2.1, 3.4], d: -0.9 }, { x: EX + 0.3, y: -3.5 * es, s: [3.4 * es, 1.1, 3], d: 0.62 * min(1.6, p.eyes.bags) }, { x: EX - 0.2, y: -5.1 * es, s: [3.4 * es, 1.1, 3], d: -0.3 * min(1.6, p.eyes.bags) }]);
  { const g = f, A = 4.1 * es, B = 2.95 * es, C = 3.9, z0 = eyeZ + 4.3; f = (x, y, z) => { const v = g(x, y, z); if (v > 6 || v < -7 || y > 6 || y < -6) return v; const X = (abs(x) - EX) / A, Y = (y + 0.05) / B, q = (z - z0) / C, k0 = hypot(X, Y, q), k1 = hypot(X / A, Y / B, q / C) || 1e-9; return smax(v, -k0 * (k0 - 1) / k1, 1.8); }; }
  // under the eye the cheek runs up into the lid. Only bags, once there are some, leave a line between them: the lid is part of a ball and would stand off the cheek on everybody
  const even = 1 - min(1, p.eyes.bags); if (even > 0) { const g = f, R = rig.ER + 0.58, E = [rig.eye(-1), rig.eye(1)], k = 3.4 * even; f = (x, y, z) => { const v = g(x, y, z), c = E[x < 0 ? 0 : 1]; if (v > 5 || v < -6 || y > c[1] || y < c[1] - R - 4) return v; const b = smax(hypot(x - c[0], y - c[1], z - c[2]) - R + 0.45 * (1 - even), y - c[1] + 0.5 * rig.ER, 0.8), q = max(k - abs(v - b), 0) / k; return min(v, b) - q * q * k * 0.25; }; }
  return { face: f, low };
}
