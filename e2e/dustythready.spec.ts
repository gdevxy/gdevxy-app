import { expect, test, type Page } from '@playwright/test';
import { collectErrors, goToWorld, LIGHT_PAGE, litShare, swarmReady, swipe, type Region } from './support.ts';

const CUT = 'Cut. The cloth falls to dust and weaves itself back.';
const status = (page: Page) => page.locator('.status');
const stageOf = async (page: Page) => (await page.locator('#dustythready .stage').boundingBox())!;

const open = async (page: Page) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'dustythready');
};

/** Drags from one point of the stage to another, given as shares of its size. */
const drag = async (page: Page, from: readonly [number, number], to: readonly [number, number]) => {
  const { x, y, width, height } = await stageOf(page);
  await page.mouse.move(x + width * from[0], y + height * from[1]);
  await page.mouse.down();
  await page.mouse.move(x + width * to[0], y + height * to[1], { steps: 8 });
};

test('a drag draws a line, and cuts the cloth on release', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  const line = page.locator('.cut-line path');
  await drag(page, [0.5, 0.05], [0.55, 0.95]);
  const drawn = (await line.boundingBox())!;
  const stage = await stageOf(page);
  expect(drawn.height).toBeGreaterThan(stage.height * 0.85);
  expect(drawn.x).toBeCloseTo(stage.x + stage.width * 0.5, -1);
  await expect(status(page)).toBeEmpty();
  await page.mouse.up();
  await expect(status(page)).toHaveText(CUT);
  await expect(line).toHaveAttribute('d', '');
  expect(errors).toEqual([]);
});

test('a click cuts the cloth', async ({ page }) => {
  await open(page);
  await page.locator('#dustythready .stage').click();
  await expect(status(page)).toHaveText(CUT);
});

test('a drag beside the cloth cuts nothing', async ({ page }) => {
  await open(page);
  await drag(page, [0.3, 0.02], [0.6, 0.02]);
  await page.mouse.up();
  await expect(page.locator('.cut-line path')).toHaveAttribute('d', '');
  await page.waitForTimeout(300);
  await expect(status(page)).toBeEmpty();
});

test('the part that is cut off falls, and is back a few seconds later', async ({ page }) => {
  test.slow();
  await page.clock.install();
  await open(page);
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.clock.runFor(4000);
  const { x, y, width, height } = await stageOf(page);
  const right: Region = {
    x: x + width * 0.7,
    y: y + height * 0.3,
    width: width * 0.2,
    height: height * 0.35,
  };
  const whole = await litShare(page, right);
  await drag(page, [0.6, 0.05], [0.6, 0.95]);
  await page.mouse.up();
  await page.clock.runFor(1800);
  expect(await litShare(page, right)).toBeLessThan(whole * 0.4);
  await page.clock.runFor(6000);
  expect(await litShare(page, right)).toBeGreaterThan(whole * 0.8);
});

test('a mouse button released outside the stage leaves no line behind', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a finger keeps its stage until it is lifted');
  await open(page);
  const { x, y, width, height } = await stageOf(page);
  const edge =
    x > width / 2 ? { inside: x + 3, outside: x - 60 } : { inside: x + width - 3, outside: x + width + 60 };
  await page.mouse.move(edge.inside, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.outside, y + height / 2);
  await page.mouse.up();
  await page.mouse.move(x + width / 2, y + height * 0.6, { steps: 5 });
  await expect(page.locator('.cut-line path')).not.toHaveAttribute('d', /./);
  await expect(status(page)).toBeEmpty();
});

test('the button cuts too, from the keyboard', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Cut the cloth' }).press('Enter');
  await expect(status(page)).toHaveText(CUT);
});

test.describe('by touch', () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 915 } });

  test('a vertical swipe scrolls the page and does not cut', async ({ page }) => {
    await open(page);
    const { x, y, width, height } = await stageOf(page);
    const before = await page.evaluate(() => scrollY);
    await swipe(page, (distance) => ({ x: x + width / 2, y: y + height * 0.8 - distance }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 50);
    await expect(status(page)).toBeEmpty();
  });

  test('a sideways drag through the cloth cuts it, and does not scroll', async ({ page }) => {
    await open(page);
    const { x, y, width, height } = await stageOf(page);
    const before = await page.evaluate(() => scrollY);
    await swipe(page, (distance) => ({
      x: x + width * 0.3 + distance,
      y: y + height * 0.25 + distance * 0.9,
    }));
    await expect(status(page)).toHaveText(CUT);
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });
});
