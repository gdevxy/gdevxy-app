import type { Announcer } from '../../application/ports/announcer.ts';

const SHOWN_MS = 5000;

/** Writes into the page's status line, and clears it so that the same words are read out again next time. */
export function createAnnouncer(status: HTMLElement): Announcer {
  let clearing = 0;
  return {
    announce(text, audience = 'everyone') {
      clearTimeout(clearing);
      status.textContent = '';
      requestAnimationFrame(() => {
        status.classList.toggle('spoken', audience === 'screen-readers');
        status.textContent = text;
      });
      clearing = window.setTimeout(() => {
        status.textContent = '';
      }, SHOWN_MS);
    },
  };
}
