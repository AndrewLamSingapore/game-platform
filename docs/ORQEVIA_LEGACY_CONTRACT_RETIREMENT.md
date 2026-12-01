# ORQEVIA legacy interface retirement — Living Worlds consumer

**Audit date:** 29 November 2026  
**Current product names:** **ORQEVIA** (shared orchestration) and **Living Worlds** (game).  
**Scope:** This document tracks technical compatibility retirement. It does not revive a former product name or claim a live deployment.

## Applied to the Living Worlds source

1. Pin the complete, generated portfolio-contract suite **3.0.0** from the owning `AndrewLamSingapore/AndrewLamSingapore` `portfolio-contracts/` source, including its six canonical schemas, generated JavaScript validator and SHA-256 manifest. The owner already published ORQEVIA titles and `source: orqevia` for new events. `source: prime` is no longer valid in this suite. The suite deliberately still accepts `source: game-platform` for existing Living Worlds event producers; this is a machine identifier, **not** the current game title.
2. Expose `orqevia_delivery` in `/api/health` as the canonical configuration indicator. The deprecated `prime_delivery` alias was removed after a repository-wide known-consumer search found no active consumers. `health_scope: configuration` remains authoritative: **true is not proof of end-to-end delivery or ORQEVIA acceptance**.
3. Retire the direct predecessor event transport in the Living Worlds client. The old `PRIME_EVENT_URL`, `PRIME_BASE_URL` and `PRIME_SPINE_TOKEN` settings no longer activate delivery; the already-configured Portal relay is the sole supported dispatch path. Do not point it at an invented ORQEVIA endpoint.
4. Keep historical recordings, audit snapshots, SQL migration identities, database rows and Git history unchanged.

## Contract inventory and retirement ownership

| Surface | Current compatibility state | Owning action before deletion |
| --- | --- | --- |
| Portfolio contract suite | Living Worlds now uses the owner's **3.0.0** pinned bundle; `source: game-platform` survives for existing producers | The profile contract owner must introduce a separately versioned event-source migration, not silently edit historical payloads. Regenerate and test ORQEVIA, The Portal and all other consumers before removing the old source value. |
| Legacy direct transport | Disabled in source; only the Portal relay dispatch remains | Retain historical events and audit evidence. Verify production relay receipts; do not restore the retired direct path. |
| Public health response | `orqevia_delivery` is canonical; the deprecated `prime_delivery` alias has been removed | Known repository consumers found: none. External monitors cannot be enumerated from repository search; notify operators of this breaking field removal. |
| Live Supabase private publisher | `public.prime_publish_report(text,jsonb)` and `public.prime_publishers` still exist in Living Worlds' database; security advisor flags anon-executable `SECURITY DEFINER` | The historically recorded owner is The Portal's private report-publish integration (`the-portal` PR #78, September 2026). Reconcile with *current* Portal source, active report producers, grants, digest checks, schemas and retention before planning a reversible SQL/API migration. Do **not** drop, rename or revoke here. |
| Other local historical identifiers | SQL filenames, historical evidence and compatibility telemetry/keys still carry legacy strings | Audit downstream analytics and migration consumers individually. Preserve immutable evidence even after active interfaces retire. |

## Runtime observations and limits

- On 29 November 2026 the live Living Worlds Supabase project (`vtrfgckzpjgtmqsnumur`) contained the outbox and private publisher objects. A read-only aggregate query returned **zero** outbox rows at that instant. This **does not** prove no publisher is active, that no events can arrive later, or that the private report RPC is unused.
- The existing Living Worlds Vercel configuration was observed with `PORTFOLIO_RELAY_URL` / `PORTFOLIO_RELAY_TOKEN` and without the legacy direct-delivery keys. Do not publish their values or assume the downstream relay's successful delivery without independent receipts.
- Current ORQEVIA source and a verified live ORQEVIA host are different things. ABEX runtime acceptance and all external consumer inventories remain **unverified** here.
- No database, credentials, Auth policies, Edge functions, billing, grants, historical evidence or live data were changed by this source refresh.

## Remaining cutover gates

1. **Consumer inventory:** resolve the canonical ORQEVIA ingress and exact active Portal producer route. Search current owning GitHub source, deployment config and observable logs for requests and use of legacy fields. Document public/private callers and expected response contracts without exposing keys.
2. **Dual acceptance:** publish a new, explicitly versioned portfolio contract if changing the `source` identifier. Add the new ORQEVIA route or relay target side by side; cover old/new payloads, idempotency, authorization, timeouts, retries and failures in integration tests.
3. **Staging proof:** use a distinct, owner-approved staging database/host; do not repurpose ORQEVIA's independently owned Supabase project. Validate replay of outstanding outbox and report entries, no unauthorized RPC execution, rollback and recovery.
4. **Observed production cutover:** deploy with exact commit and URL evidence, compare acknowledgments and duplicate suppression, monitor the agreed compatibility window, then remove legacy code/config/fields in a separately reviewable change.
5. **Database retirement last:** only after owner sign-off and verified absence of callers, back up and rehearse rollback before changing RPC grants, renaming/dropping SQL objects or any sensitive records. Keep source migrations and audit history intact.

## Reproducible source verification

```sh
node scripts/portfolio-contract-integrity.mjs
node server/services/portfolioEventClient.test.js
node --test tests/backend-key-safety.test.mjs
npm test
npm run test:brand
```

**Release status (1 December 2026):** The Living Worlds direct predecessor transport and public health alias were removed from source. Production relay receipt validation and the separate private publisher/database retirement remain pending the gates above. A repository-wide search found no known callers of the deleted health alias; outside monitoring consumers remain unverified. Historical records are preserved.
