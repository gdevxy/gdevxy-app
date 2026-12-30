import type { Account, Contribution, Link, Person, Profile, Project } from '../../domain/profile/profile.ts';
import { WORLD_IDS, type WorldId } from '../../domain/stage/world-id.ts';
import { ACCOUNT_ICONS, chevrons, LOGOS, MEDIUM_ICONS } from './icons.ts';
import { html, type Markup } from './markup.ts';
import { stillFor } from './stills.ts';
import { terminal } from './terminal.ts';

/** The comments keep Cloudflare from replacing email addresses with a script that decodes them. */
export function renderPage(profile: Profile): string {
  return html`<!--email_off--><a class="skip-link" href="#main">Skip to content</a>
    ${header(profile)}
    <main id="main" tabindex="-1">
      ${card(profile)} ${profile.projects.map((project) => projectWorld(project, profile.person))}
      ${talks(profile)} ${drop(profile)}
    </main>
    <p class="status" role="status"></p>
    <!--/email_off-->`.source;
}

const header = ({ person, accounts }: Profile) =>
  html`<header class="masthead">
    <a class="handle" href="#card">${person.handle}</a>
    <nav aria-label="Accounts">${accounts.map(accountLink)}</nav>
  </header>`;

const accountLink = ({ id, href, label, kind }: Account) =>
  html`<a href="${href}" data-loot="${kind}" data-name="${handleOn(href)}"
    >${ACCOUNT_ICONS[id]}<span class="label">${label}</span></a
  >`;

const world = (id: WorldId, person: Person, copy: Markup, onStage?: Markup, below?: Markup) =>
  html`<section class="world" id="${id}" data-world="${id}" aria-labelledby="${id}-title">
    <div class="copy">${copy}</div>
    <div class="stage">${stillFor(id, person)}${onStage}</div>
    ${below}
  </section>`;

const card = ({ person, accounts }: Profile) =>
  world(
    'card',
    person,
    html`<h1 id="card-title">${person.name}</h1>
      <p class="role">${roleOf(person)}</p>
      <p class="place">${person.place}</p>
      <div class="moves">
        ${accounts.filter(({ id }) => id === 'email').map(({ href }) => contact(href))}
        ${action('card', 'Burst the card')}
      </div>`,
    undefined,
    onward,
  );

const onward = html`<a class="onward" href="#${WORLD_IDS[1]}"
  ><span>Scroll, it falls apart</span>${chevrons}</a
>`;

const roleOf = ({ role, employer, tagline }: Person) => `${role} at ${employer}. ${tagline}`;

const contact = (href: string) =>
  html`<a class="button" href="${href}" data-loot="account" data-name="${addressOf(href)}">Get in touch</a>`;

const projectWorld = (project: Project, person: Person) =>
  world(
    project.id,
    person,
    html`<h2 id="${project.id}-title">
        <span class="name">${project.name}</span>
        <span class="headline">${project.headline}</span>
      </h2>
      <p class="body">${project.body}</p>
      ${project.aside === undefined ? undefined : html`<p class="aside">${project.aside}</p>`}
      <div class="moves">
        ${action(project.id, project.action)}
        ${project.links.map((target, index) => link(target, project.name, index === 0 ? LOGOS[project.id] : undefined))}
      </div>`,
    project.id === 'claude-plus' ? terminal : undefined,
  );

const talks = ({ person, contributions }: Profile) =>
  world(
    'talks',
    person,
    html`<h2 id="talks-title">
        <span class="name">Talks and writing</span>
        <span class="headline">Notes from the day job.</span>
      </h2>
      <ul class="told">
        ${contributions.map(contribution)}
      </ul>
      <div class="moves">${action('talks', 'Tap the mic')}</div>`,
  );

const VERBS: Readonly<Record<Contribution['kind'], string>> = { talk: 'Watch', post: 'Read' };

const contribution = ({ kind, title, href, minutes, where, date, partner }: Contribution) =>
  html`<li>
    ${MEDIUM_ICONS[kind]}
    <p class="facts"><strong>${VERBS[kind]}, ${minutes} min</strong> <span>${where}, ${date}</span></p>
    <a href="${href}">${title}</a>
    ${partner === undefined ? undefined : html`<p class="partner">With ${partner}</p>`}
  </li>`;

const drop = ({ person, accounts, projects }: Profile) =>
  world(
    'drop',
    person,
    html`<div class="heading">
        <h2 id="drop-title">
          <span class="name">The drop</span>
          <span class="headline">Pick something up.</span>
        </h2>
        <p class="hint">Hold <kbd>Alt</kbd> to see what everything is called.</p>
      </div>
      <ul class="loot">
        ${accounts.map((account) => item(account.label, account))}
        ${projects.flatMap(({ name, links }) => links.slice(0, 1).map((target) => item(name, target)))}
      </ul>`,
  );

const item = (name: string, target: Link) =>
  html`<li>
    <a href="${target.href}" data-loot="${target.kind}" data-name="${name}"
      ><span class="item">${name}</span> <span class="address">${shownAddressOf(target)}</span></a
    >
  </li>`;

const addressOf = (href: string) => href.replace(/^(mailto:|https:\/\/(www\.)?)/, '');

const shownAddressOf = ({ href, kind }: Link) =>
  kind === 'install' ? addressOf(new URL(href).origin) : addressOf(href);

const handleOn = (href: string) => addressOf(href).split('/').at(-1);

const link = ({ href, label, kind }: Link, owner: string, logo?: Markup) =>
  html`<a href="${href}" data-loot="${kind}" data-name="${owner}"
    >${logo}${label}${kind === 'install' ? html`<span class="spoken">, ${owner}</span>` : undefined}</a
  >`;

const action = (id: WorldId, label: string) =>
  html`<button class="button" type="button" data-action="${id}">${label}</button>`;
