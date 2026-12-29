import { expect, test, type Page } from '@playwright/test';
import { WORLD_IDS } from '../src/domain/stage/world-id.ts';
import { collectErrors, goToWorld, LIGHT_PAGE, listenToStatus, litShare, swarmReady } from './support.ts';

const hasWebgl2 = (page: Page) =>
  page.evaluate(() => {
    const context = document.createElement('canvas').getContext('webgl2');
    return Boolean(
      context?.getExtension('EXT_color_buffer_float') ?? context?.getExtension('EXT_color_buffer_half_float'),
    );
  });

test('the page works in this browser', async ({ page }) => {
  test.slow();
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if (!(await hasWebgl2(page))) {
    await page.waitForTimeout(1000);
    await expect(page.locator('.still:visible')).toHaveCount(WORLD_IDS.length);
    // A browser that runs out of graphics says so itself. The page has to stay complete.
    expect(errors.filter((error) => !error.startsWith('WebGL: context lost'))).toEqual([]);
    return;
  }

  await swarmReady(page);
  await goToWorld(page, 'drop');
  await goToWorld(page, 'card');
  const said = await listenToStatus(page);
  await page.getByRole('button', { name: 'Burst the card' }).click();
  await expect.poll(said).toContain('The card bursts and comes back together.');
  await goToWorld(page, 'claude-plus');
  await page.getByLabel('Type a command').fill('whoami');
  await page.getByLabel('Type a command').press('Enter');
  await expect(page.getByRole('log')).toContainText('Gabriel Dinant');
  // Before the picture, for which Playwright adds a style sheet that the policy of the page refuses in WebKit.
  expect(errors).toEqual([]);
  await expect.poll(() => litShare(page), { timeout: 15_000 }).toBeGreaterThan(0.01);
});

test('a click with Alt opens the link', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no Alt key');
  await page.route('https://axonia.dev/', (route) => route.fulfill({ body: 'arrived' }));
  await page.goto(LIGHT_PAGE);
  // The button that comes with the swarm moves the link aside.
  if (await hasWebgl2(page)) await swarmReady(page);
  await page.locator('#axonia [data-loot="site"]').click({ modifiers: ['Alt'] });
  await page.waitForURL('https://axonia.dev/');
});
