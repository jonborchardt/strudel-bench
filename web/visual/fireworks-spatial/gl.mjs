// fireworks-spatial's renderer, over glkit.mjs. A frame: the whole display upside down at half size, for the water; then
// the sky, the land, what is solid, the water, and over them smoke and light; the bloom and the print. A pure function
// of the view it is handed (fireworks-spatial.mjs viewOf). No WebGL2 or no float targets: null, and the world paints flat.
import { createKit, random, sheet } from '../glkit.mjs';
import * as SH from './shaders.mjs';
import * as M from '../kaiju-spatial/meshes.mjs';

const STARS = 400, KINDS = { box: 0, tube: 1, ball: 2 };
/** Evenly over a ball (a sunflower's spiral), in a mixed order so the first n of them are even too; the fourth number is each star's own. */
export function starts(n, r = random(9)) {
  const all = Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * q, y, Math.sin(a) * q, r()]; });
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return new Float32Array(all.flat());
}

export function createGL() {
  const kit = createKit('fireworks-spatial', { sky: SH.SKY, land: SH.LAND, water: SH.WATER, solid: SH.SOLID, puff: SH.PUFF, line: SH.LINE, star: SH.STAR, print: SH.PRINT }, ['uRefl', 'uShad', 'uN'], ['uShM']);
  if (!kit) return null;
  const { canvas, gl, use, buffer, attrs, send, quad, full, into, tex, targets, finish, noise } = kit;
  noise(7, random(5));
  const mesh = (m) => ({ V: buffer(m.V), N: buffer(m.N), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length }), meshes = { box: mesh(M.box()), tube: mesh(M.tube(10)), ball: mesh(M.ball(10)) };
  const strip = sheet(1, 9), S = { V: buffer(strip.V), I: buffer(strip.I, gl.ELEMENT_ARRAY_BUFFER), n: strip.I.length }, dirs = buffer(starts(STARS));
  const far = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 0, 1]), letters = 'ABCDE'; // a moon shadow map that covers nothing: everything stands in the moonlight
  const inst = (b, size) => Array.from({ length: size / 4 }, (_, i) => [`i${letters[i]}`, b, 4, size, i * 4, 1]);
  let still = null, place = null; // what never moves, sent once

  return {
    canvas,
    get lost() { return gl.isContextLost(); },
    render(v, w, h, mirror = true) {
      const T = targets(w, h, true);
      if (still !== v.land) { still = v.land; for (const b of place?.all ?? []) gl.deleteBuffer(b); const m = mesh(still.mesh), L = buffer(still.lines), solids = Object.entries(still.solids).filter(([, a]) => a.length).map(([k, a]) => [k, buffer(a), a.length / 20]); place = { m, L, solids, all: [m.V, m.N, m.I, L, ...solids.map((x) => x[1])] }; }
      const u = { uEye: v.eye, uRt: v.right, uUp: v.up, uFw: v.fwd, uFoc: v.foc, uAsp: w / h, uNear: 0.006, uPxH: h, uT: v.t, uMir: 1, uCast: 0, uFog: v.fog, uMoon: v.moon, uMoonC: v.moonC, uAmb: v.amb, uGlowC: v.glowC, uLow: v.low, uShM: far, uL: v.lamps, uLc: v.lampC, uLn: v.lampN, uBr: [1, 1, 1], uShad: 2, uRefl: 1, uN: 7 };
      const moving = Object.entries(v.solids).filter(([, a]) => a.length).map(([k, a]) => [k, send(k, a), a.length / 20]);
      const quads = (name, b, size, n, more) => { if (!n) return; attrs(use(name, { ...u, ...more }), [['aV', quad, 2], ...inst(b, size)]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
      const puffs = send('puffs', v.puffs), lines = send('lines', v.lines);
      const scene = (more, res) => {
        gl.depthMask(false); gl.disable(gl.DEPTH_TEST); full(use('sky', { ...u, ...more, uRes: res })); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        attrs(use('land', { ...u, ...more }), [['aP', place.m.V, 3], ['aN', place.m.N, 3]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, place.m.I); gl.drawElements(gl.TRIANGLES, place.m.n, gl.UNSIGNED_INT, 0);
        for (const [k, b, n] of [...place.solids, ...moving]) { const m = meshes[k]; attrs(use('solid', { ...u, ...more, uMesh: KINDS[k] }), [['aV', m.V, 3], ['aN', m.N, 3], ...inst(b, 20)]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, n); }
      };
      const light = (more) => {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        quads('puff', puffs, 12, v.puffs.length / 12, more); quads('line', place.L, 16, still.lines.length / 16, more); quads('line', lines, 16, v.lines.length / 16, more);
        if (v.bursts.length) { attrs(use('star', { ...u, ...more }), [['aV', S.V, 2], ['iA', dirs, 4, 4, 0, 1]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, S.I); for (const { n, ...b } of v.bursts) { use('star', b); gl.drawElementsInstanced(gl.TRIANGLES, S.n, gl.UNSIGNED_INT, 0, Math.min(n, STARS)); } }
        gl.disable(gl.BLEND); gl.depthMask(true);
      };

      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 1); tex(1, null); tex(2, null);
      if (mirror) { const m = { uMir: -1, uPxH: h / 2 }; into(T.refl); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); scene(m, [T.refl.w, T.refl.h]); light(m); gl.bindFramebuffer(gl.FRAMEBUFFER, null); tex(1, T.refl.t); }
      into(T.scene); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); scene({}, [w, h]);
      attrs(use('water', { ...u, uRes: [w, h], uRing: v.rings, uRingC: v.ringC, uHasR: mirror ? 1 : 0 }), [['aV', quad, 2]]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      tex(1, null); light({}); finish(v.t, v.expo);
    },
  };
}
