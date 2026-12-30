// undead-spatial: undead.mjs in true 3D. The video is that world's own (its init and step run here unchanged: its shots,
// its routines, who dances and how many; read its header for what every part does); what is new is that the dancers are
// sculptures (limner-spatial, undead-spatial/dead.mjs) who do each step with the whole body, on feet that are put down, in
// a graveyard under a moon (undead-spatial/yard.mjs):
//   the beat      the next step of the routine: everybody arrives in it together, the dead a hair late and each their own
//   a kick        the weight drops into the knees and the jaws fall open
//   a snare       every head snaps round, and a close-up goes to the next corpse
//   the melody    the lead's eyes
//   a riser       the dead go down and come up again out of the ground, claws first
//   an fx hit     lightning; a dropout, everybody held in the middle of a step, in the dark
//   the release   the lead, alone, becomes one of them
// Every shot is a camera of its own in the one graveyard, hashed from the seed and the shot, so a seek, a play and an
// export agree. draw() reads the state and changes nothing (viewOf). Without WebGL2 or workers (Node, an old browser)
// the flat world's own picture is drawn instead.
import flat, { SPOTS, stepAt } from './undead.mjs';
import { clamp, lerp, ease } from './kit.mjs';
import { createTroupe, itemsFor, smooth, hash, mix3, col, build, at, facing, planted, stepFeet, footing, beside, AIR } from './troupe.mjs';
import { rigOf, restOf, feel } from './limner-spatial.mjs';
import { corpseOf, leadOf, STEPS, between } from './undead-spatial/dead.mjs';
import { yard, MOON, LANTERNS } from './undead-spatial/yard.mjs';

const { sin, cos, PI, abs, max, exp } = Math;
const SIDE = 112, ROW = 104, SNAP = 11, LATE = 0.09, DEEP = 215; // cm between two dancers and two rows; how fast a step is arrived in; the latest a corpse is, in seconds; how far down the dead lie

// ---- who: the flat world's figures, each with the sculpture that is theirs
const memo = new Map(), known = (key, make) => { let r = memo.get(key); if (!r) { const person = make(); memo.set(key, (r = { key, person, rig: rigOf(person) })); } return r; };
const alive = () => known('undead:lead', () => leadOf(false)), turned = () => known('undead:lead:dead', () => leadOf(true)), corpse = (name) => known(`undead:${name}`, () => corpseOf(name));
const whoOf = (s, i) => (i ? corpse(s.cast[s.figures[i].id].name) : s.leadDecay > 0.6 ? turned() : alive());
/** Everybody the song will want, in the order it will: the lead, the dead as they rise, the lead as they end. */
export const itemsOf = (s) => { const l = alive(), d = turned(); return [...itemsFor(l.key, l.person), ...s.figures.slice(1).flatMap((_, i) => { const w = whoOf(s, i + 1); return itemsFor(w.key, w.person); }), itemsFor(d.key, d.person)[0]]; };

// ---- where: the shot says who is singled out, and where they stand for it
const shotOf = (s) => s.plan[s.section]?.[s.shotIx] ?? { kind: 'line', who: [], at: 0, len: 8 };
/** Every figure's mark in this shot: { x, y, z, yaw, up, star } by its index in s.figures, or null for one who is not in it. */
export function marksOf(s) {
  const shot = shotOf(s), one = (k) => 1 + ((k + s.variant) % SPOTS.length), marks = s.figures.map((f, i) => {
    if (!i) return { x: 0, y: 0, z: 0, yaw: 0, up: 1 };
    const sp = SPOTS[i - 1], up = f.up * s.risen; return up < 0.02 ? null : { x: sp.dx * SIDE + 12 * sin(f.jitter * 3), y: 0, z: -ROW * (sp.row + 1) + 10 * cos(f.jitter * 5), yaw: -0.05 * sp.dx, up };
  }), star = (i, x, z, yaw = 0, y = 0) => { marks[i] = { x, y, z, yaw, up: 1, star: true }; }, clear = (z) => marks.forEach((m, i) => { if (m && !m.star && m.z > z) marks[i] = null; });
  if (shot.kind === 'corpseClose') { const i = one(shot.who[0]), sp = SPOTS[i - 1]; star(i, sp.dx * SIDE, -ROW * (sp.row + 1)); clear(marks[i].z - 40); } // the ones behind stay, the ones between are not there
  else if (shot.kind === 'pair') { star(one(shot.who[0]), -46, 0); star(one(shot.who[1]), 46, 0); clear(-150); }
  else if (shot.kind === 'faceOff') { star(one(shot.who[0]), 47, 0, -1.12); marks[0] = { x: -47, y: 0, z: 0, yaw: 1.12, up: 1, star: true }; clear(-150); }
  else if (shot.kind === 'wall') { marks.fill(null); for (let c = 0; c < 9; c++) { const row = Math.floor(c / 3); star(one(shot.who[c] ?? c), ((c % 3) - 1) * 66 + (row === 1 ? 18 : 0), -52 * row, 0, 40 * row); } }
  else if (shot.kind === 'noLead') marks[0] = null;
  return marks;
}

/** One figure's whole pose this moment. */
function poseOf(s, i, m, who) {
  const f = s.figures[i], c = s.steps[i], lead = !i, amp = clamp(s.amp * 1.15 + (m.star && !lead ? 0.25 : 0)), still = STEPS[lead ? 'rest' : 'deadStill'], up = m.up, near = m.star && shotOf(s).kind !== 'faceOff', k = between(still, c, near && shotOf(s).kind === 'wall' ? 0.55 * amp : amp), j = f.jitter, off = lead ? 0 : 1;
  const claws = clamp(1.6 * sin(PI * clamp(up * 1.02))) * (up < 0.98 ? 1 : 0), d = claws > 0.01 ? between(k, STEPS.clawsUp, claws) : k; // coming up out of the ground
  const [x, z] = beside(m.x, m.z, m.yaw, ...(near ? d.go.map((v) => 0.3 * v) : d.go)), snap = s.snap * s.snapDir * (lead ? 0.8 : 1), wob = off * 0.05 * sin(s.t * 1.7 + j), breath = sin(s.t * 1.9 + j), look = clamp(abs(s.look.x) + abs(s.look.y)), rot = lead ? s.leadDecay : 1;
  let q = restOf(who.person, { x, z, yaw: m.yaw, foot: footing(f.feet, who.rig, x, z, m.yaw, lead ? 8 : 5), arm: d.arm, fore: d.fore, wrist: d.wrist, shrug: d.shrug.map((v) => v + 0.4 * breath), curl: [d.curl, d.curl] });
  Object.assign(q, { twist: d.twist + wob, hipTwist: 0.35 * d.twist, lean: d.lean + 0.5 * wob, bow: d.bow + 0.09 * s.bob * amp, round: d.round, drop: d.drop - 5.5 * s.bob * amp, hipRoll: d.hipRoll, weight: 0, push: 0 });
  q.headYaw = (near ? 0.45 : 1) * d.headYaw + (near ? 0.55 : 0.8) * snap; if (near) { q.twist *= 0.6; q.lean *= 0.6; } q.headPitch = d.headPitch + 0.16 * s.bob * amp - 0.06 * abs(snap); q.headRoll = d.headRoll + 0.16 * snap + wob;
  const faces = ['snarl', 'tired', 'disgust', 'fear', 'anger']; q = lead ? feel(feel(q, 'haughty', 0.45 * (1 - rot)), 'snarl', 0.6 * rot) : feel(q, faces[(f.id * 7) % faces.length], 0.75);
  q.jaw = max(lead ? 0.16 * rot : 0.07 + 0.09 * hash(f.id, 3), rot * (0.1 + 0.24 * s.bob)); q.blink = clamp(f.blink + (lead ? 0 : 0.9 * s.dark * hash(f.id, 9)));
  q.gaze = lead ? [s.look.x, s.look.y] : [-0.45 * q.headYaw, 0.1]; if (lead) q.headYaw += 0.3 * s.look.x * look;
  return { q, y: m.y - (1 - smooth(0, 1, up)) * DEEP };
}
const goalsOf = (s, i, m) => { const c = s.steps[i], a = clamp(s.amp * 1.15) * (m.star ? 0.3 : 1), x = c.go[0] * a, z = c.go[1] * a, w = i ? 13 : 15; return [beside(m.x, m.z, m.yaw, x * 0.8 - w - (x < 0 ? 5 : 0), z * 0.8 + (i % 2 ? 6 : -3)), beside(m.x, m.z, m.yaw, x * 0.8 + w + (x > 0 ? 5 : 0), z * 0.8 + (i % 2 ? -4 : 7))]; };

// ---- the camera: one for each shot
export function cameraOf(s, marks = marksOf(s)) {
  const shot = shotOf(s), h = (k) => hash(s.key * 0.37 + s.section * 3.1 + s.shotIx * 1.7, k), u = clamp((s.local - shot.at) / shot.len), side = h(1) < 0.5 ? -1 : 1, many = marks.filter((m) => m && m.up > 0.3).length;
  const orbit = (x, y, z, az, r, up, fov) => ({ eye: [x + sin(az) * r, y + up, z + cos(az) * r], at: [x, y, z], fov, roll: 0 });
  if (shot.kind === 'leadClose') return orbit(4, 163 - 5 * h(3), 0, side * lerp(0.12, 0.5, h(2)) + 0.1 * (u - 0.5), lerp(150, 122, u) + (s.phase === 'opening' ? 14 : 0), -14 + 12 * h(4), 0.56);
  if (shot.kind === 'corpseClose') { const i = marks.findIndex((m) => m?.star), m = marks[i]; return orbit(m.x, whoOf(s, i).rig.HD[1] - 7, m.z, side * lerp(0.1, 0.55, h(2)) + 0.12 * (u - 0.5), lerp(142, 124, u), -20 + 26 * h(4), 0.56); }
  if (shot.kind === 'pair') return orbit(0, 118, 0, side * lerp(0.15, 0.6, h(2)) + 0.15 * (u - 0.5), 292 - 18 * u, -30 + 40 * h(4), 0.62);
  if (shot.kind === 'faceOff') return orbit(0, 143, 0, side * 0.22 + 0.14 * (u - 0.5), 232 - 24 * u, -12, 0.6);
  if (shot.kind === 'wall') return orbit(0, 200, -52, 0.12 * side * (1 - 2 * u), 300 - 26 * u, 12, 0.62);
  // the street: low and near, from the side, or up above the rows, always wide enough for as many as there are
  const no = shot.kind === 'noLead', look = many > 7 ? 1 : many > 1 ? 0.6 : 0, way = Math.floor(h(5) * 3), az = side * [0.14, 0.5, 0.2][way] + 0.16 * side * (u - 0.5), up = look ? [28, 74, 150][way] + 16 * u : [-46, 0, 40][way];
  return orbit(0, lerp(112, 100, look), no ? -150 : -60 * look, az, lerp(300, 415, look) - 34 * u - (no ? 60 : 0), up, 0.72);
}

/** The state as plain numbers: who is there and how they stand, the camera, the air. */
export function viewOf(s) {
  const marks = marksOf(s), cam = cameraOf(s, marks), people = [];
  marks.forEach((m, i) => { if (!m) return; const who = whoOf(s, i); people.push({ i, ...who, mark: m, ...poseOf(s, i, m, who) }); });
  return { cam, people, lit: (1 - 0.62 * s.dark) * (1 + 0.5 * s.flash) };
}

// ---- the picture
const troupe = createTroupe('undead-spatial'); let last = null;
const SET = { light: [0.62, 0.8, 0.55], shade: [0.07, 0.1, 0.19], back: '#0d1424', alpha: 1, fall: 0.35, span: 460, meshes: yard };
const BANKS = [[-120, -760, 900, 190, 0.3], [260, -590, 760, 150, 0.28], [-300, -470, 640, 120, 0.26], [150, -400, 700, 95, 0.26], [-90, -290, 620, 74, 0.2], [240, -170, 520, 58, 0.17], [-230, -60, 480, 48, 0.15], [120, 60, 460, 38, 0.13]]; // the mist: x, z, half as wide, how high, how thick
const mound = () => [build().ball([0, 0, 0], [46, 13, 40], col('#2a261f'), 14, 8).mesh(22)];
function thingsOf(s, v) {
  const out = [], { eye } = v.cam, P = troupe.prop, l = v.lit, cold = [0.55 * l, 0.68 * l, 0.86 * l], close = /Close|wall|faceOff/.test(shotOf(s).kind);
  for (const { mark, i } of v.people) if (i && !mark.star && mark.up < 0.99) out.push({ of: P('mound', mound), m: at(mark.x, 0, mark.z, smooth(0, 0.25, mark.up) * (1 - 0.5 * smooth(0.8, 1, mark.up)), i) }); // the earth it broke
  BANKS.forEach(([x, z, w, hi, a], i) => { if (close && z > -200) return; const drift = 60 * sin(s.t * 0.09 + i * 2.1) + 26 * sin(s.t * 0.031 + i); out.push({ of: P('mist', AIR.mist), m: facing([x + drift, -4, z], [eye[0], -4, eye[2]], w, hi * (1 + 0.25 * s.energy)), tint: cold, mist: a * (0.75 + 0.5 * s.energy) }); });
  for (const [k, p] of LANTERNS.entries()) { const f = (0.86 + 0.14 * sin(s.t * 13 + k * 4) * sin(s.t * 7.3 + k)) * (1 - 0.8 * s.dark); out.push({ of: P('glow', AIR.glow), m: facing(p, eye, 105), tint: [1, 0.66, 0.28], glow: 0.55 * f }, { of: P('glow', AIR.glow), m: facing(p, eye, 30), tint: [1, 0.86, 0.6], glow: 0.7 * f }); }
  out.push({ of: P('glow', AIR.glow), m: facing(MOON, eye, 380), tint: [0.55, 0.7, 0.95], glow: 0.3 * (1 - 0.5 * s.dark) });
  return out;
}

export default {
  name: 'undead-spatial',
  quality: troupe.quality,
  /** An export waits for every one of them, finished, and is drawn at the best there is. */
  async prepare() { if (last) await troupe.finish(itemsOf(last)); else troupe.quality.pin(); },
  release() { troupe.quality.unpin(); },
  // steps: how far each is into the step they are doing; doing: the step, and since when; risen: the riser's own climb, never at once;
  // local: bars into the section; key: the seed as a number for the shots' cameras
  init(score, rng, size) {
    const s = flat.init(score, rng, size); Object.assign(s, { steps: s.figures.map((_, i) => between(STEPS[i ? 'deadStill' : 'rest'], STEPS.rest, 0)), doing: { step: 'rest', was: 'rest', since: 0 }, risen: 1, local: 0, key: (score.seed ?? 0) % 1000, scene: '' });
    s.figures.forEach((f, i) => { f.feet = planted(goalsOf(s, i, { x: 0, z: 0, yaw: 0 })); });
    last = s; troupe.open(itemsOf(s)); return s;
  },
  step(s, dt, events, clock) {
    flat.step(s, dt, events, clock); s.local = clock.bar + clock.barPhase; s.risen = ease(s.risen, s.rise, s.rise < s.risen ? 7 : 5, dt);
    const held = s.freeze > 0.5; // nobody moves; but the film may cut, and then the feet go with the bodies
    if (!held) {
      const name = stepAt(s.routine, clock); if (name !== s.doing.step) s.doing = { was: s.doing.step, step: name, since: 0 }; else s.doing.since += dt;
      s.steps = s.steps.map((c, i) => between(c, STEPS[s.doing.since < (i ? LATE * hash(i, 8) : 0) ? s.doing.was : s.doing.step] ?? STEPS.rest, 1 - exp(-SNAP * dt)));
    }
    const marks = marksOf(s), scene = `${s.section}:${s.shotIx}:${s.variant}`, cut = scene !== s.scene && (shotOf(s).kind !== 'line' || !s.scene.startsWith(`${s.section}:${s.shotIx}:`)); s.scene = scene;
    marks.forEach((m, i) => { if (!m) return; const g = goalsOf(s, i, m), f = s.figures[i]; if (cut || m.up < 0.9) f.feet = planted(g); else if (!held) stepFeet(f.feet, g, dt, 0.16, 4); });
  },
  draw(s, ctx, w, h) {
    if (!troupe.open(itemsOf(s), true)) { flat.draw(s, ctx, w, h); return; }
    const v = viewOf(s), l = v.lit, moon = [0.8 * l, 0.92 * l, 1.08 * l], dead = col('#8f9b7d');
    const people = v.people.map((p) => troupe.person(p.key, p.rig, p.q, { move: p.y ? at(0, p.y, 0) : null, shade: moon, bodyKey: p.i ? p.key : alive().key, tint: p.i ? null : (n, c) => (s.leadDecay > 0.05 && /^(hand|skin)/.test(n) ? [...mix3(c.slice(0, 3), dead, 0.85 * s.leadDecay), ...c.slice(3)] : c) }));
    ctx.save(); troupe.show(ctx, w, h, { set: SET, people, things: thingsOf(s, v), cam: v.cam, mirror: false });
    if (s.flash > 0.02) { ctx.fillStyle = '#dfe8f8'; ctx.globalAlpha = 0.5 * s.flash; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
    if (s.dark > 0.01) { ctx.fillStyle = `rgba(2 4 12 / ${0.42 * s.dark})`; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
  },
};
