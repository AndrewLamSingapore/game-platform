/** Fictional, independent character demonstration; never a campaign adapter. */
import {projectCharacterMemory} from '../src/character-memory.js';
import {recommendCharacterIntent} from '../src/character-adaptation.js';
export function mountCharacterDemo(doc){
 const campaignId='character-demo',playerId='fictional-player';
 const characters=[{id:'guard',campaign_id:campaignId,status:'ACTIVE'},{id:'merchant',campaign_id:campaignId,status:'ACTIVE'}];
 const host=doc.createElement('section');host.className='panel character-demo';host.id='characterDemo';host.setAttribute('aria-labelledby','characterDemoTitle');
 // All markup is static; calculated values are rendered as text.
 host.innerHTML='<p class="eyebrow">FICTIONAL DEMONSTRATION · NO SAVE</p><h2 id="characterDemoTitle">What characters remember</h2><p>Try a separate fictional event. It does not change your practice adventure or any saved campaign. Only the guard witnesses the event.</p><label for="characterDemoEvent">Example outcome</label><select id="characterDemoEvent"><option value="neutral">No encounter</option><option value="aid">Help the guard</option><option value="harm">Break the guard’s trust</option></select><button type="button" class="outline-button">Reset example</button><div class="character-demo-results" role="status" aria-live="polite"></div><p>Deterministic recommendations only; no actual NPC actions are executed. The scores are provisional game-balancing values.</p>';
 const select=host.querySelector('select'),result=host.querySelector('[role=status]');
 function render(){
  const effect=select.value;
  const events=effect==='neutral'?[]:[{id:'fictional-turn-1',turn_no:1,campaign_id:campaignId,committedAsserted:true,player_id:playerId,outcome:effect==='aid'?'The player helped the guard.':'The player harmed the guard.',outcomeReference:'fixture-1',witness_ids:['guard'],directed_effects:[{npc_id:'guard',kind:effect==='aid'?'aid':'harm'}]}];
  const projection=projectCharacterMemory({mode:'synthetic_fixture',campaignId,characters,events});
  result.replaceChildren();
  if(projection.kind!=='projection'){result.textContent='Example unavailable.';return;}
  for(const c of characters){
   const rec=recommendCharacterIntent({mode:'synthetic_fixture',campaignId,npc:{...c,hp:10,agenda:c.id==='guard'?'guard the gate':'trade goods',disposition:49,temperament:'balanced'},playerId,atTurn:2,world:{threat_level:1},memories:projection.memories,relationships:projection.relationshipUpdates,allowedIntents:['observe','assist','patrol','trade']});
   const relation=projection.relationshipUpdates.find(r=>r.npc_id===c.id);
   const article=doc.createElement('article'),heading=doc.createElement('h3'),p=doc.createElement('p'),memory=doc.createElement('p');
   heading.textContent=c.id==='guard'?'Gatehouse guard':'Absent merchant';
   p.textContent=rec.kind==='recommendation'?'Intent: '+rec.intent+' · Trust: '+(relation?.trust??0):'Recommendation unavailable';
   memory.textContent=rec.recall?.length?'Memory: '+rec.recall[0].content:'No witnessed memory.';
   article.append(heading,p,memory);result.append(article);
  }
 }
 select.addEventListener('change',render);host.querySelector('button').addEventListener('click',()=>{select.value='neutral';render();});
 doc.querySelector('.hand-panel').after(host);render();
}
