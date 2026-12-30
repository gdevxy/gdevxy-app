import type { Random } from '../geometry/random.ts';
import type { Vec3 } from '../geometry/vector.ts';
import { blend, hex } from './color.ts';
import { compose, looseDust, type Painter } from './composition.ts';
import { bell } from './sampling.ts';
import type { Shape } from './shape.ts';

const STEEL = hex('#8fb4d8');
const DEEP = hex('#1d4f86');
const ICE = hex('#e4f3ff');
const SKY = hex('#5cc8ff');
const LIVE = hex('#ff5a4d');

const LEAN = 0.62;
const HEAD: Vec3 = [-0.08, 0.02, 0];
const HEAD_RADIUS = 0.42;
const BODY_START = -0.4;
const BODY_END = -1.55;

export const WAVE_COUNT = 12;

/** The group of a wave, counted from the microphone outwards. */
export const waveGroup = (wave: number) => wave + 1;

/** From the upright microphone, with its head at the origin, to the stage. */
const lean = ([x, y, z]: Vec3): Vec3 => [
  HEAD[0] + x * Math.cos(LEAN) + y * Math.sin(LEAN),
  HEAD[1] - x * Math.sin(LEAN) + y * Math.cos(LEAN),
  z,
];

const WIRES = 26;

/** Wires that wind around the ball in both directions. */
const grille: Painter = (draw, random) => {
  const place = draw * WIRES * 2;
  const wire = Math.floor(place);
  const height = (place % 1) * 2 - 1;
  const slant = wire % 2 === 0 ? 1 : -1;
  const angle = (Math.floor(wire / 2) / WIRES) * Math.PI * 2 + slant * height * 1.5;
  const polar = Math.acos(height);
  const radius = HEAD_RADIUS * (1 + bell(random) * 0.008);
  const at: Vec3 = [
    radius * Math.sin(polar) * Math.cos(angle),
    radius * height * 1.08,
    radius * Math.sin(polar) * Math.sin(angle),
  ];
  const front = at[2] / HEAD_RADIUS;
  const lit = Math.max(0, (-at[0] * 0.5 + at[1] * 0.6 + at[2] * 0.6) / HEAD_RADIUS);
  return {
    at: lean(at),
    color: blend(STEEL, ICE, lit),
    brightness: front < 0 ? 0.1 : 0.3 + 0.6 * lit,
    size: 0.75,
  };
};

const ring =
  (height: number, radius: number): Painter =>
  (draw, random) => {
    const angle = draw * Math.PI * 2;
    const at: Vec3 = [radius * Math.cos(angle), height + bell(random) * 0.035, radius * Math.sin(angle)];
    return {
      at: lean(at),
      color: blend(SKY, ICE, Math.max(0, -Math.cos(angle)) * 0.7),
      brightness: at[2] < 0 ? 0.12 : 0.75,
      size: 0.9,
    };
  };

const body: Painter = (draw, random) => {
  const angle = random() * Math.PI * 2;
  const radius = 0.27 - 0.1 * draw ** 0.8;
  const [x, z] = [Math.cos(angle), Math.sin(angle)];
  const edge = Math.abs(x) ** 5;
  const shine = Math.exp(-((x + 0.45) ** 2) / 0.02);
  return {
    at: lean([radius * x, BODY_START + (BODY_END - BODY_START) * draw, radius * z]),
    color: blend(blend(DEEP, STEEL, edge), ICE, shine * 0.8),
    brightness: z < 0 ? 0.08 : 0.24 + 0.5 * edge + 0.6 * shine,
    size: 0.75,
  };
};

const lamp: Painter = (_, random) => ({
  at: lean([bell(random) * 0.035, -0.66 + bell(random) * 0.035, 0.24]),
  color: LIVE,
  brightness: 0.8,
  size: 1.2,
});

const waves: Painter = (draw, random) => {
  const wave = Math.min(WAVE_COUNT - 1, Math.floor(Math.sqrt(draw) * WAVE_COUNT));
  const share = wave / (WAVE_COUNT - 1);
  const radius = 0.58 + share * 0.84;
  const across = random() * 2 - 1;
  const angle = across * 0.72;
  const ripple = 0.014 * Math.sin(across * 26 + wave);
  return {
    at: lean([
      (radius + ripple) * Math.sin(angle) + bell(random) * 0.005,
      (radius + ripple) * Math.cos(angle) + bell(random) * 0.005,
      bell(random) * 0.05,
    ]),
    color: blend(ICE, SKY, share),
    brightness: (0.75 - 0.5 * share) * (1 - across ** 4),
    size: 0.8,
    group: waveGroup(wave),
  };
};

/** A microphone that leans towards the words beside it, and the sound that leaves it. */
export function microphoneShape(count: number, random: Random): Shape {
  return compose(
    count,
    random,
    [
      { share: 0.3, paint: grille },
      { share: 0.06, paint: ring(-0.36, 0.3) },
      { share: 0.03, paint: ring(0, HEAD_RADIUS * 1.02) },
      { share: 0.34, paint: body },
      { share: 0.01, paint: lamp },
      { share: 0.26, paint: waves },
    ],
    looseDust([1.45, 1.3, 0.9], [SKY, STEEL, ICE]),
  );
}
