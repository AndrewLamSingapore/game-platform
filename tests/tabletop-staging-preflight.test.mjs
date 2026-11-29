import test from 'node:test';
import assert from 'node:assert/strict';
import { PRIVATE_TABLETOP_BRANCH, stagingTabletopCandidate,
  stagingTabletopConfig } from '../api/tabletop-staging-config.js';
import { inspectPrivateStagingCandidate } from '../scripts/tabletop-staging-preflight.mjs';

const ref = 'stagingtabletopref20';
const preview = 'https://living-worlds-abcdef123-andrew-lam-singapore.vercel.app/tabletop/?play=staging';
const env = Object.freeze({
  VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: PRIVATE_TABLETOP_BRANCH,
  LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF: ref,
  GAME_SUPABASE_URL: `https://${ref}.supabase.co`,
  GAME_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_original_private_staging_test',
  LIVING_WORLDS_TABLETOP_PREVIEW_URL: preview,
  LIVING_WORLDS_TABLETOP_ALLOWED_ORIGIN: new URL(preview).origin,
});

test('P4H offline candidate is independent, private-branch-only and remains disabled', () => {
  assert.equal(ref.length, 20);
  assert.equal(PRIVATE_TABLETOP_BRANCH, 'private-tabletop-staging');
  assert.equal(inspectPrivateStagingCandidate(env).ok, true);
  assert.equal(stagingTabletopConfig(env), null, 'candidate cannot start gameplay without explicit release flag');
  assert.deepEqual(stagingTabletopConfig({ ...env, LIVING_WORLDS_TABLETOP_STAGING_ENABLED: 'true' }),
    { staging: true, supabaseUrl: env.GAME_SUPABASE_URL,
      supabaseKey: env.GAME_SUPABASE_PUBLISHABLE_KEY, functionRegion: '' });
  assert.deepEqual(stagingTabletopCandidate(env), stagingTabletopCandidate({ ...env,
    LIVING_WORLDS_TABLETOP_STAGING_ENABLED: 'false' }));
  assert.ok(inspectPrivateStagingCandidate({ ...env,
    LIVING_WORLDS_TABLETOP_STAGING_ENABLED: 'true' }).issues
    .includes('feature_flag_must_remain_off_until_commissioning'));
});

test('P4H refuses production, ORQEVIA, arbitrary preview branches and URL/key swaps', () => {
  const bad = [
    { VERCEL_ENV: 'production' },
    { VERCEL_GIT_COMMIT_REF: 'main' },
    { VERCEL_GIT_COMMIT_REF: 'feature/unreviewed' },
    { VERCEL_GIT_COMMIT_REF: '' },
    { LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF: 'vtrfgckzpjgtmqsnumur',
      GAME_SUPABASE_URL: 'https://vtrfgckzpjgtmqsnumur.supabase.co' },
    { LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF: 'bksyjvppcwfgwoelnyvp',
      GAME_SUPABASE_URL: 'https://bksyjvppcwfgwoelnyvp.supabase.co' },
    { LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF: 'short' },
    { GAME_SUPABASE_URL: 'https://differenttabletopref.supabase.co' },
    { GAME_SUPABASE_URL: 'https://stagingtabletopref20.supabase.co/' },
    { GAME_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_never_public' },
    { GAME_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.fixture' },
  ];
  for (const variant of bad) {
    const candidate = { ...env, ...variant, LIVING_WORLDS_TABLETOP_STAGING_ENABLED: 'true' };
    assert.equal(stagingTabletopConfig(candidate), null, JSON.stringify(Object.keys(variant)));
    assert.equal(inspectPrivateStagingCandidate(candidate).ok, false);
  }
});

test('P4H refuses noncanonical preview URLs, mismatched CORS and premature release', () => {
  const bad = [
    { LIVING_WORLDS_TABLETOP_PREVIEW_URL: 'https://living-worlds-andrew-lam-singapore.vercel.app/tabletop/?play=staging' },
    { LIVING_WORLDS_TABLETOP_PREVIEW_URL: 'https://living-worlds-abcdef123-andrew-lam-singapore.vercel.app/tabletop/' },
    { LIVING_WORLDS_TABLETOP_PREVIEW_URL: 'http://living-worlds-abcdef123-andrew-lam-singapore.vercel.app/tabletop/?play=staging' },
    { LIVING_WORLDS_TABLETOP_PREVIEW_URL: 'https://living-worlds-abcdef123-andrew-lam-singapore.vercel.app.evil.test/tabletop/?play=staging' },
    { LIVING_WORLDS_TABLETOP_ALLOWED_ORIGIN: 'https://untrusted.example' },
    { LIVING_WORLDS_TABLETOP_STAGING_ENABLED: 'true' },
  ];
  for (const variant of bad) {
    const result = inspectPrivateStagingCandidate({ ...env, ...variant });
    assert.equal(result.ok, false, JSON.stringify(Object.keys(variant)));
    assert.ok(result.issues.length > 0);
    assert.doesNotMatch(JSON.stringify(result), /sb_publishable_|sb_secret_|eyJ/,
      'no API keys or JWTs in preflight failure diagnostics');
  }
});
