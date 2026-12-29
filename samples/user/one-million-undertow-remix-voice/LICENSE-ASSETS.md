# Asset license

This file covers the audio clips in this folder.

- Songs: 1,000,000
- Artist: Nine Inch Nails
- Album: The Slip
- Source: https://www.nin.com/ (the multitrack release, mirrored at https://archive.org/details/NineInchNails-TheSlipMulti-trackStems)
- License: CC-BY-NC-SA-3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/)
- Attribution required: Nine Inch Nails

The clips are the whole of the release's two vocal stems (`1,000,000 LV.flac`, the lead, and `1,000,000 BV.flac`, the
backing voices; 16-bit 44.1 kHz stereo), one clip per continuous sung passage: a passage opens where the level rises
past -55 dBFS and its edges run out to where the sound is below -70 dBFS (up to 500 ms before, up to 1.5 s after), and
passages closer than 300 ms are one clip. The two long verses are cut inside the passage at four dips under -50 dBFS
(31.30, 36.84, 44.10 and 112.49 s) with a 5 ms fade on each side, so a section can be played alone. The last three
lead clips are panned hard right on the stem; their right channel is written mono. Otherwise unprocessed: not
normalised, not resampled. `regions.json` gives each clip's start on the stem in seconds.

The source license is ShareAlike and NonCommercial: anything built from these clips carries the same terms and may
not be used commercially. Attribute the artist.
