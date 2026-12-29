# 4. Cloudflare Workers static assets

Status: accepted, 2026-12-29

## Context

The blog before it was a service with a database.
This page is static.

## Decision

Serve the build output as Cloudflare Workers static assets, without a Worker script.
Cloudflare recommends this over Pages for new projects.

## Consequences

There is no server to run or patch.
Headers live in `public/_headers`, routing in `wrangler.jsonc`.
The content security policy allows no inline script or style and no other origin.
Cloudflare can rewrite HTML on its way out. The page is wrapped in `<!--email_off-->`, and the README lists what to turn off.
Files keep Cloudflare's default lifetime, which has the browser ask again each time, because `_headers` cannot treat a missing file differently.
The browser tests run against `wrangler dev`, so they meet the same headers and the same 404 page as a visitor.
