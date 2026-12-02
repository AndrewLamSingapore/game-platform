import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {createCharacterMemoryService} from '../server/services/characterMemoryService.js';
export async function verifyCharacterGoTrue({url,publicKey,admin,owner,visitor,spectator,campaignId,signed}){
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(url))throw Error('disposable loopback only');
 const verifier=createClient(url,publicKey,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
 const actor=signed[0].id;
 const input={mode:'synthetic_fixture',campaignId,characters:[{id:'fixture-guard',campaign_id:campaignId,status:'ACTIVE'}],relationships:[],events:[{id:'fixture-turn',campaign_id:campaignId,turn_no:1,committedAsserted:true,player_id:actor,outcome:'Fictional guard helped',outcomeReference:'fixture-record',witness_ids:['fixture-guard'],directed_effects:[{npc_id:'fixture-guard',kind:'aid'}]}]};
 let commits=0;
 const membership=async(actorId,id)=>{
  const r=await admin.from('campaign_members').select('role,status').eq('campaign_id',id).eq('user_id',actorId).maybeSingle();
  if(r.error)throw Error('membership lookup failed');
  return r.data;
 };
 const service=createCharacterMemoryService({
  authenticate:async token=>{const r=await verifier.auth.getUser(token);return r.error?null:{id:r.data.user?.id};},
  loadAuthorizedOutcome:async a=>{
   const m=await membership(a.actorId,a.campaignId);
   if(!m||a.campaignId!==campaignId||a.outcomeId!=='fixture-turn')return null;
   return {actorId:a.actorId,campaignId:a.campaignId,outcomeId:a.outcomeId,active:m.status==='ACTIVE',role:m.role,sourceRevision:'fixture-1',currentRevision:0,input};
  },
  // Deliberately NOT a persistence adapter; transactional tests run separately.
  appendAuthorizedProjection:async a=>{const m=await membership(a.actorId,a.campaignId);if(!m||m.status!=='ACTIVE'||!['OWNER','GM'].includes(m.role))return {kind:'denied'};commits++;return {kind:'committed',receipt:{revision:1,requestId:a.requestId,outcomeId:a.outcomeId,projection:a.result}};}
 });
 const body={campaignId,outcomeId:'fixture-turn',requestId:randomUUID(),expectedRevision:0};
 const request=(token,b=body)=>service({authorization:'Bearer '+token,body:b});
 assert.equal((await request(signed[0].token+'invalid')).status,401);
 assert.equal((await request(publicKey)).status,401);
 assert.equal((await request(signed[1].token)).status,403);
 assert.equal((await request(signed[2].token)).status,403);
 assert.equal((await request(signed[0].token,{...body,campaignId:randomUUID()})).status,403);
 assert.equal((await request(signed[0].token,{...body,witness_ids:['forged']})).status,400);
 assert.equal(commits,0);
 const ok=await request(signed[0].token);
 assert.equal(ok.status,200);assert.equal(ok.body.projection.memories.length,1);assert.equal(commits,1);
 console.log('PASS character service verified real disposable GoTrue identities and campaign membership; projection commit stub only');
}
