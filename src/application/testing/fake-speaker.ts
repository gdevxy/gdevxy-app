import type { Speaker } from '../ports/speaker.ts';

export interface FakeSpeaker extends Speaker {
  readonly rung: number[];
  drops: number;
}

export function createFakeSpeaker(): FakeSpeaker {
  const speaker: FakeSpeaker = {
    rung: [],
    drops: 0,
    ring: (frequency) => speaker.rung.push(frequency),
    playLootDrop: () => speaker.drops++,
  };
  return speaker;
}
