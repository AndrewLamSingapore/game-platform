# Living Worlds — Tabletop P3 persistence and security gate

**Status (29 November 2026):** implementation in source; **not migrated, not deployed, not playable**. The `/tabletop/` route remains the independent P2 read-only six-checkpoint preview. The existing narrative experience, data and deployed functions are unchanged by this work.

## What this change provides

- `20261129111053_tabletop_sessions_v1.sql` is one **additive** CLI-generated migration with no updates/deletions to narrative tables or historical migration identities.
- `tabletop-action` is an isolated Supabase Edge Function that verifies the caller's JWT with `auth.getUser(token)` and invokes service-only RPCs. There is no browser-accessible service-role key.
- A sole campaign member in an active `OWNER`, `GM` or `PLAYER` role owns one solo tabletop session. `SPECTATOR`, outsiders and the `anon` database role cannot start or retrieve that session's private state.
- `tabletop_sessions` holds a **sanitized public** board snapshot and exposes member-only `SELECT`; `tabletop_events` stores public-only event details. Neither is client-writable. The hand, shuffled deck, discarded cards, complete history and per-request reply receipts live in `private` tables, inaccessible through ordinary browser table grants.
- Every action is computed from the saved state with the versioned deterministic rules. `tabletop_commit_action` atomically locks the session row, rechecks campaign membership, tests `expected_revision`, updates public/private state, appends one event and stores the exact response receipt. All writes roll back together on failure.

P4C now supplies source-only preview-gated browser buttons, guest/campaign
onboarding and session recovery; these are **not yet commissioned against a
real staging project**, so authenticated live play is still unverified. See
[P4C staging handoff](TABLETOP_P4C_STAGING_HANDOFF.md).

## Wire contract

Endpoint, once deployed: `POST /functions/v1/tabletop-action`, `Authorization: Bearer <Supabase JWT>`, `apikey: <publishable key>`, JSON body, from an allow-listed `Origin`. An unauthenticated request, unrecognized operation or unknown action field is rejected. State from the browser is never accepted as the next saved state.

Start:

```json
{"operation":"START","campaign_id":"<uuid>","client_request_id":"<uuid>"}
```

Resume (no mutation):

```json
{"operation":"SNAPSHOT","session_id":"<uuid>"}
```

Move; `PLAY_CARD`, `END_TURN` and `RESTART` use the same envelope:

```json
{"operation":"ACTION","session_id":"<uuid>","client_request_id":"<uuid>","expected_revision":0,"action":{"type":"MOVE","destination":"lantern-market"}}
```

Successful replies are `{ session_id, revision, state, event? }`. For the authorized owner, `state` includes their private hand and deck order; **never broadcast, cache publicly or log this response**. Session IDs and client request IDs must be stable across retries. A repeated request ID returns the exact previously committed result, even if the current session has advanced. A *different* request ID at a stale revision fails with HTTP 409; after a network failure first retry the same ID or call `SNAPSHOT` and reconcile. `START` with a new request ID while an active session exists returns 409, not a second session. An already finished session can be restarted by action, which preserves a monotonic revision.

## Local verification and constraints

```sh
npm ci
npm run test:tabletop
npm test
npm run test:brand
```

The persistence unit tests cover request grammar, replay, authorization boundaries, stale revisions, illegal actions, terminal/restart recovery, HTTP auth/CORS and the browser transport. The SQL was independently executed in disposable PostgreSQL-compatible PGlite with a scoped `service_role`; that is an early smoke test, **not proof of hosted Auth/PostgREST or a real concurrent transaction**.

Use the established `npm run stage:fresh-database -- <empty-staging-output>` and `docs/FRESH_INSTALL.md` process to reconstruct the historic baseline and include this new timestamped migration. The repository's `schema-recovery`/`fresh-install` checks must also pass in their disposable Docker test database when available. Pin the tested Supabase CLI **v2.121.0** for this path; the existing migration history contains two historical `0004` filenames, so do not run the original migrations directly against a fresh target or rewrite them.

## Required hosted staging rehearsal — not yet performed

1. Provision and verify an **independent, empty Supabase staging project** and its project ID, region, data-retention policy, secrets, budget and backup process. The existing live Living Worlds project is **not** a staging target. Do not apply this migration to production merely to make an endpoint work.
2. Use a reviewed fresh-install output and project-specific secure credentials. Check the staged migration manifest, hash provenance, project identity and that the target is empty before running `supabase migration up` against it. Never put database passwords in a PR, logs or shell history.
3. Apply the new migration in that isolated target. Verify `pg_proc` ownership/security mode/EXECUTE grants, Data API grants on all four tables, `FORCE ROW LEVEL SECURITY`, and that `anon`/`authenticated` cannot invoke the write RPCs. Run Supabase security and performance advisors.
4. Deploy **only** `tabletop-action` to staging with the staging project URL, publishable key and server-side service key configured by the hosting platform. Verify `ALLOWED_ORIGIN` matches the test frontend. Check Edge function logs for accidental tokens, player deck data or secrets. Never expose the service key to Vercel browser code.
5. Exercise real signed-in guest accounts in different campaigns and roles: OWNER/GM/PLAYER, SPECTATOR, unrelated member and unauthenticated. Attempt direct Data API writes and RPC calls using only a guest JWT, deliberate session-ID guessing, stale concurrent mutations, duplicate/reordered requests and malformed payloads. Confirm forbidden access does not disclose private state.
6. Rehearse successful move/card/end-turn/restart and reload recovery; read the public table as another campaign member and confirm absence of hidden hand/deck fields. Use two simultaneous actions at the same expected revision and prove exactly one event advances. Repeat with a dropped response and the same UUID.
7. Record a **backup/restore** of the isolated test data into a second disposable target and validate the session/event/receipt counts and state. Rehearse a code rollback that leaves compatible additive schema and saved data in place. No destructive SQL down-migration is prescribed for a populated project.
8. Only after owner acceptance and a reviewed deployment checklist, schedule the separate live migration/Edge rollout. Keep `/tabletop/` unlinked until P4's full original narrative regression and mobile/keyboard acceptance have passed.

## Explicit no-go conditions

- No isolated staging project, staged recovery result, role-negative access tests or restore rehearsal.
- Failed historical migration compatibility test, security advisor warning affecting these objects or unsanitized public snapshot.
- Unverified real JWT authentication, lack of transactional conflict proof, lost receipt under retry, or a leaked service key/private state.
- No complete guest onboarding → saved action → reload → terminal win/loss UX on desktop and mobile.

**Current deployment decision: NO-GO for live SQL and live Edge publication.** Source can be reviewed and merged independently. The Living Worlds brand and narrative experience remain the sole deployed product.
