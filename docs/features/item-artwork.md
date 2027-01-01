# Item artwork storage

Storage and endpoints for the item pictures, set up the same way as the monster pictures (owner, 2027-01-01). Read
`docs/features/monster-artwork.md` first: everything there about the upload checks, the worker secret, write-once keys and
reading the stores holds here too. This file lists only what is the items' own. No images are generated here; the owner's
job paints them and uploads finished WebP files.

## What is different from the monsters

| | Monsters | Items |
| --- | --- | --- |
| Addresses | `/monster-art/v1/…` | `/item-art/v1/…` (`netlify/functions/item-art.mjs`) |
| Originals store | `monster-artwork-v1` | `item-artwork-v1` |
| Small copies the site reads | `monster-artwork-v2` | `item-artwork-v2` |
| Key salt | `monster-artwork-v1\0` | `item-artwork-v1\0` (`itemArtSlug`; an item never shares a key with a monster of the same name) |
| Name list | `data/monster-artwork/prompts-*.json` | `data/item-artwork/prompts-*.json` (3272 names, 14 files) |
| Allowlist | `netlify/lib/monster-art-registry.mjs` | `netlify/lib/item-art-registry.mjs` |
| Test store (per deploy) | `monster-artwork-tests` | `item-artwork-tests` |
| Worker secret | `MONSTER_ART_WORKER_SECRET` | `ITEM_ART_WORKER_SECRET`, or the monsters' one when that isn't set |

The code is shared: `artService({ path, storeName, salt, noun })` in `netlify/lib/monster-art.mjs` makes one kind's key
function, registry builder and request handler; `netlify/lib/item-art.mjs` is the items' copy of it. The endpoints, their
answers and the upload checks are the table in `monster-artwork.md` with `/item-art/v1` in front.

## The name list

- `npm run art:items:list` builds the site and writes `data/item-artwork/prompts-*.json`: one entry for every item name the
  site shows (gear and magic items, both rules editions, the extra books, the archive, and the Compendium's item
  references in `data/book-references.json`), 250 to a file, each `{ key, name, prompt, status }` like the monster list.
  Same-named items from different books share one entry and so one picture. Every `key` is different (a second name that
  would give the same one gets `-2`), so the painting job can use it as a file name. Names already listed keep their
  entry, and a name that has left the site stays listed so its stored picture still shows; a re-run only adds new names.
  Names that differ only in punctuation ("Armor +1" and "Armor, +1") are separate entries, as they are separate on the site.
- `npm run art:items:registry` then writes the allowlist (`-- --check` fails when it is out of date; `test/item-art.test.mjs`
  checks it too). A picture whose name isn't in the allowlist can't be uploaded through `PUT /art` and is never listed or shown.
- A picture's key is `art/<slug>.webp`. Ask the site for an item's key with `GET /item-art/v1/key?name=<item name>`.

## Small copies

`python3 tools/monster-art-shrink.py --items` copies every picture in `item-artwork-v1` that is missing from
`item-artwork-v2` (longest side 768 px, WebP quality 82), with the same `--check`, `--limit N` and `--verify H` choices as
for monsters. A picture is served and listed only once its small copy exists. Since 2027-01-01 an hourly scheduled task, "Item pictures: copy new ones and report" (at :23), runs it with `--verify 2` while the pictures are being painted.

## Checking a deployed preview

`npm run art:items:verify -- https://deploy-preview-NN--realmsunbound-rpg.netlify.app` reads the marker, and with the worker
secret set in the shell also uploads, reads back and deletes one test picture in the deploy's own test store.
`POST /item-art/v1/init` (worker) writes the store's marker once.

## In the app

Since 2027-01-01 a **printed** item's picture box shows its painted picture by default, on the Items tab (an opened
item) and in the Compendium (Items tab entries and item book references).

- `siteArtUrl(kind, name)` in `13g1-monster-art.js` serves both kinds: it fetches `/item-art/v1/index` once per page load,
  the first time an item's box opens, and matches the item's name the way the store does. An item without a picture makes
  no picture request.
- `mountEntityArt(…, "item", itemSiteArtName(identity, name))` passes the name only for a printed item (identity
  `["printing", …]`). A DM's own custom item (`["custom", id]`) never gets the site's picture, even with a printed item's name.
- The person's own picture always wins, exactly as for monsters: **Use my own image**, then **Replace image**; **Remove
  image** removes only theirs and the painted one comes back.
- Same-named items from different books and editions share one picture (the store is keyed by name).
- The offline helper (`src/sw.js`) leaves `/item-art/` alone.
- Not yet: the shop's item info window on the Items tab, the printable item cards (`itOpenCard`), the small picture on a sheet's inventory row (`invArtFill`) and sheet
  gear windows still show only the person's own picture. The Items list has no tile pictures.
- Check: `npm run test:item-site-art` (the store faked with `page.route`).
