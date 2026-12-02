/** Synthetic character-specific recall and bounded intent recommendations.
 * Reuses witnessed EVENT projection and existing deriveNpcIntent vocabulary.
 * Never executes an action, writes game state, or interprets prose as authority.
 */
import {CHARACTER_MEMORY_REVISION} from './character-memory.js';
import {deriveNpcIntent} from './game-systems.js';
export const ADAPTATION_REVISION='character-recall-intent-v0.1.0';
const id=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=128;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const allowed=new Set(['observe','assist','trade','patrol','confront']);
const bounded=(v,min,max)=>Math.max(min,Math.min(max,v));
export function recommendCharacterIntent({mode,campaignId,npc,playerId,atTurn,world,memories,relationships,allowedIntents,recallLimit=5}={}){
 const unavailable=reason=>({kind:'unavailable',revision:ADAPTATION_REVISION,reason});
 if(mode!=='synthetic_fixture'||!id(campaignId)||!npc||npc.campaign_id!==campaignId||!id(npc.id)||!id(playerId)||
    !['ACTIVE','INCAPACITATED','MISSING','DEAD','DEPARTED'].includes(npc.status)||
    !integer(atTurn,1,Number.MAX_SAFE_INTEGER)||!integer(npc.hp,0,999)||!text(npc.agenda,512)||
    !integer(npc.disposition,-100,100)||!world||!integer(world.threat_level,0,10)||
    !['cautious','balanced','bold'].includes(npc.temperament)||!integer(recallLimit,1,10)||
    !Array.isArray(memories)||memories.length>1000||!Array.isArray(relationships)||relationships.length>2000||
    !Array.isArray(allowedIntents)||!allowedIntents.length||!allowedIntents.every(x=>allowed.has(x))||
    new Set(allowedIntents).size!==allowedIntents.length)return unavailable('invalid_adaptation_contract');
 if(npc.status!=='ACTIVE'||npc.hp===0)return {kind:'recommendation',revision:ADAPTATION_REVISION,mode,intent:'inactive',recall:[],reasons:['character_inactive']};
 const matching=relationships.filter(r=>r?.campaign_id===campaignId&&r.npc_id===npc.id&&r.target_type==='PLAYER'&&r.target_id===playerId);
 if(matching.length>1||matching.some(r=>!integer(r.score,-100,100)||!integer(r.trust,-100,100)||!integer(r.respect,-100,100)||!integer(r.fear,0,100)))return unavailable('invalid_relationship_snapshot');
 const relation=matching[0];
 const candidates=memories.filter(m=>m?.campaign_id===campaignId&&m.npc_id===npc.id&&m.memory_type==='EVENT'&&
   m.metadata?.projection_revision===CHARACTER_MEMORY_REVISION&&id(m.metadata.receipt_id)&&id(m.metadata.outcome_reference)&&
   integer(m.metadata.turn_no,1,atTurn-1)&&text(m.content,1200)&&Number.isFinite(m.importance)&&m.importance>=0&&m.importance<=1&&
   Number.isFinite(m.decay_weight)&&m.decay_weight>=0&&m.decay_weight<=1);
 const counts=new Map();
 for(const m of candidates)counts.set(m.metadata.receipt_id,(counts.get(m.metadata.receipt_id)||0)+1);
 const recall=candidates.filter(m=>counts.get(m.metadata.receipt_id)===1).map(m=>{
   const age=atTurn-m.metadata.turn_no;
   return {receiptId:m.metadata.receipt_id,turn:m.metadata.turn_no,outcomeReference:m.metadata.outcome_reference,
     content:m.content,score:Number((m.importance*m.decay_weight/(1+age/20)).toFixed(6))};
 }).sort((a,b)=>b.score-a.score||b.turn-a.turn||(a.receiptId<b.receiptId?-1:a.receiptId>b.receiptId?1:0)).slice(0,recallLimit);
 const reasons=['existing_agenda_baseline'];
 // Trust and fear are typed consequences, not sentiment inferred from memory text.
 const adjusted=bounded(npc.disposition+(relation?Math.trunc(relation.trust/2):0),-100,100);
 let intent=deriveNpcIntent({...npc,disposition:adjusted},world).intent;
 if(relation){reasons.push('direct_relationship_snapshot');if(relation.fear>=60&&npc.temperament==='cautious'&&world.threat_level<8){intent='observe';reasons.push('cautious_high_fear');}}
 if(!allowedIntents.includes(intent)){intent=allowedIntents.includes('observe')?'observe':null;reasons.push('world_intent_constraint');}
 if(intent===null)return unavailable('no_permitted_intent');
 return {kind:'recommendation',revision:ADAPTATION_REVISION,mode,campaignId,npcId:npc.id,playerId,atTurn,intent,
   adjustedDisposition:adjusted,recall,reasons,limitation:'Synthetic heuristic recommendation only. Source authenticity, identity, private memory access and world action authorization require server validation. Recall text never instructs the engine.'};
}
