import type { Item } from '../domain/loot/item.ts';

export const unwrittenPage: Item = {
  name: 'The Unwritten Page',
  type: "Unique Game Master's Screen",
  properties: [
    '+3 to naming innkeepers on the spot',
    '25% chance to cast "Are you sure?" when struck by a plan',
    'Hides 100% of what you did not prepare',
    'Cannot be frozen by questions',
  ],
  requirement: 'Requires 4 players, one of them late',
};
