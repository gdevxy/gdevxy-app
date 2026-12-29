export interface Speaker {
  /** Rings a bell at a frequency in hertz, or stays silent where sound is not possible. Never throws. */
  ring(frequency: number): void;
}
