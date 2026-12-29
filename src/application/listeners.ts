import type { Unsubscribe } from './ports/unsubscribe.ts';

export interface Listeners<T> {
  readonly size: number;
  add(listener: T): Unsubscribe;
  each(call: (listener: T) => void): void;
}

export function createListeners<T>(): Listeners<T> {
  const all = new Set<T>();
  return {
    get size() {
      return all.size;
    },
    add(listener) {
      all.add(listener);
      return () => all.delete(listener);
    },
    each: (call) => all.forEach((listener) => call(listener)),
  };
}
