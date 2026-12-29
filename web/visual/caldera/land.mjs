// caldera's place: one valley, the same for every shot, in metres (y up, the lake's surface at 0). The volcano stands at
// the origin; +x of it a lake under a cliff with a fall; on the lake's shore a clearing with a ring of stones; a river
// of lava from the breach in the crater's lip down to the water; a trail through the forest round the back of the lake,
// from the ring to the lava. The song's seed moves the hills, the bends and the side the ring is on (`m`), so two songs
// have two valleys. Everything here is a function of the seed: nothing is state.
import { random } from '../glkit.mjs';

export const EXT = 1300, MAP = 768;                                      // the maps cover +-EXT
export const CRATER = 95, POOL = 240, LAKE = { x: 760, z: 0, r: 170 };   // POOL: the height the lava stands at in the crater
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

function noiseOf(r) {
  const T = new Float32Array(65536).map(r);
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = i & 255, b = (i + 1) & 255, c = (j & 255) << 8, d = ((j + 1) & 255) << 8; return mix(mix(T[a + c], T[b + c], u), mix(T[a + d], T[b + d], u), v); };
  const fbm = (x, y, o) => { let a = 0.5, s = 0; for (; o > 0; o--) { s += a * n(x, y); const t = 1.6 * x - 1.2 * y + 3.7; y = 1.2 * x + 1.6 * y + 1.3; x = t; a *= 0.5; } return s; };
  return { n, fbm };
}
/** A smooth line through points, `per` steps a span: [{ x, z, s }] with s the way along it. */
function line(P, per = 14) {
  const out = []; let s = 0;
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < per + (i === P.length - 2 ? 1 : 0); k++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], t = k / per, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    const x = f(0), z = f(1), l = out.at(-1); if (l) s += Math.hypot(x - l.x, z - l.z); out.push({ x, z, s });
  }
  return out;
}
/** The nearest point of a line: distance, way along, and the line's direction there. */
function near(L, x, z) {
  let best = 1e18, bs = 0, tx = 1, tz = 0, c = 0;
  for (let i = 0; i < L.length; i += 6) { const d = (x - L[i].x) ** 2 + (z - L[i].z) ** 2; if (d < best) { best = d; c = i; } } best = 1e18; // first roughly, then the spans round there
  for (let i = Math.max(1, c - 7), e = Math.min(L.length - 1, c + 8); i <= e; i++) { const a = L[i - 1], b = L[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / l2)), ex = x - a.x - dx * t, ez = z - a.z - dz * t, d = ex * ex + ez * ez; if (d < best) { best = d; bs = mix(a.s, b.s, t); const l = Math.sqrt(l2); tx = dx / l; tz = dz / l; } }
  return { d: Math.sqrt(best), s: bs, tx, tz };
}
/** The point `u` (0..1) of the way along a line, with its direction. */
export function along(L, u) {
  const s = Math.min(0.9999, Math.max(0, u)) * L.at(-1).s; let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const k = (lo + hi) >> 1; if (L[k].s <= s) lo = k; else hi = k; }
  const a = L[lo], b = L[hi], t = (s - a.s) / (b.s - a.s || 1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), tx: (b.x - a.x) / l, tz: (b.z - a.z) / l };
}

const cache = new Map();
/** The valley of a seed: h(x, z), the places in it, and (asked for only by the renderer) its maps, mesh and trees. */
export function landOf(seed) {
  if (cache.has(seed)) return cache.get(seed);
  const r = random(seed * 7919 + 13), { n, fbm } = noiseOf(r), m = r() < 0.5 ? -1 : 1, j = () => r() - 0.5;
  const ring = { x: LAKE.x + 70 + 40 * j(), z: m * (LAKE.r + 78 + 14 * r()), r: 17 };
  const ba = -m * (0.75 + 0.35 * r()), pol = (R, a) => [R * Math.cos(a), R * Math.sin(a)], end = [LAKE.x - 60, -m * (LAKE.r - 12)];
  const river = line([pol(38, ba), pol(105, ba + 0.12 * j()), pol(205, ba + 0.5 * j()), pol(330, ba + 0.55 * j()), pol(455, ba + 0.3 * j() - m * 0.05), [end[0] - 135, end[1] - m * (85 + 40 * r())], end]);
  const trail = line(Array.from({ length: 11 }, (_, i) => { const a = m * mix(1.22, -1.35, i / 10), R = LAKE.r + 128 + 60 * j() * (i > 0 ? 1 : 0) - (i === 0 ? 45 : 0); return i === 0 ? [ring.x + 14, ring.z + m * 12] : [LAKE.x + R * Math.cos(a), R * Math.sin(a)]; }));
  const cone = (R) => 500 * Math.exp(-R / 215);
  const lip = LAKE.x - 124, fall = { x: lip, z: -m * (18 + 30 * r()) };
  /** The land without the river's cut. */
  const raw = (x, z) => {
    const R = Math.hypot(x, z), a = Math.atan2(z, x);
    let h = 5 + 34 * fbm(x * 0.0052 + 9, z * 0.0052, 4) * sm(120, 700, R) + cone(Math.max(R, CRATER));
    const g = 1 - Math.abs(2 * n(a * 5.1 + 40 + 0.004 * R, R * 0.008) - 1); h -= 19 * g * g * sm(90, 180, R) * sm(640, 330, R); // gullies down the flanks
    h += (fbm(x * 0.03, z * 0.03, 3) - 0.45) * 9 * sm(700, 200, R);
    h += 230 * sm(1050, 2100, Math.hypot(x - 300, z)) * (0.35 + fbm(x * 0.0021 + 3, z * 0.0021 + 8, 4)); // the valley's walls
    if (R < CRATER + 30) { const lipH = h + 9 * n(a * 4 + 9, 2) - 4; h = R > CRATER ? mix(lipH, h, sm(CRATER, CRATER + 30, R)) : mix(POOL - 1, lipH - 9 * (1 - sm(82, CRATER, R)), sm(56 + 9 * n(a * 3 + 60, 1), CRATER + 1, R) ** 0.72); }
    const ex = x - lip + 14 * (n(z * 0.03, 5) - 0.5) + 5 * (n(z * 0.11, 9) - 0.5), wide = sm(330, 190, Math.abs(z)); h += 24 * wide * sm(5, -5, ex) * sm(-330, -120, ex); // the cliff over the lake
    const d = Math.hypot(x - LAKE.x, z) - (LAKE.r + 34 * (fbm(a * 9 + 20, x * 0.006, 3) - 0.45)); h = mix(-9, h, sm(-34, ex < 0 ? 4 : 42, d));
    if (d > 0) h = Math.max(h, 0.9 + 0.02 * d); // nothing but the lake is under water
    const q = Math.hypot(x - ring.x, z - ring.z); return mix(3.2, h, sm(27, 66, q));
  };
  let lv = POOL; for (const p of river) { lv = Math.min(lv, Math.max(-0.4, raw(p.x, p.z) - 3)); p.y = lv; p.w = 6.5 + 4.5 * n(p.s * 0.02, 3) + 5 * sm(0, 500, p.s); }
  const at = (s) => { let i = 1; while (i < river.length - 1 && river[i].s < s) i++; const a = river[i - 1], b = river[i], t = (s - a.s) / (b.s - a.s); return [mix(a.y, b.y, t), mix(a.w, b.w, t)]; };
  const inBox = { x0: Math.min(...river.map((p) => p.x)) - 110, x1: Math.max(...river.map((p) => p.x)) + 110, z0: Math.min(...river.map((p) => p.z)) - 110, z1: Math.max(...river.map((p) => p.z)) + 110 };
  /** How far a place is from the edge of the lava (under 0: in it), and the river there. */
  const lava = (x, z) => {
    const R = Math.hypot(x, z), pool = R - (57 + 8 * n(Math.atan2(z, x) * 3 + 60, 1)); if (x < inBox.x0 || x > inBox.x1 || z < inBox.z0 || z > inBox.z1) return { d: Math.max(60, pool), s: 0, tx: 0, tz: 0, f: 999 };
    const q = near(river, x, z), [y, w] = at(q.s), f = q.d - w * (0.8 + 0.4 * n(x * 0.12, z * 0.12)); return f < pool ? { d: f, s: q.s, tx: q.tx, tz: q.tz, y, f } : { d: pool, s: 0, tx: -z / (R + 9), tz: x / (R + 9), y, f };
  };
  const h = (x, z, L = lava(x, z)) => { let y = raw(x, z); if (L.f < 100 && L.y !== undefined) y = mix(L.y, y, sm(-1, 9 + 0.85 * Math.max(0, y - L.y), L.f)); return y; };
  const stones = []; for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2 + 0.12 * j(); stones.push({ x: ring.x + Math.cos(a) * ring.r * (1 + 0.05 * j()), z: ring.z + Math.sin(a) * ring.r * (1 + 0.05 * j()), a, h: 5.2 + 3.4 * r(), w: 1.7 + 0.9 * r(), tilt: 0.13 * j(), k: r() }); }
  const way = Array.from({ length: 9 }, (_, i) => { const u = i / 8, x = mix(ring.x - 10, LAKE.x + 20, u), z = mix(m * (LAKE.r - 6), m * 40, u); return { x: x + 5 * j(), z: z + 4 * j(), h: 7 + 3 * r(), w: 1.5 + 0.5 * r(), k: r(), tilt: 0.2 * j() }; }); // stones out into the lake
  fall.drop = []; { let x = lip + 30; for (let y = 1; y < 90; y += 3) { while (x > lip - 70 && raw(x, fall.z) < y) x -= 0.5; if (x <= lip - 70) break; if (fall.drop.length > 4 && fall.drop.at(-1).x - x > 7) break; fall.drop.push({ x: x + 0.9, y }); } fall.x = fall.drop.at(-1).x; fall.y = fall.drop.at(-1).y; } // the rock's own outline, foot to lip
  const stair = { x: lip - 24, z: fall.z + m * 62 }; stair.y = raw(stair.x, stair.z) - 2;
  const L = { seed, m, h, lava, n, fbm, ring, river, trail, stones, way, stair, fall, breach: ba, lip, trees: null, maps: null };
  cache.set(seed, L); if (cache.size > 3) cache.delete(cache.keys().next().value);
  return L;
}

/** The bearings from the ring (times the side it is on) along which its fires can be seen from inside the forest. */
export const SIGHTS = [0.35, 0.8, 1.25, 1.7, 2.1];
/** How thick the forest stands at a place, 0..1. */
const wood = (L, x, z, y, lv) => {
  if (y < 0.9 || lv.d < 9) return 0;
  const q = Math.hypot(x - L.ring.x, z - L.ring.z), sa = Math.atan2(z - L.ring.z, x - L.ring.x), t = x > 520 ? near(L.trail, x, z).d : 99, st = Math.hypot(x - L.stair.x, z - L.stair.z);
  const gap = q > 95 ? 1 : SIGHTS.reduce((m, a) => { const d = Math.cos(sa - a * L.m) > 0 ? Math.abs(Math.sin(sa - a * L.m)) * q : 99; return Math.min(m, sm(1.5, 3.4, d)); }, 1); // a few ways through the trees to the ring
  return gap * (Math.abs(z - L.fall.z) < 17 && x > L.lip - 45 && x < LAKE.x ? 0 : 1) * sm(23, 31, q) * sm(3.4, 6, t) * sm(17, 24, st) * sm(9, 22, lv.d) * sm(150, 78, y - (Math.hypot(x, z) > 900 ? 400 : 0) + 40 * L.n(x * 0.012, z * 0.012)) * sm(0.9, 2, y) * (Math.abs(z - L.fall.z) < 7 && x < L.lip + 5 && x > L.lip - 40 ? 0 : 1);
};

/** The two maps every ground pixel reads: A normal x, z, how far from the lava, the forest over it; B the lava's way down (in km), its heat on the air, its direction. */
export function mapsOf(L) {
  const N = MAP, H = new Float32Array(N * N), A = new Float32Array(N * N * 4), B = new Float32Array(N * N * 4), st = (2 * EXT) / N;
  for (let k = 0, i = 0; k < N; k++) for (let g = 0; g < N; g++, i++) {
    const x = -EXT + (g + 0.5) * st, z = -EXT + (k + 0.5) * st, lv = L.lava(x, z), y = L.h(x, z, lv); H[i] = y;
    A[i * 4 + 2] = Math.min(60, lv.d); A[i * 4 + 3] = wood(L, x, z, y, lv); B[i * 4] = lv.s / 1000; B[i * 4 + 1] = Math.exp(-Math.max(0, lv.d) / 17); B[i * 4 + 2] = lv.tx; B[i * 4 + 3] = lv.tz;
  }
  for (let k = 0, i = 0; k < N; k++) for (let g = 0; g < N; g++, i++) { const a = H[k * N + Math.max(0, g - 1)], b = H[k * N + Math.min(N - 1, g + 1)], c = H[Math.max(0, k - 1) * N + g], d = H[Math.min(N - 1, k + 1) * N + g], nx = (a - b) / (2 * st), nz = (c - d) / (2 * st), l = Math.hypot(nx, nz, 1); A[i * 4] = nx / l; A[i * 4 + 1] = nz / l; }
  return { A, B };
}

/** The ground as a mesh: squares of four metres in the middle, wider toward the hills. */
export function groundMesh(L, n = 520) {
  const P = new Float32Array((n + 1) ** 2 * 3), I = new Uint32Array(n * n * 6), w = (i) => { const u = (2 * i) / n - 1; return 2500 * (0.42 * u + 0.58 * u ** 3); };
  for (let k = 0, o = 0; k <= n; k++) for (let i = 0; i <= n; i++, o += 3) { const x = 260 + w(i), z = w(k); P[o] = x; P[o + 1] = L.h(x, z); P[o + 2] = z; }
  for (let k = 0, o = 0; k < n; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; I[o++] = a; I[o++] = a + 1; I[o++] = b; I[o++] = a + 1; I[o++] = b + 1; I[o++] = b; }
  return { P, I };
}

export const CHUNK = 90, KINDS = 3; // broad crowns, tall ones, palms
/** Every tree, in squares of CHUNK metres: { x, z, y, lists: [Float32Array of (x, y, z, height, turn, girth, shade, hash) per kind] }. */
export function treesOf(L) {
  const cells = new Map(), r = random(L.seed * 31 + 5);
  const put = (x, z, big) => {
    const lv = L.lava(x, z), y = L.h(x, z, lv), w = wood(L, x, z, y, lv); if (r() > w) return;
    const shore = x > 540 && y < 6.5, u = r(), k = u < (shore ? 0.5 : 0.07) ? 2 : u > 0.83 ? 1 : 0, h = (k === 2 ? 11 + 9 * r() : k === 1 ? 29 + 13 * r() : 17 + 13 * r()) * big * (0.72 + 0.28 * w) * (x > L.lip - 110 && x < L.lip + 40 && Math.abs(z) < 260 ? 0.55 : 1); // low along the cliff's lip: the mountain is seen over it from the water
    const id = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`; let c = cells.get(id); if (!c) cells.set(id, (c = { x: (Math.floor(x / CHUNK) + 0.5) * CHUNK, z: (Math.floor(z / CHUNK) + 0.5) * CHUNK, y, lists: [[], [], []] }));
    c.lists[k].push(x, y - 0.4, z, h, r() * 6.283, h * (k === 2 ? 1 : k === 1 ? 0.8 : 1.12) * (0.85 + 0.35 * r()), r(), r());
  };
  const grid = (step, from, to, big) => { for (let z = -to; z < to; z += step) for (let x = -to; x < to; x += step) { const X = 300 + x + r() * step * 0.95, Z = z + r() * step * 0.95, d = Math.hypot(X - 300, Z); if (d >= from && d < to) put(X, Z, big); } };
  grid(9, 0, 900, 1); grid(15, 900, 1750, 1.35);
  return [...cells.values()].map((c) => ({ ...c, lists: c.lists.map((l) => new Float32Array(l)) }));
}
