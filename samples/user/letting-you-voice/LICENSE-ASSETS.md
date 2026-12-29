# Asset license

This file covers the audio clips in this folder.

- Songs: Letting You
- Artist: Nine Inch Nails
- Album: The Slip
- Source: https://www.nin.com/ (the multitrack release, mirrored at https://archive.org/details/NineInchNails-TheSlipMulti-trackStems)
- License: CC-BY-NC-SA-3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/)
- Attribution required: Nine Inch Nails

`ly_01` to `ly_22` are the whole of the release's lead vocal stem (`LettingU LV.flac`, 16-bit 44.1 kHz), in order. The stem
sounds in three unbroken passages; each is cut into consecutive clips of 4 to 7 s near every second bar of the record, at the
quietest 20 ms between 1.1 s before and .5 s after the bar line (-37 to -64 dBFS; two cuts fall inside a held line, at -29 and
-31 dBFS). `lyb_10` to `lyb_13` are the last chorus of the backing vocal stem (`LettingU BV.flac`), the part the song
plays, cut the same way (several of its cuts fall inside held notes).

A cut is a 10 ms linear crossfade: a clip fades in over its first 10 ms and the clip before it runs 10 ms past the cut fading
out, so neighbours started at their `regions.json` starts add up to the stem again.

One pack serves the song letting-you-ritual-procession.
The lead stem carries the same signal in both channels (their difference is at -54 dBFS), so its clips are written mono; the
backing stem is written in stereo as it is. Otherwise unprocessed: not normalised, not resampled, not repitched.

The source license is ShareAlike and NonCommercial: anything built from these clips carries the same terms and may
not be used commercially. Attribute the artist.
