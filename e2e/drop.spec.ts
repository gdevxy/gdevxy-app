import { expect, test, type Page } from '@playwright/test';
import { profile } from '../src/content/profile.ts';
import { goToWorld, LIGHT_PAGE, swarmReady } from './support.ts';

const html = (page: Page) => page.locator('html');
const loot = (page: Page) => page.locator('#drop .loot a');
const labelOf = (page: Page, link: string) =>
  page
    .locator(link)
    .first()
    .evaluate((element) => {
      const { content, color } = getComputedStyle(element, '::after');
      return { content, color };
    });

const open = async (page: Page) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
};

test.describe('the links in the last section', () => {
  test('have the right addresses, in the order of the page', async ({ page }) => {
    await page.goto('/');
    expect(await loot(page).evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual([
      ...profile.accounts.map(({ href }) => href),
      ...profile.projects.map(({ links }) => links[0]!.href),
    ]);
  });

  test('can be clicked while they land', async ({ page }) => {
    await page.route('https://axonia.dev/', (route) => route.fulfill({ body: 'arrived' }));
    await open(page);
    await goToWorld(page, 'drop');
    const axonia = page.locator('#drop .loot a[href="https://axonia.dev"]');
    await expect(axonia).toHaveAttribute('data-landing', '');
    const { x, y, width, height } = (await axonia.boundingBox())!;
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.waitForURL('https://axonia.dev/');
  });

  test('land one after another without moving anything else', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      const landed: string[] = [];
      Object.assign(globalThis, { landed });
      document.addEventListener('animationstart', (event) => {
        if (event.animationName === 'land') landed.push((event.target as HTMLAnchorElement).href);
      });
    });
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    await goToWorld(page, 'drop');
    const landed = () => page.evaluate(() => (globalThis as unknown as { landed: string[] }).landed);
    await expect.poll(landed).toHaveLength(await loot(page).count());
    expect(await landed()).toEqual(
      await loot(page).evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href)),
    );
    expect(await height()).toBe(before);
  });

  test('stay still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await goToWorld(page, 'drop');
    await page.waitForTimeout(1200);
    await expect(page.locator('[data-landing]')).toHaveCount(0);
  });
});

test.describe('holding Alt', () => {
  test('shows what every link is called, and releasing it hides that', async ({ page }) => {
    await open(page);
    await page.keyboard.down('Alt');
    await expect(html(page)).toHaveAttribute('data-loot', 'on');
    expect(await labelOf(page, '.masthead [data-loot]')).toEqual({
      content: '"gdevxy@gmail.com" / ""',
      color: 'rgb(242, 197, 92)',
    });
    expect(await labelOf(page, '#gemumasuta [data-loot="site"]')).toEqual({
      content: '"Gemumasuta" / ""',
      color: 'rgb(195, 161, 255)',
    });
    expect(await labelOf(page, '#claude-plus [data-loot="install"]')).toEqual({
      content: '"claude-plus" / ""',
      color: 'rgb(143, 184, 255)',
    });
    expect(await labelOf(page, '#dustythready [data-loot="install"]')).toEqual({
      content: '"DustyThready" / ""',
      color: 'rgb(143, 184, 255)',
    });
    await page.keyboard.up('Alt');
    await expect(html(page)).not.toHaveAttribute('data-loot');
    expect((await labelOf(page, '.masthead [data-loot]')).content).toBe('none');
  });

  test('lights up the links of the last section, which already show their names', async ({ page }) => {
    await open(page);
    await goToWorld(page, 'drop');
    await expect(loot(page).last()).toHaveAttribute('data-landing', '');
    await expect(page.locator('[data-landing]')).toHaveCount(0);
    const shadow = () =>
      loot(page)
        .first()
        .evaluate((link) => getComputedStyle(link).boxShadow);
    expect(await shadow()).toBe('none');
    await page.keyboard.down('Alt');
    expect(await shadow()).toContain('rgb(242, 197, 92)');
    expect((await labelOf(page, '#drop .loot a')).content).toBe('none');
  });

  test('moves nothing', async ({ page }) => {
    await open(page);
    const places = () =>
      page
        .locator('a, h1, h2, p, button')
        .evaluateAll((all) =>
          all
            .filter((element) => !element.closest('.status'))
            .map((element) => JSON.stringify(element.getBoundingClientRect())),
        );
    const before = await places();
    await page.keyboard.down('Alt');
    await expect(html(page)).toHaveAttribute('data-loot', 'on');
    expect(await places()).toEqual(before);
  });

  test('covers no words with the names of the links', async ({ page }) => {
    await open(page);
    await page.keyboard.down('Alt');
    const covered = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.moves a:not(.button)')]
        .filter((link) => {
          const label = getComputedStyle(link, '::after');
          const top = link.getBoundingClientRect().top + parseFloat(label.top);
          const words = link.closest('.copy')!.querySelectorAll('.body, .aside');
          return [...words].some((word) => word.getBoundingClientRect().bottom > top);
        })
        .map((link) => link.dataset['name']),
    );
    expect(covered).toEqual([]);
  });

  test('ends when the window loses focus', async ({ page }) => {
    await open(page);
    await page.keyboard.down('Alt');
    await expect(html(page)).toHaveAttribute('data-loot', 'on');
    await page.evaluate(() => dispatchEvent(new Event('blur')));
    await expect(html(page)).not.toHaveAttribute('data-loot');
  });

  test('ends when Alt goes up under another name, as in the Alt+Shift switch of some Linux keyboards', async ({
    page,
  }) => {
    await open(page);
    await page.keyboard.down('Alt');
    await expect(html(page)).toHaveAttribute('data-loot', 'on');
    await page.evaluate(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Shift', altKey: true, shiftKey: true, bubbles: true }),
      );
      document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'Meta', shiftKey: true, bubbles: true }));
    });
    await expect(html(page)).not.toHaveAttribute('data-loot');
  });

  test('does nothing while typing', async ({ page }) => {
    await open(page);
    await page.getByLabel('Type a command').focus();
    await page.keyboard.down('Alt');
    await page.waitForTimeout(100);
    await expect(html(page)).not.toHaveAttribute('data-loot');
  });

  for (const target of ['link', 'label'] as const) {
    test(`and clicking a ${target} opens it instead of downloading it`, async ({ page }) => {
      await page.route('https://axonia.dev/', (route) => route.fulfill({ body: 'arrived' }));
      let downloads = 0;
      page.on('download', () => downloads++);
      await open(page);
      await goToWorld(page, 'axonia');
      const link = page.locator('#axonia [data-loot="site"]');
      await page.keyboard.down('Alt');
      const { x, y, height } = (await link.boundingBox())!;
      await page.mouse.click(x + 20, target === 'link' ? y + height / 2 : y + height + 5);
      await page.waitForURL('https://axonia.dev/', { timeout: 5000 });
      expect(downloads).toBe(0);
    });
  }
});

test('the hint about the key is there for a mouse only', async ({ page, isMobile }) => {
  await open(page);
  await goToWorld(page, 'drop');
  const hint = page.locator('.hint');
  if (isMobile) await expect(hint).toBeHidden();
  else await expect(hint).toHaveText(/^Hold (Alt|Option) to see what everything is called\.$/);
});

test('without JavaScript there is no hint', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/');
  await expect(page.locator('.hint')).toBeHidden();
  await page.close();
});
