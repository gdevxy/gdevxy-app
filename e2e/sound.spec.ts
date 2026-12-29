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
  await expect.poll(async () => (await bells()).map(Math.round)).toEqual([LOWEST_NOTE]);
});

test('tapping fast raises the pitch', async ({ page }) => {
  const bells = await listen(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await burst(page).click();
  await expect.poll(async () => (await bells()).length).toBe(1);
  await burst(page).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  const heard = await bells();
  expect(heard).toHaveLength(3);
  expect(heard[2]).toBeGreaterThan(heard[0]!);
});

/** Keeps the audio from running, as a phone call does, until `giveBack` is called. */
const holdAudio = (page: Page) =>
  page.addInitScript(() => {
    let isHeld = true;
    let release: (() => void) | null = null;
    const released = new Promise<void>((resolve) => (release = resolve));
    Object.defineProperty(AudioContext.prototype, 'state', { get: () => (isHeld ? 'suspended' : 'running') });
    AudioContext.prototype.resume = () => released;
    Object.assign(globalThis, {
      giveBack: async (secondsLater: number) => {
        const now = performance.now.bind(performance);
        performance.now = () => now() + secondsLater * 1000;
        isHeld = false;
        release?.();
        await released;
      },
    });
  });

for (const [secondsLater, expected] of [
  [0, 1],
  [60, 0],
] as const) {
  test(`of three bursts without audio, ${expected} rings when it is back after ${secondsLater} seconds`, async ({
    page,
  }) => {
    const bells = await listen(page);
    await holdAudio(page);
    await page.goto(LIGHT_PAGE);
    await swarmReady(page);
    await burst(page).evaluate((button: HTMLButtonElement) => {
      for (let i = 0; i < 3; i++) button.click();
    });
    expect(await bells()).toEqual([]);
    await page.evaluate(
      (later) => (globalThis as unknown as { giveBack(later: number): Promise<void> }).giveBack(later),
      secondsLater,
    );
    expect(await bells()).toHaveLength(expected);
  });
}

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
