// What is wrong on the channel, read from its public pages: npm run youtube -- audit
// Writes youtube/issues.md (gitignored; the videos page's home shows it) and mends the descriptions in the notes, so the text to
// paste and the notes stay one text. Run it again after fixing: a fixed issue is gone from the list. It reads youtube, never writes to it.
import fs from 'node:fs';
import path from 'node:path';
import { packsOf } from '../lib/packs.mjs';
import { youtubeView } from '../web/compose.mjs';
import { issuesOf, shortText } from '../web/videos.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), SONGS = path.join(ROOT, 'songs');
const CHANNEL = 'https://www.youtube.com/@JonathanBorchardt', BLOG = 'https://jonborchardt.github.io/blog/', BENCH = 'https://jonborchardt.github.io/strudel-bench/';
const RECORDED = '2026-10-09'; // the day the rooms pack became recordings that ask for a credit; a video older than that has the generated ones
const PLAIN = 'Play and edit this song in your browser at jonborchardt.github.io/strudel-bench'; // no https:// in it, so youtube makes no link of it

/** The credit for the recorded rooms (`ir: 'hall'`) a song's source uses, from the table in the pack's LICENSE-ASSETS.md, or ''. */
export function roomCredit(src, table) {
  const rows = [...new Set([...src.matchAll(/\bir:\s*['"](\w+)['"]/g)].map((m) => m[1]))].map((ir) => table.split('\n').find((l) => l.startsWith(`| ${ir}.wav |`))?.split('|').map((c) => c.trim())).filter(Boolean);
  return rows.length ? `The reverb is recorded from real places: ${rows.map((r) => `${r[2].replace(/ \([^)]*\)$/, '')}, by ${r[3]}`).join('; ')}. OpenAIR, University of York, CC BY 4.0: https://creativecommons.org/licenses/by/4.0/` : '';
}

/** A description put right. `post` is the address of the song's blog post when it is online, `play` its page in the browser when it is deployed, `credit` its roomCredit. */
export function mend(text, { post, play, credit }) {
  let t = text.replace(/\r/g, '').replace(/^DESCRIPTION\n/, '');
  if (!post) t = t.replace(/(?:Read about how this song was made:\n)?https:\/\/jonborchardt\.github\.io\/blog\/song-[\w-]+\/\n/g, '');
  else if (!t.includes(post)) {
    const own = `Read about how this song was made:\n${post}\n`, all = 'All of my music, with the story behind each song:\n';
    t = t.includes(all) ? t.replace(all, () => own + all) : t.replace(/^Chapters$/m, () => `${own}${all}${BLOG}series/music/\n\nChapters`);
  }
  if (play && !t.includes(play)) {
    const line = `Play and edit this song in your browser. Press play, drag a slider, change a note, hear it immediately. Nothing to install:\n${play}`;
    t = t.includes(PLAIN) ? t.replace(/^Play and edit this song in your browser at .*(?:\nhttps:\/\/jonborchardt\.github\.io\/strudel-bench\/#.*)?$/m, () => line) : t.replace(/^Every song here is a text file\./m, (m) => `${line}\n\n${m}`);
  }
  if (credit && !/openair/i.test(t)) t = t.replace(/; the hall is a generated impulse response\./, '.').replace(/ Room: a generated hall impulse shared by every part\./, '').replace(/^Built on Strudel, .*$/m, (m) => `${m}\n${credit}`);
  return t;
}

/** The three answers every video has, a Short too: made with AI, no paid promotion, category Music. */
export const settingsFaults = (live) => [
  ...(live.ai ? [] : ['AI use is not set to Yes: its page has no "Made with AI" label']),
  ...(live.paid ? ['Paid promotion is set to Yes, and it is not one'] : []),
  ...(live.category === 'Music' ? [] : [`Category is ${live.category}, not Music`]),
];

/** What is wrong with one video, the worst first. `live` is what readVideo gives, `dead` the links in it that lead nowhere. */
export function faultsOf(live, { post, postName, play, credit, dead = [], thumb = true }) {
  const d = live.desc, out = [], listed = (d.match(/^\d+:\d\d /gm) ?? []).length;
  if (credit && !/openair/i.test(d)) out.push(`The recorded reverb is not credited, and its licence (CC BY) requires it${/generated (?:hall )?impulse/.test(d) ? '. The description also calls it "generated", which is wrong' : ''}`);
  for (const l of dead) out.push(`Broken link: ${l}`);
  if (post && !d.includes(post)) out.push('No link to its blog post, which is online');
  if (!post) out.push(`Its blog post is not online yet (${postName}). Publish it, then add the link`);
  if (/^DESCRIPTION$/m.test(d)) out.push('It opens with the stray word "DESCRIPTION"');
  if (play && !d.includes(play)) out.push(d.includes(PLAIN) ? 'The play-in-your-browser address cannot be clicked: it has no https://' : 'No link to play the song in the browser');
  if (listed && !live.chapters) out.push('Chapters are written but YouTube does not show them');
  if (/^TAGS$/m.test(d)) out.push(`Tags are in the description${live.tags.length ? '' : ', and the Tags box is empty'}`);
  else if (!live.tags.length) out.push('The Tags box is empty');
  if (!thumb) out.push('Its new thumbnail is made but not uploaded');
  return [...out, ...settingsFaults(live)];
}

/** issues.md, which issuesOf in web/videos.mjs reads back: rows of `{ id, song, title, faults, blocks }`. */
export const issuesSheet = (rows, { checked, total }) => [`# YouTube: what to fix`, '', `Checked: ${checked}, ${total} videos`, '', ...rows.flatMap((r) => [`## ${r.title}`, '', `Video: ${r.id} ${r.song}`, '',
  ...r.faults.map((f) => `- ${f}`), '', ...Object.entries(r.blocks).flatMap(([k, t]) => [`**${k}**`, '', '```text', t, '```', ''])])].join('\n');

/** The video of a song's notes that a live title belongs to and that has no url yet: `{ song, part }`, part being the notes' own object, or null. */
export function claimOf(title, songs) {
  const same = (t) => t && t.trim().toLowerCase() === title.trim().toLowerCase();
  for (const song of songs) { const y = song.notes.youtube; for (const part of [y, y.shorts?.a, y.shorts?.b]) if (part && !part.url && same(part.title)) return { song, part }; }
  return null;
}

/** What changed between two checks (issuesOf's `videos`, before and now), as lines. */
export function changesOf(before, now) {
  const faults = (list) => new Map(list.map((v) => [v.id, v])), b = faults(before), n = faults(now), out = [];
  for (const [id, v] of b) { const gone = v.faults.filter((f) => !n.get(id)?.faults.includes(f)); if (gone.length) out.push(`${n.has(id) ? 'Fixed' : 'All fixed'}: ${v.title}`, ...gone.map((f) => `  - ${f}`)); }
  for (const [id, v] of n) { const more = v.faults.filter((f) => !b.get(id)?.faults.includes(f)); if (more.length) out.push(`New: ${v.title}`, ...more.map((f) => `  - ${f}`)); }
  return out;
}

// ---------- reading the channel, from here ----------

const get = async (url) => {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url, { headers: { 'accept-language': 'en-US' }, signal: AbortSignal.timeout(20_000) }); if (r.status < 500 || i > 1) return { status: r.status, text: await r.text() }; }
    catch (e) { if (i > 1) throw new Error(`${url}: ${e.message}`); }
  }
};
const inSixes = async (list, fn) => { const out = []; for (let i = 0; i < list.length; i += 6) out.push(...await Promise.all(list.slice(i, i + 6).map(fn))); return out; };

async function readVideo(id) {
  const { text } = await get(`https://www.youtube.com/watch?v=${id}`), json = /ytInitialPlayerResponse\s*=\s*(\{.+?\});(?:var|<\/script>)/s.exec(text)?.[1], p = json && JSON.parse(json), v = p?.videoDetails, m = p?.microformat?.playerMicroformatRenderer;
  if (!v || !m) throw new Error(`could not read video ${id}: youtube sent no details`); // never a clean bill for a page that was not read
  return { id, title: v.title, desc: (v.shortDescription ?? '').replace(/\r/g, ''), tags: v.keywords ?? [], category: m.category, published: m.publishDate.slice(0, 10), chapters: (text.match(/"chapterRenderer"/g) ?? []).length,
    ai: /"(?:label":"AI: Content was|content":"Made) (?:made )?with AI"/.test(text), paid: !!p.paidContentOverlay }; // the labels a viewer sees; the page is asked for in English
}

/** Which videos wear the thumbnail in their song's folder: both pictures shrunk to 32 x 18 and compared. */
async function worn(rows) {
  const { default: pw } = await import('playwright-core'), browser = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined }), out = {};
  try {
    const page = await browser.newPage(), data = (b) => `data:image/jpeg;base64,${Buffer.from(b).toString('base64')}`;
    for (const { id, file } of rows) {
      const live = await (await fetch(`https://i.ytimg.com/vi/${id}/hq720.jpg`)).arrayBuffer();
      const same = await page.evaluate(async (srcs) => {
        const [a, b] = await Promise.all(srcs.map(async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = new OffscreenCanvas(32, 18).getContext('2d'); c.drawImage(i, 0, 0, 32, 18); return c.getImageData(0, 0, 32, 18).data; }));
        const px = (d) => { const v = d.filter((_, i) => i % 4 < 3), m = v.reduce((n, x) => n + x, 0) / v.length; return Array.from(v, (x) => x - m); }, p = px(a), q = px(b), dot = (x, y) => x.reduce((n, v, i) => n + v * y[i], 0);
        return dot(p, q) / Math.sqrt(dot(p, p) * dot(q, q) || 1); // correlation, not brightness: two dark pictures are not the same one
      }, [data(live), data(fs.readFileSync(file))]);
      out[id] = same > 0.9;
      console.log(`thumbnail of ${id}: ${same.toFixed(2)} alike, ${out[id] ? 'the new one' : 'not the new one'}`);
    }
  } finally { await browser.close(); }
  return out;
}

export async function audit() {
  const ids = [...new Set((await inSixes(['videos', 'shorts'], async (tab) => [...(await get(`${CHANNEL}/${tab}`)).text.matchAll(/"videoId":"([\w-]{11})"/g)].map((m) => m[1]))).flat())]; // ponytail: the first page of each tab, about 30 videos; the notes' urls below cover the rest
  const table = fs.readFileSync(path.join(ROOT, 'samples/user/rooms/LICENSE-ASSETS.md'), 'utf8');
  const songs = fs.readdirSync(SONGS).filter((f) => f.endsWith('.notes.json')).map((f) => ({ name: f.slice(0, -11), file: path.join(SONGS, f), notes: JSON.parse(fs.readFileSync(path.join(SONGS, f), 'utf8')) })).filter((s) => s.notes.youtube?.description);
  const idOf = (u) => /(?:[?&]v=|youtu\.be\/|\/shorts\/)([\w-]{11})/.exec(u ?? '')?.[1], partsOf = (s) => [s.notes.youtube, s.notes.youtube.shorts?.a, s.notes.youtube.shorts?.b].filter(Boolean), save = (s) => fs.writeFileSync(s.file, JSON.stringify(s.notes, null, 2) + '\n');
  for (const s of songs) for (const p of partsOf(s)) { const id = idOf(p.url); if (id && !ids.includes(id)) ids.push(id); }
  if (!ids.length) throw new Error('found no videos on the channel');
  const live = await inSixes(ids, readVideo), deployed = JSON.parse((await get(`${BENCH}songs/index.json`)).text).map((s) => s.name ?? s);
  const known = new Set(songs.flatMap((s) => partsOf(s).map((p) => idOf(p.url))));
  for (const v of live) {
    const c = known.has(v.id) ? null : claimOf(v.title, songs);
    if (!c) continue;
    c.part.url = c.part === c.song.notes.youtube ? `https://www.youtube.com/watch?v=${v.id}` : `https://www.youtube.com/shorts/${v.id}`; c.part.published = v.published; save(c.song);
    console.log(`Uploaded: ${v.title} (now run: npm run youtube -- songs/${c.song.name}.strudel make)`);
  }
  for (const s of songs) s.id = idOf(s.notes.youtube.url);
  const links = [...new Set(live.flatMap((v) => v.desc.match(/https?:\/\/[^\s)]+/g) ?? []))], dead = new Set((await inSixes(links, async (l) => [l, (await get(l)).status])).filter(([, n]) => n === 404 || n === 410).map(([l]) => l));
  const slug = (t) => t.split(' — ')[0].toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  await inSixes(songs, async (s) => {
    const y = s.notes.youtube, v = live.find((x) => x.id === s.id), file = `${s.name}.strudel`, src = fs.readFileSync(path.join(SONGS, file), 'utf8');
    s.postName = `song-${s.name}`; s.post = '';
    for (const n of new Set([s.name, slug(y.title ?? s.name)])) if (!s.post && (await get(`${BLOG}song-${n}/`)).status === 200) s.post = `${BLOG}song-${n}/`;
    s.play = deployed.includes(file) ? `${BENCH}#${file}` : '';
    s.credit = packsOf(src).includes('rooms') && (v?.published ?? '9') >= RECORDED ? roomCredit(src, table) : '';
    const was = `${y.title}\n${y.description}`;
    y.description = mend(y.description, s);
    if (v) y.title = v.title; // a title changed on youtube is the user's choice
    if (`${y.title}\n${y.description}` !== was) { save(s); console.log(`mended the text in ${path.basename(s.file)}`); }
    if (youtubeView(s.notes).blocks[1].text.length > 5000) console.log(`${s.name}: its description is over youtube's 5000 characters`);
  });
  const thumbs = await worn(songs.filter((s) => s.id).map((s) => ({ id: s.id, file: path.join(ROOT, 'youtube', s.name, 'thumb-full.jpg') })).filter((t) => fs.existsSync(t.file)));
  const tidy = (t) => t.replace(/[ \t]+$/gm, '').trim(), rows = [];
  for (const v of live) {
    const s = songs.find((x) => x.id === v.id);
    if (!s) {
      const own = songs.find((x) => partsOf(x).some((p) => idOf(p.url) === v.id)), y = own?.notes.youtube;
      if (!own) { rows.push({ id: v.id, song: '-', title: v.title, faults: ['It is not in any song\'s notes: tell Claude which song it is'], blocks: {} }); continue; }
      const text = shortText(y, partsOf(own).find((p) => idOf(p.url) === v.id)), off = tidy(text) !== tidy(v.desc); // a Short: its own text, no blog, play link or chapters
      const faults = [...(off ? ['Its description is not the one in the notes'] : []), ...(v.tags.length ? [] : ['The Tags box is empty']), ...settingsFaults(v)];
      if (faults.length) rows.push({ id: v.id, song: own.name, title: v.title, faults, blocks: { ...(off && { description: text }), ...(!v.tags.length && y.tags && { tags: y.tags.join(', ') }) } });
      continue;
    }
    const want = Object.fromEntries(youtubeView(s.notes).blocks.map((b) => [b.name, b.text])), faults = faultsOf(v, { ...s, dead: [...dead].filter((l) => v.desc.includes(l)), thumb: thumbs[v.id] ?? true });
    const differs = tidy(want.description) !== tidy(v.desc);
    if (differs && !faults.some((f) => !/^(Its |Category|AI use|Paid promotion|The Tags box)/.test(f))) faults.unshift('Its description is not the one in the notes');
    if (faults.length) rows.push({ id: v.id, song: s.name, title: v.title, faults, blocks: { ...(differs && { description: want.description }), ...(!v.tags.length && want.tags && { tags: want.tags }) } });
  }
  const file = path.join(ROOT, 'youtube', 'issues.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const last = fs.existsSync(file) ? issuesOf(fs.readFileSync(file, 'utf8')) : null;
  fs.writeFileSync(file, issuesSheet(rows, { checked: new Date().toLocaleString('sv').slice(0, 16), total: live.length }));
  const now = issuesOf(fs.readFileSync(file, 'utf8')).videos;
  if (last) console.log(`\nSince ${last.checked}:\n${changesOf(last.videos, now).join('\n') || 'nothing changed'}`);
  console.log(`\n${now.length} of ${live.length} videos have something to fix, the most first:\n${now.map((v) => `${v.id}  ${v.faults.length}  ${v.title}`).join('\n')}\n${file}`);
}
