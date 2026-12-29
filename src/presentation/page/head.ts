import type { Profile } from '../../domain/profile/profile.ts';
import { html, Markup } from './markup.ts';

const PICTURE = { path: 'og.png', width: 1200, height: 630 };

export function renderHead(profile: Profile, home: string): string {
  const { name, handle, role } = profile.person;
  const title = `${name} (${handle}) - ${role}`;
  const description = descriptionOf(profile);
  const picture = new URL(PICTURE.path, home).href;
  return html`<title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${home}" />
    <meta property="og:type" content="profile" />
    <meta property="og:url" content="${home}" />
    <meta property="og:site_name" content="${handle}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${picture}" />
    <meta property="og:image:width" content="${PICTURE.width}" />
    <meta property="og:image:height" content="${PICTURE.height}" />
    <meta property="og:image:alt" content="Visit card of ${name}, ${role}, made of glowing particles" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">
      ${dataMarkup(personData(profile, home, picture))}
    </script>`.source;
}

function descriptionOf({ person, projects }: Profile): string {
  const names = new Intl.ListFormat('en-GB').format(projects.map(({ name }) => name));
  return `${person.role} at ${person.employer}. ${person.tagline} Maker of ${names}.`;
}

const personData = ({ person, accounts }: Profile, home: string, image: string) => ({
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: person.name,
  alternateName: person.handle,
  url: home,
  image,
  jobTitle: person.role,
  worksFor: { '@type': 'Organization', name: person.employer },
  sameAs: accounts.map(({ href }) => href).filter((href) => href.startsWith('https:')),
});

const dataMarkup = (data: object) => new Markup(JSON.stringify(data).replaceAll('<', String.raw`\u003c`));
