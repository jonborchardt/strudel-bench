// boxing-spatial: boxing.mjs in true 3D. The fight is that world's own (its init and step run here unchanged: read its
// header for what every part does); what is new is that the two are sculptures (limner-spatial) in a ring in a hall,
// and that a blow has a way to come:
//   a kick, a snare   the score says when (troupe.mjs dueOf): the glove leaves the guard a sixth of a second ahead and is
//                     on the other on the beat, the whole body turned in behind it; the hit that sounds folds or snaps
//                     the one who takes it, and throws the sweat off them. A hit nobody predicted lands at once
//   hats              the pair circle each other a step at a time, on feet that stay where they are put
//   the bass          throws the stand from side to side; a riser and the knockout get it on its feet, arms up
//   the lead          flashbulbs in the stand; the pad and the fx, the rig
//   a boundary        the round changes on the boards round the hall, and the camera moves on to another place
//   the last bar      the punch that ends it: one goes down flat, the other's arms go up
// The camera is one camera through one hall: a place of its own for every eight bars, travelled between, a function of
// the song's clock alone. draw() reads the state and changes nothing (viewOf). Without WebGL2 or workers (Node, an old
// browser) the flat world's own picture is drawn instead.
import flat from './boxing.mjs';
import { clamp, lerp, ease, rgb } from './kit.mjs';
import { createTroupe, itemsFor, smooth, hash, at, mul, tip, facing, along, on, planted, stepFeet, footing, beside, dueOf, untilNext, AIR } from './troupe.mjs';
import { personOf, rigOf, restOf, feel, folk, BONES } from './limner-spatial.mjs';
import { ringOf, lamps, LAMPS, crowd, GROUPS, ROWS, seat, stool, glove, sign, board, RED, BLUE, IVORY, RIG } from './boxing-spatial/arena.mjs';

const { sin, cos, PI, abs, min, max, floor, sqrt, exp } = Math;
const GAP = 98, CLINCH = 46, CORNER = 268, STOOL = 46, AHEAD = 0.17, GLOVE = 19; // cm: how far apart they stand, and in a clinch; the stools from the middle and how high; seconds a glove is on its way; from a wrist to the front of a glove
const HANDS = [BONES.indexOf('handL'), BONES.indexOf('handR')], EIGHT = 8;

// ---- the two of them: whoever the seed makes, built as boxers and dressed for it
const HEADS = ['buzz', 'crop', 'none', 'buzz', 'receding'];
export function boxerOf(seedN, corner) {
  const n = seedN * 2 + corner, p = folk(300 + n, 'human', 'masculine', 25 + floor(hash(n, 2) * 9)), big = hash(n, 5), color = corner ? BLUE : RED;
  return personOf({ ...p, build: { ...p.build, legs: 1.06 + 0.06 * big, trunk: 1.02, arms: 1.06, head: 0.87, hands: 0.8, feet: 0.98, neck: 11, neckR: 8.6 + big, shoulders: 24.5 + 2.5 * big, chest: 23.5 + 2.5 * big, waist: 18 + 2 * big, hips: 18.5 + 1.5 * big, belly: 11.5 + big, chestDepth: 14.5 + big, hipDepth: 15.5, stride: 10, thigh: 9.8 + big, shin: 7 + 0.6 * big, armR: 5.6 + 0.8 * big, headForward: 4, bust: 0, stoop: 0, sides: 0, seat: 0.3, slope: 0.3, delts: 1, pecs: 0.9, lats: 0.9, biceps: 1, calf: 0.8, forearm: 1.1, definition: 0.9, scale: 1 },
    hair: { ...p.hair, style: HEADS[floor(hash(n, 3) * HEADS.length)] }, hat: { style: 'none' }, glasses: { style: 'none' }, ears: { ...p.ears, hoops: 0 }, prop: { style: 'none' },
    outfit: { style: 'bare', leg: 0.44, wide: 0.55, legs: color, boots: IVORY, soles: '#8a8a90', socks: IVORY, sock: 0.55, belt: IVORY, chain: false, tie: false }, stance: { open: [0.72, 0.7] } });
}

// ---- where they are
const dirOf = (a) => [cos(a), -sin(a)]; // the pair's own line across the ring, from red to blue
/** How somebody stands this moment: x, z on the floor, the way they face, and how far the blow they took has moved them. */
function placeOf(s, f) {
  const [dx, dz] = dirOf(PI / -4 + s.turn), loser = f === s[s.lose], down = loser ? s.fall : 0, out = lerp(GAP, CLINCH, s.clinch) / 2 + (loser ? 26 : 0) * down, back = (f.takes === 'head' ? 9 : 13) * f.fold * (1 - down);
  const k = smooth(0, 1, s.sit), [cx, cz] = dirOf(PI / -4), r = lerp(out, CORNER, k), x = -f.dir * r * lerp(dx, cx, k), z = -f.dir * r * lerp(dz, cz, k);
  return { x, z, yaw: Math.atan2(-x, -z), back, down };
}
const goalsOf = (s, f, p) => { const w = lerp(12, 17, s.sit), l = lerp(15, 0, s.sit), o = lerp(0, 40, s.sit); return [beside(p.x, p.z, p.yaw, -w, o - l), beside(p.x, p.z, p.yaw, w, o + l)]; }; // the left foot forward; on the stool, both

/** How far out an arm is, and which: on its way to a hit the score knows of, or coming home from one that sounded. */
export function punchOf(s, f) {
  const after = clamp(f.punch * 1.6), red = f === s.a, wait = s.ko ? Infinity : min(untilNext(red ? s.kicks : s.snares, s.cyc, s.cps), f !== s[s.lose] ? (s.end - s.cyc) / s.cps : Infinity), t = wait > 0 ? 1 - wait / AHEAD : 0, before = t > 0 ? t ** 2.2 : 0;
  const cocked = wait > 0 && wait < 0.42 ? smooth(0.42, 0.2, wait) * (1 - before) : 0, coming = before > after, last = f !== s[s.lose] && s.end - s.cyc >= 0 && (s.end - s.cyc) / s.cps < AHEAD;
  return { u: max(after, before), hand: coming || (cocked > 0 && after < 0.2) ? -f.hand : f.hand, cocked, aim: coming ? (last || !red ? 'head' : 'body') : f.aim }; // hand: 1 the front one (their left), -1 the back one
}

function poseOf(s, f, rig, person, p, them) {
  const { u, hand, cocked, aim } = punchOf(s, f), sit = smooth(0, 1, s.sit), up = f === s[s.lose] ? 0 : s.win, down = p.down, head = (f.takes === 'head' || s.ko ? f.fold : 0) * (1 - down), body = f.takes === 'head' ? 0 : f.fold * (1 - down), cl = s.clinch, breath = sin(s.t * lerp(2.4, 4.2, sit) + f.dir), bounce = abs(sin(s.t * 5.2 + f.dir)) * (1 - sit) * (1 - down), stand = (1 - sit) * (1 - down), front = hand > 0;
  const x = p.x - sin(p.yaw) * p.back + sin(p.yaw) * 9 * u * stand, z = p.z - cos(p.yaw) * p.back + cos(p.yaw) * 9 * u * stand, side = hand * f.dir;
  let q = restOf(person, { x, z, yaw: p.yaw, foot: footing(f.feet, rig, x, z, p.yaw) });
  q.twist = (-0.34 + (front ? -0.28 : 0.86) * u - 0.22 * cocked * (front ? -0.6 : 1) - 0.3 * s.wind * (1 - u)) * stand * (1 - 0.8 * cl) * (1 - up); q.hipTwist = 0.45 * q.twist;
  q.drop = lerp(-6 - 3 * bounce - 3 * f.hop - 5 * u - 9 * body - 4 * s.wind, -(rig.hipY - STOOL - 9), sit); q.bow = lerp(0.13 + 0.12 * u + 0.42 * body - 0.22 * head + 0.16 * cl - 0.16 * up, 0.3, sit) + 0.012 * breath; q.push = 5 * u * stand; q.round = 2.5 * stand; q.lean = 0.1 * u * (front ? -1 : 1) - 0.1 * head * side; q.crane = 0.06 * stand;
  q.headYaw = -q.twist * 1.25 + 0.75 * head * side; q.headPitch = 0.12 * stand + 0.18 * body - 0.5 * head - 0.2 * up + 0.12 * sit; q.headRoll = -0.4 * head * side + 0.18 * cl; q.sway = 3 * sin(s.t * 2.6 + f.dir * 2) * stand;
  // the hands: at the guard, on the way to the other, round them, on the knees, or in the air
  const H = rig.HD, guard = [[-9, H[1] - 23, 33], [9, H[1] - 19, 45]], C = cos(p.yaw), S = sin(p.yaw), local = ([a, b, c]) => { const X = a - x, Z = c - z; return [X * C - Z * S, b, X * S + Z * C]; }; // a place in the room, as this body has it
  const far = Math.hypot(them.x - p.x, them.z - p.z), reach = far > 150 ? 78 : far - GLOVE - (aim === 'body' ? 19 : 27), blow = local([p.x + S * reach, aim === 'body' ? them.rig.hipY + 23 : them.rig.HD[1] - 7, p.z + C * reach]);
  q.reach = [0, 1].map((i) => {
    const sd = i ? 1 : -1, mine = (i === 1) === front; let a = guard[i].map((v, k) => v + [0, 1.2 * breath - 6 * body + 5 * head, 0][k]); const to = (b, t) => { a = a.map((v, k) => lerp(v, b[k], t)); };
    if (!i) to([-24, H[1] - 30, -2], s.wind * 0.9); if (mine) to([sd * 17, H[1] - 26, 10], 0.7 * cocked); if (body) to([sd * 7, rig.hipY + 24, 38], 0.75 * body);
    to([sd * 12, H[1] - 22 - (i ? 0 : 16), CLINCH + 8], cl); if (mine) to(blow, u); to([sd * 21, 50, 40], sit); to([sd * 34, H[1] + 34 + 4 * sin(s.t * 7), 8], up);
    return { on: 'feet', at: a, elbow: mine && u > 0.4 ? [0.9, -0.45, -0.3] : [0.5, -1, 0.1] };
  });
  if (down > 0.02) { q.reach = [null, null]; q.arm = [[lerp(0.4, 0.95, down), -0.3, 0.15], [lerp(0.4, 0.8, down), 0.35, 0.1]]; q.fore = [[0.8, 0.2, 0.2], [0.4, 0.9, 0.1]]; q.foot = [{ x: 6, y: 0, z: 0, p: -0.3 * down, turn: 0.4 * down }, { x: 9, y: 0, z: 6 * down, p: -0.3 * down, turn: 0.5 * down }]; q.headRoll = 0.3 * down; q.headPitch = -0.15 * down; q.drop = -3; }
  q = feel(q, sit > 0.5 ? 'tired' : 'anger', 0.8 - 0.8 * up); if (u > 0.05 && !up) q = feel(q, 'snarl', u); if (up > 0.05) q = feel(q, 'joy', up); q.blink = clamp(1.3 * f.fold + down); q.jaw = max(q.jaw, 0.22 * f.fold, 0.1 * down, 0.05 * sit * (1 + breath)); q.gaze = [-0.4 * q.headYaw * (1 - head), 0];
  const move = down > 0.005 ? mul(at(0, 17 * down, 0), tip([p.x, 0, p.z], p.yaw, -1.53 * down * down * (3 - 2 * down))) : null;
  return { q, move, u, hand };
}

// ---- the camera: places round the pair, by where they look from (0 is along the pair's line, from red's back)
export const VIEWS = {
  ringside: { az: 1.5, h: 186, r: 470, y: 108, fov: 0.42 }, inside: { az: 1.2, h: 158, r: 262, y: 128, fov: 0.6 }, high: { az: 1.95, h: 330, r: 500, y: 88, fov: 0.5 },
  shoulder: { az: 0.86, h: 172, r: 244, y: 136, fov: 0.62 }, low: { az: -1.35, h: 104, r: 300, y: 112, fov: 0.62 }, other: { az: 2.28, h: 168, r: 246, y: 134, fov: 0.6 },
};
const ORDER = Object.keys(VIEWS), STOOLS = { az: 1.57, h: 262, r: 520, y: 52, fov: 0.92, fixed: 1 }, OVER = { az: 1.6, h: 126, r: 282, y: 62, fov: 0.94 };
const viewAt = (s, ix, block) => (block === 0 && s.rest[ix] ? STOOLS : VIEWS[ORDER[(s.seedN + ix * 5 + block * (ix % 2 ? 5 : 1) + 6000) % ORDER.length]]);
/** The place the camera is at, `local` bars into section `ix`: it is on its way for the first bar and a half of every eight. */
export function cameraOf(s) {
  const ix = max(0, s.section), local = s.local, rest = s.rest[ix], block = floor(local / EIGHT), start = block * EIGHT, prior = block > 0 ? viewAt(s, ix, block - 1) : ix > 0 ? viewAt(s, ix - 1, max(0, Math.ceil(s.lens[ix - 1] / EIGHT) - 1)) : null, blend = (a, b, k) => { let d = b.az - a.az; d -= 2 * PI * Math.round(d / (2 * PI)); return { az: a.az + d * k, h: lerp(a.h, b.h, k), r: lerp(a.r, b.r, k), y: lerp(a.y, b.y, k), fov: lerp(a.fov, b.fov, k), fixed: lerp(a.fixed ?? 0, b.fixed ?? 0, k) }; };
  let v = viewAt(s, ix, block); if (rest && block === 0 && local > 2) v = blend(STOOLS, VIEWS.inside, smooth(2, 3.5, local)); if (prior) v = blend(prior, v, smooth(0, rest && !block ? 0.8 : 1.5, local - start)); else v = blend({ ...v, r: v.r * 1.25, h: v.h * 1.3 }, v, smooth(0, 4, local));
  if (ix === s.lens.length - 1 && local > s.lastBar) v = blend(v, OVER, smooth(0, 1.2, local - s.lastBar));
  const a = v.az + (0.10 * sin(s.cyc * 0.41) + s.turnCam) * (1 - (v.fixed ?? 0)), side = (s.lose === 'a' ? -1 : 1) * 70 * s.fall, [lx, lz] = dirOf(PI / -4 + s.turn), /* toward whoever is on the floor */ r = v.r * (1 - 0.05 * s.wind), [dx, dz] = dirOf(PI / -4 + a); return { eye: [-dx * r, v.h + 5 * sin(s.cyc * 0.3), -dz * r], at: [lx * side, v.y, lz * side], fov: v.fov, roll: 0 };
}

/** The state as plain numbers: the two and how they stand, the camera, what is in the air. */
export function viewOf(s) {
  const cam = cameraOf(s), places = [s.a, s.b].map((f) => placeOf(s, f)), known = [0, 1].map((i) => rigsOf(s)[i]);
  const people = [s.a, s.b].map((f, i) => ({ key: `boxer:${s.seedN}:${i}`, ...known[i], ...poseOf(s, f, known[i].rig, known[i].person, places[i], { ...places[1 - i], rig: known[1 - i].rig }) }));
  return { cam, people, places, light: [0.42 * cam.eye[0] / 300 + 0.25, 1.25, 0.42 * cam.eye[2] / 300 + 0.1] };
}
const memo = new Map();
const rigsOf = (s) => { let r = memo.get(s.seedN); if (!r) { if (memo.size > 8) memo.clear(); memo.set(s.seedN, (r = [0, 1].map((i) => { const person = boxerOf(s.seedN, i); return { person, rig: rigOf(person) }; }))); } return r; };
export const itemsOf = (s) => rigsOf(s).flatMap(({ person }, i) => itemsFor(`boxer:${s.seedN}:${i}`, person));

// ---- the picture
const troupe = createTroupe('boxing-spatial'); let last = null;
const SET = { shade: [0.13, 0.11, 0.2], back: '#07070c', alpha: 1, fall: 0.8, span: 460, meshes: ringOf };
/** A glove's own axes on a hand as the sculptor has it. */
const fit = (rig, s) => { const w = rig.wrist(s); return new Float32Array([-s * 0.766, -0.643, 0, 0, s * 0.643, -0.766, 0, 0, 0, 0, 1, 0, ...w, 1]); };
function thingsOf(s, v, people) {
  const out = [], { eye } = v.cam, P = troupe.prop, lit = 0.55 + 0.45 * s.glow, warm = [1, 0.93, 0.78];
  // the stand: four groups, each a little out of step; it goes the way the bass throws it and gets up for a riser and the end
  const stood = 26 * s.wind + 30 * clamp(s.ko) + 10 * s.surge, arms = clamp(max(s.ko, 1.15 * s.wind - 0.2)), k = 0.95 + 0.5 * s.glow + 0.4 * s.energy;
  for (let g = 0; g < GROUPS; g++) { const y = stood * (0.6 + 0.8 * hash(g, 4)) + 4 * (0.3 + s.energy) * sin(s.t * (2.7 + 0.5 * g) + g * 2), turn = 0.02 * s.sway * (0.7 + 0.2 * g), m = at(0, y, 0, 1, turn); out.push({ of: P(`crowd${g}`, crowd(g, false)), m, tint: [k, k, k * 1.06], shadow: false }); if (arms > 0.02) out.push({ of: P(`arms${g}`, crowd(g, true)), m: at(0, y - 75 * (1 - arms), 0, 1, turn), tint: [k, k, k * 1.06], shadow: false }); }
  if (s.sit > 0.02) for (const d of [-1, 1]) { const [x, z] = dirOf(PI / -4), g = smooth(0, 0.4, s.sit); out.push({ of: P('stool', stool), m: at(d * x * (CORNER + 6), -52 * (1 - g), d * z * (CORNER + 6), 1, 0.4) }); }
  people.forEach((p, i) => { if (p) for (const n of [0, 1]) { const b = HANDS[n] * 16; out.push({ of: P(`glove${i}`, glove(i ? BLUE : RED)), m: mul(p.bones.subarray(b, b + 16), fit(v.people[i].rig, n ? 1 : -1)) }); } });
  // the rig and the boards
  out.push({ of: P('lamps', lamps), tint: warm.map((c) => c * lit * 1.05) });
  const gold = rgb(44, 0.95, 0.42 + 0.4 * s.bell).map((c) => min(1, c ** (1 / 2.2))); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI + 0.3, R = 1190, m = at(sin(a) * R, 262, cos(a) * R, 1, a + PI); out.push({ of: P('board', board), m, shadow: false }); const [x, y, z] = [sin(a) * (R - 14), 262, cos(a) * (R - 14)]; out.push({ of: P(`round${s.section}`, sign(s.ko > 0.6 ? 'KO' : `ROUND ${max(0, s.section) + 1}`)), m: at(x, y, z, 0.66, a + PI), tint: gold, shadow: false }); }
  for (const p of LAMPS) { out.push({ of: P('beam', AIR.beam), m: along(p, [p[0] * 0.45, 4, p[2] * 0.45], eye, 105), tint: warm, glow: 0.035 + 0.085 * s.glow }); out.push({ of: P('glow', AIR.glow), m: facing(p, eye, 46 + 40 * s.glow), tint: warm, glow: 0.45 * lit }); }
  // flashbulbs, in the stand the lens is looking at
  const away = Math.atan2(-eye[0], -eye[2]); for (const b of s.bulbs) { if (b.life < 0.03) continue; const p = seat(1 + b.row, away + (b.x - 0.5) * 1.5); p[1] += 128; out.push({ of: P('glow', AIR.glow), m: facing(p, eye, 190 * b.life), tint: [0.75, 0.87, 1], glow: 0.8 * b.life }, { of: P('star', AIR.star), m: facing(p, eye, 150 * b.life), glow: 1 }); }
  // the blow: a star where it lands, and the sweat it throws
  if (people.every(Boolean)) for (const b of s.blows) { // nothing lands on nobody: the ring stands empty until they are cut
    const age = s.t - b.t, c = b.p, away1 = [eye[0] - c[0], eye[1] - c[1], eye[2] - c[2]], L = Math.hypot(...away1), near = c.map((q, i) => q + (away1[i] / L) * 30);
    if (age < 0.2) out.push({ of: P('star', AIR.star), m: facing(near, eye, 24 + 110 * sqrt(age) * b.g, undefined, b.t), tint: [1, 0.95, 0.7], glow: (1 - age / 0.2) * 0.95 }, { of: P('glow', AIR.glow), m: facing(near, eye, 75 * b.g), tint: [1, 0.9, 0.7], glow: 0.55 * (1 - age / 0.2) });
    if (age < 0.75) for (let j = 0; j < 26; j++) { const h = (n) => hash(b.t * 17 + j, n) - 0.5, v0 = 170 + 330 * (h(1) + 0.5), dir = [b.d[0] + 1.3 * h(2), 0.35 + 1.1 * (h(3) + 0.5), b.d[1] + 1.3 * h(4)], q = c.map((o, i) => o + dir[i] * v0 * age - (i === 1 ? 490 * age * age : 0)); if (q[1] > 1) out.push({ of: P('glow', AIR.glow), m: facing(q, eye, 1.5 + 2.6 * (h(5) + 0.5)), tint: [0.85, 0.94, 1], glow: 0.95 * (1 - age / 0.75) }); }
  }
  return out;
}

export default {
  name: 'boxing-spatial',
  quality: troupe.quality,
  /** An export waits for both of them, finished, and is drawn at the best there is. */
  async prepare() { if (last) await troupe.finish(itemsOf(last)); else troupe.quality.pin(); },
  release() { troupe.quality.unpin(); },
  // turn, turnCam: how far the pair has gone round, and the camera after it; blows: where the last few landed; kicks, snares: what the
  // score says is coming, as song cycles; end: the knockout's cycle; lens: the sections' bars; local: bars into this one
  init(score, rng, size) {
    const s = flat.init(score, rng, size), sections = score.sections ?? [], z = sections.at(-1);
    Object.assign(s, { turn: 0, turnCam: 0, blows: [], cyc: 0, cps: score.cps ?? 0.5, local: 0 }, heard(s, score, sections, z));
    for (const f of [s.a, s.b]) f.feet = planted(goalsOf(s, f, placeOf(s, f)));
    last = s; troupe.open(itemsOf(s)); return s;
  },
  rescore(s, score) { flat.rescore(s, score); const l = score.sections ?? []; Object.assign(s, { cps: score.cps ?? s.cps }, heard(s, score, l, l.at(-1))); },
  step(s, dt, events, clock) {
    const was = [s.a.hurt, s.b.hurt]; flat.step(s, dt, events, clock);
    s.cyc = clock.cycle; s.local = clock.bar + clock.barPhase; s.turn = ease(s.turn, (s.c / 520) * 0.8 * (1 - s.fall), 9, dt); s.turnCam = ease(s.turnCam, s.turn, 0.8, dt);
    [s.a, s.b].forEach((f, i) => { if (f.hurt <= was[i]) return; const p = placeOf(s, f), g = rigsOf(s)[i].rig, d = [-sin(p.yaw), -cos(p.yaw)], head = f.takes === 'head' || s.ko > 0; s.blows.push({ t: s.t, g: head ? 1 : 0.85, d, p: [p.x - d[0] * 15, head ? g.HD[1] - 7 : g.hipY + 23, p.z - d[1] * 15] }); });
    s.blows = s.blows.filter((b) => s.t - b.t < 0.8).slice(-4);
    for (const f of [s.a, s.b]) stepFeet(f.feet, goalsOf(s, f, placeOf(s, f)), dt, s.sit > 0.05 && s.sit < 0.95 ? 0.13 : 0.16);
  },
  draw(s, ctx, w, h) {
    if (!troupe.open(itemsOf(s), true)) { flat.draw(s, ctx, w, h); return; }
    const v = viewOf(s), both = v.people.every((p) => troupe.has(p.key)), people = v.people.map((p) => both && troupe.person(p.key, p.rig, p.q, { move: p.move, tint: (n, c) => (/^hand/.test(n) ? null : c) }));
    ctx.save(); troupe.show(ctx, w, h, { set: { ...SET, light: v.light }, people, things: thingsOf(s, v, people), cam: v.cam, mirror: false });
    ctx.restore();
  },
};
const heard = (s, score, sections, z) => ({ kicks: dueOf(score, s.slotOf, 'pulse'), snares: dueOf(score, s.slotOf, 'impact'), lens: sections.length ? sections.map((x) => x.bars) : [Infinity], end: z ? z.at + ((z.bars - 1) * (z.until - z.at)) / z.bars : Infinity });
