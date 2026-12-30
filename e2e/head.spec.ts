import { expect, test } from '@playwright/test';
import { profile } from '../src/content/profile.ts';
import { HOME } from '../src/content/site.ts';

test('names its one address, and says who this is', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Gabriel Dinant.*Staff Software Engineer/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.gdevxy.ch/');
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  for (const { name } of profile.projects) expect(description).toContain(name);
});

test('shares a picture of 1200x630 that exists', async ({ page }) => {
  await page.goto('/');
  const address = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(address).toBe(new URL('/og.png', HOME).href);
  const size = await page.evaluate(async (path) => {
    const picture = new Image();
    picture.src = path;
    await picture.decode();
    return [picture.naturalWidth, picture.naturalHeight];
  }, new URL(address!).pathname);
  expect(size).toEqual([1200, 630]);
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
  await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
});

test('describes Gabriel as a person with the profiles elsewhere', async ({ page }) => {
  await page.goto('/');
  const person = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(person).toMatchObject({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Gabriel Dinant',
    url: HOME,
    sameAs: [
      'https://www.linkedin.com/in/gabriel-dinant',
      'https://github.com/gdevxy',
      'https://www.youtube.com/@gdevxy',
    ],
  });
});

test('every file the head points to is served', async ({ page, request }) => {
  await page.goto('/');
  const paths = await page
    .locator('link[rel~="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
  expect(paths).toEqual(['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png']);
  const answers = await Promise.all(
    [...paths, '/robots.txt', '/sitemap.xml'].map((path) => request.get(path)),
  );
  expect(answers.map((answer) => answer.status())).toEqual([200, 200, 200, 200, 200]);
  expect(await answers.at(-1)!.text()).toContain(`<loc>${HOME}</loc>`);
});

test('asks Cloudflare, in the page as served, to leave every email address alone', async ({ request }) => {
  const page = await (await request.get('/')).text();
  const [before, rest] = page.split('<!--email_off-->');
  const [covered, after] = rest!.split('<!--/email_off-->');
  expect(covered).toContain('href="mailto:gdevxy@gmail.com"');
  expect(before! + after!).not.toMatch(/mailto:|gmail/);
});

test('sends the security headers, and has browsers ask again for every file', async ({ page, request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers).toMatchObject({
    'content-security-policy':
      "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'strict-transport-security': 'max-age=31536000',
  });
  await page.goto('/');
  const script = await page.locator('script[type="module"]').getAttribute('src');
  const answers = await Promise.all(
    ['/', script!, '/assets/from-another-deployment.css'].map((path) => request.get(path)),
  );
  expect(answers.map((answer) => answer.status())).toEqual([200, 200, 404]);
  for (const answer of answers) {
    expect(answer.headers()['cache-control']).toBe('public, max-age=0, must-revalidate');
  }
});

test('an old blog address answers 404, in style, with one way home', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (/Content.Security.Policy/i.test(message.text())) errors.push(message.text());
  });
  const answer = await page.goto('/blog/anything');
  expect(answer!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You see nothing here.');
  await expect(page.getByRole('link')).toHaveCount(1);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe(
    'rgb(8, 8, 12)',
  );
  expect(await page.locator('body').innerText()).not.toContain('\u2014');
  expect(errors).toEqual([]);
  await page.getByRole('link').click();
  await expect(page).toHaveURL('/');
});
