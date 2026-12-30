import { expect, test } from 'vitest';
import { profile } from './profile.ts';

const allLinks = [
  ...profile.accounts,
  ...profile.projects.flatMap((project) => project.links),
  ...profile.contributions,
];

test.each(allLinks)('$href is https or mailto', ({ href }) => {
  expect(href).toMatch(/^(https:\/\/|mailto:)/);
});

test('the accounts are email, LinkedIn, GitHub and YouTube', () => {
  expect(profile.accounts.map((account) => account.href)).toEqual([
    'mailto:gdevxy@gmail.com',
    'https://www.linkedin.com/in/gabriel-dinant',
    'https://github.com/gdevxy',
    'https://www.youtube.com/@gdevxy',
  ]);
});

test('the projects come in the order of their worlds', () => {
  expect(profile.projects.map((project) => project.id)).toEqual([
    'axonia',
    'gemumasuta',
    'claude-plus',
    'dustythready',
  ]);
});

test('claude-plus leads to its installation', () => {
  expect(profile.projects.find(({ id }) => id === 'claude-plus')?.links).toEqual([
    { label: 'Install me', href: 'https://github.com/gdevxy/claude-plus#install', kind: 'install' },
  ]);
});

test('DustyThready leads to its page on CurseForge', () => {
  expect(profile.projects.find(({ id }) => id === 'dustythready')?.links).toEqual([
    { label: 'CurseForge', href: 'https://www.curseforge.com/wow/addons/dustythready', kind: 'install' },
  ]);
});

test('time is counted from the minute of birth, in Swiss winter time', () => {
  expect(profile.person.born.toISOString()).toBe('1986-12-09T13:04:00.000Z');
});
