import { expect, test, type Page } from '@playwright/test';
import { goToWorld, LIGHT_PAGE, listenToStatus, swarmReady } from './support.ts';

const REACHED = 'The signal reached all 40 people.';

async function openAxonia(page: Page) {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'axonia');
  return listenToStatus(page);
}

test('a press on the network sends a signal that reaches everyone', async ({ page }) => {
  const said = await openAxonia(page);
  const stage = (await page.locator('#axonia .stage').boundingBox())!;
  await page.mouse.click(stage.x + stage.width / 2, stage.y + stage.height / 2);
  await expect.poll(said, { timeout: 15_000 }).toEqual([REACHED]);
});

test('the button works from the keyboard', async ({ page }) => {
  const said = await openAxonia(page);
  await page.getByRole('button', { name: 'Fire a neuron' }).press('Enter');
  await expect.poll(said, { timeout: 15_000 }).toEqual([REACHED]);
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the network lights up at once and rests again', async ({ page }) => {
    const said = await openAxonia(page);
    await page.getByRole('button', { name: 'Fire a neuron' }).focus();
    const picture = () => page.locator('canvas.swarm').screenshot();
    await expect(page.locator('canvas.swarm')).toHaveCSS('opacity', '1');
    await expect(page.locator('#axonia .still')).toHaveCSS('visibility', 'hidden');
    const dark = await picture();
    await page.getByRole('button', { name: 'Fire a neuron' }).press('Enter');
    await expect.poll(said).toEqual([REACHED]);
    expect((await picture()).equals(dark)).toBe(false);
    await expect(page.locator('.status')).toBeEmpty({ timeout: 10_000 });
    await expect.poll(async () => (await picture()).equals(dark), { timeout: 10_000 }).toBe(true);
  });
});
