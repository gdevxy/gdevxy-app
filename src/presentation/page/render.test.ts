import { expect, test } from 'vitest';
import type { Profile } from '../../domain/profile/profile.ts';
import { WORLD_IDS } from '../../domain/stage/world-id.ts';
import { COMMANDS } from '../../domain/terminal/commands.ts';
import { renderPage } from './render.ts';

const profile: Profile = {
  person: {
    name: 'Ada Example',
    handle: 'ada',
    role: 'Engineer',
    employer: 'Example Works',
    tagline: 'Gardener.',
    place: 'Somewhere',
    born: new Date('1986-12-09T14:04:00+01:00'),
  },
  accounts: [{ id: 'email', label: 'Email', href: 'mailto:ada@example.com', kind: 'account' }],
  projects: (['axonia', 'gemumasuta', 'claude-plus', 'dustythready'] as const).map((id) => ({
    id,
    name: `Name of ${id}`,
    headline: `Headline of ${id}`,
    body: `Body of ${id}`,
    links: [
      { label: `Site of ${id}`, href: `https://example.com/${id}`, kind: 'site' },
      { label: `Install ${id}`, href: `https://example.com/${id}/install`, kind: 'install' },
    ],
    action: `Play with ${id}`,
  })),
  contributions: [
    {
      kind: 'talk',
      title: 'A talk',
      href: 'https://example.com/talk',
      minutes: 25,
      where: 'A stage',
      date: '2026',
      partner: 'Bo Example',
    },
    {
      kind: 'post',
      title: 'A post',
      href: 'https://example.com/post',
      minutes: 5,
      where: 'A blog',
      date: 'May 2025',
    },
  ],
};
const page = renderPage(profile);
const count = (pattern: RegExp) => page.match(pattern)?.length ?? 0;
const namesIn = (section: string) => [...section.matchAll(/data-name="([^"]+)"/g)].map((match) => match[1]);
const sectionOf = (id: string) =>
  page.match(new RegExp(`<section[^>]*data-world="${id}"[\\s\\S]*?</section>`))?.[0] ?? '';

test('has no em dash', () => expect(page).not.toContain('\u2014'));

test('asks Cloudflare to leave the email addresses alone', () => {
  expect(page).toMatch(/^<!--email_off-->[\s\S]*<!--\/email_off-->$/);
});

test('escapes text and attributes', () => {
  const hostile = renderPage({
    ...profile,
    person: { ...profile.person, name: '<b>x</b>' },
    accounts: [{ id: 'email', label: 'Email', href: 'mailto:"><i>', kind: 'account' }],
  });
  expect(hostile).toContain('&lt;b&gt;x&lt;/b&gt;');
  expect(hostile).not.toContain('<b>');
  expect(hostile).not.toContain('<i>');
});

test('has one h1, and one h2 per later section', () => {
  expect([count(/<h1[ >]/g), count(/<h2[ >]/g)]).toEqual([1, 6]);
});

test('has one section per world, in order', () => {
  expect([...page.matchAll(/<section[^>]*data-world="([^"]+)"/g)].map((match) => match[1])).toEqual([
    ...WORLD_IDS,
  ]);
});

test('the first drawing of the card shows what is printed on it, name in two lines', () => {
  const drawing = sectionOf('card').match(/<svg[^>]*class="still"[\s\S]*?<\/svg>/)?.[0] ?? '';
  const words = [...drawing.matchAll(/<text[^>]*>([^<]*)</g)].map((match) => match[1]);
  const { name, handle, role } = profile.person;
  expect(words).toEqual([handle, ...name.split(' '), role]);
});

test.each(WORLD_IDS)('%s has a stage with a still, and copy', (id) => {
  expect(sectionOf(id)).toMatch(/class="copy"/);
  expect(sectionOf(id)).toMatch(/class="stage"[^>]*>\s*<svg[^>]*class="still"[^>]*aria-hidden="true"/);
});

test('every world but the drop has one action', () => {
  expect([...page.matchAll(/<button[^>]*data-action="([^"]+)"/g)].map((match) => match[1])).toEqual(
    WORLD_IDS.filter((id) => id !== 'drop'),
  );
});

test('shows a project with its text, aside and links', () => {
  const [first, ...others] = profile.projects;
  const section = renderPage({ ...profile, projects: [{ ...first!, aside: 'Made at night.' }, ...others] });
  for (const text of ['Name of axonia', 'Headline of axonia', 'Body of axonia', 'Made at night.'])
    expect(section).toContain(text);
  expect(section).toMatch(/href="https:\/\/example.com\/axonia"[^>]*data-loot="site"/);
  expect(section).toMatch(/href="https:\/\/example.com\/axonia\/install"[^>]*data-loot="install"/);
});

test('tells which contribution is watched and which is read, for how long, and with whom', () => {
  const [talk = '', post = ''] = sectionOf('talks').match(/<li>[\s\S]*?<\/li>/g) ?? [];
  for (const text of [
    'Watch, 25 min',
    'A stage, 2026',
    'With Bo Example',
    '<a href="https://example.com/talk">',
  ])
    expect(talk).toContain(text);
  for (const text of ['Read, 5 min', 'A blog, May 2025', '<a href="https://example.com/post">'])
    expect(post).toContain(text);
  expect(post).not.toContain('With');
  for (const item of [talk, post]) expect(item).toMatch(/<svg class="medium"[^>]*aria-hidden="true"/);
});

test('an account in the masthead has an icon and keeps its name', () => {
  const masthead = page.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
  expect(masthead).toMatch(
    /<a href="mailto:ada@example.com"[^>]*>\s*<svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>\s*<span class="label">Email<\/span>/,
  );
});

test('the first section shows the way down to the next one', () => {
  expect(sectionOf('card')).toMatch(/<a class="onward" href="#axonia"/);
  expect(count(/class="onward"/g)).toBe(1);
});

test.each(['axonia', 'gemumasuta', 'dustythready'])(
  'the first link of %s has a logo, hidden from readers',
  (id) => {
    expect(sectionOf(id)).toMatch(
      /<a href="[^"]+"[^>]*>\s*<svg class="logo"[^>]*aria-hidden="true"[\s\S]*?<\/svg>\s*Site of/,
    );
    expect(sectionOf(id).match(/class="logo"/g)).toHaveLength(1);
  },
);

test('a project without a logo has a plain link', () => {
  expect(sectionOf('claude-plus')).not.toContain('class="logo"');
});

test('a link to an installation says what it installs', () => {
  const [first, ...others] = profile.projects;
  const installable = {
    ...first!,
    links: [{ label: 'Install me', href: 'https://example.com/#install', kind: 'install' as const }],
  };
  const section = renderPage({ ...profile, projects: [installable, ...others] });
  expect(section).toContain('data-loot="install" data-name="Name of axonia"');
  expect(section).toContain('Install me<span class="spoken">, Name of axonia</span>');
});

test('the drop leaves every account and one link per project', () => {
  expect([...sectionOf('drop').matchAll(/href="([^"]+)"/g)].map((match) => match[1])).toEqual([
    'mailto:ada@example.com',
    ...profile.projects.map((project) => `https://example.com/${project.id}`),
  ]);
});

test('the drop names only the site of an installation, whose address is long', () => {
  const [first, ...others] = profile.projects;
  const href = 'https://www.example.com/a/long/way/to#install';
  const installable = { ...first!, links: [{ label: 'Install me', href, kind: 'install' as const }] };
  const section = renderPage({ ...profile, projects: [installable, ...others] });
  expect(section).toContain(`<a href="${href}"`);
  expect(section).toContain('<span class="address">example.com</span>');
});

test('has one status region, and a terminal with a labelled input, a log and every command', () => {
  expect(count(/role="status"/g)).toBe(1);
  const terminal = sectionOf('claude-plus');
  expect(terminal).toMatch(/<label[^>]*for="terminal-input"/);
  expect(terminal).toMatch(/<input[^>]*id="terminal-input"/);
  expect(terminal).toMatch(/<div[^>]*id="terminal-output"[^>]*role="log"/);
  expect([...page.matchAll(/data-command="([^"]+)"/g)].map((match) => match[1])).toEqual([...COMMANDS]);
});

test('the drawn terminal names the bars of the live one, and claims no figures', () => {
  const drawing = sectionOf('claude-plus').match(/<svg[\s\S]*?<\/svg>/)?.[0] ?? '';
  const words = [...drawing.matchAll(/<text[^>]*>([^<]*)</g)].map((match) => match[1]);
  expect(words.slice(-3)).toEqual(['particles', 'frame', 'scroll']);
  expect(drawing).not.toMatch(/tokens|cache|plan/);
});

test('is the same on every build', () => expect(renderPage(profile)).toBe(page));

test('every link that can be picked up has the name of an item', () => {
  expect(count(/data-loot="/g)).toBe(count(/data-name="/g));
  expect(namesIn(sectionOf('card'))).toEqual(['ada@example.com']);
  expect(namesIn(sectionOf('axonia'))).toEqual(['Name of axonia', 'Name of axonia']);
});

test('the last section says how to see the names', () => {
  expect(sectionOf('drop')).toMatch(/Hold <kbd>Alt<\/kbd>/);
});
