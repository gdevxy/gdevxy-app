/** The links that lie on the ground in the last world, in the order of the page. */
export interface FallenLoot {
  readonly count: number;
  /** Whether the visitor has scrolled as far as this link. */
  isReached(index: number): boolean;
  /** Lets a link bounce and light up where it lies. */
  land(index: number): void;
}
