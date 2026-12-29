# 5. The markup lays out the terminal, and the matter follows

Status: accepted, 2026-12-29

## Context

The terminal is one object made of two materials: real text and a real input in HTML, and a frame of particles with a title and live bars.
Both have to line up on every window, and the particles live in another coordinate system.

## Decision

The style sheet alone decides the size of the terminal, and keeps room for the title and the bars as padding.
`TerminalView.pane()` reports that box in stage units, and `terminalShape` draws the frame around it.
The conversation (`terminal-session.ts`) is opened once by the composition root, apart from the world that draws the frame.
The bars differ only in color, so refreshing them moves no particle and uploads one texture, at most twice a second.

## Consequences

A change of layout is made in CSS only.
Resizing the window makes a new shape, up to twice a second.
The terminal answers while the swarm is between two worlds, and keeps its text when the swarm is replaced.
The pane does not sway like the other shapes, because its text cannot.
