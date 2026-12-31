// growth-spatial's place, built once a seed: the tree the song will grow into, its roots, the clearing it stands in and
// the forest round it. Metres, y up, the trunk at the origin. Nothing here moves: every piece of wood and every spray of
// leaves is written with the moment it is born (0 the sprout, 1 the whole tree), and the shaders work out from one number,
// how much has grown, how far along, how thick and how leafy it is. So the whole tree is one still list on the card.
//   wood   20 numbers: from, born | to, done | which way it leaves, how much hangs on it | which way it arrives, the same there | how far from the ground it is along the wood, kind (0 tree, 1 root, 2 forest, 3 a side shoot), there, its own number (a side shoot's: when it goes)
//   leaves 12 numbers: where, how big | which way, its own number | born, gone again, how far along the wood, how far out in the crown
import { random } from '../glkit.mjs';

const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); }, lerp = (a, b, t) => a + (b - a) * t;
export const CLEAR = 22, FAR = 95; // where the forest begins, where the ground ends
/** The lie of the land: level round the trunk, rising a little into the forest. */
export const height = (x, z) => { const r = Math.hypot(x, z), out = smooth(3, 16, r); return out * (0.22 * Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27) + 0.12 * Math.sin(x * 0.7 - z * 0.53)) + 2.6 * smooth(17, 48, r) + 0.35 * Math.exp(-r * r / 5); };

const STEP = 0.55, REACH = 3.6, KILL = 0.86;
/** The skeleton: a trunk, then wood that grows toward free room in the crown until there is none left (space colonisation). */
function skeleton(r) {
  const wide = 6.4 + 1.6 * r(), tall = 4.6 + 1.0 * r(), mid = 8.9 + 0.8 * r(), lean = r() * 6.283, pts = [];
  while (pts.length < 2000) { const p = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1], d = len(p); if (d > 1 || d < 0.25 * r()) continue; const low = p[1] < 0 ? 0.72 : 1; pts.push({ p: [p[0] * wide, mid + p[1] * tall * low + 0.8 * Math.sin(p[0] * 5 + lean), p[2] * wide], d: 1e9, n: -1 }); }
  const nodes = [{ p: [0, height(0, 0) - 0.15, 0], up: -1, dir: [0, 1, 0] }];
  const put = (up, dir) => { const at = add(nodes[up].p, dir, STEP), i = nodes.length; nodes.push({ p: at, up, dir }); for (let k = pts.length - 1; k >= 0; k--) { const q = pts[k], d = Math.hypot(q.p[0] - at[0], q.p[1] - at[1], q.p[2] - at[2]); if (d < KILL) { pts[k] = pts[pts.length - 1]; pts.pop(); } else if (d < q.d) { q.d = d; q.n = i; } } return i; };
  let top = 0; while (nodes[top].p[1] < 3.2) { const k = nodes[top].p[1]; top = put(top, unit([0.16 * Math.sin(k * 1.1 + lean), 1, 0.16 * Math.cos(k * 0.9 + lean)])); }
  for (let turn = 0; turn < 70 && pts.length; turn++) {
    const pull = new Map(); for (const q of pts) { if (q.d > (turn < 6 ? 9 : REACH)) continue; const a = nodes[q.n].p, g = pull.get(q.n) ?? pull.set(q.n, [0, 0, 0]).get(q.n), u = unit(add(q.p, a, -1)); for (let i = 0; i < 3; i++) g[i] += u[i]; }
    if (!pull.size) break; const was = nodes.length;
    for (const [n, g] of pull) { if (len(g) < 1e-3) continue; const w = [r() - 0.5, r() - 0.5, r() - 0.5]; put(n, unit(add(add(unit(g), nodes[n].dir, 0.55), w, 0.45))); }
    if (nodes.length === was || nodes.length > 2600) break;
  }
  return nodes;
}
/** How a chain of nodes hangs together: length from the ground, the longest way on, and when each is reached. */
function measure(nodes) {
  nodes.forEach((n, i) => { n.kids = []; n.sub = 0; n.path = i && n.up >= 0 ? nodes[n.up].path + len(add(n.p, nodes[n.up].p, -1)) : 0; if (n.up >= 0) nodes[n.up].kids.push(i); });
  for (let i = nodes.length - 1; i > 0; i--) { const n = nodes[i], u = nodes[n.up]; if (u) u.sub = Math.max(u.sub, n.sub + n.path - u.path); }
  const P = Math.max(...nodes.map((n) => n.path)); for (const n of nodes) n.b = 0.96 * (0.72 * n.path / P + 0.28 * n.path / (n.path + n.sub || 1)); // mostly by how far out it is, some by how near its own end: every branch is still growing when the song ends
  for (const n of nodes) { const main = n.kids.map((k) => nodes[k]).sort((a, b) => b.sub - a.sub)[0], on = main ? unit(add(main.p, n.p, -1)) : n.dir; n.tan = unit(add(n.dir, on)); }
  return P;
}
const wood = (out, a, b, kind, own) => out.push(...a.p, a.b, ...b.p, b.b, ...(a.tan), a.sub, ...b.tan, b.sub, a.path, kind, b.path, own);

const made = new Map();
/** Everything still, for a seed: kept, since building it takes a moment. */
export function placeOf(seed) {
  if (made.has(seed)) return made.get(seed); if (made.size > 3) made.delete(made.keys().next().value);
  const r = random(seed * 7919 + 13), nodes = skeleton(r), P = measure(nodes), W = [], L = [], mid = [0, 9.2, 0];
  nodes.forEach((n, i) => {
    if (n.up < 0) return; const a = nodes[n.up], own = r(); wood(W, a, n, 0, own);
    const spray = (born, gone, size, u) => { const p = [0, 1, 2].map((k) => lerp(a.p[k], n.p[k], u)), t = r() * 6.283, d = unit(add(add(n.dir, unit([Math.cos(t), 0.35 + 0.5 * r(), Math.sin(t)]), 0.9), [0, 0.15, 0])), o = add(p, mid, -1); L.push(...p, size, ...d, r(), born, gone, lerp(a.path, n.path, u), clamp(Math.hypot(o[0] / 7.4, o[1] / 5, o[2] / 7.4))); };
    if (n.sub < 1.9) for (let k = 0; k < (n.sub < 0.7 ? 4 : 2); k++) spray(lerp(a.b, n.b, 0.5) + 0.02 * r(), 9, 0.60 + 0.36 * r(), 0.35 + 0.65 * r());
    else for (let k = 0; k < 3; k++) { const u = (k + r()) / 3, b = lerp(a.b, n.b, u); spray(b, b + 0.14 + 0.16 * r(), 0.34 + 0.24 * r(), u); } // the leaves of a young shoot, gone when it has thickened
  });
  // a sapling's side shoots: up the trunk as it rises, gone again when it has a crown to carry
  for (let k = 0, i = 0; k < 34; k++) {
    const y = 0.45 + 6.6 * (k / 34) ** 1.1; while (i < nodes.length - 1 && nodes[i].p[1] < y) i = nodes[i].kids.map((q) => [nodes[q].sub, q]).sort((p, q) => q[0] - p[0])[0]?.[1] ?? nodes.length;
    const n = nodes[i]; if (!n || n.up < 0) continue; const a = nodes[n.up], u = clamp((y - a.p[1]) / Math.max(0.05, n.p[1] - a.p[1])), p = lerp3(a.p, n.p, u), t = k * 2.4 + 0.5 * r(), l = (0.55 + 0.8 * r()) * Math.min(1, 0.35 + y * 0.3), dir = unit([Math.cos(t), 0.75, Math.sin(t)]), b = lerp(a.b, n.b, u) + 0.012, gone = b + 0.17 + 0.12 * r(), path = lerp(a.path, n.path, u);
    wood(W, { p, b, tan: unit(add(dir, [0, -0.5, 0])), sub: l, path }, { p: add(p, dir, l), b: b + 0.05 + 0.03 * l, tan: unit(add(dir, [0, 0.5, 0])), sub: 0, path: path + l }, 3, gone);
    for (let j = 0; j < 4; j++) { const v = 0.35 + 0.22 * j; L.push(...add(p, dir, l * v), 0.42 + 0.2 * r(), ...unit(add(dir, [r() - 0.5, 0.3, r() - 0.5], 0.8)), r(), b + 0.03 * v, gone, path + l * v, 0.9); }
  }
  for (let k = 0; k < 7; k++) { const t = k * 2.4; L.push(0.02 * Math.cos(t), height(0, 0) + 0.02 + 0.035 * k, 0.02 * Math.sin(t), 0.15 + 0.01 * k, ...unit([Math.cos(t), 0.55, Math.sin(t)]), r(), -1, 0.09 + 0.01 * k, 0, 1); } // the sprout

  // roots: out of the foot, over the ground and under it again
  const roots = [];
  for (let k = 0; k < 9; k++) {
    let way = (k / 9) * 6.283 + 0.5 * (r() - 0.5), up = -1; const long = 5 + 5 * r(), row = [{ up: -1 }];
    const run = (from, way0, n, d0) => { let last = from, w = way0; for (let i = 1; i <= n; i++) { w += (r() - 0.5) * 0.55; const q = row[last], x = q.p[0] + Math.cos(w) * 0.5, z = q.p[2] + Math.sin(w) * 0.5, d = d0 + i * 0.5; row.push({ p: [x, height(x, z) + 0.07 * Math.sin(d * 2.3 + k) - 0.012 * d, z], up: last }); last = row.length - 1; if (d0 === 0 && i > 3 && r() < 0.22) run(last, w + (r() < 0.5 ? 0.7 : -0.7), 3 + Math.floor(5 * r()), d); } };
    row[0].p = [Math.cos(way) * 0.12, height(0, 0) + 0.12, Math.sin(way) * 0.12]; up = 0; run(up, way, Math.round(long / 0.5), 0);
    row.forEach((n) => { n.dir = n.up < 0 ? [Math.cos(way), -0.2, Math.sin(way)] : unit(add(n.p, row[n.up].p, -1)); }); measure(row); for (const n of row) n.b = 0.06 + 0.8 * n.path / 11;
    row.forEach((n) => { if (n.up >= 0) wood(W, row[n.up], n, 1, r()); }); roots.push(row);
  }

  // the forest: old trunks standing in the mist, their crowns far up
  const F = [], C = [], trunks = [];
  for (let i = 0; i < 400 && trunks.length < 118; i++) {
    const t = r() * 6.283, d = CLEAR + 1.5 + 46 * r() ** 1.35, x = Math.cos(t) * d, z = Math.sin(t) * d; if (trunks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.4)) continue; trunks.push([x, z]);
    const H = 17 + 13 * r(), y = height(x, z) - 0.3, fat = 12 + 12 * r(), bend = r() * 6.283, node = (q, up, sub, path) => ({ p: q, up, sub, b: -1, path }), at = (u) => [x + 0.7 * Math.cos(bend) * u * u * 2, y + H * u, z + 0.7 * Math.sin(bend) * u * u * 2];
    let was = null; for (let k = 0; k <= 5; k++) { const n = node(at(k / 5), 0, fat * (1 - 0.8 * k / 5), H * k / 5); n.tan = unit(add(at(k / 5 + 0.05), at(k / 5 - 0.05), -1)); if (was) wood(F, was, n, 2, r()); was = n; }
    for (let k = 0; k < 9; k++) { const u = 0.42 + 0.55 * r(), a = r() * 6.283, l = (1.1 - u) * 7 + 1.2, p = at(u), q = add(p, [Math.cos(a) * l, 0.35 * l, Math.sin(a) * l]), dir = unit(add(q, p, -1)); wood(F, { ...node(p, 0, 4.5 * (1.2 - u), 0), tan: unit(add(dir, [0, -0.3, 0])) }, { ...node(q, 0, 0.6, l), tan: unit(add(dir, [0, 0.35, 0])) }, 2, r()); for (let j = 0; j < 3; j++) C.push(...lerp3(p, q, 0.55 + 0.45 * r()), 2.1 + 1.5 * r(), ...unit([r() - 0.5, 0.5, r() - 0.5]), r(), -1, 9, 0, 0.55); }
  }
  // what grows on the floor: ferns, thicker toward the trees, each coming up at its own moment of the song
  const E = []; for (let i = 0; i < 260; i++) { const t = r() * 6.283, d = i < 90 ? 2.2 + 12 * r() : 13 + 16 * Math.sqrt(r()), x = Math.cos(t) * d, z = Math.sin(t) * d; E.push(x, height(x, z) - 0.03, z, (0.45 + 0.55 * r()) * (d > 13 ? 1.5 : 0.8), 0.12 * (r() - 0.5), 1, 0.12 * (r() - 0.5), r(), d > 13 ? -1 : 0.05 + 0.8 * r(), 9, 0, 0.8); }
  // grass: x, y, z, its own number | which way, how tall, how wide, colour
  const G = [], R = 27, N = 52000, CLOSE = 9000; for (let i = 0; i < N; i++) { const t = 6.283 * r(), d = i < CLOSE ? 0.06 + 3 * ((i + r()) / CLOSE) ** 0.75 : 1.5 + R * ((i - CLOSE + r()) / (N - CLOSE)) ** 0.66, x = Math.cos(t) * d, z = Math.sin(t) * d, patch = 0.5 + 0.5 * Math.sin(x * 0.9 + 2 * Math.sin(z * 0.6)) * Math.cos(z * 0.8); G.push(x, height(x, z) - 0.02, z, r(), r() * 6.283, (0.45 + 0.55 * r()) * (0.6 + 0.6 * patch), (0.006 + 0.006 * r()) * (1 + d * 0.07), patch); }
  // the ground, finer toward the trunk
  const V = [], I = [], A = 96, B = 56; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const d = FAR * (j / B) ** 2.1, t = (i / A) * 6.2832, x = Math.cos(t) * d, z = Math.sin(t) * d; V.push(x, height(x, z), z); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }

  // how tall and wide it is when so much has grown, and where it forks: for the camera and the snare
  const size = Array.from({ length: 65 }, (_, k) => { const g = k / 64; let top = 0.3, w = 0.12; for (const n of nodes) { if (n.up < 0) continue; const a = nodes[n.up]; if (a.b > g) continue; const u = clamp((g - a.b) / Math.max(1e-4, n.b - a.b)); top = Math.max(top, lerp(a.p[1], n.p[1], u)); w = Math.max(w, Math.hypot(lerp(a.p[0], n.p[0], u), lerp(a.p[2], n.p[2], u))); } return [top, w]; });
  const forks = nodes.filter((n) => n.kids.length > 1 && n.sub > 0.8).map((n) => ({ p: n.p, b: n.b, sub: n.sub })).sort((a, b) => a.b - b.b);
  const f = (a) => new Float32Array(a), place = { seed, P, nodes: nodes.length, wood: f(W), leaves: f(L), forest: f(F), canopy: f(C), ferns: f(E), grass: f(G), ground: { V: f(V), I: new Uint32Array(I) }, size, forks, roots: roots.map((q) => q.map((n) => n.p)) };
  made.set(seed, place); return place;
}
const lerp3 = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
/** [height, half width] of the tree when `g` of it has grown. */
export function sizeAt(place, g) { const x = clamp(g) * 64, i = Math.min(63, Math.floor(x)), a = place.size[i], b = place.size[i + 1]; return [lerp(a[0], b[0], x - i), lerp(a[1], b[1], x - i)]; }

// ---------- meshes, in units of one: V place and how far along the leaf, N normal and the leaf's own number ----------
const mesher = () => {
  const V = [], N = [], I = [];
  return {
    /** A leaf of four faces, folded along its rib: from p along d, `w` wide, its face toward up. */
    leaf(p, d, up, l, w, own, sag = 0.25) {
      const s = unit([d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]), n = unit([s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]]), at = V.length / 4, v = (u, e, fold) => { const q = add(add(add(p, d, l * u), s, w * e), n, fold * w - sag * l * u * u); V.push(...q, u); N.push(...unit(add(n, s, -e * 0.8)), own); };
      v(0, 0, 0); v(0.42, -1, 0.25); v(0.42, 1, 0.25); v(0.45, 0, 0); v(1, 0, 0); I.push(at, at + 3, at + 1, at, at + 2, at + 3, at + 1, at + 3, at + 4, at + 3, at + 2, at + 4);
    },
    done: () => ({ V: new Float32Array(V), N: new Float32Array(N), I: new Uint32Array(I) }),
  };
};
const ball = (r) => { const y = r() * 2 - 1, t = r() * 6.283, s = Math.sqrt(1 - y * y); return [s * Math.cos(t), y, s * Math.sin(t)]; };
/** A twig's leaves (`n` of them, along +y); a looser ball of small ones for the far crowns; a bunch of blossom; a fern. */
export function sprayMesh(n = 17) { const M = mesher(), r = random(3); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.4, out = 0.95 - 0.55 * t, d = unit([Math.cos(a) * out, 0.25 + 0.7 * t, Math.sin(a) * out]); M.leaf([d[0] * 0.10, t * 0.85 - 0.15, d[2] * 0.10], d, unit(add([0, 1, 0], ball(r), 0.45)), 0.36 + 0.14 * r(), 0.10 + 0.035 * r(), r()); } return M.done(); }
export function clumpMesh() { const M = mesher(), r = random(4); for (let i = 0; i < 42; i++) { const d = ball(r), p = d.map((x, k) => x * (0.45 + 0.5 * r()) * (k === 1 ? 0.55 : 1)); M.leaf(p, unit(add(d, ball(r), 0.9)), unit(add([0, 1, 0], ball(r), 0.6)), 0.27 + 0.1 * r(), 0.09, r()); } return M.done(); }
export function blossomMesh() { const M = mesher(), r = random(5); for (let i = 0; i < 7; i++) { const a = i * 2.4, o = unit([Math.cos(a), 0.4 + 0.9 * r(), Math.sin(a)]), c = o.map((x, k) => x * (0.35 + 0.35 * r()) + (k === 1 ? 0.2 : 0)), s = unit([o[2] + 0.01, 0.1, -o[0]]), t = unit([o[1] * s[2] - o[2] * s[1], o[2] * s[0] - o[0] * s[2], o[0] * s[1] - o[1] * s[0]]); for (let k = 0; k < 5; k++) { const b = k * 1.2566 + i, d = unit(add(add(s.map((x) => x * Math.cos(b)), t, Math.sin(b)), o, 0.35)); M.leaf(c, d, o, 0.17, 0.062, i / 7 + 0.01 * k, -0.1); } } return M.done(); }
export function fernMesh() { const M = mesher(), r = random(6); for (let i = 0; i < 11; i++) { const a = i * 2.4 + 0.4 * r(), l = 0.8 + 0.35 * r(), rise = 0.75 + 0.5 * r(), at = (t) => [Math.cos(a) * l * t * 0.95, l * (rise * t - 0.85 * t * t), Math.sin(a) * l * t * 0.95], own = r(); for (let k = 1; k < 17; k++) { const t = k / 17, p = at(t), f = unit(add(at(t + 0.03), p, -1)), s = [-Math.sin(a), 0, Math.cos(a)], w = 0.30 * Math.sin(Math.min(1, 0.25 + t * 1.5) * 1.57) * (1 - t ** 2.2) + 0.02; for (const e of [-1, 1]) M.leaf(p, unit(add(s.map((x) => x * e), f, 0.45)), [0, 1, 0], w, 0.026 * (1.3 - t), own); } M.leaf(at(0), unit(at(0.55)), [0, 1, 0], len(at(0.55)), 0.008, own, 0.02); } return M.done(); }
