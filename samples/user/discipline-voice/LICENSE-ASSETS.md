# Asset license

This file covers the audio clips in this folder.

- Songs: Discipline
- Artist: Nine Inch Nails
- Album: The Slip
- Source: https://www.nin.com/ (the multitrack release, mirrored at https://archive.org/details/NineInchNails-TheSlipMulti-trackStems)
- License: CC-BY-NC-SA-3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/)
- Attribution required: Nine Inch Nails

The clips are cut from the release's three vocal stems (`Discipline Lead.flac` as `dsc_lead_NN`, `Discipline BV.flac` as `dsc_bv_NN`,
`Discipline Woo Voc.flac` as `dsc_woo_NN`; 16-bit 44.1 kHz stereo), all of each stem that sounds but the
lead's first clip, a false start of two syllables (24.07 s), which the song leaves out. One clip per continuous sung passage: a passage opens where the
level rises past -55 dBFS and its edges run out to where the sound is below -70 dBFS (up to 150 ms before, up to
1.5 s after), and passages closer than 400 ms are one clip, so no clip begins or ends inside the voice. Otherwise
unprocessed: not normalised, not resampled, no fades. `regions.json` gives each clip's start on the stem in seconds.

The source license is ShareAlike and NonCommercial: anything built from these clips carries the same terms and may
not be used commercially. Attribute the artist.
