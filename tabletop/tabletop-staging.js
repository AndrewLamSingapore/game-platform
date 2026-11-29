/** Opt-in Vercel preview only; production never initializes this mode. */
import { createStagingTabletopService } from '../src/tabletop/staging-service.js';
import { startTabletopPlay } from './tabletop-play.js';

export async function startStagingPlay(doc) {
  let controller;
  try {
    const response = await fetch('/api/tabletop-staging-config', { cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok) throw new Error('staging_not_enabled');
    const config = await response.json();
    if (!config.staging) throw new Error('staging_not_enabled');
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.95.0');
    const db = createClient(config.supabaseUrl, config.supabaseKey);
    controller = createStagingTabletopService({ db, config, storage: localStorage,
      idFactory: () => crypto.randomUUID() });
    await controller.connect();
  } catch {
    return false;
  }
  await startTabletopPlay(doc, controller, { mode: 'staging' });
  return true;
}
