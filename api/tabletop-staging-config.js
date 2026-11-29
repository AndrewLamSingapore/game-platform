/** Preview-only public configuration. Never enable against the live database. */
import { gameBackend, PRODUCTION_SUPABASE_URL } from '../lib/game-backend.js';

export function stagingTabletopConfig(env = process.env) {
  if (env.VERCEL_ENV !== 'preview' || env.LIVING_WORLDS_TABLETOP_STAGING_ENABLED !== 'true') return null;
  // gameBackend requires explicit preview credentials and rejects production.
  const backend = gameBackend(env);
  if (!backend || backend.url === PRODUCTION_SUPABASE_URL || !env.GAME_SUPABASE_URL) return null;
  return { staging: true, supabaseUrl: backend.url, supabaseKey: backend.key,
    functionRegion: backend.region };
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
  const config = stagingTabletopConfig();
  if (!config) return res.status(404).json({ error: 'tabletop_staging_not_enabled' });
  return res.status(200).json(config);
}
