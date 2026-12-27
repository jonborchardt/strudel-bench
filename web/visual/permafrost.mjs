// permafrost: a winter wilderness where the music is the weather. One continuous place, walked once per song: a
// snowbound pine forest, its shore, and an enormous frozen lake under a cold sky, with mountains beyond the far shore.
//
// THE PLACE is geometry, not state: a tree stands where a hash of its cell says (hash3), the shoreline and the old
// cracks and bubbles in the ice likewise, so the same land is there from any camera and after any seek. STATE is the
// weather and what the music did to the land: fractures, frost, shed boughs, drifted snow.
//
// THE SCRIPT (planOf) gives every section a stage and a camera move, from where it sits in the song and how loud it
// is: isolation (a walk through the trees, a look up through the boughs), discovery (the trees give way and the
// camera lifts to show the lake), pressure (low over the ice, or turned back to look across at the forest; in a quiet
// section there the camera lifts and tilts down until the frame is all ice), whiteout (the sections at the song's peak:
// the camera makes back for the trees, which loom out of the white on every hit), aftermath (high over a changed lake
// under a clearing sky). Every change of view is a move of the one camera, never a cut. The storm is the song's energy; a song with no sections walks it all every 96 bars.
//
// WHAT AN ONSET DOES, one large thing each, every time:
//   a kick (or a short sample hit): on the lake a fracture runs out from under the camera with a shock ring; in the
//     forest the ring crosses the snow and the nearest boughs drop their load.
//   a snare: the wind turns round at once, with a hard straight crack on the ice.
//   hats: diamond dust, a spray of glints in the air.
//   a bass note: in the forest a gust front crossing the trees (they bend as it passes, powder flying); on the lake
//     pressure blooming under the ice and a stress crack leaving it. Its pitch against the last sets the wind's side.
//   a melody note: a shaft of cold light from the sky to the ground, its place across the view by pitch; where it
//     lands on ice it leaves frost that stays.
//   a long sample (a voice): a bank of fog rolling in from the distance, and the horizon and the aurora lit while it lasts.
//   a pad: the fog lying on the lake. An fx hit: a flash and a great fracture.
//   a section boundary: the wind reverses; on the lake a great fracture races away to the horizon and stays.
//   in a storm every hit opens the whiteout for a moment: visibility comes back with the music.
//   silence and dropouts: time stops (the snow hangs in the air, then drifts upward, and the young cracks close);
//     the next onset lets it all go. In a whiteout the storm freezes on the last beat of every fourth bar.
//
// A seek keeps what the script made (the walk, the great fractures, the snow the storm left) and loses what the
// onsets made. Deterministic: randomness only from the state's own generator (kit.mjs) or from hashes of the seed;
// units are the canvas height (the land's own unit is about a metre: the eye 1.7 up, a pine 6..14).
import { clamp, lerp, decay, ease, hsla, seed, rand, DEFAULT_SLOT } from './kit.mjs';

const TAU = Math.PI * 2;
const F = 1.15; // focal length, in heights
const CELL = 4, SHORE = 70, FAR = 320; // the forest ends at SHORE (it wanders), the lake at FAR
const FLAKES = 640, MAX_CRACKS = 40, MAX_FROST = 48, MAX_PUFFS = 48, MAX_GLINTS = 70;
const MOON = 0.5; // the moon's bearing, radians right of the walk's heading
const SKY = [222, 46, 5], HAZE = [214, 28, 27], DEEP = [218, 36, 9], PINE = [214, 34, 5], SNOW = [211, 26, 74], SHADE = [217, 34, 34], ICE = [208, 55, 9], STORM = [211, 16, 70];
export const STAGES = ['isolation', 'discovery', 'pressure', 'whiteout', 'aftermath'];

/** A number in [0, 1) from three integers and a seed: the land's own dice, with no state behind them. */
export const hash3 = (a, b, c, s = 0) => { let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(s | 0, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const noise1 = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash3(i, 0, 7, s), hash3(i + 1, 0, 7, s), u); };
const noise2 = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash3(i, j, 9, s), hash3(i + 1, j, 9, s), u), lerp(hash3(i, j + 1, 9, s), hash3(i + 1, j + 1, 9, s), u), v); };
const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const bell = (x, a, b) => smooth((x - a) / ((b - a) * 0.35)) * smooth((b - x) / ((b - a) * 0.35));
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const col = (c, a = 1) => hsla(c[0], c[1], c[2], a);
const lcg = (n) => { let a = (n | 0) || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---------- the land ----------
/** The trail the camera walks through the trees; it straightens as the shore nears. */
const pathX = (z) => (Math.sin(z * 0.045) * 3.2 + Math.sin(z * 0.017 + 1) * 4) * clamp((SHORE - 6 - z) / 24) + 0;
const shoreAt = (x, sd) => SHORE + (noise1(x * 0.035, sd) - 0.5) * 22 + (noise1(x * 0.13, sd + 3) - 0.5) * 5;
const isLake = (x, z, sd) => z > shoreAt(x, sd) && z < FAR;
/** The tree of a cell, or null: where it stands, how tall, what kind (0 pine, 1 a bare snag, 2 young). Thickets and glades by a slow noise, thinner and smaller toward the shore. */
function treeAt(cx, cz, sd) {
  if (hash3(cx, cz, 1, sd) > 0.22 + 0.62 * noise2(cx * 0.13, cz * 0.13, sd)) return null;
  const x = (cx + hash3(cx, cz, 2, sd)) * CELL, z = (cz + hash3(cx, cz, 3, sd)) * CELL, edge = shoreAt(x, sd) - z;
  if (edge < 0 || Math.abs(x - pathX(z)) < 2.4) return null;
  const k = hash3(cx, cz, 6, sd), kind = k < 0.1 ? 1 : k < 0.3 ? 2 : 0, near = clamp(edge / 14, 0.35, 1);
  if (edge < 8 && hash3(cx, cz, 8, sd) > edge / 8) return null;
  return { x, z, kind, h: (kind === 2 ? 3 + 3 * hash3(cx, cz, 4, sd) : 7 + 7 * hash3(cx, cz, 4, sd) ** 1.6) * near, id: (cx * 73856093) ^ (cz * 19349663) };
}

// ---------- the script ----------
/**
 * A stage and a camera move for every section. Storm sections are those near the song's peak (when the song has a
 * quiet side to set them against); what follows the last of them is aftermath; before the first, the opening quarter
 * is the forest, the next section the discovery, the rest the lake. `cap` is how bad a storm this song can make:
 * its busiest section's onsets per second and its aggression. No sections: five in 96 bars, round and round.
 */
export function planOf(score) {
  let secs = (score.sections ?? []).map((s) => ({ at: s.at, until: s.until, bars: s.bars, energy: s.energy ?? 0.5, role: s.role, rate: Object.values(s.parts ?? {}).reduce((n, p) => n + (p.onsets ?? 0) * (p.level ?? 1), 0) * (score.cps ?? 0.5) }));
  const loop = !secs.length || !(score.total > 0);
  if (loop) secs = [[0, 24, 0.2], [24, 40, 0.4], [40, 64, 0.6], [64, 84, 1], [84, 96, 0.25]].map(([at, until, energy]) => ({ at, until, bars: until - at, energy, rate: 6 }));
  const n = secs.length, total = secs[n - 1].until, es = secs.map((s) => s.energy), hi = Math.max(...es), lo = Math.min(...es);
  const p = score.palette ?? {}, cap = clamp(0.68 + 0.32 * clamp(Math.max(...secs.map((s) => s.rate)) / 10) + 0.7 * ((p.edge ?? 0.5) - 0.5) + 0.3 * ((p.motion ?? 0.5) - 0.5), 0.4, 1);
  const stage = new Array(n).fill(2);
  if (n === 1) stage[0] = 2;
  else if (hi - lo < 0.25 || hi <= 0) secs.forEach((s, i) => { const m = (s.at + s.until) / 2 / total; stage[i] = m < 0.2 ? 0 : m < 0.38 ? 1 : m < 0.62 ? 2 : m < 0.86 ? 3 : 4; });
  else {
    const storm = secs.map((s, i) => s.energy >= 0.75 * hi && i > 0), first = storm.indexOf(true), last = storm.lastIndexOf(true);
    const end = first < 0 ? n - 1 : first, span = secs[Math.max(0, end - 1)].until; // the calm before: sections 0..end-1
    let i = 0; for (; i < end && (i === 0 || (secs[i].at + secs[i].until) / 2 < span * 0.3); i++) stage[i] = 0;
    if (i < end) stage[i++] = 1;
    for (let k = first < 0 ? n : first; k < n; k++) stage[k] = storm[k] ? 3 : k > last ? 4 : 2;
    if (first < 0) stage[n - 1] = 4;
    if (end === 1 && n > 2) stage[0] = 0;
  }
  // the camera: each section runs from the pose the last one ended on to its own; z is the walk, yaw the heading (0 down the trail), y the eye, hor the horizon's place on the frame
  const out = [], forest = secs.reduce((t, s, i) => t + (stage[i] === 0 ? s.until - s.at : 0), 0);
  let pose = { z: 5, y: 1.7, yaw: 0.05, hor: 0.5 }, walked = 0, lakes = 0, prevE = 0;
  for (let i = 0; i < n; i++) {
    const s = secs[i], st = stage[i], from = pose, e = s.energy;
    let to, shot = 'walk';
    if (st === 0) { walked += s.until - s.at; to = { z: lerp(5, SHORE - 16, walked / forest), y: 1.7, yaw: (i % 2 ? -0.12 : 0.1), hor: 0.5 }; shot = out.some((o) => o.stage === 0) || forest === s.until - s.at ? 'canopy' : 'walk'; }
    else if (st === 1) { to = { z: SHORE + 30, y: 8, yaw: 0.22, hor: 0.37 }; shot = 'rise'; }
    else if (st === 2) {
      const base = Math.max(from.z, SHORE + 22);
      if (lakes > 0 && e < prevE * 0.62 && s.bars >= 2 && !out.some((o) => o.shot === 'down')) { to = { z: base + 8, y: 13, yaw: from.yaw, hor: -0.3 }; shot = 'down'; } // the quiet one: the camera lifts and tilts until the frame is all ice
      else { shot = ['skim', 'across', 'high'][lakes++ % 3]; to = shot === 'skim' ? { z: base + 46, y: 1.3, yaw: 0, hor: 0.47 } : shot === 'across' ? { z: base + 10, y: 3.4, yaw: 2.45, hor: 0.45 } : { z: base + 20, y: 12, yaw: from.yaw > 1 ? 1.2 : 0.5, hor: 0.36 }; }
    } else if (st === 3) { let left = 0; for (let k = i; k < n && stage[k] === 3; k++) left += secs[k].until - secs[k].at; to = { z: lerp(Math.max(from.z, SHORE + 16), SHORE + 16, (s.until - s.at) / left), y: 1.7, yaw: 2.75, hor: 0.5 }; shot = 'storm'; }
    else { to = { z: Math.max(from.z, SHORE + 20) + 8, y: 21, yaw: from.yaw > 1.5 ? 0.45 : from.yaw + 0.55, hor: 0.6 }; shot = 'sky'; }
    to.z = Math.min(to.z, FAR - 90);
    const prev = out[i - 1], sv = st === 3 ? cap * (0.82 + 0.18 * e) : st === 4 ? 0.02 : st === 0 ? cap * 0.12 * e : cap * 0.5 * e * e;
    out.push({ at: s.at, until: s.until, bars: s.bars, stage: st, name: STAGES[st], shot, energy: e, from, to, storm: sv, stormFrom: prev ? prev.storm : sv * 0.6, lake: Math.min(from.z, to.z) > SHORE + 4 });
    pose = to; prevE = e;
  }
  return { secs: out, total, loop, cap };
}
const secAt = (plan, c) => { const cc = plan.loop ? ((c % plan.total) + plan.total) % plan.total : clamp(c, 0, plan.total - 1e-6); return [plan.secs[Math.max(0, plan.secs.findLastIndex((x) => x.at <= cc))], cc]; };
/** The camera the script asks for at a cycle, and the weather: a pure reading of the plan, so a seek lands where a play would be. */
function shotAt(plan, c) {
  const [m, cc] = secAt(plan, c), q = (cc - m.at) / (m.until - m.at), u = smooth(q), a = m.from, b = m.to;
  const cam = { z: lerp(a.z, b.z, m.stage === 0 ? q : u), y: lerp(a.y, b.y, u), yaw: lerp(a.yaw, b.yaw, u), hor: lerp(a.hor, b.hor, u) };
  if (m.shot === 'canopy') cam.hor += 0.3 * bell(q, 0.42, 0.9);
  if (m.shot === 'rise') cam.y += 7 * bell(q, 0.25, 1.05);
  const up = m.storm >= m.stormFrom;
  return { cam, m, q, storm: lerp(m.stormFrom, m.storm, smooth(q / (up ? 0.6 : 0.3))) };
}

// ---------- fractures ----------
/** A crack: a wandering polyline over the ice from (x, z) heading `ang`, with branches that start as its front passes them. Pushed onto `out` as plain data. */
function crackFrom(rnd, sd, out, x, z, ang, n, len, o = {}, depth = 0) {
  const p = [x, z], sp = o.speed ?? 30, born = o.t ?? 0, wait = o.wait ?? 0;
  let a = ang;
  for (let i = 0; i < n; i++) {
    a += (rnd() - 0.5) * (o.jit ?? 0.5); if (rnd() < 0.14) a += (rnd() - 0.5) * 1.5;
    x += Math.sin(a) * len; z += Math.cos(a) * len;
    if (!isLake(x, z, sd)) break;
    p.push(x, z);
    if (depth < 2 && i > 0 && rnd() < (o.branch ?? 0.2)) crackFrom(rnd, sd, out, x, z, a + (rnd() < 0.5 ? -1 : 1) * (0.45 + rnd() * 0.8), Math.max(3, Math.round(n * (0.25 + 0.35 * rnd()))), len * 0.85, { ...o, wait: wait + (i + 1) / sp, great: 0 }, depth + 1);
  }
  if (p.length >= 4) out.push({ p, n: p.length / 2, g: 0, sp, t: born, wait, great: o.great ? 1 : 0, keep: o.keep ? 1 : 0 });
}
/** The great fracture section `i` opens: from under where the camera then stands, away down its heading, the same whether played or sought. */
function greatCrack(s, i, grown) {
  const m = s.plan.secs[i], rnd = lcg(s.sd * 31 + i * 977 + 5), yaw = m.from.yaw + (rnd() - 0.5) * 0.5, z0 = Math.max(m.from.z, SHORE + 14) + 3;
  const made = [];
  crackFrom(rnd, s.sd, made, pathX(z0) + (rnd() - 0.5) * 6, z0, yaw, 80, 2.5, { speed: 34, branch: 0.2, jit: 0.7, great: 1, keep: 1, t: s.t });
  for (const c of made) { c.keep = 1; if (grown) { c.g = c.n; c.t = -99; c.wait = 0; } s.cracks.push(c); }
}

/** What an event is to this world: the part's slot when the cast gives it one, else what the hap is (a low note is a bass note, a long sample a voice, a short one a blow). */
function jobOf(s, e) {
  if (e.role === 'pulse') return 'kick'; if (e.role === 'impact') return 'snare'; if (e.role === 'grain') return 'hat';
  const slot = s.cast[e.layer] ?? (DEFAULT_SLOT[e.kind] && e.kind !== 'pitched' && e.kind !== 'hit' ? DEFAULT_SLOT[e.kind] : 'grain');
  if (slot === 'ground') return 'bass'; if (slot === 'line' || slot === 'counter') return 'note'; if (slot === 'field') return 'pad'; if (slot === 'transition') return 'fx';
  if (e.note !== null && e.note !== undefined) return e.note < 48 ? 'bass' : 'note';
  if (e.kind === 'perc' || e.kind === 'drums') return 'hat';
  return e.dur >= 1.5 ? 'voice' : 'kick';
}

export default {
  name: 'permafrost',
  init(score, rng, size = { w: 16, h: 9 }) {
    const s = {
      t: 0, aspect: size.w / size.h, sd: Math.floor(rng() * 1e6), cps: score.cps || 0.5, plan: planOf(score),
      cast: Object.fromEntries(Object.entries(score.cast ?? {}).map(([k, c]) => [k, c.slot])),
      cam: { x: 0, y: 1.7, z: 5, yaw: 0, hor: 0.5, v: 0, vyaw: 0 }, first: true, sec: -1, lastCycle: 0,
      flakes: [], cracks: [], shocks: [], gusts: [], shafts: [], frost: [], fogs: [], puffs: [], sheds: [], glints: [], blooms: [],
      wind: 0.06, windTo: 0.06, side: 1, storm: 0, clear: 0, clearTo: 0, flash: 0, glow: 0, fog: 0.25, ts: 1, hush: 0, susEnd: 0, lastBass: 40,
      cover: 0, plaster: 0, sky: 0, drift: 0, vortex: { x: 0.5, y: 0.5, a: 0, dir: 1 }, freeze: 0,
    };
    seed(s, rng);
    for (let i = 0; i < FLAKES; i++) s.flakes.push({ x: rand(s), y: rand(s), d: 0.12 + 0.88 * rand(s) ** 1.7, ph: rand(s) * TAU });
    return s;
  },

  step(s, dt, events, clock) {
    s.t += dt;
    const plan = s.plan, { cam: want, m, q, storm } = shotAt(plan, clock.cycle), idx = plan.secs.indexOf(m), sd = s.sd;
    // a discontinuity (the first step, a seek back, the song coming round): the land as the script alone would have left it
    if (s.first || clock.cycle < s.lastCycle - 0.5) {
      s.cracks = []; s.frost = []; s.sheds = []; s.cover = 0; s.plaster = 0;
      for (let i = 1; i <= idx; i++) { const b = plan.secs[i]; if (b.lake && b.stage >= 2) greatCrack(s, i, true); }
      for (let i = 0; i < idx; i++) if (plan.secs[i].stage === 3) { s.cover = 1; s.plaster = 1; }
      Object.assign(s.cam, want, { x: pathX(want.z), v: 0, vyaw: 0 }); s.storm = storm; s.sec = idx; s.sky = m.stage === 4 ? 1 : 0; s.first = true;
    }
    s.lastCycle = clock.cycle;
    // the camera follows the script, eased so a boundary's change of mind is a turn and not a cut
    const c = s.cam, wasZ = c.z, wasYaw = c.yaw, k = s.first ? 1e3 : 2.2;
    c.z = ease(c.z, want.z, k, dt); c.y = ease(c.y, want.y, k, dt); c.yaw = ease(c.yaw, want.yaw, k, dt); c.hor = ease(c.hor, want.hor, k, dt);
    c.x = pathX(c.z); c.v = s.first ? 0 : (c.z - wasZ) / dt; c.vyaw = s.first ? 0 : (c.yaw - wasYaw) / dt;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), ahead = (d, lat = 0) => [c.x + fx * d + fz * lat, c.z + fz * d - fx * lat];
    const hit = (x, z, r = 22) => { s.shocks.push({ t: s.t, x, z, r }); if (s.shocks.length > 8) s.shocks.shift(); };
    const gust = (pow, dir = s.side) => { s.gusts.push({ t: s.t, dir, x: c.x - dir * 46, pow }); if (s.gusts.length > 5) s.gusts.shift(); };
    const crack = (x, z, ang, n, len, o) => { crackFrom(() => rand(s), sd, s.cracks, x, z, ang, n, len, { t: s.t, ...o }); for (let young = s.cracks.filter((x) => !x.keep).length; young > MAX_CRACKS; young--) s.cracks.splice(s.cracks.findIndex((x) => !x.keep), 1); }; // only the onsets' own cracks are counted: the great fractures stay
    const shed = (count) => { // the boughs nearest the blow let their snow go
      const cx0 = Math.floor(c.x / CELL), cz0 = Math.floor(c.z / CELL), found = [];
      for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const t = treeAt(cx0 + i, cz0 + j, sd); if (!t || t.kind === 1) continue; const dx = t.x - c.x, dz = t.z - c.z, D = dx * fx + dz * fz, X = dx * fz - dz * fx; if (D > 3 && D < 28 && Math.abs(X) < D * 0.75) found.push([t, hash3(t.id, s.shocks.length, Math.floor(s.t * 60), sd)]); }
      found.sort((a, b) => a[1] - b[1]);
      for (const [t] of found.slice(0, count)) { s.sheds.push({ id: t.id, t: s.t }); s.puffs.push({ x: t.x, z: t.z, y: t.h * (0.45 + 0.4 * rand(s)), t: s.t, r: t.h * 0.16, vx: s.wind }); }
      s.sheds = s.sheds.filter((x) => s.t - x.t < 21); while (s.puffs.length > MAX_PUFFS) s.puffs.shift();
    };
    // a new section: the wind turns, and on the lake the ice lets go all the way to the horizon
    if (idx !== s.sec && !s.first) {
      s.side = -s.side; s.windTo = s.side * (0.25 + 0.6 * storm); gust(1); s.flash = Math.max(s.flash, m.stage === 3 ? 0.9 : 0.35);
      if (m.lake && m.stage >= 2) { greatCrack(s, idx, false); const [x, z] = ahead(5); hit(x, z, 60); s.clearTo = 1; }
      else shed(8);
      if (m.stage === 4) s.freeze = 1.6;
    }
    s.sec = idx;
    const onLake = isLake(...ahead(9), sd), busy = events.length > 0;
    let notes = 0;
    for (const e of events) {
      const job = jobOf(s, e), g = clamp((e.gain ?? 1) * (e.velocity ?? 1), 0.3, 1.5), secs = clamp((e.dur ?? 0.25) / s.cps, 0.1, 12);
      if (job !== 'hat') s.clearTo = Math.max(s.clearTo, job === 'note' ? 0.5 : 1);
      if (job === 'kick' || job === 'fx') {
        const [x, z] = ahead(5 + rand(s) * 7, (rand(s) - 0.5) * 8), big = job === 'fx';
        hit(x, z, big ? 50 : 24); s.flash = Math.max(s.flash, big ? 0.7 : 0.16);
        if (isLake(x, z, sd)) crack(x, z, c.yaw + (rand(s) - 0.5) * 1.6, big ? 30 : 12 + Math.floor(rand(s) * 8), big ? 3.4 : 1.7, { speed: big ? 26 : 34, branch: 0.3, keep: big });
        else shed(big ? 9 : 5);
      } else if (job === 'snare') {
        s.side = -s.side; s.windTo = s.side * (0.4 + 0.5 * s.storm); s.wind = s.windTo * 0.7; gust(0.8); s.vortex = { x: 0.25 + rand(s) * 0.5, y: 0.25 + rand(s) * 0.4, a: 1, dir: s.side };
        if (onLake) { const [x, z] = ahead(4 + rand(s) * 5, -s.side * (3 + rand(s) * 4)); crack(x, z, c.yaw + s.side * (1.2 + rand(s) * 0.5), 9, 2.4, { speed: 90, branch: 0.08, jit: 0.15 }); }
      } else if (job === 'hat') {
        const gx = e.pan !== undefined && e.pan !== 0.5 ? e.pan : rand(s), gy = 0.15 + rand(s) * 0.6;
        for (let i = 0; i < 4; i++) s.glints.push({ x: gx + (rand(s) - 0.5) * 0.22, y: gy + (rand(s) - 0.5) * 0.2, t: s.t + i * 0.03, r: 0.5 + rand(s) });
        while (s.glints.length > MAX_GLINTS) s.glints.shift();
      } else if (job === 'bass') {
        if (e.note !== null && e.note !== undefined) { if (e.note !== s.lastBass) s.side = e.note > s.lastBass ? 1 : -1; s.lastBass = e.note; }
        s.windTo = s.side * (0.1 + 0.14 * g + 0.5 * s.storm);
        if (onLake) { const [x, z] = ahead(6 + rand(s) * 12, (rand(s) - 0.5) * 12); s.blooms.push({ x, z, t: s.t, dur: secs, r: 5 + 4 * g }); if (s.blooms.length > 6) s.blooms.shift(); crack(x, z, rand(s) * TAU, 5 + Math.floor(rand(s) * 4), 1.3, { speed: 9, branch: 0.12 }); }
        else { gust(0.6 + 0.5 * g); }
      } else if (job === 'note' && notes++ < 4) {
        const D = 9 + 30 * rand(s), lat = clamp(((e.note ?? 62) - 62) / 14, -1, 1) * D * 0.55 + (rand(s) - 0.5) * 2, [x, z] = ahead(D, lat), ice = isLake(x, z, sd);
        s.shafts.push({ x, z, t: s.t, dur: Math.min(secs, 5), ice: ice ? 1 : 0, g }); if (s.shafts.length > 10) s.shafts.shift();
        if (ice) { s.frost.push({ x, z, t: s.t, r: 0.8 + 1.4 * rand(s), a: rand(s) * TAU, n: 5 + Math.floor(rand(s) * 3) }); if (s.frost.length > MAX_FROST) s.frost.shift(); }
        s.glow = Math.max(s.glow, 0.35);
      } else if (job === 'voice' || job === 'pad') {
        const long = job === 'voice' ? 5.5 : Math.min(secs, 6);
        s.fogs.push({ t: s.t, dur: long, ph: rand(s) * 9 }); if (s.fogs.length > 4) s.fogs.shift();
        s.glowEnd = s.t + long; s.fog = Math.min(1, s.fog + 0.3);
      }
      s.susEnd = Math.max(s.susEnd, s.t + (job === 'voice' ? 5.5 : secs));
    }
    // the weather: the storm is the script's, a riser leans on it; the wind settles toward a drift on its own side
    const riser = clock.riserBars ? 1 - clock.riser / clock.riserBars : 0;
    s.storm = ease(s.storm, clamp(storm + (clock.riser ? 0.3 * riser : 0)), 0.8, dt);
    s.wind = ease(s.wind, s.windTo, 3, dt); s.windTo = ease(s.windTo, s.side * (0.05 + 0.5 * s.storm), 0.45, dt);
    s.clear = ease(s.clear, s.clearTo, s.clearTo > s.clear ? 12 : 4, dt); s.clearTo = decay(s.clearTo, 1.1, dt); s.flash = decay(s.flash, 3.5, dt); s.fog = ease(s.fog, 0.2 + 0.3 * s.storm, 0.12, dt);
    s.glow = ease(s.glow, s.t < (s.glowEnd ?? 0) ? 1 : 0, s.t < (s.glowEnd ?? 0) ? 1.2 : 0.5, dt);
    s.sky = ease(s.sky, m.stage === 4 ? 1 : m.stage === 3 ? 0 : 0.25 * (1 - s.storm), 0.25, dt);
    if (m.stage === 3 || s.storm > 0.5) { s.cover = Math.min(1, s.cover + dt * 0.02 * s.storm); s.plaster = Math.min(1, s.plaster + dt * 0.03 * s.storm); }
    // time: silence and dropouts stop it and then run it gently backward; a whiteout holds its breath on the last beat of every fourth bar
    if (busy) s.hush = 0; else if (s.t > s.susEnd + 0.8 || clock.dropout) s.hush += dt;
    s.freeze = Math.max(0, s.freeze - dt);
    const held = m.stage === 3 && clock.bar % 4 === 3 && clock.beat === clock.beats - 1;
    const tsTo = s.freeze > 0 || held ? 0 : clock.dropout || s.hush > 0.3 ? (s.hush > 1.6 ? -0.3 : 0) : 1;
    s.ts = ease(s.ts, tsTo, tsTo === 1 ? 9 : 5, dt);
    const ts = s.ts, wdt = dt * ts;
    s.drift += s.wind * wdt * 14;
    // fractures run at their own speed; young ones close while time runs backward, and the small ones heal with age
    for (const k of s.cracks) {
      const age = s.t - k.t - k.wait; if (age < 0) continue;
      if (ts < -0.05 && !k.keep) k.g = Math.max(1, k.g - k.sp * 0.5 * dt);
      else if (!k.keep && age > 40) k.g -= dt * 2;
      else k.g = Math.min(k.n, k.g + k.sp * dt * Math.max(0.15, Math.abs(ts)));
    }
    s.cracks = s.cracks.filter((k) => k.keep || k.g > 0 || s.t - k.t - k.wait < 1);
    s.vortex.a = decay(s.vortex.a, 0.5, dt);
    // the snow in the air: wind, fall, the camera's own motion (forward spreads it from the vanishing point, a turn slides it), gust fronts, a vortex
    const hx = 0.5, v = s.vortex;
    for (const f of s.flakes) {
      let [vx, vy] = flakeV(s, f);
      for (const g of s.gusts) { const front = (g.x + g.dir * (s.t - g.t) * 42 - c.x) / (4 + 40 * (1 - f.d)), behind = (front - (f.x - 0.5) * s.aspect * 0.9) * g.dir; if (behind > 0 && behind < 1.2) { vx += g.dir * g.pow * (1.2 - behind) * (0.5 + f.d); vy -= 0.05 * g.pow; } }
      if (v.a > 0.03) { const dx = (f.x - v.x) * s.aspect, dy = f.y - v.y, r2 = dx * dx + dy * dy + 0.01; if (r2 < 0.12) { const w = v.a * v.dir * 0.09 / r2 * f.d; vx += -dy * w; vy += dx * w; } }
      f.x += (vx * wdt) / s.aspect + ((f.x - hx) * c.v * 0.014 * f.d - c.vyaw * 0.55 * (0.3 + 0.7 * f.d)) * dt;
      f.y += vy * wdt + (f.y - c.hor) * c.v * 0.014 * f.d * dt;
      if (f.y > 1.03) { f.y = -0.03; f.x = rand(s); } else if (f.y < -0.04) { f.y = 1.03; f.x = rand(s); }
      if (f.x < -0.03) { f.x += 1.06; f.y = rand(s); } else if (f.x > 1.03) { f.x -= 1.06; f.y = rand(s); }
    }
    for (const p of s.puffs) { p.x += (p.vx + s.wind) * 6 * wdt; p.y -= 2.4 * wdt; }
    s.puffs = s.puffs.filter((p) => s.t - p.t < 3.2); s.glints = s.glints.filter((g) => s.t - g.t < 0.9);
    s.shafts = s.shafts.filter((x) => s.t - x.t < x.dur + 1.6); s.fogs = s.fogs.filter((x) => s.t - x.t < x.dur + 3); s.blooms = s.blooms.filter((x) => s.t - x.t < x.dur + 2.5);
    s.first = false;
  },

  draw(s, ctx, w, h) {
    const c = s.cam, sd = s.sd, hy = c.hor * h, cx = w / 2, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), half = s.aspect * 0.5 / F;
    const S = s.storm, vis = clamp(1 - S * (1 - 0.55 * s.clear)), white = clamp(S * 1.15) * (1 - 0.62 * s.clear), inForest = clamp((SHORE - 4 - c.z) / 18);
    // world to camera: X to the right, D ahead; the ground at depth D is gy(D) down the frame
    const X = (wx, wz) => (wx - c.x) * cs - (wz - c.z) * sn, Dp = (wx, wz) => (wx - c.x) * sn + (wz - c.z) * cs;
    const sx = (Xc, D) => cx + (Xc * F / D) * h, gy = (D, up = 0) => hy + ((c.y - up) * F / D) * h;
    const fogD = lerp(lerp(120, 34, inForest), 7, S * (1 - 0.5 * s.clear)), fogOf = (D) => 1 - Math.exp(-D / fogD);
    const haze = mix(mix(HAZE, DEEP, inForest * 0.75), STORM, white * 0.9), light = 1 + 0.5 * s.flash; // what distance fades to: dark among the trees, pale over the lake, white in the storm
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // ---- the sky: darkest overhead, haze at the horizon; stars and the moon when it clears, cloud when it does not ----
    const az = (a) => cx + Math.tan(clamp(a - c.yaw, -1.4, 1.4)) * F * h, clearSky = s.sky * (1 - white);
    let g = ctx.createLinearGradient(0, 0, 0, Math.max(1, hy));
    g.addColorStop(0, col(mix(SKY, STORM, white * 0.75))); g.addColorStop(0.55, col(mix([219, 44, 11 + 5 * s.glow], STORM, white * 0.8))); g.addColorStop(1, col(mix(haze, [200, 40, 46], 0.25 * s.glow)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hy + 1);
    if (clearSky > 0.05) { // stars turn with the camera
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = hsla(210, 30, 92, clearSky * (0.3 + 0.33 * b)); ctx.beginPath();
        for (let i = 0; i < 170; i++) { const a = hash3(i, 1, 11, sd) * TAU, el = hash3(i, 2, 11, sd), da = ((a - c.yaw + Math.PI * 3) % TAU) - Math.PI; if (Math.abs(da) > 0.9) continue; const tw = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.t * (1 + 3 * hash3(i, 4, 11, sd)) + i))) * clamp(el * 4 + 0.2); if (Math.min(2, Math.floor(tw * 3)) !== b) continue; const r = h * 0.0016 * (0.6 + 1.6 * hash3(i, 3, 11, sd) ** 3); ctx.rect(cx + Math.tan(da) * F * h, hy - (0.04 + el * 0.9) * h * 0.95, r * 2, r * 2); }
        ctx.fill();
      }
    }
    const moonX = az(MOON), moonY = hy - 0.3 * h, moonA = clamp(0.25 + s.sky - white) * (Math.abs(((MOON - c.yaw + Math.PI * 3) % TAU) - Math.PI) < 1.3 ? 1 : 0);
    if (moonA > 0.02) { // the moon behind thin cloud, and its 22 degree halo of ice when the air is full of crystals
      g = ctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, h * 0.34); g.addColorStop(0, hsla(205, 40, 90, 0.55 * moonA)); g.addColorStop(0.06, hsla(205, 40, 80, 0.3 * moonA)); g.addColorStop(0.3, hsla(210, 40, 60, 0.08 * moonA)); g.addColorStop(1, hsla(210, 40, 50, 0));
      ctx.fillStyle = g; ctx.fillRect(moonX - h * 0.34, moonY - h * 0.34, h * 0.68, h * 0.68);
      ctx.fillStyle = hsla(205, 30, 94, moonA); ctx.beginPath(); ctx.arc(moonX, moonY, h * 0.016, 0, TAU); ctx.fill();
      const halo = moonA * clamp(0.1 + 0.5 * s.glow + 0.45 * s.sky), hr = h * 0.2;
      g = ctx.createRadialGradient(moonX, moonY, hr * 0.9, moonX, moonY, hr * 1.25); g.addColorStop(0, hsla(195, 50, 82, 0)); g.addColorStop(0.3, hsla(195, 55, 84, 0.16 * halo)); g.addColorStop(1, hsla(200, 50, 80, 0));
      ctx.fillStyle = g; ctx.fillRect(moonX - hr * 1.3, moonY - hr * 1.3, hr * 2.6, hr * 2.6);
      for (const sg of [-1, 1]) { const dx = moonX + sg * hr; g = ctx.createRadialGradient(dx, moonY, 0, dx, moonY, hr * 0.14); g.addColorStop(0, hsla(190, 60, 90, 0.3 * halo)); g.addColorStop(1, hsla(190, 60, 80, 0)); ctx.fillStyle = g; ctx.fillRect(dx - hr * 0.14, moonY - hr * 0.14, hr * 0.28, hr * 0.28); } // the mock moons on the halo
    }
    const aur = clamp(0.9 * s.sky + 0.12 * s.glow * (1 - inForest)) * (1 - white) * 0.1; // the aurora: thin, and only under an open sky
    if (aur > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < 2; b++) for (let i = 0; i < 26; i++) {
        const a = -1.2 + b * 0.5 + (i / 26) * 2.6, da = ((a - c.yaw + Math.PI * 3) % TAU) - Math.PI; if (Math.abs(da) > 1) continue;
        const x = cx + Math.tan(da) * F * h, top = hy - (0.34 + 0.16 * b + 0.12 * Math.sin(a * 3 + s.t * 0.11 + b * 2)) * h, len = (0.1 + 0.14 * noise1(a * 6 + s.t * 0.25, sd + b)) * h;
        const al = aur * 0.5 * (0.3 + 0.7 * noise1(a * 9 - s.t * 0.35, sd + 4 + b)); // three rays overlap at any point, so no ray's edge shows
        const rw = (2.6 / 26) * F * h * (1 + Math.tan(da) ** 2) * 3.2; // each ray wider than the gap to the next, so the curtain is a sheet and not a comb
        g = ctx.createLinearGradient(0, top - len, 0, top + len * 0.3); g.addColorStop(0, hsla(200, 60, 60, 0)); g.addColorStop(0.75, hsla(168 + 22 * b, 60, 62, al)); g.addColorStop(1, hsla(165, 60, 60, 0));
        ctx.fillStyle = g; ctx.fillRect(x - rw / 2, top - len, rw, len * 1.3);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const cloud = clamp(1 - s.sky * 1.1) * (1 - white * 0.5); // cloud banks, lit from below by whatever the horizon is doing
    if (cloud > 0.03) for (let i = 0; i < 6; i++) {
      const a = hash3(i, 5, 13, sd) * TAU + s.drift * 0.0012 * (1 + (i % 3)), da = ((a - c.yaw + Math.PI * 3) % TAU) - Math.PI; if (Math.abs(da) > 1.25) continue;
      const x = cx + Math.tan(da) * F * h, y = hy - (0.16 + 0.5 * hash3(i, 6, 13, sd)) * h, r = (0.22 + 0.3 * hash3(i, 7, 13, sd)) * h;
      g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col(mix([216, 26, 17 + 10 * s.glow + 30 * s.flash], STORM, white * 0.6), 0.5 * cloud)); g.addColorStop(1, col([216, 26, 14], 0));
      ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(2.4, 0.7); ctx.translate(-x, -y); ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    }

    // ---- the mountains beyond the lake: two ridges that turn with the camera, snow on the side the moon is on ----
    for (let layer = 0; layer < 2; layer++) {
      const base = mix(mix([216, 30, 15 + 5 * layer], haze, 0.62 - 0.2 * layer), STORM, white), amp = (0.2 - 0.08 * layer) * (0.75 + 0.5 / (1 + c.y * 0.05));
      const ridge = (a) => { const t = a * (3.2 + layer * 1.7) + layer * 40; const n = noise1(t, sd + layer) * 0.55 + noise1(t * 3.1, sd + 5 + layer) * 0.3 + noise1(t * 9, sd + 9) * 0.15; return hy - (0.015 + amp * n * n) * h; };
      g = ctx.createLinearGradient(0, hy - (0.015 + amp) * h, 0, hy); g.addColorStop(0, col(mix(base, SNOW, 0.3 * (0.4 + moonA)), 1 - white * 0.6)); g.addColorStop(0.7, col(base, 1 - white * 0.6)); g.addColorStop(1, col(mix(base, haze, 0.6), 1 - white * 0.6)); // snow high up, haze at the foot
      const step = 0.012, a0 = Math.floor((c.yaw - 1) / step);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx + Math.tan(a0 * step - c.yaw) * F * h, hy + 1);
      for (let i = a0; i * step <= c.yaw + 1; i++) ctx.lineTo(cx + Math.tan(i * step - c.yaw) * F * h, ridge(i * step));
      ctx.lineTo(cx + Math.tan(1) * F * h, hy + 1); ctx.fill();
    }
    if (s.glow > 0.02) { g = ctx.createLinearGradient(0, hy - 0.2 * h, 0, hy); g.addColorStop(0, hsla(195, 60, 70, 0)); g.addColorStop(1, hsla(195, 60, 74, 0.3 * s.glow * (1 - white))); ctx.fillStyle = g; ctx.fillRect(0, hy - 0.2 * h, w, 0.2 * h); }

    // ---- the ground: ice everywhere, then the forest's snow where each column's ray is on the land side of the shoreline ----
    const yD = (D) => clamp(gy(D), hy, h * 1.2);
    g = ctx.createLinearGradient(0, hy, 0, Math.max(hy + 1, yD(2.5)));
    const iceNear = mix(ICE, STORM, white * 0.7 + s.cover * 0.12);
    g.addColorStop(0, col(mix(mix(ICE, haze, 0.86), [200, 45, 40], 0.2 * s.glow))); g.addColorStop(clamp((yD(110) - hy) / (yD(2.5) - hy + 1), 0.02, 0.3), col(mix(iceNear, haze, 0.55))); g.addColorStop(clamp((yD(30) - hy) / (yD(2.5) - hy + 1), 0.31, 0.7), col(mix(iceNear, haze, 0.2))); g.addColorStop(1, col(mix(iceNear, [200, 60, 4], 0.4)));
    ctx.fillStyle = g; ctx.fillRect(0, hy, w, h - hy);
    if (moonA > 0.02) { // the moon's road on the ice: it begins at the far shore's edge, never on the land beyond it
      const mk = (moonX - cx) / (h * F), mkz = -mk * sn + cs, roadTop = mkz > 0.03 ? gy((FAR - c.z) / mkz) : hy;
      ctx.fillStyle = hsla(195, 50, 90, 0.5 * moonA * (1 - inForest));
      for (let i = 0; i < 90; i++) { const u = hash3(i, 1, 19, sd), D = 6 + 240 * u * u, y = gy(D); if (y > h || y < roadTop) continue; const tw = 0.5 + 0.5 * Math.sin(s.t * (2 + 4 * hash3(i, 2, 19, sd)) + i * 2.1); ctx.globalAlpha = tw * tw; const ww = (0.5 + hash3(i, 3, 19, sd)) * 2.2 * F / D * h; ctx.fillRect(moonX + (hash3(i, 4, 19, sd) + hash3(i, 5, 19, sd) - 1) * (0.03 + (y - roadTop) / h * 0.3) * h - ww / 2, y, ww, Math.max(1, h * 0.0022)); }
      ctx.globalAlpha = 1;
    }
    // a point on the ground through a screen column at depth D, and the land's edge along that column
    const ray = (px) => { const k = (px - cx) / (h * F); return [k * cs + sn, -k * sn + cs]; };
    ctx.fillStyle = col(mix(mix(PINE, haze, 0.7), STORM, white)); ctx.beginPath(); // the far shore: a low dark line of forest under the mountains, where each column's ray reaches it
    for (let i = 0, pen = false; i <= 120; i++) {
      const px = (i / 120) * w, [kx, kz] = ray(px);
      if (kz < 0.03) { if (pen) { ctx.lineTo(((i - 1) / 120) * w, hy); pen = false; } continue; }
      const D = (FAR - c.z) / kz, y = gy(D);
      if (!pen) { ctx.moveTo(px, hy); pen = true; } ctx.lineTo(px, y); if (i === 120) ctx.lineTo(px, hy);
    }
    ctx.beginPath();
    for (let i = Math.floor((c.x - 1500) / 3), end = Math.ceil((c.x + 1500) / 3), pen = false, lx = 0, ly = 0; i <= end + 1; i++) {
      const wx = i * 3, D = Dp(wx, FAR), ok = i <= end && D > 20 && Math.abs(X(wx, FAR)) < D * half + 12;
      if (!ok) { if (pen) { ctx.lineTo(lx, ly); pen = false; } continue; }
      const px = sx(X(wx, FAR), D), y = gy(D) + 1, top = y - ((4 + 6 * noise1(wx * 0.3, sd + 17) + 4 * noise1(wx * 0.9, sd + 18)) * F / D) * h;
      if (!pen) { ctx.moveTo(px, y); pen = true; } ctx.lineTo(px, top); lx = px; ly = y;
    }
    ctx.fill();
    if (moonA > 0.02 && moonY < hy) { // the moon's beam: a cone of light from the moon down onto the ice, in front of the mountains and the far shore
      const ma = moonA * (1 - inForest), span = h - moonY, at = (y) => clamp((y - moonY) / span);
      g = ctx.createLinearGradient(0, moonY, 0, h); g.addColorStop(0, hsla(200, 50, 80, 0)); g.addColorStop(at(hy) * 0.6, hsla(200, 50, 80, 0.05 * ma)); g.addColorStop(at(hy), hsla(200, 50, 80, 0.3 * ma)); g.addColorStop(at(hy + (h - hy) * 0.5), hsla(200, 50, 70, 0.1 * ma)); g.addColorStop(1, hsla(200, 50, 70, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(moonX - h * 0.008, moonY); ctx.lineTo(moonX + h * 0.008, moonY); ctx.lineTo(moonX + h * 0.008 + span * 0.2, h); ctx.lineTo(moonX - h * 0.008 - span * 0.2, h); ctx.fill();
    }
    const land = [], lx0 = Math.floor((c.x - 700) / 5) * 5;
    for (let x = lx0; x <= c.x + 700; x += 5) land.push(X(x, shoreAt(x, sd)), Dp(x, shoreAt(x, sd)));
    land.push(X(c.x + 700, SHORE - 900), Dp(c.x + 700, SHORE - 900), X(lx0, SHORE - 900), Dp(lx0, SHORE - 900));
    g = ctx.createLinearGradient(0, hy, 0, h); g.addColorStop(0, col(mix(mix(SNOW, haze, 0.86), STORM, white))); g.addColorStop(0.3, col(mix(mix(SNOW, SHADE, 0.55 + 0.3 * inForest), haze, 0.4))); g.addColorStop(1, col(mix(mix(SNOW, SHADE, 0.72 - 0.3 * s.plaster), STORM, white * 0.6)));
    ctx.fillStyle = g; ctx.beginPath();
    for (let i = 0, n = land.length / 2, pen = false; i < n; i++) { // cut at D = 0.5: a point ahead is kept, and where an edge crosses the cut its crossing is added
      const j = (i + 1) % n, ax = land[i * 2], aD = land[i * 2 + 1], bx = land[j * 2], bD = land[j * 2 + 1], put = (Xc, D) => { if (pen) ctx.lineTo(sx(Xc, D), gy(D)); else ctx.moveTo(sx(Xc, D), gy(D)); pen = true; };
      if (aD >= 0.5) put(ax, aD);
      if ((aD >= 0.5) !== (bD >= 0.5)) put(lerp(ax, bx, (0.5 - aD) / (bD - aD)), 0.5);
    }
    ctx.fill();

    // ---- what lies on the ground, by cell: drifts among the trees; on the lake old cracks, bubbles under the surface and patches of blown snow ----
    const reach = Math.min(150, Math.max(60, c.y * 9)), visD = Math.max(16, Math.min(reach, fogD * 3.5)), dist = (wx, wz) => Math.hypot(wx - c.x, wz - c.z); // detail, fades and fog go by true distance, never by depth along the view: a turn of the camera changes nothing about a thing
    const qp = []; // a drift lying on the ground, added to the current path: an ellipse with a ragged edge and a tail downwind; nothing when any of it is behind the eye
    const quad = (wx, wz, rx, rz, rot, steps = 10, wob = 0) => {
      const cr = Math.cos(rot), sr = Math.sin(rot); qp.length = 0;
      for (let i = 0; i < steps; i++) { const a = (i / steps) * TAU, k = wob ? 1 + 0.22 * Math.sin(a * 3 + wob) + 0.13 * Math.sin(a * 5 + wob * 2.3) + 0.35 * Math.max(0, Math.cos(a)) ** 3 : 1, ex = Math.cos(a) * rx * k, ez = Math.sin(a) * rz * k, x = wx + ex * cr - ez * sr, z = wz + ex * sr + ez * cr, D = Math.max(0.5, Dp(x, z)); qp.push(sx(X(x, z), D), gy(D)); }
      ctx.moveTo(qp[0], qp[1]); for (let i = 2; i < qp.length; i += 2) ctx.lineTo(qp[i], qp[i + 1]); ctx.closePath();
      return true;
    };
    const G = 9, gx0 = Math.floor((c.x - visD) / G), gz0 = Math.floor((c.z - visD) / G), gn = Math.ceil((2 * visD) / G);
    const cells = [];
    for (let i = 0; i <= gn; i++) for (let j = 0; j <= gn; j++) { const ci = gx0 + i, cj = gz0 + j, wx = (ci + 0.5) * G, wz = (cj + 0.5) * G, D = Dp(wx, wz), r = dist(wx, wz); if (D < -30 || r > visD || Math.abs(X(wx, wz)) > Math.max(0, D) * half * 1.1 + 30) continue; cells.push([ci, cj, r]); } // the margin is the widest drift: nothing is dropped while any of it shows
    // old cracks: every cell's corner joined to its neighbours, so the web runs unbroken over the whole lake; drawn twice, the lower copy the same crack seen down through the ice
    for (let pass = 0; pass < 3; pass++) { // pass 0: the copy below, near only; 1: near, brighter; 2: far, faint
      ctx.strokeStyle = pass === 0 ? hsla(205, 60, 50, 0.2 * (1 - white)) : hsla(195, 40, 84, (pass === 1 ? 0.3 : 0.12) * (1 - white)); ctx.lineWidth = Math.max(0.5, h * (pass === 0 ? 0.0024 : pass === 1 ? 0.0015 : 0.001)); ctx.beginPath();
      for (const [ci, cj, D0] of cells) {
        if (pass === 2 ? D0 <= 22 || D0 > 70 : D0 > 22) continue;
        const P = (a, b) => [(a + 0.1 + 0.8 * hash3(a, b, 21, sd)) * G, (b + 0.1 + 0.8 * hash3(a, b, 22, sd)) * G], [x0, z0] = P(ci, cj);
        for (let e = 0; e < 2; e++) {
          if (hash3(ci, cj, 23 + e, sd) > 0.52) continue;
          const [x1, z1] = e ? P(ci, cj + 1) : P(ci + 1, cj);
          if (!isLake(x0, z0, sd) || !isLake(x1, z1, sd)) continue;
          let pen = false;
          for (let k = 0; k <= 5; k++) { // a wandering line between the two corners
            const t = k / 5, jig = k % 5 ? 2.6 : 0, x = lerp(x0, x1, t) + (hash3(ci * 5 + k, cj, 25 + e, sd) - 0.5) * jig, z = lerp(z0, z1, t) + (hash3(ci, cj * 5 + k, 27 + e, sd) - 0.5) * jig, D = Dp(x, z);
            if (D < 0.6) { pen = false; continue; } const px = sx(X(x, z), D), py = gy(D, pass ? 0 : -0.5); if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py); pen = true;
          }
        }
      }
      ctx.stroke();
    }
    for (let q = 0; q < 3; q++) { // bubbles: columns of pale discs caught as they rose, near enough to see into the ice; one path per depth
      ctx.fillStyle = hsla(195, 50, 86, (0.2 - q * 0.055) * (1 - white)); ctx.beginPath();
      for (const [ci, cj, D0] of cells) {
        if (D0 > 26 || hash3(ci, cj, 31, sd) > 0.6) continue;
        const bx = (ci + hash3(ci, cj, 32, sd)) * G, bz = (cj + hash3(ci, cj, 33, sd)) * G; if (!isLake(bx, bz, sd)) continue;
        const n = 3 + Math.floor(hash3(ci, cj, 34, sd) * 6);
        for (let k = 0; k < n; k++) {
          const x = bx + (hash3(ci * 7 + k, cj, 35, sd) - 0.5) * 2.4, z = bz + (hash3(ci, cj * 7 + k, 36, sd) - 0.5) * 2.4, D = Dp(x, z), rb = dist(x, z); if (D < 0.7 || rb > 24) continue;
          const r = 0.07 + 0.2 * hash3(ci + k, cj - k, 37, sd), deep = 0.15 + 0.5 * hash3(ci - k, cj + k, 38, sd), px = sx(X(x, z), D), py = gy(D, -deep * (q + 1) * 0.5), rr = (r * (1 - q * 0.22) * F / D) * h * clamp((24 - rb) / 8);
          ctx.moveTo(px + rr, py); ctx.ellipse(px, py, rr, rr * clamp(c.y / D + 0.08, 0.1, 1), 0, 0, TAU);
        }
      }
      ctx.fill();
    }
    for (let band = 0; band < 4; band++) for (let layer = 0; layer < 2; layer++) { // snow lying on the ice (more of it once a storm has been through), and drifts in the forest: a path per distance
      const lo = [-99, 22, 45, 80][band], hi = [22, 45, 80, 1e9][band], f = fogOf([12, 32, 60, 110][band]); if (layer && band === 3) continue;
      ctx.fillStyle = layer ? col(mix(mix(SNOW, SHADE, 0.12), haze, f), 0.4 * (1 - white)) : col(mix(mix(SNOW, SHADE, 0.4), haze, f), 0.5 * (1 - white)); ctx.beginPath();
      for (const [ci, cj, D0] of cells) {
        if (D0 < lo || D0 >= hi) continue;
        const wx = (ci + hash3(ci, cj, 41, sd)) * G, wz = (cj + hash3(ci, cj, 42, sd)) * G, lake = isLake(wx, wz, sd), r = hash3(ci, cj, 43, sd);
        if (lake ? r > 0.2 + 0.14 * s.cover : r > 0.8) continue;
        const rx = (4 + 7 * hash3(ci, cj, 44, sd)) * (1 + s.cover * 0.7) * clamp((visD - D0) / 14), rz = rx * (0.26 + 0.3 * hash3(ci, cj, 45, sd)), rot = (hash3(ci, cj, 46, sd) - 0.5) * 0.3;
        if (layer) quad(wx + rx * 0.15, wz + rz * 0.1, rx * 0.62, rz * 0.5, rot, 14, 2 + r * 70); else quad(wx, wz, rx, rz, rot, band < 2 ? 20 : 10, 1 + r * 40);
      }
      ctx.fill();
    }
    // powder running over the surface with the wind, surging on the beat's own drift
    ctx.strokeStyle = col(mix(SNOW, haze, 0.3), 0.1 + 0.25 * clamp(Math.abs(s.wind) * 1.5 + S)); ctx.lineWidth = Math.max(1, h * 0.004);
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const D = 4 + 70 * hash3(i, 1, 51, sd) ** 1.6, span = D * half * 2.6, off = ((hash3(i, 2, 51, sd) * span + s.drift * (0.6 + 0.8 * hash3(i, 3, 51, sd))) % span + span) % span - span / 2, len = (3 + 6 * hash3(i, 4, 51, sd)) * (1 + S * 2);
      for (let k = 0; k <= 6; k++) { const Xc = off + (k / 6) * len, Dk = D + Math.sin(Xc * 0.6 + i + s.t * 0.8) * 0.5; if (Dk < 0.8) continue; const px = sx(Xc, Dk), py = gy(Dk); if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    }
    ctx.stroke();

    // ---- what the music did to the ice ----
    for (const b of s.blooms) { // pressure under the surface: a cold light swelling where the bass leans
      const D = Dp(b.x, b.z); if (D < 1) continue; const age = s.t - b.t, a = clamp(age * 5) * clamp(1 - (age - b.dur) / 2.5) * (1 - white), px = sx(X(b.x, b.z), D), py = gy(D, -0.6), rr = (b.r * (0.6 + 0.4 * clamp(age * 2)) * F / D) * h, sq = clamp(c.y / D + 0.05, 0.06, 1);
      ctx.save(); ctx.translate(px, py); ctx.scale(1, sq); g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr); g.addColorStop(0, hsla(190, 65, 62, 0.34 * a)); g.addColorStop(0.5, hsla(198, 65, 44, 0.16 * a)); g.addColorStop(1, hsla(200, 70, 40, 0));
      ctx.fillStyle = g; ctx.fillRect(-rr, -rr, rr * 2, rr * 2);
      ctx.restore();
    }
    for (const f of s.frost) { // frost where a shaft of light landed: ferns of crystal that stay
      const D = Dp(f.x, f.z); if (D < 1 || D > visD) continue; const grow = clamp((s.t - f.t) / 2.5), a = (1 - fogOf(D) * 0.8) * (1 - white);
      const fid = Math.floor(f.a * 1e4), pxc = sx(X(f.x, f.z), D), pyc = gy(D), rr = (f.r * grow * F / D) * h; // a bloom of rime, and needles of uneven length through it
      ctx.save(); ctx.translate(pxc, pyc); ctx.scale(1, clamp(c.y / D + 0.05, 0.06, 1)); g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr * 1.3); g.addColorStop(0, hsla(192, 45, 86, 0.3 * a)); g.addColorStop(1, hsla(195, 45, 80, 0)); ctx.fillStyle = g; ctx.fillRect(-rr * 1.3, -rr * 1.3, rr * 2.6, rr * 2.6); ctx.restore();
      if (D > 40) continue;
      ctx.strokeStyle = hsla(190, 50, 90, 0.5 * a); ctx.lineWidth = Math.max(0.5, (0.02 * F / D) * h); ctx.beginPath();
      for (let k = 0; k < f.n * 2; k++) { const an = hash3(fid, k, 1, sd) * TAU, L = f.r * grow * (0.25 + 0.75 * hash3(fid, k, 2, sd)), bend = (hash3(fid, k, 3, sd) - 0.5) * 0.9; for (let q = 0; q <= 3; q++) { const t = q / 3, aa = an + bend * t, x = f.x + Math.cos(aa) * L * t, z = f.z + Math.sin(aa) * L * t, Dq = Dp(x, z); if (Dq < 0.6) break; if (q) ctx.lineTo(sx(X(x, z), Dq), gy(Dq)); else ctx.moveTo(sx(X(x, z), Dq), gy(Dq)); } }
      ctx.stroke();
    }
    const farGreat = [], farSmall = [];
    for (const k of s.cracks) { // fractures: the face of the break going down into the ice, a glow while it is young, the bright line on top, and the running tip
      const age = s.t - k.t - k.wait; if (age < 0 || k.g < 1) continue;
      const n = Math.min(k.n, Math.floor(k.g) + 1), fr = k.g - Math.floor(k.g), pts = []; let Dmin = 1e9;
      for (let i = 0; i < n; i++) { let x = k.p[i * 2], z = k.p[i * 2 + 1]; if (i === n - 1 && i > 0 && k.g < k.n) { x = lerp(k.p[i * 2 - 2], x, fr); z = lerp(k.p[i * 2 - 1], z, fr); } const D = Dp(x, z); if (D < 0.6) { pts.push(null); continue; } Dmin = Math.min(Dmin, dist(x, z)); pts.push([sx(X(x, z), D), gy(D), gy(D, -(k.great ? 1.6 : 0.7)), D]); }
      if (Dmin > visD * 1.6) continue;
      const young = Math.exp(-age * (k.great ? 0.25 : 0.9)), a = (1 - white * 0.8) * (k.keep ? 1 : clamp(k.g / 3)), lw = clamp((0.05 * F / Dmin) * h, 0.7, h * 0.006) * (k.great ? 2 : 1);
      const path = (j) => { ctx.beginPath(); let pen = false; for (const p of pts) { if (!p) { pen = false; continue; } if (pen) ctx.lineTo(p[0], p[j]); else ctx.moveTo(p[0], p[j]); pen = true; } };
      const deepLook = Dmin < 30 || young > 0.3;
      if (!deepLook && k.g >= k.n) { (k.great ? farGreat : farSmall).push(pts); continue; }
      ctx.fillStyle = hsla(192, 70, 70, (0.07 + 0.2 * young) * a); ctx.beginPath(); let run = [];
      if (deepLook) for (const p of [...pts, null]) { if (p) { run.push(p); continue; } if (run.length > 1) { ctx.moveTo(run[0][0], run[0][1]); for (const r of run) ctx.lineTo(r[0], r[1]); for (let i = run.length - 1; i >= 0; i--) ctx.lineTo(run[i][0], run[i][2]); } run = []; }
      ctx.fill();
      if (young > 0.05) { ctx.strokeStyle = hsla(188, 90, 72, 0.4 * young * a); ctx.lineWidth = lw * 5; path(1); ctx.stroke(); }
      if (deepLook) { ctx.strokeStyle = hsla(200, 50, 60, 0.3 * a); ctx.lineWidth = lw * 0.7; path(2); ctx.stroke(); }
      ctx.strokeStyle = hsla(192, 60, 88 + 10 * young, (0.55 + 0.45 * young) * a); ctx.lineWidth = lw; path(1); ctx.stroke();
      const tip = pts[pts.length - 1];
      if (tip && k.g < k.n) { const r = clamp((1.2 * F / tip[3]) * h, h * 0.006, h * 0.06); g = ctx.createRadialGradient(tip[0], tip[1], 0, tip[0], tip[1], r); g.addColorStop(0, hsla(185, 90, 96, 0.95)); g.addColorStop(0.3, hsla(188, 90, 75, 0.45)); g.addColorStop(1, hsla(190, 90, 60, 0)); ctx.fillStyle = g; ctx.fillRect(tip[0] - r, tip[1] - r, r * 2, r * 2); }
    }
    for (const [list, lw] of [[farGreat, 2], [farSmall, 1]]) { // the old ones far off: one stroke for each kind
      if (!list.length) continue; ctx.strokeStyle = hsla(192, 60, 88, 0.6 * (1 - white * 0.8)); ctx.lineWidth = Math.max(0.7, h * 0.0016) * lw; ctx.beginPath();
      for (const pts of list) { let pen = false; for (const p of pts) { if (!p) { pen = false; continue; } if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); pen = true; } }
      ctx.stroke();
    }
    ctx.lineWidth = Math.max(1, h * 0.0035);
    for (const k of s.shocks) { // a blow's shock running out across the ground
      const age = s.t - k.t, r = age * 30, a = clamp(1 - r / k.r); if (a <= 0) continue;
      for (let ring = 0; ring < 2; ring++) { const rr = r * (1 - ring * 0.18); ctx.strokeStyle = hsla(190, 60, 88, a * (ring ? 0.3 : 0.75) * (1 - white * 0.5)); ctx.beginPath(); let pen = false; for (let i = 0; i <= 48; i++) { const an = (i / 48) * TAU, x = k.x + Math.cos(an) * rr, z = k.z + Math.sin(an) * rr, D = Dp(x, z); if (D < 0.6) { pen = false; continue; } const px = sx(X(x, z), D), py = gy(D); if (pen) ctx.lineTo(px, py); else ctx.moveTo(px, py); pen = true; } ctx.stroke(); }
    }
    for (const sh of s.shafts) { // where a shaft of light lands: a pool on the snow, a colder one in the ice
      const D = Dp(sh.x, sh.z); if (D < 1) continue; const age = s.t - sh.t, a = clamp(age * 10) * clamp(1 - (age - sh.dur) / 1.6) * sh.g * (1 - white * 0.6), px = sx(X(sh.x, sh.z), D), py = gy(D), rr = (2.6 * F / D) * h;
      ctx.save(); ctx.translate(px, py); ctx.scale(1, clamp(c.y / D + 0.05, 0.06, 1)); g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr); g.addColorStop(0, hsla(sh.ice ? 186 : 205, 70, 86, 0.6 * a)); g.addColorStop(0.5, hsla(sh.ice ? 190 : 208, 70, 66, 0.25 * a)); g.addColorStop(1, hsla(200, 70, 60, 0)); ctx.fillStyle = g; ctx.fillRect(-rr, -rr, rr * 2, rr * 2); ctx.restore();
    }

    // ---- the forest: far clumps, then every tree in view from the farthest in; snags, young trees and pines, each its own shape ----
    const shedAt = new Map(s.sheds.map((x) => [x.id, x.t]));
    const gustAt = (wx) => { let b = 0; for (const gu of s.gusts) { const behind = (gu.x + gu.dir * (s.t - gu.t) * 42 - wx) * gu.dir; if (behind > 0) b += gu.dir * gu.pow * Math.exp(-behind / 22) * clamp(behind / 3); } return b; };
    const trees = [], R = Math.min(60, fogD * 3.5 + 4), tx0 = Math.floor((c.x - R) / CELL), tz0 = Math.floor((c.z - R) / CELL), tn = Math.ceil((2 * R) / CELL);
    if (c.z - R < SHORE + 12) for (let i = 0; i <= tn; i++) for (let j = 0; j <= tn; j++) {
      if ((tz0 + j) * CELL > SHORE + 12) continue;
      const t = treeAt(tx0 + i, tz0 + j, sd); if (!t) continue;
      const D = Dp(t.x, t.z); if (D < 0.9 || dist(t.x, t.z) > R || Math.abs(X(t.x, t.z)) > D * half + 5) continue;
      t.D = D; t.r = dist(t.x, t.z); trees.push(t);
    }
    trees.sort((a, b) => b.D - a.D);
    const farCap = lerp(0.85, 1, white), dark = mix(PINE, STORM, 0.5 * s.plaster * white), snowC = mix(SNOW, SHADE, 0.25), treeHaze = mix(mix(haze, DEEP, 0.55), STORM, white * 0.9); // a far tree goes dark blue, not pale: the forest stays a silhouette
    { // beyond the trees drawn in full: the same trees, each where and as tall as it is, as plain silhouettes out to the limit of sight. The full tree fades in on top of its own silhouette, so nothing is ever swapped for something else
      const Sc = CELL * 4, R2 = Math.max(R, Math.min(150, fogD * 4.5)), bands = Array.from({ length: 12 }, () => []), lo = R - 10, bw = Math.max(1, (R2 - lo) / 12);
      if (c.z - R2 < SHORE + 12) for (let i = Math.floor((c.x - R2) / Sc), ie = Math.floor((c.x + R2) / Sc); i <= ie; i++) for (let j = Math.floor((c.z - R2) / Sc), je = Math.floor(Math.min(c.z + R2, SHORE + 12) / Sc); j <= je; j++) {
        const mx = (i + 0.5) * Sc, mz = (j + 0.5) * Sc, Dm = Dp(mx, mz), rm = dist(mx, mz); // a block of sixteen cells, dropped whole when it is out of range or out of view
        if (rm > R2 + Sc || rm < lo - Sc || Dm < -Sc || Math.abs(X(mx, mz)) > Math.max(0, Dm) * half + Sc * 1.5) continue;
        for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
          const t = treeAt(i * 4 + a, j * 4 + b, sd); if (!t || t.kind === 1) continue;
          const r = dist(t.x, t.z); if (r < lo || r >= R2) continue; const D = Dp(t.x, t.z); if (D < 1) continue;
          bands[Math.min(11, Math.floor((r - lo) / bw))].push(sx(X(t.x, t.z), D), gy(D), (t.h * F / D) * h, 0.11 + 0.06 * hash3(t.id, 2, 93, sd));
        }
      }
      for (let k = 11; k >= 0; k--) { // far bands first; the last of them goes all the way into the haze
        const list = bands[k]; if (!list.length) continue;
        const r = lo + (k + 0.5) * bw, cap = Math.max(farCap, clamp((r - R2 + 30) / 30));
        ctx.fillStyle = col(mix(mix(dark, snowC, 0.06 + 0.2 * s.plaster), treeHaze, Math.min(cap, Math.max(fogOf(r), cap > farCap ? cap : 0)))); ctx.beginPath();
        for (let q = 0; q < list.length; q += 4) { const px = list[q], py = list[q + 1], H = list[q + 2], wd = H * list[q + 3]; ctx.moveTo(px, py - H); ctx.lineTo(px + wd * 0.55, py - H * 0.5); ctx.lineTo(px + wd, py - H * 0.1); ctx.lineTo(px - wd, py - H * 0.1); ctx.lineTo(px - wd * 0.55, py - H * 0.5); }
        ctx.fill();
      }
    }
    const mdx = Math.sin(MOON + 0.6), mdz = Math.cos(MOON + 0.6); // shadows fall away from the moon
    const bankD = (fb) => lerp(150, 2.5, smooth(((s.t - fb.t) / (fb.dur + 3)) * 1.15)), banks = s.fogs.slice().sort((a, b) => bankD(a) - bankD(b)); // nearest last, popped as the trees come nearer than each
    if (c.y < 6) { // every shadow in one path
      ctx.fillStyle = col(mix(SHADE, haze, 0.3), 0.26 * (0.3 + moonA) * (1 - white)); ctx.beginPath();
      for (const t of trees) { if (t.r > 34) continue; const L0 = t.h * 1.1 * clamp((34 - t.r) / 10) * clamp((6 - c.y) / 2), D0 = Dp(t.x - mdx * L0, t.z - mdz * L0), L = D0 < 0.8 ? L0 * (t.D - 0.8) / (t.D - D0) : L0, ex = t.x - mdx * L, ez = t.z - mdz * L, De = Math.max(0.8, Dp(ex, ez)); const px = sx(X(t.x, t.z), t.D), py = gy(t.D), wdt = (t.h * 0.1 * F / t.D) * h; ctx.moveTo(px - wdt, py); ctx.lineTo(px + wdt, py); ctx.lineTo(sx(X(ex, ez), De), gy(De)); }
      ctx.fill();
    }
    let shade = -1; const flush = () => { if (shade >= 0) { ctx.fill(); shade = -1; } }; // far trees share a path while their shade of distance is the same
    for (const t of trees) {
      while (banks.length && bankD(banks[banks.length - 1]) > t.D) { flush(); bank(banks.pop()); }
      const D = t.D, f = fogOf(t.r), px = sx(X(t.x, t.z), D), py = gy(D), H = (t.h * F / D) * h, id = t.id;
      const sway = Math.sin(s.t * 1.1 - t.x * 0.13 - t.z * 0.07) * (0.012 + 0.05 * S) + Math.sin(s.t * 2.3 + id) * 0.004;
      const bend = (s.wind * 0.13 + gustAt(t.x) * 0.22 + sway) * H * (t.kind === 1 ? 0.3 : 1);
      const body = col(mix(dark, treeHaze, Math.min(farCap, f)), clamp((R - t.r) / 10));
      if (t.kind === 1) { // a snag: a bare leaning trunk and a few broken limbs
        flush(); ctx.strokeStyle = body; ctx.lineWidth = Math.max(1, H * 0.035); const lean = (hash3(id, 1, 91, sd) - 0.5) * 0.25 * H; ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + lean * 0.3, py - H * 0.5, px + lean + bend, py - H * 0.8);
        for (let k = 0; k < 4; k++) { const a = 0.3 + 0.12 * k, side = k % 2 ? 1 : -1, bx = px + lean * a, by = py - H * a; ctx.moveTo(bx, by); ctx.lineTo(bx + side * H * (0.1 + 0.08 * hash3(id, k, 92, sd)), by - H * 0.07); }
        ctx.stroke(); continue;
      }
      const lod = t.r < 40 ? 0 : 2, n = 6 + Math.floor(hash3(id, 1, 93, sd) * 4), wd = H * (0.11 + 0.06 * hash3(id, 2, 93, sd)), lean = (hash3(id, 3, 93, sd) - 0.5) * 0.06 * H;
      const shedT = shedAt.get(id), load = clamp((shedT === undefined ? 1 : clamp((s.t - shedT) / 20, 0.12, 1)) * (0.75 + 0.5 * hash3(id, 4, 93, sd)) + 0.4 * s.plaster);
      const tier = (i) => { const a = i / n, b = Math.min(1, (i + 1.8) / n), ww = wd * (1 - a * 0.84) * (0.8 + 0.4 * hash3(id, i, 94, sd)); return [px + lean * b + bend * b * b, py - H * (0.1 + 0.9 * b), px + lean * a + bend * a * a, py - H * (0.1 + 0.9 * a) + ww * 0.25, ww]; };
      const fade = clamp((R - t.r) / 10); // the last ten units of sight: a tree comes in from nothing, each at its own exact alpha
      if (lod === 2 && fade >= 1) { const b = Math.floor(Math.min(farCap, f) * 10); if (b !== shade) { flush(); ctx.fillStyle = col(mix(dark, treeHaze, (b + 0.5) / 10)); ctx.beginPath(); shade = b; } }
      else { flush(); ctx.fillStyle = col(mix(dark, treeHaze, Math.min(farCap, f)), fade); ctx.beginPath(); }
      ctx.rect(px - H * 0.011, py - H * 0.14, H * 0.022, H * 0.14);
      for (let i = 0; i < n; i++) { // a bough: swept down and out from the trunk, ragged along its underside
        const [xt, yt, xb, yb, ww] = tier(i), mid = (yt + yb) / 2;
        if (lod) { ctx.moveTo(xt, yt); ctx.lineTo(xb + ww, yb); ctx.lineTo(xb, yb - ww * 0.12); ctx.lineTo(xb - ww, yb); continue; }
        ctx.moveTo(xt, yt); ctx.quadraticCurveTo(xb + ww * 0.3, mid, xb + ww, yb);
        { ctx.lineTo(xb + ww * 0.66, yb - ww * 0.12); ctx.lineTo(xb + ww * 0.4, yb + ww * 0.05); ctx.lineTo(xb, yb - ww * 0.14); ctx.lineTo(xb - ww * 0.4, yb + ww * 0.05); ctx.lineTo(xb - ww * 0.66, yb - ww * 0.12); }
        ctx.lineTo(xb - ww, yb); ctx.quadraticCurveTo(xb - ww * 0.3, mid, xt, yt);
      }
      if (lod === 2 && fade >= 1) continue;
      ctx.fill();
      if (lod === 2) continue;
      const snowA = clamp((40 - t.r) / 8) * clamp((3.4 - H / h) / 1.4) * fade; // fades in as the tree nears, and out again when it towers over the frame
      if (load < 0.05 || snowA <= 0) continue;
      ctx.fillStyle = col(mix(mix(snowC, SNOW, 0.5 * s.plaster + 0.3 * light - 0.3), haze, f), 0.92 * snowA); ctx.beginPath(); // the snow each bough carries: a cap along its upper sweep, heavier on the moon's side
      for (let i = 0; i < n; i++) { const [xt, yt, xb, yb, ww] = tier(i), mid = (yt + yb) / 2, L = load * (0.55 + 0.45 * hash3(id, i, 95, sd)), r = 0.95 * L, l = 0.7 * L;
        if (lod) { ctx.moveTo(xt, yt - ww * 0.05); ctx.lineTo(lerp(xt, xb + ww, r), lerp(yt, yb, r)); ctx.lineTo(xt + ww * 0.05, lerp(yt, yb, 0.3 * L)); ctx.lineTo(lerp(xt, xb - ww, l), lerp(yt, yb, l)); continue; }
        const qx = (k) => lerp(xt, xb + k * ww, Math.abs(k)), qy = (k) => lerp(yt, yb, k * k * 0.9 + 0.1 * Math.abs(k));
        ctx.moveTo(xt, yt - ww * 0.05); ctx.quadraticCurveTo(xb + ww * 0.3 * r, mid - ww * 0.12, qx(r), qy(r)); ctx.quadraticCurveTo(xb + ww * 0.3 * r, lerp(yt, yb, 0.5), xt + ww * 0.04, lerp(yt, yb, 0.26 * L)); ctx.quadraticCurveTo(xb - ww * 0.3 * l, lerp(yt, yb, 0.62), qx(-l), qy(l)); ctx.quadraticCurveTo(xb - ww * 0.3 * l, mid - ww * 0.12, xt, yt - ww * 0.05); }
      ctx.fill();
    }
    flush();
    for (const p of s.puffs) { // snow let go from a bough: a cloud of powder falling, carried off by the wind
      const D = Dp(p.x, p.z); if (D < 0.8) continue; const age = s.t - p.t, a = clamp(age * 8) * clamp(1 - age / 3.2), px = sx(X(p.x, p.z), D), py = gy(D, Math.max(0, p.y));
      for (let k = 0; k < 5; k++) { const rr = (p.r * (0.6 + age * 0.9) * (0.6 + 0.5 * hash3(k, 1, 97, sd)) * F / D) * h, ox = (hash3(k, 2, 97, sd) - 0.5) * rr * 2.2, oy = (hash3(k, 3, 97, sd) - 0.2) * rr * 2.4 * (0.5 + age); g = ctx.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, col(mix(SNOW, haze, fogOf(D) * 0.6), 0.5 * a)); g.addColorStop(1, col(SNOW, 0)); ctx.fillStyle = g; ctx.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2); }
    }

    // ---- light and air ----
    ctx.globalCompositeOperation = 'lighter';
    for (const sh of s.shafts) { // a shaft of cold light from the sky to its pool on the ground
      const D = Dp(sh.x, sh.z); if (D < 1) continue; const age = s.t - sh.t, a = clamp(age * 10) * clamp(1 - (age - sh.dur) / 1.6) * sh.g * (1 - white * 0.5) * 0.3, px = sx(X(sh.x, sh.z), D), py = gy(D), rr = (2.2 * F / D) * h, topX = px + (moonX - px) * 0.25 + h * 0.05;
      g = ctx.createLinearGradient(0, 0, 0, py); g.addColorStop(0, hsla(200, 60, 80, 0)); g.addColorStop(0.5, hsla(200, 60, 78, a * 0.2)); g.addColorStop(1, hsla(192, 70, 82, a * 0.42));
      ctx.fillStyle = g; for (const k of [1, 0.62, 0.3]) { ctx.beginPath(); ctx.moveTo(topX - rr * 0.3 * k, 0); ctx.lineTo(topX + rr * 0.3 * k, 0); ctx.lineTo(px + rr * k, py); ctx.lineTo(px - rr * k, py); ctx.fill(); } // three nested beams: a soft edge
    }
    ctx.globalCompositeOperation = 'source-over';
    const fogA = clamp(s.fog * (1 - inForest * 0.92)) * (1 - white); // fog lying low on the lake
    if (fogA > 0.02) { g = ctx.createLinearGradient(0, hy - 0.05 * h, 0, hy + 0.1 * h); g.addColorStop(0, col(haze, 0)); g.addColorStop(0.4, col(mix(haze, SNOW, 0.25), 0.55 * fogA)); g.addColorStop(1, col(haze, 0)); ctx.fillStyle = g; ctx.fillRect(0, hy - 0.05 * h, w, 0.15 * h); }
    while (banks.length) bank(banks.pop());
    function bank(fb) { // a bank of fog rolling in from the distance: its lit crest comes on between the trunks, passes over the eye and thins
      const age = s.t - fb.t, u = age / (fb.dur + 3), D = bankD(fb), a = clamp(age * 1.5) * clamp((1 - u) * 3) * (1 - white * 0.7), y0 = gy(D), th = clamp((7 * F / D) * h, h * 0.045, h * 1.4), tint = mix(mix(haze, SNOW, 0.45), [190, 50, 80], 0.3 * s.glow);
      g = ctx.createLinearGradient(0, y0 - th, 0, y0 + th * 0.5); g.addColorStop(0, col(tint, 0)); g.addColorStop(0.6, col(tint, 0.42 * a)); g.addColorStop(1, col(mix(haze, SNOW, 0.3), 0.3 * a));
      ctx.fillStyle = g; ctx.fillRect(0, y0 - th, w, h - y0 + th);
      for (let i = 0; i < 3; i++) { const x = ((((hash3(i, 1, 103, sd) + fb.ph) * 1.5 + s.drift * 0.003 * (1 + i * 0.2)) % 1.5 + 1.5) % 1.5 - 0.25) * w, r = th * (0.7 + 0.7 * hash3(i, 2, 103, sd)), y = y0 - th * (0.2 + 0.3 * hash3(i, 3, 103, sd)); g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col(tint, 0.3 * a)); g.addColorStop(1, col(tint, 0)); ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(2.6, 1); ctx.translate(-x, -y); ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore(); }
    }
    for (const gu of s.gusts) { // a gust front: powder torn off the ground along a line that crosses the land
      const age = s.t - gu.t; if (age > 3.2) continue; const xf = gu.x + gu.dir * age * 42, a = clamp(1 - age / 3.2) * gu.pow;
      ctx.strokeStyle = col(mix(SNOW, haze, 0.15), 0.4 * a); ctx.lineWidth = Math.max(1, h * 0.005); ctx.beginPath();
      for (let i = 0; i < 34; i++) { const zz = c.z + (hash3(i, 1, 99, sd) - 0.25) * 70 * (cs > 0 ? 1 : -1), back = hash3(i, 2, 99, sd) * 9, x0 = xf - gu.dir * back, D = Dp(x0, zz); if (D < 1.2) continue; const D1 = Dp(x0 - gu.dir * (3 + back), zz); if (D1 < 1.2) continue; const lift = hash3(i, 3, 99, sd) * 1.5 * a; ctx.moveTo(sx(X(x0, zz), D), gy(D, lift + 0.4)); ctx.quadraticCurveTo(sx(X(x0 - gu.dir * 2, zz), D), gy(D, lift), sx(X(x0 - gu.dir * (3 + back), zz), D1), gy(D1, 0.05)); }
      ctx.stroke();
    }
    // the snow in the air: dots when it falls, streaks when it flies; brighter while time is stopped
    const speed = Math.abs(s.wind) * (1 + 2 * S) + 0.3 * S, count = Math.floor(FLAKES * clamp(0.3 + 0.9 * S + 0.25 * s.cover * 0)), still = 1 - clamp(Math.abs(s.ts));
    const blur = 0.02 * Math.abs(s.ts);
    ctx.fillStyle = hsla(208, 30, 94, 1); ctx.strokeStyle = hsla(208, 30, 94, 1); ctx.lineCap = 'round';
    for (let band = 0; band < 3; band++) { // far, middle, near: thin and faint to thick and soft
      const lo = band / 3, hi = (band + 1) / 3, lw = Math.max(0.8, h * 0.0014 * (0.6 + band * 1.5) * (1 + band * S));
      ctx.lineWidth = lw; ctx.globalAlpha = clamp([0.5, 0.6, 0.42][band] * (1 - 0.35 * S * band) + 0.35 * still);
      ctx.beginPath(); // the streaks share one stroked path; each dot is its own small fill (measured: one path of hundreds of arcs across the frame costs several times more)
      for (let i = 0; i < count; i++) {
        const f = s.flakes[i]; if (f.d < lo || f.d >= hi) continue;
        const [fvx, fvy] = flakeV(s, f), lx = fvx * blur * h, ly = fvy * blur * h, x = f.x * w, y = f.y * h;
        if (lx * lx + ly * ly > 16) { ctx.moveTo(x, y); ctx.lineTo(x - lx, y - ly); } // flying: a streak the length of a shutter
        else { const r = h * 0.0022 * (0.35 + f.d * f.d * 2.2); ctx.fillRect(x - r, y - r, r * 2, r * 2); if (r >= 1.3) { ctx.fillRect(x - r * 0.6, y - r * 1.25, r * 1.2, r * 2.5); ctx.fillRect(x - r * 1.25, y - r * 0.6, r * 2.5, r * 1.2); } } // a big flake: three rects make a round enough dot with no path at all
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const gl of s.glints) { const age = s.t - gl.t; if (age < 0) continue; const a = Math.sin(clamp(age / 0.9) * Math.PI), r = h * 0.0065 * gl.r * a; ctx.strokeStyle = hsla(188, 70, 92, a * 0.8); ctx.lineWidth = Math.max(0.8, h * 0.0014); ctx.beginPath(); ctx.moveTo(gl.x * w - r, gl.y * h); ctx.lineTo(gl.x * w + r, gl.y * h); ctx.moveTo(gl.x * w, gl.y * h - r); ctx.lineTo(gl.x * w, gl.y * h + r); ctx.stroke(); }
    if (white > 0.02) { // the whiteout: the air itself, and curtains of it driven across
      g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, col(mix(STORM, DEEP, 0.3), 0.7 * white)); g.addColorStop(0.5, col(mix(STORM, SNOW, 0.3), 0.8 * white)); g.addColorStop(1, col(mix(STORM, SNOW, 0.6), 0.86 * white));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) { // thick and thin air, carried across
        const span = w * 2.2, x = ((hash3(i, 9, 101, sd) * span + s.drift * h * 0.02 * (1 + i * 0.35)) % span + span) % span - w * 0.6, y = h * hash3(i, 10, 101, sd), r = h * (0.35 + 0.4 * hash3(i, 11, 101, sd)), darkB = i % 2;
        g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col(darkB ? mix(DEEP, STORM, 0.35) : SNOW, (darkB ? 0.42 : 0.34) * white)); g.addColorStop(1, col(darkB ? DEEP : SNOW, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const lean = clamp(s.wind * 0.6, -0.5, 0.5) * h; // sheets of driven snow, slanted the way the wind goes, the near ones fastest
      for (let i = 0; i < 6; i++) {
        const span = w * 2, x = ((hash3(i, 1, 101, sd) * span + s.drift * h * 0.035 * (1 + i * 0.5)) % span + span) % span - w * 0.5, bw = w * (0.08 + 0.2 * hash3(i, 2, 101, sd));
        g = ctx.createLinearGradient(x - bw, 0, x + bw, 0); g.addColorStop(0, col(SNOW, 0)); g.addColorStop(0.5, col(mix(STORM, SNOW, 0.3 + 0.6 * hash3(i, 3, 101, sd)), (0.12 + 0.3 * hash3(i, 4, 101, sd)) * white)); g.addColorStop(1, col(SNOW, 0));
        ctx.fillStyle = g; ctx.save(); ctx.transform(1, 0, -lean / h, 1, lean * 0.5, 0); ctx.fillRect(x - bw, 0, bw * 2, h); ctx.restore();
      }
      ctx.strokeStyle = col(SNOW, 0.35 * white); ctx.lineWidth = Math.max(1, h * 0.006); ctx.beginPath(); // snow tearing along the ground
      for (let i = 0; i < 22; i++) { const y = h * (0.62 + 0.4 * hash3(i, 5, 101, sd)), span = w * 1.6, x = ((hash3(i, 6, 101, sd) * span + s.drift * h * 0.09 * (0.6 + hash3(i, 7, 101, sd))) % span + span) % span - w * 0.3, L = w * (0.1 + 0.25 * hash3(i, 8, 101, sd)); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + L * 0.5, y - h * 0.03 * Math.sin(s.t * 1.3 + i), x + L, y + h * 0.01); }
      ctx.stroke();
    }
    if (s.flash > 0.01) { ctx.fillStyle = hsla(198, 50, 92, s.flash * 0.55); ctx.fillRect(0, 0, w, h); }
    for (const side of [0, 1]) { g = ctx.createLinearGradient(side ? w : 0, 0, side ? w * 0.8 : w * 0.2, 0); g.addColorStop(0, `rgba(2,6,14,${0.5 * (1 - white * 0.6)})`); g.addColorStop(1, 'rgba(2,6,14,0)'); ctx.fillStyle = g; ctx.fillRect(side ? w * 0.8 : 0, 0, w * 0.2, h); } // the frame's edges fall off into the dark (two strips: a radial over the whole frame costs more than the rest of the sky)
  },
};

/** A flake's own velocity in heights a second, before gusts and the camera: the wind by its depth, the fall, and the storm's waves (so streaks lean together in bands). */
const flakeV = (s, f) => {
  const vx = s.wind * (0.5 + 1.6 * f.d) * (1 + 1.3 * s.storm) + Math.sin(s.t * 0.7 + f.ph) * 0.015, sw = Math.abs(vx) * s.storm;
  return [vx, (0.05 + 0.3 * s.storm) * (0.4 + f.d) + Math.sin(f.x * 5 + f.y * 3 + s.t * 0.9) * 0.32 * sw + Math.sin(f.y * 11 - s.t * 1.7 + f.ph * 0.3) * 0.16 * sw];
};

// the land itself, for permafrost-spatial.mjs: the same place and the same script, drawn as real geometry
export { F, CELL, SHORE, FAR, MOON, pathX, shoreAt, isLake, treeAt, noise2 };
