// kaiju: a city street in elevation at night, a giant walking down it and taking it apart house by house, an army in
// its way. The camera tracks along the street at a steady pace (a function of the song's cycle alone; nothing a hit
// does moves it: the ground's shake moves the street, never the far layers or the camera).
// The monster is this world's own: a shelled thing the shape of a horseshoe crab held high on four jointed stilt
// legs, no eyes but a lit visor slit under the front of the shell, a row of light organs along its rim, and a long
// segmented tail carried arched over its back with a spiked club on the end: the tail is what it hits with.
// The pacing: a section is a block of houses, low ones and towers, as long as the camera's travel through it. The
// script (sOf) says how far through the block's work the monster should be at every cycle: a house costs its width, a tower
// more and the low houses beside it less, so a tower takes several blows, a storey band off the top each, a low house fewer, and the work keeps the camera's pace. The
// block is down to its last house or so as its section ends, and the boundary brings that down in one go.
// What each part does, one large thing per onset:
//   kick (role pulse)      the tail. It is SEEN DRAWN BACK: the score predicts the kick (host.mjs comingOf), the club
//                          goes up over its back and comes down on the top of the house it is working, on the beat;
//                          the real kick takes that band of wall off in rigid pieces and blows a row of windows next
//                          door. A predicted kick that never sounds: the club swings on past, in front of the wall. A
//                          kick nobody predicted: it stamps, a shock runs out along the ground and the band goes from
//                          that. The kick on the downbeat of every fourth bar is aimed at the army instead: the club
//                          comes down on a tank at the head of the column, which is left burning on the kerb as the
//                          camera moves on, and another rolls in from off frame.
//   snare, clap (impact)   the tanks. A shell is SEEN IN FLIGHT from the predicted snare and bursts on the monster on
//                          the beat; it flinches away from the guns. A miss flies on over its back; an unpredicted
//                          snare is a muzzle flash, a streak and the burst at once.
//   hats (grain)           the helicopters rake its visor with tracers, taking turns
//   bass (ground)          its legs. It only ever moves by steps (feetAt): a foot is planted and stays where it is on
//                          the street while the shell passes over it. The predicted bass notes are the footfalls
//                          where they are far enough apart, with more footfalls by distance where they are not, so
//                          legs and travel cannot come apart; the real note shakes the street (lower is heavier),
//                          throws dust at the feet on the ground, flares the visor and sets how high it carries itself
//   lead (line)            the jets: their height is the pitch, their vapour trails keep the last second of the tune,
//                          the nose follows the slope of that path (eased, never steep); a new note rolls the
//                          wings and flares the afterburner
//   its feet               some footfalls come down ON something, the foot lifted high over it first: a small house marked
//                          for it in the script (taken out of the tail's work), which goes flat in pieces, or a tank
//                          that is under a front foot's landing, a few times a section, left burning like the tail's
//   counter                the searchlights: where on the monster their light falls is the pitch (in a dropout they hold on the visor)
//   pad (field)            the burning city: the fires and their light on the smoke and the sky swell with each note
//   the rest (grain slot)  the infantry along the kerb: a sparkle of small arms and its tracers; a low note there is bass
//   a riser                it rises on its legs, the tail coils high and shivers, the rim organs light one by one
//   a boundary             it drops, a shock runs out, what is left of the block falls and (after a riser) the tank at
//                          the head of the column goes with it; a new district (its own houses), and the army regroups
//                          to the new section's energy
//   a section with no kick its block stands whole and the monster walks past in front of it
//   a dropout              nothing is predicted: no tail, no shells; it breathes, the searchlights hold on it
//   the last bar           by a hash of the seed, its legs give and it goes down, or its lights go out and it walks on into the dark
// Nothing that is seen coming is remembered: every step the tail (blowAt), the shells (shellsAt) and the feet (feetAt)
// are worked out again from the score and the clock, so a seek, a play from the middle and a play from the top show
// the same ones. What the onsets made (pieces, glass, dust, blown rows, wrecked tanks) is state and is lost on a
// seek; how far each block is down is rebuilt from the script (the cold start in step).
import { clamp, lerp, ease, decay, hsla, seed, rand, paletteOf, DEFAULT_SLOT } from './kit.mjs';
import { comingOf } from './host.mjs';

const TAU = Math.PI * 2;
const V = 0.24; // the camera, heights per second
export const G = 0.86, GM = 0.905;
const TY = 0.95, GRAV = 1.6; // the ground line under the houses, under the monster, under the army, of the height; gravity
const OFF = 0.36, ALLEY = 0.06, WP = 0.066; // where a block starts, heights right of the camera, at its section's start; the gap between blocks; a window's pitch
const BACK = 0.33, LEFT = 0.32, RIGHT = 0.05, TANK = 0.3, MINS = 0.06; // the monster behind the point it is working; how far left and right of the frame's centre it may stand; the head of the tank column, right of centre; the least travel between two footfalls
export const STR = 0.15; // and the most
export const LEGS = [0.34, 0.2, -0.1, -0.26]; // where each foot lands, from the body: the even ones land together, then the odd
const TMAX = 0.9, MISS = 0.4, TOL = 0.07, REST = 0.06; // seconds: the longest swing, the longest swing-through of a miss, how far off its beat a hit may land and still be the one seen coming; how far off its mark the club waits (swingOf's unit)
export const FLY = 0.45, OVER = 0.3; // seconds: a shell's flight, how long a miss flies on

export const hash = (a, b = 0) => { let t = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b); t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
export const camOf = (s, cyc) => (V * cyc) / s.cps;
const keyOf = (c) => Math.round(c * 4096);
/** The houses of a stretch of street: low ones, small ones and towers (never two towers together), each with its place in the block's work (from `s0`, `tau` long). */
function street(s, i, x0, x1, e) {
  const lots = [];
  for (let j = 0, x = x0, s0 = 0, tall = false; (x < x1 - 1e-6 || !j) && j < 200; j++) { // ponytail: 200 houses, six minutes of an endless block; more if a plain pattern ever plays longer
    const q = (n) => hash(s.seed0 * 131 + i, j * 8 + n); tall = !tall && q(0) < 0.4; const small = !tall && q(6) < 0.3;
    let w = tall ? 0.34 + 0.08 * q(1) : small ? 0.2 + 0.05 * q(1) : 0.36 + 0.14 * q(1); if (x1 - x - w < 0.2) w = Math.max(0.2, x1 - x);
    const H = tall ? 0.46 + 0.16 * q(2) : small ? 0.1 + 0.05 * q(2) : (0.15 + 0.12 * e) * (0.8 + 0.4 * q(2)), tau = w;
    lots.push({ x0: x, w, H, tall, small, floors: Math.max(2, Math.round(H / 0.075)), hue: 8 + 26 * q(3), sat: q(4) < 0.3 ? 8 : 30, tone: 11 + 8 * q(5), s0, tau, n: j });
    x += w; s0 += tau;
  }
  return lots;
}
const lotAt = (b, w) => b.lots[Math.max(0, b.lots.findLastIndex((l) => l.s0 <= w))];
/** The stretch of street the tail's point crosses while it works house `l`: the house, and half of a neighbour that is left to the feet. */
const spanOf = (b, l) => [l.x0 - (b.lots[l.n - 1]?.stomp != null ? b.lots[l.n - 1].w / 2 : 0), l.x0 + l.w + (b.lots[l.n + 1]?.stomp != null ? b.lots[l.n + 1].w / 2 : 0)];
/** The point of the street the tail is working when the block's work is at `w`, and the work at which it is at `x`. The monster stands BACK behind that point, so a blow lands that far in front of it. */
const faceOf = (b, w) => { const l = lotAt(b, w), [x0, x1] = spanOf(b, l); return x0 + (x1 - x0) * clamp((w - l.s0) / l.tau); };
const workAt = (b, x) => { for (const l of b.lots) { const [x0, x1] = spanOf(b, l); if (l.tau && x < x1) return l.s0 + l.tau * clamp((x - x0) / (x1 - x0)); } return b.sum; };
/**
 * Where the script wants a block's work at song cycle `cyc`: from nothing to `lim` (all but the last of it) over its
 * section, at a steady rate, but never so far ahead of or behind the camera that the monster would leave its place in
 * the frame (LEFT and RIGHT of centre): at a tower the camera catches it up, and it makes that up on the low houses.
 */
const sOf = (s, b, cyc) => { const c = clamp(cyc, b.at, b.until), cam = camOf(s, c); return Math.min(b.lim, workAt(b, clamp(faceOf(b, b.k * (c - b.at)), cam - LEFT + BACK, cam + RIGHT + BACK))); };
/** How much of a house stands when its block's work is at `w`: it comes off the top. */
export const standing = (l, w, cyc) => (l.stomp != null ? (cyc < l.stomp ? l.H : 0) : l.H * (1 - clamp((w - l.s0) / l.tau))); // a house the monster treads on is not the tail's: whole until that footfall, then flat
const bodyOf = (b, w) => faceOf(b, w) - BACK;
/** The next kick meant for the wall (not for the army) in block `i` at or after `cyc`. */
const nextKick = (s, i, cyc) => s.kicks.find((k) => k.b === i && k.army == null && k.c >= cyc)?.c ?? s.blocks[i].until;
/** Which actor an onset belongs to: the drum roles first, then the part's slot; in the grain slot a low note is the bass. */
function kindOf(s, part, kind, role, note) {
  const drum = { pulse: 'kick', impact: 'snare', grain: 'hat' }[role]; if (drum) return drum;
  const slot = s.slotOf[part] ?? DEFAULT_SLOT[kind] ?? 'grain';
  return slot === 'ground' ? 'bass' : slot === 'line' ? 'lead' : slot === 'counter' ? 'counter' : slot === 'field' ? 'pad' : slot === 'transition' ? null : note != null && note < 48 ? 'bass' : 'small';
}
/** The monster along the street at song cycle `cyc`: where the script has it (bodyOf), easing across a boundary on to the next block, and never further from the camera than LEFT and RIGHT. Never goes backwards. */
export const mxOf = (s, cyc) => {
  const i = Math.max(0, s.blocks.findLastIndex((q) => q.at <= cyc)), b = s.blocks[i], tu = (b.until - cyc) / s.cps, ta = (cyc - b.at) / s.cps;
  const gap = (q, next) => next.lots[0].x0 - BACK - bodyOf(q, q.lim);
  const x = bodyOf(b, sOf(s, b, cyc)) + (s.blocks[i + 1] && tu < 0.5 ? gap(b, s.blocks[i + 1]) * 0.5 * (1 - tu / 0.5) ** 2 : 0) - (i > 0 && ta < 0.7 ? gap(s.blocks[i - 1], b) * 0.5 * (1 - ta / 0.7) ** 2 : 0);
  return clamp(x, camOf(s, cyc) - LEFT, camOf(s, cyc) + RIGHT); // held centre-left in the frame: the houses it works and the army are to its right
};
/** Where on a house's top the club comes down when its block's work is at `w`: the point being worked, kept on the house and within the tail's natural reach of where the monster stands now (the reach wins where the two disagree, up to the house's edge). */
const markOf = (s, b, w) => {
  const l = lotAt(b, w), mx = mxOf(s, s.cyc), x = clamp(clamp(faceOf(b, w), l.x0 + 0.06, l.x0 + l.w - 0.06), mx + 0.25, mx + 0.45);
  return [clamp(x, l.x0, l.x0 + l.w), G - standing(l, w)];
};
/** Where tank `i` of the column is: backing off at the camera's pace, further off frame the less of it has rolled in. */
export const tankX = (s, i) => camOf(s, s.cyc) + TANK + 0.15 * i + 1.3 * (1 - s.unit.tanks[i]);

/**
 * The blow in the air at song cycle `cyc`: the next predicted kick the tail has not answered, as { key, b (its block),
 * army (the tank it is meant for, else undefined), tau (seconds to the hit; negative: a miss swinging through), T (the
 * length of its swing), M (of its miss) }, or null when nothing is coming. How far back that puts the club is swingOf.
 * ponytail: a linear search of the song's kicks every step; a cursor if a song ever has tens of thousands.
 */
function blowAt(s, cyc) {
  const done = (k) => k.c < s.from || s.fired.some((f) => f.key === keyOf(k.c) * 2); // struck, or due before this run began
  const missOf = (j) => Math.min(MISS, s.kicks[j + 1] ? (s.kicks[j + 1].c - s.kicks[j].c) / s.cps / 2 : MISS);
  const j = s.kicks.findIndex((k, i) => k.c > cyc - missOf(i) * s.cps && !done(k));
  if (j < 0) return null;
  const k = s.kicks[j], prev = s.kicks[j - 1], gap = prev ? (k.c - prev.c) / s.cps : Infinity;
  return { key: keyOf(k.c) * 2, b: k.b, army: k.army, tau: (k.c - cyc) / s.cps, T: Math.min(TMAX, prev && !done(prev) ? gap - missOf(j - 1) : gap), M: missOf(j) }; // off a miss, the swing starts where the miss ended
}
/** How far the club is drawn back off its mark: up and let go to be 0 at tau 0; negative past the mark, on a miss. */
export const swingOf = ({ tau, T, M }) => {
  if (tau < 0) return -0.45 * Math.sin((Math.PI * -tau) / M);
  const x = Math.min(1, tau / T);
  return 0.75 * Math.sqrt(T / TMAX) * Math.sin(Math.PI * x) + REST * x;
};
/** The shells in flight at `cyc`: one per predicted snare inside its flight, as { key, tank, tau (negative: a miss flying on) }. */
const shellsAt = (s, cyc) => s.snares.map((k) => ({ key: keyOf(k.c) * 2 + 1, tank: k.tank, tau: (k.c - cyc) / s.cps }))
  .filter((x, i) => x.tau <= FLY && x.tau > -OVER && !(x.tau < 0 && s.snares[i].c < s.from) && !s.fired.some((f) => f.key === x.key));
/**
 * The four feet at `cyc`, as { x (along the street), up (0..1 off the ground) }. The footfalls (s.falls: a cycle and
 * where the body is then) take the two pairs of legs in turn: a pair stands where it landed, still, until the other
 * has landed, then swings on to the next footfall as the body covers the distance to it. Past the last footfall (and
 * for a pattern with no song) they come every STR of travel. A function of the score and the cycle alone.
 */
export function feetAt(s, cyc) { // returns [the index of the footfall coming, the feet, and each foot's move: the footfall it left, the one it goes to, how far]
  const F = s.falls, n = F.length, mx = mxOf(s, cyc), end = F[n - 1];
  const at = (j) => (j < 0 ? F[0].x + j * STR : j < n ? F[j].x : end.x + (j - n + 1) * STR);
  let j = F.findIndex((f) => f.c > cyc); if (j < 0) j = n + Math.max(0, Math.floor((mx - end.x) / STR)); // the footfall coming
  const sw = clamp(((mx - at(j - 1)) / (at(j) - at(j - 1)) - 0.3) / 0.7);
  const p = (k, i) => at(k) + LEGS[i] + (i === (k & 1) ? F[k]?.on?.dx ?? 0 : 0); // a footfall that treads on something puts its front foot on it
  return [j, LEGS.map((_, i) => (((j - i) & 1) ? { x: p(j - 1, i), up: 0 } : { x: lerp(p(j - 2, i), p(j, i), sw), up: Math.sin(Math.PI * sw) * (i === (j & 1) && F[j]?.on ? 4 : 1) })), LEGS.map((_, i) => (((j - i) & 1) ? [j - 1, j - 1, 1] : [j - 2, j, sw]))]; // and lifts it high over the thing first
}

const cap = (list, n) => { if (list.length > n) list.splice(0, list.length - n); };
const puff = (s, x, y, r, n = 3) => { for (let j = 0; j < n; j++) s.puffs.push({ x: x + (rand(s) - 0.5) * 0.1, y, vx: -0.05 * rand(s), vy: -0.07 - 0.1 * rand(s), r, gr: 0.08, age: -0.06 * j, life: 1.2 }); };
// the band of a house between two heights as rigid pieces, a piece a floor in every few bricks of width: thrown by the
// blow, or (`fall`) let go, which is a collapse
function wreck(s, l, top, bottom, fall) {
  const n = clamp(Math.round(l.w / 0.07), 1, 7), pw = l.w / n, rows = clamp(Math.round((bottom - top) / (l.H / l.floors)), 1, 6), ph = (bottom - top) / rows;
  for (let j = 0; j < n; j++) for (let f = 0; f < rows; f++) {
    s.chunks.push({ x: l.x0 + (j + 0.5) * pw, y: top + (f + 0.5) * ph, w: pw, h: ph, hue: l.hue, sat: l.sat, tone: l.tone, a: 0,
      ...(fall ? { vx: (rand(s) - 0.6) * 0.16, vy: 0.12, va: (rand(s) - 0.6) * 2.5, age: -0.25 * rand(s) }
        : { vx: (rand(s) - 0.25) * 0.5, vy: -0.45 * rand(s), va: (rand(s) - 0.3) * 9, age: 0 }) });
  }
  puff(s, l.x0 + l.w / 2, fall ? G - 0.05 : bottom, fall ? 0.08 : 0.04, fall ? 5 : 3);
}
/** A tank goes: its hull is left where it stood, burning, and its place in the column is empty until another rolls in. */
function crush(s, i) {
  if (s.unit.tanks[i] < 0.5) return;
  s.wrecks.push({ x: tankX(s, i), n: s.row++ }); puff(s, tankX(s, i), TY - 0.03, 0.05, 4); s.unit.tanks[i] = 0;
}

export default {
  name: 'kaiju',

  init(score, rng) {
    const s = {
      pal: paletteOf(score, rng), slotOf: Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])),
      cps: score.cps, seed0: score.seed ?? 1, ending: hash(score.seed ?? 1, 99) < 0.5 ? 'falls' : 'leaves',
      t: 0, cyc: 0, cur: 0, from: null, done: [], blow: null, shells: [], fired: [], chunks: [], bits: [], puffs: [], blown: [], wrecks: [],
      hit: null, burst: null, rake: null, spark: null, since: 9, aim: null, row: 0, n: 0, end: 0,
      shake: 0, glow: 0, stomp: 0, roar: 0, flinch: 0, hunch: 0.5, hunchTo: 0.5, charge: 0, calm: 0,
      alt: 0.5, altTo: 0.5, nose: 0, bank: 0, trail: Array(32).fill(0.5), beam: 0.5, beamTo: 0.5,
    };
    seed(s, rng);
    // a section's block: from where the camera puts its first house on the section's first beat to an alley short of
    // the next, and the army that meets the monster there: bigger the louder the section, jets only where a lead plays
    const block = (x, i, at, until, x1, e, army) => {
      const lots = street(s, i, camOf(s, at) + OFF, x1, e); let sum = 0;
      // what each house costs of the section: its width (so the work keeps the camera's pace), a tower more and the low
      // houses beside it less (so a tower takes several blows and the monster is never far off its place in the frame).
      // Some small houses are for its feet, not its tail: their share goes to the houses either side, and they are down at the latest by the section's end
      lots.forEach((l, n) => {
        const beside = [lots[n - 1], lots[n + 1]].filter((o) => o?.tall).length;
        l.tau = l.tall ? l.tau + 0.4 : Math.max(0.1, l.tau - 0.2 * beside);
        if (l.small && n > 0 && n < lots.length - 1 && lots[n - 1].stomp == null && hash(s.seed0 * 17 + i, n) < 0.3 + 0.5 * e) { l.stomp = until; lots[n - 1].tau += l.w / 2; lots[n + 1].tau += l.w / 2; l.tau = 0; }
      });
      for (const l of lots) { l.s0 = sum; sum += l.tau; }
      const lim = sum - Math.min(sum / 2, 0.35);
      return { at, until, lots, sum, lim, k: lim / (until - at), e, kicks: false, riser: x?.riser, bars: x?.bars ?? 0, army };
    };
    s.blocks = score.sections.map((x, i) => {
      const e = x.energy, more = Math.round(2 * e);
      return block(x, i, x.at, x.until, camOf(s, x.until) + OFF - ALLEY, e, { tanks: 1 + Math.round(3 * e), lights: 1 + Math.round(e), helis: 1 + more, jets: Object.keys(x.parts).some((n) => s.slotOf[n] === 'line') ? 1 + more : 0 });
    });
    if (!s.blocks.length) s.blocks.push({ ...block(null, 0, 0, 1e9, 1e9, 0.5, { tanks: 2, lights: 2, helis: 2, jets: 2 }), k: V / s.cps }); // no song behind the pattern: one endless block, worked at a steady pace
    const x0 = s.blocks[0].lots[0].x0 - ALLEY, x1 = camOf(s, s.blocks.at(-1).until) + OFF + ALLEY;
    s.ends = [street(s, -1, x0 - 3, x0, 0.4), street(s, -2, x1, x1 + 3, 0.4)]; // the houses nobody touches, either side of the song
    const last = score.sections.at(-1);
    s.tail = last ? [score.total - (last.until - last.at) / last.bars, score.total] : null; // the song's last bar
    const blockAt = (c) => Math.max(0, s.blocks.findLastIndex((q) => q.at <= c + 1e-3));
    const coming = comingOf(score, -1, score.total).map((c) => [keyOf(c.cycle), kindOf(s, c.part, null, c.role, c.note)]);
    const cycles = (kind) => [...new Set(coming.filter((c) => c[1] === kind).map((c) => c[0]))].sort((a, b) => a - b).map((k) => k / 4096); // two parts' hits on one beat are one blow
    s.kicks = cycles('kick').map((c) => {
      const i = blockAt(c), b = s.blocks[i], bar = ((c - b.at) * b.bars) / (b.until - b.at), phrase = bar > 0.5 && Math.abs(bar - 4 * Math.round(bar / 4)) < 0.01;
      return { c, b: i, ...(phrase && b.army.tanks > 1 ? { army: keyOf(c) % 2 } : {}) }; // a phrase's first kick is for one of the two tanks at the head of the column
    });
    s.snares = cycles('snare').map((c) => ({ c, tank: keyOf(c) % s.blocks[blockAt(c)].army.tanks }));
    for (const k of s.kicks) if (k.army == null) s.blocks[k.b].kicks = true;
    // the footfalls: the bass's notes where the body has travelled far enough since the last, and enough between them that no stride is longer than STR
    s.falls = [{ c: 0, x: mxOf(s, 0) }];
    for (const c of [...cycles('bass'), score.total]) {
      const a = s.falls.at(-1), x = mxOf(s, c), n = Math.ceil((x - a.x) / STR);
      for (let i = 1; i < n; i++) { // the cycle at which the body is i/n of the way: it never goes backwards, so halve the span
        const want = a.x + ((x - a.x) * i) / n; let lo = a.c, hi = c;
        for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (mxOf(s, mid) < want) lo = mid; else hi = mid; }
        s.falls.push({ c: hi, x: want });
      }
      if (x - s.falls.at(-1).x >= MINS) s.falls.push({ c, x });
    }
    // what it treads on. A house marked for its feet goes under the nearest footfall of the front near leg; a tank
    // under a front foot's landing, a few times a section (more in a loud one, and only off a stride long enough to see
    // the foot go up), goes under that
    for (const b of s.blocks) for (const l of b.lots) if (l.stomp != null) {
      const X = l.x0 + l.w / 2 - LEGS[0], j = s.falls.reduce((best, f, k) => ((k & 1) || f.c < b.at || f.c >= b.until || (best >= 0 && Math.abs(s.falls[best].x - X) <= Math.abs(f.x - X)) ? best : k), -1);
      if (j >= 0 && Math.abs(s.falls[j].x - X) <= 0.16) { s.falls[j].on = { dx: X - s.falls[j].x, lot: l }; l.stomp = s.falls[j].c; }
    }
    let lastTank = -9;
    s.falls.forEach((f, j) => {
      const b = s.blocks[blockAt(f.c)], t = f.c / s.cps;
      if (f.on || !j || b.army.tanks < 2 || t - lastTank < 3 || t - s.falls[j - 1].c / s.cps < 0.25 || hash(s.seed0 * 23, j) > 0.2 + 0.5 * b.e) return;
      for (let i = 0; i < b.army.tanks; i++) { const dx = camOf(s, f.c) + TANK + 0.15 * i - f.x - LEGS[j & 1]; if (Math.abs(dx) < 0.1) { f.on = { dx, tank: i }; lastTank = t; return; } }
    });
    s.unit = Object.fromEntries(Object.entries(s.blocks[0].army).map(([k, n]) => [k, [0, 1, 2, 3].map((i) => +(i < n))])); // how far in each tank, light, helicopter and jet is
    s.feet = feetAt(s, 0)[1];
    return s;
  },

  step(s, dt, events, clock) {
    const cyc = clock.cycle, cur = Math.max(0, clock.index), b = s.blocks[cur];
    if (s.from === null || cyc < s.cyc) { // a cold start (or the song's loop): every block is as far down as the script has it by now, the army is in place
      Object.assign(s, { from: cyc, fall: null, fired: [], chunks: [], bits: [], puffs: [], blown: [], wrecks: [], hit: null, burst: null, rake: null, spark: null, aim: null });
      s.done = s.blocks.map((q, i) => (i < cur ? (q.kicks ? q.sum : 0) : i === cur && s.kicks.some((k) => k.b === i && k.army == null && k.c < cyc) ? sOf(s, q, nextKick(s, i, cyc)) : 0));
      for (const [k, list] of Object.entries(s.unit)) list.forEach((_, i) => { list[i] = +(i < b.army[k]); });
    }
    s.t += dt; s.cyc = cyc; s.cur = cur; s.since += dt;
    s.shake = decay(s.shake, 5, dt); s.glow = decay(s.glow, 0.9, dt); s.stomp = decay(s.stomp, 6, dt); s.roar = decay(s.roar, 3, dt); s.flinch = decay(s.flinch, 5, dt); s.bank = decay(s.bank, 3, dt);
    s.hunch = ease(s.hunch, s.hunchTo, 8, dt);
    const was = s.alt; s.alt = ease(s.alt, s.altTo, 3, dt); // most of a beat to get to the lead's pitch; the nose is the slope of that path, slower still, never steep
    s.nose = ease(s.nose, clamp(Math.atan2((0.75 * (s.alt - was)) / dt, 0.75), -0.21, 0.21), 2, dt); s.beam = ease(s.beam, s.beamTo, 5, dt);
    s.calm = ease(s.calm, clock.dropout ? 1 : 0, 2, dt);
    s.charge = clock.riser > 0 ? 1 - clock.riser / clock.riserBars : 0;
    s.end = s.tail ? clamp((cyc - s.tail[0]) / (s.tail[1] - s.tail[0])) : 0;
    if (++s.n % 2 === 0) { s.trail.pop(); s.trail.unshift(s.alt); }
    for (const [k, list] of Object.entries(s.unit)) list.forEach((p, i) => { list[i] = ease(p, +(i < b.army[k]), 2, dt); });
    for (const o of [s.hit, s.burst, s.rake, s.spark]) if (o) o.age += dt;
    for (const list of [s.chunks, s.bits]) for (const p of list) if ((p.age += dt) > 0) { p.vy += GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.va) p.a += p.va * dt; }
    for (const p of s.puffs) if ((p.age += dt) > 0) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.gr * dt; }
    s.chunks = s.chunks.filter((p) => p.y < G + 0.02); s.bits = s.bits.filter((p) => p.y < GM); s.puffs = s.puffs.filter((p) => p.age < p.life);
    s.blown = s.blown.filter((q) => (q.age += dt) < 30); s.fired = s.fired.filter((f) => s.t - f.t < 2); s.wrecks = s.wrecks.filter((q) => q.x > camOf(s, cyc) - 1.5);

    const mx = mxOf(s, cyc);
    if (clock.boundary && cur > 0) { // the release: what is left of a worked block comes down, and after a riser the head of the column with it
      const q = s.blocks[cur - 1], rest = (q.kicks || s.done[cur - 1] > 0) && s.done[cur - 1] < q.sum;
      if (rest) { for (const l of q.lots) { const up = standing(l, s.done[cur - 1], cyc); if (up > 0) wreck(s, l, G - up, G, true); } s.done[cur - 1] = q.sum; }
      if (q.riser) crush(s, 0);
      if (rest || q.riser) { s.stomp = 1; s.shake = 1; s.hit = { x: mx + 0.2, age: 0, stamp: true }; }
    }
    s.blow = blowAt(s, cyc); s.shells = shellsAt(s, cyc);
    const [fall, feet] = feetAt(s, cyc); s.feet = feet;
    for (let k = s.fall ?? fall; k < fall; k++) { // a foot has come down on what it was lifted over: the house goes in pieces, the tank is left burning
      const on = s.falls[k]?.on; if (!on) continue;
      s.shake = 1; s.stomp = 1;
      if (on.lot) wreck(s, on.lot, G - on.lot.H, G, false); else crush(s, on.tank);
    }
    s.fall = fall;

    for (const e of events) {
      const kind = kindOf(s, e.layer, e.kind, e.role, e.note);
      if (kind === 'kick') {
        const mine = s.blow && Math.abs(s.blow.tau) <= TOL;
        if (mine) s.fired.push({ key: s.blow.key, t: s.t }); else s.stomp = 1;
        s.since = 0; s.shake = Math.max(s.shake, 0.6);
        if (mine && s.blow.army != null) { s.hit = { x: tankX(s, s.blow.army), y: TY - 0.03, age: 0 }; crush(s, s.blow.army); } // the club lands on the tank it was coming for
        else {
          const from = s.done[cur], want = Math.min(sOf(s, b, nextKick(s, cur, cyc + TOL * s.cps)), sOf(s, b, cyc) + 1.2), to = Math.min(b.sum, Math.max(want, from + (mine ? 0 : 0.12))); // to where the script wants the work before the next kick (never a street at once); a kick nobody predicted takes a band on account, which the next predicted ones make up, so a seek and a play agree again
          const next = b.lots[lotAt(b, to).n + 1], [hx, hy] = markOf(s, b, from);
          s.hit = mine ? { x: hx, y: hy, age: 0 } : { x: mx + 0.2, age: 0, stamp: true };
          for (const l of b.lots) { const y0 = standing(l, from), y1 = standing(l, to); if (y0 > y1) wreck(s, l, G - y0, G - y1, false); }
          s.done[cur] = to;
          if (next) { // the shock goes on next door: a row of windows out
            const f = s.row++ % next.floors; s.blown.push({ b: cur, n: next.n, f, age: 0 }); cap(s.blown, 10);
            for (let j = 0; j < 8; j++) s.bits.push({ x: next.x0 + next.w * rand(s), y: G - next.H + (f + 0.5) * (next.H / next.floors), vx: (rand(s) - 0.5) * 0.3, vy: -0.05 - 0.3 * rand(s), r: 0.006 + 0.006 * rand(s), glass: true, age: 0 });
          }
        }
        s.blow = blowAt(s, cyc);
      } else if (kind === 'snare') { // the shell that was in flight for it, or a shot straight home
        const m = s.shells.filter((x) => Math.abs(x.tau) <= TOL).sort((p, q) => Math.abs(p.tau) - Math.abs(q.tau))[0];
        if (m) s.fired.push({ key: m.key, t: s.t });
        s.burst = { age: 0, tank: m ? m.tank : s.row++ % b.army.tanks, instant: !m }; s.flinch = 1;
        for (let j = 0; j < 8; j++) s.bits.push({ x: mx + 0.15, y: GM - 0.42, vx: 0.1 + 0.4 * rand(s), vy: -0.4 * rand(s), r: 0.008, glass: true, age: 0 });
        s.shells = shellsAt(s, cyc);
      } else if (kind === 'hat') s.rake = { age: 0, n: (s.rake?.n ?? -1) + 1 };
      else if (kind === 'bass') { // the note under the footfall: heavier the lower
        const wt = lerp(0.35, 1, (52 - (e.note ?? 40)) / 24);
        s.shake = Math.max(s.shake, wt); s.stomp = wt; s.roar = 1; s.hunchTo = clamp(((e.note ?? 40) - 28) / 24);
        for (const f of s.feet) if (f.up < 0.5) puff(s, f.x, GM - 0.01, 0.012 + 0.014 * wt, 1);
      } else if (kind === 'lead') { s.altTo = clamp(((e.note ?? 60) - 52) / 30); s.bank = 1; }
      else if (kind === 'counter') s.beamTo = ((((e.note ?? 60) % 12) + 12) % 12) / 11;
      else if (kind === 'pad') s.glow = 1;
      else if (kind === 'small') s.spark = { age: 0, n: (s.spark?.n ?? -1) + 1 };
    }
    // the club's mark: the tank it is coming for, else the top of the house being worked; eased, so it rides the wall down instead of jumping
    const bi = s.blow ? s.blow.b : cur, mark = s.blow?.army != null ? [tankX(s, s.blow.army), TY - 0.04] : markOf(s, s.blocks[bi], s.done[bi]);
    s.aim = s.aim === null || Math.abs(mark[0] - s.aim[0]) > 1.2 ? mark : [ease(s.aim[0], mark[0], 14, dt), ease(s.aim[1], mark[1], 14, dt)];
    cap(s.chunks, 200); cap(s.bits, 160); cap(s.puffs, 40);
  },

  draw(s, ctx, w, h) {
    const { hue, field, line } = s.pal, cam = camOf(s, s.cyc), half = w / h / 2, d = Math.max(1, h * 0.004), lum = s.pal.light / 53;
    const sy = s.shake * 0.008 * Math.sin(s.t * 40); // the ground's shake: the street layer only
    const X = (x, p = 1) => (x - cam * p) * h + w / 2, Y = (y) => (y + sy) * h;
    const R = (x, y, ww, hh) => ctx.fillRect(X(x), Y(y), ww * h, hh * h);
    const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
    const seg = (a, c) => { ctx.moveTo(X(a[0]), a[1] * h); ctx.lineTo(X(c[0]), c[1] * h); };
    const mix = (a, c, u) => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u]; // unclamped: a miss goes on past its mark
    // every k * pitch + off in sight of a layer moving at `p` of the camera, with a margin as wide as the thing drawn there
    const each = (p, pitch, margin, f, off = 0) => { for (let k = Math.ceil((cam * p - half - margin - off) / pitch); k * pitch + off <= cam * p + half + margin; k++) f(k * pitch + off, k); };
    const b = s.blocks[s.cur], glow = 0.3 + 0.7 * Math.max(s.glow, s.end), mx = mxOf(s, s.cyc), dead = s.ending === 'falls' ? s.end : 0, gone = s.end - dead;
    const sh = 0.12 * s.flinch, yb = 0.03 * s.stomp - 0.07 * s.charge - 0.06 * (s.hunch - 0.5) + 0.008 * Math.sin(s.t * 1.6) + 0.3 * dead * dead; // the flinch's lean; how far the shell sits under its usual height
    const visor = [mx + 0.2 - sh * 0.4, GM - 0.37 + yb], chest = [mx + 0.12 - sh * 0.45, GM - 0.45 + yb];
    const fire = (x, y, k, size) => { // a fire at a fixed place: its light, soft, then three tongues
      ctx.fillStyle = hsla(26, 90, 55, 0.015 + 0.02 * glow); for (let r = 1; r < 4; r += 0.5) disc(x, y - size * h, r * (0.6 + 0.6 * glow) * size * h);
      ctx.fillStyle = hsla(30, 95, 52 + 16 * glow); ctx.beginPath();
      for (let j = 0; j < 3; j++) { const fx = x + (j - 1) * size * 0.6 * h, fh = size * (0.9 + 1.6 * glow) * (0.75 + 0.25 * Math.sin(s.t * 11 + k * 3 + j * 2)) * h; ctx.moveTo(fx - size * 0.45 * h, y); ctx.lineTo(fx + (j - 1) * size * 0.2 * h, y - fh); ctx.lineTo(fx + size * 0.45 * h, y); }
      ctx.fill();
    };
    const smoke = (x, y, k, tall) => { // the smoke off a fire, drifting back, lit from under by the pad
      for (let j = 0; j < 4; j++) {
        const ph = (s.t * 0.11 + hash(k, 25) + j / 4) % 1, a = 0.28 * Math.min(1, ph * 6) * (1 - ph); if (a < 0.02) continue;
        ctx.fillStyle = hsla(24, 30, (9 + 30 * glow * (1 - ph)) * lum, a); disc(X(x - 0.3 * ph * tall), Y(y - 0.6 * ph * tall), (0.03 + 0.09 * ph) * tall * h);
      }
    };
    ctx.globalCompositeOperation = 'source-over';

    // the night sky, lit from below by the fires; the far skyline; the next street over, burning here and there
    const sky = ctx.createLinearGradient(0, 0, 0, G * h);
    sky.addColorStop(0, hsla(hue, 40, 6 * lum)); sky.addColorStop(0.6, hsla(hue - 20, 36, 15 * lum)); sky.addColorStop(1, hsla(20, 60, (22 + 18 * glow) * lum));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hsla(hue, 26, 13 * lum); ctx.beginPath();
    each(0.12, 0.13, 0.2, (x, k) => ctx.rect(X(x, 0.12), (G - 0.2 - 0.26 * hash(k, 11)) * h, 0.15 * h, h));
    ctx.fill();
    ctx.fillStyle = hsla(hue, 22, 8 * lum); ctx.beginPath();
    each(0.45, 0.31, 0.4, (x, k) => ctx.rect(X(x, 0.45), (G - 0.24 - 0.22 * hash(k, 13)) * h, (0.2 + 0.14 * hash(k, 14)) * h, h));
    ctx.fill();
    ctx.fillStyle = hsla(42, 60, 50 * lum, 0.7);
    each(0.45, 0.31, 0.4, (x, k) => { for (let j = 0; j < 4; j++) if (hash(k * 8 + j, 15) < 0.5) ctx.fillRect(X(x, 0.45) + (0.03 + 0.04 * j) * h, (G - 0.2 - 0.22 * hash(k, 13) + 0.05 * hash(k, j)) * h, 0.012 * h, 0.016 * h); });
    each(0.45, 0.31, 0.4, (x, k) => { if (hash(k, 16) < 0.4) fire(X(x, 0.45) + 0.1 * h, (G - 0.24 - 0.22 * hash(k, 13)) * h, k, 0.03); });
    const veil = ctx.createLinearGradient(0, 0.3 * h, 0, G * h);
    veil.addColorStop(0, hsla(22, 50, 30 * lum, 0)); veil.addColorStop(1, hsla(22, 50, 30 * lum, 0.2 + 0.3 * glow));
    ctx.fillStyle = veil; ctx.fillRect(0, 0.3 * h, w, (G - 0.3) * h);

    // the street: the ground, then every house in sight: what stands of it, its windows, its broken top, its rubble and its fire
    ctx.fillStyle = hsla(24, 14, 9 * lum); ctx.fillRect(0, Y(G), w, h);
    const house = (l, bi, done) => {
      if (l.x0 + l.w < cam - half - 0.4 || l.x0 > cam + half + 0.1) return;
      const up = standing(l, done, s.cyc), top = G - up, fh = l.H / l.floors, whole = up === l.H;
      if (up > 0) {
        ctx.fillStyle = hsla(l.hue, l.sat, l.tone * lum); R(l.x0, top, l.w, up + 0.01);
        ctx.fillStyle = hsla(l.hue, l.sat, (l.tone - 5) * lum); R(l.x0, top, 0.008, up);
        if (whole) {
          ctx.fillStyle = hsla(l.hue, l.sat, (l.tone + 7) * lum); R(l.x0, top - 0.012, l.w, 0.018);
          ctx.fillStyle = hsla(l.hue, 12, 7 * lum); if (l.tall) { R(l.x0 + l.w / 2 - 0.004, top - 0.1, 0.008, 0.09); R(l.x0 + l.w / 2 - 0.03, top - 0.035, 0.06, 0.025); } else if (hash(l.n, bi + 15) < 0.5) R(l.x0 + 0.1, top - 0.06, 0.08, 0.05);
        } else { ctx.fillStyle = hsla(l.hue, l.sat, l.tone * lum); for (let j = 0; j * 0.035 < l.w - 0.03; j++) R(l.x0 + j * 0.035, top - 0.03 * hash(l.n * 64 + j, Math.round(up * 97)), 0.03, 0.035); } // the broken top: bricks standing proud of it
        for (let j = 0; 0.04 + j * WP + 0.034 < l.w - 0.02; j++) for (let f = 0; f < l.floors; f++) {
          const wy = G - l.H + (f + 0.26) * fh; if (wy < top + 0.01) continue;
          const out = s.blown.find((o) => o.b === bi && o.n === l.n && o.f === f);
          ctx.fillStyle = out ? (out.age < 0.14 ? hsla(line, 60, 92) : hsla(l.hue, 20, 3)) : hash(l.n * 64 + j, f + bi * 16) < (l.tall ? 0.45 : 0.3) ? hsla(42, 70, 58 * lum) : hsla(hue, 30, 20 * lum);
          R(l.x0 + 0.04 + j * WP, wy, 0.034, fh * 0.5);
        }
      }
      if (!whole) { // its rubble: a heap that grows as it comes down, and once it is gone a fire in it
        // what is left behind the monster must read as a building that was there: a heap a third of the house's
        // height in the house's own brick, slabs lying on it, and once it is down two stumps of wall still standing
        const k0 = Math.round(l.x0 * 997), gone = 1 - up / l.H, big = 0.02 + 0.3 * l.H * gone;
        if (!up) { ctx.fillStyle = hsla(l.hue, l.sat, (l.tone - 3) * lum); for (const [u, j] of [[0, 50], [0.55 + 0.3 * hash(k0, 52), 51]]) { const sh = big * (0.9 + 0.9 * hash(k0, j)); R(l.x0 + u * (l.w - 0.05), G - sh, 0.05, sh); R(l.x0 + u * (l.w - 0.05), G - sh - 0.02, 0.022, 0.025); } }
        ctx.fillStyle = hsla(l.hue, l.sat * 0.6, (l.tone - 7) * lum); ctx.beginPath(); ctx.moveTo(X(l.x0 - 0.03), Y(G + 0.01));
        for (let j = 0; j <= 12; j++) ctx.lineTo(X(l.x0 + (l.w * j) / 12), Y(G - big * (0.4 + 0.6 * hash(k0, j)) * Math.sin((Math.PI * (j + 0.5)) / 13)));
        ctx.lineTo(X(l.x0 + l.w + 0.03), Y(G + 0.01)); ctx.fill();
        ctx.fillStyle = hsla(l.hue, l.sat, (l.tone + 3) * lum);
        for (let j = 0; j < Math.round(8 * gone); j++) { const u = (j + hash(k0, 30 + j)) / 8; R(l.x0 + u * (l.w - 0.06), G - big * (0.15 + 0.5 * hash(k0, 40 + j)) * Math.sin(Math.PI * u) - 0.012, 0.03 + 0.04 * hash(k0, 60 + j), 0.018); }
        if (!up && hash(k0, 24) < 0.7) { smoke(l.x0 + l.w / 2, G - 0.06, k0, 1); fire(X(l.x0 + l.w / 2), Y(G - 0.02), k0, 0.028); }
      }
    };
    for (const lots of s.ends) for (const l of lots) house(l, -1, 0);
    s.blocks.forEach((q, i) => { for (const l of q.lots) house(l, i, s.done[i] ?? 0); });
    for (const p of s.chunks) { // the pieces of wall in the air
      ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(p.a);
      ctx.fillStyle = hsla(p.hue, p.sat, p.tone * lum); ctx.fillRect((-p.w / 2) * h, (-p.h / 2) * h, p.w * h, p.h * h);
      ctx.fillStyle = hsla(42, 60, 40 * lum); ctx.fillRect(-p.w * 0.25 * h, -p.h * 0.25 * h, p.w * 0.5 * h, p.h * 0.5 * h);
      ctx.restore();
    }

    // the monster, in its own units from the ground under its middle: far legs, tail, shell, near legs
    {
      const shell = hsla(field, 26, (15 - 9 * gone) * lum), plate = hsla(field, 22, (26 - 17 * gone) * lum), lit = (a = 1) => hsla(line, 90, 70, a * (1 - s.end));
      const un = ([x, y]) => [x - sh * y, y], cy = -0.42 + yb; // a point of the street in the leaning body's frame; the shell's middle
      const leg = (hip, f, col) => { // two bones, the knee carried out and up, to a foot that is where the gait has it
        const foot = un([f.x - mx, -0.07 * f.up]), dx = foot[0] - hip[0], dy = foot[1] - hip[1], r = clamp(Math.hypot(dx, dy), 0.12, 0.8), A = 0.3, B = 0.56;
        const a = Math.atan2(dy, dx) - Math.sign(dx || 1) * Math.acos(clamp((A * A + r * r - B * B) / (2 * A * r), -1, 1)), knee = [hip[0] + A * Math.cos(a), hip[1] + A * Math.sin(a)];
        ctx.strokeStyle = col; ctx.lineWidth = 0.055; ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(knee[0], knee[1]); ctx.stroke();
        ctx.lineWidth = 0.036; ctx.beginPath(); ctx.moveTo(knee[0], knee[1]); ctx.lineTo(foot[0], foot[1] - 0.012); ctx.stroke();
        ctx.fillStyle = col; disc(knee[0], knee[1], 0.036); ctx.beginPath(); ctx.moveTo(foot[0] - 0.035, foot[1]); ctx.lineTo(foot[0], foot[1] - 0.05); ctx.lineTo(foot[0] + 0.05, foot[1]); ctx.fill();
      };
      ctx.save(); ctx.translate(X(mx), Y(GM)); ctx.scale(h, h); ctx.transform(1, 0, sh, 1, 0, 0); // the flinch: the top of it thrown back, away from the guns; the feet stay where they are
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      leg([0.1, cy + 0.03], s.feet[1], shell); leg([-0.1, cy + 0.03], s.feet[2], shell);
      // the tail: from the back of the shell over the top to the club, which is at rest above the head, drawn back
      // by swingOf ahead of a kick and brought down on its mark
      const blow = s.end ? null : s.blow, root = [-0.2, cy - 0.07], aim = s.aim ?? [mx + 0.5, GM - 0.3], mark = un([aim[0] - mx, aim[1] - GM]);
      const sw = blow ? swingOf(blow) : REST, near = s.end ? 0 : Math.max(blow ? 1 - clamp((blow.tau - blow.T) / 0.6) : 0, Math.exp(-3 * s.since)), u = clamp(sw / 0.6);
      const rest = [0.1 - 0.7 * dead + 0.01 * s.charge * Math.sin(s.t * 47), Math.min(-0.05, cy - 0.36 - 0.05 * s.charge + 0.5 * dead)];
      const struck = sw < 0 ? mix(mark, [mark[0] + 0.2, mark[1] + 0.3], -sw / 0.45) : [lerp(mark[0], -0.12, u), Math.max(-0.86, lerp(mark[1], cy - 0.42, u) - 0.14 * Math.sin(Math.PI * u))];
      const tip = mix(rest, struck, near), K = [root[0] - 0.14 + 0.3 * (tip[0] - root[0]), Math.min(root[1], tip[1]) - 0.3];
      for (let i = 0; i <= 16; i++) { const t = i / 16, q = 1 - t; ctx.fillStyle = i % 2 ? plate : shell; disc(q * q * root[0] + 2 * q * t * K[0] + t * t * tip[0], q * q * root[1] + 2 * q * t * K[1] + t * t * tip[1], lerp(0.055, 0.026, t)); }
      ctx.fillStyle = plate; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + s.t * 0.4, r = i % 2 ? 0.085 : 0.045; ctx.lineTo(tip[0] + Math.cos(a) * r, tip[1] + Math.sin(a) * r); } ctx.fill();
      ctx.fillStyle = shell; disc(tip[0], tip[1], 0.04);
      // the shell: a dome over a shallow belly, its plates, the fires' light on its flank, the visor slit and the rim organs
      ctx.fillStyle = hsla(field, 26, (9 - 5 * gone) * lum); ctx.beginPath(); ctx.ellipse(0, cy, 0.25, 0.07, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = shell; ctx.beginPath(); ctx.ellipse(0, cy, 0.28, 0.15, 0, Math.PI, TAU); ctx.lineTo(0.3, cy + 0.03); ctx.lineTo(-0.28, cy + 0.02); ctx.fill();
      ctx.strokeStyle = plate; ctx.lineWidth = 0.012; for (const r of [0.12, 0.2]) { ctx.beginPath(); ctx.ellipse(-0.04, cy + 0.02, r, r * 0.62, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); }
      ctx.strokeStyle = hsla(28, 80, 55, (0.25 + 0.5 * glow) * (1 - gone)); ctx.beginPath(); ctx.ellipse(0, cy, 0.275, 0.145, 0, -1.1, -0.05); ctx.stroke();
      ctx.fillStyle = hsla(field, 30, 4 * lum); ctx.beginPath(); ctx.moveTo(0.1, cy + 0.03); ctx.lineTo(0.3, cy + 0.03); ctx.lineTo(0.27, cy + 0.075); ctx.lineTo(0.12, cy + 0.085); ctx.fill();
      ctx.fillStyle = lit(0.12 + 0.25 * s.roar); disc(0.2, cy + 0.055, 0.05 + 0.05 * s.roar);
      ctx.fillStyle = lit(); ctx.fillRect(0.135, cy + 0.048 - 0.008 * s.roar, 0.13, (0.012 + 0.018 * s.roar) * (1 - 0.7 * s.flinch));
      for (let i = 0; i < 5; i++) { // the rim organs: dark, lit one by one from the back as it charges
        const on = s.charge * 5 > i, px = -0.22 + 0.075 * i, py = cy + 0.035;
        if (on) { ctx.fillStyle = lit(0.25); disc(px, py, 0.04); }
        ctx.fillStyle = on ? lit() : hsla(line, 30, 22 * lum * (1 - s.end)); disc(px, py, 0.014);
      }
      leg([0.06, cy + 0.03], s.feet[0], plate); leg([-0.17, cy + 0.03], s.feet[3], plate);
      ctx.restore(); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    }

    if (s.hit && s.hit.age < 0.25) { // the blow: grit off the club, or the shock of a stamp running out along the ground
      const k = s.hit.age / 0.25;
      if (s.hit.stamp) { ctx.strokeStyle = hsla(40, 40, 85, 1 - k); ctx.lineWidth = 3 * d; ctx.beginPath(); ctx.ellipse(X(s.hit.x), Y(GM), (0.05 + 0.8 * k) * h, (0.01 + 0.05 * k) * h, 0, 0, TAU); ctx.stroke(); }
      else if (k < 0.6) { ctx.fillStyle = hsla(40, 30, 92, 0.9 * (1 - k / 0.6)); ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, rr = (i % 2 ? 1 : 0.45) * (0.05 + 0.2 * k) * h; ctx.lineTo(X(s.hit.x) + Math.cos(a) * rr, Y(s.hit.y) + Math.sin(a) * rr); } ctx.fill(); }
    }
    for (const p of s.bits) { ctx.fillStyle = hsla(p.glass ? line : 14, 40, p.glass ? 86 : 30 * lum, 0.9); ctx.fillRect(X(p.x), Y(p.y), p.r * h, p.r * h * 1.4); }
    for (const p of s.puffs) {
      const a = 0.2 * Math.min(1, p.age * 8) * (1 - p.age / p.life); if (a < 0.02) continue;
      ctx.fillStyle = hsla(28, 22, (30 + 30 * glow) * lum, a); ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r * h, 0, TAU); ctx.arc(X(p.x) + p.r * 0.7 * h, Y(p.y) + p.r * 0.25 * h, p.r * 0.7 * h, 0, TAU); ctx.fill();
    }

    // the air: the jets (the lead), each trailing the last second of the tune, and the helicopters (the hats)
    const span = 2 * half + 0.9, hx = (i) => cam + 0.32 + 0.25 * i, hyOf = (i) => 0.17 + 0.07 * (i % 2) + 0.008 * Math.sin(s.t * 2 + i) - 0.4 * (1 - s.unit.helis[i]);
    const altY = (a) => lerp(0.34, 0.09, a);
    for (let i = 0; i < 3; i++) {
      const p = s.unit.jets[i]; if (p < 0.02) continue;
      const jx = X(cam + half + 0.35 - ((s.t * 0.75 + (i * span) / 3) % span)), up = 0.6 * (1 - p) * h, jy = altY(s.alt) * h - up, bank = s.bank;
      for (const [wd, a, n] of [[5, 0.12, 32], [2.5, 0.3, 20]]) { ctx.strokeStyle = hsla(hue, 20, 85, a); ctx.lineWidth = wd * d; ctx.beginPath(); ctx.moveTo(jx + 0.1 * h, jy); for (let j = 0; j < n; j++) ctx.lineTo(jx + (0.1 + (j + 1) * 0.027) * h, altY(s.trail[j]) * h - up); ctx.stroke(); }
      ctx.save(); ctx.translate(jx, jy); ctx.rotate(s.nose); ctx.scale(h, h);
      ctx.fillStyle = hsla(30, 100, 60, 0.35); disc(0.1, 0.002, 0.03 + 0.03 * bank); ctx.fillStyle = hsla(40, 100, 75); ctx.beginPath(); ctx.moveTo(0.085, -0.008); ctx.lineTo(0.135 + 0.07 * bank + 0.012 * Math.sin(s.t * 50 + i), 0.002); ctx.lineTo(0.085, 0.011); ctx.fill(); // the afterburner
      ctx.fillStyle = hsla(hue, 10, 64 * lum); ctx.beginPath(); // nose, canopy, spine, fin, tailpipe, belly
      for (const [px, py] of [[-0.095, 0.005], [-0.045, -0.011], [-0.02, -0.022], [0.005, -0.012], [0.045, -0.011], [0.062, -0.05], [0.08, -0.05], [0.083, -0.009], [0.088, -0.007], [0.088, 0.011], [0.02, 0.015], [-0.045, 0.012]]) ctx.lineTo(px, py);
      ctx.fill();
      ctx.fillStyle = hsla(hue, 12, 42 * lum); ctx.beginPath(); ctx.moveTo(-0.015, 0.004); ctx.lineTo(0.05, 0.016 + 0.045 * bank); ctx.lineTo(0.07, 0.016 + 0.045 * bank); ctx.lineTo(0.04, 0.004); ctx.fill(); // the swept wing: more of it shows in a bank
      ctx.beginPath(); ctx.moveTo(0.06, 0.002); ctx.lineTo(0.09, 0.012 + 0.015 * bank); ctx.lineTo(0.1, 0.012 + 0.015 * bank); ctx.lineTo(0.085, 0.002); ctx.fill();
      ctx.fillStyle = hsla(190, 70, 78); ctx.beginPath(); ctx.moveTo(-0.043, -0.011); ctx.lineTo(-0.02, -0.021); ctx.lineTo(-0.002, -0.012); ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 3; i++) {
      if (s.unit.helis[i] < 0.02) continue;
      const x = X(hx(i)), y = hyOf(i) * h, u = 0.01 * h;
      ctx.fillStyle = hsla(100, 14, 22 * lum); ctx.beginPath(); ctx.ellipse(x, y, 3.6 * u, 1.7 * u, 0, 0, TAU); ctx.fill();
      ctx.fillRect(x + 2 * u, y - 0.5 * u, 6.5 * u, 0.9 * u); ctx.fillRect(x + 7.8 * u, y - 2.2 * u, 0.8 * u, 2.6 * u); ctx.fillRect(x - 0.3 * u, y - 2.6 * u, 0.6 * u, 1.2 * u); ctx.fillRect(x - 2.5 * u, y + 1.5 * u, 5 * u, 0.4 * u);
      ctx.fillStyle = hsla(190, 40, 60 * lum); ctx.fillRect(x - 3 * u, y - 0.9 * u, 1.8 * u, 1.2 * u);
      const rot = 6.5 * u * Math.cos(s.t * 31 + i); ctx.fillStyle = hsla(0, 0, 70, 0.7); ctx.fillRect(x - rot, y - 2.9 * u, 2 * rot, 0.3 * u);
    }
    if (s.rake && s.rake.age < 0.12) { // a burst of tracers from the helicopter whose turn it is, and their sparks on the visor
      const i = s.rake.n % b.army.helis, from = [hx(i) - 0.04, hyOf(i) + 0.012], k = s.rake.age / 0.12;
      ctx.strokeStyle = hsla(48, 100, 78); ctx.lineWidth = 2 * d; ctx.beginPath();
      for (let j = 0; j < 5; j++) { const v = (j + k * 2) / 6; if (v < 1) seg(mix(from, visor, v), mix(from, visor, Math.min(1, v + 0.09))); }
      ctx.stroke();
      ctx.fillStyle = hsla(48, 100, 85, 1 - k); for (let j = 0; j < 4; j++) disc(X(visor[0] + (hash(s.rake.n, j) - 0.5) * 0.1), (visor[1] + (hash(s.rake.n, j + 9) - 0.5) * 0.08) * h, (0.008 + 0.014 * k) * h);
    }

    // the road in front: kerb, marks at fixed points so the tracking shows, the traffic getting out
    ctx.fillStyle = hsla(24, 10, 5 * lum); ctx.fillRect(0, 0.945 * h, w, h);
    ctx.fillStyle = hsla(24, 10, 16 * lum); ctx.fillRect(0, 0.945 * h, w, 0.006 * h);
    ctx.fillStyle = hsla(45, 40, 28 * lum); each(1.3, 0.42, 0.25, (x) => ctx.fillRect(X(x, 1.3), 0.972 * h, 0.2 * h, 0.006 * h));
    each(1.3, 0.47, 0.2, (x, k) => {
      if (hash(k, 41) > 0.25 + 0.5 * b.e) return;
      const cx = X(x, 1.3), cy = 0.975 * h;
      ctx.fillStyle = hsla(hash(k, 42) * 360, 20, 16 * lum); ctx.fillRect(cx, cy, 0.1 * h, 0.022 * h); ctx.fillRect(cx + 0.02 * h, cy - 0.016 * h, 0.05 * h, 0.018 * h);
      ctx.fillStyle = hsla(50, 80, 80); ctx.fillRect(cx + 0.094 * h, cy + 0.004 * h, 0.008 * h, 0.008 * h); ctx.fillStyle = hsla(0, 90, 50); ctx.fillRect(cx - 0.002 * h, cy + 0.004 * h, 0.006 * h, 0.008 * h);
    }, s.t * 0.9);

    // the army on the kerb, backing off at the camera's pace: tanks (the snare), the wrecks it has left, infantry, searchlight trucks (the counter)
    const hull = (x, col) => { ctx.fillStyle = col; ctx.fillRect(X(x - 0.07), (TY - 0.035) * h, 0.14 * h, 0.03 * h); ctx.fillStyle = hsla(0, 0, 4); ctx.fillRect(X(x - 0.075), (TY - 0.012) * h, 0.15 * h, 0.022 * h); };
    for (const q of s.wrecks) { hull(q.x, hsla(20, 10, 8 * lum)); ctx.fillStyle = hsla(20, 10, 8 * lum); ctx.fillRect(X(q.x - 0.05), (TY - 0.05) * h, 0.07 * h, 0.02 * h); smoke(q.x, TY - 0.05, q.n, 0.6); fire(X(q.x), (TY - 0.035) * h, q.n, 0.025); }
    const inFrame = (i) => (s.unit.tanks[i] > 0.6 ? i : Math.max(0, s.unit.tanks.findIndex((p) => p > 0.6))); // a gun that has been crushed hands its shot to one that is there
    const muzzle = (i) => { const o = [tankX(s, i), TY - 0.05], len = Math.hypot(chest[0] - o[0], chest[1] - o[1]); return mix(o, chest, 0.11 / len); };
    for (let i = 0; i < 4; i++) {
      if (s.unit.tanks[i] < 0.02) continue;
      const x = tankX(s, i);
      ctx.strokeStyle = hsla(95, 16, 26 * lum); ctx.lineWidth = 0.012 * h; ctx.beginPath(); seg([x, TY - 0.05], muzzle(i)); ctx.stroke();
      hull(x, hsla(95, 16, 22 * lum)); ctx.fillStyle = hsla(95, 16, 22 * lum); ctx.fillRect(X(x - 0.035), (TY - 0.065) * h, 0.075 * h, 0.032 * h);
      ctx.fillStyle = hsla(95, 10, 30 * lum); for (let j = 0; j < 5; j++) ctx.fillRect(X(x - 0.068 + j * 0.03 + ((s.t * 0.24) % 0.03) * 0.3), (TY - 0.006) * h, 0.012 * h, 0.01 * h);
    }
    const troops = 6 + 4 * b.army.tanks, troop = (j) => cam - 0.1 + 0.045 * j + 0.021 * hash(j, 51);
    ctx.fillStyle = hsla(95, 14, 18 * lum); for (let j = 0; j < troops; j++) ctx.fillRect(X(troop(j)), 0.925 * h, 0.008 * h, 0.024 * h);
    if (s.spark && s.spark.age < 0.1) { // small arms: flashes down the line and their tracers into its legs
      ctx.strokeStyle = hsla(48, 100, 80, 0.8); ctx.lineWidth = d; ctx.beginPath(); ctx.fillStyle = hsla(48, 100, 85);
      for (let j = 0; j < 5; j++) { const from = [troop(Math.floor(hash(s.spark.n, j) * troops)) - 0.004, 0.928], to = [mx + 0.3 * (hash(s.spark.n, j + 5) - 0.5), GM - 0.15 - 0.25 * hash(s.spark.n, j + 9)], v = s.spark.age / 0.1; seg(mix(from, to, v), mix(from, to, Math.min(1, v + 0.25))); ctx.fillRect(X(from[0]) - 2 * d, from[1] * h - 2 * d, 4 * d, 4 * d); }
      ctx.stroke();
    }
    for (const m of s.shells) { // a shell on its way from its tank: the flash as it leaves, then the round and its trail
      const from = muzzle(inFrame(m.tank)), v = 1 - m.tau / FLY, arc = (q) => { const p = mix(from, chest, q); return [p[0], p[1] - 0.1 * Math.sin(Math.PI * Math.min(1, q))]; }, a = m.tau < 0 ? 1 + m.tau / OVER : 1, p = arc(v);
      if (v < 0.2) { ctx.fillStyle = hsla(45, 100, 80, 1 - v / 0.2); disc(X(from[0]), from[1] * h, 0.035 * h); }
      ctx.strokeStyle = hsla(40, 100, 75, 0.6 * a); ctx.lineWidth = 3 * d; ctx.beginPath(); seg(arc(Math.max(0, v - 0.3)), p); ctx.stroke();
      ctx.fillStyle = hsla(45, 100, 88, a); disc(X(p[0]), p[1] * h, 0.018 * h);
    }
    if (s.burst && s.burst.age < 0.22) { // the burst on its shell (and, for a shot nobody saw coming, the flash and the streak with it)
      const k = s.burst.age / 0.22, from = muzzle(inFrame(s.burst.tank));
      if (s.burst.instant && k < 0.5) { ctx.fillStyle = hsla(45, 100, 80, 1 - 2 * k); disc(X(from[0]), from[1] * h, 0.04 * h); ctx.strokeStyle = hsla(45, 100, 85, 1 - 2 * k); ctx.lineWidth = 2 * d; ctx.beginPath(); seg(from, chest); ctx.stroke(); }
      ctx.fillStyle = hsla(38, 100, 62, 1 - k); disc(X(chest[0]), Y(chest[1]), (0.05 + 0.13 * k) * h);
      ctx.fillStyle = hsla(50, 100, 92, 1 - k); disc(X(chest[0]), Y(chest[1]), (0.03 + 0.05 * k) * h);
    }
    [-0.72, -0.42].forEach((off, i) => { // a searchlight on its truck: the lamp, a soft cone from it, and the pool of light where it lands on the monster
      const p = s.unit.lights[i]; if (p < 0.02) return;
      const k = (s.beam - 0.5) * (1 - s.calm) * (i ? -1 : 1), o = [cam + off - 1.2 * (1 - p), TY - 0.075], to = s.calm > 0.5 ? visor : [mx - sh * 0.4 + 0.44 * k, GM - 0.34 + yb - 0.44 * Math.abs(k)];
      const ox = X(o[0]), oy = o[1] * h, tx = X(to[0]), ty = Y(to[1]), ang = Math.atan2(ty - oy, tx - ox), len = Math.hypot(tx - ox, ty - oy);
      const ray = ctx.createLinearGradient(ox, oy, tx, ty); ray.addColorStop(0, hsla(55, 50, 90, 0.16)); ray.addColorStop(1, hsla(55, 50, 90, 0.05));
      ctx.fillStyle = ray; for (const wd of [0.075, 0.05, 0.028]) { ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(ang - wd) * len, oy + Math.sin(ang - wd) * len); ctx.lineTo(ox + Math.cos(ang + wd) * len, oy + Math.sin(ang + wd) * len); ctx.fill(); }
      ctx.fillStyle = hsla(55, 60, 92, 0.07); for (const r of [0.075, 0.05, 0.028]) { ctx.beginPath(); ctx.ellipse(tx, ty, len * r * 1.15, len * r * 0.8, ang, 0, TAU); ctx.fill(); }
      ctx.fillStyle = hsla(95, 14, 18 * lum); ctx.fillRect(ox - 0.07 * h, (TY - 0.04) * h, 0.12 * h, 0.04 * h); ctx.fillRect(ox + 0.05 * h, (TY - 0.065) * h, 0.04 * h, 0.065 * h); // the truck: bed, cab, wheels, the lamp's yoke
      ctx.fillStyle = hsla(0, 0, 4); disc(ox - 0.04 * h, TY * h, 0.014 * h); disc(ox + 0.06 * h, TY * h, 0.014 * h);
      ctx.strokeStyle = hsla(95, 14, 26 * lum); ctx.lineWidth = 2 * d; ctx.beginPath(); ctx.moveTo(ox - 0.02 * h, (TY - 0.04) * h); ctx.lineTo(ox, oy); ctx.lineTo(ox + 0.02 * h, (TY - 0.04) * h); ctx.stroke();
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(ang); ctx.fillStyle = hsla(95, 10, 30 * lum); ctx.fillRect(-0.028 * h, -0.024 * h, 0.05 * h, 0.048 * h); ctx.fillStyle = hsla(55, 70, 94); ctx.fillRect(0.016 * h, -0.02 * h, 0.01 * h, 0.04 * h); ctx.restore();
    });
  },
};
