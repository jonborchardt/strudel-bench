# Asset license

This file covers the audio clips in this folder.

- Songs: Demon Seed
- Artist: Nine Inch Nails
- Album: The Slip
- Source: https://www.nin.com/ (the multitrack release, mirrored at https://archive.org/details/NineInchNails-TheSlipMulti-trackStems)
- License: CC-BY-NC-SA-3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/)
- Attribution required: Nine Inch Nails

The clips are cut from the release's lead vocal stem (`Demon Seed LV.flac`, 16-bit 44.1 kHz stereo), one per continuous sung
passage: a passage opens where the level rises past -55 dBFS and its edges run out to where the sound is below
-70 dBFS (up to 150 ms before, up to 1.5 s after), and passages closer than 250 ms are one clip, so no clip
begins or ends inside the voice. Most clips are lifted out of longer passages, each starting and ending at the quietest 10 ms of a breath between words (under -59 dBFS): `ds_11`, the opening couplet; `ds_06a` and `ds_06c`, one long chant cut at a breath, and `ds_06d`, the last two words of a line inside it, cut at the gap before them; `ds_08x`, the first pair of lines of the closing chant where it has dropped to a whisper. `ds_02c`, one couplet out of a passage of repeats, ends in the gap before its trailing consonants and is the one clip with a fade: linear, over its last 1.2 s. `ds_06e` is two yelled words out of the middle of a line that never falls silent: it starts at a -49 dBFS stop before them and ends at a -28 dBFS dip after them, with linear fades of 10 ms in and 60 ms out. `ds_08x` and `ds_11` sit in one channel of the stem (the record pans them hard); that channel is written to both. Otherwise unprocessed: not normalised, not resampled, no fades.
`regions.json` gives each clip's start on the stem in seconds.

The source license is ShareAlike and NonCommercial: anything built from these clips carries the same terms and may
not be used commercially. Attribute the artist.
