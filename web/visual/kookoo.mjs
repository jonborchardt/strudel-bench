// kookoo: a carved cuckoo clock on a papered wall, built as a lighthouse station, and the song runs its works. The
// clock is vector art: every carved shape is SVG path data walked onto the canvas, in a 1000-unit-high sheet centred
// on x = 0. The tower in the middle is the lighthouse: its lamp turns once every four bars and throws its beam along
// the wall, the dial keeps the song's time (it is the hour before six: the long hand goes once round over the song's
// whole length, the short hand from five to six, and the wall takes the dawn with it; a thin red hand ticks a beat at a
// time round the bar), the pendulum swings a beat a side, one weight sinks and one
// rises. On the left is the keeper's house, with a door. On the right is the market hall: a fish stall and a grocer's
// under striped awnings, the fishwife ducked behind her counter, the grocer somewhere in the back. Along the front of the shelf runs a track with a
// boy on a cart; under it a steam drifter tows its dinghy over carved waves from one boathouse to the other; under
// that hang eight bells, each with a wooden hammer.
// Each part of the song is given one mechanism and works it on every onset, large, every time:
//   bells   a hammer strikes the bell of the note's pitch (a chord is several hammers), the bell swings and glows
//   keeper  his door opens and he stays out for as long as the note sounds; each note he hops and lifts the lantern to its pitch,
//           and his chimney puffs
//   cart    the boy rides a length along the track (and back from the buffers), hopping, his fish held up to the pitch
//   sailor  the fishwife stands up behind her stall for as long as the note sounds, the fish lifted to the pitch
//   grocer  he walks his stall with his handbell: in through the doorway in the back wall on the right, along the counter
//           and out through the doorway on the left, ringing on each note, then as long again out of sight going round the back; when no part takes him he makes the walk every other bar
//   gull    the little door over the dial opens, the gull (this clock's cuckoo) comes out and calls on every note
//   boat    the drifter steams a length on and puffs, and the carved sea heaves under it
//   sea     the waves heave and the pendulum is pushed wider
//   tick    the brass escapement wheel in the tower's porthole turns a tooth
//   lamp    the lamp and every window light; flare: the lamp flashes the whole wall
// A part with a slot takes that slot's mechanism (kick: boat, snare: gull, hats: tick, bass: sea, line: keeper,
// counter: sailor, pad: lamp, fx: flare); the parts left as grain (every raw part) take bells, keeper, cart, sailor,
// boat, gull, grocer in the order the song casts them. The house's windows and the market's lanterns stay lit a
// while after their people have played. A boundary flashes the lamp, a riser spins it up, a dropout puts it out.
// A cat sits on the keeper's windowsill: its tail keeps the pendulum's time and it looks up when the gull calls.
// Who is in front: a character is drawn over an open door and behind a closed one, and the stall keepers behind
// their counters always.
// What never moves (the paper, the carved case) is painted once into a layer and blitted; that is a picture derived
// from the size and the hour, never state. Deterministic: randomness only from the state's own seeded generator.
import { clamp, lerp, decay, ease, hsla, seed, rand, paletteOf, DEFAULT_SLOT } from './kit.mjs';

const TAU = Math.PI * 2;
const GRAIN = ['bells', 'keeper', 'cart', 'sailor', 'boat', 'gull', 'grocer'];
const SLOT_MECH = { ground: 'sea', line: 'keeper', counter: 'sailor', field: 'lamp', transition: 'flare', grain: 'bells' };
const ROLE_MECH = { pulse: 'boat', impact: 'gull', grain: 'tick' };
const BELLS = [-690, -530, -370, -210, 210, 370, 530, 690].map((x, i) => ({ x, k: 1.3 - i * 0.07 })); // low and large on the left
const LOW = 40, SPAN = 36; // the pitches the eight bells share out (midi)

// painted and bare woods, as [hue, saturation, lightness]
const WALNUT = [22, 42, 20], OAK = [28, 45, 33], LINDEN = [34, 48, 54], CREAM = [42, 38, 78], RED = [6, 56, 38], NAVY = [215, 35, 24], BRASS = [44, 62, 50], YELLOW = [46, 85, 55], GREEN = [140, 32, 30], DARKOAK = [26, 40, 17];
const col = ([H, S, L], dl = 0, a = 1) => hsla(H, S, L + dl, a);
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// An absolute M/L/Q/C/Z path walked onto the context, parsed once: the clock is a few hundred of these a frame.
const PARSED = new Map(), ARGS = { M: 2, L: 2, Q: 4, C: 6, Z: 0 };
function tracePath(ctx, d) {
  let ops = PARSED.get(d);
  if (!ops) { // ponytail: the cache has no bound, so every path string here must be a constant, never built per frame
    ops = []; const tok = d.match(/[MLQCZ]|-?[\d.]+/g); let cmd = 'M';
    for (let i = 0; i < tok.length;) { if (ARGS[tok[i]] !== undefined) cmd = tok[i++]; const a = tok.slice(i, i + ARGS[cmd]).map(Number); i += ARGS[cmd]; ops.push([cmd, a]); if (cmd === 'M') cmd = 'L'; }
    PARSED.set(d, ops);
  }
  for (const [c, a] of ops) { if (c === 'M') ctx.moveTo(a[0], a[1]); else if (c === 'L') ctx.lineTo(a[0], a[1]); else if (c === 'Q') ctx.quadraticCurveTo(a[0], a[1], a[2], a[3]); else if (c === 'C') ctx.bezierCurveTo(a[0], a[1], a[2], a[3], a[4], a[5]); else ctx.closePath(); }
}

/** An SVG path, filled (a tone gets a top-lit gradient between y0 and y1) and outlined like a carved edge. */
function carve(ctx, d, tone, y0 = 0, y1 = 0, edge = true) {
  ctx.beginPath(); tracePath(ctx, d);
  if (typeof tone === 'string') ctx.fillStyle = tone;
  else { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, col(tone, 8)); g.addColorStop(0.5, col(tone)); g.addColorStop(1, col(tone, -10)); ctx.fillStyle = g; }
  ctx.fill();
  if (edge) { ctx.strokeStyle = typeof tone === 'string' ? 'rgba(0 0 0 / .55)' : col(tone, -22); ctx.lineWidth = 2; ctx.stroke(); }
}
/** A sawn board: lit along its upper (or left) edge, grain running the long way, a dark joint round it. */
function board(ctx, x, y, w, h, tone, id = 0) {
  const flat = w >= h, g = flat ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, col(tone, 7)); g.addColorStop(0.5, col(tone)); g.addColorStop(1, col(tone, -9));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = col(tone, -13, 0.55); ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0, n = Math.max(2, Math.round((flat ? h : w) / 9)); i < n; i++) {
    const o = (i + hash(id * 13 + i)) / n, wob = (hash(id * 7 + i * 3) - 0.5) * 7;
    if (flat) { const yy = y + o * h; ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + w / 2, yy + wob, x + w, yy); } else { const xx = x + o * w; ctx.moveTo(xx, y); ctx.quadraticCurveTo(xx + wob, y + h / 2, xx, y + h); }
  }
  ctx.stroke();
  ctx.strokeStyle = col(tone, -24); ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
}
const disc = (ctx, x, y, r, fill, line = null, lw = 2) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(); } };
const glow = (ctx, x, y, r, rgb, a) => { if (a <= 0.01) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb} / ${clamp(a)})`); g.addColorStop(1, `rgba(${rgb} / 0)`); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.globalCompositeOperation = 'source-over'; };
const brass = (ctx, x0, x1) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, col(BRASS, -18)); g.addColorStop(0.35, col(BRASS, 26)); g.addColorStop(0.6, col(BRASS)); g.addColorStop(1, col(BRASS, -24)); return g; };

// the wallpaper's cell, 170 x 230 round its own centre: the ogee's two sides, a scallop shell and its ribs
const OGEE = 'M 0 -115 C 40 -80 85 -50 85 0 C 85 50 40 80 0 115 M 0 -115 C -40 -80 -85 -50 -85 0 C -85 50 -40 80 0 115';
const SHELL = 'M 0 34 L -10 28 C -44 16 -44 -30 -22 -36 C -14 -44 -6 -40 0 -44 C 6 -40 14 -44 22 -36 C 44 -30 44 16 10 28 Z';
const SHELL_RIBS = 'M 0 30 L 0 -40 M -3 30 L -17 -34 M 3 30 L 17 -34 M -6 29 L -32 -16 M 6 29 L 32 -16';
// A picture of what does not move, painted once per size and key and blitted after; with no OffscreenCanvas (Node) it is painted straight on.
const LAYERS = new Map();
function layer(ctx, name, key, w, h, paint) {
  if (typeof OffscreenCanvas === 'undefined') { paint(ctx); return; }
  const id = name + ':' + w + 'x' + h; let L = LAYERS.get(id);
  if (!L || L.key !== key) {
    if (!L && LAYERS.size > 8) LAYERS.clear(); // a resized stage leaves sizes behind
    const cv = L?.cv ?? new OffscreenCanvas(w, h); cv.width = w; cv.height = h; // setting the size clears it
    const c = cv.getContext('2d'); c.lineJoin = 'round'; c.lineCap = 'round'; c.translate(w / 2, 0); c.scale(h / 1000, h / 1000); paint(c);
    LAYERS.set(id, L = { key, cv });
  }
  ctx.drawImage(L.cv, -w / 2 / (h / 1000), 0, w / (h / 1000), 1000);
}

const DOOR = 'M 380 640 L 380 540 Q 380 482 435 482 Q 490 482 490 540 L 490 640 Z'; // a house door, in the right wing's coordinates
const GULLDOOR = 'M -26 330 L -26 296 Q -26 272 0 272 Q 26 272 26 296 L 26 330 Z';

// the turned wooden people: feet at (0, 0), about 140 tall; `f.arm` 0..1 lifts what they carry, `f.nod` is the hop on a note
const PEOPLE = {
  keeper: { coat: NAVY, boots: '#1d1a18', legs: NAVY, hat: 'M -18 -120 Q -17 -138 0 -138 Q 17 -138 18 -120 Z', brim: 'M -20 -121 L 25 -121 L 27 -116 L -20 -116 Z', hatTone: NAVY, brimTone: '#15161c' },
  sailor: { coat: YELLOW, boots: '#7a2a22', hat: 'M -21 -121 Q -19 -141 0 -141 Q 19 -141 21 -121 Z', brim: 'M -30 -113 Q 0 -128 26 -121 L 28 -116 Q 0 -122 -30 -109 Z', hatTone: YELLOW, brimTone: YELLOW },
  grocer: { coat: GREEN, boots: '#1d1a18', legs: [30, 20, 26], hat: 'M -19 -122 Q -16 -135 2 -135 Q 18 -134 20 -122 Z', brim: 'M 8 -124 L 29 -121 L 28 -117 L 8 -119 Z', hatTone: [28, 30, 30], brimTone: [28, 30, 24] },
  boy: { coat: RED, boots: '#1d1a18', legs: NAVY, hat: 'M -17 -120 Q -15 -139 0 -139 Q 15 -139 17 -120 Z', brim: 'M -18 -124 L 18 -124 L 18 -117 L -18 -117 Z', hatTone: [200, 50, 40], brimTone: CREAM },
};
const SKIN = [28, 55, 70];
function person(ctx, kind, f) {
  const P = PEOPLE[kind], long = kind === 'sailor';
  ctx.save(); ctx.translate(0, -12 * f.nod); ctx.rotate(0.07 * f.nod * (kind === 'keeper' ? 1 : -1));
  carve(ctx, 'M -21 0 L -21 -14 Q -12 -18 -3 -14 L -3 0 Z', P.boots); carve(ctx, 'M 3 0 L 3 -14 Q 12 -18 21 -14 L 21 0 Z', P.boots);
  if (!long) { carve(ctx, 'M -19 -12 L -17 -44 L -2 -44 L -3 -12 Z', P.legs, -44, -12); carve(ctx, 'M 3 -12 L 2 -44 L 17 -44 L 19 -12 Z', P.legs, -44, -12); }
  carve(ctx, long ? 'M -34 -16 L -22 -92 Q 0 -103 22 -92 L 34 -16 Z' : 'M -28 -38 L -23 -92 Q 0 -104 23 -92 L 28 -38 Z', P.coat, -100, -20);
  if (kind === 'grocer') carve(ctx, 'M -14 -84 L 14 -84 L 19 -34 L -19 -34 Z', CREAM, -84, -34); // his apron
  else for (const y of [-84, -68, -52]) disc(ctx, 0, y, 3.2, col(BRASS, 14), col(BRASS, -25), 1);
  carve(ctx, 'M -24 -90 Q -34 -86 -33 -52 Q -28 -46 -23 -52 Z', P.coat, -90, -50); disc(ctx, -28, -48, 6, col(SKIN), col(SKIN, -30), 1.5); // the arm that hangs
  disc(ctx, 0, -112, 17, col(SKIN), col(SKIN, -30)); // the head, a turned ball
  disc(ctx, -9, -107, 4, 'rgba(200 60 50 / .55)'); disc(ctx, 9, -107, 4, 'rgba(200 60 50 / .55)');
  disc(ctx, -6, -114, 2, '#1c1410'); disc(ctx, 6, -114, 2, '#1c1410'); disc(ctx, 0, -109, 2.6, col(SKIN, -12));
  if (kind === 'keeper') carve(ctx, 'M -16 -108 Q -17 -88 0 -83 Q 17 -88 16 -108 Q 8 -99 0 -101 Q -8 -99 -16 -108 Z', '#efe9dc');
  else if (kind === 'grocer') carve(ctx, 'M -12 -104 Q -6 -109 0 -105 Q 6 -109 12 -104 Q 6 -99 0 -102 Q -6 -99 -12 -104 Z', '#4a2c16');
  else if (kind === 'sailor') { disc(ctx, -17, -100, 6, '#7a4a22', '#4a2a10', 1.5); disc(ctx, 17, -100, 6, '#7a4a22', '#4a2a10', 1.5); }
  carve(ctx, P.hat, P.hatTone, -140, -118); carve(ctx, P.brim, P.brimTone, -124, -110);
  if (kind === 'keeper') disc(ctx, 0, -128, 3.5, col(BRASS, 16), col(BRASS, -25), 1);
  if (kind === 'boy') disc(ctx, 0, -142, 6, col(CREAM), col(CREAM, -30), 1.5); // the bobble
  // the working arm: down at 0, out and up at 1; what it carries hangs plumb from the hand
  const a = lerp(0.35, 2.5, f.arm), sx = 23, sy = -88, hx = sx + Math.sin(a) * 42, hy = sy + Math.cos(a) * 42;
  ctx.strokeStyle = col(P.coat, -22); ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = col(P.coat); ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
  disc(ctx, hx, hy, 6.5, col(SKIN), col(SKIN, -30), 1.5);
  ctx.save(); ctx.translate(hx, hy);
  ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 12); ctx.stroke();
  if (kind === 'keeper') { // the lantern
    carve(ctx, 'M -9 14 L 9 14 L 7 38 L -7 38 Z', 'rgba(255 214 120 / .9)');
    carve(ctx, 'M -11 14 L 0 7 L 11 14 Z', col(BRASS, -10)); carve(ctx, 'M -10 38 L 10 38 L 10 42 L -10 42 Z', col(BRASS, -10));
    glow(ctx, 0, 26, 30 + 50 * f.out, '255 200 110', 0.35 + 0.5 * f.nod);
  } else if (kind === 'grocer') { ctx.rotate(0.5 * f.nod * Math.sin(f.nod * 14)); ctx.beginPath(); tracePath(ctx, 'M -3 10 L 3 10 L 4 18 Q 13 28 13 38 L -13 38 Q -13 28 -4 18 Z'); ctx.fillStyle = brass(ctx, -13, 13); ctx.fill(); ctx.strokeStyle = col(BRASS, -30); ctx.lineWidth = 1.5; ctx.stroke(); disc(ctx, 0, 41, 3.5, '#2a2420'); } // the handbell, shaken
  else carve(ctx, 'M 0 12 Q 12 24 3 44 L 11 56 L -11 56 L -3 44 Q -12 24 0 12 Z', [200, 18, 70], 12, 56); // the catch
  ctx.restore();
  ctx.restore();
}

function paper(ctx, hue, dawn, W2) {
  const g = ctx.createLinearGradient(0, 0, 0, 1000); g.addColorStop(0, hsla(hue, 30, 8 + 9 * dawn)); g.addColorStop(1, hsla(hue, 26, 13 + 7 * dawn));
  ctx.fillStyle = g; ctx.fillRect(-W2, 0, 2 * W2, 1000);
  // a half-drop ogee lattice with a shell in every lens, an old seaside parlour's, coming up out of the dark with the morning
  const CW = 170, CH = 230, ink = hsla(hue - 30, 30, 30 + 14 * dawn, 0.5), pale = hsla(hue - 36, 34, 44 + 16 * dawn, 0.45);
  for (let c = -Math.ceil(W2 / CW) - 1; c <= Math.ceil(W2 / CW); c++) for (let r = -1; r < 5; r++) {
    ctx.save(); ctx.translate(c * CW, r * CH + (c & 1 ? CH / 2 : 0));
    ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.beginPath(); tracePath(ctx, OGEE); ctx.stroke();
    ctx.fillStyle = pale; ctx.beginPath(); tracePath(ctx, SHELL); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath(); tracePath(ctx, SHELL_RIBS); ctx.stroke();
    ctx.restore();
  }
  const d = ctx.createLinearGradient(W2, 0, -W2 * 0.4, 800); d.addColorStop(0, `rgba(255 150 90 / ${0.42 * dawn})`); d.addColorStop(1, 'rgba(255 150 90 / 0)'); // morning comes in from the right
  ctx.fillStyle = d; ctx.fillRect(-W2, 0, 2 * W2, 1000);
  ctx.fillStyle = 'rgba(0 0 0 / .32)'; // the clock's shadow on the paper
  ctx.save(); ctx.translate(22, 28);
  ctx.beginPath(); tracePath(ctx, 'M -800 640 L -800 752 L 800 752 L 800 640 L 782 452 L 435 300 L 110 440 L 78 262 L 60 175 L 0 120 L -60 175 L -78 262 L -110 440 L -435 300 L -782 452 Z'); ctx.fill();
  ctx.restore();
}
function beam(ctx, s) { // it sweeps one side of the wall, swings through the room (the lamp flashes at us), then the other
  const c = Math.cos(s.beam), len = 1700 * Math.abs(c), dir = c < 0 ? -1 : 1, on = s.lamp.on + s.lamp.flare;
  if (len < 30 || on < 0.03) return;
  const b = ctx.createLinearGradient(0, 0, dir * len, 0); b.addColorStop(0, `rgba(255 232 160 / ${clamp(0.42 * on)})`); b.addColorStop(1, 'rgba(255 232 160 / 0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(0, 196); ctx.lineTo(dir * len, 190 - 0.2 * len); ctx.lineTo(dir * len, 236 + 0.24 * len); ctx.lineTo(0, 228); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
}

function hanging(ctx, s) {
  // the weights on their chains: one sinks through the night, the other rises
  for (const side of [-1, 1]) {
    const x = side * 108, y = side < 0 ? lerp(775, 815, s.progress) : lerp(815, 775, s.progress);
    ctx.strokeStyle = col(BRASS, -14); ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.moveTo(x, 748); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(x, y); ctx.scale(0.8, 0.8);
    if (side < 0) { // an iron anchor
      ctx.strokeStyle = '#6f7780'; ctx.lineWidth = 7; ctx.beginPath(); tracePath(ctx, 'M 0 6 L 0 70 M -16 22 L 16 22 M -28 46 Q -24 72 0 72 Q 24 72 28 46'); ctx.stroke(); disc(ctx, 0, 0, 7, 'rgba(0 0 0 / 0)', '#6f7780', 5);
      carve(ctx, 'M -36 50 L -24 38 L -22 54 Z', '#6f7780'); carve(ctx, 'M 36 50 L 24 38 L 22 54 Z', '#6f7780');
    } else { carve(ctx, 'M -8 0 L 8 0 L 22 58 Q 0 74 -22 58 Z', RED, 0, 70); carve(ctx, 'M -13 22 L 13 22 L 17 40 L -17 40 Z', CREAM, 22, 40); disc(ctx, 0, -5, 6, col(BRASS), col(BRASS, -25)); } // a buoy
    ctx.restore();
  }
  // the pendulum: a beat a side
  ctx.save(); ctx.translate(0, 740); ctx.rotate(s.pend);
  board(ctx, -5, 0, 10, 170, LINDEN, 91);
  disc(ctx, 0, 190, 40, brass(ctx, -40, 40), col(BRASS, -28), 3); disc(ctx, 0, 190, 30, 'rgba(0 0 0 / 0)', col(BRASS, -20), 2);
  carve(ctx, 'M 0 164 L 6 184 L 26 190 L 6 196 L 0 216 L -6 196 L -26 190 L -6 184 Z', col(BRASS, -14)); // a compass rose
  ctx.restore();
  // the bells and their hammers
  for (let i = 0; i < BELLS.length; i++) {
    const { x, k } = BELLS[i], b = s.bells[i], side = x < 0 ? 1 : -1; // the hammer stands on the inner side
    ctx.save(); ctx.translate(x, 752);
    ctx.strokeStyle = col(WALNUT, -6); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 14); ctx.stroke();
    ctx.save(); ctx.translate(0, 12); ctx.rotate(0.3 * b.amp * Math.sin(b.ph)); ctx.scale(k, k);
    disc(ctx, 0, 66, 6, '#2a2420'); // the clapper
    ctx.beginPath(); tracePath(ctx, 'M -27 62 Q -30 52 -21 42 Q -17 12 0 8 Q 17 12 21 42 Q 30 52 27 62 Z'); ctx.fillStyle = brass(ctx, -28, 28); ctx.fill(); ctx.strokeStyle = col(BRASS, -30); ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = col(BRASS, -22, 0.8); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-22, 50); ctx.quadraticCurveTo(0, 56, 22, 50); ctx.stroke();
    glow(ctx, 0, 40, 60, '255 220 130', 0.7 * b.hot);
    ctx.restore();
    ctx.save(); ctx.translate(side * 62 * k, 4); ctx.rotate(-side * lerp(0.12, 0.92, b.ham)); // at rest it hangs clear; a strike throws the head against the bell
    board(ctx, -3.5, 0, 7, 52 * k, LINDEN, 40 + i); board(ctx, -13, 52 * k - 4, 26, 18, OAK, 60 + i);
    ctx.restore(); disc(ctx, side * 62 * k, 4, 5, col(BRASS), col(BRASS, -25), 1.5);
    ctx.restore();
  }
}

function roof(ctx, id) { // a gable end boarded upright, its porthole's ring, the carved barge boards and the finial; in the right wing's coordinates
  ctx.save(); ctx.beginPath(); tracePath(ctx, 'M 108 446 L 435 318 L 762 446 Z'); ctx.clip();
  for (let i = 0; i < 14; i++) board(ctx, 105 + i * 47, 310, 47, 140, LINDEN, id + i);
  ctx.restore();
  disc(ctx, 435, 400, 28, '#241c10', col(BRASS, -10), 6);
  carve(ctx, 'M 76 458 L 435 296 L 794 458 L 782 478 L 435 324 L 88 478 Z', WALNUT, 296, 478);
  for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; disc(ctx, lerp(88, 435, t), lerp(478, 324, t) + 1, 8, col(WALNUT, -4), col(WALNUT, -14), 1.5); disc(ctx, lerp(782, 435, t), lerp(478, 324, t) + 1, 8, col(WALNUT, -4), col(WALNUT, -14), 1.5); }
  carve(ctx, 'M 427 300 L 429 268 Q 420 260 430 250 L 435 236 L 440 250 Q 450 260 441 268 L 443 300 Z', WALNUT, 236, 300);
}
const WINDOWS = [215, 590], STALLS = [{ x0: 152, x1: 418, tone: RED, who: 'sailor' }, { x0: 452, x1: 718, tone: NAVY, who: 'grocer' }], POSTS = [135, 435, 735];
const BACKDOORS = [690, 480]; // where the grocer comes in, and where he goes out
const hw = (y) => 78 + (y - 262) * (37 / 378); // the tower's half width

/** Everything carved that never moves: the keeper's house, the market hall, the tower, the shelf with its track, the sea's box and the boathouses. */
function fixed(ctx) {
  ctx.save(); ctx.scale(-1, 1); // the keeper's house, mirrored into the left
  for (let i = 0; i < 5; i++) board(ctx, 125, 445 + i * 39, 620, 39, OAK, i);
  board(ctx, 600, 318, 36, 90, [10, 42, 30], 120); board(ctx, 593, 308, 50, 12, WALNUT, 121); // the chimney, its foot behind the barge board
  roof(ctx, 20);
  for (const x of WINDOWS) { // the windows, shuttered open
    board(ctx, x - 9, 498, 82, 96, LINDEN, x);
    board(ctx, x - 31, 500, 20, 92, RED, x + 1); board(ctx, x + 75, 500, 20, 92, RED, x + 2);
    board(ctx, x - 12, 594, 88, 10, LINDEN, x + 3);
  }
  carve(ctx, 'M 368 640 L 368 538 Q 368 470 435 470 Q 502 470 502 538 L 502 640 Z', LINDEN, 470, 640); carve(ctx, DOOR, '#120d0a');
  ctx.restore();
  for (let i = 0; i < 5; i++) board(ctx, 125, 445 + i * 39, 620, 39, DARKOAK, 10 + i); // the market hall: a dark back wall, three posts
  roof(ctx, 40);
  for (const x of BACKDOORS) { board(ctx, x - 30, 492, 60, 148, LINDEN, x); ctx.fillStyle = '#120d0a'; ctx.fillRect(x - 24, 498, 48, 142); } // the grocer's two doorways in the back wall
  for (const x of POSTS) board(ctx, x - 11, 445, 22, 195, WALNUT, x);
  const bands = [[262, 330, CREAM], [330, 385, RED], [385, 530, CREAM], [530, 588, RED], [588, 640, CREAM]];
  for (const [y0, y1, tone] of bands) { // the tower: painted bands on a turned post, dark at the edges, a light down the left of centre
    const g = ctx.createLinearGradient(-hw(y1), 0, hw(y1), 0); g.addColorStop(0, col(tone, -24)); g.addColorStop(0.32, col(tone, 6)); g.addColorStop(0.7, col(tone, -6)); g.addColorStop(1, col(tone, -30));
    ctx.beginPath(); ctx.moveTo(-hw(y0), y0); ctx.lineTo(hw(y0), y0); ctx.lineTo(hw(y1), y1); ctx.lineTo(-hw(y1), y1); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = col(tone, -36); ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = col(tone, -18, 0.35); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < 9; i++) { const t = i / 9 * 2 - 1; ctx.moveTo(t * hw(y0), y0); ctx.lineTo(t * hw(y1), y1); } ctx.stroke(); // the grain under the paint
  }
  carve(ctx, 'M -20 640 L -20 612 Q -20 594 0 594 Q 20 594 20 612 L 20 640 Z', NAVY, 594, 640); disc(ctx, 12, 620, 2.5, col(BRASS, 10));
  disc(ctx, 0, 559, 24, '#0e0b09', col(BRASS, -8), 5); // the escapement's porthole
  disc(ctx, 0, 456, 74, brass(ctx, -74, 74), col(BRASS, -30), 3); disc(ctx, 0, 456, 63, '#f1e8d2', col(BRASS, -26), 2); // the dial
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = i % 3 === 0; ctx.strokeStyle = '#2b2622'; ctx.lineWidth = q ? 5 : 2.5; ctx.beginPath(); ctx.moveTo(Math.sin(a) * (q ? 44 : 50), 456 - Math.cos(a) * (q ? 44 : 50)); ctx.lineTo(Math.sin(a) * 57, 456 - Math.cos(a) * 57); ctx.stroke(); }
  carve(ctx, 'M -34 332 L -34 294 Q -34 262 0 262 Q 34 262 34 294 L 34 332 Z', LINDEN, 262, 332); carve(ctx, GULLDOOR, '#120d0a');
  board(ctx, -100, 250, 200, 13, WALNUT, 85); // the gallery, the dome
  ctx.strokeStyle = col(WALNUT, -4); ctx.lineWidth = 3; ctx.beginPath(); for (let x = -94; x <= 94; x += 15.6) { ctx.moveTo(x, 250); ctx.lineTo(x, 226); } ctx.stroke(); board(ctx, -100, 220, 200, 7, WALNUT, 86);
  carve(ctx, 'M -66 178 Q -58 132 0 122 Q 58 132 66 178 Z', RED, 122, 178); carve(ctx, 'M -4 124 L -3 104 L 3 104 L 4 124 Z', col(BRASS, -10)); disc(ctx, 0, 98, 8, brass(ctx, -8, 8), col(BRASS, -30));
  board(ctx, -806, 640, 1612, 15, LINDEN, 95); // the shelf, and the cart's track along its edge
  ctx.fillStyle = col(WALNUT, -6); for (let x = -735; x <= 735; x += 30) ctx.fillRect(x - 4, 643, 8, 11);
  ctx.strokeStyle = col(BRASS, 8); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-745, 648); ctx.lineTo(745, 648); ctx.stroke();
  for (const x of [-748, 748]) board(ctx, x - 5, 624, 10, 28, RED, 98); // the buffers
  ctx.fillStyle = '#10202e'; ctx.fillRect(-790, 655, 1580, 78);
  board(ctx, -806, 730, 1612, 22, WALNUT, 96);
  for (const side of [-1, 1]) { // the boathouses at either end
    ctx.save(); ctx.scale(side, 1);
    board(ctx, 752, 630, 66, 124, WALNUT, 97); carve(ctx, 'M 744 630 L 826 630 L 818 616 L 752 616 Z', WALNUT, 616, 630);
    carve(ctx, 'M 752 730 L 752 690 Q 752 662 778 662 L 792 662 L 792 730 Z', '#0a0807');
    ctx.restore();
  }
}

/** The stalls' fronts, which stand before whoever keeps them: the counters with their goods, the striped awnings. */
function stalls(ctx) {
  for (const { x0, x1, tone, who } of STALLS) {
    const w = x1 - x0, n = 9;
    board(ctx, x0, 590, w, 50, LINDEN, x0); board(ctx, x0 + 14, 600, w - 28, 30, OAK, x0 + 1); board(ctx, x0 - 7, 582, w + 14, 10, OAK, x0 + 2);
    if (who === 'sailor') for (const cx of [x0 + 14, x1 - 100]) { // crates of fish
      ctx.save(); ctx.translate(cx, 0); carve(ctx, 'M 0 582 L 8 562 L 78 562 L 86 582 Z', OAK, 562, 582);
      for (let k = 0; k < 3; k++) { ctx.save(); ctx.translate(22 + k * 21, 560); ctx.rotate(-0.25); carve(ctx, 'M -14 0 Q 0 -9 12 0 L 19 -5 L 19 5 L 12 0 Q 0 9 -14 0 Z', [200, 18, 72], -8, 8); ctx.restore(); }
      ctx.restore();
    } else { // loaves, and a pyramid of apples
      for (let k = 0; k < 3; k++) { ctx.save(); ctx.translate(x0 + 34 + k * 30, 572); carve(ctx, 'M -18 10 Q -20 -10 0 -10 Q 20 -10 18 10 Z', [30, 62, 42], -10, 10); ctx.restore(); }
      for (const [ax, ay] of [[0, 0], [17, 0], [34, 0], [8.5, -14], [25.5, -14], [17, -28]]) disc(ctx, x1 - 70 + ax, 573 + ay, 8.5, col(RED, 8), col(RED, -20), 1.5);
    }
    for (let k = 0; k < n; k++) disc(ctx, x0 - 22 + (k + 0.5) * (w + 44) / n, 496, (w + 44) / n / 2, col(k % 2 ? CREAM : tone, -6), col(tone, -24), 1.5); // the scalloped edge
    ctx.save(); ctx.beginPath(); ctx.moveTo(x0 - 10, 452); ctx.lineTo(x1 + 10, 452); ctx.lineTo(x1 + 22, 496); ctx.lineTo(x0 - 22, 496); ctx.closePath(); ctx.clip();
    for (let k = 0; k < n; k++) { ctx.fillStyle = col(k % 2 ? CREAM : tone, 2); ctx.beginPath(); ctx.moveTo(x0 - 10 + k * (w + 20) / n, 452); ctx.lineTo(x0 - 10 + (k + 1) * (w + 20) / n, 452); ctx.lineTo(x0 - 22 + (k + 1) * (w + 44) / n, 496); ctx.lineTo(x0 - 22 + k * (w + 44) / n, 496); ctx.closePath(); ctx.fill(); }
    const sh = ctx.createLinearGradient(0, 452, 0, 496); sh.addColorStop(0, 'rgba(255 255 255 / .1)'); sh.addColorStop(1, 'rgba(0 0 0 / .28)'); ctx.fillStyle = sh; ctx.fillRect(x0 - 30, 452, w + 60, 44);
    ctx.restore();
    ctx.strokeStyle = col(tone, -26); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 - 22, 496); ctx.lineTo(x0 - 10, 452); ctx.lineTo(x1 + 10, 452); ctx.lineTo(x1 + 22, 496); ctx.stroke();
  }
}

const pane = (lit) => `hsl(40 ${25 + 60 * lit}% ${10 + 58 * lit}%)`;
const porthole = (ctx, lit) => { // the lit glass under a ridge, in the right wing's coordinates
  disc(ctx, 435, 400, 25, pane(lit)); glow(ctx, 435, 400, 70, '255 210 120', 0.5 * lit);
  ctx.strokeStyle = col(BRASS, -22); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(410, 400); ctx.lineTo(460, 400); ctx.moveTo(435, 375); ctx.lineTo(435, 425); ctx.stroke();
};
/** The keeper's house, live: its lit windows, and the door with him behind it or before it. */
function house(ctx, s) {
  const f = s.keeper, lit = clamp(s.win.l + s.lamp.level);
  ctx.save(); ctx.scale(-1, 1);
  porthole(ctx, lit);
  for (const x of WINDOWS) {
    ctx.fillStyle = pane(lit); ctx.fillRect(x, 507, 64, 78);
    ctx.strokeStyle = col(LINDEN, -22); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 32, 507); ctx.lineTo(x + 32, 585); ctx.moveTo(x, 546); ctx.lineTo(x + 64, 546); ctx.stroke();
    glow(ctx, x + 32, 546, 95, '255 205 115', 0.45 * lit);
  }
  // the cat on the outer sill: its tail keeps the pendulum's time, its head comes up when the gull calls
  ctx.save(); ctx.translate(636, 594);
  ctx.strokeStyle = '#17141a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-13, -4); ctx.quadraticCurveTo(-24, 16, -20 + 90 * s.pend, 38); ctx.stroke();
  carve(ctx, 'M -17 0 Q -21 -26 -7 -37 Q -4 -30 6 -34 Q 20 -22 18 0 Z', '#17141a');
  ctx.translate(2, -40); ctx.rotate(-0.35 * s.gull.out);
  carve(ctx, 'M -11 2 Q -14 -8 -10 -13 L -11 -25 L -3 -17 L 5 -17 L 12 -26 L 12 -12 Q 15 -4 11 3 Q 0 9 -11 2 Z', '#17141a');
  disc(ctx, -3, -8, 2.2, '#e8c33a'); disc(ctx, 6, -8, 2.2, '#e8c33a');
  ctx.restore();
  const leaf = 55 * Math.cos(f.out * 1.4), front = f.out >= 0.5; // each leaf foreshortens as it swings
  const leaves = () => {
    ctx.save(); ctx.beginPath(); tracePath(ctx, DOOR); ctx.clip();
    board(ctx, 380, 478, leaf, 164, RED, 70); board(ctx, 490 - leaf, 478, leaf, 164, RED, 71);
    if (leaf > 30) { disc(ctx, 380 + leaf - 9, 566, 4, col(BRASS, 10), col(BRASS, -25), 1); disc(ctx, 490 - leaf + 9, 566, 4, col(BRASS, 10), col(BRASS, -25), 1); }
    ctx.restore();
  };
  if (front) leaves(); // an open door stands behind whoever has come through it; a closing one shuts in front of them
  ctx.save(); if (!front) { ctx.beginPath(); tracePath(ctx, DOOR); ctx.clip(); }
  ctx.translate(435, lerp(628, 646, f.out)); ctx.scale(-lerp(0.78, 1.06, f.out), lerp(0.78, 1.06, f.out));
  ctx.save(); ctx.scale(1, 0.18); disc(ctx, 0, 14, 46, col(WALNUT, 4), col(WALNUT, -10)); ctx.restore(); // the turntable he rides out on
  person(ctx, 'keeper', f);
  ctx.restore();
  if (!front) { ctx.save(); ctx.beginPath(); tracePath(ctx, DOOR); ctx.clip(); ctx.fillStyle = `rgba(12 8 6 / ${0.8 * (1 - 2 * f.out)})`; ctx.fillRect(380, 480, 110, 160); ctx.restore(); leaves(); } // still back in the dark
  ctx.restore();
}

/** The market, live: its porthole, the two stall keepers standing up from behind their counters. The stall fronts go over them after. */
function market(ctx, s) {
  porthole(ctx, clamp(s.win.r + s.lamp.level));
  ctx.save(); ctx.beginPath(); ctx.rect(125, 300, 620, 340); ctx.clip();
  const [fish, shop] = STALLS, f = s.sailor, G = s.grocer;
  ctx.save(); ctx.translate((fish.x0 + fish.x1) / 2 - 12, 634 + 100 * (1 - f.out)); person(ctx, 'sailor', f); ctx.restore(); // she stands up from behind her counter
  ctx.restore();
  // the grocer walks his stall: in through the doorway at the back on the right, along the counter, out through the one on the left
  if (G.walk < 1) {
    const E = 0.2, u = G.walk, door = u < E ? 0 : u > 1 - E ? 1 : -1, d = door === 0 ? u / E : door === 1 ? (1 - u) / E : 1; // d: 0 deep in a doorway, 1 on the stall floor
    const x = door >= 0 ? BACKDOORS[door] : lerp(BACKDOORS[0], BACKDOORS[1], (u - E) / (1 - 2 * E)), k = lerp(0.8, 1, d);
    ctx.save(); ctx.beginPath(); if (door >= 0) ctx.rect(x - 24, 498, 48, 142); else ctx.rect(shop.x0 - 6, 300, shop.x1 - shop.x0 + 12, 340); ctx.clip(); // inside the frame until he is through it
    ctx.save(); ctx.translate(x, 636 - 20 * (1 - d) - (door < 0 ? 4 * Math.abs(Math.sin(u * Math.PI * 9)) : 0)); ctx.scale(-k, k); person(ctx, 'grocer', G); ctx.restore();
    if (door >= 0) { ctx.fillStyle = `rgba(12 8 6 / ${0.85 * (1 - d)})`; ctx.fillRect(x - 24, 498, 48, 142); } // the dark of the back room
    ctx.restore();
  }
}
function lanterns(ctx, s) { // one on every post of the hall, lit while the market is awake
  const lit = clamp(s.win.r + s.lamp.level);
  for (const x of POSTS) {
    ctx.save(); ctx.translate(x, 512);
    carve(ctx, 'M -9 0 L 9 0 L 7 26 L -7 26 Z', `hsl(42 ${30 + 60 * lit}% ${16 + 56 * lit}%)`); carve(ctx, 'M -12 0 L 0 -9 L 12 0 Z', col(BRASS, -10)); carve(ctx, 'M -10 26 L 10 26 L 10 30 L -10 30 Z', col(BRASS, -10));
    glow(ctx, 0, 13, 80, '255 205 115', 0.55 * lit);
    ctx.restore();
  }
}

/** The tower, live: the escapement, the hands, the gull and its door, the lamp. */
function tower(ctx, s) {
  const on = clamp(s.lamp.on + s.lamp.flare), flash = Math.max(0, Math.sin(s.beam)) ** 6 * s.lamp.on + s.lamp.flare;
  ctx.save(); ctx.beginPath(); ctx.arc(0, 559, 21, 0, TAU); ctx.clip(); ctx.translate(0, 566); ctx.rotate(s.gear);
  ctx.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? 21 : 14; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = col(BRASS, 4); ctx.fill(); ctx.strokeStyle = col(BRASS, -28); ctx.lineWidth = 1.5; ctx.stroke(); disc(ctx, 0, 0, 5, col(BRASS, -20));
  ctx.restore();
  const hand = (turn, d) => { ctx.save(); ctx.translate(0, 456); ctx.rotate(turn * TAU); carve(ctx, d, '#1b2233'); ctx.restore(); };
  // the song is the hour before six: the long hand goes once round over its whole length, so the dial reads how far through it is
  hand((5 + s.progress) / 12, 'M -4 6 L -5 -22 L 0 -36 L 5 -22 L 4 6 Z'); hand(s.progress, 'M -3 10 L -3.5 -34 L 0 -55 L 3.5 -34 L 3 10 Z');
  ctx.save(); ctx.translate(0, 456); ctx.rotate(s.hand * TAU); ctx.strokeStyle = col(RED, 6); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -57); ctx.stroke(); ctx.restore(); // the thin hand ticks a beat at a time round the bar
  disc(ctx, 0, 456, 5, col(BRASS, 10), col(BRASS, -28), 1.5);
  const G = s.gull;
  // the doors swing first; then the gull rides its perch straight out of the dark, inside the arch until it has cleared the sill
  const open = clamp(G.out * 2), fwd = clamp(G.out * 2 - 1);
  const gl = 26 * Math.cos(open * 1.4), out = fwd >= 0.5;
  const gullLeaves = () => { ctx.save(); ctx.beginPath(); tracePath(ctx, GULLDOOR); ctx.clip(); board(ctx, -26, 270, gl, 62, NAVY, 80); board(ctx, 26 - gl, 270, gl, 62, NAVY, 81); ctx.restore(); };
  if (out) gullLeaves();
  if (open > 0.3) {
    ctx.save(); if (!out) { ctx.beginPath(); tracePath(ctx, GULLDOOR); ctx.clip(); }
    ctx.translate(0, lerp(316, 326, fwd)); ctx.scale(lerp(0.68, 1.12, fwd), lerp(0.68, 1.12, fwd));
    board(ctx, -16, 8, 32, 5, LINDEN, 83); // the perch
    ctx.translate(-3, 0);
    carve(ctx, 'M -30 -2 L -20 -8 L -20 4 Z', '#3a3d44'); carve(ctx, 'M -22 0 Q -20 -16 0 -16 Q 18 -16 24 -4 Q 14 9 -4 9 Q -18 9 -22 0 Z', '#f3f1ea');
    ctx.save(); ctx.translate(-8, -6); ctx.rotate(-0.8 * G.flap); carve(ctx, 'M -6 2 Q 0 -10 22 -6 Q 16 6 2 8 Z', '#9aa2ad'); ctx.restore(); // the wing lifts on the call
    disc(ctx, 18, -17, 9.5, '#f3f1ea', 'rgba(0 0 0 / .55)'); disc(ctx, 21, -19, 1.8, '#111');
    ctx.save(); ctx.translate(26, -15); ctx.save(); ctx.rotate(-0.55 * G.beak); carve(ctx, 'M 0 -4 L 19 0 L 0 1 Z', '#e8a322'); ctx.restore(); ctx.rotate(0.55 * G.beak); carve(ctx, 'M 0 0 L 15 2 L 0 4 Z', '#d18a14'); ctx.restore();
    ctx.restore();
    if (!out) { ctx.save(); ctx.beginPath(); tracePath(ctx, GULLDOOR); ctx.clip(); ctx.fillStyle = `rgba(12 8 6 / ${0.75 * (1 - 2 * fwd)})`; ctx.fillRect(-26, 270, 52, 62); ctx.restore(); }
  }
  if (!out) gullLeaves();
  const glass = ctx.createLinearGradient(0, 178, 0, 220); glass.addColorStop(0, `hsl(48 ${30 + 60 * on}% ${16 + 62 * on}%)`); glass.addColorStop(1, `hsl(38 ${30 + 50 * on}% ${10 + 44 * on}%)`);
  ctx.fillStyle = glass; ctx.fillRect(-52, 178, 104, 42); // the lamp room, down to the gallery rail
  disc(ctx, 0, 200, 15, `hsl(50 90% ${40 + 55 * on}%)`, col(BRASS, -20), 3);
  ctx.strokeStyle = col(WALNUT, -6); ctx.lineWidth = 5; ctx.beginPath(); for (const x of [-52, -26, 26, 52]) { ctx.moveTo(x, 178); ctx.lineTo(x, 220); } ctx.stroke();
  glow(ctx, 0, 200, 90 + 520 * flash, '255 236 170', 0.5 * on + 0.5 * flash);
}

/** The top of a carved row of sea at x: each row rocks on its own cam, the heave lifts them all. */
function seaY(s, row, y0, amp, x) {
  const ph = s.sea.phase * (row % 2 ? -1 : 1) + row * 1.9, a = amp * (1 + 1.6 * s.sea.heave);
  return y0 - a * (0.5 + 0.5 * Math.sin(x * 0.045 + ph)) - a * 0.35 * Math.sin(x * 0.11 - ph * 1.7);
}
const boatX = (B) => -930 + (((B.p % 1) + 1) % 1) * 2010; // the stern, from inside one boathouse to inside the other

/** The sea in its box, live: three rows of waves and the boat between them. */
function sea(ctx, s) {
  ctx.save(); ctx.beginPath(); ctx.rect(-752, 600, 1504, 130); ctx.clip();
  const wave = (row, y0, amp, tone) => { // a carved row of sea, painted, rocking on its cam
    const a = amp * (1 + 1.6 * s.sea.heave);
    ctx.beginPath(); ctx.moveTo(-760, 733);
    for (let x = -760; x <= 760; x += 20) ctx.lineTo(x, seaY(s, row, y0, amp, x));
    ctx.lineTo(760, 733); ctx.closePath();
    const g = ctx.createLinearGradient(0, y0 - 2 * a, 0, 733); g.addColorStop(0, hsla(tone[0], tone[1], tone[2] + 16 + 30 * s.progress ** 2)); g.addColorStop(0.25, hsla(...tone)); g.addColorStop(1, hsla(tone[0], tone[1], tone[2] - 10));
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(0 0 0 / .45)'; ctx.lineWidth = 1.5; ctx.stroke();
  };
  wave(0, 690, 12, [208, 42, 24]); wave(1, 704, 10, [202, 46, 32]);
  // the boat: a steam drifter towing its dinghy, out of one boathouse and into the other, riding the middle row of sea
  const B = s.boat, X = boatX(B), K = 1.3;
  const afloat = (x, len, paint) => { const y = seaY(s, 1, 704, 10, x + len / 2), tilt = Math.atan2(seaY(s, 1, 704, 10, x + len) - seaY(s, 1, 704, 10, x), len) * 0.7; ctx.save(); ctx.translate(x + len / 2, y + 9); ctx.rotate(tilt); ctx.scale(K, K); ctx.translate(-len / 2 / K, 0); paint(); ctx.restore(); };
  ctx.strokeStyle = '#cdbb94'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X + 4, seaY(s, 1, 704, 10, X) + 2); ctx.lineTo(X - 34, seaY(s, 1, 704, 10, X - 60) + 2); ctx.stroke(); // the tow
  afloat(X - 86, 52, () => { carve(ctx, 'M 0 -9 L 40 -9 Q 38 3 30 4 L 8 4 Q 1 2 0 -9 Z', LINDEN, -9, 4); ctx.strokeStyle = col(LINDEN, -24); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(14, -9); ctx.lineTo(14, -5); ctx.moveTo(26, -9); ctx.lineTo(26, -5); ctx.stroke(); });
  afloat(X, 150, () => {
    ctx.strokeStyle = col(WALNUT, -4); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(86, -12); ctx.lineTo(86, -46); ctx.stroke(); carve(ctx, 'M 86 -46 L 104 -41 L 86 -36 Z', RED, -46, -36); // the mast and its pennant
    carve(ctx, 'M 30 -12 L 30 -32 L 66 -32 L 66 -12 Z', CREAM, -32, -12); carve(ctx, 'M 27 -32 L 69 -32 L 67 -37 L 29 -37 Z', NAVY, -37, -32); // the wheelhouse
    ctx.fillStyle = '#f0d890'; ctx.fillRect(36, -27, 9, 9); ctx.fillRect(51, -27, 9, 9);
    carve(ctx, 'M 12 -12 L 13 -40 L 25 -40 L 26 -12 Z', '#1b1816'); carve(ctx, 'M 12.7 -32 L 25.3 -32 L 25.6 -26 L 12.4 -26 Z', RED, -32, -26, false); // the funnel
    carve(ctx, 'M 0 -14 L 112 -14 Q 104 6 90 8 L 14 8 Q 2 4 0 -14 Z', RED, -14, 8); carve(ctx, 'M 1.5 -9 L 109 -9 L 107 -4 L 3 -4 Z', CREAM, -9, -4, false);
    disc(ctx, 96, -8, 2.5, '#1b1816');
  });
  wave(2, 722, 7, [198, 50, 42]); // the near row, in front of the hull
  ctx.restore();
  for (const pf of s.puffs) { ctx.globalAlpha = clamp(pf.life) * 0.6; disc(ctx, pf.x, pf.y, pf.r, '#e9e6df'); } ctx.globalAlpha = 1;
}

/** The boy on his cart, on the track along the shelf's edge. */
function cart(ctx, s) {
  const C = s.cart;
  ctx.save(); ctx.translate(C.x, 648);
  for (const x of [-27, 27]) { ctx.save(); ctx.translate(x, -10); ctx.rotate(C.x / 10); disc(ctx, 0, 0, 10, '#26221f', col(BRASS, -6), 2); ctx.strokeStyle = col(BRASS, -6); ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i * TAU / 6; ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.lineTo(-Math.cos(a) * 10, -Math.sin(a) * 10); } ctx.stroke(); ctx.restore(); }
  board(ctx, -48, -27, 96, 11, OAK, 110);
  ctx.scale(C.dir, 1);
  board(ctx, -44, -51, 34, 24, LINDEN, 111); // the crate he is delivering
  ctx.translate(12, -27); ctx.scale(0.62, 0.62); person(ctx, 'boy', C);
  ctx.restore();
}

const actor = () => ({ out: 0, hold: 0, nod: 0, arm: 0.2, armTo: 0.2 });
const END = 690; // how far either way the cart runs

export default {
  name: 'kookoo',

  init(score, rng, size) {
    const pal = paletteOf(score, rng), mech = {}; let n = 0;
    for (const [name, c] of Object.entries(score.cast)) mech[name] = c.slot === 'grain' && c.kind !== 'drums' ? GRAIN[n++ % GRAIN.length] : null; // a slotted part reads its slot at the event
    const s = {
      size: { ...size }, hue: lerp(222, pal.hue, 0.25), cps: score.cps, total: score.total,
      slotOf: Object.fromEntries(Object.entries(score.cast).map(([name, c]) => [name, c.slot])), mech,
      barBell: !Object.values(mech).includes('grocer'), bar: -1, // no part took the grocer: he rings each bar in
      t: 0, energy: 0.5, progress: 0, dark: 0, beam: 0, pend: 0, swing: 0.2, hand: 0, gear: 0, gearTo: 0,
      bells: BELLS.map(() => ({ ph: 0, amp: 0, ham: 0, hot: 0 })),
      keeper: actor(), sailor: actor(), grocer: { ...actor(), walk: 1, span: 1, away: 99 }, cart: { x: -300, to: -300, dir: 1, nod: 0, arm: 0.2, armTo: 0.2 }, gull: { out: 0, hold: 0, beak: 0, flap: 0 },
      boat: { p: 0.08, to: 0.08 }, puffs: [], sea: { phase: 0, heave: 0 }, win: { l: 0, r: 0 }, lamp: { on: 0.6, level: 0, flare: 0 },
    };
    seed(s, rng);
    return s;
  },

  step(s, dt, events, clock) {
    s.t += dt;
    s.energy = ease(s.energy, clock.energy, 2, dt);
    s.progress = s.total > 0 ? clamp(clock.cycle / s.total) : 0;
    s.dark = ease(s.dark, clock.dropout ? 1 : 0, 3, dt);
    const riser = clock.riserBars && clock.riser > 0 ? clamp(1 - clock.riser / clock.riserBars) : 0;
    s.beam += dt * s.cps * (TAU / 4) * (1 + 3 * riser);
    s.swing = ease(s.swing, lerp(0.13, 0.26, s.energy), 1.2, dt);
    s.pend = s.swing * Math.cos(Math.PI * (clock.bar + clock.barPhase) * clock.beats);
    s.hand = (clock.beat + 1 - Math.exp(-clock.beatPhase * 14)) / clock.beats; // the thin hand: a tick a beat, round the bar
    s.gear = ease(s.gear, s.gearTo, 14, dt);
    const L = s.lamp; L.on = ease(L.on, (0.55 + 0.45 * s.energy) * (clock.dropout ? 0 : 1), 3, dt); L.level = decay(L.level, 0.5, dt); L.flare = decay(L.flare, 2.2, dt);
    if (clock.boundary) L.flare = 1.4;
    const round = () => { const G = s.grocer; if (G.walk < 1 || G.away < G.span) return false; G.walk = 0; G.away = 0; return true; }; // he has to get round the back to the right-hand door, and that takes as long as the walk did
    const bar = clock.index * 1e4 + clock.bar; // a bar of a section: a new section's first bar is new too
    if (bar !== s.bar) { if (s.barBell && s.bar !== -1 && !clock.dropout) { const f = s.grocer; if (round()) { f.span = 0.85 / s.cps; f.nod = 1; f.armTo = 0.75; s.win.r = Math.max(s.win.r, 0.6); } } s.bar = bar; }
    for (const b of s.bells) { b.ph += dt * 13; b.amp = decay(b.amp, 1.5, dt); b.ham = decay(b.ham, 8, dt); b.hot = decay(b.hot, 2.2, dt); }
    for (const f of [s.keeper, s.sailor, s.grocer, s.gull]) { f.hold -= dt; f.out = ease(f.out, f.hold > 0 ? 1 : 0, f.hold > 0 ? 9 : 4, dt); }
    s.cart.x = ease(s.cart.x, s.cart.to, 6, dt);
    s.grocer.walk = Math.min(1, s.grocer.walk + dt / s.grocer.span); if (s.grocer.walk >= 1) s.grocer.away += dt;
    for (const f of [s.keeper, s.sailor, s.grocer, s.cart]) { f.nod = decay(f.nod, 5, dt); f.arm = ease(f.arm, f.armTo, 9, dt); }
    s.gull.beak = decay(s.gull.beak, 3.5, dt); s.gull.flap = decay(s.gull.flap, 4, dt);
    s.win.l = decay(s.win.l, 0.22, dt); s.win.r = decay(s.win.r, 0.22, dt);
    const B = s.boat; B.to += dt * s.cps / 32; B.p = ease(B.p, B.to, 5, dt); // it never quite stands still
    s.sea.heave = decay(s.sea.heave, 1.3, dt); s.sea.phase += dt * (0.7 + 2.2 * s.sea.heave);
    for (const pf of s.puffs) { pf.y -= dt * 46; pf.x -= dt * 14; pf.r += dt * 16; pf.life -= dt * 0.9; } s.puffs = s.puffs.filter((pf) => pf.life > 0);

    for (const e of events) {
      const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind] ?? 'grain', g = clamp(e.gain * e.velocity, 0.2, 1.5);
      const m = s.mech[e.layer] ?? (slot === 'impulse' || e.role === 'grain' ? ROLE_MECH[e.role] ?? 'bells' : SLOT_MECH[slot]);
      const held = clamp(e.dur / s.cps, 0.45, 6) + 0.2; // how long the note sounds, in seconds
      const pitch = e.note === null ? rand(s) : clamp((e.note - 43) / 30);
      if (m === 'bells') {
        const i = e.note === null ? Math.floor(rand(s) * BELLS.length) : clamp(Math.floor(((e.note - LOW) / SPAN) * BELLS.length), 0, BELLS.length - 1), b = s.bells[i];
        b.ph = 0; b.amp = Math.min(1.2, b.amp + 0.5 + 0.5 * g); b.ham = 1; b.hot = 1;
      } else if (m === 'keeper' || m === 'sailor' || m === 'grocer') {
        const f = s[m]; f.hold = Math.max(f.hold, held); f.nod = 1; f.armTo = pitch;
        if (m === 'grocer' && round()) f.span = Math.max(held, 1.5); // a note sets him walking, once he is back round; one that finds him walking only rings the bell
        s.win[m === 'keeper' ? 'l' : 'r'] = 1;
        if (m === 'keeper' && s.puffs.length < 40) s.puffs.push({ x: -618, y: 300, r: 9 + 6 * g, life: 1 }); // his stove draws
      } else if (m === 'cart') { // a length along the track; at the buffers he turns round
        const C = s.cart; if (Math.abs(C.to + C.dir * 95) > END) C.dir = -C.dir;
        C.to += C.dir * 95; C.nod = 1; C.armTo = pitch;
      } else if (m === 'gull') { const G = s.gull; G.hold = Math.max(G.hold, held); G.beak = 1; G.flap = 1; }
      else if (m === 'boat') {
        B.to += 0.03 * (0.6 + 0.5 * g); s.sea.heave = Math.max(s.sea.heave, 0.7 * g);
        const x = boatX(B) + 44; if (Math.abs(x) < 750 && s.puffs.length < 40) s.puffs.push({ x, y: 652, r: 8 + 6 * g, life: 1 });
      } else if (m === 'sea') { s.sea.heave = Math.max(s.sea.heave, g); s.swing = Math.min(0.42, s.swing + 0.1 * g); }
      else if (m === 'tick') s.gearTo += TAU / 12;
      else if (m === 'lamp') { L.level = Math.min(1, 0.5 + 0.5 * g); }
      else if (m === 'flare') L.flare = Math.max(L.flare, e.dur >= 1 ? 1.4 : 0.7);
    }
  },

  draw(s, ctx, w, h) {
    const U = h / 1000, W2 = w / 2 / U;
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.translate(w / 2, 0); ctx.scale(U, U);
    const dawn = Math.round(s.progress ** 1.5 * 32) / 32; // the paper lightens in steps, so its layer is repainted thirty-odd times a song, not every frame
    layer(ctx, 'paper', dawn + ':' + s.hue, w, h, (c) => paper(c, s.hue, dawn, W2));
    beam(ctx, s); hanging(ctx, s);
    layer(ctx, 'case', 0, w, h, fixed);
    house(ctx, s); market(ctx, s);
    layer(ctx, 'stalls', 0, w, h, stalls);
    lanterns(ctx, s); tower(ctx, s); sea(ctx, s); cart(ctx, s);
    if (s.dark > 0.01) { ctx.fillStyle = `rgba(0 0 0 / ${0.5 * s.dark})`; ctx.fillRect(-W2, 0, 2 * W2, 1000); }
    const v = ctx.createRadialGradient(0, 500, 520, 0, 500, 1150); v.addColorStop(0, 'rgba(0 0 0 / 0)'); v.addColorStop(1, 'rgba(0 0 0 / .5)'); ctx.fillStyle = v; ctx.fillRect(-W2, 0, 2 * W2, 1000);
    ctx.restore();
  },
};
