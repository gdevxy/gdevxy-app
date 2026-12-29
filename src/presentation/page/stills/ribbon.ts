import { seededRandom } from '../../../domain/geometry/random.ts';
import type { Vec3 } from '../../../domain/geometry/vector.ts';
import { dots, line, project, spread, still, times, type Camera, type Point } from './drawing.ts';

const CAMERA: Camera = { yaw: 0.22, pitch: 0.3, roll: 0.16, scale: 350, center: [490, 350] };
const THREADS = 33;
const WEAVE = 118;
const HALF_LENGTH = 1.45;
const HALF_WIDTH = 0.52;
const GOLD_THREADS = new Set([2, 3, 16, 29, 30]);

const cloth = (along: number, across: number): Vec3 => {
  const twist = 0.95 * Math.sin(along * 2.1 + 0.5);
  return [
    along,
    0.24 * Math.sin(along * 2.3 + 0.2) + across * Math.cos(twist),
    across * Math.sin(twist) + 0.25 * Math.cos(along * 1.9),
  ];
};

const cutAt = (across: number) => 0.52 + across * 0.75;

const across = (thread: number) => (thread / (THREADS - 1) - 0.5) * 2 * HALF_WIDTH;
const along = (step: number) => (step / (WEAVE - 1) - 0.5) * 2 * HALF_LENGTH;

const strand = (thread: number) =>
  times(60, (step) => -HALF_LENGTH + (step / 59) * (cutAt(across(thread)) + HALF_LENGTH)).map((place) =>
    project(cloth(place, across(thread)), CAMERA),
  );

export function ribbonStill() {
  const random = seededRandom(300);

  const purple: Point[] = [];
  const shaded: Point[] = [];
  const gold: Point[] = [];
  const dust: Point[] = [];
  const brightDust: Point[] = [];

  for (const thread of times(THREADS, (index) => index)) {
    const side = across(thread);
    for (const step of times(WEAVE, (index) => index)) {
      const place = along(step);
      const beyond = place - cutAt(side);
      const [x, y] = project(cloth(place, side), CAMERA);
      if (beyond > 0) {
        const fallen = Math.min(1, beyond / 0.95 + random() * 0.35);
        if (random() < 0.3 + fallen * 0.25) continue;
        const drop: Point = [
          x + 34 + spread(random) * 90 * fallen,
          y + 26 + random() ** 1.4 * 400 * fallen + spread(random) * 26 * fallen,
        ];
        (GOLD_THREADS.has(thread) || random() < 0.35 ? brightDust : dust).push(drop);
      } else if (GOLD_THREADS.has(thread)) gold.push([x, y]);
      else ((thread + step) % 2 === 0 ? purple : shaded).push([x, y]);
    }
  }

  const fringe = (gilded: boolean) =>
    times(THREADS, (thread) => thread)
      .filter((thread) => GOLD_THREADS.has(thread) === gilded)
      .flatMap((thread) => {
        const [x, y] = project(cloth(cutAt(across(thread)), across(thread)), CAMERA);
        const [reach, sag] = [12 + random() * 58, 0.1 + random() * 0.9];
        return times(reach / 5, (step): Point => {
          const share = (step * 5) / reach;
          return [x + share * reach, y + share ** 2 * reach * sag];
        });
      });

  return still(1000, 800, [
    ...times(THREADS, (thread) =>
      line(strand(thread), {
        color: GOLD_THREADS.has(thread) ? '#e8b64c' : '#8a4bff',
        size: 1.2,
        opacity: 0.55,
      }),
    ),
    dots(shaded, { color: '#6a35d6', size: 2.8 }),
    dots(purple, { color: '#a779ff', size: 3.4 }),
    dots(gold, { color: '#e8b64c', size: 4 }),
    dots(fringe(false), { color: '#a779ff', size: 2.6 }),
    dots(fringe(true), { color: '#e8b64c', size: 3.2 }),
    dots(dust, { color: '#a779ff', size: 3 }),
    dots(brightDust, { color: '#ffd77a', size: 3.6 }),
  ]);
}
