import type { Point } from './drawing.ts';

const GLYPHS: Record<string, string> = {
  G: '.###. #...# #.... #.### #...# #...# .###.',
  D: '####. #...# #...# #...# #...# #...# ####.',
  a: '..... ..... .###. ....# .#### #...# .####',
  b: '#.... #.... ####. #...# #...# #...# ####.',
  d: '....# ....# .#### #...# #...# #...# .####',
  e: '..... ..... .###. #...# ##### #.... .###.',
  g: '..... ..... .#### #...# #...# #...# .#### ....# .###.',
  i: '.#. ... ##. .#. .#. .#. ###',
  l: '##. .#. .#. .#. .#. .#. ###',
  n: '..... ..... ####. #...# #...# #...# #...#',
  r: '..... ..... #.##. ##..# #.... #.... #....',
  t: '.#.. .#.. ###. .#.. .#.. .#.. ..##',
  v: '..... ..... #...# #...# #...# .#.#. ..#..',
  x: '..... ..... #...# .#.#. ..#.. .#.#. #...#',
  y: '..... ..... #...# #...# #...# #...# .#### ....# .###.',
  ' ': '... ... ... ... ... ... ...',
  '0': '.###. #...# #...# #...# #...# #...# .###.',
  '1': '.#. ##. .#. .#. .#. .#. ###',
  '2': '.###. #...# ....# ..##. .#... #.... #####',
  '4': '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
  '8': '.###. #...# #...# .###. #...# #...# .###.',
};

const CAP_HEIGHT = 7;

export interface PixelText {
  readonly width: number;
  readonly cells: readonly Point[];
}

/** The lit cells of a text, one unit apart, from the left edge and centered on the height of a capital. */
export function pixelText(text: string): PixelText {
  let left = 0;
  const cells = [...text].flatMap((character) => {
    const rows = (GLYPHS[character] ?? '').split(' ');
    const start = left;
    left += (rows[0]?.length ?? 0) + 1;
    return rows.flatMap((row, down) =>
      [...row].flatMap((cell, across): Point[] =>
        cell === '#' ? [[start + across, (CAP_HEIGHT - 1) / 2 - down]] : [],
      ),
    );
  });
  return { width: left - 2, cells };
}
