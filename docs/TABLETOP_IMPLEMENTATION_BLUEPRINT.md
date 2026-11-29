# Living Worlds — Tabletop Mode implementation blueprint

**Status:** P1 rules, P2 read-only UI, P3 persistence source, P4A/B local playtest and P4C staging browser source; **not hosted or deployed** · no publicly playable tabletop session
**Owner:** `AndrewLamSingapore/living-worlds`  
**Source inspected:** `main` at `d6d8ee726968f22e8d522cea9c1ea754da8ebf0f` (29 November 2026)  
**Blueprint date:** 29 November 2026  
**Product principle:** preserve the existing Living Worlds narrative experience, its player data, and the product's sovereign runtime.

## Executive decision

Build **Tabletop Mode** as a separate, original, browser-based RPG inside the existing Living Worlds repository, beginning with a short single-player adventure in **The Ashen Gate**. Reuse the current anonymous Supabase login, campaign membership, world entities, stats, equipment concepts, Vercel deployment and test approach. Introduce a dedicated deterministic tabletop rules engine and versioned session state. Do not wire the existing probabilistic AI narration into the authoritative board-game action path.

The first milestone is **one complete 10–15-minute adventure that can be played, won or lost, and resumed after a page reload**. A polished illustrated board, deck-building, multiplayer, AI commentary and additional worlds follow only after that loop passes acceptance tests.

The tabletop mode is an **original game**, not a reproduction of *Kingdom Come: Deliverance – The Board Game*. Do not copy its maps, text, icons, cards, trademarks, character likenesses, or distinctive illustration assets. Maintain an origin/license manifest for all new visual and audio assets.

### Implementation checkpoint — 29 November 2026

- **P1 merged in PR #66:** the deterministic, versioned Ashen Gate rules and content live in `supabase/functions/_shared/`, with seeded replay and legal/illegal action tests. This is server-ready source, not a deployed action endpoint.
- **P2 interface preview:** `tabletop/index.html`, `tabletop/tabletop.css`, `tabletop/tabletop.js` and `src/tabletop/` provide an original inline SVG board, accessible region and card inspection, quest/HUD panels, six rule-verified sample checkpoints and responsive layouts. The route remains unlinked from the narrative dashboard and declares `noindex`.
- **P3 in source, behind deployment gate:** `src/tabletop/api-client.js`, `supabase/functions/tabletop-action/`, `supabase/functions/_shared/tabletop-service.js`, and the additive CLI-generated migration `20261129111053_tabletop_sessions_v1.sql` implement authenticated protocol, service-only writes, sanitized public records, private saved hands, exact receipts and atomic revision checks. Local tests exercise replay, access and recovery cases. Nothing has been migrated or deployed to live Supabase; see [P3 security/staging checklist](TABLETOP_P3_SECURITY.md).
- **P4A/B local playtest source:** `npm run dev:tabletop` serves the existing original board with server-checked Move, Play Card, End Turn, Refresh, Retry and Restart controls. An isolated Node fixture backend uses P1/P3 code but no live auth, database or keys; tests demonstrate local win/loss, exact replay and reload while the process runs. See [localhost guide](TABLETOP_LOCAL_PLAYTEST.md).
- **P4C staging orchestration source:** a preview-domain/query flag guarded by `api/tabletop-staging-config` prepares anonymous Auth, separate tabletop campaign creation/discovery, owner-scoped saved session lookup, authenticated P3 Edge requests and exact retry recovery. This is tested with injected fixture Auth/Data API, not yet provisioned or validated against hosted staging. See [P4C commissioning handoff](TABLETOP_P4C_STAGING_HANDOFF.md).
- **Still missing for hosted playability:** a verified separate staging database, actual Auth/SQL/Edge and guest/session end-to-end integration, desktop/mobile/keyboard acceptance, restore rehearsal, and owner release approval. The public preview remains sample-only; local fixture buttons and source-only staging wiring do not constitute verified hosted play.

## 1. Baseline — what actually exists

| Existing source | Reuse / boundary |
| --- | --- |
| `index.html`, `app.js`, `experience.js`, `cinematics.js` | Preserve unchanged for the first tabletop PR; this is the current narrative dashboard and scene runtime. |
| `src/game-systems.js` | Reuse or adapt pure helpers for validated character stats, equipment and world clocks. Existing combat uses deterministic resolution with a supplied d20 roll; it is not a card/deck engine. |
| `supabase/functions/game-action/index.ts` | Reference existing authorization and idempotency patterns; avoid extending its already-large conditional action handler for the new mode. |
| `supabase/functions/gm-turn/index.ts`, `src/turn-client.js` | Leave narrative AI turns and their audit semantics alone. The tabletop engine must be independently authoritative. |
| `campaigns`, `campaign_members`, `campaign_entities`, `character_stats`, `inventory_items`, quests | Reuse campaign identity, role authorization, and suitable character/domain concepts. Do not assume the narrative world state and tabletop session state have the same lifecycle. |
| Supabase Auth, Postgres/RLS, Edge Functions | Keep the dedicated product backend; new tables and action functions require fresh authorization and recovery tests. |
| `scripts/schema-recovery.mjs`, `docs/FRESH_INSTALL.md` | Preserve the pinned historical migration recovery path. Do not reset the live database, rewrite old migrations, or silently upgrade the CLI. |
| `tests/*` | Add focused tabletop tests without weakening the existing tests or assertions. |

The 21 October engineering audit (`docs/SOVEREIGNTY_AUDIT_20261021.md`) classifies the current application as **partially complete** and has not established all production end-to-end or recovery gates. This blueprint does not upgrade that status. Existing competitive libraries are isolated test-backed primitives, not a working tabletop or matchmaking runtime.

## 2. First playable milestone: "Ashen Gate — The Broken Seal"

An original self-contained scenario using the existing **Ashen Gate** world identity. The player is a wanderer investigating a weakening ward before the third nightfall. The scenario ends either when the seal is restored or time runs out.

### Content budget (deliberately small)

- **One board:** six named connected regions: Gatehouse, Lantern Market, Watchtower, Whisper Grove, Ashfield Crossing and Old Archive. Use a stylized original SVG with original illustrations and accessible labels.
- **One controllable character** with health, three action points per turn, a location, a three-card hand and an equipment slot. Use a new tabletop state record, linked to an existing campaign identity.
- **Twelve original skill cards** in a fixed seeded starting deck (for example: Scout ×3, Focus ×3, Guard ×2, Parley ×2, Mend ×2). Every card has an explicit cost, type and bounded effect; no free-form AI-generated rule text.
- **Three objectives:** reach the Watchtower, obtain the ward key from the Old Archive, then return to the Gatehouse before the end of Day 3.
- **Two events:** a guarded crossing resolved by a deterministic card test and a one-time supply find. No merchant economy or complex battle grid in the first release.
- **One outcome screen:** victory/failure reason, turns taken, cards played and replay action.
- **One saved session:** reload returns the same hand, deck order, position, day, objectives, action points and action history.

### Exact player loop

1. Start a guest session, choose The Ashen Gate, then click **Play Tabletop**. Existing narrative campaigns remain accessible separately.
2. See the board, player piece, three-card hand, current quest and turn/day meter.
3. Select an adjacent region to move, spending one action point; invalid or nonadjacent moves are rejected by the server.
4. Use a hand card to resolve an event or progress an objective; the server checks turn, card ownership, cost and state version.
5. End turn, restore action points, advance the clock and draw up to three cards from the seeded deck/discard pile.
6. Reach the win or loss condition; refresh at any point and recover the exact committed state.

**Acceptance threshold:** the entire loop works on a desktop and an iPhone-width touchscreen with keyboard alternatives, never accepting an illegal move or duplicate action. The screen's visuals reflect server-committed state, not optimistic local guesses.

### Not in the first milestone

No 1–4 player real-time synchronization, PvP, matchmaking, giant card database, cinematic generation, AI-driven rule decisions, open-world quest editor, procedurally generated maps, store, payments, persistent cross-campaign economy or official third-party content. Design the data boundary so these can be added without invalidating the pilot.

## 3. Target architecture

```text
Browser /tabletop/
  ├── SVG board and DOM card/character panels
  ├── small client controller (no authoritative mutation)
  └── authenticated tabletop-action request
             │
             ▼
Supabase Edge Function: tabletop-action
  ├── validate JWT and active campaign membership
  ├── load authorized state, validate expected_revision
  ├── compute next state using server-only pure rules
  └── invoke one atomic compare-and-swap commit
             │
             ▼
Postgres transaction
  ├── lock current session row and reverify revision
  ├── reject duplicate or stale concurrent mutation
  ├── update session/player state and append one event
  └── return committed public + authorized private snapshot

Future, non-authoritative: completed events → optional AI narrator
Future, transport only: authorized Realtime Broadcast → refresh snapshot
```

**Why not extend `gm-turn`?** Its text-first narrative choices, turn reservations and SSE response have different consistency and latency requirements. Board actions should be fast, deterministic and fully atomic, with AI able to decorate a committed result later.

**Why not rewrite in React immediately?** Living Worlds is a small static HTML/ES-module application with no frontend build step. For the six-region pilot, an accessible inline/external SVG map, plain DOM cards and ES modules reduce conversion risk. Assess an SVG/canvas renderer and optional build tooling only when asset density, animation or editor needs justify it.

## 4. Proposed repository additions

```text
tabletop/
  index.html                # new accessible standalone route, linked only at release gate
  tabletop.css             # board, card, HUD and mobile layout
  tabletop.js              # init, guest auth, commands, reconcile state
src/tabletop/
  render.js                # SVG + DOM rendering (no unsafe HTML from users)
  api-client.js            # authenticated tabletop action/snapshot fetcher
supabase/functions/_shared/
  tabletop-rules.js        # server-only deterministic action transitions
  tabletop-content.js      # versioned board graph, cards and scenario goals
supabase/functions/tabletop-action/index.ts
supabase/migrations/20261129111053_tabletop_sessions_v1.sql
tests/tabletop-rules.test.mjs
tests/tabletop-authorization.test.mjs
tests/tabletop-persistence.test.mjs
tests/tabletop-ui.test.mjs
assets/tabletop/             # original, provenance-recorded art only
docs/TABLETOP_ASSET_PROVENANCE.md
```

The migration identity was generated by pinned Supabase CLI v2.121.0. Keep authoritative rules and content in the Edge Function's deployable `_shared` tree; send public board/card definitions to the browser with the session snapshot. Do not rely on a runtime import from outside the deployed Edge bundle. Tests include `tabletop-persistence.test.mjs`, and the current P2 UI deliberately does not import the P3 client until the P4 integration gate.

## 5. Data model and security contract

Keep tabletop-specific mutable state isolated from `campaigns.world_state`, which is currently managed by the narrative GM.

| Proposed record | Key fields | Exposure |
| --- | --- | --- |
| `public.tabletop_sessions` | `id`, `campaign_id`, `owner_id`, scenario/rules/content versions, `status`, `revision`, `attempt`, `day`, sanitized `public_state`, timestamps | SELECT to active campaign members; no direct client UPDATE. |
| `private.tabletop_player_state` | `session_id`, `user_id`, complete versioned state including hidden hand/deck/discard | Service-role only, owner receives authorized snapshot via JWT-checked Edge function; no Data API table grant. |
| `public.tabletop_events` | `session_id`, `revision`, `actor_id`, `client_request_id`, `action_type`, sanitized `public_payload`, timestamp | Append-only by server; member visibility without hidden hand/deck. Unique `(session_id,revision)` and `(session_id,client_request_id)` for replay protection. |
| `private.tabletop_receipts` | `session_id`, `client_request_id`, exact owner-only response | Service-role only; preserves idempotent retries after later actions. |

Use explicit `CHECK`, foreign keys, unique indexes and bounds for phases, versions, action points, board nodes and card quantities. Define the small map/cards as immutable versioned source assets, not editable database records at MVP. Reproduce a session from its content/ruleset versions and validated event history; preserve old versions while saves reference them.

Authorization rules:

- An anonymous Supabase **signed-in user** has the Postgres `authenticated` role; never confuse this with the public unauthenticated `anon` role.
- The session must belong to a campaign in which `auth.uid()` is an active OWNER/GM/PLAYER; SPECTATOR is read-only.
- A player can act only with a piece and private card hand they control, and only in their active turn.
- Public session snapshots must not expose private hands or hidden deck order, especially when multiplayer is added.
- All exposed new tables need RLS, minimum grants and membership predicates; `TO authenticated` alone is not authorization.
- Prefer a restricted, reviewed transaction entrypoint in a private schema for the atomic write. Any necessary privileged function must validate `auth.uid()` and session membership, specify a safe `search_path`, expose only intended wrappers and revoke broad EXECUTE.
- Browser code receives only a Supabase publishable key and the user JWT, never a service-role/secret key.

Before release run Supabase advisors, test attacker/outsider authorization and check Data API grants independently of RLS. See official Supabase RLS guidance: <https://supabase.com/docs/guides/database/postgres/row-level-security>.

## 6. Atomic action protocol

Client request (`operation` is mandatory; implemented in P3 source but not deployed):

```json
{
  "operation": "ACTION",
  "session_id": "<uuid>",
  "client_request_id": "<unique uuid>",
  "expected_revision": 7,
  "action": {
    "type": "MOVE",
    "destination": "watchtower"
  }
}
```

Server sequence:

1. Authenticate JWT and resolve active membership. Validate known action type, field bounds and canonical content version.
2. If `(session_id, client_request_id)` was already committed, return the exact prior result without applying it twice.
3. Load authorized state at the requested revision, and validate active actor, adjacency, action points, card ownership/cost, quest prerequisites and terminal game status using the shared server-only pure rules.
4. Compute a proposed next state in the trusted Edge Function. In the database transaction, lock the session row, compare `expected_revision`, and check duplicate request ID. A conflict returns `409 stale_revision`; do not commit the stale proposal.
5. Commit the proposed state and append event **in the same transaction**, then increment revision once and return the committed result. The private commit function is only callable by the trusted service path, not arbitrary browser SQL/RPC calls.
6. On transaction failure, roll back all writes; never accept an AI-suggested mutation as the source of truth.

Minimum action vocabulary: `START`, `MOVE`, `PLAY_CARD`, `END_TURN`, `RESTART`. Card resolution may emit typed quest/event changes from these actions. A later `INTERACT` can be introduced only when its rules and tests are specified.

Versioning includes `ruleset_version`, `content_version` and a deterministic random seed or recorded draws, so replays do not change when the application updates. For production, use an unbiased server-controlled random source if unpredictability matters; the pilot should use deterministic seeded fixtures for reproducible tests.

## 7. UX and accessibility specification

Desktop: centre SVG map (pan and zoom), top day/turn/action-point strip, left character panel, right objective/event panel, bottom cards with touch-friendly selection and explicit **Play** button. Mobile: full-width board with pinch/zoom controls, collapsible info panels and a horizontally scrollable card hand. All gameplay actions remain available by buttons and keyboard; color is never the sole indicator. Cards and locations have text labels and live region announcements for committed outcomes. Respect reduced motion. No game state should depend on hover-only behavior or drag-and-drop.

Loading states distinguish **pending** from **committed**. A network timeout shows **Reconnect / Refresh State** and does not blindly retry a mutation with a new request ID. Error responses must never fabricate a successful move or card play.

## 8. Work packages, dependencies and test gates

| Order | Work package | Deliverable and gate | Relative effort* |
| --- | --- | --- | --- |
| P0 | Baseline/refresh | Clean checkout; `npm ci && npm test`; review domain aliases; confirm migration path and preview isolation. | 1–2 days |
| P1 | Pure game rules and content | Versioned six-node board, cards, scenario state machine; rule tests cover all legal/illegal actions and win/loss. | 3–5 days |
| P2 | Accessible game shell | `/tabletop/` renders mock state with SVG, cards, HUD, desktop/mobile layout and keyboard interactions. | 3–5 days |
| P3 | Persistence and authorization | Additive schema and atomic action endpoint; guest create/resume; RLS/idempotency/stale-turn tests. | 5–8 days |
| P4 | End-to-end milestone | Real guest → move → card → objective → end turn → reload → victory/loss, with existing narrative regression tests. | 3–6 days |
| P5 (later) | Multiplayer | Private Realtime channels, reconnect and conflict resolution, 2–4 players, hidden-hand policy, independent runtime proof. | separately estimated |
| P6 (later) | AI embellishment / expansion | Optional post-commit narrative, new worlds, more content and original polished art. | separately estimated |

*Planning estimates for one experienced developer with working credentials and assets; not delivery commitments. First milestone approximately **3–6 focused working weeks**. Unknown existing deployment/schema readiness may increase this.

### Automated checks required for the first playable PR

1. **Rules:** adjacency; movement cost; card consumption; draw/discard reshuffle; objective prerequisite; win/loss day boundary; no negative resources.
2. **Idempotency:** same request ID applied once; two different actions with identical `expected_revision` cannot both win; sequence increases strictly.
3. **Security:** outsider cannot read or mutate; spectator cannot act; a player cannot act for another; hidden hand/deck cannot leak; invalid JWT denied.
4. **Recovery:** reload and disconnect preserve the exact last committed snapshot; failed transaction writes no partial state; replay is stable under same versions.
5. **UI:** mouse/touch/keyboard activation, 320 px and 390 px mobile widths, screen-reader labels, reduced motion.
6. **Regression:** `npm test`, existing guest onboarding, story choices, combat, inventory, cinematics, policy tests and original public assets all remain intact.

### Human acceptance walkthrough

With a disposable test campaign on an isolated preview database:

1. Open original **Living Worlds** and verify its three story cards still work.
2. Open **Tabletop Mode**, start The Broken Seal, note starting region/hand/time.
3. Attempt a nonadjacent move and confirm the server rejects it with no state change.
4. Move to a valid adjacent region, play a valid card and confirm both cost and result.
5. Reload and verify position, hand/deck, quest progress and revision are identical.
6. Submit the same client request twice; observe one committed event only.
7. Finish the scenario with a win; restart and intentionally trigger loss by reaching the time limit.
8. Switch back to the original narrative campaign; verify its saved story and data are untouched.

Mark the milestone **PLAYABLE** only when every step passes with a production-like authenticated Edge/Postgres runtime. A UI prototype or local unit test alone cannot establish this status.

## 9. Refresh and retirement decisions

**Preserve as working or historical evidence:** the entire existing narrative runtime, game memory and player data, migrations (including collision history), recovery scripts, historical audits, compatibility contracts, output recordings and tests. Do not delete files merely because their names include `legacy`, `PRIME`, `0004`, or an older date.

**Current confirmed observations (29 November 2026):** The in-place renamed Vercel project is `living-worlds` (`prj_qChRa1e7NSvFYbaovNgHk8NxxKpn`), and the canonical website is `https://living-worlds-andrew-lam-singapore.vercel.app/`. The retired public hostname was disconnected and subsequently returned HTTP 404. Production deployment `d6d8ee726968f22e8d522cea9c1ea754da8ebf0f` was READY and `/api/health` returned HTTP 200 with configuration-scope health. These observations verify product identity and deployment, **not** the proposed tabletop mode or an end-to-end production gameplay release.

**Refresh candidates, requiring independent verification before removal/replacement:**

- Canonical/share URLs in `README.md`, `index.html`, `product-previews.html`, `ecosystem-link.js`, `sitemap.xml`, smoke scripts and tests; the public identity and primary smoke target now use Living Worlds. Recheck any future added references against the verified domain.
- Claims in the README about production health vs. genuine live game turns; keep source capabilities distinct from runtime evidence.
- Optional competitive architecture descriptions: retain only documented/instrumented abilities, never imply a running matchmaking system.
- Media and large generated assets: check actual code references, provenance and ownership before deleting; never prune historical proof or customer-relevant assets blindly.
- Supabase dependency/CLI versions: the repo's `docs/FRESH_INSTALL.md` records a v2.121.0-tested CLI, while upstream CLI v3 (November 2026) changed default target/consent behavior. Pin the proven toolchain until a staged upgrade is reviewed, with no production reset.

**Removal rule:** classify each candidate as `REFERENCED`, `HISTORICAL`, `PROVEN DEAD`, or `UNVERIFIED`. Remove only `PROVEN DEAD` files with a corresponding regression test and a Git-recoverable review commit. The retired public route and domain were deliberately removed after confirming the replacement. Do not reintroduce them or delete referenced migrations, runtime identities, or saved data. No project deletion, deployment deletion or database reset is part of this blueprint.

## 10. Delivery/release strategy

- **PR A — blueprint and verified refresh:** this document plus clearly verified documentation changes. No product behavior or migration.
- **PR B — deterministic rules/content:** pure code and tests; no feature exposed in production.
- **PR C — UI shell:** standalone route behind a default-off feature entrypoint; verify responsive/accessibility behavior.
- **PR D — persistence/auth:** additive migration and isolated auth/atomic transition in source, then separate preview Supabase database validation, reviewed RLS and recovery. No production migration until the staging/recovery/rollback gate is rehearsed.
- **PR E — acceptance and release:** end-to-end test evidence, production target/URL, mobile checks, cost limits and a controlled dashboard link. Release can be disabled without deleting player state.

Use separate, reviewable commits; preserve the canonical `main`, never force-push or rewrite historical SQL. A preview Vercel deployment is not proof of Supabase availability or data recovery. Ship only after the owner accepts a documented gameplay gate.

## 11. Decision record

- **Approved direction:** original digital tabletop RPG, not copyrighted reproduction.
- **Preservation:** Living Worlds stays accessible; new mode has isolated state and actions.
- **First milestone:** solo, The Ashen Gate, six areas, twelve cards, three objectives, saved deterministic 10–15-minute loop.
- **Primary stack:** existing vanilla JS/HTML/CSS frontend, dedicated Supabase Auth/Postgres/Edge Functions and canonical Vercel project.
- **Deferred:** multiplayer/Realtime and optional AI event commentary until deterministic server play is proven.
- **Execution state:** rules, read-only public UI preview, P3 authenticated action/persistence source, isolated P4 local playable fixture and source-only P4C guest/staging browser wiring exist. No staging commission, production Edge deployment, applied live schema, real guest saved session or publicly playable game is represented as implemented.

## 12. Primary platform references

- [Supabase RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)
- [Supabase Broadcast](https://supabase.com/docs/guides/realtime/broadcast)
- [Supabase CLI v3 migration notice](https://supabase.com/changelog/supabase-cli-v3)
- [Historical game sovereignty audit](SOVEREIGNTY_AUDIT_20261021.md)
- [Existing fresh installation and recovery path](FRESH_INSTALL.md)

