// marbles: one continuous marble machine in side view, wood and brass, the camera tracking along it at a steady pace
// (a function of the song's cycle alone; nothing a hit does moves it). Three decks: the hats' levers along the top,
// the lead's chime stairs under the brass pipe, the kick and snare targets along the floor; behind them the lift wheels
// and the pendulums. No two neighbouring targets look alike (a drum, a tub, a plunger; a trapdoor, a spinner, a
// springboard; a lever, a pinwheel), and every marble, struck or missed, falls all the way to the gutter.
// What each thing does, one large thing per onset:
//   kick (role pulse)     a marble lands on a drum: the skin dents, the shell bulges. The marble is SEEN COMING: the
//                         score predicts the kick (host.mjs comingOf), the marble leaves its dispenser, rolls down its
//                         rail and falls, its path solved backwards from the beat; the real kick fires the strike.
//   snare, clap (impact)  the same, onto a trapdoor, a spinner or a springboard (never a bell: it would promise a ring)
//   hats, the rest (grain) the same, a short fall onto a lever, which tips and throws its flag up
//   lead (line, counter)  a marble drops out of the pipe onto a chime bar: twelve bars a stair, the pitch class the step
//   bass (ground)         the lift wheels turn a notch
//   pad (field)           the pendulums are pushed
//   a boundary            the camera reaches the next section's gate (its hopper is centre frame on the bar line) and
//                         the hopper dumps; a riser fills it first. A section is a new stretch: its own wood.
//   a dropout             nothing is dispensed, the gutter coasts to a stop, the pendulums settle
// A predicted marble whose hit never comes falls on through its target; a hit nobody predicted still strikes.
// The marbles in the air are not remembered: every step they are worked out again from the score and the clock
// (marblesAt), so a seek, a play from the middle and a play from the top show the same ones. What the onsets made
// (the strikes, the marbles bouncing off, the wheel's angle) is state and is lost on a seek.
import { clamp, lerp, ease, hsla, paletteOf, DEFAULT_SLOT } from './kit.mjs';
import { comingOf } from './host.mjs';

const TAU = Math.PI * 2;
const V = 0.11; // the camera, heights per second
const G = 1.3, VX = 0.3, ROLL = 0.6, RISE = 0.03; // gravity; a marble's speed along a rail and off its end; seconds on the rail; how far the rail drops
const WINDOW = 1.3, MISS = 0.8, TOL = 0.07; // seconds: how far ahead a marble is looked for, how long a miss keeps falling (to the floor from the top deck), how far off its beat a hit may land and still take its marble
const PIPE = 0.255, GIRDER = 0.5, FLOOR = 0.93; // of the height: the brass pipe, the middle girder, the gutter
// a deck of targets: marble centres on the rail's end (`rail`) and on the target (`y`); a target every `pitch` from
// `x0`, the one nearest `off` from the camera takes the hit
const lane = (o) => ({ roll: ROLL, ...o, fall: Math.sqrt((2 * (o.y - o.rail)) / G) });
const LANE = {
  pulse: lane({ rail: 0.56, y: 0.818, pitch: 0.7, x0: 0, off: -0.1, r: 0.022, bounce: [0.2, -0.5] }),
  impact: lane({ rail: 0.56, y: 0.723, pitch: 0.7, x0: 0.35, off: 0.35, r: 0.017, bounce: [0.32, -0.2] }),
  grain: lane({ rail: 0.08, y: 0.19, pitch: 0.45, x0: 0, off: 0.1, r: 0.01, bounce: [-0.08, -0.25] }),
};
// ponytail: the octave is folded away, a stair is twelve bars; a keyboard of every octave if the lead ever needs it
const CHIME = Array.from({ length: 12 }, (_, pc) => lane({ roll: 0, rail: PIPE + 0.022, y: 0.46 - pc * 0.011, pitch: 0.72, x0: pc * 0.06 - 0.33, off: 0, r: 0.012, bounce: [pc % 2 ? 0.12 : -0.12, -0.3] }));
const laneOf = (kind, pc) => LANE[kind] ?? CHIME[pc];
const spot = (L, cx) => Math.round((cx + L.off - L.x0) / L.pitch) * L.pitch + L.x0;
const pcOf = (note) => (((note ?? 60) % 12) + 12) % 12;

const hash = (a, b = 0) => { let t = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b); t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
const camOf = (s, cyc) => (V * cyc) / s.cps;

/**
 * The marbles on their way at song cycle `cyc`: one per predicted drum hit or lead note inside the window. Each is
 * { key, kind: pulse | impact | grain | line, pc, x (its target), tau (seconds to the hit; negative: a miss falling
 * on), L (its lane) }; where it is now is posOf.
 */
export function marblesAt(s, cyc) {
  const out = [];
  for (const c of comingOf(s, cyc - MISS * s.cps, cyc + WINDOW * s.cps)) {
    const slot = s.slotOf[c.part], kind = LANE[c.role] ? c.role : c.note != null && (slot === 'line' || slot === 'counter') ? 'line' : null;
    if (!kind) continue;
    const pc = pcOf(c.note), L = laneOf(kind, pc), tau = (c.cycle - cyc) / s.cps, key = Math.round(c.cycle * 4096) * 16 + (kind === 'line' ? 3 + pc : Object.keys(LANE).indexOf(kind));
    if (tau > L.fall + L.roll || (tau < 0 && c.cycle < s.from) || s.fired.some((f) => f.key === key) || out.some((o) => o.key === key)) continue; // not out yet; due before this run began, so not a miss; struck already; or two parts' hits on one beat, which is one marble
    out.push({ key, kind, pc, x: spot(L, camOf(s, c.cycle)), tau, L });
  }
  return out;
}
/** Where a marble is: down its rail, then the parabola that ends on the target at tau 0 (and goes on through it on a miss). */
export const posOf = ({ x, tau, L }) => [x - (L.roll ? VX : 0) * tau, tau > L.fall ? L.rail - (RISE * (tau - L.fall)) / ROLL : L.rail + 0.5 * G * (L.fall - tau) ** 2];

const hueOf = (s, kind, pc) => (kind === 'pulse' ? s.pal.hue : kind === 'impact' ? s.pal.line : s.pal.field + pc * 30);

export default {
  name: 'marbles',

  init(score, rng) {
    const s = {
      pal: paletteOf(score, rng), slotOf: Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])),
      sections: score.sections, cps: score.cps, seed0: score.seed ?? 1,
      t: 0, cyc: 0, from: null, marbles: [], fired: [], hits: [], loose: [],
      speed: 0, spin: 0, swing: 0.14, ph: 0, turn: 0, wheel: 0,
    };
    // a section's stretch of machine: from its gate (where the camera is on its first beat) to the next, with its own wood
    s.bays = score.sections.map((x, i) => ({ x: camOf(s, x.at), e: x.energy, wood: 20 + 14 * hash(s.seed0, i * 3 + 1), tone: 9 + 5 * hash(s.seed0, i * 3 + 2) }));
    return s;
  },

  step(s, dt, events, clock) {
    s.t += dt; s.cyc = clock.cycle; s.from ??= clock.cycle;
    s.speed = ease(s.speed, clock.dropout ? 0 : 0.5 + 1.5 * clock.energy, clock.dropout ? 1.5 : 4, dt); s.spin += s.speed * dt;
    s.swing = ease(s.swing, clock.dropout ? 0.03 : 0.14, 0.8, dt); s.ph += dt * 2.4;
    s.wheel = ease(s.wheel, (s.turn * TAU) / 16, 7, dt); // half a spoke's spacing a note: a whole one lands spoke on spoke and reads as standing still
    for (const x of s.hits) x.age += dt;
    for (const m of s.loose) { m.vy += G * dt; m.x += m.vx * dt; m.y += m.vy * dt; }
    s.hits = s.hits.filter((x) => x.age < 1.5); s.loose = s.loose.filter((m) => m.y < FLOOR); s.fired = s.fired.filter((f) => s.t - f.t < 2);
    s.marbles = marblesAt(s, clock.cycle);

    if (clock.boundary && s.sections[clock.index]) { // the hopper over this section's gate dumps: fuller after a riser
      const gx = camOf(s, s.sections[clock.index].at), n = s.sections.at(clock.index - 1).riser ? 40 : 14;
      for (let j = 0; j < n; j++) s.loose.push({ x: gx + (hash(clock.index, j) - 0.5) * 0.06, y: 0.41 - j * 0.007, vx: (hash(clock.index, j + 64) - 0.5) * 0.36, vy: 0.3 * hash(clock.index, j + 128), r: 0.014, hue: hueOf(s, 'line', j) });
    }

    for (const e of events) {
      const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind];
      const kind = LANE[e.role] ? e.role : slot === 'ground' ? 'wheel' : slot === 'line' || slot === 'counter' ? 'line' : slot === 'field' ? 'pad' : slot === 'transition' ? null : 'grain';
      if (kind === 'wheel') s.turn++;
      else if (kind === 'pad') s.swing = 0.5;
      else if (kind) {
        const pc = pcOf(e.note), L = laneOf(kind, pc);
        // the marble that was falling for this hit: the nearest of its lane within TOL of landing
        // A lead marble is taken by time alone: a tune rarely repeats its pitches every two bars, so the bar that rings
        // is the one the marble was seen falling onto, not the note's own (the pitch gives way to the cause).
        const m = s.marbles.filter((x) => (kind === 'line' ? x.kind === 'line' : x.L === L) && Math.abs(x.tau) <= TOL).sort((a, b) => Math.abs(a.tau) - Math.abs(b.tau))[0];
        const at = m?.L ?? L, x = m ? m.x : spot(L, camOf(s, clock.cycle));
        s.hits.push({ kind, x, age: 0, ...(m ? {} : { y0: at.rail, y1: at.y }) }); // nobody predicted it: it is shot down in a streak
        if (m) { s.fired.push({ key: m.key, t: s.t }); s.marbles = s.marbles.filter((o) => o !== m); }
        // every strike throws a marble off, and it falls all the way to the gutter: nothing is ever hit by nothing, and no marble just disappears
        s.loose.push({ x, y: at.y, vx: at.bounce[0], vy: at.bounce[1], r: at.r, hue: hueOf(s, kind, m?.pc ?? pc), grey: kind === 'grain' });
      }
    }
  },

  draw(s, ctx, w, h) {
    const cam = camOf(s, s.cyc), half = w / h / 2, d = Math.max(1.2, h * 0.0045), lum = s.pal.light / 53;
    const X = (x) => (x - cam) * h + w / 2;
    const R = (x, y, ww, hh) => ctx.fillRect(X(x), y * h, ww * h, hh * h);
    const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(X(x), y * h, r * h, 0, TAU); ctx.fill(); };
    const line = (x0, y0, x1, y1) => { ctx.moveTo(X(x0), y0 * h); ctx.lineTo(X(x1), y1 * h); };
    // every k * pitch + x0 in sight, with a margin as wide as the thing drawn there
    const each = (pitch, x0, margin, f) => { for (let k = Math.ceil((cam - half - margin - x0) / pitch); k * pitch + x0 <= cam + half + margin; k++) f(k * pitch + x0, k); };
    const wood = (l, a = 1) => hsla(26, 42, l * lum, a), brass = (l, a = 1) => hsla(42, 62, l * lum, a);
    const age = (kind, x) => s.hits.findLast((q) => q.kind === kind && Math.abs(q.x - x) < 1e-4)?.age ?? 9;
    const bayAt = (x) => s.bays.findLast((b) => b.x <= x) ?? s.bays[0] ?? { e: 0.5, wood: 26, tone: 11 };
    const marble = (x, y, r, hue, grey, a = 1) => {
      ctx.fillStyle = hsla(hue, grey ? 8 : 80, grey ? 78 : 58, a); disc(x, y, r);
      ctx.fillStyle = hsla(hue, 30, 95, 0.8 * a); disc(x - r * 0.3, y - r * 0.35, r * 0.35);
    };
    const ringing = (x, y, r, a, hue) => { if (a > 0.3) return; ctx.strokeStyle = hsla(hue, 70, 75, 0.8 * (1 - a / 0.3)); ctx.lineWidth = d; ctx.beginPath(); ctx.arc(X(x), y * h, (r + 0.12 * a) * h, 0, TAU); ctx.stroke(); };
    ctx.globalCompositeOperation = 'source-over';

    // the backboard: each section's own wood, plank seams
    const left = cam - half, first = bayAt(left);
    ctx.fillStyle = hsla(first.wood, 35, first.tone * lum); ctx.fillRect(0, 0, w, h);
    for (const b of s.bays) if (b.x > left && b.x < cam + half) { ctx.fillStyle = hsla(b.wood, 35, b.tone * lum); ctx.fillRect(X(b.x), 0, w, h); }
    ctx.fillStyle = hsla(26, 40, 5 * lum, 0.7); each(0.14, 0, 0, (x) => R(x, 0, d / h, 1));

    // the lift wheels: the bass turns them a notch, the marbles ride up the left side in their cups
    each(1.4, 0.7, 0.32, (x) => {
      const cx = X(x), cy = 0.6 * h, r = 0.26 * h;
      ctx.strokeStyle = brass(24); ctx.lineWidth = 0.03 * h; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 0.012 * h; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = s.wheel + (i * TAU) / 8; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = s.wheel + ((i + 0.5) * TAU) / 8, mx = x + Math.cos(a) * 0.26, my = 0.6 + Math.sin(a) * 0.26, up = clamp(-Math.cos(a) * 4);
        ctx.fillStyle = brass(34); R(mx - 0.022, my, 0.044, 0.02);
        if (up > 0.05) marble(mx, my - 0.016 * up, 0.016 * up, hueOf(s, 'line', i * 5), false);
      }
      ctx.fillStyle = brass(34); disc(x, 0.6, 0.035);
    });

    // the pendulums: the pad pushes them
    each(1.4, 0, 0.5, (x, k) => {
      const a = s.swing * Math.sin(s.ph + k * 1.3), bx = x + Math.sin(a) * 0.62, by = 0.035 + Math.cos(a) * 0.62;
      ctx.strokeStyle = brass(30); ctx.lineWidth = d * 1.6; ctx.beginPath(); line(x, 0.035, bx, by); ctx.stroke();
      ctx.fillStyle = brass(36); disc(bx, by, 0.055); ctx.fillStyle = brass(50); disc(bx - 0.015, by - 0.018, 0.02);
    });

    // a gate per section: its post, and the hopper that fills through the riser before it and is empty once passed
    s.bays.forEach((b, i) => {
      if (Math.abs(b.x - cam) > half + 0.25) return;
      const prev = s.sections[i - 1], sec = s.sections[i];
      const fill = s.cyc >= sec.at ? 0 : prev?.riser ? lerp(0.3, 1, 1 - ((sec.at - s.cyc) * prev.bars) / ((prev.until - prev.at) * prev.riser)) : 0.3;
      ctx.fillStyle = wood(20); R(b.x - 0.016, 0, 0.032, 1);
      ctx.fillStyle = brass(22); ctx.beginPath(); line(b.x - 0.2, 0.06, b.x + 0.2, 0.06);
      for (const [dx, y] of [[0.045, 0.36], [0.045, 0.41], [-0.045, 0.41], [-0.045, 0.36]]) ctx.lineTo(X(b.x + dx), y * h);
      ctx.fill();
      for (let j = 0; j < 40 * fill; j++) { const y = 0.345 - (j / 40) * 0.27; marble(b.x + (hash(j, i) - 0.5) * 1.7 * lerp(0.035, 0.18, (0.36 - y) / 0.3), y, 0.014, hueOf(s, 'line', j), false); }
      ctx.fillStyle = brass(40); R(b.x - 0.21, 0.05, 0.42, 0.018);
    });

    // the frame: posts, the top beam, the girder (the chimes' catch), the pipe (the levers' catch, the chimes' feed)
    ctx.fillStyle = wood(24); each(0.35, 0.175, 0.03, (x) => R(x - 0.012, 0, 0.024, 1));
    ctx.fillStyle = wood(30); ctx.fillRect(0, 0, w, 0.035 * h); ctx.fillRect(0, GIRDER * h, w, 0.018 * h);
    ctx.fillStyle = brass(46); ctx.fillRect(0, (PIPE - 0.01) * h, w, 0.02 * h);
    ctx.fillStyle = brass(62); ctx.fillRect(0, (PIPE - 0.007) * h, w, 0.004 * h);
    ctx.fillStyle = brass(34); each(0.36, 0.18, 0.02, (x) => R(x - 0.008, PIPE - 0.016, 0.016, 0.032));

    // the chime stairs: twelve bars on a stringer, each dips and flashes under its marble
    each(0.72, -0.33, 0.75, (x0) => {
      ctx.strokeStyle = wood(34); ctx.lineWidth = 0.012 * h; ctx.beginPath(); line(x0 - 0.03, CHIME[0].y + 0.045, x0 + 0.69, CHIME[11].y + 0.045); ctx.stroke();
      CHIME.forEach((L, pc) => {
        const x = x0 + pc * 0.06, a = age('line', x), v = Math.exp(-4 * a), y = L.y + L.r + 0.012 * v * Math.cos(a * 20);
        ctx.fillStyle = wood(34); R(x - 0.003, y, 0.006, CHIME[0].y + 0.04 - pc * 0.0115 - y);
        ctx.fillStyle = hsla(lerp(42, hueOf(s, 'line', pc), v), 62, (44 + pc * 1.5 + 40 * v) * lum); R(x - 0.026, y, 0.052, 0.014);
        ringing(x, y, 0.03, a, hueOf(s, 'line', pc));
      });
    });

    // the three decks: a rail and its dispenser over every target
    ctx.strokeStyle = brass(56); ctx.lineWidth = d * 1.5; ctx.beginPath();
    for (const L of Object.values(LANE)) each(L.pitch, L.x0, 0.45, (x) => line(x - VX * (L.fall + ROLL), L.rail - RISE + L.r, x - VX * L.fall + 0.01, L.rail + L.r));
    ctx.stroke();
    ctx.fillStyle = brass(38);
    for (const L of Object.values(LANE)) each(L.pitch, L.x0, 0.45, (x) => R(x - VX * (L.fall + ROLL) - 0.022, L.rail - RISE - L.r - 0.035, 0.044, 0.04 + 2 * L.r));
    // What gets hit: no two neighbours alike. Each target's look is a hash of its place along the machine.
    const pick = (k, salt, n) => Math.floor(hash(k, salt) * n);
    // hats: a lever whose far end throws its flag up, or a pinwheel on a stem that spins
    each(LANE.grain.pitch, LANE.grain.x0, 0.2, (x, k) => {
      const a = age('grain', x), v = Math.exp(-7 * a);
      if (pick(k, 23, 2)) {
        ctx.fillStyle = brass(34); R(x - 0.003, 0.225, 0.006, PIPE - 0.235);
        ctx.save(); ctx.translate(X(x), 0.225 * h); ctx.rotate(TAU * (1 - Math.exp(-5 * a)));
        ctx.fillStyle = hsla(s.pal.field + k * 40, 55, (50 + 30 * v) * lum);
        for (let i = 0; i < 2; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-0.03 * h, -0.005 * h, 0.06 * h, 0.01 * h); }
        ctx.restore();
        return;
      }
      const px = X(x + 0.07), py = 0.206 * h;
      ctx.fillStyle = brass(34); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 0.018 * h, (PIPE - 0.01) * h); ctx.lineTo(px + 0.018 * h, (PIPE - 0.01) * h); ctx.fill();
      ctx.save(); ctx.translate(px, py); ctx.rotate(-0.45 * v);
      ctx.fillStyle = wood(46); ctx.fillRect(-0.085 * h, -0.006 * h, 0.17 * h, 0.012 * h);
      ctx.fillRect(0.07 * h, -0.07 * h, 0.006 * h, 0.07 * h);
      ctx.fillStyle = brass(55 + 35 * v); ctx.beginPath(); ctx.arc(0.073 * h, -0.075 * h, 0.022 * h, 0, TAU); ctx.fill();
      ctx.restore();
    });
    // snare: on a post, a trapdoor that drops and comes back up, a four-bladed spinner that goes once round, or a
    // springboard that whips (nothing that would ring: what is struck must not promise a sound the song does not make)
    each(LANE.impact.pitch, LANE.impact.x0, 0.25, (x, k) => {
      const a = age('impact', x), v = Math.exp(-4 * a), kind = pick(k, 21, 3), y = LANE.impact.y + LANE.impact.r, py = y * h;
      ctx.fillStyle = wood(26); R(x - 0.104, y - 0.012, 0.014, FLOOR - y + 0.012);
      ctx.fillStyle = ctx.strokeStyle = kind === 1 ? hsla(s.pal.line, 50, (40 + 35 * v) * lum) : wood(44 + 30 * v);
      if (kind === 0) { ctx.save(); ctx.translate(X(x - 0.09), py); ctx.rotate(1.2 * Math.exp(-3 * a)); ctx.fillRect(0, 0, 0.16 * h, 0.012 * h); ctx.restore(); }
      else if (kind === 1) {
        ctx.save(); ctx.translate(X(x), py + 0.05 * h); ctx.rotate(TAU * (1 - Math.exp(-2.5 * a)));
        for (let i = 0; i < 2; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-0.05 * h, -0.006 * h, 0.1 * h, 0.012 * h); }
        ctx.restore(); ctx.fillStyle = brass(40); R(x - 0.09, y + 0.044, 0.09, 0.012); disc(x, y + 0.05, 0.012);
      } else { ctx.lineWidth = 0.012 * h; ctx.beginPath(); ctx.moveTo(X(x - 0.09), py); ctx.quadraticCurveTo(X(x - 0.02), py, X(x + 0.06), py + 0.06 * v * Math.cos(a * 18) * h); ctx.stroke(); }
    });
    // kick: a drum whose skin dents, a tin tub that jumps off the floor, or a plunger driven down into its box
    each(LANE.pulse.pitch, LANE.pulse.x0, 0.3, (x, k) => {
      const a = age('pulse', x), v = Math.exp(-5 * a), kind = pick(k, 22, 3);
      if (kind === 0) {
        const dent = 0.05 * v * Math.cos(a * 24), bw = 0.13 + 0.012 * v;
        ctx.fillStyle = hsla(s.pal.hue, 45, (22 + 22 * v) * lum); R(x - bw, 0.84, bw * 2, 0.09);
        ctx.fillStyle = brass(48); R(x - bw - 0.006, 0.84, bw * 2 + 0.012, 0.012); R(x - bw - 0.006, 0.905, bw * 2 + 0.012, 0.012);
        ctx.fillStyle = hsla(40, 30, (70 + 25 * v) * lum); ctx.beginPath(); ctx.moveTo(X(x - bw), 0.84 * h); ctx.quadraticCurveTo(X(x), (0.84 + 2 * dent) * h, X(x + bw), 0.84 * h); ctx.fill();
      } else if (kind === 1) {
        const top = 0.84 - 0.04 * v * Math.abs(Math.cos(a * 14));
        ctx.fillStyle = hsla(205, 12, (46 + 30 * v) * lum); ctx.beginPath(); ctx.moveTo(X(x - 0.12), top * h); ctx.lineTo(X(x + 0.12), top * h); ctx.lineTo(X(x + 0.09), (top + 0.085) * h); ctx.lineTo(X(x - 0.09), (top + 0.085) * h); ctx.fill();
        ctx.fillStyle = hsla(205, 12, 72 * lum); R(x - 0.126, top, 0.252, 0.01);
      } else {
        const top = 0.84 + 0.04 * v;
        ctx.fillStyle = brass(44); R(x - 0.012, top, 0.024, 0.06);
        ctx.fillStyle = wood(30); R(x - 0.1, 0.885, 0.2, 0.045);
        ctx.fillStyle = hsla(s.pal.hue, 50, (40 + 35 * v) * lum); R(x - 0.11, top, 0.22, 0.014);
      }
      ringing(x, 0.84, 0.13, a, s.pal.hue);
    });

    // the marbles: on their way (growing out of the dispenser or the pipe; a miss falls on to the gutter), and loose
    for (const m of s.marbles) {
      const [x, y] = posOf(m), grow = clamp((m.L.fall + m.L.roll - m.tau) / 0.1);
      if (y < FLOOR) marble(x, y, m.L.r * grow, hueOf(s, m.kind, m.pc), m.kind === 'grain');
    }
    for (const m of s.loose) marble(m.x, m.y, m.r, m.hue, m.grey);
    for (const q of s.hits) if (q.y0 != null && q.age < 0.12) { ctx.strokeStyle = hsla(45, 30, 92, 1 - q.age / 0.12); ctx.lineWidth = 2 * d; ctx.beginPath(); line(q.x, q.y0, q.x, q.y1); ctx.stroke(); } // the streak of a marble nobody saw coming

    // the gutter along the floor: marbles rolling back to the lift, more of them where the song is louder
    ctx.fillStyle = wood(16); ctx.fillRect(0, FLOOR * h, w, h);
    each(0.09, -s.spin * 0.05, 0.02, (x, k) => { if (hash(k, 7) < 0.25 + 0.75 * bayAt(k * 0.09).e) marble(x, FLOOR + 0.022, 0.016, hueOf(s, 'line', k), false); });
    ctx.fillStyle = wood(32); ctx.fillRect(0, (FLOOR + 0.03) * h, w, h); ctx.fillStyle = wood(40); ctx.fillRect(0, (FLOOR + 0.03) * h, w, 0.006 * h);
  },
};
