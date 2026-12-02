/** Phase III synthetic reference-only orchestration. No public endpoint.
 * Authentication and active campaign GM/OWNER authorization belong to trusted
 * server adapters; the commit adapter must recheck both authorization and
 * source/snapshot revision atomically. Never consume client-proposed outcomes.
 */
import {projectCharacterMemory} from '../../src/character-memory.js';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const int=v=>Number.isSafeInteger(v)&&v>=0&&v<2147483647;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const reply=(status,body)=>({status,body});
export function createCharacterMemoryService({authenticate,loadAuthorizedOutcome,appendAuthorizedProjection}={}){
 if([authenticate,loadAuthorizedOutcome,appendAuthorizedProjection].some(f=>typeof f!=='function'))throw new TypeError('server dependencies required');
 return async ({authorization,body}={})=>{
  const match=typeof authorization==='string'&&authorization.length<=8192&&/^Bearer ([^\s]+)$/.exec(authorization);
  if(!match)return reply(401,{error:'authentication_required'});
  try{
   const actor=await authenticate(match[1]);
   if(!uuid(actor?.id))return reply(401,{error:'invalid_session'});
   if(!exact(body,['campaignId','outcomeId','requestId','expectedRevision'])||!uuid(body.campaignId)||!id(body.outcomeId)||!uuid(body.requestId)||!int(body.expectedRevision))return reply(400,{error:'invalid_request'});
   const request={campaignId:body.campaignId,outcomeId:body.outcomeId,requestId:body.requestId,expectedRevision:body.expectedRevision};
   const record=await loadAuthorizedOutcome({actorId:actor.id,...request});
   if(!record||record.actorId!==actor.id||record.campaignId!==request.campaignId||record.outcomeId!==request.outcomeId||record.active!==true||!['OWNER','GM'].includes(record.role))return reply(403,{error:'campaign_not_authorized'});
   if(!id(record.sourceRevision))return reply(503,{error:'outcome_source_unavailable'});
   if(record.replay){
    const r=record.replay;
    if(r.actorId!==actor.id||r.campaignId!==request.campaignId||r.outcomeId!==request.outcomeId||r.requestId!==request.requestId||r.expectedRevision!==request.expectedRevision)return reply(409,{error:'conflicting_projection_replay'});
    return reply(200,r.receipt);
   }
   if(record.currentRevision!==request.expectedRevision)return reply(409,{error:'stale_projection_revision'});
   const input=record.input;
   if(input?.mode!=='synthetic_fixture'||input.campaignId!==request.campaignId||!Array.isArray(input.events)||input.events.length!==1||input.events[0]?.id!==request.outcomeId||input.events[0]?.committedAsserted!==true)return reply(422,{error:'qualified_fixture_required'});
   const result=projectCharacterMemory(input);
   if(result.kind!=='projection'||result.receiptIds.length!==1||result.receiptIds[0]!==request.outcomeId)return reply(422,{error:'outcome_unqualified'});
   const committed=await appendAuthorizedProjection({actorId:actor.id,...request,sourceRevision:record.sourceRevision,input,result});
   if(committed?.kind==='denied')return reply(403,{error:'campaign_not_authorized'});
   if(committed?.kind==='conflict')return reply(409,{error:'projection_commit_conflict'});
   if(committed?.kind!=='committed'||committed.receipt?.revision!==request.expectedRevision+1||committed.receipt?.requestId!==request.requestId||committed.receipt?.outcomeId!==request.outcomeId)return reply(503,{error:'projection_commit_unavailable'});
   return reply(200,committed.receipt);
  }catch{return reply(503,{error:'projection_service_unavailable'});}
 };
}
