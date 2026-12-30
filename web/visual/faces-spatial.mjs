// faces-spatial: faces.mjs in true 3D, and nothing else about it changed: one person at a time looks straight at you, hat to
// collar, in a dim room with a soft light behind the head, hardly smiling, and the song plays the face. The state is that
// world's own (its init and step run here unchanged: read its header for what every part does): a snare or a bar's end
// is the next face, a kick a nod, the melody the eyes and the brows, the bass the colour of the room, the pad the
// light behind the head, a riser the lens coming in on the eyes, a dropout eyes shut in the dark; now and then it stands back
// to show the last two at the sides. The lens never leaves the front: it is a portrait, and the charm is in the looking back.
// A face cannot be sculpted in the time between two snares, so a song has a company of CAST people, drawn from its seed and cut
// when it loads, who come round again. draw() reads the state and changes nothing (viewOf). Without WebGL2 or workers
// (Node, an old browser) the flat world's own picture is drawn instead.
import flat from './faces.mjs';
import { clamp, lerp, rgb } from './kit.mjs';
import { createTroupe, itemsFor, hash, build, facing, AIR } from './troupe.mjs';
import { rigOf, restOf, feel, folk, personOf } from './limner-spatial.mjs';

const { floor } = Math;
export const CAST = 14;
const CALM = ['neutral', 'smirk', 'skeptical', 'haughty', 'smile', 'suspicious'], HATS = ['cap', 'brim', 'beanie', 'bucket', 'cap', 'brim'], CLOTH = ['#3f5f86', '#7f8a78', '#6b6077', '#8a5a42', '#49584a', '#a08a5c'];

// ---- who
const memo = new Map();
/** Number `n` of the company a song with this seed has: women and men in turn, twenty to eighty, whoever the seed makes. */
export function sitterOf(seedN, n) {
  const key = `face:${seedN}:${n}`; let r = memo.get(key);
  if (!r) { if (memo.size > 60) memo.clear(); const h = (k) => hash(n * 3.1, seedN + k), hat = h(6) < 0.6 ? { style: HATS[floor(HATS.length * h(7))], color: CLOTH[floor(CLOTH.length * h(8))], trim: '#8b8a86' } : { style: 'none' }, person = personOf({ ...folk(900 + seedN * 31 + n * 7, 'human', n % 2 ? 'masculine' : 'feminine', 20 + floor(60 * hash(seedN + n, 5) ** 1.4)), hat, prop: { style: 'none' } }); memo.set(key, (r = { key, person, rig: rigOf(person) })); }
  return r;
}
/** Whose turn the `count`th face is: everybody once, in an order of this round's own, before anybody again. */
export const turnOf = (seedN, count) => { const n = ((count % CAST) + CAST) % CAST, by = [3, 5, 9, 11, 13][floor(5 * hash(seedN, 2))]; return (n * by + seedN) % CAST; };
export const itemsOf = (s) => Array.from({ length: CAST }, (_, i) => { const w = sitterOf(s.seedN, turnOf(s.seedN, i)); return itemsFor(w.key, w.person); }).flat();

// ---- how: the flat world's numbers on a head that turns
function poseOf(s, who, x, z, live, n) {
  const h = (k) => hash(n * 1.7, k + s.seedN), side = h(1) < 0.5 ? -1 : 1, own = feel(restOf(who.person, { x, z, yaw: 0.1 * side * h(2) }), CALM[floor(CALM.length * h(3))], 0.4), q = { ...own, headYaw: -0.1 * side * h(2), headPitch: 0.02, headRoll: 0.07 * (h(4) - 0.5) }; // their own small habit of standing, the eyes on you
  if (!live) return q;
  Object.assign(q, { sway: 5 * s.sway, lean: 0.05 * s.sway, bow: q.bow + 0.05 * s.bob, drop: -3 * s.bob, shrug: [1.5 * s.sway, -1.5 * s.sway] });
  q.headYaw += 0.16 * s.look.x; q.headRoll += 0.09 * s.sway + s.tilt; q.headPitch += 0.15 * s.bob - 0.04 * s.stare;
  q.smile = 0.25 + 0.8 * s.smile; q.cheek = 0.3 * clamp(s.smile); q.brow = q.brow.map((v, i) => v + 0.2 * s.brow + 0.5 * s.bob + 1.1 * s.stare + (i ? 1 : -1) * 0.9 * s.skew);
  q.open = q.open.map((v) => clamp(v * (1 + 0.5 * s.stare), 0, 1.3)); q.blink = clamp(s.blink + 0.95 * s.dark); q.gaze = [0.6 * s.look.x, -0.5 * s.look.y];
  return q;
}
/** The lens: in front, level with the eyes, always. It comes nearer for a pop, a kick and a riser, and stands back for the wide shot. */
export function cameraOf(s, eyes) {
  const zoom = (1 - 0.08 * s.pop) * (1 + 0.04 * s.bob) * (1 + 0.35 * s.riser), r = lerp(144, 262, s.wide) / zoom, y = eyes - lerp(4, 21, s.wide) / zoom;
  return { eye: [0, y, r], at: [0, y, 0], fov: 0.5, roll: 0 };
}
/** The state as plain numbers: who is there and how they look, the camera, the colours of the room and of the light behind the head. */
export function viewOf(s, live = sitterOf(s.seedN, turnOf(s.seedN, s.count))) {
  const eyes = live.rig.HD[1], people = [{ ...live, q: poseOf(s, live, 0, 0, true, s.count), live: true }], print = (c) => c.map((v) => v ** (1 / 2.2)), hue = s.pal.hue + s.hueShift;
  if (s.wide > 0.03) for (const n of [1, 2]) { const w = sitterOf(s.seedN, turnOf(s.seedN, s.count - n)); people.push({ ...w, q: poseOf(s, w, n === 1 ? -78 : 78, -46, false, s.count - n), live: false }); }
  return { cam: cameraOf(s, eyes), people, eyes, room: print(rgb(hue, s.pal.sat * 0.005, lerp(0.11, 0.24, s.energy))), glow: print(rgb(lerp(205, 40, s.warm), 0.6, 0.6)), lit: 1 - 0.55 * s.dark };
}

// ---- the picture
const troupe = createTroupe('faces-spatial'); let last = null;
const NONE = () => [], wall = () => [build().quad([-900, -400, -200], [1800, 0, 0], [0, 1200, 0], [1, 1, 1]).mesh(23)];
const thingsOf = (s, v) => [{ of: troupe.prop('wall', wall), tint: v.room.map((c) => c * v.lit), shadow: false },
  { of: troupe.prop('glow', AIR.glow), m: facing([0, v.eyes, -120], v.cam.eye, 135), tint: v.glow, glow: (0.14 + 0.5 * s.glow) * v.lit }];

export default {
  name: 'faces-spatial',
  quality: troupe.quality,
  /** An export waits for the whole company, finished, and is drawn at the best there is. */
  async prepare() { if (last) await troupe.finish(itemsOf(last)); else troupe.quality.pin(); },
  release() { troupe.quality.unpin(); },
  init(score, rng, size) { const s = Object.assign(flat.init(score, rng, size), { seedN: Math.abs(floor(score.seed ?? 0)) % 1000 }); last = s; troupe.open(itemsOf(s)); return s; },
  step: flat.step,
  draw(s, ctx, w, h) {
    if (!troupe.open(itemsOf(s), true)) { flat.draw(s, ctx, w, h); return; }
    const turn = (n) => sitterOf(s.seedN, turnOf(s.seedN, n)), order = [s.count, ...Array.from({ length: CAST }, (_, i) => i)], v = viewOf(s, turn(order.find((n) => troupe.has(turn(n).key)) ?? s.count)) /* until everybody is cut, whoever is stands in */, l = v.lit, people = v.people.map((p) => troupe.person(p.key, p.rig, p.q, { shade: p.live ? (l < 0.995 ? [l, l, l] : null) : [0.5 * l, 0.5 * l, 0.52 * l] }));
    ctx.save(); troupe.show(ctx, w, h, { set: { light: [-0.45, 0.5, 1], shade: v.room.map((c) => 0.35 * c), back: '#0b0b10', alpha: 1, fall: 0, meshes: NONE }, people, things: thingsOf(s, v), cam: v.cam, mirror: false });
    for (const [c, a] of [['#fffaeb', 0.6 * s.flash], ['#ffffff', 0.18 * s.pop], ['#000000', 0.4 * s.dark]]) if (a > 0.01) { ctx.fillStyle = c; ctx.globalAlpha = a; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
  },
};
