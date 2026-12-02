import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacterMemoryService} from '../server/services/characterMemoryService.js';
const actorId='10000000-0000-0000-0000-000000000001',campaignId='20000000-0000-0000-0000-000000000001',requestId='30000000-0000-0000-0000-000000000001';
const body={campaignId,outcomeId:'event-a',requestId,expectedRevision:0};
const input={mode:'synthetic_fixture',campaignId,characters:[{id:'guard',campaign_id:campaignId,status:'ACTIVE'},{id:'merchant',campaign_id:campaignId,status:'ACTIVE'}],relationships:[],events:[{id:'event-a',turn_no:1,campaign_id:campaignId,committedAsserted:true,player_id:'fictional-player',outcome:'Fictional aid',outcomeReference:'fixture-a',witness_ids:['guard'],directed_effects:[{npc_id:'guard',kind:'aid'}]}]};
const record={actorId,campaignId,outcomeId:'event-a',role:'GM',active:true,sourceRevision:'event-1',currentRevision:0,input};
function setup(overrides={}){
 let commits=0,loads=0;
 const service=createCharacterMemoryService({authenticate:async token=>token==='fixture-token'?{id:actorId}:null,loadAuthorizedOutcome:async()=>{loads++;return structuredClone(record)},appendAuthorizedProjection:async args=>{commits++;assert.equal(args.actorId,actorId);assert.equal(args.sourceRevision,'event-1');return {kind:'committed',receipt:{revision:1,requestId,outcomeId:body.outcomeId,projection:args.result}}},...overrides});
 return {invoke:(b=body,authorization='Bearer fixture-token')=>service({body:b,authorization}),counts:()=>({commits,loads})};
}
test('authorized GM reference computes memory from server-owned outcome and historical roster',async()=>{
 const s=setup();const r=await s.invoke();assert.equal(r.status,200);assert.equal(r.body.projection.memories.length,1);assert.equal(r.body.projection.relationshipUpdates[0].trust,3);assert.deepEqual(s.counts(),{commits:1,loads:1});
});
test('unauthenticated, forged witnesses and inactive or unauthorized roles cannot commit',async()=>{
 const s=setup();assert.equal((await s.invoke(body,'Bearer wrong')).status,401);assert.equal((await s.invoke({...body,witness_ids:['merchant']})).status,400);assert.deepEqual(s.counts(),{commits:0,loads:0});
 for(const patch of [{role:'PLAYER'},{role:'SPECTATOR'},{active:false},{campaignId:'foreign'},{actorId:'other'}])assert.equal((await setup({loadAuthorizedOutcome:async()=>({...record,...patch})}).invoke()).status,403);
});
test('replay is actor/campaign/outcome/request bound and commit-time revocation is refused',async()=>{
 assert.equal((await setup({loadAuthorizedOutcome:async()=>({...record,currentRevision:1})}).invoke()).status,409);
 assert.equal((await setup({appendAuthorizedProjection:async()=>({kind:'denied'})}).invoke()).status,403);
 const replay={actorId,...body,receipt:{revision:1,requestId,outcomeId:body.outcomeId}};
 const s=setup({loadAuthorizedOutcome:async()=>({...record,currentRevision:3,replay})});assert.deepEqual((await s.invoke()).body,replay.receipt);assert.equal(s.counts().commits,0);
 assert.equal((await setup({loadAuthorizedOutcome:async()=>({...record,replay:{...replay,outcomeId:'other'}})}).invoke()).status,409);
});
test('real assertions remain disabled and backend errors are sanitized',async()=>{
 assert.equal((await setup({loadAuthorizedOutcome:async()=>({...record,input:{...input,mode:'committed_outcome_asserted'}})}).invoke()).status,422);
 assert.equal((await setup({loadAuthorizedOutcome:async()=>({...record,input:{...input,events:[{...input.events[0],committedAsserted:false}]}})}).invoke()).status,422);
 assert.deepEqual(await setup({appendAuthorizedProjection:async()=>{throw Error('private detail')}}).invoke(),{status:503,body:{error:'projection_service_unavailable'}});
});
