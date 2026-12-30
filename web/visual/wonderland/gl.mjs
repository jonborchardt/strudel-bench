// wonderland's renderer, over glkit.mjs. One frame is up to three pictures of the same kind: the room in the glass, the
// room beyond the gate, and the room we are in, which shows the other two where they belong. Each is drawn whole: the
// key light's shadow map, the scene at four samples a pixel in linear light, then the air (corners and hanging light, at
// half size). Then the lens and the print. A pure function of the view it is handed (wonderland.mjs viewOf).
import { createKit, random } from '../glkit.mjs';
import * as SH from './shaders.mjs';
import { meshes } from './meshes.mjs';
import { RECORD } from './rooms.mjs';

const SHADOW = 2048;

export function createGL() {
  const kit = createKit('wonderland', { thing: SH.THING, sky: SH.SKY, gate: SH.GATE, mote: SH.MOTE, grin: SH.GRIN, air: SH.AIR, mix: SH.MIX, print: SH.PRINT }, ['uN', 'uShad', 'uRefl', 'uView', 'uAir', 'uMesh'], ['uShM']);
  if (!kit) return null;
  const { canvas, gl, use, built, buffer, attrs, quad, full, texture, frame, into, tex, targets, noise } = kit;
  noise(7, random(5));
  const load = (m) => ({ V: buffer(m.V), N: buffer(m.N), U: buffer(m.U), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length });
  const M = Object.fromEntries(Object.entries(meshes()).map(([k, m]) => [k, load(m)]));
  const shadT = texture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadT, 0); gl.drawBuffers([gl.NONE]);
  /** The key light's camera: a square of `r` round a point, moved by whole texels so shadows do not crawl. */
  const keyCam = (d, c, r) => {
    const l = Math.hypot(d[2], d[0]) || 1, rt = [d[2] / l, 0, -d[0] / l], up = [d[1] * rt[2], d[2] * rt[0] - d[0] * rt[2], -d[1] * rt[0]], step = (2 * r) / SHADOW, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sx = Math.round(dot(c, rt) / step) * step, sy = Math.round(dot(c, up) / step) * step, D = r * 2.4;
    return new Float32Array([rt[0] / r, up[0] / r, -d[0] / D, 0, rt[1] / r, up[1] / r, -d[1] / D, 0, rt[2] / r, up[2] / r, -d[2] / D, 0, -sx / r, -sy / r, dot(c, d) / D, 1]);
  };
  const rooms = new Map(); // what is on the card of each room
  const loaded = (room) => {
    let g = rooms.get(room.key); if (g) { rooms.delete(room.key); rooms.set(room.key, g); return g; }
    g = { still: Object.entries(room.still).map(([k, l]) => ({ k, m: M[k], b: buffer(l.a), s: l.s })), sheets: room.sheets.map((s) => ({ m: load(s.mesh), b: buffer(s.inst) })) }; rooms.set(room.key, g);
    while (rooms.size > 4) { const [k, o] = rooms.entries().next().value; rooms.delete(k); for (const x of o.still) gl.deleteBuffer(x.b); for (const x of o.sheets) for (const b of [x.b, x.m.V, x.m.N, x.m.U, x.m.I]) gl.deleteBuffer(b); } return g;
  };
  const first = (s, x) => { let lo = 0, hi = s.length; while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < x) lo = m + 1; else hi = m; } return lo; };
  let out = null; const outs = (w, h) => { if (out?.w === w && out.h === h) return out; if (out) for (const x of out.all) x.free(); const r = [0, 1, 2].map(() => frame(w, h)), air = frame(Math.max(2, w >> 1), Math.max(2, h >> 1)); out = { w, h, r, air, all: [...r, air] }; return out; };

  return {
    canvas, rooms, built,
    get lost() { return gl.isContextLost(); },
    /** Put a room on the card before it is looked at. */
    ready(room) { loaded(room); },
    render(v, w, h, q) {
      const T = targets(w, h), O = outs(w, h);
      const pass = (view, dst, seen) => {
        const { room } = view, G = loaded(room), shM = keyCam(view.uKeyD, view.about, view.shade), u = { ...v.laws, ...view.u, uEye: view.eye, uRt: view.right, uUp: view.up, uFw: view.fwd, uKeyD: view.uKeyD, uShM: shM, uFoc: v.foc, uAsp: w / h, uPxH: h, uT: v.t, uN: 7, uShad: 2, uRefl: 1, uView: 3, uRes: [w, h] };
        const draw = (m, b, at, n, more) => { const p = use('thing', more); attrs(p, [['aV', m.V, 4], ['aN', m.N, 3], ['aU', m.U, 2], ...['iA', 'iB', 'iC', 'iD', 'iE', 'iF'].map((k, i) => [k, b, 4, RECORD, at * RECORD + i * 4, 1])]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, n); };
        const things = (cast, ahead) => { use('thing', { ...u, uCast: cast }); for (const x of G.still) { const a = first(x.s, view.s - room.back), b = first(x.s, view.s + ahead); if (b > a) draw(x.m, x.b, a, b - a, { uMesh: x.k === 'box' ? 1 : x.k === 'tube' ? 2 : 0 }); } if (!cast) for (const x of G.sheets) draw(x.m, x.b, 0, 1, { uMesh: 0 }); };
        gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 400); tex(2, null); tex(1, seen.glass?.t ?? null); tex(3, seen.gate?.t ?? null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadF); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); things(1, view.shade * 2 + 4); gl.disable(gl.POLYGON_OFFSET_FILL); tex(2, shadT);
        into(T.scene); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); full(use('sky', { ...u, uIn: room.inside ? 1 : 0 })); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); things(0, room.sight);
        if (seen.gate) { attrs(use('gate', u), [['aV', quad, 2]]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
        if (view.grin) { attrs(use('grin', { ...u, ...view.grin }), [['aV', quad, 2]]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        for (const m of view.motes) if (m.n > 0) { attrs(use('mote', { ...u, uMote: m.v, uTint: m.c }), [['aV', quad, 2]]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n); }
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.scene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        into(O.air); tex(0, T.flat.t); full(use('air', { ...u, uRes: [O.air.w, O.air.h], uSrc: 0, uSteps: q.steps })); into(dst); tex(4, O.air.t); full(use('mix', { uRes: [w, h], uSrc: 0, uAir: 4 })); gl.enable(gl.DEPTH_TEST);
      };
      const [m, g, r] = O.r, glass = v.glass ? (pass(v.glass, r, {}), r) : null, gate = v.gate ? (pass(v.gate, g, {}), g) : null; pass(v.main, m, { glass, gate });
      gl.disable(gl.DEPTH_TEST); const post = (n, dst, src, more) => { into(dst); tex(0, src.t); full(use(n, { uRes: [dst.w, dst.h], uSrc: 0, ...more })); }; post('down', T.a0, m, { uThresh: 1.0 }); post('down', T.b0, T.a0, { uThresh: 0 }); for (const [x, y] of [[T.a0, T.a1], [T.b0, T.b1]]) { post('blur', y, x, { uDir: [1 / x.w, 0] }); post('blur', x, y, { uDir: [0, 1 / x.h] }); }
      into(null); tex(0, m.t); tex(1, T.a0.t); tex(2, T.b0.t); full(use('print', { uRes: [w, h], uT: v.t, uExpo: v.expo, uLens: v.lens, uGrade: v.grade, uSrc: 0, uBloomA: 1, uBloomB: 2 })); tex(2, null);
    },
  };
}
