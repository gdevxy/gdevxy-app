import { expect, test } from 'vitest';
import { profile } from './profile.ts';

const allLinks = [...profile.accounts, ...profile.projects.flatMap((project) => project.links)];

test.each(allLinks)('$href is https or mailto', ({ href }) => {
  expect(href).toMatch(/^(https:\/\/|mailto:)/);
});

test('the accounts are email, LinkedIn and GitHub', () => {
  expect(profile.accounts.map((account) => account.href)).toEqual([
    'mailto:gdevxy@gmail.com',
    'https://www.linkedin.com/in/gabriel-dinant',
    'https://github.com/gdevxy',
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

test('only projects with public code link to it', () => {
  const sources = profile.projects.flatMap((project) =>
    project.links.filter((link) => link.kind === 'source').map((link) => [project.id, link.href]),
  );
  expect(sources).toEqual([
    ['gemumasuta', 'https://github.com/gdevxy/gemumasuta-app'],
    ['claude-plus', 'https://github.com/gdevxy/claude-plus'],
    ['dustythready', 'https://github.com/gdevxy/dustythready'],
  ]);
});
