// boxing-spatial: not a match. A few men who have work in the morning, in the cellar of a building nobody looks at, taking
// turns to hurt each other; the rest stand round them, close. There is no ring, no bell and no winner, and nothing is explained.
//   a kick      the floor: they all give at the knees, the bulb jumps on its wire, grit comes down from the ceiling
//   a snare     the cut (shots.mjs), or else a turn: the two go round the other way, and the tubes blink
//   hats        the bad tubes, and whatever people do with their hands
//   the bass    the room hums: the picture trembles, the lamps sag
//   the lead    how thick the air is, and how far into it one can see
//   a voice     somebody's face, and his mouth moves
//   a riser     the ones at the back come forward, the cuts come closer, the camera stops keeping level
//   a blow      seen square on, on the beat: the fist on his face, everything still for three frames, and then he goes
//   an empty room   those who stand round a fight here are there for a frame or two, and gone (hauntAt)
//   a dropout   one lamp left; a breakdown is whoever is still there, breathing, or nobody, and water
// What is a blow is decided beforehand (acts.mjs boutOf), and most beats are not: one that lands is on a hit the score predicts.
//   places.mjs  one building, eight parts of it        film.mjs   its lamps, its air, and the bad copy of a film it is seen on
//   cast.mjs    the eighteen who come here             acts.mjs   what they do
//   shots.mjs   the edit and the camera            flesh.mjs  what is solid about them, so that a fist stops at a face
// All of it is a function of the song's clock (viewOf changes nothing); what is kept in the state is only what the last hits left
// behind. Without WebGL2 or workers (Node, an old browser) there is a plain picture: a lamp and those under it.
import { clamp, lerp, decay, DEFAULT_SLOT } from './kit.mjs';
import { createTroupe, itemsFor, smooth, hash, at, facing, bonesOf, on, build, AIR } from './troupe.mjs';
import { BONES } from './limner-spatial.mjs';
import { LOOK } from './boxing-spatial/film.mjs';
import { PLACES, toRoom, meshesOf, ground, tube, bulb, shade } from './boxing-spatial/places.mjs';
import { CAST, STILL, memberOf, strippedOf } from './boxing-spatial/cast.mjs';
import { fighter, watcher, placesAt, strikeOf } from './boxing-spatial/acts.mjs';
import { freed, armAt, hullOf, outOf } from './boxing-spatial/flesh.mjs';
import { SHOTS, planOf, onAt, seatsOf, slotsOf, bloodOf } from './boxing-spatial/shots.mjs';

const { sin, cos, PI, abs, min, max, floor, exp, hypot, atan2 } = Math, HEAD = BONES.indexOf('head'), HAND = BONES.indexOf('handR');
const OPEN = new Set(['strike', 'round', 'tight', 'low']), PAIRED = new Set(['strike', 'round', 'tight', 'into', 'low', 'hands', 'over']);
const KEY = { pit: 0, stair: 1, alley: 5, boiler: 6, bath: 1, office: 5, garage: 1, warehouse: 5 }; // which switch the light that throws the shadows is on
const n1 = (t, k) => 0.5 * sin(t * 1.13 + k * 2.4) + 0.3 * sin(t * 2.71 + k * 5.1) + 0.2 * sin(t * 5.3 + k * 1.7); // a hand that is not quite steady

/** An empty room is not quite empty: those who stand round a fight here are there for a frame or two, and gone. 0 or 1, from the clock alone: a few times a second for a while, and then not for a while. */
export const hauntAt = (t, salt = 0) => (hash(floor(t / 0.8), salt + 5.5) < 0.55 && hash(floor(t * 15), salt + 9.1) < 0.42 ? 1 : 0);

/** The people of a moment: { pair, crowd }, each { m, q, move, x, z, yaw, head } in the room's measure. */
function peopleOf(s, shot, sc, t, { pairOnly = false, lens = null } = {}) {
  const o = toRoom(sc.place, [0, 0, 0]), P = PLACES[sc.place], [hx, hz] = (sc.mode === 'mundane' && P.heart) || P.stage, c = [hx + o[0], o[1] + ground(sc.place, hz), hz + o[2]], place = (r, m) => ({ ...r, m, blood: bloodOf(s.plan, m.n, t), get bones() { return (this.b ??= bonesOf(m.rig, r.q, r.move)); }, get head() { return on(this.bones, HEAD, m.rig.HD); } });
  const b = shot.vanish || shot.alone !== undefined || shot.nobody ? null : sc.bout, talk = s.voice, late = sc.mode === 'after' ? 1 : clamp((t - sc.at) / 40);
  const men = sc.pair.map((n) => strippedOf(s.seedN, n)), pair = b ? [0, 1].map((i) => { const m = men[i]; return { ...place(fighter(b, i, men, t, c, { tired: late, talk: 0 }), m), sweat: clamp(0.25 + late + 0.4 * sc.loud) }; }) : []; if (pairOnly) return { pair, crowd: [], c };
  let blow = null; if (b) for (const x of b.blows) if (x.t <= t) blow = x; const rising = sc.riser ? smooth(sc.until - sc.riser, sc.until, t) : 0, up = sc.mode === 'after' || sc.mode === 'gather' ? 0.1 : clamp(0.75 * sc.loud + 0.55 * rising + 0.12 * s.snare), mid = b ? (({ two }) => [c[0] + (two[0].x + two[1].x) / 2, c[2] + (two[0].z + two[1].z) / 2])(placesAt(b, t)) : [c[0], c[2]];
  const seats = shot.alone !== undefined ? [{ n: shot.alone, x: P.stage[0], z: P.stage[1], y: ground(sc.place, P.stage[1]), yaw: 0.4 * (shot.k[3] - 0.5), row: 0, id: 7 }] : shot.vanish || shot.nobody ? [] : sc.mode === 'empty' && hauntAt(t, sc.salt) ? [...seatsOf(sc, s.seedN), ...seatsOf({ ...sc, mode: 'circle', him: false, loud: max(sc.loud, 0.5) }, s.seedN).map((q) => ({ ...q, id: q.id + 900 }))] : seatsOf(sc, s.seedN);
  const crowd = seats.map((p, i) => { const m = memberOf(s.seedN, p.n), w = { t, to: mid, up, since: blow ? t - blow.t : 99, force: blow?.w ?? 0, lens: lens ?? (shot.alone !== undefined || (p.n === STILL && shot.kind === 'him') ? [c[0] + sin(p.yaw) * 300, c[2] + cos(p.yaw) * 300] : null), id: p.id, kick: s.kick, voice: i === shot.who && ['face', 'eyes', 'profile'].includes(shot.kind) ? talk : 0, pose: p.pose }; return { ...place(watcher(m, { ...p, x: p.x + o[0], z: p.z + o[2] }, o[1] + (p.y ?? 0), w), m), sweat: m.temper === 'nervous' || m.temper === 'heavy' ? 0.5 : 0.2 * sc.loud, row: p.row, again: p.again, desk: p.pose === 'desk', i }; });
  // they stand shoulder to shoulder, and each was posed alone: whoever has a hand or a forearm in somebody else takes it out again
  { const all = [...pair, ...crowd]; for (const a of crowd) { if (!a.give) continue; const G = a.m.rig.scale, arms = [0, 1].map((i) => armAt(a.m, a.bones, i, a.q.curl?.[i] ?? 0)), foes = all.filter((b) => b !== a && hypot(b.x - a.x, b.z - a.z) < 120 * G && arms.some((A) => A.some(([p, r]) => outOf(hullOf(b.m.rig, b.m.person), b.bones, b.m.rig.scale, p, r)))); if (!foes.length) continue;
    freed(a.m, a.q, { foe: foes.map((b) => ({ m: b.m, B: b.bones })), tries: 3, self: a.give > 0.5 }); a.bones = bonesOf(a.m.rig, a.q, a.move); a.head = on(a.bones, HEAD, a.m.rig.HD); } }
  let hit = null; if (blow && !blow.floor && t - blow.t < 0.9) { const g = 1 - blow.by, f = fighter(b, g, men, blow.t, c), by = fighter(b, blow.by, men, blow.t, c), x = strikeOf(men[g], bonesOf(men[g].rig, f.q, f.move), blow, [by.x, by.z]); hit = { ...x, age: t - blow.t, blow, n: men[g].n }; }
  return { pair, crowd, c, hit };
}

/** What the camera sees through at second t, before the hand that holds it. */
function cameraAt(s, shot, sc, on1, t, folk) {
  const P = PLACES[sc.place], o = toRoom(sc.place, [0, 0, 0]), who = folk.crowd.find((x) => x.i === shot.who) ?? folk.pair[shot.s > 0 ? 0 : 1], aim = (h) => ({ head: h.head, yaw: h.yaw + 0.8 * (h.q.headYaw ?? 0) }), two = folk.pair.length ? folk.pair.map(aim) : null, kind = (!who && ['face', 'eyes', 'profile', 'over', 'glass', 'him'].includes(shot.kind)) || (!two && ['round', 'tight', 'into', 'hands', 'feet', 'low', 'strike'].includes(shot.kind)) ? 'room' : shot.kind;
  let hit = null; if (kind === 'strike') { const h = shot.hit, { g, two: q } = placesAt(sc.bout, h.t), at0 = q.map((p) => [p.x + folk.c[0], p.z + folk.c[2]]), m = strippedOf(s.seedN, sc.pair[1 - h.by]), y = folk.c[1] + m.rig.scale * (h.body ? m.rig.hipY + 0.5 * m.rig.T : m.rig.HD[1] - 17), f = 0.62; hit = { at: [lerp(at0[h.by][0], at0[1 - h.by][0], f), y, lerp(at0[h.by][1], at0[1 - h.by][1], f)], c: [(at0[0][0] + at0[1][0]) / 2, (at0[0][1] + at0[1][1]) / 2], yaw: q[h.by].yaw, side: h.side, body: h.body, far: max(105, g), top: folk.c[1] + max(...sc.pair.map((n) => { const { rig } = strippedOf(s.seedN, n); return rig.HD[1] * rig.scale; })) }; }
  const w = { hit, c: folk.c, o, r: max(...P.ring) * 0.9, two, who: who && (kind === 'him' || kind === 'glass' ? { head: who.head, yaw: who.yaw } : aim(who)), place: P, t, swing: s.swing, rise: (d) => ground(sc.place, P.stage[1] + cos(P.way ?? 0) * d) }, q0 = { p: on1.p, sec: on1.sec, k: shot.k, s: shot.s }, [[x0, x1], [z0, z1]] = P.lens ?? P.half.map((h) => [-h + 24, h - 24]);
  // the side there is room on, settled where the shot begins so that it never changes its mind
  const turned = (w1) => (w1.hit ? { ...w1, hit: { ...w1.hit, side: -w1.hit.side } } : w1), other = { ...q0, s: -q0.s }, cut = (w1, q) => { const { eye } = SHOTS[kind](w1, { ...q, p: 0 }); return hypot(eye[0] - clamp(eye[0], o[0] + x0, o[0] + x1), eye[2] - clamp(eye[2], o[2] + z0, o[2] + z1)); }; let flip = false;
  if (['strike', 'round', 'tight', 'feet', 'low'].includes(kind)) { const w1 = { ...w, two: placesAt(sc.bout, shot.at).two.map((p) => ({ head: [p.x + folk.c[0], folk.c[1] + 160, p.z + folk.c[2]], yaw: p.yaw })) }; flip = cut(w1, q0) > 30 + cut(turned(w1), other); }
  const v = SHOTS[kind](flip ? turned(w) : w, flip ? other : q0);
  if (who?.desk && kind !== 'room') v.eye = v.eye.map((e, i) => lerp(who.head[i], e, 0.68)); // between two partitions there is less of it
  // it stays in the room, or at the desk
  const x = clamp(v.eye[0], o[0] + x0, o[0] + x1), z = who?.desk || kind === 'detail' ? v.eye[2] : clamp(v.eye[2], o[2] + z0, o[2] + z1), fl = o[1] + ground(sc.place, z - o[2]), y = clamp(v.eye[1], fl + 7, fl + (sc.place === 'stair' ? 205 : P.h - 14));
  return { ...v, kind, eye: [x, y, z], near: v.near ?? v.at };
}

/** The state as plain numbers: the camera, who is there and how they stand, the lamps, the print. */
export function viewOf(s) {
  const t = s.cyc / s.cps, on1 = onAt(s.plan, t), base = on1.scene; let { shot } = on1, sc = base, lens = null; const f = on1.flash;
  if (f) { if (f.of === 'him') shot = { ...shot, kind: 'eyes', alone: STILL, who: 0, k: f.k, vanish: 0, elsewhere: null }; else if (f.of === 'stare') lens = 1; else if (f.of === 'nobody') shot = { ...shot, nobody: 1 }; else shot = { ...shot, kind: 'wide', k: f.k, elsewhere: 'office', vanish: 0 }; }
  if (shot.elsewhere) { const n = seatsOf(base, s.seedN)[shot.who]?.n ?? 2, office = shot.elsewhere === 'office'; sc = { ...base, key: `${base.key}e${shot.salt}`, place: shot.elsewhere, mode: office ? 'mundane' : 'gather', bout: null, pair: base.pair, riser: 0, dropout: 0 }; if (!office) shot = { ...shot, alone: n }; else shot = { ...shot, who: max(0, seatsOf(sc, s.seedN).findIndex((p) => p.pose)) , as: n }; }
  let folk = peopleOf(s, shot, sc, t); if (shot.as !== undefined) folk.crowd = folk.crowd.map((x) => (x.i === shot.who ? peopleOf(s, { ...shot }, { ...sc }, t).crowd.find((y) => y.i === x.i) : x));
  let cam = cameraAt(s, shot, sc, on1, t, folk); if (lens) folk = peopleOf(s, shot, sc, t, { lens: [cam.eye[0], cam.eye[2]] });
  // the hand
  const rising = base.riser ? smooth(base.until - base.riser, base.until, t) : 0, nerve = lerp(0.35, 1.25, base.loud) * (base.mode === 'after' || base.mode === 'empty' ? 0.55 : 1) + 1.5 * rising, close = clamp(hypot(...cam.eye.map((v, i) => v - cam.near[i])) / 220, 0.22, 1), sd = shot.salt * 3.7, shake = (k, r = 1) => n1(t * r, k + sd), D = hypot(...cam.at.map((v, i) => v - cam.eye[i])), hum = 0.0016 * s.bass * D;
  const eye = cam.eye.map((v, i) => v + shake(i) * 3.2 * nerve * close), look = cam.at.map((v, i) => v + shake(i + 5, 1.3) * 0.016 * nerve * D + hum * sin(t * (71 + 13 * i)));
  let roll = (cam.roll ?? 0) + 0.022 * nerve * shake(9, 0.7) + 0.02 * s.snare * (s.snares % 2 ? 1 : -1) + 0.22 * rising * shake(11, 0.8), whip = 0; const next = s.plan.scenes[base.key + 1];
  if (next?.spin && base.until - t < 0.4) { whip = (1 - (base.until - t) / 0.4) ** 3; roll += 2.4 * whip; } if (base.spin && base.key && t - base.at < 0.45) { const k = 1 - (t - base.at) / 0.45; whip = k ** 3; roll -= 2.4 * whip; }
  // a blow goes through whoever holds the camera too: the picture is knocked over and comes back, and for two frames it is too bright
  const H = folk.pair.length && folk.hit && ['strike', 'round', 'tight', 'into', 'low', 'over'].includes(cam.kind) ? folk.hit : null, jolt = H ? H.blow.w * exp(-H.age * 9) : 0, flare = H && H.age < 0.045 ? H.blow.w : 0; if (H) { roll += 0.075 * jolt * cos(H.age * 46) * (H.blow.side > 0 ? 1 : -1); look[0] += 0.045 * D * jolt * sin(H.age * 61); look[1] += 0.035 * D * jolt * cos(H.age * 53); }
  const view = { eye, at: look, fov: cam.fov * (1 - 0.07 * jolt) * (1 - 0.018 * s.kick) * (1 + 0.03 * shake(13, 0.3)), roll };

  // the lamps
  const P = PLACES[sc.place], o = toRoom(sc.place, [0, 0, 0]), dark = (shot.swallow ? 1 - 0.94 * smooth(0.55, 0.95, on1.p) : 1), out = base.dropout && t > base.until - base.dropout ? 1 : 0, key = KEY[sc.place];
  const on2 = (i) => { const dead = i === key || i === 0 || sc.place === 'stair' ? 1 : sc.dead[i], blink = hash(s.hats, i + 3) < (i === key ? 0.35 : 0.6) ? s.hat : 0, sick = i ? 1 - (i === key ? 0.34 : 0.7) * blink - 0.25 * s.snare * (i === key ? 0.6 : 1) : 0.82 + 0.5 * s.kick; return dead * sick * (1 - 0.16 * s.bass) * (out && i !== key ? 0.05 : out ? 0.4 : 1) * dark * (1 + 0.35 * rising * n1(t * 3, i)); };
  const mv = (p) => p && p.map((v, i) => v + o[i]), lamps = P.lamps({ on: on2, swing: s.swing, heat: clamp(0.5 + 0.5 * n1(t * 2, 3) + 0.4 * s.bass) }).map((l) => ({ ...l, a: mv(l.a), b: mv(l.b), from: mv(l.from), aim: mv(l.aim), at: mv(l.at), k: max(l.k, 0.02) }));

  // what the water and the glass say, which is not always what is there
  const wall = P.glass && !['feet', 'top'].includes(cam.kind), g = wall ? { n: P.glass.n, d: P.glass.d + P.glass.n.reduce((a, v, i) => a + v * o[i], 0) } : { n: [0, 1, 0], d: folk.c[1] }, all = [...folk.pair, ...folk.crowd]; let shown = null;
  if (base.odd === 'gone' && !f) shown = folk.pair.slice(0, 1); else if (base.odd === 'late' && folk.pair.length) shown = [...peopleOf(s, shot, sc, t - 0.8, { pairOnly: true }).pair, ...folk.crowd]; else if (base.odd === 'him' && folk.pair.length) shown = [...peopleOf(s, { ...shot, alone: STILL, kind: 'face' }, { ...sc, bout: null }, t).crowd];
  // whoever is in the lens's way is not
  const flat = (p) => hypot(p.x - eye[0], p.z - eye[2]), aimAt = cam.near, L = hypot(aimAt[0] - eye[0], aimAt[2] - eye[2]) || 1, off = (p) => abs((p.x - eye[0]) * (aimAt[2] - eye[2]) - (p.z - eye[2]) * (aimAt[0] - eye[0])) / L, along1 = (p) => ((p.x - eye[0]) * (aimAt[0] - eye[0]) + (p.z - eye[2]) * (aimAt[2] - eye[2])) / L;
  const seen = all.filter((p) => { const subject = p.i !== undefined && p.i === shot.who; if (subject) return true; const d = flat(p); return !(d < 40 || p.i !== undefined && along1(p) > 0 && along1(p) < L - 30 && off(p) < (OPEN.has(cam.kind) ? 120 : cam.clear ? 30 : cam.kind === 'wide' && PLACES[sc.place].cramped ? 55 : 0)); });
  // the copy it is on. Whoever holds the camera opens up for what is in front of it, and never quite enough
  const lit = (p) => lamps.reduce((a, l) => a + (l.color[1] * 1e4) / (l.b ? l.a.map((q, i) => (q + l.b[i]) / 2) : l.a).reduce((d, q, i) => d + (q - p[i]) ** 2, 2600), 0.02), pale = (p) => (parseInt(p.m.person.skin.slice(3, 5), 16) / 255) ** 2;
  const met = lit(cam.near), hot = PAIRED.has(cam.kind) || shot.struck ? max(...folk.pair.map((p) => lit(p.head) * max(0.2, pale(p)))) : 0.02 /* a pale man under the bulb would burn out */, open = min(7 / met, 1.5 / hot, clamp((6 / met) ** 0.46, 0.44, 2.4)) * (1 / max(0.4, dark * (out ? 0.4 : 1)) > 1.05 ? 0.75 : 1);
  const since = t - base.at, grade = P.grade, dusk = 1 - 0.4 * smooth(3, 0, t) - 0.95 * smooth(s.plan.total - 2.5, s.plan.total, t), floorHit = base.bout?.blows.findLast((b) => b.floor && b.t <= t), was = cameraLate(s, shot, sc, on1, t, cam, nerve, sd);
  const print = { ...grade, green: grade.green * 0.62 + 0.10 * (base.deep - 0.5), sat: grade.sat * (1 - 0.12 * base.deep), expo: (P.expo ?? 1) * open * (cam.kind === 'detail' ? 1.5 : cam.kind === 'top' ? 0.75 : 1) * dusk * (1 + 0.10 * s.kick) * (f ? 1.5 : 1) * (1 + 0.5 * flare) * (cam.kind === 'strike' ? 0.8 : 1), dirt: 0.7 + 0.8 * base.deep, black: grade.black ?? 0.065, slip: base.loud > 0.45 && base.key && since < 0.13 ? 0.22 * (1 - since / 0.13) : 0, burn: base.key % 4 === 2 && since < 0.5 ? 1.15 * (1 - since / 0.5) : 0, ghost: clamp((floorHit ? 0.9 * exp(-(t - floorHit.t) * 1.6) : 0) + 0.5 * rising * s.snare), smear: [clamp(was[0] + 0.05 * whip, -0.06, 0.06), clamp(was[1] + 0.05 * whip, -0.06, 0.06)] };
  return { t, cam: view, kind: cam.kind, detail: cam.detail ?? null, place: sc.place, scene: base, shot, people: seen, shown, lamps, glass: g, print, mode: sc.mode, ambient: P.ambient, wet: P.wet, haze: P.haze * (0.7 + 0.35 * s.mel + 0.35 * base.loud) * 0.62, focus: { at: max(28, hypot(...cam.near.map((v, i) => v - eye[i]))), blur: cam.blur ?? 1.5 }, c: folk.c, hit: folk.hit, spots: spotsOf(s, sc, t, folk.c) };
}
/** Where it has dripped in this fight, once somebody is bleeding: [{ at, r, k }], on the floor and there to stay. */
function spotsOf(s, sc, t, c) {
  const out = []; for (const b of sc.bout?.blows ?? []) { if (b.floor || b.body || b.t > t) continue; const n = sc.pair[1 - b.by], B = bloodOf(s.plan, n, b.t + 5), much = B ? B.face[0] + B.face[1] + B.face[2] : 0; for (let i = 0; i < 2 + 4 * b.w * min(1, much); i++) { const at = b.t + 0.35 + i * (0.5 + 0.7 * hash(b.t, i)), age = t - at; if (age < 0) break; const p = placesAt(sc.bout, at).two[1 - b.by], a = p.yaw + 1.6 * (hash(b.t, i + 9) - 0.5), d = 12 + 26 * hash(b.t, i + 19), x = p.x + sin(a) * d, z = p.z + cos(a) * d; out.push({ at: [c[0] + x, c[1] + ground(sc.place, z + PLACES[sc.place].stage[1]) - ground(sc.place, PLACES[sc.place].stage[1]), c[2] + z], r: 0.7 + 1.5 * hash(b.t, i + 29) ** 2, k: min(1, age * 12), turn: 6 * hash(b.t, i + 39) }); } } return out.slice(-40);
}
/** How fast the picture goes by, across and up, as a share of it in a twenty-fourth of a second. */
function cameraLate(s, shot, sc, on1, t, cam, nerve, sd) { const v = (k) => (n1((t + 0.02) * 1.3, k + 5 + sd) - n1((t - 0.02) * 1.3, k + 5 + sd)) * 0.016 * nerve / cam.fov; return [v(0) * 0.8, v(1) * 0.8]; }

// ---- the picture
const troupe = createTroupe('boxing-spatial', LOOK), NOTHING = { light: [0, 1, 0], shade: [0, 0, 0], back: '#000000', alpha: 1, fall: 0, meshes: () => [] }; let last = null;
/** Who has to be cut, the first ones wanted first. */
export function itemsOf(s) {
  if (order?.plan === s.plan) return order.l; const seen = new Set(), l = [], add = (n) => { if (!seen.has(n)) { seen.add(n); const m = memberOf(s.seedN, n); l.push(...itemsFor(m.key, m.person)); } }, strip = (n) => { const m = strippedOf(s.seedN, n); if (seen.has(m.bodyKey)) return; seen.add(m.bodyKey); l.push(itemsFor(m.key, memberOf(s.seedN, n).person)[0], itemsFor(m.bodyKey, m.person)[1]); }, from = max(0, s.plan.scenes.findLastIndex((x) => x.at <= s.cyc / s.cps));
  for (let i = 0; i < s.plan.scenes.length; i++) { const sc = s.plan.scenes[(from + i) % s.plan.scenes.length]; if (sc.bout) sc.pair.forEach(strip); seatsOf(sc, s.seedN).forEach((p) => add(p.n)); } for (let n = 0; n < CAST; n++) add(n);
  order = { plan: s.plan, l }; return l;
}
let order = null;
const specks = (n, w, h, r, long = 1) => () => { const b = build(); for (let i = 0; i < n; i++) { const x = (hash(i, 1) - 0.5) * w, y = hash(i, 2) * h, z = (hash(i, 3) - 0.5) * w, q = r * (0.4 + hash(i, 4)), a = hash(i, 5) * 6.28; b.quad([x, y, z], [q * cos(a), 0, q * sin(a)], [0, q * long, 0], [1, 1, 1], [1, 1, 0.6, 0.6]); } return [b.mesh(24)]; };
// something wet on the floor, 100 across: no two edges alike, and a few specks thrown out of it
const spot = (n) => () => { const b = build(), r = (u) => 74 + 13 * sin(u * 2 * PI * 3 + n) + 8 * sin(u * 2 * PI * 7 + n * 2.3) + 5 * sin(u * 2 * PI * 11 + n); b.grid(36, 3, (u, v) => ({ p: [sin(u * 2 * PI) * r(u) * v, 0, cos(u * 2 * PI) * r(u) * v], n: [0, 1, 0], c: [1, 1, 1], a: v > 0.95 ? 0 : 1 })); for (let i = 0; i < 5; i++) { const a = 6.28 * hash(i, n), d = 105 + 70 * hash(i, n + 5), q = 5 + 9 * hash(i, n + 9); b.grid(10, 1, (u, v) => ({ p: [sin(a) * d + sin(u * 2 * PI) * q * v, 0, cos(a) * d + cos(u * 2 * PI) * q * v], n: [0, 1, 0], c: [1, 1, 1] })); } return [b.mesh(24)]; };
const beads = (n, r, up) => () => { const b = build(); for (let i = 0; i < n; i++) { const a = 6.28 * hash(i, 3), d = 25 + 75 * hash(i, 5), h = up * hash(i, 7), q = r * (0.5 + hash(i, 9)); b.ball([sin(a) * d, h, cos(a) * d], [q, q * 1.2, q], [1, 1, 1], 6, 5); } return [b.mesh(39)]; };
// what flies off a head, ahead of the blow (+z), 100 long: thin streaks, each the way it goes
const spray = (n, wide, r) => () => { const b = build(); for (let i = 0; i < n; i++) { const a = 6.28 * hash(i, 1), o = wide * hash(i, 2) ** 0.7, d = [sin(a) * o, cos(a) * o * 0.8 + 0.12, 1], l = hypot(...d), f = 30 + 70 * hash(i, 3), g = f * (0.90 + 0.08 * hash(i, 4)), q = r * (0.4 + hash(i, 5)); b.bar(d.map((x) => (x / l) * g), d.map((x) => (x / l) * f), q * 0.2, q, [1, 1, 1], 5); } return [b.mesh(24)]; };

function thingsOf(s, v, people) {
  const out = [], P = PLACES[v.place], T = troupe.prop, { eye } = v.cam, t = v.t, o = toRoom(v.place, [0, 0, 0]), key = v.lamps[0], lit = (p, k = 1) => { let c = [0, 0, 0]; for (const l of v.lamps) { const m = l.b ? l.a.map((q, i) => (q + l.b[i]) / 2) : l.a, d = m.reduce((a, q, i) => a + (q - p[i]) ** 2, 900); c = c.map((q, i) => q + (l.color[i] * 1e4) / d); } return c.map((q) => min(2, q * k)); };
  for (const n of [v.place, ...P.next]) { const q = toRoom(n, [0, 0, 0]); out.push({ of: T(n, meshesOf(n)), m: at(...q) }); if (PLACES[n].front) out.push({ of: T(`${n}:front`, PLACES[n].front), m: at(...q), front: true, crack: 1, shadow: false }); }
  for (const l of v.lamps) { const tint = l.color.map((c) => c / l.k); if (l.fitting === 'tube') out.push({ of: T('tube', tube), m: at(...l.at, 1, l.yaw), tint, bright: 0.9 * l.k, shadow: false }); else if (l.fitting === 'bulb') { const [x, z] = l.tilt; out.push({ of: T('bulb', bulb), m: at(...l.at), tint, bright: 0.8 * l.k, shadow: false }, { of: T('shade', shade), m: hang(l.at, x, z), shadow: false }); } }
  // what is in the air: dust always, grit from the ceiling after a kick, rain in the alley, steam
  const c = v.c, near = (y) => [eye[0], y, eye[2]], soft = lit([c[0], c[1] + 150, c[2]], 0.5); if (!P.rain) for (let i = 0; i < 2; i++) out.push({ of: T('dust', specks(300, 620, 300, 0.26)), m: at(c[0] + 40 * sin(t * 0.07 + i * 2), c[1] - 8 + 12 * sin(t * 0.13 + i), c[2] + 40 * cos(t * 0.05 + i), 1, i * 2 + t * 0.012), tint: soft, glow: 0.4 });
  for (const k of s.grit) { const age = t - k.t; if (age > 0 && age < 1.5 && !P.rain) out.push({ of: T('grit', specks(110, 420, 70, 0.42, 2.6)), m: at(c[0] + 90 * (hash(k.n, 1) - 0.5), c[1] + P.h - 90 - (P.h > 500 ? 360 : 0) - 330 * age * age, c[2] + 90 * (hash(k.n, 2) - 0.5), 1, hash(k.n, 3) * 6), tint: soft, glow: 0.9 * k.g * (1 - age / 1.5) }); }
  if (P.rain) { const H = 700; for (let i = 0; i < 2; i++) out.push({ of: T('rain', specks(420, 620, H, 0.32, 78)), m: at(eye[0] * 0.5 + c[0] * 0.5, c[1] + H - ((t * 940 + i * H) % (2 * H)), eye[2] * 0.6 + c[2] * 0.4, 1, i * 1.7), tint: [0.55, 0.62, 0.66], glow: 0.16 + 0.05 * s.hat }); }
  (P.steam ?? []).forEach((p0, i) => { const p = p0.map((q, j) => q + o[j]); for (let j = 0; j < 4; j++) { const u = (t * 0.42 + j / 4 + i * 0.3) % 1, q = [p[0] + 40 * u, p[1] + 110 * u, p[2] + 14 * sin(u * 5 + i)]; out.push({ of: T('glow', AIR.glow), m: facing(q, eye, 22 + 70 * u), tint: lit(q, 0.35), mist: 0.30 * sin(PI * u) * (0.6 + 0.5 * s.bass) }); } });
  // water: a drop off the ceiling now and then, the few beads it throws up, and the wet place where the ones before it fell
  const wet = (p, r, k, turn, tint) => out.push({ of: T(`spot${floor(turn * 7) % 4}`, spot(floor(turn * 7) % 4)), m: at(p[0], p[1], p[2], r / 100, turn), tint, mist: k });
  const drops = [v.detail?.drop, v.mode === 'empty' || v.mode === 'after' ? [P.stage[0] + 30, P.h > 500 ? 420 : P.h - 14, P.stage[1] - 20] : null].filter(Boolean); for (const [i, d] of drops.entries()) { const y0 = d[1] + o[1], fl = o[1] + ground(v.place, d[2]), q = [d[0] + o[0], fl + 0.5, d[2] + o[2]], secs = 1.9 + 0.7 * i, u = (t + i * 0.9) % secs, y = y0 - 490 * u * u, land = Math.sqrt(max(0, y0 - fl) / 490), a = u - land; wet(q, 5.5, 0.55, 0.3 + i, lit(q, 0.02)); if (y > fl) out.push({ of: T('drop', () => [build().ball([0, 0, 0], [0.35, 1.5, 0.35], [0.6, 0.66, 0.6], 8, 6).mesh(39)]), m: at(q[0], y, q[2]), shadow: false }); if (a > 0 && a < 0.26) out.push({ of: T('beads', beads(9, 4.5, 60)), m: at(q[0], fl + 62 * a - 260 * a * a, q[2], [0.012 + 0.2 * a, 0.03 + 0.05 * a, 0.012 + 0.2 * a]), tint: [0.55, 0.6, 0.55], shadow: false }); }
  for (const p of v.spots) wet([p.at[0], p.at[1] + 0.35, p.at[2]], p.r * p.k * 1.3, 0.86, p.turn, lit(p.at, 1).map((q, i) => q * [0.05, 0.003, 0.003][i]));
  // what a blow shakes loose: sweat, and from somebody already open a little blood
  const b = v.hit; if (b && people.length && b.age < 0.5) { const yaw = atan2(b.go[0], b.go[2]), g = b.age, far = 0.10 + 1.15 * g ** 0.62, p = [b.at[0], b.at[1] - 210 * g * g, b.at[2]], l = lit(b.at, 1), k = b.blow.w * (1 - g / 0.5); out.push({ of: T('sweat', spray(110, 1.1, 0.16)), m: at(...p, far, yaw), tint: l.map((q) => 0.03 + 0.4 * q), glow: 0.55 * k * (b.blow.body ? 0.35 : 1) }); if (g < 0.09) out.push({ of: T('glow', AIR.glow), m: facing(b.at, eye, 9 + 130 * g), tint: l, glow: 0.35 * (1 - g / 0.09) * b.blow.w });
    const had = bloodOf(s.plan, b.n, b.blow.t - 0.01); if (!b.blow.body && (b.blow.w > 0.8 || had?.face.some((q, i) => i < 3 && q > 0.2))) out.push({ of: T('flecks', spray(22, 0.7, 0.42)), m: at(...p, far * 0.9, yaw), tint: l.map((q, i) => q * [0.06, 0.004, 0.003][i]), mist: 0.9 * k }); }
  // a cigarette here and there
  for (const p of v.people) if (p.hand && p.m.n % 2 === 0) { const e = on(p.bones, HAND, p.m.rig.wrist(1).map((q, i) => q + [1, -9, 5][i])); out.push({ of: T('glow', AIR.glow), m: facing(e, eye, 1.6 + 1.2 * s.hat), tint: [1, 0.32, 0.06], glow: 1 }); }
  return out;
}
const hang = ([x, y, z], sx, sz) => { const a = -sx * 0.005, b = -sz * 0.005, m = at(x, y, z); m[4] = a; m[6] = b; m[1] = -a; m[9] = -b; return m; };

/** Where there is nothing to draw it with: a lamp, a floor, and those who stand on it. */
function plain(v, ctx, w, h) {
  const { eye, at: to, fov } = v.cam, f = to.map((q, i) => q - eye[i]), l = hypot(...f) || 1, fw = f.map((q) => q / l), rl = hypot(fw[0], fw[2]) || 1, r = [-fw[2] / rl, 0, fw[0] / rl], u = [-fw[1] * r[2], fw[0] * r[2] - fw[2] * r[0], fw[1] * r[0]].map((q, i) => (i === 1 ? -q : q)), k = h / 2 / Math.tan(fov / 2);
  const to2 = (p) => { const d = p.map((q, i) => q - eye[i]), z = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]; return z < 20 ? null : [w / 2 + ((d[0] * r[0] + d[2] * r[2]) / z) * k, h / 2 - ((d[0] * u[0] + d[1] * abs(u[1]) + d[2] * u[2]) / z) * k, k / z]; };
  ctx.save(); ctx.globalAlpha = 1; ctx.fillStyle = '#0a0d0a'; ctx.fillRect(0, 0, w, h); const g = ctx.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.3, h); g.addColorStop(0, `rgba(190,150,70,${(0.4 * v.print.expo).toFixed(3)})`); g.addColorStop(1, 'rgba(20,30,18,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#050605';
  for (const p of [...v.people].sort((a, b) => hypot(b.x - eye[0], b.z - eye[2]) - hypot(a.x - eye[0], a.z - eye[2]))) { const q = to2(p.head); if (!q) continue; const [x, y, z] = q; ctx.beginPath(); ctx.arc(x, y, 12 * z, 0, 2 * PI); ctx.fill(); ctx.fillRect(x - 22 * z, y + 14 * z, 44 * z, 150 * z); }
  ctx.restore();
}

export default {
  name: 'boxing-spatial',
  quality: troupe.quality,
  /** An export waits for everybody, finished, and is drawn at the best there is. */
  async prepare() { if (last) await troupe.finish(itemsOf(last)); else troupe.quality.pin(); },
  release() { troupe.quality.unpin(); },
  // cyc: the song's clock; kick, snare, hat, bass, mel, voice: what the last hits left, 0..1; swing: the bulb on its wire (cm) and how fast it goes; grit: what the last few kicks shook down
  init(score) {
    const s = { seedN: (score.seed ?? 1) % 9973, cps: score.cps || 0.5, slotOf: slotsOf(score), plan: planOf({ ...score, seed: (score.seed ?? 1) % 9973 }), cyc: 0, kick: 0, snare: 0, hat: 0, bass: 0, mel: 0, voice: 0, speaks: -1, kicks: 0, snares: 0, hats: 0, swing: [14, 6], speed: [0, 0], grit: [] };
    last = s; troupe.open(itemsOf(s)); return s;
  },
  rescore(s, score) { s.cps = score.cps || s.cps; s.slotOf = slotsOf(score); s.plan = planOf({ ...score, seed: s.seedN }); },
  step(s, dt, events, clock) {
    s.cyc = clock.cycle; const t = s.cyc / s.cps; for (const [k, r] of [['kick', 7], ['snare', 6], ['hat', 13], ['bass', 2.6], ['mel', 1.3]]) s[k] = decay(s[k], r, dt);
    for (const e of events) {
      const slot = s.slotOf[e.layer] ?? DEFAULT_SLOT[e.kind] ?? 'grain', g = clamp((e.gain ?? 1) * (e.velocity ?? 1)), role = e.role, low = typeof e.note === 'number' && e.note < 47;
      if (role === 'pulse') { s.kick = max(s.kick, 0.4 + 0.6 * g); s.kicks++; const a = hash(s.kicks, 5) * 6.28; s.speed[0] += 95 * g * sin(a); s.speed[1] += 95 * g * cos(a); s.grit = [...s.grit, { t, n: s.kicks, g }].slice(-3); } else if (role === 'impact') { s.snare = max(s.snare, 0.4 + 0.6 * g); s.snares++; } else if (role) { s.hat = max(s.hat, 0.35 + 0.65 * g); s.hats++; }
      else if (slot === 'ground' || low) s.bass = max(s.bass, 0.5 + 0.5 * g); else if (e.note === null && e.dur > 0.6 * s.cps) s.speaks = t + e.dur / s.cps; else if (slot === 'line' || slot === 'counter' || slot === 'field') s.mel = max(s.mel, 0.4 + 0.6 * g); else if (slot === 'transition') s.kick = 1; else { s.hat = max(s.hat, 0.5 * g); s.hats++; }
    }
    s.voice += ((t < s.speaks ? 1 : 0) - s.voice) * min(1, dt * 9);
    s.swing.forEach((x, i) => { s.speed[i] += (-x * 7.4 - s.speed[i] * 0.55) * dt; s.swing[i] = clamp(x + s.speed[i] * dt, -58, 58); });
  },
  draw(s, ctx, w, h) {
    const v = viewOf(s); if (!troupe.open(itemsOf(s), true)) { plain(v, ctx, w, h); return; }
    const cut = (p) => troupe.has(p.m.key, p.m.bodyKey), pair = v.people.filter((p) => p.i === undefined), both = pair.every(cut), cast = (p) => (cut(p) && (p.i !== undefined || both) ? troupe.person(p.m.key, p.m.rig, p.q, { move: p.move, bodyKey: p.m.bodyKey, blood: p.blood, sweat: p.sweat, shade: p.again ? [0.55, 0.55, 0.6] : null }) : null), people = v.people.map(cast).filter(Boolean), shown = v.shown?.map(cast).filter(Boolean);
    ctx.save(); troupe.show(ctx, w, h, { set: NOTHING, people, shown, things: thingsOf(s, v, people), cam: v.cam, lamps: v.lamps, ambient: v.ambient, glass: v.glass, wet: v.wet, haze: v.haze, focus: v.focus, print: v.print, t: v.t }); ctx.restore();
  },
};
