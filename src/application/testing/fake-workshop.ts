import type { Random } from '../../domain/geometry/random.ts';
import { createCraft } from '../../domain/matter/craft.ts';
import type { Workshop } from '../ports/workshop.ts';

/** Delivers everything at once. */
export function createFakeWorkshop(random: Random): Workshop {
  const craft = createCraft(random);
  return {
    card: async (...from) => craft.card(...from),
    network: async (...from) => craft.network(...from),
    die: async (...from) => craft.die(...from),
    terminal: async (...from) => craft.terminal(...from),
    cloth: async (...from) => craft.cloth(...from),
    microphone: async (...from) => craft.microphone(...from),
    ground: async (...from) => craft.ground(...from),
  };
}
