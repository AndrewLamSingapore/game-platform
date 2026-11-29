# Living Worlds — P4C authenticated staging handoff

**State (29 November 2026): source-only, NOT commissioned, NOT hosted-playable.**
This change prepares the existing original Ashen Gate game for real guest Auth,
campaign creation/discovery, P3 Edge actions, saved session discovery, refresh,
duplicate-request replay and stale-revision reconciliation. It **does not**
create a staging project, configure a Vercel preview, run new SQL, deploy an
Edge Function, charge a subscription, or enable production gameplay.

## Security and rollout architecture

| Surface | P4C behavior | Boundary |
|---|---|---|
| Production `/tabletop/` | The six read-only samples | No authenticated tabletop actions, no discoverable public link, `noindex` |
| Local `127.0.0.1:8766/tabletop/?play=local` | Disposable in-memory fixture | Never a real account, never persistent, loopback only |
| Vercel *preview* `.../tabletop/?play=staging` | Authenticated staging UI after independent commission | Exact preview-host pattern **and** explicit query **and** preview-only server flag; otherwise sample fallback |
| `api/tabletop-staging-config` | Returns only staging URL + publishable key | 404 unless `VERCEL_ENV=preview`, explicit enable flag and non-production Supabase project |
| Supabase `tabletop-action` | JWT-verified P3 Edge actions and private-state RPCs | Must be deployed on separate staging project only after SQL and security gate; service key never enters browser |

Only **preview-scoped** environment settings may activate staging:

```text
VERCEL_ENV=preview                              # set by Vercel, not manually overridden
VERCEL_GIT_COMMIT_REF=private-tabletop-staging   # Vercel system branch; other previews disabled
LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF=<new independent 20-char ref>
LIVING_WORLDS_TABLETOP_STAGING_ENABLED=true      # explicit, after commission
GAME_SUPABASE_URL=https://<independent-staging-ref>.supabase.co
GAME_SUPABASE_PUBLISHABLE_KEY=<staging publishable key>
GAME_SUPABASE_FUNCTION_REGION=<staging region, optional>
```

The exact production Supabase project is rejected by both the server config
and the browser staging service. Use a genuinely independent project, not a
different schema or test campaign inside the production database. Existing
preview credentials, if any, must be reviewed against the project identity.
Leave the feature flag unset until the independent project, backup path,
migration history and cost/budget have been approved.
The P4H [private staging preparation](TABLETOP_P4H_PRIVATE_STAGING_PREP.md)
adds the exact branch/ref guard and offline commissioning preflight. The
feature flag is **false** throughout preparation; the table above describes
the *eventual* commissioned activation, not today's environment.

## Guest → saved adventure

1. The staging-only browser module asks Supabase Auth for a verified user;
   if none exists, it uses anonymous sign-in and verifies the new user.
2. The owner discovers only their own campaigns and picks the latest one with
   `world_state.tabletop_mode = ashen-gate-broken-seal`. It **never** repurposes
   or updates an ordinary narrative campaign.
3. It discovers only that owner's `tabletop_sessions`, preferring an active
   session, otherwise the latest finished one. An owner with no tabletop
   campaign sees **Start adventure**; clicking it explicitly creates one.
   Campaign membership is established by the existing campaign bootstrap.
4. START, SNAPSHOT, MOVE, PLAY_CARD, END_TURN and RESTART all use
   `src/tabletop/api-client.js` with a **fresh Supabase Auth token**, the
   publishable key, and the authenticated P3 Edge endpoint. The server alone
   computes rules and commits saved state.
5. Browser storage contains only actor-scoped campaign/session routing IDs
   and any pending action envelope. It contains **no tabletop hand, deck,
   response snapshot or P3 service key**. The Supabase Auth client independently
   persists its own login as configured by the SDK.
6. A lost HTTP reply leaves its exact client request UUID pending. The player
   must use **Retry pending action** before sending a different action. A
   changed account fails closed, and a stale revision reloads authority.

### Safe commissioning order — future gated work

1. Confirm independent Supabase project reference, organization, budget,
   region, data retention, and non-production credentials with the owner.
2. Follow [fresh install](FRESH_INSTALL.md) and the [P3 security gate](TABLETOP_P3_SECURITY.md)
   to reproduce the historical migration baseline, then apply the additive
   tabletop schema **only to verified empty staging**.
3. Enable anonymous sign-ins **only on staging**, configure appropriate
   rate/abuse limits, and review SQL grants, `SECURITY INVOKER`/RLS,
   anonymous-user role mapping, private schema and actual transaction isolation.
   Use security advisors. Anonymous Supabase Auth users carry the
   `authenticated` database role, so never treat that role alone as ownership.
4. Deploy **only** `tabletop-action` to that staging project. Configure exact
   allowed preview origin(s), ensure JWT verification through `auth.getUser`,
   test request timeouts and inspect logs for accidental private-state data.
5. Set the Vercel *preview* settings above, test the preview URL and remove
   the flag again if any security or migration check fails.
6. Test two independent anonymous users and the SPECTATOR and non-member roles:
   no cross-user snapshot or private hand; no direct client writes to RPCs or
   protected tables. Test same-revision racing writes and duplicated UUIDs.
7. Exercise the full win/loss path and reload on desktop, mobile and keyboard;
   rehearse dropped replies, session expiry, backup/restore and code rollback.
8. **Separately** review owner acceptance before any production database,
   function or public navigation change. No automatic rollout is configured.

## Local automated evidence

```sh
npm ci
npm run test:tabletop
npm test
npm run test:brand
```

`tests/tabletop-staging.test.mjs` validates environment gates, real-shaped
anonymous sign-in and campaign APIs, existing-game discovery after reload,
server-confirmed play, refreshed JWTs, ambiguous-result retries and fail-closed
loss of auth through the actual P3 HTTP handler with injected fixture RPCs.
These are **mocked Supabase Auth/Data API integrations**, not evidence of
hosted RLS, Edge deployment, mobile visual QA or live persistence.

**Release decision: source ready for review, hosted staging and production NO-GO.**

For real PostgreSQL RLS/concurrency/receipt checks on synthetic users in the
existing disposable CI recovery database, see [P4D Postgres gate](TABLETOP_P4D_POSTGRES_GATE.md).
The next isolated local stack verifier is [P4E Auth/Edge gate](TABLETOP_P4E_AUTH_EDGE_GATE.md).
