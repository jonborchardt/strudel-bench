// What the people of boxing-spatial do. Nobody here is a boxer: two men hit each other, badly and often, they
// hang on to each other, somebody sits down on the floor and breathes. Three parts:
//   POSES     ways to stand, as numbers (where both hands are, how the back is bent), so that any goes over into any other
//   boutOf    a scene's fight, written out beforehand from the hits the score predicts: keys in seconds, `hits` the blows
//   fighter, watcher   somebody at a moment, as limner-spatial poses them
// It is all a function of the song's clock. A step, a stumble and a flinch are worked out from the time, never carried on
// from the frame before, so a seek, a play and an export show the same fight.
//   what is thrown is seen coming, it lands on the beat, and what it lands on goes; between blows a kick is a weight shift, and
//   nobody goes round anybody for long
import { restOf, feel, poseOf } from '../limner-spatial.mjs';
import { smooth, hash, footing, tip, mul, at } from '../troupe.mjs';
import { freed, hullOf, frontAt, skinAt, back, put, way, HEAD, CHEST } from './flesh.mjs';
const { sin, cos, PI, abs, min, max, floor, round, hypot, atan2, exp } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t;

// ---- ways to stand. g: H, S, W how high the head, the shoulders and the hips are; far: how far off the other one is; v: 0..1, this man's own way of it
// l, r: the wrist on the viewer's left and the right one, from between the feet [out, up, ahead]; le, re where those elbows go; lp, rp where
// the palms face, x outward (a fist shows its knuckles the other way); hug: those hands go where the head goes (hugR: the right one alone); carry: they go round with
// the chest as it twists (an arm thrown out by a blow belongs to the shoulders: left where the feet are, it ends up behind his back, bent as no arm bends);
// held: the arms lie against the body on purpose, and are not pushed clear of it (folded arms were: two forearms held out in front, crossed)
const D = [0.7, -1, -0.2], OUT = [1, -0.5, -0.2], BACK = [0.6, -0.3, -1], IN = [-1, 0, -0.15], SELF = [-0.75, 0.05, -0.75], FLOOR = [-0.15, -1, 0], ME = [-0.1, 0, -1], UP = [-0.2, 1, 0.2], FLUNG = [0.3, -1, -0.55], TUCK = [0.7, -1, 0.1]; // an arm thrown out to the side: OUT lies along it and says nothing about the elbow
const P0 = { l: [-25, 80, 4], r: [25, 80, 4], le: D, re: D, lp: IN, rp: IN, hug: 0, hugR: 0, drop: -1, bow: 0.03, lean: 0, twist: 0, round: 0, push: 0, crane: 0, pitch: 0.04, turn: 0, roll: 0, sway: 0, fall: 0, fist: 0, wide: 0, fore: 0, carry: 0, held: 0, face: 'deadpan', k: 1 };
const pose = (o) => ({ ...P0, ...o });
export const POSES = {
  // on their feet, watching
  hang: (g) => pose({ l: [-g.X, g.W - 9, 5], r: [g.X, g.W - 9, 5], bow: 0.05 }),
  pockets: (g) => pose({ l: [-g.X + 5, g.W + 1, 11], r: [g.X - 5, g.W + 1, 11], le: BACK, re: BACK, round: 2, bow: 0.05, crane: 0.06 }),
  folded: (g) => pose({ l: [0.42 * g.X, g.S - 25, (g.Z ?? 16) + 3], r: [-0.42 * g.X, g.S - 29, (g.Z ?? 16) + 6], le: TUCK, re: TUCK, lp: ME, rp: ME, held: 1, /* each wrist past the middle and against the chest, the hand going on toward the other elbow: nearer the middle and further out they were two arms held out in front, crossed */ bow: -0.02, push: 2, pitch: 0.0 }),
  mouth: (g) => pose({ l: [8, g.S - 30, 19], r: [4, g.H - 24, 22], le: OUT, re: [0.4, -1, 0.1], lp: ME, rp: ME, hugR: 1, bow: 0.08, pitch: 0.1, round: 2 }),
  crown: (g) => pose({ l: [-9, g.H + 13, 2], r: [9, g.H + 13, 2], le: [1, 0.2, 0.1], re: [1, 0.2, 0.1], lp: FLOOR, rp: FLOOR, hug: 1, bow: -0.03, face: 'fear', k: 0.5 }),
  hipshand: (g) => pose({ l: [-g.X + 4, g.W + 8, 3], r: [g.X - 4, g.W + 8, 3], le: BACK, re: BACK, push: 3 }),
  cup: (g) => pose({ l: [-10, g.H - 11, 21], r: [10, g.H - 11, 21], le: OUT, re: OUT, lp: IN, rp: IN, hug: 1, bow: 0.2, crane: 0.1, face: 'shout', k: 0.9 }),
  fistup: (g) => pose({ l: [-g.X, g.W, 12], r: [22, g.H + 26, 12], re: [1, 0.1, 0.1], rp: [-0.5, 0, 0.8], hugR: 0.9, /* he leans in as he shouts, and a fist left over his feet is then behind his head */ bow: 0.12, twist: -0.25, fist: 1, face: 'shout', k: 1 }),
  point: (g) => pose({ l: [-g.X, g.W, 10], r: [8, g.S - 2, 52], re: [0.6, -1, 0], rp: FLOOR, bow: 0.2, twist: -0.3, fist: 0.7, face: 'anger', k: 0.9 }),
  jabs: (g) => pose({ l: [-11, g.S - 14, 27], r: [11, g.S - 9, 30], lp: SELF, rp: SELF, hug: 0.6, bow: 0.16, drop: -5, fist: 1, face: 'snarl', k: 0.7 }), // fighting it along with them, in the air
  smoke: (g) => pose({ l: [6, g.S - 33, 17], r: [6, g.H - 25, 22], le: OUT, re: [0.5, -1, 0.1], lp: ME, rp: ME, hugR: 1, bow: 0.02, push: 2, face: 'tired', k: 0.6 }),
  flick: (g) => pose({ l: [6, g.S - 33, 17], r: [19, g.S - 26, 25], le: OUT, re: [0.6, -1, 0], lp: ME, push: 2, face: 'tired', k: 0.6 }),
  // the two in the middle
  guard: (g, v) => pose({ l: [-10 - 6 * v, g.H - 23 - 17 * v, 31 - 2 * v], r: [10 + 6 * v, g.H - 25 - 19 * v, 24], lp: SELF, rp: SELF, hug: 1, bow: 0.2, drop: -8, round: 3, crane: 0.1, pitch: 0.18, twist: -0.22, fist: 1, wide: 5, fore: 13, face: 'suspicious', k: 0.7 }),
  open: (g, v) => pose({ l: [-21 - 6 * v, g.S - 24, 27], r: [20 + 7 * v, g.S - 28, 23], lp: SELF, rp: SELF, bow: 0.1, drop: -7, round: 2, crane: 0.1, pitch: 0.02, twist: -0.1, fist: 0.85, wide: 5, fore: 11, face: 'startled', k: 0.6 }), // the hands are not where they ought to be
  loose: (g, v) => pose({ l: [-24, g.W + 14 + 12 * v, 24], r: [24, g.W + 10, 19], bow: 0.16, drop: -5, round: 3, crane: 0.12, pitch: 0.1, twist: -0.12, fist: 0.6, wide: 5, fore: 10, face: 'glare', k: 0.6 }),
  taunt: (g) => pose({ l: [-47, g.S - 22, 22], r: [47, g.S - 24, 20], le: [0.8, -0.6, -0.6], re: [0.8, -0.6, -0.6], lp: [0, 0.7, 0.7], rp: [0, 0.7, 0.7], bow: -0.1, push: 3, pitch: -0.2, wide: 4, fore: 4, face: 'smirk', k: 1.1 }),
  wind: (g, v) => (v < 0.5 ? pose({ l: [-10, g.H - 26, 28], r: [35, g.S - 13, -12], re: [1, -0.2, -0.8], lp: SELF, rp: FLOOR, hug: 1, bow: 0.14, drop: -12, twist: 0.62, lean: -0.07, pitch: 0.12, fist: 1, wide: 6, fore: 15, face: 'anger', k: 0.9 }) : pose({ l: [-35, g.S - 13, -12], r: [10, g.H - 26, 28], le: [1, -0.2, -0.8], lp: FLOOR, rp: SELF, hug: 1, bow: 0.14, drop: -12, twist: -0.62, lean: 0.07, pitch: 0.12, fist: 1, wide: 6, fore: 15, face: 'anger', k: 0.9 })),
  hit: (g, v) => { const f = v % 0.5, low = f >= 0.3, y = low ? g.W + 22 : g.H - 14, z = 52, E = f < 0.15 ? [0.7, -0.8, -0.2] : [1, 0.05, -0.25]; /* the place itself is `strikeOf`'s */ return v < 0.5 ? pose({ l: [-11, g.H - 26, 22], r: [-2, y, z], re: E, lp: SELF, rp: FLOOR, hug: 1, bow: low ? 0.5 : 0.34, drop: low ? -19 : -11, twist: -0.85, lean: 0.09, push: 5, pitch: 0.05, turn: 0.5, fist: 1, wide: 7, fore: 24, face: 'snarl', k: 1.1 }) : pose({ l: [2, y, z], r: [11, g.H - 26, 22], le: E, lp: FLOOR, rp: SELF, hug: 1, bow: low ? 0.5 : 0.34, drop: low ? -19 : -11, twist: 0.6, lean: -0.09, push: 5, turn: -0.45, fist: 1, wide: 7, fore: 24, face: 'snarl', k: 1.1 }); },
  reach: (g) => pose({ l: [-21, g.S - 14, clamp(g.far - 12, 20, 48)], r: [21, g.S - 20, clamp(g.far - 14, 20, 46)] /* as far as the front of him and no further: at arm's length whatever the gap, a hand went over his shoulder and stood out of his back */, lp: [-0.7, -0.7, 0], rp: [-0.7, -0.7, 0], bow: 0.42, drop: -13, push: 2, sway: -13, turn: 0.3, crane: 0.12, pitch: -0.05, wide: 6, fore: 16, face: 'angry', k: 0.9 }),
  hold: (g, v) => pose({ l: [-21, g.S - 20 + 12 * v, clamp(g.far - 10, 20, 52)], r: [22, g.S - 7 - 24 * v, clamp(g.far - 12, 20, 52)] /* on the front of his shoulders, not round behind him: an arm does not bend round a man, it went through him */, le: OUT, re: OUT, bow: 0.36, drop: -13, push: -7, round: 4, crane: 0.1, pitch: 0.16, roll: 0.35, turn: 0.55, sway: -13, lp: [-0.8, 0, -0.6], rp: [-0.8, 0, -0.6], fist: 0.4, wide: 7, fore: 13, face: v < 0.5 ? 'tired' : 'snarl', k: 0.9 }),
  duck: (g, v) => pose({ l: [-11, g.H - 24, 27], r: [11, g.H - 26, 23], lp: SELF, rp: SELF, hug: 1, bow: 0.56, drop: -20, lean: v < 0.5 ? 0.28 : -0.28, sway: v < 0.5 ? -11 : 11, twist: v < 0.5 ? 0.35 : -0.35, pitch: -0.1, fist: 1, wide: 8, fore: 10, face: 'startled', k: 0.7 }),
  slip: (g) => pose({ l: [-20, g.S - 14, 31], r: [23, g.S - 22, 25], lp: SELF, rp: SELF, bow: -0.24, drop: -8, push: 3, pitch: -0.14, fist: 0.6, wide: 5, fore: 8, face: 'startled', k: 0.8 }),
  missed: (g) => pose({ l: [-34, g.W + 6, 22], r: [8, g.W + 4, 58], rp: FLOOR, bow: 0.62, drop: -17, twist: -0.7, lean: 0.16, pitch: -0.2, fist: 0.8, wide: 7, fore: 30, face: 'startled', k: 0.5 }),
  reel: (g, v) => { const s = v < 0.5 ? 1 : -1; return pose({ l: [-38, g.S - 20, 10], r: [36, g.S - 32, 16], le: FLUNG, re: FLUNG, bow: -0.2, drop: -12, lean: -0.26 * s, twist: 0.7 * s, carry: 1, pitch: -0.2, turn: 1.35 * s, sway: 5 * s, roll: 0.3 * s, lp: [-0.3, -0.6, 0.7], rp: [-0.3, -0.6, 0.7], wide: 6, fore: -6, face: 'pain', k: 1 }); },
  snap: (g) => pose({ l: [-33, g.S - 18, 18], r: [31, g.S - 26, 22], le: FLUNG, re: FLUNG, lp: [-0.3, -0.6, 0.7], rp: [-0.3, -0.6, 0.7], bow: -0.4, drop: -10, crane: -0.12, pitch: -0.72, push: 9, wide: 6, fore: -6, face: 'pain', k: 1 }), // straight back
  daze: (g, v) => pose({ l: [-24, g.W + 18, 17], r: [22, g.S - 30, 21], lp: SELF, rp: SELF, bow: 0.06, drop: -8, round: 2, crane: 0.08, pitch: -0.16, turn: v < 0.5 ? 0.3 : -0.3, roll: v < 0.5 ? 0.16 : -0.16, fist: 0.6, wide: 6, fore: 4, face: 'tired', k: 1.2 }), // still up, and not sure where
  fold: (g) => pose({ l: [7, g.W + 12, 21], r: [-6, g.W + 17, 23], le: OUT, re: OUT, lp: ME, rp: ME, bow: 0.66, drop: -14, push: -7, round: 5, pitch: 0.2, wide: 4, fore: 5, face: 'pain', k: 1 }),
  spent: (g) => pose({ l: [-13, 51, 21], r: [13, 51, 21], le: [0.8, 0.2, -0.3], re: [0.8, 0.2, -0.3], lp: [0, -0.5, -0.9], rp: [0, -0.5, -0.9], bow: 0.95, drop: -10, push: -13, round: 4, pitch: -0.25, wide: 5, face: 'tired', k: 1.2 }),
  heave: (g) => pose({ l: [-g.X + 3, g.W + 8, 3], r: [g.X - 3, g.W + 8, 3], le: BACK, re: BACK, bow: -0.06, push: 4, pitch: -0.42, face: 'tired', k: 1.2 }),
  knee: (g) => pose({ l: [-15, 47, 26], r: [21, 6, 24], le: OUT, lp: FLOOR, rp: ME, bow: 0.62, drop: -g.W * 0.52, push: -6, pitch: 0.24, wide: 3, fore: 34, face: 'pain', k: 0.7 }),
  sit: (g) => pose({ l: [-17, 52, 36], r: [17, 50, 38], le: OUT, re: OUT, lp: FLOOR, rp: FLOOR, bow: 0.42, drop: -g.W + 13, push: -24, round: 4, pitch: 0.28, wide: 6, fore: 2, ahead: 24, face: 'tired', k: 1.2 }),
  down: (g) => pose({ l: [-46, g.S - 6, 6], r: [34, g.S - 34, 12], le: FLUNG, re: FLUNG, bow: 0.05, pitch: -0.12, roll: 0.4, drop: -4, fall: 1, wide: 8, face: 'tired', k: 1.2, shut: 1 }),
  give: (g) => pose({ l: [-g.X, g.W - 4, 5], r: [6, g.W + 12, 46], rp: [-0.7, 0.7, 0], bow: 0.42, drop: -9, pitch: 0.1, twist: -0.2, fore: 10, face: 'deadpan' }), // a hand held out to somebody on the floor
  embrace: (g) => pose({ l: [-12, g.S - 16, clamp(g.far + 11, 20, 50)], r: [13, g.S + 2, clamp(g.far + 9, 20, 50)], le: OUT, re: OUT, bow: 0.16, drop: -4, pitch: 0.14, roll: 0.3, turn: 0.4, sway: -13, lp: [-0.7, 0, -0.7], rp: [-0.7, 0, -0.7], face: 'sorrow', k: 0.6 }),
  // Monday
  desk: () => pose({ l: [-14, 79, 37], r: [14, 79, 37], lp: FLOOR, rp: FLOOR, bow: 0.16, drop: 0, seat: 46, round: 4, pitch: 0.12, crane: 0.12, ahead: 22, wide: 2, face: 'tired', k: 0.7 }),
  basin: () => pose({ l: [-9, 93, 30], r: [9, 93, 30], lp: FLOOR, rp: FLOOR, bow: 0.46, drop: -6, push: -6, round: 4, pitch: -0.2, wide: 3, face: 'tired', k: 1 }),
};
const FLAT = ['drop', 'bow', 'lean', 'twist', 'round', 'push', 'crane', 'pitch', 'turn', 'roll', 'sway', 'fall', 'fist', 'wide', 'fore', 'hug', 'hugR', 'carry', 'held'], SETS = ['l', 'r', 'le', 're', 'lp', 'rp'];
const over = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const o = { faces: [[a.face, a.k * (1 - k)], [b.face, b.k * k]], ahead: lerp(a.ahead ?? 0, b.ahead ?? 0, k), shut: lerp(a.shut ?? 0, b.shut ?? 0, k), seat: b.seat ?? a.seat }; for (const n of FLAT) o[n] = lerp(a[n], b[n], k); for (const n of SETS) o[n] = a[n].map((v, i) => lerp(v, b[n][i], k)); return o; };
const gauge = (rig, far, person) => ({ H: rig.HD[1], S: rig.shoulderY, W: rig.hipY, X: max(24, rig.clear[1] + 4), Z: person ? hullOf(rig, person).rows[2][2] : 16 /* how far ahead of him the front of his chest is */, far: far / rig.scale });

const rests = new WeakMap(), own = (person) => { let r = rests.get(person); if (!r) rests.set(person, (r = restOf(person))); return r; }; // how somebody stands never changes, and working it out was most of a frame; nothing below writes into it
/** A pose of ours as the sculptor's: somebody at x, z turned by yaw, on `feet`. */
function posed(m, a, { x, z, yaw, feet, look = null, eyes = null, lift = 7, breath = 0, mouth = 0, extra = 0, talk = 0 }) {
  const { rig, person } = m, w = rig.scale; let q = { ...own(person), x, z, yaw, foot: footing(feet, rig, x, z, yaw, lift) };
  Object.assign(q, { drop: a.drop + (a.seat ? -(rig.hipY - a.seat / w - 11) : 0) + 0.35 * breath, bow: a.bow - 0.02 * breath, lean: a.lean, twist: a.twist, hipTwist: 0.42 * a.twist, round: a.round, push: a.push, crane: a.crane, headPitch: a.pitch + extra, headYaw: a.turn - 0.7 * a.twist, headRoll: a.roll, sway: a.sway, curl: [a.fist, a.fist], weight: 0, shrug: [0.9 * breath * (a.bow > 0.5 ? 1.5 : 0.6), 0.9 * breath * (a.bow > 0.5 ? 1.5 : 0.6)] });
  if (a.ahead) q.foot = q.foot.map((f) => ({ ...f, z: f.z + a.ahead, p: -0.12 }));
  if (look !== null) { const to = wrap(look[0] - yaw) - a.twist * 1.3, lim = clamp(to, -1.15, 1.15) * (1 - abs(clamp(a.roll * 2, -1, 1)) * 0.8); q.headYaw = lim * 0.8 + a.turn * 0.5; q.headPitch += look[1]; q.gaze = [clamp(to - q.headYaw, -0.45, 0.45), 0]; }
  if (eyes) q.gaze = eyes;
  const round = 1.42 * a.twist * (a.carry ?? 0), cr = cos(round), sr = sin(round); q.reach = [a.l, a.r].map((p, i) => ({ on: 'feet', at: [p[0] * cr + p[2] * sr, p[1] + 0.7 * breath, p[2] * cr - p[0] * sr], elbow: i ? a.re : a.le })); q.palm = [a.lp, a.rp]; q.hinge = true; // hands that are thrown about: a wrist turns from where the elbow leaves it, and never the far way round
  for (const [f, k] of a.faces ?? [[a.face, a.k]]) if (k > 0.02) q = feel(q, f === 'pain' ? 'sorrow' : f, f === 'pain' ? 1.2 * k : k); if (a.faces ? a.faces.some(([f, k]) => f === 'pain' && k > 0.3) : a.face === 'pain') { q.open = q.open.map((v) => v * 0.45); q.jaw = max(q.jaw, 0.18); }
  q.jaw = clamp(max(q.jaw, mouth, talk * (0.1 + 0.16 * abs(sin(17 * talk + breath * 3)))), 0, 0.55); q.blink = max(q.blink ?? 0, a.shut ?? 0); return q;
}
export const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));

/** Two feet under a man whose place at any time is `body(t)` -> [x, z, yaw, how wide he stands, how far one foot is ahead]: each stands still, then goes in one step to where he will be. */
export function feetAt(rig, body, t, gait = 0.5) {
  return [0, 1].map((i) => {
    const u = t / gait + i / 2, k = floor(u), f = clamp((u - k) / 0.42), t0 = (k - i / 2) * gait, spot = (n) => { const [x, z, yaw, wide = 0, fore = 0] = body(t0 + (0.7 + n) * gait), s = (i ? 1 : -1) * (abs(rig.ankle(1)[0]) + wide) * rig.scale, a = (i ? -1 : 1) * fore * rig.scale * 0.5; return [x + s * cos(yaw) + a * sin(yaw), z - s * sin(yaw) + a * cos(yaw)]; };
    const a = spot(-1), b = spot(0), e = f * f * (3 - 2 * f), far = hypot(b[0] - a[0], b[1] - a[1]); return { x: lerp(a[0], b[0], e), z: lerp(a[1], b[1], e), k: f < 1 && far > 1.5 ? f : 1, far };
  });
}

// ---- the fight, written out
const keyAt = (l, t) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].t <= t) a = m + 1; else b = m; } return a - 1; };
const track = (l, t) => { const i = keyAt(l, t); if (i < 0) return l[0].v; const k = l[i], p = l[i - 1]; return p ? lerp(p.v, k.v, k.even ? clamp((t - k.t) / k.d) : smooth(0, 1, (t - k.t) / k.d)) : k.v; };
const push = (l, t, d, v, more) => { while (l.length > 1 && l.at(-1).t >= t - 0.02) l.pop(); const last = l.at(-1); if (last) last.d = min(last.d, max(0.03, t - last.t)); l.push({ t, d, v, ...more }); };
/** A bout from second `from` to `to`. `hits`: { t, w, snare } the score predicts; `loud` 0..1; `mode`: circle, fight, grapple, after; `r` how big the floor is; `men`: the two, as cast.mjs has them, for how far each can reach. */
export function boutOf({ from, to, hits, loud, mode, r, seed, bar, men, cramped = false }) {
  const H = (...n) => hash(seed * 3.1 + n.reduce((a, x, i) => a + x * (i * 7.7 + 1.3), 0), 4.7), A = [], B = [], gap = [], turn = [], cx = [], cz = [], blows = [], both = [A, B];
  const say = (who, t, d, pose, v = H(t * 9, who)) => push(both[who], t, d, 0, { pose, w: v }), strong = ((l) => (l.length > (to - from) / 1.6 ? l : hits.filter((h) => h.w > 0.4)))(hits.filter((h) => h.w > 0.8)); // a song without drums is struck on its notes
  const home = mode === 'after' ? 'spent' : 'loose'; push(A, from - 9, 1, 0, { pose: home, w: H(1) }); push(B, from - 9, 1, 0, { pose: mode === 'after' ? (H(2) < 0.5 ? 'sit' : 'down') : 'guard', w: H(3) });
  push(gap, from - 9, 1, mode === 'after' ? 165 : 150); push(cx, from - 9, 1, 0); push(cz, from - 9, 1, 0);
  // which way round they go: until a snare, and then usually the other way
  const th0 = cramped ? (H(5) < 0.5 ? PI / 2 : -PI / 2) : null; /* where there is no room round them they stand across the view, and stay so */ let th = th0 ?? 6.28 * H(5), way = H(6) < 0.5 ? 1 : -1, last = from; push(turn, from - 9, 1, th); const near = thick(men[0]) + thick(men[1]) + 5, rate = mode === 'after' ? 0 : lerp(0.12, 0.3, loud), turns = [...hits.filter((h) => h.snare && h.w > 0.5).map((h) => h.t), to + 4];
  const calm = (t) => blows.some((b) => t > b.t - 0.75 && t < b.t + 0.55), circle = () => { for (const t of turns) { if (t - last < 0.42) continue; for (let u = last; u < t - 0.02; u += 0.25) { const n = min(t, u + 0.25), g = n - u; if (!calm(u)) th += way * rate * g; if (th0 !== null) th = clamp(th, th0 - 0.4, th0 + 0.4); push(turn, u, g, th, { even: 1 }); } last = t; if (H(t * 3, 7) < 0.8) way = -way; } }; // nobody goes round anybody while he is hitting him
  if (mode === 'after') { // whatever it was, it is over
    let t = from + 2 + 2 * H(8); const sitting = B[0].pose === 'sit'; if (H(9) < 0.75) say(0, t, 1.6, 'heave'); t += 4 + 3 * H(10); if (t < to - 6 && H(11) < 0.7) { say(0, t, 1.4, 'give'); push(gap, t, 2.2, sitting ? 100 : 118); if (H(12) < 0.6) { say(1, t + 1.6, 1.4, 'knee'); say(1, t + 3.3, 1.2, 'spent'); push(gap, t + 3.2, 1.8, 44); say(0, t + 4.4, 1.2, 'embrace'); say(1, t + 4.6, 1.2, 'embrace'); } else say(0, t + 3, 1.3, 'hang'); }
    circle(); return { A, B, gap, turn, cx, cz, blows, mode, near };
  }
  const span = bar * max(1, round((loud > 0.6 ? 2.6 : 3) / bar)); let p = from - 0.8 /* an exchange begins ahead of the bar, so that the bar's first beat can be the blow */, n = 0, heat = 0, before = '';
  for (; p < to - 0.5; p += span, n++) {
    const e = min(to, p + span), len = e - p, final = e > to - 0.5, x = H(n, 20), can = strong.filter((h) => h.t > max(p + 0.75, from + 0.62) && h.t < e - 0.35), push2 = (d) => { const a = 6.28 * H(n, 31); push(cx, p + len * 0.3, len * 0.6, sin(a) * r * 0.28 * d); push(cz, p + len * 0.3, len * 0.6, cos(a) * r * 0.28 * d); };
    let act = mode === 'grapple' ? (x < 0.42 ? 'hold' : 'trade') : mode === 'circle' ? (x < 0.6 ? 'trade' : x < 0.74 ? 'feint' : x < 0.88 ? 'miss' : 'stalk') : x < 0.76 ? 'trade' : x < 0.88 ? 'hold' : 'miss';
    if (act === before && act !== 'trade') act = 'trade'; if (!can.length && act !== 'stalk') act = 'stalk'; if (final && mode === 'fight' && can.length && H(40) < 0.35 + 0.4 * loud) act = 'finish'; before = act; push2(1);
    const who = H(n, 21) < 0.5 ? 0 : 1, o = 1 - who, pick = can[min(can.length - 1, floor((act === 'trade' ? 0.45 * H(n, 22) : 0.35 + 0.5 * H(n, 22)) * can.length))];
    if (act === 'stalk') { heat = 0; push(gap, p, min(1.6, len), 125 + 50 * H(n, 23)); say(who, p + 0.2, 0.7, H(n, 24) < 0.3 ? 'taunt' : 'loose'); say(o, p + 0.35, 0.8, 'guard'); if (len > 3) say(who, p + len * 0.55, 0.6, 'guard'); continue; }
    if (act === 'feint') { push(gap, max(p, pick.t - 0.7), 0.5, 98); say(who, pick.t - 0.4, 0.3, 'wind'); say(o, pick.t - 0.12, 0.16, 'slip'); say(who, pick.t + 0.05, 0.4, H(n, 25) < 0.4 ? 'taunt' : 'guard'); say(o, pick.t + 0.5, 0.6, 'guard'); push(gap, pick.t, 0.7, 150); continue; }
    if (act === 'miss') { const v = H(n, 26); push(gap, pick.t - 0.6, 0.55, 72); say(who, pick.t - 0.45, 0.28, 'wind', 0.2); say(o, pick.t - 0.16, 0.16, 'duck', v); say(who, pick.t - 0.12, 0.16, 'missed'); say(who, pick.t + 0.55, 0.6, 'guard'); say(o, pick.t + 0.3, 0.45, H(n, 27) < 0.5 ? 'taunt' : 'guard'); push(gap, pick.t + 0.1, 0.9, 135); heat++; continue; }
    if (act === 'hold') { const t = max(p + 0.5, pick.t - 0.1), out = min(e - 0.3, t + 2.2 + 2.5 * H(n, 28)); push(gap, t - 0.5, 0.5, 54); say(who, t - 0.45, 0.4, 'reach'); say(o, t - 0.5, 0.4, 'reach'); say(who, t, 0.25, 'hold'); say(o, t + 0.05, 0.28, 'hold'); for (const h of strong) if (h.t > t + 0.4 && h.t < out - 0.3 && h.t - blowless(both) > 0.7) { say(H(h.t, 29) < 0.5 ? 0 : 1, h.t - 0.05, 0.4, 'hold'); const a = 6.28 * H(h.t, 30), q = r * 0.4; push(cx, h.t - 0.05, 0.6, sin(a) * q); push(cz, h.t - 0.05, 0.6, cos(a) * q); } push(gap, out, 0.5, 120); say(who, out, 0.4, 'reel'); say(o, out + 0.05, 0.4, 'loose'); say(who, out + 0.6, 0.7, 'spent'); heat = 2; continue; }
    // blows that land: one to four of them, each on a hit of the song's, and then the space after them
    const list = [], most = act === 'finish' ? 2 : 1 + floor(3.4 * (0.35 + 0.65 * loud) * H(n, 32) + 0.8); let i = can.indexOf(pick); for (let q = i, lt = -9; q < can.length && list.length < most; q++) if (can[q].t - lt > 0.4) { list.push(can[q]); lt = can[q].t; }
    let hitter = who; const kindOf = (v) => (v % 0.5 < 0.15 ? 'straight' : v % 0.5 < 0.3 ? 'hook' : 'body');
    list.forEach((h, j) => { const heavy = j === list.length - 1, v = H(n, j, 33), kind = kindOf(v), body = kind === 'body'; if (j && H(n, j, 34) < 0.45) hitter = 1 - hitter; const got = 1 - hitter, far = max(near, reachOf(men[hitter], v, men[got]) + frontOf(men[got], body)), side = v < 0.5 ? 1 : -1, keys = []; push(gap, max(p, h.t - (j ? 0.34 : 0.7)), j ? 0.26 : 0.52, far); keys.push(gap.at(-1)); if (!j) say(got, max(p, h.t - 1), 0.3, 'guard'); say(got, h.t - 0.3, 0.2, body ? 'guard' : 'open', body ? 0 : v); say(hitter, h.t - (j ? 0.32 : 0.5), j ? 0.18 : 0.3, 'wind', v); say(hitter, h.t - SWING, SWING, 'hit', v); say(got, h.t, heavy ? 0.2 : 0.15, body ? 'fold' : kind === 'hook' ? 'reel' : 'snap', side > 0 ? 0.2 : 0.8); blows.push({ t: h.t, by: hitter, w: heavy ? 1 : 0.65, body, kind, side, keys }); say(hitter, h.t + 0.24, 0.42, 'guard'); if (!heavy) { say(got, h.t + 0.26, 0.2, 'open', v); push(gap, h.t + 0.02, 0.2, far + 16); keys.push(gap.at(-1)); } else {
      push(gap, h.t + 0.02, 0.42, far + 46 + 26 * loud); keys.push(gap.at(-1)); if (act === 'finish') { say(got, h.t + 0.32, 0.62, 'down'); blows.push({ t: h.t + 0.86, by: hitter, w: 0.8, floor: true, got }); say(hitter, h.t + 1.2, 1, H(41) < 0.5 ? 'spent' : 'hang'); } else { const long = h.t + 3.4 < e; say(got, h.t + 0.6, 0.4, body ? 'spent' : long && H(n, 36) < 0.3 ? 'knee' : 'daze', side > 0 ? 0.2 : 0.8); if (long && !body) say(got, h.t + 1.9, 0.6, 'spent'); say(got, min(e - 0.1, h.t + (long ? 3 : 2)), 0.6, 'guard'); } } });
    heat = 2;
  }
  circle(); const { men: two, ...done } = swung({ A, B, gap, turn, cx, cz, blows, mode, near, men }); return done;
}
const blowless = (both) => max(both[0].at(-1).t, both[1].at(-1).t);
const SWING = 0.13; // seconds from as far back as it goes to the other man's face
/** How deep somebody is from the middle to the front of him; how far ahead of his feet a fist of his gets in a swing of that kind; and how far ahead of his feet is what it lands on. All in the room's centimetres. */
const thick = (m) => max(...hullOf(m.rig, m.person).rows.slice(0, 3).map((r) => r[2])) * m.rig.scale;
const reachOf = ({ rig, person }, v, he) => { const low = v % 0.5 >= 0.3, T = rig.shoulderY - rig.spineY, S = rig.scale, bow = low ? 0.5 : 0.34, L = S * ((v % 0.5 < 0.15 ? 0.9 : 0.8) * (rig.UA + rig.FA) + 9 * person.build.hands), up = S * (rig.shoulderY - (low ? 19 : 11) - T * (1 - Math.cos(bow))) - he.rig.scale * (low ? he.rig.hipY + 0.5 * he.rig.T - 8 : he.rig.HD[1] - 16); return S * (T * sin(bow) + 3 + 0.55 * abs(rig.shoulder(1)[0])) + Math.sqrt(max(L * L * 0.2, L * L - up * up)); };
const frontOf = (m, body) => { const { rig } = m, h = hullOf(rig, m.person); return rig.scale * (body ? h.rows[1][2] + 4 : (rig.HD[1] - rig.spineY) * sin(0.13) + rig.HD[2] + 0.7 * h.head.r[2]); };
/** The time their bodies keep: on a blow it all but stands still for a few frames, fist against face, and then runs to catch up. */
export function stopped(b, t) { const x = b.blows.findLast((q) => q.t <= t && !q.floor); if (!x) return t; const h = 0.05 + 0.045 * x.w, a = t - x.t, e = 0.16; return a < h ? x.t + 0.06 * a : a < h + e ? x.t + lerp(0.06 * h, h + e, (a - h) / e) : t; }
const swung = (b) => { for (const x of b.blows) { if (!x.keys) continue; const { keys } = x; delete x.keys; for (let n = 0; n < 3; n++) { const m = b.men[x.by], o = b.men[1 - x.by], r = raw(b, x.by, m, x.t, [0, 0]), there = strikeOf(o, poseOf(o.rig, raw(b, 1 - x.by, o, x.t, [0, 0]).q), x, [r.x, r.z]).at, B = poseOf(m.rig, r.q), s = x.side, S = put(B, CHEST, m.rig.shoulder(s)), L = m.rig.scale * ((x.kind === 'straight' ? 0.93 : 0.84) * (m.rig.UA + m.rig.FA) * m.rig.armK(s) + 7 * m.person.build.hands), f = [sin(r.yaw), cos(r.yaw)], d = there.map((v, i) => v - S[i]), on = d[0] * f[0] + d[2] * f[1], off = d[0] * f[1] - d[2] * f[0], want = Math.sqrt(max(L * L * 0.1, L * L - d[1] * d[1] - off * off)), by = clamp(want - on, -30, 30); if (abs(by) < 0.5) break; keys.forEach((k) => { k.v = max(b.near, k.v + by); }); } } return b; }; // how far apart they are on each blow is however long that arm is
/** Where the two are at second t, from the middle of the floor: [{ x, z, yaw }, the other], and how far apart. */
export function placesAt(b, t) { const g = max(b.near, track(b.gap, t)), a = track(b.turn, t), x = track(b.cx, t), z = track(b.cz, t); return { g, two: [-1, 1].map((s) => ({ x: x + s * sin(a) * g / 2, z: z + s * cos(a) * g / 2, yaw: a + (s > 0 ? PI : 0) })) }; }
const moment = (keys, t, g) => { const i = keyAt(keys, t), k = keys[max(0, i)], p = keys[i - 1], now = POSES[k.pose](g, k.w); return p ? over(POSES[p.pose](g, p.w), now, (HOW[k.pose] ?? ((x) => x * x * (3 - 2 * x)))(clamp((t - k.t) / k.d))) : now; };
const HOW = { hit: (x) => x ** 1.9, reel: (x) => 1 - (1 - x) ** 3, snap: (x) => 1 - (1 - x) ** 3, fold: (x) => 1 - (1 - x) ** 2.4 }; // a fist is fastest where it lands, and what it lands on goes at once
/** A fighter before anybody has touched him: the pose alone. */
function raw(b, i, m, t, [ox, oz], { talk = 0, tired = 0 } = {}) {
  const { g, two } = placesAt(b, t), me = two[i], he = two[1 - i], a = { ...moment(b[i ? 'B' : 'A'], t, gauge(m.rig, g, m.person)) }, beat = sin(t * lerp(2.2, 4.4, tired) + i * 2), x = me.x + ox, z = me.z + oz, down = a.fall;
  // what a blow leaves in him: the head goes too far, and comes back, and goes again
  const last = b.blows.findLast((q) => q.t <= t && !q.floor && 1 - q.by === i), age = last ? t - last.t : 9; if (age < 0.9) { const k = last.w * exp(-age * 5.5) * sin(age * 21), s = last.side; if (last.body) { a.bow += 0.14 * k; a.drop -= 5 * k; } else { a.turn += (last.kind === 'hook' ? 0.5 : 0.12) * s * k; a.roll += (last.kind === 'hook' ? 0.34 : 0.1) * s * k; a.pitch -= (last.kind === 'hook' ? 0.12 : 0.42) * k; } }
  const body = (u) => { const q = placesAt(b, u).two[i]; return [q.x + ox, q.z + oz, q.yaw, a.wide, a.fore]; }, feet = feetAt(m.rig, body, t, b.mode === 'after' ? 0.9 : 0.46), step = max(...feet.map((f) => (f.k < 1 ? sin(PI * f.k) * min(1, f.far / 20) : 0)));
  const loose = age < 0.7 ? 1 - age / 0.7 : 0, q = posed(m, { ...a, drop: a.drop - 1.5 * step }, { x, z, yaw: me.yaw, feet, breath: beat * (0.5 + tired), look: a.bow > 0.85 || down > 0.1 || loose > 0.2 ? null : [atan2(he.x - me.x, he.z - me.z), 0], talk });
  if (loose && !last.body) { const k = last.w * loose; q.jaw = max(q.jaw, 0.34 * k); q.skew = (q.skew ?? 0) + (last.kind === 'hook' ? 1.5 : 0.5) * last.side * k; q.pucker = (q.pucker ?? 0) + 0.7 * k; if (age < 0.28) q.blink = 1; }
  if (down > 0.05) q.foot = [{ x: 7, y: 0, z: 0, p: -0.3 * down, turn: 0.5 * down }, { x: 10, y: 0, z: 9 * down, p: -0.3 * down, turn: 0.6 * down }];
  return { q, x, z, yaw: me.yaw, down, hug: a.hug };
}
/** The same, with his bones, kept for as long as it is asked for again: the two look at each other, and at the moment of a blow for as long as it lasts. */
const kept = new WeakMap();
function seen(b, i, m, t, o, how) { let l = kept.get(b); if (!l) kept.set(b, (l = new Map())); const key = [i, t, o, how?.tired].join(); let r = l.get(key); if (!r) { if (l.size > 16) l.clear(); r = raw(b, i, m, t, o, how); r.B = poseOf(m.rig, r.q); l.set(key, r); } return r; }
/** Where a blow lands, on somebody whose bones are B: the middle of the fist against him, and the way it is going, in the room. The side of the jaw, the nose, or under the ribs. `from` [x, z]: where the man who hits stands: a blow to the body lands on the side of him that is turned that way (aimed at his front whichever way he had turned, the arm went across the whole of him and the fist stood out beyond his back). */
export function strikeOf(m, B, blow, from = null) {
  const { rig } = m, h = hullOf(rig, m.person), K = rig.K, s = -blow.side, fist = 5 * m.person.build.hands; // his other side is this one's near one
  if (blow.body && from) { const y = rig.hipY + 0.5 * (rig.shoulderY - rig.hipY), q = back(B, CHEST, [from[0], 0, from[1]], rig.scale), l = Math.hypot(q[0], q[2]) || 1, dx = q[0] / l, dz = q[2] / l, [x, z] = skinAt(h, y, dx, dz); return { at: put(B, CHEST, [x + dx * 0.75 * fist, y, z + dz * 0.75 * fist]), go: way(B, CHEST, [-dx, 0.1, -dz]) }; }
  if (blow.body) { const y = rig.hipY + 0.5 * (rig.shoulderY - rig.hipY), x = s * 7; return { at: put(B, CHEST, [x, y, frontAt(h, x, y) + 0.75 * fist]), go: way(B, CHEST, [-0.35 * s, 0.1, -1]) }; }
  const n = blow.kind === 'hook' ? [0.86 * s, 0, 0.5] : [0.16 * s, 0, 1], p = blow.kind === 'hook' ? [0.80 * s * h.head.r[0], -9 * K, 0.48 * h.head.r[2]] : [s * 1.5 * K, -6.5 * K, h.head.r[2] + 1.5 * K]; return { at: put(B, HEAD, p.map((v, i) => rig.HD[i] + v + n[i] * 0.8 * fist)), go: way(B, HEAD, n.map((v) => -v)) };
}
/** Fighter `i` (0, 1) of a bout, as `troupe.person` takes him: { q, move, x, z, yaw, down }. `men`: both of them; `o` where the middle of the floor is. */
export function fighter(b, i, men, t0, [ox, oy, oz], o = {}) {
  const t = stopped(b, t0), m = men[i], r0 = seen(b, i, m, t, [ox, oz], o), r = { ...r0, q: { ...r0.q, reach: [...r0.q.reach] } }, he = seen(b, 1 - i, men[1 - i], t, [ox, oz], o), foe = r.down > 0.05 || he.down > 0.05 ? null : { m: men[1 - i], B: he.B }; let aim = null;
  const blow = b.blows.find((x) => !x.floor && x.by === i && t > x.t - SWING && t < x.t + 0.24); if (blow) { const u = t - blow.t, then = seen(b, i, m, blow.t, [ox, oz], o), there = strikeOf(men[1 - i], u > 0 ? he.B : seen(b, 1 - i, men[1 - i], blow.t, [ox, oz], o).B, blow, [then.x, then.z]) /* once it has landed it stays on his skin, wherever that goes: left at the place in the room where it landed, it went through a man who folded over it and out of his back */, past = 4 * smooth(0, 0.1, u); aim = { i: blow.side > 0 ? 1 : 0, at: there.at.map((v, n) => v + there.go[n] * past), k: u < 0 ? clamp(1 + u / SWING) ** 1.6 : 1 - smooth(0.12, 0.24, u) }; } // it sinks in a little as he gives, and no further: a fist that went on through where he had been came out of the other side of him, at the camera
  // and then it comes back: left out where it landed, the arm stood in the air while the man it hit turned round into it
  const done = b.blows.find((x) => !x.floor && x.by === i && t > x.t + 0.06 && t < x.t + 0.8); if (done && r.down < 0.05) { const u = t - done.t, k = smooth(0.06, 0.3, u) * (1 - smooth(0.6, 0.8, u)), n = done.side > 0 ? 1 : 0, home = [(n ? 1 : -1) * 12, m.rig.HD[1] - 28, 26]; r.q.reach[n] = { ...r.q.reach[n], at: r.q.reach[n].at.map((v, a) => lerp(v, home[a], k)) }; }
  const struck = b.blows.some((x) => !x.floor && x.by !== i && t > x.t - 0.02 && t < x.t + 0.3); // whoever has just been hit is not kept clear of the man hitting him: for those frames the two are in the same place, and a hand pushed out of it jumps
  if (r.down < 0.05) freed(m, r.q, { hug: r.hug, foe: aim || struck ? null : foe, aim, front: true });
  const d = r.down; return { ...r, move: mul(at(0, oy + 15 * d * m.rig.scale, 0), tip([r.x, 0, r.z], r.yaw, -1.5 * d * d * (3 - 2 * d))) };
}

// ---- those who stand round it
/** What each temper does with itself: [at rest, at rest too, when it is good], how far they lean in, how much they flinch, how much they shout. */
// (nobody round it fights along in the air, and nobody's arm is pumped: both were tried and looked wrong; they lean, bob, flinch and shout, with their arms down)
export const TEMPERS = { provoker: ['hipshand', 'folded', 'taunt', 0.5, 0.2, 0.8], office: ['mouth', 'pockets', 'fistup', 0.7, 0.8, 0.6], wiry: ['folded', 'hang', 'hipshand', 0.9, 0.3, 0.7], heavy: ['folded', 'hang', 'point', 0.2, 0.1, 0.5], nervous: ['pockets', 'mouth', 'crown', -0.5, 1.3, 0.15], regular: ['folded', 'hipshand', 'fistup', 0.5, 0.2, 0.8], folded: ['smoke', 'folded', 'point', 0.2, 0.2, 0.3], old: ['pockets', 'smoke', 'pockets', 0.3, 0.3, 0.05], shouter: ['hang', 'hipshand', 'cup', 1, 0.4, 1.4], still: ['hang', 'hang', 'hang', 0, 0, 0] };
const LOW = new Set(['pockets', 'hang', 'hipshand', 'desk', 'basin']); // hands that are nowhere near anything
/** Watcher `m` standing at `p` { x, z, yaw } (the room's own measure), y the floor under him. w: { t, to: [x, z] what is watched, up: how far the crowd is gone 0..1, since: seconds since the last blow, force, lens: [x, z] or null, whom they all look at instead, id, kick, voice, pose?, faces? } */
export function watcher(m, p, y, w) {
  const h = (k) => hash(w.id * 5.3 + 1.7, k), T = TEMPERS[m.temper], still = m.temper === 'still', G = gauge(m.rig, 100, m.person), t = w.t, slow = 5 + 7 * h(1), k = floor(t / slow + h(2)), f = (t / slow + h(2) - k) * slow;
  const big = m.person.build.belly > 15 || m.person.build.waist > 22 /* a big man does not fold his arms: over a belly they never looked right, so his hang */, calm = (n) => { const c = w.pose ? w.pose : h(n * 3.1 + 11) < 0.62 ? T[0] : T[1]; return c === 'folded' && big ? 'hang' : c; }, base = still ? POSES.hang(G) : over(POSES[calm(k - 1)](G, h(3)), POSES[calm(k)](G, h(3)), smooth(0, 0.9 + h(4), f)); // every so often they shift, and stand otherwise
  const go = still || w.pose ? 0 : clamp((w.up * (0.75 + 0.5 * h(5)) * T[5] - 0.32 + 0.22 * sin(t * (0.5 + 0.4 * h(6)) + 6 * h(7))) * 2.2), late = w.since - 0.05 - 0.13 * h(8), hit = late > 0 && !still ? Math.exp(-late * 2.4) * smooth(0, 0.09, late) * w.force : 0;
  let a = over(base, POSES[T[2]](G, h(9)), smooth(0.25, 0.75, go)) /* one or the other: half way between folded arms and a fist in the air is a hand held in front of his own face */; const lean = still ? 0 : T[3] * (0.05 + 0.2 * w.up) * (0.6 + 0.4 * sin(t * 0.7 + 9 * h(10))), flinch = hit * T[4], pump = go * sin(t * (5 + 2 * h(11)) + 6 * h(12)); a = { ...a, bow: a.bow + lean * 0.8 - 0.3 * flinch + 0.12 * hit * T[3], drop: a.drop - 4 * hit - 2.6 * w.kick * (0.5 + h(13)) * (still ? 0 : 1) - 2 * go * abs(pump), twist: a.twist + 0.16 * flinch * (h(14) < 0.5 ? 1 : -1) };
  // the nervous walk up and down behind the others; a glance goes to the one beside
  const pace = m.temper === 'nervous' && p.row && !w.pose ? 34 : 0, body = (u) => { const s = pace * sin(u * 0.55 + 6 * h(15)); return [p.x + s * cos(p.yaw), p.z - s * sin(p.yaw), p.yaw, 1 + 3 * h(16), 4 * (h(17) - 0.5)]; }, [x, z] = body(t), feet = feetAt(m.rig, body, t, 0.95);
  const glance = still || w.pose ? 0 : smooth(0.88, 0.94, sin(t * (0.42 + 0.2 * h(18)) + 6 * h(19))) * (1 - hit), see = w.lens ?? w.to, dir = atan2(see[0] - x, see[1] - z), look = [wrap(dir - p.yaw) * (1 - glance) + p.yaw + glance * (h(20) < 0.5 ? 1.05 : -1.05), w.lens ? 0 : 0.05 * (1 - glance)];
  const q = posed(m, a, { x, z, yaw: p.yaw + (still || w.pose ? 0 : 0.12 * sin(t * 0.31 + 5 * h(21))), feet, breath: sin(t * (1.3 + 0.6 * h(22)) + 6 * h(23)) * (still ? 0.15 : 0.7), look: w.pose && !w.lens ? null : look, talk: w.voice ?? 0, mouth: go * 0.3 * (0.5 + 0.5 * pump) + 0.2 * hit * T[4] }); if (!still && !(go < 0.02 && LOW.has(calm(k)) && LOW.has(calm(k - 1)))) freed(m, q, { hug: a.hug, hugR: a.hugR, tries: 1, give: 1 - a.held }); // the rows behind too: a hand at a mouth has to go where the mouth went
  if (hit > 0.05) { const l = m.temper === 'nervous' || m.temper === 'office' ? 'fear' : T[5] > 0.6 ? 'shout' : 'startled', o = feel(q, l, min(1, hit)); Object.assign(q, { ...o, jaw: max(o.jaw, q.jaw) }); }
  if (!still) q.blink = max(q.blink ?? 0, sin(t * 0.9 + 40 * h(24)) > 0.985 ? 1 : 0); else q.blink = 0;
  return { q, x, z, yaw: p.yaw, down: 0, move: at(0, y, 0), hand: calm(k) === 'smoke' && go < 0.3 && !still, give: still ? 0 : 1 - a.held };
}
