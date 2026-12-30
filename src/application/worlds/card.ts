import { turnAround } from '../../domain/geometry/rotation.ts';
import { chain } from '../../domain/geometry/vector-math.ts';
import { ORIGIN, type Vec3 } from '../../domain/geometry/vector.ts';
import type { Bitmap } from '../../domain/matter/shape.ts';
import { pitchAfter } from '../../domain/sound/pitch.ts';
import type { Sounds } from '../sounds.ts';
import { createSubscriptions } from '../subscriptions.ts';
import type { WorldFactory } from './world.ts';

/** The pose of the drawing that the swarm replaces, so that the card seems to wake up. */
const REST = chain(
  chain(turnAround([0, 1, 0], -0.42), turnAround([1, 0, 0], 0.2)),
  turnAround([0, 0, 1], 0.09),
);
const PLACE: Vec3 = [-0.08, 0.19, 0];

const FARTHEST_TILT = (12 * Math.PI) / 180;
const REACH = 1.2;
const FOLLOWING = 4;
const SWAY = 0.07;

const FLASH_SECONDS = 0.6;
const WHOLE_CARD = 0;

type Tilt = readonly [sideways: number, upwards: number];

const swayAt = (clock: number): Tilt => [SWAY * Math.sin(clock * 0.7), SWAY * 0.7 * Math.sin(clock * 0.47)];

function tiltTowards([x, y]: Vec3): Tilt {
  const distance = Math.hypot(x, y);
  if (distance === 0) return [0, 0];
  const angle = FARTHEST_TILT * Math.min(1, distance / REACH);
  return [(x / distance) * angle, (y / distance) * angle];
}

export interface CardSupplies {
  readonly cardFace: Bitmap;
  readonly sounds: Pick<Sounds, 'bell'>;
  /** A clock that also runs while nothing is drawn. */
  readonly seconds: () => number;
}

export const card =
  ({ cardFace, sounds, seconds: secondsNow }: CardSupplies): WorldFactory =>
  ({ swarm, stage, announcer, random, workshop, reducedMotion, requestFrame }) => {
    const subscriptions = createSubscriptions();
    let pointer: Vec3 | null = null;
    let tilt: Tilt = [0, 0];
    let clock = 0;
    let flash = 0;
    let lastBurst = -Infinity;

    const pose = () => {
      const [sideways, upwards] = tilt;
      const turn = turnAround([-upwards, sideways, 0], Math.hypot(sideways, upwards));
      swarm.setTransform(chain(REST, turn), PLACE);
    };

    const ring = () => {
      const now = secondsNow();
      sounds.bell(pitchAfter(now - lastBurst));
      lastBurst = now;
    };

    const burst = (origin: Vec3) => {
      announcer.announce('The card bursts and comes back together.', 'screen-readers');
      ring();
      if (!reducedMotion) {
        swarm.burst(origin, 1);
        return;
      }
      flash = FLASH_SECONDS;
      swarm.setGlow(WHOLE_CARD, 1);
      requestFrame();
    };

    const fadeFlash = (seconds: number) => {
      if (flash === 0) return;
      flash = Math.max(0, flash - seconds);
      if (flash === 0) swarm.setGlow(WHOLE_CARD, 0);
      requestFrame();
    };

    return {
      id: 'card',
      shape: (count) => workshop.card(count, cardFace),
      enter() {
        pose();
        subscriptions.hold(
          stage.onPress(burst),
          stage.onAction(() => burst([(random() - 0.5) * 1.6, (random() - 0.5) * 0.8, ORIGIN[2]])),
          stage.onMove((point) => {
            pointer = point;
          }),
        );
      },
      leave() {
        subscriptions.end();
        pointer = null;
        flash = 0;
      },
      update(seconds) {
        fadeFlash(seconds);
        if (reducedMotion) return;
        clock += seconds;
        const [sideways, upwards] = pointer ? tiltTowards(pointer) : swayAt(clock);
        const catchUp = 1 - Math.exp(-FOLLOWING * seconds);
        tilt = [tilt[0] + (sideways - tilt[0]) * catchUp, tilt[1] + (upwards - tilt[1]) * catchUp];
        pose();
      },
    };
  };
