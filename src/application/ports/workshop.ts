import type { Craft } from '../../domain/matter/craft.ts';

/** Practices the craft without holding up the page. */
export type Workshop = {
  readonly [Work in keyof Craft]: (...from: Parameters<Craft[Work]>) => Promise<ReturnType<Craft[Work]>>;
};
