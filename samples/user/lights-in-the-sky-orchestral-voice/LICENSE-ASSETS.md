# Asset license

This file covers the audio clips in this folder.

- Songs: Lights in the Sky
- Artist: Nine Inch Nails
- Album: The Slip
- Source: https://www.nin.com/ (the multitrack release, mirrored at https://archive.org/details/NineInchNails-TheSlipMulti-trackStems)
- License: CC-BY-NC-SA-3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/)
- Attribution required: Nine Inch Nails

The clips are cut from the release's vocal stem (`LITS Voc.flac`, 16-bit 44.1 kHz stereo; identical, sample for
sample, to the clips strudel-pack cut from its WAV). One clip per continuous sung passage: a passage opens where the
level rises past -55 dBFS and its edges run out to where the sound is below -70 dBFS (up to 150 ms before, up to
1.5 s after), and passages closer than 400 ms are one clip, so no clip begins or ends inside the voice. Otherwise
unprocessed: not normalised, not resampled, no fades. `regions.json` gives each clip's start on the stem in seconds.

The source license is ShareAlike and NonCommercial: anything built from these clips carries the same terms and may
not be used commercially. Attribute the artist.
