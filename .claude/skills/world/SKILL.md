---
name: world
description: Use when building a new stage world (a visualization under web/visual/), changing how one looks or moves, or when the user says a world flickers, pops, shimmers, wobbles, feels unsynced or runs slowly. Covers the order of work, seeing a world without a screen (npm run world), the rules for a moving camera, sync that reads, and the performance traps.
---

# world: building and fixing a stage world

A world is one file, `web/visual/<name>.mjs`. Its contract (init/step/draw, seeded randomness, units of the canvas
height, state as the memory) and how to register one are in CLAUDE.md under "The stage". This skill is what that
text does not say: how to work, and what went wrong before.

## Order of work

1. **Register first, with a rudimentary picture.** The file, `WORLDS` in `web/visual/stage.mjs`, the `slots` row and
   the `selection` row in `lib/visual.json`. Then set it on a song (`visual: { world: '<name>', composition: 'single' }`;
   without `single` the default overlay breathes a second world over it). The user watches the page while you build,
   and their corrections are worth more than your own judgement of a still.
2. Then the look, then the events, then the script over the whole song, then the test file
   (`test/visual-<name>.test.mjs`, modelled on a neighbour's).
3. Judge every change from a render, never from the code.

## Seeing it: `npm run world`

    npm run world -- songs/x.strudel <world> frames  20,100,232      # PNGs at those song seconds (or a count: evenly spaced)
    npm run world -- songs/x.strudel <world> flicker 224,229         # red where pixels change and change straight back
    npm run world -- songs/x.strudel <world> profile 14,100,232      # ms per draw and the hottest functions

Output lands in `renders/world/`. On this machine set
`CHROME=C:/Users/Jon/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe`. Read the PNGs. Check every
stage of the song, and at least one contrasting song (a dense electronic one and a quiet one), before reporting.

The flicker map also lights up thin things crossing a pixel under a moving camera. Read it for whole objects in red.

## A moving camera

Each of these was a user complaint, and each has one cause.

- **"Things pop in and out at the edge."** Nothing is cut while any of it can be seen. Cull with a margin as wide as
  the widest thing; bring things in from zero size or zero alpha at the limit of sight; clip a ground shape at the eye
  instead of dropping it. A draw radius must follow the fog that hides its edge, never a value that jumps on a hit.
- **"The trees change into different trees when it turns."** Detail level, fade, fog and anything else that depends on
  distance is keyed on true distance from the camera (`hypot`), not depth along the view axis. Depth changes for every
  object when the camera only turns. An object also keeps one shape at every distance: do not let the tier count,
  outline or decoration depend on the level of detail.
- **"Far trees disappear and others appear."** The distant stand-in is the same object in the same place at the same
  height, simplified. A generic clump placed on its own grid reads as a swap. Draw the simple one under the full one
  and fade the full one in on top.
- **"The shoreline and the mountain line wobble."** Anything sampled per screen column slides when the camera moves.
  Sample at fixed world points (fixed bearings for a skyline) and project those.
- **"The far trees shimmer."** Many separate tiny shapes alias as they move. Far off, draw one continuous silhouette
  whose height is a smooth function of place.
- **"That does not play well, pan to it."** A change of view is a move of the one camera through the one world. No
  second renderer, no cut, no fade to black.
- **Light is soft or it is a beam.** A hard-edged patch of light on the ground reads as an object. And light is
  drawn in front of the scenery it shines past, not behind it.

## Sync that reads

- One large thing per onset, every time. A small or only-sometimes mapping does not register.
- The effect needs a visible cause already in the scene.
- One instrument, one actor. Classify an event by the part's slot in `score.cast`, and for parts the cast calls
  `grain` (raw parts, plain patterns) by what the hap is: a low note is bass, a long sample a voice, a short one a blow.
- Do not lurch the camera's position on a hit.
- What the script makes (per section) is rebuilt on a seek; what the onsets make may be lost. Generate script events
  from a hash of the seed and the section index, not from the state's running generator, so a seek and a play agree.

## Performance

- Compare `profile` against another world at the same moment (`train` is about 0.6 ms a draw, `tableau` about 24).
- A path that mixes dots and lines and is both filled and stroked strokes every dot. Two paths.
- One path of hundreds of small arcs scattered over the frame rasterises many times slower than plain `fillRect`s.
- Large radial gradients, and gradients drawn under a scale transform, are the dearest fills. A full-frame radial
  vignette costs more than a whole sky.
- Do not draw a layer whose alpha is under about 0.02.
- Never measure while a page is playing on the machine. The user watching the world live is exactly that.

## Before reporting

`node --test test/visual-<name>.test.mjs`, then `npm test` (the rule in CLAUDE.md for anything under `web/`).
Say what you rendered and looked at, and what you could not judge: you cannot hear the song.
