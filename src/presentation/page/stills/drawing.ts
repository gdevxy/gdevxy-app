import type { Random } from '../../../domain/geometry/random.ts';
import type { Vec3 } from '../../../domain/geometry/vector.ts';
import { html, type Markup } from '../markup.ts';

export type Point = readonly [x: number, y: number];

export interface Ink {
  readonly color: string;
  readonly size: number;
  readonly opacity?: number;
}

export interface Camera {
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly scale: number;
  readonly center: Point;
}

const EYE_DISTANCE = 5;

export const still = (width: number, height: number, drawing: readonly Markup[], fit = 'xMidYMid meet') =>
  html`<svg
    class="still"
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 ${width} ${height}"
    preserveAspectRatio="${fit}"
  >
    ${drawing}
  </svg>`;

export const dots = (points: readonly Point[], ink: Ink) => stroke(dotPath(points), ink);

export const line = (points: readonly Point[], ink: Ink) =>
  stroke(`M${points.map((point) => point.map(Math.round).join(' ')).join('L')}`, ink);

const stroke = (path: string, { color, size, opacity = 1 }: Ink) =>
  html`<path d="${path}" stroke="${color}" stroke-width="${size}" opacity="${opacity}" />`;

const ROW = 16;
const rowOf = ([, y]: Point) => Math.floor(y / ROW);

/** Zero-length lines with round caps, in reading order so that the steps between them stay short. */
function dotPath(points: readonly Point[]) {
  const ordered = points.toSorted((a, b) => rowOf(a) - rowOf(b) || a[0] - b[0]);
  let [left, top] = [0, 0];
  return ordered
    .map((point) => {
      const [x, y] = [Math.round(point[0]), Math.round(point[1])];
      const step = `m${x - left} ${y - top}h0`;
      [left, top] = [x, y];
      return step;
    })
    .join('');
}

export function turn([x, y, z]: Vec3, { yaw, pitch, roll }: Camera): Vec3 {
  const [x1, z1] = [x * Math.cos(yaw) + z * Math.sin(yaw), z * Math.cos(yaw) - x * Math.sin(yaw)];
  const [y2, z2] = [y * Math.cos(pitch) - z1 * Math.sin(pitch), y * Math.sin(pitch) + z1 * Math.cos(pitch)];
  return [x1 * Math.cos(roll) - y2 * Math.sin(roll), x1 * Math.sin(roll) + y2 * Math.cos(roll), z2];
}

export function project(point: Vec3, camera: Camera): Point {
  const [x, y, z] = turn(point, camera);
  const zoom = (camera.scale * EYE_DISTANCE) / (EYE_DISTANCE - z);
  return [camera.center[0] + x * zoom, camera.center[1] - y * zoom];
}

export const times = <T>(count: number, make: (index: number) => T): T[] =>
  Array.from({ length: Math.round(count) }, (_, index) => make(index));

export const mix = (from: number, to: number, share: number) => from + (to - from) * share;

export const ramp = (from: number, to: number, value: number) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));

/** Bell-shaped around 0, within -1 and 1. */
export const spread = (random: Random) => (random() + random() + random()) / 1.5 - 1;
