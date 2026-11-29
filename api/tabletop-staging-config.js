/** Preview-only public configuration. Never enable against either live database. */
import { gameBackend, PRODUCTION_SUPABASE_URL } from '../lib/game-backend.js';

// One explicitly commissioned branch, not every PR or preview deployment.
export const PRIVATE_TABLETOP_BRANCH = 'private-tabletop-staging';
const REF = /^[a-z0-9]{20}$/;
const RESERVED_PROJECTS = new Set([
  new URL(PRODUCTION_SUPABASE_URL).hostname.split('.')[0],
  'bksyjvppcwfgwoelnyvp', // independently owned ORQEVIA backend: never a game staging target
]);

/** Offline-only candidate guard. Its success is NOT evidence of a hosted DB. */
export function stagingTabletopCandidate(env = process.env) {
  if (env.VERCEL_ENV !== 'preview' ||
      env.VERCEL_GIT_COMMIT_REF !== PRIVATE_TABLETOP_BRANCH) return null;
  const ref = env.LIVING_WORLDS_TABLETOP_STAGING_PROJECT_REF;
  if (typeof ref !== 'string' || !REF.test(ref) || RESERVED_PROJECTS.has(ref)) return null;
  // No alternative domain, path, other product or production backend can be
  // accidentally paired with the operator-selected independent project ref.
  if (env.GAME_SUPABASE_URL !== `https://${ref}.supabase.co`) return null;
  const backend = gameBackend(env);
  // Staging's browser client requires a genuine publishable key, never a
  // service role, user JWT, or old anon JWT masquerading as a safe key.
  if (!backend || backend.url === PRODUCTION_SUPABASE_URL ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(backend.key)) return null;
  return { staging: true, supabaseUrl: backend.url, supabaseKey: backend.key,
    functionRegion: backend.region };
}

export function stagingTabletopConfig(env = process.env) {
  if (env.LIVING_WORLDS_TABLETOP_STAGING_ENABLED !== 'true') return null;
  return stagingTabletopCandidate(env);
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
  const config = stagingTabletopConfig();
  if (!config) return res.status(404).json({ error: 'tabletop_staging_not_enabled' });
  return res.status(200).json(config);
}
