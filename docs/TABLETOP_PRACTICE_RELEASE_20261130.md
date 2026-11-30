# Living Worlds — browser-only practice adventure

**Release slice:** 30 November 2026, after the existing P1–P4H source gates.  
**Owning repository:** `AndrewLamSingapore/living-worlds`.  
**Public route:** `/tabletop/practice` (separate from `/tabletop/`).

## What a visitor can do

Play **The Broken Seal** on the existing original six-region board: start at the
Gatehouse, choose adjacent moves, play an owned card, finish three objectives,
end a day, win, lose at third nightfall, or restart. The browser calls the same
versioned pure Ashen Gate transition engine already used by the authoritative
server implementation. The experience has touch-friendly buttons, an SVG map,
keyboard-operable region controls, card descriptions, visible resources and a
live announcement region.

This is a **disposable practice table**, not a saved tabletop campaign:

- No authentication, guest account, SQL, Edge mutation, service-role key, AI
  decision, wallet or external network gameplay request.
- State lives **only in this page's memory** and is lost on reload, tab close
  or navigation. There is deliberately no localStorage/sessionStorage recovery.
- The client applies local deterministic rules for practice; it is **not** a
  trusted authority. The live narrative game, saved campaigns and private
  tabletop hands are unchanged.
- The read-only `/tabletop/` route and every production `?play=staging` attempt
  remain gated. The `tabletop-action` endpoint and P3 SQL remain **undeployed**
  pending independent hosted staging and owner acceptance.
- Existing original world art and SVG/card design are reused; no third-party
  game artwork or content is imported.

## Browser flow

1. Open `/tabletop/practice`, then choose **Start practice**.
2. Select **Lantern Market**, then **Move to selected region**. The Wanderer,
   resources and objective status change only if the pure rules accept it.
3. Follow Lantern Market → Watchtower → Whisper Grove → End turn → Old Archive;
   play **Quiet Geometry** there. Return through Whisper Grove → End turn →
   Lantern Market → Gatehouse, then play **Sealweaver Thread** to win.
4. To see defeat, start or restart, then end three days without restoring the
   ward. The third nightfall ends the attempt; choose Restart to try again.
5. Reload the page: the practice returns to its pre-start state. This is
   expected, unlike future hosted saved tabletop play.

## Verification before publish

- `npm run test:tabletop` — tests rule parity, full win/loss, invalid moves,
  independent route and original P3/P4 security boundaries.
- `npm run test:brand` — confirms Living Worlds-only public identity, correct
  practice warnings, current imagery and the separate read-only preview.
- `npm test` — narrative and infrastructure regressions.
- Vercel **preview** must show the practice route, allow actual button and
  keyboard actions, and show no gameplay network calls. Check `/tabletop/`
  still has sample-only controls, `/api/health` still reports configuration-only
  health and existing narrative links continue to work.

## Remaining hosted milestone

To make a real saved tabletop campaign publicly playable, commission the
owner-approved independent, protected staging Supabase project, apply the P3
additive migration only to that new empty staging target, deploy JWT-checked
`tabletop-action`, and pass the complete guest/ownership/RLS/retry/restore and
mobile acceptance gates in `docs/TABLETOP_P4H_PRIVATE_STAGING_PREP.md`. A
browser practice win does **not** satisfy those requirements.

## Safe rollback

Remove the practice route and links through a reviewed Git revert or Vercel
production rollback. This deletes no records because the practice creates none.
Do not reset production Auth, SQL, migrations or narrative game data.
