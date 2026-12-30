import { expect, test, type Page } from '@playwright/test';
import { collectErrors, goToWorld, LIGHT_PAGE, swarmReady } from './support.ts';

const LOWEST_NOTE = 196;

const status = (page: Page) => page.getByRole('status');
const burst = (page: Page) => page.getByRole('button', { name: 'Burst the card' });

/** Notes the lowest partial of every bell, which is the note that is heard. */
async function listen(page: Page): Promise<() => Promise<number[]>> {
  await page.addInitScript(() => {
    const partials: { frequency: number }[] = [];
    Object.assign(globalThis, { partials });
    const recordings: number[] = [];
    Object.assign(globalThis, { recordings });
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when) {
      recordings.push(this.buffer!.duration);
      play.apply(this, when);
    };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      Object.assign(globalThis, { audio: this.context });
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
    const heard = await bells();
    expect(heard).toHaveLength(expected);
    heard.forEach((note) => expect(note).toBeGreaterThan(LOWEST_NOTE + 1));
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

const recordings = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { recordings: number[] }).recordings);
const lootFiles = (page: Page) =>
  page.evaluate(
    () => performance.getEntriesByType('resource').filter(({ name }) => name.endsWith('.mp3')).length,
  );
const audioState = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { audio: AudioContext }).audio.state);
const audioRests = (page: Page) => expect.poll(() => audioState(page), { timeout: 12_000 }).toBe('suspended');
/** Comes to the last world and waits until all of its links have landed. */
const watchLootFall = async (page: Page) => {
  const landings = await page.evaluateHandle(() => {
    const seen = { count: 0 };
    document.addEventListener('animationstart', ({ animationName }) => {
      if (animationName === 'land') seen.count++;
    });
    return seen;
  });
  await goToWorld(page, 'drop');
  await expect
    .poll(() => landings.evaluate(({ count }) => count))
    .toBe(await page.locator('.loot a').count());
};

test('loot wakes the audio, and is heard once by a visitor who has burst the card', async ({ page }) => {
  test.slow();
  const bells = await listen(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await burst(page).click();
  await expect.poll(async () => (await bells()).length).toBe(1);
  await audioRests(page);
  await watchLootFall(page);
  await expect.poll(async () => (await recordings(page)).length).toBe(1);
  await goToWorld(page, 'dustythready');
  await watchLootFall(page);
  expect(await recordings(page)).toHaveLength(1);
});

test('loot falls in silence, without a download, for a visitor who made no sound', async ({ page }) => {
  await listen(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await watchLootFall(page);
  expect(await recordings(page)).toEqual([]);
  expect(await lootFiles(page)).toBe(0);
});

test('the audio rests after the last sound, and wakes for the next', async ({ page }) => {
  const bells = await listen(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await burst(page).click();
  await expect.poll(async () => (await bells()).length).toBe(1);
  await audioRests(page);
  await burst(page).click();
  await expect.poll(async () => (await bells()).length).toBe(2);
  expect(await audioState(page)).toBe('running');
});

const pressed = [
  ['axonia', 'Fire a neuron'],
  ['gemumasuta', 'Throw the d20'],
  ['dustythready', 'Cut the cloth'],
  ['talks', 'Tap the mic'],
] as const;

for (const [world, name] of pressed) {
  test(`"${name}" is heard, and nothing is before it`, async ({ page }) => {
    const partials = await listen(page).then(
      () => () => page.evaluate(() => (globalThis as unknown as { partials: unknown[] }).partials.length),
    );
    await page.goto(LIGHT_PAGE);
    await swarmReady(page);
    await goToWorld(page, world);
    expect(await partials()).toBe(0);
    await page.getByRole('button', { name }).click();
    await expect.poll(partials).toBeGreaterThan(0);
  });
}

test('typing in the terminal is heard, key by key', async ({ page }) => {
  await listen(page);
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'claude-plus');
  await page.getByLabel('Type a command').press('r');
  await expect.poll(async () => (await recordings(page)).length).toBeGreaterThan(0);
  const afterOne = (await recordings(page)).length;
  await page.getByLabel('Type a command').press('o');
  await expect.poll(async () => (await recordings(page)).length).toBe(afterOne * 2);
});
