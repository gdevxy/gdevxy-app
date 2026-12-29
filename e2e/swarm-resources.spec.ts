import { expect, test } from '@playwright/test';
import { goToWorld, LIGHT_PAGE, swarmReady } from './support.ts';

test('replacing the swarm again and again compiles nothing anew and leaves nothing behind', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const programs = new Set<WebGLProgram>();
    const textures = new Set<WebGLTexture>();
    let [compiled, allocated] = [0, 0];
    const { createProgram, deleteProgram, createTexture, deleteTexture } = WebGL2RenderingContext.prototype;
    Object.assign(WebGL2RenderingContext.prototype, {
      createProgram(this: WebGL2RenderingContext) {
        const program = createProgram.call(this);
        programs.add(program);
        compiled++;
        return program;
      },
      deleteProgram(this: WebGL2RenderingContext, program: WebGLProgram) {
        programs.delete(program);
        deleteProgram.call(this, program);
      },
      createTexture(this: WebGL2RenderingContext) {
        const texture = createTexture.call(this);
        textures.add(texture);
        allocated++;
        return texture;
      },
      deleteTexture(this: WebGL2RenderingContext, texture: WebGLTexture) {
        textures.delete(texture);
        deleteTexture.call(this, texture);
      },
    });
    const count = () => ({ compiled, programs: programs.size, allocated, textures: textures.size });
    Object.assign(globalThis, { countResources: count });
  });
  interface Resources {
    readonly compiled: number;
    readonly programs: number;
    readonly allocated: number;
    readonly textures: number;
  }
  const count = () =>
    page.evaluate(() => (globalThis as unknown as { countResources(): Resources }).countResources());
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  const first = await count();
  expect(first.programs).toBeGreaterThan(0);
  let before = first;
  for (const reducedMotion of ['reduce', 'no-preference', 'reduce'] as const) {
    // oxlint-disable-next-line no-await-in-loop -- each change replaces the swarm of the one before
    await page.emulateMedia({ reducedMotion });
    const { allocated } = before;
    const isReplaced = async () => {
      before = await count();
      return before.allocated > allocated && before.textures === first.textures;
    };
    // oxlint-disable-next-line no-await-in-loop -- as above
    await expect.poll(isReplaced).toBe(true);
  }
  expect(before).toMatchObject({ compiled: first.compiled, programs: first.programs });
});

test('replacing the swarm keeps the focus where the visitor put it', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await goToWorld(page, 'gemumasuta');
  const button = page.getByRole('button', { name: 'Throw the d20' });
  await button.focus();
  const frame = () => page.evaluate(() => new Promise((drawn) => requestAnimationFrame(drawn)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await frame();
  await frame();
  await page.waitForTimeout(500);
  await swarmReady(page);
  await expect(button).toBeFocused();
});

test('a resize allocates the canvas once', async ({ page }) => {
  await page.goto(LIGHT_PAGE);
  await swarmReady(page);
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.swarm')!;
    const width = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')!;
    canvas.dataset['allocations'] = '0';
    Object.defineProperty(canvas, 'width', {
      configurable: true,
      get: () => width.get!.call(canvas),
      set: (value: number) => {
        canvas.dataset['allocations'] = String(Number(canvas.dataset['allocations']) + 1);
        width.set!.call(canvas, value);
      },
    });
  });
  await page.setViewportSize({ width: 600, height: 500 });
  const canvas = page.locator('canvas.swarm');
  await expect
    .poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width / element.height))
    .toBeCloseTo(600 / 500, 2);
  await page.waitForTimeout(300);
  await expect(canvas).toHaveAttribute('data-allocations', '1');
});
