import type { Unsubscribe } from './ports/unsubscribe.ts';

/** What a world listens to while the visitor is in it. */
export interface Subscriptions {
  hold(...subscriptions: readonly Unsubscribe[]): void;
  end(): void;
}

export function createSubscriptions(): Subscriptions {
  let held: readonly Unsubscribe[] = [];
  return {
    hold(...subscriptions) {
      held = [...held, ...subscriptions];
    },
    end() {
      for (const unsubscribe of held) unsubscribe();
      held = [];
    },
  };
}
