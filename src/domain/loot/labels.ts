export interface LootEvent {
  readonly type: 'down' | 'up' | 'blur' | 'hidden';
  readonly key?: string;
  readonly alt?: boolean;
  readonly ctrl?: boolean;
  readonly typing?: boolean;
}

/**
 * Whether loot labels show after `event`. `alt` tells whether Alt is held, since some systems give its key another
 * name when Shift is held too. AltGr arrives as `AltGraph` or as Alt with Ctrl.
 */
export function labelsVisible(state: boolean, { type, key, alt, ctrl, typing }: LootEvent): boolean {
  if (type === 'blur' || type === 'hidden' || !alt) return false;
  if (key !== 'Alt') return state;
  if (type === 'up') return false;
  return state || (!ctrl && !typing);
}
