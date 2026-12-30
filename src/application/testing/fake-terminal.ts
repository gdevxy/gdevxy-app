import type { Pane } from '../../domain/matter/terminal.ts';
import { createListeners } from '../listeners.ts';
import type { Clipboard } from '../ports/clipboard.ts';
import type { Recall, TerminalView } from '../ports/terminal-view.ts';

/** A terminal at which a test plays the visitor. */
export interface FakeTerminal extends TerminalView {
  frame: Pane;
  draft: string;
  readonly lines: string[];
  readonly selected: string[];
  focused: boolean;
  submit(input: string): void;
  stroke(count: number): void;
  recall(direction: Recall): void;
  pressCopy(): void;
}

const nothing = () => {};

export function createFakeTerminal(): FakeTerminal {
  const submissions = createListeners<(input: string) => void>();
  const recalls = createListeners<(direction: Recall) => void>();
  const strokes = createListeners<(count: number) => void>();
  let copy = nothing;
  const terminal: FakeTerminal = {
    frame: { width: 2.6, height: 2, titleHeight: 0.2, barsHeight: 0.4 },
    draft: '',
    lines: [],
    selected: [],
    focused: false,
    pane: () => terminal.frame,
    print: (line) => terminal.lines.push(line),
    printCommand(command, onCopy) {
      terminal.lines.push(command);
      copy = () => onCopy(() => terminal.selected.push(command));
    },
    dropOldest: (count) => terminal.lines.splice(0, count),
    focusInput() {
      terminal.focused = true;
    },
    onSubmit: submissions.add,
    onStrokes: strokes.add,
    onRecall: recalls.add,
    submit: (input) => submissions.each((handler) => handler(input)),
    stroke: (count) => strokes.each((handler) => handler(count)),
    recall: (direction) => recalls.each((handler) => handler(direction)),
    pressCopy: () => copy(),
  };
  return terminal;
}

export function createFakeClipboard(isAllowed: boolean): Clipboard & { text: string } {
  const clipboard = {
    text: '',
    async copy(text: string) {
      if (isAllowed) clipboard.text = text;
      return isAllowed;
    },
  };
  return clipboard;
}
