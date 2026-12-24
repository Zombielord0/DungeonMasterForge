# Public pages and the sponsor spot (2026-12-24)

Pages outside the app, for people who haven't signed in. Plain HTML and one shared style, with no app code.

- `/discover.html`: what Realms Unbound does, for players and DMs. It ends with the one sponsor spot.
- `/advertise.html`: the spot explained to advertisers, with a form. `/advertise-thanks.html` shows after sending.
- Sources: `src/pages/`. `tools/pages.mjs` fills in the style, the footer and the sponsor, and `tools/build.mjs` writes the pages to `public/`. Pictures there become `/assets/page-<name>.<fingerprint>.webp`.
- **A new standalone page must be in `STANDALONE` in `src/sw.js`**, or the offline helper saves it over the app's own page.

## Putting up a sponsor

Fill in `data/sponsor.json`: `name`, `line` (what they offer), `url` (https) and, if they have a logo, `image` (a square `.webp` file name in `src/pages/`). Empty the name to open the spot again. The link is marked `rel="sponsored"`. A bad entry stops the build.

## The advertiser form

It uses Netlify Forms. In the Netlify site, **Forms → Enable form detection** must be on before the deploy, and an email notification has to be added there for messages to reach an inbox. The local copy only shows the thank-you page.

Check: `npm run test:pages`, and `test/pages.test.mjs` in `npm test`.
