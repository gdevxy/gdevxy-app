import { beforeEach, describe, expect, test } from 'vitest';
import type { Profile } from '../domain/profile/profile.ts';
import { openTerminal, type TerminalSession } from './terminal-session.ts';
import type { Effect } from './ports/speaker.ts';
import { createFakeClipboard, createFakeTerminal, type FakeTerminal } from './testing/fake-terminal.ts';

const profile: Profile = {
  person: {
    name: 'Ada',
    handle: 'ada',
    role: 'Analyst',
    employer: 'Engines',
    tagline: '',
    place: 'London',
    born: new Date('1986-12-09T14:04:00+01:00'),
  },
  accounts: [],
  projects: [],
  contributions: [],
};
const env = {
  profile,
  stats: () => ({ particles: 1, frameMs: 2, bytesLoaded: 3 }),
  roll: () => 14,
  now: () => new Date('2026-12-29T17:16:09Z'),
};

let view: FakeTerminal;
let session: TerminalSession;
let played: Effect[];
let clipboard: ReturnType<typeof createFakeClipboard>;

const open = (isAllowed = true) => {
  view = createFakeTerminal();
  clipboard = createFakeClipboard(isAllowed);
  played = [];
  session = openTerminal({ view, clipboard, sounds: { effect: (effect) => played.push(effect) }, env });
};
beforeEach(() => open());

test('greets with one line that invites help', () => {
  expect(view.lines).toHaveLength(1);
  expect(view.lines[0]).toMatch(/help/);
});

test('repeats the command and answers it, with an empty prompt', () => {
  view.draft = 'roll';
  view.submit('roll');
  expect(view.lines.slice(1)).toEqual(['> roll', 'You rolled 14.']);
  expect(view.draft).toBe('');
});

test('ignores blank input', () => {
  view.submit('   ');
  expect(view.lines).toHaveLength(1);
});

test('repeats no more than 200 characters', () => {
  view.submit('x'.repeat(5000));
  expect(view.lines[1]).toBe(`> ${'x'.repeat(200)}`);
});

test('clear empties the screen', () => {
  view.submit('whoami');
  view.submit('clear');
  expect(view.lines).toEqual([]);
  view.submit('roll');
  expect(view.lines).toHaveLength(2);
});

test('keeps the last 50 lines', () => {
  for (let i = 0; i < 60; i++) view.submit(`nonsense ${i}`);
  expect(view.lines).toHaveLength(50);
  expect(view.lines.at(-1)).toContain('nonsense 59');
});

test('recalls earlier commands', () => {
  view.submit('whoami');
  view.submit('roll');
  view.draft = 'he';
  view.recall('older');
  view.recall('older');
  expect(view.draft).toBe('whoami');
  view.recall('newer');
  view.recall('newer');
  expect(view.draft).toBe('he');
});

test('tells whoever listens that a command ran, until they stop', () => {
  let heard = 0;
  const stop = session.onRun(() => heard++);
  view.submit('roll');
  view.submit(' ');
  stop();
  view.submit('roll');
  expect(heard).toBe(1);
});

const install = async () => {
  view.submit('install');
  view.pressCopy();
  await Promise.resolve();
};

describe('install', () => {
  const command = 'brew install gdevxy/tap/claude-plus';
  test('copies the command', async () => {
    await install();
    expect(clipboard.text).toBe(command);
    expect(view.lines.slice(-2)).toEqual([command, 'Copied.']);
  });

  test('selects the command when copying is refused', async () => {
    open(false);
    await install();
    expect(view.selected).toEqual([command]);
    expect(view.lines.at(-1)).toBe('Press Ctrl+C or Cmd+C to copy.');
  });
});

test('keys are heard as they are struck', () => {
  view.stroke(1);
  view.stroke(4);
  expect(played).toEqual([
    { kind: 'typing', strokes: 1 },
    { kind: 'typing', strokes: 4 },
  ]);
});
