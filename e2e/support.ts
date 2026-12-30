import type { Page } from '@playwright/test';
import type { WorldId } from '../src/domain/stage/world-id.ts';

/** Few enough particles for a browser that draws without a graphics card. */
export const LIGHT_PAGE = '/?particles=10000';

/** Every message the browser reports as an error, from the moment of the call. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

export async function swarmReady(page: Page): Promise<void> {
  await page.locator('html[data-swarm="on"]').waitFor({ state: 'attached' });
}

/** Brings a world to the middle of the window and waits until it is the current one. */
export async function goToWorld(page: Page, world: WorldId): Promise<void> {
  await page.locator(`#${world}`).evaluate((section) => section.scrollIntoView({ block: 'center' }));
  await page.locator(`html[data-current-world="${world}"]`).waitFor({ state: 'attached' });
}

/** A picture of the page in other styles. Playwright's own option adds a style element, which the page's policy refuses. */
async function pictureInStyle(page: Page, style: string, clip?: Region): Promise<string> {
  const sheet = await page.evaluateHandle((css) => {
    const added = new CSSStyleSheet();
    added.replaceSync(css);
    document.adoptedStyleSheets.push(added);
    return added;
  }, style);
  const picture = await page.screenshot({ ...(clip && { clip }), scale: 'css' });
  await sheet.evaluate((added) => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== added);
  });
  return picture.toString('base64');
}

/** Every d20 on the page lands on this number. */
export const loadDice = (page: Page, result: number) =>
  page.addInitScript((value) => {
    crypto.getRandomValues = (numbers) => {
      (numbers as unknown as Uint32Array).fill(value);
      return numbers;
    };
  }, result - 1);

/** Notes everything the status line says, since each message is cleared before the next. */
export async function listenToStatus(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const said: string[] = [];
    Object.assign(globalThis, { said });
    const line = document.querySelector('.status')!;
    new MutationObserver(() => line.textContent && said.push(line.textContent)).observe(line, {
      childList: true,
    });
  });
  return () => page.evaluate(() => (globalThis as unknown as { said: string[] }).said);
}

/** Moves a finger step by step. `placeAt` tells where it is after a distance. */
export const swipe = async (page: Page, placeAt: (distance: number) => { x: number; y: number }) => {
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [placeAt(0)]);
  for (const distance of [15, 30, 60, 90, 120, 160]) {
    // oxlint-disable-next-line no-await-in-loop -- a finger moves step by step
    await send('touchMove', [placeAt(distance)]);
  }
  await send('touchEnd', []);
};

export interface Region {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const ONLY_THE_SWARM = `
  html { background: #000 !important; }
  body > :not(canvas), body > :not(canvas) * { visibility: hidden !important; }
  canvas.swarm { transition: none !important; }
`;

/** Share of pixels that the swarm lights up, in the picture a visitor sees. */
export async function litShare(page: Page, region?: Region): Promise<number> {
  const picture = await pictureInStyle(page, ONLY_THE_SWARM, region);
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const paper = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    paper.drawImage(image, 0, 0);
    const { data } = paper.getImageData(0, 0, image.width, image.height);
    let lit = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! + data[i + 1]! + data[i + 2]! > 24) lit++;
    return lit / (image.width * image.height);
  }, picture);
}

/* oxlint-disable consistent-function-scoping -- the callback runs in the browser and cannot reach outside */
/** How alike two pictures of the same size are, seen from afar: 1 for the same, about 0 for unrelated ones. */
export const likeness = (page: Page, one: Buffer, other: Buffer): Promise<number> =>
  page.evaluate(
    async (pictures) => {
      const [a = [], b = []] = await Promise.all(
        pictures.map(async (base64) => {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const [width, height] = [Math.round(image.width / 8), Math.round(image.height / 8)];
          const paper = new OffscreenCanvas(width, height).getContext('2d')!;
          paper.imageSmoothingQuality = 'high';
          paper.drawImage(image, 0, 0, width, height);
          return [...paper.getImageData(0, 0, width, height).data].filter((_, index) => index % 4 < 3);
        }),
      );
      const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
      const [meanA, meanB] = [mean(a), mean(b)];
      const shared = mean(a.map((value, index) => (value - meanA) * (b[index]! - meanB)));
      const spread = (values: number[], middle: number) =>
        Math.sqrt(mean(values.map((value) => (value - middle) ** 2)));
      return shared / (spread(a, meanA) * spread(b, meanB));
    },
    [one, other].map((picture) => picture.toString('base64')),
  );
/* oxlint-enable consistent-function-scoping */

const NO_WORDS = `
  main * { color: transparent !important; text-decoration-color: transparent !important; }
  .masthead { visibility: hidden !important; }
`;

export interface Reading {
  readonly text: string;
  readonly contrast: number;
  readonly needed: number;
}

/* oxlint-disable consistent-function-scoping -- the callback runs in the browser and cannot reach outside */
/** Contrast between the words on screen and the brightest point behind each of them. */
export async function readWords(page: Page): Promise<Reading[]> {
  const picture = await pictureInStyle(page, NO_WORDS);
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const paper = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    paper.drawImage(image, 0, 0);
    const linear = (value: number) =>
      value <= 10 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
    const luminance = (r: number, g: number, b: number) =>
      0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    const words = document.querySelectorAll(
      'h1, h2 span, .hint, .role, .place, .body, .aside, .facts strong, .facts span, .told a, .partner, .moves a:not(.button), .button[data-action="card"]',
    );
    const linesOf = (word: Element) => {
      const texts = [...word.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
      return texts.flatMap((text) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        return [...range.getClientRects()].map((box) => ({ word, box }));
      });
    };
    return [...words].flatMap(linesOf).flatMap(({ word, box }) => {
      const [left, top] = [Math.max(0, Math.floor(box.left)), Math.max(0, Math.floor(box.top))];
      const width = Math.min(innerWidth, Math.ceil(box.right)) - left;
      const height = Math.min(innerHeight, Math.ceil(box.bottom)) - top;
      if (width <= 0 || height <= 0) return [];
      const { data } = paper.getImageData(left, top, width, height);
      let brightest = 0;
      for (let i = 0; i < data.length; i += 4) {
        brightest = Math.max(brightest, luminance(data[i]!, data[i + 1]!, data[i + 2]!));
      }
      const { color, fontSize } = getComputedStyle(word);
      const [r = 0, g = 0, b = 0] = color.match(/\d+/g)!.map(Number);
      return {
        text: word.textContent!.trim(),
        contrast: (luminance(r, g, b) + 0.05) / (brightest + 0.05),
        needed: parseFloat(fontSize) >= 24 ? 3 : 4.5,
      };
    });
  }, picture);
}
