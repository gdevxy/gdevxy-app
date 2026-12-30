import { partOf, turnAround } from '../geometry/rotation.ts';
import { chain } from '../geometry/vector-math.ts';
import { ORIGIN, type Quat, type Vec3 } from '../geometry/vector.ts';
import { restingRotation } from '../matter/die.ts';

export interface Throw {
  /** The rotation of the die as it is picked up. */
  readonly from: Quat;
  /** The face it lands on, from 1 to 20. */
  readonly result: number;
  /** The axis it tumbles around. */
  readonly axis: Vec3;
}

export interface Pose {
  readonly rotation: Quat;
  readonly offset: Vec3;
}

export const THROW_SECONDS = 1.6;
export const LANDING_SECONDS = 0.62;

const BOUNCE_END = 0.95;
export interface Knock {
  /** Counted from the moment the die is thrown. */
  readonly seconds: number;
  /** 1 is the hardest. */
  readonly force: number;
}

/** When the die meets the table: it lands, bounces, tumbles over a few edges ever slower, and lies down. */
export const KNOCKS: readonly Knock[] = [
  { seconds: LANDING_SECONDS, force: 0.8 },
  { seconds: LANDING_SECONDS + 0.045, force: 0.22 },
  { seconds: BOUNCE_END, force: 0.5 },
  { seconds: BOUNCE_END + 0.05, force: 0.24 },
  { seconds: BOUNCE_END + 0.135, force: 0.33 },
  { seconds: BOUNCE_END + 0.24, force: 0.2 },
  { seconds: BOUNCE_END + 0.275, force: 0.1 },
  { seconds: BOUNCE_END + 0.4, force: 0.13 },
  { seconds: BOUNCE_END + 0.52, force: 0.06 },
];

const HOP = 0.36;
const BOUNCE = 0.08;
const TOWARDS_VIEWER = 0.5;

const TURNS = 3;
const TURNS_AT_LANDING = 0.8;
const TURNS_AT_BOUNCE_END = 0.25;
const ROCKING = 10;
const HEAVINESS = 8;
const STILL_AFTER = 0.45;

const share = (value: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));
const between = (from: number, to: number, amount: number) => from + (to - from) * amount;
const smooth = (amount: number) => amount * amount * (3 - 2 * amount);
const arc = (amount: number) => 4 * amount * (1 - amount);

/** Spins freely in the air, loses speed at each impact, then rocks onto the face. */
function turnsLeft(seconds: number): number {
  if (seconds < LANDING_SECONDS) return between(TURNS, TURNS_AT_LANDING, seconds / LANDING_SECONDS);
  if (seconds < BOUNCE_END) {
    return between(TURNS_AT_LANDING, TURNS_AT_BOUNCE_END, share(seconds, LANDING_SECONDS, BOUNCE_END));
  }
  const rocking = seconds - BOUNCE_END;
  const calming = 1 - smooth(share(rocking, STILL_AFTER, THROW_SECONDS - BOUNCE_END));
  return TURNS_AT_BOUNCE_END * Math.exp(-HEAVINESS * rocking) * Math.cos(ROCKING * rocking) * calming;
}

function offsetAt(seconds: number): Vec3 {
  const hop = arc(share(seconds, 0, LANDING_SECONDS));
  const bounce = arc(share(seconds, LANDING_SECONDS, BOUNCE_END));
  const height = HOP * hop + BOUNCE * bounce;
  return [0, height, (TOWARDS_VIEWER / HOP) * height];
}

const inverse = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w];

/** Where the die is, `seconds` after it was thrown. From `THROW_SECONDS` on it lies still. */
export function poseAt({ from, result, axis }: Throw, seconds: number): Pose {
  const rest = restingRotation(result);
  if (seconds >= THROW_SECONDS) return { rotation: rest, offset: ORIGIN };
  const awayFromRest = chain(inverse(rest), from);
  const aligned = smooth(share(seconds, 0, BOUNCE_END));
  const turning = chain(
    partOf(awayFromRest, 1 - aligned),
    turnAround(axis, turnsLeft(seconds) * Math.PI * 2),
  );
  return { rotation: chain(rest, turning), offset: offsetAt(seconds) };
}
