import { expect, test } from 'vitest';
import type { Profile } from '../../domain/profile/profile.ts';
import { renderHead } from './head.ts';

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
  accounts: [
    { id: 'email', label: 'Email', href: 'mailto:ada@example.com', kind: 'account' },
    { id: 'github', label: 'GitHub', href: 'https://example.com/ada', kind: 'account' },
  ],
  projects: [
    { id: 'axonia', name: 'One', headline: '', body: '', links: [], action: '' },
    { id: 'gemumasuta', name: 'Two', headline: '', body: '', links: [], action: '' },
  ],
  contributions: [],
};
const home = 'https://example.org/';
const dataOf = (head: string) =>
  JSON.parse(head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]!);

test('says who and what in the title and the description', () => {
  const head = renderHead(profile, home);
  expect(head).toContain('<title>Ada Example (ada) - Engineer</title>');
  expect(head).toContain('Engineer at Example Works. Gardener. Maker of One and Two.');
});

test('uses full addresses for the canonical link and the picture', () => {
  const head = renderHead(profile, home);
  expect(head).toContain('<link rel="canonical" href="https://example.org/" />');
  expect(head).toContain('<meta property="og:image" content="https://example.org/og.png" />');
});

test('lists web profiles, not the email address, as the same person', () => {
  expect(dataOf(renderHead(profile, home))).toEqual({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Ada Example',
    alternateName: 'ada',
    url: home,
    image: 'https://example.org/og.png',
    jobTitle: 'Engineer',
    worksFor: { '@type': 'Organization', name: 'Example Works' },
    sameAs: ['https://example.com/ada'],
  });
});

test('text cannot leave its tag', () => {
  const name = '</script><b>"x"';
  const head = renderHead({ ...profile, person: { ...profile.person, name } }, home);
  expect(head).not.toContain('<b>');
  expect(head.match(/<\/script>/g)).toHaveLength(1);
  expect(dataOf(head).name).toBe(name);
});
