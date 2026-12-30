import { ORIGIN } from '../../domain/geometry/vector.ts';
import { WAVE_COUNT, waveGroup } from '../../domain/matter/microphone.ts';
import type { Sounds } from '../sounds.ts';
import { createSubscriptions } from '../subscriptions.ts';
import { swayAt } from './sway.ts';
import type { WorldFactory } from './world.ts';

const SWAY = 0.22;

const TAPS = [0, 0.38];
const SECONDS_PER_WAVE = 0.09;
const PULSE = 2.4;
const PULSE_TAIL = 0.13;
const LIT_SECONDS = 2.2;

/** The light of a wave, `seconds` after the first tap. Each tap runs outwards from the microphone. */
const pulseAt = (seconds: number, wave: number) =>
  Math.max(
    ...TAPS.map((tap) => {
      const age = seconds - tap - wave * SECONDS_PER_WAVE;
      return age < 0 ? 0 : PULSE * Math.exp(-age / PULSE_TAIL);
    }),
  );

export const talks =
  (sounds: Pick<Sounds, 'effect'>): WorldFactory =>
  ({ swarm, stage, announcer, workshop, reducedMotion, requestFrame }) => {
    const subscriptions = createSubscriptions();
    let clock = 0;
    let sinceTap: number | null = null;

    const light = (glowOf: (wave: number) => number) => {
      for (let wave = 0; wave < WAVE_COUNT; wave++) swarm.setGlow(waveGroup(wave), glowOf(wave));
    };

    const shine = () => {
      const seconds = sinceTap;
      if (seconds === null) light(() => 0);
      else light((wave) => (reducedMotion ? 1 : pulseAt(seconds, wave)));
    };

    const tap = () => {
      sinceTap = 0;
      sounds.effect({ kind: 'taps', at: TAPS });
      announcer.announce('The microphone is on.');
      shine();
      requestFrame();
    };

    return {
      id: 'talks',
      isBusy: () => sinceTap !== null,
      shape: (count) => workshop.microphone(count),
      enter() {
        subscriptions.hold(stage.onPress(tap), stage.onAction(tap));
      },
      leave() {
        subscriptions.end();
        sinceTap = null;
        shine();
      },
      update(seconds) {
        if (!reducedMotion) {
          clock += seconds;
          swarm.setTransform(swayAt(clock, SWAY), ORIGIN);
        }
        if (sinceTap === null) return;
        sinceTap += seconds;
        if (sinceTap >= LIT_SECONDS) sinceTap = null;
        shine();
        requestFrame();
      },
    };
  };
