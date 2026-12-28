// What stands in kaiju-spatial's street, built each frame as plain numbers: the monster's anatomy, the army, the city.
// Every solid thing is a box, a ball, a tube or the shell, stretched and turned (20 numbers each); a house is 16.
import { clamp, lerp } from '../kit.mjs';
import { hash } from '../kaiju.mjs';

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => times(a, 1 / (len(a) || 1));
const TAU = Math.PI * 2, PAINT = 0, SHELL = 1, LIGHT = 2, STONE = 3, LEAVES = 4;

/**
 * The list solid things are put on: `box(at, x, y, z, colour, { mat, glow, heat, p, seed })`, x y z its half axes; `rod`
 * runs a tube from one point to another. Thousands go on it every frame, so this part is written out in plain numbers and
 * makes nothing for the collector to clear up.
 */
export function stage(eye, fwd) { // what is well behind the eye is left out: far enough that its shadow is behind it too
  const list = (n) => ({ a: new Float32Array(n * 20), n: 0 }), all = { box: list(64), tube: list(64), ball: list(64), shell: list(8) }, none = {};
  const behind = (x, y, z) => !!eye && (x - eye[0]) * fwd[0] + (y - eye[1]) * fwd[1] + (z - eye[2]) * fwd[2] < -0.6;
  const put = (L, xx, xy, xz, yx, yy, yz, zx, zy, zz, ax, ay, az, col, o, p) => {
    if (L.n + 20 > L.a.length) { const a = new Float32Array(L.a.length * 2); a.set(L.a); L.a = a; }
    const a = L.a, n = L.n; L.n = n + 20;
    a[n] = xx; a[n + 1] = xy; a[n + 2] = xz; a[n + 3] = o.mat ?? PAINT; a[n + 4] = yx; a[n + 5] = yy; a[n + 6] = yz; a[n + 7] = p; a[n + 8] = zx; a[n + 9] = zy; a[n + 10] = zz; a[n + 11] = o.heat ?? 0;
    a[n + 12] = ax; a[n + 13] = ay; a[n + 14] = az; a[n + 15] = o.seed ?? 0; a[n + 16] = col[0]; a[n + 17] = col[1]; a[n + 18] = col[2]; a[n + 19] = o.glow ?? 0;
  };
  const thing = (L) => (at, x, y, z, col, o = none) => { if (!behind(at[0], at[1], at[2])) put(L, x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2], at[0], at[1], at[2], col, o, o.p ?? 1); };
  const rod = (ax, ay, az, bx, by, bz, ra, rb, col, o) => {
    if (behind(ax, ay, az)) return;
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, stand = Math.abs(dy) < 0.9 * l; // x is y cross (0,1,0), or cross (1,0,0) where the rod stands up
    let xx = stand ? -dz : 0, xy = stand ? 0 : dz, xz = stand ? dx : -dy; const k = 1 / (Math.sqrt(xx * xx + xy * xy + xz * xz) || 1); xx *= k; xy *= k; xz *= k;
    let zx = xy * dz - xz * dy, zy = xz * dx - xx * dz, zz = xx * dy - xy * dx; const q = ra / (Math.sqrt(zx * zx + zy * zy + zz * zz) || 1);
    put(all.tube, xx * ra, xy * ra, xz * ra, dx * 0.5, dy * 0.5, dz * 0.5, zx * q, zy * q, zz * q, ax + dx * 0.5, ay + dy * 0.5, az + dz * 0.5, col, o, rb / ra);
  };
  const orb = (x, y, z, r, col, o) => { if (!behind(x, y, z)) put(all.ball, r, 0, 0, 0, r, 0, 0, 0, r, x, y, z, col, o, o.p ?? 1); };
  const G = { get lists() { return Object.fromEntries(Object.entries(all).map(([k, L]) => [k, L.a.subarray(0, L.n)])); }, box: thing(all.box), tube: thing(all.tube), ball: thing(all.ball), shell: thing(all.shell) };
  G.rod = (a, b, ra, rb, col, o = none) => rod(a[0], a[1], a[2], b[0], b[1], b[2], ra, rb, col, o);
  G.orb = (at, r, col, o = none) => orb(at[0], at[1], at[2], r, col, o);
  /** The same calls in a frame of its own: a place, a heading round y, and a scale; `tilt` leans it. */
  G.at = (o, yaw, k = 1, tilt = 0) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tilt) * k, st = Math.sin(tilt) * k, Xx = c * ct, Xy = st, Xz = -s * ct, Yx = -c * st, Yy = ct, Yz = s * st, Zx = s * k, Zz = c * k;
    const X = (x, y, z) => Xx * x + Yx * y + Zx * z, Y = (x, y) => Xy * x + Yy * y, Z = (x, y, z) => Xz * x + Yz * y + Zz * z, pt = (p) => [o[0] + X(p[0], p[1], p[2]), o[1] + Y(p[0], p[1]), o[2] + Z(p[0], p[1], p[2])];
    const wrap = (L) => (at, x, y, z, col, opt = none) => {
      const px = o[0] + X(at[0], at[1], at[2]), py = o[1] + Y(at[0], at[1]), pz = o[2] + Z(at[0], at[1], at[2]); if (behind(px, py, pz)) return;
      const nx = typeof x === 'number', ny = typeof y === 'number', nz = typeof z === 'number', x0 = nx ? x : x[0], x1 = nx ? 0 : x[1], x2 = nx ? 0 : x[2], y0 = ny ? 0 : y[0], y1 = ny ? y : y[1], y2 = ny ? 0 : y[2], z0 = nz ? 0 : z[0], z1 = nz ? 0 : z[1], z2 = nz ? z : z[2];
      put(L, X(x0, x1, x2), Y(x0, x1), Z(x0, x1, x2), X(y0, y1, y2), Y(y0, y1), Z(y0, y1, y2), X(z0, z1, z2), Y(z0, z1), Z(z0, z1, z2), px, py, pz, col, opt, opt.p ?? 1);
    };
    return { pt, box: wrap(all.box), ball: wrap(all.ball), tube: wrap(all.tube), shell: wrap(all.shell),
      orb: (p, r, col, opt = none) => orb(o[0] + X(p[0], p[1], p[2]), o[1] + Y(p[0], p[1]), o[2] + Z(p[0], p[1], p[2]), r * k, col, opt),
      rod: (a, b, ra, rb, col, opt = none) => rod(o[0] + X(a[0], a[1], a[2]), o[1] + Y(a[0], a[1]), o[2] + Z(a[0], a[1], a[2]), o[0] + X(b[0], b[1], b[2]), o[1] + Y(b[0], b[1]), o[2] + Z(b[0], b[1], b[2]), ra * k, rb * k, col, opt) };
  };
  return G;
}

// ---------- the monster ----------
/**
 * `m`: at (the ground under its middle), rise (how high the shell's middle is), lean, roll, feet (four { at }), hips, the
 * tail's root, bend and tip, roar, charge, flinch, glow (its own light, 0..1), col, plate, line (colours). Returns where
 * its visor and its rim lights are, for what they light.
 */
export function monster(G, m) {
  const chitin = { mat: SHELL, heat: 0 }, rimLights = [];
  const cr = Math.cos(m.roll), sr = Math.sin(m.roll), B0 = 1.24, at_ = (p) => { const y = p[1] * cr - p[2] * sr, z = p[1] * sr + p[2] * cr; return [m.at[0] + p[0] - m.lean * (m.rise + y), m.rise + y, m.at[2] + z]; }, body = (p) => at_(times(p, B0)), axis = (v) => sub(body(v), body([0, 0, 0]));
  G.shell(at_([0, 0, 0]), axis([1, 0, 0]), axis([0, 1, 0]), axis([0, 0, 1]), m.col, { ...chitin, seed: 3, heat: m.heat });
  // under the shell: the gills, plate on plate, and what of its light shows between them
  for (let i = 0; i < 7; i++) { const x = 0.10 - i * 0.045, w = 0.13 * Math.sin(0.7 + i * 0.32); G.ball(body([x, -0.055 - 0.006 * (i % 2), 0]), axis([0.030, -0.008, 0]), axis([0.004, 0.016, 0]), axis([0, 0, w]), m.plate, { ...chitin, seed: 10 + i, heat: m.heat * 1.4 }); }
  // the visor: a slit round the front of the shell, under its brow; jaws beneath
  const slit = [];
  for (let i = -5; i <= 5; i++) { const a = i * 0.135, r = [0.262 * Math.cos(a) + 0.012, -0.040, 0.235 * Math.sin(a)], t = [-0.262 * Math.sin(a), 0, 0.235 * Math.cos(a)], k = 0.0185; slit.push(body(r)); G.box(body(r), axis([0.006, 0, 0]), axis([0, (0.0050 + 0.010 * m.roar) * (1 - 0.6 * m.flinch), 0]), axis(times(unit(t), k)), m.line, { mat: LIGHT, glow: (2.2 + 5 * m.roar) * m.glow }); }
  for (const z of [-1, 1]) for (let j = 0; j < 3; j++) { const a = [0.20 - j * 0.035, -0.055, z * (0.05 + 0.03 * j)], b = [0.285 - j * 0.03 - 0.02 * m.roar, -0.115 - 0.012 * j - 0.02 * m.roar, z * (0.030 + 0.04 * j)]; G.rod(body(a), body(b), 0.016, 0.009, m.plate, { ...chitin, seed: 30 + j }); G.rod(body(b), body(add(b, [0.03, -0.035 - 0.01 * m.roar, -z * 0.012])), 0.0095, 0.001, m.bone, { ...chitin, seed: 34 + j }); }
  // the lights along its rim, lit one by one from the back as it charges
  for (const z of [-1, 1]) for (let i = 0; i < 6; i++) { const a = Math.PI * (0.80 - 0.118 * i), p = [0.286 * Math.cos(a), -0.014, z * 0.256 * Math.sin(a) * (1 - 0.18 * Math.max(0, -Math.cos(a)))], on = m.charge * 6 > i ? 1 : 0; G.ball(body(p), axis([0.0085, 0, 0]), axis([0, 0.0065, 0]), axis([0, 0, 0.0085]), m.line, { mat: LIGHT, glow: (0.10 + 6 * on) * m.glow }); if (on) rimLights.push(body(add(p, [0, 0, z * 0.02]))); }
  for (let i = 0; i < 9; i++) { const x = 0.17 - i * 0.047, y = 0.155 * (1 - Math.min(0.98, Math.abs(x) / 0.29) ** 2.6) ** 0.72 * (x < 0 ? 0.80 : 0.97); G.rod(body([x, y, 0]), body([x - 0.030, y + 0.030 + 0.018 * Math.sin(i * 0.5), 0]), 0.011, 0.001, m.plate, { ...chitin, seed: 50 + i }); } // the crest

  // the legs: two bones and a spiked foot, the knee carried up and out
  m.feet.forEach((f, i) => {
    const hip = at_(m.hips[i]), F = f.at, d = sub(F, hip), r = clamp(len(d), 0.12, 0.84), n = unit(d), side = Math.sign(m.hips[i][2]), A = 0.31, B = 0.56, fore = Math.sign(m.hips[i][0]);
    const a = (A * A + r * r - B * B) / (2 * r), h = Math.sqrt(Math.max(0, A * A - a * a)), pole = [fore * 0.75, 1, side * 0.55], out = unit(sub(pole, times(n, dot(pole, n)))), knee = add(add(hip, n, a), out, h), ankle = add(F, [0, 0.034, 0]);
    // each bone in overlapping sleeves of plate, narrowing to its joint, a row of thorns along its outer edge and a spur at the knee
    const bone = (a, b_, r0, r1, n_, key) => { const v = sub(b_, a), l = len(v), y = unit(v), z = unit(cross(y, out)), x = cross(z, y); for (let k = 0; k < n_; k++) { const t0 = k / n_, r = lerp(r0, r1, t0), p = add(a, v, t0 + 0.5 / n_); G.rod(add(a, v, t0 - 0.02), add(a, v, t0 + 1.18 / n_), r * 0.80, r * (k === n_ - 1 ? 0.80 : 1.10), k % 2 ? m.plate : m.col, { ...chitin, seed: key + k, heat: m.heat }); const s = r * (1.7 + 0.8 * hash(key, k)); if (!m.far) for (const e of [-0.45, 0.45]) { const o = unit(add(x, z, e)), foot = add(p, o, r * 0.7); G.rod(foot, add(add(foot, o, s), y, s * 0.55), r * 0.34, 0.0006, m.bone, { ...chitin, seed: key + 20 + k }); } } return l; };
    G.orb(hip, 0.050, m.col, { ...chitin, seed: 60 + i }); bone(hip, knee, 0.042, 0.025, 5, 200 + i * 40); G.orb(knee, 0.027, m.plate, { ...chitin, seed: 68 + i }); G.rod(add(knee, out, 0.012), add(add(knee, out, 0.085), n, -0.030), 0.019, 0.001, m.bone, { ...chitin, seed: 70 + i });
    const mid = add(mix(knee, ankle, 0.42), out, 0.042); bone(knee, mid, 0.026, 0.021, 3, 220 + i * 40); G.orb(mid, 0.0215, m.col, { ...chitin, seed: 74 + i }); bone(mid, ankle, 0.0205, 0.0105, 4, 230 + i * 40); G.orb(ankle, 0.0145, m.plate, { ...chitin, seed: 78 + i });
    for (let j = 0; j < 4; j++) { const w = j * TAU / 4 + 0.5 + i, tip = [F[0] + 0.064 * Math.cos(w), F[1], F[2] + 0.064 * Math.sin(w)], bow = [F[0] + 0.034 * Math.cos(w), F[1] + 0.034, F[2] + 0.034 * Math.sin(w)]; G.rod(ankle, bow, 0.0115, 0.0105, m.plate, { ...chitin, seed: 88 + j }); G.rod(bow, tip, 0.0105, 0.001, m.bone, { ...chitin, seed: 90 + j }); }
  });

  // the tail: rings of it over its back, spined, and the club
  const [R, K, T] = m.tail, on = (t) => { const q = 1 - t; return add(add(times(R, q * q), K, 2 * q * t), T, t * t); }, N = 19;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), p = on(t), along = unit(sub(on(Math.min(1, t + 0.02)), on(Math.max(0, t - 0.02)))), rad = lerp(0.060, 0.025, t ** 0.8), sideways = unit(cross(along, Math.abs(along[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])), top = cross(sideways, along), step = (len(sub(R, K)) + len(sub(K, T))) / N * 0.62;
    G.ball(p, times(along, Math.max(rad * 0.62, step)), times(top, rad), times(sideways, rad * 1.1), i % 2 ? m.plate : m.col, { ...chitin, p: 0.86, seed: 100 + i, heat: m.heat * (0.5 + t) });
    if (i % 2 === 0) for (const z of [-0.6, 0.6]) { const o = unit(add(top, sideways, z)); G.rod(add(p, o, rad * 0.7), add(add(p, o, rad * 1.75), along, -0.012), rad * 0.26, 0.001, m.bone, { ...chitin, seed: 130 + i }); }
  }
  const spin = m.turn; G.orb(T, 0.052, m.plate, { ...chitin, p: 0.9, seed: 150, heat: m.heat * 2.5 });
  for (let i = 0; i < 18; i++) { const y = 1 - (2 * (i + 0.5)) / 18, q = Math.sqrt(1 - y * y), a = i * 2.39996 + spin, d = [q * Math.cos(a), y, q * Math.sin(a)]; G.rod(add(T, d, 0.040), add(T, d, 0.100 + 0.012 * (i % 3)), 0.0155, 0.001, m.bone, { ...chitin, seed: 151 + i }); }
  return { visor: slit[5], slit, rimLights };
}

// ---------- the army ----------
const OLIVE = [0.060, 0.066, 0.036], DARK = [0.012, 0.013, 0.014], BURNT = [0.014, 0.012, 0.011];
/** A tank facing `yaw`, its gun laid on `aim` (or knocked about, when it is a wreck). Returns the muzzle. */
export function tank(G, at, yaw, aim, { wreck = false, seed = 0, run = 0 } = {}) {
  const col = wreck ? BURNT : OLIVE, o = { seed }, T = G.at(at, yaw, 1.15, wreck ? 0.10 * (hash(seed, 3) - 0.5) : 0), low = wreck ? 0.7 : 1;
  T.box([0, 0.022 * low, 0], 0.062, 0.0085, 0.024, col, o); T.box([0.064, 0.0205 * low, 0], [0.013, -0.006, 0], [0.003, 0.0060, 0], 0.024, col, o); T.box([-0.060, 0.025 * low, 0], 0.008, 0.0075, 0.022, col, o);
  for (const z of [-0.031, 0.031]) { T.ball([0, 0.0125, z], 0.071, 0.0125, 0.0078, DARK, { p: 0.42, seed: seed + 1 }); T.box([0, 0.0275 * low, z], 0.066, 0.0016, 0.0088, col, o); for (let i = 0; i < 6; i++) T.tube([-0.050 + i * 0.020, 0.0105, z + Math.sign(z) * 0.0066], [0.0082, 0, 0], [0, 0, 0.0024], [0, 0.0082, 0], wreck ? BURNT : [0.035, 0.038, 0.024], { seed: seed + i }); if (!wreck) for (let i = 0; i < 9; i++) T.box([-0.064 + ((i * 0.0155 + run) % 0.14), 0.0258, z], 0.0022, 0.0006, 0.0082, [0.02, 0.02, 0.02], o); }
  const top = T.pt([-0.004, 0.040 * low, 0]), d = wreck ? [Math.cos(yaw + 1.2), -0.12, -Math.sin(yaw + 1.2)] : sub(aim, top), ty = Math.atan2(-d[2], d[0]), U = G.at(top, ty, 1.15), up = Math.atan2(d[1], Math.hypot(d[0], d[2]));
  U.ball([0, 0, 0], 0.036, 0.0125, 0.026, col, { p: 0.55, seed: seed + 5 }); U.box([-0.034, 0.001, 0], 0.012, 0.008, 0.019, col, o); U.ball([0.032, 0.001, 0], 0.012, 0.009, 0.011, col, { p: 0.6 }); U.tube([-0.008, 0.0145, 0.008], 0.0075, 0.0035, 0.0075, col, o); U.rod([-0.024, 0.01, -0.014], [-0.034, 0.066, -0.014], 0.0007, 0.0004, DARK); U.box([0.004, 0.019, 0.008], 0.013, 0.0014, 0.0014, DARK);
  const m = [0.034 + 0.094 * Math.cos(up), 0.001 + 0.094 * Math.sin(up), 0], b = [0.034, 0.001, 0]; U.rod(b, m, 0.0040, 0.0030, col, o); U.rod(mix(b, m, 0.86), mix(b, m, 1.02), 0.0056, 0.0056, col, o); U.rod(mix(b, m, 0.42), mix(b, m, 0.55), 0.0056, 0.0056, col, o);
  if (!wreck) for (const z of [-0.019, 0.019]) T.box([0.0775, 0.019, z], 0.0010, 0.0022, 0.0030, [1, 0.85, 0.55], { mat: LIGHT, glow: 2.4 });
  return U.pt(m);
}
export function heli(G, at, yaw, t, i, pitch) {
  const T = G.at(at, yaw, 1.62, clamp(pitch, -0.35, 0.25)), c = [0.040, 0.045, 0.034];
  T.ball([0, 0, 0], 0.042, 0.017, 0.015, c, { p: 0.8, seed: i }); T.ball([0.026, 0.004, 0], 0.017, 0.012, 0.0125, [0.015, 0.03, 0.04], { p: 0.85, seed: i }); T.rod([-0.03, 0.004, 0], [-0.115, 0.010, 0], 0.0085, 0.0034, c); T.box([-0.116, 0.022, 0], [0.007, 0.003, 0], [-0.006, 0.013, 0], 0.0012, c); T.box([-0.104, 0.010, 0], 0.006, 0.001, 0.017, c); T.rod([0, 0.015, 0], [0, 0.028, 0], 0.0030, 0.0022, DARK); T.ball([-0.006, 0.0155, 0], 0.020, 0.0075, 0.009, c, { p: 0.7 });
  for (let j = 0; j < 4; j++) { const a = t * 31 + i + (j * TAU) / 4; T.box([0.045 * Math.cos(a), 0.0285, 0.045 * Math.sin(a)], [0.045 * Math.cos(a), 0, 0.045 * Math.sin(a)], 0.0006, [-0.0030 * Math.sin(a), 0, 0.0030 * Math.cos(a)], DARK); const b = t * 47 + (j * TAU) / 4; if (j < 2) T.box([-0.117, 0.024, 0.0045], [0.016 * Math.cos(b), 0.016 * Math.sin(b), 0], [-0.0014 * Math.sin(b), 0.0014 * Math.cos(b), 0], 0.0005, DARK); }
  for (const z of [-0.016, 0.016]) { T.rod([-0.03, -0.024, z], [0.036, -0.024, z], 0.0013, 0.0013, DARK); T.rod([-0.014, -0.010, z * 0.7], [-0.014, -0.024, z], 0.0011, 0.0011, DARK); T.rod([0.016, -0.010, z * 0.7], [0.016, -0.024, z], 0.0011, 0.0011, DARK); T.box([0.004, -0.002, z * 1.5], 0.012, 0.002, 0.008, c); T.rod([-0.008, -0.006, z * 1.9], [0.018, -0.006, z * 1.9], 0.0045, 0.0045, DARK); }
  T.ball([-0.117, 0.036, 0], 0.0022, 0.0022, 0.0022, [1, 0.06, 0.03], { mat: LIGHT, glow: Math.sin(t * 6 + i * 2) > 0.3 ? 8 : 0.2 });
  return T.pt([0.03, -0.012, 0]);
}
export function jet(G, at, pitch, roll) { // flies toward -x
  const c = [0.13, 0.14, 0.155], T = G.at(at, Math.PI, 2, pitch), cr = Math.cos(roll), sr = Math.sin(roll), w = (p) => [p[0], p[1] * cr - p[2] * sr, p[1] * sr + p[2] * cr], rod = (a, b, ra, rb, col, o) => T.rod(w(a), w(b), ra, rb, col, o), box = (a, x, y, z, col) => T.box(w(a), w(x), w(y), w(z), col);
  rod([-0.075, 0, 0], [0.030, 0, 0], 0.0105, 0.0100, c); rod([0.030, 0, 0], [0.098, -0.002, 0], 0.0100, 0.0008, c); T.ball(w([0.030, 0.008, 0]), 0.021, 0.0062, 0.0052, [0.02, 0.05, 0.07], { p: 0.9 });
  for (const z of [-1, 1]) { box([-0.022, 0, z * 0.032], [0.020, 0, 0], [0, 0.0009, 0], [-0.020, 0, z * 0.026], c); box([-0.070, 0.001, z * 0.019], [0.010, 0, 0], [0, 0.0008, 0], [-0.010, 0, z * 0.013], c); box([-0.064, 0.019, z * 0.009], [0.011, 0, 0], [-0.011, 0.014, z * 0.004], [0, 0, 0.0008], c); rod([0.012, -0.004, z * 0.012], [-0.05, -0.002, z * 0.010], 0.0062, 0.0062, c); }
  T.rod(w([-0.075, 0, 0]), w([-0.082, 0, 0]), 0.0085, 0.0078, [1, 0.55, 0.2], { mat: LIGHT, glow: 6 });
  return T.pt(w([-0.083, 0, 0]));
}
/** A searchlight truck, its lamp turned on `aim`. Returns the lamp's place and which way it looks. */
export function truck(G, at, yaw, aim) {
  const T = G.at(at, yaw, 1.28), c = OLIVE; T.box([-0.012, 0.021, 0], 0.046, 0.0035, 0.018, c); T.box([0.047, 0.031, 0], 0.013, 0.015, 0.017, c); T.box([0.0605, 0.036, 0], 0.0006, 0.006, 0.014, [0.02, 0.04, 0.05]);
  for (const x of [-0.042, -0.018, 0.044]) for (const z of [-0.018, 0.018]) T.tube([x, 0.0105, z], [0.0105, 0, 0], [0, 0, 0.0038], [0, 0.0105, 0], DARK);
  const p = T.pt([-0.016, 0.062, 0]), d = unit(sub(aim, p)); T.rod([-0.016, 0.024, 0], [-0.016, 0.044, 0], 0.010, 0.007, c); G.rod(add(p, d, -0.024), add(p, d, 0.016), 0.019, 0.026, [0.05, 0.055, 0.045]); G.rod(add(p, d, 0.0155), add(p, d, 0.0175), 0.0235, 0.0235, [1, 0.96, 0.86], { mat: LIGHT, glow: 14 });
  return [add(p, d, 0.02), d];
}
/** Two legs with a knee each, stepped by how far he has gone, so a foot that is down stays where it is. */
function legs(T, { went, stride, duty, m, hip, lift, down = false, c, o }) {
  const B = 0.0106;
  for (const z of [-1, 1]) {
    const q = (((went / stride + (z > 0 ? 0.5 : 0)) % 1) + 1) % 1, u = (q - duty) / (1 - duty), foot = [(q < duty ? stride * (duty / 2 - q) : stride * duty * (u * u * (3 - 2 * u) - 0.5)) * m + (1 - m) * z * (down ? 0.0060 : 0.0022), 0.0012 + (q < duty ? 0 : lift * Math.sin(Math.PI * u) * m), z * 0.0026], h = [0, hip, z * 0.0016], d = sub(foot, h), l = len(d), out = Math.sqrt(Math.max(0, B * B - l * l / 4)), kn = add(mix(h, foot, 0.5), unit([-d[1], d[0], 0]), out);
    T.rod(h, kn, 0.0023, 0.0017, c, o); T.rod(kn, foot, 0.0016, 0.0013, c, o); T.box([foot[0] + 0.0010, foot[1] - 0.0004, foot[2]], 0.0024, 0.0008, 0.0011, DARK);
  }
}
export function soldier(G, at, yaw, { m, run, went, down, seed: i }) { // m how far he is into moving; went how far he has gone, which places his feet
  const T = G.at(at, yaw), c = [0.045, 0.050, 0.030], o = { seed: i }, skin = [0.16, 0.10, 0.07], stride = run ? 0.052 : 0.034, duty = run ? 0.38 : 0.58, hip = lerp(down ? 0.0128 : 0.0196, 0.0186, m), lean = (run ? 0.0045 : 0.0010) * m, y = (v) => v - 0.0196 + hip;
  legs(T, { went, stride, duty, m, hip, lift: run ? 0.0085 : 0.0035, down, c, o });
  T.rod([0, y(0.0185), 0], [0.0010 + lean, y(0.0325), 0], 0.0027, 0.0037, c, o); T.box([-0.0036 + lean * 0.7, y(0.0275), 0], 0.0018, 0.0042, 0.0030, [0.035, 0.035, 0.022], o); T.rod([0.0012 + lean, y(0.0325), 0], [0.0016 + lean * 1.2, y(0.0362), 0], 0.0012, 0.0012, skin);
  T.ball([0.0020 + lean * 1.3, y(0.0376), 0], 0.0020, 0.0024, 0.0018, skin); T.ball([0.0017 + lean * 1.3, y(0.0390), 0], 0.0030, 0.0021, 0.0027, [0.05, 0.055, 0.035], o);
  const low = 0.0050 * m, at_ = (x, v, z) => [x + lean, y(v - low * (x > 0.004 ? 1 : 0.4)), z]; // the rifle: up when he fires, across him when he moves
  for (const [z, hx] of [[-1, 0.0115], [1, 0.0055]]) { const el = at_(0.0030 + 0.0010 * z, 0.0265, z * 0.0046); T.rod([0.0010 + lean, y(0.0318), z * 0.0036], el, 0.0014, 0.0012, c, o); T.rod(el, at_(hx, 0.0322, 0.0012), 0.0012, 0.0009, c, o); }
  T.rod(at_(-0.001, 0.0325, 0.0016), at_(0.012, 0.0332, 0.001), 0.0011, 0.0008, DARK); T.rod(at_(0.012, 0.0332, 0.001), at_(0.021, 0.0336, 0.001), 0.0005, 0.0004, DARK);
  return T.pt([0.022, y(0.0335), 0.001]);
}
/** Somebody running for their life. */
export function runner(G, at, yaw, went, seed) {
  const q = (n) => hash(seed, n + 70), k = 0.86 + 0.18 * q(0), T = G.at(at, yaw, k), o = { seed: q(1) * 9 }, top = [[0.20, 0.03, 0.025], [0.04, 0.07, 0.20], [0.24, 0.22, 0.19], [0.05, 0.12, 0.06], [0.24, 0.15, 0.03], [0.05, 0.05, 0.055], [0.20, 0.07, 0.12]][Math.floor(q(2) * 7)], legs_ = [[0.025, 0.03, 0.055], [0.045, 0.04, 0.03], [0.02, 0.02, 0.022]][Math.floor(q(3) * 3)], skin = times([0.24, 0.15, 0.10], 0.35 + 0.75 * q(4)), w = went / 0.052 * TAU, up = q(5) < 0.3;
  legs(T, { went: went / k, stride: 0.052, duty: 0.38, m: 1, hip: 0.0188, lift: 0.0085, c: legs_, o });
  T.rod([0, 0.0180, 0], [0.0045, 0.0322, 0], 0.0026, 0.0034, top, o); T.ball([0.0066, 0.0378, 0], 0.0021, 0.0026, 0.0019, skin); T.ball([0.0060, 0.0390, 0], 0.0023, 0.0018, 0.0021, times([0.09, 0.06, 0.03], 0.3 + q(6)));
  for (const z of [-1, 1]) { const a = Math.sin(w + (z > 0 ? Math.PI : 0)), el = up ? [0.0060, 0.0385, z * 0.0062] : [0.0035 - 0.0055 * a, 0.0262, z * 0.0052], hand = up ? [0.0080 + 0.0015 * a, 0.0460, z * 0.0048] : [el[0] + 0.0062, 0.0270 - 0.0030 * a, z * 0.0040]; T.rod([0.0042, 0.0316, z * 0.0036], el, 0.0013, 0.0011, top, o); T.rod(el, hand, 0.0010, 0.0008, skin); }
}
export function car(G, at, yaw, seed, flat) {
  const v = 0.25 + 0.75 * hash(seed, 1), c = [[0.10, 0.012, 0.010], [0.02, 0.035, 0.08], [0.10, 0.10, 0.10], [0.012, 0.012, 0.014], [0.09, 0.07, 0.02]][Math.floor(hash(seed, 2) * 5)].map((x) => x * v * 2.2), T = G.at(at, yaw, 1, flat ? 0.06 : 0), k = flat ? 0.38 : 1;
  T.ball([0, 0.0140 * k, 0], 0.052, 0.0088 * k, 0.0205, c, { p: 0.45, seed }); T.ball([-0.004, 0.0240 * k, 0], 0.028, 0.0095 * k, 0.0170, flat ? c : [0.012, 0.016, 0.020], { p: 0.55, seed }); if (!flat) T.box([-0.004, 0.0326, 0], 0.017, 0.0009, 0.0135, c);
  for (const x of [-0.031, 0.031]) for (const z of [-0.019, 0.019]) T.tube([x, 0.0082 * (flat ? 0.7 : 1), z], [0.0082, 0, 0], [0, 0, 0.0030], [0, 0.0082, 0], DARK);
}
/** A street tree: a trunk, boughs, and a crown of many small clumps. `down` 0 standing .. 1 on its side; `bare` burnt of its leaves; `sway` leans the crown. */
export function tree(G, at, seed, { down, bare, sway }) {
  const q = (n) => hash(seed, n + 40), k = 0.85 + 0.5 * q(0), T = G.at(at, q(1) * TAU, k, -1.45 * down), bark = bare ? [0.012, 0.011, 0.010] : [0.050, 0.036, 0.024], o = { mat: STONE, seed: q(2) * 9 }, fork = [0.004 + sway * 0.3, 0.085, 0], leaf = mix([0.030, 0.062, 0.018], [0.085, 0.070, 0.018], q(3) ** 2);
  T.rod([0, -0.01, 0], fork, 0.0062, 0.0042, bark, o);
  for (let j = 0; j < 6; j++) { const a = j * 2.4 + q(4) * 6, r = 0.026 + 0.018 * q(10 + j), tip = [fork[0] + r * Math.cos(a) + sway * 0.6, 0.120 + 0.035 * q(20 + j), r * Math.sin(a)]; T.rod(fork, tip, 0.0030, 0.0008, bark, o); if (bare) { T.rod(mix(fork, tip, 0.6), add(tip, [0.016 * Math.cos(a + 1), 0.012, 0.016 * Math.sin(a + 1)]), 0.0014, 0.0004, bark, o); continue; }
    for (let i = 0; i < 3; i++) { const h = (n) => q(30 + j * 9 + i * 3 + n) - 0.5, s = 0.019 + 0.011 * q(90 + j * 3 + i); T.ball([tip[0] + h(0) * 0.036 + sway * 0.4, tip[1] + 0.006 + h(1) * 0.034, tip[2] + h(2) * 0.036], [s, s * 0.25, 0], [-s * 0.2, s * 0.74, 0], [0, 0, s], times(leaf, 0.65 + 0.8 * q(60 + j * 3 + i)), { mat: LEAVES, seed: j + i * 3 }); } }
}
export function lamp(G, x, z, on) { // a street lamp, its arm out over the road
  const c = [0.03, 0.032, 0.034], h = 0.165; G.rod([x, 0, z], [x, h, z], 0.0030, 0.0018, c); G.rod([x, h, z], [x, h + 0.012, z + 0.045], 0.0018, 0.0014, c); G.box([x, h + 0.010, z + 0.052], [0.005, 0, 0], [0, 0.0018, 0], [0, 0, 0.012], c);
  if (on) G.box([x, h + 0.0076, z + 0.052], [0.0036, 0, 0], [0, 0.0006, 0], [0, 0, 0.010], [1, 0.72, 0.38], { mat: LIGHT, glow: 9 });
  return [x, h, z + 0.052];
}

// ---------- the city ----------
/** What a house has on its roof and front while it is whole, and what is left lying where it came down. */
export function trimmings(G, l, up, col, depth, key) {
  const whole = up === l.H, x0 = l.x0, w = l.w, mid = x0 + w / 2, stone = { mat: STONE, seed: hash(key, 1) * 40 }, pale = [0.085, 0.080, 0.072];
  if (whole) {
    G.box([mid, up - 0.004, 0.004], [w / 2 + 0.005, 0, 0], [0, 0.0055, 0], [0, 0, 0.009], pale, stone); G.box([mid, up - 0.020, 0.002], [w / 2, 0, 0], [0, 0.0022, 0], [0, 0, 0.005], pale, stone); G.box([mid, l.H / l.floors, 0.002], [w / 2, 0, 0], [0, 0.0028, 0], [0, 0, 0.0065], pale, stone);
    if (l.tall) { const x = x0 + w * (0.3 + 0.4 * hash(key, 5)), z = -depth * 0.5; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) G.rod([x + a * 0.024, up - 0.01, z + b * 0.024], [x + a * 0.020, up + 0.046, z + b * 0.020], 0.0024, 0.0024, [0.03, 0.03, 0.03]); G.rod([x, up + 0.044, z], [x, up + 0.100, z], 0.032, 0.030, [0.055, 0.036, 0.024], { seed: key }); G.rod([x, up + 0.100, z], [x, up + 0.121, z], 0.034, 0.002, [0.03, 0.03, 0.03]); G.rod([x0 + w * 0.8, up, z], [x0 + w * 0.8, up + 0.15, z], 0.0016, 0.0007, [0.03, 0.03, 0.03]); G.ball([x0 + w * 0.8, up + 0.152, z], [0.003, 0, 0], [0, 0.003, 0], [0, 0, 0.003], [1, 0.05, 0.03], { mat: LIGHT, glow: 5 }); }
    else { G.box([x0 + w * 0.7, up + 0.016, -depth * 0.55], [0.035, 0, 0], [0, 0.026, 0], [0, 0, 0.030], col, stone); G.box([x0 + w * 0.25, up + 0.018, -depth * 0.4], [0.009, 0, 0], [0, 0.030, 0], [0, 0, 0.009], col, stone); }
    const n = Math.floor(w / 0.12); for (let j = 0; j < n; j++) if (hash(key, 20 + j) < 0.5) G.box([x0 + (j + 0.5) * (w / n), (l.H / l.floors) * 0.90, 0.019], [w / n * 0.40, 0, 0], [0, -0.004, 0.018], [0, 0.0009, 0.0003], [[0.10, 0.015, 0.012], [0.015, 0.05, 0.035], [0.10, 0.085, 0.05]][j % 3], { seed: j });
    return;
  }
  const gone = 1 - up / l.H, big = 0.015 + 0.26 * l.H * gone, spill = 0.05 + 0.10 * gone; // the heap, slabs and floors sticking out of it
  G.ball([mid, 0, -depth * 0.32 + spill * 0.5], [w * 0.54, 0, 0], [0, big * 0.85, 0], [0, 0, depth * 0.52 + spill * 0.5], times(col, 0.8), { ...stone, p: 0.9 });
  const n = Math.round(10 + 34 * gone); for (let j = 0; j < n; j++) { const q = (k) => hash(key * 7 + j, 60 + k), u = q(0) * 2 - 1, z = q(1) * 2 - 1, y = big * 0.85 * Math.sqrt(Math.max(0, 1 - 0.8 * u * u - 0.7 * z * z)), a = q(2) * TAU, b = (q(3) - 0.5) * 1.6, sz = 0.012 + 0.030 * q(4) ** 2; const c = Math.cos(a), s = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    G.box([mid + u * w * 0.54, Math.max(0.004, y), -depth * 0.32 + spill * 0.5 + z * (depth * 0.5 + spill * 0.5)], times([c * cb, sb, s * cb], sz * (1 + q(5))), times([-c * sb, cb, -s * sb], sz * (0.18 + 0.5 * q(6))), times([-s, 0, c], sz * (0.5 + 0.6 * q(7))), q(8) < 0.3 ? pale : col, { ...stone, seed: j * 1.7 }); }
  for (let j = 0; j < Math.round(7 * gone); j++) { const q = (k) => hash(key * 11 + j, 90 + k), x = x0 + w * q(0), z = -depth * q(1); G.rod([x, big * 0.3, z], [x + (q(2) - 0.5) * 0.10, big * 0.6 + 0.05 + 0.08 * q(3), z + (q(4) - 0.3) * 0.08], 0.0026, 0.0022, [0.035, 0.022, 0.016]); } // girders
}
