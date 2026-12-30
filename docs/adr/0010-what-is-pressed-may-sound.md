# 10. What is pressed may sound

Status: accepted, 2026-12-30

## Context

Only the card made a sound, and [ADR 9](0009-sound-is-for-those-who-asked-for-it.md) kept the page silent until it burst.
Every other thing that can be played with now has a sound of its own: the signal, the die, the terminal, the cloth and the microphone.

## Decision

- The page is still silent until the visitor presses something. Any press of theirs may be the first sound, no longer only the card. Scrolling never makes one.
- Any of these sounds, not only the bell, tells the page that the visitor knows it makes sounds, so the loot drop may be heard after it.
- The effects are synthesised, as the bell is. `effects.ts` holds how they sound.
- A world decides what is heard and when, and hands the moments to the `Speaker` port. The knocks of the die lie next to its throw in the domain, so that picture and sound share one clock.
- Knocks on wood are many low modes that form no note and end within 50 ms. Fewer and longer ones sound like a hollow bin.
- With reduced motion the die lies down at once, so a single knock is heard.
- There is no mute button. Typing makes a sound per key, so this is the first thing to add if visitors complain.

## Consequences

The effects add no download of their own, but the first press of any kind now opens the audio and fetches the loot recording.
Tests can check that and when something is heard, but only an ear can judge the sounds.
