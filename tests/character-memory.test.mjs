import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCharacterMemory} from '../src/character-memory.js';
const characters=[{id:'guard',campaign_id:'c',status:'ACTIVE'},{id:'merchant',campaign_id:'c',status:'ACTIVE'},{id:'absent',campaign_id:'c',status:'MISSING'}];
const event=(id,turn_no,extra={})=>({id,turn_no,campaign_id:'c',committedAsserted:true,player_id:'p',outcome:'The guard received help.',outcomeReference:'fixture-'+id,witness_ids:['guard'],directed_effects:[{npc_id:'guard',kind:'aid'}],...extra});
const run=(events,extra={})=>projectCharacterMemory({mode:'synthetic_fixture',campaignId:'c',characters,events,...extra});
test('only witnesses remember and only explicitly directed effects alter relationships',()=>{
 const r=run([event('a',1,{witness_ids:['guard','merchant','absent']})]);
 assert.deepEqual(r.memories.map(m=>m.npc_id),['guard','merchant']);
 assert.equal(r.relationshipUpdates.length,1);
 assert.equal(r.relationshipUpdates[0].npc_id,'guard');
 assert.equal(r.relationshipUpdates[0].trust,3);
});
test('cross-campaign, uncommitted, unwitnessed and replayed events cannot alter projections',()=>{
 const r=run([event('a',1,{campaign_id:'foreign'}),event('b',2,{committedAsserted:false}),event('c',3,{directed_effects:[{npc_id:'merchant',kind:'aid'}]}),event('d',4)],{priorReceiptIds:['d']});
 assert.equal(r.memories.length,0);assert.equal(r.relationshipUpdates.length,0);
 assert.equal(r.rows.filter(r=>r.kind==='excluded').length,4);
 assert.equal(run([event('x',1),event('x',2)]).kind,'unavailable');
});
test('relationship deltas are bounded and input snapshots remain unchanged',()=>{
 const relationships=[{campaign_id:'c',npc_id:'guard',target_type:'PLAYER',target_id:'p',score:99,trust:99,fear:0,respect:99}];
 const original=structuredClone(relationships);
 const r=run([event('a',1),event('b',2,{directed_effects:[{npc_id:'guard',kind:'promise_broken'}]})],{relationships});
 assert.deepEqual(relationships,original);
 assert.equal(r.relationshipUpdates[0].score,96);
 assert.equal(r.relationshipUpdates[0].trust,96);
 assert.equal(r.relationshipUpdates[0].respect,100);
 assert.equal(r.receiptIds.length,2);
});
