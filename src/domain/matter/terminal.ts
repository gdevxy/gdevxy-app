import type { Random } from '../geometry/random.ts';
import { blend, hex, type Color } from './color.ts';
import { compose, looseDust, type Painter } from './composition.ts';
import { write } from './pixel-font.ts';
import { bell, inkOf, weightedPicker } from './sampling.ts';
import type { Shape } from './shape.ts';

/** The frame around the text of the terminal, in stage units: a title on top, bars at the bottom, a free screen between. */
export interface Pane {
  readonly width: number;
  readonly height: number;
  readonly titleHeight: number;
  readonly barsHeight: number;
}

const BARS = ['particles', 'frame', 'scroll'] as const;
type Bar = (typeof BARS)[number];

/** Each from 0, empty, to 1, full. */
export type TerminalBars = Readonly<Record<Bar, number>>;

/** Everything but the bars and the dust. */
export const FRAME_GROUP = 1;
const FIRST_BAR_GROUP = 2;

const BAR_CELLS = 32;
const CELL_FILL = 0.72;

const CLAY = hex('#d97757');
const EMBERS = hex('#ffb48f');
const CHARCOAL = hex('#6b6460');
const PAPER = hex('#f3e4d8');

const edgesOf = ({ width, height }: Pane) => ({
  left: -width / 2,
  right: width / 2,
  top: height / 2,
  bottom: -height / 2,
});

function layoutOf(pane: Pane) {
  const { left, right, bottom } = edgesOf(pane);
  const row = pane.barsHeight / 3.6;
  const inset = pane.barsHeight * 0.215;
  const pixel = row / 11;
  const barLeft = left + inset + 62 * pixel;
  return {
    inset,
    pixel,
    barLeft,
    barWidth: right - inset - barLeft,
    barHeight: row * 0.62,
    middleOf: (bar: number) => bottom + pane.barsHeight / 2 + (1 - bar) * row,
  };
}

function border(pane: Pane): Painter {
  const { left, right, top, bottom } = edgesOf(pane);
  const [titleLine, barsLine] = [top - pane.titleHeight, bottom + pane.barsHeight];
  const lines = [
    [left, top, right, top],
    [right, top, right, bottom],
    [right, bottom, left, bottom],
    [left, bottom, left, top],
    [left, titleLine, right, titleLine],
    [left, barsLine, right, barsLine],
  ] as const;
  const pick = weightedPicker(lines.map(([x1, y1, x2, y2]) => Math.hypot(x2 - x1, y2 - y1)));
  return (draw, random) => {
    const { index, fraction } = pick(draw);
    const [x1, y1, x2, y2] = lines[index] ?? lines[0];
    const isDivider = index > 3;
    return {
      at: [
        x1 + (x2 - x1) * fraction + bell(random) * 0.004,
        y1 + (y2 - y1) * fraction + bell(random) * 0.004,
        bell(random) * 0.01,
      ],
      color: blend(CLAY, CHARCOAL, isDivider ? 0.7 : 0.2),
      brightness: isDivider ? 0.25 : 0.3,
      size: 0.8,
      group: FRAME_GROUP,
    };
  };
}

const CELL_SPACING = { x: 0.036, y: 0.056 };

/** One faint point per character cell, so the empty pane still reads as a grid. */
function cells(pane: Pane): Painter {
  const columns = Math.round(pane.width / CELL_SPACING.x);
  const rows = Math.round(pane.height / CELL_SPACING.y);
  return (draw, random) => {
    const cell = Math.floor(draw * columns * rows);
    const x = ((cell % columns) + 0.5) / columns - 0.5;
    const y = (Math.floor(cell / columns) + 0.5) / rows - 0.5;
    return {
      at: [
        x * pane.width + bell(random) * 0.0025,
        y * pane.height + bell(random) * 0.0025,
        -0.05 + bell(random) * 0.004,
      ],
      color: blend(CHARCOAL, CLAY, 0.25),
      brightness: 0.12,
      size: 0.6,
      group: FRAME_GROUP,
    };
  };
}

function buttons(pane: Pane): Painter {
  const { left, top } = edgesOf(pane);
  const radius = pane.titleHeight * 0.14;
  const start = left + layoutOf(pane).inset + radius;
  return (draw, random) => {
    const button = Math.floor(draw * 3);
    const angle = random() * Math.PI * 2;
    const reach = radius * Math.sqrt(random());
    return {
      at: [
        start + button * radius * 3.3 + Math.cos(angle) * reach,
        top - pane.titleHeight / 2 + Math.sin(angle) * reach,
        0,
      ],
      color: [CLAY, EMBERS, CHARCOAL][button] ?? CLAY,
      brightness: 0.3,
      size: 0.8,
      group: FRAME_GROUP,
    };
  };
}

interface Line {
  readonly text: string;
  readonly left: number;
  readonly middle: number;
  readonly pixel: number;
  readonly color: Color;
}

/** Row in the middle of the small letters. */
const MIDDLE_ROW = 4.5;

function written(lines: readonly Line[]): Painter {
  const inks = lines.map((line) => ({ line, ink: inkOf(write(line.text)) }));
  const pick = weightedPicker(inks.map(({ line, ink }) => (ink?.pixels ?? 0) * line.pixel ** 2));
  return (draw, random) => {
    const { index, fraction } = pick(draw);
    const { line, ink } = inks[index] as (typeof inks)[number];
    const [column, row] = ink?.point(fraction, random) ?? [0, 0];
    return {
      at: [
        line.left + column * line.pixel,
        line.middle + (MIDDLE_ROW - row) * line.pixel,
        0.03 + bell(random) * 0.006,
      ],
      color: line.color,
      brightness: 0.3,
      size: 0.8,
      group: FRAME_GROUP,
    };
  };
}

function title(pane: Pane): Painter {
  const text = 'claude-plus';
  const pixel = pane.titleHeight / 18;
  const middle = pane.height / 2 - pane.titleHeight / 2;
  return written([{ text, left: -(text.length * 6 - 1) * 0.5 * pixel, middle, pixel, color: EMBERS }]);
}

function labels(pane: Pane): Painter {
  const { inset, pixel, middleOf } = layoutOf(pane);
  const left = -pane.width / 2 + inset;
  return written(BARS.map((text, bar) => ({ text, left, middle: middleOf(bar), pixel, color: PAPER })));
}

function emptyBars(pane: Pane): Painter {
  const { barLeft, barWidth, barHeight, middleOf } = layoutOf(pane);
  return (draw, random) => {
    const bar = Math.min(Math.floor(draw * BARS.length), BARS.length - 1);
    const place = ((draw * BARS.length) % 1) * BAR_CELLS;
    const along = (Math.floor(place) + (1 - CELL_FILL) / 2 + (place % 1) * CELL_FILL) / BAR_CELLS;
    return {
      at: [
        barLeft + along * barWidth,
        middleOf(bar) + (random() - 0.5) * barHeight,
        0.02 + bell(random) * 0.006,
      ],
      color: CHARCOAL,
      brightness: 0.13,
      size: 0.6,
      group: FIRST_BAR_GROUP + bar,
    };
  };
}

const WIDEST_DUST = 1.49;
const dustOver = (length: number) => Math.min(WIDEST_DUST, length * 0.62);

/** With empty bars. `showBars` fills them. */
export function terminalShape(count: number, random: Random, pane: Pane): Shape {
  return compose(
    count,
    random,
    [
      { share: 0.2, paint: border(pane) },
      { share: 0.16, paint: cells(pane) },
      { share: 0.02, paint: buttons(pane) },
      { share: 0.12, paint: title(pane) },
      { share: 0.12, paint: labels(pane) },
      { share: 0.38, paint: emptyBars(pane) },
    ],
    looseDust([dustOver(pane.width), dustOver(pane.height), 0.7], [CLAY, CHARCOAL, EMBERS]),
  );
}

const cellsOf = (level: number) => (level > 0 ? Math.ceil(Math.min(1, level) * BAR_CELLS) : 0);

/** How many of a bar's 32 cells are lit. */
export const litCells = (bars: TerminalBars): Record<Bar, number> => ({
  particles: cellsOf(bars.particles),
  frame: cellsOf(bars.frame),
  scroll: cellsOf(bars.scroll),
});

const LIT_COLORS = Array.from({ length: BAR_CELLS }, (_, cell) =>
  blend(CLAY, EMBERS, (cell + 0.5) / BAR_CELLS),
);
const LIT_BRIGHTNESS = 0.36;
const LIT_SIZE = 0.9;

/** The terminal with its bars filled. Only colors differ, so no particle moves. */
export function showBars(terminal: Shape, pane: Pane, bars: TerminalBars): Shape {
  const { positions } = terminal;
  const colors = terminal.colors.slice();
  const { barLeft, barWidth } = layoutOf(pane);
  const lit = litCells(bars);
  for (let i = 0; i < positions.length; i += 4) {
    const bar = BARS[(positions[i + 3] ?? 0) - FIRST_BAR_GROUP];
    if (!bar) continue;
    const cell = Math.floor((((positions[i] ?? 0) - barLeft) / barWidth) * BAR_CELLS);
    const color = LIT_COLORS[cell];
    if (!color || cell >= lit[bar]) continue;
    colors[i] = color[0] * LIT_BRIGHTNESS;
    colors[i + 1] = color[1] * LIT_BRIGHTNESS;
    colors[i + 2] = color[2] * LIT_BRIGHTNESS;
    colors[i + 3] = LIT_SIZE;
  }
  return { positions, colors };
}
