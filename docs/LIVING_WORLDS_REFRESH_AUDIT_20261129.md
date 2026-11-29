# Living Worlds — refresh and retirement audit

**Date:** 29 November 2026  
**Repository baseline:** `AndrewLamSingapore/living-worlds` main `d5c61763d17984162b69e959bab6b727a6a30b4c`  
**Scope:** presentation, current deployment identity, backend safety, retired identifiers and the first playable tabletop release path.

## Verified baseline

| Surface | Observation | Decision |
| --- | --- | --- |
| GitHub | `AndrewLamSingapore/living-worlds` at the commit above; P1 rules, P2 preview and P3 persistence source merged | Keep the one canonical repository and preserve Git history |
| Vercel | `living-worlds`, project `prj_qChRa1e7NSvFYbaovNgHk8NxxKpn`; deployment `dpl_G6jhJdgFxWDsmZHqcqaFR6JnfiDR` reported `READY` on `main` | Preserve the canonical public hostname `https://living-worlds-andrew-lam-singapore.vercel.app/` |
| Supabase | Live project `vtrfgckzpjgtmqsnumur`, Singapore `ap-southeast-1`, `ACTIVE_HEALTHY`; its dashboard display name still reads **Game Platform** | Rename **display label only** to `Living Worlds Production` when dashboard access is available. Do not create another database or change the project reference, keys, regions, users or history |
| Available projects | Two active projects appeared in the connected organization; the other has a separate identity and must not be assumed unused | No new paid staging resource, reuse or deletion without a verified owner decision |
| Tabletop | `/tabletop/` is still an unlinked, `noindex`, read-only interface preview. P3 schema and Edge source are merged but **not applied or deployed** | Do not claim playable/saved sessions until staged hosted E2E evidence exists |

## Refresh actions in this change

- Replace the publicly linked pre-rename video showcase with a modern **Living Worlds** story/art and tabletop preview page using existing original assets. Keep a clear narrative prototype versus tabletop preview distinction.
- Update the main story page's showcase link text so it no longer promises recordings that are no longer promoted.
- Add regression checks for current public imagery, the current canonical hostname and truthful tabletop release messaging.
- Remove the now-unreferenced `preview-media.mjs` playback controller; it no longer has any active video elements or imports and remains recoverable in Git history.
- Add a narrowly scoped Vercel redirect from the dated archived capture path to the current showcase. This keeps old direct media URLs out of the public runtime while retaining source and Git provenance; it does not redirect other `/assets/` content.
- Retain the original video captures, captions, transcripts and provenance in versioned source as historical evidence. They contain embedded retired branding; they are **not** re-recorded, re-captioned or represented as current public media. Do not delete evidence or pretend new branding exists inside those video files.

## Source identifiers retained intentionally

The following references contain historic or **cross-product contract** identifiers, not approved current product branding. Blind renaming would break consumers or ledger integrity:

- Original SQL migration filenames, the pinned 29-input staged baseline, recovery scripts and recorded audit files (including two historical `0004` filenames).
- `game_platform_loaded`, `game-platform-last-visit`, `window.gamePlatformTrack`, `gp-loaded`: existing telemetry/storage compatibility. The event name is constrained by historical database SQL; a rename requires a migration and downstream analytics plan.
- Contract enum `source: game-platform` in `contracts/`, generated schema and portfolio simulation, and `api/authority-evidence`'s established upstream URL/schema. Changes must be coordinated in the owning external contracts, not invented locally.
- Archived product captures inside `assets/previews/live-capture-v2-20261024-45a79efc/` with the old visible product label. Public HTML must not promote them as current video assets, and the Vercel configuration redirects their old public asset URLs to the current showcase.

## Live Supabase security advisor snapshot

The read-only advisor reported the following **warnings**, which are review items rather than proof of exploitability:

1. `public.prime_publish_report` is flagged as an `anon`-executable `SECURITY DEFINER` function. Its definition is **not found** in this repository's tracked migrations; resolve live owner/source definition and current intended callers before changing grants. [Supabase remediation](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable).
2. Six `authenticated`-callable `SECURITY DEFINER` functions were flagged (`admit_game_narration`, `prime_identity`, `prime_publish_report`, `reserve_cinematic_job`, `retry_cinematic_job`, `transition_cinematic_job`). Some may intentionally enforce their own actor checks; review each signature, body, runtime caller and least-privilege grants in isolated staging. [Supabase remediation](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).
3. Six tables show `RLS Enabled No Policy` at `INFO`: `combat_kill_rewards`, `creature_catalog`, `game_narration_limits`, `prime_publishers`, `spell_catalog`, `starter_world_blueprints`. These may be intentionally deny-by-default; verify intended service versus browser grants. [Supabase guidance](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
4. Anonymous sign-in access policies are flagged on numerous user/campaign tables. The current public guest mode **intentionally** uses signed-in anonymous identities (Postgres `authenticated` role); do not disable guest sign-in or strip ownership/membership policies to silence a lint. Validate actual `auth.uid()` and role predicates against multiple test accounts.
5. Leaked password protection was flagged. Review Auth configuration and relevance to current anonymous access before deciding on a change. [Supabase guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

These observations were made read-only on the **live** project. **No SQL, Auth configuration, Edge deployment, secrets, role grants, player records or project billing were modified** as part of this sweep.

## Release order — the best way forward

1. Keep the source UI preview isolated while building a stage-only interactive controller and complete guest workflow. Never mutate a client-supplied game snapshot authoritatively.
2. Provision a separate, explicitly approved **Living Worlds Staging** backend. Because two active projects are currently present and Free project limits apply, check pricing and obtain permission **before** provisioning or repurposing anything.
3. Use the pinned `docs/FRESH_INSTALL.md` staged migration path on an empty target; apply and test the P3 migration, Auth/JWT, four-table visibility, anti-replay/CAS and outsider/spectator denial.
4. Rehearse backup/restore and safe code rollback on staging, then complete 320/390 px mobile, keyboard, legal-action, victory, loss, and reload acceptance. Preserve the original narrative campaigns.
5. Only then schedule a reviewed live Supabase migration and Edge function deployment, verify the canonical Vercel release, and deliberately link Tabletop Mode as playable.

**Classification:** public showcase media links are verified outdated and refreshed; historical artifacts and contract identifiers are preserved; live project display naming is pending access; privileged-function advisory findings need investigation; production tabletop deployment remains **NO-GO** pending staging evidence.
