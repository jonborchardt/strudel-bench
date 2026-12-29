// fireworks-spatial's place, built once a seed: a bay with wooded hills round it and a town along the far side, the
// barge in the middle, and the near bank with its trees and the people who have come to watch. Everything stands at a
// fixed point, so a moving camera passes it.
import { clamp, lerp } from '../kit.mjs';
import { hash } from '../kaiju.mjs';
import { stage } from '../kaiju-spatial/scene.mjs';

const TAU = Math.PI * 2, BANK = 1.5; // the near bank's edge, a straight one, toward +z
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const noise = (x, z, k) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash(a * 7919 + k, b); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };

/** How far out the water ends on a bearing (0 is toward the crowd), and the land's height at a point. */
export function shoreOf(seed) {
  const p = [1, 2, 3].map((n) => hash(seed, n) * TAU), near = (th) => smooth(0.95, 0.70, Math.abs(Math.atan2(Math.sin(th), Math.cos(th))));
  const coast = (th) => lerp(2.9 + 0.35 * Math.sin(2 * th + p[0]) + 0.16 * Math.sin(5 * th + p[1]) + 0.05 * Math.sin(13 * th + p[2]), BANK / Math.max(0.5, Math.cos(th)), near(th));
  const height = (x, z) => {
    const r = Math.hypot(x, z), th = Math.atan2(x, z), d = r - coast(th); if (d < 0) return Math.max(-0.05, d * 0.6);
    const n = noise(x * 0.9 + 40, z * 0.9 + 40, seed) * 0.62 + noise(x * 2.3 + 40, z * 2.3 + 40, seed) * 0.26 + noise(x * 7 + 90, z * 7 + 90, seed) * 0.08 + noise(x * 26 + 200, z * 26 + 200, seed) * 0.03;
    return 0.010 * smooth(0, 0.03, d) + lerp(0.62 * n * smooth(0.02, 2.4, d) + 0.045 * smooth(0, 0.25, d) * n, 0.012 * smooth(0, 0.25, d) + 0.35 * n * smooth(0.6, 3, d), near(th));
  };
  return { coast, height };
}

const cache = new Map();
/** { mesh, solids, lines, lanterns, crowd }: the land's triangles, the solid things (scene.mjs stage()), the lights of the town, where the lanterns float, who has come. */
export function bayOf(seed) {
  if (cache.has(seed)) return cache.get(seed);
  const { coast, height } = shoreOf(seed), h = (a, b) => hash(seed * 131 + a, b), A = 420, R = 56, V = [], N = [], I = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const th = (i / A) * TAU, c = coast(th), r = c - 0.04 + (9 - c) * (j / R) ** 2.6, x = Math.sin(th) * r, z = Math.cos(th) * r, e = 0.004 + 0.012 * (j / R);
    const n = [height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)], l = Math.hypot(...n); V.push(x, height(x, z), z); N.push(n[0] / l, n[1] / l, n[2] / l);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }

  const G = stage(), lines = [], lamp = (x, y, z, w, col, k) => { const c = col.map((v) => v * k); lines.push(x, y - w, z, w, x, y + w, z, w, ...c, 0, ...c, 0); };
  const WARM = [1, 0.58, 0.22], COOL = [0.75, 0.86, 1];
  // the town: houses at the water's edge and up the slope behind it, a lit window or two in each, lamps along the front
  for (let i = 0; i < 330; i++) {
    const th = Math.PI + (h(i, 1) + h(i, 2) - 1) * 1.7, up = h(i, 3) ** 2.5 * 0.55, r = coast(th) + 0.03 + up, x = Math.sin(th) * r, z = Math.cos(th) * r, y = height(x, z), w = 0.012 + 0.014 * h(i, 4), t = 0.012 + (up < 0.1 ? 0.045 : 0.012) * h(i, 5) ** 2;
    G.box([x, y + t - 0.004, z], [w * Math.cos(th), 0, -w * Math.sin(th)], [0, t + 0.004, 0], [w * 0.7 * Math.sin(th), 0, w * 0.7 * Math.cos(th)], [0.10, 0.09, 0.08], { seed: h(i, 6) });
    for (let j = 0; j < 1 + 3 * h(i, 7); j++) { const a = (h(i, 20 + j) - 0.5) * 1.5 * w, q = r - w * 0.7 - 0.003; lamp(Math.sin(th) * q + Math.cos(th) * a, y + t * (0.3 + 1.5 * h(i, 30 + j)), Math.cos(th) * q - Math.sin(th) * a, 0.0016, h(i, 40 + j) < 0.8 ? WARM : COOL, 1.6 + 2 * h(i, 50 + j)); }
  }
  for (let i = -26; i <= 26; i++) { const th = Math.PI + i * 0.045, r = coast(th) + 0.012; lamp(Math.sin(th) * r, 0.020, Math.cos(th) * r, 0.0024, WARM, 4); }
  // boats that have come out to see, each with its lights
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, th = side * (0.95 + 1.7 * h(i, 60)), r = 0.95 + 0.9 * h(i, 61), b = G.at([Math.sin(th) * r, 0, Math.cos(th) * r], h(i, 62) * TAU, 0.8 + 0.7 * h(i, 63)), white = [0.42, 0.43, 0.45];
    b.ball([0, 0.003, 0], 0.040, 0.007, 0.011, white, { p: 0.7 }); b.box([-0.004, 0.012, 0], 0.013, 0.005, 0.006, [0.30, 0.31, 0.33]); b.rod([0.004, 0.012, 0], [0.004, 0.052, 0], 0.0006, 0.0004, white); const [x, y, z] = b.pt([0.004, 0.053, 0]), c = b.pt([-0.004, 0.013, 0.0066]); lamp(x, y, z, 0.0014, COOL, 5); lamp(...c, 0.0022, WARM, 3);
  }
  // the barge: hull, deck, three rows of tubes, the two fountains, a hut and its lamps
  const steel = [0.055, 0.050, 0.048], dark = [0.030, 0.030, 0.034];
  G.box([0, 0.010, 0], [0.212, 0, 0], [0, 0.012, 0], [0, 0, 0.056], steel, { seed: 1 }); G.box([0, 0.0235, 0], [0.216, 0, 0], [0, 0.0015, 0], [0, 0, 0.060], [0.11, 0.085, 0.06], { seed: 2 });
  for (let k = -1; k <= 1; k++) { for (let i = -7; i <= 7; i++) G.rod([i * 0.0155, 0.025, k * 0.024], [i * 0.0155, 0.040, k * 0.024], 0.0042, 0.0042, dark, { seed: i }); for (const y of [0.029, 0.036]) G.box([0, y, k * 0.024 + 0.0050], [0.116, 0, 0], [0, 0.0012, 0], [0, 0, 0.0008], [0.12, 0.09, 0.06]); }
  for (const x of [-0.17, 0.17]) { G.rod([x, 0.025, 0], [x, 0.045, 0], 0.012, 0.007, dark); for (let i = 0; i < 5; i++) G.rod([x, 0.027, 0], [x + 0.016 * Math.cos(i * 1.257), 0.025, 0.016 * Math.sin(i * 1.257)], 0.0018, 0.0018, steel); }
  G.box([-0.200, 0.034, 0], [0.010, 0, 0], [0, 0.010, 0], [0, 0, 0.022], [0.20, 0.17, 0.14]); lamp(-0.1885, 0.036, 0.008, 0.002, WARM, 3); for (const [x, z] of [[-0.21, 0.057], [0.21, 0.057], [-0.21, -0.057], [0.21, -0.057]]) lamp(x, 0.031, z, 0.0016, [1, 0.20, 0.08], 3);
  // the near bank: trees at either hand, and the crowd between them, thickest at the water
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1, x = side * (0.42 + 1.0 * h(i, 70)), z = BANK + 0.06 + 0.55 * h(i, 71), y = height(x, z), t = 0.06 + 0.065 * h(i, 72), lean = (h(i, 73) - 0.5) * 0.02;
    G.rod([x, y - 0.004, z], [x + lean, y + t * 0.62, z], 0.0036, 0.0016, [0.05, 0.04, 0.03], { seed: h(i, 74) });
    for (let j = 0; j < 9; j++) { const a = j * 2.4 + h(i, 75) * 6, q = t * 0.27 * Math.sqrt(h(i * 9 + j, 76)), r = t * (0.13 + 0.11 * h(i * 9 + j, 77)); G.ball([x + lean + Math.cos(a) * q, y + t * (0.52 + 0.052 * j), z + Math.sin(a) * q], [r, 0, 0], [0, r * 0.8, 0], [0, 0, r], [0.045, 0.075, 0.032], { mat: 4, seed: h(i * 9 + j, 78) }); }
  }
  const crowd = Array.from({ length: 620 }, (_, i) => {
    const x = (h(i, 80) + h(i, 81) - 1) * 0.95, z = BANK + 0.020 + 0.145 * h(i, 82), up = h(i, 91);
    return { at: [x, height(x, z), z], yaw: Math.PI / 2 + (h(i, 85) - 0.5) * 0.9, k: (0.78 + 0.34 * h(i, 83)) * (h(i, 84) < 0.14 ? 0.62 : 1), coat: [0.05 + 0.12 * h(i, 86), 0.05 + 0.07 * h(i, 87), 0.06 + 0.10 * h(i, 88)], hair: h(i, 90) < 0.7 ? [0.05, 0.035, 0.025] : [0.20, 0.15, 0.10], ph: h(i, 92) * TAU, shy: 0.25 + 0.75 * h(i, 93), does: up < 0.05 ? 'point' : up < 0.14 ? 'film' : null, seed: h(i, 89) };
  });
  const walkers = Array.from({ length: 70 }, (_, i) => ({ x: h(i, 110) * 2.2, z: BANK + 0.172 + 0.026 * h(i, 111), way: h(i, 112) < 0.5 ? -1 : 1, v: 0.0055 + 0.0025 * h(i, 113), k: 0.80 + 0.30 * h(i, 114), coat: [0.05 + 0.12 * h(i, 115), 0.05 + 0.07 * h(i, 116), 0.06 + 0.10 * h(i, 117)], hair: [0.05, 0.035, 0.025], seed: h(i, 118) })); // the path behind the crowd
  const lanterns = Array.from({ length: 84 }, (_, i) => { const th = h(i, 100) * TAU, r = 0.34 + 1.05 * Math.sqrt(h(i, 101)); return [Math.sin(th) * r, Math.cos(th) * r, h(i, 102)]; });
  const bay = { mesh: { V: new Float32Array(V), N: new Float32Array(N), I: new Uint32Array(I) }, solids: G.lists, lines: new Float32Array(lines), lanterns, crowd, walkers, height };
  cache.set(seed, bay); if (cache.size > 3) cache.delete(cache.keys().next().value); return bay;
}

/**
 * The crowd at a moment, onto the stage list `G`: everyone sways and dips with the beat (`beat`, in beats) and looks
 * about, and the louder it gets (`cheer`, 0..1, with a jolt at every shell that opens) the more of them have their arms
 * up, pumping, and are off the ground. A function of its arguments.
 */
export function crowdOf(G, crowd, t, beat, cheer) {
  const LEG = { p: 0.85 }, skin = [0.20, 0.15, 0.10], cloth = [0.03, 0.03, 0.045];
  for (const c of crowd) {
    const { ph, coat } = c, side = (0.0009 + 0.0013 * c.seed) * Math.sin(Math.PI * beat / 2 + 0.7 * Math.sin(ph)) * (c.seed < 0.5 ? 1 : -1) + 0.0005 * Math.sin(t * 0.9 + ph * 3), dip = 0.0007 * Math.abs(Math.cos(Math.PI * (beat + 0.08 * Math.sin(ph)))), glad = smooth(c.shy, c.shy + 0.2, cheer), hop = 0.0034 * glad * Math.abs(Math.sin(Math.PI * (beat + 0.12 * Math.sin(ph)))), look = 0.55 * Math.sin(t * 0.5 + ph * 5) + 0.30 * Math.sin(t * 1.1 + ph);
    const p = G.at([c.at[0], c.at[1] + hop * c.k, c.at[2]], c.yaw + 0.4 * look, c.k, 0.07 * Math.sin(t * 0.8 + ph * 2));
    for (const s of [-1, 1]) p.rod([0, 0, s * 0.0007], [0, 0.0044 - dip, s * 0.0005 + side * 0.6], 0.0004, 0.00065, cloth, LEG);
    p.ball([0, 0.0055 - dip, side * 0.8], 0.0010, 0.0022, 0.00155, coat, { p: 0.85, seed: c.seed }); p.ball([0.0002 + 0.0003 * Math.cos(look), 0.0086 - dip, side * 1.15 + 0.0003 * Math.sin(look)], 0.00070, 0.00085, 0.00066, c.hair);
    p.rod([0, 0.0070 - dip, side * 0.85], [0.0002, 0.0083 - dip, side * 1.1], 0.00055, 0.00032, skin);
    for (const s of [-1, 1]) { // an arm from hanging (0) to straight up (3)
      const wave = 0.50 * Math.sin(Math.PI * 2 * beat + 0.8 * Math.sin(ph)) + 0.20 * Math.sin(t * 5 + ph + s), raised = c.does === 'film' ? 1.95 + 0.05 * wave : c.does === 'point' && s > 0 ? 2.1 + 0.25 * Math.sin(t * 0.6 + ph) : 0.25 + 0.25 * Math.sin(Math.PI * beat / 2 + ph + s), a = lerp(raised, 2.45 + wave, c.does === 'film' ? 0 : glad), z = side * 0.9 + s * 0.00122, reach = 0.0036, hz = c.does === 'film' ? side * 0.9 + s * 0.0004 : z + s * (0.0004 + 0.0012 * glad * (0.5 + wave));
      p.rod([0, 0.0068 - dip, z], [reach * Math.sin(a), 0.0068 - dip - reach * Math.cos(a), hz], 0.00036, 0.00022, coat); p.orb([reach * Math.sin(a), 0.0068 - dip - reach * Math.cos(a), hz], 0.00032, skin);
    }
    if (c.does === 'film') p.box([0.0036, 0.0088 - dip, side * 0.9], 0.0001, 0.00036, 0.0007, [0.55, 0.70, 1], { mat: 2, glow: 0.9 });
  }
}

/** Those walking by behind the crowd, both ways: a foot on the ground stays where it is while the body goes over it. */
export function walkersOf(G, bay, t) {
  const S = 0.0021, foot = (d) => { const q = ((d / (4 * S)) % 1 + 1) % 1; return q < 0.5 ? [S * (1 - 4 * q), 0] : [S * (4 * q - 3), 0.0010 * Math.sin(Math.PI * (2 * q - 1))]; };
  for (const w of bay.walkers) {
    const d = w.v * t, x = ((w.x + w.way * d) % 2.2 + 2.2) % 2.2 - 1.1, p = G.at([x, bay.height(x, w.z), w.z], w.way > 0 ? 0 : Math.PI, w.k), g = d / w.k, bob = 0.0003 * Math.cos((g / S) * Math.PI);
    for (const s of [-1, 1]) {
      const [fx, fy] = foot(g + (s > 0 ? 2 * S : 0)), a = -fx / S * 0.45; p.rod([fx, fy, s * 0.0005], [0, 0.0044 + bob, s * 0.0005], 0.0004, 0.00065, [0.03, 0.03, 0.045]);
      p.rod([0, 0.0068 + bob, s * 0.00122], [0.0034 * Math.sin(a), 0.0068 + bob - 0.0034 * Math.cos(a), s * 0.0015], 0.00036, 0.00022, w.coat);
    }
    p.ball([0.0001, 0.0055 + bob, 0], 0.0010, 0.0022, 0.00150, w.coat, { p: 0.85, seed: w.seed }); p.rod([0.0001, 0.0070 + bob, 0], [0.0003, 0.0083 + bob, 0], 0.00055, 0.00032, [0.20, 0.15, 0.10]); p.ball([0.0004, 0.0086 + bob, 0], 0.00070, 0.00085, 0.00066, w.hair);
  }
}
