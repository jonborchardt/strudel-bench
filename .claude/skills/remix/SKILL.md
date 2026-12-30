---
name: remix
description: Use when building or editing a song whose point is a borrowed vocal stem — a remix, rework, rescore or cover built under a record's own voice (the Nine Inch Nails multitracks so far), e.g. "remix Lights in the Sky", "put the Demon Seed vocal over techno", "rewrite the instruments under the vocal", "move that hey onto the beat", "the voice is off the beat / in one speaker / cut off". Covers getting the stems, reading the record's tempo map, cutting clips, placing them on the grid, writing harmony from what is sung, and mixing the voice into the band. Use it together with the strudel skill, which still governs the song itself.
---

# remix: a song under a record's voice

The `strudel` skill says to borrow sparingly and never build a song around a clip. A remix is the deliberate exception:
the record's voice is the point and everything under it is written new. The rule that survives is its spirit: the
music is this repo's own (written parts, written notes), and only the voice is borrowed.

Worked examples: `songs/lights-in-the-sky-orchestral.strudel` (the whole vocal at the record's own seconds, an
orchestra written under it), `songs/demon-seed-ferrous-remix.strudel` (chosen passages moved and treated, industrial
techno under them), `songs/lights-in-the-sky-low-orbit-remix.strudel`.

The scripts are in `scripts/` next to this file. Run them with the sound store's Python, which has numpy, scipy and
soundfile: `E:\github2\strudel-pack\.venv\Scripts\python.exe -I <script> ...` (the folder is `strudel-pack`).

## Rules that hold for every remix

- **Lyrics are never written down.** Not in a song comment, a pack file, a notes file, a YouTube block or a reply.
  The one exception is the blog: a post may quote a short line that it also plays.
  Refer to a line by clip name, by number, or by what it does ("the opening couplet", "the shout"). Transcription
  (faster_whisper, in the same venv) is for finding and checking lines: print timings and match flags, never text.
- **The voice is not repitched or stretched.** A clip plays whole, at the speed it was recorded: no `clip`, no
  `speed`, no `release`. Treatment (a filter, drive, a send) is fine; resampling is not.
- **One pack per song, named `<song>-voice`**, holding only the clips the song plays, with `pack.json` (`deploy`,
  `license`, `source`), `regions.json` (each clip's start on the stem), `meta.json` and `LICENSE-ASSETS.md`. Copy the
  shape from `samples/user/demon-seed-ferrous-remix-voice/`. The source licence (CC BY-NC-SA 3.0 for NIN) makes the
  song ShareAlike and NonCommercial; say so in the pack and the YouTube block.
- **Ask before deleting or overwriting a version the user has heard.** They compare versions; new directions go in
  new files until they say which to keep.

## 1. Get the stems and the tempo map

The Slip multitracks are mirrored at `https://archive.org/details/NineInchNails-TheSlipMulti-trackStems`, one 7z per
song. Download into its own scratch folder, list it, and extract only what is needed (the full path inside the
archive is required):

    & "C:\Program Files\7-Zip\7z.exe" l a.7z
    & "C:\Program Files\7-Zip\7z.exe" e a.7z -ox "<Song> Multi-Tracks\Audio Files\<Song> Lead Voc.flac"
    & "C:\Program Files\7-Zip\7z.exe" e a.7z -ox "<Song> Multi-Tracks\<Song> Markers and Tempo.mid"

Every archive carries `<Song> Markers and Tempo.mid`. **Read it before anything else**:

    python -I scripts/midtempo.py "<Song> Markers and Tempo.mid"

It prints the tempo (constant on the songs read so far: Lights in the Sky 55, Head Down 122, Demon Seed 132 in sixes)
and the section markers with their beat and second. This is the ground truth for the grid. Do not estimate tempo or
phase from the voice: onset analysis of a sung stem was tried and reads as noise.

Keep the stems somewhere durable if the user will want more cuts; the scratchpad is wiped.

For a record other than The Slip, ask the store first (from `E:\github2\strudel-pack`, with its venv):
`python -m packer sources artist=<name>` says whether its stems can be fetched and on what terms, `python -m packer
fetch <id> --only <song>` downloads them, and `python -m packer tempo source=<id>` gives the tempo and meter. Most of
those releases ship no MIDI file; the store's own map (`packer/tempo/<id>/<song>.mid`) stands in for it, made from the
tempo the release states in its readme, with no section markers. A song the store lists with no map has more than one
tempo or meter and needs its grid worked out from the drum stem before a clip is placed. A `video ok` row means the
voice pack stays on this machine (gitignored, `deploy: false`); the song file and a credited, noncommercial video are fine.

## 2. Choose the tempo so the voice stays on its grid

The song's tempo is the record's, or a simple ratio of it (55 or 110 for a 55 record, 61 or 122 for 122), so that
one song beat is a whole number of record beats. Anything else puts every sung syllable off the beat, and the user
hears it immediately.

Two ways to place the voice, and they can mix:

- **At the record's seconds.** When the song runs the record's length and form, start each clip at its stem time.
  Its bars are then the record's bars; lay the song's sections on the record's markers.
- **Moved by whole bars.** A clip may go anywhere that is its stem time plus a whole number of record bars (an even
  number when the song runs at half the record's tempo, so its phrases still start on the song's bars). It keeps its
  place inside the bar. Write the table as `[clip, stemSeconds, barsMoved, gain]` and compute the start, as the dark
  jazz draft did, so the rule is visible in the file.

**Never snap a clip's first sound to a downbeat.** Sung lines start part-way through a bar (a pickup, the "and" of
one); snapping them moved Head Down one to two and a half beats off its grid. Runs of calls keep the record's own gaps.

A voice part takes the clips that start inside its section window, so a clip starting just before a downbeat belongs
to the section before it. That is fine (it keeps ringing), but its level is then that part's.

## 3. Cut the clips

    python -I scripts/cutat.py <stem.flac> <out.wav> a0 a1 b0 b1 [fadeOut] [fadeIn]

It starts the clip at the quietest 10 ms in `[a0, a1]` and ends it at the quietest in `[b0, b1]`, and prints the
start, length, rms and a makeup gain toward -30 dB rms (capped at 3.5 so a quiet passage does not raise the stem's
floor). Cut in the stem's own silences so nothing is truncated; where a line never falls silent, use short fades and
record them in `regions.json`. A zero fade fails; pass `.005`.

Then check every clip, not a sample of them:

    python -I scripts/clipinfo.py samples/user/<song>-voice

- **`ONE-SIDED`** means the record panned it hard and it will play from one speaker. Rewrite the live channel to both.
- **`attack`** is where the clip reaches -6 dB under its peak, which is when it is heard; `first sound` is much
  earlier. A short hit placed by its start lands late.

Finish with `node scripts/samplemeta.mjs <song>-voice` and update `regions.json` and `LICENSE-ASSETS.md` to describe
the cuts, fades and channel fixes.

## 4. Read the harmony from the voice

Do this before writing a chord. With the clips at their planned starts:

    python -I scripts/vbars.py samples/user/<song>-voice <bar seconds> clip=start clip=start ...
    python -I scripts/vpitch.py samples/user/<song>-voice

`vbars` prints the tuning offset and, per bar, the pitch classes sung. Write the chords the voice implies, and let
its oddities become the song's own colour, which is what makes the arrangement sound written for it:

- Lights in the Sky's verse lines end on an A natural over F: each verse closes on F major and falls back to F minor.
- Head Down's shouted calls hit D, Db, E, F and Gb: all notes of Bb7 with a sharp nine, so one altered dominant.
- A held note at a phrase end names the chord under it; where the voice changes on the half bar, so do the chords.

Keep the instruments out of the voice's octave where it sings, and put answers (a clarinet, a trumpet, a motif) in
the bars the voice leaves empty. Shouted pitches are unstable: read them as a cluster, not a melody.

## 5. Write the song

The `strudel` skill applies in full: every note written, real instruments, a song that checks and lints clean.
Single quotes only in a song file: a backtick string is parsed as mini-notation.

The voice is a `raw` part per section, each clip fired once at its own instant:

    const voice = (s0, bars, level = 1.2) => ({ level, space: .3, width: .3,
      pattern: stack(silence, ...V.filter(([, t]) => t >= s0 * BAR && t < (s0 + bars) * BAR)
        .map(([n, t, g, fx = (p) => p]) => fx(s(n).gain(g)).slow(bars).late(t / BAR - s0))) });

- `stack(silence, ...)` so a section with no clip still builds; better, give such a section no voice part.
- A per-clip `fx` slot carries a treatment for one clip (a wall is `p.lpf(650).lpq(2)`).
- `.gain()` on a stack replaces the inner gains; scale a stack with `.velocity()`.
- For a voice the user hears in one speaker after the channel fix, double it: the clip at `pan(.7)` and a copy
  15 ms later at `pan(.3)`, 4.4 dB down.

## 6. Sit the voice in the band

The voice must sound like it is in the room the band is in. Complaints map to fixes:

- "The voice is in a hall and the band is not" (or the reverse): match its `space` to the band's, in the song's one
  `room`. An orchestra in a hall takes a voice with a small send; a dry techno band takes a dry voice.
- "It sits on top / is not part of the music": trim it to the band's range (`hpf`/`lpf`), give it a little of the
  band's room, and under a kick, a light `duck`.
- "Too loud for where it is": a shout in a quiet section belongs in a loud one; move it before turning it down.
- "Obscure it": a low-pass wall, or drive under a dark resonant filter. A walled clip on a downbeat is buried by the
  band; start it so its attack lands there and raise it (the first hey needed +7 dB).

Measure, do not guess (page headless, as in the strudel skill's mixing pass):

    npm run measure -- songs/<song>.strudel <section> --cycles 8
    python scripts/vwhen.py <song> <voice part> <section> ...        # from the repo root

`vwhen` reads the voice against the mix only while the voice sounds, which is the number that matters: a lead sits
about 3 to 8 dB under the mix there; a voice meant to be behind the band, 10 to 20.

Master on the whole render:

    npm run render -- songs/<song>.strudel
    python scripts/secstats.py renders/<song>.wav "intro:8,verse:16,..." <bpm>

Peaks under 0.8 (the output soft clip starts there), the climax the loudest section, and a real arc: a score wants
its opening 6 to 8 dB under its peak.

## 7. Working with the user's notes

They listen on the page and send notes per section, in a hurry, with typos ("hey" is a clip, "stage" is a section).
Restate each note as the change made, with the measured before and after. When a note is ambiguous between two
readings, make the more musical one and say what the other would cost. After each round: check, lint, and when a
level or a position moved, a render of that section.
