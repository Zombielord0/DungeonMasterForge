# Administrative tab (2026-12-17)

The owner asked for admin accounts and a tab for admin work. The owner's choice on privacy: **metadata plus a read-only view** (campaigns, people, character sheets; never whispers, party chat or a DM's private Tracker/World/NPC data).

- **Who is an admin:** the emails in `FORGE_OWNER_EMAILS` (permanent, can't be removed on the tab) plus rows in the `admins` table (migration `20261217130000_admins.sql`). `isAdmin(user, db)` in `netlify/lib/api.mjs`; `/api/me` returns `admin`. Checked on the server on every `/api/admin/*` call; the tab being hidden is only a convenience.
- **Additive:** an admin plays like anyone else (own characters, host and join campaigns). The tab is just one more view (`admin` in `Portal.views`, `S.admin`).
- **Routes:** `GET admin/overview`, `admin/campaigns`, `admin/campaigns/:id` (people, characters), `admin/campaigns/:id/characters/:charId`, `admin/audit`; `GET/POST admin/admins`, `DELETE admin/admins/:email` (not yourself, not a permanent admin). No write routes touch other people's data. Join codes are never returned.
- **Audit:** `admin_audit` records opening a campaign or character, granting or removing admins, and changing a request.
- **Requests:** admins count as the "owner" on `/api/requests`. The Administrative tab has a "Bugs & features" section that shows the same list as the Feedback tab (read each request, set status, reply, copy as a brief, delete); `rqRenderMain` draws into `#adReqBox` when the admin tab is open and `rqBindMain` binds the buttons to both.
- **Code:** `src/app/23-admin.js` (`renderAdmin`). Checks: `npm run test:admin`, and the "admins" test in `test/api.test.mjs`.
- **Known limits:** an admin is matched by email, so Netlify Identity should only be trusted if it confirms emails. Sign-in itself (banning, emailing users) is Netlify Identity and isn't managed here. The sheet view is a short summary, not the full sheet.
