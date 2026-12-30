# 9. Sound is for those who asked for it

Status: accepted, 2026-12-29, extended by [ADR 10](0010-what-is-pressed-may-sound.md): every press may now make a sound, not only that of the card

## Context

A visitor asked for a sound when the card bursts, with a pitch that follows how fast it is tapped.
The falling loot of the last world asks for the sound of a legendary drop.
Recruiters may open the page in an office.
Browsers refuse sound until a visitor has pressed something, and scrolling does not count.

## Decision

- The page makes no sound until the visitor bursts the card. That is why there is no mute button.
- The bell of the card is synthesised with Web Audio: four sine partials in a hall of generated echoes. A recording would have to be bent to reach each note.
- `pitchAfter` turns the time between two bursts into a note of a pentatonic scale. Its notes overlap in the hall, and in this scale they always make a chord. A continuous glide sounds like a siren.
- The loot drop is a recording from Diablo 3, which belongs to Blizzard. A synthesised version was not recognisable enough. It gets one chance per visit, as the first link lands, and only for a visitor who has burst the card. `createSounds` holds this rule.
- Worlds do not know how sound is made. `Speaker` is the port, and it stays silent where sound is not possible.
- Audio that is held back, as by a phone call, never plays late: only the latest sound waits, for a second at most.
- Reduced motion does not silence the bell, since it is not motion. The loot does not fall then, so it is not heard either.

## Consequences

A visitor who never bursts the card opens no audio and downloads no recording.
The first burst holds the page for a moment, about 130 ms where the browser has played no sound yet, and fetches the 46 KB of the recording.
The audio is suspended a few seconds after the last sound, so an open page costs nothing.
Tests can check the notes, but only an ear can judge the sounds.
Where the audio takes more than a second to wake, or the recording has not arrived, the loot falls in silence for that visit.
If Blizzard objects, the recording has to go: `loot-drop.mp3` and `playLootDrop`.
