# gdevxy.ch

The visit card of Gabriel Dinant, for software engineers and recruiters: one page where a swarm of particles becomes every project.
Read `docs/adr/` before changing code, and `README.md` before adding a project, adding an account or deploying.

## Commands

- `pnpm dev` starts the page. Needs Node 24 or later.
- `pnpm run "/^check:/"` checks lint, types, unit tests, build and size budget in parallel, in seconds.
- `pnpm build && pnpm e2e` runs the browser tests against the last build, under `wrangler dev` with the real headers. Takes minutes.
- `pnpm verify` runs everything that CI runs.
- `pnpm format` before committing.

## Rules

- Never use the em dash. Use "-".
- Dependencies point inward: `infrastructure` to `application` to `domain`, and `presentation` straight to `domain`. Domain and application code uses no package and no browser global. When `src/architecture.test.ts` fails, fix the design, not the test.
- Write the failing test first. Domain rules get unit tests, what a visitor meets gets a browser test. No sleeping, no order dependence.
- The page is complete without JavaScript or WebGL. The swarm only adds to it, and when it fails the drawings come back.
- Nothing may trap scrolling: not a stage, not the terminal, not an item.
- Every interaction also works with the keyboard, on touch and with reduced motion.
- The main thread stays free: shapes are built in the workshop, a Web Worker.
- All text and links live in `src/content/profile.ts`. The page speaks to visitors, never in internal words such as "swarm", "world" or "stage".
- The content security policy in `public/_headers` stays strict: no inline script or style, no third party, no analytics.
- Look at a change to the page at desktop and phone size before calling it done.
- A decision that shapes the code gets a record in `docs/adr/`.
- The repository is public. Never commit keys, or details of accounts and infrastructure.
