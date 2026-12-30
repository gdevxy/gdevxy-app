import { runCommand, typedIn, type CommandEnv } from '../domain/terminal/commands.ts';
import { createHistory } from '../domain/terminal/history.ts';
import { createListeners } from './listeners.ts';
import type { Clipboard } from './ports/clipboard.ts';
import type { Sounds } from './sounds.ts';
import type { Unsubscribe } from './ports/unsubscribe.ts';
import type { TerminalView } from './ports/terminal-view.ts';

const GREETING = 'A terminal made of dust. Please do not sneeze. Try help.';
const LONGEST_OUTPUT = 50;

export interface TerminalSession {
  onRun(handler: () => void): Unsubscribe;
}

export interface TerminalParts {
  readonly view: TerminalView;
  readonly clipboard: Clipboard;
  readonly sounds: Pick<Sounds, 'effect'>;
  readonly env: CommandEnv;
}

/** Answers what the visitor types. It outlives the swarm, so that nothing is lost when that is replaced. */
export function openTerminal({ view, clipboard, sounds, env }: TerminalParts): TerminalSession {
  const listeners = createListeners<() => void>();
  const history = createHistory();
  let length = 0;

  const forget = (count: number) => {
    view.dropOldest(count);
    length -= count;
  };
  const printed = () => {
    length += 1;
    if (length > LONGEST_OUTPUT) forget(length - LONGEST_OUTPUT);
  };
  const print = (line: string) => {
    view.print(line);
    printed();
  };

  const copy = async (command: string, select: () => void) => {
    if (await clipboard.copy(command)) {
      print('Copied.');
      return;
    }
    select();
    print('Press Ctrl+C or Cmd+C to copy.');
  };

  const answer = (input: string) => {
    const result = runCommand(input, env);
    if (result.kind === 'clear') forget(length);
    else if (result.kind === 'lines') result.lines.forEach(print);
    else {
      view.printCommand(result.command, (select) => void copy(result.command, select));
      printed();
    }
  };

  view.onSubmit((input) => {
    const typed = typedIn(input);
    view.draft = '';
    if (!typed) return;
    history.remember(typed);
    print(`> ${typed}`);
    answer(typed);
    listeners.each((ran) => ran());
  });
  view.onStrokes((strokes) => sounds.effect({ kind: 'typing', strokes }));
  view.onRecall((direction) => {
    view.draft = history[direction](view.draft);
  });
  print(GREETING);

  return {
    onRun: listeners.add,
  };
}
