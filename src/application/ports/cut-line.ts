import type { Drag } from './stage-view.ts';

/** The thin line that a visitor draws over the cloth, in stage coordinates. */
export interface CutLine {
  draw(line: Drag): void;
  /** Flashes along the cut and goes out by itself. */
  cut(line: Drag): void;
  clear(): void;
}
