import { describe, expect, test } from 'vitest';
import type { Profile, Project } from '../profile/profile.ts';
import { COMMANDS, runCommand } from './commands.ts';

const project = (id: Project['id'], name: string): Project => ({
  id,
  name,
  headline: `${name} headline`,
  body: '',
  links: [],
  action: '',
});

const profile: Profile = {
  person: {
    name: 'Ada Lovelace',
    handle: 'ada',
    role: 'Analyst',
    employer: 'Engines Ltd',
    tagline: '',
    place: 'London',
  },
  accounts: [
    { id: 'github', label: 'GitHub', href: 'https://github.com/ada', kind: 'account' },
    { id: 'email', label: 'Email', href: 'mailto:ada@example.org', kind: 'account' },
  ],
  projects: [
    project('axonia', 'Axonia'),
    project('gemumasuta', 'Gemumasuta'),
    project('claude-plus', 'claude-plus'),
    project('dustythready', 'DustyThready'),
  ],
};

const run = (input: string, frameMs = 12.34) =>
  runCommand(input, {
    profile,
    stats: () => ({ particles: 30720, frameMs, bytesLoaded: 245_760 }),
    roll: () => 14,
  });

const linesOf = (input: string, frameMs?: number) => {
  const result = run(input, frameMs);
  if (result.kind !== 'lines') throw new Error(`${input} answered ${result.kind}`);
  return result.lines;
};

describe('runCommand', () => {
  test('offers its commands in a set order', () => {
    expect(COMMANDS).toEqual(['help', 'whoami', 'projects', 'cost', 'install', 'roll', 'clear']);
  });

  test('help names every command', () => {
    const help = linesOf('help').join('\n');
    for (const command of COMMANDS) expect(help).toContain(command);
  });

  test('whoami has name, role, place and email', () => {
    expect(linesOf('whoami')).toEqual([
      'Ada Lovelace',
      'Analyst at Engines Ltd',
      'London',
      'ada@example.org',
    ]);
  });

  test('projects lists the four of them', () => {
    expect(linesOf('projects')).toEqual([
      'Axonia - Axonia headline',
      'Gemumasuta - Gemumasuta headline',
      'claude-plus - claude-plus headline',
      'DustyThready - DustyThready headline',
    ]);
  });

  test('cost shows the live numbers of the page', () => {
    expect(linesOf('cost')).toEqual(['particles: 30720', 'frame time: 12.3 ms', 'bytes loaded: 245760']);
  });

  test('cost invents no frame time while the page is at rest', () => {
    expect(linesOf('cost', 0)[1]).toBe('frame time: none, nothing moves');
  });

  test('help fits a phone, with one line per command', () => {
    const help = linesOf('help');
    expect(help).toHaveLength(COMMANDS.length);
    expect(Math.max(...help.map((line) => line.length))).toBeLessThanOrEqual(32);
  });

  test('install gives the command to copy', () => {
    expect(run('install')).toEqual({ kind: 'install', command: 'brew install gdevxy/tap/claude-plus' });
  });

  test('roll tells the result', () => {
    expect(linesOf('roll')).toEqual(['You rolled 14.']);
  });

  test('clear asks for an empty screen', () => {
    expect(run('clear')).toEqual({ kind: 'clear' });
  });

  test('ignores case and surrounding spaces', () => {
    expect(run('  HELP ')).toEqual(run('help'));
  });

  test.each(['', '   '])('blank input %j says nothing', (input) => {
    expect(linesOf(input)).toEqual([]);
  });

  test.each(['x', 'constructor', 'toString'])('%s is not a command', (input) => {
    expect(linesOf(input)).toEqual([`command not found: ${input}. Try help.`]);
  });

  test('cuts input to 200 characters', () => {
    expect(linesOf('x'.repeat(500))).toEqual([`command not found: ${'x'.repeat(200)}. Try help.`]);
  });
});
