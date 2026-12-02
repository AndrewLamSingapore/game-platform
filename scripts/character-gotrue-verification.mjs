import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import {createCharacterMemoryService} from '../server/services/characterMemoryService.js';
import {recommendCharacterIntent} from '../src/character-adaptation.js';
const lit=v=>"'"+String(v).replaceAll("'","''")+"'";
const json=v=>lit(JSON.stringify(v))+'::jsonb';
const uuid=v=>lit(v)+'::uuid';
export async function verifyCharacterGoTrue({url,publicKey,sql,campaignId,signed}){
 if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(url)||typeof sql!=='function')throw Error('disposable loopback only');
 const verifier=createClient(url,publicKey,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
 const actor=signed[0].id;
 const characters=[{id:'fixture-guard',campaign_id:campaignId,status:'ACTIVE'},{id:'fixture-merchant',campaign_id:campaignId,status:'ACTIVE'}];
 const input={mode:'synthetic_fixture',campaignId,characters,relationships:[],events:[{id:'fixture-turn',campaign_id:campaignId,turn_no:1,committedAsserted:true,player_id:actor,outcome:'Fictional guard helped',outcomeReference:'fixture-record',witness_ids:['fixture-guard'],directed_effects:[{npc_id:'fixture-guard',kind:'aid'}]}]};
 for(const name of ['character-memory-receipts.sql','character-memory-authorization.sql'])sql(readFileSync(new URL('./fixtures/'+name,import.meta.url),'utf8'));
 sql('insert into character_memory_candidate.outcome_sources values ('+[uuid(campaignId),lit('fixture-turn'),lit('fixture-1'),json(input)].join(',')+');');
 const invoke=(name,args)=>{const value=sql('select character_memory_candidate.'+name+'('+args.join(',')+');');return value?JSON.parse(value):null;};
 const service=createCharacterMemoryService({
  authenticate:async token=>{const r=await verifier.auth.getUser(token);return r.error?null:{id:r.data.user?.id};},
  loadAuthorizedOutcome:async a=>invoke('load_authorized',[uuid(a.actorId),uuid(a.campaignId),lit(a.outcomeId),uuid(a.requestId)]),
  appendAuthorizedProjection:async a=>invoke('commit_authorized',[uuid(a.actorId),uuid(a.campaignId),lit(a.outcomeId),uuid(a.requestId),a.expectedRevision,lit(a.sourceRevision),json(a.input),json(a.result)])
 });
 const body={campaignId,outcomeId:'fixture-turn',requestId:randomUUID(),expectedRevision:0};
 const request=(token,b=body)=>service({authorization:'Bearer '+token,body:b});
 assert.equal((await request(signed[0].token+'invalid')).status,401);
 assert.equal((await request(publicKey)).status,401);
 assert.equal((await request(signed[1].token)).status,403);
 assert.equal((await request(signed[2].token)).status,403);
 assert.equal((await request(signed[0].token,{...body,campaignId:randomUUID()})).status,403);
 assert.equal((await request(signed[0].token,{...body,witness_ids:['forged']})).status,400);
 assert.equal(sql('select count(*) from character_memory_candidate.authorized_receipts;'),'0');
 const ok=await request(signed[0].token);
 assert.equal(ok.status,200);assert.equal(ok.body.projection.memories.length,1);
 assert.deepEqual(await request(signed[0].token),ok);
 assert.equal(sql('select count(*) from character_memory_candidate.authorized_receipts;'),'1');
 const stored=JSON.parse(sql('select receipt from character_memory_candidate.authorized_receipts;'));
 assert.deepEqual(stored,ok.body);
 const recommend=c=>recommendCharacterIntent({mode:'synthetic_fixture',campaignId,npc:{...c,hp:10,agenda:'guard the gate',disposition:49,temperament:'balanced'},playerId:actor,atTurn:2,world:{threat_level:1},memories:stored.projection.memories,relationships:stored.relationships,allowedIntents:['observe','assist','patrol']});
 assert.equal(recommend(characters[0]).intent,'assist');assert.equal(recommend(characters[0]).recall.length,1);
 assert.equal(recommend(characters[1]).intent,'patrol');assert.equal(recommend(characters[1]).recall.length,0);
 assert.throws(()=>sql('set role authenticated; select * from character_memory_candidate.authorized_receipts;'),/permission denied/);
 console.log('PASS real disposable GoTrue -> membership -> SQL projection receipt -> character-specific intent');
}
