import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { profile } from '../src/content/profile.ts';
import { WORLD_IDS } from '../src/domain/stage/world-id.ts';

test.use({ javaScriptEnabled: false });
test.beforeEach(({ page }) => page.goto('/'));

const links = [
  ...profile.accounts,
  ...profile.projects.flatMap((project) => project.links),
  ...profile.contributions,
];

test('shows who Gabriel is and every link', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1, name: 'Gabriel Dinant' })).toBeVisible();
  await expect(page.getByText('Staff Software Engineer at Migros Online. Community builder.')).toBeVisible();
  await expect(page.getByText('Lausanne, Switzerland')).toBeVisible();
  await Promise.all(links.map(({ href }) => expect(page.locator(`a[href="${href}"]`).first()).toBeVisible()));
});

for (const size of [null, { width: 320, height: 640 }, { width: 820, height: 1180 }]) {
  test(`the first screen needs no scrolling at ${size ? `${size.width}x${size.height}` : 'project size'}`, async ({
    page,
  }) => {
    if (size) await page.setViewportSize(size);
    const essentials = [
      page.getByRole('heading', { level: 1 }),
      page.getByText('Staff Software Engineer at'),
      page.getByText('Lausanne, Switzerland'),
      page.getByRole('link', { name: 'Get in touch' }),
    ];
    await Promise.all(essentials.map((essential) => expect(essential).toBeInViewport({ ratio: 1 })));
  });
}

for (const [width, height] of [
  [720, 450],
  [667, 375],
  [740, 360],
  [640, 360],
  [844, 390],
  [799, 600],
] as const) {
  test(`the masthead covers neither the name nor "Get in touch" at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const masthead = (await page.getByRole('banner').boundingBox())!;
    const essentials = [
      page.getByRole('heading', { level: 1 }),
      page.getByRole('link', { name: 'Get in touch' }),
    ];
    await Promise.all(essentials.map((essential) => expect(essential).toBeInViewport({ ratio: 1 })));
    const boxes = await Promise.all(essentials.map((essential) => essential.boundingBox()));
    boxes.forEach((box) => expect(box!.y).toBeGreaterThanOrEqual(masthead.y + masthead.height));
  });
}

for (const [width, height] of [
  [320, 256],
  [500, 520],
  [640, 360],
] as const) {
  test(`the name starts below the masthead, and the card has room, at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const masthead = (await page.getByRole('banner').boundingBox())!;
    const name = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    const drawing = (await page.locator('#card .still').boundingBox())!;
    expect(name.y).toBeGreaterThanOrEqual(masthead.y + masthead.height);
    expect(drawing.height).toBeGreaterThanOrEqual(100);
  });
}

for (const [width, height] of [
  [320, 640],
  [360, 640],
  [390, 664],
  [412, 915],
  [820, 1180],
  [740, 360],
  [1024, 768],
  [1280, 640],
  [1440, 900],
  [2560, 1300],
] as const) {
  test(`the way down is in sight and covers nothing at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const onward = page.locator('.onward');
    await expect(onward).toBeInViewport({ ratio: 1 });
    const cue = (await onward.boundingBox())!;
    const others = await page
      .locator('#card :is(h1, .role, .place, .button:visible)')
      .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
    for (const { left, right, top, bottom } of others) {
      const apart =
        right <= cue.x || left >= cue.x + cue.width || bottom <= cue.y || top >= cue.y + cue.height;
      expect(apart).toBe(true);
    }
  });
}

for (const width of [320, 360, 390, 412]) {
  test(`the buttons of the card share a line with room to spare at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    const row = (await page.locator('#card .moves').boundingBox())!;
    const contact = (await page.locator('#card .moves > :first-child').boundingBox())!;
    const burst = (await page.locator('#card .moves > :last-child').boundingBox())!;
    expect(burst.y).toBe(contact.y);
    expect(row.x + row.width - (burst.x + burst.width)).toBeGreaterThanOrEqual(1);
  });
}

for (const width of [320, 412, 820, 1100, 1200, 1280, 1366, 1440]) {
  test(`the links of the last section stay on screen and apart at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const boxes = await page
      .locator('.loot a')
      .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
    for (const [index, one] of boxes.entries()) {
      expect(one.right).toBeLessThanOrEqual(width);
      for (const other of boxes.slice(index + 1)) {
        const apart =
          one.right <= other.left ||
          other.right <= one.left ||
          one.bottom <= other.top ||
          other.bottom <= one.top;
        expect(apart).toBe(true);
      }
    }
  });
}

for (const width of [1100, 1440]) {
  test(`the accounts lie side by side in the last section at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const boxes = await page
      .locator('.loot [data-loot="account"]')
      .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
    const lowestTop = Math.max(...boxes.map(({ top }) => top));
    const highestBottom = Math.min(...boxes.map(({ bottom }) => bottom));
    expect(lowestTop).toBeLessThan(highestBottom);
  });
}

test('the accounts can be tapped, by name, at every width', async ({ page }) => {
  for (const width of [320, 412, 820, 1440]) {
    /* oxlint-disable no-await-in-loop -- one page has one size at a time */
    await page.setViewportSize({ width, height: 800 });
    for (const { label } of profile.accounts) {
      const account = page.getByRole('banner').getByRole('link', { name: label, exact: true });
      const box = (await account.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      await expect(account.locator('svg')).toBeVisible();
    }
    /* oxlint-enable no-await-in-loop */
  }
});

for (const width of [320, 600, 720, 820, 900, 1024, 1199, 1200, 1280, 1440]) {
  test(`what the page says leaves the masthead free at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const status = page.locator('.status');
    await status.evaluate((line) => {
      line.textContent = 'Cut. The cloth falls to dust and weaves itself back.';
    });
    const said = (await status.boundingBox())!;
    const accounts = (await page.locator('.masthead nav').boundingBox())!;
    const handle = (await page.locator('.masthead .handle').boundingBox())!;
    const isBelow = said.y >= accounts.y + accounts.height;
    const isBetween = said.x >= handle.x + handle.width && said.x + said.width <= accounts.x;
    expect(isBelow || isBetween, JSON.stringify({ said, accounts, handle })).toBe(true);
    expect(said.width).toBeGreaterThanOrEqual(200);
  });
}

test('"Get in touch" opens an email', async ({ page }) => {
  await expect(page.getByRole('link', { name: 'Get in touch' })).toHaveAttribute(
    'href',
    'mailto:gdevxy@gmail.com',
  );
});

for (const width of [320, 412, 820, 1440]) {
  test(`keeps all text inside, and does not scroll sideways, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.mouse.move(width / 2, 300);
    await page.mouse.wheel(400, 0);
    const { scrolled, widest, furthest } = await page.evaluate(() => ({
      scrolled: window.scrollX,
      widest: document.documentElement.scrollWidth,
      furthest: Math.max(
        ...[...document.querySelectorAll('a, h1, h2, p')].map((text) => text.getBoundingClientRect().right),
      ),
    }));
    expect(scrolled).toBe(0);
    expect(widest).toBeLessThanOrEqual(width);
    expect(furthest).toBeLessThanOrEqual(width);
  });
}

test('offers nothing that needs JavaScript, and shows the drawings instead', async ({ page }) => {
  await expect(page.locator('button:visible, input:visible')).toHaveCount(0);
  await expect(page.locator('.still:visible')).toHaveCount(WORLD_IDS.length);
});

test('every world fills the screen', async ({ page }) => {
  const heights = await page
    .locator('section[data-world]')
    .evaluateAll((sections) =>
      sections.map((section) => section.getBoundingClientRect().height / window.innerHeight),
    );
  expect(heights).toHaveLength(WORLD_IDS.length);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(0.999);
});

test('the skip link moves focus to the main content', async ({ page }) => {
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

test.describe('accessibility', () => {
  test.use({ javaScriptEnabled: true });

  test('axe finds no violation, with and without the swarm', async ({ page }) => {
    const violations = async () => (await new AxeBuilder({ page }).analyze()).violations;
    expect(await violations()).toEqual([]);
    await page.evaluate(() => document.documentElement.setAttribute('data-swarm', 'on'));
    await expect(page.getByLabel('Type a command')).toBeVisible();
    expect(await violations()).toEqual([]);
  });
});
