/** Things that happen one after another while a world is updated. */
export interface Cues {
  readonly waiting: boolean;
  after(seconds: number, act: () => void): void;
  advance(seconds: number): void;
  clear(): void;
}

export function createCues(): Cues {
  let cues: { left: number; act: () => void }[] = [];
  return {
    get waiting() {
      return cues.length > 0;
    },
    after(seconds, act) {
      cues.push({ left: seconds, act });
    },
    advance(seconds) {
      const due = cues.filter(({ left }) => left <= seconds);
      cues = cues.flatMap(({ left, act }) => (left <= seconds ? [] : [{ left: left - seconds, act }]));
      for (const { act } of due) act();
    },
    clear() {
      cues = [];
    },
  };
}
