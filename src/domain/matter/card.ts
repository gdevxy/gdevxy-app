import type { Random } from '../geometry/random.ts';
import { turnAround } from '../geometry/rotation.ts';
import { chain } from '../geometry/vector-math.ts';
import type { Vec3 } from '../geometry/vector.ts';
import { blend, gradient, hex } from './color.ts';
import { compose, looseDust, type Painter } from './composition.ts';
import { bell, inkOf } from './sampling.ts';
import type { Bitmap, Shape } from './shape.ts';

/** The pose in which the card wakes up, and where it hangs. */
export const CARD_REST = chain(
  chain(turnAround([0, 1, 0], -0.42), turnAround([1, 0, 0], 0.2)),
  turnAround([0, 0, 1], 0.09),
);
export const CARD_PLACE: Vec3 = [-0.08, 0.19, 0];

const HALF_WIDTH = 1.22;
const HALF_HEIGHT = (HALF_WIDTH * 55) / 85;
const HALF_DEPTH = 0.022;
const CORNER = 0.085;

const IVORY = hex('#fff1dc');
const CANDLE = hex('#ffc98a');
const FOIL = ['#6e3ceb', '#de3b78', '#ea4526', '#e8b64c', '#1a9e81', '#6e3ceb'].map(hex);
const INK_BLUE = hex('#5a5f9e');

/** Walks around the rounded rectangle, from 0 to 1. */
export function cardOutline(progress: number): readonly [x: number, y: number] {
  const width = 2 * (HALF_WIDTH - CORNER);
  const height = 2 * (HALF_HEIGHT - CORNER);
  const arc = (Math.PI / 2) * CORNER;
  const half = width + height + 2 * arc;
  const walked = progress * 2 * half;
  const side = walked < half ? 1 : -1;
  let rest = walked % half;

  const along = (x: number, y: number) => [x * side, y * side] as const;
  if (rest < width) return along(-width / 2 + rest, HALF_HEIGHT);
  rest -= width;
  if (rest < arc) {
    const angle = Math.PI / 2 - rest / CORNER;
    return along(width / 2 + Math.cos(angle) * CORNER, height / 2 + Math.sin(angle) * CORNER);
  }
  rest -= arc;
  if (rest < height) return along(HALF_WIDTH, height / 2 - rest);
  const angle = -(rest - height) / CORNER;
  return along(width / 2 + Math.cos(angle) * CORNER, -height / 2 + Math.sin(angle) * CORNER);
}

const foil = (x: number, y: number) => gradient(FOIL, 0.5 + x * 0.34 + y * 0.2);

export const edgeColor = (x: number, y: number) => blend(foil(x, y), IVORY, 0.12);

const edge: Painter = (draw, random) => {
  const [x, y] = cardOutline(draw);
  const rim = random();
  const depth = rim < 0.6 ? HALF_DEPTH : rim < 0.8 ? -HALF_DEPTH : (random() * 2 - 1) * HALF_DEPTH;
  const inset = 1 - 0.006 * random();
  return {
    at: [x * inset, y * inset, depth],
    color: edgeColor(x, y),
    brightness: rim < 0.6 ? 0.36 : 0.2,
    size: 0.9 + 0.4 * random(),
  };
};

const WAVES = 30;

/** Fine interlaced lines, as on a banknote. They fade towards the left, where names are printed. */
export const guilloche: Painter = (draw, random) => {
  const line = Math.floor(draw * WAVES * 2);
  const along = draw * WAVES * 2 - line;
  const x = (along * 2 - 1) * HALF_WIDTH * 0.965;
  const step = (line % WAVES) / (WAVES - 1);
  const mirrored = line < WAVES ? 1 : -1;
  const swell = 0.5 + 0.38 * Math.sin(along * 4.2 + 0.6);
  const y =
    mirrored *
    HALF_HEIGHT *
    0.93 *
    (Math.sin(along * 7.5 + step * 2.4) * swell * 0.5 + (step - 0.5) * (0.55 + 0.6 * along));
  return {
    at: [x, y, HALF_DEPTH + bell(random) * 0.002],
    color: blend(foil(x, y), INK_BLUE, 0.3),
    brightness: 0.05 + 0.6 * along ** 2,
    size: 0.55 + 0.2 * random(),
  };
};

export const stock: Painter = (_, random) => {
  const x = (random() * 2 - 1) * (HALF_WIDTH - 0.02);
  const y = (random() * 2 - 1) * (HALF_HEIGHT - 0.02);
  return {
    at: [x, y, random() < 0.5 ? HALF_DEPTH : -HALF_DEPTH],
    color: blend(INK_BLUE, foil(x, y), 0.3),
    brightness: 0.16 + 0.4 * random() ** 4,
    size: 0.6 + 0.4 * random(),
  };
};

/** From the pixels of the printed picture to the front of the card. */
export function onCard(column: number, row: number, face: Pick<Bitmap, 'width' | 'height'>): Vec3 {
  const scale = Math.min((2 * HALF_WIDTH) / face.width, (2 * HALF_HEIGHT) / face.height);
  return [(column - face.width / 2) * scale, (face.height / 2 - row) * scale, HALF_DEPTH + 0.012];
}

function print(face: Bitmap): Painter | null {
  const ink = inkOf(face);
  if (!ink) return null;
  return (draw, random) => {
    const [column, row] = ink.point(draw, random);
    const [x, y, z] = onCard(column, row, face);
    return {
      at: [x, y, z + bell(random) * 0.004],
      color: blend(IVORY, CANDLE, random() ** 2),
      brightness: 0.2 + 0.16 * random(),
      size: 0.75 + 0.25 * random(),
    };
  };
}

export const cardDust = looseDust([1.49, 1.2, 0.8], [...FOIL, IVORY]);

/** The card held upright, facing the viewer. `face` covers the whole front. */
export function cardShape(count: number, random: Random, face: Bitmap): Shape {
  const printed = print(face);
  return compose(
    count,
    random,
    [
      { share: 0.36, paint: printed ?? stock },
      { share: 0.17, paint: edge },
      { share: 0.29, paint: guilloche },
      { share: 0.18, paint: stock },
    ],
    cardDust,
  );
}
