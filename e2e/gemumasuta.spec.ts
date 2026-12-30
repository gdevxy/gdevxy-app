import { expect, test, type Page } from '@playwright/test';
import {
  collectErrors,
  goToWorld,
  LIGHT_PAGE,
  listenToStatus,
  litShare,
  loadDice,
  swarmReady,
} from './support.ts';

const throwButton = (page: Page) => page.getByRole('button', { name: 'Throw the d20' });
const treasure = (page: Page) => page.getByRole('dialog', { name: 'The Unwritten Page' });

async function openGemumasuta(page: Page, result: number) {
  await loadDice(page, result);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'gemumasuta');
  return listenToStatus(page);
}

test('two quick presses on the die are one throw', async ({ page }) => {
  const errors = collectErrors(page);
  const said = await openGemumasuta(page, 14);
  const stage = (await page.locator('#gemumasuta .stage').boundingBox())!;
  const [x, y] = [stage.x + stage.width / 2, stage.y + stage.height / 2];
  await page.mouse.click(x, y);
  await page.mouse.click(x, y);
  await expect.poll(said, { timeout: 15_000 }).toEqual(['You rolled 14.']);
  await page.waitForTimeout(3000);
  expect(await said()).toEqual(['You rolled 14.']);
  await expect(treasure(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the button brings the die into view when it has scrolled away', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const said = await openGemumasuta(page, 14);
  await throwButton(page).evaluate((button) =>
    button.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  await throwButton(page).press('Enter');
  await expect(page.locator('#gemumasuta .stage')).toBeInViewport({ ratio: 0.95 });
  await expect.poll(said, { timeout: 15_000 }).toEqual(['You rolled 14.']);
});

test('one press is one throw, also for a visitor who leaves and comes straight back', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const said = await openGemumasuta(page, 14);
  await throwButton(page).evaluate((button) =>
    button.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  await throwButton(page).press('Enter');
  await goToWorld(page, 'axonia');
  await goToWorld(page, 'gemumasuta');
  await expect.poll(said).toEqual(['You rolled 14.']);
  await page.waitForTimeout(4000);
  expect(await said()).toEqual(['You rolled 14.']);
});

test('a press in the moment the page scrolls away still throws the die', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await openGemumasuta(page, 20);
  await throwButton(page).evaluate((button: HTMLButtonElement) => {
    document.querySelector('#claude-plus')!.scrollIntoView({ block: 'center', behavior: 'instant' });
    button.click();
  });
  await expect(treasure(page)).toBeVisible({ timeout: 15_000 });
});

test('a 1 makes the die collapse and recover', async ({ page }) => {
  test.slow();
  await loadDice(page, 1);
  await page.clock.install();
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'gemumasuta');
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.clock.runFor(1000);
  const stage = (await page.locator('#gemumasuta .stage').boundingBox())!;
  const reach = Math.min(stage.width, stage.height * 1.2) * 0.54;
  const middle = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 };
  const top = { x: middle.x - reach / 2, y: middle.y - reach * 0.75, width: reach, height: reach * 0.5 };
  const whole = await litShare(page, top);
  await throwButton(page).press('Enter');
  await page.clock.runFor(3300);
  await expect(page.locator('.status')).toHaveText('You rolled 1. It happens to the best.');
  expect(await litShare(page, top)).toBeLessThan(whole * 0.7);
  await page.clock.runFor(2500);
  expect(await litShare(page, top)).toBeGreaterThan(whole * 0.8);
});

test.describe('a 20', () => {
  test('drops an item that Escape puts away', async ({ page }) => {
    const said = await openGemumasuta(page, 20);
    await throwButton(page).press('Enter');
    await expect(treasure(page)).toBeVisible({ timeout: 15_000 });
    expect(await said()).toEqual(['You rolled 20. Loot: The Unwritten Page.']);
    await expect(treasure(page).getByRole('listitem')).toHaveCount(4);
    await expect(throwButton(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(treasure(page)).toHaveCount(0);
  });

  test('gives the focus back when the item is picked up from the keyboard', async ({ page }) => {
    await openGemumasuta(page, 20);
    await throwButton(page).press('Enter');
    await treasure(page).getByRole('button', { name: 'Pick it up' }).press('Enter');
    await expect(treasure(page)).toHaveCount(0);
    await expect(throwButton(page)).toBeFocused();
  });

  test('a press on the item throws nothing, and leaving takes it away', async ({ page }) => {
    const said = await openGemumasuta(page, 20);
    await throwButton(page).click();
    const name = treasure(page).getByText('The Unwritten Page');
    await expect(name).toBeVisible({ timeout: 15_000 });
    await treasure(page).evaluate((item) =>
      Promise.all(item.getAnimations().map(({ finished }) => finished)),
    );
    const { x, y, width, height } = (await name.boundingBox())!;
    // A click on the locator may scroll the page to the next section, which takes the item away.
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.waitForTimeout(500);
    await expect(treasure(page)).toBeVisible();
    expect(await said()).toHaveLength(1);
    await goToWorld(page, 'drop');
    await expect(treasure(page)).toHaveCount(0);
  });

  test.describe('on small and short windows', () => {
    for (const [width, height] of [
      [320, 640],
      [740, 360],
      [1280, 640],
    ] as const) {
      test(`the item fits at ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await openGemumasuta(page, 20);
        await throwButton(page).press('Enter');
        await expect(treasure(page)).toBeVisible({ timeout: 15_000 });
        await treasure(page).evaluate((item) =>
          Promise.all(item.getAnimations().map(({ finished }) => finished)),
        );
        const box = (await treasure(page).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        const status = (await page.locator('.status').boundingBox())!;
        expect(status.y + status.height).toBeLessThanOrEqual(box.y);
        if (width === 1280) {
          const { y, height: tall } = (await page.locator('#gemumasuta .stage').boundingBox())!;
          expect(box.y, 'the number on the die stays in view').toBeGreaterThan(y + tall / 2 + 30);
        }
        await treasure(page).getByRole('button', { name: 'Pick it up' }).click();
        await expect(treasure(page)).toHaveCount(0);
      });
    }
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the result is there at once', async ({ page }) => {
    const said = await openGemumasuta(page, 20);
    await throwButton(page).press('Enter');
    await expect(treasure(page)).toBeVisible();
    await expect.poll(said).toHaveLength(1);
  });
});

test('the result of a throw is said even when the visitor turns motion off meanwhile', async ({ page }) => {
  const said = await openGemumasuta(page, 14);
  await throwButton(page).press('Enter');
  await page.waitForTimeout(300);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(said).toEqual(['You rolled 14.']);
});

test('fewer particles wait until the item is picked up', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 700, height: 700 });
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window);
    let late = 0;
    Object.assign(globalThis, { frames: 0, slowness: 0 });
    window.requestAnimationFrame = (callback) =>
      next((now) => {
        const pace = globalThis as unknown as { frames: number; slowness: number };
        pace.frames++;
        callback(now + (late += pace.slowness));
      });
  });
  await loadDice(page, 20);
  await page.goto('/');
  await swarmReady(page);
  await goToWorld(page, 'gemumasuta');
  await throwButton(page).press('Enter');
  await expect(treasure(page)).toBeVisible({ timeout: 20_000 });
  const particles = async () => Number(await page.locator('canvas.swarm').getAttribute('data-particles'));
  const before = await particles();
  await page.evaluate(() => Object.assign(globalThis, { frames: 0, slowness: 50 }));
  const frames = () => page.evaluate(() => (globalThis as unknown as { frames: number }).frames);
  await expect.poll(frames, { timeout: 30_000 }).toBeGreaterThan(130);
  await expect(treasure(page)).toBeVisible();
  expect(await particles()).toBe(before);
  await page.keyboard.press('Escape');
  await expect.poll(particles, { timeout: 20_000 }).toBeLessThan(before);
});
