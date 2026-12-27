// monolith's creatures: six apes that find the slab. This file is their behaviour and their skeletons, as numbers;
// the shader (APES_GLSL, compiled into the 'dawn' scene) clothes the joints in capsules and fur.
// Nothing here follows the drums. Each ape has a part to play over the whole section (g = 0..1 through it): where
// it stands by bearing and distance from the slab, how upright it is, where it looks. Its feet come from the
// distance it has walked, so they do not slide, and its hands and knees from two-bone IK. posesOf is a pure
// function of the seed and the song's position, so a seek finds every ape where a play would have left it.
//   one      notices it first, stands, comes on in stops and starts, reaches, hesitates, touches it
//   two      follow its gaze, come to a few lengths off and look up the face of it
//   three    comes close, takes fright, runs back, returns
//   four     circles it
//   five     stays back by the rocks, sits, watches the others
// Not built: feet that find uneven ground (the basin round the slab is level), dust, breath, prints.
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x)), smooth = (u) => u * u * (3 - 2 * u);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
const rnd = (seed, i, j) => { let h = Math.imul((seed | 0) ^ (i * 374761393) ^ (j * 668265263), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

// each role: keys of [g, distance from the slab, bearing (radians off the group's own), upright 0..1, looking up 0..1]
const ROLES = [
  [[0, 44, 0, 0, 0], [.06, 44, 0, 1, 0], [.2, 30, .05, .3, 0], [.28, 30, .05, 1, .3], [.45, 16, -.05, .4, .3], [.55, 15, -.05, 1, .6], [.72, 5, 0, .7, .8], [.8, 2.5, 0, 1, .5], [1, 2.1, 0, 1, .3]],
  [[0, 47, .22, 0, 0], [.1, 46, .22, .8, 0], [.3, 36, .2, .2, 0], [.55, 20, .28, .5, .4], [.75, 10, .3, 1, 1], [1, 9, .32, 1, 1]],
  [[0, 49, -.2, 0, 0], [.14, 48, -.2, .7, 0], [.4, 30, -.25, .2, .2], [.65, 13, -.35, .6, .7], [.85, 9, -.4, 1, 1], [1, 8.5, -.4, .9, 1]],
  [[0, 45, .42, 0, 0], [.2, 40, .4, .5, 0], [.42, 9, .5, .3, .5], [.47, 7, .5, .9, .8], [.56, 24, .62, 0, 0], [.62, 25, .62, .8, .2], [.85, 13, .55, .4, .5], [1, 11, .55, 1, .9]],
  [[0, 52, -.45, 0, 0], [.25, 34, -.5, .2, 0], [.4, 13, -.7, .2, .3], [.6, 12, -2.1, .15, .3], [.8, 12, -3.6, .2, .4], [.9, 11, -4.1, .8, .8], [1, 10.5, -4.1, 1, 1]],
  [[0, 50, .7, 0, 0], [.3, 42, .72, .1, 0], [.4, 40, .72, .55, .2], [1, 39.5, .72, .55, .3]],
];
const keyAt = (keys, g) => {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= g) i++;
  const a = keys[i], b = keys[i + 1], u = smooth(clamp((g - a[0]) / (b[0] - a[0])));
  return [lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u), lerp(a[4], b[4], u)];
};
const placeOf = (keys, g, base) => { const [r, b] = keyAt(keys, g); return [Math.sin(base + b) * r, 0, Math.cos(base + b) * r]; };
/** The joint two bones out from `a` toward `b`, bent toward `hint`. */
const ik = (a, b, l1, l2, hint) => {
  const v = sub(b, a), d = Math.min(len(v), l1 + l2 - 1e-3), dir = norm(v), along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const perp = norm(sub(hint, mul(dir, dot(hint, dir))));
  return add(add(a, mul(dir, along)), mul(perp, h));
};

export const APES = 6, JOINTS = 12;
/**
 * Every ape's joints at progress g through the section, `t` seconds into the song (breath, idle weight), as
 * APES x JOINTS vec4s: hip (w: size), chest (w: coat tone), head (w: heading), gaze, then elbow, hand left and right,
 * knee, foot left and right. `base` is the bearing the group comes from; `slab` is the face they come to (z of it).
 */
export function posesOf(seed, g, t, base = 0) {
  const out = new Float32Array(APES * JOINTS * 4);
  for (let i = 0; i < APES; i++) {
    const keys = ROLES[i], sc = lerp(.78, 1.12, rnd(seed, i, 1)) * (i === 5 ? .7 : 1); // five is a young one
    const [, , up, lookUp] = keyAt(keys, g), pos = placeOf(keys, g, base), ahead = placeOf(keys, Math.min(1, g + .004), base), behind = placeOf(keys, Math.max(0, g - .004), base);
    const vel = sub(ahead, behind), speed = len(vel) / .008, moving = clamp(speed / 25); // distance per unit of g
    const toSlab = norm([-pos[0], 0, -pos[2]]), face = norm(add(mul(norm(vel), moving), mul(toSlab, 1 - moving + .001)));
    const fwd = [face[0], 0, face[2]], side = [fwd[2], 0, -fwd[0]], U = [0, 1, 0];
    // how far it has walked, for the gait: the keys' own legs, straight
    let walked = 0; for (let k = 0; k < keys.length - 1 && keys[k][0] < g; k++) { const a = placeOf(keys, keys[k][0], base), b = placeOf(keys, Math.min(g, keys[k + 1][0]), base); walked += len(sub(b, a)); }
    const ph = walked * 2.1 / sc + i, stride = .55 * sc * moving, breath = Math.sin(t * 1.6 + i * 2.1) * .02 * sc, sway = Math.sin(t * .5 + i) * .05 * (1 - moving);
    const sit = i === 5 ? clamp((g - .32) * 12) : 0;
    const hip = add(add(pos, mul(U, (lerp(1.25, 1.45, up) - .5 * sit + Math.abs(Math.sin(ph)) * .06 * moving) * sc)), mul(side, sway * sc));
    const chest = add(add(hip, mul(fwd, lerp(1.15, .3, up) * sc)), mul(U, (lerp(.12, 1.05, up) + breath) * sc));
    const gaze = norm(add(add(mul(fwd, 1), mul(U, lerp(-.25, .1, up) + lookUp * .9)), mul(side, Math.sin(t * .3 + i * 1.7) * .25 * (1 - lookUp)))); // heads turn; not together
    const head = add(add(chest, mul(fwd, lerp(.5, .26, up) * sc)), mul(U, (lerp(.3, .5, up) + lookUp * .06) * sc));
    const put = (j, v, w = 0) => { const o = (i * JOINTS + j) * 4; out[o] = v[0]; out[o + 1] = v[1]; out[o + 2] = v[2]; out[o + 3] = w; };
    put(0, hip, sc); put(1, chest, rnd(seed, i, 2)); put(2, head, Math.atan2(fwd[0], fwd[2])); put(3, gaze);
    for (let s = 0; s < 2; s++) {
      const sg = s ? 1 : -1, cyc = ph + (s ? Math.PI : 0);
      // legs: the foot is planted for half the cycle and carried for the other half
      const hj = add(hip, mul(side, sg * .22 * sc)), lift = Math.max(0, Math.sin(cyc)) * .28 * sc * moving;
      const foot = add(add(add(pos, mul(side, sg * .3 * sc)), mul(fwd, (Math.cos(cyc) * stride - .1 * sc + .45 * sit * sc))), mul(U, lift + .09 * sc));
      const knee = ik(hj, foot, .78 * sc, .78 * sc, add(fwd, mul(U, .3)));
      // arms: on the knuckles when down on all fours, hanging to the knee when up; one reaches at the end
      const sh = add(add(chest, mul(side, sg * .42 * sc)), mul(U, .1 * sc));
      const down = add(add(add(pos, mul(fwd, lerp(1.25, .3, up) * sc + Math.cos(cyc + Math.PI) * stride)), mul(side, sg * .42 * sc)), mul(U, .1 * sc + Math.max(0, Math.sin(cyc + Math.PI)) * .22 * sc * moving));
      const hang = add(add(sh, mul(U, -1.35 * sc)), mul(fwd, .18 * sc));
      let hand = [0, 1, 2].map((a) => lerp(down[a], hang[a], smooth(up)));
      if (i === 0 && s === 1) { // the touch: out, back, out again, and on to it
        const reach = clamp((g - .78) / .08) * (1 - .8 * clamp(1 - Math.abs(g - .885) / .03)), slab = [clamp(pos[0], -1.6, 1.6), 2.3 * sc, Math.sign(pos[2] || 1) * .56];
        const want = len(sub(slab, sh)) > 1.5 * sc ? add(sh, mul(norm(sub(slab, sh)), 1.5 * sc)) : slab;
        hand = [0, 1, 2].map((a) => lerp(hand[a], want[a], smooth(reach)));
      }
      const elbow = ik(sh, hand, .78 * sc, .8 * sc, add(mul(fwd, -1), mul(side, sg * .6)));
      put(4 + s * 2, elbow); put(5 + s * 2, hand); put(8 + s * 2, knee); put(9 + s * 2, foot);
    }
  }
  return out;
}

export const APES_GLSL = `
#define APES ${APES}
uniform vec4 uA[${APES * JOINTS}];
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p-a, ba = b-a; float h = sat(dot(pa, ba)/dot(ba, ba)); return length(pa-ba*h)-r; }
float smin(float a, float b, float k){ float h = sat(.5+.5*(b-a)/k); return mix(b, a, h)-k*h*(1.-h); }
float gApe = 0., gApeT = 1e9;
float gFace = 0.; // 1 on the bare skin of a face
float apeOne(vec3 p, int o){
  float s = uA[o].w, th = uA[o+2].w;
  vec3 hip = uA[o].xyz, ch = uA[o+1].xyz, hd = uA[o+2].xyz, gz = uA[o+3].xyz, fw = vec3(sin(th), 0., cos(th)), sd = vec3(fw.z, 0., -fw.x), up = vec3(0., 1., 0.);
  vec3 sp = normalize(ch-hip), belly = mix(hip, ch, .45)-up*.07*s+fw*.05*s, hump = ch+up*.2*s-fw*.14*s; // a spine that curves: pelvis, a hanging belly, the barrel of the ribs, a hump of muscle behind the neck
  float d = length(p-hip)-.33*s;
  d = smin(d, length(p-belly)-.39*s, .22*s);
  d = smin(d, length(p-ch)-.46*s, .22*s);
  d = smin(d, sdCap(p, ch-sd*.3*s+up*.05*s, ch+sd*.3*s+up*.05*s, .27*s), .18*s); // shoulders wider than the hips
  d = smin(d, length(p-hump)-.3*s, .2*s);
  d = smin(d, sdCap(p, hump, hd-up*.05*s, .2*s), .12*s);
  // the head: a low skull, a ridge of brow, a muzzle that leads, a heavy jaw, small ears
  float head = length((p-hd-up*.06*s)*vec3(1., 1.12, 1.))-.26*s;
  head = smin(head, sdCap(p, hd+gz*.2*s+up*.07*s-sd*.13*s, hd+gz*.2*s+up*.07*s+sd*.13*s, .075*s), .05*s);
  float face = smin(length(p-hd-gz*.27*s+up*.05*s)-.15*s, length(p-hd-gz*.2*s+up*.16*s)-.13*s, .07*s);
  head = smin(head, face, .06*s);
  head = smin(head, length(vec3(abs(dot(p-hd, sd))-.26*s, dot(p-hd, up)-.04*s, dot(p-hd, fw)))-.065*s, .03*s);
  gFace = step(face, head+.02*s)*step(head, d);
  d = smin(d, head, .08*s);
  for(int j = ZERO; j < 2; j++){
    float sg = j == 0 ? -1. : 1.; int q = o+4+j*2;
    vec3 sh = ch+sd*sg*.42*s+up*.1*s, hj = hip+sd*sg*.2*s-up*.05*s, el = uA[q].xyz, ha = uA[q+1].xyz, kn = uA[q+4].xyz, ft = uA[q+5].xyz;
    d = smin(d, length(p-sh)-.21*s, .14*s); // the cap of the shoulder
    d = smin(d, sdCap(p, sh, el, .15*s), .1*s);
    d = smin(d, sdCap(p, el, ha, .115*s), .06*s); // long forearms
    d = smin(d, sdCap(p, ha, ha+normalize(ha-el)*.2*s, .095*s), .05*s); // the hand, a long fist
    d = smin(d, length(p-hj+fw*.12*s)-.26*s, .16*s); // haunch
    d = smin(d, sdCap(p, hj, kn, .19*s), .12*s);
    d = smin(d, sdCap(p, kn, ft, .12*s), .06*s);
    d = smin(d, sdCap(p, ft-up*.03*s, ft+fw*.34*s-up*.06*s, .085*s), .05*s); // a flat foot
  }
  return d;
}
float apeMap(vec3 p){
  float d = 1e9;
  for(int i = ZERO; i < APES; i++){
    int o = i*${JOINTS}; float s = uA[o].w; if(s <= 0.) continue;
    float db = length(p-uA[o].xyz-vec3(0., .2*s, 0.))-2.7*s;
    if(db > .7) d = min(d, db); else { float a = apeOne(p, o); if(a < d){ d = a; gApe = float(i); } }
  }
  return d-(.022*tn3(p*13.)+.016*tn3(p*vec3(52., 17., 52.)))*(1.-gFace); // a coat, not a skin: tufts, then strands that hang
}
float apeT(vec3 ro, vec3 rd, float tmax){
  float t = 0.;
  int N = 56+int(uQual)*16;
  for(int i = ZERO; i < N; i++){
    float d = apeMap(ro+rd*t);
    if(d < .003+.0006*t) return t;
    t += d*.8;
    if(t > tmax || t > 400.) break;
  }
  return 1e9;
}
float apeShadow(vec3 p, vec3 l){
  float s = 1., t = .08;
  for(int i = ZERO; i < 22; i++){ float d = apeMap(p+l*t); s = min(s, 10.*d/t); t += clamp(d, .05, 2.); if(s < .03 || t > 30.) break; }
  return sat(s);
}
vec3 apeShade(vec3 ro, vec3 rd, float t){
  vec3 p = ro+rd*t, n = vec3(0);
  for(int i = ZERO; i < 4; i++){ vec3 o = i == 0 ? vec3(1, -1, -1) : i == 1 ? vec3(-1, -1, 1) : i == 2 ? vec3(-1, 1, -1) : vec3(1, 1, 1); n += o*apeMap(p+o*.004); }
  n = normalize(n);
  apeMap(p); float bare = gFace;
  float tone = uA[int(gApe)*${JOINTS}+1].w, fur = tn3(p*vec3(34., 9., 34.))*.6+tn3(p*vec3(90., 20., 90.))*.4;
  vec3 al = mix(mix(vec3(.008, .006, .005), vec3(.045, .028, .016), tone)*(.5+fur), vec3(.02, .014, .012), bare); // the face is bare, darker, smooth
  float nl = sat((dot(n, uSun)+.25)/1.25), sh = monoShadow(p, uSun, .005);
  float rim = pow(1.-max(dot(n, -rd), 0.), 2.5)*sat(dot(rd, uSun)+.45); // low sun through the coat's edge
  vec3 T = normalize(cross(n, cross(vec3(0., -1., 0.), n))), hv = normalize(uSun-rd); // hair lies downward: its sheen runs across it
  float sheen = pow(sqrt(max(1.-dot(T, hv)*dot(T, hv), 0.)), 60.)*.12*(1.-bare);
  return al*(SUNC*nl*sh+ambient(n)*2.5)+SUNC*(vec3(1., .72, .45)*rim*rim*(.6+.4*fur)*.22*(1.-.6*bare)+sheen*nl)*sh; // a soft edge of light through the coat, never a drawn line
}
`;
