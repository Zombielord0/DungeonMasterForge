# PR 41 QA follow-up

This batch follows the December 12 audit. It targets the existing preview, not production.

- Private characters preserve conflict drafts and let the player keep both versions or load the account copy. Campaign switches use the same save guards. Account-backed saves distinguish pending work from a confirmed write and show the last confirmation time.
- World Builder preserves a campaign addition across a failed save and retry, including reload. Account list sync compares individual records with the last confirmed snapshot to retain independent edits and deletions.
- Artwork labels distinguish a browser copy from a confirmed account copy. The preview-only account-art server gate is unchanged. Production enablement requires a separate decision and a real hosted upload, clean-browser read, and delete test. Private art is not automatically shared with a campaign.
- In-app approval notifications continue working. The email picker remains unavailable while the account API reports email delivery unavailable; no delivery provider was added.
- A fresh visitor confirmed signed out can read Home before the rules workspace downloads. The rules all load before the first tool opens. Returning, offline and direct-link users keep full startup. This is not per-catalog splitting for signed-in play.
- Page headings, Player Display fullscreen, DM session check, phone quick-action customization, and a disposable, isolated demo campaign are covered by focused viewport and browser tests.
- Snapshot comparison is deliberate: after building, run `node test/e2e/qa-access-visual.cjs --visual` with the same Chromium and system fonts. Use `--update-visual` only for reviewed, intentional changes. The regular accessibility checks run without pixel snapshots.

## Legacy hostname

The old hostname is a separate, static forwarding project, not another copy of the app. It forwards recognized public bookmarks to the new hostname. Query strings and unrecognized fragments, including old sign-in/reset credentials, are not sent onward. The fallback link tells returning users to request a fresh sign-in link if needed. Browser-only data remains tied to the old origin; a redirect does not migrate it. The Realms Unbound production deploy, database and Identity settings were unchanged.

## Release gates

Run the exact-head GitHub suites and verify the matching Netlify deploy. Retest private conflicts, account list deletes, World Builder retry and campaign switching with two authenticated browsers, then check the physical-phone workflows. Do not use production records as fixtures. No merge to main or production deployment without approval.
