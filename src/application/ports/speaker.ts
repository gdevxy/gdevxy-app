import type { Knock } from '../../domain/dice/throw.ts';

/** What is heard, and when. How it sounds is up to the speaker. */
export type Effect =
  | { readonly kind: 'signal'; readonly seconds: number }
  | { readonly kind: 'knocks'; readonly knocks: readonly Knock[] }
  | { readonly kind: 'typing'; readonly strokes: number }
  | { readonly kind: 'cut' }
  | { readonly kind: 'taps'; readonly at: readonly number[] };

/** Stays silent where sound is not possible. Never throws. */
export interface Speaker {
  /** Rings a bell at a frequency in hertz. */
  ring(frequency: number): void;
  play(effect: Effect): void;
  playLootDrop(): void;
}
