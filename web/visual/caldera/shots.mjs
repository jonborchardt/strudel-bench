// caldera's director. Two halves:
//   SHOTS     the vocabulary: each a camera in the valley (land.mjs) as a function of how far through the shot we are
//   planOf    the edit, made once from the score: how long each shot is held, where it is cut, which shot it is, and the
//             weather of each section. A plan is plain data and a function of the score alone, so a seek, a play and an
//             export cut on the same frames. There is no story in it: the sections' energy, their parts and what the score
//             says will be struck decide everything, and the seed breaks the ties.
// The rules of the edit:
//   a quiet section holds its shots, a loud one cuts; a cut lands on the strongest blow near where it was due
//   a run of quick cuts goes between two or three shots only, and is always followed by a held one
//   sections with the same parts open on the same shot: the refrain is recognised; the light, the side and the distance
//   have changed, and every time there is a little more of whatever this is (`deep`)
//   a shot just seen is not seen again soon, and never the same place twice running in a held passage
import { comingOf } from '../host.mjs';
import { along, CRATER, POOL, LAKE, SIGHTS } from './land.mjs';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const soft = (p) => p * p * (3 - 2 * p), hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- the vocabulary. `at(L, q)`: q = { p: 0..1 through the shot, sec: its length, k: 4 numbers of its own, s: which way round (+-1), stones, fires: how many the section has } -> { eye, at, foc, roll }
// foc is the lens (1 is about 53 degrees across the height); gap how far the eye stays off the ground; e the energies it suits; of the place it is in; like the parts it suits
const S = (of, e, like, at, o = {}) => ({ of, e, like, at, gap: 2.2, w: 1, ...o });
const go = (q, speed) => (q.p - 0.5) * q.sec * speed;   // metres from the middle of the move at so many a second: a long shot does not crawl nor a short one race
/** Which of the 13 stones stand when a section has `n` of them; and the pick of one of those by k (0..1). */
export const stands = (i, n) => (i * 5) % 13 < Math.round(n);
const stoneOf = (L, q) => { const up = L.stones.filter((_, i) => stands(i, q.stones)); return up[Math.floor(q.k[0] * up.length)]; };
/** How many of firesOf's fires burn in a section with `n`. */
export const lit = (n) => Math.max(3, Math.round(n));
const crane = (cx, cz, R, a, y) => [cx + R * Math.cos(a), y, cz + R * Math.sin(a)];
const over = (L, x, z, y) => L.h(x, z) + y;
/** The mean ground over the next stretch: a flight does not bob with every hump. */
const level = (L, x, z, dx, dz, r = 30) => { let m = -9, s = 0; for (let i = -1; i <= 3; i++) { const y = Math.max(0, L.h(x + dx * r * i, z + dz * r * i)); s += y / 5; m = Math.max(m, y); } return (m + s) / 2; };

export const SHOTS = {
  // --- the land from above
  aerial: S('sky', [0.35, 1], 'mel', (L, q) => { const a = L.m * (0.5 + 0.9 * q.k[0]) + q.s * go(q, 0.022), R = 900 - 200 * q.k[1] - go(q, 14); return { eye: crane(60, 0, R, a, 330 + 90 * q.k[2] - go(q, 5)), at: [0, 215, 0], foc: 1.25, roll: 0.05 * q.s }; }),
  skim: S('canopy', [0.45, 1], 'kick', (L, q) => { const a = L.m * (2.2 + 1.9 * q.k[0]), D = 520 + go(q, -46), dx = -Math.cos(a), dz = -Math.sin(a), x = -dx * D, z = -dz * D; return { eye: [x, level(L, x, z, dx, dz) + 47, z], at: [x + dx * 160, level(L, x + dx * 90, z + dz * 90, dx, dz) + 48, z + dz * 160], foc: 0.8, roll: q.s * 0.09 * Math.sin(q.p * 5 + q.k[1] * 6) }; }, { gap: 45 }),
  drift: S('canopy', [0, 0.6], 'pad', (L, q) => { const a = L.m * (0.75 + 0.5 * q.k[0]), x = 960 * Math.cos(a) + go(q, 3) * q.s, z = 960 * Math.sin(a) + go(q, 2.4); return { eye: [x, level(L, x, z, -Math.cos(a), -Math.sin(a)) + 54 + 8 * q.k[1], z], at: [60 * q.k[2], 160, 0], foc: 1.6 + 0.7 * q.k[3], roll: 0 }; }, { gap: 48 }),
  // --- the mountain
  descent: S('crater', [0.6, 1], 'kick', (L, q) => { const u = soft(q.p), a = q.k[0] * 6.28 + q.s * u * 1.1, R = lerp(150, 34, u); return { eye: crane(0, 0, R, a, lerp(POOL + 145, POOL + 38, u)), at: [-14 * Math.cos(a), POOL - 4 * u, -14 * Math.sin(a)], foc: 0.78, roll: q.s * 0.22 * u }; }, { gap: 9 }),
  rim: S('crater', [0.25, 1], 'bass', (L, q) => { const a = L.breach + Math.PI + 1.4 * (q.k[0] - 0.5) + q.s * go(q, 0.035), e = crane(0, 0, CRATER + 1, a, 0); return { eye: [e[0], L.h(e[0], e[2]) + 4 + 3 * q.k[1], e[2]], at: [-55 * Math.cos(a), POOL + 22, -55 * Math.sin(a)], foc: 0.92, roll: 0 }; }, { gap: 3 }),
  flank: S('crater', [0.2, 0.85], 'bass', (L, q) => { const a = L.breach + q.s * (0.42 + 0.2 * q.k[0]), R = 400 - go(q, 7), e = crane(0, 0, R, a, 0); return { eye: [e[0], over(L, e[0], e[2], 34 + 10 * q.k[1]), e[2]], at: [96 * Math.cos(L.breach), POOL + 10, 96 * Math.sin(L.breach)], foc: 1.35, roll: 0 }; }, { gap: 28 }),
  pool: S('crater', [0.35, 1], 'bass', (L, q) => { const a = q.k[0] * 6.28 + q.s * go(q, 0.05); return { eye: crane(0, 0, 40, a, POOL + 5 + 3 * q.k[1]), at: [-12 * Math.cos(a), POOL - 1, -12 * Math.sin(a)], foc: 1.1, roll: 0.06 * q.s }; }, { gap: 4, macro: 1 }),
  // --- the river of lava
  run: S('lava', [0.5, 1], 'kick', (L, q) => { const u = 0.55 - 0.2 * q.k[0] - go(q, 34) / L.river.at(-1).s, a = along(L.river, u), b = along(L.river, u - 0.075); return { eye: [a.x, over(L, a.x, a.z, 9 + 5 * q.k[1]), a.z], at: [b.x, over(L, b.x, b.z, 11), b.z], foc: 0.8, roll: q.s * 0.07 }; }, { gap: 7 }),
  crust: S('lava', [0.15, 1], 'bass', (L, q) => { const a = along(L.river, 0.45 + 0.4 * q.k[0]), y = L.h(a.x, a.z), g = go(q, 0.7); return { eye: [a.x + a.tx * g - a.tz * 2 * q.s, y + 2.1 + q.k[1], a.z + a.tz * g + a.tx * 2 * q.s], at: [a.x + a.tx * (g + 5), y - 0.4, a.z + a.tz * (g + 5)], foc: 1.15, roll: 0.1 * q.s }; }, { gap: 1.7, macro: 1 }),
  bank: S('lava', [0.1, 0.75], 'voice', (L, q) => { const a = along(L.river, 0.6 + 0.3 * q.k[0]), w = 27, x = a.x - a.tz * w * q.s + a.tx * go(q, 0.8), z = a.z + a.tx * w * q.s + a.tz * go(q, 0.8); return { eye: [x, over(L, x, z, 2.4), z], at: [a.x - a.tx * 26, over(L, a.x, a.z, 4), a.z - a.tz * 26], foc: 1.05, roll: 0 }; }),
  // --- under the trees
  under: S('forest', [0.45, 1], 'kick', (L, q) => { const u = 0.52 + 0.36 * (q.k[0] - 0.5) + (q.s * go(q, 21)) / L.trail.at(-1).s, a = along(L.trail, u), b = along(L.trail, u + q.s * 0.024), y = level(L, a.x, a.z, a.tx * q.s, a.tz * q.s, 8); return { eye: [a.x, y + 3.2, a.z], at: [b.x, over(L, b.x, b.z, 3.4), b.z], foc: 0.72, roll: q.s * 0.06 * Math.sin(q.p * 7) }; }),
  creep: S('forest', [0, 0.6], 'voice', (L, q) => { const a = L.m * (SIGHTS[Math.floor(q.k[0] * 5)] + 0.05 * q.s), R = 46 - go(q, 0.9), x = L.ring.x + R * Math.cos(a), z = L.ring.z + R * Math.sin(a); return { eye: [x, over(L, x, z, 1.5), z], at: [L.ring.x, over(L, L.ring.x, L.ring.z, 3.4), L.ring.z], foc: 1.2, roll: 0 }; }, { gap: 1.3 }),
  glimpse: S('forest', [0, 0.7], 'voice', (L, q) => { const a = L.m * SIGHTS[Math.floor(q.k[0] * 5)], R = 52 + 26 * q.k[1], x = L.ring.x + R * Math.cos(a) + go(q, 0.22) * q.s * -Math.sin(a), z = L.ring.z + R * Math.sin(a) + go(q, 0.22) * q.s * Math.cos(a); return { eye: [x, over(L, x, z, 1.7), z], at: [L.ring.x, over(L, L.ring.x, L.ring.z, 3), L.ring.z], foc: 1.9, roll: 0 }; }, { gap: 1.4 }),
  upward: S('forest', [0, 0.9], 'snare', (L, q) => { const a = along(L.trail, 0.12 + 0.75 * q.k[0]), g = go(q, 0.8), x = a.x - a.tz * 5 * q.s + a.tx * g, z = a.z + a.tx * 5 * q.s + a.tz * g; return { eye: [x, over(L, x, z, 1.6), z], at: [x + a.tx * 6 - 4, over(L, x, z, 12), z + a.tz * 6], foc: 0.7, roll: q.s * (0.1 + go(q, 0.02)) }; }),
  leaf: S('forest', [0, 0.8], 'hat', (L, q) => { const a = along(L.trail, 0.1 + 0.8 * q.k[0]), n = 4.4 * q.s; return { eye: [a.x + a.tx * go(q, 0.3), over(L, a.x, a.z, 1.15), a.z + a.tz * go(q, 0.3)], at: [a.x - a.tz * n, over(L, a.x - a.tz * n, a.z + a.tx * n, 1.1), a.z + a.tx * n], foc: 1.5, roll: 0 }; }, { gap: 0.8, macro: 1 }),
  // --- the ring of stones
  circle: S('ring', [0.1, 0.8], 'mel', (L, q) => { const a = q.k[0] * 6.28 + q.s * go(q, 0.05); const e = crane(L.ring.x, L.ring.z, 25, a, 0); return { eye: [e[0], over(L, e[0], e[2], 2.6 + 3 * q.k[1]), e[2]], at: [L.ring.x, over(L, L.ring.x, L.ring.z, 3), L.ring.z], foc: 0.95, roll: 0 }; }),
  above: S('ring', [0.2, 0.9], 'mel', (L, q) => { const a = q.k[0] * 6.28 + q.s * go(q, 0.06), y = L.h(L.ring.x, L.ring.z); return { eye: [L.ring.x + 5 * Math.cos(a), y + 47 - go(q, 1.6), L.ring.z + 5 * Math.sin(a)], at: [L.ring.x, y, L.ring.z], foc: 0.95, roll: 0 }; }),
  stone: S('ring', [0, 0.85], 'voice', (L, q) => { const t = stoneOf(L, q), n = 6.4 - go(q, 0.22), c = Math.cos(t.a + 0.35 * q.s), d = Math.sin(t.a + 0.35 * q.s); return { eye: [t.x - n * c, over(L, t.x, t.z, 1.7), t.z - n * d], at: [t.x, over(L, t.x, t.z, 2.9), t.z], foc: 1.1, roll: 0.03 * q.s }; }, { gap: 1.2, macro: 1 }),
  behind: S('ring', [0, 0.9], 'bass', (L, q) => { const t = stoneOf(L, q), w = q.s * (2.5 + go(q, 0.12)), c = Math.cos(t.a), d = Math.sin(t.a), x = t.x + 4.6 * c - d * w, z = t.z + 4.6 * d + c * w; return { eye: [x, over(L, x, z, 1.25), z], at: [L.ring.x, over(L, L.ring.x, L.ring.z, 3.2), L.ring.z], foc: 0.85, roll: 0 }; }, { gap: 0.9 }),
  flame: S('ring', [0, 1], 'hat', (L, q) => { const f = firesOf(L)[Math.floor(q.k[0] * Math.min(5, lit(q.fires)))], a = q.k[1] * 6.28 + q.s * go(q, 0.12); return { eye: [f.x + 3.5 * Math.cos(a), f.y + 0.8, f.z + 3.5 * Math.sin(a)], at: [f.x, f.y + 1.05, f.z], foc: 1.25, roll: 0 }; }, { gap: 0.5, macro: 1 }),
  dance: S('ring', [0.15, 1], 'kick', (L, q) => { const i = 2 + 2 * Math.floor(q.k[0] * 6), n = L.stones[(i + 1) % 13].a, a = (L.stones[i].a + n + (n < L.stones[i].a ? 6.283 : 0)) / 2 + q.s * go(q, 0.008), e = crane(L.ring.x, L.ring.z, 20.5, a, 0); /* a gap with no fire in it */ return { eye: [e[0], over(L, e[0], e[2], 1.0 + 0.5 * q.k[1]), e[2]], at: [L.ring.x, over(L, L.ring.x, L.ring.z, 2.5), L.ring.z], foc: 1.12, roll: 0 }; }, { gap: 0.7 }),
  within: S('ring', [0.3, 1], 'kick', (L, q) => { const a = q.k[0] * 6.28 + q.s * go(q, 0.09), e = crane(L.ring.x, L.ring.z, 3.4, a, 0); return { eye: [e[0], over(L, e[0], e[2], 1.3), e[2]], at: [L.ring.x + 13 * Math.cos(a), over(L, L.ring.x, L.ring.z, 2.5), L.ring.z + 13 * Math.sin(a)], foc: 0.8, roll: 0.04 * q.s }; }, { gap: 1 }),
  // --- the water
  lake: S('water', [0, 0.5], 'pad', (L, q) => { const a = L.m * (0.25 + 0.55 * q.k[0]), e = crane(LAKE.x, 0, LAKE.r - 12, a, 0); return { eye: [e[0] + go(q, 0.5) * q.s, 1.6 + 1.2 * q.k[1], e[2] + go(q, 0.35)], at: [0, 128, 0], foc: 1.02, roll: 0 }; }, { gap: 1 }),
  glide: S('water', [0.35, 1], 'mel', (L, q) => { const a = Math.PI + L.m * (0.1 + 0.4 * q.k[0]), D = 20 + go(q, 19), dx = Math.cos(a), dz = Math.sin(a); return { eye: [LAKE.x + dx * D, 2 + 1.4 * q.k[1], dz * D], at: [LAKE.x + dx * (D + 120), 21, dz * (D + 120)], foc: 0.85, roll: 0.05 * q.s }; }, { gap: 1.6 }),
  ripple: S('water', [0, 0.7], 'hat', (L, q) => { const a = L.m * (1 + 0.8 * q.k[0]), e = crane(LAKE.x, 0, LAKE.r - 34, a, 0), g = go(q, 0.35); return { eye: [e[0] + g, 0.8, e[2] + g * q.s], at: [e[0] - 7, 0.05, e[2] - L.m * 6], foc: 1.15, roll: 0 }; }, { gap: 0.6, macro: 1 }),
  fall: S('water', [0.1, 0.8], 'pad', (L, q) => ({ eye: [L.fall.x + 74 - go(q, 1.6), 6 + 8 * q.k[0], L.fall.z + q.s * (30 + 14 * q.k[1])], at: [L.fall.x + 6, 24 + go(q, 1.4), L.fall.z], foc: 0.95, roll: 0 }), { gap: 2 }),
  way: S('water', [0, 0.65], 'voice', (L, q) => { const a = L.way[1], b = L.way[8], l = Math.hypot(a.x - b.x, a.z - b.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, g = go(q, 1.3); return { eye: [b.x + dx * (17 - g) - dz * 3.4 * q.s, 2.3 + q.k[0], b.z + dz * (17 - g) + dx * 3.4 * q.s], at: [L.ring.x - 8, 7, L.ring.z], foc: 1.15, roll: 0 }; }, { gap: 1.4 }),
  // --- the steps over the fall
  stair: S('steps', [0.1, 0.9], 'mel', (L, q) => { const a = (0.2 + 0.5 * q.k[0]) * L.m + q.s * go(q, 0.03); return { eye: crane(L.stair.x, L.stair.z, 58, a, L.stair.y + 9 + 12 * q.k[1]), at: [L.stair.x - 4, L.stair.y + 13, L.stair.z], foc: 1, roll: 0 }; }),
};

/** Every fire there is, in the order they are lit: the ring's, then the stones' in the water, the steps', and two far off in the forest. */
export function firesOf(L) {
  if (L.fires) return L.fires;
  const ring = [0, 5, 9, 3, 7, 11, 1].map((i) => { const t = L.stones[i], x = L.ring.x + Math.cos(t.a + 0.24) * 13.2, z = L.ring.z + Math.sin(t.a + 0.24) * 13.2; return { x, z, y: L.h(x, z) + 0.75, size: 1, ring: true }; }), out = [];
  for (const i of [8, 5, 2]) { const w = L.way[i]; out.push({ x: w.x + 2.6, z: w.z, y: 0.5, size: 0.7 }); }
  for (const d of [-9, 9]) out.push({ x: L.stair.x + 9, z: L.stair.z + d, y: L.stair.y + 7.3, size: 1.3 });
  for (const u of [0.45, 0.8]) { const a = along(L.trail, u), x = a.x - a.tz * 5, z = a.z + a.tx * 5; out.push({ x, z, y: L.h(x, z) + 0.4, size: 0.9 }); }
  return (L.fires = [ring[0], ring[1], out[3], ring[2], out[0], ring[3], out[4], ring[4], out[5], ring[5], out[1], ring[6], out[6], out[2]]); // a few of each place from the start: no shot is ever quite dark
}

// ---------- the edit
/** What the score says will be struck, as { at, w } in song cycles, blows falling together added up. */
function blowsOf(score, from, to) {
  const m = new Map();
  for (const c of comingOf(score, from, to)) { const w = c.role === 'pulse' ? 1 : c.role === 'impact' ? 0.9 : c.role ? 0.12 : c.note === undefined ? 0.6 : c.note < 44 ? 0.55 : 0.14, k = Math.round(c.cycle * 384); m.set(k, (m.get(k) ?? 0) + w); }
  return [...m].map(([k, w]) => ({ at: k / 384, w })).sort((a, b) => a.at - b.at);
}
const VIRTUAL = 24; // a pattern with no song behind it: this many stretches of eight bars, round and round, neither loud nor quiet

/** The edit of a score: { total, sections, shots }, times in song cycles. */
export function planOf(score) {
  const seed = score.seed ?? 1, H = (...n) => hash(n.reduce((a, x, i) => a + x * (i + 1) * 17.31, seed * 3.7));
  const src = score.sections.length ? score.sections : Array.from({ length: VIRTUAL }, (_, i) => ({ at: i * 8, until: i * 8 + 8, bars: 8, energy: 0.3 + 0.6 * H(i, 91), role: null, parts: {}, virtual: true }));
  const total = score.total || VIRTUAL * 8, cps = score.cps || 0.5, forms = new Map(), sections = [], shots = [], last = {}, beats = +String(score.meter ?? '4/4').split('/')[0] || 4;
  const kinds = (s) => new Set(Object.keys(s.parts).filter((k) => s.parts[k].onsets > 0).map((k) => ({ ground: 'bass', line: 'mel', counter: 'mel', field: 'pad', impulse: 'kick' })[score.cast?.[k]?.slot] ?? 'voice'));
  const wet = clamp(0.5 * (score.palette?.persistence ?? 0.5) + 0.5 * (score.palette?.jitter ?? 0.5)), pale = { warm: 0.3, cool: 0.62, dim: 0.42, pale: 0.9 }[score.palette?.temperature] ?? 0.55;

  src.forEach((s, i) => {
    const e = s.energy, deep = clamp((s.at + s.until) / 2 / total), h = (n) => H(i, n), form = s.virtual ? `${i % 5}` : Object.keys(s.parts).filter((k) => s.parts[k].onsets > 0).sort().join(), before = src[i - 1]?.energy ?? 0, visit = forms.get(form)?.n ?? 0;
    const loud = s.role === 'climax' ? 1 : e, calm = s.role === 'release' || s.role === 'establish';
    sections.push({
      at: s.at, until: s.until, e, loud, deep, role: s.role ?? null, rise: e - before,
      moon: clamp(pale * (0.45 + 0.9 * h(1)) * lerp(1.2, 0.55, loud)), mist: clamp(lerp(0.85, 0.2, loud) * (0.6 + 0.7 * h(2)) + (calm ? 0.2 : 0)), rain: h(3) < wet - 0.32 && loud < 0.9 ? 0.4 + 0.6 * h(4) : 0,
      ash: clamp(loud * 0.8 + 0.3 * deep - 0.25 + 0.3 * (h(5) - 0.5)), lava: clamp(0.3 + 0.6 * loud + 0.2 * (h(6) - 0.5)), wind: clamp(0.2 + 0.6 * loud + 0.4 * (h(7) - 0.5)), smoke: clamp(0.25 + 0.75 * loud), cloud: 0.35 + 0.5 * h(8),
      fires: Math.min(14, Math.round((calm && !i ? 1 : 2) + 8 * deep + 4 * loud * h(9))), stones: Math.min(13, Math.round(8 + 6 * deep)), figures: Math.min(9, Math.round(3 + 4 * deep + 3 * loud)),
    });

    // when to cut
    const blows = blowsOf(score, s.at - 1e-6, s.until - 1e-6), have = kinds(s), secs = (s.until - s.at) / cps, quick = clamp(0.36 + 0.2 * h(11), 0.36, 0.6), span = (s.until - s.at) / s.bars;
    const top = blows.reduce((a, b) => Math.max(a, b.w), 0.01), strong = (a, b, want) => { let best = null, m = -9; for (const x of blows) if (x.at > a && x.at < b) { const v = x.w / top - 1.1 * Math.abs(x.at - want) / (b - a); if (v > m) { m = v; best = x.at; } } if (best !== null) return best; const beat = span / beats, r = s.at + Math.round((want - s.at) / beat) * beat; return r > a && r < b ? r : want; };
    const hold = lerp(13.5, 3.1, loud ** 1.15) * (s.role === 'release' ? 1.45 : s.role === 'establish' ? 1.2 : 1), run = loud > 0.62 ? 0.25 + 0.5 * (loud - 0.62) / 0.38 : 0;
    const cuts = [{ at: s.at, kind: 'open' }], tail = Math.max(s.riser || 0, (src[i + 1]?.energy ?? 0) - e > 0.3 && secs > 9 ? Math.min(1, s.bars / 3) : 0) * span, tailAt = s.until - Math.min(tail, (s.until - s.at) * 0.4);
    let t = s.at, n = 0, ran = true; // ran: the passage before was a run of quick cuts, so this one is held
    while (n++ < 400) {
      const inTail = tail > 0 && t >= tailAt - 1e-6;
      if ((inTail || (!ran && H(i, n, 12) < run)) && s.until - t > 1.6 * cps) { // a run: cut on the blows, quicker as it goes
        let end = Math.min(s.until, t + (inTail ? tail : span * Math.max(1, Math.round((2.6 * cps) / span)))), k = 0; const from = t;
        if (!inTail && tail > 0 && Math.abs(tailAt - end) < 1.2 * cps) end = tailAt; // the tail's own cut is as good as here: two of them would leave a flash between
        while (k++ < 24) { const gap = (inTail ? lerp(1.5, quick, clamp((t - from) / (end - from))) : quick * (1.1 + 0.9 * H(i, n, k, 13))) * cps, nx = strong(t + gap * 0.75, t + gap * 2.1, t + gap); if (nx >= end - quick * 0.7 * cps) break; cuts.push({ at: nx, kind: 'run', id: n }); t = nx; }
        if (s.until - end < 1.2 * cps) break; cuts.push({ at: end, kind: 'hold' }); t = end; ran = true; continue;
      }
      const want = t + hold * (0.7 + 0.65 * H(i, n, 14)) * cps, lim = tail > 0 && t < tailAt ? tailAt : s.until;
      if (want > lim - hold * 0.35 * cps) { if (lim >= s.until - 1e-6) break; cuts.push({ at: lim, kind: 'run', id: -n }); t = lim; ran = false; continue; }
      const nx = strong(want - hold * 0.28 * cps, Math.min(want + hold * 0.28 * cps, lim - 0.8 * cps), want); cuts.push({ at: nx, kind: 'hold' }); t = nx; ran = false;
    }

    // what to cut to
    let pair = null, id = null, prev = shots.at(-1);
    cuts.forEach((c, j) => {
      const until = cuts[j + 1]?.at ?? s.until, sec = (until - c.at) / cps, o = shots.length; let name = null;
      if (c.kind === 'open' && forms.has(form) && prev?.name !== forms.get(form).name) name = forms.get(form).name;
      if (c.kind === 'run') { if (c.id !== id) { id = c.id; pair = []; } if (pair.length >= 3 || (pair.length === 2 && H(o, 21) < 0.65)) name = pair[(o + (H(o, 22) < 0.25 ? 1 : 0)) % pair.length]; if (name === prev?.name) name = pair.find((x) => x !== name) ?? null; }
      if (!name) { // the best of the vocabulary for this moment
        let m = -99;
        for (const [k, S0] of Object.entries(SHOTS)) {
          const [a, b] = S0.e, fit = loud < a ? -3 * (a - loud) : loud > b ? -3 * (loud - b) : 0.3, ago = k in last ? o - last[k] : 99;
          const v = fit + (have.has(S0.like) || (S0.like === 'hat' && have.has('kick')) || (S0.like === 'snare' && have.has('kick')) ? 0.35 : 0) - 2.6 * Math.exp(-ago / 6) - (prev && SHOTS[prev.name].of === S0.of ? (c.kind === 'run' ? 0.2 : 1.1) : 0) + (S0.macro ? (c.kind === 'run' ? 0.5 : sec > 8 ? -0.8 : 0) : c.kind === 'open' ? 0.35 : 0)
            + (sec > 9 && b <= 0.7 ? 0.35 : 0) + (sec < 1.2 && ['lake', 'drift', 'fall'].includes(k) ? -1 : 0) + (i > 0 && c.kind === 'open' && s.role === 'climax' && ['descent', 'aerial', 'pool'].includes(k) ? 1.3 : 0) + (i === 0 && j === 0 ? (S0.of === 'crater' || S0.of === 'ring' ? -1 : 0.2) : 0) + 1.15 * H(o, k.length * 7 + k.charCodeAt(0) * 3 + k.charCodeAt(1), 23);
          if (v > m && k !== prev?.name) { m = v; name = k; }
        }
      }
      if (c.kind === 'run' && !pair.includes(name)) pair.push(name);
      if (c.kind === 'open' && !forms.has(form)) forms.set(form, { name, n: 0, k: [24, 25, 26, 27].map((x) => H(o, x)) });
      const f = c.kind === 'open' ? forms.get(form) : null, k = f ? f.k.map((x, q) => (x + visit * [0.13, 0.31, 0.21, 0.17][q]) % 1) : [24, 25, 26, 27].map((x) => H(c.kind === 'run' ? c.id * 7 + i * 100 + name.length : o, x));
      if (f) f.n++;
      prev = { at: c.at, until, name, k, s: H(o, 28) < 0.5 ? -1 : 1, sec: +sec.toFixed(3), run: c.kind === 'run', i, stones: sections[i].stones, fires: sections[i].fires }; shots.push(prev); last[name] = o;
    });
  });
  return { total, sections, shots };
}

/** The camera of a shot at song cycle `cyc`: { eye, at, foc, roll }, never in the ground. */
export function cameraOf(L, shot, cyc) {
  const sh = SHOTS[shot.name], p = clamp((cyc - shot.at) / (shot.until - shot.at || 1)), c = sh.at(L, { p, sec: Math.min(shot.sec, 24), k: shot.k, s: shot.s, stones: shot.stones ?? 13, fires: shot.fires ?? 14 });
  c.eye[1] = Math.max(c.eye[1], L.h(c.eye[0], c.eye[2]) + sh.gap, 0.55); return c;
}
