import type { WorldId } from './world-id.ts';

export interface Section {
  readonly id: WorldId;
  readonly top: number;
  readonly height: number;
}

export interface Placement {
  readonly from: WorldId;
  readonly to: WorldId;
  readonly progress: number;
}

const settledIn = (world: WorldId): Placement => ({ from: world, to: world, progress: 0 });

const middleOf = (section: Section) => section.top + section.height / 2;

/** `sections` are in page order. */
export function placementAt(scrollY: number, viewport: number, sections: readonly Section[]): Placement {
  const focus = scrollY + viewport / 2;
  const next = sections.findIndex((section) => middleOf(section) >= focus);
  const below = sections[next];
  if (!below) {
    const last = sections.at(-1);
    if (!last) throw new Error('A page needs at least one section');
    return settledIn(last.id);
  }
  const above = sections[next - 1];
  if (!above || middleOf(below) === focus) return settledIn(below.id);
  const progress = (focus - middleOf(above)) / (middleOf(below) - middleOf(above));
  return { from: above.id, to: below.id, progress };
}

export function currentWorld(placement: Placement): WorldId {
  return placement.progress >= 0.5 ? placement.to : placement.from;
}
