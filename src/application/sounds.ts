import type { Speaker } from './ports/speaker.ts';

export interface Sounds {
  bell(frequency: number): void;
  /** Heard once, and only by a visitor who has rung the bell and so knows that the page makes sounds. */
  lootDrop(): void;
}

export function createSounds(speaker: Speaker): Sounds {
  let hasRung = false;
  let hasDropped = false;
  return {
    bell(frequency) {
      hasRung = true;
      speaker.ring(frequency);
    },
    lootDrop() {
      if (!hasRung || hasDropped) return;
      hasDropped = true;
      speaker.playLootDrop();
    },
  };
}
