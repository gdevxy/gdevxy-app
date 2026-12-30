# gdevxy.ch

The visit card of Gabriel Dinant (gdevxy), at <https://www.gdevxy.ch>.
One swarm of particles becomes every project on the page.
The page is plain HTML first, and stays complete without JavaScript or WebGL.

## Run it

You need Node 24 or later and pnpm.

```sh
pnpm install
pnpm dev
```

`pnpm verify` runs everything that CI runs: lint, types, unit tests, build, size budget and browser tests.
The browser tests need `pnpm exec playwright install chromium firefox webkit` once.
They run the last build under `wrangler dev`, so run `pnpm build` before `pnpm e2e`.

## Change the content

All text and links live in `src/content/profile.ts`.

To add an account, add its id to `Account` in `src/domain/profile/profile.ts` and an entry to `accounts`.
Give it an icon in `src/presentation/page/icons.ts`, and a place in the grid and a glint as in step 6 below.
Then check that the masthead still has room for the messages of the page.

To add a talk or a post, add an entry to `contributions`, in the order of the page.

To add a project:

1. Add its id to `src/domain/stage/world-id.ts`.
2. Add an entry to `projects` in the profile, in the same order.
3. Add its shape to `src/domain/matter`, list it in `craft.ts` there and in `orders.ts` of the workshop, and add its world to `src/application/worlds`.
4. Add its drawing for the page without a swarm to `src/presentation/page/stills`.
5. Add its colors to `src/presentation/styles/tokens.css`, its night color to the background of `html` in `layout.css`, and its lettering there too.
6. Give its link in the drop a place in the grid of `.loot` in `layout.css`, and a glint in `src/domain/matter/ground.ts`.
   The glints lie in the order of the links: accounts, sites, code to read or install.

The type check names the places in the code that still miss the new project, and `src/new-project.test.ts` those in the styles and in the ground.
Some other unit tests list all projects or glints, and fail until the new one is added.
Nothing checks these, so look at them:

- `src/domain/stage/spot.ts`, if the shape needs another size than the others,
- the drawing of the ground in `src/presentation/page/stills/ground.ts`, which has a heap in the colors of each project,
- the stops of the background, which should lie where the sections do,
- the page as a whole, on a phone and on a wide window.

After a change to the name, the role, the card or `public/favicon.svg`, run `pnpm build && node scripts/render-images.ts` on a machine with a graphics card (the script uses Metal, so a Mac).
It draws the icons and the picture for shared links again.

## Architecture

- `src/domain` holds the rules and shapes, as pure functions ([ADR 1](docs/adr/0001-layers-and-ports.md)).
- `src/application` holds one world per section, and the director that moves the swarm between them.
- `src/infrastructure` holds the DOM and the particle simulation on the GPU ([ADR 3](docs/adr/0003-gpu-particle-simulation.md)).
- `src/infrastructure/workshop` builds the shapes in a Web Worker ([ADR 7](docs/adr/0007-the-page-never-waits-for-the-swarm.md)).
- `src/presentation` renders the profile to HTML at build time ([ADR 2](docs/adr/0002-html-first.md)).
- `src/main.ts` wires them together, and `src/architecture.test.ts` guards the borders.

## Deploy

Cloudflare Workers serves `dist` as static files, without a Worker script ([ADR 4](docs/adr/0004-cloudflare-workers-static-assets.md)).
Headers are in `public/_headers`, everything else is in `wrangler.jsonc`.

The browser asks again for every file on each visit, and gets it only when it has changed.
`_headers` knows only addresses, not status codes, so a longer lifetime would also apply to a file that is missing during a deployment.

Once, in the Cloudflare dashboard:

1. Add `gdevxy.ch` as a site, check the imported DNS records, and remove the old `www` record, because a custom domain cannot share its name with a CNAME.
2. Turn DNSSEC off at the registrar if it is on, then set the two nameservers that Cloudflare shows.
3. Create a Worker named `gdevxy-app` from this repository, with build command `pnpm build` and deploy command `npx wrangler deploy`.
4. Turn on preview builds for other branches in the build settings.
5. Add a proxied placeholder record for `gdevxy.ch`, and a redirect rule from it to `https://www.gdevxy.ch`.
6. Turn Email Address Obfuscation off, in the Security settings of `gdevxy.ch` under "Client-side abuse".
   It is on by default, and replaces email links with a script.
7. Turn the automatic setup of Web Analytics off, under Web Analytics, "Manage site", "Disable".
   It is on by default for proxied sites, and adds a script to the page.

After that, a push to `main` deploys, and other branches get a preview URL.
The first deployment attaches `www.gdevxy.ch`, as set in `wrangler.jsonc`.

Cloudflare's documentation does not say whether steps 6 and 7 matter for static files, so check the page after the first deployment:

```sh
curl -s https://www.gdevxy.ch | grep -cE 'cdn-cgi|cloudflareinsights'   # 0
curl -s https://www.gdevxy.ch | grep -c 'mailto:gdevxy@gmail.com'       # 1 or more
```

Browsers remember for a year that the site has HTTPS, so it has to keep it.
