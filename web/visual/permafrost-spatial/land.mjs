// permafrost-spatial's land as meshes: the ground and the mountains as fixed grids (nothing is sampled per frame or
// per screen column, so nothing swims under a moving camera), the forest as one pine drawn many times. Plain arrays,
// built once from the seed; the trees stand exactly where permafrost.mjs has them (treeAt).
import { clamp, lerp } from '../kit.mjs';
import { CELL, SHORE, FAR, pathX, shoreAt, treeAt, noise2, hash3 } from '../permafrost.mjs';

const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, CENTRE = 150; // the mountains stand round the middle of the lake

const farShore = (x, sd) => FAR + (noise2(x * 0.02, 3, sd) - 0.5) * 16;
/** How high the ground is at (x, z): 0 along the walk and at the ice's edge, under it in the lake. */
export function terr(x, z, sd) {
  if (z > SHORE + 40) { const e = z - farShore(x, sd); return e < 0 ? Math.max(-1.5, e * 1.5) : 0.5 * smooth(e / 0.6) + smooth(e / 60) * 7 + smooth(e / 12) * 1.2 * noise2(x * 0.06, z * 0.06, sd); }
  const e = shoreAt(x, sd) - z; if (e < 0) return Math.max(-1.5, e * 1.5);
  const lip = 0.42 * smooth(e / 0.4) * (1 - 0.75 * smooth((e - 1.5) / 7)); // the bank: the snow ends in a step, so the edge of the lake is a line and not a place where white thins out
  const off = smooth((Math.abs(x - pathX(z)) - 0.8) / 5), up = smooth(e / 9);
  return lip + up * (0.12 + off * (0.35 + 1.5 * noise2(x * 0.09, z * 0.09, sd) + 0.4 * noise2(x * 0.4, z * 0.4, sd + 1) + 9 * smooth((Math.abs(x) - 60) / 220) * noise2(x * 0.02, z * 0.02, sd + 2)));
}
/** A grid of nu x nv points as { P, N, I }, the normals from its own faces. */
function grid(nu, nv, at) {
  const P = new Float32Array(nu * nv * 3), N = new Float32Array(nu * nv * 3), I = new Uint32Array((nu - 1) * (nv - 1) * 6);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) P.set(at(i, j), (j * nu + i) * 3);
  let k = 0;
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i; I.set([a, a + 1, a + nu, a + 1, a + nu + 1, a + nu], k); k += 6; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const l = (j * nu + Math.max(0, i - 1)) * 3, r = (j * nu + Math.min(nu - 1, i + 1)) * 3, d = (Math.max(0, j - 1) * nu + i) * 3, u = (Math.min(nv - 1, j + 1) * nu + i) * 3;
    const ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2];
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const q = (y < 0 ? -1 : 1) / (Math.hypot(x, y, z) || 1); N.set([x * q, y * q, z * q], (j * nu + i) * 3);
  }
  return { P, N, I };
}
/** Coordinates a step apart from a to b, then growing outward to the limits. */
function axis(lo, a, b, hi, step) {
  const out = []; for (let x = a; x <= b; x += step) out.push(x);
  for (let x = a, s = step; x > lo;) { s *= 1.16; x -= s; out.unshift(x); }
  for (let x = b, s = step; x < hi;) { s *= 1.16; x += s; out.push(x); }
  return out;
}
export function ground(sd) {
  // the rows near each shore follow it, so the edge runs along the mesh's own lines and stays put from any camera
  const xs = axis(-900, -150, 150, 900, 1.25), edge = [-3, -2, -1.2, -0.7, -0.4, -0.25, -0.12, 0, 0.1, 0.4, 1.2, 3];
  const zs = [...axis(-760, -20, SHORE - 4, SHORE - 4, 1), ...edge.map((e) => SHORE + e), 80, 92, 112, 150, 230, 285, ...edge.map((e) => FAR - e).reverse(), ...axis(FAR + 6, FAR + 6, FAR + 40, 900, 4)];
  const hold = (d) => 1 - smooth((Math.abs(d) - 5) / 32);
  return grid(xs.length, zs.length, (i, j) => { const x = xs[i], b = zs[j], z = b + (b < 200 ? (shoreAt(x, sd) - SHORE) * hold(b - SHORE) : (farShore(x, sd) - FAR) * hold(b - FAR)); return [x, terr(x, z, sd), z]; });
}
/** Where the near shore is, a metre a step from x = -1024: the ice shader's own copy. */
export const shoreLine = (sd) => Float32Array.from({ length: 2048 }, (_, i) => shoreAt(i - 1023.5, sd));
export function mountains(sd) {
  const ridged = (x, z) => { let a = 0.55, s = 0; for (let o = 0; o < 5; o++) { const v = 1 - Math.abs(2 * noise2(x, z, sd + 31 + o) - 1); s += a * v * v; x = x * 2.03 + 11; z = z * 2.03 + 5; a *= 0.48; } return s; };
  const nu = 721, nv = 40;
  return grid(nu, nv, (i, j) => {
    const a = ((i % (nu - 1)) / (nu - 1)) * TAU, v = j / (nv - 1), r = 660 + 1100 * v, x = Math.sin(a) * r, z = CENTRE + Math.cos(a) * r;
    const range = 0.35 + 0.65 * noise2(Math.sin(a) * 2.2 + 9, Math.cos(a) * 2.2 + 9, sd + 40), up = smooth(v / 0.55);
    return [x, 430 * up * range * ridged(x / 330 + 20, z / 330 + 20) ** 1.35 + 6 * smooth(v * 8) - 4, z];
  });
}

/** One pine, a unit high: a trunk and tiers of drooping boughs, each bough a strip bent along its length. V: place and side; B: along, half width, number, trunk. `fine` bends each bough in more places; the boughs themselves are the same ones. */
export function pine(fine) {
  const V = [], B = [], I = [], put = (v, b) => { V.push(...v); B.push(...b); return V.length / 4 - 1; };
  const sides = fine ? 7 : 4; // the trunk
  for (let i = 0; i <= sides; i++) { const a = (i / sides) * TAU; for (const [y, r] of [[-0.04, 0.0135], [0.97, 0.001]]) put([Math.sin(a) * r, y, Math.cos(a) * r, 0], [0, 0, 0, 1]); }
  for (let i = 0; i < sides; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const tiers = 30, segs = fine ? 4 : 2;
  for (let t = 0; t < tiers; t++) {
    const y0 = lerp(0.1, 0.985, (t / (tiers - 1)) ** 0.88), n = Math.round(lerp(10, 4, t / tiers));
    for (let b = 0; b < n; b++) {
      const h = (k) => hash3(t, b, k, 77), a = ((b + 0.7 * h(1)) / n) * TAU + t * 2.4, len = (0.215 * (1 - y0) ** 0.82 + 0.012) * (0.72 + 0.45 * h(2)), wide = len * 0.27 + 0.005, y = y0 + (h(3) - 0.5) * 0.03, lift = lerp(-0.05, 0.75, y0 ** 2), id = h(4), at = [];
      for (let s = 0; s <= segs; s++) { const u = s / segs, r = u * len; for (const side of [-1, 0, 1]) at.push(put([Math.sin(a) * (r + 0.004), y + lift * r - 0.62 * len * u * u, Math.cos(a) * (r + 0.004), side], [u, wide, id, 0])); }
      for (let s = 0; s < segs; s++) for (let k = 0; k < 2; k++) { const q = s * 3 + k; I.push(at[q], at[q + 1], at[q + 3], at[q + 1], at[q + 4], at[q + 3]); }
    }
  }
  return { V: new Float32Array(V), B: new Float32Array(B), I: new Uint32Array(I) };
}
/** Every tree there is: the forest's own by cell, and the dark line along the far shore. */
export function forest(sd) {
  const out = [], add = (x, z, h, kind, id) => out.push({ x, z, y: terr(x, z, sd) - 0.05, h, bare: kind === 1 ? 1 : 0, turn: hash3(id, 1, 5, sd) * TAU, girth: Math.max(0.3, Math.min(lerp(0.85, 1.3, hash3(id, 2, 5, sd)) * (kind === 2 ? 1.25 : 1), z < SHORE + 30 ? (Math.abs(x - pathX(z)) - 1.3) / (h * 0.24) : 9)), id }); // no bough reaches over the walk: a pine beside it is a narrow one
  for (let cz = Math.floor(-70 / CELL); cz <= Math.ceil((SHORE + 16) / CELL); cz++) for (let cx = -66; cx <= 66; cx++) { const t = treeAt(cx, cz, sd); if (t) add(t.x, t.z, t.h, t.kind, t.id); }
  for (let i = 0; i < 1500; i++) { const x = (hash3(i, 1, 61, sd) - 0.5) * 1300, z = FAR + 8 + 60 * hash3(i, 2, 61, sd) ** 1.5; add(x, z, 8 + 9 * hash3(i, 3, 61, sd), 0, i + 5e5); }
  return out;
}
