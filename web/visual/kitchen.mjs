// kitchen: a line cook's station seen from directly above, fixed camera, a dish per section. The stove on the left
// (a stock pot on the back burner, the saute pan on the front one), the row of ingredient tubs, the cutting board in
// the middle, the pass along the top with the ticket rail, the plate and the bell. The cook's two arms come in from
// the bottom edge: the right hand holds the knife, the left does everything else.
//   kick (impulse, pulse)   the knife comes down: the blade is through the food on the hit frame, what is past it is a
//                           slice that slides off to the pile, the food is one cut shorter and is fed up to the blade
//                           again; the knife rocks back up afterwards
//   snare/clap (impact)     the left hand is on the pan's handle and the pan is tossed: its contents leave it, spread,
//                           grow and turn over in the air (their shadows stay in the pan), and land seared side up
//   hats (grain)            a pinch of salt thrown from the left hand bursts on the pan
//   bass (ground)           the burner flames, sized by the note: the lower the bigger
//   lead (line, counter)    the left hand is at an ingredient tub (the pitch picks which of the five) and carries what
//                           it took to the board, where it is the next thing under the knife
//   pad, fx (field, transition)  a gust of steam off the pot and the pan
//   boundary                the plate slides out along the pass, a new one is set down, the bell rings and a ticket
//                           drops onto the rail; a section is a dish: its own five ingredients in the tubs and its sauce
//   riser                   the plate is garnished and the heat lamp comes up on it
//   dropout                 hands off: the knife lies on the board, the pan sits, the steam goes on
// The plate fills over the section (the clock's, so a seek agrees), the dishes are a hash of the seed and the section
// index. The left hand is seen coming: the score predicts the next snare or lead note (host.mjs comingOf) and the hand
// leaves for the handle or the tub a fifth of a second early; the real event still puts it there, wherever it was.
// The board is never empty: food used up is replaced from the dish's list when no lead note has brought any.
// Nothing stays: the pile holds the last few slices, older ones go off to the prep bowl.
import { clamp, lerp, decay, ease, hsla, paletteOf, DEFAULT_SLOT } from './kit.mjs';
import { comingOf } from './host.mjs';

const TAU = Math.PI * 2, W0 = 16 / 9; // the station is laid out 16:9, in canvas heights
const KX = 1.1, BY = 0.62, FULL = 0.36, CUTS = 8, SL = FULL / CUTS; // the blade's line and the food's on the board; a whole ingredient's length, the cuts in it, a slice
const PAN = { x: 0.5, y: 0.56, r: 0.15 }, POT = { x: 0.2, y: 0.42, r: 0.125 }, HC = Math.cos(1), HS = Math.sin(1); // the two burners; the pan handle's direction, toward the cook
const PLX = 1.2, PLY = 0.1, BOWL = [1.65, 0.64]; // the plate on the pass; the prep bowl the pile empties into
const AIR = 0.38, REACH = 0.2, CARRY = 0.22, GRIP = 0.3, LETGO = 0.1, PILE = 7; // seconds: a toss in the air, how early the left hand leaves, a tub to the board, on the handle after a toss and the least of that a lead note must wait; slices kept on the board
const PILOT = 0.2;
// the left hand's poses: the wrist, the way the fingers point, how open they are
const HOLD = { x: KX - 0.157, y: BY + 0.11, a: -0.9, open: 0.35 }, HANDLE = { x: PAN.x + 0.4 * HC, y: PAN.y + 0.4 * HS, a: 1 - Math.PI, open: 0 };
const tubPose = (k) => ({ x: 0.47 + k * 0.14, y: 0.52, a: -Math.PI / 2, open: 0.7 });
const tubOf = (note) => Math.floor((((((note ?? 55) - 48) % 12) + 12) % 12) * 5 / 12); // an octave walks the row once
const SKINS = [['#f0c8a0', '#b98a62'], ['#d9a577', '#9c6c44'], ['#a8703f', '#6f4522'], ['#6b4226', '#3f2412']];
const SAUCES = [8, 28, 44, 95, 330];

const hash = (a, b) => { let t = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35); t ^= t >>> 15; t = Math.imul(t, 0x2c1b3c6d); return ((t ^ (t >>> 12)) >>> 0) / 4294967296; };
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); };
const at = (c, x, y, rot, sc, f) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(sc, sc); f(c); c.restore(); };

// The food. `whole` draws an ingredient lying along +x from 0 to FULL, what the knife takes first at the far end;
// `slice` what one cut of it looks like fallen flat, about a slice across.
const pair = (f) => (c) => { for (const x of [0.09, 0.27]) f(c, x); };
const INGS = {
  carrot: {
    whole(c) {
      c.strokeStyle = '#3f8f3a'; c.lineWidth = 0.013; c.beginPath(); for (const a of [-1, 0, 1]) { c.moveTo(0.05, 0); c.quadraticCurveTo(0.02, a * 0.02, -0.04, a * 0.05); } c.stroke();
      c.fillStyle = '#f08a24'; c.beginPath(); c.moveTo(0.04, -0.038); c.quadraticCurveTo(0.2, -0.032, 0.357, -0.007); c.lineTo(0.357, 0.007); c.quadraticCurveTo(0.2, 0.032, 0.04, 0.038); c.quadraticCurveTo(0.022, 0, 0.04, -0.038); c.fill();
      c.strokeStyle = '#c96a12'; c.lineWidth = 0.004; c.beginPath(); for (let x = 0.08; x < 0.33; x += 0.042) { const y = 0.03 - x * 0.07; c.moveTo(x, -y); c.lineTo(x + 0.004, -y * 0.3); c.moveTo(x + 0.02, y); c.lineTo(x + 0.024, y * 0.4); } c.stroke();
    },
    slice(c) { c.fillStyle = '#f08a24'; disc(c, 0, 0, 0.032); c.fillStyle = '#f9b458'; disc(c, 0, 0, 0.019); c.fillStyle = '#f08a24'; disc(c, 0, 0, 0.006); },
  },
  onion: {
    whole: pair((c, x) => {
      c.fillStyle = '#8e2a5c'; disc(c, x, 0, 0.082);
      c.strokeStyle = '#bb5587'; c.lineWidth = 0.005; c.beginPath(); for (const k of [-1.5, -0.5, 0.5, 1.5]) { c.moveTo(x - 0.08, 0); c.quadraticCurveTo(x, k * 0.075, x + 0.08, 0); } c.stroke();
      c.fillStyle = '#d9c39a'; disc(c, x + 0.08, 0, 0.012); c.fillStyle = 'rgba(255,255,255,.25)'; oval(c, x - 0.02, -0.04, 0.03, 0.012, -0.3);
    }),
    slice(c) {
      c.fillStyle = '#8e2a5c'; disc(c, 0, 0, 0.046); c.fillStyle = '#f6e6f0'; disc(c, 0, 0, 0.039);
      c.strokeStyle = '#b5487e'; c.lineWidth = 0.004; for (const r of [0.03, 0.02, 0.01]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    },
  },
  fish: {
    whole(c) {
      c.fillStyle = '#5f8199'; c.beginPath(); c.moveTo(0, -0.055); c.lineTo(0.085, 0); c.lineTo(0, 0.055); c.lineTo(0.025, 0); c.fill(); // the tail
      c.beginPath(); c.moveTo(0.13, -0.04); c.lineTo(0.24, -0.078); c.lineTo(0.27, -0.04); c.fill(); c.beginPath(); c.moveTo(0.2, 0.04); c.lineTo(0.25, 0.07); c.lineTo(0.27, 0.035); c.fill(); // the fins
      c.fillStyle = '#c3d3da'; oval(c, 0.21, 0, 0.148, 0.052); // the belly
      c.fillStyle = '#6f93ab'; c.beginPath(); c.ellipse(0.21, 0, 0.148, 0.052, 0, Math.PI, TAU); c.ellipse(0.21, 0, 0.148, 0.012, 0, 0, Math.PI, true); c.fill(); // the back
      c.strokeStyle = '#4c6c82'; c.lineWidth = 0.004; c.beginPath(); c.arc(0.27, 0, 0.045, -1.1, 1.1); for (const x of [0.12, 0.16, 0.2]) { c.moveTo(x + 0.02, -0.03); c.quadraticCurveTo(x + 0.032, -0.018, x + 0.02, -0.008); } c.stroke();
      c.fillStyle = '#fff'; disc(c, 0.322, -0.012, 0.011); c.fillStyle = '#111'; disc(c, 0.324, -0.012, 0.006);
    },
    slice(c) {
      c.fillStyle = '#7f9aa8'; oval(c, 0, 0, 0.046, 0.034); c.fillStyle = '#f2826a'; oval(c, 0, 0, 0.04, 0.028);
      c.strokeStyle = '#f9c4b4'; c.lineWidth = 0.004; c.beginPath(); for (const x of [-0.02, 0, 0.02]) { c.moveTo(x - 0.006, -0.02); c.quadraticCurveTo(x + 0.008, 0, x - 0.006, 0.02); } c.stroke();
    },
  },
  herbs: {
    whole(c) {
      c.strokeStyle = '#6aa84a'; c.lineWidth = 0.006; c.beginPath(); for (let i = -2; i <= 2; i++) { c.moveTo(0, i * 0.006); c.lineTo(0.16, i * 0.022); } c.stroke();
      for (let i = 0; i < 22; i++) { c.fillStyle = i % 3 ? '#3f9a3c' : '#2c7a34'; oval(c, 0.1 + 0.25 * hash(i, 1), (hash(i, 2) - 0.5) * 0.11, 0.03, 0.016, hash(i, 3) * 3); }
      c.strokeStyle = '#c9a66b'; c.lineWidth = 0.009; c.beginPath(); c.moveTo(0.06, -0.022); c.lineTo(0.06, 0.022); c.stroke(); // the twine
    },
    slice(c) { for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#3f9a3c' : '#2c7a34'; oval(c, (hash(i, 4) - 0.5) * 0.06, (hash(i, 5) - 0.5) * 0.06, 0.014, 0.007, hash(i, 6) * 3); } },
  },
  lemon: {
    whole: pair((c, x) => {
      c.fillStyle = '#f2cf1d'; oval(c, x, 0, 0.08, 0.058); disc(c, x - 0.08, 0, 0.012); disc(c, x + 0.08, 0, 0.012);
      c.fillStyle = '#fbea82'; oval(c, x - 0.015, -0.026, 0.04, 0.014, -0.15);
    }),
    slice(c) {
      c.fillStyle = '#f2cf1d'; disc(c, 0, 0, 0.045); c.fillStyle = '#fff8d2'; disc(c, 0, 0, 0.038);
      c.fillStyle = '#f5d93f'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 0.034, i * TAU / 6 + 0.1, (i + 1) * TAU / 6 - 0.1); c.fill(); }
    },
  },
  chili: {
    whole(c) {
      for (const sd of [-1, 1]) {
        c.fillStyle = sd < 0 ? '#d4221c' : '#b81a1a'; c.beginPath(); c.moveTo(0.05, sd * 0.05); c.quadraticCurveTo(0.22, sd * 0.062, 0.357, sd * 0.012); c.quadraticCurveTo(0.2, sd * 0.012, 0.05, sd * 0.008); c.fill();
        c.strokeStyle = '#3f8f3a'; c.lineWidth = 0.011; c.beginPath(); c.moveTo(0.056, sd * 0.03); c.lineTo(0.005, sd * 0.036); c.stroke();
      }
    },
    slice(c) { for (const [x, y] of [[-0.018, -0.008], [0.016, -0.012], [0.002, 0.018]]) { c.fillStyle = '#d4221c'; disc(c, x, y, 0.017); c.fillStyle = '#f7d2a8'; disc(c, x, y, 0.008); } },
  },
  tomato: {
    whole: pair((c, x) => {
      c.fillStyle = '#d93425'; disc(c, x, 0, 0.08); c.fillStyle = 'rgba(255,255,255,.22)'; oval(c, x - 0.03, -0.035, 0.028, 0.014, -0.5);
      c.fillStyle = '#3f8f3a'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10, r = i % 2 ? 0.01 : 0.036; c.lineTo(x + Math.cos(a) * r, Math.sin(a) * r); } c.fill();
    }),
    slice(c) {
      c.fillStyle = '#d93425'; disc(c, 0, 0, 0.045); c.fillStyle = '#ef7355'; disc(c, 0, 0, 0.037);
      c.fillStyle = '#f9c79b'; for (let i = 0; i < 3; i++) oval(c, 0.019 * Math.cos(i * 2.094), 0.019 * Math.sin(i * 2.094), 0.014, 0.009, i * 2.094 + 1.57);
    },
  },
};
const NAMES = Object.keys(INGS);

/** A section's dish: five of the ingredients, in tub order, and its sauce. A hash of the seed and the section alone. */
const dishOf = (seedN, i) => ({ ings: NAMES.map((n, j) => [hash(seedN * 31 + i, j), n]).sort((a, b) => a[0] - b[0]).slice(0, 5).map((x) => x[1]), hue: SAUCES[Math.floor(hash(seedN, i + 50) * SAUCES.length)] });
const dishAt = (s, i = s.section) => s.dishes[Math.max(0, i) % s.dishes.length]; // -1: a draw before the first step, which the live stage does
const fresh = (ing, enter = 1) => ({ ing, len: 1, feed: 0, enter });

/** What an onset is to the cook, from the part's slot in the cast (a real event's layer and kind, or a predicted one's part). */
function kindOf(s, part, kind, role, note) {
  const slot = s.slotOf[part] ?? DEFAULT_SLOT[kind] ?? 'grain';
  if (slot === 'impulse') return role === 'impact' ? 'snare' : role === 'grain' ? 'hat' : 'kick';
  if (slot === 'grain') return note != null && note < 48 ? 'bass' : 'hat'; // a raw part: a low note is the bass
  return slot === 'ground' ? 'bass' : slot === 'line' || slot === 'counter' ? 'lead' : 'steam';
}

/** The left hand is at tub k and takes what is in it. */
function take(s, k) { land(s); s.carry = { ing: dishAt(s).ings[k], u: 0 }; s.grip = 0; s.want = -1; s.L = tubPose(k); }
/** What the left hand was carrying is on the board. */
function land(s) { if (s.carry) { s.item = fresh(s.carry.ing, 0); s.carry = null; } }

function cut(s) {
  const it = s.item, n = s.cuts++;
  s.chop = 1; it.len -= 1 / CUTS; it.feed = 1;
  s.pile.push({ ing: it.ing, x: KX + SL / 2 + 0.012, y: BY, tx: 1.24 + 0.2 * hash(n, 1), ty: 0.5 + 0.22 * hash(n, 2), rot: TAU * hash(n, 3), out: false });
  const kept = s.pile.filter((p) => !p.out); if (kept.length > PILE) kept[0].out = true;
  if (it.len < 0.5 / CUTS) s.item = fresh(dishAt(s).ings[s.next++ % 5]); // used up, and no lead brought any: the next of the dish's own
}
const puff = (s, b, r) => { const n = s.puffs++; s.steam.push({ x: b.x + (hash(n, 1) - 0.5) * b.r, y: b.y + (hash(n, 2) - 0.5) * b.r, r, n, life: 1 }); if (s.steam.length > 18) s.steam.shift(); };

/** An arm in from below: the forearm from the wrist back toward the shoulder (off the bottom edge), the chef's sleeve over it. */
function arm(c, wx, wy, ax, ay, [skin, dark]) {
  const d = Math.hypot(ax - wx, ay - wy), ux = (ax - wx) / d, uy = (ay - wy) / d, nx = -uy, ny = ux;
  const quad = (a, wa, b, wb) => { c.beginPath(); c.moveTo(wx + ux * a + nx * wa, wy + uy * a + ny * wa); c.lineTo(wx + ux * b + nx * wb, wy + uy * b + ny * wb); c.lineTo(wx + ux * b - nx * wb, wy + uy * b - ny * wb); c.lineTo(wx + ux * a - nx * wa, wy + uy * a - ny * wa); c.closePath(); c.fill(); c.stroke(); };
  c.lineWidth = 0.006;
  c.fillStyle = 'rgba(0,0,0,.22)'; c.strokeStyle = 'rgba(0,0,0,0)'; c.save(); c.translate(0.014, 0.02); quad(-0.02, 0.05, d, 0.07); c.restore(); // its shadow on the counter
  c.fillStyle = skin; c.strokeStyle = dark; quad(0, 0.04, 0.26, 0.054); disc(c, wx, wy, 0.044);
  c.fillStyle = '#eeebe4'; c.strokeStyle = '#b9b4a8'; quad(0.24, 0.066, d, 0.075); quad(0.2, 0.07, 0.25, 0.07); // the sleeve and its turned cuff
}
/** A hand from above, its back to us, at the origin pointing +x: four fingers (curled short when `open` is 0, out when 1), the thumb on `side`. */
function hand(c, open, side, [skin, dark]) {
  const len = lerp(0.03, 0.078, open);
  for (const [col, lw] of [[dark, 0.031], [skin, 0.022]]) {
    c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
    for (let i = 0; i < 4; i++) { const y = (i - 1.5) * 0.027, n = side > 0 ? i : 3 - i; c.moveTo(0.07, y); c.lineTo(0.085 + len * [0.8, 0.96, 1, 0.88][n], y + (i - 1.5) * 0.009 * open); }
    c.moveTo(0.025, side * 0.045); c.lineTo(lerp(0.09, 0.075, open), side * lerp(0.056, 0.092, open)); // the thumb
    c.stroke();
  }
  c.fillStyle = skin; c.strokeStyle = dark; c.lineWidth = 0.006;
  c.beginPath(); c.moveTo(-0.012, -0.04); c.quadraticCurveTo(0.05, -0.062, 0.094, -0.05); c.quadraticCurveTo(0.106, 0, 0.094, 0.05); c.quadraticCurveTo(0.05, 0.062, -0.012, 0.04); c.fill(); c.stroke();
  c.lineWidth = 0.004; c.beginPath(); for (let i = 0; i < 4; i++) { const y = (i - 1.5) * 0.027; c.moveTo(0.082, y - 0.008); c.quadraticCurveTo(0.09, y, 0.082, y + 0.008); } c.stroke(); // the knuckles
}

/** A plate on the pass: the sauce and the slices come on with `fill`, the garnish and the lamp with `wind`. */
function plate(c, x, dish, fill, wind) {
  if (wind > 0.02) { c.fillStyle = hsla(40, 95, 62, 0.35 * wind); disc(c, x, PLY, 0.082 + 0.03 * wind); }
  c.fillStyle = '#f6f3ec'; disc(c, x, PLY, 0.082); c.strokeStyle = '#cdc8ba'; c.lineWidth = 0.004; c.beginPath(); c.arc(x, PLY, 0.062, 0, TAU); c.stroke();
  c.strokeStyle = hsla(dish.hue, 75, 42); c.lineWidth = 0.02; c.beginPath(); c.arc(x, PLY, 0.04, 2.2, 2.4 + 3.8 * fill); c.stroke();
  for (let j = 0; j < Math.round(fill * 6); j++) at(c, x + 0.03 * Math.cos(j * 1.05 - 1), PLY + 0.03 * Math.sin(j * 1.05 - 1), j, 0.6, INGS[dish.ings[j % 5]].slice);
  c.fillStyle = '#2f8a36'; for (let j = 0; j < 9 * wind; j++) oval(c, x + (hash(j, 8) - 0.5) * 0.09, PLY + (hash(j, 9) - 0.5) * 0.09, 0.011, 0.005, j);
}

export default {
  name: 'kitchen',

  init(score, rng) {
    const { sections } = score, seedN = score.seed ?? 1;
    const s = { pal: paletteOf(score, rng), slotOf: Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])), sections, cps: score.cps, seedN,
      dishes: (sections.length ? sections : [0]).map((_, i) => dishOf(seedN, i)),
      t: 0, section: -1, prog: 0, item: null, next: 1, cuts: 0, pile: [], chop: 0,
      toss: 9, tosses: 0, jerk: 0, grip: 0, L: { ...HOLD }, carry: null, want: -1, tub: [0, 0, 0, 0, 0],
      salt: [], salts: 0, flick: 0, flame: PILOT, steam: [], puffs: 0, breath: 0, slide: 0, wind: 0, off: 0 };
    s.item = fresh(dishAt(s).ings[0]); // the live stage draws a fresh state before its first step
    return s;
  },

  step(s, dt, events, clock) {
    s.t += dt;
    const ix = Math.max(0, clock.index);
    if (ix !== s.section) { // a new dish: its tubs, its first ingredient on the board, a new batch in the pan, the old pile off to the bowl
      s.section = ix; s.next = 1; s.item = fresh(dishAt(s).ings[0]); s.carry = null; s.toss = 0; s.tosses++;
      for (const p of s.pile) p.out = true;
    }
    if (clock.boundary) s.slide = 1;
    const sec = s.sections[clock.index];
    s.prog = sec ? clamp((clock.bar + clock.barPhase) / sec.bars) : 0.5;
    s.wind = ease(s.wind, clock.riserBars && clock.riser > 0 ? clamp(1 - clock.riser / clock.riserBars + 0.25) : 0, 6, dt);
    s.off = ease(s.off, clock.dropout ? 1 : 0, 5, dt);
    s.chop = decay(s.chop, 9, dt); s.item.feed = decay(s.item.feed, 14, dt); s.item.enter = decay(s.item.enter, 12, dt);
    s.toss += dt; s.jerk = decay(s.jerk, 12, dt); s.grip = Math.max(0, s.grip - dt); s.flick = decay(s.flick, 10, dt);
    s.flame = ease(s.flame, PILOT, 3, dt); s.slide = decay(s.slide, 3, dt);
    s.tub = s.tub.map((x) => decay(x, 6, dt));
    for (const g of s.salt) g.life = decay(g.life, 5, dt);
    for (const p of s.pile) { const [tx, ty] = p.out ? BOWL : [p.tx, p.ty]; p.x = ease(p.x, tx, 10, dt); p.y = ease(p.y, ty, 10, dt); }
    s.pile = s.pile.filter((p) => !p.out || Math.abs(p.x - BOWL[0]) > 0.03);
    for (const p of s.steam) p.life -= dt / 1.8;
    s.steam = s.steam.filter((p) => p.life > 0);
    s.breath -= dt; if (s.breath <= 0) { s.breath = clock.dropout ? 0.12 : 0.3; puff(s, s.puffs % 3 ? POT : PAN, 0.05); } // the pot always steams

    // the left hand: home is the food on the board; it goes early to where the next snare or lead note will want it
    let goal = HOLD;
    if (s.want >= 0 && s.grip < GRIP - LETGO) take(s, s.want); // the note that came while the pan was in hand
    if (s.carry) { s.carry.u += dt / CARRY; if (s.carry.u >= 1) land(s); else if (s.carry.u < 0.25) goal = s.L; } // it stays at the tub for the frames the note is seen on
    else if (s.grip > 0) goal = HANDLE;
    else {
      const c = comingOf(s, clock.cycle, clock.cycle + REACH * s.cps).map((x) => [x.cycle, kindOf(s, x.part, null, x.role, x.note), x.note]).filter((x) => x[1] === 'snare' || x[1] === 'lead').sort((a, b) => a[0] - b[0] || (a[1] === 'snare' ? -1 : 1))[0]; // on one beat the pan has the hand
      if (c) goal = c[1] === 'snare' ? HANDLE : tubPose(tubOf(c[2]));
    }
    for (const k of ['x', 'y', 'a', 'open']) s.L[k] = ease(s.L[k], goal[k], 16, dt);

    for (const e of events) {
      const kind = kindOf(s, e.layer, e.kind, e.role, e.note);
      if (kind === 'kick') cut(s);
      else if (kind === 'snare') { land(s); s.want = -1; s.toss = 0; s.tosses++; s.jerk = 1; s.grip = GRIP; s.L = { ...HANDLE }; }
      else if (kind === 'hat') { s.salt.push({ n: s.salts++, life: 1 }); if (s.salt.length > 5) s.salt.shift(); s.flick = 1; }
      else if (kind === 'bass') s.flame = lerp(0.4, 1, (56 - (e.note ?? 44)) / 24);
      else if (kind === 'lead') { const k = tubOf(e.note); s.tub[k] = 1; if (s.grip > GRIP - LETGO) s.want = k; else take(s, k); } // a toss keeps the hand for its first frames: the tub lights now, the hand follows
      else for (let i = 0; i < 4; i++) puff(s, i % 2 ? PAN : POT, 0.075);
    }
  },

  draw(s, ctx, w, h) {
    const c = ctx, { hue } = s.pal, k = Math.min(h, w / W0), dish = dishAt(s), skin = SKINS[Math.floor(hash(s.seedN, 7) * SKINS.length)];
    const steel = (l, a = 1) => hsla(hue, 9, l + (s.pal.light - 53) * 0.3, a);
    c.save(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.lineCap = 'round'; c.lineJoin = 'round';
    c.fillStyle = steel(40); c.fillRect(0, 0, w, h);
    c.translate((w - W0 * k) / 2, (h - k) / 2); c.scale(k, k);
    c.fillStyle = steel(45); for (let i = 0; i < 14; i++) c.fillRect(hash(i, 11) * 0.8, 0.2 + hash(i, 12) * 0.8, 0.5 + hash(i, 13), 0.003); // the brushed steel

    // the pass: a shelf under the heat lamp, the ticket rail, the bell, the plate
    c.fillStyle = steel(56); c.fillRect(0, 0, W0, 0.195); c.fillStyle = steel(24); c.fillRect(0, 0.195, W0, 0.012);
    const drop = s.slide; // a boundary: 1 on the bar line, gone in a second
    for (let n = 5; n >= 0; n--) { // the last six tickets, the newest on the right: it drops in, the others shuffle along
      const i = s.section - n; if (i < 0) continue;
      at(c, 0.67 - n * 0.115 + (n ? 0.115 * drop : 0), 0.03 - (n ? 0 : 0.17 * drop), (hash(s.seedN, i + 20) - 0.5) * 0.14, 1, () => {
        c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(-0.04, 0.006, 0.09, 0.13); c.fillStyle = '#f5f1e4'; c.fillRect(-0.045, 0, 0.09, 0.13);
        c.fillStyle = hsla(dishAt(s, i).hue, 75, 45); c.fillRect(-0.034, 0.03, 0.068, 0.014);
        c.fillStyle = '#9d988c'; for (let j = 0; j < 4; j++) c.fillRect(-0.034, 0.056 + j * 0.017, 0.03 + 0.038 * hash(i, j), 0.006);
      });
    }
    c.fillStyle = steel(72); c.fillRect(0.03, 0.02, 0.73, 0.02); c.fillStyle = steel(30); c.fillRect(0.03, 0.04, 0.73, 0.005);
    c.fillStyle = '#8f6d1f'; disc(c, 1.62, PLY, 0.055); c.fillStyle = hsla(44, 70, 50 + 30 * drop); disc(c, 1.62, PLY, 0.045); c.fillStyle = '#f4e3a8'; disc(c, 1.61, PLY - 0.012, 0.014); c.fillStyle = '#5a4312'; disc(c, 1.62, PLY, 0.008);
    if (drop > 0.05) { c.strokeStyle = hsla(44, 90, 75, drop); c.lineWidth = 0.007; for (const m of [1, 1.6]) { c.beginPath(); c.arc(1.62, PLY, (0.06 + 0.06 * (1 - drop)) * m, 0, TAU); c.stroke(); } }
    if (drop > 0.02 && s.section > 0) plate(c, PLX + 0.8 * (1 - drop), dishAt(s, s.section - 1), 1, 1); // the finished one leaves along the pass
    c.globalAlpha = 1 - drop; plate(c, PLX - 0.3 * drop, dish, s.prog, s.wind); c.globalAlpha = 1;

    // the stove: the grates, the flames the bass sets, the pot, the knobs
    c.fillStyle = '#1b1d20'; c.fillRect(0, 0.207, 0.7, 0.8); c.fillStyle = '#2a2d31'; c.fillRect(0, 0.9, 0.7, 0.1);
    c.strokeStyle = '#3d4147'; c.lineWidth = 0.014;
    for (const b of [POT, PAN]) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785; c.moveTo(b.x + Math.cos(a) * 0.03, b.y + Math.sin(a) * 0.03); c.lineTo(b.x + Math.cos(a) * (b.r + 0.045), b.y + Math.sin(a) * (b.r + 0.045)); } c.stroke(); c.beginPath(); c.arc(b.x, b.y, b.r + 0.045, 0, TAU); c.stroke(); }
    for (const [col, reach] of [[hsla(218, 95, 58), 1], [hsla(190, 100, 80), 0.55]]) {
      c.fillStyle = col;
      for (const b of [POT, PAN]) {
        c.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = b.r + reach * (0.085 * s.flame - 0.006) * (0.75 + 0.25 * Math.sin(s.t * 23 + i * 2.4)); c.moveTo(b.x + Math.cos(a - 0.15) * b.r * 0.9, b.y + Math.sin(a - 0.15) * b.r * 0.9); c.lineTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r); c.lineTo(b.x + Math.cos(a + 0.15) * b.r * 0.9, b.y + Math.sin(a + 0.15) * b.r * 0.9); }
        c.fill();
      }
    }
    for (let i = 0; i < 3; i++) { const x = 0.1 + i * 0.17, a = i === 1 ? 0.6 : 0.6 + 3 * s.flame; c.fillStyle = '#0f1012'; disc(c, x, 0.95, 0.032); c.strokeStyle = '#d8dadd'; c.lineWidth = 0.008; c.beginPath(); c.moveTo(x, 0.95); c.lineTo(x + Math.cos(a) * 0.026, 0.95 + Math.sin(a) * 0.026); c.stroke(); } // the knobs turn with the flame
    c.fillStyle = '#8d9399'; c.fillRect(POT.x - POT.r - 0.035, POT.y - 0.025, 2 * POT.r + 0.07, 0.05); disc(c, POT.x, POT.y, POT.r);
    c.fillStyle = hsla(dish.hue, 70, 36); disc(c, POT.x, POT.y, POT.r * 0.88);
    c.fillStyle = hsla(dish.hue, 75, 52); for (let j = 0; j < 7; j++) disc(c, POT.x + (hash(j, 14) - 0.5) * 0.15, POT.y + (hash(j, 15) - 0.5) * 0.15, 0.006 + 0.012 * Math.max(0, Math.sin(s.t * 3 + j * 1.7)));
    // the pan: pulled back along its handle on a toss
    const px = PAN.x + HC * 0.04 * s.jerk, py = PAN.y + HS * 0.04 * s.jerk;
    c.strokeStyle = '#17181a'; c.lineWidth = 0.034; c.beginPath(); c.moveTo(px + HC * PAN.r, py + HS * PAN.r); c.lineTo(px + HC * 0.35, py + HS * 0.35); c.stroke();
    c.strokeStyle = '#4a4e55'; c.lineWidth = 0.01; c.beginPath(); c.moveTo(px + HC * 0.17, py + HS * 0.17); c.lineTo(px + HC * 0.33, py + HS * 0.33); c.stroke();
    c.fillStyle = '#4a4e55'; disc(c, px, py, PAN.r); c.fillStyle = '#1d1f22'; disc(c, px, py, PAN.r * 0.91); c.fillStyle = hsla(dish.hue, 55, 24); disc(c, px, py, PAN.r * 0.8);

    // the tubs: the dish's five ingredients; the one the lead took from lights
    for (let i = 0; i < 5; i++) {
      const x = 0.4 + i * 0.14, lit = s.tub[i];
      c.fillStyle = steel(72 + 20 * lit); c.fillRect(x + 0.005, 0.215, 0.13, 0.185); c.fillStyle = '#3c4046'; c.fillRect(x + 0.015, 0.225, 0.11, 0.165);
      for (let r = 0; r < 3; r++) at(c, x + 0.021 - 0.004 * lit, 0.262 + r * 0.046, 0, 0.27 * (1 + 0.12 * lit), INGS[dish.ings[i]].whole);
      if (lit > 0.05) { c.strokeStyle = hsla(48, 100, 70, lit); c.lineWidth = 0.008; c.strokeRect(x + 0.005, 0.215, 0.13, 0.185); }
    }
    // beside them: the stack of plates, the bottles, the salt
    for (let i = 0; i < 3; i++) { c.fillStyle = i < 2 ? '#d9d5ca' : '#f6f3ec'; disc(c, 1.27 + 0.006 * i, 0.315 - 0.006 * i, 0.085); } c.strokeStyle = '#cdc8ba'; c.lineWidth = 0.004; c.beginPath(); c.arc(1.282, 0.303, 0.064, 0, TAU); c.stroke();
    for (const [x, y, col] of [[1.43, 0.265, '#d8b21c'], [1.43, 0.36, '#c6321f'], [1.72, 0.27, '#3b6b33']]) { c.fillStyle = col; disc(c, x, y, 0.033); c.fillStyle = '#f1eee6'; disc(c, x, y, 0.013); }
    c.fillStyle = '#5b4632'; disc(c, 1.57, 0.315, 0.06); c.fillStyle = '#fbfaf6'; disc(c, 1.57, 0.315, 0.048); c.fillStyle = '#2a2420'; disc(c, 1.72, 0.365, 0.03); c.fillStyle = '#8a8f96'; disc(c, 1.72, 0.365, 0.012);

    // the board, the towel, the prep bowl
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.roundRect(0.748, 0.45, 0.78, 0.46, 0.03); c.fill();
    c.fillStyle = '#c99a5b'; c.beginPath(); c.roundRect(0.74, 0.44, 0.78, 0.46, 0.03); c.fill();
    c.fillStyle = '#b98a4c'; for (let i = 0; i < 9; i++) c.fillRect(0.76 + hash(i, 16) * 0.3, 0.46 + i * 0.048, 0.25 + 0.4 * hash(i, 17), 0.004);
    c.strokeStyle = '#a97a40'; c.lineWidth = 0.006; c.beginPath(); c.roundRect(0.765, 0.465, 0.73, 0.41, 0.02); c.stroke();
    at(c, 1.65, 0.88, -0.12, 1, () => { c.fillStyle = '#f1eee6'; c.fillRect(-0.1, -0.065, 0.2, 0.13); c.fillStyle = hsla(hue, 60, 45); c.fillRect(-0.1, -0.04, 0.2, 0.012); c.fillRect(-0.1, 0.028, 0.2, 0.012); });
    c.fillStyle = '#7c8289'; disc(c, BOWL[0], BOWL[1], 0.105); c.fillStyle = '#c5cacf'; disc(c, BOWL[0], BOWL[1], 0.095); c.fillStyle = '#a2a8ae'; disc(c, BOWL[0], BOWL[1], 0.075);
    for (let j = 0; j < 6; j++) at(c, BOWL[0] + (hash(j, 18) - 0.5) * 0.1, BOWL[1] + (hash(j, 19) - 0.5) * 0.1, j * 2, 0.8, INGS[dish.ings[j % 5]].slice);

    // the food under the knife: fed up to the blade, clipped where it has been cut; then the pile
    const it = s.item, len = FULL * it.len;
    c.save(); c.translate(KX + SL * (1 - it.feed) - len - 0.3 * it.enter, BY); c.globalAlpha = (1 - it.enter) * (s.carry ? 1 - s.carry.u ** 2 : 1); // what the hand is bringing takes its place
    c.beginPath(); c.rect(-0.08, -0.12, len + 0.08, 0.24); c.clip(); INGS[it.ing].whole(c); c.restore();
    for (const p of s.pile) at(c, p.x, p.y, p.rot, 1, INGS[p.ing].slice);

    // what is in the pan: on the steel, or in the air over its own shadows, turning over
    const u = clamp(s.toss / AIR), air = u < 1 ? Math.sin(Math.PI * (0.12 + 0.88 * u)) : 0, side = (s.tosses + (u > 0.5 ? 1 : 0)) % 2;
    for (let j = 0; j < 12; j++) {
      const spot = (n) => { const r = 0.105 * Math.sqrt(hash(n * 16 + j, 21)), a = TAU * hash(n * 16 + j, 22); return [Math.cos(a) * r, Math.sin(a) * r]; };
      const a = spot(s.tosses - 1), b = spot(s.tosses), x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u);
      if (air > 0) { c.fillStyle = 'rgba(0,0,0,.35)'; disc(c, px + x, py + y, 0.024); }
      c.save(); c.translate(px + x * (1 + 0.55 * air), py + y * (1 + 0.55 * air) - 0.05 * air); c.rotate(j * 1.3 + u * 2.5); const sc = 0.72 * (1 + 0.8 * air); c.scale(sc, sc * Math.max(0.15, Math.abs(Math.cos(Math.PI * u))));
      INGS[dish.ings[j % 5]].slice(c); if (side) { c.fillStyle = 'rgba(70,34,8,.5)'; disc(c, 0, 0, 0.04); } // the seared side
      c.restore();
    }
    if (s.toss > AIR && s.toss < AIR + 0.2) { c.strokeStyle = hsla(40, 80, 85, 1 - (s.toss - AIR) / 0.2); c.lineWidth = 0.006; c.beginPath(); c.arc(px, py, PAN.r * (0.5 + 2 * (s.toss - AIR)), 0, TAU); c.stroke(); } // they land: a sizzle

    // the salt: thrown from the left hand's fingertips, it bursts on the pan
    const off = s.off, lx = s.L.x - 0.08 * off + (s.grip > 0 ? HC * 0.04 * s.jerk : 0), ly = s.L.y + 0.5 * off + (s.grip > 0 ? HS * 0.04 * s.jerk : 0), tipX = lx + Math.cos(s.L.a) * 0.15, tipY = ly + Math.sin(s.L.a) * 0.15;
    for (const g of s.salt) {
      if (g.life < 0.05) continue;
      const x = PAN.x + (hash(g.n, 23) - 0.5) * 0.15, y = PAN.y + (hash(g.n, 24) - 0.5) * 0.15, age = 1 - g.life;
      c.fillStyle = hsla(0, 0, 100, g.life);
      for (let i = 0; i < 12; i++) { const a = i * 0.524 + g.n, r = 0.012 + (0.05 + 0.03 * hash(i, g.n)) * age; c.fillRect(x + Math.cos(a) * r - 0.004, y + Math.sin(a) * r - 0.004, 0.008, 0.008); }
      if (g.life > 0.55) { disc(c, x, y, 0.03 * g.life); for (let i = 1; i < 7; i++) c.fillRect(lerp(tipX, x, i / 7) - 0.003, lerp(tipY, y, i / 7) - 0.003, 0.006, 0.006); }
    }

    // the knife and the hand on it: rocked up about its tip at rest, straight down the blade's line on a kick
    const up = (1 - clamp(s.chop * 1.8)) * (1 - off), th = 0.4 * up, wide = 0.016 + 0.034 * up;
    const rx = KX + 0.012 * Math.cos(th) + 0.365 * Math.sin(th) + 0.1 * off, ry = 0.47 - 0.012 * Math.sin(th) + 0.365 * Math.cos(th) + 0.5 * off;
    const blade = () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(wide, 0.05, wide, 0.14); c.lineTo(wide, 0.265); c.lineTo(0, 0.265); c.fill(); };
    const handle = () => { c.beginPath(); c.roundRect(-0.014, 0.26, 0.03, 0.125, 0.01); c.fill(); };
    c.fillStyle = 'rgba(0,0,0,.28)'; at(c, KX + 0.03 * up, 0.47 + 0.035 * up, -th, 1, () => { blade(); handle(); });
    arm(c, rx, ry, 1.45 + 0.1 * off, 1.7, skin);
    at(c, KX, 0.47, -th, 1, () => {
      c.fillStyle = '#e4eaee'; blade();
      c.fillStyle = '#9aa4ab'; c.fillRect(-0.004, 0.01, 0.006, 0.255); // the spine
      c.fillStyle = '#2a2622'; handle(); c.fillStyle = '#b9bec4'; disc(c, 0.001, 0.29, 0.005); disc(c, 0.001, 0.35, 0.005);
    });
    if (s.chop > 0.3) { c.fillStyle = hsla(50, 100, 95, s.chop); c.fillRect(KX - 0.006, BY - 0.1, 0.012, 0.2); c.fillRect(KX - 0.05, BY - 0.085, 0.1, 0.006); c.fillRect(KX - 0.05, BY + 0.08, 0.1, 0.006); } // the cut
    at(c, rx, ry, -Math.PI / 2 - 0.25 - th, 1, () => hand(c, 0, -1, skin));

    // the left arm, what it carries, its hand
    arm(c, lx, ly, 0.72 - 0.1 * off, 1.7, skin);
    if (s.carry) at(c, tipX, tipY, 0, lerp(0.6, 1, s.carry.u), () => { c.translate(-FULL / 2, 0); INGS[s.carry.ing].whole(c); });
    at(c, lx, ly, s.L.a, 1, () => hand(c, clamp(s.L.open + 0.6 * s.flick), 1, skin));

    // the steam, over everything
    for (const p of s.steam) {
      const age = 1 - p.life, a = 0.15 * p.life * clamp(age * 8); if (a < 0.02) continue;
      const x = p.x + age * (0.1 + 0.12 * hash(p.n, 25)), y = p.y - age * (0.12 + 0.12 * hash(p.n, 26)), r = p.r * (1 + 2 * age);
      c.fillStyle = hsla(0, 0, 100, a); disc(c, x, y, r); disc(c, x + r * 0.2, y - r * 0.15, r * 0.6);
    }
    c.restore();
  },
};
