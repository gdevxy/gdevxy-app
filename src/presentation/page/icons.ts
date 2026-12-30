import type { Account, Contribution, Project } from '../../domain/profile/profile.ts';
import { html, type Markup } from './markup.ts';

const icon = (path: string) =>
  html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" /></svg>`;

export const ACCOUNT_ICONS: Readonly<Record<Account['id'], Markup>> = {
  email: icon('M0 5.6 12 13.4 24 5.6V3H0ZM0 8.3V21H24V8.3L12 16.1Z'),
  linkedin: icon(
    'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  ),
  github: icon(
    'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  ),
  youtube: icon(
    'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  ),
};

const logo = (viewBox: string, drawing: Markup) =>
  html`<svg class="logo" viewBox="${viewBox}" aria-hidden="true">${drawing}</svg>`;

/** The logo of the place that the first link of a project leads to. */
export const LOGOS: Readonly<Partial<Record<Project['id'], Markup>>> = {
  axonia: logo(
    '34 44 109 109',
    html`<linearGradient id="axonia-ink" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stop-color="#6e3ceb" />
        <stop offset="0.55" stop-color="#de3b78" />
        <stop offset="1" stop-color="#ff7eb0" />
      </linearGradient>
      <g fill="url(#axonia-ink)">
        <path d="M86 44Q66 98 47 153H60Q79 99 96 45Z" />
        <path d="M90 45Q110 99 130 153H117Q98 97 88 44Z" />
      </g>
      <rect x="64" y="110" width="52" height="13" rx="6.5" fill="#ff7eb0" />
      <circle cx="114" cy="116" r="14" fill="#ffd6e6" />`,
  ),
  gemumasuta: logo(
    '-6 -4 390 390',
    html`<path
        fill="#ea4526"
        fill-rule="evenodd"
        d="M52 6C56 42 80 64 118 86C113 68 114 50 122 34C127 62 140 82 156 96L155 76L192 106V282C190 300 184 314 176 326L167 296L144 306C149 272 134 244 119 224C112 280 134 330 166 374C128 354 104 332 90 306C87 322 90 340 97 356C64 332 46 298 50 262C38 276 30 290 26 306C12 264 20 228 40 200C26 204 14 212 2 222C12 190 32 168 58 156L24 158C40 142 58 134 80 132C74 122 69 112 66 100C80 113 94 120 112 122C104 100 90 90 72 82C56 62 48 34 52 6ZM124 158C138 164 152 178 162 196L192 200V186L166 178C156 166 142 158 124 158Z"
      /><g fill="none" stroke="#1a9e81" stroke-linecap="round" stroke-linejoin="round"
        ><path
          stroke-width="22"
          d="M241 344A28 28 0 0 1 213 316V62A28 28 0 0 1 241 34C262 34 276 46 278 60A46 46 0 0 1 318 88A52 52 0 0 1 350 142A38 38 0 0 1 352 210A38 38 0 0 1 346 258A52 52 0 0 1 308 312C300 330 288 336 274 332C268 340 256 344 241 344Z" /><path
          stroke-width="16"
          d="M213 189L262 140V102M213 189H300M213 189L262 238V276" /></g
      ><g fill="#1a9e81"
        ><circle cx="262" cy="98" r="20" /><circle cx="306" cy="189" r="20" /><circle
          cx="262"
          cy="280"
          r="20"
      /></g>`,
  ),
  dustythready: logo(
    '0 0 24 24',
    html`<path
      fill="#f16436"
      d="M18.326 9.2145S23.2261 8.4418 24 6.1882h-7.5066V4.4H0l2.0318 2.3576V9.173s5.1267-.2665 7.1098 1.2372c2.7146 2.516-3.053 5.917-3.053 5.917L5.0995 19.6c1.5465-1.4726 4.494-3.3775 9.8983-3.2857-2.0565.65-4.1245 1.6651-5.7344 3.2857h10.9248l-1.0288-3.2726s-7.918-4.6688-.8336-7.1127z"
    />`,
  ),
};

const medium = (path: string) =>
  html`<svg class="medium" viewBox="0 0 24 24" aria-hidden="true">
    <path fill-rule="evenodd" d="${path}" />
  </svg>`;

/** A screen to watch, or a page to read. */
export const MEDIUM_ICONS: Readonly<Record<Contribution['kind'], Markup>> = {
  talk: medium('M2 2h20v2h2v16h-2v2H2v-2H0V4h2ZM2 4v16h20V4ZM9 7h2v1h2v1h2v1h2v4h-2v1h-2v1h-2v1H9Z'),
  post: medium('M3 0h13v2h2v2h2v2h2v18H3ZM5 2v20h15V8h-6V2ZM8 11h9v2H8ZM8 15h9v2H8ZM8 7h4v2H8Z'),
};

const CHEVRON = 'v2h2v2h2v2h2v2h2v2h2v-2h2v-2h2v-2h2v-2h2v-2h-4v2h-2v2h-2v2h-2v-2h-2v-2h-2v-2z';

export const chevrons = html`<svg class="chevrons" viewBox="0 0 22 28" aria-hidden="true">
  ${[0, 8, 16].map((top) => html`<path d="M0 ${top}${CHEVRON}" />`)}
</svg>`;
