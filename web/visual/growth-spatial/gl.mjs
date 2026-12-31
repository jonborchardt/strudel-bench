// growth-spatial's renderer: real geometry over glkit.mjs. A frame: the tree into the light's shadow map; the scene at
// four samples a pixel in linear light (wood, leaves, blossom, ferns, grass, forest, ground, sky); the light standing in
// the air, marched through that shadow map at a quarter of the size; fireflies; bloom and print. A pure function
// of the view it is handed (growth-spatial.mjs viewOf). No WebGL2 or no float targets: null, and the world paints flat.
import { createKit, sheet, random } from '../glkit.mjs';
import * as SH from './shaders.mjs';
import { sprayMesh, clumpMesh, blossomMesh, fernMesh } from './tree.mjs';

const SHADOW = 2048, FLIES = 340, FALLING = 520, LOOSE = 20;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The light's own camera: a square of `r` metres round the tree. */
function keyCam(key, r, y) { const rt = unit(cross([0, 1, 0], key)), up = cross(key, rt), c = [0, y, 0], D = r + 14; return new Float32Array([rt[0] / r, up[0] / r, -key[0] / D, 0, rt[1] / r, up[1] / r, -key[1] / D, 0, rt[2] / r, up[2] / r, -key[2] / D, 0, -dot(rt, c) / r, -dot(up, c) / r, dot(key, c) / D, 1]); }

export function createGL() {
  const kit = createKit('growth-spatial', { wood: SH.WOOD, leaf: SH.LEAF, grass: SH.GRASS, land: SH.LAND, sky: SH.SKY, air: SH.AIR, over: SH.OVER, mote: SH.MOTE, print: SH.PRINT }, ['uN3', 'uShad', 'uKind', 'uWho', 'uFull'], ['uShM']);
  if (!kit) return null;
  const { canvas, gl, use, built, buffer, attrs, send, quad, full, texture, frame, into, tex, targets, finish, noise } = kit;
  const mesh = (m) => ({ ...Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'I').map(([k, a]) => [k, buffer(a)])), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length });
  const tube = mesh(sheet(10, 3)), stick = mesh(sheet(7, 1)), spray = mesh(sprayMesh()), clump = mesh(clumpMesh()), bloom = mesh(blossomMesh()), fern = mesh(fernMesh());
  const blade = buffer(new Float32Array([-1, 0, 1, 0, -0.9, 0.4, 0.9, 0.4, -0.65, 0.75, 0.65, 0.75, 0, 1])), r = random(31), motes = buffer(new Float32Array(4 * FALLING).map(r));
  noise(7, random(23)); gl.activeTexture(gl.TEXTURE0);
  const shadT = texture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shadF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadT, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let place = null; const LISTS = { wood: 20, leaves: 12, forest: 20, canopy: 12, ferns: 12, grass: 8 };
  const build = (p) => { if (place?.p === p) return; if (place) for (const b of place.all) gl.deleteBuffer(b); const b = Object.fromEntries(Object.entries(LISTS).map(([k, n]) => [k, { b: buffer(p[k]), n: p[k].length / n }])), ground = mesh(p.ground); place = { p, ...b, ground, all: [...Object.values(b).map((x) => x.b), ground.V, ground.I] }; };
  let air = null;

  return {
    canvas, built,
    get lost() { return gl.isContextLost(); },
    render(v, w, h, q) {
      build(v.place); const T = targets(w, h), shM = keyCam(v.key, v.shade[0], v.shade[1]);
      if (air?.of !== T) { air?.free(); air = Object.assign(frame(Math.max(2, w >> 2), Math.max(2, h >> 2)), { of: T }); }
      const u = { uEye: v.eye, uRt: v.right, uUp: v.up, uFw: v.fwd, uFoc: v.foc, uAsp: w / h, uPxH: h, uT: v.t, uKey: v.key, uKeyC: v.keyC, uAmb: v.amb, uFogC: v.fogC, uFog: v.fog, uSap: v.sap, uBud: v.bud, uGreen: v.green, uG: v.g, uTall: v.tall, uP: v.place.P, uBloom: v.bloom, uFall: v.fall, uWind: v.wind, uLean: v.lean, uBeat: v.beats, uBass: v.bass, uHit: v.hits, uHitK: v.hitK, uWave: v.wave, uCast: 0, uShM: shM, uN3: 7, uShad: 2 };
      const set = (p, k) => gl.uniform1fv(gl.getUniformLocation(p.P, 'uHitK'), k), prog = (n, more = {}) => { const { uHitK, ...rest } = u, p = use(n, { ...rest, ...more }); set(p, uHitK); return p; };
      const inst = (m, n) => { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, n); };
      const wood = (list, m, more) => { attrs(prog('wood', more), [['aV', m.V, 2], ...['iA', 'iB', 'iC', 'iD', 'iE'].map((k, i) => [k, list.b, 4, 20, i * 4, 1])]); inst(m, list.n); };
      const leaf = (list, m, uKind, more = {}) => { attrs(prog('leaf', { uKind, ...more }), [['aV', m.V, 4], ['aN', m.N, 4], ...['iA', 'iB', 'iC'].map((k, i) => [k, list.b, 4, 12, i * 4, 1])]); inst(m, list.n); };
      const mote = (uKind, n, uWho = 0) => { attrs(prog('mote', { uKind, uWho, uHat: v.hats }), [['aV', quad, 2], ['iA', motes, 4, 4, 0, 1]]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);

      // what the tree keeps the light from
      tex(2, null); gl.bindFramebuffer(gl.FRAMEBUFFER, shadF); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      wood(place.wood, tube, { uCast: 1 }); leaf(place.leaves, spray, 0, { uCast: 1 }); if (v.bloom > 0.01) leaf(place.leaves, bloom, 1, { uCast: 1 }); gl.disable(gl.POLYGON_OFFSET_FILL); tex(2, shadT);

      into(T.scene); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      wood(place.wood, tube); leaf(place.leaves, spray, 0); if (v.bloom > 0.01) leaf(place.leaves, bloom, 1);
      leaf(place.ferns, fern, 3);
      { const n = Math.round(place.grass.n * q.grass), stride = q.grass < 1 ? 2 : 1; attrs(prog('grass'), [['aV', blade, 2], ['iA', place.grass.b, 4, 8 * stride, 0, 1], ['iB', place.grass.b, 4, 8 * stride, 4, 1]]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 7, Math.floor(stride === 2 ? place.grass.n / 2 : n)); }
      if (v.fall > 0.02 || v.bloom > 0.05) mote(1, FALLING);
      for (let i = 0; i < 6; i++) if (v.hitK[i] > 0 && v.hits[i * 4 + 3] < 4) mote(2, LOOSE, i);
      wood(place.forest, stick); leaf(place.canopy, clump, 2);
      attrs(prog('land'), [['aP', place.ground.V, 3]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, place.ground.I); gl.drawElements(gl.TRIANGLES, place.ground.n, gl.UNSIGNED_INT, 0);
      full(prog('sky', { uRes: [w, h], uTop: v.top, uLowC: v.low, uSky: v.sky }));

      // the light in the air, laid over what has been drawn
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.scene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); into(air); tex(0, T.flat.t); full(prog('air', { uRes: [air.w, air.h], uSrc: 0, uSteps: q.steps, uHaze: v.haze }));
      into(T.scene); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); tex(0, air.t); tex(3, T.flat.t); full(use('over', { uRes: [w, h], uSrc: 0, uFull: 3 }));
      gl.enable(gl.DEPTH_TEST); mote(0, FLIES);
      finish(v.t, v.expo); const err = q.check && gl.getError(); if (err) console.error(`[growth-spatial] gl: ${err}`);
    },
  };
}
