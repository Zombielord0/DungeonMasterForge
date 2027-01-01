/* 18-news.js: What's new (the bell) and Install app.
   When a change ships, add an entry to the top of NEWS with a new id, in plain words for players and DMs.
   Every entry stays in this file. The build (tools/build.mjs, "the bell's older entries") keeps the newest NEWS_RECENT in
   the app's code and moves the rest into /assets/news-archive.<fingerprint>.js, which loads when the bell is first
   opened (newsLoadOld). Only the newest entries count as unread; older ones are just history. */

const NEWS = [
  { id:"2027-01-01-item-pictures", date:"2027-01-01", title:"Painted pictures for items", go:"items", items:["Items are getting their own painted pictures. Open an item on the Items tab or in the Compendium and its picture shows at the top, above its rules.","About 970 items have one so far, and more are added as they are painted. An item without a picture yet looks the same as before.","You can still use your own: press Use my own image to replace the painted picture just for you, and Remove image to bring the painted one back. Custom items you made yourself only ever show your own picture."] },
  { id:"2026-12-24-discover-page", date:"2026-12-24", title:"A page to share with friends", items:["There is now a public page that shows what Realms Unbound does for players and DMs: add /discover.html to the site's address and send the link to anyone you'd like at your table.","It has a sponsor spot and room for ads, with a separate page for people who want to advertise. There are no ads inside the app, and a new Privacy page says what the site keeps and how ads and cookies work."] },
  { id:"2026-12-23-live-table-dim-light", date:"2026-12-23", title:"Live table: dim light, and torches you can change", go:"map", items:["Dim light now looks dim. On the players' table and the TV, a torch's inner ring (bright light) is drawn as before and its outer ring (dim light) a shade darker, so 20 / 20 and 40 / 0 no longer look the same. What a hero sees in the dark with darkvision is drawn dim too. On the TV, places the party has left are now a shade darker than the places it sees.","DMs: Map light Dim now differs from Bright. On Dim the whole map is dim except where a torch or a carried light makes it bright. On Bright everything is bright and torches make no difference (the Lighting box now says so).","DMs: a placed torch can be changed. With Place torch on, click a torch to select it (it gets a ring). The menu next to the button then changes how far it shines, at once, and Custom takes your own numbers a moment after you stop typing (or press Enter). Remove torch, or the Delete key, takes it off. Clicking a torch no longer removes it.","Clicking an empty square still places a new torch of the kind the menu shows. As before, players and the TV never get where the torches are, only what their heroes can see."] },
  { id:"2026-12-22-live-table-torches", date:"2026-12-22", title:"Live table: Place torch", go:"map", items:["DMs: in the Lighting box, the Place light button is now 🔥 Place torch. It works as before: press it, click a square on the map, and a torch lights that spot. The menu next to it still offers a candle, the Light spell, a lantern, daylight or your own numbers.","Every light you have placed now shows as a small flame on your own map, so you can see where they are without switching the tool on. Click one with Place torch on to remove it. Players and the TV never see the flames, only the light."] },
  { id:"2026-12-22-map-zoom", date:"2026-12-22", title:"Better zoom on maps", go:"map", items:["DMs: zooming your Dungeon Map is easier, in Build and in Run. Hold Ctrl (Cmd on a Mac) and turn the mouse wheel over the map to zoom in or out around the pointer. On a phone or tablet, pinch with two fingers. A plain wheel still scrolls as before.","You can now zoom out until the whole map fits on the screen, and Fit shows the whole map, not just its width. You can zoom in as far as before.","The − and + buttons are bigger, with the zoom shown between them (100% means the whole map fits on the screen, the same as on the players' table), and they stay in view while you scroll around a zoomed map. With the map selected, the + and − keys zoom and 0 fits.","Fog, tokens, the map editor and exits work at every zoom. A pinch never paints fog or moves a token. This only changes your own view: players and the TV see the map exactly as before, and the zoom isn't saved.","Players: the live table has zoom buttons too. In the bottom corner of the map you'll find −, + and Fit, with the zoom shown between them. Fit shows the whole map again. Pinching and the mouse wheel work as before, and zooming only changes your own screen."] },
  { id:"2026-12-22-map-exits", date:"2026-12-22", title:"Link maps without stairs: exits", go:"map", items:["DMs: when a dungeon doesn't fit on one map, you can now join two maps where there are no stairs. Open a saved map in Build and look for the Linked maps box under Save to campaign (it used to be called Floors). Press Add an exit, click a square on the map, and give the exit a short name such as East corridor.","Each exit has the same picker stairs have: link it to an exit or a staircase on another saved map of the same campaign. The link works both ways. You can rename an exit, move it (its link is kept) or delete it.","This works on generated maps, maps you drew and imported pictures.","In Run, a linked exit gives you a button: Take the party to that map. It opens the other map with the heroes at the linked exit and the area round it revealed, and players at a live table follow.","Only you see exits: a small numbered marker on your own map. Players and the TV never see an exit or learn that a link is there before you use it."] },
  { id:"2026-12-22-live-table-doors-drawing-floors", date:"2026-12-22", title:"Live table: doors, drawing and floors", go:"map", items:["Players: open doors. With Lighting on, a door next to your own hero gets a small mark on the table and a door button on the bar. Press it to open or close the door, and everyone's view changes at once. DMs: this is on by default (Players open doors, next to End the live table), and the new Lock doors tool in the Lighting box keeps a door shut for players. You can still open it yourself.","Drawing on the map. DMs: press Draw in the Live table tools, pick a colour and drag on the map. The marks fade after 30 seconds and are never saved, and Clear drawings removes them all at once. Switch on Players can draw to let players draw too, with a Draw button on their bar. Each person only sees a mark on squares they can already see.","Several floors. In Build, save two maps to the same campaign, then use the new Floors box under Save to campaign to say which stairs lead to which stairs on the other map. In Run, a Take the party down (or up) button then moves the heroes' tokens to those stairs and opens the other map, and players at a live table follow. Players never see the links."] },
  { id:"2026-12-22-live-table-tools", date:"2026-12-22", title:"Live table: table tools", go:"map", items:["DMs: Bring everyone here. While you're live, press it in the Live table tools and click a spot on the map. Every player's view centres on that spot with a ring around it, and they can look elsewhere again afterwards. It only moves their view: a player who can't see that spot yet isn't moved, and the fog stays as it is.","Players: End turn. In a fight, when it's your hero's turn, an End turn button shows on the table. Press it and the fight moves on to the next turn, with the usual save reminders. DMs can switch this off with Players end their turn in the Live table box.","If you can't join a table, the screen now says why in plain words: the DM isn't live, the DM's browser didn't answer, your network blocked the connection (try Wi-Fi or another network), or your browser can't make the connection.","DMs: Test my connection, in the Live table box, checks whether players can reach your browser directly and whether the site has a relay for players on phone data or strict networks. It doesn't start a table."] },
  { id:"2026-12-21-live-table-steady", date:"2026-12-21", title:"Live table: steadier sessions", go:"map", items:["While you host a live table, the site asks your device to keep its screen awake, so a phone or laptop going to sleep no longer drops the table. Browsers that can't do this still show the warning on phones.","If the DM's page reloads by accident, the table opens again by itself on the same map a few seconds later, and players rejoin without pressing anything. The movement lock, Enforce speed, Blackout, extra movement permissions and the DM's spell areas come back too. This works in the same tab for 3 minutes after the reload. Pressing End still ends the table for good.","Revealing part of the map now sends players only the newly revealed squares instead of the whole map picture again, so reveals show up faster and use far less data on phones. Players still never receive any part of the map you haven't revealed to them."] },
  { id:"2026-12-21-bell-history", date:"2026-12-21", title:"A lighter first visit", go:"home", items:["The site's first download is a little smaller: the long history in this What's new list now loads when you open the bell, instead of every time the site starts. The newest updates still show at once, and the older ones appear under them a moment later."] },
  { id:"2026-12-21-safety-headers", date:"2026-12-21", title:"Behind the scenes: safer and lighter", go:"home", items:["Other websites can no longer show Realms Unbound inside a hidden frame, a trick used to fool people into clicking things. Nothing looks or works differently.","The site no longer publishes four large internal report files with every update, which makes each update lighter."] },
  { id:"2026-12-21-monster-manual-pictures", date:"2026-12-21", title:"Monster Manual pictures and faster tabs", go:"monsters", items:["Open a Challenge group in the Monster Manual and each monster's tile shows its painted picture, or your own if you added one in this browser. Expand all shows the pictures too, as you scroll to them.","Switching tabs is quicker, most of all after you've opened the Monster Manual. Long groups now fill in as you scroll.","The gold frames around the side panels stay in place as you scroll: the Monster Manual's filters, Forge a creature, Adventure, Dungeon Map, World, the Tracker and Characters."] },
  { id:"2026-12-21-smaller-monster-pictures", date:"2026-12-21", title:"Monster pictures load faster", go:"compendium", items:["The painted monster pictures are now about a fifth of their old download size, so they appear much faster, especially on phones. They look the same at the size they're shown.","A picture now only downloads when its monster's entry is opened and the picture is about to come into view."] },
  { id:"2026-12-21-home-logo-rename", date:"2026-12-21", title:"Home page logo and campaign names", go:"home", items:["On a laptop the home page now scrolls like a normal page: the room and the Realms Unbound picture move up together, so the picture stays in its stone archway instead of sliding off it.","Renaming a campaign in the Campaign Tracker now renames the campaign itself even when a different campaign is open, so the Switch campaign list in the account menu shows the new name."] },
  { id:"2026-12-20-live-updates-fix", date:"2026-12-20", title:"Live updates are steady again", go:"home", items:["Changes other people make, such as a saved character sheet, chat or the Journal, appear on your screen within a few seconds again. Before this fix the check failed about half the time, so some changes only showed up after a refresh."] },
  { id:"2026-12-20-lighter-code", date:"2026-12-20", title:"A smaller download", go:"home", items:["The app's code and styling are packed smaller, so the download is about 13% smaller, most noticeably on phones and slow connections. Nothing looks or works differently."] },
  { id:"2026-12-17-supplemental-spells", date:"2026-12-17", title:"Bulk Compendium additions", go:"compendium", items:["Browse 20 legacy spells, 731 items and gear entries, and 441 legacy monster stat blocks, with book and page on each new entry.","50 more character options have Compendium Overviews and Rules, but do not appear in the character builder. Archive items are for manual awards and adjudication, not generated shops or hoards."] },
  { id:"2026-12-20-monster-site-art", date:"2026-12-20", title:"Painted pictures on Monster Manual entries", go:"compendium", items:["Many printed monsters now show a painted picture made for Realms Unbound, in the Compendium and when you open a monster in the Monster Manual. More are added as they are painted.","To use your own picture instead, press Use my own image. Remove image takes yours away and brings the painted one back. Your own monsters only show pictures you add."] },
  { id:"2026-12-19-fight-tokens", date:"2026-12-19", title:"Add a fight's monsters to the map without the TV", go:"map", items:["The map's + Fight button (was \"+ Fight on TV\") no longer needs the fight on the TV. It uses the fight on the TV if there is one, else the campaign's running fight, else its planned fight. With several planned fights it asks which one.","Those monster tokens show Bloodied or Down from their own fight."] },
  { id:"2026-12-18-join-pick-hero", date:"2026-12-18", title:"Joining a campaign: bring a hero", go:"roster", items:["When you join a campaign with your DM's code, a window now asks which character to bring. Pick one of your private characters (a separate copy joins the party, and your original stays where it was), or choose Make a new character.","A new character made that way joins the party as soon as you press Save character, so the DM sees it straight away. Not now closes the window; you can still add a character later from its sheet."] },
  { id:"2026-12-18-token-pictures", date:"2026-12-18", title:"Tokens use your pictures automatically", go:"map", items:["A monster's token now shows the picture you added to that monster in the Compendium or Monster Manual, on your map, the TV and the live table. It works for foes added from a fight and for tokens you type by name.","A hero's token shows the portrait from its character sheet, also when you typed the hero's name instead of linking a party sheet.","Change or remove a monster's picture and its tokens follow."] },
  { id:"2026-12-20-campaign-manage", date:"2026-12-20", title:"Manage your campaign", go:"tracker", items:["In the account menu, DMs can make a new join code, hand the DM role to a player, or delete the campaign, and players can leave. When you remove a player you can also block them from rejoining.","Duplicate a Tracker campaign with one button. Importing the same campaign file again offers to replace the first copy.","New quests and sessions start hidden from players until you set Players see it to Yes.","The Journal shows players the rest lengths (gritty or normal), the Gestalt-only hint shows before you build, and a Journal or campaign that is too big to send now shows a lasting warning.","The Sourcebooks screen in the Tracker now saves the same lock as DM Settings. Map room fights ask before adding a monster your sourcebooks don't allow (Add anyway, or leave it out). Deleting the party's Tracker campaign takes its fight off the players' phones, renaming it renames the party campaign, and 2014 then back to 2024 keeps Standard and Gestalt."] },
  { id:"2026-12-20-items-build-2", date:"2026-12-20", title:"Items: foe loot, charges, art on the sheet", go:"items", items:["When an enemy goes down in the fight window, press Add its loot to put an entry for it on the Loot tab.","Custom items can have plain charges (spend one for a power, with a dawn recharge), not only spell charges.","Gestalt sheets can sell an item back for half its value, like the Standard sheet.","An item's picture, if you added one in the Items tab, shows on its row in the character sheet's inventory."] },
  { id:"2026-12-20-campaign-qa", date:"2026-12-20", title:"Campaign fixes", go:"tracker", items:["A recap you write is now saved hidden from players (Players see it: No), so quests, hidden foes and loot you haven't shared don't leak into their Journal. Set it to Yes when you're ready.","The turn bar on players' phones always says \"Fight\" instead of the encounter's own name.","The Calendar's rest buttons follow Gritty resting (4 and 24 hours).","Campaign names are trimmed, imported campaign files are checked (level and calendar), a damaged backup no longer stops the page from starting, and joining a campaign twice keeps your first name."] },
  { id:"2026-12-20-items-build", date:"2026-12-20", title:"Items: Gestalt heroes, custom spell items, weights and selling", go:"items", items:["Gestalt heroes can now be given and can buy items from the Items tab, shops, treasure hoards and the Tracker's Loot, like any other character.","Custom items that cast a spell now work on the sheet: charges, the spell in the Spells box and a dawn recharge, like a built-in staff or wand.","Magic items now have weights (from their own text, or the same as a wand, rod, staff or potion), so the Bag of Holding and your staffs count toward what you carry.","Item windows have a character picker and a quantity box beside Give and Buy. Treasure hoards have Give all to character.","Shops have their own Buying for picker, and tapping an item's name opens its rules.","Sell one item back for half its value with the coin button on the sheet's inventory.","The custom item builder has weight and price boxes."] },
  { id:"2026-12-20-feat-prereqs", date:"2026-12-20", title:"Feat prerequisites checked", go:"roster", items:["Five Tome of Heroes feats now check their prerequisite: Boundless Reserves (Wisdom 13 and Ki), Sorcerous Vigor (Charisma 13 and Sorcery Points), Floriographer (a History, Arcana or Nature skill), Part of the Pack (Animal Handling) and Giant Foe (a Small or smaller species). A character who does not qualify sees them greyed out with the reason. Harrier (misty step) and Rimecaster (can cast spells) are checked too. A 2014 Dual Wielder now gets the feat's +1 AC while holding two melee weapons, and Air and Earth Genasi (Elemental Evil) list Unending Breath and Earth Walk as traits."] },
  { id:"2026-12-20-sheet-qa-gestalt", date:"2026-12-20", title:"Character sheet fixes", go:"roster", items:["Gestalt sheets: the Initiative plate in the header now rolls initiative, and there is a new Personality & Backstory section (traits, ideal, bond, flaw, hook, backstory, appearance, notes) like the Standard sheet.","Inventory quantities on the Standard sheet are now whole numbers from 0 to 99,999 (no more 2.5 or a billion), the same as on Gestalt sheets.","The Current HP box in the sheet header now stops at your maximum and at 0, instead of taking 999 or -5 as typed.","Lowering Max HP now pulls current HP down with it (no more \"10 / 4\"), and max HP can't go below 1.","On a Gestalt sheet, the class and subclass line next to the portrait now has room to read on a laptop; the HP, AC and Initiative plates sit under it."]},
  { id:"2026-12-20-npc-extras", date:"2026-12-20", title:"NPC tab: fights and shared stat blocks", go:"npc", items:["An NPC's Combat box now lists the fights it is in, with a Remove button for each.","Adding an NPC to an encounter it is already in asks first.","If several NPCs use the same stat block, the Combat box says so.","Renaming a customized stat block in the monster builder now renames it for every NPC that uses it."] },
  { id:"2026-12-20-items-qa", date:"2026-12-20", title:"Items: small fixes", go:"items", items:["Random magic items now start every sentence of their backstory with a capital letter.","When you edit a custom item, characters already carrying it get its new price too.","The Gestalt sheet's Add item search now finds your custom items too.","Giving or buying an item from the other rules edition now warns you that it keeps no rules on that character."] },
  { id:"2026-12-20-monster-qa", date:"2026-12-20", title:"Monsters: fixes", go:"monsters", items:["Press \"Edit a copy\" on a 2024 monster (a Mind Flayer, an Arch-hag) and it now keeps its darkvision, blindsight and truesight.","Some Tome of Beasts 3 saving throws that read +1 now show the right bonus, five Witchlight monsters list their full hit dice, and a few broken alignments (such as \"Titan)\") are cleaned up.","The Habitat filter lists hills and coast once each, and book alignments use one style of capitals."] },
  { id:"2026-12-20-sheet-qa", date:"2026-12-20", title:"Character sheet fixes", go:"roster", items:["Inventory quantities on the Standard sheet are now whole numbers from 0 to 99,999 (no more 2.5 or a billion), the same as on Gestalt sheets.","The Current HP box in the sheet header now stops at your maximum and at 0, instead of taking 999 or -5 as typed.","Lowering Max HP now pulls current HP down with it (no more \"10 / 4\"), and max HP can't go below 1.","On a Gestalt sheet, the class and subclass line next to the portrait now has room to read on a laptop; the HP, AC and Initiative plates sit under it."]},
  { id:"2026-12-20-compendium-qa", date:"2026-12-20", title:"Compendium search fixes", go:"compendium", items:["Searching the Compendium for \"cr 1/4\" now finds only CR 1/4 monsters (it used to include CR 14 and others), and a number like \"+1\" no longer matches numbers hidden inside other words.","You can search by a book's short code: PHB, DMG, XGE, TCE and so on.","\"fire ball\" now lists Fireball first.","Free-rules (SRD) items now name their source at the bottom, the way spells already did."] },
  { id:"2026-12-20-npc-qa", date:"2026-12-20", title:"NPC tab fixes", go:"npc", items:["Two NPCs with the same name (two Guards, say) can now each have their own customized stat block. Before, the second one overwrote the first, so both showed the same Challenge Rating.","An NPC called Mage or Veteran no longer hides the built-in Mage or Veteran stat block for everyone else: its copy gets a free name, like Mage 2.","In a fight, the NPC button on a foe whose NPC was deleted now says so instead of opening an empty NPC list."] },
  { id:"2026-12-19-map-live-extras", date:"2026-12-19", title:"Map and Live table extras", go:"map", items:["Your maps cards can rename, duplicate and delete a campaign's map. A refresh brings back your last generated map, and map files keep uploaded furniture pictures.","In Run, Ctrl+Z undoes the last fog change or token move.","Drawn maps can roll a room's contents and a fight, like generated ones.","Live table: a Blackout button pauses the table, players are told when a handout arrives, and foes you place by hand show in their turn order.","Lighting: a token can carry a light of any radius, Blindsight, Truesight and Devil's Sight count as seeing in the dark, a blinded or unconscious hero sees only their own square, and you're reminded to add the party's tokens when you switch maps while live."] },
  { id:"2026-12-19-qa-features", date:"2026-12-19", title:"Dungeon Map, fights and Live table extras", go:"map", items:["Pressing Save on a map you already saved updates it (with its fog and tokens) instead of adding a copy.","Refreshing the Dungeon Map tab opens Your maps when you have saved maps.","On phones the fight header folds its controls away once initiative is rolled; a Controls button brings them back.","Recharge rolls (a dragon's breath recharging or not) now appear in the combat log.","Awarding XP splits it across every hero in the Party tab, even a hero with no linked sheet.","On the Live table, the DM sees a notice when a player's connection never opens."] },
  { id:"2026-12-19-spells-qa-2", date:"2026-12-19", title:"Spells: upcast totals, source line, clearer gaps", go:"spells", items:["In the cast window each slot button now shows the dice you'd roll at that level (for example \"2 left · 5d6 fire\").","Spells that gain a die every two slot levels (Flame Blade, Spiritual Weapon) now grow correctly, and Heal shows its 70 HP (+10 per level).","When the Forge can't read a spell's dice, the cast window now says to roll from the spell text instead of \"No dice to roll\".","Core SRD spells now show \"Source: SRD 5.1, Spells chapter\" (or SRD 5.2 for 2024).","A Circle of the Land Druid with no land picked is now told to pick one in the Spells box."] },
  { id:"2026-12-19-encounter-features", date:"2026-12-19", title:"Encounters: new tools", go:"tracker", items:["Duplicate encounter (under More) makes a fresh copy for a second wave, and ＋1 on an enemy adds one more of it.","◀ Previous turn goes back one turn, in the fight window and on the encounter.","The fight window comes back after you reload the page.","Dragons and other legendary creatures show Legendary Resistance and legendary action counters in the fight window. Actions refill on the creature's turn.","A hidden enemy can be set to appear on its own turn (the clock button), and hiding or revealing can be undone.","The fight tells you when a hero has no initiative, and offers to complete the combat when the last enemy drops.","From party sets the encounter's level from your heroes' sheets, and Other encounters has + Add encounter."] },
  { id:"2026-12-19-encounter-fixes", date:"2026-12-19", title:"Encounters: fixes", go:"tracker", items:["The monster search in an encounter now lists every monster your campaign allows, with its CR and type, and extra-book monsters can be added straight away.","Next turn after the creature whose turn it is dies or is removed goes to the next creature, not back to the top.","Two foes of one kind are numbered properly (Goblin 1, Goblin 2), and a removed number is never given twice.","Hidden enemies: the players' turn bar no longer shows the encounter's name, new enemies added from the Monster Manual or an NPC start hidden when you ask for that, and revealing an enemy works on every map.","Map rooms from two different maps with the same name no longer open each other's fight.","The Wight and Zombie now have the right poison, necrotic and weapon defenses, and spells like Sleep, Heroism and Faerie Fire fill in the right condition in the fight window."] },
  { id:"2026-12-18-hide-enemies", date:"2026-12-18", title:"Hide enemies until you reveal them", go:"tracker", items:["In an encounter, every enemy has an eye button: hide it and your players can't see it. It leaves the TV turn order, the players' phones and the live table, and its map token is hidden too. You still see everything, tagged Hidden.","Hide all enemies, Reveal all and Add new enemies hidden sit with the encounter's other buttons, and also in the fight window. Revealing an enemy shows its token and turn-order row at once."] },
  { id:"2026-12-19-spells-qa", date:"2026-12-19", title:"Spells: upcasting, cantrip growth and search fixes", go:"spells", items:["Casting a spell at a higher slot now adds the extra dice for many more spells (Moonbeam, Shatter, Witch Bolt, Dissonant Whispers, Cloud of Daggers and the 2024 smites, for example). Healing spells worded \"regain 2d8 Hit Points\" now show their dice too.","Cantrips such as Mind Sliver, Toll the Dead and Sorcerous Burst now grow at levels 5, 11 and 17.","Searching spells ignores apostrophes, so \"hunters mark\" finds Hunter's Mark.","In the fight window, picking a spell fills the right condition (Faerie Fire no longer adds Invisible, Sleep no longer adds Charmed) and clears the old one.","The short-rest \"Chef meal\" tick box only shows for characters with the Chef feat. Hold Monster's save now repeats at the end of each of the target's turns, and two typos in Moonbeam and Shatter are fixed."] },
  { id:"2026-12-19-map-encounter-live-qa", date:"2026-12-19", title:"Live table, Dungeon Map and Encounters fixes", go:"tracker", items:["If a player can't connect to the DM's live table (phone data or a strict network), they now see \"Couldn't connect\" with a Retry button instead of \"The DM isn't live yet\".","Reopening a saved map keeps the fog you revealed and the tokens you placed while playing, instead of going back to how it was when you pressed Save. Map files now carry the tokens too.","Encounters: in a campaign with no sourcebook rules, the Add enemy search finds every monster (Brown Bear, Lion, Tarrasque), and a short name like \"gob\" adds the one monster it matches.","Encounter difficulty now uses your real party size, including generated fights and map rooms for parties of 1, 2 or 6 and more.","On phones, tapping a creature in the fight window no longer hides the top of its details behind the header."] },
  { id:"2026-12-19-map-encounter-qa", date:"2026-12-19", title:"Map, Live table and encounter fixes", go:"map", items:["The map editor's Undo and Redo buttons now light up as you draw.","Changing the form on an imported picture map no longer swaps it for a random dungeon.","A fight's difficulty on a map room or adventure now uses your real party size, so it matches the Tracker.","Adding a foe after deleting one no longer makes two with the same name, and an NPC added to a fight under way rolls initiative.","On the Live table, big foes now block every square they cover and show when any square is revealed.","Map downloads keep accented and non-English letters in their names."] },
  { id:"2026-12-17-phone-header-one-piece", date:"2026-12-17", title:"One character header on phones", go:"roster", items:["On a phone's Play tab, the top bar with your portrait, HP buttons and conditions and the header card below it now join into one piece, like the laptop's header. The portrait and name show once; the class line, the HP, AC and Initiative plates, the ability scores and the rest buttons follow straight under it. Attacks, Abilities and the other sections stay in their own boxes."] },
  { id:"2026-12-17-cleric-domains", date:"2026-12-17", title:"Cleric domains: working features", go:"roster", items:["Light, Tempest, Nature, Trickery, Knowledge and War clerics now get buttons for Corona of Light, Thunderbolt Strike, Stormborn, Master of Nature, Improved Duplicity, Improved Flare and the 2014 Divine Intervention roll (it can't be used again for 7 days after it works).","Knowledge clerics pick their two languages and two doubled skills, and Nature clerics pick a skill and a Druid cantrip.","The Forge, Grave, Order, Peace, Twilight, Arcana and Death domains now list their Channel Divinity options and features on the Abilities list, with counters for Eyes of the Grave, Eyes of Night and Embodiment of the Law.","Forge clerics get fire resistance and +1 AC in heavy armor; Twilight, Order and Death clerics get their Divine Strike damage on weapon attacks; Grave, Peace and Arcana clerics get Potent Spellcasting (it no longer wrongly gives Grave a Divine Strike)."] },
  { id:"2026-12-17-monk-features", date:"2026-12-17", title:"Monk: missing features added", go:"roster", items:["Core Monk buttons: Deflect Missiles and Deflect Attacks (reduce, throw back or redirect), Stillness of Mind, Diamond Soul reroll, Empty Body and its Astral Projection, Perfect Self, 2024 Self-Restoration, Disciplined Survivor reroll, Fleet Step and Tranquility. Each takes the right amount of ki or Focus Points.","Way of the Four Elements: disciplines can be cast with extra ki (a higher spell level, or more dice for Water Whip and Fist of Unbroken Air).","Drunken Master, Kensei, Astral Self, Shadow and Long Death now have buttons for their features. Way of Mercy and Warrior of Mercy: Hand of Ultimate Mercy now spends its 5 ki or Focus Points, and Hand of Harm and Hand of Healing mention Physician's Touch. Warrior of the Mystic Arts (2024) now casts spells from the Sorcerer list with the Monk table of slots, and has Mystic Focus (swap spell slots and Focus Points) plus buttons for Mystic Fighting Style, Focused Strike and Improved Mystic Fighting Style. Tal\'Dorei and Tome of Heroes ways (Concordant Motion, Dragon, Humble Elephant, Still Waters, Tipsy Monkey, Unerring Arrow, Wildcat, Cerulean Spirit) now have buttons for their features, with the ki each one costs. Warrior of Mystic Brews (2024): a Mystic Brew button to pick the drink (Heavenly Spirit sets two resistances), plus buttons for Cinnamon Dragon, Refreshing Dip, Enhancing a Magical Beverage and Intoxicated Frenzy. Shadow Arts lets you pick the spell and spends 2 ki (1 Focus Point in 2024), and the 2024 Cloak of Shadows spends 3 Focus Points."] },
  { id:"2026-12-17-wizard-qa-2", date:"2026-12-17", title:"Wizard: more subclass abilities, Overchannel, and a clearer phone Spells tab", go:"roster", items:["Wizard subclass features from the extra books now get their own Abilities rows with the right timing and counters: Cantrip Adept, Courser Mage, Familiar Master, Gravebinding, Liminality, Spellsmith, the 2024 Conjurer, Enchanter, Necromancer and Transmuter, the Scribes, and the older schools' Minor Conjuration, Minor Alchemy, Transmuter's Stone and more.","The cast window has an Overchannel tick box for a level 14 Evoker. It counts your uses since a long rest and tells you the necrotic damage to take (2d12 per spell level, one more d12 each time).","Casting now reminds you of Potent Cantrip, Improved Abjuration, Durable Summons, Focused Conjuration, Split Enchantment, Alter Memories, Undead Thralls, Grim Harvest and Power Surge when they apply.","On a phone, the pinned name and HP card shrinks off the Play tab (no status or pinned-action rows, and it scrolls away), so the Spells tab and spellbook are no longer half covered."] },
  { id:"2026-12-17-wizard-qa-1", date:"2026-12-17", title:"Wizard: fixes and new abilities", go:"roster", items:["Bladesong now works as an Activate button: it adds your Intelligence to AC, 10 feet to Speed, and reminds you of the Acrobatics and concentration bonuses. It is blocked by a shield or Medium or Heavy armor.","War Magic: Tactical Wit adds Intelligence to your initiative, and Arcane Deflection, Power Surge, and the Bladesinger Song of Defense and Scribes Manifest Mind now show in Abilities. Instinctive Charm has a use counter.","Casting Mage Armor switches its AC on; casting a conjuration spell recharges a 2014 Conjuration Wizard\u2019s Benign Transposition; an Evoker\u2019s cast shows Sculpt Spells and Empowered Evocation reminders.","The 2024 Transmuter's Shape-Shifter no longer shows the Changeling's appearance buttons.","Scholar, Spell Mastery and Signature Spells picks are listed in Character readiness until chosen, and the pickers tell you to track your spellbook first."] },
  { id:"2026-12-17-ranger-qa-4", date:"2026-12-17", title:"Ranger: Tasha's optional features", go:"roster", items:["A 2014 Ranger sheet has a \"Tasha's optional Ranger features\" tick box in the Abilities box. It adds Favored Foe (with a uses counter), Deft Explorer, Primal Awareness and Martial Versatility."] },
  { id:"2026-12-17-book-pages", date:"2026-12-17", title:"More book page numbers", go:"compendium", items:["36 book entries that showed their book but no page now show the page too: 20 spells from the 2024 Player's Handbook (Mind Sliver, the Summon spells and others), 9 magic items from the 2024 Dungeon Master's Guide (the Enspelled items, Hag Eye and others), and 7 monsters from the 2025 Monster Manual and D&D: World of Warcraft."] },
  { id:"2026-12-17-campaign-outline", date:"2026-12-17", title:"Outline each chapter", go:"tracker", items:["On a campaign's Overview, every chapter now has an Outline. Add objectives, side quests, sub-plots, threads, clues and more, put entries under other entries with + Child, and rearrange them with ▲ ▼, Move in and Move out.", "Tick entries off as the party finishes them; they show up in the next session recap. Press an entry's icon for its type and notes. In a title, Enter adds the next entry and Shift+Enter one underneath."] },
  { id:"2026-12-17-sorcerer-origins", date:"2026-12-17", title:"Sorcerer: origin features and Metamagic in the cast window", go:"roster", items:["Sorcerer origins now have working buttons and counters: Shadow (Hound of Ill Omen, Shadow Walk, Umbral Form, Strength of the Grave), Storm (Tempestuous Magic, Storm's Fury, Wind Soul, plus resistance and flight at level 18), Divine Soul (Empowered Healing, Otherworldly Wings, Unearthly Recovery) and Aberrant Mind (Psychic Defenses resistance).","Wild Magic: a Wild Magic Surge button rolls the book's d100 table for your edition, with Controlled Chaos (roll twice, pick one) and Tamed Surge. Tides of Chaos comes back after a surge.","When you cast a spell, a Metamagic box lets you tick options. It checks your Sorcery Points and the one-option limit, spends the points, and Transmuted Spell changes the damage type.","Draconic Sorcerers add Charisma to damage of their dragon's type (Elemental Affinity), and 2014 ones get a button for the 1-point resistance. Draconic Presence now costs 5 Sorcery Points.","Aberrant Mind Sorcerers can cast their Psionic Spells for Sorcery Points instead of a slot.","2024 Spellfire Sorcery (Heroes of Faerûn): Spellfire Burst (Bolstering Flames or Radiant Fire), Absorb Spells, Honed Spellfire and Crown of Spellfire now work from the Abilities list.","The extra-book Sorcerer origins (Cold-Blooded, Hungering, Resonant Body, Rifthopper, Spore Sorcery, Wastelander, Runechild, Wyrd Magic) now list their features in Abilities, with counters for the limited ones and resistances where the book gives them.","2024 Shadow Sorcery Umbral Form now has its once-per-Long-Rest use (6 Sorcery Points to restore it). Wild Magic 18 and Wyrd Magic 18 remind you of Spell Bombardment / Magical Deluge on damage spells, and the 2014 Wild Magic table is ready on the first roll."] },
  { id:"2026-12-17-rogue-features-2", date:"2026-12-17", title:"Rogue: Stealth Attack, Arcane Trickster schools, Thieves' tools expertise", go:"roster", items:["A 2024 Thief from level 9 can pick Stealth Attack as a Cunning Strike option (costs 1d6).","An Arcane Trickster who adds a leveled spell outside Enchantment and Illusion beyond the allowed number now gets a warning (the spell is still added).","A 2014 Rogue can choose Expertise in Thieves' tools, shown in their tool proficiencies."] },
  { id:"2026-12-17-bard-build-2", date:"2026-12-17", title:"Bard: more college features", go:"roster", items:["College of Valor's and the Skalds' Combat Inspiration and Saga of Deeds have buttons that roll the die for damage or AC, and Battle Magic, Song and Strike, Unfailing Inspiration and Lingering Presence show on the Abilities list. 2024 Valor also lists swapping an Extra Attack for a cantrip.","2024 College of the Moon now picks its free Druid cantrip (Primal Lore) and it counts as a Bard spell.","2014 Magical Secrets is now limited to two spells from other classes' lists at level 10, and two more at 14 and 18 (2024 stays open to the Cleric, Druid and Wizard lists)."] },
  { id:"2026-12-17-sorcerer-origins-2", date:"2026-12-17", title:"Sorcerer: origin features and Metamagic in the cast window", go:"roster", items:["Sorcerer origins now have working buttons and counters: Shadow (Hound of Ill Omen, Shadow Walk, Umbral Form, Strength of the Grave), Storm (Tempestuous Magic, Storm's Fury, Wind Soul, plus resistance and flight at level 18), Divine Soul (Empowered Healing, Otherworldly Wings, Unearthly Recovery) and Aberrant Mind (Psychic Defenses resistance).","Wild Magic: a Wild Magic Surge button rolls the book's d100 table for your edition, with Controlled Chaos (roll twice, pick one) and Tamed Surge. Tides of Chaos comes back after a surge.","When you cast a spell, a Metamagic box lets you tick options. It checks your Sorcery Points and the one-option limit, spends the points, and Transmuted Spell changes the damage type.","Draconic Sorcerers add Charisma to damage of their dragon's type (Elemental Affinity), and 2014 ones get a button for the 1-point resistance. Draconic Presence now costs 5 Sorcery Points.","Aberrant Mind Sorcerers can cast their Psionic Spells for Sorcery Points instead of a slot."] },
  { id:"2026-12-17-cleric-qa", date:"2026-12-17", title:"Cleric test pass: fixes", go:"roster", items:["A 2014 Life Domain Cleric's healing spells now add Disciple of Life, Blessed Healer and Supreme Healing, as the 2024 one already did.","A 2024 War Domain Cleric no longer counts as proficient with martial weapons (only the 2014 one is).","War Domain's Avatar of Battle (level 17) now gives the damage resistance in the fight window.","Divine Strike (2014 domains, or the 2024 Blessed Strikes choice) now shows its extra damage on weapon attacks, and Potent Spellcasting adds your Wisdom modifier to Cleric cantrip damage.","Turn Undead on a 2014 Cleric says which Challenge Rating Destroy Undead destroys.","The 2014 Divination spell is now on the Cleric and Wizard lists."] },
  { id:"2026-12-17-rogue-features", date:"2026-12-17", title:"Rogue subclass features now work on the sheet", go:"roster", items:["Every Rogue now has a Sneak Attack roll button and knows Thieves' Cant as a language.","Scouts get Superior Mobility (+10 feet of speed), expertise in Nature and Survival, and advantage on initiative from level 13; Swashbucklers add their Charisma to initiative.","Inquisitives treat a low Insight roll as 8 (Ear for Deceit) and get Eye for Detail, Insightful Fighting, Unerring Eye and Eye for Weakness on the Abilities list.","Assassins, Masterminds and Sappers list the tool proficiencies their subclass grants. Phantoms get counted Wails from the Grave, Ghost Walk and Voice of Death.","Dawn Blade, Sapper, Soulspy, Scion of the Three, Underfoot, Cat Burglar, Eldritch Trickster, Smuggler and Arcane Trickster features now show as Abilities cards, with their dice, save DCs and use counters."] },
  { id:"2026-12-17-bard-build", date:"2026-12-17", title:"Bard: missing features added", go:"roster", items:["Song of Rest, Countercharm, Font of Inspiration (spend a slot to regain a use), Superior Inspiration and Words of Creation now show on the Abilities list, and Song of Rest and Superior Inspiration roll or restore for you.","Every college's active features now have buttons that spend Bardic Inspiration or a slot where the book says so: Swords flourishes, Whispers, Creation, Eloquence, Echoes, Investigation, Shadows, Sincerity, Tactics, the Cat, Spirits, Moon and Dance.","Colleges now give their bonus skills (Investigation, Shadows, the Cat, the Moon), College of Tactics' Bardic Inspiration pool is Charisma plus proficiency, and each of those colleges lets you pick the skills it grants.","Bards from level 10 can now pick spells from other classes' lists for Magical Secrets (any list in 2014; Cleric, Druid and Wizard in 2024), and 2014 College of Lore gets its two Additional Magical Secrets picks."] },
  { id:"2026-12-17-bard-qa", date:"2026-12-17", title:"Bard test passes: fixes", go:"roster", items:["A 2014 College of Swords Bard now lists scimitars in Proficiencies (their attack rolls already counted them).","A 2014 Bard now shows Magical Secrets at levels 14 and 18, as well as 10.","The 2024 Font of Inspiration, Countercharm, Magical Secrets and Superior Inspiration descriptions now say what the 2024 book says, not the 2014 wording.","The 2014 Glamour Mantle of Inspiration now gives the fixed 5, 8, 11 or 14 temporary hit points (Xanathar's), instead of twice a die roll; the 2024 version still uses the roll.","Faerie Fire, Antipathy/Sympathy and Telepathic Bond are back on the 2014 Bard spell list.","Features like Bonus Proficiencies (College of Shadows) no longer show the college's name twice."] },
  { id:"2026-12-17-ranger-qa-3", date:"2026-12-17", title:"Ranger subclasses: missing features added", go:"roster", items:["Every Ranger subclass feature now appears in the Abilities box, in both editions: Hunter and Beast Master (Defensive Tactics, Hunter's Lore, Exceptional Training, Share Spells), Gloom Stalker, Horizon Walker, Monster Slayer, Fey Wanderer, Swarmkeeper, Drakewarden, Winter Walker, Hollow Warden, Demon Hunter and the Tome of Heroes subclasses.","Limited-use features have use counters: Detect Portal, Hunter's Sense, Writhing Tide, Fortifying Soul, Chilling Retribution, Canopy, Serpent Shape, Dimensional Step and more.","Numbers update with your level and scores: save DCs, extra dice, temporary hit points and Wisdom-based uses."] },
  { id:"2026-12-17-paladin-oaths", date:"2026-12-17", title:"Paladin: every oath feature added", go:"roster", items:["The extra-book oaths now work from the Abilities list: Conquest, Redemption, Crown, Watchers, the Tome of Heroes oaths, the Oathless Betrayer and the 2024 Noble Genies, Ebon Blade and Holy oaths, with buttons for their Channel Divinity options and resource counters.","Oathbreaker and Betrayer: Aura of Hate and Aura of Loathing add Charisma damage to melee attacks, Control Undead and Dreadful Aspect are buttons, and Dread Lord and Master of Doom can be switched on.","Passive extras now show on the sheet: resistances, advantage on saves, the Watchers' initiative bonus and Genie's Splendor armor.","Slot-recovery buttons were added for Elder Champion, Avenging Angel, Living Legend, Noble Scion, Holy Deliverance, Aspect of the Horsemen and Mortal Bulwark.","Reaction and once-per-turn features (like Relentless Avenger) are still shown as text only, because the app does not track reactions."] },
  { id:"2026-12-17-admin-tab", date:"2026-12-17", title:"Administrative tab for admins", go:"admin", items:["Admins get a new Administrative tab: an overview, a list of every campaign (open one to see its people and read-only character sheets), who else is an admin, and an activity log.","Admins can make other people admins by email. Bug reports and feature requests are answered on the Feedback tab, which now shows every request to admins.","An admin account still plays like any other: it keeps its own characters and campaigns."]},
  { id:"2026-12-17-warlock-build-4", date:"2026-12-17", title:"Warlock: extra-book patrons", go:"roster", items:["Ancient Dragons Warlocks can now pick their Draconic Mien resistance after a long rest, and Primordial Warlocks have an Adaptive Shroud button that gives resistance to the damage type that hit them.","Old Wood Nature's Endurance and Vestige Power now show up in the sheet notes."] },
  { id:"2026-12-17-warlock-build-3", date:"2026-12-17", title:"Warlock: patron powers", go:"roster", items:["A Genie Warlock's Genie's Wrath now adds your proficiency bonus in the kind's damage type (from Genie's Vessel) to your attacks, and Elemental Gift is a button that gives that resistance.","Form of Dread (Undead) is a button that gives you temporary hit points.","The cast window now reminds you of patron riders: Celestial Radiant Soul on radiant or fire spells, and Great Old One Psychic Spells and Undead Grave Touched on Warlock spells."] },
  { id:"2026-12-17-warlock-build-2", date:"2026-12-17", title:"Warlock: more invocations and Pact of the Talisman", go:"roster", items:["2014 Warlocks can now take Pact of the Talisman at level 3, with a use counter for the wearer's d4.","17 more 2014 invocations are in the picker (Xanathar's and Tasha's): Aspect of the Moon, Bond of the Talisman, Cloak of Flies, Ghostly Gaze, Gift of the Ever-Living Ones, Grasp of Hadar, Improved Pact Weapon, Lance of Lethargy, Maddening Hex, Protection and Rebuke of the Talisman, Relentless Hex, Shroud of Shadow, Tomb of Levistus, Trickster's Escape and Undying Servitude. Those with limited uses have buttons and counters; Shroud of Shadow adds Invisibility at will; Improved Pact Weapon lets a bow or crossbow be the pact weapon with +1.","Eldritch Smite, Gift of the Depths, Investment of the Chain Master, Devouring Blade and Gift of the Protectors are now available to 2014 Warlocks too."] },
  { id:"2026-12-17-warlock-build-1", date:"2026-12-17", title:"Warlock: patron features added", go:"roster", items:["A Hexblade can now pick their Hex Warrior weapon, and it (and the Pact of the Blade weapon) attacks and damages with Charisma. Hexblade's Curse is a button that adds your proficiency bonus to damage, with the 19–20 critical note.","Patron features with limited uses now have use counters in the Abilities box: Beguiling Defenses, Elemental Gift, Limited Wish, Tentacle of the Deeps, Defy Death, Form of Dread, Necrotic Husk, Spirit Projection, Animalistic Insight, Call the Legions and more patrons from the extra books."] },
  { id:"2026-12-17-ranger-qa-2", date:"2026-12-17", title:"Ranger: missing features added (1)", go:"roster", items:["A 2014 Ranger now has Primeval Awareness (spend a slot to sense creature types nearby), Hide in Plain Sight, Vanish and Foe Slayer in the Abilities box.","A 2024 Ranger now lists Relentless Hunter and Precise Hunter at levels 13 and 17."] },
  { id:"2026-12-17-paladin-qa-1", date:"2026-12-17", title:"Paladin test pass: fixes", go:"roster", items:["A Paladin from level 6 now adds their Charisma modifier (at least +1) to their own saving throws (Aura of Protection). It goes off while they are at 0 hit points.","The Defenses chips now show a Paladin's immunity to Frightened from level 10 (Aura of Courage), Charmed for Devotion from level 7, disease for a 2014 Paladin from level 3 (Divine Health), the Oath of the Ancients' Aura of Warding resistances, and an Oathbreaker's Supernatural Resistance.","A 2024 Paladin of level 14 or more gets Restoring Touch in the Lay on Hands menu (remove a condition for 5 points).","A 2014 Paladin of level 11 or more now shows Improved Divine Smite's extra 1d8 radiant on their melee weapon attacks."] },
  { id:"2026-12-17-warlock-qa-1", date:"2026-12-17", title:"Warlock test pass: fixes", go:"roster", items:["A 2024 Hexblade now gets Hex Warrior's medium armor, shields and martial weapons, as the 2014 one already did.","A 2014 level 20 Warlock now has an Eldritch Master button in the Abilities box that restores every Pact Magic slot once per Long Rest.","Patron resistances and immunities now count: Celestial (radiant, from level 6), Fathomless (cold from level 6, and the 40 ft swim speed), Great Old One and Great Elder Thing (psychic, from level 10), Undead (necrotic, from level 10), plus immunity to Charmed for Archfey and Ancient Fey Court and to Frightened for Hunter in Darkness (from level 10). They show on the sheet, and the resistances apply when you apply typed damage."] },
  { id:"2026-12-17-monk-qa-1", date:"2026-12-17", title:"Monk test pass: fixes", go:"roster", items:["A Monk's shortsword, spear, dagger and other Monk weapons now use the Martial Arts die once it is bigger than the weapon's own die.","Wearing armor or holding a shield now stops Martial Arts: the unarmed strike drops to 1 + Strength and Monk weapons use Strength unless they are Finesse.","A Fighter, Rogue or other class with Monk levels from multiclassing now gets the Martial Arts unarmed strike when unarmored.","Deflect Missiles and Deflect Attacks now say what they do: what they stop, the redirect cost and the save, and that Deflect Energy covers every damage type.","The Monk's unarmed strike notes that it counts as magical (2014) or may deal Force damage (2024) from level 6."] },
  { id:"2026-12-17-rogue-qa-1", date:"2026-12-17", title:"Rogue test pass: fixes", go:"roster", items:["2024 Rogues: Steady Aim, Cunning Strike, Improved Cunning Strike and Devious Strikes now have their rules text under Features & Traits, and Steady Aim has its own card in the Abilities box.","2024 Stroke of Luck now also works on a failed saving throw, and Slippery Mind and Elusive use the 2024 wording.","A 2024 Assassin can use the Poison Cunning Strike: the Poisoner's Kit the subclass grants now counts.","A Rogue taken as an extra class shows its Sneak Attack dice with the attacks."] },
  { id:"2026-12-17-druid-qa-2", date:"2026-12-17", title:"Druid circles now do their features", go:"roster", items:["2024 Elemental Fury now has real buttons: Primal Strike rolls its extra damage and lets you pick the type, and Potent Spellcasting shows your bonus.","Druid defences now show on the sheet: Land's Nature's Ward and Spores' Fungal Body. Crystals' Crystalline Form is now a switch that grants its resistances only while it is on.","Moon, Many and Wind circles: Combat Wild Shape and Resilient Transformation heal buttons, Thousand Forms and Multitude of Faces, elemental Wild Shapes (two uses), and Feathered Form flying beasts.","Dreams, Shepherd, Ash, Bees, Crystals, Sand, Green and Shapeless circles now list their features with buttons and use counters.","Casting a spell in a Wild Shape beast form now warns you."] },
  { id:"2026-12-17-druid-qa-1", date:"2026-12-17", title:"Druid test pass: fixes", go:"roster", items:["A 2014 Circle of the Moon druid's Wild Shape now shows as a Bonus action on the Abilities list, as Combat Wild Shape allows. A Circle of Stars druid in the Dragon constellation keeps the note about treating low Intelligence and Wisdom checks and concentration saves as 10 at level 10 and up, next to the new flying speed."] },
  { id:"2026-12-17-sorcerer-qa-1", date:"2026-12-17", title:"Sorcerer test pass 1: fixes", go:"roster", items:["A 2014 Sorcerer at level 20 now regains 4 Sorcery Points when finishing a short rest (Sorcerous Restoration), and it is listed in Abilities.","A 2014 Clockwork Soul now tracks Clockwork Cavalcade's once-per-long-rest use.","Metamagic options in the picker now explain what they do for your edition, and using one names it (\"Twinned Spell (level 3 spell); 3 Sorcery Points spent\"). The Metamagic ability reminds you to pick your options if you haven't.","Font of Magic's slot list has shorter labels so they fit on phones."] },
  { id:"2026-12-17-barbarian-last-bits", date:"2026-12-17", title:"Barbarian: Retaliation and extra damage", go:"roster", items:["A 2014 Berserker now has a Retaliation button (level 14) that rolls the reaction melee attack.","Zealot Divine Fury and Hellfire Hellish Aspect now add their extra damage to your attack list while you rage."] },
  { id:"2026-12-17-barbarian-subclasses", date:"2026-12-17", title:"Barbarian: missing features added", go:"roster", items:["Relentless Rage now has a button: it rolls the Constitution save (DC 10, then +5 each time until a rest) and sets your hit points back.","Storm Herald (Storm Aura with Desert, Sea or Tundra), Wild Magic (Wild Surge table), Path of the Beast (Form of the Beast bite, claws or tail), Elk and Tiger totems, Dragon, Elements (Raging Elements), Hellfire and more subclass features now change your Rage, attacks, AC, speed and resistances.","2014 Zealot, Giant, Ancestral Guardian and the 2024 Wild Heart, World Tree and Zealot features show their real numbers and trackers on the sheet."] },
  { id:"2026-12-17-barbarian-qa", date:"2026-12-17", title:"Barbarian test pass: fixes", go:"roster", items:["Heavy armor now switches off Rage: in 2024 you can't start a Rage in it, and in 2014 it gives no damage bonus, resistance or Strength advantage.","2014 Brutal Critical now adds its extra dice to critical hits (1 die at level 9, 2 at 13, 3 at 17) and shows each step on the sheet.","Ending a Rage now also ends Frenzy, and a 2014 Berserker gains a level of exhaustion. Frenzy can't be started without raging.","2014 Danger Sense gives advantage on Dexterity saves (not while blinded, deafened or incapacitated).","2014 Zealot, Ancestral Guardian and Totem Warrior features (Divine Fury, Fanatical Focus, Rage beyond Death, Ancestral Protectors, Spirit Shield, Vengeful Ancestors, Spirit Seeker, Spirit Walker) now appear in the Abilities box.","2024 sheets show the 2024 text for Relentless Rage, Feral Instinct, Weapon Mastery and Improved Brutal Strike, and the level-up list no longer repeats Brutal Critical."] },
  { id:"2026-12-17-fighter-features", date:"2026-12-17", title:"Fighter: missing features added", go:"roster", items:["2024 Fighters get rows for Tactical Mind (with a button that spends or refunds Second Wind), Tactical Shift and Studied Attacks.","Battle Masters get Know Your Enemy and a Student of War choice. Champions get Remarkable Athlete and a Survivor heal button. Eldritch Knights get Weapon Bond or War Bond.","Cavalier, Samurai and Purple Dragon Knight (Banneret) now show all their features, and the 2024 Banneret has Group Recovery with a use counter.","2014 Fighters can pick Tasha's fighting styles: Blind Fighting, Interception, Thrown Weapon Fighting and Unarmed Fighting."] },
  { id:"2026-12-17-fighter-qa-1", date:"2026-12-17", title:"Fighter test pass: fixes", go:"roster", items:["A Fighter with the Dueling fighting style now gets the +2 damage with a one-handed weapon and a shield, even when a light crossbow is carried in the pack."] },
  { id:"2026-12-17-reanimator-companion", date:"2026-12-17", title:"Reanimator: the Reanimated Companion", go:"roster", items:["A 2024 Reanimator can now create the Reanimated Companion (Rise of the Hollow Wizard, p. 15) from the Abilities box: free once per Long Rest or with a spell slot. It has its own stat block, attack and damage rolls, Death Burst (4d4 from level 9) and ends at your next Long Rest.","Pick your Strange Modifications in the sheet's choices: Arcane Conduit and Ferocity, plus Bloated, Gaunt and Moist from level 9, and a third pick at level 15. They change its size, speed and damage.","Life Transfer now really spends the companion: you gain its current HP and it dies. The companion can be linked to an encounter."] },
  { id:"2026-12-17-artificer-subclasses", date:"2026-12-17", title:"Artificer subclasses: missing features added", go:"roster", items:["Alchemist: Alchemical Savant, free Lesser Restoration (Restorative Reagents), the 2014 free Greater Restoration and Heal, and the 2024 Alchemical Eruption and Conjured Cauldron.","Artillerist: Arcane Firearm's d8 and Fortified Position. An Eldritch Cannon on your sheet now has an Add to a fight button that puts it in an active encounter as an ally (AC 18, its current HP).","Armorer: Armor Modifications (the 2014 extra infusions) and Improved Armorer (the 2024 extra plan), the Guardian pull at level 15 and the 2014 Infiltrator Perfected bonus.","Cartographer: Guided Precision and Unerring Path. Reanimator: Jolt to Life, Facilitated Revival and Life Transfer.","A sheet below the subclass level no longer shows the subclass name, and the Skills box stays on one column instead of breaking words when it is narrow."] },
  { id:"2026-12-17-artificer-qa-1", date:"2026-12-17", title:"Artificer test pass: fixes", go:"roster", items:["A Battle Smith's Proficiencies box now lists martial weapons (their attack rolls already counted them).","The Artificer spell list no longer picks up same-named spells from Deep Magic: a 5th-level Frostbite, a 6th-level Catapult and a 3rd-level Thunderclap.","The companion box names its choices Steel Defender and Homunculus Servant instead of steel and heart.","An Alchemist from level 15 now has resistance to acid and poison and is immune to Poisoned (Chemical Mastery).","A 2014 level 20 Artificer now gets +1 to every saving throw per magic item they are attuned to (Soul of Artifice)."] },
  { id:"2026-12-17-caster-card", date:"2026-12-17", title:"Spellcaster NPCs and monsters get a spell picker", go:"npc", items:["In the monster builder, a new Spellcasting card lets you pick a caster class and level. It works out the spell slots and fills each spell level with suggested spells from that class's list.","Add or remove any spell, change the class or level, or reset to the suggestions. The result is written into the stat block's Spellcasting trait.","A copy of the Mage or Priest stat block opens with its class, level and spells already set. The NPC list also shows each NPC's CR, and a foe added from an NPC has an NPC chip in the fight window that opens it."] },
  { id:"2026-12-17-npc-stat-block", date:"2026-12-17", title:"NPCs can fight", go:"npc", items:["Open an NPC on the NPC tab and pick a stat block under Combat (Veteran, Mage, Assassin or one of your own monsters).","Customize a copy opens the monster builder with that stat block, ready to edit. Its Gestalt card gives the NPC abilities from two classes. Saving there links it back to the NPC.","Add to encounter puts the NPC into one of its campaign's encounters as a foe, with its own name, armor class and hit points."] },
  { id:"2026-12-17-ranger-qa-1", date:"2026-12-17", title:"Ranger fixes", go:"roster", items:["2014 Gloom Stalkers now add their Wisdom modifier to initiative and get Wisdom saving throw proficiency at level 7 (Iron Mind), and their Dread Ambusher no longer uses the 2024 use counter and psychic damage.","The 2024 Ranger's free Hunter's Mark now starts Concentration, and it ends when the Concentration does.","Cordon of Arrows (2014) is a Dexterity save instead of auto-hit darts, and Steel Wind Strike now makes one attack and damage roll for each of up to five targets."] },
  { id:"2026-12-17-live-unseen-foes", date:"2026-12-17", title:"Live table: unseen foes stay secret", go:"map", items:["On the live table, a foe your players can't see is no longer listed in their turn order, not even as \"Unseen creature\". It joins their list as soon as its token comes into view."] },
  { id:"2026-12-17-phone-sheet-header", date:"2026-12-17", title:"The new sheet header on phones", go:"roster", items:["On a phone, the Play tab of a character sheet now opens on the same header as on a laptop: portrait, name, the square HP, AC and Initiative plates, the ability scores with their saves, temp HP, speed, proficiency, passive Perception, hit dice and size, and the rest buttons. Tap HP or AC to change them.","The Conditions & concentration fold now names the conditions that are on and the spell you're concentrating on."] },
  { id:"2026-12-17-spell-cast-fx", date:"2026-12-17", title:"Bigger spell casting effect", go:"roster", items:["Casting a spell now takes the middle of your screen for about a second: the page dims, a glowing magic circle in the spell school's colour spins up, flashes and throws sparks, and the spell's name appears under it. It plays only on your own screen. Untick Animations in 🎲 Rolls to turn it off; it also stays off if your device asks for reduced motion."] },
  { id:"2026-12-17-qa-preview41-5", date:"2026-12-17", title:"Last round of test-pass fixes", go:"roster", items:["Campaign Tracker text you type just before refreshing or closing the page is now kept.","On a 1024 to 1180 pixel screen the character sheet fits again: the ability scores sit in two rows of three instead of overlapping, and the page no longer scrolls sideways. On touch tablets the sheet's header buttons are bigger and the ability buttons stay inside their boxes.","Prepare spells now searches your character's own rules edition, and a racial spell such as a Tiefling's Hellish Rebuke asks how to cast it instead of saying you're out of slots.","On a short rest with two kinds of hit dice, picking a die size limits how many you can spend to what's left of that size.","The spell damage-type filter now also reads the spell's text, so Magic Missile shows under Force and Ice Storm under Cold.","A disguised foe keeps its disguise in the TV's turn order too.","Searching finds a campaign by its name, a campaign with no name shows as Untitled, and the Party level box shows the level actually kept.","A player's home page no longer shows tiles for the DM's tabs, and a blank new Homebrew entry no longer asks to discard changes.","A second token whose name differs only in capitals (goblin and Goblin) is now numbered, and a bulk-import error names the right line."] },
  { id:"2026-12-17-qa-preview41-4", date:"2026-12-17", title:"Live table, keyboard and spell list fixes", go:"map", items:["While you're live, building or generating another map no longer shows it to your players straight away. They keep the map you ran until you open the new one in Run.","A disguised token on the TV no longer gives away its real name or picture.","File buttons (import a character, a map, a picture) can now be reached with Tab and opened with Enter, and Tab stays inside open windows such as Import character and the fight window, which now takes the keyboard when it opens.","Screen readers now read out messages and dice results.","Dropping a MythWeaver or Gestalt file into Import character now tells you where it goes instead of a general error.","Nine 2024 spells, Guidance and Divine Smite among them, now show their Range and Components properly, and the damage-type filter finds 2014 spells such as Geas, Web and Spirit Guardians.","In the Monster Manual, a creature that is \"celestial or fiend\" now shows under both types."] },
  { id:"2026-12-17-qa-preview41-3", date:"2026-12-17", title:"Fight, loot and short rest fixes", go:"tracker", items:["In the fight window, a hero who has no initiative yet keeps a box to type it in, a monster added mid-fight rolls its own initiative and joins the turn order, and an unanswered save reminder no longer piles up every round. Monsters from the extra books show their book and page there too.","Treasure hoards on a campaign's Loot tab follow its rules edition and the books it allows. Giving a hoard's coins to a hero adds them to their purse.","A multiclass character's short rest lets you pick which hit dice to spend, each rolling its own class's die.","Book-printed Belts of Giant Strength, Ioun Stones and Aurochs Bracers now set their score on the sheet.","Damage from a spell with no fight running starts on \"Choose a target\" instead of on you.","Edit a copy keeps a 2024 monster's printed initiative, shops no longer stock the same potion twice, a bulk-import file with an unclosed quote mark is refused with its line number, and the World builder's heading follows the name you type."] },
  { id:"2026-12-17-qa-preview41", date:"2026-12-17", title:"Fixes from a full test pass", go:"roster", items:["Scores you type on a sheet, and armor class or speed you set by hand, now stay when you level up.","On the live table, a hero the DM has hidden no longer gives itself away with pings, rulers, spell areas or a torch's light. Plain \"Darkvision\" in a token's traits now counts as 60 feet.","Massive damage now kills outright, a 2014 Stunned creature's speed is 0, and reaching exhaustion level 6 marks the character as dead.","The Compendium labels 2014 Player's Handbook feats and backgrounds with their book, and every book entry without a recorded page says so.","Spell damage filters split \"fire or cold\" into both types; a Journal too large to share now warns the DM, and an old turn bar on phones clears itself after six hours.","On a touch screen, the sheet header's buttons are easier to tap."] },
  { id:"2026-12-17-buff-spells", date:"2026-12-17", title:"Hunter's Mark and other buffs no longer ask to deal damage", go:"roster", items:["Casting Hunter's Mark, Hex, Divine Favor, the smites, Zephyr Strike, Holy Weapon, Shadow Blade, Flame Blade and similar spells now just starts the spell. They no longer offer to apply damage or to split darts, because their extra damage is added when you hit with your attacks."] },
  { id:"2026-12-17-gestalt-sheet-header", date:"2026-12-17", title:"Gestalt sheets get the same header", go:"roster", items:["A Gestalt character's sheet now opens on the same header card as a Standard sheet: portrait, name and square HP, AC and Initiative plates on top, then the ability scores with their saves, current and temporary HP, speed, proficiency, passive Perception and Hit Dice, then level, build and file buttons, with the section jumps and the rests at the bottom.","Tap the HP plate to type current hit points; tap the AC plate to choose how armor class is worked out."] },
  { id:"2026-12-17-fight-beside-map", date:"2026-12-17", title:"Fight controls beside the map", go:"map", items:["On a wide screen, the fight window now sits beside the map while you run a table, so you can run the fight and see the map together. On a phone or narrow window it stays full screen."] },
  { id:"2026-12-17-tour-phones", date:"2026-12-17", title:"Guided tour and long names on phones", go:"home", items:["The guided tour no longer points at a button that is off the bottom of a phone or tablet screen, and its card no longer covers the thing it highlights.","Long character names wrap more neatly in the phone sheet header."] },
  { id:"2026-12-17-live-table-fights", date:"2026-12-17", title:"Live table: fights and handouts", go:"map", items:["During a fight, players on the live table now see the turn order at the top: the round, whose turn it is, and each creature's Bloodied or Down state and conditions. The current creature's token gets a gold ring. Foes your players can't see on the map show only as \"Unseen creature\".","When you show a handout, it pops up over every player's table and they can close it.","DMs: the Run screen now starts with a short checklist (map, campaign, what is revealed, players, fight) with a button for each missing step. The Reveal tools work before you go live."] },
  { id:"2026-12-17-customize-save", date:"2026-12-17", title:"Customize window: Save always in reach", go:"roster", items:["In the Customize Steel Defender and Homunculus window, the error message now sits right above Save, so you never have to scroll to find out why it didn't save. Adding or removing an effect no longer jumps you back to the top."] },
  { id:"2026-12-17-qa-fixes-2", date:"2026-12-17", title:"Phone and monster builder fixes", go:"roster", items:["On phones, the Conditions and Concentration buttons in the sheet header now bring their boxes into view, and the open Rolls box fits a small screen.","The monster builder's Edit a copy now keeps a monster's printed skill bonuses and passive Perception unless you change the things they depend on.","The Customize Steel Defender window lines its fields up on phones.","Vine Blight's hit dice now match its hit points."] },
  { id:"2026-12-17-multi-shot", date:"2026-12-17", title:"Aim each dart and ray at its own target", go:"roster", items:["Magic Missile, Scorching Ray and Eldritch Blast now let you pick a target for every dart, ray or beam when a fight is set up in your campaign, for example two rays on one monster and one on another. Shots at the same target are added together, rays that miss are shown and left out, and a \"Send every shot at\" box sets them all at once."] },
  { id:"2026-12-17-rolling-die", date:"2026-12-17", title:"A real 3D d20 rolls across the screen", go:"roster", items:["When you roll a d20 from a character sheet, a solid 20-sided die with numbered faces is thrown in from the left, tumbles across the screen and comes to rest in the middle on the number you rolled, with your total beside it. It takes under a second. A natural 20 still glows gold and a natural 1 still shakes red. Untick Animations in 🎲 Rolls to turn it off; it also stays off if your device asks for reduced motion."] },
  { id:"2026-12-17-sheet-font", date:"2026-12-17", title:"One book-style font on the character sheet", go:"roster", items:["The whole character sheet now uses one font that reads like a printed rulebook, Libre Baskerville, for names, labels, text and numbers."] },
  { id:"2026-12-16-live-table-lighting", date:"2026-12-16", title:"Live table: dynamic lighting", go:"map", items:["DMs can turn on Lighting for the live table. Players then see only what their hero can see: walls and closed doors block the view, darkness hides what is beyond a torch or darkvision, and places they have seen stay greyed on the map. Place lights on the map or give a token a torch, lantern or Light spell, open and close doors, and use View as to check what a hero sees. The TV shows what the whole party sees.","Lighting only works on maps with walls. Generated and drawn maps have them; for a picture map you need to trace the walls yourself in the map editor.","A hero you hide is now still shown to its own player."] },
  { id:"2026-12-16-qa-fixes", date:"2026-12-16", title:"Cavern map and treasure hoard fixes", go:"map", items:["Cavern dungeons no longer cut some rooms off from the entrance. A few older cavern maps built from the same seed may look a little different now.","Treasure hoards no longer roll magic items whose full rules are not in the Forge yet.","The Level column in a class progression no longer breaks into single letters on phones."] },
  { id:"2026-12-16-effects", date:"2026-12-16", title:"Dice, spell and fight effects", go:"roster", items:["Rolls now tumble a die on screen, with a gold glow for a natural 20 and a shake for a natural 1. Casting a spell plays a short burst in its school's colour. Damage and healing in a fight float a number over the creature. Tap ✨ in the roll dock to turn them off; they also stay off if your device asks for reduced motion."] },
  { id:"2026-12-16-mm2014-references", date:"2026-12-16", title:"More 2014 Monster Manual monsters in the Compendium", go:"compendium", items:["128 monsters from the 2014 Monster Manual that aren't in the free rules, such as the Beholder, Mind Flayer, Displacer Beast and Bullywug, now show in the Compendium with their book and page, a short description written for the Forge, and their numbers: armor class, hit points, speed, ability scores, senses and the names of their traits and attacks. The full rules for each attack and ability are in your copy of the book."] },
  { id:"2026-12-16-roll-animation", date:"2026-12-16", title:"Dice that tumble, hits that land", go:"roster", items:["When you roll from a character sheet, the die you rolled now tumbles for a moment and the result pops up above your Rolls button. A natural 20 or another critical hit glows gold, and a natural 1 shakes red. It's quick and never holds up the roll.","In the fight window, a hit flashes the row red with the damage floating up, healing flashes green, the HP bar slides down, a foe that drops shows a fading skull, and the creature whose turn it is glows gold. Casting a spell gives a short burst in its school's colour: orange for evocation, blue ripples for abjuration, green for necromancy and so on.","All of it plays only on your own screen, never on the TV or players' phones. It's off if your device is set to reduce motion, and starts off on phones. Tick or untick Animations in 🎲 Rolls or in the fight window to choose for this device."] },
  { id:"2026-12-16-sheet-header", date:"2026-12-16", title:"Everything about your character in one header", go:"roster", items:["The top of a character sheet is now one box: portrait, name, HP, AC and initiative, then ability scores with their saves, temp HP, speed, proficiency, passive Perception, hit dice and size, conditions, and your character details (level, gender, alignment, player, experience, subclass) with Level up, Spell cards, Export and Delete. Short and long rest sit at the bottom with the section buttons.","To change your name, current or max HP or armor class, press the pencil next to your name, or tap the HP or AC plate."] },
  { id:"2026-12-16-custom-companions", date:"2026-12-16", title:"Customize your Steel Defender and Homunculus", go:"roster", items:["Battle Smiths can press Customize on their Steel Defender to give it a name, size, AC, speed, hit points and ability scores of their own, write its description, add art and add custom effects with dice to roll, like a defender that explodes when it catches fire. It's for versions your DM allows. Blank fields keep the rules, and Reset to the rules puts it back.","The Homunculus Servant gets the same Customize button, on its card and in its spell window."] },
  { id:"2026-12-16-live-table-stage2", date:"2026-12-16", title:"Live table: measure, spell areas, markers and dice", go:"map", items:["Players can measure distances and place spell areas on the live table, and see conditions like Prone or Poisoned on the tokens. Shared dice rolls pop up over the roller's token, and there's a dice button at the table.", "The DM sees who is connected and can remove a player, can hide single tokens from players and the TV, and can make the table refuse moves past a hero's speed.", "If the connection drops for a moment, players see \"The DM left, waiting…\" and rejoin by themselves."] },
  { id:"2026-12-16-worlds", date:"2026-12-16", title:"A separate world for each campaign", go:"world", items:["You can now keep more than one world. On the World tab, press + New world to make a world with its own map, kingdoms and towns. Each Tracker campaign has a World box, so you can pick which world it plays in, and 🌍 Open shows that world's map.","Your current world map and places stay as they are, and every campaign you already have keeps using them. You can rename a world, move a top-level place to another world, or delete a world you no longer need."] },
  { id:"2026-12-15-encounters-tidy", date:"2026-12-15", title:"A tidier Encounters tab", go:"tracker", items:["Each encounter is now one short row with its difficulty, foe count, XP and status. Click a row to open it, or press Run to start the fight. In a campaign with several encounters, only live ones start open.","The fight window now has Group by monster and Show players, and a Complete combat button that marks the fight Done and offers to split its XP between the heroes.","Adding an enemy is now a search: type part of a name, like gob or dragon, and pick from every monster you can use."] },
  { id:"2026-12-15-live-table-fixes", date:"2026-12-15", title:"Live table fixes", go:"map", items:["Players no longer see a stuck black map or rooms the DM has hidden, and map exports after a live session come out right. When the DM closes or reloads their tab, players are told the table has closed instead of watching a frozen map. Disguised tokens show grey, names no longer overlap, tokens stay apart on phones, and Join the table is easier to spot."] },
  { id:"2026-12-13-live-token-movement-grants", date:"2026-12-13", title:"Share control of specific live tokens", go:"map", items:["During a live table, the DM can grant a player permission to move a specific extra token, then revoke it. Players can still move only where the DM has revealed, and the DM's movement lock still applies."] },
  { id:"2026-12-12-qa-save-and-table-tools", date:"2026-12-12", title:"Safer saves and easier table setup", go:"home", items:["Private character edits can be recovered when two tabs disagree. World Builder keeps unfinished campaign saves available to retry. Home opens faster for new visitors, and the phone sheet has customizable quick actions. The Player Display has a Full screen button."] },
  { id:"2026-12-12-home-wordmark-anchor", date:"2026-12-12", title:"Keep the Home title in place", go:"home", items:["The desktop Home wordmark stays aligned with the painted scene when the page scrolls. Tool pages still use the compact scrolling toolbar."] },
  { id:"2026-12-09-live-table", date:"2026-12-09", title:"The Live table: play together on your phones", go:"map", items:[
    "Playing online, or at the table with everyone on a phone? In the Dungeon Map’s Run mode, the DM can press ▶ Go live. Players then join from their own screens and see the map with only what the DM has revealed.",
    "Players move their own heroes by dragging them, and ping the map to point something out. The DM can lock movement and end the table at any time.",
    "Heroes, NPCs and monsters can now show a picture on the map. The DM can also change the name players see for a token (✎), or hide it as ???."
  ] },
  { id:"2026-12-14-player-tour", date:"2026-12-14", title:"A quick tour for new players", go:"home", items:["The first time a player opens the site, a short tour shows where to find their character, spells, the rulebook, the Journal and Chat. Press “? How to use” at the top of the page to see it again."] },
  { id:"2026-12-12-home-tools-cleanup", date:"2026-12-12", title:"A simpler Home page", go:"home", items:["Home keeps the main shortcuts and campaign controls. The header menus provide access to the rest of the tools."] },
  { id:"2026-12-12-world-map-save-labels", date:"2026-12-12", title:"Safer World map saves and clearer controls", go:"world", items:["A failed World map save preserves the previous map and tells you what happened. Backup explains which pictures it includes, map hints match mouse and touch, and more form fields have accessible names."] },
  { id:"2026-12-12-navigation-campaign-titles", date:"2026-12-12", title:"Clearer navigation and campaign titles", go:"tracker", items:["Switching tools brings the new page heading into view. The sidebar announces the current page, and long campaign names wrap above the Tracker with a Rename button."] },
  { id:"2026-12-12-mobile-actions", date:"2026-12-12", title:"Larger controls during play", go:"map", items:["On phones, combat actions, map building controls, chat tabs, and character roster navigation have larger touch targets. The map editor confirms when a map is ready to edit under its heading."] },
  { id:"2026-12-12-dialog-map-controls", date:"2026-12-12", title:"Easier map controls on phones", go:"map", items:["Run mode has larger tabs and zoom buttons on phones. Backup’s Close button stays on one line, and dialog footers use the same warm colors as their panels."] },
  { id:"2026-12-12-room-portraits", date:"2026-12-12", title:"New room art and painted portraits", go:"world", items:["World and Dungeon Map have a desktop map room, with matching art on the Player Screen while it waits for the DM. Journal and Chat have portrait artwork for phones, and Characters and NPCs share painted placeholders until you add a portrait."] },
  { id:"2026-12-12-site-audit", date:"2026-12-12", title:"Clearer screens for play and browsing", go:"home", items:["Encounter shortcuts take you to initiative. On phones, attack text has more room and reordering has its own toggle. Spell preparation and item tools collapse while you browse, room artwork matches its headers, and About fits narrow screens."] },
  { id:"2026-12-12-npc-roster", date:"2026-12-12", title:"Manage NPCs from a roster", go:"npc", items:["Browse saved NPCs in Grid or List, pin favorites for this session and open a profile to edit notes, portraits, places and campaign links. Choose New NPC to start from scratch or Generate NPCs to summon a group."] },
  { id:"2026-12-11-gestalt-saves-rolls", date:"2026-12-11", title:"Roll saves from the Gestalt sheet", go:"roster", items:["Tap any of the six saving throw buttons in Character setup. The floating Rolls control keeps your history and next-roll Advantage or Disadvantage within reach on every tab."] },
  { id:"2026-12-11-journal-chat-art", date:"2026-12-11", title:"New artwork for Journal and Chat", go:"journal", items:["Journal opens at a chronicler’s desk, and Chat has its own lantern-lit tavern nook. The artwork sits behind the existing titles and tools."] },
  { id:"2026-12-11-signed-home", date:"2026-12-11", title:"One look for Home, signed in or out", go:"home", items:["Signed-in Home now uses the same Realms Unbound artwork and icons as the welcome screen. Campaign switching and tool shortcuts are unchanged. Import and confirmation prompts use matching colors with readable buttons."] },
  { id:"2026-12-11-gestalt-setup-panel", date:"2026-12-11", title:"Gestalt character setup in one place", go:"roster", items:["Find ability scores, saving throws, level and XP, class progressions, and character file actions in one Character setup panel. On a phone it’s on Play, with a shortcut from More."] },
  { id:"2026-12-11-gestalt-roll-light", date:"2026-12-11", title:"Gestalt roll controls and Light Bearer", go:"roster", items:["Roll modes stay on one line inside their buttons. An Aasimar can open Light under Species and feat spells and cast it through Light Bearer using Charisma, without spending a spell slot."] },
  { id:"2026-12-11-spells-items-reader", date:"2026-12-11", title:"Browse Spells and Items like the Compendium", go:"spells", items:["Both catalogs now use paged results and the same rules reader: beside the list on desktop, full-screen on phones. Prepare or favorite spells, and buy, give, or award items from their details."] },
  { id:"2026-12-11-feats-reader", date:"2026-12-11", title:"Browse Feats like the Compendium", go:"feats", items:["Select a feat to read its overview and rules beside the list on desktop or full-screen on a phone. Choose a character to check eligibility and grant an extra feat."] },
  { id:"2026-12-11-all-category-reader", date:"2026-12-11", title:"Keep your place in the Compendium", go:"compendium", items:["Read all nine categories beside your search results on desktop or full-screen on a phone, whether you filter by type or search everything. The result cards no longer repeat decorative image strips. Monster portraits and Stat Block-first behavior are unchanged."] },
  { id:"2026-12-11-painted-light", date:"2026-12-11", title:"Softer firelight throughout the rooms", go:"npc", items:["Torches, lanterns, candles and hearths now flicker within the painted artwork, including Home and the illustrated tab headers. Turn on reduced motion on your device to keep the rooms still."] },
  { id:"2026-12-11-dm-toolkit-nav", date:"2026-12-11", title:"Find your DM tools under DM Toolkit", go:"generate", items:["The sidebar’s Prep section is now DM Toolkit. Its seven tools use the same gold icon style as Characters and Rules, and the Tools dropdown uses matching icons."] },
  { id:"2026-12-11-retire-forge-crest", date:"2026-12-11", title:"Realms Unbound logo on empty screens", go:"home", items:["The Realms Unbound logo replaces the old Forge crest on empty screens and older app icon links."] },
  { id:"2026-12-11-shared-illustrated-headers", date:"2026-12-11", title:"Illustrated headers across Realms Unbound", go:"compendium", items:["Tabs now use the Characters and NPCs header style, with artwork on the sides and a title and description in the middle. Search saved maps, campaigns, homebrew, party sheets, journal entries, and feedback by name. Items and Feats follow the compact Spells layout, with expandable rules and List as the default."] },
  { id:"2026-12-11-npc-card-portraits", date:"2026-12-11", title:"Add a portrait directly to an NPC card", go:"npc", items:["Use Add image on a generated or saved NPC to add a JPG, PNG, or WebP. The image fits the card without stretching and stays with the NPC in this browser when you save it. Change or remove it from the same card."] },
  { id:"2026-12-11-feedback-bug-report", date:"2026-12-11", title:"Report bugs or request features from Feedback", go:"requests", items:["Feedback replaces Requests in navigation. Choose Report a bug to explain what happened, what you expected, and how to make it happen again. You can still attach a screenshot, see replies, and find older requests."] },
  { id:"2026-12-11-illustrated-collection-views", date:"2026-12-11", title:"Browse illustrated collections as a grid or list", go:"npc", items:["NPCs and monsters now start in Grid, while spells and items start in a compact List. Both show artwork. Look for Grid and List in the other collection screens, too. Each tab remembers your choice in this browser."] },
  { id:"2026-12-11-account-only-appearance", date:"2026-12-11", title:"Appearance & Layout is in your account menu", go:"roster", items:["After signing in, use the account icon in the top-right to open Appearance & Layout. On a wider screen, you can reorder, hide, and resize your sheet panels. Existing layout preferences and phone Table View are unchanged."] },
  { id:"2026-12-11-home-tool-entry", date:"2026-12-11", title:"Start on Home and continue to the tool you chose", go:"home", items:["Choose a tool on Home, then sign in or use it without an account. Realms Unbound remembers your choice, including the Encounters shortcut. Signed-in users go directly to the tools available in their current role."] },
  { id:"2026-12-11-item-reference-reader", date:"2026-12-11", title:"Compare equipment and magic items in the Compendium", go:"compendium", items:["Set Type to Item to see item type, rarity, and attunement where available. On desktop, item details stay beside the list. On phones, close the full-screen reader to return to your search. Giving, buying, and awarding items still happens through the existing tools."] },
  { id:"2026-12-11-feat-reference-reader", date:"2026-12-11", title:"Compare feat prerequisites in the Compendium", go:"compendium", items:["Set Type to Feat to see categories and prerequisites where available. Open a feat for its Overview and Rules beside the list on desktop or full-screen on phones. The standalone Feats tab still handles character eligibility and adding feats."] },
  { id:"2026-12-11-spell-reference-reader", date:"2026-12-11", title:"Read spell rules beside the Compendium list", go:"compendium", items:["Set Type to Spell to scan level, casting time, concentration, and ritual tags. Open a spell to read its rules alongside the list on desktop or full-screen on phones. The standalone Spells tab and spellcasting rules are unchanged."] },
  { id:"2026-12-11-monster-field-guide", date:"2026-12-11", title:"Browse monsters without losing your place", go:"compendium", items:["In the Compendium, set Type to Monster. On desktop the monster list stays alongside the stat block. On phones the stat block opens full-screen and closes back to your search. Switch to Overview to read the creature’s description. Art and rules are unchanged."] },
  { id:"2026-12-11-ru-reference", date:"2026-12-11", title:"A shared look for rules and tools", go:"compendium", items:["Open rules from your character sheet or the Compendium to see the same framed reading view. Expanded catalog entries stand out in crimson. Backup, import and the waiting screen for players now share the campaign palette."] },
  { id:"2026-12-11-ru-workspaces", date:"2026-12-11", title:"Realms Unbound across campaign tools", go:"generate", items:["Adventure, NPCs, World, Dungeon Map and campaign tools now use the same brass frames, warm panels and crimson selections as Home. Party, Journal, Chat and Requests share the treatment."] },
  { id:"2026-12-11-encounter-workspace", date:"2026-12-11", title:"Run encounters from the Campaign Tracker", go:"tracker", items:["Choose an encounter to see initiative, hit points and your notes together. Advance the turn or open the full fight controls from the same panel. The Encounters tile on Home opens this section.","On taller phones the Home role and account buttons stack vertically. On a Standard sheet, open Conditions & concentration directly below Attacks."] },
  { id:"2026-12-10-ru-creator-and-level", date:"2026-12-10", title:"Character creation and level-up match the sheet", go:"roster", items:["The Forge form, guided Standard and Gestalt builders, and level-up choices use Realms Unbound’s antique frames and warm palette. Level-up labels wrap and align inside their buttons. Character rules and saved data are unchanged."] },
  { id:"2026-12-10-ru-sheet-button-labels", date:"2026-12-10", title:"Character-sheet button labels have room to wrap", go:"roster", items:["Long button labels wrap inside their rounded borders on Standard and Gestalt sheets, including phone conditions, concentration, and controls in narrow layout panels. Sheet actions still work as before."] },
  { id:"2026-12-10-ru-compendium-frames", date:"2026-12-10", title:"Realms Unbound styling across the Compendium", go:"compendium", items:["The Compendium and its separate Spells, Feats, Items, Monster Manual, and Homebrew pages now use the antique outer frame. Spell details and school labels use the warm palette in place of the old bright colors. Rules, artwork uploads, and search work as before."] },
  { id:"2026-12-10-ru-monster-art", date:"2026-12-10", title:"Add your own image to a monster", go:"compendium", items:["Open a monster in the Compendium to add, replace, or remove a JPG, PNG, or WebP. The image stays in this browser, separate from the published stat block and campaign data."] },
  { id:"2026-12-10-ru-play-first", date:"2026-12-10", title:"Get to combat faster on your character sheet", go:"roster", items:["The desktop overview is more compact, and the default Standard and Gestalt layouts move combat panels near the top. Use Character to jump to the native setup controls. Existing custom layouts, phone tabs and character data are kept."] },
  { id:"2026-12-10-ru-character-portraits", date:"2026-12-10", title:"Add a portrait to your character sheet", go:"roster", items:["Select the portrait frame on a Standard or Gestalt sheet to import or replace a JPG, PNG or WebP. The Forge resizes it for phone and desktop. Portraits are saved with the character."] },
  { id:"2026-12-10-ru-sheet-initiative-tile", date:"2026-12-10", title:"Roll initiative from your character overview", go:"roster", items:["Tap the crossed-swords Initiative tile on a standard character sheet. It uses your existing dice settings and sends the result to Rolls."] },
  { id:"2026-12-10-ru-character-roster", date:"2026-12-10", title:"Realms Unbound: Characters gallery", go:"roster", items:["Browse your existing characters with antique framed cards, search and filters, and switch between grid and list views. Card shortcuts use the existing edit, file export and delete confirmation handlers. An antique sheet overview displays existing vitals and native rest and initiative controls. Creation, import and character rules remain unchanged."] },
  { id:"2026-12-10-ru-home-shortcuts", date:"2026-12-10", title:"Realms Unbound: account shortcuts on Home", go:"home", items:["Sign in, create an account, or continue locally from the Home screen. The artwork and tool tiles make better use of the available space."] },
  { id:"2026-12-10-ru-home-access", date:"2026-12-10", title:"Realms Unbound: mobile navigation and account screens", go:"home", items:["Open the existing tools menu from the phone header or bottom bar, and access your account with a gold account icon.","The sign-in and local-play screens now match the Realms Unbound artwork. Existing sign-in, password reset and saved-data behavior are unchanged."] },
  { id:"2026-12-09-ru-home-refinement", date:"2026-12-09", title:"Realms Unbound: Home artwork and controls", go:"home", items:["The Home screen has detailed gold tool icons, a lined d20 and full crossed swords, with improved sizing on desktop and phones. Your characters, campaigns, rules and account workflows are unchanged."] },
  { id:"2026-12-09-realms-unbound", date:"2026-12-09", title:"A new look: Realms Unbound", go:"home", items:[
    "The Forge is now Realms Unbound, with a dark gold-and-crimson look, a new logo and a new Home page.",
    "There is a new top bar with Home, Tools, Compendium and Campaigns, and the side menu has the new look too.",
    "More screens will get the new look in the next updates."
  ] },
  { id:"2026-12-09-home-rooms-spells", date:"2026-12-09", title:"A home page, a room behind every tab, and a tidier Spells tab", go:"home", items:[
    "New home page over the dungeon corridor. Signed out, it asks: are you the creator of worlds or the champion of legends? Signed in, it shows your current campaign, lets you switch campaigns or weave a new one, and has buttons for DMs and players that take you straight to the right tab. The side menu waits until you've picked where to start.",
    "Each tab now sits in its own room of the dungeon, with live candle and torch light: a library for Spells, the Compendium, Feats and Homebrew, a beast hall for Monsters, a war room for the Tracker and Adventure, an armoury for Characters and Items, a tavern for NPCs and a map room for the World and Dungeon Map (on phones).",
    "Home is at the top of the side menu.",
    "The Spells tab is smaller: search, rules edition and level buttons sit on top, and the other filters fold under More filters. The list starts as one line; pick a level or search to see those spells, or press Open all."
  ] },
  { id:"2026-12-09-c5-qa", date:"2026-12-09", title:"Rules tables and casting times tidied", go:"compendium", items:[
    "The 2014 rules glossary (Exhaustion, Ability Scores, Travel Pace and more) now shows its tables as real tables.",
    "2024 spells that said just \"Bonus\" now say \"Bonus Action\", and Hindsight and Dueling Ground say \"10 minutes\".",
    "A rule that only says something is \"prone to\" a thing no longer offers the Prone condition."
  ] },
  { id:"2026-12-09-subclass-text", date:"2026-12-09", title:"Subclass spell tables read cleanly on the sheet", go:"roster", items:[
    "Book subclasses with spell or progression tables (Tome of Heroes domains, circles and oaths, Open5e domains and more) now show them as plain lines on your character sheet, like \"1st: divine favor, healing word\", instead of raw table code.",
    "Fixed feature names: Mischief Domain and Demise Domain spells no longer carry a typo or the wrong domain name, and the 2024 Battle Master's level 18 feature is Ultimate Combat Superiority."
  ]},
  { id:"2026-12-09-lorwyn-species-traits", date:"2026-12-09", title:"Boggart, Faerie, Flamekin and Kithkin now work on the sheet", go:"roster", items:[
    "These four Lorwyn species used to add nothing to a character. Now the sheet shows their traits: Boggart (darkvision, Fey Ancestry, Fury of the Small, Nimble Escape), Faerie and Flamekin (their spells, Flamekin darkvision and fire resistance), and Kithkin (Brave, Halfling Nimbleness, Luck, Naturally Stealthy). Shadowmoor darkvision, Faerie flight and Luck rerolls stay manual. Azeroth Dwarf, Elf, Gnome, Human and Orc also show their World of Warcraft traits now (Dwarven Toughness hit points and the Elf lineage choice stay manual)."
  ] },
  { id:"2026-12-09-monster-qa", date:"2026-12-09", title:"Monsters: Legendary Resistance, top-level XP and defenses", go:"tracker", items:[
    "Strahd, Lord Soth, Cthulhu and 16 other monsters whose Legendary Resistance mentions their Domain now get the Legendary Resistance button in the fight window.",
    "Monsters of CR 25 to 29 (Cthulhu, Zaratan, the Ancient Cave and Imperial Dragons and more) are now worth their XP, so encounters rate correctly and random encounters can pick them.",
    "Nightgarm is vulnerable to silvered weapons the right way round, and five Tome of Beasts 3 monsters (Infernal Tutor, Peat Mummy, Nautiloid, Obsidian Ophidian, Phoenixborn Sorcerer) no longer show broken defense text."
  ]},
  { id:"2026-12-09-boon-recall-prereq", date:"2026-12-09", title:"Origin feats for older backgrounds, and Boon of Spell Recall's level", go:"roster", items:[
    "Boon of Spell Recall now lists Level 19 with its Spellcasting or Pact Magic requirement in the feat picker and the Compendium, like the other epic boons.",
    "Older books' backgrounds (Sentry, Court Servant, Con Artist and others) now ask for an Origin feat when used with the 2024 rules. Pick it under Background choices on the sheet."
  ] },
  { id:"2026-12-08-item-qa", date:"2026-12-08", title:"Magic items: dawn recharges, starting charges and attunement checks", go:"roster", items:[
    "🌅 New dawn: after a long rest the sheet asks whether a new day has dawned and recharges every magic item at once, rolling the dice for you. There's a New dawn button in the Inventory too.",
    "Charged items you give from the Items tab or the Tracker's loot start with their charges. ⚡ Fill charges sets the rest. The Necklace of Fireballs counts its beads, the Ring of Spell Storing its stored spell levels, and the Pearl of Power its daily use.",
    "Attunement checks the item's needs in both rule sets: a Holy Avenger needs a Paladin, a 2024 wand of Fireballs a spellcaster. Alignments like \"NG\" or just \"Good\" count, and items the sheet can't judge (Wave's sea god) remind you to ask your DM.",
    "The attuned count sits beside the Inventory heading, with a warning if you're over the limit, and the sheet says why an item stopped being attuned.",
    "More 2014 items work by themselves: Robe of the Archmagi and Staff of the Magi give advantage on saves against spells, the Rings of Resistance their resistance, the Rod of Alertness advantage on initiative. The 2024 Staff of the Magi now does too.",
    "Spells cast from items show the right save DC: the item's own, yours, or 8 plus your proficiency bonus if you can't cast spells."
  ]},
  { id:"2026-12-08-c8-combat", date:"2026-12-08", title:"Area effects in the fight window, and heroes' turns", go:"tracker", items:[
    "💥 Area effect in the fight window: a breath weapon, a Fireball or a trap rolls one save for every creature you tick, then uses each one's resistance, immunity and vulnerability. Rogues and Monks with Evasion take half or nothing.",
    "A monster with Legendary Resistance can turn a failed save into a success right there, and the 2014 Lucky feat rolls another d20 after a save.",
    "Each hero has Action, Bonus action and Reaction buttons in the fight; they come back at the start of that hero's turn. Concentration cast from a sheet shows in the fight too.",
    "Cast a spell by mistake? ↶ Undo on the Spells box gives the slot back.",
    "Area spells cast from a character sheet now use each monster's damage resistances and immunities."] },
  { id:"2026-12-08-c7-magic-items", date:"2026-12-08", title:"Magic items now work on the character sheet", go:"roster", items:[
    "Items that change your scores now count: Gauntlets of Ogre Power, Headbands, Amulet of Health, the Belts of Giant Strength, Belt of Dwarvenkind and the Ioun Stones. The score box says where the bonus comes from, and hit points follow a Constitution item. For the 2024 belt and Ioun Stone, pick the kind in Item details.",
    "Robe of the Archmagi, Staff of Power, Staff of the Magi and Wand of the War Mage add to AC, spell save DC and spell attacks. Elven Chain and Mithral armor work as written, and barding no longer counts as your own armor.",
    "Sun Blade, Flame Tongue (tick Ablaze in Item details), Frost Brand and Mace of Disruption show their extra damage. +1, +2 and +3 arrows and bolts get their own attack line. Winged Boots give a fly speed.",
    "Spells from magic items: wands and staffs that cast spells now show under Spells → From magic items, even on characters who can't cast. Cast spends the item's charges, never a spell slot. Set the item's charges in Item details first.",
    "2024 characters start with their class's real starting equipment and gold. Magic weapons and armor weigh what their base item weighs, and AC and attack lines name the base item, for example Armor, +1 (Chain Mail). The 2014 Shield, +1, +2 and +3 are in the item list.",
    "Shops: buy several of the same thing at once. Characters imported from the Companion App keep their magic items, and loot from the Tracker no longer merges two wands into one stack."] },
  { id:"2026-12-08-c1-lessons-alert-tough", date:"2026-12-08", title:"Warlock Lessons can grant Alert and Tough", go:"roster", items:[
    "Revised Standard Warlocks can take Alert for the initiative bonus and swap reminder, or Tough to increase maximum hit points without instantly healing.",
    "These apply only once and disappear if you remove that Lesson."] },
  { id:"2026-12-08-c1-wizard-backup", date:"2026-12-08", title:"Keep a backup Wizard spellbook", go:"roster", items:[
    "Standard Wizards can copy spells into a separate backup book. If the original is lost, the backup can become the active book and prepared Wizard spells can be transcribed into it.",
    "Both rules editions charge 10 GP and one hour per spell level for this kind of copying. Confirm when the work is finished."] },
  { id:"2026-12-08-c1-artificer-file", date:"2026-12-08", title:"Artificer items stay linked when you import a character file", go:"roster", items:[
    "Importing a Forge character file as a new Standard sheet keeps that Artificer’s own infused and created items linked to the new sheet.",
    "This restores saved item effects and expiration on the imported copy. It does not move items between players or carry over campaign loans."] },
  { id:"2026-12-08-c1-wizard-copying", date:"2026-12-08", title:"Copy Wizard spells into your spellbook", go:"roster", items:[
    "Standard Wizards can see the time and gold required to copy an eligible spell and pay when the copying is finished.",
    "For 2014 school Wizards, the matching school’s Savant discount applies at Wizard level 2. Advancement and spells already paid for can still be recorded without a charge."] },
  { id:"2026-12-08-book-monster-standins", date:"2026-12-08", title:"Book monsters: short descriptions and free stand-ins", go:"compendium", items:[
    "All 1,008 monsters from the older Wizards of the Coast books in the Compendium (Monsters of the Multiverse, Volo's, Fizban's, Eberron and others) now have a short description written for the Forge. Their book stat blocks still can't be shown here, so look up the full rules in your copy of the book.",
    "Most of them (963) also show a free stand-in: the closest free monster by type, challenge rating and size, with its full stat block, so you can run the fight without the book. For example, a Duergar Soulblade uses the free Duergar. It's not the book's monster, and the window says so."] },
  { id:"2026-12-08-c6-finish", date:"2026-12-08", title:"Fight window: silvered weapons, monster turns and more summons", go:"tracker", items:[
    "When you enter damage in the fight window, say what hit: a nonmagical weapon, a magical one or a spell, and whether the weapon is silvered, adamantine or cold iron. Werewolves, golems, fey and other monsters with “from nonmagical attacks” defenses now get the right damage without you working it out.",
    "Defenses like “see Swarm Resilience” now read the trait they point to.",
    "Each monster in the fight window has a turn tracker: Action, Bonus action and Reaction, and its limited powers (like a dragon's breath or a spell it can cast once a day). A used-up power can't be used again until it recharges; recharge powers roll a d6 by themselves at the start of the monster's turn.",
    "One summoning spell can bring different creatures: for example 2 skeletons and 3 zombies from Animate Dead, or wolves and badgers from Conjure Animals.",
    "Summoning spells from the extra books (like Conjure Undead, Conjure Fey Hound and Summon Eldritch Servitor) can add their creatures to a fight, with the right numbers for the spell slot."] },
  { id:"2026-12-08-c6-lair-summons", date:"2026-12-08", title:"Lair actions, 2024 monster names, and summons in fights", go:"tracker", items:[
    "The Boss & Lair box can fill in three suggested lair actions for initiative 20, written by the Forge for the boss's creature type, with a save DC and damage that fit its challenge rating. Change them as you like.",
    "In a 2024 campaign, monsters the free 2024 rules renamed (Goblin, Thug, Veteran and others) use their 2024 stat block. When a foe still uses 2014 stats, the fight window says so.",
    "Casting Animate Dead, Create Undead, Find Familiar, the 2014 Find Steed or the 2014 Conjure spells from a sheet offers to add the creatures to the active fight, as allies who give no XP. Familiars and animated dead roll their own initiative; steeds act on their rider's turn.",
    "Familiars, steeds and beast companions from the Companions box have an “Add to fight” button."] },
  { id:"2026-12-08-c1-warlock-lessons", date:"2026-12-08", title:"Choose Origin feats through Warlock Lessons", go:"roster", items:[
    "On a revised Standard character sheet, choose a different supported Origin feat for each Lessons of the First Ones invocation, starting at Warlock level 2.",
    "Lessons keeps its Magic Initiate and Skilled choices separate from other feats. Removing a Lesson removes only what it granted.",
    "Alert, Tough, and supplemental Origin feats are not automated through Lessons yet. Existing manual records remain intact."] },
  { id:"2026-12-08-c6-monsters", date:"2026-12-08", title:"Monsters, encounter difficulty and companions", go:"tracker", items:[
    "2024 monsters now have the damage vulnerabilities, resistances and condition immunities from the free 2024 rules (for example, Skeletons take double from bludgeoning and Mummies from fire), and the fight window counts them.",
    "Monsters like the Fire Elemental or the Wraith still get their plain resistances and immunities in the fight window, even when another part of their defenses depends on magic weapons.",
    "Campaigns using the 2024 rules rate encounters with the 2024 XP budget: Low, Moderate or High, without the old multiplier. Random encounters there offer those three choices.",
    "2014 encounters use the bigger or smaller multiplier for parties under 3 or of 6 and more, as the rules say.",
    "Generated encounters use the stat block from your campaign's rules (a 2024 Mummy Lord has 187 HP), and every generated monster opens its stat block in the fight window.",
    "Random encounters now reach the difficulty you ask for, and some mix in a second kind of monster: a stronger one leading the group, or a weaker one tagging along.",
    "Campaigns with no rules chosen follow their party: if every character uses the 2024 rules, encounters use the 2024 budget and stat blocks.",
    "The Generate tab shows each planned fight's 2024 budget rating next to the 2014 one, and one-shot adventures added to a 2024 campaign use its stat blocks.",
    "In a 2024 campaign, a Gestalt party's encounter line says its Standard rating is the 2014 one, and the 2014 Mage's notes say its AC is 12 without mage armor.",
    "Monsters such as the 2024 Mage show “Medium or Small”, and the Monster Manual's size filter finds them under both. Some leftover link codes are gone from stat blocks.",
    "Companions: only 2014 Beast Master rangers get the beast companion list; 2024 Find Steed shows the Otherworldly Steed's stat block for each slot level and can join a fight with “Track summoned ally”; Pact of the Chain warlocks see their special familiars (like the Imp and the Quasit); and the companion list opens on your character's rules."] },
  { id:"2026-12-08-sheet-speed", date:"2026-12-08", title:"Faster spell choices on high-level sheets", go:"roster", items:[
    "Picking a spell in a choice on the sheet (like a level 18 Wizard's Spell Mastery) no longer freezes the page for several seconds."] },
  { id:"2026-12-08-rules-fixes-3", date:"2026-12-08", title:"Four Elements disciplines, and more species fixes", go:"roster", items:[
    "2014 Way of the Four Elements monks pick their elemental disciplines under Features (one at level 3, more at 6, 11 and 17), each with its ki cost. Use them from Abilities: Water Whip and Fist of Unbroken Air roll their damage, and the spell ones give your save DC.",
    "2014 Elemental Attunement no longer costs ki or turns on the 2024 version's longer reach.",
    "The Level 1–20 preview for species now shows what comes later: Gith and Genasi spells, Dragonmark spells, Eladrin seasons, Shadar-kai resistance, the Aasimar transformations at level 3, and the 2014 Dragonborn's bigger breath weapon at 6, 11 and 16.",
    "2014 Githzerai and Duergar show their advantage on saves at the top of the sheet.",
    "Extra-book species like the Erina and the Minotaur get their languages, with a pick when the book gives a choice.",
    "Importing a character whose species comes from a book the Forge doesn't have (like a Goblin from another setting) now makes that species as homebrew, instead of using a different book's species with the same name."] },
  { id:"2026-12-08-rules-fixes-2", date:"2026-12-08", title:"Use counters for 24 subclass features, and Blessed and Druidic Warrior", go:"roster", items:[
    "24 subclass features now have use counters under Abilities, with the right rest: for example Hexblade's Curse, Bladesong, Steps of Night, Emboldening Bond, Bottled Respite, The Third Eye, Swarming Dispersal and Master Duelist.",
    "2024 Paladins and Rangers can take Blessed Warrior or Druidic Warrior instead of a Fighting Style feat, and choose their two Cleric or Druid cantrips under Features.",
    "2014 rules: a spell from a feat or your species (like Magic Initiate, Fey Touched or a Tiefling's Thaumaturgy) now counts as being able to cast a spell, so you can take War Caster, Spell Sniper and Elemental Adept.",
    "Extra-book backgrounds that came with a pouch of gold now give you that gold, and their gear lists no longer break apart at commas inside brackets.",
    "Importing a character: “Mark of Sentinel Human” and other dragonmarks become the built-in species and mark; “Dragonborn (Red)” keeps its colour (and the import says when the colour was a random pick); a 2014 “Drow” is the Player's Handbook Elf (Drow)."] },
  { id:"2026-12-08-rules-fixes-1", date:"2026-12-08", title:"Rules fixes for subclasses and feats", go:"roster", items:[
    "Subclasses now give their armor and weapon training (2014 rules): Forge, Order and Twilight Domains get heavy armor; Twilight and Death Domains get martial weapons; the Hexblade gets medium armor, shields and martial weapons; the College of Swords gets medium armor and the scimitar at level 3.",
    "The 2014 Life Domain's level 7 spells are Death Ward and Guardian of Faith.",
    "2024 rests: War Priest comes back on a short rest, and Warding Flare does too from level 6. Archfey's Misty Escape no longer has its own counter in 2024.",
    "Feats: your background's feat counts as taken when you level up; Fey Touched and Shadow Touched show once each; the 2024 Boon of Spell Recall needs spellcasting; under 2014 rules only Elemental Adept can be taken twice; multiclass characters get a Fighting Style from each class that gives one.",
    "Gestalt: a Dwarf in heavy armor without enough Strength loses 10 feet of speed, like everyone else under the 2024 rules."] },
  { id:"2026-12-07-c1-sheet-rules", date:"2026-12-07", title:"Class rules fixes for Standard character sheets", go:"roster", items:[
    "Revised Wizards with a tracked spellbook can swap one eligible prepared Wizard spell after a Short Rest starting at Wizard level 5, without spending a slot.",
    "Legacy Warlocks can no longer bond artifacts or sentient weapons through Pact of the Blade. Invocation choices show the rules for the character's edition.",
    "Legacy Artificers at class level 14 can attune to supported class- or species-restricted magic items. Alignment and attunement limits still apply.",
    "Revised Cleric and Paladin multiclass characters start a newly earned Channel Divinity pool at full uses without refreshing the older pool. Correcting levels no longer transfers or refills spent uses."] },
  { id:"2026-12-08-eberron-feats", date:"2026-12-08", title:"The rest of the Eberron Dragonmark feats now work on your sheet", go:"roster", items:[
    "Greater Mark of Hospitality, Making, Scribing, Sentinel, Shadow, Storm and Warding: your mark's bonus die becomes a d6, and each feat's extra power shows under Abilities or in the spell window. Making and Shadow cast their free spell at level 3; Storm gives you a 60-foot fly speed during your free Gust of Wind; Warding gives you reactions to impose Disadvantage.",
    "Potent Dragonmark: your mark's spells are always prepared, and you get an extra Dragonmark spell slot (half your level, up to level 5) that comes back on a short rest.",
    "Boon of Siberys: pick one powerful spell and a casting ability under Features. It's always prepared, and you can cast it free once per short rest."] },
  { id:"2026-12-07-reference-fixes", date:"2026-12-07", title:"Small fixes to the rules windows", go:"compendium", items:[
    "Your own homebrew subclasses, backgrounds and feats now say \"Homebrew\" on their Overview, instead of \"Summary of Homebrew\" with a link to the credits page.",
    "A homebrew subclass with no description yet still opens on an Overview, which lists what it gives.",
    "If you switch a background's window to its Rules tab while the book's text is still loading, it now stays there instead of jumping back to the Overview."] },
  { id:"2026-12-07-class-full-text-2", date:"2026-12-07", title:"Full book text for every class and subclass you can pick", go:"compendium", items:[
    "Every class and subclass from a printed book now shows the book's full rules under its Level 1–20 table: the 2024 Player's Handbook classes and subclasses, the Sword Coast, Heroes of Faerûn, Arcana Unleashed, Ravenloft, Fizban's, Bigby's, Ravnica, Theros, the Eberron Artificer and the World of Warcraft classes.",
    "Classes show their hit points, proficiencies, starting equipment and every feature; subclasses every feature by level.",
    "The text loads the first time you open one of these windows, so it appears a moment after the window does.",
    "Nine World of Warcraft subclasses are core subclasses the book reuses for its own classes (like the Priest's Life Domain); they show the core subclass's features in the table as before."] },
  { id:"2026-12-07-class-full-text", date:"2026-12-07", title:"The books' full class and subclass rules", go:"compendium", items:[
    "The 2014 Player's Handbook classes and the Player's Handbook, Xanathar's and Tasha's subclasses now show the book's full rules in the Compendium, instead of \"a short summary, see the sourcebook\".",
    "A class's book reference has its hit points, proficiencies, starting equipment and every feature, level by level.",
    "When you open one of those subclasses to choose it, the book's full text now appears under its Level 1–20 table too.",
    "The 2019 Eberron Artificer and its three specialists still show a summary for now."] },
  { id:"2026-12-07-campaign-stored-spell-handoff", date:"2026-12-07", title:"Share an Artificer’s stored spell with the campaign party", go:"roster", items:[
    "In Abilities, open Campaign stored spells to offer use to another signed-in character in the party. After they accept, their sheet can record uses against your one shared pool. You can recall the offer without recharging.",
    "The physical item remains in your inventory. Confirm who is holding it, spell effects, and Concentration at the table."] },
  { id:"2026-12-07-subclass-overviews", date:"2026-12-07", title:"Every subclass now opens on an Overview", go:"compendium", items:[
    "In the Compendium, every class and subclass now opens on an Overview: the book's own opening description of the subclass, and what it gives you at each level.",
    "That covers every book the Forge has: Xanathar's, Tasha's, the Sword Coast, Heroes of Faerûn, Ravenloft, World of Warcraft, Tome of Heroes, Tal'Dorei, Open5e and the rest.",
    "Each Overview names the book and page it quotes. The older Overviews, written as summaries, now name their printed page too.",
    "Nothing changes on your characters: this is reading material."] },
  { id:"2026-12-07-class-pages", date:"2026-12-07", title:"Every class and subclass now shows its book and page", go:"compendium", items:[
    "Open any class or subclass in the Compendium, or its Level 1–20 preview while building a character, and it now says which book it comes from and on which page.",
    "When you compare a subclass in a class's window, that subclass's book and page show too.",
    "Open5e's subclasses only exist online, so they name their class page on open5e.com instead, with a link.",
    "Nothing changes on your characters: this is reading material."] },
  { id:"2026-12-07-background-feat-overviews", date:"2026-12-07", title:"Every background and feat now has an Overview and its book page", go:"compendium", items:[
    "In the Compendium, every background now opens on an Overview with the book's own description of who your character was, and what the background gives you.",
    "Every feat now opens on an Overview that says what it does and who can take it: its category, its prerequisite and its benefits.",
    "Tome of Heroes and Tal'Dorei Campaign Setting species, backgrounds, feats and spells now show their page numbers too.",
    "Lorwyn: First Light and Open5e Originals only exist online, so they have no page numbers. Their entries now name the chapter or section instead, with a link to it.",
    "Both now show the book and page they come from, and the book's full rules: the background's feature and its personality, ideal, bond and flaw tables, and the feat's full text. The 2024 Player's Handbook backgrounds and feats are new references, and so are the 2024 backgrounds from Heroes of Faerûn, Eberron, Arcana Unleashed and Ravenloft.",
    "Nothing changes on your characters: this is reading material, and the character builder offers the same choices as before."] },
  { id:"2026-12-07-species-overviews", date:"2026-12-07", title:"Every species, subrace and lineage now has an Overview", go:"compendium", items:[
    "In the Compendium, every species, subrace and lineage now opens on an Overview tab that says what the people are like, what the option does for a character, and how they look. That includes the Eberron dragonmarks, the gith, shifters, the Tome of Foes tieflings and the monsters the Dungeon Master’s Guide lets you play.",
    "The Rules or Progression tab now shows the book and page each one comes from. All 160 species book references now show each trait's full rules from the book, instead of a list of trait names or a short summary.",
    "Nothing changes on your characters: this is reading material, and the character builder offers the same choices as before."] },
  { id:"2026-12-08-c5-2014-rules-glossary", date:"2026-12-08", title:"A rules glossary for the 2014 rules", go:"compendium", items:[
    "With the 2014 rules, the Compendium's Other rules now has 98 rules entries from the free SRD 5.1 next to the conditions: ability checks, advantage, resting, travel, vision and light, each combat action, opportunity attacks, grappling, cover, death saves, concentration, areas of effect and more.",
    "Each entry has the full rules text, the section it comes from and its pages, and stays apart from the 2024 glossary, so the two rule sets don't mix."] },
  { id:"2026-12-08-c5-condition-rules", date:"2026-12-08", title:"Full condition rules, for each rule set", go:"compendium", items:[
    "Every condition now has its full rules in the right rule set: the 2014 rules from the free SRD 5.1, the 2024 rules from the free SRD 5.2.1 glossary. With the 2014 rules, the Compendium's Other rules now lists the 15 conditions as well.",
    "On your character sheet, each condition you have, and Exhaustion, has a Full rules section under its short note.",
    "A spell's rules now list the conditions it names, such as Frightened or Paralyzed, each with its full rules in the spell's rule set.",
    "Feats, class and subclass progressions, and a feature's full description on your sheet do the same: Stunning Strike links Stunned, Grappler links Grappled.",
    "With the 2024 rules, every General feat's prerequisite now says Level 4, as the book does (the Forge already held them back until level 4)."] },
  { id:"2026-12-08-c5-2024-book-spells", date:"2026-12-08", title:"Every 2024 book spell now has its full rules", go:"spells", items:[
    "The last spells that showed only a short summary now have their full rules, in the Forge's own words, with the book and page: 33 from Arcana Unleashed (such as Battle Familiar, Summon Dinosaur, Summon Plant and Illusory Dragon), 19 from Heroes of Faerûn (such as Spellfire Flare, Holy Star of Mystra and Syluné's Viper, with their Circle spell rules) and Homunculus Servant from Forge of the Artificer.",
    "With the 2024 rules, the classes each book lists can prepare and cast them. Summon spells list their creature's statistics in the spell's rules."] },
  { id:"2026-12-08-c5-phb2024-spells", date:"2026-12-08", title:"27 more 2024 Player's Handbook spells have full rules", go:"spells", items:[
    "The 2024 Player's Handbook spells that showed only a short summary now have their full rules, in the Forge's own words, with the page: the smites (Banishing, Blinding, Staggering, Thunderous and Wrathful), the auras (Purity, Vitality, Crusader's Mantle, Circle of Power), Armor of Agathys, Hunger of Hadar, Hail of Thorns, Lightning Arrow, Swift Quiver, Cordon of Arrows, Arcane Gate and more.",
    "Encode Thoughts from Guildmasters' Guide to Ravnica is playable too. The book gives it no class list, so every spellcasting class can take it."] },
  { id:"2026-12-08-c5-ftd-scc-scag-spells", date:"2026-12-08", title:"Fizban's, Strixhaven and Sword Coast spells are playable", go:"spells", items:[
    "Sixteen more spells that showed only a short summary now have their full rules, in the Forge's own words, with the book and page: Fizban's Treasury of Dragons (Ashardalon's Stride, Draconic Transformation, Fizban's Platinum Shield, Nathair's Mischief, Raulothim's Psychic Lance, Rime's Binding Ice, Summon Draconic Spirit), Strixhaven: A Curriculum of Chaos (Borrowed Knowledge, Kinetic Jaunt, Silvery Barbs, Vortex Warp, Wither and Bloom) and the Sword Coast Adventurer's Guide printings of Booming Blade, Green-Flame Blade, Lightning Lure and Sword Burst.",
    "With the 2014 rules, the classes each book lists (and Artificers, where they can use them) can prepare and cast them."] },
  { id:"2026-12-07-c5-tce-spells", date:"2026-12-07", title:"Tasha's Cauldron spells are playable", go:"spells", items:[
    "Twenty spells from Tasha's Cauldron of Everything that showed only a short summary now have their full rules, in the Forge's own words, with the book and page: the summon spells (each with its creature's statistics), Booming Blade, Green-Flame Blade, Spirit Shroud, Tasha's Mind Whip and more. Each opens on its Rules in the Compendium, with an Overview on the second tab.",
    "With the 2014 rules, the classes the book lists (and Artificers, where they can use them) can prepare and cast them."] },
  { id:"2026-12-07-c5-xge-spells", date:"2026-12-07", title:"All 93 Xanathar's Guide spells are playable", go:"spells", items:[
    "Every spell from Xanathar's Guide to Everything that showed only a short summary now has its full rules, written in the Forge's own words, with the book and page: Shadow Blade, Toll the Dead, Healing Spirit, Synaptic Static, Summon Greater Demon, Tiny Servant and the rest. Each opens on its Rules in the Compendium, with a plain-words Overview on the second tab.",
    "With the 2014 rules, the classes the book lists (and Artificers, where they can use them) can prepare and cast them. A few, like Snare, Shape Water and Transmute Rock, still ask you to play out their effects at the table."] },
  { id:"2026-12-07-spells-open-on-rules", date:"2026-12-07", title:"Spells open on their Rules", go:"compendium", items:[
    "In the Compendium, a spell now opens on its Rules tab. Where a spell has an Overview, it's the second tab."] },
  { id:"2026-12-07-c5-phb-spells", date:"2026-12-07", title:"Twelve more 2014 Player's Handbook spells are playable", go:"spells", items:[
    "Arcane Gate, Beast Sense, Blade Ward, Circle of Power, Cloud of Daggers, Elemental Weapon, Feign Death, Phantasmal Force, Power Word Heal, Telepathy, Thorn Whip and Tsunami now have their full rules, written in the Forge's own words, with the book and page. In the Compendium each opens on its Rules, with a plain-words Overview of what the spell does on the second tab.",
    "With the 2014 rules, the right classes can now prepare and cast them. Before, they showed only a short summary and couldn't be prepared."] },
  { id:"2026-12-07-local-stored-spell-handoff", date:"2026-12-07", title:"Lend a stored spell in your offline roster", go:"roster", items:[
    "From the Artificer’s Abilities, assign Spell-Storing Item use to another saved Standard character in this browser. The holder logs uses on their sheet. The item and its one charge pool stay on the Artificer’s sheet.",
    "This does not move inventory, and it is not available across signed-in campaign accounts."] },
  { id:"2026-12-07-subclass-source-switch", date:"2026-12-07", title:"Subclass source switches follow campaign settings", go:"roster", items:[
    "When you pick a subclass during multiclass advancement or switch between versions on the sheet, the Forge keeps the exact book the DM has enabled. If an existing character uses a version from a book that is later turned off, the saved version stays on the sheet."] },
  { id:"2026-12-07-magic-item-charges", date:"2026-12-07", title:"More magic items track their own charges and defenses", go:"roster", items:[
    "Wands, staffs, rings and other charged items such as the Wand of Wonder, Cube of Force, Ring of Shooting Stars, Gem of Brightness and Luck Blade now keep count of their charges on your sheet and recharge as their rules say.",
    "Items that give resistance, immunity, vulnerability or a bonus to saving throws, such as Boots of the Winterlands, or the 2024 Armor of Invulnerability, now count on your sheet while you wear them (and are attuned, if they need it). Taking them off removes the effect.",
    "Effects that depend on a choice or a situation are still left for the DM to decide at the table."] },
  { id:"2026-12-07-manual-adventures", date:"2026-12-07", title:"Write your own adventure from scratch", go:"generate", items:[
    "On the Adventure tab, Write from scratch gives you a blank one-shot or campaign to fill in yourself, then saves it to the Campaign Tracker, where you can open and edit it later.",
    "DMs can now set defaults for new campaigns in DM Settings: the rules edition, and Standard or Gestalt characters. New campaigns start with these choices, and you can still change them when you make one. Your existing campaigns are not changed."] },
  { id:"2026-12-07-phone-dm-settings", date:"2026-12-07", title:"Jump straight to DM Settings on phones", go:"dm-settings", items:[
    "Use the shortcut buttons to reach the current campaign’s edition and Gestalt rules or the defaults for future campaigns. The forms still save separately."] },
  { id:"2026-12-07-phone-spell-browser", date:"2026-12-07", title:"Browse spells more easily on phones", go:"spells", items:[
    "Level filters, group controls and preparation buttons are easier to tap. Spell cards keep their full names and details readable on narrow screens."] },
  { id:"2026-12-07-tracker-phone-navigation", date:"2026-12-07", title:"Reach campaign sections more easily on phones", go:"tracker", items:[
    "Overview, Open Session, Encounters, and Party stay up front. More sections brings the rest into reach and shows which section is open."] },
  { id:"2026-12-07-sheet-drag-resize", date:"2026-12-07", title:"Drag to resize character-sheet panels", go:"roster", items:[
    "In Layout Edit on a wider screen, drag a panel’s resize handle or adjust it with the keyboard. The width snaps to the sheet grid and stays in this browser."] },
  { id:"2026-12-07-personal-sheet-layout", date:"2026-12-07", title:"Arrange your character sheet with Layout Edit", go:"roster", items:[
    "On a wider screen, choose panel widths, reorder sections, hide what you don’t use, and restore the default layout whenever you want.",
    "Standard and Gestalt layouts are saved separately in your browser. Layout Edit doesn’t change the character or your phone’s Table View."] },
  { id:"2026-12-07-mobile-compendium-browsing", date:"2026-12-07", title:"Browse the Compendium more easily on phones", go:"compendium", items:[
    "Search and filters fit the screen. Pages are shorter on phones, and you can move to the next page from either end.",
    "Reference dialogs use the available screen space, with larger controls for opening and closing details."] },
  { id:"2026-12-06-revised-support-spell-overviews", date:"2026-12-06", title:"Read more about eight revised support and control spells", go:"compendium", items:[
    "Open the Compendium Overview to see how spells like Bless, Guidance and Lesser Restoration fit into play. The Rules tab, casting, and prepared spell lists stay as they were."
  ] },
  { id:"2026-12-06-live-dm-settings", date:"2026-12-06", title:"Change campaign rules in DM Settings", go:"dm-settings", items:[
    "DMs can change an active campaign’s edition and Gestalt rules without converting existing sheets. A locked edition limits new choices, and the DM can approve individual compatible legacy species for a 2024 campaign."
  ] },
  { id:"2026-12-06-mobile-sheet-resume", date:"2026-12-06", title:"Pick up where you left off on your phone", go:"roster", items:[
    "Refreshing a signed-in sheet now brings you back to the same character. Turning your phone keeps the field you’re editing, and saves the change when you leave the field."
  ] },
  { id:"2026-12-06-delete-character-controls", date:"2026-12-06", title:"Find Delete character on both kinds of sheet", go:"roster", items:[
    "Standard and Gestalt sheets now have Delete character. On phones, look under More. The confirmation tells you what will be deleted before anything changes."
  ] },
  { id:"2026-12-06-gestalt-party-rules-sync", date:"2026-12-06", title:"See when Gestalt rules reach the party", go:"tracker", items:[
    "Save Gestalt rules in your party’s linked Tracker and wait for the shared confirmation. The Forge now warns if you changed a different Tracker or if the server hasn’t received the rules yet."
  ] },
  { id:"2026-12-06-campaign-creation-rules", date:"2026-12-06", title:"Choose edition and Gestalt when creating a campaign", go:"tracker", items:[
    "Set the rules before inviting players: choose open rules, 2014, or 2024. For 2024, choose Standard, Mixed, or Gestalt only, and optionally pick a Gestalt variant."
  ] },
  { id:"2026-12-06-private-character-library", date:"2026-12-06", title:"Keep private characters and share a campaign copy", go:"roster", items:[
    "Open Private characters from your account. Save a sheet there, then use Add to campaign by code. The party gets only that character’s separate copy; the original stays in your account."
  ] },
  { id: "2026-12-06-gearforged-legacy-languages", date: "2026-12-06", title: "Legacy Gearforged chassis grant their printed languages", go: "compendium", items: [
    "In the 2014 rules view, Gearforged speak Common, Machine Speech, and the language for their chassis. Human Chassis gets a choice. The revised origin language rules are unchanged."
  ] },
  { id: "2026-12-06-gearforged-chassis-stats", date: "2026-12-06", title: "Gearforged chassis show the correct movement and senses", go: "compendium", items: [
    "Dwarf and Gnome chassis walk 25 feet. The Forge now uses the printed chassis size and shows darkvision for the Dwarf, Gnome and Kobold options, not the Human one."
  ] },
  { id: "2026-12-06-tome-heritage-source-check", date: "2026-12-06", title: "Corrected two legacy Darakhul heritage bonuses", go: "compendium", items: [
    "New 2014 Dwarf Heritage characters get +2 Wisdom and Tiefling Heritage characters get +2 Charisma. Revised characters still use their background for ability bonuses.",
    "All eleven playable Tome of Heroes species also have an Overview in both rules views."
  ] },
  { id: "2026-12-06-legacy-eberron-mark-overviews", date: "2026-12-06", title: "Compare two original Eberron dragonmarks", go: "compendium", items: [
    "In a legacy Elf or Dwarf progression, choose the Mark of Shadow or Mark of Warding for its own book-matched Overview. The modern feats are separate."
  ] },
  { id: "2026-12-06-lorwyn-adapted-rules", date: "2026-12-06", title: "Open the adapted Lorwyn species rules", go: "compendium", items: [
    "Boggart, Faerie, Flamekin and Kithkin have an expandable rules reference in Progression. Read their spell timing, flight and Shadowmoor differences without changing a character."
  ] },
  { id: "2026-12-06-azeroth-class-overviews", date: "2026-12-06", title: "Read all eight playable Azeroth class Overviews", go: "compendium", items: [
    "Warcraft classes such as Death Knight, Mage and Shaman now have their own Overviews alongside their existing Progression tables."
  ] },
  { id: "2026-12-06-artificer-specialist-overviews", date: "2026-12-06", title: "Compare the original and revised Artificer specialties", go: "compendium", items: [
    "Nine specialist printings have their own Overviews. See how the revised Cartographer or Dreadnaught differs from the options in Tasha’s without changing your character’s rules."
  ] },
  { id: "2026-12-06-original-eberron-warforged-overview", date: "2026-12-06", title: "Find the original Eberron Warforged", go: "compendium", items: [
    "The Rising from the Last War book reference has its own Overview, separate from the playable revised Warforged."
  ] },
  { id: "2026-12-06-ravenloft-lorwyn-species-overviews", date: "2026-12-06", title: "Read the revised Ravenloft and Lorwyn species", go: "compendium", items: [
    "Ten species now have book-matched Overviews, including Lupin and Rimekin. Previously abbreviated rules show more of their timing, uses and choices."
  ] },
  { id: "2026-12-06-azeroth-rules-clarifications", date: "2026-12-06", title: "Read more of the Azeroth species rules in the Forge", go: "compendium", items: [
    "Previously abbreviated traits now explain their timing, uses, and exceptions. Eredar lineages list their different resistances and spells."
  ] },
  { id: "2026-12-06-azeroth-species-overviews", date: "2026-12-06", title: "Read all 17 Azeroth species Overviews", go: "compendium", items: [
    "All 17 Warcraft expansion species have separate Overviews, without changing rules or character options."
  ] },
  { id: "2026-12-06-revised-eberron-species-overviews", date: "2026-12-06", title: "Read the five revised Eberron species Overviews", go: "compendium", items: [
    "Changelings, Kalashtar, Khoravar, Shifters and Warforged now have book-matched Overviews. Some abbreviated rules text now includes the original conditions, timing and choices."
  ] },
  { id: "2026-12-06-original-core-lineage-overviews", date: "2026-12-06", title: "See more about original Elf, Gnome and Halfling lineages", go: "compendium", items: [
    "Change lineage in the original rules’ Progression dialog to read the matching Overview while keeping the full level-by-level table."
  ] },
  { id: "2026-12-06-player-screen-picture-order", date: "2026-12-06", title: "Player Screen keeps the latest picture", go: "map", items: [
    "A map picture that takes longer to load can no longer cover a handout the TV already received."
  ] },
  { id: "2026-12-06-volo-aasimar-overviews", date: "2026-12-06", title: "Compare the three original Aasimar lineages", go: "compendium", items: [
    "Protector, Scourge and Fallen Aasimar from Volo’s Guide now have separate Overviews. Each shows how that version’s transformation looks without changing its rules."
  ] },
  { id: "2026-12-06-ravnica-species-overviews", date: "2026-12-06", title: "Explore six original Ravnica species", go: "compendium", items: [
    "Read what Loxodons, Simic Hybrids, Vedalken and three other species look like in the Ravnica sourcebook. The separate rules and character options are unchanged."
  ] },
  { id: "2026-12-06-volo-species-overviews-complete", date: "2026-12-06", title: "More original Volo species Overviews", go: "compendium", items: [
    "The last six book-only species from Volo’s Guide have their own Overviews, separate from their rules and any newer printings."
  ] },
  { id: "2026-12-06-artificer-book-overviews", date: "2026-12-06", title: "Read both playable Artificer Overviews", go: "compendium", items: [
    "The legacy Tasha Artificer and the revised Forge of the Artificer versions each have an Overview that explains their gear and approach to invention. Their Progression and spell lists stay separate."
  ] },
  { id: "2026-12-06-volo-species-overviews", date: "2026-12-06", title: "Read the original Volo species Overviews", go: "compendium", items: [
    "Six reference-only species, including Tabaxi, Firbolg, and Triton, now have their own Volo’s Guide Overview. The Monsters of the Multiverse printings are still listed separately."
  ] },
  { id: "2026-12-06-genasi-overviews", date: "2026-12-06", title: "Explore all four Genasi lineages", go: "compendium", items: [
    "Read separate Overviews for Air, Earth, Fire and Water Genasi from Monsters of the Multiverse. Switch lineages in Progression to see the matching Overview without changing an existing character."
  ] },
  { id: "2026-12-06-multiverse-species-overviews", date: "2026-12-06", title: "Read about Monsters of the Multiverse species", go: "compendium", items: [
    "The book’s reference-only species entries now have a separate Overview. Search Compendium → Species to read about their origins and appearance alongside the existing Rules."
  ] },
  { id: "2026-12-05-cartographer-safe-haven", date: "2026-12-05", title: "Use Safe Haven with your own Cartographer map", go: "roster", items: [
    "At Artificer level 15, a qualifying drop to 0 HP lets you destroy your carried map and restore HP on the sheet. The party’s other maps and the teleport remain separate."
  ] },
  { id: "2026-12-05-cartographer-atlas-initiative", date: "2026-12-05", title: "Record a Cartographer’s Atlas and roll its initiative die", go: "roster", items: [
    "Record your map set and whether you carry one. The sheet rolls the initiative die and shows the Mapping Magic movement cost; other maps and teleport positions still need table confirmation."
  ] },
  { id: "2026-12-05-alchemist-elixir-rolls", date: "2026-12-05", title: "Roll an Alchemist’s free elixirs after resting", go: "roster", items: [
    "The long-rest batch uses the original or revised roll table and the right Artificer level. Record the rolled vials and their effects at the table."
  ] },
  { id: "2026-12-05-artificer-giant-stature", date: "2026-12-05", title: "Track Dreadnaught Giant Stature on the sheet", go: "roster", items: [
    "Revised Dreadnaught Armorers can track Giant Stature’s size, melee reach, and level-15 Strength advantages. Confirm room to grow and end the effect after one minute."
  ] },
  { id: "2026-12-05-artillerist-cannon-rolls", date: "2026-12-05", title: "Roll Eldritch Cannon effects from the sheet", go: "roster", items: [
    "Artillerists can roll Flamethrower, Force Ballista, Protector, and detonation with the correct edition and level dice. Confirm the cannon, its position, and action timing at the table."
  ] },
  { id: "2026-12-05-steel-defender-rend-controls", date: "2026-12-05", title: "Steel Defender rolls now show the right command timing", go: "roster", items: [
    "Roll Rend from your companion card. The result distinguishes original and revised Defender turns and shows the revised option to give up an attack starting at Artificer level 5."
  ] },
  { id: "2026-12-05-legacy-eberron-mark-recharge", date: "2026-12-05", title: "Corrected short-rest recovery for two original Eberron marks", go: "roster", items: [
    "Mark of Handling’s two innate spells and Mark of Scribing’s Comprehend Languages now refresh on short or long rests. Magic Mouth and revised marks are unchanged."
  ] },
  { id: "2026-12-05-artificer-model-attacks", date: "2026-12-05", title: "Armorer model weapons appear under Attacks", go: "roster", items: [
    "Equip your converted Arcane Armor to roll the correct model weapon. The sheet applies the stronger permitted ability and the revised level-9 and level-15 weapon upgrades."
  ] },
  { id: "2026-12-05-armorer-guardian-field", date: "2026-12-05", title: "Activate Guardian Defensive Field on the sheet", go: "roster", items: [
    "While wearing Guardian Arcane Armor, use Defensive Field to gain temporary hit points. The sheet tracks 2014 uses and the revised Bloodied requirement."
  ] },
  { id: "2026-12-05-armorer-arcane-armor", date: "2026-12-05", title: "Artificer Armorers can convert the suit they’re wearing", go: "roster", items: [
    "Armorers get heavy armor training. Use Convert Arcane Armor to ignore your suit’s Strength requirement. An Infiltrator suit adds 5 feet of speed and gives advantage on Stealth checks while worn."
  ] },
  { id: "2026-12-05-artificer-inventory-cleanup", date: "2026-12-05", title: "Artificer inventory removal clears linked effects", go: "roster", items: [
    "Removing a Homunculus Servant’s heart ends the linked companion record. Removing a stored-magic object clears its old resource without affecting other items."
  ] },
  { id: "2026-12-05-artificer-active-item-confirm", date: "2026-12-05", title: "See which Artificer item will be replaced", go: "roster", items: [
    "At your active item limit, the sheet identifies which old infusion ends or which replica vanishes before you make the replacement. Cancel to keep everything as-is."
  ] },
  { id: "2026-12-04-artificer-earned-plan-swap", date: "2026-12-04", title: "Swap one revised Artificer plan when you level up", go: "roster", items: [
    "When you gain an Artificer class level after learning plans, keep them or replace one. If an active replica would vanish, the level-up dialog names it and asks you to confirm."
  ] },
  { id: "2026-12-05-toh-barbarian-text", date: "2026-12-05", title: "Seven fuller Tome of Heroes Barbarian paths", go: "roster", items: [
    "See all four Hellfire features, the Dragon path’s four aspects, and detailed triggers and uses for the other five paths."
  ] },
  { id: "2026-12-05-theros-community-comparison", date: "2026-12-05", title: "Clearer legacy Eloquence and Glory references", go: "roster", items: [
    "Theros entries show fuller Bardic Inspiration rules and Glory oath details, marked as a community comparison. Tasha’s and revised options stay separate."
  ] },
  { id: "2026-12-04-community-subclass-references", date: "2026-12-04", title: "More Mystic Arts and Reanimator reference details", go: "roster", items: [
    "The two subclass references show a community-sourced Monk spell table and a labeled general Reanimated Companion block. These are reference notes, not automated spells or companion stats."
  ] },
  { id: "2026-12-04-animal-lords-earth-errata", date: "2026-12-04", title: "Corrected a Tome of Heroes Warlock spell option", go: "roster", items: [
    "Earth-aligned Animal Lords can pick Tree Stride when they unlock fifth-level Warlock spells. Hold Monster is still on the normal Warlock spell list."
  ] },
  { id: "2026-12-04-artificer-plan-removal", date: "2026-12-04", title: "See what a removed Artificer plan affects", go: "roster", items: [
    "Before removing a revised Artificer plan, the sheet warns you if one of its replicas will disappear. Cancel to keep both the plan and its item."
  ] },
  { id: "2026-12-04-artificer-replica-age", date: "2026-12-04", title: "Artificer replicas keep their creation order", go: "roster", items: [
    "Rearranging your inventory no longer changes which replica vanishes when a revised Artificer creates an item at the active limit."
  ] },
  { id: "2026-12-04-legacy-artificer-spell-references", date: "2026-12-04", title: "Find legacy Artificer spell references", go: "spells", items: [
    "In the 2014 Compendium, filter spells by Artificer to find seven Tasha's references with their source and rules details. Reference entries are not available in the preparation picker."
  ] },
  { id: "2026-12-04-revised-artificer-spell-choices", date: "2026-12-04", title: "More revised Artificer spell choices", go: "roster", items: [
    "The revised Artificer can now pick the missing cantrips and prepare additional spells from the class list, including Dragon's Breath, Create Food and Water, and Secret Chest, when their spell level unlocks."
  ] },
  { id: "2026-12-04-adjustable-sheet-sections", date: "2026-12-04", title: "Adjust character sheet sections", go: "roster", items: [
    "Set Abilities, Magic Items, Features and other text sections to Auto, Half or Full width on larger screens. Descriptions wrap and sections grow as needed, including in phone Table View."
  ] },
  { id: "2026-12-04-gestalt-phone-table", date: "2026-12-04", title: "Phone Table View for Gestalt sheets", go: "roster", items: [
    "Gestalt characters now use the Play, Spells, Skills, Gear, and More tabs on phones, with quick access to hit points and combat status. The desktop sheet stays the same."
  ] },
  { id: "2026-12-04-spell-preparation-details", date: "2026-12-04", title: "Read a spell before preparing it", go: "roster", items: [
    "Select a spell name while preparing spells to see its casting time, range, components, and rules. Use the separate Prepare button when you’re ready to add it."
  ] },
  { id: "2026-12-03-atlas-still-water", date: "2026-12-03", title: "Still water on generated maps", go: "world", items: [
    "Seas and lakes use a muted color and a fine coastline in 2D. The 3D preview shows still water at sea level."
  ] },
  { id: "2026-12-03-atlas-terrain-detail", date: "2026-12-03", title: "Sharper mountains and forests", go: "world", items: [
    "Generated world and region maps now draw terrain at full atlas resolution. Mountain ridges have shaded rock and snow, and forests have irregular canopy clusters."
  ] },
  { id: "2026-12-03-map-3d-previews", date: "2026-12-03", title: "See your maps in 3D", go: "map", items: [
    "Dungeon Map models the walls and torchlight of your dungeon. World Builder and the atlas show raised terrain.",
    "Open 3D preview to orbit, zoom or pause the animation. The preview is private to your screen."
  ] },
  { id:"2026-12-03-warcraft-subclass-reference", date:"2026-12-03", title:"Expanded Azeroth subclass rules", go:"roster", items:[
    "Find every Death Knight rune and Demon Hunter specialization, the Mystic Brews options, and the other Warcraft subclass rules in the Compendium."
  ]},
  { id:"2026-12-03-ravenloft-revised-subclass-reference", date:"2026-12-03", title:"Expanded revised Ravenloft subclass rules", go:"roster", items:[
    "Read the revised College of Spirits table, all five Hollow Warden spell tiers, the Phantom’s soul trinkets, and expanded Grave, Shadow and Undead rules."
  ]},
  { id:"2026-12-03-arcana-unleashed-subclass-reference", date:"2026-12-03", title:"Expanded Arcana Unleashed subclass rules", go:"roster", items:[
    "Read the revised Arcane Archer’s eight shots, the Vestige companion’s stats and forms, Arcana Domain spells, and four Wizard traditions."
  ]},
  { id:"2026-12-03-ravnica-bigby-subclass-reference", date:"2026-12-03", title:"Expanded Ravnica and Bigby subclass rules", go:"roster", items:[
    "Look up the original Order Domain spells and Circle of Spores rules, plus Path of the Giant’s size, throwing and elemental damage rules."
  ]},
  { id:"2026-12-03-van-richten-subclass-reference", date:"2026-12-03", title:"Expanded Van Richten’s subclass rules", go:"roster", items:[
    "Read all twelve Spirit Tales and how Spirit Session spells work. The original Undead patron lists its spell choices and Spirit Projection rules."
  ]},
  { id:"2026-12-03-fizban-subclass-reference", date:"2026-12-03", title:"Expanded Fizban’s subclass reference", go:"roster", items:[
    "Ascendant Dragon shows each breath, flight, and aura rule. Drakewarden now includes the drake’s full base stat line alongside its commands, mount rules and scaling."
  ]},
  { id:"2026-12-03-sword-coast-original-finale", date:"2026-12-03", title:"Full Sword Coast subclass reference pass", go:"roster", items:[
    "Find the original Bladesinging’s short-rest uses and different Extra Attack, plus expanded rules for two rogues, Storm Sorcery, and the Undying."
  ]},
  { id:"2026-12-03-sword-coast-monks-and-crown", date:"2026-12-03", title:"Original Sword Coast monk and Crown oath rules", go:"roster", items:[
    "Read the original Long Death and Sun Soul ki costs and the Oath of the Crown’s challenge, healing, and protection limits."
  ]},
  { id:"2026-12-03-original-sword-coast-subclasses", date:"2026-12-03", title:"Fuller original Sword Coast subclass rules", go:"roster", items:[
    "Battlerager shows its original dwarf restriction and armor attacks. Arcana Domain lists its domain spells, and the original Purple Dragon Knight explains how allies benefit."
  ]},
  { id:"2026-12-03-tashas-wizard-subclasses", date:"2026-12-03", title:"Original Tasha’s Wizard subclass rules", go:"roster", items:[
    "The original Bladesinging explains exactly what ends the song. Order of Scribes covers its awakened book, spectral mind, scrolls, and protective reaction."
  ]},
  { id:"2026-12-03-tashas-warlock-subclasses", date:"2026-12-03", title:"Original Tasha’s Warlock patron rules", go:"roster", items:[
    "The Fathomless and the Genie now show every expanded spell choice, along with the tentacle, vessel, teleport, and wish rules."
  ]},
  { id:"2026-12-03-tashas-sorcerer-subclasses", date:"2026-12-03", title:"Original Tasha’s Sorcerer subclass rules", go:"roster", items:[
    "Aberrant Mind and Clockwork Soul now show their original level 1 spell choices and the full rules for psionic transformations, wards, and capstone abilities."
  ]},
  { id:"2026-12-03-tashas-rogue-subclasses", date:"2026-12-03", title:"Original Tasha’s Rogue subclass rules", go:"roster", items:[
    "Phantom now explains its soul trinkets, and the original Soulknife shows its own energy recovery, psychic blades, and telepathy."
  ]},
  { id:"2026-12-03-tashas-ranger-subclasses", date:"2026-12-03", title:"Original Tasha’s Ranger subclass rules", go:"roster", items:[
    "The original Fey Wanderer and Swarmkeeper now show their complete spell tiers, targeting rules, and resource limits."
  ]},
  { id:"2026-12-03-tashas-paladin-subclasses", date:"2026-12-03", title:"Original Tasha’s Paladin oath rules", go:"roster", items:[
    "The original Oath of Glory and Oath of the Watchers now spell out their aura ranges, Channel Divinity options, and level 20 abilities."
  ]},
  { id:"2026-12-03-tashas-monk-subclasses", date:"2026-12-03", title:"Original Tasha’s Monk rules", go:"roster", items:[
    "Way of Mercy shows what its healing and harm remove or inflict, and Way of the Astral Self explains each form and its ki cost."
  ]},
  { id:"2026-12-03-tashas-fighter-subclasses", date:"2026-12-03", title:"Original Tasha’s Fighter rules", go:"roster", items:[
    "The original Psi Warrior explains its die pool and recovery, and Rune Knight lists its original rune progression and conditions."
  ]},
  { id:"2026-12-03-revised-wizard-subclasses", date:"2026-12-03", title:"Fuller 2024 Wizard school rules", go:"roster", items:[
    "Abjurer explains how the ward absorbs damage and recharges, Diviner clarifies Portent and the Third Eye, and Illusionist spells out what its illusions can do."
  ]},
  { id:"2026-12-03-revised-warlock-subclasses", date:"2026-12-03", title:"Fuller 2024 Warlock patron rules", go:"roster", items:[
    "All patron spell tiers are shown. The new text clarifies Archfey teleport options, Celestial healing, and a Great Old One’s link to its aberration."
  ]},
  { id: "2026-12-03-iphone-install", date: "2026-12-03", title: "Install the Forge on iPhone and iPad", items: [
    "Tap Install app on the sign-in screen or toolbar for steps to add the Forge to your Home Screen."
  ] },
  { id:"2026-12-03-revised-sorcerer-subclasses", date:"2026-12-03", title:"Fuller 2024 Sorcerer subclass references", go:"roster", items:[
    "See the Aberrant and Clockwork spell lists, clearer point costs and limits, and the full 2024 Wild Magic Surge outcomes in the character reference."
  ]},
  { id:"2026-12-03-revised-battle-master-maneuvers", date:"2026-12-03", title:"2024 Battle Master maneuver reference", go:"roster", items:[
    "The character reference now explains all 20 Handbook maneuvers, including the revised Dash, Disengage, and Rally options."
  ]},
  { id:"2026-12-03-revised-rogue-subclasses", date:"2026-12-03", title:"Fuller 2024 Arcane Trickster, Assassin, and Soulknife rules", go:"roster", items:[
    "See every Arcane Trickster spell tier, the Assassin’s first-round and poison limits, and the Soulknife’s complete psionic die progression."
  ]},
  { id:"2026-12-03-revised-ranger-subclasses", date:"2026-12-03", title:"Fuller 2024 Fey Wanderer and Gloom Stalker rules", go:"roster", items:[
    "Both previews list every subclass spell. Fey Wanderer explains who can travel with Misty Step, and Gloom Stalker clarifies where Shadowy Dodge can land."
  ]},
  { id:"2026-12-03-revised-monk-subclasses", date:"2026-12-03", title:"Clearer rules for 2024 Monk traditions", go:"roster", items:[
    "Mercy lists which conditions it can remove. Shadow clarifies how its darkness moves, and Elements explains its damage and movement choices."
  ]},
  { id:"2026-12-03-revised-fighter-subclasses", date:"2026-12-03", title:"Clearer 2024 Eldritch Knight and Psi Warrior rules", go:"roster", items:[
    "Eldritch Knight spells out its spell progression and what War Magic replaces. Psi Warrior lists every die tier and explains when its powers recharge."
  ]},
  { id:"2026-12-03-revised-druid-circles", date:"2026-12-03", title:"More detail for the 2024 Druid circles", go:"roster", items:[
    "Moon and Sea list their full spell tiers and explain their teleport or spray. Stars clarifies when a star chart is required."
  ]},
  { id:"2026-12-03-revised-cleric-domains", date:"2026-12-03", title:"Fuller rules for the 2024 Cleric domains", go:"roster", items:[
    "Light, Trickery, and War now list all their domain spells and clarify how Warding Flare, Invoke Duplicity, and War God’s Blessing work."
  ]},
  { id:"2026-12-03-tashas-druid-circles", date:"2026-12-03", title:"Fuller rules for Tasha’s Druid circles", go:"roster", items:[
    "Spores shows when the fungal effects end, Stars explains all three constellations, and Wildfire lists its circle spells and the spirit’s teleport rules."
  ]},
  { id:"2026-12-03-tashas-cleric-domains", date:"2026-12-03", title:"Fuller rules for Tasha’s Cleric domains", go:"roster", items:[
    "Order, Peace, and Twilight now list all their domain spells and explain who can react, how long the bonds last, and what Twilight Sanctuary protects against."
  ]},
  { id:"2026-12-03-revised-bard-colleges", date:"2026-12-03", title:"Clearer rules for the 2024 Bard colleges", go:"roster", items:[
    "Dance explains who can move and share Evasion, Glamour clarifies how its Mantles work, and Valor spells out when a cantrip or Inspiration die can change an attack."
  ]},
  { id:"2026-12-03-revised-barbarian-paths", date:"2026-12-03", title:"Clearer rules for the 2024 Barbarian paths", go:"roster", items:[
    "Wild Heart explains when you can swap animal gifts, World Tree shows where teleports can land, and Zealot lists its healing dice and divine form limits."
  ]},
  { id:"2026-12-03-revised-paladin-oaths", date:"2026-12-03", title:"Fuller rules for three 2024 Paladin oaths", go:"roster", items:[
    "Glory, Ancients, and Vengeance now list all their oath spells and explain when their auras, reactions, and level 20 abilities apply."
  ]},
  { id:"2026-12-03-tashas-barbarian-bard", date:"2026-12-03", title:"Clearer Tasha’s Barbarian and Bard rules", go:"roster", items:[
    "Beast lists its three natural weapons, Wild Magic explains all eight surges, and Creation and Eloquence clarify when their Inspiration and object rules apply."
  ]},
  { id:"2026-12-03-revised-beast-master-commands", date:"2026-12-03", title:"Clearer 2024 Beast Master companion rules", go:"roster", items:[
    "The preview explains both ways to command the companion, how to revive or replace it, and when Bestial Fury and Share Spells apply."
  ]},
  { id:"2026-12-03-xanathar-caster-final", date:"2026-12-03", title:"Finished the original Xanathar’s subclass rules pass", go:"roster", items:[
    "All 31 Xanathar’s subclass entries have expanded descriptions. The last six explain Sorcerer affinities, the Celestial and Hexblade spell options, and War Magic’s defenses."
  ]},
  { id:"2026-12-03-xanathar-ranger-rogue", date:"2026-12-03", title:"Clearer Xanathar’s Ranger and Rogue rules", go:"roster", items:[
    "The original Ranger previews list their bonus spells and explain when special attacks trigger. Rogue previews clarify Sneak Attack exceptions, reactions, and Panache."
  ]},
  { id:"2026-12-03-xanathar-monk-paladin", date:"2026-12-03", title:"Clearer Xanathar’s Monk and Paladin rules", go:"roster", items:[
    "The original Monk previews spell out weapon choices and ki costs. Conquest and Redemption now show all five oath spell tiers and how their auras work."
  ]},
  { id:"2026-12-03-xanathar-fighter", date:"2026-12-03", title:"Clearer Xanathar’s Fighter rules", go:"roster", items:[
    "Arcane Archer now explains all eight shots. Cavalier and Samurai previews show when their reactions, temporary hit points, and extra attacks apply."
  ]},
  { id:"2026-12-03-xanathar-cleric-druid", date:"2026-12-03", title:"More detail for Xanathar’s Clerics and Druids", go:"roster", items:[
    "The 2014 Forge and Grave previews list each domain’s spells. Dreams and Shepherd previews explain their healing, travel, and spirit choices."
  ]},
  { id:"2026-12-03-xanathar-barbarian-bard", date:"2026-12-03", title:"Clearer Xanathar’s Barbarian and Bard rules", go:"roster", items:[
    "The 2014 subclass previews explain how Spirit Shield scales, what each Storm Herald environment does, and when Bards can use their flourishes and fey magic."
  ]},
  { id:"2026-12-03-warcraft-class-rules-second", date:"2026-12-03", title:"More rules for Warcraft class previews", go:"roster", items:[
    "Evoker lists its Metamagic options, Mage explains its spellbook, Priest shows both Blessed Strikes choices, and Warrior shows when Action Surge and Indomitable gain more uses."
  ]},
  { id:"2026-12-03-warcraft-class-rules-first", date:"2026-12-03", title:"Clearer rules for four Warcraft classes", go:"roster", items:[
    "Death Knight, Demon Hunter, Hunter, and Shaman previews explain what they inherit and which features they replace, including Death Coil, Pet Specialization, and Totems."
  ]},
  { id:"2026-12-03-artificer-armorer-battle-smith", date:"2026-12-03", title:"Clearer armor models and Steel Defenders", go:"roster", items:[
    "The Armorer previews explain how each model improves at level 15. Both Battle Smith previews now distinguish when their Steel Defender acts, how to restore it, and what Extra Attack lets you command."
  ]},
  { id:"2026-12-03-artificer-alchemist-artillerist", date:"2026-12-03", title:"Fuller Alchemist and Artillerist rules", go:"roster", items:[
    "Compare what each edition’s elixirs do, how to use them, and when an Eldritch Cannon can detonate. Both editions now show the costs, ranges, and choices in the subclass preview."
  ]},
  { id:"2026-12-03-artificer-printings", date:"2026-12-03", title:"Clearer Artificer and Cartographer rules", go:"roster", items:[
    "Compare how the two Artificer printings prepare spells and make magic items. The revised Cartographer preview explains what the maps do, where Portal Jump can take you, and who can use Find the Path."
  ]},
  { id:"2026-12-03-original-caster-subclasses", date:"2026-12-03", title:"More detail for the original magic subclasses", go:"roster", items:[
    "The 2014 Wild Magic, Archfey, Great Old One, and Wizard school previews now explain more of their timing, spell choices, and limits. Both original Warlock patrons show all five spell tiers."
  ]},
  { id:"2026-12-03-original-monk-rogue-subclasses", date:"2026-12-03", title:"More rules for the original Monk and Rogue subclasses", go:"roster", items:[
    "Four Elements now lists each discipline and its ki cost. The 2014 Shadow, Assassin, and Arcane Trickster previews explain their timing and limits, including which spells Spell Thief can take."
  ]},
  { id:"2026-12-03-original-martial-and-druid-subclasses", date:"2026-12-03", title:"More detail for five original subclasses", go:"roster", items:[
    "The 2014 Battle Master preview lists all 16 original maneuvers. The original Totem Warrior, Valor Bard, Moon Druid, and Eldritch Knight previews clarify their choices, timing, and exceptions."
  ]},
  { id:"2026-12-03-legacy-cleric-domains", date:"2026-12-03", title:"Complete spell lists for the original Cleric domains", go:"roster", items:[
    "The 2014 Knowledge, Light, Nature, Tempest, Trickery, and War previews now show every domain spell tier and more precise limits for features like Warding Flare and Invoke Duplicity."
  ]},
  { id:"2026-12-03-legacy-oaths-and-beast-master", date:"2026-12-03", title:"More detail for 2014 Paladin oaths and Beast Master", go:"roster", items:[
    "The 2014 Ancients and Vengeance previews show every oath spell tier and the full timing of their Channel Divinity options. Beast Master now explains how to command your companion, what it does on its own, and when it can use Multiattack."
  ]},
  { id:"2026-12-03-paladin-ranger-rules", date:"2026-12-03", title:"More rules for Paladins and Rangers", go:"roster", items:[
    "Compare Channel Divinity and Ranger spellcasting between editions. The original Oath of Devotion includes all its oath spell tiers, and the original Hunter lists every feature choice with its rules."
  ]},
  { id:"2026-12-03-barbarian-fighter-wizard-rules", date:"2026-12-03", title:"More rules for Barbarians, Fighters, and Wizards", go:"roster", items:[
    "The level previews now explain Barbarian weapon mastery, the original Fighter styles, spellbook replacement, and how Evocation features differ between editions."
  ]},
  { id:"2026-12-03-bard-sorcerer-warlock-rules", date:"2026-12-03", title:"More rules for Bards, Sorcerers, and Warlocks", go:"roster", items:[
    "The class previews now explain Bardic Inspiration timing, Metamagic costs and options, and how Pact Boons and invocations differ by edition. Lore, Draconic, and Fiend features also have clearer limits and spell lists."
  ]},
  { id:"2026-12-03-cleric-druid-monk-rules", date:"2026-12-03", title:"More rules for Clerics, Druids, and Monks", go:"roster", items:[
    "The class previews now explain how Turn Undead, Wild Shape, and ki or Focus work in each edition. The Life Domain, Circle of the Land, and Open Hand previews include more detail on spell lists, limits, and when their abilities apply."
  ]},
  { id:"2026-12-03-rogue-thief-rules", date:"2026-12-03", title:"Rogue and Thief rules by edition", go:"roster", items:[
    "The level preview now explains which checks qualify for Reliable Talent, the costs and saves for Cunning Strike, and when a Thief can take a second turn. The 2014 and 2024 rules are shown separately."
  ]},
  { id:"2026-12-03-srd-beasts", date:"2026-12-03", title:"Descriptions for SRD beasts", go:"monsters", items:[
    "Every 2014 and 2024 SRD beast now has an encounter description. Their existing rules and edition-specific versions are unchanged."
  ]},
  { id:"2026-12-03-metallic-monsters", date:"2026-12-03", title:"Metallic dragons and underground creatures", go:"monsters", items:[
    "All metallic dragons and 14 other creatures have new descriptions in both editions. The revised metallic dragons also show their printed spell levels, shapechanging limits, and in-lair XP where applicable."
  ]},
  { id: "2026-12-03-monster-descriptions-pilot", date: "2026-12-03", title: "More detail for dragons, aboleths, and owlbears", go: "monsters", items: [
    "Open a stat block to read a creature description in either edition. Revised aboleths and older chromatic dragons now show their printed in-lair XP and legendary action budget. Five revised Monster Manual creatures, including the Beholder and Banshee, also have descriptions and remain marked Reference only."] },
  { id: "2026-12-01-party-back", date: "2026-12-01", title: "Party sheets are back for DMs", go: "roster", items: [
    "After the last update, DMs couldn't see their players' characters. Every sheet that was in a campaign before then is back in its party.",
    "Feature names and their descriptions on the sheet no longer squash into narrow columns."] },
  { id: "2026-12-02-spell-summaries-2024", date: "2026-12-02", title: "Better summaries for 2024 book spells", go: "spells", items: [
    "80 spells from the 2024 Player's Handbook, Heroes of Faerûn, Forge of the Artificer and Arcana Unleashed now explain what they do, with their damage, saves, areas and how they scale, in our own words. They're still marked Reference only, with the page for the exact wording."] },
  { id: "2026-12-02-compendium-labels", date: "2026-12-02", title: "Compendium marks reference-only entries", go: "compendium", items: [
    "Magic items and spells whose full rules aren't in the app (about 300 items and 80 spells, mostly from the 2024 books) now say \"Reference only\" in the Compendium list, as monsters already did, so you can tell them apart before opening them."] },
  { id: "2026-12-02-progression-text", date: "2026-12-02", title: "Class progressions fully described", go: "roster", items: [
    "In a class's level 1 to 20 progression, features such as Sneak Attack, Action Surge, Lay On Hands, Wild Shape and Mystic Arcanum showed only their names. Every row now says what the feature does, for both rule sets."] },
  { id: "2026-12-01-spell-summaries", date: "2026-12-01", title: "Every book spell has a summary", go: "spells", items: [
    "50 spells from other books, such as Toll the Dead, Ice Knife, the Summon spells and some from Tasha's and Xanathar's, showed only their book and page. Each now has a short summary of what it does, in our own words, with the page still listed for the full rules."] },
  { id: "2026-12-01-boss-preview", date: "2026-12-01", title: "Boss fights: preview the TV", go: "tracker", items: [
    "In a fight's Boss & lair panel, 👁 Preview TV shows the picture the player screen would get, and lists which clocks and map markers players can see. Hidden ones are only counted.",
    "When a monster's lair actions aren't in the free rules (dragons, liches and others), the Lair section says so and how to add your own, instead of sitting empty.",
    "In the fight window on laptops, the damage-type choice now fits inside each row. Its blank choice is now called Final (manual)."] },
  { id: "2026-12-03-legacy-party-restore", date: "2026-12-03", title: "Older party sheets restored", go: "tracker", items: [
    "Older sheets hidden by the party update return when the Forge can identify them safely. Sheets intentionally taken out of a party stay private.",
    "If an older sheet is still missing, its owner can use Add to campaign party on the sheet."
  ] },
  { id: "2026-12-01-gestalt", date: "2026-12-01", title: "Gestalt characters: two classes at once", go: "roster", items: [
    "A new house-rules option for the 2024 rules: a Gestalt character advances in two classes at once and stays one character level. Build one step by step and tick “Enable Gestalt Rules”.",
    "The Gestalt sheet shows both classes' features, spells and resources, keeps track of your turn, and levels both classes together.",
    "DMs choose on the Tracker's Sources tab whether the campaign allows Gestalt characters, which variants, whether new ones need approval, and which homebrew classes count. Encounter cards show the difficulty for a Gestalt party.",
    "Any character can now be saved as a file (⬇ Save as file) and imported again, and a 2024 character can be converted to Gestalt while the original is kept.",
    "The Compendium has the Gestalt rules under Other rules.",
    "With the DM's permission (Sources tab), a Gestalt track can take a new class when levelling, as in the rules' §16.1: Fighter 5 + Rogue 1 / Warlock 6.",
    "Encounter weights follow the Gestalt rules by character level: ×1.25 at levels 1–4, up to ×2 at 17–20.",
    "DMs can write rulings for interactions the rules leave to them (Sources tab → Gestalt rules → My rulings); players see them on their Gestalt sheets.",
    "Everyone signed in can build Gestalt characters. A character stays yours until you add it to the party; the campaign's Gestalt rules only apply to the party.",
    "Gestalt Warlocks have the Eldritch Invocations section (✧ Invocations) to choose their invocations, as other Warlocks do. Gestalt Fey Wanderer Rangers choose their Otherworldly Glamour skill, and level 18 Wizards their Spell Mastery spells, from the spellbook."
  ] },
  { id: "2026-12-02-gestalt-villains", date: "2026-12-02", title: "Gestalt villains and boss phases", go: "monsters", items: [
    "The monster builder has a Gestalt villain card: pick two classes and a level, tick abilities such as Sneak Attack, Rage or Spellcasting, and add them to the stat block with numbers worked out for your monster. Its own actions stay as they are.",
    "The recommended CR counts the damage those abilities add. Each class also offers a legendary and a lair action.",
    "Boss phases: give a monster phases that open in Run It as its hit points fall, or add a second phase for the other class at half hit points.",
    "⬇ Save as file and Open a monster file move one monster between devices or DMs."
  ] },
  { id: "2026-12-01-dwarf-item-attunement", date: "2026-12-01", title: "Dwarven item attunement", go: "roster", items: [
    "The legacy Dwarven Thrower now requires a Dwarf character to attune. The 2014 Talismans of Pure Good and Ultimate Evil check the recorded alignment. Saved attunement clears when the character no longer qualifies.",
    "The incomplete legacy Whelm summary remains available as a reference while its full rules are reviewed."] },
  { id: "2026-12-01-spellcaster-attunement-requirements", date: "2026-12-01", title: "Spellcaster item attunement", go: "roster", items: [
    "Items requiring a spellcaster now check for an available class spell or a resolved spell granted by a character trait or feature before attunement.",
    "Spellcasting supplied only by a magic item does not meet this requirement."] },
  { id: "2026-11-30-class-attunement-requirements", date: "2026-11-30", title: "Class requirements for item attunement", go: "roster", items: [
    "Published magic items with a class attunement requirement now check the character’s classes, including multiclass levels, before attunement. A saved attunement flag is cleared when the character no longer qualifies.",
    "Other requirements, such as spellcasting, ancestry, alignment and circumstances, still need table confirmation."] },
  { id: "2026-11-30-wildfire-encounter-teleport", date: "2026-11-30", title: "Wildfire Spirit teleport in encounters", go: "tracker", items: [
    "After confirming the owner’s Bonus Action command, a linked Wildfire Spirit can record Fiery Teleportation as its action and roll its Fire damage. The encounter tracks the spent action and supports Undo.",
    "Confirm willing travelers, destinations, affected creatures and Dexterity saves at the table. Avoid resolving the same teleport again from the character sheet."] },
  { id: "2026-11-30-legacy-beast-homunculus-evasion", date: "2026-11-30", title: "Legacy beast attacks and Homunculus Evasion", go: "tracker", items: [
    "Exact supported 2014 SRD beast companions track confirmed owner commands and individual attack attempts. Printed Multiattack sequences are still resolved manually.",
    "The active legacy Homunculus Servant applies Evasion to qualifying area Dexterity saves when not incapacitated. Damage types and target effects remain subject to the existing manual resolution rules."] },
  { id: "2026-11-30-class-companion-action-tracking", date: "2026-11-30", title: "Companion action and reaction tracking", go: "tracker", items: [
    "Supported class companions now track confirmed commands, attack attempts and reactions in the encounter. Steel Defender Repair uses the existing character-sheet resource counter and updates linked HP when healing itself.",
    "Owner action payment, targets, special effects and printed Beast Master Multiattack sequences remain manual. Avoid repeating the same action on the sheet."] },
  { id: "2026-11-30-srd-dragon-action-tracking", date: "2026-11-30", title: "Draconic Spirit action tracking", go: "tracker", items: [
    "For the revised SRD Summon Dragon, confirm the spirit's action and track each Rend attempt and Breath Weapon use during its turn. Critical damage and manually rolled attacks are supported. Combat undo restores the recorded budget; a new round renews it.",
    "Other summon summaries remain manual. Confirm targets, commands, attack modifiers, damage type and applicable effects at the table."] },
  {id:"2026-11-30-greater-handling-passage",date:"2026-11-30",title:"Greater Dragonmarks: Handling and Passage",go:"roster",items:["Greater Handling adds a mounted-hit reminder and tracks uses of Subdue Animal with a Wisdom-based save DC. Greater Passage shows the extra teleport option when you use the mark's free Misty Step. Targets, movement and reactions remain table-resolved."]},
  { id:"2026-11-30-open-subclass-spell-printings", date:"2026-11-30", title:"Supplemental subclass spell grant identity", go:"roster", items:[
    "Reviewed supplemental spell tables now bind granted spells to the catalog source and declared spell level, rather than substituting unrelated same-name spells.",
    "Unresolved spells remain non-playable references; spell unlocks and existing feature restrictions are preserved."] },
  { id: "2026-11-30-wow-dynamic-spell-printings", date: "2026-11-30", title: "Warcraft spell grant source identity", go: "roster", items: [
    "Death Knight, Demon Hunter and Evoker spell tracks now bind their existing spells to verified catalog sources and spell levels instead of picking unrelated same-name spells.",
    "Unindexed grants require review; existing incomplete spell rules remain non-playable."] },
  { id: "2026-11-30-wizard-book-printings", date: "2026-11-30", title: "Wizard spellbooks keep exact printings", go: "roster", items: ["Spellbook entries show the source. If an older entry could refer to more than one printing, the sheet asks you to review it before casting from the book."] },
  { id: "2026-11-30-import-spell-printings", date: "2026-11-30", title: "Imported spells remember their printing", go: "roster", items: ["When an imported spell matches a published printing, the character keeps that exact version even if another printing with the same name is added later."] },
  { id: "2026-11-30-import-spell-review-notes", date: "2026-11-30", title: "Unresolved spells stay in import notes", go: "roster", items: ["If a PDF or Companion App spell needs review, its name, the selected rules edition, and any imported level stay in the character’s notes."] },
  {id:"2026-11-30-greater-marks-first",date:"2026-11-30",title:"Greater Dragonmarks: Detection, Finding and Healing",go:"roster",items:["Three greater marks upgrade intuition dice and add source-specific casting benefits. Greater Healing tracks proficiency-scaled free Cure Wounds and healing dice minimums."]},
  { id:"2026-11-30-phase8-area-save-consistency",date:"2026-11-30",title:"Consistent area-effect saving throws",go:"tracker",items:["Area effects use the same supported saving throw modifiers and conditions as encounter reminders. If a target’s saving throw cannot be calculated, confirm the result before applying damage."] },
  { id:"2026-11-30-phase7-item-dialog-selectors",date:"2026-11-30",title:"Magic item selection and daily-use fixes",go:"roster",items:["Fixed item detail base-weapon selection and daily ability controls so the selected gear and individual ability uses can be recorded."] },
  { id: "2026-11-29-ally-saving-throws-defenses", date: "2026-11-29", title: "Summon and companion defenses", go: "tracker", items: [
    "Supported class companions and the SRD Draconic Spirit now use explicit saving throw and damage-defense profiles in the fight window. Recognized condition immunities prevent those conditions being added.",
    "Companion damage still updates the owner's sheet and uses guarded combat undo. Unknown or conditional defenses and incomplete spirit summaries remain manual."] },
  { id: "2026-11-29-spell-import-regression", date: "2026-11-29", title: "Spell grant and import safeguards", go: "roster", items: [
    "Legacy ritual feature lookup handles spell name capitalization without changing exact casting identity. Character readiness tolerates missing optional choice definitions.",
    "Name-only imports no longer automatically choose between conflicting same-edition spell printings or treat incomplete summaries as playable. Review ambiguous names before selecting a printing."] },
  { id: "2026-11-29-phase7-independent-daily-items", date: "2026-11-29", title: "Independent daily magic item abilities", go: "roster", items: [
    "Staff of Thunder and Lightning and Rod of Lordly Might track each property separately, with explicit dawn recovery in both editions.",
    "The staff's combined property spends only its own use; its trigger differs by edition. The rod's Paralyze save also retains its edition-specific ability. Effects and rod transformations remain table-resolved."] },
  { id: "2026-11-29-eligible-grant-choices", date: "2026-11-29", title: "Spell choice eligibility safeguards", go: "roster", items: [
    "Magic Initiate, Aberrant Dragonmark, selected feat spells and Pact of the Tome now resolve only eligible spell levels and lists. Ambiguous name-only choices no longer silently grant an unrelated spell.",
    "Eredar and revised Dragonmark fixed grants use source printing contracts. Legacy ritual books check eligible ritual printings and copying level limits; ambiguous copied spell levels need review."] },
  { id: "2026-11-29-phase7-rod-absorption", date: "2026-11-29", title: "Rod of Absorption energy tracking", go: "roster", items: [
    "Both editions track lifetime absorbed spell levels separately from available stored energy, with a permanent 50-level absorption limit.",
    "Spending energy respects the character's spell-slot level limit (maximum 5). Once lifetime capacity and stored energy are exhausted, the rod becomes nonmagical. Spell effects remain table-resolved."] },
  { id: "2026-11-29-companion-link-lifecycle", date: "2026-11-29", title: "Companion links and summon duration", go: "tracker", items: [
    "Undo and encounter reactivation now check for duplicate active class companion links. Ending an encounter closes its summon links without spending or restoring sheet resources.",
    "Initiative rerolls preserve remaining summon rounds; shared-turn companions appear next to their owner on the TV initiative strip without adding another turn."] },
  { id: "2026-11-29-phase7-staff-absorption-strike", date: "2026-11-29", title: "Spell absorption and Retributive Strike tracking", go: "roster", items: [
    "Both editions of Staff of the Magi track confirmed spell absorption, including destruction on exceeding 50 charges. Staff of Power and the Magi can record deliberate Retributive Strike.",
    "Destruction clears quantity, equipment and attunement; spell cancellation, damage, saving throws and planar travel remain DM-resolved."] },
  { id: "2026-11-29-fixed-track-spells", date: "2026-11-29", title: "More precise fixed spell grants", go: "roster", items: [
    "Fixed subclass, Circle of the Land, Artificer specialist, lineage and selected feat spell grants now retain indexed spell source and level where verified.",
    "Incomplete indexed spells remain subject to the existing rules-completeness gate. Choice-dependent and unresolved source bindings remain under review."] },
  { id: "2026-11-29-phase7-revised-powerful-staffs", date: "2026-11-29", title: "Revised powerful staff rules", go: "roster", items: [
    "The 2024 Staff of Power and Staff of the Magi have restored spell tables, multi-dice recharge, attunement requirements and final-charge recovery.",
    "Revised Retributive Strike descriptions retain their own damage multipliers; legacy Power Strike is not added to the 2024 Staff of Power. Explosion and absorption effects remain table-resolved."] },
  {id:"2026-11-29-aberrant-dragonmark",date:"2026-11-29",title:"Aberrant Dragonmark and Greater Aberrant Mark",go:"roster",items:["Aberrant magic now uses Constitution, Sorcerer spell choices and a short-rest cast. Fortitude, Surge and Greater Mark of Inspiration have contextual actions and tracked resources."]},
  { id: "2026-11-29-class-companion-encounters", date: "2026-11-29", title: "Link class companions to encounters", go: "roster", items: [
    "Link an existing class companion from its character sheet to a linked active encounter without spending another creation resource. HP changes use the character sheet's companion record.",
    "Companions retain their instance identity and owner-turn timing. Use the fight window for basic attack and damage rolls, and the character sheet for recovery and special actions."] },
  { id: "2026-11-29-fixed-core-grants", date: "2026-11-29", title: "Fixed spell grants use core printings", go: "roster", items: [
    "Fixed class spell grants, supported Warlock invocations and Genasi spells now bind the correct core spell printing and level instead of matching the first spell with that name.",
    "Pact of the Tome checks cantrip and first-level ritual selections separately. Other supplemental and choice-dependent grant paths remain under review."] },
  { id: "2026-11-29-grant-level-contracts", date: "2026-11-29", title: "Spell grant level safeguards", go: "roster", items: [
    "Verified subclass spell tracks, Mystic Arcanum, Arcane Mastery and Wizard mastery/signature spells now check the declared spell level. Ambiguous matches remain references instead of silently granting the wrong spell.",
    "Legacy Water Genasi Shape Water uses its indexed Xanathar’s cantrip printing. Other name-only grant paths still require source review."] },
  {id:"2026-11-29-six-standard-dragonmarks",date:"2026-11-29",title:"All twelve standard Dragonmarks addressed",go:"roster",items:["Making, Passage, Scribing, Sentinel, Shadow and Warding gain source-bound spell grants, intuition checks and expanded class lists. Passage adds Speed; Sentinel tracks protective reactions."]},
  { id: "2026-11-29-summon-stat-transfer", date: "2026-11-29", title: "Summon form stat transfer", go: "tracker", items: [
    "Choose the summon form after a supported cast to transfer its calculated AC, maximum HP, attack modifier and save DC into the encounter.",
    "Roll spell attacks and supported dragon damage from the fight window. Expired summons are excluded from encounter-linked map tokens. Resolve damage application and conditional effects manually."] },
  {id:"2026-11-29-additional-base-dragonmarks",date:"2026-11-29",title:"Four more revised Dragonmarks",go:"roster",items:["Finding, Handling, Healing and Hospitality add source-bound spell grants, expanded spell lists and intuition checks. Handling includes level-3 Monstrous Connections casting guidance."]},
  { id: "2026-11-29-encounter-summoned-allies", date: "2026-11-29", title: "Track summoned allies in encounters", go: "tracker", items: [
    "After supported summon spell casts, the DM can record the chosen form's AC and HP and add it to an active encounter linked to the caster without spending a second casting resource.",
    "Tracked summons follow their owner, are excluded from enemy XP and templates, and stop appearing when their recorded duration or concentration ends, they reach 0 HP, or the DM dismisses them. Resolve attacks and other stat-block mechanics manually."] },
  { id: "2026-11-29-derived-spell-printings", date: "2026-11-29", title: "Independent spell grant printings", go: "roster", items: [
    "Automatically granted published spells now retain the resolved source printing and keep different printings separate. Multiple grants for one printing retain independent source labels.",
    "Name-only grant lookup, imported spell identities and ambiguous source choices still require further review."] },
  {id:"2026-11-29-eberron-background-marks",date:"2026-11-29",title:"Eberron background choices and initial Dragonmarks",go:"roster",items:["Five revised Eberron backgrounds restore missing selectable tools and matching starting equipment. Mark of Storm and Mark of Detection gain ability choices, level-gated spells, free casts, expanded spell lists and matching check bonuses."]},
  { id: "2026-11-29-stable-beast-forms", date: "2026-11-29", title: "Persistent beast form selections", go: "roster", items: [
    "New Wild Shape and legacy Beast Master choices retain their exact source printing across catalog updates.",
    "Older companion IDs can be confirmed against the chosen printing without replacing the companion or resetting its hit points. Legacy Wild Shape IDs are flagged for manual confirmation."] },
  { id: "2026-11-29-source-aware-prepared-spells", date: "2026-11-29", title: "Source-aware spell selections", go: "roster", items: [
    "New published spell selections retain their exact source and printing through preparation and casting. Same-name spells can be removed independently.",
    "Older prepared entries with ambiguous or unavailable rules are preserved; select the correct source to restore casting. Spell-grant and import source identity improvements remain in development."] },
  { id: "2026-11-29-phase7-power-magi", date: "2026-11-29", title: "Legacy powerful staff charge tracking", go: "roster", items: [
    "Staff of Power and Staff of the Magi (2014) now track spell charges and their multi-die dawn recharge, including recovery on a final-charge roll of 20.",
    "Staff of Power retains a +2 quarterstaff on a final-charge roll of 1. Spell absorption, retributive strikes and contextual effects still require table resolution."] },
  { id: "2026-11-29-monster-companion-printings", date: "2026-11-29", title: "Exact creature printings and source safeguards", go: "monsters", items: [
    "Companion choices retain the exact source printing instead of switching to another creature with the same name.",
    "New Wild Shape choices and campaign enemy additions exclude incomplete references. Area-effect saving throws use the encounter creature's resolved printing. Existing saved data is retained."] },
  { id:"2026-11-29-legacy-background-features",date:"2026-11-29",title:"Legacy background features and Fate-Touched",go:"roster",items:["24 source-bound legacy background features now appear in character abilities, including contextual Wicked Awareness checks and Elemental Harmony tribe choices.","DM-approved Fate-Touched overlays add one long-rest Luck point without replacing the existing background."] },
  { id: "2026-11-29-spell-printing-references", date: "2026-11-29", title: "More precise spell sourcebook references", go: "roster", items: [
    "Four legacy spell name capitalization differences now resolve to their canonical SRD entries. Additional sourcebook printings have their own reference entries instead of borrowing rules from another book.",
    "Reference-only printings remain non-playable until their complete rules are reviewed."] },
  { id: "2026-11-29-monster-source-boundaries", date: "2026-11-29", title: "Monster source verification and XP", go: "monsters", items: [
    "Four source-verified SRD creatures without printed Actions now award zero XP. Encounter templates retain their specific XP value.",
    "Incomplete sourcebook monsters remain searchable as references, but new direct additions and random encounter generation exclude them until complete rules are approved. Existing saved encounters remain intact."] },
  { id: "2026-11-29-spell-reference-gates", date: "2026-11-29", title: "Spell reference and edition safeguards", go: "roster", items: [
    "Published spells with incomplete rules remain searchable but cannot be newly prepared or cast. Existing manual saved spell entries remain visible and removable.",
    "Spell lookup no longer substitutes rules from another edition when the selected edition is missing. Explicit SRD aliases and the existing homebrew approval workflow are preserved."] },
  { id: "2026-11-29-legacy-supplement-kits", date: "2026-11-29", title: "Legacy supplemental starting equipment", go: "roster", items: [
    "24 legacy backgrounds have structured kits, starting gold and equipment choices instead of comma-split prose.",
    "New characters claim their background kit once; existing and imported characters are not retroactively given items."] },
  { id: "2026-11-29-monster-boss-resources", date: "2026-11-29", title: "Monster resource tracking", go: "tracker", items: [
    "Boss configuration can seed explicit spell slots, daily uses, recharge powers and named legendary action costs from resolved monster stat blocks.",
    "Track recharge rolls and legendary action budgets in the fight window; mythic and regional text is retained when present in monster details. Review source-specific exceptions manually."] },
  { id: "2026-11-29-phase7-staff-depletion", date: "2026-11-29", title: "Staff depletion and daily abilities", go: "roster", items: [
    "Staff of Charming, Striking and the Woodlands track charges in both editions, including the separate daily enchantment protection and edition-specific Pass without Trace cost.",
    "When a staff loses its magic, the inventory retains the physical quarterstaff and recalculates attacks without its magical bonuses. Former item notes remain available."] },
  { id: "2026-11-29-supplemental-background-training", date: "2026-11-29", title: "Legacy supplemental background training", go: "roster", items: [
    "24 legacy book backgrounds now have explicit source-bound tool and language grants where listed in their existing rules.",
    "Fate-Touched is excluded from normal background selection because its source identifies it as a DM-awarded overlay. Existing character data remains intact."] },
  { id: "2026-11-29-epic-boon-followup", date: "2026-11-29", title: "Epic Boon resources and spell recall", go: "roster", items: [
    "Spell Recall checks expended slot levels 1–4; Fate and Recovery track their resource pools. Skill grants proficiency and an Expertise choice.",
    "Energy Resistance, Fortitude, Irresistible Offense and Night Spirit expose conditional controls and guidance. Target and lighting adjudication remains manual."] },
  { id: "2026-11-29-supplemental-ritual-books", date: "2026-11-29", title: "Ritual books and Barbarian rituals", go: "roster", items: [
    "Legacy Ritual Caster and Book of Ancient Secrets can record additional ritual spells after you confirm copying costs and time. Warlock book spells stay ritual-only unless independently learned.",
    "Totem Warrior and Wild Heart Barbarian ritual spells appear at their appropriate class levels."] },
  { id: "2026-11-29-phase7-revised-staff-tables", date: "2026-11-29", title: "Corrected revised staff spell tables", go: "roster", items: [
    "Revised Staff of Fire, Frost, Healing and Swarming Insects now show corrected spell lists, class attunement requirements and charge costs from the official SRD.",
    "Record charge use, dawn recovery and final-charge destruction in Item details. Spell effects remain table-resolved."] },
  { id: "2026-11-29-dynamic-monster-reference", date: "2026-11-29", title: "Summoned creature stat previews", go: "compendium", items: [
    "Twenty legacy summoned-creature and companion references now offer a scaling calculator for armor class, maximum HP and listed Hit Dice.",
    "Choose the applicable spell or class level and required form or modifier. These are reference calculations, not complete playable stat blocks."] },
  { id: "2026-11-29-fighting-styles-epic-boons", date: "2026-11-29", title: "Fighting styles and first epic boon controls", go: "roster", items: [
    "Great Weapon Fighting adjusts two-handed weapon dice, Unarmed Fighting adds its damage option, and defensive fighting styles expose reaction controls.",
    "Combat Prowess, Dimensional Travel, Speed and Truesight boons add contextual actions and usage tracking."] },
  { id: "2026-11-29-phase7-staff-rod-charges", date: "2026-11-29", title: "Staff and rod item resources", go: "roster", items: [
    "Staff of Withering, Rod of Alertness and Rod of Rulership support individual item uses and dawn recovery in both rules editions.",
    "Legacy Staff of Fire, Frost, Healing and Swarming Insects support spell charge costs, recovery and final-charge destruction. Effects are resolved at the table."] },
  { id: "2026-11-29-ritual-casting-eligibility", date: "2026-11-29", title: "Ritual casting follows your rules edition", go: "roster", items: [
    "2014 rituals require a qualifying casting feature; revised prepared ritual spells can be cast without a slot. Wizard spellbook rituals remain available without preparation.",
    "Quick Ritual requires a prepared spell, not an unprepared spellbook entry. Ritual-only grants keep their casting source."] },
  { id: "2026-11-29-monster-caster-edition", date: "2026-11-29", title: "Monster spells and supplemental stat blocks", go: "monsters", items: [
    "Opening a fight requests missing supplemental stat blocks. Spell suggestions and condition autofill use the caster's edition and allowed sourcebooks.",
    "Monster compendium results retain the source page when available; ambiguous printings require manual selection instead of silently substituting another record."] },
  { id: "2026-11-29-concentration-undo", date: "2026-11-29", title: "Undo concentration saves in encounters", go: "tracker", items: [
    "Undo a DM-recorded concentration save to restore the previous pending checks and linked spell effects. Undo is refused if the affected combat or character state has since changed."] },
  { id: "2026-11-29-training-spell-feats", date: "2026-11-29", title: "Armor training, weapon mastery and spell feat details", go: "roster", items: [
    "Medium Armor Master adjusts eligible armor AC, Martial Weapon Training grants proficiency, and Weapon Master has its own long-rest mastery choice.",
    "Telekinetic and Telepathic spell benefits and Quick Ritual timing appear in casting controls."] },
  { id: "2026-11-29-phase7-accessory-charges", date: "2026-11-29", title: "More magic item charge tracking", go: "roster", items: [
    "Eyes of Charming, Gem of Seeing, Helm of Teleportation, Mace of Terror, Pipes of Haunting, Ring of Animal Influence and Ring of the Ram now support individual charge tracking in both rules editions.",
    "Confirm current charges, record use and dawn recovery in Item details. Spell effects, targets and eligibility remain table-resolved."] },
  { id: "2026-11-29-monster-printing-encounters", date: "2026-11-29", title: "Encounter monster printing identity", go: "monsters", items: [
    "Saved published creatures retain their edition, source, name and page identity even when catalog rows move.",
    "Fight stat blocks no longer substitute a different book's creature when the saved printing is unavailable. Encounter templates retain explicit printing selections."] },
  { id: "2026-11-29-concentration-save-queue", date: "2026-11-29", title: "Separate concentration saves", go: "roster", items: [
    "Separate damage events keep their own concentration saves, including repeated DCs. Resolve them from your sheet or the encounter window without losing the next check.",
    "Failing a save or starting a new concentration effect clears outstanding checks."] },
  { id: "2026-11-29-monster-printing-membership", date: "2026-11-29", title: "Monster campaign membership by source", go: "monsters", items: [
    "The bestiary now distinguishes same-name creatures by their edition and source, so adding one printing no longer marks a different printing as already in your campaign."] },
  { id: "2026-11-29-concentration-dc-editions", date: "2026-11-29", title: "Concentration saves follow your rules edition", go: "roster", items: [
    "Damage-based concentration saves use a minimum DC of 10; the revised rules cap the DC at 30 while the 2014 rules do not impose a maximum."] },
  { id: "2026-11-29-contextual-general-feats", date: "2026-11-29", title: "Contextual combat and social feat controls", go: "roster", items: [
    "Poisoner tracks fictional doses, costs and weapon coatings. Actor and Skulker use contextual skill rolls; Mage Slayer confirms a failed mental save.",
    "Spell Sniper shows applicable spell range and cover benefits, and Mounted Combatant provides target-confirmed mounted combat guidance."] },
  { id: "2026-11-29-support-elemental-feats", date: "2026-11-29", title: "Rest support and elemental feat controls", go: "roster", items: [
    "Chef adds meal healing and temporary treat batches; Inspiring Leader tracks performances and non-stacking temporary HP.",
    "Revised Resilient filters out trained saves. Elemental Adept tracks distinct damage types and adjusts matching spell dice."] },
  { id: "2026-11-29-mobility-skill-feats", date: "2026-11-29", title: "Mobility, recovery and skill feat controls", go: "roster", items: [
    "Athlete grants a climb speed and Speedy explains Dash and opportunity attack benefits. Durable adds death-save advantage and bonus-action Hit Die recovery.",
    "Keen Mind, Observant and Skill Expert offer validated skill choices; feat-owned skills are removed on rebuild rather than becoming permanent base proficiencies."] },
  { id: "2026-11-29-general-typed-hit-feats", date: "2026-11-29", title: "Damage-type and movement feat controls", go: "roster", items: [
    "Piercer adds a confirmed base-die reroll and extra critical die; Charger offers additional damage or a push with a shared turn allowance.",
    "Crusher, Slasher and Grappler provide contextual actions and separate turn reset controls. Target effects remain table-confirmed."] },
  { id: "2026-11-29-general-armor-dual-ranged", date: "2026-11-29", title: "Armor, dual-wielding and ranged feat controls", go: "roster", items: [
    "Heavy Armor Master calculates qualifying damage before resistance. Dual Wielder and Crossbow Expert expose eligible extra attack rows.",
    "Sharpshooter and Crossbow Expert show contextual weapon benefits; War Caster adds reaction guidance and preserves normal spell costs."] },
  { id: "2026-11-29-general-combat-feats", date: "2026-11-29", title: "General combat feat controls", go: "roster", items: [
    "Revised Great Weapon Master has a confirmed Attack-action damage option and Hew attack. Polearm Master adds d4 Pole Strike and Reactive Strike.",
    "Sentinel, Defensive Duelist and Shield Master expose their contextual actions, with shield bash use tracked until the next confirmed turn."] },
  { id: "2026-11-29-repeatable-origin-ownership", date: "2026-11-29", title: "Independent repeatable origin feat choices", go: "roster", items: [
    "New revised Magic Initiate grants own their spell list, casting ability, spells and free casting use. Lists cannot be repeated.",
    "New revised Skilled grants have separate skill and tool selections. Existing Human and background choices remain intact."] },
  { id: "2026-11-29-combat-origin-feat-controls", date: "2026-11-29", title: "Lucky, Savage Attacker and Alert controls", go: "roster", items: [
    "Arm revised Lucky from Rolls or Abilities to spend a point on your next D20 Test. Record incoming attack disadvantage manually.",
    "Use Savage on a confirmed weapon hit to compare two weapon-dice totals; confirm a new turn to reset. Alert offers a reminder to exchange initiative after rolling."] },
  { id: "2026-11-29-phone-rolls-hp", date: "2026-11-29", title: "Phone HP controls stay tappable", go: "roster", items: [
    "When you scroll the character sheet, Rolls passes behind the HP controls."] },
  { id: "2026-11-29-crafter-musician-rest", date: "2026-11-29", title: "Crafter discounts and rest abilities", go: "roster", items: [
    "Revised Crafter pays 20% less for ordinary catalog gear. Choose a Fast Crafting tool and record one temporary item after a long rest.",
    "Musician's Encouraging Song becomes available after either rest, with a proficiency-based limit. Confirm eligible allies and record their Inspiration at the table."] },
  { id: "2026-11-29-healer-battle-medic", date: "2026-11-29", title: "Healer feat: healing dice and Battle Medic", go: "roster", items: [
    "Revised Healer rerolls ones on supported healing spell rolls. Supreme Healing still uses maximum dice.",
    "Use Battle Medic in Abilities to calculate healing or spend a Hit Die to heal yourself. Confirm kit charges and other recipients at the table."] },
  { id: "2026-11-29-origin-feat-readiness", date: "2026-11-29", title: "Origin feat choices and unarmed strikes", go: "roster", items: [
    "Tavern Brawler shows an unarmed attack even when you carry an equipped weapon. Its revised damage roll rerolls ones once, and the sheet explains the edition-specific follow-up.",
    "Crafter and Musician now flag missing tool or instrument selections in Character readiness."] },
  { id: "2026-11-29-phone-table-view", date: "2026-11-29", title: "A table view for phone character sheets", go: "roster", items: [
    "Keep HP, armor class, speed and conditions in view while moving between Play, Spells, Skills, Gear and More.",
    "Tap Switch to open your other characters or reach Forge and Import. Each sheet remembers its last tab."] },
  { id: "2026-11-29-forge-reload", date: "2026-11-29", title: "Reload when an update is ready", go: "roster", items: [
    "When a new Forge version is available, Reload waits for your current character and campaign saves before opening it."] },
  { id: "2026-11-29-equipped-custom-item-mechanics", date: "2026-11-29", title: "Equipped magic items on your character sheet", go: "roster", items: [
    "Custom items can provide a base Armor Class or an AC bonus. Their magic applies when equipped and attuned if required.",
    "Equip a magic staff to roll its quarterstaff attack. Open Magic Item Abilities on the sheet to see each equipped item’s rules."
  ] },
  { id: "2026-11-29-warforged-protection", date: "2026-11-29", title: "Warforged condition protections", go: "roster", items: [
    "Select the cause of Exhaustion or Unconsciousness on a revised Warforged sheet or in the full encounter condition form. Environmental exhaustion and magical sleep are blocked; other causes remain available.",
    "Integrated Protection explains the restriction on forced armor removal. The Warforged and Ranger Tireless traits are now separate."
  ] },
  { id: "2026-11-29-khoravar-versatility", date: "2026-11-29", title: "Khoravar cantrip and proficiency choices", go: "roster", items: [
    "Revised Khoravar start with Friends. After a long rest, replace it with an eligible Cleric, Druid or Wizard cantrip.",
    "Choose a skill or tool proficiency through Skill Versatility and replace it after a long rest; other proficiencies are retained."
  ] },
  { id: "2026-11-29-efota-shifter-lineages", date: "2026-11-29", title: "Revised Shifter lineage benefits", go: "roster", items: [
    "Beasthide adds a temporary HP die and armor bonus, Swiftstride increases speed, and Longtooth adds a bite attack while shifted. Wildhunt retains its Wisdom-check advantage.",
    "The timed benefits end when shifting ends. Resolve reaction triggers and nearby attacker restrictions at the table."
  ] },
  { id: "2026-11-29-efota-transform-rest", date: "2026-11-29", title: "Revised Eberron transformations and rests", go: "roster", items: [
    "Shifters can activate a timed form with proficiency-based uses and temporary HP. Changelings can change size and gain Charisma-check advantage while transformed.",
    "Kalashtar can choose a skill after a long rest, Khoravar can track Lethargy Resilience recovery, and revised Warforged display their six-hour Sentry’s Rest."
  ] },
  { id: "2026-11-29-encounter-player-sheets", date: "2026-11-29", title: "Player character sheets in Run Fight", go: "tracker", items: [
    "Select a hero in the turn order to see their HP, defenses, saves, attacks, spells and features.",
    "Open the full character sheet for more detail. Return to fight brings you back to the same turn and selected hero."
  ] },
  { id: "2026-11-29-revised-ebberon-defense", date: "2026-11-29", title: "Revised Eberron and supplemental defenses", go: "roster", items: [
    "Kalashtar receive their mental save advantages and level-based telepathy range. Revised Warforged receive Integrated Protection and poison defenses.",
    "Changeling, Shifter and Warforged skill choices and Warforged tool selection are available. Recorded supplemental damage resistances now appear on sheets."
  ] },
  { id: "2026-11-29-tome-heritage-actions", date: "2026-11-29", title: "Gearforged and Darakhul heritage actions", go: "roster", items: [
    "Gnome Chassis characters can select Mental Fortitude and use Quick Fix below half HP. Kobold Chassis characters have a bonus-action Help reminder.",
    "Dragonborn, Trollkin and Ravenfolk Darakhul have dedicated bite actions, resource tracking where applicable, and guidance for damage, healing and Dodge."
  ] },
  { id: "2026-11-29-tome-spells-reactions", date: "2026-11-29", title: "Tome of Heroes lineage spells and reactions", go: "roster", items: [
    "Far-Touched Derro, Purified Drow and Favored Mushroomfolk receive their innate spells as they level. Darakhul heritage reactions include poison bite, devious bite, temporary HP and necrotic rebuke.",
    "Malkin Catfolk can reroll natural ones on Dexterity checks and saves. Confirm triggering hits, target effects and durations at the table."
  ] },
  { id: "2026-11-29-tome-lineage-choices", date: "2026-11-29", title: "Tome of Heroes lineage choices", go: "roster", items: [
    "Satarre, Pantheran Catfolk and Purified Drow can select their lineage skill proficiencies; Boghaid Minotaurs can select an instrument.",
    "Additional lineage skills, resistances, conditional saves, Dwarf Heritage durability and Acid Cap reaction damage are reflected in character mechanics."
  ] },
  { id: "2026-11-29-tome-active-traits", date: "2026-11-29", title: "Tome of Heroes active species abilities", go: "roster", items: [
    "Minotaurs can record Charge damage and limited uses; Erina can roll Spines damage; Satarre can use Carrier of Rot.",
    "Minotaur lineages display carrying, swimming, terrain and cold-save rules. Confirm triggering events, target effects and durations at the table."
  ] },
  { id: "2026-11-29-campaign-party-assignment", date: "2026-11-29", title: "Choose who joins each campaign", go: "roster", items: [
    "Saved sheets stay in Characters. Open a sheet and choose Add to campaign party to include it in the Tracker and the hosted party tools.",
    "Players can add their own sheets. Removing a character from a party keeps their sheet saved. Players can add sheets from earlier campaigns again to confirm their place in the party.",
    "Use Add to campaign in the Monster Builder to make a custom monster available in that campaign's encounters."
  ] },
  { id: "2026-11-29-supplemental-species", date: "2026-11-29", title: "Supplemental species senses and traits", go: "roster", items: [
    "Recorded darkvision ranges now appear on character sheets and exports for supplemental catalog printings.",
    "Tome of Heroes species gain source-specific natural attacks, training, conditional saves, sunlight sensitivity, and movement reminders. Unverified portions of incomplete catalog descriptions remain open."
  ] },
  { id: "2026-11-29-species-movement", date: "2026-11-29", title: "Species movement and communication rules", go: "roster", items: [
    "Halfling sheets show their movement exception for larger creatures. Revised Air and Earth Genasi display their breathing and terrain rules with the original printing kept separate.",
    "Sea Elves have a dedicated Friend of the Sea communication action. Swimming speed alone no longer implies amphibious breathing."
  ] },
  {id:"2026-11-29-core-half-elf-trance",date:"2026-11-29",title:"Half-Elf skills and elven rest duration",go:"roster",items:[
    "New 2014 Half-Elves record both Skill Versatility proficiencies separately and can correct those choices on the sheet. Existing imported or older skills without recorded ownership remain untouched.",
    "Core Elves show a four-hour Trance long rest in either edition. Confirm in-game elapsed time and rest eligibility with your DM. Revised Halfling Nimbleness clarifies that you cannot stop in another creature's space."
  ]},

  {id:"2026-11-29-human-repeatable-origin",date:"2026-11-29",title:"Independent Human Origin feat choices",go:"roster",items:[
    "New revised Human starting Skilled and Magic Initiate choices are separate from background and other feat selections. Skilled grants selected skills or tools; Magic Initiate has its own spell list, ability and free cast.",
    "Choose a different spell list for each Magic Initiate grant. Existing earlier feat choices are preserved; review them rather than having the Forge guess their source.",
    "Revised Eberron Dragonmark feats appear in their own category, not in the Human Origin feat picker. Full revised mark mechanics still require source review."
  ]},

  { id:"2026-11-29-final-legacy-dragonmarks",date:"2026-11-29",title:"Detection, Handling, Making and Passage dragonmarks",go:"roster",items:[
    "Added the four remaining legacy Eberron marks, including their spell choices, check bonuses and a selectable +1 ability score when building with classic racial bonuses.",
    "Making grants a chosen artisan tool and its innate Magic Weapon cast does not require concentration. Detection uses Wisdom under the published errata. Handling's expanded targets require DM confirmation."
  ] },
  { id: "2026-11-29-legacy-mark-variants", date: "2026-11-29", title: "More legacy Eberron dragonmarked variants", go: "roster", items: [
    "Added Mark of Finding for Humans and Half-Orcs, Mark of Sentinel for Humans, and Mark of Storm for Half-Elves, with distinct starting traits, skill bonuses, spell grants and expanded spell lists.",
    "Sentinel's Vigilant Guardian records a reaction use and restores it on a long rest. Confirm the position exchange and damage transfer with the DM."
  ] },
  { id: "2026-11-29-core-situational-species", date: "2026-11-29", title: "Core species situational actions", go: "roster", items: [
    "Original Wood Elves, Lightfoot Halflings and revised Halflings can use the conditional species check picker to roll Stealth for their special hiding situations. The DM confirms eligibility and success.",
    "Original Forest Gnomes can record communication with Small or smaller beasts without spending a spell or resource. Dwarf toughness and halfling movement rules have clearer descriptions."
  ] },
  { id: "2026-11-29-legacy-mark-spell-lists", date: "2026-11-29", title: "Legacy dragonmark spell lists", go: "roster", items: [
    "The five existing 2014 Eberron dragonmarks expand their spellcasting class lists without automatically preparing the extra spells. The Wizard spellbook recognizes these choices.",
    "Mark of Warding innate spells waive material components; the spell description and normal slot casts retain their own rules."
  ] },
  { id: "2026-11-29-human-dragonmark-rules", date: "2026-11-29", title: "Human starting feats and dragonmark checks", go: "roster", items: [
    "Variant Humans and revised Humans can choose their species feat on the character sheet; the grant is separate from background and level-up feats. New Human builds record their extra skill selection.",
    "Five legacy Eberron dragonmarked lineages add their d4 to applicable skill rolls and expose tool-check actions. Core species descriptions explain additional spell and healing rules."
  ] },
  { id: "2026-11-29-origin-languages", date: "2026-11-29", title: "Choose and save your starting languages", go: "roster", items: [
    "2014 Humans, Half-Elves and High Elves can select their extra language in Proficiencies & Languages. Exotic choices require DM approval.",
    "2024 characters can select two standard languages, including Common Sign Language. Existing imported or manually recorded languages remain in a separate field and character text exports include languages."
  ] },
  { id: "2026-11-28-legacy-rock-gnome", date: "2026-11-28", title: "Original Rock Gnome lore and tinkering", go: "roster", items: [
    "2014 Rock Gnomes now have tinker's tool training, a specialized History roll and a tracker for up to three legacy clockwork devices.",
    "Record building, maintaining, using and removing devices, and advance their in-game 24-hour lifespans on the sheet. Confirm material costs with your DM; revised Rock Gnomes retain their separate rules."
  ] },
  { id: "2026-11-28-core-species-rules", date: "2026-11-28", title: "Core species rules and spell sources", go: "roster", items: [
    "Dwarf, Elf and Tiefling features explain differences between the two rules editions, including conditional saves and free spell casts.",
    "Revised Tiefling Thaumaturgy and Aasimar Light identify the feature that grants them."
  ] },
  { id: "2026-11-28-legacy-genasi-sword-coast", date: "2026-11-28", title: "Original Genasi, Sword Coast traits, and senses on character sheets", go: "roster", items: [
    "Choose Genasi (Elemental Evil) for the original four lineages. Their Constitution-based spells and free casts follow that printing, including Shape Water for Water Genasi.",
    "Duergar can track direct sunlight for attacks and innate spells. Deep Gnomes can roll Stealth to hide in rocky terrain, and Ghostwise Halflings see Silent Speech on their sheet.",
    "The sheet now shows darkvision range. Search the Compendium for a lineage to find its sourcebook and level progression."
  ] },
  { id: "2026-11-29-prep-breakdown", date: "2026-11-29", title: "See where your prepared spells come from", go: "roster", items: [
    "A character with more than one spellcasting class, or with spells from a species, subclass or feat, now sees a line for each: for example Wizard 6 / 11, Warlock 1 / 4, Species · Tiefling 4 / 4, and the total under them.",
    "A spell you chose counts for the class whose list has it; one on both lists counts for the class with room left. Spells no class list has are shown on their own line."
  ] },
  { id: "2026-11-29-sheet-reorder", date: "2026-11-29", title: "Arrange your character sheet", go: "roster", items: [
    "Move the sheet's boxes (Skills, Attacks, Spells, Inventory, Features and the rest) with the ↑ ↓ arrows in each box's title, or drag them by the ⠿ grip on a laptop. Your order is your own: it applies to every sheet you open in this browser, and Reset box order puts it back.",
    "Move entries inside the Attacks, Abilities, Features & Traits and Prepared spells lists the same way (‹ › for spells, within their level). That order is saved with the character, so the player and the DM see it the same."
  ] },
  { id: "2026-11-29-sheet-requests", date: "2026-11-29", title: "Eldritch Invocations get their own section, and inventory can be reordered", go: "roster", items: [
    "Warlocks have an Eldritch Invocations section on their sheet: pick invocations there, see what each chosen one does, and see which ones you can't take yet and why (a warlock level, a pact or a cantrip).",
    "Four missing invocations are added: Book of Ancient Secrets, Voice of the Chain Master and Minions of Chaos (2014 rules), and Lessons of the First Ones (2024 rules).",
    "Inventory items can be moved up and down with the ↑ and ↓ arrows on each row. On phones, each inventory box now shows its right label (Qty, Item, Notes, Equip, Attuned)."
  ] },
  { id: "2026-11-28-elf-genasi-traits", date: "2026-11-28", title: "More playable Elf and Genasi traits", go: "roster", items: [
    "Tome of Foes Eladrin can choose a season and track Fey Step. A Shadar-kai’s teleport resistance ends automatically on their next turn in a linked encounter.",
    "Sea Elves now show their swimming speed, Aquan, and weapon proficiencies on the sheet.",
    "Monsters of the Multiverse Genasi track free casts separately from spell slots and see which free casts waive material components."
  ] },
  { id: "2026-11-29-live-pulse", date: "2026-11-29", title: "Faster live updates, and a lighter load on the server", items: [
    "Changes from other people in your campaign (character sheets, chat, homebrew, the Journal and the turn order) now show up within a few seconds, without refreshing and without extra pop-ups.",
    "Fixed: changes to a character whose sheet was open on someone's screen could be held back for a long time, sometimes with a “someone else changed this sheet” question. They now come through within seconds.",
    "Behind the scenes the Forge now checks a tiny change counter instead of asking for everything over and over, and several Forge tabs in one browser share one check.",
    "If nobody touches the page for 10 minutes it stops checking, and catches up the moment you come back. Players' turn order keeps updating during a fight."
  ] },
  { id: "2026-11-27-pdf-feats-items", date: "2026-11-27", title: "PDF imports bring in feats and magic items", go: "roster", items: [
    "Importing a PDF character sheet now reads the feats written in Features and Traits (one per line, like “Alert” or “Feat: War Caster”), from the rulebooks and the extra books, and adds them to the sheet.",
    "Magic items in the equipment box, like a Bag of Holding or a Wand of Magic Missiles, come in as the real item with its rules, including the extra books' items.",
    "Imported feats now stay on the sheet when the character levels up."
  ] },
  { id: "2026-11-26-hb-requests", date: "2026-11-26", title: "Players can make homebrew, with the DM's approval", go: "homebrew", items: [
    "Players now have the Homebrew tab. They can make classes, subclasses, backgrounds, feats, species and spells, or open one of the campaign's entries and suggest a change.",
    "Whatever a player makes is sent to the DM and waits under “Waiting for your DM”. Nobody can pick it, not even the player, until the DM approves it. Players can change or withdraw it while it waits.",
    "DMs get a banner when a player sends something (Later or Open Homebrew), and a number on the Homebrew link in the side menu until it's dealt with. What players sent is at the top of the Homebrew tab, with ✓ Approve and ✕ Don't approve. The server checks this too, so only the DM can add to the campaign's homebrew."
  ] },
  { id: "2026-11-26-subclass-summaries", date: "2026-11-26", title: "Book subclasses say what they do", go: "compendium", items: [
    "Subclasses from the Player's Handbook and other books that showed only their feature names in the Compendium now have a short level-by-level summary, like Way of Shadow, the School of Evocation or the Battle Master.",
    "Subclasses the Forge already lets you play (Gloom Stalker, Oath of Glory and the rest) still open their full progression."
  ] },
  { id: "2026-11-26-all-magic-items", date: "2026-11-26", title: "Every book magic item says what it does", go: "compendium", items: [
    "All the Compendium's magic items from the other books now say what they do too: Tasha's, Xanathar's, Eberron, Ravnica, the giants and dragons books, Theros, Strixhaven and more, 306 in all.",
    "Some newer items get only a general description for now, pointing you to the book's page for the exact numbers."
  ] },
  { id: "2026-11-26-dmg-items", date: "2026-11-26", title: "Dungeon Master's Guide items say what they do", go: "compendium", items: [
    "The Compendium's magic items from the Dungeon Master's Guide used to show only their rarity and type. Now 358 of them show their full rules, from the free rules the Forge already has (some under another name there, like Iron Bands of Binding for Iron Bands of Bilarro).",
    "The other 65, which are only in the book (Driftglobe, the Swords of Answering, the Hand of Vecna and more), have a short summary."
  ] },
  { id: "2026-11-26-book-summaries", date: "2026-11-26", title: "Book references now say what they do", go: "compendium", items: [
    "Every entry from the other books that used to show only its book and page in the Compendium now has a short summary: 83 feats, 163 class options (fighting styles, Battle Master maneuvers, Metamagic, warlock invocations and pacts, Four Elements disciplines, Arcane Shots, Rune Knight runes, artificer infusions), 6 species, 5 background variants and 12 monsters.",
    "Everyday gear from those books (silvered and adamantine weapons, spiked armor and the like) now says Rarity: none instead of unknown, and the Silver Sword says legendary.",
    "They're summaries, not the books' text, so check the page for the full rules."
  ] },
  { id: "2026-11-26-import-names", date: "2026-11-26", title: "Imports understand more names, weapons and extra AC", go: "roster", items: [
    "Gear written differently from the Forge's names is now recognised: light crossbow, bolts (20), belt pouch, holy symbol, small typos, and magic or named versions like Shield +1 or Morningstar Of Bleeding, which keep their own name and bonus.",
    "Fifth Edition Character Sheet files bring in their weapon list, and their misc AC bonus goes into a new Other AC bonus box under Armor class on the sheet (you can change it there too).",
    "Imported arrows and bolts now weigh the right amount, and Tempest and War clerics and Valor bards are proficient with martial weapons."
  ] },
  { id: "2026-11-26-fecs-amp", date: "2026-11-26", title: "Fifth Edition Character Sheet files import again", go: "roster", items: [
    "Characters from the Fifth Edition Character Sheet app now import even when their notes or gear have an & in them (like \"Salt & pepper\"). The app saves those in a way that stopped the import before.",
    "Armour written without the word Armor (\"Half Plate\", \"Studded Leather\") is now recognised and worn, so the character's AC comes out right."
  ] },
  { id: "2026-11-25-locmap-preview", date: "2026-11-25", title: "Check a location's map before opening it", go: "generate", items: [
    "On an adventure, a location's Generate map now opens a preview: the map with its rooms and fights. Press 🎲 Another map for a different layout, 💾 Save to campaign to keep it in a campaign (it then shows on the Dungeon Map's Your maps), or Open in Dungeon Map to use that exact map."
  ] },
  { id: "2026-11-25-bulk-types", date: "2026-11-25", title: "Bulk import says which files it takes", go: "homebrew", items: [
    "The Homebrew tab's Bulk import buttons now say they take CSV or JSON files (.csv, .json, or a .txt holding either), with a line on what each one is."
  ] },
  { id: "2026-11-25-handout-form", date: "2026-11-25", title: "A tidier Journal handouts form", go: "tracker", items: [
    "The Campaign Tracker's Handouts form now looks like the rest of the Forge, with labelled fields, an Upload a picture button that shows the file's name, and a note that handouts start hidden."
  ] },
  { id: "2026-11-25-map-run-fight", date: "2026-11-25", title: "Run this fight opens the fight", go: "map", items: [
    "On the Dungeon Map, a room's Run this fight now rolls the monsters' initiative and opens the fight window right over the map, with the monsters and your party. Close goes back to the map.",
    "With the TV on, that fight's turn order replaces any other fight on the TV, and the room is revealed.",
    "Pressing it again for the same room reopens that fight instead of adding a copy."
  ] },
  { id: "2026-11-25-tv-conditions", date: "2026-11-25", title: "Conditions on the TV, and TV buttons that reset", items: [
    "The turn order on the TV now shows each creature's conditions, like Goblin 1 · Prone.",
    "When the TV window is closed, every Show on TV button (fights, NPC pictures, Lore, the World map) goes back to Show on TV instead of staying on Off TV."
  ] },
  { id: "2026-11-25-fight-window", date: "2026-11-25", title: "Run a fight in its own window, with conditions and save reminders", go: "tracker", items: [
    "In the Campaign Tracker's Encounters, press ▶ Run fight. Everyone is in initiative order, with HP, AC, conditions and concentration, and the current creature's stat block in the middle.",
    "Add a condition to anyone from the + Condition list, foes and heroes alike. A hero's condition goes onto their character sheet too.",
    "Add a condition with how it ends and its save. Pick who cast it and the spell, and the Forge fills in the save, the DC from the caster, the condition and concentration (Hold Person: WIS save at the end of each turn).",
    "Next turn reminds you of each save, waiting for Saved or Failed. Damage to a concentrating foe asks for its concentration save, and when concentration ends, the spell's conditions go too."
  ] },
  { id: "2026-11-25-tv-reopen", date: "2026-11-25", title: "Show on TV opens the TV window again", items: [
    "If you closed the TV window, Show on TV (turn order, NPC pictures, Lore, the World map) and Host for players now open it again, instead of doing nothing."
  ] },
  { id: "2026-11-25-map-layout", date: "2026-11-25", title: "A calmer Dungeon Map", go: "map", items: [
    "The Dungeon Map tab now opens on Your maps: picture cards of every map saved to a campaign or a World place, each with Edit and Run.",
    "Build is just for making maps: generate, draw or import, with the Room key below.",
    "Run (▶ Run for players) puts the map full screen, with the TV and fog tools, tokens and handouts in tabs beside it and the Room key underneath. ✕ Done or Esc goes back."
  ] },
  { id: "2026-11-25-recommended-cr", date: "2026-11-25", title: "A recommended CR for your own monsters", go: "monsters", items: [
    "Build a monster now shows a recommended challenge rating as you go, from its defense (hit points and AC) and offense (damage per round and attack bonus).",
    "Features count: legendary actions add their damage, Legendary Resistance and regeneration add staying power, resistances, Magic Resistance and many saving throws make it harder to beat. Open Why to see each step, and press Use CR to take it.",
    "Damage is read from attacks written like \"Hit: 13 (2d8 + 4)\"; spells aren't counted."
  ] },
  { id: "2026-11-25-builder-picks", date: "2026-11-25", title: "Pick senses, languages and defences from lists", go: "monsters", items: [
    "In Villains & Monsters → Build a monster, each sense now has a list of distances (10 to 300 ft.).",
    "Languages, damage resistances, immunities, vulnerabilities and condition immunities each have a + Add list beside them: pick one and it's added. You can still type your own wording in the box."
  ] },
  { id: "2026-11-24-parchment-font", date: "2026-11-24", title: "A new look for the parchment pages", items: [
    "Generated adventures and chapter briefs, NPC cards, forged monsters and the monster builder's preview now use Metamorphous, an old-manuscript lettering.",
    "Spells, items, the Monster Manual and character sheets keep their easy-reading book font."
  ] },
  { id: "2026-11-24-side-menu", date: "2026-11-24", title: "The tabs moved to a menu on the left, with search", items: [
    "Every tab is now in a menu down the left side, in groups: Prep, Characters, Rules, Players and Forge.",
    "Campaign Tracker, Villains & Monsters, Items and World have a ▸ arrow that shows their sections, so you can jump straight to Loot, Lore or the Monster Manual.",
    "The search box at the top finds everything: type \"fireball\" to see the characters who have it, campaign notes that mention it, and the spell and items in the rules. Click a result to go straight to it.",
    "A spell or item that's in both rulebooks shows once, with buttons for the other edition. After you open a result, a note says where you landed.",
    "Press « to fold the menu down to icons; it stays that way next time, and 🔍 opens it again ready to search. On a phone, the More button opens the same menu."
  ] },
  { id: "2026-11-24-map-editor", date: "2026-11-24", title: "Draw your own maps", go: "map", items: [
    "Dungeon Map → ✏️ Edit map lets you change any generated dungeon, and ➕ New blank map starts one from scratch.",
    "Draw rooms, round rooms and any shape, paint corridors, and erase. Walls follow the shape, curves included.",
    "Add doors (normal, secret, locked or bars), stairs, room numbers with Room Key entries, text labels (tick DM only to keep one off the TV), furniture, and your own pictures.",
    "Select anything to move, turn, resize or delete it, with Undo and Redo (Ctrl+Z and Ctrl+Y).",
    "🎨 Style changes the walls' colour, thickness and roughness, the floor colour, the grid and the hatching, in any of the six looks.",
    "Fog, tokens and the TV work on drawn maps too. Save them to a campaign or a World place to keep them; your last drawing also comes back after a refresh."
  ] },
  { id: "2026-11-24-map-art", date: "2026-11-24", title: "New map art: hand-drawn dungeons and richer region maps", go: "map", items: [
    "Dungeon Map → Style has three new looks: Inked sketch (black ink on white paper), Old atlas (stained paper, red room numbers and a compass rose) and Stone and torchlight (dark stone lit by torches, made for the TV).",
    "Region and world maps are painted more richly, with ripples off the coast, hills and a ruled frame. Pick a Climate: desert, jungle, frozen north or swamp.",
    "New land shapes: Archipelago, Peninsula, Volcano island and Twin lands. New maps also get lakes inland.",
    "Roads join the towns on a map, and regions inside it get borders. The TV only shows the roads and borders of places the players have found.",
    "The World builder's Region can now add towns and villages (A few or Many) and split the land into two to four kingdoms, all pinned on its map.",
    "Maps you already have keep their land and pins."
  ] },
  { id: "2026-11-24-chat", date: "2026-11-24", title: "Chat with your DM and your party", go: "whispers", items: [
    "Whispers are now a chat. Players can reply to their DM, and the DM sees each player's conversation on the Party tab with a count of new messages.",
    "Players also have a Party chat to talk among themselves. The DM can't see it."
  ] },
  { id: "2026-11-24-phone-table", date: "2026-11-24", title: "Easier at the table on a phone", go: "tracker", items: [
    "DMs: while a fight is under way, a bar above the bottom buttons shows the round, whose turn it is and who's next, with a big Next turn button. The Encounter button jumps straight to the fight.",
    "The open campaign and the open character now come first on phones; their lists fold below or into one tap. The Tracker's sections are one row you swipe sideways.",
    "Buttons and boxes are bigger on touch screens. In a fight, Next turn is the gold button, and Next Session and Save as template sit under More.",
    "On laptops the header is one row shorter, and keyboard users can press Tab once for Skip to content."
  ] },
  { id: "2026-11-24-group-initiative", date: "2026-11-24", title: "Group initiative and numbered tokens", go: "tracker", items: [
    "Tick Group by monster beside Roll enemy initiative and each kind of monster rolls once, so all the goblins act together.",
    "Rolling initiative again in the middle of a fight now asks first, since it starts the fight again at round 1.",
    "On the Dungeon Map, adding a token with a name that's already there numbers them: Goblin 1, Goblin 2, Goblin 3."
  ] },
  { id: "2026-11-24-qa-pass-3", date: "2026-11-24", title: "Fairer fights and multiclass fixes", go: "tracker", items: [
    "Roll enemy initiative now adds each monster's own initiative bonus, for every monster, not just a few.",
    "Multiclass druids and rangers get Companions & Wild Shape, and Circle of the Moon druids see their higher beast limit there too.",
    "Multiclass characters can take feats at their total character level (a Fighter 2 / Wizard 6 is level 8).",
    "Wild Shape reads the attacks of the last few beasts that had none. The monster builder no longer saves hit points of 0 or less.",
    "Shop prices under 1 gp show exact silver and copper (8 sp 5 cp, not 9 sp). On phones, the Tracker's fight boxes are labelled and long campaign names fit."
  ] },
  { id: "2026-11-24-monster-fixes", date: "2026-11-24", title: "Monsters that can fight back", go: "monsters", items: [
    "About 400 Tome of Beasts 3 monsters now have their attacks and Multiattack. Before, their stat blocks only showed traits.",
    "Black Flag monsters' resistance and immunity lines now only list damage. Conditions are labelled or moved to Condition Immunities, and a trait like Fey Resilience says \"see Fey Resilience\".",
    "Druids: Wild Shape forms from the extra books now have their attacks, and the full list of forms shows without opening the Monster Manual first.",
    "Multiclassing into Barbarian or Monk now gives you Unarmored Defense in your Armor Class."
  ] },
  { id: "2026-11-23-browser-qa", date: "2026-11-23", title: "Small fixes all round", go: "tracker", items: [
    "DMs: the campaign you start is in your Campaign Tracker straight away, so you can save NPCs, loot and treasure to it before any player joins.",
    "Shop descriptions and random encounters read properly. A lone monster no longer has “one keeping watch”.",
    "Refreshing the page keeps the character you had open on the Characters tab.",
    "The Compendium tab has its own icon.",
    "On phones, the Forge form fits the screen, and the bottom bar no longer splits “Compendium” in two."
  ] },
  { id: "2026-11-23-reference-spell-text", date: "2026-11-23", title: "Rules for the book spells", go: "spells", items: [
    "Silvery Barbs and the 96 other spells from other D&D books now show a short summary of what they do, their damage and how they scale, with the book and page underneath."
  ] },
  { id: "2026-11-23-reference-spells", date: "2026-11-23", title: "More spells, and Oathbreaker abilities", go: "spells", items: [
    "Spells from other D&D books, like Silvery Barbs, are now in the 2014 spell list with their level, casting time, range, components, duration and the book page to look them up. Imported characters keep them.",
    "Oathbreaker paladins see Aura of Hate, Control Undead and Dreadful Aspect in their Abilities list, with their save DCs. The Channel Divinity options use the Channel Divinity counter."
  ] },
  { id: "2026-11-23-change-subclass", date: "2026-11-23", title: "Change a character's subclass", go: "roster", items: [
    "A Change button now sits next to the subclass on every character sheet. Pick a different subclass, such as the book's Oathbreaker instead of an old homebrew copy, and the sheet swaps in its features while keeping the level, scores and choices."
  ] },
  { id: "2026-11-23-qa-fixes", date: "2026-11-23", title: "Monster and import fixes", go: "monsters", items: [
    "Horses, mules, camels, the elephant and other 2014 animals no longer show a long list of +0 saves and skills.",
    "The 2014 Donkey now has its hit dice and an attack, and the Drow and Deep Gnome have their proper challenge rating and traits.",
    "Wild Shape into a bat, cat, rat or other tiny beast now gives you its 1-damage attack.",
    "Character import lists misspelled spells it fixed, and keeps a file's Unearthed Arcana subclass even when the class name is misspelled.",
    "Cure Wounds, Shatter, Thunderwave and a few other spells now show their higher-level text on its own line, like every other spell.",
    "On phones, the Forge's full name fits in the header again."
  ] },
  { id: "2026-11-23-book-pages", date: "2026-11-23", title: "Rulebook parchment and a book typeface", go: "generate", items: [
    "Generated adventures, NPC cards and forged monsters now sit on yellowed, mottled parchment with steel-blue headings, like a D&D book at the table.",
    "Spells, items, the Monster Manual, character sheets and the Journal use the same classic book typeface."
  ] },
  { id: "2026-11-23-import-spelling", date: "2026-11-23", title: "Character import fixes spelling and finds subclasses", go: "roster", items: [
    "Importing a character now copes with spelling mistakes in class, subclass, species, background and feat names (\"Paladn\" becomes Paladin). The import summary shows what the file said.",
    "Subclasses like Oathbreaker now apply their features when imported, including with the 2024 rules, and a short name like \"Devotion\" finds Oath of Devotion.",
    "When the Forge has its own version of a class or subclass, it's used instead of a homebrew copy an earlier import made. Homebrew you wrote yourself still comes first."
  ] },
  { id: "2026-11-22-session-workflows", date: "2026-11-22", title: "Prepare your character and next session", go: "tracker", items: [
    "Character sheets show missing spell, subclass, and fighting style choices and flag differences from imported files.",
    "Queue campaign entries and Compendium references in Next Session, then put them in the order you plan to use them.",
    "Combat history records turn, initiative, condition, and hit point changes. Undo the last recorded change from the encounter."
  ] },
  { id: "2026-11-21-feats-and-parchment", date: "2026-11-21", title: "Feat spells and parchment previews", go: "roster", items: [
    "Feat benefits now appear under Abilities. Supported feat spells appear under Spells with their source and tracked free casts.",
    "Adventure and monster previews use classic handbook-style parchment, with weathered edges and blue ink headings."
  ] },
  { id: "2026-11-21-browse-compendium", date: "2026-11-21", title: "Browse the Compendium", go: "compendium", items: [
    "Open the Compendium to see entries right away. Use Edition, Type, or the page buttons to browse.",
    "Type part of a name or source to narrow the list. Clear the search to browse again."
  ] },
  { id: "2026-11-21-matching-search-fields", date: "2026-11-21", title: "Matching search fields", go: "compendium", items: [
    "Search boxes across the Forge use the same dark style, including popups and fields filled by the browser."
  ] },
  { id: "2026-11-21-granted-spell-sources", date: "2026-11-21", title: "See what grants your spells", go: "roster", items: [
    "The character sheet labels always-prepared spells and granted cantrips with their class, subclass, or species.",
    "Granted spells stay prepared and leave room for your own spell choices. An innate spell shows its free-use option when you open it.",
    "Removing untrained armor clears its spellcasting warning and disadvantage markers immediately."
  ] },
  { id: "2026-11-21-forge-focus", date: "2026-11-21", title: "Make room for character creation", go: "roster", items: [
    "Opening Forge a new character folds away Your characters and brings the creation form forward. Expand Your characters any time to switch back to a sheet."
  ] },
  { id: "2026-11-21-builder-next", date: "2026-11-21", title: "Keep building from the details panel", go: "roster", items: [
    "Search fields use the same style across the Forge. Tap Next in a race, lineage, class, or background panel to continue building your character.",
    "Preview a subclass during level-up and tap Next to use it."
  ] },
  { id: "2026-11-21-phone-session", date: "2026-11-21", title: "Play from your phone", go: "roster", items: [
    "Use the bottom navigation to reach the tools you use during a session. Open More for the complete menu.",
    "Adjust current HP and roll initiative or an attack from the top of your character sheet. Builder details open full screen on phones."
  ] },
  { id: "2026-11-21-tasha-xanathar-subclasses", date: "2026-11-21", title: "Build with Tasha’s and Xanathar’s subclasses", go: "roster", items: [
    "Use the 2014 builder to select Artificer or browse subclasses from both books. The level-by-level view now describes their features.",
    "Save choices such as an Armorer model, Rune Knight runes, and a Genie patron in Features & Traits."] },
  { id: "2026-11-20-2014-book-catalogs", date: "2026-11-20", title: "Search more 2014 sourcebooks", go: "compendium", items: [
    "Search by book or entry name to see source pages, spell parameters, monster statistics, and character options.",
    "Book references point to the full rules. Mind Sliver, Absorb Elements, and Zephyr Strike are also available in the 2014 spell catalog."] },
  { id: "2026-11-20-expansion-subclass-references", date: "2026-11-20", title: "More 2014 subclass references", go: "roster", items: [
    "Explore 20 more 2014 subclass options in the character builder and Compendium, including Drakewarden, College of Spirits, and Path of the Giant. The progression view shows feature names, levels, and where to read the rules."] },
  { id: "2026-11-20-campaign-sources-handouts", date: "2026-11-20", title: "Choose campaign sourcebooks and reveal handouts", go: "tracker", items: [
    "Use Sourcebooks in Campaign Tracker to set an edition and choose which books and homebrew your table uses.",
    "Save clues, portraits, and fog-safe map snapshots in Handouts. Reveal them when your players are ready to see them in the Journal."
  ] },
  { id: "2026-11-20-compendium-and-campaign-tools", date: "2026-11-20", title: "Search rules and reuse campaign prep", go: "compendium", items: [
    "Search character options, spells, items, and monsters in the Compendium. Filter by rules edition and open the details from your results.",
    "Save an encounter as a template to reuse its lineup, initiative setup, and linked map. Each new fight starts with full enemy HP.",
    "Campaign exports now include uploaded maps and NPC portraits available on this device."
  ] },
  { id: "2026-11-20-session-dashboard", date: "2026-11-20", title: "Open everything you need for tonight’s session", go: "tracker", items: [
    "Open Session in Campaign Tracker to resume a fight, read the latest recap, or pin a map, NPC, and lore entry for quick access.",
    "Renaming an inventory item that no longer requires attunement now updates the character sheet’s attunement count."] },
  { id: "2026-11-20-character-references", date: "2026-11-20", title: "Plan your next levels and inspect your gear", go: "roster", items: [
    "Choosing a class, species, or background opens its details right away. See level 1–20 progression, compare subclasses from books and homebrew, or review lineage choices and background benefits.",
    "Open Item details from your inventory to see weapon dice, attunement, and magic effects. Equipped magic item effects appear under Features & Traits."] },
  { id: "2026-11-20-bulk-import", date: "2026-11-20", title: "Bulk import for DMs", go: "homebrew", items: [
    "Homebrew → 📥 Bulk import from a file adds many spells, feats, species, backgrounds, subclasses, magic items or monsters at once, for example from books you own.",
    "Download a template for each kind, fill it in with Excel or Google Sheets, save it as CSV and choose it. Before anything is added you see what's new, what the Forge already has, and any problems.",
    "Spells, feats, species, backgrounds and subclasses become your homebrew, so your players can pick them. Magic items go to Items → Custom and monsters (paste the whole stat block) to My monsters."] },
  { id: "2026-11-20-book-options", date: "2026-11-20", title: "New species, subclasses, feats and backgrounds", go: "roster", items: [
    "Characters can now choose from 11 more species (with their subraces) from Kobold Press's Tome of Heroes: Alseid, Catfolk, Darakhul, Derro, Drow, Erina, Gearforged, Minotaur, Mushroomfolk, Satarre and Shade.",
    "97 more subclasses for the usual classes, from Tome of Heroes, the Tal'Dorei Campaign Setting and Open5e, like the Ancient Dragons patron, Circle of Bees and the Way of the Tipsy Monkey. Their features arrive at the right levels with their full text.",
    "14 more feats and 25 more backgrounds. Each shows the book it comes from.",
    "Random characters still use only the official rules, so characters you already have level up exactly as before."] },
  { id: "2026-11-20-extra-books", date: "2026-11-20", title: "About 3,700 more monsters, spells and magic items", go: "monsters", items: [
    "The Monster Manual has about 1,700 more monsters from Kobold Press's open-licensed books: Tome of Beasts 1, 2 and 3, Creature Codex and Black Flag.",
    "Spells has about 900 more, from Deep Magic, Tome of Heroes and other Kobold Press books, plus Spells That Don't Suck. Characters can prepare them like any other spell.",
    "Items has about 1,000 more magic items from Vault of Magic.",
    "Each one shows its book's name, and a new Book filter in each list can show just one book, or just the official rules.",
    "They also turn up in random encounters, shops, treasure hoards and Wild Shape. Each place now has many more creatures to roll."] },
  { id: "2026-11-19-requests", date: "2026-11-19", title: "Ask for a feature", go: "requests", items: [
    "There's a new Requests tab. Signed-in players and DMs can ask for something new, a change, or a fix.",
    "Tell us what you're trying to do and how you'd like it to work. A screenshot (marked up if you can) makes it much more likely to be approved.",
    "Your requests show their status (New, Planned, Being built, Done) and any reply from us."] },
  { id: "2026-11-19-third-casters", date: "2026-11-19", title: "Eldritch Knights and Arcane Tricksters cast spells", go: "roster", items: [
    "Fighters who choose the Eldritch Knight and Rogues who choose the Arcane Trickster now get spellcasting from level 3: spell slots, a spell save DC and attack with Intelligence, and wizard spells to pick.",
    "Their slots grow as they level (2 first-level slots at level 3, up to level 4 spells at 19), and they count a third of their level toward spell slots when multiclassing.",
    "Existing characters get it automatically next time their sheet opens or they level up."] },
  { id: "2026-11-19-treasure-hoard", date: "2026-11-19", title: "Treasure hoards", go: "items", items: [
    "Items → 🎲 Treasure hoard rolls a monster's lair treasure: coins, gems, art objects and magic items, bigger and rarer for tougher challenges (0–4, 5–10, 11–16, 17+).",
    "Roll again until you like it, then + Add to campaign Loot. The coins, each gem or art piece and each magic item go on the campaign's Loot list, ready to give to characters.",
    "In the Campaign Tracker, the Loot tab has 💰 Roll a hoard too, matched to the campaign's level.",
    "A hoard can belong to an encounter: pick it under Encounter, or press 💰 Hoard on the encounter itself. The hoard matches the toughest monster in that fight, its Loot entries say which encounter they came from, and the encounter shows its treasure."] },
  { id: "2026-11-19-one-characters-tab", date: "2026-11-19", title: "Characters and My Characters are now one tab", go: "roster", items: [
    "The Characters tab now holds everything: your characters on the left, ⚒ Forge a new character underneath, and one full sheet.",
    "A newly forged character opens on the same sheet as your saved ones, so you can roll, change scores, pick spells and gear straight away. A bar on top says it isn't saved yet: ☆ Save character keeps it, ↻ Reroll forges again, ✕ Discard throws it away.",
    "Unsaved characters stay in this browser. Only saved characters are shared with your campaign."] },
  { id: "2026-11-18-start-folded", date: "2026-11-18", title: "Long lists start folded", items: [
    "Items, Spells and the Monster Manual now open with their groups folded, so you see a short list of group names instead of hundreds of rows. Press ▾ on a group to open it.",
    "Anything you open or fold is remembered on this device. Typing in a list's search box opens the groups so you can see what matches.",
    "Character sheets still open fully. Their first section's title bar now has Fold all (and then Unfold all), so you can fold the whole sheet down to its section names in one press.",
    "On phones, section titles on character sheets show in full again instead of being cut short."] },
  { id: "2026-11-18-fold-lore-links", date: "2026-11-18", title: "Fold long lists, and Lore fills your tabs", items: [
    "Long lists fold away: press ▾ at the right of a group's title bar (or click the bar) on Items, Spells, the Monster Manual and character sheets. Lists with several groups also have Fold all and Unfold all. Your choice is remembered on this device.",
    "Campaign Tracker → Lore: saving an entry as an Item adds it to Items → Your custom items, a Monster adds it to My monsters (with its numbers if the text has a stat block), and an Encounter adds it to the campaign's Encounters tab with the monsters its text names. Places already went to the World tab.",
    "Editing the Lore entry again updates the same item, monster or encounter. An item you've changed in the Items builder is left alone, and nothing is added if something with that name is already there.",
    "Sections marked DM only stay out of an item's text, so it's safe to hand to a player."] },
  { id: "2026-11-18-realistic-backdrop", date: "2026-11-18", title: "A real dungeon behind the Forge", items: [
    "The background is now a photo-real stone corridor, and its two torches burn live. Phones held upright get their own tall version.",
    "If your device is set to reduce motion, the picture stays still."] },
  { id: "2026-11-18-spell-bubbles", date: "2026-11-18", title: "Tap a spell to read it and cast it", go: "roster", items: [
    "Prepared spells on a character sheet are now bubbles. Tap one to see the whole spell: casting time, range, components, duration, what it does and what it does at higher levels.",
    "On My Characters, choose the level to cast at: each button shows how many slots you have left, and the line underneath shows the damage or healing at that level, so casting higher is easy. ✦ Cast uses up the slot and rolls.",
    "Each spell level shows how many slots you have left, and spells that need concentration or can be rituals are marked C and R.",
    "Everything about spells is now in one Spells box on the sheet: your spell save DC, the spell slot counters, and your prepared spells. The Attacks box keeps just your attacks.",
    "Fixed: a character who multiclasses into a spellcaster (say a Fighter who takes Wizard levels) can now prepare that class's spells. Each class offers spells up to its own level."] },
  { id: "2026-11-18-fecs-import", date: "2026-11-18", title: "Import from the Fifth Edition Character Sheet app", go: "roster", items: [
    "📥 Import character on My Characters now also reads characters from the Fifth Edition Character Sheet app. In the app, export the character (or upload it to Google Drive) and choose its .xml file.",
    "Name, species, classes and levels (multiclass too), subclass, scores, saves, skills, prepared spells, fighting style, coins, XP, equipment, languages and notes all come across. Counts like “holy water x5” are kept.",
    "Misspelled spells are matched to the real spell. Anything in the spell list that isn't a spell the Forge knows goes into the character's notes, and the summary lists it. A “Custom” background stays as a name, without background features."] },
  { id: "2026-11-18-polish", date: "2026-11-18", title: "Tidier Adventure, Characters and Items tabs", items: [
    "On phones, pressing Forge now takes you straight to your new adventure or character, instead of leaving it below the form.",
    "On laptops, the Forge button stays in view at the bottom of the left-hand panel, and the header shrinks to a slim bar as you scroll down (it comes back at the top).",
    "The character sheet has one main button, ☆ Save to My characters, with the other actions beside it and Discard at the end. “Copy sheet as text” moved onto the sheet.",
    "On phones, the Items filters fold behind a Filters button, so the item list starts near the top. Buttons on phones are a little bigger for fingers.",
    "Smaller touches: an easier-to-read heading on the Adventure tab, sheet sections that use the full width, level tags that don't break across lines, and new icons on the main buttons."] },
  { id: "2026-11-18-region-builder", date: "2026-11-18", title: "Make regions with their maps", go: "world", items: [
    "On the World tab, press 🛠 World builder and choose 🗺️ Region. Give it your own name (or leave it empty for a made-up one), pick Coast, Inland or Island and the kind of land, and see the map as you go. Press 🎲 Roll again until you like it.",
    "Rename the mountains, forests, rivers, seas and lakes in the boxes under the map before you save it.",
    "Press ✓ Add to World to keep it as a region in the campaign you chose. The builder is then ready for the next one, so making Region One and then an island for Region Two takes a minute. Your regions show up on the 🌍 World map."] },
  { id: "2026-11-17-side-jump", date: "2026-11-17", title: "No more jumping side panel", items: [
    "On some screen sizes, hovering a box in the left-hand panel (like the party level boxes on the Generate tab) made its buttons jump between one row and two. The panel now keeps room for its scroll bar, so it stays still."] },
  { id: "2026-11-17-shops", date: "2026-11-17", title: "Better shops", go: "world", items: [
    "“🏪 Generate a shop” on the Items tab now opens the World builder on Shop, so every shop you make belongs to a place in your World.",
    "Choose the shop's name, kind, where it is (the settlement size fills itself in), the party level, which magic item rarities it sells, how much stock it carries and the shopkeeper's manner. Tick a rarity and the shop will have some magic items of it.",
    "Open a saved shop with “🛒 Open the shop”. Set a markup, such as +20% or −10%, and every price changes. Type in your own price for any item; it stays put when the markup changes.",
    "What's sold stays sold, even after you close the page. Press “🔄 Restock” to fill the shelves again with new stock."] },
  { id: "2026-11-17-safety", date: "2026-11-17", title: "A safety fix for shared campaigns", items: [
    "The Journal and the turn order on players' phones now only ever carry plain names, numbers and text, checked by the server. Nothing in them can run as code in a player's browser."] },
  { id: "2026-11-17-world-maps", date: "2026-11-17", title: "World and region maps", go: "world", items: [
    "On the World tab, open a region and press “🗺️ Make a map”: the Forge paints its land, coast, rivers, forests and mountains, and names the biggest of them. Pick Coast, Inland or Island and how mountainous it is, and press 🎲 Roll again until you like it.",
    "Every town, village, dungeon, landmark and wild place inside the region gets a pin in a sensible spot: cities by water, dungeons in the hills. Drag a pin to move it. Places you add later are pinned too.",
    "Have your own map from Inkarnate, Wonderdraft or a book? Press “⬆ Import a map” to use your picture instead, with the same pins.",
    "Press “📺 Show on TV” to show the map to the players. Places they haven't found yet don't appear on the TV. Click a pin and choose “Reveal to the players” when they find it. Click the map while it's on the TV to ping a spot.",
    "“🌍 World map” at the top of the World tab shows your regions on one map; click a region's name to open its map.",
    "Map pictures you import stay on the computer you imported them on (they're in your 💾 Backup). Generated maps, pins and what the players have found go everywhere you sign in."] },
  { id: "2026-11-17-players-journal", date: "2026-11-17", title: "A Journal for players, turn order on phones, and homebrew classes", go: "journal", items: [
    "Players have a new Journal tab: the quests, session recaps and lore the DM shares, plus the day and weather. DMs: quests and sessions show unless you set “Players see it” to No; tick “Players see this” on a Lore entry to share it. Quest notes and DM-only sections stay with you. Your Journal tab shows what players see.",
    "DMs: press “📱 Show players” on an encounter and your players see the turn order on their phones, with a “Your turn!” when it's theirs. Monsters show as Bloodied or Down, never their hit points.",
    "Players: tick “Share my rolls with the DM” in the 🎲 Rolls box and your rolls show up in the DM's activity feed.",
    "Homebrew classes: in the Homebrew tab, DMs can now make a whole class (Blood Hunter, Gunslinger…) with its hit die, skills, armour, spellcasting and features by level. Characters can take it, level up in it and multiclass into it.",
    "Importing a character whose class the Forge doesn't have no longer fails: the class comes in as homebrew, with its features, for the DM to approve.",
    "Imported characters keep their gender when the file or the backstory says it.",
    "The 💾 Backup file now includes your map and NPC pictures.",
    "The torchlit background uses less battery on phones."] },
  { id: "2026-11-17-account-saves", date: "2026-11-17", title: "Your Campaign Tracker on every device", go: "tracker", items: [
    "DMs: when you're signed in, your Campaign Tracker, World places, NPCs, custom items and homebrew monsters are now saved to your account, not just this browser. Sign in on your laptop, tablet or phone and they're all there.",
    "It's private to you. Players never see it.",
    "Lost signal at the table? Keep going. Changes are kept on your device and upload as soon as you're back online. The badge at the top says “✓ Saved to your account” when everything is up.",
    "The first time you sign in on a browser that already has work in it, the Forge asks whether to add it to your account. Whatever you choose, it stays in that browser for when you're signed out.",
    "Changed the same campaign on two devices? Nothing is lost: you're asked which version to keep, or both are kept.",
    "Fixed: if a player and the DM saved the same character sheet at the very same moment, one of the changes could be lost without warning. Now the second one is asked which version to keep, as it already was a moment later."] },
  { id: "2026-11-17-faster", date: "2026-11-17", title: "Opens faster", items: [
    "The Forge now keeps its spells, monsters, items and its own code on your device after the first visit, so it opens much faster, especially on phones at the table. Each visit after that only fetches the small part that might have changed.",
    "When the Forge is updated, your device still picks up the new version straight away.",
    "Nothing else changes: your characters, campaigns and settings are where they were."] },
  { id: "2026-11-17-setup", date: "2026-11-17", title: "Start a campaign your way", items: [
    "When you set up as DM, the campaign name and your name are optional. Leave them empty and it's called “New Campaign”, run by “DM”.",
    "DMs can rename their campaign any time: click the account button at the top and use Rename the campaign.",
    "New here? “Not now” on the setup screen lets you look around the DM tools first, still signed in. Start or join a campaign later from the account button."] },
  { id: "2026-11-17-world-builder", date: "2026-11-17", title: "World builder, and places grouped by type", go: "world", items: [
    "The World tab now groups your places by type: Cities, Towns, Taverns & inns, Shops, Temples, Dungeons and so on. Click a group to open it. Pick a campaign at the top to see only its places, or switch to Map to see what's inside what.",
    "New 🛠 World builder: make a whole settlement (village, town or city), an inn, a shop, a temple or a dungeon in one go. Pick a few options, press 🎲 Roll again until you like it, then ✓ Add to World.",
    "A city comes with districts, inns, shops and a temple inside it, plus its ruler, the captain of the watch and the people who run each place. Inns have rooms, a menu with prices and rumours; temples have services; dungeons come with a map.",
    "Shops are real shops: press 🛒 Open the shop on a shop's page to see its stock on the Items tab, where characters can buy from it.",
    "Choose a campaign in the builder and the new place goes into its Lore, with its NPCs in its NPC list."] },
  { id: "2026-11-17-world-maps-places", date: "2026-11-17", title: "A map for every World place", go: "world", items: [
    "Each place on the World tab has a Map section. Upload a map picture (a city, a region or a battle map), generate a dungeon map for it, or use the map that's open on the Dungeon Map tab.",
    "The map shows on the place's page. Click it, or press Open on Dungeon Map, to add room notes, show it on the TV and reveal it with fog as the players explore.",
    "The Dungeon Map tab has a new Save to a World place box, so your changes (fog, room notes, tokens, a new layout) are kept with the place."] },
  { id: "2026-11-17-world-nest", date: "2026-11-17", title: "MythWeaver places nest by themselves", go: "world", items: [
    "Places imported from MythWeaver are now put inside each other on the World tab, worked out from their text: a tag naming another place, a Location section, or wording like “an inn in Riverford” or “a district of Riverford”.",
    "A place only goes inside a bigger one (a tavern in a town, a town in a region), and “near” or “outside” doesn't count. Places you've already imported are sorted the next time you open the Forge.",
    "Anything you move yourself stays where you put it, even if you import again."] },
  { id: "2026-11-17-world", date: "2026-11-17", title: "Build your world: places, and the NPCs who live there", go: "world", items: [
    "A new World tab holds your regions, cities, towns, districts, taverns, shops, temples and dungeons. Put places inside each other (a tavern in a district in a city) and open or close them in the tree.",
    "A place's page shows the places inside it and every NPC who lives there, including those in the places inside it. Add a new NPC there, or move one in.",
    "Tick a campaign on a place to put it in that campaign's Lore. Edit it in either spot and both change. The places already in your campaigns' Lore (from MythWeaver too) are added to the World for you.",
    "NPCs are filed under World places. The NPC tab and the Campaign Tracker's NPCs tab both have a tab per place (a city's tab includes the places inside it) and a place picker on each NPC.",
    "Renaming a place renames it everywhere. Exported campaign files carry their places, so importing one on another computer brings them along."] },
  { id: "2026-11-17-npc-places", date: "2026-11-17", title: "NPCs sorted by place, and imported encounters", go: "npc", items: [
    "Your NPCs on the NPC tab now has a tab for each place. Use 📍 Move to… on an NPC to file it under a town, district or dungeon: pick one of your places, a Place from your campaigns' Lore, or ＋ New place….",
    "Click a place's tab to see only the NPCs there, or No place for the ones not filed yet. + New NPC adds to the place you're looking at. The Campaign Tracker's NPCs tab has a Place box too.",
    "MythWeaver NPCs tagged with one of the campaign's places are filed there when you import.",
    "MythWeaver encounters now also go to the campaign's Encounters tab, ready to run. Monsters the text names (like “three goblins and a bugbear”) are added with their AC and HP; check them, since they're read from the text."] },
  { id: "2026-11-17-npc-list", date: "2026-11-17", title: "All your NPCs in one place, and imported monsters", go: "npc", items: [
    "The NPC tab now has Your NPCs: every NPC from all your campaigns, with a tick box for each campaign. Tick one to put that NPC in it; an NPC can be in several campaigns at once.",
    "Change an NPC's name, role, attitude, notes or picture there or in the Campaign Tracker, and it changes in every campaign it's in. Untick every campaign and the NPC stays in the list, ready for later.",
    "Importing a campaign puts its NPCs in Your NPCs, ticked for that campaign.",
    "MythWeaver monsters now go to Monster Manual → My monsters. If MythWeaver has the stat block (AC, hit points and scores), the numbers, traits and actions come across; if not, the monster is marked “needs stats” for you to finish in Build a monster."] },
  { id: "2026-11-17-camp-extras", date: "2026-11-17", title: "Imported campaigns bring their items and spells", go: "items", items: [
    "⬆ Import campaign now adds custom items to Items → Custom, ready to Give or Buy for a character, and custom spells to Homebrew.",
    "From MythWeaver: items become custom items (with rarity and attunement when the text says so) and spells become homebrew spells. They stay in Lore too, and DM-only notes aren't copied onto them. Untick “Items and spells” in the import window to skip this.",
    "Forge campaign files: Export JSON now packs in your custom items, homebrew (including spells) and custom monsters, and importing the file adds them back.",
    "Anything you already have isn't added twice. Loot rows that name a custom item now hand over its weight and attunement with “Give to…”."] },
  { id: "2026-11-17-mythweaver", date: "2026-11-17", title: "Import your MythWeaver campaign, and a Lore tab", go: "tracker", items: [
    "In the Campaign Tracker, ⬆ Import campaign now reads MythWeaver exports as well as Forge campaign files. Pick which campaigns and characters to bring in.",
    "Sessions and their recaps go to Sessions, NPCs (with their pictures) to NPCs, and everything else (places, items, monsters, encounters and notes) to a new Lore tab.",
    "Each campaign has a Lore tab: search it, filter by type, open entries to read them, add and edit your own, and show a picture on the TV. DM-only parts are marked.",
    "Importing the same MythWeaver campaign again updates it, keeping anything you added in the Forge. Characters go to My Characters."] },
  { id: "2026-11-17-layout", date: "2026-11-17", title: "Easier on phones", go: "roster", items: [
    "Pop-up windows always fit your screen, with their buttons (Import, Level up, Cancel and so on) pinned at the bottom where you can see them.",
    "On phones the header shrinks to one slim line and gets out of the way while you scroll or type, then comes back when you scroll up.",
    "My Characters has a jump bar on phones: tap HP, Attacks, Spells, Gear or Notes to go straight there mid-fight.",
    "Bigger buttons on touch screens, and nothing sits on top of the last thing on a page any more.",
    "Spells shows the list first on phones, with the filters behind a Filters button."] },
  { id: "2026-11-16-charimport", date: "2026-11-16", title: "Import characters from the 5e Companion App or a PDF", go: "roster", items: [
    "My Characters has a new ⬆ Import character button. Choose a character file exported from the 5e Companion App, or a fillable PDF character sheet, and the Forge rebuilds it as a Forge character, with the same ability scores, skills, gear, coins, spells and story.",
    "PDF sheets need to be ones you can still type into (the official fillable 5e sheet). Hand-typed spell names are matched even with small spelling mistakes, and spells the Forge doesn't know are added as homebrew at the right level.",
    "Before anything is saved you see what matched, what becomes homebrew, and anything that couldn't come across (those go into the character's notes).",
    "Subclasses, species, backgrounds, feats and spells the Forge doesn't have are added to Homebrew automatically, with their rules text from the file. Homebrew can now have spells too.",
    "When a player imports while signed in, any new homebrew waits for the DM: it shows under Waiting for approval on the Homebrew tab, and only that player's character uses it until the DM approves."] },
  { id: "2026-11-16-npcpics", date: "2026-11-16", title: "Pictures for your NPCs", go: "tracker", items: [
    "Every NPC in the Campaign Tracker now has a picture frame. Add a picture from your computer, or paste a picture link that starts with https://.",
    "Press 📺 TV to show the picture on the players' screen. Only the picture goes to the TV, never the NPC's name or notes, and it keeps its shape with no stretching.",
    "Pictures you add are kept on this computer, like imported maps, so they aren't in Backup files. Picture links work on any device."] },
  { id: "2026-11-15-signin-fix", date: "2026-11-15", title: "Sign-in screen fixed", items: [
    "If your saved sign-in had expired, the Forge showed \"Please sign in\" with no way to sign in. It now shows the email and password form again, with \"Use without an account\" below it.",
    "If the campaign server can't be reached, you can now try again, sign in with another account, or use the Forge without an account."] },
  { id: "2026-11-15-tokens", date: "2026-11-15", title: "Tokens on the TV map", go: "map", items: [
    "While hosting the player screen, add tokens for the party, for the fight on the TV, or by name, then drag them with the Tokens tool.",
    "Tokens in the fog stay hidden from players, and monsters show Bloodied (orange ring) or Down (grey with a cross) to match the fight.",
    "Tokens are kept with the map's fog and saved with the campaign."] },
  { id: "2026-11-15-rulesfix", date: "2026-11-15", title: "Character sheet rules fixes", go: "roster", items: [
    "Sorcerers were getting 1 extra hit point per level (Draconic sorcerers got their bonus twice). Their HP is corrected the next time the sheet is levelled or rebuilt.",
    "2024 paladins and rangers now have their two spell slots at level 1.",
    "2014 bards add Jack of All Trades to initiative, and 2014 Champion fighters' Remarkable Athlete now rounds up as the rules say.",
    "The sheet maths is now checked automatically against the rules for every class and level."] },
  { id: "2026-11-15-recap", date: "2026-11-15", title: "Session recaps", go: "tracker", items: [
    "On a campaign's Sessions tab, press Write a recap. It gathers the fights you finished, XP, quests done or failed, chapters, loot handed out and the calendar's log since last time.",
    "It's saved as a new session that you can edit, ready to share with your players."] },
  { id: "2026-11-15-calendar", date: "2026-11-15", title: "Calendar and weather", go: "tracker", items: [
    "Each campaign has a Calendar tab: the day, season, time of day and today's weather.",
    "Buttons for short and long rests, the next morning and travelling several days, with new weather each day.",
    "Weather that matters in play says what it does, like strong wind or extreme cold. Rests, travel and your notes are logged."] },
  { id: "2026-11-15-runfight", date: "2026-11-15", title: "Run a map room's fight", go: "map", items: [
    "Rooms with a fight in the map's Room Key have ⚔ Run this fight: it adds the fight to your campaign's encounters.",
    "While the TV is on, it also reveals that room and puts the turn order on the TV."] },
  { id: "2026-11-15-spellcards", date: "2026-11-15", title: "Printable spell cards", go: "roster", items: [
    "On My Characters, press 🃏 Spell cards for a printable card for each prepared spell: casting time, range, components, duration and the full text.",
    "Print them or save them as a PDF. Item cards now print with their full text again too."] },
  { id: "2026-11-15-random", date: "2026-11-15", title: "Random encounters", go: "tracker", items: [
    "In Campaign Tracker → Encounters, pick a place (forest, swamp, city streets, the Underdark and more) and a difficulty, then press Roll.",
    "You get monsters that live there, sized for your party's level, with their real AC and HP and a note on what they're up to.",
    "The fight is added to your encounters, ready for initiative and the TV."] },
  { id: "2026-11-15-shops", date: "2026-11-15", title: "Shops for your towns", go: "items", items: [
    "On the Items tab, press 🏪 Generate a shop: a general store, blacksmith, bowyer, alchemist, magic shop or temple, sized for a village, town or city.",
    "Each shop has a name, a shopkeeper with a manner that changes the prices, and stock suited to the party's level.",
    "Buy takes the coins from a character and puts the item in their inventory."] },
  { id: "2026-11-15-mapimport", date: "2026-11-15", title: "Import your own maps, export to Foundry and Roll20", go: "map", items: [
    "Import a map picture (from Dungeondraft, Dungeon Scrawl, a book or a scan), line up the grid, and click to number its rooms. Each room gets notes, or 🎲 Roll contents for an encounter, trap or treasure.",
    "Dungeondraft's Universal VTT files (.dd2vtt) import with their grid and walls, so revealing a room on the TV stops at its walls.",
    "Export → Map file saves everything about a map to share or move to another computer. Foundry / VTT and Roll20 picture export your dungeons for online play.",
    "Imported maps work with the TV screen and fog, and save to campaigns too."] },
  { id: "2026-11-15-mapstyles", date: "2026-11-15", title: "Better-looking dungeon maps", go: "map", items: [
    "Every theme has its own floor: crypt flagstones, wooden keeps, temple tiles and mosaics, sewer channels, mine cart tracks and rocky caves.",
    "Caves now have natural, curving walls, and rooms are furnished to match the room key: sarcophagi, altars, bookshelves, barrels, pools and more.",
    "Pick a style: Parchment, Classic blue graph paper, or Dark for TVs and screens.",
    "Hover a room to find it in the key, click it to jump there, and zoom in with + and −.",
    "Download player map gives you a copy without traps, secret doors or spoilers to hand out."] },
  { id: "2026-11-15-tvextras", date: "2026-11-15", title: "Turn order and handouts on the TV", go: "map", items: [
    "In an encounter, press 📺 Show on TV: the TV shows whose turn it is and the round. Monsters show as Bloodied or Down, never their HP.",
    "Show a picture from your computer on the TV, or type a letter, note or riddle and it appears on parchment. Back to map returns to the dungeon."] },
  { id: "2026-11-15-backup", date: "2026-11-15", title: "Back up your characters and campaigns", items: [
    "Using the Forge without an account? Press 💾 Backup at the top to download a backup file of your characters, campaigns, homebrew, items, monsters, favourite spells and map fog.",
    "Restore from backup puts it all back, in this browser or on another computer.",
    "Download buttons (map pictures, campaign exports) now work on the website too."] },
  { id: "2026-11-15-tvmap", date: "2026-11-15", title: "Show the dungeon map on a TV", go: "map", items: [
    "On Dungeon Map, press 📺 Host for players to open a second window for a TV or second monitor.",
    "Players only see what you reveal: click a room, paint with the brush, or drag a box. Undo, Reveal all and Hide all are there too.",
    "Traps never show on the TV, and secret doors look like wall until you mark them found.",
    "Shift+click flashes a ring on the TV to point something out. Nothing is sent over the internet."] },
  { id: "2026-11-15-table", date: "2026-11-15", title: "Play at the table", go: "roster", items: [
    "Click any ability, save, skill, initiative, attack or damage on your sheet to roll it. The 🎲 box keeps your recent rolls and switches between Normal, Advantage and Disadvantage.",
    "Conditions and exhaustion live on the sheet and change your rolls and speed for you.",
    "Concentration is tracked, and taking damage tells you the save you need.",
    "Dropping to 0 HP knocks you out and shows the death save boxes.",
    "Cast spells straight from the sheet with ✦: pick a slot and it rolls the damage, healing or saves for you."] },
  { id: "2026-11-15-multiclass", date: "2026-11-15", title: "Multiclassing and feature choices", go: "roster", items: [
    "“＋ Another class” adds a level in a second class, checking the ability score requirements.",
    "Hit points, spell slots and class resources follow the multiclassing rules.",
    "Pick your Battle Master maneuvers, Warlock invocations, Metamagic, Magic Initiate spells and other choices right on the sheet."] },
  { id: "2026-11-15-dm", date: "2026-11-15", title: "For the DM: party view and XP", go: "tracker", items: [
    "The Encounters tab now opens with the whole party: AC, hit points, passive Perception, conditions and concentration, with damage and heal buttons.",
    "“🏆 Award XP” splits an encounter's XP between the party. Sheets show when a character has enough XP to level up.",
    "Hand campaign loot straight to a character's inventory with “Give to…”."] },
  { id: "2026-11-15-gear", date: "2026-11-15", title: "Gear, gold and proficiencies", go: "items", items: [
    "2024 backgrounds can take 50 gp instead of their equipment.",
    "Buy items from the Items tab: the price comes out of the character's coins, with change.",
    "Carrying too much slows you down, and the sheet shows how much you carry.",
    "A new Proficiencies & Languages section lists armor, weapons, tools and languages."] },
  { id: "2026-11-15-character", date: "2026-11-15", title: "Male or female characters", go: "character", items: [
    "Choose Random, Male or Female when you create a character, and the name matches. You can change it later on the sheet."] },
  { id: "2026-11-15-app", date: "2026-11-15", title: "Phones and installing as an app", items: [
    "On a phone the tabs fit in one row you can swipe, so the page starts with what you came for.",
    "Install the Forge as an app with “⬇ Install app” (in browsers that offer it). Once loaded, it opens even without a connection.",
    "Monster fixes: the Donkey, Drow and Deep Gnome can walk again, and two monsters have corrected hit points."] },
  { id: "2026-11-14-sheet", date: "2026-11-14", title: "A fuller character sheet", go: "roster", items: [
    "Your starting gear is now an inventory with Equip boxes. Armor sets your AC, and weapons set your attacks.",
    "Click any class or subclass feature to read its full rules.",
    "An Abilities section with counters for ki, sorcery points, spell slots and more, plus Activate buttons for things like Rage and Wild Shape.",
    "Short and long rest buttons.",
    "Hide the toolbar with “▴ Hide tabs” for more room."] },
  { id: "2026-11-14-backgrounds", date: "2026-11-14", title: "Backgrounds by rule set", go: "character", items: [
    "2014 and 2024 each have their own backgrounds, with a short description and everything they give.",
    "2024 backgrounds add their Origin feat to the character automatically."] }
];
const NEWS_KEY = "dmforge.newsSeen";
function newsSeen() {
  const baseline = NEWS.map(x => x.id);
  try {
    const stored = localStorage.getItem(NEWS_KEY);
    if (stored !== null) {
      const seen = JSON.parse(stored);
      if (Array.isArray(seen)) return new Set(seen);
    }
    // A first visit can browse the full changelog without counting older releases as unread.
    localStorage.setItem(NEWS_KEY, JSON.stringify(baseline));
  } catch {}
  return new Set(baseline);
}
/* The bell combines release notes with pending requests the account can
   review. Viewing this panel never approves or clears a request. */
const approvalInbox = { owner:null, pending:[], count:0, rowsLoaded:false, emailMode:"off", prefsLoaded:false, status:"", task:null, timer:null, time:0 };
const approvalScope = () => window.Portal?.approvalAccount?.() ?? null;
function approvalRender(force=false) {
  const box=$("#approvalInbox"), owner=approvalScope(), s=approvalInbox;
  box.hidden=!owner;
  $("#newsTitle").textContent=owner?"Notifications":"What's new";
  if(!owner || s.owner!==owner){box.replaceChildren();box._approvalHTML="";return;}
  const html=`<div class="approval-head"><h4>Homebrew approvals</h4><span class="badge">${s.count} pending</span></div>
    ${s.pending.length?`<ul class="approval-list">${s.pending.map((q,i)=>`<li><button class="btn" type="button" data-approval-index="${i}"><b>${esc(q.name || "Homebrew request")}</b><small>${esc(q.campaign)} · ${esc(q.submitter)}${q.kind?" · "+esc(q.kind):""}</small><span>Review →</span></button></li>`).join("")}</ul>`:s.rowsLoaded?"<p class='hint'>No pending requests in your campaigns.</p>":"<p class='hint'>Checking for approvals…</p>"}
    ${s.count>s.pending.length?`<p class="hint">Showing the latest ${s.pending.length} requests.</p>`:""}
    ${s.emailDelivery ? `<label class="approval-email">Email about Homebrew approvals
    <select id="approvalEmailMode">${[["off","Off"],["immediate","Immediate"],["daily","Daily digest"]].map(([key,label])=>`<option value="${key}"${s.emailMode===key?" selected":""}>${label}</option>`).join("")}</select></label>`
      : `<p class="hint">Email delivery is not available. Homebrew approval alerts appear here.</p>`}
    <p class="hint" role="status" id="approvalStatus">${esc(s.status)}</p>`;
  if(force || box._approvalHTML!==html){
    const active=document.activeElement, index=active?.dataset?.approvalIndex;
    const focus=box.contains(active) && (active.id==="approvalEmailMode"?"#approvalEmailMode":index!==undefined?`[data-approval-index="${index}"]`:"");
    box.innerHTML=html; box._approvalHTML=html;
    if(focus)$(focus,box)?.focus({preventScroll:true});
  }
}
async function loadApprovalInbox(force=false) {
  const s=approvalInbox,owner=approvalScope();
  if(s.owner!==owner) {
    Object.assign(s,{owner,pending:[],count:0,rowsLoaded:false,emailMode:"off",prefsLoaded:false,emailDelivery:false,status:"",task:null,time:0});
    approvalRender(true);newsBadge();
  }
  if(!owner || document.hidden || !navigator.onLine || s.task || (!force && Date.now()-s.time<15000)) return;
  s.time=Date.now();
  const task=Promise.all([Portal.api("me/approvals"),s.prefsLoaded?null:Portal.api("me/approval-preferences")]);
  s.task=task;
  try {
    const [rows,prefs]=await task;
    if(approvalScope()!==owner || s.task!==task) return;
    if(rows.ok && Array.isArray(rows.data.pending)){s.pending=rows.data.pending;s.count=rows.data.count || 0;s.rowsLoaded=true;}
    else s.status="Couldn't update the approval inbox.";
    if(prefs?.ok){s.emailMode=prefs.data.emailMode;s.prefsLoaded=true;s.emailDelivery=prefs.data.emailDelivery===true;}
    approvalRender();newsBadge();
  } catch { if (approvalScope()===owner){s.status="Couldn't update the approval inbox.";approvalRender();} }
  finally { if(s.task===task)s.task=null; }
}
window.refreshApprovalInbox=()=>{
  if(approvalScope()!==approvalInbox.owner){void loadApprovalInbox(true);return;}
  clearTimeout(approvalInbox.timer);
  approvalInbox.timer=setTimeout(()=>void loadApprovalInbox(true),350);
};
setInterval(()=>void loadApprovalInbox(),60000);
window.addEventListener("focus",()=>void loadApprovalInbox());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)void loadApprovalInbox();});
$("#approvalInbox").addEventListener("click",async e=>{
  const button=e.target.closest("[data-approval-index]");if(!button)return;
  const s=approvalInbox, owner=approvalScope(), q=s.pending[Number(button.dataset.approvalIndex)];
  if(!owner || s.owner!==owner || !q)return;
  button.disabled=true;
  try { if(await Portal.openApproval(q))newsOpen(false); }
  catch { s.status="Couldn't open that approval.";approvalRender(); }
  finally { button.disabled=false; }
});
$("#approvalInbox").addEventListener("change",async e=>{
  const input=e.target.closest("#approvalEmailMode"), s=approvalInbox,owner=approvalScope();
  if(!input || !owner || s.owner!==owner || !s.emailDelivery)return;
  const emailMode=input.value;
  input.disabled=true;
  try {
    const r=await Portal.api("me/approval-preferences",{method:"PUT",body:{emailMode}});
    if(approvalScope()!==owner)return;
    if(r.ok){s.emailDelivery=r.data.emailDelivery===true;s.emailMode=r.data.emailMode;s.status=s.emailDelivery?"Email preference saved.":"";}
    else s.status=r.data.error || "Couldn't save the preference.";
  }catch{ if(approvalScope()===owner)s.status="Couldn't save the preference."; }
  finally{ if(approvalScope()===owner){input.value=s.emailMode;input.disabled=false;approvalRender();} }
});
/* The bell's older entries: /assets/news-archive.<fingerprint>.js, built from the NEWS list above, loaded on first use. */
let newsOld = null, newsOldTask = null;
function newsLoadOld() {
  if (newsOldTask) return newsOldTask;
  return newsOldTask = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = document.querySelector('meta[name="forge-news-archive"]').content;
    script.onload = () => { script.remove(); resolve(); };
    script.onerror = () => { script.remove(); reject(new Error("Older updates are unavailable")); };
    document.head.append(script);
  }).then(() => { newsOld = JSON.parse(window.DMDATA.newsArchive); delete window.DMDATA.newsArchive; })
    .catch(e => { newsOldTask = null; throw e; }); /* a later opening of the bell tries again */
}
function newsBadge() {
  const seen = newsSeen(), n = NEWS.filter(x => !seen.has(x.id)).length, btn = document.getElementById("newsBtn"), b = document.getElementById("newsN");
  const approvals=approvalScope() && approvalInbox.owner===approvalScope() ? approvalInbox.count : 0;
  const total=approvals+n;
  b.hidden = !total; b.textContent = total > 9 ? "9+" : total; btn.classList.toggle("has-new", !!total);
  btn.title=approvalScope()?"Notifications":"What's new in Realms Unbound";
  document.getElementById("newsSr").textContent = approvals ? `Notifications: ${approvals} pending Homebrew approval${approvals===1?"":"s"}${n?", "+n+" new updates":""}`
    : n ? `What's new: ${n} new update${n === 1 ? "" : "s"}` : approvalScope()?"Notifications":"What's new";
}
function newsOpen(open) {
  const P = document.getElementById("newsPanel"), btn = document.getElementById("newsBtn");
  if (!open) { P.hidden = true; btn.setAttribute("aria-expanded", "false"); return; }
  void loadApprovalInbox(true); approvalRender();
  const seen = newsSeen(), e = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  const day = d => new Date(d + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  const item = (x, old) => `<div class="news-item ${(old || seen.has(x.id)) ? "" : "unread"}"><h4>${e(x.title)} <span class="news-date">${day(x.date)}</span>${(old || seen.has(x.id)) ? "" : `<span class="news-new">New</span>`}</h4><ul>${x.items.map(i => `<li>${e(i)}</li>`).join("")}</ul>${x.go && !document.querySelector(`nav a[data-view="${x.go}"]`)?.hidden ? `<button class="btn sm" type="button" data-newsgo="${x.go}">Show me →</button>` : ""}</div>`;
  const list = document.getElementById("newsList"), more = '<p class="news-more" role="status">';
  list.innerHTML = NEWS.map(x => item(x)).join("") + (newsOld ? newsOld.map(x => item(x, true)).join("") : more + "Loading older updates…</p>");
  /* older entries arrive once (tools/build.mjs splits them off); they're never "New", because newsSeen only tracks NEWS */
  if (!newsOld) newsLoadOld().then(() => { const m = list.querySelector(".news-more"); if (m) { m.insertAdjacentHTML("beforebegin", newsOld.map(x => item(x, true)).join("")); m.remove(); } },
    () => { const m = list.querySelector(".news-more"); if (m) m.textContent = "Older updates couldn't load. Open the bell again when you're online."; });
  document.documentElement.classList.remove("hdr-away");
  // under the bell; if the phone header is sliding back in, measure from where it ends up, not where it is right now
  const head = document.querySelector("header"), r = btn.getBoundingClientRect(), shift = head.getBoundingClientRect().top;
  P.style.top = Math.max(8, Math.round(r.bottom - Math.min(0, shift) + 8)) + "px";
  P.hidden = false; btn.setAttribute("aria-expanded", "true");
  P.style.maxHeight = Math.max(200, Math.min(640, innerHeight - P.getBoundingClientRect().top - 12)) + "px"; /* fit below where it opens */
  localStorage.setItem(NEWS_KEY, JSON.stringify(NEWS.map(x => x.id))); newsBadge();
  document.getElementById("newsClose").focus();
}
document.getElementById("newsBtn").addEventListener("click", e => { e.stopPropagation(); newsOpen(document.getElementById("newsPanel").hidden); });
document.getElementById("newsClose").addEventListener("click", () => { newsOpen(false); document.getElementById("newsBtn").focus(); });
document.getElementById("newsPanel").addEventListener("click", e => { const g = e.target.closest("[data-newsgo]"); if (g) { newsOpen(false); location.hash = g.dataset.newsgo; } });
document.addEventListener("click", e => { const P = document.getElementById("newsPanel"); if (!P.hidden && !P.contains(e.target)) newsOpen(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !document.getElementById("newsPanel").hidden) { newsOpen(false); document.getElementById("newsBtn").focus(); } });
newsBadge();

/* ---- install as an app (PWA) ---- */
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  const forgeRegister = () => navigator.serviceWorker.register("/sw.js").catch(() => {});
  if (document.readyState === "complete") forgeRegister();
  else window.addEventListener("load", forgeRegister, {once:true});
}

/* Detect a deploy even when an installed app resumes the page it already has open. */
const FORGE_UPDATE_READY = "A new version of the Forge is ready.";
const runningForgeBuild = $('meta[name="forge-build"]').content;
const updateBar = $("#forgeUpdate"), updateStatus = $("#forgeUpdateStatus"), updateReload = $("#forgeReload");
let checkingForgeUpdate = false;
async function checkForgeUpdate() {
  if (checkingForgeUpdate || document.hidden || !navigator.onLine) return;
  checkingForgeUpdate = true;
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("/forge-version.json", { cache: "no-store", signal: controller.signal });
    if (!res.ok) return;
    const version = await res.json();
    if (typeof version?.build !== "string" || !/^[0-9a-f]{10}$/.test(version.build)) return;
    if (updateBar.hidden && version.build !== runningForgeBuild) {
      updateStatus.textContent = FORGE_UPDATE_READY;
      document.documentElement.classList.remove("hdr-away");
    }
    if (!updateReload.disabled) updateBar.hidden = version.build === runningForgeBuild;
  } catch { /* An offline or interrupted check will be retried on resume. */ }
  finally { clearTimeout(timeout); checkingForgeUpdate = false; }
}

function forgeUpdateBlocker() {
  if (window.Portal?.cloud && pcIsDraft(currentPC)) return "Save or discard your draft before reloading.";
  const edit = $("dialog[open], [aria-modal=true].open, #actModal.open, #view-roster.active #forgeBox[open]");
  const message = $("#view-whispers.active .chat-form textarea")?.value.trim();
  if (edit || CB.on || message) return "Finish your open edit before reloading.";
  return "";
}

async function saveBeforeForgeReload() {
  if (window.Portal?.flushForReload && !await Portal.flushForReload()) return false;
  if (!await pcFlushForReload() || !await Store.flushForReload()) return false;
  return Cloud.flushForReload();
}

updateReload.addEventListener("click", async () => {
  if (updateReload.disabled) return;
  if (!navigator.onLine) { updateStatus.textContent = "Reconnect to reload the new version."; return; }
  const blocker = forgeUpdateBlocker();
  if (blocker) { updateStatus.textContent = blocker; return; }
  updateReload.disabled = true;
  updateStatus.textContent = "Saving before reloading…";
  const page = location.href;
  let edited = false;
  const noteEdit = e => { if (e.type !== "click" || !e.target.closest("#modal")) edited = true; };
  document.addEventListener("input", noteEdit, true);
  document.addEventListener("change", noteEdit, true);
  document.addEventListener("click", noteEdit, true);
  let timeout;
  try {
    const saved = await Promise.race([saveBeforeForgeReload(), new Promise(resolve => { timeout = setTimeout(() => resolve(false), 10000); })]);
    if (saved && !edited && page === location.href && !forgeUpdateBlocker() && navigator.onLine) { location.reload(); return; }
    updateStatus.textContent = saved ? "Reload when you’re ready." : "Some changes are still saving. Try Reload again.";
  } catch { updateStatus.textContent = "Couldn’t finish saving. Try Reload again."; }
  finally {
    clearTimeout(timeout);
    document.removeEventListener("input", noteEdit, true);
    document.removeEventListener("change", noteEdit, true);
    document.removeEventListener("click", noteEdit, true);
    updateReload.disabled = false;
  }
});

if (/^[0-9a-f]{10}$/.test(runningForgeBuild) && /^https?:$/.test(location.protocol)) {
  window.addEventListener("load", checkForgeUpdate);
  window.addEventListener("pageshow", e => { if (e.persisted) checkForgeUpdate(); });
  window.addEventListener("online", checkForgeUpdate);
  document.addEventListener("visibilitychange", checkForgeUpdate);
  setInterval(checkForgeUpdate, 30 * 60 * 1000);
}

const installButton = $("#installBtn");
const appleInstallAvailable = window.isSecureContext && /^https?:$/.test(location.protocol)
  && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))
  && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches;

function showAppleInstallHelp() { $("#installHelp").showModal(); }

installButton.hidden = !appleInstallAvailable;
if (appleInstallAvailable) installButton.setAttribute("aria-haspopup", "dialog");
let installEv = null;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  installEv = e;
  installButton.hidden = false;
});
window.addEventListener("appinstalled", () => {
  installEv = null;
  installButton.hidden = true;
  toast("The Forge is installed. Open it from your home screen or apps list.");
});
installButton.addEventListener("click", async () => {
  if (!installEv) {
    if (appleInstallAvailable) showAppleInstallHelp();
    return;
  }
  const promptEvent = installEv;
  installEv = null;
  installButton.disabled = true;
  try {
    await promptEvent.prompt();
    await promptEvent.userChoice;
  } catch {} finally {
    installButton.disabled = false;
    installButton.hidden = !installEv && !appleInstallAvailable;
  }
});
