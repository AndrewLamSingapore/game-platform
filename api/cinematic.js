import { gameBackend } from '../lib/game-backend.js';

// The browser owns prepared, replayable cinematics. This historical route
// cannot start or poll a video provider. Preserve authorized read-only history.
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
  const backend=gameBackend();
  if(!backend)return res.status(503).json({error:'preview_backend_not_configured'});
  const auth=req.headers.authorization||'';
  if(!auth.startsWith('Bearer '))return res.status(401).json({error:'unauthorized'});
  const headers={apikey:backend.key,Authorization:auth,Accept:'application/json'};
  try {
    const user=await fetch(backend.url+'/auth/v1/user',{headers,signal:AbortSignal.timeout(5000)});
    if(!user.ok)return res.status(401).json({error:'unauthorized'});
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    if(body.action==='start')return res.status(410).json({error:'provider_video_retired',mode:'browser_prepared',message:'Use the replayable cinematic scene on the game screen. No provider video is generated.'});
    if(body.action!=='status')return res.status(400).json({error:'unsupported_action'});
    if(typeof body.job_id!=='string'||! /^[0-9a-f-]{36}$/i.test(body.job_id))return res.status(400).json({error:'invalid_job_id'});
    const jobs=await fetch(backend.url+'/rest/v1/cinematic_jobs?id=eq.'+encodeURIComponent(body.job_id)+'&select=id,campaign_id,source_turn,scene_key,status,progress,duration_seconds,model,media_type,error_code&limit=1',{headers,signal:AbortSignal.timeout(5000)});
    if(!jobs.ok)return res.status(403).json({error:'campaign_access_denied'});
    const job=(await jobs.json())?.[0];
    if(!job)return res.status(404).json({error:'cinematic_job_not_found'});
    // Database RLS remains authoritative; never return external media URLs or poll old operations.
    return res.status(200).json({job:{...job,output_url:null},mode:'historical_metadata_only'});
  }catch{return res.status(503).json({error:'historical_cinematic_unavailable'});}
}
