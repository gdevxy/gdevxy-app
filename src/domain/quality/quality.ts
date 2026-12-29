export interface Quality {
  /** Always the square of a whole number. */
  readonly count: number;
  readonly maxPixelRatio: number;
}

export interface QualityGovernor {
  frame(ms: number): void;
  averageMs(): number;
}

const FULL: Quality = { count: 320 ** 2, maxPixelRatio: 2 };
const LIGHT: Quality = { count: 174 ** 2, maxPixelRatio: 1.5 };
const FEWEST = 100 ** 2;
const NARROW = 800;

const JUDGED_FRAMES = 60;
const SLOW_MS = 40;
const GAP_MS = 250;
const STEP_DOWN = 0.6;

export function initialQuality(device: { coarsePointer: boolean; width: number }): Quality {
  return device.coarsePointer || device.width < NARROW ? LIGHT : FULL;
}

const lower = (quality: Quality): Quality => ({
  ...quality,
  count: Math.max(FEWEST, Math.floor(Math.sqrt(quality.count * STEP_DOWN)) ** 2),
});

export function createQualityGovernor(start: Quality, onChange: (quality: Quality) => void): QualityGovernor {
  const recent = new Float64Array(JUDGED_FRAMES);
  let quality = start;
  let seen = 0;
  let average = 0;

  return {
    frame(ms) {
      if (ms > GAP_MS) {
        seen = 0;
        return;
      }
      recent[seen % JUDGED_FRAMES] = ms;
      seen++;
      const judged = Math.min(seen, JUDGED_FRAMES);
      let total = 0;
      for (let i = 0; i < judged; i++) total += recent[i]!;
      average = total / judged;

      if (judged < JUDGED_FRAMES || average <= SLOW_MS || quality.count <= FEWEST) return;
      quality = lower(quality);
      seen = 0;
      onChange(quality);
    },
    averageMs: () => average,
  };
}
