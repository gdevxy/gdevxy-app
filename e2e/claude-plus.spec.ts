import { expect, test, type Page } from '@playwright/test';
import { collectErrors, goToWorld, LIGHT_PAGE, litShare, swarmReady } from './support.ts';

const output = (page: Page) => page.getByRole('log', { name: 'Terminal output' });
const lines = (page: Page) => output(page).locator('p');
const prompt = (page: Page) => page.getByLabel('Type a command');
const command = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Commands' }).getByRole('button', { name });

async function run(page: Page, input: string) {
  await prompt(page).fill(input);
  await prompt(page).press('Enter');
}

const openTerminal = async (page: Page) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'claude-plus');
};

test('greets, and answers a typed command without leaving the page', async ({ page }) => {
  await openTerminal(page);
  await expect(lines(page)).toHaveCount(1);
  await expect(lines(page)).toContainText('Try help');
  await run(page, 'whoami');
  await expect(output(page)).toContainText('Gabriel Dinant');
  await expect(output(page)).toContainText('gdevxy@gmail.com');
  await expect(lines(page).last()).toBeInViewport();
  await expect(prompt(page)).toHaveValue('');
  expect(new URL(page.url()).search).toBe('?particles=10000');
});

test('the terminal keeps its size and its place while its output grows', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await openTerminal(page);
  const place = () =>
    page.locator('#claude-plus').evaluate((section: HTMLElement) => {
      const { offsetTop, offsetHeight } = section.querySelector<HTMLElement>('.terminal')!;
      return { offsetTop, offsetHeight, room: section.offsetHeight };
    });
  const before = await place();
  for (const name of ['help', 'install', 'projects', 'cost']) {
    // oxlint-disable-next-line no-await-in-loop -- one command after another
    await command(page, name).click();
  }
  expect(await place()).toEqual(before);
});

test('every command has a button, which leaves the keyboard of a phone closed', async ({ page }) => {
  await openTerminal(page);
  await command(page, 'help').click();
  await expect(lines(page)).toHaveCount(9);
  await command(page, 'roll').click();
  await expect(output(page)).toContainText(/You rolled ([1-9]|1\d|20)\./);
  await expect(prompt(page)).not.toBeFocused();
  await command(page, 'clear').click();
  await expect(lines(page)).toHaveCount(0);
});

test('/played tells the age, and fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await openTerminal(page);
  await run(page, '/played');
  await expect(output(page)).toContainText(/Level \d+\. No rested XP\./);
  const [content, room] = await output(page).evaluate((log) => [log.scrollWidth, log.clientWidth]);
  expect(content).toBe(room);
  await expect(command(page, 'played')).toHaveCount(0);
});

test('cost shows what the page measures', async ({ page }) => {
  await openTerminal(page);
  await command(page, 'cost').click();
  await expect(output(page)).toContainText('particles: 10000');
  await expect(output(page)).toContainText(/frame time: \d+\.\d ms/);
  await expect(output(page)).toContainText(/bytes loaded: [1-9]\d{4,}/);
});

test('markup in a command stays text', async ({ page }) => {
  const errors = collectErrors(page);
  let dialogs = 0;
  page.on('dialog', (dialog) => {
    dialogs++;
    void dialog.dismiss();
  });
  await openTerminal(page);
  const markup = '<img src=x onerror=alert(1)>';
  await run(page, markup);
  await expect(output(page)).toContainText(`command not found: ${markup}. Try help.`);
  await expect(output(page).locator('img')).toHaveCount(0);
  expect(dialogs).toBe(0);
  expect(errors.filter((error) => !error.includes('404'))).toEqual([]);
});

test('the output keeps its last 50 lines', async ({ page }) => {
  await openTerminal(page);
  await prompt(page).evaluate((input: HTMLInputElement) => {
    for (let i = 0; i < 60; i++) {
      input.value = 'roll';
      input.form!.requestSubmit();
    }
  });
  await expect(lines(page)).toHaveCount(50);
});

test('the arrows bring earlier commands back', async ({ page }) => {
  await openTerminal(page);
  await run(page, 'whoami');
  await run(page, 'roll');
  await prompt(page).press('ArrowUp');
  await prompt(page).press('ArrowUp');
  await expect(prompt(page)).toHaveValue('whoami');
  await prompt(page).press('ArrowDown');
  await expect(prompt(page)).toHaveValue('roll');
  await prompt(page).press('ArrowDown');
  await expect(prompt(page)).toHaveValue('');
});

test('copies the install command', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openTerminal(page);
  await command(page, 'install').click();
  await output(page).getByRole('button', { name: 'Copy' }).click();
  await expect(lines(page).last()).toHaveText('Copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'brew install gdevxy/tap/claude-plus',
  );
});

test('selects the install command when copying is refused', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException('No', 'NotAllowedError'));
  });
  await openTerminal(page);
  await command(page, 'install').click();
  await output(page).getByRole('button', { name: 'Copy' }).click();
  await expect(lines(page).last()).toHaveText('Press Ctrl+C or Cmd+C to copy.');
  expect(await page.evaluate(() => String(getSelection()))).toBe('brew install gdevxy/tap/claude-plus');
});

test('the button of the world puts the cursor in the prompt, in view', async ({ page }) => {
  await openTerminal(page);
  await page.locator('[data-action="claude-plus"]').click();
  await expect(prompt(page)).toBeFocused();
  await expect(prompt(page)).toBeInViewport();
});

test('the prompt shows the focus as every other control does', async ({ page }) => {
  await openTerminal(page);
  await prompt(page).focus();
  await expect(prompt(page)).toHaveCSS('outline', '3px solid rgb(229, 139, 108)');
});

test('typing does not make a phone zoom in', async ({ page }) => {
  await openTerminal(page);
  const size = await prompt(page).evaluate((input) => parseFloat(getComputedStyle(input).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
});

for (const [width, height] of [
  [1440, 900],
  [820, 1180],
  [412, 915],
  [740, 360],
] as const) {
  test(`matter frames the terminal and everything in it fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(LIGHT_PAGE);
    await swarmReady(page);
    const terminal = page.locator('.terminal');
    await terminal.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await expect(page.locator('html')).toHaveAttribute('data-current-world', 'claude-plus');
    const box = (await terminal.boundingBox())!;
    const [titleHeight, barsHeight] = await terminal.evaluate((element) => {
      const { paddingTop, paddingBottom } = getComputedStyle(element);
      return [parseFloat(paddingTop), parseFloat(paddingBottom)];
    });
    const bars = { ...box, y: box.y + box.height - barsHeight!, height: barsHeight! };
    const title = { x: box.x + box.width * 0.3, y: box.y, width: box.width * 0.4, height: titleHeight! };
    const above = { ...title, y: box.y - 24, height: 16 };
    await expect.poll(() => litShare(page, bars), { timeout: 15_000 }).toBeGreaterThan(0.2);
    await expect.poll(() => litShare(page, title), { timeout: 15_000 }).toBeGreaterThan(0.08);
    if (above.y > 80) await expect.poll(() => litShare(page, above), { timeout: 15_000 }).toBeLessThan(0.05);
    const buttons = await page.locator('[data-command]').all();
    const edges = await Promise.all(buttons.map((button) => button.boundingBox()));
    edges.forEach((edge) => expect(edge!.y + edge!.height).toBeLessThanOrEqual(bars.y + 1));
    expect((await output(page).boundingBox())!.height).toBeGreaterThanOrEqual(72);
  });
}

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('answers, and says that there is no frame time', async ({ page }) => {
    await openTerminal(page);
    await command(page, 'cost').click();
    await expect(output(page)).toContainText('frame time: none, nothing moves');
  });
});
