import { createListeners } from '../../application/listeners.ts';
import type { Recall, TerminalView } from '../../application/ports/terminal-view.ts';
import { spotIn, unitOf } from '../../domain/stage/spot.ts';
import { element } from './element.ts';
import { stageOf } from './page-layout.ts';

const RECALL_KEYS: Readonly<Record<string, Recall>> = { ArrowUp: 'older', ArrowDown: 'newer' };

function select(target: Element): void {
  const range = document.createRange();
  range.selectNodeContents(target);
  const selection = getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** The space above and below the screen, which the style sheet keeps free, belongs to the title and the bars. */
export function createTerminalView(section: HTMLElement): TerminalView {
  const terminal = section.querySelector<HTMLElement>('.terminal')!;
  const output = terminal.querySelector<HTMLElement>('.output')!;
  const form = terminal.querySelector('form')!;
  const input = terminal.querySelector('input')!;
  const submissions = createListeners<(input: string) => void>();
  const strokes = createListeners<(count: number) => void>();
  const recalls = createListeners<(direction: Recall) => void>();

  const submit = (text: string) => submissions.each((submitted) => submitted(text));
  const stroke = (count: number) => strokes.each((struck) => struck(count));
  const append = (line: HTMLElement) => {
    output.append(line);
    output.scrollTop = output.scrollHeight;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    stroke(1);
    submit(input.value);
  });
  input.addEventListener('input', () => stroke(1));
  input.addEventListener('keydown', (event) => {
    const direction = RECALL_KEYS[event.key];
    if (!direction || event.isComposing) return;
    event.preventDefault();
    recalls.each((recalled) => recalled(direction));
  });
  for (const button of terminal.querySelectorAll<HTMLButtonElement>('[data-command]')) {
    const command = button.dataset['command']!;
    button.addEventListener('click', () => {
      stroke(command.length);
      submit(command);
    });
  }

  return {
    get draft() {
      return input.value;
    },
    set draft(text) {
      input.value = text;
    },
    pane() {
      const { left, top, width, height } = stageOf(section).getBoundingClientRect();
      const unit = unitOf(spotIn({ left, top, width, height }, 'claude-plus'));
      const { paddingTop, paddingBottom } = getComputedStyle(terminal);
      return {
        width: terminal.offsetWidth / unit,
        height: terminal.offsetHeight / unit,
        titleHeight: parseFloat(paddingTop) / unit,
        barsHeight: parseFloat(paddingBottom) / unit,
      };
    },
    print: (line) => append(element('p', '', line)),
    printCommand(command, onCopy) {
      const code = element('code', '', command);
      const button = element('button', '', 'Copy');
      button.type = 'button';
      button.addEventListener('click', () => onCopy(() => select(code)));
      append(element('p', '', code, ' ', button));
    },
    dropOldest(count) {
      [...output.children].slice(0, count).forEach((line) => line.remove());
    },
    focusInput: () => input.focus(),
    onSubmit: (handler) => submissions.add(handler),
    onStrokes: (handler) => strokes.add(handler),
    onRecall: (handler) => recalls.add(handler),
  };
}
