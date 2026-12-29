import type { Random } from '../geometry/random.ts';
import type { Quat, Vec3 } from '../geometry/vector.ts';
import { add, chain, cross, mix, normalize, rotate, scale, subtract } from '../geometry/vector-math.ts';
import { blend, hex } from './color.ts';
import { compose, looseDust, type Painter } from './composition.ts';
import { type Ink, inkOf, pointInTriangle, type Triangle, weightedPicker } from './sampling.ts';
import type { Bitmap, Shape } from './shape.ts';

const EMBER = hex('#ea4526');
const HOT = hex('#ffc49a');
const TEAL = hex('#1a9e81');
const GLINT = hex('#9ff5dc');

const RADIUS = 1.14;
const GOLDEN = (1 + Math.sqrt(5)) / 2;

const VERTICES = (
  [
    [0, 1, GOLDEN],
    [1, GOLDEN, 0],
    [GOLDEN, 0, 1],
    [0, 1, -GOLDEN],
    [1, -GOLDEN, 0],
    [-GOLDEN, 0, 1],
    [0, -1, GOLDEN],
    [-1, GOLDEN, 0],
    [GOLDEN, 0, -1],
    [0, -1, -GOLDEN],
    [-1, -GOLDEN, 0],
    [-GOLDEN, 0, -1],
  ] satisfies Vec3[]
).map((vertex) => scale(normalize(vertex), RADIUS));

/** Faces 1 to 20, numbered as on a real die. Each starts at the vertex above its digits and runs counterclockwise. */
const FACES = [
  [9, 10, 11],
  [1, 2, 8],
  [5, 10, 6],
  [1, 3, 7],
  [3, 8, 9],
  [0, 7, 5],
  [4, 10, 9],
  [0, 6, 2],
  [5, 7, 11],
  [2, 6, 4],
  [3, 11, 7],
  [2, 4, 8],
  [3, 9, 11],
  [0, 1, 7],
  [4, 9, 8],
  [0, 5, 6],
  [4, 6, 10],
  [1, 8, 3],
  [5, 11, 10],
  [0, 2, 1],
] as const;

interface Face {
  readonly corners: Triangle;
  readonly center: Vec3;
  readonly normal: Vec3;
  readonly up: Vec3;
  readonly right: Vec3;
}

const faces: readonly Face[] = FACES.map(([top, left, right]) => {
  const corners: Triangle = [VERTICES[top] as Vec3, VERTICES[left] as Vec3, VERTICES[right] as Vec3];
  const center = scale(add(add(corners[0], corners[1]), corners[2]), 1 / 3);
  const normal = normalize(center);
  const up = normalize(subtract(corners[0], center));
  return { corners, center, normal, up, right: cross(up, normal) };
});

/** Index 0 is face 1. */
export const faceNormals: readonly Vec3[] = faces.map(({ normal }) => normal);

const faceAt = (index: number) => faces[Math.min(index, faces.length - 1)] as Face;

/** Turns a face, from 1 to 20, to the viewer with its digits upright. */
export function restingRotation(face: number): Quat {
  const { normal, up } = faceAt(face - 1);
  const [x, y, z] = normal;
  const towardsViewer: Quat = z < -0.9999 ? [1, 0, 0, 0] : [y, -x, 0, 1 + z];
  const size = Math.hypot(...towardsViewer);
  const facing: Quat = [
    towardsViewer[0] / size,
    towardsViewer[1] / size,
    towardsViewer[2] / size,
    towardsViewer[3] / size,
  ];
  const [leaningX, leaningY] = rotate(facing, up);
  const lean = Math.atan2(leaningX, leaningY) / 2;
  return chain(facing, [0, 0, Math.sin(lean), Math.cos(lean)]);
}

const frame: Painter = (draw, random) => {
  const place = draw * faces.length * 3;
  const side = Math.floor(place) % 3;
  const index = Math.floor(place / 3);
  const { corners, center } = faceAt(index);
  const along = place % 1;
  const bevel = random() ** 3;
  const rim = mix(corners[side] as Vec3, corners[(side + 1) % 3] as Vec3, along);
  const nearCorner = Math.abs(2 * along - 1) ** 6;
  return {
    at: mix(rim, center, 0.012 + 0.075 * bevel),
    color: blend(TEAL, GLINT, 0.55 * nearCorner + 0.3 * (1 - bevel) * random()),
    brightness: (0.5 + 0.1 * nearCorner) * (1 - 0.7 * bevel),
    size: 0.8 + 0.6 * nearCorner,
    group: index,
  };
};

const glass: Painter = (draw, random) => {
  const index = Math.floor(draw * faces.length);
  const { corners, center } = faceAt(index);
  const at = pointInTriangle(corners, random);
  const outward = Math.hypot(...subtract(at, center)) / RADIUS;
  return {
    at,
    color: blend(TEAL, EMBER, 0.15 * random()),
    brightness: 0.14 + 0.9 * outward ** 2,
    size: 0.6 + 0.4 * random(),
    group: index,
  };
};

const heart: Painter = (draw, random) => {
  const index = Math.floor(draw * faces.length);
  const depth = 0.12 + 0.3 * random();
  return {
    at: scale(pointInTriangle(faceAt(index).corners, random), depth),
    color: blend(HOT, EMBER, Math.min(1, depth * 4)),
    brightness: 0.14 * (1 - depth * 2),
    size: 0.8 + 0.6 * random(),
    group: index,
  };
};

const DIGIT_HEIGHT = 0.36;
const DIGIT_WIDTH = 0.44;

function digitsOn(digits: readonly Bitmap[]): Painter | null {
  const engravings = faces.flatMap((face, index) => {
    const digit = digits[index];
    const ink = digit ? inkOf(digit) : null;
    if (!ink) return [];
    const height = Math.min(DIGIT_HEIGHT, DIGIT_WIDTH / ink.aspect);
    return [{ face, index, ink, pixel: height / (ink.bottom - ink.top) }];
  });
  if (engravings.length === 0) return null;

  const pick = weightedPicker(engravings.map(({ ink, pixel }) => ink.pixels * pixel ** 2));
  return (draw, random) => {
    const { index, fraction } = pick(draw);
    const {
      face,
      index: group,
      ink,
      pixel,
    } = engravings[index] as { face: Face; index: number; ink: Ink; pixel: number };
    const [column, row] = ink.point(fraction, random);
    const across = (column - (ink.left + ink.right) / 2) * pixel;
    const upward = ((ink.top + ink.bottom) / 2 - row) * pixel;
    const inside = add(scale(face.right, across), scale(face.up, upward));
    return {
      at: add(add(face.center, inside), scale(face.normal, -0.012 * random())),
      color: blend(EMBER, HOT, 0.45 * random()),
      brightness: 0.5 + 0.25 * random(),
      size: 0.85 + 0.25 * random(),
      group,
    };
  };
}

/** `digits` holds the drawings of 1 to 20. Without them the faces stay blank. */
export function dieShape(count: number, random: Random, digits: readonly Bitmap[]): Shape {
  return compose(
    count,
    random,
    [
      { share: 0.38, paint: frame },
      { share: 0.34, paint: digitsOn(digits) ?? glass },
      { share: 0.22, paint: glass },
      { share: 0.06, paint: heart },
    ],
    looseDust([1.45, 1.45, 1.45], [EMBER, TEAL, TEAL, HOT]),
  );
}
