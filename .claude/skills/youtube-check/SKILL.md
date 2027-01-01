---
name: youtube-check
description: Use when the user types /youtube-check, or says they fixed something on YouTube, published a blog post, uploaded or released a video, or asks what is wrong on the channel ("check youtube again", "I fixed a few", "update the fix list"). Reads the live channel, ticks off what is fixed, and refreshes the "Fix on YouTube" list on the videos page's home.
---

# Check the channel

The user runs this often. Do all of it without asking, then answer in a few lines.

1. `npm run youtube -- audit` (about 15 seconds). It reads every public video again, since YouTube gives no date a video was last edited,
   and compares with the last check. It
   - records the url and publish date of a video that went up, matched to the notes by its title,
   - takes over titles changed on YouTube, and mends the descriptions in the notes (a blog post is linked once it is online),
   - rewrites `youtube/issues.md`, which the page's home shows, and prints `Since <last check>` with what is fixed, new and uploaded.
2. If it recorded an upload, run `npm run youtube -- songs/<song>.strudel make` for that song, one song at a time: it rewrites the
   song's sheet, so the plan ticks it off. (Skip it if a video would have to be rendered first and say so.)
3. If it lists a video that is in no song's notes, find the song by its title and write the url to `youtube.url`, or to
   `youtube.shorts.a.url` or `.b.url`, then go back to 1. Ask only if no song fits.
4. An issue the user says they fixed that is still listed: say so plainly. YouTube's public page can lag an edit by a few minutes, so
   offer to check again; check the video's page before calling it anything else.
5. Something wrong that the check does not know: add it to `faultsOf` in `scripts/youtube-audit.mjs` with a case in
   `test/youtube.test.mjs`, not only to the answer.

**Every video, Shorts too, must have** AI use set to Yes, paid promotion set to No, and the category Music, not People & Blogs. The
audit reads all three off the public page (`settingsFaults`: the "Made with AI" label, the paid promotion notice, the category). If one
is listed, say it first. A draft or a scheduled video has no public page, so remind the user of the three when one is waiting.

Answer with: what is fixed since last time, what is new, how many videos are left, and the one to do next, with its Studio link
(`https://studio.youtube.com/video/<id>/edit`). Do not list everything: the page does.

Claude cannot edit YouTube: there is no login here, so the user pastes and saves. Never ask for one. Drafts, scheduled videos,
related videos and monetization show only in Studio.
