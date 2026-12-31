---
name: strudel
description: Use when the user asks to change how a song in songs/ sounds (make it darker, punchier, sparser, add a beat, more dreamy, etc.), create a new song, ask what a song currently sounds like, or says a song sounds muddy, cluttered, flat as a mix, or like a pile of parts. Encodes the axis workflow: baseline → resolve → check → render/verify → report, and the mixing pass that runs after the material is written.
---

# strudel: editing songs by musical axes

Songs are `songs/*.strudel`. A song written with `song()`/`section()` has eight layers (drums, bass, melody, pad, fx,
sample, perc, raw) with axis values in 0..1 where 0.5 is that layer's baseline. See `reference/vocab.md` (generated) for the
axes, what each does per layer, and the descriptor words.

## Workflow

1. **Baseline.** `npm run check -- songs/<name>.strudel`. Read the per-section, per-layer table.
2. **Translate.** Turn the request into a resolve phrase using descriptor words (`punchier`, `much darker`,
   `a little more spacious`). If the user gave explicit axes ("brightness up .2"), use those numbers directly.
   A motion word next to an axis: `wobbling brightness` writes `wobble` around the current value, `brightness
   rising` writes `ramp(v, v+.3)`; structural axes and existing signals refuse it. Scope it: which section(s),
   which layer(s). Default to `*` only when the user meant the whole song.
3. **Resolve.** `npm run resolve -- songs/<name>.strudel <section|*> <layer|*> "<phrase>"` and read the report:
   collisions, saturation, refusals (signals are never rewritten; offer to change the signal's range by hand).
   Then rerun with `--write`.
4. **Check.** `npm run check` again. It must pass.
5. **Verify when measurable.** If the page is open and the axes touched have a metric (brightness, weight, width,
   density, space, articulation): `node scripts/verify.mjs songs/<name>.strudel <section> <layer> "<phrase>"`.
   (verify does resolve+write itself, so use it *instead of* step 3's `--write` when you plan to verify.)
6. **Report** in this shape, in musical terms:
   - Requested: the axis deltas
   - Source: the values that changed and the concrete control changes (from the resolve report)
   - Render: the before/after metrics (if verified)
   - Result: which axes verified directionally, which are code-verified, which weren't measured
   - Harmony: key and progression per section, from the check table
7. **Record why.** `npm run note -- songs/<name>.strudel --ask "<the user's request>" --change "<section>.<layer>.<axis> <from>><to> <why, in musical terms>"`
   (one `--change` per value you touched; `section.layer` or just `section` for material/harmony edits; `song` for
   kit/cps). For a new song also `--prompt "<one-line summary of the request>"`. The Compose page's "Why it
   sounds this way" card shows this file next to the source comments.
8. **Commit** with the musical change as the message, e.g. `drop drums punchier (articulation .5→.9, drive .5→.7)`;
   include `songs/<name>.notes.json`.

## Material

Descriptors never touch material. To change a sound, level, fill, arp or meter, edit the literal by hand
(`sound`, `notes`, `level`, `postgain` (the gain after a part's distortion, the only level a saturated part answers to), `sounds`, `template`, `rhythm`, `fill` (`true`/`false` or a bar count `n`; the integer
form replaces the automatic climax-end roll rather than adding to it), `arp`, `follow`,
`phrase`, `riser`, `impact`, `kit`, `meter`, `bpm`, `begin`, `end`, `bars`, `slices`, `pattern`, `stretch`, `transpose`,
`patch`, `duck`, `duckDepth`, `duckAttack`, `position` (-1..1, where the part sits), `velocity` (a mini string of
per-step multipliers), `humanize` (`{ timingMs, velocity, length, correlation }`, a seeded correlated feel),
`compressor` (`{ threshold, ratio, knee, attack, release }`), the song/section `room` (`{ size, fade, damping,
dimension, ir, irbegin }`, one reverb character for every part), `dropout`, `sweep` (opens the filter to 8 kHz at the start of
its tail and closes it to 150 Hz by the end, overriding the part's own brightness in those bars)) and re-run
`npm run check`. A `sample` part slices any loaded
sample: `sound`, the region (`begin`/`end` as fractions), `bars` it stands for, `slices` (a count, or a list of break
points, fractions of the file inside the region), `pattern` (slice indices in
mini-notation over those bars), `stretch` (fit each slice to its step) and `transpose` (semitones, scales playback
speed since there is no pitch-preserving stretch); the check prints the file behind the sound
and every event's `begin`/`end`/`speed`. A sample part may name a pack definition (`pack.json` → `samples`) and
override any key; the check prints the pack sound the events carry.

`sound` may be a list (`['a', 'b']`: a pick per hit, deterministic), weights (`{ a: 3, b: 1 }`) or a double-quoted
`"<a b>"` (per bar); drum voices in `sounds` too. On a sample part a list is a list of definitions sharing `bars`
and slice count, each keeping its own region. A line of different takes is one part with a list, not four parts.

## Flat, thin, simplistic, boring, aimless: material first, not axes

Those words mean the notes and the sounds, and no axis fixes them. Adding more layers at once adds mass, not
interest. Do these, in this order, on every new song and whenever a song is called flat:

1. **Write every note.** Every melody, every bass, every solo, the picking and the counter-lines get `notes:` in
   mini-notation (or a raw `note('...')` part), never the seeded line. The user's standing preference (porch and duel,
   2026-09-20): a song where every note is a hand-written phrase with a shape (start on the root, one leap, a hold, a
   rest, land somewhere) is what they call good; the generator's lines never have that shape, so a generated line is
   a scaffold to replace before reporting, not a part. Endeavour to write more, not less: twelve solo lines, a hook,
   the picking and the bass in one song is the bar, not the ceiling. Scale degrees 0..7 (7 = the octave), `~` rests, `@2` holds, single quotes (`notes: '0 2 3@2 ~ 4 3 2 0'`)
   so the check table prints the line. Rules for a line that reads as a phrase: start on the root, move mostly by
   step with one leap, hold at least one note, rest at least once, end on the root (or on the fifth/seventh for a
   question the next phrase answers). `phrase: 2` with 16 slots gives a question and an answer. `follow: true`
   moves the line with the progression. A bass line has as many tokens as its density grid (`density` .8 = 8 slots,
   .75 = 4, .4 = 2): `'0 ~ 0 7 ~ 4 3 ~'` syncopates, `'0 7 0 4'` pops the octave.
2. **Pick instruments, not waveforms.** Any name in the loaded packs works as `sound:`, or a `patch` on a synth:
   `pluck`, `reese`, `hollow`, `glass`, `breath`, `wide`, `sub`, `driven`, `warm`; `npm run check` fails on a wrong one.
   A bass or hook that should bite takes `patch: 'driven'` / `'warm'` (a ladder with drive, a worklet per hit, so never on a hat pattern); try the bus `saturate` first (P3), the voice drive second.
   `bass: { sub: .4 }` stacks a clean sine an octave under every note (stripped of filter and drive): the fundamental a driven bass loses. A felt bass sits at 65-100 Hz, so `sub` is for a bass written above that, not a way to go lower (it stays on the note under midi 28).
   **A name says nothing about what its variants are.** `didgeridoo` is a bark at index 0 and a sustained
   note at `:8`; `sus_cymbal:0` is bowed; the Dirt `space` samples are sub-second blips. The single-song check prints a
   `sounds` block naming the file behind every `sound:index` it heard (pitched instruments show their sampled range)
   **with its length and loudness** (`4.5 s, rms -33 dB, peak -15 dB`, from `samples/packs/<pack>.meta.json`, built by
   `node scripts/samplemeta.mjs` after a pack download): read it before calling anything a drone, bed, pad or bass,
   and pick the index whose file name says `Sus`, `sustain` or `hit` as the part needs. **Read the rms before setting a
   level.** The packs span 50 dB (vcsl: harmonica -13, mridangam -20, kalimba -33, harp -40, marimba -58) and `level`
   tops out at +6 dB, so a quiet sample cannot be raised into a mix: pick a louder take or instrument. vcsl's `:0` take
   of a percussion sound is usually its pp layer (`anvil:0` -60, `anvil:8` -22; `brakedrum:3`, `agogo:2`, `slitdrum:2`,
   `framedrum:8` are the v3 hits). The lint says which parts are inaudible on paper. **Read the seconds before building
   a kit**: a drum hit at the baseline articulation (.5) carries no clip and plays its file to the end, so a kit of 11 s
   timpani, bass drum and cymbal takes at four beats a bar is ~30 voices; `articulation` above .5 cuts it to the hit. Anything under the song in a plain-Strudel `stack()` is not a part: mute, solo and pin
   drop it, so a sound that survives those is in the layers and one that vanishes is in the textures. Melodic: `piano`, `kalimba`, `marimba`, `vibraphone`, `glockenspiel`, `folkharp`, `harp`,
   `clavisynth`, `fmpiano`, `steinway`, `organ_8inch`, `casio`, `supersaw`. Bass: `square` or `sawtooth`.
   **Guitars, and any acoustic band instrument, are the GM soundfonts** (`gm_acoustic_guitar_steel`, `gm_acoustic_guitar_nylon`,
   `gm_electric_guitar_clean`, `gm_overdriven_guitar`, `gm_distortion_guitar`, `gm_acoustic_bass`, winds, strings; the
   names are `GM_SOUNDS` in `lib/packs.mjs`), streamed on first use, no rms/seconds meta. For a plucked or bowed part
   that must sound played, prefer a `raw: { pattern: note('...').s('gm_...') }` part over the pad or bass layer: those
   layers put a synth attack and a filter envelope on every hit, which is what makes an acoustic song read as electronic
   (`songs/porch.strudel`).
   Keep at most one raw sawtooth layer; two saws in the same octave is mud.
   Beyond the loaded packs, `reference/sample-banks.md` lists the community `github:` banks and the two
   steps that make one usable here (an entry in `lib/packs.json`, then `npm run samples -- <pack>`).
3. **Counter-line in the climax.** `melody2: { notes: '~ 7 ~ ~ 5 ~ ~ ~', sound: 'handchimes', register: .8,
   level: .8, follow: true }` (not `glockenspiel`: its samples are -51 dBFS and it vanished in arrival and demo) is a second melody layer (any `<layer><digit>` key builds that layer again). Sparse,
   an octave up or down, on the beats the hook leaves empty. That is the one place "more instruments" helps.
4. **Contrast per section**, already the system's strength: drums `template` per section, `variation` rising
   toward the end, `fill`/`riser`/`impact` at the boundaries, pad `arp` in one section only, `dropout`/`sweep`
   before a drop. A part that should join late or leave early takes `enter: n` / `exit: n` on its own layer object, so a late hat or an early pad exit does not cost a section; dropout and sweep still act on top.
5. **A `raw` part inside the section, `stack()` around the song only for what must span sections.** `raw: { pattern:
   s("...").struct(...) }` puts a plain Strudel pattern in with the layers, so mute, solo, pin, the check table and
   the dump all see it, for anything the built layers do not model: noise beds, one-shots, a drone. `stack(theSong,
   textures)` (see `songs/machine.strudel`) stays for a texture that has to run under every section, not one that
   belongs to a single section.

The layer baselines already carry the sound design (bass filter pluck, melody vibrato and on-beat accents, pad
detune drift); do not re-add those per song.

## Borrowing a voice or a riff (the sound store, sparingly)

A remix is the one exception to "sparingly": when the request is a song built under a record's own vocal stem (a remix,
a rescore, new instruments under the vocal), use the `remix` skill (`.claude/skills/remix/`). It covers the stems, the
record's tempo map, cutting, placing clips on the grid, harmony read from the voice, and sitting the voice in the band.

`E:\github2\strudel-pack` sells real recordings: NIN multitracks cut into loops, hits and sung phrases with
transcripts. They are licensed for use and check-in here. Reach for it last, for a gap the built-in sounds cannot fill.
When the user names another artist or record, ask the store before searching the web: `packer sources artist=<name>`
lists what it can fetch (`packer fetch <id> --only <song>`) and on what terms, and `packer tempo source=<id>` gives each
song's tempo and meter. Read the row's `use` first: `pack ok` clips may be committed here under the row's
terms; `video ok` clips are never committed or deployed, but a finished noncommercial video that credits the artist is fine. An artist under
`nothing_to_fetch` has been looked for and has nothing official; say so and stop.
Atmosphere first (Ghosts drones, held strings, echo and delay textures under written parts: `songs/black-ice.strudel`).
A voice rarely: a breath or a wordless "ah" as an instrument every 8-16 bars, always with other parts under it,
measured under the lead part, never the main attraction. Then a played riff or a recorded loop under the kit. Never pick the tempo, key, form or lyric to
suit its clips; the 2026-09-21 test did, and every clip fitted on paper while the song failed.

1. **Song first.** Written parts in place and `npm run check` clean. Name the gap in one sentence ("the chorus needs one
   shouted word on beat four") and borrow for that only. The test: mute every borrowed part and the song still stands on its written parts.
2. **Shop in the song's terms**, from the store's folder with its venv (`.venv\Scripts\python -m packer find ...`):
   - loops (`kind=l1|l2|l4`) only at the song's bpm or a clean ratio (`bpm=122`), since anything else resamples them;
     their `bars` are the source song's bars, so read `beats_per_bar` in the pack's `manifest.json` (six in Demon
     Seed and Ghosts 38, where an `l2` is three 4/4 bars) and write `bars` on the sample part;
   - phrases (`kind=ph`) and hits are tempo-free, but a phrase carries pitch: `pitchHz` near the key, held
     (`pitchRange="<3"`) or spoken lines fit easiest, and the pitch is a median estimate, so treat it as a hint;
   - filter by feel in this repo's words (`feel=dark moods=ominous`), then take the loudest few (`--sort rmsDb --desc`).
3. **Words.** One line or one word repeated is a hook; lines from several songs stitched into a story is a collage.
   Either use one line as a motif, or chop a phrase into an instrument with a `sample` part (`bars` from its
   `pack.json`, `slices: 8`, a `pattern`, `stretch: true`), so the syllables stop being a sentence.
4. **Export** only what plays: `.venv\Scripts\python -m packer export E:\github2\strudle\samples\user\<song>-cuts
   <sound> ...` in one command (a re-run rewrites the JSON to the new set), and add `packs: ['<song>-cuts']` to the song.
5. **Place it.** A phrase or hit is `raw: { pattern: s("<~ name ~ ~>"), level }`, one per bar with `<>`, and
   `.speed(2 ** (n / 12))` moves it n semitones (and 6% shorter per semitone up). A loop is `sample: { sound: 'name' }`.
   A riff has its own chords, so put it where the section holds its root (`progression: 'i'`), never under moving
   chords.
6. **Mix it.** A stem brings another record's room and compression. Run the mixing pass on it like any part: level
   first, then `brightness`, `space` and `position`.
7. **Record and commit.** `npm run note` names the clip, its source song and the gap it fills. Commit the clips with the
   export's `LICENSE-ASSETS.md`, since a song must check clean on a fresh clone. The song becomes CC BY-NC-SA.

## Speaking a line (generated speech, sparingly)

`npm run say` makes a voice say a chosen line (utter, Azure AI Speech; the key is in `.env`). The rule is the borrowed
sounds' rule: the song is written first, the voice is one line over it, and with the voice muted the song still stands.
`songs/say.strudel` is the worked example.

1. **Song first.** Written parts in place, `npm run check` clean. Decide what the line is for (a phrase every four
   bars in the verse; three words chopped across the drop).
2. **Make the clip**, one pack per song, at the song's tempo (`cps` = bpm / 240):

       npm run say -- "hold the line a little while longer" --pack <song>-speech --name holdline --cps .4 --words

   `--dry` prints the SSML and the cost without sending. `npm run say -- --voices --locale en-GB` lists voices;
   `--voice`, `--rate -10%`, `--pitch -2st`, `--style whispering` shape the reading (`utter/README.md` has the table).
   A pause in the text is `[120ms]`. For words that will be lifted out one at a time, put pauses between them, or
   they carry each other's edges: they were spoken as one breath.
3. **Declare the pack**: `packs: ['<song>-speech']` in the song header.
4. **Place it at its own pitch with a `raw` part.** `say` prints this form, with the regions filled in:

       const W = [[0.039, 0.125], [0.125, 0.163], ...];              // one [begin, end] per word, fractions of the file
       const w = (i) => s('holdline').begin(W[i][0]).end(W[i][1]);
       raw: { pattern: s('holdline').begin(0.043).end(0.864).slow(4) }     // the phrase, once every four bars
       raw: { pattern: seq(w(6), silence, silence, silence, w(0), silence, w(0), silence, ...) }   // words: one entry per step

   A region played like this sounds as recorded wherever the hit lands. Repeat a word by naming it twice, reorder by
   writing them in another order. A word longer than the gap to the next hit keeps sounding over it; `.cut(1)` on the
   pattern makes each hit stop the last. Do not add `.release()`: it cuts the word to the step. Single quotes only.
5. **Or repitch it on purpose with a `sample` part.** `sample: { sound: 'holdline-words', bars: 2, stretch: true,
   pattern: '0 ~ 2 2 ~ 6 ~ ~' }` fits each word to its step, and each word comes out at its own speed and pitch.
   `sample: { sound: 'holdline' }` plays the phrase as recorded at the `--cps` tempo but repeats every fraction of a
   bar it lasts, so it drifts off the bar grid: use the `raw` form for a phrase on the bar. `say` prints the speed
   ratio, and says "the voice as recorded" only when it is 1.
6. **Mix it** like any part: `npm run measure` for its level under the mix, then `level`, `position`, `space`.
7. **Change your mind cheaply.** Another tempo, `--bars`, dropping `--words` or moving the padding (`--pad-lead`,
   `--pad-tail`, ms) re-runs with the same text and costs nothing: the clip is reused and only the definitions move.
   New text under the same name needs `--replace`. The same text will not come back identical from Azure, so a clip
   you like is kept, not regenerated.
8. **Commit the pack** (`<name>.wav`, `pack.json`, `speech.json`, `meta.json`, `LICENSE-ASSETS.md`) with the song, so it
   checks clean on a fresh clone.

Singing is not available: words are not syllables, and `--pitch` nudges the voice, it does not set a note.

## The mixing pass: muddy, cluttered, a pile of parts

Run this after the material is written, on every new song and whenever the user says a song sounds muddy,
cluttered, flat as a mix, or like every part is on top of every other. The parts are already there; the pass
decides where each one sits. It needs the page open (renders). Measure first, change second, one section at a time,
climax first.

**Measure a section.** One command renders the mix and every part alone and prints one row per part plus the pairs
that mask each other, then the mix lint reads the same file:

    npm run measure -- songs/<name>.strudel <section>
    npm run lint -- --measure renders/<name>.<section>.measure.json

Columns: `dB` (the mix in dBFS, each part under the mix), `depth` (0 close .. 1 far) **with the three numbers it is
made of next to it**: `dB`, `highRatio`, `tail`. Always read the three, never the score alone: a part reads as
background because it is quiet, or dark, or wet, and the fix is the one that is wrong. Never add reverb to a part
that is only too loud. Then `centroid`/`lowRatio` (who occupies which band), `crest` (who has transients), `pan`
(where it sits, 0 left .. 1 right) and `panStd` (how much it moves). The masking table is per pair and per band (low
under 300 Hz, mid 300..3000, high above): shared band energy times time together, level-independent.

**Then five passes, each written as material or axes and re-measured:**

1. **Hierarchy.** Name each part foreground, support, background or foundation (kick and bass) from its role in the
   section. Foreground sits 6..12 dB under the mix, support 10..18, background 16..26; those are defaults, not
   rules. A part more than 30 dB under the mix is inaudible: cut it or raise it, never leave it. Set `level`.
   `compressor: { threshold: -18, ratio: 3 }` only on a sparse part whose `crest` is the problem (peaks far over
   its rms): superdough builds one compressor node per hit, so on a dense kit it is dozens of live nodes a bar and
   playback drops out (the check lint says so above 16 hits a bar). The lint's "no headroom" (a real share of
   samples at full scale) is a level problem; its "transients touch full scale" (a few kick attacks, under 0.01% of
   samples) is not fixed by level either: the page's output soft clip (`limit` in `web/boot.mjs`, identity to 0.8 and a
   tanh wall at 1, on the live context and every offline render) rounds those off. Say so, do not chase it.
   Reverb is per orbit and parts wanting the same reverb share one (`orbitKey`), so a song `room` with a `size` is
   one convolver for the whole section; without it, keep pads at a shared `space` value rather than one each.
2. **Collisions, arrangement first.** Fix a masking pair in this order and stop at the first that works: fewer notes
   (`density`) or a rest where the other part plays; an octave apart (`register`, or the pad's low voicing off by
   `weight` ≤ .5); a `position` each; darker on the one that matters less (`brightness`); only then `duck`. Kick
   under bass and pad is a written convention, never silent: `bass: { duck: 'drums', duckDepth: .35 }`,
   `pad: { duck: 'drums', duckDepth: .15, duckAttack: .2 }`. Two raw saws in one octave is mud (the lint says so).
3. **Depth.** The words `closer`/`forward` and `farther`/`background` are descriptors: each moves `brightness`,
   `space` and `weight` (the level-ish axis) together, `npm run resolve -- <song> <section> <part> "farther"`. A
   larger step is `level` down by hand with the words. Foreground and background must land on different `dB`,
   `highRatio` and `tail`, not the same three numbers at different levels (the lint's "no depth contrast" names the
   component they share).
4. **Stage.** `position: -1..1` is where a part sits; `width` moves around it. Kick, bass and the hook near centre
   (`position` unset or within ±.1, `width` ≤ .5); support parts off to a side (`position: ±.3`, opposite sides for
   two of them); the pad wide (`width: .7`, or `.8` for `jux`); at most one part moving (`panStd` > .2). A drum kit's
   own voice spread moves as one with its `position`. The lint's "flat stage" is three non-foundation parts at centre.
5. **One room, then contrast across sections.** A `room` on the song gives every part the same reverb character and
   turns each part's `space` into a send: dry kick and bass (`space` ≤ .5), a little on the hook, more on the pad and
   fx. **Use a generated impulse, not the synthetic tail**: `room: { ir: 'room', size: .9 }` (a small box, 8 ms
   pre-delay, for kits, breaks and anything dry), `{ ir: 'plate', size: 1.8, damping: 7000 }` (no walls, bright, for
   bells, glass, piano pop), `{ ir: 'hall', size: 3.2, damping: 4500 }` (30 ms pre-delay, the tail outlasts the bar,
   for a score or anything slow and dark); the song must declare `packs: ['rooms']`. `size` truncates the impulse and
   never stretches it (`.5` on `room` is early reflections and a door, no tail); `irbegin` skips the silent head to
   remove the pre-delay; `songs/rooms.strudel` plays the four against each other. `{ size, fade, damping }` without
   `ir` is the fallback, not the default. Then the `arc:` line of the check and each section's mix `dB`, `centroid`
   and `onsetsPerSec` must differ across roles: a climax that measures like its verse is a flat song, not a flat mix.

**Every pass, not one of them, checks off the mix material**: a twin that stops at `level`, `position` and `duck` has
done half the job. Before reporting, every one of these has been used or ruled out by name:
- `room.ir` on the song (pass 5), and `packs: ['rooms']` with it.
- `humanize: { timingMs: 12, velocity: .1, correlation: 'phrase' }` on every part that should sound played (a hook,
  a harp, a hand drum, a pulse with `correlation: 'bar'`), replacing any `organicness` it had (that is dice per hit);
  a mechanical song says so and keeps none.
- `velocity` on the hook, a phrase-shaped line such as `'.85 1 .9 1 .8 1 .9 .95'`.
- `compressor: { threshold: -18, ratio: 3 }` on each sparse part whose `crest` is over ~9 in the measure table (a
  shout, a gong, a burst, a rattle), never on a kit.
- depth by the words, not by level alone: `closer`/`farther` deltas (`lib/descriptors.json`: brightness ±.12, space
  ∓.18, weight ±.08) on the foreground and background parts, written by `resolve` or by hand on a spread layer.
- `duck` with a written `duckAttack`, and `position` per support part (passes 2 and 4).

**Report** the before/after measure table per part (dB, depth with highRatio and tail, pan, the worst masking
pairs), which pass each change came from, and what could not be measured. "Verified directionally" stays the
strongest claim.

## The YouTube block

A finished song gets `youtube: { url, title, description, tags, hashtags }` in `songs/<name>.notes.json`, the
paste-ready upload text the Compose card shows. Write it with a small script that reads the JSON, sets the key and
writes it back (the shell mangles em-dashes and template literals; a `.mjs` in the scratchpad is the safe way).

- **Title: 100 characters at most**, counted. The song's name, an em-dash, then what it is in plain words and one or
  two instruments: `exit 99 — motorik for a night drive: a bass motif, a folk harp, a cello and a shakuhachi`. Not a
  list of every part.
- **Description**: the first two lines are what search results show, so the genre, key, tempo, the instruments and
  the references go there, then the length and one line of concept. Then a paragraph on what the song does (the
  riff, the hook, the harmony move, the room), one line on the kit and the room with their sources and licences,
  then the blog links (below), then `Chapters` with one line per section. Chapter times are the section's start in seconds, rounded
  down (the video starts with the song, no title card). YouTube needs the first at 0:00 and every one at least 10 seconds
  long, or it shows none: fold a shorter section into the line before it. End with the standing tail every
  song shares (play-in-browser link, the repo, what strudel-bench is, the blog, the note that the video is generated,
  the Strudel and sample credits): copy it from an existing song's description from "Play and edit this song" on,
  with the song file name swapped in.
- **Blog links**, a block of their own right above `Chapters`, blank line either side:

      Read about how this song was made:
      https://jonborchardt.github.io/blog/song-<name>/
      All of my music, with the story behind each song:
      https://jonborchardt.github.io/blog/series/music/

  The post is usually not there yet: leave its two lines out until it is online (a dead link was once published). `npm run youtube -- audit`
  adds them to the notes once it is, and lists the uploaded videos that still lack them. A post may be named from the
  song's title instead of its file (`cathedral-of-static` → `song-a-cathedral-of-static`); the audit tries both.
- **Tags**: about twenty, genre first, then references, instruments, key, then the standing ones (`generative music`,
  `live coding`, `strudel`, `tidalcycles`, `creative coding`, `music video`). **Hashtags**: three.
- `url` stays empty until the upload, then the user fills it.

## Rules

- Never invent sound names; the checker fails on unknown sounds.
- **Load is a bound, read it on every climax.** Each section header of the check prints `~n voices at once`, and the
  lint warns past 40: beyond that the audio thread cannot render in real time on a laptop and the song scratches and
  drops hits (arrival's threshold at ~49, machine's chorus3 at ~46). The count is hits sounding at once over the whole
  pattern in the section's window, a `stack()` of textures around the song included (`n outside the parts`), and a
  hit with a distortion, shape or coarse worklet counts one more per effect, so an aggressive song is loud in this
  count long before it is loud in parts. A sample hit with no `clip` (a drum voice or a pad at its baseline
  articulation, an fx impact) is counted for its file's length, not the hap's, from the pack meta files. Fixes in
  order: `width` under .8 on any pad or kit at .8+ (jux plays a doubled copy of every voice), `aggression`/`weight`
  at .5 on the part with the most hits (no worklet per hit), `articulation` above .5 on a kit or pad of long samples
  (clips each hit to its step), a shorter release (`articulation` up), fewer chord tones (pad `density` down), one
  pad fewer. The count is a model, and an average: when a section cracks, scratches or drops hits, trace it:
  `npm run trace -- songs/x.strudel <section>` (a headless page, pinned and playing; prints the audio thread's busy
  share, late quanta, dropouts and any trigger errors; runs vary 5-10 points, so compare variants in interleaved
  pairs). Under 45% is safe on a laptop, 65% cracks. The layers never write a `distort`/`shape` under .1
  (`WORKLET_MIN`), so a kit at weight .65 or a part at aggression .55 costs no worklet: grit under that is free to
  write and free to remove. A `supersaw` note is its `unison` voices (5 in the `wide` patch), a `wt_*` note and a
  `compressor` one more each; a `duck` gives the part a private orbit and its own convolver (4-7 points per section). A distorted part also
  ignores its `level` for peaks: superdough distorts after the gain and the distortion outputs tanh clamped to full
  scale, so the mix lint's "no headroom" on such a part, or a whole song running into the output wall, is fixed by
  `postgain` (the gain after the distortion, `songs/machine.strudel`: kit .4, bass .5) or less distortion, never by level.
- A song edit needs `npm run check` only. The moment the fix reaches `lib/`, `scripts/` or `web/`, run `npm test`
  and fix what it turns red before reporting — including the golden fixtures, which are read (did only the
  fixtures you expected move?) and never blind-regenerated.
- "Verified directionally" is the strongest claim. Never say it sounds better.
- Harmony is per section, not an axis. Translate harmonic requests into progression words (`resolved`, `tense`,
  `pop`, `epic`, `circular`), mode words (`major`, `dorian`, ...) and `relative`; resolve writes `key`/`progression`
  on the section. The progression grammar also takes accidentals (`bVI`), quality suffixes and sevenths (`IVm`,
  `V7`), brackets for two chords in a bar, `@n` to hold a chord for `n` bars (1..64), and `/1`/`/2` to invert it.
  `@n` is written by hand: the Mix card's harmony row refuses to edit a progression that uses it. Verify
  from the `harmony` line in the check table (code-verified). Voice leading and chord symbols are still not
  modeled: say so and offer a different section key.
- If a word is unknown to the vocabulary, pick the closest descriptors and say which you chose. If it recurs,
  propose adding it to `lib/descriptors.json` with explicit deltas.
- New song: start from `songs/demo.strudel`'s shape. Sections with roles, layers with a few axis values, a
  `seed`, and the material-first list above done before any axis tuning: written `notes` for melody and bass,
  a pack instrument as `sound`, a `melody2` counter-line in the climax. Run check before reporting.
- The user hears the page; you read the checker and the analyzer. Keep it that way.
