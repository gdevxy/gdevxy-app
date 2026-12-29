import type { Bitmap } from './shape.ts';

const GLYPH_WIDTH = 5;
const GLYPH_HEIGHT = 9;

const GLYPHS: Readonly<Record<string, string>> = {
  a: '..... ..... .###. ....# .#### #...# .#### ..... .....',
  c: '..... ..... .###. #...# #.... #...# .###. ..... .....',
  d: '....# ....# .#### #...# #...# #...# .#### ..... .....',
  e: '..... ..... .###. #...# ##### #.... .###. ..... .....',
  f: '..##. .#... ####. .#... .#... .#... .#... ..... .....',
  i: '..#.. ..... .##.. ..#.. ..#.. ..#.. .###. ..... .....',
  l: '.##.. ..#.. ..#.. ..#.. ..#.. ..#.. .###. ..... .....',
  m: '..... ..... ##.#. #.#.# #.#.# #.#.# #.#.# ..... .....',
  o: '..... ..... .###. #...# #...# #...# .###. ..... .....',
  p: '..... ..... ####. #...# #...# #...# ####. #.... #....',
  r: '..... ..... #.##. ##..# #.... #.... #.... ..... .....',
  s: '..... ..... .#### #.... .###. ....# ####. ..... .....',
  t: '.#... .#... ####. .#... .#... .#... ..##. ..... .....',
  u: '..... ..... #...# #...# #...# #..## .##.# ..... .....',
  '-': '..... ..... ..... ..... ##### ..... ..... ..... .....',
};

export function write(text: string): Bitmap {
  const advance = GLYPH_WIDTH + 1;
  const width = text.length * advance - 1;
  const alpha = new Uint8Array(width * GLYPH_HEIGHT);
  [...text].forEach((letter, position) => {
    (GLYPHS[letter] ?? '').split(' ').forEach((line, row) => {
      [...line].forEach((dot, column) => {
        if (dot === '#') alpha[row * width + position * advance + column] = 255;
      });
    });
  });
  return { width, height: GLYPH_HEIGHT, alpha };
}
