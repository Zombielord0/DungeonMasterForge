# Public pages and the sponsor spot (2026-12-24)

Pages outside the app, for people who haven't signed in. Plain HTML and one shared style, with no app code.

- `/discover.html`: what Realms Unbound does, for players and DMs. It ends with the one sponsor spot.
- `/advertise.html`: the spot explained to advertisers, with a form. `/advertise-thanks.html` shows after sending.
- `/privacy.html`: what the site keeps, who sees it, ad cookies, and a form for deletion requests. Keep it true when what the site stores changes.
- Sources: `src/pages/`. `tools/pages.mjs` fills in the style, the footer and the sponsor, and `tools/build.mjs` writes the pages to `public/`. Pictures there become `/assets/page-<name>.<fingerprint>.webp`.
- **A new standalone page must be in `STANDALONE` in `src/sw.js`**, or the offline helper saves it over the app's own page.

## Putting up a sponsor

Fill in `data/sponsor.json`: `name`, `line` (what they offer), `url` (https) and, if they have a logo, `image` (a square `.webp` file name in `src/pages/`). Empty the name to open the spot again. The link is marked `rel="sponsored"`. A bad entry stops the build.

## Google ads (owner's choice, 2026-12-24: "Google ads across the site")

The owner's publisher ID is in `data/ads.json` (sent 2026-12-25); empty it to turn all of Google's code off. With it, the build adds Google's ownership tag to the app's page and `/discover.html`, Google's script to `/discover.html` only, and writes `/ads.txt`. With `slot` (the ad unit's number) as well, the ad shows on `/discover.html`.

- **Not inside the app yet.** The page guard (`00-guard.js`) removes every frame added to the app, and Google's ads are frames. Its script would also run beside signed-in people's data. Google's ads can't be tested there until it has approved the site. `/discover.html` shares the app's address, so once ads are on, Google's script could technically read the app's saved data and sign-in cookie there as well. Serving that page from its own address, with no sign-in, would separate them.
- **Where Google forbids ads:** chat, screens that are only menus or sign-in, and near buttons. Keep them off the tabs that show book text (Compendium, Spells, Feats, Items, Monsters, Characters): Google bans content that infringes copyright.
- **Steps for the owner:** the site must be live with the ID in it before Google reviews it. Then in AdSense: Sites → Add site → verify with the **Meta tag** or **Ads.txt** choice (not the code snippet, which Google looks for on the home page) → Request review, and Privacy & messaging → turn on the European regulations message (its certified consent pop-up). Leave Auto ads off.

## The forms

Anyone can type any email address into the privacy form: before erasing or sending anything, reply to the address on the account and wait for a yes.

The advertiser and privacy forms use Netlify Forms. In the Netlify site, **Forms → Enable form detection** must be on before the deploy, and an email notification has to be added there for messages to reach an inbox. The local copy only shows the thank-you page.

Check: `npm run test:pages`, and `test/pages.test.mjs` in `npm test`.
