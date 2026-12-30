// cabaret-spatial: cabaret.mjs in true 3D, and the whole home has come. The flat world has one old performer behind a walking
// frame; here are twelve of them (cabaret-spatial/company.mjs), sixty-six to ninety-one, in sequins, on a real stage, and
// they dance as real dancers did: every step is motion capture (limner-spatial's clips) on their old bodies, its own beat
// put on the song's (cabaret-spatial/numbers.mjs). The state is the flat world's own (its init and step run here
// unchanged) and what the 3D picture needs beside it:
//   the score     a programme of numbers of some eight bars: a Charleston line, a parade of silly walks, a zoo, a wheel seen
//                 from the flies, one body with sixteen arms, wires, couples, walking frames; the finale at a climax and
//                 the end. Everybody has a turn in front
//   the beat      the steps; a kick        squashes the whole company into their knees, and the footlights jump
//   a snare       every top hat leaves its head, turns over and comes down again; whoever is in front hops
//   the bass      a ring of light goes out through the arches of neon
//   the lead      the follow-spot, and whoever it finds sings the note; a counter part has the other spot
//   hats          the bulbs round the stage chase on by one
//   a riser       the house goes down to the one spot; a dropout, they take their bow, and hold it
//   an fx hit, the start of a loud section   confetti
// draw() reads the state and changes nothing (viewOf). Until the first of them are cut the curtain stays down. Without
// WebGL2 or workers (Node, an old browser) the flat world's own picture is drawn instead.
import flat from './cabaret.mjs';
import { clamp, lerp, decay, ease, rgb, DEFAULT_SLOT } from './kit.mjs';
import { createTroupe, itemsFor, smooth, hash, at, mul, tip, facing, along, on, bonesOf, footing, AIR } from './troupe.mjs';
import { restOf, feel, danceOf, travelOf, BONES } from './limner-spatial.mjs';
import { CAST, dancerOf } from './cabaret-spatial/company.mjs';
import { NUMBERS, clips, fetchClips, secondOf, planOf, CLIPS } from './cabaret-spatial/numbers.mjs';
import * as T from './cabaret-spatial/theatre.mjs';

const { sin, cos, PI, abs, max, min, floor, exp, hypot } = Math;
const FACES = ['joy', 'laugh', 'grin', 'sing', 'joy', 'wink', 'surprise', 'laugh'], HEAD = BONES.indexOf('head'), HAND = BONES.indexOf('handR'), PELVIS = BONES.indexOf('pelvis');

// ---- where the song is in the programme
/** { N, no, k, shot, b: beats into the number, spb, sec }: a function of the clock alone. */
export function sceneOf(s) {
  const no = max(0, s.plan.findLastIndex((p) => p.i < s.ix || (p.i === s.ix && p.at <= s.local + 1e-9))), p = s.plan[no], bars = clamp(s.local - p.at, 0, p.bars), k = max(0, p.shots.findLastIndex((q) => q.at <= bars + 1e-9)), shot = p.shots[k];
  return { p, N: NUMBERS[p.name], no, k, shot, u: clamp((bars - shot.at) / shot.len), b: bars * s.beats, spb: s.spb, sec: bars * s.beats * s.spb };
}
const whoIs = (s, sc, i) => dancerOf(s.seedN, (sc.p.first + i) % CAST);
/** Everybody the song has, whoever is on first first. */
export const itemsOf = (s) => Array.from({ length: CAST }, (_, i) => dancerOf(s.seedN, i)).flatMap((d) => itemsFor(d.key, d.person));

// ---- how they stand
const qlerp = (a, b, k) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, o = a.map((v, i) => v + (d * b[i] - v) * k), l = hypot(...o); return o.map((v) => v / l); }, mixv = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Two clips at two moments as one, `k` of the way to the second: how a dance becomes a bow. */
const between = (A, ta, B, tb, k) => { const g = B.leg / A.leg, p = (v) => [v[0] * g, (v[1] - A.floor) * g + B.floor, v[2] * g]; return { ...B, at: () => { const a = A.at(ta), b = B.at(tb); return Object.fromEntries(Object.keys(b).map((n) => [n, { p: mixv(p(a[n].p), b[n].p, k), r: qlerp(a[n].r, b[n].r, k) }])); } }; };
/** Behind a walking frame, both hands on it: a kick of the leg to one side on every beat, the hips the other way. */
function framed(s, sc, i, m, who) {
  const b = sc.b, one = floor(b), f = b - one, leg = (one + (sc.k % 2 ? i : 0)) % 2, up = sin(PI * clamp(f * 1.15)) ** 0.8, way = leg ? 1 : -1, G = who.rig.scale, hop = s.hop, y = 16 * hop, dip = 3.5 * (1 - up) + 2, tilt = way * 0.13 * up;
  const q = restOf(who.person, { x: m.x, z: m.z, yaw: 0, drop: -dip, sway: -way * 6 * up, hipRoll: way * 0.13 * up, hipTwist: -way * 0.2 * up, lean: -way * 0.09 * up, twist: way * 0.12 * up, headRoll: way * 0.13 * up, headYaw: 0.18 * way * up, bow: 0.12, weight: 0, push: 0, curl: [1, 1] });
  q.foot = [0, 1].map((n) => (n === leg ? { x: 34 * up, y: 27 * up + 1, z: 8 * up, p: -0.3 * up, turn: 0.5 * up } : { x: 0, y: 0, z: 0, p: 0, turn: 0.1 }));
  const F = mul(at(m.x, y, m.z + 34 * G), new Float32Array([cos(tilt), sin(tilt), 0, 0, -sin(tilt), cos(tilt), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])), P = (v) => [0, 1, 2].map((r) => F[r] * v[0] + F[4 + r] * v[1] + F[8 + r] * v[2] + F[12 + r]);
  q.reach = [-1, 1].map((d) => ({ at: P([d * T.GRIP[0], T.GRIP[1] + 2, T.GRIP[2]]), elbow: [0.9, -0.5, -0.5] })); return { q, frame: F };
}
/** Where the i-th of them stands, walked there on their own legs: the spot has to find them where they are drawn. */
export function markOf(s, sc, i, who = whoIs(s, sc, i)) {
  const go = (c) => { const C = clips.get(c); return C ? travelOf(who.rig, C, secondOf(c, sc.b, sc.spb))[1] * who.rig.scale : 0; };
  return sc.N.at(i, sc.N.n, { b: sc.b, t: sc.sec, h: sc.p.h, go });
}
/** One of them this moment: { i, key, person, rig, mark, q, move, frame?, wire? }. */
function dancer(s, sc, i) {
  const { N, p } = sc, who = whoIs(s, sc, i), G = who.rig.scale, clip = N.clip(i, sc.k, p.h);
  const m = markOf(s, sc, i, who), lead = i === 0, front = i === s.singer, bowing = smooth(0, 1, s.bow), extra = {};
  let q;
  if (N.frames) { const f = framed(s, sc, i, m, who); q = f.q; extra.frame = f.frame; }
  else {
    q = restOf(who.person, { x: m.x, z: m.z, yaw: m.yaw, curl: who.cane && !m.lane ? [0.25, 1] : [0.2, 0.2] }); const C = clips.get(clip);
    if (C) { const t = secondOf(clip, sc.b - (m.lag ?? 0), sc.spb), end = who.body === 'feminine' ? 'curtsey' : 'bow', B = clips.get(end); q.body = bowing > 0.01 && B && !m.wire ? danceOf(who.rig, between(C, t, B, CLIPS[end][1], bowing), 0) : danceOf(who.rig, C, t); }
  }
  // the face: another every two bars, and whoever has the spot sings
  const turn = floor(sc.b / s.beats / 2), faces = N.face ?? FACES, sung = front ? s.sung : 0; q = feel(q, bowing > 0.5 ? 'smile' : faces[floor(hash(turn * 1.3 + p.at + s.ix * 7, i + 2) * faces.length)], 0.9);
  if (sung > 0.03) { q.jaw = max(0.05, 0.36 * sung); q.pucker = 0.35 * sung; q.smile = 0.5; q.brow = [1.8 * sung, 1.8 * sung]; } q.blink = hash(floor(s.t * 5), i + 31) < 0.03 ? 1 : 0;
  // a kick takes the whole of them down and out, feet where they are; a snare lifts whoever is in front; a wire lifts anybody
  const k = N.frames ? 0.5 * s.kick : s.kick, sx = 1 + 0.045 * k, sy = 1 - 0.075 * k, y = (m.y ?? 0) + (lead && !m.wire && !N.frames ? 24 * s.hop : 0);
  let move = at(m.x * (1 - sx), y, m.z * (1 - sx), [sx, sy, sx]); if (m.pitch) move = mul(tip([m.x, y + who.rig.hipY * G, m.z], m.yaw, m.pitch), move);
  return { i, ...who, cane: who.cane && !N.frames && !m.wire && !m.lane, mark: m, q, move, ...extra };
}

/** The camera of this shot, one place for each kind. It never cuts but on the plan's bar. */
export function cameraOf(s, sc, people) {
  const { shot, u } = sc, d = shot.side, e = (x, y, z, ax, ay, az, fov) => ({ eye: [x, y, z], at: [ax, ay, az], fov, roll: 0 }), z1 = max(...people.map((p) => p.mark.z)), near = people.filter((p) => !p.mark.wire && p.mark.z > z1 - 30 && abs(p.mark.x) < 330), f = near[floor(shot.who * near.length)] ?? people[0], h = f.rig.height, m = f.mark;
  switch (shot.kind) {
    case 'low': return e(d * lerp(210, 150, u), 24, 335, d * -20, 128, 0, 0.92);
    case 'mid': return e(d * lerp(150, 60, u), 128, lerp(640, 590, u), 0, 118, 0, 0.6);
    case 'track': return e(d * lerp(-250, 250, u), 118, 455, d * lerp(-210, 210, u), 108, 0, 0.62);
    case 'top': return e(20 * d * (1 - 2 * u), lerp(640, 560, u), 95, 0, 0, -18, 0.82);
    case 'wing': return e(d * 300, 138, lerp(196, 170, u), -d * 90, 100, -40, 0.86);
    case 'front': return e(d * lerp(14, -14, u), 140, lerp(600, 520, u), 0, 132, 0, 0.62);
    case 'flight': return e(d * lerp(200, 120, u), 90, 420, 0, 250, -40, 0.72);
    case 'star': return e(d * lerp(110, 40, u), 88, 520, 0, 100, 60, 0.56);
    case 'solo': case 'duo': { const w = shot.kind === 'duo'; return e(m.x * 0.94 + d * lerp(100, 70, u), 98, m.z + (w ? 430 : 385), m.x, 94, m.z, 0.6); }
    case 'close': return e(m.x * 0.95 + d * lerp(62, 40, u), h - 14, m.z + lerp(222, 200, u), m.x, h - 34, m.z, 0.6);
    case 'house': return e(d * lerp(60, 0, u), 205, lerp(1460, 1330, u), 0, 250, 0, 0.6);
    default: return e(d * lerp(70, 10, u), 150, lerp(900, 830, u), 0, 158, 0, 0.6);
  }
}

const TINTS = [[330, 42], [265, 190], [205, 45], [12, 300], [165, 325], [45, 350]];
/** The state as plain numbers: who is on and how they stand, the camera, the colours of this number. */
export function viewOf(s) {
  const sc = sceneOf(s), people = Array.from({ length: sc.N.n }, (_, i) => dancer(s, sc, i)), [a, b] = TINTS[floor(sc.p.h * 6 + sc.no) % 6];
  return { sc: { name: sc.p.name, no: sc.no, k: sc.k, kind: sc.shot.kind }, people, cam: cameraOf(s, sc, people), hues: [a, b], lit: (1 - 0.45 * s.riser) * (1 - 0.35 * s.dark) };
}

// ---- the picture
const troupe = createTroupe('cabaret-spatial'); let last = null, down = 1, asked = -Infinity;
const allClips = () => clips.size === Object.keys(CLIPS).length;
/** Asks for the clips, and again every few seconds while any is missing: one lost download must not keep the curtain shut. */
const askClips = () => { const now = performance.now(); if (allClips() || now - asked < 3000) return; asked = now; fetchClips().catch((e) => console.error(`[cabaret-spatial] clips: ${e.message}`)); };
/** What an edit of the song changes: the programme, and what each part is. */
const laidOut = (score) => ({ plan: planOf(score), lens: score.sections.map((x) => [x.bars, (x.until - x.at) / x.bars]) });
const print = (h, s, l) => rgb(h, s, l).map((c) => clamp(c) ** (1 / 2.2));
/** What is held, from the fist it is made for to the hand of this one. */
export const fit = (rig) => { const w = rig.wrist(1); return new Float32Array([-0.766, -0.643, 0, 0, 0.643, -0.766, 0, 0, 0, 0, 1, 0, ...w, 1]); };
function thingsOf(s, v, people, veil) {
  const out = [], { eye } = v.cam, P = troupe.prop, l = v.lit, [h0, h1] = v.hues, warm = [1, 0.82, 0.5], glitz = s.act.glitz, put = (of, m, tint, more = {}) => out.push({ of, m, tint, shadow: false, ...more }), over = v.sc.kind === 'top';
  put(P('tinsel', T.tinsel), undefined, print(h0, 0.7, 0.24 + 0.12 * s.energy).map((c) => c * l * 1.5));
  for (let k = 0; k < T.ARCHES; k++) { const g = max(0, ...s.rings.map((t) => { const x = (s.t - t) * 9 - k; return x < 0 ? 0 : exp(-1.5 * x); })), c = print(k % 2 ? h1 : h0, 0.95, 0.34 + 0.4 * g); put(P(`arch${k}`, T.arch(k)), undefined, c.map((q) => q * (0.8 + 0.4 * g) * l)); }
  // the bulbs: one set in three is out, and a hat moves which; the footlights go with the kick
  for (let k = 0; k < T.PHASES; k++) { const on = (s.chase + k) % T.PHASES ? 1 : 0.22; put(P(`chase${k}`, T.chase(k)), undefined, (glitz > 0.3 && on === 1 ? print(h1 + 120 * k, 0.9, 0.6) : warm).map((c) => c * on)); put(P(`foot${k}`, T.foot(k)), undefined, [1, 0.9 + 0.1 * s.kick, 0.66 + 0.3 * s.kick]); }
  put(P('tables', T.tables), undefined, [1, 1, 1]);
  const up = smooth(0.55, 0.85, s.energy) * (1 - s.dark); if (!over) for (let g = 0; g < T.GROUPS; g++) { const y = 6 * (0.4 + s.energy) * abs(sin(PI * (s.beatsIn / 2 + g / T.GROUPS))); put(P(`crowd${g}`, T.crowd(g, false)), at(0, y, 0)); if (up > 0.02) put(P(`arms${g}`, T.crowd(g, true)), at(0, y - 55 * (1 - up) + 5 * s.kick, 0)); }
  people.forEach((o, i) => { if (!o) return; const p = v.people[i], B = (n) => o.bones.subarray(16 * n, 16 * n + 16), { HD, K } = p.rig;
    if (p.hat) { const m = mul(B(HEAD), at(0, HD[1] + 10.4 * K, HD[2] - 2.6 * K, 1.03 * K, 0)), fly = s.hop, turn = 2 * PI * smooth(0, 1, s.snapped), c = [m[12], m[13], m[14]]; out.push({ of: P(`hat${p.hat}`, T.hat(p.hat)), m: fly > 0.001 ? mul(tip([c[0], c[1] + 12 + 46 * fly, c[2]], 0, turn), mul(at(0, 46 * fly, 0), m)) : m }); }
    if (p.cane) out.push({ of: P('cane', T.cane), m: mul(B(HAND), fit(p.rig)) });
    if (p.frame) out.push({ of: P('frame', T.frame), m: p.frame });
    if (p.mark.wire) { const c = on(o.bones, PELVIS, [0, p.rig.hipY + 12, -8]); for (const d of [-9, 9]) out.push({ of: P('wire', T.wire), m: at(c[0] + d, c[1], c[2]), shadow: false }); } });
  // the velvet, drawn aside; its edge never quite still
  const open = clamp(smooth(0, 2.6, s.t) * (1 - veil)), sway = 0.012 * s.curtain.flap; for (const d of [-1, 1]) { const w = lerp(T.HALF + 8, T.HALF - T.EDGE, open) / 100 * (1 + sway * sin(s.t * 1.3 + d)); put(P('velvet', T.velvet), at(d * T.HALF, 0, T.VELVET, [-d * w, 1, 1]), [l, l, l], { shadow: open < 0.2 }); }
  for (const [x, y, z] of T.TABLES) put(P('glow', AIR.glow), facing([x, y + 16, z], eye, 46), [1, 0.6, 0.3], { glow: 0.4 });
  for (const p of T.FOOT) put(P('glow', AIR.glow), facing(p, eye, 40 + 40 * s.kick), warm, { glow: (0.2 + 0.4 * s.kick) * (over ? 0.4 : 1) });
  // the spots
  s.spots.forEach((Q, k) => { if (Q.on < 0.03) return; const c = print(k ? h1 : 44, k ? 0.8 : 0.35, 0.62), to = s.lamps[k], r = lerp(86, 60, Q.pin); put(P('pool', T.pool), at(to[0], 0.8, to[1], [r / 100, 1, 0.8 * r / 100]), c, { glow: (0.34 + 0.25 * s.sung * (1 - k)) * Q.on }); if (!over) put(P('beam', AIR.beam), along([(k ? 1 : -1) * 330, 560, 170], [to[0], 0, to[1]], eye, r), c, { glow: (0.3 + 0.2 * s.riser) * Q.on }); });
  // confetti: every scrap a function of its age
  for (const t of s.pops) { const a = s.t - t; for (let j = 0; j < 110; j++) { const h = (n) => hash(t * 7 + j, n), up1 = 620 * (0.55 + 0.45 * h(1)), fall = 62 + 40 * h(2), top = up1 * (1 - exp(-2.6 * a)) * 0.9, y = min(top, 560) - fall * max(0, a - 0.5) - 6; if (y < 1) continue; const x = (h(3) < 0.5 ? -1 : 1) * (430 - 520 * h(4) * (1 - exp(-2.2 * a))) + 22 * sin(a * 2.2 + j), z = -160 + 330 * h(5) + 14 * cos(a * 1.9 + j), r = a * (4 + 5 * h(6)) + j; put(P('scrap', T.scrap), mul(at(x, y, z, 1, r), new Float32Array([1, 0, 0, 0, 0, cos(r * 1.3), sin(r * 1.3), 0, 0, -sin(r * 1.3), cos(r * 1.3), 0, 0, 0, 0, 1])), print(360 * h(7), 0.9, 0.55)); } }
  return out;
}
const setFor = (v, meshes = T.house) => ({ light: [0.28, 0.75, 0.85], shade: print(v.hues[0], 0.5, 0.035), back: '#0a0509', alpha: 0.86, fall: 0.18, span: 560, meshes });

export default {
  name: 'cabaret-spatial',
  quality: troupe.quality,
  /** An export waits for the whole company, finished, and for every clip, and is drawn at the best there is. */
  async prepare() { if (last) { await Promise.all([troupe.finish(itemsOf(last)), troupe.open([]) ? fetchClips() : null]); down = 0; } else troupe.quality.pin(); },
  release() { troupe.quality.unpin(); },
  // plan: the programme; ix, local, beats, spb, beatsIn: where the song is in it; kick, hop (how high a snare has thrown things), snapped (how far
  // over they have turned); rings, pops: when the last bass notes and showers of confetti were; chase: which bulbs; singer, sung: who has the spot
  // and how far their mouth is open; voice: the seconds a sampled voice still has; lamps: where the two spots stand, as [x, z]
  init(score, rng, size) {
    const s = flat.init(score, rng, size);
    Object.assign(s, { seedN: abs(floor(score.seed ?? 0)) % 1000, ...laidOut(score), ix: 0, local: 0, beats: 4, spb: 0.5, beatsIn: 0, kick: 0, hop: 0, snapped: 1, struck: -9, rings: [], pops: [], chase: 0, singer: 0, sung: 0, voice: 0, lamps: [[0, 60], [0, 0]] });
    last = s; if (troupe.open(itemsOf(s))) { askClips(); if (Array.from({ length: CAST }, (_, i) => dancerOf(s.seedN, i)).filter((d) => troupe.has(d.key)).length < 0.6 * CAST) down = 1; } // another company: the curtain waits for them too
    return s;
  },
  rescore(s, score) { Object.assign(s, laidOut(score), { cps: score.cps, roles: score.sections.map((x) => x.role ?? 'none'), slotOf: Object.fromEntries(Object.entries(score.cast).map(([n, c]) => [n, c.slot])) }); },
  step(s, dt, events, clock) {
    flat.step(s, dt, events, clock);
    s.ix = clock.index >= 0 ? clock.index : floor(clock.cycle / 8) % 24; s.local = clock.index >= 0 ? clock.bar + clock.barPhase : clock.cycle % 8; s.beats = clock.beats; s.spb = (s.lens[s.ix]?.[1] ?? 1) / (s.cps || 0.5) / clock.beats; s.beatsIn = s.local * s.beats;
    s.kick = decay(s.kick, 7, dt); s.voice = max(0, s.voice - dt); s.sung = s.voice > 0 ? 0.55 + 0.45 * sin(s.t * 21) * sin(s.t * 8.3) : decay(s.sung, 3.2, dt);
    if (clock.boundary && clock.energy > 0.6) s.pops.push(s.t);
    let note = null;
    for (const e of events) {
      const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind] ?? 'grain', g = clamp(e.gain * e.velocity, 0, 1);
      if (e.role === 'impact') s.struck = s.t; else if (e.role === 'pulse') s.kick = max(s.kick, 0.6 + 0.4 * g);
      else if (slot === 'transition') { if (!s.pops.length || s.t - s.pops.at(-1) > 2) s.pops.push(s.t); }
      else if (slot === 'ground' || (slot === 'grain' && e.note !== null && e.note < 45)) { if (!s.rings.length || s.t - s.rings.at(-1) > 0.1) s.rings.push(s.t); }
      else if (slot === 'line' || (slot === 'counter' && s.sung < 0.1)) { note = e; s.sung = 1; }
      else if (slot === 'grain' && e.note === null && e.dur > 0.6 * s.cps) { note = e; s.sung = 1; s.voice = e.dur / s.cps; } // a voice: whoever has the spot has it
      else if (slot === 'grain') s.chase = (s.chase + 1) % T.PHASES;
    }
    const a = clamp((s.t - s.struck) / 0.42); s.snapped = a; s.hop = 4 * a * (1 - a);
    s.rings = s.rings.filter((t) => s.t - t < 1.2).slice(-4); s.pops = s.pops.filter((t) => s.t - t < 9).slice(-2);
    // the first spot goes to whoever stands nearest where the flat world sends its own; the second wanders as that one does
    const sc = sceneOf(s), n = sc.N.n, marks = Array.from({ length: n }, (_, i) => markOf(s, sc, i)), want = s.spots.map((q) => (q.x / s.aspect - 0.5) * 900);
    if (note || s.singer >= n) s.singer = marks.reduce((o, m, i) => (abs(m.x - want[0]) + 0.3 * abs(m.z - 130) < abs(marks[o].x - want[0]) + 0.3 * abs(marks[o].z - 130) ? i : o), 0);
    const m = marks[s.singer]; s.lamps = [[ease(s.lamps[0][0], m.x, 7, dt), ease(s.lamps[0][1], m.z, 7, dt)], [ease(s.lamps[1][0], clamp(want[1], -380, 380), 6, dt), 10]];
  },
  draw(s, ctx, w, h) {
    if (!troupe.open(itemsOf(s), true)) { flat.draw(s, ctx, w, h); return; }
    askClips(); const v = viewOf(s), ready = allClips() && v.people.filter((p) => troupe.has(p.key)).length >= 0.6 * v.people.length; if (ready) down = max(0, down - 0.03); // the curtain waits for them, once a company
    const people = v.people.map((p) => { const k = v.lit * (p.i === s.singer ? 1.08 + 0.3 * s.riser : 1 - 0.2 * s.riser); return down >= 1 ? null : troupe.person(p.key, p.rig, p.q, { move: p.move, shade: [k, k, k] }); });
    ctx.save(); troupe.show(ctx, w, h, { set: setFor(v), people, things: thingsOf(s, v, people, down), cam: v.cam });
    const flash = max(s.bulb, s.flash); if (flash > 0.02) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffe9c0'; ctx.globalAlpha = 0.22 * flash; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
  },
};
