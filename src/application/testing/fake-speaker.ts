import type { Effect, Speaker } from '../ports/speaker.ts';

export interface FakeSpeaker extends Speaker {
  readonly rung: number[];
  readonly played: Effect[];
  drops: number;
}

export function createFakeSpeaker(): FakeSpeaker {
  const speaker: FakeSpeaker = {
    rung: [],
    played: [],
    drops: 0,
    ring: (frequency) => speaker.rung.push(frequency),
    play: (effect) => speaker.played.push(effect),
    playLootDrop: () => speaker.drops++,
  };
  return speaker;
}
