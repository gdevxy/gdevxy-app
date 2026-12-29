import { expect, test, type Page } from '@playwright/test';
import { collectErrors, LIGHT_PAGE, swarmReady } from './support.ts';

const LOWEST_NOTE = 196;

const status = (page: Page) => page.getByRole('status');
const burst = (page: Page) => page.getByRole('button', { name: 'Burst the card' });

/** Notes the lowest partial of every bell, which is the note that is heard. */
async function listen(page: Page): Promise<() => Promise<number[]>> {
  await page.addInitScript(() => {
    const partials: { frequency: number }[] = [];
    Object.assign(globalThis, { partials });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      partials.push({ frequency: this.frequency.value });
      start.call(this, when);
    };
  });
  return () =>
    page.evaluate(() => {
      const { partials } = globalThis as unknown as { partials: { frequency: number }[] };
      const bells: number[] = [];
      for (let i = 0; i < partials.length; i += 4) {
        bells.push(Math.min(...partials.slice(i, i + 4).map(({ frequency }) => frequency)));
      }
      return bells;
    });
}

test('the card makes no sound before it is pressed, then one bell per burst', async ({ page }) => {
  const bells = await listen(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  expect(await bells()).toEqual([]);
  await burst(page).click();
  await expect(status(page)).toContainText('The card bursts');
  const heard = await bells();
  expect(heard).toHaveLength(1);
  expect(heard[0]).toBeCloseTo(LOWEST_NOTE, 1);
});

test('tapping fast raises the pitch', async ({ page }) => {
  const bells = await listen(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await burst(page).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  const [first, second] = await bells();
  expect(second).toBeGreaterThan(first!);
});

for (const [name, breakSound] of [
  ['is missing', () => Reflect.deleteProperty(globalThis, 'AudioContext')],
  [
    'is refused',
    () => {
      globalThis.AudioContext = function () {
        throw new DOMException('No', 'NotSupportedError');
      } as unknown as typeof AudioContext;
    },
  ],
] as const) {
  test(`the card still bursts where sound ${name}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript(breakSound);
    await page.goto(LIGHT_PAGE);
    await swarmReady(page);
    await burst(page).click();
    await expect(status(page)).toContainText('The card bursts');
    expect(errors).toEqual([]);
  });
}
