// boxing-spatial's director. Nothing here is a story, and nothing explains itself:
//   planOf   the edit, made once from the score: the song's sections cut into scenes (a place, what goes on in it, who is
//            there), the scenes into shots, and the frames that are gone before anybody is sure of them (`flashes`)
//   SHOTS    the vocabulary: each a camera, as a function of the people in front of it and of how far through the shot we are
// It is plain data and a function of the score alone, so a seek, a play and an export cut on the same frames. Times are in
// seconds of the song. The rules of the edit:
//   a quiet scene holds its shots, a loud one cuts, on a snare if there is one where the cut was due
//   a run of quick cuts goes between two or three shots only, and a long look follows it
//   sections with the same parts come back to the same place, and each time something in it is not as it was
//   after a loud passage breaks off: who is left, or the empty room; water
//   a voice is somebody's face; a blow is seen square on and without a cut, and then, often, what it did
//   from the second third on, things stop agreeing: a reflection, a man who does not move, a crowd that is not there in the
//   next shot, a desk
import { comingOf } from '../host.mjs';
import { DEFAULT_SLOT } from '../kit.mjs';
import { smooth, hash } from '../troupe.mjs';
import { PLACES, NAMES, standing, ground, toRoom } from './places.mjs';
import { CAST, STILL, memberOf, strippedOf } from './cast.mjs';
import { boutOf } from './acts.mjs';
const { sin, cos, PI, min, max, floor, round, hypot, atan2, sign } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t;

// ---------- the vocabulary. w: { c: the middle of the floor [x, y, z], r, two: the pair's heads and yaws, who: the one it is about { head, yaw, to }, place, t }
// q: { p: 0..1 through it, sec, k: four numbers of its own, s: which side } -> { eye, at, fov, roll?, near?: what is in focus, blur, clear?: nobody stands in the way }
const dir = (a, d) => [sin(a) * d, cos(a) * d], from = ([x, y, z], a, d, up) => { const [u, v] = dir(a, d); return [x + u, y + up, z + v]; }, go = (q, v) => (q.p - 0.5) * q.sec * v;
const mid = (w) => (w.two ? [0, 1, 2].map((i) => (w.two[0].head[i] + w.two[1].head[i]) / 2) : [w.c[0], w.c[1] + 160, w.c[2]]), axis = (w) => (w.two ? atan2(w.two[1].head[0] - w.two[0].head[0], w.two[1].head[2] - w.two[0].head[2]) : 0);
/** Which side of the floor to look from: any, but in a passage along it. */
const side = (w, q) => (w.place.way === undefined ? q.k[0] * 6.28 : w.place.way + (q.k[0] - 0.5) * 0.7 + (q.k[2] < 0.35 ? PI : 0));
export const SHOTS = {
  // --- one of them
  face: (w, q) => { const h = w.who; return { eye: from(h.head, h.yaw + q.s * (0.12 + 0.5 * q.k[0]), 88 - 26 * q.k[1] - clamp(go(q, 2), -14, 14), -9 + 13 * q.k[2]), at: from(h.head, h.yaw + PI / 2, q.s * 7, -4), fov: 0.5, blur: 3.4, clear: 1 }; },
  eyes: (w, q) => { const h = w.who; return { eye: from(h.head, h.yaw + q.s * (0.1 + 0.35 * q.k[0]), 50 - clamp(go(q, 1), -6, 6), 2 + 5 * q.k[1]), at: from(h.head, h.yaw + PI / 2, q.s * 3, 1), fov: 0.42, blur: 2.6, clear: 1 }; },
  profile: (w, q) => { const h = w.who, a = h.yaw + q.s * (1.25 + 0.3 * q.k[0]); return { eye: from(h.head, a, 96, 2 - 12 * q.k[1]), at: from(h.head, h.yaw, 16 + go(q, 2.4), -5), fov: 0.52, blur: 3, clear: 1 }; },
  over: (w, q) => { const h = w.who; return { eye: from(h.head, h.yaw + PI + q.s * (0.5 + 0.2 * q.k[0]), 74, 5 + 9 * q.k[1]), at: from(mid(w), 0, 0, -28), fov: 0.72, near: mid(w), blur: 2.4 }; },
  // --- the two
  strike: (w, q) => { const { at, yaw, side, body, far } = w.hit, a = yaw + side * (1.62 + 0.36 * q.k[0]), m = [(at[0] + w.hit.c[0]) / 2, w.hit.top - (body ? 40 : 30), (at[2] + w.hit.c[1]) / 2], low = q.k[1] < 0.3; return { eye: from(m, a, far * (1.6 + 0.3 * q.k[2]), low ? -34 : 6), at: m, fov: 0.74, near: at, blur: 1.1, clear: 1 }; }, // square to a blow, on the side the fist comes from, and it does not move: what moves is them
  round: (w, q) => { const m = mid(w), a = axis(w) + q.s * (1.45 + 0.3 * q.k[0]) + q.s * go(q, 0.16); return { eye: from([m[0], w.c[1], m[2]], a, 212 - 34 * q.k[1], 142 - 30 * q.k[2]), at: from(m, 0, 0, -34), fov: 0.8, blur: 1.4, clear: 1 }; },
  tight: (w, q) => { const m = mid(w), a = axis(w) + q.s * (1.3 + 0.5 * q.k[0]) + q.s * go(q, 0.12); return { eye: from([m[0], w.c[1], m[2]], a, 138, 146 - 20 * q.k[1]), at: from(m, 0, 0, -14), fov: 0.68, blur: 2.2, clear: 1 }; },
  into: (w, q) => { const [a, b] = q.s > 0 ? w.two : [w.two[1], w.two[0]], y = atan2(b.head[0] - a.head[0], b.head[2] - a.head[2]); return { eye: from(a.head, y + PI - q.s * 0.65, 52, 6), at: from(b.head, 0, 0, -8), fov: 0.62, near: b.head, blur: 3, clear: 1 }; }, // from behind one of their ears
  hands: (w, q) => { const a = q.s > 0 ? w.two[0] : w.two[1]; return { eye: from(a.head, a.yaw + q.s * (0.75 + 0.3 * q.k[0]), 88, -36 - 10 * q.k[1]), at: from(a.head, a.yaw, 25, -25), fov: 0.6, blur: 3.2, clear: 1 }; },
  feet: (w, q) => { const m = mid(w), a = axis(w) + q.s * (1.35 + 0.3 * q.k[0]); return { eye: from([m[0], w.c[1], m[2]], a, 168 - 20 * q.k[1], 9), at: [m[0], w.c[1] + 27, m[2]], fov: 0.62, blur: 2.4, clear: 1, floor: 1 }; },
  low: (w, q) => { const m = mid(w), a = axis(w) + q.s * (1 + 0.8 * q.k[0]) + go(q, 0.05); return { eye: from([m[0], w.c[1], m[2]], a, 178, 17), at: from(m, 0, 0, -26), fov: 1.02, blur: 1, roll: q.s * (0.1 + 0.16 * q.k[1]), clear: 1 }; },
  top: (w, q) => ({ eye: [w.c[0] + 92 * q.s, w.c[1] + min(w.place.h - 18, 560), w.c[2] + 44], at: [w.c[0] + 14 * q.s, w.c[1] + 40, w.c[2]], fov: w.place.h > 400 ? 0.8 : 1.35, blur: 0.8, roll: q.k[0] * 6 + q.s * go(q, 0.16) }),
  legs: (w, q) => { const a = q.k[0] * 6.28; return { eye: from(w.c, a, w.r + 95, 44 + 14 * q.k[1]), at: from(mid(w), 0, 0, -62), fov: 0.72, near: mid(w), blur: 2.2 }; }, // through the ones in front
  // --- the room
  wide: (w, q) => { const a = side(w, q) + q.s * go(q, 0.02), y = q.k[1] < 0.5 ? 52 : min(212, w.place.h - 45); return { eye: from(w.c, a, w.r + 210 - clamp(go(q, 7), -50, 50), y), at: from(w.c, a, -40, 104), fov: 0.96, blur: 0.7 }; },
  room: (w, q) => { const a = side(w, q); return { eye: from(w.c, a, w.r + 170 - clamp(go(q, 9), -90, 90), 88 + 50 * q.k[1]), at: from(w.c, a, -120, 100), fov: 1.02, blur: 0.6 }; },
  detail: (w, q) => { const l = Object.values(w.place.details), d = l[floor(q.k[0] * l.length)], e = q.p * q.sec * 0.6, y = w.o; return { eye: d.eye.map((v, i) => v + y[i] + [e * q.s, 0, 0][i]), at: d.at.map((v, i) => v + y[i] + (d.swung ? [w.swing[0], 0, w.swing[1]][i] : 0)), fov: 0.62, blur: 2.6, detail: d }; },
  walk: (w, q) => { const a = w.place.way ?? q.k[0] * 6.28, g = clamp(0.5 + go(q, 0.32), 0.05, 1.25), bob = q.p * q.sec * 5.2; return { eye: from(w.c, a, lerp(w.r + 230, 60, clamp(g, 0, 1)), 158 + 3 * Math.abs(sin(bob)) + w.rise(lerp(w.r + 230, 60, clamp(g, 0, 1)))), at: from(w.c, a, -160, 128), fov: 0.92, blur: 0.8, roll: 0.02 * sin(bob) }; },
  glass: (w, q) => { const h = w.who; return { eye: from(h.head, h.yaw + PI + q.s * 0.62, 92 - clamp(go(q, 2), -12, 12), 9), at: from(h.head, h.yaw, 66, -5), fov: 0.72, near: from(h.head, h.yaw, 100, 0), blur: 1.6, clear: 1 }; }, // over the shoulder of a man at a mirror
  him: (w, q) => { const h = w.who; return { eye: from(h.head, h.yaw + 0.16 * q.s, 330 - clamp(q.p * q.sec * 26, 0, 215), -16), at: from(h.head, 0, 0, -12), fov: 0.46, blur: 2, clear: 1 }; }, // the one who does not move, and we are going to him
};
const FACES = ['face', 'eyes', 'profile'];
const PAIR = ['round', 'tight', 'into', 'hands', 'feet', 'low'];
// what goes with what is going on, by how likely
const MENU = {
  empty: { room: 3, detail: 4, wide: 2, walk: 1.5 }, gather: { face: 3, wide: 1.6, detail: 1.4, profile: 2, eyes: 0.8, walk: 1.6, room: 0.8 }, mundane: { face: 2.6, wide: 2, profile: 1.6, room: 1.4, detail: 1 },
  circle: { round: 2.4, over: 2, face: 2.2, eyes: 1, legs: 1.4, hands: 1.4, feet: 0.4, wide: 1.2, into: 1.8, top: 0.7, profile: 1.2, detail: 0.5, low: 0.8 },
  fight: { round: 3.4, tight: 3.4, over: 1.8, face: 1.1, legs: 0.9, hands: 1.2, feet: 0.3, wide: 1.4, into: 2, top: 1.1, low: 2.4, eyes: 0.4, profile: 0.6 },
  grapple: { tight: 3, round: 2.4, feet: 0.4, low: 1.6, into: 1.4, face: 1.6, top: 1.4, over: 1.2, hands: 1 }, after: { round: 2, face: 2.2, eyes: 0.8, wide: 1.8, feet: 0.3, detail: 1.2, low: 1, profile: 1, top: 1 },
};
const SUITS = { empty: { stair: 2, bath: 2, boiler: 1.4, garage: 2, pit: 2, warehouse: 2, alley: 1.2 }, gather: { alley: 3, stair: 2.4, pit: 1.4, boiler: 1.2, bath: 1.2 }, circle: { pit: 3, garage: 2, boiler: 1.8, warehouse: 1.5, alley: 1 }, fight: { pit: 2.6, garage: 2.2, warehouse: 2.4, boiler: 1.8, bath: 1.2, alley: 1.3 }, grapple: { bath: 2.4, boiler: 2, pit: 2, alley: 1.6, garage: 1 }, after: { bath: 2, pit: 2.4, boiler: 1.5, warehouse: 1.5, garage: 1.4 }, mundane: { office: 5, bath: 2 } };

// ---------- who is there
const memo = new Map();
/** Everybody who stands about in a scene: [{ n: which of the cast, x, z (the place's own), y, yaw, row, id, pose?, seat? }]. */
export function seatsOf(sc, seedN) {
  const key = [seedN, sc.salt, sc.place, sc.mode, sc.loud, sc.him, sc.pair].join(':'); let l = memo.get(key); if (l) return l; if (memo.size > 60) memo.clear(); l = [];
  const h = (k) => hash(seedN * 2.3 + sc.salt * 9.1, k), rest = Array.from({ length: CAST - 1 }, (_, i) => i).filter((i) => !sc.pair.includes(i)).sort((a, b) => h(a + 3) - h(b + 3)), who = (i) => rest[i % rest.length], put = (o) => l.push({ y: 0, row: 0, id: l.length + sc.salt * 40, ...o });
  if (sc.mode === 'mundane' && sc.place === 'office') { for (let i = 0; i < 8; i++) { if (h(i + 60) < 0.2) continue; const s = i % 2 ? 1 : -1; put({ n: who(i), x: -22 + 200 * (i >> 1), z: s * 276, yaw: s > 0 ? 0 : PI, pose: 'desk' }); } if (sc.him) put({ n: STILL, x: -340, z: 60 * (h(80) - 0.5), yaw: PI / 2 }); }
  else if (sc.mode === 'mundane' || (sc.place === 'bath' && sc.mode === 'gather')) { for (let i = 0; i < 4; i++) if (h(i + 60) < 0.62 || !i) put({ n: who(i), x: -204 + 136 * i, z: -196, yaw: PI, pose: 'basin' }); if (sc.him) put({ n: STILL, x: 110 - 60 * h(81), z: 62, yaw: -2.6 }); put({ n: who(5), x: -170, z: 40, yaw: 1.2 }); }
  else if (sc.mode === 'gather' && sc.place === 'stair') for (let i = 0; i < 8; i++) { const z = 330 - i * 62 - 20 * h(i + 60), x = (i % 2 ? 1 : -1) * (32 + 12 * h(i + 70)); put({ n: i === 6 && sc.him ? STILL : who(i), x, z, y: ground('stair', z), yaw: i % 3 === 1 ? (x > 0 ? -1.2 : 1.2) : 0.3 * (h(i + 75) - 0.5), row: i & 1 }); }
  else if (sc.mode !== 'empty') { const slots = sc.mode === 'gather' ? 13 : 25, n = round(lerp(sc.mode === 'after' ? 4 : 8, sc.mode === 'gather' ? 9 : 21, sc.loud)); let i = 0, put1 = 0; const order = Array.from({ length: slots }, (_, k) => k).sort((a, b) => h(a + 100) - h(b + 100)); for (const k of order) { if (put1 >= n) break; const p = standing(sc.place, k, slots, 1 + (sc.salt % 7)); if (!p) continue; if (p.row === 0 && l.some((q) => hypot(q.x - p.x, q.z - p.z) < 46)) continue; const him = sc.him && put1 === min(3, n - 1); put({ ...p, n: him ? STILL : who(i++), y: ground(sc.place, p.z), yaw: p.yaw + (him ? 0 : 0.5 * (h(k + 130) - 0.5) * (sc.mode === 'gather' ? 5 : 1)), again: i > rest.length }); put1++; }
    // and behind them, where the room goes on: more, who see less of it
    if (sc.mode !== 'gather' && sc.mode !== 'after') for (let back = 1, more = round(lerp(3, 14, sc.loud)); back <= 2 && more > 0; back++) { const m = slots + 7 * back; for (const k of Array.from({ length: m }, (_, q) => q).sort((a, b) => h(a + 200 * back) - h(b + 200 * back))) { if (more <= 0) break; const p = standing(sc.place, k + 31 * back, m, 1 + (sc.salt % 7), back); if (!p || l.some((q) => hypot(q.x - p.x, q.z - p.z) < 52)) continue; put({ ...p, n: who(i++), y: ground(sc.place, p.z), yaw: p.yaw + 0.5 * (h(k + 230 * back) - 0.5), again: true }); more--; } } }
  if (sc.mode === 'empty' && sc.him) { const p = standing(sc.place, floor(h(90) * 13), 13, 2) ?? standing(sc.place, 5, 13, 1); if (p) put({ ...p, n: STILL, y: ground(sc.place, p.z) }); }
  memo.set(key, l); return l;
}

/** Everybody's injuries, in order: who `n` was hit where and how hard, and whose knuckles they were. */
const hurtOf = (scenes) => scenes.flatMap((sc) => (sc.bout?.blows ?? []).filter((b) => !b.floor).map((b) => ({ t: b.t, n: sc.pair[1 - b.by], by: sc.pair[b.by], w: b.w, kind: b.kind, side: -b.side })));
/** What shows of it on somebody at second t, as film.mjs draws it: a nose, a lip, a brow that run for a while and then dry. Nobody washes. */
export function bloodOf(plan, n, t) {
  let nose = 0, lip = 0, brow = 0, side = 1, raw = 0, fist = 0, last = -99, hits = 0; for (const h of plan.hurt) { if (h.t > t) break; if (h.by === n && h.kind !== 'body') { fist = min(0.9, fist + 0.3 * h.w); last = max(last, h.t); } if (h.n !== n || h.kind === 'body') continue; const ran = smooth(0.05, 7, t - h.t); if (!hits++) side = h.side; last = h.t; raw = min(1, raw + 0.45 * h.w); if (h.kind === 'straight') nose += 0.85 * h.w * (0.25 + 0.75 * ran); else if (hash(h.t, n) < 0.5) lip += 0.9 * h.w * (0.3 + 0.7 * ran); else if (h.w > 0.8) brow += 0.85 * h.w * (0.25 + 0.75 * ran); else nose += 0.25 * h.w * ran; }
  return last < 0 ? null : { face: [min(1, nose), min(1, lip), min(1, brow), side], more: [fist, raw, smooth(12, 55, t - last), 0] };
}

// ---------- the edit
const VIRTUAL = 24;
/** What the score says will be struck, in seconds: { t, w, snare }, what falls together added up. Without drums the notes that open a beat stand in. */
function hitsOf(score, slotOf, cps) {
  const m = new Map(), add = (c, w, snare) => { const k = round((c / cps) * 200), o = m.get(k) ?? { t: c / cps, w: 0, snare: false }; o.w += w; o.snare ||= snare; m.set(k, o); }, all = comingOf(score, -1e-6, score.total ?? 0), drums = all.filter((c) => slotOf[c.part] === 'impulse' && (c.role === 'pulse' || c.role === 'impact'));
  for (const c of drums) add(c.cycle, c.role === 'pulse' ? 1 : 0.95, c.role === 'impact'); const has = new Set(drums.map((c) => c.section));
  for (const c of all) if (!has.has(c.section) && c.note !== undefined) add(c.cycle, Math.abs(c.cycle * 2 - round(c.cycle * 2)) < 0.02 ? 0.45 : 0.1, round(c.cycle * 2) % 2 === 1);
  return [...m.values()].sort((a, b) => a.t - b.t);
}
export const slotsOf = (score) => Object.fromEntries(Object.keys(score.cast ?? {}).map((k) => [k, score.cast[k].slot ?? DEFAULT_SLOT[score.cast[k].kind]]));

/** The film of a score: { total, scenes, shots, flashes }. */
export function planOf(score) {
  const seed = score.seed ?? 1, H = (...n) => hash(n.reduce((a, x, i) => a + x * (i + 1) * 17.31, seed * 3.7), 2.1), cps = score.cps || 0.5, slotOf = slotsOf(score);
  const src = score.sections?.length ? score.sections : Array.from({ length: VIRTUAL }, (_, i) => ({ at: i * 8, until: i * 8 + 8, bars: 8, energy: 0.3 + 0.6 * H(i, 91), role: null, parts: {} })), total = (score.total || VIRTUAL * 8) / cps, hits = hitsOf({ ...score, sections: score.sections ?? [] }, slotOf, cps);
  const es = src.map((s) => s.energy), lo = min(...es), hi = max(...es), scenes = [], shots = [], flashes = [], known = new Map(); let place = null, pair = null, prior = 0;
  const pick = (weights, r) => { const l = Object.entries(weights).filter(([, w]) => w > 0), sum = l.reduce((a, [, w]) => a + w, 0); let x = r * sum; for (const [k, w] of l) if ((x -= w) <= 0) return k; return l.at(-1)[0]; };
  const fighters = Array.from({ length: CAST }, (_, n) => ({ n, w: memberOf(seed, n).fights })).filter((m) => m.w > 0.5);

  src.forEach((s, i) => {
    const from = s.at / cps, to = s.until / cps, span = (to - from) / s.bars, struck = hits.some((h) => h.w > 0.8 && h.t >= from && h.t < to), rank = hi - lo > 0.05 ? (s.energy - lo) / (hi - lo) : 0.5, loud = clamp((s.role === 'climax' ? 0.25 : 0) + 0.5 * s.energy + 0.5 * rank - (struck ? 0 : 0.25)), falls = prior - loud > 0.3, ends = i === src.length - 1;
    const form = Object.keys(s.parts).filter((k) => s.parts[k].onsets > 0).sort().join() || `${i % 5}`, was = known.get(form), n = max(1, round((to - from) / lerp(34, 19, loud))), cut = max(1, round(s.bars / n));
    for (let j = 0, bar = 0; bar < s.bars; j++) {
      const until = s.bars - bar - cut < cut * 0.6 ? s.bars : bar + cut, x = H(i, j, 1); let mode = falls && !j ? (x < 0.7 ? 'after' : 'empty') : ends && until === s.bars && loud < 0.75 ? (x < 0.5 ? 'after' : 'empty') : loud < 0.3 ? (!i && !j ? (x < 0.45 ? 'empty' : 'gather') : x < 0.18 ? 'gather' : x < 0.3 ? 'empty' : x < 0.4 ? 'mundane' : 'circle') : loud < 0.5 ? (x < 0.38 ? 'circle' : x < 0.78 ? 'fight' : x < 0.86 ? 'gather' : x < 0.9 ? 'mundane' : 'grapple') : x < 0.86 ? 'fight' : 'grapple';
      if (!i && !j && mode === 'after') mode = 'empty'; if (mode === scenes.at(-1)?.mode && (mode === 'empty' || mode === 'mundane')) mode = 'gather';
      const back = !j && was && SUITS[mode][was.place] ? was.place : null, next = place ? PLACES[place].next : [], w = Object.fromEntries(Object.entries(SUITS[mode]).map(([k, v]) => [k, v * (k === place ? (mode === 'after' ? 4 : 0.25) : next.includes(k) ? 2.4 : 1) * (scenes.slice(-3).some((o) => o.place === k) ? 0.4 : 1)])); place = back ?? pick(w, H(i, j, 2));
      if (!pair || (mode !== 'after' && mode !== 'grapple' && H(i, j, 3) < 0.75)) { const a = pick(Object.fromEntries(fighters.map((f) => [f.n, f.w * (pair?.includes(f.n) ? 0.2 : 1)])), H(i, j, 4)); pair = [+a, +pick(Object.fromEntries(fighters.map((f) => [f.n, f.n === +a || pair?.includes(f.n) ? 0 : f.w])), H(i, j, 5))]; }
      const a = from + bar * span, z = from + until * span, key = scenes.length, deep = clamp(((a + z) / 2) / total);
      scenes.push({ key, salt: floor(H(i, j, 6) * 997), at: a, until: z, place, mode, loud, deep, pair: [...pair], dead: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (H(key, k, 7) < 0.2 ? 0.06 : 1)), odd: deep > 0.3 || i > 1 ? pick({ none: 2, gone: 1, him: 0.2, late: 0.9 }, H(key, 8)) : 'none', him: H(key, 9) < 0.14 && !scenes.slice(-3).some((o) => o.him), visit: was ? was.n : 0, spin: H(key, 10) < 0.3 ? 1 : 0,
        bout: ['circle', 'fight', 'grapple', 'after'].includes(mode) ? boutOf({ from: a, to: z, hits: hits.filter((h) => h.t > a && h.t < z), loud, mode, r: PLACES[place].stage[2], cramped: PLACES[place].cramped, seed: seed + key * 1.37, bar: span, men: pair.map((n) => strippedOf(seed, n)) }) : null, riser: until === s.bars ? (s.riser ?? 0) * span : 0, dropout: until === s.bars ? (s.dropout ?? 0) * span : 0 });
      bar = until;
    }
    if (!was) known.set(form, { place, n: 1 }); else was.n++; prior = loud;
  });

  // the shots. A part that is a sample now and then is a voice, or as good as one
  const by = Object.fromEntries((score.sections ?? []).map((s) => [s.name, s])), calls = (c) => { const s = by[c.section]; return s && s.parts[c.part].onsets <= 1.5 * s.bars; };
  const voices = comingOf({ ...score, sections: score.sections ?? [] }, -1e-6, score.total ?? 0).filter((c) => c.note === undefined && !c.role && slotOf[c.part] === 'grain' && calls(c)).map((c) => c.cycle / cps), near = (t, a, b) => hits.reduce((g, h) => (h.t > a && h.t < b && (h.snare ? 0.35 : 0) + h.w - Math.abs(h.t - t) / (b - a) > g.v ? { v: (h.snare ? 0.35 : 0) + h.w - Math.abs(h.t - t) / (b - a), t: h.t } : g), { v: -9, t }).t;
  const seen = []; let n = 0;
  for (const sc of scenes) {
    const crowd = seatsOf(sc, seed), heads = crowd.map((_, k) => k), menu = MENU[sc.mode], hold = lerp(7, 2.4, sc.loud) * (sc.mode === 'after' || sc.mode === 'empty' ? 1.25 : 1), him = crowd.findIndex((c) => c.n === STILL);
    const add = (at, until, kind, o = {}) => { const m = n++, face = ['face', 'eyes', 'profile', 'over', 'glass'].includes(kind); shots.push({ at, until, scene: sc.key, kind, who: face && heads.length ? heads[floor(H(m, 41) * heads.length)] : him, k: [0, 1, 2, 3].map((j) => H(m, j, 42)), s: H(m, 43) < 0.5 ? -1 : 1, salt: m, ...o }); seen.push(kind); return shots.at(-1); };
    const choose = (at) => { if (voices.some((v) => v > at - 0.6 && v < at + 1.4) && (heads.length || sc.bout) && H(n, 44) < 0.8 && !seen.slice(-4).some((k) => FACES.includes(k))) return heads.length ? (H(n, 45) < 0.5 ? 'face' : 'eyes') : 'into'; if (him >= 0 && sc.deep > 0.2 && H(n, 46) < 0.09 && !seen.slice(-9).includes('him')) return 'him'; const w = Object.fromEntries(Object.entries(menu).map(([k, v]) => [k, v * (seen.at(-1) === k ? 0 : seen.slice(-4).includes(k) ? 0.35 : 1) * (['face', 'eyes', 'profile', 'over'].includes(k) && !heads.length ? 0 : 1) * (PAIR.includes(k) && !sc.bout ? 0 : 1) * (k === 'top' && PLACES[sc.place].h > 800 ? 0 : 1)])); if (sc.place === 'bath' && crowd.some((c) => c.pose === 'basin')) w.glass = 3; return pick(w, H(n, 47)); };
    let t = sc.at, ran = true, first = true;
    while (t < sc.until - 0.05) {
      const left = sc.until - t, tail = sc.riser > 0 && t >= sc.until - sc.riser - 0.1;
      if (sc.loud > 0.4 && left > 2.6 && sc.mode !== 'after' && (tail || (!ran && H(n, 48) < 0.2 + 0.45 * sc.loud))) { // a run: two or three shots, one after the other, on the blows
        const kinds = [choose(t), choose(t + 0.1), choose(t + 0.2)], base = n, end = min(sc.until, t + (tail ? left : 2.4 + 1.6 * H(n, 49))); let c = 0; while (t < end - 0.3 && c < 14) { const gap = tail ? lerp(1, 0.42, clamp((t - (sc.until - sc.riser)) / max(0.1, sc.riser))) : 0.5 + 0.3 * H(n, 50), nx = min(end, near(t + gap, t + gap * 0.7, t + gap * 1.8)), to = end - nx < 0.33 ? end : nx, m = c % (tail ? 3 : 2); add(t, to, kinds[m], { salt: base + m, who: undefined, k: [0, 1, 2, 3].map((j) => H(base + m, j, 42)), s: H(base + m, 43) < 0.5 ? -1 : 1, quick: 1 }); const z = shots.at(-1); z.who = kinds[m] === 'him' ? him : heads.length ? heads[floor(H(base + m, 41) * heads.length)] : -1; t = to; c++; }
        ran = true; continue;
      }
      let end = t + hold * lerp(0.62, 1.45, H(n, 51)) * (ran ? 1.2 : 1); end = sc.until - end < hold * 0.45 ? sc.until : near(end, end - hold * 0.25, end + hold * 0.25); const kind = first ? (sc.loud > 0.6 || H(n, 52) < 0.35 ? choose(t) : crowd.length || sc.bout ? 'wide' : 'room') : choose(t), z = add(t, min(sc.until, end), kind);
      if (z.kind === 'him') z.until = max(z.until, min(sc.until, t + 4));
      // the same look at the same floor, and they are gone; or the light goes on somebody and only on them
      if (['wide', 'over', 'legs', 'top'].includes(kind) && kind !== 'over' && sc.deep > 0.25 && z.until - z.at > 3 && H(n, 53) < 0.3 && crowd.length) { const cutAt = near(lerp(z.at, z.until, 0.6), lerp(z.at, z.until, 0.45), lerp(z.at, z.until, 0.8)); const e = z.until; z.whole = [z.at, e]; z.until = cutAt; shots.push({ ...z, at: cutAt, until: e, vanish: 1 }); }
      else if (['face', 'eyes'].includes(kind) && sc.deep > 0.3 && z.until - z.at > 2.4 && H(n, 54) < 0.32) { // the same face with the same look on it, somewhere else: Monday
        const e = z.until, cutAt = near(lerp(z.at, e, 0.55), lerp(z.at, e, 0.4), lerp(z.at, e, 0.75)); if (crowd[z.who]?.n !== STILL && sc.place !== 'office') { z.whole = [z.at, e]; z.until = cutAt; shots.push({ ...z, at: cutAt, until: e, elsewhere: H(n, 55) < 0.6 ? 'office' : pick({ stair: 1, bath: sc.place === 'bath' ? 0 : 1, alley: 1 }, H(n, 56)) }); } }
      else if (kind === 'face' && H(n, 57) < 0.25) z.swallow = 1;
      t = shots.at(-1).until; ran = false; first = false;
    }
  }
  // a blow is seen: from before the arm goes back until he has stopped going backwards, square on and without a cut
  for (const sc of scenes) { const l = (sc.bout?.blows ?? []).filter((b) => !b.floor); for (let i = 0; i < l.length;) { let j = i; while (l[j + 1] && l[j + 1].t - l[j].t < 0.95) j++; let a = max(sc.at, l[i].t - 0.6), z = min(sc.until, l[j].t + 0.72); const free = (l[j + 1]?.t ?? 1e9) - 0.62, long = 1.1 + 0.9 * H(round(l[j].t * 10), 64), then = l[j].w > 0.8 && !l[j].body && z + long < min(sc.until - 0.5, free) && H(round(l[j].t * 10), 65) < 0.7 ? z : null; if (then) z += long; // and then, often, what it did to him
    for (const s of shots) { if (s.at < a && a - s.at < 0.4 && s.until > a) a = s.at; if (s.until > z && s.until - z < 0.45 && s.at < z) z = s.until; }
    const kept = []; for (const s of shots) { if (s.until <= a || s.at >= z) { kept.push(s); continue; } const whole = s.whole ?? [s.at, s.until]; if (s.at < a) kept.push({ ...s, until: a, whole }); if (s.until > z) kept.push({ ...s, at: z, whole }); } const m = 5000 + round(l[j].t * 10), b = l[j]; kept.push({ at: a, until: z, scene: sc.key, kind: 'strike', who: -1, k: [0, 1, 2, 3].map((q) => H(m, q, 42)), s: b.side, salt: m, hit: { t: b.t, by: b.by, side: b.side, body: b.body } }); if (then) { kept.at(-1).until = then; kept.push({ at: then, until: z, scene: sc.key, kind: H(m, 66) < 0.6 ? 'face' : 'profile', who: -1, k: [0, 1, 2, 3].map((q) => H(m, q, 67)), s: b.by ? 1 : -1, salt: m + 1, struck: 1 }); } shots.length = 0; shots.push(...kept.sort((p, q) => p.at - q.at)); i = j + 1; } }
  const struck = (t) => shots.some((s) => s.hit && t > s.at - 0.1 && t < s.until);
  // gone before anybody is sure of it: a tenth of a second, never two close together
  for (let t = 14 + 9 * H(60), k = 0; t < total - 3; t += lerp(26, 9, clamp(t / total)) * (0.6 + 0.9 * H(k, 61)), k++) { const sc = scenes.findLast((x) => x.at <= t) ?? scenes[0], at = near(t, t - 0.5, t + 0.5) + 0.21; if (at < sc.until - 0.3 && !struck(at)) flashes.push({ at, until: at + 0.1, of: pick({ him: 0.5, stare: sc.mode === 'empty' ? 0 : 2, desk: 1.5, nobody: sc.bout ? 1.6 : 0 }, H(k, 62)), salt: k, k: [0, 1, 2, 3].map((j) => H(k, j, 63)) }); }
  return { total, scenes, shots, flashes, hits, hurt: hurtOf(scenes) };
}
const last = (l, t) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].at <= t) a = m + 1; else b = m; } return a - 1; };
/** What is on at second t: { shot, scene, flash, p: how far through }. */
export function onAt(plan, t) { const i = max(0, last(plan.shots, t + 1e-6)), shot = plan.shots[i], f = plan.flashes[last(plan.flashes, t)], [a, b] = shot.whole ?? [shot.at, shot.until]; return { i, shot, scene: plan.scenes[shot.scene], flash: f && t < f.until ? f : null, p: clamp((t - a) / max(0.05, b - a)), sec: b - a }; }
