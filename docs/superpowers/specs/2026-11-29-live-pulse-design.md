# Live updates without waking the database (2026-11-29)

## Why
Netlify's database bills while it is awake. Every open Forge page asked the server for characters (every 4 s for the DM,
10 s for players), chat (8 s, 3 s while open), homebrew and homebrew requests (30 s), the players' Journal (30 s, 5 s in a
fight) and, on the Party tab, members and activity (every 4 s). In 24 hours one campaign made about 16,000 such requests,
about 95% of them finding nothing new, and each one woke the database. The owner wants data "as live as possible" across
tabs and sheets, without a lot of notifications, and to see whether Netlify Blobs is cheaper.

## The idea: a change counter outside the database
- Each campaign has one small record in Netlify Blobs (store `forge-pulse`, key = campaign id):
  `{ v, t: { chars, chat, hb, shared, members } }`. Each value is a fresh stamp (time plus random letters).
- Every write the API makes for a campaign "bumps" the topics it touched (and `v`):
  - characters (create, save, delete) → `chars`;
  - chat messages → `chat`;
  - homebrew and homebrew requests (save, delete, approve) → `hb`;
  - the Journal and turn order → `shared`;
  - joining, being removed, renaming the campaign → `members`.
  A failed bump never fails the write.
- `GET /api/campaigns/:id/pulse` reads only that record. It needs a signed-in user and a well-formed campaign id, and it
  **never touches the database** (membership isn't checked, so the reply holds nothing but stamps).
- Bumps are written with the blob's ETag and retried, so two writes at the same moment can't hide each other (code review).
  A full refresh also runs every 5 minutes as a safety net, and a fetch that didn't get through is asked again next check.

## The page
- One loop replaces the separate character, chat, homebrew and Journal loops: every 4 seconds it asks for the pulse and
  runs only the loaders whose topic changed (`poll`, `loadChat`, `loadHomebrew`, `loadShared`, the DM's `loadParty`).
- **Tabs share:** the last pulse is kept in localStorage (`dmforge.pulse.<campaign id>`) for 3 seconds, so several open
  tabs in one browser make one request between them, and a change made in one tab reaches the others within seconds.
- **Slowed when nobody's there:** while the page is hidden nothing is asked; after 10 minutes with no pointer, key, touch
  or scroll it checks once a minute (the counter never wakes the database), so an untouched phone still sees a fight
  start. The first input or the page coming back checks straight away. A player's page showing the turn order keeps the
  4-second pace.
- If the pulse can't be read (three failures in a row), the page falls back to a full refresh every 30 seconds.
- **Quiet:** updates draw in place. The only alerts stay as they were: a DM's message to a player, homebrew waiting for the
  DM, and "<name> joined the party" for the DM. Text being typed is never redrawn away.

## Cost to check later
Each pulse is one function call and one Blobs read; each write adds one Blobs read and write. The database wakes only when
something changed. The owner compares the Netlify usage page before and after.

## Tests
- API: the pulse route needs sign-in, never queries the database, and each kind of write bumps its topic.
- Browser (`npm run test:pulse`): an idle DM and player page make only pulse requests; a player's sheet change, chat
  message and homebrew request reach the DM within a few seconds; two tabs share one pulse request; idle pauses checking.
