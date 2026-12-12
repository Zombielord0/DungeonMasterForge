# Separate presentation windows

**Dungeon Map → Run → Present to players** opens a DM-only window. Click **Open player display** there to open the fogged dungeon on a second monitor. Two clicks avoid browser limits on opening multiple windows in a single gesture. The DM window has fog, secret doors, tokens, a room key, a pointer ping, and a way back to the main site.

**World → map → Open separate player display** opens a map of places the players have found, without replacing a dungeon or an initiative display. **Encounters → Pop out fight** opens live initiative and turn controls; **Open player turn order display** opens a player-facing window without enemy HP. The main site's full encounter controls are still available. With the dedicated dungeon display open, its World and Fight **Show on TV** actions use separate windows, not the dungeon display.

Each kind reuses only its own window. Closing one does not close the others. These are local display windows for the same browser on the DM's computer, not a new remote-player share link. The existing campaign player sharing tools and the legacy combined TV display remain available.

Run `npm run test:presentation-windows` for the multi-window workflow.
