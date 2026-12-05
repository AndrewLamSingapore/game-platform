import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {replayLocalJournal} from '../src/tabletop/saved-practice-controller.js';
import {DEMO_STAGES} from '../src/tabletop/demo-data.js';
import {createTabletopState,applyTabletopAction} from '../supabase/functions/_shared/tabletop-rules.js';
const script=fileURLToPath(new URL('../scripts/portable-tabletop.py',import.meta.url));
function run(journal){
 return spawnSync(process.env.PYTHON||'python3',['-I','-S',script],{input:JSON.stringify(journal),encoding:'utf8',timeout:15000,maxBuffer:1024*1024});
}
function parity(actions){
 const journal={version:1,actions};
 const result=run(journal);
 assert.equal(result.status,0,result.stderr||String(result.error));
 assert.deepEqual(JSON.parse(result.stdout),replayLocalJournal(JSON.stringify(journal)));
}
test('portable Python journal matches complete canonical state at every demo checkpoint',()=>{
 for(const stage of DEMO_STAGES)for(let n=0;n<=stage.actions.length;n++)parity(stage.actions.slice(0,n));
 const defeat=DEMO_STAGES.find(x=>x.id==='nightfall').actions;
 parity([...defeat,{type:'RESTART'},{type:'MOVE',destination:'ashfield-crossing'},{type:'PLAY_CARD',card_id:'guard:2'}]);
});
test('portable replay matches seeded legal-action walks including shuffle and restart',()=>{
 let rnd=123456789;
 for(let trial=0;trial<8;trial++){
  let state=createTabletopState(),actions=[];
  for(let step=0;step<32;step++){
   const choices=state.status==='active'?[...['gatehouse','lantern-market','watchtower','whisper-grove','old-archive','ashfield-crossing'].map(destination=>({type:'MOVE',destination})),...state.hand.map(card_id=>({type:'PLAY_CARD',card_id})),{type:'END_TURN'}]:[{type:'RESTART'}];
   const legal=[];
   for(const action of choices){try{legal.push({action,state:applyTabletopAction(state,{...action,expected_revision:state.revision}).state})}catch{}}
   assert.ok(legal.length);rnd=(Math.imul(rnd,1664525)+1013904223)>>>0;
   const next=legal[rnd%legal.length];actions.push(next.action);state=next.state;
  }
  parity(actions);
 }
});
test('portable replay rejects invalid journals without producing a state',()=>{
 const bad=[
 {version:1,actions:[{type:'MOVE',destination:'old-archive'}]},
 {version:1,actions:[{type:'PLAY_CARD',card_id:'mend:1'}]},
 {version:1,actions:[{type:'RESTART'}]},
 {version:1,actions:[{type:'END_TURN',extra:true}]},
 {version:1,actions:Array(257).fill({type:'END_TURN'})},
 {version:2,actions:[]},{version:1,actions:[],state:{}}
 ];
 for(const journal of bad){assert.throws(()=>replayLocalJournal(JSON.stringify(journal)));const r=run(journal);assert.equal(r.status,2);assert.equal(r.stdout,'');}
});
