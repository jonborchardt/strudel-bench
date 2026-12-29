// caldera: a jungle at night round a live volcano, and something very old going on in it that is never explained. The camera
// watches; it is never told. What there is to see is what it leaves: fires, stones, trees moving with nothing in them, and round the pit in the ring of stones, shadows standing up.
// The valley is one place (caldera/land.mjs) and every shot is a camera in it. The edit is the song's (caldera/shots.mjs
// planOf, made from the score alone): how long a shot is held, the blow it is cut on, what follows what. Inside a shot,
// what sounds moves the place, by rank:
//   every kick            the lava brightens and a front of light runs down its river, the fires leap
//   a kick that matters   (a downbeat, one after a silence, one harder than the rest) throws molten rock or sparks and goes
//                         through the trees as a blow; the first of a louder section, once in a while, is an eruption
//   a snare               lights the cloud over the mountain; the ones that matter are a bolt of lightning
//   a lesser kick, a hat   a third of the fireflies under the trees
//   hats, small drums     flames, embers, a ring opening on the water
//   a bass note           the lava swells and the light of the whole valley with it, the lines in the floor of the ring burn,
//                         and a light goes up inside the smoke
//   a melody note         a mark on a stone lights, stone after stone, and the camera leans the way the line goes; the first
//                         of a phrase puts birds up out of the trees
//   a pad                 mist, and the moon
//   a voice               everything holds its breath: wind, flames and lightning sink, the marks glow, the lens closes in
// The figures (figuresOf) are the band's too: a kick is a step round the pit, a snare throws their arms up, each melody note
// lifts one arm of one of them, a gong or a bell bows them, the bass sways them, and when a voice is left alone they stop and turn to us.
// No two blows running are thrown the same way (ROCK, SPARKS, SPLASH): a jet, a curtain, a crown, a few great clots.
// And the thing itself (`wake`): from some way into the song something walks round the ring, just inside the trees. They
// move as it passes, the fires dip one after another, and there are more fires and more stones each time we come back.
// draw() reads the state and changes nothing. Where there is no WebGL2 (Node, an old browser) a flat picture is drawn.
import { clamp, lerp, decay, ease, DEFAULT_SLOT } from './kit.mjs';
import { createQuality } from './glkit.mjs';
import { landOf, along, POOL, LAKE } from './caldera/land.mjs';
import { planOf, cameraOf, firesOf, stands, lit, SHOTS } from './caldera/shots.mjs';
import { createGL } from './caldera/gl.mjs';

const TAU = Math.PI * 2, hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], times = (a, k) => a.map((x) => x * k);
const LAVA = [1, 0.19, 0.028], FIRE = [1, 0.34, 0.07], AIR = ['moon', 'mist', 'rain', 'ash', 'lava', 'wind', 'smoke', 'cloud'];
// a sound's name says what it is by a whole part of it (between _, - and digits): `perc` anywhere made a kick of the spoken word perception
const named = (w) => new RegExp(`(?:^|[^a-z])(?:${w})(?![a-z])`, 'i');
const DRUM = named('[a-z]*drums?|taikos?|timp(?:ani)?|(?:low|mid|hi|high|floor)?toms?|kicks?|bd|perc(?:ussion)?|(?:conga|bongo)(?:s|hi|lo)?'), SHARP = named('snares?|claps?|sd|cp|rim(?:shot)?|(?:slap)?sticks?|wood(?:block)?s?'), RING = named('(?:finger)?cymbals?|gongs?|(?:hand|sleigh|cow|tubular)?bells?|belltree|crash|clash|(?:hand)?chimes?|triangles?');

/** What an event is to this place: kick, snare, hat, ring (a gong, a bell), bass, line, pad or voice. */
export function jobOf(s, e, cps) {
  const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind];
  if (e.role === 'pulse') return 'kick'; if (e.role === 'impact') return 'snare'; if (e.voice) return 'hat';
  if (slot === 'ground') return 'bass'; if (slot === 'line' || slot === 'counter') return 'line'; if (slot === 'field') return 'pad'; if (slot === 'transition') return 'ring';
  const n = e.sound ?? ''; if (RING.test(n)) return 'ring'; if (SHARP.test(n)) return 'snare'; if (DRUM.test(n)) return 'kick'; // a raw part, or no song at all: by what it plays
  const secs = e.dur / cps; if (e.note === null) return secs > 1.3 ? 'voice' : 'hat';
  return e.note < 45 ? 'bass' : secs > 1.6 ? 'pad' : 'line';
}

// how a blow may throw: jets how many (over 24: a spray, no jets), wide the spread, on how long it goes on, v how fast, z how big the pieces; lean, flat (a curtain, out of a crack `line` long), rim (a crown); turn: sparks going round
const ROCK = [{ jets: 90, wide: 0.13, on: 2.8, v: 1.2, z: 0.8 }, { jets: 7, wide: 0.85, on: 1.5, v: 1, z: 2 }, { jets: 60, wide: 0.7, on: 1.3, v: 0.85, z: 0.9, flat: 0.93, line: 62 }, { jets: 18, wide: 1.5, rim: 1, on: 0.2, v: 0.85, z: 1.2 }, { jets: 80, wide: 0.2, on: 2, v: 1.1, z: 0.9, lean: 0.75 }, { jets: 3, wide: 0.45, on: 2.4, v: 1.1, z: 1 }];
const SPARKS = [{ jets: 90, wide: 0.10, on: 1.1, v: 1.3, z: 0.8, turn: 5 }, { jets: 5, wide: 1.1, on: 0.45, v: 1.1, z: 1.1 }, { jets: 60, wide: 0.35, on: 0.7, v: 1, z: 0.9, lean: 1.3 }, { jets: 70, wide: 1.9, on: 0.12, v: 0.75, z: 1 }, { jets: 12, wide: 0.4, on: 1.5, v: 1.2, z: 0.7, turn: -3 }];
const SPLASH = [{ jets: 14, wide: 1.4, rim: 1, on: 0.12, v: 0.8, z: 1 }, { jets: 70, wide: 0.10, on: 1, v: 1.3, z: 0.8 }, { jets: 50, wide: 0.5, on: 0.8, v: 0.9, z: 0.9, flat: 0.92, line: 16 }, { jets: 5, wide: 0.9, on: 0.7, v: 1.1, z: 1.7 }];
const throwOf = (set, n, k, p, age, v, z, kind, c, way = k * TAU) => { const o = set[n % set.length]; return { p: [...p, age], q: [v * o.v, o.wide, z * o.z, kind], d: [(o.lean ?? 0) * Math.cos(way), (o.lean ?? 0) * Math.sin(way), way, o.flat ?? 0], e: [k, o.jets, o.on, o.rim ?? 0], l: kind === 1 ? o.turn ?? 0 : o.line ?? 0, c }; };

const shotAt = (plan, cyc) => { let lo = 0, hi = plan.shots.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (plan.shots[m].at <= cyc + 1e-6) lo = m; else hi = m - 1; } return lo; };

/** Everything the renderer needs for one frame, read off the state: plain numbers and arrays. */
export function viewOf(s) {
  const L = landOf(s.seed), { plan, air: A, t } = s, shot = plan.shots[s.shot], sec = plan.sections[shot.i], cam = cameraOf(L, shot, s.cyc), F = (a) => new Float32Array(a), hush = s.hush;
  // ---- the camera: the shot's own, the line's lean, and a tremor that never moves where it stands by much
  const eye = cam.eye, D = Math.hypot(cam.at[0] - eye[0], cam.at[1] - eye[1], cam.at[2] - eye[2]), trem = 0.0045 * s.shake, wob = (k) => Math.sin(t * 31 * k + k * 9) + 0.6 * Math.sin(t * 47 * k + 2);
  let fwd = unit(cam.at.map((x, i) => x - eye[i])), r0 = unit(cross(fwd, [0, 1, 0])), u0 = cross(r0, fwd); fwd = unit(fwd.map((x, i) => x + r0[i] * (0.05 * s.lean * (SHOTS[shot.name].macro ? 0.5 : 1) + trem * wob(1)) + u0[i] * trem * wob(1.27))); r0 = unit(cross(fwd, [0, 1, 0])); u0 = cross(r0, fwd);
  const ro = cam.roll + trem * 0.6 * wob(0.8), cr = Math.cos(ro), sr = Math.sin(ro), right = r0.map((x, i) => x * cr + u0[i] * sr), up = u0.map((x, i) => x * cr - r0[i] * sr), foc = cam.foc * (1 + 0.10 * hush - 0.05 * s.punch);
  const c2 = cameraOf(L, shot, s.cyc + 0.05 * s.cps), vel = c2.eye.map((x, i) => (x - eye[i]) / 0.05);
  // ---- the light of the place
  const fl = s.flash, moonP = A.moon * (1 - 0.35 * hush) * (1 + 0.55 * s.haze), moon = unit([-0.80, 0.40, -0.44 * L.m]), blaze = clamp(A.lava * (0.62 + 0.22 * s.swell) + 0.42 * s.heat + 0.9 * s.erupt, 0, 2.2) * (1 - 0.25 * hush);
  const moonC = times([0.36, 0.52, 0.82], 0.16 + 1.5 * moonP), amb = [0.014 + 0.024 * moonP, 0.022 + 0.040 * moonP, 0.034 + 0.062 * moonP], fogC = [0.0035 + 0.006 * moonP + 0.006 * A.ash, 0.0065 + 0.0125 * moonP + 0.002 * A.ash, 0.010 + 0.021 * moonP];
  const mist = clamp(A.mist + 0.35 * s.haze + 0.15 * hush), wake = wakeOf(s, L, sec);
  // ---- the fires, dipping as it passes them
  const fires = firesOf(L).slice(0, lit(s.fires)).map((f, i) => { const dip = f.ring ? Math.exp(-(((Math.atan2(f.z - L.ring.z, f.x - L.ring.x) - wake.a + 9 * Math.PI) % TAU - Math.PI) ** 2) / 0.16) * wake.g : 0; const fk = 0.82 + 0.16 * Math.sin(t * 11.3 + i * 5) * Math.sin(t * 7.1 + i * 3) + 0.12 * s.flick * Math.sin(t * 21 + i * 4) * Math.sin(t * 15.7 + i * 1.9); return { ...f, g: clamp(fk * (0.8 + (i % 3 === s.steps % 3 ? 0.95 : 0.3) * s.leap) * (1 - 0.8 * dip) * (1 - 0.45 * hush), 0.04, 2) }; });
  const flames = []; for (const f of fires) for (let k = 0; k < 2; k++) flames.push(f.x + 0.22 * (k - 0.5) * f.size, f.y - 0.1, f.z, f.size * (k ? 0.72 : 1), 0.4 + 0.8 * f.g, (0.55 + 0.6 * f.g) * (k ? 0.75 : 1), hash(f.x + k), 0);
  // ---- the lights that count: the mountain, its river, the pit; then the fires nearest the eye
  const lamps = [[0, POOL + 26, 0, 58, LAVA, 5200 * blaze, 0.8]]; for (const k of [0.24, 0.5, 0.8]) { const p = along(L.river, k); lamps.push([p.x, L.h(p.x, p.z) + 7, p.z, 15, LAVA, 210 * blaze, 0.32]); }
  const pit = clamp(0.10 + 0.55 * sec.deep + 0.7 * s.leap * sec.deep + 0.4 * s.erupt); lamps.push([L.ring.x, L.h(L.ring.x, L.ring.z) + 0.9, L.ring.z, 1.6, FIRE, 60 * pit, 0.16]);
  const near = fires.map((f) => { const d2 = (f.x - eye[0]) ** 2 + (f.y - eye[1]) ** 2 + (f.z - eye[2]) ** 2; return [f, f.size / (d2 + 60)]; }).sort((a, b) => b[1] - a[1]), last = near[5]?.[1] ?? 0; for (const [f, w] of near.slice(0, 5)) lamps.push([f.x, f.y + 0.9, f.z, 0.75, FIRE, 30 * f.g * f.size * (1 - 0.8 * (last / w) ** 2), 0.10]);
  const lights = new Float32Array(40), lightC = new Float32Array(40); lamps.forEach(([x, y, z, r, c, g, a], i) => { lights.set([x, y, z, r], i * 4); lightC.set([...times(c, g), a], i * 4); });
  // ---- smoke, mist, steam
  const puffs = [], wx = s.windTo[0], wz = s.windTo[1], P = (x, y, z, size, a, id, kind, c = [0, 0, 0], wide = 0) => { if (a > 0.004) puffs.push({ d: (x - eye[0]) * fwd[0] + (y - eye[1]) * fwd[1] + (z - eye[2]) * fwd[2], v: [x, y, z, size, a, (hash(id) - 0.5) * 2 + t * 0.02 * (hash(id + 0.5) - 0.5), id % 19, kind, ...c, wide] }); };
  const climb = (q) => s.lows.reduce((a, b) => { const T = t - b.t; return a + 1.5 * b.g * Math.exp(-(((q - 0.03 - T * 0.20) / 0.055) ** 2) - T * 0.8); }, 0); // what a bass note sends up the smoke
  const inside = Math.hypot(eye[0], eye[2]) < 170 && eye[1] > POOL ? 0.35 : 1;
  for (let i = 0, n = 46; i < n; i++) { const q = (i / n + t * (0.010 + 0.012 * A.smoke)) % 1, id = i + 0.37, rise = q ** 0.82, sp = 12 + 62 * q, a = hash(id) * TAU; P(Math.cos(a) * sp * 0.8 + wx * 330 * q * q * (0.3 + A.wind), POOL + 6 + 560 * rise, Math.sin(a) * sp * 0.8 + wz * 330 * q * q * (0.3 + A.wind), 30 + 120 * q, (0.25 + 0.75 * A.smoke) * smooth(0, 0.08, q) * smooth(1, 0.55, q) * 0.9 * (q < 0.25 ? inside : 1), id, 0, times(LAVA, (1.1 * blaze + 0.8 * s.erupt) * Math.exp(-q * 6.5) + climb(q))); }
  { const e = L.river.at(-1); for (let i = 0; i < 9; i++) { const q = (i / 9 + t * 0.07) % 1, id = i + 60.2; P(e.x + 18 * (hash(id) - 0.5) + wx * 30 * q, 1 + 42 * q, e.z + 18 * (hash(id + 1) - 0.5) + wz * 30 * q, 6 + 17 * q, 0.55 * smooth(0, 0.15, q) * smooth(1, 0.4, q), id, 0, times(LAVA, 0.5 * blaze * Math.exp(-q * 3))); } }
  for (let i = 0; i < 5; i++) P(L.fall.x + 13 + 10 * hash(i + 80), 2.4, L.fall.z + (i - 2) * 4.5, 8 + 5 * hash(i + 81), 0.30, i + 80.4, 1);
  if (mist > 0.03) {
    for (let i = 0; i < 12; i++) { const id = i + 90.3, a = hash(id) * TAU + t * 0.004, R = LAKE.r * (0.25 + 0.85 * hash(id + 1)); P(LAKE.x + R * Math.cos(a), 2.6 + 2 * hash(id + 2), R * Math.sin(a), 20 + 16 * hash(id + 3), 0.30 * mist, id, 1, [0, 0, 0], 1); }
    for (let i = 0; i < 14; i++) { const id = i + 120.3, p = along(L.trail, (i + 0.5) / 14), o = 16 * (hash(id) - 0.5) + 5 * Math.sin(t * 0.05 + i); P(p.x - p.tz * o, L.h(p.x, p.z) + 2.6, p.z + p.tx * o, 9 + 7 * hash(id + 1), 0.40 * mist, id, 1, [0, 0, 0], 1); }
    for (let i = 0; i < 8; i++) { const id = i + 150.3, a = (i / 8) * TAU + t * 0.012, x = L.ring.x + 25 * Math.cos(a), z = L.ring.z + 25 * Math.sin(a); P(x, Math.max(0, L.h(x, z)) + 1.6, z, 8 + 4 * hash(id), 0.36 * mist, id, 1, [0, 0, 0], 1); }
    for (let i = 0; i < 22; i++) { const id = i + 170.3, a = hash(id) * TAU, R = 420 + 620 * hash(id + 1), x = R * Math.cos(a) + 40 * Math.sin(t * 0.013 + i), z = R * Math.sin(a) + 40 * Math.cos(t * 0.011 + i); P(x, Math.max(0, L.h(x, z)) + 24, z, 60 + 50 * hash(id + 2), 0.55 * mist, id, 1, [0, 0, 0], 1); }
  }
  puffs.sort((a, b) => b.d - a.d);
  // ---- what the blows threw, where the camera was looking when they fell
  const was = (cyc) => { const h = plan.shots[shotAt(plan, cyc)], c = h === shot ? cameraOf(L, shot, cyc) : cameraOf(L, h, cyc), d = c.at.map((x, i) => x - c.eye[i]), l = Math.hypot(...d); return { h, c, d: times(d, 1 / l), l }; };
  const bursts = [], shocks = new Float32Array(16);
  for (const b of s.bursts.slice(-5)) {
    const age = t - b.t, k = hash(b.t * 7.7), a = k * TAU, R = 34 * hash(k * 9), big = b.big; if (age < 8) bursts.push(throwOf(ROCK, b.n, k, [R * Math.cos(a), POOL - 1, R * Math.sin(a)], age, (big ? 84 : 56) * (0.75 + 0.35 * b.g), big ? 1.7 : 1.05, 0, times([1, 1, 1], 0.7 + 0.8 * b.g)));
    if (age > 3.2) continue; const { c, h } = was(b.cyc), of = SHOTS[h.name].of;
    if (of === 'ring' || of === 'forest' || of === 'water' || of === 'steps') fires.slice().sort((p, q) => Math.hypot(p.x - c.eye[0], p.z - c.eye[2]) - Math.hypot(q.x - c.eye[0], q.z - c.eye[2])).slice(0, 3).forEach((f, i) => bursts.push(throwOf(SPARKS, b.n + i * 2, hash(k * 31 + i), [f.x, f.y + 0.4, f.z], age, (3.4 + 4 * b.g) * f.size, 0.026, 1, times([1, 1, 1], 1 - 0.2 * i))));
    if (of === 'lava') { const p = nearRiver(L, c.at); bursts.push(throwOf(SPLASH, b.n, k, [p.x, L.h(p.x, p.z), p.z], age, 8 + 6 * b.g, 0.08, 0, [1, 1, 1], Math.atan2(p.tz, p.tx))); }
  }
  s.shocks.slice(-4).forEach((b, i) => { const { c, d, l } = was(b.cyc), k = Math.min(l, 130) * 0.7; shocks.set([c.eye[0] + d[0] * k, c.eye[2] + d[2] * k, (t - b.t) * 62, b.g * Math.exp(-(t - b.t) * 0.9)], i * 4); });
  const drops = new Float32Array(40); s.drops.slice(-10).forEach((b, i) => { const { c, d } = was(b.cyc), k = d[1] < -0.02 ? clamp(-c.eye[1] / d[1], 3, 46) : 34, r = hash(b.t * 3.1) - 0.5, q = hash(b.t * 5.3) - 0.5; drops.set([c.eye[0] + d[0] * k + k * 0.8 * r, c.eye[2] + d[2] * k + k * 0.8 * q, t - b.t, b.g], i * 4); });
  // ---- birds, up out of the trees ahead of where the camera was
  const birds = []; for (const b of s.flocks.slice(-2)) { const age = t - b.t, { c, h, d } = was(b.cyc); if (age > 9 || SHOTS[h.name].macro || SHOTS[h.name].of === 'crater') continue; const k = hash(b.t * 4.7), R = 70 + 50 * k, l = Math.hypot(d[0], d[2]) || 1, x0 = c.eye[0] + (d[0] / l) * R, z0 = c.eye[2] + (d[2] / l) * R, y0 = Math.max(0, L.h(x0, z0)) + 20, sd = k < 0.5 ? -1 : 1, hx = (d[0] * 0.5 - d[2] * sd) / l, hz = (d[2] * 0.5 + d[0] * sd) / l;
    for (let i = 0; i < 24; i++) { const u = age - 0.9 * hash(i + k), v = 8 + 4 * hash(i * 3 + k), o = 26 * (hash(i * 5 + k) - 0.5); if (u <= 0) continue; birds.push(x0 + hx * v * u - hz * o * (0.4 + 0.1 * u), y0 + 9 * (1 - Math.exp(-u * 0.8)) + 2.6 * u + 5 * hash(i * 7 + k) + Math.sin(u * 1.3 + i), z0 + hz * v * u + hx * o * (0.4 + 0.1 * u), 1.25 + 0.5 * hash(i * 9), Math.sin(u * (13 + 4 * hash(i)) + i * 2), 0.25 * Math.sin(u + i), smooth(0, 0.3, u) * smooth(9, 7, age), 0); } }
  const { figures, casts } = figuresOf(s, L, eye, plan.sections[shot.i]);
  // ---- lightning
  const bolts = []; for (const b of s.bolts.slice(-3)) { const age = t - b.t; if (age > 0.5) continue; const g = b.g * Math.exp(-age * 7) * (0.55 + 0.45 * Math.sign(Math.sin(age * 70))), k = hash(b.t * 11.3); boltOf([90 * (k - 0.5), 560 + 120 * k, 90 * (hash(k) - 0.5)], [(hash(k + 1) - 0.5) * 460, 250 + 150 * hash(k + 2), (hash(k + 3) - 0.5) * 460], 13, k * 99, 1.5, g, bolts); }
  // ---- the stones: those that are there tonight, the ones out in the water, the steps over the fall
  const stones = []; L.stones.forEach((o, i) => { if (stands(i, s.stones)) stones.push(o.x, L.h(o.x, o.z), o.z, o.h, o.w, 0.62, o.a + Math.PI / 2, o.tilt, o.k, clamp(0.10 + 0.25 * sec.deep + s.glow[i] + 0.35 * hush + 0.25 * s.erupt), 0, 0); });
  L.way.forEach((o, i) => stones.push(o.x, -3, o.z, o.h, o.w, 0.6, o.k * 0.8 + 1.2, o.tilt, o.k, 0.6 * s.glow[(i * 3) % 13], 0, 0)); stairOf(L, stones);
  const drop = new Float32Array(128); L.fall.drop.slice(-32).forEach((p, i) => drop.set([p.x, p.y], i * 4));
  const g0 = eye[1] - L.h(eye[0], eye[2]), wetEye = Math.hypot(eye[0] - LAKE.x, eye[2]) < LAKE.r + 700 && fwd[0] * (LAKE.x - eye[0]) + fwd[2] * -eye[2] + LAKE.r * 1.1 > 0;
  return {
    land: L, t, macro: !!SHOTS[shot.name].macro, eye, right, up, fwd, foc, vel, near: Math.max(0.06, Math.min(0.5, g0 * 0.05)), moon, moonC, amb, fogC, air: [0.0022 + 0.0105 * mist * mist + 0.003 * A.rain, 20 + 16 * mist, 0.00026 + 0.00035 * mist + 0.0004 * A.ash, fl],
    lights, lightC, lightN: lamps.length, lava: [blaze, 0.5 + 0.7 * A.lava + 0.4 * s.erupt, (t - s.kickT) * 0.26, s.kickG * Math.exp(-(t - s.kickT) * 0.55)], wind: [wx, wz, A.wind * (1 - 0.75 * hush), s.gone], shocks, wake: [wake.x, wake.z, 8, wake.g],
    wet: 0.25 + 0.6 * A.rain, rain: A.rain, sky: [A.cloud, moonP, Math.atan2(-eye[2], -eye[0]) + 0.5 * (hash(s.bolts.at(-1)?.t ?? 0) - 0.5), s.seed % 31], ring: [L.ring.x, L.ring.z, 13.6, pit], mark: clamp(0.08 + 0.75 * s.low + 0.25 * hush + 0.06 * s.glow.reduce((a, b) => a + b, 0)),
    figures: F(figures), casts, castC: [L.ring.x, L.h(L.ring.x, L.ring.z), L.ring.z, clamp(0.62 + 0.3 * s.leap)], birds: F(birds),
    stones: F(stones), flames: F(flames), puffs: F(puffs.flatMap((p) => p.v)), bolts: F(bolts), bursts, drops, drop, dropN: Math.min(32, L.fall.drop.length), water: wetEye,
    motes: [{ share: clamp(A.ash * 0.9), o: [0, t * 1.1, s.gone * 1.6, 1] }, { share: clamp(0.05 + 0.4 * A.ash + 0.5 * s.flick * A.lava) * 0.35, o: [1, -t * 0.5, s.gone * 1.3, 0.35 + 0.65 * s.flick + 0.4 * s.heat] }, { share: ['forest', 'ring', 'water', 'steps'].includes(SHOTS[shot.name].of) ? 0.05 * (1 - A.rain) : 0, o: [3, ...s.flies] }, { share: A.rain, o: [2, t * 13, s.gone * 1.8, 1] }],
    close: 0.55 * hush, expo: 2.1 * (1 - 0.12 * hush),
  };
}
const nearRiver = (L, at) => L.river.reduce((a, p) => (Math.hypot(p.x - at[0], p.z - at[2]) < Math.hypot(a.x - at[0], a.z - at[2]) ? p : a));
/** Where whatever it is walks now: round the ring, just inside the trees, for a while and then not. */
function wakeOf(s, L, sec) { const T = s.cyc / s.cps, a = (T * 0.21 + s.seed) % TAU, g = smooth(0.06, 0.45, sec.deep) * smooth(-0.1, 0.5, Math.sin(T * 0.16 + s.seed * 1.7)); return { a, g, x: L.ring.x + 33 * Math.cos(a), z: L.ring.z + 33 * Math.sin(a) }; }
/** The figures round the pit, as instances and as what throws a shadow. Where they are is how many steps have been struck; what they do is the band's. */
function figuresOf(s, L, eye, sec) {
  const n = s.figures, out = [], casts = new Float32Array(40), still = s.hush * smooth(0.9, 2, s.t - s.lastKick), way = s.seed % 2 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const own = hash(i * 3.3 + s.seed), a = (i / n) * TAU + way * s.pace * 0.05 + 0.10 * Math.sin(i * 5), R = 8 + 1.5 * hash(i * 7.1 + s.seed), x = L.ring.x + R * Math.cos(a), z = L.ring.z + R * Math.sin(a), y = L.h(x, z), dip = Math.abs(Math.sin(s.pace * Math.PI)), tall = (3.3 + 1.1 * own) * (1 - 0.05 * dip + 0.06 * still);
    const vx = eye[0] - x, vz = eye[2] - z, l = Math.hypot(vx, vz) || 1, side = way * (-Math.sin(a) * vz - Math.cos(a) * vx) / l, lift = clamp(0.95 * s.arms * (0.75 + 0.25 * own) + 0.9 * smooth(0.25, 0.8, s.erupt)), one = s.glow[(i * 5) % 13], drift = 0.10 * Math.sin(s.t * 0.7 + i * 2);
    casts.set([x, z, tall, 0], i * 4); out.push(x, y - 0.05, z, tall, clamp(side * (1 - still) + 0.10 * s.low * Math.sin(s.t * 2.2 + i), -1, 1), clamp(Math.max(lift * (0.45 + 0.55 * hash(i * 4.3)), i % 2 ? one : 0) + drift * 0.5), clamp(Math.max(lift * (0.45 + 0.55 * hash(i * 6.1)), i % 2 ? 0 : one) - drift * 0.5), s.pace * Math.PI + i * 1.3, own, clamp(0.05 + 0.30 * hash(i * 9.7) + 0.75 * s.bow - 0.3 * lift - 0.2 * still), 0.9 + 0.35 * hash(i * 11.3), 1);
  }
  for (const [d, k] of [[-3.5, 0.2], [4, 0.7]]) if (sec.deep > k) out.push(L.stair.x + 7, L.stair.y + 6.5, L.stair.z + d, 3.2, 0.2, s.arms * 0.8, s.arms * 0.8, 0, k, 0.1 + 0.6 * s.bow, 1.1, 1); // and on the steps over the fall, later, one or two
  const far = []; for (let i = 0; i < out.length; i += 12) far.push(out.slice(i, i + 12)); const D = (v) => (v[0] - eye[0]) ** 2 + (v[2] - eye[2]) ** 2; far.sort((p, q) => D(q) - D(p)); return { figures: far.flat(), casts };
}
function boltOf(a, b, n, seed, w, g, out, depth = 0) { let p = a; for (let i = 1; i <= n; i++) { const u = i / n, j = (k) => (hash(seed + i * 3.1 + k) - 0.5) * 62 * (1 - u * 0.6) * (depth ? 0.6 : 1), q = [lerp(a[0], b[0], u) + j(1), lerp(a[1], b[1], u) + j(2) * 0.6, lerp(a[2], b[2], u) + j(3)]; out.push(...p, w * (1 - 0.6 * u), ...q, g * (1 - 0.5 * u)); if (!depth && i % 4 === 2) boltOf(q, [q[0] + j(4) * 4, q[1] - 90, q[2] + j(5) * 4], 6, seed + i, w * 0.5, g * 0.5, out, 1); p = q; } }
/** Four courses of great blocks and what is left of a doorway with nothing behind it. */
function stairOf(L, out) { const { x, z, y } = L.stair; for (let k = 0; k < 4; k++) { const R = 13.5 - 3 * k, n = Math.round(R / 2.3); for (let i = 0; i < n; i++) for (const [sx, sz, turn] of [[1, 0, 1.57], [-1, 0, 1.57], [0, 1, 0], [0, -1, 0]]) { const id = k * 100 + i * 4 + sx * 2 + sz + 7, o = ((i + 0.5) / n - 0.5) * 2 * R; if (hash(id) < 0.10 + 0.05 * k) continue; out.push(x + sx * (R - 1.1) + (sz ? o : 0) - 2 * k * 0, y + k * 3.1 - 0.6, z + sz * (R - 1.1) + (sx ? o : 0), 4.1 - 0.7 * hash(id + 1), (R / n) * 1.04, 1.5, turn, 0.03 * (hash(id + 2) - 0.5), hash(id + 3), 0, 1, 0); } out.push(x, y + k * 3.1 - 0.9, z, 3.6, R - 1.6, R - 1.6, 0, 0, hash(k), 0, 1, 0); } for (const s of [-1, 1]) out.push(x + 1, y + 11, z + s * 2.7, 8.2 - s * 0.9, 1.15, 1, 1.57, 0.03 * s, 0.3 + 0.2 * s, 0.25, 0, 0); }

const quality = createQuality('caldera', { low: { lines: 480, mirror: false, growth: true, far: 1500 }, medium: { lines: 720, mirror: true, growth: true, far: 1900 }, high: { lines: 1080, mirror: true, growth: true, far: 2300 }, ultra: { lines: 2160, mirror: true, growth: true, far: 2600 } }, 'medium');
let G; // undefined: not asked for yet; null: there is no WebGL2 here
const renderer = () => { if (G === undefined || G?.lost) { try { G = createGL(); } catch (e) { console.error(e.message); G = null; } } return G; };

/** Without WebGL: the mountain over the trees, its light and the flash. */
function flat(s, ctx, w, h) {
  const v = clamp(0.3 + 0.5 * s.heat + 0.5 * s.erupt), f = s.flash; ctx.fillStyle = `rgb(${6 + 60 * f} ${11 + 66 * f} ${17 + 90 * f})`; ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, h * 0.6); g.addColorStop(0, `rgb(255 96 24 / ${v})`); g.addColorStop(1, 'rgb(255 60 10 / 0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#050807'; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.82); ctx.lineTo(w / 2 - h * 0.1, h * 0.4); ctx.lineTo(w / 2 + h * 0.1, h * 0.4); ctx.lineTo(w, h * 0.82); ctx.lineTo(w, h); ctx.fill();
  ctx.fillStyle = '#020403'; ctx.beginPath(); ctx.moveTo(0, h); for (let i = 0; i <= 60; i++) ctx.lineTo((i / 60) * w, h * (0.86 - 0.07 * hash(i + s.seed) - 0.02 * Math.sin(s.gone + i))); ctx.lineTo(w, h); ctx.fill();
}

export default {
  name: 'caldera',
  quality, // the page shows a pick for a world that has one
  async prepare() { quality.pin(); renderer(); }, // an export is drawn at the best there is, whatever the page plays at
  release() { quality.unpin(); },
  // plan: the edit (shots.mjs); shot: which one; air: the weather now, easing to the section's; the rest are what the
  // onsets did: levels that sink back, and the last few blows with when (t) and where in the song (cyc) they fell
  init(score, rng) {
    const plan = planOf(score), a = rng() * 0.8 - 0.4, first = plan.sections[0];
    return { t: 0, cyc: 0, cps: score.cps || 0.5, seed: (score.seed ?? 1) % 9973, plan, shot: 0, slotOf: Object.fromEntries(Object.entries(score.cast).map(([k, c]) => [k, c.slot])), top: {}, windTo: [Math.cos(a), Math.sin(a)], gone: 0,
      air: Object.fromEntries(AIR.map((k) => [k, first[k]])), fires: first.fires, stones: first.stones, sec: 0,
      heat: 0, leap: 0, shake: 0, punch: 0, flash: 0, flick: 0, swell: 0, haze: 0, hush: 0, voiceTo: 0, erupt: 0, lean: 0, leanTo: 0, marks: Array(13).fill(0), glow: Array(13).fill(0), next: 0, figures: first.figures, steps: 0, pace: 0, arms: 0, armsTo: 0, bow: 0, bowTo: 0, low: 0, lows: [], flies: [0, 0, 0], fly: 0, lastLine: -9, lastFlock: -9, flocks: [], thrown: Math.floor(a * 1000 + 1000), kickT: -9, kickG: 0, lastKick: -9, lastBurst: -9, lastBig: -99, lastBolt: -9, fresh: true, bursts: [], bolts: [], drops: [], shocks: [] };
  },
  /** An edit while playing: the sections may have moved, so the film is cut again; what the onsets did stays. */
  rescore(s, score) {
    s.plan = planOf(score); s.cps = score.cps || 0.5; s.slotOf = Object.fromEntries(Object.entries(score.cast).map(([k, c]) => [k, c.slot])); s.shot = shotAt(s.plan, s.cyc);
    s.sec = s.plan.shots[s.shot].i; const sec = s.plan.sections[s.sec]; s.fires = sec.fires; s.stones = sec.stones; s.figures = sec.figures;
  },
  step(s, dt, events, clock) {
    s.t += dt; s.cyc = s.plan.total ? clock.cycle % s.plan.total : clock.cycle; s.shot = shotAt(s.plan, s.cyc);
    const i = s.plan.shots[s.shot].i, sec = s.plan.sections[i], t = s.t; if (i !== s.sec) { s.sec = i; s.fresh = true; s.fires = sec.fires; s.stones = sec.stones; s.figures = sec.figures; } // another fire, another stone: changed on a cut, never while we watch
    for (const k of AIR) s.air[k] = ease(s.air[k], k === 'lava' ? sec[k] + (clock.riser ? 0.35 : 0) : k === 'moon' && clock.dropout ? 0.05 : sec[k], 0.9, dt);
    for (const [k, r] of [['heat', 2.6], ['leap', 3.4], ['shake', 4.2], ['punch', 3], ['flash', 7], ['flick', 5], ['swell', 0.9], ['haze', 0.35], ['erupt', 0.62]]) s[k] = decay(s[k], r, dt);
    for (let k = 0; k < 13; k++) { s.marks[k] = decay(s.marks[k], 0.8, dt); s.glow[k] = ease(s.glow[k], s.marks[k], s.marks[k] > s.glow[k] ? 16 : 3, dt); } // lit in a blink and never a jump
    for (let k = 0; k < 3; k++) s.flies[k] = decay(s.flies[k], 2.2, dt);
    s.pace = ease(s.pace, s.steps, 7, dt); s.armsTo = decay(s.armsTo, 1.5, dt); s.arms = ease(s.arms, s.armsTo, 14, dt); s.bowTo = decay(s.bowTo, 0.6, dt); s.bow = ease(s.bow, s.bowTo, 5, dt); s.low = decay(s.low, 1.3, dt);
    s.hush = ease(s.hush, t < s.voiceTo ? 1 : 0, t < s.voiceTo ? 2.2 : 1.1, dt); s.leanTo = decay(s.leanTo, 0.5, dt); s.lean = ease(s.lean, s.leanTo, 1.1, dt); s.gone += dt * (0.5 + 1.6 * s.air.wind) * (1 - 0.75 * s.hush);
    const light = (g) => { s.flies[s.fly] = Math.max(s.flies[s.fly], 0.4 + 0.6 * g); s.fly = (s.fly + 1) % 3; }; // a third of the fireflies at a time
    const down = clock.beat === 0 && clock.beatPhase < 0.12;
    for (const e of events) {
      const job = jobOf(s, e, s.cps), g0 = e.gain * e.velocity, top = (s.top[e.layer] = Math.max(g0, (s.top[e.layer] ?? 0) * 0.995)), g = clamp(top ? g0 / top : 0, 0.15, 1);
      if (job === 'kick') {
        const gap = t - s.lastKick; if (gap > 0.09) s.steps++; s.lastKick = t; s.heat = Math.max(s.heat, 0.35 + 0.65 * g); s.leap = Math.max(s.leap, 0.4 + 0.6 * g); s.shake = Math.max(s.shake, 0.35 * g); s.kickT = t; s.kickG = 0.5 + 0.5 * g; s.air.lava = Math.min(1.1, s.air.lava + 0.01);
        const matters = g > 0.55 && (s.fresh || down || gap > 1.4) && t - s.lastBurst > 1.1; if (!matters) { light(0.7 * g); continue; }
        const big = s.fresh && (sec.rise > 0.12 || sec.role === 'climax') && t - s.lastBig > 6 ? true : sec.loud > 0.8 && down && clock.bar % 4 === 0 && t - s.lastBig > 9; s.fresh = false; s.lastBurst = t; if (big) s.lastBig = t;
        s.bursts.push({ t, cyc: s.cyc, g, big, n: s.thrown++ }); s.shocks.push({ t, cyc: s.cyc, g: (big ? 1.5 : 0.75) * g }); s.shake = Math.max(s.shake, big ? 1.6 : 0.8 * g); s.punch = big ? 1 : 0.5 * g; if (big) { s.erupt = 1; s.flash = Math.max(s.flash, 0.5); s.bolts.push({ t, g: 1 }); }
      } else if (job === 'snare') {
        const k = g * (1 - 0.65 * s.hush); s.armsTo = Math.max(s.armsTo, 0.5 + 0.5 * g); s.flash = Math.max(s.flash, 0.16 + 0.26 * k); s.drops.push({ t, cyc: s.cyc, g: 0.9 * g });
        if (g > 0.6 && t - s.lastBolt > lerp(3.2, 0.7, sec.loud)) { s.lastBolt = t; s.flash = Math.max(s.flash, 0.72 * k + 0.12); s.bolts.push({ t, g: k }); }
      } else if (job === 'ring') { s.bowTo = Math.max(s.bowTo, 0.5 + 0.5 * g); s.flash = Math.max(s.flash, 0.30 * g); s.marks = s.marks.map((x) => Math.max(x, 0.7 * g)); s.drops.push({ t, cyc: s.cyc, g }); }
      else if (job === 'hat') { light(g); s.flick = Math.max(s.flick, 0.35 + 0.65 * g); if (!s.drops.length || t - s.drops.at(-1).t > 0.22) s.drops.push({ t, cyc: s.cyc, g: 0.3 * g }); }
      else if (job === 'bass') { s.swell = Math.max(s.swell, 0.6 + 0.4 * g); s.low = Math.max(s.low, 0.5 + 0.5 * g); if (!s.lows.length || t - s.lows.at(-1).t > 0.15) s.lows.push({ t, g }); }
      else if (job === 'line') { if (t - s.lastLine > 0.9 && t - s.lastFlock > 5) { s.lastFlock = t; s.flocks.push({ t, cyc: s.cyc }); } s.lastLine = t; s.marks[s.next] = 1; s.next = (s.next + 1) % 13; s.leanTo = clamp(((e.note ?? 66) - 66) / 14, -1, 1); }
      else if (job === 'pad') s.haze = Math.min(1, Math.max(s.haze, 0.5 + 0.3 * g));
      else s.voiceTo = Math.max(s.voiceTo, t + Math.min(e.dur / s.cps, 4.2)); // a long sample: how long it really speaks is not in the event
    }
    for (const [k, life] of [['bursts', 8], ['bolts', 1], ['drops', 5], ['shocks', 5], ['lows', 5], ['flocks', 10]]) if (s[k].length && t - s[k][0].t > life) s[k] = s[k].filter((b) => t - b.t <= life); if (s.drops.length > 14) s.drops.splice(0, s.drops.length - 14);
  },
  draw(s, ctx, w, h) {
    const g = renderer(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; if (!g) { flat(s, ctx, w, h); return; }
    const q = quality.frame(h, globalThis.performance?.now() ?? 0), gh = q.lines, gw = Math.max(2, Math.round((w * gh) / h)); g.render(viewOf(s), gw, gh, q); ctx.drawImage(g.canvas, 0, 0, w, h);
  },
};
