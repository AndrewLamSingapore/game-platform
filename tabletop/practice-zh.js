import {createPracticeController} from '../src/tabletop/practice-controller.js';
import {createSavedPracticeController} from '../src/tabletop/saved-practice-controller.js';
import {REGIONS,cardType,OBJECTIVES} from '../src/tabletop/demo-data.js';
import {regionsZh,cardsZh,objectivesZh,errorZh,statusZh} from '../src/tabletop/practice-zh-copy.js';

const saved=new URLSearchParams(location.search).get('save')==='local';
const controller=saved?createSavedPracticeController({
 getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)
}):createPracticeController();
const $=id=>document.getElementById(id);
const put=(id,value)=>{$(id).textContent=value};
const make=(tag,value)=>{const node=document.createElement(tag);node.textContent=value;return node};
let selected=null,busy=false;
put('mode',saved?'设备内保存已启用。选择开始或恢复冒险。':'临时练习：刷新页面即丢失进度。');
$(saved?'saved':'ephemeral').setAttribute('aria-current','page');
$('refresh').hidden=!saved;$('clear').hidden=!saved;
put('start',saved?'开始 / 恢复本机冒险':'开始练习');

function action(){return selected?.type==='MOVE'?{type:'MOVE',destination:selected.id}:selected?.type==='PLAY_CARD'?{type:'PLAY_CARD',card_id:selected.id}:null}
function choice(id,label,type,selectedId){const b=make('button',label);b.type='button';b.dataset.choice=id;b.dataset.type=type;b.setAttribute('aria-pressed',String(id===selectedId));b.disabled=busy;b.onclick=()=>{selected={id,type};render();const replacement=[...document.querySelectorAll('button[data-choice]')].find(x=>x.dataset.choice===id&&x.dataset.type===type);replacement?.focus()};return b}
function render(){
 const s=controller.state;
 $('start').disabled=busy||!!s;$('end').disabled=busy||s?.status!=='active';$('restart').disabled=busy||!s||s.status==='active';$('refresh').disabled=busy;$('clear').disabled=busy;
 $('move').disabled=true;$('play').disabled=true;
 if(!s)return;
 $('stats').replaceChildren(...[['第几天',s.day+' / 3'],['生命值',s.health+' / 5'],['行动点',s.actionPoints+' / 3'],['所在区域',regionsZh[s.location][0]],['尝试次数',s.attempt],['规则版本记录',s.revision]].flatMap(([k,v])=>[make('dt',k),make('dd',String(v))]));
 $('objectives').replaceChildren(...OBJECTIVES.map(o=>make('li',(s.objectives[o.id]?'✓ 已完成：':'○ 未完成：')+objectivesZh[o.id])));
 put('outcome',statusZh(s));
 $('regions').replaceChildren(...Object.keys(REGIONS).map(id=>choice(id,regionsZh[id][0]+(id===s.location?' · 当前所在':REGIONS[s.location].adjacent.includes(id)?' · 相邻':''),'MOVE',selected?.type==='MOVE'?selected.id:null)));
 $('cards').replaceChildren(...s.hand.map(id=>{const card=cardType(id);return choice(id,cardsZh[card.id][0]+' · '+card.cost+' 行动点','PLAY_CARD',selected?.type==='PLAY_CARD'?selected.id:null)}));
 if(!s.hand.length)$('cards').append(make('p','当前没有手牌。'));
 const a=action();if(!a){put('details','选择区域或卡牌以查看规则。');put('preview','');return}
 put('details',selected.type==='MOVE'?regionsZh[selected.id].join('：'):cardsZh[cardType(selected.id).id].join('：'));
 const preview=controller.inspect(a);
 put('preview',preview.allowed?'可以执行；行动后剩余行动点：'+preview.actionPointsAfter+'。'+(preview.consequence.newlyAchievedObjectives.length?' 可完成：'+preview.consequence.newlyAchievedObjectives.map(k=>objectivesZh[k]).join('、')+'。':'')+(preview.consequence.healthDelta?' 生命值变化：'+preview.consequence.healthDelta+'。':'')+(preview.consequence.guardPending?' 哨兵遭遇仍待解决。':'')+(preview.consequence.statusAfter!=='active'?' 本次冒险将结束。':''):errorZh(preview.code));
 $(selected.type==='MOVE'?'move':'play').disabled=busy||!preview.allowed;
}
async function run(fn){
 if(busy)return;busy=true;render();
 try{const r=await fn();selected=null;put('notice','已完成操作 · 记录版本 '+r.revision+'。')}
 catch(e){put('notice',errorZh(e.code))}
 finally{busy=false;render()}
}
$('start').onclick=()=>run(()=>controller.start());
$('refresh').onclick=()=>run(()=>controller.refresh());
$('end').onclick=()=>run(()=>controller.act({type:'END_TURN'}));
$('restart').onclick=()=>run(()=>controller.act({type:'RESTART'}));
$('move').onclick=$('play').onclick=()=>{const a=action();if(a)run(()=>controller.act(a))};
$('clear').onclick=()=>{if(busy||!saved||!confirm('确定删除此设备上的练习存档？'))return;try{controller.clear();location.reload()}catch(e){put('notice',errorZh(e.code))}};
render();
