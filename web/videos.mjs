// The videos page's DOM-free half (videos.html, local only): a song's youtube/ folder sorted into what the page shows, and
// scripts/youtube.mjs's upload.md read back into its parts.

/** The videos among a folder's files, the full one first, then the Shorts, then older takes; `thumb` is the picture that goes with it. */
export function videosOf(files) {
  const rank = (n) => (/^full\./.test(n) ? 0 : /^short-[ab]\.\w+$/.test(n) ? 1 : 2);
  return files.filter((f) => /\.(mp4|webm)$/.test(f.name)).sort((p, q) => rank(p.name) - rank(q.name) || p.name.localeCompare(q.name))
    .map((f) => ({ ...f, thumb: files.find((t) => t.name === `thumb-${f.name.replace(/\.\w+$/, '')}.jpg`) }));
}

// a label and the text that goes in its box, as both sheets write them
const blocksOf = (part) => Object.fromEntries([...part.matchAll(/^\*\*([\w ]+)\*\*\n\n```text\n([\s\S]*?)\n```$/gm)].map((m) => [m[1], m[2]]));

/** The parts of an upload.md that name a video: `[{ name, file, url, from, text }]`, `text` by the name of the box it goes in,
 * `url` and `published` once it is on youtube, `on` a day it has to go up. */
export const sheetOf = (md) => md.split(/^## (?=Day )/m).slice(1).map((part) => ({
  name: part.split('\n', 1)[0].trim(),
  file: /^File: `(.+)`$/m.exec(part)?.[1],
  published: /^Already up: .+\(published (.+)\)$/m.exec(part)?.[1],
  url: /^Already up: (\S+)/m.exec(part)?.[1],
  on: /^Release on: (\S+)/m.exec(part)?.[1],
  from: /^From .+ of the song, .+$/m.exec(part)?.[0],
  text: blocksOf(part),
}));

/** scripts/youtube-audit.mjs's issues.md read back: when the channel was checked and `{ id, song, title, faults, text }` a video, the most to fix first. */
export const issuesOf = (md) => ({
  checked: /^Checked: (.+)$/m.exec(md)?.[1],
  videos: md.split(/^## (?=.*\n\nVideo: )/m).slice(1).map((part) => {
    const [, id, song] = /^Video: (\S+) (\S+)$/m.exec(part);
    return { id, song, title: part.split('\n', 1)[0], faults: [...part.split('\n**', 1)[0].matchAll(/^- (.+)$/gm)].map((m) => m[1]), text: blocksOf(part) };
  }).sort((p, q) => q.faults.length - p.faults.length),
});

const DAY = 864e5;
/**
 * What is still to go up and when, one upload a day from `today` (yyyy-mm-dd): `[{ song, part, day, left, due, late }]` in order, `part`
 * from sheetOf and `left` the days until it. `due` is the day its "Day n" fell on, counted from the full video, and `late` the days since (0 when it has not passed). A song's first Short can follow its full video the next day, the second Short two
 * days after the first. Each day takes a Short of a song from the last week (the newest song first), else a new full video,
 * else a Short of an older song; a video with a day of its own (`on`) goes before them all on that day and not before it. `songs` are `{ song, sheet }`.
 */
export function planOf(songs, today) {
  const at = Date.parse, out = [], rows = songs.map(({ song, sheet }) => ({ song, sheet, up: sheet.map((p) => (p.url ? at(p.published ?? today) : null)) })); // plain dates parse as utc, so no clock change can move them
  for (let d = at(today); rows.some((r) => r.up.includes(null)); d += DAY) {
    if (rows.some((r) => r.up.includes(d))) continue; // that day has its video
    const ready = rows.flatMap((r) => {
      const i = r.up.indexOf(null), [full] = r.up;
      if (i < 0 || (i && d < r.up[i - 1] + (i === 1 ? 1 : 2) * DAY)) return [];
      const { on } = r.sheet[i];
      if (on && d < at(on)) return [];
      return [{ r, i, rank: on ? -1 : i ? (d - full <= 7 * DAY ? 0 : 2) : 1, full: full ?? 0 }];
    }).sort((p, q) => p.rank - q.rank || q.full - p.full);
    if (!ready.length) continue;
    const { r, i } = ready[0];
    r.up[i] = d;
    const due = i && r.sheet[0].published ? at(r.sheet[0].published) + (/^Day (\d+)/.exec(r.sheet[i].name)[1] - 1) * DAY : null, iso = (t) => new Date(t).toISOString().slice(0, 10);
    out.push({ song: r.song, part: r.sheet[i], day: iso(d), left: Math.round((d - at(today)) / DAY), due: due && iso(due), late: due ? Math.max(0, Math.round((at(today) - due) / DAY)) : 0 });
  }
  return out;
}

// the one way from a Short to the song: youtube makes no url in a Short's description or comments clickable, only the related video
const FULL = 'Full song: tap the video link on this Short.';

/** A Short's description as it is pasted: its words, the way to the full song, the credit, the hashtags. */
export const shortText = (y, s) => [s.description, FULL, y.shorts.credit, (s.hashtags ?? ['#shorts', ...(y.hashtags ?? [])]).join(' ')].filter(Boolean).join('\n\n');
