const NO_LATER_THAN_MS = 1000;

export const afterFirstPaint = () =>
  new Promise<void>((resolve) => {
    if (!PerformanceObserver.supportedEntryTypes.includes('paint')) {
      requestAnimationFrame(() => setTimeout(resolve));
      return;
    }
    const observer = new PerformanceObserver((entries) => {
      if (entries.getEntriesByName('first-contentful-paint').length === 0) return;
      observer.disconnect();
      resolve();
    });
    observer.observe({ type: 'paint', buffered: true });
  });

/** Resolves when the browser has nothing more urgent to do. */
export const spareMoment = () =>
  new Promise<void>((resolve) => {
    if ('requestIdleCallback' in globalThis) {
      requestIdleCallback(() => resolve(), { timeout: NO_LATER_THAN_MS });
      return;
    }
    setTimeout(resolve, 50);
  });

/** Ends the current task, so that the browser can answer the visitor before the next one. */
export const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve));

export const afterNextFrame = (act: () => void) => requestAnimationFrame(() => requestAnimationFrame(act));
