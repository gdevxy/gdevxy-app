import type { Network } from '../../domain/community/network.ts';
import type { Bitmap } from '../../domain/matter/shape.ts';
import type { WorldId } from '../../domain/stage/world-id.ts';
import type { CutLine } from '../ports/cut-line.ts';
import type { FallenLoot } from '../ports/fallen-loot.ts';
import { axonia } from './axonia.ts';
import { card } from './card.ts';
import { claudePlus, type TerminalSupplies } from './claude-plus.ts';
import { drop } from './drop.ts';
import { dustythready } from './dustythready.ts';
import { gemumasuta, type Table } from './gemumasuta.ts';
import type { WorldFactory } from './world.ts';

/** What the worlds are made from, given by the composition root. */
export interface WorldSupplies extends Table {
  readonly cardFace: Bitmap;
  readonly network: Network;
  readonly terminal: TerminalSupplies;
  readonly cutLine: CutLine;
  readonly fallenLoot: FallenLoot;
}

export const createWorlds = (supplies: WorldSupplies): Record<WorldId, WorldFactory> => ({
  card: card(supplies.cardFace),
  axonia: axonia(supplies.network),
  gemumasuta: gemumasuta(supplies),
  'claude-plus': claudePlus(supplies.terminal),
  dustythready: dustythready(supplies.cutLine),
  drop: drop(supplies.fallenLoot),
});
