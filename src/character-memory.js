/** Offline character-memory projection candidate for existing npc_memory and
 * npc_relationships records. No database, model, network, or game authority.
 * A trusted server must later establish committed turns, witnesses and outcomes.
 */
export const CHARACTER_MEMORY_REVISION='witnessed-memory-v0.1.0';
const id=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=128;
const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=1200;
const bounded=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const effects={
  aid:{score:3,trust:3,fear:0,respect:3},
  harm:{score:-4,trust:-4,fear:4,respect:0},
  promise_kept:{score:3,trust:3,fear:0,respect:3},
  promise_broken:{score:-4,trust:-4,fear:0,respect:0},
  neutral:{score:0,trust:0,fear:0,respect:0}
};
export function projectCharacterMemory({mode,campaignId,characters,events,relationships=[],priorReceiptIds=[]}={}) {
 const reject=reason=>({kind:'unavailable',revision:CHARACTER_MEMORY_REVISION,reason});
 if(!['synthetic_fixture','committed_outcome_asserted'].includes(mode)||!id(campaignId)||!Array.isArray(characters)||
    characters.length>200||!Array.isArray(events)||events.length>200||!Array.isArray(relationships)||relationships.length>2000||
    !Array.isArray(priorReceiptIds)||priorReceiptIds.length>10000||!priorReceiptIds.every(id))return reject('invalid_contract');
 if(characters.some(c=>!c||!id(c.id)||c.campaign_id!==campaignId||!['ACTIVE','INCAPACITATED','MISSING','DEAD','DEPARTED'].includes(c.status))||
    new Set(characters.map(c=>c.id)).size!==characters.length)return reject('invalid_character_roster');
 const roster=new Map(characters.map(c=>[c.id,c]));
 const key=(npc,target)=>JSON.stringify([npc,target]);
 const rels=new Map();
 for(const r of relationships){
   if(!r||r.campaign_id!==campaignId||!roster.has(r.npc_id)||r.target_type!=='PLAYER'||!id(r.target_id)||
      !bounded(r.score,-100,100)||!bounded(r.trust,-100,100)||!bounded(r.fear,0,100)||!bounded(r.respect,-100,100)||
      rels.has(key(r.npc_id,r.target_id)))return reject('invalid_relationship_snapshot');
   rels.set(key(r.npc_id,r.target_id),{campaign_id:campaignId,npc_id:r.npc_id,target_type:'PLAYER',target_id:r.target_id,
      score:r.score,trust:r.trust,fear:r.fear,respect:r.respect});
 }
 if(events.some(e=>!e||!id(e.id))||new Set(events.map(e=>e.id)).size!==events.length||
    new Set(priorReceiptIds).size!==priorReceiptIds.length)return reject('duplicate_or_missing_receipt');
 const prior=new Set(priorReceiptIds);
 let previousTurn=0;
 const rows=[],memories=[],changed=new Set();
 for(const e of events){
   const skip=reason=>rows.push({id:e.id,kind:'excluded',reason});
   if(e.campaign_id!==campaignId||e.committedAsserted!==true||!bounded(e.turn_no,1,Number.MAX_SAFE_INTEGER)||
      !id(e.player_id)||!text(e.outcome)||!id(e.outcomeReference)||!Array.isArray(e.witness_ids)||e.witness_ids.length>200||
      !e.witness_ids.every(w=>roster.has(w))||new Set(e.witness_ids).size!==e.witness_ids.length||
      !Array.isArray(e.directed_effects)||e.directed_effects.length>200){skip('unqualified_event');continue;}
   if(e.turn_no<=previousTurn){skip('nonascending_turn');continue;}
   previousTurn=e.turn_no;
   if(prior.has(e.id)){skip('already_projected');continue;}
   if(e.directed_effects.some(d=>!d||!e.witness_ids.includes(d.npc_id)||!Object.hasOwn(effects,d.kind))||
      new Set(e.directed_effects.map(d=>d.npc_id)).size!==e.directed_effects.length){skip('invalid_directed_effect');continue;}
   const active=e.witness_ids.filter(w=>roster.get(w).status==='ACTIVE');
   for(const npc of active){
     const effect=e.directed_effects.find(d=>d.npc_id===npc);
     memories.push({campaign_id:campaignId,npc_id:npc,memory_type:'EVENT',content:e.outcome,
       metadata:{receipt_id:e.id,turn_no:e.turn_no,outcome_reference:e.outcomeReference,projection_revision:CHARACTER_MEMORY_REVISION},
       importance:effect&&effect.kind!=='neutral'?.8:.5,decay_weight:1});
     if(!effect||effect.kind==='neutral')continue;
     const k=key(npc,e.player_id);
     const r=rels.get(k)||{campaign_id:campaignId,npc_id:npc,target_type:'PLAYER',target_id:e.player_id,score:0,trust:0,fear:0,respect:0};
     const delta=effects[effect.kind];
     rels.set(k,{...r,score:clamp(r.score+delta.score,-100,100),trust:clamp(r.trust+delta.trust,-100,100),
       fear:clamp(r.fear+delta.fear,0,100),respect:clamp(r.respect+delta.respect,-100,100)});
     changed.add(k);
   }
   rows.push({id:e.id,kind:'projected',witnesses:active.length,relationshipUpdates:e.directed_effects.filter(d=>active.includes(d.npc_id)&&d.kind!=='neutral').length});
 }
 return {kind:'projection',revision:CHARACTER_MEMORY_REVISION,mode,campaignId,rows,memories,
   relationshipUpdates:[...changed].map(k=>rels.get(k)),receiptIds:rows.filter(r=>r.kind==='projected').map(r=>r.id),
   limitation:'Offline fictional or asserted committed outcomes. Witness and outcome truth, authorization, atomic persistence, cross-batch order and replay prevention require trusted server verification. No production state changes.'};
}
