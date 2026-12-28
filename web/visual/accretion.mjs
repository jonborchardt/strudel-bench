// accretion: a dark universe that builds itself over the song. A few small lit bodies orbit one another; they spiral
// together and merge into a core; the core pulls new bodies in from outside the frame; the camera pulls back and the
// system turns out to be one of several around a common centre; those trade bodies, fall into each other, and one
// enormous body is left with its moons, its debris ring and whatever is still falling.
//
// It is a script, not a simulation (as crawl's level is): the song's own boundaries, plus the middle of every long
// section, are the MOMENTS, and each has a kind by how far through the song it falls (coalesce, accrete, reveal,
// transfer, converge, then dominate on the downbeat of the climax and settle after it). A collision is choreographed
// to its moment: over the bars before it the smaller body's orbit decays (the radius is a function of the song's
// position, so the impact lands exactly on the downbeat), the camera closes on the pair, they stretch toward each
// other and matter bridges the gap; in the last half beat before a hard one time all but stops; the impact is a
// flash, a shock ring, ejecta that fall back or are captured as moons, a debris ring, and a merged body that glows
// molten and rings like a bell while it swells to its new size. Orbits are parametric (a radius, a phase, a period
// in bars), which is what lets them be bent to the music; only the loose particles feel a real pull.
//
// What an onset does, every time, each from something already on screen:
//   kick     a shock ring leaves every core and bumps each orbit outward as it passes; loose matter is thrown out
//   snare    the dominant body cracks and erupts (ejecta that fall back), every orbital plane jolts, the camera's
//            turn snaps a step
//   hat      a grain enters and starts to fall in; every ring and all dust shivers
//   bass     gravity: a ring contracts into each core, the orbits tighten and surge forward
//   note     light: by pitch, low notes the inner bodies and high the outer, the body flares, spins up and shifts
//            its orbit, and the ring lights on that pitch class
//   held     (a pad, a drone, a long sample: tension) bodies stretch toward what they orbit, the starfield bends
//            round the cores, a haze gathers; a long unpitched sample (a voice) also sets the surfaces rippling and
//            draws the moons into even formation
// Events are read by what they are (drum role, pitch, length), not only by the cast, so a song made of raw parts or
// with no drums still drives everything it has. Energy is speed and how wide the camera sits; a dropout suspends
// everything; a seek rebuilds the structure the script has reached, without what the onsets added.
// Deterministic: randomness only from the state's own seeded generator (kit.mjs); draw() never changes the state.
import { clamp, lerp, decay, ease, hsla, seed, rand, paletteOf, DEFAULT_SLOT } from './kit.mjs';

const TAU = Math.PI * 2;
const radiusOf = (m) => 0.024 * m ** 0.45;
/** Heat as colour: the body's own hue, through white, to the warm one: never round the wheel through a third hue. [hue, saturation scale]. */
const heatHue = (cool, warm, t) => (t < 0.5 ? [cool, 1 - 1.7 * t] : [warm, 0.15 + 1.7 * (t - 0.5)]);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const SEQ = ['coalesce', 'accrete', 'reveal', 'transfer', 'converge']; // the kinds before the climax, in the order the song's progress visits them
const CUTS = [0.17, 0.34, 0.5, 0.67]; // where one kind hands over to the next, as a fraction of the way to the climax
const COLLIDES = { coalesce: 1, accrete: 1, converge: 1, dominate: 1 };
const PITCH = [1.0, 1.2, 0.78, 1.3, 0.92, 0.62, 1.24]; // the camera's tilt from the pole, one per moment
const MAX_PARTS = 240, MAX_RING = 150, TRAIL = 70;
const gm = (b) => 0.012 * b.m ** 0.7 + 0.01; // the pull a loose particle feels
const vCirc = (b, d) => Math.sqrt(gm(b) / Math.max(d, b.r));

/** The moments of a song: every boundary and the middle of every section over 12 bars; the climax (else the peak) is `dominate`, what precedes it walks SEQ, what follows settles. */
export function planOf(score) {
  const S = score.sections ?? [], out = [];
  if (!S.length || !(score.total > 0)) return out;
  S.forEach((x, i) => {
    if (i) out.push({ at: x.at, violent: x.energy >= S[i - 1].energy - 0.02, sec: i, mid: false });
    if (x.bars > 12) out.push({ at: (x.at + x.until) / 2, violent: x.energy > 0.4, sec: i, mid: true });
  });
  for (const q of [0.5, 0.25, 0.75]) if (out.length < 3 && out.every((m) => Math.abs(m.at - score.total * q) > 2)) out.push({ at: score.total * q, violent: true, sec: 0, mid: true });
  out.sort((a, b) => a.at - b.at);
  const peak = score.climax ?? score.peak;
  let kp = out.findIndex((m) => !m.mid && S[m.sec].name === peak);
  if (kp * 3 < out.length) kp = out.length - 1; // a climax in the first third is not where the song ends up
  out.forEach((m, k) => {
    m.type = k > kp ? 'settle' : k === kp ? 'dominate' : SEQ[CUTS.filter((c) => k / kp >= c).length];
    m.lead = Math.min(4, (m.at - (k ? out[k - 1].at : 0)) * 0.6);
  });
  return out;
}
/** Moment k: the song's, or for a pattern with no sections one every eight bars for ever (the six kinds, then rivals arriving and being eaten). */
const momentAt = (s, k) => (s.endless ? { at: 8 * (k + 1), violent: true, lead: 4, type: k < 5 ? SEQ[k] : k === 5 ? 'dominate' : k % 2 ? 'converge' : 'reveal' } : s.moments[k] ?? null);

function spawn(s, o) {
  const b = { par: -1, m: 1, r: 0, a: 0, aTo: 0, ph: 0, dir: 1, per: 4, inc: 0, node: 0, ox: 0, oy: 0, oz: 0, og: 1.2, hue: s.pal.hue, hot: 0, born: 0, wait: 0, spin: 0, sv: 0.5,
    molten: 0, wob: 0, wobPh: 0, crack: 0, crackSeed: 0, bump: 0, bv: 0, x: 0, y: 0, z: 0, alive: true, trail: [], tr: 0, ...o };
  b.r = radiusOf(b.m); b.spin = rand(s) * TAU;
  s.bodies.push(b);
  return s.bodies.length - 1;
}
/** Every living body's place: its parent's plus its own orbit (radius with the bump, phase, plane) plus the glide a capture leaves behind. */
function place(s) {
  const B = s.bodies, done = new Uint8Array(B.length);
  const at = (i) => {
    const b = B[i]; if (done[i]) return b; done[i] = 1;
    let px = 0, py = 0, pz = 0; if (b.par >= 0) { const p = at(b.par); px = p.x; py = p.y; pz = p.z; }
    const a = b.a * (1 + b.bump) * (b.par >= 0 ? 1 - 0.1 * s.grav : 1), inc = b.inc + (b.par >= 0 ? 0.3 * s.tilt * (i % 2 ? 1 : -1) : 0);
    const cx = Math.cos(b.ph) * a, sy = Math.sin(b.ph) * a, y1 = sy * Math.cos(inc), cn = Math.cos(b.node), sn = Math.sin(b.node);
    b.x = px + cx * cn - y1 * sn + b.ox; b.y = py + cx * sn + y1 * cn + b.oy; b.z = pz + sy * Math.sin(inc) + b.oz;
    return b;
  };
  for (let i = 0; i < B.length; i++) if (B[i].alive) at(i);
}
const kids = (s, i) => s.bodies.flatMap((b, j) => (b.alive && b.par === i ? [j] : []));
const roots = (s) => s.bodies.flatMap((b, j) => (b.alive && b.par === -1 ? [j] : []));
const extent = (s, i) => Math.max(s.bodies[i].r * 5, ...kids(s, i).map((j) => s.bodies[j].aTo + s.bodies[j].r));
const perOf = (a, R) => clamp(1.5 * (a / (3 * R)) ** 1.5, 1, 12); // bars a revolution: the inner moons go round in a bar or two
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const dom = (s) => (s.hero >= 0 ? s.hero : roots(s).reduce((best, j) => (best < 0 || s.bodies[j].m > s.bodies[best].m ? j : best), -1));

/** Body i now orbits `par`, from where it is: the orbit takes its place in the new plane, and what does not fit is a glide that decays, so a capture is a path and never a jump. */
function adopt(s, i, par, aTo = 0, og = 1.2, quiet = false) {
  const b = s.bodies[i], p = s.bodies[par], dx = b.x - p.x, dy = b.y - p.y, dz = b.z - p.z;
  b.par = par; b.a = Math.max(1e-3, Math.hypot(dx, dy)); b.ph = Math.atan2(dy, dx); b.node = 0; b.inc *= 0.5; b.bump = 0; b.bv = 0;
  b.ox = 0; b.oy = dy - dy * Math.cos(b.inc); b.oz = dz - dy * Math.sin(b.inc); b.og = og;
  b.aTo = aTo || b.a; b.per = perOf(b.aTo, p.r);
  if (quiet) { b.a = b.aTo; b.oy = 0; b.oz = 0; }
}
function part(s, t, x, y, z, vx, vy, vz, k, life, drag = 0) {
  if (s.parts.length >= MAX_PARTS) s.parts.shift();
  s.parts.push({ t, x, y, z, vx, vy, vz, k, life, age: 0, drag, n: s.tick + s.parts.length });
}
function ringAdd(s, par, n) {
  const p = s.bodies[par], R = radiusOf(p.m);
  for (let i = 0; i < n; i++) {
    if (s.ring.length >= MAX_RING) s.ring.shift();
    const a = R * (1.7 + 1.9 * rand(s) ** 1.4);
    s.ring.push({ par, a, ph: rand(s) * TAU, per: perOf(a, R) * 0.8, z: (rand(s) - 0.5) * R * 0.12, b: 0, hot: 0 });
  }
}
const shock = (s, b, hot) => { const T = s.bodies[b]; s.shocks.push({ b, r: T.r, v: Math.max(extent(s, b), T.r * 8) * 1.1, hot }); if (s.shocks.length > 10) s.shocks.shift(); };
/** Matter thrown from a point on T's surface: n pieces round the direction (dx, dy), at `speed` times the escape speed there. */
function eject(s, t, dx, dy, n, speed, life, k = 1) {
  const T = s.bodies[t], ve = Math.sqrt(2 * gm(T) / T.r);
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(dy, dx) + (rand(s) - 0.5) * 1.5, v = ve * speed * (0.55 + 0.6 * rand(s)), tang = (rand(s) - 0.5) * 0.8;
    const ux = Math.cos(a), uy = Math.sin(a);
    part(s, t, ux * T.r, uy * T.r, (rand(s) - 0.5) * T.r * 0.5, (ux - uy * tang) * v, (uy + ux * tang) * v, (rand(s) - 0.5) * v * 0.4, k, life * (0.6 + 0.8 * rand(s)));
  }
}

/** B falls into A: the mass, the colour by mass, B's moons captured (a hard one shatters every other), B's dust handed over; then what it looks like (unless quiet: a seek). */
function merge(s, A, Bi, violent, quiet) {
  const B = s.bodies, a = B[A], b = B[Bi];
  if (!a.alive || !b.alive || A === Bi) return;
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
  if (a.par === Bi) { a.par = b.par; a.a = b.a; a.aTo = b.aTo; a.ph = b.ph; a.per = b.per; a.inc = b.inc; a.node = b.node; a.ox = 0; a.oy = 0; a.oz = 0; }
  const m = a.m + b.m, R = radiusOf(m);
  kids(s, Bi).forEach((i, n) => {
    if (violent && !quiet && n % 2) { B[i].alive = false; for (let q = 0; q < 4; q++) part(s, A, B[i].x - a.x, B[i].y - a.y, B[i].z - a.z, (rand(s) - 0.5) * 0.5, (rand(s) - 0.5) * 0.5, (rand(s) - 0.5) * 0.2, 1, 3 + rand(s) * 3); }
    else adopt(s, i, A, R * (2.4 + 0.9 * n + 0.6 * rand(s)), 0.7, quiet);
  });
  for (const p of s.parts) if (p.t === Bi) { p.t = A; p.x += b.x - a.x; p.y += b.y - a.y; p.z += b.z - a.z; }
  for (const p of s.ring) if (p.par === Bi) { p.par = A; p.a = R * (1.7 + 1.9 * hash(p.a * 91)); }
  for (const l of s.leads) { if (l.A === Bi) l.A = A; }
  s.leads = s.leads.filter((l) => l.B !== Bi);
  a.hue = (a.hue * a.m + b.hue * b.m) / m; a.m = m; b.alive = false; b.trail = [];
  if (s.hero === Bi || s.hero < 0 || a.par === -1) s.hero = A; // the survivor of a meeting of systems is who the camera stays with
  ringAdd(s, A, violent ? 22 : 8);
  if (quiet) { a.r = R; return; }
  a.molten = violent ? 1 : 0.5; a.wob = violent ? 1 : 0.4; a.hot = 1.5; a.sv += violent ? 4 : 1.5;
  s.flash = Math.max(s.flash, violent ? 1 : 0.3); s.hold = 1; s.surge = violent ? 1 : 0.3;
  shock(s, A, violent ? 1.4 : 0.6);
  eject(s, A, ux, uy, violent ? 16 + Math.min(14, Math.round(b.m)) : 6, violent ? 0.75 : 0.45, 5);
  for (let i = 0; i < (violent ? 2 : 1); i++) { // what the impact leaves in orbit: a moon or two, flung from the contact point
    const j = spawn(s, { m: 0.25 + 0.5 * rand(s), hue: a.hue + (rand(s) - 0.5) * 30, born: 1, dir: rand(s) < 0.5 ? 1 : -1, inc: (rand(s) - 0.5) * 0.5 });
    B[j].x = a.x + ux * a.r; B[j].y = a.y + uy * a.r; B[j].z = a.z;
    adopt(s, j, A, R * (2.6 + 1.4 * i + rand(s)), 0.9); B[j].tr = 3;
  }
}

/** The first bodies: four, small, round a common centre, coming out of the dark one after another. */
function birth(s) {
  [2, 1.5, 1.1, 0.9].forEach((m, i) => spawn(s, { m, a: 0.1 + 0.085 * i, aTo: 0.1 + 0.085 * i, ph: rand(s) * TAU, per: 2 + 1.4 * i, dir: i === 2 ? -1 : 1,
    inc: (rand(s) - 0.5) * 0.5, node: rand(s) * TAU, hue: s.pal.hue + (rand(s) - 0.5) * 28, wait: i * 1.4 }));
  place(s);
}
/** New bodies for the hero, from outside the frame, spiralling down to their orbits. */
function arrive(s, n, quiet) {
  if (s.hero < 0) return;
  const h = s.bodies[s.hero], R = radiusOf(h.m), out = Math.max(extent(s, s.hero) * 2.5, s.cam.span * 1.1), base = kids(s, s.hero).length;
  for (let i = 0; i < n; i++) {
    const aTo = R * (2.4 + 0.8 * (base + i) + 0.6 * rand(s));
    spawn(s, { par: s.hero, m: 0.3 + rand(s) * 0.9, a: quiet ? aTo : out * (1 + 0.3 * i), aTo, ph: rand(s) * TAU, per: perOf(aTo, R), dir: rand(s) < 0.75 ? 1 : -1,
      inc: (rand(s) - 0.5) * 0.6, node: rand(s) * TAU, hue: s.pal.hue + (rand(s) - 0.5) * 36 + s.shift, born: quiet ? 1 : 0, tr: quiet ? 0 : 6 });
  }
}
/** After the first merger the loose bodies are the core's moons, and the core is the centre. */
function gather(s, quiet) {
  if (s.wide || s.hero < 0) return;
  const h = s.bodies[s.hero], R = radiusOf(h.m);
  h.aTo = 0; if (quiet) h.a = 0;
  roots(s).filter((j) => j !== s.hero).forEach((j, n) => adopt(s, j, s.hero, R * (2.6 + 1.1 * n), 0.8, quiet));
}
/** The pull-back: the hero's system is one of several round a common centre. Each reveal is a size larger than the last. */
function reveal(s, quiet) {
  if (s.hero < 0) return;
  const g = s.reveals++, h = s.bodies[s.hero], base = 1.3 * 2.6 ** g, n = g ? 2 : 3;
  s.wide = true;
  if (h.par === -1) { h.aTo = base * 0.6; h.per = 20 * (g + 1); if (quiet) h.a = h.aTo; }
  for (let j = 0; j < n; j++) {
    const a = base * (0.85 + 0.4 * j + 0.2 * rand(s)), m = (7 + 9 * rand(s) + 5 * j) * 2.4 ** g, R = radiusOf(m);
    const c = spawn(s, { m, a, aTo: a, ph: h.ph + (TAU * (j + 1)) / (n + 1) + (rand(s) - 0.5) * 0.4, per: (18 + 7 * j) * (g + 1), dir: j % 2 ? -1 : 1, inc: (rand(s) - 0.5) * 0.24,
      node: rand(s) * TAU, hue: s.pal.hue + s.shift + (rand(s) - 0.5) * 40, born: quiet ? 1 : 0 });
    for (let q = 0, k = 2 + Math.floor(rand(s) * 3); q < k; q++) {
      const sa = R * (2.4 + 1.1 * q + 0.6 * rand(s));
      spawn(s, { par: c, m: 0.3 + rand(s), a: sa, aTo: sa, ph: rand(s) * TAU, per: perOf(sa, R), dir: rand(s) < 0.8 ? 1 : -1, inc: (rand(s) - 0.5) * 0.5, node: rand(s) * TAU,
        hue: s.pal.hue + s.shift + (rand(s) - 0.5) * 40, born: quiet ? 1 : 0 });
    }
    ringAdd(s, c, 6);
  }
}
/** Two systems trade a moon each, on long arcs; with nobody to trade with, the hero's moons reverse. */
function transfer(s, quiet) {
  if (s.hero < 0) return;
  const B = s.bodies, h = B[s.hero], other = roots(s).filter((j) => j !== s.hero).sort((p, q) => dist(B[p], h) - dist(B[q], h))[0];
  const mine = kids(s, s.hero);
  if (other === undefined) { for (const j of mine) { B[j].dir = -B[j].dir; B[j].tr = 4; } return; }
  const theirs = kids(s, other), give = mine[mine.length - 1], take = theirs[theirs.length - 1];
  if (give !== undefined) { adopt(s, give, other, radiusOf(B[other].m) * (2.6 + 0.6 * theirs.length + rand(s)), 0.3, quiet); B[give].tr = quiet ? 0 : 8; }
  if (take !== undefined) { adopt(s, take, s.hero, radiusOf(h.m) * (2.6 + 0.6 * mine.length + rand(s)), 0.3, quiet); B[take].tr = quiet ? 0 : 8; }
}
/** After the climax: the ring thickens, a couple more moons come in. */
function settle(s, quiet) {
  if (s.hero < 0) return;
  ringAdd(s, s.hero, 30); arrive(s, 2, quiet);
  if (!quiet) shock(s, s.hero, 0.5);
}
/** The climax: the two largest have just met; every other system is captured by what is left and falls in, one every two bars. */
function dominate(s, m, quiet) {
  const B = s.bodies, A = roots(s).reduce((best, j) => (best < 0 || B[j].m > B[best].m ? j : best), -1);
  if (A < 0) return;
  s.hero = A; s.wide = false; s.ruled = true;
  roots(s).filter((j) => j !== A).sort((p, q) => dist(B[p], B[A]) - dist(B[q], B[A])).forEach((j, n) => {
    if (quiet) return merge(s, A, j, true, true);
    adopt(s, j, A, 0, 0.5);
    s.leads.push({ k: -1, A, B: j, at: m.at + 2 * (n + 1), len: 1.8, a0: null, per: 1, violent: true });
  });
  ringAdd(s, A, 50);
}

/** Who collides at a moment of this kind: [the one that stays, the one that falls], or null. */
function pairFor(s, type) {
  const B = s.bodies, R = roots(s), heavy = (list) => list.reduce((best, j) => (best < 0 || B[j].m > B[best].m ? j : best), -1);
  const near = (i, list) => list.filter((j) => j !== i).reduce((best, j) => (best < 0 || dist(B[j], B[i]) < dist(B[best], B[i]) ? j : best), -1);
  if ((type === 'converge' || type === 'dominate') && R.length > 1) {
    const A = heavy(R), other = type === 'dominate' ? heavy(R.filter((j) => j !== A)) : near(A, R);
    return [A, other];
  }
  const A = s.hero >= 0 ? s.hero : heavy(R); if (A < 0) return null;
  const mine = kids(s, A).filter((j) => !s.leads.some((l) => l.B === j));
  const Bi = mine.length ? (type === 'accrete' ? mine.reduce((best, j) => (B[j].aTo < B[best].aTo ? j : best)) : heavy(mine)) : near(A, R);
  return Bi < 0 ? null : [A, Bi];
}
/** The approach begins: the faller now orbits the one that stays, and from here its radius is the song's position. */
function beginLead(s, k, m, cyc) {
  s.tried = k;
  const pair = pairFor(s, m.type); if (!pair) return;
  const [A, Bi] = pair, len = Math.max(0.25, m.at - cyc);
  if (s.bodies[Bi].par !== A) adopt(s, Bi, A, 0, 0.8);
  s.leads.push({ k, A, B: Bi, at: m.at, len, a0: s.bodies[Bi].a, per: Math.max(1, len / 2.5), violent: m.violent });
}
/** Moment k happens. */
function strike(s, k, quiet) {
  const m = momentAt(s, k), B = s.bodies, li = s.leads.findIndex((l) => l.k === k);
  let pair = li >= 0 ? [s.leads[li].A, s.leads[li].B] : COLLIDES[m.type] ? pairFor(s, m.type) : null;
  if (li >= 0) s.leads.splice(li, 1);
  if (pair && !(B[pair[0]].alive && B[pair[1]].alive)) pair = null;
  s.stage = k + 1; s.cam.pitchTo = PITCH[(k + 1) % PITCH.length]; s.shift = s.span ? (55 * Math.min(k + 1, s.span)) / s.span : 0;
  if (!quiet) { s.hold = 1; s.surge = Math.max(s.surge, m.violent ? 1 : 0.3); }
  if (m.type === 'transfer') transfer(s, quiet);
  else if (m.type === 'reveal') reveal(s, quiet);
  else if (m.type === 'settle') settle(s, quiet);
  else {
    if (pair) merge(s, pair[0], pair[1], m.violent, quiet);
    if (m.type === 'coalesce') gather(s, quiet);
    if (m.type === 'accrete') arrive(s, 3, quiet);
    if (m.type === 'dominate') dominate(s, m, quiet);
  }
}
/** From nothing to the structure the script has reached at `cyc`, silently: the first step, a seek, the song coming round again. */
function rebuild(s, cyc, again) {
  if (again) { s.bodies = []; s.parts = []; s.ring = []; s.shocks = []; s.wells = []; s.leads = []; s.hero = -1; s.wide = false; s.ruled = false; s.reveals = 0; s.next = 0; s.tried = -1; s.shift = 0; birth(s); s.flash = 1; }
  for (let m = momentAt(s, s.next); m && m.at <= cyc; m = momentAt(s, ++s.next)) { place(s); strike(s, s.next, true); }
  if (s.next) for (const b of s.bodies) { b.born = 1; b.wait = 0; }
  place(s); s.snap = true; s.started = true;
}

/** What an event is to this world, from the event itself first and the cast second. */
function kindOf(s, e) {
  if (e.role === 'pulse') return 'kick';
  if (e.role === 'impact') return 'snare';
  if (e.voice) return 'hat';
  const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind] ?? 'grain', secs = e.dur / s.cps;
  if (slot === 'transition') return e.dur >= 1 ? 'held' : 'kick';
  if (e.note === null) return secs > 1.2 ? 'voice' : slot === 'impulse' ? 'kick' : 'hat';
  if (slot === 'ground' || e.note < 46) return secs > 2.5 ? 'drone' : 'bass';
  return secs > 1.5 || (slot === 'field' && secs > 0.8) ? 'pad' : 'note';
}

/** Where the camera wants to be: the hero close when it is quiet, everything when it is loud, the pair as they close, the survivor after. */
function aim(s, dt) {
  const B = s.bodies, c = s.cam, R = roots(s), hero = s.hero >= 0 ? B[s.hero] : null;
  let mm = 0, fx = 0, fy = 0, fz = 0;
  for (const j of R) { const w = B[j].m * (0.2 + B[j].born); mm += w; fx += B[j].x * w; fy += B[j].y * w; fz += B[j].z * w; }
  if (mm) { fx /= mm; fy /= mm; fz /= mm; }
  let far = 0.1; for (const j of R) far = Math.max(far, Math.hypot(B[j].x - fx, B[j].y - fy) + extent(s, j));
  let span = Math.max(0.5, far * 2.3);
  if (hero) {
    const hs = clamp(extent(s, s.hero) * 2.4, hero.r * 6.5, hero.r * (s.ruled ? lerp(4.6, 6.5, s.energy) : lerp(8, 12, s.energy))), w = s.wide && R.length > 1 ? 0.85 * smooth(0.2, 0.65, s.energy) * (1 - s.hold) : 0;
    fx = lerp(hero.x, fx, w); fy = lerp(hero.y, fy, w); fz = lerp(hero.z, fz, w); span = Math.exp(lerp(Math.log(hs), Math.log(span), w));
  }
  const L = s.leads.find((l) => l.a0 !== null);
  if (L) {
    const a = B[L.A], b = B[L.B], v = smooth(0, 0.3, L.u ?? 0), ps = Math.max(dist(a, b) * 3.2, (a.r + b.r) * 6.5);
    span = Math.exp(lerp(Math.log(span), Math.log(Math.min(span, ps)), v));
    const q = Math.min(0.35, (0.12 * span) / (dist(a, b) || 1)); // toward the faller, but the one that stays never leaves the frame
    fx = lerp(fx, lerp(a.x, b.x, q), v); fy = lerp(fy, lerp(a.y, b.y, q), v); fz = lerp(fz, lerp(a.z, b.z, q), v);
  }
  span *= 1 - 0.1 * s.riser;
  c.yawTo += dt * (0.04 + 0.08 * s.energy) * s.motion * Math.max(s.ts, 0.25);
  // the camera rides with the hero: what it is carried by is not lag to be eased out, only the reframing is
  if (hero && s.anchor === s.hero) { c.x += hero.x - s.ax; c.y += hero.y - s.ay; c.z += hero.z - s.az; }
  s.anchor = s.hero; if (hero) { s.ax = hero.x; s.ay = hero.y; s.az = hero.z; }
  if (s.snap) { c.x = fx; c.y = fy; c.z = fz; c.span = span; c.yaw = c.yawTo; c.pitch = c.pitchTo; s.snap = false; return; }
  const rate = L ? 2.2 : 1.1;
  c.x = ease(c.x, fx, rate, dt); c.y = ease(c.y, fy, rate, dt); c.z = ease(c.z, fz, rate, dt);
  c.span = Math.exp(ease(Math.log(c.span), Math.log(span), L ? 1.5 : 0.55, dt));
  c.yaw = ease(c.yaw, c.yawTo, 9, dt); c.pitch = ease(c.pitch, c.pitchTo, 0.45, dt);
}

export default {
  name: 'accretion',

  init(score, rng, size) {
    const p = score.palette, pal = paletteOf(score, rng), moments = planOf(score);
    const s = {
      pal, size: { ...size }, cps: score.cps, t: 0, tick: 0, cyc: 0, started: false,
      moments, endless: !moments.length, span: moments.length, next: 0, tried: -1, stage: 0, leads: [], hero: -1, wide: false, ruled: false, reveals: 0, shift: 0,
      bodies: [], parts: [], ring: [], shocks: [], wells: [], stars: [],
      cam: { x: 0, y: 0, z: 0, span: 0.8, yaw: 0, yawTo: 0, pitch: PITCH[0], pitchTo: PITCH[0] }, snap: true, anchor: -1, ax: 0, ay: 0, az: 0,
      ts: 1, energy: 0.5, grav: 0, gravTo: 0, tilt: 0, tiltV: 0, shiver: 0, flash: 0, hold: 0, surge: 0, tension: 0, res: 0, susEnd: 0, resEnd: 0, riser: 0,
      weight: lerp(0.85, 1.2, p.mass), motion: lerp(0.8, 1.25, p.motion),
      slotOf: Object.fromEntries(Object.entries(score.cast ?? {}).map(([n, c]) => [n, c.slot])),
    };
    seed(s, rng);
    for (let i = 0; i < 170; i++) { const z = rng() * 2 - 1, a = rng() * TAU, q = Math.sqrt(1 - z * z); s.stars.push({ x: q * Math.cos(a), y: q * Math.sin(a), z, l: rng() ** 3, n: i }); }
    birth(s);
    return s;
  },

  step(s, dt, events, clock) {
    const B = s.bodies, cyc = clock.cycle;
    s.t += dt; s.tick++;
    if (!s.started || cyc < s.cyc - 0.5) rebuild(s, cyc, s.started);
    s.cyc = cyc;
    // the script: what is due happens; the next collision's approach begins its lead ahead
    let m = momentAt(s, s.next);
    while (m && m.at <= cyc) { strike(s, s.next, false); m = momentAt(s, ++s.next); }
    if (m && COLLIDES[m.type] && s.tried !== s.next && cyc >= m.at - m.lead) beginLead(s, s.next, m, cyc);
    const main = s.leads.find((l) => l.k >= 0), hang = main && main.violent && (main.at - cyc) * clock.beats < 0.45;
    s.ts = ease(s.ts, clock.dropout ? 0 : hang ? 0.03 : 1, 16, dt);
    s.energy = ease(s.energy, clock.energy, 1.5, dt);
    s.riser = clock.riserBars && clock.riser > 0 ? clamp(1 - clock.riser / clock.riserBars) : 0;
    s.gravTo = decay(s.gravTo, 3, dt); s.grav = ease(s.grav, s.gravTo, 22, dt); s.tiltV += (-60 * s.tilt - 8 * s.tiltV) * dt; s.tilt += s.tiltV * dt; s.shiver = decay(s.shiver, 9, dt); s.flash = decay(s.flash, 4.5, dt); s.hold = decay(s.hold, 0.3, dt); s.surge = decay(s.surge, 1.2, dt);
    s.tension = ease(s.tension, s.t < s.susEnd ? 1 : 0, 1.4, dt); s.res = ease(s.res, s.t < s.resEnd ? 1 : 0, 2, dt);
    const live = s.ts * (1 + 0.8 * s.surge), bars = dt * s.cps * live, go = bars * lerp(0.75, 1.3, s.energy) * (1 + 1.5 * s.grav) * (1 + 0.6 * s.riser) * s.motion;

    for (const b of B) {
      if (!b.alive) continue;
      if (b.wait > 0) { b.wait -= dt; continue; }
      b.born = Math.min(1, b.born + dt / 1.8);
      b.r = ease(b.r, radiusOf(b.m), 2.2, dt);
      b.hot = decay(b.hot, 2.2, dt); b.molten = decay(b.molten, 0.14, dt); b.wob = decay(b.wob, 0.5, dt); b.wobPh += dt * 9; b.crack = decay(b.crack, 3, dt);
      b.spin += dt * b.sv * Math.max(s.ts, 0.1); b.sv = ease(b.sv, 0.5, 1.2, dt);
      const g = b.og * dt * Math.max(live, 0.2); b.ox = decay(b.ox, 1, g); b.oy = decay(b.oy, 1, g); b.oz = decay(b.oz, 1, g);
      b.bv += (-70 * b.bump - 7 * b.bv) * dt; b.bump += b.bv * dt;
      b.a = ease(b.a, b.aTo, 0.6, dt * live);
      b.ph += b.dir * TAU * go / b.per;
    }
    // the approaches: the faller's radius is where the song is, its speed grows as it falls; matter bridges the last gap
    for (const L of s.leads) {
      if (L.a0 === null) { if (cyc < L.at - L.len) continue; L.a0 = B[L.B].a; L.per = Math.max(1, L.len / 2.5); }
      const a = B[L.A], b = B[L.B], u = clamp(1 - (L.at - cyc) / L.len), contact = (a.r + b.r) * 1.03;
      b.a = b.aTo = contact + Math.max(0, L.a0 - contact) * (1 - Math.min(1, u / 0.93)) ** 1.7;
      b.ph += b.dir * TAU * (go / L.per) * Math.min(3.2, (L.a0 / b.a) ** 0.6) - b.dir * TAU * go / b.per;
      b.tr = 1; L.u = u; L.close = clamp(1 - (b.a - contact) / (3 * contact));
      if (u > 0.55 && s.tick % 2 === 0 && s.ts > 0.3) { // the stream: matter peeled off the faller's near side keeps the faller's own motion round the other and is drawn down, a curved wisp trailing in, never a volley
        const d = dist(a, b) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, v = vCirc(a, d) * 0.8, off = d - b.r * (0.85 + 0.3 * rand(s)), side = (rand(s) - 0.5) * b.r * 0.7;
        part(s, L.A, ux * off - uy * side, uy * off + ux * side, b.z - a.z + (rand(s) - 0.5) * b.r * 0.3, -uy * v * b.dir - ux * v * 0.12, ux * v * b.dir - uy * v * 0.12, 0, 2, 2.2, 0.35);
        s.parts[s.parts.length - 1].h = b.hue;
      }
    }
    for (const L of s.leads.filter((l) => l.k < 0 && cyc >= l.at)) merge(s, L.A, L.B, true, false);
    // a held voice draws the hero's moons into even formation
    if (s.res > 0.05 && s.hero >= 0) { const ks = kids(s, s.hero).filter((j) => !s.leads.some((l) => l.B === j)); ks.forEach((j, n) => { if (n) { const want = B[ks[0]].ph + (TAU * n) / ks.length; B[j].ph += Math.atan2(Math.sin(want - B[j].ph), Math.cos(want - B[j].ph)) * Math.min(1, 1.5 * s.res * dt); } }); }
    place(s);
    for (const b of B) { // the trails: world places, kept while the body is marked, eaten from the tail after
      if (!b.alive) continue;
      if (b.tr > 0) { b.tr -= dt; { b.trail.push(b.x, b.y, b.z); if (b.trail.length > TRAIL * 3) b.trail.splice(0, 3); } }
      else if (b.trail.length && s.tick % 2 === 0) b.trail.splice(0, 3);
    }

    // loose matter, in its body's own frame: a real pull, a little drag, and the surface takes it back
    const k = dt * live * (s.cps / 0.5) * 2;
    for (const p of s.parts) {
      const T = B[p.t]; if (!T.alive) { p.life = 0; continue; }
      const d = Math.hypot(p.x, p.y, p.z), soft = Math.max(d, T.r * 0.9), g = (gm(T) / (soft * soft * soft)) * k, f = 1 - p.drag * k;
      p.vx = (p.vx - p.x * g) * f; p.vy = (p.vy - p.y * g) * f; p.vz = (p.vz - p.z * g) * f;
      p.x += p.vx * k; p.y += p.vy * k; p.z += p.vz * k; p.age += dt; p.life -= dt * Math.max(live, 0.1);
      if (d < T.r * 0.92 && p.age > 0.25) { p.life = 0; T.hot = Math.min(1.5, T.hot + (p.k === 2 ? 0.02 : 0.1)); if (p.k === 0) T.m += 0.04; }
    }
    s.parts = s.parts.filter((p) => p.life > 0);
    for (const p of s.ring) { p.ph += TAU * go / p.per; p.b = decay(p.b, 3, dt); p.hot = decay(p.hot, 3, dt); }
    s.ring = s.ring.filter((p) => B[p.par].alive);
    for (const w of s.shocks) { // a ring leaves a core and bumps each orbit as it passes
      const r0 = w.r; w.r += w.v * dt * Math.max(s.ts, 0.1); w.hot = decay(w.hot, 1.3, dt);
      for (const b of B) if (b.alive && b.par === w.b && r0 < b.a && w.r >= b.a) { b.bv += 1.7 * Math.min(1.2, w.hot); b.hot = Math.max(b.hot, 0.5 * w.hot); }
      for (const p of s.ring) if (p.par === w.b && r0 < p.a && w.r >= p.a) p.b = Math.min(1.2, w.hot);
    }
    s.shocks = s.shocks.filter((w) => w.hot > 0.03 && B[w.b].alive);
    for (const w of s.wells) { w.f = ease(w.f, 0, 5, dt); w.hot = decay(w.hot, 3.2, dt); }
    s.wells = s.wells.filter((w) => w.hot > 0.03 && B[w.b].alive);

    // the onsets
    const D = dom(s);
    for (const e of events) {
      if (D < 0) break;
      const kind = kindOf(s, e), g = clamp(e.gain * e.velocity, 0.25, 1.4), T = B[D];
      if (kind === 'kick') {
        const cores = roots(s).filter((j) => B[j].born > 0.3).sort((p, q) => B[q].m - B[p].m).slice(0, 5);
        for (const j of cores) { shock(s, j, 0.9 * g); B[j].hot = Math.max(B[j].hot, 0.9 * g); }
        for (const p of s.parts) { const d = Math.hypot(p.x, p.y, p.z) || 1, v = vCirc(B[p.t], d) * 0.3 * g; p.vx += (p.x / d) * v; p.vy += (p.y / d) * v; }
      } else if (kind === 'snare') {
        const a = rand(s) * TAU;
        eject(s, D, Math.cos(a), Math.sin(a), 7, 0.62, 2.6);
        T.crack = 1; T.crackSeed = Math.floor(rand(s) * 1e4); T.hot = Math.max(T.hot, 0.8 * g); T.sv += 3 * g;
        s.tiltV += 5; s.cam.yawTo += 0.15; s.flash = Math.max(s.flash, 0.14 * g);
      } else if (kind === 'hat') {
        const t = s.wide ? roots(s)[Math.floor(rand(s) * roots(s).length)] : D, P = B[t], a = rand(s) * TAU, d = Math.max(P.r * 5, extent(s, t) * (0.7 + 0.7 * rand(s))), v = vCirc(P, d) * 0.6;
        part(s, t, Math.cos(a) * d, Math.sin(a) * d, (rand(s) - 0.5) * d * 0.2, -Math.sin(a) * v, Math.cos(a) * v, 0, 0, 14, 0.5);
        s.shiver = Math.max(s.shiver, g);
      } else if (kind === 'bass' || kind === 'drone') {
        s.gravTo = Math.min(1.5, s.gravTo + 0.8 * g);
        for (const j of roots(s).slice(0, 6)) { s.wells.push({ b: j, f: 1, hot: g }); B[j].hot = Math.max(B[j].hot, 0.6 * g); B[j].sv += g; }
        if (s.wells.length > 12) s.wells.splice(0, s.wells.length - 12);
        if (kind === 'drone') s.susEnd = Math.max(s.susEnd, s.t + e.dur / s.cps);
      } else if (kind === 'note' || kind === 'pad') {
        const all = B.flatMap((b, j) => (b.alive && b.born > 0.2 && j !== D ? [j] : [])).sort((p, q) => (B[p].par === B[q].par ? B[p].aTo - B[q].aTo : B[p].par - B[q].par));
        const lit = all.length ? B[all[Math.min(all.length - 1, Math.floor(clamp((e.note - 40) / 44) * all.length))]] : T;
        lit.hot = Math.max(lit.hot, kind === 'pad' ? 0.7 : 1.1 * g); lit.sv += 2.5;
        if (lit !== T && lit.par >= 0 && !s.leads.some((l) => B[l.B] === lit)) lit.bv += 0.9 * ((e.note % 12) / 6 - 1);
        for (let i = Math.round(e.note) % 12; i < s.ring.length; i += 12) s.ring[i].hot = 1;
        if (kind === 'pad') s.susEnd = Math.max(s.susEnd, s.t + e.dur / s.cps);
      } else if (kind === 'held') s.susEnd = Math.max(s.susEnd, s.t + e.dur / s.cps);
      else if (kind === 'voice') { const end = s.t + Math.min(e.dur / s.cps, 20); s.susEnd = Math.max(s.susEnd, end); s.resEnd = Math.max(s.resEnd, end); T.hot = Math.max(T.hot, 0.6); }
    }
    aim(s, dt);
  },

  draw(s, ctx, w, h) {
    const B = s.bodies, c = s.cam, pal = s.pal, U = h / c.span, Dc = c.span * 2.4;
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    const proj = (x, y, z) => { x -= c.x; y -= c.y; z -= c.z; const x1 = x * cy - y * sy, y1 = x * sy + y * cy, n = y1 * sp + z * cp, k = (Dc / Math.max(Dc * 0.3, Dc - n)) * U; return [w / 2 + x1 * k, h / 2 + (y1 * cp - z * sp) * k, k, n]; };
    const px = Math.max(1, h / 540), warm = pal.line, dim = 1 - 0.35 * (1 - s.ts) * (1 - s.flash);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = hsla(pal.hue, 40, 1.6); ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // every body's place on screen, and the three heaviest in view: the stars bend round those
    const at = B.map((b) => (b.alive && b.wait <= 0 ? proj(b.x, b.y, b.z) : null));
    const cores = B.map((b, i) => i).filter((i) => at[i] && B[i].m > 3).sort((p, q) => B[q].m - B[p].m).slice(0, 3).map((i) => ({ x: at[i][0], y: at[i][1], re: B[i].r * at[i][2] * (1.6 + 1.4 * s.tension + 0.8 * s.grav) }));
    ctx.globalCompositeOperation = 'lighter';
    for (const st of s.stars) {
      const x1 = st.x * cy - st.y * sy, y1 = st.x * sy + st.y * cy; if (y1 * sp + st.z * cp > 0) continue;
      let x = w / 2 + x1 * h * 0.95, y = h / 2 + (y1 * cp - st.z * sp) * h * 0.95, hide = 0;
      for (const o of cores) { const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy) || 1; if (d < o.re * 0.6) hide = 1; const push = Math.min(o.re * 1.5, (o.re * o.re) / d); x += (dx / d) * push; y += (dy / d) * push; }
      if (hide) continue;
      const tw = 0.75 + 0.25 * Math.sin(s.t * (0.6 + 2 * hash(st.n)) + st.n), r = px * (0.5 + 1.1 * st.l);
      ctx.fillStyle = hsla(pal.hue + 40 * (hash(st.n + 9) - 0.5), 30, 82, (0.16 + 0.6 * st.l) * tw * dim); ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // the haze a held sound gathers round the dominant body
    const D = dom(s);
    if (D >= 0 && at[D] && s.tension > 0.02) {
      const [x, y, k] = at[D], rr = Math.max(extent(s, D) * 1.5, B[D].r * 8) * k, g = ctx.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, hsla(pal.field + s.shift, 60, 45, 0.16 * s.tension * dim)); g.addColorStop(0.5, hsla(pal.field + s.shift, 60, 30, 0.07 * s.tension * dim)); g.addColorStop(1, hsla(pal.field, 60, 20, 0));
      ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, 2 * rr, 2 * rr);
    }
    // the orbits: one faint ellipse per body that has something to go round
    const orbit = (b, i, ph) => { const p = B[b.par], a = b.a * (1 + b.bump) * (1 - 0.1 * s.grav), inc = b.inc + 0.3 * s.tilt * (i % 2 ? 1 : -1), ox = Math.cos(ph) * a, oy = Math.sin(ph) * a, y1 = oy * Math.cos(inc), cn = Math.cos(b.node), sn = Math.sin(b.node); return proj(p.x + ox * cn - y1 * sn, p.y + ox * sn + y1 * cn, p.z + oy * Math.sin(inc)); };
    B.forEach((b, i) => {
      if (at[i] && b.par < 0 && b.a * at[i][2] > 6 * px) { ctx.strokeStyle = hsla(b.hue, 40, 70, 0.05 * b.born * dim); ctx.lineWidth = px; ctx.beginPath(); for (let q = 0; q <= 64; q++) { const ph = (q / 64) * TAU, ox = Math.cos(ph) * b.a, oy = Math.sin(ph) * b.a, y1 = oy * Math.cos(b.inc), [x, y] = proj(ox * Math.cos(b.node) - y1 * Math.sin(b.node), ox * Math.sin(b.node) + y1 * Math.cos(b.node), oy * Math.sin(b.inc)); q ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      if (!at[i] || b.par < 0 || !at[b.par] || b.a * at[i][2] < 6 * px) return;
      ctx.strokeStyle = hsla(b.hue, 50, 70, (0.05 + 0.22 * Math.min(1, b.hot)) * b.born * dim); ctx.lineWidth = px * (0.8 + Math.min(1, b.hot));
      ctx.beginPath(); for (let q = 0; q <= 48; q++) { const [x, y] = orbit(b, i, (q / 48) * TAU); q ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    });
    // shock rings going out, gravity's rings coming in
    const circle = (T, r, tiltZ = 0) => { ctx.beginPath(); for (let q = 0; q <= 40; q++) { const a = (q / 40) * TAU, [x, y] = proj(T.x + Math.cos(a) * r, T.y + Math.sin(a) * r, T.z + Math.sin(a) * r * tiltZ); q ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); };
    for (const o of s.shocks) { const T = B[o.b]; ctx.strokeStyle = hsla(warm, 60, 82, 0.6 * Math.min(1, o.hot) * dim); ctx.lineWidth = px * (1 + 2.5 * Math.min(1, o.hot)); circle(T, o.r, 0.08); }
    for (const o of s.wells) { const T = B[o.b]; ctx.strokeStyle = hsla(pal.hue, 70, 70, 0.5 * Math.min(1, o.hot) * dim); ctx.lineWidth = px * 1.4; circle(T, T.r * (1.15 + 4 * o.f)); }
    // trails
    B.forEach((b) => {
      const n = b.trail.length / 3; if (!b.alive || n < 2) return;
      ctx.strokeStyle = hsla(b.hue, 55, 72, 0.5 * dim);
      for (let q = 1; q < n; q++) { const [x0, y0] = proj(b.trail[q * 3 - 3], b.trail[q * 3 - 2], b.trail[q * 3 - 1]), [x1, y1] = proj(b.trail[q * 3], b.trail[q * 3 + 1], b.trail[q * 3 + 2]); ctx.globalAlpha = (q / n) ** 1.5; ctx.lineWidth = px * (0.6 + 1.6 * (q / n)); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });

    // everything with a depth, far to near: ring dust, loose matter, bodies
    const items = [];
    s.ring.forEach((p, i) => { const T = B[p.par]; if (!at[p.par]) return; const a = p.a * (1 + 0.14 * p.b + 0.05 * s.shiver * (hash(i) - 0.5)), q = proj(T.x + Math.cos(p.ph) * a, T.y + Math.sin(p.ph) * a, T.z + p.z + Math.sin(p.ph) * a * 0.08); items.push([q[3], 0, q, p, i]); });
    s.parts.forEach((p) => { const T = B[p.t]; if (!at[p.t]) return; const j = 1 + 0.04 * s.shiver * (hash(p.n) - 0.5), q = proj(T.x + p.x * j, T.y + p.y * j, T.z + p.z); items.push([q[3], 1, q, p, T]); });
    B.forEach((b, i) => { if (at[i]) items.push([at[i][3], 2, at[i], b, i]); });
    items.sort((p, q) => p[0] - q[0]);
    for (const [, type, [x, y, k], o, extra] of items) {
      if (x < -h || x > w + h || y < -h || y > 2 * h) continue;
      if (type === 0) {
        const r = px * (0.5 + 0.6 * hash(extra * 3) + 1.1 * o.hot + 0.7 * o.b), hot = Math.max(o.hot, o.b);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hsla(hot > 0.5 ? warm : B[o.par].hue, 45 * Math.abs(1 - 1.6 * Math.min(1, hot)), 66 + 22 * hot, (0.45 + 0.5 * hot) * dim); ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      } else if (type === 1) {
        if (o.k === 2) { const r = px * 0.75; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hsla(o.h, 45, 76, 0.42 * clamp(o.age / 0.15) * clamp(o.life / 0.8) * dim); ctx.fillRect(x - r, y - r, 2 * r, 2 * r); continue; } // the stream: the faller's own colour, fine and dim, fading in
        const young = clamp(1 - o.age / 0.25), fade = clamp(o.life / 0.8), r = px * (o.k ? 1.3 : 0.9) * (1 + 1.6 * young);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hsla(o.k ? warm : extra.hue, o.k ? 80 : 40, o.k ? 70 : 78, (0.5 + 0.5 * young) * fade * dim);
        if (r > 1.4 * px) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } else ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      } else {
        const b = o, i = extra, R = Math.max(0.5, b.r * k * s.weight), A = b.born * dim;
        const lum = clamp((b.m - 3) / 9), heat = Math.max(Math.min(1, b.hot), b.molten), [hue, hs] = heatHue(b.hue, warm, clamp(0.9 * b.molten + 0.45 * Math.min(1, b.hot) + 0.12 * lum));
        if (R < 1.3 * px) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hsla(hue, 40, 70 + 20 * heat, (0.6 + 0.4 * heat) * A); ctx.fillRect(x - px, y - px, 2 * px, 2 * px); continue; }
        // where its light comes from: what it orbits, else from up and to the left; a pair closing stretches toward each other
        let lx = -0.62, ly = -0.6, st = 0.1 * b.wob * Math.sin(b.wobPh), ang = b.spin * 0.2;
        const L = s.leads.find((l) => l.a0 !== null && (l.A === i || l.B === i)), toward = L ? at[L.A === i ? L.B : L.A] : b.par >= 0 ? at[b.par] : null;
        if (toward) { const dx = toward[0] - x, dy = toward[1] - y, d = Math.hypot(dx, dy) || 1; if (b.par >= 0) { lx = dx / d; ly = dy / d; } const pull = (L ? (L.B === i ? 0.14 : 0.05) * (L.close ?? 0) : 0) + (b.par >= 0 ? 0.06 * s.tension : 0); if (pull > 0.01) { st += pull; ang = Math.atan2(dy, dx); } }
        const halo = Math.min(R * (2 + 1.6 * lum + 1.6 * Math.min(1, b.hot) + 1.2 * b.molten), R * 2 + h * 0.16), ha = (0.08 + 0.26 * lum + 0.45 * Math.min(1, b.hot) + 0.2 * b.molten) * A;
        ctx.globalCompositeOperation = 'lighter';
        const hg = ctx.createRadialGradient(x, y, R * 0.5, x, y, halo); hg.addColorStop(0, hsla(hue, 75 * hs, 64, ha)); hg.addColorStop(0.4, hsla(hue, 75 * hs, 52, ha * 0.3)); hg.addColorStop(1, hsla(hue, 75 * hs, 40, 0));
        ctx.fillStyle = hg; ctx.fillRect(x - halo, y - halo, 2 * halo, 2 * halo);
        ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(1 + st, 1 / (1 + st));
        const ca = Math.cos(ang), sa = Math.sin(ang), off = 0.5 * (1 - lum) * (1 - 0.6 * b.molten), gx = (lx * ca + ly * sa) * R * off, gy = (-lx * sa + ly * ca) * R * off;
        const sat = lerp(30, 72, Math.max(lum, heat)) * hs, g = ctx.createRadialGradient(gx, gy, R * 0.05, 0, 0, R);
        g.addColorStop(0, hsla(hue, sat, lerp(68, 93, Math.max(lum, heat)), A)); g.addColorStop(0.6, hsla(hue, sat, lerp(36, 66, Math.max(lum, heat)), A)); g.addColorStop(1, hsla(hue - 12, sat, lerp(10, 40, Math.max(lum * 0.8, b.molten)), A));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
        if (R > 20 * px) { // a surface: bands, spots that turn with it, the mottle of a fresh merger, a crack, a voice's ripples, a lit rim
          ctx.lineWidth = Math.max(1, R * 0.05);
          for (const o2 of [-0.5, 0.02, 0.48]) { ctx.strokeStyle = hsla(hue - 20, 40, 8, 0.13 * A * (1 - 0.7 * b.molten)); ctx.beginPath(); ctx.ellipse(0, R * o2, R * Math.sqrt(1 - o2 * o2) * 0.98, R * 0.13, 0, 0, Math.PI); ctx.stroke(); }
          for (let q = 0; q < 4; q++) { const a = b.spin + q * 1.7 + hash(i + q), cs = Math.cos(a); if (cs <= 0.1) continue; const sx = R * 0.82 * Math.sin(a), yy = R * (hash(i * 7 + q) - 0.5) * 1.1, rw = R * (0.1 + 0.12 * hash(i + q * 5)); if (sx * sx + yy * yy > R * R * 0.6) continue; ctx.fillStyle = hsla(hue - 25, 45, 6, 0.16 * cs * A * (1 - 0.6 * b.molten)); ctx.beginPath(); ctx.ellipse(sx, yy, rw * 2.2 * cs, rw * 0.5, 0, 0, TAU); ctx.fill(); }
          ctx.globalCompositeOperation = 'lighter';
          if (b.molten > 0.03) for (let q = 0; q < 6; q++) { const a = b.spin * 1.6 + q * 1.31, mx = R * 0.62 * Math.sin(a) * Math.cos(q * 2.2), my = R * 0.62 * Math.cos(a * 0.7 + q); ctx.fillStyle = hsla(warm + 20, 90, 70, 0.3 * b.molten * A); ctx.beginPath(); ctx.arc(mx, my, R * (0.14 + 0.1 * hash(q + i)), 0, TAU); ctx.fill(); }
          if (b.crack > 0.03) { const a0 = hash(b.crackSeed) * TAU, cx2 = Math.cos(a0 - ang) * R * 0.55, cy2 = Math.sin(a0 - ang) * R * 0.55, cg = ctx.createRadialGradient(cx2, cy2, 0, cx2, cy2, R * 0.6); cg.addColorStop(0, hsla(warm + 25, 90, 90, 0.9 * b.crack * A)); cg.addColorStop(1, hsla(warm, 90, 60, 0)); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); }
          if (s.res > 0.03 && i === D) for (let q = 0; q < 3; q++) { const f = (s.t * 0.8 + q / 3) % 1; ctx.strokeStyle = hsla(hue + 30, 70, 85, 0.3 * (1 - f) * s.res * A); ctx.lineWidth = Math.max(1, R * 0.02); ctx.beginPath(); ctx.arc(0, 0, R * f * 0.97, 0, TAU); ctx.stroke(); }
          if (lum < 0.6 && b.par >= 0 && R > 16 * px) { const la = Math.atan2(gy, gx); ctx.strokeStyle = hsla(B[b.par].hue, 70, 80, 0.5 * A * (1 - lum)); ctx.lineWidth = Math.max(1, R * 0.025); ctx.beginPath(); ctx.arc(0, 0, R * 1.01, la - 1, la + 1); ctx.stroke(); }
        }
        ctx.restore();
      }
    }
    if (s.flash > 0.01 && D >= 0 && at[D]) { const [x, y] = at[D], rr = h * (0.5 + 1.1 * s.flash), g = ctx.createRadialGradient(x, y, 0, x, y, rr); ctx.globalCompositeOperation = 'lighter'; g.addColorStop(0, hsla(warm + 15, 40, 92, 0.95 * s.flash)); g.addColorStop(0.25, hsla(warm + 10, 70, 70, 0.45 * s.flash)); g.addColorStop(1, hsla(warm, 80, 45, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  },
};
