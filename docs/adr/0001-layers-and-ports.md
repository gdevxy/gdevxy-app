# 1. Layers and ports

Status: accepted, 2026-12-29

## Context

The page mixes rules worth testing (dice, signals, cuts, commands) with code that is hard to test (GPU, DOM).

## Decision

- `domain` holds the rules and shapes, as pure functions with no package and no browser global.
- `application` holds the worlds and the director, and talks to the outside through ports.
- `infrastructure` implements the ports with WebGL and the DOM.
- `presentation` turns the profile into HTML and CSS at build time.
- `content` holds the profile itself.
- `src/main.ts` is the only place where they are wired together.

`src/architecture.test.ts` fails when a file imports a layer it may not know.

## Consequences

A world can be tested with a fake swarm and a fake stage.
Three.js can be replaced without touching a world.
Geometry crosses layers as plain tuples and typed arrays.
