import type { Profile } from '../domain/profile/profile.ts';

export const profile: Profile = {
  person: {
    name: 'Gabriel Dinant',
    handle: 'gdevxy',
    role: 'Staff Software Engineer',
    employer: 'Migros Online',
    tagline: 'Community builder.',
    place: 'Lausanne, Switzerland',
    born: new Date('1986-12-09T14:04:00+01:00'),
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
    { id: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@gdevxy', kind: 'account' },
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
      links: [{ label: 'gemumasuta.com', href: 'https://www.gemumasuta.com', kind: 'site' }],
      action: 'Throw the d20',
    },
    {
      id: 'claude-plus',
      name: 'claude-plus',
      headline: 'Know what your Claude Code session costs, while it runs.',
      body: 'Tokens, cache and plan limits in a live pane beside the conversation. Nothing leaves your machine.',
      links: [
        { label: 'Install me', href: 'https://github.com/gdevxy/claude-plus#install', kind: 'install' },
      ],
      action: 'Type a command',
    },
    {
      id: 'dustythready',
      name: 'DustyThready',
      headline: 'Tailoring and Enchanting, woven together.',
      body: 'A World of Warcraft Forever addon that tells you what to craft next, what it disenchants into, and how to turn it into gold.',
      aside: 'Built because I play. WoW, Diablo 2, and whatever keeps me up too late.',
      links: [
        { label: 'CurseForge', href: 'https://www.curseforge.com/wow/addons/dustythready', kind: 'install' },
      ],
      action: 'Cut the cloth',
    },
  ],
  contributions: [
    {
      kind: 'talk',
      title: 'Agentic AI at Migros Online: Autonomous Engineering Agents and Conversational Shopping',
      href: 'https://www.youtube.com/watch?v=ZZveOjzvTm8',
      minutes: 25,
      where: 'Agentic Engineering Days Zurich',
      date: '2026',
      partner: 'Sven Scheffel',
    },
    {
      kind: 'post',
      title: '"My in-laws are coming for dinner": teaching ChatGPT to shop at Migros Online',
      href: 'https://dev.to/migrosonline/my-in-laws-are-coming-for-dinner-teaching-chatgpt-to-shop-at-migros-online-4jp0',
      minutes: 5,
      where: 'dev.to',
      date: 'December 2026',
    },
    {
      kind: 'post',
      title: 'How to run services locally with no fuss using spring-boot-docker-compose',
      href: 'https://dev.to/migrosonline/how-to-run-services-locally-with-no-fuss-using-spring-boot-docker-compose-4nhb',
      minutes: 4,
      where: 'dev.to',
      date: 'September 2025',
    },
  ],
};
