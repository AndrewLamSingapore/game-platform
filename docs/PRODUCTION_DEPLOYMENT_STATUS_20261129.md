# Living Worlds — production deployment and release gates

**Observed:** 29 November 2026 (UTC)  
**Owning source:** `AndrewLamSingapore/living-worlds` `main` at `ceb669600a588b962ac105e3e1e72773886f3e1c`  
**Canonical production site:** <https://living-worlds-andrew-lam-singapore.vercel.app/>  
**Scope:** recorded deployment observations, not a blanket declaration that every development feature is live.

## What is live

| Component | Observed state | Meaning |
| --- | --- | --- |
| Vercel `living-worlds` production | `READY` deployment `dpl_9E2pBxuEQ9ta6porzvf4n5vqwPGV`, exactly linked to `ceb6696` | Current main source is already published by the Git integration. |
| Public narrative landing page | `GET /` returned HTTP **200** | Public guest RPG entry point is served. This HTTP probe alone is not a live user gameplay or persistence test. |
| Story/art and tabletop showcase | `GET /tabletop/` returned HTTP **200** | The original six-region interactive **inspection** preview is publicly served. It does not submit gameplay actions or save progress. |
| Production configuration endpoint | `GET /api/health` returned HTTP **200**, `ok: true`, `product: living-worlds`, `revision: ceb6696` | Browser backend and optional relay appear configured. Health explicitly declares `health_scope: configuration` and **does not prove end-to-end narration or portfolio delivery**. |
| Living Worlds Supabase | Project `vtrfgckzpjgtmqsnumur` in Singapore reported `ACTIVE_HEALTHY` | Existing guest campaigns and production data remain in their sovereign database. Do not create a second canonical backend. |
| Narrative Edge Functions | `game-action`, `gm-turn` and `join-campaign` listed as `ACTIVE`, with JWT verification enabled | Existing narrative service endpoints are deployed; no claims about unobserved player transactions. |

## Not yet released

The live database does **not** contain `public.tabletop_sessions` or `private.tabletop_player_state`. The live Edge Function inventory does **not** contain `tabletop-action`. Consequently **Tabletop Mode is not a live playable or saved game**. Publishing source to GitHub or Vercel cannot substitute for its necessary SQL, Auth and Edge rollout.

The local/CI milestones P1 through P4G demonstrate deterministic rules, a read-only interface, server-oriented persistence source, local gameplay and an isolated end-to-end browser → Auth → Data API → Edge → PostgreSQL flow. They are not a hosted production acceptance receipt. P4H only prepares a protected preview and an independent staging project requirement; it does not commission one. Refer to [P4H preparation](TABLETOP_P4H_PRIVATE_STAGING_PREP.md) and the [implementation blueprint](TABLETOP_IMPLEMENTATION_BLUEPRINT.md).

## Release decision

- **GO:** Keep the existing narrative guest preview, original artwork/story pages and tabletop inspection preview deployed on the canonical domain. Publish source-only documentation, accessibility fixes and other changes through passing GitHub checks and a verifiable Vercel production commit.
- **NO-GO:** Applying the new tabletop SQL migration, deploying `tabletop-action` to the live backend, enabling authenticated tabletop play publicly, reusing ORQEVIA's separate backend as game staging, or weakening RLS/guest isolation to speed up a demo.
- **Required owner choice:** Approve a **new, independent Living Worlds staging Supabase project** and its region, billing/limits, retention, access policy and protection plan. The two currently active projects are already assigned; no new cost-bearing project or paid plan was created by this audit.
- **Next technical gate:** Commission protected staging, install the verified baseline plus P3 schema on an **empty** staging database, deploy the JWT-checked action Edge Function to staging, rehearse two guest identities and outsider denial, retry/rollback and backup restore, and complete desktop/390px/320px acceptance. Only then separately review a production migration and public release switch.

## Other naming and security observations

- The existing live Supabase project still had an outdated **dashboard display label** at the time of the audit. It should be changed to **Living Worlds Production** through authenticated project settings, preserving its immutable reference, region, data and keys. Dashboard authentication was not available in this execution context; the label was **not** changed.
- Historical machine identifiers and a legacy privileged report RPC must be retired according to the [ORQEVIA technical-interface register](ORQEVIA_LEGACY_CONTRACT_RETIREMENT.md), not through blind renaming or deletion of live data.

**Change boundary:** This status document is informational. The read-only live checks changed no production SQL, Auth, Edge deployments, environment keys, billing, player records or credentials.
