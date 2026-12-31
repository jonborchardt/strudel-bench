// What is solid about somebody, for boxing-spatial: a fist stops where a face begins. `hullOf` is a head and a trunk as plain
// numbers, read off the build; `outOf` how far a round thing has to go to be out of them; `freed` takes a pose and moves its
// hands until neither they nor the forearms are inside anybody. Lengths are the sculpture's own centimetres, before `scale`.
import { BONES, poseOf } from '../limner-spatial.mjs';
const { min, max, hypot, sqrt, abs, sin, cos } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const HEAD = BONES.indexOf('head'), CHEST = BONES.indexOf('chest'), HANDS = ['handL', 'handR'].map((n) => BONES.indexOf(n)), FORES = ['foreL', 'foreR'].map((n) => BONES.indexOf(n));
const DIR = (s) => [s * 0.643, -0.766, 0];
export const put = (B, i, p) => { const k = 16 * i; return [0, 1, 2].map((r) => B[k + r] * p[0] + B[k + 4 + r] * p[1] + B[k + 8 + r] * p[2] + B[k + 12 + r]); };
/** The other way: a point of the room in a bone's own sculpted measure; and a way in that measure, in the room. */
const back = (B, i, p, G) => { const k = 16 * i, d = [0, 1, 2].map((r) => p[r] - B[k + 12 + r]); return [0, 1, 2].map((c) => (B[k + c * 4] * d[0] + B[k + c * 4 + 1] * d[1] + B[k + c * 4 + 2] * d[2]) / (G * G)); };
export const way = (B, i, v) => { const k = 16 * i; return [0, 1, 2].map((r) => B[k + r] * v[0] + B[k + 4 + r] * v[1] + B[k + 8 + r] * v[2]); };

const hulls = new WeakMap();
export function hullOf(rig, person) {
  let h = hulls.get(rig); if (h) return h; const b = person.build, K = rig.K, T = rig.shoulderY - rig.hipY, pad = 1 + rig.pad, grown = max(0, b.belly - b.chestDepth), beard = person.beard?.style !== 'none' ? 1.5 : 0;
  // the trunk at a few heights: [y, half as wide, how far its front is, how far its back]
  const rows = [[rig.hipY - 6, b.hips, b.hipDepth + 0.3 * grown, b.hipDepth], [rig.hipY + 0.4 * T, b.waist, b.belly + 0.35 * grown, b.belly - 0.4 * grown], [rig.hipY + 0.68 * T, b.chest, b.chestDepth + 0.35 * grown + 1, b.chestDepth], [rig.shoulderY - 3, b.shoulders * 0.86, b.chestDepth * 0.82, b.chestDepth * 0.8], [rig.shoulderY + 7, 9 * K, 8, 8]];
  hulls.set(rig, (h = { rows: rows.map(([y, a, f, r]) => [y, a + pad, f + pad, r + pad]), head: { c: [0, rig.HD[1] + 1.2 * K, rig.HD[2]], r: [14.2 * K * person.head.width, (20.6 + beard) * K, 14.8 * K + beard] }, nose: { c: [0, rig.HD[1] - 5.6 * K, rig.HD[2] + 15 * K], r: 4.2 * K } })); return h;
}
const rowAt = (h, y) => { const l = h.rows; let i = 0; while (i < l.length - 2 && y > l[i + 1][0]) i++; const k = clamp((y - l[i][0]) / (l[i + 1][0] - l[i][0])); return [1, 2, 3].map((n) => lerp(l[i][n], l[i + 1][n], k)); };
/** Where the front of a trunk is, x to the side and y up. */
export const frontAt = (h, x, y) => { const [a, f] = rowAt(h, y); return f * sqrt(max(0.04, 1 - (x / a) ** 2)); };
/** How a ball of radius r at p (in the room) has to move to be clear of somebody whose bones are B: [x, y, z] in the room, or null. `soft`: how much it may sink in. */
export function outOf(h, B, G, p, r) {
  let o = null; const add = (v) => { o = o ? o.map((q, i) => (abs(v[i]) > abs(q) ? v[i] : q)) : v; };
  { const q = back(B, HEAD, p, G), d = q.map((v, i) => (v - h.head.c[i]) / (h.head.r[i] + r)), l = hypot(...d); if (l < 1) { const n = l < 0.05 ? [0, 0, 1] : d.map((v, i) => v / (h.head.r[i] + r)), m = hypot(...n), at = q.map((v, i) => h.head.c[i] + (v - h.head.c[i]) / max(l, 0.05)); add(way(B, HEAD, l < 0.05 ? n.map((v) => (v / m) * (h.head.r[2] + r)) : at.map((v, i) => v - q[i]))); }
    const e = q.map((v, i) => v - h.nose.c[i]), m = hypot(...e), R = h.nose.r + r; if (m < R) add(way(B, HEAD, (m < 0.5 ? [0, 0, 1] : e.map((v) => v / m)).map((v) => v * (R - m)))); }
  { const q = back(B, CHEST, p, G); if (q[1] > h.rows[0][0] && q[1] < h.rows.at(-1)[0] + r) { const [a, f, k] = rowAt(h, q[1]), d = q[2] > 0 ? f : k, l = hypot(q[0] / (a + r), q[2] / (d + r)); if (l < 1) { const side = abs(q[0]) > 0.82 * a; add(way(B, CHEST, side ? [q[0] / max(l, 0.2) - q[0], 0, q[2] / max(l, 0.2) - q[2]] : [0, 0, (q[2] >= -0.3 * k ? 1 : -1) * (d + r) * sqrt(max(0, 1 - (q[0] / (a + r)) ** 2)) - q[2]])); } } }
  return o;
}
/** The middle of a hand, its wrist and two places along the forearm, in the room, each with how thick it is there. */
export const armAt = (m, B, i, curl) => { const s = i ? 1 : -1, W = m.rig.wrist(s), D = DIR(s), b = m.person.build, on = (l) => W.map((v, n) => v + D[n] * l), L = m.rig.FA * m.rig.armK(s); return [[put(B, HANDS[i], on((m.person.hands.fist ? 10 : lerp(9, 8.2, curl)) * b.hands)), (m.person.hands.fist ? 5.8 : lerp(2.8, 5.4, curl)) * b.hands, 1], [put(B, HANDS[i], on(1)), 0.75 * b.armR, 1], [put(B, FORES[i], on(-0.35 * L)), 0.8 * b.armR, 1.5], [put(B, FORES[i], on(-0.65 * L)), 0.85 * b.armR, 2.4]]; };
/** Pose `q` with its hands (q.reach, both 'feet') where they are free. `hug` 0..1: they go where the head has gone; `foe` { m, B }: somebody else to keep out of; `aim` { i, at, k }: then one hand's middle goes so much of the way to a place in the room, whoever is there. */
export function freed(m, q, { hug = 0, foe = null, aim = null, tries = 4, slack = 0.35 } = {}) {
  const { rig, person } = m, G = rig.scale, h = hullOf(rig, person), c = cos(q.yaw), s = sin(q.yaw), home = (v) => [(v[0] * c - v[2] * s) / G, v[1] / G, (v[0] * s + v[2] * c) / G], move = (i, v) => { const d = home(v); q.reach[i] = { ...q.reach[i], at: q.reach[i].at.map((x, n) => x + d[n]) }; };
  let B = poseOf(rig, q); if (hug > 0) { const H = put(B, HEAD, rig.HD), v = [H[0] - q.x - rig.HD[2] * s * G, H[1] - rig.HD[1] * G, H[2] - q.z - rig.HD[2] * c * G].map((x) => x * hug); move(0, v); move(1, v); B = poseOf(rig, q); }
  for (let n = 0; n < tries; n++) {
    let moved = 0; const arms = [0, 1].map((i) => armAt(m, B, i, q.curl[i]));
    for (const i of [0, 1]) {
      let v = [0, 0, 0]; for (const [j, [p, r, k]] of arms[i].entries()) for (const o of [outOf(h, B, G, p, r), foe ? outOf(hullOf(foe.m.rig, foe.m.person), foe.B, foe.m.rig.scale, p, r) : null]) if (o) o.forEach((x, a) => { const y = x * k * (j > 1 ? 0.8 : 1); if (abs(y) > abs(v[a])) v[a] = y; });
      if (min(...q.curl) > 0.45) { const d = arms[i][0][0].map((x, a) => x - arms[1 - i][0][0][a]), l = hypot(...d), need = (arms[0][0][1] + arms[1][0][1]) * 1.06 * G; if (l < need) v = v.map((x, a) => x + (l < 1 ? [(i ? 1 : -1) * c, 0, (i ? -1 : 1) * s][a] : d[a] / l) * (need - l) * 0.52); } // two fists are two things
      const l = hypot(...v); if (l > slack) { moved = 1; move(i, v); }
    }
    if (!moved || (n === tries - 1 && !aim)) break; B = poseOf(rig, q);
  }
  if (aim?.k > 0) { const middle = () => armAt(m, B, aim.i, q.curl[aim.i])[0][0], a = middle(), goal = a.map((x, n) => lerp(x, aim.at[n], aim.k)); for (let n = 0; n < 4; n++) { const v = middle().map((x, j) => goal[j] - x); if (hypot(...v) < 0.4) break; move(aim.i, v); B = poseOf(rig, q); } }
  return B;
}
