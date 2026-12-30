import { seededRandom } from '../../../domain/geometry/random.ts';
import { add, rotate } from '../../../domain/geometry/vector-math.ts';
import type { Vec3 } from '../../../domain/geometry/vector.ts';
import { CARD_FACE, FACE_SIZES, linesOnCard, type FaceLine } from '../../../domain/matter/card-face.ts';
import {
  CARD_PLACE,
  CARD_REST,
  cardDust,
  cardOutline,
  edgeColor,
  guilloche,
  onCard,
  stock,
} from '../../../domain/matter/card.ts';
import { blend, css, type Color } from '../../../domain/matter/color.ts';
import type { Painter } from '../../../domain/matter/composition.ts';
import type { Person } from '../../../domain/profile/profile.ts';
import { seenAt } from '../../../domain/stage/perspective.ts';
import { spotIn, unitOf } from '../../../domain/stage/spot.ts';
import { html } from '../markup.ts';
import { dots, line, still, times, type Point } from './drawing.ts';

/** Has the proportions at which the live card fills a stage, so that both have the same size in every window. */
const PAPER = { width: 1200, height: 1000 };
const SPOT = spotIn({ left: 0, top: 0, ...PAPER }, 'card');
const UNIT = unitOf(SPOT);

const SHADES = 6;
const LIGHT = 2.6;
const FAINTEST = 0.2;
const EDGE_PIECES = 90;

const onPaper = ([x, y]: Vec3): Point => [SPOT.x + x * UNIT, SPOT.y - y * UNIT];
const seen = (point: Vec3): Point => onPaper(seenAt(add(rotate(CARD_REST, point), CARD_PLACE)));

/** The same hue, with its strongest part at `light`. */
const glowing = (color: Color, light: number) => blend([0, 0, 0], color, light / Math.max(...color));
const stepped = (part: number) => Math.round(part * SHADES) / SHADES;

const edge = () =>
  times(EDGE_PIECES, (piece) => {
    const corners = [0, 0.5, 1].map((share) => cardOutline(((piece + share) / EDGE_PIECES) % 1));
    const [x, y] = corners[1]!;
    return line(
      corners.map(([left, top]) => seen([left, top, 0])),
      { color: css(glowing(edgeColor(x, y), 0.92)), size: 6 },
    );
  });

/** Dots of about the same color share one path. */
function matter(count: number, paint: Painter, size: number, place: (point: Vec3) => Point) {
  const random = seededRandom(11);
  const shades = new Map<string, Point[]>();
  for (let i = 0; i < count; i++) {
    const { at, color, brightness } = paint((i + random()) / count, random);
    const light = Math.max(...color) * brightness * LIGHT;
    if (light < FAINTEST) continue;
    const [red, green, blue] = glowing(color, Math.min(1, light));
    const shade = css([stepped(red), stepped(green), stepped(blue)]);
    shades.set(shade, [...(shades.get(shade) ?? []), place(at)]);
  }
  return [...shades].map(([color, points]) => dots(points, { color, size }));
}

const ALONG = 600;
const UP = 100;
const INK_TILE = 120;

const onFace = (column: number, row: number) => seen(onCard(column, row, CARD_FACE));

/** Letters cannot be drawn in perspective, but each line can lean the way the card does there. */
function printed({ style, text, baseline }: FaceLine) {
  const { margin } = CARD_FACE;
  const start = onFace(margin, baseline);
  const end = onFace(margin + ALONG, baseline);
  const middle = onFace(margin + ALONG / 2, baseline);
  const above = onFace(margin + ALONG / 2, baseline - UP);
  const lean = [
    (end[0] - start[0]) / ALONG,
    (end[1] - start[1]) / ALONG,
    (middle[0] - above[0]) / UP,
    (middle[1] - above[1]) / UP,
    ...start,
  ].map((part) => part.toFixed(4));
  return html`<text
    class="printed-${style}"
    transform="matrix(${lean.join(' ')})"
    font-size="${FACE_SIZES[style]}"
    fill="url(#card-ink)"
    >${text}</text
  >`;
}

/** The letters are made of matter too. */
function ink() {
  const random = seededRandom(5);
  const grains = (count: number) => times(count, (): Point => [random() * INK_TILE, random() * INK_TILE]);
  return html`<pattern id="card-ink" width="${INK_TILE}" height="${INK_TILE}" patternUnits="userSpaceOnUse">
    <rect width="${INK_TILE}" height="${INK_TILE}" fill="#a5967e" />
    ${dots(grains(260), { color: '#5d5548', size: 4 })} ${dots(grains(420), { color: '#dccaab', size: 4 })}
  </pattern>`;
}

export const cardStill = (person: Person) =>
  still(PAPER.width, PAPER.height, [
    ink(),
    ...matter(1100, stock, 3.2, seen),
    ...matter(3400, guilloche, 3.2, seen),
    ...edge(),
    ...linesOnCard(person).map(printed),
    ...matter(160, cardDust, 3.2, (point) => onPaper(seenAt(add(point, CARD_PLACE)))),
  ]);
