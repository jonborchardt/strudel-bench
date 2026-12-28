// accretion-spatial's renderer: real geometry over glkit.mjs. A frame, at four samples a pixel in linear light: the sky
// and its stars, the bodies (spheres bent by what pulls on them, with depth), then all that is light or thin and hides
// nothing: orbits and trails, the discs from far to near, stones, waves, gas; the bloom and the print. A pure function
// of the view it is handed (accretion-spatial.mjs viewOf). No WebGL2 or no float targets: null, and the world paints flat.
import { createKit, sheet, random } from '../glkit.mjs';
import * as SH from './shaders.mjs';

const STARS = 7000, MOTES = 1400;

/** A sphere of six faces, `n` squares along each: points on the unit sphere, and triangles. */
export function ball(n) {
  const V = [], I = [];
  for (let f = 0; f < 6; f++) {
    const base = V.length / 3, ax = f >> 1, sg = f & 1 ? 1 : -1;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const p = [0, 0, 0]; p[ax] = sg; p[(ax + 1) % 3] = Math.tan((i / n - 0.5) * Math.PI / 2); p[(ax + 2) % 3] = Math.tan((j / n - 0.5) * Math.PI / 2); const l = Math.hypot(...p); V.push(p[0] / l, p[1] / l, p[2] / l); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  return { V: new Float32Array(V), I: new Uint32Array(I) };
}

export function createGL() {
  const kit = createKit('accretion-spatial', { sky: SH.SKY, star: SH.STAR, body: SH.BODY, disc: SH.DISC, wave: SH.WAVE, line: SH.LINE, puff: SH.PUFF, mote: SH.MOTE, print: SH.PRINT }, ['uN', 'uOn']);
  if (!kit) return null;
  const { canvas, gl, use, buffer, attrs, send, quad, full, into, targets, finish, noise } = kit;
  const mesh = (m) => ({ V: buffer(m.V), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length });
  const balls = [ball(72), ball(18)].map(mesh), discM = mesh(sheet(36, 160)), waveM = mesh(sheet(20, 128)), r = random(11);
  const stars = new Float32Array(STARS * 4); for (let i = 0; i < STARS; i++) { let z = r() * 2 - 1; const a = r() * Math.PI * 2; if (i % 2) z = (r() + r() + r() - 1.5) * 0.35; const q = Math.sqrt(1 - z * z); stars.set([q * Math.cos(a), q * Math.sin(a) - 0.35 * z, z, r()], i * 4); const l = Math.hypot(stars[i * 4], stars[i * 4 + 1], stars[i * 4 + 2]); for (let k = 0; k < 3; k++) stars[i * 4 + k] /= l; }
  const starB = buffer(stars), moteB = buffer(new Float32Array(MOTES * 4).map(r));
  noise(7, r); // a unit of its own, so nothing rebinds it

  return {
    canvas,
    get lost() { return gl.isContextLost(); },
    render(v, w, h) {
      const T = targets(w, h);
      const u = { uEye: v.eye, uRt: v.right, uUp: v.up, uFw: v.fwd, uAsp: w / h, uFoc: v.foc, uNear: v.near, uPxH: h, uT: v.t, uRes: v.res, uTen: v.tension, uWarm: v.warm, uCool: v.cool, uField: v.field, uSun: v.sun, uSunC: v.sunC, uAmb: v.amb, uN: 7, uL: v.lamps, uLc: v.lampC, uLn: v.lampN, uO: v.casts, uOn: v.castN, uLens: v.lens };
      /** `list` instances of a mesh (indexed) or of the quad, `size` numbers each, handed over as iA, iB, ... */
      const many = (name, m, key, list, size, more = {}) => {
        const n = list.length / size; if (!n) return;
        const p = use(name, { ...u, ...more }), b = list instanceof Float32Array ? send(key, list) : list.buffer, at = [['aV', m ? m.V : quad, name === 'body' ? 3 : 2]];
        for (let i = 0; i * 4 < size; i++) at.push([`i${'ABCDEFG'[i]}`, b, 4, size, i * 4, 1]); attrs(p, at);
        if (m) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, n); } else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      };
      gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 1);
      into(T.scene); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      full(use('sky', { ...u, uSize: [w, h], uGlow: v.glow }));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); many('star', null, '', { buffer: starB, length: STARS * 4 }, 4); gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); many('body', balls[0], 'near', v.near3, 28); many('body', balls[1], 'far', v.far3, 28); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.enable(gl.BLEND); gl.depthMask(false);
      many('line', null, 'lines', v.lines, 16);
      many('disc', discM, 'discs', v.discs, 12, { uW: v.waves, uTurn: v.turn, uShiver: v.shiver });
      many('wave', waveM, 'rings', v.rings, 12); many('puff', null, 'puffs', v.puffs, 12);
      for (const box of v.motes) many('mote', null, '', { buffer: moteB, length: MOTES * 4 }, 4, { uBox: box });
      finish(v.t, v.expo);
    },
  };
}
