import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectCharacterMemory} from '../src/character-memory.js';
import {verifyCharacterAuthorization} from './character-memory-auth-postgres.mjs';
const lit=v=>"'"+String(v).replaceAll("'","''")+"'";
const json=v=>lit(JSON.stringify(v))+'::jsonb';
const call=(campaign,rev,request,projection=projectCharacterMemory(request))=>'select character_memory_candidate.append_projection('+[lit(campaign)+'::uuid',rev,json(request),json(projection)].join(',')+');';
export async function verifyCharacterMemoryPostgres({database,campaign,owner,sql,parallelSql,rejects,pass}){
 if(database!=='candidate'||[sql,parallelSql,rejects,pass].some(x=>typeof x!=='function'))throw Error('disposable candidate required');
 sql(database,readFileSync(new URL('./fixtures/character-memory-receipts.sql',import.meta.url),'utf8'));
 const characters=[{id:'guard',campaign_id:campaign,status:'ACTIVE'},{id:'merchant',campaign_id:campaign,status:'ACTIVE'}];
 const make=(id,turn,relationships=[],kind='aid',outcomeRef='fixture-'+id)=>({mode:'synthetic_fixture',campaignId:campaign,characters,relationships,events:[{id,turn_no:turn,campaign_id:campaign,committedAsserted:true,player_id:owner,outcome:'Fictional outcome '+id,outcomeReference:outcomeRef,witness_ids:['guard','merchant'],directed_effects:[{npc_id:'guard',kind}]}]});
 const firstRequest=make('a',1),firstCall=call(campaign,0,firstRequest),first=JSON.parse(sql(database,firstCall));
 assert.equal(first.revision,1);assert.equal(first.relationships[0].trust,3);assert.equal(first.projection.memories.length,2);
 assert.deepEqual(JSON.parse(sql(database,firstCall)),first);
 rejects(database,call(campaign,0,make('a',1,[],'harm')),/conflicting_character_replay/);
 const candidates=[make('b',2,first.relationships,'aid'),make('c',2,first.relationships,'harm')];
 const results=await Promise.allSettled(candidates.map(req=>parallelSql(database,call(campaign,1,req))));
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.match(String(results.find(x=>x.status==='rejected').reason),/stale_character_revision/);
 const winner=JSON.parse(results.find(x=>x.status==='fulfilled').value);
 assert.equal(winner.revision,2);
 assert.equal(winner.relationships[0].trust,results[0].status==='fulfilled'?6:-1);
 rejects(database,call(campaign,2,make('d',3,[])),/relationship_snapshot_conflict/);
 rejects(database,call(campaign,2,make('e',3,winner.relationships,'aid','fixture-a')),/duplicate_outcome_reference/);
 rejects(database,call(campaign,2,make('f',1,winner.relationships)),/nonascending_character_turn/);
 rejects(database,'set local role authenticated; '+firstCall,/permission denied/);
 rejects(database,'set local role anon; select * from character_memory_candidate.receipts;',/permission denied/);
 assert.equal(sql(database,'select count(*) from character_memory_candidate.receipts;'),'2');
 pass('character memory candidate: atomic projection, ordered turns, exact replay and private ledger');
 const authorized=await verifyCharacterAuthorization({database,campaign,owner,sql,parallelSql,rejects,pass,make,winner});
 return {firstCall,first,winner:authorized.receipt,campaign,authorized};
}
export function verifyCharacterMemoryRestore({sql,database,fixture}){
 if(database!=='recovered')throw Error('disposable restore required');
 assert.deepEqual(JSON.parse(sql(database,fixture.firstCall)),fixture.first);
 assert.deepEqual(JSON.parse(sql(database,'select relationships from character_memory_candidate.streams where campaign_id='+lit(fixture.campaign)+'::uuid;')),fixture.winner.relationships);
 assert.equal(sql(database,'select count(*) from character_memory_candidate.receipts;'),'3');
 assert.equal(sql(database,'select count(*) from character_memory_candidate.authorized_receipts;'),'1');
}
