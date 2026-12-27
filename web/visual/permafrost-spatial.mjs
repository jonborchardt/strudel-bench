// permafrost-spatial: permafrost.mjs in true 3D. The place, the walk through it, the weather and what every onset does
// are that world's own (its init and step run here unchanged: read its header for them); what is new is that the land is
// real geometry under one moon (permafrost-spatial/: land.mjs the meshes, shaders.mjs the surfaces, gl.mjs the frame),
// so what the music does happens inside a space:
//   a kick on the lake    a light goes off under the ice, and the fracture that runs from it is a sheet standing down
//                         into the ice, seen bent through the surface; in the forest the light and a ring cross the snow
//                         and the snow leaves the boughs as a light gust of fog
//   a snare               the wind turns: every flake in the air streaks the other way, and a hard straight sheet splits
//   hats                  crosses of light in the air between the lens and the land
//   a bass note           pressure glowing deep in the ice, lighting the old cracks and bubbles from below; in the
//                         forest a gust that bends the trees as it passes
//   a melody note         a shaft of light that lights the snow, trees and ice it stands on, and leaves a fern of frost
//   a voice, a pad        fog lying on the land; the horizon and the aurora lit, and both of them in the ice
//   a section boundary    a great fracture, metres deep, away to the horizon
// draw() reads the state and changes nothing: viewOf turns it into what the renderer is handed. Where there is no WebGL2
// (Node, an old browser) the flat world's own picture is drawn instead.
import { clamp, lerp } from './kit.mjs';
import flat, { F, SHORE, MOON, isLake, hash3 } from './permafrost.mjs';
import { createGL } from './permafrost-spatial/gl.mjs';
import { terr } from './permafrost-spatial/land.mjs';

const LAMPS = 14, MOON_UP = 0.3; // the moon's height, radians
const moon = [Math.sin(MOON) * Math.cos(MOON_UP), Math.sin(MOON_UP), Math.cos(MOON) * Math.cos(MOON_UP)];
const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const GUST = 0.13; // how thick the fog of a tree letting go is
const BARE = 0.3; // what stays on a tree that has let its snow go
/** How much snow tree `id` carries at time `t` (1: all it had): it slides off over two seconds and gathers again over fifteen. `but`: a shed not to count. */
const loadOf = (sheds, id, t, but) => sheds.reduce((m, x) => (x.id !== id || x === but || x.t > t ? m : Math.min(m, 1 - (1 - BARE) * (smooth((t - x.t) / 2.2) - smooth((t - x.t - 5) / 15.5)))), 1);
const rise = (age, over) => clamp(age / over); // 0 to 1 over the first `over` seconds

// ---------- fractures ----------
// Each is made into pieces once and kept: a busy song leaves thousands lying in the lake, and only the ones still running
// or still glowing change. A piece is twelve numbers: its two ends, how its foot leans at each, how lately the front
// passed, how deep it goes at each end, how far along the fracture it is.
const PIECE = 12, FINE = 4, made = new WeakMap();
function piecesOf(k) {
  const h = (i, n) => hash3(Math.round(k.p[i * 2] * 97), Math.round(k.p[i * 2 + 1] * 89), n, 3), lean = (i, n) => (h(i, n) - 0.5) * 0.3;
  const deep = (i) => (k.great ? 4.5 : 1.5) * (0.65 + 0.7 * h(i, 1)) * Math.min(1, (k.n - 1 - i) / 3 + 0.12, i / 2 + 0.2);
  const build = (cut) => { // near the eye a stretch breaks into four, so no fracture is a ruled line
    const out = new Float32Array((k.n - 1) * cut * PIECE); let along = 0, o = 0;
    for (let i = 0; i < k.n - 1; i++) {
      const x = k.p[i * 2], z = k.p[i * 2 + 1], dx = k.p[i * 2 + 2] - x, dz = k.p[i * 2 + 3] - z, len = Math.hypot(dx, dz), off = (q) => (q === 0 || q === cut ? 0 : (h(i, 10 + q) - 0.5) * 0.16);
      const from = [lean(i, 2), lean(i, 3), deep(i)], to = [lean(i + 1, 2), lean(i + 1, 3), deep(i + 1)];
      for (let q = 0; q < cut; q++) { const m = q / cut, n = (q + 1) / cut, e = off(q), f = off(q + 1), g = (j, u) => lerp(from[j], to[j], u); out.set([x + dx * m - dz * e, z + dz * m + dx * e, x + dx * n - dz * f, z + dz * n + dx * f, g(0, m), g(1, m), g(0, n), g(1, n), 0, g(2, m), g(2, n), along + len * m], o); o += PIECE; }
      along += len;
    }
    return out;
  };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < k.n; i++) { const x = k.p[i * 2], z = k.p[i * 2 + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x0, x1, z0, z1, fine: build(FINE), plain: build(1) };
}
let room = new Float32Array(PIECE * 4096); // grown as needed, used again every frame
/** The pieces in reach of the eye as [numbers, how many stretches they are]. */
function fractures(s, eye, far) {
  let o = 0, stretches = 0;
  for (const k of s.cracks) {
    if (k.g <= 0) continue;
    let m = made.get(k); if (!m) made.set(k, m = piecesOf(k));
    const away = Math.hypot(Math.max(m.x0 - eye[0], 0, eye[0] - m.x1), Math.max(m.z0 - eye[2], 0, eye[2] - m.z1)); if (away > far) continue;
    const cut = away < 32 ? FINE : 1, src = cut === 1 ? m.plain : m.fine, g = Math.min(k.g, k.n - 1) * cut, n = Math.ceil(g), age = s.t - k.t - k.wait;
    if (o + n * PIECE > room.length) { const more = new Float32Array(Math.max(room.length * 2, o + n * PIECE)); more.set(room); room = more; }
    room.set(src.subarray(0, n * PIECE), o); stretches += n / cut;
    if (n > g) { const q = o + (n - 1) * PIECE, u = g - (n - 1); room[q + 2] = lerp(room[q], room[q + 2], u); room[q + 3] = lerp(room[q + 1], room[q + 3], u); } // the front is part of the way along its last piece
    if (age - k.n / k.sp < 5) for (let i = 0; i < n; i++) room[o + i * PIECE + 8] = Math.exp(-Math.max(0, age - i / cut / k.sp) * 1.5);
    o += n * PIECE;
  }
  return [room.subarray(0, o), stretches];
}

/** Everything the renderer needs for one frame, read off the state: plain numbers and arrays. */
export function viewOf(s) {
  const c = s.cam, sd = s.sd, down = Math.atan((0.5 - c.hor) / F), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(down), sp = Math.sin(down);
  const eye = [c.x, Math.max(c.y, terr(c.x, c.z, sd) + 1.1), c.z], S = s.storm, open = clamp(S * 1.15) * (1 - 0.62 * s.clear), wood = clamp((SHORE - 4 - c.z) / 18);
  // the air: how far one can see, what it fades to. A storm closes it down to a few metres and every hit opens it again
  const reach = Math.exp(lerp(Math.log(lerp(1000, 110, wood)), Math.log(11), clamp(S * (1 - 0.5 * s.clear)) ** 0.8)), low = s.fogs.reduce((n, f) => n + rise(s.t - f.t, 1.4) * clamp((f.t + f.dur + 3 - s.t) / 3), 0);
  const fogC = mix(mix([0.012, 0.030, 0.058], [0.006, 0.014, 0.029], wood), [0.25, 0.31, 0.38], open), lit = 1 - 0.8 * open;
  // the lights: each is somewhere in the scene, and lights whatever is near it
  const lamps = [], lamp = (x, y, z, r, col, k) => { if (k > 0.01) lamps.push({ at: [x, y, z, r], col: [col[0] * k, col[1] * k, col[2] * k, 0], k: k * r }); };
  const rings = new Float32Array(32);
  s.shocks.forEach((k, i) => {
    const age = s.t - k.t, ice = isLake(k.x, k.z, sd), big = k.r > 30; if (age > 4) return;
    lamp(k.x, ice ? -0.8 : 0.9, k.z, big ? 26 : 15, ice ? [0.12, 0.85, 1] : [0.45, 0.72, 1], (big ? 4.5 : 3) * Math.exp(-age * 2.8));
    rings.set([k.x, k.z, k.r * 1.3 * (1 - Math.exp(-age * 1.5)), Math.exp(-age * 2.4) * (big ? 1 : 0.75)], i * 4);
  });
  for (const b of s.blooms) { const age = s.t - b.t; lamp(b.x, -1.9, b.z, b.r * 2, [0.03, 0.34, 0.85], 1.5 * rise(age, 0.1) * clamp((b.dur + 2.5 - age) / 2.5) ** 1.6); }
  const shafts = [], glow = (x) => { const age = s.t - x.t; return rise(age, 0.06) * (age < x.dur ? lerp(1, 0.72, age / x.dur) : 0.72 * clamp(1 - (age - x.dur) / 1.6) ** 2); };
  for (const x of s.shafts) { const k = glow(x), y = x.ice ? 0 : terr(x.x, x.z, sd); if (k < 0.01) continue; shafts.push(x.x, y, x.z, 0.42 + 0.25 * x.g, k * 0.36, (x.x * 0.37) % 1, 0, 0); lamp(x.x, y + 1.6, x.z, 11, [0.35, 0.66, 1], 0.5 * k); }
  lamps.sort((a, b) => b.k - a.k).splice(LAMPS);
  const lampA = new Float32Array(LAMPS * 4), lampC = new Float32Array(LAMPS * 4); lamps.forEach((l, i) => { lampA.set(l.at, i * 4); lampC.set(l.col, i * 4); });
  const gusts = new Float32Array(20); s.gusts.forEach((g, i) => { const age = s.t - g.t; gusts.set([g.x + g.dir * age * 42, g.dir, age < 5 ? g.pow * clamp((5 - age) / 2) : 0, 0], i * 4); }); gusts[3] = s.wind;
  const [cracks, pieces] = fractures(s, eye, Math.min(170, 30 + reach * 2.2));
  const frost = []; for (const f of s.frost) { const age = s.t - f.t; frost.push(f.x, f.z, f.r * 1.15, 1 - Math.exp(-age * 2.2), f.a, f.n, (f.a * 13) % 7, Math.exp(-age * 0.8)); }
  // the fog off the trees, and the hats' glints a few metres in front of the lens
  const puffs = [], fwd = [sy * cp, -sp, cy * cp], right = [cy, 0, -sy], up = [sy * sp, cp, cy * sp];
  // a tree letting its snow go: one loose gust of fog out of its boughs, as thick as what the tree had left to lose
  // (the state pushes a shed and a puff together, so they pair from the end)
  s.puffs.forEach((p, k) => {
    const x = s.sheds[s.sheds.length - s.puffs.length + k], age = s.t - p.t, lost = x ? (loadOf(s.sheds, x.id, x.t, x) - BARE) / (1 - BARE) : 0; if (age >= 3.2 || lost < 0.03) return;
    const h = (i, n) => hash3(i, x.id, n, 5) - 0.5, wide = 1.8 + age * 1.3;
    for (let i = 0; i < 16; i++) puffs.push(p.x + h(i, 1) * p.r * wide, Math.max(0.2, p.y + h(i, 2) * p.r * 3 - age * h(i, 4)), p.z + h(i, 3) * p.r * wide, p.r * (1 + 0.5 * age) * (1.1 + h(i, 5)), GUST * lost * smooth(age / 0.5) * clamp(1 - age / 3.2) ** 1.5, 0, 0, 0);
  });
  for (const g of s.glints) { const age = s.t - g.t; if (age < 0) continue; const D = 3.5 + 5 * ((g.r * 7.31) % 1), X = ((g.x - 0.5) * s.aspect * D) / F, Y = ((0.5 - g.y) * D) / F, k = Math.exp(-age * 6) * rise(age, 0.02); puffs.push(...eye.map((e, i) => e + fwd[i] * D + right[i] * X + up[i] * Y), 0.034 * g.r * D * (0.6 + 0.5 * k), k, 0, 0, 1); }
  return {
    t: s.t, sd, eye, fwd, right, up, flat: [sy, cy], foc: F, moon, lake: c.z > SHORE - 42, sight: Math.max(60, reach * 4), plaster: s.plaster, expo: 1.15,
    moonC: mix([0.80, 1.02, 1.36], [0.5, 0.6, 0.72], open).map((x) => x * lit * (0.8 + 0.35 * s.sky)), amb: mix([0.035, 0.066, 0.128], [0.30, 0.37, 0.46], open).map((x) => x * (1 + 0.55 * s.flash + 0.25 * s.glow)),
    fogC: fogC.map((x) => x * (1 + 0.5 * s.flash)), fog: [1 / reach, 0.004 + 0.02 * s.fog * s.fog + 0.05 * low, 1.6 + 0.8 * low, open], air: [s.glow, Math.max(s.sky, 0.3 * (1 - S)), s.cover, s.flash],
    lamps: lampA, lampC, lampN: lamps.length, rings, gusts, sheds: new Map(s.sheds.map((x) => [x.id, loadOf(s.sheds, x.id, s.t)])),
    cracks, cold: 1 / (1 + pieces / 3500), frost: new Float32Array(frost), shafts: new Float32Array(shafts), puffs: new Float32Array(puffs),
    snow: { share: clamp(0.16 + 0.95 * S), at: [s.drift, s.fall, S, 0.013 + 0.008 * S], vel: [s.wind * 14 * s.ts, -(0.7 + 2.4 * S) * s.ts, 0] },
  };
}

let G; // undefined: not asked for yet; null: there is no WebGL2 here
const renderer = () => { if (G === undefined || G?.lost) { try { G = createGL(); } catch (e) { console.error(e.message); G = null; } } return G; };

export default {
  name: 'permafrost-spatial',
  init(score, rng, size) { return { ...flat.init(score, rng, size), fall: 0 }; }, // fall: how far the snow in the air has come down (drift, the flat world's, is how far it has blown)
  step(s, dt, events, clock) { flat.step(s, dt, events, clock); s.fall += dt * s.ts * (0.7 + 2.4 * s.storm); },
  draw(s, ctx, w, h) {
    const g = renderer(); if (!g) { flat.draw(s, ctx, w, h); return; }
    const gh = Math.max(2, Math.min(2160, Math.round(h))), gw = Math.max(2, Math.round((w * gh) / h));
    g.render(viewOf(s), gw, gh);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(g.canvas, 0, 0, w, h);
  },
};
