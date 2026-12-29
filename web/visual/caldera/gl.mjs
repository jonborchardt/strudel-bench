// caldera's renderer: real geometry over glkit.mjs. A frame, at four samples a pixel in linear light: the land mirrored in
// the lake (half size, only when the lake may be seen), then stones, trees, what grows on the floor by the eye, ground, sky,
// water; then all that blends, far to near: smoke and mist, the fall, fire, bursts, lightning, ash; the bloom and the print.
// A tree is one thing at every distance: its shape is always drawn, sprays of leaves grow out of it as it nears and finer
// ones, vines and boughs nearer still, so nothing is swapped for something else. A pure function of the view it is handed
// (caldera.mjs viewOf). No WebGL2 or no float targets: null, and the world paints flat.
import { createKit, sheet, random } from '../glkit.mjs';
import * as SH from './shaders.mjs';
import { mapsOf, groundMesh, treesOf, CHUNK, KINDS, MAP } from './land.mjs';
import { treeMeshes, palmMesh, plantMesh, blockMesh, leafAtlas } from './meshes.mjs';

const MOTES = 3200, SPRAYS = 420, MID = 340, FINE = 105, GROWTH = 32, CELL = 1.7;
const U = { uTex: 3, uMa: 4, uMb: 5, uLeaf: 6, uN3: 7, uRefl: 8 };

export function createGL() {
  const kit = createKit('caldera', { sky: SH.SKY, land: SH.LAND, plant: SH.PLANT, stone: SH.STONE, water: SH.WATER, fall: SH.FALL, flame: SH.FLAME, puff: SH.PUFF, spray: SH.SPRAY, bolt: SH.BOLT, mote: SH.MOTE, figure: SH.FIGURE, bird: SH.BIRD, bake: SH.BAKE, print: SH.PRINT }, Object.keys(U));
  if (!kit) return null;
  const { canvas, gl, use, buffer, attrs, send, quad, full, texture, frame, into, tex, targets, finish, noise } = kit;
  const mesh = (m) => ({ ...Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'I').map(([k, a]) => [k, buffer(a)])), I: buffer(m.I, gl.ELEMENT_ARRAY_BUFFER), n: m.I.length });
  const trees = [0, 1].map((k) => Object.fromEntries(Object.entries(treeMeshes(k)).map(([n, m]) => [n, mesh(m)]))), palm = mesh(palmMesh()), plants = [0, 1, 2].map((k) => mesh(plantMesh(k))), block = mesh(blockMesh()), curtain = mesh(sheet(10, 48));
  const r = random(19), moteB = buffer(new Float32Array(MOTES * 4).map(r)), sprayB = buffer(new Float32Array(SPRAYS * 4).map(r)), lake = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  noise(U.uN3, random(23));
  gl.activeTexture(gl.TEXTURE0);
  const detail = frame(1024, 1024, { w16: false }); into(detail); full(use('bake', { uRes: [1024, 1024] }));
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), mips = (t) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); mips(detail.t);
  const atlas = leafAtlas(), leafT = texture(atlas.width, atlas.height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, atlas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); mips(leafT);
  let land = null;
  const build = (L) => {
    if (land?.L === L) return; if (land) { for (const b of [land.mesh.P, land.mesh.I]) gl.deleteBuffer(b); gl.deleteTexture(land.a); gl.deleteTexture(land.b); }
    const M = mapsOf(L); gl.activeTexture(gl.TEXTURE0);
    const map = (d) => { const t = texture(MAP, MAP, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, MAP, MAP, 0, gl.RGBA, gl.FLOAT, d); return t; };
    land = { L, a: map(M.A), b: map(M.B), mesh: mesh(groundMesh(L)), chunks: treesOf(L), floor: new Map() };
  };
  /** The plant in a square of the forest's floor, or null: fixed to the place, so it is there when the camera comes back. */
  const plantAt = (i, k) => {
    const key = i * 8192 + k; let p = land.floor.get(key); if (p !== undefined) return p; if (land.floor.size > 60000) land.floor.clear();
    const L = land.L, h = (n) => { const x = Math.sin(i * 127.1 + k * 311.7 + n * 74.7) * 43758.5453; return x - Math.floor(x); }, x = (i + h(1)) * CELL, z = (k + h(2)) * CELL, y = L.h(x, z), q = Math.hypot(x - L.ring.x, z - L.ring.z);
    let t = 99; if (x > 480) for (let n = 0; n < L.trail.length; n++) t = Math.min(t, Math.hypot(x - L.trail[n].x, z - L.trail[n].z) - (n ? 0 : 0)); // points three metres and less apart would be needed to be exact: the bends are gentle
    if (x > 480 && t < 12) { t = 99; for (let n = 1; n < L.trail.length; n++) { const a = L.trail[n - 1], b = L.trail[n], dx = b.x - a.x, dz = b.z - a.z, u = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); t = Math.min(t, Math.hypot(x - a.x - dx * u, z - a.z - dz * u)); } }
    const ok = y > 0.35 && y < 130 && L.lava(x, z).d > 8 && q > 19.5 + 5 * h(3) && t > 1.5 + 0.8 * h(4) && Math.hypot(x - L.stair.x, z - L.stair.z) > 19 && h(5) < 0.8 && Math.abs(L.h(x + 1, z) - y) < 1.4;
    const kind = h(6) < 0.5 ? 0 : h(6) < 0.76 ? 1 : 2; p = ok ? [kind, x, y - 0.05, z, (kind === 1 ? 0.9 : kind ? 0.8 : 1) * (0.65 + 0.9 * h(7)) * (t < 5 ? 0.8 : 1), h(8) * 6.283, 1, h(9), h(10)] : null; land.floor.set(key, p); return p;
  };
  const pool = {}, room = (k, n) => (pool[k]?.length >= n ? pool[k] : (pool[k] = new Float32Array(Math.ceil(n * 1.4))));
  /** Trees in sight as instance lists: every one for its shape, those within reach for their leaves. */
  const gather = (v, side, far) => {
    const seen = []; for (const c of land.chunks) { const dx = c.x - v.eye[0], dz = c.z - v.eye[2], dy = c.y + 14 - v.eye[1], z = dx * v.fwd[0] + dy * v.fwd[1] + dz * v.fwd[2], x = dx * v.right[0] + dy * v.right[1] + dz * v.right[2], y = dx * v.up[0] + dy * v.up[1] + dz * v.up[2], d = Math.hypot(dx, dz), R = CHUNK * 0.72 + 26; if (z > -R && Math.abs(x) < Math.max(z, 0) * side + R * 1.3 && Math.abs(y) < Math.max(z, 0) * (0.5 / v.foc) + R * 1.6 && d < far) seen.push([d, c]); }
    seen.sort((a, b) => a[0] - b[0]); const out = [];
    for (let k = 0; k < KINDS; k++) for (const [lod, reach] of [['core', 1e9], ['mid', MID], ['fine', FINE]]) { if (k === 2 && lod !== 'core') continue; const list = seen.filter(([d]) => d < reach + CHUNK * 0.72), n = list.reduce((a, [, c]) => a + c.lists[k].length, 0); if (!n) continue; const a = room(k + lod, n); let o = 0; for (const [, c] of list) { a.set(c.lists[k], o); o += c.lists[k].length; } out.push({ k, lod, b: send(`t${k}${lod}`, a.subarray(0, n)), n: n / 8 }); }
    return out;
  };

  return {
    canvas, build,
    get lost() { return gl.isContextLost(); },
    render(v, w, h, q) {
      build(v.land); const T = targets(w, h, true), L = v.land, side = (0.5 * w / h) / v.foc;
      const u = { uEye: v.eye, uRt: v.right, uUp: v.up, uFw: v.fwd, uMoon: v.moon, uMoonC: v.moonC, uAmb: v.amb, uFogC: v.fogC, uAsp: w / h, uFoc: v.foc, uMir: 1, uT: v.t, uPxH: h, uNear: v.near, uAir: v.air, uL: v.lights, uLc: v.lightC, uLn: v.lightN, uLava: v.lava, uWind: v.wind, uShock: v.shocks, uWake: v.wake, uFig: v.casts, uFc: v.castC, uWet: v.wet, uFall: [L.fall.x, L.fall.z, 0, 0], ...U };
      for (const [k, t] of [['uTex', detail.t], ['uMa', land.a], ['uMb', land.b], ['uLeaf', leafT], ['uRefl', null]]) tex(U[k], t); gl.activeTexture(gl.TEXTURE0);
      const list = gather(v, side, q.far), lod = { core: [0, 0, 0, 0], mid: [MID * 0.55, MID, 0, 0], fine: [FINE * 0.5, FINE, 0, 0] };
      const indexed = (m, n) => { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); if (n === undefined) gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); else gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, n); };
      const plant = (p, m, b, n) => { attrs(p, [['aV', m.V, 4], ['aB', m.B, 4], ['aC', m.C, 4], ['aD', m.D, 4], ['iP', b, 4, 8, 0, 1], ['iQ', b, 4, 8, 4, 1]]); indexed(m, n); };
      const forest = (more, lods) => { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const t of list) if (lods.includes(t.lod)) plant(use('plant', { ...u, ...more, uLod: lod[t.lod] }), t.k === 2 ? palm : trees[t.k][t.lod], t.b, t.n); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); };
      const stonesB = send('stones', v.stones), stones = (more) => { attrs(use('stone', { ...u, ...more }), [['aV', block.V, 3], ['aN', block.N, 3], ['iA', stonesB, 4, 12, 0, 1], ['iB', stonesB, 4, 12, 4, 1], ['iC', stonesB, 4, 12, 8, 1]]); indexed(block, v.stones.length / 12); };
      const ground = (more) => { attrs(use('land', { ...u, uRing: v.ring, uDeep: 0, uMark: v.mark, ...more }), [['aP', land.mesh.P, 3]]); indexed(land.mesh); };
      const sky = (more) => { gl.depthMask(false); full(use('sky', { ...u, uSky: v.sky, ...more })); gl.depthMask(true); };
      const many = (name, key, arr, size, more = {}) => { const n = arr.length / size; if (!n) return; const p = use(name, { ...u, ...more }), b = send(key, arr), at = [['aV', quad, 2]]; for (let i = 0; i * 4 < size; i++) at.push([['iA', 'iB', 'iC'][i], b, 4, size, i * 4, 1]); attrs(p, at); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
      const figures = (more = {}) => { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); many('figure', 'figures', v.figures, 12, { ...more, uHalo: 0 }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }; // solid, with a depth of their own: a fire behind one is behind it
      const blend = (on) => { if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); } };
      blend(false); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 1);

      const wet = v.water && q.mirror;
      if (wet) { const m = { uMir: -1, uPxH: h / 2 }; into(T.refl); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); stones(m); figures(m); forest(m, ['core']); ground(m); sky({ ...m, uRes: [T.refl.w, T.refl.h] }); blend(true); many('puff', 'puffs', v.puffs, 12, m); many('flame', 'flames', v.flames, 8, m); many('bolt', 'bolts', v.bolts, 8, m); blend(false); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      tex(U.uRefl, wet ? T.refl.t : null); gl.activeTexture(gl.TEXTURE0);

      into(T.scene); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); stones(); figures();
      if (v.eye[1] - L.h(v.eye[0], v.eye[2]) < 26 && q.growth) { // what grows on the floor
        const R = GROWTH, n = Math.ceil(R / CELL), ci = Math.floor(v.eye[0] / CELL), ck = Math.floor(v.eye[2] / CELL), rows = [[], [], []];
        for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) { const dx = i * CELL, dz = k * CELL, d = Math.hypot(dx, dz), z = dx * v.fwd[0] + dz * v.fwd[2]; if (d > R + 2 || (d > 5 && z < -3) || (d > 6 && Math.abs(dx * v.right[0] + dz * v.right[2]) > Math.max(z, 0) * side / Math.max(0.2, Math.hypot(v.fwd[0], v.fwd[2])) + 4)) continue; const p = plantAt(ci + i, ck + k); if (!p) continue; const X = p[1] - v.eye[0], Z = p[3] - v.eye[2], ahead = X * v.fwd[0] + Z * v.fwd[2], off = Math.abs(X * v.right[0] + Z * v.right[2]) / Math.max(ahead, 0.5), dd = Math.hypot(X, Z), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, low = ss(1.3, 3, dd) * (ahead > 0 && !v.macro ? 1 - 0.62 * ss(0.34, 0.12, off) * ss(17, 9, dd) : 1); /* the way the camera looks is kept clear: what stands in it is lower */ if (low > 0.02) rows[p[0]].push(p[1], p[2], p[3], p[4] * low, p[5], p[6], p[7], p[8]); }
        gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); rows.forEach((a, k) => { if (a.length) plant(use('plant', { ...u, uLod: [R * 0.6, R, 1, 0] }), plants[k], send(`p${k}`, new Float32Array(a)), a.length / 8); }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
      forest({}, ['core', 'mid', 'fine']); ground(); sky({ uRes: [w, h] });
      if (v.water) { attrs(use('water', { ...u, uRes: [w, h], uHasR: wet ? 1 : 0, uDrop: v.drops, uRain: v.rain }), [['p', lake, 2]]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      blend(true);
      attrs(use('fall', { ...u, uDropP: v.drop, uDn: v.dropN }), [['aV', curtain.V, 2]]); indexed(curtain);
      many('bird', 'birds', v.birds, 8); many('puff', 'puffs', v.puffs, 12); many('figure', 'figures', v.figures, 12, { uHalo: 1 }); many('flame', 'flames', v.flames, 8); many('bolt', 'bolts', v.bolts, 8);
      for (const b of v.bursts) { attrs(use('spray', { ...u, uBp: b.p, uBq: b.q, uBd: b.d, uBe: b.e, uBl: b.l, uBc: b.c }), [['aV', quad, 2], ['iR', sprayB, 4, 4, 0, 1]]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, SPRAYS); }
      for (const m of v.motes) { const n = Math.round(MOTES * m.share); if (n < 1) continue; attrs(use('mote', { ...u, uMo: m.o, uVel: v.vel }), [['aV', quad, 2], ['iA', moteB, 4, 4, 0, 1]]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
      use('print', { uClose: v.close }); finish(v.t, v.expo); const err = q.check && gl.getError(); if (err) console.error(`[caldera] gl: ${err}`);
    },
  };
}
