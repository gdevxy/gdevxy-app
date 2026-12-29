/** Stays silent where sound is not possible. Never throws. */
export interface Speaker {
  /** Rings a bell at a frequency in hertz. */
  ring(frequency: number): void;
  playLootDrop(): void;
}
