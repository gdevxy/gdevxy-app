import type { Network } from '../community/network.ts';
import type { Random } from '../geometry/random.ts';
import { cardShape } from './card.ts';
import { clothShape } from './cloth.ts';
import { dieShape } from './die.ts';
import { groundShape } from './ground.ts';
import { microphoneShape } from './microphone.ts';
import { networkMatter } from './network.ts';
import type { Bitmap } from './shape.ts';
import { terminalShape, type Pane } from './terminal.ts';

/** Everything that can be made of matter, each from plain data. */
export const createCraft = (random: Random) => ({
  card: (count: number, face: Bitmap) => cardShape(count, random, face),
  network: (count: number, network: Network) => networkMatter(count, random, network),
  die: (count: number, digits: readonly Bitmap[]) => dieShape(count, random, digits),
  terminal: (count: number, pane: Pane) => terminalShape(count, random, pane),
  cloth: (count: number) => clothShape(count, random),
  microphone: (count: number) => microphoneShape(count, random),
  ground: (count: number) => groundShape(count, random),
});

export type Craft = ReturnType<typeof createCraft>;
