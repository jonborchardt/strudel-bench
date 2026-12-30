// The rooms of wonderland. Each is a real place in its own units (a person's metre when `size` is 1), built once from its
// stay (journey.mjs) and never again: roomOf(stay) gives the way through it, everything standing in it as instances,
// the light, and the gate at its far end. Nothing here moves by itself. What an instance does when the band plays is its
// `act`, an amount and a group, read by the vertex shader (shaders.mjs):
//   LOOSE  hops on a kick, lifts under a pad     FLIP  turns over on its group's snare     HINGE  a leaf swings
//   SWAY   bends with the melody                 TILE  a kick runs out through the floor    HAND   ticks with the hats
//   SWING  a pendulum                            SLIDE a chessman's move, on the snare      BUILD  a card in a house of cards
//   DRIFT  hangs in the air, tumbling            BLOOM opens on its own note of the scale   POUR   tea
import { random } from '../glkit.mjs';
import { TIPS, meshes } from './meshes.mjs';
import { vec, smooth } from './journey.mjs';

const { sub, dot, cross, unit, plus } = vec, TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * clamp(t);
export const M = { plain: 0, china: 1, wood: 2, paper: 3, check: 4, card: 5, clock: 6, leaf: 7, rough: 8, metal: 9, cap: 10, petal: 11, beyond: 12, tea: 13, glow: 14, cloth: 15, book: 16, soil: 17, panel: 18, mirror: 19, lacquer: 20, felt: 21 };
export const ACT = { LOOSE: 1, FLIP: 2, HINGE: 3, SWAY: 4, TILE: 5, HAND: 6, SWING: 7, SLIDE: 8, BUILD: 9, DRIFT: 10, BLOOM: 11, POUR: 12 };
const { LOOSE, FLIP, HINGE, SWAY, TILE, HAND, SWING, SLIDE, BUILD, DRIFT, BLOOM, POUR } = ACT, QUIET = 100; // a material + QUIET throws no shadow
export const RECORD = 24;
const WORLD = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** A basis turned about its own axis k (0 x, 1 y, 2 z) by a. */
const turn = (b, k, a) => { const c = Math.cos(a), s = Math.sin(a), i = (k + 1) % 3, j = (k + 2) % 3, o = [...b]; o[i] = b[i].map((x, q) => x * c + b[j][q] * s); o[j] = b[j].map((x, q) => x * c - b[i][q] * s); return o; };
const rgb = (h, s, l) => { h = (((h % 360) + 360) % 360) / 30; const a = s * Math.min(l, 1 - l); return [0, 8, 4].map((n) => { const k = (n + h) % 12; return Math.max(0, l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) ** 2.2; }); };
const GOLD = [0.86, 0.58, 0.22], IVORY = [0.80, 0.74, 0.62], WHITE = [0.86, 0.85, 0.82], WOOD = [0.15, 0.075, 0.038], BARK = [0.075, 0.062, 0.052], RED = [0.50, 0.018, 0.022];

/** A way through points [x, y, z]: at(s) gives where, which way (t), up (u) and right (r) s units along; straight on past both ends. `a`, `b`: which way it sets out and arrives. */
export function pathOf(P, ups, a, b) {
  const S = [], N = 24, g = (i) => (i < 0 ? plus(P[1], a, -2 * Math.hypot(...sub(P[1], P[0]))) : i >= P.length ? plus(P.at(-2), b, 2 * Math.hypot(...sub(P.at(-1), P.at(-2)))) : P[i]);
  let s = 0, last = null; const up = (i, t) => { const A = ups[Math.min(i, ups.length - 1)], B = ups[Math.min(i + 1, ups.length - 1)], w = smooth(0, 1, t); return A.map((x, k) => x + (B[k] - x) * w); };
  for (let i = 0; i < P.length - 1; i++) for (let k = i ? 1 : 0; k <= N; k++) {
    const t = k / N, [A, B, C, D] = [g(i - 1), g(i), g(i + 1), g(i + 2)], p = B.map((_, q) => 0.5 * (2 * B[q] + (C[q] - A[q]) * t + (2 * A[q] - 5 * B[q] + 4 * C[q] - D[q]) * t * t + (3 * B[q] - A[q] - 3 * C[q] + D[q]) * t ** 3)), d = unit(B.map((_, q) => C[q] - A[q] + 2 * (2 * A[q] - 5 * B[q] + 4 * C[q] - D[q]) * t + 3 * (3 * B[q] - A[q] - 3 * C[q] + D[q]) * t * t));
    if (last) s += Math.hypot(...sub(p, last)); last = p; const v = up(i, t), u = unit(sub(v, d.map((x) => x * dot(v, d)))); S.push({ s, p, t: d, u });
  }
  const mixed = (x, y, w) => x.map((q, k) => q + (y[k] - q) * w), done = (p, t, u) => ({ p, t, u, r: cross(t, u) });
  return {
    len: s, S,
    at(x) {
      if (x <= 0) return done(plus(S[0].p, S[0].t, x), S[0].t, S[0].u); if (x >= s) return done(plus(S.at(-1).p, S.at(-1).t, x - s), S.at(-1).t, S.at(-1).u);
      let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m].s <= x) lo = m; else hi = m; } const A = S[lo], B = S[hi], w = (x - A.s) / (B.s - A.s || 1), t = unit(mixed(A.t, B.t, w)), v = mixed(A.u, B.u, w); return done(mixed(A.p, B.p, w), t, unit(sub(v, t.map((q) => q * dot(v, t)))));
    },
    /** How near the way comes to a point. */
    near(p) { let m = 1e9; for (let i = 0; i < S.length; i += 5) { const q = S[i].p, d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < m) m = d; } return Math.sqrt(m); },
  };
}
/** The points of a wandering way of about `L` units down -z at height y(u), bending `wide` to the sides, that ends as its gate asks: level, or over the edge and straight down. */
function wander(L, R, { step = 8, wide = 3, y = () => 1.2, gate = 'door', h = 2.4, inv = false, floor = () => 0 }) {
  const n = Math.max(3, Math.round(L / step)), P = [], a = R() * TAU, b = R() * TAU, down = gate === 'hole' || gate === 'cup'; let end = [0, 0, -1];
  for (let i = 0; i <= n; i++) { const u = i / n, k = smooth(0, 0.18, u) * smooth(1, 0.86, u); P.push([k * wide * (Math.sin(a + i * 0.9) + 0.5 * Math.sin(b + i * 1.7)), y(u), -i * step]); }
  const U = P.map(() => [0, inv ? -1 : 1, 0]);
  if (down) { const e = P.at(-1), f = floor(e[0], e[2] - 1.9 * h) + (gate === 'cup' ? 0.9 * h : 0); P.push([e[0], Math.max(e[1], f + 1.5 * h), e[2] - 1.0 * h], [e[0], f + 0.75 * h, e[2] - 1.85 * h], [e[0], f, e[2] - 1.95 * h]); U.push([0, 1, 0], [0, 0.2, -1], [0, 0, -1]); end = [0, -1, 0]; }
  return pathOf(P, U, [0, 0, -1], end);
}

// ---------- the hour: what light a place is seen by. key: which way it lies and its colour; sky, gnd: what fills the shadows; zen, hor: the sky's own colours; fog: how thick, a unit; air: how much light hangs in it
const HOURS = {
  honey: { dir: [0.45, 0.34, -0.62], key: [4.2, 2.65, 1.35], sky: [0.17, 0.22, 0.36], gnd: [0.12, 0.085, 0.06], zen: [0.09, 0.20, 0.44], hor: [0.66, 0.46, 0.31], fog: 0.0095, air: 0.6, sun: 1 },
  moon: { dir: [-0.42, 0.52, -0.55], key: [0.80, 1.12, 1.7], sky: [0.032, 0.055, 0.11], gnd: [0.018, 0.024, 0.034], zen: [0.006, 0.014, 0.042], hor: [0.055, 0.115, 0.17], fog: 0.0125, air: 1.2, sun: 2, stars: 1 },
  absinthe: { dir: [0.3, 0.7, 0.35], key: [2.1, 2.2, 1.15], sky: [0.055, 0.105, 0.10], gnd: [0.035, 0.045, 0.030], zen: [0.018, 0.060, 0.070], hor: [0.24, 0.34, 0.18], fog: 0.015, air: 1.2, sun: 1 },
  rose: { dir: [-0.62, 0.24, -0.55], key: [3.9, 1.55, 0.95], sky: [0.11, 0.095, 0.21], gnd: [0.075, 0.035, 0.045], zen: [0.035, 0.040, 0.15], hor: [0.78, 0.30, 0.24], fog: 0.0105, air: 1.0, sun: 2 },
  ivory: { dir: [0.35, 0.75, 0.30], key: [2.7, 2.45, 2.1], sky: [0.34, 0.39, 0.47], gnd: [0.20, 0.18, 0.16], zen: [0.34, 0.45, 0.58], hor: [0.56, 0.57, 0.56], fog: 0.012, air: 0.6, sun: 0 },
  violet: { dir: [0.5, 0.45, -0.35], key: [2.3, 1.35, 2.2], sky: [0.045, 0.12, 0.20], gnd: [0.085, 0.025, 0.085], zen: [0.030, 0.016, 0.10], hor: [0.13, 0.31, 0.40], fog: 0.0125, air: 1.1, sun: 2, stars: 0.6 },
  ink: { dir: [-0.25, 0.62, -0.45], key: [0.70, 0.74, 0.84], sky: [0.018, 0.022, 0.032], gnd: [0.010, 0.010, 0.013], zen: [0.004, 0.005, 0.010], hor: [0.018, 0.023, 0.031], fog: 0.022, air: 0.75, sun: 0 },
};
const SEEN = { shaft: ['honey', 'absinthe', 'violet', 'ink'], hall: ['honey', 'absinthe', 'rose', 'ink'], wood: ['honey', 'moon', 'violet', 'absinthe'], tea: ['honey', 'rose', 'violet', 'moon'], garden: ['honey', 'ivory', 'rose', 'moon'], board: ['rose', 'moon', 'ivory', 'violet'], cards: ['honey', 'rose', 'ivory', 'violet'], stairs: ['ivory', 'honey', 'moon', 'absinthe'], dark: ['moon', 'ink', 'moon', 'violet'], glass: ['moon', 'rose', 'absinthe', 'violet'] }; // from the gentlest to the strangest, two and two

/** A room under construction: put() stands one thing in it, `s` how far along the way it is (what is far from the eye is not drawn). */
function site(stay) {
  const R = random(stay.seed * 7 + stay.visit * 131 + 5), lists = {}, lamps = [];
  return {
    R, lamps, lists, span: (a, b) => a + (b - a) * R(), pick: (l) => l[Math.floor(R() * l.length) % l.length],
    put(mesh, s, p, b, size, mat, col, { par = 0, par2 = 0, glow = 0, act = 0, amt = 0, g = -1, ph = R(), seed = R() } = {}) {
      const z = typeof size === 'number' ? [size, size, size] : size, [x, y, w] = b; (lists[mesh] ??= []).push({ s, v: [x[0] * z[0], x[1] * z[0], x[2] * z[0], mat, y[0] * z[1], y[1] * z[1], y[2] * z[1], par, w[0] * z[2], w[1] * z[2], w[2] * z[2], par2, p[0], p[1], p[2], seed, col[0], col[1], col[2], glow, act, amt, g, ph] });
    },
    lamp(p, c, i, r = 0.12, note = -1) { lamps.push({ p, c, i, r, note, k: R() }); },
    done(o) { const st = {}; for (const [k, l] of Object.entries(lists)) { l.sort((a, b) => a.s - b.s); const a = new Float32Array(l.length * RECORD); l.forEach((x, i) => a.set(x.v, i * RECORD)); st[k] = { a, s: Float32Array.from(l, (x) => x.s) }; } return { lamps, looks: [], sheets: [], back: 14, sight: 70, shadow: 14, ...o, kind: stay.kind, stay, still: st }; },
  };
}
/** A sheet of ground, wall or ceiling made for one room: p(i, j) -> { p, u: [u, v] }. */
function sheet(n, m, p, mat, col, { par = 0, par2 = 0, glow = 0 } = {}) {
  const V = [], N = [], U = [], I = [], Q = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const q = p(i / n, j / m, i, j); Q.push(q.p); V.push(...q.p, 0); U.push(...q.u); }
  const at = (i, j) => Q[clamp(j, 0, m) * (n + 1) + clamp(i, 0, n)]; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) N.push(...unit(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  return { mesh: { V: new Float32Array(V), N: new Float32Array(N), U: new Float32Array(U), I: new Uint32Array(I) }, inst: new Float32Array([1, 0, 0, mat, 0, 1, 0, par, 0, 0, 1, par2, 0, 0, 0, 0.37, ...col, glow, 0, 0, -1, 0]) };
}

// ---------- the gates: what stands round the opening. F: the way's frame there; h: the opening's height. Its leaf or hands are put with s so they are drawn with it
const SHAPES = { door: 0, frame: 0, mirror: 1, clock: 1, cup: 1, hole: 1, keyhole: 2, card: 3 }, WIDE = { door: 0.25, frame: 0.42, mirror: 0.31, clock: 0.5, cup: 0.5, hole: 0.5, keyhole: 0.24, card: 0.42 };
function gate(b, kind, F, s, h, col) {
  const B = [F.r, F.u, F.t.map((x) => -x)], w = WIDE[kind] * h, at = (x, y, z) => plus(plus(plus(F.p, B[0], x), B[1], y), B[2], z), R = b.R;
  if (kind === 'door') { // its leaf swings away from us: HINGE with group 9 is the gate's own
    b.put('frame', s, at(0, 0, 0.02 * h), B, [w * 1.02, h / 2 * 1.01, 0.10 * h], M.wood, WOOD); b.put('box', s, at(0, 0, -0.03 * h), B, [w, h / 2, 0.018 * h], M.panel, col, { act: HINGE, amt: 1.75, g: 9, par: 0.004 * h, ph: 0 });
    b.put('box', s, at(0, 0.56 * h, 0.03 * h), B, [w * 1.35, 0.03 * h, 0.07 * h], M.wood, WOOD, { par: 0.01 * h });
  } else if (kind === 'mirror') { b.put('oval', s, at(0, 0, 0), B, [w, h / 2, 0.35 * h], M.metal, GOLD); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; b.put('rose', s, at(1.09 * w * Math.cos(a), 0.545 * h * Math.sin(a), 0.04 * h), turn(B, 0, Math.PI / 2), 0.035 * h * (1 + R()), M.metal, GOLD); } }
  else if (kind === 'clock') { b.put('oval', s, at(0, 0, 0), B, [h / 2, h / 2, 0.5 * h], M.metal, GOLD); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.put('box', s, at(0.56 * h * Math.sin(a), 0.56 * h * Math.cos(a), 0.03 * h), turn(B, 2, -a), [0.010 * h, 0.035 * h, 0.012 * h], M.metal, GOLD, { par: 0.003 * h }); } for (const [k, l] of [[1, 0.42], [0.0833, 0.28]]) b.put('hand', s, at(0, 0, 0.02 * h), B, [0.5 * h, l * h, 0.1 * h], M.metal, [0.05, 0.05, 0.06], { act: HAND, amt: k * 0.5236, ph: R() * 6 }); }
  else if (kind === 'keyhole') { const W = 2.6 * h; b.put('box', s, at(0, 0.35 * h, -0.10 * h), B, [W, 2.7 * h, 0.09 * h], M.panel, col, { par: 0.02 * h }); b.put('box', s, at(0, 0, 0.0), B, [0.52 * h, 0.80 * h, 0.03 * h], M.metal, GOLD, { par: 0.02 * h }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.put('ball', s, at(0.42 * h * x, 0.68 * h * y, 0.03 * h), B, 0.035 * h, M.metal, GOLD); b.put('ball', s, at(0, -1.35 * h, 0.35 * h), B, [0.42 * h, 0.42 * h, 0.3 * h], M.metal, GOLD); for (const x of [-1, 1]) b.put('box', s, at(x * (W + 0.35 * h), 0.35 * h, 0), B, [0.35 * h, 3 * h, 0.25 * h], M.wood, WOOD, { par: 0.03 * h }); b.put('box', s, at(0, 3.35 * h, 0), B, [W + 0.9 * h, 0.35 * h, 0.35 * h], M.wood, WOOD, { par: 0.03 * h }); }
  else if (kind === 'cup') { const C = [F.r, F.t.map((x) => -x), F.u], k = h / 2 / 0.90; b.put('cup', s, plus(F.p, F.t, 0.9 * k), C, k, M.china, WHITE, { ph: 0.3 }); b.put('saucer', s, plus(F.p, F.t, 0.98 * k), C, k * 1.25, M.china, WHITE); b.put('spoon', s, plus(plus(F.p, F.t, 0.72 * k), F.r, -1.55 * k), turn(C, 1, 0.5), k * 0.8, M.metal, GOLD); }
  else if (kind === 'hole') { const C = [F.r, F.t.map((x) => -x), F.u]; for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + 0.1 * R(), r = h * (0.53 + 0.13 * R()), q = plus(plus(F.p, F.r, r * Math.cos(a)), F.u, r * Math.sin(a)); if (i % 2) b.put('fern', s, q, turn(C, 1, R() * 6), h * (0.16 + 0.14 * R()), M.leaf + QUIET, [0.05, 0.12, 0.035], { act: SWAY, amt: 0.05 * h }); else b.put('ball', s, q, turn(turn(C, 1, R() * 6), 0, R()), [h * (0.05 + 0.08 * R()), h * 0.05, h * (0.05 + 0.06 * R())], M.rough, [0.09, 0.075, 0.06]); if (i % 4 === 0) b.put('ball', s, plus(q, F.t, 0.03 * h), C, [h * 0.11, h * 0.045, h * 0.11], M.rough, [0.06, 0.05, 0.038]); } }
  else if (kind === 'card') { b.put('card', s, at(0, 0, 0), B, [0.86 * h, 1.25 * h, h], M.card, RED, { seed: 0.02 + 0.5 * Math.floor(R() * 2) }); for (const x of [-1, 1]) for (let i = 1; i < 4; i++) b.put('card', s, at(x * (1.2 + 0.62 * i) * h, -0.05 * i * h, -0.35 * i * h), turn(B, 1, -x * 0.5), [0.7 * h, 1.15 * h, h], M.card, RED, { act: FLIP, g: i, amt: 1 }); }
  else { b.put('frame', s, at(0, 0, 0), B, [w, h / 2, 0.5 * h], M.metal, GOLD); }
  return { kind, p: F.p, n: F.t, u: F.u, r: F.r, h, w, shape: SHAPES[kind], s };
}
/** A wall with nothing behind it, standing across the end: the gate's opening is cut out of whatever crosses it. */
const across = (b, F, s, w, h, y, mat, col, th = 0.12) => b.put('box', s, plus(plus(F.p, F.u, y), F.t, th + 0.04), [F.r, F.u, F.t], [w, h, th], mat, col, { par: 0.01 });
const facing = (n, u = [0, 1, 0]) => { const z = unit(n), x = unit(cross(u, z)); return [x, cross(z, x), z]; };
const upright = (R, tilt = 0) => turn(turn(WORLD, 1, R() * TAU), 0, tilt * (R() - 0.5)), anyhow = (R) => turn(turn(turn(WORLD, 0, R() * TAU), 1, R() * TAU), 2, R() * TAU);

// ---------- things that turn up everywhere
const THINGS = ['cup', 'cup', 'pot', 'key', 'book', 'book', 'clock', 'chair', 'bottle', 'card', 'card', 'candelabra', 'spoon', 'pawn', 'knight', 'saucer'];
const SCALE = { cup: 0.22, pot: 0.26, key: 0.45, book: 0.5, clock: 0.42, chair: 1.0, bottle: 0.45, card: [0.32, 0.45, 0.4], candelabra: 0.8, spoon: 0.3, pawn: 0.7, knight: 0.9, saucer: 0.22, rose: 0.3 };
/** One of them, as itself, at p: `o` says what it does. */
function thing(b, name, s, p, B, k, o = {}) {
  const R = b.R, z = Array.isArray(SCALE[name]) ? SCALE[name].map((x) => x * k) : SCALE[name] * k, mat = { cup: M.china, pot: M.china, saucer: M.china, key: M.metal, book: M.book, clock: M.clock, chair: M.wood, bottle: M.china, card: M.card, candelabra: M.metal, spoon: M.metal, pawn: M.lacquer, knight: M.lacquer, rose: M.petal }[name];
  const col = mat === M.china ? WHITE : mat === M.metal ? (R() < 0.75 ? GOLD : [0.7, 0.7, 0.72]) : name === 'book' ? rgb([355, 25, 130, 210, 285][Math.floor(R() * 5)], 0.55, 0.22) : name === 'clock' ? GOLD : mat === M.lacquer ? (R() < 0.5 ? IVORY : [0.02, 0.018, 0.02]) : name === 'chair' ? WOOD : RED;
  const ph = o.ph ?? R(), q = { ph, ...o }; b.put(name, s, p, B, z, mat, col, q); if (name === 'clock') for (const l of [0.8, 0.55]) b.put('hand', s, p, B, [z, z * l, z], M.metal, [0.03, 0.03, 0.035], { ...q, par2: 1 + R() * 6 });
}

const BUILD_ROOM = {
  // An endless well. We fall; what is on its walls and what falls with us goes by.
  shaft(b, stay, pal) {
    const { R, span, pick } = b, L = clamp(stay.sec * lerp(2.6, 6.5, stay.loud), 46, 190), n = Math.round(L / 7), h = 2.2, P = [], U = [], w = R() * TAU, wide = lerp(3.6, 4.6, stay.strange), rad = (y) => wide * (1 + 0.35 * Math.sin(y * 0.05 + w) + 0.9 * smooth(0.2, 1, -y / L) * stay.strange), way = R() < 0.5 ? -1 : 1;
    for (let i = 0; i <= n; i++) { const u = i / n, k = smooth(0, 0.15, u) * smooth(1, 0.85, u); P.push([1.1 * k * Math.sin(i * 0.8 + w), -u * L, 1.1 * k * Math.cos(i * 1.1 + w)]); const a = way * u * lerp(1, 5, stay.strange); U.push([Math.sin(a), 0, -Math.cos(a)]); }
    const path = pathOf(P, U, [0, -1, 0], [0, -1, 0]), at = (a, y, r) => [r * Math.cos(a), y, r * Math.sin(a)], rows = Math.ceil((L + 14) / 2.5), N = 16;
    const wall = sheet(64, Math.ceil(L / 0.9) + 14, (u, v) => { const y = 8 - v * (L + 9), a = u * TAU, r = rad(y) + 0.28 + 0.10 * Math.sin(a * 5 + y * 0.7) + 0.06 * Math.sin(a * 11 - y * 1.9); return { p: at(a, y, r), u: [a * 4, y] }; }, M.soil, [0.115, 0.078, 0.05], { par: 1 });
    for (let j = 0; j < rows; j++) {
      const y = 5 - j * 2.5, s = -y, r = rad(y) + 0.12, side = (TAU * r) / N, band = R(), skip = Math.floor(R() * N);
      for (let i = 0; i < N; i++) {
        const a = ((i + (j % 2) * 0.5) / N) * TAU, B = facing([-Math.cos(a), 0, -Math.sin(a)]), c = at(a, y, r), q = R(), o = { par: 0.02 }; if (q < 0.10 || i === skip) { if (R() < 0.5) b.put('fern', s, at(a, y, r + 0.1), turn(B, 0, 0.9), span(0.5, 1.2), M.leaf, pal.leaf, { act: SWAY, amt: 0.12 }); continue; } // bare earth, something growing
        if (q < 0.55) { // shelves, and what is on them
          b.put('box', s, plus(c, B[2], -0.22), B, [side * 0.47, 1.12, 0.03], M.wood, WOOD, o); for (const x of [-1, 1]) b.put('box', s, plus(c, B[0], x * side * 0.47), B, [0.035, 1.16, 0.24], M.wood, WOOD, o);
          for (let k = -1; k <= 2; k++) { const f = plus(c, B[1], k * 0.72 - 0.36 - 0.36); b.put('box', s, f, B, [side * 0.47, 0.025, 0.24], M.wood, WOOD, { par: 0.008 }); if (k === 2) break; const books = R() < 0.66; let x = -side * 0.42;
            if (books) while (x < side * 0.40) { const t = span(0.022, 0.055), hh = span(0.17, 0.29), lean = R() < 0.08 ? 0.22 : 0; b.put('box', s, plus(plus(plus(f, B[0], x + t), B[1], hh + 0.025), B[2], 0.05), turn(B, 2, lean), [t, hh, span(0.10, 0.15)], M.book, rgb(pick([355, 20, 38, 140, 205, 280]), span(0.35, 0.6), span(0.12, 0.3)), { par: 0.006, act: LOOSE, amt: R() < 0.12 ? 0.35 : 0 }); x += 2 * t + 0.006; if (R() < 0.05) x += 0.2; }
            else for (let e = 0; e < 2; e++) thing(b, pick(['cup', 'bottle', 'pot', 'clock', 'saucer', 'cup']), s, plus(plus(plus(f, B[0], (e - 0.5) * side * 0.45), B[1], 0.03 + 0), B[2], 0.04), turn(B, 1, span(-0.6, 0.6)), 0.62, { act: LOOSE, amt: 0.3 }); }
        } else if (q < 0.76) { const pw = side * span(0.24, 0.38), ph = span(0.5, 0.95); b.put('frame', s, plus(c, B[2], 0.05), turn(B, 2, span(-0.14, 0.14)), [pw, ph, 0.5], M.metal, GOLD, { act: SWING, amt: 0.3, g: i % 4 }); b.put('box', s, plus(c, B[2], 0.03), B, [pw, ph, 0.012], M.beyond, pal.b, { glow: 0.55, g: i % 4, seed: R() }); }
        else if (q < 0.90) { b.put('box', s, c, B, [side * 0.40, 1.0, 0.12], M.wood, WOOD, o); for (const x of [-1, 1]) b.put('box', s, plus(plus(c, B[0], x * side * 0.195), B[2], 0.13), B, [side * 0.185, 0.93, 0.02], M.panel, pal.a, { par: 0.01, act: HINGE, amt: 1.5 * -x, g: (i + j) % 4 }); }
        else { const big = span(0.5, 1.0); thing(b, 'clock', s, plus(c, B[2], 0.15), B, big / 0.42, { act: 0 }); }
        if (R() < 0.10) { const e = plus(c, B[2], 0.42); b.put('ball', s, e, B, 0.075, M.glow, [1, 0.62, 0.25], { glow: 5, act: BLOOM, amt: 0.5 }); b.put('tube', s, plus(e, B[2], -0.22), turn(B, 0, Math.PI / 2), [0.018, 0.2, 0.018], M.metal, GOLD, { par: 1 }); b.lamp(e, [1, 0.58, 0.24], 2.4, 0.2, Math.floor(band * 12)); }
      }
    }
    for (let y = -5; y > -L + 4; y -= lerp(1.9, 0.85, stay.strange)) { const a = R() * TAU, r = span(1.15, rad(y) - 0.9), p = at(a, y, r); if (path.near(p) < 1.05) continue; const big = R() < 0.12 ? 2.2 : 1; thing(b, pick(THINGS), -y, p, anyhow(R), span(0.9, 1.5) * big, { act: DRIFT, amt: span(0.4, 1), g: Math.floor(R() * 4) }); }
    const F = path.at(path.len), g = gate(b, stay.gate, F, path.len, h, pal.a); b.put('box', path.len, plus(F.p, F.t, 0.22), [F.r, F.u, F.t], [12, 12, 0.12], M.check + QUIET, WHITE, { par2: 1.2 });
    return { path, gate: g, enter: { h }, sheets: [wall], sight: 52, back: 6, shadow: 9, inside: true, key: [0.18, 0.94, 0.12], fog: 1.5, climate: { hor: 1, glow: 1 }, motes: [0, 3] };
  },

  // A corridor with doors no two of a size, whose walls draw away as we go: or close in.
  hall(b, stay, pal) {
    const { R, span, pick } = b, shrink = stay.law < 0.62, end = shrink ? lerp(1.9, 3.2, stay.strange) : 0.42, h1 = shrink ? 1.15 : 2.9, h0 = 2.4, L = clamp(stay.sec * lerp(1.5, 4.8, stay.loud), 26, 130), n = Math.max(4, Math.round(L / 9)), P = [], U = [], tw = (R() < 0.5 ? -1 : 1) * lerp(0, 2.4, stay.strange), curl = span(-1, 1) * 0.5 * stay.strange; let x = 0, y = 0, z = 0, a = 0, e = 0;
    for (let i = 0; i <= n; i++) { P.push([x, y, z]); const u = i / n, t = tw * smooth(0.12, 0.88, u) + (stay.inv ? Math.PI : 0); U.push([Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]); if (i && i < n - 1) { a += span(-0.42, 0.42); e = clamp(e + curl * 0.4, -0.7, 0.7); } x += Math.sin(a) * 9 * Math.cos(e); z -= Math.cos(a) * 9 * Math.cos(e); y += Math.sin(e) * 9; }
    const d0 = unit(sub(P[1], P[0])), d1 = unit(sub(P.at(-1), P.at(-2))), path = pathOf(P, U, d0, d1), len = path.len, K = (s) => lerp(1, end, smooth(0.05, 0.92, s / len)), low = (s) => lerp(1.2, h1 / 2, smooth(0.05, 0.95, s / len)), W = (s) => 1.55 * K(s), top = (s) => 3.7 * K(s), at = (F, X, Y) => plus(plus(F.p, F.r, X), F.u, Y), m = Math.ceil((len + 6) / 0.7);
    const strip = (f, mat, col, o) => sheet(2, m, (u, v) => { const s = -4 + v * (len + 6), F = path.at(s), [X, Y, c] = f(u, s); return { p: at(F, X, Y), u: [c, s] }; }, mat, col, o), way = (s) => s / K(s);
    const sheets = [strip((u, s) => [(u * 2 - 1) * W(s), -low(s), (u * 2 - 1) * W(s)], M.check, WHITE, { par2: 0.52 }), strip((u, s) => [(u * 2 - 1) * W(s), top(s) - low(s), u], M.plain, [0.20, 0.17, 0.14])]; for (const g of [-1, 1]) sheets.push(strip((u, s) => [g * W(s), -low(s) + u * top(s), u], M.paper, pal.a, { par: 1 }));
    for (let s = -2; s < len; s += 5.2 * K(s)) { const F = path.at(s), k = K(s), B = [F.t, F.u, F.r]; for (const g of [-1, 1]) { b.put('box', s, at(F, g * W(s) * 0.985, top(s) / 2 - low(s)), B, [0.13 * k, top(s) / 2, 0.08 * k], M.wood, WOOD, { par: 0.02 * k }); } b.put('box', s, at(F, 0, top(s) - low(s) - 0.06 * k), B, [0.16 * k, 0.10 * k, W(s)], M.wood, WOOD, { par: 0.03 * k });
      const q = at(F, 0, top(s) - low(s) - 0.95 * k); b.put('tube', s, at(F, 0, top(s) - low(s) - 0.5 * k), [F.r, F.u, F.t], [0.012 * k, 0.45 * k, 0.012 * k], M.metal, GOLD, { par: 1, act: SWING, amt: 0.5 }); b.put('candelabra', s, plus(q, F.u, -0.42 * k), [F.r, F.u, F.t], 0.75 * k, M.metal, GOLD, { act: SWING, amt: 0.5 }); for (let c = 0; c < 5; c++) { const an = (c / 4) * TAU, r = c < 4 ? 0.21 * k : 0; b.put('flame', s, plus(plus(plus(q, F.u, (c < 4 ? 0.21 : 0.33) * k), F.r, r * Math.cos(an)), F.t, r * Math.sin(an)), [F.r, F.u, F.t], [0.17 * k, 0.12 * k, 0.17 * k], M.glow + QUIET, [1, 0.55, 0.18], { glow: 6, act: BLOOM, amt: 0.6, ph: (s * 0.137) % 1 }); } b.lamp(q, [1, 0.60, 0.27], 7 * k * k, 0.3 * k, Math.floor(((s * 0.137) % 1) * 12)); }
    let g = 0; for (const side of [-1, 1]) for (let s = 1.6 + R(); s < len - 2.2 * end;) { // the doors
      const k = K(s), tall = Math.min(top(s) * 0.88, k * pick([0.42, 0.7, 1.15, 2.1, 2.3, 2.6, 3.1])), w = tall * span(0.21, 0.27), F = path.at(s + w), up = R() < 0.12 * (1 + 3 * stay.strange) ? span(0.3, 0.9) * (top(s) - tall) : 0, B = [F.t.map((c) => c * side), F.u, F.r.map((c) => -c * side)], c = at(F, side * (W(s) - 0.01 * k), tall / 2 - low(s) + up), col = pick([pal.b, pal.c, WOOD, RED, [0.5, 0.45, 0.36]]);
      b.put('frame', s, c, B, [w * 1.0, tall / 2, 0.55 * k], M.wood, WOOD); b.put('box', s, plus(c, B[2], 0.005 * k), B, [w, tall / 2, 0.01 * k], M.beyond, pal.b, { glow: 1.5, seed: R(), g: g % 4 }); b.put('box', s, plus(c, B[2], 0.035 * k), B, [w, tall / 2, 0.022 * k], M.panel, col, { par: 0.006 * k, act: HINGE, amt: -1.85, g: g % 4, ph: R() < 0.25 ? 0.22 : 0 });
      if (R() < 0.3) { const e = at(F, side * W(s) * 0.86, -low(s)); if (s + 3 * k < len - 3) thing(b, pick(['chair', 'candelabra', 'cup', 'book', 'bottle']), s + 2 * w, plus(at(path.at(s + 2 * w + 0.4 * k), side * W(s) * 0.78, -low(s)), F.u, 0.0) ?? e, turn([F.r, F.u, F.t], 1, side * 1.5 + span(-0.5, 0.5)), k * 0.9, { act: LOOSE, amt: 0.45 * k }); }
      s += 2 * w + k * span(0.45, 1.5); g++;
    }
    for (let i = 0; i < 6 + 22 * stay.strange; i++) { const s = span(8, len - 4), F = path.at(s), p = at(F, span(-0.8, 0.8) * W(s), span(0.2, 0.85) * top(s) - low(s)); if (path.near(p) > 0.62 * K(s)) thing(b, pick(['key', 'card', 'book', 'cup', 'clock', 'bottle']), s, p, anyhow(R), 0.75 * K(s), { act: DRIFT, amt: 0.7, g: i % 4 }); }
    const F = path.at(len), G = gate(b, stay.gate, F, len, h1, pal.c); across(b, F, len, W(len) * 1.05, top(len) / 2, top(len) / 2 - low(len), M.paper + QUIET, pal.a);
    return { path, gate: G, enter: { h: h0 }, sheets, sight: 46 * Math.max(1, end * 0.8), back: 6, shadow: 8, inside: true, key: [0.35, 0.80, -0.30], dim: 0.35, fog: 0.9, motes: [0] };
  },

  wood(b, stay, pal) { return forest(b, stay, pal, false); },
  dark(b, stay, pal) { return forest(b, stay, pal, true); },

  // A table laid for more than can be counted, seen from between the cups.
  tea(b, stay, pal) {
    const { R, span, pick } = b, L = clamp(stay.sec * lerp(1.6, 5.0, stay.loud), 28, 150), h = 1.9, path = wander(L, R, { step: 8, wide: 2.0, y: (u) => 1.15 + 1.5 * Math.sin(u * Math.PI) ** 2, gate: stay.gate, h, inv: false }), end = path.S.at(-1).p[2], W = 7.5, free = (p, r) => path.near(p) > r, twin = stay.strange > 0.42 || stay.inv, H = 15;
    const sheets = [sheet(36, Math.ceil((L + 40) / 1.1), (u, v) => { const x = (u * 2 - 1) * (W + 2.6), z = 12 - v * (L + 40), e = Math.max(0, Math.abs(x) - W); return { p: [Math.sign(x) * Math.min(Math.abs(x), W + 0.25 * e), -(e ** 1.4) * 1.5 + 0.05 * Math.sin(x * 1.1 + z * 0.5) * Math.sin(z * 0.7), z], u: [x, z] }; }, M.cloth, WHITE, { par: 1 })];
    if (twin) sheets.push(sheet(30, Math.ceil((L + 40) / 1.4), (u, v) => { const x = (u * 2 - 1) * (W + 2), z = 12 - v * (L + 40), e = Math.max(0, Math.abs(x) - W); return { p: [Math.sign(x) * Math.min(Math.abs(x), W + 0.25 * e), H + e ** 1.4, z], u: [x, z] }; }, M.cloth + QUIET, WHITE, { par: 1 }));
    const lay = (x, z, up) => { // one place at the table: some of it stacked, some tipped over
      const s = -z, y = up ? H : 0, B0 = up ? turn(upright(R), 0, Math.PI) : upright(R), Y = B0[1], base = [x, y, z], q = R(), at = (k) => plus(base, Y, k), o = { act: LOOSE, amt: span(0.5, 1.1) };
      if (q < 0.40) { const c = span(0.6, 0.95); b.put('saucer', s, base, B0, c, M.china, WHITE, o); if (R() < 0.75) { b.put('cup', s, at(0.09), turn(B0, 1, R() * 6), c * 0.86, M.china, WHITE, { ...o, amt: o.amt * 1.5, ph: R() }); } else b.put('cup', s, plus(at(0.75 * c), B0[0], 0.5), turn(B0, 2, 1.7), c * 0.86, M.china, WHITE, o); if (R() < 0.6) b.put('spoon', s, plus(at(0.28), B0[0], -c), B0, c * 0.7, M.metal, GOLD, o); }
      else if (q < 0.60) { const c = span(1.0, 1.7); b.put('pot', s, base, B0, c, M.china, WHITE, { ...o, g: Math.floor(R() * 4) }); }
      else if (q < 0.70) { const c = span(0.9, 1.4); b.put('cake', s, base, B0, c, M.china, pal.c, { ...o, act: BLOOM, amt: 0.12 }); }
      else if (q < 0.80) { b.put('candelabra', s, base, B0, 5, M.metal, GOLD); for (let i = 0; i < 5; i++) { const a = (i / 4) * TAU, r = i < 4 ? 1.4 : 0, f = plus(plus(at(i < 4 ? 4.2 : 5), B0[0], r * Math.cos(a)), B0[2], r * Math.sin(a)); b.put('flame', s, f, B0, [0.9, 0.62, 0.9], M.glow + QUIET, [1, 0.55, 0.18], { glow: 5, act: BLOOM, amt: 0.5, ph: 0.4 }); } b.lamp(at(5), [1, 0.58, 0.25], 9, 1.4, 4); }
      else if (q < 0.90) { let y1 = 0; const m = Math.floor(span(3, 8)), c = span(0.6, 0.8); for (let i = 0; i < m; i++) { const lean = 0.10 * Math.sin(i * 1.3 + x), at1 = plus(at(y1), B0[0], lean * i * 0.6); b.put('saucer', s, at1, turn(B0, 2, lean * 0.6), c, M.china, WHITE, { ...o, amt: 0.10 * (i + 1), ph: 0.5 }); b.put('cup', s, plus(at1, Y, 0.09), turn(turn(B0, 1, i * 2.1), 2, lean), c * 0.82, M.china, WHITE, { ...o, amt: 0.10 * (i + 1.5), ph: 0.5 }); y1 += 0.98 * c; } }
      else { const c = span(0.9, 1.5); b.put(pick(['bottle', 'bottle', 'knight', 'pawn']), s, base, B0, c * 1.7, R() < 0.6 ? M.china : M.lacquer, IVORY, o); }
    };
    for (let z = 4; z > end - 8; z -= 1.75) for (let x = -W + 0.9; x < W; x += 2.15) { const px = x + span(-0.5, 0.5), pz = z + span(-0.5, 0.5); if (R() < 0.82 && free([px, 1.2, pz], 1.95)) lay(px, pz, false); if (twin && R() < 0.4) lay(px, pz, true); }
    for (let z = -4; z > end + 3; z -= lerp(4.2, 2.0, stay.strange)) { // what has left the table
      const x = span(-W, W), y = span(2.8, 9), p = [x, y, z]; if (!free(p, 2.4)) continue; const q = R(), g = Math.floor(R() * 4);
      if (q < 0.42) { const c = span(0.8, 1.5), d = R() < 0.5 ? 1 : -1, tip = 0.95, B = turn(upright(R), 2, -d * tip); b.put('pot', -z, p, B, c, M.china, WHITE, { act: 0 }); const sp = plus(plus(p, B[0], 1.92 * c), B[1], 1.66 * c), to = twin && R() < 0.5 ? H : 0, l = Math.abs(to - sp[1]); if (d > 0) b.put('tube', -z, [sp[0], (sp[1] + to) / 2, sp[2]], WORLD, [0.12 * c, l / 2, 0.12 * c], M.tea, pal.tea, { par: 1, act: POUR, amt: to > 1 ? -1 : 1 }); if (d > 0) b.put('ball', -z, [sp[0], to, sp[2]], WORLD, [1.7 * c, 0.05, 1.5 * c], M.tea, pal.tea, { act: BLOOM, amt: 0.25 }); }
      else thing(b, pick(['cup', 'cup', 'saucer', 'spoon', 'clock', 'card']), -z, p, anyhow(R), span(3, 5), { act: DRIFT, amt: 0.6, g });
    }
    for (let z = 2; z > end - 12; z -= 7.5) for (const g of [-1, 1]) { // the chairs, and the garden beyond them
      const o = R(), B = turn(WORLD, 1, g > 0 ? -Math.PI / 2 : Math.PI / 2), over = o < 0.3 + 0.4 * stay.strange, p = over ? [g * span(12, 17), span(1, 9), z] : [g * 12.5, -9.5, z]; b.put('chair', -z, p, over ? anyhow(R) : turn(B, 1, span(-0.2, 0.2)), 16, M.wood, WOOD, { act: over ? DRIFT : LOOSE, amt: over ? 0.35 : 0.9, g: Math.floor(R() * 4) });
      if (R() < 0.8) b.put(pick(['tree0', 'tree1', 'tree2']), -z, [g * span(24, 38), -12, z + span(-3, 3)], upright(R), span(30, 46), M.rough, BARK, { act: SWAY, amt: 0.8 }); for (let k = 0; k < 2; k++) { const x = g * span(20, 34), y = span(9, 21), zz = z + span(-4, 4); b.put('ball', -z, [x, y, zz], WORLD, 0.42, M.glow + QUIET, pal.lamp, { glow: 5, act: BLOOM, amt: 0.6 }); }
    }
    const F = path.at(path.len); return { path, gate: gate(b, stay.gate, F, path.len, h, pal.c), enter: { h }, sheets, sight: 62, back: 16, shadow: 15, fog: 0.75, motes: [2, 1], looks: [{ s: L * 0.5, w: L * 0.2, p: [span(-4, 4), 7, -L * 0.62] }], floor: -12 };
  },

  // Hedges, and flowers that have outgrown them.
  garden(b, stay, pal) {
    const { R, span, pick } = b, L = clamp(stay.sec * lerp(1.4, 4.2, stay.loud), 28, 130), small = stay.law < 0.5, sz = small ? 0.5 : 1, h = 2.2 * sz, path = wander(L, R, { step: 9, wide: 4.5, y: (u) => 1.15 * sz + 1.2 * Math.sin(u * Math.PI) ** 2, gate: stay.gate, h, inv: false }), end = path.S.at(-1).p[2], lie = (x, z) => 0.18 * Math.sin(x * 0.21 + 1) * Math.sin(z * 0.17) + 0.02 * Math.max(0, Math.abs(x) - 14);
    const sheets = [sheet(56, Math.ceil((L + 60) / 1.6), (u, v) => { const x = (u * 2 - 1) * 46, z = 18 - v * (L + 60); return { p: [x, lie(x, z), z], u: [x, z] }; }, M.soil, pal.leaf, { par: 2 })];
    for (let s = -4; s < path.len + 6; s += 2.1) { const F = path.at(s), k = Math.floor((s + 4) / 2.1); if (s > path.len - 2 && (stay.gate === 'hole' || stay.gate === 'cup')) break;
      for (const g of [-1, 1]) { const gap = Math.sin(k * 0.55 + g * 2 + stay.seed) > 0.72, wide = 3.6 + 0.9 * Math.sin(k * 0.31 + g), tall = (1.5 + 0.9 * Math.sin(k * 0.23 + g + stay.seed)) * (small ? 1.3 : 1), f = unit([F.t[0], 0, F.t[2]]), B = [f, [0, 1, 0], unit([-f[2], 0, f[0]])], c = [F.p[0] - f[2] * g * wide, 0, F.p[2] + f[0] * g * wide]; if (gap) { if (k % 3 === 0) topiary(b, s, [c[0], 0, c[2]], pal, stay); continue; }
        b.put('hedge', s, [c[0], tall * 0.98, c[2]], B, [1.12, tall, 0.62], M.leaf, pal.leaf, { par: 1, act: SWAY, amt: 0.10 }); if (R() < 0.25) b.put('ball', s, [c[0], tall * 2 + 0.34, c[2]], WORLD, 0.5, M.leaf, pal.leaf, { par2: 1, act: BLOOM, amt: 0.12 }); for (let e = 0; e < 3; e++) b.put(R() < 0.7 ? 'rose' : 'daisy', s, plus(plus([c[0], span(0.3, 1.9) * tall, c[2]], B[2], -g * 0.72), f, span(-1, 1)), facing(plus(B[2].map((x) => -g * x), [0, 1, 0], 0.4)).map((_, i, q) => [q[0], q[2], q[1]][i]), span(0.12, 0.24), M.petal, pal.rose, { act: BLOOM, amt: 0.35, g: Math.floor(R() * 4) }); }
      if (k % 7 === 3) for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI, f = unit([F.t[0], 0, F.t[2]]), n = [-f[2], 0, f[0]], p = plus(plus([F.p[0], 0, F.p[2]], n, 2.7 * Math.cos(a)), [0, 1, 0], 2.1 + 2.5 * Math.sin(a)); b.put('ball', s, p, WORLD, 0.62, M.leaf, pal.leaf, { par2: 1 }); if (i % 2) b.put('rose', s, plus(p, unit(sub(F.p, p)), 0.55), facing(unit(sub(F.p, p))).map((_, i, q) => [q[0], q[2], q[1]][i]), 0.3, M.petal, pal.rose, { act: BLOOM, amt: 0.4, g: i % 4 }); } } // an arch of hedge
    for (let z = 2; z > end - 26; z -= 1.15) { const x = (R() < 0.5 ? -1 : 1) * (4.6 + 15 * R() ** 1.4) + path.at(clamp(-z, 0, path.len)).p[0], ta = span(3.2, 8.5), p = [x, lie(x, z), z]; if (path.near([x, 1.2, z]) < 3) continue; flower(b, -z, p, ta, pal, pick(['rose', 'rose', 'lily', 'daisy'])); }
    for (let i = 0; i < L * 1.3; i++) { const z = span(6, end - 12), x = path.at(clamp(-z, 0, path.len)).p[0] + span(-3, 3); b.put('grass', -z, [x, lie(x, z), z], upright(R), span(0.12, 0.34), M.leaf + QUIET, pal.leaf, { act: SWAY, amt: 0.06 }); }
    for (let i = 0; i < 6 + 16 * stay.strange; i++) { const s = span(8, path.len - 4), F = path.at(s), p = plus(plus(F.p, F.r, span(-3, 3)), F.u, span(0.8, 4)); if (path.near(p) > 0.95) thing(b, pick(['card', 'card', 'key', 'cup', 'clock', 'book']), s, p, anyhow(R), 1.1 * sz + 0.2, { act: DRIFT, amt: 0.6, g: i % 4 }); }
    for (let i = 0; i < 16; i++) b.put(pick(['tree0', 'tree1', 'tree2']), -end * (i / 16), [(i % 2 ? 1 : -1) * span(24, 40), 0.3, end * (i / 16)], upright(R), span(13, 22), M.rough, BARK, { act: SWAY, amt: 0.4 });
    if (stay.gate !== 'hole' && stay.gate !== 'cup') { const F = path.at(path.len); for (let i = -5; i <= 5; i++) b.put('hedge', path.len, [F.p[0] + i * 1.9 - (Math.abs(i) < 1 ? 0 : 0), 2.3, F.p[2] - 0.8], WORLD, [1.05, 2.3, 0.6], M.leaf, pal.leaf, { par: 1 }); }
    return { path, gate: gate(b, stay.gate, path.at(path.len), path.len, h, pal.c), enter: { h }, sheets, sight: 74, back: 12, shadow: 13, fog: 0.8, motes: [1, 1], floor: 0 };
  },

  // A chessboard with nothing under it.
  board(b, stay, pal) {
    const { R, span, pick } = b, L = clamp(stay.sec * lerp(2.2, 6.5, stay.loud), 40, 190), q = 4, h = 2.6, path = wander(L, R, { step: 12, wide: 5.5, y: (u) => 1.7 + 4.2 * Math.sin(u * Math.PI) ** 2 * (0.4 + 0.6 * stay.strange), gate: stay.gate, h }), end = path.S.at(-1).p[2], N = 6, rows = Math.ceil((14 - end + 26) / q), DARK = [0.02, 0.017, 0.022], men = ['pawn', 'pawn', 'pawn', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'], TALL = { pawn: 3.2, knight: 4.6, bishop: 5.4, rook: 4.4, queen: 6.6, king: 7.4 };
    const under = 40;
    for (let j = 0; j < rows; j++) for (let i = -N; i <= N; i++) {
      const x = i * q, z = 12 - j * q, edge = Math.max(0, Math.abs(i) - 3.2) / 3, lost = R() < 0.05 + 0.75 * edge ** 1.5 + 0.10 * stay.strange && Math.abs(i) > 1, white = (i + j + 60) % 2 === 0, col = white ? IVORY : DARK, near = path.near([x, 1.7, z]);
      if (lost) { if (R() < 0.4) b.put('box', -z, [x + span(-2, 2), -span(4, 16), z], anyhow(R), [q * 0.49, 0.35, q * 0.49], M.lacquer, col, { par: 0.06, act: DRIFT, amt: 0.4, g: (i + j + 60) % 2 }); continue; }
      b.put('box', -z, [x, -0.45, z], WORLD, [q * 0.496, 0.45, q * 0.496], M.lacquer, col, { par: 0.05, act: TILE, amt: 0.8, g: 4, par2: white ? 0 : 1 });
      if (near > 3.0 && R() < 0.30) { const m = pick(men), t = TALL[m] * span(0.9, 1.1), side = z / end > R() ? IVORY : DARK, fall = R() < 0.10 + 0.15 * stay.strange; b.put(m, -z, fall ? [x, 0.22 * t, z] : [x, 0, z], fall ? turn(upright(R), 2, 1.42) : turn(WORLD, 1, side === IVORY ? Math.PI / 2 : -Math.PI / 2), t, M.lacquer, side, fall ? { act: LOOSE, amt: 0.7 } : { act: SLIDE, amt: q, g: Math.floor(R() * 4), ph: Math.floor(R() * 4) / 4 + 0.1, par2: 0.8 }); }
    }
    if (stay.strange > 0.38 || stay.inv) for (let j = 0; j < rows; j++) for (let i = -4; i <= 4; i++) { if (R() < 0.25 + 0.1 * Math.abs(i)) continue; const x = i * q, z = 12 - j * q, y = 27, white = (i + j + 60) % 2 === 0; b.put('box', -z, [x, y, z], WORLD, [q * 0.49, 0.4, q * 0.49], M.lacquer + QUIET, white ? IVORY : DARK, { par: 0.05 }); if (R() < 0.2) { const m = pick(men); b.put(m, -z, [x, y - 0.4, z], turn(turn(WORLD, 0, Math.PI), 1, R() * 6), TALL[m], M.lacquer + QUIET, R() < 0.5 ? IVORY : DARK, { act: SLIDE, amt: q, g: Math.floor(R() * 4), ph: 0.1, par2: 0.8 }); } } // and another, overhead, where they are playing the other way up
    for (let i = 0; i < 10 + 20 * stay.strange; i++) { const z = span(-6, end), x = span(-24, 24), y = span(5, 18), p = [x, y, z]; if (path.near(p) < 4) continue; const m = pick(men); b.put(m, -z, p, anyhow(R), TALL[m] * 0.8, M.lacquer, R() < 0.5 ? IVORY : DARK, { act: DRIFT, amt: 0.5, g: i % 4 }); }
    return { path, gate: gate(b, stay.gate, path.at(path.len), path.len, h, pal.c), enter: { h }, sight: 92, back: 14, shadow: 26, fog: 0.55, motes: [0, 3], under, lone: true, floor: 0 };
  },

  // A cathedral built of a pack of cards, by nobody, and never for long.
  cards(b, stay, pal) {
    const { R, span, pick } = b, L = clamp(stay.sec * lerp(2.2, 6.0, stay.loud), 36, 170), h = 2.5, path = wander(L, R, { step: 11, wide: 2.4, y: (u) => 1.4 + 2.6 * Math.sin(u * Math.PI) ** 2, gate: stay.gate, h }), end = path.S.at(-1).p[2], c = 1.75, w = 1.22, lean = 0.30, col = RED;
    const card = (s, p, B, o = {}) => b.put('card', s, p, B, [w, c, 1.6], M.card, col, { act: BUILD, amt: span(3, 9), g: Math.floor(R() * 4), par: span(-0.05, 0.05), ...o });
    const hut = (s, p, B) => { for (const g of [-1, 1]) card(s, plus(p, B[2], g * c * Math.sin(lean)), turn(B, 0, -g * lean)); }; // two cards leaning on each other
    const sheets = [sheet(8, Math.ceil((L + 60) / 5), (u, v) => { const x = (u * 2 - 1) * 60, z = 24 - v * (L + 70); return { p: [x, 0, z], u: [x, z] }; }, M.felt, pal.felt)], stepZ = 2 * c * Math.sin(lean) * 2, hy = 2 * c * Math.cos(lean);
    let row = 0; for (let z = 8; z > end - 14; z -= stepZ, row++) {
      const s = -z, bay = row % 8 === 0; for (const g of [-1, 1]) { const X = g * (6.2 + 1.2 * Math.sin(row * 0.21 + g)), tiers = Math.round(3 + 1.6 * Math.sin(row * 0.33 + stay.seed)); for (let t = 0; t < tiers; t++) { hut(s, [X + g * t * 0.12, hy * (t + 0.5) + t * 0.05, z + (t % 2 ? stepZ / 2 : 0)], WORLD); if (row % 1 === 0) card(s, [X + g * t * 0.12, hy * (t + 1) + t * 0.05 + 0.02, z], turn(WORLD, 0, Math.PI / 2)); } if (R() < 0.6) hut(s, [X + g * 4.5, hy * 0.5, z], WORLD); }
      if (bay) for (let i = 0; i < 11; i++) { const a = (i / 10) * Math.PI, r = 6.4; card(s, [r * Math.cos(a), 5.2 + r * Math.sin(a) * 1.15, z], turn(turn(WORLD, 1, 0), 2, a - Math.PI / 2 + Math.PI / 2 * 0), { amt: 7 }); } // the ribs of the vault
    }
    for (let i = 0; i < L * lerp(0.4, 1.1, stay.strange); i++) { const s = span(4, path.len - 3), F = path.at(s), p = plus(plus(F.p, F.r, span(-4.5, 4.5)), F.u, span(-0.8, 5)); if (path.near(p) > 1.5 && p[1] > 0.5) b.put('card', s, p, anyhow(R), [w * 0.7, c * 0.7, 1], M.card, col, { act: DRIFT, amt: 1, g: i % 4, par: span(-0.25, 0.25) }); }
    for (let z = -8; z > end; z -= 15) for (const g of [-1, 1]) { const m = pick(['king', 'queen', 'knight', 'bishop']); if (R() < 0.6) b.put(m, -z, [g * 3.9, 0, z], turn(WORLD, 1, g * 1.5), 4.4, M.lacquer, RED, { act: LOOSE, amt: 0.6 }); }
    return { path, gate: gate(b, stay.gate, path.at(path.len), path.len, h, pal.c), enter: { h }, sheets, sight: 66, back: 14, shadow: 17, fog: 0.8, motes: [3, 3], floor: 0 };
  },

  // Stairs that are somebody else's floor.
  stairs(b, stay, pal) {
    const { R, span, pick } = b, L = clamp(stay.sec * lerp(1.7, 4.8, stay.loud), 34, 140), h = 2.3, stone = pal.stone, eye = 1.25, P = [], U = [], legs = Math.max(4, Math.round(L / 11)); let p = [0, 0, 0], f = [0, 0, -1], u = [0, 1, 0]; const boxes = [];
    // the way: a landing, a flight, a landing where it turns, and sometimes what was the wall is the floor
    const stand = (q) => { P.push(q); U.push(u); }; stand(p); for (let i = 0; i < legs; i++) {
      const rise = i === 0 || i === legs - 1 ? 0 : pick([1, -1, 1, 0]), run = 7.4, r = cross(f, u), mid = plus(p, f, 1.6), foot = plus(mid, f, run), top = plus(foot, u, rise * 3.6), on = plus(top, f, 1.6), s = i * 10.6; boxes.push({ s, p, mid, foot: top, on, f, u, r, rise, run });
      if (rise) { stand(plus(mid, u, rise * 0.1)); stand(plus(plus(mid, f, run * 0.5), u, rise * 1.8)); stand(plus(top, u, -rise * 0.1)); } else stand(plus(p, f, 5.3)); p = on; stand(p); if (i >= legs - 2) continue;
      const turnTo = R(), g = R() < 0.5 ? 1 : -1; if (turnTo < 0.35 + 0.35 * stay.strange && i > 0) { const nu = r.map((x) => x * -g); u = nu; } else if (turnTo < 0.9) f = r.map((x) => x * g); p = plus(p, f, 0.0);
    }
    const path = pathOf(P.filter((q, i) => !i || Math.hypot(...sub(q, P[i - 1])) > 0.4), U.filter((_, i) => !i || Math.hypot(...sub(P[i], P[i - 1])) > 0.4), [0, 0, -1], f);
    const flight = (s, a, F, V, S, rise, run, wide, quiet = 0, k = 1) => { const n = 11, dir = rise > 0 ? 1 : -1; for (let i = 0; i < n; i++) { const c = plus(plus(a, F, ((i + 0.5) / n) * run), V, ((dir * (i + 0.5)) / n) * Math.abs(rise) - 0.42 * k); b.put('box', s, c, [S, V, F], [wide, 0.42 * k, (run / n) * 0.5], M.rough + quiet, stone, { par: 0.03 * k, act: TILE, amt: 0.14, g: 4 }); if (i % 3 === 1) for (const g of [-1, 1]) b.put('tube', s, plus(plus(c, S, g * wide * 0.94), V, 0.9 * k), [S, V, F], [0.045 * k, 0.5 * k, 0.045 * k], M.metal + quiet, [0.25, 0.2, 0.13], { par: 0.8 }); } const m = Math.hypot(run, rise) / 2, d = unit(plus(F.map((x) => x * run), V, rise)), c = plus(plus(a, F, run / 2), V, rise / 2 + 0.98 * k); for (const g of [-1, 1]) b.put('box', s, plus(c, S, g * wide * 0.94), [S, cross(d, S), d], [0.06 * k, 0.045 * k, m], M.wood + quiet, WOOD, { par: 0.02 * k }); };
    const down = (q, V) => plus(q, V, -eye), opening = (s, q, F, V, S, k = 1, quiet = 0) => { for (const g of [-1, 1]) { b.put('box', s, plus(plus(q, S, g * 1.55 * k), V, 1.3 * k), [S, V, F], [0.22 * k, 1.3 * k, 0.3 * k], M.rough + quiet, stone, { par: 0.04 }); } b.put('arch', s, plus(plus(q, V, 2.1 * k), F, 0), [S, V, F], [1.36 * k, 1.05 * k, 1.5 * k], M.rough + quiet, stone); };
    for (const o of boxes) { b.put('box', o.s, plus(down(o.p, o.u), o.u, -0.42), [o.r, o.u, o.f], [2.0, 0.42, 2.0], M.rough, stone, { par: 0.05 }); if (o.rise) flight(o.s, down(o.mid, o.u), o.f, o.u, o.r, o.rise * 3.6, o.run, 1.35); else b.put('box', o.s, plus(plus(down(o.p, o.u), o.f, 5.3), o.u, -0.42), [o.r, o.u, o.f], [1.6, 0.42, 5.3], M.rough, stone, { par: 0.05 }); if (R() < 0.7) opening(o.s, down(plus(o.mid, o.f, -0.4), o.u), o.f, o.u, o.r); }
    // everybody else's
    const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], mid = path.at(path.len / 2).p, S = path.S; let made = 0;
    for (let i = 0; i < 420 && made < 60 + 40 * stay.strange; i++) { const q0 = S[Math.floor(R() * S.length)], F = pick(AX), V = pick(AX); if (Math.abs(dot(F, V)) > 0.5) continue; const c = plus(q0.p, unit([R() - 0.5, R() - 0.5, R() - 0.5]), span(8, 30)), k = span(0.9, 2.1), N = cross(F, V), e = plus(plus(c, F, 8 * k), V, 4 * k); if (path.near(c) < 5.5 * k || path.near(e) < 5.5 * k || path.near(plus(c, sub(e, c), 0.5)) < 5 * k) continue; made++;
      flight(q0.s, c, F, V, N, 4 * k, 7.4 * k, 1.3 * k, made % 3 ? 0 : QUIET, k); for (const [q, z] of [[plus(c, F, -1.6 * k), 0], [plus(e, F, 1.0 * k), 1]]) { b.put('box', q0.s, plus(q, V, -0.42 * k), [N, V, F], [2 * k, 0.42 * k, 1.8 * k], M.rough, stone, { par: 0.05 }); if (R() < 0.75) opening(q0.s, q, F, V, N, k); if (z && R() < 0.6) { const d = plus(plus(q, V, 1.1 * k), F, 1.2 * k), B = [N, V, F.map((x) => -x)]; b.put('box', q0.s, d, B, [0.62 * k, 1.1 * k, 0.05], M.beyond, pal.b, { glow: 1.6, g: made % 4 }); b.put('box', q0.s, plus(d, B[2], 0.08 * k), B, [0.62 * k, 1.1 * k, 0.04 * k], M.panel, pal.c, { par: 0.01, act: HINGE, amt: 1.7, g: made % 4 }); } if (R() < 0.35) { const l = plus(plus(q, V, 1.9 * k), N, 1.3 * k); b.put('ball', q0.s, l, WORLD, 0.17 * k, M.glow, pal.lamp, { glow: 6, act: BLOOM, amt: 0.5 }); b.lamp(l, pal.lamp, 9 * k, 0.3, made % 12); } if (R() < 0.25) thing(b, pick(['chair', 'knight', 'pawn', 'candelabra']), q0.s, plus(q, N, -0.9 * k), [N, V, F], 1.5 * k, { act: LOOSE, amt: 0.6 }); } }
    for (let i = 0; i < 26; i++) { const q0 = S[Math.floor(R() * S.length)], p1 = plus(q0.p, unit([R() - 0.5, R() - 0.5, R() - 0.5]), span(3, 9)); if (path.near(p1) > 2.6) thing(b, pick(THINGS), q0.s, p1, anyhow(R), span(1.2, 2.2), { act: DRIFT, amt: 0.6, g: i % 4 }); }
    const F = path.at(path.len); b.put('box', path.len, plus(plus(F.p, F.u, -eye - 0.42), F.t, -1.2), [F.r, F.u, F.t], [2.6, 0.42, 3], M.rough, stone, { par: 0.05 }); across(b, F, path.len, 3.4, 3.4, 3.4 - eye, M.rough, stone, 0.3);
    const g = stay.gate === 'hole' || stay.gate === 'cup' ? 'door' : stay.gate; return { path, gate: gate(b, g, F, path.len, h, pal.c), enter: { h }, sight: 70, back: 40, shadow: 22, fog: 0.75, motes: [0, 3], mid, lone: true };
  },

  // A gallery of looking-glasses. What is in them is a gallery too.
  glass(b, stay, pal) {
    const { R, span, pick } = b, L = clamp(stay.sec * lerp(1.4, 4.2, stay.loud), 24, 120), h = 2.4, W = 3.1, H = 5.6, path = pathOf([0, 1, 2, 3, 4].map((i) => [i === 0 || i === 4 ? 0 : [0.5, -0.7, 0.4][i - 1], 1.2 + (i === 2 ? 0.5 : 0), -(i * L) / 4]), [[0, 1, 0]], [0, 0, -1], [0, 0, -1]), len = path.len, run = (p, mat, col, o, n = 2) => sheet(n, Math.ceil(L / 1.2) + 4, (u, v) => { const z = 4 - v * (L + 5); return p(u, z); }, mat, col, o);
    const sheets = [run((u, z) => ({ p: [(u * 2 - 1) * W, 0, z], u: [(u * 2 - 1) * W, z] }), M.check, WHITE, { par: 1, par2: 0.9 }, 6), run((u, z) => ({ p: [-W, u * H, z], u: [u, z] }), M.paper, pal.a, { par: 1 }), run((u, z) => ({ p: [W + 0.06, u * H, z], u: [u, z] }), M.paper, pal.a, { par: 1 }), run((u, z) => ({ p: [W * Math.cos(u * Math.PI), H + 1.5 * Math.sin(u * Math.PI), z], u: [u, z] }), M.plain, [0.17, 0.15, 0.14], {}, 16)];
    for (let z = 1, k = 0; z > -L - 2; z -= 3.1, k++) { const s = -z, w = span(0.85, 1.25), t = span(1.5, 2.2), N = [-1, 0, 0], B = facing(N), c = [W, t + 0.35, z]; const tilt = turn(B, 2, 0); if (k % 5 === 4) b.put('oval', s, c, tilt, [w, t, 0.9], M.metal, GOLD); else b.put('frame', s, c, tilt, [w, t, 0.9], M.metal, GOLD); b.put('box', s, [W + 0.0, t + 0.35, z], tilt, [w * (k % 5 === 4 ? 0.98 : 1), t, 0.02], M.mirror + QUIET, [0.9, 0.93, 0.92], { par2: k % 5 === 4 ? 1 : 0, g: k % 4 });
      b.put('box', s, [W * 0.99, H / 2, z - 1.55], WORLD, [0.10, H / 2, 0.14], M.wood, WOOD, { par: 0.02 }); b.put('box', s, [-W * 0.99, H / 2, z - 1.55], WORLD, [0.10, H / 2, 0.14], M.wood, WOOD, { par: 0.02 }); for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; b.put('box', s, [W * Math.cos(a), H + 1.5 * Math.sin(a), z - 1.55], turn(WORLD, 2, Math.atan2(1.5 * Math.cos(a), -W * Math.sin(a))), [0.88, 0.07, 0.13], M.wood, WOOD, { par: 0.02 }); }
      const q = R(), e = [-W + 0.12, span(1.6, 3.4), z], BL = facing([1, 0, 0]); if (q < 0.65) { const r = span(0.55, 1.25); thing(b, 'clock', s, e, BL, r / 0.42, { act: FLIP, g: k % 4, amt: 0 }); b.put('bob', s, plus(e, [0, -1, 0], r * 0.9), BL, r * 0.9, M.metal, GOLD, { act: SWING, amt: 1.6, g: k % 4 }); } else { b.put('frame', s, e, BL, [0.8, 1.1, 0.7], M.metal, GOLD); b.put('box', s, e, BL, [0.8, 1.1, 0.01], M.beyond, pal.b, { glow: 1.1, g: k % 4 }); }
      if (k % 2 === 0) { const l = [-W + 0.35, 2.7, z - 1.55]; b.put('ball', s, l, WORLD, 0.11, M.glow + QUIET, pal.lamp, { glow: 7, act: BLOOM, amt: 0.6, ph: (k * 0.29) % 1 }); b.lamp(l, pal.lamp, 5, 0.2, Math.floor(((k * 0.29) % 1) * 12)); } }
    for (let i = 0; i < L * lerp(0.35, 0.9, stay.strange); i++) { const s = span(4, len - 3), F = path.at(s), p = [span(-W + 0.7, W - 0.7), span(0.8, H), F.p[2]]; if (path.near(p) < 0.95) continue; const m = pick(['clock', 'clock', 'cup', 'key', 'chair', 'card', 'book']); thing(b, m, s, p, m === 'clock' ? turn(turn(WORLD, 1, span(-0.9, 0.9)), 0, span(-0.5, 0.5)) : anyhow(R), span(0.9, 1.5), { act: DRIFT, amt: 0.45, g: i % 4, ...(m === 'clock' ? { par: span(0.2, 0.9) } : {}) }); } // the clocks out in the air have gone soft
    const F = path.at(len), g = ['hole', 'cup'].includes(stay.gate) ? 'mirror' : stay.gate; across(b, F, len, W, H / 2 + 0.8, H / 2 + 0.8 - 1.2, M.paper + QUIET, pal.a);
    return { path, gate: gate(b, g, F, len, h, pal.c), enter: { h }, sheets, sight: 48, back: 6, shadow: 9, inside: true, dim: 0.5, key: [-0.55, 0.62, 0.1], fog: 0.9, motes: [0], mirror: { p: [W - 0.02, 0, 0], n: [-1, 0, 0] } };
  },
};

function flower(b, s, p, tall, pal, kind) {
  const { R, span } = b, ph = R(), amt = tall * 0.16, z = kind === 'lily' ? span(0.7, 1.15) : span(0.75, 1.5), B = turn(turn(WORLD, 1, R() * TAU), 0, span(0.35, 1.0)); b.put('stalk', s, p, turn(WORLD, 1, R() * TAU), [tall * 0.75, tall, tall * 0.75], M.leaf + QUIET, pal.leaf, { act: SWAY, amt, ph, par: 0 });
  b.put(kind, s, plus(p, [0, 1, 0], tall), B, z * (tall / 6 + 0.35), M.petal, kind === 'daisy' ? WHITE : kind === 'lily' ? pal.lily : pal.rose, { act: BLOOM, amt: 0.35, g: Math.floor(R() * 4), ph, par2: amt });
}
function topiary(b, s, p, pal, stay) { const { R } = b, q = R(), o = { par2: 1, act: BLOOM, amt: 0.08 }; b.put('tube', s, plus(p, [0, 1, 0], 0.5), WORLD, [0.1, 0.6, 0.1], M.rough, BARK, { par: 0.8 }); if (q < 0.35) for (const [y, r] of [[1.4, 0.8], [2.7, 0.58], [3.6, 0.38]]) b.put('ball', s, plus(p, [0, 1, 0], y), WORLD, r, M.leaf, pal.leaf, o); else if (q < 0.7) b.put('tube', s, plus(p, [0, 1, 0], 2.7), WORLD, [0.95, 1.9, 0.95], M.leaf, pal.leaf, { par: 0.06, par2: 1 }); else b.put(q < 0.85 ? 'rook' : 'pawn', s, p, WORLD, [4.2, 4.2 + stay.strange * 2, 4.2], M.leaf, pal.leaf, { par2: 1 }); }

function forest(b, stay, pal, dark) {
  const { R, span, pick } = b, L = clamp(stay.sec * lerp(1.3, 4.6, stay.loud), 28, 140), small = !dark && stay.law < 0.7, h = small ? 1.3 : 2.3, f = [R() * 9, R() * 9], lie = (x, z) => 0.9 * Math.sin(x * 0.13 + f[0]) * Math.sin(z * 0.11 + f[1]) + 0.35 * Math.sin(x * 0.41 + z * 0.23), P = wander(L, R, { step: 9, wide: 4.5, gate: stay.gate, h, floor: (x, z) => lie(x, z) - 0.05, y: () => 0 });
  // the way keeps its height over the ground, so it is laid again on it
  const pts = P.S.filter((_, i) => i % 24 === 0).map((o) => o.p), level = pts.map((p, i) => (stay.gate === 'hole' || stay.gate === 'cup') && i > pts.length - 4 ? p : [p[0], lie(p[0], p[2]) + h / 2 + (dark ? 0.25 : 0.1), p[2]]), down = stay.gate === 'hole' || stay.gate === 'cup', path = pathOf(level, level.map((_, i) => (down && i === level.length - 1 ? [0, 0, -1] : down && i === level.length - 2 ? [0, 0.2, -1] : [0, 1, 0])), [0, 0, -1], down ? [0, -1, 0] : [0, 0, -1]), end = path.S.at(-1).p[2];
  const mid = (z) => path.at(clamp(-z, 0, path.len)).p[0], ground = sheet(64, Math.ceil((L + 60) / 1.15), (u, v) => { const x = (u * 2 - 1) ** 3 * 14 + (u * 2 - 1) * 32, z = 16 - v * (L + 60); return { p: [x, lie(x, z), z], u: [x, z] }; }, M.soil, dark ? [0.055, 0.050, 0.045] : pal.moss, { par: 3 }), free = (x, z, r) => path.near([x, lie(x, z) + h / 2, z]) > r;
  const grow = (n, a, c, r, f1) => { for (let i = 0; i < n; i++) { const z = span(8, end - 24), x = mid(z) + (R() < 0.5 ? -1 : 1) * (a + (c - a) * R() ** 1.5); if (free(x, z, r)) f1(x, lie(x, z), z, -z); } };
  if (!dark) {
    grow(L * 0.75, 2.0, 18, 1.9, (x, y, z, s) => { const t = 2.4 + 8 * R() ** 1.6, bell = R() < 0.35, ph = R(), g = Math.floor(R() * 4), B = turn(turn(WORLD, 1, R() * TAU), 0, span(-0.12, 0.12)), hue = pick([pal.capA, pal.capA, pal.capB]); b.put(bell ? 'bell' : 'shroom', s, [x, y - 0.1, z], B, [t * (bell ? 0.95 : 0.85), t, t * (bell ? 0.95 : 0.85)], M.cap, hue, { act: SWAY, amt: 0.05 * t, g, ph, glow: 1 }); if (t > 5) b.lamp([x, y + t * 0.62, z], pal.lamp, 2.2 * t, 0.8, Math.floor(ph * 12)); for (let k = 0; k < 3; k++) { const a = R() * TAU, d = t * span(0.16, 0.4), xx = x + d * Math.cos(a), zz = z + d * Math.sin(a), u = t * span(0.08, 0.28); if (free(xx, zz, 0.8)) b.put(bell ? 'bell' : 'shroom', s, [xx, lie(xx, zz) - 0.03, zz], turn(WORLD, 1, R() * 6), u, M.cap, hue, { act: SWAY, amt: 0.05 * u, g, ph, glow: 1 }); } });
    grow(L * 9, 0.62, 8, 0.52 * h, (x, y, z, s) => b.put(R() < 0.55 ? 'fern' : 'grass', s, [x, y - 0.03, z], upright(R), span(0.35, 1.15) * (small ? 0.9 : 1.2), M.leaf + (R() < 0.6 ? QUIET : 0), pal.leaf, { act: SWAY, amt: 0.16 })); grow(L * 0.35, 2, 16, 2, (x, y, z, s) => flower(b, s, [x, y, z], span(1.4, 3.6), pal, pick(['lily', 'lily', 'daisy', 'rose'])));
    grow(L * 1.8, 0.8, 7, 0.62, (x, y, z, s) => b.put(R() < 0.5 ? 'bell' : 'shroom', s, [x, y - 0.02, z], upright(R, 0.4), span(0.15, 0.6), M.cap, pick([pal.capA, pal.capB]), { act: SWAY, amt: 0.03, glow: 1 }));
  } else grow(L * 1.5, 0.9, 13, 0.8, (x, y, z, s) => b.put(R() < 0.7 ? 'grass' : 'fern', s, [x, y - 0.03, z], upright(R), span(0.3, 0.9), M.leaf + QUIET, [0.035, 0.040, 0.034], { act: SWAY, amt: 0.12 }));
  grow(L * (dark ? 1.35 : 0.42), dark ? 3 : 4.5, 28, dark ? 2.4 : 4, (x, y, z, s) => { const k = Math.floor(R() * 3), t = span(9, 19) * (dark ? 1 : 1.15), B = turn(turn(WORLD, 1, R() * TAU), 0, span(-0.1, 0.1)), o = { act: SWAY, amt: 0.02 * t, ph: R() }; b.put(`tree${k}`, s, [x, y - 0.1, z], B, t, M.rough, BARK, o); if (!dark) for (const q of TIPS[k].filter((_, i) => i % 2 === 0)) { const p = plus(plus(plus([x, y, z], B[0], q[0] * t), B[1], q[1] * t), B[2], q[2] * t); b.put('ball', s, p, WORLD, [t * 0.15, t * 0.085, t * 0.15], M.leaf, pal.leaf, { par2: 1, act: SWAY, amt: 0.02 * t, ph: o.ph }); } });
  grow(L * 0.4, 1.2, 12, 0.9, (x, y, z, s) => b.put('ball', s, [x, y, z], anyhow(R), [span(0.2, 0.8), span(0.15, 0.5), span(0.2, 0.7)], M.rough, [0.10, 0.10, 0.095]));
  for (let i = 0; i < 6 + 18 * stay.strange; i++) { const s = span(7, path.len - 4), F = path.at(s), p = plus(plus(F.p, F.r, span(-3.5, 3.5)), [0, 1, 0], span(0.5, 3.6)); if (path.near(p) > 1.0) thing(b, pick(dark ? ['clock', 'key', 'card', 'chair', 'candelabra'] : THINGS), s, p, anyhow(R), h / 2.4 + 0.35, { act: DRIFT, amt: 0.5, g: i % 4 }); }
  if (stay.strange > 0.45) grow(8, 3, 8, 2.2, (x, y, z, s) => { const B = upright(R), c = [x, y + 1.5, z]; b.put('frame', s, plus(c, B[2], 0.04), B, [0.62, 1.4, 0.6], M.wood, WOOD); b.put('box', s, c, B, [0.62, 1.4, 0.02], M.beyond, pal.b, { glow: 2 }); b.put('box', s, plus(c, B[2], 0.05), B, [0.62, 1.4, 0.03], M.panel, pal.c, { act: HINGE, amt: 1.7, g: Math.floor(R() * 4), par: 0.01 }); }); // doors, standing about by themselves
  return { path, gate: gate(b, stay.gate, path.at(path.len), path.len, h, pal.c), enter: { h }, sheets: [ground], sight: dark ? 52 : 60, back: 12, shadow: 14, fog: dark ? 1.35 : 1.05, motes: dark ? [0] : [4, 1], floor: 0 };
}

/** The colours of a stay: the song's own temperature, turned by the seed, further out the stranger it is. */
function colours(stay, look) {
  const base = { warm: 18, cool: 196, dim: 288, pale: 160 }[look?.temperature] ?? 196, k = (stay.seed % 997) / 997, a = base + 70 * (k - 0.5) + 60 * stay.visit * stay.strange, sat = lerp(0.35, 0.75, stay.strange);
  const wild = stay.strange > 0.55 && k > 0.35; return { a: rgb(a, sat * 0.8, 0.24), b: rgb(a + 180, sat, 0.34), c: rgb(a + 110, sat, 0.27), leaf: wild ? rgb(a + 150, 0.42, 0.22) : rgb(lerp(74, 118, k), 0.36, 0.17), moss: wild ? rgb(a + 120, 0.30, 0.15) : rgb(lerp(60, 96, k), 0.32, 0.14), rose: k < 0.75 ? [0.44, 0.014, 0.024] : rgb(a + 180, 0.7, 0.45), lily: rgb(a + 30, 0.5, 0.75), capA: k < 0.6 ? [0.55, 0.045, 0.03] : rgb(a + 200, 0.65, 0.36), capB: rgb(a + 60, 0.5, 0.42), lamp: wild ? rgb(a + 170, 0.75, 0.66) : [1, 0.62, 0.30], tea: [0.32, 0.10, 0.022], felt: rgb(a + 30, 0.5, 0.13), stone: k < 0.6 ? [0.42, 0.37, 0.31] : rgb(a, 0.16, 0.52) };
}
function hourOf(stay) { const l = SEEN[stay.kind], k = (stay.hour % 97) / 97, w = clamp(0.62 * stay.dread + 0.5 * stay.strange + 0.5 * (k - 0.5)); return l[Math.min(3, Math.floor(w * 4))]; }

const kept = new Map(); // the rooms near where we are: built when first looked for, a few of them kept
/** The room of a stay. `look`: the score's palette. The same stay always gives the same room. */
export function roomOf(stay, look) {
  const key = `${stay.kind} ${stay.seed} ${stay.visit} ${stay.at} ${stay.until} ${stay.gate} ${stay.strange} ${stay.loud} ${stay.dread} ${stay.hour} ${stay.inv} ${stay.law} ${look?.temperature}`; let r = kept.get(key); if (r) { kept.delete(key); kept.set(key, r); return r; }
  meshes(); const b = site(stay), pal = colours(stay, look), name = hourOf(stay), hour = HOURS[name]; r = b.done(BUILD_ROOM[stay.kind](b, stay, pal)); r.pal = pal; r.hour = name; r.size = [r.enter.h / 2.4, r.gate.h / 2.4]; // whoever is looking is as big, against a gate, on one side of it as on the other
  const flip = stay.hour % 2 ? -1 : 1, dir = unit(r.key ?? [hour.dir[0] * flip, hour.dir[1], hour.dir[2]]); r.light = { ...hour, dir, fog: hour.fog * r.fog, key: hour.key.map((x) => x * (r.dim ?? 1)) }; r.key = key; kept.set(key, r); while (kept.size > 5) kept.delete(kept.keys().next().value); return r;
}
export const hourNames = Object.keys(HOURS);
