# Asset license

This file covers the audio clips in this folder.

- Songs: Head Down
- Artist: Nine Inch Nails
- Album: The Slip
- Source: https://www.nin.com/ (the multitrack release, mirrored at https://archive.org/details/NineInchNails-TheSlipMulti-trackStems)
- License: CC-BY-NC-SA-3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/)
- Attribution required: Nine Inch Nails

The clips are cut from the release's two vocal stems (`Head Down Lead Voc.flac` as `hdt_v1_*`, `hdt_ch1`, `hdt_v2_*`,
`hdt_ch2`; `Head Down BV.flac` as `hdt_bv_*`; 16-bit 44.1 kHz stereo). One clip per continuous sung passage: each of the
sixteen verse lines, each chorus whole (the stem never falls silent inside one, so a chorus is one clip of 32 and
36 s), and each backing line. A clip begins at the quietest 10 ms in the 300 ms before the passage and ends at the
quietest 10 ms after it, all under -69 dBFS, with a 5 ms fade at each edge, so no clip begins or ends inside the
voice. The backing stem is panned to one side; its clips are left plus right, written mono. Otherwise
unprocessed: not normalised, not resampled, not stretched. `regions.json` gives each clip's start on its stem in
seconds; the record's tempo is a constant 122 bpm (`Head Down Markers and Tempo.mid`).

The source license is ShareAlike and NonCommercial: anything built from these clips carries the same terms and may
not be used commercially. Attribute the artist.
