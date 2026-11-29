# Living Worlds — P4F actual-browser playtest gate

**Purpose:** preserve the original *Ashen Gate* game and its read-only public
preview while adding a genuine desktop/mobile Chromium regression check for the
unreleased localhost playable milestone.

## Environment and release boundary

The `tabletop-browser` job in `Living Worlds Quality` runs on a GitHub-hosted
Ubuntu worker with its preinstalled Google Chrome and a locked Playwright
library. Each viewport receives a **new loopback-only, in-memory** tabletop
fixture started by `startLocalTabletopServer({ port: 0 })`. Its only game authority
is the original, server-side deterministic rules; no external request, account,
hosted database, production key, service role or persistent hosted state is
involved. The script takes no URL or credential arguments and records any
unexpected external request or browser JavaScript error as a failure.

## Required browser assertions

- **1360px desktop:** Start adventure, keyboard-select Lantern Market from the
  SVG board, commit a server-approved move, reload its saved revision, reach
  third-night defeat and restart at revision 5. Six durable in-process event
  records must match those actions.
- **390px and 320px touch viewports:** no document-level horizontal overflow,
  tap-to-start, tap-to-move and saved reload. The large map and cards can still
  scroll inside their own panels.
- **Release guard:** `?play=staging` on localhost is still an interface-only
  read-only sample; no Start action is exposed.
- **Network/exception guard:** all browser requests stay on the disposable
  `127.0.0.1` host and there are no uncaught page errors.

```sh
npm ci
npm run test:tabletop-browser
```

This command requires Google Chrome on the machine. In GitHub CI, Chrome comes
with the runner, so no browser archive or operating-system package needs to be
downloaded. A **successful job with each PASS P4F line** is required before
claiming browser regression evidence; repository code or unit tests alone do
not establish it.

## What this does not authorize

P4F uses the **original in-memory localhost server**, not the P4E real GoTrue
Auth/Edge stack. P4E separately proves genuine JWTs, PostgREST ownership and
atomic Edge traffic in the disposable database. The follow-on
[P4G joined browser/Auth/Edge gate](TABLETOP_P4G_BROWSER_AUTH_GATE.md) tests
their real browser-to-persistence path in a single disposable local stack,
**not** an independently commissioned hosted staging deployment. Expired token handling, dropped
reply recovery, wider assistive-technology testing, mobile hardware and
visual product acceptance are additional release gates.

The public `/tabletop/` remains read-only, unlinked and `noindex`. Production
Living Worlds and ORQEVIA Supabase projects and Vercel settings are unchanged.
Do not commission a new paid staging project or enable public navigation as a
side effect of this test.
