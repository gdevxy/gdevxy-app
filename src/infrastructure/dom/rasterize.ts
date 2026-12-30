import { CARD_FACE, FACE_SIZES, linesOnCard, type FaceStyle } from '../../domain/matter/card-face.ts';
import type { Bitmap } from '../../domain/matter/shape.ts';
import type { Person } from '../../domain/profile/profile.ts';
import { nextTask } from '../scheduling.ts';

const DISPLAY = '"Bricolage Grotesque Variable"';
const MONO = '"Departure Mono"';
const DIE_FACES = 20;

const nameFont = (size: number) => `800 ${size}px ${DISPLAY}`;
const roleFont = (size: number) => `600 ${size}px ${DISPLAY}`;
const handleFont = (size: number) => `${size}px ${MONO}`;

const FACE_FONTS: Readonly<Record<FaceStyle, (size: number) => string>> = {
  handle: handleFont,
  name: nameFont,
  role: roleFont,
};

const DIGIT = { width: 256, height: 256 };
const ATTEMPTS = 20;
const PAUSE_MS = 100;

interface Size {
  readonly width: number;
  readonly height: number;
}

function createPaper({ width, height }: Size): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const paper = canvas.getContext('2d', { willReadFrequently: true });
  if (!paper) throw new Error('Canvas 2D is not available');
  paper.fillStyle = '#fff';
  return paper;
}

function toBitmap(paper: CanvasRenderingContext2D): Bitmap {
  const { width, height } = paper.canvas;
  const { data } = paper.getImageData(0, 0, width, height);
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]!;
  return { width, height, alpha };
}

const pause = () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS));

/** WebKit on a busy machine sometimes gives back a blank picture of what was drawn, so that one is drawn again. */
async function rasterize(
  size: Size,
  draw: (paper: CanvasRenderingContext2D) => void | Promise<void>,
  attempts = ATTEMPTS,
): Promise<Bitmap> {
  const paper = createPaper(size);
  await draw(paper);
  const bitmap = toBitmap(paper);
  if (attempts === 1 || bitmap.alpha.some((alpha) => alpha > 0)) return bitmap;
  await pause();
  return rasterize(size, draw, attempts - 1);
}

/** The largest size, up to the usual one, at which every text of a style has room. */
function fittingFont(
  paper: CanvasRenderingContext2D,
  texts: readonly string[],
  room: number,
  size: number,
  fontOf: (size: number) => string,
): string {
  paper.font = fontOf(size);
  const widest = Math.max(...texts.map((text) => paper.measureText(text).width));
  return widest > room ? fontOf(Math.floor((size * room) / widest)) : fontOf(size);
}

const loadFonts = (fonts: readonly string[], text: string) =>
  Promise.all(fonts.map((font) => document.fonts.load(font, text)));

/** Each font is drawn in a task of its own, since the first use of a font is slow. */
async function drawCard(paper: CanvasRenderingContext2D, person: Person): Promise<void> {
  const { width, margin } = CARD_FACE;
  const lines = linesOnCard(person);
  paper.textBaseline = 'alphabetic';
  for (const style of ['handle', 'name', 'role'] as const) {
    const own = lines.filter((line) => line.style === style);
    const texts = own.map(({ text }) => text);
    paper.font = fittingFont(paper, texts, width - 2 * margin, FACE_SIZES[style], FACE_FONTS[style]);
    for (const { text, baseline } of own) paper.fillText(text, margin, baseline);
    // oxlint-disable-next-line no-await-in-loop -- the pause between two fonts is the point
    await nextTask();
  }
}

export async function rasterizeCard(person: Person): Promise<Bitmap> {
  await loadFonts([nameFont(100), roleFont(100), handleFont(100)], person.name + person.role + person.handle);
  await nextTask();
  return rasterize(CARD_FACE, (paper) => drawCard(paper, person));
}

const DIGIT_FONT = `800 190px ${DISPLAY}`;

function drawDigits(paper: CanvasRenderingContext2D, text: string): void {
  paper.font = DIGIT_FONT;
  const ink = paper.measureText(text);
  const left = (DIGIT.width - ink.actualBoundingBoxRight + ink.actualBoundingBoxLeft) / 2;
  const baseline = (DIGIT.height + ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2;
  paper.fillText(text, left, baseline);
  if (text === '6' || text === '9') paper.fillRect(DIGIT.width / 2 - 45, baseline + 22, 90, 16);
}

/** One bitmap per face, "1" first, each drawn in a task of its own. 6 and 9 are underlined, as on a real die. */
export async function rasterizeDigits(): Promise<Bitmap[]> {
  await loadFonts([DIGIT_FONT], '0123456789');

  const digits: Bitmap[] = [];
  for (let face = 1; face <= DIE_FACES; face++) {
    // oxlint-disable-next-line no-await-in-loop -- one drawing after the other
    digits.push(await rasterize(DIGIT, (paper) => drawDigits(paper, String(face))));
    // oxlint-disable-next-line no-await-in-loop -- the pause between two drawings is the point
    await nextTask();
  }
  return digits;
}
