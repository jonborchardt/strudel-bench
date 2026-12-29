# Asset license

This file covers the audio clips in this folder.

- Songs: Echoplex
- Artist: Nine Inch Nails
- Album: The Slip
- Source: https://www.nin.com/ (the multitrack release, mirrored at https://archive.org/details/NineInchNails-TheSlipMulti-trackStems)
- License: CC-BY-NC-SA-3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/)
- Attribution required: Nine Inch Nails

The clips are the whole of the release's lead vocal stem (`Echoplex Ld Voc.flac`, 16-bit 44.1 kHz stereo), cut into its 22
passages: a passage opens where the level rises past -55 dBFS, passages closer than 0.7 s are one clip, and each clip's edges
run out to where the stem is below -70 dBFS (up to 0.5 s before, up to 1.5 s after) or to its neighbour, so no clip begins or
ends inside the voice and nothing sung is left out. Two pairs of clips meet with no silence between them (`ep_01`/`ep_02`,
`ep_06`/`ep_07`): the stem never falls below -70 dBFS there, so they are cut at the same sample and play back as one take.
`ep_11` is the whispered passage of the break, 46 dB under full scale on the stem. `ep_12` to `ep_22` are panned left on
the stem (the right channel 9 to 11 dB down); the left channel is written to both. Otherwise unprocessed: not normalised,
not resampled, no fades. `regions.json` gives each clip's start on the stem in seconds.

`bv_01` to `bv_11` are the whole of the release's backing vocal stem (`Echoplex BV.flac`), cut by the same gate into its 11
passages and otherwise unprocessed; their starts on that stem are under `backing` in `regions.json`.

The record's tempo is 124.0 bpm, constant (`Echoplex markers and Tempo.mid` in the same release); its first bar is a count-in.

The source license is ShareAlike and NonCommercial: anything built from these clips carries the same terms and may
not be used commercially. Attribute the artist.
