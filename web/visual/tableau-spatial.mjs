// tableau-spatial: tableau.mjs in true 3D. The film is that world's own (its init and step run here unchanged: the cast
// of twenty-four, the phases, the shots, the cuts on the snare, the kick's nod, the blinks: read its header); what is
// new is that the actors are sculptures (limner-spatial) standing in a set, and the frame is a camera:
//   a framing         how much of a body the lens holds, level with the eyes, from further off the wider it is
//   a layout          where each figure stands: across the frame as drawn, and nearer or further for a bigger or smaller one
//   the dance         weight from foot to foot over two bars on planted feet, the head and the chest against it, each
//                     figure a little behind the one before; the kick drops the knees and nods
//   a face            sings the line, note by note (tableau-spatial/acting.mjs), and changes its mind every bar or two
//   a styling         the same garments, colours, hats, face paint and gold, so a snare still changes the clothes mid-pose
//   two singers       a song that plays voices lib/sung.json knows is sung by their owners (SINGERS in cast.mjs): they are its
//                     leads, in their own clothes; each moves the lips for their own voice only, nobody else sings, and
//                     about half the film is theirs, the rest the others' (starring, company)
//   a hand            goes somewhere: a hip, the other's shoulder, crossed arms, a flower held up
// The people are cut while the song loads (tableau-spatial/studio.mjs), rough first and in the order they appear.
// draw() reads the state and changes nothing: viewOf is that reading, and Node can hold it to being whole. Where there is
// no WebGL2 or no worker (Node, an old browser) the flat world's own picture is drawn instead.
import flat, { FRAMING, layoutOf } from './tableau.mjs';
import { clamp, lerp } from './kit.mjs';
import { prng } from '../../lib/random.mjs';
import { WHITE, RED, wearable } from './limner.mjs';
import { createQuality } from './glkit.mjs';
import { personOf, rigOf, poseOf, faceOf, restOf, createRenderer, PAINTS } from './limner-spatial.mjs';
import { wearOf, headItem, hatItem, bodyItem, propItem, personOfIdentity, singerIn, SINGERS, WARDROBE } from './tableau-spatial/cast.mjs';
import { moodAt, gestureAt, mouths, sing, lipsAt } from './tableau-spatial/acting.mjs';
import { createStudio, canSculpt } from './tableau-spatial/studio.mjs';

const { sin, cos, tan, atan, PI, abs, max, min, floor, round } = Math;
const UNIT = 5.35; // limner's sheet units to a centimetre
const hash = (a, b) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5453; return x - floor(x); };
const shotOf = (s) => s.plan[s.section]?.[s.shotIx] ?? null, SETS = { red: 'curtain', white: 'studio' }, STILL = 'statueStill';

// ---- who and what a song needs, in the order it appears
const memo = new WeakMap(), rigs = new WeakMap(), looks = new WeakMap();
const rigOfId = (idn, wears = 'own') => { let all = rigs.get(idn); if (!all) rigs.set(idn, (all = {})); if (!all[wears]) { const person = personOf(SINGERS[idn.name] ? singerIn(idn.name, wears) : personOfIdentity(idn)); all[wears] = { person, rig: rigOf(person) }; } return all[wears]; }; // an arm hangs clear of a padded coat, so what a singer wears counts
const lookOf = (idn, st) => { let all = looks.get(st); if (!all) looks.set(st, (all = {})); return (all[idn.name] ??= wearOf(idn, st)); }; // the same styling is another look on somebody else
export function itemsOf(s) {
  let out = memo.get(s.plan); if (out) return out; const seen = new Set(), later = []; out = []; const put = (list, it) => { if (!seen.has(it.key)) { seen.add(it.key); list.push(it); } };
  for (const sh of s.plan.flat()) { sh.ids.forEach((id, i) => { const w = lookOf(s.cast[id], sh.alts[0][i]); put(out, headItem(s.cast[id])); put(out, bodyItem(w.build, w.cut)); if (w.hat) put(out, hatItem(s.cast[id], w.hat)); const hold = holds(sh, sh.layout[i], w); if (hold) put(out, propItem(w.build, hold)); }); for (const alt of sh.alts.slice(1)) alt.forEach((st, i) => { const id = sh.ids[i], w = lookOf(s.cast[id], st); put(later, bodyItem(w.build, w.cut)); if (w.hat) put(later, hatItem(s.cast[id], w.hat)); }); }
  for (const sh of s.plan.flat()) sh.sculptures.forEach((_, i) => { const { idn, look } = statueOf(s, sh, i); put(later, headItem(idn)); put(later, bodyItem(look.build, look.cut)); });
  out.push(...later.filter((x) => !out.includes(x))); memo.set(s.plan, out); return out;
}

/** Gives a song its singers: the leads' places in the cast are theirs, whoever sings first being the first lead, and every shot somebody sings through has them in it. The plan stays the flat world's, its cuts and sets with it. */
function starring(s, score) {
  const { cps, sections } = score, heard = (a, b) => { const sum = {}; for (let c = a; c < b; c += 0.08 * cps) for (const [n, o] of Object.entries(lipsAt(score.sung, cps, c))) if (SINGERS[n]) sum[n] = (sum[n] ?? 0) + o; return sum; }, most = (sum) => Object.keys(sum).sort((a, b) => sum[b] - sum[a]);
  const all = heard(0, score.total); let first = null; for (let c = 0; c < score.total && !first; c += 0.08 * cps) first = most(lipsAt(score.sung, cps, c)).find((n) => all[n]) ?? null;
  s.singers = Object.keys(all).sort((a, b) => (b === first) - (a === first)).slice(0, 2); if (!s.singers.length) return; s.sung = score.sung; s.cps = cps;
  s.singers.forEach((name, i) => { s.cast[s.leads[i]] = { ...s.cast[s.leads[i]], name }; });
  s.plan = s.plan.map((shots, k) => { const sec = sections[k], scale = (sec.until - sec.at) / sec.bars; return shots.flatMap((sh) => { // a verse is not one long look: what is sung through is cut into looks of about LOOK seconds, nearer and further
    const secs = (sh.len * scale) / cps, n = 2 ** round(Math.log2(secs / LOOK)); if (n < 2 || sh.fx || !Object.values(heard(sec.at + sh.at * scale, sec.at + (sh.at + sh.len) * scale)).some((v) => v > 5)) return [sh];
    return Array.from({ length: n }, (_, i) => { const framing = i % 4 ? (sh.ids.length > 1 ? ['', 'full', 'medium', 'full'] : ['', 'close', 'full', 'medium'])[i % 4] : sh.framing, pose = i % 2 && sh.ids.length < 2 ? 'directFrontal' : sh.pose; return { ...sh, at: sh.at + (i * sh.len) / n, len: sh.len / n, framing, pose, layout: layoutOf(pose, sh.ids.length, FRAMING[framing]), ids: [...sh.ids], alts: sh.alts.map((a) => a.map((st) => ({ ...st }))) /* looks are remembered by the styling, and these may be worn by others */, cam: { ...sh.cam, x: 0 }, set: i % 4 < 2 ? sh.set : sh.set === 'red' ? 'white' : 'red', sculptures: i % 4 < 2 ? sh.sculptures : [] }; });
  }); });
  s.plan.forEach((shots, k) => { const sec = sections[k], scale = (sec.until - sec.at) / sec.bars; for (const sh of shots) {
    const sum = heard(sec.at + sh.at * scale, sec.at + (sh.at + sh.len) * scale), total = Object.values(sum).reduce((a, b) => a + b, 0), ids = most(sum).filter((n) => sum[n] > 0.2 * total && sum[n] > 0.5).map((n) => s.leads[s.singers.indexOf(n)]);
    if (ids.length > sh.ids.length && !sh.fx) { const framing = ['full', 'wide'].includes(sh.framing) ? 'full' : 'medium'; Object.assign(sh, { ids, pose: 'pairFrontal', framing, layout: layoutOf('pairFrontal', 2, FRAMING[framing]), alts: sh.alts.map(([st]) => [st, { ...st }]), cam: { ...sh.cam, x: 0 } }); continue; } // both of them, in a shot meant for one
    for (const id of ids.slice(0, sh.ids.length)) if (!sh.ids.includes(id)) sh.ids[sh.ids.findIndex((x) => !ids.includes(x))] = id;
  } });
  company(s, score, heard); costumes(s);
}
/** Every shot a singer is in finds them in the next of their WARDROBE; within a shot nothing changes but in a grid of the same face, where the odd one out is odd by what it wears. */
function costumes(s) {
  s.singers.forEach((name, i) => { const id = s.leads[i], names = Object.keys(WARDROBE[name]); let n = 0; for (const sh of s.plan.flat()) { const j = sh.ids.indexOf(id); if (j < 0) continue; const at = n++; sh.alts = sh.alts.map((a, v) => a.map((st, k) => (k === j ? { ...st, wears: names[(at + (sh.fx === 'grid' ? v : 0)) % names.length] } : st))); } }); // a styling of its own each time: looks are remembered by it
}
/** The film is everybody's: the singers get about SHARE of it, and the rest goes to the other twenty-two in turn, mouths shut, while the voice carries on over them. A singer's first line is always seen, no more than two shots running are theirs, and every other shot one of them has alone is shared with somebody. */
function company(s, score, heard) {
  const stars = new Set(s.singers.map((_, i) => s.leads[i])), rest = s.order.filter((id) => !stars.has(id)), met = new Set(), shots = s.plan.flatMap((l, k) => l.map((sh) => ({ sh, k }))); let next = 0, mine = 0, all = 0, run = 0, solo = 0;
  const other = (sh) => { while (sh.ids.includes(rest[next % rest.length])) next++; return rest[next++ % rest.length]; };
  const wears = (id, st, home) => { const idn = s.cast[id], h = idn.home, face = (v) => (Array.isArray(v) ? v : [v]).filter((x) => x && x !== 'none'); return { ...st, costume: !home && wearable(idn, st.costume) ? st.costume : h.costume, ...(home ? { makeup: face(h.makeup), marks: face(h.marks) } : {}) }; }; // their own clothes, and what a snare changes them into if it fits them
  shots.forEach(({ sh, k }, n) => {
    if (!sh.ids.length) return; const sec = score.sections[k], scale = (sec.until - sec.at) / sec.bars, from = sec.at + sh.at * scale, len = sh.len * scale, sung = heard(from, from + len), here = sh.ids.filter((id) => stars.has(id)); all += len;
    const fresh = here.some((id) => !met.has(id) && sung[s.singers[s.leads.indexOf(id)]] > 0.5), keep = !here.length ? false : n === 0 || n === shots.length - 1 || fresh || (run < 2 && Object.values(sung).some((v) => v > 0.5) && mine + len / 2 < SHARE * all);
    if (!keep) { run = 0; sh.ids.forEach((was, i) => { if (!stars.has(was)) return; const id = (sh.ids[i] = other(sh)); sh.alts = sh.alts.map((a, v) => a.map((st, j) => (j === i ? wears(id, st, !v) : st))); }); return; }
    mine += len; run++; for (const id of here) met.add(id);
    if (sh.ids.length === 1 && !sh.fx && n && solo++ % 2 === 0) { const framing = ['full', 'wide'].includes(sh.framing) ? 'full' : 'medium', id = other(sh); Object.assign(sh, { ids: [...sh.ids, id], pose: 'pairFrontal', framing, layout: layoutOf('pairFrontal', 2, FRAMING[framing]), alts: sh.alts.map(([st]) => [st, wears(id, st, true)]), cam: { ...sh.cam, x: 0 } }); }
  });
}
const SHARE = 0.5;
const LOOK = 5.5, TOP = 27; // seconds; and how far a flat top stands over the eyes under it, in cm
const JUMP = [1, 1.3, 0.84, 1.5]; // singers do not change their clothes within a shot, so where a snare would have changed them the lens jumps instead

/** What somebody holds in a shot, by what the pose and their styling ask for. */
const holds = (sh, lay, look) => (lay.props.includes('ceremonialObject') ? 'orb' : sh.pose !== 'propPresentation' ? null : look.props.some((x) => /Object|Toy/.test(x)) ? 'orb' : 'flower');
// ---- how a body stands: arms by what the pose says, else one of a few manners the shot draws for each person
const barsIn = (s, sh) => sh.at + s.prog * sh.len, LOUD = new Set(['escalation', 'peak']);
const HANG = { arm: [0.36, -0.93, 0.02], fore: [0.10, -0.95, 0.28] }, HIP = { arm: [0.72, -0.66, -0.16], fore: [-0.62, -0.74, 0.26] }, POCKET = { arm: [0.46, -0.87, -0.14], fore: [-0.22, -0.92, 0.32] };
const chestAt = (g, x, y, z) => ({ on: 'chest', at: [x, g.shoulderY + y, z] });
function armsOf(sh, i, id, lay, g, b, held, bars) {
  const front = max(b.belly, b.chestDepth) + 6, r = hash(id + sh.at * 3.7 + i * 11, sh.ids[0] + 5), P = lay.props, both = (a) => ({ arm: [a.arm, a.arm], fore: [a.fore, a.fore], reach: [null, null] }), pair = (l, m) => ({ arm: [l.arm, m.arm], fore: [l.fore, m.fore], reach: [null, null] });
    if (sh.pose === 'handHeart' || P.includes('handHeartGesture')) return { ...both(HANG), reach: [chestAt(g, -3.5, -19, front + 7), chestAt(g, 3.5, -19, front + 7)] };
  if (sh.pose === 'handsUp') return { arm: [[0.80, -0.42, 0.42], [0.80, -0.42, 0.42]], fore: [[0.10, 0.94, 0.34], [0.10, 0.94, 0.34]], palm: [[0, 0, 1], [0, 0, 1]], reach: [null, null] };
  if (held === 'orb') return { ...both(HANG), reach: [chestAt(g, -5, -27, front + 13), chestAt(g, 5, -27, front + 13)] };
  if (sh.pose === 'ceremonialOffering') return { ...both(HANG), reach: [chestAt(g, -8, -29, front + 14), chestAt(g, 8, -29, front + 14)] };
  if (held) return { ...pair(r < 0.5 ? HIP : HANG, HANG), reach: [null, chestAt(g, b.shoulders * 0.55, -12, front + 15)] };
  if (sh.pose === STILL || sh.pose === 'handsAtSides') return both(HANG);
  if (sh.pose === 'swaggerLean') return pair(HIP, POCKET);
  if (LOUD.has(sh.phase) || r < 0.86 || b.belly > 20) return { ...gestureAt(id + i * 5, bars, LOUD.has(sh.phase), [-1, 1].map((d) => sh.layout.some((o, k) => k !== i && k < sh.ids.length && (o.dx - lay.dx) * d > 0))), reach: [null, null] };
  return { ...both(HANG), reach: [{ ...chestAt(g, b.chest * 0.34, -26, front + 4), elbow: [1, -0.5, 0.1] }, { ...chestAt(g, -b.chest * 0.30, -22, front + 7), elbow: [1, -0.5, 0.1] }], palm: [[0, 0, -1], [0, 0, -1]] }; // folded
}

/** The state as people, a set and a camera, in plain numbers: { set, people: [{ id, build, look, q, x, z }], cam, fx, sculptures, lit }. null between shots. */
export function viewOf(s) {
  const sh = shotOf(s); if (!sh) return null;
  const fr = FRAMING[sh.framing], tv = sh.cascade ? floor(s.prog * sh.len / sh.beat) : 0, turn = (tv + s.variant) % sh.alts.length, cs = (SINGERS[s.cast[sh.ids[0]].name] && !sh.fx ? JUMP[turn % JUMP.length] : 1) * sh.cam.scale * (1 + sh.cam.push * s.prog) * (1 + 0.25 * s.riser) * s.punch, H = fr.u / UNIT, D = 150 + 1.35 * H, still = sh.pose === STILL, alt = sh.alts[turn];
  const people = sh.ids.map((id, i) => {
    const idn = s.cast[id], lay = sh.layout[i], st = alt[i] ?? sh.alts[0][i], look = lookOf(idn, st), { rig: g, person } = rigOfId(idn, SINGERS[idn.name] && look.cut), fi = sh.fx === 'split' ? 0 : i, dance = still ? 0.45 : 1, bars = barsIn(s, sh), m = shutIn(s, moodAt(id + fi * 3, bars + fi * 0.37, LOUD.has(sh.phase))), v = s.sung ? s.sing[s.singers.indexOf(idn.name)] ?? SHUT : s.sing[fi], hit = s.hit * (fi ? 0.7 : 1);
    const sw = sin(s.swayPhase - fi * 0.6) * lerp(0.3, 1, s.swayAmp) * (1 - 0.8 * s.dark) * dance, bob = s.bob * (fi === 0 ? 1 : 0.6) * dance, br = dance * sin(s.t * 1.1 + fi), z = D - D / lay.k - i * 9, big = 1 - z / D, side = hash(id, sh.at * 1.3 + 2) < 0.5 ? -1 : 1, hold = holds(sh, lay, look), arms = armsOf(sh, i, id, lay, g, person.build, hold, bars);
    const q = restOf(person, { x: lay.dx * H * big + (sh.fx ? -lay.dx * H * big : 0), z, yaw: lay.turn * 0.42, arm: arms.arm, fore: arms.fore, palm: arms.palm, reach: arms.reach }), at = lay.look ?? s.look;
    // the feet stay where they are put; the weight goes from one to the other over two bars, the chest and the head against it
    q.foot = [-1, 1].map((k) => ({ x: person.build.stride * (k === side ? 0.35 : 0.05), y: 0, z: k === side ? 5 : -2, p: 0 })); q.sway = side * -1.6 * dance + 1.7 * sw; q.hipRoll = side * -0.035 * dance + 0.022 * sw - 0.03 * lay.shoulder; q.lean = -lay.bodyTilt * 1.2 - 0.028 * sw + 0.05 * lay.shoulder; q.twist = lay.turn * 0.12 + 0.05 * sw + 0.10 * s.toss * hit * dance; q.drop = -2.2 - 1.1 * bob - 0.6 * abs(sw); q.bow = 0.02 + 0.012 * br + 0.025 * bob - 0.02 * hit * dance + (q.bow ?? 0);
    q.headYaw = lay.turn * 0.34 + (0.04 * sw + 0.04 * sin(s.t * 0.61 + fi * 2) + 0.05 * s.toss * hit) * dance; q.headPitch = 0.03 + lay.headY * 0.012 + 0.06 * bob + 0.015 * br - (0.02 * v.o + 0.015 * hit) * dance; q.headRoll = -lay.tilt * 0.9 - (0.018 * sw + 0.025 * sin(s.t * 0.83 + fi * 3) - 0.015 * s.toss * hit) * dance;
    q.arm = q.arm.map((a, k) => [a[0] + 0.05 * bob, a[1], a[2] + (k ? 0.06 : -0.06) * sw]); q.fore = q.fore.map((a, k) => [a[0], a[1] + (0.30 * bob + 0.14 * hit) * dance, a[2] + (k ? 0.08 : -0.08) * sw]);
    // the face: the mood of the moment, the snare across it, and on top of both the mouth, which is singing
    const own = floor(s.t / 2.7 + id * 0.37), wink = s.t - (own - id * 0.37) * 2.7 - hash(own, id) * 1.8, shut = max(s.blink[i] ?? 0, wink > 0 && wink < 0.17 ? sin((wink / 0.17) * PI) : 0, 0.95 * s.dark), dart = floor(s.t * 1.3 + fi * 0.4), quiet = 1 - 0.45 * v.o;
    q.open = q.open.map((o) => clamp(lerp(o, 0.72, 0.5) * m.eyes * 1.2 + 0.08 * hit - 0.18 * m.squint, 0.02, 1.25)); q.blink = clamp(shut); q.jaw = 0.15 * v.o + m.jaw * (1 - v.o); q.pucker = 0.55 * v.p + m.pucker * (1 - v.o); q.smile = m.smile * quiet - 0.12 * max(0, v.p); q.skew = m.skew * quiet; q.press = m.press * (1 - v.o); q.upper = m.upper + 0.15 * v.o * (v.p < 0 ? 1 : 0.3);
    q.brow = [0, 1].map((k) => m.brow[k] + 0.4 * hit + 0.25 * v.o + 0.3 * s.tune); q.browTilt = q.browTilt.map((o) => 0.35 * o + m.tilt - 0.03 * v.o); q.gaze = [clamp(at.x, -1, 1) * 0.30 - q.headYaw * 0.45 - q.yaw * 0.5 + (hash(dart, id) - 0.5) * 0.30, -clamp(at.y, -1, 1) * 0.16 + (hash(dart, id + 9) - 0.5) * 0.12];
    if (sh.fx === 'mirror') Object.assign(q, { yaw: 0, headYaw: 0, headRoll: 0 }); // the fold is the nose's own line
    if (sh.fx === 'split') Object.assign(q, { yaw: 0, headYaw: 0.02 * sw, headRoll: 0, lean: 0, hipRoll: 0, sway: 0, twist: 0 }); // two halves of one face: nothing of their own but the features
    return { id, person, build: person.build, idn, look, q, lay, hold, rig: g };
  });
  // solid heads need room that drawn ones did not: neighbours are eased apart until a face clears the head before it
  if (!sh.fx && people.length > 1) { const row = [...people].sort((a, b) => a.q.x - b.q.x), mid = (l) => l.reduce((a, p) => a + p.q.x, 0) / l.length, was = mid(row); for (let i = 1; i < row.length; i++) row[i].q.x = max(row[i].q.x, row[i - 1].q.x + 15 * (row[i].person.head.width + row[i - 1].person.head.width)); const by = mid(row) - was; for (const p of row) p.q.x -= by; }
  // a singer a head shorter than the next one would be lost behind them, costume and all: such a one stands in front
  if (!sh.fx) for (const p of people) if (SINGERS[p.idn.name]) for (const o of people) if (o.rig.height > p.rig.height + 15 && abs(o.q.x - p.q.x) < 60) p.q.z = max(p.q.z, o.q.z + 22);
  // an arm across to another figure: linked, the hand rests on their forearm; over, on their far shoulder
  for (const p of people) { const o = p.lay.arm === null ? null : people[p.lay.arm]; if (!o || o === p) continue; const dir = Math.sign(o.q.x - p.q.x) || 1, k = dir > 0 ? 1 : 0, g = o.rig, b = o.build; p.q.reach = [null, null]; p.q.palm = null; p.q.reach[k] = p.lay.over ? { at: [o.q.x + dir * b.shoulders * 0.72, g.shoulderY + 6, o.q.z + 5], elbow: [0.6, 0.5, -0.8] } : { at: [o.q.x - dir * (b.shoulders - 1), g.shoulderY - 25, o.q.z + b.chestDepth + 4], elbow: [0.5, -1, 0.2] }; }
  // level with the leads' eyes, or at a height all of them can share
  const eyes = people.map((p) => eyeOf(p)), tall = max(...eyes.map((e) => e[1])), mid = people.length > 1 ? (Math.min(...eyes.map((e) => e[1])) + tall) / 2 : eyes[0][1], y = s.sung && people.length > 1 && !sh.fx ? max(mid, tall + TOP - fr.ey * H / cs) : mid, alone = people.length === 1 && !sh.cam.x, cx = alone ? eyes[0][0] : 0, h = H / cs, dy = (fr.ey - 0.5) * h; // the drawn frame's eye line, as a height above its middle
  return { set: sh.set === 'void' ? (sh.band ? { [RED]: 'void-red', [WHITE]: 'void-white' }[sh.band.color] ?? 'void-gold' : 'void') : SETS[sh.set], people, cam: { eye: [cx + sh.cam.x * H, y + dy + H * 0.02, D], at: [cx + sh.cam.x * H, y + dy, 0], fov: 2 * atan(h / 2 / D), roll: -sh.cam.rot }, face: eyes, H: h, fx: sh.fx, sh, alt, lit: 1 - 0.75 * s.dark };
}
/** How many sculptures are still to come (for tools). */
export const building = () => studio?.left ?? 0;
/** Between somebody's eyes, in the room. */
function eyeOf(p) { const m = poseOf(p.rig, p.q), k = 16 * HEAD, H = p.rig.HD; p.bones = new Float32Array(m); return [0, 1, 2].map((r) => m[k + r] * H[0] + m[k + 4 + r] * H[1] + m[k + 8 + r] * H[2] + m[k + 12 + r]); }
const shutIn = (s, m) => (s.sung ? { ...m, jaw: 0, upper: 0.45 * m.upper, press: max(m.press, 0.2) } : m); // where two people sing, a lip lifted off the teeth would read as a third
const SHUT = { o: 0, p: 0 }; // not one of the singers
const HEAD = 4; // rig.mjs BONES: 'head' (a test holds it)

// ---- the picture
const quality = createQuality('tableau-spatial', { low: { lines: 480, mirror: false, fine: false }, medium: { lines: 720, mirror: true, fine: true }, high: { lines: 1080, mirror: true, fine: true }, ultra: { lines: 2160, mirror: true, fine: true } }, 'high');
let R, canvas, studio, last = null; const ready = new Map(); // key -> { level, body }
const shop = () => (studio ??= createStudio((item, level, { meshes }) => { const old = ready.get(item.key); if (old?.level > level || !R) return; const person = personOf(item.person); ready.set(item.key, { level, body: R.load({ person, rig: rigOf(person), meshes }) }); if (old) R.unload(old.body); }));
const renderer = () => { if (R === undefined || R?.lost) { try { if (!canSculpt()) R = null; else { canvas = new OffscreenCanvas(2, 2); ready.clear(); studio?.forget(); R = createRenderer(canvas); } } catch (e) { console.error(`[tableau-spatial] ${e.message}`); R = null; } } return R; };
const LIPS = [0.22, 0.08, 0.10], PLAIN = [1, 1, 1], PLASTER = [0.93, 0.92, 0.89];
/** One figure as the renderer takes it, or null while nobody has cut the head or any body for that build. */
function dressed(p) {
  const { idn, look } = p, head = ready.get('head:' + idn.name); if (!head) return null; let body = ready.get(`body:${look.build}:${look.cut}`); if (!body) for (const [k, v] of ready) if (k.startsWith(`body:${look.build}:`)) { body = v; break; } if (!body) return null; // another garment of theirs, in this one's colours, until it is cut
  const hat = look.hat ? ready.get(`hat:${idn.name}:${look.hat}`) : null;
  const prop = p.hold ? ready.get(`prop:${look.build}:${p.hold}`) : null, headTint = SINGERS[idn.name] ? null : (n) => (hat && (n === 'hair' || n === 'tie' || /^hoop/.test(n) && look.hat === 'hood') ? null : look.blackLips && /^lip/.test(n) ? LIPS : [1, 1, 1]);
  return { body: head.body, bones: p.bones, dress: [{ parts: head.body.parts, tint: headTint }, { parts: look.gild?.(body.body.parts) ?? body.body.parts, tint: look.tint }, ...(hat ? [{ parts: hat.body.parts, tint: look.hatTint }] : []), ...(prop ? [{ parts: prop.body.parts, tint: (n) => (n === 'orb' ? [1, 1, 1, 1] : PLAIN) }] : [])], face: faceOf(p.q), paint: look.paint, marks: look.marks };
}
/** The statues behind a sculpture shot are the company in plaster, in a robe, holding still. */
export function statueOf(s, sh, i) { const all = s.order.filter((id) => !SINGERS[s.cast[id].name]), idn = s.cast[all[(sh.ids[0] + 5 + i * 7) % all.length]]; return { idn, look: { ...lookOf(idn, sh.alts[0][0]), cut: 'robe', hat: null, paint: 0, marks: 0 } }; }
function statues(s, v) {
  return v.sh.sculptures.map((c, i) => { const { idn, look } = statueOf(s, v.sh, i), { rig, person } = rigOfId(idn), x = c.x * v.H * 1.05, up = i ? [0.55, 0.62, 0.42] : [0.86, -0.1, 0.4]; const q = restOf(person, { x, z: -95, yaw: -Math.sign(x) * 0.5, headYaw: Math.sign(x) * 0.4, headPitch: -0.12, arm: [[0.36, -0.93, 0.02], up], fore: [[0.10, -0.95, 0.28], [0.2, 0.9, 0.3]], blink: 1 }), p = { idn, look, q, rig }; eyeOf(p); const d = dressed(p); if (!d) return null; const white = (t) => (n) => (t(n) ? PLASTER : null); return { ...d, iris: PLASTER, paint: PAINTS.plaster, marks: 0, dress: d.dress.map((g) => ({ parts: g.parts.filter((m) => m.mat !== 3), tint: white(g.tint) })) }; }).filter(Boolean);
}

/** The film as it opens: the flat world's, and its singers' if the song has any. */
function laidOut(score, rng, size) { const s = Object.assign(flat.init({ ...score, theme: null }, rng, size), mouths(), { sung: null, singers: [] }); if (score.sung) starring(s, score); return s; }

export default {
  name: 'tableau-spatial',
  quality, // the page shows a pick for a world that has one
  /** An export waits for every sculpture, finished, and is drawn at the best there is. */
  async prepare() { quality.pin(); if (last && renderer()) { shop().want(itemsOf(last), true); await studio.done(); } },
  release() { quality.unpin(); },
  init(score, rng, size) { last = laidOut(score, rng, size); if (renderer()) shop().want(itemsOf(last), false); return last; }, // a theme is a drawn cast: picked by hand over a themed song, this world still plays its own,
  /** An edit while it plays: the parts, the voices and the tempo as they are now; and the film laid out again, if the edit moved it, from the shot the song is in. */
  rescore(s, score) { const n = laidOut(score, prng(score.seed ?? 1), s.size), keep = ['slotOf', 'sung', 'cps', 'singers']; if (JSON.stringify(n.plan) !== JSON.stringify(s.plan)) keep.push('plan', 'phases', 'cast', 'order', 'leads', 'cursor', 'pairs', 'altSet', 'section', 'shotIx'); for (const k of keep) if (k in n) s[k] = n[k]; else delete s[k]; if (keep.includes('plan')) s.shotIx = -1; },
  step(s, dt, events, clock) { flat.step(s, dt, events, clock); sing(s, dt, events, clock.cycle); },
  draw(s, ctx, w, h) {
    const r = renderer(); if (!r || studio?.broken) { flat.draw(s, ctx, w, h); return; }
    const q = quality.frame(h, globalThis.performance?.now() ?? 0), gh = max(2, round(q.lines / 2) * 2), gw = max(2, round((w * gh) / h / 2) * 2); shop().want(itemsOf(s), q.fine && gh > 420);
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#050405'; ctx.fillRect(0, 0, w, h);
    const v = viewOf(s); if (v) {
      const shoot = (people, W, H, cam = v.cam) => { r.draw({ set: v.set, people: people.map((p) => dressed(p)).filter(Boolean).concat(v.sh.sculptures.length ? statues(s, v) : []), cam, width: W, height: H, mirror: q.mirror }); return canvas; };
      if (v.fx === 'grid') { // the same person n x n, one of them in the next styling
        const n = v.sh.grid, cw = w / n, ch = h / n, W = max(2, round(gw / n)), H = max(2, round(gh / n)), odd = v.sh.alts[1]?.[0]; ctx.drawImage(shoot(v.people, W, H), 0, 0, cw, ch); for (let c = n * n - 1; c >= 0; c--) if (c !== v.sh.odd) ctx.drawImage(canvas, (c % n) * cw, floor(c / n) * ch, cw, ch);
        const p = v.people[0]; ctx.drawImage(shoot([odd ? { ...p, look: lookOf(p.idn, odd) } : p], W, H), (v.sh.odd % n) * cw, floor(v.sh.odd / n) * ch, cw, ch);
      } else if (v.fx === 'mirror') { // one half of the face, and that half again the other way
        const c = shoot(v.people, gw, gh), left = v.sh.side < 0, half = (flip) => { ctx.save(); if (flip) { ctx.translate(w, 0); ctx.scale(-1, 1); } ctx.drawImage(c, left ? 0 : gw / 2, 0, gw / 2, gh, left ? 0 : w / 2, 0, w / 2 + (left ? 0.5 : 0), h); ctx.restore(); }; half(false); half(true);
      } else if (v.fx === 'split' && v.people.length > 1) { // left half one person, right half another, eye to eye
        v.people.slice(0, 2).forEach((p, i) => { const [ex, ey] = v.face[i], c = { ...v.cam, eye: [ex, ey + v.cam.at[1] - (v.face[0][1] + v.face[1][1]) / 2 + v.H * 0.02, v.cam.eye[2]], at: [ex, ey + v.cam.at[1] - (v.face[0][1] + v.face[1][1]) / 2, 0] }; ctx.drawImage(shoot([p], gw, gh, c), i * gw / 2, 0, gw / 2, gh, i * w / 2, 0, w / 2, h); });
      } else ctx.drawImage(shoot(v.people, gw, gh), 0, 0, w, h);
      if (v.lit < 1) { ctx.fillStyle = `rgba(0 0 0 / ${1 - v.lit})`; ctx.fillRect(0, 0, w, h); }
    }
    if (s.flash > 0.02) { ctx.fillStyle = '#050405'; ctx.globalAlpha = 0.5 * s.flash; ctx.fillRect(0, 0, w, h); ctx.fillStyle = WHITE; ctx.fillRect(0, h * 0.44, w, h * 0.12); ctx.globalAlpha = 1; } // the flat world's own graphic flash
    ctx.restore();
  },
};
