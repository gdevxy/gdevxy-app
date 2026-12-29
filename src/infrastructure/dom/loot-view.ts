import type { LootView } from '../../application/ports/loot-view.ts';
import type { Item } from '../../domain/loot/item.ts';
import { element } from './element.ts';
import { stageOf } from './page-layout.ts';

function drawItem({ name, type, properties, requirement }: Item): HTMLElement {
  const title = element('p', 'treasure-name', name);
  title.id = 'treasure-name';
  const tooltip = element(
    'div',
    'treasure',
    title,
    element('p', 'treasure-type', type),
    element('ul', 'treasure-properties', ...properties.map((property) => element('li', '', property))),
    element('p', 'treasure-requirement', requirement),
  );
  tooltip.setAttribute('role', 'dialog');
  tooltip.setAttribute('aria-labelledby', title.id);
  return tooltip;
}

/** Shows the item on the stage of a section. Escape and the button dismiss it. */
export function createLootView(section: HTMLElement): LootView {
  let shown: { readonly tooltip: HTMLElement; readonly listening: AbortController } | null = null;

  const hide = () => {
    if (!shown) return;
    const { tooltip, listening } = shown;
    shown = null;
    listening.abort();
    const hadFocus = tooltip.contains(document.activeElement);
    tooltip.remove();
    if (hadFocus) section.querySelector<HTMLElement>('button[data-action]')?.focus({ preventScroll: true });
  };

  return {
    show(item, onDismiss) {
      hide();
      const listening = new AbortController();
      const { signal } = listening;
      const tooltip = drawItem(item);
      const close = element('button', 'treasure-close', 'Pick it up');
      close.type = 'button';
      close.addEventListener('click', onDismiss, { signal });
      tooltip.append(close);
      tooltip.addEventListener('pointerdown', (event) => event.stopPropagation(), { signal });
      document.addEventListener('keydown', ({ key }) => key === 'Escape' && onDismiss(), { signal });
      stageOf(section).append(tooltip);
      shown = { tooltip, listening };
    },
    hide,
  };
}
