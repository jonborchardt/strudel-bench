// The song's biggest moment in kaiju-spatial: on the first beat of its loudest section a tower that has stood behind the
// near houses all along, and has been leaning for LEAN seconds, breaks across the monster's back. All of it is a function
// of `a`, the seconds since that beat, so a seek agrees with a play. The street goes dark outward from it.
import { clamp } from '../kit.mjs';
import { hash } from '../kaiju.mjs';
import { add, times } from './scene.mjs';

export const LEAN = 2.4;
const FOOT = 1.42, WIDE = 0.30, DEEP = 0.28, SEGS = 8, TALL = 0.15, REACH = 1.0, FALL = 1.6; // where it stands across the street, its size (eight pieces of two storeys), how far over it is as it meets the shell, gravity
const FACADE = 5;

/** How far it has leaned, `a` seconds from the blow. */
export const leanOf = (a) => REACH * clamp(1 + a / LEAN) ** 3;
/** How high a house in front of it can still stand: it comes down over them. */
export const under = (a) => { const q = leanOf(a); return q < 0.02 ? 9 : 0.34 / Math.tan(q); };
/** Is the power on at `x`? It goes outward from where the tower fell, a house at a time. */
export const powered = (tower, a, x) => { const d = tower ? Math.abs(x - tower.x) : 9; return d > 2.4 || a < 0.15 + d / 0.6; };

/** The tower itself: whole and leaning, or in pieces, each thrown from where it was and lying where it landed. */
export function tower(G, { x }, a) {
  const q = leanOf(Math.min(a, 0)), c = Math.cos(q), n = Math.sin(q), U = [0, c, -n], D = [0, n, c], col = [0.13, 0.115, 0.10], lit = a < -LEAN * 0.55 ? 0.42 : a < -0.4 ? 0.16 : 0;
  const at = (h, d, w) => add(add([x + w, 0, FOOT], U, h), D, d);
  if (a < 0) { for (let j = 0; j < SEGS; j++) G.box(at((j + 0.5) * TALL, DEEP / 2, 0), [WIDE / 2, 0, 0], times(U, TALL / 2), times(D, DEEP / 2), col, { mat: FACADE, glow: lit, seed: j }); G.box(at(SEGS * TALL + 0.02, DEEP / 2, 0), [0.06, 0, 0], times(U, 0.025), times(D, 0.05), col, { mat: 3, seed: 2 }); return; }
  const spin = (3 * REACH) / LEAN;
  for (let j = 0; j < SEGS; j++) for (let i = 0; i < 6; i++) {
    const h = (k) => hash(j * 6 + i, 900 + k) - 0.5, r = (j + 0.5) * TALL, d = DEEP * (((i % 3) + 0.5) / 3), w = (i < 3 ? -1 : 1) * WIDE / 4, p = at(r, d, w), on = Math.abs(p[2] - 0.5) < 0.36 ? 1 : 0; // the ones that met the shell go off it to either side
    const v = [h(0) * 0.35 + on * Math.sign(w) * (0.25 + 0.4 * (h(1) + 0.5)), -spin * r * n * 0.7 + on * (0.45 + 0.4 * h(2)), -spin * r * c * 0.5 + h(3) * 0.35], rest = 0.018 + 0.05 * (h(4) + 0.5), land = (v[1] + Math.sqrt(Math.max(0, v[1] * v[1] + 2 * FALL * Math.max(0, p[1] - rest)))) / FALL, t = Math.min(a, land);
    const e = h(5) * 5 * t, g = h(6) * 6 * t, ce = Math.cos(e), se = Math.sin(e), cg = Math.cos(g), sg = Math.sin(g), turn = (m) => { const y = m[1] * ce - m[2] * se, z = m[1] * se + m[2] * ce; return [m[0] * cg - y * sg, m[0] * sg + y * cg, z]; }, k = 0.62 + 0.35 * (h(7) + 0.5);
    G.box([p[0] + v[0] * t, Math.max(rest, p[1] + v[1] * t - (FALL / 2) * t * t), p[2] + v[2] * t], turn([WIDE / 4 * k, 0, 0]), turn(times(U, TALL / 2 * k)), turn(times(D, DEEP / 6 * k)), col, { mat: FACADE, glow: 0, seed: j * 6 + i });
  }
}
