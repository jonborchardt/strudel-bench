# Moving people with motion capture

The package comes with 105 clips of real people dancing, walking, boxing, miming and waiting about, and any of them can be
put on any person you can make. The Motion tab of `limner-spatial.html` plays them all. This page is how to use them, and how to
add your own.

## Play one

```js
import { folk, personOf, restOf, idle, loadDance, danceOf, poseOf, faceOf, FACES } from 'limner-spatial';

const person = personOf(folk(3, 'dwarf'));
const clip = await loadDance('salsa');      // fetched once, then kept

// every frame, at t seconds. body is what R.load gave you for this person
const pose = { ...idle({ ...restOf(person), ...FACES.joy }, t), body: danceOf(body.rig, clip, t) };
R.draw({ ...scene, people: [{ body, bones: new Float32Array(poseOf(body.rig, pose)), face: faceOf(pose) }] });
```

- `t` can be any number: the clip goes round by itself, and the same `t` always gives the same pose, so seeking needs nothing
  special.
- For another speed, multiply `t`. To fit a beat, use `t * clip.duration / seconds`, where `seconds` is how long one round
  should take.
- To hold a moment, keep `t` still. To keep a crowd from moving as one, give each person a `t` of their own (`t + i * 0.7`).
- `loadDance` uses `fetch`, so it is for a page. In Node, read the file yourself: `clipOf(parseBvh(text), DANCES.salsa)`.

## The clips

- **Dances**: `charleston`, `charleston-side`, `charleston-fancy`, `salsa`, `salsa-basic`, `salsa-turns`, `lambada`, `whirl`,
  `moonwalk`, `chicken-dance`, `indian`, `indian-steps`, `indian-turns`, `indian-slow`, `ballet`, `ballerina`, `bear-dance`,
  `animal-dance`, `cartoon-dance`, `party-steps`, `party`.
- **Walks and runs**: `walk`, `jog`, `run`, `zombie`, `mummy`, `frankenstein`, `drunk`, `cool`, `sad-walk`, `macho`,
  `scared-walk`, `shy`, `strut`, `attitude`, `limp`, `bad-leg`, `old-man`, `strong-man`, `lady`, `toddler`, `dinosaur`, `cat`,
  `march`, `backwards`, `duck-footed`, `pigeon-toed`, `crossover`, `legs-apart`, `wild-arms`, `wild-legs`,
  `swinging-shoulders`, `bouncy`, `tightrope`, `crouch`, `flamingo`, `hop`, `sneak`, `cartoon-walk`, `cartoon-sneak`.
- **Sport**: `jumping-jacks`, `squats`, `jumping`, `hops`, `tai-chi`, `boxing`, `shadow-boxing`, `punches`, `roundhouse`,
  `front-kicks`, `side-kicks`, `weights`, `rowing`, `swimming`.
- **Acting and mime**: `drums`, `violin`, `piano`, `conducting`, `happy`, `laughing`, `crying`, `scared`, `upset`, `arguing`,
  `freezing`, `teapot`, `traffic`, `chopping-wood`, `raking`, `swatting`, `bow`, `curtsey`, `genie`, `gorilla`, `t-rex`,
  `monkey`, `dragon`, `bird`.
- **Waiting about**: `shifting-weight`, `wait-old`, `wait-strong`, `wait-dinosaur`, `wait-drunk`, `wait-gangly`,
  `wait-graceful`.

`DANCES[name]` has the `title`, the `kind` and `by`, which says whose it is.

## What the clip decides, and what you do

The clip has the hips, spine, neck, head, arms and legs. Everything else in the pose is still yours:

- **The face**: `...FACES.joy`, `smile`, `open`, `gaze`, or a mouth that sings. No clip has a face in it.
- **The place**: `x`, `z` and `yaw` put the person in the room and turn them.
- **A prop** stays in the hand. A staff is kept upright, which can look odd when the arms swing: `prop: { style: 'none' }` in the
  settings puts it down.

Stances, `reach` and `bearing` move the bones the clip has, so they do not show while there is a `body`. Lengths are always the
person's own: a dwarf takes the performer's steps at a dwarf's size, with the feet solved to stay on the floor. Hands are not
solved, so on another build they may not meet each other, or the hip, quite where the performer's did. Long coats and skirts
follow the legs only roughly.

## Walk across the room

The clips walk on the spot, as on a treadmill, so that they can go round for ever. `travelOf` gives back the ground they covered:

```js
const [x, z] = travelOf(body.rig, clip, t), k = body.rig.scale;
const pose = { ...restOf(person), body: danceOf(body.rig, clip, t), x: x * k, z: z * k, yaw: 0 };
```

The feet then stand still on the floor, whatever the length of the legs. With a `yaw`, turn the way by it as well:
`x: k * (x * Math.cos(yaw) + z * Math.sin(yaw)), z: k * (z * Math.cos(yaw) - x * Math.sin(yaw))`. Or leave the person where they
are and move the floor the other way.

## A file of your own

1. **Get a BVH file.** FBX and glTF have to be converted: in Blender, import the file, select the armature, and export it as
   Motion Capture (.bvh).
2. **Its first frame must be a T-pose**: standing, arms straight out to the sides, facing +z, with y up. Every turn is measured
   from that frame, and it is never played. Without one the limbs come out bent. In Blender, set that pose on a frame before the
   motion and export from there.
3. **Say what it calls its joints.** `CMU` is the map for the files here; copy it and change the names:

   ```js
   const map = { pelvis: 'Hips', spine: 'Spine', chest: 'Spine1', neck: 'Neck1', head: 'Head',
     // L and R are as we see them from the front, so R is the dancer's own left
     armR: 'LeftArm', foreR: 'LeftForeArm', handR: 'LeftHand', thighR: 'LeftUpLeg', shinR: 'LeftLeg', footR: 'LeftFoot',
     armL: 'RightArm', foreL: 'RightForeArm', handL: 'RightHand', thighL: 'RightUpLeg', shinL: 'RightLeg', footL: 'RightFoot' };
   const clip = clipOf(parseBvh(text), { map, from: 120, to: 480, blend: 0.4, stay: true });
   ```

4. **Choose the loop.** `from` and `to` are frames, counted from the one after the T-pose. Pick two where the body is in nearly
   the same pose and going the same way; for a walk, the same foot landing twice. For `blend` seconds (0.25 unless you say) the
   start is mixed with what follows `to`, which hides a small difference and not a large one. The file must go on for that long
   after `to`.
5. **`stay: true`** takes the travel out and leaves it to `travelOf`. Use it for anything that walks, over a stretch with an even
   pace in a straight line: a standstill inside the loop would slide.

An error names what is wrong: a joint that is not in the file, a loop that runs past the end, something that is not a number.

## Add one to the package

```sh
node scripts/clip.mjs 60_05.bvh dances/salsa.bvh --from 352 --to 1580 --blend 0.5
```

That keeps the T-pose, the loop and the blend, at 30 frames a second and without fingers: about 12 KB for each second. Then add
its row to `dances/index.mjs`, where `loadDance`, the Motion tab and `test/clips.test.mjs` find it. The test checks that it goes
round without a jump, stands on the floor, does not wander off and, for a walk, that the feet hold the ground. Look at it as
well: a test does not see an ugly motion.

A file from somewhere other than CMU needs its licence in `dances/LICENSE.md` and a `by` of its own. Being free to download is not
enough, because the file is handed on here. Bandai Namco's set is for noncommercial use and LaFAN1 also forbids sharing changed
files, so neither belongs in this package.

## Credit

The clips are not under the package's MIT licence. They are from the CMU Graphics Lab Motion Capture Database, free to use in
research and commercial work, though not to be sold as data. CMU asks for these words where you publish:

> The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The details are in `dances/LICENSE.md`.
