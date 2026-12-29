import type { Profile } from '../profile/profile.ts';
import { timePlayed } from '../profile/time-played.ts';

export const COMMANDS = ['help', 'whoami', 'projects', 'cost', 'install', 'roll', 'clear'] as const;

export type Command = (typeof COMMANDS)[number];

/** Answered, but told to nobody. */
const SECRETS = ['played'] as const;
const ANSWERED = [...COMMANDS, ...SECRETS];

export interface PageStats {
  readonly particles: number;
  /** 0 while the page draws only on request. */
  readonly frameMs: number;
  readonly bytesLoaded: number;
}

export type CommandResult =
  | { readonly kind: 'lines'; readonly lines: readonly string[] }
  | { readonly kind: 'install'; readonly command: string }
  | { readonly kind: 'clear' };

export interface CommandEnv {
  readonly profile: Profile;
  readonly stats: () => PageStats;
  readonly roll: () => number;
  readonly now: () => Date;
}

const LONGEST_INPUT = 200;
const INSTALL_COMMAND = 'brew install gdevxy/tap/claude-plus';

const lines = (...text: string[]): CommandResult => ({ kind: 'lines', lines: text });

const EXPLANATIONS: Record<Command, string> = {
  help: 'you are here',
  whoami: 'the human behind it',
  projects: 'the side quests',
  cost: 'what this page burns',
  install: 'one line of brew',
  roll: 'a fair d20, no reloads',
  clear: 'sweep the floor',
};
const LONGEST_COMMAND = Math.max(...COMMANDS.map((command) => command.length));

/** What counts of an input: its first 200 characters, without spaces around them. */
export const typedIn = (input: string) => input.slice(0, LONGEST_INPUT).trim();

const emailOf = ({ accounts }: Profile) =>
  accounts.filter((account) => account.id === 'email').map((account) => account.href.replace(/^mailto:/, ''));

const counted = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;

const durationOf = (seconds: number) =>
  [
    counted(Math.floor(seconds / 86_400), 'day'),
    counted(Math.floor(seconds / 3600) % 24, 'hour'),
    counted(Math.floor(seconds / 60) % 60, 'minute'),
    counted(seconds % 60, 'second'),
  ].join(', ');

const answers: Record<(typeof ANSWERED)[number], (env: CommandEnv) => CommandResult> = {
  help: () =>
    lines(...COMMANDS.map((command) => `${command.padEnd(LONGEST_COMMAND)}  ${EXPLANATIONS[command]}`)),
  whoami: ({ profile }) => {
    const { name, role, employer, place } = profile.person;
    return lines(name, `${role} at ${employer}`, place, ...emailOf(profile));
  },
  projects: ({ profile }) => lines(...profile.projects.map(({ name, headline }) => `${name} - ${headline}`)),
  cost: ({ stats }) => {
    const { particles, frameMs, bytesLoaded } = stats();
    return lines(
      `particles: ${particles}`,
      frameMs > 0 ? `frame time: ${frameMs.toFixed(1)} ms` : 'frame time: none, nothing moves',
      `bytes loaded: ${bytesLoaded}`,
    );
  },
  install: () => ({ kind: 'install', command: INSTALL_COMMAND }),
  roll: ({ roll }) => lines(`You rolled ${roll()}.`),
  clear: () => ({ kind: 'clear' }),
  played: ({ profile, now }) => {
    const { level, totalSeconds, levelSeconds } = timePlayed(profile.person.born, now());
    return lines(
      `Total time played: ${durationOf(totalSeconds)}`,
      `Time played this level: ${durationOf(levelSeconds)}`,
      `Level ${level}. No rested XP.`,
    );
  },
};

export function runCommand(input: string, env: CommandEnv): CommandResult {
  const typed = typedIn(input);
  if (!typed) return lines();
  const name = typed.toLowerCase().replace(/^\//, '');
  const command = ANSWERED.find((known) => known === name);
  return command ? answers[command](env) : lines(`command not found: ${typed}. Try help.`);
}
