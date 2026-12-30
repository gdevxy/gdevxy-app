import { expect, test, type Page } from '@playwright/test';
import { WORLD_IDS } from '../src/domain/stage/world-id.ts';
import { collectErrors, goToWorld, likeness, LIGHT_PAGE, litShare, swarmReady } from './support.ts';

const PARTICLES = 10_000;

/** Every shape needs several random numbers per particle, so building one on the page would show here. */
const countRandomNumbers = (page: Page) =>
  page.addInitScript(() => {
    const { random } = Math;
    let drawn = 0;
    Math.random = () => {
      drawn++;
      return random();
    };
    Object.assign(globalThis, { randomNumbers: () => drawn });
  });
const randomNumbers = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { randomNumbers(): number }).randomNumbers());

async function visitEveryWorld(page: Page): Promise<void> {
  test.slow();
  for (const world of WORLD_IDS) {
    // oxlint-disable-next-line no-await-in-loop -- one page shows one world at a time
    await goToWorld(page, world);
    // oxlint-disable-next-line no-await-in-loop -- as above
    await expect.poll(() => litShare(page), { message: world, timeout: 15_000 }).toBeGreaterThan(0.01);
  }
}

test('shapes are built in a worker, not on the page', async ({ page }) => {
  await countRandomNumbers(page);
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  expect(page.workers()).toHaveLength(1);
  await visitEveryWorld(page);
  expect(await randomNumbers(page)).toBeLessThan(PARTICLES);
  expect(errors).toEqual([]);
});

test('without workers the page builds the shapes itself', async ({ page }) => {
  await countRandomNumbers(page);
  await page.addInitScript(() => Reflect.deleteProperty(globalThis, 'Worker'));
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await visitEveryWorld(page);
  expect(await randomNumbers(page)).toBeGreaterThan(PARTICLES * WORLD_IDS.length);
  expect(errors).toEqual([]);
});

test('a worker that cannot be loaded is replaced by the page', async ({ page }) => {
  await page.route(/worker.*\.js/, (route) => route.abort());
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await visitEveryWorld(page);
});

test('a worker that never answers is replaced by the page', async ({ page }) => {
  await page.addInitScript(() => {
    Worker.prototype.postMessage = () => {};
  });
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await visitEveryWorld(page);
  expect(errors).toEqual([]);
});

test('a shape that cannot be made brings all drawings back', async ({ page }) => {
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    const DIGIT_SIZE = 256;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...asked: unknown[]) {
      if (this.width !== DIGIT_SIZE) return Reflect.apply(getContext, this, asked) as RenderingContext;
      document.documentElement.dataset['refused'] = 'yes';
      return null;
    } as typeof getContext;
  });
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-refused', 'yes');
  await expect(page.locator('.still:visible')).toHaveCount(WORLD_IDS.length);
  await expect(html).not.toHaveAttribute('data-swarm');
  await expect(html).not.toHaveAttribute('data-current-world');
  await expect(page.getByRole('button')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('all shaders are compiling before the page waits for one of them', async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    const COMPLETION_STATUS = 0x91b1;
    const calls: string[] = [];
    const { prototype } = WebGL2RenderingContext;
    const { linkProgram, getProgramParameter, getProgramInfoLog, getUniformLocation } = prototype;
    prototype.linkProgram = function (program) {
      calls.push('compile');
      linkProgram.call(this, program);
    };
    prototype.getProgramParameter = function (program, name) {
      if (name !== COMPLETION_STATUS) calls.push('wait');
      return getProgramParameter.call(this, program, name) as unknown;
    };
    prototype.getProgramInfoLog = function (program) {
      calls.push('wait');
      return getProgramInfoLog.call(this, program);
    };
    prototype.getUniformLocation = function (program, name) {
      calls.push('wait');
      return getUniformLocation.call(this, program, name);
    };
    Object.assign(globalThis, { shaderCalls: calls });
  });
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  const calls = await page.evaluate(() => (globalThis as unknown as { shaderCalls: string[] }).shaderCalls);
  expect(calls.filter((call) => call === 'compile').length).toBeGreaterThan(1);
  expect(calls.indexOf('wait')).toBeGreaterThan(calls.lastIndexOf('compile'));
});

test('a jump to a world without a shape keeps the matter on screen, and then arrives', async ({ page }) => {
  await page.addInitScript(() => {
    const { postMessage } = Worker.prototype;
    const held: (() => void)[] = [];
    let isFirst = true;
    let isHolding = true;
    Worker.prototype.postMessage = function (this: Worker, message: unknown) {
      const send = () => postMessage.call(this, message);
      if (isHolding && !isFirst) held.push(send);
      else send();
      isFirst = false;
    } as typeof postMessage;
    Object.assign(globalThis, {
      sendHeldOrders() {
        isHolding = false;
        held.splice(0).forEach((send) => send());
      },
    });
  });
  const errors = collectErrors(page);
  const world = page.locator('html');
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.keyboard.press('End');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  await page.waitForTimeout(500);
  await expect(world).toHaveAttribute('data-current-world', 'card');
  await expect(world).toHaveAttribute('data-swarm', 'on');
  expect(await litShare(page)).toBeGreaterThan(0.01);
  await page.evaluate(() => (globalThis as unknown as { sendHeldOrders(): void }).sendHeldOrders());
  await expect(world).toHaveAttribute('data-current-world', 'drop');
  await expect.poll(() => litShare(page), { timeout: 15_000 }).toBeGreaterThan(0.01);
  expect(errors).toEqual([]);
});

test('the card looks the same before and after it comes to life', async ({ page, browser }, { project }) => {
  const quiet = await browser.newContext({ ...project.use, javaScriptEnabled: false });
  const before = await quiet.newPage();
  await before.goto('/');
  await before.evaluate(() => document.fonts.ready);
  const clip = (await before.locator('#card .stage').boundingBox())!;
  const drawn = await before.screenshot({ clip, scale: 'css' });
  await quiet.close();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await swarmReady(page);
  await expect(page.locator('#card .still')).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('canvas.swarm')).toHaveCSS('opacity', '1');
  const live = await page.screenshot({ clip, scale: 'css' });
  expect(await likeness(page, drawn, live)).toBeGreaterThan(0.7);
});
