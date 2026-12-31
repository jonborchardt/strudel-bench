// One song's YouTube set, in youtube/<song>/ (gitignored): the full video, two Shorts and the text to paste.
//   npm run youtube -- songs/x.strudel find                    candidates.png: six moments to choose two from
//   npm run youtube -- songs/x.strudel make --a <bar> --b <bar>  renders what is missing and writes upload.md
//   npm run youtube -- songs/x.strudel make                    after a url or a text changed: upload.md again
//   npm run youtube -- rebuild [--videos] [song ...]           on a fresh clone: every song's folder again from the notes, thumbnails and sheets, no videos unless asked
//   npm run youtube -- audit                                   what is wrong on the channel, for the videos page (youtube-audit.mjs)
// make also draws the three thumbnails from the notes' youtube.thumb (thumbs(), below).
// Bars are song cycles counted from 0, as the candidates print them. The words, the urls and the chosen bars live in
// songs/<song>.notes.json under `youtube` (its `shorts` are { a, b, credit }), so the folder can always be made again. The full
// video is rendered only while the notes have no url for it. A file that exists is kept: delete it to render it again.
// Its own server and headless page; CHROME and CHROME_ARGS as in scripts/world.mjs (the real gpu is the default here).
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { packsOf } from '../lib/packs.mjs';
import { youtubeView } from '../web/compose.mjs';
import { shortText } from '../web/videos.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHORT = { width: 1080, height: 1920 }, MIN = 15, MAX = 30, WANT = 24; // seconds
export const mmss = (t) => `${Math.floor(Math.round(t) / 60)}:${String(Math.round(t) % 60).padStart(2, '0')}`;

/** How many bars a Short lasts at this tempo: whole fours when one fits 15 to 30 seconds, else twos, else single bars; the nearest to 24 seconds. */
export function barsFor(cps) {
  for (const step of [4, 2, 1]) {
    const fit = Array.from({ length: 64 }, (_, i) => (i + 1) * step).filter((b) => b / cps >= MIN && b / cps <= MAX);
    if (fit.length) return fit.reduce((p, b) => (Math.abs(b / cps - WANT) < Math.abs(p / cps - WANT) ? b : p));
  }
  return Math.max(1, Math.round(WANT * cps));
}

/**
 * The moments of a song worth a Short, best first, from its score alone. `a` opens on something landing (a section's
 * first beat, eight bars into a long one, or a line sung from the bar's first beat); `b` starts before a section that lands harder, which comes half way
 * through. A Short has to be in it from its first second: `voices` are the sung or spoken clips as { from, to } in bars,
 * and one starting in the first bar counts most; a build is only offered with one. Opening inside a line costs a lot
 * unless the next one comes in that first bar (then it is only the last one's tail), ending inside one a little.
 */
export function momentsOf(score, voices = [], bars = barsFor(score.cps)) {
  const out = [], S = score.sections, slack = 0.1;
  const inside = (at) => voices.some((v) => v.from < at - slack && v.to > at + slack);
  const onBeat = (at) => voices.some((v) => Math.abs(v.from - at) <= slack);
  const add = (kind, bar, s, points, why) => {
    if (bar < 0 || bar + bars > score.total + 1e-6) return;
    const sung = voices.some((v) => v.from >= bar - slack && v.from < bar + 1);
    if (kind === 'b' && !sung) return;
    if (inside(bar)) { points -= sung ? 0.3 : 1.5; why.push(sung ? 'over the tail of a line' : 'opens inside a vocal line'); }
    if (inside(bar + bars)) { points -= 0.3; why.push('ends inside a vocal line'); }
    if (sung) { points += 0.8; why.push('a voice in the first bar'); }
    if (onBeat(bar)) { points += 0.3; why.push('sung from the first beat'); }
    out.push({ kind, bar, bars, section: s.name, points, why });
  };
  S.forEach((s, i) => {
    const prev = S[i - 1], jump = Math.max(0, s.energy - (prev?.energy ?? 0)), peak = s.name === score.climax || s.name === score.peak;
    const why = () => [...(jump > 0.15 && prev ? ['lands harder than what came before'] : []), ...(prev?.dropout ? ['out of a silence'] : []), ...(peak ? ['the climax'] : [])];
    const base = s.energy + (peak ? 0.3 : 0) + (prev?.dropout ? 0.4 : 0);
    add('a', s.at, s, base + jump, why());
    for (let bar = s.at + 8; bar + 4 <= s.until; bar += 8) add('a', bar, s, s.energy + (peak ? 0.3 : 0), peak ? ['the climax'] : []);
    for (const bar of new Set(voices.map((v) => Math.round(v.from)))) if (bar > s.at && bar + 1 < s.until && (bar - s.at) % 8 && onBeat(bar)) add('a', bar, s, s.energy + (peak ? 0.3 : 0), peak ? ['the climax'] : []);
    if (prev && jump > 0.05) add('b', s.at - Math.floor(bars / 2), s, base + 1.5 * jump + (prev.riser || prev.sweep ? 0.3 : 0), [`builds into ${s.name}`, ...why()]);
  });
  return out.sort((p, q) => q.points - p.points);
}

/** The first `n` of a ranked list that do not overlap one another. */
export const apart = (list, n) => list.reduce((keep, m) => (keep.length < n && keep.every((k) => Math.abs(k.bar - m.bar) >= Math.min(k.bars, m.bars)) ? [...keep, m] : keep), []);

/** What the declared packs ask for: a credit line each, whether any asks to be credited, and whether any forbids earning from the video (or states no licence to publish under). */
export function rightsOf(names, packs) {
  const rows = names.map((n) => ({ name: n, license: packs[n]?.license ?? null, source: packs[n]?.source ?? '', deploy: !!packs[n]?.deploy }));
  return { rows, credit: rows.some((r) => !/^(CC0|public domain)/i.test(r.license ?? '')), noMoney: rows.some((r) => !r.deploy || !r.license || /\bNC\b|noncommercial/i.test(r.license)) };
}

/**
 * upload.md: the videos in the order they go up, each with everything youtube's upload form asks, one block for each box.
 * `files` and `thumbs`: which exist, by full, a, b; `dir` is the folder they are in, so the file dialogs can be given a whole path.
 */
export function uploadSheet(name, notes, { rights, cps, files = {}, thumbs = {}, dir = '' }) {
  const y = notes.youtube ?? {}, sh = y.shorts ?? {}, out = [`# ${name}: YouTube upload`, ''], todo = [];
  const block = (label, text) => out.push(`**${label}**`, '', '```text', text, '```', '');
  if (rights.noMoney) out.push('> **Do not monetize any of these three.** A sample pack in this song is noncommercial or has no stated licence to earn from. A copyright claim is possible.', '');
  const up = (v) => { if (v.url) out.push(`Already up: ${v.url}${v.published ? ` (published ${v.published})` : ''}`, ''); return !!v.url; };
  const paths = (k) => { for (const [label, f] of [['video file', files[k]], ['thumbnail file', thumbs[k]]]) if (f) block(label, path.join(dir, f)); };
  const settings = () => block('settings', ['Audience: No, it\'s not made for kids', 'Age restriction: No', 'Paid promotion: No',
    'AI use: Yes (coding agents wrote the notes, and the music is the point of the video)', 'Category: Music', 'Video language: English',
    `License: Standard YouTube License${rights.noMoney ? ' (not Creative Commons: that option allows commercial use, the vocal\'s licence does not)' : ''}`,
    ...(rights.noMoney ? ['Monetization: Off'] : []), 'Visibility: Schedule, 9:00 AM Pacific (or Public to release at once)'].join('\n'));
  const fits = (what, text, most) => { if (text.length > most) todo.push(`${what} is ${text.length} characters, youtube takes ${most}`); };
  out.push('## Day 1: the full video', '');
  if (!up(y)) {
    if (y.release) out.push(`Release on: ${y.release}`, ''); // a day that matters (a holiday): the videos page's plan puts it there
    out.push(files.full ? `File: \`${files.full}\`` : 'File: not rendered yet', '');
    paths('full');
    for (const b of youtubeView(notes)?.blocks ?? []) { block(b.name, b.text); fits(`the full video's ${b.name}`, b.text, { title: 100, description: 5000, tags: 500 }[b.name]); }
    settings();
    todo.push('the full video\'s url: upload it, then give the url to Claude (or write it to youtube.url in the notes and run make again)');
    if (!y.title || !y.description) todo.push('the full video\'s title and description');
  }
  if (!y.thumb) todo.push('the thumbnails (youtube.thumb)');
  const order = sh.first === 'b' ? ['b', 'a'] : ['a', 'b'];
  order.forEach((k, i) => {
    const s = sh[k];
    if (!s) return;
    out.push(`## Day ${i ? 4 : 2}: Short ${k.toUpperCase()}`, '', files[k] ? `File: \`${files[k]}\`` : 'File: not rendered yet', '', `From ${mmss(s.bar / cps)} of the song, ${Math.round(s.bars / cps)} seconds.`, '');
    if (up(s)) return;
    paths(k);
    if (s.title && s.description) { block('title', s.title); block('description', shortText(y, s)); fits(`Short ${k.toUpperCase()}'s title`, s.title, 100); } else todo.push(`Short ${k.toUpperCase()}'s title and description`);
    if (y.tags?.length) block('tags', y.tags.join(', '));
    block('related video', y.title ?? 'the full video'); // studio's picker searches by title
    block('related video link', y.url || 'the full video goes up first: give its url to Claude and it appears here');
    settings();
  });
  if (rights.credit && !sh.credit && (sh.a || sh.b)) todo.push('the credit line for both Shorts (youtube.shorts.credit): a pack below asks for one');
  if (rights.rows.length) out.push('## Sample packs and their licences', '', ...rights.rows.map((r) => `- ${r.name}: ${r.license ?? 'no licence stated'}${r.source ? ` (${r.source})` : ''}`), '');
  if (todo.length) out.push('## Still missing', '', ...todo.map((t) => `- ${t}`), '');
  return out.join('\n');
}

// ---------- the command line, from here ----------

async function openSong(song) {
  process.env.RENDER_TIMEOUT ??= String(12 * 3600_000); // a full video through a 3D world is hours, not minutes
  const { createServer } = await import('../server.mjs');
  const { default: pw } = await import('playwright-core');
  const server = createServer(); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const args = process.env.CHROME_ARGS ?? (process.platform === 'win32' ? '--use-angle=d3d11 --ignore-gpu-blocklist' : '');
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--autoplay-policy=no-user-gesture-required', ...args.split(' ').filter(Boolean)] });
  const page = await browser.newPage(), port = server.address().port;
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('crash', () => { console.error('the page crashed'); process.exit(1); }); // else the render waits for hours
  await page.goto(`http://localhost:${port}/#${song}`);
  await page.waitForFunction(() => document.querySelector('#status')?.textContent.startsWith('packs'), null, { timeout: 120000 });
  return { page, port, close: async () => { await browser.close().catch(() => {}); server.close(); } };
}

/** The sung and spoken clips of a song as { from, to } in bars: raw hits on a declared pack that holds a voice, for as long as the file lasts. */
function voicesOf(events, names, packs, cps) {
  const seconds = new Map();
  for (const n of names.filter((n) => /voice|speech|vocal/i.test(n) || fs.existsSync(path.join(ROOT, 'samples/user', n, 'speech.json')))) {
    const file = path.join(ROOT, 'samples/user', n, 'meta.json'), meta = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    for (const [sound, files] of Object.entries(packs[n]?.sounds ?? {})) seconds.set(sound, meta[files[0]]?.seconds ?? 2);
  }
  return events.filter((e) => seconds.has(e.sound)).map((e) => ({ from: e.t * cps, to: (e.t + seconds.get(e.sound)) * cps }));
}

async function find(song, dir, names, packs) {
  const { page, close } = await openSong(song);
  try {
    const { score, events } = await page.evaluate(async () => {
      const { composeVisual, onsetsOf } = await import('/lib/visual.mjs'), { worldOf } = await import('/web/visual/stage.mjs');
      const { streamOf } = await import('/web/visual/export.mjs'), { createPerformance } = await import('/web/visual/host.mjs');
      const pat = await strudelBench.evalCode(strudelBench.source()), ir = pat?.strudel;
      if (!ir) throw new Error('not a song() file: there are no sections to choose from');
      const score = composeVisual(ir, { onsets: onsetsOf(ir, 2) }), stream = streamOf(pat), world = worldOf(score);
      const perf = createPerformance(world, score, { w: 9, h: 16 }); await world.prepare?.();
      for (const e of stream) perf.push(e);
      perf.advance(0, 0);
      const small = new OffscreenCanvas(90, 160), sc = small.getContext('2d', { willReadFrequently: true }), big = new OffscreenCanvas(216, 384), bc = big.getContext('2d');
      let t = 0;
      const to = (want) => { while (t < want - 1e-6) { t = Math.min(want, t + 0.1); perf.advance(t, t * score.cps); } };
      const pixels = () => { perf.draw(bc, 216, 384); sc.drawImage(big, 0, 0, 90, 160); return sc.getImageData(0, 0, 90, 160).data; };
      // every wanted instant in one pass through the song: a still, or one side of a pair round a hit
      globalThis.__look = async (jobs) => {
        const stills = {}, before = {}, moved = {};
        for (const j of jobs.sort((a, b) => a.t - b.t)) {
          to(j.t); const d = pixels();
          if (j.still !== undefined) stills[j.id + ':' + j.still] = await createImageBitmap(big);
          else if (j.side === 0) before[j.id + ':' + j.hit] = d;
          else { const b = before[j.id + ':' + j.hit]; let n = 0; for (let i = 0; i < d.length; i += 4) n += Math.abs(d[i] - b[i]) + Math.abs(d[i + 1] - b[i + 1]) + Math.abs(d[i + 2] - b[i + 2]); (moved[j.id] ??= []).push(n / (d.length / 4) / 3); }
        }
        globalThis.__stills = stills;
        return moved;
      };
      return { score: JSON.parse(JSON.stringify(score)), events: stream.map((e) => ({ t: e.t, sound: e.sound, gain: e.gain })) };
    });
    const { cps } = score, ranked = momentsOf(score, voicesOf(events, names, packs, cps));
    const list = apart(ranked, 10).map((m, id) => ({ ...m, id }));
    if (!list.length) throw new Error('no moment fits: the song is shorter than a Short, or has one section');
    const jobs = [];
    for (const m of list) {
      const from = m.bar / cps, len = m.bars / cps;
      [0.02, 0.25, 0.5, 0.75, 0.97].forEach((f, still) => jobs.push({ id: m.id, still, t: from + f * len }));
      // the four loudest hits of the four quarters: the picture just before and a tenth of a second after
      for (let hit = 0; hit < 4; hit++) {
        const q = events.filter((e) => e.t >= from + (hit / 4) * len + 0.05 && e.t < from + ((hit + 1) / 4) * len), top = q.reduce((p, e) => (!p || e.gain > p.gain ? e : p), null);
        if (top) jobs.push({ id: m.id, hit, side: 0, t: top.t - 0.02 }, { id: m.id, hit, side: 1, t: top.t + 0.1 });
      }
    }
    const moved = await page.evaluate((jobs) => globalThis.__look(jobs), jobs);
    for (const m of list) m.moved = (moved[m.id] ?? []).reduce((a, b) => a + b, 0) / (moved[m.id]?.length || 1);
    const topOf = (k) => Math.max(1e-6, ...list.map((m) => m[k])), P = topOf('points'), M = topOf('moved');
    for (const m of list) m.score = m.points / P + m.moved / M; // the music and the picture count the same
    const shown = list.sort((p, q) => q.score - p.score).slice(0, 6), best = [shown.filter((_, i) => i % 2 === 0), shown.filter((_, i) => i % 2)]; // best first, left to right
    shown.forEach((m, i) => { m.n = i + 1; m.label = `${m.n}.  bar ${m.bar}  ·  ${mmss(m.bar / cps)}, ${Math.round(m.bars / cps)} s  ·  ${m.section}  ·  picture ${Math.round((100 * m.moved) / M)}%`; m.text = [m.kind === 'a' ? 'straight in' : 'the hit comes half way', ...m.why].join(', '); });
    const b64 = await page.evaluate(async (cols) => {
      const W = 1090, H = 456, cv = new OffscreenCanvas(cols.length * W + 10, 50 + H * Math.max(...cols.map((c) => c.length))), c = cv.getContext('2d');
      c.fillStyle = '#16181c'; c.fillRect(0, 0, cv.width, cv.height); c.textBaseline = 'middle';
      cols.forEach((col, x) => {
        c.fillStyle = '#8fd'; c.font = '600 24px system-ui'; c.fillText(x ? '' : 'Choose two, best first. None overlap.', x * W + 10, 26);
        col.forEach((m, y) => {
          const X = x * W + 10, Y = 50 + y * H;
          c.fillStyle = '#fff'; c.font = '600 22px system-ui'; c.fillText(m.label, X, Y + 16, W - 20);
          c.fillStyle = '#aab'; c.font = '18px system-ui'; c.fillText(m.text, X, Y + 42, W - 20);
          for (let i = 0; i < 5; i++) c.drawImage(globalThis.__stills[`${m.id}:${i}`], X + i * 216, Y + 60);
        });
      });
      const buf = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = '';
      for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
      return btoa(s);
    }, best.filter((c) => c.length));
    const file = path.join(dir, 'candidates.png'); fs.writeFileSync(file, Buffer.from(b64, 'base64'));
    for (const m of shown) console.log(`${m.label}  ·  ${m.text}`);
    console.log(file);
  } finally { await close(); }
}

/**
 * How a file came to be, kept in the notes beside what it is of (`made`), because the code moves on: the worlds it shows, the commit,
 * the day. `dirty` says the code had changes that commit does not hold; `guess` marks a row worked out afterwards from the publish date.
 */
export function madeOf(worlds) {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim(), dirty = git('status', '--porcelain', '--', 'lib', 'web', 'limner', 'limner-spatial', 'scripts', 'samples/user', 'songs/*.strudel') !== '';
  return { worlds, commit: git('rev-parse', '--short=10', 'HEAD'), ...(dirty && { dirty }), on: new Date().toLocaleDateString('sv') };
}
const worldsOf = (visual) => (visual.composition?.worlds?.length ? visual.composition.worlds : [visual.world]);

const thumbAt = (dir, k) => path.join(dir, `thumb-${k === 'full' ? 'full' : `short-${k}`}.jpg`);

/**
 * The thumbnails that are missing, all in one style: the song's name in big white letters beside (full) or over (Shorts)
 * a frame of its video. From youtube.thumb: { lines: ['ECHO', 'PLEX'], at: 79, crop: '135% 0% 50%', side: 'left', a: 6, b: 2 }:
 * `at` is the second of the song behind the full one, `world` the world to draw it in when the uploaded video shows another than the song plays now (or the second of an overlay), `crop` its size and place (css background), `side` where the
 * title stands, `a` and `b` the seconds into each Short, `say` { a, b } a smaller second line on each, so two Shorts side
 * by side do not look like one uploaded twice. Bahnschrift is a Windows font: elsewhere it falls back.
 */
async function thumbs(song, dir, y, cps, own) {
  const t = y.thumb, made = {}, want = t ? ['full', 'a', 'b'].filter((k) => (k === 'full' || y.shorts?.[k]) && !fs.existsSync(thumbAt(dir, k))) : [];
  if (!want.length) return made;
  const { page, port, close } = await openSong(song);
  try {
    const world = t.world ?? own;
    // one frame of the song in its world, at a second of the song: the full thumbnail's, and a Short's when its video is not here
    const frame = (at, size) => {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'thumb-'));
      try {
        execFileSync(process.execPath, [path.join(ROOT, 'scripts/world.mjs'), song, world, 'frames', at.toFixed(2), '--size', size, '--out', tmp], { env: { CHROME_ARGS: process.platform === 'win32' ? '--use-angle=d3d11 --ignore-gpu-blocklist' : '', ...process.env }, stdio: ['ignore', 'ignore', 'inherit'] });
        return `data:image/png;base64,${fs.readFileSync(path.join(tmp, fs.readdirSync(tmp)[0])).toString('base64')}`;
      } finally { fs.rmSync(tmp, { recursive: true }); }
    };
    await page.goto(`http://localhost:${port}/youtube/index.json`); // an empty enough page on the server's own origin, so a frame of a Short can be read back
    for (const k of want) {
      const full = k === 'full', [w, h] = full ? [1920, 1080] : [SHORT.width, SHORT.height], esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
      let img;
      if (full) img = frame(t.at, '1920x1080');
      else if (path.dirname(dir) !== path.join(ROOT, 'youtube') || !fs.existsSync(path.join(dir, `short-${k}.mp4`))) img = frame(y.shorts[k].bar / cps + (t[k] ?? 1), `${SHORT.width}x${SHORT.height}`);
      else img = await page.evaluate(async ([src, at]) => {
        const v = document.createElement('video'), c = document.createElement('canvas'); v.muted = true; v.src = src;
        await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('cannot decode ' + src)); });
        await new Promise((ok) => { v.onseeked = () => setTimeout(ok, 200); v.currentTime = at; });
        c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
        return c.toDataURL('image/png');
      }, [`/youtube/${path.basename(dir)}/short-${k}.mp4`, t[k] ?? 1]);
      const right = t.side === 'right', [size, x, yy] = (t.crop ?? 'cover 50% 50%').split(' ');
      await page.setViewportSize({ width: w, height: h });
      await page.setContent(`<style>body{margin:0;background:#000;overflow:hidden} div{position:absolute} .over{inset:0}
        #t{display:inline-block} p{display:table;margin:40px auto 0;padding:26px 40px 30px;border-radius:24px;background:rgba(0,0,0,.78);font-size:132px;line-height:1;text-shadow:none} #at{font:700 330px/.86 Bahnschrift,'Arial Narrow',sans-serif;font-stretch:75%;color:#fff;text-shadow:0 4px 34px rgba(0,0,0,.8);white-space:nowrap;${full ? `${right ? 'right' : 'left'}:64px;top:50%;transform:translateY(-50%)` : 'top:230px;left:50%;transform:translateX(-50%);text-align:center'}}</style>
        <div class="over" style="background:url(${img}) ${full ? `${x} ${yy}/${size}` : 'center/cover'};filter:contrast(1.14) saturate(1.2) brightness(1.12)"></div>
        <div class="over" style="background:linear-gradient(${full ? `${right ? 270 : 90}deg,rgba(0,0,0,.72),transparent 58%` : 'rgba(0,0,0,.8),transparent 50%'})"></div>
        <div id="at"><span id="t">${t.lines.map(esc).join('<br>')}</span>${!full && t.say?.[k] ? `<p>${esc(t.say[k])}</p>` : ''}</div>`);
      await page.evaluate(async ([wide, most]) => { await document.fonts.ready; await Promise.all(document.getAnimations().map((a) => a.finished)); const e = document.querySelector('#t'); e.style.fontSize = `${Math.min((330 * wide) / e.offsetWidth, most)}px`; }, full ? [t.lines.length > 1 ? 840 : 1120, 520] : [900, 420]);
      await page.screenshot({ path: thumbAt(dir, k), type: 'jpeg', quality: 92 });
      made[k] = madeOf([world]);
      console.log(thumbAt(dir, k));
    }
    return made;
  } finally { await close(); }
}

async function make(song, dir, names, packs, picks, { videos = true, record = true } = {}) {
  const name = song.replace(/\.strudel$/, ''), file = path.join(ROOT, 'songs', `${name}.notes.json`);
  const read = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {});
  const { checkFile } = await import('./check.mjs');
  const { cps, total, ...visual } = (await checkFile(path.join(ROOT, 'songs', song))).visual ?? {};
  const keep = (fn) => { if (!record) return; const n = read(); fn((n.youtube ??= {})); fs.writeFileSync(file, JSON.stringify(n, null, 2) + '\n'); }; // read again each time: a render is long and the notes may have moved
  if (!cps) throw new Error('not a song() file, or it does not check clean: npm run check -- ' + song);
  const notes = read(), y = (notes.youtube ??= {}), had = JSON.stringify(notes);
  const at = (k) => ['mp4', 'webm'].map((e) => path.join(dir, `${k === 'full' ? 'full' : `short-${k}`}.${e}`)).find((f) => fs.existsSync(f));
  for (const k of ['a', 'b']) if (picks[k] !== undefined) {
    const bar = Number(picks[k]), bars = barsFor(cps);
    if (!(bar >= 0 && bar + bars <= total + 1e-6)) throw new Error(`--${k} ${picks[k]}: a bar from 0 to ${total - bars}`);
    if (!y.shorts) { // which goes up first alternates from song to song, so the day is not mistaken for the kind of clip
      const others = fs.readdirSync(path.join(ROOT, 'songs')).filter((f) => f.endsWith('.notes.json') && JSON.parse(fs.readFileSync(path.join(ROOT, 'songs', f), 'utf8')).youtube?.shorts).length;
      y.shorts = { first: others % 2 ? 'b' : 'a' };
    }
    const old = y.shorts[k];
    if (old && old.bar !== bar) for (const f of [at(k), thumbAt(dir, k)]) if (f) fs.rmSync(f, { force: true }); // this tool's own renders of the moment chosen before
    y.shorts[k] = { ...old, bar, bars };
  }
  if (JSON.stringify(notes) !== had) fs.writeFileSync(file, JSON.stringify(notes, null, 2) + '\n');
  const want = !videos ? [] : [...(y.url && record ? [] : ['full']), ...['a', 'b'].filter((k) => y.shorts?.[k])].filter((k) => !at(k));
  if (want.length) {
    const { renderVia } = await import('./render.mjs'), { page, port, close } = await openSong(song);
    let said = '';
    const tick = setInterval(async () => { const s = await page.evaluate(() => document.querySelector('#status').textContent).catch(() => said); if (s !== said) console.log(said = s); }, 15_000);
    try {
      for (const k of want.sort((p, q) => (p === 'full') - (q === 'full'))) { // the Shorts first: they are ready to look at while the long one runs
        const s = y.shorts?.[k], t0 = Date.now();
        const made = await renderVia({ song, video: true, name: `_yt_${name}-${k}`, ...(k === 'full' ? {} : { clip: { bar: s.bar, bars: s.bars }, size: SHORT }) }, port);
        const to = path.join(dir, `${k === 'full' ? 'full' : `short-${k}`}${path.extname(made)}`);
        fs.renameSync(path.resolve(ROOT, made), to);
        keep((n) => { (k === 'full' ? n : n.shorts[k]).made = madeOf(worldsOf(visual)); });
        console.log(`${to} (${(fs.statSync(to).size / 1e6).toFixed(0)} MB, took ${mmss((Date.now() - t0) / 1000)})`);
      }
    } finally { clearInterval(tick); await close(); }
  }
  const drawn = await thumbs(song, dir, y, cps, visual.world);
  if (Object.keys(drawn).length) keep((n) => { n.thumb.made = { ...n.thumb.made, ...drawn }; });
  // when a video went up, from its own public page, once
  for (const at of record ? [(n) => n, (n) => n.shorts?.a, (n) => n.shorts?.b] : []) if (at(y)?.url && !at(y).published) {
    const v = at(y);
    const day = await fetch(v.url).then((r) => r.text()).then((t) => /itemprop="datePublished" content="(\d{4}-\d\d-\d\d)/.exec(t)?.[1]).catch(() => null);
    if (day) keep((n) => { at(n).published = day; }); else console.log(`no publish date found on ${v.url}: is it public yet?`);
  }
  const files = Object.fromEntries(['full', 'a', 'b'].map((k) => [k, at(k) && path.basename(at(k))]));
  const sheet = path.join(dir, 'upload.md');
  fs.writeFileSync(sheet, uploadSheet(name, read(), { rights: rightsOf(names, packs), cps, files, dir, thumbs: Object.fromEntries(['full', 'a', 'b'].filter((k) => fs.existsSync(thumbAt(dir, k))).map((k) => [k, path.basename(thumbAt(dir, k))])) }));
  console.log(sheet);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: o, positionals: [arg, ...more] } = parseArgs({ allowPositionals: true, options: { a: { type: 'string' }, b: { type: 'string' }, videos: { type: 'boolean' }, out: { type: 'string' } } });
  if (arg === 'audit') { try { await (await import('./youtube-audit.mjs')).audit(); process.exit(0); } catch (e) { console.error(e.message); process.exit(1); } }
  if (arg === 'rebuild') {
    const { userPacks } = await import('../server.mjs'), packs = userPacks(), base = path.resolve(o.out ?? path.join(ROOT, 'youtube')), asked = more.map((s) => path.basename(s, '.strudel')); // --out: into another folder, to compare
    const todo = fs.readdirSync(path.join(ROOT, 'songs')).filter((f) => f.endsWith('.notes.json')).map((f) => f.slice(0, -11)).filter((s) => (!asked.length || asked.includes(s)) && JSON.parse(fs.readFileSync(path.join(ROOT, 'songs', `${s}.notes.json`), 'utf8')).youtube?.thumb);
    let failed = 0;
    for (const s of todo) {
      const dir = path.join(base, s); fs.mkdirSync(dir, { recursive: true });
      try { await make(`${s}.strudel`, dir, packsOf(fs.readFileSync(path.join(ROOT, 'songs', `${s}.strudel`), 'utf8')), packs, {}, { videos: !!o.videos, record: false }); } catch (e) { failed++; console.error(`${s}: ${e.message}`); }
    }
    console.log(`${todo.length - failed} of ${todo.length} songs in ${base}`);
    process.exit(failed ? 1 : 0);
  }
  const song = path.basename(arg ?? ''), src = path.join(ROOT, 'songs', song), [mode] = more;
  if (!song.endsWith('.strudel') || !fs.existsSync(src) || !['find', 'make'].includes(mode)) { console.error('usage: npm run youtube -- audit | rebuild [--videos] [song ...] | songs/x.strudel find | make [--a <bar>] [--b <bar>]'); process.exit(2); }
  const { userPacks } = await import('../server.mjs'), dir = path.join(ROOT, 'youtube', song.replace(/\.strudel$/, ''));
  fs.mkdirSync(dir, { recursive: true });
  const names = packsOf(fs.readFileSync(src, 'utf8'));
  try { await (mode === 'find' ? find(song, dir, names, userPacks()) : make(song, dir, names, userPacks(), o)); process.exit(0); }
  catch (e) { console.error(e.message); process.exit(1); }
}
