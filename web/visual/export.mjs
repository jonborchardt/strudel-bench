// Video export: the world run offline, frame by frame, from the same score, stream and fixed step as the live stage,
// never a recording of the page. streamOf reads every hap of the evaluated song as the live tap would deliver it;
// renderFrames drives a performance at exactly `fps` (the song from frame 0, no title card, then a tail while the reverb
// rings) and hands each frame to an emitter; exportVideo is the WebCodecs pipeline (the page only): H.264 + AAC in
// an MP4 when the browser encodes them, else VP9 + Opus in a WebM, muxed in memory, with the audio from the
// existing offline render resampled to 48 kHz. The frame loop and the stream run in Node
// (tests); the codecs do not.
import { eventOf, createPerformance } from './host.mjs';
import { layerBase } from '../../lib/song.mjs';
import { samplesOf } from '../../lib/visual.mjs';

export const FPS = 30, WIDTH = 1920, HEIGHT = 1080;
export const TAIL = 3; // seconds after the song for the tail to ring
const RATE = 48000; // Opus wants it; AAC takes it

/** Every hap of every part of an evaluated song, tagged as the live tap tags it, at its audio time; a plain pattern or a wrapper around a song (textures outside it) is read whole by value, as live. `cycles` bounds a plain pattern. */
export function streamOf(pat, cycles = 8) {
  const ir = pat.strudel, out = [];
  if (ir && ir.pattern === pat) {
    for (const s of ir.sections) for (const [name, l] of Object.entries(s.layers)) {
      const scale = s.span / s.cycles; // the section's bars in song cycles (its own tempo)
      for (const h of l.pattern.queryArc(0, s.cycles)) {
        if (!h.hasOnset()) continue;
        const cycle = s.offset + h.whole.begin.valueOf() * scale;
        out.push({ ...eventOf(h, name, layerBase(name), cycle / ir.meta.cps, samplesOf(l.plan)), cycle, dur: h.duration.valueOf() * scale });
      }
    }
  } else {
    const cps = ir?.meta.cps ?? 0.5;
    for (const h of pat.queryArc(0, ir?.total || cycles)) if (h.hasOnset()) out.push(eventOf(h, null, null, h.whole.begin.valueOf() / cps));
  }
  return out.sort((a, b) => a.t - b.t);
}


export const frameCount = (seconds, { fps = FPS, tail = TAIL } = {}) => Math.ceil((seconds + tail) * fps);

/**
 * The world offline: frame k is the time k / fps of the song, whose clock holds on its
 * last moment through the tail (never wrapping to a false boundary); the performance is advanced to the frame in
 * fixed steps with the events due, drawn, and handed to `emit(k, time)`. `seconds` is the song's own length.
 * The same inputs give the same frames, live's world at live's step. Yields to the host every few frames so a badge
 * can paint. `clip: { from, seconds }` (song seconds) emits only that stretch, with no tail: the world
 * is still stepped from the song's first beat, undrawn, so the clip shows what the whole video shows there. A canvas
 * taller than wide gives the world a 9:16 frame to compose for. Resolves to { frames, perf }.
 */
export async function renderFrames({ world, score, stream, seconds, ctx, w, h, fps = FPS, tail = TAIL, clip = null, emit = async () => {}, progress = () => {}, yieldEvery = 10 }) {
  const perf = createPerformance(world, score, h > w ? { w: 9, h: 16 } : { w: 16, h: 9 });
  await world.prepare?.(); // a world that builds something off-thread (monolith's shaders) finishes before frame 0
  for (const e of stream) perf.push(e);
  const first = clip ? Math.round(clip.from * fps) : 0, n = clip ? Math.round(clip.seconds * fps) : frameCount(seconds, { fps, tail }), cps = score.cps, last = Math.max(0, seconds - 1e-6);
  perf.advance(0, 0);
  try {
    for (let k = 0 - first; k < n; k++) {
      const t = (first + k) / fps, song = Math.min(Math.max(0, t), last);
      perf.advance(t, song * cps);
      if (k < 0) { if (k % 300 === 0) await new Promise((r) => setTimeout(r)); continue; } // before the clip: lived through, not drawn
      perf.draw(ctx, w, h);
      await emit(k, t);
      if (k % yieldEvery === 0) { progress(k, n); await new Promise((r) => setTimeout(r)); }
    }
  } finally { world.release?.(); } // back to the page's own quality, also when the export fails
  progress(n, n);
  return { frames: n, perf };
}

// ---------- the page only, from here: WebCodecs and the muxers ----------

/**
 * The codecs this browser encodes at this size: an MP4 with H.264 (high, main or constrained baseline, level 4.0
 * covers 1080p30) and AAC where the platform gives it, else Opus (every Chromium encodes H.264 and Opus, AAC only on
 * some platforms; an MP4 carries Opus and YouTube reads it); else a WebM with VP9 and Opus; throws when nothing.
 */
export async function pickCodecs(width = WIDTH, height = HEIGHT, fps = FPS) {
  const video = { width, height, framerate: fps, bitrate: 10_000_000 };
  const ok = async (kind, cfg) => { try { return (await globalThis[kind].isConfigSupported(cfg)).supported; } catch { return false; } };
  const audio = async (codec) => ok('AudioEncoder', { codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 192_000 });
  const aac = await audio('mp4a.40.2'), opus = await audio('opus');
  if (aac || opus) for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
    if (await ok('VideoEncoder', { codec, ...video, avc: { format: 'avc' } })) return { ext: 'mp4', video: codec, audio: aac ? 'mp4a.40.2' : 'opus', avc: { format: 'avc' }, mux: { video: 'avc', audio: aac ? 'aac' : 'opus' } };
  }
  if (opus && await ok('VideoEncoder', { codec: 'vp09.00.40.08', ...video })) return { ext: 'webm', video: 'vp09.00.40.08', audio: 'opus', mux: { video: 'V_VP9', audio: 'A_OPUS' } };
  throw new Error('this browser cannot encode video (WebCodecs with H.264 or VP9, and AAC or Opus)');
}

/** The rendered song at 48 kHz stereo, through an OfflineAudioContext; the render itself when it already is (no second copy of a long song). */
async function at48k(buffer) {
  if (buffer.sampleRate === RATE) return buffer;
  const ctx = new OfflineAudioContext(2, Math.ceil(buffer.duration * RATE), RATE);
  const src = ctx.createBufferSource(); src.buffer = buffer; src.connect(ctx.destination); src.start(0);
  return ctx.startRendering();
}

/** `seconds` of a render from `from` on, its edges faded (the start only enough not to click): a clip's audio out of a render that began earlier, so what was already ringing is in it. */
export function trimAudio(buffer, from, seconds, fadeOut = 0.5) {
  const rate = buffer.sampleRate, n = Math.round(seconds * rate), at = Math.round(from * rate), a = Math.round(0.004 * rate), z = Math.round(fadeOut * rate);
  const out = new AudioBuffer({ length: n, sampleRate: rate, numberOfChannels: buffer.numberOfChannels });
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c).slice(at, at + n);
    for (let i = 0; i < a; i++) d[i] *= i / a;
    for (let i = Math.max(0, n - z); i < d.length; i++) d[i] *= (n - i) / z;
    out.copyToChannel(d, c);
  }
  return out;
}

/**
 * Where the file goes: `{ kind: 'memory' }` (a Blob at the end; a long song at 1080p is several hundred MB and may
 * not fit a tab), `{ kind: 'file', handle }` (a FileSystemFileHandle from the save dialog: written as it is muxed),
 * or `{ kind: 'stream', write(bytes, position) }` (chunks to a writer that can place them, in order: the server).
 */
async function muxTarget(mod, out, ext) {
  if (out.kind === 'file') { const writable = await out.handle.createWritable(); return { target: new mod.FileSystemWritableFileStreamTarget(writable), close: () => writable.close() }; }
  if (out.kind === 'stream') {
    let chain = Promise.resolve(), bytes = 0, first = true;
    const target = new mod.StreamTarget({ chunked: true, chunkSize: 8 * 2 ** 20, onData: (data, position) => { const copy = data.slice(), start = first; first = false; bytes = Math.max(bytes, position + copy.byteLength); chain = chain.then(() => out.write(copy, position, start)); } }); // start: the first chunk of the file, so a writer can begin it afresh; later chunks may land before earlier bytes (the muxer patching sizes)
    return { target, close: () => chain, size: () => bytes };
  }
  const target = new mod.ArrayBufferTarget();
  return { target, close: () => {}, blob: () => new Blob([target.buffer], { type: ext === 'mp4' ? 'video/mp4' : 'video/webm' }) };
}

/**
 * The whole video: the frames from renderFrames through a VideoEncoder, the audio through an AudioEncoder, both into
 * one muxer writing to `out` (see muxTarget). `audio` is the offline render of the song (its tail included); `seconds`
 * the song's own length. With `clip` (see renderFrames) `audio` is the clip's own. Resolves to { blob (memory only), ext, frames, seconds, bytes }.
 */
export async function exportVideo({ pick, audio, world, score, stream, seconds, out = { kind: 'memory' }, fps = FPS, width = WIDTH, height = HEIGHT, tail = TAIL, clip = null, progress = () => {} }) {
  pick ??= await pickCodecs(width, height, fps);
  const mod = await import(pick.ext === 'mp4' ? 'mp4-muxer' : 'webm-muxer');
  const sink = await muxTarget(mod, out, pick.ext);
  // an MP4 written to memory puts its index first; one written out as it goes seeks back at the end to patch sizes (both sinks place bytes)
  const muxer = new mod.Muxer({ target: sink.target, video: { codec: pick.mux.video, width, height, frameRate: fps }, audio: { codec: pick.mux.audio, sampleRate: RATE, numberOfChannels: 2 }, ...(pick.ext === 'mp4' ? { fastStart: out.kind === 'memory' ? 'in-memory' : false } : {}) });
  let failed = null;
  const venc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failed = e; } });
  venc.configure({ codec: pick.video, width, height, bitrate: 10_000_000, framerate: fps, ...(pick.avc ? { avc: pick.avc } : {}) });
  const aenc = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => { failed = e; } });
  aenc.configure({ codec: pick.audio, sampleRate: RATE, numberOfChannels: 2, bitrate: 192_000 });
  // the audio first: the render in 100 ms pieces of planar float, straight from its channels
  const pcm = await at48k(audio), L = pcm.getChannelData(0), R = pcm.getChannelData(1), piece = RATE / 10;
  const feed = (n, data, frame) => { const ad = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((frame / RATE) * 1e6), data }); aenc.encode(ad); ad.close(); };
  for (let i = 0; i < pcm.length; i += piece) {
    const n = Math.min(piece, pcm.length - i), data = new Float32Array(2 * n);
    data.set(L.subarray(i, i + n), 0); data.set(R.subarray(i, i + n), n);
    feed(n, data, i);
    if (aenc.encodeQueueSize > 50) await new Promise((r) => setTimeout(r, 4));
  }
  const canvas = new OffscreenCanvas(width, height), ctx = canvas.getContext('2d');
  const { frames } = await renderFrames({ world, score, stream, seconds, ctx, w: width, h: height, fps, tail, clip, progress,
    emit: async (k) => {
      if (failed) throw failed;
      while (venc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4)); // let the encoder catch up before the queue balloons
      const frame = new VideoFrame(canvas, { timestamp: Math.round((k / fps) * 1e6), duration: Math.round(1e6 / fps) });
      venc.encode(frame, { keyFrame: k % (fps * 2) === 0 }); frame.close();
    } });
  await venc.flush(); await aenc.flush();
  if (failed) throw failed;
  muxer.finalize(); venc.close(); aenc.close();
  await sink.close();
  const blob = sink.blob?.();
  return { blob, ext: pick.ext, frames, seconds, bytes: blob ? blob.size : sink.size?.() ?? 0 };
}
