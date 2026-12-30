import type { Pane } from '../../domain/matter/terminal.ts';

export type Recall = 'older' | 'newer';

/** The part of the terminal that is made of text, in front of the matter that frames it. */
export interface TerminalView {
  /** What the visitor has typed and not yet submitted. */
  draft: string;
  /** The size it takes on the stage now, which its frame of matter has to match. */
  pane(): Pane;
  print(line: string): void;
  /** Prints a command with a way to copy it. `select` marks the command, for copying by hand. */
  printCommand(command: string, onCopy: (select: () => void) => void): void;
  dropOldest(count: number): void;
  focusInput(): void;
  onSubmit(handler: (input: string) => void): void;
  /** Called with the number of keys that would have been pressed: one while typing, more for a command button. */
  onStrokes(handler: (count: number) => void): void;
  onRecall(handler: (direction: Recall) => void): void;
}
