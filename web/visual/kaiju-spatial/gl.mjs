// kaiju-spatial's renderer: real geometry over glkit.mjs. A frame: the moon's shadow map; the street mirrored in the wet
// road (half size); the scene at four samples a pixel in linear light, solid things first, then smoke, fire and light;
// the bloom and the print. A pure function of the view it is handed (kaiju-spatial.mjs viewOf). No WebGL2 or no float
// targets: null, and the world paints flat.
import { createKit, random } from '../glkit.mjs';
import * as SH from './shaders.mjs';
import * as M from './meshes.mjs';

const SHADOW = 2048;

export function createGL() {
  const kit = createKit('kaiju-spatial', { sky: SH.SKY, ground: SH.GROUND, house: SH.HOUSE, solid: SH.SOLID, puff: SH.PUFF, line: SH.LINE, bake: SH.BAKE, print: SH.PRINT }, ['uTex', 'uRefl', 'uShad', 'uN'], ['uShM']);
  if (!kit) return null;
  const { canvas, gl, use, buffer, attrs, send, quad, full, texture, frame, into, tex, targets, finish, noise } = kit;
  noise(7, random(5));
  const mesh = (m) => ({ V: buffer(m.V), N: buffer(m.N), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length });
  const meshes = { box: mesh(M.box()), tube: mesh(M.tube(14)), ball: mesh(M.ball(12)), shell: mesh(M.shell()) }, houseM = mesh(M.house()), KINDS = { box: 0, tube: 1, ball: 2, shell: 3 };
  const detail = frame(1024, 1024, { w16: false });
  into(detail); full(use('bake', { uRes: [1024, 1024] })); tex(0, detail.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  const shadT = texture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadT, 0); gl.drawBuffers([gl.NONE]);
  /** The moon's own camera: a square of `r` round a point, moved by whole texels so shadows do not crawl. */
  const moonCam = (d, c, r) => {
    const l = Math.hypot(d[2], d[0]), rt = [d[2] / l, 0, -d[0] / l], up = [d[1] * rt[2], d[2] * rt[0] - d[0] * rt[2], -d[1] * rt[0]], step = (2 * r) / SHADOW, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const sx = Math.round(dot(c, rt) / step) * step, sy = Math.round(dot(c, up) / step) * step, D = 5;
    return new Float32Array([rt[0] / r, up[0] / r, -d[0] / D, 0, rt[1] / r, up[1] / r, -d[1] / D, 0, rt[2] / r, up[2] / r, -d[2] / D, 0, -sx / r, -sy / r, dot(c, d) / D, 1]);
  };

  return {
    canvas,
    get lost() { return gl.isContextLost(); },
    render(v, w, h, mirror = true) {
      const T = targets(w, h, true), m4 = moonCam(v.moon, v.about, 1.9);
      const u = { uEye: v.eye, uRt: v.right, uUp: v.up, uFw: v.fwd, uFoc: v.foc, uAsp: w / h, uNear: 0.015, uPxH: h, uT: v.t, uMir: 1, uCast: 0, uFog: v.fog, uMoon: v.moon, uMoonC: v.moonC, uAmb: v.amb, uGlowC: v.glowC, uLow: v.low, uShM: m4, uL: v.lamps, uLc: v.lampC, uLn: v.lampN, uS: v.spots, uSd: v.spotD, uSc: v.spotC, uBk: v.bulk, uBr: v.bulkR, uTex: 0, uRefl: 1, uShad: 2, uN: 7, uVein: v.vein };
      const sent = Object.fromEntries(Object.entries(v.solids).map(([k, a]) => [k, { b: send(k, a), n: a.length / 20 }])), H = { b: send('houses', v.houses), n: v.houses.length / 16 }, letters = 'ABCDE';
      const inst = (b, size) => Array.from({ length: size / 4 }, (_, i) => [`i${letters[i]}`, b, 4, size, i * 4, 1]);
      const solids = (more) => {
        let p = use('house', { ...u, ...more }); attrs(p, [['aV', houseM.V, 4], ['aN', houseM.N, 3], ...inst(H.b, 16)]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, houseM.I); gl.drawElementsInstanced(gl.TRIANGLES, houseM.n, gl.UNSIGNED_INT, 0, H.n);
        for (const [k, s] of Object.entries(sent)) { if (!s.n) continue; const m = meshes[k]; p = use('solid', { ...u, ...more, uMesh: KINDS[k] }); attrs(p, [['aV', m.V, 3], ['aN', m.N, 3], ...inst(s.b, 20)]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, s.n); }
      };
      const many = (name, arr, size, more) => { const n = arr.length / size; if (!n) return; const p = use(name, { ...u, ...more }); attrs(p, [['aV', quad, 2], ...inst(send(name, arr), size)]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
      const sky = (more) => { gl.depthMask(false); gl.disable(gl.DEPTH_TEST); full(use('sky', { ...u, ...more })); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); };
      const light = (more) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); many('puff', v.puffs, 12, more); many('line', v.lines, 16, more); gl.disable(gl.BLEND); gl.depthMask(true); };

      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 1); tex(0, detail.t); tex(1, detail.t); tex(2, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadF); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); solids({ uCast: 1 }); gl.disable(gl.POLYGON_OFFSET_FILL); tex(2, shadT);
      if (mirror) { const m = { uMir: -1, uPxH: h / 2 }; into(T.refl); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); sky({ ...m, uRes: [T.refl.w, T.refl.h] }); solids(m); light(m); gl.bindFramebuffer(gl.FRAMEBUFFER, null); tex(1, T.refl.t); }
      into(T.scene); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); sky({ uRes: [w, h] }); solids({});
      attrs(use('ground', { ...u, uX: v.about[0], uRes: [w, h], uF: v.prints, uRing: v.ring, uShake: v.shake, uHasR: mirror ? 1 : 0 }), [['aV', quad, 2]]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      light({}); finish(v.t, v.expo);
    },
  };
}
