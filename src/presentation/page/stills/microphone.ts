import { seededRandom } from '../../../domain/geometry/random.ts';
import { microphoneShape } from '../../../domain/matter/microphone.ts';
import { dots, still, type Point } from './drawing.ts';

const [SCALE, LEFT, TOP] = [290, 500, 400];
const LAMP = '#ff5a4d';
const SHADES = [
  { above: 0.5, color: '#e4f3ff', size: 3.4 },
  { above: 0.26, color: '#8fcdf5', size: 3.2 },
  { above: 0.1, color: '#4a8cc4', size: 3 },
  { above: 0, color: '#28598c', size: 2.8 },
];

/** The live shape with few enough particles for a drawing, in a handful of inks. */
export function microphoneStill() {
  const { positions, colors } = microphoneShape(6000, seededRandom(12));
  const lamp: Point[] = [];
  const shaded = SHADES.map(({ above, color, size }) => ({ above, color, size, points: [] as Point[] }));
  for (let i = 0; i < positions.length; i += 4) {
    const point: Point = [LEFT + positions[i]! * SCALE, TOP - positions[i + 1]! * SCALE];
    const [red, blue] = [colors[i]!, colors[i + 2]!];
    if (red > blue) lamp.push(point);
    else shaded.find(({ above }) => blue >= above)?.points.push(point);
  }
  return still(1000, 800, [
    ...shaded.toReversed().map(({ points, color, size }) => dots(points, { color, size })),
    dots(lamp, { color: LAMP, size: 4 }),
  ]);
}
