import { expect, test, type Locator, type Page } from '@playwright/test';
import { WORLD_IDS } from '../src/domain/stage/world-id.ts';
import { goToWorld, LIGHT_PAGE, loadDice, swarmReady, swipe } from './support.ts';

const TURN = 200;

const scrolled = (page: Page) => page.evaluate(() => scrollY);
/** Where the page is once it has stopped moving. A jump during a smooth scroll can swallow the next key. */
const atRest = async (page: Page) => {
  let last = -1;
  await expect
    .poll(async () => {
      const before = last;
      last = await scrolled(page);
      return last === before;
    })
    .toBe(true);
  return last;
};
const output = (page: Page) => page.getByRole('log', { name: 'Terminal output' });
const treasure = (page: Page) => page.getByRole('dialog', { name: 'The Unwritten Page' });

const open = async (page: Page) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
};

const middleOf = async (target: Locator) => {
  const { x, y, width, height } = (await target.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
};

const pointAt = async (page: Page, target: Locator) => {
  const { x, y } = await middleOf(target);
  await page.mouse.move(x, y);
};

/** The middle of the part that can be seen of the stage that shows most. */
const stageInSight = (page: Page) =>
  page.evaluate(() => {
    const seen = [...document.querySelectorAll<HTMLElement>('.world')].map((world) => {
      const { left, top, bottom, width } = world.querySelector('.stage')!.getBoundingClientRect();
      const [from, to] = [Math.max(0, top), Math.min(innerHeight, bottom)];
      return { world: world.id, height: to - from, x: left + width / 2, y: (from + to) / 2 };
    });
    return seen.reduce((best, stage) => (stage.height > best.height ? stage : best));
  });

const fillOutput = async (page: Page) => {
  await page.getByLabel('Type a command').evaluate((input: HTMLInputElement) => {
    for (let i = 0; i < 4; i++) {
      input.value = 'help';
      input.form!.requestSubmit();
    }
  });
  expect(await output(page).evaluate((log) => log.scrollHeight - log.clientHeight)).toBeGreaterThan(100);
};

const showTreasure = async (page: Page) => {
  await loadDice(page, 20);
  await open(page);
  await goToWorld(page, 'gemumasuta');
  await page.getByRole('button', { name: 'Throw the d20' }).press('Enter');
  await expect(treasure(page)).toBeVisible({ timeout: 15_000 });
};

const swipeUpOver = async (page: Page, target: Locator) => {
  const start = await scrolled(page);
  const { x, y } = await middleOf(target);
  await swipe(page, (distance) => ({ x, y: y + 80 - distance }));
  await expect.poll(() => scrolled(page), { message: String(target) }).toBeGreaterThan(start + 50);
};

/* oxlint-disable no-await-in-loop -- a visitor scrolls step by step */
test('the wheel goes from the top to the bottom of the page over the middle of every stage', async ({
  page,
}) => {
  test.slow();
  await open(page);
  const bottom = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const crossed = new Set<string>();
  for (let before = 0; before < bottom - 1; before = await scrolled(page)) {
    const { world, x, y } = await stageInSight(page);
    crossed.add(world);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, TURN);
    const goal = Math.min(bottom, before + TURN) - 1;
    await expect.poll(() => scrolled(page), { message: `over ${world}` }).toBeGreaterThanOrEqual(goal);
  }
  expect([...crossed]).toEqual([...WORLD_IDS]);
});

test('the wheel leaves a terminal that has more lines than it can show, in both directions', async ({
  page,
}) => {
  await open(page);
  await goToWorld(page, 'claude-plus');
  await fillOutput(page);
  const start = await scrolled(page);
  await pointAt(page, output(page));
  await page.mouse.wheel(0, TURN);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(start + TURN / 2);
  await goToWorld(page, 'claude-plus');
  await pointAt(page, output(page));
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, -TURN);
      return scrolled(page);
    })
    .toBeLessThan(start - TURN / 2);
});

test('the wheel turns the page over the item too', async ({ page }) => {
  await showTreasure(page);
  const start = await scrolled(page);
  await pointAt(page, treasure(page));
  await page.mouse.wheel(0, TURN);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(start + TURN / 2);
});

const pageDownFrom = async (page: Page, focused: Locator) => {
  await focused.focus();
  const start = await atRest(page);
  await page.keyboard.press('PageDown');
  await expect.poll(() => scrolled(page), { message: String(focused) }).toBeGreaterThan(start + TURN / 2);
  await atRest(page);
};

for (const isFull of [false, true]) {
  test(`the keyboard scrolls the page from ${isFull ? 'a full' : 'an empty'} terminal`, async ({ page }) => {
    await open(page);
    for (const focused of [output(page), page.getByLabel('Type a command')]) {
      await goToWorld(page, 'claude-plus');
      if (isFull) await fillOutput(page);
      await pageDownFrom(page, focused);
    }
  });
}

test('the keyboard scrolls the page from the item', async ({ page }) => {
  await showTreasure(page);
  await pageDownFrom(page, treasure(page).getByRole('button'));
});

test.describe('by touch', () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 915 } });

  test('a swipe scrolls the page over every stage', async ({ page }) => {
    await open(page);
    for (const world of WORLD_IDS.slice(0, -1)) {
      await goToWorld(page, world);
      await page.locator(`#${world} .stage`).evaluate((stage) => stage.scrollIntoView({ block: 'center' }));
      await swipeUpOver(page, page.locator(`#${world} .stage`));
    }
  });

  test('a swipe scrolls the page over a full terminal and over the item', async ({ page }) => {
    await showTreasure(page);
    await swipeUpOver(page, treasure(page));
    await goToWorld(page, 'claude-plus');
    await output(page).evaluate((log) => log.scrollIntoView({ block: 'center' }));
    await fillOutput(page);
    await swipeUpOver(page, output(page));
  });
});
/* oxlint-enable no-await-in-loop */

test('the way down leads to the first project', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.locator('.onward').click();
  await expect(page.locator('html')).toHaveAttribute('data-current-world', 'axonia');
  await expect(page.locator('#axonia h2')).toBeInViewport();
});

test('the way down moves, except with reduced motion', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  const moving = () => page.locator('.onward').evaluate((cue) => cue.getAnimations({ subtree: true }).length);
  expect(await moving()).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(moving).toBe(0);
});
