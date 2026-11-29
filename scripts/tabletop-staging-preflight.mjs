/** Read-only P4H preparation check. No SQL, deploy, Auth call or credentials output. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRIVATE_TABLETOP_BRANCH, stagingTabletopCandidate } from '../api/tabletop-staging-config.js';

const PREVIEW_HOST = /^living-worlds-[a-z0-9]+-andrew-lam-singapore\.vercel\.app$/i;

export function inspectPrivateStagingCandidate(env) {
  const issues = [];
  const candidate = stagingTabletopCandidate(env);
  if (!candidate) issues.push('invalid_or_nonisolated_staging_target');
  let previewOrigin = null;
  try {
    const preview = new URL(env.LIVING_WORLDS_TABLETOP_PREVIEW_URL);
    if (preview.protocol !== 'https:' || preview.username || preview.password ||
        !PREVIEW_HOST.test(preview.hostname) || preview.pathname !== '/tabletop/' ||
        preview.search !== '?play=staging' || preview.hash) throw new Error('invalid_preview');
    previewOrigin = preview.origin;
  } catch { issues.push('invalid_staging_preview_url'); }
  if (!previewOrigin || env.LIVING_WORLDS_TABLETOP_ALLOWED_ORIGIN !== previewOrigin) {
    issues.push('edge_allowed_origin_mismatch');
  }
  if (env.LIVING_WORLDS_TABLETOP_STAGING_ENABLED === 'true') {
    issues.push('feature_flag_must_remain_off_until_commissioning');
  }
  return { ok: issues.length === 0, issues, branch: PRIVATE_TABLETOP_BRANCH };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  assert.equal(process.argv.length, 2, 'Preflight takes no URL, key or project arguments');
  const result = inspectPrivateStagingCandidate(process.env);
  if (result.ok) {
    console.log('PASS P4H static staging configuration; hosted DB, deployment protection and release are NOT verified.');
  } else {
    console.error('P4H offline staging preflight incomplete: ' + result.issues.join(', '));
    process.exitCode = 2;
  }
}
