// What a person comes to, in centimetres and radians, read off the solids and not off the settings: two settings that work
// against each other, or one that does nothing, show here. A tape measure, so it knows where to look (the joints) and no more.
import { partsOf } from './sculpt.mjs';
import { personOf } from './person.mjs';
import { ARM } from './rig.mjs';
import { poseOf } from './pose.mjs';
import { frontOf, sideOf } from './solids.mjs';
const { max, min, abs, atan2, sqrt } = Math, range = (a, b, d) => Array.from({ length: Math.floor((b - a) / d) + 1 }, (_, i) => a + i * d);
/** From a point inside a solid along d, how far to its surface. */
const exit = (f, p, d, most = 60) => { let t = 0; for (let i = 0; i < 300 && t < most; i++) { const v = f(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t); if (v > -0.01) break; t += max(0.04, min(-v * 0.6, 1)); } return t; };
const GARMENT = /^(main|coat|gown|tunic|kilt)$/;

export function measure(settings, pose = null) {
  const person = personOf(settings), { rig, parts } = partsOf(person), { K, HD, my, hipY, shoulderY: SY, T } = rig, part = (n) => parts.find((q) => q.name === n), Y = (v) => hipY + (v - 84) * T / 49;
  // ---- the head, in its own coordinates, then scaled
  const skin = part('skin').f, f = (x, y, z) => skin(HD[0] + x * K, HD[1] + y * K, HD[2] + z * K) / K, zAt = (y, x = 0) => frontOf(f, x, y), wide = (ys, z) => max(...ys.map((y) => sideOf(f, y, z) + sideOf((a, b, c) => f(-a, b, c), y, z)));
  const top = (() => { let y = 45; while (y > 0 && f(0, y, -2.5) > 0.02) y -= max(0.02, f(0, y, -2.5) * 0.7); return y; })();
  // the nose: the furthest point between the eyes and the mouth, wherever a bend has put it
  let tip = [0, 0, -99]; for (const y of range(my + 0.6, -0.4, 0.3)) for (const x of [-2, -1, 0, 1, 2]) { const z = zAt(y, x); if (z > tip[2]) tip = [x, y, z]; }
  const [tx, ty, tz] = tip, rootZ = min(...range(0, 3, 0.5).map((y) => zAt(y))), across = (y, z) => exit(f, [tx, y, z], [1, 0, 0]) + exit(f, [tx, y, z], [-1, 0, 0]), under = (z) => ty - exit(f, [tx, ty, z], [0, -1, 0], 6), u1 = tz - 1, u2 = min(zAt(my + 2) + 0.7, tz - 2);
  const chord = (y) => rootZ + (tz - rootZ) * (2 - y) / (2 - ty), noseCurve = range(ty * 0.75, 1, 0.3).map((y) => zAt(y, tx * (2 - y) / (2 - ty)) - chord(y)).reduce((a, v) => (abs(v) > abs(a) ? v : a), 0);
  // the chin: the profile's furthest point under the mouth, and where it has fallen four back from that
  const chins = range(my - 14, my - 2.5, 0.25).map((y) => [y, zAt(y)]), [chinY, chinZ] = chins.reduce((a, b) => (b[1] > a[1] ? b : a)), below = chins.filter(([y, z]) => y < chinY && z < chinZ - 4), chinLow = below.length ? below.at(-1)[0] : chins[0][0];
  // the cheek, looked at from half to the side: a hollow is where the surface falls inside the line from the bone to the jaw
  const slant = (y) => { const c = Math.SQRT1_2, r = frontOf((x, _, z) => f(z * c + x * c, y, z * c - x * c), 0, 0); return r; }, bone = range(-8, 0, 0.5).map((y) => [y, slant(y)]).reduce((a, b) => (b[1] > a[1] ? b : a)), jaw = range(chinLow + 1, my, 0.5).map((y) => [y, slant(y)]).reduce((a, b) => (b[1] > a[1] ? b : a)), cheekHollow = max(...range(jaw[0], bone[0], 0.4).map((y) => jaw[1] + (bone[1] - jaw[1]) * (y - jaw[0]) / (bone[0] - jaw[0] || 1) - slant(y)));
  const eye = part('eyeR').at, eyeL = part('eyeL').at, ex = (eye[0] - HD[0]) / K, brow = max(...range(3, 6.5, 0.5).map((y) => zAt(y, ex))), earX = sideOf(f, -1.8, -2.5) - 1.2, high = range(8, top * 0.8, 1).at(-1);
  const head = { faceWidth: wide(range(3, 12, 1), 5), faceLength: 4.4 - chinLow, cheekWidth: wide(range(-8, 0, 0.5), 8.4), jawWidth: wide(range(chinLow + 3, my + 1, 1), 3), chinWidth: wide([chinY], chinZ - 3), chinOut: chinZ, bridgeWidth: exit(f, [0, -0.4, 14.2], [1, 0, 0]) + exit(f, [0, -0.4, 14.2], [-1, 0, 0]), noseRoot: rootZ, noseLength: 2.5 - ty, noseOut: tz - rootZ, noseWidth: max(...[0.6, 1.6].map((d) => across(ty - d, max(rootZ + 1.2, tz - 5)))), tipWidth: across(ty, tz - 0.9), noseCurve, headDepth: zAt(8) + frontOf((x, y, z) => f(x, y, -z), 0, 8), cheekHeight: bone[0], cheekFull: slant(-7.5), jowl: wide([my - 3.5], 6), eyeDepth: brow - (eye[2] - HD[2] + eye[3]) / K, earSize: exit(f, [earX, -1.8, -2.5], [0, 1, 0]) + exit(f, [earX, -1.8, -2.5], [0, -1, 0]), cheekHollow };
  for (const k of Object.keys(head)) head[k] *= K;
  Object.assign(head, { tipAngle: atan2(under(u1) - under(u2), u1 - u2), crownShare: wide([top * 0.7], -2) / wide([3], -2), foreheadSlope: atan2(zAt(7) - zAt(high), high - 7), eyeGap: eye[0] - eyeL[0], eyeSize: eye[3] * 2 });
  // ---- the body as it is under the clothes
  const lost = ['legL', 'legR', 'armL', 'armR'].some((k) => person.limbs[k] !== 'whole'), plain = { bottom: 'trousers', leg: 1, wide: 0, flare: 0 } /* a skirt or wide legs are not hips */, bare = !lost && parts.some((q) => q.name === 'skintorso') && Object.entries(plain).every(([k, v]) => person.outfit[k] === v) ? parts : partsOf({ ...person, outfit: { ...person.outfit, ...plain, style: 'bare' }, limbs: { ...person.limbs, legL: 'whole', legR: 'whole', armL: 'whole', armR: 'whole' } }, 'body').parts /* a limb that is not there is measured as it was */, solid = (n) => bare.find((q) => q.name === n).f, torso = solid('skintorso'), hipsF = solid('trousers'), out = (g, y) => exit(g, [0, y, 0], [1, 0, 0]) + exit(g, [0, y, 0], [-1, 0, 0]);
  const S = [-1, 1].map((s) => rig.shoulder(s)), half = [-1, 1].map((s, i) => max(...range(0, 13, 1).map((t) => { const d = ARM(s), p = [S[i][0] + d[0] * t, S[i][1] + d[1] * t, S[i][2]]; return exit(torso, p, [s * 0.766, 0.643, 0]); }))), hand = solid(`hand${'R'}`), W = rig.wrist(1), D = ARM(1), palm = [W[0] + D[0] * 6, W[1] + D[1] * 6, W[2]];
  const girth = (u) => { const t = u < 1 ? u * rig.UA : rig.UA + (u - 1) * rig.FA, p = [S[1][0] + D[0] * t, S[1][1] + D[1] * t, S[1][2]]; return exit(torso, p, [0, 0, 1], 20) + exit(torso, p, [0, 0, -1], 20); }, kn = rig.knee(1), an = rig.ankle(1), calfAt = [0, 1, 2].map((i) => kn[i] + (an[i] - kn[i]) * 0.32), calf = exit(hipsF, calfAt, [0, 0, 1], 20) + exit(hipsF, calfAt, [0, 0, -1], 20);
  let reach = 40 * person.build.hands; while (reach > 0 && !range(-3, 3, 0.75).some((z) => range(-1, 6, 0.75).some((n) => hand(W[0] + D[0] * reach - 0.766 * n * person.build.hands, W[1] + D[1] * reach - 0.643 * n * person.build.hands, z * person.build.hands) < 0))) reach -= 0.3;
  const outer = parts.filter((q) => GARMENT.test(q.name)), hem = outer.length ? min(...outer.map((q) => { const X = person.build.hips + 4, xs = range(-X, X, 2), zs = range(q.bounds[2], q.bounds[5], 1.2); for (let y = q.bounds[1]; y < SY; y += 0.7) if (xs.some((x) => zs.some((z) => q.f(x, y, z) < 0))) return y; return SY; })) : null;
  let height = HD[1] + top * K; if (pose) { const m = poseOf(rig, pose).slice(64), p = [HD[0], height, HD[2] - 2.5 * K]; height = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]; } else height *= person.build.scale;
  const all = { height, shoulderWidth: S[1][0] - S[0][0] + half[0] + half[1], chestWidth: out(torso, Y(116)), waistWidth: min(...range(98, 108, 1).map((v) => out(torso, Y(v)))), hipWidth: max(...range(82, 88, 1).map((v) => out(hipsF, Y(v)))), chestOut: max(...[118, 121].map((v) => frontOf(torso, person.build.chest * 0.42, Y(v)))), seatOut: max(...[0, 0.4].map((u) => frontOf((x, y, z) => hipsF(x, y, -z), u * person.build.hips, Y(85)))), armWidth: girth(0.55), forearmWidth: girth(1.25), calfWidth: calf, bellyDepth: max(...range(96, 108, 2).map((v) => frontOf(torso, 0, Y(v)) + frontOf((x, y, z) => torso(x, y, -z), 0, Y(v)))),
    armReach: sqrt((W[0] - S[1][0]) ** 2 + (W[1] - S[1][1]) ** 2 + (W[2] - S[1][2]) ** 2) + reach, headShare: (top - chinLow) * K * person.build.scale / height, ...head, hem: hem ?? 0, parts: [...new Set(parts.map((q) => q.name))] }, G = person.build.scale; if (G !== 1) for (const k of Object.keys(all)) if (typeof all[k] === 'number' && !/Angle|Slope|Share|^height$/.test(k)) all[k] *= G; return all;
}
/** How much two people of a hundred differ in each, so that a millimetre of eyelid can be weighed against a centimetre of jaw. Fixed, or a distance would mean something else each time. */
const SPREAD = { faceWidth: 1.7, faceLength: 1.1, cheekWidth: 1.7, jawWidth: 2.1, chinWidth: 2.3, chinOut: 0.9, foreheadSlope: 0.043, cheekHollow: 0.25, noseLength: 0.69, noseOut: 0.61, noseWidth: 1.8, tipWidth: 0.76, tipAngle: 0.18, noseCurve: 0.3, eyeGap: 0.55, eyeSize: 0.29, eyeDepth: 0.81, earSize: 3 };
export const FACE = Object.keys(SPREAD);
/** Two results of `measure`: 0 the same face, about 1 two strangers. */
export const faceDistance = (a, b) => sqrt(FACE.reduce((s, k) => s + ((a[k] - b[k]) / SPREAD[k]) ** 2, 0) / FACE.length);
