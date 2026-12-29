import { html } from './markup.ts';
import { portalStill } from './stills/portal.ts';

export const renderNotFound = (home: string): string =>
  html`<main class="world nothing">
    <div class="copy">
      <p class="name">404</p>
      <h1 class="headline">You see nothing here.</h1>
      <p class="body">
        This address leads nowhere. If you came for the old blog, it is gone. Somebody left a portal open.
      </p>
      <p class="loot">
        <a href="/" data-loot="site"
          ><span class="item">Portal home</span> <span class="address">${new URL(home).host}</span></a
        >
      </p>
    </div>
    <div class="stage">${portalStill()}</div>
  </main>`.source;
