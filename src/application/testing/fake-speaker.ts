import type { Speaker } from '../ports/speaker.ts';

export interface FakeSpeaker extends Speaker {
  readonly rung: number[];
}

export function createFakeSpeaker(): FakeSpeaker {
  const rung: number[] = [];
  return {
    rung,
    ring: (frequency) => rung.push(frequency),
  };
}
