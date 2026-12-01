# Phone table view and update bar: design (2026-11-29)

Status: **approach agreed, design not yet approved by the owner, nothing built.** The next chat should play this back to the owner, get a yes, then write the plan (`docs/superpowers/plans/`).

## Why

The owner asked for "a mobile app". The real needs behind it:

1. **Updates need a re-download.** After a production deploy, players with the installed app keep seeing the old version until they reinstall.
2. **Too much scrolling on phones.** This is the biggest complaint. The users are mostly **players at the table**, and during a session they use spells, abilities, HP tracking and stat lookups (owner: "all of the above").

## What exists today (measured 2026-11-29)

- The Forge is already an installable PWA (`public/manifest.webmanifest`, `src/sw.js`, Install app in `18-news.js`).
- `src/sw.js` already fetches the page network-first. The stale-version problem comes from phones **resuming a suspended app** instead of reloading it, so the running page never re-fetches.
- On an iPhone 13 viewport (Playwright `devices["iPhone 13"]`), the sheet of the Companion fixture `test/e2e/fixtures/companion-zook.json` (Ranger 7) is **12,630 px, about 19 screens**. Attacks start at screen 6, Spells at screen 7, and Inventory takes about 5 screens. The first two screens are setup fields (level, gender, alignment, player, XP, Level up, Another class, a help paragraph). There's a jump-chip row (HP, Attacks, Spells, Gear, Notes), but it only scrolls the long page, and it overflows the screen edge. A bottom bar (Sheet / Spells / Encounter / More) and a floating Rolls button also exist.

## Approaches

- **A. Table view built into the current sheet (chosen by the owner).** On phones, the existing sheet sections are grouped into tabs with a bottom tab bar and a fixed top strip. The laptop layout doesn't change. One sheet's code, so features, fixes and `test:sheet` keep working.
- B. A separate phone-only play screen written from scratch. Rejected: it duplicates the sheet and goes against the owner's 2026-11-19 choice of one character sheet.
- C. An app-store wrapper (Capacitor). Not chosen: it doesn't fix scrolling, costs $25 for Google and $99 a year for Apple, and Apple needs a Mac (the owner is on Windows). It can be added on top of A later if wanted.

**Hosting doesn't change:** Netlify, the PWA, and the same accounts and campaigns.

## The design

### Part 1: "New version ready" bar (do first; small)
- When the app comes back to the front (`visibilitychange`) or about every 30 min while it's open, call `registration.update()` and/or compare the page's build fingerprint with the server's.
- If a newer version is out, show a bar: "A new version of the Forge is ready" with a **Reload** button. Never reload by itself: a player might be mid-edit. Campaign saves wait 600 ms (`Store.save`), so Reload should flush pending saves first.
- Also add `public/compendium-coverage.json` (build output, 3.5 MB) to `.gitignore`.

### Part 2: table view (phones only, about ≤ 700 px wide; the builder picks the exact breakpoint)
- **Top strip, always visible:** name, HP with quick − / + buttons (and temp HP), AC, speed, conditions, concentration.
- **Bottom tabs**, each about one screen:
  - **Play:** ability scores and saves (compact grid), attacks, abilities with uses left, Initiative.
  - **Spells:** slot counters and the prepared spell bubbles (tap → spell window → Cast).
  - **Skills:** compact skills list, passive Perception, proficiencies and languages.
  - **Gear:** equipped items, inventory, coins.
  - **More:** features and traits, notes and backstory, and **✎ Character setup** (level, Level up, Another class, subclass, alignment, player, XP, campaign).
- The character list (Your characters) and the forge/import buttons don't sit above the sheet on phones; they move behind a character switcher.
- The current jump chips and the bottom bar get merged or replaced by the new tab bar, not stacked with it. The floating Rolls button must not cover the content.
- Remember the last tab per character (a UI choice, like `dmforge.side.v1`, not in backups).
- Sections are **moved and tightened**, not rewritten. Same functions (`renderRosterMain`, `rosterHTML`, fold logic in `19-fold.js`).
- **Look:** keep the current stone-and-gold style (no wood). Use the frontend-design skill for density and type on small screens: smaller type, denser rows, thumb-reach targets of at least 44 px.

### Goals, non-goals and anti-goals
- **Goal:** anything a player needs during a turn is at most one tap away, with no long scroll on any tab.
- **Non-goals:** DM tools on phones (Tracker, map editor), app stores, a new visual theme.
- **Anti-goals:** a second sheet that drifts from the laptop one; changing the laptop layout; breaking `test:sheet`, `test:layout`, `test:sidebar` or `test:qabrowser`'s phone checks.

### Tests to add
- Part 1: a Playwright check that serves version A, then version B, fires `visibilitychange`, and sees the bar; Reload shows the new version.
- Part 2: on an iPhone 13 viewport, each tab of the Zook fixture's sheet is at most about 1.5 screens (Gear may scroll for long inventories), the top strip stays visible, HP ± works, and the tab survives a refresh.

### Left to the builder
Exact breakpoint, tab icons, how Gear handles very long inventories, and whether Encounter/turn order becomes a tab or stays in the bottom bar (ask the owner if unclear).

## Next steps
1. The owner approves this doc (or corrects it).
2. Write the plan with superpowers:writing-plans.
3. Build Part 1, then Part 2, each with the usual tests and reviews (`CLAUDE.md`, "Finishing a piece of work"). Part 2 touches sheets, so check whether the security review applies.
