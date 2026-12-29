import { COMMANDS } from '../../domain/terminal/commands.ts';
import { html } from './markup.ts';

export const terminal = html`<div class="terminal">
  <div class="output" id="terminal-output" role="log" aria-label="Terminal output" tabindex="0"></div>
  <form class="prompt">
    <label for="terminal-input"
      ><span class="spoken">Type a command</span><span aria-hidden="true">&gt;</span></label
    >
    <input
      id="terminal-input"
      type="text"
      maxlength="200"
      placeholder="help"
      autocomplete="off"
      autocapitalize="none"
      autocorrect="off"
      spellcheck="false"
      enterkeyhint="go"
    />
  </form>
  <div class="commands" role="group" aria-label="Commands">
    ${COMMANDS.map((command) => html`<button type="button" data-command="${command}">${command}</button>`)}
  </div>
</div>`;
