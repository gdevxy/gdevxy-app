import { expect, test, type Page } from '@playwright/test';
import { WORLD_IDS } from '../src/domain/stage/world-id.ts';
import { collectErrors, goToWorld, LIGHT_PAGE, litShare, swarmReady, type Region } from './support.ts';

const FEWEST_PARTICLES = 10_000;

const hideExtensions = (page: Page, hidden: readonly string[]) =>
  page.addInitScript((names) => {
    const { getExtension } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) {
      return names.includes(name) ? null : (getExtension.call(this, name as 'OCULUS_multiview') as unknown);
    } as typeof getExtension;
  }, hidden);

async function expectEveryShape(page: Page): Promise<void> {
  for (const world of WORLD_IDS) {
    // oxlint-disable-next-line no-await-in-loop -- one page shows one world at a time
    await goToWorld(page, world);
    // oxlint-disable-next-line no-await-in-loop -- as above
    await expect.poll(() => litShare(page), { message: world, timeout: 15_000 }).toBeGreaterThan(0.01);
  }
}

async function aboveTheCard(page: Page): Promise<Region> {
  const stage = (await page.locator('#card .stage').boundingBox())!;
  const { width, height } = page.viewportSize()!;
  const reach = Math.min(stage.width, stage.height * 1.2) * 0.54;
  return { x: 0, y: 0, width, height: Math.min(height, stage.y + stage.height / 2 - reach * 0.72) };
}

test('every shape is drawn without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await expectEveryShape(page);
  expect(errors).toEqual([]);
});

test('every shape is drawn when only half floats can be rendered, as on some phones', async ({ page }) => {
  await hideExtensions(page, ['EXT_color_buffer_float']);
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await expectEveryShape(page);
  expect(errors).toEqual([]);
});

test('the drawings stay when no floats can be rendered', async ({ page }) => {
  await hideExtensions(page, ['EXT_color_buffer_float', 'EXT_color_buffer_half_float']);
  const errors = collectErrors(page);
  const engine = page.waitForResponse(/swarm.*\.js/);
  await page.goto(LIGHT_PAGE);
  await engine;
  await page.waitForTimeout(1000);
  await expect(page.locator('html')).not.toHaveAttribute('data-swarm');
  await expect(page.locator('.still:visible')).toHaveCount(WORLD_IDS.length);
  expect(errors).toEqual([]);
});

test('a press throws the card apart and it re-forms within two seconds', async ({ page }) => {
  await page.clock.install();
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.clock.runFor(500);
  const region = await aboveTheCard(page);
  const dust = await litShare(page, region);
  const stage = (await page.locator('#card .stage').boundingBox())!;
  await page.mouse.click(stage.x + stage.width / 2, stage.y + stage.height / 2);
  await page.clock.runFor(300);
  expect(await litShare(page, region)).toBeGreaterThan(dust + 0.03);
  await page.clock.runFor(1700);
  expect(await litShare(page, region)).toBeLessThan(dust + 0.005);
});

test('slow frames lead to fewer particles, on the same canvas', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 700 });
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window);
    let clock = 0;
    window.requestAnimationFrame = (callback) => next(() => callback((clock += 50)));
  });
  const errors = collectErrors(page);
  await page.goto('/');
  await swarmReady(page);
  const particles = async () => Number(await page.locator('canvas.swarm').getAttribute('data-particles'));
  expect(await particles()).toBeGreaterThan(FEWEST_PARTICLES);
  await expect.poll(particles, { timeout: 20_000 }).toBe(FEWEST_PARTICLES);
  await expect.poll(() => litShare(page), { timeout: 15_000 }).toBeGreaterThan(0.005);
  await expect(page.locator('html')).toHaveAttribute('data-swarm', 'on');
  expect(errors).toEqual([]);
});
