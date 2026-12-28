// tunnel-spatial's renderer: real geometry over glkit.mjs. A frame, at four samples a pixel in linear light: the wall
// and its ribs (with depth), then all that is light: fog, hoops, ribbons, sparks, glows, dust; the bloom and the print.
// A pure function of the view it is handed (tunnel-spatial.mjs viewOf). No WebGL2 or no float targets: null, and the
// world paints flat.
import { createKit, sheet, random } from '../glkit.mjs';
import * as SH from './shaders.mjs';

const MOTES = 700, ROUND = 192;
// a rib's outline, along the tunnel and in from the wall, from the side facing us to the far one; the third span is the strip of light
const RIB = [[-0.13, 0], [-0.13, 0.05], [-0.115, 0.065], [-0.085, 0.095], [-0.07, 0.11], [0.07, 0.11], [0.13, 0.05], [0.13, 0]];

/** The rib as a mesh of `n` squares round: V (round, along, inward), M (normal along, normal inward, 1 to 2 across the strip, else 0). */
export function ribMesh(n) {
  const V = [], M = [], I = [];
  for (let k = 1; k < RIB.length; k++) {
    const [x0, r0] = RIB[k - 1], [x1, r1] = RIB[k], l = Math.hypot(x1 - x0, r1 - r0), nx = -(r1 - r0) / l, nr = (x1 - x0) / l, base = V.length / 3;
    for (let i = 0; i <= n; i++) { V.push(i / n, x0, r0, i / n, x1, r1); for (let j = 0; j < 2; j++) M.push(nx, nr, k === 3 ? 1 + j : 0); }
    for (let i = 0; i < n; i++) { const a = base + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  return { V: new Float32Array(V), M: new Float32Array(M), I: new Uint32Array(I) };
}

export function createGL() {
  const kit = createKit('tunnel-spatial', { wall: SH.WALL, rib: SH.RIB, hoop: SH.HOOP, strand: SH.STRAND, puff: SH.PUFF, mote: SH.MOTE, print: SH.PRINT }, ['uN', 'uHn', 'uPn', 'uBn']);
  if (!kit) return null;
  const { canvas, gl, use, buffer, attrs, send, quad, into, targets, finish, noise } = kit, r = random(7);
  noise(7, random(11));
  const mesh = (m) => ({ V: buffer(m.V), M: m.M && buffer(m.M), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length }), built = new Map();
  const roundOf = (sides) => { const n = sides ? sides * Math.floor(ROUND / sides) : ROUND; if (!built.has(n)) built.set(n, { wall: mesh(sheet(n, 200)), rib: mesh(ribMesh(n)) }); return built.get(n); }; // an angular wall has its corners on vertices
  const hoopM = mesh(sheet(2, ROUND)), moteB = buffer(new Float32Array(MOTES * 4).map(r));

  return {
    canvas,
    get lost() { return gl.isContextLost(); },
    render(v, w, h) {
      const T = targets(w, h), M = roundOf(v.sides);
      const u = { uEye: v.eye, uRt: v.right, uUp: v.up, uFw: v.fwd, uAsp: w / h, uFoc: v.foc, uNear: 0.04, uPxH: h, uT: v.t, uX0: v.x0, uPath: v.path, uTwist: v.twist, uSides: v.sides, uSx: v.sx, uRad: v.radius, uIris: v.iris, uDens: v.dens, uGround: v.ground, uWob: v.wobble, uHue: v.hue, uHot: v.hot, uField: v.field, uFog: v.fog, uRib: v.ribs, uRib0: v.rib0, uH: v.hoops, uHc: v.hoopC, uHn: v.hoopN, uP: v.lamps, uPc: v.lampC, uPn: v.lampN, uB: v.blows, uBn: v.blowN, uN: 7 };
      const indexed = (m, n) => { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); if (n === undefined) gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); else gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, n); };
      /** `list` instances of a mesh or of the quad, `size` numbers each, handed over as iA, iB, ... */
      const many = (name, m, list, size, more = {}) => {
        const n = list.length / size; if (!n) return;
        const p = use(name, { ...u, ...more }), b = list instanceof Float32Array ? send(name, list) : list.buffer, at = [['aV', m ? m.V : quad, name === 'rib' ? 3 : 2]];
        if (m?.M) at.push(['aM', m.M, 3]); for (let i = 0; i * 4 < size; i++) at.push([`i${'ABCDEF'[i]}`, b, 4, size, i * 4, 1]); attrs(p, at);
        if (m) indexed(m, n); else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      };
      gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(...v.fog, 1);
      into(T.scene); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      many('rib', M.rib, v.ribI, 4);
      attrs(use('wall', { ...u, uOpen: v.open }), [['aV', M.wall.V, 2]]); indexed(M.wall);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      many('puff', null, v.puffs, 12); many('mote', null, { buffer: moteB, length: MOTES * 4 }, 4, { uPace: v.pace });
      many('hoop', hoopM, v.rings, 8); many('strand', null, v.strands, 24);
      finish(v.t, v.expo);
    },
  };
}
