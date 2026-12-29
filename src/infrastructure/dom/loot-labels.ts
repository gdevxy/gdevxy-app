import { labelsVisible, type LootEvent } from '../../domain/loot/labels.ts';

const TYPED_IN = 'input, textarea, select, [contenteditable]';
const LOOT = 'a[data-loot]';

const isApple = () => /mac|iphone|ipad/i.test(navigator.platform);

/** Browsers download a link that is clicked with Alt. This opens it, as any other click does. */
function openDespiteAlt(event: MouseEvent): void {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const link = (event.target as Element).closest<HTMLAnchorElement>(LOOT);
  if (!link) return;
  event.preventDefault();
  link.click();
}

/** Holding Alt shows what every link is called: `html[data-loot="on"]`. */
export function installLoot(root: Document): void {
  const page = root.documentElement;
  let visible = false;

  const after = (event: LootEvent) => {
    visible = labelsVisible(visible, event);
    if (visible) page.dataset['loot'] = 'on';
    else delete page.dataset['loot'];
  };
  const onKey = (type: 'down' | 'up') => (event: KeyboardEvent) => {
    const wasVisible = visible;
    const typing = event.target instanceof Element && event.target.closest(TYPED_IN) !== null;
    after({ type, key: event.key, alt: event.altKey, ctrl: event.ctrlKey, typing });
    if (event.key === 'Alt' && (wasVisible || visible)) event.preventDefault();
  };

  root.addEventListener('keydown', onKey('down'));
  root.addEventListener('keyup', onKey('up'));
  root.addEventListener('visibilitychange', () => {
    if (root.hidden) after({ type: 'hidden' });
  });
  root.defaultView?.addEventListener('blur', () => after({ type: 'blur' }));
  root.addEventListener('click', openDespiteAlt);

  const hint = root.querySelector<HTMLElement>('.hint');
  if (!hint) return;
  if (isApple()) hint.querySelector('kbd')!.textContent = 'Option';
  hint.dataset['ready'] = '';
}
