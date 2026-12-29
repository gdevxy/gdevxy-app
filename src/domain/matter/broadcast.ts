import type { Signal } from '../community/signal.ts';
import type { NetworkMatter, Place } from './network.ts';
import { LOOSE_GROUP, type Shape } from './shape.ts';

const NEURON_BANDS = 20;
const AXON_BANDS = LOOSE_GROUP - NEURON_BANDS;

const RISE = 0.05;
const COMET = 2.6;
const COMET_TAIL = 0.11;
const FLASH = 1.3;
const FLASH_TAIL = 0.28;
const AWAKE = 0.4;
const AWAKE_AXON = 0.22;
const FADE = 1.4;
const LINGER = 0.5;

/** Seconds after the last person woke until the network is dark again. */
export const AFTERGLOW_SECONDS = LINGER + FADE;

/** The network with its particles grouped by when the signal reaches them, so that light can travel. */
export interface Broadcast {
  readonly shape: Shape;
  /** The glow of every group, `seconds` after the first person fired. */
  glowAt(seconds: number): readonly number[];
}

const rising = (age: number) => Math.min(1, Math.max(0, age / RISE + 1));

const glowOf = (age: number, peak: number, tail: number, awake: number) =>
  rising(age) * (awake + peak * Math.exp(-Math.max(0, age) / tail));

export function broadcast(matter: NetworkMatter, signal: Signal): Broadcast {
  const bandOf = (time: number, bands: number) =>
    signal.seconds === 0 ? 0 : Math.round((time / signal.seconds) * (bands - 1));
  const timeOf = (band: number, bands: number) => (band / (bands - 1)) * signal.seconds;

  const groupOf = (place: Place | null): number => {
    if (!place) return LOOSE_GROUP;
    const time =
      place.kind === 'neuron' ? signal.nodes[place.node]! : signal.alongAxon(place.edge, place.along);
    if (!Number.isFinite(time)) return LOOSE_GROUP;
    return place.kind === 'neuron'
      ? bandOf(time, NEURON_BANDS)
      : NEURON_BANDS + Math.min(AXON_BANDS - 1, bandOf(time, AXON_BANDS));
  };

  const positions = matter.shape.positions.slice();
  for (let particle = 0; particle * 4 < positions.length; particle++) {
    positions[particle * 4 + 3] = groupOf(matter.placeOf(particle));
  }

  return {
    shape: { positions, colors: matter.shape.colors },
    glowAt(seconds) {
      const fading = (seconds - signal.seconds - LINGER) / FADE;
      const left = 1 - Math.min(1, Math.max(0, fading));
      const light = left * left;
      return Array.from({ length: LOOSE_GROUP }, (_, group) => {
        const band = group - NEURON_BANDS;
        return group < NEURON_BANDS
          ? light * glowOf(seconds - timeOf(group, NEURON_BANDS), FLASH, FLASH_TAIL, AWAKE)
          : light * glowOf(seconds - timeOf(band, AXON_BANDS), COMET, COMET_TAIL, AWAKE_AXON);
      });
    },
  };
}
