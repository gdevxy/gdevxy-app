import type { PageStats } from '../../domain/terminal/commands.ts';

const bytesLoaded = () =>
  [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].reduce(
    (total, entry) => total + (entry as PerformanceResourceTiming).encodedBodySize,
    0,
  );

export const readPageStats = (swarm: { count: number; frameMs: number } | null): PageStats => ({
  particles: swarm?.count ?? 0,
  frameMs: swarm?.frameMs ?? 0,
  get bytesLoaded() {
    return bytesLoaded();
  },
});

/** Share of the page that is scrolled, from 0 to 1. */
export const scrolledShare = () => scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
