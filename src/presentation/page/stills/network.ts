import { seededRandom, type Random } from '../../../domain/geometry/random.ts';
import type { Vec3 } from '../../../domain/geometry/vector.ts';
import { distance } from '../../../domain/geometry/vector-math.ts';
import { dots, mix, project, spread, still, times, type Camera, type Point } from './drawing.ts';

const CAMERA: Camera = { yaw: 0.35, pitch: 0.18, roll: 0, scale: 350, center: [500, 400] };
const NODE_COUNT = 24;
const FIRED = 0;

function scatter(random: Random): Vec3[] {
  const nodes: Vec3[] = [[-0.18, 0.12, 0.35]];
  const candidate = (): Vec3 => {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random());
    return [Math.cos(angle) * reach * 1.32, Math.sin(angle) * reach * 1.02, (random() - 0.5) * 1.1];
  };
  const room = (point: Vec3) => Math.min(...nodes.map((node) => distance(node, point)));
  while (nodes.length < NODE_COUNT)
    nodes.push(times(14, candidate).reduce((best, next) => (room(next) > room(best) ? next : best)));
  return nodes;
}

function connect(nodes: readonly Vec3[]): [number, number][] {
  return nodes.flatMap((node, index) =>
    nodes
      .map((other, target) => ({ target, length: distance(node, other) }))
      .filter(({ target }) => target < index)
      .toSorted((a, b) => a.length - b.length)
      .slice(0, 2)
      .map(({ target }): [number, number] => [index, target]),
  );
}

export function networkStill() {
  const random = seededRandom(29);
  const nodes = scatter(random);
  const places = nodes.map((node) => project(node, CAMERA));
  const edges = connect(nodes);
  const reached = new Set(edges.filter((edge) => edge.includes(FIRED)).flat());

  const axon = ([from, to]: [number, number]) => {
    const [a, b] = [places[from]!, places[to]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const bend = spread(random) * length * 0.32;
    return times(length / 6.5, (step): Point => {
      const share = step / (length / 6.5);
      const bow = Math.sin(share * Math.PI) * bend;
      const loose = 1.4 + 7 * Math.abs(share - 0.5) ** 3;
      return [
        mix(a[0], b[0], share) - ((b[1] - a[1]) / length) * bow + spread(random) * loose,
        mix(a[1], b[1], share) + ((b[0] - a[0]) / length) * bow + spread(random) * loose,
      ];
    });
  };

  const soma = (index: number, size: number) => {
    const [x, y] = places[index]!;
    const body = times(size * 2.6, (): Point => {
      const angle = random() * Math.PI * 2;
      const reach = random() ** 0.8 * size;
      return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
    });
    const dendrites = times(7, (arm) => {
      const angle = (arm / 7) * Math.PI * 2 + random();
      const reach = size * (1.5 + random() * 1.6);
      const curl = spread(random) * 0.7;
      return times(9, (step): Point => {
        const out = size * 0.8 + (step / 9) * reach;
        const heading = angle + curl * (step / 9);
        return [x + Math.cos(heading) * out, y + Math.sin(heading) * out];
      });
    });
    return [...body, ...dendrites.flat()];
  };

  const lit = edges.filter((edge) => edge.includes(FIRED)).flatMap(axon);
  const quiet = edges.filter((edge) => !edge.includes(FIRED)).flatMap(axon);
  const others = nodes.map((_, index) => index).filter((index) => index !== FIRED);
  const awake = others.filter((index) => reached.has(index));
  const asleep = others.filter((index) => !reached.has(index));
  const dust = times(170, (): Point => [500 + spread(random) * 490, 400 + spread(random) * 390]);

  return still(1000, 800, [
    dots(dust, { color: '#6e3ceb', size: 2.4, opacity: 0.8 }),
    dots(quiet, { color: '#8a5cf5', size: 2.8, opacity: 0.85 }),
    dots(
      asleep.flatMap((index) => soma(index, 15 + random() * 9)),
      { color: '#a27bff', size: 3.2 },
    ),
    dots(lit, { color: '#ff7eb0', size: 4.2 }),
    dots(
      awake.flatMap((index) => soma(index, 25)),
      { color: '#de3b78', size: 4 },
    ),
    dots(soma(FIRED, 40), { color: '#ff7eb0', size: 4.4 }),
    dots(soma(FIRED, 19), { color: '#fff0f6', size: 4.4 }),
  ]);
}
