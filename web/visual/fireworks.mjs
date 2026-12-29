// fireworks: a display fired from a barge on dark water, seen from the near shore over the heads of a crowd. The
// camera never moves; the place is the far shore and its lights, the water that mirrors everything, the smoke the
// bursts leave and light, and shells that fly real arcs.
// What each thing does, one large thing per onset:
//   kick (role pulse)    a shell bursts into a peony. The shell is SEEN CLIMBING first: the score predicts the kick
//                        (host.mjs comingOf) and the shell leaves its tube timed to stand still at its apex on the
//                        beat; the real kick fires the burst. No kick: the shell falls back as a dud. A kick nobody
//                        predicted (a fill) still bursts, off a streak from the barge.
//   snare, clap (impact) the same climb, to the sides and lower, into a tilted ring of white crackle and a sky strobe
//   hats, the rest (grain) the two fountains at the barge's ends spurt
//   lead (line, counter) each note throws a comet off the barge: pitch is how high, pitch class which way and what
//                        colour, and the next peony takes that colour
//   bass (ground)        a mine fans off the deck and its glow runs across the water to the shore
//   pad (field)          the haze over the far shore swells
//   a boundary           a volley climbs through the last second of every section and breaks on the bar line (more
//                        shells after a riser, more again into a climax); through a riser the fountains grow
//   a dropout            no bursts: smoke drifts off the barge
//   a climax section     the finale rack: every kick is three shells across the sky
// The shells in flight are not remembered: every step they are worked out again from the score and the clock
// (shellsAt), so a seek, a play from the middle and a play from the top show the same shells. What the onsets made
// (bursts, smoke, comets) is state and is lost on a seek.
import { lerp, decay, hsla, seed, rand, paletteOf, DEFAULT_SLOT } from './kit.mjs';
import { comingOf } from './host.mjs';

const TAU = Math.PI * 2;
const HZ = 0.7, DECK = 0.765, WATER = 0.79; // of the height: the far waterline, the barge's deck, the barge's waterline
const G = 1; // gravity, heights per second squared: a shell to the top of the sky flies 1.15 s
const WINDOW = 1.2, DUD = 0.5, TOL = 0.07; // seconds: how far ahead a shell is looked for, how long a dud falls, how far off its beat a kick may land and still fire its shell

const hash = (a, b = 0) => { let t = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b); t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
// directions over a sphere, seen flat: what makes a burst a ball and not a ring
const DIRS = Array.from({ length: 96 }, (_, i) => { const z = 1 - 2 * hash(i, 1), r = Math.sqrt(1 - z * z), a = TAU * hash(i, 2), sp = 0.8 + 0.2 * hash(i, 3); return [Math.cos(a) * r * sp, Math.sin(a) * r * sp]; });

const flight = (y) => Math.sqrt((2 * (DECK - y)) / G); // seconds from the tube to standing still at height y

/**
 * The shells in the air at song cycle `cyc`: one per predicted kick or snare inside the window (three per kick in a
 * climax), and a volley for a section's end. Each is { key, kind: pulse | impact | volley, u, y (the apex), x0 (the
 * tube, heights off the barge's middle), tau (seconds to the apex; negative: a dud falling), tau0 (its whole flight) }.
 */
export function shellsAt(s, cyc) {
  const out = [], done = (key) => s.fired.some((f) => f.key === key);
  const add = (key, kind, j, u, y, tau) => { const tau0 = flight(y); if (tau <= tau0) out.push({ key, kind, u, y, x0: (hash(key, 9 + j) - 0.5) * 0.2, tau, tau0 }); };
  for (const c of comingOf(s, cyc - DUD * s.cps, cyc + WINDOW * s.cps)) {
    if (c.role !== 'pulse' && c.role !== 'impact') continue;
    const key = Math.round(c.cycle * 4096) * 2 + (c.role === 'impact'), tau = (c.cycle - cyc) / s.cps, k = key ^ s.seed0;
    if (done(key) || (tau < 0 && c.cycle < s.from) || out.some((o) => o.key === key)) continue; // burst already; due before this run began, so not a dud; or two parts' kicks on one beat, which is one shell
    if (c.role === 'impact') add(key, 'impact', 0, hash(k, 1) < 0.5 ? 0.14 + 0.16 * hash(k, 2) : 0.7 + 0.16 * hash(k, 2), 0.34 + 0.1 * hash(k, 3), tau);
    else {
      const u = 0.3 + 0.4 * hash(k, 1), y = 0.12 + 0.2 * hash(k, 2);
      add(key, 'pulse', 0, u, y, tau);
      if (s.climax[c.section]) { add(key, 'pulse', 1, u - 0.22, y + 0.07, tau); add(key, 'pulse', 2, u + 0.22, y + 0.05, tau); }
    }
  }
  s.sections.forEach((sec, i) => {
    const tau = (sec.until - cyc) / s.cps, key = -(i + 1);
    if (tau < 0 || tau > WINDOW || done(key)) return;
    const n = (sec.riser ? 5 : 3) + (s.sections[i + 1]?.role === 'climax' ? 2 : 0);
    for (let j = 0; j < n; j++) add(key, 'volley', j, 0.1 + (0.8 * (j + 0.5)) / n, 0.08 + 0.16 * hash(key ^ s.seed0, j), tau);
  });
  return out;
}

const cap = (list, n) => { if (list.length > n) list.splice(0, list.length - n); };
const HUES = (pal, x) => [pal.hue, pal.line, pal.field, pal.hue + 60][Math.floor(x * 4)];

function burst(s, kind, u, y, r, hue, k, streak = false) {
  s.bursts.push({ kind, u, y, r, hue, age: 0, life: kind === 'ring' ? 0.8 : 1.5, rot: hash(k, 5) * TAU, off: Math.floor(hash(k, 6) * 96), streak });
  s.smoke.push({ u, y, age: 0, off: Math.floor(hash(k, 7) * 96) });
  s.flash = 1; s.flashHue = hue;
}

export default {
  name: 'fireworks',

  init(score, rng) {
    const s = {
      pal: paletteOf(score, rng), slotOf: Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])),
      sections: score.sections, cps: score.cps, seed0: score.seed ?? 1, climax: Object.fromEntries(score.sections.filter((x) => x.role === 'climax').map((x) => [x.name, true])),
      t: 0, n: 0, from: null, shells: [], fired: [], bursts: [], smoke: [], jets: [], comets: [],
      flash: 0, flashHue: 0, bass: 0, bassHue: 0, haze: 0, hue: null,
    };
    seed(s, rng);
    s.stars = Array.from({ length: 70 }, () => [rand(s), rand(s) ** 1.5 * HZ * 0.93, rand(s)]);
    s.hills = Array.from({ length: 25 }, () => 0.012 + rand(s) * 0.03);
    s.lights = Array.from({ length: 14 }, () => [rand(s), rand(s)]);
    s.crowd = Array.from({ length: 24 }, (_, i) => [(i + 0.2 + rand(s) * 0.6) / 24, 0.012 + rand(s) * 0.03]);
    return s;
  },

  /** An edit while playing: the shells climb for the hits of the song as it is now. */
  rescore(s, score) {
    s.slotOf = Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])); s.sections = score.sections; s.cps = score.cps;
    s.climax = Object.fromEntries(score.sections.filter((x) => x.role === 'climax').map((x) => [x.name, true]));
  },

  step(s, dt, events, clock) {
    s.t += dt; s.n++;
    s.flash = decay(s.flash, 5, dt); s.bass = decay(s.bass, 3, dt); s.haze = decay(s.haze, 1.2, dt);
    for (const list of [s.bursts, s.smoke, s.jets, s.comets]) for (const x of list) x.age += dt;
    s.bursts = s.bursts.filter((b) => b.age < b.life); s.smoke = s.smoke.filter((p) => p.age < 8);
    s.jets = s.jets.filter((j) => j.age < j.life); s.comets = s.comets.filter((c) => c.age < (2 * c.vy) / G + 0.15);
    s.fired = s.fired.filter((f) => s.t - f.t < 2);
    s.from ??= clock.cycle;
    s.shells = shellsAt(s, clock.cycle);

    const e01 = clock.energy;
    const fire = (shells, kind, r, hue) => {
      for (const sh of shells) { const k = sh.key ^ s.seed0 ^ Math.round(sh.x0 * 1e6); burst(s, kind, sh.u, sh.y, r, hue ?? HUES(s.pal, hash(k, 4)), k); }
      s.fired.push({ key: shells[0].key, t: s.t }); s.shells = s.shells.filter((sh) => sh.key !== shells[0].key);
    };
    // the shell that was climbing for this hit: the nearest of its kind within TOL of its apex, with its rack
    const flying = (kind) => { const near = s.shells.filter((sh) => sh.kind === kind && Math.abs(sh.tau) <= TOL).sort((a, b) => Math.abs(a.tau) - Math.abs(b.tau))[0]; return near && s.shells.filter((sh) => sh.key === near.key); };

    const volley = s.shells.filter((sh) => sh.kind === 'volley' && sh.tau <= dt);
    if (volley.length) fire(volley, 'volley', 0.2 + 0.08 * e01);

    for (const e of events) {
      const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind], pc = ((e.note ?? 60) % 12 + 12) % 12;
      if (e.role === 'pulse' || e.role === 'impact') {
        if (clock.dropout) continue;
        const kick = e.role === 'pulse', up = flying(e.role), r = kick ? 0.15 + 0.11 * e01 : 0.1 + 0.05 * e01, hue = kick ? s.hue : 48;
        if (up) fire(up, kick ? 'peony' : 'ring', r, hue);
        else { const k = Math.floor(rand(s) * 2 ** 30); burst(s, kick ? 'peony' : 'ring', kick ? 0.3 + 0.4 * rand(s) : rand(s) < 0.5 ? 0.22 : 0.78, kick ? 0.12 + 0.2 * rand(s) : 0.34 + 0.1 * rand(s), r, hue ?? HUES(s.pal, rand(s)), k, true); }
      } else if (slot === 'ground') {
        s.bass = 1; s.bassHue = s.pal.field + pc * 10;
        s.jets.push({ x: 0, age: 0, life: 0.7, k: s.n, n: 22, speed: 0.42, spread: 1.15, hue: s.bassHue });
      } else if (slot === 'line' || slot === 'counter') {
        const dir = slot === 'line' ? 1 : -1, hue = (slot === 'line' ? s.pal.line : s.pal.field) + pc * 30;
        s.comets.push({ age: 0, vx: dir * (pc / 11 - 0.5) * 0.7, vy: Math.sqrt(2 * G * lerp(0.2, 0.62, ((e.note ?? 60) - 48) / 36)), hue });
        if (slot === 'line') s.hue = hue;
      } else if (slot === 'field') s.haze = 1;
      else if (slot !== 'transition') for (const x of [-0.17, 0.17]) s.jets.push({ x, age: 0, life: 0.6, k: s.n + (x > 0), n: 16, speed: e.voice === 'oh' ? 0.75 : 0.55, spread: 0.18, hue: 40 });
    }
    if (clock.riser > 0 && s.n % 5 === 0) for (const x of [-0.17, 0.17]) s.jets.push({ x, age: 0, life: 0.7, k: s.n + (x > 0), n: 10, speed: 0.45 + 0.7 * (1 - clock.riser / clock.riserBars), spread: 0.14, hue: 40 });
    if (clock.dropout && s.n % 24 === 0) s.smoke.push({ u: 0.5 + (rand(s) - 0.5) * 0.25, y: DECK - 0.05 - rand(s) * 0.25, age: 0, off: Math.floor(rand(s) * 96) });
    cap(s.bursts, 30); cap(s.smoke, 28); cap(s.jets, 48); cap(s.comets, 40);
  },

  draw(s, ctx, w, h) {
    const { hue, bg } = s.pal, cx = w / 2, hz = h * HZ, fl = s.flash, d = Math.max(1.2, h * 0.0045);
    const rect = (x, y, sz) => ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    const mirror = (y) => h * 0.8 + (h * DECK - y) * 0.2; // where a thing at height y shows on the water
    ctx.globalCompositeOperation = 'source-over';

    // the sky, lit from below by whatever just burst; stars; the pad's haze over the far shore
    const sky = ctx.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, hsla(bg[0], 35, 3 + 4 * fl)); sky.addColorStop(1, hsla(fl > 0.05 ? s.flashHue : hue, 35, 8 + 12 * fl));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, hz);
    for (const [u, v, p] of s.stars) { ctx.fillStyle = hsla(hue + 40, 20, 85, (0.3 + 0.3 * Math.sin(s.t * 1.5 + p * TAU)) * (1 - 0.6 * fl)); rect(u * w, v * h, d * (0.5 + 0.6 * p)); }
    if (s.haze > 0.03) {
      const hazeG = ctx.createLinearGradient(0, hz - h * 0.3, 0, hz);
      hazeG.addColorStop(0, hsla(s.pal.field, 60, 40, 0)); hazeG.addColorStop(1, hsla(s.pal.field, 60, 40, 0.45 * s.haze));
      ctx.fillStyle = hazeG; ctx.fillRect(0, hz - h * 0.3, w, h * 0.3);
    }

    // smoke: where each burst was, drifting downwind, lit by the next one
    for (const p of s.smoke) {
      const a = 0.07 * Math.min(1, p.age * 3) * (1 - p.age / 8); if (a < 0.01) continue;
      const x = p.u * w + h * 0.025 * p.age, y = p.y * h - h * 0.008 * p.age, r = h * (0.05 + 0.016 * p.age);
      ctx.fillStyle = hsla(s.flashHue, 20, 14 + 40 * fl, a);
      for (const q of [1, 0.6]) { // two steps of each lobe, so a puff has no hard edge
        ctx.beginPath();
        for (let i = 0; i < 3; i++) { const D = DIRS[(p.off + i) % 96]; ctx.moveTo(x + D[0] * r + r * q, y + D[1] * r * 0.6); ctx.arc(x + D[0] * r, y + D[1] * r * 0.6, r * q, 0, TAU); }
        ctx.fill();
      }
    }

    // the far shore and its lights
    ctx.fillStyle = hsla(hue, 30, 3 + 5 * fl); ctx.beginPath(); ctx.moveTo(0, hz);
    s.hills.forEach((v, i) => ctx.lineTo((i / (s.hills.length - 1)) * w, hz - v * h)); ctx.lineTo(w, hz); ctx.fill();
    ctx.fillStyle = hsla(40, 80, 70, 0.8); for (const [u] of s.lights) rect(u * w, hz - h * 0.004, d * 0.8);

    // the water: dark, moving, and a mirror
    const sea = ctx.createLinearGradient(0, hz, 0, h);
    sea.addColorStop(0, hsla(fl > 0.05 ? s.flashHue : hue, 40, 6 + 10 * fl)); sea.addColorStop(1, hsla(hue, 35, 3 + 3 * fl));
    ctx.fillStyle = sea; ctx.fillRect(0, hz, w, h - hz);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = hsla(40, 80, 60, 0.25); for (const [u, p] of s.lights) for (let i = 1; i < 4; i++) ctx.fillRect(u * w - d * (0.5 + Math.sin(s.t * 2 + p * TAU + i)), hz + i * d * 1.4, d, d * 0.6);
    ctx.fillStyle = hsla(hue, 30, 60, 0.07 + 0.12 * fl);
    for (let i = 0; i < 40; i++) { const v = hash(i, 11) ** 1.5; ctx.fillRect(((hash(i, 12) + s.t * 0.012 * (1 + 2 * v)) % 1) * w, hz + (h - hz) * v, h * (0.02 + 0.09 * v), d * 0.5); }
    if (s.bass > 0.03) { // the mine's glow, running from the barge to the shore
      ctx.fillStyle = hsla(s.bassHue, 85, 55, 0.4 * s.bass);
      for (let i = 0; i < 14; i++) { const v = i / 14, half = h * (0.18 + 0.75 * v) * (0.8 + 0.2 * Math.sin(s.t * 6 + i * 1.7)); ctx.fillRect(cx - half, h * WATER + (h - h * WATER) * v ** 1.3, half * 2, d * (0.6 + v)); }
    }
    for (const b of s.bursts) {
      const a = 0.3 * (1 - b.age / b.life) ** 1.5; if (a < 0.02) continue;
      ctx.fillStyle = hsla(b.hue, 85, 60, a);
      for (let i = 0; i < 7; i++) { const half = b.r * h * (0.3 + 0.5 * hash(b.off, i)) * (0.8 + 0.2 * Math.sin(s.t * 5 + i)); ctx.fillRect(b.u * w - half, mirror(b.y * h) + (i - 3) * d * 2.2, half * 2, d * 0.8); }
    }
    ctx.globalCompositeOperation = 'source-over';

    // the barge: hull, tubes, the two fountains, its shadow on the water
    ctx.fillStyle = hsla(hue, 20, 1.5, 0.7); ctx.fillRect(cx - h * 0.2, h * WATER, h * 0.4, h * 0.02);
    ctx.fillStyle = hsla(hue, 20, 2 + 9 * fl); ctx.beginPath();
    ctx.moveTo(cx - h * 0.21, h * DECK); ctx.lineTo(cx + h * 0.21, h * DECK); ctx.lineTo(cx + h * 0.19, h * WATER); ctx.lineTo(cx - h * 0.19, h * WATER); ctx.fill();
    for (let i = -5; i <= 5; i++) ctx.fillRect(cx + i * h * 0.02 - h * 0.004, h * (DECK - 0.014), h * 0.008, h * 0.014);
    for (const x of [-0.17, 0.17]) ctx.fillRect(cx + x * h - h * 0.006, h * (DECK - 0.02), h * 0.012, h * 0.02);

    ctx.globalCompositeOperation = 'lighter';
    // fountains and mines: sparks thrown off the deck, falling back
    for (const j of s.jets) {
      const t = j.age; ctx.fillStyle = hsla(j.hue, 90, 68, 1 - t / j.life);
      for (let i = 0; i < j.n; i++) { const a = (hash(j.k, i) - 0.5) * 2 * j.spread, v = j.speed * (0.55 + 0.45 * hash(j.k, i + 64)); rect(cx + (j.x + Math.sin(a) * v * t) * h, (DECK - 0.02 - Math.cos(a) * v * t + 0.5 * G * t * t) * h, d); }
    }
    // comets: the lead's notes, a hot head and the tail it has flown
    for (const c of s.comets) {
      for (let i = 9; i >= 0; i--) {
        const t = c.age - i * 0.03; if (t < 0) continue;
        const y = (DECK - c.vy * t + 0.5 * G * t * t) * h; if (y > h * WATER) continue;
        ctx.fillStyle = hsla(c.hue, 95, i ? 55 : 72, i ? 0.7 * (1 - i / 10) : 1); rect(cx + c.vx * t * h, y, i ? d * (1.6 - i * 0.1) : d * 2.4);
      }
    }
    // shells: climbing to stand still on the beat, each out of its own tube; a dud falls back dull
    for (const sh of s.shells) {
      const x0 = cx + sh.x0 * h, ax = sh.u * w, at = (tau) => [ax + (x0 - ax) * (tau / sh.tau0), (sh.y + 0.5 * G * tau * tau) * h];
      const [x, y] = at(sh.tau), big = sh.kind === 'volley' ? 1.5 : 1;
      if (sh.tau < 0) { ctx.fillStyle = hsla(18, 90, 45, (1 + sh.tau / DUD) * (0.5 + 0.5 * hash(s.n, sh.key))); rect(x, y, d * 1.3); continue; }
      ctx.fillStyle = hsla(sh.kind === 'impact' ? 200 : 36, 85, 60, 0.45);
      for (let i = 1; i < 8 && sh.tau + i * 0.022 <= sh.tau0; i++) { const [tx, ty] = at(sh.tau + i * 0.022); rect(tx, ty, d * big * (1.2 - i * 0.1)); }
      ctx.fillStyle = hsla(45, 60, 92); rect(x, y, d * 1.7 * big);
      ctx.fillStyle = hsla(40, 80, 60, 0.35); ctx.fillRect(x - d * 2, mirror(y), d * 4, d * 0.8);
      if (sh.tau0 - sh.tau < 0.1) { ctx.fillStyle = hsla(40, 90, 75, 1 - (sh.tau0 - sh.tau) / 0.1); ctx.beginPath(); ctx.arc(x0, h * (DECK - 0.014), h * 0.014, 0, TAU); ctx.fill(); }
    }
    // bursts
    for (const b of s.bursts) {
      const k = b.age / b.life, bx = b.u * w, by = b.y * h, cr = Math.cos(b.rot), sr = Math.sin(b.rot);
      if (b.streak && b.age < 0.12) { ctx.strokeStyle = hsla(40, 80, 70, 0.6 * (1 - b.age / 0.12)); ctx.lineWidth = d; ctx.beginPath(); ctx.moveTo(cx, h * DECK); ctx.lineTo(bx, by); ctx.stroke(); }
      if (b.age < 0.25) { // the flash: the one radial gradient here, and only for a burst's first quarter second
        const R = b.r * h * 1.2, halo = ctx.createRadialGradient(bx, by, 0, bx, by, R);
        halo.addColorStop(0, hsla(b.hue, 50, 85, 0.7 * (1 - b.age / 0.25))); halo.addColorStop(1, hsla(b.hue, 60, 60, 0));
        ctx.fillStyle = halo; ctx.fillRect(bx - R, by - R, R * 2, R * 2);
      }
      if (b.kind === 'ring') { // crackle: a tilted ring and a cloud inside it, every point blinking on its own
        const f = Math.floor(b.age * 24), g = b.r * h * (1 - Math.exp(-6 * b.age));
        ctx.fillStyle = hsla(48, 40, 92, 1 - k);
        for (let i = 0; i < 40; i++) { if (hash(b.off * 97 + i, f) < 0.4) continue; const a = (i / 40) * TAU, x = Math.cos(a) * g, y = Math.sin(a) * g * 0.4; rect(bx + x * cr * 0.9 - y * sr, by + x * sr * 0.45 + y * cr + 0.04 * b.age * b.age * h, d * 1.5); }
        for (let i = 0; i < 26; i++) rect(bx + (hash(b.off * 31 + i, f) - 0.5) * 1.5 * g, by + (hash(b.off * 57 + i, f) - 0.5) * 0.8 * g, d);
        continue;
      }
      const balls = b.kind === 'volley' ? [[90, 1, b.hue], [30, 0.45, b.hue + 150]] : [[70, 1, b.hue]];
      for (const [n, q, bh] of balls) for (let j = 0; j < (k > 0.5 ? 1 : 3); j++) { // the tails burn out half way: embers after that
        const t = b.age - j * 0.05; if (t <= 0) break;
        const g = b.r * q * h * (1 - Math.exp(-5 * t)), drop = 0.06 * t * t * h, f = Math.floor(b.age * 20);
        ctx.fillStyle = hsla(bh, 95, j ? 58 : lerp(95, 62, k * 4), (1 - k) ** 1.5 * (1 - j * 0.33));
        for (let i = 0; i < n; i++) { if (k > 0.55 && hash(b.off * 97 + i, f) < (k - 0.55) * 2) continue; const D = DIRS[(i + b.off) % 96]; rect(bx + (D[0] * cr - D[1] * sr) * g, by + (D[0] * sr + D[1] * cr) * g + drop, d * (1.3 - j * 0.3)); }
      }
    }
    ctx.globalCompositeOperation = 'source-over';

    // the near shore: the bank, a tree, the crowd's heads, rimmed by the light
    const bank = (dy) => {
      ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.93 + dy); ctx.quadraticCurveTo(w * 0.5, h * 0.955 + dy, w, h * 0.925 + dy); ctx.lineTo(w, h); ctx.closePath();
      for (const [u, r] of s.crowd) { const x = u * w, y = h * (0.94 + 0.02 * Math.sin(u * 9)) + dy; ctx.moveTo(x + r * h, y - r * h * 0.9); ctx.arc(x, y - r * h * 0.9, r * h * 0.55, 0, TAU); ctx.moveTo(x + r * h, y + r * h * 0.6); ctx.arc(x, y + r * h * 0.6, r * h, 0, TAU); }
      ctx.rect(w * 0.035, h * 0.55 + dy, h * 0.02, h * 0.45);
      for (let i = 0; i < 6; i++) { const D = DIRS[i * 7], x = w * 0.04 + D[0] * h * 0.09, y = h * 0.5 + D[1] * h * 0.1 + dy; ctx.moveTo(x + h * 0.09, y); ctx.arc(x, y, h * 0.09, 0, TAU); }
      ctx.fill();
    };
    if (fl > 0.04) { ctx.fillStyle = hsla(s.flashHue, 60, 60, 0.6 * fl); bank(-h * 0.003); }
    ctx.fillStyle = hsla(hue, 30, 1.5); bank(0);
  },
};
