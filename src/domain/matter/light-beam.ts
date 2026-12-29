import type { Random } from '../geometry/random.ts';
import type { Quat, Vec3 } from '../geometry/vector.ts';
import { rotate } from '../geometry/vector-math.ts';
import { blend, hex } from './color.ts';
import { bell } from './sampling.ts';
import { LOOSE_GROUP, type Shape } from './shape.ts';

const GOLD = hex('#ffb43c');
const PALE = hex('#fff0c2');

const FLOOR = -1.1;
const CROWN = 0.7;
const TOP = 2.5;
const INSIDE_SHARE = 0.12;
const CORE_SHARE = 0.4;
const BORROWED = 0.14;

/** A pillar of gold light that falls on a die resting in `rotation`, made from its loose dust and a few of its grains. */
export function raiseBeam(die: Shape, rotation: Quat, random: Random): Shape {
  const positions = die.positions.slice();
  const colors = die.colors.slice();
  const [x, y, z, w] = rotation;
  const intoDie = (place: Vec3) => rotate([-x, -y, -z, w], place);

  for (let i = 0; i < positions.length; i += 4) {
    if (positions[i + 3] !== LOOSE_GROUP && random() >= BORROWED) continue;
    const core = random() < CORE_SHARE;
    const width = core ? 0.09 : 0.42;
    const [bottom, top] = random() < INSIDE_SHARE ? [FLOOR, CROWN] : [CROWN, TOP];
    const height = bottom + (top - bottom) * random();
    const place = intoDie([bell(random) * width, height, -0.45 + bell(random) * width]);
    const brightness = (core ? 0.75 : 0.32) * (0.55 + 0.45 * random());
    const color = blend(GOLD, PALE, core ? 0.6 * random() : 0);
    positions.set([...place, LOOSE_GROUP], i);
    colors.set([...color.map((channel) => channel * brightness), core ? 1 : 0.8], i);
  }
  return { positions, colors };
}
