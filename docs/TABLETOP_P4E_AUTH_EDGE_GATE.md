# Living Worlds — P4E isolated Auth, Data API and Edge gate

**Purpose:** prove the original *Ashen Gate* tabletop turn path with real
Supabase-issued anonymous JWTs, PostgREST row-level security and the real Deno
`tabletop-action` entrypoint. This is a disposable **local CI integration gate**,
not a hosted staging project or public beta.

## What runs

The `tabletop-auth-edge` job in the existing `Living Worlds Quality` GitHub
workflow uses pinned Supabase CLI v2.121.0 on a disposable GitHub-hosted runner.
`scripts/tabletop-auth-edge-ci.mjs` creates a random temporary directory and
reconstructs the existing pinned **empty-database-only** migration baseline
through `stageFreshDatabase`. It copies the repository's current Edge Function
sources into that temporary directory and enables anonymous Auth **only in
that local config**. It then starts the local Supabase stack, serves the actual
`tabletop-action` function, runs its tests and stops/removes the local stack.

The verifier refuses any API hostname except `127.0.0.1`, accepts no target
arguments, rejects publishable/secret-key aliases, clears configured remote
Supabase tokens for child CLI processes, and does not print JWTs, database
passwords or private hand/deck payloads. The process-only service-role key is
used to create a synthetic spectator membership, not sent to a browser.
**The two existing Free projects — Living Worlds and ORQEVIA — are out of
scope and are not targets.**

## Required observed PASS evidence

1. Three distinct GoTrue anonymous users receive actual JWTs, independently
   verified by `auth.getUser`.
2. An authenticated owner creates a specially tagged tabletop campaign through
   real PostgREST, leaving an existing narrative campaign untouched, and starts
   a saved game through real Edge RPCs.
3. Outsider and spectator tokens cannot read private state; spectator RLS can
   read the sanitized public board. Direct client writes and private RPC calls
   fail, and tampered JWTs are rejected by the HTTP gateway.
4. Two simultaneous authenticated Edge actions at one revision yield exactly
   one committed move; the other is stale. The winner's request UUID replays
   the original receipt.
5. A new browser-service controller reloads the real saved session; three
   nightfalls, defeat and restart preserve a monotonic revision and private
   storage boundary.
6. The real Edge HTTP boundary permits an allowed localhost browser-origin
   request and denies an untrusted-origin request with `origin_forbidden`, no
   private data and HTTP 403. The local Supabase API gateway may normalize the
   downstream `Access-Control-Allow-Origin` response header to `*`, so header
   echo alone is **not** used as evidence of authorization or CORS protection.

Only a completed successful CI job with all `PASS P4E` markers establishes
this evidence. Source tests alone **do not** establish runtime success.
The same CI stack now also runs the follow-on
[P4G joined real-browser gate](TABLETOP_P4G_BROWSER_AUTH_GATE.md) before cleanup.

## Run on a Docker-capable machine

```sh
npm ci
npm run test:tabletop
npm run test:tabletop-auth-edge
```

The integration script must have access to the `supabase` CLI **v2.121.0**
and Docker, and can take several minutes to download images on its first run.
It accepts no remote database URL and no live credentials. `npm test` still
runs its fast deterministic tests without starting Docker.

## Remaining beta conditions

- The P4E assertions use the actual P4C browser *service/controller* in Node
  with a strictly intercepted local fetch. The [P4F browser gate](TABLETOP_P4F_BROWSER_GATE.md)
  separately tests the in-memory game in Chrome. P4G adds an actual Chrome page
  joined to this isolated Auth/Data API/Edge stack. None of these is a hosted
  staging deployment. The application intentionally rejects localhost URLs in
  its staging configuration; that production restriction is not weakened for CI.
- Test mobile/desktop visual play, keyboard use, expired sessions, network
  interruptions, and code rollback on a commissioned independent staging
  project before owner acceptance. Browser tokens must remain publishable-only.
- Existing public `/tabletop/` stays read-only, unlinked and `noindex`.
  Production SQL, Edge deployment and public navigation are not activated.
- Any separately hosted staging project, additional cost or modification of
  existing production infrastructure requires a separate scoped decision.

**Release decision: local Auth/Edge acceptance depends on observed CI; hosted
playable staging and public beta remain NO-GO.**
