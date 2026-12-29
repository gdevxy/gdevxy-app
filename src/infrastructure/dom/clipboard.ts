import type { Clipboard } from '../../application/ports/clipboard.ts';

export const systemClipboard: Clipboard = {
  async copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  },
};
