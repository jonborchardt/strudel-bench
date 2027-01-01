---
name: youtube
description: Use when the user asks for a song's YouTube set, its video for upload, or Shorts ("make the YouTube set for X", "make shorts for X", "give me the upload info", "here is the url of the video"). Covers choosing the moments, rendering the full video and two vertical Shorts, their titles and descriptions, and the upload sheet.
---

# A song's YouTube set

One full video and two Shorts, in `youtube/<song>/` (gitignored). The words, urls and chosen bars live in
`songs/<song>.notes.json` under `youtube`, so the folder can always be made again.

1. **Find.** `npm run youtube -- songs/x.strudel find` (well under a minute). Look at `candidates.png` yourself, then
   give the user its path and one line per candidate: what is on screen, what the music does, what is wrong with it.
   Recommend two that do not overlap. If a world frames badly upright, say so and offer another moment first.
2. **The user picks two.** Wait for it. Both have to be in it from the first second: a voice right away, or straight to
   the excitement. No slow builds. Two different parts of the song; if there is only one good moment, make one Short.
3. **Words.** Write `youtube.shorts.a` and `.b` `{ title, description }` in the notes: a title under 60 characters that
   says what is seen or felt, one or two short sentences, never a lyric. Credit the artist by name when the voice is
   a record's. Hashtags default to #shorts plus the full video's. The full video's own block is the strudel skill's
   ("The YouTube block"); write it now if the song has none. When a pack's licence asks for credit, also write
   `youtube.shorts.credit`, one or two lines naming the source and its licence (both Shorts carry it).
4. **Make.** `npm run youtube -- songs/x.strudel make --a <bar> --b <bar>`, in the background: the Shorts first, then
   the full video when the notes have no `url`. A file that is there is kept; when the song or its world has changed
   since, delete that file first.
5. **Hand over** `http://localhost:3000/videos.html#<song>` (`npm start`; everything in the folder, to watch and compare; it
   only shows, the user decides in the conversation) and `upload.md`. The user uploads and schedules everything and sets each Short's related video in Studio.
   **Three settings on every video, Shorts too**, said in the message when handing over and not only in the sheet:
   AI use **Yes**, paid promotion **No**, category **Music** (YouTube's own default is People & Blogs).
6. **The url.** When the user gives the full video's url, write it to `youtube.url` and run `make` again (no bars):
   only the sheet is rewritten. Do the same with each Short's url (`youtube.shorts.a.url`). `make` reads the publish date off the
   video's page and keeps it as `published`.

**Thumbnails** are one style for every song (chosen 2026-12-31): the song's name in big white letters, beside the picture on
the full video, over it on a Short. Each Short adds a smaller line of its own (`thumb.say`, two or three words naming what is
in that picture, never a lyric), so the two do not look like one video uploaded twice. `youtube.thumb` in the notes says what is drawn (`thumbs` in scripts/youtube.mjs has the
keys), `make` draws `thumb-full.jpg`, `thumb-short-a.jpg` and `thumb-short-b.jpg`; delete one to draw it again. For the frame
behind the full one, look at `npm run world -- songs/x.strudel <world> frames 24`: one bright subject, the title on the
empty side. Look at the results before handing over.

A Short's title never says "click for the whole song": nothing in it can be clicked, and the words are the hook. The sheet
adds one line to each Short's description pointing at the related video, the only link on a Short that works.

The videos page's home orders everything still to upload, one a day, from the urls and publish dates in the notes: an upload
is only ticked off once its url is there.

A full video that belongs to a day (fireworks on New Year's Eve) gets `youtube.release: '2026-12-31'` and the plan puts it there.

Which Short goes up first (`shorts.first`) alternates from song to song, so that after about twenty songs the kind of
clip can be told from the day it went up. Do not even it out by hand.

**Checking the channel** is the `youtube-check` skill (`npm run youtube -- audit`): what is wrong with the videos that are up. It also mends the
descriptions in the notes, so run it before `make` when a song's sheet is about to be used.

**What GitHub keeps.** `youtube/` is gitignored and the user backs it up elsewhere. Everything needed to make it again is in the notes: the
words, the bars, the thumbnail's recipe (`youtube.thumb`), and how each file came to be: `made: { worlds, commit, on }` on the full video, on
each Short, and per picture under `thumb.made`. `make` writes them. `dirty` means the code had changes that commit does not hold, so
commit before a render that will be uploaded; `guess` marks the rows worked out afterwards from the publish date. Before changing the
world of a song that is up, read its `made.worlds`: the song's default stays what the uploaded video shows unless the user says otherwise.
`npm run youtube -- rebuild [song ...]` makes the folders, thumbnails and sheets again on a fresh clone; `--videos` renders the videos too,
with today's code: for the picture as it was uploaded, check out the recorded commit.
