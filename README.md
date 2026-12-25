# Realms Unbound

Live at https://realmsunbound-rpg.netlify.app

## Layout

- `src/index.html`, `src/app.css` and `src/app/*.js`: the Forge itself (one page). `npm run build` puts them together into `public/index.html` and `public/assets/`.
- `data/`: the built-in spells, monsters and items.
- `src/portal.js`: player and DM portals (sign-in, shared characters, Party tab, whispers). Built into `public/portal.js`.
- `netlify/functions/api.mjs` + `netlify/lib/`: the campaign API at `/api/*`.
- `netlify/database/migrations/`: database tables, applied automatically on deploy.

## How the portals work

- The DM signs in, creates a campaign and shares its join code. The campaign name is optional (it's "New Campaign" until renamed), and the DM can rename it from the account button. **Not now** on the setup screen lets a new DM look around first.
- Players create an account, enter the code once, and see: Characters, Spells, Feats, Items, Journal, Chat (with the DM, and a party chat the DM can't see).
- The players' **Journal** shows the quests, session recaps and Lore the DM shares (quest notes and DM-only sections never). The DM's **📱 Show players** button on an encounter puts the turn order on players' phones (Bloodied or Down, never HP). Players can tick **Share my rolls with the DM** in the roll dock.
- The DM sees every tool plus **Party**: every player's sheet (click to view or edit), an activity feed of changes, and a private chat with each player.
- The DM's **Homebrew** tab adds custom subclasses, backgrounds, feats and species. Everyone in the campaign sees them in the character creator, Level up window and feat list; only the DM can change them.
- If the DM and a player save the same sheet at once, whoever saves second is asked which version to keep.
- Signed in, the DM's Campaign Tracker, World, NPCs, custom items and homebrew monsters are saved privately to their account, so they're on every device they sign in on. Changes made without a connection upload when it comes back.
- "Use without an account" keeps the old behaviour: DM tools, saved in this browser only.

## Dungeon maps

- Pick a **Theme** and a **Style**: Parchment, Classic blue graph paper, or Dark for TVs and screens.
- Hover a room to find it in the Room Key, and click it to jump there. **+** and **−** zoom in and out, and you can drag to move around.
- **Import a map:**
  - **Picture…** loads a map picture from Dungeondraft, Dungeon Scrawl, Inkarnate, a book or a scan. Set **Squares across** (and nudge the grid) until the grid lines up. Then tick **Place rooms** and click the map to number each room, and write notes or press **🎲 Roll contents**.
  - **VTT file…** loads Dungeondraft's `.dd2vtt` files with their grid and walls.
  - **Map file…** loads a map saved with Export.
- **Export:**
  - **Map file** saves everything about a map, including imported pictures, to share or move to another computer.
  - **Foundry / VTT** saves a `.dd2vtt` file. Foundry opens it with the free "Universal Battlemap Importer" module.
  - **Roll20 picture** saves a picture at 70 px per square.
- **Download player map** saves a copy without traps, secret doors or the boss marker, to hand to players.

## Showing the dungeon map on a TV

The Dungeon Map tab has three parts:
- **Your maps:** picture cards of every map you've saved to a campaign or a World place, each with **✏ Edit** and **▶ Run**.
- **Build:** generate, draw or import a map.
- **Run:** the map full screen, with the TV and fog tools, tokens and handouts beside it and the Room key underneath. **✕ Done** or Esc goes back.

1. Open **Dungeon Map** and press **▶ Run** on one of your maps (or **▶ Run for players** while building one).
2. Press **📺 Host for players**. A second window opens. Drag it onto the TV or second monitor and double-click it for full screen.
3. Players see only what you reveal. With the fog tools you can:
   - **Room:** click a room or corridor.
   - **Brush:** paint squares.
   - **Box:** drag a rectangle.
   - **Secret door:** click an "S" once the players find it.
   - Use the **Reveal on TV** buttons in the Room Key, which also work with the keyboard. A secret door turns green on your map once the players have found it.
   - Switch **Mode** to **Hide** to cover areas again, and use **Undo** if you make a mistake.
4. **Running a fight:** in Campaign Tracker → Encounters, press **▶ Run fight** to open the fight in its own window:
   - everyone in initiative order, with HP and AC;
   - **+ Condition** for foes and heroes (a hero's goes on their sheet);
   - the current creature's stat block;
   - **Add a condition** with how it ends and its save. Pick the caster and the spell to fill these in.

   **Next turn** reminds you of each save, and damage to a concentrating foe asks for its concentration save. Answer with **Saved / Failed** or **Kept / Lost**.

   **Turn order on the TV:** press **📺 Show on TV** on a fight. The TV shows whose turn it is and the round. Monsters show only as Bloodied or Down.
5. **Handouts:** on the **Handout** tab, show a picture from your computer, or type a letter or note to show on parchment. **Back to map** returns to the dungeon.
6. **Tokens:** press **+ Party**, **+ Fight** (the fight on the TV, else the campaign's running fight, else its planned one; with several planned fights it asks which), or type a name and press **Add**. Then choose the **Tokens** tool and drag them. Tokens in the fog stay hidden from players.
7. **Shift+click** the map to flash a ring on the TV.
8. Traps never show on the TV.

Everything stays on your computer, and no internet traffic or Netlify usage happens during play. Fog is remembered on this computer. Press **Save** to keep it with a campaign.

## Live table

Play online, or at the table with everyone on their phones. In the Dungeon Map's **Run** mode, the DM presses **▶ Go live**. Signed-in players of the campaign then open **Live table** (or tap **Join the table** on the banner) and see the map with the DM's fog, so they only see what the DM has revealed. Players drag their own hero to move it (walls, other tokens and hidden squares stop a move), ping the map to point something out, and see the distance in feet. The DM can **Lock player movement** and **End** the table. Heroes, NPCs and monsters can have a picture, and the ✎ beside a token sets the name players see (blank shows ???). It connects each player straight to the DM's browser; the owner can add a relay for strict networks (see `docs/features/live-table.md`).

## Shops

On the **Items** tab, press **🏪 Generate a shop**. Choose the kind of shop, the settlement (village, town or city) and the party's level, and press **🎲 Roll again** until you like it. **Buy** takes the coins from the character chosen in "Give items to" and adds the item to their inventory.

## Random encounters

In **Campaign Tracker → Encounters**, pick where the party is and how hard the fight should be, then press **Roll**. You get monsters that live there, sized for your party's level, with a note on what they're doing. The fight is added to your encounters.

## Calendar and weather

Each campaign in the **Campaign Tracker** has a **Calendar** tab. It shows the day, season, time and weather. Use the buttons for rests, the next morning or travelling several days, and new weather is rolled for each day. Pick the climate and starting season to suit your world. Rests, travel and your own notes are logged.

## The menu, search and phones

The tabs are in a menu on the left, in groups. Tabs with sections (Campaign Tracker, Villains & Monsters, Items, World) have a ▸ arrow that shows them. The **search box** at the top of the menu finds everything that matches: your characters (their spells, gear and notes), your campaigns' NPCs, Lore, quests, loot and sessions, World places, Your NPCs, homebrew, the rules (spells, items, monsters, feats, classes, species, backgrounds) and the tabs themselves. Click a result to go straight to it, and a note says where you landed; **↓**, **↑** and **Enter** work too. A rule that's in both rulebooks is one row, with buttons for the other edition. Press **«** to fold the menu to icons, and **🔍** to open it again ready to search.

The Forge works on phones as well as computers. On a phone the bottom bar has quick links, and **More** opens the menu from the left. The header is one slim line that slides out of the way while you scroll or type and comes back when you scroll up (tap **▾ Show toolbar** for the full header). On **My Characters** a jump bar takes you straight to HP, Attacks, Spells, Gear or Notes. On **Spells**, tap **Filters** to narrow the list. Buttons are bigger on touch screens, and pop-up windows always keep their buttons in view.

## Gestalt characters

Gestalt is a house rule for the 2024 rules: a character advances in two classes at once and stays one character level (a level 5 Fighter/Wizard has both classes' level 5 features).

- **Make one:** Characters → build step by step → tick **Enable Gestalt Rules**, pick a variant (Restrained, Balanced or Heroic; Balanced is recommended), then Class A and Class B. The builder explains what each variant changes.
- **Play:** the sheet shows both classes, each class's spells and resources, one Concentration, a turn tracker (one action, one spell slot a turn) and attacks from your gear. Level up from the sheet; both classes move together.
- **DMs:** Tracker → Sources → **Gestalt rules** sets who may play Gestalt characters, which variants, whether new ones need your approval, which homebrew classes count, whether 2014 subclasses are allowed, and how much a Gestalt character counts for encounter difficulty.
- **Move and convert:** ⬇ Save as file on any sheet, then Import character (here or on another device). ⇄ Convert to Gestalt on a 2024 sheet makes a Gestalt version and keeps the original.
- **Rules:** Compendium → Other rules → the "Gestalt …" entries.

## Importing characters

On the **Characters** tab, press **⬆ Import character** and choose a character file from the **5e Companion App** (in the app, open the character and use Export or Share) or a **fillable PDF character sheet** (one you can still type into, like the official 5e sheet). Pick the 2014 or 2024 rules. You'll see what matched, what becomes homebrew and anything that couldn't come across, then press **Import**. The Forge keeps the character's ability scores, skills, gear, coins, spells and story, and works out the rest itself, so levelling up, rests and dice all work.

Subclasses, species, backgrounds, feats and spells the Forge doesn't have are added to **Homebrew** automatically, with their rules text from the file. A PDF has only names, so homebrew made from a PDF has no rules text: add it in the Homebrew tab. A scanned or "flattened" PDF can't be read. If a player imports while signed in, that new homebrew waits for the DM: it appears under **Waiting for approval** on the DM's Homebrew tab, and only that player's character uses it until the DM approves it. If the DM doesn't approve a subclass, feat or spell, it's taken off the character; a species or background stays, with a note to choose another with the DM.

## Lore and MythWeaver

Each campaign in the **Campaign Tracker** has a **Lore** tab for places, items, monsters, encounters and anything else worth remembering. Search it, filter by type, tap an entry to read it, and use **+ Add entry** or **Edit** to write your own (you can use **bold**, *italic*, # headings and - lists). Parts marked 🔒 DM only are just for you. An entry with a picture link can be shown on the TV.

To bring in a campaign from **MythWeaver**, export your account data from MythWeaver, then press **⬆ Import campaign** in the Campaign Tracker and choose the file. Tick the campaigns and characters you want. Sessions go to Sessions, NPCs to NPCs, everything else to Lore, and characters to the Characters tab. Your MythWeaver account details aren't kept. Importing the same campaign again updates it and keeps anything you added in the Forge. Lore is stored in this browser with the campaign, so it's in your 💾 Backup file; a big campaign takes a good share of the browser's space, and the import window tells you how much.

## NPC pictures

On a campaign's **NPCs** tab, every NPC has a picture frame. Press **🖼 Add picture…** to pick one from your computer, or **🔗 Link** to use a picture link that starts with https://. Press **📺 TV** to show it on the players' screen. Only the picture is shown, never the NPC's notes, and it keeps its shape. Pictures you add are kept on this computer (not in backups); links work anywhere.

## Session recaps

On a campaign's **Sessions** tab, press **Write a recap**. It collects what has happened since the last recap: fights finished, XP, quests completed or failed, chapters, loot handed out, and the calendar's log. It saves all of that as a new session you can edit.

## World

- **The list on the left** has two views. **By type** groups your places into Cities, Towns, Taverns & inns, Shops, Temples, Dungeons and so on: click a group to open it. **Map** shows what's inside what. The box above them shows one campaign's places only (a place counts if it, or a place it's inside, is in that campaign).
- **🛠 World builder** makes places for you:
  - **Settlement:** a village, town or city, with its population, ruler, defences, what it's known for, rumours and a DM-only secret. It can add its inns, shops and temple (in districts, for a city) and its NPCs.
  - **Inn or tavern:** quality, rooms and prices, a menu, rumours overheard at the bar, the innkeeper, staff and a regular.
  - **Shop:** a real shop with stock and prices, as on the Items tab. **🛒 Open the shop** on its page lets characters buy from it.
  - **Temple:** its god, its services and their prices, a DM-only trouble, and the priests.
  - **Dungeon:** its history, what lives there, reasons to go in, a DM-only truth and a generated map.
  - Press **🎲 Roll again** until you like it, then **✓ Add to World**. Choose **Inside** to put it in an existing place, and **Add to campaign** to put it (and its NPCs) in a campaign.

The **World** tab is where you build your setting: regions, cities, towns, villages, districts, taverns, shops, temples, dungeons, wilderness and landmarks.

- **+ Place** adds one. Give it a name, a type and a description, and choose what it's **Inside**, for example a tavern inside a district inside a city. The tree on the left shows how they nest; ▸ opens a place and ▾ closes it.
- A place's page lists the **places inside** it and the **NPCs here**, including NPCs in the places inside it, grouped by where they are. **+ New NPC here** adds one, and **Move an NPC here** files an existing NPC there. Click an NPC to open it on the NPC tab.
- **Map:** each place can have a map. **🖼 Upload a map picture…** (a city, a region or a battle map), **🎲 Generate a dungeon map**, or use the map that's open on the Dungeon Map tab. Click the map or press **Open on Dungeon Map** to add room notes, show it on the TV and reveal it with fog. On the Dungeon Map tab, **Save to a World place** keeps your changes with the place. Map pictures are kept on this computer, like other imported maps.
- **In campaigns:** tick a campaign to show the place in that campaign's **Lore** tab. Editing it there or on the World tab changes both. Places already in your campaigns' Lore, including ones imported from MythWeaver, are added to the World by themselves. MythWeaver places are also put inside each other, worked out from their text: a tag naming another place, a Location section, or wording like "an inn in Riverford". A place only goes inside a bigger one, and anything you move yourself stays put.
- Renaming a place renames it for every NPC and campaign. Deleting one moves the places and NPCs inside it up a level.
- The World is saved in this browser and is in your 💾 Backup file. **Export JSON** on a campaign includes the places it uses, with their nesting.

## Your NPCs

The **NPC** tab lists every NPC from all your campaigns under **Your NPCs**, with a tick box for each campaign:

- Tick a campaign to put that NPC in it. An NPC can be in several campaigns at once.
- Click an NPC's name to change its name, role, attitude or notes. A change made here, or in a campaign's NPCs tab in the Campaign Tracker, shows in every campaign that NPC is in. So does its picture.
- **Places:** use **📍 Move to…** on an NPC to file it under a place from the **World** tab, or **＋ New place…** to make one. The tabs above the list show one place at a time (a city's tab includes the places inside it), or **No place** for NPCs not filed yet. The Campaign Tracker's NPCs tab has the same tabs and a place picker on each NPC.
- Untick every campaign and the NPC stays in the list, marked "Not in a campaign". **+ New NPC** adds one there (or straight into the campaign you're viewing).
- **✕** deletes an NPC from every campaign.
- Search the list, or show one campaign's NPCs only.
- NPCs you summon and **Save to campaign**, and NPCs from an imported campaign, appear here too. MythWeaver NPCs tagged with one of the campaign's places are filed under it.

## Items and spells from imported campaigns

When you bring in a campaign with **⬆ Import campaign** in the Campaign Tracker, its custom items and spells come along, so you can hand them out:

- **Custom items** appear in **Items → Custom**. Choose a character in "Give items to" and press **Give** or **Buy**.
- **Spells** appear in **Homebrew** (only the DM can add homebrew when signed in), and then in the spell lists.
- **From MythWeaver**, entries filed as items become custom items, entries filed or tagged as spells become homebrew spells, and monsters go to **Monster Manual → My monsters**. A monster whose MythWeaver text has a stat block (AC, hit points and the six scores) gets its numbers, traits and actions; one without is marked **needs stats** for you to finish in **Build a monster**. They all stay in Lore too. DM-only notes aren't copied onto them. Untick **Items, spells and monsters** in the import window to skip this.
- **Forge campaign files**: **Export JSON** saves your custom items, homebrew and custom monsters with the campaign, and importing the file adds them back. Monsters go to **Monster Manual → My monsters**. Files exported before 17 November 2026 don't hold these, so export them again first.

- **MythWeaver encounters** also go to the campaign's **Encounters** tab, ready to run. Monsters the text names, like "three goblins and a bugbear", are added with their AC and HP from the Monster Manual or your own monsters. They're read from the text, so check them.

Anything you already have isn't added twice, and importing the same MythWeaver campaign again updates its items.

## Keeping a backup

If you use the Forge without an account, everything is saved only in that browser. Press **💾 Backup** at the top of the page:

- **Download backup** saves one file with your characters, campaigns, homebrew, items, monsters, favourite spells and map fog.
- **Restore from backup** puts a backup file back, in the same browser or on another computer. It replaces what's there, so it asks first.

Signed-in accounts don't need this, because their data is saved on the server.

## One-time Netlify setup

1. Link this GitHub repo to the site: Project configuration → Build & deploy → Link repository, production branch `main`.
2. Turn on sign-in: Project configuration → Identity → Enable Identity. Leave registration **Open** so players can sign up.
   Optional: Emails → Confirmation template → allow sign-up without confirming email.
3. Deploy. The database is created and its tables applied automatically on the first deploy.
4. Say which account reviews feature requests (the Requests tab): Project configuration → Environment variables → Add a variable. Key `FORGE_OWNER_EMAILS`, value the email you sign in with (several emails can be separated by commas). Then deploy again so the setting takes effect. Until it's set, everyone can send requests but nobody sees them all.

## Feature requests

Signed-in players and DMs can open the **Requests** tab and ask for a new feature, a change, or a fix. The form asks what they're trying to do, how it should work, step by step, who it's for, how often they'd use it, any rules involved and on which devices, plus an optional screenshot (requests with one are more likely to be approved). Everyone sees their own requests with a status (New, Planned, Being built, Done, Not this time) and the owner's reply. The owner (see step 4 above) sees all requests, sets the status, replies, and can press **📋 Copy as a brief** to paste a request into a Claude chat.

## Development

```bash
npm install
npm test          # API tests against a local Postgres
npm run test:all  # every check, with one pass/fail list at the end (Windows too)
npm run build     # build the page from src/ and data/, and bundle src/portal.js
```

### Try the whole app on your computer (Windows, Mac or Linux)

No Netlify needed. Install [Node.js](https://nodejs.org) (LTS), then in a terminal (PowerShell or Command Prompt on Windows) inside this folder:

```
npm install
npm run dev
```

Open http://localhost:8899. Sign-in is a stand-in: any name, email and password works, and data lives in a temporary database that's emptied when you stop it with Ctrl+C. Use two browsers (or a private window) to be the DM and a player at once.

### Automated browser walkthrough (Mac/Linux shell)

Same stand-in login (Netlify's login doesn't run locally):

```bash
npm run build:app
npx esbuild src/portal.js --bundle --format=esm --alias:@netlify/identity=./test/e2e/fake-identity.js --outfile=/tmp/portal-test.js
node test/e2e/server.mjs /tmp/portal-test.js 8899 &
node test/e2e/walkthrough.cjs /tmp
```
