# Living Worlds — canonical product identity

**Canonical product name:** Living Worlds. The former public brand is retired.

**Vercel project:** `living-worlds`, retaining project ID
`prj_qChRa1e7NSvFYbaovNgHk8NxxKpn` and its existing deployment history.

**Current verified project domain:**
`https://living-worlds-andrew-lam-singapore.vercel.app/`.

## Remaining migration gates

1. Rename the existing GitHub repository in place from `game-platform` to
   `living-worlds` in repository settings. Do not create a replacement repo or
   delete the original: its issues, branches, pull requests, history and
   integrations must remain attached to the same repository ID.
2. Verify GitHub redirects and Vercel's Git integration after the rename.
   Update portfolio cross-links and release automation to the new path.
3. Keep the old Vercel hostname attached while verifying that the new hostname
   supports real guest play, return visits and Edge Function CORS. Only then
   convert the old hostname to a permanent redirect where supported.
4. Re-edit any archival promotional videos that still display or speak the
   former brand before re-publishing them as current promotional material.

## Compatibility boundary

Database migrations, existing analytics event names, local-storage keys,
schema enums and upstream portfolio integration identifiers are historical
machine contracts. Do not bulk-rename these fields in place: doing so can
orphan stored state or break cross-project ingestion. Migrate their consumers
with compatibility aliases and tests first. Preserve old audits and media
provenance as historical evidence; they are not the active brand.

The application, repository banner, public metadata, package name and health
product identifier now use Living Worlds. The Edge Function allow-list accepts
both the new verified hostname and the former hostname during transition.
