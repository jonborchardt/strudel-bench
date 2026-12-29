// What the worlds drawn with rasterised geometry in WebGL2 share (permafrost-spatial, accretion-spatial,
// tunnel-spatial): a context on
// an OffscreenCanvas of its own, programs, buffers, targets, and the end of every frame (four samples a pixel in
// linear light, then bloom and print). A world brings its shaders and draws its scene between begin() and finish().
import { DOWN, BLUR } from './monolith/gl.mjs';

/** A strip of squares over [0,1] x [0,1]: across, and round. */
export const sheet = (n, m) => { const V = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) V.push(i / n, j / m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } return { V: new Float32Array(V), I: new Uint32Array(I) }; };
/** A seeded generator (mulberry32) for what a renderer builds once. */
export const random = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/**
 * A world's quality setting: `levels` { name: { lines, ... } }, how many lines it is drawn at (never more than the canvas
 * has). Kept in localStorage under `strudel:<name>-quality`; live play may back off from it (adaptive), down to half the
 * lines, when frames run slow. An export pins the last level: the world calls `pin()` in prepare and `unpin()` in release.
 */
export function createQuality(name, levels, first) {
  const names = Object.keys(levels), key = `strudel:${name}-`, store = (k, v) => { try { globalThis.localStorage?.setItem(key + k, v); } catch { /* not kept */ } };
  let level = first, adaptive = true, pinned = null, scale = 1, slow = 0, last = 0;
  try { const l = globalThis.localStorage?.getItem(key + 'quality'); if (levels[l]) level = l; adaptive = globalThis.localStorage?.getItem(key + 'adaptive') !== '0'; } catch { /* a worker, Node: the defaults */ }
  return {
    levels: names,
    get level() { return pinned ?? level; }, set level(l) { if (!levels[l]) return; if (pinned) { pinned = l; return; } level = l; scale = 1; slow = 0; store('quality', l); },
    get adaptive() { return adaptive; }, set adaptive(on) { adaptive = !!on; scale = 1; slow = 0; store('adaptive', on ? '1' : '0'); },
    pin(l) { pinned = levels[l] ? l : names.at(-1); }, unpin() { pinned = null; },
    /** This frame's level and lines, for a canvas `h` tall; `now` in ms is how it learns the frames are slow. */
    frame(h, now) {
      const dt = now - last; last = now;
      if (adaptive && !pinned && dt < 200) { slow = Math.max(-60, Math.min(30, slow + (dt > 27 ? 1 : dt < 18 ? -0.25 : 0))); if (slow > 20) { scale = Math.max(0.5, scale - 0.1); slow = 0; } else if (slow < -40) { scale = Math.min(1, scale + 0.1); slow = 0; } }
      const q = levels[pinned ?? level]; return { ...q, lines: Math.max(2, Math.round(Math.min(q.lines, h) * (pinned || !adaptive ? 1 : scale))) };
    },
  };
}

const VERT = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

/** `sources`: { name: [vertex, fragment] }, `print` among them; `ints` the sampler uniforms, `mats` the 4x4s. Null where there is no WebGL2 or no float targets. */
export function createKit(name, sources, ints = [], mats = []) {
  if (typeof OffscreenCanvas === 'undefined') return null;
  let canvas, gl;
  try { canvas = new OffscreenCanvas(2, 2); gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); } catch { return null; }
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const prog = ([v, f]) => {
    const P = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(P, s); return s; });
    gl.linkProgram(P); return { P, sh, loc: new Map(), ok: undefined };
  };
  const progs = Object.fromEntries(Object.entries({ ...sources, down: [VERT, DOWN], blur: [VERT, BLUR] }).map(([k, s]) => [k, prog(s)])); // all started before any is asked for, so the driver builds them side by side
  const side = gl.getExtension('KHR_parallel_shader_compile');
  /** Whether every program has been built, without waiting for it: use() waits, which the first time is seconds. */
  const built = () => !side || Object.values(progs).every((p) => p.ok || gl.getProgramParameter(p.P, side.COMPLETION_STATUS_KHR));
  const at = (p, k) => { let l = p.loc.get(k); if (l === undefined) { l = gl.getUniformLocation(p.P, k); p.loc.set(k, l); } return l; };
  const INTS = new Set([...ints, 'uSrc', 'uBloomA', 'uBloomB', 'uLn']), MATS = new Set(mats);
  const set = (p, u) => { for (const k in u) { const l = at(p, k), v = u[k]; if (l === null) continue; if (INTS.has(k)) gl.uniform1i(l, v); else if (typeof v === 'number') gl.uniform1f(l, v); else if (MATS.has(k)) gl.uniformMatrix4fv(l, false, v); else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v); } };
  const use = (n, u = {}) => {
    const p = progs[n];
    if (p.ok === undefined) { p.ok = gl.getProgramParameter(p.P, gl.LINK_STATUS); if (!p.ok) throw new Error(`[${name}] ${n}: ${p.sh.map((s) => gl.getShaderInfoLog(s)).join('\n')}${gl.getProgramInfoLog(p.P)}`); }
    gl.useProgram(p.P); set(p, u); return p;
  };

  // ---- buffers: `attrs` binds each program's attributes itself, by name, so one buffer set serves several programs
  const buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  let bound = [];
  const attrs = (p, list) => { // [name, buffer, size, stride, offset, divisor]
    for (const i of bound) { gl.disableVertexAttribArray(i); gl.vertexAttribDivisor(i, 0); } bound = [];
    for (const [n, b, size, stride = 0, off = 0, div = 0] of list) { const i = gl.getAttribLocation(p.P, n); if (i < 0) continue; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, div); bound.push(i); }
  };
  const live = {}; // instances, sent each frame
  const send = (key, arr) => { const b = live[key] ??= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW); return b; };
  const tri = buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), quad = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  const full = (p) => { attrs(p, [['p', tri, 2]]); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  // ---- targets
  const texture = (w, h, inner, fmt, type, filter, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const frame = (w, h, { tex, samples = 0, depth = false, w16 = true } = {}) => {
    const f = gl.createFramebuffer(), rb = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (samples) { const r = gl.createRenderbuffer(); rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); }
    else { tex ??= w16 ? texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR) : texture(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.REPEAT); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); }
    if (depth) { const r = gl.createRenderbuffer(); rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
    return { f, t: tex, w, h, free() { gl.deleteFramebuffer(f); if (tex) gl.deleteTexture(tex); rb.forEach((r) => gl.deleteRenderbuffer(r)); } };
  };
  const into = (T) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.f : null); gl.viewport(0, 0, T ? T.w : canvas.width, T ? T.h : canvas.height); };
  const tex = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  let T = null;
  /** The targets at this size; `mirror` adds a half-size one with depth (T.refl). */
  const targets = (w, h, mirror = false) => {
    if (T?.w === w && T.h === h) return T; if (T) for (const x of T.all) x.free();
    canvas.width = w; canvas.height = h; const q = (d) => [Math.max(2, w >> d), Math.max(2, h >> d)];
    T = { w, h, scene: frame(w, h, { samples: Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), depth: true }), flat: frame(w, h), a0: frame(...q(2)), a1: frame(...q(2)), b0: frame(...q(4)), b1: frame(...q(4)) };
    if (mirror) T.refl = frame(...q(1), { depth: true });
    T.all = [T.scene, T.flat, T.a0, T.a1, T.b0, T.b1, ...(mirror ? [T.refl] : [])]; return T;
  };
  /** The scene, resolved, with its bloom, printed onto the canvas. */
  const finish = (t, expo) => {
    const { w, h } = T;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.scene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const pass = (n, dst, src, more) => { into(dst); tex(0, src.t); full(use(n, { uRes: [dst.w, dst.h], uSrc: 0, ...more })); };
    pass('down', T.a0, T.flat, { uThresh: 0.75 }); pass('down', T.b0, T.a0, { uThresh: 0 });
    for (const [x, y] of [[T.a0, T.a1], [T.b0, T.b1]]) { pass('blur', y, x, { uDir: [1 / x.w, 0] }); pass('blur', x, y, { uDir: [0, 1 / x.h] }); }
    into(null); tex(0, T.flat.t); tex(1, T.a0.t); tex(2, T.b0.t); full(use('print', { uRes: [w, h], uT: t, uExpo: expo, uSrc: 0, uBloomA: 1, uBloomB: 2 }));
  };
  /** White noise in three dimensions on a texture unit, smoothed as it is read. */
  const noise = (unit, r) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, 32, 32, 32, 0, gl.RED, gl.FLOAT, new Float32Array(32768).map(r));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  };
  return { canvas, gl, use, built, buffer, attrs, send, quad, full, texture, frame, into, tex, targets, finish, noise };
}
