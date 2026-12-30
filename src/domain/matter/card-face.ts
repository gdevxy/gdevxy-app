import type { Person } from '../profile/profile.ts';

/** In the pixels of the picture that is printed on the card. */
export const CARD_FACE = { width: 1020, height: 660, margin: 76 };

export type FaceStyle = 'handle' | 'name' | 'role';

export const FACE_SIZES: Readonly<Record<FaceStyle, number>> = { handle: 66, name: 190, role: 68 };

export interface FaceLine {
  readonly style: FaceStyle;
  readonly text: string;
  readonly baseline: number;
}

const FIRST_NAME = 330;
const LAST_NAME = 490;

export function linesOnCard({ name, handle, role }: Pick<Person, 'name' | 'handle' | 'role'>): FaceLine[] {
  const { height, margin } = CARD_FACE;
  const [first = '', ...others] = name.split(' ');
  const last = others.join(' ');
  return [
    { style: 'handle', text: handle, baseline: margin + 50 },
    { style: 'name', text: first, baseline: FIRST_NAME },
    ...(last ? [{ style: 'name', text: last, baseline: LAST_NAME } as const] : []),
    { style: 'role', text: role, baseline: height - margin + 6 },
  ];
}
