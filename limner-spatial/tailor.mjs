// What is done to a garment after it is cut, each by itself and on any of them: how long the sleeves are and how they end,
// what stands round the neck, how the front is closed, a belt. A garment is a solid, so a sleeve is shortened by taking away
// what lies past its end, and a coat is opened by taking away a wedge in front of what is worn under it.
import { cone, ell, un, both, sm, smin, smax, comb, hypot, frontOf } from './solids.mjs';
import { along, side } from './rig.mjs';
const { sin, abs, max, min, atan2 } = Math, W = '#ffffff', CUT = { cut: true };
export const COLLARS = ['own', 'crew', 'shirt', 'stand', 'high', 'hood'], CUFFS = ['own', 'shirt', 'turned', 'ribbed', 'frill'], FRONTS = ['own', 'open', 'buttons', 'double', 'zip'], BOTTOMS = ['trousers', 'skirt'], MAIN = /^(main|coat|tunic|gown)$/;
/** A coat that is done up has no opening left to show a shirt in; a suit keeps its own. */
export const shut = (o) => /^(buttons|double|zip)$/.test(o.front) && o.style !== 'suit';
/** The hood of a hoodie lying on the back, for anything. */
export const hoodOf = ({ nk, SY }) => { const t = un(4, ell(0, SY + 6, -nk - 5, nk + 7, 7, 6), ...both((s) => cone([s * (nk + 3.5), SY + 8, -4], [s * 1.2, SY + 3, nk + 2.5], 4.2, 2.8))); return [(x, y, z) => { let d = t(x, y, z); if (abs(d) < 3) d += comb(atan2(x, z + 4), 6, 0.8); return smax(d, -(hypot(x, z + 0.5) - nk - 1.2), 0.8); }, [-nk - 11, SY - 5, -nk - 15, nk + 11, SY + 17, nk + 8]]; };

export function tailor(k, out, seen) {
  const { o, b, rig, D, Y, nk, ZF, add, armOf, fore, lost, slack } = k, { shoulderY: SY, hipY } = rig, main = out.find((q) => MAIN.test(q.name)), bare = /^(bare|hides)$/.test(o.style); if (!main || bare || !seen) return;
  const whole = main.f, X = main.bounds[3], drop = (names) => { for (let i = out.length - 1; i >= 0; i--) if (names.test(out[i].name)) out.splice(i, 1); }, put = (name, f, bounds, cell, mat, weights = main.weights) => out.push({ name, f, bounds, cell, color: [1, 1, 1], mat, ...(typeof weights === 'string' ? { bone: weights } : { weights }), ...CUT }), body = seen.f(0.6);
  const arm = (s) => { const S = rig.shoulder(s), d = D[s], UA = rig.UA * rig.armK(s), len = UA + rig.FA * rig.armK(s); return { S, d, UA, len, end: o.sleeve == null ? (o.style === 'tee' ? UA * 0.78 : len) : max(2.5, o.sleeve * len), t: (x, y) => (x - S[0]) * d[0] + (y - S[1]) * d[1], far: (x, y, z) => hypot((x - S[0]) * d[1] - (y - S[1]) * d[0], z - S[2]) }; }, A = { '-1': arm(-1), 1: arm(1) }, R = b.armR + 12 + 5 * slack + 4 * o.puff;
  const sleeveBox = (s, a, t0, t1, r) => { const p = along(a.S, a.d, t0), q = along(a.S, a.d, t1); return [0, 1, 2].map((i) => min(p[i], q[i]) - r).concat([0, 1, 2].map((i) => max(p[i], q[i]) + r)); };

  // ---- the sleeves: shorter than they were cut, and the arm that comes out of them
  if (o.sleeve != null && o.sleeve < 1) {
    main.f = (x, y, z) => { const d = whole(x, y, z), a = A[x < 0 ? -1 : 1], t = a.t(x, y); return d > 3 || t < a.end - 3 ? d : smax(d, min(t - a.end, R - a.far(x, y, z), body(x, y, z)), 0.7); };
    drop(/^skinarm/); for (const s of [-1, 1]) { if (lost(s)) continue; const a = A[s], w = rig.wrist(s), E = rig.elbow(s), FA = rig.FA * rig.armK(s), f = un(2.2, armOf(s, 0), cone(along(a.S, a.d, a.UA * 0.4), along(a.S, a.d, a.UA * 0.75), b.armR * 1.04, b.armR * 0.96), cone(along(E, a.d, 3), along(E, a.d, FA * 0.4), b.armR * 0.92 * fore(0), b.armR * 0.78 * fore(0.4))), from = max(0, a.end - 5);
      put('skinarm' + side(s), (x, y, z) => { const t = a.t(x, y); return smax(f(x, y, z), max(from - t, t - a.len - 2), 0.5); }, [min(a.S[0], w[0]) - 9, w[1] - 6, -b.armR - 7, max(a.S[0], w[0]) + 9, SY + 4, b.armR + 7], 0.46, 5, (x, y) => { const g = sm(a.UA - 6, a.UA + 6, a.t(x, y)); return [['arm' + side(s), 1 - g], ['fore' + side(s), g]]; }); }
  }
  if (o.cuff !== 'own') for (const s of [-1, 1]) { const a = A[s], h = { shirt: 3.4, turned: 6.5, ribbed: 5, frill: 6 }[o.cuff], shirt = o.cuff === 'shirt', on = shirt ? armOf(s, 1.1) : whole, c = shirt ? a.end + 0.2 : a.end - h / 2 + (o.cuff === 'frill' ? 2.5 : 0), wrist = along(a.S, a.d, c); if (a.end < 7 || (lost(s) && a.end > a.UA * 0.7)) continue;
    const f = (x, y, z) => { const t = a.t(x, y), r = a.far(x, y, z); if (r > R) return r - R + 1; let d = on(x, y, z); if (o.cuff === 'frill') { const u = (t - c) / h + 0.5, q = atan2(z - a.S[2], (x - a.S[0]) * a.d[1] - (y - a.S[1]) * a.d[0]); d = smax(r - (b.armR * 0.8 + slack + 2 + 3 * max(0, u) + 0.9 * u * sin(q * 9)), -(r - (b.armR * 0.7 + 1.5 * max(0, u))), 0.4); } else d -= shirt ? 0 : o.cuff === 'turned' ? 1.1 : 0.5; if (o.cuff === 'ribbed') d += comb(atan2(z - a.S[2], (x - a.S[0]) * a.d[1] - (y - a.S[1]) * a.d[0]), 11, 0.4); return smax(smax(d, abs(t - c) - h / 2, 0.5), 1 - body(x, y, z), 0.5); };
    put('cuff' + side(s), f, sleeveBox(s, a, c - h, c + h, R + 2), 0.4, 7, (x, y) => { const g = sm(a.UA - 6, a.UA + 6, a.t(x, y)); return [['arm' + side(s), 1 - g], ['fore' + side(s), g]]; }); if (shirt) put('cufflink' + side(s), ell(wrist[0] - s * 0.766 * -(b.armR * 0.7 + 1.1), wrist[1] + 0.643 * (b.armR * 0.7 + 1.1), wrist[2], 0.7, 0.7, 0.7), sleeveBox(s, a, c - 1, c + 1, b.armR + 4), 0.24, 6, 'fore' + side(s)); }

  if (k.tucks) { const cur = main.f; main.f = (x, y, z) => { const d = cur(x, y, z); return y > Y(94) ? d : smax(d, min(Y(90) - y, 4 - body(x, y, z)), 0.5); }; }
  // ---- the front
  if (o.front === 'open' && o.style !== 'gown') { const under = seen.f(-2.2, Y(85), SY + 11), sx = (b.chest + 3) / 30.5, cur = main.f, gap = (y) => (3.6 + 0.07 * max(0, SY - y)) * sx; drop(/^(buttons|strings|hooddown|clasp|belt|buckle)$/);
    main.f = (x, y, z) => { const d = cur(x, y, z); return z < 1 || d > 3 ? d : smax(d, min(gap(y) - abs(x), under(x, y, z) + 0.5), 0.6); };
    drop(/^(under|knit)$/); add('under', o.neck === 'open' ? k.throat(seen, under, -2.2) : under, [-X, hipY - 10, -max(b.hipDepth, b.chestDepth) - 8, X, SY + 15, ZF + 10], 0.6, W, 6, k.follow(null, null), CUT); }
  if (/^(buttons|double|zip)$/.test(o.front)) { drop(/^buttons$/); const low = o.style === 'suit' ? Y(89) : max(seen.hem, hipY * 0.5) + 4, high = o.style === 'suit' ? Y(101) : SY + (o.collar === 'high' || o.collar === 'stand' ? 8 : 3), at = (x, y) => frontOf(main.f, x, y, ZF + 30);
    if (o.front === 'zip') put('zip', (x, y, z) => (z < 0 ? 9 : smax(smax(whole(x, y, z) - 0.4 + 0.25 * abs(sin(y * 2.6)), abs(x) - 0.75, 0.3), max(low - 3 - y, y - high), 0.4)), [-3, low - 5, -2, 3, high + 2, ZF + 20], 0.3, 6);
    else { const n = max(2, Math.round((high - low) / 9.5)), xs = o.front === 'double' ? [-5.5, 5.5] : [0.8], e = xs.flatMap((x) => Array.from({ length: n }, (_, i) => { const y = high - 1 - (high - low - 1) * i / (n - 1); return ell(x, y, at(x, y) + 0.35, 1.25, 1.25, 0.8); })); put('buttons', un(0, ...e), [-9, low - 3, -2, 9, high + 3, ZF + 24], 0.28, 6);
      const cur = main.f, edge = o.front === 'double' ? 8.5 : 2.6; main.f = (x, y, z) => { const d = cur(x, y, z); return z > 0 && abs(d) < 2 && y < high ? d - 0.45 * sm(edge + 0.4, edge - 0.4, x) * sm(-edge - 6, -edge - 5, x) : d; }; } }
  if (o.belt) { if (!out.some((q) => q.name === 'belt')) { const y = Y(k.tucks ? 92 : 101), f = seen.f(k.tucks ? 1.8 : 1), i = seen.f(-2); put('belt', (x, yy, z) => smax(smax(f(x, yy, z), abs(yy - y) - 2.2, 0.6), -i(x, yy, z), 0.4), [-X, y - 5, -max(b.hipDepth, b.chestDepth) - 13, X, y + 5, ZF + 16], 0.45, 6); put('clasp', ell(0, y, seen.front(0, y) + (k.tucks ? 2.2 : 1.4), 2.6, 2.1, 0.9), [-4, y - 4, -2, 4, y + 4, ZF + 16], 0.28, 6); } }

  // ---- round the neck
  if (o.collar !== 'own') { drop(/^(collar|mainroll|ribbing|hooddown|strings|band|neckband|roll)$/); const up = (x, y) => { const h = sm(SY + 8, SY + 16, y) * 0.5; return [['chest', 1 - h], ['neck', h]]; }, ring = (r, y0, h, t) => (x, y, z) => { const q = hypot(x, z + 0.8); return hypot(max(0, abs(q - r) - 0.2), max(0, abs(y - y0 - (z > 0 ? -z * 0.12 : 0)) - h)) - t; }, B = (h) => [-nk - 9, SY, -nk - 9, nk + 9, SY + h, nk + 10], gap = (f) => (o.front === 'open' || o.neck === 'open' ? (x, y, z) => (z > 0 ? smax(f(x, y, z), 2.4 - abs(x), 0.4) : f(x, y, z)) : f);
    if (o.collar === 'crew') add('neckline', ring(nk + 1.7, SY + 8, 1.4, 1.2), B(14), 0.34, W, 6, 'chest', CUT);
    if (o.collar === 'stand') add('neckline', gap(ring(nk + 1.6, SY + 10, 2.6, 0.8)), B(18), 0.32, W, 6, up, CUT);
    if (o.collar === 'high') add('neckline', gap((x, y, z) => { const q = hypot(x, z + 0.8), v = y - SY - 11 - (z > 0 ? -z * 0.1 : 0); return hypot(max(0, abs(q - nk - 2.2 - 0.12 * max(0, v)) - 0.5), max(0, abs(v) - 5)) - 0.9; }), B(22), 0.36, W, 7, up, CUT);
    if (o.collar === 'shirt' && !/^(scarf|kerchief)$/.test(o.neck)) add('neckpoints', (x, y, z) => { const c = ring(nk + 1.5, SY + 9.5, 2.6, 0.7)(x, y, z), w = [-1, 1].map((s) => cone([s * 1.6, SY + 9, nk + 1.6], [s * 6.2, SY + 3.4, nk + 1.6], 1, 0.5)(x, y, (z - nk) * 0.8 + nk)); return smin(z > 0 ? smax(c, 0.45 - abs(x), 0.4) : c, min(...w), 0.6); }, B(16), 0.3, W, 6, 'chest', CUT);
    if (o.collar === 'hood') { const [f, box] = hoodOf({ nk, SY }); add('hooddown', f, box, 0.46, W, 7, 'chest', CUT); } }
}
