import { seededRandom } from '../../../domain/geometry/random.ts';
import { html, type Markup } from '../markup.ts';
import { dots, spread, still, times, type Point } from './drawing.ts';

const [LEFT, TOP, RIGHT, BOTTOM] = [70, 110, 930, 690];
const GRID = 12;
const BARS = ['particles', 'frame', 'scroll'];

const text = (x: number, y: number, color: string, words: string): Markup =>
  html`<text x="${x}" y="${y}" fill="${color}">${words}</text>`;

const barTop = (index: number) => 398 + index * 78;

const inText = (y: number) => y > 214 && y < 340;
const inBars = (y: number) => y > 372 && y < 606;

const emptyBar = (index: number) =>
  times(51, (cell) => times(5, (row): Point => [370 + cell * 10, barTop(index) - 20 + row * 7])).flat();

export function paneStill() {
  const random = seededRandom(5);
  const columns = (RIGHT - LEFT) / GRID;
  const grid = times(((BOTTOM - TOP) / GRID + 1) * (columns + 1), (index): Point => {
    const column = index % Math.floor(columns + 1);
    return [LEFT + column * GRID, TOP + Math.floor(index / Math.floor(columns + 1)) * GRID];
  }).filter(([, y]) => y < BOTTOM && !inText(y) && !inBars(y) && random() < 0.8);

  const rim = [
    ...times(143, (step): Point[] => [
      [LEFT + step * 6, TOP],
      [LEFT + step * 6, BOTTOM],
      [LEFT + step * 6, TOP + 66],
    ]),
    ...times(97, (step): Point[] => [
      [LEFT, TOP + step * 6],
      [RIGHT, TOP + step * 6],
    ]),
  ].flat();

  const loose = times(150, (): Point => {
    const side = random() < 0.5 ? LEFT : RIGHT;
    return [side + spread(random) * 68, TOP + random() * (BOTTOM - TOP) + spread(random) * 60];
  });

  return still(1000, 800, [
    dots(loose, { color: '#d97757', size: 2.8, opacity: 0.7 }),
    dots(grid, { color: '#7d5546', size: 2.2, opacity: 0.6 }),
    dots(rim, { color: '#d97757', size: 3 }),
    dots(
      BARS.flatMap((_, index) => emptyBar(index)),
      { color: '#8a6353', size: 3.6 },
    ),
    html`<g class="pixel-type">
      ${text(104, 155, '#d97757', 'claude-plus')} ${text(104, 262, '#a08d84', '$ brew install')}
      ${text(104, 312, '#f6e9e2', 'gdevxy/tap/claude-plus')}
      ${BARS.map((label, index) => text(104, barTop(index) + 6, '#d9c7be', label))}
    </g>`,
  ]);
}
