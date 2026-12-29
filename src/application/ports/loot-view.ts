import type { Item } from '../../domain/loot/item.ts';

export interface LootView {
  /** Shows the item until `hide` is called. `onDismiss` runs when the visitor wants it gone. */
  show(item: Item, onDismiss: () => void): void;
  hide(): void;
}
