// From settings to meshes. `partsOf(person)` lists the solids; `meshPart` cuts one into triangles (surface nets), bakes
// how deep each point sits in a crevice, its colour and the bones it follows. A vertex is 16 floats:
// position 3, normal 3, crevice 1, colour 3, bones 3, their weights 3.
import { headParts } from './head.mjs';
import { bodyParts } from './body.mjs';
import { propParts } from './props.mjs';
import { rigOf, BONES } from './rig.mjs';
import { clamp, hypot, sm } from './solids.mjs';
import { sweep } from './locks.mjs';
export const STRIDE = 16;
const { abs, min, max, ceil } = Math, ID = Object.fromEntries(BONES.map((n, i) => [n, i]));

/** What follows the chest, shared out to the bones that came later. Between hips and ribs, what chest and pelvis hold in common is the spine's; out at the top of the chest it is the collarbone's. `poseOf` gives the spine the mean of those two and a collarbone at rest the chest's own matrix, so sharing out moves nobody: only a shoulder that lifts, or a dance, does. */
export function spread(weights, x, y, rig) {
  let c = 0, p = 0; const o = []; for (const [n, k] of weights) if (n === 'chest') c += k; else if (n === 'pelvis') p += k; else if (k > 1e-4) o.push([n, k]); if (!c || o.length > 1) return weights; // a vertex has room for three: by the elbow both halves of the arm come first
  const S = rig.shoulder(1)[0], k = min(c, p), j = sm(0.25, 0.85, abs(x) / S) * sm(rig.shoulderY - 0.45 * rig.T, rig.shoulderY - 0.1 * rig.T, y); c -= k;
  o.push(['chest', c * (1 - j)], ['spine', 2 * k], ['pelvis', p - k], [x < 0 ? 'clavL' : 'clavR', c * j]); return o;
}
/** The three bones a point follows most, as a vertex has them. */
function bonesOf(part, x, y, z) { const w = part.weights ? part.weights(x, y, z).filter(([, k]) => k > 1e-4) : [[part.bone, 1]], v = w.length > 3 ? w.sort((a, b) => b[1] - a[1]).slice(0, 3) : w, t = v.reduce((a, [, k]) => a + k, 0), W = [0, 0, 0, 0, 0, 0]; v.forEach(([q, k], j) => { W[j] = ID[q]; W[j + 3] = k / t; }); return W; }
/** `which`: all of them, or only the 'head', the 'hat' (with the hair under it) the 'body' or the 'prop'. */
export function partsOf(person, which = null) {
  const rig = rigOf(person), worn = (q) => { const { bone, weights, ...o } = q; return weights || bone === 'chest' ? { ...o, weights: weights ? (x, y, z) => spread(weights(x, y, z), x, y, rig) : (x, y) => spread([['chest', 1]], x, y, rig) } : q; }; // every layer of cloth and what is under it at once, or one would move without the other; not what is held, which is stiff
  return { rig, parts: which === 'prop' ? propParts(person, rig) : [...[...(which === 'body' ? [] : headParts(person, rig, which)), ...(which && which !== 'body' ? [] : bodyParts(person, rig))].map(worn), ...(which || !person.prop || !rig.holds ? [] : propParts(person, rig))] };
}
/** Leaves out the bits under five centimetres that hang on to nothing: what was cut away left them. Then only the quads of this layer: `row` has each one's. */
function crumbs(P, I, row, from, to) {
  const up = new Int32Array(P.length / 3).map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let t = 0; t < I.length; t += 3) { const r = root(I[t]); up[root(I[t + 1])] = r; up[root(I[t + 2])] = r; }
  const size = new Map(); for (const v of I) { const r = root(v); let q = size.get(r); if (!q) size.set(r, q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let a = 0; a < 3; a++) { q[a] = min(q[a], P[v * 3 + a]); q[a + 3] = max(q[a + 3], P[v * 3 + a]); } }
  const small = new Set([...size].filter(([, q]) => max(q[3] - q[0], q[4] - q[1], q[5] - q[2]) < 5).map(([r]) => r)); if (small.size === size.size) small.clear();
  let n = 0; for (let t = 0; t < I.length; t += 3) if (row[t / 6 | 0] >= from && row[t / 6 | 0] < to && !small.has(root(I[t]))) { I[n++] = I[t]; I[n++] = I[t + 1]; I[n++] = I[t + 2]; } I.length = n;
}
/** `coarse` > 1 makes a quick, rougher mesh. `slice` = [k, n] cuts only the k-th of n layers (the layers meet exactly), so a big part can be shared among workers. */
export function meshPart(part, parts, coarse = 1, slice = null) {
  if (part.locks) return sweptPart(part, parts, coarse, slice);
  const f = part.f, b = [...part.bounds], h = part.cell * coarse, [X, Y0, Z] = [0, 1, 2].map((i) => ceil((b[i + 3] - b[i]) / h) + 1); let Y = Y0, from = 1, to = Y0 - 1;
  if (slice) { const [k, n] = slice, pad = ceil(6 / h) + 2, a = max(1, (Y0 * k / n) | 0), e = min(Y0 - 1, (Y0 * (k + 1) / n) | 0), lo = max(0, a - pad); Y = min(Y0, e + pad) - lo; b[1] += lo * h; from = a - lo; to = e - lo; } // the grid reaches past the layer as far as a crevice is felt
  const G = new Float32Array(X * Y * Z), at = (i, j, k) => (k * Y + j) * X + i;
  // a block whose middle is far from the surface is filled with that distance; the others are halved, down to 4 and then every point (twice the half diagonal, because some solids overstate their distance)
  const fill = (i, j, k, S) => { if (i >= X || j >= Y || k >= Z) return; const m = (S - 1) / 2, d = f(b[0] + (i + m) * h, b[1] + (j + m) * h, b[2] + (k + m) * h); if (abs(d) > h * m * 3.5) { for (let c = k; c < min(Z, k + S); c++) for (let q = j; q < min(Y, j + S); q++) G.fill(d, at(i, q, c), at(min(X, i + S), q, c)); } else if (S > 4) { const n = S / 2; for (let e = 0; e < 8; e++) fill(i + (e & 1) * n, j + ((e >> 1) & 1) * n, k + (e >> 2) * n, n); } else for (let c = k; c < min(Z, k + S); c++) for (let q = j; q < min(Y, j + S); q++) for (let a = i; a < min(X, i + S); a++) G[at(a, q, c)] = f(b[0] + a * h, b[1] + q * h, b[2] + c * h); };
  for (let k = 0; k < Z; k += 16) for (let j = 0; j < Y; j += 16) for (let i = 0; i < X; i += 16) fill(i, j, k, 16);
  const id = new Int32Array(X * Y * Z).fill(-1), I = []; let P = [];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const o = at(i, j, k), v = (e) => G[o + (e & 1) + ((e >> 1) & 1) * X + ((e >> 2) & 1) * X * Y]; let neg = 0, sx = 0, sy = 0, sz = 0, c = 0; for (let e = 0; e < 8; e++) neg += v(e) < 0; if (!neg || neg === 8) continue;
    for (let e = 0; e < 8; e++) for (const m of [1, 2, 4]) if (!(e & m)) { const p = v(e), q = v(e | m); if ((p < 0) !== (q < 0)) { const t = p / (p - q); sx += (e & 1) + (m === 1 ? t : 0); sy += ((e >> 1) & 1) + (m === 2 ? t : 0); sz += ((e >> 2) & 1) + (m === 4 ? t : 0); c++; } }
    id[o] = P.length / 3; P.push(b[0] + (i + sx / c) * h, b[1] + (j + sy / c) * h, b[2] + (k + sz / c) * h); }
  const clean = /^(hair|skin|beard)$/.test(part.name), at2 = []; // its loose bits are looked for past the layer, and then the layer is taken
  for (let k = 1; k < Z - 1; k++) for (let j = clean ? 1 : from; j < (clean ? Y - 1 : to); j++) for (let i = 1; i < X - 1; i++) { const o = at(i, j, k), s = G[o] < 0; for (const [d, u, v] of [[1, X, X * Y], [X, X * Y, 1], [X * Y, 1, X]]) if (s !== G[o + d] < 0) { const q = [id[o], id[o - u], id[o - u - v], id[o - v]]; if (q.some((e) => e < 0)) continue; if (s) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]); if (clean) at2.push(j); } }
  if (clean) crumbs(P, I, at2, from, to);
  if (slice || clean) { const used = new Map(), Q = []; I.forEach((v, n) => { let u = used.get(v); if (u === undefined) { used.set(v, u = used.size); Q.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } I[n] = u; }); P = Q; }
  const own = (x, y, z) => { const p = (x - b[0]) / h, q = (y - b[1]) / h, r = (z - b[2]) / h, i = p | 0, j = q | 0, k = r | 0; if (p < 0 || q < 0 || r < 0 || i > X - 2 || j > Y - 2 || k > Z - 2) return 1e3; const o = at(i, j, k), u = p - i, v = q - j, w = r - k, l = (a) => (G[a] * (1 - u) + G[a + 1] * u) * (1 - v) + (G[a + X] * (1 - u) + G[a + X + 1] * u) * v; return l(o) * (1 - w) + l(o + X * Y) * w; };
  const near = part.mat === 3 || part.mat === 4 ? null : parts.filter((o) => o !== part && !/^(eye|lid|lash|button|sole|tie|roll|chain|hooddown|strings|collar)/.test(o.name)).map((o) => [o.f, o.bounds]);
  const N = P.length / 3, V = new Float32Array(N * STRIDE), e = h * 0.35;
  for (let i = 0; i < N; i++) { let [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = [own(x + h, y, z) - own(x - h, y, z), own(x, y + h, z) - own(x, y - h, z), own(x, y, z + h) - own(x, y, z - h)], l = hypot(...n) || 1; { const d = clamp(f(x, y, z), -h * 0.5, h * 0.5) / l; x -= n[0] * d; y -= n[1] * d; z -= n[2] * d; } // onto the surface along the grid's own slope, then the true normal from four corners
    { const p = f(x + e, y - e, z - e), q = f(x - e, y - e, z + e), r = f(x - e, y + e, z - e), t = f(x + e, y + e, z + e); n = [p - q - r + t, -p - q + r + t, -p + q - r + t]; l = hypot(...n) || 1; n = n.map((v) => v / l); }
    let o = 0; if (near) for (const [t, w] of [[0.9, 0.5], [2.4, 0.3], [5.5, 0.2]]) { const a = x + n[0] * t, c = y + n[1] * t, g = z + n[2] * t; let d = min(t, own(a, c, g)); for (const [q, B] of near) if (d > 0 && a > B[0] && a < B[3] && c > B[1] && c < B[4] && g > B[2] && g < B[5]) d = min(d, q(a, c, g)); o += w * clamp(1 - d / t); }
    const W = bonesOf(part, x, y, z); V.set([x, y, z, ...n, 1 - o, ...(part.paint ? part.paint(x, y, z) : part.color), ...W], i * STRIDE); }
  return { name: part.name, mat: part.mat, at: part.at ?? null, cut: !!part.cut, V, I: new Uint32Array(I) };
}
/** Single locks are swept as they are, a share of them to each slice. */
function sweptPart(part, parts, coarse, slice) {
  const { V: Q, I } = sweep(slice ? part.locks.filter((_, i) => i % slice[1] === slice[0]) : part.locks, part.mid, coarse), V = new Float32Array(Q.length * STRIDE), near = coarse > 3 ? [] : [...parts.filter((o) => o !== part && !o.locks && /^(hair|skin|hat|band|beard)$/.test(o.name)).map((o) => [o.f, o.bounds]), [part.f, part.bounds]];
  Q.forEach(({ p: [x, y, z], n }, i) => { let o = 0; for (const [t, w] of [[0.9, 0.5], [2.4, 0.3]]) { const a = x + n[0] * t, c = y + n[1] * t, g = z + n[2] * t; let d = t; for (const [q, B] of near) if (d > 0 && a > B[0] && a < B[3] && c > B[1] && c < B[4] && g > B[2] && g < B[5]) d = Math.min(d, q(a, c, g)); o += w * clamp(1 - d / t); } const W = bonesOf(part, x, y, z); V.set([x, y, z, ...n, 1 - o, ...(part.paint ? part.paint(x, y, z) : part.color), ...W], i * STRIDE); });
  return { name: part.name, mat: part.mat, at: null, cut: false, V, I: new Uint32Array(I) };
}
/** A mesh as the card takes it: 24 bytes a vertex (position in 1/100 cm and the crevice as 16-bit; normal, colour, bones and weights as bytes). */
export const PACKED = 24;
export function packMesh({ V, I, ...m }) {
  const n = V.length / STRIDE, B = new ArrayBuffer(n * PACKED), s = new Int16Array(B), c = new Int8Array(B), u = new Uint8Array(B), byte = (v) => Math.round(clamp(v) * 255);
  for (let i = 0; i < n; i++) { const v = i * STRIDE, o = i * PACKED; for (let a = 0; a < 3; a++) { s[o / 2 + a] = Math.round(V[v + a] * 100); c[o + 8 + a] = Math.round(V[v + 3 + a] * 127); u[o + 12 + a] = byte(V[v + 7 + a]); u[o + 16 + a] = V[v + 10 + a]; u[o + 20 + a] = byte(V[v + 13 + a]); } s[o / 2 + 3] = Math.round(V[v + 6] * 32767); }
  return { ...m, P: u, I };
}
/** The same mesh in the colours `part` has now, without cutting it again: for a change of colour only. */
export function repaint(mesh, part) {
  if (!part.paint) { const c = part.color.map((v) => Math.round(clamp(v) * 255)); const P = mesh.P.slice(); for (let o = 12; o < P.length; o += PACKED) { P[o] = c[0]; P[o + 1] = c[1]; P[o + 2] = c[2]; } return { ...mesh, P }; }
  const P = mesh.P.slice(), s = new Int16Array(P.buffer); for (let o = 0; o < P.length; o += PACKED) { const c = part.paint(s[o / 2] / 100, s[o / 2 + 1] / 100, s[o / 2 + 2] / 100); for (let a = 0; a < 3; a++) P[o + 12 + a] = Math.round(clamp(c[a]) * 255); } return { ...mesh, P };
}
/** Everything at once, on this thread. A host with workers shares the parts out instead (scripts/sheet.mjs does). */
export function sculpt(person, coarse = 1) { const { rig, parts } = partsOf(person); return { person, rig, meshes: parts.map((q) => packMesh(meshPart(q, parts, coarse))) }; }
