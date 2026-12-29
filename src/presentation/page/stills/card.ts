import { seededRandom } from '../../../domain/geometry/random.ts';
import { dots, mix, project, ramp, spread, still, times, type Camera, type Point } from './drawing.ts';
import { pixelText } from './pixels.ts';

const CAMERA: Camera = { yaw: -0.42, pitch: 0.2, roll: 0.09, scale: 388, center: [470, 330] };
const HALF_WIDTH = 1.15;
const HALF_HEIGHT = 0.68;
const WORLD_COLORS = ['#ff7eb0', '#ea4526', '#1a9e81', '#d97757', '#e8b64c'];

export function cardStill() {
  const random = seededRandom(11);
  const drifting: Point[] = [];

  const drift = (left: number, top: number): Point => {
    const way = random() ** 1.5;
    return [
      left + way * 170 + Math.sin(way * 5) * 60 + spread(random) * (10 + way * 80),
      top + way * 360 + spread(random) * (10 + way * 90),
    ];
  };

  const place = (x: number, y: number, hold: number): Point[] => {
    const wear = ramp(0.52, 1.02, (x / HALF_WIDTH - y / HALF_HEIGHT) / 2) * hold;
    const [left, top] = project([x, y, 0], CAMERA);
    if (random() >= wear) return [[left, top]];
    drifting.push(drift(left, top));
    return [];
  };

  const text = (words: string, left: number, middle: number, cell: number) =>
    pixelText(words).cells.flatMap(([x, y]) => place(left + x * cell, middle + y * cell, 0.7));

  const rim = [-1, 1].flatMap((side) =>
    times(190, (step) => place((step / 95 - 1) * HALF_WIDTH, side * HALF_HEIGHT, 1.1)).concat(
      times(112, (step) => place(side * HALF_WIDTH, (step / 56 - 1) * HALF_HEIGHT, 1.1)),
    ),
  );
  const surface = times(3400, () => {
    const across = random() * 2 - 1;
    const up = random() * 2 - 1;
    const sheen = Math.exp(-(((across + up * 0.5 + 0.55) / 0.32) ** 2));
    return random() < 0.16 + sheen * 0.7 ? place(across * HALF_WIDTH, up * HALF_HEIGHT, 1) : [];
  });
  const thickness = times(95, (step) =>
    project([(step / 85 - 1) * HALF_WIDTH, -HALF_HEIGHT - 0.03, -0.05], CAMERA),
  );
  const name = text('Gabriel Dinant', -0.95, 0.16, 0.0247);
  const handle = text('gdevxy', -0.95, -0.4, 0.0165);

  drifting.push(
    ...times(420, () => drift(...project([mix(0.35, 1.1, random()), mix(-0.66, -0.1, random()), 0], CAMERA))),
  );

  const colored = WORLD_COLORS.map((color, index) =>
    dots(
      drifting.filter((_, order) => order % 9 === index),
      { color, size: 4 },
    ),
  );
  const pale = drifting.filter((_, order) => order % 9 >= WORLD_COLORS.length);

  return still(1000, 800, [
    dots(surface.flat(), { color: '#8f93b8', size: 2.6, opacity: 0.75 }),
    dots(thickness, { color: '#6d7196', size: 2.4 }),
    dots(rim.flat(), { color: '#e9eaf6', size: 3.6 }),
    dots(name, { color: '#ffffff', size: 6 }),
    dots(handle, { color: '#b9bddb', size: 4.4 }),
    dots(pale, { color: '#d9dbef', size: 2.8, opacity: 0.85 }),
    ...colored,
  ]);
}
