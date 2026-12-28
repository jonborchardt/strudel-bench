// accretion-spatial: accretion.mjs in true 3D. The universe, its script and what every onset does are that world's own
// (its init and step run here unchanged: read its header for them); what is new is that the bodies are real ones, under
// one far sun and the light of the heavy ones, inside a space with gas behind it and dust in front of it:
//   a kick                every core's crust flares, and a wave leaves it: the disc stands up in a ripple as it passes
//   a snare               the crust of the dominant one splits and throws out sparks; every orbit and disc rocks
//   hats                  a comet falls in; the discs glitter
//   a bass note           a ring closes on each core, the discs and orbits are drawn in, the stars behind bend further
//   a melody note         a body burns in its own colour, by pitch, and lights whatever is near it
//   a voice, a pad        gas gathers; a voice stands in the dominant one's surface as waves
//   a collision           the two reach for each other, a wisp crosses; then a fireball, a crust torn open where it was
//                         struck with the heat spreading from there, and a body that rings like a bell
// draw() reads the state and changes nothing: viewOf turns it into what the renderer is handed. Where there is no WebGL2
// (Node, an old browser) the flat world's own picture is drawn instead.
import { clamp, lerp, ease, rgb } from './kit.mjs';
import flat from './accretion.mjs';
import { createGL } from './accretion-spatial/gl.mjs';

const TAU = Math.PI * 2, FOC = 1.15, LAMPS = 8, CASTS = 24, STONES = 14;
const SUN = [0.52, -0.70, 0.49];
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
const starOf = (b) => clamp((b.m - 2.2) / 8); // 0 a rock, 1 a molten giant

/** Everything the renderer needs for one frame, read off the state: plain numbers and arrays. */
export function viewOf(s) {
  const B = s.bodies, c = s.cam, cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), D = c.span * FOC;
  const to = [sy * sp, cy * sp, cp], right = [cy, -sy, 0], up = [-sy * cp, -cy * cp, sp], eye = add([c.x, c.y, c.z], to, D), fwd = to.map((x) => -x);
  const warm = rgb(s.pal.line, 0.95, 0.52), cool = rgb(s.pal.hue + s.shift, 0.6, 0.55), field = rgb(s.pal.field + s.shift, 0.65, 0.5), white = [1, 1, 1];
  const awake = 1 - 0.35 * (1 - s.ts) * (1 - clamp(s.flash)), away = (b) => Math.hypot(b.x - eye[0], b.y - eye[1], b.z - eye[2]);
  const seen = B.flatMap((b, i) => (b.alive && b.wait <= 0 ? [{ b, i, star: starOf(b), col: rgb(b.hue, 0.5, 0.56), D: away(b) }] : [])).sort((p, q) => (q.i === s.hero) - (p.i === s.hero) || q.b.m - p.b.m);
  seen.forEach((x, n) => { x.cast = n < CASTS ? n : -1; x.there = x.b.born * smooth(1.6, 3.2, x.D / x.b.r); }); // one the lens is about to run into dissolves before it
  const byBody = new Map(seen.map((x) => [x.i, x])), lead = s.leads.filter((l) => l.a0 !== null);

  const casts = new Float32Array(CASTS * 4); seen.slice(0, CASTS).forEach((x, n) => casts.set([x.b.x, x.b.y, x.b.z, x.b.r * x.there], n * 4));
  const lens = new Float32Array(12); seen.filter((x) => x.b.m > 3).slice(0, 3).forEach(({ b, D: d }, n) => lens.set([...unit(b.x - eye[0], b.y - eye[1], b.z - eye[2]), Math.min(0.9, (b.r / d) * (1.25 + 0.9 * s.tension + 0.6 * s.grav)) * clamp((b.m - 3) / 4)], n * 4));

  // the bodies
  const near3 = [], far3 = [], puffs = [], lights = [];
  for (const x of seen) {
    const { b, i, star, col } = x, L = lead.find((l) => l.A === i || l.B === i), other = byBody.get(L ? (L.A === i ? L.B : L.A) : b.par)?.b, hot = Math.min(1.4, b.hot);
    const toward = other ? unit(other.x - b.x, other.y - b.y, other.z - b.z) : [1, 0, 0], close = L?.close ?? 0, pull = (L ? (L.B === i ? 0.16 : 0.05) * close : 0) + (b.par >= 0 ? 0.07 * s.tension : 0);
    const tongue = L ? (L.B === i ? 0.42 : 0.42 * Math.min(1, other.r / b.r) ** 2) * close * close : 0, hit = b.hit ?? [0, 0, 1];
    (((b.r / x.D) * FOC > 0.07) ? near3 : far3).push(b.x, b.y, b.z, b.r, star, b.molten, hot, b.crack, ...toward, pull, ...toward, tongue, ...col, hash(i + 3), ...hit, 0.13 * b.wob * Math.sin(b.wobPh), (hash(i * 3 + 1) - 0.5) * 1.1, b.spin * b.dir, x.cast, x.there);
    const heat = 0.5 * star + 0.45 * b.molten + (0.3 + 0.5 * star) * hot + 0.4 * b.crack, tone = mix(col.map((k) => k * 1.6), mix(warm, white, 0.25), clamp(star * 1.6 + b.molten));
    if (heat > 0.02) {
      lights.push({ at: [b.x, b.y, b.z, b.r], col: tone.map((k) => k * heat * 1.5 * x.there), cast: x.cast < 0 ? -1.25 : x.cast, k: heat * b.r });
      const size = b.r * (2.3 + 1.1 * star + 0.9 * hot + 0.9 * b.molten); puffs.push(b.x, b.y, b.z, size, ...tone, Math.min(1.3, heat) * 0.24 * x.there, 1, hash(i), 0, b.r / size);
    }
  }
  for (const k of s.hits) { // a collision's fireball, and what it lights
    const x = byBody.get(k.b), age = s.t - k.t; if (!x || age < 0 || age > 3) continue; const { b } = x, p = add([b.x, b.y, b.z], k.dir, b.r * 1.02), far = 1 - Math.exp(-age * 1.6);
    lights.push({ at: [...add(p, k.dir, b.r * 0.5), b.r * 0.6], col: mix(warm, white, 0.5).map((q) => q * 4 * k.big * Math.exp(-age * 2.4)), cast: -1.25, k: 9 * Math.exp(-age * 2.4) });
    for (let i = 0; i < 16; i++) {
      const h = (n) => hash(k.t * 37 + i * 11 + n) - 0.5, d = unit(k.dir[0] + h(1) * 1.7, k.dir[1] + h(2) * 1.7, k.dir[2] + h(3) * 1.7), out = b.r * (0.2 + 3.4 * k.big * far * (0.6 + h(4)));
      puffs.push(...add(p, d, out), b.r * (0.5 + 1.5 * far) * (1 + h(5)), ...mix(mix(white, warm, 0.6), warm.map((q) => q * 0.6), clamp(age * 1.4)), 0.30 * k.big * smooth(0, 0.07, age) * (1 - age / 3) ** 3 * (0.35 + 0.65 * Math.exp(-age * 3)), 2, h(6) + 0.5, 0, 0);
    }
  }
  const dom = byBody.get(s.hero >= 0 ? s.hero : seen[0]?.i), reach = (x) => Math.max(x.b.r * 5, ...seen.filter((y) => y.b.par === x.i).map((y) => y.b.aTo));
  if (dom && s.flash > 0.01) { const { b } = dom, p = add([b.x, b.y, b.z], b.hit ?? to, b.r); puffs.push(...p, b.r * (2 + 7 * s.flash), ...mix(warm, white, 0.6), 3 * s.flash ** 3, 0, 0, b.r, 0); }
  if (dom && s.tension > 0.02) { const R = Math.min(reach(dom), dom.b.r * 9); for (let i = 0; i < 9; i++) { const a = i * 2.4 + s.t * 0.05, q = R * (0.35 + 0.75 * hash(i + 40)); puffs.push(dom.b.x + Math.cos(a) * q, dom.b.y + Math.sin(a) * q, dom.b.z + (hash(i + 60) - 0.5) * R * 0.35, R * (0.5 + 0.4 * hash(i + 50)), ...mix(field, cool, hash(i + 70)), 0.06 * s.tension * awake, 2, hash(i + 80), 0, 0); } }
  lights.sort((p, q) => q.k - p.k).splice(LAMPS);
  const lamps = new Float32Array(LAMPS * 4), lampC = new Float32Array(LAMPS * 4); lights.forEach((l, i) => { lamps.set(l.at, i * 4); lampC.set([...l.col, l.cast], i * 4); });

  // lines: the orbits (brightest just behind whoever is on them), the trails, and all loose matter with its speed
  const lines = [], line = (a, wa, b, wb, col, ka, kb) => lines.push(...a, wa, ...b, wb, col[0] * ka, col[1] * ka, col[2] * ka, 0, col[0] * kb, col[1] * kb, col[2] * kb, 0), thin = c.span * 0.0011;
  for (const x of seen) {
    const { b, i } = x, p = b.par >= 0 ? byBody.get(b.par)?.b : { x: 0, y: 0, z: 0 }; if (!p || b.a < b.r * 0.6) continue;
    const a = b.a * (1 + b.bump) * (b.par >= 0 ? 1 - 0.1 * s.grav : 1), inc = b.inc + (b.par >= 0 ? 0.3 * s.tilt * (i % 2 ? 1 : -1) : 0), ci = Math.cos(inc), si = Math.sin(inc), cn = Math.cos(b.node), sn = Math.sin(b.node);
    const at = (q) => { const f = b.ph - b.dir * q * TAU, u = Math.cos(f) * a, v = Math.sin(f) * a, w = v * ci; return [p.x + u * cn - w * sn, p.y + u * sn + w * cn, p.z + v * si]; }, lit = (q) => (b.par < 0 ? 0.03 : 0.05 + 0.5 * (0.35 + Math.min(1, b.hot)) * Math.exp(-q * 5)) * b.born * awake;
    let was = at(0); for (let q = 1; q <= 72; q++) { const now = at(q / 72); line(was, thin, now, thin, x.col, lit((q - 1) / 72), lit(q / 72)); was = now; }
  }
  for (const { b, col } of seen) { const n = b.trail.length / 3, P = (q) => b.trail.slice(q * 3, q * 3 + 3); for (let q = 1; q < n; q++) line(P(q - 1), b.r * 0.22 * ((q - 1) / n), P(q), b.r * 0.22 * (q / n), col, 0.7 * ((q - 1) / n) ** 2 * awake, 0.7 * (q / n) ** 2 * awake); }
  const pace = s.cps * 4;
  for (const p of s.parts) {
    const T = byBody.get(p.t); if (!T) continue; const { b } = T, at = [b.x + p.x, b.y + p.y, b.z + p.z], v = [p.vx, p.vy, p.vz], fade = clamp(p.life / 0.8) * awake;
    if (p.k === 2) { puffs.push(...at, b.r * 0.2 + 0.006, ...rgb(p.h, 0.6, 0.6), 0.32 * clamp(p.age / 0.15) * fade, 0, 0, 0, 0); continue; }
    const cooling = Math.exp(-p.age * 0.9), col = p.k ? mix(warm, white, 0.55 * cooling ** 2) : mix(cool, white, 0.4);
    if (!p.k) { line(add(at, v, -pace * 0.30), 0, at, thin * 1.4, col, 0, 1.2 * fade * clamp(p.age / 0.2)); continue; } // a comet, tail behind it
    for (let i = 0; i < 5; i++) { const h = (n) => hash(p.n * 7 + i * 13 + n) - 0.5, off = b.r * (0.1 + 2.2 * (1 - cooling)), w = i ? 0.4 : 1, q = [at[0] + h(1) * off, at[1] + h(2) * off, at[2] + h(3) * off]; const sp = Math.hypot(...v), v2 = [v[0] + h(5) * sp * 0.7, v[1] + h(6) * sp * 0.7, v[2] + h(7) * sp * 0.7]; line(add(q, v2, -pace * 0.07 * (1 + h(4))), 0, q, b.r * 0.016 * w + thin * 0.5, col, 0, (0.5 + 3 * cooling) * w * fade); }
  }

  // the discs: as much matter as the script has given each, its stones among it, and the waves crossing it
  const held = new Map(); for (const p of s.ring) held.set(p.par, (held.get(p.par) ?? 0) + 1);
  const discs = [...held].filter(([i]) => byBody.has(i)).map(([i, n]) => ({ x: byBody.get(i), n })).sort((p, q) => q.x.D - p.x.D).flatMap(({ x, n }) => [x.b.x, x.b.y, x.b.z, x.b.r, ...mix(x.col, field, 0.35), (1 - Math.exp(-n / 28)) * x.there, 0.3 * s.tilt, x.i, clamp(x.star + 0.6 * x.b.molten), s.grav]);
  s.ring.forEach((p, i) => {
    const x = byBody.get(p.par); if (!x || p.a < x.b.r * 1.3) return; const { b } = x;
    for (let j = 0; j < STONES; j++) { const h = (n) => hash(i * 17 + j * 5 + n) - 0.5, a = p.a * (1 + 0.16 * h(1)) * (1 + 0.1 * p.b - 0.14 * s.grav), f = p.ph + h(2) * 0.9, big = b.r * (j ? 0.004 + 0.009 * hash(i + j * 3) ** 2 : 0.02); puffs.push(b.x + Math.cos(f) * a, b.y + Math.sin(f) * a, b.z + p.z * 0.6 + Math.sin(f) * a * (0.08 + 0.3 * s.tilt) + b.r * (0.24 * p.b + 0.10 * h(3)), big * (1 + 0.8 * p.hot), ...x.col, 0.95 * x.there, 3, 0, 5 * p.hot * p.hot, 0); }
  });
  const waves = new Float32Array(40), rings = []; for (let i = 0; i < 10; i++) waves[i * 4] = -1;
  s.shocks.forEach((w, i) => { const x = byBody.get(w.b); if (!x) return; waves.set([w.b, w.r, Math.min(1.4, w.hot), 0], i * 4); rings.push(x.b.x, x.b.y, x.b.z, w.r, ...mix(warm, white, 0.3), 0.95 * Math.min(1.3, w.hot) * awake * x.there, 1, 0.3 * s.tilt, 0.42, 0); });
  for (const w of s.wells) { const x = byBody.get(w.b); if (x) rings.push(x.b.x, x.b.y, x.b.z, x.b.r * (1.15 + 4 * w.f), ...mix(cool, white, 0.15), 0.8 * Math.min(1, w.hot) * awake * x.there, -1, 0.3 * s.tilt, 0.5, 0); }
  const scale = Math.log2(c.span * 3), part = scale - Math.floor(scale), F = (a) => new Float32Array(a);
  return {
    t: s.t, eye, right, up, fwd, foc: FOC, near: D * 0.02, warm, cool, field, sun: unit(...SUN), sunC: mix(white, cool, 0.3).map((x) => x * 1.5 * awake), amb: mix(field, cool, 0.5).map((x) => x * 0.10 + 0.012), glow: (0.5 + 0.2 * s.energy + 0.15 * s.tension) * awake,
    expo: 1.1 * awake, res: s.res, tension: s.tension, shiver: s.shiver, turn: s.turn, casts, castN: Math.min(CASTS, seen.length), lens, lamps, lampC, lampN: lights.length,
    near3: F(near3), far3: F(far3), lines: F(lines), discs: F(discs), waves, rings: F(rings), puffs: F(puffs), motes: [[2 ** Math.floor(scale), 1 - part], [2 ** (Math.floor(scale) + 1), part]],
  };
}

let G; // undefined: not asked for yet; null: there is no WebGL2 here
const renderer = () => { if (G === undefined || G?.lost) { try { G = createGL(); } catch (e) { console.error(e.message); G = null; } } return G; };

export default {
  name: 'accretion-spatial',
  init(score, rng, size) { return { ...flat.init(score, rng, size), yaw: 0, turn: 0, hits: [] }; }, // yaw: the camera's own turn; turn: how far the discs have gone round, in bars; hits: the last collisions
  step(s, dt, events, clock) {
    const B = s.bodies, was = B.map((b) => [b.alive, b.wob, b.crack]);
    flat.step(s, dt, events, clock);
    s.yaw = ease(s.yaw, s.cam.yawTo, 1.4, dt); // a snare's turn is a push the camera takes up, not a jump: here it moves the lens past things
    s.turn += dt * s.cps * s.ts * (1 + 0.8 * s.surge) * lerp(0.75, 1.3, s.energy) * (1 + 1.5 * s.grav) * s.motion;
    if (s.bodies !== B) s.hits = []; // the song came round
    else was.forEach(([, wob, crack], i) => { // where each was struck, or split
      const b = B[i]; if (!b.alive) return;
      if (b.wob > wob) { const fell = B.filter((o, j) => was[j]?.[0] && !o.alive).sort((p, q) => q.m - p.m)[0]; if (fell) { b.hit = unit(fell.x - b.x, fell.y - b.y, fell.z - b.z); s.hits.push({ b: i, t: s.t, dir: b.hit, big: b.wob }); } }
      else if (b.crack > crack) { const v = s.parts.filter((p) => p.t === i && p.k === 1 && p.age === 0).reduce((a, p) => add(a, [p.vx, p.vy, p.vz]), [0, 0, 0]); b.hit = unit(...v); }
    });
    s.hits = s.hits.filter((k) => s.t - k.t < 3);
  },
  draw(s, ctx, w, h) {
    const g = renderer(); if (!g) { flat.draw(s, ctx, w, h); return; }
    const gh = Math.max(2, Math.min(2160, Math.round(h))), gw = Math.max(2, Math.round((w * gh) / h));
    g.render(viewOf(s), gw, gh);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(g.canvas, 0, 0, w, h);
  },
};
