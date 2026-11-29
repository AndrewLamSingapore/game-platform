# Living Worlds — P4G joined real-browser and persisted-state gate

**Purpose:** test the first playable original *The Ashen Gate — The Broken Seal*
milestone from actual Chrome through real Supabase anonymous authentication,
PostgREST, Deno Edge, and saved PostgreSQL — all in one temporary CI stack.
P4G does **not** enable public play, name a hosted staging project, or change
either existing Living Worlds/ORQEVIA backend.

## Exact test boundary

`Living Worlds Quality` runs the existing `tabletop-auth-edge` job with its
same pinned Supabase CLI v2.121.0. After P4E checks pass, P4G launches the
runner-provided Chrome from a new test-only loopback web server. That server
serves the **original** `tabletop/index.html`, CSS, fonts and map, but substitutes
only the module bootstrap with `tabletop-browser-auth-harness.js` in its
temporary HTTP response. The public `tabletop/tabletop.js` and deployed page
are unchanged. A pinned esbuild version bundles the actual production
`createStagingTabletopService` and `startTabletopPlay` components for Chrome.

The production staging controller intentionally refuses localhost Supabase
configuration. The test gives it a **non-production, inert fixture hostname**
and uses the controller's existing injectable transport to route exactly one
expected Edge path to the disposable `127.0.0.1` API. The browser receives
only the stack's temporary **anon** key, never its process-only service-role
key. It authenticates as a genuinely anonymous GoTrue account and uses its
user JWT for every Edge action. This does not modify production release gates.

## Required observed PASS markers

1. **1360px Chrome:** anonymous GoTrue sign-in, tagged campaign via real REST,
   Edge START, keyboard-selected Lantern Market move, database revision 1,
   reload of the same account and state, three server-committed nightfalls,
   defeat, restart at revision 5, database verification and a second reload.
2. **390px and 320px touch Chrome:** independently authenticated guests,
   touch Start/Move, database revision 1, saved-state reload and no page-level
   horizontal overflow.
3. **Privacy:** all three browser Auth identities are different, browser game
   storage contains no JWT, hand or deck, and every Edge POST supplies the
   genuine anonymous API key plus a non-anon user JWT. The browser never
   receives the service-role key. No browser requests leave `127.0.0.1`, and
   uncaught JavaScript errors fail the gate.
4. The **same fresh PostgreSQL stack** is inspected from a Node-only admin
   client to verify the browser action's owner, revision, status and attempt.
   The stack is then stopped and removed, even on failure.

The job must print all `PASS P4G` markers and finish successfully to count as
an observed integration pass. A build or unit test alone does not count.

## Reproduce on a Docker-and-Chrome machine

```sh
npm ci
npm run test:tabletop-auth-edge
```

No GitHub secrets, remote database URL, hosted project reference, deployed
Edge function, paid resource or Vercel public write path is involved. P4G uses
Chrome preinstalled on the GitHub runner, a random temporary directory, and
ephemeral loopback ports. It cannot accept an arbitrary remote target.

## Still unreleased after P4G

Hosted staging commissioning, release-owner acceptance, real mobile-device
accessibility/visual QA, transient-network and expired-token recovery,
observability/rollback and threat/security review still precede public play.
The public `/tabletop/` remains read-only, unlinked and `noindex`; production
Living Worlds narrative play remains independent. The separate ORQEVIA backend
is outside the test scope.
