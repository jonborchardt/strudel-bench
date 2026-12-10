# Asset license

This file covers the audio clips in this folder (samples/user/breath).

- What: wordless breaths cut from synthetic speech, generated with Azure AI Speech (Microsoft). Nobody's
  recorded voice is in these files.
- Terms: Microsoft's product terms for Azure AI Speech output. The project this capability was copied from reads them
  as allowing the generated audio in published media; that reading has not been checked again here.

## How each sound was made

Picked by ear from three audition rounds (2026-12-09); most of what the tool produced was rejected.

- `sigh` 0-2: en-US-DavisNeural, style whispering, the text "haaaaaaaah." at rate -40% / -50%, and "haaaaaaaaaaaaaah." at -40%.
  `sigh:3`: en-US-Davis:DragonHDLatestNeural, "Haaaaaaaah.", no style.
- `huff` 0-1: en-US-DavisNeural, whispering (degree 2), rate -45%, the words "huh." and "hah.".
  `huff:2`: en-US-Ethan:MAI-Voice-2.1, whispering, "Huh.".
- `inhale` 0-3: the speech tool cannot breathe in. These are exhales reversed: Davis "heeeeeeh.", the Davis "huh.",
  the short Davis sigh, the Ethan "Huh.".

Azure does not return the same audio for the same text twice: these wavs are the asset.
