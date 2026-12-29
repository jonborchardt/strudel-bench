// caldera's meshes, built once. A plant's vertex is V: x, y, z (a tree one unit tall, its crown about one across) and
// how much it is leaf (0 wood, 1 leaf, 2 the crown's dark heart); B: the middle of the leaf it belongs to and a number of
// its own; C: normal x, y, z and how deep in the crown it sits; D: u, v on the leaf atlas, a leaf's sheet number, its give.
import { random } from '../glkit.mjs';

const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const builder = () => {
  const V = [], B = [], C = [], D = [], I = [];
  const v = (p, leaf, mid, own, n, deep, u, w, sheet, give) => { V.push(...p, leaf); B.push(...mid, own); C.push(...n, deep); D.push(u, w, sheet, give); return V.length / 4 - 1; };
  return {
    v, I,
    /** A tube through rings [x, y, z, radius]. */
    tube(P, n, give = 0) { const base = V.length / 4; P.forEach(([x, y, z, r], k) => { for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832, c = Math.cos(a), s = Math.sin(a), f = k === 0 && !give ? 1 + 0.55 * Math.max(0, Math.sin(a * 3)) ** 2 : 1; v([x + c * r * f, y, z + s * r * f], 0, [x, y, z], 0, [c, 0.1, s], 0.75 * (1 - k / P.length), i / n, y * 6, 0, give * (k / P.length)); } }); for (let k = 0; k < P.length - 1; k++) for (let i = 0; i < n; i++) { const a = base + k * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } },
    /** A bent card of `seg` pieces from `p` along `dir`, `w` wide, drooping by `sag`. */
    card(p, dir, w, len, sag, seg, sheet, own, deep, give, nUp) {
      const side = norm(cross(dir, Math.abs(dir[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), base = V.length / 4, mid = p.map((x, i) => x + dir[i] * len * (seg > 1 ? 0 : 0.5));
      for (let k = 0; k <= seg; k++) { const t = k / seg, q = [p[0] + dir[0] * len * t, p[1] + dir[1] * len * t - sag * len * t * t, p[2] + dir[2] * len * t]; for (let i = 0; i < 2; i++) { const s = (i - 0.5) * w * (sheet === 3 ? 1 - 0.8 * t * t : 1); v([q[0] + side[0] * s, q[1] + side[1] * s, q[2] + side[2] * s], 1, mid, own, nUp, deep, i, t, sheet, give * (0.35 + 0.65 * t)); } }
      for (let k = 0; k < seg; k++) { const a = base + k * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    },
    done: () => ({ V: new Float32Array(V), B: new Float32Array(B), C: new Float32Array(C), D: new Float32Array(D), I: new Uint32Array(I) }),
  };
};
/** The lumps a crown is made of: [x, y, z, rx, ry]. */
const LUMPS = [
  [[0, 0.8, 0, 0.36, 0.15], [0.24, 0.72, 0.1, 0.27, 0.12], [-0.2, 0.74, 0.18, 0.28, 0.12], [-0.06, 0.7, -0.26, 0.28, 0.12], [0.2, 0.66, -0.2, 0.2, 0.09]],
  [[0, 0.86, 0, 0.25, 0.13], [0.14, 0.7, 0.1, 0.24, 0.12], [-0.15, 0.62, -0.04, 0.25, 0.12], [0.06, 0.52, -0.16, 0.2, 0.09]],
];
/** Broad crowns (0) and tall ones (1), each as { core: the shape at any distance, mid: sprays of leaves over it, fine: more and smaller, hanging vines, boughs }. */
export function treeMeshes(kind) {
  const r = random(41 + kind), L = LUMPS[kind], j = () => r() - 0.5, core = builder(), mid = builder(), fine = builder();
  const lean = [0.03 * j(), 0.03 * j()], top = L[0][1] - 0.06;
  core.tube([[0, -0.03, 0, 0.055], [lean[0] * 0.3, 0.07, lean[1] * 0.3, 0.024], [lean[0], 0.42, lean[1], 0.016], [0, top, 0, 0.008]], 7);
  L.forEach(([x, y, z, a, b], q) => { const base = core.I.length ? undefined : 0, n = q ? 7 : 9, m = q ? 4 : 5, at = []; for (let k = 0; k <= m; k++) for (let i = 0; i <= n; i++) { const p = (k / m) * Math.PI, t = (i / n) * 6.2832, d = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)], f = 0.8 + 0.1 * Math.sin(t * 3 + q * 2 + p * 2); at.push(core.v([x + d[0] * a * f, y + (d[1] > 0 ? d[1] : d[1] * 0.45) * b * f, z + d[2] * a * f], 2, [x, y, z], q / 5, norm([d[0], d[1] * 1.3 + 0.25, d[2]]), 0.5 - 0.5 * d[1], 0, 0, 0, 0.3)); } for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const c = k * (n + 1) + i, e = c + n + 1; core.I.push(at[c], at[c + 1], at[e], at[c + 1], at[e + 1], at[e]); } });
  const spray = (B, n, size) => { for (let i = 0; i < n; i++) { const [x, y, z, a, b] = L[Math.floor(r() * L.length)], t = r() * 6.2832, up = r() < 0.8 ? r() : -0.5 * r(), s = Math.sqrt(1 - up * up), d = [s * Math.cos(t), up, s * Math.sin(t)], f = 0.78 + 0.24 * r(), p = [x + d[0] * a * f, y + (up > 0 ? up : up * 0.5) * b * f, z + d[2] * a * f], out = norm([d[0] + 0.9 * j(), d[1] * 0.3 + 0.55 * j(), d[2] + 0.9 * j()]), w = size * (0.7 + 0.6 * r()); B.card([p[0] - out[0] * w * 0.5, p[1] - out[1] * w * 0.5, p[2] - out[2] * w * 0.5], out, w, w, 0.25, 1, r() < 0.7 ? 0 : 1, r(), 0.5 - 0.5 * d[1], 0.7, norm([d[0], d[1] + 0.5, d[2]])); } };
  spray(mid, 105, 0.15); spray(fine, 190, 0.085);
  for (let i = 0; i < 5; i++) { const [x, y, z] = L[i % L.length]; fine.tube([[0, y - 0.24, 0, 0.009], [x * 0.5, y - 0.1, z * 0.5, 0.006], [x, y, z, 0.003]], 4); }
  for (let i = 0; i < 15; i++) { const [x, y, z, a] = L[i % L.length], t = r() * 6.28, R = a * (0.2 + 0.7 * r()), X = x + R * Math.cos(t), Z = z + R * Math.sin(t), len = 0.16 + 0.42 * r(), end = Math.max(0.03, y - 0.05 - len); fine.tube([[X, y - 0.03, Z, 0.0016], [X + 0.015 * j(), (y + end) / 2, Z + 0.015 * j(), 0.0013], [X + 0.02 * j(), end, Z, 0.0008]], 3, 1); if (i % 2) for (let k = 0; k < 9; k++) fine.card([X, lerp(y - 0.06, end, (k + r()) / 9), Z], norm([j(), -0.35, j()]), 0.017, 0.026, 0.1, 1, 4, r(), 0.8, 1, [0, 1, 0]); }
  return { core: core.done(), mid: mid.done(), fine: fine.done() };
}
const lerp = (a, b, t) => a + (b - a) * t;
export function palmMesh() {
  const B = builder(), r = random(77); B.tube([[0, -0.03, 0, 0.032], [0.02, 0.2, 0, 0.018], [0.07, 0.55, 0.01, 0.014], [0.1, 0.82, 0.01, 0.012]], 6);
  for (let i = 0; i < 15; i++) { const a = i * 2.4 + 0.3 * r(), up = 0.75 - 0.062 * i + 0.1 * r(), d = norm([Math.cos(a), up, Math.sin(a)]); B.card([0.1, 0.82, 0.01], d, 0.13, 0.42 + 0.08 * r(), 0.45 + 0.35 * r(), 6, 3, r(), 0.25 + 0.03 * i, 1, norm([d[0] * 0.3, 1, d[2] * 0.3])); }
  return B.done();
}
/** What grows on the forest's floor: 0 a fern, 1 a plant of great leaves, 2 saplings and grass. One unit is a metre. */
export function plantMesh(kind) {
  const B = builder(), r = random(90 + kind), n = [13, 8, 16][kind];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(), up = kind === 2 ? 1.6 + 1.5 * r() : 0.75 + 0.9 * r(), d = norm([Math.cos(a), up, Math.sin(a)]);
    if (kind === 1) { const st = 0.75 + 0.8 * r(), q = [d[0] * st * 0.6, d[1] * st, d[2] * st * 0.6]; B.tube([[0, 0, 0, 0.018], [q[0] * 0.5, q[1] * 0.55, q[2] * 0.5, 0.013], [...q, 0.008]], 4, 0.6); B.card(q, norm([d[0], 0.1, d[2]]), 0.62 + 0.3 * r(), 0.85 + 0.35 * r(), 0.45, 4, 2, r(), 0.25, 1, norm([d[0] * 0.3, 1, d[2] * 0.3])); }
    else B.card([d[0] * 0.03, 0, d[2] * 0.03], d, kind ? 0.10 : 0.34, (kind ? 0.8 : 1.25) + 0.6 * r(), kind ? 0.3 : 0.62, kind ? 3 : 6, kind ? 4 : 1, r(), 0.4, 1, norm([d[0] * 0.4, 1, d[2] * 0.4]));
  }
  return B.done();
}
/** A block with its faces cut into squares, so the shader can wear it: V on [-1, 1], its flat normal. */
export function blockMesh(n = 9) {
  const V = [], N = [], I = [];
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) { const base = V.length / 3; for (let k = 0; k <= n; k++) for (let i = 0; i <= n; i++) { const p = [0, 0, 0], q = [0, 0, 0]; p[a] = s; p[b] = (2 * i) / n - 1; p[c] = (2 * k) / n - 1; q[a] = s; V.push(...p); N.push(...q); } for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const o = base + k * (n + 1) + i, e = o + n + 1; I.push(o, o + 1, e, o + 1, e + 1, e); } }
  return { V: new Float32Array(V), N: new Float32Array(N), I: new Uint32Array(I) };
}

/** The leaf atlas, painted once with a 2D canvas: five sheets side by side (a spray of leaves, a fern, one great leaf, a palm frond, a blade): R how light, G the vein, A its outline. */
export function leafAtlas(size = 512) {
  const cv = new OffscreenCanvas(size * 5, size), c = cv.getContext('2d'), r = random(5), S = size;
  const leaf = (x, y, a, len, w, tone) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgb(${tone} ${tone * 0.5} 0)`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w, -len * 0.35, 0, -len); c.quadraticCurveTo(-w, -len * 0.35, 0, 0); c.fill(); c.strokeStyle = `rgb(${Math.min(255, tone * 1.35)} 255 0)`; c.lineWidth = Math.max(1, S / 300); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -len * 0.92); c.stroke(); c.restore(); };
  const sheet = (i, f) => { c.save(); c.beginPath(); c.rect(i * S + 2, 0, S - 4, S); c.clip(); c.translate(i * S, 0); f(); c.restore(); };
  sheet(0, () => { for (let i = 0; i < 46; i++) { const a = r() * 6.28, R = S * 0.36 * Math.sqrt(r()); leaf(S / 2 + Math.cos(a) * R, S / 2 + Math.sin(a) * R, r() * 6.28, S * (0.13 + 0.09 * r()), S * 0.055, 70 + 150 * r()); } });
  sheet(1, () => { c.strokeStyle = 'rgb(120 160 0)'; c.lineWidth = S / 70; c.beginPath(); c.moveTo(S / 2, S); c.lineTo(S / 2, 6); c.stroke(); for (let i = 0; i < 30; i++) { const t = i / 30, y = S * (0.97 - 0.95 * t), l = S * 0.47 * Math.sin(Math.min(1, 0.18 + t * 1.6) * 1.57) * (1 - t ** 3); for (const s of [-1, 1]) leaf(S / 2, y, s * (1.25 - 0.3 * t), l, S * 0.032, 100 + 90 * r()); } });
  sheet(2, () => { leaf(S / 2, S * 0.99, 0, S * 0.98, S * 0.86, 130); c.strokeStyle = 'rgb(190 255 0)'; c.lineWidth = S / 160; for (let i = 1; i < 11; i++) for (const s of [-1, 1]) { const y = S * (1 - i * 0.083); c.beginPath(); c.moveTo(S / 2, y); c.quadraticCurveTo(S / 2 + s * S * 0.2, y - S * 0.05, S / 2 + s * S * 0.4, y - S * 0.17); c.stroke(); } c.globalCompositeOperation = 'destination-out'; for (let i = 2; i < 9; i++) for (const s of [-1, 1]) { c.beginPath(); c.ellipse(S / 2 + s * S * 0.37, S * (0.90 - i * 0.083), S * 0.13, S * 0.013, -s * 0.5, 0, 6.3); c.fill(); } });
  sheet(3, () => { c.strokeStyle = 'rgb(150 200 0)'; c.lineWidth = S / 40; c.beginPath(); c.moveTo(S / 2, S); c.lineTo(S / 2, 4); c.stroke(); for (let i = 0; i < 42; i++) { const t = i / 42, y = S * (0.95 - 0.92 * t), l = S * 0.52 * Math.sin(0.35 + t * 2.3) * (0.85 + 0.2 * r()); for (const s of [-1, 1]) leaf(S / 2, y, s * (1.0 - 0.45 * t), l, S * 0.016, 90 + 110 * r()); } });
  sheet(4, () => { leaf(S / 2, S, 0, S * 0.99, S * 0.3, 150); leaf(S * 0.42, S, -0.12, S * 0.7, S * 0.2, 110); });
  return cv;
}
