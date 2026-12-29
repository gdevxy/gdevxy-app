import { seededRandom } from '../../../domain/geometry/random.ts';
import { dots, spread, still, times, type Point } from './drawing.ts';

const [WIDTH, HEIGHT, HORIZON] = [1600, 700, 230];
const HEAPS = [
  { x: -0.62, depth: 0.42, colors: ['#6e3ceb', '#ff7eb0'] },
  { x: -0.2, depth: 0.62, colors: ['#ea4526', '#1a9e81'] },
  { x: 0.24, depth: 0.4, colors: ['#d97757', '#f0c4b2'] },
  { x: 0.66, depth: 0.6, colors: ['#8a4bff', '#e8b64c'] },
];

const onGround = (x: number, depth: number, height = 0): Point => {
  const closeness = 0.42 + depth * 0.9;
  return [WIDTH / 2 + x * 800 * closeness, HORIZON + depth ** 1.5 * 470 - height * closeness];
};

export function groundStill() {
  const random = seededRandom(77);
  const plain = times(1300, () => onGround((random() * 2 - 1) * 1.7, random())).filter(
    ([x]) => x > 0 && x < WIDTH,
  );
  const heap = ({ x, depth, colors }: (typeof HEAPS)[number]) => {
    const grains = times(620, () => {
      const [aside, away] = [spread(random), spread(random)];
      const height = 150 * Math.max(0, 1 - Math.hypot(aside, away) * 1.7) ** 1.3;
      return onGround(x + aside * 0.36, depth + away * 0.17, height * random() ** 0.35);
    });
    const falling = times(46, () =>
      onGround(x + spread(random) * 0.09, depth, 120 + random() ** 1.5 * 380),
    ).filter(([, y]) => y > 0);
    return [
      dots(
        grains.filter((_, index) => index % 3 !== 0),
        { color: colors[0]!, size: 3 },
      ),
      dots(
        grains.filter((_, index) => index % 3 === 0),
        { color: colors[1]!, size: 3.2 },
      ),
      dots(falling, { color: colors[1]!, size: 2.6, opacity: 0.8 }),
    ];
  };

  return still(
    WIDTH,
    HEIGHT,
    [dots(plain, { color: '#77705f', size: 2.4, opacity: 0.75 }), ...HEAPS.flatMap(heap)],
    'xMidYMax slice',
  );
}
