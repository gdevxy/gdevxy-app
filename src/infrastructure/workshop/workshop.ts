import type { Workshop } from '../../application/ports/workshop.ts';
import type { Random } from '../../domain/geometry/random.ts';
import { createCraft } from '../../domain/matter/craft.ts';
import { fulfil, takingOrders, type Matter, type Order } from './orders.ts';
import { unpack, type Parcel } from './parcel.ts';

/** The part of a `Worker` that a workshop uses. */
export type Bench = Pick<Worker, 'postMessage' | 'addEventListener' | 'terminate'>;

export interface Tools {
  readonly random: Random;
  /** Opens a second thread. It may throw where there is none. */
  openBench(): Bench;
  /** Resolves when the page has a moment to spare. */
  spareMoment(): Promise<void>;
}

/** Far longer than any piece takes. After it, a silent bench counts as broken. */
export const PATIENCE_MS = 8000;

export const openWorker = (): Bench =>
  new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'workshop' });

interface Job {
  readonly order: Order;
  resolve(matter: Matter): void;
  reject(reason: unknown): void;
}

/** Works in a second thread, and in spare moments of the page when that thread does not start, breaks or falls silent. */
export function createWorkshop({ random, openBench, spareMoment }: Tools): Workshop {
  const waiting: Job[] = [];
  let bench: Bench | null = null;
  let patience: ReturnType<typeof setTimeout> | undefined;

  const makeHere = async (order: Order): Promise<Matter> => {
    await spareMoment();
    return fulfil(createCraft(random), order);
  };

  const giveUpBench = () => {
    clearTimeout(patience);
    bench?.terminate();
    bench = null;
    for (const { order, resolve, reject } of waiting.splice(0)) makeHere(order).then(resolve, reject);
  };

  const awaitAnswer = () => {
    clearTimeout(patience);
    if (waiting.length > 0) patience = setTimeout(giveUpBench, PATIENCE_MS);
  };

  try {
    bench = openBench();
    bench.addEventListener('message', ({ data }: MessageEvent<Parcel>) => {
      waiting.shift()?.resolve(unpack(data));
      awaitAnswer();
    });
    bench.addEventListener('error', giveUpBench);
    bench.addEventListener('messageerror', giveUpBench);
  } catch {
    bench = null;
  }

  return takingOrders((order) => {
    if (!bench) return makeHere(order);
    return new Promise<Matter>((resolve, reject) => {
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin to name
      bench?.postMessage(order);
      waiting.push({ order, resolve, reject });
      if (waiting.length === 1) awaitAnswer();
    });
  });
}
