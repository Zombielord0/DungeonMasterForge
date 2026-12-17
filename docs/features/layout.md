# Phone and laptop layout

Styling is in `src/app.css`; the header behaviour (hdrAuto) and the jump bar are in `src/app/13e-sheet.js` and `14-boot.js`.

Moved here from `CLAUDE.md` on 2026-11-17, unchanged except that `public/index.html` now means the files in `src/app/` (see "How the page is built" in `CLAUDE.md`).

## Phone and laptop layout (2026-11-17)

- **Design and plan:** `docs/superpowers/specs/2026-11-17-phone-and-laptop-layout-design.md` and `docs/superpowers/plans/2026-11-17-phone-and-laptop-layout.md`.
- **Who uses what:** players use their sheets on phones mid-fight; the DM runs the map on a laptop. Laptop and mouse layouts must not change.
- **Pop-up windows:**
  - `#modal`, `#backupModal`, `#impCharModal`, `#lvModal`, `#featModal`, `#choiceModal` and `#actModal` cap their `.box` at `calc(100dvh - 24px - safe areas)` (with a `vh` line first) and scroll inside.
  - The box's last child that holds buttons is `position:sticky; bottom` (one CSS rule using `:has(button)`), so new windows get this for free if their buttons are the last row.
  - `newsOpen` sets the What's new panel's `max-height` from where it opens. Its `top` comes from the bell, measured from where the phone header ends up.
- **Phone header (600 px and under):**
  - The slim `hdr-mini` look is applied by media query unless `hdr-full` is set ("▾ Show tabs", this visit only; the stored `dmforge.hdrMini` is for computers).
  - `hdrAuto()` toggles `hdr-away` on `<html>`. It hides after scrolling down past the header's height, shows after 24 px of scroll-up or within 80 px of the top, and hides while a form field outside the header has focus.
  - It stays shown while What's new is open. `hdrHold` ignores scrolling for 500 ms after Show tabs, because the page shifts.
- **Bottom of the page:**
  - `main` has `96px` + safe-area bottom padding, so the 🎲 Rolls dock never covers the last control.
  - The toast sits at `76px` + safe area and is hidden with opacity. `viewport-fit=cover` is on in `index.html` and `player.html`.
- **Touch (`pointer:coarse`):** `.btn.sm`, `.icon-btn`, `.cond`, `.chip` and `.ctr-b` are at least 40 × 40, `label.check` rows are 40 px, and the sheet labels are 12.5 px.
- **Jump bar:** `sheetJumpHTML(c)` makes `#sheetJump` (a div, not a `nav`, because the header's `nav a` styles would apply) at the top of the My Characters sheet. It's shown at 600 px and under and sticky under the header. Links are `[data-jump]` to `#sec-hp`, `#sec-attacks`, `#sec-spells`, `#sec-gear` and `#sec-notes`, with `scroll-margin-top`.
- **Search fields:** Catalogs, trackers and pickers use `type="search"` and the shared field theme in `src/app.css`. Search controls request autocomplete off and use the same dark palette when the browser applies autofill.
- **Spells on phones:** the filters sit inside `#spFilters`, closed unless `#spForm.filters-open`. `#spFiltersBtn` shows "▾ Filters · N on" (`spFilterCount`, `spFiltersSync`).
- **Grid columns** (`.layout>*`, `.tlayout>*`) have `min-width:0`, so wide content scrolls inside instead of widening the page.
- **Tests:** `npm run test:layout` (`test/e2e/layout.cjs`) runs at 390 × 640 touch, 768 × 1024 touch, 1366 × 768 mouse and 844 × 390 touch. `MOUSE_H` holds the mouse heights of the small controls, which must not change.

## UI polish (2026-11-18)

From a review of the Adventure, Characters and Items tabs. Checks: `npm run test:polish` (`test/e2e/ui-polish.cjs`).
- `showResult(sel)` (`01-core.js`): on screens up to 900px wide, Forge scrolls to the result (`#genOut`, `#pcOut`), 8px below the top on phones (the header slides away) or 80px on tablets.
- Laptops and tablets: `hdrShrink(y)` (`14-boot.js`) adds `hdr-auto` after scrolling past 260px and removes it below 40px (the gap stops flicking). `hdr-auto` uses the same slim look as `hdr-mini`. "Show tabs" while shrunk sets `hdrPinned` until the page is back at the top. While slim, the header keeps its full space as `margin-bottom` (that space is above the screen by then), so nothing below it moves. Without that, the page shifted about 180px a moment after scrolling, and map drags in `test:tokens` and `test:atlas` landed in the wrong place.
- `--hdr-live` is the header's real height (`hdrMeasure`, a ResizeObserver). `.side` and `.mb-side` sit under it and fit the screen. On laptops the side panel's Forge button (`.side>.btn.primary.wide[type=submit]`) is sticky at the bottom.
- Items: `#itFiltersBtn` folds `#itFilters` on phones (`#itForm.filters-open`, `itFiltersSync`), like the Spells tab. Show moved into the filters, and the three actions are in `.it-acts` (one row on phones). With no saved characters, `renderItTargets` links to the Characters tab.
- The Characters sheet's `.pc-actions`: Save to My characters is the only orange button. `lvBarHTML(c, true)` makes Level up plain there. Copy sheet as text is `data-pc="copy"` (`pcCopyText`). The side panel's copies (`#pcCampaign`, `#pcSave`, `#pcCopy`) are gone.
- `.grid2` uses `auto-fit`, so two sections share the full width. `.lvl` doesn't wrap. On touch screens, small buttons and chips are at least 44px.
- The parchment rules for `#genOut>.card:first-child` skip `.empty`, so the empty Adventure card keeps light text.
- Button icons: `.btn.ico` with `.ico-swords`, `.ico-hammer`, `.ico-plus`, `.ico-shop`, `.ico-dice` (CSS masks in the tabs' line style).

## The background picture (2026-11-18)

- **Design and plan:** `docs/superpowers/specs/2026-11-18-realistic-backdrop-design.md` and `docs/superpowers/plans/2026-11-18-realistic-backdrop.md`.
- **The pictures** are in `src/backdrop/`: `corridor-wide.webp` (2560 × 1429, laptops, TVs and phones on their side) and `corridor-tall.webp` (1080 × 1935, phones held upright, `max-aspect-ratio: 3/4`). Both were made with the ManyMotions image connector. The build fingerprints them as `/assets/backdrop-wide|tall.<fingerprint>.webp` and rewrites their names in the styling. They aren't in the offline install list; the service worker keeps each one once it's been shown, so a phone never downloads the wide picture.
- **`#bgScene`** shows the picture as a `50% 50% / cover` CSS background (dark `#06070e` until it arrives). The canvas on top is see-through and only draws live flames and a flickering glow on the picture's torches (`src/app/15-torch.js`). With reduced motion it draws nothing; the picture's own painted flames stay.
- **Torch positions** are fractions of each picture's width and height, in `BACKDROPS` in `15-torch.js`, and the same numbers in `PICS` in `test/e2e/backdrop.cjs`. Torches that `cover` crops off-screen get no flame.
- **To swap a picture:** run `python tools/make-backdrop.py <source> src/backdrop/corridor-wide.webp` (or `… corridor-tall.webp 1080` for the tall one), measure where the flame bases are, update `BACKDROPS` and `PICS`, then run `npm run test:backdrop` and look at it.

## Folding lists and sheet sections (2026-11-18)

- `src/app/19-fold.js`. Every `.sec` whose first child is a `.sec-h` with an `<h3>` inside `#spList`, `#itList`, `#bsList`, `#pcOut` or `#rosterMain` gets a ▾ `.fold-btn` at the right of its header. Clicking the button or the bar (not other buttons, links or fields in it) toggles `.folded`, and CSS hides everything in the section except the header.
- The key is `<list>|<first text of the h3>` (`it|Your custom items`, `sp|3rd spells`, `sheet|Skills`). Each choice is kept in `localStorage["dmforge.fold.v2"]` as `{key: true (folded) | false (open)}`; the older `dmforge.fold.v1` (a list of folded keys) is read if v2 is empty. It's a display choice, so it isn't in `BACKUP_KEYS`.
- **Starting state (owner, 2026-11-18):** a group nobody has chosen for starts folded in a list (Items, Spells, Monster Manual) with 2 or more groups. Character sheet sections start open. `foldSet` only shows; `foldChoose` shows and remembers.
- **Searching:** while `#spQ`, `#itQ` or `#bsQ` (`FOLD_SEARCH`) has text, newly drawn groups show open without changing what's remembered. The lists redraw on every search change, so clearing the search folds them again.
- Tests that click rows in these lists must open a group first (`#itList .fold-btn`), as `test:polish` does.
- A `MutationObserver` on each list re-runs `foldify` after a redraw; it's idempotent (`data-foldk` marks done sections). No render function needs to know about folding.
- Lists with 2 or more top-level groups get one `.fold-all` switch (`foldAllSync`) in the first group's title bar: Fold all, or Unfold all once every group is folded. It sits in the bar (and the buttons are 24px with negative margins) so the list doesn't move down: `test:polish` checks the phone item list starts on the first screen. The whole bar is the touch target. Character sheets (`#pcOut`, `#rosterMain`) get the switch too, in their first section's bar; on a sheet it works on every `.sec.foldable`, since the sections sit inside cards (`foldGroups`, `foldBox`).
- **Title widths (CSS):** a list title stays on one line and is cut with … only if it would leave less than 104px for the count and buttons. A sheet title keeps its full width (the hint text in its bar wraps instead) and wraps only when it's longer than the bar. `test:lorelink` checks this on a 360px phone.
- `sheetJump` calls `foldOpen` so jumping to a folded section opens it.
- Check: `npm run test:lorelink` (the folding part).

## Rulebook parchment (2026-11-23)

- **Where:** the parchment areas from before, which are generated adventures and briefs (`#genOut`), NPC cards, forged monsters and the monster builder preview. Spells, items, the Monster Manual, the character sheet and the Journal stay stone.
- **Why:** the owner chose the look from a picture of a 3.5-era rulebook page.
- **The paper** is `--book-paper` (used through `--parch`): yellowed, with soft brown mottling (the layer with `baseFrequency='.007'`, which the check looks for), faint creases and darker edges. It's all SVG noise and gradients, with no picture files and nothing from the book.
- **The ink and headings:** near-black ink, in EB Garamond until 2026-11-24 and Metamorphous since (both open licence, loaded with the other Google Fonts), and steel-blue capital headings (Cinzel) over a thin rule.
- **The parchment font (owner's pick, 2026-11-24):** the parchment areas' text is in **Metamorphous** (open licence, Google Fonts), an old-manuscript lettering; headings stay Cinzel. The owner first asked for a font called "Wetlands" (not found), then sent Dalek (K-Type), which is free for personal use only and needs a paid licence as a web font, so it isn't used. Bangers and Germania One were the other previews.
- **The book font on stone:** spells, items, the Monster Manual, the character sheet and the Journal use EB Garamond too, in their usual stone colours.
- **The check:** `npm run test:book` checks that the parchment areas are on the paper with ink at least 4.5:1 against a stained spot, and that the other five areas stay stone in the book font.
- **To undo it,** delete the "Rulebook parchment" block at the end of `src/app.css` and the EB Garamond and Metamorphous families in `src/index.html`'s font link. Design: `docs/superpowers/specs/2026-11-23-book-pages-design.md`.

## UI review fixes (2026-11-24)
- **Fight bar** (`#fightBar`, `fightBarSync`, `liveFight` in `05-tracker.js`): phones only, on the Tracker, while an encounter is Active with a turn set. It shows the round, whose turn and who's next, and its Next turn presses the encounter's own `[data-ea="next"]`. `body.fight-on` lifts the roll dock and the toast above it. The bottom bar's Encounter shortcut jumps to the live fight (`fightJump`).
- **Phones put the open thing first:** the Tracker's campaign list comes after the campaign (CSS `order`), and `rosterFoldPhone` (in `14-boot.js`) closes "Your characters" when a character is open. The Tracker's section links are one sideways-scrolling row.
- **Touch targets:** a `(pointer:coarse)` block makes buttons, boxes and selects at least 44 px tall (tick boxes 24 px in taller rows). Fold arrows stay narrow, because the whole title bar folds and long titles must still fit (`test:lorelink`).
- **Fight controls:** once initiative is rolled, Next turn is the gold button; Next Session and Save as template sit in `.enc-more` ("More").
- **Laptop header:** `#storeBadge`, Backup and the bell share the title's row (the nav gets `order:3; flex-basis:100%` above 600 px, not in the compact header).
- **Skip to content** (`#skipLink`, the first thing Tab reaches) focuses the active view.
- Checks: the "UI" lines in `test:qabrowser`.

## Side menu (2026-11-24)

The owner asked for the tabs on the left, scrollable, searchable and foldable, with sections under the main tabs. Design: `docs/superpowers/specs/2026-11-24-sidebar-search-design.md`. Code: `src/app/21-sidebar.js`. Check: `npm run test:sidebar` (`sidebar.cjs` offline, `sidebar-portal.cjs` signed in, port 8892).

- **The links:** the `<nav>` that was in the header now sits in `<aside id="fside">`. `sideBuild` moves its `a[data-view]` links into groups (`SIDE_GROUPS`) and rows (`.fside-row`). Portal still hides and shows the same links, and `sideSync` (called at the end of `route()`) hides empty groups and marks the open section.
- **Sections** (`SIDE_SECTIONS`): Campaign Tracker (its 14 sub-tabs, set through `subTab`), Villains & Monsters (`monMode`), Items (`itMode`) and World (`W.mode` place or build). They start folded; the ▸ arrow shows them. `sideGo(view, section)` opens either.
- **Folded search:** a folded menu shows 🔍 (`#sideSearchBtn`), which unfolds it with the search box focused.
- **Tracker sections with no campaign:** the empty Tracker says "<Section> is kept in a campaign" and its **+ Start a blank campaign** (`data-newcamp`) stays on that section.
- **Folding:** `«` sets `html.fside-folded` (56 px, icons from the tabs' `--ic`), kept in `dmforge.side.v1` and applied before paint in `index.html`. Not in backups (a UI choice).
- **Layout:** the menu is fixed under the header (`top: var(--hdr-live)`). `body` gets `padding-left: var(--fside-w)`, and the header undoes it so it stays full width. The laptop's "Hide tabs" button is gone; phones keep "Show toolbar".
- **Phones:** the bottom bar stays. **More** calls `sideOpen()`, which slides the menu in over a shade (`#fsideShade`). Escape, the shade, ✕ or picking a tab closes it.
- **Search** (`sideSearch`, 150 ms after typing, from 2 letters), with at most 5 rows per group:
  - **Your stuff:**
    - `PCS.roster` (any text on the character, found with `sideHits`);
    - Tracker campaigns' NPCs, Lore, quests, loot, sessions, encounters and notes;
    - World places, Your NPCs and homebrew, each only when that tab is allowed (`Portal.views`);
    - for players, the Journal page's text.
  - **Rules:** `compendiumMatches` (split out of `compendiumSearch`) for both editions, or the open campaign's edition, plus "Show all … in the Compendium".
  - **Tabs:** tab and section names.

  - Words of one letter are ignored (QA-2: `<b>x</b>` left single letters that matched everything).
  - Rules rows are grouped by kind and name: one row, with the other editions and book references as `.fside-ed` buttons (`data-side-alt="row:n"`).
  - Each of your own results has a `where` ("Campaign "X" › Lore › …"), shown in a toast when it opens.

  A result opens its page, and `sideReveal` finds the words there, opens folded parts, scrolls to them and flashes a gold outline (`.side-flash`). Rules results open the rules window over the page.

## Home page, rooms and the compact Spells tab (2026-12-09)

- **Home page** (`22-home.js`, `#view-home`, `npm run test:home`, port 8889).
  - **Signed out**, the gate is a full-screen welcome over the corridor (`showWelcome` in `portal.js`, `html.gate-home`): the owner's line "Beyond these gates lies infinite adventure. Are you the creator of worlds or the champion of legends?", then Sign in, Create an account, Install app and Use without an account. Sign in and Forgot password keep the corridor and have a ← Back link.
  - **Signed in**, a fresh sign-in lands on `#home` (`renderHome`). It shows the current campaign, a Switch campaign list (only with more than one campaign; `Portal.switchCampaign` reloads to `#home`), Weave new destinies (`Portal.newCampaign`: the setup screen with only the create form), Join a campaign with a code, and Sign out.
  - Both panels show to everyone: Creator of worlds (DM tiles, `HOME_DM`) and Champion of legends (player tiles, `HOME_PC`), the person's own role first and marked "Your role". A player's DM tiles are dimmed (`data-home-off`) and open Weave new destinies.
  - **Home stands alone** (owner, 2026-12-09): `route()` sets `html.on-home`, which hides the side menu and the phone's bottom bar until a tile is picked.
  - `route()` opens the tab used last (`dmforge.lastView`, a UI choice, not in backups) when the address has no tab. Home is at the top of the side menu.
  - `route()` can run before `22-home.js` has loaded, so it only calls `renderHome` once `window.homeReady` is set.
- **A room behind each tab.** `ROOM_OF` in `14-boot.js` sets `<html data-room>` and fires `forge-room`: library (Spells, Compendium, Feats, Homebrew), beast hall (Monsters), war room (Tracker, Adventure, DM Settings, Party), armoury (Characters, Items), tavern (NPCs), map room (World, Dungeon Map). Every other tab keeps the corridor.
  - The owner made the pictures. They're in `src/backdrop/room-<name>-wide|tall.webp`, and the build fingerprints them as `backdrop-room-…`.
  - The map room has only a tall picture, so laptops show the war room there until a wide one exists.
  - Their lights (`L(x, y, kind)`: torch, fire, candle, lantern, crystal) are in `BACKDROPS` in `15-torch.js`. Only torches and fires get a flame; the others only glow. `npm run test:backdrop` checks every tab's room.
- **The compact Spells tab** (owner's mock-up, `npm run test:spells`).
  - The top bar (`#spForm.sp-top`) holds the search, the edition switch and the level chips. Everything else is in `#spFilters`, folded under **More filters** on every screen; its button counts the filters set there.
  - The list starts as one line ("▸ Spells: N spells. Pick a level or search to see them. Open all"). It shows spells once a level is picked, a search typed, a filter set or Open all pressed (`spBrowsing`, `SP.all`).
  - `#spShowing` says what's shown, with a Clear link that runs `#spReset`. Picked levels open their groups (`foldify` in `19-fold.js`).
  - Tests that need spell rows press `#spList .sp-fold-open` first.

## The sheet's header card (2026-12-16)

The owner asked for every stat-defining part of the standard character sheet in one header (design agreed from mockups in the thread; `/mnt/project-files/sheet-header/merged-header-mockup-v5.png`).

- `rosterHTML` (`13e-sheet.js`) draws one card, `.card.sheet-head[data-table-vitals]`, at the top of the sheet: `[data-ru-head-top]` (empty slot), the ability scores (`.abil`: score input and modifier roll side by side in `.ab-line`, the save roll on its own line), the vitals (`#sec-hp`: Current HP, Max HP, Temp HP, AC, Speed, Initiative, Proficiency, Passive Perception, Hit dice), speed and senses notes, `#sec-conditions`, the character details (`[data-table-more="setup"]`, now inside the card: name, size, level, gender, alignment, player, XP, level up, progressions, export, spell cards, delete), and `[data-ru-head-foot]` with the native red rest buttons.
- `23-ru-roster-gallery.js` moves the overview `#ruSheetSummary` (portrait, name, HP/AC/Initiative tiles) into `[data-ru-head-top]` and the section jump toolbar into `[data-ru-head-foot]`. Since 2026-12-17 phones show it too, in the same card at the top of the Play tab (Standard and Gestalt). The observer on `#rosterMain` ignores the overview's own redraws, or it would redraw forever.
- **Matched to mockup v5 (owner: "This is what I approved", 2026-12-16).** While the overview shows inside the card, the visible vitals are Temp HP, Speed, Proficiency, Passive Perception, Hit dice and Size (`sheetSizeVitHTML`); the details row is Level, Gender, Alignment, Player, Experience and Subclass (`sheetSubclassFieldHTML`, which holds `data-subpick`/`data-subchange`; `lvBarHTML(c, false, true)` leaves the subclass out); the level bar and action buttons share one row (`.head-actions`).
- Name, Current HP, Max HP and AC (`.rc-name`, `.vit-edit`) stay in the page but hide until the header's pencil or the HP/AC plate (`[data-ru-edit]`) opens them: `sheetHeadEdit(c, on)` sets `SHEET_HEAD_EDIT` (the character's id) and the card's `head-editing` class. The duplicate portrait box, the tags line and the native Initiative tile (`.vit-init`) hide there too; the overview tile clicks that native button. Without the overview (phones, drafts before the overview draws) everything shows as before. Tests that fill those fields click `.ru-sheet-edit` first.
- The card is not a movable box (its first child isn't a `.sec-h`), so it always stays first. `readinessHTML` comes after it.
- Phones: `13j-table-view.js` moves the nested details back into the "Character setup" fold, and the full conditions list into its own "Conditions & concentration" fold inside the card (its title names what is on). Everything else in the card stays as on laptops (owner, 2026-12-17); Passive Perception is in the card, not on the Skills tab.
- **The sticky strip on Play** (`syncSheetStrip` in `13j-table-view.js`): while the Play tab shows the overview, the strip `.mobile-sheet-quick` floats (`strip-float`, a negative margin from its measured height `--ru-strip-h`) and is tucked (`strip-tucked`, hidden and `inert`) while the overview's plates are below its sticky top. Scrolled past them, it shows again over the page. Other tabs and laptops keep it as before. Tests that use its HP buttons on Play scroll first or use another tab.
- **Gestalt sheets (owner: "This should also be done for gestalt builds", 2026-12-17).** The Gestalt "Character setup" panel (`#sec-gbscores[data-ru-gestalt-setup]`, `gestaltSheetHTML` in `07d1`) is the Gestalt header card: it carries `.sheet-head.gb-head`, the `[data-ru-head-top]` and `[data-ru-head-foot]` slots, and stays first (`13i-reorder.js` no longer moves Attacks, Turn and Combat above it). Inside: score tiles with each save as a roll button (`gestaltAbilityGridHTML`, `[data-gbsave]`/`[data-gbsaveroll]`), the vitals (`gestaltVitalsHTML`: Current HP `[data-gbhpcur]`, Temp HP `[data-gbhptemp]`, Speed, Proficiency, Passive Perception, Hit Dice left, and death saves at 0 HP; these moved out of Combat), Level and experience, and Build & character files. The pencil still opens Change build; the HP plate focuses Current HP and the AC plate the base AC choice (`[data-gbac]`, Combat). The foot holds the jumps and Short/Long rest buttons that click the Resources section's own `[data-gbrest]`. The Gestalt Initiative plate is a plain box (no roll yet), square like the others.
