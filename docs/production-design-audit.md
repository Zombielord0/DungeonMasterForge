# Realms Unbound design audit

Baseline [production](https://realmsunbound-rpg.netlify.app/) matched the CSS and JavaScript of merge f473420. The review prioritizes reading and controlling the game at the table while retaining the illustrated rooms, brass frames and crimson selection states.

| Priority | Finding and impact | Implemented change |
|---|---|---|
| 1 | Three cards across at 320px squeezed descriptions against painted borders. | Use two columns below 375px on tall phones, stack entry actions and increase card padding. |
| 2 | Home captions fell to 9px and role descriptions to 10px, obscuring the difference between choices. | Set a 12px floor for supporting copy and 13–14px for account buttons on phones. |
| 3 | Phone form controls used small type, risking browser zoom while editing. | Use 16px for workspace text, search, multiline and select controls. |
| 4 | Quick navigation could fall to roughly 10px. Compendium needs more room than Party. | Set a 12px floor and give the Compendium shortcut more width. |
| 5 | The desktop sidebar toggle was only 26px high, making collapse awkward. | Increase its minimum target to 44px square while retaining the compact landscape treatment. |
| 6 | Keyboard focus was hard to distinguish from gold framing. | Add an inset bright outline to role buttons, Home tools and sidebar controls. |
| 7 | Standard field hints varied from search fields. TV waiting instructions were muted against black. | Use the full-opacity muted theme color for placeholders and lighter ivory for display instructions. |
| 8 | Short phones left just 9px of hero space, losing the castle above the welcome. | Reserve 48px for artwork and use compact icon and title shortcuts on short phones. |
| 9 | Items used a smaller mobile subtitle than the other catalogs. Dense licence text was also hard to read. | Match the 14px catalog subtitle and set licence text to 15px with 1.55 line spacing. |
| 10 | Route changes still rose and faded with reduced motion enabled. | Suppress section entrance animations for that preference. |

## Verification scope

Check all 18 route sections in local-play data at 320, 390, 844 landscape and 1440 CSS pixels. Compare active view, page errors, horizontal overflow and screenshots. Check Credits and the standalone Player Screen at those widths. Use the account and presentation suites separately for authenticated navigation and simultaneous dungeon, world and initiative windows. These browser checks do not simulate a physical TV or every campaign state.

## Follow-up review

The latest review also checks every route at 360, 601, 740 landscape and 1024 pixels. It verifies button labels, field labels, color contrast, clipping, page errors and horizontal overflow. The Home role and feature descriptions retain readable type on small screens. World place creation now restores the previous view when browser storage rejects a save.
