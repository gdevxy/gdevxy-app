import type { Profile } from '../domain/profile/profile.ts';

export const profile: Profile = {
  person: {
    name: 'Gabriel Dinant',
    handle: 'gdevxy',
    role: 'Staff Software Engineer',
    employer: 'Migros Online',
    tagline: 'Community builder.',
    place: 'Lausanne, Switzerland',
  },
  accounts: [
    { id: 'email', label: 'Email', href: 'mailto:gdevxy@gmail.com', kind: 'account' },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/gabriel-dinant',
      kind: 'account',
    },
    { id: 'github', label: 'GitHub', href: 'https://github.com/gdevxy', kind: 'account' },
  ],
  projects: [
    {
      id: 'axonia',
      name: 'Axonia',
      headline: 'Keep your community of practice alive.',
      body: 'The next session just happens, knowledge stops getting lost, and every contribution gets seen.',
      links: [{ label: 'axonia.dev', href: 'https://axonia.dev', kind: 'site' }],
      action: 'Fire a neuron',
    },
    {
      id: 'gemumasuta',
      name: 'Gemumasuta',
      headline: 'A companion for game masters who play in person.',
      body: 'Write your story, know it by heart, and have an answer ready when your players do something else entirely.',
      links: [
        { label: 'gemumasuta.com', href: 'https://www.gemumasuta.com', kind: 'site' },
        { label: 'Source code', href: 'https://github.com/gdevxy/gemumasuta-app', kind: 'source' },
      ],
      action: 'Throw the d20',
    },
    {
      id: 'claude-plus',
      name: 'claude-plus',
      headline: 'Know what your Claude Code session costs, while it runs.',
      body: 'Tokens, cache and plan limits in a live pane beside the conversation. Nothing leaves your machine.',
      links: [{ label: 'Source code', href: 'https://github.com/gdevxy/claude-plus', kind: 'source' }],
      action: 'Type a command',
    },
    {
      id: 'dustythready',
      name: 'DustyThready',
      headline: 'Tailoring and Enchanting, woven together.',
      body: 'A World of Warcraft Forever addon that tells you what to craft next, what it disenchants into, and how to turn it into gold.',
      aside: 'Built because I play. WoW, Diablo 2, and whatever keeps me up too late.',
      links: [{ label: 'Source code', href: 'https://github.com/gdevxy/dustythready', kind: 'source' }],
      action: 'Cut the cloth',
    },
  ],
};
