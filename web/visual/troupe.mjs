// What the worlds with sculpted people share (boxing-spatial, undead-spatial, faces-spatial, cabaret-spatial): the renderer and the
// sculptor's shop behind one world, a builder for the solid things a set is made of, feet that stay where they are put,
// and the hits a score says are coming. Who the people are, how they stand and where the camera is are each world's own.
import { createQuality } from './glkit.mjs';
import { comingOf } from './host.mjs';
import { personOf, rigOf, poseOf, faceOf, createRenderer } from './limner-spatial.mjs';
import { createStudio, canSculpt } from './tableau-spatial/studio.mjs';
import { clamp } from './kit.mjs';

const { sin, cos, hypot, max, min, round, PI } = Math;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash = (a, b = 0) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
export const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** A colour as the renderer takes it, from '#rrggbb', dimmed or lit by `k`. */
export const col = (c, k = 1) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) * k);

// ---- one world's people
/** `items` are { key, person, which } as tableau-spatial's studio cuts them; a person is an item for the head and one for the body, so that heads come first. */
export const itemsFor = (key, person) => [{ key: `${key}:head`, person, which: 'head' }, { key: `${key}:body`, person, which: 'body' }];
export function createTroupe(name, look = null) { // `look`: a light and a print of the world's own (limner-spatial/gl.mjs createRenderer)
  const quality = createQuality(name, { low: { lines: 480, mirror: false, fine: false }, medium: { lines: 720, mirror: true, fine: true }, high: { lines: 1080, mirror: true, fine: true }, ultra: { lines: 2160, mirror: true, fine: true } }, 'high');
  let R, canvas, studio; const ready = new Map(), props = new Map();
  const renderer = () => {
    if (R !== undefined && !R?.lost) return R;
    try { if (!canSculpt()) R = null; else { canvas = new OffscreenCanvas(2, 2); ready.clear(); props.clear(); studio?.forget(); R = createRenderer(canvas, look); } } catch (e) { console.error(`[${name}] ${e.message}`); R = null; }
    return R;
  };
  const shop = () => (studio ??= createStudio((item, level, { meshes }) => { const old = ready.get(item.key); if (old?.level > level || !R) return; const person = personOf(item.person); ready.set(item.key, { level, body: R.load({ person, rig: rigOf(person), meshes }) }); if (old) R.unload(old.body); }, (e) => console.error(`[${name}] sculpt: ${e.message}`)));
  return {
    quality,
    /** Whether there is anything to draw with; asks for the people the first time. */
    open: (items, fine = false) => { if (!renderer() || studio?.broken) return false; shop().want(items, fine); return true; },
    async finish(items) { quality.pin(); if (renderer()) { shop().want(items, true); await studio.done(); } },
    /** Whether both halves of somebody are cut. */
    has: (key, bodyKey = key) => ready.has(`${key}:head`) && ready.has(`${bodyKey}:body`),
    get left() { return studio?.left ?? 0; },
    /** Meshes of a set, sent to the card the first time they are asked for. */
    prop(key, make) { let p = props.get(key); if (!p) props.set(key, (p = R.prop(make()))); return p; },
    /** One person as `draw` takes them, or null until both halves are cut. `move` is a 4x4 over the whole pose; `tint(name, colour)` changes a part's colour, or null leaves it off; `shade` darkens all of it. */
    person(key, rig, q, { move = null, tint = null, shade = null, bodyKey = key, ...more } = {}) {
      const head = ready.get(`${key}:head`), body = ready.get(`${bodyKey}:body`); if (!head || !body) return null;
      const worn = (parts) => (!tint && !shade ? { parts } : { parts: parts.flatMap((p) => { let c = tint ? tint(p.name, p.tint) : p.tint; if (!c) return []; if (shade) c = c.map((v, i) => (i < 3 ? v * shade[i] : v)); return [{ ...p, tint: c }]; }) });
      return { body: head.body, bones: bonesOf(rig, q, move), dress: [worn(head.body.parts), worn(body.body.parts)], face: body.body.person.hands.fist ? faceOf(q).fill(0, 12, 14) : faceOf(q) /* hands cut as fists are not closed again */, ...(shade ? { iris: head.body.iris.map((v, i) => v * shade[i]) } : {}), ...more };
    },
    /** Draws a frame and lays it over the whole of `ctx`. */
    show(ctx, w, h, scene) {
      const q = quality.frame(h, globalThis.performance?.now() ?? 0), H = max(2, round(q.lines / 2) * 2), W = max(2, round((w * H) / h / 2) * 2);
      R.draw({ ...scene, people: scene.people.filter(Boolean), quality: q, mirror: q.mirror && scene.mirror !== false, width: W, height: H });
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(canvas, 0, 0, w, h);
    },
  };
}

// ---- matrices, column by column
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const at = (x, y, z, s = 1, yaw = 0) => { const [a, b, c] = Array.isArray(s) ? s : [s, s, s], C = cos(yaw), S = sin(yaw); return new Float32Array([C * a, 0, -S * a, 0, 0, b, 0, 0, S * c, 0, C * c, 0, x, y, z, 1]); };
/** Turned by `a` round the level line through `p` that points along `yaw`: what falls over falls round this. */
export const tip = (p, yaw, a) => { const u = [cos(yaw), 0, -sin(yaw)], c = cos(a), s = sin(a), k = 1 - c, R = [u[0] * u[0] * k + c, u[2] * s, u[0] * u[2] * k, 0, -u[2] * s, c, u[0] * s, 0, u[0] * u[2] * k, -u[0] * s, u[2] * u[2] * k + c, 0]; return new Float32Array([...R, ...[0, 1, 2].map((r) => p[r] - R[r] * p[0] - R[4 + r] * p[1] - R[8 + r] * p[2]), 1]); };
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
export const BIG = 100; // flat things are cut this many times over and drawn as much smaller: a corner is kept to a twentieth of a centimetre, which shows on a disc one across
/** A flat thing at `p` turned to the eye, `sx` by `sy`. */
export const facing = (p, eye, sx, sy = sx, roll = 0) => { const z = unit(sub(eye, p)), x0 = unit(cross([0, 1, 0], z)), y0 = cross(z, x0), C = cos(roll), S = sin(roll), x = x0.map((v, i) => v * C + y0[i] * S), y = y0.map((v, i) => v * C - x0[i] * S); return new Float32Array([...x.map((v) => v * sx / BIG), 0, ...y.map((v) => v * sy / BIG), 0, ...z, 0, ...p, 1]); };
/** A flat thing standing from `a` to `b` (its y from 0 to 1), as wide as `s`, turned about that line to the eye. */
export const along = (a, b, eye, s) => { const y = sub(b, a), x = unit(cross(y, sub(eye, a))), z = unit(cross(x, y)); return new Float32Array([...x.map((v) => v * s / BIG), 0, ...y.map((v) => v / BIG), 0, ...z, 0, ...a, 1]); };
export function bonesOf(rig, q, move = null) { const m = new Float32Array(poseOf(rig, q)); if (move) for (let i = 0; i < m.length; i += 16) m.set(mul(move, m.subarray(i, i + 16)), i); return m; }
/** Where a point of a person as sculpted is in the room, by the bone it hangs on (rig.mjs BONES' place). */
export const on = (bones, bone, p) => { const k = 16 * bone; return [0, 1, 2].map((r) => bones[k + r] * p[0] + bones[k + 4 + r] * p[1] + bones[k + 8 + r] * p[2] + bones[k + 12 + r]); };

// ---- solid things, a vertex as the sculptor has them: position, normal, crevice, colour, the world's own bone
export function build() {
  const V = [], I = [], put = (p, n, a, c) => { V.push(...p, ...n, a, ...c, 0, 0, 0, 1, 0, 0); return V.length / 16 - 1; };
  const grid = (nu, nv, f) => { const o = V.length / 16; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const { p, n, a = 1, c } = f(i / nu, j / nv); put(p, n, a, c); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = o + j * (nu + 1) + i; I.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); } return api; };
  const api = {
    grid, count: () => I.length / 3,
    quad: (o, u, v, c, a = [1, 1, 1, 1]) => { const n = unit(cross(u, v)); return grid(1, 1, (s, t) => ({ p: o.map((x, i) => x + u[i] * s + v[i] * t), n, c, a: a[(t ? 2 : 0) + (s ? 1 : 0)] })); },
    /** A box about `c`, half as big as `h`, turned by `yaw`. */
    box: (c, h, k, yaw = 0) => { const C = cos(yaw), S = sin(yaw), to = (v) => [v[0] * C + v[2] * S, v[1], v[2] * C - v[0] * S]; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = [0, 0, 0], w = [0, 0, 0], n = [0, 0, 0]; u[(a + 1) % 3] = 1; w[(a + 2) % 3] = 1; n[a] = s; const N = to(n); grid(1, 1, (i, j) => ({ p: to(h.map((q, d) => q * (n[d] + u[d] * (2 * i - 1) + w[d] * (2 * j - 1)))).map((q, d) => q + c[d]), n: N, c: k })); } return api; },
    ball: (c, r, k, nu = 10, nv = 7) => { const R = Array.isArray(r) ? r : [r, r, r]; return grid(nu, nv, (u, v) => { const a = u * 2 * PI, b = (v - 0.5) * PI, d = [cos(b) * sin(a), sin(b), cos(b) * cos(a)]; return { p: d.map((q, i) => c[i] + q * R[i]), n: unit(d.map((q, i) => q / R[i])), c: k }; }); },
    /** A bar from `a` to `b`, `ra` thick at one end and `rb` at the other. */
    bar: (a, b, ra, rb, k, n = 8) => { const d = unit(sub(b, a)), x = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), y = cross(d, x); return grid(n, 1, (u, v) => { const t = u * 2 * PI, m = x.map((q, i) => q * cos(t) + y[i] * sin(t)), r = v ? rb : ra; return { p: m.map((q, i) => (v ? b : a)[i] + q * r), n: m, c: k }; }); },
    mesh: (mat = 22) => ({ V: new Float32Array(V), I: new Uint32Array(I), mat }),
  };
  return api;
}
/** Flat things of light or air, BIG across: a round glow, a star of four points, a beam (y from 0 to 1), a bank of mist. */
export const AIR = {
  glow: () => [build().grid(24, 8, (u, v) => ({ p: [BIG * sin(u * 2 * PI) * v, BIG * cos(u * 2 * PI) * v, 0], n: [0, 0, 1], c: [1, 1, 1], a: (1 - v) ** 2 })).mesh(24)],
  star: () => [build().grid(32, 4, (u, v) => { const r = 0.14 + 0.86 * Math.abs(cos(u * 4 * PI)) ** 9; return { p: [BIG * sin(u * 2 * PI) * v * r, BIG * cos(u * 2 * PI) * v * r, 0], n: [0, 0, 1], c: [1, 1, 1], a: (1 - v) ** 1.3 }; }).mesh(24)],
  beam: () => [build().grid(12, 12, (u, v) => ({ p: [BIG * (u - 0.5) * 2 * (0.12 + 0.88 * v), BIG * v, 0], n: [0, 0, 1], c: [1, 1, 1], a: (0.5 + 0.5 * cos((u - 0.5) * 2 * PI)) * (1 - v) ** 1.4 })).mesh(24)],
  mist: () => [build().grid(40, 10, (u, v) => { const x = (u - 0.5) * 2, up = 0.62 + 0.38 * sin(u * 19 + 1) * sin(u * 7.3); return { p: [BIG * x, BIG * v, 0], n: [0, 0, 1], c: [1, 1, 1], a: smooth(1, 0.55, Math.abs(x)) * smooth(0, 0.3, v) * smooth(1, 0.2, v / up) }; }).mesh(24)],
};

// ---- feet
/** Two feet standing at the two `goals` ([x, z] in the room). */
export const planted = (goals) => goals.map(([x, z]) => ({ x, z, fx: x, fz: z, k: 1 }));
/** Feet follow their goals a step at a time: one goes when it is `slack` from where it should be and the other is down, and takes `gait` seconds. A long way at once is a cut, not a walk. */
export function stepFeet(feet, goals, dt, gait = 0.17, slack = 5) {
  const off = feet.map((f, i) => hypot(goals[i][0] - f.x, goals[i][1] - f.z));
  feet.forEach((f, i) => {
    if (off[i] > 130) { Object.assign(f, { x: goals[i][0], z: goals[i][1], k: 1 }); return; }
    if (f.k >= 1 && off[i] > slack && feet[1 - i].k >= 1 && off[i] >= off[1 - i]) Object.assign(f, { k: 0, fx: f.x, fz: f.z });
    if (f.k < 1) { f.k = min(1, f.k + dt / gait); const e = f.k * f.k * (3 - 2 * f.k); f.x = f.fx + (goals[i][0] - f.fx) * e; f.z = f.fz + (goals[i][1] - f.fz) * e; }
  });
}
/** Those feet as a pose's `foot`, for a body at x, z turned by yaw. */
export const footing = (feet, rig, x, z, yaw, lift = 7) => feet.map((f, i) => { const G = rig.scale, dx = (f.x - x) / G, dz = (f.z - z) / G, s = i ? 1 : -1, a = rig.ankle(s), lx = dx * cos(yaw) - dz * sin(yaw), lz = dx * sin(yaw) + dz * cos(yaw), up = f.k < 1 ? sin(PI * f.k) : 0; return { x: (lx - a[0]) * s, y: lift * up, z: lz - a[2], p: 0.25 * up }; });
/** The other way: where a point beside a body (its own right and ahead) is on the floor. */
export const beside = (x, z, yaw, side, ahead) => [x + side * cos(yaw) + ahead * sin(yaw), z - side * sin(yaw) + ahead * cos(yaw)];

// ---- what is coming
/** The song cycles of every hit a score predicts, by the drum's role ('pulse' a kick, 'impact' a snare), in order. */
export const dueOf = (score, slotOf, role) => [...new Set(comingOf(score, -1e-6, score.total ?? 0).filter((c) => c.role === role && slotOf[c.part] === 'impulse').map((c) => c.cycle))].sort((a, b) => a - b);
/** Seconds until the next of them, from `cycle`. */
export function untilNext(due, cycle, cps) { let a = 0, b = due.length; while (a < b) { const m = (a + b) >> 1; if (due[m] <= cycle + 1e-6) a = m + 1; else b = m; } return a < due.length ? (due[a] - cycle) / cps : Infinity; }
