import { seededRandom } from '../../../domain/geometry/random.ts';
import type { Vec3 } from '../../../domain/geometry/vector.ts';
import {
  add,
  cross,
  distance,
  dot,
  mix,
  normalize,
  scale,
  subtract,
} from '../../../domain/geometry/vector-math.ts';
import { dots, line, project, spread, still, times, turn, type Camera, type Point } from './drawing.ts';
import { pixelText } from './pixels.ts';

type Face = readonly [Vec3, Vec3, Vec3];

const CAMERA: Camera = { yaw: -0.2, pitch: 0.12, roll: 0.1, scale: 325, center: [500, 385] };
const GOLDEN = (1 + Math.sqrt(5)) / 2;

const centerOf = ([a, b, c]: Face): Vec3 => mix(mix(a, b, 0.5), c, 1 / 3);

const near = (a: Vec3, b: Vec3) => Math.abs(distance(a, b) - 2) < 0.01;

function facesTowardsUs(): Face[] {
  const corners = [-1, 1].flatMap((a) =>
    [-GOLDEN, GOLDEN].flatMap((b): Vec3[] => [
      [0, a, b],
      [a, b, 0],
      [b, 0, a],
    ]),
  );
  const faces = corners.flatMap((a, i) =>
    corners.slice(i + 1).flatMap((b, j) =>
      corners
        .slice(i + j + 2)
        .filter((c) => near(a, b) && near(b, c) && near(a, c))
        .map((c): Face => [a, b, c]),
    ),
  );
  const front = faces[0]!;
  const depth = normalize(centerOf(front));
  const up = normalize(subtract(front[0], centerOf(front)));
  const across = cross(up, depth);
  const facing = (corner: Vec3): Vec3 =>
    scale([dot(corner, across), dot(corner, up), dot(corner, depth)], 1 / Math.hypot(1, GOLDEN));
  return faces.map(([a, b, c]) => [facing(a), facing(b), facing(c)]);
}

function digits(face: Face, value: string, towards: Vec3, cell: number): Point[] {
  const center = centerOf(face);
  const outward = normalize(center);
  const up = normalize(subtract(towards, scale(outward, dot(towards, outward))));
  const across = cross(up, outward);
  const { width, cells } = pixelText(value);
  return cells.map(([x, y]) => {
    const [right, high] = [(x - width / 2) * cell, (y - 1) * cell];
    return project(add(center, add(scale(across, right), scale(up, high))), CAMERA);
  });
}

const facing = (face: Face) => turn(normalize(centerOf(face)), CAMERA);

export function dieStill() {
  const random = seededRandom(20);
  const faces = facesTowardsUs();
  const front = faces[0]!;
  const seen = faces.filter((face) => facing(face)[2] > 0.12);
  const beside = faces.filter(
    (face) =>
      face !== front &&
      face.filter((corner) => front.some((own) => distance(own, corner) < 0.01)).length === 2,
  );

  const ember: Point[] = [];
  const teal: Point[] = [];
  for (const face of seen) {
    const [x, y] = facing(face);
    const warmth = Math.max(0, -x * 0.75 + y * 0.65 + 0.25);
    const coolness = Math.max(0, x * 0.8 - y * 0.45 + 0.12);
    const fill = (count: number) =>
      times(count, () => {
        const [a, b] = [Math.sqrt(random()), random()];
        return project(mix(face[0], mix(face[1], face[2], b), a), CAMERA);
      });
    ember.push(...fill(30 + warmth * 260));
    teal.push(...fill(24 + coolness * 270));
  }

  const edges = seen.flatMap(([a, b, c]) => [
    [a, b],
    [b, c],
    [a, c],
  ]) as [Vec3, Vec3][];
  const alongEdges = edges.flatMap(([a, b]) => times(26, (step) => project(mix(a, b, step / 26), CAMERA)));
  const [frontA, frontB, frontC] = front;
  const rim = [
    [frontA, frontB],
    [frontB, frontC],
    [frontC, frontA],
  ].flatMap((pair) => times(56, (step) => project(mix(pair[0]!, pair[1]!, step / 56), CAMERA)));

  const table = times(420, (): Point => {
    const angle = random() * Math.PI * 2;
    const reach = 0.35 + random() ** 1.6 * 0.9;
    return [500 + Math.cos(angle) * reach * 350, 752 + Math.sin(angle) * reach * 38];
  });
  const sparks = times(90, (): Point => [500 + spread(random) * 470, 360 + spread(random) * 350]);

  return still(1000, 800, [
    dots(table, { color: '#1a9e81', size: 2.6, opacity: 0.7 }),
    ...edges.map(([a, b]) =>
      line([project(a, CAMERA), project(b, CAMERA)], { color: '#1a9e81', size: 1, opacity: 0.35 }),
    ),
    dots(teal, { color: '#1a9e81', size: 2.8 }),
    dots(ember, { color: '#ea4526', size: 2.8 }),
    dots(alongEdges, { color: '#ff9a7d', size: 3 }),
    dots(rim, { color: '#ffd9c9', size: 4 }),
    dots(sparks, { color: '#ea4526', size: 3, opacity: 0.8 }),
    dots(
      beside.flatMap((face, index) => digits(face, ['2', '8', '14'][index]!, [0, 1, 0], 0.042)),
      { color: '#ffb59e', size: 5.5 },
    ),
    dots(digits(front, '20', front[0], 0.05), { color: '#fff4ec', size: 11 }),
  ]);
}
