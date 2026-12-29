# 9. Sound is synthesised, and only answers a press

Status: accepted, 2026-12-29

## Context

A visitor asked for a sound when the card bursts, with a pitch that follows how fast it is tapped.
Recruiters may open the page in an office.

## Decision

- Web Audio makes the sound: a bell of four sine partials in a hall of generated echoes. A recording would add a download, and would have to be bent to reach each note.
- The only sound is the bell of the card, and only when the visitor bursts it. That is why there is no mute button.
- `pitchAfter` turns the time between two bursts into a note of a pentatonic scale. Its notes overlap in the hall, and in this scale they always make a chord. A continuous glide sounds like a siren.
- Worlds reach sound through a port, `Speaker`, which stays silent where sound is not possible.
- Reduced motion does not silence the bell, since it is not motion.

## Consequences

Any note can be played without a file.
The audio opens with the first burst, so a visitor who never presses the card pays nothing for it.
That first burst holds the page for a moment, about 130 ms where the browser has played no sound yet.
Tests can check the notes, but only an ear can judge the bell.
A sound that starts by itself, or that lasts, needs a way to turn it off and a new decision.
