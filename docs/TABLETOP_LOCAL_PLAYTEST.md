# Living Worlds — P4A/B local tabletop playtest

**Status:** executable on **localhost only**; not a hosted, authenticated or publicly playable release. The normal `/tabletop/` experience on Vercel is still the P2 read-only preview.

## Run the development adventure

Requires Node 22+; no database password, Supabase account, paid resource, Docker, API key or cloud connection is required.

```sh
npm ci
npm run dev:tabletop
```

Open `http://127.0.0.1:8766/tabletop/?play=local` in a browser on the machine running the command. Do not bind the dev server to a public network or deploy it. Only `localhost` / `127.0.0.1` plus `?play=local` activates these gameplay controls; the public route takes the original read-only code path.

The command exposes a **fixture** campaign and one fixture actor on `127.0.0.1`, with a fake local token and an in-memory RPC adapter. It serves only the explicitly allow-listed tabletop/static assets, not repository secrets. The same P1 game rules and P3 request/authorization orchestration validate each transition and replay ID. It **does not** simulate real Supabase JWT issuance, Postgres transactions, RLS, multi-tenant membership, hosted recovery, an internet adversary or production persistence.

The six-region original board now supports:

- **Start adventure** — create one fixture session with a stable request ID.
- **Select a map region**, then **Move to selected region** — adjacent legal moves cost an action point.
- **Select a card**, then **Play selected card** — card ownership, cost and quest prerequisites are checked by the local rules server.
- **End turn / Nightfall**, **Refresh saved state**, **Retry pending action**, and **Restart after ending**.
- Visible revision, current day, objectives, encounter status and win/loss state update **only after the server reply succeeds**.

The browser stores only the fixture session ID and any pending action envelope. Reloading the page recovers the complete hand, deck order, position, objectives and revision from the running server, rather than trusting a browser-stored snapshot. If a response is lost, **Retry pending action** sends the identical UUID instead of creating a second mutation. The fixture memory is intentionally discarded when the Node server stops. A stale browser session pointer is reset after a fresh server returns `tabletop_not_found`.

## Manual complete-game walkthrough

1. Select **Start adventure** at Gatehouse, and observe Day 1, three action points and three cards.
2. Try selecting a distant region. **Move** stays disabled; select an adjacent region and move. Confirm the player token and action-point count update after the reply.
3. From Gatehouse take Lantern Market → Watchtower → Whisper Grove → **End turn** → Old Archive → play **Quiet Geometry** → Whisper Grove → **End turn** → Lantern Market → Gatehouse → play **Sealweaver Thread**. This deterministic fixture run wins on Day 3.
4. Reload the page after any move and confirm the exact saved position, hand, day, revision and objectives.
5. Select **Restart after ending**, then **End turn / Nightfall** three times without finishing the quest. Confirm the third-nightfall defeat and that another restart is available.
6. Simulate a dropped HTTP reply, then retry the **same pending request** and check that the revision advances once. Continue only after the pending envelope resolves.
7. Open the canonical production `/tabletop/` route without a localhost query and confirm it still shows sample checkpoints and no action buttons.

## Automated verification

```sh
npm run test:tabletop
npm test
npm run test:brand
```

`tests/tabletop-local.test.mjs` exercises the controller, literal localhost HTTP server, original deterministic victory and defeat paths, exact replay receipts, reload, network ambiguity, stale revisions, foreign origins, fake-auth rejection, and file serving restrictions. These are **local fixture proofs**, not a hosted Auth/RLS certification or the final mobile visual accessibility test.

## Remaining release gates

1. Implement a **staging-authenticated** controller using the already added P3 browser transport, real guest campaign creation/resume and actual Supabase JWTs. No local fake token may enter that code path.
2. Provision an **independent, owner-approved** staging Supabase project without repurposing the live database. Commission its historically pinned migration baseline and P3 additive schema using `docs/FRESH_INSTALL.md`.
3. Deploy only `tabletop-action` to staging, verify real roles/RLS/hidden-hand access, concurrent SQL commits, exact receipts, backup/restore and full end-to-end play in browser/mobile.
4. Pass desktop/mobile/keyboard acceptance and existing narrative regression before linking the live tabletop mode or applying a production migration.

**No production Supabase changes or new paid resources are part of P4A/B.**
