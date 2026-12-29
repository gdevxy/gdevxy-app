import type { Item } from '../../domain/loot/item.ts';
import type { LootView } from '../ports/loot-view.ts';

export interface FakeLootView extends LootView {
  shown: Item | null;
  dismiss(): void;
}

export function createFakeLootView(): FakeLootView {
  let dismissed: (() => void) | null = null;
  const view: FakeLootView = {
    shown: null,
    show(item, onDismiss) {
      view.shown = item;
      dismissed = onDismiss;
    },
    hide() {
      view.shown = null;
      dismissed = null;
    },
    dismiss: () => dismissed?.(),
  };
  return view;
}
