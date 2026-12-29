# 6. Light travels through the network in bands

Status: accepted, 2026-12-29

## Context

A signal has to be seen moving along the axons of the network.
The swarm can only light whole groups of particles, and there are 64 groups for 40 people and more than 40 axons.
One group per person makes people blink, and one group per axon lights an axon at once.

## Decision

- When someone fires, every particle is grouped by the moment the signal reaches it: 20 bands of time for the people, 43 for the axons.
- The groups are part of the shape, so the world replaces its shape with one that has the same places and other groups.
- Each frame sets the glow of every band from the time since the signal started. `broadcast.ts` holds these rules, without any GPU.

## Consequences

The swarm needs no new ability and no new shader code for the signal.
Each signal uploads one shape, which is why a new signal replaces the one on its way.
The network has no lasting group per person.
A steady glow on one person needs its own grouping.
