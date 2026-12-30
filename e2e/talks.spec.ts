import { expect, test } from '@playwright/test';
import { collectErrors, goToWorld, LIGHT_PAGE, swarmReady } from './support.ts';

test('the microphone answers its button and a press', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'talks');
  await page.getByRole('button', { name: 'Tap the mic' }).press('Enter');
  await expect(page.locator('.status')).toHaveText('The microphone is on.');
  await expect(page.locator('.status')).toBeEmpty({ timeout: 10_000 });
  await goToWorld(page, 'talks');
  await page.locator('#talks .stage').click();
  await expect(page.locator('.status')).toHaveText('The microphone is on.');
  expect(errors).toEqual([]);
});

test('the icon of a talk leads to its recording', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  const talk = page.locator('#talks li').first();
  await talk.scrollIntoViewIfNeeded();
  const icon = (await talk.locator('.medium').boundingBox())!;
  const href = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x!, y!)?.closest('a')?.href,
    [icon.x + icon.width / 2, icon.y + icon.height / 2],
  );
  expect(href).toBe('https://www.youtube.com/watch?v=ZZveOjzvTm8');
});
