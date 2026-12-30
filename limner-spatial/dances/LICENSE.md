# Where the clips come from

Every `.bvh` file here is from the CMU Graphics Lab Motion Capture Database, in Bruce Hahne's 2010 conversion to BVH. `index.mjs`
says which subject and trial each one is, and which frames of it. They are not under this package's MIT licence, but under the
terms below.

- `charleston.bvh` is the whole trial, unchanged but for its line endings.
- The others are changed: cut to one loop, brought from 120 frames a second to 30, rounded, and without fingers and toes
  (`scripts/clip.mjs`). The first frame of each is still the conversion's T-pose.

Source: `https://raw.githubusercontent.com/sfd158/cmu-mocap/09a07f54f3bbb58797325f009282d0b2048a2871/data/<subject, three digits>/<trial>.bvh`,
so `60_05` is `data/060/60_05.bvh`.

CMU, as the conversion's readme quotes it: "This data is free for use in research and commercial projects worldwide."

The conversion's readme: "CMU places no restrictions on the use of the original dataset, and I (Bruce) place no additional
restrictions on the use of this particular BVH conversion."

CMU's site is also reported to say that the data may be part of a product that is sold, but may not itself be resold, converted or
not. That page could not be opened when these were added (2026-12-30), so read http://mocap.cs.cmu.edu before you sell anything
that is mostly these files.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
