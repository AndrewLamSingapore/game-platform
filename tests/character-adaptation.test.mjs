import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCharacterMemory} from '../src/character-memory.js';
import {recommendCharacterIntent} from '../src/character-adaptation.js';
const characters=[{id:'guard',campaign_id:'c',status:'ACTIVE'},{id:'merchant',campaign_id:'c',status:'ACTIVE'}];
const events=[{id:'event-a',turn_no:1,campaign_id:'c',committedAsserted:true,player_id:'p',outcome:'The player helped the guard.',outcomeReference:'fixture-a',witness_ids:['guard'],directed_effects:[{npc_id:'guard',kind:'aid'}]}];
const projection=projectCharacterMemory({mode:'synthetic_fixture',campaignId:'c',characters,events});
const npc={...characters[0],hp:10,agenda:'guard the gate',disposition:49,temperament:'balanced'};
const input={mode:'synthetic_fixture',campaignId:'c',npc,playerId:'p',atTurn:2,world:{threat_level:1},memories:projection.memories,relationships:projection.relationshipUpdates,allowedIntents:['observe','assist','patrol']};
test('witnessed history is recalled and directed trust changes a character recommendation',()=>{
 const original=structuredClone(input),r=recommendCharacterIntent(input);
 assert.equal(r.intent,'assist');assert.equal(r.recall[0].receiptId,'event-a');
 assert.equal(recommendCharacterIntent({...input,relationships:[]}).intent,'patrol');
 const other=recommendCharacterIntent({...input,npc:{...npc,id:'merchant'}});
 assert.equal(other.intent,'patrol');assert.equal(other.recall.length,0);assert.deepEqual(input,original);
});
test('foreign, future and duplicated memories cannot enter recall',()=>{
 const m=input.memories[0];
 const r=recommendCharacterIntent({...input,memories:[m,structuredClone(m),{...m,campaign_id:'foreign'},{...m,metadata:{...m.metadata,receipt_id:'future',turn_no:3}}]});
 assert.equal(r.recall.length,0);
});
test('world constraints and inactive characters override adaptation',()=>{
 assert.equal(recommendCharacterIntent({...input,allowedIntents:['observe']}).intent,'observe');
 assert.equal(recommendCharacterIntent({...input,npc:{...npc,status:'DEAD'}}).intent,'inactive');
 assert.equal(recommendCharacterIntent({...input,mode:'committed_outcome_asserted'}).kind,'unavailable');
});
test('temperament and high fear can yield cautious observation',()=>{
 const r=recommendCharacterIntent({...input,npc:{...npc,temperament:'cautious'},relationships:[{...projection.relationshipUpdates[0],fear:70}]});
 assert.equal(r.intent,'observe');assert.ok(r.reasons.includes('cautious_high_fear'));
});
