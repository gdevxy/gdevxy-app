import type { Person } from '../../domain/profile/profile.ts';
import type { WorldId } from '../../domain/stage/world-id.ts';
import type { Markup } from './markup.ts';
import { cardStill } from './stills/card.ts';
import { dieStill } from './stills/die.ts';
import { groundStill } from './stills/ground.ts';
import { microphoneStill } from './stills/microphone.ts';
import { networkStill } from './stills/network.ts';
import { paneStill } from './stills/pane.ts';
import { ribbonStill } from './stills/ribbon.ts';

const STILLS: Record<WorldId, (person: Person) => Markup> = {
  card: cardStill,
  axonia: networkStill,
  gemumasuta: dieStill,
  'claude-plus': paneStill,
  dustythready: ribbonStill,
  talks: microphoneStill,
  drop: groundStill,
};

export const stillFor = (id: WorldId, person: Person): Markup => STILLS[id](person);
