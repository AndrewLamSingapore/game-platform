# Living Worlds — P4H private staging preparation

**Status:** source/preflight preparation only. No hosted staging project is
commissioned by this change. No production SQL, Edge deploy, Vercel variable,
cost-bearing resource, public route or paid subscription is modified.

## Why this phase follows P4G

P4G has already exercised actual desktop/mobile Chrome → guest GoTrue →
PostgREST → Deno Edge → PostgreSQL in one **disposable** CI stack. P4H adds
the release boundary needed before any persistent hosted staging deployment.
It does not substitute for hosted acceptance or a production launch.

The future staging instance must be **a new, dedicated Living Worlds project**,
never the existing Living Worlds live database or the separately owned ORQEVIA
database. A new project, its cost, retention and region require an explicit
owner choice before commissioning.

## Four independent opt-in gates

| Gate | Required condition | Unsafe default |
|---|---|---|
| Vercel environment | `VERCEL_ENV=preview` and `VERCEL_GIT_COMMIT_REF=private-tabletop-staging` | Any other preview/production branch stays read-only |
| Backend identity | Exact `LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF` and matching `GAME_SUPABASE_URL=https://<ref>.supabase.co` | Unknown, existing production/ORQEVIA, or mismatched refs rejected |
| Client credential | Staging-only `GAME_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…` | JWT, private service-role and secret keys rejected |
| Release switch | `LIVING_WORLDS_TABLETOP_STAGING_ENABLED=true` only after commissioning | Unset/false gives the read-only sample |

The published `/tabletop/` stays read-only; staging is only entered by an
allow-listed Vercel deployment host and explicit `?play=staging`. Neither an
ordinary pull request preview nor a production URL can activate gameplay.
The branch is a test deployment branch, **not** a new canonical product source.

## Future operator sequence — NOT EXECUTED

1. **Owner and budget:** explicitly approve an independent staging project,
   region, data retention, any charge, and approved tester list. Record the
   immutable new project ref and ensure the two existing projects are never
   proposed as targets.
2. **Private access first:** enable Vercel deployment protection for the staging
   preview and confirm only authorized testers can open it. An anonymous
   Supabase game login does **not** protect a leaked preview URL by itself.
   Verify this access control *before* adding any user data.
3. **Isolated SQL:** use the repo's [fresh-install](FRESH_INSTALL.md) manifest to
   stage the deterministic history in a fresh temporary workspace. Independently
   verify target identity, empty migration ledger, lack of unrelated objects,
   backup/recovery path, and provenance. Apply migrations to that one reviewed
   **empty** staging database only; never run `db reset` on hosted data, reuse
   the colliding original `0004` migration directory, or repair history to
   conceal conflicts.
4. **Auth and Edge:** enable anonymous sign-ins *on staging only*, inspect
   grants/RLS and Supabase security advisors, and deploy only `tabletop-action`
   with JWT verification. Configure `ALLOWED_ORIGIN` to the single exact
   protected preview origin. Test preflight/OPTIONS, authorized turns, unrelated
   origins, spectator access, direct RPC denial and sanitized logs. Do not
   expose a service-role key in a browser or Vercel public config.
5. **Branch-specific preview configuration:** set only the reviewed
   `private-tabletop-staging` branch's Preview variables. The following values
   are operator inputs — do not commit or paste credentials in chat/logs:

   ```text
   LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF=<new independent 20-char ref>
   GAME_SUPABASE_URL=https://<the same ref>.supabase.co
   GAME_SUPABASE_PUBLISHABLE_KEY=<only that project's sb_publishable_ key>
   GAME_SUPABASE_FUNCTION_REGION=<staging region, optional>
   LIVING_WORLDS_TABLETOP_STAGING_ENABLED=false
   ```

   `VERCEL_ENV` and `VERCEL_GIT_COMMIT_REF` are Vercel system metadata; do not
   override them. Do not configure these values globally for all Preview
   branches or for Production. Set the **true** switch only after the checks
   below have passed. No release job automatically flips it.
6. **Offline preflight:** on an operator-controlled machine, set the same
   candidate public values plus `VERCEL_ENV=preview`,
   `VERCEL_GIT_COMMIT_REF=private-tabletop-staging`,
   `LIVING_WORLDS_TABLETOP_PREVIEW_URL` to the generated
   `https://living-worlds-…-andrew-lam-singapore.vercel.app/tabletop/?play=staging`,
   and `LIVING_WORLDS_TABLETOP_ALLOWED_ORIGIN` to precisely that URL's origin.
   Keep the switch disabled. Then run:

   ```sh
   npm ci
   npm run preflight:tabletop-staging
   ```

   This checks **only static configuration**, prints diagnostic codes without
   credential values and makes no network call. A PASS does **not** prove the
   hosted project is empty, protected, healthy, or deployed.
7. **Private acceptance:** deploy the reviewed preview build, complete the
   checklist below with actual HTTP, Auth, database and browser evidence, and
   rehearse rollback. Turn on the preview-only flag with an explicit owner
   release decision, verify the expected branch/build, then re-test with an
   approved test account. A Vercel redeploy may be needed for new variables.

## Hosted acceptance — all required before private beta

- [ ] Correct project/organization/region confirmed; independent backup,
      billing cap/alerts, RLS advisors and empty-install provenance recorded.
- [ ] Preview deployment protection challenged from an unauthorized browser;
      denied, with the protected hostname recorded.
- [ ] Wrong branch, ordinary PR, production alias and feature-off preview
      remain read-only; `/tabletop/` remains unlinked and `noindex`.
- [ ] Two different guest identities create isolated campaigns, save and reload;
      non-owner/spectator cannot access private hand, deck or mutate sessions.
- [ ] Exact replay after a dropped reply, simultaneous revisions, stale token,
      expired session and temporary offline/reconnect all give safe UI states.
- [ ] Complete winning route, third-night defeat and restart; desktop keyboard,
      touch-screen hardware, screen reader and narrow viewports validated.
- [ ] Logs contain no API secrets/private cards. Edge rejected unknown origins.
      Backup restore and feature-off rollback observed against staging.
- [ ] Authorized owner signs off on a **private beta** only; production/public
      changes remain a separate release decision.

## Fast rollback

First set `LIVING_WORLDS_TABLETOP_STAGING_ENABLED=false` on the restricted
preview branch and redeploy if necessary. This restores sample-only gameplay;
leave staging data, migration ledger and evidence intact for forensic review.
Do not delete databases, wipe Auth users, roll back SQL, change production
environment variables or promote the preview while investigating.

Supabase's current environment guidance supports distinct staging and
production projects with GitHub-driven migrations. The repository deliberately
continues pinning CLI **v2.121.0**: the November 2026 CLI v3 update changed
the default targeting behavior; upgrade only in its own reviewed PR.
