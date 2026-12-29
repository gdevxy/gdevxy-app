# 7. The page never waits for the swarm

Status: accepted, 2026-12-29

## Context

Starting the swarm blocked the page for more than a second on a phone.
Profiling showed two main causes.
The page asked for the result of each shader right after compiling it, and waited for the GPU.
It also computed the six shapes itself.

## Decision

- Worlds order their shapes from a port, `Workshop`, and get a promise. `src/domain/matter/craft.ts` lists what can be ordered, as pure functions of plain data.
- The workshop works in one Web Worker and transfers the typed arrays. Without a worker, or when it breaks or gives no answer for 8 seconds, the page does the same work in idle moments, one shape at a time.
- The director orders one shape at a time, the closest to the visitor first. The swarm appears with the first shape.
- A visitor who is ahead of the shapes keeps seeing the last world that is whole. When the shape arrives, the matter morphs to where the visitor is. `src/domain/stage/catch-up.ts` holds this rule: two worlds are exchanged only while one of them is whole, so nothing jumps.
- A shape that nobody can make ends the swarm, as a lost graphics context does. The drawings come back, so the page is never left with a swarm that has stopped.
- `SwarmEngine` compiles all shaders side by side, then draws each once, and asks about one only when a fence says that the GPU is idle. The shaders stay for as long as the page, so a lighter swarm or a change of motion preference compiles nothing.
- The simulation runs its two passes itself. `GPUComputationRenderer` of Three.js compiles a shader and waits for it inside `init`.

## Consequences

`World.shape` is asynchronous, and a world is entered only once it has its shape.
The content security policy needs no change: `script-src 'self'` also covers a worker from the same origin.
Matter that crosses to the page must be plain data. The network's `placeOf` function travels as an array (`parcel.ts`).
The shape code is in the bundle twice, once for the worker and once for the page without one, about 6 KB compressed.
Browsers that draw without a graphics card gain nothing: the swarm appears about 0.4 seconds later there, and opening the graphics context still waits for the page to be drawn.
`e2e/start-up.spec.ts` guards the order of events, not milliseconds.
