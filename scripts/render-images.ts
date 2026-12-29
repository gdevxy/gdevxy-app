/** Draws the icons from favicon.svg, and og.png from the built page. Needs a graphics card for the swarm. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser } from '@playwright/test';
import { preview } from 'vite';

const PUBLIC = join(import.meta.dirname, '../public');
const ICO_SIZES = [16, 32, 48];
const PORT = Number(process.env['IMAGE_PORT'] ?? 4174);

const FOR_SHARING = `
  .masthead nav, .masthead::before, .moves, .onward, .status { display: none !important; }
  .masthead { background: none !important; margin-top: 14px !important; }
  .masthead .handle { font-size: 34px !important; }
  .copy { padding-block: 76px 0 !important; }
  h1 { font-size: 168px !important; }
  .role { font-size: 40px !important; max-width: 20ch !important; margin-top: 34px !important; }
  .place { font-size: 24px !important; }
`;

async function drawIcon(browser: Browser, size: number, background: string, share: number): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const icon = readFileSync(join(PUBLIC, 'favicon.svg'), 'utf8');
  await page.setContent(`<style>
    body { margin: 0; height: 100vh; display: grid; place-items: center; background: ${background}; }
    svg { width: ${share * 100}%; }
  </style>${icon}`);
  const picture = await page.screenshot({ omitBackground: true });
  await page.close();
  return picture;
}

/** An ico file is a directory of sizes, followed by one png for each. */
function toIco(pictures: readonly { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pictures.length, 4);
  let offset = header.length + 16 * pictures.length;
  const entries = pictures.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...pictures.map(({ png }) => png)]);
}

async function drawSharingPicture(browser: Browser): Promise<Buffer> {
  const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'warn' });
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, bypassCSP: true });
  const page = await context.newPage();
  await page.goto(`http://localhost:${PORT}/`);
  await page.addStyleTag({ content: FOR_SHARING });
  await page.locator('html[data-swarm="on"]').waitFor({ state: 'attached' });
  await page.waitForTimeout(4000);
  const picture = await page.screenshot();
  await context.close();
  await server.close();
  return picture;
}

const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal'] });
const pngs = await Promise.all(ICO_SIZES.map((size) => drawIcon(browser, size, 'transparent', 1)));
writeFileSync(
  join(PUBLIC, 'favicon.ico'),
  toIco(ICO_SIZES.map((size, index) => ({ size, png: pngs[index]! }))),
);
writeFileSync(join(PUBLIC, 'apple-touch-icon.png'), await drawIcon(browser, 180, '#08080c', 0.8));
writeFileSync(join(PUBLIC, 'og.png'), await drawSharingPicture(browser));
await browser.close();
