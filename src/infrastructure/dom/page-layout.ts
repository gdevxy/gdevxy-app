import type { Section } from '../../domain/stage/placement.ts';
import type { Area } from '../../domain/stage/spot.ts';
import { WORLD_IDS, type WorldId } from '../../domain/stage/world-id.ts';

export type SectionElements = Readonly<Record<WorldId, HTMLElement>>;

export interface PageLayout {
  readonly sections: readonly Section[];
  /** The stage of each world, measured from the top of the page. */
  readonly stages: Readonly<Record<WorldId, Area>>;
  /** The words that matter passes behind, measured from the top of the page. */
  readonly words: readonly Area[];
}

export const stageOf = (section: HTMLElement) => section.querySelector<HTMLElement>('.stage')!;

export const findSections = (): SectionElements =>
  Object.fromEntries(WORLD_IDS.map((id) => [id, document.getElementById(id)!])) as Record<
    WorldId,
    HTMLElement
  >;

const areaOf = (element: Element): Area => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top: top + scrollY, width, height };
};

/** The smallest area around all the text that can be seen. */
function wordsIn(element: Element): Area {
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, (text) =>
    text.parentElement!.closest('.spoken') || !text.textContent!.trim()
      ? NodeFilter.FILTER_REJECT
      : NodeFilter.FILTER_ACCEPT,
  );
  const range = document.createRange();
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    const line = range.getBoundingClientRect();
    if (line.width === 0) continue;
    left = Math.min(left, line.left);
    top = Math.min(top, line.top);
    right = Math.max(right, line.right);
    bottom = Math.max(bottom, line.bottom);
  }
  return right < left
    ? areaOf(element)
    : { left, top: top + scrollY, width: right - left, height: bottom - top };
}

/** The first and the last world are complete at the ends of the page, where their stages are not in the middle. */
const AT_THE_ENDS: ReadonlySet<WorldId> = new Set(['card', 'drop']);

/** What has to be in the middle of the window for a world to be complete. */
const focusOf = (id: WorldId, section: HTMLElement) => (AT_THE_ENDS.has(id) ? section : stageOf(section));

export function measurePage(elements: SectionElements): PageLayout {
  return {
    sections: WORLD_IDS.map((id) => ({ id, ...areaOf(focusOf(id, elements[id])) })),
    stages: Object.fromEntries(WORLD_IDS.map((id) => [id, areaOf(stageOf(elements[id]))])) as Record<
      WorldId,
      Area
    >,
    words: WORLD_IDS.map((id) => wordsIn(elements[id].querySelector(id === 'drop' ? '.heading' : '.copy')!)),
  };
}
