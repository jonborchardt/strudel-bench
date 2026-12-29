// tunnel-spatial: tunnel.mjs in true 3D. Which part does which job, and what every onset does to the state, are that
// world's own (its init and step run here unchanged: read its header for them); what is new is that the tunnel is a
// place. It bends, it is panelled, its ribs carry the light and its polished wall shows it:
//   a kick                is seen coming: a hoop of light down the tunnel, from the score's prediction (host.mjs
//                         comingOf), passes the lens on the beat; the kick that sounds sends a front of light back
//                         down the tunnel, rib after rib
//   a snare               the wall just ahead is struck from outside: it buckles in, light through its seams, sparks
//   hats                  streaks along the wall
//   a bass note           sets how wide the tunnel is, runs down the wall as a ripple and lights the panels
//   a melody note         the next point of a ribbon laid along the wall: pitch is how high, pan which side; it lights
//                         the wall around it as it lands
//   a pad                 fog, in banks we fly through
//   a riser               the tunnel closes ahead, and is thrown open at the boundary; a dropout puts the ribs out
// draw() reads the state and changes nothing: viewOf turns it into what the renderer is handed. Where there is no WebGL2
// (Node, an old browser) the flat world's own picture is drawn instead.
import { clamp, lerp, rgb } from './kit.mjs';
import { comingOf } from './host.mjs';
import flat from './tunnel.mjs';
import { createGL } from './tunnel-spatial/gl.mjs';

const TAU = Math.PI * 2, Z_NEAR = 0.07, SPACING = (1 - Z_NEAR) / 14; // tunnel.mjs's depths: here one spacing is one radius
const EDGE = 0.62, RIB_AT = 0.5 + EDGE;   // how far ahead a ring of the wall's size leaves the frame; rib n stands at n + RIB_AT
const BACK = 8.5, COMING = 3, SIGHT = 5;  // how much nearer than the flat world's far end a note lands; hoops: radii a beat, beats seen ahead
const RIBS = 48, HOOPS = 10, LAMPS = 8, BLOWS = 6;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
const times = (a, k) => a.map((x) => x * k);
/** The middle of the tunnel `x` radii along: the shader's mid(), for the camera. */
const mid = (x, p) => [2.4 * Math.sin(x * 0.11 + p[0]) + 0.7 * Math.sin(x * 0.19 + p[1]), 1.8 * Math.sin(x * 0.083 + p[2]) + 0.6 * Math.sin(x * 0.17 + p[3]), x];

/** Everything the renderer needs for one frame, read off the state: plain numbers and arrays. */
export function viewOf(s) {
  const { pal, scene } = s, x0 = s.way / SPACING, lit = 1 - 0.85 * s.dark, glow = scene.glow * lerp(0.55, 1, s.energy), path = [0, 1.7, 3.1, 4.9].map((k) => (s.phase + k) % TAU);
  const c0 = mid(x0, path), c1 = mid(x0 + 5, path), t0 = unit(mid(x0 + 0.01, path).map((v, i) => v - c0[i])), r0 = unit(cross([0, 1, 0], t0)), u0 = cross(t0, r0);
  const eye = c0.map((v, i) => v + r0[i] * s.cam.x * 0.9 + u0[i] * s.cam.y * 0.9), fwd = unit(c1.map((v, i) => v - c0[i] - (r0[i] * s.cam.x + u0[i] * s.cam.y) * 0.5)), rt = unit(cross([0, 1, 0], fwd)), up = cross(fwd, rt), cr = Math.cos(s.rot), sr = Math.sin(s.rot);
  const right = rt.map((v, i) => v * cr + up[i] * sr), upward = up.map((v, i) => v * cr - rt[i] * sr);
  const hueAt = pal.hue + s.hueShift, sat = pal.sat / 100, white = [1, 1, 1], hue = rgb(hueAt, sat, 0.54), hot = mix(rgb(hueAt + 24, sat, 0.62), white, 0.45), field = rgb(pal.field + s.hueShift, sat, 0.5);
  const flash = clamp(s.flash), fog = times(field, 0.012 + 0.16 * s.fog * lit * lerp(0.6, 1.3, s.fogTint)).map((v, i) => v + hue[i] * 0.02 * glow * lit + hot[i] * 0.8 * flash * flash), F = (a) => new Float32Array(a);

  // the kicks: those the score says are coming, and the fronts of those that sounded
  const hoops = [], rings = [], front = [];
  for (const c of s.due) { const beats = (c - s.cyc) * s.beats; if (beats > SIGHT) break; if (beats < -0.17) continue; const x = x0 + 0.5 + beats * COMING, k = smooth(SIGHT, SIGHT - 2, beats) * lerp(1, 0.35, beats / SIGHT) * lit; hoops.push([x, 0.8, 0.10 * k, hot]); rings.push([x, 0.8, 0.02, 0, 3.4 * k, hot], [x, 0.8, 0.15, 0.02, 0.38 * k, hue]); }
  for (const k of s.kicks.slice(-3)) { const age = -Math.log(Math.max(k.hot, 1e-3)) / 0.8, g = Math.exp(-age * 1.7) * smooth(0, 0.4, (k.z - Z_NEAR) / SPACING) * lerp(0.6, 1, lit), x = x0 + EDGE + age * 17; front.push([x, g]); hoops.push([x, 0.95, 0.20 * g, hot]); rings.push([x, 0.9, 0.20, 0.05, 0.22 * g, hot]); }
  hoops.splice(HOOPS);

  // the ribs: every other one in a sparse scene; lit by the flat world's own rings, and by each front as it passes
  const rib0 = Math.floor(x0 - RIB_AT) - 1, ribs = new Float32Array(RIBS), struck = new Map(s.rings.map((r) => [Math.round((s.way + r.z - Z_NEAR) / SPACING - 0.5), r.hot])), every = smooth(0.68, 0.95, scene.wall);
  for (let i = 0; i < RIBS; i++) { const n = rib0 + i, x = n + RIB_AT; ribs[i] = (n % 2 === 0 ? 1 : every) * (0.22 + 0.6 * glow) * (0.65 + 0.4 * s.ground) * lit * lerp(0.75, 1.3, (s.weight - 0.6) / 1.2) + 0.8 * (struck.get(n) ?? 0) * lit; for (const [f, g] of front) ribs[i] += 1.5 * g * Math.exp(-(((x - f) / 1.1) ** 2)); if (i > 0 && i < 18) rings.push([x, 0.9 / s.radius, 0.13, 0.03, Math.min(1.1, ribs[i]) * (0.03 + 0.08 * s.fog), hue]); }

  // where the wall was struck
  const puffs = [], strands = [], lamps = [], blows = new Float32Array(BLOWS * 4), spark = mix(hot, rgb(pal.line, 0.9, 0.6), 0.45);
  const strand = (pts, bias, k = 1, wide = 1) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], p = pts[i - 2] ?? a, q = pts[i + 1] ?? b; strands.push(a[0], a[1], a[2], a[3] * wide, b[0], b[1], b[2], b[3] * wide, p[0], p[1], p[2], bias, q[0], q[1], q[2], 0, ...times(a[4], k), 0, ...times(b[4], k), 0); } };
  s.blows.forEach((b, i) => {
    const age = s.t - b.t, heat = b.g * Math.exp(-age * 2.6); blows.set([b.a, b.x, b.g * (0.15 + 0.45 * Math.exp(-age * 5) * Math.cos(age * 15)) * smooth(0, 0.03, age + 0.017), heat], i * 4);
    if (heat > 0.05) { lamps.push([b.a, 0.62, b.x, heat * 1.4, 0.10, hot]); puffs.push(b.a, 0.8, b.x, 0.75, ...hot, 0.55 * heat, 0, 0, 0.05, 0); }
    if (age < 0.7) for (let j = 0; j < 22; j++) { const h = (n) => hash(b.t * 31 + j * 7 + n) - 0.5, at = (q) => [b.a + h(1) * 0.5 + h(2) * 3.2 * q, 0.86 - (0.35 + 1.4 * (h(3) + 0.5)) * q + 1.1 * q * q, b.x + h(4) * 0.5 - h(5) * 5 * q, 0.006, times(spark, 0)], tail = at(Math.max(0, age - 0.045)), head = at(age); head[4] = times(spark, 5 * b.g * (1 - age / 0.7) ** 2); strand([tail, head], 0.02); }
  });

  // hats: streaks laid along the wall
  for (const g of s.grain) { const x = x0 + EDGE + (g.z - Z_NEAR) / SPACING - 5.5, k = clamp(g.life / 0.28) * lit * (0.5 + 0.5 * g.w); if (x < x0) continue; const c = mix(hue, white, 0.6), p = (d, q) => [g.a, 0.94, x + d, 0.011, times(c, q * k)]; strand([p(-0.45, 0), p(0, 4.5), p(0.45, 0)], 0.05); puffs.push(g.a, 0.95, x, 0.32, ...hue, 0.7 * k, 0, 0, 0.08, 0); }

  // the melodies: each part's ribbon, smooth through its notes, with its light on the wall beneath
  for (const pts of Object.values(s.ribbons)) {
    const at = pts.map((q) => [q.a, x0 + EDGE + (q.z - Z_NEAR) / SPACING - BACK, q]).filter((p) => p[1] > x0 - 2.5); if (!at.length) continue;
    const last = at[at.length - 1], col = rgb(last[2].hue + s.hueShift, 0.88, 0.6), node = (a, x, w, h) => [a, 0.86, x, 0.013 * w * lerp(0.8, 1.25, s.energy), times(mix(col, white, 0.5 * h), 1.5 + 3 * h)], line = [node(at[0][0], at[0][1], at[0][2].w, at[0][2].hot)];
    for (let i = 1; i < at.length; i++) { const [a0, xa, q] = at[i - 1], [a1, xb, q1] = at[i], p = at[i - 2] ?? at[i - 1], sa = i > 1 ? (p[0] + a0) / 2 : a0, sx = i > 1 ? (p[1] + xa) / 2 : xa, ea = (a0 + a1) / 2, ex = (xa + xb) / 2; const n6 = xb < x0 + 4 ? 12 : 5; for (let j = 1; j <= n6; j++) { const f = j / n6, m = (1 - f) ** 2, n = 2 * f * (1 - f), o = f * f; line.push(node(m * sa + n * a0 + o * ea, m * sx + n * xa + o * ex, lerp(q.w, q1.w, f / 2), lerp(q.hot, q1.hot, f / 2))); } }
    if (at.length > 1) line.push(node(last[0], last[1], last[2].w, last[2].hot));
    line.slice(0, 8).forEach((p, i) => { p[3] *= (i + 1) / 9; p[4] = times(p[4], i / 8); }); // it begins as a point
    strand(line, 0.03); strand(line.map((p) => [p[0], 0.97, p[2], p[3], p[4]]), 0.12, 0.10, 6);
    for (const [a, x, q] of at.slice(-6)) { if (q !== last[2] && q.hot < 0.04) continue; const k = (q === last[2] ? 0.35 : 0) + q.hot; lamps.push([a, 0.84, x, k * clamp(q.w), 0.11, col]); puffs.push(a, 0.85, x, 0.10 + 0.34 * q.hot, ...mix(col, white, 0.45), 2.2 * k, 0, 0, 0.06, 0); }
  }

  if (s.fog > 0.02) for (let i = 0, n = Math.floor(x0); i < 16; i++) { const j = n + i; puffs.push(hash(j) * TAU, 0.75 * hash(j + 0.3), j + hash(j + 0.7), 0.8 + 0.7 * hash(j + 0.5), ...mix(field, hue, 0.4 * hash(j + 0.9)), 0.34 * s.fog * lit * lerp(0.6, 1.2, s.fogTint), 1, hash(j + 0.1), 0, 0); }
  lamps.sort((a, b) => b[3] - a[3]).splice(LAMPS);
  const pack = (n, list, of) => { const a = new Float32Array(n * 4); list.forEach((x, i) => a.set(of(x), i * 4)); return a; };
  return {
    t: s.t, x0, path, eye, right, up: upward, fwd, foc: EDGE / scene.fov, sides: s.sides, twist: s.spin * s.twist * 0.35, sx: lerp(1, s.sx, 0.7), radius: s.radius * (1 + 0.07 * s.pulse), iris: 0.62 * s.riser, dens: 0.045 + 0.05 * s.fog + 0.03 * s.riser, ground: s.ground, wobble: [s.wobble, s.phase],
    hue, hot, field, fog, ribs, rib0, ribI: F(Array.from({ length: RIBS - 10 }, (_, i) => [rib0 + i, 0, 0, 0]).flat()), hoops: pack(HOOPS, hoops, (h) => [h[0], h[1], h[2], 0]), hoopC: pack(HOOPS, hoops, (h) => [...h[3], 0]), hoopN: hoops.length,
    lamps: pack(LAMPS, lamps, (l) => [l[0], l[1], l[2], 0]), lampC: pack(LAMPS, lamps, (l) => [...times(l[5], l[3]), l[4]]), lampN: lamps.length, blows, blowN: s.blows.length, open: 0.05 + 0.13 * smooth(0.95, 1.3, scene.wall),
    rings: F(rings.flatMap(([x, k, w, bias, g, c]) => [x, k, w, bias, ...c, g])), strands: F(strands), puffs: F(puffs), pace: 0.03 + 0.03 * s.speed, expo: 1.15 * (1 + 0.5 * flash),
  };
}

let G; // undefined: not asked for yet; null: there is no WebGL2 here
const renderer = () => { if (G === undefined || G?.lost) { try { G = createGL(); } catch (e) { console.error(e.message); G = null; } } return G; };

const dueOf = (score, slotOf) => [...new Set(comingOf(score, -1e-6, score.total).filter((c) => c.role === 'pulse' && slotOf[c.part] === 'impulse').map((c) => c.cycle))].sort((a, b) => a - b);

export default {
  name: 'tunnel-spatial',
  // way: how far we have come, in the flat world's depths; speed: radii a second; blows: where the wall was struck;
  // due: every kick the score predicts, as song cycles; cyc, beats: the clock's
  init(score, rng, size) {
    const s = flat.init(score, rng, size);
    return { ...s, way: 0, speed: 0, blows: [], due: dueOf(score, s.slotOf), cyc: 0, beats: 4 };
  },
  rescore(s, score) { s.due = dueOf(score, s.slotOf); }, // an edit while playing: the hoops stand where the kicks are now
  step(s, dt, events, clock) {
    const z = s.rings[0].z, phase = s.dentPhase;
    flat.step(s, dt, events, clock);
    const gone = z - s.rings[0].z + (s.rings[0].z > z ? 1 - Z_NEAR : 0); s.way += gone; s.speed = gone / SPACING / dt; s.cyc = clock.cycle; s.beats = clock.beats;
    if (s.dentPhase !== phase) s.blows.push({ a: s.dentPhase, x: s.way / SPACING + 2.7, g: s.dent, t: s.t });
    s.blows = s.blows.filter((b) => b.x > s.way / SPACING - 1.5).slice(-BLOWS);
  },
  draw(s, ctx, w, h) {
    const g = renderer(); if (!g) { flat.draw(s, ctx, w, h); return; }
    const gh = Math.max(2, Math.min(2160, Math.round(h))), gw = Math.max(2, Math.round((w * gh) / h));
    g.render(viewOf(s), gw, gh);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(g.canvas, 0, 0, w, h);
  },
};
