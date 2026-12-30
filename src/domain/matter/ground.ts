import type { Random } from '../geometry/random.ts';
import type { Vec3 } from '../geometry/vector.ts';
import { blend, type Color, hex } from './color.ts';
import { compose, looseDust, type Painter } from './composition.ts';
import { bell } from './sampling.ts';
import type { Shape } from './shape.ts';

const STONE = hex('#8791b8');
const MOSS = hex('#5b8a8e');
const TORCH = hex('#ffb673');
const GOLD = hex('#e8b64c');
const PURPLE = hex('#a873ff');
const BLUE = hex('#6f9dff');

const HALF_SIDE = 1.45;
const TILES = 9;

interface Glint {
  readonly x: number;
  readonly z: number;
  readonly color: Color;
}

const GLINTS: readonly Glint[] = [
  { x: -0.98, z: 0.62, color: GOLD },
  { x: -0.4, z: 0.95, color: GOLD },
  { x: 0.24, z: 0.68, color: GOLD },
  { x: 0.82, z: 0.9, color: GOLD },
  { x: -0.62, z: -0.1, color: PURPLE },
  { x: 0.2, z: -0.18, color: PURPLE },
  { x: 0.74, z: -0.62, color: BLUE },
  { x: 1.02, z: 0.28, color: BLUE },
];

const heightAt = (x: number, z: number) =>
  -0.55 - 0.27 * z + 0.02 * Math.sin(x * 3.1 + z * 1.7) + 0.014 * Math.sin(x * 7.3 - z * 5.1);

interface Paving {
  stoneAt(x: number, z: number): { readonly stone: number; readonly toCrack: number };
  lift(stone: number): number;
}

/** Irregular flagstones: every point belongs to the closest of a set of scattered centers. */
function pave(random: Random): Paving {
  const side = TILES + 2;
  const centers = Array.from({ length: side * side }, (_, tile) => [
    (tile % side) - 1 + 0.5 + (random() - 0.5) * 0.75,
    Math.floor(tile / side) - 1 + 0.5 + (random() - 0.5) * 0.75,
  ]);
  const lifts = centers.map(() => random());
  return {
    stoneAt(x, z) {
      const column = ((x / HALF_SIDE + 1) / 2) * TILES;
      const row = ((z / HALF_SIDE + 1) / 2) * TILES;
      let stone = 0;
      let [closest, second] = [Infinity, Infinity];
      for (let r = Math.floor(row) - 1; r <= Math.floor(row) + 1; r++) {
        for (let c = Math.floor(column) - 1; c <= Math.floor(column) + 1; c++) {
          const tile = (r + 1) * side + c + 1;
          const [cx = Infinity, cz = Infinity] = centers[tile] ?? [];
          const away = Math.hypot(cx - column, cz - row);
          if (away < closest) {
            second = closest;
            closest = away;
            stone = tile;
          } else if (away < second) second = away;
        }
      }
      return { stone, toCrack: second - closest };
    },
    lift: (stone) => lifts[stone] ?? 0,
  };
}

function lightAt(x: number, z: number): { color: Color; strength: number } {
  let strength = 0;
  let color: Color = TORCH;
  for (const glint of GLINTS) {
    const reach = Math.exp(-((x - glint.x) ** 2 + (z - glint.z) ** 2) / 0.03);
    if (reach > strength) {
      strength = reach;
      color = glint.color;
    }
  }
  return { color, strength };
}

function floor(random: Random): Painter {
  const paving = pave(random);
  return (draw, roll) => {
    const x = (roll() * 2 - 1) * HALF_SIDE;
    const z = (draw * 2 - 1) * HALF_SIDE;
    const { stone, toCrack } = paving.stoneAt(x, z);
    const lift = paving.lift(stone);
    const isRim = toCrack > 0.05 && toCrack < 0.16;
    const isCrack = toCrack <= 0.05;
    const light = lightAt(x, z);
    const fade = Math.max(0, 1 - (Math.hypot(x, z * 0.85) / HALF_SIDE) ** 3);
    const texture = isCrack ? 0.03 : isRim ? 0.75 : 0.2 + 0.16 * lift + 0.3 * roll() ** 5;
    return {
      at: [x, heightAt(x, z) + (isCrack ? -0.03 : lift * 0.025), z],
      color: blend(blend(STONE, MOSS, lift), light.color, Math.min(1, light.strength * 1.1)),
      brightness: texture * (0.12 + 0.88 * fade) + light.strength * 0.3,
      size: isRim ? 0.9 : 0.7,
    };
  };
}

const GLINT_GROUP = 1;

/** A sparkle with four rays, a hot core, and a thin column of rising light. */
const glints: Painter = (draw, random) => {
  const place = draw * GLINTS.length;
  const index = Math.min(Math.floor(place), GLINTS.length - 1);
  const { x, z, color } = GLINTS[index] as Glint;
  const kind = random();
  const ground = heightAt(x, z) + 0.05;
  const reach = random() ** 2;
  const from = (at: Vec3, whiteness: number, brightness: number, size: number) => ({
    at: [x + at[0], ground + at[1], z + at[2]] as const,
    color: blend(color, [1, 1, 1], whiteness),
    brightness,
    size,
    group: GLINT_GROUP + index,
  });
  if (kind < 0.12)
    return from([bell(random) * 0.018, bell(random) * 0.018, bell(random) * 0.018], 0.6, 0.6, 2);
  if (kind < 0.55) {
    const ray = reach * 0.1 * (random() < 0.5 ? 1 : -1);
    const thin = bell(random) * 0.004 * (1 - reach);
    return from(
      random() < 0.5 ? [ray, thin, 0] : [thin, ray * 1.5, 0],
      0.3 * (1 - reach),
      0.7 * (1 - reach) + 0.1,
      0.9,
    );
  }
  return from(
    [bell(random) * 0.012, reach * 0.55, bell(random) * 0.012],
    0.1,
    0.45 * (1 - reach) ** 2 + 0.03,
    0.8,
  );
};

/** A floor that runs from the viewer's feet to the horizon. Its glints are groups 1 to 8. */
export function groundShape(count: number, random: Random): Shape {
  return compose(
    count,
    random,
    [
      { share: 0.93, paint: floor(random) },
      { share: 0.07, paint: glints },
    ],
    (draw, roll) => {
      const mote = looseDust([1.49, 0.35, 1.45], [TORCH, STONE, GOLD])(draw, roll);
      return { ...mote, at: [mote.at[0], mote.at[1] - 0.4, mote.at[2]] };
    },
  );
}
