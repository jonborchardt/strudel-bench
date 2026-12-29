// Everyday garments, as cuts: a cut lists its parts by name and the wearer's palette colours them by that name. Some
// parts are options of the cut (`tie`, `roll`, `collar`, `chain`, `hooddown`): sculpted with it, shown when worn so.
import { cone, ell, box, un, sub, both, sm, smin, smax, comb, hypot, hex } from './solids.mjs';
import { along } from './rig.mjs';
const { sin, abs, max, min, atan2 } = Math;
export const CUTS = ['suit', 'jacket', 'puffer', 'hoodie', 'sweater', 'tee', 'robe', 'bare'];

/** The colours of a cut as its own person wears it: name -> [r, g, b, metal?], or null for what is left off. */
export function wornBy({ skin, outfit: o }) {
  const main = [...hex(o.color), o.metal ? 1 : 0], under = hex(o.under), trim = hex(o.trim), c = { main, mainroll: main, hooddown: main, under, collar: o.roll ? null : under, strings: under, roll: o.roll ? under : null, tie: o.tie && !o.roll ? trim : null, chain: o.chain ? [0.85, 0.62, 0.2, 1] : null, buttons: trim, tank: under, ribbing: main.map((v, i) => (i < 3 ? v * 0.85 : v)), band: trim, belt: [0.11, 0.08, 0.07] };
  return (n) => (/^skin/.test(n) ? hex(skin) : c[n] === undefined ? [1, 1, 1] : c[n]);
}
export function wear(cut, k) {
  const { b, rig, D, Y, inv, nk, trunkOf, armOf, fore, ended, follow, add, AX, tank } = k, { shoulderY: SY, hipY, UA, FA } = rig, sx = (b.chest + 3) / 30.5, W = '#ffffff', deep = max(b.belly, b.chestDepth + b.bust - 2) + 0.09 * b.chest * b.pecs, G = {};
  const spine = (x, y) => { const c = sm(hipY, hipY + rig.T * 0.55, y); return [['chest', c], ['pelvis', 1 - c]]; }, up = (x, y) => { const h = sm(SY + 8, SY + 16, y) * 0.5; return [['chest', 1 - h], ['neck', h]]; };
  const box3 = (lo, hi, g) => { const X = AX(g); return [-X, lo, -max(b.hipDepth, b.chestDepth) - g - 12, X, hi, deep + g + 14]; }, wide = (lo, hi, g) => { const X = max(b.shoulders + 5, b.hips, b.waist, b.chest) + 0.1 * b.chest * b.lats + 0.14 * b.waist * b.sides + g; return [-X, lo, -max(b.hipDepth, b.chestDepth) - g - 10, X, hi, deep + g + 12]; };
  const fold = (x, y, z, s) => 0.35 * s * sin(y * 0.55 + abs(x) * 0.35 + z * 0.1) * sin(x * 0.2 + z * 0.23 + 1); // cloth is never quite smooth
  /** An open-fronted coat: `vee(v)` half the opening at height v (written on the first man), sleeves, a collar. */
  const coat = ({ g, hem, a, d: dd, sleeve, vee, lapel = 0, quilt = 0, rib = 0, collar = 5, pockets = 0, mat = 7 }) => {
    const tr = trunkOf(g, Y(hem), b.hips + a, b.hipDepth + dd), trunk = tr.f(), cr = (nk + 4.2) / 15.5;
    const sl = both((s) => { const S = rig.shoulder(s), d = D[s], w = rig.wrist(s), f = armOf(s, sleeve), UA = rig.UA * rig.armK(s), len = UA + FA * rig.armK(s); return ended((x, y, z) => { let q = f(x, y, z); if (abs(q) > 4) return q; const t = (x - S[0]) * d[0] + (y - S[1]) * d[1]; if (quilt) q -= quilt * (1 - (2 * (((t / 8) % 1 + 1) % 1) - 1) ** 2) * sm(2, 8, t); else q -= 0.45 * sin(t * 0.75 + z * 0.3) * Math.exp(-(((t - UA) / 7) ** 2)); if (rib) q += 1.1 * sm(len - 6, len - 4.5, t) + comb(atan2(z, (x - w[0]) * d[1] - (y - w[1]) * d[0]), 9, 0.3) * sm(len - 6, len - 4.5, t); return q; }, s, 0.6); });
    const f = (x, y, z) => { let d = trunk(x, y, z); const v = inv(y), ax = abs(x) / sx;
      if (abs(d) < 5) { if (quilt) d -= quilt * (1 - (2 * (((v / 8.5) % 1 + 1) % 1) - 1) ** 2) * sm(hem - 1, hem + 3, v); else d += fold(x, y, z, 0.8); if (rib) d += (1.4 + comb(atan2(x, z), 26, 0.35)) * (1 - sm(hem + 5, hem + 6.5, v));
        if (z > 0) { const w = vee(v) / sx; if (lapel) { const e = w + lapel * sm(101, 119, v) * (v < 125 ? 1 : 1 - 0.4 * sm(125, 126, v)); if (v > 100) d -= 1.1 * sm(w - 0.9, w + 0.3, ax) * (1 - sm(e - 0.3, e + 0.9, ax)); } else d -= 0.5 * (1 - sm(w + 2.6, w + 3.4, ax)); if (pockets) { const px = ax - 17, py = v - pockets; d -= 0.8 * (1 - sm(5.6, 6.6, abs(px))) * (1 - sm(1.6, 2.6, abs(py))); } } }
      d = smin(d, min(sl[0](x, y, z), sl[1](x, y, z)), 3.5); if (collar) { const cy = y - SY - 7; d = smin(d, smax(abs(hypot(x / (15.5 * cr), (z + 1) / (14.5 * cr)) - 1 - cy * 0.012) * 14.5 * cr - 1.4, abs(cy - collar * 0.35 + (z > 0 ? z * 0.22 : 0)) - collar, 0.8), 1); }
      if (z > -1) d = smax(d, (vee(v) - abs(x)) * 0.95, 0.6); return d; };
    G.sleeves = sl; add('main', f, box3(Y(hem) - 4, SY + 20, g + quilt), 0.55, W, mat, follow(sl, trunk)); return tr;
  };
  const shirt = (tr, g, hem, more = 0) => { const f = tr.f(g, Y(hem), SY + 11 + more); add('under', (x, y, z) => { const d = f(x, y, z); return abs(d) < 3 ? d + fold(x, y, z, 0.6) : d; }, wide(Y(hem) - 3, SY + 15 + more, 2), 0.6, W, 6, follow(null, null)); return (x, y) => { const z = tr.front(x, y); return z + g; }; };
  const ring = (R, y0, h, r) => (x, y, z) => { const q = hypot(x, z + 0.8); return hypot(max(0, abs(q - R) - 0.2), max(0, abs(y - y0 - (z > 0 ? -z * 0.12 : 0)) - h)) - r; };
  const roll = () => add('roll', (x, y, z) => hypot(hypot(x, z + 0.8) - nk - 1.4, (y - SY - 11) * 0.5) - 2.7 - 0.16 * sin(atan2(x, z) * 30), [-nk - 6, SY + 3, -nk - 7, nk + 6, SY + 19, nk + 6], 0.42, W, 6, up);
  const chain = (at) => { const e = []; for (let i = -9; i <= 9; i++) { const u = i / 9, x = u * (nk + 3), y = SY + 6 - (1 - u * u) * 17; e.push(ell(x, y, at(x, y) + 0.5, 1.05, 1.05, 0.9)); } add('chain', un(0.15, ...e), [-nk - 5, SY - 13, 0, nk + 5, SY + 9, deep + 12], 0.27, W, 6, 'chest'); };
  const trousers = (g = -1, top = 87) => { const tr = trunkOf(g, hipY - 9, b.hips - 2, b.hipDepth - 1.5); k.hips = tr.f(0, hipY - 9, Y(top), 9); /* the seat goes on round into the thighs */ };

  if (cut === 'suit') {
    const vee = (v) => max(0, (v - 101) * 0.31) * sx + max(0, 92 - v) * 0.22, tr = coat({ g: 2.2, hem: 70, a: 3.6, d: 3, sleeve: 2.2, vee, lapel: 8.5, collar: 3.4, pockets: 85 }), at = shirt(tr, -2, 78); trousers();
    add('buttons', un(0, ell(1.2, Y(99), tr.front(1, Y(99)) + 0.5, 1.3, 1.3, 0.8)), [-2, Y(96), 3, 5, Y(102), deep + 12], 0.24, W, 6, 'chest');
    add('collar', (x, y, z) => { const c = ring(nk + 1.5, SY + 9.5, 2.6, 0.7)(x, y, z), w = [-1, 1].map((s) => cone([s * 1.6, SY + 9, nk + 1.4], [s * 6.2, SY + 4, nk + 0.8], 1, 0.5)(x, y, (z - nk) * 0.8 + nk)); return smin(z > 0 ? smax(c, 0.45 - abs(x), 0.4) : c, min(...w), 0.6); }, [-nk - 5, SY + 1, -nk - 5, nk + 5, SY + 15, nk + 6], 0.3, W, 6, 'chest');
    const base = tr.f(-1.1, Y(88), SY + 12); add('tie', un(0.4, (x, y, z) => { const w = 1.7 + 2.6 * sm(SY + 5, Y(103), y); return z < 0 ? 5 : smax(smax(base(x, y, z), abs(x) - w, 0.4), max(y - SY - 7, Y(97) - y), 0.4); }, ell(0, SY + 8, at(0, SY + 6) + 1.6, 2.2, 2.1, 1.7)), [-6, Y(95), 0, 6, SY + 13, deep + 10], 0.32, W, 6, 'chest'); roll(); chain(at);
  }
  if (cut === 'jacket') { const tr = coat({ g: 3.4, hem: 81, a: 3.4, d: 2.8, sleeve: 2.8, vee: (v) => (4.6 + max(0, v - 112) * 0.12) * sx, rib: 1, collar: 3.6, pockets: 92 }), at = shirt(tr, -2.6, 77); trousers(); roll(); chain(at); }
  if (cut === 'puffer') { const tr = coat({ g: 4.6, hem: 78, a: 5.5, d: 5, sleeve: 4, vee: (v) => (5 + max(0, v - 114) * 0.1) * sx, quilt: 2.4, collar: 6.2, mat: 7 }); shirt(tr, -4, 76); trousers(); }
  if (cut === 'hoodie') {
    const tr = trunkOf(4.6, Y(75), b.hips + 5, b.hipDepth + 4), trunk = tr.f(), sl = both((s) => { const S = rig.shoulder(s), d = D[s], f = armOf(s, 3.6), UA = rig.UA * rig.armK(s); return ended((x, y, z) => { const q = f(x, y, z); if (abs(q) > 4) return q; const t = (x - S[0]) * d[0] + (y - S[1]) * d[1], e = UA + FA * rig.armK(s); return q - 0.7 * sin(t * 0.7 + z * 0.35) * Math.exp(-(((t - UA) / 8) ** 2)) - 0.9 * Math.exp(-(((t - e + 9) / 3) ** 2)) + 2 * sm(e - 6, e - 4.5, t); }, s, 0.6); });
    add('main', (x, y, z) => { let d = trunk(x, y, z); const v = inv(y); if (abs(d) < 5) { d += fold(x, y, z, 1.4) + (1.8 + comb(atan2(x, z), 26, 0.35)) * (1 - sm(80, 81.5, v)); if (z > 0) { const px = abs(x) / sx, e = 13 - 5 * sm(92, 102, v); d -= 0.9 * (1 - sm(e - 0.5, e + 0.4, px)) * sm(84, 85, v) * (1 - sm(101.5, 102.5, v)); } } return smin(d, min(sl[0](x, y, z), sl[1](x, y, z)), 4); }, box3(Y(75) - 4, SY + 17, 5), 0.56, W, 7, follow(sl, trunk));
    add('hooddown', (x, y, z) => { const t = un(4, ell(0, SY + 6, -nk - 5, nk + 7, 7, 6), ...both((s) => cone([s * (nk + 3.5), SY + 8, -4], [s * 1.2, SY + 3, nk + 2.5], 4.2, 2.8))); let d = t(x, y, z); if (abs(d) < 3) d += comb(atan2(x, z + 4), 6, 0.8); return smax(d, -(hypot(x, z + 0.5) - nk - 1.2), 0.8); }, [-nk - 11, SY - 5, -nk - 15, nk + 11, SY + 17, nk + 8], 0.46, W, 7, 'chest');
    add('strings', un(0, ...both((s) => cone([s * 3.2, SY + 2, tr.front(3, SY + 2) + 1], [s * 3.8, SY - 13, tr.front(3.8, SY - 13) + 0.6], 0.55, 0.55))), [-6, SY - 16, 2, 6, SY + 5, deep + 12], 0.22, W, 6, 'chest'); trousers();
  }
  if (cut === 'sweater') { const tr = trunkOf(1.6, Y(80), b.hips + 1.6, b.hipDepth + 1.4), trunk = tr.f(), sl = both((s) => ended(armOf(s, 1.7), s, 0.8)); add('main', (x, y, z) => { let d = trunk(x, y, z); if (abs(d) < 4) d += fold(x, y, z, 0.9) + 0.9 * (1 - sm(84, 85, inv(y))); return smin(d, min(sl[0](x, y, z), sl[1](x, y, z)), 3); }, box3(Y(80) - 3, SY + 16, 2), 0.55, W, 7, follow(sl, trunk)); add('mainroll', (x, y, z) => hypot(hypot(x, z + 0.8) - nk - 1.4, (y - SY - 11) * 0.5) - 2.7 - 0.16 * sin(atan2(x, z) * 30), [-nk - 6, SY + 3, -nk - 7, nk + 6, SY + 19, nk + 6], 0.42, W, 6, up); trousers(); }
  if (cut === 'tee' || cut === 'bare') {
    const arms = both((s) => { const S = rig.shoulder(s), d = D[s], UA = rig.UA * rig.armK(s), FA = rig.FA * rig.armK(s); return ended(un(2.2, armOf(s, 0), cone(along(S, d, UA * 0.4), along(S, d, UA * 0.75), b.armR * 1.04, b.armR * 0.96), cone(along(rig.elbow(s), d, 3), along(rig.elbow(s), d, FA * 0.4), b.armR * 0.92 * fore(0), b.armR * 0.78 * fore(0.4))), s, 2); });
    if (cut === 'tee') {
      const tr = trunkOf(2, Y(76), b.hips + 2.6, b.hipDepth + 2.4), trunk = tr.f(), sl = both((s) => { const S = rig.shoulder(s), d = D[s], f = armOf(s, 2.6), UA = rig.UA * rig.armK(s); return (x, y, z) => smax(f(x, y, z), (x - S[0]) * d[0] + (y - S[1]) * d[1] - UA * 0.78, 0.7); });
      add('main', (x, y, z) => { let d = trunk(x, y, z); if (abs(d) < 4) d += fold(x, y, z, 1.1); d = smin(d, min(sl[0](x, y, z), sl[1](x, y, z)), 3); return smax(d, -(hypot(x, z + 0.8, max(0, SY + 7 - y) * 1.4) - nk - 1), 0.6); }, box3(Y(76) - 3, SY + 15, 3), 0.55, W, 7, follow(sl, trunk));
      add('ribbing', ring(nk + 1.9, SY + 7.4, 1.7, 1.3), [-nk - 6, SY + 2, -nk - 7, nk + 6, SY + 14, nk + 6], 0.32, W, 6, 'chest');
      for (const s of [-1, 1]) { const w = rig.wrist(s), S = rig.shoulder(s), d = D[s], UA = rig.UA * rig.armK(s); add('skinarm' + (s < 0 ? 'L' : 'R'), (x, y, z) => smax(arms[s < 0 ? 0 : 1](x, y, z), UA * 0.5 - (x - S[0]) * d[0] - (y - S[1]) * d[1], 0.5), [min(S[0], w[0]) - 9, w[1] - 6, -b.armR - 6, max(S[0], w[0]) + 9, SY, b.armR + 6], 0.46, W, 5, (x, y) => { const t = (x - S[0]) * d[0] + (y - S[1]) * d[1], f = sm(UA - 6, UA + 6, t), q = s < 0 ? 'L' : 'R'; return [['arm' + q, 1 - f], ['fore' + q, f]]; }); }
      chain((x, y) => tr.front(x, y) + 0.4); trousers();
    } else {
      const tr = trunkOf(0, hipY - 6, b.hips - 1, b.hipDepth - 1), pec = b.bust ? [] : both((s) => ell(s * b.chest * 0.42, Y(121), tr.front(s * 8, Y(121)) - 3.6, b.chest * 0.42, 8, 5.4)), gut = ell(0, Y(100), tr.front(0, Y(100)) - 5.6, b.waist * 0.6, 12, 7), body = un(2.4, tr.f(), ...pec, gut), nips = both((s) => ell(s * b.chest * 0.45, Y(117.5), tr.front(s * b.chest * 0.45, Y(117.5)) + 0.7, 1.1, 1, 0.9)), navel = ell(0, Y(97), tr.front(0, Y(97)) + 1.8, 1, 1.4, 1.8);
      add('skintorso', un(0.5, (x, y, z) => { let d = smin(body(x, y, z), min(arms[0](x, y, z), arms[1](x, y, z)), 4); if (z < 0) d += 1.1 * Math.exp(-((x / 2) ** 2)) * sm(Y(90), Y(104), y); return smax(max(d, Y(89) - y), -navel(x, y, z), 0.8); }, ...(b.bust ? [] : nips)), box3(hipY - 8, SY + 16, 1), 0.55, W, 5, follow(arms, body)); chain((x, y) => tr.front(x, y) + (y < Y(126) ? 1.2 : 0.3)); if (b.bust) tank(tr, body, W); trousers(2.6, 94);
      const bt = trunkOf(3.4, hipY - 10, b.hips - 1, b.hipDepth - 1).f(), bi = trunkOf(-2, hipY - 10, b.hips - 1, b.hipDepth - 1).f(), y0 = Y(92); add('belt', (x, y, z) => smax(smax(bt(x, y, z), abs(y - y0) - 2, 0.5), -bi(x, y, z), 0.4), wide(y0 - 4, y0 + 4, 3), 0.42, W, 6, spine);
    }
  }
  if (cut === 'robe') {
    const tr = trunkOf(4.5, Y(46), b.hips + 11, b.hipDepth + 9), trunk = tr.f(), sl = both((s) => { const w = rig.wrist(s), d = D[s]; return ended(un(2, armOf(s, 3.4), cone(along(rig.elbow(s), d, 0), along(w, d, 1), b.armR + 3.2, b.armR + 7.5)), s, -1.5); });
    add('main', (x, y, z) => { let d = trunk(x, y, z); if (abs(d) < 4) { const u = atan2(x, z); d += comb(u + 0.14, 6, 1.7) * sm(Y(112), Y(60), y) + fold(x, y, z, 1); if (z > 0) d -= 0.7 * (1 - sm(3, 3.8, abs(x))) * sm(Y(98), Y(99), y); } return smin(d, min(sl[0](x, y, z), sl[1](x, y, z)), 4); }, box3(Y(46) - 4, SY + 17, 8), 0.6, W, 7, follow(sl, trunk, 0.6));
    add('band', ring(nk + 2, SY + 9.5, 2.4, 1), [-nk - 6, SY + 2, -nk - 7, nk + 6, SY + 16, nk + 6], 0.34, W, 6, 'chest'); trousers();
  }
}
