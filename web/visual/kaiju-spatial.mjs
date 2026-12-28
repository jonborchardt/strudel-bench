// kaiju-spatial: kaiju.mjs in true 3D. The street, the script and what every onset does are that world's own (its init
// and step run here unchanged: read its header for them); what is new is that the street is a place. The houses have
// rooms behind their windows and lose their storeys from the top, the road's puddles show the fires, the monster is a body
// with a shell, a spined tail and four jointed legs that come down where the flat world's footfalls are, and the camera
// goes round it:
//   a kick                the club, drawn back beforehand, comes down on the house (or the tank) on the beat: the storey
//                         goes in blocks that bounce on the road and stay there, in a cloud lit by the fires. About half the
//                         script's houses stand on the near side (nearSide), and opposite each is one that is left alone
//   a snare               the shell already in flight from a tank bursts on it: fireball, sparks, light on every wall
//   hats                  the helicopters' tracers on its visor
//   a bass note           the visor flares and throws its colour down the street; dust, and the puddles jump
//   its feet              each leaves the road cracked where it stood
//   a lead, a counter     jets over the roofs, trailing the tune; searchlights on its body
//   a pad                 the whole city's fires swell under the smoke
//   the loudest section   on its first beat a tower that has been leaning for two seconds breaks over the monster's back
//                         (kaiju-spatial/tower.mjs), knocks a helicopter out of the air, sends its dust up the street and
//                         takes the power out house by house from there. Once a song
// People run from the doors ahead of it, more of them the louder the section (runnerAt); it walks through the cables
// over the street, each parting with one burst of sparks, and breaks the hydrants. All of these are the clock's.
// Out in the city are five more of it (OTHERS), each on its own feet with every third kick its own. The men, the cars and
// the trees belong to the street, not to the camera: a man's steps are the distance he has gone.
// The camera's place is a function of the song's cycle alone: each section has its view (low in front of it among the
// tanks, level across the street, from further round, from the other side), and it travels from one to the next round a boundary.
// draw() reads the state and changes nothing: viewOf turns it into what the renderer is handed. Where there is no WebGL2
// (Node, an old browser) the flat world's own picture is drawn instead.
import { clamp, lerp, rgb } from './kit.mjs';
import flat, { G as GY, GM, FLY, OVER, LEGS, STR, hash, camOf, tankX, feetAt, mxOf, standing, swingOf } from './kaiju.mjs';
import { createQuality } from './glkit.mjs';
import { tower, leanOf, under, powered, LEAN } from './kaiju-spatial/tower.mjs';
import { createGL } from './kaiju-spatial/gl.mjs';
import { dot, stage, monster, tank, heli, jet, truck, soldier, runner, car, tree, lamp, trimmings, add, sub, times, mix, unit, cross, len } from './kaiju-spatial/scene.mjs';

const TAU = Math.PI * 2, ZC = 0.50, DEEP = 0.30, REST = 0.06; // where across the street the monster walks; how deep a house is; swingOf's rest
// the others of its kind, out in the city: how far along from the camera, which street, how many cycles on in the same walk. They keep pace with it, so there is always whole city ahead of them and ruin behind
const BIG = 1.6, OTHERS = [[-1.7, -2.1, 0.9], [-4.0, -3.0, 2.3], [-0.2, -4.4, 1.6], [-2.6, 3.1, 3.1], [-5.2, 2.1, 0.4]];
// Sizes: a man is 0.041, which makes a unit about 42 metres: a storey 3.2, a car 4.4, a tank 9.7 with its gun, a lane 3.9, the road 36 (it has to hold the monster, 25 across)
const KERB = 1.08; // the fronts of the houses on the near side
const PACE = 0.24, RUN = 0.105; // heights a second: the camera's walk (kaiju.mjs V), a soldier running
const LIGHTS = 14, PRINTS = 14, RUBBLE = 170, MOON = unit([-0.50, 0.62, -0.42]);
const BULK = [0.34, 0.13, 0.30]; // the shell's half size, near enough
const tankZ = (i) => ZC + [-0.12, 0.17, -0.05, 0.22][i];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// the views: how far round (0 level across the street, + ahead of it), how high, how far off, what it looks at (along from the camera's own place, up), the lens
const VIEWS = [ // all of them from ahead of it: the club lands on the houses in front of its shell, and from beside or behind the body is in the way
  { az: 1.18, el: 0.03, far: 1.14, x: 0.20, y: 0.29, foc: 0.68 }, // low, among the tanks
  { az: 1.08, el: 0.15, far: 1.38, x: 0.18, y: 0.28, foc: 0.72 }, // from the near pavement
  { az: 1.76, el: 0.17, far: 1.30, x: 0.18, y: 0.27, foc: 0.72 }, // from the far pavement, on to the near side
  { az: 1.25, el: 0.46, far: 1.50, x: 0.14, y: 0.25, foc: 0.74 }, // from the roofs
];
/** Which view section `i` has: the opening across the street, the loud ones low in front, never the same twice running. */
const viewAt = (s, i) => { let was = -1; for (let k = 0; k <= i; k++) { const e = s.blocks[k].e; let v = k === 0 ? 1 : e > 0.8 ? 0 : Math.floor(hash(s.seed0 * 7, k) * 4); if (v === was) v = (v + 1 + (k % 2)) % 4; was = v; } return VIEWS[was]; };
/** The camera at song cycle `cyc`: its section's view, travelling there from the last over two bars round the boundary, and always drifting a little. */
export function cameraOf(s, cyc) {
  const i = Math.max(0, s.blocks.findLastIndex((q) => q.at <= cyc)), b = s.blocks[i], next = s.blocks[i + 1], half = (q) => Math.min(1, (q.until - q.at) * 0.4), out = {};
  const A = viewAt(s, i), B = next ? viewAt(s, i + 1) : A, Z = i > 0 ? viewAt(s, i - 1) : A, left = 1 - smooth(-half(b), half(b), cyc - b.at), away = next ? smooth(-half(next), half(next), cyc - b.until) : 0;
  for (const k of Object.keys(A)) out[k] = A[k] + (Z[k] - A[k]) * left + (B[k] - A[k]) * away;
  const t = cyc / s.cps; out.az += 0.10 * Math.sin(t * 0.13 + s.seed0); out.el += 0.02 * Math.sin(t * 0.17 + 1); out.far *= 1 + 0.05 * Math.sin(t * 0.11 + 2);
  const at = [camOf(s, cyc) + out.x, out.y, ZC - 0.10], c = Math.cos(out.el), eye = add(at, [Math.sin(out.az) * c, Math.sin(out.el), Math.cos(out.az) * c], out.far); eye[2] = clamp(eye[2], 0.30, 0.79); eye[1] = Math.max(0.055, eye[1] - out.y * 0.86 * (1 - smooth(0.1, 0.45, out.el)));
  return { eye, at, foc: out.foc };
}
/** Is this house of the script on the near side of the street? About half are; the ones its feet come down on are on the far side, where that foot walks. Opposite each stands one that nothing happens to. */
const nearSide = (s, l) => l.stomp == null && hash(Math.round(l.x0 * 997), s.seed0 + 77) < 0.55;
const sideAt = (s, x) => { for (const q of s.blocks) if (x >= q.lots[0].x0 && x < q.lots.at(-1).x0 + q.lots.at(-1).w) { const l = q.lots.find((m) => x < m.x0 + m.w); return !!l && nearSide(s, l); } return false; };
/** A place in front of (or, below 0, inside) the far houses, or its mirror at the near ones. */
const over = (near, z) => (near ? KERB - z : z);
/** Where across the street a leg's footfall `k` lands: beside the body, unless it treads on something. */
const zOf = (s, k, i) => { const on = i === (k & 1) ? s.falls[k]?.on : null; return on ? (on.lot ? -0.12 : tankZ(on.tank)) : ZC + (i === 0 || i === 3 ? -0.25 : 0.25); };

/**
 * Soldier `k` at song second `t`: he belongs to a place on the street, not to the camera. He keeps shifting to another spot
 * near his post and standing to fire from it; when the monster is nearly on him he runs back up the street, slower than it
 * comes. `went` is how far his legs have carried him, which is what steps them, so a foot on the ground stays where it is.
 */
export function manAt(k, t) {
  const h = (n) => hash(k, 510 + n), post = (k + 0.8 * h(1)) * 0.10, z0 = h(7) < 0.5 ? 0.19 + 0.06 * h(2) : 0.77 + 0.03 * h(2), T = 1.7 + 1.9 * h(4), flee = (Math.floor((post - 0.45 - 0.35 * h(3)) / PACE / T + h(5)) + 0.62 - h(5)) * T, LONG = 6, ran = clamp(t - flee, 0, LONG),  u = (t - ran) / T + h(5), n = Math.floor(u), f = u - n;
  const spot = (i) => [(hash(k, 700 + 2 * i) - 0.5) * 0.060, (hash(k, 701 + 2 * i) - 0.5) * 0.045], a = spot(n), b = spot(n + 1), w = smooth(0.06, 0.52, f), d = [b[0] - a[0], b[1] - a[1]], far = Math.hypot(...d), running = smooth(0, 0.25, ran) * (1 - smooth(LONG - 0.25, LONG, ran)), walking = smooth(0, 0.08, f) * (1 - smooth(0.50, 0.58, f)) * Math.min(1, far / 0.02);
  return { x: post + RUN * ran + a[0] + d[0] * w, z: z0 + a[1] + d[1] * w, yaw: running > 0 ? 0 : Math.atan2(-d[1], d[0]), m: Math.max(running, walking), run: running > 0, went: running > 0 ? RUN * ran : far * w, down: h(6) < 0.4, seed: k };
}

/** Where runner `k` on one side is at song second `t`: indoors (null), or out of a door ahead of the monster and away up the street. How many there are is how loud it is where they live. */
export function runnerAt(s, k, side, t) {
  const h = (n) => hash(k * 2 + side, 560 + n), post = (k + h(1)) * 0.07, ran = (t - (post - 0.55 - 1.15 * h(2)) / PACE) * RUN * (1.05 + 0.35 * h(3)); if (ran <= 0) return null;
  const b = s.blocks.findLast((q) => (q.at / s.cps) * PACE <= post) ?? s.blocks[0]; if (h(0) > 0.12 + 0.75 * b.e) return null;
  const door = side ? KERB + 0.01 : -0.01, lane = side ? 0.945 + 0.035 * h(4) : 0.140 + 0.045 * h(4), wide = lane - door, along = 0.07, out = Math.hypot(along, wide), u = Math.min(1, ran / out); // out of the door at a slant, then straight up the street
  return { x: post + along * u + Math.max(0, ran - out), z: door + wide * u, yaw: Math.atan2(-wide, along) * (1 - smooth(out - 0.02, out + 0.02, ran)), went: ran };
}

/** Everything the renderer needs for one frame, read off the state: plain numbers and arrays. */
export function viewOf(s) {
  const cyc = Math.max(0, s.cyc), cam = camOf(s, cyc), mx = mxOf(s, cyc), b = s.blocks[s.cur], { pal } = s, lum = pal.light / 53, { eye, at, foc } = cameraOf(s, cyc);
  const fwd = unit(sub(at, eye)), right = unit(cross(fwd, [0, 1, 0])), up = cross(right, fwd), fire = 0.35 + 0.65 * Math.max(s.glow, s.end), dead = s.ending === 'falls' ? s.end : 0, gone = s.end - dead;
  const G = stage(eye, fwd), houses = [], puffs = [], lines = [], lights = [], prints = new Float32Array(PRINTS * 4), line = rgb(pal.line, 0.9, 0.58), hot = [1, 0.42, 0.10], pale = [1, 0.86, 0.62];
  const fell = s.tower ? (cyc - s.tower.at) / s.cps : -99, X = s.tower?.x ?? 1e9, crushed = (x) => fell > 0 && Math.abs(x - X) < 0.19; // seconds since the tower came down
  const puff = (p, r, col, a, o = {}) => puffs.push([...p, r, ...col, a, o.kind ?? 0, o.seed ?? 0, o.tall ?? 1, o.near ?? 0]), glow = (p, r, col, k, near = 0.03) => puff(p, r, col, k, { kind: 1, near }), beam = (a, wa, b_, wb, col, ka, kb) => lines.push(...a, wa, ...b_, wb, col[0] * ka, col[1] * ka, col[2] * ka, 0, col[0] * kb, col[1] * kb, col[2] * kb, 0);
  const light = (p, reach, col, k, first = 0) => { if (k > 0.01) lights.push({ p, reach, col: times(col, k), w: first + k * reach / (0.25 + len(sub(p, [cam, 0.2, 0.4]))) }); };
  const burn = (p, size, key, big = 1) => { const f = 0.8 + 0.2 * Math.sin(s.t * 11 + key * 3); for (let j = 0; j < 3; j++) puff(add(p, [(j - 1) * size * 0.55, size * (0.75 + 0.2 * (j % 2)), (hash(key, j) - 0.5) * size * 0.6]), size * (0.8 + 0.35 * (j === 1)) * (0.8 + 0.4 * fire), [1, 1, 1], 2.4 * (0.6 + 0.6 * fire), { kind: 2, seed: hash(key, 7 + j), tall: 1.35 }); glow(add(p, [0, size, 0]), size * 4, hot, 0.22 * fire * f); light(add(p, [0, size * 1.4, 0.03]), 0.11 * big, hot, 3.2 * fire * f); };
  const smoke = (p, key, tall, n = 12) => { for (let j = 0; j < n; j++) { const ph = (s.t * 0.075 + hash(key, 25) + j / n) % 1, wide = 0.055 + 0.21 * ph; puff([p[0] - 0.32 * ph * ph * tall + 0.03 * Math.sin(key + j), p[1] + 0.95 * ph * tall, p[2] - 0.10 * ph * tall], wide * tall, [0.075, 0.068, 0.064], 0.62 * Math.min(1, ph * 6) * (1 - ph) ** 1.2, { seed: hash(key, 40 + j) }); } };

  // the street: its houses as far down as the script has them, what came off them, and what stood in front
  const reach = 4.6, brick = (l) => rgb(l.hue + 6, l.sat / 100 * 0.85, l.tone / 100 * 1.9 + 0.09);
  const front = (l, bi, done) => {
    if (l.x0 + l.w < cam - reach || l.x0 > cam + reach) return;
    const mid = l.x0 + l.w / 2, cap = Math.abs(mid - X) < l.w / 2 + 0.15 ? under(fell) : 9, on = powered(s.tower, fell, mid) ? 1 : 0.1;
    const stands = Math.min(standing(l, done, cyc), nearSide(s, l) ? cap : 9), key = Math.round(l.x0 * 997), col = brick(l), whole = stands === l.H, near = Math.abs(l.x0 + l.w / 2 - cam) < 2.6, mine = nearSide(s, l), z0 = mine ? KERB : -DEEP, turned = G.at([2 * l.x0 + l.w, 0, KERB], Math.PI), Z = (z) => over(mine, z);
    { const q = (n) => hash(key, n + 300), H = q(4) < 0.2 ? 0.60 + 0.20 * q(1) : 0.24 + 0.24 * q(1), floors = Math.max(2, Math.round(H / 0.075)), other = { ...l, H, floors, tall: H > 0.55 }, tint = rgb(12 + 26 * q(3), 0.30, 0.20 + 0.10 * q(5)); // the one across the street, which is left alone
      const up = mine ? H : Math.min(H, cap); houses.push(l.x0, mine ? -DEEP : KERB, l.w, DEEP, H, up, floors, q(2), ...tint, 0.38 * on, 0, -1, up < H ? 1 : 0, up < H ? 0.5 * fire : 0); if (near) trimmings(mine ? G : turned, other, up, tint, DEEP, key + 3); }
    let mask = 0, going = -1; for (const o of s.blown) if (o.b === bi && o.n === l.n) { mask |= 1 << o.f; if (o.age < 0.12) going = o.f; }
    const alight = whole ? 0 : 0.25 + 0.75 * hash(key, 24);
    if (stands > 0.004) houses.push(l.x0, z0, l.w, DEEP, l.H, stands, l.floors, hash(key, 3), ...col, (l.tall ? 0.42 : 0.30) * on, mask, going, whole ? 0 : 1, alight * fire);
    else { const h = (n) => hash(key, n); houses.push(l.x0, z0, l.w, 0.018, l.H, 0.05 + 0.30 * l.H * h(50), l.floors, h(3), ...col, 0, 511, -1, 1, 0.4 * fire, l.x0 + (h(51) < 0.5 ? 0 : l.w - 0.016), z0, 0.016, DEEP * (0.5 + 0.5 * h(52)), l.H, 0.04 + 0.34 * l.H * h(53), l.floors, h(4), ...col, 0, 511, -1, 1, 0.4 * fire); }
    if (near) trimmings(mine ? turned : G, l, stands, col, DEEP, key);
    if (!whole && stands < 0.004 && hash(key, 24) < 0.75) { burn([l.x0 + l.w * (0.3 + 0.4 * hash(key, 26)), 0.10 * l.H + 0.01, Z(-0.06)], 0.055, key, 1.2); smoke([l.x0 + l.w / 2, 0.06, Z(-0.16)], key, 1.05); }
    else if (!whole && near) smoke([l.x0 + l.w / 2, stands, Z(-0.15)], key, 0.55, 7);
  };
  for (const lots of s.ends) for (const l of lots) front(l, -1, 0); s.blocks.forEach((q, i) => { if (q.until / s.cps * 0.24 > cam - reach - 2 && q.at / s.cps * 0.24 < cam + reach + 2) for (const l of q.lots) front(l, i, s.done[i] ?? 0); });
  // what the others leave: a house in the way of one is whole ahead of it and down behind it
  const others = OTHERS.map(([off, z, on]) => ({ on: cyc / BIG + on, z, x: cam + off + BIG * (mxOf(s, cyc / BIG + on) - camOf(s, cyc / BIG + on)), from: cam + off - BIG * camOf(s, cyc / BIG + on) })), build = (x, z, w, d, H, seed, col, lit, key) => {
    if ((x - eye[0]) * fwd[0] + (z - eye[2]) * fwd[2] < -1.2) return false; // behind us
    let left = 1; for (const o of others) if (Math.abs(z + d / 2 - o.z + 0.2) < 0.62) left = Math.min(left, lerp(0.06 + 0.42 * hash(key, 290), 1, smooth(0.10, 0.80, x + w / 2 - o.x)));
    const down = left < 0.995, on = powered(s.tower, fell, x + w / 2 + 0.25 * Math.abs(z)) ? 1 : 0.12; houses.push(x, z, w, d, H, H * left, Math.max(2, Math.round(H / 0.075)), seed, ...col, (down ? lit * 0.4 : lit) * on, 0, -1, down ? 1 : 0, down ? (0.3 + 0.7 * hash(key, 291)) * fire : 0);
    if (down && hash(key, 292) < 0.45) { burn([x + w / 2, H * left, z + d * 0.6], 0.07, key, 1.3); if (hash(key, 293) < 0.5) smoke([x + w / 2, H * left, z + d / 2], key, 1.4, 9); }
    return !down;
  };
  // the rest of the city: the streets behind, higher the further off, some of it burning; and the far side of the road, behind the camera
  for (let r = 0; r < 10; r++) { const z = -0.80 - r * 0.62 - 0.02 * r * r, pitch = 0.44 + 0.03 * r, span = 3.4 + r * 0.75; for (let k = Math.floor((cam - span - 4) / pitch); k * pitch < cam + span; k++) { const q = (n) => hash(k * 31 + r, n + 200); if (q(0) < 0.07) continue; const w = pitch * (0.62 + 0.30 * q(1)), H = (0.24 + 0.05 * r) * (0.6 + 0.9 * q(2) + (q(3) < 0.16 ? 1.1 : 0)), x = k * pitch + 0.1 * q(4) * pitch; if (build(x, z - 0.26, w, 0.26 + 0.1 * q(5), H, q(6), rgb(12 + 30 * q(7), 0.22, 0.16 + 0.12 * q(8)), 0.34, k * 31 + r) && q(9) < 0.13) { if (r < 5) burn([x + w / 2, H, z - 0.08], 0.06 + 0.02 * r, k * 31 + r, 1.3); smoke([x + w / 2, H, z - 0.12], k * 31 + r, 1.5 + 0.2 * r, 11); } } }
  for (let r = 0; r < 5; r++) for (let k = Math.floor((cam - 7) / 0.46); k * 0.46 < cam + 3; k++) { const q = (n) => hash(k * 17 + r, n + 330), H = (0.26 + 0.05 * r) * (0.7 + 0.9 * q(0) + (q(1) < 0.15 ? 0.9 : 0)); build(k * 0.46, KERB + 0.75 + 0.62 * r, 0.30 + 0.14 * q(2), 0.30, H, q(3), rgb(12 + 28 * q(4), 0.22, 0.16 + 0.12 * q(5)), 0.32, k * 17 + r + 9000); } // and the streets behind the near side
  for (let k = Math.floor((cam - 3) / 0.1); k < (cam + 3) / 0.1; k++) for (const z of [0.0725, 0.9325]) G.box([(k + 0.5) * 0.1, 0.001, z], [0.049, 0, 0], [0, 0.0035, 0], [0, 0, 0.0030], [0.085, 0.082, 0.078], { mat: 3, seed: hash(k, 7) * 9 });
  const stood = []; for (let k = Math.max(0, s.fall ?? 0) - 1, n = 0; k >= 0 && n < PRINTS; k--) for (const i of [0, 1, 2, 3]) if (!((k - i) & 1) && n < PRINTS) { const f = s.falls[k] ?? { x: s.falls.at(-1).x + (k - s.falls.length + 1) * STR, c: -99 }, x = f.x + LEGS[i] + (i === (k & 1) ? f.on?.dx ?? 0 : 0), z = zOf(s, k, i); prints.set([x, z, clamp((cyc - f.c) / s.cps * 14), hash(k, i)], n * 4); stood.push([x, z]); n++; } // where its feet have been
  for (const side of [0, 1]) for (let k = Math.floor((cam - 3) / 0.31); k * 0.31 < cam + 3; k++) { // and trees along both pavements: some are over, and some burnt bare, once it has been by
    const h = (n) => hash(k * 2 + side, 431 + n); if (h(0) < 0.28) continue; const x = k * 0.31 + 0.06 * h(1), z = side ? 1.005 : 0.036, by = mx - 0.15 - x, stamp = s.stomp * Math.exp(-2.5 * Math.abs(x - mx));
    tree(G, [x, 0, z], k * 2 + side, { down: crushed(x) ? 0.9 : h(2) < 0.35 ? smooth(0, 0.10, by) : 0, bare: by > 0 && h(2) > 0.7, sway: 0.005 * Math.sin(s.t * 1.3 + k) + 0.030 * stamp * Math.sin(s.t * 17 + k) }); if (by > 0 && h(2) > 0.88) burn([x, 0.09, z], 0.035, k * 2 + side + 1900);
  }
  for (const side of [0, 1]) for (let k = Math.floor((cam - 3) / 0.145); k * 0.145 < cam + 3; k++) { // parked along both kerbs: flattened where it trod, some behind it burning, their hazard lights going while it is near
    const h = (n) => hash(k * 2 + side, 401 + n); if (h(0) < 0.24) continue; const x = k * 0.145 + 0.012 * h(1), z = side ? 0.900 - 0.005 * h(2) : 0.102 + 0.005 * h(2), past = x < mx - 0.1, flat_ = crushed(x) || stood.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.11) || (past && h(4) < 0.4), yaw = (h(3) - 0.5) * (past ? 0.9 : 0.07) + (side ? Math.PI : 0);
    car(G, [x, 0, z], yaw, k * 2 + side, flat_); if (flat_ && h(5) < 0.22) burn([x, 0.012, z], 0.030, k * 2 + side + 900);
    else if (!flat_ && h(6) < 0.35 && Math.abs(x - mx) < 0.9 && Math.sin(s.t * 7.5 + h(7) * 6) > 0) for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) glow([x + a * 0.050 * Math.cos(yaw) + b * 0.016 * Math.sin(yaw), 0.015, z - a * 0.050 * Math.sin(yaw) + b * 0.016 * Math.cos(yaw)], 0.013, [1, 0.42, 0.06], 1.5, 0.012);
  }
  for (let k = Math.floor((cam - 2.8) / 0.62); k * 0.62 < cam + 2.8; k++) { const x = k * 0.62 + 0.2, on = x > mx + 0.22 && s.end < 0.5 && powered(s.tower, fell, x), p = lamp(G, x, 0.045, on); if (on) { glow(add(p, [0, -0.004, 0]), 0.05, [1, 0.72, 0.38], 1.1 * smooth(0.15, 0.7, len(sub(p, eye)))); light(add(p, [0, -0.01, 0]), 0.085, [1, 0.66, 0.32], 1.5); } }

  // the monster
  const shake = s.shake * 0.004 * Math.sin(s.t * 40), rise = 0.42 + shake - (0.03 * s.stomp - 0.07 * s.charge - 0.06 * (s.hunch - 0.5) + 0.008 * Math.sin(s.t * 1.6) + 0.3 * dead * dead) - (fell > 0 ? 0.15 * Math.exp(-1.7 * fell) : 0), lean = 0.12 * s.flinch, [, , moves] = feetAt(s, cyc);
  const feet = s.feet.map((f, i) => { const [a, c, u] = moves[i]; return { at: [f.x, 0.07 * f.up, lerp(zOf(s, a, i), zOf(s, c, i), smooth(0, 1, u))], up: f.up }; });
  const blow = s.end ? null : s.blow, army = blow ? blow.army : null, aim = s.aim ?? [mx + 0.5, GM - 0.3], ground = army != null ? GM : GY, mark = [aim[0], Math.max(0.03, ground - aim[1]), army != null ? tankZ(army) : over(sideAt(s, aim[0]), -0.11)], through = army == null && sideAt(s, aim[0]) ? -0.26 : 0.26;
  const sw = blow ? swingOf(blow) : REST, near = s.end ? 0 : Math.max(blow ? 1 - clamp((blow.tau - blow.T) / 0.6) : 0, Math.exp(-3 * s.since)), u = clamp(sw / 0.6), P = (x, y, z) => [mx + x - lean * y, y, ZC + z];
  const root = P(-0.22, rise + 0.075, 0), rest = P(0.08 - 0.7 * dead + 0.01 * s.charge * Math.sin(s.t * 47), Math.max(0.05, rise + 0.40 + 0.05 * s.charge - 0.5 * dead), 0.05 * Math.sin(s.t * 0.8));
  const struck = sw < 0 ? mix(mark, add(mark, [0.16, -0.10, through]), -sw / 0.45) : (() => { const back = P(-0.14, rise + 0.44, 0.10), q = mix(mark, back, u); q[1] = Math.min(0.98, q[1] + 0.14 * Math.sin(Math.PI * u)); return q; })(), tip = mix(rest, struck, near); tip[1] = Math.max(0.035, tip[1]);
  const bend = [root[0] - 0.16 + 0.30 * (tip[0] - root[0]), Math.max(root[1], tip[1]) + 0.32, lerp(root[2], tip[2], 0.45)], alive = 1 - s.end, roll = 0.05 * ((feet[0].up + feet[3].up) - (feet[1].up + feet[2].up)) / 2 + 0.02 * Math.sin(s.t * 0.9);
  const hide = rgb(pal.field, 0.30, 0.20 * lum), plate = rgb(pal.field + 14, 0.26, 0.29 * lum), M = monster(G, { at: [mx, 0, ZC], rise, lean, roll: clamp(roll, -0.12, 0.12), feet, hips: [[0.13, -0.03, -0.13], [0.13, -0.03, 0.13], [-0.10, -0.03, 0.13], [-0.13, -0.03, -0.12]], tail: [root, bend, tip], turn: s.t * 0.4, roar: s.roar, charge: s.charge, flinch: s.flinch, glow: alive, heat: 0, col: hide, plate, bone: rgb(pal.field + 30, 0.22, 0.42 * lum), line });
  light(add(M.visor, [0.07, -0.02, 0]), 0.16, line, (0.7 + 4.2 * s.roar) * alive, 2); for (const p of M.slit) glow(p, 0.045 + 0.05 * s.roar, line, (0.16 + 0.55 * s.roar) * alive, 0.05); for (const p of M.rimLights) glow(p, 0.075, line, 0.8 * alive); if (M.rimLights.length) light(P(-0.02, rise - 0.12, 0.1), 0.14, line, 2.6 * s.charge * alive, 1);

  // the others: the same body, each on its own feet and with its own mind: every third kick is one's, so somebody out there lands on the beat and never all of them together
  const coming = s.kicks.findIndex((k) => k.c > cyc), at0 = coming < 0 ? s.kicks.length : coming;
  others.forEach((o, n) => { // each in its own frame, stretched about the street: a longer body on a slower step, so it goes at the camera's pace
    const T = G.at([o.from, 0, o.z], 0, BIG), x = mxOf(s, o.on), [, theirs] = feetAt(s, o.on), turn = (((at0 - n) % 3) + 3) % 3, next = at0 + ((3 - turn) % 3), last = next - 3, secs = (i) => (s.kicks[i].c - cyc) / s.cps, tau = s.kicks[next] && !s.end ? secs(next) : 99, since = s.kicks[last] ? -secs(last) : 99, h = (i, q) => hash(i * 5 + n, 870 + q);
    const mark_ = (i) => [x + 0.22 + 0.30 * h(i, 0), 0.10 + 0.26 * h(i, 1), (h(i, 2) < 0.5 ? -1 : 1) * (0.28 + 0.26 * h(i, 3))], idle = [x + 0.16 * Math.sin(s.t * (0.5 + 0.13 * n) + n * 2) - 0.10 - 0.5 * dead, Math.max(0.05, rise + 0.36 + 0.07 * Math.sin(s.t * (0.7 + 0.11 * n) + n) - 0.5 * dead), 0.20 * Math.sin(s.t * (0.37 + 0.09 * n) + n * 4)];
    const drawn = Math.min(0.75 + 0.5 * h(next, 4), tau + since), w = clamp(1 - tau / drawn), to = mark_(next), back = [x - 0.30 + 0.25 * h(next, 5), rise + 0.42 + 0.12 * h(next, 6), -to[2] * (0.3 + 0.7 * h(next, 7))], settled = since < 9 ? mix(idle, mark_(last), Math.exp(-3 * since)) : idle, club = w < 0.7 ? mix(settled, back, smooth(0, 0.7, w)) : mix(back, to, ((w - 0.7) / 0.3) ** 2), heel = [x - 0.22, rise + 0.075, 0];

    const E = monster(T, { at: [x, 0, 0], rise, lean, roll: 0, feet: theirs.map((f, i) => ({ at: [f.x, 0.07 * Math.min(1, f.up), i === 0 || i === 3 ? -0.25 : 0.25], up: f.up })), hips: [[0.13, -0.03, -0.13], [0.13, -0.03, 0.13], [-0.10, -0.03, 0.13], [-0.13, -0.03, -0.12]], tail: [heel, [heel[0] - 0.16 + 0.30 * (club[0] - heel[0]), Math.max(heel[1], club[1]) + 0.32, club[2] * 0.45], club], turn: s.t * (0.3 + 0.1 * n) + n, roar: s.roar, charge: 0, flinch: 0, far: true, glow: alive, heat: 0, col: hide, plate, bone: rgb(pal.field + 30, 0.22, 0.42 * lum), line }), eye_ = T.pt(E.visor);
    glow(eye_, 0.30 + 0.25 * s.roar, line, (0.35 + 0.9 * s.roar) * alive, 0.1); light(add(eye_, [0.12, 0, 0]), 0.3, line, (1.5 + 3 * s.roar) * alive);
    if (since < 1.3 && !s.end) { const a = since, p = T.pt(mark_(last)), k = Math.exp(-a * 9); glow(p, 0.26 + 0.5 * a, pale, 1.8 * k, 0.1); glow(add(p, [0, 0.05, 0]), 0.5, hot, 0.8 * Math.exp(-a * 3), 0.1); light(add(p, [0, 0.1, 0.1]), 0.25, hot, 6 * k);
      for (let j = 0; j < 7; j++) { const h = (q) => hash(j * 7 + q, n + 60) - 0.5; puff(add(p, [h(1) * 0.35 * (0.5 + a), 0.10 * a + 0.12 * h(2), 0.1 + h(3) * 0.2]), 0.07 + 0.16 * Math.sqrt(a), [0.20, 0.165, 0.135], 0.8 * Math.min(1, a * 12) * (1 - a / 1.3) ** 1.3, { seed: h(4) + 0.5 }); const y = p[1] + (0.5 + h(5)) * a - 0.8 * a * a; if (y > 0) G.box([p[0] + h(6) * 0.9 * a, y, p[2] + 0.1 + h(7) * 0.7 * a], [0.022, 0.01 * h(1), 0], [0, 0.015, 0.006], [0.004, 0, 0.012], [0.16, 0.10, 0.07], { mat: 3, seed: j }); } }
  });

  // the tower: leaning, down, and the cloud it sends up the street
  if (Math.abs(X - cam) < 3.4) {
    tower(G, s.tower, fell);
    if (fell > -LEAN && fell < 0) { const k = 1 + fell / LEAN; for (let j = 0; j < 14; j++) puff([X + (hash(j, 80) - 0.5) * 0.4, 0.08 + 0.35 * hash(j, 81) * k, 1.42 + 0.2 * (hash(j, 82) - 0.3)], 0.07 + 0.12 * k, [0.20, 0.175, 0.15], 0.8 * smooth(0, 0.25, k), { seed: hash(j, 83) }); const f = Math.exp(-5 * (fell + LEAN)); glow([X, 0.16, 1.40], 0.4, hot, 2.4 * f); light([X, 0.2, 1.0], 0.3, hot, 9 * f, 4); burn([X, 0.12, 1.40], 0.06, 77); }
    if (fell >= 0 && fell < 5) { const thin = (1 - fell / 5) ** 1.5, k = Math.exp(-7 * fell); glow([X, 0.55, 0.5], 0.5, pale, 1.3 * k); light([X + 0.3, 0.5, 0.5], 0.5, [1, 0.62, 0.34], 3 * k, 6);
      for (let j = 0; j < 60; j++) { const h = (n) => hash(j, 100 + n), far = (0.25 + 1.15 * h(0)) * (1 - Math.exp(-1.0 * fell)), way = h(1) < 0.72 ? 1 : -1; puff([X + way * far + 0.12 * (h(2) - 0.5), 0.05 + (0.06 + 0.30 * h(3)) * Math.min(1, fell * 1.5) + 0.03 * fell, 0.06 + 0.96 * h(4)], 0.08 + 0.17 * Math.sqrt(fell) * (0.6 + 0.6 * h(5)), [0.44, 0.385, 0.33], 0.85 * thin * Math.min(1, fell * 8), { seed: h(6) }); } }
  }
  // cables across the street with a signal hanging from each: it walks through them; each parts with one burst of sparks, and its two halves swing down dead
  for (let k = Math.floor((cam - 1.6) / 0.86); k * 0.86 < cam + 1.6; k++) {
    const x = k * 0.86 + 0.3 * hash(k, 620), gone = (mx + 0.30 - x) / PACE, high = 0.300, DARKC = [0.012, 0.012, 0.013], on = powered(s.tower, fell, x), sway = 0.006 * Math.sin(s.t * 1.7 + k); if (gone > 7) continue;
    if (gone < 0) { let was = [x, high, 0]; for (let j = 1; j <= 8; j++) { const u = j / 8, now = [x + sway * Math.sin(Math.PI * u), high - 0.10 * u * (1 - u), KERB * u]; G.rod(was, now, 0.0007, 0.0007, DARKC); was = now; }
      for (const z of [0.36, 0.72]) { const u = z / KERB, p = [x + sway, high - 0.10 * u * (1 - u) - 0.016, z], n = Math.floor(s.t / 3 + k) % 3; G.box(p, [0.0035, 0, 0], [0, 0.0135, 0], [0, 0, 0.0045], DARKC); if (on) for (const f of [1, -1]) { const c = [[1, 0.10, 0.04], [1, 0.55, 0.06], [0.08, 1, 0.35]][n]; G.orb([p[0] + 0.0034 * f, p[1] + 0.0085 - 0.0085 * n, z], 0.0032, c, { mat: 2, glow: 5 }); if (f > 0) glow([p[0] + 0.006, p[1] + 0.0085 - 0.0085 * n, z], 0.022, c, 0.8, 0.004); } } }
    else for (const [z, d] of [[0, 1], [KERB, -1]]) { const a = Math.min(1.35, gone * 3) + 0.10 * Math.exp(-gone) * Math.sin(gone * 9), tip = [x + 0.02 * Math.sin(gone * 5) * Math.exp(-gone), high - 0.27 * Math.sin(a), z + d * 0.27 * Math.cos(a)]; G.rod([x, high, z], tip, 0.0007, 0.0007, DARKC); }
    if (gone >= 0 && gone < 0.35 && on) { const p = [x, high - 0.025, ZC], left = 1 - gone / 0.35, f = Math.exp(-14 * gone); // one burst where it parts, thrown from there and out
      glow(p, 0.16, [0.65, 0.80, 1], 2.4 * f); light(p, 0.14, [0.6, 0.78, 1], 7 * f, 2); for (let j = 0; j < 12; j++) { const v = unit([hash(j, 660 + k * 5 + 1) - 0.5, hash(j, 660 + k * 5 + 2) - 0.4, hash(j, 660 + k * 5 + 3) - 0.5]), sp = 0.25 + 0.35 * hash(j, 660 + k * 5 + 4), at = (t) => [p[0] + v[0] * sp * t, p[1] + v[1] * sp * t - 0.9 * t * t, p[2] + v[2] * sp * t]; beam(at(Math.max(0, gone - 0.05)), 0.0004, at(gone), 0.0011, [0.75, 0.88, 1], 0, 6 * left); } }
  }
  for (let k = Math.floor((cam - 1.8) / 1.15); k * 1.15 < cam + 2; k++) { // hydrants on the near pavement, broken as it goes by
    const x = k * 1.15 + 0.4 * hash(k, 640), a = (mx + 0.15 - x) / PACE, z = 0.948; if (a < 0) { G.rod([x, 0, z], [x, 0.018, z], 0.0040, 0.0034, [0.22, 0.03, 0.02]); G.orb([x, 0.0185, z], 0.0038, [0.22, 0.03, 0.02]); G.rod([x, 0.012, z - 0.006], [x, 0.012, z + 0.006], 0.0022, 0.0022, [0.22, 0.03, 0.02]); }
    else if (a < 9) for (let j = 0; j < 12; j++) { const u = (s.t * 1.7 + j / 12) % 1, h = (n) => hash(j, 650 + n) - 0.5; puff([x + h(0) * 0.10 * u, 0.30 * Math.min(1, a * 3) * 4 * u * (1 - u) * (0.8 + 0.3 * h(1)), z + h(2) * 0.12 * u], 0.012 + 0.030 * u, [0.55, 0.62, 0.70], 0.55 * (1 - u) * Math.min(1, u * 8), { seed: h(3) + 0.5 }); }
  }

  // what the blows threw: blocks of wall in the air, those that have landed, glass, dust
  const block = (p, x, y, z, k0, apart) => { const k = k0 * 0.8; const c = Math.cos(p.a), n = Math.sin(p.a), t = p.d * 2.1 + p.a * 0.6, ct = Math.cos(t), st = Math.sin(t); const X = [c * ct, n, c * st], Y = [-n * ct, c, -n * st], Z = [-st, 0, ct], col = rgb(p.hue + 6, p.sat / 100 * 0.6, p.tone / 100 * 1.9 + 0.10);
    for (let j = 0; j < 7; j++) { const h = (q) => hash(j * 13 + q, Math.round(p.d * 9999)), u = [-0.27, 0.24, -0.20, 0.30, 0.02, -0.42, 0.44][j], v = [-0.24, -0.27, 0.27, 0.22, 0, 0.05, -0.04][j], b = 0.22 + 0.5 * Math.max(0, h(1) - 0.35), r = (h(5) - 0.5) * 1.3, cr = Math.cos(r), sr = Math.sin(r), at = add(add(add([x, y, z], X, u * p.w * apart), Y, v * p.h * apart), Z, (h(2) - 0.5) * 0.09 * (apart - 1)); at[1] = Math.max(0.004, at[1]);
      G.box(at, times(add(times(X, cr), Y, sr), p.w * b * k * (0.30 + 0.45 * h(6) ** 2)), times(add(times(Y, cr), X, -sr), p.h * b * k * (0.18 + 0.45 * h(3))), times(add(Z, X, 0.3 * (h(4) - 0.5)), 0.010 * k), col, { mat: 3, seed: p.d * 30 + j }); } };
  for (const p of s.chunks) { const d = hash(Math.round(p.w * 9973), Math.round((p.va ?? 0) * 7919)); block({ ...p, d }, p.x, Math.max(0.012, GY - p.y), over(p.near, -DEEP * (1 - d) * 0.9 + 0.02 + Math.max(0, p.age) * (0.12 + 0.75 * d)), 0.95, 1 + Math.max(0, p.age) * 1.6); }
  for (const p of s.rubble) block(p, p.x, p.y, p.z, 0.85, 1.9 + 1.4 * p.d);
  for (const p of s.bits) { const d = hash(Math.round(p.r * 1e6), Math.round(p.vx * 1e5)), y = Math.max(0.004, GM - p.y), z = p.glass && y > 0.36 ? ZC + (d - 0.5) * 0.4 : over(p.near, 0.01 + p.age * 0.4 * d); G.box([p.x, y, z], [p.r * 0.6, p.r * 0.3 * d, 0], [0, p.r * 0.7, p.r * 0.2], [0.0008, 0, 0.0008], [0.5, 0.6, 0.65], { glow: 0.10, seed: d }); }
  for (const p of s.puffs) { if (p.age <= 0) continue; const d = hash(Math.round(p.vx * 1e6), Math.round(p.vy * 1e6)), k = p.age / p.life, foot = p.gr * p.age, r0 = p.r - foot, big = r0 > 0.03 ? 2.0 : 1.5, y = Math.max(0.01, GY + 0.01 - p.y); for (let j = 0; j < 2; j++) puff([p.x + (hash(j, d * 999) - 0.5) * 0.12 * big, y * (0.7 + 0.3 * j), r0 > 0.03 ? over(p.near, 0.03 + (d - 0.2 + 0.3 * j) * 0.25 * (1 + k)) : ZC - 0.2 + (d - 0.2 + 0.3 * j) * 0.25 * (1 + k)], (r0 + foot * 1.4) * big, [0.20, 0.175, 0.15], 0.85 * Math.min(1, p.age * 9) * (1 - k) ** 1.4, { seed: d + j * 0.3 }); }
  let ring = [0, 0, 0, 0]; if (s.hit) { const a = s.hit.age; if (s.hit.stamp && a < 0.7) ring = [mx + 0.1, ZC, 0.05 + 2.2 * a, (1 - a / 0.7) ** 2]; else if (!s.hit.stamp && a < 0.16) { const p = [s.hit.x, Math.max(0.03, GM - s.hit.y - (s.hit.y > 0.9 ? 0 : 0.045)), s.hit.y > 0.9 ? ZC : over(sideAt(s, s.hit.x), 0.01)], out = p[2] > ZC ? -1 : 1, k = 1 - a / 0.16; light(add(p, [0, 0.03, 0.08 * out]), 0.14, pale, 5 * k, 2); glow(p, 0.10 + 0.5 * a, pale, 0.9 * k); for (let i = 0; i < 14; i++) { const d = unit([hash(s.row, i) - 0.4, hash(s.row, i + 20) - 0.25, hash(s.row, i + 40) * 0.9 * out]); beam(add(p, d, 0.5 * a), 0.0004, add(p, d, 0.03 + 1.3 * a), 0.0016, pale, 0, 3 * k); } } }

  // the army
  const chest = P(0.15, rise + 0.17, 0.02), muzzles = [], run = (s.t * 0.24) % 0.0155;
  for (let i = 0; i < 4; i++) { const on = s.unit.tanks[i]; muzzles[i] = null; if (on < 0.02) continue; muzzles[i] = tank(G, [tankX(s, i), 0, tankZ(i)], Math.PI + (hash(i, 61) - 0.5) * 0.2, chest, { seed: i, run }); }
  const muzzle = (i) => muzzles[s.unit.tanks[i] > 0.6 ? i : Math.max(0, s.unit.tanks.findIndex((p) => p > 0.6))] ?? [tankX(s, 0), 0.05, tankZ(0)];
  for (const q of s.wrecks) { const p = [q.x, 0, q.z ?? tankZ(0)]; tank(G, p, Math.PI + (hash(q.n, 62) - 0.5) * 0.9, chest, { wreck: true, seed: q.n }); burn(add(p, [0, 0.030, 0]), 0.042, q.n + 70); smoke(add(p, [0, 0.06, 0]), q.n + 70, 0.75, 9); }
  const men = []; for (let k = Math.floor((cam - 1.6) / 0.10); k * 0.10 < cam + 3.4; k++) { if (hash(k, 500) < 0.15) continue; const q = manAt(k, cyc / s.cps); if (crushed(q.x)) continue; const face = Math.atan2(q.z - ZC, mx - q.x), gun = soldier(G, [q.x, 0, q.z], q.m ? face + q.m * Math.atan2(Math.sin(q.yaw - face), Math.cos(q.yaw - face)) : face, q); if (q.m < 0.1 && q.x > mx + 0.12 && q.x < cam + 1.3) men.push(gun); }
  for (const side of [0, 1]) for (let k = Math.floor((cam - 2.2) / 0.07); k * 0.07 < cam + 1.9; k++) { const q = runnerAt(s, k, side, cyc / s.cps); if (q && q.x > cam - 1.5 && !crushed(q.x)) runner(G, [q.x, 0, q.z], q.yaw, q.went, k * 2 + side); }
  if (s.spark && s.spark.age < 0.1) for (let j = 0; j < 6; j++) { const from = men[Math.floor(hash(s.spark.n, j) * men.length)] ?? muzzle(0), to = P(0.3 * (hash(s.spark.n, j + 5) - 0.5), 0.15 + 0.3 * hash(s.spark.n, j + 9), 0.1), v = s.spark.age / 0.1; beam(mix(from, to, v), 0.0008, mix(from, to, Math.min(1, v + 0.22)), 0.0014, pale, 0.5, 4); glow(from, 0.013, pale, 1.1); if (j < 2) light(from, 0.03, pale, 1.2, 1); }
  const DOWN = 1.25, crash = (from) => { // it goes round and round and into the road
    const a = Math.min(fell, DOWN), u = a / DOWN, p = [from[0] + 0.30 * u, lerp(from[1], 0.03, u * u), from[2] - 0.22 * u], late = fell - DOWN;
    heli(G, p, fell < DOWN ? 9 * a : 9 * DOWN, fell < DOWN ? s.t : 0, 0, fell < DOWN ? -0.2 + 0.5 * Math.sin(7 * a) : 0.25); if (late < 0) { burn(p, 0.030, 990); for (let j = 1; j < 9; j++) { const b = a - j * 0.05; if (b > 0) { const w = b / DOWN; puff([from[0] + 0.30 * w, lerp(from[1], 0.03, w * w), from[2] - 0.22 * w], 0.02 + 0.008 * j, [0.06, 0.055, 0.05], 0.8 * (1 - j / 9), { seed: j * 0.1 }); } } return; }
    burn(p, 0.050, 991, 1.4); smoke(add(p, [0, 0.04, 0]), 991, 0.8, 9); if (late < 0.8) { const k = Math.exp(-6 * late); glow(add(p, [0, 0.04, 0]), 0.22 + 0.4 * late, pale, 2.4 * k); light(add(p, [0, 0.08, 0]), 0.24, hot, 10 * k, 5); for (let j = 0; j < 9; j++) puff(add(p, [(hash(j, 95) - 0.5) * 0.4 * Math.sqrt(late), 0.05 + 0.25 * late * hash(j, 96), (hash(j, 97) - 0.5) * 0.4 * Math.sqrt(late)]), 0.05 + 0.12 * late, [0.09, 0.075, 0.065], 0.85 * (1 - late / 0.8), { seed: j * 0.1 }); }
  };
  for (let i = 0; i < 3; i++) {
    const on = s.unit.helis[i]; if (on < 0.02) continue; const hover = (t) => [cam + 0.10 + 0.24 * i + 0.12 * Math.sin(t * 0.53 + i * 2.1) + 0.05 * Math.sin(t * 1.31 + i * 5), 0.63 + 0.08 * (i % 2) + 0.045 * Math.sin(t * 0.71 + i * 1.7) + 0.018 * Math.sin(t * 1.9 + i) + 0.6 * (1 - on), 0.10 + 0.32 * ((i * 2) % 3) + 0.10 * Math.sin(t * 0.43 + i * 4) + 0.04 * Math.sin(t * 1.13 + i * 3)], hit = [X + 0.16, 0.80, 0.50], near = i === 0 ? smooth(-1.6, -0.1, fell) : 0; if (i === 0 && fell > 0 && fell < 9) { crash(hit); continue; } const p = i === 0 && fell >= 9 && fell < 12 ? add(hover(s.t), [0, 1 - smooth(9, 12, fell), 0]) : mix(hover(s.t), hit, near), v = sub(hover(s.t + 0.05), hover(s.t - 0.05)), yaw = Math.atan2(p[2] - ZC, mx - p[0]) + 0.25 * Math.sin(s.t * 0.37 + i * 2), gun = heli(G, p, yaw, s.t, i, -0.06 - 14 * (v[0] * Math.cos(yaw) - v[2] * Math.sin(yaw)));
    if (s.rake && s.rake.age < 0.12 && s.rake.n % b.army.helis === i) { const k = s.rake.age / 0.12, to = M.visor; for (let j = 0; j < 6; j++) { const v = (j + k * 2) / 7; if (v < 1) beam(mix(gun, to, v), 0.0010, mix(gun, to, Math.min(1, v + 0.09)), 0.0020, [1, 0.72, 0.30], 1, 6); } glow(gun, 0.05, pale, 1.6 * (1 - k)); light(add(to, [0.05, 0.02, 0.03]), 0.08, pale, 3 * (1 - k), 1); for (let j = 0; j < 7; j++) { const q = add(to, [0.01, (hash(s.rake.n, j) - 0.5) * 0.05, (hash(s.rake.n, j + 9) - 0.5) * 0.20]), d = [hash(s.rake.n, j + 20) * 0.9, hash(s.rake.n, j + 30) - 0.3, hash(s.rake.n, j + 40) - 0.5]; beam(q, 0.0004, add(q, d, 0.03 + 0.09 * k), 0.0014, pale, 0, 4 * (1 - k)); } }
  }
  const span = 4.2, alt = (a) => lerp(0.92, 1.28, a), sky = [0.55, 0.62, 0.75];
  for (let i = 0; i < 3; i++) { const on = s.unit.jets[i]; if (on < 0.02) continue; const x = cam + 2.3 - ((s.t * 0.95 + (i * span) / 3) % span), z = -0.75 - 0.42 * i, lift = 0.7 * (1 - on), tail = jet(G, [x, alt(s.alt) + lift, z], s.nose, 0.15 + 0.75 * s.bank); glow(tail, 0.05 + 0.07 * s.bank, hot, 1.6 + 1.6 * s.bank); beam(tail, 0.0065, add(tail, [0.05 + 0.13 * s.bank, 0, 0]), 0.001, [1, 0.6, 0.25], 3.5, 0); let was = tail; for (let j = 0; j < 31; j++) { const now = [tail[0] + 0.02 + (j + 1) * 0.040, alt(s.trail[j]) + lift, z]; beam(was, 0.003 + 0.0005 * j, now, 0.0035 + 0.0005 * j, sky, 0.34 * (1 - j / 31), 0.34 * (1 - (j + 1) / 31)); was = now; } }
  for (const m of s.shells) { const from = muzzle(m.tank), v = 1 - m.tau / FLY, arc = (q) => add(mix(from, chest, q), [0, 0.07 * Math.sin(Math.PI * Math.min(1, q)), 0]), a = m.tau < 0 ? 1 + m.tau / OVER : 1, p = arc(v); if (v < 0.25) { const k = 1 - v / 0.25; glow(from, 0.10, pale, 2.2 * k); light(add(from, [-0.03, 0.03, 0.03]), 0.12, pale, 6 * k, 2); puff(add(from, [-0.03 * v, 0.01, 0]), 0.03 + 0.10 * v, [0.25, 0.24, 0.22], 0.6 * k, { seed: m.tank }); } let was = arc(Math.max(0, v - 0.34)); for (let j = 1; j <= 4; j++) { const q = arc(Math.max(0, v - 0.34 * (1 - j / 4))); beam(was, 0.0010 * j, q, 0.0010 * (j + 1), [1, 0.6, 0.25], a * (j - 1) * 0.6, a * j * 0.6); was = q; } glow(p, 0.05, pale, 2.6 * a); G.orb(p, 0.0055, pale, { mat: 2, glow: 12 * a }); light(p, 0.05, [1, 0.6, 0.25], 2 * a, 1); }
  if (s.burst && s.burst.age < 0.75) {
    const a = s.burst.age, k = Math.exp(-a * 7), at_ = add(chest, [0.03, 0, 0.05]), h = (n) => hash(Math.round((s.t - a) * 60), n) - 0.5;
    if (s.burst.instant && a < 0.1) { const from = muzzle(s.burst.tank); glow(from, 0.12, pale, 2.5 * (1 - a / 0.1)); beam(from, 0.001, at_, 0.003, pale, 2 * (1 - a / 0.1), 5 * (1 - a / 0.1)); }
    light(add(at_, [0.06, 0.03, 0.06]), 0.22, [1, 0.62, 0.28], 9 * k, 5); glow(at_, 0.10 + 0.5 * a, pale, 2.4 * k); glow(at_, 0.30, hot, 0.8 * k);
    for (let i = 0; i < 11; i++) { const d = unit([0.25 + h(i), h(i + 20) + 0.15, h(i + 40) + 0.2]), out = 0.17 * (1 - Math.exp(-a * 9)) * (0.5 + h(i + 60) + 0.4), p = add(at_, d, out); if (a < 0.24) glow(p, 0.05 + 0.10 * a, mix(pale, hot, clamp(a * 7)), 1.5 * (1 - a / 0.24)); puff(add(p, [0, 0.15 * a, 0]), 0.03 + 0.11 * a ** 0.6, [0.075, 0.065, 0.06], 0.9 * smooth(0.03, 0.14, a) * (1 - a / 0.75) ** 1.2, { seed: 0.5 + h(i + 80) }); }
    if (a < 0.5) for (let i = 0; i < 26; i++) { const d = unit([0.2 + h(i + 100), h(i + 130) + 0.1, h(i + 160) + 0.15]), v = 0.9 * (0.5 + h(i + 190) + 0.3), pt = (q) => add(add(at_, d, v * q), [0, -0.8 * q * q, 0]); beam(pt(Math.max(0, a - 0.05)), 0.0005, pt(a), 0.0020, [1, 0.62, 0.25], 0, 6 * (1 - a / 0.5) ** 2); }
  }
  // the searchlights: a fan of rays each, every one stopped where it meets the shell (as an ellipsoid), which is what the shader shades by too
  const bulk = P(0, rise + 0.03, 0), meets = (o, d) => { const e = sub(o, bulk).map((x, i) => x / BULK[i]), g = d.map((x, i) => x / BULK[i]), A = dot(g, g), B = dot(e, g), D = B * B - A * (dot(e, e) - 1); return D > 0 && B < 0 ? (-B - Math.sqrt(D)) / A : Infinity; };
  const spots = new Float32Array(8), spotD = new Float32Array(8), white = [1, 0.96, 0.86];
  [-0.86, -0.50].forEach((off, i) => { const p = s.unit.lights[i]; if (p < 0.02) return; const k = (s.beam - 0.5) * (1 - s.calm) * (i ? -1 : 1), to = s.calm > 0.5 ? M.visor : P(0.36 * k, rise - 0.10 + 0.40 * Math.abs(k), 0.1), [o, d] = truck(G, [cam + off - 1.6 * (1 - p), 0, i ? 0.20 : 0.80], 0, to), far = len(sub(to, o)) + 1.1; spots.set([...o, p], i * 4); spotD.set([...d, Math.cos(0.135)], i * 4); glow(o, 0.055, white, 1.3 * p, 0.05); const u = unit(cross(d, [0, 1, 0])), v = cross(u, d); for (let j = 0; j < 13; j++) { const r = j ? (j < 5 ? 0.045 : 0.095) : 0, w = j * TAU / (j < 5 ? 4 : 8), e = unit(add(add(d, u, r * Math.cos(w)), v, r * Math.sin(w))), L = Math.min(far, meets(o, e) + 0.03), k = (j < 5 ? 0.036 : 0.022) * p; beam(o, 0.018, add(o, e, L), 0.018 + 0.045 * L, white, k, k * (1 - L / far)); } });

  const nearer = (a, q) => (a[0] - q[0]) ** 2 + (a[1] - q[1]) ** 2 + (a[2] - q[2]) ** 2; puffs.sort((a, q) => nearer(q, eye) - nearer(a, eye)); lights.sort((a, q) => q.w - a.w).splice(LIGHTS);
  const F = (a) => new Float32Array(a), lamps = new Float32Array(LIGHTS * 4), lampC = new Float32Array(LIGHTS * 4); lights.forEach((l, i) => { lamps.set([...l.p, l.reach], i * 4); lampC.set([...l.col, 0], i * 4); });
  const night = rgb(pal.hue, 0.45, 0.30 * lum), cool = mix([0.62, 0.72, 1], night, 0.25), dark = 1 - 0.5 * gone;
  if (fell >= 0 && fell < 0.9) ring = [X, 0.5, 0.05 + 2.2 * fell, (1 - fell / 0.9) ** 2];
  return {
    t: s.t, eye, right, up, fwd, foc, about: [cam + 0.1, 0.1, 0.1], moon: MOON, moonC: times(cool, 1.25 * dark), amb: times(mix(night, cool, 0.35), 0.15 * dark), glowC: times(hot, (0.10 + 0.30 * fire) * dark), low: mix(times(night, 0.10), times(hot, 0.085), 0.25 + 0.6 * fire), fog: 0.24, vein: s.roar,
    solids: G.lists, houses: F(houses), puffs: F(puffs.flat()), lines: F(lines), lamps, lampC, lampN: lights.length, spots, spotD, mark, bulk, bulkR: BULK, spotC: times(white, 2.3), prints, ring, shake: s.shake, expo: 1.55,
  };
}

const quality = createQuality('kaiju', { low: { lines: 480, mirror: false }, medium: { lines: 720, mirror: true }, high: { lines: 1080, mirror: true }, ultra: { lines: 2160, mirror: true } }, 'high');
let G; // undefined: not asked for yet; null: there is no WebGL2 here
const renderer = () => { if (G === undefined || G?.lost) { try { G = createGL(); } catch (e) { console.error(e.message); G = null; } } return G; };

export default {
  name: 'kaiju-spatial',
  quality, // the page shows a pick for a world that has one
  async prepare() { quality.pin(); renderer(); }, // an export is drawn at the best there is, whatever the page plays at
  release() { quality.unpin(); },
  init(score, rng, size) {
    const s = flat.init(score, rng, size), loud = s.blocks.reduce((best, b, i) => (i && (best < 0 || b.e > s.blocks[best].e) ? i : best), -1);
    return { ...s, rubble: [], tower: loud > 0 && s.blocks[loud].at / s.cps > LEAN + 1 ? { at: s.blocks[loud].at, x: mxOf(s, s.blocks[loud].at) - 0.02 } : null }; // the tower comes down as the loudest section starts
  }, // rubble: the blocks of wall that have come to rest on the road
  step(s, dt, events, clock) {
    const flying = s.chunks, from = s.from;
    flat.step(s, dt, events, clock);
    const cam = camOf(s, s.cyc);
    if (s.from !== from) s.rubble = []; // a cold start, or the song come round
    else { const still = new Set(s.chunks); for (const p of flying) if (!still.has(p) && p.y >= GY) { const d = hash(Math.round(p.w * 9973), Math.round((p.va ?? 0) * 7919)); s.rubble.push({ x: p.x, y: 0.012 + 0.02 * d * d, z: over(p.near, -DEEP * (1 - d) * 0.9 + 0.02 + Math.max(0, p.age) * (0.12 + 0.75 * d)), w: p.w, h: p.h, a: Math.round(p.a / Math.PI) * Math.PI + 0.3 * (d - 0.5), d, hue: p.hue, sat: p.sat, tone: p.tone }); } }
    s.rubble = s.rubble.filter((p) => p.x > cam - 2.4).slice(-RUBBLE);
    for (const list of [s.chunks, s.bits, s.puffs]) for (const p of list) p.near ??= sideAt(s, p.x); // which side of the street it came off
    for (const q of s.wrecks) q.z ??= tankZ(clamp(Math.round((q.x - cam - 0.3) / 0.15), 0, 3)); // which of the column it was
  },
  draw(s, ctx, w, h) {
    const g = renderer(); if (!g) { flat.draw(s, ctx, w, h); return; }
    const q = quality.frame(h, globalThis.performance?.now() ?? 0), gh = q.lines, gw = Math.max(2, Math.round((w * gh) / h));
    g.render(viewOf(s), gw, gh, q.mirror);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(g.canvas, 0, 0, w, h);
  },
};
