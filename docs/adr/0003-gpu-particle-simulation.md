# 3. Particles simulated on the GPU

Status: accepted, 2026-12-29

## Context

About 100,000 particles must move at 60 frames per second and keep their identity between worlds.

## Decision

Positions and velocities live in floating point textures, updated by fragment shaders through Three.js on WebGL2.
Shapes are computed on the CPU as target positions and uploaded only when they change.

## Consequences

Interactions reach the particles through a few uniforms and masks: transform, glow per group, release, wave, burst and pointer.
Devices without floating point render targets get the page without the swarm.
WebGPU would be faster on some devices, but WebGL2 reaches more of them.
