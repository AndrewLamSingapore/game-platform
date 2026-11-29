import { gameBackend } from '../lib/game-backend.js';
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  // Legacy direct-ingress configuration remains accepted until its consumers are retired.
  const legacyDirectConfigured = Boolean((process.env.PRIME_EVENT_URL || process.env.PRIME_BASE_URL) && process.env.PRIME_SPINE_TOKEN);
  const localOutbox = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const relay = Boolean(process.env.PORTFOLIO_RELAY_URL && process.env.PORTFOLIO_RELAY_TOKEN);
  const orqeviaDelivery = legacyDirectConfigured || relay;
  const backend=Boolean(gameBackend());
  return res.status(backend?200:503).json({
    ok: backend,
    backend_configured: backend,
    health_scope: 'configuration',
    game_master: { streaming: true, end_to_end_checked_by_health: false },
    product: 'living-worlds',
    revision: process.env.VERCEL_GIT_COMMIT_SHA || null,
    simulation: 'bounded-v1',
    portfolio_outbox: localOutbox || relay,
    portfolio_relay: relay,
    orqevia_delivery: orqeviaDelivery,
    // Deprecated wire alias for existing health consumers; remove only after a caller audit.
    prime_delivery: orqeviaDelivery,
    ai_degradation: 'deterministic-fallback-v1',
  });
}
