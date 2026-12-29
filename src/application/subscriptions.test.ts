import { expect, test } from 'vitest';
import { createListeners } from './listeners.ts';
import { createSubscriptions } from './subscriptions.ts';

test('ending subscriptions stops every listener, once', () => {
  const listeners = createListeners<(word: string) => void>();
  const subscriptions = createSubscriptions();
  const heard: string[] = [];
  subscriptions.hold(listeners.add((word) => heard.push(`first ${word}`)));
  subscriptions.hold(listeners.add((word) => heard.push(`second ${word}`)));
  listeners.each((listener) => listener('hello'));
  expect(heard).toEqual(['first hello', 'second hello']);
  subscriptions.end();
  subscriptions.end();
  expect(listeners.size).toBe(0);
});
