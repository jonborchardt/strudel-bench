// permafrost-spatial's renderer: one WebGL2 context on an OffscreenCanvas of its own, drawing real geometry. A frame:
//   the moon's shadow map; the land mirrored in the ice (half size); the scene at four samples a pixel in linear light:
//   sky, land, trees, ice, the fractures inside it and where they break the surface, frost, light and snow in the air;
//   then the bloom and the print. A pure function of the view it is handed (permafrost-spatial.mjs viewOf), so a seek,
//   an export and a live play agree. No WebGL2 or no float targets: createGL returns null and the world paints flat.
import { DOWN, BLUR } from '../monolith/gl.mjs';
import * as SH from './shaders.mjs';
import { ground, mountains, pine, forest, shoreLine } from './land.mjs';

const VERT = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const SHADOW = 2048, NEAR = 34, FLAKES = 11000; // NEAR: past it a tree's boughs are bent in fewer places

export function createGL() {
  if (typeof OffscreenCanvas === 'undefined') return null;
  let canvas, gl;
  try { canvas = new OffscreenCanvas(2, 2); gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); } catch { return null; }
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const prog = ([v, f]) => {
    const P = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(P, s); return s; });
    gl.linkProgram(P); return { P, sh, loc: new Map(), ok: undefined };
  };
  const SRC = { sky: SH.SKY, land: SH.LAND, tree: SH.TREE, ice: SH.ICE, sheet: SH.SHEET, seam: SH.SEAM, frost: SH.FROST, shaft: SH.SHAFT, flake: SH.FLAKE, puff: SH.PUFF, bake: SH.BAKE, print: SH.PRINT, down: [VERT, DOWN], blur: [VERT, BLUR] };
  const progs = Object.fromEntries(Object.entries(SRC).map(([k, s]) => [k, prog(s)])); // all started before any is asked for, so the driver builds them side by side
  const use = (name, u = {}) => {
    const p = progs[name];
    if (p.ok === undefined) { p.ok = gl.getProgramParameter(p.P, gl.LINK_STATUS); if (!p.ok) throw new Error(`[permafrost-spatial] ${name}: ${p.sh.map((s) => gl.getShaderInfoLog(s)).join('\n')}${gl.getProgramInfoLog(p.P)}`); }
    gl.useProgram(p.P); set(p, u); return p;
  };
  const at = (p, k) => { let l = p.loc.get(k); if (l === undefined) { l = gl.getUniformLocation(p.P, k); p.loc.set(k, l); } return l; };
  const INTS = new Set(['uTex', 'uRefl', 'uShad', 'uShore', 'uSrc', 'uBloomA', 'uBloomB', 'uLn']);
  const set = (p, u) => { for (const k in u) { const l = at(p, k), v = u[k]; if (l === null) continue; if (INTS.has(k)) gl.uniform1i(l, v); else if (typeof v === 'number') gl.uniform1f(l, v); else if (k === 'uSun' || k === 'uShM') gl.uniformMatrix4fv(l, false, v); else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v); } };

  // ---- buffers: `mesh` binds each program's attributes itself, by name, so one buffer set serves several programs
  const buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  let bound = [];
  const attrs = (p, list) => { // [name, buffer, size, stride, offset, divisor]
    for (const i of bound) { gl.disableVertexAttribArray(i); gl.vertexAttribDivisor(i, 0); } bound = [];
    for (const [name, b, size, stride = 0, off = 0, div = 0] of list) { const i = gl.getAttribLocation(p.P, name); if (i < 0) continue; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, div); bound.push(i); }
  };
  const tri = buffer(new Float32Array([-1, -1, 3, -1, -1, 3])), quadB = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])), iceB = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const strip = buffer(new Float32Array(Array.from({ length: 9 }, (_, i) => [0, i / 8, 1, i / 8]).flat())); // a sheet, cut across its depth: the surface bends it
  const full = (p) => { attrs(p, [['p', tri, 2]]); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const live = {}; // instances, sent each frame
  const send = (name, arr) => { const b = live[name] ??= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW); return b; };
  const flakes = new Float32Array(FLAKES * 4); { let a = 7; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; for (let i = 0; i < flakes.length; i++) flakes[i] = r(); }
  const flakeB = buffer(flakes), pines = [pine(true), pine(false)].map((m) => ({ V: buffer(m.V), B: buffer(m.B), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length }));
  let land = null; // the seed's own place

  // ---- targets
  const texture = (w, h, inner, fmt, type, filter, wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const frame = (w, h, { tex, colour, samples = 0, depth = false, w16 = true } = {}) => {
    const f = gl.createFramebuffer(), rb = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (samples) { const r = gl.createRenderbuffer(); rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); }
    else { tex ??= w16 ? texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR) : texture(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.REPEAT); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); }
    if (depth) { const r = gl.createRenderbuffer(); rb.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); }
    return { f, t: tex, w, h, free() { gl.deleteFramebuffer(f); if (tex) gl.deleteTexture(tex); rb.forEach((r) => gl.deleteRenderbuffer(r)); } };
  };
  const into = (T) => { gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.f : null); gl.viewport(0, 0, T ? T.w : canvas.width, T ? T.h : canvas.height); };
  const tex = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const detail = frame(1024, 1024, { w16: false });
  into(detail); full(use('bake', { uRes: [1024, 1024] })); tex(0, detail.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); // the ice is seen at a graze: without it the detail blurs to nothing a few metres off
  const shadT = texture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadT, 0); gl.drawBuffers([gl.NONE]);
  let T = null;
  const targets = (w, h) => {
    if (T?.w === w && T.h === h) return; if (T) for (const x of T.all) x.free();
    canvas.width = w; canvas.height = h; const q = (d) => [Math.max(2, w >> d), Math.max(2, h >> d)];
    T = { w, h, scene: frame(w, h, { samples: Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), depth: true }), flat: frame(w, h), refl: frame(...q(1), { depth: true }), a0: frame(...q(2)), a1: frame(...q(2)), b0: frame(...q(4)), b1: frame(...q(4)) };
    T.all = [T.scene, T.flat, T.refl, T.a0, T.a1, T.b0, T.b1];
  };
  /** The moon's own camera: a square of `r` metres ahead of the eye, moved by whole texels so shadows do not crawl. */
  const moonCam = (v, r) => {
    const d = v.moon, rt = [d[2], 0, -d[0]], l = Math.hypot(rt[0], rt[2]); rt[0] /= l; rt[2] /= l; const up = [d[1] * rt[2] - d[2] * rt[1], d[2] * rt[0] - d[0] * rt[2], d[0] * rt[1] - d[1] * rt[0]];
    const c = [v.eye[0] + v.flat[0] * r * 0.62, 0, v.eye[2] + v.flat[1] * r * 0.62], step = (2 * r) / SHADOW, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sx = Math.round(dot(c, rt) / step) * step, sy = Math.round(dot(c, up) / step) * step, D = 150;
    return { c, m: new Float32Array([rt[0] / r, up[0] / r, -d[0] / D, 0, rt[1] / r, up[1] / r, -d[1] / D, 0, rt[2] / r, up[2] / r, -d[2] / D, 0, -sx / r, -sy / r, dot(c, d) / D, 1]) };
  };
  const drawPines = (p, lists) => lists.forEach((b, k) => { if (!b.n) return; const m = pines[k]; attrs(p, [['aV', m.V, 4], ['aB', m.B, 4], ['iP', b.b, 4, 8, 0, 1], ['iQ', b.b, 4, 8, 4, 1]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, b.n); });
  const drawLand = (p) => { for (const m of land.meshes) { attrs(p, [['aP', m.P, 3], ['aN', m.N, 3]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); } };

  return {
    canvas,
    get lost() { return gl.isContextLost(); },
    /** Draw a view (permafrost-spatial.mjs viewOf) at w x h into the canvas. */
    render(v, w, h) {
      targets(w, h);
      if (land?.sd !== v.sd) {
        for (const m of land?.meshes ?? []) for (const b of [m.P, m.N, m.I]) gl.deleteBuffer(b);
        if (land) gl.deleteTexture(land.shore);
        const shore = texture(2048, 1, gl.R16F, gl.RED, gl.HALF_FLOAT, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 2048, 1, 0, gl.RED, gl.FLOAT, shoreLine(v.sd));
        land = { shore, sd: v.sd, trees: forest(v.sd), meshes: [ground(v.sd), mountains(v.sd)].map((m) => ({ P: buffer(m.P), N: buffer(m.N), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length })) };
      }
      // the trees in sight, near and far, and those whose shadow may fall in sight
      const near = [], far = [], cast = [], R = 62, sun = moonCam(v, R), side = (0.5 * w / h) / v.foc;
      for (const t of land.trees) {
        const dx = t.x - v.eye[0], dz = t.z - v.eye[2], D = dx * v.flat[0] + dz * v.flat[1], X = dx * v.right[0] + dz * v.right[2], dist = Math.hypot(dx, dz), left = v.sheds.get(t.id) ?? 1;
        const row = [t.x, t.y, t.z, t.h, t.turn, t.girth, t.bare, (0.84 + 0.16 * v.plaster) * left];
        if (D > -t.h && Math.abs(X) < Math.max(0, D) * side * 1.25 + t.h * 0.6 + 2 && dist < v.sight) (dist < NEAR ? near : far).push(...row);
        if (Math.hypot(t.x - sun.c[0], t.z - sun.c[2]) < R * 1.5 + 30) cast.push(...row);
      }
      const inst = (name, a) => ({ b: send(name, new Float32Array(a)), n: a.length / 8 }), N = inst('near', near), M = inst('far', far), C = inst('cast', cast);
      const u = { uEye: v.eye, uRt: v.right, uUp: v.up, uFw: v.fwd, uMoon: v.moon, uMoonC: v.moonC, uAmb: v.amb, uFogC: v.fogC, uFog: v.fog, uAir: v.air, uAsp: w / h, uFoc: v.foc, uMir: 1, uT: v.t, uCold: v.cold, uPxH: h, uTex: 0, uRefl: 1, uShad: 2, uShore: 3, uShM: sun.m, uSun: sun.m, uCast: 0, uL: v.lamps, uLc: v.lampC, uLn: v.lampN, uSk: v.rings, uGu: v.gusts };

      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 1);
      tex(0, detail.t); tex(1, detail.t); tex(2, null); tex(3, land.shore);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadF); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      drawPines(use('tree', { ...u, uCast: 1 }), [{ n: 0 }, C]); gl.disable(gl.POLYGON_OFFSET_FILL); tex(2, shadT);
      const sky = (more) => { gl.depthMask(false); gl.disable(gl.DEPTH_TEST); full(use('sky', { ...u, ...more })); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); };
      if (v.lake) { // what the ice mirrors
        into(T.refl); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const m = { uMir: -1, uPxH: h / 2 };
        sky({ ...m, uRes: [T.refl.w, T.refl.h] }); drawLand(use('land', { ...u, ...m })); drawPines(use('tree', { ...u, ...m }), [{ n: 0 }, N]); drawPines(use('tree', { ...u, ...m }), [{ n: 0 }, M]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); tex(1, T.refl.t);
      }
      into(T.scene); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      sky({ uRes: [w, h] }); drawLand(use('land', u));
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); drawPines(use('tree', u), [N, M]); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      let p = use('ice', { ...u, uRes: [w, h], uHasR: v.lake ? 1 : 0 }); attrs(p, [['p', iceB, 2]]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // everything after this adds to what is there (a colour already multiplied by its own cover), hides nothing and is hidden by the land
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const many = (name, key, base, count, arr, size, more = {}) => { const n = arr.length / size; if (!n) return; p = use(name, { ...u, ...more }); const b = send(key, arr), at = [['aV', base, 2]]; for (let i = 0; i * 4 < size; i++) at.push([['iA', 'iB', 'iC'][i], b, 4, size, i * 4, 1]); attrs(p, at); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, count, n); };
      many('sheet', 'cracks', strip, 18, v.cracks, 12); many('seam', 'cracks', quadB, 4, v.cracks, 12); many('frost', 'frost', quadB, 4, v.frost, 8);
      many('shaft', 'shafts', quadB, 4, v.shafts, 8); many('puff', 'puffs', quadB, 4, v.puffs, 8);
      const n = Math.round(FLAKES * v.snow.share); p = use('flake', { ...u, uSn: v.snow.at, uVel: v.snow.vel }); attrs(p, [['aV', quadB, 2], ['iA', flakeB, 4, 4, 0, 1]]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);

      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.scene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      const pass = (name, dst, src, more) => { into(dst); tex(0, src.t); full(use(name, { uRes: [dst.w, dst.h], uSrc: 0, ...more })); };
      pass('down', T.a0, T.flat, { uThresh: 0.75 }); pass('down', T.b0, T.a0, { uThresh: 0 });
      for (const [x, y] of [[T.a0, T.a1], [T.b0, T.b1]]) { pass('blur', y, x, { uDir: [1 / x.w, 0] }); pass('blur', x, y, { uDir: [0, 1 / x.h] }); }
      into(null); tex(0, T.flat.t); tex(1, T.a0.t); tex(2, T.b0.t); full(use('print', { uRes: [w, h], uT: v.t, uExpo: v.expo, uSrc: 0, uBloomA: 1, uBloomB: 2 }));
    },
  };
}
