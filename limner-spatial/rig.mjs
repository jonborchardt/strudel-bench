// Where the joints are: read from the build alone, so the sculptor and the pose agree on them.
export const BONES = ['world', 'pelvis', 'chest', 'neck', 'head', ...['L', 'R'].flatMap((q) => ['eye', 'lidU', 'lidD', 'brow', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot'].map((n) => n + q)), 'prop', 'spine', 'clavL', 'clavR']; // new ones go last: hosts read some by their place
export const side = (s) => (s < 0 ? 'L' : 'R'), along = (P, d, l) => [P[0] + d[0] * l, P[1] + d[1] * l, P[2] + d[2] * l];
/** The arms are sculpted held out from the body at this angle, so a sleeve and a flank never touch in the mould. */
export const ARM = (s) => [s * 0.643, -0.766, 0];
const { min, max } = Math;
/** What a heel comes to: nothing without a shoe. */
export const heelOf = (o) => (o.shoe === 'bare' ? 0 : o.heel), soleOf = (o) => (o.shoe === 'bare' ? 0 : o.sole);
/** The hand that holds, -1 or 1: the one asked for, or the other if that one is not there; 0 for nothing held, or nothing to hold it with. */
export const handOf = (p) => { const { style } = p.prop, has = (s) => p.limbs['arm' + side(s)] === 'whole', s = style === 'flower' || p.prop.hand !== 'left' ? 1 : -1; return style === 'none' ? 0 : style === 'orb' ? (has(1) && has(-1) ? s : 0) : has(s) ? s : style !== 'flower' && has(-s) ? -s : 0; };
/** The same if it has to close round the thing: a fist. */
export const gripOf = (p) => (/^(staff|cane|crutch|bag)$/.test(p.prop.style) ? handOf(p) : 0);
/** The two edges of a pair of lids: how far each is above (upper) or above (lower) a plain half shell's own edge, at u from the inner corner (-1) to the outer (1), in the ball's radius. Null: plain half shells. */
export function lidsOf(e) {
  if (e.wide === 1 && !e.almond && !e.peak && !e.inner && !e.outer && !e.lower) return null;
  const { sqrt, abs } = Math, W = max(1, e.wide), a = e.almond, end = min(1, e.wide) * (1 - 0.05 * a), arc = (u) => sqrt(max(0, 1 - u * u)), up = 0.4, down = 0.52; // where the edges of the half shells stand in a face at rest
  const bow = (u) => { const v = abs(u) / end; return v >= 1 ? 0 : (1 - a) * arc(v) + a * (1 - v * v) * (1 + 0.2 * v * v); }, past = (u) => (end < 1 ? 1.1 * max(0, abs(u) - end) : 0) /* shut for good outside its corners */, corner = (u) => 0.26 * (u < 0 ? e.inner : e.outer) * u * u; // round, or two curves that meet in a point
  return { end: end < 1 ? end : 0.985, upper: (u) => corner(u) + up * (bow(u) / W - arc(u)) + 0.3 * e.peak * u * (1 - u * u) - past(u), lower: (u) => corner(u) - down * (bow(u) / W - arc(u)) - 0.24 * e.lower * (1 - u * u) + past(u) };
}
export function rigOf(p) {
  const b = p.build, u = p.uneven, lift = 0.84 * heelOf(p.outfit) + soleOf(p.outfit), hipY = 84 * b.legs + 9 * (b.feet - 1) * 0.5 + lift, shoulderY = hipY + 49 * b.trunk, K = b.head, ankle = 9 * Math.min(1, b.feet) + lift, HD = [0, shoulderY + b.neck + 19 * K * Math.max(0.9, p.head.jawLength), b.headForward + 7 * b.stoop], kneeY = ankle + (hipY - ankle) * 0.493;
  const S = (s) => [s * (b.shoulders - 1.2 * b.rolled), shoulderY - (b.slope > 0 ? 3.8 : 2.6) * b.slope + s * u.shoulder / 2, -1 + 5 * b.rolled], UA = 26 * b.arms, FA = 24 * b.arms, armK = (s) => 1 + s * u.arm, E = (s) => along(S(s), ARM(s), UA * armK(s)), EX = 6.4 * p.eyes.spacing, my0 = -12.9 * p.head.jawLength, my = Math.min(my0, Math.max(my0 - 2.2, -0.7 - 5.4 * p.nose.length - 3.4 * p.nose.tip * (1 - p.nose.point) - 1.6 * p.nose.point + 0.8 * min(0, p.nose.angle))); // a nose that hangs over the mouth moves it down a little
  const sq = p.head.boxy ? 0.7 : 0, jaw = (11.7 + sq) * p.head.jaw, chinW = (7.6 + 2.2 * (sq ? 1 : 0)) * p.head.jaw * (0.55 + 0.45 * p.head.chin), mouthW = chinW + (jaw - chinW) * 0.76; // half the jaw, the chin and what is between them, which face.mjs is built on
  const s = gripOf(p), w = s && along(E(s), ARM(s), FA * armK(s)), l = 10.8 * b.hands, n = 3.7 * b.hands;
  const gone = [-1, 1].map((q) => p.limbs['leg' + side(q)] === 'none');
  return { gone, /* legs that are not there */ lone: gone[0] === gone[1] ? 0 : gone[0] ? 1 : -1, /* the one that is, if there is one */ holds: handOf(p), grip: s ? { s, at: [w[0] + s * (0.643 * l - 0.766 * n), w[1] - 0.766 * l - 0.643 * n, w[2]], upright: /^(staff|cane)$/.test(p.prop.style), stands: p.prop.style !== 'bag', tilt: /^(staff|cane)$/.test(p.prop.style) ? 0.3 * p.prop.tilt : 0 } : null, /* the middle of the fist */ scale: b.scale, stoop: b.stoop, K, HD, hipY, shoulderY, T: shoulderY - hipY, UA, FA, armK, shoulder: S, clav: (s) => [s * 0.15 * b.shoulders, shoulderY - 1, 1], /* where a collarbone meets the breastbone */ feet: b.feet, elbow: E, wrist: (s) => along(E(s), ARM(s), FA * armK(s)), hip: (s) => [s * b.stride, hipY, 0], knee: (s) => [s * (b.stride + 0.5), kneeY, 1], ankle: (s) => [s * (b.stride + 1), ankle, -1],
    lidded: (s) => p.eyes.lidded * (1 + 0.4 * s * u.lid), mouthTilt: 0.283 * u.mouth / p.mouth.width, lidTilt: p.eyes.tilt, jawW: jaw, chinW, mouthW, mouthR: Math.min(4.6 * p.mouth.width, 0.68 * mouthW), /* half the mouth: no wider than the front of its face */ eye: (s) => [s * EX, 0.9 * s * u.eye, 11.6 - 1.2 * p.eyes.depth], EX, ER: 2.75 * p.eyes.size * max(1, p.eyes.wide), lids: lidsOf(p.eyes), my, noseEnd: -5.4 * p.nose.length - 1 - 3.4 * p.nose.tip * (1 - p.nose.point) + 0.8 * min(0, p.nose.angle), // in the head's own coordinates: the eyes' line is 0
    clear: [Math.max(b.waist * (1 + 0.05 * b.sides), b.chest * (1 + 0.1 * b.lats) * 0.9) + 0.75 * b.armR, b.hips + 0.35 * b.armR], // how far out an elbow and a wrist hang so as not to be inside the body
    pad: ({ puffer: 5, hoodie: 3, overcoat: 2.5, jacket: 2, gown: 1, robe: 1 }[p.outfit.style] ?? 0) + 2.5 * p.outfit.loose, /* how thick the cloth is that an arm is laid across */
    height: (HD[1] + 21.5 * p.head.height * K) * b.scale, /* in the room; everything else here is as it was sculpted, before `scale` */ pelvisY: hipY + 4, spineY: hipY + 16 * b.trunk, neckY: shoulderY + b.neck * 0.45, headY: HD[1] - 17 * K,
    inHead: (q) => [q[0] * K + HD[0], q[1] * K + HD[1], q[2] * K + HD[2]] };
}
