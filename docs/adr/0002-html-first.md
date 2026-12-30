# 2. HTML first, swarm second

Status: accepted, 2026-12-29

## Context

Recruiters need the facts in seconds, and search engines and assistive technology need text.

## Decision

The full page is rendered to HTML at build time from one profile.
The swarm loads afterwards and only adds to it.
There is no framework: the page has one canvas and little changing text.

## Consequences

Without JavaScript or WebGL2 the page is complete, with a drawing per world.
The card is the first thing a visitor sees, so its drawing takes its pose, colors and printed lines from the same domain code as the live card, and nothing changes when the swarm takes over.
Interactive parts have to be written against the DOM by hand.
