# Living Worlds — Tabletop Mode visual provenance

**Scope:** P2 read-only Ashen Gate interface preview, 29 November 2026.

| Asset or motif | Source | Ownership / release note |
| --- | --- | --- |
| Six-region map, contours, routes, river, terrain, ruins and compass | New inline SVG created specifically for `tabletop/index.html` | Original code-drawn vector art; no traced or imported board-game map. |
| Wanderer silhouette, halo, seals and card flourishes | New CSS shapes and symbols in `tabletop/tabletop.css` | Original interface composition; no character portrait or artwork copied from the user's reference screenshots. |
| Card labels, region names and scenario prose | `supabase/functions/_shared/tabletop-content.js`, established in P1 | Original Living Worlds Ashen Gate fiction; P2 public display values are checked against P1 source by tests. |
| Newsreader and Bricolage font files | Pre-existing `assets/fonts/` files reused from the Living Worlds repository | No new font files introduced. Review existing font license records before broad external asset distribution. |

The supplied tabletop photographs and third-party game references were used only
to understand the desired *category of experience*. This implementation does not
copy their maps, cards, graphic elements, text, logos, character likenesses or
publisher marks.

Add future image, illustration, sound and font dependencies to this manifest
with their actual source, license and permission evidence before release.
