import { initialQuality, type Quality } from '../../domain/quality/quality.ts';

const FEWEST_SIDE = 10;
const MOST_SIDE = 512;

/** The number of particles asked for with `?particles=N`, as the closest square that a swarm can have. */
export function askedCount(search: string): number | null {
  const asked = Number(new URLSearchParams(search).get('particles'));
  if (!(asked > 0)) return null;
  return Math.min(MOST_SIDE, Math.max(FEWEST_SIDE, Math.round(Math.sqrt(asked)))) ** 2;
}

export const deviceQuality = (): Quality =>
  initialQuality({ coarsePointer: matchMedia('(pointer: coarse)').matches, width: innerWidth });

export const motionPreference = () => matchMedia('(prefers-reduced-motion: reduce)');
