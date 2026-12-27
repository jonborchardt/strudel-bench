// Development tools for the monolith world (web/visual/monolith*), which is WebGL and so cannot be judged in Node.
// Each opens a headless Chromium on the real GPU against its own server and draws the world from a hand-built state,
// with no song and no packs to load, so a look takes seconds:
//   npm run monolith -- sheet <shots.json> <out.png> [--size 960x540] [--cols 3] [--full 1920x1080] [--quality medium]
//                                                                                   a contact sheet of shots; with --full each is drawn that big
//                                                                                   and its cell is a 1:1 cut from it at the shot's crop [x, y] (0..1)
//   npm run monolith -- plan songs/x.strudel                                        the film the director lays out for a song: acts, modes, shots, inserts, and each subject's share (no browser)
//   npm run monolith -- bench [scene/cam ...] [--quality q] [--size]                                     ms a frame of every scene
//   npm run monolith -- shimmer <out.png> [scene/cam ...] [--quality q] [--size]    what the ground does in motion, which no still shows: the
//                                                                                   camera creeping a twentieth of a frame's move at a time; prints how much of the picture
//                                                                                   jumps and jumps back, and maps it (red) over the frame, one row a shot
//   npm run monolith -- compile [scene ...]                                         seconds each scene takes to build
// shots.json: [{ name, scene, cam, quality?, crop?, u?, t?, sx?, seed?, act?, mono?, local?, bars?, state?: {...} }]: `u` is progress
// through the shot (.5), `t` the song second (10), `local`/`bars` the bar inside a section for the creatures.
// CHROME=<chrome binary> when playwright-core's default build is not installed. For the song itself: npm run world.
import { createServer } from '../server.mjs';
import fs from 'node:fs';

const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const [W, H] = flag('size', '960x540').split('x').map(Number), cols = +flag('cols', 3), full = flag('full', null), quality = flag('quality', 'medium');
const [mode, ...rest] = args;
if (mode === 'plan') {
  const { showData } = await import('./listen.mjs'), { planOf } = await import('../web/visual/monolith.mjs'), { prng } = await import('../lib/random.mjs');
  const { score } = await showData(rest[0]), plan = planOf(score, Math.floor(prng(score.seed ?? 1)() * 2 ** 31)), bar = 1 / score.cps, share = {};
  const kind = (sc, act) => (sc === 'eye' ? 'sensor' : sc === 'station' ? 'station' : sc === 'dawn' ? 'creatures' : sc === 'gate' ? 'gate' : ['lines', 'frames', 'stars', 'aerial', 'fluid', 'halls'].includes(sc) ? 'passage' : 'slab on a world');
  let t = 0;
  plan.forEach((sec, i) => {
    console.log(`${(t * bar).toFixed(0).padStart(4)}s  ${score.sections[i]?.name ?? '-'}  ${sec.bars} bars  ${sec.act} / ${sec.mode}  e${score.sections[i]?.energy ?? '-'}  kicks ${sec.kicks.length} snares ${sec.snares.length} per 2 bars`);
    for (const sh of sec.shots) { console.log(`        shot  bar ${sh.at.toFixed(1).padStart(5)} +${sh.bars.toFixed(1)}  ${sh.montage ? 'match cuts' : sh.scene} ${sh.cam}${sh.mono ? '' : '  (no slab)'}${sh.appear ? `  (slab arrives at +${sh.appear})` : ''}`); share[sh.montage ? 'slab on a world' : kind(sh.scene)] = (share[sh.montage ? 'slab on a world' : kind(sh.scene)] ?? 0) + sh.bars; }
    for (const x of sec.inserts) { console.log(`        cut   bar ${x.at.toFixed(2).padStart(5)} ${(x.bars * bar).toFixed(2)}s  ${x.scene} ${x.cam}`); share[kind(x.scene)] = (share[kind(x.scene)] ?? 0) + x.bars; share['(under the cuts)'] = (share['(under the cuts)'] ?? 0) - x.bars; }
    t += sec.bars;
  });
  console.log(Object.entries(share).map(([k, v]) => `${k} ${((100 * v) / t).toFixed(1)}%`).join(' · '));
  process.exit(0);
}
if (!['sheet', 'bench', 'compile', 'shimmer'].includes(mode)) { console.error('usage: npm run monolith -- sheet <shots.json> <out.png> | bench | compile [scene ...]   [--size WxH] [--cols n]'); process.exit(1); }

const { default: pw } = await import('playwright-core');
const server = createServer(); await new Promise((r) => server.listen(0, r));
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 4000)); });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(`http://localhost:${server.address().port}/legal.html`);
// the state a shot stands for, in the page
await page.evaluate(() => {
  globalThis.stateOf = (f) => ({
    t: f.t ?? 10, sec: 0, local: f.local ?? (f.u ?? .5) * (f.bars ?? 1), seedN: f.seedN ?? 77, energy: .5, kick: 0, snare: 0, hat: 0, bass: 0,
    plan: [{ act: f.act ?? 'x', bars: f.bars ?? 1, mode: f.mode ?? 'observational', kicks: [], snares: [], inserts: [], shots: [{ at: f.local !== undefined ? f.local - (f.u ?? .5) : 0, bars: 1, scene: f.scene, cam: f.cam, montage: false, k: { sx: f.sx ?? 1, a0: f.a0 ?? 1, r: .3 }, seed: f.seed ?? 3, mono: f.mono ?? true, ...(f.shot ?? {}) }] }],
    ...(f.state ?? {}),
  });
});

if (mode === 'sheet') {
  const [file, out] = rest, frames = JSON.parse(fs.readFileSync(file, 'utf8'));
  const b64 = await page.evaluate(async ({ frames, W, H, cols, FW, FH, quality }) => {
    const world = (await import('/web/visual/monolith.mjs')).default; await world.prepare({ quality });
    const rows = Math.ceil(frames.length / cols), sheet = new OffscreenCanvas(W * cols, H * rows), sc = sheet.getContext('2d'), cv = new OffscreenCanvas(FW, FH), ctx = cv.getContext('2d');
    frames.forEach((f, i) => {
      world.quality.level = f.quality ?? quality;
      world.draw(globalThis.stateOf(f), ctx, FW, FH);
      const [cx, cy] = f.crop ?? [.5, .5];
      sc.drawImage(cv, Math.round((FW - W) * cx), Math.round((FH - H) * cy), W, H, (i % cols) * W, Math.floor(i / cols) * H, W, H);
      if (frames.length > 1) { sc.fillStyle = '#fff'; sc.font = '12px sans-serif'; sc.fillText(f.name ?? `${f.scene} ${f.cam}`, (i % cols) * W + 6, Math.floor(i / cols) * H + 14); }
    });
    const buf = new Uint8Array(await (await sheet.convertToBlob({ type: 'image/png' })).arrayBuffer()); let b = ''; for (let i = 0; i < buf.length; i += 8192) b += String.fromCharCode(...buf.subarray(i, i + 8192)); return btoa(b);
  }, { frames, W, H, cols, FW: full ? +full.split('x')[0] : W, FH: full ? +full.split('x')[1] : H, quality });
  fs.writeFileSync(out, Buffer.from(b64, 'base64')); console.log(out);
} else if (mode === 'shimmer') {
  const [out, ...list] = rest, shots = list.length ? list : ['desert/wide', 'desert/far', 'desert/orbit', 'desert/dHero', 'moon/mHero', 'moon/orbit', 'ice/iHero', 'ice/orbit', 'lava/wide', 'grass/wide', 'giant/wide', 'ocean/orbit'];
  const { lines, b64 } = await page.evaluate(async ({ shots, W, H, quality }) => {
    const world = (await import('/web/visual/monolith.mjs')).default; await world.prepare({ quality, scenes: [...new Set(shots.map((x) => x.split('/')[0]))] });
    const cv = new OffscreenCanvas(W, H), ctx = cv.getContext('2d', { willReadFrequently: true }), sheet = new OffscreenCanvas(W, Math.ceil(shots.length / 2) * H / 2), sc = sheet.getContext('2d'), lines = [];
    shots.forEach((name, i) => {
      const [scene, cam] = name.split('/'), N = 9, F = [];
      for (let k = 0; k < N; k++) { world.draw(globalThis.stateOf({ scene, cam, u: .45 + k / 30 / 16 / 20, t: 30 }), ctx, W, H); F.push(ctx.getImageData(0, 0, W, H)); } // a twentieth of a frame's move in a 16 s shot: a sound picture hardly changes, so what jumps is the renderer's doing and not an edge going by; t is held, so clouds, waves and grain stand still
      const y0 = Math.ceil(H / 2 - W / 2 / 2.39) + 2, y1 = H - y0, map = F[4]; let sum = 0, bad = 0, n = 0; const J = new Float32Array(W * H);
      for (let k = 1; k < N - 1; k++) for (let p = y0 * W; p < y1 * W; p++) { const o = p * 4, a = F[k - 1].data[o + 1], b = F[k].data[o + 1], c = F[k + 1].data[o + 1]; const j = Math.max(0, Math.abs(b - (a + c) / 2) - 1); J[p] = Math.max(J[p], j); sum += j; bad += j > 12; n++; }
      for (let p = 0; p < W * H; p++) { const o = p * 4; for (let q = 0; q < 3; q++) map.data[o + q] = map.data[o + q] * .35; map.data[o] = Math.min(255, map.data[o] + J[p] * 6); }
      ctx.putImageData(map, 0, 0); sc.imageSmoothingQuality = 'high'; sc.drawImage(cv, (i % 2) * W / 2, Math.floor(i / 2) * H / 2, W / 2, H / 2);
      sc.fillStyle = '#fff'; sc.font = '14px sans-serif'; sc.fillText(name, (i % 2) * W / 2 + 6, Math.floor(i / 2) * H / 2 + 16);
      lines.push(`${name.padEnd(14)} mean ${(sum / n).toFixed(3)}  jumping pixels ${(100 * bad / n).toFixed(2)}%`);
    });
    const buf = new Uint8Array(await (await sheet.convertToBlob({ type: 'image/png' })).arrayBuffer()); let b = ''; for (let i = 0; i < buf.length; i += 8192) b += String.fromCharCode(...buf.subarray(i, i + 8192)); return { lines, b64: btoa(b) };
  }, { shots, W, H, quality });
  fs.writeFileSync(out, Buffer.from(b64, 'base64')); console.log(lines.join('\n'));
} else if (mode === 'bench') {
  const res = await page.evaluate(async ({ W, H, quality, list }) => {
    const world = (await import('/web/visual/monolith.mjs')).default;
    const cv = new OffscreenCanvas(W, H), ctx = cv.getContext('2d'), out = [];
    const shots = list.length ? list.map((x) => x.split('/')) : [['desert', 'ground'], ['desert', 'wide'], ['dawn', 'orbit'], ['dawn', 'ground'], ['moon', 'wide'], ['ice', 'ground'], ['lava', 'wide'], ['ocean', 'orbit'], ['grass', 'wide'], ['giant', 'orbit'], ['space', 'far'], ['station', 'sFixed'], ['eye', 'eFront'], ['gate', 'gEdge'], ['lines', 'p'], ['frames', 'p'], ['stars', 'p'], ['aerial', 'p'], ['fluid', 'p'], ['halls', 'p']];
    await world.prepare({ quality, scenes: [...new Set(shots.map(([x]) => x))] });
    for (const [scene, cam] of shots) {
      const s = globalThis.stateOf({ scene, cam, t: 30 });
      world.draw(s, ctx, W, H); ctx.getImageData(0, 0, 1, 1); // the read is what makes the GPU finish
      const t0 = performance.now(); for (let i = 0; i < 6; i++) { s.t += .03; world.draw(s, ctx, W, H); ctx.getImageData(0, 0, 1, 1); }
      out.push(`${scene}/${cam}: ${((performance.now() - t0) / 6).toFixed(1)} ms`);
    }
    return out;
  }, { W, H, quality, list: rest });
  console.log(res.join('\n'));
} else {
  const res = await page.evaluate(async (only) => {
    const { SCENES } = await import('/web/visual/monolith/glsl.mjs');
    const gl = new OffscreenCanvas(4, 4).getContext('webgl2'), out = [gl.getExtension('WEBGL_debug_renderer_info') ? gl.getParameter(37446) : 'gpu unknown'];
    for (const [name, src] of Object.entries(SCENES)) {
      if (only.length && !only.includes(name)) continue;
      const t0 = performance.now();
      const vs = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(vs, '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'); gl.compileShader(vs);
      const fsh = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(fsh, src); gl.compileShader(fsh);
      const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fsh); gl.linkProgram(pr);
      const ok = gl.getProgramParameter(pr, gl.LINK_STATUS);
      out.push(`${name}: ${ok ? 'ok' : 'FAILED ' + (gl.getShaderInfoLog(fsh) || gl.getProgramInfoLog(pr))} ${(performance.now() - t0).toFixed(0)} ms`);
    }
    return out;
  }, rest);
  console.log(res.join('\n'));
}
await browser.close(); server.close(); process.exit(0);
