import type { FallenLoot } from '../../application/ports/fallen-loot.ts';

/** `links` are in the order of the page. The style sheet moves a link while it has `data-landing`. */
export function createFallenLoot(links: readonly HTMLElement[]): FallenLoot {
  for (const link of links) {
    for (const over of ['animationend', 'animationcancel'] as const) {
      link.addEventListener(over, () => delete link.dataset['landing']);
    }
  }
  return {
    count: links.length,
    isReached: (index) => links[index]!.getBoundingClientRect().top < innerHeight,
    land(index) {
      links[index]!.dataset['landing'] = '';
    },
  };
}
