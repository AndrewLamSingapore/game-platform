import { gameBackend } from '../lib/game-backend.js';
import { encodeEvent } from '../supabase/functions/_shared/turn-stream.js';

const clean = (value, max = Infinity) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const norm = value => clean(value).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

function fallbackChoices(state, previousChoices, lastAction) {
  const place = clean(state.location || state.scene_label || 'the current scene', 80);
  const beat = Math.max(1, Number(state?.story_progression?.beat) || Number(state?.last_turn) || 1);
  const sets = [
    [`Follow the fresh trail away from ${place}`, 'Confront the person who moved while you were occupied', 'Seal the exposed route before the opposition can use it'],
    ['Shadow the opposition to learn where it regroups', 'Trade the new evidence for immediate help', `Abandon ${place} and seize the initiative elsewhere`],
    ['Set a trap using what the last move revealed', 'Split the party to pursue both urgent leads', 'Call out the hidden adversary and force an answer'],
    ['Rescue the witness before the next attack begins', 'Destroy the advantage the opposition just gained', 'Risk the dangerous passage that has just opened'],
  ];
  const candidates = [...sets[beat % sets.length], ...sets[(beat + 1) % sets.length], ...sets[(beat + 2) % sets.length]];
  const forbidden = new Set([...previousChoices, lastAction].map(norm).filter(Boolean));
  const choices = [...new Set(candidates)].filter(choice => !forbidden.has(norm(choice))).slice(0, 3);
  // Preserve the three-distinct-choice contract even after repeated encounters.
  for (let i = 1; choices.length < 3; i++) {
    const candidate = `Investigate a new consequence at ${place} (lead ${i})`;
    if (!forbidden.has(norm(candidate)) && !choices.some(choice => norm(choice) === norm(candidate))) choices.push(candidate);
  }
  return choices;
}

export function deterministicFallback(context = {}, reason = 'gateway_unavailable') {
  const state = context?.campaign?.world_state || {};
  const previousChoices = Array.isArray(state.choices) ? state.choices.map(value => clean(value)).filter(Boolean) : [];
  const lastAction = clean(context?.player_action, 240);
  const place = clean(state.location || state.scene_label || 'the contested ground', 100);
  const beat = Math.max(1, Number(state?.story_progression?.beat) || Number(state?.last_turn) || 1);
  const developments = [
    'The move exposes a trail leading away from the old confrontation. The opposition withdraws with something valuable, while a witness signals from a newly opened route.',
    'The balance breaks decisively. An ally is cut off, the safest route closes, and the opposition begins regrouping somewhere beyond sight.',
    'A hidden participant finally acts. New evidence changes the meaning of the last encounter, but recovering the truth now carries an immediate cost.',
    'The old standoff ends. A dangerous passage opens as the opposition loses control of the scene, forcing the party to choose what matters most.',
  ];
  return {
    narrative: clean(`At ${place}, ${developments[beat % developments.length]} The consequence is permanent; repeating the previous decision is no longer possible.`, 900),
    choices: fallbackChoices(state, previousChoices, lastAction),
    quest: null,
    faction_updates: [],
    npc_updates: [],
    generation: { mode: 'deterministic_fallback', reason },
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const backend=gameBackend();if(!backend)return res.status(503).json({error:'preview_backend_not_configured'});
  const SUPABASE_URL=backend.url,SUPABASE_KEY=backend.key;
  res.setHeader('Cache-Control','no-store');
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return res.status(401).json({ error: 'unauthorized' });

  const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, { signal:AbortSignal.timeout(5000),headers: { apikey: SUPABASE_KEY, Authorization: auth } });
  if (!userResponse.ok) return res.status(401).json({ error: 'unauthorized' });
  const user = await userResponse.json();
  const body = req.body || {};
  const campaignId = clean(body.campaign_id, 80);
  if (!campaignId) return res.status(400).json({ error: 'campaign_id_required' });

  const membershipResponse = await fetch(`${SUPABASE_URL}/rest/v1/campaign_members?campaign_id=eq.${encodeURIComponent(campaignId)}&user_id=eq.${encodeURIComponent(user.id)}&status=eq.ACTIVE&select=role&limit=1`, { signal:AbortSignal.timeout(5000),headers: { apikey: SUPABASE_KEY, Authorization: auth, Accept: 'application/json' } });
  if (!membershipResponse.ok) return res.status(403).json({ error: 'campaign_access_denied' });
  const memberships = await membershipResponse.json();
  if (!['OWNER', 'GM', 'PLAYER'].includes(memberships?.[0]?.role)) return res.status(403).json({ error: 'player_role_required' });

  const quota=await fetch(`${SUPABASE_URL}/rest/v1/rpc/admit_game_narration`,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({p_campaign_id:campaignId}),signal:AbortSignal.timeout(5000)});
  if(!quota.ok)return res.status(503).json({error:'narration_admission_unavailable'});
  if(await quota.json()!==true){res.setHeader('Retry-After','60');return res.status(429).json({error:'narration_rate_limited'});}
  const streaming=String(req.headers.accept||'').includes('text/event-stream');
  let streamStarted=false;
  const emit=(event,data)=>{if(!streamStarted){res.setHeader('Content-Type','text/event-stream');res.setHeader('X-Accel-Buffering','no');res.flushHeaders?.();streamStarted=true;}res.write(encodeEvent(event,data));};
  const finish=value=>{if(!streaming)return res.status(200).json(value);emit('result',value);return res.end();};
  // Deterministic narration is the only active execution path; credentials cannot change it.
  return finish(deterministicFallback(body.context || {}, 'local_rules'));
}
