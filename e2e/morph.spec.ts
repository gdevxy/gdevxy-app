import { expect, test, type Page } from '@playwright/test';
import { WORLD_IDS } from '../src/domain/stage/world-id.ts';
import { collectErrors, goToWorld, LIGHT_PAGE, litShare, readWords, swarmReady } from './support.ts';

const html = (page: Page) => page.locator('html');
const status = (page: Page) => page.locator('.status');

test('the swarm takes the place of the drawings, and nothing moves on the first screen', async ({ page }) => {
  await page.route(/swarm.*\.js/, async (route) => {
    await page.waitForTimeout(500);
    await route.continue();
  });
  await page.goto(LIGHT_PAGE);
  const heading = page.getByRole('heading', { level: 1 });
  await page.evaluate(() => document.fonts.ready);
  const before = await heading.boundingBox();
  await expect(page.locator('.still:visible')).toHaveCount(WORLD_IDS.length);
  await swarmReady(page);
  await expect(page.locator('.still:visible')).toHaveCount(0);
  expect(await heading.boundingBox()).toEqual(before);
});

test('each section shows its own world, also after a jump over several', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await expect(html(page)).toHaveAttribute('data-current-world', 'card');
  for (const world of [...WORLD_IDS, 'card', 'drop'] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one page shows one world at a time
    await goToWorld(page, world);
  }
});

test('a jump with the End key ends in the last world', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.keyboard.press('End');
  await expect(html(page)).toHaveAttribute('data-current-world', 'drop');
  await expect.poll(() => litShare(page), { timeout: 15_000 }).toBeGreaterThan(0.01);
});

test('turning the phone during a morph ends in the world on screen', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.locator('#gemumasuta').evaluate((section: HTMLElement) => {
    scrollTo({ top: section.offsetTop - innerHeight / 2, behavior: 'instant' });
  });
  await page.waitForTimeout(200);
  await page.setViewportSize({ width: 915, height: 412 });
  const onScreen = () =>
    page.evaluate(() => {
      const middle = innerHeight / 2;
      const away = (section: Element) => {
        const { top, bottom } = section.getBoundingClientRect();
        return Math.abs((top + bottom) / 2 - middle);
      };
      const worlds = [...document.querySelectorAll<HTMLElement>('[data-world]')];
      return worlds.toSorted((a, b) => away(a) - away(b))[0]!.id;
    });
  await expect
    .poll(async () => (await html(page).getAttribute('data-current-world')) === (await onScreen()))
    .toBe(true);
  const [width, height] = await page
    .locator('canvas.swarm')
    .evaluate((canvas) => [canvas.clientWidth, canvas.clientHeight]);
  expect(width).toBe(915);
  expect(height).toBeGreaterThanOrEqual(412);
  await expect.poll(() => litShare(page), { timeout: 15_000 }).toBeGreaterThan(0.01);
  expect(errors).toEqual([]);
});

test.describe('where the worlds lie above each other', () => {
  test.use({ viewport: { width: 412, height: 915 } });

  for (const [above, below, lastWords] of [
    ['card', 'axonia', '.onward'],
    ['axonia', 'gemumasuta', '.moves'],
    ['claude-plus', 'dustythready', '.moves'],
  ] as const) {
    test(`matter turns from ${above} into ${below} in the gap below the words`, async ({ page }) => {
      await page.goto(LIGHT_PAGE);
      await swarmReady(page);
      const edges = () =>
        page.evaluate(
          (ids) => {
            const top = document
              .querySelector(`#${ids.above} ${ids.lastWords}`)!
              .getBoundingClientRect().bottom;
            const bottom = document.querySelector(`#${ids.below} .copy`)!.getBoundingClientRect().top;
            return { top, bottom };
          },
          { above, below, lastWords },
        );
      await page.locator(`#${above} ${lastWords}`).evaluate((words) => {
        const { bottom } = words.getBoundingClientRect();
        scrollBy({ top: bottom - innerHeight * 0.6, behavior: 'instant' });
      });
      const { top, bottom } = await edges();
      const gap = { x: 0, y: top, width: 412, height: Math.min(915, bottom) - top };
      await expect.poll(() => litShare(page, gap), { timeout: 15_000 }).toBeGreaterThan(0.04);
    });
  }
});

test('words that scroll away do not show through the masthead', async ({ page }) => {
  await page.goto('/');
  const band = { x: 0, y: 0, width: page.viewportSize()!.width, height: 50 };
  const hideLinks = () =>
    page.locator('.masthead > *').evaluateAll((all) => all.forEach((one) => one.remove()));
  await hideLinks();
  await page.evaluate(() => {
    const { top, height } = document.querySelector('h1')!.getBoundingClientRect();
    scrollTo({ top: top + height / 3, behavior: 'instant' });
  });
  const picture = await page.screenshot({ clip: band });
  const brightest = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const paper = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    paper.drawImage(image, 0, 0);
    return Math.max(
      ...paper.getImageData(0, 0, image.width, 1).data.filter((_, i) => i % 4 < 3),
      ...paper.getImageData(0, image.height - 1, image.width, 1).data.filter((_, i) => i % 4 < 3),
    );
  }, picture.toString('base64'));
  expect(brightest).toBeLessThan(16);
});

test('the words stay readable while matter passes behind them', async ({ page }) => {
  test.slow();
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const steps = 24;
  for (let step = 0; step <= steps; step++) {
    const top = (pageHeight * step) / steps;
    /* oxlint-disable no-await-in-loop -- the page is scrolled step by step */
    await page.evaluate((y) => scrollTo(0, y), top);
    await page.waitForTimeout(250);
    const unreadable = (await readWords(page)).filter(({ contrast, needed }) => contrast < needed);
    expect.soft(unreadable, `scrolled to ${Math.round(top)}`).toEqual([]);
    /* oxlint-enable no-await-in-loop */
  }
});

test('without WebGL2 the drawings stay', async ({ page }) => {
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: []) {
      return kind === 'webgl2' ? null : getContext.call(this, kind, ...rest);
    } as typeof getContext;
  });
  const errors = collectErrors(page);
  const engine = page.waitForResponse(/swarm.*\.js/);
  await page.goto('/');
  await engine;
  await page.waitForTimeout(1000);
  await expect(html(page)).not.toHaveAttribute('data-swarm');
  await expect(page.locator('.still:visible')).toHaveCount(WORLD_IDS.length);
  expect(errors).toEqual([]);
});

test('pictures of the letters that come back blank are taken again', async ({ page }) => {
  await page.addInitScript(() => {
    const { getImageData } = CanvasRenderingContext2D.prototype;
    const reads = { blank: 0, inked: 0 };
    Object.assign(globalThis, { reads });
    CanvasRenderingContext2D.prototype.getImageData = function (
      this: CanvasRenderingContext2D,
      ...area: Parameters<typeof getImageData>
    ) {
      const isBlank = reads.blank <= reads.inked;
      reads[isBlank ? 'blank' : 'inked']++;
      return isBlank ? new ImageData(area[2], area[3]) : getImageData.apply(this, area);
    } as typeof getImageData;
  });
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  const reads = () => page.evaluate(() => (globalThis as unknown as { reads: object }).reads);
  await expect.poll(reads, { timeout: 20_000 }).toEqual({ blank: 21, inked: 21 });
});

test('a lost context brings the drawings back', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.evaluate(() => {
    const context = document.querySelector<HTMLCanvasElement>('canvas.swarm')!.getContext('webgl2')!;
    context.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(html(page)).not.toHaveAttribute('data-swarm');
  await expect(html(page)).not.toHaveAttribute('data-current-world');
  await expect(page.locator('.still:visible')).toHaveCount(WORLD_IDS.length);
  await expect(page.locator('button:visible')).toHaveCount(0);
});

test('the button of the card works from the keyboard and is announced', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.getByRole('button', { name: 'Burst the card' }).press('Enter');
  await expect(status(page)).toContainText('The card bursts');
});

test('a burst is announced without covering it, and later results are shown again', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.getByRole('button', { name: 'Burst the card' }).click();
  await expect(status(page)).toContainText('The card bursts');
  await expect(status(page)).toHaveCSS('clip-path', 'inset(50%)');
  await goToWorld(page, 'axonia');
  await page.getByRole('button', { name: 'Fire a neuron' }).click();
  await expect(status(page)).toContainText('The signal reached', { timeout: 15_000 });
  await expect(status(page)).toHaveCSS('clip-path', 'none');
});

test('a button pressed while its world is not on screen brings the world first', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'axonia');
  await page.locator('[data-action="card"]').dispatchEvent('click');
  await expect(html(page)).toHaveAttribute('data-current-world', 'card');
  await expect(status(page)).toContainText('The card bursts');
});

test('on a short window the button of the card can be used and covers no words', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  const button = page.getByRole('button', { name: 'Burst the card' });
  await button.click();
  await expect(status(page)).toContainText('The card bursts');
  const own = (await button.boundingBox())!;
  for (const words of ['h1', '.role', '.place']) {
    // oxlint-disable-next-line no-await-in-loop -- three quick reads
    const other = (await page.locator(`#card ${words}`).boundingBox())!;
    const apart =
      own.y >= other.y + other.height ||
      own.y + own.height <= other.y ||
      own.x >= other.x + other.width ||
      own.x + own.width <= other.x;
    expect(apart, words).toBe(true);
  }
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing moves', async ({ page }) => {
    await page.goto(LIGHT_PAGE);
    await swarmReady(page);
    await page.waitForTimeout(1200);
    const before = await page.screenshot();
    await page.waitForTimeout(500);
    expect((await page.screenshot()).equals(before)).toBe(true);
  });

  test('scrolling changes the world without a morph', async ({ page }) => {
    await page.goto(LIGHT_PAGE);
    await swarmReady(page);
    for (const world of WORLD_IDS) {
      // oxlint-disable-next-line no-await-in-loop -- one page shows one world at a time
      await goToWorld(page, world);
      // oxlint-disable-next-line no-await-in-loop -- as above
      expect(await litShare(page), world).toBeGreaterThan(0.01);
    }
  });
});

test.describe('by touch', () => {
  test.use({ hasTouch: true });

  test('a tap bursts the card, and a vertical swipe on it scrolls the page', async ({ page }) => {
    await page.goto(LIGHT_PAGE);
    await swarmReady(page);
    const stage = (await page.locator('#card .stage').boundingBox())!;
    const [x, y] = [stage.x + stage.width / 2, stage.y + stage.height * 0.6];
    const touch = await page.context().newCDPSession(page);
    const move = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await move('touchStart', [{ x, y }]);
    for (const up of [15, 30, 60, 90, 120]) {
      // oxlint-disable-next-line no-await-in-loop -- a finger moves step by step
      await move('touchMove', [{ x, y: y - up }]);
    }
    await move('touchEnd', []);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
    await expect(status(page)).toBeEmpty();
    await page.evaluate(() => scrollTo(0, 0));
    await page.touchscreen.tap(x, y);
    await expect(status(page)).toContainText('The card bursts');
  });
});

test('the engine is not part of what the page loads first', async ({ page, request }) => {
  const document = await (await request.get('/')).text();
  expect(document).not.toMatch(/swarm[^"]*\.js/);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  const late = await page.evaluate(() => {
    const painted = performance.getEntriesByName('first-contentful-paint')[0]!.startTime;
    const engine = performance.getEntriesByType('resource').find(({ name }) => /swarm.*\.js/.test(name))!;
    return engine.startTime >= painted;
  });
  expect(late).toBe(true);
});
