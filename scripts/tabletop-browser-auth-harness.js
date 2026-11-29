/**
 * P4G test-only Chromium entrypoint. The original /tabletop/ HTML/CSS and
 * production controller are exercised; the temporary HTTP server substitutes
 * this entry for the read-only production bootstrap only in its own response.
 * This source is NEVER part of the Vercel/public tabletop build.
 */
import { createClient } from '@supabase/supabase-js';
import { createStagingTabletopService } from '../src/tabletop/staging-service.js';
import { startTabletopPlay } from '../tabletop/tabletop-play.js';

const response = await fetch('/__ci/config', { cache: 'no-store' });
if (!response.ok) throw new Error('P4G disposable browser config unavailable');
const { url, anonKey } = await response.json();
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(url) || !/^eyJ[A-Za-z0-9._-]+$/.test(anonKey)) {
  throw new Error('P4G requires the ephemeral loopback Supabase gateway');
}

// Supabase Auth persists the anonymous user in this isolated browser context.
// An independent service verifies actor identity on every move and reload.
const db = createClient(url, anonKey, { auth: { detectSessionInUrl: false } });
// The existing staging controller correctly refuses localhost in public
// configuration. Use its documented injectable fetch seam, never weaken that
// invariant or smuggle a process-only service role into this browser bundle.
const config = {
  staging: true,
  supabaseUrl: 'https://p4g-disposable-fixture.supabase.co',
  supabaseKey: 'sb_publishable_local_browser_fixture',
};
const fetchImpl = (endpoint, init) => {
  if (endpoint !== `${config.supabaseUrl}/functions/v1/tabletop-action`) {
    throw new Error('P4G unexpected endpoint');
  }
  return fetch(`${url}/functions/v1/tabletop-action`, {
    ...init,
    headers: { ...init.headers, apikey: anonKey },
  });
};
const controller = createStagingTabletopService({ db, config, storage: localStorage,
  idFactory: () => crypto.randomUUID(), fetchImpl });
await controller.connect();
await startTabletopPlay(document, controller, { mode: 'staging' });
