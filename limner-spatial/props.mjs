// Things to hold, sculpted against the body that holds them: a flower through the right fist, an orb before the chest
// that both hands come to (pose.mjs `reach`), sticks that stand on the floor and go up through a closed fist, a bag that
// hangs from one. What stands or hangs is on a bone of its own that starts from the fist (`prop`), so it is always in the
// hand and always straight; `holding` says where the hand goes.
import { cone, ell, box, un, sm, smax, hypot, hex } from './solids.mjs';
import { poseOf, REST } from './pose.mjs';
import { BONES, side } from './rig.mjs';
import { definePart, solidsOf, NAMES } from './parts.mjs';
const { cos, sin, abs, max, min, PI } = Math;
export const PENDANTS = NAMES.pendant, PROPS = NAMES.prop;
const front = (b) => max(b.belly, b.chestDepth + b.bust * 0.8), bookOf = (p, rig) => { const s = rig.holds, h = (p.prop.length ?? min(25, 0.5 * rig.T)) / 2; return { s, h, w: h * 0.74, x: -s * p.build.chest * 0.06, y: rig.shoulderY - 0.42 * rig.T, z: front(p.build) + 7.5 }; };
/** Hands for what is held: some of a pose's numbers. */
export function holding(p, rig) {
  const b = p.build, { style, length } = p.prop, z = front(b), y = rig.shoulderY, R = rig.UA + rig.FA, k = b.hands, to = (s, r) => ({ reach: s < 0 ? [r, null] : [null, r] }), g = rig.grip;
  if (!rig.holds) return {}; if (style === 'orb') return { reach: [-1, 1].map((s) => ({ on: 'chest', at: [s * 5, y - 27, z + 19] })) };
  if (style === 'flower') return { reach: [null, { on: 'chest', at: [b.shoulders * 0.55, y - 12, z + 21] }] };
  if (style === 'book') { const q = bookOf(p, rig); return to(q.s, { on: 'chest', at: [q.x + q.s * (q.w * 0.45 + 9 * k), q.y - q.h * 0.55, q.z + 3 + 1.6 * k], elbow: [1, -0.6, -0.1] }); }
  if (!g) return {}; // a part from outside: the hand stays where the stance has it
  const s = g.s, out = max(b.shoulders + 0.16 * R, b.hips + 9);
  const hat = p.hat, brim = hat.brim ?? { brim: 15, bucket: 8.5, tall: 7.5, cone: 0 }[hat.style], past = /^(brim|bucket|tall|cone)$/.test(hat.style) && (length ?? y + 40) > y + 8 ? (hat.style === 'cone' ? 17.6 * p.head.width + (brim ? brim + 2 : 15) : 16.6 * p.head.width * (1 + brim / 17.4)) * b.head + 4.5 + 3.7 * k : 0; // a staff as tall as the hat goes past its brim
  const bear = (o, lean) => ({ ...o, lean: s * lean }); /* the body answers: over a stick, away from a weight */ if (style === 'staff') return to(s, { on: 'feet', at: [s * max(out, past), y - 0.42 * R, 0.42 * R] });
  if (style === 'cane') return bear(to(s, { on: 'feet', at: [s * out, length == null ? y - 0.86 * R : max(y - 0.94 * R, min(y - 0.3 * R, length - 3 * k)), 0.2 * R] }), -0.035);
  if (style === 'crutch') return bear(to(s, { on: 'feet', at: [s * (max(b.chest * (1 + 0.1 * b.lats) + 3.5, b.shoulders - 1) + 3.7 * k), y - 0.8 * R, 1], elbow: [1, -0.3, -0.35] }), -0.03);
  return bear(to(s, { on: 'feet', at: [s * (max(b.shoulders + 5, b.hips + 8) + 3.7 * k), min(y - 0.3 * R, max(y - 0.95 * R, 24 + 10.8 * k)), 2] }), 0.045);
}
/** A pose with whatever is held still in the hand that holds it: a stance that wants that hand for something else gives way. */
export function keepHold(q, p, rig) { if (!rig.holds || p.prop.style === 'flower') return q; const { reach } = holding(p, rig); return !reach ? q : { ...q, reach: [0, 1].map((i) => reach[i] ?? q.reach?.[i] ?? null) }; }

export const propParts = (p, rig) => (rig.holds ? solidsOf('prop', p.prop.style)(p, rig) : []);
definePart('prop', 'none', { solids: () => [] });
definePart('prop', 'flower', { solids(p, rig) {
  const b = p.build;
  const W = rig.wrist(1), k = b.hands, x = W[0] + (0.643 * 9.8 - 0.766 * 3.4) * k, y = W[1] + (-0.766 * 9.8 - 0.643 * 3.4) * k, T = 24, petals = Array.from({ length: 6 }, (_, i) => { const a = (i * PI) / 3; return ell(x + 3.3 * cos(a) * 0.766 + 0.96, y + 3.3 * cos(a) * 0.643 - 1.15, T + 3.3 * sin(a), 2.1, 2.1, 2.1); }); // it faces the way the forearm points
  return [{ name: 'stem', f: un(0.6, cone([x, y, -9], [x, y, T], 0.6, 0.5), cone([x, y, 9], [x + 4.5, y + 1, 14.5], 0.5, 1.1)), bounds: [x - 2, y - 2, -11, x + 7, y + 4, T + 2], cell: 0.26, color: hex('#2f5d34'), mat: 6, bone: 'handR' },
    { name: 'bloom', f: un(0.5, ...petals), bounds: [x - 7, y - 8, T - 7, x + 8, y + 7, T + 7], cell: 0.3, color: hex(p.prop.color), mat: 6, bone: 'handR' }, { name: 'eye0', f: ell(x + 2, y - 2.4, T, 1.9, 1.9, 1.9), bounds: [x - 1, y - 5, T - 3, x + 5, y + 1, T + 3], cell: 0.26, color: hex('#e2b13c'), mat: 6, bone: 'handR' }];
} });
definePart('prop', 'orb', { solids(p, rig) { const b = p.build, y = rig.shoulderY - 19, z = max(b.belly, b.chestDepth) + 19, r = 8; return [{ name: 'orb', f: ell(0, y, z, r, r, r), bounds: [-r - 1, y - r - 1, z - r - 1, r + 1, y + r + 1, z + r + 1], cell: 0.5, color: hex(p.prop.color), mat: 6, bone: 'chest' }]; } });

/** The fist's measures, and `part` to make a thing on the `prop` bone: x and z from the middle of the fist, y the height over the floor, or for a bag from the fist. */
function fistOf(p, rig) {
  const { length, rough, color } = p.prop, k = p.build.hands, C = hex(color), m = poseOf(rig, { ...REST, ...holding(p, rig) }), G = rig.scale, bone = (n) => { const i = BONES.indexOf(n) * 16; return m.slice(i, i + 16); }, q0 = side(rig.grip.s), s = rig.grip.s, H = bone('hand' + q0), gy = (H[1] * rig.grip.at[0] + H[5] * rig.grip.at[1] + H[9] * rig.grip.at[2] + H[13]) / G / cos(rig.grip.tilt), part = (name, f, bounds, cell, c, mat = 6) => ({ name, f, bounds, cell, color: c, mat, bone: 'prop' });
  return { length, rough, k, C, G, bone, q0, s, gy, part };
}
/** A stick: straight as turned, or as it grew; but where the hand is, it is where the hand is. */
function stickOf(p, rig) {
  const fist = fistOf(p, rig), { rough, gy } = fist;
  const wander = (y) => rough * sm(3, 16, abs(y - gy)), stick = (lo, hi, r0, r1, x0 = 0, x1 = 0) => (x, y, z) => { const v = min(hi, max(lo, y)), t = (v - lo) / (hi - lo), w = wander(v), r = (r0 + (r1 - r0) * t) * (1 + rough * (0.12 * sin(v * 0.37 + 1) + 0.1 * sin(v * 0.83))); return smax((hypot(x - x0 - (x1 - x0) * t - w * (1.7 * sin(v * 0.06 + 2) + 0.7 * sin(v * 0.151)), z - w * (1.5 * sin(v * 0.047) + 0.7 * sin(v * 0.17 + 1))) - r) * 0.93, max(lo - y, y - hi), 0.6); };
  const stub = (y, a, l) => { const w = wander(y), x = w * (1.7 * sin(y * 0.06 + 2) + 0.7 * sin(y * 0.151)), z = w * (1.5 * sin(y * 0.047) + 0.7 * sin(y * 0.17 + 1)); return cone([x, y, z], [x + l * cos(a), y + l * 0.7, z + l * sin(a)], 0.85, 0.5); }, stubs = (...ys) => (rough > 0.25 ? ys.map((y, i) => stub(y, i * 2.4 + 1, 2 + 2.2 * rough)) : []), B = (w, hi) => [-w, -1, -w, w, hi + 2, w];
  return { ...fist, stick, stubs, B };
}
const pair = (f) => [f(-1), f(1)];
definePart('prop', 'staff', { solids(p, rig) { const { length, k, C, gy, part, stick, stubs, B } = stickOf(p, rig); const L = max(length ?? rig.shoulderY + 0.55 * (rig.HD[1] - rig.shoulderY) * 2, gy + 4 * k), r = min(1.35 * k, 1.1 + 0.004 * L); return [part('stick', un(0.8, stick(0, L, r * 0.8, r * 1.08), ...stubs(L * 0.3, L * 0.86, L * 0.93)), B(7.5, L), 0.36, C)]; } });
definePart('prop', 'cane', { solids(p, rig) { const { k, C, gy, part, stick, stubs, B } = stickOf(p, rig); const L = gy + 3 * k, r = 0.95 * k; return [part('stick', un(0.6, stick(0, L, r * 0.72, r), ell(0, L + 0.6 * k, 0, 1.9 * k, 1.6 * k, 1.9 * k), ...stubs(L * 0.35, L * 0.62)), B(7, L + 2.4 * k), 0.32, C)]; } });
definePart('prop', 'crutch', { solids(p, rig) {
  const { k, C, G, bone, q0, s, gy, part, stick, B } = stickOf(p, rig);
  const E = bone('arm' + q0), S = rig.shoulder(s), A = rig.elbow(s), onArm = (t) => { const q = [0, 1, 2].map((i) => S[i] + (A[i] - S[i]) * t); return [0, 1].map((r) => (E[r] * q[0] + E[4 + r] * q[1] + E[8 + r] * q[2] + E[12 + r]) / G); }, px = bone('prop')[12] / G; let best = [9e9, 0]; for (let t = 0; t <= 0.7; t += 0.05) { const [x, y] = onArm(t); if (abs(x - px) < best[0]) best = [abs(x - px), y]; }
  const top = max(gy + 6 * k, best[1] - p.build.armR - 2.6), low = gy - 6 * k, r = 0.95 * k, rail = pair((u) => un(0.4, cone([0, top - 1.5, u * 4.6 * k], [0, gy, u * 4.2 * k], r, r), cone([0, gy, u * 4.2 * k], [0, max(4, low - 0.3 * gy), 0], r, r)));
  return [part('stick', un(0.8, stick(0, max(5, low - 0.3 * gy) + 1, r * 1.05, r * 1.15), ...rail, cone([0, gy, -4.2 * k], [0, gy, 4.2 * k], 1.15 * k, 1.15 * k)), B(7 * k, top), 0.36, C), part('pad', un(1, cone([0, top - 1.6, -6 * k], [0, top - 1.6, 6 * k], 1.6, 1.6)), [-3, top - 4.5, -6 * k - 3, 3, top + 1.5, 6 * k + 3], 0.35, C.map((v) => 0.55 * v + 0.12), 7)];
} });
definePart('prop', 'book', { solids(p, rig) { const { x, y, z, w, h } = bookOf(p, rig), t = 2.4, cover = (X, Y, Z) => { const X1 = X - x, Y1 = Y - y, Z1 = Z - z; return smax(box(0, 0, 0, w, h, t, 0.6)(X1, Y1, Z1), -box(1.4, 0, 0, w + 0.2, h + 2, t - 0.55, 0.2)(X1, Y1, Z1), 0.2); }; return [{ name: 'book', f: cover, bounds: [x - w - 2, y - h - 2, z - t - 2, x + w + 2, y + h + 2, z + t + 2], cell: 0.3, color: hex(p.prop.color), mat: 7, bone: 'chest' }, { name: 'pages', f: box(x + 0.5, y, z, w - 0.9, h - 0.6, t - 0.4, 0.2), bounds: [x - w, y - h, z - t - 1, x + w + 1, y + h, z + t + 1], cell: 0.4, color: [0.93, 0.89, 0.78], mat: 6, bone: 'chest' }]; } });
definePart('prop', 'bag', { solids(p, rig) {
  const { length, k, C, s, gy, part } = fistOf(p, rig);
  const h = max(6, min(length ?? 24, gy - 6 * k - 3)), w = h * 0.56, y0 = -6 * k - h / 2, t = 4 + 0.05 * h, body = (x, y, z) => { const v = (y - y0) / h + 0.5; return box(0, y0, 0, t * (1.1 - 0.25 * v), h / 2, w * (1.08 - 0.2 * v), 2)(x, y, z) + 0.35 * sin(z * 0.5 + 1) * sin(y * 0.4) * sm(0.2, 0.6, v); }, r = 0.75 * k, hand = (x, y, z) => { const e = abs(z); return min(cone([0, 0, 0], [0, 0, 3.2 * k], r, r)(x, y, e), cone([0, 0, 3.2 * k], [0, y0 + h / 2 - 1, min(w * 0.7, 6 * k)], r, r * 0.8)(x, y, e)); }, dark = C.map((v) => v * 0.55);
  return [part('bag', body, [-t * 1.2 - 2, y0 - h / 2 - 2, -w * 1.1 - 3, t * 1.2 + 2, y0 + h / 2 + 2, w * 1.1 + 3], 0.45, C, 7), part('handle', hand, [-2 * k, y0 + h / 2 - 4, -max(6 * k, w) - 2, 2 * k, 2 * k, max(6 * k, w) + 2], 0.3, dark), part('clasp', box(s * t * 0.88, y0 + h * 0.26, 0, 0.8, 1.6, 2.2, 0.4), [s * t * 0.88 - 2, y0 + h * 0.26 - 3, -4, s * t * 0.88 + 2, y0 + h * 0.26 + 3, 4], 0.25, dark)];
} });

// a pendant is one solid, hanging from (0, y, z) and within four centimetres of it
definePart('pendant', 'none', { solids: () => null }); // only listed: body.mjs cuts no pendant for it
definePart('pendant', 'disc', { solids: (y, z) => un(0.3, ell(0, y - 1.8, z, 2.4, 2.4, 0.7), ell(0, y - 1.8, z + 0.5, 1.3, 1.3, 0.6)) });
definePart('pendant', 'drop', { solids: (y, z) => un(0.8, cone([0, y + 0.4, z], [0, y - 2.6, z], 0.35, 1.3)) });
definePart('pendant', 'cross', { solids: (y, z) => un(0.2, box(0, y - 2.6, z, 0.65, 3.2, 0.5, 0.2), box(0, y - 1.6, z, 1.9, 0.65, 0.5, 0.2)) });
