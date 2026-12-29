import type { Random } from '../geometry/random.ts';
import type { Vec3 } from '../geometry/vector.ts';
import { add, cross, dot, normalize, scale, subtract } from '../geometry/vector-math.ts';
import { blend, hex } from './color.ts';
import { compose, looseDust, type Painter } from './composition.ts';
import { bell } from './sampling.ts';
import type { Shape } from './shape.ts';

const PURPLE = hex('#8a4bff');
const DEEP = hex('#4a1fb8');
const LILAC = hex('#c9a8ff');
const BRONZE = hex('#d98a2b');
const GOLD = hex('#e8b64c');
const PALE_GOLD = hex('#ffe2a0');

const HALF_LENGTH = 1.34;
const HALF_WIDTH = 0.5;
const WARPS = 104;
const WEFTS = 37;
const LIGHT = normalize([-0.35, 0.55, 0.75]);

/** The ribbon as a surface: `along` and `across` run from -1 to 1. */
function surface(along: number, across: number): Vec3 {
  const twist = 0.85 * Math.sin(along * 2.6 + 0.3);
  const width = HALF_WIDTH * (1 - 0.1 * Math.cos(along * 3));
  const fold = 0.26 * Math.sin(along * 3.6 + 0.4) + 0.055 * Math.sin(along * 9 + across * 1.8);
  return [
    along * HALF_LENGTH + 0.05 * across * Math.sin(along * 2.6),
    0.2 * Math.sin(along * 3.1 - 0.5) + across * width * Math.cos(twist),
    fold + across * width * Math.sin(twist),
  ];
}

function normalAt(along: number, across: number, at: Vec3): Vec3 {
  const forward = subtract(surface(along + 0.01, across), at);
  const sideways = subtract(surface(along, across + 0.01), at);
  return normalize(cross(forward, sideways));
}

const isSelvage = (weft: number) => [1, 2, WEFTS - 3, WEFTS - 2].includes(weft);

/** A row of nested diamonds along the middle of the ribbon. */
function isEmbroidered(warp: number, weft: number): boolean {
  const reach = Math.abs((warp % 26) - 13) + Math.abs(weft - (WEFTS - 1) / 2);
  return reach < 2 || (reach >= 5 && reach < 6.5) || (reach >= 11 && reach < 12.5);
}

function thread(runsAlong: boolean): Painter {
  const threads = runsAlong ? WEFTS : WARPS;
  const crossings = runsAlong ? WARPS : WEFTS;
  return (draw, random) => {
    const place = draw * threads;
    const own = Math.min(Math.floor(place), threads - 1);
    const progress = place - own;
    const crossing = Math.min(Math.floor(progress * crossings), crossings - 1);
    const strand = ((own + 0.5) / threads) * 2 - 1 + (bell(random) * 0.62) / threads;
    const along = runsAlong ? progress * 2 - 1 : strand;
    const across = runsAlong ? strand : progress * 2 - 1;
    const warp = runsAlong ? crossing : own;
    const weft = runsAlong ? own : crossing;

    const isOver = (warp + weft) % 2 === (runsAlong ? 0 : 1);
    const arch = Math.sin(((progress * crossings) % 1) * Math.PI);
    const lift = isOver ? arch : -arch;
    const at = surface(along, across);
    const normal = normalAt(along, across, at);
    const fray = Math.max(0, Math.abs(along) - 0.94) / 0.06;
    const loose: Vec3 = [0, -0.05 * fray * random(), bell(random) * 0.05 * fray];

    const isGold = runsAlong ? isSelvage(weft) || isEmbroidered(warp, weft) : isEmbroidered(warp, weft);
    const facing = Math.abs(dot(normal, LIGHT));
    const sheen = facing ** 6;
    const shade = 0.42 + 0.42 * facing ** 2 + 0.3 * sheen;
    const relief = isOver ? 0.45 + 0.55 * arch : 0.22;
    return {
      at: add(add(at, scale(normal, lift * 0.007)), loose),
      color: isGold
        ? blend(blend(BRONZE, GOLD, facing), PALE_GOLD, sheen)
        : blend(blend(DEEP, PURPLE, Math.min(1, facing * 1.3)), LILAC, sheen * 0.45),
      brightness: shade * relief * (isGold ? 0.95 : 1) * (1 - 0.4 * fray),
      size: isOver ? 0.95 : 0.7,
    };
  };
}

export function clothShape(count: number, random: Random): Shape {
  return compose(
    count,
    random,
    [
      { share: 0.5, paint: thread(true) },
      { share: 0.5, paint: thread(false) },
    ],
    looseDust([1.49, 1.1, 0.9], [PURPLE, LILAC, GOLD]),
  );
}
