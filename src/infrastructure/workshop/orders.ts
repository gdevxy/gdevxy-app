import type { Workshop } from '../../application/ports/workshop.ts';
import type { Craft } from '../../domain/matter/craft.ts';
import type { NetworkMatter } from '../../domain/matter/network.ts';
import type { Shape } from '../../domain/matter/shape.ts';

export interface Order {
  readonly work: keyof Craft;
  readonly from: readonly unknown[];
}

export type Matter = Shape | NetworkMatter;

export function fulfil(craft: Craft, { work, from }: Order): Matter {
  const make = craft[work] as (...from: readonly unknown[]) => Matter;
  return make(...from);
}

const WORKS = Object.keys({
  card: true,
  network: true,
  die: true,
  terminal: true,
  cloth: true,
  microphone: true,
  ground: true,
} satisfies Record<keyof Craft, true>) as (keyof Craft)[];

/** A workshop in which every piece of work is an order that `deliver` carries out. */
export const takingOrders = (deliver: (order: Order) => Promise<Matter>): Workshop =>
  Object.fromEntries(
    WORKS.map((work) => [work, (...from: unknown[]) => deliver({ work, from })]),
  ) as unknown as Workshop;
