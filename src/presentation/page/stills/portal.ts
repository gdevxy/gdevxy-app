import { seededRandom } from '../../../domain/geometry/random.ts';
import { dots, spread, still, times, type Point } from './drawing.ts';

const [CENTER, MIDDLE, HALF_WIDTH, HALF_HEIGHT, FLOOR] = [500, 370, 165, 300, 690];
const SWIRL = 1700;

/** An oval doorway of light over an empty floor. */
export function portalStill() {
  const random = seededRandom(404);
  const ring = (reach: number, thickness: number) => (): Point => {
    const angle = random() * Math.PI * 2;
    const away = reach + spread(random) * thickness;
    return [CENTER + Math.cos(angle) * HALF_WIDTH * away, MIDDLE + Math.sin(angle) * HALF_HEIGHT * away];
  };
  const swirl = times(SWIRL, (index): Point => {
    const progress = index / SWIRL;
    const angle = progress * Math.PI * 7 + spread(random) * 0.22;
    const away = progress ** 0.7 * 0.95 + spread(random) * 0.07;
    return [CENTER + Math.cos(angle) * HALF_WIDTH * away, MIDDLE + Math.sin(angle) * HALF_HEIGHT * away];
  });
  const floor = (count: number, spreadX: number, spreadY: number) =>
    times(count, (): Point => {
      const angle = random() * Math.PI * 2;
      const away = Math.sqrt(random());
      return [CENTER + Math.cos(angle) * away * spreadX, FLOOR + Math.sin(angle) * away * spreadY];
    });

  return still(1000, 800, [
    dots(floor(520, 490, 80), { color: '#77705f', size: 2.6, opacity: 0.7 }),
    dots(floor(420, 230, 32), { color: '#8a6bff', size: 2.8, opacity: 0.75 }),
    dots(swirl, { color: '#7d4dff', size: 3 }),
    dots(times(240, ring(1.12, 0.32)), { color: '#8a6bff', size: 2.6, opacity: 0.8 }),
    dots(times(900, ring(1, 0.07)), { color: '#c3a1ff', size: 3.4 }),
    dots(times(320, ring(1, 0.02)), { color: '#f4ecff', size: 3.6 }),
  ]);
}
