const LOWEST_NOTE = 196;
const PENTATONIC = [0, 2, 4, 7, 9];
const OCTAVES = 3;
const HIGHEST_STEP = OCTAVES * PENTATONIC.length;

/** The note, in hertz, of a tap that follows another. Once a second is the lowest, and twice the pace an octave higher. */
export function pitchAfter(secondsSinceLast: number): number {
  const octavesUp = Math.log2(1 / secondsSinceLast);
  const step = Math.min(HIGHEST_STEP, Math.max(0, Math.round(octavesUp * PENTATONIC.length)));
  const semitones = 12 * Math.floor(step / PENTATONIC.length) + PENTATONIC[step % PENTATONIC.length]!;
  return LOWEST_NOTE * 2 ** (semitones / 12);
}
