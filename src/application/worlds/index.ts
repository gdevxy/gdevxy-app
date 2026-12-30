import type { Network } from '../../domain/community/network.ts';
import type { WorldId } from '../../domain/stage/world-id.ts';
import type { CutLine } from '../ports/cut-line.ts';
import { axonia } from './axonia.ts';
import { card, type CardSupplies } from './card.ts';
import { claudePlus, type TerminalSupplies } from './claude-plus.ts';
import { drop, type DropSupplies } from './drop.ts';
import { dustythready } from './dustythready.ts';
import { gemumasuta, type Table } from './gemumasuta.ts';
import { talks } from './talks.ts';
import type { Sounds } from '../sounds.ts';
import type { WorldFactory } from './world.ts';

/** What the worlds are made from, given by the composition root. */
export interface WorldSupplies extends Table, CardSupplies, DropSupplies {
  readonly sounds: Sounds;
  readonly network: Network;
  readonly terminal: TerminalSupplies;
  readonly cutLine: CutLine;
}

export const createWorlds = (supplies: WorldSupplies): Record<WorldId, WorldFactory> => ({
  card: card(supplies),
  axonia: axonia(supplies.network, supplies.sounds),
  gemumasuta: gemumasuta(supplies),
  'claude-plus': claudePlus(supplies.terminal),
  dustythready: dustythready(supplies.cutLine, supplies.sounds),
  talks: talks(supplies.sounds),
  drop: drop(supplies),
});
