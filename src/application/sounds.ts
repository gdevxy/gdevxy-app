import type { Effect, Speaker } from './ports/speaker.ts';

export interface Sounds {
  bell(frequency: number): void;
  effect(effect: Effect): void;
  /** Heard once, and only by a visitor who has made a sound before and so knows that the page makes them. */
  lootDrop(): void;
}

export function createSounds(speaker: Speaker): Sounds {
  let hasSounded = false;
  let hasDropped = false;
  return {
    bell(frequency) {
      hasSounded = true;
      speaker.ring(frequency);
    },
    effect(effect) {
      hasSounded = true;
      speaker.play(effect);
    },
    lootDrop() {
      if (!hasSounded || hasDropped) return;
      hasDropped = true;
      speaker.playLootDrop();
    },
  };
}
