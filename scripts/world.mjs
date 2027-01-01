// Seeing a stage world without a screen: runs a song through a world in a headless page, offline, at chosen song
// seconds, and writes what is needed to judge it. Three modes:
//   frames   PNGs at those seconds (the look)
//   flicker  per second given, three consecutive frames drawn and the pixels that change and change straight back
//            shown in red over the dimmed frame (popping; note a thin thing crossing a pixel under a moving camera
//            is red too, so read it for whole objects lighting up, not edges)
//   profile  ms per draw at those seconds over 300 draws, with the hottest functions (Chromium's own CPU profiler)
// Usage: npm run world -- songs/x.strudel <world> frames|flicker|profile <t1,t2,...|n evenly spaced> [--size 960x540] [--out renders/world]
// Starts its own server on a free port. CHROME=<chrome binary> when playwright-core's default build is not installed;
// CHROME_ARGS="--use-angle=d3d11 --ignore-gpu-blocklist" puts a WebGL world (monolith) on the real GPU.
// Do not time anything while a page is playing on this machine: the numbers are noise.
import { createServer } from '../server.mjs';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args.splice(i, 2)[1]; };
const size = flag('size', '960x540'), out = flag('out', 'renders/world');
const [songArg, world, mode = 'frames', times = '6'] = args;
if (!songArg || !world || !['frames', 'flicker', 'profile'].includes(mode)) { console.error('usage: npm run world -- songs/x.strudel <world> frames|flicker|profile <t1,t2,...|n> [--size WxH] [--out dir]'); process.exit(1); }
const song = path.basename(songArg), [W, H] = size.split('x').map(Number);

const { default: pw } = await import('playwright-core');
const server = createServer(); await new Promise((r) => server.listen(0, r));
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined, args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean) });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page error:', e.message));
page.on('console', (m) => { if (m.type() === 'error' && /^\[[\w-]+\] \w+:/.test(m.text())) console.error(m.text()); }); // a shader that does not build: the world paints flat without it
await page.goto(`http://localhost:${server.address().port}/#${song}`);
await page.waitForFunction(() => document.querySelector('#status')?.textContent.startsWith('packs'), null, { timeout: 60000 });

// in the page: the song's score with this world alone, a performance advanced to each second, and a canvas
const setup = await page.evaluate(async ({ world, times, W, H }) => {
  const { composeVisual, onsetsOf } = await import('/lib/visual.mjs');
  const { WORLDS } = await import('/web/visual/stage.mjs');
  const { streamOf } = await import('/web/visual/export.mjs');
  const { createPerformance } = await import('/web/visual/host.mjs');
  if (!WORLDS[world]) return { error: `no world "${world}": ${Object.keys(WORLDS).join(', ')}` };
  const pat = await globalThis.strudelBench.evalCode(globalThis.strudelBench.source());
  const ir = pat.strudel, score = { ...composeVisual(ir, { onsets: onsetsOf(ir, 2) }), world }; delete score.composition;
  const seconds = ir.total / ir.meta.cps, perf = createPerformance(WORLDS[world], score, H > W ? { w: 9, h: 16 } : { w: 16, h: 9 }) /* as renderFrames has it */;
  await WORLDS[world].prepare?.();
  for (const e of streamOf(pat)) perf.push(e);
  const cv = new OffscreenCanvas(W, H), ctx = cv.getContext('2d', { willReadFrequently: true });
  let t = 0; perf.advance(0, 0);
  const png = async () => { const buf = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let b = ''; for (let i = 0; i < buf.length; i += 8192) b += String.fromCharCode(...buf.subarray(i, i + 8192)); return btoa(b); };
  globalThis.__w = {
    to(want) { while (t + 0.1 < want) { t += 0.1; perf.advance(t, t * score.cps); } t = Math.max(t, want); perf.advance(t, t * score.cps); },
    async frame(want) { this.to(want); perf.draw(ctx, W, H); return png(); },
    async flicker(want) {
      this.to(want); const shot = () => { perf.draw(ctx, W, H); const d = ctx.getImageData(0, 0, W, H); t += 1 / 30; perf.advance(t, t * score.cps); return d; };
      const A = shot(), B = shot(), C = shot();
      for (let i = 0; i < A.data.length; i += 4) { let v = 0; for (let k = 0; k < 3; k++) v = Math.max(v, Math.abs(A.data[i + k] - B.data[i + k]) - Math.abs(A.data[i + k] - C.data[i + k])); B.data[i] = B.data[i] * 0.25 + Math.min(255, Math.max(0, v) * 6); B.data[i + 1] *= 0.25; B.data[i + 2] *= 0.25; }
      ctx.putImageData(B, 0, 0); return png();
    },
    run(want) { this.to(want); const t0 = performance.now(); for (let i = 0; i < 300; i++) perf.draw(ctx, W, H); return (performance.now() - t0) / 300; },
  };
  const ts = /^\d+$/.test(times) && +times <= 40 ? Array.from({ length: +times }, (_, i) => ((i + 0.5) / +times) * seconds) : times.split(',').map(Number);
  return { seconds, ts, sections: score.sections.map((s) => `${s.name} ${(s.at / ir.meta.cps).toFixed(0)}s e${s.energy}`) };
}, { world, times, W, H });
if (setup.error) { console.error(setup.error); await browser.close(); server.close(); process.exit(1); }
console.log(`${song} through ${world}: ${setup.seconds.toFixed(0)} s · ${setup.sections.join(' · ')}`);

fs.mkdirSync(out, { recursive: true });
const name = (t) => path.join(out, `${song.replace(/\.strudel$/, '')}.${world}.${mode === 'flicker' ? 'flicker.' : ''}${times.includes('.') ? t.toFixed(2).padStart(7, '0') : String(Math.round(t)).padStart(4, '0')}.png`);
if (mode === 'profile') {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  for (const t of setup.ts) {
    await cdp.send('Profiler.start');
    const ms = await page.evaluate((t) => globalThis.__w.run(t), t);
    const { profile } = await cdp.send('Profiler.stop');
    const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((id, i) => { const f = byId.get(id).callFrame, k = `${f.functionName || '(anon)'}:${f.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + (profile.timeDeltas[i] ?? 0)); });
    const total = [...self.values()].reduce((a, b) => a + b, 0);
    console.log(`${t.toFixed(0)} s: ${ms.toFixed(2)} ms/draw · ${[...self].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${(100 * v / total).toFixed(0)}%`).join(' · ')}`);
  }
} else for (const t of setup.ts) {
  const b64 = await page.evaluate(({ t, mode }) => (mode === 'flicker' ? globalThis.__w.flicker(t) : globalThis.__w.frame(t)), { t, mode });
  fs.writeFileSync(name(t), Buffer.from(b64, 'base64')); console.log(name(t));
}
await browser.close(); server.close(); process.exit(0);
