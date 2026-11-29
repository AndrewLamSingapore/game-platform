# Living Worlds — P4D disposable PostgreSQL verification

**Scope:** Real PostgreSQL transactions and database RLS with synthetic guest
identity claims. This is deliberately a **source/CI safety milestone**. It is
not a hosted beta or a real GoTrue-JWT/Edge browser acceptance receipt.

## Why the existing recovery environment

The owner has two active Supabase Free projects: the live Living Worlds
database and a separately used **ORQEVIA** Stable Spine/telemetry backend.
Neither is disposable, and neither is a staging target. This P4D extension
reuses the existing GitHub Actions `schema-recovery` job and its pinned,
labelled disposable PostgreSQL 17/pgvector container; it never accepts a
database URL, project ref, password or command-line target.

The execution workspace does not expose Docker or Supabase CLI. Therefore
the **actual PostgreSQL results must come from the existing GitHub CI job**;
local Node-only tests cannot certify them. The P4D suite is invoked *inside*
`scripts/schema-recovery.mjs`, after the fixture database's historical
compatibility and migration reconstruction and before the restore snapshot.

## Newly asserted properties

1. Service-only START and owner-specific SNAPSHOT return the full canonical
   server-generated hand/deck; same `client_request_id` returns an exact reply.
2. Outsiders and SPECTATOR users cannot start or privately read a tabletop
   session. Active campaign members can inspect only its sanitized public board.
3. Authenticated/anonymous database roles cannot call the service-only RPCs,
   change a tabletop session directly, or select private hand/deck tables.
4. Two independent PostgreSQL connections submit different valid moves at
   revision 0 **concurrently**. The row lock permits exactly one commit; the
   other fails stale, and no second event appears.
5. A duplicate request ID returns its original receipt without advancing
   revision. Three nightfalls, then RESTART, persist a valid loss and second
   attempt with monotonic revision and six private receipts/events.
6. Existing disposable `pg_dump` / `pg_restore` verifies that the recovered
   database still contains exact state, receipts and member-scoped public access.

These checks use only fake UUIDs inside short-lived PostgreSQL container
storage. No production data is copied; the container is removed by the
existing labelled cleanup, and its test network (when commissioned) is removed.

## Verification commands

```sh
npm ci
npm test
npm run test:tabletop
npm run test:brand
```

On a machine/runner with Docker and the pinned Supabase CLI **v2.121.0**:

```sh
npm run test:schema-recovery
npm run test:fresh-install
```

The existing GitHub `Living Worlds Quality` workflow runs both of the latter.
It uses an isolated PostgreSQL image and a fresh-install staging directory.
Review the workflow job logs for the P4D PASS markers; a skipped or unavailable
container means **P4D Postgres verification is unverified**, not passed.

## Remaining release gates

- A real disposable **local Supabase Auth + PostgREST + Edge Functions** stack
  with distinct GoTrue-issued anonymous JWTs and verified authorizations is
  addressed by the follow-on [P4E Auth/Edge gate](TABLETOP_P4E_AUTH_EDGE_GATE.md).
  The PostgreSQL `auth.uid()` fixture here is not a substitute for that evidence,
  and neither gate asserts token revocation after ordinary sign-out.
- Test server isolation, CORS/Origin, actual host-only config, rate limits,
  cross-user hand privacy, session expiry, mobile/keyboard gameplay and the
  complete win/loss/reload experience on that stack.
- Only after these pass should the owner approve a separate hosted staging
  project and any associated costs. Existing hosted project identities,
  production schema, API functions and public `/tabletop/` are unchanged.

**Deployment boundary: do not deploy tabletop-action or tabletop SQL to
production and do not reuse ORQEVIA infrastructure as staging.**
