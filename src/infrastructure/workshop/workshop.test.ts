import { afterEach, expect, test, vi } from 'vitest';
import { createNetwork } from '../../domain/community/network.ts';
import { seededRandom } from '../../domain/geometry/random.ts';
import { createCraft } from '../../domain/matter/craft.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import { fulfil, type Order } from './orders.ts';
import { memoryOf, pack } from './parcel.ts';
import { createWorkshop, PATIENCE_MS, type Bench } from './workshop.ts';

const COUNT = 100;
const particles = ({ positions }: Shape) => positions.length / 4;

class FakeBench extends EventTarget {
  readonly orders: Order[] = [];
  terminate = vi.fn();
  postMessage(order: Order): void {
    this.orders.push(structuredClone(order));
  }
  finishNext(): void {
    const parcel = pack(fulfil(createCraft(seededRandom(1)), this.orders.shift()!));
    this.dispatchEvent(
      new MessageEvent('message', { data: structuredClone(parcel, { transfer: memoryOf(parcel) }) }),
    );
  }
}

function open(bench: FakeBench | null) {
  const random = vi.fn(seededRandom(1));
  const spareMoment = vi.fn(async () => {});
  const openBench = () => {
    if (!bench) throw new Error('No second thread here');
    return bench as unknown as Bench;
  };
  return { workshop: createWorkshop({ random, openBench, spareMoment }), random, spareMoment };
}

afterEach(() => vi.useRealTimers());

test('works on the bench, and every piece reaches who ordered it', async () => {
  const bench = new FakeBench();
  const { workshop, random } = open(bench);
  const cloth = workshop.cloth(COUNT);
  const network = workshop.network(2 * COUNT, createNetwork(seededRandom(1)));
  bench.finishNext();
  bench.finishNext();
  expect(particles(await cloth)).toBe(COUNT);
  expect(particles((await network).shape)).toBe(2 * COUNT);
  expect(random).not.toHaveBeenCalled();
});

test('works in spare moments where no bench can be had', async () => {
  const { workshop, spareMoment } = open(null);
  expect(particles(await workshop.ground(COUNT))).toBe(COUNT);
  expect(spareMoment).toHaveBeenCalledOnce();
});

test('takes over what a broken bench left, and everything after', async () => {
  const bench = new FakeBench();
  const { workshop } = open(bench);
  const pieces = [workshop.cloth(COUNT), workshop.ground(2 * COUNT)];
  bench.dispatchEvent(new Event('error'));
  expect((await Promise.all(pieces)).map(particles)).toEqual([COUNT, 2 * COUNT]);
  expect(bench.terminate).toHaveBeenCalledOnce();
  bench.orders.length = 0;
  expect(particles(await workshop.cloth(COUNT))).toBe(COUNT);
  expect(bench.orders).toEqual([]);
});

test('takes over from a bench that stops answering', async () => {
  vi.useFakeTimers();
  const bench = new FakeBench();
  const { workshop } = open(bench);
  const first = workshop.cloth(COUNT);
  bench.finishNext();
  await first;
  const second = workshop.ground(2 * COUNT);
  await vi.advanceTimersByTimeAsync(PATIENCE_MS - 1);
  expect(bench.terminate).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(particles(await second)).toBe(2 * COUNT);
  expect(bench.terminate).toHaveBeenCalledOnce();
});

test('keeps a bench that answers in time', async () => {
  vi.useFakeTimers();
  const bench = new FakeBench();
  const { workshop } = open(bench);
  const piece = workshop.cloth(COUNT);
  bench.finishNext();
  await piece;
  await vi.advanceTimersByTimeAsync(2 * PATIENCE_MS);
  expect(bench.terminate).not.toHaveBeenCalled();
});

test('takes over from a bench whose answer cannot be read', async () => {
  vi.useFakeTimers();
  const bench = new FakeBench();
  const { workshop } = open(bench);
  const piece = workshop.cloth(COUNT);
  bench.dispatchEvent(new Event('messageerror'));
  expect(particles(await piece)).toBe(COUNT);
});

test('tells who ordered a piece that nobody can make', async () => {
  const { workshop } = open(null);
  await expect(workshop.network(COUNT, null as never)).rejects.toThrow();
});
